/**
 * Fastboy tuning: Q Dash Ball · W Homing Ball · E Speed of Sound.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */

/** Q Dash Ball (Speed of Sound swaps in SOS_Q_INTERVAL_SEC while it lasts) */
export const FASTBOY_DASH_BALL_COOLDOWN_SEC = 1.0;

/** W Homing Ball: slow before the midline, surges + homes for HOMING_WINDOW_SEC after, then slow again */
export const FASTBOY_HOMING_COOLDOWN_SEC = 5.0;
/** On hit: locks the target's abilities and slows them for this long */
export const HOMING_STUN_SEC = 2.0;
export const FASTBOY_HOMING_STUN_ENABLED = false;
export const HOMING_PRE_SPEED = 7;
export const HOMING_SPEED = 29;
export const HOMING_WINDOW_SEC = 0.5;
export const HOMING_MAX_STEER_SPEED = 12;
export const HOMING_STEER_ACCEL = 60;
export const HOMING_SLOW_SPEED = 7;
/**
 * A raging Boar holds the midline: a Homing Ball reaching it turns sideways and runs along
 * the line at this speed, chasing him, until it hits him or the side wall
 */
export const HOMING_SIDEWAYS_SPEED = 14;
/** A Homing Ball this close to the midline (before it surges) shows a "!" warning above it */
export const HOMING_ALERT_DIST = 2.5;

/** E Speed of Sound: the cooldown starts when the supersonic run ends (a charge that fizzles or is interrupted costs none) */
export const FASTBOY_SOS_COOLDOWN_SEC = 5.0;

/**
 * Hold E up to this long (it fires by itself at the cap): Speed of Sound lasts as many
 * seconds as E was held
 */
export const SOS_CHANNEL_MAX_SEC = 3.0;
/** Let go before this and nothing happens (no cooldown): a "hold at least 1 second" hint shows */
/** Share of full movement speed kept while charging Speed of Sound */
export const SOS_CHANNEL_SPEED_MULT = 0.3;
export const SOS_MIN_CHANNEL_SEC = 1.0;
/** How long that hint stays up */
export const SOS_TOO_SHORT_HINT_SEC = 1.6;
export const SOS_MOVE_MULT = 1.85;
/** Dash Balls during Speed of Sound: thrown this often, this fast, for this much (Ink still adds on top) */
export const SOS_Q_INTERVAL_SEC = 0.2;
export const SOS_Q_SPEED = 28;
export const SOS_Q_DAMAGE = 6;
/** After the supersonic run ends Fastboy cramps up: 50% slower (stacks with other slows) for this long */
export const SOS_CRAMP_SEC = 2;
export const SOS_CRAMP_SLOW_MULT = 0.3;
