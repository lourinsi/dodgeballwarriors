import { TENTACLE_WHIP_APEX_SEC } from '../constants';

/**
 * How far (0..1 of the way to the far baseline) Hentopius's slap tentacle has
 * reached `elapsed` seconds into a whip of `duration` seconds. The way out is the
 * exact time-mirror of the way back (same duration, same easing), so it winds out
 * as slowly as it slithers home. Shared by the sim and the scene.
 */
export function tentacleWhipReach(elapsed: number, duration: number, blockedAt = -1): number {
  // Stopped short by a Winion: the whip duration was cut so the time left mirrors
  // the way out from the block point, i.e. it slithers home from where it stopped
  if (blockedAt >= 0 && elapsed >= blockedAt) return tentacleExtendReach(Math.max(0, duration - elapsed));
  if (elapsed < TENTACLE_WHIP_APEX_SEC) return tentacleExtendReach(elapsed);
  const back = Math.min(1, (elapsed - TENTACLE_WHIP_APEX_SEC) / Math.max(0.01, duration - TENTACLE_WHIP_APEX_SEC));
  return 1 - back * back;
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

/** Court z where the slap tentacle starts (at Hentopius) and where full reach lands */
export function tentacleWhipStartZ(henZ: number, facingZ: number): number {
  return henZ + facingZ * 0.38;
}
export function tentacleWhipEndZ(targetZ: number, facingZ: number): number {
  return targetZ + facingZ * 0.35;
}
