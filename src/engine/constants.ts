/**
 * Pure logical arena, team, and gameplay constants shared between the
 * simulation engine and 3D presentation layer.
 * Zero React, Three.js, or DOM imports allowed here.
 *
 * Coordinate convention on the (x, z) ground plane (y = 0):
 * - x runs left (-5) to right (+5)
 * - z runs Team 1 / Red (-8) to Team 0 / Blue (+8)
 */

export const ARENA_WIDTH = 10;
export const ARENA_LENGTH = 16;

export const ARENA_HALF_WIDTH = ARENA_WIDTH / 2; // 5
export const ARENA_HALF_LENGTH = ARENA_LENGTH / 2; // 8

export const CENTER_LINE_Z = 0;

/** Team 0 (+Z) baseline — Blue Team */
export const P1_BASELINE_Z = 6.2;

/** Team 1 (-Z) baseline — Red Team */
export const P2_BASELINE_Z = -6.2;

/** Horizontal movement bounds inside court walls */
export const PLAYER_MIN_X = -4.2;
export const PLAYER_MAX_X = 4.2;

/** Visual & scale reference dimensions (in world units / meters) */
export const CENTER_CIRCLE_RADIUS = 1.6;
export const SPAWN_PEDESTAL_RADIUS = 0.85;

/** Shared universal Standard Attack (Q) defaults */
export const STANDARD_ATTACK_DAMAGE = 15;
export const STANDARD_ATTACK_SPEED = 14;
export const STANDARD_ATTACK_RADIUS = 0.45;
export const STANDARD_ATTACK_COOLDOWN = 0.85;
export const THROW_STAGGER_LOCKOUT = 0.12;

export const DODGEBALL_RADIUS = STANDARD_ATTACK_RADIUS;
export const DODGEBALL_REST_Y = 0.45;

/** Fixed simulation & match rules */
export const SIMULATION_STEP_SEC = 1 / 60;
export const MAX_FRAME_DELTA_SEC = 0.1;
export const MATCH_DURATION_SEC = 120;
/** 3 -> 2 -> 1 -> FIGHT! (each beat = COUNTDOWN_SEC / 3) */
export const COUNTDOWN_SEC = 2.4;

/** Default fighter & projectile physical parameters */
export const FIGHTER_MAX_HP = 100;
export const FIGHTER_MOVE_SPEED = 8.5;
export const FIGHTER_RADIUS = 0.54;
export const FIGHTER_MAX_ULT_CHARGE = 100;

export const PROJECTILE_SPAWN_Y = 0.65;
export const CAT_LEAP_PEAK_HEIGHT = 3.2;

/** Feedback & animation durations (seconds) */
export const ULT_CHARGE_ON_THROW = 5;
export const ULT_CHARGE_ON_HIT = 22;
export const ULT_CHARGE_ON_DAMAGE_TAKEN = 12;

export const HIT_FLASH_DURATION_SEC = 0.22;
export const THROW_ANIM_DURATION_SEC = 0.24;
export const IMPACT_EFFECT_DURATION_SEC = 0.3;

/** Impact freeze durations (seconds) */
export const HITSTOP_HIT_SEC = 0.045;
export const HITSTOP_KO_SEC = 0.14;

export const ARENA_BOUNDS = {
  width: ARENA_WIDTH,
  length: ARENA_LENGTH,
  minX: -ARENA_HALF_WIDTH,
  maxX: ARENA_HALF_WIDTH,
  minZ: -ARENA_HALF_LENGTH,
  maxZ: ARENA_HALF_LENGTH,
  playerMinX: PLAYER_MIN_X,
  playerMaxX: PLAYER_MAX_X,
  p1BaselineZ: P1_BASELINE_Z,
  p2BaselineZ: P2_BASELINE_Z,
} as const;

export type TeamId = 'blue' | 'red';

export interface TeamPalette {
  readonly id: TeamId;
  readonly label: string;
  readonly shortLabel: string;
  readonly primary: string;
  readonly light: string;
  readonly dark: string;
  readonly glow: string;
  readonly zoneTint: string;
}

export const TEAM_COLORS: Readonly<Record<TeamId, TeamPalette>> = {
  blue: {
    id: 'blue',
    label: 'Blue Team',
    shortLabel: 'Blue',
    primary: '#2b7fff',
    light: '#6cb2ff',
    dark: '#17469e',
    glow: '#4da3ff',
    zoneTint: '#2458a6',
  },
  red: {
    id: 'red',
    label: 'Red Team',
    shortLabel: 'Red',
    primary: '#ef3b4f',
    light: '#ff7a88',
    dark: '#9e1929',
    glow: '#ff5768',
    zoneTint: '#9e2a3b',
  },
} as const;

export function getTeamPalette(team: 0 | 1): TeamPalette {
  return team === 0 ? TEAM_COLORS.blue : TEAM_COLORS.red;
}
