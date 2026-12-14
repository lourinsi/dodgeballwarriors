/**
 * Pure logical arena, team, and gameplay constants shared between the
 * simulation engine and 3D presentation layer.
 * Zero React, Three.js, or DOM imports allowed here.
 *
 * Coordinate convention on the (x, z) ground plane (y = 0):
 * - x runs left (-5) to right (+5)
 * - z runs Team 1 / Red (-8) to Team 0 / Blue (+8)
 *
 * Layout: arena -> teams -> match rules -> shared combat (attacks, slows, Winions) ->
 * one section per warrior. Inside a warrior: Q, then W, then E, and every skill lists its
 * cooldown first, then its numbers (damage, duration, speed, size...).
 */

// =====================================================================================
// Arena
// =====================================================================================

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

// =====================================================================================
// Teams
// =====================================================================================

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

// =====================================================================================
// Match rules, timing & feedback
// =====================================================================================

/** Fixed simulation & match rules */
export const SIMULATION_STEP_SEC = 1 / 60;
export const MAX_FRAME_DELTA_SEC = 0.1;
export const MATCH_DURATION_SEC = 60;
/** 3 -> 2 -> 1 -> FIGHT! (each beat = COUNTDOWN_SEC / 3) */
export const COUNTDOWN_SEC = 2.4;

/** First auto-attack (Q) lands this long after FIGHT! */
export const FIRST_ATTACK_DELAY_SEC = 0.45;
/** First auto-cast W (Standard mode) comes this long after FIGHT! */
export const SECONDARY_INITIAL_COOLDOWN_SEC = 2.0;

/** Taunts (both modes) */
export const TAUNT_COOLDOWN_SEC = 2.5;
export const TAUNT_DURATION_SEC = 1.3;

/** Feedback & animation durations (seconds) */
export const HIT_FLASH_DURATION_SEC = 0.22;
export const THROW_ANIM_DURATION_SEC = 0.24;
export const IMPACT_EFFECT_DURATION_SEC = 0.3;

/** Impact freeze durations (seconds) */
export const HITSTOP_HIT_SEC = 0.045;
export const HITSTOP_KO_SEC = 0.14;

/**
 * Game rounding for HP / damage / heals: halves always round UP (7.5 -> 8, 2.5 -> 3), the
 * rest to the nearest whole number. The tiny epsilon absorbs float drift from summed frame
 * times (e.g. 10s of frames adding up to 9.99999...s).
 */
export function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5 + 1e-6);
}

// =====================================================================================
// Shared combat: fighters, the standard throw, classic mode
// =====================================================================================

/** Default fighter & projectile physical parameters */
export const FIGHTER_MAX_HP = 100;
export const FIGHTER_MOVE_SPEED = 8.5;
export const FIGHTER_RADIUS = 0.54;

export const PROJECTILE_SPAWN_Y = 0.65;

/** Shared universal Standard Attack (Q) defaults */
export const STANDARD_ATTACK_DAMAGE = 15;
export const STANDARD_ATTACK_SPEED = 14;
export const STANDARD_ATTACK_RADIUS = 0.45;

export const DODGEBALL_RADIUS = STANDARD_ATTACK_RADIUS;
export const DODGEBALL_REST_Y = 0.45;

/**
 * Classic mode (manual QWER) tuning. CLASSIC_ATTACK_COOLDOWN is only the fallback for a
 * plain Q / W throw of a warrior without its own (every current warrior sets its own).
 */
export const CLASSIC_ATTACK_COOLDOWN = 0.85;
export const CLASSIC_THROW_LOCKOUT = 0.12;

// =====================================================================================
// Shared combat: slows (there are no stuns: every "stun" is the 85% slowed debuff)
// =====================================================================================

/** The 'slowed' debuff (God's Hand, Homing Ball, a blocked Tentacle Slap): an 85% slow */
export const SLOW_SPEED_MULT = 0.15;
/**
 * Hard slow cap: however many slows stack (debuffs, Iron Hide weight, Poop, self-cast
 * crawls), a fighter always keeps at least this share of their base move speed: 97% slow
 * at most.
 */
export const MIN_MOVE_SPEED_MULT = 0.03;
/** Self-casts that crawl instead of rooting (SoS charge) keep this share (85% slow) */
export const SELF_CAST_SPEED_MULT = 0.15;
/**
 * Poop stacks: a permanent slow per stack (25% each), total capped at 75%. Still wired into
 * movement and the HUD, but no current skill applies it.
 */
export const POOP_SLOW_PER_STACK = 0.25;
export const POOP_MAX_STACKS = 4;
export const POOP_MAX_SLOW = 0.75;

// =====================================================================================
// Shared combat: Winions vs ultimate-class shots
// =====================================================================================

/**
 * Ultimate-class shots (Hellfire columns, Boar's raging mud boulder) and the Winion-tough ones
 * (God's Knight's Sacred Sword, Fastboy's Homing Ball) are not stopped by the 1st Winion they
 * destroy: they lose half their damage and are absorbed by the 2nd...
 */
export const ULT_WINION_ABSORB = 2;
/** ...and shrink to this share of their size (width, depth, height) for each Winion they get through */
export const ULT_WINION_SHRINK_MULT = 0.5;

// =====================================================================================
// Boar — Q Mud Throw · W Iron Hide · E Rage
// =====================================================================================

/** Q Mud Throw: a standard mud boulder (15 dmg) */
export const BOAR_MUD_COOLDOWN_SEC = 1.0;

/** W Iron Hide (toggle): the cooldown starts when it shatters */
export const IRON_HIDE_COOLDOWN_SEC = 3.0;
/** Armor that soaks damage (slows / interrupts still land); emptied, it shatters */
export const IRON_HIDE_ARMOR = 15;
/** Boar moves at 50% speed while Iron Hide is on, 70% while it is broken, full speed while toggled off */
export const IRON_HIDE_UP_MOVE_MULT = 0.5;
export const IRON_HIDE_DOWN_MOVE_MULT = 0.7;
/** The moment Iron Hide shatters Boar staggers: an 85% slow for this long */
export const IRON_HIDE_BREAK_SLOW_SEC = 2.0;
export const IRON_HIDE_BREAK_SLOW_MULT = 0.15;

/** E Rage: the cooldown starts when Rage ends (after Boar returns home; 5.0s duration + 3.0s CD) */
export const BOAR_RAGE_COOLDOWN_SEC = 7.0;
/** Rage lasts this long from the press (the dash in counts), then Boar charges home */
export const BOAR_RAGE_DURATION_SEC = 5.0;
/**
 * Damage shield (HP) for the duration; Iron Hide armor, if up, soaks damage before it.
 * Breaking it ends the Rage at once: Boar charges home. While raging he ignores every
 * slow (they pause and come back when he is home).
 */
export const BOAR_RAGE_SHIELD = 20;
/** Raging Boar swells up: body and hitbox this many times larger (dash in, hold, dash home) */
export const BOAR_RAGE_SIZE_MULT = 3;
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
/** Mud ball radius while raging (2x the standard 0.45) */
export const BOAR_RAGE_MUD_RADIUS = 0.9;
/** ...and hits this much harder (15 -> 20) */
export const BOAR_RAGE_MUD_DAMAGE_BONUS = 5;
/**
 * ...and follows the enemy: while they are still ahead of it, a raging boulder bends its
 * sideways speed toward where they stand now, up to this fast (slower than anyone runs,
 * so a sidestep in time still beats it), turning at most this quickly
 */
export const BOAR_RAGE_MUD_SEEK_SPEED = 5;
export const BOAR_RAGE_MUD_SEEK_ACCEL = 30;
/**
 * Boar vs Boar: two raging Boars holding the midline lock up and brawl like wild bears
 * (once per Rage each). Both rage clocks pause; at the end each takes this much damage
 * straight to HP (shields and Iron Hide don't help).
 */
export const BOAR_BRAWL_SEC = 1.5;
export const BOAR_BRAWL_DAMAGE = 20;
/** Each brawler stands this far back from the center line, on its own side */
export const BOAR_BRAWL_GAP_Z = 0.55;

// =====================================================================================
// Sun — Q Solar Orb · W Solar Wind · E Sunray
// =====================================================================================

/** Q Solar Orb */
export const SUN_ORB_COOLDOWN_SEC = 1.0;

/**
 * W Solar Wind: armed like the Divine Aegis. The first enemy ball to enter the field sets it
 * off for SOLAR_WIND_DURATION_SEC; the cooldown starts when the wind dies down.
 */
export const SOLAR_WIND_COOLDOWN_SEC = 4.0;
export const SOLAR_WIND_DURATION_SEC = 3.0;
/** Field radius around Sun's center */
export const SOLAR_WIND_RADIUS = 3.0;
/** Enemy balls inside the field fly at this share of their speed (85% slower) */
export const SOLAR_WIND_SPEED_MULT = 0.15;
/**
 * ...and curve outward toward the sideline at this rate, up to SOLAR_WIND_MAX_TURN_DEG off
 * their line. A ball thrown dead-on still lands on a Sun who stands still (it just takes
 * ~0.7s to get there); one even 0.4 off-center curves past him.
 */
export const SOLAR_WIND_TURN_DEG_PER_SEC = 30;
export const SOLAR_WIND_MAX_TURN_DEG = 60;
/**
 * A Tentacle Slap thrust whose tip is inside the field is skewed outward: its landing lane
 * slides toward the sideline at this speed (the tentacle slants away from Sun). Like a ball,
 * a dead-on slap can still land on a Sun who stands still.
 */
export const SOLAR_WIND_SLAP_SKEW_SPEED = 4.5;
/**
 * Everything caught in the blowing wind (balls, Hellfire columns, a Tentacle Slap) shrinks
 * every SOLAR_WIND_SHRINK_SEC it spends inside: hitbox and model x SOLAR_WIND_SHRINK_MULT per
 * step. It stays that small afterwards.
 */
export const SOLAR_WIND_SHRINK_SEC = 0.25;
export const SOLAR_WIND_SHRINK_MULT = 0.85;
/**
 * Burn threshold: a shrink that leaves something thinner than this (its smallest hitbox
 * half-size, in court units) burns it up on the spot and it is gone. A Winion eyeball
 * burns on its very first shrink; a standard ball after 5 (1.25s in the wind).
 */
export const SOLAR_WIND_BURN_SIZE = 0.22;

/** E Sunray: a steerable beam; cooldown starts when Sunray ends (2.0s channel + 6.0s CD = 8.0s cycle) */
export const SUNRAY_COOLDOWN_SEC = 6.0;
export const SUNRAY_DURATION_SEC = 2.0;
/** Earliest time (s) after casting Sunray that pressing E again can cancel it */
export const SUNRAY_CANCEL_DELAY_SEC = 0.5;
/** Cosmetic: how long the beam takes to shrink back into Sun's mouth when Sunray ends */
export const SUNRAY_END_ANIM_SEC = 0.28;
/** Cosmetic: how long Sun's overhead label ("THE SUN SETS" etc.) stays up after Sunray ends */
export const SUNRAY_END_CAPTION_SEC = 1.5;
export const SUNRAY_TICK_SEC = 0.25;
export const SUNRAY_TICK_DAMAGE = 5;
export const SUNRAY_STEER_SPEED = 7.0;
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
/**
 * A blocked Sunray (Divine Aegis, Flick, Winion) is knocked just off the blocker - its lane
 * slides away until the beam clears their body by SUNRAY_BLOCK_CLEARANCE - in a quick
 * SUNRAY_BLOCK_SLIDE_SEC slide (no damage while it slides). It cannot be steered for
 * SUNRAY_PUSH_LOCK_SEC from the block.
 */
export const SUNRAY_PUSH_LOCK_SEC = 0.45;
export const SUNRAY_BLOCK_SLIDE_SEC = 0.14;
export const SUNRAY_BLOCK_CLEARANCE = 1.0;

// =====================================================================================
// Hentopius — passive Permanent Ink · Q Ink · W Flick · E Tentacle Slap
// =====================================================================================

/** Passive: Ink stacks are permanent (never expire, never used up) and cap here; +1 dmg per stack on every hit */
export const INK_MAX_STACKS = 10;

/** Q Ink: a burst of INK_BURST_COUNT globs every INK_SPIT_COOLDOWN_SEC */
export const INK_SPIT_COOLDOWN_SEC = 3.0;
export const INK_BURST_COUNT = 3;
export const INK_BURST_DELAY_SEC = 0.2;
/** Each glob deals this + 1 per Ink stack the target already has, then adds a stack (1 -> 11) */
export const INK_BASE_DAMAGE = 1;
export const INK_GLOB_SPEED = 15.5;
export const INK_GLOB_RADIUS = 0.65;

/**
 * W Flick is a toggle: once armed it stays ready until the first enemy attack touches
 * Hentopius, which it flicks away (pressing W again disarms it). The cooldown starts on
 * the flick.
 */
export const TENTACLE_DEFLECT_COOLDOWN_SEC = 5.0;
/** A flicked projectile flies 1.25x faster... */
export const TENTACLE_DEFLECT_SPEED_MULT = 1.25;
/** ...and 1.5x larger than it came in */
export const FLICK_SIZE_MULT = 1.5;
/**
 * The ball is batted straight at where the opponent stands at that moment (aimed once, not
 * homing). A flicked ball (or a Divine Aegis parry) ricochets off the side walls this many
 * times.
 */
export const FLICK_MAX_BOUNCES = 4;
/** Length of the flick snap animation */
export const FLICK_ANIM_SEC = 0.34;

/**
 * E Tentacle Slap: the tentacle thrusts straight down his lane (it follows him until it
 * lands) to the far end, then sweeps a fixed length toward where the enemy stands at that
 * moment (picked once: no homing), then slithers home. No slow, no interrupt.
 * The cooldown starts when the tentacle finishes (2.15s whip + 4.85s CD = 7.0s cycle).
 */
export const TENTACLE_SLAP_COOLDOWN_SEC = 4.85;
/** Thrust contact damage */
export const TENTACLE_SLAP_DAMAGE = 10;
/** The sweep is a second attack: it hits for this even when the thrust already landed */
export const TENTACLE_SWEEP_DAMAGE = 5;
/** Thrust out to the far end (a slow, readable wind-out) */
export const TENTACLE_WHIP_APEX_SEC = 0.85;
/** Sideways sweep along the far end, from the landing lane toward the enemy */
export const TENTACLE_SWEEP_SEC = 0.45;
/** Slither home after the sweep */
export const TENTACLE_RETRACT_SEC = 0.85;
/** Whole slap, wind-out to home */
export const TENTACLE_WHIP_SEC = TENTACLE_WHIP_APEX_SEC + TENTACLE_SWEEP_SEC + TENTACLE_RETRACT_SEC;
/** The sweep always slides this far from the landing lane (stopping at the court edge) */
export const TENTACLE_SWEEP_LENGTH = 3.0;
/** Lane half-width of the thrust (target radius is added on top) */
export const TENTACLE_SLAP_HALF_WIDTH = 0.85;
/** Half-thickness of the sweeping tentacle body (target radius is added on top) */
export const TENTACLE_SWEEP_HALF_WIDTH = 0.45;
/**
 * Winions vs the thrust, like Hellfire: the 1st one in the lane dies and the thrust goes on at
 * half damage (halves round up); the 2nd one dies and stops it there (no sweep). Winions only
 * block the initial thrust: once it sweeps, they cannot block or weaken it
 */
export const TENTACLE_WINION_ABSORB = 2;
export const TENTACLE_WINION_DAMAGE_MULT = 0.5;
/** Hentopius is slowed (the slowed debuff) this long when his Tentacle Slap is parried by a Flick or blocked by a shield */
export const TENTACLE_BLOCKED_STUN_SEC = 2.0;

// =====================================================================================
// Fastboy — Q Dash Ball · W Homing Ball · E Speed of Sound
// =====================================================================================

/** Q Dash Ball (Speed of Sound swaps in SOS_Q_INTERVAL_SEC while it lasts) */
export const FASTBOY_DASH_BALL_COOLDOWN_SEC = 1.0;

/** W Homing Ball: slow before the midline, surges + homes for HOMING_WINDOW_SEC after, then slow again */
export const FASTBOY_HOMING_COOLDOWN_SEC = 5.0;
/** On hit: the slowed debuff for this long */
export const HOMING_STUN_SEC = 2.0;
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
export const FASTBOY_SOS_COOLDOWN_SEC = 3.0;
/**
 * Hold E up to this long (it fires by itself at the cap): Speed of Sound lasts as many
 * seconds as E was held
 */
export const SOS_CHANNEL_MAX_SEC = 3.0;
/** Let go before this and nothing happens (no cooldown): a "hold at least 1 second" hint shows */
export const SOS_MIN_CHANNEL_SEC = 1.0;
/** How long that hint stays up */
export const SOS_TOO_SHORT_HINT_SEC = 1.6;
/** Classic: seconds a "can't use that right now" line stays over a fighter who pressed a gated skill */
export const SKILL_DENIED_HINT_SEC = 1.4;
export const SOS_MOVE_MULT = 1.85;
/** Dash Balls during Speed of Sound: thrown this often, this fast, for this much (Ink still adds on top) */
export const SOS_Q_INTERVAL_SEC = 0.22;
export const SOS_Q_SPEED = 28;
export const SOS_Q_DAMAGE = 5;
/** After the supersonic run ends Fastboy cramps up: 85% slower (stacks with other slows) for this long */
export const SOS_CRAMP_SEC = 3;
export const SOS_CRAMP_SLOW_MULT = 0.15;

// =====================================================================================
// Cat — Q Double Paw · E Cat Leap (no W)
// =====================================================================================

/** Q Yarn Ball (auto-throw cycle; each cycle is a 2-ball Double Paw volley) */
export const CAT_YARN_COOLDOWN_SEC = 1.0;
/** Double Paw follow-up spacing */
export const DOUBLE_PAW_DELAY_SEC = 0.18;
/** Classic mode: Cat has no W skill, so Q and W are both plain yarn throws */
export const CAT_CLASSIC_Q_COOLDOWN_SEC = 0.85;
export const CAT_CLASSIC_W_COOLDOWN_SEC = 0.85;

/** E Cat Leap: refreshes the Q and W throw cooldowns on take-off; cooldown starts on landing (0.85s leap + 3.15s CD = 4.0s cycle) */
export const CAT_LEAP_COOLDOWN_SEC = 3.15;
export const CAT_LEAP_PEAK_HEIGHT = 3.2;

// =====================================================================================
// Demzo — Q Ember Toss · W Soul Siphon · E Hellfire Firestorm
// =====================================================================================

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
export const SIPHON_AUTO_RANGE = 2.5;
export const DEMZO_GRAB_SEC = 0.25;
/** Digesting: only Soul Siphon itself waits it out */
export const DEMZO_DIGEST_SEC = 2.0;

/** E Hellfire Firestorm: cooldown starts when the cast finishes (1.5s cast + 5.5s CD = 7.0s cycle) */
export const HELLFIRE_COOLDOWN_SEC = 5.5;
/** Demzo spews the firestorm this long (no slow: he moves and casts Q / W freely) */
export const HELLFIRE_CAST_SEC = 1.5;
export const HELLFIRE_TICK_DAMAGE = 5;
export const HELLFIRE_TICK_SEC = 0.25;
/** Very slow creep: ~6s from baseline to baseline */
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
export const HELLFIRE_END_GAP_FIGHTERS = 1.8;
/** Lane spacing once fully spread: column width + a gap of 2.2 fighter widths (~3.8) */
export const HELLFIRE_END_SPACING =
  2 * HELLFIRE_END_HALF_WIDTH + HELLFIRE_END_GAP_FIGHTERS * 2 * FIGHTER_RADIUS;

// =====================================================================================
// God's Knight — Q Sacred Sword · W Divine Aegis · E God's Hand
// =====================================================================================

/** Q Sacred Sword */
export const GK_SWORD_COOLDOWN_SEC = 2.0;
/** Its first hit in flight deals this... */
export const GK_SWORD_HIT_DAMAGE = 10;
/** ...after that (and once planted) 5 damage, at most once per second of contact (5 dps) */
export const GK_SWORD_TICK_DAMAGE = 5;
export const GK_SWORD_TICK_SEC = 1.0;
export const GK_SWORD_SPEED = 10.5;
/** Hitbox radius; the drawn sword scales with it (the model is built for 0.52) */
export const GK_SWORD_RADIUS = 0.5;
/** Sword plants upright once |z| reaches this (just behind the target baseline)... */
export const GK_SWORD_STICK_Z = 6.5;
/** ...and stays planted this long */
export const GK_SWORD_GROUND_SEC = 1.5;

/** W Divine Aegis: the cooldown starts when the shield drops */
export const GK_AEGIS_COOLDOWN_SEC = 5.0;
/**
 * Active parry: the shield stays up until the first hit, then keeps parrying everything
 * for this long (from that first hit)...
 */
export const GK_PARRY_SEC = 2.0;
/**
 * ...or until it has blocked this many hits, whichever comes first (the opening hit counts;
 * every parried ball / Hellfire column, blocked Tentacle Slap or Sunray block is one hit)
 */
export const GK_PARRY_MAX_HITS = 3;
export const GK_DEFLECT_SPEED_MULT = 1.0;
/**
 * A parried ball is launched diagonally across the court, away from the side GK stands on
 * (dead center: away from where it struck the shield), and bounces off the side walls.
 * Angle from straight ahead = BASE + EDGE x (how far out GK stands) + OFFSET x (how far
 * off-center it struck).
 */
export const GK_PARRY_BASE_DEG = 22;
export const GK_PARRY_EDGE_DEG = 28;
export const GK_PARRY_OFFSET_DEG = 8;

/** E God's Hand: cooldown starts when the cast finishes (0.7s cast + 4.3s CD = 5.0s cycle) */
export const GODS_HAND_COOLDOWN_SEC = 4.3;
export const GODS_HAND_DAMAGE = 10;
/** On hit: the slowed debuff for this long (and it interrupts channels) */
export const GODS_HAND_STUN_SEC = 2.0;
/**
 * Timeline: GK raises both arms (RAISE, the fist charges in the sky and the rune builds on
 * the enemy baseline), then launches the hand (LAUNCH). The hand lands TELEGRAPH_SEC after
 * the cast starts; his Q / W wait a beat longer (CAST). He keeps moving at full speed.
 */
export const GODS_HAND_RAISE_SEC = 0.25;
export const GODS_HAND_LAUNCH_SEC = 0.2;
export const GODS_HAND_TELEGRAPH_SEC = GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC;
export const GODS_HAND_CAST_SEC = GODS_HAND_TELEGRAPH_SEC + 0.25;
/** How long the hand lingers (visual) after it lands */
export const GODS_HAND_LINGER_SEC = 0.6;
export const GODS_HAND_RADIUS = 1.15;
export const GODS_HAND_EDGE_X = 2.75;
/** Edge punch: fist lands at +-3.4 with a 2-unit-wide hitbox (target radius added on top) */
export const GODS_HAND_PUNCH_X = 3.4;
export const GODS_HAND_PUNCH_HALF_WIDTH = 1.0;
export const GODS_HAND_THROW_X = 3.6;
export const GODS_HAND_THROW_SEC = 0.4;
export const GODS_HAND_WALL_DAMAGE = 5;

// =====================================================================================
// Witch — passive Winion Guard · Q Hex Bolt · W Summon Winion · E Ritual
// =====================================================================================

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
/** Each Winion's stealth eyeball */
export const WINION_EYEBALL_DAMAGE = 5;
/** Slow on purpose: you watch it come out, lose it, then it pops back in right before it lands */
export const WINION_EYEBALL_SPEED = 3.0;
export const WINION_EYEBALL_RADIUS = 0.15;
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
export const WITCH_RITUAL_COOLDOWN_SEC = 2.0;
/**
 * 50% CDR: a Q / W cast while the Ritual runs gets this share of its normal cooldown.
 * Only casts made during the Ritual: cooldowns already running are not touched when
 * it starts or ends.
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
