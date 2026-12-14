import { computeAiInput } from '../engine/ai';
import { SIMULATION_STEP_SEC } from '../engine/constants';
import {
  createEmptyPlayerInput,
  type AiDifficulty,
  type GameStateSnapshot,
  type GameplayMode,
  type PlayerInput,
  type Team,
  TAUNT_CYCLE,
} from '../engine/types';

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
}

/** Standard (Q / W cast themselves): any of these fires the Ultimate */
const SOLO_ULT_CODES = ['Space', 'KeyE', 'KeyW', 'ArrowUp'] as const;
/** Classic, and P1 in local 2P: E or Space is the Ultimate (Q / W are their own keys) */
const ULT_CODES = ['KeyE', 'Space'] as const;

const PREVENT_DEFAULT_CODES = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

const GAMEPLAY_MODE_KEY = 'dodgeball-warriors:gameplay-mode:v1';

function loadGameplayMode(): GameplayMode {
  try {
    return window.localStorage.getItem(GAMEPLAY_MODE_KEY) === 'classic' ? 'classic' : 'standard';
  } catch {
    return 'standard';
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

  constructor(initialLocalTeam: Team = 0) {
    this.config = {
      controlMode: detectDefaultControlMode(),
      matchMode: 'solo',
      aiDifficulty: 'normal',
      gameplayMode: loadGameplayMode(),
      localTeam: initialLocalTeam,
      ultPressed: false,
      ultPressedByTeam: [false, false],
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

  public setMatchMode = (mode: MatchMode): void => {
    if (this.config.matchMode === mode) return;
    this.clearTransientInputs();
    // In local 2P, keep P1 (Blue, Team 0) anchored at the bottom viewport
    const nextLocalTeam: Team = mode === 'local2p' || mode === 'aivai' ? 0 : this.config.localTeam;
    this.config = {
      ...this.config,
      matchMode: mode,
      localTeam: nextLocalTeam,
    };
    this.emitChange();
  };

  public toggleMatchMode = (): void => {
    this.setMatchMode(this.config.matchMode === 'solo' ? 'local2p' : 'solo');
  };

  public setLocalTeam = (team: Team): void => {
    if (this.config.localTeam === team) return;
    this.clearTransientInputs();
    this.config = { ...this.config, localTeam: team };
    this.emitChange();
  };

  public setAiDifficulty = (aiDifficulty: AiDifficulty): void => {
    if (this.config.aiDifficulty === aiDifficulty) return;
    this.config = { ...this.config, aiDifficulty };
    this.emitChange();
  };

  /** `persist = false` for temporary modes (an online host's pick) that must not become the saved default */
  public setGameplayMode = (gameplayMode: GameplayMode, persist: boolean = true): void => {
    if (this.config.gameplayMode === gameplayMode) return;
    this.clearTransientInputs();
    this.config = { ...this.config, gameplayMode };
    if (persist) {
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
   * Produces [Team 0 Input, Team 1 Input] for the next simulation step.
   * Automatically mirrors screen-space horizontal movement when localTeam === 1
   * so pressing Left always moves screen-left regardless of camera side.
   */
  public sampleInputs(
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
      const p1KeyMove =
        (this.pressedCodes.has('KeyD') ? 1 : 0) -
        (this.pressedCodes.has('KeyA') ? 1 : 0);
      const p2KeyMove =
        (this.pressedCodes.has('ArrowRight') ? 1 : 0) -
        (this.pressedCodes.has('ArrowLeft') ? 1 : 0);

      // Team 0 sits at the bottom; Team 1 sits at the top facing a 180°-flipped HUD,
      // so Team 1's pad-right (+1) corresponds to physical screen-left (-1).
      const p1Touch = this.touch[0];
      const p2Touch = this.touch[1];
      const p1MoveScreen = p1KeyMove !== 0 ? p1KeyMove : p1Touch.moveX;
      const p2MoveScreen = p2KeyMove !== 0 ? p2KeyMove : -p2Touch.moveX;

      const p1Input: PlayerInput = {
        moveX: clampUnit(p1MoveScreen * mirrorFactor),
        ult: this.isCodeActive('KeyE') || this.isTouchUltActive(0),
        taunt: keyTaunt('KeyR') ?? p1Touch.pendingTaunt,
        q: classic && (this.isCodeActive('KeyQ') || p1Touch.q),
        w: classic && (this.isCodeActive('KeyW') || p1Touch.w),
      };

      const p2Input: PlayerInput = {
        moveX: clampUnit(p2MoveScreen * mirrorFactor),
        ult: this.isCodeActive('KeyP') || this.isTouchUltActive(1),
        taunt: keyTaunt('KeyU') ?? p2Touch.pendingTaunt,
        q: classic && (this.isCodeActive('KeyI') || p2Touch.q),
        w: classic && (this.isCodeActive('KeyO') || p2Touch.w),
      };

      result = [p1Input, p2Input];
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

    this.consumeLatches();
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
    const p1Keys: readonly string[] =
      matchMode === 'local2p' ? ['KeyE'] : classic ? ULT_CODES : SOLO_ULT_CODES;
    const p2Keys: readonly string[] = ['KeyP'];

    const t0 =
      this.touch[0].ultHeld ||
      ((matchMode === 'local2p' || localTeam === 0) &&
        p1Keys.some((c) => this.pressedCodes.has(c)));
    const t1 =
      this.touch[1].ultHeld ||
      (matchMode === 'local2p'
        ? p2Keys.some((c) => this.pressedCodes.has(c))
        : localTeam === 1 && p1Keys.some((c) => this.pressedCodes.has(c)));

    const next = localTeam === 0 ? t0 : t1;
    const prevByTeam = this.config.ultPressedByTeam;
    if (
      this.config.ultPressed === next &&
      prevByTeam[0] === t0 &&
      prevByTeam[1] === t1
    ) {
      return;
    }

    this.config = {
      ...this.config,
      ultPressed: next,
      ultPressedByTeam: [t0, t1],
    };
    this.emitChange();
  }

  private emitChange(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
