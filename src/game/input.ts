import { computeAiInput } from '../engine/ai';
import { computeSlotAiInput } from '../engine/ai/teamView';
import { SIMULATION_STEP_SEC } from '../engine/constants';
import {
  TEAM_CONTROLLER_PRESETS,
  assignSlotController,
  controllersToSlots,
  normalizeSlotControllers,
  routeSlotInputs,
  teamOfSlot,
  type TeamControllerPreset,
} from '../engine/teams';
import {
  createEmptyPlayerInput,
  type AiDifficulty,
  type FighterId,
  type GameStateSnapshot,
  type GameplayMode,
  type MatchFormat,
  type PlayerInput,
  type SlotController,
  type Team,
  TAUNT_CYCLE,
} from '../engine/types';
import { gameSettings } from './settings';

export type ControlMode = 'pc' | 'mobile';
/**
 * solo = you vs AI, local2p = two players on one keyboard, aivai = spectate two AIs,
 * online = you vs a remote player (the rival's input arrives over the network)
 */
export type MatchMode = 'solo' | 'local2p' | 'aivai' | 'online';

export interface InputConfigSnapshot {
  readonly controlMode: ControlMode;
  readonly matchMode: MatchMode;
  readonly localTeam: Team;
  readonly aiDifficulty: AiDifficulty;
  readonly gameplayMode: GameplayMode;
  /** Live hold state of the local player's Ultimate input (drives HUD pressed glow) */
  readonly ultPressed: boolean;
  /** Live hold state of each team's Ultimate input (for 2P / tabletop mobile HUD) */
  readonly ultPressedByTeam: readonly [boolean, boolean];
  /** 1v1 or 2v2 (offline only: online play is always a 1v1) */
  readonly matchFormat: MatchFormat;
  /** Deathmatch mode: 20% shorter & narrower playable court (0.8x x 0.8x) */
  readonly deathmatch: boolean;
  /**
   * 2v2: who drives each fighter slot, in slot order [A0, B0, A1, B1] (Team A = slots 0 and 2,
   * Team B = slots 1 and 3). The AI may drive any number of slots; P1 and P2 one each at most.
   */
  readonly slotControllers: readonly SlotController[];
  /** 2v2: live hold state of P1's and P2's Ultimate input */
  readonly ultPressedByPlayer: readonly [boolean, boolean];
  /**
   * Offline 1v1: who drives Blue (Team 0) and Red (Team 1). The offline match mode and 1v1 local
   * team follow from it (duelModeOf / duelLocalTeamOf); online play leaves it aside.
   */
  readonly duelControllers: DuelControllers;
}

/** Offline 1v1 controllers: [Blue (Team 0), Red (Team 1)] */
export type DuelControllers = readonly [SlotController, SlotController];

/** Which local player a key scheme belongs to */
export type LocalPlayer = 'p1' | 'p2';

/** The offline 1v1 mode a controller pair plays: no player = AI vs AI, one = solo, two = local 2P */
export function duelModeOf(duel: DuelControllers): 'solo' | 'local2p' | 'aivai' {
  const players = duel.filter((c) => c !== 'ai').length;
  return players === 0 ? 'aivai' : players === 1 ? 'solo' : 'local2p';
}

/**
 * The 1v1 local team of a controller pair: the camera's side in the match. A lone player's team;
 * Team 0 (Blue) when two players share the screen or nobody plays.
 */
export function duelLocalTeamOf(duel: DuelControllers): Team {
  return duelModeOf(duel) === 'solo' && duel[0] === 'ai' ? 1 : 0;
}

/** A pair fits a menu mode the way a 2v2 grid does: solo = P1 without P2, local 2P = both, AI vs AI = none */
function duelFits(duel: DuelControllers, mode: 'solo' | 'local2p' | 'aivai'): boolean {
  const hasP1 = duel.includes('p1');
  const hasP2 = duel.includes('p2');
  return mode === 'solo' ? hasP1 && !hasP2 : mode === 'local2p' ? hasP1 && hasP2 : !hasP1 && !hasP2;
}

function sameControllers(a: readonly SlotController[], b: readonly SlotController[]): boolean {
  return a.length === b.length && a.every((c, i) => c === b[i]);
}

/** The pair a menu pick starts from: solo puts P1 on `localTeam` against the AI */
function defaultDuelControllers(mode: 'solo' | 'local2p' | 'aivai', localTeam: Team): DuelControllers {
  if (mode === 'local2p') return ['p1', 'p2'];
  if (mode === 'aivai') return ['ai', 'ai'];
  return localTeam === 0 ? ['p1', 'ai'] : ['ai', 'p1'];
}

/**
 * The team the 2v2 camera sits behind: P1's, else P2's (P2 alone with the AI), else Team A
 * (four AIs). Every keyboard / touch move is screen-space, mirrored for that view.
 */
export function cameraTeamOf(controllers: readonly SlotController[]): Team {
  const p1 = controllers.indexOf('p1');
  if (p1 >= 0) return teamOfSlot(p1);
  const p2 = controllers.indexOf('p2');
  return p2 >= 0 ? teamOfSlot(p2) : 0;
}

/** Standard (Q / W cast themselves): any of these fires the Ultimate */
const SOLO_ULT_CODES = ['Space', 'KeyE', 'KeyW', 'ArrowUp'] as const;
/** Classic, and P1 in local 2P: E or Space is the Ultimate (Q / W are their own keys) */
const ULT_CODES = ['KeyE', 'Space'] as const;

const PREVENT_DEFAULT_CODES = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

const GAMEPLAY_MODE_KEY = 'dodgeball-warriors:gameplay-mode:v1';
const MATCH_FORMAT_KEY = 'dodgeball-warriors:match-format:v1';
const DEATHMATCH_KEY = 'dodgeball-warriors:deathmatch:v1';
const SLOT_CONTROLLERS_KEY = 'dodgeball-warriors:slot-controllers:v1';

function loadGameplayMode(): GameplayMode {
  return gameSettings.getSnapshot().gameplayMode;
}

function loadMatchFormat(): MatchFormat {
  try {
    return window.localStorage.getItem(MATCH_FORMAT_KEY) === '2v2' ? '2v2' : '1v1';
  } catch {
    return '1v1';
  }
}

function loadDeathmatch(): boolean {
  try {
    return window.localStorage.getItem(DEATHMATCH_KEY) === '1';
  } catch {
    return false;
  }
}

const DEFAULT_SLOT_CONTROLLERS: readonly SlotController[] = controllersToSlots(TEAM_CONTROLLER_PRESETS.vsAi);

function isSlotController(value: unknown): value is SlotController {
  return value === 'ai' || value === 'p1' || value === 'p2';
}

/** Saved 2v2 controller grid (slot order), cleaned of duplicate players; the 2v2 vs AI preset otherwise */
function loadSlotControllers(): readonly SlotController[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SLOT_CONTROLLERS_KEY) ?? 'null');
    if (Array.isArray(parsed) && parsed.length === 4 && parsed.every(isSlotController)) {
      return normalizeSlotControllers(parsed);
    }
  } catch {
    // Ignore corrupt or blocked storage
  }
  return DEFAULT_SLOT_CONTROLLERS;
}

function saveSetting(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

function detectDefaultControlMode(): ControlMode {
  if (typeof window !== 'undefined') {
    const coarse =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    if (coarse || window.innerWidth < 640) return 'mobile';
  }
  return 'pc';
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < -1 ? -1 : value > 1 ? 1 : value;
}

interface TouchState {
  moveX: number;
  ultHeld: boolean;
  ultLatched: boolean;
  q: boolean;
  w: boolean;
  pendingTaunt: number | null;
}

function createEmptyTouchState(): TouchState {
  return {
    moveX: 0,
    ultHeld: false,
    ultLatched: false,
    q: false,
    w: false,
    pendingTaunt: null,
  };
}

/**
 * Manages keyboard + mobile touch inputs, subscribable PC/Mobile control mode,
 * Solo (1P / Online-ready) vs Local 2P match mode, and localTeam mirroring.
 */
export class GameInputController {
  private config: InputConfigSnapshot;
  private readonly listeners = new Set<() => void>();

  private readonly pressedCodes = new Set<string>();
  private readonly latchedCodes = new Set<string>();

  private readonly touch: [TouchState, TouchState] = [
    createEmptyTouchState(),
    createEmptyTouchState(),
  ];

  private attached = false;

  /**
   * The 1v1 local team, kept aside while a 2v2 is set up (a 2v2's localTeam is its camera team,
   * cameraTeamOf the controller grid) and given back when the format returns to 1v1
   */
  private localTeam1v1: Team;

  constructor(initialLocalTeam: Team = 0) {
    const matchFormat = loadMatchFormat();
    const deathmatch = loadDeathmatch();
    const slotControllers = loadSlotControllers();
    this.localTeam1v1 = initialLocalTeam;
    this.config = {
      controlMode: detectDefaultControlMode(),
      matchMode: 'solo',
      aiDifficulty: 'normal',
      gameplayMode: loadGameplayMode(),
      localTeam: matchFormat === '2v2' ? cameraTeamOf(slotControllers) : initialLocalTeam,
      ultPressed: false,
      ultPressedByTeam: [false, false],
      matchFormat,
      deathmatch,
      slotControllers,
      ultPressedByPlayer: [false, false],
      duelControllers: defaultDuelControllers('solo', initialLocalTeam),
    };
  }

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getConfig = (): InputConfigSnapshot => {
    return this.config;
  };

  public setControlMode = (mode: ControlMode): void => {
    if (this.config.controlMode === mode) return;
    this.clearTransientInputs();
    this.config = { ...this.config, controlMode: mode };
    this.emitChange();
  };

  public toggleControlMode = (): void => {
    this.setControlMode(this.config.controlMode === 'pc' ? 'mobile' : 'pc');
  };

  /**
   * Solo / Local 2P / AI vs AI (the menu's pick) or online. Offline, the 1v1 controller pair decides
   * the side: a pair that fits the mode stays (P1 keeps playing Red), any other starts from the
   * mode's default (solo: P1 on the current side; local 2P: P1 Blue, P2 Red). Online leaves it aside.
   */
  public setMatchMode = (mode: MatchMode): void => {
    const fits = mode === 'online' || duelFits(this.config.duelControllers, mode);
    if (this.config.matchMode === mode && fits) return;
    this.clearTransientInputs();
    const twoVsTwo = this.config.matchFormat === '2v2';
    const currentLocalTeam = twoVsTwo ? this.localTeam1v1 : this.config.localTeam;
    let duel = this.config.duelControllers;
    let nextLocalTeam = currentLocalTeam;
    if (mode !== 'online') {
      if (!fits) duel = defaultDuelControllers(mode, currentLocalTeam);
      nextLocalTeam = duelLocalTeamOf(duel);
    }
    // A 2v2 keeps its camera behind the controller grid's players: the 1v1 side waits aside
    if (twoVsTwo) this.localTeam1v1 = nextLocalTeam;
    this.config = {
      ...this.config,
      matchMode: mode,
      duelControllers: duel,
      localTeam: twoVsTwo ? this.config.localTeam : nextLocalTeam,
    };
    this.emitChange();
  };

  public toggleMatchMode = (): void => {
    this.setMatchMode(this.config.matchMode === 'solo' ? 'local2p' : 'solo');
  };

  /**
   * The 1v1 side. Online it is set as is (host Blue, guest Red). Offline it follows the controller
   * pair: a solo player moves to `team`; local 2P and AI vs AI stay on Team 0.
   */
  public setLocalTeam = (team: Team): void => {
    let duel = this.config.duelControllers;
    let next = team;
    if (this.config.matchMode !== 'online') {
      if (this.config.matchMode === 'solo') {
        const player = duel[0] !== 'ai' ? duel[0] : duel[1];
        duel = team === 0 ? [player, 'ai'] : ['ai', player];
      }
      next = duelLocalTeamOf(duel);
    }
    const duelChanged = !sameControllers(duel, this.config.duelControllers);
    if (this.config.matchFormat === '2v2') {
      // The 2v2 camera follows the controller grid; this side is the 1v1 one
      this.localTeam1v1 = next;
      if (duelChanged) {
        this.config = { ...this.config, duelControllers: duel };
        this.emitChange();
      }
      return;
    }
    if (this.config.localTeam === next && !duelChanged) return;
    this.clearTransientInputs();
    this.config = { ...this.config, localTeam: next, duelControllers: duel };
    this.emitChange();
  };

  /**
   * Offline 1v1: puts `controller` on Blue (0) or Red (1). AI may drive both sides; P1 and P2 one
   * each at most, as in a 2v2 (assignSlotController: moving a player leaves the old side to the AI,
   * onto the other player they swap). The match mode and the local team follow the new pair.
   */
  public setDuelController = (team: Team, controller: SlotController): void => {
    if (this.config.matchMode === 'online') return;
    const next = assignSlotController(this.config.duelControllers, team, controller);
    const duel: DuelControllers = [next[0], next[1]];
    if (sameControllers(duel, this.config.duelControllers)) return;
    this.clearTransientInputs();
    const localTeam = duelLocalTeamOf(duel);
    const twoVsTwo = this.config.matchFormat === '2v2';
    if (twoVsTwo) this.localTeam1v1 = localTeam;
    this.config = {
      ...this.config,
      duelControllers: duel,
      matchMode: duelModeOf(duel),
      localTeam: twoVsTwo ? this.config.localTeam : localTeam,
    };
    this.emitChange();
  };

  /**
   * 1v1 or 2v2. A 2v2 puts the camera behind its players (cameraTeamOf the controller grid); the
   * 1v1 side comes back with the 1v1 format. `persist = false` for a temporary switch (online).
   */
  public setMatchFormat = (format: MatchFormat, persist: boolean = true): void => {
    if (persist) saveSetting(MATCH_FORMAT_KEY, format);
    if (this.config.matchFormat === format) return;
    this.clearTransientInputs();
    let localTeam: Team;
    if (format === '2v2') {
      this.localTeam1v1 = this.config.localTeam;
      localTeam = cameraTeamOf(this.config.slotControllers);
    } else {
      localTeam = this.localTeam1v1;
    }
    this.config = { ...this.config, matchFormat: format, localTeam };
    this.emitChange();
  };

  /** Deathmatch (0.8x x 0.8x court) on or off. `persist = false` for temporary online room resets. */
  public setDeathmatch = (deathmatch: boolean, persist: boolean = true): void => {
    if (persist) saveSetting(DEATHMATCH_KEY, deathmatch ? '1' : '0');
    if (this.config.deathmatch === deathmatch) return;
    this.clearTransientInputs();
    this.config = { ...this.config, deathmatch };
    this.emitChange();
  };

  public toggleDeathmatch = (): void => {
    this.setDeathmatch(!this.config.deathmatch);
  };

  /**
   * 2v2: puts `controller` in fighter slot `slot` (slot order [A0, B0, A1, B1]). AI may fill any
   * slot; P1 / P2 each drive one fighter, so placing one where the other player is swaps them and
   * moving one leaves the old slot to the AI (assignSlotController).
   */
  public setSlotController = (slot: FighterId, controller: SlotController): void => {
    this.setSlotControllers(assignSlotController(this.config.slotControllers, slot, controller));
  };

  /** 2v2 quick setups: 2v2 vs AI, P1 + P2 vs AI, P1 + AI vs P2 + AI, or four AIs */
  public applyControllerPreset = (preset: TeamControllerPreset): void => {
    this.setSlotControllers(controllersToSlots(TEAM_CONTROLLER_PRESETS[preset]));
  };

  /**
   * The menu's Solo / Local 2P / AI vs AI pick carries over to the 2v2 controller grid when the grid
   * does not fit it (Solo: P1 without P2; Local 2P: P1 and P2; AI vs AI: no players). A fitting
   * grid (say P1 + AI vs P2 + AI for Local 2P) is kept as it is.
   */
  public alignSlotControllersToMode = (mode: 'solo' | 'local2p' | 'aivai'): void => {
    const slots = this.config.slotControllers;
    const hasP1 = slots.includes('p1');
    const hasP2 = slots.includes('p2');
    const fits = mode === 'solo' ? hasP1 && !hasP2 : mode === 'local2p' ? hasP1 && hasP2 : !hasP1 && !hasP2;
    if (!fits) this.applyControllerPreset(mode === 'solo' ? 'vsAi' : mode === 'local2p' ? 'coop' : 'allAi');
  };

  private setSlotControllers(next: readonly SlotController[]): void {
    const slots = normalizeSlotControllers(next);
    const prev = this.config.slotControllers;
    if (slots.length === prev.length && slots.every((c, i) => c === prev[i])) return;
    this.clearTransientInputs();
    saveSetting(SLOT_CONTROLLERS_KEY, JSON.stringify(slots));
    this.config = {
      ...this.config,
      slotControllers: slots,
      localTeam: this.config.matchFormat === '2v2' ? cameraTeamOf(slots) : this.config.localTeam,
    };
    this.emitChange();
  }

  public setAiDifficulty = (aiDifficulty: AiDifficulty): void => {
    if (this.config.aiDifficulty === aiDifficulty) return;
    this.config = { ...this.config, aiDifficulty };
    this.emitChange();
  };

  /** `persist = false` for temporary modes (an online host's pick) that must not become the saved default */
  public setGameplayMode = (gameplayMode: GameplayMode, persist: boolean = true): void => {
    if (this.config.gameplayMode === gameplayMode) {
      if (persist) gameSettings.setGameplayMode(gameplayMode);
      return;
    }
    this.clearTransientInputs();
    this.config = { ...this.config, gameplayMode };
    if (persist) {
      gameSettings.setGameplayMode(gameplayMode);
      try {
        window.localStorage.setItem(GAMEPLAY_MODE_KEY, gameplayMode);
      } catch {
        // Ignore storage errors
      }
    }
    this.emitChange();
  };

  /** Taunt menu / button: play taunt `index` (or TAUNT_CYCLE) for the given team (defaults to local) */
  public requestTaunt = (index: number = TAUNT_CYCLE, team: Team = this.config.localTeam): void => {
    this.touch[team].pendingTaunt = index;
  };

  /** Classic mode touch buttons */
  public setTouchAttack = (slot: 'q' | 'w', pressed: boolean, team: Team = this.config.localTeam): void => {
    if (slot === 'q') this.touch[team].q = pressed;
    else this.touch[team].w = pressed;
  };

  public toggleLocalTeam = (): void => {
    this.setLocalTeam(this.config.localTeam === 0 ? 1 : 0);
  };

  /** Imperative horizontal touch-drag setter (-1 = pad-left, +1 = pad-right) */
  public setTouchMoveX = (screenMoveX: number, team: Team = this.config.localTeam): void => {
    this.touch[team].moveX = clampUnit(screenMoveX);
  };

  /** Imperative touch/click setter for the Ultimate button */
  public setTouchUlt = (pressed: boolean, team: Team = this.config.localTeam): void => {
    this.touch[team].ultHeld = pressed;
    if (pressed) {
      this.touch[team].ultLatched = true;
    }
    this.syncUltPressed();
  };

  public attach(): () => void {
    if (this.attached || typeof window === 'undefined') {
      return () => {};
    }
    this.attached = true;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearTransientInputs);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    return () => {
      this.attached = false;
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      window.removeEventListener('blur', this.clearTransientInputs);
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    };
  }

  /**
   * Produces one input per fighter slot for the next simulation step: [Team 0, Team 1] in a 1v1,
   * [A0, B0, A1, B1] in a 2v2 (each slot from its controller: P1, P2 or the AI).
   * Automatically mirrors screen-space horizontal movement when localTeam === 1
   * so pressing Left always moves screen-left regardless of camera side.
   */
  public sampleInputs(state: Readonly<GameStateSnapshot>): PlayerInput[] {
    const result = state.fighters.length > 2 ? this.sampleTeamInputs(state) : this.sampleDuelInputs(state);
    this.consumeLatches();
    return result;
  }

  /**
   * 2v2: P1, P2 and the AI each drive the slots the controller grid gives them (routeSlotInputs).
   * P1 alone plays the solo keys (A/D or ←/→, Space/E ultimate, R taunt); sharing the keyboard
   * with P2 it is A/D + Q W E (R taunt) and P2 ←/→ + I O P (U taunt). Touch drives the player the
   * camera follows (P1, else P2). Every AI slot plays its own 1v1 view (computeSlotAiInput).
   */
  private sampleTeamInputs(state: Readonly<GameStateSnapshot>): PlayerInput[] {
    const { slotControllers, aiDifficulty, localTeam } = this.config;
    const controllers = slotControllers.slice(0, state.fighters.length);
    const shared = controllers.includes('p1') && controllers.includes('p2');
    const touchPlayer: LocalPlayer = controllers.includes('p1') ? 'p1' : 'p2';
    const mirrorFactor = localTeam === 1 ? -1 : 1;
    const classic = this.config.gameplayMode === 'classic';
    const humans = {
      p1: this.teamPlayerInput('p1', shared, mirrorFactor, touchPlayer === 'p1' ? this.touch[localTeam] : null, classic),
      p2: this.teamPlayerInput('p2', shared, mirrorFactor, touchPlayer === 'p2' ? this.touch[localTeam] : null, classic),
    };
    return routeSlotInputs(controllers, humans, (slot) =>
      computeSlotAiInput(state, slot, SIMULATION_STEP_SEC, aiDifficulty),
    );
  }

  /** One local player's 2v2 input from their keys (see sampleTeamInputs) and, if theirs, the touch controls */
  private teamPlayerInput(
    player: LocalPlayer,
    shared: boolean,
    mirrorFactor: number,
    touch: TouchState | null,
    classic: boolean,
  ): PlayerInput {
    const pressed = (code: string) => this.pressedCodes.has(code);
    const active = (...codes: readonly string[]) => codes.some((c) => this.isCodeActive(c));
    const solo = player === 'p1' && !shared;
    const right = player === 'p2' ? pressed('ArrowRight') : pressed('KeyD') || (solo && pressed('ArrowRight'));
    const left = player === 'p2' ? pressed('ArrowLeft') : pressed('KeyA') || (solo && pressed('ArrowLeft'));
    const keyMove = (right ? 1 : 0) - (left ? 1 : 0);
    const touchUlt = touch !== null && (touch.ultHeld || touch.ultLatched);
    const ultKeys: readonly string[] = player === 'p2' ? ['KeyP'] : shared ? ['KeyE'] : classic ? ULT_CODES : SOLO_ULT_CODES;
    const tauntKeys: readonly string[] = player === 'p2' ? ['KeyU'] : shared ? ['KeyR'] : ['KeyR', 'KeyT'];
    const qKey = player === 'p2' ? 'KeyI' : 'KeyQ';
    const wKey = player === 'p2' ? 'KeyO' : 'KeyW';
    return {
      moveX: clampUnit((keyMove !== 0 ? keyMove : (touch?.moveX ?? 0)) * mirrorFactor),
      ult: active(...ultKeys) || touchUlt,
      taunt: (active(...tauntKeys) ? TAUNT_CYCLE : null) ?? touch?.pendingTaunt ?? null,
      q: classic && (this.isCodeActive(qKey) || (touch?.q ?? false)),
      w: classic && (this.isCodeActive(wKey) || (touch?.w ?? false)),
    };
  }

  /** 1v1: [Team 0 Input, Team 1 Input] */
  private sampleDuelInputs(
    state: Readonly<GameStateSnapshot>,
  ): [PlayerInput, PlayerInput] {
    const { controlMode, matchMode, localTeam } = this.config;
    const mirrorFactor = localTeam === 1 ? -1 : 1;

    let result: [PlayerInput, PlayerInput];

    const classic = this.config.gameplayMode === 'classic';
    const localTouch = this.touch[localTeam];
    const keyTaunt = (...codes: string[]): number | null =>
      codes.some((c) => this.isCodeActive(c)) ? TAUNT_CYCLE : null;

    if (matchMode === 'online') {
      // Online: keyboard and touch both drive the local fighter; the rival's slot
      // stays idle here (the session fills it with the remote player's input)
      const keyMoveX =
        (this.pressedCodes.has('KeyD') || this.pressedCodes.has('ArrowRight') ? 1 : 0) -
        (this.pressedCodes.has('KeyA') || this.pressedCodes.has('ArrowLeft') ? 1 : 0);
      const localInput: PlayerInput = {
        moveX: clampUnit((keyMoveX !== 0 ? keyMoveX : localTouch.moveX) * mirrorFactor),
        ult: classic
          ? ULT_CODES.some((c) => this.isCodeActive(c)) || this.isTouchUltActive(localTeam)
          : SOLO_ULT_CODES.some((c) => this.isCodeActive(c)) || this.isTouchUltActive(localTeam),
        taunt: keyTaunt('KeyR', 'KeyT') ?? localTouch.pendingTaunt,
        q: classic && (this.isCodeActive('KeyQ') || localTouch.q),
        w: classic && (this.isCodeActive('KeyW') || localTouch.w),
      };
      const idle = createEmptyPlayerInput();
      result = localTeam === 0 ? [localInput, idle] : [idle, localInput];
    } else if (matchMode === 'aivai') {
      // Spectator mode: nobody holds a controller, both fighters are AI
      result = [
        computeAiInput(state, 0, SIMULATION_STEP_SEC, this.config.aiDifficulty),
        computeAiInput(state, 1, SIMULATION_STEP_SEC, this.config.aiDifficulty),
      ];
    } else if (matchMode === 'local2p') {
      // Each side takes its own player's keys, whichever side that is (P1: A/D + Q W E, R taunt;
      // P2: ←/→ + I O P, U taunt). Team 0's touch HUD sits at the bottom; Team 1's at the top,
      // turned 180°, so Team 1's pad-right (+1) is physical screen-left (-1).
      const duel = this.config.duelControllers;
      const topTouch = this.touch[1];
      result = [
        this.teamPlayerInput(duel[0] === 'p2' ? 'p2' : 'p1', true, mirrorFactor, this.touch[0], classic),
        this.teamPlayerInput(duel[1] === 'p1' ? 'p1' : 'p2', true, mirrorFactor, { ...topTouch, moveX: -topTouch.moveX }, classic),
      ];
    } else if (controlMode === 'mobile') {
      const localInput: PlayerInput = {
        moveX: clampUnit(localTouch.moveX * mirrorFactor),
        ult: this.isTouchUltActive(localTeam),
        taunt: localTouch.pendingTaunt,
        q: classic && localTouch.q,
        w: classic && localTouch.w,
      };
      const botTeam: Team = localTeam === 0 ? 1 : 0;
      const botInput = computeAiInput(state, botTeam, SIMULATION_STEP_SEC, this.config.aiDifficulty);
      result = localTeam === 0 ? [localInput, botInput] : [botInput, localInput];
    } else if (matchMode === 'solo' && this.config.duelControllers[localTeam] === 'p2') {
      // P2 alone against the AI plays P2's own keys (←/→ + I O P, U taunt), as in a 2v2
      const localInput = this.teamPlayerInput('p2', false, mirrorFactor, localTouch, classic);
      const botTeam: Team = localTeam === 0 ? 1 : 0;
      const botInput = computeAiInput(state, botTeam, SIMULATION_STEP_SEC, this.config.aiDifficulty);
      result = localTeam === 0 ? [localInput, botInput] : [botInput, localInput];
    } else {
      const moveLeft =
        this.pressedCodes.has('KeyA') || this.pressedCodes.has('ArrowLeft');
      const moveRight =
        this.pressedCodes.has('KeyD') || this.pressedCodes.has('ArrowRight');
      const screenMoveX = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

      const localInput: PlayerInput = {
        moveX: screenMoveX * mirrorFactor,
        ult: classic
          ? ULT_CODES.some((c) => this.isCodeActive(c)) || this.isTouchUltActive(localTeam)
          : SOLO_ULT_CODES.some((c) => this.isCodeActive(c)) || this.isTouchUltActive(localTeam),
        taunt: keyTaunt('KeyR', 'KeyT') ?? localTouch.pendingTaunt,
        q: classic && (this.isCodeActive('KeyQ') || localTouch.q),
        w: classic && (this.isCodeActive('KeyW') || localTouch.w),
      };

      const botTeam: Team = localTeam === 0 ? 1 : 0;
      const botInput = computeAiInput(state, botTeam, SIMULATION_STEP_SEC, this.config.aiDifficulty);
      result = localTeam === 0 ? [localInput, botInput] : [botInput, localInput];
    }

    return result;
  }

  private isCodeActive(code: string): boolean {
    return this.pressedCodes.has(code) || this.latchedCodes.has(code);
  }

  private isTouchUltActive(team: Team = this.config.localTeam): boolean {
    return this.touch[team].ultHeld || this.touch[team].ultLatched;
  }

  private consumeLatches(): void {
    this.latchedCodes.clear();
    for (const t of this.touch) {
      t.ultLatched = false;
      t.pendingTaunt = null;
    }
  }

  private clearTransientInputs = (): void => {
    this.pressedCodes.clear();
    this.latchedCodes.clear();
    for (const t of this.touch) {
      t.moveX = 0;
      t.ultHeld = false;
      t.ultLatched = false;
      t.q = false;
      t.w = false;
      t.pendingTaunt = null;
    }
    this.syncUltPressed();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearTransientInputs();
    }
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (PREVENT_DEFAULT_CODES.has(event.code)) {
      event.preventDefault();
    }

    if (!event.repeat) {
      this.latchedCodes.add(event.code);
    }
    this.pressedCodes.add(event.code);
    this.syncUltPressed();
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.pressedCodes.delete(event.code);
    this.syncUltPressed();
  };

  private syncUltPressed(): void {
    const { matchMode, localTeam } = this.config;
    const classic = this.config.gameplayMode === 'classic';
    const soloKeys: readonly string[] = classic ? ULT_CODES : SOLO_ULT_CODES;
    const p2Keys: readonly string[] = ['KeyP'];
    const duel = this.config.duelControllers;
    const anyPressed = (codes: readonly string[]) => codes.some((c) => this.pressedCodes.has(c));
    /** A 1v1 side's Ultimate keys: each player's own in local 2P, else the local player's (P2 alone: P) */
    const sideKeys = (team: Team): readonly string[] => {
      if (matchMode === 'local2p') return duel[team] === 'p2' ? p2Keys : ['KeyE'];
      if (team !== localTeam) return [];
      return matchMode === 'solo' && duel[team] === 'p2' ? p2Keys : soloKeys;
    };

    const t0 = this.touch[0].ultHeld || anyPressed(sideKeys(0));
    const t1 = this.touch[1].ultHeld || anyPressed(sideKeys(1));

    // 2v2: each local player's own Ultimate keys, plus the touch button for the player the camera follows
    const controllers = this.config.slotControllers;
    const shared = controllers.includes('p1') && controllers.includes('p2');
    const touchHeld = this.touch[localTeam].ultHeld;
    const touchPlayer: LocalPlayer = controllers.includes('p1') ? 'p1' : 'p2';
    const teamP1Keys: readonly string[] = shared ? ['KeyE'] : classic ? ULT_CODES : SOLO_ULT_CODES;
    const pp1 = teamP1Keys.some((c) => this.pressedCodes.has(c)) || (touchPlayer === 'p1' && touchHeld);
    const pp2 = p2Keys.some((c) => this.pressedCodes.has(c)) || (touchPlayer === 'p2' && touchHeld);
    const twoVsTwo = this.config.matchFormat === '2v2';

    const next = twoVsTwo ? (touchPlayer === 'p1' ? pp1 : pp2) : localTeam === 0 ? t0 : t1;
    const prevByTeam = this.config.ultPressedByTeam;
    const prevByPlayer = this.config.ultPressedByPlayer;
    if (
      this.config.ultPressed === next &&
      prevByTeam[0] === t0 &&
      prevByTeam[1] === t1 &&
      prevByPlayer[0] === pp1 &&
      prevByPlayer[1] === pp2
    ) {
      return;
    }

    this.config = {
      ...this.config,
      ultPressed: next,
      ultPressedByTeam: [t0, t1],
      ultPressedByPlayer: [pp1, pp2],
    };
    this.emitChange();
  }

  private emitChange(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
