/**
 * Demzo tuning: Q Ember Toss · W Soul Siphon · E Hellfire Firestorm.
 * Q, then W, then E; every skill lists its cooldown first, then its numbers (damage,
 * duration, speed, size...). Rules every warrior shares live in src/engine/constants.ts.
 */
import { FIGHTER_RADIUS } from '../../constants';

/** Q Ember Toss */
export const DEMZO_EMBER_COOLDOWN_SEC = 1.0;

/** W Soul Siphon: eat an enemy ball on your half, heal, grow, then digest; cooldown starts after digestion (2.0s digest + 3.0s CD = 5.0s cycle) */
export const SIPHON_COOLDOWN_SEC = 3.0;
export const SIPHON_HEAL = 5;
export const SIPHON_BEAM_HEAL = 2;
/** Standard mode: Soul Siphon only auto-casts when Demzo's HP is at or below this value */
export const SIPHON_STANDARD_MAX_HP = 95;
export const SIPHON_MAX_STACKS = 20;
/** +10% size and hitbox per soul (20 souls = 3.0x) */
export const SIPHON_GROWTH_PER_STACK = 0.1;
/**
 * Soul Siphon's reach: an enemy ball (or the edge of an active Sunray) within this distance
 * of Demzo, and only on his own half (never past the middle line).
 * Classic (W pressed by hand) reaches SIPHON_RANGE; Standard's automatic Siphon only
 * fires on something within SIPHON_AUTO_RANGE.
 */
export const SIPHON_RANGE = 3.0;
export const SIPHON_AUTO_RANGE = 2.0;
export const DEMZO_GRAB_SEC = 0.25;
/** Digesting: only Soul Siphon itself waits it out */
export const DEMZO_DIGEST_SEC = 2.0;

/** E Hellfire Firestorm: cooldown starts when the cast finishes (1.5s cast + 6.0s CD = 7.5s cycle) */
export const HELLFIRE_COOLDOWN_SEC = 6.0;
/** Demzo spews the firestorm this long (no slow: he moves and casts Q / W freely) */
export const HELLFIRE_CAST_SEC = 1.5;
export const HELLFIRE_TICK_DAMAGE = 5;
export const HELLFIRE_TICK_SEC = 0.25;
/** Guard hits (Mr. Eyeball, Bone Wall) before a Hellfire column is consumed (Divine Aegis parries columns) */
export const HELLFIRE_GUARD_ABSORB = 3;
/** Size multiplier applied per surviving guard hit (width, depth, height) */
export const HELLFIRE_GUARD_SHRINK_MULT = 0.8;
/** Flicked by Hentopius: Hentopius burns for 1 HP every second for 3 seconds as Hellfire returns */
export const HELLFIRE_FLICKED_TICK_DAMAGE = 1;
export const HELLFIRE_FLICKED_TICK_SEC = 1.0;
export const HELLFIRE_FLICKED_BURN_SEC = 3.0;
/** Hellfire ignites Bone Walls, adding one hit of damage per second for three seconds */
export const HELLFIRE_WALL_BURN_SEC = 3.0;
export const HELLFIRE_WALL_TICK_SEC = 1.0;
/** Very slow creep: ~6s from baseline to baseline */
export const HELLFIRE_SPEED = 2.0;
/**
 * Three deep flame columns (box hitbox; fighter radius is added on top) that fan out as
 * they creep. At the cast they are narrow and packed almost edge to edge (one tight
 * blaze); they spread apart and widen evenly until their front edge reaches a fighter
 * standing on the far baseline, and keep that final shape from there on. Then each gap
 * between two columns is HELLFIRE_END_GAP_FIGHTERS fighter widths across. The spread follows how
 * far a column has crept down the court, never how long it has flown: sped up (Skelly Belly's
 * Requiem) it is fully spread sooner, slowed (a Solar Wind) later, always from the START shape to
 * the END one and never past it (its guards and a Solar Wind still shrink it on top).
 */
export const HELLFIRE_HALF_DEPTH = 1.4;
/**
 * Where the columns start: forward distance from Demzo to the columns' center at the cast.
 * 0 = the firestorm rises right at his base (it used to start ~2.06 ahead: body radius +
 * half-depth + a small gap). HELLFIRE_HALF_DEPTH puts the columns' back edge at his feet.
 */
export const HELLFIRE_START_OFFSET = 0;
export const HELLFIRE_START_HALF_WIDTH = 0.3;
export const HELLFIRE_START_SPACING = 0.75;
export const HELLFIRE_END_HALF_WIDTH = 0.7;
export const HELLFIRE_END_GAP_FIGHTERS = 1.8;
/** Lane spacing once fully spread: column width + a gap of HELLFIRE_END_GAP_FIGHTERS fighter widths (~3.34) */
export const HELLFIRE_END_SPACING =
  2 * HELLFIRE_END_HALF_WIDTH + HELLFIRE_END_GAP_FIGHTERS * 2 * FIGHTER_RADIUS;
