/**
 * Cat tuning: Q Hairball · W Yarnball · E Cat Leap.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */
import { ARENA_HALF_WIDTH, STANDARD_ATTACK_COOLDOWN_SEC } from '../../constants';

/** Q Hairball (`cat_hairball`) uses STANDARD_ATTACK_* from src/engine/constants.ts, straight down her lane */

/** W Yarnball (`cat_yarn`) uses STANDARD_ATTACK_* from src/engine/constants.ts, straight down her lane */
/** W's first throw comes this long after Q's, so Hairball and Yarnball keep a 1-2 rhythm */
export const CAT_YARNBALL_START_DELAY_SEC = STANDARD_ATTACK_COOLDOWN_SEC / 2;

/** E Cat Leap cooldown starts on landing */
export const CAT_LEAP_COOLDOWN_SEC = 3.0;
/** Time in the air per leap; ordinary attacks are dodged, but God's Hand still hits */
export const CAT_LEAP_DURATION_SEC = 1.0;
export const CAT_LEAP_PEAK_HEIGHT = 3.5;
/** HP restored for each unique enemy attack dodged during Cat Leap */
export const CAT_LEAP_DODGE_HEAL = 2;

/**
 * E Tangled Yarn Patch: at the top of the leap she lobs a yarnball (over everything on the court)
 * at where the enemy stands; it unravels there into a patch on the floor. The enemy standing in it
 * moves at CAT_YARN_PATCH_SLOW_MULT of their speed and takes CAT_YARN_PATCH_DPS. Divine Aegis or
 * Flick sends the lob back as a Yarnball at impact, but not the grounded patch; Soul Siphon can consume only
 * the airborne lob.
 * Court props do not intercept the targeted lob; a newer patch from the same Cat replaces the old one.
 * 2v2: under a Skelly Belly teammate's Requiem the patch lying there pops his Skeletons, as his Bone Walls
 * do, every REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC (skelly_belly_skills.ts), just outside its edges.
 */
export const CAT_YARN_PATCH_DPS = 2;
export const CAT_YARN_PATCH_SLOW_MULT = 0.6;
export const CAT_YARN_PATCH_DURATION_SEC = 3.0;
/** Share of the arena's full width it covers (centered on the enemy, kept inside the sidelines) */
export const CAT_YARN_PATCH_WIDTH_RATIO = 0.35;
/** ...so it reaches this far either side of its center (1.75 on the 10-wide arena) */
export const CAT_YARN_PATCH_HALF_WIDTH = CAT_YARN_PATCH_WIDTH_RATIO * ARENA_HALF_WIDTH;
/** The lob's flight from the top of the leap to the enemy's floor */
export const CAT_YARN_PATCH_LOB_DURATION_SEC = 0.35;
/** Its depth (court length), centered on the enemy's line: fighters only strafe sideways, so this covers their footing */
export const CAT_YARN_PATCH_DEPTH = 2.0;
/** The burn lands as 1-HP ticks, CAT_YARN_PATCH_DPS of them per second spent inside */
export const CAT_YARN_PATCH_TICK_SEC = 1 / CAT_YARN_PATCH_DPS;
