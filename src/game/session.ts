import { MAX_FRAME_DELTA_SEC, SIMULATION_STEP_SEC } from '../engine/constants';
import { GameSimulation } from '../engine/simulation';
import type { GameStateSnapshot, SimEvent } from '../engine/types';
import { GameInputController } from './input';

export type SimEventListener = (events: readonly SimEvent[]) => void;

function fighterEventSignature(
  snap: Readonly<GameStateSnapshot>,
  team: 0 | 1,
): string {
  const f = snap.fighters[team];
  return `${f.hp}|${f.jumpTimer > 0 ? 1 : 0}|${f.tauntText ?? ''}|${
    f.skills.q.cooldown <= 0 ? 1 : 0
  }${f.skills.w.cooldown <= 0 ? 1 : 0}${f.skills.e.cooldown <= 0 ? 1 : 0}${
    f.skills.r.cooldown <= 0 ? 1 : 0
  }`;
}

/**
 * Coordinates the pure GameSimulation fixed-timestep loop, GameInputController,
 * SimEvent distribution (Audio, 3D VFX, Camera Shake, Popups), and HUD state.
 */
export class GameSession {
  public readonly simulation: GameSimulation;
  public readonly input: GameInputController;

  private accumulatorSec = 0;
  private hudEmitAccumulatorSec = 0;
  private hudSnapshot: GameStateSnapshot;
  private readonly hudListeners = new Set<() => void>();
  private readonly simEventListeners = new Set<SimEventListener>();

  constructor() {
    this.simulation = new GameSimulation();
    this.input = new GameInputController(0);
    this.hudSnapshot = this.simulation.getSnapshot();
  }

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

  public resetMatch = (): void => {
    this.simulation.reset();
    this.accumulatorSec = 0;
    this.hudEmitAccumulatorSec = 0;
    this.publishHudSnapshot();
  };

  /**
   * Called each render frame with elapsed seconds; runs deterministic 60Hz ticks
   * and fans out drained SimEvents to audio, VFX, camera shake, and popups.
   */
  public advanceFrame(deltaSec: number): void {
    const clampedDelta = Math.min(Math.max(0, deltaSec), MAX_FRAME_DELTA_SEC);
    this.accumulatorSec += clampedDelta;
    this.hudEmitAccumulatorSec += clampedDelta;

    const prevStatus = this.hudSnapshot.status;
    const prevSig0 = fighterEventSignature(this.hudSnapshot, 0);
    const prevSig1 = fighterEventSignature(this.hudSnapshot, 1);

    let stepped = false;
    while (this.accumulatorSec >= SIMULATION_STEP_SEC) {
      const liveBefore = this.simulation.getState();
      // Only consume latched player inputs when not frozen in hitstop
      if (liveBefore.hitstopTimer > 0) {
        this.simulation.stepWithInputs(
          [
            { moveX: 0, q: false, w: false, e: false, r: false },
            { moveX: 0, q: false, w: false, e: false, r: false },
          ],
          SIMULATION_STEP_SEC,
        );
      } else {
        const inputs = this.input.sampleInputs(liveBefore);
        this.simulation.stepWithInputs(inputs, SIMULATION_STEP_SEC);
      }
      this.accumulatorSec -= SIMULATION_STEP_SEC;
      stepped = true;
    }

    const drainedEvents = this.simulation.drainEvents();
    if (drainedEvents.length > 0) {
      for (const listener of this.simEventListeners) {
        listener(drainedEvents);
      }
    }

    if (!stepped) return;

    const live = this.simulation.getState();
    const urgentChange =
      drainedEvents.length > 0 ||
      live.status !== prevStatus ||
      fighterEventSignature(live, 0) !== prevSig0 ||
      fighterEventSignature(live, 1) !== prevSig1;

    if (urgentChange || this.hudEmitAccumulatorSec >= 1 / 30) {
      this.hudEmitAccumulatorSec = 0;
      this.publishHudSnapshot();
    }
  }

  private publishHudSnapshot(): void {
    this.hudSnapshot = this.simulation.getSnapshot();
    for (const listener of this.hudListeners) {
      listener();
    }
  }
}
