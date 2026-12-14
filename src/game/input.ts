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
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(pointer: coarse)').matches ? 'mobile' : 'pc';
  }
  return 'pc';
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < -1 ? -1 : value > 1 ? 1 : value;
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

  private touchMoveX = 0;
  private touchUltHeld = false;
  private touchUltLatched = false;
  private touchQ = false;
  private touchW = false;
  private pendingTaunt: number | null = null;

  private attached = false;

  constructor(initialLocalTeam: Team = 0) {
    this.config = {
      controlMode: detectDefaultControlMode(),
      matchMode: 'solo',
      aiDifficulty: 'normal',
      gameplayMode: loadGameplayMode(),
      localTeam: initialLocalTeam,
      ultPressed: false,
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

  /** Taunt menu / button: play taunt `index` (or TAUNT_CYCLE) for the local player */
  public requestTaunt = (index: number = TAUNT_CYCLE): void => {
    this.pendingTaunt = index;
  };

  /** Classic mode touch buttons */
  public setTouchAttack = (slot: 'q' | 'w', pressed: boolean): void => {
    if (slot === 'q') this.touchQ = pressed;
    else this.touchW = pressed;
  };

  public toggleLocalTeam = (): void => {
    this.setLocalTeam(this.config.localTeam === 0 ? 1 : 0);
  };

  /** Imperative horizontal touch-drag setter (-1 = screen-left, +1 = screen-right) */
  public setTouchMoveX = (screenMoveX: number): void => {
    this.touchMoveX = clampUnit(screenMoveX);
  };

  /** Imperative touch/click setter for the single Ultimate button */
  public setTouchUlt = (pressed: boolean): void => {
    this.touchUltHeld = pressed;
    if (pressed) {
      this.touchUltLatched = true;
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
    const touchTaunt = this.pendingTaunt;
    const keyTaunt = (...codes: string[]): number | null =>
      codes.some((c) => this.isCodeActive(c)) ? TAUNT_CYCLE : null;

    if (matchMode === 'online') {
      // Online: keyboard and touch both drive the local fighter; the rival's slot
      // stays idle here (the session fills it with the remote player's input)
      const keyMoveX =
        (this.pressedCodes.has('KeyD') || this.pressedCodes.has('ArrowRight') ? 1 : 0) -
        (this.pressedCodes.has('KeyA') || this.pressedCodes.has('ArrowLeft') ? 1 : 0);
      const localInput: PlayerInput = {
        moveX: clampUnit((keyMoveX !== 0 ? keyMoveX : this.touchMoveX) * mirrorFactor),
        ult: classic
          ? ULT_CODES.some((c) => this.isCodeActive(c)) || this.isTouchUltActive()
          : SOLO_ULT_CODES.some((c) => this.isCodeActive(c)) || this.isTouchUltActive(),
        taunt: keyTaunt('KeyR', 'KeyT') ?? touchTaunt,
        q: classic && (this.isCodeActive('KeyQ') || this.touchQ),
        w: classic && (this.isCodeActive('KeyW') || this.touchW),
      };
      const idle = createEmptyPlayerInput();
      result = localTeam === 0 ? [localInput, idle] : [idle, localInput];
    } else if (matchMode === 'aivai') {
      // Spectator mode: nobody holds a controller, both fighters are AI
      result = [
        computeAiInput(state, 0, SIMULATION_STEP_SEC, this.config.aiDifficulty),
        computeAiInput(state, 1, SIMULATION_STEP_SEC, this.config.aiDifficulty),
      ];
    } else if (controlMode === 'mobile') {
      const localInput: PlayerInput = {
        moveX: clampUnit(this.touchMoveX * mirrorFactor),
        ult: this.isTouchUltActive(),
        taunt: touchTaunt,
        q: classic && this.touchQ,
        w: classic && this.touchW,
      };
      const botTeam: Team = localTeam === 0 ? 1 : 0;
      const botInput = computeAiInput(state, botTeam, SIMULATION_STEP_SEC, this.config.aiDifficulty);
      result = localTeam === 0 ? [localInput, botInput] : [botInput, localInput];
    } else if (matchMode === 'local2p') {
      const p1MoveScreen =
        (this.pressedCodes.has('KeyD') ? 1 : 0) -
        (this.pressedCodes.has('KeyA') ? 1 : 0);
      const p2MoveScreen =
        (this.pressedCodes.has('ArrowRight') ? 1 : 0) -
        (this.pressedCodes.has('ArrowLeft') ? 1 : 0);

      const p1Input: PlayerInput = {
        moveX: p1MoveScreen * mirrorFactor,
        ult: ULT_CODES.some((c) => this.isCodeActive(c)) || (localTeam === 0 && this.isTouchUltActive()),
        taunt: keyTaunt('KeyR') ?? (localTeam === 0 ? touchTaunt : null),
        q: classic && this.isCodeActive('KeyQ'),
        w: classic && this.isCodeActive('KeyW'),
      };

      const p2Input: PlayerInput = {
        moveX: p2MoveScreen * mirrorFactor,
        ult: classic
          ? this.isCodeActive('Numpad3') || this.isCodeActive('KeyO')
          : this.isCodeActive('Enter') ||
            this.isCodeActive('NumpadEnter') ||
            this.isCodeActive('Numpad0') ||
            (localTeam === 1 && this.isTouchUltActive()),
        taunt: keyTaunt('Numpad4', 'KeyP') ?? (localTeam === 1 ? touchTaunt : null),
        q: classic && (this.isCodeActive('Numpad1') || this.isCodeActive('KeyU')),
        w: classic && (this.isCodeActive('Numpad2') || this.isCodeActive('KeyI')),
      };

      result = [p1Input, p2Input];
    } else {
      const moveLeft =
        this.pressedCodes.has('KeyA') || this.pressedCodes.has('ArrowLeft');
      const moveRight =
        this.pressedCodes.has('KeyD') || this.pressedCodes.has('ArrowRight');
      const screenMoveX = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

      const localInput: PlayerInput = {
        moveX: screenMoveX * mirrorFactor,
        ult: classic
          ? ULT_CODES.some((c) => this.isCodeActive(c)) || this.isTouchUltActive()
          : SOLO_ULT_CODES.some((c) => this.isCodeActive(c)) || this.isTouchUltActive(),
        taunt: keyTaunt('KeyR', 'KeyT') ?? touchTaunt,
        q: classic && (this.isCodeActive('KeyQ') || this.touchQ),
        w: classic && (this.isCodeActive('KeyW') || this.touchW),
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

  private isTouchUltActive(): boolean {
    return this.touchUltHeld || this.touchUltLatched;
  }

  private consumeLatches(): void {
    this.latchedCodes.clear();
    this.touchUltLatched = false;
    this.pendingTaunt = null;
  }

  private clearTransientInputs = (): void => {
    this.pressedCodes.clear();
    this.latchedCodes.clear();
    this.touchMoveX = 0;
    this.touchUltHeld = false;
    this.touchUltLatched = false;
    this.touchQ = false;
    this.touchW = false;
    this.pendingTaunt = null;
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
    const useP2Keys = matchMode === 'local2p' && localTeam === 1;
    const classic = this.config.gameplayMode === 'classic';
    const keys: readonly string[] = useP2Keys
      ? classic
        ? ['Numpad3', 'KeyO']
        : ['Enter', 'NumpadEnter', 'Numpad0']
      : matchMode === 'local2p' || classic
        ? ULT_CODES
        : SOLO_ULT_CODES;

    const next = this.touchUltHeld || keys.some((c) => this.pressedCodes.has(c));
    if (this.config.ultPressed === next) return;

    this.config = { ...this.config, ultPressed: next };
    this.emitChange();
  }

  private emitChange(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
