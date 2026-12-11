import {
  ARENA_HALF_LENGTH,
  ARENA_HALF_WIDTH,
  P1_BASELINE_Z,
  SUNRAY_HALF_WIDTH,
  SUNRAY_LENGTH,
  SUNRAY_MUZZLE_OFFSET,
} from '../constants';

/** The drawn Sunray: a straight beam from Sun's hands to a tip (shared by sim, AI and scene) */
export interface SunrayBeam {
  startX: number;
  startZ: number;
  /** Unit direction down the court */
  dirX: number;
  dirZ: number;
  /** Start-to-tip length */
  length: number;
}

/**
 * The beam is angled so it crosses the target baseline exactly at `sunrayX`, runs
 * toward the far wall and is cut off at SUNRAY_LENGTH from Sun's center. The scene
 * draws exactly this, and the engine hit-tests exactly this.
 */
export function sunrayBeam(sunX: number, sunZ: number, facingZ: number, sunrayX: number): SunrayBeam {
  const startX = sunX;
  const startZ = sunZ + facingZ * SUNRAY_MUZZLE_OFFSET;
  const targetZ = facingZ * Math.abs(P1_BASELINE_Z);
  const farZ = facingZ * ARENA_HALF_LENGTH;
  const reach = Math.abs(farZ - startZ) / Math.max(0.5, Math.abs(targetZ - startZ));
  const endX = Math.max(
    -ARENA_HALF_WIDTH + 0.1,
    Math.min(ARENA_HALF_WIDTH - 0.1, startX + (sunrayX - startX) * reach),
  );
  const dx = endX - startX;
  const dz = farZ - startZ;
  const full = Math.hypot(dx, dz);
  return {
    startX,
    startZ,
    dirX: dx / full,
    dirZ: dz / full,
    length: Math.min(full, SUNRAY_LENGTH - SUNRAY_MUZZLE_OFFSET),
  };
}

/**
 * Whether a warrior of body `radius` at (x, z) touches the drawn beam: the beam is a
 * capsule (its glow width, rounded at the tip), so anything the animation overlaps is hit.
 * `extra` widens it (the AI uses that as a safety margin).
 */
export function sunrayHitsBody(beam: SunrayBeam, x: number, z: number, radius: number, extra = 0): boolean {
  const px = x - beam.startX;
  const pz = z - beam.startZ;
  const along = Math.max(0, Math.min(beam.length, px * beam.dirX + pz * beam.dirZ));
  const dist = Math.hypot(px - beam.dirX * along, pz - beam.dirZ * along);
  return dist <= SUNRAY_HALF_WIDTH + radius + extra;
}
