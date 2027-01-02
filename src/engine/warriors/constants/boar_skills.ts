/**
 * Boar tuning: Q Mud Throw · W Iron Hide · E Rage.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */

import { STANDARD_ATTACK_RADIUS } from '../../constants';

/** Q Mud Throw uses STANDARD_ATTACK_* from src/engine/constants.ts */
/**
 * A boulder thrown while raging (E; a plain one never does) leaves a Mud Puddle on the floor where it
 * ends: on an enemy warrior, the back wall, or the Winion or Bone Wall that stopped it (its center kept
 * inside the side walls and no deeper than the baselines). It deals no damage: enemies standing within this
 * radius of its center move at BOAR_MUD_PUDDLE_SLOW_MULT of their speed (overlapping
 * puddles never stack). The drawn puddle reads this same radius.
 */
export const BOAR_MUD_PUDDLE_RADIUS = 1.00;
/** Each puddle dries up after this long; every raging boulder leaves its own */
export const BOAR_MUD_PUDDLE_DURATION_SEC = 3.0;
/**
 * Share of their speed enemies KEEP while standing in a puddle, so a LOWER number slows more:
 * 0.8 = 20% slower (weak), 0.5 = 50% slower, 0.2 = 80% slower (strong), 1 = no slow
 */
export const BOAR_MUD_PUDDLE_SLOW_MULT = 0.5;

/** W Iron Hide (toggle): the cooldown starts when it shatters */
export const IRON_HIDE_COOLDOWN_SEC = 3.0;
/** Armor that soaks damage (slows / interrupts still land); emptied, it shatters */
export const IRON_HIDE_ARMOR = 12;
/** Extra Iron Hide armor in a 2v2 (Auto or Classic); none in a 1v1 */
export const BOAR_IRON_HIDE_ARMOR_BONUS = 0;
/**
 * Distance Boar steps forward (toward the opponent half) when activating Iron Hide: he holds that spot, in
 * front of his team, while it is on, and steps back to his baseline once it shatters or comes off. Never past
 * the center line, and while he rages the Rage line is his place, hide or no hide
 */
export const BOAR_IRON_HIDE_STEP_FORWARD = 1.0;
/** How fast he takes that step, forward or back (units per second; slows work on it): 5 = 0.2s for 1.0 */
export const BOAR_IRON_HIDE_STEP_SPEED = 5.0;
/** Movement multiplier while Iron Hide is up / broken (1 = full speed, no slow) */
export const IRON_HIDE_UP_MOVE_MULT = 1;
export const IRON_HIDE_DOWN_MOVE_MULT = 1;
/** Break stagger duration & speed multiplier when Iron Hide shatters (0 / 1 = disabled) */
export const IRON_HIDE_BREAK_SLOW_SEC = 0;
export const IRON_HIDE_BREAK_SLOW_MULT = 1;

/** E Rage: the cooldown starts when Rage ends (after Boar returns home; 3.0s duration + 7.0s CD) */
export const BOAR_RAGE_COOLDOWN_SEC = 7.0;
/** Rage lasts this long from the press (the dash in counts), then Boar charges home */
export const BOAR_RAGE_DURATION_SEC = 3.5;
/**
 * Damage shield (HP) for the duration; Iron Hide armor, if up, soaks damage before it.
 * Breaking it ends the Rage at once: Boar charges home.
 */
export const BOAR_RAGE_SHIELD = 15;
/** Extra Rage armor in a 2v2 (Auto or Classic); none in a 1v1 */
export const BOAR_RAGE_ARMOR_BONUS = 0;
/**
 * Strafe speed while he holds the midline, x his own (0.5 = half speed, his own bulk; not on the dashes).
 * Pressing Rage ends every temporary slow on him for good and holds the permanent ones (Ink, Poop) off until he
 * is home again. None lands while he dashes, but in the middle new ones slow him, on top of this.
 */
export const BOAR_RAGE_MOVE_SPEED_MULT = 0.5;
/** Raging Boar swells up: body and hitbox this many times larger (dash in, hold, dash home) */
export const BOAR_RAGE_SIZE_MULT = 2.5;
/** ...and stays that big this long once he is home again (no shield, no immunity: punish him) */
export const BOAR_RAGE_SWELL_AFTER_SEC = 2.0;
/** ...waddling at this many times his speed for as long (0.5 = half speed; any slow on him works on top) */
export const BOAR_RAGE_SWELL_MOVE_SPEED_MULT = 0.5;
/** Dash speed to the midline and back (immune to damage, slows and knockbacks while dashing) */
export const BOAR_RAGE_DASH_SPEED = 14;
/**
 * While dashing (to the midline and back home, not while holding) he parries every enemy attack he
 * runs into, with no limit on how many: shots fly back for his side at this many times their speed...
 */
export const BOAR_RAGE_DEFLECT_SPEED_MULT = 1.0;
/**
 * ...diagonally across the court, away from the side he is on (dead center: away from where they
 * struck him). Angle from straight ahead = BASE + EDGE x (how far out he is) + OFFSET x (how far
 * off-center they struck)...
 */
export const BOAR_RAGE_PARRY_BASE_DEG = 22;
export const BOAR_RAGE_PARRY_EDGE_DEG = 28;
export const BOAR_RAGE_PARRY_OFFSET_DEG = 8;
/** ...bouncing off the side walls up to this many times */
export const BOAR_RAGE_PARRY_WALL_BOUNCES = 4;
/**
 * The line Boar charges to when raging: this far back from the center line (z = 0), on his
 * own side (mirrored for each team, so a swollen Boar never pokes into enemy territory)
 */
export const BOAR_RAGE_MID_Z = 1;
/** ...he stops just short of it, this far further back (two raging Boars can trade mud) */
export const BOAR_RAGE_HOLD_GAP_Z = 1.0;
/** Where a raging Boar holds: this far from the center line, on his own side */
export const BOAR_RAGE_HOLD_Z = BOAR_RAGE_MID_Z + BOAR_RAGE_HOLD_GAP_Z;
/** Mud ball radius bonus while raging (standard 0.45 + 0.25 -> 0.7) */
export const BOAR_RAGE_MUD_RADIUS_BONUS = 0.25;
export const BOAR_RAGE_MUD_RADIUS = STANDARD_ATTACK_RADIUS + BOAR_RAGE_MUD_RADIUS_BONUS;
/** ...and hits this much harder (15 -> 18) */
export const BOAR_RAGE_MUD_DAMAGE_BONUS = 3;
/**
 * Boar vs Boar: two raging Boars holding the midline lock up and brawl like wild bears
 * (once per Rage each). Both rage clocks pause; at the end each takes this much damage
 * straight to HP (shields and Iron Hide don't help).
 */
export const BOAR_BRAWL_SEC = 1.5;
export const BOAR_BRAWL_DAMAGE = 15;
/** Each brawler stands this far back from the center line, on its own side */
export const BOAR_BRAWL_GAP_Z = 0.55;
