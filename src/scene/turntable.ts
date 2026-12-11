/**
 * Shared mutable turntable state for the Warrior Select hero showcase.
 * The UI writes drag deltas here; the scene reads it inside useFrame,
 * so spinning the 3D model never triggers React re-renders.
 */
export const turntable = {
  /** Which team's figurine receives the turntable yaw (-1 = none) */
  team: -1 as -1 | 0 | 1,
  /** Extra yaw (radians) applied to that team's figurine */
  yaw: 0,
  /** Angular velocity (rad/s) from flick gestures */
  velocity: 0,
  dragging: false,
};

/** Called by pointer-drag handlers with horizontal pixel deltas */
export function dragTurntable(deltaPx: number, dtSec: number): void {
  const deltaYaw = deltaPx * 0.012;
  turntable.yaw += deltaYaw;
  if (dtSec > 0) {
    turntable.velocity = deltaYaw / dtSec;
  }
}

/** Wraps an angle into (-PI, PI] so easing back to 0 takes the short way */
export function wrapAngle(a: number): number {
  const twoPi = Math.PI * 2;
  let r = a % twoPi;
  if (r > Math.PI) r -= twoPi;
  if (r <= -Math.PI) r += twoPi;
  return r;
}
