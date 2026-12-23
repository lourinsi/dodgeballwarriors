/**
 * Hentopius tuning: passive Permanent Ink · Q Ink · W Flick · E Tentacle Slap.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */

/** Passive: Ink stacks are permanent (never expire, never used up) and cap here; +1 dmg per stack on every hit */
export const INK_MAX_STACKS = 10;
/**
 * ...and each stack also slows the inked fighter's movement by 10%, permanently (a raging Boar
 * shrugs it off while raging, like every slow), capped at INK_MAX_SLOW in total
 */
export const INK_SLOW_PER_STACK = 0.1;
export const INK_MAX_SLOW = 0.5;

/** Q Ink: a burst of INK_BURST_COUNT globs every INK_SPIT_COOLDOWN_SEC */
export const INK_SPIT_COOLDOWN_SEC = 2.0;
export const INK_BURST_COUNT = 3 ;
export const INK_BURST_DELAY_SEC = 0.25;
/** Each glob deals this + 1 per Ink stack the target already has, then adds a stack (1 -> 11) */
export const INK_BASE_DAMAGE = 1;
export const INK_GLOB_SPEED = 15.5;
/**
 * Each glob is a wide U-shaped splash: a box hitbox INK_GLOB_HALF_WIDTH to each side (a
 * standard ball is 0.45) and INK_GLOB_RADIUS deep (front to back, each way)
 */
export const INK_GLOB_HALF_WIDTH = 0.9;
export const INK_GLOB_RADIUS = 0.45;

/**
 * W Flick is a toggle: once armed it stays ready until the first enemy attack touches
 * Hentopius, which it flicks away (pressing W again disarms it). The cooldown starts on
 * the flick.
 */
export const TENTACLE_DEFLECT_COOLDOWN_SEC = 5.0;
/** A flicked projectile flies 1.25x faster... */
export const TENTACLE_DEFLECT_SPEED_MULT = 1.5;
/** ...and 1.5x larger than it came in */
export const FLICK_SIZE_MULT = 1.0;
/**
 * The ball is batted straight at where the opponent stands at that moment (aimed once, not
 * homing). A flicked ball (or a Divine Aegis parry) ricochets off the side walls this many
 * times.
 */
export const FLICK_MAX_BOUNCES = 4;
/** Length of the flick snap animation */
export const FLICK_ANIM_SEC = 0.34;
/** Reach around Hentopius within which Flick sends the nearest enemy skeleton to heaven */
export const FLICK_SKELETON_REACH = 1.25;

/**
 * E Tentacle Slap: the tentacle thrusts straight down his lane (it follows him until it
 * lands) to the far end, then sweeps a fixed length toward where the enemy stands at that
 * moment (picked once: no homing), then slithers home. No slow, no interrupt.
 * The cooldown starts when the tentacle finishes (2.15s whip + 4.85s CD = 7.0s cycle).
 */
export const TENTACLE_SLAP_COOLDOWN_SEC = 4.5;
/** Thrust contact damage */
export const TENTACLE_SLAP_DAMAGE = 10;
/** The sweep is a second attack: it hits for this even when the thrust already landed */
export const TENTACLE_SWEEP_DAMAGE = 5;
/** Thrust out to the far end (a slow, readable wind-out) */
export const TENTACLE_WHIP_APEX_SEC = 0.85;
/** Sideways sweep along the far end, from the landing lane toward the enemy */
export const TENTACLE_SWEEP_SEC = 0.45;
/** Slither home after the sweep */
export const TENTACLE_RETRACT_SEC = 0.85;
/** Whole slap, wind-out to home */
export const TENTACLE_WHIP_SEC = TENTACLE_WHIP_APEX_SEC + TENTACLE_SWEEP_SEC + TENTACLE_RETRACT_SEC;
/** The sweep always slides this far from the landing lane (stopping at the court edge) */
export const TENTACLE_SWEEP_LENGTH = 3.0;
/** Lane half-width of the thrust (target radius is added on top) */
export const TENTACLE_SLAP_HALF_WIDTH = 0.85;
/** Half-thickness of the sweeping tentacle body (target radius is added on top) */
export const TENTACLE_SWEEP_HALF_WIDTH = 0.45;
/**
 * Winions vs the thrust, like Hellfire: the 1st one in the lane dies and the thrust goes on at
 * half damage (halves round up); the 2nd one dies and stops it there (no sweep). Winions only
 * block the initial thrust: once it sweeps, they cannot block or weaken it
 */
export const TENTACLE_WINION_ABSORB = 2;
export const TENTACLE_WINION_DAMAGE_MULT = 0.5;
/** Hentopius is stunned and slowed this long when his Tentacle Slap is parried or stopped by a sturdy Bone Wall */
export const TENTACLE_BLOCKED_STUN_SEC = 0.0;
export const TENTACLE_BLOCKED_STUN_ENABLED = false;
