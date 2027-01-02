/**
 * Deathmatch mode constants and deterministic court-bounds helpers.
 * Pure TypeScript only — zero React, Three.js, or DOM imports.
 *
 * Deathmatch starts on the regular 1.0x court for the 1-minute regulation timer.
 * When the 1-minute timer ends without a KO, True Deathmatch begins: the court
 * smoothly shrinks by 30% in both width and length (0.7x x 0.7x) and a 30-second
 * Deathmatch overtime timer begins.
 */
import {
  ARENA_HALF_LENGTH,
  ARENA_HALF_WIDTH,
  ARENA_LENGTH,
  ARENA_WIDTH,
  CENTER_LINE_Z,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
} from './constants';
import {
  COURT_1V1,
  COURT_2V2,
  TEAM_COURT_WIDTH_MULT,
  courtLandmarkX,
  type CourtGeometry,
} from './court';
import type { GameState, MatchFormat } from './types';
import {
  GK_SWORD_STICK_Z,
  GODS_HAND_EDGE_X,
  GODS_HAND_PUNCH_X,
  GODS_HAND_THROW_X,
} from './warriors/constants/gods_knight_skills';
import { SKELETON_ASCEND_Z } from './warriors/constants/skelly_belly_skills';
import { BASE_SUNRAY_LENGTH, SUNRAY_COURT_SCALE_FACTOR } from './warriors/constants/sun_skills';

/** Playable court width multiplier in Deathmatch (30% shorter width) */
export const DEATHMATCH_WIDTH_SCALE = 0.7;

/** Playable court length multiplier in Deathmatch (30% shorter length) */
export const DEATHMATCH_LENGTH_SCALE = 0.7;

/** Subtle tabletop camera zoom factor so the tighter 0.7x Deathmatch court fills the frame */
export const DEATHMATCH_CAMERA_ZOOM = 0.86;

/** Duration of True Deathmatch overtime (seconds) after the 1-minute regulation timer expires */
export const DEATHMATCH_OVERTIME_DURATION_SEC = 30;

/** Duration (seconds) of the smooth court-shrinking transition from 1.0x to 0.7x */
export const DEATHMATCH_SHRINK_DURATION_SEC = 1.6;

/** Smoothstep easing for the Deathmatch court shrink animation (0 -> 1) */
export function deathmatchShrinkEase(progress: number): number {
  const t = Math.max(0, Math.min(1, progress));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic court bounds at a given Deathmatch shrink progress in [0, 1].
 * - `progress <= 0`: exact `COURT_1V1` / `COURT_2V2` (1.0x)
 * - `progress >= 1`: exact `COURT_1V1_DEATHMATCH` / `COURT_2V2_DEATHMATCH` (0.7x)
 * - `0 < progress < 1`: smoothly interpolated bounds between 1.0x and 0.7x
 */
export function interpolateCourtBounds(format: MatchFormat, progress: number): CourtBounds {
  const isTeam = format === '2v2';
  if (progress <= 0) return isTeam ? COURT_2V2 : COURT_1V1;
  if (progress >= 1) return isTeam ? COURT_2V2_DEATHMATCH : COURT_1V1_DEATHMATCH;

  const ease = deathmatchShrinkEase(progress);
  const widthScale = 1 + (DEATHMATCH_WIDTH_SCALE - 1) * ease;
  const lengthScale = 1 + (DEATHMATCH_LENGTH_SCALE - 1) * ease;
  const teamMult = isTeam ? TEAM_COURT_WIDTH_MULT : 1;
  const halfWidth = ARENA_HALF_WIDTH * teamMult * widthScale;
  const halfLength = ARENA_HALF_LENGTH * lengthScale;
  return {
    format,
    isDeathmatch: true,
    widthScale,
    lengthScale,
    width: ARENA_WIDTH * teamMult * widthScale,
    halfWidth,
    minX: -halfWidth,
    maxX: halfWidth,
    length: ARENA_LENGTH * lengthScale,
    halfLength,
    minZ: -halfLength,
    maxZ: halfLength,
    playerMinX: PLAYER_MIN_X * teamMult * widthScale,
    playerMaxX: PLAYER_MAX_X * teamMult * widthScale,
    p1BaselineZ: P1_BASELINE_Z * lengthScale,
    p2BaselineZ: P2_BASELINE_Z * lengthScale,
    centerLineZ: CENTER_LINE_Z,
  };
}

/** Active 2D playable court bounds (lateral X + depth Z + baselines + center line) */
export type CourtBounds = CourtGeometry;

export const COURT_1V1_DEATHMATCH: CourtBounds = {
  format: '1v1',
  isDeathmatch: true,
  widthScale: DEATHMATCH_WIDTH_SCALE,
  lengthScale: DEATHMATCH_LENGTH_SCALE,
  width: ARENA_WIDTH * DEATHMATCH_WIDTH_SCALE,
  halfWidth: ARENA_HALF_WIDTH * DEATHMATCH_WIDTH_SCALE,
  minX: -ARENA_HALF_WIDTH * DEATHMATCH_WIDTH_SCALE,
  maxX: ARENA_HALF_WIDTH * DEATHMATCH_WIDTH_SCALE,
  length: ARENA_LENGTH * DEATHMATCH_LENGTH_SCALE,
  halfLength: ARENA_HALF_LENGTH * DEATHMATCH_LENGTH_SCALE,
  minZ: -ARENA_HALF_LENGTH * DEATHMATCH_LENGTH_SCALE,
  maxZ: ARENA_HALF_LENGTH * DEATHMATCH_LENGTH_SCALE,
  playerMinX: PLAYER_MIN_X * DEATHMATCH_WIDTH_SCALE,
  playerMaxX: PLAYER_MAX_X * DEATHMATCH_WIDTH_SCALE,
  p1BaselineZ: P1_BASELINE_Z * DEATHMATCH_LENGTH_SCALE,
  p2BaselineZ: P2_BASELINE_Z * DEATHMATCH_LENGTH_SCALE,
  centerLineZ: CENTER_LINE_Z,
};

export const COURT_2V2_DEATHMATCH: CourtBounds = {
  format: '2v2',
  isDeathmatch: true,
  widthScale: DEATHMATCH_WIDTH_SCALE,
  lengthScale: DEATHMATCH_LENGTH_SCALE,
  width: ARENA_WIDTH * TEAM_COURT_WIDTH_MULT * DEATHMATCH_WIDTH_SCALE,
  halfWidth: ARENA_HALF_WIDTH * TEAM_COURT_WIDTH_MULT * DEATHMATCH_WIDTH_SCALE,
  minX: -ARENA_HALF_WIDTH * TEAM_COURT_WIDTH_MULT * DEATHMATCH_WIDTH_SCALE,
  maxX: ARENA_HALF_WIDTH * TEAM_COURT_WIDTH_MULT * DEATHMATCH_WIDTH_SCALE,
  length: ARENA_LENGTH * DEATHMATCH_LENGTH_SCALE,
  halfLength: ARENA_HALF_LENGTH * DEATHMATCH_LENGTH_SCALE,
  minZ: -ARENA_HALF_LENGTH * DEATHMATCH_LENGTH_SCALE,
  maxZ: ARENA_HALF_LENGTH * DEATHMATCH_LENGTH_SCALE,
  playerMinX: PLAYER_MIN_X * TEAM_COURT_WIDTH_MULT * DEATHMATCH_WIDTH_SCALE,
  playerMaxX: PLAYER_MAX_X * TEAM_COURT_WIDTH_MULT * DEATHMATCH_WIDTH_SCALE,
  p1BaselineZ: P1_BASELINE_Z * DEATHMATCH_LENGTH_SCALE,
  p2BaselineZ: P2_BASELINE_Z * DEATHMATCH_LENGTH_SCALE,
  centerLineZ: CENTER_LINE_Z,
};

/** Minimal state shape accepted by `getActiveCourtBounds` / `getCourtBounds(state)` */
export interface CourtStateLike {
  readonly isDeathmatch?: boolean;
  readonly deathmatchActive?: boolean;
  readonly deathmatchShrinkProgress?: number;
  readonly court?: CourtGeometry;
  readonly courtBounds?: CourtBounds;
  readonly fighters?: readonly unknown[];
}

/**
 * Resolves the active `CourtBounds` from a `GameState` (or 2v2 AI view).
 * Standard modes (and the first 60s of Deathmatch before overtime) return 1.0x bounds;
 * once Deathmatch overtime triggers, bounds smoothly shrink to 0.7x.
 */
export function getActiveCourtBounds(state: CourtStateLike): CourtBounds {
  if (state.court) return state.court;
  if (state.courtBounds) return state.courtBounds;
  const format: MatchFormat = (state.fighters?.length ?? 2) > 2 ? '2v2' : '1v1';
  if (state.deathmatchActive) {
    return interpolateCourtBounds(format, state.deathmatchShrinkProgress ?? 1);
  }
  return format === '2v2' ? COURT_2V2 : COURT_1V1;
}

/**
 * Deterministic court-bounds lookup:
 * - `getCourtBounds(isDeathmatch, format?)` resolves bounds from mode flags.
 * - `getCourtBounds(state)` resolves active bounds directly from `GameState`.
 */
export function getCourtBounds(isDeathmatch?: boolean, format?: MatchFormat): CourtBounds;
export function getCourtBounds(state: CourtStateLike): CourtBounds;
export function getCourtBounds(
  arg: boolean | CourtStateLike = false,
  format: MatchFormat = '1v1',
): CourtBounds {
  if (typeof arg === 'object' && arg !== null) {
    return getActiveCourtBounds(arg);
  }
  const isTeam = format === '2v2';
  if (!arg) {
    return isTeam ? COURT_2V2 : COURT_1V1;
  }
  return isTeam ? COURT_2V2_DEATHMATCH : COURT_1V1_DEATHMATCH;
}

/** Court bounds for a fighter roster count (2 = 1v1, 4 = 2v2) and Deathmatch flag */
export function courtForMatch(fighterCount: number, isDeathmatch = false): CourtBounds {
  return getCourtBounds(isDeathmatch, fighterCount > 2 ? '2v2' : '1v1');
}

/** God's Hand sideline edge-punch threshold X for `court` */
export function godsHandEdgeX(court: CourtBounds = COURT_1V1): number {
  return courtLandmarkX(GODS_HAND_EDGE_X, court);
}

/** God's Hand sideline punch impact center X for `court` */
export function godsHandPunchX(court: CourtBounds = COURT_1V1): number {
  return courtLandmarkX(GODS_HAND_PUNCH_X, court);
}

/** God's Hand cross-court throw wall target X for `court` */
export function godsHandThrowX(court: CourtBounds = COURT_1V1): number {
  return courtLandmarkX(GODS_HAND_THROW_X, court);
}

/** Sacred Sword baseline stick depth |Z| for `court` (6.5 on standard, 4.55 on Deathmatch) */
export function gkSwordStickZ(court: CourtBounds = COURT_1V1): number {
  return court.lengthScale === 1 ? GK_SWORD_STICK_Z : GK_SWORD_STICK_Z * court.lengthScale;
}

/** Unlatched Q/W Skeleton heaven-ascension depth |Z| past the enemy baseline for `court` */
export function skeletonAscendZ(court: CourtBounds = COURT_1V1): number {
  return court.lengthScale === 1 ? SKELETON_ASCEND_Z : SKELETON_ASCEND_Z * court.lengthScale;
}

/**
 * Sunray's length (from Sun's center to the tip) on `court`: BASE_SUNRAY_LENGTH on the 1v1 court, and
 * SUNRAY_COURT_SCALE_FACTOR of the way along with the court's diagonal on any other.
 */
export function sunrayLengthForCourt(court: Pick<CourtBounds, 'width' | 'length'> = COURT_1V1): number {
  const diagRatio = Math.hypot(court.width, court.length) / Math.hypot(COURT_1V1.width, COURT_1V1.length);
  return BASE_SUNRAY_LENGTH * (1 + (diagRatio - 1) * SUNRAY_COURT_SCALE_FACTOR);
}

/**
 * The length a Sunray cast right now would get, on the match's live court. A cast locks it in
 * (FighterState.sunrayLength), so read a beam that is already on through sunrayLengthOf (sunray.ts).
 */
export function getSunrayLength(state: Readonly<GameState>): number {
  return sunrayLengthForCourt(getCourtBounds(state));
}
