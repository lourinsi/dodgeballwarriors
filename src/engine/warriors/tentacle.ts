import { TENTACLE_WHIP_APEX_SEC } from '../constants';

/**
 * How far (0..1 of the way to the far baseline) Hentopius's slap tentacle has
 * reached `elapsed` seconds into a whip of `duration` seconds. The way out is the
 * exact time-mirror of the way back (same duration, same easing), so it winds out
 * as slowly as it slithers home. Shared by the sim and the scene.
 */
export function tentacleWhipReach(elapsed: number, duration: number): number {
  if (elapsed < TENTACLE_WHIP_APEX_SEC) {
    const q = 1 - Math.max(0, elapsed) / TENTACLE_WHIP_APEX_SEC;
    return 1 - q * q;
  }
  const back = Math.min(1, (elapsed - TENTACLE_WHIP_APEX_SEC) / Math.max(0.01, duration - TENTACLE_WHIP_APEX_SEC));
  return 1 - back * back;
}
