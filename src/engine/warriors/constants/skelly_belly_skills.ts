/**
 * Skelly Belly tuning: passive Skull Markers & Heaven Ascension · Q Skeleton Ball · W Bone Wall · E Requiem.
 * Passive / shared pools, then Q, then W, then E; every skill lists its cooldown first, then its numbers
 * (damage, duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */
import { FIGHTER_MOVE_SPEED } from '../../constants';
import { BOAR_RAGE_HOLD_Z } from './boar_skills';

/** Base movement speed: the roster-wide FIGHTER_MOVE_SPEED (8.0); nothing in his kit slows him */
export const SKELLY_BASE_MOVE_SPEED = FIGHTER_MOVE_SPEED;

/**
 * Passive — Skull Markers & Heaven Ascension + pre-allocated per-team entity pool capacities.
 * Every skeleton gets one second life: its first death (an enemy attack, or crumbling after its last
 * sword hit) leaves a persistent Skull Marker at the spot for Requiem to raise. A raised skeleton hunts:
 * it walks straight at its target, never walks off, and lets go only to chase again; when it dies (hit,
 * or after its last swing) it is taken to heaven (no skull).
 * A Q / W skeleton reaching the far baseline past SKELETON_ASCEND_Z unlatched — or losing a latched target
 * (e.g. Cat Leap or escaping SKELETON_LATCH_BREAK_DIST) — also triggers Heaven Ascension with NO skull marker.
 */
export const SKELETON_MAX_PER_TEAM = 16;
/**
 * At most this many Skull Markers (dead skeletons) lie on the field per team: one more and the skull
 * nearest his own baseline (deepest in his half, by court length only; the new one included) flies to
 * heaven to make room
 */
export const SKULL_MAX_PER_TEAM = 10;
/** Skull lifecycle: 0.5s burying transition (blocks revive & Hellfire burn), then 1.0s continuous Hellfire burn to Cremated */
export const SKULL_TRANSITION_SEC = 0.5;
export const SKULL_BURN_SEC = 1.0;
export const SKULL_RADIUS = 0.25;
export const BONE_WALL_MAX_PER_TEAM = 4;
/** Past the opponent's 6.2 baseline without latching: a Q / W skeleton ascends to heaven (no skull) */
export const SKELETON_ASCEND_Z = 6.75;

/**
 * Q Skeleton Ball: lobs along Skelly Belly's lane past the center line into the enemy half and bursts
 * open into 1 Skeleton where it lands. Coming down on the enemy (a raging Boar holding that line) it also
 * deals SKELLY_BALL_DAMAGE, and the Skeleton is still summoned.
 */
export const SKELLY_BALL_COOLDOWN_SEC = 1.0;
export const SKELLY_BALL_SPEED = 11.0;
export const SKELLY_BALL_RADIUS = 0.45;
export const SKELLY_BALL_DAMAGE = 5;
/** Landing line, this far past the center line: exactly where a raging Boar holds (tied to Boar's value) */
export const SKELLY_BALL_LAND_Z = BOAR_RAGE_HOLD_Z;
/** Peak height of the lob above the court (visual only: same flight time, same landing spot) */
export const SKELLY_BALL_LOB_HEIGHT = 3.5;

/**
 * Summoned Skeleton minion (shared by Q Skeleton Ball, W Bone Wall destruction/expiry, and E Requiem revive).
 * Dies in 1 hit to any enemy attack WITHOUT blocking, stopping, or deflecting that attack, and crumbles
 * right after its SKELETON_MAX_HITS-th sword hit.
 */
export const SKELETON_HP = 1;
export const SKELETON_DAMAGE = 5;
export const SKELETON_SWING_SEC = 1.0;
/** Sword hits a skeleton lands before it crumbles (it dies the moment its last swing connects) */
export const SKELETON_MAX_HITS = 2;
export const SKELETON_FIRST_SWING_SEC = 0.18;
export const SKELETON_SWING_ANIM_SEC = 0.32;
export const SKELETON_SPEED = 2.5;
export const SKELETON_RADIUS = 0.36;
/** Live skeletons caught by Sun's Solar Wind shrink over time and burn below this radius */
export const SKELETON_SOLAR_WIND_MIN_RADIUS = 0.22;
/** Bowling-swarm / frontal pocket: at most 3 active skeletons may latch on one victim */
export const SKELETON_MAX_FRONT_SLOTS = 3;
export const SKELETON_FRONT_DEPTH = 0.88;
export const SKELETON_FRONT_X_SPREAD = 0.50;
export const SKELETON_QUEUE_DEPTH = 0.48;
/**
 * Forward charge trajectory: aims gently toward the opponent's lane up to MAX_CHARGE_DEG off straight
 * ahead (never homing sharply and never turning backward), locking straight ahead once within LOCK_AHEAD_Z
 * of the enemy line so the opponent can cleanly sidestep it.
 */
export const SKELETON_MAX_CHARGE_DEG = 24;
export const SKELETON_TURN_RAD_PER_SEC = 0.22;
export const SKELETON_LOCK_AHEAD_Z = 1.8;
/** Extra reach beyond (skel.radius + target.radius) at which a charging skeleton latches into melee */
export const SKELETON_ENGAGE_RANGE = 0.18;
/** Center-to-center leash: if the target sprints beyond this distance (or goes airborne), latch breaks -> Heaven Ascension (a raised skeleton chases again) */
export const SKELETON_LATCH_BREAK_DIST = 2.15;

/** W Bone Wall: 20 HP barrier lasting up to BONE_WALL_DURATION_SEC; spawns 2 Skeletons on break or expiration */
export const BONE_WALL_COOLDOWN_SEC = 5.0;
export const BONE_WALL_MAX_HP = 20;
export const BONE_WALL_SPAWN_SKELETONS = 2;
export const BONE_WALL_DURATION_SEC = 3.0;
export const BONE_WALL_FORWARD_OFFSET = 1.75;
export const BONE_WALL_HALF_WIDTH = 1.25;
export const BONE_WALL_HALF_DEPTH = 0.34;
/**
 * Tough/ultimate shots that survive a Bone Wall are knocked this far sideways, always AWAY from the wall
 * (even an aimed boulder or homing ball that was heading back toward the fighter behind it)...
 */
export const BONE_WALL_SURVIVING_HIT_DEFLECT_DISTANCE = 0.5;
/** ...and their flight lane is skewed by this many degrees further toward the sideline */
export const BONE_WALL_SURVIVING_HIT_DEFLECT_DEG = 35;

/**
 * E Requiem (toggle, "aura farming"): no cooldown; ON he moves at 40% speed and OFF at full speed.
 * While ON his arms are spread wide, so he cannot cast Q or W. He revives 1 dead skeleton every
 * REQUIEM_REVIVE_INTERVAL_SEC (closest skull first), and every allied skeleton moves
 * REQUIEM_SKELETON_SPEED_MULT times as fast.
 * Toggled OFF or interrupted (e.g. God's Hand): Q and W stay locked another REQUIEM_QW_UNLOCK_SEC while
 * his arms come down. Their cooldowns keep ticking.
 * The revive countdown only runs while ON and keeps its progress across toggles, but never starts a
 * Requiem ready: switching it on is never an instant revive, and flicking it never revives faster.
 */
export const REQUIEM_COOLDOWN_SEC = 0.5;
export const REQUIEM_REVIVE_INTERVAL_SEC = 0.5;
export const REQUIEM_SKELETON_SPEED_MULT = 1.5;
export const REQUIEM_QW_UNLOCK_SEC = 1.0;
export const REQUIEM_SPEED_MULT = 0.5;
