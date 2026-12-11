import { MAX_FRAME_DELTA_SEC, SIMULATION_STEP_SEC } from '../engine/constants';
import { GameSimulation } from '../engine/simulation';
import type { GameStateSnapshot, MatchPhase, SimEvent, Team } from '../engine/types';
import { DEFAULT_WARRIOR_ID, isWarriorId } from '../engine/warriors/registry';
import { GameInputController } from './input';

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

function saveRoster(roster: WarriorRoster): void {
  try {
    window.localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(roster));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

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

  private accumulatorSec = 0;
  private hudEmitAccumulatorSec = 0;
  private hudSnapshot: GameStateSnapshot;
  private readonly hudListeners = new Set<() => void>();
  private readonly simEventListeners = new Set<SimEventListener>();
  private roster: WarriorRoster;
  private readonly rosterListeners = new Set<() => void>();
  private flow: FlowState = { phase: 'menu', paused: false };
  private readonly flowListeners = new Set<() => void>();

  constructor() {
    this.roster = loadRoster();
    this.simulation = new GameSimulation([this.roster[0], this.roster[1]]);
    this.simulation.reset(undefined, 'menu');
    this.input = new GameInputController(0);
    this.hudSnapshot = this.simulation.getSnapshot();
  }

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

  public goToSelect = (): void => {
    if (isMatchPhase(this.flow.phase)) {
      // Leaving a match: wipe HP, projectiles, timers and stats
      this.restart('select');
    } else {
      this.simulation.setPhase('select');
      this.setFlow({ phase: 'select', paused: false });
    }
  };

  /** Fresh match with the current roster, starting at the 3-2-1 countdown */
  public startMatch = (): void => {
    this.restart('countdown');
  };

  public rematch = (): void => {
    this.restart('countdown');
  };

  /** Back-compat alias used by older HUD code */
  public resetMatch = (): void => {
    this.restart('countdown');
  };

  public setPaused = (paused: boolean): void => {
    const canPause = this.flow.phase === 'countdown' || this.flow.phase === 'playing';
    const next = paused && canPause;
    if (next === this.flow.paused) return;
    this.accumulatorSec = 0;
    this.setFlow({ ...this.flow, paused: next });
  };

  public togglePause = (): void => {
    this.setPaused(!this.flow.paused);
  };

  /** Swaps one team's warrior; outside the menu/select screens it restarts the match */
  public setWarrior = (team: Team, warriorId: string): void => {
    if (!isWarriorId(warriorId) || this.roster[team] === warriorId) return;
    this.roster = team === 0 ? [warriorId, this.roster[1]] : [this.roster[0], warriorId];
    saveRoster(this.roster);
    const phase = this.flow.phase;
    this.restart(phase === 'menu' || phase === 'select' ? phase : 'countdown');
    for (const listener of this.rosterListeners) {
      listener();
    }
  };

  private restart(phase: MatchPhase): void {
    this.simulation.reset([this.roster[0], this.roster[1]], phase);
    this.accumulatorSec = 0;
    this.hudEmitAccumulatorSec = 0;
    this.publishHudSnapshot();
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
   */
  public advanceFrame(deltaSec: number): void {
    // Paused: freeze the simulation entirely (3D idle VFX keep rendering)
    if (this.flow.paused) return;

    const clampedDelta = Math.min(Math.max(0, deltaSec), MAX_FRAME_DELTA_SEC);
    this.accumulatorSec += clampedDelta;
    this.hudEmitAccumulatorSec += clampedDelta;

    const prevStatus = this.hudSnapshot.status;
    const prevSig0 = fighterEventSignature(this.hudSnapshot, 0);
    const prevSig1 = fighterEventSignature(this.hudSnapshot, 1);

    let stepped = false;
    while (this.accumulatorSec >= SIMULATION_STEP_SEC) {
      const liveBefore = this.simulation.getState();
      // Only consume latched player inputs when combat is live (not frozen in hitstop)
      if (liveBefore.hitstopTimer > 0 || liveBefore.phase !== 'playing') {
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
    if (live.phase !== this.flow.phase) {
      this.setFlow({ phase: live.phase, paused: false });
    }

    // Menu / select are pure 3D backdrops: no HUD snapshots needed
    if (!isMatchPhase(live.phase)) return;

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
