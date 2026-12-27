import { ARENA_HALF_LENGTH, ARENA_HALF_WIDTH, P1_BASELINE_Z, PLAYER_MAX_X } from '../../engine/constants';
import type { MatchFormat } from '../../engine/types';

/**
 * What an arena needs to know about the court it is built around. Any court object fits: the engine's
 * CourtGeometry as it is, or one that also carries its own length and baselines (a shorter court).
 * What it leaves out follows the standard court's proportions.
 */
export interface CourtBoundsSource {
  /** Side walls at x = +/- halfWidth */
  readonly halfWidth: number;
  /** End walls at z = +/- halfLength (default: the standard court's) */
  readonly halfLength?: number;
  /** How far from the center line a fighter's center may walk */
  readonly playerMaxX?: number;
  /** Team 0's baseline; Team 1's mirrors it */
  readonly p1BaselineZ?: number;
  /** 2v2 courts have two spawn rings a side */
  readonly format?: MatchFormat;
}

/** The playable court as every map renderer takes it: nothing under scene/maps assumes a court size */
export interface MapCourtBounds {
  readonly halfWidth: number;
  readonly halfLength: number;
  readonly baselineZ: number;
  readonly laneHalfWidth: number;
  /** x of Team 0's spawn rings; Team 1's mirror them */
  readonly spawnXs: readonly number[];
  /** Size next to the standard court, at most 1: what stands right at the lines shrinks with a small court */
  readonly scale: number;
}

const STANDARD_SOURCE: CourtBoundsSource = { halfWidth: ARENA_HALF_WIDTH };

export function resolveCourtBounds(source: CourtBoundsSource = STANDARD_SOURCE): MapCourtBounds {
  const { halfWidth } = source;
  const halfLength = source.halfLength ?? ARENA_HALF_LENGTH;
  return {
    halfWidth,
    halfLength,
    baselineZ: source.p1BaselineZ ?? P1_BASELINE_Z * (halfLength / ARENA_HALF_LENGTH),
    laneHalfWidth: source.playerMaxX ?? PLAYER_MAX_X * (halfWidth / ARENA_HALF_WIDTH),
    // As spawnXForSlot places them: each of a pair in the middle of its own half
    spawnXs: source.format === '2v2' ? [-halfWidth / 2, halfWidth / 2] : [0],
    scale: Math.min(1, halfWidth / ARENA_HALF_WIDTH, halfLength / ARENA_HALF_LENGTH),
  };
}

/** Two courts with the same key look the same: an arena is only rebuilt when it changes */
export function courtBoundsKey(b: MapCourtBounds): string {
  return [b.halfWidth, b.halfLength, b.baselineZ, b.laneHalfWidth, ...b.spawnXs].map((n) => n.toFixed(3)).join('|');
}
