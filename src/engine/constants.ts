/**
 * Pure logical arena, team, and gameplay constants shared between the
 * simulation engine and 3D presentation layer.
 * Zero React, Three.js, or DOM imports allowed here.
 *
 * Coordinate convention on the (x, z) ground plane (y = 0):
 * - x runs left (-5) to right (+5)
 * - z runs Team 1 / Red (-8) to Team 0 / Blue (+8)
 */

export const ARENA_WIDTH = 10;
export const ARENA_LENGTH = 16;

export const ARENA_HALF_WIDTH = ARENA_WIDTH / 2; // 5
export const ARENA_HALF_LENGTH = ARENA_LENGTH / 2; // 8

export const CENTER_LINE_Z = 0;

/** Team 0 (+Z) baseline — Blue Team */
export const P1_BASELINE_Z = 6.2;

/** Team 1 (-Z) baseline — Red Team */
export const P2_BASELINE_Z = -6.2;

/** Horizontal movement bounds inside court walls */
export const PLAYER_MIN_X = -4.2;
export const PLAYER_MAX_X = 4.2;

/** Visual & scale reference dimensions (in world units / meters) */
export const CENTER_CIRCLE_RADIUS = 1.6;
export const SPAWN_PEDESTAL_RADIUS = 0.85;

/** Shared universal Standard Attack (Q) defaults */
export const STANDARD_ATTACK_DAMAGE = 15;
export const STANDARD_ATTACK_SPEED = 14;
export const STANDARD_ATTACK_RADIUS = 0.45;
/** Auto-attack cycle length and Cat's Double Paw follow-up spacing */
export const AUTO_ATTACK_INTERVAL_SEC = 1.0;
export const DOUBLE_PAW_DELAY_SEC = 0.18;
/** Classic mode (manual QWER) tuning */
export const CLASSIC_ATTACK_COOLDOWN = 0.85;
export const CLASSIC_THROW_LOCKOUT = 0.12;
/** Taunts (both modes) */
export const TAUNT_DURATION_SEC = 1.3;
export const TAUNT_COOLDOWN_SEC = 2.5;
/** First auto-attack lands this long after FIGHT! */
export const FIRST_ATTACK_DELAY_SEC = 0.45;

export const DODGEBALL_RADIUS = STANDARD_ATTACK_RADIUS;
export const DODGEBALL_REST_Y = 0.45;

/** Fixed simulation & match rules */
export const SIMULATION_STEP_SEC = 1 / 60;
export const MAX_FRAME_DELTA_SEC = 0.1;
export const MATCH_DURATION_SEC = 60;
/** 3 -> 2 -> 1 -> FIGHT! (each beat = COUNTDOWN_SEC / 3) */
export const COUNTDOWN_SEC = 2.4;

/** Default fighter & projectile physical parameters */
export const FIGHTER_MAX_HP = 100;
export const FIGHTER_MOVE_SPEED = 8.5;
export const FIGHTER_RADIUS = 0.54;

export const PROJECTILE_SPAWN_Y = 0.65;
export const CAT_LEAP_PEAK_HEIGHT = 3.2;

/** Feedback & animation durations (seconds) */

export const HIT_FLASH_DURATION_SEC = 0.22;
export const THROW_ANIM_DURATION_SEC = 0.24;
export const IMPACT_EFFECT_DURATION_SEC = 0.3;

/** Impact freeze durations (seconds) */
export const HITSTOP_HIT_SEC = 0.045;
export const HITSTOP_KO_SEC = 0.14;

export const ARENA_BOUNDS = {
  width: ARENA_WIDTH,
  length: ARENA_LENGTH,
  minX: -ARENA_HALF_WIDTH,
  maxX: ARENA_HALF_WIDTH,
  minZ: -ARENA_HALF_LENGTH,
  maxZ: ARENA_HALF_LENGTH,
  playerMinX: PLAYER_MIN_X,
  playerMaxX: PLAYER_MAX_X,
  p1BaselineZ: P1_BASELINE_Z,
  p2BaselineZ: P2_BASELINE_Z,
} as const;

export type TeamId = 'blue' | 'red';

export interface TeamPalette {
  readonly id: TeamId;
  readonly label: string;
  readonly shortLabel: string;
  readonly primary: string;
  readonly light: string;
  readonly dark: string;
  readonly glow: string;
  readonly zoneTint: string;
}

export const TEAM_COLORS: Readonly<Record<TeamId, TeamPalette>> = {
  blue: {
    id: 'blue',
    label: 'Blue Team',
    shortLabel: 'Blue',
    primary: '#2b7fff',
    light: '#6cb2ff',
    dark: '#17469e',
    glow: '#4da3ff',
    zoneTint: '#2458a6',
  },
  red: {
    id: 'red',
    label: 'Red Team',
    shortLabel: 'Red',
    primary: '#ef3b4f',
    light: '#ff7a88',
    dark: '#9e1929',
    glow: '#ff5768',
    zoneTint: '#9e2a3b',
  },
} as const;

export function getTeamPalette(team: 0 | 1): TeamPalette {
  return team === 0 ? TEAM_COLORS.blue : TEAM_COLORS.red;
}

/** Boar kit */
export const BOAR_MUD_COOLDOWN_SEC = 1.0;
export const BOAR_POOP_COOLDOWN_SEC = 5.0;
export const BOAR_POOP_DAMAGE = 10;
export const BOAR_POOP_SPEED = 7;
/** Horizontal offset of each poop ball from Boar's centre (left / right flank) */
export const BOAR_POOP_FLANK_X = 1.5;
/** Poop lands this far to each side of where the opponent stood at launch */
export const BOAR_POOP_PINCER_X = 2.0;
/** Permanent slow per poop hit (25% each), total slow capped at 75% */
export const POOP_SLOW_PER_STACK = 0.25;
export const POOP_MAX_STACKS = 4;
export const POOP_MAX_SLOW = 0.75;
/** Iron Hide (Boar W): blocks the first hit, shatters, then this cooldown starts */
export const IRON_HIDE_COOLDOWN_SEC = 7.0;
/** Boar regenerates this much every IRON_HIDE_REGEN_SEC while Iron Hide is not on (broken or unused) */
export const IRON_HIDE_REGEN_HP = 1;
export const IRON_HIDE_REGEN_SEC = 2.0;
/** Boar E Rage: charge to the midline, hold it with a damage shield, then charge home */
export const BOAR_RAGE_COOLDOWN_SEC = 5.0;
/** Rage lasts this long from the press (the dash in counts), then Boar charges home */
export const BOAR_RAGE_DURATION_SEC = 5.0;
/** Damage shield (HP) for the duration; Iron Hide, if up, still takes the first hit */
export const BOAR_RAGE_SHIELD = 40;
/** Dash speed to the midline and back (immune while dashing) */
export const BOAR_RAGE_DASH_SPEED = 16;
/** Boar holds this z while raging (the center line) */
export const BOAR_RAGE_MID_Z = 0;
/** Mud ball radius while raging (2x the standard 0.45) */
export const BOAR_RAGE_MUD_RADIUS = 0.9;
/** ...and hits this much harder (15 -> 20) */
export const BOAR_RAGE_MUD_DAMAGE_BONUS = 5;
/** The Rage shield breaking leaves Boar under the slowed debuff this long */
export const BOAR_RAGE_SHIELD_BREAK_SLOW_SEC = 2.0;
/**
 * Boar vs Boar: two raging Boars holding the midline lock up and brawl like wild bears
 * (once per Rage each). Both rage clocks pause; at the end each takes this much damage
 * straight to HP (shields and Iron Hide don't help).
 */
export const BOAR_BRAWL_SEC = 1.5;
export const BOAR_BRAWL_DAMAGE = 20;
/** Each brawler stands this far back from the center line, on its own side */
export const BOAR_BRAWL_GAP_Z = 0.55;
/** First auto-poop (Standard mode) comes this long after FIGHT! */
export const SECONDARY_INITIAL_COOLDOWN_SEC = 2.0;

/** Sun kit */
export const SUN_THORNS_DURATION_SEC = 2.2;
/** Fixed damage bounced back per damaging ball hit while thorns are up */
export const SUN_THORNS_DAMAGE = 5;
export const SUN_STAR_COOLDOWN_SEC = 7.0;
export const SUNRAY_COOLDOWN_SEC = 9.0;
export const SUNRAY_DURATION_SEC = 2.5;
export const SUNRAY_STEER_SPEED = 8.5;
export const SUNRAY_TICK_SEC = 0.25;
export const SUNRAY_TICK_DAMAGE = 5;
/** Beam half-width: matches the drawn glow (opponent radius is added on top) */
export const SUNRAY_HALF_WIDTH = 0.75;
/** How far in front of Sun's center the beam starts (his hands) */
export const SUNRAY_MUZZLE_OFFSET = 0.42;
/**
 * Beam length from Sun's center to the drawn tip. The hitbox is the drawn beam
 * (a rounded capsule), so damage matches the animation. The baselines are 12.4
 * apart, so a Sun standing mid-court only reaches about 3.3 to either side of its
 * own x on the far baseline: the far edges are out of range and a warrior there
 * can hide. Steering is unchanged (the lane still sweeps the whole width).
 */
export const SUNRAY_LENGTH = 12.0;

/** Hentopius kit */
export const INK_BURST_COUNT = 3;
export const INK_BURST_DELAY_SEC = 0.20;
export const INK_GLOB_SPEED = 15.5;
export const INK_GLOB_RADIUS = 0.65;
export const INK_MAX_STACKS = 5;
export const INK_HIT_FLASH_SEC = 0.12;
/** W Ink Spit cooldown */
export const INK_SPIT_COOLDOWN_SEC = 3.0;
/** Q Tentacle Slap: full-court whip that tracks Hentopius's x, lands at the apex */
export const TENTACLE_SLAP_COOLDOWN_SEC = 4.0;
/** A slow, readable whip: 0.65s out, slam, 0.85s back. Q is locked until it is home. */
export const TENTACLE_WHIP_SEC = 1.7;
export const TENTACLE_WHIP_APEX_SEC = 0.85;
/** Flick pulls a tentacle that is out back home this fast */
/** Lane half-width of the slap (target radius is added on top) */
export const TENTACLE_SLAP_HALF_WIDTH = 0.85;
export const TENTACLE_SLAP_DAMAGE = 15;
export const TENTACLE_INK_BONUS = 5;
/** E Tentacle Deflect: parry stance, cooldown after a deflect / when the stance ends */
export const TENTACLE_DEFLECT_SEC = 0.85;
export const TENTACLE_DEFLECT_COOLDOWN_SEC = 2.0;
export const TENTACLE_DEFLECT_SPEED_MULT = 1.25;
/**
 * Flick: the ball is batted straight at where the opponent stands at that moment (aimed
 * once, not homing). A flicked ball still ricochets off a side wall if it ever reaches one.
 */
export const FLICK_MAX_BOUNCES = 4;
/** A flicked projectile comes back this much bigger (hitbox and model; first flick only) */
export const FLICK_SIZE_MULT = 2;
/** Length of the flick snap animation */
export const FLICK_ANIM_SEC = 0.34;
/** A slapped-away Sunray stays pinned at the far edge this long */
export const SUNRAY_PUSH_LOCK_SEC = 0.45;
/** Hellfire loses half its damage on the 1st Winion it destroys, and is absorbed by the 2nd */
export const HELLFIRE_WINION_ABSORB = 2;
/** Hentopius is slowed (97%) this long when his Tentacle Slap is flicked back or blocked by a shield */
export const TENTACLE_BLOCKED_STUN_SEC = 2.0;

/** Fastboy kit */
/** Hold E up to this long: the evade chance climbs linearly 0% -> 100% */
export const SOS_CHANNEL_MAX_SEC = 2.5;
/** Speed of Sound lasts SOS_DURATION_SEC at 0% charge, scaling linearly up to SOS_MAX_DURATION_SEC at 100% */
export const SOS_DURATION_SEC = 2.2;
export const SOS_MAX_DURATION_SEC = 3.5;
export const SOS_HP_COST = 5;
export const SOS_MOVE_MULT = 1.85;
export const SOS_Q_INTERVAL_SEC = 0.22;
export const SOS_Q_SPEED = 28;
/** Homing Ball: slow before midline, surges + homes for 0.5s after, then slow again */
export const HOMING_PRE_SPEED = 7;
export const HOMING_SPEED = 29;
export const HOMING_WINDOW_SEC = 0.5;
export const HOMING_MAX_STEER_SPEED = 12;
export const HOMING_STEER_ACCEL = 60;
export const HOMING_SLOW_SPEED = 7;
export const HOMING_STUN_SEC = 2.0;

/** Shared 5s W / E cooldowns for the Fastboy kit */
export const SKILL_COOLDOWN_SEC = 5.0;

/** Cat */
export const CAT_LEAP_COOLDOWN_SEC = 2.0;

/** Demzo kit */
export const SIPHON_COOLDOWN_SEC = 5.0;
export const SIPHON_HEAL = 5;
export const SIPHON_MAX_STACKS = 10;
/** +8% size and hitbox per soul (5 stacks = 1.40x) */
export const SIPHON_GROWTH_PER_STACK = 0.20;
export const DEMZO_DIGEST_SEC = 2.0;
/** Demzo can walk while digesting, at this fraction of his speed */
export const DEMZO_DIGEST_MOVE_MULT = 0.5;
export const DEMZO_GRAB_SEC = 0.25;
export const HELLFIRE_COOLDOWN_SEC = 7.0;
/** Very slow creep: ~4.5s to cross the court */
export const HELLFIRE_SPEED = 2.0;
/**
 * Three deep flame columns (box hitbox; fighter radius is added on top) that fan out as
 * they creep. At the cast they are narrow and packed almost edge to edge (one tight
 * blaze); they spread apart and widen evenly until their front edge reaches a fighter
 * standing on the far baseline, and keep that final shape from there on. Then each gap
 * between two columns is HELLFIRE_END_GAP_FIGHTERS fighter widths across.
 */
export const HELLFIRE_HALF_DEPTH = 1.4;
export const HELLFIRE_START_HALF_WIDTH = 0.3;
export const HELLFIRE_START_SPACING = 0.75;
export const HELLFIRE_END_HALF_WIDTH = 0.7;
export const HELLFIRE_END_GAP_FIGHTERS = 2.2;
/** Lane spacing once fully spread: column width + a gap of 1.2 fighter widths (~2.7) */
export const HELLFIRE_END_SPACING =
  2 * HELLFIRE_END_HALF_WIDTH + HELLFIRE_END_GAP_FIGHTERS * 2 * FIGHTER_RADIUS;
/** Demzo is rooted while he spews the firestorm */
export const HELLFIRE_CAST_SEC = 1.0;
export const HELLFIRE_TICK_DAMAGE = 5;
export const HELLFIRE_TICK_SEC = 0.25;

/** God's Knight kit */
export const GK_SWORD_SPEED = 10.5;
export const GK_SWORD_COOLDOWN_SEC = 1.8;
export const GK_SWORD_RADIUS = 0.52;
/** Sacred Sword: 5 damage, at most once per second of contact (5 dps), in flight and planted */
export const GK_SWORD_TICK_DAMAGE = 5;
export const GK_SWORD_TICK_SEC = 1.0;
/** Sword plants upright once |z| reaches this (just behind the target baseline) */
export const GK_SWORD_STICK_Z = 6.5;
export const GK_SWORD_GROUND_SEC = 2.5;
export const GK_AEGIS_COOLDOWN_SEC = 5.0;
export const GK_DEFLECT_SPEED_MULT = 1.25;
export const GODS_HAND_COOLDOWN_SEC = 7.0;
/**
 * God's Hand timeline: GK raises both arms (RAISE, the fist charges in the sky and
 * the rune builds on the enemy baseline), then launches the hand (LAUNCH). The hand
 * lands TELEGRAPH_SEC after the cast starts; GK stays rooted a beat longer (CAST).
 */
export const GODS_HAND_RAISE_SEC = 0.45;
export const GODS_HAND_LAUNCH_SEC = 0.3;
export const GODS_HAND_TELEGRAPH_SEC = GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC;
export const GODS_HAND_CAST_SEC = GODS_HAND_TELEGRAPH_SEC + 0.25;
/** How long the hand lingers (visual) after it lands */
export const GODS_HAND_LINGER_SEC = 0.6;
export const GODS_HAND_RADIUS = 1.15;
export const GODS_HAND_DAMAGE = 10;
export const GODS_HAND_STUN_SEC = 2.0;
export const GODS_HAND_EDGE_X = 2.75;
/** Edge punch: fist lands at +-3.4 with a 2-unit-wide hitbox (target radius added on top) */
export const GODS_HAND_PUNCH_X = 3.4;
export const GODS_HAND_PUNCH_HALF_WIDTH = 1.0;
export const GODS_HAND_THROW_X = 3.6;
export const GODS_HAND_THROW_SEC = 0.4;
export const GODS_HAND_WALL_DAMAGE = 5;

/** There are no stuns: the 'slowed' debuff (stun-like hits) leaves this share of CURRENT speed: a snail crawl (97% slow) */
export const SLOW_SPEED_MULT = 0.03;
/** Self-casts that used to root (GK cast, Hellfire cast, SoS charge, Witch Doctoring) keep this share (90% slow) */
export const SELF_CAST_SPEED_MULT = 0.1;

/** Witch kit */
export const WITCH_HEX_COOLDOWN_SEC = 1.0;
export const WITCH_HEX_DAMAGE = 15;
export const WITCH_HEX_SPEED = 14;
export const WITCH_HEX_RADIUS = 0.45;
export const WITCH_WINION_COOLDOWN_SEC = 5.0;
/** A Winion that is never killed expires after this long */
export const WINION_LIFESPAN_SEC = 10.0;
/** Summoning a Winion costs Witch this much HP (refused if it would leave her at 0) */
export const WITCH_WINION_HP_COST = 1;
/** Witch E Ritual (toggle): cooldown, started when the Ritual is turned off */
export const WITCH_RITUAL_COOLDOWN_SEC = 3.0;
/** While the Ritual runs it drains Witch this much every WITCH_RITUAL_DRAIN_SEC (never below 1 HP) */
export const WITCH_RITUAL_DRAIN_HP = 1;
export const WITCH_RITUAL_DRAIN_SEC = 2.0;
/** While the Ritual is off Witch regenerates this much every WITCH_REGEN_SEC */
export const WITCH_REGEN_HP = 1;
export const WITCH_REGEN_SEC = 2.0;
/** When the Ritual ends she heals this much per second it ran (rounded down): 10s -> +2 HP */
export const WITCH_RITUAL_END_HEAL_PER_SEC = 0.25;
/**
 * 50% CDR: a Q / W cast while the Ritual runs gets this share of its normal cooldown.
 * Only casts made during the Ritual: cooldowns already running are not touched when
 * it starts or ends.
 */
export const WITCH_RITUAL_CD_MULT = 0.5;
/** Winion: a 1 HP immobile turret summoned this far in front of Witch */
export const WINION_HP = 1;
export const WINION_RADIUS = 0.46;
export const WINION_FORWARD_OFFSET = 1.15;
/**
 * Winions are never replaced: each lives out its lifespan, so W can be spammed. Pre-allocated
 * slots per team (far more than can be alive at once); at the cap a summon is simply declined.
 */
export const WINION_MAX_PER_TEAM = 16;
export const WINION_EYEBALL_DAMAGE = 5;
/** Slow on purpose: you watch it come out, lose it, then it pops back in right before it lands */
export const WINION_EYEBALL_SPEED = 3.0;
export const WINION_EYEBALL_RADIUS = 0.15;
/**
 * Stealth eyeball timeline (straight down the lane, ~10.3 units from the Winion to the
 * enemy baseline at 4 u/s): visible for its first 1.0s, invisible for ~1s, then it pops
 * back into view once it is within REVEAL_DIST of the target's line (~0.35s before impact).
 */
export const WINION_EYEBALL_STEALTH_SEC = 1.0;
export const WINION_EYEBALL_REVEAL_DIST = 1.8;
