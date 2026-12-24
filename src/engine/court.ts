import { ARENA_HALF_WIDTH, ARENA_WIDTH, PLAYER_MAX_X, PLAYER_MIN_X } from './constants';
import type { FighterId, MatchFormat } from './types';

/**
 * The court's lateral (x) extents for one match. A 1v1 plays the classic court (COURT_1V1, built
 * straight from constants.ts, so its numbers never change); a 2v2 plays one TEAM_COURT_WIDTH_MULT
 * times as wide (COURT_2V2): the court, its side walls and the lane fighters walk all scale together.
 * Length (z), baselines and every skill's own tuning are the same in both.
 */
export interface CourtGeometry {
  readonly format: MatchFormat;
  /** Full side-wall to side-wall width */
  readonly width: number;
  /** Side walls at x = +/- halfWidth */
  readonly halfWidth: number;
  /** Lane a fighter's center may walk in */
  readonly playerMinX: number;
  readonly playerMaxX: number;
}

/** 2v2 court width over the 1v1 court's (+20%) */
export const TEAM_COURT_WIDTH_MULT = 1.2;

export const COURT_1V1: CourtGeometry = {
  format: '1v1',
  width: ARENA_WIDTH,
  halfWidth: ARENA_HALF_WIDTH,
  playerMinX: PLAYER_MIN_X,
  playerMaxX: PLAYER_MAX_X,
};

export const COURT_2V2: CourtGeometry = {
  format: '2v2',
  width: ARENA_WIDTH * TEAM_COURT_WIDTH_MULT,
  halfWidth: ARENA_HALF_WIDTH * TEAM_COURT_WIDTH_MULT,
  playerMinX: PLAYER_MIN_X * TEAM_COURT_WIDTH_MULT,
  playerMaxX: PLAYER_MAX_X * TEAM_COURT_WIDTH_MULT,
};

export function courtForFormat(format: MatchFormat): CourtGeometry {
  return format === '2v2' ? COURT_2V2 : COURT_1V1;
}

/** The court a match with this many fighters plays on (2 = 1v1, 4 = 2v2) */
export function courtForFighterCount(count: number): CourtGeometry {
  return count > 2 ? COURT_2V2 : COURT_1V1;
}

/**
 * The court an AI reads a state on: a 2v2 AI view (two fighters, see ai/teamView.ts) carries its
 * match's court; any other state is played on the court for its fighter count. A 1v1 always gets
 * COURT_1V1, the untouched constants.
 */
export function aiCourtOf(state: { readonly fighters: readonly unknown[]; readonly court?: CourtGeometry }): CourtGeometry {
  return state.court ?? courtForFighterCount(state.fighters.length);
}

/**
 * Where a slot starts on its baseline. 1v1: the center line. 2v2: the two warriors of a team are
 * evenly spaced on their half, each in the middle of its own half of the lane, the team's first
 * warrior on its own left (Team A faces -z, so its left is -x; Team B faces +z, so its left is +x).
 */
export function spawnXForSlot(slot: FighterId, court: CourtGeometry): number {
  if (court.format === '1v1') return 0;
  const offset = court.halfWidth / 2;
  const teamB = slot % 2 === 1;
  const first = slot < 2;
  const left = teamB ? offset : -offset;
  return first ? left : -left;
}

/**
 * A wall-relative 1v1 x-landmark (God's Hand's edge zone, punch and throw spots) placed on `court`:
 * exactly `x` on the 1v1 court, stretched with the wider 2v2 court so it keeps its place by the walls.
 */
export function courtLandmarkX(x: number, court: CourtGeometry): number {
  return court.format === '1v1' ? x : x * TEAM_COURT_WIDTH_MULT;
}
