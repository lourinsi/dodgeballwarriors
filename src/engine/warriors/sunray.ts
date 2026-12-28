import { ARENA_HALF_LENGTH, ARENA_HALF_WIDTH, P1_BASELINE_Z } from '../constants';
import type { CourtGeometry } from '../court';
import { sunrayLengthForCourt } from '../deathmatch';
import {
  SUNRAY_HALF_WIDTH,
  SUNRAY_MUZZLE_OFFSET,
  SUNRAY_TICK_DAMAGE,
  SUNRAY_TICK_DAMAGE_INCREMENT,
  SUNRAY_TICK_RAMP_STEP,
} from './constants/sun_skills';
import type { FighterState } from '../types';

/**
 * One Sunray tick's damage on a target carrying `stacks` of its per-target ramp (the ticks it has
 * already taken from this cast): `3 + Math.floor(stacks / 2)` -> `3, 3, 4, 4, 5, 5...` with base 3,
 * increment 1, step 2. Every target (each enemy fighter, each Winion, each Bone Wall) counts its
 * own; the beam's own age never adds anything. No hard cap: a cast's own ticks
 * (SUNRAY_DURATION_SEC / SUNRAY_TICK_SEC) naturally bound any target's stacks, and every stack is
 * cleared when the cast ends. Shared by the sim and the AI.
 */
export function sunrayTickDamage(stacks: number): number {
  return SUNRAY_TICK_DAMAGE + Math.floor(Math.max(0, stacks) / SUNRAY_TICK_RAMP_STEP) * SUNRAY_TICK_DAMAGE_INCREMENT;
}

/** What a beam reads off the court */
export type SunrayCourt = Pick<CourtGeometry, 'width' | 'length' | 'halfWidth' | 'halfLength' | 'p1BaselineZ'>;

/** The drawn Sunray: a straight beam from Sun's hands to a tip (shared by sim, AI and scene) */
export interface SunrayBeam {
  startX: number;
  startZ: number;
  /** Unit direction down the court */
  dirX: number;
  dirZ: number;
  /** Start-to-tip length */
  length: number;
  /** True when the beam ends at a hard endpoint; nothing beyond the tip takes damage */
  truncated?: boolean;
}

/**
 * The beam is angled so it crosses the target baseline exactly at `sunrayX`, runs
 * toward the far wall and is cut off at `maxLength` from Sun's center. While grabbed
 * by Demzo's Soul Siphon (`mouthAnchor`), its aim is pulled straight into Demzo's mouth
 * and its effective length is truncated there.
 */
export function sunrayBeam(
  sunX: number,
  sunZ: number,
  facingZ: number,
  sunrayX: number,
  mouthAnchor?: { readonly x: number; readonly z: number } | null,
  /** The court's side walls (ARENA_HALF_WIDTH on the 1v1 court; wider in a 2v2; 0.8x in Deathmatch) */
  courtHalfWidth: number = ARENA_HALF_WIDTH,
  court?: SunrayCourt,
  /** Longest it gets, from Sun's center: a cast's own locked-in length, or what `court` gives a new one */
  maxLength: number = sunrayLengthForCourt(court),
): SunrayBeam {
  const startX = sunX;
  const startZ = sunZ + facingZ * SUNRAY_MUZZLE_OFFSET;
  if (mouthAnchor) {
    const dx = mouthAnchor.x - startX;
    const dz = mouthAnchor.z - startZ;
    const dist = Math.hypot(dx, dz);
    if (dist <= 1e-6) {
      return { startX, startZ, dirX: 0, dirZ: facingZ, length: 0, truncated: true };
    }
    return {
      startX,
      startZ,
      dirX: dx / dist,
      dirZ: dz / dist,
      length: dist,
      truncated: true,
    };
  }
  const halfW = court ? court.halfWidth : courtHalfWidth;
  const targetZ = facingZ * Math.abs(court ? court.p1BaselineZ : P1_BASELINE_Z);
  const farZ = facingZ * (court ? court.halfLength : ARENA_HALF_LENGTH);
  const reach = Math.abs(farZ - startZ) / Math.max(0.5, Math.abs(targetZ - startZ));
  const endX = Math.max(
    -halfW + 0.1,
    Math.min(halfW - 0.1, startX + (sunrayX - startX) * reach),
  );
  const dx = endX - startX;
  const dz = farZ - startZ;
  const full = Math.hypot(dx, dz);
  return {
    startX,
    startZ,
    dirX: dx / full,
    dirZ: dz / full,
    length: Math.min(full, maxLength - SUNRAY_MUZZLE_OFFSET),
  };
}

/**
 * The length of `sun`'s beam: the one his cast locked in when it went off (a Deathmatch court closing in
 * around it does not change it), or, with no cast on, the one a cast on `court` would get.
 */
export function sunrayLengthOf(sun: Readonly<FighterState>, court?: SunrayCourt): number {
  return sun.sunrayLength > 0 ? sun.sunrayLength : sunrayLengthForCourt(court);
}

/** `sun`'s beam steered to cross the target baseline at `laneX`, with nothing in its way */
export function sunrayLaneBeam(sun: Readonly<FighterState>, laneX: number, court: SunrayCourt): SunrayBeam {
  return sunrayBeam(sun.x, sun.z, sun.facingZ, laneX, null, court.halfWidth, court, sunrayLengthOf(sun, court));
}

/** Live Sunray beam for `sun`, clipped at a Bone Wall/Winion or anchored at Demzo's mouth */
export function fighterSunrayBeam(
  sun: Readonly<FighterState>,
  opponent?: Readonly<FighterState>,
  courtHalfWidth: number = ARENA_HALF_WIDTH,
  court?: SunrayCourt,
): SunrayBeam {
  // Only the Demzo gulping this beam anchors it (1v1: the enemy gulping at all)
  const anchor =
    opponent && opponent.demzoGulpingSunray && (opponent.demzoGulpSunSlot ?? sun.id) === sun.id
      ? { x: opponent.demzoMouthX, z: opponent.demzoMouthZ }
      : null;
  const beam = sunrayBeam(
    sun.x,
    sun.z,
    sun.facingZ,
    sun.sunrayX,
    anchor,
    courtHalfWidth,
    court,
    sunrayLengthOf(sun, court),
  );
  if (!anchor && (sun.sunrayWallId !== 0 || sun.sunrayWinionId !== 0)) {
    const stopDistance = sun.sunrayWinionId !== 0 ? sun.sunrayWinionDistance : sun.sunrayWallDistance;
    beam.length = Math.min(beam.length, stopDistance);
    beam.truncated = true;
  }
  return beam;
}

/**
 * Closest point on the Sunray beam centerline segment (`segX`, `segZ`) and distance from
 * `(x, z)` to the closest point on the beam capsule (0 when inside `SUNRAY_HALF_WIDTH`).
 */
export function closestPointOnSunray(
  beam: SunrayBeam,
  x: number,
  z: number,
): { segX: number; segZ: number; distance: number } {
  const px = x - beam.startX;
  const pz = z - beam.startZ;
  const along = Math.max(0, Math.min(beam.length, px * beam.dirX + pz * beam.dirZ));
  const segX = beam.startX + beam.dirX * along;
  const segZ = beam.startZ + beam.dirZ * along;
  const segDist = Math.hypot(x - segX, z - segZ);
  return {
    segX,
    segZ,
    distance: Math.max(0, segDist - SUNRAY_HALF_WIDTH),
  };
}

/**
 * Whether a warrior of body `radius` at (x, z) touches the drawn beam: the beam is a
 * capsule (its glow width, rounded at the tip), so anything the animation overlaps is hit.
 * When `beam.truncated` is true, nothing past the tip is hit.
 * `extra` widens it (the AI uses that as a safety margin).
 */
export function sunrayHitsBody(beam: SunrayBeam, x: number, z: number, radius: number, extra = 0): boolean {
  const px = x - beam.startX;
  const pz = z - beam.startZ;
  const proj = px * beam.dirX + pz * beam.dirZ;
  if (beam.truncated && proj > beam.length) return false;
  const along = Math.max(0, Math.min(beam.length, proj));
  const dist = Math.hypot(px - beam.dirX * along, pz - beam.dirZ * along);
  return dist <= SUNRAY_HALF_WIDTH + radius + extra;
}
