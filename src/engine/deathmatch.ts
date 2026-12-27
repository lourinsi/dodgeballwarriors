/**
 * Deathmatch mode constants and deterministic court-bounds helpers.
 * Pure TypeScript only — zero React, Three.js, or DOM imports.
 *
 * Deathmatch shrinks the playable court by 20% in both width and length (0.8x x 0.8x)
 * across 1v1 and 2v2 (Auto, Classic, and Draft loadouts) while preserving standard
 * dodgeball HP / elimination win conditions, match timer, and deterministic RNG.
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
import type { MatchFormat } from './types';
import {
  GK_SWORD_STICK_Z,
  GODS_HAND_EDGE_X,
  GODS_HAND_PUNCH_X,
  GODS_HAND_THROW_X,
} from './warriors/constants/gods_knight_skills';
import { SKELETON_ASCEND_Z } from './warriors/constants/skelly_belly_skills';
import { SUNRAY_LENGTH } from './warriors/constants/sun_skills';

/** Playable court width multiplier in Deathmatch (20% shorter width) */
export const DEATHMATCH_WIDTH_SCALE = 0.8;

/** Playable court length multiplier in Deathmatch (20% shorter length) */
export const DEATHMATCH_LENGTH_SCALE = 0.8;

/** Subtle tabletop camera zoom factor so the tighter 0.8x Deathmatch court fills the frame */
export const DEATHMATCH_CAMERA_ZOOM = 0.86;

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
  readonly court?: CourtGeometry;
  readonly courtBounds?: CourtBounds;
  readonly fighters?: readonly unknown[];
}

/**
 * Resolves the active `CourtBounds` from a `GameState` (or 2v2 AI view).
 * Standard modes return the exact `COURT_1V1` / `COURT_2V2` constants (`1.0x`).
 */
export function getActiveCourtBounds(state: CourtStateLike): CourtBounds {
  if (state.court) return state.court;
  if (state.courtBounds) return state.courtBounds;
  const isTeam = (state.fighters?.length ?? 2) > 2;
  if (state.isDeathmatch) {
    return isTeam ? COURT_2V2_DEATHMATCH : COURT_1V1_DEATHMATCH;
  }
  return isTeam ? COURT_2V2 : COURT_1V1;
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

/** Sacred Sword baseline stick depth |Z| for `court` (6.5 on standard, 5.2 on Deathmatch) */
export function gkSwordStickZ(court: CourtBounds = COURT_1V1): number {
  return court.lengthScale === 1 ? GK_SWORD_STICK_Z : GK_SWORD_STICK_Z * court.lengthScale;
}

/** Unlatched Q/W Skeleton heaven-ascension depth |Z| past the enemy baseline for `court` */
export function skeletonAscendZ(court: CourtBounds = COURT_1V1): number {
  return court.lengthScale === 1 ? SKELETON_ASCEND_Z : SKELETON_ASCEND_Z * court.lengthScale;
}

/** Sunray beam reach from Sun's center for `court` (preserves corner blind-spot geometry on 0.8x) */
export function sunrayLengthForCourt(court: CourtBounds = COURT_1V1): number {
  return court.lengthScale === 1 ? SUNRAY_LENGTH : SUNRAY_LENGTH * court.lengthScale;
}
