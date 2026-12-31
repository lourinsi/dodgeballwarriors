/**
 * Hentopius tuning: passive Permanent Ink · Q Ink · W Flick · E Tentacle Slap.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */

/** Passive: Ink stacks are permanent (never expire, never used up) and cap here; +1 dmg per stack on every hit */
export const INK_MAX_STACKS = 10;
/**
 * ...and each stack also slows the inked fighter's movement by 18% (INK_SLOW_PER_STACK), permanently
 * (Boar's Rage lifts the slow, not the damage, of the stacks he pressed it with, until he is home), capped at INK_MAX_SLOW in total
 */
export const INK_SLOW_PER_STACK = 0.18;
export const INK_MAX_SLOW = 0.5;

/** Q Ink: a burst of INK_BURST_COUNT globs every INK_SPIT_COOLDOWN_SEC */
export const INK_SPIT_COOLDOWN_SEC = 3.0;
export const INK_BURST_COUNT = 3 ;
export const INK_BURST_DELAY_SEC = 0.35;
/** Each glob deals this + 1 per Ink stack the target already has, then adds a stack (5 -> 15) */
export const INK_BASE_DAMAGE = 5;
export const INK_GLOB_SPEED = 15.5;
/**
 * Each glob is a wide U-shaped splash: a box hitbox INK_GLOB_HALF_WIDTH to each side (a
 * standard ball is 0.45) and INK_GLOB_RADIUS deep (front to back, each way)
 */
export const INK_GLOB_HALF_WIDTH = 0.85;
export const INK_GLOB_RADIUS = 0.45;

/**
 * W Flick: armed like a Divine Aegis / Solar Wind. W arms it (no time limit, the cooldown is held);
 * the first reflectable attack about to reach the C triggers a quick 0.25s C-curve tentacle sweep in
 * front of Hentopius (along his facing). Its hitbox is live for FLICK_ACTIVE_SEC only: every
 * reflectable enemy attack that enters the C in that window is flicked back (each one once). The
 * cooldown starts when the C is cast.
 */
export const TENTACLE_DEFLECT_COOLDOWN_SEC = 4.25;
/** A flicked projectile flies this much faster... */
export const TENTACLE_DEFLECT_SPEED_MULT = 1.35;
/** ...and this much larger than it came in */
export const FLICK_SIZE_MULT = 1.0;
/** How long the C-curve hitbox is live (reflects everything entering it) */
export const FLICK_ACTIVE_SEC = 0.22;
/** Then a purely cosmetic ink smear fades along the swept arc (no hitbox, no reflection) */
export const FLICK_INK_SMEAR_SEC = 0.4;
/** Forward distance from Hentopius to the apex (middle) of the C-curve */
export const FLICK_OFFSET_DISTANCE = 0.95;
/**
 * Radius of curvature of the C. Its pivot sits this far behind the apex, so when it equals
 * FLICK_OFFSET_DISTANCE the C is a ring arc centered on Hentopius
 */
export const FLICK_CURVE_RADIUS = 0.7;
/** Half the angular span of the C, each side of facing */
export const FLICK_CURVE_HALF_ANGLE_DEG = 70;
/** Half-thickness of the C band (the attack's own radius is added on top) */
export const FLICK_CURVE_HALF_THICKNESS = 0.28;
/**
 * Contacts within this angle of the C's middle count as its center segment (else left / right).
 * The segment only shapes the contact flash; it does not steer the return.
 */
export const FLICK_CENTER_HALF_ANGLE_DEG = 20;
/**
 * A flicked attack goes back to sender: it flies on a straight, angled line from where it was
 * flicked toward the enemy who threw it (where they stand at that moment, no homing). The line is
 * clamped to at most this angle off Hentopius's facing.
 */
export const FLICK_RETURN_MAX_ANGLE_DEG = 55;
/**
 * Flicked projectiles fly straight along their new line: no side-wall ricochets (they leave
 * the court or hit something). A Divine Aegis parry still ricochets this many times.
 */
export const FLICK_MAX_BOUNCES = 4;
/** An armed Flick casts its C when an attack will reach the C within this lead (its trigger) */
export const FLICK_AUTO_TRIGGER_LEAD_SEC = 0.12;
/** Reach around the C's apex within which casting Flick sends the nearest enemy skeleton to heaven */
export const FLICK_SKELETON_REACH = 1.25;

/**
 * E Tentacle Slap: the tentacle thrusts straight down his lane (it follows him until it
 * lands) to the far end, then sweeps a fixed length toward where the enemy stands at that
 * moment (picked once: no homing), then slithers home. No slow, no interrupt.
 * The cooldown starts when the tentacle finishes (2.15s whip + 4.5s CD = 6.65s cycle).
 */
export const TENTACLE_SLAP_COOLDOWN_SEC = 5.0;
/** Thrust contact damage */
export const TENTACLE_SLAP_DAMAGE = 12;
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
export const TENTACLE_SWEEP_LENGTH = 2.75;
/** Lane half-width of the thrust (target radius is added on top) */
export const TENTACLE_SLAP_HALF_WIDTH = 0.85;
/** Half-thickness of the sweeping tentacle body (target radius is added on top) */
export const TENTACLE_SWEEP_HALF_WIDTH = 0.45;
/**
 * Winions vs the thrust: the 1st one in the lane dies and the thrust goes on (nudged aside);
 * the 2nd one dies and blocks it like any other stop (knocked back, then it sweeps). Tentacle Slap ignores Winion damage and
 * size reduction (combatHooks WINION mitigation immunity): it always lands at full damage and
 * full size. Once it sweeps, Winions cannot block it at all
 */
export const TENTACLE_WINION_ABSORB = 2;
/** Winion mitigation a thrust would take; Tentacle Slap is immune to it (kept for the immunity check) */
export const TENTACLE_WINION_DAMAGE_MULT = 0.5;
/**
 * Optional blocked-slap stun duration when stopped by a surviving Bone Wall (currently disabled:
 * TENTACLE_BLOCKED_STUN_ENABLED = false). Stop-and-sweep still halts at contact, knocks back
 * TENTACLE_BLOCK_KNOCKBACK, and sweeps from there at full damage.
 */
export const TENTACLE_BLOCKED_STUN_SEC = 0.0;
/**
 * Every block (Divine Aegis, Flick, the Winion that stops it, a Bone Wall) knocks the halted
 * tentacle back this far (world units along its lane) before it sweeps, so the sweep plays out
 * short of whatever stood behind the block and never reaches the defender
 */
export const TENTACLE_BLOCK_KNOCKBACK = 1.0;
/** Cosmetic: the drawn tentacle recoils from the contact point to its knocked-back reach over this long */
export const TENTACLE_BLOCK_RECOIL_SEC = 0.1;
export const TENTACLE_BLOCKED_STUN_ENABLED = false;
