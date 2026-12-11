import { computeAiInput } from '../engine/ai';
import { SIMULATION_STEP_SEC } from '../engine/constants';
import {
  SKILL_SLOTS,
  type AiDifficulty,
  type GameStateSnapshot,
  type PlayerInput,
  type SkillSlot,
  type Team,
} from '../engine/types';

export type ControlMode = 'pc' | 'mobile';
export type MatchMode = 'solo' | 'local2p';

export interface InputConfigSnapshot {
  readonly controlMode: ControlMode;
  readonly matchMode: MatchMode;
  readonly localTeam: Team;
  readonly aiDifficulty: AiDifficulty;
  readonly pressedSlots: Readonly<Record<SkillSlot, boolean>>;
}

const EMPTY_PRESSED_SLOTS: Readonly<Record<SkillSlot, boolean>> = {
  q: false,
  w: false,
  e: false,
  r: false,
};

const PREVENT_DEFAULT_CODES = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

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
  private readonly touchSkillHeld: Record<SkillSlot, boolean> = {
    q: false,
    w: false,
    e: false,
    r: false,
  };
  private readonly touchSkillLatched: Record<SkillSlot, boolean> = {
    q: false,
    w: false,
    e: false,
    r: false,
  };

  private attached = false;

  constructor(initialLocalTeam: Team = 0) {
    this.config = {
      controlMode: detectDefaultControlMode(),
      matchMode: 'solo',
      aiDifficulty: 'normal',
      localTeam: initialLocalTeam,
      pressedSlots: EMPTY_PRESSED_SLOTS,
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
    const nextLocalTeam: Team = mode === 'local2p' ? 0 : this.config.localTeam;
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

  public toggleLocalTeam = (): void => {
    this.setLocalTeam(this.config.localTeam === 0 ? 1 : 0);
  };

  /** Imperative horizontal touch-drag setter (-1 = screen-left, +1 = screen-right) */
  public setTouchMoveX = (screenMoveX: number): void => {
    this.touchMoveX = clampUnit(screenMoveX);
  };

  /** Imperative touch/click setter for Q/W/E/R skill buttons */
  public setTouchSkill = (slot: SkillSlot, pressed: boolean): void => {
    this.touchSkillHeld[slot] = pressed;
    if (pressed) {
      this.touchSkillLatched[slot] = true;
    }
    this.syncPressedSlots();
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

    if (controlMode === 'mobile') {
      const localInput: PlayerInput = {
        moveX: clampUnit(this.touchMoveX * mirrorFactor),
        q: this.isTouchSkillActive('q'),
        w: this.isTouchSkillActive('w'),
        e: this.isTouchSkillActive('e'),
        r: this.isTouchSkillActive('r'),
      };
      const botTeam: Team = localTeam === 0 ? 1 : 0;
      const botInput = computeAiInput(state, botTeam, SIMULATION_STEP_SEC, this.config.aiDifficulty);
      result = localTeam === 0 ? [localInput, botInput] : [botInput, localInput];
    } else if (matchMode === 'local2p') {
      // PC Local 2P: P1 (Team 0) uses A/D + QWER; P2 (Team 1) uses Arrows + Numpad 1-4 / UIOP
      const p1MoveScreen =
        (this.pressedCodes.has('KeyD') ? 1 : 0) -
        (this.pressedCodes.has('KeyA') ? 1 : 0);
      const p2MoveScreen =
        (this.pressedCodes.has('ArrowRight') ? 1 : 0) -
        (this.pressedCodes.has('ArrowLeft') ? 1 : 0);

      const p1Input: PlayerInput = {
        moveX: p1MoveScreen * mirrorFactor,
        q: this.isCodeActive('KeyQ') || (localTeam === 0 && this.isTouchSkillActive('q')),
        w: this.isCodeActive('KeyW') || (localTeam === 0 && this.isTouchSkillActive('w')),
        e: this.isCodeActive('KeyE') || (localTeam === 0 && this.isTouchSkillActive('e')),
        r: this.isCodeActive('KeyR') || (localTeam === 0 && this.isTouchSkillActive('r')),
      };

      const p2Input: PlayerInput = {
        moveX: p2MoveScreen * mirrorFactor,
        q:
          this.isCodeActive('Numpad1') ||
          this.isCodeActive('KeyU') ||
          (localTeam === 1 && this.isTouchSkillActive('q')),
        w:
          this.isCodeActive('Numpad2') ||
          this.isCodeActive('KeyI') ||
          (localTeam === 1 && this.isTouchSkillActive('w')),
        e:
          this.isCodeActive('Numpad3') ||
          this.isCodeActive('KeyO') ||
          (localTeam === 1 && this.isTouchSkillActive('e')),
        r:
          this.isCodeActive('Numpad4') ||
          this.isCodeActive('KeyP') ||
          (localTeam === 1 && this.isTouchSkillActive('r')),
      };

      result = [p1Input, p2Input];
    } else {
      // PC Solo (Default / Online-ready): A/D or ArrowLeft/ArrowRight + QWER (Space aliases Q)
      const moveLeft =
        this.pressedCodes.has('KeyA') || this.pressedCodes.has('ArrowLeft');
      const moveRight =
        this.pressedCodes.has('KeyD') || this.pressedCodes.has('ArrowRight');
      const screenMoveX = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

      const localInput: PlayerInput = {
        moveX: screenMoveX * mirrorFactor,
        q:
          this.isCodeActive('KeyQ') ||
          this.isCodeActive('Space') ||
          this.isTouchSkillActive('q'),
        w: this.isCodeActive('KeyW') || this.isTouchSkillActive('w'),
        e: this.isCodeActive('KeyE') || this.isTouchSkillActive('e'),
        r: this.isCodeActive('KeyR') || this.isTouchSkillActive('r'),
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

  private isTouchSkillActive(slot: SkillSlot): boolean {
    return this.touchSkillHeld[slot] || this.touchSkillLatched[slot];
  }

  private consumeLatches(): void {
    this.latchedCodes.clear();
    for (const slot of SKILL_SLOTS) {
      this.touchSkillLatched[slot] = false;
    }
  }

  private clearTransientInputs = (): void => {
    this.pressedCodes.clear();
    this.latchedCodes.clear();
    this.touchMoveX = 0;
    for (const slot of SKILL_SLOTS) {
      this.touchSkillHeld[slot] = false;
      this.touchSkillLatched[slot] = false;
    }
    this.syncPressedSlots();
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
    this.syncPressedSlots();
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.pressedCodes.delete(event.code);
    this.syncPressedSlots();
  };

  private syncPressedSlots(): void {
    const { matchMode, localTeam } = this.config;
    const useP2Keys = matchMode === 'local2p' && localTeam === 1;

    const nextQ =
      this.touchSkillHeld.q ||
      (useP2Keys
        ? this.pressedCodes.has('Numpad1') || this.pressedCodes.has('KeyU')
        : this.pressedCodes.has('KeyQ') ||
          (matchMode === 'solo' && this.pressedCodes.has('Space')));
    const nextW =
      this.touchSkillHeld.w ||
      (useP2Keys
        ? this.pressedCodes.has('Numpad2') || this.pressedCodes.has('KeyI')
        : this.pressedCodes.has('KeyW'));
    const nextE =
      this.touchSkillHeld.e ||
      (useP2Keys
        ? this.pressedCodes.has('Numpad3') || this.pressedCodes.has('KeyO')
        : this.pressedCodes.has('KeyE'));
    const nextR =
      this.touchSkillHeld.r ||
      (useP2Keys
        ? this.pressedCodes.has('Numpad4') || this.pressedCodes.has('KeyP')
        : this.pressedCodes.has('KeyR'));

    const prev = this.config.pressedSlots;
    if (
      prev.q === nextQ &&
      prev.w === nextW &&
      prev.e === nextE &&
      prev.r === nextR
    ) {
      return;
    }

    this.config = {
      ...this.config,
      pressedSlots: { q: nextQ, w: nextW, e: nextE, r: nextR },
    };
    this.emitChange();
  }

  private emitChange(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
