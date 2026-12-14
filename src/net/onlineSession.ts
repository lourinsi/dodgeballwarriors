import type { GameSimulation } from '../engine/simulation';
import {
  createEmptyPlayerInput,
  type GameplayMode,
  type MatchPhase,
  type NetMatchSnapshot,
  type PlayerInput,
  type SimEvent,
  type Team,
} from '../engine/types';
import { isWarriorId } from '../engine/warriors/registry';
import { isMatchPhase, type GameSession, type MatchNetLink, type WarriorRoster } from '../game/session';
import { NET_CONFIG } from './config';
import { PredictionHistory } from './prediction';
import {
  DISCONNECT_TIMEOUT_MS,
  INPUT_KEEPALIVE_MS,
  INPUT_MIN_INTERVAL_MS,
  JOIN_RETRY_MS,
  JOIN_TIMEOUT_MS,
  NET_PROTOCOL_VERSION,
  ONLINE_PRESENCE_TOPIC,
  PING_INTERVAL_MS,
  PREDICTION_STALL_MS,
  PRESENCE_GRACE_MS,
  QUICKMATCH_HANDSHAKE_MS,
  QUICKMATCH_TOPIC,
  SNAPSHOT_ENDED_HZ,
  SNAPSHOT_ENDED_SEC,
  SNAPSHOT_HZ,
  SnapshotDecoder,
  SnapshotEncoder,
  UNSTABLE_LINK_MS,
  encodeEvents,
  generatePeerId,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  roomTopic,
  type JoinRejectReason,
  type LeaveReason,
  type NetMessage,
  type NetRole,
  type PresenceMeta,
  type PresenceStatus,
} from './protocol';
import { getTransport, preferredTransportKind, type NetChannel, type TransportKind } from './transport';

export type OnlineStatus =
  /** In the lobby, nothing running */
  | 'idle'
  /** Opening a private room */
  | 'connecting'
  /** Quick Match: queued, waiting for a rival */
  | 'searching'
  /** Private room open, waiting for Player 2 */
  | 'hosting'
  /** Asking to join a private room */
  | 'joining'
  /** In a room with a rival (Warrior Select / match / post-match) */
  | 'connected';

export type OpponentLeftReason = LeaveReason | 'timeout';

/** Immutable UI view of the online session (replaced only on meaningful changes, never per frame) */
export interface OnlineView {
  readonly status: OnlineStatus;
  readonly transport: TransportKind;
  /** Supabase env vars are present */
  readonly configured: boolean;
  readonly role: NetRole | null;
  /** Private room code (null for Quick Match) */
  readonly roomCode: string | null;
  readonly quickMatch: boolean;
  /** Inline lobby error ("Room not found", "Room is full", ...) */
  readonly error: string | null;
  readonly opponentWarrior: string | null;
  readonly opponentReady: boolean;
  readonly localReady: boolean;
  /** Standard / Classic, chosen by the host */
  readonly combatMode: GameplayMode;
  /** Round-trip time to the rival (ms), null until measured */
  readonly pingMs: number | null;
  /** Guest: host snapshots stopped arriving for a moment */
  readonly stalled: boolean;
  readonly localRematch: boolean;
  readonly opponentRematch: boolean;
  readonly localReturnSelect: boolean;
  readonly opponentReturnSelect: boolean;
  /** Number of peers currently connected to the global presence channel, or null if unknown */
  readonly onlineCount: number | null;
  /** Set once the rival left / forfeited / dropped: the match is over */
  readonly opponentLeft: OpponentLeftReason | null;
}

function baseView(): OnlineView {
  return {
    status: 'idle',
    transport: preferredTransportKind(),
    configured: NET_CONFIG.configured,
    role: null,
    roomCode: null,
    quickMatch: false,
    error: null,
    opponentWarrior: null,
    opponentReady: false,
    localReady: false,
    combatMode: 'standard',
    pingMs: null,
    stalled: false,
    localRematch: false,
    opponentRematch: false,
    localReturnSelect: false,
    opponentReturnSelect: false,
    onlineCount: null,
    opponentLeft: null,
  };
}

const HEARTBEAT_TICK_MS = 250;
/** Round trip assumed for reconciliation until the first pong */
const DEFAULT_RTT_MS = 120;
/** Host events kept for a guest whose frame loop is not running (hidden tab) */
const MAX_PENDING_EVENTS = 240;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function describeError(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  if (/not available/i.test(text)) return text;
  return 'Could not reach the online service. Check your connection and try again.';
}

function sanitizeInput(raw: unknown): PlayerInput {
  const input = createEmptyPlayerInput();
  if (raw === null || typeof raw !== 'object') return input;
  const r = raw as Partial<PlayerInput>;
  const moveX = typeof r.moveX === 'number' && Number.isFinite(r.moveX) ? r.moveX : 0;
  input.moveX = moveX < -1 ? -1 : moveX > 1 ? 1 : moveX;
  input.ult = r.ult === true;
  input.q = r.q === true;
  input.w = r.w === true;
  input.taunt = typeof r.taunt === 'number' && Number.isInteger(r.taunt) && r.taunt >= -1 ? r.taunt : null;
  return input;
}

function sameInput(a: PlayerInput, b: PlayerInput): boolean {
  return a.moveX === b.moveX && a.ult === b.ult && a.q === b.q && a.w === b.w && a.taunt === b.taunt;
}

function isGameplayMode(value: unknown): value is GameplayMode {
  return value === 'standard' || value === 'classic';
}

function isPlausibleSnapshot(s: NetMatchSnapshot): boolean {
  return (
    Array.isArray(s.fighters) &&
    s.fighters.length === 2 &&
    isWarriorId(s.fighters[0]?.warriorId) &&
    isWarriorId(s.fighters[1]?.warriorId) &&
    Array.isArray(s.projectiles) &&
    Array.isArray(s.winions) &&
    Array.isArray(s.impacts) &&
    Array.isArray(s.lastInputs)
  );
}

/**
 * Live 1v1 online multiplayer over Supabase Realtime (Broadcast + Presence):
 * Quick Match and private room codes, synchronized Warrior Select, host-authoritative
 * match sync, ping, rematch voting and disconnect handling.
 *
 * Roles: the host (team 0) runs the authoritative GameSimulation and streams
 * snapshots + events; the guest (team 1) streams its input and mirrors the host.
 * The GameSession loop drives everything through the MatchNetLink methods below;
 * nothing here runs per frame through React.
 */
export class OnlineSession implements MatchNetLink {
  public readonly peerId = generatePeerId();

  private view: OnlineView = baseView();
  private readonly listeners = new Set<() => void>();
  /** Bumped on every teardown: stale async flows check it and bail */
  private generation = 0;

  private roomChannel: NetChannel | null = null;
  private lobbyChannel: NetChannel | null = null;
  private presenceChannel: NetChannel | null = null;
  private presenceDisposed = false;
  private opponentId: string | null = null;
  /** Host: accepting a join request (private room open / Quick Match handshake) */
  private hostOpen = false;
  /** Quick Match host: only this peer may join */
  private expectedGuest: string | null = null;
  private joinWaiter: ((result: 'accepted' | JoinRejectReason) => void) | null = null;
  private guestWaiter: (() => void) | null = null;
  private qmJoinedAt = 0;
  private qmHandshaking = false;
  private opponentSeenInPresence = false;
  private presenceMissingSince: number | null = null;
  private lastSentWarrior: string | null = null;

  // ---- match
  private matchNo = 0;

  // ---- host
  private readonly remoteInput: PlayerInput = createEmptyPlayerInput();
  private remoteInputSeq = -1;
  private latchUlt = false;
  private latchQ = false;
  private latchW = false;
  private remoteTaunt: number | null = null;
  private readonly encoder = new SnapshotEncoder();
  private snapshotClock = 0;
  private endedClock = 0;
  private lastHostPhase: MatchPhase | null = null;

  // ---- guest
  private readonly decoder = new SnapshotDecoder();
  private pendingSnapshot: NetMatchSnapshot | null = null;
  private pendingEvents: SimEvent[] = [];
  private lastSnapshotAt = 0;
  private inputSeq = 0;
  private lastSentInput: PlayerInput | null = null;
  private lastInputSentAt = 0;
  private edgeUlt = false;
  private edgeQ = false;
  private edgeW = false;
  private pendingTaunt: number | null = null;
  private readonly history = new PredictionHistory();

  // ---- link health
  private heartbeatTimer: number | null = null;
  private lastPingAt = 0;
  private lastHeardAt = 0;
  private rttMs: number | null = null;

  private readonly session: GameSession;

  constructor(session: GameSession) {
    this.session = session;
    session.subscribeRoster(this.onRosterChange);
    if (typeof window !== 'undefined') {
      // Closing / reloading the tab tells the rival right away
      window.addEventListener('pagehide', () => {
        this.teardown();
        this.stopGlobalPresence();
      });
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  // ================================================================ store

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getView = (): OnlineView => this.view;

  private update(patch: Partial<OnlineView>): void {
    let changed = false;
    for (const key of Object.keys(patch) as (keyof OnlineView)[]) {
      if (patch[key] !== this.view[key]) {
        changed = true;
        break;
      }
    }
    if (!changed) return;
    this.view = { ...this.view, ...patch };
    for (const listener of this.listeners) listener();
  }

  private resetView(patch: Partial<OnlineView> = {}): void {
    this.view = { ...baseView(), onlineCount: this.view.onlineCount, ...patch };
    for (const listener of this.listeners) listener();
  }

  /** Connects to the lightweight global presence channel to track total players online */
  public startGlobalPresence(): () => void {
    this.presenceDisposed = false;
    void this.joinGlobalPresence();
    return () => this.stopGlobalPresence();
  }

  private async joinGlobalPresence(): Promise<void> {
    if (this.presenceChannel || this.presenceDisposed) return;
    try {
      const transport = await getTransport();
      if (this.presenceDisposed || this.presenceChannel) return;
      const channel = await transport.join(ONLINE_PRESENCE_TOPIC, this.peerId, {
        onMessage: () => {},
        onPresence: (peers) => {
          if (!this.presenceDisposed) {
            this.update({ onlineCount: Math.max(1, peers.length) });
          }
        },
      });
      if (this.presenceDisposed) {
        channel.close();
        return;
      }
      this.presenceChannel = channel;
      channel.track(this.presence('online'));
    } catch {
      // Ignore silent presence failures (offline / blocked storage / no BroadcastChannel)
    }
  }

  private stopGlobalPresence(): void {
    this.presenceDisposed = true;
    this.presenceChannel?.close();
    this.presenceChannel = null;
  }

  // ================================================================ lobby actions

  /** Main menu -> Online lobby */
  public openLobby = (): void => {
    this.teardown();
    this.resetView();
    this.session.goToLobby();
  };

  /** Stop searching / close the waiting room / stop joining (stays in the lobby) */
  public cancel = (): void => {
    this.teardown();
    this.resetView();
  };

  /** Leave the room (if any) and return to the online lobby */
  public leaveToLobby = (): void => {
    this.teardown();
    this.resetView();
    this.session.exitOnline();
    this.session.goToLobby();
  };

  /** Leave the room (if any) and return to the main menu; 'forfeit' concedes a live match */
  public leaveToMenu = (reason: LeaveReason = 'left'): void => {
    this.teardown(reason);
    this.resetView();
    this.session.exitOnline();
    this.session.goToMenu();
  };

  /** Quick Match: queue on the shared presence channel and pair with the earliest rival */
  public quickMatch = async (): Promise<void> => {
    const gen = this.beginAttempt('searching', { quickMatch: true });
    try {
      const transport = await getTransport();
      if (gen !== this.generation) return;
      this.update({ transport: transport.kind });
      const lobby = await transport.join(QUICKMATCH_TOPIC, this.peerId, {
        onMessage: () => {},
        onPresence: (peers) => this.onQuickMatchPresence(gen, peers),
      });
      if (gen !== this.generation) {
        lobby.close();
        return;
      }
      this.lobbyChannel = lobby;
      this.qmJoinedAt = Date.now();
      lobby.track(this.presence('searching'));
    } catch (err) {
      if (gen === this.generation) this.fail(describeError(err));
    }
  };

  /** Private room: reserve a free 4-character code and wait for Player 2 */
  public createRoom = async (): Promise<void> => {
    const gen = this.beginAttempt('connecting');
    try {
      const transport = await getTransport();
      if (gen !== this.generation) return;
      this.update({ transport: transport.kind });
      for (let attempt = 0; attempt < 4; attempt++) {
        const code = generateRoomCode();
        const channel = await transport.join(roomTopic(code), this.peerId, this.roomHandlers(gen));
        if (gen !== this.generation) {
          channel.close();
          return;
        }
        // Give presence a moment to show anyone already using this code
        await delay(500);
        if (gen !== this.generation) {
          channel.close();
          return;
        }
        if (channel.peers().some((p) => p.peerId !== this.peerId)) {
          channel.close();
          continue;
        }
        this.roomChannel = channel;
        this.hostOpen = true;
        this.expectedGuest = null;
        channel.track(this.presence('host'));
        this.update({ status: 'hosting', role: 'host', roomCode: code });
        return;
      }
      this.fail('Could not open a room. Please try again.');
    } catch (err) {
      if (gen === this.generation) this.fail(describeError(err));
    }
  };

  /** Private room: join with the host's code */
  public joinRoom = async (rawCode: string): Promise<void> => {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      this.update({ error: 'Enter the 4-character room code' });
      return;
    }
    const gen = this.beginAttempt('joining', { roomCode: code });
    try {
      const transport = await getTransport();
      if (gen !== this.generation) return;
      this.update({ transport: transport.kind });
      const channel = await transport.join(roomTopic(code), this.peerId, this.roomHandlers(gen));
      if (gen !== this.generation) {
        channel.close();
        return;
      }
      this.roomChannel = channel;
      const result = await this.requestJoin(gen, channel, JOIN_TIMEOUT_MS);
      if (gen !== this.generation || result === 'accepted') return;
      this.fail(
        result === 'full'
          ? 'Room is full'
          : result === 'version'
            ? 'That room is running a different game version'
            : 'Room not found',
        { roomCode: code },
      );
    } catch (err) {
      if (gen === this.generation) this.fail(describeError(err));
    }
  };

  // ================================================================ select / post-match actions

  public setReady = (ready: boolean): void => {
    if (!this.isLive() || this.session.getFlow().phase !== 'select') return;
    this.update({ localReady: ready });
    this.sendSelectUpdate();
    this.maybeStartMatch();
  };

  /** Host only: Standard vs Classic (both players un-ready so nobody is surprised) */
  public setCombatMode = (mode: GameplayMode): void => {
    if (!this.isLive() || this.view.role !== 'host' || this.view.combatMode === mode) return;
    if (this.session.getFlow().phase !== 'select') return;
    this.session.input.setGameplayMode(mode, false);
    this.update({ combatMode: mode, localReady: false });
    this.sendSelectUpdate();
  };

  /** Post-match: toggle this player's Rematch vote */
  public voteRematch = (): void => {
    if (!this.isLive() || this.session.getFlow().phase !== 'ended') return;
    const ready = !this.view.localRematch;
    if (ready && this.view.localReturnSelect) {
      this.update({ localRematch: true, localReturnSelect: false });
      this.send({ type: 'select_vote', from: this.peerId, ready: false });
    } else {
      this.update({ localRematch: ready });
    }
    this.send({ type: 'rematch_vote', from: this.peerId, ready });
    this.maybeRematch();
  };

  /** Post-match: toggle this player's vote to return to Warrior Select together */
  public voteReturnSelect = (): void => {
    if (!this.isLive() || this.session.getFlow().phase !== 'ended') return;
    const ready = !this.view.localReturnSelect;
    if (ready && this.view.localRematch) {
      this.update({ localReturnSelect: true, localRematch: false });
      this.send({ type: 'rematch_vote', from: this.peerId, ready: false });
    } else {
      this.update({ localReturnSelect: ready });
    }
    this.send({ type: 'select_vote', from: this.peerId, ready });
    this.maybeReturnToSelect();
  };

  // ================================================================ MatchNetLink

  public get role(): NetRole {
    return this.view.role ?? 'host';
  }

  public isHalted(): boolean {
    return this.view.status !== 'connected' || this.view.opponentLeft !== null;
  }

  public takeRemoteInput(): PlayerInput {
    const r = this.remoteInput;
    const input: PlayerInput = {
      moveX: r.moveX,
      ult: r.ult || this.latchUlt,
      taunt: this.remoteTaunt,
      q: r.q || this.latchQ,
      w: r.w || this.latchW,
    };
    this.latchUlt = false;
    this.latchQ = false;
    this.latchW = false;
    this.remoteTaunt = null;
    return input;
  }

  public onHostFrame(simulation: GameSimulation, events: readonly SimEvent[], deltaSec: number): void {
    if (this.view.role !== 'host' || !this.isLive()) return;
    const phase = simulation.getState().phase;
    if (!isMatchPhase(phase)) {
      this.lastHostPhase = phase;
      return;
    }
    // Hits, dodges, grabs, slams and KOs go out the moment they happen
    if (events.length > 0) {
      this.send({ type: 'events', from: this.peerId, matchNo: this.matchNo, events: encodeEvents(events) });
    }

    const phaseChanged = phase !== this.lastHostPhase;
    this.lastHostPhase = phase;
    if (phase === 'ended') {
      this.endedClock = phaseChanged ? 0 : this.endedClock + deltaSec;
      if (!phaseChanged && this.endedClock > SNAPSHOT_ENDED_SEC) return;
    }
    const interval = 1 / (phase === 'ended' ? SNAPSHOT_ENDED_HZ : SNAPSHOT_HZ);
    this.snapshotClock += deltaSec;
    if (!phaseChanged && this.snapshotClock < interval) return;
    // Keep the cadence steady (carry the remainder) without bursting after a hitch
    this.snapshotClock = phaseChanged ? 0 : Math.min(this.snapshotClock - interval, interval);
    this.send({
      type: 'snapshot',
      from: this.peerId,
      matchNo: this.matchNo,
      snapshot: this.encoder.encode(simulation.exportSnapshot()),
    });
  }

  public takeSnapshot(): NetMatchSnapshot | null {
    const snapshot = this.pendingSnapshot;
    this.pendingSnapshot = null;
    return snapshot;
  }

  public takeHostEvents(): SimEvent[] {
    if (this.pendingEvents.length === 0) return [];
    const events = this.pendingEvents;
    this.pendingEvents = [];
    return events;
  }

  public sendLocalInput(input: PlayerInput): void {
    if (this.view.role !== 'guest' || !this.isLive()) return;
    // Presses between two sends are latched so a quick tap is never lost
    if (input.ult) this.edgeUlt = true;
    if (input.q) this.edgeQ = true;
    if (input.w) this.edgeW = true;
    if (input.taunt !== null) this.pendingTaunt = input.taunt;

    const now = performance.now();
    const wire: PlayerInput = {
      moveX: Math.round(input.moveX * 100) / 100,
      ult: input.ult || this.edgeUlt,
      taunt: this.pendingTaunt,
      q: input.q || this.edgeQ,
      w: input.w || this.edgeW,
    };
    const sinceLast = now - this.lastInputSentAt;
    const changed = this.lastSentInput === null || !sameInput(wire, this.lastSentInput);
    if (!(changed && sinceLast >= INPUT_MIN_INTERVAL_MS) && sinceLast < INPUT_KEEPALIVE_MS) return;

    this.inputSeq += 1;
    this.send({ type: 'input', from: this.peerId, seq: this.inputSeq, input: wire });
    this.lastSentInput = wire;
    this.lastInputSentAt = now;
    this.edgeUlt = false;
    this.edgeQ = false;
    this.edgeW = false;
    this.pendingTaunt = null;
  }

  public canPredict(): boolean {
    return performance.now() - this.lastSnapshotAt < PREDICTION_STALL_MS;
  }

  public pastPredictedX(): number {
    // The snapshot shows the result of input sent ~1 RTT ago, plus on average
    // half a snapshot interval and a host frame of queuing
    const lagMs = (this.rttMs ?? DEFAULT_RTT_MS) + 500 / SNAPSHOT_HZ + 8;
    return this.history.sampleAt(performance.now() - lagMs);
  }

  public recordPredictedX(x: number): void {
    this.history.record(performance.now(), x);
  }

  public shiftPredictedX(dx: number): void {
    this.history.shift(dx);
  }

  // ================================================================ internals: lifecycle

  private isLive(): boolean {
    return this.view.status === 'connected' && this.view.opponentLeft === null && this.roomChannel !== null;
  }

  private localTeam(): Team {
    return this.session.input.getConfig().localTeam;
  }

  private beginAttempt(status: OnlineStatus, patch: Partial<OnlineView> = {}): number {
    this.teardown();
    this.resetView({ status, ...patch });
    return this.generation;
  }

  private fail(error: string, patch: Partial<OnlineView> = {}): void {
    this.teardown();
    this.resetView({ error, ...patch });
  }

  /** Closes every channel and timer and forgets the room (the view is left to the caller) */
  private teardown(reason: LeaveReason = 'left'): void {
    this.generation += 1;
    this.stopHeartbeat();
    if (this.roomChannel) {
      if (this.view.status === 'connected' && this.view.opponentLeft === null) {
        this.send({ type: 'leave', from: this.peerId, reason });
      }
      this.roomChannel.close();
      this.roomChannel = null;
    }
    if (this.lobbyChannel) {
      this.lobbyChannel.close();
      this.lobbyChannel = null;
    }
    this.joinWaiter = null;
    this.guestWaiter = null;
    this.opponentId = null;
    this.hostOpen = false;
    this.expectedGuest = null;
    this.qmHandshaking = false;
    this.opponentSeenInPresence = false;
    this.presenceMissingSince = null;
    this.lastSentWarrior = null;
    this.matchNo = 0;
    this.rttMs = null;
    this.resetMatchStreams();
    this.session.setNetLink(null);
  }

  /** Clears snapshot / event / input streams (new room or new match) */
  private resetMatchStreams(): void {
    this.encoder.reset();
    this.decoder.reset();
    this.snapshotClock = 0;
    this.endedClock = 0;
    this.lastHostPhase = null;
    this.pendingSnapshot = null;
    this.pendingEvents = [];
    this.lastSnapshotAt = performance.now();
    this.history.clear();
    const idle = createEmptyPlayerInput();
    Object.assign(this.remoteInput, idle);
    this.remoteInputSeq = -1;
    this.latchUlt = false;
    this.latchQ = false;
    this.latchW = false;
    this.remoteTaunt = null;
    this.lastSentInput = null;
    this.lastInputSentAt = 0;
    this.edgeUlt = false;
    this.edgeQ = false;
    this.edgeW = false;
    this.pendingTaunt = null;
  }

  private presence(status: PresenceStatus, partner?: string): PresenceMeta {
    return {
      peerId: this.peerId,
      joinedAt: status === 'searching' || status === 'matched' ? this.qmJoinedAt : Date.now(),
      status,
      partner,
      v: NET_PROTOCOL_VERSION,
    };
  }

  private send(message: NetMessage): void {
    this.roomChannel?.send(message);
  }

  private roomHandlers(gen: number) {
    return {
      onMessage: (message: NetMessage) => {
        if (gen === this.generation) this.onRoomMessage(message);
      },
      onPresence: (peers: PresenceMeta[]) => {
        if (gen === this.generation) this.onRoomPresence(peers);
      },
    };
  }

  // ================================================================ internals: matchmaking

  /**
   * Quick Match pairing: everyone 'searching' sorted by (joinedAt, peerId); the 1st
   * and 2nd pair up, the 3rd and 4th, and so on. The earlier peer hosts. Every
   * peer sees the same queue, so both sides pick each other without talking first.
   */
  private onQuickMatchPresence(gen: number, peers: PresenceMeta[]): void {
    if (gen !== this.generation || this.view.status !== 'searching' || this.qmHandshaking || !this.lobbyChannel) {
      return;
    }
    const queue = peers
      .filter((p) => p.status === 'searching' && p.v === NET_PROTOCOL_VERSION)
      .sort((a, b) => a.joinedAt - b.joinedAt || (a.peerId < b.peerId ? -1 : a.peerId > b.peerId ? 1 : 0));
    const index = queue.findIndex((p) => p.peerId === this.peerId);
    if (index < 0) return;
    const partner = queue[index % 2 === 0 ? index + 1 : index - 1];
    if (!partner) return;
    void this.quickMatchHandshake(gen, partner.peerId, index % 2 === 0);
  }

  private async quickMatchHandshake(gen: number, partnerId: string, asHost: boolean): Promise<void> {
    this.qmHandshaking = true;
    this.lobbyChannel?.track(this.presence('matched', partnerId));
    const hostId = asHost ? this.peerId : partnerId;
    const guestId = asHost ? partnerId : this.peerId;
    const matchId = `QM-${hostId.slice(0, 6)}${guestId.slice(0, 6)}`.toUpperCase();

    let connected = false;
    try {
      const transport = await getTransport();
      const channel = await transport.join(roomTopic(matchId), this.peerId, this.roomHandlers(gen));
      if (gen !== this.generation) {
        channel.close();
        return;
      }
      this.roomChannel = channel;
      if (asHost) {
        this.hostOpen = true;
        this.expectedGuest = partnerId;
        channel.track(this.presence('host'));
        connected = await this.waitForGuest(gen, QUICKMATCH_HANDSHAKE_MS);
      } else {
        connected = (await this.requestJoin(gen, channel, QUICKMATCH_HANDSHAKE_MS)) === 'accepted';
      }
    } catch {
      connected = false;
    }
    if (gen !== this.generation) return;

    if (connected) {
      this.lobbyChannel?.close();
      this.lobbyChannel = null;
      this.qmHandshaking = false;
      return;
    }
    // The pairing fell through (views disagreed or the rival vanished): re-queue
    this.roomChannel?.close();
    this.roomChannel = null;
    this.hostOpen = false;
    this.expectedGuest = null;
    this.qmHandshaking = false;
    this.qmJoinedAt = Date.now();
    this.lobbyChannel?.track(this.presence('searching'));
  }

  /** Host: resolves true once the expected guest's join request was accepted */
  private waitForGuest(gen: number, timeoutMs: number): Promise<boolean> {
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        this.guestWaiter = null;
        resolve(false);
      }, timeoutMs);
      this.guestWaiter = () => {
        window.clearTimeout(timer);
        this.guestWaiter = null;
        resolve(gen === this.generation);
      };
    });
  }

  /** Guest: asks the host to join until accepted, rejected, or timed out */
  private requestJoin(
    gen: number,
    channel: NetChannel,
    timeoutMs: number,
  ): Promise<'accepted' | JoinRejectReason | 'timeout'> {
    return new Promise((resolve) => {
      let done = false;
      const ask = () => {
        if (gen !== this.generation) {
          finish('timeout');
          return;
        }
        channel.send({ type: 'join_request', from: this.peerId, v: NET_PROTOCOL_VERSION });
      };
      const retry = window.setInterval(ask, JOIN_RETRY_MS);
      const timer = window.setTimeout(() => finish('timeout'), timeoutMs);
      const finish = (result: 'accepted' | JoinRejectReason | 'timeout') => {
        if (done) return;
        done = true;
        window.clearInterval(retry);
        window.clearTimeout(timer);
        if (this.joinWaiter === waiter) this.joinWaiter = null;
        resolve(result);
      };
      const waiter = (result: 'accepted' | JoinRejectReason) => finish(result);
      this.joinWaiter = waiter;
      ask();
    });
  }

  /** Both sides: a rival is in the room -> online Warrior Select */
  private onConnected(role: NetRole, opponentId: string): void {
    this.opponentId = opponentId;
    this.hostOpen = false;
    this.expectedGuest = null;
    this.opponentSeenInPresence = false;
    this.presenceMissingSince = null;
    this.lastHeardAt = performance.now();
    this.matchNo = 0;
    this.resetMatchStreams();
    if (role === 'guest') this.roomChannel?.track(this.presence('guest'));

    this.session.enterOnline(role === 'host' ? 0 : 1);
    this.session.setNetLink(this);
    this.update({
      status: 'connected',
      role,
      error: null,
      opponentWarrior: null,
      opponentReady: false,
      localReady: false,
      combatMode: this.session.input.getConfig().gameplayMode,
      pingMs: null,
      stalled: false,
      localRematch: false,
      opponentRematch: false,
      localReturnSelect: false,
      opponentReturnSelect: false,
      opponentLeft: null,
    });
    this.session.goToSelect();
    this.startHeartbeat();
    this.sendSelectUpdate();
    this.sendPing();
  }

  // ================================================================ internals: messages

  private onRoomMessage(message: NetMessage): void {
    if (!message || typeof message !== 'object' || message.from === this.peerId) return;

    if (message.type === 'join_request') {
      this.onJoinRequest(message.from, message.v);
      return;
    }
    if (message.type === 'join_accept' || message.type === 'join_reject') {
      if (message.to !== this.peerId || this.view.status === 'connected') return;
      if (message.type === 'join_accept') {
        this.onConnected('guest', message.from);
        this.joinWaiter?.('accepted');
      } else {
        this.joinWaiter?.(message.reason);
      }
      return;
    }

    // Everything else only counts from the rival in this room
    if (message.from !== this.opponentId || this.view.status !== 'connected') return;
    this.lastHeardAt = performance.now();
    if (this.view.opponentLeft !== null) return;

    switch (message.type) {
      case 'select_update':
        this.onSelectUpdate(message.warriorId, message.ready, message.combatMode);
        break;
      case 'match_start':
        if (this.view.role !== 'guest') return;
        if (!isWarriorId(message.hostWarrior) || !isWarriorId(message.guestWarrior) || !isGameplayMode(message.combatMode)) {
          return;
        }
        this.applyMatchStart(message.matchNo, [message.hostWarrior, message.guestWarrior], message.combatMode);
        break;
      case 'input':
        if (this.view.role !== 'host' || typeof message.seq !== 'number' || message.seq <= this.remoteInputSeq) return;
        this.onRemoteInput(message.seq, sanitizeInput(message.input));
        break;
      case 'snapshot': {
        if (this.view.role !== 'guest' || message.matchNo !== this.matchNo || !message.snapshot) return;
        const snapshot = this.decoder.decode(message.snapshot);
        if (!snapshot || !isPlausibleSnapshot(snapshot)) return;
        this.pendingSnapshot = snapshot;
        this.lastSnapshotAt = performance.now();
        if (this.view.stalled) this.update({ stalled: false });
        break;
      }
      case 'events':
        if (this.view.role !== 'guest' || message.matchNo !== this.matchNo || !Array.isArray(message.events)) return;
        for (const ev of message.events) this.pendingEvents.push(ev);
        if (this.pendingEvents.length > MAX_PENDING_EVENTS) {
          this.pendingEvents.splice(0, this.pendingEvents.length - MAX_PENDING_EVENTS);
        }
        break;
      case 'ping':
        this.send({ type: 'pong', from: this.peerId, t: message.t });
        break;
      case 'pong': {
        const sample = performance.now() - message.t;
        if (!Number.isFinite(sample) || sample < 0 || sample > 10_000) return;
        this.rttMs = this.rttMs === null ? sample : this.rttMs * 0.7 + sample * 0.3;
        this.update({ pingMs: Math.round(this.rttMs) });
        break;
      }
      case 'rematch_vote':
        this.update({ opponentRematch: message.ready === true });
        this.maybeRematch();
        break;
      case 'select_vote':
        this.update({ opponentReturnSelect: message.ready === true });
        this.maybeReturnToSelect();
        break;
      case 'return_select':
        if (this.view.role !== 'guest') return;
        this.applyReturnToSelect();
        break;
      case 'leave':
        this.markOpponentLeft(message.reason === 'forfeit' ? 'forfeit' : 'left');
        break;
    }
  }

  private onJoinRequest(from: string, version: number): void {
    if (this.view.role !== 'host' && !this.hostOpen) return;
    const reject = (reason: JoinRejectReason) =>
      this.send({ type: 'join_reject', from: this.peerId, to: from, reason });
    if (from === this.opponentId) {
      // Their retry crossed our accept
      this.send({ type: 'join_accept', from: this.peerId, to: from });
      return;
    }
    if (this.opponentId !== null) {
      reject('full');
      return;
    }
    if (!this.hostOpen) return;
    if (this.expectedGuest !== null && this.expectedGuest !== from) {
      reject('full');
      return;
    }
    if (version !== NET_PROTOCOL_VERSION) {
      reject('version');
      return;
    }
    this.send({ type: 'join_accept', from: this.peerId, to: from });
    this.onConnected('host', from);
    this.guestWaiter?.();
  }

  private onRemoteInput(seq: number, input: PlayerInput): void {
    this.remoteInputSeq = seq;
    this.remoteInput.moveX = input.moveX;
    this.remoteInput.ult = input.ult;
    this.remoteInput.q = input.q;
    this.remoteInput.w = input.w;
    if (input.ult) this.latchUlt = true;
    if (input.q) this.latchQ = true;
    if (input.w) this.latchW = true;
    if (input.taunt !== null) this.remoteTaunt = input.taunt;
  }

  private onSelectUpdate(warriorId: string, ready: boolean, combatMode: GameplayMode): void {
    if (!isWarriorId(warriorId)) return;
    const patch: { -readonly [K in keyof OnlineView]?: OnlineView[K] } = {
      opponentWarrior: warriorId,
      opponentReady: ready === true,
    };
    if (this.session.getFlow().phase === 'select') {
      const roster: [string, string] = [...this.session.getRoster()];
      roster[this.localTeam() === 0 ? 1 : 0] = warriorId;
      this.session.setOnlineRoster(roster);
    }
    let resend = false;
    // The guest follows the host's Standard / Classic pick (a change un-readies it)
    if (this.view.role === 'guest' && isGameplayMode(combatMode) && combatMode !== this.view.combatMode) {
      this.session.input.setGameplayMode(combatMode, false);
      patch.combatMode = combatMode;
      if (this.view.localReady) {
        patch.localReady = false;
        resend = true;
      }
    }
    this.update(patch);
    if (resend) this.sendSelectUpdate();
    this.maybeStartMatch();
  }

  private sendSelectUpdate(): void {
    const warriorId = this.session.getRoster()[this.localTeam()];
    this.lastSentWarrior = warriorId;
    this.send({
      type: 'select_update',
      from: this.peerId,
      warriorId,
      ready: this.view.localReady,
      combatMode: this.view.combatMode,
    });
  }

  /** The local pick changed (roster strip): tell the rival, and drop Ready */
  private readonly onRosterChange = (): void => {
    if (!this.isLive() || this.session.getFlow().phase !== 'select') return;
    const pick = this.session.getRoster()[this.localTeam()];
    if (pick === this.lastSentWarrior) return;
    if (this.view.localReady) this.update({ localReady: false });
    this.sendSelectUpdate();
  };

  /** Host: both players Ready -> start the synchronized countdown */
  private maybeStartMatch(): void {
    if (this.view.role !== 'host' || !this.isLive()) return;
    if (!this.view.localReady || !this.view.opponentReady || !this.view.opponentWarrior) return;
    if (this.session.getFlow().phase !== 'select') return;
    const roster = this.session.getRoster();
    this.hostStartMatch([roster[0], this.view.opponentWarrior]);
  }

  /** Host: both players voted Rematch -> same warriors, fresh countdown */
  private maybeRematch(): void {
    if (this.view.role !== 'host' || !this.isLive()) return;
    if (!this.view.localRematch || !this.view.opponentRematch) return;
    if (this.session.getFlow().phase !== 'ended') return;
    this.hostStartMatch(this.session.getRoster());
  }

  /** Host: both players voted Return to Select -> both pick new warriors in the same room */
  private maybeReturnToSelect(): void {
    if (this.view.role !== 'host' || !this.isLive()) return;
    if (!this.view.localReturnSelect || !this.view.opponentReturnSelect) return;
    if (this.session.getFlow().phase !== 'ended') return;
    this.send({ type: 'return_select', from: this.peerId });
    this.applyReturnToSelect();
  }

  private applyReturnToSelect(): void {
    this.resetMatchStreams();
    this.update({
      localReady: false,
      opponentReady: false,
      localRematch: false,
      opponentRematch: false,
      localReturnSelect: false,
      opponentReturnSelect: false,
      stalled: false,
    });
    this.session.goToSelect();
    this.sendSelectUpdate();
  }

  private hostStartMatch(roster: WarriorRoster): void {
    const matchNo = this.matchNo + 1;
    const combatMode = this.view.combatMode;
    this.send({
      type: 'match_start',
      from: this.peerId,
      matchNo,
      hostWarrior: roster[0],
      guestWarrior: roster[1],
      combatMode,
    });
    this.applyMatchStart(matchNo, roster, combatMode);
  }

  private applyMatchStart(matchNo: number, roster: WarriorRoster, combatMode: GameplayMode): void {
    this.matchNo = matchNo;
    this.resetMatchStreams();
    this.update({
      localReady: false,
      opponentReady: false,
      localRematch: false,
      opponentRematch: false,
      localReturnSelect: false,
      opponentReturnSelect: false,
      combatMode,
      stalled: false,
    });
    this.session.startOnlineMatch(roster, combatMode);
  }

  // ================================================================ internals: link health

  private onRoomPresence(peers: PresenceMeta[]): void {
    if (this.view.status !== 'connected' || !this.opponentId) return;
    if (peers.some((p) => p.peerId === this.opponentId)) {
      this.opponentSeenInPresence = true;
      this.presenceMissingSince = null;
    } else if (this.opponentSeenInPresence && this.presenceMissingSince === null) {
      this.presenceMissingSince = performance.now();
    }
  }

  private markOpponentLeft(reason: OpponentLeftReason): void {
    if (this.view.opponentLeft !== null) return;
    this.stopHeartbeat();
    this.roomChannel?.close();
    this.roomChannel = null;
    this.update({ opponentLeft: reason, localReady: false, opponentReady: false, stalled: false });
  }

  private sendPing(): void {
    this.lastPingAt = performance.now();
    this.send({ type: 'ping', from: this.peerId, t: this.lastPingAt });
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.lastPingAt = performance.now();
    this.heartbeatTimer = window.setInterval(this.onHeartbeat, HEARTBEAT_TICK_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private readonly onHeartbeat = (): void => {
    if (!this.isLive()) return;
    const now = performance.now();
    if (now - this.lastPingAt >= PING_INTERVAL_MS) this.sendPing();
    if (now - this.lastHeardAt > DISCONNECT_TIMEOUT_MS) {
      this.markOpponentLeft('timeout');
      return;
    }
    // Gone from presence and silent: left for real (not just a socket blip)
    if (
      this.presenceMissingSince !== null &&
      now - this.presenceMissingSince > PRESENCE_GRACE_MS &&
      now - this.lastHeardAt > PRESENCE_GRACE_MS / 2
    ) {
      this.markOpponentLeft('left');
      return;
    }
    if (this.view.role === 'guest') {
      const phase = this.session.getFlow().phase;
      const stalled = (phase === 'countdown' || phase === 'playing') && now - this.lastSnapshotAt > UNSTABLE_LINK_MS;
      if (stalled !== this.view.stalled) this.update({ stalled });
    }
  };

  /** Back from a hidden tab: give the rival a fresh grace period and drop stale events */
  private readonly onVisibilityChange = (): void => {
    if (document.hidden) return;
    this.lastHeardAt = performance.now();
    this.pendingEvents = [];
  };
}
