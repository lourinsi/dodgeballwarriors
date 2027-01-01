/**
 * Pure TypeScript types for the authoritative Dodge Ball Warriors engine.
 * Zero React, Three.js, or DOM imports allowed here.
 */

import type { CourtGeometry } from './court';
import type { ConcreteMapId, MapId } from './maps';
import type { GameSimulation } from './simulation';
import type {
  FighterHookSummary,
  SkillEntitySnapshot,
  SkillEntityTag,
  SkillHooksSnapshot,
  SkillSlot,
} from './skillEntity';

export type {
  FighterHookSummary,
  SkillEntitySnapshot,
  SkillEntityTag,
  SkillHooksSnapshot,
  SkillSlot,
};

export type Team = 0 | 1;

/**
 * A fighter's slot in the match (its index in `fighters`). 1v1: slot 0 is Team 0 and slot 1 is Team 1,
 * so a slot always equals its team. 2v2 adds slot 2 (Team 0's second warrior) and slot 3 (Team 1's):
 * team = slot % 2, Team A = slots [0, 2], Team B = slots [1, 3].
 */
export type FighterId = number;

/** 1v1 (one warrior a side) or 2v2 (two a side on a wider court) */
export type MatchFormat = '1v1' | '2v2';

/** Who drives a fighter slot: the AI, or local player 1 / player 2 */
export type SlotController = 'ai' | 'p1' | 'p2';

/** Standard = auto-attacks + 1 Ultimate. Classic = manual Q / W throws, E ultimate. */
export type GameplayMode = 'standard' | 'classic';

/** `PlayerInput.taunt` value meaning "play the next taunt in the cycle" */
export const TAUNT_CYCLE = -1;

export interface PlayerInput {
  /** Horizontal movement intent in world X (-1 = -X, +1 = +X) */
  moveX: number;
  /** The warrior's Ultimate (Space / E) */
  ult: boolean;
  /** Taunt to play: null = none, TAUNT_CYCLE = next in cycle, >= 0 = taunt index */
  taunt: number | null;
  /** Classic mode only: manual Q throw */
  q: boolean;
  /** Classic mode only: manual W quick throw */
  w: boolean;
}

export type FighterStatusType = 'invulnerable' | 'slowed' | 'stunned';

/**
 * One part of a multi-part skill, for the sim-only ablations of `npm run skills -- --subskills`
 * (GameSimulationOptions.disabledSubSkills). Every part is always on in a real match, and none of this is
 * match state: snapshots and the netcode never carry it. What each one leaves out, switched off:
 */
export type SubSkillId =
  /** Solar Wind stores no Burnt Solar Orb for a shot it burns up (it still blocks and burns it) */
  | 'sun_burnt_orbs'
  /** Sunray stores no counter-orbs (Q's cooldown still runs through it as if it did) */
  | 'sun_sunray_orbs'
  /** No orb ever fuses: a full ring takes no more orbs, whatever is on it, and Q stays ready (Burnt and Sunray ones as ever) */
  | 'sun_fused_orbs'
  /** The hand-thrown Solar Orb never leaves his hand (its cooldown still runs, for Sunray's counter-orbs) */
  | 'sun_neutral_orb'
  /** Sunray's beam harms nothing: no fighter, Mr. Eyeball, Bone Wall or Skeleton */
  | 'sun_sunray_beam_dmg'
  /** A Skeleton Ball takes no HP off the fighter it hits (its Skeleton and skulls as ever) */
  | 'skelly_ball_direct_dmg'
  /** A Skeleton Ball never leaves its first-life Skeleton, whatever stops it */
  | 'skelly_q_skeletons'
  /** A Skeleton Ball shattering on a back wall drops no Skull Marker */
  | 'skelly_backwall_skulls'
  /** A Bone Wall leaves no Skeletons, broken or timed out */
  | 'skelly_bone_wall_skeletons'
  /** Requiem pops no Skeletons out of standing Bone Walls */
  | 'skelly_requiem_wall_pop'
  /** Soul Siphon stacks don't enlarge Ember Toss or Hellfire Firestorm */
  | 'demzo_siphon_attack_scale'
  /** Soul Siphon heals nothing, off a meal or a gulped Sunray */
  | 'demzo_siphon_heal'
  /** Hellfire Firestorm leaves no lingering burn, on fighters or Bone Walls */
  | 'demzo_firestorm_burn'
  /** Divine Aegis destroys the shots it blocks */
  | 'gk_aegis_reflect'
  /** God's Hand only deals its damage (an edge punch's wall slam included): no stun, throw or interrupt */
  | 'gk_hand_cc'
  /** Ritual neither speeds Hex Bolt up nor aims it */
  | 'witch_ritual_q_amp'
  /** Mr. Eyeball's shots take no HP off the fighter they hit */
  | 'witch_eyeball_dmg'
  /** Rage comes without its damage shield (the HP it is worth: Rage heals nothing) */
  | 'boar_rage_heal'
  /** Rage's Mud Puddles slow nobody (its only crowd control) */
  | 'boar_rage_cc'
  /** Cat Leap's Yarn Patch doesn't slow (its only crowd control: it stuns nobody); it still burns */
  | 'cat_leap_stun'
  /** Cat Leap dodges nothing, so it heals nothing either */
  | 'cat_leap_utility'
  /** Flick destroys the shots it blocks */
  | 'hentopius_flick_reflect'
  /** Dash Ball throws nothing (its cooldown still runs), during Speed of Sound too */
  | 'fastboy_dash_ball_proj'
  /** Quick Step's Volt Ball takes no HP off the fighter it hits */
  | 'fastboy_quick_step_dmg';

/**
 * What a skill actually does on the court, shown on Warrior Select and used for match stats:
 * only 'projectile' skills count as thrown projectiles; every other active cast is a Special.
 *  projectile - flies across the court (balls, embers, swords, Hellfire columns...)
 *  melee      - a reaching body attack (Tentacle Slap)
 *  beam       - a steerable channelled ray (Sunray)
 *  breath     - a slow wall of fire creeping down the court (Hellfire)
 *  strike     - lands from above at a spot (God's Hand)
 *  defense    - armor, parries, absorbs, deflecting fields
 *  summon     - puts a unit on the court (Winion)
 *  buff       - a self power-up stance or field (Rage, Ritual, Speed of Sound)
 *  mobility   - movement / evasion (Cat Leap)
 */
export type AttackType =
  | 'projectile'
  | 'strike'
  | 'defense'
  | 'summon'
  | 'buff'
  | 'mobility'
  | 'channeling'
  | 'regen'
  | 'dps';

/** 'lingering' = damage-over-time ticks (Sunray beam) */
/** 'lingering' = Sunray ticks, 'burn' = Hellfire ticks */
export type DamageType = 'standard' | 'lingering' | 'burn';

/** Vs AI opponent picker: 'random' (re-rolled every match) or a specific warrior id */
export type OpponentChoice = 'random' | (string & {});

/** Parrier/reflector source for visual ownership feedback (strictly render-only metadata) */
export type ReflectSource = 'aegis' | 'flick';

/** On-hit side effects carried by a projectile */
export type ProjectileEffect = 'poop';

/** Boar's Iron Hide: off, shield up (blocks the next hit's damage), or broken (reforming) */
export type HideState = 'off' | 'up' | 'broken';

/**
 * What Skelly Belly's Requiem is doing (see skellyRequiemStateOf):
 * reviving = Skull Markers are left to raise; commanding = none left, but his skeletons are out;
 * empty = nothing to raise and nobody to command
 */
export type SkellyRequiemState = 'reviving' | 'commanding' | 'empty';

/** Lifecycle state of a Skeleton's dropped Skull Marker */
export type SkullState = 'transitioning' | 'skull' | 'burning' | 'cremated';

/**
 * Kind of a Sun orbiting counter-orb: Burnt from a Solar Wind projectile burn (`W`), golden from a Sunray Q
 * cooldown (`Q`), or Fused out of one of each as soon as both are in orbit (sunFusionIndex)
 */
export type SunOrbOrigin = 'solar_wind_w' | 'sunray_q' | 'fused';

export type FighterStatuses = Record<FighterStatusType, number>;

export interface FighterLoadout {
  Q: string;
  W: string | null;
  E: string;
}

export interface WarriorLoadoutEntry {
  readonly skillId: string;
  readonly name: string;
  readonly slot: SkillSlot;
  readonly attackType: AttackType;
  readonly maxCooldown: number;
  readonly tags: readonly SkillEntityTag[];
  readonly usesSkillEntity: boolean;
}

export interface WarriorLoadout {
  readonly Q: WarriorLoadoutEntry;
  readonly W: WarriorLoadoutEntry | null;
  readonly E: WarriorLoadoutEntry;
}

/**
 * Read-only legacy compatibility getters backed by `SkillEntityManager` (non-enumerable on
 * `FighterState` instances so zero warrior-body booleans/timers are stored or serialized for
 * the 4 Pass 1 migrated skills, while unmigrated callers keep working seamlessly).
 */
export interface FighterLegacySkillCompatGetters {
  readonly aegisActive: boolean;
  readonly gkShieldUp: boolean;
  readonly gkParryTimer: number;
  readonly gkParryHits: number;
  readonly gkParrySwingTimer: number;
  readonly gkParrySwingDirX: number;
  readonly gkParrySwingDirZ: number;
  readonly gkCastTimer: number;
  readonly gkHandActive: boolean;
  readonly gkHandAge: number;
  readonly gkHandX: number;
  readonly gkHandZ: number;
  readonly gkHandEdge: -1 | 0 | 1;
  readonly gkHandResolved: boolean;
  readonly gkHandHit: boolean;
  readonly tentacleFlickArmed: boolean;
  readonly tentacleFlickTimer: number;
  readonly tentacleFlickDir: number;
  readonly tentacleWhipTimer: number;
  readonly tentacleWhipDuration: number;
  readonly tentacleWhipResolved: boolean;
  readonly tentacleWhipHit: boolean;
  readonly tentacleSweepHit: boolean;
  readonly tentacleWhipBlockedAt: number;
  readonly tentacleWinionsKilled: number;
  readonly tentacleWallPassedId: number;
  readonly tentacleLaneX: number;
  readonly tentacleTargetZ: number;
  readonly tentacleSweepDir: number;
  readonly tentacleTipX: number;
  readonly tentacleWindSkew: number;
  readonly tentacleWindSide: number;
  readonly tentacleSizeMult: number;
  readonly tentacleWindShrinkTimer: number;
}

export interface FighterCoreState {
  /** Slot in `fighters` (equals `team` in 1v1; see FighterId) */
  id: FighterId;
  team: Team;
  warriorId: string;
  loadout: FighterLoadout;
  x: number;
  /** Vertical height above the court floor (0 on ground, > 0 while airborne) */
  y: number;
  z: number;
  vx: number;
  /** -1 for Team 0 (+Z throwing toward -Z), +1 for Team 1 (-Z throwing toward +Z) */
  facingZ: -1 | 1;
  hp: number;
  maxHp: number;
  moveSpeed: number;
  radius: number;
  jumpTimer: number;
  jumpDuration: number;
  tauntTimer: number;
  tauntText: string | null;
  tauntCount: number;
  throwHand: 1 | -1;
  /** Classic mode manual-throw state */
  qCooldown: number;
  wCooldown: number;
  throwLockout: number;
  /** Classic mode: a throw pressed during the stagger window fires once it clears */
  queuedThrow: 'q' | 'w' | null;
  tauntCooldown: number;
  /** Boar W Iron Hide: up (blocks the next hit's damage; slows / interrupts still land), broken (cooling down) or off; Poop slow stacks */
  hideState: HideState;
  poopStacks: number;
  /** Boar: seconds toward the next regen tick (only while Iron Hide is not on) */
  regenTimer: number;
  /** Boar E Rage: seconds left (counted from the press), dash phases, remaining damage shield */
  boarRageTimer: number;
  /** Charging to the midline: immune to all damage, slows and knockbacks */
  boarDashingMid: boolean;
  /** Charging back to the baseline after Rage: immune as well */
  boarDashingHome: boolean;
  boarRageShield: number;
  /** Boar vs Boar midline brawl: seconds left, meeting x, and whether this Rage already brawled */
  boarBrawlTimer: number;
  boarBrawlX: number;
  boarBrawled: boolean;
  /** 2v2 only: the enemy Boar slot this one is locked in a brawl with (unset in 1v1 and out of a brawl) */
  boarBrawlWith?: FighterId;
  /** After Rage: seconds he stays swollen once home (overhead gag line; count picks the line) */
  boarSwellTimer: number;
  boarSwellCount: number;
  /**
   * Sun: Solar Wind armed (waiting for an enemy ball to enter the field), and seconds left
   * on the active wind (0 = armed and waiting). The cooldown starts when the wind ends.
   */
  sunWindArmed: boolean;
  sunWindTimer: number;
  /**
   * Sun: orbiting counter-orbs (0..SUN_COUNTER_ORB_MAX) from Sunray Q cooldowns (`'sunray_q'`) or
   * Solar Wind projectile burns (`'solar_wind_w'`); one of each fuse at once into a single
   * `'fused'` one. While Sunray channels triggers are paused; once Sunray ends they are armed and
   * retaliate via true slingshot straight-ahead release on Solar Wind intercepts or direct enemy HP
   * damage: Fused Orbs first, then Burnt, then Sunray ones.
   */
  sunOrbCount: number;
  /** Sun: ordered origins of the currently orbiting counter-orbs (oldest first; length === sunOrbCount) */
  sunOrbs: SunOrbOrigin[];
  /**
   * Sun: where each of those orbs sits on the ring, index for index with `sunOrbs`: one of
   * SUN_COUNTER_ORB_MAX evenly spaced places turning with `sunOrbAngle` (sunOrbSlotAngle). An orb keeps
   * its place for as long as it orbits, whichever others come and go.
   */
  sunOrbSlots: number[];
  /** Sun: internal fire cooldown (s) between counter-orb launches */
  sunOrbIcdTimer: number;
  /** Sun: deterministic orbit phase angle (rad) shared between simulation and 3D visuals */
  sunOrbAngle: number;
  /**
   * Fastboy: Quick Step armed (waiting for an enemy attack to reach him; it then blinks him sideways
   * and fires a Volt Ball, and the cooldown starts)
   */
  quickStepArmed: boolean;
  /**
   * 2v2 only: remaining cooldown on the borrowed reactive Quick Step granted by a living teammate
   * Fastboy while in Active Speed of Sound (0 = ready; unset in 1v1 and outside Active SOS)
   */
  sosAllyQuickStepCooldown?: number;
  /** Demzo: Soul Siphon armed (waiting for something to eat within reach) */
  demzoSiphonArmed: boolean;
  /**
   * Pre-cast arm toggle, per slot (W / E): seconds before that key may toggle again
   * (ARM_TOGGLE_COOLDOWN_SEC), whether its skill was armed at the end of the last input pass,
   * and a latch held from an unarm until the key is released (holding it never re-arms)
   */
  wArmToggleTimer: number;
  eArmToggleTimer: number;
  wArmedLast: boolean;
  eArmedLast: boolean;
  wArmHoldLatch: boolean;
  eArmHoldLatch: boolean;
  /** Sun: Sunray channel remaining, beam lane x, and time to the next damage tick */
  sunrayTimer: number;
  sunrayX: number;
  sunrayTickTimer: number;
  /** Sunray: this cast's beam length from Sun's center, locked in as it went off (getSunrayLength); 0 with no cast on */
  sunrayLength: number;
  /** Sunray: blocking Bone Wall or Winion and distance from the beam start to its front */
  sunrayWallId: number;
  sunrayWallDistance: number;
  sunrayWinionId: number;
  sunrayWinionDistance: number;
  /** Sun: cosmetic beam shrink-to-mouth timer after Sunray ends, overhead caption timer, and end counter */
  sunrayEndTimer: number;
  sunrayEndCaptionTimer: number;
  sunrayEndCount: number;
  /** Sun: beam knocked off a blocker - no steering while this runs */
  sunrayPushTimer: number;
  /** Sun: the blocked beam's quick slide off the blocker (time left, from / to lane x) */
  sunraySlideTimer: number;
  sunraySlideFromX: number;
  sunraySlideToX: number;
  /** Ink stacks on this fighter: permanent (never expire or get used up), max 10; every hit on it deals +1 per stack */
  inkStacks: number;
  /** Boar's Rage: how many Ink stacks it holds the slow of off (those he had as he pressed it; not their damage) */
  inkSlowHeld: number;
  /**
   * Sunray's per-target ramp on this fighter: the enemy Sun's ticks that have landed on it in the
   * current cast. Its next tick there deals sunrayTickDamage(sunrayStacks) (3, 3, 4, 4, 5, 5...),
   * then adds one. 0 until that beam ticks on it (sweeping anything else, or empty court, never
   * ramps it); cleared when that cast ends, cancelled or cut, and on a KO
   */
  sunrayStacks: number;
  /** Hentopius Q Ink: follow-up globs of the burst still queued, and time to the next */
  inkBurstRemaining: number;
  inkBurstTimer: number;
  /** Fastboy after Speed of Sound: cramp (SOS_CRAMP_SLOW_MULT slow) left, and how many cramps so far (rotates the caption) */
  sosCrampTimer: number;
  /** Boar Iron Hide: armor left (soaks damage while the hide is on; kept while toggled off) */
  hideArmor: number;
  /** Boar: his match gives the armor bonus (2v2 only: boarArmorBonusApplies); unset otherwise */
  boarArmorBonus?: true;
  /** Boar: the stagger (IRON_HIDE_BREAK_SLOW_MULT slow, currently 0s / disabled) left after Iron Hide shattered */
  hideBreakSlowTimer: number;
  sosCrampCount: number;
  /** Fastboy: Speed of Sound remaining */
  speedOfSoundTimer: number;
  /** Fastboy E channel: holding (rooted, cannot cast) and seconds charged so far */
  sosChanneling: boolean;
  sosCharge: number;
  /** Fastboy let go of E before SOS_MIN_CHANNEL_SEC: seconds left on the "hold at least 1 second" hint */
  sosTooShortTimer: number;
  /**
   * Classic: pressed a skill whose cast gate said no (e.g. Soul Siphon with nothing in reach):
   * seconds left on the overhead line, and the gate's reason ('too_far', 'full', ...)
   */
  skillDeniedTimer: number;
  skillDeniedReason: string;
  /** Demzo: souls eaten (size + hitbox growth), digestion lock, and the arm-grab target */
  siphonStacks: number;
  demzoDigestTimer: number;
  demzoGrabTimer: number;
  demzoGrabX: number;
  demzoGrabZ: number;
  /** Demzo W vs Sunray: channeling the enemy beam directly into his mouth */
  demzoGulpingSunray: boolean;
  /** 2v2 only: the enemy Sun slot whose beam this Demzo is gulping (unset in 1v1 and out of a gulp) */
  demzoGulpSunSlot?: FighterId;
  /** Seconds spent in the current Sunray Gulp channel (0 when not gulping) */
  demzoGulpTime: number;
  /** World-space mouth anchor coordinates (x, y, z) where a grabbed Sunray terminates */
  demzoMouthX: number;
  demzoMouthY: number;
  demzoMouthZ: number;
  /** Demzo E: rooted while spewing the Hellfire Firestorm */
  demzoHellfireCastTimer: number;
  /** Shared Hellfire burn tick on this fighter (one 10-dmg tick per 0.5s across a volley) */
  hellfireTickTimer: number;
  /** In an enemy Hellfire column this tick (any number of them), invulnerable or not: no burn runs, one starts on the way out */
  inHellfire: boolean;
  /** The one Hellfire burn on this fighter (never stacked): seconds left (0 = none) and until its next tick */
  hellfireBurnTimer: number;
  hellfireBurnTickTimer: number;
  /**
   * Whose Hellfire burns this fighter (the column's current owner: a parried one's is whoever parried it),
   * by fighter slot (their team too in 1v1, where a slot is its team)
   */
  hellfireBurnOwnerTeam: FighterId;
  /**
   * Cat E: her Tangled Yarn Patch (one at a time). The lob is in the air while yarnLobTimer > 0
   * (from yarnLobFrom* at the top of her leap to yarnPatchX / Z); then the patch lies there for
   * yarnPatchTimer seconds. yarnPatchSeq counts her lobs (a new one replaces the old patch).
   */
  yarnLobTimer: number;
  yarnLobFromX: number;
  yarnLobFromY: number;
  yarnLobFromZ: number;
  yarnPatchTimer: number;
  yarnPatchX: number;
  yarnPatchZ: number;
  yarnPatchSeq: number;
  /** ...and the enemy's time inside it toward the next 1-HP burn tick */
  yarnPatchBurnTimer: number;
  /** Standing in an enemy Cat's Tangled Yarn Patch this tick: slowed (CAT_YARN_PATCH_SLOW_MULT) */
  yarnTangled: boolean;
  /** Standing in an enemy Boar's Mud Puddle this tick: slowed (BOAR_MUD_PUDDLE_SLOW_MULT) */
  inMudPuddle: boolean;
  /** Witch E: a persistent Cursed Ritual Circle is still on the floor */
  witchRitualActive: boolean;
  witchRitualX: number;
  witchRitualZ: number;
  /** Seconds remaining before the Cursed Ritual Circle expires */
  witchRitualTime: number;
  /** Seconds counted toward the next drain (due at WITCH_RITUAL_DRAIN_SEC) while Witch is inside the circle: witchRitualEntryClock */
  witchTickTimer: number;
  /**
   * 2v2 only: the same drain clock for her teammate while the circle buffs them (they pay their share
   * of its HP; reset with each new circle). Unset in 1v1
   */
  witchAllyDrainTimer?: number;
  /** Share of the normal cooldown the last Q / W cast got - sizes the HUD rings */
  qCdMult: number;
  wCdMult: number;
  /**
   * Skelly Belly E Requiem (toggle): aura farming at REQUIEM_SPEED_MULT speed, arms spread wide (no Q / W;
   * revives 1 skull every REQUIEM_REVIVE_INTERVAL_SEC; allied skeletons REQUIEM_SKELETON_SPEED_MULT times
   * as fast). The stance only: its effects run while requiemInEffect (this, or the arms' linger after)
   */
  skellyRequiem: boolean;
  /**
   * Requiem time left until the next skull revive. It counts down only while Requiem is in effect (ON or
   * lingering), keeps its progress otherwise, and waits at 0 for a skull to raise
   */
  skellyReviveTimer: number;
  /** Seconds the current Requiem has been running */
  skellyRequiemTime: number;
  /**
   * Seconds Q / W stay locked after Requiem ends (REQUIEM_QW_UNLOCK_SEC) while his arms come down. The
   * same window is Requiem's linger: all it does for his side stays in effect until this runs out
   * (requiemInEffect), and a KO clears it
   */
  skellyHandsLockTimer: number;
  /** Requiems started this match (picks each one's opening overhead bark) */
  skellyRequiemCount: number;
  /**
   * Requiem's one spawner (GameSimulation.updateRequiemSpawner): while his Requiem is in effect, the one
   * planted or persistent attack of his side closest to the enemy's baseline pops a Skeleton every
   * REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC. Seconds of it left before the next pop: it runs only while a
   * spawner is bound (and Requiem in effect), keeping its progress across toggles, swaps and stretches
   * with nothing bound, and never starts ready (REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC to begin with)...
   */
  skellyRequiemPopTimer: number;
  /** ...the side the next one pops out on: -1 = his left, 1 = his right (his left first, then alternating)... */
  skellyRequiemPopSide: number;
  /** ...and the spawner bound this tick: its kind (null = none)... */
  skellyRequiemSpawner: RequiemSpawnerKind | null;
  /** ...its id (a Bone Wall's, a projectile's or a Winion's id; the Cat's or the Sun's fighter slot)... */
  skellyRequiemSpawnerId: number;
  /**
   * ...where it stands, kept inside the side walls and the baselines (its Skeletons pop out beside it;
   * left as it was once none is bound, for the renderer's fade)...
   */
  skellyRequiemSpawnerX: number;
  skellyRequiemSpawnerZ: number;
  /** ...and its half width across the court: they pop out just past it (requiemPopSpot) */
  skellyRequiemSpawnerHalfWidth: number;
  /** Being thrown across the court by God's Hand (ends in a wall slam) */
  knockbackTimer: number;
  knockbackFromX: number;
  knockbackTargetX: number;
  /** 2v2 only: the God's Knight slot whose God's Hand threw this fighter (who the wall slam credits) */
  knockbackBySlot?: FighterId;
  /** Edge detection for toggle ultimates (Iron Hide: one flip per press) */
  ultWasDown: boolean;
  /** Edge detection for the toggle W (one flip per press) */
  wWasDown: boolean;
  /** Edge detection for Q (Classic: one "can't" line per press while Q is locked) */
  qWasDown: boolean;
  /** Counts down to the next automatic attack cycle */
  attackTimer: number;
  /** Seconds between automatic attack cycles */
  attackInterval: number;
  /** Follow-up shots still queued in the current cycle (multi-shot innates) */
  burstShotsRemaining: number;
  burstDelayTimer: number;
  ultCooldown: number;
  ultMaxCooldown: number;
  hitFlashTimer: number;
  throwAnimTimer: number;
  statuses: FighterStatuses;
  /** Per-match battle highlights for the post-match summary */
  hitsLanded: number;
  dodgesCount: number;
  damageDealt: number;
  /** Projectiles launched (balls, globs, swords, Winion eyeballs; not Hellfire, a Special) */
  projectilesThrown: number;
  /** Non-projectile active casts: W / E skills whose attackType is not 'projectile' */
  specialsUsed: number;
}

export type FighterState = FighterCoreState & FighterLegacySkillCompatGetters;

export interface FighterHud {
  team: Team;
  warriorId: string;
  warriorName: string;
  hp: number;
  maxHp: number;
  ultCooldown: number;
  ultMaxCooldown: number;
  qCooldown: number;
  wCooldown: number;
  tauntCooldown: number;
  ultName: string;
  ultShortLabel: string;
  ultIcon: string;
  /** Ultimate is the invulnerable leap (AI dodges with it) */
  ultLeap: boolean;
  wIcon: string;
  /** Ultimate currently in effect (airborne leap) */
  ultActive: boolean;
  hideState: HideState;
  poopStacks: number;
  /** Fighter is actively regenerating HP over time (e.g., Demzo gulping a Sunray while below max HP; never Boar) */
  regenerating: boolean;
  /** Boar Rage: running (dashes included), seconds left, remaining damage shield */
  boarRaging: boolean;
  boarRageLeft: number;
  rageShield: number;
  /** Iron Hide armor while the hide is on (0 when off / broken) */
  hideArmor: number;
  /** A full Iron Hide and a full Rage shield in this match (its armor bonus in): what fills their bars */
  hideArmorMax: number;
  rageShieldMax: number;
  /** Locked in a Boar vs Boar midline brawl */
  boarBrawling: boolean;
  /** Sun: Solar Wind armed, and seconds left on the active field (0 = waiting for a ball) */
  sunWindArmed: boolean;
  sunWindLeft: number;
  /** Sun: orbiting counter-orbs stored around Sun (0..SUN_COUNTER_ORB_MAX), and whether they are armed */
  sunOrbCount: number;
  sunOrbsArmed: boolean;
  /** Fastboy: Quick Step armed (waiting for an attack) */
  quickStepArmed: boolean;
  sunrayActive: boolean;
  /** Sun: Sunray has been active long enough (>= SUNRAY_CANCEL_DELAY_SEC) to cancel with E */
  sunrayCanCancel: boolean;
  sunrayX: number;
  inkStacks: number;
  /** Of those, how many Boar's Rage or a Cat Leap is holding the slow of off */
  inkSlowHeld: number;
  speedOfSoundActive: boolean;
  /** Fastboy: seconds left on post-SOS cramp (blocks Quick Step while its CD keeps ticking) */
  sosCrampLeft: number;
  /** 2v2 ally: receiving Fastboy's Active-SOS borrowed reactive Quick Step right now */
  sosAllyQuickStepActive: boolean;
  /** 2v2 ally: remaining cooldown on the borrowed Quick Step (0 = ready or inactive) */
  sosAllyQuickStepCooldown: number;
  /** Fastboy: E is being held (rooted), charge 0..1 of the 3s channel */
  sosChanneling: boolean;
  sosCharge: number;
  /** Ultimate is hold-to-charge (Fastboy) */
  ultChannel: boolean;
  /** Ultimate is a press-on / press-off stance (Witch Doctoring) */
  ultStance: boolean;
  siphonStacks: number;
  digesting: boolean;
  gulpingSunray: boolean;
  demzoMouthX: number;
  demzoMouthY: number;
  demzoMouthZ: number;
  gkShieldUp: boolean;
  gkCasting: boolean;
  hellfireCasting: boolean;
  tentacleDeflecting: boolean;
  /** Demzo: Soul Siphon armed, waiting for something to eat within reach */
  siphonArmed: boolean;
  /** Witch: the Cursed Ritual Circle remains on the court */
  witchRitualActive: boolean;
  /** Witch: whether she currently stands inside her circle */
  witchRitualInside: boolean;
  /** Seconds remaining before the circle expires */
  witchRitualTime: number;
  witchRitualX: number;
  witchRitualZ: number;
  /** E can be used right now (off cooldown, not already running, alive) */
  ultReady: boolean;
  /** Witch: at least one of her Winions is standing guard, and how many */
  winionActive: boolean;
  winionCount: number;
  /** Skelly Belly: Requiem toggle is currently ON, and elapsed seconds */
  skellyRequiem: boolean;
  skellyRequiemTime: number;
  /** Skelly Belly: what the Requiem is doing right now (null while OFF); see skellyRequiemStateOf */
  skellyRequiemState: SkellyRequiemState | null;
  /** Skelly Belly: seconds Q / W stay locked after Requiem ended (his arms coming down) */
  skellyHandsLockLeft: number;
  /** Skelly Belly: Requiem is in its REQUIEM_QW_UNLOCK_SEC linger window after ending (arms coming down, effects still active) */
  skellyRequiemLingering: boolean;
  /** This fighter's side currently has a living Skelly Belly with Requiem in effect (ON or lingering) */
  requiemBuffed: boolean;
  /** True when `requiemBuffed` is active solely via Requiem Linger (no living allied Skelly Belly has Requiem ON) */
  requiemLingering: boolean;
  /** Skelly Belly: active allied skeletons, skull markers, and bone wall status on court */
  skeletonCount: number;
  skullCount: number;
  boneWallActive: boolean;
  boneWallHits: number;
  boneWallMaxHits: number;
  /** Hentopius: the Tentacle Slap (E) is out */
  tentacleOut: boolean;
  /** God's Knight: seconds left on the Divine Aegis active parry (0 = shield waiting for its first hit) */
  gkParryLeft: number;
  /** God's Knight: hits the raised Aegis can still block before it breaks */
  gkParryHitsLeft: number;
  /** Under a slow: the slowed debuff, SoS cramp, Iron Hide stagger, Cat's Yarn Patch or Boar's Mud Puddle; never while Boar dashes on his Rage or Cat is in mid-leap */
  slowed: boolean;
  /** Unable to cast abilities while the timed stun is active */
  stunned: boolean;
  /** Taking delayed Hellfire burn damage (after getting out of an enemy Hellfire column, or Flicking one) */
  hellfireBurning: boolean;
  /** Actively burning right now (delayed Hellfire burn, standing in an enemy Hellfire column, or standing in an enemy Tangled Yarn Patch) */
  burning: boolean;
  /** Standing in an enemy Cat's Tangled Yarn Patch this tick */
  yarnTangled: boolean;
  /** Standing in an enemy Boar's Mud Puddle this tick */
  inMudPuddle: boolean;
  /** Q skill display name ("Solar Orb", "Mud", "Toss"...) */
  qName: string;
  /** Full Q skill name for the HUD skill badge ("Hex Bolt", "Sacred Sword"...) */
  qFullName: string;
  hasSecondary: boolean;
  /** True when the W skill is explicitly disabled (e.g., W-off replay in skill-sim) */
  wDisabled?: boolean;
  /** W's cast gate says no right now (reason key), or null; only enforced in Classic */
  wGateReason: string | null;
  wName: string;
  wShortLabel: string;
  wMaxCooldown: number;
  qMaxCooldown: number;
  isAirborne: boolean;
  /** 0..1 progress through the current auto-attack cycle */
  attackProgress: number;
  tauntText: string | null;
  tauntTimer: number;
}

export interface Projectile {
  id: number;
  ownerTeam: Team;
  /**
   * 2v2 only: the thrower's fighter slot (unset in 1v1, where the thrower is fighters[ownerTeam]).
   * Read it through ownerSlotOf.
   */
  ownerSlot?: FighterId;
  visualType: string;
  /** Skill that spawned this shot, when it is not inferred from the visual or current cast */
  skillSlot?: 'q' | 'w' | 'e';
  damageType: DamageType;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  age: number;
  effect?: ProjectileEffect;
  /** Fastboy Homing Ball: straight until midline, homes for homingTimer, then slows */
  /**
   * Homing Ball flight; 'sideways' = running along the midline after a raging Boar. Unused since
   * Homing Ball was retired (src/engine/skillBank.ts; nothing sets it): kept so the shape and resets
   * stay as they were
   */
  homingPhase?: 'pre_midline' | 'homing' | 'post_homing' | 'sideways';
  homingTimer?: number;
  /** Boar's raging mud boulder (aimed straight at the target's spot when thrown, no homing) */
  rageMud?: boolean;
  /**
   * Boar's raging Mud Throw: leaves a Mud Puddle where it ends (an enemy warrior, the back wall, or the
   * Winion or Bone Wall that stopped it), for whichever side it flies for by then (one a Divine Aegis or a Flick sent back muddies his own side)
   */
  leavesMud?: boolean;
  /** Hentopius Ink glob: deals 1 + the target's Ink stacks, then adds a stack */
  isInk?: boolean;
  /** Flicked by Hentopius / parried by an Aegis: side-wall bounces left, and the projectile age it was sent back at */
  flickBounces?: number;
  flickedAt?: number;
  /** Latest parrier that reflected this projectile (`'aegis'` = Divine Aegis, `'flick'` = Flick); render-only metadata overwritten on re-reflects */
  reflectedBy?: ReflectSource;
  /** Never ricochets off the side walls (a Flick-reflected ball flies straight along its new line) */
  noWallBounce?: boolean;
  /** Box hitbox half-width on x (Hellfire wall); `radius` is then the half-depth on z */
  halfWidth?: number;
  /**
   * Hellfire fan-out: lane (-1 / 0 / 1) around spreadCenterX, spreading from spreadFromZ
   * (at the cast) to spreadToZ (fully spread). Its progress is the distance the column has crept
   * down the court over that span (never time), so a faster column (Requiem) spreads sooner and a
   * slowed one (a Solar Wind) later, always from the START shape to the END one. Cleared when the
   * column is sent back (a Flick, a Divine Aegis parry); past a guard it survives it spreads on.
   */
  spreadLane?: number;
  spreadCenterX?: number;
  spreadFromZ?: number;
  spreadToZ?: number;
  /**
   * Hellfire fan-out: the column's own sideways flight under its fan (unset = straight down the
   * court): a Solar Wind bending it outward drifts spreadCenterX at this rate, and it keeps that line
   * once the wind lets go, as any ball does. vx is this plus the fan's own spreading.
   */
  spreadDriftVx?: number;
  /** Hellfire size multiplier on the fan-out width (shrunk by each Winion it burns through) */
  sizeMult?: number;
  /** Stun applied on hit (Fastboy's retired Homing Ball used it) */
  stunOnHit?: number;
  /** Passes through the target, dealing `damage` once per tick interval of contact */
  pierce?: boolean;
  /** Pierce tick cooldown for this projectile (sword) */
  tickTimer?: number;
  /** Uses the target's shared Hellfire tick instead of its own */
  burnShared?: boolean;
  /** Solar Wind: speed when the field caught it (restored on leaving it), and the side it curves to */
  windBaseSpeed?: number;
  windSide?: -1 | 1;
  /** Solar Wind: time spent in the blowing field toward the next shrink step */
  windShrinkTimer?: number;
  /** Sun fighter slot whose Solar Wind already intercepted this projectile (prevents double counter-orb triggers) */
  windInterceptedBy?: FighterId;
  /** Sun: launched from an armed orbiting counter-orb (0.8x size, damage by origin, 1.25x speed, fixed curveball arc) */
  isCounterOrb?: boolean;
  /** Sun: origin of this launched counter-orb (`'solar_wind_w'` Burnt Solar Orb and `'fused'` credited to W, `'sunray_q'` credited to Q) */
  counterOrbOrigin?: SunOrbOrigin;
  /** Sun Burnt Solar Orb or Fused Orb physical on-impact shrapnel chunk (small radius, short range, kit-economy guarded) */
  isBurntShrapnel?: boolean;
  /** Remaining travel distance (u) before this Burnt Solar Orb shrapnel chunk crumbles cleanly in mid-air */
  shrapnelRemainingRange?: number;
  /** Fighter slot struck directly by the parent Burnt Solar Orb (immune to shrapnel from that same shatter) */
  shrapnelImmuneSlot?: FighterId;
  /** Sun Fused Orb: true once it has broken through its first guard (Bone Wall or Mr. Eyeball) without shattering */
  fusedGuardPierced?: boolean;
  /** Sun counter-orb fixed curveball: angular bend rate (rad/s off straight ahead) during the initial curve window */
  curveRate?: number;
  /** Sun counter-orb fixed curveball: remaining curve duration (s); velocity locks straight once 0 */
  curveRemaining?: number;
  /** Sun counter-orb fixed curveball: enemy X captured at launch (diagnostics / AI) */
  curveTargetX?: number;
  /** Demzo Soul Siphon cast-time attack size multiplier (`1 + 0.03 * souls`) applied on top of base skill size */
  attackScale?: number;
  /** God's Knight's Divine Aegis cannot deflect it */
  unblockableByShield?: boolean;
  /**
   * Ultimate-class attack (Hellfire). Everything else is a basic attack (Qs and similar).
   * Winions only block basic attacks; ultimates kill them without being stopped.
   */
  isUltimate?: boolean;
  /**
   * Not a thrown projectile, just riding the projectile system (Hellfire columns): never
   * counted as a projectile in the match stats and never eaten by Soul Siphon
   */
  isSpecial?: boolean;
  /**
   * Not an ultimate, but Winions treat it like one (God's Knight's Sacred Sword; Fastboy's
   * retired Homing Ball was one): the 1st guard it breaks (Winion or Bone Wall) halves it, the 2nd
   * stops it (ULT_WINION_ABSORB)
   */
  winionTough?: boolean;
  /** Number of guards this shot has survived (Winions, Bone Walls, or Divine Aegis) */
  winionsDestroyed?: number;
  /** The enemy Bone Wall this shot broke through (it never hits that wall again) */
  boneWallPassedId?: number;
  /** God's Knight Sacred Sword: plants into the floor at the far baseline (or sticks to a Bone Wall) */
  isSword?: boolean;
  /** Team whose God's Knight threw this sword (stays set if it is deflected) */
  swordOf?: Team;
  isStuckSword?: boolean;
  /** Bone Wall id this Sacred Sword is currently stuck in (pauses groundTimer while set) */
  stuckWallId?: number;
  /** Flight velocity saved while stuck in a Bone Wall so it resumes cleanly on detach */
  savedVx?: number;
  savedVz?: number;
  /** Remaining baseline ground plants allowed (1 initially; preserved after Bone Wall detach) */
  remainingPlants?: number;
  /** Hellfire vs Bone Wall contact tick timer */
  wallTickTimer?: number;
  groundTimer?: number;
  /** Set once this projectile has passed through an invulnerable (airborne) target */
  dodgedBy?: boolean;
  /**
   * Its target Quick Stepped away from it: it cannot hit him until it is past him (a ball) or he is
   * out of it (a planted hazard), even where it is wide enough to reach his new spot. Never a Hellfire
   * column: that one misses him only during the blink itself
   */
  quickStepped?: boolean;
  /** 2v2 only: the fighter slot that stepped away from it (it is still live for their teammate) */
  quickSteppedBy?: FighterId;
  /** 2v2 only: second fighter slot that stepped away from the same wide shot */
  quickSteppedBy2?: FighterId;
  /** Winion stealth eyeball: seconds in flight, hidden mid-flight, and revealed near its target (stays visible) */
  isStealthEyeball?: boolean;
  flightElapsed?: number;
  isInvisible?: boolean;
  stealthRevealed?: boolean;
  /** flightElapsed at the moment a hidden eyeball popped back into view (cosmetic flash) */
  revealedAt?: number;
  /** Winion eyeball: id of the Winion that spat it */
  winionId?: number;
  /**
   * Skelly Belly Q Skeleton Ball: a straight throw that ends in a Skeleton: stopped unblocked (a
   * fighter, an enemy projectile, a Bone Wall or a Mr. Eyeball) it leaves the court as a
   * knock-back (SkeletonBallBounce) that bursts open where it lands; a Soul Siphon bursts it on the
   * spot, and so does a Solar Wind once it has shrunk the ball past its burn threshold (slowed, bent
   * out and shrinking like any ball until then; its Skeleton pops out full size); a back or side wall
   * shatters it (no Skeleton, a Skull Marker instead), though one a Divine Aegis parried ricochets off
   * the side walls while its flickBounces last
   */
  isSkeletonBall?: boolean;
  /**
   * Team its Skeleton fights for: always the caster's (Skelly Belly's), kept apart from `ownerTeam`
   * so a ball a Flick sends back still bursts into one of his skeletons (even off a hit on him)
   */
  skeletonTeam?: Team;
  /** 2v2 only: that Skelly Belly's fighter slot (unset in 1v1, where it is skeletonTeam) */
  skeletonSlot?: FighterId;
  /**
   * Skelly Belly's Requiem: the travel-speed multiplier its flight carries right now (unset = 1, never
   * boosted). While a living Skelly Belly on its side (ownerTeam) has Requiem ON, every shot of that side
   * in flight flies REQUIEM_SKELETON_SPEED_MULT times as fast (GameSimulation.applyRequiemShotBoost):
   * vx / vz, and the speed a Solar Wind will hand back (windBaseSpeed), are scaled by the change from
   * this value to the new one, so a refresh or a re-cast never stacks, and it is back to 1 the step the
   * Requiem ends, or at once when a Flick or a Divine Aegis sends the shot back (before its return speed
   * is read: GameSimulation.clearRequiemBoost), boosted again there and then only if it now flies for a
   * side with Requiem ON (an enemy shot his teammate parries or Flicks onto his side). Never changed on a
   * planted sword or one stuck in a Bone Wall (they are not flying); they take it up again once they fly.
   */
  requiemMult?: number;
  /**
   * The projectile `age` at which a Requiem boost reached it already in flight (unset: never, or only
   * ever boosted from its first step): the renderer's pop ring (render only)
   */
  requiemBoostedAt?: number;
  /**
   * Skelly Belly's Requiem: this shot's end has already paid out (GameSimulation.endRequiemShot: a
   * Skull Marker off a wall, else a Skeleton), so it never pays twice, whatever else it touches on
   * its way out (a wide shot over two enemies, a Hellfire column's last tick). Each Hellfire column
   * carries its own.
   */
  requiemSpawnUsed?: boolean;
}

/**
 * Boar's Mud Puddle, left where a raging Mud Throw hit an enemy warrior or the back wall, or was stopped
 * by a Winion or a Bone Wall. It deals no damage: it slows `ownerTeam`'s enemies standing within BOAR_MUD_PUDDLE_RADIUS of (x, z) until `timer` runs out.
 */
export interface MudPuddle {
  id: number;
  /** The side it helps (whoever the boulder flew for when it landed) */
  ownerTeam: Team;
  /** 2v2 only: that warrior's fighter slot (unset in 1v1, where it is ownerTeam) */
  ownerSlot?: FighterId;
  x: number;
  z: number;
  /** Seconds left before it dries up */
  timer: number;
}

/**
 * Sun's triggered counter-orb during its brief catch-up spin along the orbit ring (<= 0.15s) to
 * reach the spin-tangent release shoulder before firing straight ahead along Sun's forward axis
 * at 1.25x base Solar Orb speed. Non-blocking and hitbox-free while spinning up; cleared immediately
 * if Sun dies or the round ends.
 */
export interface SunCounterOrbLaunch {
  id: number;
  ownerTeam: Team;
  /** 2v2 only: Sun's fighter slot (unset in 1v1, where it equals ownerTeam); read via ownerSlotOf */
  ownerSlot?: FighterId;
  /** Origin of this orb (`'solar_wind_w'` and `'fused'` -> credited to W, `'sunray_q'` -> credited to Q) */
  origin: SunOrbOrigin;
  x: number;
  y: number;
  z: number;
  /** World-space ring angle (rad) where this orb started its catch-up spin */
  startAngle: number;
  /** Forward angular distance (rad, >= 0) along `spinDir` from `startAngle` to the release shoulder */
  sweepAngle: number;
  /** Spin direction (+1 = CW top-down / 9 o'clock shoulder, -1 = CCW / 3 o'clock shoulder) */
  spinDir: 1 | -1;
  /** Optional enemy fighter slot that triggered this launch (preferred curveball target if still alive at release) */
  targetSlot?: FighterId;
  elapsed: number;
  duration: number;
}

/**
 * The lightning shockwave of a Quick Step, rolling out from where he landed. It kills `ownerTeam`'s
 * enemies' skeletons once their center is within `radius`, and touches nothing else. It takes no entity
 * id (landTick and its spot tell one from another), so it never shifts the ids the AI reads.
 */
export interface QuickStepWave {
  /** The side whose Quick Step it is */
  ownerTeam: Team;
  /** Where he landed: its center all along, wherever he goes next */
  x: number;
  z: number;
  /** The tick he landed: its radius is 0 on it */
  landTick: number;
  /** Seconds it has been rolling out */
  age: number;
  /** How far out it is right now: 0 to QUICK_STEP_SHOCKWAVE_RADIUS, at one steady speed */
  radius: number;
}

/**
 * What burst a Skeleton Ball open: a fighter it hit, or a defense that stops it without sending it
 * back (the last four). An unblocked hit (a fighter, a Bone Wall, a Mr. Eyeball) knocks it back
 * first: it lands SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX back along the court and
 * bursts open there (SkeletonBallBounce); a Soul Siphon bursts it on the spot, and so does a Solar
 * Wind where the ball burns up (both crack open, render only). 'clash' (an enemy projectile it clashed with) is never produced
 * while projectile clashing is disabled (see SKELLY_BALL_CLASH_BOUNCE_MIN); kept in the union so
 * snapshots and events keep their shape. A Divine Aegis or a Flick sends it back intact instead (an
 * Aegis-parried one ricocheting off the side walls first), and a back or side wall shatters it with no
 * Skeleton ('skelly_ball_shatter').
 * The same causes end a Requiem-boosted shot of his side into its Skeleton (GameSimulation.endRequiemShot);
 * `'aegis'` is retained in the union for snapshot/type compatibility (Divine Aegis now parries Hellfire columns).
 */
export type SkeletonBallBurstCause =
  | 'hit'
  | 'clash'
  | 'bone_wall'
  | 'winion'
  | 'solar_wind'
  | 'siphon'
  | 'aegis';

/**
 * A Skeleton Ball knocked back off an unblocked hit (a fighter, a Bone Wall, a Mr. Eyeball), its
 * impact already dealt: it flies `distance` (the match's seeded RNG,
 * SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX) back along the court against its travel, in its lane,
 * at SKELLY_BALL_SPEED (airSec 0 for a 0 flight, landing on the next tick), then lands and bursts open into its Skeleton
 * (the 'skelly_ball_land' event with `cause`). In the air it is no projectile: inert (no damage, block, parry, flick or clash),
 * nothing can destroy it, and it holds no skeleton slot.
 * A Requiem-boosted shot of his side ending on a hit or a guard hops its Skeleton back the same way
 * (`requiem`: drawn as its spectral skeleton leaping off, never as a ball).
 * A broken or expiring Bone Wall also launches its spawned W Skeleton(s) FORWARD
 * (BONE_WALL_POP_FORWARD_MIN..MAX forward + BONE_WALL_POP_LATERAL_HOP off-lane, at BONE_WALL_POP_SPEED)
 * through this same airborne bounce list (`boneWall: true`), keeping them invulnerable to GK Swords and
 * all other hazards until they hit the ground.
 */
export interface SkeletonBallBounce {
  /**
   * The ball's projectile id: its Skeleton is credited to it (Skeleton.sourceProjId, Q; E for `requiem`);
   * 0 for none (a God's Hand's Requiem payout). For `boneWall` launches, a unique entity id for renderer tracking
   * (its landed W Skeleton still carries `sourceProjId: 0`).
   */
  ballId: number;
  /**
   * A Requiem-boosted shot's Skeleton (GameSimulation.endRequiemShot), or a God's Hand's landing on an
   * enemy under Requiem (payGodsHandRequiem), not a Skeleton Ball's: it lands credited to E (Requiem), and
   * the renderer draws it as the shot's spectral skeleton leaping off
   */
  requiem?: boolean;
  /**
   * A broken or expiring W Bone Wall's forward-launched Skeleton (`destroyBoneWall`): flies forward
   * BONE_WALL_POP_FORWARD_MIN..MAX and laterally off-lane by BONE_WALL_POP_LATERAL_HOP at
   * BONE_WALL_POP_SPEED, invulnerable until touchdown, then lands as a regular 1st-life W Skeleton
   * (`sourceSlot: 'w'`, `noSkull: false`).
   */
  boneWall?: boolean;
  /** Skelly Belly's side (the ball's skeletonTeam): the Skeleton's, even off a reflect that hit him */
  team: Team;
  /** 2v2 only: that Skelly Belly's fighter slot (unset in 1v1, where it is `team`) */
  ownerSlot?: FighterId;
  /** Where it was stopped: the arc's start */
  fromX: number;
  fromZ: number;
  /** Where it lands, its Skeleton's spot: the lane kept inside the side walls, z between the baselines */
  x: number;
  z: number;
  /** The seeded bounce drawn (it flies less only where a baseline holds it) */
  distance: number;
  /** Flight time: the distance it flies at SKELLY_BALL_SPEED */
  airSec: number;
  /** Seconds of flight left (ticked with dt on live ticks); it lands at 0 */
  airTimer: number;
  /** What stopped it, carried on its 'skelly_ball_land' event */
  cause: SkeletonBallBurstCause;
  /** A clash: the enemy projectile that burst it, which its Skeleton spares (0 = none; always 0 while projectile clashing is disabled, kept for the snapshot shape) */
  sparedProjId: number;
  /** Direct enemy fighter hit on Skelly Belly's Q Skeleton Ball: its landed 1st-life Skeleton hunts its target */
  hunter?: boolean;
  /**
   * A `requiem` one whose Skelly Belly's Requiem was over (its linger run out) or who went down while it
   * was in the air: the flight time it had left then. It flies on as a fading ghost and lands as nothing
   * (no Skeleton, no event); unset while it still lands
   */
  fizzledAt?: number;
}

/**
 * What Skelly Belly's Requiem pops its Skeletons off (GameSimulation.updateRequiemSpawner, one at a time):
 * a standing Bone Wall, a Sacred Sword planted past the far baseline, a Tangled Yarn Patch on the floor,
 * a firing Sunray's beam tip, a Winion
 */
export type RequiemSpawnerKind = 'bone_wall' | 'sword' | 'yarn_patch' | 'sunray' | 'winion';

/** Which Skelly Belly skill spawned a Skeleton (used for match stats and skill-sim attribution) */
export type SkeletonSourceSlot = 'q' | 'w' | 'e';
export type SkeletonFrontSlot = 'center' | 'left' | 'right' | 'queue';

/** Skelly Belly's summoned mini skeleton: 1 HP melee charger that does NOT block enemy attacks */
export interface Skeleton {
  /** Unique per summon (0 while the slot is empty) */
  id: number;
  active: boolean;
  ownerTeam: Team;
  /** 2v2 only: the summoner's fighter slot (unset in 1v1: fighters[ownerTeam]); read via ownerSlotOf */
  ownerSlot?: FighterId;
  /**
   * 2v2 only: the enemy fighter slot it marches on, latches onto or queues behind (unset in 1v1,
   * where the only enemy is its target)
   */
  targetSlot?: FighterId;
  sourceSlot: SkeletonSourceSlot;
  /**
   * Projectile id of the Q Skeleton Ball that spawned it, or of the Requiem-boosted shot whose end popped it
   * out (E); 0 for anything else (W, a Requiem revive or pop, a God's Hand's Requiem payout)
   */
  sourceProjId: number;
  x: number;
  z: number;
  /** Unit charge direction on the ground plane (never backward) */
  dirX: number;
  dirZ: number;
  hp: number;
  radius: number;
  /** True once it has entered melee engage range of its target (see latchTargetId) and holds on */
  latched: boolean;
  /**
   * What it is latched onto (or queued for): 0 = the enemy fighter (also while unlatched), otherwise
   * the entity id of the enemy guard it hacks at (a Mr. Eyeball or a Bone Wall)
   */
  latchTargetId: number;
  /** Seconds until the next melee sword swing while latched */
  swingTimer: number;
  /**
   * Sword hits landed so far: it crumbles once it reaches SKELETON_MAX_HITS (its Skull Marker bouncing
   * back toward his side on its first life, including W Bone Wall break/expiry spawns; taken to heaven on
   * its second life or if `noSkull` is set)
   */
  hitCount: number;
  /** Cosmetic countdown after each sword swing (drives the 3D slash pose) */
  swingAnimTimer: number;
  /** Seconds since summoned/revived (drives pop-in & run cycle) */
  age: number;
  /** Raised by E Requiem: its second life, so its next death sends it to heaven (no skull) */
  revived: boolean;
  /**
   * Direct-enemy-hit Q skeleton: tracks and chases its target like a raised/Requiem hunter while
   * remaining on its 1st life (`revived: false`, `noSkull: false`) and still dropping its Skull Marker
   */
  hunter?: boolean;
  /**
   * A Requiem spawner pop (`updateRequiemSpawner`): it never leaves a Skull Marker, whatever ends it (an
   * enemy attack, its last sword hit crumbling it, a Divine Aegis, etc.), going to heaven instead. W Bone
   * Wall break/expiry spawns are regular 1st-life skeletons (`noSkull: false`) and drop Skull Markers.
   */
  noSkull: boolean;
  /** Front C-pocket slot, or queue behind a waiter; null until the melee swarm assigns it */
  frontSlot: SkeletonFrontSlot | null;
  /** Midcourt-size lane for a queued skeleton: left, center, or right */
  queueLane: SkeletonFrontSlot | null;
  /** Solar Wind visual/collision shrink, independent for every live skeleton */
  sizeMult: number;
  windShrinkTimer: number;
  /** Sun fighter slot whose Solar Wind already intercepted this skeleton (prevents double counter-orb triggers) */
  windInterceptedBy?: FighterId;
  /**
   * The enemy projectile that burst its Skeleton Ball open in a clash (0 = none): that one shot
   * flies through it without killing it, every other attack still does. Always 0 while projectile
   * clashing is disabled (see SKELLY_BALL_CLASH_BOUNCE_MIN); kept for the snapshot shape.
   */
  sparedProjId: number;
}

/**
 * Persistent skull marker left on the court where an allied Skeleton died for the first time, or one of the
 * SKELLY_START_SKULLS a Skelly Belly's Requiem starts the match with (already buried, never in the air)
 */
export interface SkullMarker {
  /** Monotonic id (used to replace oldest if the per-team pool is ever full) */
  id: number;
  active: boolean;
  ownerTeam: Team;
  /** 2v2 only: the summoner's fighter slot (unset in 1v1: fighters[ownerTeam]); read via ownerSlotOf */
  ownerSlot?: FighterId;
  x: number;
  z: number;
  /** Seconds on the court (cosmetic bob / pulse) */
  age: number;
  /** Lifecycle state: transitioning (0.5s) -> skull -> burning (SKULL_BURN_SEC Hellfire exposure) -> cremated */
  state: SkullState;
  /** Seconds remaining in 'transitioning' before entering 'skull' */
  transitionTimer: number;
  /**
   * Seconds of revivable life left (SKULL_LIFESPAN_SEC once the burying transition ends; it does not
   * run while transitioning). At 0 an unrevived skull is taken to heaven.
   */
  lifeTimer: number;
  /** Seconds of continuous Hellfire exposure accumulated while 'burning' */
  burnTimer: number;
  /** Dying skeleton facing direction (drives the 0.5s burying animation) */
  dirX: number;
  dirZ: number;
  /**
   * Every drop bounces (popped back off a first-life Q skeleton killed or crumbled where it stood, or off
   * the back or side wall a Skeleton Ball shattered on): seconds of flight left before it lands at (x, z) and
   * starts burying (0 = on the ground). Airborne it is still 'transitioning': unrevivable, unburnable,
   * its lifespan not started.
   */
  airTimer: number;
  /** That whole flight (0 = never airborne): the renderer's arc runs over it */
  airSec: number;
  /** Where it took off, its fallen skeleton or the shattered ball at the wall: the arc's start (x)... */
  launchX: number;
  /** ...and along the court's length (z); it lands at (x, z) */
  launchZ: number;
}

/** Skelly Belly's W Bone Wall: a hit-based barrier (boneWallFullHits) lasting up to maxDuration, then spawns BONE_WALL_SPAWN_SKELETONS Skeleton(s) */
export interface BoneWall {
  id: number;
  active: boolean;
  ownerTeam: Team;
  /** 2v2 only: the summoner's fighter slot (unset in 1v1: fighters[ownerTeam]); read via ownerSlotOf */
  ownerSlot?: FighterId;
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  /** Hits remaining before the wall breaks (every strike/tick removes 1 hit regardless of damage) */
  hitsLeft: number;
  /** Starting hit count for this wall (boneWallFullHits) */
  maxHits: number;
  /** Single-trigger guard so break and expiration never double-spawn */
  wallBroken: boolean;
  age: number;
  maxDuration: number;
  /** Cosmetic flash timer when chipped by a hit */
  hitFlashTimer: number;
  /**
   * Demzo Hellfire's lingering burn: seconds of it left (HELLFIRE_WALL_BURN_SEC once a column that
   * touched it has gone; 0 = not burning)...
   */
  hellfireBurnTimer: number;
  /** ...and seconds until its next burn tick (every HELLFIRE_WALL_TICK_SEC) */
  hellfireBurnTickTimer: number;
  /** A Hellfire column is in contact (as of `hellfireContactTick`): no burn ticks until it has passed */
  hellfireIgnited: boolean;
  /** The last tick an enemy Hellfire column touched it (-1 = never) */
  hellfireContactTick: number;
  /** Hentopius Ink splashed on it: +1 dmg per stack on every damaging hit (cleared when it falls) */
  inkStacks: number;
  /**
   * Sunray's per-target ramp on this wall: the enemy Sun's ticks it has taken in the current cast (as
   * FighterState.sunrayStacks, its own count; Ink still adds on top). Cleared when the cast ends and
   * whenever the wall rises, breaks or expires
   */
  sunrayStacks: number;
}

/** Witch's Winion: a 1 HP immobile turret that tanks one enemy projectile and spits stealth eyeballs */
export interface Winion {
  /** Unique per summon (0 while the slot is empty) */
  id: number;
  active: boolean;
  ownerTeam: Team;
  /** 2v2 only: the summoner's fighter slot (unset in 1v1: fighters[ownerTeam]); read via ownerSlotOf */
  ownerSlot?: FighterId;
  x: number;
  z: number;
  hp: number;
  radius: number;
  /** Spit cooldown: seconds until it may spit again (WINION_EYEBALL_COOLDOWN_SEC after each spit) */
  attackTimer: number;
  /** Seconds since it was summoned (cosmetic: pop-in) */
  age: number;
  /** Counts down after each spit (cosmetic: recoil) */
  spitTimer: number;
  /**
   * Sunray's per-target ramp on this Winion: the enemy Sun's ticks it has taken in the current cast
   * (as FighterState.sunrayStacks, its own count). Cleared when the cast ends and when it is
   * summoned or dies
   */
  sunrayStacks: number;
}

export type ProjectileState = Projectile;

export interface ImpactEffectState {
  id: number;
  x: number;
  y: number;
  z: number;
  team: Team;
  timer: number;
  maxTimer: number;
}

export interface WarriorDefinition {
  id: string;
  name: string;
  maxHp: number;
  baseMoveSpeed: number;
  /** Seconds between automatic attack cycles (also the Classic Q cooldown of a warrior with a W skill) */
  attackInterval: number;
  /** Leap ultimates: seconds in the air per leap (STANDARD_LEAP_DURATION_SEC when unset) */
  leapDurationSec?: number;
  /** Classic mode, warriors without a W skill only: cooldowns of the plain Q / W throws */
  classicQCooldown?: number;
  classicWCooldown?: number;
  projectileVisual: string;
  /** Additional projectile visuals this warrior can fire (pre-mounted by the scene) */
  extraProjectileVisuals?: readonly string[];
  /** Taunt speech lines selectable from the taunt menu */
  taunts: readonly string[];
  innate: { name: string; description: string };
  /**
   * Optional named Q skill. Standard mode fires `onAutoAttackCycle` every
   * `attackInterval`; Classic mode calls `onPrimary` (default: a standard throw).
   */
  primary?: { name: string; shortLabel: string; description: string; attackType?: AttackType; extraTags?: readonly AttackType[]; enabled?: boolean };
  onPrimary?: (fighter: FighterState, sim: GameSimulation) => void;
  /** Q is temporarily unavailable (e.g. God's Knight casting God's Hand); auto Q waits */
  canPrimary?: (fighter: FighterState, sim: GameSimulation) => boolean;
  /**
   * Optional W skill. Without one, W is a plain throw. Standard mode fires it
   * whenever its cooldown is ready; Classic mode fires it on W. `onUse` returns
   * false to skip without starting the cooldown (no target, already up...).
   */
  /** Classic W display name when `secondary` is absent (a plain second throw) */
  classicSecondary?: { name: string; shortLabel: string };
  secondary?: {
    name: string;
    shortLabel: string;
    icon: string;
    description: string;
    attackType: AttackType;
    extraTags?: readonly AttackType[];
    maxCooldown: number;
    /** Explicitly disabled by skill ablations; undefined means enabled */
    enabled?: boolean;
    /**
     * A toggle (Iron Hide): in Classic onUse runs once per fresh W press (no throw
     * lockout or queue), so one tap flips it; Standard mode calls it whenever W is ready
     */
    toggle?: boolean;
    /**
     * An instant reflex (Flick): like a toggle, Classic runs onUse once per fresh W press with no
     * throw lockout or queue, but there is nothing to switch off; Standard mode calls it whenever
     * W is ready and the skill decides itself whether to fire
     */
    instant?: boolean;
    /**
     * An instant cast that is not a toggle (Fastboy's retired Fartboy used it): no throw lockout or
     * queue like `instant`, but a held W casts again whenever it is ready, the way a held throw does
     * (Classic)
     */
    repeatWhileHeld?: boolean;
    /**
     * Can be used while its owner channels (Solar Wind during the Sunray, Quick Step during a Speed of
     * Sound charge, which carries on untouched); every other W is locked then
     */
    castWhileChanneling?: boolean;
    /**
     * Classic: the skill is disabled until this returns null (e.g. Soul Siphon until an enemy
     * ball or skeleton is within reach). A non-null result is a reason key: pressing W then only shows
     * that warrior's line for it and plays the "denied" sound. Timing skills (Aegis, Solar
     * Wind, Flick) have no gate: they can be cast any time they are off cooldown.
     */
    castGate?: (
      fighter: Readonly<FighterState>,
      projectiles: readonly Projectile[],
      opponent: Readonly<FighterState>,
      skeletons?: readonly Skeleton[],
    ) => string | null;
    /** Cooldown starts when the skill ends (e.g. after digestion), not on cast */
    cooldownOnEnd?: boolean;
    /** A pre-cast armed skill: onUse arms it, the key toggles it, and it fires on its own trigger */
    armed?: ArmedSkillHooks;
    onUse: (fighter: FighterState, sim: GameSimulation) => boolean;
  };
  ultimate: {
    name: string;
    shortLabel: string;
    icon?: string;
    description: string;
    attackType: AttackType;
    extraTags?: readonly AttackType[];
    maxCooldown: number;
    /** Explicitly disabled by skill ablations; undefined means enabled */
    enabled?: boolean;
    /** True when pressing E toggles an ongoing stance on/off */
    toggle?: boolean;
    /** Cooldown starts when the skill ends (channel / cast / active duration finishes), not on cast */
    cooldownOnEnd?: boolean;
    /**
     * 'leap' (default): invulnerable jump. 'skill': any other active.
     * 'channel' (Fastboy): hold to charge; the sim runs the hold (onUseUltimate is unused).
     * 'stance': onUseUltimate runs once per press, even mid-stance, and owns its cooldown.
     */
    kind?: 'leap' | 'skill' | 'channel' | 'stance';
    /** A pre-cast armed skill (see the W slot's `armed`) */
    armed?: ArmedSkillHooks;
  };
  /** Runs every `attackInterval` while playing (spawns the first shot, queues bursts) */
  onAutoAttackCycle: (fighter: FighterState, sim: GameSimulation) => void;
  /** Returns true if the ultimate fired (cooldown is then started by the sim) */
  onUseUltimate: (fighter: FighterState, sim: GameSimulation) => boolean;
  /** Standardized slot-indexed loadout map `{ Q, W, E }` */
  loadout?: WarriorLoadout;
}

/** Why an armed skill is being unarmed (none of them spends its real cooldown) */
export type DisarmReason = 'toggle_off' | 'interrupted' | 'owner_death';

/**
 * A pre-cast armed skill (Divine Aegis, Flick, Solar Wind, Soul Siphon, Quick Step): pressing its key arms
 * it, and it then waits for its trigger and fires itself. In Classic the key is a toggle: a fresh
 * press while it is armed unarms it, with ARM_TOGGLE_COOLDOWN_SEC between toggles of that key.
 */
export interface ArmedSkillHooks {
  /** Armed and still waiting for its trigger (false once it has fired) */
  isArmed: (fighter: Readonly<FighterState>, sim: GameSimulation) => boolean;
  /** Unarm cleanly: no cooldown spent and no cast flash or sound */
  disarm: (fighter: FighterState, sim: GameSimulation, reason: DisarmReason) => void;
  /**
   * Optional trigger check, run by the sim every input pass while armed. Returns true when it
   * fired as a cast (the sim then counts it and starts the cooldown unless `cooldownOnEnd`).
   * Skills whose trigger lives elsewhere (SkillEntity ticks, collision hooks) leave it out.
   */
  trigger?: (fighter: FighterState, sim: GameSimulation) => boolean;
}

/** Result state of the current match ('playing' until a KO or time-up) */
export type MatchStatus = 'playing' | 'ko' | 'timeup';

/**
 * Screen / flow phase. Only 'playing' advances combat; 'countdown' keeps
 * fighters idling on their baselines; 'menu' / 'lobby' (online matchmaking) /
 * 'select' are idle backdrops.
 */
export type MatchPhase = 'menu' | 'lobby' | 'select' | 'countdown' | 'playing' | 'ended';

/** AI level; 'perfect' is the AI's own play with no human limits (no reaction delay, no misreads) */
export type AiDifficulty = 'chill' | 'normal' | 'sweaty' | 'perfect';

/**
 * Discrete gameplay events emitted by the simulation each tick and drained by
 * presentation layers (audio, VFX, camera shake, popups, haptics).
 */
export type SimEvent =
  | {
      type: 'throw';
      team: Team;
      warriorId: string;
      x: number;
      z: number;
      visualType: string;
    }
  | {
      type: 'hit';
      attacker: Team;
      target: Team;
      targetWarriorId: string;
      x: number;
      z: number;
      damage: number;
      damageType: DamageType;
      remainingHp: number;
    }
  /**
   * Classic: Q / W was pressed while it could not be used (`reason` = the gate's key, e.g. W's cast
   * gate, or Skelly Belly's hands busy with Requiem)
   */
  | { type: 'skill_denied'; team: Team; warriorId: string; slot: 'q' | 'w'; reason: string; x: number; z: number }
  /** Sun's Solar Wind was set off by an incoming enemy ball (`team` = Sun's team) */
  | { type: 'solar_wind'; team: Team; x: number; z: number }
  /**
   * Fastboy's armed Quick Step was set off by an enemy attack reaching him (`team` = Fastboy's team):
   * he blinked from fromX to toX (at z) and fired a Volt Ball from there, his landing shockwave
   * rolling out from the same spot (GameStateSnapshot.quickStepWaves)
   */
  | { type: 'quick_step'; team: Team; fromX: number; toX: number; z: number }
  /**
   * A Quick Step's landing shockwave zapped an enemy skeleton at (x, z) (`team` = the Quick Step's
   * side; (fromX, fromZ) = the wave's center). Its 'heaven_ascension' comes with it
   */
  | { type: 'quick_step_zap'; team: Team; x: number; z: number; fromX: number; fromZ: number }
  /**
   * Solar Wind shrank something past the burn threshold: it burned up and is gone (`team` =
   * its owner; `size` = its last hitbox radius, for the size of the flash). A Skeleton Ball's
   * Skeleton pops out where it burned: a 'skelly_ball_land' (cause 'solar_wind') follows at once
   */
  | { type: 'wind_burn'; team: Team; x: number; z: number; size: number; kind: 'projectile' | 'tentacle' }
  /** Hentopius ink glob landed: `stacks` = target's new ink stack count */
  | { type: 'ink_stack'; target: Team; x: number; z: number; stacks: number }
  | { type: 'sunray_start'; team: Team; x: number; z: number }
  /** Sun's Sunray ended (naturally, cancelled early, or interrupted) */
  | { type: 'sunray_end'; team: Team; x: number; z: number; cancelled: boolean }
  /** Demzo ate an enemy ball (arms stretched to grabX/grabZ) */
  | { type: 'soul_eat'; team: Team; x: number; z: number; grabX: number; grabZ: number; hpGained: number; stacks: number; grew: boolean }
  /** Demzo grabbed an active enemy Sunray and pulled it into his mouth */
  | { type: 'sunray_gulp_start'; team: Team; x: number; z: number; grabX: number; grabZ: number }
  /** One tick of Demzo gulping an enemy Sunray (+2 HP, +1 Soul stack) */
  | { type: 'sunray_gulp_tick'; team: Team; x: number; z: number; hpGained: number; stacks: number; grew: boolean }
  /** Demzo released the grabbed Sunray (beam ended or Demzo was interrupted) */
  | { type: 'sunray_gulp_end'; team: Team; x: number; z: number; interrupted: boolean }
  | { type: 'hellfire_start'; team: Team; x: number; z: number }
  /** Hentopius E: the giant tentacle starts its thrust down the lane at x */
  | { type: 'tentacle_whip'; team: Team; x: number; z: number }
  /** Hentopius E: the thrust reaches the far end / the sweep connects at (x, z) */
  | { type: 'tentacle_slap'; team: Team; x: number; z: number; hit: boolean; damage: number }
  /** Hentopius E: a projectile was batted back ('projectile') or a Sunray shoved away ('sunray') */
  /** Flick contact: (x, z) is the exact contact point on the C-curve; `segment` the part of the C it touched */
  | {
      type: 'tentacle_deflect';
      team: Team;
      x: number;
      z: number;
      kind: 'projectile' | 'sunray';
      segment?: 'left' | 'center' | 'right';
    }
  /** Boar regen tick (Iron Hide toggled off); `label` names the source for the popup */
  | { type: 'regen'; team: Team; x: number; z: number; amount: number; label: string }
  /** A flicked ball ricocheted off a side wall */
  | { type: 'wall_bounce'; team: Team; x: number; z: number }
  /** Hentopius E stance raised */
  | { type: 'tentacle_guard'; team: Team; x: number; z: number }
  /** A Divine Aegis (or, `by` 'boar_rage', a Boar's Rage dash) parried an attack at (x, z) */
  | { type: 'shield_deflect'; team: Team; x: number; z: number; kind?: 'sunray'; by?: 'boar_rage' }
  /** God's Hand telegraph begins at (x, z); edge 0 = vertical slam, -1/+1 = sideways punch */
  | { type: 'gods_hand_start'; team: Team; x: number; z: number; edge: -1 | 0 | 1 }
  | { type: 'gods_hand_impact'; team: Team; x: number; z: number; edge: -1 | 0 | 1; hit: boolean }
  /** `team` = the fighter thrown into the wall */
  | { type: 'wall_slam'; team: Team; x: number; z: number; damage: number }
  | { type: 'stun'; team: Team; x: number; z: number; duration: number; stunned?: boolean }
  | { type: 'sword_stuck'; team: Team; x: number; z: number }
  /** A self-buff skill went up (e.g. 'solar_wind') - cosmetic only */
  | { type: 'skill'; team: Team; warriorId: string; skillId: string; x: number; z: number }
  | { type: 'speed_of_sound'; team: Team; x: number; z: number }
  /** Iron Hide raised (on) or dropped (off) */
  | { type: 'hide'; team: Team; warriorId: string; x: number; z: number; on: boolean }
  | { type: 'block'; team: Team; warriorId: string; x: number; z: number }
  /** Two raging Boars lock up at the midline (brawl starts; the damage lands as 'hit's) */
  | { type: 'boar_brawl'; x: number; z: number }
  /** Boar Rage shield soaked damage (absorbed), with this much shield left */
  | { type: 'rage_shield'; team: Team; x: number; z: number; absorbed: number; remaining: number }
  | { type: 'hide_armor'; team: Team; x: number; z: number; absorbed: number; remaining: number }
  /**
   * An attack missed a fighter: `by` 'quick_step' = Fastboy's Quick Step blinked him out of its way
   * (at the spot he left); otherwise it passed through an untouchable one (a leap, a Rage dash)
   */
  | { type: 'dodge'; team: Team; warriorId: string; x: number; z: number; by?: 'quick_step' }
  | { type: 'cat_leap_heal'; team: Team; x: number; z: number; amount: number }
  | { type: 'jump_start'; team: Team; warriorId: string; x: number; z: number }
  | { type: 'jump_land'; team: Team; warriorId: string; x: number; z: number }
  /** Cat E: the Tangled Yarn lob leaves her paw at the top of the leap (team = Cat's) */
  | { type: 'yarn_lob'; team: Team; x: number; z: number }
  /** ...and comes down at (x, z), unravelling into the patch */
  | { type: 'yarn_patch'; team: Team; x: number; z: number }
  /** A raging Mud Throw splashed into a Mud Puddle centered at (x, z) (team = the side it helps) */
  | { type: 'mud_puddle'; team: Team; x: number; z: number }
  /** A Burnt Solar Orb (or, `fused`, a Fused Orb) cracked apart on impact into volcanic shrapnel chunks (team = current owner's side) */
  | { type: 'burnt_orb_shatter'; team: Team; x: number; z: number; dirX: number; dirZ: number; fused?: boolean }
  /** Sun counter-orb created or fused on Sun's ring (`origin`: 'sunray_q' | 'solar_wind_w' | 'fused') */
  | { type: 'sun_orb_created'; team: Team; x: number; z: number; origin: SunOrbOrigin }
  | {
      type: 'taunt';
      team: Team;
      warriorId: string;
      x: number;
      z: number;
      text: string;
    }
  /**
   * 2v2: one warrior is down (0 HP) while a teammate still stands, so the match goes on 1v2. Their
   * hitbox, controls and summons are gone; `ko` follows once the whole team is down.
   */
  | { type: 'fighter_down'; team: Team; slot: FighterId; warriorId: string; by: Team; x: number; z: number }
  | {
      type: 'ko';
      winner: Team | 'draw';
      loserWarriorId?: string;
      x: number;
      z: number;
    }
  /** Pre-match countdown beat: 3, 2, 1, then 0 = "FIGHT!" */
  | { type: 'countdown'; count: number }
  /** Witch W: a Winion popped up at (x, z) */
  | { type: 'winion_summon'; team: Team; x: number; z: number }
  /** A Winion (owned by `team`) tanked a projectile and died at (x, z) */
  | { type: 'winion_death'; team: Team; x: number; z: number; expired?: boolean }
  /** Witch's Winion lifesteal; `label` names the source for the popup */
  | { type: 'witch_heal'; team: Team; x: number; z: number; amount: number; label: string }
  /** A God's Hand hit stopped the fighter's channel / cast (Sunray, SoS charge, ...) */
  | { type: 'interrupt'; team: Team; x: number; z: number }
  /**
   * An ability paid HP (the Ritual Circle drain); `label` names it for the popup. 2v2 only: `slot` is
   * who paid and `sourceSlot` the Witch whose circle it was (a teammate's share: slot !== sourceSlot)
   */
  | {
      type: 'hp_cost';
      team: Team;
      x: number;
      z: number;
      amount: number;
      label: string;
      slot?: FighterId;
      sourceSlot?: FighterId;
    }
  /** Fastboy's Speed of Sound ran out and he cramps up (SOS_CRAMP_SLOW_MULT slow for `duration`); `count` rotates the gag line */
  | { type: 'sos_cramp'; team: Team; x: number; z: number; duration: number; count: number }
  /** 2v2 only: Fastboy entered Active Speed of Sound and granted his living teammate a borrowed reactive Quick Step */
  | { type: 'sos_ally_quick_step'; team: Team; slot: FighterId; warriorId: string; x: number; z: number }
  /**
   * Skelly Belly Q: Skeleton Ball burst open into a Skeleton at (x, z) (`team` = the Skeleton's side),
   * and what stopped it; off an unblocked hit it lands there after its bounce back. `sparedProjId`: a
   * clash's enemy projectile, which that Skeleton spares (never set while projectile clashing is
   * disabled; kept for the event shape). `requiem`: no ball, a Requiem-boosted shot's Skeleton landing
   * (its spectral skeleton taking solid form)
   */
  | {
      type: 'skelly_ball_land';
      team: Team;
      x: number;
      z: number;
      cause: SkeletonBallBurstCause;
      sparedProjId?: number;
      requiem?: true;
    }
  /** Skelly Belly Q: Skeleton Ball shattered on a back or side wall (no Skeleton); `team` = Skelly Belly's side */
  | { type: 'skelly_ball_shatter'; team: Team; x: number; z: number }
  /**
   * Skelly Belly E: a shot of his side Requiem was speeding up ended at (x, z), `team` = his side. Off a
   * back or side wall it leaves a Skull Marker ('skull', bouncing in from there); any other way its
   * spectral skeleton breaks free as a Skeleton ('skeleton': hopping back off a hit or a guard, a
   * 'skelly_ball_land' with `requiem` once it is down; on the spot in a Solar Wind or a Soul Siphon)
   */
  | { type: 'requiem_shot_end'; team: Team; x: number; z: number; outcome: 'skull' | 'skeleton' }
  /** Skelly Belly W: Bone Wall burst up from the turf */
  | { type: 'bone_wall_up'; team: Team; x: number; z: number }
  /** Skelly Belly W: Bone Wall took damage without breaking */
  | { type: 'bone_wall_hit'; team: Team; x: number; z: number; hitsLeft: number }
  /** Skelly Belly W: Bone Wall broke or expired and released its Skeleton(s) */
  | { type: 'bone_wall_break'; team: Team; x: number; z: number; expired: boolean }
  /**
   * A first-life Skeleton died at (x, z), killed by an enemy attack or crumbling after its last sword
   * hit, and dropped a Skull Marker: it pops from there back toward its side, scattered across (every
   * drop bounces; it lands at the SkullMarker's x, z)
   */
  | { type: 'skeleton_death'; team: Team; x: number; z: number }
  /** A Skull Marker was burned to completion by Hellfire -> Cremated (terminal state) */
  | { type: 'skull_cremated'; team: Team; x: number; z: number }
  /**
   * Skelly Belly E: Requiem raised a Skeleton at (x, z): revived from a Skull Marker, or (`spawner`) popped
   * out by his side's spawner (updateRequiemSpawner): its kind and id (RequiemSpawnerKind,
   * FighterState.skellyRequiemSpawnerId); off a Sunray's beam tip, `cast` tells that Sun's casts apart
   * (its sunrayEndCount while the beam fires)
   */
  | {
      type: 'requiem_revive';
      team: Team;
      x: number;
      z: number;
      spawner?: RequiemSpawnerKind;
      spawnerId?: number;
      cast?: number;
    }
  /** Skelly Belly Passive: Skeleton sent to Heaven (no skull) */
  | { type: 'heaven_ascension'; team: Team; x: number; z: number }
  /** Deathmatch overtime triggered after 1 minute: court shrinks to 0.8x for 30s */
  | { type: 'deathmatch_start' };

export type SimEventType = SimEvent['type'];

/**
 * Pure JSON-serializable snapshot of a match tick for authoritative server sync,
 * client prediction/reconciliation, or UI rendering.
 */
export interface GameStateSnapshot {
  tick: number;
  phase: MatchPhase;
  gameplayMode: GameplayMode;
  /** Seconds left in the pre-match countdown (only meaningful in 'countdown') */
  countdownTimer: number;
  timeRemaining: number;
  status: MatchStatus;
  winner: Team | 'draw' | null;
  nextEntityId: number;
  nextSkillEntityId: number;
  /**
   * The simulation's seeded RNG (mulberry32 state): the only source of randomness in a match, so the
   * same seed and inputs replay bit-identically
   */
  rngState: number;
  /** The arena picked for the match, and the one it is played in (maps.ts resolveMapId): looks only, no physics */
  selectedMapId: MapId;
  activeMapId: ConcreteMapId;
  /** Remaining impact-freeze time; simulation movement pauses while > 0 */
  hitstopTimer: number;
  /** Every fighter by slot (FighterId): 2 in a 1v1, 4 in a 2v2 (see isTeamMatch) */
  fighters: FighterState[];
  fightersHud: FighterHud[];
  fighterHooks: FighterHookSummary[];
  skillEntities: SkillEntitySnapshot[];
  projectiles: Projectile[];
  impacts: ImpactEffectState[];
  /**
   * Pre-allocated Winion pool: WINION_MAX_PER_TEAM slots per fighter, fighter slot s owns
   * indices [s * WINION_MAX_PER_TEAM, (s + 1) * WINION_MAX_PER_TEAM) (in 1v1 a slot is its team)
   */
  winions: Winion[];
  /** Pre-allocated active Skeleton pool: SKELETON_MAX_PER_TEAM slots per team */
  skeletons: Skeleton[];
  /** Pre-allocated Skull Marker pool: SKULL_MAX_PER_TEAM slots per team */
  skulls: SkullMarker[];
  /** Pre-allocated Bone Wall pool: BONE_WALL_MAX_PER_TEAM slots per team */
  boneWalls: BoneWall[];
  /**
   * Skeleton Balls knocked back off an unblocked hit and still in the air, in the order they were
   * stopped: inert (no projectiles), each lands and bursts open into its Skeleton (SkeletonBallBounce)
   */
  skellyBounces: SkeletonBallBounce[];
  /** Boar's live Mud Puddles, oldest first (an expired one is removed) */
  mudPuddles: MudPuddle[];
  /** Quick Step's landing shockwaves still rolling out, oldest first (one is removed the tick after it reaches full size) */
  quickStepWaves: QuickStepWave[];
  /** Sun's triggered counter-orbs currently in their ~0.15s tangential peel-off curve (no hitbox yet) */
  sunOrbLaunches: SunCounterOrbLaunch[];
  /** True when Deathmatch mode is enabled for this match (triggers 30s shrinking overtime after 1 min) */
  isDeathmatch?: boolean;
  /** True once the 1-minute regulation timer has expired and True Deathmatch (30s) has begun */
  deathmatchActive?: boolean;
  /** Court shrink progress in [0, 1] (0 = 1.0x regular court, 1 = 0.8x Deathmatch court) */
  deathmatchShrinkProgress?: number;
  /** Active playable court bounds (1.0x standard, smoothly shrinking to 0.8x in Deathmatch overtime) */
  courtBounds?: CourtGeometry;
  /**
   * Set only on a 2v2 AI view (ai/teamView.ts): its match's court. A view holds two fighters, so
   * without it the AI would read the 1v1 court (aiCourtOf). A simulation's own state never sets it
   */
  court?: CourtGeometry;
  /**
   * Set only on a 2v2 AI view (ai/teamView.ts): its match's four fighters, by slot, for reads about an
   * owner or an enemy the view leaves out. A simulation's own state never sets it
   */
  match?: readonly FighterState[];
  /**
   * Set only on a 2v2 AI view of a God's Knight (ai/teamView.ts): the enemy a God's Hand cast now would lock
   * onto, the closest one, who may not be the one that AI is on. A simulation's own state never sets it
   */
  handLock?: GodsHandLock;
}

/** Who a 2v2 God's Knight's hand would lock onto right now, and how fast its fist would fall */
export interface GodsHandLock {
  readonly foe: FighterState;
  readonly hooks: FighterHookSummary;
  readonly hud: FighterHud;
  /** The pace of its fall: REQUIEM_SKELETON_SPEED_MULT while a teammate's Requiem is in effect, else 1 */
  readonly pace: number;
}

export type GameState = GameStateSnapshot;

/** A live Winion in a network snapshot, tagged with its pool slot (empty slots are not sent) */
export interface NetWinion extends Winion {
  slot: number;
}

/** A live Skeleton in a network snapshot, tagged with its pool slot */
export interface NetSkeleton extends Skeleton {
  slot: number;
}

/** A live Skull Marker in a network snapshot, tagged with its pool slot */
export interface NetSkullMarker extends SkullMarker {
  slot: number;
}

/** A live Bone Wall in a network snapshot, tagged with its pool slot */
export interface NetBoneWall extends BoneWall {
  slot: number;
}

/**
 * JSON-serializable authoritative match state for online play: everything a
 * guest client needs to mirror the host's GameSimulation. HUD summaries are
 * rebuilt on the receiving side, and only live pooled entities travel.
 */
export interface NetMatchSnapshot {
  tick: number;
  phase: MatchPhase;
  countdownTimer: number;
  hitstopTimer: number;
  combatMode: GameplayMode;
  timeRemaining: number;
  status: MatchStatus;
  winner: Team | 'draw' | null;
  nextEntityId: number;
  nextSkillEntityId?: number;
  /** The host's seeded RNG state (GameStateSnapshot.rngState) */
  rngState?: number;
  /** The host's arena (GameStateSnapshot.selectedMapId / activeMapId) */
  selectedMapId?: MapId;
  activeMapId?: ConcreteMapId;
  /** Both fighters with every warrior-specific field, statuses and match stats (online play is 1v1) */
  fighters: FighterState[];
  /** Active SkillEntity snapshots & sourceEntityId-scoped hooks */
  skillEntities?: SkillEntitySnapshot[];
  skillHooks?: SkillHooksSnapshot;
  /** Live projectiles: balls, planted swords, stealth eyeballs, Hellfire walls */
  projectiles: Projectile[];
  winions: NetWinion[];
  skeletons?: NetSkeleton[];
  skulls?: NetSkullMarker[];
  boneWalls?: NetBoneWall[];
  /** Skeleton Balls still bouncing back to land (GameStateSnapshot.skellyBounces) */
  skellyBounces?: SkeletonBallBounce[];
  mudPuddles?: MudPuddle[];
  quickStepWaves?: QuickStepWave[];
  sunOrbLaunches?: SunCounterOrbLaunch[];
  /** Present and true when Deathmatch mode is enabled for this match */
  deathmatch?: boolean;
  /** Present and true once True Deathmatch overtime (30s) is active */
  deathmatchActive?: boolean;
  /** Present with deathmatchActive: court shrink progress in [0, 1], 0 as the overtime starts */
  deathmatchShrinkProgress?: number;
  /** Per fighter slot, the attacks a Cat Leap has already been healed for dodging; absent when none has */
  catLeapDodged?: string[][];
  impacts: ImpactEffectState[];
  /** The inputs each fighter last stepped with (taunts stripped): lets a guest extrapolate */
  lastInputs: PlayerInput[];
}

/**
 * How a client blends its own locally predicted lateral movement into an
 * authoritative snapshot instead of snapping back to it (no rubber-banding).
 */
export interface SnapshotPrediction {
  /** The team this client steers and predicts */
  team: Team;
  /**
   * This client's own predicted x for `team` from about one round trip ago, the
   * moment the snapshot's host state corresponds to. The gap between that and the
   * snapshot's x is the real divergence; the rest is just latency.
   */
  pastPredictedX: number;
  /** Fraction (0..1) of the divergence corrected by this snapshot */
  blend: number;
  /** A divergence larger than this (world units) is corrected at once */
  snapDistance: number;
}

export function createEmptyPlayerInput(): PlayerInput {
  return {
    moveX: 0,
    ult: false,
    taunt: null,
    q: false,
    w: false,
  };
}
