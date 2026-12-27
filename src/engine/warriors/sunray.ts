import { ARENA_HALF_LENGTH, ARENA_HALF_WIDTH, P1_BASELINE_Z } from '../constants';
import type { CourtGeometry } from '../court';
import {
  SUNRAY_HALF_WIDTH,
  SUNRAY_LENGTH,
  SUNRAY_MUZZLE_OFFSET,
  SUNRAY_TICK_DAMAGE,
  SUNRAY_TICK_DAMAGE_INCREMENT,
} from './constants/sun_skills';
import type { FighterState } from '../types';

/**
 * One Sunray tick's damage on a target carrying `stacks` of its per-target ramp (the ticks it has
 * already taken from this cast): SUNRAY_TICK_DAMAGE on its first, +SUNRAY_TICK_DAMAGE_INCREMENT for
 * each before it. Every target (the enemy fighter, each Winion, each Bone Wall) counts its own; the
 * beam's own age never adds anything. No cap constant: a cast's own ticks (SUNRAY_DURATION_SEC /
 * SUNRAY_TICK_SEC) bound any target's stacks, as they bounded the old beam-wide count, and every
 * stack is cleared when the cast ends. Shared by the sim and the AI.
 */
export function sunrayTickDamage(stacks: number): number {
  return SUNRAY_TICK_DAMAGE + Math.max(0, stacks) * SUNRAY_TICK_DAMAGE_INCREMENT;
}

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
 * toward the far wall and is cut off at SUNRAY_LENGTH from Sun's center. While grabbed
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
  court?: Pick<CourtGeometry, 'halfWidth' | 'halfLength' | 'p1BaselineZ' | 'lengthScale'>,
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
  const maxBeamLen = court && court.lengthScale !== 1 ? SUNRAY_LENGTH * court.lengthScale : SUNRAY_LENGTH;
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
    length: Math.min(full, maxBeamLen - SUNRAY_MUZZLE_OFFSET),
  };
}

/** Live Sunray beam for `sun`, clipped at a Bone Wall/Winion or anchored at Demzo's mouth */
export function fighterSunrayBeam(
  sun: Readonly<FighterState>,
  opponent?: Readonly<FighterState>,
  courtHalfWidth: number = ARENA_HALF_WIDTH,
  court?: Pick<CourtGeometry, 'halfWidth' | 'halfLength' | 'p1BaselineZ' | 'lengthScale'>,
): SunrayBeam {
  // Only the Demzo gulping this beam anchors it (1v1: the enemy gulping at all)
  const anchor =
    opponent && opponent.demzoGulpingSunray && (opponent.demzoGulpSunSlot ?? sun.id) === sun.id
      ? { x: opponent.demzoMouthX, z: opponent.demzoMouthZ }
      : null;
  const beam = sunrayBeam(sun.x, sun.z, sun.facingZ, sun.sunrayX, anchor, courtHalfWidth, court);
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
