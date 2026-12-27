import type {
  FighterState,
  GameplayMode,
  NetMatchSnapshot,
  PlayerInput,
  SimEvent,
} from '../engine/types';

/**
 * Wire protocol for live 1v1 online matches. Every message travels as one
 * Realtime Broadcast payload on the room channel and carries its sender's peerId.
 */

/**
 * Bumped whenever messages or snapshots change shape: mismatched peers never pair
 * (25: Sunray's length follows the court (getSunrayLength; 12.0 in a 1v1, it was 12.2) and fighters gained
 * `sunrayLength`, the one a cast locked in;
 * 24: Fastboy Quick Step Active-SOS 1.0s CD / entry clamp / 2-dmg Volt Ball / cramp lockout, plus
 * 2v2 Active-SOS ally borrowed Quick Step (`sosAllyQuickStepCooldown`, `quickSteppedBy2`, `sos_ally_quick_step`);
 * 23: snapshots gained quickStepWaves and event 'quick_step_zap', Quick Step's landing shockwave;
 * 22: God's Hand locks onto the closest enemy on the cast (it struck at its caster's own x), its raise and fall
 * take longer and its cooldown runs from the cast, its entity dropping `cooldownStarted`;
 * 21: Boar's extra armor is 2v2 only, no longer in a 1v1 Classic (same shape, but older peers would play him
 * with it);
 * 20: fighters dropped hellfireBurnKind, a Flicked Hellfire column lighting the same linger burn as any other;
 * 19: a Boar with Iron Hide on stands a step ahead of his baseline (same shape, but older peers would play him
 * on it);
 * 18: Boar fighters gained boarArmorBonus, his extra armor in a 2v2 or in Classic;
 * 17: fighters dropped rageHeldSlow / rageHeldStagger, a Rage or Cat Leap ending temporary slows for good;
 * 16: fighters gained inHellfire and hellfireBurnKind, Hellfire burning on for a while after a fighter leaves it;
 * 15: snapshots gained mudPuddles, fighters inMudPuddle, inkSlowHeld, rageHeldSlow and rageHeldStagger, projectiles leavesMud and events 'mud_puddle' and
 * 'shield_deflect' `by`, Boar's Mud Puddles and his Rage dashes parrying;
 * 14: Requiem's one spawner, fighters swapping yarnPatchRequiemTimer / yarnPatchRequiemSide for
 * skellyRequiemPopTimer / PopSide / Spawner / SpawnerId / SpawnerX / SpawnerZ / SpawnerHalfWidth and
 * projectiles and Bone Walls dropping requiemSpawnTimer / requiemSpawnSide, Skeleton Ball bounces gaining
 * `fizzledAt` and 'requiem_revive' events `spawner` / `spawnerId` / `cast`, with Requiem lingering for
 * REQUIEM_QW_UNLOCK_SEC after it ends and steering a teammate's Sunray faster;
 * 13: projectiles gained requiemSpawnTimer / requiemSpawnSide and fighters yarnPatchRequiemTimer /
 * yarnPatchRequiemSide, a Requiem popping Skeletons off his side's planted attacks, and God's Hand
 * entities `lead` / `pace` / `requiemPaid` data, a Requiem hurrying its fall and paying out as it lands;
 * 12: projectiles gained requiemSpawnUsed and spreadDriftVx, Skeleton Ball bounces `requiem`, and
 * events 'requiem_shot_end', a Requiem-boosted shot ending into a Skull Marker or a Skeleton, with a
 * Hellfire column fanning on in a Solar Wind, a parry or Flick stripping the boost and an Aegis-parried
 * Skeleton Ball ricocheting off the side walls; 11: projectiles gained requiemMult / requiemBoostedAt,
 * Skelly Belly's Requiem speeding up his side's shots; 10: fighters swapped vibrateArmed / vibrateTimer
 * for quickStepArmed and projectiles gained quickStepped, Fastboy's W Quick Step; 9 was his W Vibrate)
 */
export const NET_PROTOCOL_VERSION = 25;

// ------------------------------------------------------------------ timing

/** Host -> guest snapshot rate during the countdown and live combat */
export const SNAPSHOT_HZ = 25;
/** Snapshot rate on the post-match screen (fighters only idle) */
export const SNAPSHOT_ENDED_HZ = 4;
/** Stop streaming this long after the match ended */
export const SNAPSHOT_ENDED_SEC = 3;
/** One full keyframe every N snapshots; the frames between carry fighter deltas only */
export const SNAPSHOT_KEYFRAME_EVERY = SNAPSHOT_HZ;
/** Guest -> host input: sent on change, at most at 30Hz... */
export const INPUT_MIN_INTERVAL_MS = 1000 / 30;
/** ...and re-sent unchanged this often as a keepalive */
export const INPUT_KEEPALIVE_MS = 500;
export const PING_INTERVAL_MS = 1500;
/** No packet from the rival for this long = disconnected */
export const DISCONNECT_TIMEOUT_MS = 5000;
/** Guest stops predicting if snapshots stop for this long (never runs away on a stall) */
export const PREDICTION_STALL_MS = 300;
/** Guest flags the link as unstable after this long without a snapshot */
export const UNSTABLE_LINK_MS = 700;
/** Rival vanished from presence: grace before calling it a disconnect (socket blips) */
export const PRESENCE_GRACE_MS = 2500;
/** Guest: how long to keep asking to join a private room before "Room not found" */
export const JOIN_TIMEOUT_MS = 4500;
/** Quick Match: how long a proposed pairing may take to connect before re-queueing */
export const QUICKMATCH_HANDSHAKE_MS = 5000;
export const JOIN_RETRY_MS = 600;

// ------------------------------------------------------------------ channels

export const QUICKMATCH_TOPIC = 'dbw:quickmatch';
export const ONLINE_PRESENCE_TOPIC = 'dbw:online';

export function roomTopic(roomId: string): string {
  return `dbw:room:${roomId}`;
}

/** Room codes skip look-alikes (0/O, 1/I) so they read cleanly aloud */
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 4;

function randomInts(count: number): Uint32Array {
  const values = new Uint32Array(count);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(values);
  } else {
    for (let i = 0; i < count; i++) values[i] = Math.floor(Math.random() * 0xffffffff);
  }
  return values;
}

export function generateRoomCode(): string {
  let code = '';
  for (const n of randomInts(ROOM_CODE_LENGTH)) code += ROOM_CODE_ALPHABET[n % ROOM_CODE_ALPHABET.length];
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{4}$/.test(code);
}

/** Random per-tab peer id (getRandomValues works outside secure contexts too) */
export function generatePeerId(): string {
  return Array.from(randomInts(4), (n) => n.toString(16).padStart(8, '0')).join('');
}

// ------------------------------------------------------------------ presence

export type PresenceStatus = 'online' | 'searching' | 'matched' | 'host' | 'guest';

export interface PresenceMeta {
  peerId: string;
  /** Wall-clock ms when this peer started searching / joined (Quick Match queue order) */
  joinedAt: number;
  status: PresenceStatus;
  /** Quick Match: the peer this one is shaking hands with */
  partner?: string;
  v: number;
}

// ------------------------------------------------------------------ messages

export type NetRole = 'host' | 'guest';

export type LeaveReason = 'left' | 'forfeit';

export type JoinRejectReason = 'full' | 'version';

/** Fighter fields that changed since the previous snapshot */
export type FighterDelta = Partial<FighterState>;

export interface SnapshotKeyframe {
  seq: number;
  key: true;
  snapshot: NetMatchSnapshot;
}

export interface SnapshotDeltaFrame {
  seq: number;
  key: false;
  /** seq of the frame this delta builds on (always the previous one) */
  base: number;
  snapshot: Omit<NetMatchSnapshot, 'fighters'> & { fighters: [FighterDelta, FighterDelta] };
}

export type SnapshotFrame = SnapshotKeyframe | SnapshotDeltaFrame;

export type NetMessage =
  | { type: 'join_request'; from: string; v: number }
  | { type: 'join_accept'; from: string; to: string }
  | { type: 'join_reject'; from: string; to: string; reason: JoinRejectReason }
  /** Warrior Select: pick, Ready toggle, and (host only) Standard / Classic */
  | { type: 'select_update'; from: string; warriorId: string; ready: boolean; combatMode: GameplayMode }
  | {
      type: 'match_start';
      from: string;
      matchNo: number;
      hostWarrior: string;
      guestWarrior: string;
      combatMode: GameplayMode;
    }
  | { type: 'input'; from: string; seq: number; input: PlayerInput }
  | { type: 'snapshot'; from: string; matchNo: number; snapshot: SnapshotFrame }
  | { type: 'events'; from: string; matchNo: number; events: SimEvent[] }
  | { type: 'ping'; from: string; t: number }
  | { type: 'pong'; from: string; t: number }
  | { type: 'rematch_vote'; from: string; ready: boolean }
  | { type: 'select_vote'; from: string; ready: boolean }
  | { type: 'return_select'; from: string }
  | { type: 'leave'; from: string; reason: LeaveReason };

// ------------------------------------------------------------------ encoding

const QUANTUM = 1000;

function quantize(value: number): number {
  return Number.isInteger(value) ? value : Math.round(value * QUANTUM) / QUANTUM;
}

/**
 * Rounds every number in a JSON-like tree to 1/1000 in place: millimetre /
 * millisecond precision, a far shorter payload than full float noise.
 */
export function quantizeInPlace(value: unknown): void {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const v: unknown = value[i];
      if (typeof v === 'number') value[i] = quantize(v);
      else if (v !== null && typeof v === 'object') quantizeInPlace(v);
    }
    return;
  }
  if (value === null || typeof value !== 'object') return;
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const v = record[key];
    if (typeof v === 'number') record[key] = quantize(v);
    else if (v !== null && typeof v === 'object') quantizeInPlace(v);
  }
}

/** A quantized copy of a batch of events (the originals stay with local listeners) */
export function encodeEvents(events: readonly SimEvent[]): SimEvent[] {
  return events.map((ev) => {
    const copy = { ...ev };
    quantizeInPlace(copy);
    return copy;
  });
}

function diffFighter(prev: FighterState, next: FighterState): FighterDelta {
  const a = prev as unknown as Record<string, unknown>;
  const b = next as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(b)) {
    if (key === 'statuses') {
      if (
        prev.statuses.invulnerable !== next.statuses.invulnerable ||
        prev.statuses.slowed !== next.statuses.slowed ||
        prev.statuses.stunned !== next.statuses.stunned
      ) {
        out.statuses = next.statuses;
      }
    } else if (a[key] !== b[key]) {
      out[key] = b[key];
    }
  }
  return out as FighterDelta;
}

/**
 * Host side: quantizes snapshots and sends a full keyframe once a second with
 * per-field fighter deltas in between (the fighters are most of the payload, and
 * most of their ~100 fields sit still from one frame to the next). The room
 * channel is ordered, so each delta builds on the frame before it.
 */
export class SnapshotEncoder {
  private seq = 0;
  private last: NetMatchSnapshot | null = null;
  private sinceKeyframe = 0;

  public reset(): void {
    this.seq = 0;
    this.last = null;
    this.sinceKeyframe = 0;
  }

  /** Takes ownership of `snapshot` (quantized in place) */
  public encode(snapshot: NetMatchSnapshot): SnapshotFrame {
    quantizeInPlace(snapshot);
    this.seq += 1;
    const prev = this.last;
    this.last = snapshot;
    if (!prev || this.sinceKeyframe >= SNAPSHOT_KEYFRAME_EVERY - 1) {
      this.sinceKeyframe = 0;
      return { seq: this.seq, key: true, snapshot };
    }
    this.sinceKeyframe += 1;
    return {
      seq: this.seq,
      key: false,
      base: this.seq - 1,
      snapshot: {
        ...snapshot,
        fighters: [
          diffFighter(prev.fighters[0], snapshot.fighters[0]),
          diffFighter(prev.fighters[1], snapshot.fighters[1]),
        ],
      },
    };
  }
}

/**
 * Guest side: rebuilds full snapshots from keyframes + deltas. After a gap (a
 * lost frame on reconnect) deltas are skipped until the next keyframe.
 */
export class SnapshotDecoder {
  private lastSeq = -1;
  private last: NetMatchSnapshot | null = null;

  public reset(): void {
    this.lastSeq = -1;
    this.last = null;
  }

  public decode(frame: SnapshotFrame): NetMatchSnapshot | null {
    if (frame.key) {
      this.last = frame.snapshot;
      this.lastSeq = frame.seq;
      return frame.snapshot;
    }
    const prev = this.last;
    if (!prev || frame.base !== this.lastSeq) return null;
    const [d0, d1] = frame.snapshot.fighters;
    const snapshot: NetMatchSnapshot = {
      ...frame.snapshot,
      fighters: [
        { ...prev.fighters[0], ...d0 },
        { ...prev.fighters[1], ...d1 },
      ],
    };
    this.last = snapshot;
    this.lastSeq = frame.seq;
    return snapshot;
  }
}
