import { teamOfSlot } from '../engine/teams';
import type { FighterId, Team } from '../engine/types';

/**
 * Shared mutable state for the Warrior Select showcase. The view never turns: the camera stands
 * behind Blue's half with Team A (Blue) on the left and Team B (Red) on the right, whichever side
 * P1 / P2 / the AI drive. A 1v1 shows one warrior a side; a 2v2 both teammates on their team's
 * wider pedestal. Every warrior has its own drag-to-spin turntable (state per fighter slot). The UI
 * writes drag deltas here; the scene reads it inside useFrame, so nothing here triggers React
 * re-renders. Pure presentation: the simulation keeps the fighters on their baselines, the rigs are
 * only drawn on the pedestals.
 */
export const turntable = {
  /** Extra yaw (radians) per fighter slot */
  yaw: [0, 0, 0, 0] as number[],
  /** Angular velocity (rad/s) per fighter slot from flick gestures */
  velocity: [0, 0, 0, 0] as number[],
  dragging: [false, false, false, false] as boolean[],
  /** 0 = fighters drawn on their court spots, 1 = fully on the select pedestals */
  blend: 0,
  /** Which fighter slot's spin zone / header is hovered in Warrior Select */
  hovered: [false, false, false, false] as boolean[],
  /** Which fighter slot has Random selected (hides the 3D figurine in favor of ?) */
  random: [false, false, false, false] as boolean[],
  /** Which team's pedestal is being picked for (null online) */
  activeTeam: null as Team | null,
  /** Which fighter slot is being picked for (null online) */
  activeSlot: null as FighterId | null,
  /** The Warrior Select screen is up (set every frame by SelectStage) */
  selecting: false,
};

/** Clears the hover / Random / active marks when Warrior Select closes */
export function resetTurntableMarks(): void {
  turntable.activeTeam = null;
  turntable.activeSlot = null;
  turntable.hovered.fill(false);
  turntable.random.fill(false);
}

/** Pedestals: distance from the court centre line along Blue's half, and half the gap between them (1v1) */
export const STAGE_Z = 1.3;
export const STAGE_HALF_GAP = 1.12;
/** Figurines are drawn a little larger on the pedestals (1v1) */
export const STAGE_SCALE = 1.22;
/** Height of the pedestal top the figurines stand on */
export const STAGE_TOP_Y = 0.09 * STAGE_SCALE;
/** Camera: distance back from the pedestals, height, and look-at height (places pedestals in upper-middle window) */
export const STAGE_CAM_DISTANCE = 8.4;
export const STAGE_CAM_HEIGHT = 1.6;
export const STAGE_LOOK_Y = -0.38;
/** Each figurine turns a little toward the other team */
const INWARD_YAW = 0.38;

/** 2v2: each team's pedestal centre, how far its two warriors stand either side of it, and how far forward the outer one stands */
const TEAM_STAGE_CENTER = 1.52;
const TEAM_STAGE_SPREAD = 0.62;
const TEAM_STAGE_FRONT = 0.22;
/** 2v2 figurine scale (four across the screen) and the team pedestal's extra width */
const TEAM_STAGE_SCALE = 1.04;
const TEAM_PEDESTAL_WIDE = 1.18;
/** 2v2: the camera stands further back so all four fit */
const TEAM_STAGE_CAM_DISTANCE = 9.8;
const TEAM_STAGE_CAM_HEIGHT = 1.9;
const TEAM_STAGE_LOOK_Y = -0.85;

export interface StagePose {
  x: number;
  z: number;
  /** Rotation to ADD to the rig's base yaw so it faces the select camera */
  yawOffset: number;
  /** Figurine scale on the pedestal */
  scale: number;
}

/**
 * World pose of a fighter slot's figurine on the select stage (fixed view from behind Blue's half,
 * looking toward -Z: screen-left is -X). 2v2, left to right: A1 A2 | B1 B2.
 */
export function stagePose(slot: FighterId, fighterCount: number): StagePose {
  const team = teamOfSlot(slot);
  const side = team === 0 ? -1 : 1;
  // Rigs face -Z at base yaw PI (team 0) and +Z at 0 (team 1); face the camera (+Z)
  const baseYaw = team === 0 ? Math.PI : 0;
  const yawOffset = wrapAngle(-baseYaw) + (team === 0 ? INWARD_YAW : -INWARD_YAW);
  if (fighterCount <= 2) return { x: side * STAGE_HALF_GAP, z: STAGE_Z, yawOffset, scale: STAGE_SCALE };
  const outer = slot === 0 || slot === 3;
  return {
    x: side * (TEAM_STAGE_CENTER + (outer ? TEAM_STAGE_SPREAD : -TEAM_STAGE_SPREAD)),
    z: STAGE_Z + (outer ? TEAM_STAGE_FRONT : -TEAM_STAGE_FRONT),
    yawOffset,
    scale: TEAM_STAGE_SCALE,
  };
}

export interface PedestalPose {
  x: number;
  z: number;
  /** Extra width (x and z) over the 1v1 pedestal */
  wide: number;
}

/** A team's pedestal: one warrior's in a 1v1, a wider one holding both teammates in a 2v2 */
export function stagePedestal(team: Team, fighterCount: number): PedestalPose {
  const side = team === 0 ? -1 : 1;
  if (fighterCount <= 2) return { x: side * STAGE_HALF_GAP, z: STAGE_Z, wide: 1 };
  return { x: side * TEAM_STAGE_CENTER, z: STAGE_Z, wide: TEAM_PEDESTAL_WIDE };
}

export interface StageFrame {
  /** Camera distance back (+Z) from the pedestal line, its height, and the look-at height */
  distance: number;
  height: number;
  lookY: number;
}

/** The select camera's framing: closer on a 1v1's two warriors, further back for a 2v2's four */
export function stageFrame(fighterCount: number): StageFrame {
  return fighterCount <= 2
    ? { distance: STAGE_CAM_DISTANCE, height: STAGE_CAM_HEIGHT, lookY: STAGE_LOOK_Y }
    : { distance: TEAM_STAGE_CAM_DISTANCE, height: TEAM_STAGE_CAM_HEIGHT, lookY: TEAM_STAGE_LOOK_Y };
}

/** Called by pointer-drag handlers with horizontal pixel deltas */
export function dragTurntable(slot: FighterId, deltaPx: number, dtSec: number): void {
  const deltaYaw = deltaPx * 0.012;
  turntable.yaw[slot] += deltaYaw;
  if (dtSec > 0) {
    turntable.velocity[slot] = deltaYaw / dtSec;
  }
}

/** Pointer over / off a warrior (its taunt + its pedestal's hover glow) */
export function hoverTurntable(slot: FighterId, hovered: boolean): void {
  turntable.hovered[slot] = hovered;
}

/** Wraps an angle into (-PI, PI] so easing back to 0 takes the short way */
export function wrapAngle(a: number): number {
  const twoPi = Math.PI * 2;
  let r = a % twoPi;
  if (r > Math.PI) r -= twoPi;
  if (r <= -Math.PI) r += twoPi;
  return r;
}
