/**
 * Witch tuning: passive Winion Guard · Q Hex Bolt · W Summon Winion · E Ritual.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */

/** Q Hex Bolt */
export const WITCH_HEX_COOLDOWN_SEC = 1.0;
export const WITCH_HEX_DAMAGE = 15;
export const WITCH_HEX_SPEED = 14;
export const WITCH_HEX_RADIUS = 0.45;

/** W Summon Winion */
export const WITCH_WINION_COOLDOWN_SEC = 3.0;
/** Summoning a Winion costs Witch this much HP (refused if it would leave her at 0) */
export const WITCH_WINION_HP_COST = 0;
/** Winion: a 1 HP immobile turret summoned this far in front of Witch */
export const WINION_HP = 1;
export const WINION_RADIUS = 0.46;
export const WINION_FORWARD_OFFSET = 1.15;
/** A Winion that is never killed expires after this long */
export const WINION_LIFESPAN_SEC = 7.0;
/**
 * Winions are never replaced: each lives out its lifespan, so W can be spammed. Pre-allocated
 * slots per team (far more than can be alive at once); at the cap a summon is simply declined.
 */
export const WINION_MAX_PER_TEAM = 16;
/**
 * Each Winion's stealth eyeball. Fixed attack rate: a Winion spits one the moment it is
 * summoned, then one every WINION_EYEBALL_COOLDOWN_SEC for as long as it lives, whether or not
 * the last one has landed (a flight down the lane takes ~3.4s). Twice as fast while Witch's
 * casting Ritual runs (WITCH_RITUAL_CD_MULT)
 */
export const WINION_EYEBALL_COOLDOWN_SEC = 3.0;
export const WINION_EYEBALL_DAMAGE = 5;
/** Slow on purpose: you watch it come out, lose it, then it pops back in right before it lands */
export const WINION_EYEBALL_SPEED = 3.0;
export const WINION_EYEBALL_RADIUS = 0.20;
/**
 * Stealth timeline (straight down the lane, ~10.3 units from the Winion to the enemy
 * baseline at 3 u/s): visible for its first 1.0s, then invisible, then it pops back into
 * view once it is within REVEAL_DIST of the target's line (~0.6s before impact).
 */
export const WINION_EYEBALL_STEALTH_SEC = 1.0;
export const WINION_EYEBALL_REVEAL_DIST = 1.8;

/**
 * E Ritual: a full toggle like Iron Hide - on / off at will; turning it off (or having it
 * interrupted) starts this cooldown before it can go back on. No HP drain or regen
 */
export const WITCH_RITUAL_COOLDOWN_SEC = 0.0;
/**
 * 50% CDR: a Q / W cast while the Ritual runs gets this share of its normal cooldown.
 * Only casts made during the Ritual: cooldowns already running are not touched when
 * it starts or ends. Summons too: every Mr. Eyeball's spit cooldown runs at 1 / this speed
 * (twice the fire rate) for as long as the Ritual runs, starting and stopping with it.
 */
export const WITCH_RITUAL_CD_MULT = 0.5;
/** During the Ritual every Q / W cast costs Witch this much HP (blood for the magic) */
export const WITCH_RITUAL_CAST_HP_COST = 2;
/** While the Ritual runs (casting or healing) Witch keeps this share of her speed (60% slow) */
export const WITCH_RITUAL_SPEED_MULT = 0.4;
/** Visual only: the Ritual's pulse beat (the rig and the showcase pace their glow on it) */
export const WITCH_RITUAL_DRAIN_SEC = 2.0;
/**
 * Blood line: dropping under this much HP while the Ritual runs ends it on the spot (its
 * cooldown starts) and leaves her with "not enough blood". A Ritual started under it is a
 * healing one: she cannot cast anything (Q or W; E can still end it), the 50% cooldown cut is
 * off, and she regenerates WITCH_RITUAL_LOW_REGEN_HP every WITCH_RITUAL_LOW_REGEN_SEC (no
 * regen otherwise; still slowed by the Ritual)...
 */
export const WITCH_RITUAL_LOW_HP = 25;
export const WITCH_RITUAL_LOW_REGEN_SEC = 0.25;
export const WITCH_RITUAL_LOW_REGEN_HP = 1;
/**
 * ...until it has refilled her to this much HP, where it turns back into the casting Ritual
 * (cooldown cut on). Ending the healing Ritual at WITCH_RITUAL_LOW_HP or more also clears it
 * (a fresh Ritual starts with casting); damage taken while healing does not end it.
 */
export const WITCH_RITUAL_RECOVER_HP = 35;
