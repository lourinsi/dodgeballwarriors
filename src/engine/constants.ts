/**
 * Pure logical arena, team, and gameplay constants shared between the
 * simulation engine and 3D presentation layer.
 * Zero React, Three.js, or DOM imports allowed here.
 *
 * Coordinate convention on the (x, z) ground plane (y = 0):
 * - x runs left (-5) to right (+5)
 * - z runs Team 1 / Red (-8) to Team 0 / Blue (+8)
 *
 * Layout: arena -> teams -> match rules -> shared combat (attacks, slows, Winions).
 * Only rules every warrior shares live here. Each warrior's own numbers are in
 * src/engine/warriors/constants/<warrior>_skills.ts: Q, then W, then E, and every skill lists its
 * cooldown first, then its numbers (damage, duration, speed, size...).
 */

// =====================================================================================
// Arena
// =====================================================================================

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

// =====================================================================================
// Teams
// =====================================================================================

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

// =====================================================================================
// Match rules, timing & feedback
// =====================================================================================

/** Fixed simulation & match rules */
export const SIMULATION_STEP_SEC = 1 / 60;
export const MAX_FRAME_DELTA_SEC = 0.1;
export const MATCH_DURATION_SEC = 60;
/** 3 -> 2 -> 1 -> FIGHT! (each beat = COUNTDOWN_SEC / 3) */
export const COUNTDOWN_SEC = 2.4;

/** Every E (ultimate) starts a match on this cooldown */
export const START_ULT_COOLDOWN_SEC = 2.0;
/** First auto-attack (Q) lands this long after FIGHT! */
export const FIRST_ATTACK_DELAY_SEC = 0.45;
/** First auto-cast W (Standard mode) comes this long after FIGHT! */
export const SECONDARY_INITIAL_COOLDOWN_SEC = 2.0;

/** Taunts (both modes) */
export const TAUNT_COOLDOWN_SEC = 2.5;
export const TAUNT_DURATION_SEC = 1.3;

/** Classic: seconds a "can't use that right now" line stays over a fighter who pressed a gated skill */
export const SKILL_DENIED_HINT_SEC = 1.4;

/**
 * Pre-cast armed skills (Divine Aegis, Flick, Solar Wind, Soul Siphon, Quick Step): their key toggles
 * them armed / unarmed. After arming or unarming, that same key ignores further toggles for this long
 * (per slot), so a double tap doesn't flip it straight back. Firing on the trigger is never delayed.
 */
export const ARM_TOGGLE_COOLDOWN_SEC = 0.2;

/** Feedback & animation durations (seconds) */
export const HIT_FLASH_DURATION_SEC = 0.22;
export const THROW_ANIM_DURATION_SEC = 0.24;
export const IMPACT_EFFECT_DURATION_SEC = 0.3;

/** Impact freeze durations (seconds) */
export const HITSTOP_HIT_SEC = 0.045;
export const HITSTOP_KO_SEC = 0.14;

/**
 * Game rounding for HP / damage / heals: halves always round UP (7.5 -> 8, 2.5 -> 3), the
 * rest to the nearest whole number. The tiny epsilon absorbs float drift from summed frame
 * times (e.g. 10s of frames adding up to 9.99999...s).
 */
export function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5 + 1e-6);
}

// =====================================================================================
// Shared combat: fighters, the standard throw, classic mode
// =====================================================================================

/** Default fighter & projectile physical parameters */
export const FIGHTER_MAX_HP = 100;
/**
 * Every warrior's base movement speed (the same for the whole roster): how mobile a kit plays
 * comes from its skills (leaps, bursts, self-slows), not from a faster or slower body
 */
export const FIGHTER_MOVE_SPEED = 8.0;
export const FIGHTER_RADIUS = 0.54;

export const PROJECTILE_SPAWN_Y = 0.65;

/** Shared universal Standard Attack (Q) defaults */
export const STANDARD_ATTACK_COOLDOWN_SEC = 1.0;
export const STANDARD_ATTACK_DAMAGE = 15;
export const STANDARD_ATTACK_SPEED = 14;
export const STANDARD_ATTACK_RADIUS = 0.45;
/** Standard kit `doubleShot` option: spacing of the follow-up ball after each auto-throw */
export const DOUBLE_SHOT_DELAY_SEC = 0.2;

export const DODGEBALL_RADIUS = STANDARD_ATTACK_RADIUS;
export const DODGEBALL_REST_Y = 0.45;

/**
 * Classic mode (manual QWER) tuning. CLASSIC_ATTACK_COOLDOWN is only the fallback for a
 * plain Q / W throw of a warrior without its own (every current warrior sets its own).
 */
export const CLASSIC_ATTACK_COOLDOWN = STANDARD_ATTACK_COOLDOWN_SEC;
export const CLASSIC_THROW_LOCKOUT = 0.12;

// =====================================================================================
// Shared combat: slows & stuns (true stuns lock both movement and abilities)
// =====================================================================================

/**
 * The 'slowed' debuff (Fastboy's retired Homing Ball used it, archived in skillBank.ts):
 * an 85% slow
 */
export const SLOW_SPEED_MULT = 0.15;
/**
 * Hard slow cap: however many slows stack (debuffs, Iron Hide weight, Poop, self-cast
 * crawls), a fighter always keeps at least this share of their base move speed: 97% slow
 * at most.
 */
export const MIN_MOVE_SPEED_MULT = 0.03;
/**
 * Poop stacks: a permanent slow per stack (25% each), total capped at 75%. Still wired into
 * movement and the HUD, but no current skill applies it.
 */
export const POOP_SLOW_PER_STACK = 0.25;
export const POOP_MAX_STACKS = 4;
export const POOP_MAX_SLOW = 0.75;

// =====================================================================================
// Shared combat: Winions vs ultimate-class shots
// =====================================================================================

/**
 * Ultimate-class shots (Boar's raging mud boulder) and the Winion-tough ones (God's Knight's Sacred
 * Sword; Fastboy's retired Homing Ball was one, archived in skillBank.ts) are worth 2 hits on a Bone
 * Wall and fly straight on through the 1st guard they destroy (a Winion or a 2-hit Bone Wall), absorbed
 * by the 2nd. Each guard shrinks them and halves a non-immune shot's damage. Sun's Fused Orb is also
 * worth 2 hits on a Bone Wall (breaking through its 1st guard, shrunk and halved by a Bone Wall).
 * Hellfire columns use HELLFIRE_GUARD_ABSORB (3) and HELLFIRE_GUARD_SHRINK_MULT (ticking a 2-hit Bone
 * Wall twice while creeping very slowly against it), and both Hellfire and Sacred Sword are immune to
 * guard damage reduction, not to size reduction.
 */
export const ULT_WINION_ABSORB = 2;
/** ...and shrink to this share of their size (width, depth, height) for each guard they get through */
export const ULT_WINION_SHRINK_MULT = 0.5;
