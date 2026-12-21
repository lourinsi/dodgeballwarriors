/**
 * Boar tuning: Q Mud Throw · W Iron Hide · E Rage.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */

/** Q Mud Throw: a standard mud boulder (15 dmg) */
export const BOAR_MUD_COOLDOWN_SEC = 1.0;

/** W Iron Hide (toggle): the cooldown starts when it shatters */
export const IRON_HIDE_COOLDOWN_SEC = 3.0;
/** Armor that soaks damage (slows / interrupts still land); emptied, it shatters */
export const IRON_HIDE_ARMOR = 10;
/** Boar moves at 70% speed while Iron Hide is on, 80% while it is broken, full speed while toggled off */
export const IRON_HIDE_UP_MOVE_MULT = 1;
export const IRON_HIDE_DOWN_MOVE_MULT = 1;
/** The moment Iron Hide shatters Boar staggers: an 75% slow for this long */
export const IRON_HIDE_BREAK_SLOW_SEC = 0;
export const IRON_HIDE_BREAK_SLOW_MULT = 1;

/** E Rage: the cooldown starts when Rage ends (after Boar returns home; 4.0s duration + 6.0s CD) */
export const BOAR_RAGE_COOLDOWN_SEC = 6.0;
/** Rage lasts this long from the press (the dash in counts), then Boar charges home */
export const BOAR_RAGE_DURATION_SEC = 4.0;
/**
 * Damage shield (HP) for the duration; Iron Hide armor, if up, soaks damage before it.
 * Breaking it ends the Rage at once: Boar charges home. While raging he ignores every
 * slow (they pause and come back when he is home).
 */
export const BOAR_RAGE_SHIELD = 15;
/** Raging Boar swells up: body and hitbox this many times larger (dash in, hold, dash home) */
export const BOAR_RAGE_SIZE_MULT = 2.5;
/** ...and stays that big this long once he is home again (no shield, no immunity: punish him) */
export const BOAR_RAGE_SWELL_AFTER_SEC = 2.0;
/** Dash speed to the midline and back (immune to damage, slows and knockbacks while dashing) */
export const BOAR_RAGE_DASH_SPEED = 16;
/**
 * The line Boar charges to when raging: this far back from the center line (z = 0), on his
 * own side (mirrored for each team, so a swollen Boar never pokes into enemy territory)
 */
export const BOAR_RAGE_MID_Z = 1;
/** ...he stops just short of it, this far further back (two raging Boars can trade mud) */
export const BOAR_RAGE_HOLD_GAP_Z = 1.0;
/**
 * Where a raging Boar holds: this far from the center line, on his own side. Skelly Belly's
 * Skeleton Ball lands on this same line (SKELLY_BALL_LAND_Z), so it follows any change here.
 */
export const BOAR_RAGE_HOLD_Z = BOAR_RAGE_MID_Z + BOAR_RAGE_HOLD_GAP_Z;
/** Mud ball radius while raging (2x the standard 0.45) */
export const BOAR_RAGE_MUD_RADIUS = 0.75;
/** ...and hits this much harder (15 -> 20) */
export const BOAR_RAGE_MUD_DAMAGE_BONUS = 0;
/**
 * Boar vs Boar: two raging Boars holding the midline lock up and brawl like wild bears
 * (once per Rage each). Both rage clocks pause; at the end each takes this much damage
 * straight to HP (shields and Iron Hide don't help).
 */
export const BOAR_BRAWL_SEC = 1.5;
export const BOAR_BRAWL_DAMAGE = 20;
/** Each brawler stands this far back from the center line, on its own side */
export const BOAR_BRAWL_GAP_Z = 0.55;
