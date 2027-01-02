/**
 * Fastboy tuning: Q Dash Ball · W Quick Step · E Speed of Sound.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 * Retired W skills (Homing Ball, Fartboy, Vibrate) and their numbers live in src/engine/skillBank.ts.
 */

/** Q Dash Ball (Speed of Sound swaps in SOS_Q_INTERVAL_SEC while it lasts) */
export const FASTBOY_DASH_BALL_COOLDOWN_SEC = 1.0;

/**
 * W Quick Step: pressing W arms it (W holds its cooldown while it waits; no time limit, no lockout).
 * The instant a dodgeable enemy attack reaches him, he blinks QUICK_STEP_DODGE_DIST sideways (left
 * or right, a coin flip) out of its way and fires a free Volt Ball angled at the enemy. Every enemy
 * skeleton on him goes to heaven as he blinks, and where he lands (never where he left) a lightning
 * shockwave rolls out and zaps every enemy skeleton it reaches, whoever it is after. The wave touches
 * nothing else: no warrior, ball, Bone Wall or allied skeleton.
 * Grounded/planted abilities (Mud Puddles, grounded Tangled Yarn Patches, planted Sacred Swords) and
 * unblockable attacks (God's Hand) never set it off and still hit, unless they land on the very tick
 * he blinks: nothing touches him then. Launching/landing ones (flying Sacred Sword, flying raging
 * Mud Throw, landing Tangled Yarn lob) do set it off. The cooldown starts the moment it goes off.
 */
export const QUICK_STEP_COOLDOWN_SEC = 4.5;
/** W Quick Step cooldown during Active Speed of Sound (and cap on entering Active SOS, plus 2v2 ally borrowed Quick Step CD) */
export const QUICK_STEP_SOS_COOLDOWN_SEC = 1;
/** How far sideways the blink takes him (the other way when a side wall is in the way) */
export const QUICK_STEP_DODGE_DIST = 2.0;
/** The landing shockwave: how far from his landing spot it reaches */
export const QUICK_STEP_SHOCKWAVE_RADIUS = 2.0;
/** ...and how long it takes to roll out there from 0, at one steady speed (2.0 in 0.30s: about 6.7 units/sec) */
export const QUICK_STEP_SHOCKWAVE_DURATION_SEC = 0.30;
/**
 * Armed, it goes off when an enemy ball will reach his body within this lead (any other attack
 * sets it off the moment it touches him)
 */
export const QUICK_STEP_AUTO_TRIGGER_LEAD_SEC = 0.12;
/** The free counter-shot it fires */
export const QUICK_STEP_SHOT_NAME = 'Volt Ball';
/** Volt Ball: its speed and damage (base outside Active SOS, scaled down during Active SOS) */
export const VOLT_BALL_SPEED = 24;
export const VOLT_BALL_DAMAGE = 5;
export const VOLT_BALL_SOS_DAMAGE = 2;

/** E Speed of Sound: the cooldown starts when the supersonic run ends (a charge that fizzles or is interrupted costs none) */
export const FASTBOY_SOS_COOLDOWN_SEC = 6.0;

/**
 * Hold E up to this long (it fires by itself at the cap): Speed of Sound lasts as many
 * seconds as E was held
 */
export const SOS_CHANNEL_MAX_SEC = 3.0;
/** Share of full movement speed kept while charging Speed of Sound */
export const SOS_CHANNEL_SPEED_MULT = 0.3;
/** Let go before this and nothing happens (no cooldown): a "hold at least 1 second" hint shows */
export const SOS_MIN_CHANNEL_SEC = 1.0;
/** How long that hint stays up */
export const SOS_TOO_SHORT_HINT_SEC = 1.6;
export const SOS_MOVE_MULT = 1.8;
/** Dash Balls during Speed of Sound: thrown this often, this fast, for this much (Ink still adds on top) */
export const SOS_Q_INTERVAL_SEC = 0.2;
export const SOS_Q_SPEED = 24;
export const SOS_Q_DAMAGE = 5;
/** After the supersonic run ends Fastboy cramps up: 70% slower (SOS_CRAMP_SLOW_MULT = 0.3, stacks with other slows) for this long */
export const SOS_CRAMP_SEC = 2;
export const SOS_CRAMP_SLOW_MULT = 0.3;
