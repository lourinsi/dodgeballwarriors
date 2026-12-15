/**
 * God's Knight tuning: Q Sacred Sword · W Divine Aegis · E God's Hand.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */

/** Q Sacred Sword */
export const GK_SWORD_COOLDOWN_SEC = 2.0;
/** Its first hit in flight deals this... */
export const GK_SWORD_HIT_DAMAGE = 10;
/** ...after that (and once planted) 5 damage, at most once per second of contact (5 dps) */
export const GK_SWORD_TICK_DAMAGE = 5;
export const GK_SWORD_TICK_SEC = 1.0;
export const GK_SWORD_SPEED = 10.5;
/** Hitbox radius; the drawn sword scales with it (the model is built for 0.52) */
export const GK_SWORD_RADIUS = 0.5;
/** Sword plants upright once |z| reaches this (just behind the target baseline)... */
export const GK_SWORD_STICK_Z = 6.5;
/** ...and stays planted this long */
export const GK_SWORD_GROUND_SEC = 1.5;

/** W Divine Aegis: the cooldown starts when the shield drops */
export const GK_AEGIS_COOLDOWN_SEC = 5.5;
/**
 * Active parry: the shield stays up until the first hit, then keeps parrying everything
 * for this long (from that first hit)...
 */
export const GK_PARRY_SEC = 2.0;
/**
 * ...or until it has blocked this many hits, whichever comes first (the opening hit counts;
 * every parried ball / Hellfire column, blocked Tentacle Slap or Sunray block is one hit)
 */
export const GK_PARRY_MAX_HITS = 3;
export const GK_DEFLECT_SPEED_MULT = 1.0;
/**
 * A parried ball is launched diagonally across the court, away from the side GK stands on
 * (dead center: away from where it struck the shield), and bounces off the side walls.
 * Angle from straight ahead = BASE + EDGE x (how far out GK stands) + OFFSET x (how far
 * off-center it struck).
 */
export const GK_PARRY_BASE_DEG = 22;
export const GK_PARRY_EDGE_DEG = 28;
export const GK_PARRY_OFFSET_DEG = 8;

/** E God's Hand: cooldown starts when the cast finishes (0.7s cast + 4.3s CD = 5.0s cycle) */
export const GODS_HAND_COOLDOWN_SEC = 4.3;
export const GODS_HAND_DAMAGE = 10;
/** On hit: the slowed debuff for this long (and it interrupts channels) */
export const GODS_HAND_STUN_SEC = 2.0;
/**
 * Timeline: GK raises both arms (RAISE, the fist charges in the sky and the rune builds on
 * the enemy baseline), then launches the hand (LAUNCH). The hand lands TELEGRAPH_SEC after
 * the cast starts; his Q / W wait a beat longer (CAST). He keeps moving at full speed.
 */
export const GODS_HAND_RAISE_SEC = 0.25;
export const GODS_HAND_LAUNCH_SEC = 0.2;
export const GODS_HAND_TELEGRAPH_SEC = GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC;
export const GODS_HAND_CAST_SEC = GODS_HAND_TELEGRAPH_SEC + 0.25;
/** How long the hand lingers (visual) after it lands */
export const GODS_HAND_LINGER_SEC = 0.6;
export const GODS_HAND_RADIUS = 1.15;
export const GODS_HAND_EDGE_X = 2.75;
/** Edge punch: fist lands at +-3.4 with a 2-unit-wide hitbox (target radius added on top) */
export const GODS_HAND_PUNCH_X = 3.4;
export const GODS_HAND_PUNCH_HALF_WIDTH = 1.0;
export const GODS_HAND_THROW_X = 3.6;
export const GODS_HAND_THROW_SEC = 0.4;
export const GODS_HAND_WALL_DAMAGE = 5;
