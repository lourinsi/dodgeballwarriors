import { PLAYER_MAX_X } from '../constants';
import {
  TENTACLE_RETRACT_SEC,
  TENTACLE_SWEEP_LENGTH,
  TENTACLE_SWEEP_SEC,
  TENTACLE_WHIP_APEX_SEC,
} from './constants/hentopius_skills';

/**
 * Hentopius's Tentacle Slap (E), shared by the sim and the scene:
 *   0 .. APEX              thrust: the tip winds out down the locked lane to the far end
 *   APEX .. APEX + SWEEP   sweep: fully extended, the tip slides a fixed length along the far
 *                          end, toward where the enemy stood when it got there (no homing)
 *   then                   retract: it slithers home (as slowly as it wound out)
 * A blocked thrust (Divine Aegis, Flick, the stopping Winion, a Bone Wall) halts at the contact,
 * is knocked back TENTACLE_BLOCK_KNOCKBACK and sweeps from there right away (stop-and-sweep). A
 * thrust hard-cancelled by God's Hand skips (or cuts) the sweep and retracts from there.
 */

/**
 * How far (0..1 of the way to the far end) the tentacle reaches `elapsed` seconds into the slap.
 *
 * Stop-and-sweep: a thrust halted early by a spatial defense (Divine Aegis / Flick) holds at
 * `maxReach` (the contact offset) and starts its sweep at `sweepStartAt` instead of the apex.
 * The defaults (`sweepStartAt = APEX`, `maxReach = 1`) are the unhalted slap.
 */
export function tentacleWhipReach(
  elapsed: number,
  duration: number,
  blockedAt = -1,
  sweepStartAt: number = TENTACLE_WHIP_APEX_SEC,
  maxReach = 1,
): number {
  // Stopped short: the whip duration was cut so the time left mirrors the way out from
  // the block point, i.e. it slithers home from where it stopped
  if (blockedAt >= 0 && elapsed >= blockedAt) return tentacleExtendReach(Math.max(0, duration - elapsed));
  if (elapsed < sweepStartAt) return Math.min(maxReach, tentacleExtendReach(elapsed));
  const sweepEnd = sweepStartAt + TENTACLE_SWEEP_SEC;
  if (elapsed < sweepEnd) return maxReach;
  const back = Math.min(1, (elapsed - sweepEnd) / Math.max(0.01, duration - sweepEnd));
  return maxReach * (1 - back * back);
}

/** Seconds to slither home from `reach` after the sweep (mirrors the way out; full reach = TENTACLE_RETRACT_SEC) */
export function tentacleRetractTime(reach: number): number {
  return (TENTACLE_RETRACT_SEC * tentacleExtendTime(reach)) / TENTACLE_WHIP_APEX_SEC;
}

/** Reach (0..1) after `t` seconds of the way out (ease-out, full at the apex) */
export function tentacleExtendReach(t: number): number {
  const q = 1 - Math.min(1, Math.max(0, t) / TENTACLE_WHIP_APEX_SEC);
  return 1 - q * q;
}

/** Inverse of tentacleExtendReach: seconds of the way out needed to reach `reach` */
export function tentacleExtendTime(reach: number): number {
  return TENTACLE_WHIP_APEX_SEC * (1 - Math.sqrt(1 - Math.min(1, Math.max(0, reach))));
}

/** Sweep progress (0..1, eased in and out) `elapsed` seconds into the slap (sweep begins at `sweepStartAt`) */
export function tentacleSweepProgress(elapsed: number, sweepStartAt: number = TENTACLE_WHIP_APEX_SEC): number {
  const p = Math.min(1, Math.max(0, (elapsed - sweepStartAt) / TENTACLE_SWEEP_SEC));
  return p * p * (3 - 2 * p);
}

/**
 * Sweep direction, picked once as the tip reaches the far end: toward the enemy's x right
 * then (an enemy right on the lane: toward the side with more room)
 */
export function tentacleSweepDir(laneX: number, targetX: number): number {
  if (Math.abs(targetX - laneX) > 1e-3) return targetX > laneX ? 1 : -1;
  return laneX > 0 ? -1 : 1;
}

/** Tip x during the sweep: a fixed TENTACLE_SWEEP_LENGTH from the lane, stopping at the court edge */
export function tentacleSweepTipX(
  laneX: number,
  sweepDir: number,
  progress: number,
  /** The court's lane edge (PLAYER_MAX_X on the 1v1 court; wider in a 2v2) */
  playerMaxX: number = PLAYER_MAX_X,
): number {
  const tip = laneX + sweepDir * TENTACLE_SWEEP_LENGTH * progress;
  return Math.max(-playerMaxX, Math.min(playerMaxX, tip));
}

/** Court z where the slap tentacle starts (at Hentopius) and where full reach lands */
export function tentacleWhipStartZ(henZ: number, facingZ: number): number {
  return henZ + facingZ * 0.38;
}
export function tentacleWhipEndZ(targetZ: number, facingZ: number): number {
  return targetZ + facingZ * 0.35;
}
