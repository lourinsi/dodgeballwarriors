/**
 * Pure TypeScript types for the authoritative Dodge Ball Warriors engine.
 * Zero React, Three.js, or DOM imports allowed here.
 */

import type { GameSimulation } from './simulation';

export type Team = 0 | 1;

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

export type FighterStatuses = Record<FighterStatusType, number>;

export interface FighterState {
  team: Team;
  warriorId: string;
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
  /** After Rage: seconds he stays swollen once home (overhead gag line; count picks the line) */
  boarSwellTimer: number;
  boarSwellCount: number;
  /**
   * Sun: Solar Wind armed (waiting for an enemy ball to enter the field), and seconds left
   * on the active wind (0 = armed and waiting). The cooldown starts when the wind ends.
   */
  sunWindArmed: boolean;
  sunWindTimer: number;
  /** Sun: Sunray channel remaining, beam lane x, time to the next damage tick, and ticks fired so far */
  sunrayTimer: number;
  sunrayX: number;
  sunrayTickTimer: number;
  sunrayTicks: number;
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
  /** Hentopius Q Ink: follow-up globs of the burst still queued, and time to the next */
  inkBurstRemaining: number;
  inkBurstTimer: number;
  /** Hentopius E Tentacle Slap: whip time left / total, and whether the thrust phase is over */
  tentacleWhipTimer: number;
  tentacleWhipDuration: number;
  tentacleWhipResolved: boolean;
  /** The thrust already resolved on the target (hit, or parried by a shield / Flick) */
  tentacleWhipHit: boolean;
  /** Tentacle Slap: the sweep already resolved (hit, dodged or parried); separate from the thrust */
  tentacleSweepHit: boolean;
  /** Whip time (s) at which a Winion / shield / Flick stopped the tentacle (-1 = not); it retracts from there, no sweep */
  tentacleWhipBlockedAt: number;
  /** Enemy guards this Tentacle Slap has met so far: Winions killed, Bone Walls hit (1 = half damage, 2 = stopped) */
  tentacleWinionsKilled: number;
  /** The enemy Bone Wall this Tentacle Slap already went through (0 = none; it never hits it twice) */
  tentacleWallPassedId: number;
  /** Slap lane x (locked at the cast), sweep direction (-1 / 1, toward that side wall) and live tip x */
  tentacleLaneX: number;
  /** Tentacle Slap: the z its far end reaches, locked at the cast (sim.skillTargetZ) */
  tentacleTargetZ: number;
  /** Tentacle Slap sweep direction (+1 / -1), picked as the tip reaches the far end; 0 until then */
  tentacleSweepDir: number;
  tentacleTipX: number;
  /** Tentacle Slap pushed by an enemy Solar Wind: lane offset from Hentopius, and its side (0 = not caught) */
  tentacleWindSkew: number;
  tentacleWindSide: number;
  /** Tentacle Slap size (lane / body width) left after Solar Wind shrinks, and time toward the next shrink */
  tentacleSizeMult: number;
  tentacleWindShrinkTimer: number;
  /** Fastboy after Speed of Sound: cramp (85% slow) left, and how many cramps so far (rotates the caption) */
  sosCrampTimer: number;
  /** Boar Iron Hide: armor left (soaks damage while the hide is on; kept while toggled off) */
  hideArmor: number;
  /** Boar: the stagger (85% slow) left after Iron Hide shattered */
  hideBreakSlowTimer: number;
  sosCrampCount: number;
  /** Hentopius W Flick toggled on: flicks the first enemy attack that touches him, then switches off */
  tentacleFlickArmed: boolean;
  /** Hentopius Flick snap animation left, and which way (world x sign) the ball went */
  tentacleFlickTimer: number;
  tentacleFlickDir: number;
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
  /** Hentopius Flick: Hellfire burn remaining, tick cadence, and original caster */
  hellfireBurnTimer: number;
  hellfireBurnTickTimer: number;
  hellfireBurnOwnerTeam: Team;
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
  /** God's Knight: Divine Aegis raised, and the God's Hand cast lock */
  gkShieldUp: boolean;
  /** Divine Aegis active parry left: starts at the first hit, the shield drops when it runs out (0 = waiting for a hit) */
  gkParryTimer: number;
  /** Divine Aegis: hits blocked since the shield went up (it breaks at GK_PARRY_MAX_HITS) */
  gkParryHits: number;
  /**
   * Divine Aegis parry swing, visual only (nothing in play reads it): seconds left of the shield
   * swinging toward where the last parried attack was sent, and that way (world-space unit vector)
   */
  gkParrySwingTimer: number;
  gkParrySwingDirX: number;
  gkParrySwingDirZ: number;
  gkCastTimer: number;
  /** God's Hand in flight: target spot, 0 = vertical slam / -1 or +1 = sideways punch from that edge */
  gkHandActive: boolean;
  gkHandAge: number;
  gkHandX: number;
  gkHandZ: number;
  gkHandEdge: -1 | 0 | 1;
  gkHandResolved: boolean;
  gkHandHit: boolean;
  /** Witch E: a persistent Cursed Ritual Circle is still on the floor */
  witchRitualActive: boolean;
  witchRitualX: number;
  witchRitualZ: number;
  /** Seconds remaining before the Cursed Ritual Circle expires */
  witchRitualTime: number;
  /** Seconds accumulated toward the next 1 HP drain while Witch is inside the circle */
  witchTickTimer: number;
  /** Share of the normal cooldown the last Q / W cast got - sizes the HUD rings */
  qCdMult: number;
  wCdMult: number;
  /**
   * Skelly Belly E Requiem (toggle): aura farming at full speed, arms spread wide (no Q / W; revives
   * 1 skull every 0.5s; allied skeletons 2x as fast)
   */
  skellyRequiem: boolean;
  /**
   * Requiem time left until the next skull revive. It counts down only while ON, keeps its progress
   * while OFF, and waits at 0 for a skull to raise
   */
  skellyReviveTimer: number;
  /** Seconds the current Requiem has been running */
  skellyRequiemTime: number;
  /** Seconds Q / W stay locked after Requiem ends (REQUIEM_QW_UNLOCK_SEC) while his arms come down */
  skellyHandsLockTimer: number;
  /** Requiems started this match (picks each one's opening overhead bark) */
  skellyRequiemCount: number;
  /** Being thrown across the court by God's Hand (ends in a wall slam) */
  knockbackTimer: number;
  knockbackFromX: number;
  knockbackTargetX: number;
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
  /** Boar is regenerating (Iron Hide broken or unused, not at full HP) */
  regenerating: boolean;
  /** Boar Rage: running (dashes included), seconds left, remaining damage shield */
  boarRaging: boolean;
  boarRageLeft: number;
  rageShield: number;
  /** Iron Hide armor while the hide is on (0 when off / broken) */
  hideArmor: number;
  /** Locked in a Boar vs Boar midline brawl */
  boarBrawling: boolean;
  /** Sun: Solar Wind armed, and seconds left on the active field (0 = waiting for a ball) */
  sunWindArmed: boolean;
  sunWindLeft: number;
  sunrayActive: boolean;
  /** Sun: Sunray has been active long enough (>= SUNRAY_CANCEL_DELAY_SEC) to cancel with E */
  sunrayCanCancel: boolean;
  sunrayX: number;
  inkStacks: number;
  speedOfSoundActive: boolean;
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
  /** Skelly Belly: active allied skeletons, skull markers, and bone wall status on court */
  skeletonCount: number;
  skullCount: number;
  boneWallActive: boolean;
  boneWallHp: number;
  boneWallMaxHp: number;
  /** Hentopius: the Tentacle Slap (E) is out */
  tentacleOut: boolean;
  /** God's Knight: seconds left on the Divine Aegis active parry (0 = shield waiting for its first hit) */
  gkParryLeft: number;
  /** God's Knight: hits the raised Aegis can still block before it breaks */
  gkParryHitsLeft: number;
  /** Under a slow: the slowed debuff, SoS cramp, Iron Hide stagger or Cat's Yarn Patch; never while Boar rages */
  slowed: boolean;
  /** Unable to cast abilities while the timed stun is active */
  stunned: boolean;
  /** Hentopius Flick: taking delayed Hellfire burn damage */
  hellfireBurning: boolean;
  /** Q skill display name ("Solar Orb", "Mud", "Toss"...) */
  qName: string;
  /** Full Q skill name for the HUD skill badge ("Hex Bolt", "Sacred Sword"...) */
  qFullName: string;
  hasSecondary: boolean;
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
  /** Homing Ball flight; 'sideways' = running along the midline after a raging Boar */
  homingPhase?: 'pre_midline' | 'homing' | 'post_homing' | 'sideways';
  homingTimer?: number;
  /** Boar's raging mud boulder (aimed straight at the target's spot when thrown, no homing) */
  rageMud?: boolean;
  /** Hentopius Ink glob: deals 1 + the target's Ink stacks, then adds a stack */
  isInk?: boolean;
  /** Flicked by Hentopius: side-wall bounces left, and the projectile age it was flicked at */
  flickBounces?: number;
  flickedAt?: number;
  /** Box hitbox half-width on x (Hellfire wall); `radius` is then the half-depth on z */
  halfWidth?: number;
  /**
   * Hellfire fan-out: lane (-1 / 0 / 1) around spreadCenterX, spreading from spreadFromZ
   * (at the cast) to spreadToZ (fully spread). Cleared when the column is flicked.
   */
  spreadLane?: number;
  spreadCenterX?: number;
  spreadFromZ?: number;
  spreadToZ?: number;
  /** Hellfire size multiplier on the fan-out width (shrunk by each Winion it burns through) */
  sizeMult?: number;
  /** Stun applied on hit (Fastboy Homing Ball) */
  stunOnHit?: number;
  /** Passes through the target, dealing `damage` once per tick interval of contact */
  pierce?: boolean;
  /** Pierce tick cooldown for this projectile (sword) */
  tickTimer?: number;
  /** Uses the target's shared Hellfire tick instead of its own */
  burnShared?: boolean;
  /** Hentopius Flick: the flicker has already been burned; the returned column is harmless on contact */
  flickedHellfire?: boolean;
  /** Solar Wind: speed when the field caught it (restored on leaving it), and the side it curves to */
  windBaseSpeed?: number;
  windSide?: -1 | 1;
  /** Solar Wind: time spent in the blowing field toward the next shrink step */
  windShrinkTimer?: number;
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
   * Not an ultimate, but Winions treat it like one (God's Knight's Sacred Sword, Fastboy's
   * Homing Ball): the 1st it kills halves it, the 2nd stops it (ULT_WINION_ABSORB)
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
  /** Winion stealth eyeball: seconds in flight, hidden mid-flight, and revealed near its target (stays visible) */
  isStealthEyeball?: boolean;
  flightElapsed?: number;
  isInvisible?: boolean;
  stealthRevealed?: boolean;
  /** flightElapsed at the moment a hidden eyeball popped back into view (cosmetic flash) */
  revealedAt?: number;
  /** Winion eyeball: id of the Winion that spat it */
  winionId?: number;
  /** Skelly Belly Q Skeleton Ball: lobs to lobTargetZ (past midcourt, the raging-Boar line) and bursts open to spawn a Skeleton */
  isSkeletonBall?: boolean;
  lobStartZ?: number;
  lobTargetZ?: number;
}

/** Which Skelly Belly skill spawned a Skeleton (used for match stats and skill-sim attribution) */
export type SkeletonSourceSlot = 'q' | 'w' | 'e';
export type SkeletonFrontSlot = 'center' | 'left' | 'right' | 'queue';

/** Skelly Belly's summoned mini skeleton: 1 HP melee charger that does NOT block enemy attacks */
export interface Skeleton {
  /** Unique per summon (0 while the slot is empty) */
  id: number;
  active: boolean;
  ownerTeam: Team;
  sourceSlot: SkeletonSourceSlot;
  /** Projectile id of the Q Skeleton Ball that spawned it (0 if from W or E) */
  sourceProjId: number;
  x: number;
  z: number;
  /** Unit charge direction on the ground plane (never backward) */
  dirX: number;
  dirZ: number;
  hp: number;
  radius: number;
  /** True once it has entered melee engage range of the enemy fighter */
  latched: boolean;
  /** Seconds until the next melee sword swing while latched */
  swingTimer: number;
  /** Sword hits landed so far: straight to heaven once it reaches SKELETON_MAX_HITS */
  hitCount: number;
  /** Cosmetic countdown after each sword swing (drives the 3D slash pose) */
  swingAnimTimer: number;
  /** Seconds since summoned/revived (drives pop-in & run cycle) */
  age: number;
  /** Raised by E Requiem: its second life, so its next death sends it to heaven (no skull) */
  revived: boolean;
  /** Front C-pocket slot, or queue behind a waiter; null until the melee swarm assigns it */
  frontSlot: SkeletonFrontSlot | null;
  /** Midcourt-size lane for a queued skeleton: left, center, or right */
  queueLane: SkeletonFrontSlot | null;
  /** Solar Wind visual/collision shrink, independent for every live skeleton */
  sizeMult: number;
  windShrinkTimer: number;
}

/** Persistent skull marker left on the court where an allied Skeleton died for the first time */
export interface SkullMarker {
  /** Monotonic id (used to replace oldest if the per-team pool is ever full) */
  id: number;
  active: boolean;
  ownerTeam: Team;
  x: number;
  z: number;
  /** Seconds on the court (cosmetic bob / pulse) */
  age: number;
  /** Lifecycle state: transitioning (0.5s) -> skull -> burning (1.0s Hellfire exposure) -> cremated */
  state: SkullState;
  /** Seconds remaining in 'transitioning' before entering 'skull' */
  transitionTimer: number;
  /** Seconds of continuous Hellfire exposure accumulated while 'burning' */
  burnTimer: number;
  /** Dying skeleton facing direction (drives the 0.5s burying animation) */
  dirX: number;
  dirZ: number;
}

/** Skelly Belly's W Bone Wall: 20 HP barrier lasting up to maxDuration, then spawns 2 Skeletons */
export interface BoneWall {
  id: number;
  active: boolean;
  ownerTeam: Team;
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  hp: number;
  maxHp: number;
  /** Single-trigger guard so break and expiration never double-spawn */
  wallBroken: boolean;
  age: number;
  maxDuration: number;
  /** Cosmetic flash timer when chipped by a hit */
  hitFlashTimer: number;
  /** Demzo Hellfire: cosmetic flame timer while burning against the wall */
  hellfireBurnTimer: number;
  hellfireBurnTickTimer: number;
}

/** Witch's Winion: a 1 HP immobile turret that tanks one enemy projectile and spits stealth eyeballs */
export interface Winion {
  /** Unique per summon (0 while the slot is empty) */
  id: number;
  active: boolean;
  ownerTeam: Team;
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
  primary?: { name: string; shortLabel: string; description: string; attackType?: AttackType; extraTags?: readonly AttackType[] };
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
    /**
     * A toggle (Iron Hide, Flick): in Classic onUse runs once per fresh W press (no throw
     * lockout or queue), so one tap flips it; Standard mode calls it whenever W is ready
     */
    toggle?: boolean;
    /** Can be used while channeling the Sunray (Solar Wind); every other W is locked then */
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
  };
  /** Runs every `attackInterval` while playing (spawns the first shot, queues bursts) */
  onAutoAttackCycle: (fighter: FighterState, sim: GameSimulation) => void;
  /** Returns true if the ultimate fired (cooldown is then started by the sim) */
  onUseUltimate: (fighter: FighterState, sim: GameSimulation) => boolean;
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
   * Solar Wind shrank something past the burn threshold: it burned up and is gone (`team` =
   * its owner; `size` = its last hitbox radius, for the size of the flash)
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
  | { type: 'tentacle_deflect'; team: Team; x: number; z: number; kind: 'projectile' | 'sunray' }
  /** Boar regen tick (Iron Hide toggled off); `label` names the source for the popup */
  | { type: 'regen'; team: Team; x: number; z: number; amount: number; label: string }
  /** A flicked ball ricocheted off a side wall */
  | { type: 'wall_bounce'; team: Team; x: number; z: number }
  /** Hentopius E stance raised */
  | { type: 'tentacle_guard'; team: Team; x: number; z: number }
  | { type: 'shield_deflect'; team: Team; x: number; z: number; kind?: 'sunray' }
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
  | { type: 'dodge'; team: Team; warriorId: string; x: number; z: number }
  | { type: 'cat_leap_heal'; team: Team; x: number; z: number; amount: number }
  | { type: 'jump_start'; team: Team; warriorId: string; x: number; z: number }
  | { type: 'jump_land'; team: Team; warriorId: string; x: number; z: number }
  /** Cat E: the Tangled Yarn lob leaves her paw at the top of the leap (team = Cat's) */
  | { type: 'yarn_lob'; team: Team; x: number; z: number }
  /** ...and comes down at (x, z), unravelling into the patch */
  | { type: 'yarn_patch'; team: Team; x: number; z: number }
  | {
      type: 'taunt';
      team: Team;
      warriorId: string;
      x: number;
      z: number;
      text: string;
    }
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
  /** An ability paid HP (Speed of Sound or Ritual Circle drain); `label` names it for the popup */
  | { type: 'hp_cost'; team: Team; x: number; z: number; amount: number; label: string }
  /** Fastboy's Speed of Sound ran out and he cramps up (85% slow for `duration`); `count` rotates the gag line */
  | { type: 'sos_cramp'; team: Team; x: number; z: number; duration: number; count: number }
  /** Skelly Belly Q: Skeleton Ball landed past midcourt and burst open into a Skeleton */
  | { type: 'skelly_ball_land'; team: Team; x: number; z: number }
  /** Skelly Belly W: Bone Wall burst up from the turf */
  | { type: 'bone_wall_up'; team: Team; x: number; z: number }
  /** Skelly Belly W: Bone Wall took damage without breaking */
  | { type: 'bone_wall_hit'; team: Team; x: number; z: number; hpLeft: number; damage: number }
  /** Skelly Belly W: Bone Wall broke or expired and released 2 Skeletons */
  | { type: 'bone_wall_break'; team: Team; x: number; z: number; expired: boolean }
  /** A Skeleton died to an enemy attack and dropped a Skull Marker at (x, z) */
  | { type: 'skeleton_death'; team: Team; x: number; z: number }
  /** A Skull Marker was burned to completion by Hellfire -> Cremated (terminal state) */
  | { type: 'skull_cremated'; team: Team; x: number; z: number }
  /** Skelly Belly E: Requiem revived a Skeleton from a Skull Marker at (x, z) */
  | { type: 'requiem_revive'; team: Team; x: number; z: number }
  /** Skelly Belly Passive: Skeleton sent to Heaven (no skull) */
  | { type: 'heaven_ascension'; team: Team; x: number; z: number };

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
  /** Remaining impact-freeze time; simulation movement pauses while > 0 */
  hitstopTimer: number;
  fighters: [FighterState, FighterState];
  fightersHud: [FighterHud, FighterHud];
  projectiles: Projectile[];
  impacts: ImpactEffectState[];
  /**
   * Pre-allocated Winion pool: WINION_MAX_PER_TEAM slots per team, team t owns
   * indices [t * WINION_MAX_PER_TEAM, (t + 1) * WINION_MAX_PER_TEAM)
   */
  winions: Winion[];
  /** Pre-allocated active Skeleton pool: SKELETON_MAX_PER_TEAM slots per team */
  skeletons: Skeleton[];
  /** Pre-allocated Skull Marker pool: SKULL_MAX_PER_TEAM slots per team */
  skulls: SkullMarker[];
  /** Pre-allocated Bone Wall pool: BONE_WALL_MAX_PER_TEAM slots per team */
  boneWalls: BoneWall[];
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
  /** Both fighters with every warrior-specific field, statuses and match stats */
  fighters: [FighterState, FighterState];
  /** Live projectiles: balls, planted swords, stealth eyeballs, homing balls, Hellfire walls */
  projectiles: Projectile[];
  winions: NetWinion[];
  skeletons?: NetSkeleton[];
  skulls?: NetSkullMarker[];
  boneWalls?: NetBoneWall[];
  impacts: ImpactEffectState[];
  /** The inputs each fighter last stepped with (taunts stripped): lets a guest extrapolate */
  lastInputs: [PlayerInput, PlayerInput];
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
