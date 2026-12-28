import { MAX_FRAME_DELTA_SEC, SIMULATION_STEP_SEC } from '../engine/constants';
import type { CourtGeometry } from '../engine/court';
import { GameSimulation, resolveOpponentChoice, type MatchWarriorIds } from '../engine/simulation';
import {
  lineupToSlots,
  repairTeamLineup,
  rollTeamSlotWarrior,
  slotsToLineup,
  teammateSlotOf,
  type TeamLineup,
} from '../engine/teams';
import {
  createEmptyPlayerInput,
  type FighterId,
  type GameStateSnapshot,
  type GameplayMode,
  type MatchFormat,
  type MatchPhase,
  type NetMatchSnapshot,
  type OpponentChoice,
  type PlayerInput,
  type SimEvent,
  type SlotController,
  type Team,
} from '../engine/types';
import {
  DEFAULT_WARRIOR_ID,
  PLAYABLE_WARRIOR_IDS,
  isWarriorId,
} from '../engine/warriors/registry';
import type { MapId } from '../engine/maps';
import { GameInputController, type MatchMode } from './input';
import { MapSelection } from './mapSelection';
import { gameSettings } from './settings';

/** Online guest: share of the real (non-latency) position divergence corrected per snapshot */
const GUEST_X_BLEND = 0.18;
/** Online guest: a divergence beyond this many world units is corrected at once */
const GUEST_X_SNAP_DISTANCE = 1.4;
/**
 * Online guest: never run the match more than this far past the newest host snapshot
 * (a slow host frame rate would otherwise let the guest drift ahead, then snap back)
 */
const GUEST_MAX_EXTRAPOLATION_SEC = 0.1;

/**
 * The online match link the session drives every frame (implemented in
 * src/net/onlineSession.ts). The session owns the fixed-timestep loop; the link
 * only moves inputs, snapshots and events over the network.
 */
export interface MatchNetLink {
  readonly role: 'host' | 'guest';
  /** True while the match must not advance (rival gone, not connected) */
  isHalted(): boolean;

  /** Host: the rival's input for the next combat tick (presses since the last tick are latched) */
  takeRemoteInput(): PlayerInput;
  /** Host: once per rendered frame after stepping: streams events and paced snapshots */
  onHostFrame(simulation: GameSimulation, events: readonly SimEvent[], deltaSec: number): void;

  /** Guest: the newest authoritative snapshot not applied yet (null if none arrived) */
  takeSnapshot(): NetMatchSnapshot | null;
  /** Guest: host events received since the last frame (drive audio / VFX / popups) */
  takeHostEvents(): SimEvent[];
  /** Guest: the local player's input for this tick (the link paces and latches sends) */
  sendLocalInput(input: PlayerInput): void;
  /** Guest: snapshots are fresh enough to keep predicting between them */
  canPredict(): boolean;
  /** Guest: own predicted x from about one round trip ago (NaN if unknown) */
  pastPredictedX(): number;
  /** Guest: own predicted x after a tick that ended `agoSec` ago (a frame may step several) */
  recordPredictedX(x: number, agoSec: number): void;
  shiftPredictedX(dx: number): void;
}

/** Offline settings put aside while an online room is open */
interface OfflineState {
  roster: WarriorRoster;
  matchMode: MatchMode;
  localTeam: Team;
  gameplayMode: GameplayMode;
  playerRandom: boolean;
  /** Online play is always a 1v1: an offline 2v2 setup comes back afterwards */
  matchFormat: MatchFormat;
  deathmatch: boolean;
}

export type SimEventListener = (events: readonly SimEvent[]) => void;

/** [Team 0 warriorId, Team 1 warriorId] */
export type WarriorRoster = readonly [string, string];

const ROSTER_STORAGE_KEY = 'dodgeball-warriors:roster:v1';

function loadRoster(): WarriorRoster {
  const fallback: WarriorRoster = [DEFAULT_WARRIOR_ID, DEFAULT_WARRIOR_ID];
  if (typeof window === 'undefined') return fallback;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(ROSTER_STORAGE_KEY) ?? 'null');
    if (
      Array.isArray(parsed) &&
      parsed.length === 2 &&
      parsed.every((id) => typeof id === 'string' && isWarriorId(id))
    ) {
      return [parsed[0], parsed[1]];
    }
  } catch {
    // Ignore corrupt or blocked storage
  }
  return fallback;
}

const OPPONENT_STORAGE_KEY = 'dodgeball-warriors:ai-opponent:v1';
const PLAYER_RANDOM_STORAGE_KEY = 'dodgeball-warriors:player-random:v1';

function loadPlayerRandom(): boolean {
  try {
    return window.localStorage.getItem(PLAYER_RANDOM_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function loadOpponentChoice(): OpponentChoice {
  try {
    const saved = window.localStorage.getItem(OPPONENT_STORAGE_KEY);
    if (saved && PLAYABLE_WARRIOR_IDS.includes(saved)) return saved;
  } catch {
    // Ignore blocked storage
  }
  return 'random';
}

function saveRoster(roster: WarriorRoster): void {
  try {
    window.localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(roster));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

const LINEUP_STORAGE_KEY = 'dodgeball-warriors:team-lineup:v1';

/** The saved 2v2 setup: warriors in slot order [A0, B0, A1, B1] and which slots re-roll every match */
interface StoredLineup {
  readonly lineup: TeamLineup;
  /** Random pick per slot (slot order) */
  readonly random: readonly boolean[];
}

/**
 * The saved 2v2 setup, or the default one (the default warrior leading each team). A team's two
 * warriors always differ: a lineup saved before that rule is repaired on load (repairTeamLineup).
 */
function loadLineup(): StoredLineup {
  const fallback: StoredLineup = {
    lineup: slotsToLineup(
      repairTeamLineup([DEFAULT_WARRIOR_ID, DEFAULT_WARRIOR_ID, DEFAULT_WARRIOR_ID, DEFAULT_WARRIOR_ID], PLAYABLE_WARRIOR_IDS),
    ),
    random: [false, false, false, false],
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(LINEUP_STORAGE_KEY) ?? 'null');
    if (parsed && typeof parsed === 'object') {
      const { slots, random } = parsed as { slots?: unknown; random?: unknown };
      if (
        Array.isArray(slots) &&
        slots.length === 4 &&
        slots.every((id) => typeof id === 'string' && isWarriorId(id))
      ) {
        const flags = Array.isArray(random) && random.length === 4 ? random.map((r) => r === true) : fallback.random;
        return { lineup: slotsToLineup(repairTeamLineup(slots as string[], PLAYABLE_WARRIOR_IDS)), random: flags };
      }
    }
  } catch {
    // Ignore corrupt or blocked storage
  }
  return fallback;
}

function saveLineup(lineup: TeamLineup, random: readonly boolean[]): void {
  try {
    window.localStorage.setItem(LINEUP_STORAGE_KEY, JSON.stringify({ slots: lineupToSlots(lineup), random }));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function fighterEventSignature(
  snap: Readonly<GameStateSnapshot>,
  slot: FighterId,
): string {
  const f = snap.fighters[slot];
  const hud = snap.fightersHud[slot];
  return `${f.hp}|${f.jumpTimer > 0 ? 1 : 0}|${f.tauntText ?? ''}|${hud.ultReady ? 1 : 0}|${hud.ultActive ? 1 : 0}|${hud.sunrayCanCancel ? 1 : 0}`;
}

/** Every fighter's event signature (two in a 1v1, four in a 2v2) */
function matchEventSignatures(snap: Readonly<GameStateSnapshot>): string[] {
  return snap.fighters.map((_, slot) => fighterEventSignature(snap, slot));
}

function signaturesChanged(prev: readonly string[], next: readonly string[]): boolean {
  return prev.length !== next.length || prev.some((sig, i) => sig !== next[i]);
}

/** Idle inputs for every fighter slot */
function idleInputs(count: number): PlayerInput[] {
  return Array.from({ length: count }, () => createEmptyPlayerInput());
}

/** Slot-ordered warriors as the simulation takes them (two for a 1v1, four for a 2v2) */
function toMatchWarriorIds(ids: readonly string[]): MatchWarriorIds {
  return ids.length >= 4 ? [ids[0], ids[1], ids[2], ids[3]] : [ids[0], ids[1]];
}

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

export interface FlowState {
  readonly phase: MatchPhase;
  readonly paused: boolean;
}

const MATCH_PHASES: ReadonlySet<MatchPhase> = new Set(['countdown', 'playing', 'ended']);

/** True for phases where the arena match (HUD, timers, combat) is on screen */
export function isMatchPhase(phase: MatchPhase): boolean {
  return MATCH_PHASES.has(phase);
}

/**
 * Coordinates the pure GameSimulation fixed-timestep loop, GameInputController,
 * the screen flow (menu -> select -> countdown -> playing -> ended), pause,
 * SimEvent fan-out (audio, VFX, camera shake, popups) and HUD snapshots.
 */
export class GameSession {
  public readonly simulation: GameSimulation;
  public readonly input: GameInputController;
  /** The arena picked in the match setup (Map Selector) */
  public readonly mapSelection = new MapSelection();

  private accumulatorSec = 0;
  private hudEmitAccumulatorSec = 0;
  private hudSnapshot: GameStateSnapshot;
  private readonly hudListeners = new Set<() => void>();
  private readonly simEventListeners = new Set<SimEventListener>();
  private roster: WarriorRoster;
  /** 2v2 warriors, two a side (slot order [A0, B0, A1, B1] via lineupToSlots) */
  private lineup: TeamLineup;
  /** 2v2: which slots are Random picks, re-rolled every match (slot order) */
  private lineupRandom: readonly boolean[];
  /** The current match's warriors by fighter slot (2 in a 1v1, 4 in a 2v2): what the scene draws */
  private matchRoster: readonly string[];
  private opponentChoice: OpponentChoice = 'random';
  /** The local fighter is a random pick, re-rolled every match */
  private playerRandom = false;
  private readonly rosterListeners = new Set<() => void>();
  private flow: FlowState = { phase: 'menu', paused: false };
  private readonly flowListeners = new Set<() => void>();
  /** Online room link (null offline) */
  private netLink: MatchNetLink | null = null;
  private offlineState: OfflineState | null = null;
  /** Online guest: phase of the last applied host snapshot (a predicted KO never ends the match) */
  private guestAuthPhase: MatchPhase | null = null;
  /** Online guest: simulated seconds since the last applied host snapshot */
  private guestExtrapolatedSec = 0;

  constructor() {
    this.roster = loadRoster();
    const stored = loadLineup();
    this.lineup = stored.lineup;
    this.lineupRandom = stored.random;
    this.opponentChoice = loadOpponentChoice();
    this.playerRandom = loadPlayerRandom();
    this.input = new GameInputController(0);
    this.matchRoster = this.currentFormatRoster();
    const initConfig = this.input.getConfig();
    this.simulation = new GameSimulation(toMatchWarriorIds(this.matchRoster), { deathmatch: initConfig.deathmatch });
    this.simulation.reset(undefined, 'menu', initConfig.gameplayMode, initConfig.deathmatch);
    this.hudSnapshot = this.simulation.getSnapshot();
    this.mapSelection.applyTo(this.simulation);

    // Keep GameInputController synced when gameplayMode is changed via Settings.
    // While a match is live (countdown/playing), defer applying to input/sim until the next match/restart.
    gameSettings.subscribe(() => {
      const nextMode = gameSettings.getSnapshot().gameplayMode;
      if (this.isOnline()) {
        if (this.offlineState && this.offlineState.gameplayMode !== nextMode) {
          this.offlineState = { ...this.offlineState, gameplayMode: nextMode };
        }
        return;
      }
      if (this.flow.phase === 'countdown' || this.flow.phase === 'playing') {
        return;
      }
      if (this.input.getConfig().gameplayMode !== nextMode) {
        this.input.setGameplayMode(nextMode, false);
      }
    });
  }

  /** The warriors a match in the current format starts with, by fighter slot */
  private currentFormatRoster(): readonly string[] {
    return this.isTeamFormat() ? lineupToSlots(this.lineup) : [this.roster[0], this.roster[1]];
  }

  /** True while the 2v2 format is set up (never online: online play is a 1v1) */
  public isTeamFormat = (): boolean => {
    return this.input.getConfig().matchFormat === '2v2' && !this.isOnline();
  };

  // ---------------------------------------------------------------- stores

  public subscribeFlow = (listener: () => void): (() => void) => {
    this.flowListeners.add(listener);
    return () => {
      this.flowListeners.delete(listener);
    };
  };

  /** Changes only on phase / pause transitions (safe for React subscriptions) */
  public getFlow = (): FlowState => {
    return this.flow;
  };

  public subscribeRoster = (listener: () => void): (() => void) => {
    this.rosterListeners.add(listener);
    return () => {
      this.rosterListeners.delete(listener);
    };
  };

  public getRoster = (): WarriorRoster => {
    return this.roster;
  };

  /**
   * The current match's warriors by fighter slot: [Team 0, Team 1] in a 1v1, [A0, B0, A1, B1] in a
   * 2v2 (stable until it changes; notifies roster listeners)
   */
  public getMatchRoster = (): readonly string[] => {
    return this.matchRoster;
  };

  /** Active court geometry of the simulation (notifies roster listeners on format / Deathmatch changes) */
  public getMatchCourt = (): CourtGeometry => {
    return this.simulation.getCourt();
  };

  /** 2v2 lineup, two warriors a side (notifies roster listeners) */
  public getLineup = (): TeamLineup => {
    return this.lineup;
  };

  /** 2v2: Random flag per fighter slot (slot order); notifies roster listeners */
  public getLineupRandom = (): readonly boolean[] => {
    return this.lineupRandom;
  };

  /**
   * 1v1 or 2v2 (offline only). Outside the menu / select screens the match restarts in the new
   * format; on them the 3D roster is rebuilt for it.
   */
  public setMatchFormat = (format: MatchFormat): void => {
    if (this.isOnline() || this.input.getConfig().matchFormat === format) return;
    this.input.setMatchFormat(format);
    const phase = this.flow.phase;
    this.restart(phase === 'menu' || phase === 'lobby' || phase === 'select' ? phase : 'countdown', false);
    this.notifyRoster();
  };

  /**
   * Standard (1.0x) or Deathmatch (0.8x x 0.8x) court (offline). Rebuilds active court bounds cleanly.
   */
  public setDeathmatch = (deathmatch: boolean): void => {
    if (this.isOnline() || this.input.getConfig().deathmatch === deathmatch) return;
    this.input.setDeathmatch(deathmatch);
    const phase = this.flow.phase;
    this.restart(phase === 'menu' || phase === 'lobby' || phase === 'select' ? phase : 'countdown', false);
    this.notifyRoster();
  };

  public toggleDeathmatch = (): void => {
    this.setDeathmatch(!this.input.getConfig().deathmatch);
  };

  /**
   * 2v2: pick fighter slot `slot`'s warrior (slot order [A0, B0, A1, B1]); turns its Random off. A
   * team's two warriors differ: the teammate's own pick is refused, and a Random teammate that rolled
   * this warrior rolls another.
   */
  public setSlotWarrior = (slot: FighterId, warriorId: string): void => {
    if (!isWarriorId(warriorId) || slot < 0 || slot > 3) return;
    const ids = lineupToSlots(this.lineup);
    const wasRandom = this.lineupRandom[slot];
    if (ids[slot] === warriorId && !wasRandom) return;
    const mateSlot = teammateSlotOf(slot);
    if (ids[mateSlot] === warriorId && !this.lineupRandom[mateSlot]) return;
    ids[slot] = warriorId;
    if (ids[mateSlot] === warriorId) ids[mateSlot] = rollTeamSlotWarrior(ids, mateSlot, PLAYABLE_WARRIOR_IDS, Math.random);
    this.lineup = slotsToLineup(ids);
    if (wasRandom) this.lineupRandom = this.lineupRandom.map((r, i) => (i === slot ? false : r));
    saveLineup(this.lineup, this.lineupRandom);
    this.restartForRosterChange();
    this.notifyRoster();
  };

  /**
   * 2v2: Random for one slot: rolls a warrior now (tap again to re-roll) and again every match, never
   * its teammate's (rollTeamSlotWarrior)
   */
  public rollRandomSlot = (slot: FighterId): void => {
    if (slot < 0 || slot > 3) return;
    const ids = lineupToSlots(this.lineup);
    ids[slot] = rollTeamSlotWarrior(ids, slot, PLAYABLE_WARRIOR_IDS, Math.random, true);
    this.lineup = slotsToLineup(ids);
    if (!this.lineupRandom[slot]) this.lineupRandom = this.lineupRandom.map((r, i) => (i === slot ? true : r));
    saveLineup(this.lineup, this.lineupRandom);
    this.restartForRosterChange();
    this.notifyRoster();
  };

  /** A changed pick restarts the screen it was made on (a live match starts over) */
  private restartForRosterChange(): void {
    const phase = this.flow.phase;
    this.restart(phase === 'menu' || phase === 'lobby' || phase === 'select' ? phase : 'countdown', false);
  }

  /** Vs AI opponent pick ('random' re-rolls every match); notifies roster listeners */
  public getOpponentChoice = (): OpponentChoice => {
    return this.opponentChoice;
  };

  public setOpponentChoice = (choice: OpponentChoice): void => {
    if (choice !== 'random' && !PLAYABLE_WARRIOR_IDS.includes(choice)) return;
    if (choice === this.opponentChoice) return;
    this.saveOpponentChoice(choice);
    const { localTeam } = this.input.getConfig();
    if (choice !== 'random' && this.roster[localTeam === 0 ? 1 : 0] !== choice) {
      this.setWarrior(localTeam === 0 ? 1 : 0, choice);
    } else {
      this.notifyRoster();
    }
  };

  private saveOpponentChoice(choice: OpponentChoice): void {
    this.opponentChoice = choice;
    try {
      window.localStorage.setItem(OPPONENT_STORAGE_KEY, choice);
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Offline 1v1: puts `controller` (AI / P1 / P2) on Blue (0) or Red (1)
   * (GameInputController.setDuelController). Picks stay with their side, not with whoever moved:
   * a Random side stays Random, and the side the AI takes over keeps the warrior shown there.
   */
  public setDuelController = (team: Team, controller: SlotController): void => {
    if (this.isOnline()) return;
    const randomBefore = this.getDuelRandom();
    const before = this.input.getConfig().duelControllers;
    this.input.setDuelController(team, controller);
    if (this.input.getConfig().duelControllers === before) return;
    const { localTeam } = this.input.getConfig();
    const aiTeam: Team = localTeam === 0 ? 1 : 0;
    if (this.playerRandom !== randomBefore[localTeam]) this.savePlayerRandom(randomBefore[localTeam]);
    if (this.isVsAi()) {
      const shown = this.roster[aiTeam];
      const choice: OpponentChoice = randomBefore[aiTeam] || !PLAYABLE_WARRIOR_IDS.includes(shown) ? 'random' : shown;
      if (choice !== this.opponentChoice) this.saveOpponentChoice(choice);
    }
    this.notifyRoster();
  };

  /**
   * 1v1 (offline): which side is a Random pick, [Blue, Red]: the local side's own flag, the AI side's
   * 'random' pick. A new array each call: read it outside React renders, or derive it there.
   */
  public getDuelRandom = (): [boolean, boolean] => {
    const { localTeam } = this.input.getConfig();
    const aiRandom = this.isVsAi() && this.opponentChoice === 'random';
    return localTeam === 0 ? [this.playerRandom, aiRandom] : [aiRandom, this.playerRandom];
  };

  /** True when the non-local team is driven by the AI (same rule as input sampling) */
  public isVsAi = (): boolean => {
    const { matchMode } = this.input.getConfig();
    return matchMode === 'solo' || matchMode === 'aivai';
  };

  /** True while an online room is open (the rival is a remote player) */
  public isOnline = (): boolean => {
    return this.input.getConfig().matchMode === 'online';
  };

  /** True while the local fighter is a Random pick (re-rolled every match) */
  public getPlayerRandom = (): boolean => {
    return this.playerRandom;
  };

  private savePlayerRandom(value: boolean): void {
    this.playerRandom = value;
    try {
      window.localStorage.setItem(PLAYER_RANDOM_STORAGE_KEY, value ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }

  /** Pick a specific warrior for the local side (turns Random off) */
  public choosePlayerWarrior = (warriorId: string): void => {
    if (!isWarriorId(warriorId)) return;
    if (this.isOnline()) this.playerRandom = false;
    else this.savePlayerRandom(false);
    this.setWarrior(this.input.getConfig().localTeam, warriorId);
    this.notifyRoster();
  };

  /** Random for the local side: rolls a warrior now (tap again to re-roll) and again every match */
  public rollRandomPlayer = (): void => {
    this.savePlayerRandom(true);
    const team = this.input.getConfig().localTeam;
    const current = this.roster[team];
    let pick = resolveOpponentChoice('random');
    for (let tries = 0; pick === current && PLAYABLE_WARRIOR_IDS.length > 1 && tries < 8; tries++) {
      pick = resolveOpponentChoice('random');
    }
    this.setWarrior(team, pick);
    this.notifyRoster();
  };

  /**
   * Pick the rival side's warrior: the AI's fixed pick (vs AI), or player 2's on a
   * shared screen. Online the rival picks for themselves, so this does nothing.
   */
  public chooseOpponentWarrior = (warriorId: string): void => {
    if (this.isOnline() || !isWarriorId(warriorId)) return;
    if (this.isVsAi()) {
      this.setOpponentChoice(warriorId);
      return;
    }
    const { localTeam } = this.input.getConfig();
    this.setWarrior(localTeam === 0 ? 1 : 0, warriorId);
  };

  /**
   * Random for the rival side: rolls a preview now (tap again to re-roll). Vs AI it also
   * re-rolls every match; player 2 on a shared screen keeps the rolled pick.
   */
  public rollRandomOpponent = (): void => {
    if (this.isOnline()) return;
    if (this.isVsAi()) this.setOpponentChoice('random');
    const { localTeam } = this.input.getConfig();
    const team: Team = localTeam === 0 ? 1 : 0;
    const current = this.roster[team];
    let pick = resolveOpponentChoice('random');
    for (let tries = 0; pick === current && PLAYABLE_WARRIOR_IDS.length > 1 && tries < 8; tries++) {
      pick = resolveOpponentChoice('random');
    }
    this.setWarrior(team, pick);
    this.notifyRoster();
  };

  public subscribeHud = (listener: () => void): (() => void) => {
    this.hudListeners.add(listener);
    return () => {
      this.hudListeners.delete(listener);
    };
  };

  public subscribeEvents = (listener: SimEventListener): (() => void) => {
    this.simEventListeners.add(listener);
    return () => {
      this.simEventListeners.delete(listener);
    };
  };

  public getHudSnapshot = (): GameStateSnapshot => {
    return this.hudSnapshot;
  };

  // ---------------------------------------------------------------- flow

  public goToMenu = (): void => {
    this.restart('menu');
  };

  /** Online matchmaking screen (idle orbiting arena behind it) */
  public goToLobby = (): void => {
    this.restart('lobby');
  };

  // ---------------------------------------------------------------- online

  /** Attaches (or detaches) the online match link driving this session */
  public setNetLink = (link: MatchNetLink | null): void => {
    this.netLink = link;
    this.accumulatorSec = 0;
    this.guestAuthPhase = null;
  };

  /**
   * Switches to an online room as `localTeam` (host = 0, guest = 1). The offline
   * roster / mode / side are put aside and come back with exitOnline(). The local
   * player keeps their warrior pick on their new side.
   */
  public enterOnline = (localTeam: Team): void => {
    const config = this.input.getConfig();
    if (!this.offlineState) {
      // Online play is a standard 1v1: an offline 2v2 / Deathmatch setup waits aside
      this.input.setMatchFormat('1v1', false);
      this.input.setDeathmatch(false, false);
      this.offlineState = {
        roster: this.roster,
        matchMode: config.matchMode,
        localTeam: this.input.getConfig().localTeam,
        gameplayMode: config.gameplayMode,
        playerRandom: this.playerRandom,
        matchFormat: config.matchFormat,
        deathmatch: config.deathmatch,
      };
    }
    const myPick = this.offlineState.roster[this.offlineState.localTeam];
    this.input.setMatchMode('online');
    this.input.setLocalTeam(localTeam);
    this.playerRandom = false;
    this.roster = localTeam === 0 ? [myPick, DEFAULT_WARRIOR_ID] : [DEFAULT_WARRIOR_ID, myPick];
    // The backdrop becomes the room's standard 1v1: no 2v2, no Deathmatch, no offline opponent left on stage
    this.restart(this.flow.phase);
    this.notifyRoster();
  };

  /** Leaves online play: restores the offline roster, mode, side and gameplay style */
  public exitOnline = (): void => {
    this.netLink = null;
    this.guestAuthPhase = null;
    const saved = this.offlineState;
    if (!saved) return;
    this.offlineState = null;
    this.input.setMatchMode(saved.matchMode);
    this.input.setLocalTeam(saved.localTeam);
    this.input.setGameplayMode(saved.gameplayMode, false);
    this.input.setMatchFormat(saved.matchFormat, false);
    this.input.setDeathmatch(saved.deathmatch, false);
    this.playerRandom = saved.playerRandom;
    this.roster = saved.roster;
    this.notifyRoster();
  };

  /** Online Warrior Select: both picks as agreed over the network (never persisted) */
  public setOnlineRoster = (roster: WarriorRoster): void => {
    if (!isWarriorId(roster[0]) || !isWarriorId(roster[1])) return;
    if (roster[0] === this.roster[0] && roster[1] === this.roster[1]) return;
    this.roster = [roster[0], roster[1]];
    const phase = this.flow.phase;
    if (phase === 'select' || phase === 'lobby' || phase === 'menu') this.restart(phase);
    this.notifyRoster();
  };

  /** Online: a fresh synchronized match with the agreed roster and Standard / Classic mode */
  public startOnlineMatch = (roster: WarriorRoster, mode: GameplayMode): void => {
    if (!isWarriorId(roster[0]) || !isWarriorId(roster[1])) return;
    this.input.setGameplayMode(mode, false);
    this.roster = [roster[0], roster[1]];
    this.notifyRoster();
    this.restart('countdown');
  };

  public goToSelect = (): void => {
    if (isMatchPhase(this.flow.phase)) {
      // Leaving a match: wipe HP, projectiles, timers and stats
      this.restart('select');
    } else {
      this.simulation.setPhase('select');
      this.setFlow({ phase: 'select', paused: false });
    }
  };

  /** True when at least one side (2v2: one slot) is set to Random (offline) */
  public hasRandomPick = (): boolean => {
    if (this.isTeamFormat()) return this.lineupRandom.some(Boolean);
    return !this.isOnline() && (this.playerRandom || (this.isVsAi() && this.opponentChoice === 'random'));
  };

  /** Picks the arena (or Random), shown behind the menus at once. A live match keeps its own, a guest the host's */
  public setSelectedMap = (mapId: MapId): void => {
    if (this.netLink?.role === 'guest' || !this.mapSelection.select(mapId) || isMatchPhase(this.flow.phase)) return;
    this.mapSelection.applyTo(this.simulation);
    this.publishHudSnapshot();
  };

  /** Fresh match with the current roster, starting at the 3-2-1 countdown */
  public startMatch = (): void => {
    this.restart('countdown', true);
  };

  /** Rematch / Restart with the exact same warriors currently on the battlefield */
  public rematch = (): void => {
    this.restart('countdown', false);
  };

  /** Re-roll any Random picks and start a fresh match */
  public rerollMatch = (): void => {
    this.restart('countdown', true);
  };

  /** Back-compat alias used by older HUD code */
  public resetMatch = (): void => {
    this.restart('countdown', false);
  };

  /** Online, the pause menu is only an overlay: the live match keeps running */
  public setPaused = (paused: boolean): void => {
    const canPause = this.flow.phase === 'countdown' || this.flow.phase === 'playing';
    const next = paused && canPause;
    if (next === this.flow.paused) return;
    if (!this.netLink) {
      this.accumulatorSec = 0;
      // A key tapped behind the pause menu is not a move
      this.input.dropLatches();
    }
    this.setFlow({ ...this.flow, paused: next });
  };

  public togglePause = (): void => {
    this.setPaused(!this.flow.paused);
  };

  /** Swaps one team's warrior; outside the menu/select screens it restarts the match */
  public setWarrior = (team: Team, warriorId: string): void => {
    if (!isWarriorId(warriorId) || this.roster[team] === warriorId) return;
    this.roster = team === 0 ? [warriorId, this.roster[1]] : [this.roster[0], warriorId];
    if (!this.isOnline()) saveRoster(this.roster);
    const phase = this.flow.phase;
    this.restart(phase === 'menu' || phase === 'lobby' || phase === 'select' ? phase : 'countdown', false);
    this.notifyRoster();
  };

  private notifyRoster(): void {
    for (const listener of this.rosterListeners) {
      listener();
    }
  }

  /**
   * New match / rematch: lock in the Random picks. A Random local fighter and a Random
   * (or fixed) AI opponent each roll here, so every rematch can be a surprise.
   */
  private resolveRandomPicks(): void {
    // Online picks are agreed with the rival before the match: never re-roll them
    if (this.isOnline()) return;
    if (this.isTeamFormat()) {
      // 2v2: every Random slot rolls (whoever drives it), never its teammate's warrior, and never
      // into a duo mirror while another roll avoids one
      if (!this.lineupRandom.some(Boolean)) return;
      const ids = lineupToSlots(this.lineup);
      for (let slot = 0; slot < ids.length; slot++) {
        if (this.lineupRandom[slot]) ids[slot] = rollTeamSlotWarrior(ids, slot, PLAYABLE_WARRIOR_IDS, Math.random);
      }
      if (sameIds(ids, lineupToSlots(this.lineup))) return;
      this.lineup = slotsToLineup(ids);
      saveLineup(this.lineup, this.lineupRandom);
      this.notifyRoster();
      return;
    }
    const { localTeam } = this.input.getConfig();
    const aiTeam: Team = localTeam === 0 ? 1 : 0;
    const next: [string, string] = [this.roster[0], this.roster[1]];
    if (this.playerRandom) next[localTeam] = resolveOpponentChoice('random');
    if (this.isVsAi()) next[aiTeam] = resolveOpponentChoice(this.opponentChoice);
    if (next[0] === this.roster[0] && next[1] === this.roster[1]) return;
    this.roster = next;
    saveRoster(this.roster);
    this.notifyRoster();
  }

  /** The arena of the next reset: a new match rolls Random again, a live one starting over keeps its arena */
  private prepareMap(phase: MatchPhase, rerollRandom: boolean): void {
    if (this.netLink?.role === 'guest') {
      // The host's arena comes with its first snapshot: keep the one on screen until then
      this.simulation.setMap(this.simulation.getState().activeMapId);
      return;
    }
    const live = this.flow.phase === 'countdown' || this.flow.phase === 'playing';
    if (phase === 'countdown' && (rerollRandom || !live)) this.mapSelection.roll();
    this.mapSelection.applyTo(this.simulation);
  }

  private restart(phase: MatchPhase, rerollRandom: boolean = false): void {
    if (!this.isOnline()) {
      const desiredMode = gameSettings.getSnapshot().gameplayMode;
      if (this.input.getConfig().gameplayMode !== desiredMode) {
        this.input.setGameplayMode(desiredMode, false);
      }
    }
    if (phase === 'countdown' && rerollRandom) this.resolveRandomPicks();
    this.prepareMap(phase, rerollRandom);
    const ids = this.currentFormatRoster();
    const rosterChanged = !sameIds(ids, this.matchRoster);
    if (rosterChanged) this.matchRoster = ids;
    const inputCfg = this.input.getConfig();
    this.simulation.reset(
      toMatchWarriorIds(ids),
      phase,
      inputCfg.gameplayMode,
      inputCfg.deathmatch,
    );
    this.accumulatorSec = 0;
    this.hudEmitAccumulatorSec = 0;
    this.guestAuthPhase = null;
    this.guestExtrapolatedSec = 0;
    this.input.dropLatches();
    this.publishHudSnapshot();
    if (rosterChanged) this.notifyRoster();
    this.setFlow({ phase, paused: false });
  }

  private setFlow(next: FlowState): void {
    if (next.phase === this.flow.phase && next.paused === this.flow.paused) return;
    this.flow = next;
    for (const listener of this.flowListeners) {
      listener();
    }
  }

  // ---------------------------------------------------------------- loop

  /**
   * Called each render frame with elapsed seconds; runs deterministic 60Hz ticks
   * and fans out drained SimEvents to audio, VFX, camera shake, and popups.
   * Online, the host runs the authoritative match (the rival's input fills their
   * slot) and an online guest mirrors it (see advanceGuestFrame).
   */
  public advanceFrame(deltaSec: number): void {
    const net = this.netLink;
    // Paused: freeze the simulation entirely (3D idle VFX keep rendering).
    // An online match can't be paused: the rival keeps playing.
    if (this.flow.paused && !net) return;
    if (net?.isHalted()) return;
    if (net?.role === 'guest') {
      this.advanceGuestFrame(deltaSec, net);
      return;
    }

    const clampedDelta = Math.min(Math.max(0, deltaSec), MAX_FRAME_DELTA_SEC);
    this.accumulatorSec += clampedDelta;
    this.hudEmitAccumulatorSec += clampedDelta;

    const prevStatus = this.hudSnapshot.status;
    const prevSigs = matchEventSignatures(this.hudSnapshot);
    const remoteTeam: Team = this.input.getConfig().localTeam === 0 ? 1 : 0;

    let stepped = false;
    while (this.accumulatorSec >= SIMULATION_STEP_SEC) {
      const liveBefore = this.simulation.getState();
      // Only consume latched player inputs when combat is live: a tap in hitstop waits for its end, one
      // before the fight (menus, countdown) or after it counts for nothing
      if (liveBefore.hitstopTimer > 0 || liveBefore.phase !== 'playing') {
        if (liveBefore.phase !== 'playing') this.input.dropLatches();
        this.simulation.stepWithInputs(idleInputs(liveBefore.fighters.length), SIMULATION_STEP_SEC);
      } else {
        const inputs = this.input.sampleInputs(liveBefore);
        // Online host: the rival's slot is driven by their streamed input, never the AI
        if (net) inputs[remoteTeam] = net.takeRemoteInput();
        this.simulation.stepWithInputs(inputs, SIMULATION_STEP_SEC);
      }
      this.accumulatorSec -= SIMULATION_STEP_SEC;
      stepped = true;
    }

    const drainedEvents = this.simulation.drainEvents();
    if (drainedEvents.length > 0) {
      this.emitSimEvents(drainedEvents);
    }
    net?.onHostFrame(this.simulation, drainedEvents, clampedDelta);

    if (!stepped) return;

    const live = this.simulation.getState();
    if (live.phase !== this.flow.phase) {
      this.setFlow({ phase: live.phase, paused: false });
    }

    // Menu / select are pure 3D backdrops: no HUD snapshots needed
    if (!isMatchPhase(live.phase)) return;

    const urgentChange =
      drainedEvents.length > 0 ||
      live.status !== prevStatus ||
      signaturesChanged(prevSigs, matchEventSignatures(live));

    if (urgentChange || this.hudEmitAccumulatorSec >= 1 / 30) {
      this.hudEmitAccumulatorSec = 0;
      this.publishHudSnapshot();
    }
  }

  /**
   * Online guest frame. Applies the newest authoritative host snapshot, then keeps
   * stepping the local simulation forward until the next one arrives so every
   * timer, projectile and animation stays smooth at 60fps:
   * - the local fighter's movement is predicted at once (no input lag), and the
   *   snapshot only blends in the real divergence from the host (no rubber-band);
   * - everything else extrapolates with the inputs the host last applied, so
   *   skills appear when the host confirms them (no predicted-then-undone flicker);
   * - locally predicted events are dropped: the host's real events drive audio,
   *   VFX and popups, and the screen flow follows the host's phase.
   */
  private advanceGuestFrame(deltaSec: number, net: MatchNetLink): void {
    const clampedDelta = Math.min(Math.max(0, deltaSec), MAX_FRAME_DELTA_SEC);
    const localTeam = this.input.getConfig().localTeam;
    const remoteTeam: Team = localTeam === 0 ? 1 : 0;

    const prevStatus = this.hudSnapshot.status;
    const prevSigs = matchEventSignatures(this.hudSnapshot);

    // 1. Authoritative state from the host
    const snapshot = net.takeSnapshot();
    if (snapshot) {
      const pastX = net.pastPredictedX();
      const correction = this.simulation.applySnapshot(
        snapshot,
        Number.isFinite(pastX)
          ? { team: localTeam, pastPredictedX: pastX, blend: GUEST_X_BLEND, snapDistance: GUEST_X_SNAP_DISTANCE }
          : undefined,
      );
      if (correction !== 0) net.shiftPredictedX(correction);
      this.guestAuthPhase = snapshot.phase;
      this.guestExtrapolatedSec = 0;
    }

    // 2. Predict forward (only while snapshots keep coming: never run away on a stall)
    const phaseNow = this.simulation.getState().phase;
    const matchLive = phaseNow === 'countdown' || phaseNow === 'playing';
    const predicting = !matchLive || net.canPredict();
    if (predicting) {
      this.accumulatorSec += clampedDelta;
    } else {
      this.accumulatorSec = 0;
      // Stalled: still tell the host what the player is doing (e.g. a key release)
      const live = this.simulation.getState();
      if (live.phase === 'playing') net.sendLocalInput(this.input.sampleInputs(live)[localTeam]);
    }
    this.hudEmitAccumulatorSec += clampedDelta;

    let stepped = false;
    while (this.accumulatorSec >= SIMULATION_STEP_SEC) {
      if (matchLive && this.guestExtrapolatedSec >= GUEST_MAX_EXTRAPOLATION_SEC) {
        // Far enough past the host: hold here until its next snapshot (inputs still flow)
        this.accumulatorSec = 0;
        const held = this.simulation.getState();
        if (held.phase === 'playing') net.sendLocalInput(this.input.sampleInputs(held)[localTeam]);
        break;
      }
      const live = this.simulation.getState();
      if (live.phase === 'playing' && live.hitstopTimer <= 0) {
        const local = this.input.sampleInputs(live)[localTeam];
        net.sendLocalInput(local);
        const me = live.fighters[localTeam];
        const predictedLocal = this.extrapolatedInput(localTeam);
        // A channeling Sun steers her beam with moveX: leave that to the host
        if (me.sunrayTimer <= 0) predictedLocal.moveX = local.moveX;
        const predictedRemote = this.extrapolatedInput(remoteTeam);
        this.simulation.stepWithInputs(
          localTeam === 0 ? [predictedLocal, predictedRemote] : [predictedRemote, predictedLocal],
          SIMULATION_STEP_SEC,
        );
      } else {
        if (live.phase !== 'playing') this.input.dropLatches();
        this.simulation.stepWithInputs(
          [createEmptyPlayerInput(), createEmptyPlayerInput()],
          SIMULATION_STEP_SEC,
        );
      }
      this.accumulatorSec -= SIMULATION_STEP_SEC;
      if (matchLive) {
        net.recordPredictedX(this.simulation.getState().fighters[localTeam].x, this.accumulatorSec);
        this.guestExtrapolatedSec += SIMULATION_STEP_SEC;
      }
      stepped = true;
    }

    // 3. Predicted events are never shown; the host's real ones are
    this.simulation.drainEvents();
    const hostEvents = net.takeHostEvents();
    if (hostEvents.length > 0) this.emitSimEvents(hostEvents);

    if (!stepped && !snapshot && hostEvents.length === 0) return;

    const live = this.simulation.getState();
    // The screen flow follows the host: a locally predicted FIGHT! or KO never flips it
    const phase = this.guestAuthPhase ?? live.phase;
    if (phase !== this.flow.phase) {
      this.setFlow({ phase, paused: false });
    }
    if (!isMatchPhase(phase)) return;

    const urgentChange =
      hostEvents.length > 0 ||
      live.status !== prevStatus ||
      signaturesChanged(prevSigs, matchEventSignatures(live));
    if (urgentChange || this.hudEmitAccumulatorSec >= 1 / 30) {
      this.hudEmitAccumulatorSec = 0;
      this.publishHudSnapshot();
    }
  }

  /**
   * Online guest: what `team` most likely does until the next snapshot. Its movement goes on; a Q / W / E press
   * was the host's to answer already, so only a held Speed of Sound charge keeps its key down.
   */
  private extrapolatedInput(team: Team): PlayerInput {
    const acked = this.simulation.getLastInputs()[team];
    const channeling = this.simulation.getState().fighters[team].sosChanneling;
    return { ...createEmptyPlayerInput(), moveX: acked.moveX, ult: acked.ult && channeling };
  }

  private emitSimEvents(events: readonly SimEvent[]): void {
    for (const listener of this.simEventListeners) {
      listener(events);
    }
  }

  private publishHudSnapshot(): void {
    this.hudSnapshot = this.simulation.getSnapshot();
    for (const listener of this.hudListeners) {
      listener();
    }
  }
}
