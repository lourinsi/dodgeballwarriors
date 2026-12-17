/**
 * Cat tuning: Q Double Paw · E Cat Leap (no W).
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */

/** Q Yarn Ball (auto-throw cycle; each cycle is a 2-ball Double Paw volley) */
export const CAT_YARN_COOLDOWN_SEC = 1.0;
/** Double Paw follow-up spacing */
export const DOUBLE_PAW_DELAY_SEC = 0.2;
/** Classic mode: Cat has no W skill, so Q and W are both plain yarn throws */
export const CAT_CLASSIC_Q_COOLDOWN_SEC = 1.0;
export const CAT_CLASSIC_W_COOLDOWN_SEC = 1.0;

/** E Cat Leap: refreshes the Q and W throw cooldowns on take-off; cooldown starts on landing (1.0s leap + 2.5s CD = 3.5s cycle) */
export const CAT_LEAP_COOLDOWN_SEC = 3.0;
/** Time in the air (dodging everything) per leap */
export const CAT_LEAP_DURATION_SEC = 1.0;
export const CAT_LEAP_PEAK_HEIGHT = 3.5;
