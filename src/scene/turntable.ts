import type { FighterId, Team } from '../engine/types';

/**
 * Shared mutable state for the Warrior Select showcase: both warriors stand side by side
 * on pedestals (the local pick on the left, the rival on the right), each with its own
 * drag-to-spin turntable. The UI writes drag deltas here; the scene reads it inside
 * useFrame, so nothing here triggers React re-renders. Pure presentation: the simulation
 * keeps the fighters on their baselines, the rigs are only drawn on the pedestals.
 */
export const turntable = {
  /** Extra yaw (radians) per team figurine */
  yaw: [0, 0] as [number, number],
  /** Angular velocity (rad/s) per team from flick gestures */
  velocity: [0, 0] as [number, number],
  dragging: [false, false] as [boolean, boolean],
  /** 0 = fighters drawn on their court spots, 1 = fully on the select pedestals */
  blend: 0,
  /** Team shown on the left pedestal (the local side) */
  localTeam: 0 as Team,
  /** Which team's pedestal/header is currently hovered in Warrior Select */
  hovered: [false, false] as [boolean, boolean],
  /** Which team currently has Random selected (hides the 3D figurine in favor of ?) */
  random: [false, false] as [boolean, boolean],
  /** Which team is currently being picked for (null in Online mode) */
  activeTeam: null as Team | null,
  /** The Warrior Select screen is up (set every frame by SelectStage) */
  selecting: false,
  /**
   * The fighter slot each team's pedestal shows: a 1v1's only warrior, or in a 2v2 the teammate
   * being picked (the other waits off stage until the match starts)
   */
  shownSlot: [0, 1] as [FighterId, FighterId],
};

/** Pedestals: distance from the court centre line along the local half, and half the gap between them */
export const STAGE_Z = 1.3;
export const STAGE_HALF_GAP = 1.12;
/** Figurines are drawn a little larger on the pedestals */
export const STAGE_SCALE = 1.22;
/** Height of the pedestal top the figurines stand on */
export const STAGE_TOP_Y = 0.09 * STAGE_SCALE;
/** Camera: distance back from the pedestals, height, and look-at height (places pedestals in upper-middle window) */
export const STAGE_CAM_DISTANCE = 8.4;
export const STAGE_CAM_HEIGHT = 1.6;
export const STAGE_LOOK_Y = -0.38;
/** Each figurine turns a little toward the other */
const INWARD_YAW = 0.38;

export interface StagePose {
  x: number;
  z: number;
  /** Rotation to ADD to the rig's base yaw so it faces the select camera */
  yawOffset: number;
}

/** World pose of a team's pedestal for a given local team (camera behind the local half) */
export function stagePose(team: Team, localTeam: Team): StagePose {
  const mirror = localTeam === 0 ? 1 : -1;
  const isLocal = team === localTeam;
  // Looking toward -Z (mirror 1), screen-left is -X; looking toward +Z it is +X
  const x = (isLocal ? -1 : 1) * STAGE_HALF_GAP * mirror;
  // Rigs face -Z at base yaw PI (team 0) and +Z at 0 (team 1); face the camera (+mirror Z)
  const baseYaw = team === 0 ? Math.PI : 0;
  const faceCameraYaw = mirror === 1 ? 0 : Math.PI;
  const yawOffset = wrapAngle(faceCameraYaw - baseYaw) + (isLocal ? INWARD_YAW : -INWARD_YAW);
  return { x, z: STAGE_Z * mirror, yawOffset };
}

/** Called by pointer-drag handlers with horizontal pixel deltas */
export function dragTurntable(team: Team, deltaPx: number, dtSec: number): void {
  const deltaYaw = deltaPx * 0.012;
  turntable.yaw[team] += deltaYaw;
  if (dtSec > 0) {
    turntable.velocity[team] = deltaYaw / dtSec;
  }
}

/** Pointer over / off a pedestal (its hover glow) */
export function hoverTurntable(team: Team, hovered: boolean): void {
  turntable.hovered[team] = hovered;
}

/** Wraps an angle into (-PI, PI] so easing back to 0 takes the short way */
export function wrapAngle(a: number): number {
  const twoPi = Math.PI * 2;
  let r = a % twoPi;
  if (r > Math.PI) r -= twoPi;
  if (r <= -Math.PI) r += twoPi;
  return r;
}
