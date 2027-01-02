import type { MatchPhase, Team } from '../engine/types';

/**
 * The camera's turn about the court's vertical axis, shared with the lights (written by CameraRig
 * every frame, read in useFrame: no React re-renders). 0 = behind Blue's half (Team 0), PI = behind
 * Red's. Warrior Select always stands at 0; the menu and the match turn to the local team, and the
 * camera swings round the court between them instead of flipping.
 */
export const cameraView = {
  azimuth: 0,
};

/**
 * The azimuth a screen's camera turns to: Warrior Select always stands behind Blue's half (Blue on
 * the left, Red on the right, whoever plays which side); the menu and the match behind the local team.
 */
export function viewAzimuthFor(phase: MatchPhase, localTeam: Team): number {
  return phase === 'select' || localTeam === 0 ? 0 : Math.PI;
}

/** Turns (x, z) about the vertical axis by `azimuth` (PI mirrors both: Team 0's view becomes Team 1's) */
export function turnAboutCourt(x: number, z: number, azimuth: number): [number, number] {
  const c = Math.cos(azimuth);
  const s = Math.sin(azimuth);
  return [x * c + z * s, z * c - x * s];
}
