/**
 * Sun tuning: Q Solar Orb · W Solar Wind · E Sunray.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */

import { STANDARD_ATTACK_RADIUS } from '../../constants';

/** Q Solar Orb */
export const SUN_ORB_COOLDOWN_SEC = 1.0;
/** Orbiting counter-orbs (from Sunray Q cooldowns or Solar Wind projectile burns): max stored around Sun */
export const SUN_COUNTER_ORB_MAX = 4;
/** Internal cooldown (s) between counter-orb launches so multi-tick hits cannot dump all orbs at once */
export const SUN_COUNTER_ORB_ICD_SEC = 0.3;
/** Maximum catch-up spin duration (s) along the orbit ring to reach the release shoulder before tangent launch */
export const SUN_COUNTER_ORB_PEEL_SEC = 0.15;
/** Minimum catch-up spin duration (s) so even an orb already at the release shoulder flashes cleanly before firing */
export const SUN_COUNTER_ORB_WHIP_MIN_SEC = 0.03;
/** Catch-up whip angular speed (rad/s) along the orbit ring toward the release shoulder */
export const SUN_COUNTER_ORB_WHIP_SPEED = 26.0;
/**
 * Orbit spin direction (top-down from +Y): +1 = clockwise (9 o'clock left shoulder relative to forwardDir),
 * -1 = counter-clockwise (3 o'clock right shoulder relative to forwardDir).
 */
export const SUN_COUNTER_ORB_SPIN_DIR: 1 | -1 = 1;
/** Size/radius multiplier of the Sunray ('sunray_q') and Burnt ('solar_wind_w') counter-orbs vs regular Solar Orb */
export const SUN_COUNTER_ORB_SIZE_MULT = 0.8;
/** Collision & visual radius of the Sunray and Burnt counter-orbs (a Fused Orb's: SUN_FUSED_ORB_RADIUS) */
export const SUN_COUNTER_ORB_RADIUS = STANDARD_ATTACK_RADIUS * SUN_COUNTER_ORB_SIZE_MULT;
/** Direct-hit damage for Sunray-charged ('sunray_q') orbiting counter-orbs (clean burst, no shatter) */
export const SUN_SUNRAY_ORB_DAMAGE = 12;
/** Direct-hit impact damage for Solar Wind Burnt Solar Orbs ('solar_wind_w'), which also shatter on impact */
export const SUN_BURNT_ORB_DAMAGE = 8;
/** Number of physical shrapnel chunks spawned when a Burnt Solar Orb shatters on impact */
export const SUN_BURNT_SHRAPNEL_COUNT = 3;
/** Angular spread (degrees) between adjacent Burnt Solar Orb shrapnel chunks (-24°, 0°, +24°) */
export const SUN_BURNT_SHRAPNEL_SPREAD_DEG = 12;
/** Flat damage dealt by each Burnt Solar Orb shrapnel chunk on hit */
export const SUN_BURNT_SHRAPNEL_DAMAGE = 2;
/** Small collision & visual radius (u) of each Burnt Solar Orb shrapnel chunk */
export const SUN_BURNT_SHRAPNEL_RADIUS = 0.18;
/** Travel speed (u/s) of each Burnt Solar Orb shrapnel chunk */
export const SUN_BURNT_SHRAPNEL_SPEED = 6.0;
/** Max travel distance (u) of each Burnt Solar Orb shrapnel chunk before crumbling cleanly in mid-air */
export const SUN_BURNT_SHRAPNEL_RANGE = 2.8;
/**
 * Direct-hit impact damage for Fused Orbs ('fused'): a Sunray and a Burnt orb on the ring together fuse into
 * one at once, however many are in orbit. It shatters on impact like a Burnt Solar Orb.
 */
export const SUN_FUSED_ORB_DAMAGE = 15;
/** Size/radius multiplier of a Fused Orb vs regular Solar Orb: bigger than the two orbs it is made of */
export const SUN_FUSED_ORB_SIZE_MULT = 1.0;
/** Collision & visual radius of a Fused Orb */
export const SUN_FUSED_ORB_RADIUS = STANDARD_ATTACK_RADIUS * SUN_FUSED_ORB_SIZE_MULT;
/** Number of physical shrapnel chunks spawned when a Fused Orb shatters on impact */
export const SUN_FUSED_SHRAPNEL_COUNT = 5;
/** Angular spread (degrees) between adjacent Fused Orb shrapnel chunks (-36°, -18°, 0°, +18°, +36°) */
export const SUN_FUSED_SHRAPNEL_SPREAD_DEG = 15;
/** Flat damage dealt by each Fused Orb shrapnel chunk on hit (size, speed and range are the Burnt Solar Orb's) */
export const SUN_FUSED_SHRAPNEL_DAMAGE = 3;
/** Flight speed multiplier of a launched counter-orb over base Solar Orb speed */
export const SUN_COUNTER_ORB_SPEED_MULT = 1.35;
/**
 * Fixed curveball arc window (s): after launching straight off the shoulder tangent, velocity smoothly
 * bends inward toward the enemy position captured at launch across the first ~0.35s (or first half of
 * court travel), capped at +-SUN_COUNTER_ORB_MAX_CURVE_DEG, then locks straight for the closing stretch.
 */
export const SUN_COUNTER_ORB_CURVE_DURATION_SEC = 0.35;
/** Maximum total lateral bend (degrees off straight ahead) of a launched counter-orb's fixed curveball arc */
export const SUN_COUNTER_ORB_MAX_CURVE_DEG = 28;
export const SUN_COUNTER_ORB_MAX_CURVE_RAD = (SUN_COUNTER_ORB_MAX_CURVE_DEG * Math.PI) / 180;
/** World-space orbit ring radius around Sun for stored counter-orbs (tight enough for 0.8x Deathmatch) */
export const SUN_COUNTER_ORB_RING_RADIUS = 1.05;
/** Angular orbit speed (rad/s) for orbiting counter-orbs */
export const SUN_COUNTER_ORB_ORBIT_SPEED = 2.6;

/**
 * W Solar Wind: armed like the Divine Aegis. The first enemy ball to enter the field sets it
 * off for SOLAR_WIND_DURATION_SEC; the cooldown starts when the wind dies down.
 */
export const SOLAR_WIND_COOLDOWN_SEC = 4.0;
export const SOLAR_WIND_DURATION_SEC = 3.0;
/** Field radius around Sun's center */
export const SOLAR_WIND_RADIUS = 3.0;
/** Enemy balls inside the field fly at this share of their speed (85% slower) */
export const SOLAR_WIND_SPEED_MULT = 0.15;
/**
 * ...and curve outward toward the sideline at this rate, up to SOLAR_WIND_MAX_TURN_DEG off
 * their line. A ball thrown dead-on still lands on a Sun who stands still (it just takes
 * ~0.7s to get there); one even 0.4 off-center curves past him.
 */
export const SOLAR_WIND_TURN_DEG_PER_SEC = 30;
export const SOLAR_WIND_MAX_TURN_DEG = 60;
/**
 * A Tentacle Slap thrust whose tip is inside the field is skewed outward: its landing lane
 * slides toward the sideline at this speed (the tentacle slants away from Sun). Like a ball,
 * a dead-on slap can still land on a Sun who stands still.
 */
export const SOLAR_WIND_SLAP_SKEW_SPEED = 4.5;
/**
 * Everything caught in the blowing wind (balls, Hellfire columns, a Tentacle Slap) shrinks
 * every SOLAR_WIND_SHRINK_SEC it spends inside: hitbox and model x SOLAR_WIND_SHRINK_MULT per
 * step. It stays that small afterwards.
 */
export const SOLAR_WIND_SHRINK_SEC = 0.25;
export const SOLAR_WIND_SHRINK_MULT = 0.85;
/**
 * Burn threshold: a shrink that leaves something thinner than this (its smallest hitbox
 * half-size, in court units) burns it up on the spot and it is gone. A Winion eyeball
 * burns on its very first shrink; a standard ball after 3 (0.75s in the wind).
 */
export const SOLAR_WIND_BURN_SIZE = 0.25;

/** E Sunray: a steerable beam; cooldown starts when Sunray ends (2.5s channel + 5.0s CD = 7.5s cycle) */
export const SUNRAY_COOLDOWN_SEC = 5.0;
export const SUNRAY_DURATION_SEC = 3.0;
/** Earliest time (s) after casting Sunray that pressing E again can cancel it */
export const SUNRAY_CANCEL_DELAY_SEC = 0.5;
/** Cosmetic: how long the beam takes to shrink back into Sun's mouth when Sunray ends */
export const SUNRAY_END_ANIM_SEC = 0.28;
/** Cosmetic: how long Sun's overhead label ("THE SUN SETS" etc.) stays up after Sunray ends */
export const SUNRAY_END_CAPTION_SEC = 1.5;
export const SUNRAY_TICK_SEC = 0.25;
/**
 * Per-target ramp (sunrayTickDamage): base damage on the first SUNRAY_TICK_RAMP_STEP ticks that
 * land on a target, then +SUNRAY_TICK_DAMAGE_INCREMENT every SUNRAY_TICK_RAMP_STEP landed ticks
 * on that same target (3, 3, 4, 4, 5, 5... with base 3, increment 1, step 2; each enemy fighter,
 * each Mr. Eyeball, each Bone Wall tracks its own stack). Ticks into empty court pause progression;
 * every stack clears when the cast ends (or is cancelled or cut), when its target dies, breaks or
 * expires, and on a KO.
 */
export const SUNRAY_TICK_DAMAGE = 3;
export const SUNRAY_TICK_DAMAGE_INCREMENT = 1;
export const SUNRAY_TICK_RAMP_STEP = 2;
export const SUNRAY_STEER_SPEED = 5.5;
/** Beam half-width: matches the drawn glow (opponent radius is added on top) */
export const SUNRAY_HALF_WIDTH = 0.65;
/** How far in front of Sun's center the beam starts (his hands) */
export const SUNRAY_MUZZLE_OFFSET = 0.42;
/**
 * Beam length from Sun's center to the drawn tip, on the 1v1 court. The hitbox is the drawn
 * beam (a rounded capsule), so damage matches the animation. Read it through getSunrayLength
 * (deathmatch.ts), which fits it to the match's court: the wider 2v2 court and the smaller
 * Deathmatch one.
 */
export const BASE_SUNRAY_LENGTH = 12.0;
/**
 * How much of the court's change in size the beam follows (0 = none, 1 = all of it): the court's
 * diagonal over the 1v1 court's, so at 0.5 a court 20% smaller trims the beam 10%.
 */
export const SUNRAY_COURT_SCALE_FACTOR = 0.5;
/**
 * A blocked Sunray (Divine Aegis, Flick, Winion) is knocked just off the blocker - its lane
 * slides away until the beam clears their body by SUNRAY_BLOCK_CLEARANCE - in a quick
 * SUNRAY_BLOCK_SLIDE_SEC slide (no damage while it slides). It cannot be steered for
 * SUNRAY_PUSH_LOCK_SEC from the block.
 */
export const SUNRAY_PUSH_LOCK_SEC = 0.35;
export const SUNRAY_BLOCK_SLIDE_SEC = 0.14;
export const SUNRAY_BLOCK_CLEARANCE = 1.0;
