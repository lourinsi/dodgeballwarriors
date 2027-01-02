/**
 * God's Knight tuning: Q Sacred Sword · W Divine Aegis · E God's Hand.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */

/** Q Sacred Sword */
export const GK_SWORD_COOLDOWN_SEC = 2.0;
/** Its first hit in flight deals this... */
export const GK_SWORD_HIT_DAMAGE = 10;
/** ...after that (and once planted) 3 damage, at most once per second of contact (3 dps) */
export const GK_SWORD_TICK_DAMAGE = 3;
export const GK_SWORD_TICK_SEC = 1.0;
export const GK_SWORD_SPEED = 12.0;
/**
 * Hitbox radius; the drawn sword scales with it (the model is built for 0.52). A Mr. Eyeball or Bone Wall it
 * hits shrinks it (ULT_WINION_SHRINK_MULT), and so does a Solar Wind, burning it up below SOLAR_WIND_BURN_SIZE
 */
export const GK_SWORD_RADIUS = 0.45;
/** Sword plants upright once |z| reaches this (just behind the target baseline)... */
export const GK_SWORD_STICK_Z = 6.5;
/**
 * ...and stays planted this long (2v2: under a Skelly Belly teammate's Requiem it pops his Skeletons
 * meanwhile, as his Bone Walls do, every REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC: skelly_belly_skills.ts)
 */
export const GK_SWORD_GROUND_SEC = 1.65;

/** W Divine Aegis: the cooldown starts when the shield drops */
export const GK_AEGIS_COOLDOWN_SEC = 5.0;
/**
 * The Aegis is a spatial shield held in front of God's Knight: its block zone is a box centered
 * GK_AEGIS_OFFSET_DISTANCE ahead of him (along his facing), GK_AEGIS_ZONE_HALF_WIDTH to each side
 * and GK_AEGIS_ZONE_HALF_DEPTH deep each way. Attacks resolve against this zone, not his body
 * (a halted Tentacle Slap sweeps from its front face: offset + half-depth decides if it reaches him)
 */
export const GK_AEGIS_OFFSET_DISTANCE = 0.3;
export const GK_AEGIS_ZONE_HALF_WIDTH = 0.54;
export const GK_AEGIS_ZONE_HALF_DEPTH = 0.3;
/**
 * Active parry: the shield stays up until the first hit, then keeps parrying everything
 * for this long (from that first hit)...
 */
export const GK_PARRY_SEC = 2.5;
/**
 * ...or until it has blocked this many hits, whichever comes first (the opening hit counts;
 * every parried ball / Hellfire column or blocked Tentacle Slap is one hit, while blocking a
 * Sunray or banishing Skelly Belly skeletons opens the parry window without counting as a hit)
 */
export const GK_PARRY_MAX_HITS = 3;
export const GK_DEFLECT_SPEED_MULT = 1.25;
/**
 * A parried ball is launched diagonally across the court, away from the side GK stands on
 * (dead center: away from where it struck the shield), and bounces off the side walls.
 * Angle from straight ahead = BASE + EDGE x (how far out GK stands) + OFFSET x (how far
 * off-center it struck).
 */
export const GK_PARRY_BASE_DEG = 22;
export const GK_PARRY_EDGE_DEG = 28;
export const GK_PARRY_OFFSET_DEG = 8;
/**
 * Visual only: on every parry God's Knight swings the Aegis toward where the parried attack
 * is sent, over this long (snap out, then back). Nothing in play reads it.
 */
export const GK_PARRY_SWING_SEC = 0.32;

/** E God's Hand: the cooldown starts on the cast, so this is also the whole cycle from one cast to the next */
export const GODS_HAND_COOLDOWN_SEC = 5.0;
export const GODS_HAND_DAMAGE = 10;
/** On hit: true stun locking both movement and abilities for this long (also interrupts channels) */
export const GODS_HAND_STUN_SEC = 1.5;
export const GODS_HAND_STUN_ENABLED = true;
/**
 * Timeline: on the cast the hand locks onto the closest living enemy's position and never follows him
 * from there. The fist charges in the sky and the rune builds on that spot (RAISE), then the fist
 * launches (LAUNCH) and lands TELEGRAPH_SEC after the cast: that long to step out from under it.
 * God's Knight moves at full speed and can freely cast Q / W throughout.
 * 2v2: a Skelly Belly teammate's Requiem in effect hurries the launch alone, REQUIEM_SKELETON_SPEED_MULT
 * times as fast (LAUNCH / that while it stays in effect: godsHandTiming.ts); RAISE, LINGER and the cooldown
 * never change.
 */
export const GODS_HAND_RAISE_SEC = 0.25;
export const GODS_HAND_LAUNCH_SEC = 0.25;
export const GODS_HAND_TELEGRAPH_SEC = GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC;
/** How long the landed fist stays (visual), however fast it fell */
export const GODS_HAND_LINGER_SEC = 0.6;
export const GODS_HAND_RADIUS = 1.25;
/** Locked onto an enemy this far out or more, it is a punch at that edge instead of the center slam */
export const GODS_HAND_EDGE_X = 2.75;
/** Edge punch: fist lands at +-3.4 with a 2-unit-wide hitbox (target radius added on top) */
export const GODS_HAND_PUNCH_X = 3.4;
export const GODS_HAND_PUNCH_HALF_WIDTH = 1.0;
export const GODS_HAND_THROW_X = 3.6;
export const GODS_HAND_THROW_SEC = 0.4;
export const GODS_HAND_WALL_DAMAGE = 5;
