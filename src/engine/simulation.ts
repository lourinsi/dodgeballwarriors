import {
  POOP_MAX_SLOW,
  SKILL_DENIED_HINT_SEC,
  ARM_TOGGLE_COOLDOWN_SEC,
  CLASSIC_ATTACK_COOLDOWN,
  CLASSIC_THROW_LOCKOUT,
  POOP_MAX_STACKS,
  POOP_SLOW_PER_STACK,
  SECONDARY_INITIAL_COOLDOWN_SEC,
  TAUNT_COOLDOWN_SEC,
  TAUNT_DURATION_SEC,
  COUNTDOWN_SEC,
  FIRST_ATTACK_DELAY_SEC,
  START_ULT_COOLDOWN_SEC,
  FIGHTER_RADIUS,
  HIT_FLASH_DURATION_SEC,
  HITSTOP_HIT_SEC,
  HITSTOP_KO_SEC,
  IMPACT_EFFECT_DURATION_SEC,
  MATCH_DURATION_SEC,
  PROJECTILE_SPAWN_Y,
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
  THROW_ANIM_DURATION_SEC,
  ULT_WINION_ABSORB,
  ULT_WINION_SHRINK_MULT,
} from './constants';
import {
  applyProjectileDamageReduction,
  applyProjectileSizeReduction,
  boneWallHitPower,
  inkAmplified,
  computeReducedEntityDamage,
  getAbilityId,
  isDamageReductionImmune,
  isReflectImmune,
  isSizeReductionImmune,
  resolveClosestEnemy,
  TickHitGuard,
  type PositionedTeamEntity,
} from './combatHooks';
export { isDamageReductionImmune, isSizeReductionImmune, resolveClosestEnemy };
import {
  attachFighterSkillCompatGetters,
  createEmptyFighterHookSummary,
  findSnapshotEntityByOwnerAndSkill,
  findSnapshotEntityByOwnerAndTag,
  hasSkillTag,
  hitboxHitsCircle,
  hitboxHitsRect,
  skillEntityBoundingCircle,
  SkillEntityManager,
  type FighterHookSummary,
  type SkillEntity,
  type SkillEntitySnapshot,
} from './skillEntity';
import {
  computeFlickReflection,
  FLICK_ARMED_SKILL_ID,
  markExtendingHaltAtReach,
  createDivineAegisZoneHitbox,
  createFlickCrescentHitbox,
  DIVINE_AEGIS_TUNING,
  finalizeGodsHandPostCollision,
  finalizeTentacleSlapPostCollision,
  FLICK_TUNING,
  isFlickWindowLive,
  predictFlickContactSec,
  recordDivineAegisBlock,
  recordFlickContact,
  registerPass1Skills,
  swingDivineAegisEntity,
} from './skills/pass1Skills';
import {
  IRON_HIDE_BREAK_SLOW_SEC,
  IRON_HIDE_DOWN_MOVE_MULT,
  IRON_HIDE_UP_MOVE_MULT,
  IRON_HIDE_COOLDOWN_SEC,
  BOAR_MUD_PUDDLE_DURATION_SEC,
  BOAR_MUD_PUDDLE_RADIUS,
  BOAR_RAGE_DASH_SPEED,
  BOAR_RAGE_DEFLECT_SPEED_MULT,
  BOAR_RAGE_PARRY_BASE_DEG,
  BOAR_RAGE_PARRY_EDGE_DEG,
  BOAR_RAGE_PARRY_OFFSET_DEG,
  BOAR_RAGE_PARRY_WALL_BOUNCES,
  BOAR_RAGE_DURATION_SEC,
  BOAR_IRON_HIDE_STEP_SPEED,
  BOAR_RAGE_HOLD_Z,
  BOAR_RAGE_SIZE_MULT,
  BOAR_RAGE_SWELL_AFTER_SEC,
  BOAR_BRAWL_DAMAGE,
  BOAR_BRAWL_GAP_Z,
  BOAR_BRAWL_SEC,
} from './warriors/constants/boar_skills';
import {
  SUN_BURNT_SHRAPNEL_RADIUS,
  SUN_BURNT_SHRAPNEL_RANGE,
  SUN_BURNT_SHRAPNEL_SPEED,
  SUN_COUNTER_ORB_ICD_SEC,
  SUN_COUNTER_ORB_MAX,
  SUN_COUNTER_ORB_ORBIT_SPEED,
  SUN_COUNTER_ORB_RING_RADIUS,
  SUN_COUNTER_ORB_SPEED_MULT,
  SUN_COUNTER_ORB_SPIN_DIR,
  SOLAR_WIND_COOLDOWN_SEC,
  SOLAR_WIND_DURATION_SEC,
  SOLAR_WIND_MAX_TURN_DEG,
  SOLAR_WIND_RADIUS,
  SOLAR_WIND_SLAP_SKEW_SPEED,
  SOLAR_WIND_BURN_SIZE,
  SOLAR_WIND_SHRINK_MULT,
  SOLAR_WIND_SHRINK_SEC,
  SOLAR_WIND_SPEED_MULT,
  SOLAR_WIND_TURN_DEG_PER_SEC,
  SUNRAY_END_ANIM_SEC,
  SUNRAY_END_CAPTION_SEC,
  SUNRAY_PUSH_LOCK_SEC,
  SUNRAY_BLOCK_SLIDE_SEC,
  SUNRAY_BLOCK_CLEARANCE,
  SUNRAY_STEER_SPEED,
  SUNRAY_TICK_SEC,
  SUNRAY_MUZZLE_OFFSET,
  SUNRAY_HALF_WIDTH,
} from './warriors/constants/sun_skills';
import {
  FLICK_SIZE_MULT,
  INK_BURST_DELAY_SEC,
  INK_GLOB_HALF_WIDTH,
  INK_GLOB_RADIUS,
  INK_GLOB_SPEED,
  INK_BASE_DAMAGE,
  INK_MAX_SLOW,
  INK_MAX_STACKS,
  INK_SLOW_PER_STACK,
  FLICK_MAX_BOUNCES,
  TENTACLE_DEFLECT_SPEED_MULT,
  TENTACLE_SWEEP_DAMAGE,
  TENTACLE_SWEEP_HALF_WIDTH,
  TENTACLE_WINION_ABSORB,
  TENTACLE_WINION_DAMAGE_MULT,
  TENTACLE_SLAP_DAMAGE,
  TENTACLE_SLAP_HALF_WIDTH,
  TENTACLE_WHIP_APEX_SEC,
  TENTACLE_BLOCK_RECOIL_SEC,
  TENTACLE_BLOCKED_STUN_SEC,
  TENTACLE_BLOCKED_STUN_ENABLED,
} from './warriors/constants/hentopius_skills';
import {
  // Homing Ball (retired: src/engine/skillBank.ts; its flight, steerHoming below, is commented out
  // with them; the constants now live in the bank):
  // HOMING_MAX_STEER_SPEED,
  // HOMING_SLOW_SPEED,
  // HOMING_SPEED,
  // HOMING_SIDEWAYS_SPEED,
  // HOMING_STEER_ACCEL,
  // HOMING_WINDOW_SEC,
  SOS_CHANNEL_MAX_SEC,
  SOS_MIN_CHANNEL_SEC,
  SOS_TOO_SHORT_HINT_SEC,
  SOS_MOVE_MULT,
  SOS_Q_INTERVAL_SEC,
  SOS_CRAMP_SEC,
  QUICK_STEP_AUTO_TRIGGER_LEAD_SEC,
  QUICK_STEP_COOLDOWN_SEC,
  QUICK_STEP_SOS_COOLDOWN_SEC,
  QUICK_STEP_DODGE_DIST,
  QUICK_STEP_SHOCKWAVE_DURATION_SEC,
  QUICK_STEP_SHOCKWAVE_RADIUS,
  VOLT_BALL_SOS_DAMAGE,
} from './warriors/constants/fastboy_skills';
import {
  CAT_LEAP_DODGE_HEAL,
  CAT_LEAP_PEAK_HEIGHT,
  CAT_YARNBALL_START_DELAY_SEC,
  CAT_YARN_PATCH_DEPTH,
  CAT_YARN_PATCH_DPS,
  CAT_YARN_PATCH_DURATION_SEC,
  CAT_YARN_PATCH_HALF_WIDTH,
  CAT_YARN_PATCH_LOB_DURATION_SEC,
  CAT_YARN_PATCH_TICK_SEC,
} from './warriors/constants/cat_skills';
import {
  HELLFIRE_GUARD_ABSORB,
  HELLFIRE_GUARD_SHRINK_MULT,
  HELLFIRE_LINGER_BURN_SEC,
  HELLFIRE_LINGER_TICK_DAMAGE,
  HELLFIRE_LINGER_TICK_SEC,
  HELLFIRE_TICK_SEC,
  HELLFIRE_END_HALF_WIDTH,
  HELLFIRE_END_SPACING,
  HELLFIRE_START_HALF_WIDTH,
  HELLFIRE_START_SPACING,
  HELLFIRE_WALL_BURN_SEC,
  HELLFIRE_WALL_SLOW_MULT,
  HELLFIRE_WALL_TICK_SEC,
  DEMZO_DIGEST_SEC,
  SIPHON_BEAM_HEAL,
  SIPHON_COOLDOWN_SEC,
  SIPHON_MAX_STACKS,
} from './warriors/constants/demzo_skills';
import {
  GK_DEFLECT_SPEED_MULT,
  GK_PARRY_BASE_DEG,
  GK_PARRY_EDGE_DEG,
  GK_PARRY_OFFSET_DEG,
  GK_PARRY_MAX_HITS,
  GK_SWORD_GROUND_SEC,
  GK_SWORD_SPEED,
  GK_SWORD_HIT_DAMAGE,
  GK_SWORD_TICK_DAMAGE,
  GK_SWORD_TICK_SEC,
  GODS_HAND_DAMAGE,
  GODS_HAND_STUN_SEC,
  GODS_HAND_STUN_ENABLED,
  GODS_HAND_THROW_SEC,
  GODS_HAND_WALL_DAMAGE,
} from './warriors/constants/gods_knight_skills';
import {
  WINION_LIFESPAN_SEC,
  WINION_EYEBALL_COOLDOWN_SEC,
  WINION_EYEBALL_DAMAGE,
  WINION_EYEBALL_HEAL,
  WINION_EYEBALL_RADIUS,
  WINION_EYEBALL_REVEAL_DIST,
  WINION_EYEBALL_SPEED,
  WINION_EYEBALL_STEALTH_SEC,
  WINION_FORWARD_OFFSET,
  WINION_MAX_PER_TEAM,
  WINION_HP,
  WINION_RADIUS,
  WITCH_RITUAL_COOLDOWN_MULT,
  WITCH_RITUAL_DURATION_SEC,
  WITCH_RITUAL_DRAIN_SEC,
  WITCH_RITUAL_DRAIN_HP,
  witchRitualEntryClock,
  witchRitualContains,
  winionRitualSpeed,
  witchRitualRadius,
} from './warriors/constants/witch_skills';
import {
  BONE_WALL_BREAK_SPAWN_SKELETONS,
  BONE_WALL_DURATION_SEC,
  BONE_WALL_EXPIRE_SPAWN_SKELETONS,
  BONE_WALL_HALF_DEPTH,
  BONE_WALL_HALF_WIDTH,
  BONE_WALL_MAX_HITS,
  BONE_WALL_MAX_PER_TEAM,
  BONE_WALL_POP_FORWARD_MAX,
  BONE_WALL_POP_FORWARD_MIN,
  BONE_WALL_POP_SPEED,
  REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC,
  REQUIEM_COOLDOWN_SEC,
  REQUIEM_QW_UNLOCK_SEC,
  REQUIEM_REVIVE_INTERVAL_SEC,
  REQUIEM_SKELETON_SPEED_MULT,
  SKELETON_FRONT_DEPTH,
  SKELETON_FRONT_X_SPREAD,
  SKELETON_QUEUE_DEPTH,
  SKELETON_DAMAGE,
  SKELETON_ENGAGE_RANGE,
  SKELETON_FIRST_SWING_SEC,
  SKELETON_HP,
  SKELETON_LATCH_BREAK_DIST,
  SKELETON_LOCK_AHEAD_Z,
  SKELETON_MAX_CHARGE_DEG,
  SKELETON_MAX_HITS,
  SKELETON_MAX_PER_TEAM,
  SKELETON_RADIUS,
  SKELETON_MAX_FRONT_SLOTS,
  SKELETON_SOLAR_WIND_MIN_RADIUS,
  SKELETON_SPEED,
  SKELETON_SWING_ANIM_SEC,
  SKELETON_SWING_SEC,
  SKELETON_TURN_RAD_PER_SEC,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN,
  // (projectile clashing disabled: SKELLY_BALL_CLASH_BOUNCE_MAX / _MIN commented out with it)
  SKELLY_BALL_DAMAGE,
  SKELLY_BALL_RADIUS,
  SKELLY_BALL_SPEED,
  SKELLY_NON_BACKWALL_BOUNCE_MAX,
  SKELLY_NON_BACKWALL_BOUNCE_MIN,
  SKULL_BOUNCE_LATERAL_SPREAD,
  SKULL_BURN_SEC,
  SKULL_LIFESPAN_SEC,
  SKULL_MAX_PER_TEAM,
  SKULL_RADIUS,
  SKULL_TRANSITION_SEC,
} from './warriors/constants/skelly_belly_skills';
import {
  createEmptyPlayerInput,
  type ArmedSkillHooks,
  type BoneWall,
  type DisarmReason,
  type DamageType,
  type FighterCoreState,
  type FighterHud,
  type FighterId,
  type FighterState,
  type FighterStatusType,
  type GameplayMode,
  type GameStateSnapshot,
  type ImpactEffectState,
  type MudPuddle,
  type MatchPhase,
  type NetBoneWall,
  type NetMatchSnapshot,
  type NetSkeleton,
  type NetSkullMarker,
  type NetWinion,
  type OpponentChoice,
  type PlayerInput,
  type ProjectileEffect,
  type Projectile,
  type RequiemSpawnerKind,
  type SimEvent,
  type Skeleton,
  type SkeletonSourceSlot,
  type SkeletonBallBounce,
  type SkeletonBallBurstCause,
  type SkullMarker,
  type SnapshotPrediction,
  type SubSkillId,
  type SunCounterOrbLaunch,
  type SunOrbOrigin,
  type Team,
  type Winion,
} from './types';
import {
  computeSunCounterOrbCurve,
  sunCounterOrbCatchupDuration,
  sunCounterOrbDamage,
  sunCounterOrbRadius,
  sunCounterOrbVisual,
  sunFreeOrbSlot,
  sunFusionIndex,
  sunNextCounterOrbIndex,
  sunOrbShatters,
  sunShrapnelCount,
  sunShrapnelDamage,
  sunShrapnelSpreadDeg,
  sunShrapnelVisual,
  sunReleaseShoulderSpot,
} from './warriors/sun';
import {
  createFighterLoadout,
  DEFAULT_WARRIOR_ID,
  PLAYABLE_WARRIOR_IDS,
  getWarriorDefinition,
  isWarriorId,
} from './warriors/registry';
import { canCancelSunray, fighterSunrayBeam, sunrayHitsBody, sunrayLaneBeam, sunrayTickDamage, type SunrayBeam } from './warriors/sunray';
import {
  computeDemzoMouth,
  DEMZO_MOUTH_LOCAL_Y,
  DEMZO_MOUTH_LOCAL_Z,
  siphonScale,
} from './warriors/demzo';
import { DEFAULT_MAP_ID, isConcreteMapId, normalizeMapId, resolveMapId, type MapId } from './maps';
import { isUltActive, isUltReady } from './ultReady';
import { currentMoveSpeed, ignoresSlows, isSlowed } from './movement';
import {
  boarArmorBonusApplies,
  boarBulkSpeedMult,
  boarSizeMult,
  ironHideArmorOf,
  isBoarRageDashing,
  isBoarRaging,
  rageArmorOf,
  standZOf,
} from './warriors/boar';
import { isCatLeaping } from './warriors/cat';
import { fireVoltBall, hasQuickSteppedShot, quickStepDodgesShot, quickStepThreats } from './warriors/fastboy';
import {
  boneWallFullHits,
  boneWallLineZ,
  boneWallPopHopX,
  requiemInEffect,
  requiemPopSpot,
  isHunterSkeleton,
  skellyDirectHitHopX,
  skellyRequiemStateOf,
  skellyStartSkullSpots,
  skullBounceLandingX,
} from './warriors/skellyBelly';
import { COURT_1V1, spawnXForSlot, type CourtGeometry } from './court';
import {
  DEATHMATCH_OVERTIME_DURATION_SEC,
  DEATHMATCH_SHRINK_DURATION_SEC,
  courtForMatch,
  getCourtBounds,
  gkSwordStickZ,
  godsHandPunchX,
  godsHandThrowX,
  interpolateCourtBounds,
  skeletonAscendZ,
} from './deathmatch';
import {
  gulpsSunrayOf,
  nearestLivingEnemy,
  opponentOf,
  ownerSlotOf,
  shotStrictlyAtTeammate,
  skeletonWindSun,
  teamAlive,
  teamOfSlot,
  teammateOf,
  validateTeamLineup,
} from './teams';
import { ritualAllyCostShare } from './teamBuffs';
import {
  tentacleWhipEndZ,
  tentacleWhipReach,
} from './warriors/tentacle';

/**
 * Resolves the Vs AI opponent pick: a specific playable warrior id stays as-is,
 * 'random' (or anything unknown) rolls a playable warrior. Call once per match.
 */
export function resolveOpponentChoice(
  choice: OpponentChoice,
  random: () => number = Math.random,
): string {
  if (choice !== 'random' && isWarriorId(choice) && PLAYABLE_WARRIOR_IDS.includes(choice)) {
    return choice;
  }
  const pool = PLAYABLE_WARRIOR_IDS;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

/** Moves value toward target by at most step (lands exactly on target) */
function approach(value: number, target: number, step: number): number {
  if (Math.abs(target - value) <= step) return target;
  return value + Math.sign(target - value) * step;
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** 3, 2, 1 beat for the remaining countdown seconds */
function countdownBeat(secondsLeft: number): number {
  return clamp(Math.ceil(secondsLeft / (COUNTDOWN_SEC / 3) - 1e-6), 1, 3);
}

function createInitialFighter(
  slot: FighterId,
  warriorId: string,
  mode: GameplayMode,
  court: CourtGeometry,
  getEntities: () => readonly (SkillEntity | SkillEntitySnapshot)[],
  getHooks: () => FighterHookSummary,
): FighterState {
  const warrior = getWarriorDefinition(warriorId);
  const team = teamOfSlot(slot);
  const isTeam0 = team === 0;

  const core: FighterCoreState = {
    id: slot,
    team,
    warriorId: warrior.id,
    loadout: createFighterLoadout(warrior.id, mode),
    x: spawnXForSlot(slot, court),
    y: 0,
    z: isTeam0 ? court.p1BaselineZ : court.p2BaselineZ,
    vx: 0,
    facingZ: isTeam0 ? -1 : 1,
    hp: warrior.maxHp,
    maxHp: warrior.maxHp,
    moveSpeed: warrior.baseMoveSpeed,
    radius: FIGHTER_RADIUS,
    jumpTimer: 0,
    jumpDuration: 0,
    tauntTimer: 0,
    tauntText: null,
    tauntCount: 0,
    throwHand: 1,
    qCooldown: 0,
    // Cat's Yarnball (W) follows her Hairball (Q) 0.5s later, so the two fire in a 1-2 rhythm
    wCooldown: warrior.secondary
      ? warrior.id === 'cat'
        ? mode === 'classic'
          ? CAT_YARNBALL_START_DELAY_SEC
          : FIRST_ATTACK_DELAY_SEC + CAT_YARNBALL_START_DELAY_SEC
        : SECONDARY_INITIAL_COOLDOWN_SEC
      : 0,
    throwLockout: 0,
    queuedThrow: null,
    tauntCooldown: 0,
    // Iron Hide (W) is a toggle that starts the match on
    hideState: warriorId === 'boar' ? 'up' : 'off',
    poopStacks: 0,
    regenTimer: 0,
    boarRageTimer: 0,
    boarDashingMid: false,
    boarDashingHome: false,
    boarRageShield: 0,
    boarBrawlTimer: 0,
    boarBrawlX: 0,
    boarBrawled: false,
    boarSwellTimer: 0,
    boarSwellCount: 0,
    sunWindArmed: false,
    sunWindTimer: 0,
    sunOrbCount: 0,
    sunOrbs: [],
    sunOrbSlots: [],
    sunOrbIcdTimer: 0,
    sunOrbAngle: 0,
    quickStepArmed: false,
    demzoSiphonArmed: false,
    wArmToggleTimer: 0,
    eArmToggleTimer: 0,
    wArmedLast: false,
    eArmedLast: false,
    wArmHoldLatch: false,
    eArmHoldLatch: false,
    sunrayTimer: 0,
    sunrayX: 0,
    sunrayTickTimer: 0,
    sunrayLength: 0,
    sunrayWallId: 0,
    sunrayWallDistance: 0,
    sunrayWinionId: 0,
    sunrayWinionDistance: 0,
    sunrayEndTimer: 0,
    sunrayEndCaptionTimer: 0,
    sunrayEndCount: 0,
    sunrayPushTimer: 0,
    sunraySlideTimer: 0,
    sunraySlideFromX: 0,
    sunraySlideToX: 0,
    inkStacks: 0,
    inkSlowHeld: 0,
    sunrayStacks: 0,
    inkBurstRemaining: 0,
    inkBurstTimer: 0,
    sosCrampTimer: 0,
    hideArmor: 0,
    hideBreakSlowTimer: 0,
    sosCrampCount: 0,
    speedOfSoundTimer: 0,
    sosChanneling: false,
    sosCharge: 0,
    sosTooShortTimer: 0,
    skillDeniedTimer: 0,
    skillDeniedReason: '',
    siphonStacks: 0,
    demzoDigestTimer: 0,
    demzoGrabTimer: 0,
    demzoGrabX: 0,
    demzoGrabZ: 0,
    demzoGulpingSunray: false,
    demzoGulpTime: 0,
    demzoMouthX: 0,
    demzoMouthY: DEMZO_MOUTH_LOCAL_Y,
    demzoMouthZ: (isTeam0 ? court.p1BaselineZ : court.p2BaselineZ) + (isTeam0 ? -1 : 1) * DEMZO_MOUTH_LOCAL_Z,
    demzoHellfireCastTimer: 0,
    hellfireTickTimer: 0,
    inHellfire: false,
    hellfireBurnTimer: 0,
    hellfireBurnTickTimer: 0,
    hellfireBurnOwnerTeam: team,
    yarnLobTimer: 0,
    yarnLobFromX: 0,
    yarnLobFromY: 0,
    yarnLobFromZ: 0,
    yarnPatchTimer: 0,
    yarnPatchX: 0,
    yarnPatchZ: 0,
    yarnPatchSeq: 0,
    yarnPatchBurnTimer: 0,
    yarnTangled: false,
    inMudPuddle: false,
    witchRitualActive: false,
    witchRitualX: 0,
    witchRitualZ: 0,
    witchTickTimer: 0,
    witchRitualTime: 0,
    qCdMult: 1,
    wCdMult: 1,
    skellyRequiem: false,
    skellyReviveTimer: 0,
    skellyRequiemTime: 0,
    skellyHandsLockTimer: 0,
    skellyRequiemCount: 0,
    skellyRequiemPopTimer: REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC,
    skellyRequiemPopSide: -1,
    skellyRequiemSpawner: null,
    skellyRequiemSpawnerId: 0,
    skellyRequiemSpawnerX: 0,
    skellyRequiemSpawnerZ: 0,
    skellyRequiemSpawnerHalfWidth: 0,
    knockbackTimer: 0,
    knockbackFromX: 0,
    knockbackTargetX: 0,
    ultWasDown: false,
    wWasDown: false,
    qWasDown: false,
    attackTimer: FIRST_ATTACK_DELAY_SEC,
    attackInterval: warrior.attackInterval,
    burstShotsRemaining: 0,
    burstDelayTimer: 0,
    ultCooldown: START_ULT_COOLDOWN_SEC,
    ultMaxCooldown: warrior.ultimate.maxCooldown,
    hitFlashTimer: 0,
    throwAnimTimer: 0,
    statuses: {
      invulnerable: 0,
      slowed: 0,
      stunned: 0,
    },
    hitsLanded: 0,
    dodgesCount: 0,
    damageDealt: 0,
    projectilesThrown: 0,
    specialsUsed: 0,
  };
  const fighter = attachFighterSkillCompatGetters(core as FighterState, getEntities, getHooks);
  if (warrior.id === 'boar') {
    if (boarArmorBonusApplies(court.format)) fighter.boarArmorBonus = true;
    fighter.hideArmor = ironHideArmorOf(fighter);
  }
  return fighter;
}

/** Column order for lining up extra Winions: her lane first, then alternating sides */
const WINION_SPOT_COLUMNS = [0, -1, 1, -2, 2, -3, 3];

function createWinion(team: Team): Winion {
  return {
    id: 0,
    active: false,
    ownerTeam: team,
    x: 0,
    z: 0,
    hp: 0,
    radius: WINION_RADIUS,
    attackTimer: 0,
    age: 0,
    spitTimer: 0,
    sunrayStacks: 0,
  };
}

function cloneFighter(
  fighter: FighterState,
  getEntities: () => readonly (SkillEntity | SkillEntitySnapshot)[] = () => [],
  getHooks: () => FighterHookSummary = createEmptyFighterHookSummary,
): FighterState {
  const copy: FighterCoreState = {
    ...(fighter as FighterCoreState),
    id: fighter.id ?? fighter.team,
    loadout: fighter.loadout ? { ...fighter.loadout } : createFighterLoadout(fighter.warriorId, 'standard'),
    sunOrbs: [...(fighter.sunOrbs ?? [])],
    sunOrbSlots: [...(fighter.sunOrbSlots ?? [])],
    statuses: { ...fighter.statuses },
  };
  return attachFighterSkillCompatGetters(copy as FighterState, getEntities, getHooks);
}

function copyInputInto(target: PlayerInput, source: PlayerInput): void {
  target.moveX = source.moveX;
  target.ult = source.ult;
  target.taunt = null;
  target.q = source.q;
  target.w = source.w;
}

/**
 * Pools hold `perFighter` slots for each fighter, fighter slot s owning [s * perFighter, (s + 1) * perFighter)
 * (1v1: Team 0's slots, then Team 1's). A 2v2 tags each pooled entity with its owner's slot.
 */
function createPool<T extends { ownerSlot?: FighterId }>(
  perFighter: number,
  fighterCount: number,
  create: (team: Team) => T,
): T[] {
  return Array.from({ length: perFighter * fighterCount }, (_, i) => {
    const slot = Math.floor(i / perFighter);
    const entity = create(teamOfSlot(slot));
    if (fighterCount > 2) entity.ownerSlot = slot;
    return entity;
  });
}

function createWinionPool(fighterCount = 2): Winion[] {
  return createPool(WINION_MAX_PER_TEAM, fighterCount, createWinion);
}

function createSkeleton(team: Team): Skeleton {
  return {
    id: 0,
    active: false,
    ownerTeam: team,
    sourceSlot: 'q',
    sourceProjId: 0,
    x: 0,
    z: 0,
    dirX: 0,
    dirZ: team === 0 ? -1 : 1,
    hp: 0,
    radius: SKELETON_RADIUS,
    latched: false,
    latchTargetId: 0,
    swingTimer: 0,
    hitCount: 0,
    swingAnimTimer: 0,
    age: 0,
    revived: false,
    noSkull: false,
    frontSlot: null,
    queueLane: null,
    sizeMult: 1,
    windShrinkTimer: 0,
    sparedProjId: 0,
  };
}

function createSkeletonPool(fighterCount = 2): Skeleton[] {
  return createPool(SKELETON_MAX_PER_TEAM, fighterCount, createSkeleton);
}

function createSkullMarker(team: Team): SkullMarker {
  return {
    id: 0,
    active: false,
    ownerTeam: team,
    x: 0,
    z: 0,
    age: 0,
    state: 'skull',
    transitionTimer: 0,
    lifeTimer: 0,
    burnTimer: 0,
    dirX: 0,
    dirZ: team === 0 ? -1 : 1,
    airTimer: 0,
    airSec: 0,
    launchX: 0,
    launchZ: 0,
  };
}

/** Age of a skull already buried as the match starts: long enough that it is drawn settled, its pop-in over */
const START_SKULL_AGE_SEC = SKULL_TRANSITION_SEC + 1;

function createSkullPool(fighterCount = 2): SkullMarker[] {
  return createPool(SKULL_MAX_PER_TEAM, fighterCount, createSkullMarker);
}

function createBoneWall(team: Team): BoneWall {
  return {
    id: 0,
    active: false,
    ownerTeam: team,
    x: 0,
    z: 0,
    halfWidth: BONE_WALL_HALF_WIDTH,
    halfDepth: BONE_WALL_HALF_DEPTH,
    hitsLeft: 0,
    maxHits: BONE_WALL_MAX_HITS,
    wallBroken: false,
    age: 0,
    maxDuration: BONE_WALL_DURATION_SEC,
    hitFlashTimer: 0,
    hellfireBurnTimer: 0,
    hellfireBurnTickTimer: 0,
    hellfireIgnited: false,
    hellfireContactTick: -1,
    inkStacks: 0,
    sunrayStacks: 0,
  };
}

/** The Skelly Belly whose Skeleton a Skeleton Ball carries (his, even once a Flick / an Aegis sent it back) */
function skeletonBallOwnerSlot(proj: Readonly<Projectile>): FighterId {
  return proj.skeletonSlot ?? proj.skeletonTeam ?? ownerSlotOf(proj);
}

function createBoneWallPool(fighterCount = 2): BoneWall[] {
  return createPool(BONE_WALL_MAX_PER_TEAM, fighterCount, createBoneWall);
}

function buildFighterHud(
  fighter: FighterState,
  opponent: Readonly<FighterState>,
  projectiles: readonly Projectile[],
  winions: readonly Winion[],
  skeletons: readonly Skeleton[],
  skulls: readonly SkullMarker[],
  boneWalls: readonly BoneWall[],
  skillEntities: readonly SkillEntitySnapshot[] = [],
  hooks: Readonly<FighterHookSummary> = createEmptyFighterHookSummary(),
  allHooks?: readonly FighterHookSummary[],
  allFighters?: readonly FighterState[],
  wDisabled = false,
): FighterHud {
  const warrior = getWarriorDefinition(fighter.warriorId);
  const blockerEntity = findSnapshotEntityByOwnerAndTag(skillEntities, fighter.id, 'blocker', false);
  const reflectorEntity = findSnapshotEntityByOwnerAndTag(skillEntities, fighter.id, 'reflector', false);
  const slapEntity = findSnapshotEntityByOwnerAndSkill(skillEntities, fighter.id, 'tentacle_slap', false);
  const shieldUp = blockerEntity !== undefined;
  const parryTimer = typeof blockerEntity?.data.parryTimer === 'number' ? blockerEntity.data.parryTimer : 0;
  const parryHits = typeof blockerEntity?.data.parryHits === 'number' ? blockerEntity.data.parryHits : 0;

  let winionCount = 0;
  for (const w of winions) if (w.active && ownerSlotOf(w) === fighter.id) winionCount++;
  let skeletonCount = 0;
  for (const s of skeletons) if (s.active && ownerSlotOf(s) === fighter.id) skeletonCount++;
  let skullCount = 0;
  for (const sk of skulls) if (sk.active && ownerSlotOf(sk) === fighter.id && sk.state !== 'cremated') skullCount++;
  let boneWallActive = false;
  let boneWallHits = 0;
  let boneWallMaxHits = BONE_WALL_MAX_HITS;
  for (const bw of boneWalls) {
    if (bw.active && ownerSlotOf(bw) === fighter.id) {
      boneWallActive = true;
      if (bw.hitsLeft > boneWallHits) {
        boneWallHits = bw.hitsLeft;
        boneWallMaxHits = bw.maxHits;
      }
    }
  }
  // Every fighter's hooks by slot (isUltReady reads this fighter's)
  const hookPair: FighterHookSummary[] = allHooks
    ? allHooks.slice()
    : Array.from({ length: Math.max(2, fighter.id + 1) }, (_, slot) =>
        slot === fighter.id ? { ...hooks } : createEmptyFighterHookSummary(),
      );

  const alive = fighter.hp > 0;
  const skellyRequiemLingering = alive && !fighter.skellyRequiem && fighter.skellyHandsLockTimer > 0;
  const roster = allFighters ?? [fighter];
  let requiemAnyOn = false;
  let requiemAnyEffect = false;
  for (const ally of roster) {
    if (ally.team !== fighter.team || ally.warriorId !== 'skelly_belly' || !requiemInEffect(ally)) continue;
    requiemAnyEffect = true;
    if (ally.skellyRequiem) requiemAnyOn = true;
  }
  const requiemBuffed = alive && requiemAnyEffect;
  const requiemLingering = requiemBuffed && !requiemAnyOn;
  let sosAllyQuickStepActive = false;
  if (alive && roster.length > 2 && fighter.warriorId !== 'fastboy') {
    for (const ally of roster) {
      if (
        ally.id !== fighter.id &&
        ally.team === fighter.team &&
        ally.warriorId === 'fastboy' &&
        ally.hp > 0 &&
        ally.speedOfSoundTimer > 0
      ) {
        sosAllyQuickStepActive = true;
        break;
      }
    }
  }
  const hellfireBurning = alive && fighter.hellfireBurnTimer > 0;
  const yarnTangled = alive && fighter.yarnTangled;
  const burning = hellfireBurning || (alive && fighter.inHellfire) || (yarnTangled && CAT_YARN_PATCH_DPS > 0);
  const regenerating = alive && fighter.hp < fighter.maxHp && fighter.demzoGulpingSunray && SIPHON_BEAM_HEAL > 0;

  return {
    team: fighter.team,
    warriorId: warrior.id,
    warriorName: warrior.name,
    hp: fighter.hp,
    maxHp: fighter.maxHp,
    ultCooldown: fighter.ultCooldown,
    ultMaxCooldown: fighter.ultMaxCooldown,
    qCooldown: fighter.qCooldown,
    wCooldown: fighter.wCooldown,
    tauntCooldown: fighter.tauntCooldown,
    ultName: warrior.ultimate.name,
    ultShortLabel: warrior.ultimate.shortLabel,
    ultIcon: warrior.ultimate.icon ?? '🐾',
    ultLeap: (warrior.ultimate.kind ?? 'leap') === 'leap',
    wIcon: warrior.secondary?.icon ?? '🧶',
    ultActive: isUltActive(fighter, warrior, skillEntities, hooks),
    ultReady: isUltReady(fighter, { skillEntities: [...skillEntities], fighterHooks: hookPair }),
    hideState: fighter.hideState,
    poopStacks: fighter.poopStacks,
    regenerating,
    boarRaging: fighter.boarRageTimer > 0 || fighter.boarDashingMid || fighter.boarDashingHome,
    boarRageLeft: fighter.boarRageTimer,
    rageShield: fighter.boarRageShield,
    hideArmor: fighter.hideState === 'up' ? fighter.hideArmor : 0,
    hideArmorMax: ironHideArmorOf(fighter),
    rageShieldMax: rageArmorOf(fighter),
    boarBrawling: fighter.boarBrawlTimer > 0,
    sunWindArmed: fighter.sunWindArmed,
    sunWindLeft: fighter.sunWindArmed ? Math.max(0, fighter.sunWindTimer) : 0,
    sunOrbCount: fighter.sunOrbCount,
    sunOrbsArmed: fighter.sunOrbCount > 0 && fighter.sunrayTimer <= 0,
    quickStepArmed: fighter.quickStepArmed,
    sunrayActive: fighter.sunrayTimer > 0,
    sunrayCanCancel: canCancelSunray(fighter, allFighters ?? [opponent], hooks.cancelLock),
    sunrayX: fighter.sunrayX,
    inkStacks: fighter.inkStacks,
    inkSlowHeld: isCatLeaping(fighter) ? fighter.inkStacks : fighter.inkSlowHeld,
    speedOfSoundActive: fighter.speedOfSoundTimer > 0,
    sosCrampLeft: alive && fighter.warriorId === 'fastboy' ? Math.max(0, fighter.sosCrampTimer) : 0,
    sosAllyQuickStepActive,
    sosAllyQuickStepCooldown: sosAllyQuickStepActive ? Math.max(0, fighter.sosAllyQuickStepCooldown ?? 0) : 0,
    sosChanneling: fighter.sosChanneling,
    sosCharge: clamp(fighter.sosCharge / SOS_CHANNEL_MAX_SEC, 0, 1),
    ultChannel: warrior.ultimate.kind === 'channel',
    ultStance: warrior.ultimate.kind === 'stance',
    siphonStacks: fighter.siphonStacks,
    digesting: fighter.demzoDigestTimer > 0,
    gulpingSunray: fighter.demzoGulpingSunray,
    demzoMouthX: fighter.demzoMouthX,
    demzoMouthY: fighter.demzoMouthY,
    demzoMouthZ: fighter.demzoMouthZ,
    gkShieldUp: shieldUp,
    gkCasting: hooks.castLock,
    hellfireCasting: fighter.demzoHellfireCastTimer > 0,
    // Flick armed (waiting for its trigger) or its C-curve live
    tentacleDeflecting:
      reflectorEntity !== undefined ||
      skillEntities.some((e) => e.ownerId === fighter.id && e.skillId === FLICK_ARMED_SKILL_ID && e.state === 'active'),
    siphonArmed: fighter.demzoSiphonArmed,
    witchRitualActive: fighter.witchRitualActive,
    witchRitualInside:
      fighter.witchRitualActive &&
      witchRitualContains(fighter.x, fighter.z, fighter.witchRitualX, fighter.witchRitualZ),
    witchRitualTime: fighter.witchRitualTime,
    witchRitualX: fighter.witchRitualX,
    witchRitualZ: fighter.witchRitualZ,
    winionActive: winionCount > 0,
    winionCount,
    skellyRequiem: fighter.skellyRequiem,
    skellyRequiemTime: fighter.skellyRequiem ? fighter.skellyRequiemTime : 0,
    skellyRequiemState: fighter.skellyRequiem
      ? skellyRequiemStateOf(skullCount, skeletonCount, boneWallActive || fighter.skellyRequiemSpawner !== null)
      : null,
    skellyHandsLockLeft: Math.max(0, fighter.skellyHandsLockTimer),
    skellyRequiemLingering,
    requiemBuffed,
    requiemLingering,
    skeletonCount,
    skullCount,
    boneWallActive,
    boneWallHits,
    boneWallMaxHits,
    tentacleOut: slapEntity !== undefined,
    gkParryLeft: shieldUp ? Math.max(0, parryTimer) : 0,
    gkParryHitsLeft: shieldUp ? Math.max(0, GK_PARRY_MAX_HITS - parryHits) : 0,
    slowed: isSlowed(fighter, hooks),
    stunned: fighter.statuses.stunned > 0,
    hellfireBurning,
    burning,
    yarnTangled,
    inMudPuddle: alive && fighter.inMudPuddle,
    qName: warrior.primary?.shortLabel ?? 'Toss',
    qFullName: warrior.primary?.name ?? 'Toss',
    hasSecondary: warrior.secondary !== undefined,
    ...(wDisabled || warrior.secondary?.enabled === false ? { wDisabled: true } : {}),
    wGateReason: warrior.secondary?.castGate ? warrior.secondary.castGate(fighter, projectiles, opponent, skeletons) : null,
    wName: warrior.secondary?.name ?? warrior.classicSecondary?.name ?? 'Quick',
    wShortLabel: warrior.secondary?.shortLabel ?? warrior.classicSecondary?.shortLabel ?? 'QUICK',
    // Max = the cooldown the last cast actually got (QUICK_STEP_SOS_COOLDOWN_SEC for Fastboy while Active SOS is running)
    wMaxCooldown:
      fighter.warriorId === 'fastboy' && fighter.speedOfSoundTimer > 0
        ? QUICK_STEP_SOS_COOLDOWN_SEC
        : (warrior.secondary?.maxCooldown ?? warrior.classicWCooldown ?? CLASSIC_ATTACK_COOLDOWN) * fighter.wCdMult,
    qMaxCooldown: (warrior.secondary ? fighter.attackInterval : warrior.classicQCooldown ?? CLASSIC_ATTACK_COOLDOWN) * fighter.qCdMult,
    isAirborne: fighter.jumpTimer > 0 || fighter.y > 0.05,
    attackProgress:
      fighter.attackInterval > 0
        ? clamp(1 - fighter.attackTimer / (fighter.attackInterval * fighter.qCdMult), 0, 1)
        : 0,
    tauntText: fighter.tauntText,
    tauntTimer: fighter.tauntTimer,
  };
}

function cloneSkillEntitySnapshot(s: SkillEntitySnapshot): SkillEntitySnapshot {
  return {
    ...s,
    position: { ...s.position },
    velocity: { ...s.velocity },
    facing: { ...s.facing },
    hitbox: { ...s.hitbox },
    anchor: { ...s.anchor },
    tags: [...s.tags],
    links: { ...s.links },
    hitTargetIds: [...s.hitTargetIds],
    data: { ...s.data },
  };
}

function cloneSnapshot(source: GameStateSnapshot): GameStateSnapshot {
  const skillEntities = source.skillEntities.map(cloneSkillEntitySnapshot);
  const fighterHooks: FighterHookSummary[] = source.fighterHooks.map((h) => ({ ...h }));
  const fighters = source.fighters.map((f, slot) =>
    cloneFighter(f, () => skillEntities, () => fighterHooks[slot]),
  );
  return {
    tick: source.tick,
    phase: source.phase,
    gameplayMode: source.gameplayMode,
    countdownTimer: source.countdownTimer,
    timeRemaining: source.timeRemaining,
    status: source.status,
    winner: source.winner,
    nextEntityId: source.nextEntityId,
    nextSkillEntityId: source.nextSkillEntityId,
    rngState: source.rngState,
    selectedMapId: source.selectedMapId,
    activeMapId: source.activeMapId,
    hitstopTimer: source.hitstopTimer,
    fighters,
    fighterHooks,
    skillEntities,
    fightersHud: fighters.map((f, slot) =>
      buildFighterHud(
        f,
        opponentOf(fighters, f),
        source.projectiles,
        source.winions,
        source.skeletons,
        source.skulls,
        source.boneWalls,
        skillEntities,
        fighterHooks[slot],
        fighterHooks,
        fighters,
      ),
    ),
    projectiles: source.projectiles.map((p) => ({ ...p })),
    impacts: source.impacts.map((imp) => ({ ...imp })),
    winions: source.winions.map((w) => ({ ...w })),
    skeletons: source.skeletons.map((s) => ({ ...s })),
    skulls: source.skulls.map((sk) => ({ ...sk })),
    boneWalls: source.boneWalls.map((bw) => ({ ...bw })),
    skellyBounces: source.skellyBounces.map((b) => ({ ...b })),
    mudPuddles: source.mudPuddles.map((m) => ({ ...m })),
    quickStepWaves: source.quickStepWaves.map((w) => ({ ...w })),
    sunOrbLaunches: source.sunOrbLaunches.map((l) => ({ ...l })),
    isDeathmatch: source.isDeathmatch ?? false,
    deathmatchActive: source.deathmatchActive ?? false,
    deathmatchShrinkProgress: source.deathmatchShrinkProgress ?? 0,
    courtBounds:
      source.courtBounds ??
      interpolateCourtBounds(fighters.length > 2 ? '2v2' : '1v1', source.deathmatchShrinkProgress ?? 0),
  };
}

/** The numbers a parry sends a shot back on (GameSimulation.parryProjectile): each parrying skill has its own */
interface ParryTuning {
  readonly speedMult: number;
  readonly baseDeg: number;
  readonly edgeDeg: number;
  readonly offsetDeg: number;
  readonly wallBounces: number;
}

const AEGIS_PARRY: ParryTuning = {
  speedMult: GK_DEFLECT_SPEED_MULT,
  baseDeg: GK_PARRY_BASE_DEG,
  edgeDeg: GK_PARRY_EDGE_DEG,
  offsetDeg: GK_PARRY_OFFSET_DEG,
  wallBounces: FLICK_MAX_BOUNCES,
};

const BOAR_RAGE_PARRY: ParryTuning = {
  speedMult: BOAR_RAGE_DEFLECT_SPEED_MULT,
  baseDeg: BOAR_RAGE_PARRY_BASE_DEG,
  edgeDeg: BOAR_RAGE_PARRY_EDGE_DEG,
  offsetDeg: BOAR_RAGE_PARRY_OFFSET_DEG,
  wallBounces: BOAR_RAGE_PARRY_WALL_BOUNCES,
};

/** Where a raging Boar holds: short of the center line, on his own side (team 0 owns +z) */
function boarRageHoldZ(team: Team): number {
  return (team === 0 ? 1 : -1) * BOAR_RAGE_HOLD_Z;
}

/** The way a shot is going along the court (+1 = +z): its vz's sign, else its side's throwing way (team 0 throws -z) */
function shotTravelZ(proj: Readonly<Pick<Projectile, 'vz' | 'ownerTeam'>>): number {
  return Math.sign(proj.vz) || (proj.ownerTeam === 0 ? -1 : 1);
}

/**
 * Permanent stack slows on a fighter's move speed: Poop (25% a stack, max 75%) and Ink (15% a
 * stack, max INK_MAX_SLOW; those a Rage holds off do not count, nor does Poop then). Callers skip it for a Boar on
 * his Rage dashes and a Cat in mid-leap (ignoresSlows).
 */
function stackSlowMult(fighter: Readonly<FighterState>): number {
  return (
    (isBoarRaging(fighter) ? 1 : 1 - Math.min(POOP_MAX_SLOW, POOP_SLOW_PER_STACK * fighter.poopStacks)) *
    (1 - Math.min(INK_MAX_SLOW, INK_SLOW_PER_STACK * Math.max(0, fighter.inkStacks - fighter.inkSlowHeld)))
  );
}

/** Options for a new GameSimulation */
export interface GameSimulationOptions {
  /** The arena (default Random), and a number mixed into a Random roll (default 0): see setMap */
  selectedMapId?: MapId;
  mapSeed?: number;
  /** Seed of the match RNG (default DEFAULT_RNG_SEED): the same seed and inputs play the same match */
  seed?: number;
  /** Play on the 30%-shorter 0.7x x 0.7x Deathmatch court */
  deathmatch?: boolean;
  /**
   * Sub-mechanics switched off for the whole simulation (every reset too), by fighter slot: the ablations
   * of `npm run skills -- --subskills`. Left out in every real match: everything is on
   */
  disabledSubSkills?: readonly (readonly SubSkillId[])[];
}

/**
 * The warriors of a match by fighter slot: [Team 0, Team 1] for a 1v1, or a 2v2's four in slot order
 * [A0, B0, A1, B1] (see teams.ts lineupToSlots for teamA / teamB lineups)
 */
export type MatchWarriorIds = readonly [string, string] | readonly [string, string, string, string];

/**
 * The match's warriors by slot. A 2v2 with the same warrior twice on one team is refused (it throws,
 * before anything changes): a team's two warriors must differ (teams.ts validateTeamLineup). One
 * warrior on both teams, and the same duo on both sides, are fine.
 */
function normalizeWarriorIds(ids: readonly string[]): string[] {
  const normalized = ids.length >= 4 ? [ids[0], ids[1], ids[2], ids[3]] : [ids[0], ids[1]];
  const problems = validateTeamLineup(normalized);
  if (problems.length > 0) throw new Error(`Invalid 2v2 lineup [${normalized.join(', ')}]: ${problems.join('; ')}`);
  return normalized;
}

/** The match RNG's seed when none is given */
export const DEFAULT_RNG_SEED = 1;

/** Any seed as the RNG's uint32 state (non-finite seeds count as 0) */
function rngStateFromSeed(seed: number): number {
  return Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
}

/** Melee slots taken on one target, per lane */
interface FrontSlotCounts {
  center: number;
  left: number;
  right: number;
  total: number;
}

/** The front slot a skeleton latching on takes: center, then left, then right, else the least taken */
/**
 * What a skeleton latches onto and hacks at besides the enemy fighter: an enemy Mr. Eyeball (Winion)
 * or Bone Wall, by its entity id (`Skeleton.latchTargetId`; every entity draws from one id counter)
 */
type SkeletonGuard = Winion | BoneWall;

/** A Bone Wall (a wide row of bones) rather than a round Mr. Eyeball, told apart by its shape */
function isBoneWallGuard(guard: SkeletonGuard): guard is BoneWall {
  return 'halfDepth' in guard;
}

/** Guard choice among those in reach: the nearer by surface gap wins, an exact tie the lower entity id */
function guardBeats(gap: number, id: number, bestGap: number, best: SkeletonGuard | null): boolean {
  if (best === null || gap < bestGap - 1e-9) return true;
  return Math.abs(gap - bestGap) <= 1e-9 && id < best.id;
}

function pickFrontSlot(counts: Readonly<FrontSlotCounts>): 'center' | 'left' | 'right' {
  if (counts.center === 0) return 'center';
  if (counts.left === 0) return 'left';
  if (counts.right === 0) return 'right';
  const available: ('center' | 'left' | 'right')[] = ['left', 'right', 'center'];
  return available.sort((a, b) => counts[a] - counts[b])[0];
}

/**
 * Pure authoritative Dodge Ball Warriors simulation engine.
 * Zero React, Three.js, or DOM imports.
 */
export class GameSimulation {
  /** Centralized deterministic SkillEntity manager */
  public readonly skillEntities = new SkillEntityManager();
  /** Warriors by fighter slot (2 for a 1v1, 4 for a 2v2) */
  private warriorIds: string[];
  private gameplayMode: GameplayMode = 'standard';
  private deathmatch = false;
  /** True once the 1-minute regulation timer expires and 30s Deathmatch overtime begins */
  private deathmatchActive = false;
  /** Court shrink progress in [0, 1] (0 = 1.0x regular court, 1 = 0.7x Deathmatch court) */
  private deathmatchShrinkProgress = 0;
  /** The active court this match plays on (starts 1.0x, shrinks to 0.7x during Deathmatch overtime) */
  private court: CourtGeometry = COURT_1V1;
  private state: GameStateSnapshot;
  private events: SimEvent[] = [];
  /** Prevents double-decrementing W / digest timers on the same tick a Sunray Gulp ends */
  private gulpEndedAtTick: number[] = [-1, -1];
  /** Tick each fighter last blinked with Quick Step: untouchable for that tick (isBlinking) */
  private blinkedAtTick: number[] = [-1, -1];
  /** Tracks whether each Sun fighter crossed a Sunray damage tick during Step 4 */
  private pendingSunrayTicks: number[] = [0, 0];
  /** Single-tick substep guard per (entityAId, entityBId, hookType) */
  private readonly hitGuard = new TickHitGuard();
  /** Enemy attacks already healed by each Cat's current leap */
  private catLeapDodgedAttacks: Set<string>[] = [new Set(), new Set()];
  /** Lobs the Tangled Yarn once at the apex of each Cat Leap */
  private catLeapApexThrown: boolean[] = [false, false];
  /** Scratch: the spawner bindRequiemSpawner is picking this tick (no allocation per tick) */
  private readonly requiemPick: {
    kind: RequiemSpawnerKind | null;
    id: number;
    x: number;
    z: number;
    halfWidth: number;
    depth: number;
    enemyBaselineZ: number;
  } = { kind: null, id: 0, x: 0, z: 0, halfWidth: 0, depth: Infinity, enemyBaselineZ: 0 };
  /** Per-fighter explicitly disabled skill slots (for skill ablations & tests, mirror-safe) */
  private disabledSkills: Array<Set<'q' | 'w' | 'e'>> = [new Set(), new Set()];
  /** Sub-mechanics switched off by fighter slot, or null: all on, as in every real match */
  private readonly disabledSubSkills: readonly ReadonlySet<SubSkillId>[] | null;
  /** Inputs of the latest combat tick (no taunts): online snapshots carry them for extrapolation */
  private lastInputs: PlayerInput[] = [createEmptyPlayerInput(), createEmptyPlayerInput()];

  /** Every match (each reset) starts its RNG from this seed: the same seed, the same match */
  private readonly rngSeed: number;
  private selectedMapId: MapId = DEFAULT_MAP_ID;
  private mapSeed = 0;

  constructor(
    warriorIds: MatchWarriorIds = [DEFAULT_WARRIOR_ID, DEFAULT_WARRIOR_ID],
    options: GameSimulationOptions = {},
  ) {
    registerPass1Skills(this.skillEntities);
    this.deathmatch = options.deathmatch === true;
    this.warriorIds = normalizeWarriorIds(warriorIds);
    this.sizePerFighterState();
    this.rngSeed = rngStateFromSeed(options.seed ?? DEFAULT_RNG_SEED);
    this.disabledSubSkills = options.disabledSubSkills?.map((subs) => new Set(subs)) ?? null;
    this.state = this.createInitialState();
    this.setMap(options.selectedMapId, options.mapSeed);
  }

  /** Sizes the per-fighter bookkeeping (and the court) for the current roster: 2 slots or 4 */
  private sizePerFighterState(): void {
    const count = this.warriorIds.length;
    this.court = interpolateCourtBounds(count > 2 ? '2v2' : '1v1', this.deathmatchShrinkProgress);
    if (this.lastInputs.length === count) return;
    this.gulpEndedAtTick = Array.from({ length: count }, () => -1);
    this.blinkedAtTick = Array.from({ length: count }, () => -1);
    this.pendingSunrayTicks = Array.from({ length: count }, () => 0);
    this.catLeapDodgedAttacks = Array.from({ length: count }, () => new Set<string>());
    this.catLeapApexThrown = Array.from({ length: count }, () => false);
    this.disabledSkills = Array.from({ length: count }, () => new Set<'q' | 'w' | 'e'>());
    this.lastInputs = Array.from({ length: count }, () => createEmptyPlayerInput());
  }

  /** Enables or disables a specific skill slot (`'q'`, `'w'`, `'e'`) for a single fighter slot. */
  public setSkillEnabled(fighterId: FighterId, slot: 'q' | 'w' | 'e', enabled: boolean): void {
    const set = this.disabledSkills[fighterId];
    if (!set) return;
    if (enabled) set.delete(slot);
    else set.add(slot);
    // Requiem's head start comes and goes with it, up to the first combat tick (every reset turns all skills on)
    if (slot === 'e' && this.state?.tick === 0) {
      this.state.nextEntityId = this.plantStartSkulls(
        this.state.fighters[fighterId],
        this.state.skulls,
        this.state.nextEntityId,
      );
    }
    if (this.state) this.syncHudSummary();
  }

  /** True when `slot` is enabled on `fighter` (checks both per-fighter ablation flags and WarriorDefinition). */
  public isSkillEnabled(fighter: Readonly<FighterState>, slot: 'q' | 'w' | 'e'): boolean {
    if (this.disabledSkills[fighter.id]?.has(slot)) return false;
    const def = getWarriorDefinition(fighter.warriorId);
    if (slot === 'q') return def.primary?.enabled !== false;
    if (slot === 'w') return def.secondary?.enabled !== false;
    return def.ultimate.enabled !== false;
  }

  /** False only when this simulation was set up with `sub` switched off for `fighterId` (GameSimulationOptions.disabledSubSkills) */
  public isSubSkillEnabled(fighterId: FighterId, sub: SubSkillId): boolean {
    return this.disabledSubSkills === null || this.disabledSubSkills[fighterId]?.has(sub) !== true;
  }

  /** The court of the current match (1.0x regulation; shrinks to 0.7x in Deathmatch overtime) */
  public getCourt(): CourtGeometry {
    return this.court;
  }

  /** True when Deathmatch mode is enabled for this match */
  public isDeathmatch(): boolean {
    return this.deathmatch;
  }

  /** True once the 1-minute regulation timer has ended and 30s Deathmatch overtime is active */
  public isDeathmatchActive(): boolean {
    return this.deathmatchActive;
  }

  /** Court shrink progress in [0, 1] (0 = 1.0x regular court, 1 = 0.8x Deathmatch court) */
  public getDeathmatchShrinkProgress(): number {
    return this.deathmatchShrinkProgress;
  }

  /** True while this match is a 2v2 (four fighters) */
  public isTeamMatch(): boolean {
    return this.state.fighters.length > 2;
  }

  /**
   * The simulation's seeded RNG (mulberry32 on `rngState`): the next number in [0, 1). It is the only
   * randomness in a match (never Math.random), so the same seed and inputs replay bit-identically.
   */
  private nextRandom(): number {
    const a = (this.state.rngState + 0x6d2b79f5) >>> 0;
    this.state.rngState = a;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private createInitialState(): GameStateSnapshot {
    const count = this.warriorIds.length;
    const fighters = this.warriorIds.map((warriorId, slot) =>
      createInitialFighter(
        slot,
        warriorId,
        this.gameplayMode,
        this.court,
        () => this.skillEntities.getEntities(),
        () => this.skillEntities.buildFighterHookSummary(slot),
      ),
    );
    const winions = createWinionPool(count);
    const skeletons = createSkeletonPool(count);
    const skulls = createSkullPool(count);
    const boneWalls = createBoneWallPool(count);
    let nextEntityId = 1;
    for (const fighter of fighters) nextEntityId = this.plantStartSkulls(fighter, skulls, nextEntityId);
    const fighterHooks: FighterHookSummary[] = fighters.map((_, slot) =>
      this.skillEntities.buildFighterHookSummary(slot),
    );
    return {
      tick: 0,
      phase: 'countdown',
      gameplayMode: this.gameplayMode,
      countdownTimer: COUNTDOWN_SEC,
      timeRemaining: MATCH_DURATION_SEC,
      status: 'playing',
      winner: null,
      nextEntityId,
      nextSkillEntityId: this.skillEntities.getNextEntityId(),
      rngState: this.rngSeed,
      ...this.mapFields(),
      hitstopTimer: 0,
      fighters,
      fighterHooks,
      skillEntities: [],
      fightersHud: fighters.map((f, slot) =>
        buildFighterHud(f, opponentOf(fighters, f), [], winions, skeletons, skulls, boneWalls, [], fighterHooks[slot], fighterHooks, fighters, !this.isSkillEnabled(f, 'w')),
      ),
      projectiles: [],
      impacts: [],
      winions,
      skeletons,
      skulls,
      boneWalls,
      skellyBounces: [],
      mudPuddles: [],
      quickStepWaves: [],
      sunOrbLaunches: [],
      isDeathmatch: this.deathmatch,
      deathmatchActive: this.deathmatchActive,
      deathmatchShrinkProgress: this.deathmatchShrinkProgress,
      courtBounds: this.court,
    };
  }

  /**
   * Requiem's head start, before the match's first tick: `fighter`'s slots of the `skulls` pool are cleared
   * and, for a Skelly Belly with his E switched on, SKELLY_START_SKULLS of them lie buried on his Bone Wall's
   * line (skellyStartSkullSpots), revivable from the first moment with their whole lifespan ahead. No
   * drop, no flight, no event and no random number. Ids run on from `nextEntityId`; returns the next free one.
   */
  private plantStartSkulls(fighter: Readonly<FighterState>, skulls: SkullMarker[], nextEntityId: number): number {
    const planted = fighter.warriorId === 'skelly_belly' && this.isSkillEnabled(fighter, 'e');
    const spots = planted ? skellyStartSkullSpots(fighter.team, this.court) : [];
    for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) {
      const skull = Object.assign(skulls[fighter.id * SKULL_MAX_PER_TEAM + k], createSkullMarker(fighter.team));
      if (k >= spots.length) continue;
      skull.id = nextEntityId++;
      skull.active = true;
      skull.x = skull.launchX = spots[k].x;
      skull.z = skull.launchZ = spots[k].z;
      skull.age = START_SKULL_AGE_SEC;
      skull.lifeTimer = SKULL_LIFESPAN_SEC;
    }
    return nextEntityId;
  }

  /** The arena pick, and the arena it resolves to from the match's starting RNG state (maps.ts resolveMapId) */
  private mapFields(): Pick<GameStateSnapshot, 'selectedMapId' | 'activeMapId'> {
    return {
      selectedMapId: this.selectedMapId,
      activeMapId: resolveMapId(this.selectedMapId, this.rngSeed, this.mapSeed),
    };
  }

  /**
   * Picks the arena, from now on and for every match after it. Looks only: the fight, its RNG and its
   * hitboxes never read it, so it can change at any time without changing a match.
   */
  public setMap(selectedMapId: MapId = DEFAULT_MAP_ID, mapSeed: number = 0): void {
    this.selectedMapId = normalizeMapId(selectedMapId);
    this.mapSeed = mapSeed;
    Object.assign(this.state, this.mapFields());
  }

  /**
   * Fully resets HP, cooldowns, statuses, SkillEntityManager (clearing all entities, locks &
   * modifiers and resetting `nextEntityId = 1`), projectiles, impacts, hitstop, stats and events.
   */
  public reset(
    warriorIds?: MatchWarriorIds,
    phase: MatchPhase = 'countdown',
    mode?: GameplayMode,
    deathmatch?: boolean,
  ): void {
    if (deathmatch !== undefined) {
      this.deathmatch = deathmatch;
    }
    this.deathmatchActive = false;
    this.deathmatchShrinkProgress = 0;
    if (warriorIds) {
      this.warriorIds = normalizeWarriorIds(warriorIds);
      this.sizePerFighterState();
    } else {
      this.court = courtForMatch(this.warriorIds.length, false);
    }
    if (mode) {
      this.gameplayMode = mode;
    }
    this.skillEntities.reset();
    for (const set of this.disabledSkills) set.clear();
    this.state = this.createInitialState();
    this.events = [];
    this.hitGuard.reset();
    this.pendingKnockouts = [];
    const idle = createEmptyPlayerInput();
    for (let slot = 0; slot < this.warriorIds.length; slot++) {
      this.gulpEndedAtTick[slot] = -1;
      this.blinkedAtTick[slot] = -1;
      this.pendingSunrayTicks[slot] = 0;
      this.catLeapDodgedAttacks[slot].clear();
      this.catLeapApexThrown[slot] = false;
      copyInputInto(this.lastInputs[slot], idle);
    }
    this.setPhase(phase);
  }

  /** Moves to a flow phase without touching fighters (countdown restarts its timer) */
  public setPhase(phase: MatchPhase): void {
    this.state.phase = phase;
    if (phase === 'countdown') {
      this.state.countdownTimer = COUNTDOWN_SEC;
      this.emit({ type: 'countdown', count: 3 });
    }
  }

  /** Returns and clears all events emitted since the last drain */
  public drainEvents(): SimEvent[] {
    if (this.events.length === 0) return [];
    const drained = this.events;
    this.events = [];
    return drained;
  }

  private emit(event: SimEvent): void {
    this.events.push(event);
  }

  /**
   * Match stats: a W / E cast that is not itself a projectile counts as a Special
   * (projectile skills are already counted by their 'throw' events)
   */
  private noteSkillCast(fighter: FighterState, slot: 'w' | 'e'): void {
    const warrior = getWarriorDefinition(fighter.warriorId);
    const type = slot === 'w' ? warrior.secondary?.attackType : warrior.ultimate.attackType;
    if (type && type !== 'projectile') fighter.specialsUsed += 1;
  }

  /** Lets warrior kits announce skill events (VFX / SFX / popups) */
  public emitEvent(event: SimEvent): void {
    this.emit(event);
  }

  /** Emits a `skill` SimEvent for `ownerId` + `skillId` without exposing warrior identity to SkillDefinitions. */
  public emitSkillActivated(ownerId: FighterId, skillId: string, x: number, z: number): void {
    const owner = this.state.fighters[ownerId];
    this.emit({
      type: 'skill',
      team: owner.team,
      warriorId: owner.warriorId,
      skillId,
      x,
      z,
    });
  }

  public getFighterById(id: FighterId): FighterState {
    return this.state.fighters[id];
  }

  /** The enemy facing fighter `id` (see getOpponent) */
  public getOpponentById(id: FighterId): FighterState {
    return this.getOpponent(this.state.fighters[id]);
  }

  /**
   * The enemy a fighter aims at and reads: in 1v1 the only other fighter; in a 2v2 the living enemy
   * nearest to it (ties: the lower slot), or an enemy that is down once both are.
   */
  public getOpponent(fighter: Readonly<FighterState>): FighterState {
    return opponentOf(this.state.fighters, fighter);
  }

  /** Every enemy fighter of `team` still standing, in slot order (the one enemy in 1v1, even at 0 HP) */
  public enemiesOf(team: Team): FighterState[] {
    const fighters = this.state.fighters;
    if (fighters.length <= 2) return [fighters[team === 0 ? 1 : 0]];
    return fighters.filter((f) => f.team !== team && f.hp > 0);
  }

  /** A fighter's teammate in a 2v2 (null in 1v1) */
  public teammateOf(fighter: Readonly<FighterState>): FighterState | null {
    // team-aware: accessor (the lookup itself; each caller is tagged)
    return this.state.fighters.length > 2 ? teammateOf(this.state.fighters, fighter) : null;
  }

  /**
   * Knocked out of a 2v2 that goes on (his team still has a warrior up): no hitbox, no controls, no
   * timers but the cosmetic ones (settleDownedFighter). Never in 1v1, where a KO ends the round.
   */
  public isOut(fighter: Readonly<FighterState>): boolean {
    return this.state.fighters.length > 2 && fighter.hp <= 0;
  }

  public hasMoveLock(id: FighterId): boolean {
    return this.skillEntities.hasMoveLock(id);
  }

  public hasCastLock(id: FighterId): boolean {
    return this.skillEntities.hasCastLock(id);
  }

  public hasCancelLock(id: FighterId): boolean {
    return this.skillEntities.hasCancelLock(id);
  }

  public addHitstop(durationSec: number): void {
    this.state.hitstopTimer = Math.max(this.state.hitstopTimer, durationSec);
  }

  /** Generic warrior movement / displacement hook (delegates to `SkillEntityManager`). */
  public applyMovement(
    targetId: FighterId,
    movement: Parameters<SkillEntityManager['applyMovement']>[2],
  ): void {
    this.skillEntities.applyMovement(this, targetId, movement);
  }

  /**
   * Shared enemy lookup routing through `resolveClosestEnemy(actor, entities)`.
   * Evaluates active enemy fighters, summon/wall SkillEntities, skeletons, winions, and bone walls.
   * When `forwardOnly` is true, filters non-fighter targets to those ahead of the actor.
   * When `warriorsOnly` is true, only enemy fighters count (no skeletons, winions, walls or summons).
   */
  public resolveClosestEnemyFor(
    actor: PositionedTeamEntity & { readonly facingZ?: -1 | 1 },
    { forwardOnly = false, warriorsOnly = false }: { forwardOnly?: boolean; warriorsOnly?: boolean } = {},
  ): { x: number; z: number; team: Team } | null {
    const actorTeam = actor.ownerTeam ?? actor.team;
    if (actorTeam === undefined) return null;
    const enemyTeam: Team = actorTeam === 0 ? 1 : 0;
    const forward = actor.facingZ ?? (actorTeam === 0 ? -1 : 1);
    const candidates: Array<{ x: number; z: number; team: Team; hp: number; id: number }> = [];

    // Every enemy fighter still standing (the one in 1v1)
    for (const opp of this.enemiesOf(actorTeam)) {
      if (opp.hp > 0) {
        candidates.push({ x: opp.x, z: this.skillTargetZ(opp), team: opp.team, hp: opp.hp, id: opp.id });
      }
    }
    if (warriorsOnly) return resolveClosestEnemy(actor, candidates);
    for (const se of this.skillEntities.getEntities()) {
      if (se.state === 'expired' || se.state === 'fading' || se.ownerTeam !== enemyTeam) continue;
      if (!hasSkillTag(se, 'summon') && !hasSkillTag(se, 'wall')) continue;
      if (forwardOnly && (se.position.z - actor.z) * forward <= 0.05) continue;
      candidates.push({
        x: se.position.x,
        z: se.position.z,
        team: se.ownerTeam,
        hp: se.hp ?? 1,
        id: se.id,
      });
    }
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam !== enemyTeam) continue;
      if (forwardOnly && (skel.z - actor.z) * forward <= 0.05) continue;
      candidates.push({ x: skel.x, z: skel.z, team: skel.ownerTeam, hp: skel.hp, id: skel.id });
    }
    for (const w of this.state.winions) {
      if (!w.active || w.ownerTeam !== enemyTeam) continue;
      if (forwardOnly && (w.z - actor.z) * forward <= 0.05) continue;
      candidates.push({ x: w.x, z: w.z, team: w.ownerTeam, hp: w.hp, id: w.id });
    }
    for (const bw of this.state.boneWalls) {
      if (!bw.active || bw.ownerTeam !== enemyTeam || bw.hitsLeft <= 0) continue;
      if (forwardOnly && (bw.z - actor.z) * forward <= 0.05) continue;
      candidates.push({ x: bw.x, z: bw.z, team: bw.ownerTeam, hp: bw.hitsLeft, id: bw.id });
    }
    return resolveClosestEnemy(actor, candidates);
  }

  public isInvulnerable(fighter: FighterState): boolean {
    return (
      fighter.statuses.invulnerable > 0 ||
      (fighter.jumpTimer > 0 && !this.leapDodgesNothing(fighter)) ||
      // Boar Rage: immune while charging to the midline and back home
      fighter.boarDashingMid ||
      fighter.boarDashingHome ||
      this.isBlinking(fighter)
    );
  }

  /** Ablation (cat_leap_utility): every attack meets this Cat in mid-leap as it would on the ground */
  private leapDodgesNothing(fighter: Readonly<FighterState>): boolean {
    return fighter.warriorId === 'cat' && !this.isSubSkillEnabled(fighter.id, 'cat_leap_utility');
  }

  /**
   * Fastboy blinked with Quick Step this very tick: nothing touches him until it is done, not even what
   * no leap or dash escapes (God's Hand). From the next tick he is hit like anyone where he landed.
   */
  public isBlinking(fighter: Readonly<FighterState>): boolean {
    return this.blinkedAtTick[fighter.id] === this.state.tick;
  }

  /**
   * 2v2: the living teammate Fastboy currently in Active Speed of Sound (not channelling, not cramped),
   * or null. Borrowed Quick Step carries no ally cost (no cramp), so like Skelly Belly's Requiem it is
   * not a SHARED_TEAM_BUFFS entry.
   */
  private activeSosFastboyFor(fighter: Readonly<FighterState>): FighterState | null {
    if (this.state.fighters.length <= 2 || fighter.hp <= 0 || fighter.warriorId === 'fastboy') return null;
    for (const f of this.state.fighters) {
      if (
        f.id !== fighter.id &&
        f.team === fighter.team &&
        f.warriorId === 'fastboy' &&
        f.hp > 0 &&
        f.speedOfSoundTimer > 0
      ) {
        return f;
      }
    }
    return null;
  }

  /** 2v2: immediately clears any teammate borrowed Quick Step tracker on `team` */
  private clearSosAllyQuickStepForTeam(team: Team): void {
    for (const f of this.state.fighters) {
      if (f.team === team && f.sosAllyQuickStepCooldown !== undefined) {
        delete f.sosAllyQuickStepCooldown;
      }
    }
  }

  /**
   * Safe interrupt guard for an ally's borrowed Quick Step: returns true while `fighter` is locked in
   * an active cast, leap, channel, or windup that must not be disrupted by a reactive blink.
   */
  private hasCommittedSkillState(fighter: Readonly<FighterState>): boolean {
    if (
      fighter.jumpTimer > 0 ||
      fighter.y > 0.05 ||
      fighter.boarDashingMid ||
      fighter.boarDashingHome ||
      fighter.boarBrawlTimer > 0 ||
      fighter.sunrayTimer > 0 ||
      fighter.demzoHellfireCastTimer > 0 ||
      fighter.demzoGulpingSunray ||
      fighter.demzoDigestTimer > 0 ||
      fighter.sosChanneling
    ) {
      return true;
    }
    if (this.skillEntities.hasCastLock(fighter.id) || this.skillEntities.hasMoveLock(fighter.id)) {
      return true;
    }
    for (const e of this.skillEntities.getEntities()) {
      if (e.ownerId !== fighter.id) continue;
      if (e.state === 'startup' || e.state === 'extending' || e.state === 'sweeping') {
        return true;
      }
    }
    return false;
  }

  /** True when `fighter` can trigger Fastboy's Active-SOS borrowed reactive Quick Step right now */
  private canUseBorrowedQuickStep(fighter: Readonly<FighterState>): boolean {
    if (
      fighter.hp <= 0 ||
      this.isOut(fighter) ||
      this.isBlinking(fighter) ||
      fighter.statuses.stunned > 0 ||
      fighter.statuses.invulnerable > 0 ||
      fighter.knockbackTimer > 0
    ) {
      return false;
    }
    if (this.activeSosFastboyFor(fighter) === null) return false;
    if ((fighter.sosAllyQuickStepCooldown ?? 0) > 1e-6) return false;
    return !this.hasCommittedSkillState(fighter);
  }

  /**
   * Fastboy's armed Quick Step (or his 2v2 ally's borrowed Active-SOS Quick Step) meets a dodgeable
   * attack reaching `target` this instant: they blink out of its way (triggerQuickStep) and it misses.
   * An `unblockable` attack (God's Hand, a shot with `unblockableByShield`) never sets it off.
   */
  private quickStepsAway(target: FighterState, unblockable = false, shots: readonly Projectile[] = []): boolean {
    if (unblockable || target.hp <= 0 || this.isBlinking(target)) return false;
    if (target.quickStepArmed && target.sosCrampTimer <= 0) {
      this.triggerQuickStep(target, shots, false);
      return true;
    }
    if (this.canUseBorrowedQuickStep(target)) {
      this.triggerQuickStep(target, shots, true);
      return true;
    }
    return false;
  }

  /**
   * The check every dodgeable hit on a fighter makes the moment it reaches them: invulnerable (a
   * leap, a Rage dash), or blinking out of its way (an armed Quick Step, set off by this contact).
   * A Quick Step counts and announces its own dodge; the caller does that only for invulnerability.
   */
  private dodgesHit(target: FighterState, unblockable = false): boolean {
    return this.isInvulnerable(target) || this.quickStepsAway(target, unblockable);
  }

  /**
   * Quick Step goes off: a coin flip on the sim's RNG picks left or right, and `fighter` blinks
   * QUICK_STEP_DODGE_DIST that way (the other way if that would leave the active court bounds,
   * clamped inside). For Fastboy (`borrowed = false`), every enemy skeleton on him is taken to heaven,
   * W starts its cooldown (QUICK_STEP_SOS_COOLDOWN_SEC during Active SOS, QUICK_STEP_COOLDOWN_SEC otherwise), a 2.0-radius landing shockwave
   * rolls out, and he fires a free Volt Ball (2 dmg during Active SOS, 5 dmg otherwise). For his 2v2
   * ally (`borrowed = true`), it runs on its own QUICK_STEP_SOS_COOLDOWN_SEC cooldown and fires a 2-dmg Volt Ball, with no
   * shockwave, no skeleton wipe (the ones on them only lose their grip: quickStepSlipsSkeletons), and no
   * W-slot mutation.
   */
  private triggerQuickStep(fighter: FighterState, shots: readonly Projectile[], borrowed = false): void {
    const fromX = fighter.x;
    if (borrowed) this.quickStepSlipsSkeletons(fighter);
    else this.quickStepClearsSkeletons(fighter);
    let dir = this.nextRandom() < 0.5 ? -1 : 1;
    const landX = fromX + dir * QUICK_STEP_DODGE_DIST;
    const { playerMinX, playerMaxX } = getCourtBounds(this.state);
    if (landX < playerMinX - 1e-9 || landX > playerMaxX + 1e-9) dir = -dir;
    fighter.x = clamp(fromX + dir * QUICK_STEP_DODGE_DIST, playerMinX, playerMaxX);
    this.blinkedAtTick[fighter.id] = this.state.tick;
    for (const shot of shots) {
      shot.dodgedBy = true;
      if (shot.burnShared) continue;
      shot.quickStepped = true;
      if (this.state.fighters.length > 2) {
        if (shot.quickSteppedBy === undefined || shot.quickSteppedBy === fighter.id) {
          shot.quickSteppedBy = fighter.id;
        } else {
          shot.quickSteppedBy2 = fighter.id;
        }
      }
    }
    fighter.dodgesCount += 1;
    const { team, warriorId, z } = fighter;
    if (borrowed) {
      fighter.sosAllyQuickStepCooldown = QUICK_STEP_SOS_COOLDOWN_SEC;
      this.emit({ type: 'dodge', team, warriorId, x: fromX, z, by: 'quick_step' });
      this.emit({ type: 'quick_step', team, fromX, toX: fighter.x, z });
      fireVoltBall(fighter, this, VOLT_BALL_SOS_DAMAGE);
      return;
    }
    fighter.quickStepArmed = false;
    const cooldown = fighter.speedOfSoundTimer > 0 ? QUICK_STEP_SOS_COOLDOWN_SEC : QUICK_STEP_COOLDOWN_SEC;
    fighter.wCdMult = cooldown / QUICK_STEP_COOLDOWN_SEC;
    fighter.wCooldown = cooldown;
    this.noteSkillCast(fighter, 'w');
    this.emit({ type: 'dodge', team, warriorId, x: fromX, z, by: 'quick_step' });
    this.emit({ type: 'quick_step', team, fromX, toX: fighter.x, z });
    this.state.quickStepWaves.push({ ownerTeam: team, x: fighter.x, z, landTick: this.state.tick, age: 0, radius: 0 });
    fireVoltBall(fighter, this);
  }

  /**
   * Quick Step's landing shockwaves, once everything has moved this tick: each rolls out from 0 to
   * QUICK_STEP_SHOCKWAVE_RADIUS at one steady speed (0 on the tick he lands, full size
   * QUICK_STEP_SHOCKWAVE_DURATION_SEC later, gone the tick after), and every enemy skeleton whose center
   * it has reached dies: walking, queued, or latched onto anyone or anything. Like one the blink shakes
   * off, it is taken to heaven (no Skull Marker), so a wave never draws a random number. It reads
   * nothing but skeletons: no fighter, ball, Bone Wall or Winion.
   */
  private updateQuickStepWaves(dt: number): void {
    if (this.state.status !== 'playing' || this.state.quickStepWaves.length === 0) return;
    const done = QUICK_STEP_SHOCKWAVE_DURATION_SEC - 1e-6;
    this.state.quickStepWaves = this.state.quickStepWaves.filter((wave) => wave.age < done);
    for (const wave of this.state.quickStepWaves) {
      if (wave.landTick === this.state.tick) continue;
      wave.age += dt;
      wave.radius =
        wave.age < done
          ? (QUICK_STEP_SHOCKWAVE_RADIUS * wave.age) / QUICK_STEP_SHOCKWAVE_DURATION_SEC
          : QUICK_STEP_SHOCKWAVE_RADIUS;
      for (const skel of this.state.skeletons) {
        if (!skel.active || skel.ownerTeam === wave.ownerTeam) continue;
        if (Math.hypot(skel.x - wave.x, skel.z - wave.z) > wave.radius) continue;
        this.emit({ type: 'quick_step_zap', team: wave.ownerTeam, x: skel.x, z: skel.z, fromX: wave.x, fromZ: wave.z });
        this.ascendSkeleton(skel);
      }
    }
  }

  /**
   * A borrowed Quick Step (2v2) slips the grip of every enemy skeleton latched onto `fighter` or queued for
   * one of their slots, as a Cat Leap does: none dies, each lets go and marches on (or chases again), free
   * to latch on once more. Without it a blink of QUICK_STEP_DODGE_DIST, shorter than
   * SKELETON_LATCH_BREAK_DIST, would land them still held. No RNG draw.
   */
  private quickStepSlipsSkeletons(fighter: FighterState): void {
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam === fighter.team || !this.skeletonTargets(skel, fighter)) continue;
      if (!(skel.latched ? skel.latchTargetId === 0 : skel.frontSlot === 'queue')) continue;
      const owner = this.state.fighters[ownerSlotOf(skel)];
      this.releaseSkeletonLatch(skel, owner.facingZ, isHunterSkeleton(skel) || requiemInEffect(owner));
    }
  }

  /**
   * The blink shakes off every enemy skeleton on him: latched onto him (any front slot, so none is left
   * holding on beside where he lands), queued for one of his slots, or in melee reach of where he stood
   * (the one whose reach set it off, and any other about to latch on). Each is taken to heaven
   * (ascendSkeleton: no Skull Marker, as a walking skeleton he dodges never leaves one) before it can
   * swing again. One latched onto an enemy guard is not on him and is left alone. No RNG draw.
   */
  private quickStepClearsSkeletons(fighter: FighterState): void {
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam === fighter.team) continue;
      if (skel.latched && skel.latchTargetId !== 0) continue;
      const onHim = (skel.latched || skel.frontSlot === 'queue') && this.skeletonTargets(skel, fighter);
      const reach = skel.radius + fighter.radius + SKELETON_ENGAGE_RANGE;
      if (onHim || Math.hypot(fighter.x - skel.x, fighter.z - skel.z) <= reach) this.ascendSkeleton(skel);
    }
  }

  /**
   * Step 4: an armed Quick Step goes off once a dodgeable enemy ball will reach his body within
   * QUICK_STEP_AUTO_TRIGGER_LEAD_SEC (every ball that would, it dodges). Every other dodgeable attack
   * sets it off on contact (dodgesHit), so nothing dodgeable lands on an armed Quick Step. A reflex:
   * it never waits on his inputs (moving, throwing, charging Speed of Sound).
   */
  private updateQuickStep(fighter: FighterState): void {
    if (fighter.hp <= 0 || this.isBlinking(fighter)) return;
    const ownArmed = fighter.quickStepArmed && fighter.sosCrampTimer <= 0;
    const borrowed = !ownArmed && this.canUseBorrowedQuickStep(fighter);
    if (!ownArmed && !borrowed) return;
    const threats = quickStepThreats(fighter, this.reactiveThreatsFor(fighter), QUICK_STEP_AUTO_TRIGGER_LEAD_SEC);
    if (threats.length > 0) this.triggerQuickStep(fighter, threats, borrowed);
  }

  /** Armed Quick Step's look-ahead: a dodgeable enemy ball reaches his body within the trigger lead */
  public quickStepThreatImminent(fighter: Readonly<FighterState>): boolean {
    if (fighter.sosCrampTimer > 0) return false;
    return quickStepThreats(fighter, this.reactiveThreatsFor(fighter), QUICK_STEP_AUTO_TRIGGER_LEAD_SEC).length > 0;
  }

  /**
   * The shots an armed reactive W (Quick Step, Flick, Soul Siphon) may react to: every one in a 1v1; in
   * a 2v2 every one but those flying strictly at the caster's teammate (shotStrictlyAtTeammate) and
   * those their own team's cover stops before they reach the caster (coveredShotsFor)
   */
  public reactiveThreatsFor(caster: Readonly<FighterState>): readonly Projectile[] {
    const fighters = this.state.fighters;
    if (fighters.length <= 2) return this.state.projectiles;
    const covered = this.coveredShotsFor(caster);
    // team-aware: scoping (a reactive W leaves the shots at the teammate alone, and those cover stops first)
    return this.state.projectiles.filter((p) => !shotStrictlyAtTeammate(p, caster, fighters) && !covered?.has(p));
  }

  /**
   * 2v2: the enemy shots the caster's own team's cover stops before they can reach the caster, so a
   * reactive W is not spent on them: plain shots (never an ultimate-class, Winion-tough, Hellfire,
   * sword, ricocheting or wind-bent one) whose straight path crosses a standing Mr. Eyeball (each eats
   * one, earliest shot first) or a Bone Wall with a hit left to stop them, between the shot and the
   * caster and before that cover runs out. Anything that might get through still counts as a threat
   * (and a shot that does reach an armed Quick Step still sets it off on contact). Null: no cover up.
   */
  private coveredShotsFor(caster: Readonly<FighterState>): Set<Projectile> | null {
    const team = caster.team;
    const winions = this.state.winions.filter((w) => w.active && w.ownerTeam === team);
    const walls = this.state.boneWalls.filter((bw) => bw.active && bw.ownerTeam === team);
    if (winions.length === 0 && walls.length === 0) return null;
    type Cover = { t: number; winion?: Winion; wall?: BoneWall };
    const runs: Array<{ proj: Projectile; covers: Cover[] }> = [];
    for (const p of this.state.projectiles) {
      if (p.ownerTeam === team || p.vz === 0 || p.isStuckSword || p.stuckWallId !== undefined) continue;
      if (
        p.isUltimate ||
        p.winionTough ||
        (p.counterOrbOrigin === 'fused' && !p.fusedGuardPierced) ||
        p.flickBounces ||
        p.windBaseSpeed !== undefined ||
        p.burnShared
      ) continue;
      const ability = getAbilityId(p);
      if (ability === 'hellfire' || ability === 'gk_sword' || p.isSword) continue;
      const toCaster = (caster.z - p.z) / p.vz;
      if (toCaster <= 0) continue;
      const half = p.halfWidth ?? p.radius;
      const covers: Cover[] = [];
      for (const w of winions) {
        const t = (w.z - p.z) / p.vz;
        if (t < 0 || t >= toCaster || WINION_LIFESPAN_SEC - w.age <= t) continue;
        if (Math.abs(p.x + p.vx * t - w.x) <= w.radius + half - 0.08) covers.push({ t, winion: w });
      }
      for (const bw of walls) {
        if (p.boneWallPassedId === bw.id) continue;
        const t = (bw.z - p.z) / p.vz;
        if (t < 0 || t >= toCaster || bw.maxDuration - bw.age <= t) continue;
        if (Math.abs(p.x + p.vx * t - bw.x) <= bw.halfWidth + half - 0.05) covers.push({ t, wall: bw });
      }
      if (covers.length === 0) continue;
      covers.sort((a, b) => a.t - b.t);
      runs.push({ proj: p, covers });
    }
    runs.sort((a, b) => a.covers[0].t - b.covers[0].t);
    const eaten = new Set<Winion>();
    const wallHits = new Map<BoneWall, number>();
    const covered = new Set<Projectile>();
    for (const run of runs) {
      for (const cover of run.covers) {
        if (cover.winion) {
          if (eaten.has(cover.winion)) continue;
          eaten.add(cover.winion);
          covered.add(run.proj);
          break;
        }
        if (cover.wall) {
          const used = wallHits.get(cover.wall) ?? 0;
          if (used >= cover.wall.hitsLeft) continue;
          wallHits.set(cover.wall, used + 1);
          covered.add(run.proj);
          break;
        }
      }
    }
    return covered;
  }

  /**
   * The skeletons an armed Soul Siphon may eat: every one in a 1v1; in a 2v2 every one but the enemy
   * skeletons going for the caster's living teammate (Skeleton.targetSlot)
   */
  public reactiveSkeletonsFor(caster: Readonly<FighterState>): readonly Skeleton[] {
    const fighters = this.state.fighters;
    if (fighters.length <= 2) return this.state.skeletons;
    // team-aware: scoping (Soul Siphon leaves the skeletons going for the teammate alone)
    const ally = teammateOf(fighters, caster);
    if (!ally || ally.hp <= 0) return this.state.skeletons;
    return this.state.skeletons.filter((s) => s.ownerTeam === caster.team || s.targetSlot !== ally.id);
  }

  private healCatLeapDodge(target: FighterState, attackId: string): void {
    if (target.warriorId !== 'cat' || target.jumpTimer <= 0) return;
    const dodgedAttacks = this.catLeapDodgedAttacks[target.id];
    if (dodgedAttacks.has(attackId)) return;
    dodgedAttacks.add(attackId);
    const hpBefore = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + CAT_LEAP_DODGE_HEAL);
    const amount = target.hp - hpBefore;
    if (amount > 0) {
      this.emit({ type: 'cat_leap_heal', team: target.team, x: target.x, z: target.z, amount });
    }
  }

  /**
   * The z a skill aims at on this fighter: where they stand (their baseline, or a step ahead of it for a
   * Boar with Iron Hide on: standZOf), or the midline once a raging Boar is already holding it. A Boar still
   * charging in (or heading home) is aimed at where he stands at home, so skills never bend to follow the charge.
   */
  public skillTargetZ(target: FighterState): number {
    if (target.boarRageTimer > 0 && !target.boarDashingMid && !target.boarDashingHome) return boarRageHoldZ(target.team);
    return standZOf(target, this.court.p1BaselineZ);
  }

  /** Boar E Rage: charge to the midline with a damage shield (cooldown starts once Rage ends) */
  public startBoarRage(fighter: FighterState): void {
    fighter.boarRageTimer = BOAR_RAGE_DURATION_SEC;
    fighter.boarDashingMid = true;
    fighter.boarDashingHome = false;
    fighter.boarRageShield = this.isSubSkillEnabled(fighter.id, 'boar_rage_heal') ? rageArmorOf(fighter) : 0;
    fighter.boarBrawled = false;
    fighter.boarBrawlTimer = 0;
    fighter.boarSwellTimer = 0;
    this.clearTemporarySlows(fighter);
    // His Ink slows him again once he is home (new stacks in the middle do at once); it keeps its damage throughout
    fighter.inkSlowHeld = fighter.inkStacks;
    this.emit({
      type: 'skill',
      team: fighter.team,
      warriorId: fighter.warriorId,
      skillId: 'boar_rage',
      x: fighter.x,
      z: fighter.z,
    });
  }

  /**
   * Boar vs Boar: when both are raging on the midline (neither dashing, neither has
   * brawled this Rage) they lock up for BOAR_BRAWL_SEC, then both take BOAR_BRAWL_DAMAGE
   * straight to HP. Their rage clocks pause meanwhile, so whoever raged first still goes
   * home first and the other keeps attacking.
   */
  private updateBoarBrawl(dt: number): void {
    if (this.state.fighters.length > 2) {
      this.updateTeamBoarBrawls(dt);
      return;
    }
    const [a, b] = this.state.fighters;
    if (a.boarBrawlTimer > 0 || b.boarBrawlTimer > 0) {
      const left = Math.max(0, Math.max(a.boarBrawlTimer, b.boarBrawlTimer) - dt);
      a.boarBrawlTimer = left;
      b.boarBrawlTimer = left;
      if (left <= 0) this.resolveBoarBrawl(a, b);
      return;
    }
    const holding = (f: FighterState) =>
      f.boarRageTimer > 0 && !f.boarDashingMid && !f.boarDashingHome && !f.boarBrawled && f.hp > 0;
    if (!holding(a) || !holding(b)) return;
    const x = clamp((a.x + b.x) * 0.5, this.court.playerMinX, this.court.playerMaxX);
    for (const f of [a, b]) {
      f.boarBrawlTimer = BOAR_BRAWL_SEC;
      f.boarBrawlX = x;
      f.boarBrawled = true;
      f.vx = 0;
    }
    this.emit({ type: 'boar_brawl', x, z: 0 });
  }

  /**
   * 2v2 brawls: the same lock-up, between one holding Boar of each team (`boarBrawlWith` pairs them).
   * Each Team 0 Boar holding the line takes the nearest holding enemy Boar not already brawling.
   */
  private updateTeamBoarBrawls(dt: number): void {
    const fighters = this.state.fighters;
    for (const a of fighters) {
      const partner = a.boarBrawlWith === undefined ? null : fighters[a.boarBrawlWith];
      if (!partner || a.id > partner.id || (a.boarBrawlTimer <= 0 && partner.boarBrawlTimer <= 0)) continue;
      const left = Math.max(0, Math.max(a.boarBrawlTimer, partner.boarBrawlTimer) - dt);
      a.boarBrawlTimer = left;
      partner.boarBrawlTimer = left;
      if (left <= 0) {
        delete a.boarBrawlWith;
        delete partner.boarBrawlWith;
        this.resolveBoarBrawl(a, partner);
        if (this.state.status !== 'playing') return;
      }
    }
    const holding = (f: FighterState) =>
      f.boarRageTimer > 0 && !f.boarDashingMid && !f.boarDashingHome && !f.boarBrawled && f.hp > 0 && f.boarBrawlTimer <= 0;
    for (const a of fighters) {
      if (a.team !== 0 || !holding(a)) continue;
      let b: FighterState | null = null;
      for (const f of fighters) {
        if (f.team === a.team || !holding(f)) continue;
        if (!b || Math.abs(f.x - a.x) < Math.abs(b.x - a.x)) b = f;
      }
      if (!b) continue;
      const x = clamp((a.x + b.x) * 0.5, this.court.playerMinX, this.court.playerMaxX);
      for (const f of [a, b]) {
        f.boarBrawlTimer = BOAR_BRAWL_SEC;
        f.boarBrawlX = x;
        f.boarBrawled = true;
        f.vx = 0;
      }
      a.boarBrawlWith = b.id;
      b.boarBrawlWith = a.id;
      this.emit({ type: 'boar_brawl', x, z: 0 });
    }
  }

  /** End of the brawl: both take the damage at once (a double KO is a draw) */
  private resolveBoarBrawl(a: FighterState, b: FighterState): void {
    for (const [target, attacker] of [
      [a, b],
      [b, a],
    ] as const) {
      const damage = this.inkedHitDamage(attacker, target, BOAR_BRAWL_DAMAGE);
      const dealt = Math.min(target.hp, damage);
      target.hp = Math.max(0, target.hp - damage);
      attacker.damageDealt += dealt;
      attacker.hitsLanded += 1;
      target.hitFlashTimer = HIT_FLASH_DURATION_SEC;
      this.emit({
        type: 'hit',
        attacker: attacker.team,
        target: target.team,
        targetWarriorId: target.warriorId,
        x: target.x,
        z: target.z,
        damage,
        damageType: 'standard',
        remainingHp: target.hp,
      });
    }
    this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC * 2);
    if (this.state.status !== 'playing') return;
    if (this.state.fighters.length > 2) {
      // 2v2: each Boar that went down is out; the match ends only once a whole team is (both at once: a draw)
      for (const [target, attacker] of [
        [a, b],
        [b, a],
      ] as const) {
        if (target.hp <= 0) this.knockOutFighter(target, attacker, true);
      }
      this.settleTeamKnockouts();
      return;
    }
    if (a.hp <= 0) this.skillEntities.handleOwnerDeath(a.id, this);
    if (b.hp <= 0) this.skillEntities.handleOwnerDeath(b.id, this);
    if (a.hp <= 0 && b.hp <= 0) {
      this.state.status = 'ko';
      this.state.winner = 'draw';
      this.emitKo('draw');
    } else if (a.hp <= 0 || b.hp <= 0) {
      const winner: Team = a.hp <= 0 ? b.team : a.team;
      this.state.status = 'ko';
      this.state.winner = winner;
      this.emitKo(winner);
    }
  }

  /**
   * Pressing Rage or Cat Leap ends every temporary slow on them for good. Only the permanent ones (Ink, Poop)
   * come back, once the Boar is home or the Cat has landed. (A patch or puddle slows whoever stands in it, so
   * one still under them then slows them anew.)
   */
  private clearTemporarySlows(fighter: FighterState): void {
    fighter.statuses.slowed = 0;
    fighter.hideBreakSlowTimer = 0;
    fighter.sosCrampTimer = 0;
    fighter.yarnTangled = false;
    fighter.inMudPuddle = false;
  }

  /** Rage: dash in, hold the midline (strafing is normal movement), then dash home */
  private updateBoarRage(fighter: FighterState, dt: number): void {
    const step = BOAR_RAGE_DASH_SPEED * dt;
    if (fighter.boarBrawlTimer > 0) {
      // Brawling: the rage clock pauses; both charge the center line and lock up there, each
      // on his own side (the gap scales with their swollen bodies)
      const side = fighter.team === 0 ? 1 : -1;
      fighter.z = approach(fighter.z, side * BOAR_BRAWL_GAP_Z * BOAR_RAGE_SIZE_MULT, step);
      fighter.x = approach(fighter.x, fighter.boarBrawlX, step);
      return;
    }
    if (fighter.boarRageTimer > 0) {
      fighter.boarRageTimer = Math.max(0, fighter.boarRageTimer - dt);
      // Dash in (to just short of the line, on his own side), or step back there after a brawl
      const holdZ = boarRageHoldZ(fighter.team);
      fighter.z = approach(fighter.z, holdZ, step);
      if (fighter.boarDashingMid && fighter.z === holdZ) fighter.boarDashingMid = false;
      if (fighter.boarRageTimer > 0) return;
      // Time's up: drop the shield and charge home (cooldown starts once he is back home)
      fighter.boarDashingMid = false;
      fighter.boarRageShield = 0;
      fighter.boarDashingHome = true;
      this.emit({
        type: 'skill',
        team: fighter.team,
        warriorId: fighter.warriorId,
        skillId: 'boar_rage_end',
        x: fighter.x,
        z: fighter.z,
      });
      return;
    }
    if (fighter.boarDashingHome) {
      const home = standZOf(fighter, this.court.p1BaselineZ);
      fighter.z = approach(fighter.z, home, step);
      if (fighter.z === home) {
        fighter.boarDashingHome = false;
        fighter.inkSlowHeld = 0;
        fighter.ultCooldown = fighter.ultMaxCooldown;
        // Home, but still swollen for a moment: a huge target with no shield
        fighter.boarSwellTimer = BOAR_RAGE_SWELL_AFTER_SEC;
        fighter.boarSwellCount += 1;
      }
    }
  }

  /** Starts an airborne jump with invulnerability and emits 'jump_start' */
  public startJump(fighter: FighterState, durationSec: number): void {
    if (fighter.warriorId === 'cat') {
      this.catLeapDodgedAttacks[fighter.id].clear();
      this.catLeapApexThrown[fighter.id] = false;
      this.clearTemporarySlows(fighter);
    }
    fighter.jumpDuration = durationSec;
    fighter.jumpTimer = durationSec;
    if (!this.leapDodgesNothing(fighter)) this.applyStatus(fighter, 'invulnerable', durationSec);
    this.emit({
      type: 'jump_start',
      team: fighter.team,
      warriorId: fighter.warriorId,
      x: fighter.x,
      z: fighter.z,
    });
  }

  /** Emits a 'hide' event when Iron Hide is raised or dropped (VFX / SFX / rig) */
  public notifyHide(fighter: FighterState, on: boolean): void {
    this.emit({
      type: 'hide',
      team: fighter.team,
      warriorId: fighter.warriorId,
      x: fighter.x,
      z: fighter.z,
      on,
    });
  }

  /** Starts a cosmetic taunt and emits 'taunt' */
  public startTaunt(
    fighter: FighterState,
    text: string,
    durationSec: number,
  ): void {
    fighter.tauntTimer = durationSec;
    fighter.tauntText = text;
    this.emit({
      type: 'taunt',
      team: fighter.team,
      warriorId: fighter.warriorId,
      x: fighter.x,
      z: fighter.z,
      text,
    });
  }

  /** Fast read-only access for 60fps 3D scene loops without cloning allocations */
  public getState(): Readonly<GameStateSnapshot> {
    return this.state;
  }

  /** Deep JSON-serializable snapshot for networking, rollback, or React UI state */
  public getSnapshot(): GameStateSnapshot {
    return cloneSnapshot(this.state);
  }

  /** Inputs the latest combat tick stepped with, one per fighter slot (taunts stripped) */
  public getLastInputs(): readonly Readonly<PlayerInput>[] {
    return this.lastInputs;
  }

  /**
   * Serializes the authoritative match state for online sync: a deep, JSON-safe
   * copy (live Winions only) that never aliases the running simulation.
   */
  public exportSnapshot(): NetMatchSnapshot {
    const s = this.state;
    const winions: NetWinion[] = [];
    for (let slot = 0; slot < s.winions.length; slot++) {
      const w = s.winions[slot];
      if (w.active) winions.push({ ...w, slot });
    }
    const skeletons: NetSkeleton[] = [];
    for (let slot = 0; slot < s.skeletons.length; slot++) {
      const skel = s.skeletons[slot];
      if (skel.active) skeletons.push({ ...skel, slot });
    }
    const skulls: NetSkullMarker[] = [];
    for (let slot = 0; slot < s.skulls.length; slot++) {
      const sk = s.skulls[slot];
      if (sk.active) skulls.push({ ...sk, slot });
    }
    const boneWalls: NetBoneWall[] = [];
    for (let slot = 0; slot < s.boneWalls.length; slot++) {
      const bw = s.boneWalls[slot];
      if (bw.active) boneWalls.push({ ...bw, slot });
    }
    const skillEntities = this.skillEntities.exportEntitiesSnapshot();
    const skillHooks = this.skillEntities.exportHooksSnapshot();
    return {
      tick: s.tick,
      phase: s.phase,
      countdownTimer: s.countdownTimer,
      hitstopTimer: s.hitstopTimer,
      combatMode: this.gameplayMode,
      timeRemaining: s.timeRemaining,
      status: s.status,
      winner: s.winner,
      nextEntityId: s.nextEntityId,
      nextSkillEntityId: this.skillEntities.getNextEntityId(),
      rngState: s.rngState,
      selectedMapId: s.selectedMapId,
      activeMapId: s.activeMapId,
      fighters: s.fighters.map((f) => cloneFighter(f)),
      skillEntities,
      skillHooks,
      projectiles: s.projectiles.map((p) => ({ ...p })),
      winions,
      skeletons,
      skulls,
      boneWalls,
      skellyBounces: s.skellyBounces.map((b) => ({ ...b })),
      mudPuddles: s.mudPuddles.map((m) => ({ ...m })),
      quickStepWaves: s.quickStepWaves.map((w) => ({ ...w })),
      ...(s.sunOrbLaunches.length > 0 ? { sunOrbLaunches: s.sunOrbLaunches.map((l) => ({ ...l })) } : {}),
      ...(this.deathmatch ? { deathmatch: true } : {}),
      // (with its progress from the first tick on, 0 included: a court that has yet to shrink is not a shrunk one)
      ...(this.deathmatchActive ? { deathmatchActive: true, deathmatchShrinkProgress: this.deathmatchShrinkProgress } : {}),
      ...(this.catLeapDodgedAttacks.some((dodged) => dodged.size > 0)
        ? { catLeapDodged: this.catLeapDodgedAttacks.map((dodged) => [...dodged]) }
        : {}),
      impacts: s.impacts.map((imp) => ({ ...imp })),
      lastInputs: this.lastInputs.map((input) => ({ ...input, taunt: null })),
    };
  }

  /**
   * Replaces the match state with an authoritative snapshot (online guest).
   * With `prediction`, the predicted team keeps its locally simulated lateral
   * position and only the real divergence from the host is blended in, so the
   * fighter never rubber-bands back by the network latency. Returns the x
   * correction applied to that fighter (0 if none), so the caller can shift its
   * own prediction history by the same amount.
   */
  public applySnapshot(snapshot: NetMatchSnapshot, prediction?: SnapshotPrediction): number {
    const predicted = prediction ? this.state.fighters[prediction.team] : null;
    const localX = predicted?.x ?? 0;
    const localVx = predicted?.vx ?? 0;
    const wasPlaying = this.state.phase === 'playing';

    this.skillEntities.importSnapshots(
      snapshot.nextSkillEntityId ?? 1,
      snapshot.skillEntities ?? [],
      snapshot.skillHooks,
    );
    const fighters = snapshot.fighters.map((sf, slot) =>
      cloneFighter(
        sf,
        () => this.skillEntities.getEntities(),
        () => this.skillEntities.buildFighterHookSummary(slot),
      ),
    );
    const fighterCount = fighters.length;
    this.deathmatch = snapshot.deathmatch === true;
    this.deathmatchActive = snapshot.deathmatchActive === true;
    this.deathmatchShrinkProgress = snapshot.deathmatchShrinkProgress ?? 0;
    this.warriorIds = fighters.map((f) => f.warriorId);
    this.sizePerFighterState();
    // What only lives within a tick starts clean (a tick replayed from here blinks, gulps and ticks afresh)...
    this.blinkedAtTick.fill(-1);
    this.gulpEndedAtTick.fill(-1);
    this.pendingSunrayTicks.fill(0);
    this.pendingKnockouts = [];
    // ...and what lasts a Cat Leap follows the leap: past its top its Yarn is thrown (updateJumpArc), and
    // each attack it already dodged has paid its heal
    for (let slot = 0; slot < fighterCount; slot++) {
      const { jumpTimer, jumpDuration } = fighters[slot];
      this.catLeapApexThrown[slot] = jumpTimer > 0 && jumpDuration > 0 && 1 - jumpTimer / jumpDuration >= 0.5;
      this.catLeapDodgedAttacks[slot] = new Set(snapshot.catLeapDodged?.[slot]);
    }
    this.gameplayMode = snapshot.combatMode;
    for (const f of fighters) {
      f.loadout = createFighterLoadout(f.warriorId, this.gameplayMode);
      // Snapshots from before Sunray's per-target ramp carry no stacks: none are on
      f.sunrayStacks = f.sunrayStacks ?? 0;
      // ...and from before a cast locked its length in, none: the beam reads the court's
      f.sunrayLength = f.sunrayLength ?? 0;
      f.sunOrbCount = f.sunOrbCount ?? 0;
      f.sunOrbs = Array.isArray(f.sunOrbs) ? [...f.sunOrbs] : [];
      f.sunOrbSlots = Array.isArray(f.sunOrbSlots) ? [...f.sunOrbSlots] : [];
      this.normalizeSunOrbs(f);
      f.sunOrbIcdTimer = f.sunOrbIcdTimer ?? 0;
      f.sunOrbAngle = f.sunOrbAngle ?? 0;
      // ...and from before Boar's Mud Puddles, nobody stands in one
      f.inMudPuddle = f.inMudPuddle ?? false;
      // ...and from before Hellfire's linger burn, nobody is in the fire
      f.inHellfire = f.inHellfire ?? false;
      f.inkSlowHeld = f.inkSlowHeld ?? 0;
      // ...and from before Requiem's one spawner no clock: a full beat, his left first, none bound
      f.skellyRequiemPopTimer = f.skellyRequiemPopTimer ?? REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC;
      f.skellyRequiemPopSide = f.skellyRequiemPopSide ?? -1;
      f.skellyRequiemSpawner = f.skellyRequiemSpawner ?? null;
      f.skellyRequiemSpawnerId = f.skellyRequiemSpawnerId ?? 0;
      f.skellyRequiemSpawnerX = f.skellyRequiemSpawnerX ?? 0;
      f.skellyRequiemSpawnerZ = f.skellyRequiemSpawnerZ ?? 0;
      f.skellyRequiemSpawnerHalfWidth = f.skellyRequiemSpawnerHalfWidth ?? 0;
    }
    for (let slot = 0; slot < fighterCount; slot++) copyInputInto(this.lastInputs[slot], snapshot.lastInputs[slot]);

    const winions = createWinionPool(fighterCount);
    for (const w of snapshot.winions) {
      if (!Number.isInteger(w.slot) || w.slot < 0 || w.slot >= winions.length) continue;
      const { slot, ...winion } = w;
      winions[slot] = { ...winion, sunrayStacks: winion.sunrayStacks ?? 0 };
    }
    const skeletons = createSkeletonPool(fighterCount);
    for (const s of snapshot.skeletons ?? []) {
      if (!Number.isInteger(s.slot) || s.slot < 0 || s.slot >= skeletons.length) continue;
      const { slot, ...skel } = s;
      skeletons[slot] = {
        ...skel,
        hitCount: skel.hitCount ?? 0,
        sparedProjId: skel.sparedProjId ?? 0,
        latchTargetId: skel.latchTargetId ?? 0,
        noSkull: skel.noSkull ?? false,
      };
    }
    const skulls = createSkullPool(fighterCount);
    for (const sk of snapshot.skulls ?? []) {
      if (!Number.isInteger(sk.slot) || sk.slot < 0 || sk.slot >= skulls.length) continue;
      const { slot, ...skull } = sk;
      skulls[slot] = {
        ...skull,
        state: skull.state ?? 'skull',
        transitionTimer: skull.transitionTimer ?? 0,
        lifeTimer: skull.lifeTimer ?? SKULL_LIFESPAN_SEC,
        burnTimer: skull.burnTimer ?? 0,
        dirX: skull.dirX ?? 0,
        dirZ: skull.dirZ ?? (skull.ownerTeam === 0 ? -1 : 1),
        airTimer: skull.airTimer ?? 0,
        airSec: skull.airSec ?? 0,
        launchX: skull.launchX ?? skull.x,
        launchZ: skull.launchZ ?? skull.z,
      };
    }
    const boneWalls = createBoneWallPool(fighterCount);
    for (const bw of snapshot.boneWalls ?? []) {
      if (!Number.isInteger(bw.slot) || bw.slot < 0 || bw.slot >= boneWalls.length) continue;
      const { slot, ...wall } = bw;
      boneWalls[slot] = {
        ...wall,
        hitsLeft: wall.hitsLeft ?? BONE_WALL_MAX_HITS,
        maxHits: wall.maxHits ?? BONE_WALL_MAX_HITS,
        wallBroken: wall.wallBroken ?? false,
        hellfireIgnited: wall.hellfireIgnited ?? false,
        hellfireContactTick: wall.hellfireContactTick ?? -1,
        inkStacks: wall.inkStacks ?? 0,
        sunrayStacks: wall.sunrayStacks ?? 0,
      };
    }
    this.hitGuard.reset();
    const projectiles = snapshot.projectiles.map((p) => ({ ...p }));
    const skillEntitiesSnap = this.skillEntities.exportEntitiesSnapshot();
    const fighterHooks = fighters.map((f) => this.skillEntities.buildFighterHookSummary(f.id));

    this.state = {
      tick: snapshot.tick,
      phase: snapshot.phase,
      gameplayMode: snapshot.combatMode,
      countdownTimer: snapshot.countdownTimer,
      timeRemaining: snapshot.timeRemaining,
      status: snapshot.status,
      winner: snapshot.winner,
      nextEntityId: snapshot.nextEntityId,
      nextSkillEntityId: this.skillEntities.getNextEntityId(),
      rngState: snapshot.rngState ?? this.state.rngState,
      selectedMapId: normalizeMapId(snapshot.selectedMapId ?? this.state.selectedMapId),
      activeMapId: isConcreteMapId(snapshot.activeMapId) ? snapshot.activeMapId : this.state.activeMapId,
      hitstopTimer: snapshot.hitstopTimer,
      fighters,
      fighterHooks,
      skillEntities: skillEntitiesSnap,
      fightersHud: fighters.map((f) =>
        buildFighterHud(
          f,
          opponentOf(fighters, f),
          projectiles,
          winions,
          skeletons,
          skulls,
          boneWalls,
          skillEntitiesSnap,
          fighterHooks[f.id],
          fighterHooks,
          fighters,
        ),
      ),
      projectiles,
      impacts: snapshot.impacts.map((imp) => ({ ...imp })),
      winions,
      skeletons,
      skulls,
      boneWalls,
      skellyBounces: (snapshot.skellyBounces ?? []).map((b) => ({ ...b })),
      mudPuddles: (snapshot.mudPuddles ?? []).map((m) => ({ ...m })),
      quickStepWaves: (snapshot.quickStepWaves ?? []).map((w) => ({ ...w })),
      sunOrbLaunches: (snapshot.sunOrbLaunches ?? []).map((l) => ({ ...l })),
      isDeathmatch: this.deathmatch,
      deathmatchActive: this.deathmatchActive,
      deathmatchShrinkProgress: this.deathmatchShrinkProgress,
      courtBounds: this.court,
    };

    if (!prediction || !predicted || !wasPlaying || snapshot.phase !== 'playing') return 0;
    const fighter = this.state.fighters[prediction.team];
    if (fighter.warriorId !== predicted.warriorId || !Number.isFinite(prediction.pastPredictedX)) return 0;
    // Host-driven motion / locks (God's Hand throw, Sunray Gulp, true stun) are authoritative: take them as-is
    if (fighter.knockbackTimer > 0 || fighter.demzoGulpingSunray || fighter.statuses.stunned > 0) return fighter.x - localX;

    const divergence = fighter.x - prediction.pastPredictedX;
    const step =
      Math.abs(divergence) > prediction.snapDistance
        ? divergence
        : divergence * clamp(prediction.blend, 0, 1);
    const x = clamp(localX + step, this.court.playerMinX, this.court.playerMaxX);
    fighter.x = x;
    fighter.vx = localVx;
    return x - localX;
  }

  /** Applies or extends a timed status effect on a fighter */
  public applyStatus(
    fighter: FighterState,
    status: FighterStatusType,
    durationSec: number,
  ): void {
    fighter.statuses[status] = Math.max(fighter.statuses[status], durationSec);
    if ((status === 'slowed' || status === 'stunned') && durationSec > 0 && fighter.demzoGulpingSunray) {
      this.endSunrayGulp(fighter, true);
    }
  }

  /**
   * Demzo W vs active enemy Sunray: physically grabs the beam at `(grabX, grabZ)` and pulls
   * it straight into Demzo's mouth, locking Demzo in place and pausing Soul Siphon's cooldown
   * and digest timer until the beam ends or Demzo is interrupted.
   */
  public startSunrayGulp(demzo: FighterState, sun: FighterState, grabX: number, grabZ: number): void {
    demzo.demzoGulpingSunray = true;
    if (this.state.fighters.length > 2) demzo.demzoGulpSunSlot = sun.id;
    demzo.demzoGulpTime = 0;
    demzo.demzoGrabX = grabX;
    demzo.demzoGrabZ = grabZ;
    demzo.demzoGrabTimer = 0;
    if (demzo.demzoHellfireCastTimer > 0) {
      demzo.demzoHellfireCastTimer = 0;
      demzo.ultCooldown = demzo.ultMaxCooldown;
    }
    demzo.vx = 0;
    demzo.moveSpeed = 0;
    demzo.queuedThrow = null;
    this.syncGrabbedSunray(sun, demzo);
    this.noteSkillCast(demzo, 'w');
    this.emit({
      type: 'sunray_gulp_start',
      team: demzo.team,
      x: demzo.x,
      z: demzo.z,
      grabX,
      grabZ,
    });
  }

  /** Updates Demzo's mouth world coordinates and locks Sun's beam aim straight into his jaws */
  private syncGrabbedSunray(sun: FighterState, demzo: FighterState): void {
    const mouth = computeDemzoMouth(demzo, sun);
    demzo.demzoMouthX = mouth.x;
    demzo.demzoMouthY = mouth.y;
    demzo.demzoMouthZ = mouth.z;
    const startX = sun.x;
    const startZ = sun.z + sun.facingZ * SUNRAY_MUZZLE_OFFSET;
    const targetZ = sun.facingZ * Math.abs(this.court.p1BaselineZ);
    const dz = mouth.z - startZ;
    const aimX =
      Math.abs(dz) > 1e-6
        ? startX + ((mouth.x - startX) * (targetZ - startZ)) / dz
        : mouth.x;
    sun.sunrayX = clamp(aimX, this.court.playerMinX, this.court.playerMaxX);
    sun.sunraySlideTimer = 0;
    sun.sunrayPushTimer = 0;
    sun.sunrayAegisDistance = undefined;
  }

  /**
   * Releases a grabbed Sunray (beam ended or Demzo was interrupted), restores Demzo's base
   * move speed (any interrupting slow debuff still applies), and starts Demzo's digestion
   * timer (2.0s); Soul Siphon's cooldown (3.0s) starts once digestion finishes.
   */
  private endSunrayGulp(demzo: FighterState, emitInterrupt: boolean): void {
    if (!demzo.demzoGulpingSunray) return;
    demzo.demzoGulpingSunray = false;
    demzo.demzoGulpTime = 0;
    demzo.moveSpeed =
      getWarriorDefinition(demzo.warriorId).baseMoveSpeed *
      (demzo.speedOfSoundTimer > 0 ? SOS_MOVE_MULT : 1) *
      stackSlowMult(demzo);
    demzo.demzoDigestTimer = DEMZO_DIGEST_SEC;
    this.gulpEndedAtTick[demzo.id] = this.state.tick;
    const mouth = computeDemzoMouth(demzo, null);
    demzo.demzoMouthX = mouth.x;
    demzo.demzoMouthY = mouth.y;
    demzo.demzoMouthZ = mouth.z;
    const foe = this.getOpponent(demzo);
    delete demzo.demzoGulpSunSlot;
    const interrupted = emitInterrupt || foe.sunrayTimer > 0;
    this.emit({
      type: 'sunray_gulp_end',
      team: demzo.team,
      x: demzo.x,
      z: demzo.z,
      interrupted,
    });
    if (emitInterrupt) {
      this.emit({ type: 'interrupt', team: demzo.team, x: demzo.x, z: demzo.z });
    }
  }

  /**
   * Shared auto-attack projectile spawner used by every warrior's attack cycle
   * (and any standard-kit follow-up shots). Identical hitbox, speed, and damage.
   */
  public spawnStandardAttack(fighter: FighterState): Projectile {
    return this.spawnProjectile(fighter, { skillSlot: 'q' });
  }

  /**
   * General projectile spawner. Defaults are the shared standard attack; kits can
   * override flank offset, aim point, damage, speed, visual, and an on-hit effect.
   */
  public spawnProjectile(
    fighter: FighterState,
    opts: {
      offsetX?: number;
      /** World X the ball should arrive at (it homes laterally in a straight line) */
      aimX?: number;
      /** Optional world Z of the target when aiming toward a non-baseline entity */
      aimZ?: number;
      damage?: number;
      speed?: number;
      effect?: ProjectileEffect;
      visualType?: string;
      swapHand?: boolean;
      radius?: number;
      /** Forward distance of the spawn center from the thrower (default: just clear of his body) */
      forwardOffset?: number;
      // Homing Ball retired (archived in skillBank.ts) (kept commented, not deleted, so it can be restored):
      // homing?: boolean;
      /** Boar's raging mud boulder (the AI reads it; aim it with aimX) */
      rageMud?: boolean;
      /** Boar's raging Mud Throw: leaves a Mud Puddle where it hits or is stopped */
      leavesMud?: boolean;
      isInk?: boolean;
      /** Box hitbox half-width on x (radius is then the half-depth) */
      halfWidth?: number;
      /** Fixed sideways drift (Hellfire spread); ignored when aimX is given */
      vx?: number;
      /** Explicit forward velocity for angled, non-homing throws */
      vz?: number;
      damageType?: DamageType;
      stunOnHit?: number;
      skillSlot?: 'q' | 'w' | 'e';
      pierce?: boolean;
      burnShared?: boolean;
      unblockableByShield?: boolean;
      /** Label as an ultimate-class attack (default: basic attack) */
      isUltimate?: boolean;
      /** A basic attack Winions treat like an ultimate (it takes two of them to stop) */
      winionTough?: boolean;
      /** Not a real projectile (Hellfire columns): a Special in the stats, immune to Soul Siphon */
      isSpecial?: boolean;
      isSword?: boolean;
      remainingPlants?: number;
      /** Explicit clamped world spawn coordinates (used by Sun's snapped counter-orbs) */
      spawnX?: number;
      spawnZ?: number;
      /** False to suppress the hand throw animation (used by autonomous counter-orbs) */
      playThrowAnim?: boolean;
      /** Sun's orbiting counter-orb projectile (damage and size by origin: sunCounterOrbDamage, sunCounterOrbRadius) */
      isCounterOrb?: boolean;
      /** Origin of a Sun counter-orb (`'solar_wind_w'`, `'sunray_q'` or `'fused'`) */
      counterOrbOrigin?: SunOrbOrigin;
      /** Sun Burnt Solar Orb or Fused Orb physical on-impact shrapnel chunk (short range, kit-economy guarded) */
      isBurntShrapnel?: boolean;
      /** Remaining travel distance (u) before a Burnt Solar Orb shrapnel chunk crumbles cleanly */
      shrapnelRemainingRange?: number;
      /** Fighter slot struck by the parent Burnt Solar Orb (immune to that shatter's chunks) */
      shrapnelImmuneSlot?: FighterId;
      /** Sun counter-orb fixed curveball angular bend rate (rad/s) */
      curveRate?: number;
      /** Sun counter-orb fixed curveball remaining duration (s) */
      curveRemaining?: number;
      /** Sun counter-orb fixed curveball captured launch target X */
      curveTargetX?: number;
      /** Demzo Soul Siphon cast-time attack size multiplier (`1 + 0.03 * souls`) */
      attackScale?: number;
    },
  ): Projectile {
    const warrior = getWarriorDefinition(fighter.warriorId);

    if (opts.playThrowAnim !== false) {
      fighter.throwAnimTimer = THROW_ANIM_DURATION_SEC;
    }
    if (opts.swapHand !== false) {
      fighter.throwHand = fighter.throwHand === 1 ? -1 : 1;
    }

    const lateralOffset = opts.offsetX ?? fighter.throwHand * 0.16;
    const spawnX = opts.spawnX ?? clamp(fighter.x + lateralOffset, this.court.playerMinX, this.court.playerMaxX);
    const radius = opts.radius ?? STANDARD_ATTACK_RADIUS;
    const spawnOffsetZ = fighter.facingZ * (opts.forwardOffset ?? fighter.radius + radius + 0.12);
    const spawnZ = opts.spawnZ ?? fighter.z + spawnOffsetZ;
    const speed = opts.speed ?? STANDARD_ATTACK_SPEED;
    let vx = opts.vx ?? 0;
    let vz = opts.vz ?? fighter.facingZ * speed;
    if (opts.aimX !== undefined) {
      if (opts.aimZ !== undefined) {
        const dx = opts.aimX - spawnX;
        let dz = opts.aimZ - spawnZ;
        const forward = fighter.facingZ;
        if (dz * forward <= 0.15) dz = forward * Math.max(0.5, Math.abs(dz));
        const len = Math.hypot(dx, dz) || 1;
        vx = (dx / len) * speed;
        vz = (dz / len) * speed;
      } else {
        const opponent = this.getOpponent(fighter);
        const travelSec = Math.max(0.2, Math.abs(this.skillTargetZ(opponent) - spawnZ) / speed);
        vx = (opts.aimX - spawnX) / travelSec;
      }
    }

    const projectile: Projectile = {
      id: this.state.nextEntityId++,
      ownerTeam: fighter.team,
      visualType: opts.visualType ?? warrior.projectileVisual,
      skillSlot: opts.skillSlot,
      x: spawnX,
      y: PROJECTILE_SPAWN_Y + fighter.y * 0.35,
      z: spawnZ,
      vx,
      vz,
      radius,
      damage: opts.damage ?? STANDARD_ATTACK_DAMAGE,
      damageType: opts.damageType ?? 'standard',
      age: 0,
      effect: opts.effect,
    };
    if (this.state.fighters.length > 2) projectile.ownerSlot = fighter.id;
    // Homing Ball retired (archived in skillBank.ts) (kept commented, not deleted, so it can be restored):
    // if (opts.homing) {
    //   projectile.homingPhase = 'pre_midline';
    //   projectile.homingTimer = 0;
    // }
    if (opts.rageMud) projectile.rageMud = true;
    if (opts.leavesMud) projectile.leavesMud = true;
    if (opts.isInk) projectile.isInk = true;
    if (opts.halfWidth) projectile.halfWidth = opts.halfWidth;
    if (opts.stunOnHit) projectile.stunOnHit = opts.stunOnHit;
    if (opts.pierce) {
      projectile.pierce = true;
      projectile.tickTimer = 0;
    }
    if (opts.burnShared) projectile.burnShared = true;
    if (opts.unblockableByShield) projectile.unblockableByShield = true;
    if (opts.isUltimate) projectile.isUltimate = true;
    if (opts.winionTough) projectile.winionTough = true;
    if (opts.isSpecial) projectile.isSpecial = true;
    else if (!opts.isBurntShrapnel) fighter.projectilesThrown += 1;
    if (opts.isSword) {
      projectile.isSword = true;
      projectile.swordOf = fighter.team;
      projectile.remainingPlants = opts.remainingPlants ?? 1;
    }
    if (opts.isCounterOrb) {
      projectile.isCounterOrb = true;
    }
    if (opts.counterOrbOrigin) {
      projectile.counterOrbOrigin = opts.counterOrbOrigin;
    }
    if (opts.isBurntShrapnel) {
      projectile.isBurntShrapnel = true;
    }
    if (opts.shrapnelRemainingRange !== undefined) {
      projectile.shrapnelRemainingRange = opts.shrapnelRemainingRange;
    }
    if (opts.shrapnelImmuneSlot !== undefined) {
      projectile.shrapnelImmuneSlot = opts.shrapnelImmuneSlot;
    }
    if (opts.curveRate !== undefined) {
      projectile.curveRate = opts.curveRate;
    }
    if (opts.curveRemaining !== undefined) {
      projectile.curveRemaining = opts.curveRemaining;
    }
    if (opts.curveTargetX !== undefined) {
      projectile.curveTargetX = opts.curveTargetX;
    }
    if (opts.attackScale !== undefined) {
      projectile.attackScale = opts.attackScale;
    }
    if (opts.visualType === 'demzo_hellfire') {
      projectile.wallTickTimer = 0;
    }

    this.state.projectiles.push(projectile);
    if (!opts.isBurntShrapnel) {
      this.emit({
        type: 'throw',
        team: fighter.team,
        warriorId: fighter.warriorId,
        x: projectile.x,
        z: projectile.z,
        visualType: projectile.visualType,
      });
    }
    return projectile;
  }

  /** Removes a live projectile (Demzo's Soul Siphon eats it) */
  public removeProjectile(proj: Projectile): void {
    const i = this.state.projectiles.indexOf(proj);
    if (i >= 0) this.state.projectiles.splice(i, 1);
  }

  /** Demzo's Soul Siphon sends an enemy skeleton straight to Heaven without leaving a skull */
  public eatSkeleton(skel: Skeleton): void {
    this.ascendSkeleton(skel);
  }

  /** Classic mode (manual Q / W) rather than Standard (auto-cast) */
  public isClassicMode(): boolean {
    return this.gameplayMode === 'classic';
  }


  /**
   * True stun: locks both movement and ability casts (Auto & Classic) for `durationSec`,
   * zeros voluntary velocity, clears queued throws/bursts, and disarms armed skills.
   */
  public stun(target: FighterState, durationSec: number, x: number, z: number): void {
    // Boar's Rage dashes are immune to CC
    if (target.boarDashingMid || target.boarDashingHome) return;
    this.applyStatus(target, 'stunned', durationSec);
    target.vx = 0;
    target.queuedThrow = null;
    target.inkBurstRemaining = 0;
    target.inkBurstTimer = 0;
    // A stun interrupts anything armed and waiting (no cooldown spent)
    this.disarmArmedSkills(target, 'interrupted');
    this.emit({ type: 'stun', team: target.team, x, z, duration: durationSec, stunned: true });
  }

  /** Hentopius Ink glob (a wide U-shaped splash): on hit deals INK_BASE_DAMAGE + the target's Ink stacks, then adds a stack */
  public spawnInkGlob(fighter: FighterState): Projectile {
    return this.spawnProjectile(fighter, {
      damage: INK_BASE_DAMAGE,
      speed: INK_GLOB_SPEED,
      radius: INK_GLOB_RADIUS,
      halfWidth: INK_GLOB_HALF_WIDTH,
      visualType: 'hentopius_ink',
      isInk: true,
    });
  }

  /**
   * Advances the simulation by one tick using explicit [Team 0, Team 1] inputs.
   */
  /**
   * One fixed step. `inputs` has one PlayerInput per fighter slot: [Team 0, Team 1] in a 1v1, or
   * [A0, B0, A1, B1] in a 2v2 (see teams.ts routeSlotInputs). A 2v2 warrior who is down takes none.
   */
  public stepWithInputs(
    inputs: readonly PlayerInput[],
    dt: number = SIMULATION_STEP_SEC,
  ): void {
    this.decayImpactEffects(dt);

    // Impact freeze: pause all movement/projectile simulation for a few frames
    if (this.state.hitstopTimer > 0) {
      this.state.hitstopTimer = Math.max(0, this.state.hitstopTimer - dt);
      return;
    }

    // Pre-match countdown: tick 3 -> 2 -> 1 -> FIGHT!, then unlock combat
    if (this.state.phase === 'countdown') {
      const before = countdownBeat(this.state.countdownTimer);
      this.state.countdownTimer = Math.max(0, this.state.countdownTimer - dt);
      if (this.state.countdownTimer <= 0) {
        this.state.phase = 'playing';
        this.emit({ type: 'countdown', count: 0 });
      } else {
        const after = countdownBeat(this.state.countdownTimer);
        if (after !== before) {
          this.emit({ type: 'countdown', count: after });
        }
      }
    }

    // Menu / select / countdown / ended: fighters idle, nothing advances combat
    if (this.state.phase !== 'playing' || this.state.status !== 'playing') {
      for (const fighter of this.state.fighters) {
        fighter.vx = 0;
        fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
        fighter.throwAnimTimer = Math.max(0, fighter.throwAnimTimer - dt);
        fighter.tauntTimer = Math.max(0, fighter.tauntTimer - dt);
        if (fighter.tauntTimer <= 0) {
          fighter.tauntText = null;
        }
        // Let a mid-leap fighter finish landing after the match ends
        this.updateJumpArc(fighter, dt);
      }
      this.syncHudSummary();
      return;
    }

    this.state.tick += 1;
    this.state.timeRemaining = Math.max(0, this.state.timeRemaining - dt);

    // Smoothly shrink the playable court during the opening beat of Deathmatch overtime
    if (this.deathmatchActive && this.deathmatchShrinkProgress < 1) {
      this.stepDeathmatchShrink(dt);
    }

    // =========================================================================
    // STEP 1: Inputs / AI decisions & pre-tick hook/timer decay
    // =========================================================================
    const fighters = this.state.fighters;
    const idleInput = createEmptyPlayerInput();
    for (let slot = 0; slot < fighters.length; slot++) {
      copyInputInto(this.lastInputs[slot], this.isOut(fighters[slot]) ? idleInput : (inputs[slot] ?? idleInput));
    }
    this.skillEntities.tickTimedHooks(dt, this);
    for (const fighter of fighters) {
      if (this.isOut(fighter)) this.settleDownedFighter(fighter, dt);
      else this.updateFighterTimersAndJump(fighter, dt);
    }

    // =========================================================================
    // STEP 2: Warrior movement (displacements, moveLock, speedMultiplier) + cast inputs
    // =========================================================================
    for (let slot = 0; slot < fighters.length; slot++) {
      const fighter = fighters[slot];
      if (this.isOut(fighter)) continue;
      const input = inputs[slot] ?? idleInput;
      const hooks = this.skillEntities.buildFighterHookSummary(slot);
      const displaced = this.skillEntities.stepDisplacementsForWarrior(slot, dt, this);
      if (this.state.status !== 'playing') break;

      const channeling = fighter.sunrayTimer > 0;
      const stunned = fighter.statuses.stunned > 0;
      const rooted =
        displaced ||
        stunned ||
        hooks.moveLock ||
        fighter.knockbackTimer > 0 ||
        fighter.boarBrawlTimer > 0 ||
        fighter.demzoGulpingSunray;

      if (channeling) {
        fighter.vx = 0;
        if (fighter.sunrayPushTimer <= 0 && !this.sunrayGulpedBy(fighter) && !hooks.moveLock && !stunned) {
          // A Skelly Belly teammate's Requiem in effect sweeps it faster (requiemShotMult: its steering alone)
          fighter.sunrayX = clamp(
            fighter.sunrayX + clamp(input.moveX, -1, 1) * SUNRAY_STEER_SPEED * this.requiemShotMult(fighter.team) * dt,
            this.court.playerMinX,
            this.court.playerMaxX,
          );
        }
      } else if (!rooted) {
        const clampedMoveX = clamp(input.moveX, -1, 1);
        fighter.vx = clampedMoveX * currentMoveSpeed(fighter, hooks);
        fighter.x = clamp(fighter.x + fighter.vx * dt, this.court.playerMinX, this.court.playerMaxX);
      } else {
        fighter.vx = 0;
      }

      if (fighter.boarRageTimer > 0 || fighter.boarDashingMid || fighter.boarDashingHome) {
        this.updateBoarRage(fighter, dt);
      } else if (fighter.warriorId === 'boar' && !rooted) {
        // Iron Hide's step: forward as it goes on, back to his baseline once it is gone, as fast as his legs carry him
        const pace = currentMoveSpeed(fighter, hooks) / getWarriorDefinition(fighter.warriorId).baseMoveSpeed;
        fighter.z = approach(fighter.z, standZOf(fighter, this.court.p1BaselineZ), BOAR_IRON_HIDE_STEP_SPEED * Math.min(1, pace) * dt);
      }
      if (fighter.warriorId === 'boar') {
        fighter.radius = FIGHTER_RADIUS * boarSizeMult(fighter);
      }
      if (fighter.warriorId === 'demzo' && !fighter.demzoGulpingSunray) {
        const mouth = computeDemzoMouth(fighter, null);
        fighter.demzoMouthX = mouth.x;
        fighter.demzoMouthY = mouth.y;
        fighter.demzoMouthZ = mouth.z;
      }
    }

    if (this.state.status === 'playing') {
      for (let slot = 0; slot < fighters.length; slot++) {
        const fighter = fighters[slot];
        if (this.isOut(fighter)) continue;
        this.processFighterAbilityInputs(fighter, inputs[slot] ?? idleInput, dt);
        if (this.state.status !== 'playing') break;
      }
    }

    // =========================================================================
    // STEP 3: Anchored SkillEntity transform sync (`offsetFromOwner` / `attachedToOwner`)
    // =========================================================================
    if (this.state.status === 'playing') {
      this.skillEntities.syncAnchoredTransforms(this);
    }

    // =========================================================================
    // STEP 4: SkillEntity ticks and legacy skill ticks
    // =========================================================================
    if (this.state.status === 'playing') {
      this.skillEntities.tickEntities(dt, this);
    }
    if (this.state.status === 'playing') {
      for (const fighter of fighters) {
        if (this.isOut(fighter)) continue;
        this.updateLegacyWarriorEffects(fighter, dt);
        if (this.state.status !== 'playing') break;
      }
    }
    // Quick Step look-ahead runs after legacy timers (including Speed of Sound expiry -> cramp) so
    // Fastboy and his 2v2 teammate evaluate Active SOS symmetrically regardless of slot order
    if (this.state.status === 'playing') {
      for (const fighter of fighters) {
        if (this.isOut(fighter)) continue;
        this.updateQuickStep(fighter);
        if (this.state.status !== 'playing') break;
      }
    }
    if (this.state.status === 'playing') this.updateBoarBrawl(dt);
    this.updateWinions(dt);
    this.updateBoneWalls(dt);
    this.updateSkulls(dt);

    // =========================================================================
    // STEP 5: Collision resolution (iterating SkillEntity pairs strictly in ascending `id` order)
    // =========================================================================
    if (this.state.status === 'playing') {
      // 5a. Yarn patches & lob landings (bridged against active `reflector`/`blocker` SkillEntities)
      this.updateYarnPatches(dt);
      this.updateMudPuddles(dt);
      // 5b. Legacy bridge: active SkillEntities vs unmigrated Bone Walls, Winions, and Skeletons
      this.resolveSkillEntityLegacyGuardsAndSummons();
      // 5c. SkillEntity vs SkillEntity (ascending id pairs) and SkillEntity vs Warriors
      if (this.state.status === 'playing') {
        this.skillEntities.resolveCollisions(this.state.tick, this.hitGuard, this);
      }
      // 5d. Post-collision state transitions (`extending -> sweeping`, strike fade)
      if (this.state.status === 'playing') {
        this.finalizePostCollisionSkillEntities();
      }
      // 5e. Legacy Sunray beam collisions & damage ticks (bridged against `reflector`/`blocker` SkillEntities)
      if (this.state.status === 'playing') {
        this.resolveLegacySunrayCollisions();
      }
    }
    // 5f. Skeleton Balls knocked back off a hit land into their Skeletons; Sun's peeling counter-orbs
    //     advance and snap into live projectiles; then legacy Skeletons & Projectiles collisions
    this.updateSkeletonBallBounces(dt);
    this.updateSunOrbLaunches(dt);
    this.updateSkeletons(dt);
    this.updateProjectiles(dt);
    // 5g. Hellfire's burns, after this tick's contacts: on fighters who got out of a column (or Flicked
    //     one), then on Bone Walls one has passed
    this.updateHellfireBurns(dt);
    this.updateBoneWallBurns(dt);
    // 5h. Quick Step's landing shockwaves, over where every skeleton stands now
    this.updateQuickStepWaves(dt);

    // =========================================================================
    // STEP 6: Expiry / cancel teardown and modifier cleanup
    // =========================================================================
    this.skillEntities.cleanupExpired(this);

    // Resolve match timer expiration
    if (this.state.status === 'playing' && this.state.timeRemaining <= 0) {
      if (this.deathmatch && !this.deathmatchActive) {
        // 1-minute regulation ended in Deathmatch mode: begin 30s True Deathmatch & shrink court
        this.deathmatchActive = true;
        this.deathmatchShrinkProgress = 0;
        this.state.deathmatchActive = true;
        this.state.deathmatchShrinkProgress = 0;
        this.state.timeRemaining = DEATHMATCH_OVERTIME_DURATION_SEC;
        this.emit({ type: 'deathmatch_start' });
      } else if (fighters.length > 2) {
        // 2v2: the team with more HP left between its warriors wins
        this.state.status = 'timeup';
        let hp0 = 0;
        let hp1 = 0;
        for (const f of fighters) {
          if (f.team === 0) hp0 += Math.max(0, f.hp);
          else hp1 += Math.max(0, f.hp);
        }
        this.state.winner = hp0 > hp1 ? 0 : hp1 > hp0 ? 1 : 'draw';
        this.emitKo(this.state.winner);
      } else {
        this.state.status = 'timeup';
        const [p0, p1] = this.state.fighters;
        if (p0.hp > p1.hp) {
          this.state.winner = 0;
        } else if (p1.hp > p0.hp) {
          this.state.winner = 1;
        } else {
          this.state.winner = 'draw';
        }
        this.emitKo(this.state.winner);
      }
    }

    this.syncHudSummary();
  }

  /**
   * Advances the Deathmatch court shrink (1.0x -> 0.7x over DEATHMATCH_SHRINK_DURATION_SEC)
   * and smoothly pulls all fighters and arena entities inward inside the closing bounds.
   */
  private stepDeathmatchShrink(dt: number): void {
    const format = this.warriorIds.length > 2 ? '2v2' : '1v1';
    this.deathmatchShrinkProgress = Math.min(1, this.deathmatchShrinkProgress + dt / DEATHMATCH_SHRINK_DURATION_SEC);
    this.court = interpolateCourtBounds(format, this.deathmatchShrinkProgress);
    this.state.deathmatchShrinkProgress = this.deathmatchShrinkProgress;
    this.state.courtBounds = this.court;

    const { halfWidth, halfLength, playerMinX, playerMaxX, p1BaselineZ, p2BaselineZ } = this.court;
    const patchMaxX = Math.max(0, halfWidth - CAT_YARN_PATCH_HALF_WIDTH);
    const ritualRadius = witchRitualRadius();

    for (const fighter of this.state.fighters) {
      fighter.x = clamp(fighter.x, playerMinX, playerMaxX);
      // The spots their skills hold on the floor come in with it, each kept inside as it was placed
      if (fighter.yarnLobTimer > 0 || fighter.yarnPatchTimer > 0) {
        fighter.yarnPatchX = clamp(fighter.yarnPatchX, -patchMaxX, patchMaxX);
        fighter.yarnPatchZ = clamp(fighter.yarnPatchZ, p2BaselineZ, p1BaselineZ);
        fighter.yarnLobFromX = clamp(fighter.yarnLobFromX, playerMinX, playerMaxX);
        fighter.yarnLobFromZ = clamp(fighter.yarnLobFromZ, p2BaselineZ, p1BaselineZ);
      }
      if (fighter.witchRitualActive) {
        fighter.witchRitualX = clamp(fighter.witchRitualX, playerMinX + ritualRadius, playerMaxX - ritualRadius);
        fighter.witchRitualZ = clamp(fighter.witchRitualZ, p2BaselineZ, p1BaselineZ);
      }
      if (fighter.sunrayTimer > 0) {
        fighter.sunrayX = clamp(fighter.sunrayX, playerMinX, playerMaxX);
      }
      if (this.isOut(fighter)) {
        fighter.z = fighter.team === 0 ? p1BaselineZ : p2BaselineZ;
      } else if (fighter.boarRageTimer > 0 || fighter.boarDashingMid || fighter.boarDashingHome || fighter.boarBrawlTimer > 0) {
        fighter.z = clamp(fighter.z, p2BaselineZ, p1BaselineZ);
      } else if (fighter.warriorId === 'boar') {
        fighter.z = clamp(fighter.z, p2BaselineZ, p1BaselineZ);
      } else {
        fighter.z = fighter.team === 0 ? p1BaselineZ : p2BaselineZ;
      }
    }

    for (const w of this.state.winions) {
      if (!w.active) continue;
      w.x = clamp(w.x, -halfWidth + w.radius, halfWidth - w.radius);
      w.z = clamp(w.z, p2BaselineZ, p1BaselineZ);
    }

    for (const wall of this.state.boneWalls) {
      if (!wall.active) continue;
      const fromX = wall.x;
      const fromZ = wall.z;
      wall.x = clamp(wall.x, playerMinX, playerMaxX);
      wall.z = boneWallLineZ(wall.ownerTeam, undefined, p1BaselineZ);
      if (wall.x === fromX && wall.z === fromZ) continue;
      // A Sacred Sword stuck in its bones moves with them
      for (const proj of this.state.projectiles) {
        if (proj.stuckWallId !== wall.id) continue;
        proj.x += wall.x - fromX;
        proj.z += wall.z - fromZ;
      }
    }

    for (const skel of this.state.skeletons) {
      if (!skel.active) continue;
      skel.x = clamp(skel.x, -halfWidth + skel.radius, halfWidth - skel.radius);
      skel.z = clamp(skel.z, -halfLength + 0.35, halfLength - 0.35);
    }

    for (const skull of this.state.skulls) {
      if (!skull.active) continue;
      skull.x = clamp(skull.x, -halfWidth + 0.35, halfWidth - 0.35);
      skull.z = clamp(skull.z, -halfLength + 0.4, halfLength - 0.4);
    }

    const puddleMaxX = Math.max(0, halfWidth - BOAR_MUD_PUDDLE_RADIUS);
    for (const puddle of this.state.mudPuddles) {
      puddle.x = clamp(puddle.x, -puddleMaxX, puddleMaxX);
      puddle.z = clamp(puddle.z, p2BaselineZ, p1BaselineZ);
    }

    // A Skeleton still hopping lands inside too, wherever its arc started
    const hopMaxX = halfWidth - SKELETON_RADIUS;
    for (const bounce of this.state.skellyBounces) {
      bounce.x = clamp(bounce.x, -hopMaxX, hopMaxX);
      bounce.z = clamp(bounce.z, p2BaselineZ, p1BaselineZ);
      bounce.fromX = clamp(bounce.fromX, -halfWidth, halfWidth);
      bounce.fromZ = clamp(bounce.fromZ, p2BaselineZ, p1BaselineZ);
    }

    for (const wave of this.state.quickStepWaves) {
      wave.x = clamp(wave.x, playerMinX, playerMaxX);
      wave.z = clamp(wave.z, p2BaselineZ, p1BaselineZ);
    }

    const orbR = STANDARD_ATTACK_RADIUS;
    for (const launch of this.state.sunOrbLaunches) {
      launch.x = clamp(launch.x, -halfWidth + orbR, halfWidth - orbR);
      launch.z = clamp(launch.z, -halfLength + orbR, halfLength - orbR);
    }

    // A God's Hand still falling: its locked spot is on this court, a punch still at its edge
    for (const entity of this.skillEntities.getEntities()) {
      if (entity.skillId !== 'gods_hand' || entity.state !== 'startup') continue;
      const edge = Number(entity.data.edge ?? 0);
      entity.position.x = edge === 0 ? clamp(entity.position.x, playerMinX, playerMaxX) : edge * godsHandPunchX(this.court);
      entity.position.z = clamp(entity.position.z, p2BaselineZ, p1BaselineZ);
    }

    const swordStickZ = gkSwordStickZ(this.court);
    for (const proj of this.state.projectiles) {
      if (proj.isStuckSword) {
        const swordHalfX = proj.halfWidth ?? proj.radius;
        const swordMaxX = Math.max(0, halfWidth - swordHalfX);
        proj.x = clamp(proj.x, -swordMaxX, swordMaxX);
        proj.z = (proj.z !== 0 ? Math.sign(proj.z) : (proj.ownerTeam === 0 ? -1 : 1)) * swordStickZ;
        continue;
      }
      if (proj.stuckWallId !== undefined) {
        // Already translated rigidly with its host Bone Wall above
        const swordMaxX = Math.max(0, halfWidth - proj.radius);
        proj.x = clamp(proj.x, -swordMaxX, swordMaxX);
        continue;
      }
      proj.x = clamp(proj.x, -halfWidth, halfWidth);
      if (proj.vz === 0) {
        proj.z = clamp(proj.z, -halfLength + 0.3, halfLength - 0.3);
      }
    }
  }

  private processFighterAbilityInputs(fighter: FighterState, input: PlayerInput, dt: number): void {
    const warrior = getWarriorDefinition(fighter.warriorId);
    this.beginArmToggleTick(fighter, dt);
    if (!input.w) fighter.wArmHoldLatch = false;
    if (!input.ult) fighter.eArmHoldLatch = false;
    const channeling = fighter.sunrayTimer > 0;
    const castLocked = this.skillEntities.hasCastLock(fighter.id);
    const cancelLocked = this.skillEntities.hasCancelLock(fighter.id);
    const stunned = fighter.statuses.stunned > 0;

    if (fighter.warriorId === 'witch') {
      const cooldownDt = dt * this.effectiveCooldownSpeedMult(fighter);
      fighter.qCooldown = Math.max(0, fighter.qCooldown - dt * this.qCooldownSpeedMult(fighter));
      fighter.wCooldown = Math.max(0, fighter.wCooldown - cooldownDt);
      this.updateWitchRitual(fighter, dt);
    }

    if (!channeling) {
      const brawling = fighter.boarBrawlTimer > 0;
      const gulping = fighter.demzoGulpingSunray;
      const handsBusy = fighter.skellyRequiem || fighter.skellyHandsLockTimer > 0;
      const qEnabled = this.isSkillEnabled(fighter, 'q');
      const wEnabled = this.isSkillEnabled(fighter, 'w');
      const ultimateEnabled = this.isSkillEnabled(fighter, 'e');
      const startingSunray =
        this.gameplayMode !== 'classic' &&
        fighter.warriorId === 'sun' &&
        ultimateEnabled &&
        input.ult &&
        fighter.ultCooldown <= 0 &&
        fighter.jumpTimer <= 0 &&
        !castLocked &&
        !gulping &&
        !stunned;
      const qBlocked =
        !qEnabled ||
        castLocked ||
        brawling ||
        gulping ||
        stunned ||
        handsBusy ||
        fighter.sosChanneling ||
        startingSunray ||
        (warrior.canPrimary !== undefined && !warrior.canPrimary(fighter, this));
      // A W that can be cast while channeling (arming Quick Step) stays open through his own Speed of Sound
      // charge, which carries on untouched; every other W is locked then. Fastboy's post-SOS cramp locks
      // Quick Step while its underlying cooldown keeps ticking down underneath
      const crampLocked = fighter.warriorId === 'fastboy' && fighter.sosCrampTimer > 0;
      const wBlocked =
        !wEnabled ||
        castLocked ||
        brawling ||
        gulping ||
        stunned ||
        handsBusy ||
        crampLocked ||
        (fighter.sosChanneling && warrior.secondary?.castWhileChanneling !== true);
      if (this.gameplayMode === 'classic') {
        if (handsBusy) {
          const reason = fighter.skellyRequiem ? 'aura' : 'arms_down';
          if (input.q && !fighter.qWasDown) this.denySkill(fighter, 'q', reason);
          else if (input.w && !fighter.wWasDown) this.denySkill(fighter, 'w', reason);
        }
        if (fighter.queuedThrow && fighter.throwLockout <= 0) {
          const queued = fighter.queuedThrow;
          fighter.queuedThrow = null;
          if (queued === 'q' ? !qBlocked : !wBlocked) this.tryManualThrow(fighter, queued);
        }
        if (input.q && !qBlocked) this.tryManualThrow(fighter, 'q');
        // A pre-cast armed W toggles: a fresh press while armed unarms it; presses inside the
        // 0.2s toggle cooldown (or still held since the unarm) are swallowed
        const wToggled = !wBlocked && this.handleArmedPress(fighter, 'w', input.w, fighter.wWasDown);
        if (wToggled && fighter.queuedThrow === 'w') fighter.queuedThrow = null;
        const wGate =
          !wToggled && input.w && !wBlocked && fighter.wCooldown <= 0 && warrior.secondary?.castGate
            ? warrior.secondary.castGate(fighter, this.state.projectiles, this.getOpponent(fighter), this.state.skeletons)
            : null;
        if (wGate !== null) {
          if (!fighter.wWasDown) this.denySkill(fighter, 'w', wGate);
        } else if (!wToggled && input.w && !wBlocked) {
          if (warrior.secondary?.toggle || warrior.secondary?.instant) {
            // Once per fresh press (a toggle flips once); an instant cast that repeats while held goes
            // again whenever it is ready, like a held throw
            const press = !fighter.wWasDown || (warrior.secondary.instant === true && warrior.secondary.repeatWhileHeld === true);
            if (press && fighter.wCooldown <= 0 && warrior.secondary.onUse(fighter, this)) {
              this.noteSkillCast(fighter, 'w');
            }
          } else {
            this.tryManualThrow(fighter, 'w');
          }
        }
      } else {
        this.tickAutoAttack(fighter, dt, qBlocked, wBlocked);
      }
      const eToggled =
        this.gameplayMode === 'classic' &&
        ultimateEnabled &&
        !castLocked &&
        !gulping &&
        !stunned &&
        this.handleArmedPress(fighter, 'e', input.ult, fighter.ultWasDown);
      if (eToggled) {
        // Toggled (or swallowed by its toggle cooldown): no cast this tick
      } else if (warrior.ultimate.kind === 'channel') {
        this.updateSosChannel(fighter, ultimateEnabled && input.ult, dt, castLocked || gulping || stunned);
      } else if (warrior.ultimate.kind === 'stance') {
        if (
          ultimateEnabled &&
          input.ult &&
          !fighter.ultWasDown &&
          !castLocked &&
          !gulping &&
          !stunned &&
          warrior.onUseUltimate(fighter, this)
        ) {
          this.noteSkillCast(fighter, 'e');
        }
      } else if (ultimateEnabled && input.ult && !castLocked && !gulping && !stunned) {
        this.tryUseUltimate(fighter);
      }
    } else {
      if (input.ult && !fighter.ultWasDown && canCancelSunray(fighter, this.state.fighters, cancelLocked)) {
        this.endSunray(fighter, true);
      }
      const wEnabled = this.isSkillEnabled(fighter, 'w');
      const wToggled =
        this.gameplayMode === 'classic' &&
        wEnabled &&
        !stunned &&
        warrior.secondary?.castWhileChanneling === true &&
        this.handleArmedPress(fighter, 'w', input.w, fighter.wWasDown);
      if (
        !wToggled &&
        wEnabled &&
        fighter.sunrayTimer > 0 &&
        !stunned &&
        warrior.secondary?.castWhileChanneling &&
        fighter.wCooldown <= 0 &&
        (this.gameplayMode !== 'classic' || input.w)
      ) {
        warrior.secondary.onUse(fighter, this);
      }
    }
    // An armed skill's own trigger waits while its owner can't act (no firing mid-brawl / cast lock)
    const triggerBlocked =
      castLocked ||
      stunned ||
      fighter.boarBrawlTimer > 0 ||
      fighter.demzoGulpingSunray ||
      fighter.skellyRequiem ||
      fighter.skellyHandsLockTimer > 0 ||
      fighter.sosChanneling ||
      (fighter.warriorId === 'fastboy' && fighter.sosCrampTimer > 0);
    this.endArmToggleTick(fighter, triggerBlocked);
    fighter.wWasDown = input.w;
    fighter.qWasDown = input.q;
    fighter.ultWasDown = input.ult;
    if (input.taunt !== null) {
      this.tryTaunt(fighter, input.taunt);
    }
  }

  private emitKo(winner: Team | 'draw', lastDown?: FighterState): void {
    const loser =
      lastDown ?? (winner === 'draw' ? null : this.state.fighters[winner === 0 ? 1 : 0]);
    // The round is over: nothing stays armed (a KO'd owner's especially), no Sunray hit count is left on
    // anything, no Skeleton Ball still bouncing back lands into a Skeleton, and no shockwave stays frozen
    // half rolled out
    for (const fighter of this.state.fighters) {
      this.disarmArmedSkills(fighter, 'owner_death');
      this.clearSunCounterOrbs(fighter);
      if (fighter.sosAllyQuickStepCooldown !== undefined) delete fighter.sosAllyQuickStepCooldown;
    }
    for (const fighter of this.state.fighters) this.clearSunrayStacks(fighter);
    for (const fighter of this.state.fighters) this.clearHellfireBurn(fighter);
    this.state.skellyBounces.length = 0;
    this.state.quickStepWaves.length = 0;
    this.state.sunOrbLaunches.length = 0;
    this.skillEntities.handleRoundEnd(this);
    this.state.hitstopTimer = HITSTOP_KO_SEC;
    this.state.phase = 'ended';
    this.emit({
      type: 'ko',
      winner,
      loserWarriorId: loser?.warriorId,
      x: loser ? loser.x : 0,
      z: loser ? loser.z : 0,
    });
  }

  /** 50% CDR (cooldownMultiplier = 0.5) while Witch stands inside her active Ritual Circle. */
  public witchCooldownMultiplier(fighter: FighterState): number {
    return this.ritualBuffFrom(fighter) ? WITCH_RITUAL_COOLDOWN_MULT : 1;
  }

  /**
   * The Witch whose Cursed Ritual Circle speeds this fighter's cooldowns up this tick: her own circle
   * while she stands in it, else (2v2) a living teammate Witch's circle around a living fighter. One
   * circle at a time: they never stack, and a Witch in her own circle pays only her own drain.
   */
  private ritualBuffFrom(fighter: Readonly<FighterState>): FighterState | null {
    if (
      fighter.warriorId === 'witch' &&
      fighter.witchRitualActive &&
      witchRitualContains(fighter.x, fighter.z, fighter.witchRitualX, fighter.witchRitualZ)
    ) {
      return fighter as FighterState;
    }
    // team-aware: shared-buff:witch_ritual (the teammate pays their share in payRitualShare)
    const ally = this.teammateOf(fighter);
    if (
      ally &&
      ally.warriorId === 'witch' &&
      ally.hp > 0 &&
      fighter.hp > 0 &&
      ally.witchRitualActive &&
      witchRitualContains(fighter.x, fighter.z, ally.witchRitualX, ally.witchRitualZ)
    ) {
      return ally;
    }
    return null;
  }

  /**
   * 2v2: a teammate standing in a living Witch's circle gets her cooldown speed-up, so they pay her HP
   * trade too: WITCH_RITUAL_DRAIN_HP a WITCH_RITUAL_FIRST_TICK_SEC after each step in, then every
   * WITCH_RITUAL_DRAIN_SEC inside, the clock scaled by their share of her speed-up (ritualAllyCostShare:
   * the same multiplier, so the same drain). It runs on its own clock (witchAllyDrainTimer, on the Witch,
   * reset with each new circle, set for the next step in by updateWitchRitual) and, like hers, never takes
   * them below 1 HP.
   */
  private payRitualShare(ally: FighterState, witch: FighterState, dt: number): void {
    const share = ritualAllyCostShare(WITCH_RITUAL_COOLDOWN_MULT);
    if (share <= 0) return;
    let timer = (witch.witchAllyDrainTimer ?? witchRitualEntryClock()) + dt * share;
    while (timer >= WITCH_RITUAL_DRAIN_SEC - 1e-6) {
      timer = Math.max(0, timer - WITCH_RITUAL_DRAIN_SEC);
      const hpBefore = ally.hp;
      ally.hp = Math.max(1, ally.hp - WITCH_RITUAL_DRAIN_HP);
      const amount = hpBefore - ally.hp;
      if (amount > 0) {
        this.emit({
          type: 'hp_cost',
          team: ally.team,
          x: ally.x,
          z: ally.z,
          amount,
          label: 'RITUAL',
          slot: ally.id,
          sourceSlot: witch.id,
        });
      }
    }
    witch.witchAllyDrainTimer = timer;
  }

  /**
   * The enemy Demzo gulping this Sun's beam, if one is (1v1: the enemy, if he is gulping at all). A
   * gulped beam is his to steer and can't be cancelled.
   */
  private sunrayGulpedBy(sun: Readonly<FighterState>): FighterState | null {
    for (const foe of this.enemiesOf(sun.team)) if (gulpsSunrayOf(foe, sun)) return foe;
    return null;
  }

  /** Effective cooldown speed multiplier combining Witch Ritual and any `sourceEntityId`-scoped `cdrMultiplier`. */
  private effectiveCooldownSpeedMult(fighter: FighterState): number {
    const scopedCdr = Math.max(0.05, this.skillEntities.getCdrMultiplier('warrior', fighter.id));
    return 1 / (this.witchCooldownMultiplier(fighter) * scopedCdr);
  }

  /** ...and Q's: the same, unless her Ritual leaves Hex Bolt alone (ablation: witch_ritual_q_amp) */
  private qCooldownSpeedMult(fighter: FighterState): number {
    if (fighter.warriorId === 'witch' && !this.isSubSkillEnabled(fighter.id, 'witch_ritual_q_amp')) {
      return 1 / Math.max(0.05, this.skillEntities.getCdrMultiplier('warrior', fighter.id));
    }
    return this.effectiveCooldownSpeedMult(fighter);
  }

  private updateFighterTimersAndJump(fighter: FighterState, dt: number): void {
    fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
    fighter.throwAnimTimer = Math.max(0, fighter.throwAnimTimer - dt);
    const cdStep = dt / Math.max(0.05, this.skillEntities.getCdrMultiplier('warrior', fighter.id));
    // Witch accelerates already-running Q / W cooldowns while she stands inside her circle (her own
    // tick in processFighterAbilityInputs); in a 2v2 her teammate's too while they stand in it, and
    // they pay their share of its HP for it
    fighter.ultCooldown = Math.max(0, fighter.ultCooldown - cdStep);
    const ritualSource = this.ritualBuffFrom(fighter);
    if (ritualSource && ritualSource !== fighter) this.payRitualShare(fighter, ritualSource, dt);
    const ritualMult = fighter.warriorId === 'witch' || !ritualSource ? 1 : WITCH_RITUAL_COOLDOWN_MULT;
    const qwStep = ritualMult === 1 ? cdStep : cdStep / ritualMult;
    if (fighter.warriorId !== 'witch') {
      fighter.qCooldown = Math.max(0, fighter.qCooldown - qwStep);
    }
    if (this.gameplayMode === 'standard' && fighter.sunrayTimer > 0) {
      fighter.attackTimer = Math.max(0, fighter.attackTimer - qwStep);
    }
    fighter.sunOrbIcdTimer = Math.max(0, fighter.sunOrbIcdTimer - dt);
    if (fighter.sunOrbCount > 0) {
      const twoPi = Math.PI * 2;
      const nextAngle = (fighter.sunOrbAngle + SUN_COUNTER_ORB_SPIN_DIR * SUN_COUNTER_ORB_ORBIT_SPEED * dt) % twoPi;
      fighter.sunOrbAngle = nextAngle < 0 ? nextAngle + twoPi : nextAngle;
    }
    // While gulping Sunray, Soul Siphon's cooldown and digest timer stay paused until the gulp ends
    if (!fighter.demzoGulpingSunray && this.gulpEndedAtTick[fighter.id] !== this.state.tick) {
      fighter.wCooldown = Math.max(
        0,
        fighter.wCooldown - (fighter.warriorId === 'witch' ? 0 : qwStep),
      );
      if (fighter.demzoDigestTimer > 0) {
        fighter.demzoDigestTimer = Math.max(0, fighter.demzoDigestTimer - dt);
        if (fighter.demzoDigestTimer <= 0) {
          fighter.wCdMult = 1;
          fighter.wCooldown = SIPHON_COOLDOWN_SEC;
        }
      }
    }
    if (fighter.sosAllyQuickStepCooldown !== undefined) {
      if (this.activeSosFastboyFor(fighter) !== null) {
        fighter.sosAllyQuickStepCooldown = Math.max(0, fighter.sosAllyQuickStepCooldown - dt);
      } else {
        delete fighter.sosAllyQuickStepCooldown;
      }
    }
    fighter.demzoGrabTimer = Math.max(0, fighter.demzoGrabTimer - dt);
    fighter.hellfireTickTimer = Math.max(0, fighter.hellfireTickTimer - dt);
    if (fighter.demzoHellfireCastTimer > 0) {
      fighter.demzoHellfireCastTimer = Math.max(0, fighter.demzoHellfireCastTimer - dt);
      if (fighter.demzoHellfireCastTimer <= 0) {
        fighter.ultCooldown = fighter.ultMaxCooldown;
      }
    }
    fighter.sunrayPushTimer = Math.max(0, fighter.sunrayPushTimer - dt);
    fighter.sunrayEndTimer = Math.max(0, fighter.sunrayEndTimer - dt);
    fighter.sunrayEndCaptionTimer = Math.max(0, fighter.sunrayEndCaptionTimer - dt);
    fighter.boarSwellTimer = Math.max(0, fighter.boarSwellTimer - dt);
    if (fighter.knockbackTimer > 0) this.updateKnockback(fighter, dt);

    // A shattered Iron Hide is gone for good once W is ready again (W re-arms it)
    if (fighter.hideState === 'broken' && fighter.wCooldown <= 0) fighter.hideState = 'off';
    fighter.throwLockout = Math.max(0, fighter.throwLockout - dt);
    fighter.tauntCooldown = Math.max(0, fighter.tauntCooldown - dt);

    fighter.tauntTimer = Math.max(0, fighter.tauntTimer - dt);
    if (fighter.tauntTimer <= 0) {
      fighter.tauntText = null;
    }

    this.updateJumpArc(fighter, dt);
    // Movement speed: Speed of Sound boost, Iron Hide weight (Boar), Poop and Ink stacks last all
    // match (ignored on Boar's Rage dashes and in a Cat Leap, so this comes after the leap's landing), a raging
    // or still swollen Boar's bulk
    fighter.moveSpeed = fighter.demzoGulpingSunray
      ? 0
      : getWarriorDefinition(fighter.warriorId).baseMoveSpeed *
        (fighter.speedOfSoundTimer > 0 ? SOS_MOVE_MULT : 1) *
        (fighter.warriorId === 'boar'
          ? fighter.hideState === 'up'
            ? IRON_HIDE_UP_MOVE_MULT
            : fighter.hideState === 'broken'
              ? IRON_HIDE_DOWN_MOVE_MULT
              : 1
          : 1) *
        boarBulkSpeedMult(fighter) *
        (ignoresSlows(fighter) ? 1 : stackSlowMult(fighter));

    fighter.statuses.invulnerable = Math.max(
      0,
      fighter.statuses.invulnerable - dt,
    );
    const nextStun = fighter.statuses.stunned - dt;
    fighter.statuses.stunned = nextStun > 1e-6 ? nextStun : 0;
    fighter.sosTooShortTimer = Math.max(0, fighter.sosTooShortTimer - dt);
    fighter.skillDeniedTimer = Math.max(0, fighter.skillDeniedTimer - dt);
    fighter.skellyHandsLockTimer = Math.max(0, fighter.skellyHandsLockTimer - dt);
    fighter.statuses.slowed = Math.max(0, fighter.statuses.slowed - dt);
    fighter.sosCrampTimer = Math.max(0, fighter.sosCrampTimer - dt);
    fighter.hideBreakSlowTimer = Math.max(0, fighter.hideBreakSlowTimer - dt);
  }

  /**
   * 2v2: a warrior who is out runs only the cosmetic timers a match end leaves running: a taunt
   * bubble or hit flash fades and a mid-leap fighter comes back down (see updateJumpArc: a downed
   * Cat throws no Tangled Yarn from the top of the leap)
   */
  private settleDownedFighter(fighter: FighterState, dt: number): void {
    fighter.vx = 0;
    fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
    fighter.throwAnimTimer = Math.max(0, fighter.throwAnimTimer - dt);
    fighter.tauntTimer = Math.max(0, fighter.tauntTimer - dt);
    if (fighter.tauntTimer <= 0) fighter.tauntText = null;
    this.updateJumpArc(fighter, dt);
  }

  /**
   * The Hellfire burn on each fighter, after this tick's projectiles. In an enemy column none runs (the
   * column's own HELLFIRE_TICK_DAMAGE ticks are all that lands); the tick they are out of every column, a
   * full linger burn starts for whoever owned the last one, so its first tick comes HELLFIRE_LINGER_TICK_SEC
   * later. One burn at a time: the 3 columns, going back in, or sending one back only ever restart it.
   * Being invulnerable, parrying or Flicking stops a column's own ticks, never this burn (touchHellfire).
   * Only a Cat in mid-leap and a Quick Step are clear of it, unless the blink lands him in a column.
   */
  private updateHellfireBurns(dt: number): void {
    for (const fighter of this.state.fighters) {
      if (this.state.status !== 'playing') return;
      if (this.isOut(fighter)) continue;
      const column = this.hellfireColumnOn(fighter);
      if (column) {
        fighter.inHellfire = true;
        fighter.hellfireBurnTimer = 0;
        fighter.hellfireBurnTickTimer = 0;
        fighter.hellfireBurnOwnerTeam = ownerSlotOf(column);
      } else if (fighter.inHellfire) {
        fighter.inHellfire = false;
        if (!this.isSubSkillEnabled(fighter.hellfireBurnOwnerTeam, 'demzo_firestorm_burn')) continue;
        fighter.hellfireBurnTimer = HELLFIRE_LINGER_BURN_SEC;
        fighter.hellfireBurnTickTimer = HELLFIRE_LINGER_TICK_SEC;
      } else {
        this.tickHellfireBurn(fighter, dt);
      }
    }
  }

  /**
   * `fighter` met an enemy Hellfire column that they send back (Divine Aegis, a Rage dash, a Flick) or
   * ate with Soul Siphon this tick: touched all the same, so they burn for its owner, as if they had
   * just left it
   */
  public touchHellfire(fighter: FighterState, proj: Readonly<Projectile>): void {
    if (proj.burnShared !== true && proj.visualType !== 'demzo_hellfire') return;
    fighter.inHellfire = true;
    fighter.hellfireBurnOwnerTeam = ownerSlotOf(proj);
  }

  /** The enemy Hellfire column on `fighter` where they stand, if any, invulnerable or not (a Cat in mid-leap is over it) */
  private hellfireColumnOn(fighter: FighterState): Projectile | undefined {
    if (fighter.jumpTimer > 0 && !this.leapDodgesNothing(fighter)) return undefined;
    return this.state.projectiles.find(
      (p) =>
        p.burnShared === true &&
        p.ownerTeam !== fighter.team &&
        this.projectileTouches(p, fighter.x, fighter.z, fighter.radius),
    );
  }

  private tickHellfireBurn(fighter: FighterState, dt: number): void {
    if (fighter.hellfireBurnTimer <= 0) return;
    const burnStep = Math.min(dt, fighter.hellfireBurnTimer);
    fighter.hellfireBurnTimer -= burnStep;
    if (fighter.hellfireBurnTimer <= 1e-6) fighter.hellfireBurnTimer = 0;
    fighter.hellfireBurnTickTimer -= burnStep;
    while (fighter.hellfireBurnTickTimer <= 1e-6) {
      fighter.hellfireBurnTickTimer += HELLFIRE_LINGER_TICK_SEC;
      const owner = this.state.fighters[fighter.hellfireBurnOwnerTeam];
      this.hellfireBurnHit(owner, fighter, HELLFIRE_LINGER_TICK_DAMAGE);
      // (a KO clears it)
      if (fighter.hp <= 0 || this.state.status !== 'playing') return;
    }
    if (fighter.hellfireBurnTimer <= 0) fighter.hellfireBurnTickTimer = 0;
  }

  /** One tick of the Hellfire burn on `target`, straight to HP through any armor (hooked by `scripts/skill-sim.ts` and `scripts/report-2v2.ts`) */
  private hellfireBurnHit(owner: FighterState, target: FighterState, damage: number): void {
    this.dealDamage(owner, target, damage, 'burn', target.x, target.z, true, true);
  }

  /** Knocked out, or the round is over: no burn on them, and none to come */
  private clearHellfireBurn(fighter: FighterState): void {
    fighter.inHellfire = false;
    fighter.hellfireBurnTimer = 0;
    fighter.hellfireBurnTickTimer = 0;
  }

  /**
   * Cat Leap (E): the Tangled Yarn lobbed from the top of the leap. It arcs over everything
   * toward where the enemy stands at release (x pulled inward by half the patch width, so the
   * whole patch stays in the arena) and lands CAT_YARN_PATCH_LOB_DURATION_SEC later. It ignores
   * court props; a defender's parry or Flick sends it back as a Yarnball, and Soul Siphon can eat it.
   */
  private throwCatYarnLob(cat: FighterState): void {
    const opponent = this.getOpponent(cat);
    const maxX = this.court.halfWidth - CAT_YARN_PATCH_HALF_WIDTH;
    cat.throwAnimTimer = THROW_ANIM_DURATION_SEC;
    cat.yarnLobTimer = CAT_YARN_PATCH_LOB_DURATION_SEC;
    cat.yarnPatchTimer = 0;
    cat.yarnPatchBurnTimer = 0;
    cat.yarnLobFromX = cat.x;
    cat.yarnLobFromY = PROJECTILE_SPAWN_Y + cat.y;
    cat.yarnLobFromZ = cat.z;
    cat.yarnPatchX = clamp(opponent.x, -maxX, maxX);
    cat.yarnPatchZ = opponent.z;
    cat.yarnPatchSeq += 1;
    this.emit({ type: 'yarn_lob', team: cat.team, x: cat.yarnPatchX, z: cat.yarnPatchZ });
  }

  /** Soul Siphon can consume an in-flight yarnball, but not its landed patch. */
  public consumeYarnLob(catId: FighterId): void {
    const cat = this.state.fighters[catId];
    cat.yarnLobTimer = 0;
  }

  /**
   * Cat's Tangled Yarn: lands the lob, then runs the patch. A new lob replaces the old patch
   * at once. The enemy inside it (not airborne, not invulnerable) is tangled: 50% slower (in
   * currentMoveSpeed) and takes CAT_YARN_PATCH_DPS as 1-HP ticks.
   */
  private updateYarnPatches(dt: number): void {
    if (this.state.fighters.length > 2) {
      this.updateTeamYarnPatches(dt);
      return;
    }
    for (const cat of this.state.fighters) {
      const enemy = this.getOpponent(cat);
      enemy.yarnTangled = false;
      let justLanded = false;
      if (cat.yarnLobTimer > 0) {
        cat.yarnLobTimer = Math.max(0, cat.yarnLobTimer - dt);
        if (cat.yarnLobTimer > 0) {
          cat.yarnPatchTimer = 0;
          continue;
        }
        cat.yarnPatchTimer = CAT_YARN_PATCH_DURATION_SEC;
        cat.yarnPatchBurnTimer = CAT_YARN_PATCH_TICK_SEC;
        justLanded = true;
      } else if (cat.yarnPatchTimer > 0) {
        cat.yarnPatchTimer = Math.max(0, cat.yarnPatchTimer - dt);
      }
      if (cat.yarnPatchTimer <= 0 || enemy.hp <= 0) continue;
      const enemyInside =
        Math.abs(enemy.x - cat.yarnPatchX) <= CAT_YARN_PATCH_HALF_WIDTH &&
        Math.abs(enemy.z - cat.yarnPatchZ) <= CAT_YARN_PATCH_DEPTH / 2;
      if (justLanded && enemyInside && this.stopsYarnLob(cat, enemy)) continue;
      if (justLanded) this.emit({ type: 'yarn_patch', team: cat.team, x: cat.yarnPatchX, z: cat.yarnPatchZ });
      if (enemyInside && !(justLanded ? this.dodgesHit(enemy) : this.isInvulnerable(enemy))) {
        this.yarnPatchTangle(cat, enemy, dt);
      }
    }
  }

  /**
   * 2v2 Tangled Yarn: the same patch, and every enemy standing in it is tangled on its own (one
   * enemy's Flick or Aegis under the landing patch still clears it for everyone)
   */
  private updateTeamYarnPatches(dt: number): void {
    const fighters = this.state.fighters;
    for (const f of fighters) f.yarnTangled = false;
    for (const cat of fighters) {
      let justLanded = false;
      if (cat.yarnLobTimer > 0) {
        cat.yarnLobTimer = Math.max(0, cat.yarnLobTimer - dt);
        if (cat.yarnLobTimer > 0) {
          cat.yarnPatchTimer = 0;
          continue;
        }
        cat.yarnPatchTimer = CAT_YARN_PATCH_DURATION_SEC;
        cat.yarnPatchBurnTimer = CAT_YARN_PATCH_TICK_SEC;
        justLanded = true;
      } else if (cat.yarnPatchTimer > 0) {
        cat.yarnPatchTimer = Math.max(0, cat.yarnPatchTimer - dt);
      }
      if (cat.yarnPatchTimer <= 0) continue;
      const inside = this.enemiesOf(cat.team).filter(
        (enemy) =>
          Math.abs(enemy.x - cat.yarnPatchX) <= CAT_YARN_PATCH_HALF_WIDTH &&
          Math.abs(enemy.z - cat.yarnPatchZ) <= CAT_YARN_PATCH_DEPTH / 2,
      );
      if (justLanded && inside.some((enemy) => this.stopsYarnLob(cat, enemy))) continue;
      if (justLanded) this.emit({ type: 'yarn_patch', team: cat.team, x: cat.yarnPatchX, z: cat.yarnPatchZ });
      // The patch's tick clock is shared: each tangled enemy takes the ticks that came due this step
      const burnBefore = cat.yarnPatchBurnTimer;
      let burnAfter = burnBefore;
      for (const enemy of inside) {
        if (enemy.hp <= 0 || (justLanded ? this.dodgesHit(enemy) : this.isInvulnerable(enemy))) continue;
        cat.yarnPatchBurnTimer = burnBefore;
        this.yarnPatchTangle(cat, enemy, dt);
        burnAfter = cat.yarnPatchBurnTimer;
        if (this.state.status !== 'playing') return;
      }
      cat.yarnPatchBurnTimer = burnAfter;
    }
  }

  /**
   * The enemy under Cat's landing Yarn lob sends it back: a Boar's Rage dash runs through it, or a Flick /
   * an Aegis. No patch is left; it returns as a plain Yarnball (stoppedYarnBall)
   */
  private stopsYarnLob(cat: FighterState, enemy: FighterState): boolean {
    if (isBoarRageDashing(enemy)) {
      this.rageParryProjectile(this.stoppedYarnBall(cat, enemy), enemy);
      this.noteRageParry(enemy, enemy.x, enemy.z);
      return true;
    }
    return !this.isInvulnerable(enemy) && this.blockYarnLob(cat, enemy);
  }

  /**
   * Cat's Yarn lob, stopped by `by` as it lands: its patch is gone, and what is left is a standard Yarnball
   * of hers in front of him, coming at him. The caller sends it back like any other ball (Aegis, Rage: an
   * angled parry; Flick: at Cat).
   */
  private stoppedYarnBall(cat: FighterState, by: FighterState): Projectile {
    cat.yarnPatchTimer = 0;
    cat.yarnPatchBurnTimer = 0;
    const ball: Projectile = {
      id: this.state.nextEntityId++,
      ownerTeam: cat.team,
      visualType: 'cat_yarn',
      skillSlot: 'e',
      x: clamp(cat.yarnPatchX, by.x - by.radius, by.x + by.radius),
      y: PROJECTILE_SPAWN_Y,
      z: by.z + by.facingZ * (by.radius + STANDARD_ATTACK_RADIUS + 0.12),
      vx: 0,
      vz: -by.facingZ * STANDARD_ATTACK_SPEED,
      radius: STANDARD_ATTACK_RADIUS,
      damage: STANDARD_ATTACK_DAMAGE,
      damageType: 'standard',
      age: 0,
    };
    if (this.state.fighters.length > 2) ball.ownerSlot = cat.id;
    this.state.projectiles.push(ball);
    return ball;
  }

  /** Legacy bridge: an active `reflector` or `blocker` SkillEntity sends Cat's Yarn lob back at impact. */
  private blockYarnLob(cat: FighterState, target: FighterState): boolean {
    // A live Flick C-curve under the landing patch flicks it back at Cat (spatially: patch box vs the C)
    const reflector = this.skillEntities.findActiveByOwnerAndTag(target.id, 'reflector');
    if (
      reflector &&
      isFlickWindowLive(reflector) &&
      hitboxHitsRect(
        reflector.position.x,
        reflector.position.z,
        reflector.angle,
        reflector.hitbox,
        cat.yarnPatchX,
        cat.yarnPatchZ,
        CAT_YARN_PATCH_HALF_WIDTH,
        CAT_YARN_PATCH_DEPTH / 2,
      )
    ) {
      const ball = this.stoppedYarnBall(cat, target);
      if (this.isSubSkillEnabled(target.id, 'hentopius_flick_reflect')) this.flickProjectile(ball, target, reflector);
      else {
        this.flickOnlyBlocks(ball, target, reflector);
        this.removeProjectile(ball);
      }
      return true;
    }
    const blocker = this.skillEntities.findActiveByOwnerAndTag(target.id, 'blocker');
    if (blocker) {
      const ball = this.stoppedYarnBall(cat, target);
      if (this.isSubSkillEnabled(target.id, 'gk_aegis_reflect')) {
        this.aegisParryProjectile(ball, target, blocker.position.x);
        swingDivineAegisEntity(blocker, ball.vx, ball.vz);
      } else this.removeProjectile(ball);
      recordDivineAegisBlock(blocker, this);
      this.emit({ type: 'shield_deflect', team: target.team, x: ball.x, z: ball.z });
      return true;
    }
    return false;
  }

  /** One tick of the enemy standing in Cat's Tangled Yarn (skill-sim hooks this) */
  private yarnPatchTangle(cat: FighterState, target: FighterState, dt: number): void {
    if (this.isSubSkillEnabled(cat.id, 'cat_leap_stun')) target.yarnTangled = true;
    cat.yarnPatchBurnTimer -= dt;
    while (cat.yarnPatchBurnTimer <= 1e-6) {
      cat.yarnPatchBurnTimer += CAT_YARN_PATCH_TICK_SEC;
      this.dealDamage(cat, target, 1, 'lingering', target.x, target.z, true);
      if (this.state.status !== 'playing') break;
    }
  }

  /**
   * Boar's raging Mud Throw hit an enemy warrior or the back wall, or was stopped by a Winion or a Bone
   * Wall, at (x, z): it splashes into a Mud Puddle there for the side it flew for, the whole puddle kept between the side walls and its center no deeper than
   * the baselines (so one off a back wall lies across the enemy's line). It draws no random number.
   */
  private spawnMudPuddle(proj: Projectile, x: number, z: number): void {
    const maxX = Math.max(0, this.court.halfWidth - BOAR_MUD_PUDDLE_RADIUS);
    const puddle: MudPuddle = {
      id: this.state.nextEntityId++,
      ownerTeam: proj.ownerTeam,
      x: clamp(x, -maxX, maxX),
      z: clamp(z, this.court.p2BaselineZ, this.court.p1BaselineZ),
      timer: BOAR_MUD_PUDDLE_DURATION_SEC,
    };
    if (this.state.fighters.length > 2) puddle.ownerSlot = ownerSlotOf(proj);
    this.state.mudPuddles.push(puddle);
    this.emit({ type: 'mud_puddle', team: puddle.ownerTeam, x: puddle.x, z: puddle.z });
  }

  /**
   * Boar's Mud Puddles: dries up the expired ones, then marks every enemy standing in one (their center
   * within BOAR_MUD_PUDDLE_RADIUS; not airborne, not invulnerable). A marked fighter is slowed in
   * currentMoveSpeed, once however many puddles overlap there. No damage.
   */
  private updateMudPuddles(dt: number): void {
    for (const f of this.state.fighters) f.inMudPuddle = false;
    if (this.state.mudPuddles.length === 0) return;
    for (const puddle of this.state.mudPuddles) puddle.timer -= dt;
    this.state.mudPuddles = this.state.mudPuddles.filter((puddle) => puddle.timer > 1e-6);
    for (const f of this.state.fighters) {
      if (f.hp <= 0 || this.isInvulnerable(f)) continue;
      const puddle = this.state.mudPuddles.find(
        (m) => m.ownerTeam !== f.team && Math.hypot(f.x - m.x, f.z - m.z) <= BOAR_MUD_PUDDLE_RADIUS,
      );
      if (puddle) this.mudPuddleSlow(this.state.fighters[ownerSlotOf(puddle)], f, dt);
    }
  }

  /** One tick of an enemy standing in a Mud Puddle of `owner`'s (hooked by `scripts/skill-sim.ts`) */
  private mudPuddleSlow(owner: FighterState, target: FighterState, _dt: number): void {
    if (this.isSubSkillEnabled(owner.id, 'boar_rage_cc')) target.inMudPuddle = true;
  }

  /** Advances the leap arc and emits 'jump_land' on the tick jumpTimer reaches 0 */
  private updateJumpArc(fighter: FighterState, dt: number): void {
    fighter.jumpTimer = Math.max(0, fighter.jumpTimer - dt);
    if (fighter.jumpTimer > 0 && fighter.jumpDuration > 0) {
      const p = 1 - fighter.jumpTimer / fighter.jumpDuration;
      fighter.y = Math.sin(p * Math.PI) * CAT_LEAP_PEAK_HEIGHT;
      if (fighter.warriorId === 'cat' && p >= 0.5 && !this.catLeapApexThrown[fighter.id]) {
        this.catLeapApexThrown[fighter.id] = true;
        // (2v2: a Cat knocked out mid-leap only falls back down)
        if (this.state.status === 'playing' && !this.isOut(fighter)) this.throwCatYarnLob(fighter);
      }
      return;
    }
    if (fighter.jumpDuration > 0) {
      const warrior = getWarriorDefinition(fighter.warriorId);
      if ((warrior.ultimate.kind ?? 'leap') === 'leap' && warrior.ultimate.cooldownOnEnd) {
        fighter.ultCooldown = fighter.ultMaxCooldown;
      }
      this.emit({
        type: 'jump_land',
        team: fighter.team,
        warriorId: fighter.warriorId,
        x: fighter.x,
        z: fighter.z,
      });
    }
    fighter.y = 0;
    fighter.jumpDuration = 0;
  }

  /**
   * Step 4 legacy warrior skill timers/motion (unmigrated skills only: Solar Wind, Quick Step, Skelly Requiem,
   * Speed of Sound, Ink follow-up globs, Demzo Sunray Gulp, and Sunray slide/tick timers).
   */
  private updateLegacyWarriorEffects(fighter: FighterState, dt: number): void {
    this.pendingSunrayTicks[fighter.id] = 0;

    if (fighter.sunWindArmed && fighter.sunWindTimer > 0) {
      fighter.sunWindTimer -= dt;
      if (fighter.sunWindTimer <= 1e-6) this.endSolarWind(fighter);
    }

    if (fighter.warriorId === 'skelly_belly') this.updateSkellyRequiem(fighter, dt);

    if (fighter.speedOfSoundTimer > 0) {
      fighter.speedOfSoundTimer -= dt;
      if (fighter.speedOfSoundTimer <= 0) {
        fighter.speedOfSoundTimer = 0;
        fighter.ultCooldown = fighter.ultMaxCooldown;
        fighter.attackInterval = getWarriorDefinition(fighter.warriorId).attackInterval;
        fighter.attackTimer = 0;
        fighter.qCooldown = 0;
        fighter.sosCrampTimer = SOS_CRAMP_SEC;
        fighter.sosCrampCount += 1;
        // Cramp locks Quick Step immediately without pausing or resetting its underlying cooldown
        if (fighter.quickStepArmed) this.disarmArmedSkills(fighter, 'interrupted');
        if (this.state.fighters.length > 2) this.clearSosAllyQuickStepForTeam(fighter.team);
        this.emit({
          type: 'sos_cramp',
          team: fighter.team,
          x: fighter.x,
          z: fighter.z,
          duration: SOS_CRAMP_SEC,
          count: fighter.sosCrampCount,
        });
      }
    }

    if (fighter.inkBurstRemaining > 0 && fighter.statuses.stunned <= 0) {
      fighter.inkBurstTimer -= dt;
      if (fighter.inkBurstTimer <= 1e-6) {
        fighter.inkBurstRemaining -= 1;
        fighter.inkBurstTimer += INK_BURST_DELAY_SEC;
        this.spawnInkGlob(fighter);
      }
    }

    if (fighter.demzoGulpingSunray) {
      const foe = this.getOpponent(fighter);
      if (foe.sunrayTimer <= 0 || foe.hp <= 0 || fighter.hp <= 0) {
        this.endSunrayGulp(fighter, false);
      } else {
        fighter.demzoGulpTime += dt;
        this.syncGrabbedSunray(foe, fighter);
      }
    }

    if (fighter.sunrayTimer > 0) {
      const gulper = this.sunrayGulpedBy(fighter);
      if (gulper) {
        this.syncGrabbedSunray(fighter, gulper);
      } else if (fighter.sunraySlideTimer > 0) {
        fighter.sunraySlideTimer = Math.max(0, fighter.sunraySlideTimer - dt);
        const p = 1 - fighter.sunraySlideTimer / SUNRAY_BLOCK_SLIDE_SEC;
        const ease = 1 - (1 - p) * (1 - p) * (1 - p);
        fighter.sunrayX = fighter.sunraySlideFromX + (fighter.sunraySlideToX - fighter.sunraySlideFromX) * ease;
      }
      const qReady = this.gameplayMode === 'classic' ? fighter.qCooldown <= 1e-6 : fighter.attackTimer <= 1e-6;
      if (qReady) this.chargeSunOrb(fighter);
      fighter.sunrayTimer -= dt;
      fighter.sunrayTickTimer -= dt;
      while (fighter.sunrayTickTimer <= 1e-6) {
        fighter.sunrayTickTimer += SUNRAY_TICK_SEC;
        this.pendingSunrayTicks[fighter.id] += 1;
      }
    }
  }

  /** Step 5e: resolves legacy Sunray beam vs Bone Walls, Winions, `reflector`/`blocker` SkillEntities, Skeletons, and Fighters. */
  private resolveLegacySunrayCollisions(): void {
    for (let slot = 0; slot < this.state.fighters.length; slot++) {
      const sun = this.state.fighters[slot];
      if (sun.sunrayTimer <= -2 && this.pendingSunrayTicks[slot] <= 0) continue;
      if (sun.sunrayTimer <= 0 && this.pendingSunrayTicks[slot] <= 0) continue;
      if (!this.sunrayGulpedBy(sun)) {
        this.checkSunrayBlockers(sun);
        if (sun.sunraySlideTimer <= 0) {
          this.killSkeletonsInSunray(sun, this.getOpponent(sun));
        }
      }
      const ticks = this.pendingSunrayTicks[slot];
      this.pendingSunrayTicks[slot] = 0;
      for (let k = 0; k < ticks; k++) {
        this.sunrayTick(sun);
        if (this.state.status !== 'playing') return;
      }
      if (sun.sunrayTimer <= 1e-6) {
        this.endSunray(sun, false);
      }
    }
  }

  /** Finish or cancel the channel. Its cooldown has been running since the cast. */
  private endSunray(fighter: FighterState, cancelled = false): void {
    if (fighter.sunrayTimer <= 0 && this.pendingSunrayTicks[fighter.id] <= 0) return;
    const gulper = this.sunrayGulpedBy(fighter);
    if (cancelled && gulper) return;
    this.pendingSunrayTicks[fighter.id] = 0;
    fighter.sunrayTimer = 0;
    fighter.sunrayTickTimer = 0;
    fighter.sunrayLength = 0;
    this.clearSunrayStacks(fighter);
    fighter.sunrayWallId = 0;
    fighter.sunrayWallDistance = 0;
    fighter.sunrayWinionId = 0;
    fighter.sunrayWinionDistance = 0;
    fighter.sunrayPushTimer = 0;
    fighter.sunraySlideTimer = 0;
    fighter.sunrayAegisDistance = undefined;
    fighter.sunrayEndTimer = SUNRAY_END_ANIM_SEC;
    fighter.sunrayEndCaptionTimer = SUNRAY_END_CAPTION_SEC;
    fighter.sunrayEndCount += 1;
    this.emit({
      type: 'sunray_end',
      team: fighter.team,
      x: fighter.x,
      z: fighter.z,
      cancelled,
    });
    if (gulper) {
      this.endSunrayGulp(gulper, false);
    }
  }

  /**
   * Keeps `fighter.sunOrbs`, their places `fighter.sunOrbSlots` and `fighter.sunOrbCount` in sync (even if a
   * legacy snapshot or test set `sunOrbCount` or `sunOrbs` directly): an orb without a place of its own gets one.
   */
  private normalizeSunOrbs(fighter: FighterState): void {
    if (!Array.isArray(fighter.sunOrbs)) fighter.sunOrbs = [];
    if (!Array.isArray(fighter.sunOrbSlots)) fighter.sunOrbSlots = [];
    const target = clamp(Math.floor(fighter.sunOrbCount), 0, SUN_COUNTER_ORB_MAX);
    while (fighter.sunOrbs.length < target) fighter.sunOrbs.push('sunray_q');
    if (fighter.sunOrbs.length > target) fighter.sunOrbs.length = target;
    const slots = fighter.sunOrbSlots;
    if (slots.length > target) slots.length = target;
    for (let k = 0; k < target; k++) {
      const slot = slots[k];
      const placed = Number.isInteger(slot) && slot >= 0 && slot < SUN_COUNTER_ORB_MAX && slots.indexOf(slot) === k;
      if (!placed) slots[k] = sunFreeOrbSlot(slots.slice(0, k));
    }
    fighter.sunOrbCount = fighter.sunOrbs.length;
  }

  /** The orb on his ring that one more of `origin` would fuse (sunFusionIndex), -1 for none */
  private sunFusingOrb(fighter: FighterState, origin: Exclude<SunOrbOrigin, 'fused'>): number {
    return this.isSubSkillEnabled(fighter.id, 'sun_fused_orbs') ? sunFusionIndex(fighter.sunOrbs, origin) : -1;
  }

  /**
   * Adds one more counter-orb to a (normalized) ring: by fusing with one of the other kind where that one is
   * (sunFusionIndex), or else on a free place. Nothing in orbit is ever moved, replaced by a lower kind or
   * dropped. Returns what the ring gained, or null when it had no use for it (full, and nothing to fuse with).
   */
  private storeSunOrb(fighter: FighterState, origin: Exclude<SunOrbOrigin, 'fused'>): SunOrbOrigin | null {
    const fusing = this.sunFusingOrb(fighter, origin);
    if (fusing >= 0) {
      fighter.sunOrbs[fusing] = 'fused';
      this.emit({ type: 'sun_orb_created', team: fighter.team, x: fighter.x, z: fighter.z, origin: 'fused' });
      return 'fused';
    }
    if (fighter.sunOrbs.length >= SUN_COUNTER_ORB_MAX) return null;
    fighter.sunOrbSlots.push(sunFreeOrbSlot(fighter.sunOrbSlots));
    fighter.sunOrbs.push(origin);
    fighter.sunOrbCount = fighter.sunOrbs.length;
    this.emit({ type: 'sun_orb_created', team: fighter.team, x: fighter.x, z: fighter.z, origin });
    return origin;
  }

  /**
   * Called on entering Sunray: if Solar Orb (Q) is enabled and ready and the ring has a use for one more orb,
   * immediately spawn 1 `'sunray_q'` orbiting orb and put Q on its normal cooldown (shared across Auto & Classic).
   */
  public onSunrayStart(fighter: FighterState): void {
    const qReady = this.gameplayMode === 'classic' ? fighter.qCooldown <= 1e-6 : fighter.attackTimer <= 1e-6;
    if (qReady) this.chargeSunOrb(fighter);
  }

  /**
   * Spawns 1 `'sunray_q'` orbiting counter-orb on Sun (it fuses at once with a Burnt one in orbit) and restarts
   * Q's cooldown. On a full ring it only does so when that orb fuses; otherwise nothing happens and Q stays
   * ready. Returns what the ring gained, if anything.
   */
  private chargeSunOrb(fighter: FighterState): SunOrbOrigin | null {
    if (!this.isSkillEnabled(fighter, 'q')) return null;
    this.normalizeSunOrbs(fighter);
    if (fighter.sunOrbs.length >= SUN_COUNTER_ORB_MAX && this.sunFusingOrb(fighter, 'sunray_q') < 0) return null;
    // (ablation: no orb, but Q's cooldown restarts all the same, so his neutral Solar Orbs keep their beat)
    const stored = this.isSubSkillEnabled(fighter.id, 'sun_sunray_orbs') ? this.storeSunOrb(fighter, 'sunray_q') : null;
    fighter.qCdMult = 1;
    if (this.gameplayMode === 'classic') {
      fighter.qCooldown = fighter.attackInterval;
    } else {
      fighter.attackTimer = fighter.attackInterval;
    }
    return stored;
  }

  /**
   * Spawns 1 `'solar_wind_w'` orbiting counter-orb on Sun when active Solar Wind finishes burning
   * away an enemy projectile (up to SUN_COUNTER_ORB_MAX; it fuses at once with a Sunray one in orbit, on a full ring too). Gated by W
   * enabled (fully Q-independent). Never immediately fires the orb it just created; stored visibly on the
   * ring for the next intercept/hit. Returns what the ring gained, if anything.
   */
  private grantSolarWindBurnOrb(fighter: FighterState): SunOrbOrigin | null {
    if (!this.isSkillEnabled(fighter, 'w') || !this.isSubSkillEnabled(fighter.id, 'sun_burnt_orbs')) return null;
    this.normalizeSunOrbs(fighter);
    return this.storeSunOrb(fighter, 'solar_wind_w');
  }

  /** Clears all orbiting, armed, and mid-catch-up-spin counter-orbs belonging to `fighter` without firing */
  private clearSunCounterOrbs(fighter: FighterState): void {
    fighter.sunOrbs.length = 0;
    fighter.sunOrbSlots.length = 0;
    fighter.sunOrbCount = 0;
    fighter.sunOrbIcdTimer = 0;
    if (this.state.sunOrbLaunches.length > 0) {
      this.state.sunOrbLaunches = this.state.sunOrbLaunches.filter((l) => ownerSlotOf(l) !== fighter.id);
    }
  }

  /**
   * Armed counter-orb trigger (paused while Sunray channels, gated by SUN_COUNTER_ORB_ICD_SEC, never
   * gated by Q enabled): picks a Fused Orb first, then a Burnt, then a Sunray one, next in line approaching
   * Sun's spin-tangent release shoulder (ties broken by oldest created), and whips it rapidly along the
   * orbit ring to the shoulder. Every orb left behind keeps its place on the ring.
   */
  private tryTriggerSunCounterOrb(sun: FighterState, attacker: FighterState | null): boolean {
    if (this.state.status !== 'playing' || sun.hp <= 0 || this.isOut(sun)) return false;
    if (sun.sunrayTimer > 0) return false;
    if (sun.sunOrbIcdTimer > 1e-6) return false;
    this.normalizeSunOrbs(sun);
    if (sun.sunOrbs.length <= 0) return false;

    const spinDir = SUN_COUNTER_ORB_SPIN_DIR;
    const pick = sunNextCounterOrbIndex(sun.sunOrbAngle, sun.sunOrbs, sun.sunOrbSlots, sun.facingZ, spinDir);
    if (pick.index < 0) return false;
    const [origin] = sun.sunOrbs.splice(pick.index, 1);
    sun.sunOrbSlots.splice(pick.index, 1);
    sun.sunOrbCount = sun.sunOrbs.length;
    sun.sunOrbIcdTimer = SUN_COUNTER_ORB_ICD_SEC;

    const bounds = getCourtBounds(this.state);
    const projR = sunCounterOrbRadius(origin);
    const minX = bounds.minX + projR;
    const maxX = bounds.maxX - projR;
    const minZ = bounds.minZ + projR;
    const maxZ = bounds.maxZ - projR;
    const r = SUN_COUNTER_ORB_RING_RADIUS;
    const startX = clamp(sun.x + Math.cos(pick.startAngle) * r, minX, maxX);
    const startZ = clamp(sun.z + Math.sin(pick.startAngle) * r, minZ, maxZ);
    const duration = sunCounterOrbCatchupDuration(pick.sweepAngle);

    const launch: SunCounterOrbLaunch = {
      id: this.state.nextEntityId++,
      ownerTeam: sun.team,
      origin,
      x: startX,
      y: PROJECTILE_SPAWN_Y,
      z: startZ,
      startAngle: pick.startAngle,
      sweepAngle: pick.sweepAngle,
      spinDir,
      elapsed: 0,
      duration,
    };
    if (this.state.fighters.length > 2) {
      launch.ownerSlot = sun.id;
      if (attacker && attacker.team !== sun.team && attacker.hp > 0 && !this.isOut(attacker)) {
        launch.targetSlot = attacker.id;
      }
    }
    this.state.sunOrbLaunches.push(launch);
    return true;
  }

  /**
   * Advances winding-up counter-orbs rapidly along Sun's live orbit ring (no hitbox yet) until they
   * reach the spin-tangent release shoulder, then launches them straight off the tangent onto a fixed
   * curveball arc toward the enemy position captured at launch (preferring the triggering attacker,
   * otherwise nearest live enemy). All counter-orbs share one speed; damage and size go by origin.
   */
  private updateSunOrbLaunches(dt: number): void {
    if (this.state.sunOrbLaunches.length === 0) return;
    if (this.state.status !== 'playing') {
      this.state.sunOrbLaunches.length = 0;
      return;
    }
    const nextLaunches: SunCounterOrbLaunch[] = [];
    const bounds = getCourtBounds(this.state);
    const r = SUN_COUNTER_ORB_RING_RADIUS;

    for (const launch of this.state.sunOrbLaunches) {
      const owner = this.state.fighters[ownerSlotOf(launch)];
      if (!owner || owner.hp <= 0 || this.isOut(owner)) continue;
      const projR = sunCounterOrbRadius(launch.origin);
      launch.elapsed += dt;
      if (launch.elapsed < launch.duration - 1e-6) {
        const u = clamp(launch.elapsed / Math.max(1e-6, launch.duration), 0, 1);
        const angle = launch.startAngle + launch.spinDir * launch.sweepAngle * u;
        launch.x = clamp(owner.x + Math.cos(angle) * r, bounds.minX + projR, bounds.maxX - projR);
        launch.z = clamp(owner.z + Math.sin(angle) * r, bounds.minZ + projR, bounds.maxZ - projR);
        nextLaunches.push(launch);
        continue;
      }

      const shoulder = sunReleaseShoulderSpot(owner, bounds, launch.spinDir, projR);
      const speed = STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT;
      const preferred =
        launch.targetSlot !== undefined ? this.state.fighters[launch.targetSlot] : undefined;
      const target =
        preferred && preferred.team !== owner.team && preferred.hp > 0 && !this.isOut(preferred)
          ? preferred
          : (nearestLivingEnemy(this.state.fighters, owner.team, shoulder.x, shoulder.z) ??
            this.getOpponent(owner));
      const curve = computeSunCounterOrbCurve(
        shoulder.x,
        shoulder.z,
        owner.facingZ,
        target.x,
        target.z,
        speed,
      );
      this.spawnProjectile(owner, {
        visualType: sunCounterOrbVisual(launch.origin),
        // (a Fused Orb is credited to W: it shatters, as only what a Solar Wind burned does)
        skillSlot: launch.origin === 'sunray_q' ? 'q' : 'w',
        damage: sunCounterOrbDamage(launch.origin),
        radius: projR,
        speed,
        vx: 0,
        vz: owner.facingZ * speed,
        spawnX: shoulder.x,
        spawnZ: shoulder.z,
        swapHand: false,
        playThrowAnim: false,
        isCounterOrb: true,
        counterOrbOrigin: launch.origin,
        curveRate: curve.curveRate,
        curveRemaining: curve.curveDuration,
        curveTargetX: target.x,
      });
    }
    this.state.sunOrbLaunches = nextLaunches;
  }

  /** True when `proj` is a counter-orb that shatters into shrapnel on impact (a Burnt Solar Orb or a Fused Orb) */
  private isShatteringSolarOrb(proj: Readonly<Projectile>): boolean {
    return proj.isCounterOrb === true && sunOrbShatters(proj.counterOrbOrigin);
  }

  /**
   * Physical on-impact shatter for a Burnt Solar Orb (`'solar_wind_w'`) or a Fused Orb (`'fused'`, the same
   * but for its chunks' damage and look: sunShrapnelDamage / sunShrapnelVisual): cracks apart into
   * SUN_BURNT_SHRAPNEL_COUNT small volcanic shrapnel chunks fanning out in a readable spread cone
   * (-24°, 0°, +24°) at SUN_BURNT_SHRAPNEL_SPEED for up to SUN_BURNT_SHRAPNEL_RANGE units before
   * crumbling cleanly in mid-air.
   * - Non-backwall hit (fighter, blocker, side wall): shatters forward along travel (side-wall hit
   *   mirrors sideways component inward so chunks spray forward-inward across the court).
   * - Back-wall hit: shatters backwards, rebounding back into the court across the baseline.
   * Ownership follows the orb's current owner (`ownerSlotOf(parent)`), so a Flicked or Aegis-parried
   * Burnt Solar Orb shatters into chunks owned by the reflector's side and credited to that reflect
   * skill (`parent.skillSlot`). On a direct fighter hit, `immuneSlot` exempts that struck fighter
   * from chunks of the same shatter (preventing point-blank shotgunning while still hitting 2v2
   * allies or targets behind them). Hooked by `scripts/skill-sim.ts`.
   */
  private shatterBurntSolarOrb(
    parent: Projectile,
    impactX: number,
    impactZ: number,
    surface: 'fighter' | 'blocker' | 'side_wall' | 'back_wall',
    immuneSlot?: FighterId,
  ): Projectile[] {
    if (this.state.status !== 'playing') return [];
    const owner = this.state.fighters[ownerSlotOf(parent)];
    if (!owner) return [];
    const bounds = getCourtBounds(this.state);
    const r = SUN_BURNT_SHRAPNEL_RADIUS;
    const spawnX = clamp(impactX, bounds.minX + r + 0.01, bounds.maxX - r - 0.01);
    const spawnZ = clamp(impactZ, bounds.minZ + r + 0.01, bounds.maxZ - r - 0.01);

    let dirX = parent.vx;
    let dirZ = parent.vz;
    const mag = Math.hypot(dirX, dirZ);
    if (mag > 1e-6) {
      dirX /= mag;
      dirZ /= mag;
    } else {
      dirX = 0;
      dirZ = owner.facingZ;
    }

    if (surface === 'back_wall') {
      const wallSide = Math.sign(impactZ) || Math.sign(dirZ) || 1;
      dirZ = -Math.abs(dirZ) * wallSide;
      if (Math.abs(dirZ) < 0.25) dirZ = -wallSide;
    } else if (surface === 'side_wall') {
      const wallSide = Math.sign(impactX) || Math.sign(dirX) || 1;
      dirX = -Math.max(Math.abs(dirX), 0.35) * wallSide;
    }

    const norm = Math.hypot(dirX, dirZ) || 1;
    dirX /= norm;
    dirZ /= norm;

    this.emit({
      type: 'burnt_orb_shatter',
      team: owner.team,
      x: spawnX,
      z: spawnZ,
      dirX,
      dirZ,
      ...(parent.counterOrbOrigin === 'fused' ? { fused: true } : {}),
    });

    const baseAngle = Math.atan2(dirX, dirZ);
    const chunkCount = sunShrapnelCount(parent.counterOrbOrigin);
    const spreadRad = (sunShrapnelSpreadDeg(parent.counterOrbOrigin) * Math.PI) / 180;
    const halfCount = (chunkCount - 1) * 0.5;
    const spawned: Projectile[] = [];
    for (let k = 0; k < chunkCount; k++) {
      const angle = baseAngle + (k - halfCount) * spreadRad;
      const vx = Math.sin(angle) * SUN_BURNT_SHRAPNEL_SPEED;
      const vz = Math.cos(angle) * SUN_BURNT_SHRAPNEL_SPEED;
      const chunk = this.spawnProjectile(owner, {
        visualType: sunShrapnelVisual(parent.counterOrbOrigin),
        skillSlot: parent.skillSlot ?? 'w',
        damage: sunShrapnelDamage(parent.counterOrbOrigin),
        radius: r,
        speed: SUN_BURNT_SHRAPNEL_SPEED,
        vx,
        vz,
        spawnX,
        spawnZ,
        swapHand: false,
        playThrowAnim: false,
        isBurntShrapnel: true,
        shrapnelRemainingRange: SUN_BURNT_SHRAPNEL_RANGE,
        shrapnelImmuneSlot: immuneSlot,
      });
      chunk.requiemSpawnUsed = true;
      spawned.push(chunk);
    }
    return spawned;
  }

  // ===================================================================================
  // Pass 1 SkillEntity Spawners & Legacy Compatibility Bridge
  // ===================================================================================

  public spawnDivineAegis(fighter: FighterState): SkillEntity {
    return this.skillEntities.spawn(
      {
        skillId: 'divine_aegis',
        ownerId: fighter.id,
        slot: 'W',
        hitbox: createDivineAegisZoneHitbox(),
      },
      this,
    );
  }

  public spawnFlick(fighter: FighterState): SkillEntity {
    return this.skillEntities.spawn(
      {
        skillId: 'flick',
        ownerId: fighter.id,
        slot: 'W',
        hitbox: createFlickCrescentHitbox(),
      },
      this,
    );
  }

  /** W: arm Flick (it waits on its owner for the trigger, then casts the live C-curve itself). */
  public spawnFlickArmed(fighter: FighterState): SkillEntity {
    return this.skillEntities.spawn(
      {
        skillId: FLICK_ARMED_SKILL_ID,
        ownerId: fighter.id,
        slot: 'W',
        hitbox: { kind: 'circle', radius: 0 },
      },
      this,
    );
  }

  /**
   * Armed Flick trigger: true when a reflectable enemy attack will reach a C-curve cast
   * right now within `FLICK_TUNING.autoTriggerLeadSec` (projectiles, extending attacks, skeletons),
   * or an enemy Sunray beam / Yarn lob is about to land on the C.
   */
  public flickThreatImminent(fighter: FighterState): boolean {
    const lead = FLICK_TUNING.autoTriggerLeadSec;
    const contactIn = predictFlickContactSec(
      fighter,
      this.reactiveThreatsFor(fighter),
      this.skillEntities.getEntities(),
      this.state.skeletons,
      lead,
    );
    if (contactIn <= lead) return true;
    // Every enemy beam / lob is checked against his own C (never one only reaching a teammate)
    for (const foe of this.enemiesOf(fighter.team)) {
      if (foe.sunrayTimer > 0 && foe.hp > 0) {
        const zone = this.virtualFlickBoundingCircle(fighter);
        // (the beam as it is, cut short by a Winion, a Bone Wall or a Demzo gulping it: one that stops
        // before him is nothing to flick)
        if (
          sunrayHitsBody(
            fighterSunrayBeam(foe, this.sunrayGulpedBy(foe) ?? undefined, this.court.halfWidth, this.court),
            zone.x,
            zone.z,
            zone.radius,
          )
        ) {
          return true;
        }
      }
      if (foe.yarnLobTimer > 0 && foe.yarnLobTimer <= lead + 1e-6) {
        const zone = this.virtualFlickBoundingCircle(fighter);
        if (
          Math.abs(zone.x - foe.yarnPatchX) <= CAT_YARN_PATCH_HALF_WIDTH + zone.radius &&
          Math.abs(zone.z - foe.yarnPatchZ) <= CAT_YARN_PATCH_DEPTH / 2 + zone.radius
        ) {
          return true;
        }
      }
    }
    return false;
  }

  /** Hands a projectile to a new owner (a reflect / parry): their team, and in a 2v2 their slot */
  private setProjectileOwner(proj: Projectile, owner: Readonly<FighterState>): void {
    proj.ownerTeam = owner.team;
    if (this.state.fighters.length > 2) proj.ownerSlot = owner.id;
  }

  private virtualFlickBoundingCircle(fighter: FighterState): { x: number; z: number; radius: number } {
    const fz = fighter.facingZ >= 0 ? 1 : -1;
    return {
      x: fighter.x,
      z: fighter.z + fz * FLICK_TUNING.offsetDistance,
      radius: FLICK_TUNING.curveRadius * Math.sin((FLICK_TUNING.curveHalfAngleDeg * Math.PI) / 180) + FLICK_TUNING.curveHalfThickness,
    };
  }

  public spawnTentacleSlap(fighter: FighterState): SkillEntity {
    return this.skillEntities.spawn(
      {
        skillId: 'tentacle_slap',
        ownerId: fighter.id,
        slot: 'E',
        hitbox: {
          kind: 'ray',
          startX: fighter.x,
          startZ: fighter.z + fighter.facingZ * 0.38,
          endX: fighter.x,
          endZ: fighter.z + fighter.facingZ * 0.38,
          halfWidth: TENTACLE_SLAP_HALF_WIDTH,
        },
      },
      this,
    );
  }

  /** Step 5b: Legacy bridge resolving active SkillEntity instances vs unmigrated Bone Walls, Winions, and Skeletons. */
  private resolveSkillEntityLegacyGuardsAndSummons(): void {
    const entities = this.skillEntities.getEntities();
    for (let i = 0; i < entities.length; i++) {
      if (this.state.status !== 'playing') return;
      const entity = entities[i];
      if (entity.state === 'expired' || entity.state === 'startup' || entity.state === 'fading' || entity.state === 'retracting') {
        continue;
      }
      if (entity.skillId === 'tentacle_slap') {
        this.resolveTentacleEntityLegacyBridge(entity);
      } else if (entity.skillId === 'gods_hand' && entity.state === 'active') {
        this.resolveGodsHandSkeletonsBridge(entity);
      } else if (entity.state === 'active' && entity.tags.includes('reflector')) {
        this.resolveFlickSkeletonsBridge(entity);
      } else if (entity.state === 'active' && entity.tags.includes('blocker')) {
        this.resolveAegisSkeletonsBridge(entity);
      }
    }
  }

  /** Step 5d: Post-collision phase transitions for active SkillEntities (e.g. `extending -> sweeping`, strike whiff -> `fading`). */
  private finalizePostCollisionSkillEntities(): void {
    const entities = this.skillEntities.getEntities();
    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      if (entity.state === 'expired') continue;
      if (entity.skillId === 'tentacle_slap') {
        finalizeTentacleSlapPostCollision(entity, this);
      } else if (entity.skillId === 'gods_hand') {
        finalizeGodsHandPostCollision(entity, this);
      }
    }
  }

  /** Tentacle Slap SkillEntity vs unmigrated Bone Walls, Winions, and Skeletons. */
  private resolveTentacleEntityLegacyBridge(entity: SkillEntity): void {
    const enemyTeam: Team = entity.ownerTeam === 0 ? 1 : 0;
    const owner = this.getFighterById(entity.ownerId);
    const dir = entity.facing.z >= 0 ? 1 : -1;
    const startZ = entity.position.z;
    const targetZ = Number(entity.data.targetZ ?? 0);
    const endZ = tentacleWhipEndZ(targetZ, dir);

    if (entity.state === 'extending' && !entity.data.thrustResolved) {
      const span = Math.abs(endZ - startZ);
      if (span <= 1e-3) return;
      const reach = tentacleWhipReach(Math.min(entity.elapsed, TENTACLE_WHIP_APEX_SEC), entity.duration);
      const sizeMult = Number(entity.data.sizeMult ?? 1);
      const laneHalf = TENTACLE_SLAP_HALF_WIDTH * sizeMult;

      let stopReach = reach;
      for (;;) {
        const laneX = Number(entity.data.laneX ?? entity.position.x);
        const wallPassedId = Number(entity.data.wallPassedId ?? 0);
        let guardWinion: Winion | null = null;
        let guardWall: BoneWall | null = null;
        let guardReach = Infinity;
        for (const w of this.state.winions) {
          if (!w.active || w.ownerTeam !== enemyTeam) continue;
          if (Math.abs(w.x - laneX) > laneHalf + w.radius) continue;
          const wr = clamp(((w.z - dir * w.radius) - startZ) * dir / span, 0, 1);
          if (wr < guardReach) {
            guardReach = wr;
            guardWinion = w;
            guardWall = null;
          }
        }
        for (const bw of this.state.boneWalls) {
          if (!bw.active || bw.ownerTeam !== enemyTeam || bw.id === wallPassedId) continue;
          if (Math.abs(bw.x - laneX) > laneHalf + bw.halfWidth) continue;
          const br = clamp(((bw.z - dir * bw.halfDepth) - startZ) * dir / span, 0, 1);
          if (br < guardReach) {
            guardReach = br;
            guardWall = bw;
            guardWinion = null;
          }
        }
        if ((!guardWinion && !guardWall) || reach < guardReach) break;
        if (guardWall) {
          entity.data.wallPassedId = guardWall.id;
          this.hitBoneWall(guardWall, 1);
          entity.data.winionsKilled = Number(entity.data.winionsKilled ?? 0) + 1;
          if (guardWall.active && TENTACLE_BLOCKED_STUN_ENABLED) {
            this.stun(owner, TENTACLE_BLOCKED_STUN_SEC, owner.x, owner.z);
          }
          // Blocked: halts at the wall face, is knocked back and sweeps from there (Step 5d)
          stopReach = guardReach;
          markExtendingHaltAtReach(entity, guardReach, reach, laneX, startZ + dir * span * guardReach);
          break;
        }
        if (guardWinion) {
          this.killWinion(guardWinion);
          const killed = Number(entity.data.winionsKilled ?? 0) + 1;
          entity.data.winionsKilled = killed;
          if (killed >= TENTACLE_WINION_ABSORB) {
            // Blocked: halts at this Winion, is knocked back and sweeps from there (Step 5d)
            stopReach = guardReach;
            markExtendingHaltAtReach(entity, guardReach, reach, laneX, startZ + dir * span * guardReach);
            break;
          }
        }
      }

      const finalLaneX = Number(entity.data.laneX ?? entity.position.x);
      // A Boar on his Rage dash parries the whip: it halts on him, as on a Divine Aegis, and sweeps from
      // there (Step 5d)
      for (const boar of this.enemiesOf(entity.ownerTeam)) {
        if (!isBoarRageDashing(boar) || Math.abs(boar.x - finalLaneX) > laneHalf + boar.radius) continue;
        const contactReach = clamp(((boar.z - dir * boar.radius) - startZ) * dir / span, 0, 1);
        if (contactReach > stopReach) continue;
        const contactZ = startZ + dir * span * contactReach;
        stopReach = contactReach;
        markExtendingHaltAtReach(entity, contactReach, reach, finalLaneX, contactZ);
        if (TENTACLE_BLOCKED_STUN_ENABLED) this.stun(owner, TENTACLE_BLOCKED_STUN_SEC, owner.x, owner.z);
        this.noteRageParry(boar, finalLaneX, contactZ);
      }
      for (const skel of this.state.skeletons) {
        if (!skel.active || skel.ownerTeam !== enemyTeam) continue;
        if (Math.abs(skel.x - finalLaneX) > laneHalf + skel.radius) continue;
        const sr = clamp(((skel.z - dir * skel.radius) - startZ) * dir / span, 0, 1);
        if (sr <= stopReach) {
          this.killSkeleton(skel);
        }
      }
      return;
    }

    if (entity.state === 'sweeping') {
      const tipX = Number(entity.data.tipX ?? entity.position.x);
      const prevTipX = Number(entity.data.prevTipX ?? tipX);
      if (tipX === prevTipX) return;
      // Sweep vs Bone Wall: deals 1 hit per Bone Wall crossed (once per wall via hitTargetIds).
      // When the thrust was halted on a Bone Wall, the initial recoil sweeps right across that wall's
      // face (contactReach) so thrust (1 hit) + sweep (1 hit) break a 2-hit wall in one cast while
      // entity.hitbox itself stays knocked back short of any fighter behind the wall.
      let sweepWallHitbox = entity.hitbox;
      const contactReach = entity.data.contactReach;
      if (
        typeof contactReach === 'number' &&
        entity.hitbox.kind === 'arc' &&
        entity.elapsed - Number(entity.data.sweepStartAt ?? TENTACLE_WHIP_APEX_SEC) <= TENTACLE_BLOCK_RECOIL_SEC + 1e-6
      ) {
        const recoilEndZ = startZ + (endZ - startZ) * contactReach;
        sweepWallHitbox = { ...entity.hitbox, endZ: recoilEndZ };
      }
      for (const bw of this.state.boneWalls) {
        if (!bw.active || bw.ownerTeam !== enemyTeam) continue;
        const key = `wall:${bw.id}`;
        if (entity.hitTargetIds.has(key)) continue;
        if (
          hitboxHitsRect(
            entity.position.x,
            entity.position.z,
            entity.angle,
            sweepWallHitbox,
            bw.x,
            bw.z,
            bw.halfWidth,
            bw.halfDepth,
          )
        ) {
          entity.hitTargetIds.add(key);
          this.hitBoneWall(bw, 1);
        }
      }
      for (const skel of this.state.skeletons) {
        if (!skel.active || skel.ownerTeam !== enemyTeam) continue;
        if (
          hitboxHitsCircle(
            entity.position.x,
            entity.position.z,
            entity.angle,
            entity.hitbox,
            skel.x,
            skel.z,
            skel.radius,
          )
        ) {
          this.killSkeleton(skel);
        }
      }
    }
  }

  /** Entrypoint forwarding to `landTentacle` so `scripts/skill-sim.ts` attributes damage to slot E. */
  public landTentacleForEntity(
    owner: FighterState,
    target: FighterState,
    entity: SkillEntity,
    sweep: boolean,
  ): void {
    this.landTentacle(owner, target, entity, sweep);
  }

  /**
   * Tentacle Slap contact resolution (hooked by `scripts/skill-sim.ts` via `GameSimulation.prototype.landTentacle`).
   */
  private landTentacle(
    hen: FighterState,
    target: FighterState,
    entity: SkillEntity,
    sweep: boolean,
  ): void {
    // A Boar on his Rage dash bats the sweep aside as he runs into it (the thrust halts on him: Step 5b)
    if (sweep && isBoarRageDashing(target)) {
      entity.data.sweepHit = true;
      this.noteRageParry(target, target.x, target.z);
      return;
    }
    if (this.isInvulnerable(target)) {
      if (sweep) entity.data.sweepHit = true;
      const leapBit = 1 << target.id;
      const leapedMask = Number(entity.data.leapedMask ?? 0);
      if ((leapedMask & leapBit) === 0) {
        entity.data.leapedMask = leapedMask | leapBit;
        target.dodgesCount += 1;
        this.healCatLeapDodge(target, `attack:tentacle:${entity.id}`);
        this.emit({ type: 'dodge', team: target.team, warriorId: target.warriorId, x: target.x, z: target.z });
      }
      return;
    }
    // An armed Quick Step blinks him out of the slap (it counts and announces its own dodge)
    if (this.quickStepsAway(target)) {
      if (sweep) entity.data.sweepHit = true;
      return;
    }
    if (sweep) entity.data.sweepHit = true;
    else entity.data.whipHit = true;

    const base = sweep ? TENTACLE_SWEEP_DAMAGE : TENTACLE_SLAP_DAMAGE;
    const damage =
      !sweep && Number(entity.data.winionsKilled ?? 0) > 0
        ? computeReducedEntityDamage(entity, base, TENTACLE_WINION_DAMAGE_MULT, 'winion')
        : base;
    this.emit({ type: 'tentacle_slap', team: hen.team, x: target.x, z: target.z, hit: true, damage });
    this.dealDamage(hen, target, damage, 'standard', target.x, target.z, true, false, entity.data.windInterceptedBy === target.id);
  }

  /**
   * Flick: send a projectile back to sender on a straight, angled line toward the enemy who threw
   * it (where they stand right now; clamped off Hentopius's facing, `computeFlickReflection`),
   * `TENTACLE_DEFLECT_SPEED_MULT` faster and `FLICK_SIZE_MULT` larger. No homing and no side-wall
   * ricochets. Requiem's boost leaves it at once (clearRequiemBoost), so it goes back as fast as it would
   * have unboosted, and is boosted there and then only if it now flies for a side with Requiem ON (2v2: an
   * enemy shot Skelly Belly's teammate Flicks onto his side). A Hellfire column burns him for the touch, then
   * flies home as live as a parried one, burning whoever threw it. Hooked by `scripts/skill-sim.ts`.
   */
  private flickProjectile(proj: Projectile, hen: FighterState, entity?: SkillEntity): void {
    this.touchHellfire(hen, proj);
    const activeFlick = entity ?? this.skillEntities.findActiveByOwnerAndTag(hen.id, 'reflector');
    this.clearRequiemBoost(proj);
    proj.radius *= FLICK_SIZE_MULT;
    if (proj.halfWidth !== undefined) proj.halfWidth *= FLICK_SIZE_MULT;
    const speed = Math.hypot(proj.vx, proj.vz) * TENTACLE_DEFLECT_SPEED_MULT;
    let dirX = 0;
    let dirZ = hen.facingZ >= 0 ? 1 : -1;
    let reflection: ReturnType<typeof computeFlickReflection> | null = null;
    if (activeFlick) {
      // Back to sender: an angled straight line toward whoever threw it
      const sender = this.state.fighters[ownerSlotOf(proj)];
      reflection = computeFlickReflection(activeFlick, proj.x, proj.z, sender);
      dirX = reflection.dirX;
      dirZ = reflection.dirZ;
    }
    this.setProjectileOwner(proj, hen);
    proj.skillSlot = 'w';
    proj.vx = dirX * speed;
    proj.vz = dirZ * speed;
    if (proj.isBurntShrapnel) {
      proj.shrapnelRemainingRange = SUN_BURNT_SHRAPNEL_RANGE;
      proj.shrapnelImmuneSlot = undefined;
    }
    proj.spreadLane = undefined;
    proj.spreadDriftVx = undefined;
    proj.dodgedBy = undefined;
    proj.homingPhase = undefined;
    proj.homingTimer = undefined;
    proj.rageMud = undefined;
    proj.curveRate = undefined;
    proj.curveRemaining = undefined;
    proj.curveTargetX = undefined;
    // Flicked: no ricochets, it travels cleanly along its new line
    proj.flickBounces = 0;
    proj.noWallBounce = true;
    proj.flickedAt = proj.age;
    proj.reflectedBy = 'flick';
    if (proj.tickTimer !== undefined) proj.tickTimer = 0;
    if (proj.wallTickTimer !== undefined) proj.wallTickTimer = 0;
    if (proj.isSword) {
      // A fresh throw, back the other way: its plant and its full first hit are ahead of it again
      proj.remainingPlants = 1;
      proj.damage = GK_SWORD_HIT_DAMAGE;
      proj.stuckWallId = undefined;
      proj.boneWallPassedId = undefined;
    }
    // Flicked for a side whose Requiem is ON (2v2: an enemy shot Skelly Belly's teammate Flicks): his side's
    // shot in flight now, boosted there and then, its return line untouched
    this.applyRequiemShotBoost(proj, 0);
    if (activeFlick && reflection) {
      recordFlickContact(activeFlick, this, reflection.contactX, reflection.contactZ, reflection.segment, 'projectile');
    }
  }

  /** Ablation (hentopius_flick_reflect): Flick meets `proj` as ever, but sends nothing back (the caller takes it off the court) */
  private flickOnlyBlocks(proj: Projectile, hen: FighterState, flick: SkillEntity): void {
    this.touchHellfire(hen, proj);
    const hit = computeFlickReflection(flick, proj.x, proj.z, this.state.fighters[ownerSlotOf(proj)]);
    recordFlickContact(flick, this, hit.contactX, hit.contactZ, hit.segment, 'projectile');
  }

  /** Flick only the nearest enemy skeleton within the entity's configured reach (routed via `resolveClosestEnemy`). */
  public flickClosestSkeletonForEntity(entity: SkillEntity, reachRadius: number): void {
    const inReach: Skeleton[] = [];
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam === entity.ownerTeam) continue;
      const distance = Math.hypot(skel.x - entity.position.x, skel.z - entity.position.z);
      if (distance <= reachRadius + skel.radius) inReach.push(skel);
    }
    const closestSkeleton = resolveClosestEnemy(entity, inReach);
    if (!closestSkeleton) return;
    const hit = computeFlickReflection(entity, closestSkeleton.x, closestSkeleton.z);
    entity.hitTargetIds.add(`skel:${closestSkeleton.id}`);
    recordFlickContact(entity, this, hit.contactX, hit.contactZ, hit.segment, 'projectile');
    this.ascendSkeleton(closestSkeleton);
  }

  /**
   * Step 5b: a live Flick C-curve sends every enemy skeleton it touches to heaven (each once per
   * Flick, guarded by its `hitTargetIds`), resolved at the C's own world transform.
   */
  private resolveFlickSkeletonsBridge(entity: SkillEntity): void {
    if (!isFlickWindowLive(entity)) return;
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam === entity.ownerTeam) continue;
      const key = `skel:${skel.id}`;
      if (entity.hitTargetIds.has(key)) continue;
      if (!hitboxHitsCircle(entity.position.x, entity.position.z, entity.angle, entity.hitbox, skel.x, skel.z, skel.radius)) {
        continue;
      }
      if (!this.hitGuard.tryAcquire(this.state.tick, `se:${entity.id}`, key, 'reflect')) continue;
      entity.hitTargetIds.add(key);
      const hit = computeFlickReflection(entity, skel.x, skel.z);
      recordFlickContact(entity, this, hit.contactX, hit.contactZ, hit.segment, 'projectile');
      this.ascendSkeleton(skel);
    }
  }

  /**
   * Step 5b: a raised Divine Aegis sends every enemy skeleton touching its shield zone to heaven, as
   * one reaching God's Knight while it is up: no skull, no damage to anyone, and its latch slot (on
   * him or on a guard) freed. The shield swings at it; it costs the shield no blocked hit.
   */
  private resolveAegisSkeletonsBridge(entity: SkillEntity): void {
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam === entity.ownerTeam) continue;
      if (!hitboxHitsCircle(entity.position.x, entity.position.z, entity.angle, entity.hitbox, skel.x, skel.z, skel.radius)) {
        continue;
      }
      recordDivineAegisBlock(entity, this, true, false);
      swingDivineAegisEntity(entity, skel.x - entity.position.x, skel.z - entity.position.z);
      this.emit({ type: 'shield_deflect', team: entity.ownerTeam, x: skel.x, z: skel.z });
      this.ascendSkeleton(skel);
    }
  }

  /**
   * Divine Aegis parry: launch the projectile (including Hellfire columns) diagonally across the court,
   * away from the side the blocker stands on, ricocheting off the side walls up to FLICK_MAX_BOUNCES
   * times (hooked by `scripts/skill-sim.ts`). A Skeleton Ball too: sent back intact as his ball (no
   * burst), ricocheting like any other, its Skeleton still Skelly Belly's wherever it then breaks.
   * Requiem's boost leaves it at once (clearRequiemBoost), so it goes back as fast as it would have
   * unboosted, and is boosted there and then only if it now flies for a side with Requiem in effect
   * (2v2: an enemy shot Skelly Belly's teammate God's Knight parries onto his side, paying out once
   * where it ends: endRequiemShot, preserving `requiemSpawnUsed`).
   */
  private aegisParryProjectile(proj: Projectile, gk: FighterState, blockerX: number = gk.x): void {
    this.parryProjectile(proj, gk, blockerX, AEGIS_PARRY);
  }

  /**
   * Boar's Rage dash parry: the same return as a Divine Aegis's (parryProjectile), on Boar's own numbers
   * (BOAR_RAGE_DEFLECT_SPEED_MULT, BOAR_RAGE_PARRY_*), with no limit on how many he sends back
   * (hooked by `scripts/skill-sim.ts`)
   */
  private rageParryProjectile(proj: Projectile, boar: FighterState): void {
    this.parryProjectile(proj, boar, boar.x, BOAR_RAGE_PARRY);
  }

  /** Impact freeze and event of one attack a Boar's Rage dash parried at (x, z) */
  private noteRageParry(boar: FighterState, x: number, z: number, kind?: 'sunray'): void {
    // (a Sunray knocked aside freezes nothing, as on a Divine Aegis)
    if (kind === undefined) this.addHitstop(HITSTOP_HIT_SEC);
    this.emit({ type: 'shield_deflect', team: boar.team, x, z, by: 'boar_rage', ...(kind ? { kind } : {}) });
  }

  /** Sends a shot back for `by`'s side as aegisParryProjectile describes, from `blockerX`, on `parry`'s numbers */
  private parryProjectile(proj: Projectile, by: FighterState, blockerX: number, parry: ParryTuning): void {
    this.touchHellfire(by, proj);
    this.clearRequiemBoost(proj);
    const speed = Math.hypot(proj.vx, proj.vz) * parry.speedMult;
    const edgeness = Math.min(1, Math.abs(blockerX) / this.court.playerMaxX);
    const offset = clamp(proj.x - blockerX, -1, 1);
    const angle = ((parry.baseDeg + parry.edgeDeg * edgeness + Math.abs(offset) * parry.offsetDeg) * Math.PI) / 180;
    const side = blockerX > 0.6 ? -1 : blockerX < -0.6 ? 1 : offset >= 0 ? -1 : 1;
    const towardFoe = by.team === 0 ? -1 : 1;
    this.setProjectileOwner(proj, by);
    proj.skillSlot = parry === BOAR_RAGE_PARRY ? 'e' : 'w';
    proj.vz = towardFoe * speed * Math.cos(angle);
    proj.vx = side * speed * Math.sin(angle);
    if (proj.isBurntShrapnel) {
      proj.shrapnelRemainingRange = SUN_BURNT_SHRAPNEL_RANGE;
      proj.shrapnelImmuneSlot = undefined;
    }
    proj.spreadLane = undefined;
    proj.spreadDriftVx = undefined;
    proj.dodgedBy = undefined;
    proj.homingPhase = undefined;
    proj.homingTimer = undefined;
    proj.rageMud = undefined;
    proj.curveRate = undefined;
    proj.curveRemaining = undefined;
    proj.curveTargetX = undefined;
    proj.boneWallPassedId = undefined;
    proj.flickBounces = parry.wallBounces;
    proj.flickedAt = proj.age;
    proj.reflectedBy = parry === AEGIS_PARRY ? 'aegis' : undefined;
    if (proj.tickTimer !== undefined) proj.tickTimer = 0;
    if (proj.wallTickTimer !== undefined) proj.wallTickTimer = 0;
    if (proj.isSword) {
      // (a fresh throw, back the other way, as in flickProjectile)
      proj.remainingPlants = 1;
      proj.damage = GK_SWORD_HIT_DAMAGE;
      proj.stuckWallId = undefined;
    }
    // Parried for a side whose Requiem is in effect (2v2: an enemy shot Skelly Belly's teammate parries):
    // his side's shot in flight now, boosted there and then, its line and ricochets untouched
    this.applyRequiemShotBoost(proj, 0);
  }

  /**
   * Demzo Hellfire: makes a just-spawned column fan out from the cast spot. It is fully
   * spread once its front edge reaches a fighter standing on the far baseline.
   */
  public startHellfireSpread(proj: Projectile, lane: number, centerX: number): void {
    const dir = proj.vz < 0 ? -1 : 1;
    const bounds = getCourtBounds(this.state);
    const farBaseline = dir < 0 ? bounds.p2BaselineZ : bounds.p1BaselineZ;
    proj.spreadLane = lane;
    proj.spreadCenterX = centerX;
    proj.spreadFromZ = proj.z;
    proj.spreadToZ = farBaseline - dir * (proj.radius + FIGHTER_RADIUS);
    proj.spreadDriftVx = undefined;
    this.updateHellfireSpread(proj, 0);
  }

  /**
   * A fanning Hellfire column after it moved `moveDt` this step. Its shape follows its travel
   * progress t = (distance crept down the court) / (its whole spread span), clamped to 0..1, never
   * the time it has flown: lane spacing and width run from HELLFIRE_START_* (t = 0) to HELLFIRE_END_*
   * (t = 1) and hold there, never past. Width scales by Demzo's Soul Siphon cast-time `attackScale`
   * (`1 + 0.03 * souls`) and by guard/Solar Wind shrink (`sizeMult`), clamped inside `getCourtBounds(state)`.
   */
  private updateHellfireSpread(proj: Projectile, moveDt: number): void {
    const lane = proj.spreadLane ?? 0;
    const from = proj.spreadFromZ ?? proj.z;
    const span = (proj.spreadToZ ?? proj.z) - from;
    const t = Math.abs(span) < 1e-6 ? 1 : clamp((proj.z - from) / span, 0, 1);
    const drift = proj.spreadDriftVx ?? 0;
    const center = (proj.spreadCenterX ?? proj.x) + drift * moveDt;
    proj.spreadCenterX = center;
    const scale = proj.attackScale ?? 1;
    const bounds = getCourtBounds(this.state);
    const maxHalfWidth = Math.min(HELLFIRE_END_HALF_WIDTH * scale, bounds.halfWidth - 0.05);
    const rawHalfWidth =
      (HELLFIRE_START_HALF_WIDTH + (HELLFIRE_END_HALF_WIDTH - HELLFIRE_START_HALF_WIDTH) * t) *
      scale *
      (proj.sizeMult ?? 1);
    proj.halfWidth = Math.min(maxHalfWidth, rawHalfWidth);
    const rawX = center + lane * (HELLFIRE_START_SPACING + (HELLFIRE_END_SPACING - HELLFIRE_START_SPACING) * t);
    // Keep normal fanning columns strictly inside active court bounds (even at max Soul Siphon stacks
    // on 0.7x Deathmatch), while still letting Solar Wind (`spreadDriftVx !== 0`) blow a column out a side wall.
    proj.x = drift === 0 ? clamp(rawX, bounds.minX + proj.halfWidth, bounds.maxX - proj.halfWidth) : rawX;
    proj.vx =
      drift +
      (t < 1 && Math.abs(span) > 1e-6
        ? (lane * (HELLFIRE_END_SPACING - HELLFIRE_START_SPACING) * Math.abs(proj.vz)) / Math.abs(span)
        : 0);
  }

  /** Returns the first beam contact distance with the segmented Bone Wall, or null if missed. */
  private sunrayBoneWallDistance(beam: SunrayBeam, wall: BoneWall): number | null {
    const owner = this.state.fighters[ownerSlotOf(wall)];
    const xs = [-1.0, -0.5, 0, 0.5, 1.0];
    let firstContact = Infinity;
    for (const x of xs) {
      const normalized = Math.abs(x);
      const segmentX = wall.x + x * (wall.halfWidth / 1.25);
      const segmentZ = wall.z + owner.facingZ * (0.22 - normalized * 0.16);
      const halfX = 0.18 * (wall.halfWidth / 1.25) + SUNRAY_HALF_WIDTH;
      const halfZ = wall.halfDepth + SUNRAY_HALF_WIDTH;
      let near = 0;
      let far = beam.length;
      for (const [origin, direction, center, halfSize] of [
        [beam.startX, beam.dirX, segmentX, halfX],
        [beam.startZ, beam.dirZ, segmentZ, halfZ],
      ]) {
        if (Math.abs(direction) <= 1e-8) {
          if (origin < center - halfSize || origin > center + halfSize) {
            near = Infinity;
            break;
          }
          continue;
        }
        const first = (center - halfSize - origin) / direction;
        const second = (center + halfSize - origin) / direction;
        near = Math.max(near, Math.min(first, second));
        far = Math.min(far, Math.max(first, second));
      }
      if (near <= far && near <= beam.length) firstContact = Math.min(firstContact, near);
    }
    return Number.isFinite(firstContact) ? firstContact : null;
  }

  /**
   * Winions and Bone Walls stop the beam and are hit on each normal Sunray tick. Active `reflector`
   * (Flick) and `blocker` (Divine Aegis) SkillEntities, and a Boar on his Rage dash, deflect it when no
   * earlier guard is in the beam.
   */
  private checkSunrayBlockers(sun: FighterState): void {
    const foe = this.getOpponent(sun);
    if (sun.sunraySlideTimer > 0) return;
    const wasBlockedByAegis = sun.sunrayAegisDistance != null;
    sun.sunrayAegisDistance = undefined;
    let guardWinion: Winion | null = null;
    let guardWall: BoneWall | null = null;
    let guardDist = Infinity;
    const beam = sunrayLaneBeam(sun, sun.sunrayX, this.court);
    const distanceAlongBeam = (x: number, z: number): number =>
      (x - beam.startX) * beam.dirX + (z - beam.startZ) * beam.dirZ;
    {
      for (const w of this.state.winions) {
        if (!w.active || w.ownerTeam !== foe.team) continue;
        if (!sunrayHitsBody(beam, w.x, w.z, w.radius)) continue;
        const distance = Math.max(0, distanceAlongBeam(w.x, w.z) - w.radius - SUNRAY_HALF_WIDTH);
        if (distance < guardDist) {
          guardDist = distance;
          guardWinion = w;
          guardWall = null;
        }
      }
      for (const bw of this.state.boneWalls) {
        if (!bw.active || bw.ownerTeam !== foe.team) continue;
        const distance = this.sunrayBoneWallDistance(beam, bw);
        if (distance === null) continue;
        if (distance < guardDist) {
          guardDist = distance;
          guardWall = bw;
          guardWinion = null;
        }
      }
    }
    if (guardWall) {
      sun.sunrayWallId = guardWall.id;
      sun.sunrayWallDistance = Math.max(0, guardDist - 0.02);
      sun.sunrayWinionId = 0;
      sun.sunrayWinionDistance = 0;
      return;
    }
    if (guardWinion) {
      sun.sunrayWallId = 0;
      sun.sunrayWallDistance = 0;
      sun.sunrayWinionId = guardWinion.id;
      sun.sunrayWinionDistance = Math.max(0, guardDist - 0.02);
      return;
    }
    sun.sunrayWallId = 0;
    sun.sunrayWallDistance = 0;
    sun.sunrayWinionId = 0;
    sun.sunrayWinionDistance = 0;

    // Every enemy's own Flick / Aegis (the one enemy's in a 1v1): the first the beam reaches deflects it
    let reflector: SkillEntity | undefined;
    let blocker: SkillEntity | undefined;
    let dashingBoar: FighterState | undefined;
    let zone: ReturnType<typeof skillEntityBoundingCircle> | null = null;
    let zoneAlong = Infinity;
    for (const enemy of this.enemiesOf(sun.team)) {
      const enemyReflector = this.skillEntities.findActiveByOwnerAndTag(enemy.id, 'reflector');
      const enemyBlocker = this.skillEntities.findActiveByOwnerAndTag(enemy.id, 'blocker');
      const defEntity = enemyReflector ?? enemyBlocker;
      if (!defEntity && !isBoarRageDashing(enemy)) continue;
      // Resolved at the defense zone's own world transform (bounding circle of its hitbox); a Boar's Rage
      // dash parries with his whole body
      const defZone = defEntity
        ? skillEntityBoundingCircle(defEntity)
        : { x: enemy.x, z: enemy.z, radius: enemy.radius };
      // A steep diagonal can graze GK behind the offset shield. Match the body protection in sunrayTickFighter.
      if (!sunrayHitsBody(beam, defZone.x, defZone.z, defZone.radius) &&
          !(enemyBlocker && sunrayHitsBody(beam, enemy.x, enemy.z, enemy.radius))) continue;
      const along = distanceAlongBeam(defZone.x, defZone.z);
      if (zone && along >= zoneAlong) continue;
      zone = defZone;
      zoneAlong = along;
      reflector = enemyReflector;
      blocker = enemyBlocker;
      dashingBoar = defEntity ? undefined : enemy;
    }
    if (!zone) return;
    if (blocker) {
      // Stop and cut the Sunray right at the shield face (like a Bone Wall), with no lateral knock-off
      // or push lock. Blocking Sunray opens the parry window without consuming parryHits.
      sun.sunrayAegisDistance = Math.max(0, zoneAlong - zone.radius);
      recordDivineAegisBlock(blocker, this, false, false);
      if (!wasBlockedByAegis) {
        swingDivineAegisEntity(blocker, sun.x - blocker.position.x, sun.z - blocker.position.z);
        this.emit({ type: 'shield_deflect', team: blocker.ownerTeam, x: blocker.position.x, z: blocker.position.z, kind: 'sunray' });
      }
    } else if (reflector) {
      this.knockSunrayOff(sun, zone.x, zone.z, zone.radius);
      const hit = computeFlickReflection(reflector, sun.sunrayX, zone.z);
      recordFlickContact(reflector, this, hit.contactX, hit.contactZ, hit.segment, 'sunray');
    } else if (dashingBoar) {
      this.knockSunrayOff(sun, zone.x, zone.z, zone.radius);
      this.noteRageParry(dashingBoar, dashingBoar.x, dashingBoar.z, 'sunray');
    }
  }

  private knockSunrayOff(sun: FighterState, bx: number, bz: number, radius: number): void {
    sun.sunrayWallId = 0;
    sun.sunrayWallDistance = 0;
    sun.sunrayWinionId = 0;
    sun.sunrayWinionDistance = 0;
    const clearsAt = (laneX: number): boolean =>
      !sunrayHitsBody(sunrayLaneBeam(sun, laneX, this.court), bx, bz, radius, SUNRAY_BLOCK_CLEARANCE);
    const offset = sun.sunrayX - bx;
    const lean = Math.abs(offset) > 0.05 ? Math.sign(offset) : bx >= 0 ? -1 : 1;
    let target: number | null = null;
    for (const side of [lean, -lean]) {
      for (let d = 0.2; d <= this.court.playerMaxX - this.court.playerMinX; d += 0.05) {
        const x = bx + side * d;
        if (x < this.court.playerMinX || x > this.court.playerMaxX) break;
        if (clearsAt(x)) {
          target = x;
          break;
        }
      }
      if (target !== null) break;
    }
    sun.sunraySlideFromX = sun.sunrayX;
    sun.sunraySlideToX = target ?? (bx >= 0 ? this.court.playerMinX : this.court.playerMaxX);
    sun.sunraySlideTimer = SUNRAY_BLOCK_SLIDE_SEC;
    sun.sunrayPushTimer = SUNRAY_PUSH_LOCK_SEC;
  }

  private endSolarWind(sun: FighterState): void {
    sun.sunWindArmed = false;
    sun.sunWindTimer = 0;
    sun.wCdMult = 1;
    sun.wCooldown = SOLAR_WIND_COOLDOWN_SEC;
  }

  /**
   * Legacy bridge: Sun's Solar Wind on an extending Tentacle Slap SkillEntity.
   * Returns true if the entity shrank past the burn threshold and expired.
   */
  public applySolarWindToTentacleEntity(entity: SkillEntity, dt: number): boolean {
    // Every enemy Sun's armed field (the one in a 1v1): the first that holds the tip blows on it
    for (const sun of this.enemiesOf(entity.ownerTeam)) {
      if (!sun.sunWindArmed || sun.hp <= 0) continue;
      const dir = entity.facing.z >= 0 ? 1 : -1;
      const startZ = entity.position.z;
      const endZ = tentacleWhipEndZ(Number(entity.data.targetZ ?? 0), dir);
      const reach = tentacleWhipReach(Math.min(entity.elapsed, TENTACLE_WHIP_APEX_SEC), entity.duration);
      const windSkew = Number(entity.data.windSkew ?? 0);
      const tipX = entity.position.x + windSkew;
      const tipZ = startZ + (endZ - startZ) * reach;
      const dx = tipX - sun.x;
      const dz = tipZ - sun.z;
      if (dx * dx + dz * dz > SOLAR_WIND_RADIUS * SOLAR_WIND_RADIUS) continue;
      return this.blowTentacleInWind(entity, sun, dx, windSkew, dt);
    }
    return false;
  }

  private blowTentacleInWind(entity: SkillEntity, sun: FighterState, dx: number, windSkew: number, dt: number): boolean {
    if (sun.sunWindTimer <= 0) {
      sun.sunWindTimer = SOLAR_WIND_DURATION_SEC;
      this.emit({ type: 'solar_wind', team: sun.team, x: sun.x, z: sun.z });
    }
    if (sun.sunrayTimer <= 0 && entity.data.windInterceptedBy !== sun.id) {
      entity.data.windInterceptedBy = sun.id;
      this.tryTriggerSunCounterOrb(sun, this.getFighterById(entity.ownerId));
    }
    let windSide = Number(entity.data.windSide ?? 0);
    if (windSide === 0) {
      windSide = Math.abs(dx) > 0.05 ? (dx > 0 ? 1 : -1) : sun.x >= 0 ? -1 : 1;
      entity.data.windSide = windSide;
    }
    entity.data.windSkew = windSkew + windSide * SOLAR_WIND_SLAP_SKEW_SPEED * dt;
    return this.shrinkTentacleEntityInWind(entity, dt);
  }

  private shrinkTentacleEntityInWind(entity: SkillEntity, dt: number): boolean {
    if (isSizeReductionImmune(entity)) return false;
    let shrinkTimer = Number(entity.data.windShrinkTimer ?? 0) + dt;
    let sizeMult = Number(entity.data.sizeMult ?? 1);
    while (shrinkTimer >= SOLAR_WIND_SHRINK_SEC - 1e-6) {
      shrinkTimer -= SOLAR_WIND_SHRINK_SEC;
      sizeMult *= SOLAR_WIND_SHRINK_MULT;
      const size = TENTACLE_SWEEP_HALF_WIDTH * sizeMult;
      if (size < SOLAR_WIND_BURN_SIZE) {
        entity.data.windShrinkTimer = shrinkTimer;
        entity.data.sizeMult = sizeMult;
        entity.data.whipHit = true;
        entity.data.sweepHit = true;
        entity.data.thrustResolved = true;
        const owner = this.getFighterById(entity.ownerId);
        owner.throwAnimTimer = 0;
        const dir = entity.facing.z >= 0 ? 1 : -1;
        this.emit({
          type: 'wind_burn',
          team: entity.ownerTeam,
          x: Number(entity.data.tipX ?? entity.position.x),
          z: tentacleWhipEndZ(Number(entity.data.targetZ ?? 0), dir),
          size,
          kind: 'tentacle',
        });
        this.skillEntities.expireEntity(entity.id, this);
        return true;
      }
    }
    entity.data.windShrinkTimer = shrinkTimer;
    entity.data.sizeMult = sizeMult;
    return false;
  }

  /**
   * A projectile inside the blowing Solar Wind shrinks one step (hitbox + model) every
   * SOLAR_WIND_SHRINK_SEC, unless exempt via `isSizeReductionImmune`. Once its smallest
   * half-size is under the burn threshold it burns up. Returns true when it burned.
   */
  private shrinkProjectileInWind(proj: Projectile, dt: number): boolean {
    if (isSizeReductionImmune(proj)) return false;
    proj.windShrinkTimer = (proj.windShrinkTimer ?? 0) + dt;
    while (proj.windShrinkTimer >= SOLAR_WIND_SHRINK_SEC - 1e-6) {
      proj.windShrinkTimer -= SOLAR_WIND_SHRINK_SEC;
      if (!this.hitGuard.tryAcquire(this.state.tick, proj.id, 0, 'shrink')) break;
      if (!applyProjectileSizeReduction(proj, SOLAR_WIND_SHRINK_MULT)) return false;
      const size = Math.min(proj.radius, proj.halfWidth ?? proj.radius);
      if (size < SOLAR_WIND_BURN_SIZE) {
        this.emit({ type: 'wind_burn', team: proj.ownerTeam, x: proj.x, z: proj.z, size: proj.radius, kind: 'projectile' });
        return true;
      }
    }
    return false;
  }

  /** Legacy bridge: Sun's Solar Wind slowing and skewing a sweeping Tentacle Slap SkillEntity. */
  public solarWindSweepStepForEntity(
    entity: SkillEntity,
    tipX: number,
    step: number,
    dt: number,
  ): number {
    if (step === 0) return step;
    let sun: FighterState | null = null;
    let dx = 0;
    const dir = entity.facing.z >= 0 ? 1 : -1;
    for (const candidate of this.enemiesOf(entity.ownerTeam)) {
      if (!candidate.sunWindArmed || candidate.hp <= 0) continue;
      const cdx = tipX - candidate.x;
      const cdz = tentacleWhipEndZ(Number(entity.data.targetZ ?? 0), dir) - candidate.z;
      if (cdx * cdx + cdz * cdz > SOLAR_WIND_RADIUS * SOLAR_WIND_RADIUS) continue;
      sun = candidate;
      dx = cdx;
      break;
    }
    if (!sun) return step;
    if (sun.sunWindTimer <= 0) {
      sun.sunWindTimer = SOLAR_WIND_DURATION_SEC;
      this.emit({ type: 'solar_wind', team: sun.team, x: sun.x, z: sun.z });
    }
    if (sun.sunrayTimer <= 0 && entity.data.windInterceptedBy !== sun.id) {
      entity.data.windInterceptedBy = sun.id;
      this.tryTriggerSunCounterOrb(sun, this.getFighterById(entity.ownerId));
    }
    const away = Math.abs(dx) > 0.05 ? (dx > 0 ? 1 : -1) : -Math.sign(step);
    if (this.shrinkTentacleEntityInWind(entity, dt)) return 0;
    return step * SOLAR_WIND_SPEED_MULT + away * SOLAR_WIND_SLAP_SKEW_SPEED * dt;
  }

  /**
   * A ball leaves the Solar Wind (or the wind ends): it picks its full speed back up on its new line.
   * A fanning Hellfire column's line is its own flight under the fan (spreadDriftVx, vz): the fan's
   * spreading rate follows its speed back up by itself (updateHellfireSpread).
   */
  private releaseFromWind(proj: Projectile): void {
    const base = proj.windBaseSpeed;
    if (base === undefined) return;
    proj.windBaseSpeed = undefined;
    proj.windSide = undefined;
    const fanning = proj.spreadLane !== undefined;
    const lateral = fanning ? (proj.spreadDriftVx ?? 0) : proj.vx;
    const speed = Math.hypot(lateral, proj.vz);
    if (speed > 1e-6) {
      if (fanning) proj.spreadDriftVx = lateral * (base / speed);
      else proj.vx *= base / speed;
      proj.vz *= base / speed;
    }
  }

  /**
   * Sun's Solar Wind on an enemy ball, before it moves this tick. Armed, the first incoming
   * ball to enter the field sets it off; while it blows, every incoming ball inside it flies
   * 85% slower and curves outward toward the sideline (away from Sun's line). Hellfire
   * columns are caught too: each one's own line is slowed and bent the same way while its fan
   * spreads on around it, slowed with it (its spread follows the distance it creeps, never time:
   * updateHellfireSpread), so it still widens to its full shape if it gets through;
   * planted swords are not flying and stay put. Everything inside also shrinks, and burns up
   * past the burn threshold: returns true then (the caller drops it; a Skeleton Ball's Skeleton
   * pops out there, and a Requiem-boosted shot's Skeleton too).
   */
  private applySolarWind(proj: Projectile, dt: number): boolean {
    if (proj.isBurntShrapnel) {
      // Shrapnel chunks never trigger armed Solar Wind, never trigger counter-orbs, and never
      // spawn Solar Wind burnt orbs; if an enemy Solar Wind is already blowing, crumble harmlessly.
      const windSun =
        this.state.fighters.length > 2
          ? this.solarWindSunFor(proj)
          : this.state.fighters[proj.ownerTeam === 0 ? 1 : 0];
      if (windSun && windSun.sunWindArmed && windSun.sunWindTimer > 0 && windSun.hp > 0) {
        const dx = proj.x - windSun.x;
        const dz = proj.z - windSun.z;
        if (dx * dx + dz * dz <= SOLAR_WIND_RADIUS * SOLAR_WIND_RADIUS) return true;
      }
      return false;
    }
    const sun = this.state.fighters.length > 2 ? this.solarWindSunFor(proj) : this.state.fighters[proj.ownerTeam === 0 ? 1 : 0];
    if (!sun || !sun.sunWindArmed || sun.hp <= 0 || proj.isStuckSword) {
      this.releaseFromWind(proj);
      return false;
    }
    const dx = proj.x - sun.x;
    const dz = proj.z - sun.z;
    // A Hellfire column is a box: the field reaches it as soon as its nearest edge is inside
    const edgeDx = Math.max(0, Math.abs(dx) - (proj.halfWidth ?? 0));
    if (edgeDx * edgeDx + dz * dz > SOLAR_WIND_RADIUS * SOLAR_WIND_RADIUS) {
      this.releaseFromWind(proj);
      return false;
    }
    // A fanning Hellfire column: the wind takes its own line (spreadDriftVx), never its fan's spreading
    const fanning = proj.spreadLane !== undefined;
    if (proj.windBaseSpeed === undefined) {
      // Only a ball still flying at Sun is caught (one already past him flies on)
      if (dz * proj.vz >= 0) return false;
      if (sun.sunWindTimer <= 0) {
        sun.sunWindTimer = SOLAR_WIND_DURATION_SEC;
        this.emit({ type: 'solar_wind', team: sun.team, x: sun.x, z: sun.z });
      }
      if (sun.sunrayTimer <= 0 && proj.windInterceptedBy !== sun.id) {
        proj.windInterceptedBy = sun.id;
        this.tryTriggerSunCounterOrb(sun, this.state.fighters[ownerSlotOf(proj)]);
      }
      proj.windBaseSpeed = Math.hypot(fanning ? (proj.spreadDriftVx ?? 0) : proj.vx, proj.vz);
      // Out toward the sideline on the ball's side of Sun (dead-on: the roomier side)
      proj.windSide =
        Math.abs(dx) > 0.05 ? (dx > 0 ? 1 : -1) : Math.abs(proj.vx) > 0.05 ? (proj.vx > 0 ? 1 : -1) : sun.x >= 0 ? -1 : 1;
      // The wind takes over the ball's flight: a Homing Ball (or raging mud) stops chasing
      // (a Hellfire column keeps fanning out, slowed with it)
      proj.homingPhase = undefined;
      proj.homingTimer = undefined;
      proj.rageMud = undefined;
      proj.curveRate = undefined;
      proj.curveRemaining = undefined;
      proj.curveTargetX = undefined;
    }
    const side = proj.windSide ?? 1;
    const dirZ = proj.vz >= 0 ? 1 : -1;
    // Angle off straight-on, measured toward `side`; it only ever turns further out
    const angle = Math.atan2(side * (fanning ? (proj.spreadDriftVx ?? 0) : proj.vx), Math.abs(proj.vz));
    const maxTurn = (SOLAR_WIND_MAX_TURN_DEG * Math.PI) / 180;
    const turned = angle >= maxTurn ? angle : Math.min(maxTurn, angle + ((SOLAR_WIND_TURN_DEG_PER_SEC * Math.PI) / 180) * dt);
    const speed = proj.windBaseSpeed * SOLAR_WIND_SPEED_MULT;
    if (fanning) proj.spreadDriftVx = side * Math.sin(turned) * speed;
    else proj.vx = side * Math.sin(turned) * speed;
    proj.vz = dirZ * Math.cos(turned) * speed;
    const burned = this.shrinkProjectileInWind(proj, dt);
    if (burned) {
      this.grantSolarWindBurnOrb(sun);
    }
    return burned;
  }

  /**
   * 2v2: the enemy Sun whose Solar Wind acts on this shot: the one already blowing it off course, else
   * the first armed one whose field it is in (the wind is his alone: a shot flying strictly at his
   * teammate neither sets it off nor is caught by it)
   */
  private solarWindSunFor(proj: Projectile): FighterState | null {
    for (const sun of this.enemiesOf(proj.ownerTeam)) {
      if (!sun.sunWindArmed || sun.hp <= 0) continue;
      const dx = proj.x - sun.x;
      const dz = proj.z - sun.z;
      const edgeDx = Math.max(0, Math.abs(dx) - (proj.halfWidth ?? 0));
      if (edgeDx * edgeDx + dz * dz > SOLAR_WIND_RADIUS * SOLAR_WIND_RADIUS) continue;
      // team-aware: scoping (his wind leaves the shots at his teammate alone)
      if (proj.windBaseSpeed === undefined && shotStrictlyAtTeammate(proj, sun, this.state.fighters)) continue;
      return sun;
    }
    return null;
  }

  /** A flat beam tick, or a heal and Soul stack for Demzo. Keep hit counts for snapshots. */
  private sunrayTick(sun: FighterState): void {
    const gulper = this.sunrayGulpedBy(sun);
    if (gulper) {
      const target = gulper;
      const prevHp = target.hp;
      const heal = this.isSubSkillEnabled(target.id, 'demzo_siphon_heal') ? SIPHON_BEAM_HEAL : 0;
      target.hp = Math.min(target.maxHp, target.hp + heal);
      const hpGained = target.hp - prevHp;
      const prevStacks = target.siphonStacks;
      target.siphonStacks = Math.min(SIPHON_MAX_STACKS, target.siphonStacks + 1);
      const grew = target.siphonStacks > prevStacks;
      target.radius = FIGHTER_RADIUS * siphonScale(target.siphonStacks);
      this.syncGrabbedSunray(sun, target);
      this.emit({
        type: 'sunray_gulp_tick',
        team: target.team,
        x: target.x,
        z: target.z,
        hpGained,
        stacks: target.siphonStacks,
        grew,
      });
      return;
    }
    // Sliding off a blocker: no damage until it has cleared them
    if (sun.sunraySlideTimer > 0) return;
    const harms = this.isSubSkillEnabled(sun.id, 'sun_sunray_beam_dmg');
    if (sun.sunrayWinionId !== 0) {
      const winion = this.state.winions.find(
        (candidate) => candidate.id === sun.sunrayWinionId && candidate.active,
      );
      if (winion) {
        // A Winion takes the tick like any target (WINION_HP 1: its first, base tick kills it)
        const damage = harms ? sunrayTickDamage() : 0;
        winion.sunrayStacks += 1;
        winion.hp = Math.max(0, winion.hp - damage);
        if (winion.hp <= 0) this.killWinion(winion);
        return;
      }
      sun.sunrayWinionId = 0;
      sun.sunrayWinionDistance = 0;
    }
    if (sun.sunrayWallId !== 0) {
      const wall = this.state.boneWalls.find((candidate) => candidate.id === sun.sunrayWallId && candidate.active);
      if (wall) {
        wall.sunrayStacks += 1;
        this.hitBoneWall(wall, harms ? 1 : 0, false);
        if (!wall.active) {
          sun.sunrayWallId = 0;
          sun.sunrayWallDistance = 0;
        }
        return;
      }
      sun.sunrayWallId = 0;
      sun.sunrayWallDistance = 0;
    }
    if (this.state.fighters.length > 2) {
      // In 2v2 the beam hits every enemy fighter it covers.
      for (const target of this.enemiesOf(sun.team)) {
        this.sunrayTickFighter(sun, target);
        if (this.state.status !== 'playing') return;
      }
      return;
    }
    this.sunrayTickFighter(sun, this.getOpponent(sun));
  }

  /** One Sunray tick on one enemy fighter the beam may cover */
  private sunrayTickFighter(sun: FighterState, target: FighterState): void {
    // The hitbox is the drawn beam itself (angled capsule, tip included)
    const beam = fighterSunrayBeam(sun, target, this.court.halfWidth, this.court);
    if (!sunrayHitsBody(beam, target.x, target.z, target.radius)) return;
    // An active `blocker` (Divine Aegis) or `reflector` (Flick) SkillEntity blocks Sunray damage
    if (
      this.skillEntities.findActiveByOwnerAndTag(target.id, 'blocker') ||
      this.skillEntities.findActiveByOwnerAndTag(target.id, 'reflector')
    ) {
      return;
    }
    if (this.dodgesHit(target)) {
      this.healCatLeapDodge(target, `sunray:${sun.id}:${sun.sunrayEndCount + 1}`);
      return;
    }
    // Count before dealing damage so a KO clears the final hit too.
    const damage = this.isSubSkillEnabled(sun.id, 'sun_sunray_beam_dmg') ? sunrayTickDamage() : 0;
    target.sunrayStacks += 1;
    this.dealDamage(sun, target, damage, 'lingering', target.x, target.z, true);
  }

  /** Clear the landed tick counts when the cast ends. */
  private clearSunrayStacks(sun: FighterState): void {
    const foeTeam = sun.team === 0 ? 1 : 0;
    for (const foe of this.state.fighters) if (foe.team === foeTeam) foe.sunrayStacks = 0;
    for (const w of this.state.winions) if (w.ownerTeam === foeTeam) w.sunrayStacks = 0;
    for (const bw of this.state.boneWalls) if (bw.ownerTeam === foeTeam) bw.sunrayStacks = 0;
  }

  /**
   * A projectile's non-damage effects on the fighter it struck (also through Iron Hide):
   * Poop stack (slow), Ink stack (permanent, max 10: anyone hit by a glob is inked,
   * Hentopius included) and its on-hit slow.
   */
  private applyProjectileEffects(proj: Projectile, target: FighterState): void {
    if (this.state.status !== 'playing') return;
    if (proj.effect === 'poop') {
      target.poopStacks = Math.min(POOP_MAX_STACKS, target.poopStacks + 1);
    }
    if (proj.isInk) {
      // (a glob on a full stack slows in place of one a Rage is holding off)
      if (target.inkStacks >= INK_MAX_STACKS) target.inkSlowHeld = Math.max(0, target.inkSlowHeld - 1);
      target.inkStacks = Math.min(INK_MAX_STACKS, target.inkStacks + 1);
      this.emit({ type: 'ink_stack', target: target.team, targetSlot: target.id, x: target.x, z: target.z, stacks: target.inkStacks });
    }
    if (proj.stunOnHit) this.stun(target, proj.stunOnHit, target.x, target.z);
  }

  /** Iron Hide's armor ran out: it shatters (a stagger) and its W cooldown starts */
  private breakHide(target: FighterState, x: number, z: number): void {
    target.hideState = 'broken';
    target.hideArmor = 0;
    target.wCooldown = IRON_HIDE_COOLDOWN_SEC;
    // The shatter staggers him: an 85% slow
    target.hideBreakSlowTimer = IRON_HIDE_BREAK_SLOW_SEC;
    this.emit({ type: 'stun', team: target.team, x, z, duration: IRON_HIDE_BREAK_SLOW_SEC });
    this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
  }

  /**
   * Spawns a `detached` God's Hand SkillEntity (`canceler` + `unblockable` + `undodgeable` tags), locked for good
   * onto where the closest living enemy stands right now (GODS_HAND_SKILL.onSpawn).
   */
  public startGodsHand(gk: FighterState): SkillEntity {
    return this.skillEntities.spawn(
      {
        skillId: 'gods_hand',
        ownerId: gk.id,
        slot: 'E',
        hitbox: { kind: 'circle', radius: 1.15 },
      },
      this,
    );
  }

  /** Legacy bridge: crushes any enemy Skeletons inside an active God's Hand SkillEntity impact zone. */
  private resolveGodsHandSkeletonsBridge(entity: SkillEntity): void {
    const enemyTeam: Team = entity.ownerTeam === 0 ? 1 : 0;
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam !== enemyTeam) continue;
      if (
        hitboxHitsCircle(
          entity.position.x,
          entity.position.z,
          entity.angle,
          entity.hitbox,
          skel.x,
          skel.z,
          skel.radius,
        )
      ) {
        this.killSkeleton(skel);
      }
    }
  }

  /** Entrypoint forwarding to `resolveGodsHand` so `scripts/skill-sim.ts` attributes damage & CC to slot E. */
  public resolveGodsHandForEntity(
    owner: FighterState,
    entity: SkillEntity,
    hitTarget: FighterState | null,
  ): void {
    this.resolveGodsHand(owner, entity, hitTarget);
  }

  /**
   * God's Hand impact resolution (hooked by `scripts/skill-sim.ts` via `GameSimulation.prototype.resolveGodsHand`).
   */
  private resolveGodsHand(
    gk: FighterState,
    entity: SkillEntity,
    hitTarget: FighterState | null,
  ): void {
    const edge = Number(entity.data.edge ?? 0) as -1 | 0 | 1;
    const hit = hitTarget !== null;
    entity.data.hit = hit;
    const impactX = edge !== 0 && hitTarget ? hitTarget.x : entity.position.x;
    this.emit({
      type: 'gods_hand_impact',
      team: gk.team,
      x: impactX,
      z: entity.position.z,
      edge,
      hit,
    });
    if (!hitTarget) {
      // A whiff under a Skelly Belly teammate's Requiem: 1 Skull Marker for him
      this.payGodsHandRequiem(gk, entity, false, impactX, entity.position.z);
      return;
    }

    const controls = this.isSubSkillEnabled(gk.id, 'gk_hand_cc');
    const leapInterrupted = controls && this.interruptAirborneLeap(hitTarget);
    this.dealDamage(gk, hitTarget, GODS_HAND_DAMAGE, 'standard', hitTarget.x, hitTarget.z, true);
    if (this.state.status !== 'playing') return;
    // Landed on an enemy under a Skelly Belly teammate's Requiem: 1 Skeleton for him (once a cast)
    this.payGodsHandRequiem(gk, entity, true, impactX, entity.position.z);
    // 2v2: the slam itself knocked them out. No stun, and no throw left waiting on a fallen fighter
    if (hitTarget.hp <= 0) return;
    if (!controls) {
      // (ablation: an edge punch's wall slam lands at once, without the throw that carries it)
      if (edge !== 0) this.dealDamage(gk, hitTarget, GODS_HAND_WALL_DAMAGE, 'standard', hitTarget.x, hitTarget.z, false);
      return;
    }
    if (GODS_HAND_STUN_ENABLED) {
      this.stun(hitTarget, GODS_HAND_STUN_SEC, hitTarget.x, hitTarget.z);
    }
    this.interruptChannelsAndStartupEntities(hitTarget, leapInterrupted);
    if (edge !== 0) {
      const throwX = godsHandThrowX(this.court);
      const targetX = edge < 0 ? throwX : -throwX;
      hitTarget.knockbackFromX = hitTarget.x;
      hitTarget.knockbackTargetX = targetX;
      hitTarget.knockbackTimer = GODS_HAND_THROW_SEC;
      if (this.court.format === '2v2') hitTarget.knockbackBySlot = gk.id;
      this.applyMovement(hitTarget.id, {
        kind: 'curve',
        sourceEntityId: entity.id,
        fromX: hitTarget.x,
        targetX,
        duration: GODS_HAND_THROW_SEC,
        easing: 'easeOutQuad',
        persistAfterSourceExpiry: true,
        tag: 'gods_hand_wall_slam',
      });
    }
  }

  /**
   * Warrior-agnostic airborne leap interrupt triggered by `undodgeable` + `canceler` strikes:
   * brings any airborne fighter back to the ground immediately.
   */
  public interruptAirborneLeap(target: FighterState): boolean {
    if (target.jumpTimer <= 0) return false;
    target.jumpTimer = 0;
    target.jumpDuration = 0;
    target.y = 0;
    target.statuses.invulnerable = 0;
    target.ultCooldown = target.ultMaxCooldown;
    if (!this.catLeapApexThrown[target.id]) target.yarnLobTimer = 0;
    this.emit({
      type: 'jump_land',
      team: target.team,
      warriorId: target.warriorId,
      x: target.x,
      z: target.z,
    });
    return true;
  }

  /**
   * `canceler` interrupt: cancels any active `startup` / cast-locked SkillEntity belonging to
   * `target.team` (auto-stripping its `sourceEntityId` locks/modifiers) and ends any active legacy channel.
   */
  public interruptChannelsAndStartupEntities(target: FighterState, alreadyInterrupted = false): void {
    let interrupted = alreadyInterrupted;
    // Anything armed and waiting is knocked out of its stance too (no cooldown spent)
    this.disarmArmedSkills(target, 'interrupted');
    if (target.skellyRequiem) {
      this.endSkellyRequiem(target);
      interrupted = true;
    }
    if (target.demzoGulpingSunray) {
      this.endSunrayGulp(target, false);
      interrupted = true;
    }
    if (target.sunrayTimer > 0) {
      this.endSunray(target, false);
      interrupted = true;
    }
    if (target.sosChanneling) {
      target.sosChanneling = false;
      target.sosCharge = 0;
      interrupted = true;
    }
    if (target.demzoHellfireCastTimer > 0) {
      target.demzoHellfireCastTimer = 0;
      target.ultCooldown = target.ultMaxCooldown;
      interrupted = true;
    }

    // Cancel any startup SkillEntity or release any active castLock on the target
    const castLockSources = this.skillEntities.getCastLockSourceIds(target.id);
    for (const sourceId of castLockSources) {
      const entity = this.skillEntities.getEntityById(sourceId);
      if (entity && entity.state === 'startup') {
        this.skillEntities.cancelEntity(entity.id, 'cancelled_by_canceler', this);
      } else {
        this.skillEntities.teardownForSourceEntity(sourceId);
        target.ultCooldown = target.ultMaxCooldown;
      }
      interrupted = true;
    }
    for (const entity of [...this.skillEntities.getEntities()]) {
      if (entity.ownerId === target.id && entity.state === 'startup') {
        this.skillEntities.cancelEntity(entity.id, 'cancelled_by_canceler', this);
        interrupted = true;
      }
    }

    if (interrupted) this.emit({ type: 'interrupt', team: target.team, x: target.x, z: target.z });
  }

  /** Called when a curve displacement tagged `'gods_hand_wall_slam'` reaches the wall. */
  public onDisplacementWallSlam(fighter: FighterState): void {
    fighter.knockbackTimer = 0;
    this.updateKnockback(fighter, 0);
  }

  /**
   * Syncs knockback timer and resolves wall-slam damage on arrival (hooked by `scripts/skill-sim.ts`
   * via `GameSimulation.prototype.updateKnockback`).
   */
  private updateKnockback(fighter: FighterState, dt: number): void {
    if (dt > 0) {
      fighter.knockbackTimer = Math.max(0, fighter.knockbackTimer - dt);
      return;
    }
    if (this.state.status !== 'playing') return;
    // 2v2: the God's Knight who threw him gets the credit (even once another enemy is nearer)
    const thrower = fighter.knockbackBySlot === undefined ? null : this.state.fighters[fighter.knockbackBySlot];
    delete fighter.knockbackBySlot;
    const attacker = thrower ?? this.getOpponent(fighter);
    const wallX = fighter.x + Math.sign(fighter.x) * fighter.radius;
    this.emit({ type: 'wall_slam', team: fighter.team, x: wallX, z: fighter.z, damage: GODS_HAND_WALL_DAMAGE });
    this.dealDamage(attacker, fighter, GODS_HAND_WALL_DAMAGE, 'standard', fighter.x, fighter.z, false);
  }

  /**
   * A hit's damage after the target's Ink: +1 per stack (inkAmplified), the same rule in a 1v1 and a
   * 2v2. Every hit an enemy lands counts, per hit and per tick: Hentopius's, his teammate's, and their
   * summons' and hazards' (which land as their owner's). Never a hit from the target itself or its own
   * side, and HP costs (the Ritual drain...) never come through here.
   */
  private inkedHitDamage(attacker: Readonly<FighterState>, target: FighterState, damage: number): number {
    return attacker.team === target.team ? damage : inkAmplified(damage, target.inkStacks);
  }

  /**
   * Applies damage + hit flash + stats, emits 'hit' (optional) and resolves KO.
   * `straightToHp` skips every armor layer, leaving them untouched (Hellfire's burn: hellfireBurnHit).
   * Returns the HP actually removed.
   */
  private dealDamage(
    attacker: FighterState,
    target: FighterState,
    damage: number,
    damageType: DamageType,
    x: number,
    z: number,
    emitHit: boolean,
    straightToHp = false,
    fromSolarWindIntercept = false,
  ): number {
    // Ink: every hit an enemy lands on an inked fighter deals +1 per stack (inkedHitDamage)
    damage = this.inkedHitDamage(attacker, target, damage);
    // Target-agnostic `sourceEntityId`-scoped armor layers absorb damage layer-isolated before Boar / HP layers
    const scopedAbsorb = straightToHp ? null : this.skillEntities.absorbDamageWithArmorLayer('warrior', target.id, damage);
    if (scopedAbsorb !== null) {
      target.hitFlashTimer = HIT_FLASH_DURATION_SEC;
      if (emitHit && damageType === 'standard') {
        attacker.hitsLanded += 1;
        this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
      }
      return 0;
    }
    // Boar's layer-isolated armor: apply damage ONLY to the active layer (ironHide -> rageArmor -> hp).
    // Overkill damage never bleeds into the next armor layer or HP on the same hit.
    if (!straightToHp && target.hideState === 'up' && target.hideArmor > 0 && damage > 0) {
      const absorbed = Math.min(target.hideArmor, damage);
      target.hideArmor = Math.max(0, target.hideArmor - damage);
      this.emit({ type: 'hide_armor', team: target.team, x, z, absorbed, remaining: target.hideArmor });
      if (target.hideArmor <= 1e-6) this.breakHide(target, x, z);
      target.hitFlashTimer = HIT_FLASH_DURATION_SEC;
      if (emitHit && damageType === 'standard') {
        attacker.hitsLanded += 1;
        this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
      }
      return 0;
    }
    if (!straightToHp && target.boarRageShield > 0 && damage > 0) {
      const absorbed = Math.min(target.boarRageShield, damage);
      target.boarRageShield = Math.max(0, target.boarRageShield - damage);
      this.emit({ type: 'rage_shield', team: target.team, x, z, absorbed, remaining: target.boarRageShield });
      // The shield shattering ends the Rage: he charges home next tick
      if (target.boarRageShield <= 1e-6) {
        target.boarRageShield = 0;
        if (target.boarRageTimer > 0) target.boarRageTimer = 1e-6;
      }
      target.hitFlashTimer = HIT_FLASH_DURATION_SEC;
      if (emitHit && damageType === 'standard') {
        attacker.hitsLanded += 1;
        this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
      }
      return 0;
    }
    const dealt = Math.min(target.hp, damage);
    target.hp = Math.max(0, target.hp - damage);
    attacker.damageDealt += dealt;
    target.hitFlashTimer = HIT_FLASH_DURATION_SEC;
    if (emitHit) {
      if (damageType === 'standard') {
        attacker.hitsLanded += 1;
        this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
      }
      this.emit({
        type: 'hit',
        attacker: attacker.team,
        target: target.team,
        targetWarriorId: target.warriorId,
        x,
        z,
        damage,
        damageType,
        remainingHp: target.hp,
      });
    }
    if (target.hp <= 0 && this.state.status === 'playing') {
      if (this.state.fighters.length > 2) {
        // 2v2: this warrior is out; the match goes on 1v2 until their whole team is
        this.knockOutFighter(target, attacker, false);
        this.settleTeamKnockouts();
        return dealt;
      }
      this.skillEntities.handleOwnerDeath(target.id, this);
      // Requiem stops at once on a KO (no linger)
      target.skellyRequiem = false;
      target.skellyHandsLockTimer = 0;
      this.unbindRequiemSpawner(target);
      if (target.demzoGulpingSunray) this.endSunrayGulp(target, false);
      if (attacker.demzoGulpingSunray && target.sunrayTimer > 0) {
        target.sunrayTimer = 0;
        target.sunrayLength = 0;
        this.endSunrayGulp(attacker, false);
      }
      this.state.status = 'ko';
      this.state.winner = attacker.team;
      this.emitKo(attacker.team);
    } else if (dealt > 0 && target.hp > 0 && this.state.status === 'playing' && attacker.team !== target.team && !fromSolarWindIntercept) {
      this.tryTriggerSunCounterOrb(target, attacker);
    }
    return dealt;
  }

  /** 2v2 knock-outs not yet settled into a match result (settleTeamKnockouts) */
  private pendingKnockouts: FighterState[] = [];

  /**
   * 2v2: `target` just dropped to 0 HP. They are out of the match: their SkillEntities end (owner
   * death, as on a 1v1 KO), nothing of theirs stays armed or channeling, their summons leave the court,
   * and from now on they have no hitbox and take no inputs. A teammate fights on alone.
   */
  private knockOutFighter(target: FighterState, attacker: FighterState, simultaneous: boolean): void {
    if (this.pendingKnockouts.includes(target)) return;
    this.skillEntities.handleOwnerDeath(target.id, this);
    // Requiem stops at once on a KO (no linger)
    target.skellyRequiem = false;
    target.skellyHandsLockTimer = 0;
    this.unbindRequiemSpawner(target);
    if (target.demzoGulpingSunray) this.endSunrayGulp(target, false);
    // A Demzo gulping the fallen Sun's beam lets go, and the beam ends
    const gulper = this.sunrayGulpedBy(target);
    if (gulper) this.endSunrayGulp(gulper, false);
    this.disarmArmedSkills(target, 'owner_death');
    if (target.sunrayTimer > 0 || this.pendingSunrayTicks[target.id] > 0) this.endSunray(target, false);
    this.clearSunCounterOrbs(target);
    this.clearSunrayStacks(target);
    this.clearHellfireBurn(target);
    if (target.sosChanneling) {
      target.sosChanneling = false;
      target.sosCharge = 0;
    }
    if (target.speedOfSoundTimer > 0) {
      target.speedOfSoundTimer = 0;
      if (this.state.fighters.length > 2) this.clearSosAllyQuickStepForTeam(target.team);
    }
    if (target.sosAllyQuickStepCooldown !== undefined) {
      delete target.sosAllyQuickStepCooldown;
    }
    if (target.witchRitualActive) {
      target.witchRitualActive = false;
      target.witchRitualTime = 0;
    }
    // A Boar knocked out mid-brawl (by anyone) lets go: the brawl ends at once and neither Boar
    // takes its damage (the one still standing goes back to his Rage)
    if (target.boarBrawlWith !== undefined) {
      const partner = this.state.fighters[target.boarBrawlWith];
      partner.boarBrawlTimer = 0;
      delete partner.boarBrawlWith;
      delete target.boarBrawlWith;
    }
    target.boarBrawlTimer = 0;
    target.hp = 0;
    target.vx = 0;
    target.quickStepArmed = false;
    target.sunWindArmed = false;
    this.clearFallenSummons(target);
    this.pendingKnockouts.push(target);
    this.emit({
      type: 'fighter_down',
      team: target.team,
      slot: target.id,
      warriorId: target.warriorId,
      by: attacker.team,
      x: target.x,
      z: target.z,
    });
    if (!simultaneous) this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC * 2);
  }

  /**
   * A fallen warrior's Winions, Skeletons, Skull Markers, Bone Walls and bouncing Skeleton Balls leave with
   * them; a Requiem payout's Skeleton still in the air fizzles out instead (updateSkeletonBallBounces)
   */
  private clearFallenSummons(fighter: FighterState): void {
    for (const w of this.state.winions) {
      if (w.active && ownerSlotOf(w) === fighter.id) this.killWinion(w, true);
    }
    for (const skel of this.state.skeletons) {
      if (skel.active && ownerSlotOf(skel) === fighter.id) this.ascendSkeleton(skel);
    }
    for (const sk of this.state.skulls) {
      if (sk.active && ownerSlotOf(sk) === fighter.id) this.expireSkull(sk);
    }
    for (const wall of this.state.boneWalls) {
      if (!wall.active || ownerSlotOf(wall) !== fighter.id) continue;
      this.releaseSwordsStuckToWall(wall.id);
      wall.active = false;
      wall.hitsLeft = 0;
      this.emit({ type: 'bone_wall_break', team: wall.ownerTeam, x: wall.x, z: wall.z, expired: true });
    }
    this.state.skellyBounces = this.state.skellyBounces.filter((b) => b.requiem === true || (b.ownerSlot ?? b.team) !== fighter.id);
  }

  /**
   * 2v2: once a whole team is down the match is over (the other team wins; both teams at once is a
   * draw). Until then it plays on.
   */
  private settleTeamKnockouts(): void {
    if (this.pendingKnockouts.length === 0 || this.state.status !== 'playing') return;
    const fighters = this.state.fighters;
    const out0 = !teamAlive(fighters, 0);
    const out1 = !teamAlive(fighters, 1);
    const last = this.pendingKnockouts[this.pendingKnockouts.length - 1];
    this.pendingKnockouts = [];
    if (!out0 && !out1) return;
    const winner: Team | 'draw' = out0 && out1 ? 'draw' : out0 ? 1 : 0;
    this.state.status = 'ko';
    this.state.winner = winner;
    this.emitKo(winner, last);
  }

  // Homing Ball retired (archived in skillBank.ts): its flight (kept commented, not deleted, so it can be restored).
  // /**
  //  * Fastboy Homing Ball flight: straight -> surge + homing at the midline -> slow drift.
  //  * A raging Boar holds the midline itself: there the ball turns sideways instead and runs
  //  * along the line after him until it hits him or the side wall.
  //  */
  // private steerHoming(proj: Projectile, dt: number): void {
  //   const dir = proj.vz < 0 ? -1 : 1;
  //   const target = this.state.fighters[proj.ownerTeam === 0 ? 1 : 0];
  //   // How far the target's line still is ahead of the ball (<= 0: already passed). A Boar
  //   // still charging in is chased on his baseline: the ball never bends to the charge
  //   const ahead = (this.skillTargetZ(target) - proj.z) * dir;
  //   // A raging Boar already holding the midline (not while charging in or heading home)
  //   const boarOnLine = target.boarRageTimer > 0 && !target.boarDashingMid && !target.boarDashingHome;
  //   if (proj.homingPhase === 'sideways') {
  //     // Chase him along the line while he holds it; afterwards run on to the wall
  //     if (boarOnLine && Math.abs(target.x - proj.x) > 0.05) {
  //       proj.vx = Math.sign(target.x - proj.x) * HOMING_SIDEWAYS_SPEED;
  //     }
  //     return;
  //   }
  //   if (proj.homingPhase === 'pre_midline') {
  //     // A raging Boar holds just short of the midline, on his side: the ball turns on his line
  //     const lineZ = boarOnLine ? this.skillTargetZ(target) : 0;
  //     const crossed = dir < 0 ? proj.z <= lineZ : proj.z >= lineZ;
  //     if (!crossed) return;
  //     if (boarOnLine) {
  //       proj.homingPhase = 'sideways';
  //       proj.z = lineZ;
  //       proj.vz = 0;
  //       const side = Math.abs(target.x - proj.x) > 0.05 ? Math.sign(target.x - proj.x) : proj.x >= 0 ? -1 : 1;
  //       proj.vx = side * HOMING_SIDEWAYS_SPEED;
  //       return;
  //     }
  //     proj.homingPhase = 'homing';
  //     proj.homingTimer = HOMING_WINDOW_SEC;
  //     proj.vz = dir * HOMING_SPEED;
  //   }
  //   if (proj.homingPhase === 'homing') {
  //     // Steer only while the target is still ahead: once the ball is past it, it flies
  //     // straight on (no curling back toward a target behind it)
  //     if (ahead > 0) {
  //       // Aim to arrive on the target's current x by the time the ball reaches its z
  //       const timeToReach = Math.max(0.08, ahead / Math.abs(proj.vz));
  //       const desiredVx = clamp(
  //         (target.x - proj.x) / timeToReach,
  //         -HOMING_MAX_STEER_SPEED,
  //         HOMING_MAX_STEER_SPEED,
  //       );
  //       const maxDelta = HOMING_STEER_ACCEL * dt;
  //       proj.vx += clamp(desiredVx - proj.vx, -maxDelta, maxDelta);
  //     }
  //     proj.homingTimer = (proj.homingTimer ?? 0) - dt;
  //     if (proj.homingTimer <= 0) {
  //       proj.homingPhase = 'post_homing';
  //       proj.homingTimer = 0;
  //       proj.vx = 0;
  //       proj.vz = dir * HOMING_SLOW_SPEED;
  //     }
  //   }
  // }

  /** Ticks the automatic attack cycle and any queued burst follow-up shots */
  private tickAutoAttack(
    fighter: FighterState,
    dt: number,
    qBlocked: boolean,
    wBlocked: boolean,
  ): void {
    const warrior = getWarriorDefinition(fighter.warriorId);

    if (fighter.burstShotsRemaining > 0 && !qBlocked) {
      fighter.burstDelayTimer -= dt;
      if (fighter.burstDelayTimer <= 0) {
        fighter.burstShotsRemaining -= 1;
        this.spawnStandardAttack(fighter);
        fighter.burstDelayTimer = 0;
      }
    }

    // Standard mode: W fires on its own whenever it comes off cooldown
    // (onUse may decline, e.g. Soul Siphon with nothing to eat - no cooldown then)
    if (
      warrior.secondary &&
      !wBlocked &&
      fighter.wCooldown <= 0 &&
      warrior.secondary.onUse(fighter, this)
    ) {
      this.noteSkillCast(fighter, 'w');
      if (!warrior.secondary.cooldownOnEnd) {
        fighter.wCdMult = 1;
        fighter.wCooldown = warrior.secondary.maxCooldown;
      }
    }

    // A blocked Q holds its timer at 0 and fires the moment it unlocks
    if (qBlocked) {
      fighter.attackTimer = Math.max(0, fighter.attackTimer - dt * this.qCooldownSpeedMult(fighter));
      return;
    }
    fighter.attackTimer -= dt * this.qCooldownSpeedMult(fighter);
    if (fighter.attackTimer <= 0) {
      fighter.qCdMult = 1;
      fighter.attackTimer += fighter.attackInterval;
      warrior.onAutoAttackCycle(fighter, this);
    }
  }

  /** Classic mode: manual Q / W throw with per-button cooldown + shared stagger */
  private tryManualThrow(fighter: FighterState, slot: 'q' | 'w'): void {
    const cd = slot === 'q' ? fighter.qCooldown : fighter.wCooldown;
    if (cd > 0) return;
    if (fighter.throwLockout > 0) {
      fighter.queuedThrow = slot;
      return;
    }
    const warrior = getWarriorDefinition(fighter.warriorId);
    if (slot === 'w' && warrior.secondary) {
      if (!warrior.secondary.onUse(fighter, this)) return;
      this.noteSkillCast(fighter, 'w');
      if (!warrior.secondary.cooldownOnEnd) {
        fighter.wCdMult = 1;
        fighter.wCooldown = warrior.secondary.maxCooldown;
      }
    } else {
      if (warrior.onPrimary) warrior.onPrimary(fighter, this);
      else this.spawnStandardAttack(fighter);
      // Each slot has its own cooldown: Q = the attack interval for a warrior with a W
      // skill; a warrior without one throws plainly from either slot, each with its own
      const base = warrior.secondary
        ? fighter.attackInterval
        : ((slot === 'q' ? warrior.classicQCooldown : warrior.classicWCooldown) ?? CLASSIC_ATTACK_COOLDOWN);
      const cooldown = base;
      if (slot === 'q') {
        fighter.qCdMult = 1;
        fighter.qCooldown = cooldown;
      } else {
        fighter.wCdMult = 1;
        fighter.wCooldown = cooldown;
      }
    }
    fighter.throwLockout = CLASSIC_THROW_LOCKOUT;
  }

  /** The pre-cast armed hooks of a fighter's W or E skill, if it is one */
  private armedHooksFor(fighter: Readonly<FighterState>, slot: 'w' | 'e'): ArmedSkillHooks | undefined {
    const warrior = getWarriorDefinition(fighter.warriorId);
    return slot === 'w' ? warrior.secondary?.armed : warrior.ultimate.armed;
  }

  /** True while the fighter's W / E skill is armed and waiting for its trigger */
  public isSlotArmed(fighter: Readonly<FighterState>, slot: 'w' | 'e'): boolean {
    return this.armedHooksFor(fighter, slot)?.isArmed(fighter, this) ?? false;
  }

  /**
   * Start of an input pass: run down the per-slot toggle cooldowns, and if a skill that was
   * armed is no longer (it fired on its trigger, or something else cleared it) reset its slot.
   */
  private beginArmToggleTick(fighter: FighterState, dt: number): void {
    for (const slot of ['w', 'e'] as const) {
      const timerKey = slot === 'w' ? 'wArmToggleTimer' : 'eArmToggleTimer';
      const lastKey = slot === 'w' ? 'wArmedLast' : 'eArmedLast';
      // Snapped to 0 at the end so 12 ticks of 1/60s count as the full 0.2s
      const left = fighter[timerKey] - dt;
      fighter[timerKey] = left > 1e-9 ? left : 0;
      if (fighter[lastKey] && !this.isSlotArmed(fighter, slot)) {
        fighter[timerKey] = 0;
        fighter[lastKey] = false;
      }
    }
  }

  /**
   * End of an input pass: armed skills with their own trigger check get it (a fire counts as the
   * cast), and a slot that became armed during this pass starts its toggle cooldown.
   */
  private endArmToggleTick(fighter: FighterState, triggerBlocked: boolean): void {
    for (const slot of ['w', 'e'] as const) {
      const hooks = this.armedHooksFor(fighter, slot);
      if (!hooks) continue;
      if (!triggerBlocked && hooks.trigger && hooks.isArmed(fighter, this) && hooks.trigger(fighter, this)) {
        this.noteArmedFire(fighter, slot);
      }
      const timerKey = slot === 'w' ? 'wArmToggleTimer' : 'eArmToggleTimer';
      const lastKey = slot === 'w' ? 'wArmedLast' : 'eArmedLast';
      const armed = hooks.isArmed(fighter, this);
      if (armed && !fighter[lastKey]) fighter[timerKey] = ARM_TOGGLE_COOLDOWN_SEC;
      if (!armed && fighter[lastKey]) fighter[timerKey] = 0;
      fighter[lastKey] = armed;
    }
  }

  /** An armed skill fired on its trigger: count the cast and start its cooldown (unless it runs on end) */
  private noteArmedFire(fighter: FighterState, slot: 'w' | 'e'): void {
    const warrior = getWarriorDefinition(fighter.warriorId);
    this.noteSkillCast(fighter, slot);
    if (slot === 'w') {
      if (warrior.secondary && !warrior.secondary.cooldownOnEnd) {
        fighter.wCdMult = 1;
        fighter.wCooldown = warrior.secondary.maxCooldown;
      }
      // Classic: a W cast still staggers the next throw, as a pressed cast does
      if (this.gameplayMode === 'classic' && !warrior.secondary?.toggle && !warrior.secondary?.instant) {
        fighter.throwLockout = CLASSIC_THROW_LOCKOUT;
      }
    } else if (!warrior.ultimate.cooldownOnEnd) {
      fighter.ultCooldown = fighter.ultMaxCooldown;
    }
  }

  /**
   * Classic arm toggle for a pre-cast armed skill. Returns true when the press was consumed here
   * (the normal cast path must not run): a fresh press while armed unarms it (no cooldown spent,
   * no cast flash or sound), and presses inside the slot's ARM_TOGGLE_COOLDOWN_SEC, or still held
   * since an unarm, do nothing. Returns false to let the normal path arm it.
   */
  private handleArmedPress(fighter: FighterState, slot: 'w' | 'e', pressed: boolean, wasDown: boolean): boolean {
    const hooks = this.armedHooksFor(fighter, slot);
    if (!hooks || !pressed) return false;
    const timerKey = slot === 'w' ? 'wArmToggleTimer' : 'eArmToggleTimer';
    const latchKey = slot === 'w' ? 'wArmHoldLatch' : 'eArmHoldLatch';
    if (hooks.isArmed(fighter, this)) {
      if (!wasDown && fighter[timerKey] <= 0) {
        hooks.disarm(fighter, this, 'toggle_off');
        fighter[timerKey] = ARM_TOGGLE_COOLDOWN_SEC;
        fighter[latchKey] = true;
        fighter[slot === 'w' ? 'wArmedLast' : 'eArmedLast'] = false;
      }
      // Held, or a fresh press inside the toggle cooldown: it stays armed
      return true;
    }
    // Just unarmed: no re-arm until the toggle cooldown runs out and the key was let go
    return fighter[timerKey] > 0 || fighter[latchKey];
  }

  /**
   * Unarm every pre-cast armed skill the fighter is holding (stun / interrupt / KO) and clear
   * its toggle state. No cooldown is spent, and no cast flash or sound plays.
   */
  public disarmArmedSkills(fighter: FighterState, reason: DisarmReason): void {
    for (const slot of ['w', 'e'] as const) {
      const hooks = this.armedHooksFor(fighter, slot);
      if (hooks?.isArmed(fighter, this)) hooks.disarm(fighter, this, reason);
    }
    fighter.wArmToggleTimer = 0;
    fighter.eArmToggleTimer = 0;
    fighter.wArmedLast = false;
    fighter.eArmedLast = false;
    fighter.wArmHoldLatch = false;
    fighter.eArmHoldLatch = false;
  }

  /** Classic: a gated skill was pressed while its gate says no - overhead line + denied sound */
  private denySkill(fighter: FighterState, slot: 'q' | 'w', reason: string): void {
    fighter.skillDeniedTimer = SKILL_DENIED_HINT_SEC;
    fighter.skillDeniedReason = reason;
    this.emit({
      type: 'skill_denied',
      team: fighter.team,
      warriorId: fighter.warriorId,
      slot,
      reason,
      x: fighter.x,
      z: fighter.z,
    });
  }

  /** Cosmetic taunt (index, or TAUNT_CYCLE for next). Never interrupts anything. */
  private tryTaunt(fighter: FighterState, index: number): void {
    if (fighter.tauntCooldown > 0) return;
    const lines = getWarriorDefinition(fighter.warriorId).taunts;
    if (lines.length === 0) return;
    const pick = index >= 0 ? index % lines.length : fighter.tauntCount % lines.length;
    fighter.tauntCount += 1;
    fighter.tauntCooldown = TAUNT_COOLDOWN_SEC;
    this.startTaunt(fighter, lines[pick], TAUNT_DURATION_SEC);
  }

  /**
   * Fastboy E: hold to charge for up to SOS_CHANNEL_MAX_SEC (rooted, no casting). The
   * Speed of Sound that follows lasts as long as E was held. Releasing (after at least
   * SOS_MIN_CHANNEL_SEC) or reaching the cap starts it.
   */
  private updateSosChannel(fighter: FighterState, ultHeld: boolean, dt: number, locked: boolean): void {
    if (fighter.sosChanneling) {
      fighter.sosCharge = Math.min(SOS_CHANNEL_MAX_SEC, fighter.sosCharge + dt);
      if (!ultHeld || fighter.sosCharge >= SOS_CHANNEL_MAX_SEC - 1e-6) this.endSosChannel(fighter);
      return;
    }
    if (
      ultHeld &&
      !fighter.ultWasDown &&
      !locked &&
      fighter.ultCooldown <= 0 &&
      fighter.speedOfSoundTimer <= 0 &&
      fighter.jumpTimer <= 0 &&
      fighter.hp > 0
    ) {
      fighter.sosChanneling = true;
      fighter.sosCharge = 0;
      fighter.sosTooShortTimer = 0;
      // Movement for this tick already ran before the channel began: take it back
      fighter.x = clamp(fighter.x - fighter.vx * dt, this.court.playerMinX, this.court.playerMaxX);
      fighter.vx = 0;
    }
  }

  /**
   * Channel over (released or full). Let go before SOS_MIN_CHANNEL_SEC: it fizzles (no Speed
   * of Sound, no cooldown) and a "hold at least 1 second" hint shows. Otherwise Speed of Sound
   * starts and lasts as many seconds as E was held. Its
   * cooldown starts only when the run ends. It costs no HP.
   */
  private endSosChannel(fighter: FighterState): void {
    const held = fighter.sosCharge;
    fighter.sosChanneling = false;
    fighter.sosCharge = 0;
    if (held < SOS_MIN_CHANNEL_SEC - 1e-6) {
      fighter.sosTooShortTimer = SOS_TOO_SHORT_HINT_SEC;
      return;
    }
    fighter.speedOfSoundTimer = Math.min(held, SOS_CHANNEL_MAX_SEC);
    // Entering Active SOS clamps any remaining Quick Step cooldown down to QUICK_STEP_SOS_COOLDOWN_SEC (a shorter one stays untouched)
    if (fighter.warriorId === 'fastboy') {
      if (fighter.wCooldown > QUICK_STEP_SOS_COOLDOWN_SEC) {
        fighter.wCooldown = QUICK_STEP_SOS_COOLDOWN_SEC;
      }
      if (fighter.wCooldown > 0) {
        fighter.wCdMult = QUICK_STEP_SOS_COOLDOWN_SEC / QUICK_STEP_COOLDOWN_SEC;
      }
    }
    // 2v2: living teammate starts Active SOS with their borrowed reactive Quick Step ready
    if (this.state.fighters.length > 2) {
      for (const other of this.state.fighters) {
        if (other.id !== fighter.id && other.team === fighter.team && other.hp > 0 && other.warriorId !== 'fastboy') {
          other.sosAllyQuickStepCooldown = 0;
          this.emit({
            type: 'sos_ally_quick_step',
            team: other.team,
            slot: other.id,
            warriorId: other.warriorId,
            x: other.x,
            z: other.z,
          });
        }
      }
    }
    // Cooldown starts when the supersonic run ends (a charge that fizzles or is interrupted costs none)
    fighter.attackInterval = SOS_Q_INTERVAL_SEC;
    fighter.attackTimer = 0;
    fighter.qCooldown = 0;
    this.noteSkillCast(fighter, 'e');
    this.emit({ type: 'speed_of_sound', team: fighter.team, x: fighter.x, z: fighter.z });
  }

  /**
   * Witch W: a 1 HP Winion pops up right in front of her (or beside the ones already
   * standing there). Earlier Winions stay: each lives until killed or its lifespan ends.
   * It never moves and spits its first eyeball right away.
   */
  public summonWinion(witch: FighterState): boolean {
    // Spammable: take a free slot, never replacing a live Winion (all slots full: declined,
    // no cost - out of reach anyway, since each one expires long before 16 can stack up)
    const base = witch.id * WINION_MAX_PER_TEAM;
    let winion: Winion | null = null;
    for (let k = 0; k < WINION_MAX_PER_TEAM && !winion; k++) {
      const w = this.state.winions[base + k];
      if (!w.active) winion = w;
    }
    if (!winion) return false;
    // "In front" = toward the opponent (team 0 faces -Z, team 1 faces +Z)
    const [x, z] = this.findWinionSpot(witch);
    winion.id = this.state.nextEntityId++;
    winion.active = true;
    winion.hp = WINION_HP;
    winion.radius = WINION_RADIUS;
    winion.x = x;
    winion.z = z;
    winion.age = 0;
    winion.spitTimer = 0;
    winion.attackTimer = 0;
    winion.sunrayStacks = 0;
    witch.throwAnimTimer = THROW_ANIM_DURATION_SEC;
    this.emit({ type: 'winion_summon', team: witch.team, x: winion.x, z: winion.z });
    this.spitEyeball(winion);
    return true;
  }

  /**
   * Where a new Winion stands: right in front of Witch, or - if one of hers already
   * stands there - the next free spot in a column toward the net, then in the columns
   * beside it (always on her own half). Overlaps the front spot if all are taken.
   */
  private findWinionSpot(witch: FighterState): [number, number] {
    const fwd = witch.facingZ;
    const x0 = clamp(witch.x, this.court.playerMinX, this.court.playerMaxX);
    const z0 = witch.z + fwd * WINION_FORWARD_OFFSET;
    const step = WINION_RADIUS * 2 + 0.06;
    for (const col of WINION_SPOT_COLUMNS) {
      const x = x0 + col * step;
      if (x < this.court.playerMinX - 1e-6 || x > this.court.playerMaxX + 1e-6) continue;
      for (let row = 0; row < 6; row++) {
        const z = z0 + fwd * row * step;
        // Stay on her own half, clear of the net
        if (z * -fwd < 1.0) break;
        let taken = false;
        for (const w of this.state.winions) {
          if (!w.active || ownerSlotOf(w) !== witch.id) continue;
          const dx = w.x - x;
          const dz = w.z - z;
          if (dx * dx + dz * dz < (step - 0.02) * (step - 0.02)) {
            taken = true;
            break;
          }
        }
        if (!taken) return [x, z];
      }
    }
    return [x0, z0];
  }

  /** The Winion sacrifices its 1 HP (any Sunray hit count on it goes with it) */
  private killWinion(winion: Winion, expired = false): void {
    winion.hp = 0;
    winion.active = false;
    winion.sunrayStacks = 0;
    this.emit({ type: 'winion_death', team: winion.ownerTeam, x: winion.x, z: winion.z, expired });
  }

  /** Projectile overlap with a circle at (x, z) (Hellfire walls use their box) */
  private projectileTouches(proj: Projectile, x: number, z: number, radius: number): boolean {
    const dx = proj.x - x;
    const dz = proj.z - z;
    if (proj.halfWidth !== undefined) {
      return Math.abs(dx) <= proj.halfWidth + radius && Math.abs(dz) <= proj.radius + radius;
    }
    const r = proj.radius + radius;
    return dx * dx + dz * dz <= r * r;
  }

  /** Check each guard separately so crossing the edge preserves partial cooldown progress. */
  private updateWinions(dt: number): void {
    if (this.state.status !== 'playing') return;
    for (const winion of this.state.winions) {
      if (!winion.active) continue;
      winion.age += dt;
      winion.spitTimer = Math.max(0, winion.spitTimer - dt);
      const scopedCdr = Math.max(0.05, this.skillEntities.getCdrMultiplier('warrior', ownerSlotOf(winion)));
      winion.attackTimer -= dt * winionRitualSpeed(this.state.fighters, winion) / scopedCdr;
      if (winion.age >= WINION_LIFESPAN_SEC) {
        this.killWinion(winion, true);
        continue;
      }
      if (winion.attackTimer <= 0) this.spitEyeball(winion);
    }
  }

  /**
   * Winion eyeball:
   * - While Witch's Ritual is active, angle toward the closest enemy warrior (never a skeleton,
   *   winion, wall or summon).
   * - Outside Ritual, spit straight ahead along the facing vector (no auto-angling).
   */
  private spitEyeball(winion: Winion): void {
    const owner = this.state.fighters[ownerSlotOf(winion)];
    const forward = owner.facingZ;
    const spawnX = winion.x;
    const spawnZ = winion.z + forward * (winion.radius + WINION_EYEBALL_RADIUS + 0.05);
    let dx = 0;
    let dz: number = forward;
    if (owner.witchRitualActive) {
      const target = this.resolveClosestEnemyFor(
        { x: spawnX, z: spawnZ, ownerTeam: winion.ownerTeam, facingZ: forward },
        { warriorsOnly: true },
      );
      if (target) {
        dx = target.x - spawnX;
        dz = target.z - spawnZ;
        // Never fire backwards
        if (Math.sign(dz) !== forward) dz = forward * Math.max(1, Math.abs(dz));
        const len = Math.hypot(dx, dz) || 1;
        dx /= len;
        dz /= len;
      }
    }
    // Fixed rate: the next one comes WINION_EYEBALL_COOLDOWN_SEC after this one (carrying the
    // leftover fraction of a tick, so the beat never drifts)
    winion.attackTimer = Math.min(0, winion.attackTimer) + WINION_EYEBALL_COOLDOWN_SEC;
    winion.spitTimer = 0.35;
    const projectile: Projectile = {
      id: this.state.nextEntityId++,
      ownerTeam: winion.ownerTeam,
      visualType: 'winion_eyeball',
      x: spawnX,
      y: PROJECTILE_SPAWN_Y,
      z: spawnZ,
      vx: dx * WINION_EYEBALL_SPEED,
      vz: dz * WINION_EYEBALL_SPEED,
      radius: WINION_EYEBALL_RADIUS,
      damage: WINION_EYEBALL_DAMAGE,
      damageType: 'standard',
      age: 0,
      isStealthEyeball: true,
      winionId: winion.id,
      flightElapsed: 0,
      isInvisible: false,
    };
    if (this.state.fighters.length > 2) projectile.ownerSlot = owner.id;
    this.state.projectiles.push(projectile);
    owner.projectilesThrown += 1;
    this.emit({
      type: 'throw',
      team: winion.ownerTeam,
      warriorId: owner.warriorId,
      x: spawnX,
      z: spawnZ,
      visualType: 'winion_eyeball',
    });
  }

  /**
   * Stealth eyeball: vanishes after 1s in flight and pops back into view a few units
   * before it lands (within REVEAL_DIST of the target's line, so a dodged one still
   * reappears as it reaches the baseline instead of sailing off unseen)
   */
  private updateEyeballStealth(proj: Projectile, target: FighterState, dt: number): void {
    proj.flightElapsed = (proj.flightElapsed ?? 0) + dt;
    if (proj.stealthRevealed) return;
    if (Math.abs(target.z - proj.z) <= WINION_EYEBALL_REVEAL_DIST) {
      if (proj.isInvisible) proj.revealedAt = proj.flightElapsed;
      proj.isInvisible = false;
      proj.stealthRevealed = true;
    } else if (proj.flightElapsed >= WINION_EYEBALL_STEALTH_SEC) {
      proj.isInvisible = true;
    }
  }

  /** Witch E: place a persistent Cursed Ritual Circle; the caller starts its cooldown on cast. */
  public castWitchRitual(witch: FighterState): boolean {
    if (witch.ultCooldown > 0 || witch.jumpTimer > 0 || witch.hp <= 0) return false;
    // The circle is a skill size: the same on every court (its fraction is of the 1v1 lane)
    const radius = witchRitualRadius();
    witch.witchRitualActive = true;
    witch.witchRitualX = clamp(witch.x, this.court.playerMinX + radius, this.court.playerMaxX - radius);
    witch.witchRitualZ = witch.z;
    // She stands in it: the first ritual tick is on its way
    witch.witchTickTimer = witchRitualEntryClock();
    // 2v2: her teammate's share of the drain starts over with the new circle too
    if (this.isTeamMatch()) witch.witchAllyDrainTimer = witchRitualEntryClock();
    witch.witchRitualTime = WITCH_RITUAL_DURATION_SEC;
    this.emit({
      type: 'skill',
      team: witch.team,
      warriorId: witch.warriorId,
      skillId: 'witch_ritual',
      x: witch.witchRitualX,
      z: witch.witchRitualZ,
    });
    return true;
  }

  /**
   * Advance the circle's lifetime and blood drain. The drain clock only runs inside; outside, it waits at the
   * first ritual tick (witchRitualEntryClock), so every step back in burns within WITCH_RITUAL_FIRST_TICK_SEC.
   */
  private updateWitchRitual(witch: FighterState, dt: number): void {
    if (!witch.witchRitualActive) return;
    const inside = witchRitualContains(witch.x, witch.z, witch.witchRitualX, witch.witchRitualZ);
    witch.witchRitualTime = Math.max(0, witch.witchRitualTime - dt);
    // team-aware: shared-buff:witch_ritual (her teammate's own clock, while the circle isn't buffing them)
    const ally = this.teammateOf(witch);
    if (ally && this.ritualBuffFrom(ally) !== witch) {
      witch.witchAllyDrainTimer = witchRitualEntryClock(witch.witchAllyDrainTimer);
    }
    if (!inside) {
      witch.witchTickTimer = witchRitualEntryClock(witch.witchTickTimer);
    } else {
      witch.witchTickTimer += dt;
      while (witch.witchTickTimer >= WITCH_RITUAL_DRAIN_SEC - 1e-6) {
        witch.witchTickTimer = Math.max(0, witch.witchTickTimer - WITCH_RITUAL_DRAIN_SEC);
        const hpBefore = witch.hp;
        witch.hp = Math.max(1, witch.hp - WITCH_RITUAL_DRAIN_HP);
        const amount = hpBefore - witch.hp;
        if (amount > 0) {
          this.emit({
            type: 'hp_cost',
            team: witch.team,
            x: witch.x,
            z: witch.z,
            amount,
            label: 'RITUAL',
            ...(this.isTeamMatch() ? { slot: witch.id, sourceSlot: witch.id } : {}),
          });
        }
      }
    }
    if (witch.witchRitualTime <= 0) {
      witch.witchRitualActive = false;
      this.emit({
        type: 'skill',
        team: witch.team,
        warriorId: witch.warriorId,
        skillId: 'witch_ritual_end',
        x: witch.witchRitualX,
        z: witch.witchRitualZ,
      });
    }
  }

  private tryUseUltimate(fighter: FighterState): void {
    const warrior = getWarriorDefinition(fighter.warriorId);
    if (
      fighter.ultCooldown > 0 ||
      warrior.ultimate.enabled === false ||
      fighter.demzoGulpingSunray ||
      fighter.statuses.stunned > 0 ||
      this.skillEntities.hasCastLock(fighter.id) ||
      isUltActive(
        fighter,
        warrior,
        this.skillEntities.exportEntitiesSnapshot(),
        this.skillEntities.buildFighterHookSummary(fighter.id),
      )
    ) {
      return;
    }
    if (warrior.onUseUltimate(fighter, this)) {
      if (!warrior.ultimate.cooldownOnEnd) {
        fighter.ultCooldown = fighter.ultMaxCooldown;
      }
      this.noteSkillCast(fighter, 'e');
    }
  }

  private updateProjectiles(dt: number): void {
    const initialCount = this.state.projectiles.length;
    const activeProjectiles: Projectile[] = [];

    for (let projIdx = 0; projIdx < initialCount; projIdx++) {
      const proj = this.state.projectiles[projIdx];
      if (this.state.status !== 'playing') {
        activeProjectiles.push(proj);
        continue;
      }
      proj.age += dt;
      if (proj.tickTimer !== undefined) proj.tickTimer = Math.max(0, proj.tickTimer - dt);
      if (proj.wallTickTimer !== undefined) proj.wallTickTimer = Math.max(0, proj.wallTickTimer - dt);

      if (proj.isStuckSword) {
        // Planted sword: ground hazard whose duration counts down while planted
        proj.groundTimer = (proj.groundTimer ?? 0) - dt;
        if (proj.groundTimer <= 0) continue;
      } else if (proj.stuckWallId !== undefined) {
        // GK Sword stuck in a Bone Wall: pause remaining ground/planted duration and apply DPS ticks.
        const wall = this.state.boneWalls.find(
          (bw) => bw.active && bw.id === proj.stuckWallId,
        );
        if (!wall) {
          if (this.releaseSwordFromWall(proj)) {
            activeProjectiles.push(proj);
          }
          continue;
        }
        // Enemy Skeletons touching the wall-stuck GK Sword go straight to heaven
        const swordTargetTeam: Team = proj.ownerTeam === 0 ? 1 : 0;
        for (const skel of this.state.skeletons) {
          if (!skel.active || skel.ownerTeam !== swordTargetTeam) continue;
          if (this.projectileTouches(proj, skel.x, skel.z, skel.radius)) {
            this.ascendSkeleton(skel);
          }
        }
        if ((proj.tickTimer ?? 0) <= 1e-6) {
          if (this.hitGuard.tryAcquire(this.state.tick, proj.id, wall.id, 'sword_wall_tick')) {
            proj.tickTimer = GK_SWORD_TICK_SEC;
            this.hitBoneWall(wall, 1, false);
          }
        }
        // If hitBoneWall broke the wall, releaseSwordsStuckToWall already restored flight or marked despawn.
        if (proj.stuckWallId === undefined && (proj.groundTimer ?? GK_SWORD_GROUND_SEC) <= 1e-6) {
          continue;
        }
        activeProjectiles.push(proj);
        continue;
      } else {
        // Skelly Belly's Requiem: a shot of his side flies REQUIEM_SKELETON_SPEED_MULT times as fast (set
        // before the wind reads its speed, so a Solar Wind slows the boosted speed and hands it back)
        this.applyRequiemShotBoost(proj, dt);
        // Shrunk past the burn threshold by a Solar Wind: burned up, gone. A Skeleton Ball (slowed, bent
        // out and shrinking in the wind like any ball) burns away around its rider, who pops out right
        // there as its Skeleton, full size: the shrink only ever took the ball. A Requiem-boosted shot
        // of Skelly Belly's side leaves its Skeleton there the same way (endRequiemShot)
        if (this.applySolarWind(proj, dt)) {
          if (proj.isBurntShrapnel) {
            continue;
          }
          if (proj.isSkeletonBall) {
            if (!this.ballLeavesSkeleton(proj)) continue;
            const skel = this.burstSkeletonBall(proj, proj.x, proj.z, 'solar_wind');
            // Prevent the Skeleton popped out by this burn from immediately self-triggering
            // the 'solar_wind_w' orb that this very burn just created on the next tick
            const sun =
              proj.windInterceptedBy !== undefined
                ? this.state.fighters[proj.windInterceptedBy]
                : this.state.fighters[proj.ownerTeam === 0 ? 1 : 0];
            if (sun && sun.sunWindArmed) skel.windInterceptedBy = sun.id;
          } else {
            this.endRequiemShot(proj, 'solar_wind', proj.x, proj.z);
          }
          continue;
        }
        // Homing Ball, retired (its flight kept commented, not deleted, so it can be restored):
        // if (proj.homingPhase) this.steerHoming(proj, dt);
        // An enemy slow field it is flying through (a SkillEntity with `data.slowFieldMult` below 1;
        // the retired Fartboy cloud was one, none is live now) slows this step's travel only: its
        // velocity is never touched, so it is back to full speed the step it leaves. A Hellfire column
        // stuck pushing against a standing enemy Bone Wall also creeps very slowly until the wall
        // breaks or the column extinguishes itself.
        let moveDt =
          dt * this.skillEntities.enemySlowFieldMultiplier(proj.ownerTeam, proj.x, proj.z, proj.radius, proj.halfWidth);
        if (getAbilityId(proj) === 'hellfire' && this.hellfireStuckOnBoneWall(proj)) {
          moveDt *= HELLFIRE_WALL_SLOW_MULT;
        }
        // Sun fixed curveball slingshot: smoothly bend velocity inward across the initial curve window,
        // then lock the velocity vector straight for the closing stretch (no late-flight homing).
        let postHalfCurveAngle = 0;
        if (proj.curveRemaining !== undefined && proj.curveRemaining > 1e-6 && proj.curveRate) {
          const stepCurve = Math.min(moveDt, proj.curveRemaining);
          const halfAngle = proj.curveRate * stepCurve * 0.5;
          const curSpeed = Math.hypot(proj.vx, proj.vz);
          if (curSpeed > 1e-6) {
            const fwd = proj.vz < 0 ? -1 : 1;
            const curAngle = Math.atan2(proj.vx, Math.abs(proj.vz));
            const midAngle = curAngle + halfAngle;
            proj.vx = Math.sin(midAngle) * curSpeed;
            proj.vz = fwd * Math.cos(midAngle) * curSpeed;
            postHalfCurveAngle = halfAngle;
          }
          proj.curveRemaining = Math.max(0, proj.curveRemaining - stepCurve);
        }
        proj.x += proj.vx * moveDt;
        // if (proj.homingPhase) {
        //   proj.x = clamp(proj.x, -ARENA_HALF_WIDTH + proj.radius, ARENA_HALF_WIDTH - proj.radius);
        //   // A Homing Ball running sideways along the midline is gone when it hits the side wall
        //   if (proj.homingPhase === 'sideways' && Math.abs(proj.x) >= ARENA_HALF_WIDTH - proj.radius - 1e-6) {
        //     this.emit({ type: 'wall_bounce', team: proj.ownerTeam, x: proj.x, z: proj.z });
        //     continue;
        //   }
        // }
        proj.z += proj.vz * moveDt;
        if (postHalfCurveAngle !== 0) {
          const curSpeed = Math.hypot(proj.vx, proj.vz);
          if (curSpeed > 1e-6) {
            const fwd = proj.vz < 0 ? -1 : 1;
            const midAngle = Math.atan2(proj.vx, Math.abs(proj.vz));
            const endAngle = midAngle + postHalfCurveAngle;
            proj.vx = Math.sin(endAngle) * curSpeed;
            proj.vz = fwd * Math.cos(endAngle) * curSpeed;
          }
        }
        if (proj.spreadLane !== undefined) this.updateHellfireSpread(proj, moveDt);
        if (proj.isBurntShrapnel) {
          const stepDist = Math.hypot(proj.vx * moveDt, proj.vz * moveDt);
          if (proj.shrapnelRemainingRange !== undefined) {
            proj.shrapnelRemainingRange -= stepDist;
            if (proj.shrapnelRemainingRange <= 1e-6) continue;
          }
          const ricocheting = (proj.flickBounces ?? 0) > 0 && !proj.noWallBounce;
          if (
            (!ricocheting && Math.abs(proj.x) >= this.court.halfWidth - proj.radius && Math.sign(proj.x) === Math.sign(proj.vx)) ||
            (Math.abs(proj.z) >= this.court.halfLength - proj.radius && Math.sign(proj.z) === Math.sign(proj.vz))
          ) {
            continue;
          }
        }
        if (this.isShatteringSolarOrb(proj)) {
          const ricocheting = (proj.flickBounces ?? 0) > 0 && !proj.noWallBounce;
          if (
            !ricocheting &&
            Math.abs(proj.x) >= this.court.halfWidth - proj.radius &&
            Math.sign(proj.x) === Math.sign(proj.vx)
          ) {
            const wallX = Math.sign(proj.x) * (this.court.halfWidth - proj.radius);
            this.endRequiemShot(proj, 'side_wall', wallX, proj.z);
            this.shatterBurntSolarOrb(proj, wallX, proj.z, 'side_wall');
            continue;
          }
          if (Math.abs(proj.z) >= this.court.halfLength - proj.radius && Math.sign(proj.z) === Math.sign(proj.vz)) {
            const wallZ = Math.sign(proj.z) * (this.court.halfLength - proj.radius);
            this.endRequiemShot(proj, 'back_wall', proj.x, wallZ);
            this.shatterBurntSolarOrb(proj, proj.x, wallZ, 'back_wall');
            continue;
          }
        }
        if (proj.isSkeletonBall) {
          // Side wall: shatters as on a back wall, no Skeleton (its skull hops the shorter non-back-wall range).
          // Once a Divine Aegis has parried it, God's Knight owns the ball (never its Skeleton): it ricochets
          // off the side walls below like any parried ball while its ricochets last, and only then shatters
          const ricocheting = (proj.flickBounces ?? 0) > 0 && !proj.noWallBounce;
          if (
            !ricocheting &&
            Math.abs(proj.x) >= this.court.halfWidth - proj.radius &&
            Math.sign(proj.x) === Math.sign(proj.vx)
          ) {
            this.shatterSkeletonBall(proj, 'side');
            continue;
          }
          // Back wall (the far one, or its thrower's own once sent back): shatters, no Skeleton
          if (Math.abs(proj.z) >= this.court.halfLength - proj.radius && Math.sign(proj.z) === Math.sign(proj.vz)) {
            this.shatterSkeletonBall(proj, 'back');
            continue;
          }
        }
        // Flicked / Aegis-parried balls ricochet off the side walls
        if (proj.flickBounces && !proj.noWallBounce) {
          const limit = this.court.halfWidth - (proj.halfWidth ?? proj.radius);
          if (Math.abs(proj.x) > limit && Math.sign(proj.x) === Math.sign(proj.vx)) {
            proj.x = Math.sign(proj.x) * limit;
            proj.vx = -proj.vx;
            // In a Solar Wind: it bends the ball on its way off the wall, never back into it
            if (proj.windSide !== undefined) proj.windSide = proj.windSide === 1 ? -1 : 1;
            proj.flickBounces -= 1;
            this.emit({ type: 'wall_bounce', team: proj.ownerTeam, x: proj.x, z: proj.z });
          }
        }
        // Smoothly settle mid-air throws toward standard court flight height
        proj.y += (PROJECTILE_SPAWN_Y - proj.y) * Math.min(1, dt * 7);

        // Sacred Sword plants itself just past the far baseline if a plant & duration remain
        const swordStickZ = gkSwordStickZ(this.court);
        if (
          proj.isSword &&
          (proj.remainingPlants ?? 1) > 0 &&
          (proj.groundTimer ?? GK_SWORD_GROUND_SEC) > 1e-6 &&
          Math.abs(proj.z) >= swordStickZ &&
          Math.sign(proj.z) === Math.sign(proj.vz)
        ) {
          proj.z = Math.sign(proj.z) * swordStickZ;
          proj.vx = 0;
          proj.vz = 0;
          proj.isStuckSword = true;
          proj.quickStepped = false;
          delete proj.quickSteppedBy;
          delete proj.quickSteppedBy2;
          proj.remainingPlants = Math.max(0, (proj.remainingPlants ?? 1) - 1);
          proj.groundTimer = proj.groundTimer ?? GK_SWORD_GROUND_SEC;
          // Planted: only the tick DPS hazard is left (the flight hit is spent)
          proj.damage = GK_SWORD_TICK_DAMAGE;
          // ...and a planted attack of its side: under a Skelly Belly teammate's Requiem it can be his side's
          // spawner (updateRequiemSpawner). The plant itself is no end: it pays no Requiem payout
          // (endRequiemShot), now or when it expires
          this.emit({ type: 'sword_stuck', team: proj.ownerTeam, x: proj.x, z: proj.z });
        }
      }

      if (Math.abs(proj.z) > this.court.halfLength + 0.85 || Math.abs(proj.x) > this.court.halfWidth + 1.2) {
        // Out through a back wall (or clipping a side one): a Requiem-boosted shot of Skelly Belly's side
        // leaves a Skull Marker there (endRequiemShot)
        const offBackWall = Math.abs(proj.z) > this.court.halfLength + 0.85;
        this.endRequiemShot(proj, offBackWall ? 'back_wall' : 'side_wall', proj.x, proj.z);
        if (offBackWall && proj.leavesMud) this.spawnMudPuddle(proj, proj.x, proj.z);
        continue;
      }

      const targetTeam: Team = proj.ownerTeam === 0 ? 1 : 0;
      // 2v2: the enemy nearest the shot (its stealth reveals on them; every enemy is checked for hits)
      const target =
        this.state.fighters.length > 2
          ? (nearestLivingEnemy(this.state.fighters, proj.ownerTeam, proj.x, proj.z) ?? this.state.fighters[targetTeam])
          : this.state.fighters[targetTeam];
      const abilityId = getAbilityId(proj);
      const isHellfire = abilityId === 'hellfire';
      const isSword = abilityId === 'gk_sword';

      if (proj.isStealthEyeball) this.updateEyeballStealth(proj, target, dt);

      // Bone Wall collision (hit-based BONE_WALL_MAX_HITS barrier; shots worth 2+ hits—Sacred Sword, raging boulder,
      // Fused Orb—punch through a 2-hit wall reduced; Hellfire ticks 1 hit per HELLFIRE_TICK_SEC while creeping slowly)
      const wallHitPower = boneWallHitPower(proj);
      const isFusedOrb = proj.counterOrbOrigin === 'fused';
      const isBigShot = isSword || (!isHellfire && (proj.isUltimate === true || proj.winionTough === true));
      let blockingWall: BoneWall | null = null;
      let wallStopsProjectile = false;
      if (!proj.isStuckSword && proj.stuckWallId === undefined) {
        for (const bw of this.state.boneWalls) {
          if (!bw.active || bw.ownerTeam !== targetTeam || proj.boneWallPassedId === bw.id) continue;
          const projHalfW = proj.halfWidth ?? proj.radius;
          if (this.boneWallHitsPoint(bw, proj.x, proj.z, projHalfW, proj.radius)) {
            blockingWall = bw;
            if (isHellfire) {
              // Stuck pushing against the wall until the tick that breaks it (and only if Hellfire survives that tick)
              wallStopsProjectile =
                (proj.wallTickTimer ?? 0) > 1e-6 ||
                bw.hitsLeft > 1 ||
                (proj.winionsDestroyed ?? 0) + 1 >= HELLFIRE_GUARD_ABSORB;
            } else if (isBigShot) {
              // Punches through on the breaking hit (worth 2 hits), unless hits remain or this is the guard that absorbs it (ULT_WINION_ABSORB)
              wallStopsProjectile = bw.hitsLeft > wallHitPower || (proj.winionsDestroyed ?? 0) + 1 >= ULT_WINION_ABSORB;
            } else if (isFusedOrb) {
              // Punches through on its first guard when it breaks the wall (worth 2 hits); shatters on a 2nd guard or surviving wall
              wallStopsProjectile = bw.hitsLeft > wallHitPower || proj.fusedGuardPierced === true;
            } else {
              // Hit-based Bone Wall: absorbs every non-exempt projectile regardless of damage
              wallStopsProjectile = true;
            }
            break;
          }
        }
      }

      // Enemy Skeletons die in 1 hit to any enemy projectile / hazard WITHOUT blocking or stopping it
      // (a skeleton standing behind a Bone Wall that stops this projectile on this tick is shielded).
      // GK Sword passing through alive skeletons sends them straight to heaven.
      // Burnt Solar Orb shrapnel chunks pass over 1 HP skeletons harmlessly (kit-economy guardrail).
      const travelDirZ = Math.sign(proj.vz);
      if (!proj.isBurntShrapnel) {
        for (const skel of this.state.skeletons) {
          if (!skel.active || skel.ownerTeam !== targetTeam) continue;
          if (blockingWall && wallStopsProjectile && travelDirZ !== 0 && (skel.z - blockingWall.z) * travelDirZ > 0.05) {
            continue;
          }
          // PROJECTILE CLASHING DISABLED (see SKELLY_BALL_CLASH_BOUNCE_MIN): no shot is spared any more
          // (sparedProjId stays 0, kept in the state and snapshots for shape).
          // // The shot that burst its Skeleton Ball open in a clash flies on through it
          // if (skel.sparedProjId === proj.id) continue;
          if (this.projectileTouches(proj, skel.x, skel.z, skel.radius)) {
            if (isSword) this.ascendSkeleton(skel);
            else this.killSkeleton(skel);
          }
        }
      }

      if (blockingWall) {
        if (proj.isBurntShrapnel) {
          // Kit-economy guardrail: shrapnel crumbles harmlessly against non-reflect Bone Walls without popping them
          continue;
        }
        const hitZ = blockingWall.z - Math.sign(proj.vz || 1) * blockingWall.halfDepth;
        if (isHellfire) {
          // DPS exemption: Hellfire ticks once every HELLFIRE_TICK_SEC (1 hit/tick), creeping very slowly
          // while stuck against a surviving wall until the wall breaks or Hellfire extinguishes itself on
          // the HELLFIRE_GUARD_ABSORB-th guard hit (shrinking each tick, damage-reduction immune). The
          // contact ignites the wall so it burns on if Hellfire extinguishes before breaking it.
          if (this.isSubSkillEnabled(ownerSlotOf(proj), 'demzo_firestorm_burn')) blockingWall.hellfireContactTick = this.state.tick;
          if ((proj.wallTickTimer ?? 0) <= 1e-6) {
            if (this.hitGuard.tryAcquire(this.state.tick, proj.id, blockingWall.id, 'hellfire_wall_tick')) {
              this.state.impacts.push({
                id: this.state.nextEntityId++,
                x: clamp(proj.x, blockingWall.x - blockingWall.halfWidth, blockingWall.x + blockingWall.halfWidth),
                y: PROJECTILE_SPAWN_Y,
                z: hitZ,
                team: proj.ownerTeam,
                timer: IMPACT_EFFECT_DURATION_SEC,
                maxTimer: IMPACT_EFFECT_DURATION_SEC,
              });
              this.hitBoneWall(blockingWall, 1, false);
              // Centralized immunity hooks: Hellfire is damage-reduction immune, NOT size-reduction immune.
              applyProjectileDamageReduction(proj, 0.5);
              const oldRadius = proj.radius;
              if (this.hitGuard.tryAcquire(this.state.tick, proj.id, blockingWall.id, 'shrink')) {
                applyProjectileSizeReduction(proj, HELLFIRE_GUARD_SHRINK_MULT);
              }
              // Keep the flame's front edge pressed against a surviving wall so shrinking never pulls it out of contact
              if (blockingWall.active && proj.radius < oldRadius) {
                const dirZ = Math.sign(proj.vz || 1);
                const wallFrontZ = blockingWall.z - dirZ * blockingWall.halfDepth;
                const gap = (wallFrontZ - (proj.z + dirZ * proj.radius)) * dirZ;
                if (gap > -0.02) {
                  const shift = Math.min(oldRadius - proj.radius, gap + 0.02);
                  if (shift > 0) proj.z += dirZ * shift;
                }
              }
              proj.winionsDestroyed = (proj.winionsDestroyed ?? 0) + 1;
              proj.wallTickTimer = HELLFIRE_TICK_SEC;
              if (proj.winionsDestroyed >= HELLFIRE_GUARD_ABSORB) {
                // Flamed out on the bones (its ticks before this one paid nothing): a Requiem-boosted
                // column's Skeleton is knocked back off their face, as a Skeleton Ball would be
                const frontZ = blockingWall.z - Math.sign(proj.vz || 1) * (blockingWall.halfDepth + SKELETON_RADIUS);
                const frontX = clamp(proj.x, blockingWall.x - blockingWall.halfWidth, blockingWall.x + blockingWall.halfWidth);
                this.endRequiemShot(proj, 'bone_wall', frontX, frontZ);
                continue;
              }
            }
          }
        } else if (isBigShot) {
          // The Sacred Sword or a raging boulder: worth 2 hits on a Bone Wall. Breaking the wall, it punches
          // straight through worn down as by a Mr. Eyeball: smaller (ULT_WINION_SHRINK_MULT) and at half damage
          // (never the sword's, which is immune). The wall counts as one of the ULT_WINION_ABSORB guards that
          // absorb it. If hits still remain on a >2-hit wall, the sword sticks and ticks 1 hit per GK_SWORD_TICK_SEC,
          // and a boulder is stopped.
          if (this.hitGuard.tryAcquire(this.state.tick, proj.id, blockingWall.id, 'wall_hit')) {
            this.state.impacts.push({
              id: this.state.nextEntityId++,
              x: clamp(proj.x, blockingWall.x - blockingWall.halfWidth, blockingWall.x + blockingWall.halfWidth),
              y: PROJECTILE_SPAWN_Y,
              z: hitZ,
              team: proj.ownerTeam,
              timer: IMPACT_EFFECT_DURATION_SEC,
              maxTimer: IMPACT_EFFECT_DURATION_SEC,
            });
            applyProjectileDamageReduction(proj, 0.5);
            applyProjectileSizeReduction(proj, ULT_WINION_SHRINK_MULT);
            this.hitBoneWall(blockingWall, wallHitPower);
            proj.winionsDestroyed = (proj.winionsDestroyed ?? 0) + 1;
            if (proj.winionsDestroyed >= ULT_WINION_ABSORB || (blockingWall.active && !isSword)) {
              // Absorbed on the bones: a boosted shot's Skeleton and a boulder's mud land at their face
              const frontZ = blockingWall.z - Math.sign(proj.vz || 1) * (blockingWall.halfDepth + SKELETON_RADIUS);
              const frontX = clamp(proj.x, blockingWall.x - blockingWall.halfWidth, blockingWall.x + blockingWall.halfWidth);
              this.endRequiemShot(proj, 'bone_wall', frontX, frontZ);
              if (proj.leavesMud) this.spawnMudPuddle(proj, frontX, hitZ);
              continue;
            }
            if (blockingWall.active) {
              proj.stuckWallId = blockingWall.id;
              proj.savedVx = proj.vx;
              proj.savedVz = proj.vz;
              proj.vx = 0;
              proj.vz = 0;
              proj.groundTimer = proj.groundTimer ?? GK_SWORD_GROUND_SEC;
              proj.remainingPlants = proj.remainingPlants ?? 1;
              proj.tickTimer = GK_SWORD_TICK_SEC;
              this.emit({ type: 'sword_stuck', team: proj.ownerTeam, x: proj.x, z: proj.z });
              activeProjectiles.push(proj);
              continue;
            }
            // Wall broke on impact: on it flies
            proj.boneWallPassedId = blockingWall.id;
          }
        } else if (isFusedOrb) {
          // Fused Orb: worth 2 hits on a Bone Wall. On its first guard it breaks a 2-hit wall and punches
          // straight through with reduced size & damage (without shattering); on its second guard (or if a
          // wall somehow survives) it is stopped and shatters forward into volcanic shrapnel chunks.
          if (this.hitGuard.tryAcquire(this.state.tick, proj.id, blockingWall.id, 'wall_hit')) {
            this.state.impacts.push({
              id: this.state.nextEntityId++,
              x: clamp(proj.x, blockingWall.x - blockingWall.halfWidth, blockingWall.x + blockingWall.halfWidth),
              y: PROJECTILE_SPAWN_Y,
              z: hitZ,
              team: proj.ownerTeam,
              timer: IMPACT_EFFECT_DURATION_SEC,
              maxTimer: IMPACT_EFFECT_DURATION_SEC,
            });
            this.hitBoneWall(blockingWall, wallHitPower);
            if (!proj.fusedGuardPierced && !blockingWall.active) {
              applyProjectileDamageReduction(proj, 0.5);
              applyProjectileSizeReduction(proj, ULT_WINION_SHRINK_MULT);
              proj.fusedGuardPierced = true;
              proj.boneWallPassedId = blockingWall.id;
            } else {
              const frontZ = blockingWall.z - Math.sign(proj.vz || 1) * (blockingWall.halfDepth + SKELETON_RADIUS);
              const frontX = clamp(proj.x, blockingWall.x - blockingWall.halfWidth, blockingWall.x + blockingWall.halfWidth);
              this.endRequiemShot(proj, 'bone_wall', frontX, frontZ);
              this.shatterBurntSolarOrb(proj, frontX, hitZ, 'blocker');
              continue;
            }
          }
        } else {
          // Standard / non-exempt projectile vs hit-based Bone Wall:
          // Every hit removes 1 hit regardless of damage and the projectile is completely absorbed.
          if (this.hitGuard.tryAcquire(this.state.tick, proj.id, blockingWall.id, 'wall_hit')) {
            const wallHitX = clamp(proj.x, blockingWall.x - blockingWall.halfWidth, blockingWall.x + blockingWall.halfWidth);
            this.state.impacts.push({
              id: this.state.nextEntityId++,
              x: wallHitX,
              y: PROJECTILE_SPAWN_Y,
              z: hitZ,
              team: proj.ownerTeam,
              timer: IMPACT_EFFECT_DURATION_SEC,
              maxTimer: IMPACT_EFFECT_DURATION_SEC,
              ...(proj.isInk ? { isInk: true } : {}),
            });
            const nextWallInk = proj.isInk ? Math.min(INK_MAX_STACKS, blockingWall.inkStacks + 1) : 0;
            this.hitBoneWall(blockingWall, wallHitPower);
            // An Ink glob splashes a surviving wall (cosmetic ink blobs) and emits a splatter burst
            if (proj.isInk) {
              if (blockingWall.active) blockingWall.inkStacks = nextWallInk;
              this.emit({
                type: 'ink_splat',
                x: wallHitX,
                z: hitZ,
                stacks: nextWallInk,
                targetKind: 'wall',
              });
            }
            // Stopped by the bones: a Skeleton Ball is knocked back off their face, bursting open
            // where it lands, and so is a Requiem-boosted shot's Skeleton
            const frontZ = blockingWall.z - Math.sign(proj.vz || 1) * (blockingWall.halfDepth + SKELETON_RADIUS);
            const frontX = wallHitX;
            if (proj.isSkeletonBall) this.bounceSkeletonBall(proj, frontX, frontZ, 'bone_wall');
            else this.endRequiemShot(proj, 'bone_wall', frontX, frontZ);
            // A Burnt Solar Orb shatters forward off the Bone Wall into volcanic shrapnel chunks
            if (this.isShatteringSolarOrb(proj)) this.shatterBurntSolarOrb(proj, frontX, hitZ, 'blocker');
            continue;
          }
        }
      }

      // An enemy Winion bodyguards its Witch: it absorbs the first BASIC attack that touches
      // it and dies (balls, Hex Bolts...). Ultimate-class shots (Hellfire, a raging Boar's
      // boulder) and Winion-tough ones (the Sacred Sword, the Homing Ball) kill each Winion they
      // touch and fly straight on; mitigation hooks enforce centralized damage/size reduction immunities.
      let absorbed = false;
      for (const guard of this.state.winions) {
        if (!guard.active || guard.ownerTeam !== targetTeam) continue;
        if (!this.projectileTouches(proj, guard.x, guard.z, guard.radius)) continue;
        if (proj.isBurntShrapnel) {
          // Kit-economy guardrail: shrapnel crumbles harmlessly against non-reflect blockers without killing Mr. Eyeball
          absorbed = true;
          break;
        }
        if (!this.hitGuard.tryAcquire(this.state.tick, proj.id, guard.id, 'winion_hit')) continue;
        this.killWinion(guard);
        // Eaten by the Mr. Eyeball: a Skeleton Ball is knocked back off the front of where it stood,
        // bursting open where it lands, and so is a Requiem-boosted shot's Skeleton
        const guardFrontZ = guard.z - Math.sign(proj.vz || 1) * (guard.radius + SKELETON_RADIUS);
        if (proj.counterOrbOrigin === 'fused' && !proj.fusedGuardPierced) {
          // A Fused Orb pops its first Mr. Eyeball and keeps flying at full size and damage
          proj.fusedGuardPierced = true;
          continue;
        }
        if (!proj.isUltimate && !proj.winionTough) {
          absorbed = true;
          if (proj.isInk) {
            this.emit({
              type: 'ink_splat',
              x: guard.x,
              z: guard.z,
              stacks: 1,
              targetKind: 'other',
            });
          }
          if (proj.isSkeletonBall) this.bounceSkeletonBall(proj, guard.x, guardFrontZ, 'winion');
          else this.endRequiemShot(proj, 'winion', guard.x, guardFrontZ);
          if (this.isShatteringSolarOrb(proj)) this.shatterBurntSolarOrb(proj, guard.x, guard.z, 'blocker');
          if (proj.leavesMud) this.spawnMudPuddle(proj, guard.x, guard.z);
          break;
        }
        const killed = (proj.winionsDestroyed ?? 0) + 1;
        proj.winionsDestroyed = killed;
        const guardAbsorb = isHellfire ? HELLFIRE_GUARD_ABSORB : ULT_WINION_ABSORB;
        if (killed >= guardAbsorb) {
          // Worn down on its last Mr. Eyeball (the ones it burned through before paid nothing)
          absorbed = true;
          this.endRequiemShot(proj, 'winion', guard.x, guardFrontZ);
          // A raging boulder splashes where the Winion that stopped it stood
          if (proj.leavesMud) this.spawnMudPuddle(proj, guard.x, guard.z);
          break;
        }
        // Centralized immunity-checked mitigation (hellfire & gk_sword exempt from dmg reduction, not from size reduction)
        if (this.hitGuard.tryAcquire(this.state.tick, proj.id, guard.id, 'damage')) {
          applyProjectileDamageReduction(proj, 0.5);
        }
        const shrinkMult = isHellfire ? HELLFIRE_GUARD_SHRINK_MULT : ULT_WINION_SHRINK_MULT;
        if (this.hitGuard.tryAcquire(this.state.tick, proj.id, guard.id, 'shrink')) {
          applyProjectileSizeReduction(proj, shrinkMult);
        }
      }
      if (absorbed) continue;
      if (this.state.fighters.length > 2) {
        if (this.resolveTeamProjectileHits(proj)) activeProjectiles.push(proj);
        continue;
      }
      const contact = this.projectileMeetsFighter(proj, target, false);
      if (contact !== 'dropped' && contact !== 'hit') activeProjectiles.push(proj);

    }

    // Preserve projectiles spawned mid-loop (e.g., Burnt Solar Orb on-impact shrapnel chunks)
    for (let projIdx = initialCount; projIdx < this.state.projectiles.length; projIdx++) {
      activeProjectiles.push(this.state.projectiles[projIdx]);
    }
    this.state.projectiles = activeProjectiles;
    // PROJECTILE CLASHING DISABLED (see SKELLY_BALL_CLASH_BOUNCE_MIN): a Skeleton Ball passes straight
    // through enemy projectiles like every other shot
    // this.resolveSkeletonBallClashes();
  }

  // PROJECTILE CLASHING DISABLED (kept commented, not deleted, in case it returns): in Standard's
  // auto-fire an enemy shot intercepted nearly every Skeleton Ball for 0 hero damage while flying on
  // unimpeded. See SKELLY_BALL_CLASH_BOUNCE_MIN.
  // /**
  //  * Skeleton Balls clashing with enemy projectiles, at this tick's positions (after every flight and
  //  * hit): the ball cracks open at the clash point, its Skeleton popping 0-1 forward (bounceSkeletonBall)
  //  * and landing there,
  //  * while the enemy projectile flies on unharmed (never blocked, slowed or used up) and passes through
  //  * that Skeleton without killing it (every other attack still does). Two Skeleton Balls of opposite
  //  * sides both crack open, their Skeletons popping forward past each other.
  //  * A planted (or Bone-Wall-stuck) Sacred Sword is not in flight and never clashes.
  //  */
  // private resolveSkeletonBallClashes(): void {
  //   if (this.state.status !== 'playing') return;
  //   const list = this.state.projectiles;
  //   let burst: Set<Projectile> | null = null;
  //   for (const ball of list) {
  //     if (!ball.isSkeletonBall || burst?.has(ball)) continue;
  //     for (const other of list) {
  //       if (other === ball || other.ownerTeam === ball.ownerTeam || burst?.has(other)) continue;
  //       if (other.isStuckSword || other.stuckWallId !== undefined) continue;
  //       if (!this.projectileTouches(other, ball.x, ball.z, ball.radius)) continue;
  //       burst ??= new Set<Projectile>();
  //       burst.add(ball);
  //       this.bounceSkeletonBall(ball, ball.x, ball.z, 'clash', other.id);
  //       if (other.isSkeletonBall) {
  //         burst.add(other);
  //         this.bounceSkeletonBall(other, other.x, other.z, 'clash', ball.id);
  //       }
  //       break;
  //     }
  //   }
  //   if (burst) {
  //     const spent = burst;
  //     this.state.projectiles = list.filter((p) => !spent.has(p));
  //   }
  // }

  /**
   * A flying shot meets one enemy fighter, after their side's Bone Walls, Skeletons and Winions had
   * their go: their Flick / Aegis, a dodge (a leap, an armed Quick Step), then the hit itself.
   * 'none' / 'dodged': it flies on untouched by them; 'kept': it stays in play and is done for this
   * tick (sent back, parried, waiting on its next damage tick); 'dropped': it is gone; 'hit': it
   * landed and is spent; 'hitKept': a persistent shot (Hellfire, a Sacred Sword) landed a tick and
   * stays. A 1v1 asks this once a tick; a 2v2 once for each enemy still standing (see
   * resolveTeamProjectileHits), with `spent` set once the shot has landed on a teammate this tick.
   */
  private projectileMeetsFighter(
    proj: Projectile,
    target: FighterState,
    spent: boolean,
  ): 'none' | 'dodged' | 'kept' | 'dropped' | 'hit' | 'hitKept' {
    // Struck-fighter immunity: shrapnel spawned by a Burnt Solar Orb hitting this fighter cannot shotgun them
    if (proj.isBurntShrapnel && proj.shrapnelImmuneSlot === target.id) {
      return 'none';
    }
    const dx = proj.x - target.x;
    const dz = proj.z - target.z;
    const hitRadius = proj.radius + target.radius;
    // Hellfire walls use a wide box; everything else is a circle
    const overlapsWarrior =
      proj.halfWidth !== undefined
        ? Math.abs(dx) <= proj.halfWidth + target.radius && Math.abs(dz) <= hitRadius
        : dx * dx + dz * dz <= hitRadius * hitRadius;

    // Legacy bridge: test flying projectile against active enemy `blocker` / `reflector` SkillEntities
    // at their own world transform and hitbox (allowing configurable offsetDistance & activeZoneRadius).
    // A ball an armed Quick Step dodged flies on past him; once it is clear of him (behind him, or a
    // planted hazard he has left) it is a live ball again
    // (2v2: only the fighter(s) who stepped away from it are clear of it)
    const steppedAway = hasQuickSteppedShot(proj, target.id);
    if (steppedAway && !overlapsWarrior) {
      const moving = Math.abs(proj.vz) > 1e-6;
      if (!moving || (proj.z - target.z) * Math.sign(proj.vz) > hitRadius) {
        if (proj.quickSteppedBy === target.id) {
          if (proj.quickSteppedBy2 !== undefined) {
            proj.quickSteppedBy = proj.quickSteppedBy2;
            delete proj.quickSteppedBy2;
          } else {
            proj.quickStepped = false;
            delete proj.quickSteppedBy;
          }
        } else if (proj.quickSteppedBy2 === target.id) {
          delete proj.quickSteppedBy2;
        } else {
          proj.quickStepped = false;
          delete proj.quickSteppedBy;
        }
      }
    }
    // Quick Step: an armed one (or 2v2 ally borrowed one) is set off by this very ball touching them (never unblockables)
    const targetInvuln =
      this.isInvulnerable(target) ||
      hasQuickSteppedShot(proj, target.id) ||
      (overlapsWarrior && this.quickStepsAway(target, !quickStepDodgesShot(proj), [proj]));
    const blockerEntity = !proj.isStuckSword
      ? this.skillEntities.findActiveByOwnerAndTag(target.id, 'blocker')
      : undefined;
    const liveReflector = !proj.isStuckSword
      ? this.skillEntities.findActiveByOwnerAndTag(target.id, 'reflector')
      : undefined;
    const reflectorEntity = liveReflector && isFlickWindowLive(liveReflector) ? liveReflector : undefined;

    const projHitsSkillEntity = (se: SkillEntity | undefined): boolean => {
      if (!se) return false;
      // If owner is invulnerable (airborne leap) and projectile overlaps owner at zero offset, dodge takes priority
      if (targetInvuln && overlapsWarrior && (se.anchor.offsetDistance ?? DIVINE_AEGIS_TUNING.offsetDistance) === 0) {
        return false;
      }
      return proj.halfWidth !== undefined
        ? hitboxHitsRect(se.position.x, se.position.z, se.angle, se.hitbox, proj.x, proj.z, proj.halfWidth, proj.radius)
        : hitboxHitsCircle(se.position.x, se.position.z, se.angle, se.hitbox, proj.x, proj.z, proj.radius);
    };

    const hitsBlocker = projHitsSkillEntity(blockerEntity);
    const hitsReflector = projHitsSkillEntity(reflectorEntity);
    // A shot already spent on this fighter's teammate this tick (2v2) only lands on bodies: a raised
    // defense covers its owner from it, but never sends it back
    if (spent && (hitsBlocker || hitsReflector)) return 'none';

    if (!overlapsWarrior && !hitsBlocker && !hitsReflector) {
      return 'none';
    }

    // Active `reflector` SkillEntity (Flick): bat the first flying projectile at the opponent
    if (hitsReflector && reflectorEntity && !isReflectImmune(proj)) {
      const projKey = `proj:${proj.id}`;
      if (!reflectorEntity.hitTargetIds.has(projKey) && this.hitGuard.tryAcquire(this.state.tick, proj.id, reflectorEntity.id, 'reflect')) {
        reflectorEntity.hitTargetIds.add(projKey);
        if (!this.isSubSkillEnabled(target.id, 'hentopius_flick_reflect')) {
          this.flickOnlyBlocks(proj, target, reflectorEntity);
          return 'dropped';
        }
        // Contact-point reflection + flash + hitstop (Flick stays live for the rest of its window)
        this.flickProjectile(proj, target, reflectorEntity);
        return 'kept';
      }
    }

    // Active `blocker` SkillEntity (Divine Aegis): parry the projectile (including Hellfire columns) diagonally across the court
    if (hitsBlocker && blockerEntity && !proj.unblockableByShield) {
      const projKey = `proj:${proj.id}`;
      if (!blockerEntity.hitTargetIds.has(projKey) && this.hitGuard.tryAcquire(this.state.tick, proj.id, blockerEntity.id, 'block')) {
        blockerEntity.hitTargetIds.add(projKey);
        // A Skeleton Ball too: parried back intact (no burst, no damage) as God's Knight's shot, free
        // to hit Skelly Belly; its Skeleton stays his (skeletonTeam is never touched). Hellfire columns
        // parry the same way (ownership flip, GK_DEFLECT_SPEED_MULT & parry angle, hit budget, Requiem
        // strip/boost, requiemSpawnUsed preserved).
        const reflects = this.isSubSkillEnabled(target.id, 'gk_aegis_reflect');
        if (reflects) {
          this.aegisParryProjectile(proj, target, blockerEntity.position.x);
          swingDivineAegisEntity(blockerEntity, proj.vx, proj.vz);
        } else this.touchHellfire(target, proj);
        recordDivineAegisBlock(blockerEntity, this);
        this.emit({ type: 'shield_deflect', team: target.team, x: proj.x, z: proj.z });
        return reflects ? 'kept' : 'dropped';
      }
    }

    if (!overlapsWarrior) {
      return 'none';
    }

    // A Boar on his Rage dash runs into it: parried as a Divine Aegis would (whatever that cannot parry,
    // or a shot already spent on his teammate this tick, only misses him), every one he meets
    if (isBoarRageDashing(target) && !spent && !proj.isStuckSword && !proj.unblockableByShield) {
      this.rageParryProjectile(proj, target);
      this.noteRageParry(target, proj.x, proj.z);
      return 'kept';
    }

    // Invulnerable / airborne fighters (e.g., Cat Leap) let balls fly straight underneath, and a ball
    // Fastboy's Quick Step blinked away from flies straight past him (no damage, knockback, slow or
    // stun; the Quick Step counted that dodge itself)
    if (targetInvuln) {
      if (!proj.dodgedBy) {
        proj.dodgedBy = true;
        target.dodgesCount += 1;
        this.healCatLeapDodge(target, `projectile:${proj.id}`);
        this.emit({ type: 'dodge', team: target.team, warriorId: target.warriorId, x: target.x, z: target.z });
      }
      return 'dodged';
    }

    const attacker = this.state.fighters[ownerSlotOf(proj)];
    const persistent = proj.pierce === true || proj.burnShared === true;

    // Persistent damage (Hellfire burn / Sacred Sword) only lands on its tick
    if (persistent) {
      const ready = proj.burnShared ? target.hellfireTickTimer <= 0 : (proj.tickTimer ?? 0) <= 0;
      if (!ready) return 'kept';
      if (!this.hitGuard.tryAcquire(this.state.tick, proj.id, target.id, 'damage')) return 'kept';
      if (proj.burnShared) target.hellfireTickTimer = HELLFIRE_TICK_SEC;
      else proj.tickTimer = GK_SWORD_TICK_SEC;
    } else if (!this.hitGuard.tryAcquire(this.state.tick, proj.id, target.id, 'damage')) {
      this.endRequiemShot(proj, 'hit', proj.x, proj.z);
      return 'dropped';
    }

    // Ink glob: INK_BASE_DAMAGE dmg (+1 per Ink stack already on the target, like every enemy hit: inkedHitDamage)
    const damage = this.shotIsHarmless(proj, attacker) ? 0 : proj.isInk ? INK_BASE_DAMAGE : proj.damage;

    const impact: ImpactEffectState = {
      id: this.state.nextEntityId++,
      x: (proj.x + target.x) * 0.5,
      y: PROJECTILE_SPAWN_Y,
      z: (proj.z + target.z) * 0.5,
      team: proj.ownerTeam,
      timer: IMPACT_EFFECT_DURATION_SEC,
      maxTimer: IMPACT_EFFECT_DURATION_SEC,
      ...(proj.isInk ? { isInk: true } : {}),
    };
    this.state.impacts.push(impact);

    this.dealDamage(attacker, target, damage, proj.damageType, impact.x, impact.z, true, false, proj.windInterceptedBy === target.id);
    // (2v2: a Witch already knocked out is never healed back in by an eyeball still in flight)
    if (proj.isStealthEyeball && attacker.warriorId === 'witch' && !this.isOut(attacker)) {
      const hpBefore = attacker.hp;
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + WINION_EYEBALL_HEAL);
      const amount = attacker.hp - hpBefore;
      if (amount > 0) {
        this.emit({
          type: 'witch_heal',
          team: attacker.team,
          x: attacker.x,
          z: attacker.z,
          amount,
          label: 'WINION',
        });
      }
    }
    this.applyProjectileEffects(proj, target);
    // Burnt Solar Orb / Fused Orb: shatters forward on direct fighter impact; the struck fighter is immune to these chunks
    if (this.isShatteringSolarOrb(proj) && !spent) {
      this.shatterBurntSolarOrb(proj, impact.x, impact.z, 'fighter', target.id);
    }
    // Raging Mud Throw: splashes into a Mud Puddle (one, even over two enemies in a 2v2)
    if (proj.leavesMud && !spent) this.spawnMudPuddle(proj, impact.x, impact.z);
    // Sacred Sword: only its first hit deals the full GK_SWORD_HIT_DAMAGE; then it ticks for GK_SWORD_TICK_DAMAGE
    if (proj.isSword) proj.damage = GK_SWORD_TICK_DAMAGE;
    // Skeleton Ball: spent on the hit (its damage dealt), it is knocked back off the impact and bursts
    // open into its Skeleton where it lands. Direct enemy fighter hits ONLY hop ~0.7u off-lane and
    // spawn a hunting 1st-life Q skeleton; guard/blocker hits (and reflected self-hits) stay straight
    // non-hunting. A Requiem-boosted shot spent on the hit pops its Skeleton out the same way.
    if (proj.isSkeletonBall) {
      const directEnemyHit = target.team !== (proj.skeletonTeam ?? proj.ownerTeam);
      this.bounceSkeletonBall(proj, impact.x, impact.z, 'hit', directEnemyHit);
    } else if (!persistent) this.endRequiemShot(proj, 'hit', impact.x, impact.z);
    return persistent ? 'hitKept' : 'hit';
  }

  /** Ablations: a hit of `proj` (flying for `attacker`) on a fighter is a hit like any other, but takes no HP off them */
  private shotIsHarmless(proj: Readonly<Projectile>, attacker: Readonly<FighterState>): boolean {
    if (this.disabledSubSkills === null) return false;
    // (only the shot of his own kit: one parried back flies for a warrior who has no such part to switch off)
    const off = (warriorId: string, id: SubSkillId) => attacker.warriorId === warriorId && !this.isSubSkillEnabled(attacker.id, id);
    if (proj.isSkeletonBall) return off('skelly_belly', 'skelly_ball_direct_dmg');
    if (proj.isStealthEyeball) return off('witch', 'witch_eyeball_dmg');
    return proj.visualType === 'fastboy_volt' && off('fastboy', 'fastboy_quick_step_dmg');
  }

  /**
   * 2v2: a shot that got past the guards meets every enemy still standing, nearest first. Whoever its
   * hitbox covers is hit on their own (a wide Ink glob or Hellfire column over both enemies hits both);
   * a defense that sends it back, or anything that takes it out of play, ends it there. True to keep it.
   */
  private resolveTeamProjectileHits(proj: Projectile): boolean {
    let first: FighterState | null = null;
    let second: FighterState | null = null;
    const fighters = this.state.fighters;
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      if (f.team === proj.ownerTeam || f.hp <= 0) continue;
      if (first === null) first = f;
      else {
        second = f;
        break;
      }
    }
    if (first === null) return true;
    if (second !== null) {
      const d1 = (first.x - proj.x) * (first.x - proj.x) + (first.z - proj.z) * (first.z - proj.z);
      const d2 = (second.x - proj.x) * (second.x - proj.x) + (second.z - proj.z) * (second.z - proj.z);
      if (d2 < d1 || (d2 === d1 && second.id < first.id)) {
        const tmp = first;
        first = second;
        second = tmp;
      }
    }
    let keep = true;
    let landed = false;
    for (let idx = 0; idx < 2; idx++) {
      const target = idx === 0 ? first : second;
      if (target === null) break;
      const contact = this.projectileMeetsFighter(proj, target, landed && keep === false);
      if (contact === 'none' || contact === 'dodged') continue;
      if (contact === 'kept') return !landed || keep;
      if (contact === 'dropped') return false;
      landed = true;
      keep = contact === 'hitKept';
      // A Skeleton Ball, Burnt Solar Orb or Fused Orb resolves on its first hit
      if (proj.isSkeletonBall || this.isShatteringSolarOrb(proj) || this.state.status !== 'playing') break;
    }
    return keep;
  }

  private decayImpactEffects(dt: number): void {
    const impacts = this.state.impacts;
    if (impacts.length === 0) return;
    let write = 0;
    for (let i = 0; i < impacts.length; i++) {
      const imp = impacts[i];
      imp.timer -= dt;
      if (imp.timer > 0) {
        if (write !== i) impacts[write] = imp;
        write++;
      }
    }
    impacts.length = write;
  }

  /**
   * Skelly Belly Q: throws a bone-cluster Skeleton Ball straight down his lane like any dodgeball.
   * It bursts open into 1 Skeleton for `skeletonTeam` (his side, even once a Flick or a Divine Aegis
   * sends it back): stopped by an unblocked hit it is knocked back 2-3 first and bursts open where it lands (see `bounceSkeletonBall`), a Soul Siphon
   * bursts it on the spot, and so does a Solar Wind once the ball has shrunk past its burn threshold (`burstSkeletonBall`; slowed, bent
   * out and shrinking in the wind like any ball until then), and it shatters on a back or side wall with none, a Skull Marker bouncing out of it instead (see
   * `shatterSkeletonBall`).
   */
  public spawnSkeletonBall(fighter: FighterState): Projectile {
    const proj = this.spawnProjectile(fighter, {
      offsetX: 0,
      visualType: 'skelly_ball',
      damage: SKELLY_BALL_DAMAGE,
      speed: SKELLY_BALL_SPEED,
      radius: SKELLY_BALL_RADIUS,
    });
    proj.isSkeletonBall = true;
    proj.skeletonTeam = fighter.team;
    if (this.state.fighters.length > 2) proj.skeletonSlot = fighter.id;
    return proj;
  }

  /** Whether a Skeleton Ball leaves its Skeleton once something stops it: always, but for an ablation (skelly_q_skeletons) */
  public ballLeavesSkeleton(proj: Readonly<Projectile>): boolean {
    return this.isSubSkillEnabled(skeletonBallOwnerSlot(proj), 'skelly_q_skeletons');
  }

  /**
   * A Skeleton Ball bursts open on the spot (a Soul Siphon eats it there; a Solar Wind burns it up there
   * once it has shrunk past the burn threshold; an unblocked hit knocks it back first, see
   * `bounceSkeletonBall`): 1 Skeleton for its `skeletonTeam` at (x, z), always full size (the wind's
   * shrink only ever took the ball, never its rider),
   * kept inside the court (between the side walls, and no deeper than the baselines). The caller removes
   * the ball. `cause`: what stopped it (carried on the 'skelly_ball_land' event). Nothing is spared
   * (projectile clashing, the only source of a spared shot, is disabled: see SKELLY_BALL_CLASH_BOUNCE_MIN).
   */
  public burstSkeletonBall(
    proj: Projectile,
    x: number,
    z: number,
    cause: SkeletonBallBurstCause,
    // sparedProjId = 0, (clash only: disabled)
  ): Skeleton {
    return this.spawnBallSkeleton(skeletonBallOwnerSlot(proj), x, z, cause, proj.id, 0);
  }

  /**
   * A Skeleton Ball stopped by an unblocked hit at (x, z) (a fighter, a Bone Wall, a Mr. Eyeball; a
   * side wall shatters it instead), its impact already dealt by the caller (damage, the wall's 1 hit). One seeded
   * skellyBounceDistance draw (SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX; no sideways draw) knocks it back
   * along the court against its travel, in its lane (kept inside the side walls) and no deeper than the
   * baselines, flying there at SKELLY_BALL_SPEED. A 0 flight (a baseline right there) has airSec 0 and
   * lands on the next tick where it was stopped. (A clash's 0-1 forward pop is disabled with projectile
   * clashing: see SKELLY_BALL_CLASH_BOUNCE_MIN.) In the air it is no projectile (state.skellyBounces):
   * inert, nothing can stop or destroy it, and it holds no skeleton slot. It lands into its Skeleton (updateSkeletonBallBounces): still `skeletonTeam`'s,
   * even off a reflect that hit Skelly Belly himself. The caller removes the ball; once the match is
   * over there is no bounce.
   */
  private bounceSkeletonBall(
    proj: Projectile,
    x: number,
    z: number,
    cause: SkeletonBallBurstCause,
    directEnemyHit = false,
  ): void {
    if (!this.ballLeavesSkeleton(proj)) return;
    this.launchSkeletonHop(
      proj.id,
      shotTravelZ(proj),
      skeletonBallOwnerSlot(proj),
      proj.skeletonTeam ?? proj.ownerTeam,
      x,
      z,
      cause,
      false,
      directEnemyHit,
    );
  }

  /**
   * The Skeleton Ball's knock-back (see bounceSkeletonBall), for fighter slot `owner`'s Skelly Belly
   * (`team` his side): a Skeleton Ball's own, or a Requiem payout's Skeleton (`requiem`, see
   * endRequiemShot and payGodsHandRequiem: credited to E, drawn as its spectral skeleton leaping off),
   * hopping back against `travel` (the way what it came out of was going along the court: +1 = +z) from
   * (x, z). `ballId`: the shot it came out of (its Skeleton's sourceProjId), 0 for none. One seeded draw.
   * When `directHunter` is true (direct enemy fighter hit on Q Skeleton Ball ONLY), the bounced ball
   * hops SKELLY_DIRECT_HIT_LATERAL_HOP off-lane laterally (clamped inside the court) and spawns a
   * hunting 1st-life Q skeleton.
   */
  private launchSkeletonHop(
    ballId: number,
    travel: number,
    owner: FighterId,
    team: Team,
    x: number,
    z: number,
    cause: SkeletonBallBurstCause,
    requiem: boolean,
    directHunter = false,
  ): void {
    if (this.state.status !== 'playing') return;
    const bounds = getCourtBounds(this.state);
    const fromZ = clamp(z, bounds.p2BaselineZ, bounds.p1BaselineZ);
    // PROJECTILE CLASHING DISABLED (see SKELLY_BALL_CLASH_BOUNCE_MIN): no clash's forward pop
    // const clash = cause === 'clash';
    // const distance = clash
    //   ? this.skellyBounceDistance(SKELLY_BALL_CLASH_BOUNCE_MIN, SKELLY_BALL_CLASH_BOUNCE_MAX)
    //   : this.skellyBounceDistance(SKELLY_NON_BACKWALL_BOUNCE_MIN, SKELLY_NON_BACKWALL_BOUNCE_MAX);
    // // A clash carries on the way it was going; every other stop rebounds against its travel
    // const way = clash ? travel : -travel;
    const distance = this.skellyBounceDistance(SKELLY_NON_BACKWALL_BOUNCE_MIN, SKELLY_NON_BACKWALL_BOUNCE_MAX);
    // Every stop rebounds against its travel (back toward Skelly Belly's side on direct fighter hit)
    const way = -travel;
    const landZ = clamp(fromZ + way * distance, bounds.p2BaselineZ, bounds.p1BaselineZ);
    const landX =
      directHunter && !requiem
        ? skellyDirectHitHopX(x, ballId, bounds)
        : clamp(x, bounds.minX + SKELETON_RADIUS, bounds.maxX - SKELETON_RADIUS);
    const airSec = Math.hypot(landX - x, landZ - fromZ) / SKELLY_BALL_SPEED;
    const bounce: SkeletonBallBounce = {
      ballId,
      team,
      fromX: x,
      fromZ,
      x: landX,
      z: landZ,
      distance,
      airSec,
      airTimer: airSec,
      cause,
      // (clash only, disabled: always 0)
      sparedProjId: 0,
    };
    if (directHunter && !requiem) bounce.hunter = true;
    if (this.state.fighters.length > 2) bounce.ownerSlot = owner;
    if (requiem) bounce.requiem = true;
    this.state.skellyBounces.push(bounce);
  }

  /**
   * Skeleton Balls knocked back off a hit, on live ticks: each flies its airSec (0 for a 0 flight: it
   * lands on the first tick after it was stopped), then lands and bursts
   * open into its Skeleton where it came down (the 'skelly_ball_land' event with its original cause and
   * spared shot, the skeleton cap, Q's credit), in the order they were stopped. A Requiem payout's
   * Skeleton in the air whose Skelly Belly's Requiem is over (its linger run out) or who is down fizzles
   * (fizzledAt): it flies out its arc as a fading ghost and lands as nothing.
   */
  private updateSkeletonBallBounces(dt: number): void {
    const bounces = this.state.skellyBounces;
    if (bounces.length === 0 || this.state.status !== 'playing') return;
    let kept = 0;
    for (let i = 0; i < bounces.length; i++) {
      const b = bounces[i];
      if (b.requiem && b.fizzledAt === undefined) {
        const owner = this.state.fighters[b.ownerSlot ?? b.team];
        if (!owner || !requiemInEffect(owner) || this.isOut(owner)) b.fizzledAt = b.airTimer;
      }
      b.airTimer = Math.max(0, b.airTimer - dt);
      if (b.airTimer > 1e-6) {
        bounces[kept++] = b;
        continue;
      }
      b.airTimer = 0;
      if (b.fizzledAt !== undefined) continue;
      if (b.boneWall) {
        const bounds = getCourtBounds(this.state);
        const sx = clamp(b.x, bounds.minX + SKELETON_RADIUS, bounds.maxX - SKELETON_RADIUS);
        const sz = clamp(b.z, bounds.p2BaselineZ, bounds.p1BaselineZ);
        this.spawnSkeleton(b.ownerSlot ?? b.team, sx, sz, 'w', false, 0, false, false);
        continue;
      }
      this.spawnBallSkeleton(
        b.ownerSlot ?? b.team,
        b.x,
        b.z,
        b.cause,
        b.ballId,
        b.sparedProjId,
        b.requiem === true,
        b.hunter === true,
      );
    }
    bounces.length = kept;
  }

  /**
   * A Skeleton Ball's Skeleton (Q, first life) for `team` at (x, z), kept inside the court (between the
   * side walls, no deeper than the baselines), announced by 'skelly_ball_land' (`cause`; a clash's
   * spared shot too). `ballId` credits it to its ball; `sparedProjId` flies through it unharmed (always
   * 0 while projectile clashing is disabled: see SKELLY_BALL_CLASH_BOUNCE_MIN). `requiem`: a
   * Requiem-boosted shot's Skeleton (endRequiemShot), the same first-life Skeleton credited to E.
   * `hunter`: direct enemy fighter hit on Q Skeleton Ball — spawns a hunting 1st-life Skeleton.
   */
  private spawnBallSkeleton(
    owner: FighterId,
    x: number,
    z: number,
    cause: SkeletonBallBurstCause,
    ballId: number,
    sparedProjId: number,
    requiem = false,
    hunter = false,
  ): Skeleton {
    const team = teamOfSlot(owner);
    const bounds = getCourtBounds(this.state);
    const sx = clamp(x, bounds.minX + SKELETON_RADIUS, bounds.maxX - SKELETON_RADIUS);
    const sz = clamp(z, bounds.p2BaselineZ, bounds.p1BaselineZ);
    this.emit(
      requiem
        ? { type: 'skelly_ball_land', team, x: sx, z: sz, cause, requiem: true }
        : sparedProjId > 0
          ? { type: 'skelly_ball_land', team, x: sx, z: sz, cause, sparedProjId }
          : { type: 'skelly_ball_land', team, x: sx, z: sz, cause },
    );
    const skel = this.spawnSkeleton(owner, sx, sz, requiem ? 'e' : 'q', false, ballId, false, hunter);
    skel.sparedProjId = sparedProjId;
    return skel;
  }

  /**
   * A Skeleton Ball reaching a wall shatters (one a Divine Aegis parried ricochets off the side walls
   * first, as his ball, and shatters on one only once its ricochets are spent; its back wall stays a
   * back wall): no Skeleton, but 1 Skull Marker for `skeletonTeam` bounces
   * out of the bones into the court (bounceSkullMarker), up to SKULL_BOUNCE_LATERAL_SPREAD across the
   * ball's lane, flying there from where the ball broke, then burying like any other skull (unrevivable
   * and unburnable all along, its lifespan starting only after); the skull cap applies as always. Its
   * distance along the court is seeded too: off a back wall (the far one, or Skelly Belly's own once it
   * was sent back) SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX inward from that wall; off a side wall the
   * shorter SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX from where it broke, against its travel (the way a
   * knock-back off a hit goes).
   */
  private shatterSkeletonBall(proj: Projectile, wall: 'back' | 'side'): void {
    const owner = skeletonBallOwnerSlot(proj);
    const team = teamOfSlot(owner);
    this.emit({ type: 'skelly_ball_shatter', team, x: proj.x, z: proj.z });
    if (wall === 'back' && !this.isSubSkillEnabled(owner, 'skelly_backwall_skulls')) return;
    this.dropWallSkull(owner, proj.x, proj.z, proj.vz, proj.ownerTeam, wall);
  }

  /**
   * A wall shatter's Skull Marker for fighter slot `owner`'s Skelly Belly (see shatterSkeletonBall),
   * from (x, z) where a shot travelling `vz` (thrown by `ownerTeam`) met a back or side wall: a
   * Skeleton Ball's, or a Requiem-boosted shot's (endRequiemShot). Two seeded draws.
   */
  private dropWallSkull(owner: FighterId, x: number, z: number, vz: number, ownerTeam: Team, wall: 'back' | 'side'): void {
    if (wall === 'side') {
      // Its travel along the court, as bounceSkeletonBall reads it
      const travel = Math.sign(vz) || (ownerTeam === 0 ? -1 : 1);
      this.bounceSkullMarker(owner, x, z, z, -travel, SKELLY_NON_BACKWALL_BOUNCE_MIN, SKELLY_NON_BACKWALL_BOUNCE_MAX, 0, -travel);
      return;
    }
    const wallSide = Math.sign(z) || Math.sign(vz) || 1;
    this.bounceSkullMarker(
      owner,
      x,
      z,
      wallSide * this.court.halfLength,
      -wallSide,
      SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN,
      SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX,
      0,
      -wallSide,
    );
  }

  /**
   * One of Skelly Belly's seeded bounces: a distance drawn uniformly from min..max with the match's own
   * RNG (`state.rngState`), so a replay of the same seed bounces the same. A back-wall shatter's skull
   * draws SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX; every other bounce (a Skeleton Ball knocked back off a hit, a
   * side-wall shatter's skull, a first-life Q skeleton's skull) SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX.
   */
  private skellyBounceDistance(min: number, max: number): number {
    return min + (max - min) * this.nextRandom();
  }

  /**
   * A Skull Marker bounce's sideways scatter: uniform in -SKULL_BOUNCE_LATERAL_SPREAD..+SKULL_BOUNCE_LATERAL_SPREAD,
   * drawn with the match's own RNG right after its distance (a Skeleton Ball's knock-back draws none)
   */
  private skullBounceLateral(): number {
    return SKULL_BOUNCE_LATERAL_SPREAD * (2 * this.nextRandom() - 1);
  }

  /**
   * Every Skull Marker drop in a match comes through here (a first-life Q skeleton killed or crumbling
   * where it stood, a Skeleton Ball shattering on a back or side wall): no skull ever drops flat in place. It
   * pops back skellyBounceDistance (`minDepth`..`maxDepth`: the back wall's longer range, or every other
   * drop's shorter hop) along the court from `depthFromZ` the `homeward` way (+1 = +z), kept between
   * the baselines, and skullBounceLateral across from `fromX` (skullBounceLandingX: an overshoot
   * past a side wall's limit reflected back in; the distance along the court never depends on it). It
   * flies there from (fromX, fromZ) straight over the ground at SKELLY_BALL_SPEED (launchSkull), then
   * buries like any other skull (unrevivable and unburnable from the drop on, its lifespan starting only
   * after); the skull cap applies as always. Returns it, or null when the cap sent it to heaven.
   */
  private bounceSkullMarker(
    owner: FighterId,
    fromX: number,
    fromZ: number,
    depthFromZ: number,
    homeward: number,
    minDepth: number,
    maxDepth: number,
    dirX: number,
    dirZ: number,
  ): SkullMarker | null {
    const depth = this.skellyBounceDistance(minDepth, maxDepth);
    const dx = this.skullBounceLateral();
    const landZ = clamp(depthFromZ + homeward * depth, this.court.p2BaselineZ, this.court.p1BaselineZ);
    const skull = this.spawnSkullMarker(owner, skullBounceLandingX(fromX, dx, this.court.halfWidth), landZ, dirX, dirZ);
    if (skull) this.launchSkull(skull, fromX, fromZ);
    return skull;
  }

  /**
   * Sends a Skull Marker just dropped (where it lands: its x, z) flying there from (fromX, fromZ),
   * straight over the ground at SKELLY_BALL_SPEED: airborne, then buried like any other, as
   * `SkullMarker.airTimer` describes (with nowhere to fly it is on the ground at once, burying)
   */
  private launchSkull(skull: SkullMarker, fromX: number, fromZ: number): void {
    skull.launchX = fromX;
    skull.launchZ = fromZ;
    skull.airSec = Math.hypot(skull.x - fromX, skull.z - fromZ) / SKELLY_BALL_SPEED;
    skull.airTimer = skull.airSec;
  }

  /**
   * Skelly Belly W: raises a Bone Wall with this match's full hit count (boneWallFullHits) lasting up to
   * BONE_WALL_DURATION_SEC, spawning BONE_WALL_SPAWN_SKELETONS Skeleton(s) when destroyed or expired
   * (single trigger). It always rises on one line, BONE_WALL_ALLY_BOAR_OFFSET in front of where a raging
   * Boar of his own team would hold (boneWallLineZ: on his side of the center line, Boar ally or not),
   * in his lane.
   */
  public summonBoneWall(fighter: FighterState): boolean {
    const base = fighter.id * BONE_WALL_MAX_PER_TEAM;
    let wall: BoneWall | null = null;
    for (let k = 0; k < BONE_WALL_MAX_PER_TEAM; k++) {
      const candidate = this.state.boneWalls[base + k];
      if (!candidate.active) {
        wall = candidate;
        break;
      }
    }
    if (!wall) return false;
    // One fixed depth line, wherever he stands: just in front of his own side's Boar hold line,
    // toward the enemy (mirrored per team), in his lane
    const x = clamp(fighter.x, this.court.playerMinX, this.court.playerMaxX);
    const z = boneWallLineZ(fighter.team, undefined, this.court.p1BaselineZ);
    wall.id = this.state.nextEntityId++;
    wall.active = true;
    wall.ownerTeam = fighter.team;
    wall.x = x;
    wall.z = z;
    wall.halfWidth = BONE_WALL_HALF_WIDTH;
    wall.halfDepth = BONE_WALL_HALF_DEPTH;
    wall.maxHits = boneWallFullHits(this.court.format);
    wall.hitsLeft = wall.maxHits;
    wall.wallBroken = false;
    wall.age = 0;
    wall.maxDuration = BONE_WALL_DURATION_SEC;
    wall.hitFlashTimer = 0;
    this.clearBoneWallStatus(wall);
    fighter.throwAnimTimer = THROW_ANIM_DURATION_SEC;
    this.emit({ type: 'bone_wall_up', team: fighter.team, x, z });
    return true;
  }

  /**
   * A hit or tick on a Bone Wall: subtracts `hits` (default 1, regardless of damage or Ink), breaking
   * it at 0 (its normal break: Skeletons spawn). Returns hits actually taken.
   */
  private hitBoneWall(wall: BoneWall, hits = 1, hitstop = true): number {
    if (!wall.active || wall.wallBroken || hits <= 0) return 0;
    const applied = Math.min(wall.hitsLeft, hits);
    wall.hitsLeft = Math.max(0, wall.hitsLeft - hits);
    wall.hitFlashTimer = 0.22;
    if (hitstop || wall.hitsLeft <= 0) {
      this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC * 0.65);
    }
    if (wall.hitsLeft <= 0) {
      this.destroyBoneWall(wall, false);
    } else {
      this.emit({
        type: 'bone_wall_hit',
        team: wall.ownerTeam,
        x: wall.x,
        z: wall.z,
        hitsLeft: wall.hitsLeft,
      });
    }
    return applied;
  }

  /**
   * A Bone Wall's attached statuses back to clean (rising, breaking, expiring): no Ink, no Hellfire
   * burn or ignition, no Sunray hit count
   */
  private clearBoneWallStatus(wall: BoneWall): void {
    wall.hellfireBurnTimer = 0;
    wall.hellfireBurnTickTimer = 0;
    wall.hellfireIgnited = false;
    wall.hellfireContactTick = -1;
    wall.inkStacks = 0;
    wall.sunrayStacks = 0;
  }

  /** Detaches a single GK Sword from a broken/expired Bone Wall; returns false if no duration remains. */
  private releaseSwordFromWall(proj: Projectile): boolean {
    const wallId = proj.stuckWallId;
    if (wallId === undefined) return true;
    proj.stuckWallId = undefined;
    proj.boneWallPassedId = wallId;
    const remaining = proj.groundTimer ?? GK_SWORD_GROUND_SEC;
    if (remaining <= 1e-6) return false;
    proj.vx = proj.savedVx ?? 0;
    proj.vz = proj.savedVz ?? (proj.ownerTeam === 0 ? -1 : 1) * GK_SWORD_SPEED;
    proj.savedVx = undefined;
    proj.savedVz = undefined;
    proj.remainingPlants = proj.remainingPlants ?? 1;
    proj.tickTimer = 0;
    return true;
  }

  /** Releases all GK Swords currently stuck on `wallId` without mutating the projectiles array during iteration. */
  private releaseSwordsStuckToWall(wallId: number): void {
    for (const proj of this.state.projectiles) {
      if (proj.stuckWallId !== wallId) continue;
      if (!this.releaseSwordFromWall(proj)) {
        // Mark for immediate removal on next projectile pass without splicing mid-loop
        proj.isStuckSword = true;
        proj.groundTimer = 0;
      }
    }
  }

  private destroyBoneWall(wall: BoneWall, expired: boolean): void {
    if (!wall.active || wall.wallBroken) return;
    if (!this.hitGuard.tryAcquire(this.state.tick, 0, wall.id, 'spawn')) return;
    wall.wallBroken = true;
    wall.hitsLeft = 0;
    const { ownerTeam, x, z, id } = wall;
    const ownerSlot = ownerSlotOf(wall);
    wall.active = false;
    this.clearBoneWallStatus(wall);
    // Clear any Sunray truncation pointing at this wall
    for (const f of this.state.fighters) {
      if (f.sunrayWallId === id) {
        f.sunrayWallId = 0;
        f.sunrayWallDistance = 0;
      }
    }
    this.releaseSwordsStuckToWall(id);
    this.emit({ type: 'bone_wall_break', team: ownerTeam, x, z, expired });
    // Destroyed early by enemy damage: launch 1 skeleton forward; completes full duration (expired): launch 2 skeletons forward.
    // Each pops out invulnerably using its own Bone Wall launch constants (BONE_WALL_POP_FORWARD_MIN..MAX forward,
    // BONE_WALL_POP_LATERAL_HOP off-lane, BONE_WALL_POP_SPEED), landing as a regular 1st-life W skeleton (`noSkull: false`)
    // that drops a Skull Marker on death/crumble.
    const spawnCount: number = !this.isSubSkillEnabled(ownerSlot, 'skelly_bone_wall_skeletons')
      ? 0
      : expired
        ? BONE_WALL_EXPIRE_SPAWN_SKELETONS
        : BONE_WALL_BREAK_SPAWN_SKELETONS;
    for (let i = 0; i < spawnCount; i++) {
      this.launchBoneWallSkeletonPop(ownerSlot, ownerTeam, id, x, z, i, spawnCount);
    }
  }

  /**
   * Launches one W Skeleton forward out of a breaking or expiring Bone Wall at `(x, z)`:
   * forward distance drawn from BONE_WALL_POP_FORWARD_MIN..MAX toward the enemy baseline, lateral
   * off-lane hop BONE_WALL_POP_LATERAL_HOP via `boneWallPopHopX` (clamped inside the court), flying
   * at BONE_WALL_POP_SPEED (all tuned independently of Q Skeleton Ball bounces).
   * Stored in `state.skellyBounces` (`boneWall: true`) so it is completely invulnerable while airborne
   * (GK Swords, Flick, Divine Aegis, Hellfire, Sunray, etc. cannot hit or banish it until touchdown).
   */
  private launchBoneWallSkeletonPop(
    owner: FighterId,
    team: Team,
    wallId: number,
    x: number,
    z: number,
    index: number,
    count: number,
  ): void {
    if (this.state.status !== 'playing') return;
    const bounds = getCourtBounds(this.state);
    const fromX = clamp(x, bounds.minX + SKELETON_RADIUS, bounds.maxX - SKELETON_RADIUS);
    const fromZ = clamp(z, bounds.p2BaselineZ, bounds.p1BaselineZ);
    const forward = team === 0 ? -1 : 1;
    const distance = this.skellyBounceDistance(BONE_WALL_POP_FORWARD_MIN, BONE_WALL_POP_FORWARD_MAX);
    const landZ = clamp(fromZ + forward * distance, bounds.p2BaselineZ, bounds.p1BaselineZ);
    const landX = boneWallPopHopX(fromX, wallId, index, count, bounds);
    const airSec = Math.hypot(landX - fromX, landZ - fromZ) / BONE_WALL_POP_SPEED;
    const bounce: SkeletonBallBounce = {
      ballId: this.state.nextEntityId++,
      boneWall: true,
      team,
      fromX,
      fromZ,
      x: landX,
      z: landZ,
      distance,
      airSec,
      airTimer: airSec,
      cause: 'bone_wall',
      sparedProjId: 0,
    };
    if (this.state.fighters.length > 2) bounce.ownerSlot = owner;
    this.state.skellyBounces.push(bounce);
  }

  private updateBoneWalls(dt: number): void {
    if (this.state.status !== 'playing') return;
    for (const wall of this.state.boneWalls) {
      if (!wall.active) continue;
      wall.hitFlashTimer = Math.max(0, wall.hitFlashTimer - dt);
      wall.age += dt;
      if (wall.age >= wall.maxDuration) {
        this.destroyBoneWall(wall, true);
      }
    }
  }

  /**
   * Demzo Hellfire's lingering burn on Bone Walls, after this tick's projectiles. A column touching a
   * wall ignites it, but no burn ticks while it is still in contact (the pass deals its own Hellfire
   * ticks, as before); once it has passed (gone on, flamed out or expired) the wall burns for
   * HELLFIRE_WALL_BURN_SEC, taking 1 hit off it every HELLFIRE_WALL_TICK_SEC (the last one breaks it). A later pass starts it over
   * once that pass is through: refreshed, never stacked.
   */
  private updateBoneWallBurns(dt: number): void {
    if (this.state.status !== 'playing') return;
    for (const wall of this.state.boneWalls) {
      if (!wall.active) continue;
      if (wall.hellfireContactTick === this.state.tick) {
        wall.hellfireIgnited = true;
        continue;
      }
      if (wall.hellfireIgnited) {
        wall.hellfireIgnited = false;
        wall.hellfireBurnTimer = HELLFIRE_WALL_BURN_SEC;
        wall.hellfireBurnTickTimer = HELLFIRE_WALL_TICK_SEC;
        continue;
      }
      if (wall.hellfireBurnTimer <= 0) continue;
      const burnStep = Math.min(dt, wall.hellfireBurnTimer);
      wall.hellfireBurnTimer = Math.max(0, wall.hellfireBurnTimer - dt);
      wall.hellfireBurnTickTimer -= burnStep;
      while (wall.active && wall.hellfireBurnTickTimer <= 1e-6 && burnStep > 0) {
        wall.hellfireBurnTickTimer += HELLFIRE_WALL_TICK_SEC;
        this.hitBoneWall(wall, 1, false);
        if (this.state.status !== 'playing') return;
      }
      if (wall.active && wall.hellfireBurnTimer <= 0) wall.hellfireBurnTickTimer = 0;
    }
  }

  /**
   * Puts a Skull Marker for Requiem down at (x, z) in the `transitioning` state (0.5s burying transition
   * that blocks revive and blocks Hellfire burn start). At most SKULL_MAX_PER_TEAM lie on the field per
   * team: one more and the oldest skull (closest to its lifespan timer; tie-break by lowest id) flies to
   * heaven to make room. Every drop in a match comes through bounceSkullMarker, which sends it flying
   * there first (the ones a match starts with are no drop: plantStartSkulls).
   */
  private spawnSkullMarker(
    owner: FighterId,
    x: number,
    z: number,
    dirX = 0,
    dirZ: number = teamOfSlot(owner) === 0 ? -1 : 1,
  ): SkullMarker | null {
    const team = teamOfSlot(owner);
    const base = owner * SKULL_MAX_PER_TEAM;
    const sx = clamp(x, -this.court.halfWidth + 0.35, this.court.halfWidth - 0.35);
    const sz = clamp(z, -this.court.halfLength + 0.4, this.court.halfLength - 0.4);
    let slot: SkullMarker | null = null;
    for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) {
      const sk = this.state.skulls[base + k];
      if (!sk.active) {
        slot = sk;
        break;
      }
    }
    if (!slot) {
      // Evict the skull closest to its lifespan timer (including airborne/bury time if transitioning;
      // tie-break by lowest id = spawned earliest)
      let oldest = this.state.skulls[base];
      let oldestRem =
        oldest.state === 'transitioning'
          ? SKULL_LIFESPAN_SEC + oldest.airTimer + oldest.transitionTimer
          : oldest.lifeTimer;
      for (let k = 1; k < SKULL_MAX_PER_TEAM; k++) {
        const sk = this.state.skulls[base + k];
        const rem =
          sk.state === 'transitioning' ? SKULL_LIFESPAN_SEC + sk.airTimer + sk.transitionTimer : sk.lifeTimer;
        if (rem < oldestRem - 1e-9 || (Math.abs(rem - oldestRem) <= 1e-9 && sk.id < oldest.id)) {
          oldest = sk;
          oldestRem = rem;
        }
      }
      oldest.active = false;
      oldest.state = 'skull';
      oldest.transitionTimer = 0;
      oldest.lifeTimer = 0;
      oldest.burnTimer = 0;
      this.emit({ type: 'heaven_ascension', team, x: oldest.x, z: oldest.z });
      slot = oldest;
    }
    slot.id = this.state.nextEntityId++;
    slot.active = true;
    slot.ownerTeam = team;
    slot.x = sx;
    slot.z = sz;
    slot.age = 0;
    slot.state = 'transitioning';
    slot.transitionTimer = SKULL_TRANSITION_SEC;
    // Its lifespan starts once the burying transition ends (updateSkulls)
    slot.lifeTimer = SKULL_LIFESPAN_SEC;
    slot.burnTimer = 0;
    slot.dirX = dirX;
    slot.dirZ = dirZ;
    slot.airTimer = 0;
    slot.airSec = 0;
    slot.launchX = sx;
    slot.launchZ = sz;
    return slot;
  }

  /**
   * Advances Skull lifecycle:
   *  - transitioning (0.5s): blocks revive and Hellfire ignition; the lifespan has not started. A
   *    dropped skull is in the air first (`airTimer`: every drop bounces), then buries where it lands
   *  - skull: eligible for revive or Hellfire ignition; SKULL_LIFESPAN_SEC of revivable life ticks down
   *  - burning (SKULL_BURN_SEC continuous Hellfire exposure): transitions to terminal 'cremated'
   *  - cremated: terminal state (active = false, emits 'skull_cremated')
   * Burn and lifespan race independently: whichever runs out first removes the skull, exactly once
   * (Cremated, or Heaven Ascension when its lifespan ends unrevived; a tie in one tick cremates).
   */
  private updateSkulls(dt: number): void {
    if (this.state.status !== 'playing') return;
    for (const sk of this.state.skulls) {
      if (!sk.active || sk.state === 'cremated') continue;
      sk.age += dt;
      // Time this tick the skull spends revivable (after a transition that ends mid-tick, only the rest)
      let liveDt = dt;

      if (sk.state === 'transitioning') {
        // Still in the air (every drop bounces): it starts burying only once it has landed
        let buryDt = dt;
        if (sk.airTimer > 0) {
          const prevAir = sk.airTimer;
          sk.airTimer = Math.max(0, sk.airTimer - dt);
          if (sk.airTimer > 1e-6) continue;
          sk.airTimer = 0;
          buryDt = Math.max(0, dt - prevAir);
          if (buryDt <= 1e-6) continue;
        }
        const prevTransition = sk.transitionTimer;
        sk.transitionTimer = Math.max(0, sk.transitionTimer - buryDt);
        if (sk.transitionTimer > 1e-6) continue;
        sk.transitionTimer = 0;
        sk.state = 'skull';
        sk.lifeTimer = SKULL_LIFESPAN_SEC;
        liveDt = Math.max(0, buryDt - prevTransition);
        if (liveDt <= 1e-6) continue;
      }

      // Check continuous exposure to any enemy Hellfire column (single-tick guarded per skull)
      let exposedToHellfire = false;
      for (const proj of this.state.projectiles) {
        if (proj.ownerTeam === sk.ownerTeam) continue;
        if (getAbilityId(proj) !== 'hellfire') continue;
        if (this.projectileTouches(proj, sk.x, sk.z, SKULL_RADIUS)) {
          exposedToHellfire = true;
          break;
        }
      }

      if (exposedToHellfire) {
        // Already advanced this tick: the guard keeps it single-tick, lifespan included
        if (!this.hitGuard.tryAcquire(this.state.tick, 0, sk.id, 'hellfire_skull_burn')) continue;
        sk.state = 'burning';
        sk.burnTimer += liveDt;
        if (sk.burnTimer >= SKULL_BURN_SEC - 1e-6) {
          sk.burnTimer = SKULL_BURN_SEC;
          sk.state = 'cremated';
          sk.active = false;
          this.emit({ type: 'skull_cremated', team: sk.ownerTeam, x: sk.x, z: sk.z });
          continue;
        }
      } else if (sk.state === 'burning') {
        sk.state = 'skull';
        sk.burnTimer = 0;
      }

      sk.lifeTimer = Math.max(0, sk.lifeTimer - liveDt);
      if (sk.lifeTimer <= 1e-6) this.expireSkull(sk);
    }
  }

  /** A Skull Marker's lifespan ran out unrevived: taken to heaven (the same ascension as a pool overflow), not Cremated */
  private expireSkull(sk: SkullMarker): void {
    if (!sk.active) return;
    sk.active = false;
    sk.state = 'skull';
    sk.lifeTimer = 0;
    sk.burnTimer = 0;
    this.emit({ type: 'heaven_ascension', team: sk.ownerTeam, x: sk.x, z: sk.z });
  }

  /**
   * A Skeleton for fighter `ownerSlot`'s Skelly Belly at (x, z), from `sourceSlot` (its credit), on its
   * second life when `revived`. `noSkull`: it never leaves a Skull Marker, whatever ends it (Requiem's
   * spawner pops: Skeleton.noSkull). In a 2v2 it goes for the enemy nearest to where it rises (targetSlot).
   */
  private spawnSkeleton(
    ownerSlot: FighterId,
    x: number,
    z: number,
    sourceSlot: SkeletonSourceSlot,
    revived: boolean,
    sourceProjId: number,
    noSkull = false,
    hunter = false,
  ): Skeleton {
    const team = teamOfSlot(ownerSlot);
    const base = ownerSlot * SKELETON_MAX_PER_TEAM;
    let skel: Skeleton | null = null;
    for (let k = 0; k < SKELETON_MAX_PER_TEAM; k++) {
      const candidate = this.state.skeletons[base + k];
      if (!candidate.active) {
        skel = candidate;
        break;
      }
    }
    if (!skel) {
      // Pool full: recycle oldest active skeleton deterministically without heap allocation
      let oldest = this.state.skeletons[base];
      for (let k = 1; k < SKELETON_MAX_PER_TEAM; k++) {
        const candidate = this.state.skeletons[base + k];
        if (candidate.id < oldest.id) oldest = candidate;
      }
      skel = oldest;
    }

    const owner = this.state.fighters[ownerSlot];
    const teamMatch = this.state.fighters.length > 2;
    const opponent = teamMatch
      ? (nearestLivingEnemy(this.state.fighters, team, x, z) ?? this.getOpponent(owner))
      : this.getOpponent(owner);
    const forward = owner.facingZ;
    const dx = opponent.x - x;
    const dzAhead = Math.max(1.5, (this.skillTargetZ(opponent) - z) * forward);
    const maxAngle = (SKELETON_MAX_CHARGE_DEG * Math.PI) / 180;
    const angle = clamp(Math.atan2(dx, dzAhead), -maxAngle, maxAngle);

    skel.id = this.state.nextEntityId++;
    skel.active = true;
    skel.ownerTeam = team;
    skel.sourceSlot = sourceSlot;
    skel.sourceProjId = sourceProjId;
    skel.x = clamp(x, -this.court.halfWidth + SKELETON_RADIUS, this.court.halfWidth - SKELETON_RADIUS);
    skel.z = clamp(z, -this.court.halfLength + 0.35, this.court.halfLength - 0.35);
    skel.dirX = Math.sin(angle);
    skel.dirZ = forward * Math.cos(angle);
    skel.hp = SKELETON_HP;
    skel.radius = SKELETON_RADIUS;
    skel.latched = false;
    skel.swingTimer = SKELETON_FIRST_SWING_SEC;
    skel.hitCount = 0;
    skel.swingAnimTimer = 0;
    skel.age = 0;
    skel.revived = revived;
    if (hunter) skel.hunter = true;
    else delete skel.hunter;
    skel.noSkull = noSkull;
    skel.latchTargetId = 0;
    skel.frontSlot = null;
    skel.queueLane = null;
    skel.sizeMult = 1;
    skel.windShrinkTimer = 0;
    skel.sparedProjId = 0;
    if (teamMatch) skel.targetSlot = opponent.id;
    return skel;
  }

  /**
   * Slain by an enemy attack (a ball, a beam, a slap, a Mr. Eyeball's eyeball...). A first death (Q, W
   * Bone Wall break/expiry, or a Requiem-boosted shot payout) leaves a persistent Skull Marker for Requiem,
   * popped back toward his own side from where it fell (dropSkeletonSkull: the usual flight, bury, cap and
   * lifespan); a skeleton on its second life (raised by Requiem from a skull or a spawner), or any `noSkull`
   * skeleton (Requiem spawner pops), is taken to heaven instead. Its last sword hit crumbling it is `crumbleSkeleton`.
   */
  private killSkeleton(skel: Skeleton): void {
    if (!skel.active) return;
    if (skel.revived || skel.noSkull) {
      this.ascendSkeleton(skel);
      return;
    }
    this.dropSkeletonSkull(skel);
  }

  /**
   * Its last sword hit (SKELETON_MAX_HITS, on a fighter, a Mr. Eyeball or a Bone Wall) landed: it
   * crumbles where it stands, ending as a kill does. On its first life (Q, W Bone Wall break/expiry, or
   * Requiem-boosted shot payout) its Skull Marker pops back toward his own side (dropSkeletonSkull); on its
   * second life (`revived`) or a Requiem spawner pop (`noSkull`), it is taken to heaven (no skull).
   */
  private crumbleSkeleton(skel: Skeleton): void {
    this.killSkeleton(skel);
  }

  /**
   * A first-life skeleton's end (Q, W Bone Wall break/expiry, or Requiem-boosted shot payout), killed or
   * crumbled: off the court where it stood ('skeleton_death' there), its Skull Marker popping back from that
   * spot (bounceSkullMarker): SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX toward his own side and up to
   * SKULL_BOUNCE_LATERAL_SPREAD across, seeded, kept between the baselines
   */
  private dropSkeletonSkull(skel: Skeleton): void {
    const { ownerTeam, x, z, dirX, dirZ } = skel;
    const owner = ownerSlotOf(skel);
    this.retireSkeleton(skel);
    // Back toward his own side: team 0 owns +z
    this.bounceSkullMarker(
      owner,
      x,
      z,
      z,
      ownerTeam === 0 ? 1 : -1,
      SKELLY_NON_BACKWALL_BOUNCE_MIN,
      SKELLY_NON_BACKWALL_BOUNCE_MAX,
      dirX,
      dirZ,
    );
    this.emit({ type: 'skeleton_death', team: ownerTeam, x, z });
  }

  /** Takes a skeleton off the court (slot, latch and lane freed) */
  private retireSkeleton(skel: Skeleton): void {
    skel.hp = 0;
    skel.active = false;
    skel.latched = false;
    skel.latchTargetId = 0;
    skel.frontSlot = null;
    skel.queueLane = null;
  }

  /**
   * Taken to Heaven (a Q / W skeleton past the far end unlatched, GK Sword, Flick, a Divine Aegis it
   * touches, an enemy Quick Step going off while it is on him or its landing shockwave reaching it, a
   * second-life one dying or crumbling after its last hit, or a Requiem spawner pop (`noSkull`) however it
   * ends): NO Skull Marker left. A broken latch (its target got away, or the guard it hacked at is gone)
   * never sends one here: it lets go.
   */
  private ascendSkeleton(skel: Skeleton): void {
    if (!skel.active) return;
    const { ownerTeam, x, z } = skel;
    this.retireSkeleton(skel);
    this.emit({ type: 'heaven_ascension', team: ownerTeam, x, z });
  }

  /** Sunray burns through enemy skeletons in 1 hit without deflecting or stopping the beam */
  private killSkeletonsInSunray(sun: FighterState, foe: FighterState): void {
    if (gulpsSunrayOf(foe, sun) || !this.isSubSkillEnabled(sun.id, 'sun_sunray_beam_dmg')) return;
    const beam = fighterSunrayBeam(sun, foe, this.court.halfWidth, this.court);
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam !== foe.team) continue;
      if (sunrayHitsBody(beam, skel.x, skel.z, skel.radius)) {
        this.killSkeleton(skel);
      }
    }
  }

  /**
   * Dedicated melee hit point so skill-sim attributes Q / W / E skeleton sword damage cleanly. Its last
   * hit (SKELETON_MAX_HITS) crumbles it (crumbleSkeleton: a bouncing Skull Marker on its first life,
   * heaven on its second).
   */
  private skeletonSwingHit(owner: FighterState, target: FighterState, skel: Skeleton): void {
    const impact: ImpactEffectState = {
      id: this.state.nextEntityId++,
      x: (skel.x + target.x) * 0.5,
      y: PROJECTILE_SPAWN_Y * 0.75,
      z: (skel.z + target.z) * 0.5,
      team: skel.ownerTeam,
      timer: IMPACT_EFFECT_DURATION_SEC,
      maxTimer: IMPACT_EFFECT_DURATION_SEC,
    };
    this.state.impacts.push(impact);
    this.dealDamage(owner, target, SKELETON_DAMAGE, 'standard', impact.x, impact.z, true, false, skel.windInterceptedBy === target.id);
    skel.hitCount += 1;
    // Its last hit landed: it crumbles (crumbleSkeleton)
    if (skel.hitCount >= SKELETON_MAX_HITS) this.crumbleSkeleton(skel);
  }

  /**
   * A latched skeleton's sword hit on the enemy guard it hacks at: SKELETON_DAMAGE off a Mr. Eyeball's
   * HP (killing it at 0), or 1 hit off a Bone Wall like any other (its last one is its
   * normal break, its Skeleton(s) and all). Counted toward the skeleton's SKELETON_MAX_HITS like a hit
   * on a fighter: its last one crumbles it (crumbleSkeleton). The guard gone with hits left, it lets go
   * (hits kept).
   */
  private skeletonSwingGuard(guard: SkeletonGuard, skel: Skeleton, forward: number): void {
    this.state.impacts.push({
      id: this.state.nextEntityId++,
      x: isBoneWallGuard(guard) ? skel.x : (skel.x + guard.x) * 0.5,
      y: PROJECTILE_SPAWN_Y * 0.75,
      z: (skel.z + guard.z) * 0.5,
      team: skel.ownerTeam,
      timer: IMPACT_EFFECT_DURATION_SEC,
      maxTimer: IMPACT_EFFECT_DURATION_SEC,
    });
    if (isBoneWallGuard(guard)) {
      this.hitBoneWall(guard, 1);
    } else {
      guard.hp = Math.max(0, guard.hp - SKELETON_DAMAGE);
      if (guard.hp <= 0) this.killWinion(guard);
    }
    skel.hitCount += 1;
    if (skel.hitCount >= SKELETON_MAX_HITS) this.crumbleSkeleton(skel);
    else if (!guard.active) this.releaseSkeletonLatch(skel, forward, isHunterSkeleton(skel));
  }

  /** Point-vs-C-shaped Bone Wall collision, using five curved femur segments. */
  /** True when a Hellfire column is currently touching a standing enemy Bone Wall (creeps very slowly until the wall breaks or the column flames out). */
  private hellfireStuckOnBoneWall(proj: Readonly<Projectile>): boolean {
    const targetTeam: Team = proj.ownerTeam === 0 ? 1 : 0;
    const projHalfW = proj.halfWidth ?? proj.radius;
    for (const bw of this.state.boneWalls) {
      if (!bw.active || bw.ownerTeam !== targetTeam || proj.boneWallPassedId === bw.id) continue;
      if (this.boneWallHitsPoint(bw, proj.x, proj.z, projHalfW, proj.radius)) return true;
    }
    return false;
  }

  private boneWallHitsPoint(
    wall: BoneWall,
    x: number,
    z: number,
    radiusX: number,
    radiusZ: number = radiusX,
  ): boolean {
    const owner = this.state.fighters[ownerSlotOf(wall)];
    const xs = [-1.0, -0.5, 0, 0.5, 1.0];
    for (let i = 0; i < xs.length; i++) {
      const normalized = Math.abs(xs[i]) / 1.0;
      const segmentZ = wall.z + owner.facingZ * (0.22 - normalized * 0.16);
      const segmentX = wall.x + xs[i] * (wall.halfWidth / 1.25);
      if (
        Math.abs(x - segmentX) <= 0.18 * (wall.halfWidth / 1.25) + radiusX &&
        Math.abs(z - segmentZ) <= wall.halfDepth + radiusZ
      ) return true;
    }
    return false;
  }

  /**
   * How far (x, z) lies outside a Bone Wall's bones: over the five femur segments `boneWallHitsPoint`
   * tests, the least of the larger per-axis distance past a segment's box (<= 0 inside one), so a
   * circle of radius r there touches the wall exactly when this is <= r
   */
  private boneWallGap(wall: BoneWall, x: number, z: number): number {
    const owner = this.state.fighters[ownerSlotOf(wall)];
    const scale = wall.halfWidth / 1.25;
    let best = Infinity;
    for (let i = -2; i <= 2; i++) {
      const along = i * 0.5;
      const segmentZ = wall.z + owner.facingZ * (0.22 - Math.abs(along) * 0.16);
      const segmentX = wall.x + along * scale;
      const gap = Math.max(Math.abs(x - segmentX) - 0.18 * scale, Math.abs(z - segmentZ) - wall.halfDepth);
      if (gap < best) best = gap;
    }
    return best;
  }

  /**
   * How far a Bone Wall's bones reach from its center line toward `face` (+1 / -1 along z), `offsetX`
   * along its row: its C bows toward its owner's facing (the segments `boneWallHitsPoint` tests)
   */
  private boneWallFaceDepth(wall: BoneWall, offsetX: number, face: number): number {
    const owner = this.state.fighters[ownerSlotOf(wall)];
    const along = Math.min(1, Math.abs(offsetX) / (wall.halfWidth / 1.25));
    return wall.halfDepth + (0.22 - along * 0.16) * owner.facingZ * face;
  }

  /**
   * An enemy Bone Wall in a free-moving skeleton's way: its step from (fromX, fromZ) walked it into the
   * bones (from clear of them). A wall never lets one through: it latches on in reach, and with every
   * front slot on the wall taken it waits at the bones for one (or for the wall to go).
   */
  private enemyWallInWay(skel: Skeleton, target: FighterState, fromX: number, fromZ: number): boolean {
    for (const bw of this.state.boneWalls) {
      if (!bw.active || bw.ownerTeam !== target.team) continue;
      if (
        this.boneWallHitsPoint(bw, skel.x, skel.z, skel.radius) &&
        !this.boneWallHitsPoint(bw, fromX, fromZ, skel.radius)
      ) return true;
    }
    return false;
  }

  /**
   * An enemy Solar Wind crawls a skeleton inside its field to SOLAR_WIND_SPEED_MULT of its speed
   * (no damage). Armed, it is set off by a skeleton walking in, as by a ball (2v2: one after his teammate
   * whose way reaches him too: skeletonWindSun). Returns the multiplier.
   */
  private skeletonWindMult(skel: Skeleton, target: FighterState, dt: number): number {
    const sun = skeletonWindSun(skel, target, this.state.fighters);
    if (!sun) return 1;
    if (sun.sunWindTimer <= 0) {
      sun.sunWindTimer = SOLAR_WIND_DURATION_SEC;
      this.emit({ type: 'solar_wind', team: sun.team, x: sun.x, z: sun.z });
    }
    if (sun.sunrayTimer <= 0 && skel.windInterceptedBy !== sun.id) {
      skel.windInterceptedBy = sun.id;
      this.tryTriggerSunCounterOrb(sun, this.state.fighters[ownerSlotOf(skel)]);
    }
    skel.windShrinkTimer += dt;
    while (skel.windShrinkTimer >= SOLAR_WIND_SHRINK_SEC - 1e-6) {
      skel.windShrinkTimer -= SOLAR_WIND_SHRINK_SEC;
      skel.sizeMult *= SOLAR_WIND_SHRINK_MULT;
      skel.radius *= SOLAR_WIND_SHRINK_MULT;
      if (skel.radius < SKELETON_SOLAR_WIND_MIN_RADIUS) {
        this.emit({
          type: 'wind_burn',
          team: skel.ownerTeam,
          x: skel.x,
          z: skel.z,
          size: skel.radius,
          kind: 'projectile',
        });
        // Burnt live skeletons go straight to heaven (no Skull Marker, 0 Solar Orbs granted)
        this.ascendSkeleton(skel);
        break;
      }
    }
    return SOLAR_WIND_SPEED_MULT;
  }

  /**
   * Legacy bridge: a skeleton reaching its target (or latched on it) while an active `reflector`
   * (Flick) or `blocker` (Divine Aegis) SkillEntity is up is batted / parried to heaven.
   */
  private parrySkeleton(skel: Skeleton, target: FighterState): boolean {
    const reflector = this.skillEntities.findActiveByOwnerAndTag(target.id, 'reflector');
    if (
      reflector &&
      isFlickWindowLive(reflector) &&
      !reflector.hitTargetIds.has(`skel:${skel.id}`) &&
      hitboxHitsCircle(reflector.position.x, reflector.position.z, reflector.angle, reflector.hitbox, skel.x, skel.z, skel.radius)
    ) {
      reflector.hitTargetIds.add(`skel:${skel.id}`);
      const hit = computeFlickReflection(reflector, skel.x, skel.z);
      recordFlickContact(reflector, this, hit.contactX, hit.contactZ, hit.segment, 'projectile');
      this.ascendSkeleton(skel);
      return true;
    }
    const blocker = this.skillEntities.findActiveByOwnerAndTag(target.id, 'blocker');
    if (blocker) {
      recordDivineAegisBlock(blocker, this, true, false);
      swingDivineAegisEntity(blocker, skel.x - blocker.position.x, skel.z - blocker.position.z);
      this.emit({ type: 'shield_deflect', team: target.team, x: skel.x, z: skel.z });
      this.ascendSkeleton(skel);
      return true;
    }
    return false;
  }

  /**
   * In melee reach of its target: parried away (dies), or it latches on. Its first swing comes
   * quickly; a Requiem-raised skeleton latching on again keeps the swing rhythm it had.
   */
  private engageSkeleton(skel: Skeleton, target: FighterState): void {
    if (this.parrySkeleton(skel, target)) return;
    const laneCounts = this.frontSlotCounts(skel.ownerTeam, 0, target.id);
    skel.latchTargetId = 0;
    if (laneCounts.total >= SKELETON_MAX_FRONT_SLOTS) {
      skel.frontSlot = 'queue';
      const lanes: ('center' | 'left' | 'right')[] = ['center', 'left', 'right'];
      lanes.sort((a, b) => laneCounts[a] - laneCounts[b] || (a === 'center' ? -1 : b === 'center' ? 1 : 0));
      skel.queueLane = lanes[0];
      skel.latched = false;
      return;
    }
    skel.frontSlot = pickFrontSlot(laneCounts);
    skel.queueLane = null;
    skel.latched = true;
    skel.swingTimer = this.latchWindup(skel);
  }

  /**
   * Front slots a team's latched skeletons hold on one target: `targetId` 0 the enemy fighter (in a 2v2
   * the one in slot `fighterSlot`), else the entity id of the enemy guard they hack at, a Mr. Eyeball or
   * a Bone Wall (each target has its own SKELETON_MAX_FRONT_SLOTS)
   */
  private frontSlotCounts(team: Team, targetId: number, fighterSlot?: FighterId): FrontSlotCounts {
    const counts: FrontSlotCounts = { center: 0, left: 0, right: 0, total: 0 };
    const perFighter = targetId === 0 && fighterSlot !== undefined && this.state.fighters.length > 2;
    for (const other of this.state.skeletons) {
      if (
        other.active &&
        other.ownerTeam === team &&
        other.latched &&
        other.latchTargetId === targetId &&
        (!perFighter || other.targetSlot === fighterSlot) &&
        (other.frontSlot === 'center' || other.frontSlot === 'left' || other.frontSlot === 'right')
      ) {
        counts.total++;
        counts[other.frontSlot]++;
      }
    }
    return counts;
  }

  /**
   * The enemy guard a skeleton is latched onto (`latchTargetId`), if it still stands: a Mr. Eyeball or a
   * Bone Wall of its target's side. Null when it hacks at the fighter, or once the guard is gone
   * (killed, broken or expired).
   */
  private skeletonGuardTarget(skel: Skeleton, target: FighterState): SkeletonGuard | null {
    if (skel.latchTargetId === 0) return null;
    for (const guard of this.state.winions) {
      if (guard.active && guard.id === skel.latchTargetId && guard.ownerTeam === target.team) return guard;
    }
    for (const wall of this.state.boneWalls) {
      if (wall.active && wall.id === skel.latchTargetId && wall.ownerTeam === target.team) return wall;
    }
    return null;
  }

  /** Surface gap from a skeleton to an enemy guard (<= 0 touching): a Mr. Eyeball's round body, a wall's bones */
  private skeletonGuardGap(skel: Skeleton, guard: SkeletonGuard): number {
    if (isBoneWallGuard(guard)) return this.boneWallGap(guard, skel.x, skel.z) - skel.radius;
    return Math.hypot(guard.x - skel.x, guard.z - skel.z) - guard.radius - skel.radius;
  }

  /**
   * Latches onto the nearest enemy guard in its melee reach, a Mr. Eyeball or a Bone Wall within
   * SKELETON_ENGAGE_RANGE of touching it (by surface gap; an exact tie goes to the lower entity id),
   * passing over any with all its front slots taken. Returns true when it latched.
   */
  private engageNearestGuard(skel: Skeleton, target: FighterState): boolean {
    let best: SkeletonGuard | null = null;
    let bestGap = Infinity;
    for (const guard of this.state.winions) {
      if (!guard.active || guard.hp <= 0 || guard.ownerTeam !== target.team) continue;
      const gap = this.skeletonGuardGap(skel, guard);
      if (gap > SKELETON_ENGAGE_RANGE || !guardBeats(gap, guard.id, bestGap, best)) continue;
      if (this.frontSlotCounts(skel.ownerTeam, guard.id).total >= SKELETON_MAX_FRONT_SLOTS) continue;
      best = guard;
      bestGap = gap;
    }
    for (const wall of this.state.boneWalls) {
      if (!wall.active || wall.hitsLeft <= 0 || wall.ownerTeam !== target.team) continue;
      const gap = this.skeletonGuardGap(skel, wall);
      if (gap > SKELETON_ENGAGE_RANGE || !guardBeats(gap, wall.id, bestGap, best)) continue;
      if (this.frontSlotCounts(skel.ownerTeam, wall.id).total >= SKELETON_MAX_FRONT_SLOTS) continue;
      best = wall;
      bestGap = gap;
    }
    return best !== null && this.engageSkeletonGuard(skel, best);
  }

  /**
   * Latches onto an enemy guard in reach, on the guard's own front slots (no queue: with all
   * SKELETON_MAX_FRONT_SLOTS on it taken, it does not latch; past a Mr. Eyeball it keeps going, at a
   * Bone Wall it waits). The same windup and swing rhythm as on a fighter. Returns true when it latched.
   */
  private engageSkeletonGuard(skel: Skeleton, guard: SkeletonGuard): boolean {
    const laneCounts = this.frontSlotCounts(skel.ownerTeam, guard.id);
    if (laneCounts.total >= SKELETON_MAX_FRONT_SLOTS) return false;
    skel.latchTargetId = guard.id;
    skel.frontSlot = pickFrontSlot(laneCounts);
    skel.queueLane = null;
    skel.latched = true;
    skel.swingTimer = this.latchWindup(skel);
    return true;
  }

  /**
   * In melee reach of something to hack at (on first engaging and on every re-latch): its target
   * fighter comes first (latching on, queueing or parried away; one untouchable in reach only heals a
   * Cat Leap dodge), else the nearest enemy guard in reach, a Mr. Eyeball or a Bone Wall. Returns true
   * when it engaged (nothing more for it this tick).
   */
  private engageInReach(skel: Skeleton, target: FighterState, engageDist: number): boolean {
    if (Math.hypot(target.x - skel.x, target.z - skel.z) <= engageDist) {
      if (!this.dodgesHit(target)) {
        this.engageSkeleton(skel, target);
        return true;
      }
      // Its reach set off a Quick Step, which took it to heaven
      if (!skel.active) return true;
      this.healCatLeapDodge(target, `skeleton:${skel.id}`);
    }
    return this.engageNearestGuard(skel, target);
  }

  /**
   * Latched onto an enemy guard: it holds its front slot there and swings on the usual rhythm. On a
   * Mr. Eyeball: on the side facing its owner, the spread and depth of a fighter's slots grown by its
   * size, facing it. On a Bone Wall: the same three slots in a row against the face of the bones on the
   * side it came at them from, facing them. The guard gone (killed, broken or expired), it lets go with
   * its hits kept: a Q / W one marches on, free to latch on again; a second-life one chases again.
   * Returns false when the round ended.
   */
  private updateGuardLatchedSkeleton(skel: Skeleton, target: FighterState, speed: number, dt: number, forward: number): boolean {
    const guard = this.skeletonGuardTarget(skel, target);
    if (!guard) {
      this.releaseSkeletonLatch(skel, forward, isHunterSkeleton(skel));
      return true;
    }
    const side = skel.frontSlot === 'left' ? -1 : skel.frontSlot === 'right' ? 1 : 0;
    const offsetX = side * SKELETON_FRONT_X_SPREAD;
    let desiredZ: number;
    if (isBoneWallGuard(guard)) {
      const face = Math.sign(skel.z - guard.z) || target.facingZ;
      desiredZ = guard.z + face * (this.boneWallFaceDepth(guard, offsetX, face) + SKELETON_FRONT_DEPTH - FIGHTER_RADIUS);
    } else {
      const depth = SKELETON_FRONT_DEPTH + (guard.radius - FIGHTER_RADIUS);
      desiredZ = guard.z + target.facingZ * (side === 0 ? depth : depth * 0.72);
    }
    const desiredX = guard.x + offsetX;
    const dx = desiredX - skel.x;
    const dz = desiredZ - skel.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.035) {
      const move = Math.min(speed * dt, dist);
      skel.x = clamp(skel.x + (dx / dist) * move, -this.court.halfWidth + skel.radius, this.court.halfWidth - skel.radius);
      skel.z = clamp(skel.z + (dz / dist) * move, -this.court.halfLength + 0.35, this.court.halfLength - 0.35);
    }
    // Facing it: a Mr. Eyeball's center, a wall's bones straight ahead
    const fx = isBoneWallGuard(guard) ? 0 : guard.x - skel.x;
    const fz = guard.z - skel.z;
    const fLen = Math.hypot(fx, fz);
    if (fLen > 1e-6) {
      skel.dirX = fx / fLen;
      skel.dirZ = fz / fLen;
    }
    skel.swingTimer -= dt;
    if (skel.swingTimer <= 1e-6) {
      skel.swingTimer += SKELETON_SWING_SEC;
      skel.swingAnimTimer = SKELETON_SWING_ANIM_SEC;
      this.skeletonSwingGuard(guard, skel, forward);
      if (this.state.status !== 'playing') return false;
    }
    return true;
  }

  /**
   * Swing windup on latching on: a Q / W skeleton swings SKELETON_FIRST_SWING_SEC after every latch,
   * a re-latch after a broken one included (the sword hits it already landed still count); a hunter
   * raised by Requiem keeps the swing rhythm it had.
   */
  private latchWindup(skel: Skeleton): number {
    return isHunterSkeleton(skel) ? Math.max(skel.swingTimer, SKELETON_FIRST_SWING_SEC) : SKELETON_FIRST_SWING_SEC;
  }

  /**
   * Lets go of its target (it got past the latch-break leash, or is airborne / untouchable; or the
   * guard it hacked at is gone): the latch and its front slot are freed for a waiter. A Q / W skeleton marches on in its forward charge
   * (never backward, at most SKELETON_MAX_CHARGE_DEG off straight ahead), latching on again whoever it
   * reaches, until it dies or walks off past the far baseline; one chasing (a hunter, or any skeleton
   * under Requiem's forced chase) keeps its heading and chases again.
   */
  private releaseSkeletonLatch(skel: Skeleton, forward: number, chasing: boolean): void {
    skel.latched = false;
    skel.latchTargetId = 0;
    skel.frontSlot = null;
    skel.queueLane = null;
    if (chasing) return;
    const ahead = skel.dirZ * forward;
    if (ahead <= 0.25) {
      skel.dirX = 0;
      skel.dirZ = forward;
      return;
    }
    const maxAngle = (SKELETON_MAX_CHARGE_DEG * Math.PI) / 180;
    const angle = clamp(Math.atan2(skel.dirX, ahead), -maxAngle, maxAngle);
    skel.dirX = Math.sin(angle);
    skel.dirZ = forward * Math.cos(angle);
  }

  /** A step toward the target, stopping at arm's length (a hunter goes any way it has to) */
  private stepSkeletonToward(skel: Skeleton, target: FighterState, step: number, forward: number, anyWay: boolean): void {
    const dx = target.x - skel.x;
    const dz = target.z - skel.z;
    const dist = Math.hypot(dx, dz);
    const standoff = skel.radius + target.radius + 0.04;
    if (dist <= standoff || dist < 1e-6) return;
    const move = Math.min(step, dist - standoff);
    const nx = dx / dist;
    const nz = dz / dist;
    skel.x = clamp(skel.x + nx * move, -this.court.halfWidth + skel.radius, this.court.halfWidth - skel.radius);
    if (anyWay) {
      skel.z = clamp(skel.z + nz * move, -this.court.halfLength + 0.35, this.court.halfLength - 0.35);
      skel.dirX = nx;
      skel.dirZ = nz;
      return;
    }
    if (nz * forward > 0) {
      skel.z += nz * move;
    }
    const fLen = Math.hypot(nx, Math.max(0.15, nz * forward));
    skel.dirX = nx / fLen;
    skel.dirZ = forward * (Math.max(0.15, nz * forward) / fLen);
  }

  /** Whether a skeleton goes for this enemy: in 1v1 every enemy skeleton does; in a 2v2 the one it is on (targetSlot) */
  private skeletonTargets(skel: Readonly<Skeleton>, fighter: Readonly<FighterState>): boolean {
    return this.state.fighters.length <= 2 || skel.targetSlot === fighter.id;
  }

  /**
   * The enemy fighter a skeleton goes for. 1v1: its owner's opponent. 2v2: the one it rose against
   * (targetSlot), until either an enemy steps into its melee reach while it walks free (it goes for
   * whoever it reaches first, as in 1v1) or its target is knocked out (it lets go of him, as if he got
   * away, and turns on the nearest enemy left).
   */
  private skeletonTargetOf(skel: Skeleton, owner: FighterState): FighterState {
    const fighters = this.state.fighters;
    if (fighters.length <= 2) return this.getOpponent(owner);
    let target = skel.targetSlot === undefined ? null : fighters[skel.targetSlot];
    if (target && target.hp <= 0) {
      if (skel.latched || skel.frontSlot === 'queue') {
        this.releaseSkeletonLatch(skel, owner.facingZ, isHunterSkeleton(skel) || requiemInEffect(owner));
      }
      target = null;
    }
    if (!skel.latched && skel.frontSlot !== 'queue') {
      // The enemy it reaches first (fighters are in slot order: an exact tie goes to the lower slot)
      let reached: FighterState | null = null;
      let bestGap = Infinity;
      for (const f of fighters) {
        if (f.team === skel.ownerTeam || f.hp <= 0) continue;
        const gap = Math.hypot(f.x - skel.x, f.z - skel.z) - skel.radius - f.radius;
        if (gap <= SKELETON_ENGAGE_RANGE && gap < bestGap) {
          reached = f;
          bestGap = gap;
        }
      }
      if (reached) target = reached;
    }
    target ??= nearestLivingEnemy(fighters, skel.ownerTeam, skel.x, skel.z) ?? this.getOpponent(owner);
    skel.targetSlot = target.id;
    return target;
  }

  /** Fill vacant frontal slots from the nearest queued skeletons, without exceeding three latches. */
  private promoteWaitingSkeletons(target: FighterState): void {
    if (this.isInvulnerable(target) || target.hp <= 0) return;
    let occCenter = false;
    let occLeft = false;
    let occRight = false;
    let waitCenter: Skeleton | null = null;
    let waitLeft: Skeleton | null = null;
    let waitRight: Skeleton | null = null;
    let distCenter = Infinity;
    let distLeft = Infinity;
    let distRight = Infinity;

    const skeletons = this.state.skeletons;
    for (let i = 0; i < skeletons.length; i++) {
      const skel = skeletons[i];
      if (!skel.active || skel.ownerTeam === target.team || !this.skeletonTargets(skel, target)) continue;
      if (skel.latched && skel.latchTargetId === 0 && skel.frontSlot && skel.frontSlot !== 'queue') {
        if (skel.frontSlot === 'center') occCenter = true;
        else if (skel.frontSlot === 'left') occLeft = true;
        else if (skel.frontSlot === 'right') occRight = true;
      } else if (skel.frontSlot === 'queue' && skel.queueLane) {
        const d = Math.hypot(skel.x - target.x, skel.z - target.z);
        if (skel.queueLane === 'center' && d < distCenter) {
          distCenter = d;
          waitCenter = skel;
        } else if (skel.queueLane === 'left' && d < distLeft) {
          distLeft = d;
          waitLeft = skel;
        } else if (skel.queueLane === 'right' && d < distRight) {
          distRight = d;
          waitRight = skel;
        }
      }
    }

    if (!occCenter && waitCenter) {
      waitCenter.frontSlot = 'center';
      waitCenter.queueLane = null;
      waitCenter.latched = true;
      waitCenter.latchTargetId = 0;
      waitCenter.swingTimer = this.latchWindup(waitCenter);
    }
    if (!occLeft && waitLeft) {
      waitLeft.frontSlot = 'left';
      waitLeft.queueLane = null;
      waitLeft.latched = true;
      waitLeft.latchTargetId = 0;
      waitLeft.swingTimer = this.latchWindup(waitLeft);
    }
    if (!occRight && waitRight) {
      waitRight.frontSlot = 'right';
      waitRight.queueLane = null;
      waitRight.latched = true;
      waitRight.latchTargetId = 0;
      waitRight.swingTimer = this.latchWindup(waitRight);
    }
  }

  /**
   * Skeletons: a Q / W skeleton charges forward (gently drifting toward its target's lane, never
   * backward), latches in reach and swings; when its target gets away (past the latch-break leash,
   * or airborne) it lets go and marches on, latching on again whoever it reaches, and is taken to
   * heaven only once it walks past the enemy baseline unlatched. A Requiem-raised one hunts: it walks
   * straight at its target, lets go and chases again when the target gets away, and never walks off -
   * it only dies when something hits it or once it has landed its last swing. An enemy Mr. Eyeball or
   * Bone Wall in reach (with the fighter not) is latched onto and hacked at the same way until it is
   * gone, and a Bone Wall in its way never lets it walk through.
   */
  private updateSkeletons(dt: number): void {
    if (this.state.status !== 'playing') return;
    const maxAngle = (SKELETON_MAX_CHARGE_DEG * Math.PI) / 180;
    for (const skel of this.state.skeletons) {
      if (!skel.active) continue;
      skel.age += dt;
      skel.swingAnimTimer = Math.max(0, skel.swingAnimTimer - dt);

      const owner = this.state.fighters[ownerSlotOf(skel)];
      const target = this.skeletonTargetOf(skel, owner);
      this.promoteWaitingSkeletons(target);
      const forward = owner.facingZ;
      const hunter = isHunterSkeleton(skel);
      const catLeaping = isCatLeaping(target);
      // (ON, or lingering as his arms come down)
      const requiem = requiemInEffect(owner);
      const requiemForcedChase = hunter || requiem;

      // Requiem boosts its speed; an enemy Solar Wind crawls it
      const speed =
        SKELETON_SPEED * (requiem ? REQUIEM_SKELETON_SPEED_MULT : 1) * this.skeletonWindMult(skel, target, dt);
      if (!skel.active) continue;

      if (skel.frontSlot === 'queue') {
        if (catLeaping) {
          // Cat Leap never clings/holds queued skeletons: detach and continue forward (unless Requiem chases)
          skel.frontSlot = null;
          skel.queueLane = null;
          if (!requiemForcedChase && skel.dirZ * forward <= 0.25) {
            skel.dirX = 0;
            skel.dirZ = forward;
          }
        } else {
          const laneX =
            skel.queueLane === 'left'
              ? target.x - SKELETON_FRONT_X_SPREAD
              : skel.queueLane === 'right'
                ? target.x + SKELETON_FRONT_X_SPREAD
                : target.x;
          let behindZ = target.z - target.facingZ * (SKELETON_FRONT_DEPTH + SKELETON_QUEUE_DEPTH);
          for (const front of this.state.skeletons) {
            if (
              front.active &&
              front.ownerTeam === skel.ownerTeam &&
              front.latched &&
              front.latchTargetId === 0 &&
              front.frontSlot === skel.queueLane &&
              this.skeletonTargets(front, target)
            ) {
              behindZ = front.z - target.facingZ * SKELETON_QUEUE_DEPTH;
              break;
            }
          }
          const dx = laneX - skel.x;
          const dz = behindZ - skel.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.05) {
            const move = Math.min(speed * dt, dist);
            skel.x = clamp(skel.x + (dx / dist) * move, -this.court.halfWidth + skel.radius, this.court.halfWidth - skel.radius);
            skel.z = clamp(skel.z + (dz / dist) * move, -this.court.halfLength + 0.35, this.court.halfLength - 0.35);
            skel.dirX = dx / dist;
            skel.dirZ = dz / dist;
          }
          continue;
        }
      }

      if (skel.latched && skel.latchTargetId !== 0) {
        if (!this.updateGuardLatchedSkeleton(skel, target, speed, dt, forward)) return;
        continue;
      }

      if (skel.latched) {
        const dist = Math.hypot(target.x - skel.x, target.z - skel.z);
        const breakDist = SKELETON_LATCH_BREAK_DIST + Math.max(0, target.radius - FIGHTER_RADIUS);
        if (catLeaping) {
          // Cat Leap shakes it off without popping the skeleton to heaven: it stays grounded and
          // marches on (unless Requiem's forced chase applies), free to latch on again after the leap
          this.healCatLeapDodge(target, `skeleton:${skel.id}`);
          this.releaseSkeletonLatch(skel, forward, requiemForcedChase);
        } else if (this.isInvulnerable(target) || target.hp <= 0 || dist > breakDist) {
          if (this.isInvulnerable(target)) {
            this.healCatLeapDodge(target, `skeleton:${skel.id}`);
          }
          // Out of the leash (or untouchable): a Q / W skeleton lets go and marches on, hits kept;
          // a hunter lets go and chases again
          this.releaseSkeletonLatch(skel, forward, hunter);
        } else {
          // A Flick armed / an Aegis raised with it latched on: batted away
          if (this.parrySkeleton(skel, target)) continue;
          if (skel.frontSlot === 'center' || skel.frontSlot === 'left' || skel.frontSlot === 'right') {
            const desiredX =
              skel.frontSlot === 'left'
                ? target.x - SKELETON_FRONT_X_SPREAD
                : skel.frontSlot === 'right'
                  ? target.x + SKELETON_FRONT_X_SPREAD
                  : target.x;
            const desiredZ =
              target.z +
              target.facingZ *
                (skel.frontSlot === 'center' ? SKELETON_FRONT_DEPTH : SKELETON_FRONT_DEPTH * 0.72);
            const dx = desiredX - skel.x;
            const dz = desiredZ - skel.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.035) {
              const move = Math.min(speed * dt, dist);
              skel.x = clamp(skel.x + (dx / dist) * move, -this.court.halfWidth + skel.radius, this.court.halfWidth - skel.radius);
              skel.z = clamp(skel.z + (dz / dist) * move, -this.court.halfLength + 0.35, this.court.halfLength - 0.35);
              skel.dirX = dx / dist;
              skel.dirZ = dz / dist;
            }
          }
          if (!(skel.frontSlot === 'center' || skel.frontSlot === 'left' || skel.frontSlot === 'right')) {
            this.stepSkeletonToward(skel, target, speed * dt, forward, hunter);
          }
          skel.swingTimer -= dt;
          if (skel.swingTimer <= 1e-6) {
            skel.swingTimer += SKELETON_SWING_SEC;
            skel.swingAnimTimer = SKELETON_SWING_ANIM_SEC;
            // An armed Quick Step goes off as the blade lands: he blinks out from under it, and every
            // skeleton on him (this one included) is taken to heaven, none left latched on either side
            if (this.quickStepsAway(target)) continue;
            this.skeletonSwingHit(owner, target, skel);
            if (this.state.status !== 'playing') return;
          }
          continue;
        }
      }

      const engageDist = skel.radius + target.radius + SKELETON_ENGAGE_RANGE;
      if (this.engageInReach(skel, target, engageDist)) continue;

      const fromX = skel.x;
      const fromZ = skel.z;
      if (hunter || (catLeaping && requiem)) {
        // Requiem forced chase: straight toward its target, whichever way that is
        this.stepSkeletonToward(skel, target, speed * dt, forward, true);
      } else {
        // Gentle forward charge: never redirected by Cat Leap when Requiem is inactive
        if (!catLeaping) {
          const aheadZ = (target.z - skel.z) * forward;
          if (aheadZ > SKELETON_LOCK_AHEAD_Z) {
            const desiredAngle = clamp(Math.atan2(target.x - skel.x, aheadZ), -maxAngle, maxAngle);
            const currentAngle = Math.atan2(skel.dirX, skel.dirZ * forward);
            const maxTurn = SKELETON_TURN_RAD_PER_SEC * dt;
            const nextAngle = clamp(
              currentAngle + clamp(desiredAngle - currentAngle, -maxTurn, maxTurn),
              -maxAngle,
              maxAngle,
            );
            skel.dirX = Math.sin(nextAngle);
            skel.dirZ = forward * Math.cos(nextAngle);
          }
        } else if (skel.dirZ * forward <= 0.1) {
          skel.dirX = 0;
          skel.dirZ = forward;
        }

        skel.x = clamp(skel.x + skel.dirX * speed * dt, -this.court.halfWidth + skel.radius, this.court.halfWidth - skel.radius);
        skel.z += skel.dirZ * speed * dt;
      }
      // An enemy Bone Wall's bones hold it up: it never walks through them
      if (this.enemyWallInWay(skel, target, fromX, fromZ)) {
        skel.x = fromX;
        skel.z = fromZ;
      }

      if (this.engageInReach(skel, target, engageDist)) continue;

      // Past the opponent's baseline without latching (a released one included) -> taken to Heaven
      // (no skull marker); a hunter never walks off
      if (!hunter && skel.z * forward >= skeletonAscendZ(this.court)) {
        this.ascendSkeleton(skel);
      }
    }
  }

  /**
   * Skelly Belly E Requiem: toggle the aura-farming pose ON / OFF (REQUIEM_COOLDOWN_SEC cooldown on end,
   * REQUIEM_SPEED_MULT movement speed while ON).
   * ON: arms spread wide (no Q / W), revives 1 dead skeleton every REQUIEM_REVIVE_INTERVAL_SEC (oldest /
   * soonest-to-expire skull first), allied skeletons move REQUIEM_SKELETON_SPEED_MULT times as fast, and his side's spawner
   * pops Skeletons (updateRequiemSpawner). A raised skeleton is on its second life: its next death sends
   * it to heaven.
   * OFF: Q / W stay locked REQUIEM_QW_UNLOCK_SEC while his arms come down, and for that window all of
   * Requiem's effects linger on (requiemInEffect), then stop.
   */
  public toggleSkellyRequiem(fighter: FighterState): void {
    if (fighter.skellyRequiem) {
      this.endSkellyRequiem(fighter);
      return;
    }
    if (fighter.ultCooldown > 0 || fighter.jumpTimer > 0 || fighter.hp <= 0) return;
    fighter.skellyRequiem = true;
    fighter.skellyRequiemTime = 0;
    fighter.skellyRequiemCount += 1;
    // The revive countdown keeps what an earlier Requiem built up, but a Requiem never starts ready:
    // switching it on is never an instant revive, and flicking it on and off never raises skulls faster
    if (fighter.skellyReviveTimer <= 1e-6) fighter.skellyReviveTimer = REQUIEM_REVIVE_INTERVAL_SEC;
    // Same for his spawner's pop countdown (it never rests at 0, so this only guards an old snapshot)
    if (fighter.skellyRequiemPopTimer <= 1e-6) fighter.skellyRequiemPopTimer = REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC;
    this.noteSkillCast(fighter, 'e');
    this.emit({
      type: 'skill',
      team: fighter.team,
      warriorId: fighter.warriorId,
      skillId: 'skelly_requiem',
      x: fighter.x,
      z: fighter.z,
    });
    // Aura farming with nothing to raise and nobody to command: the awkward sting
    if (
      skellyRequiemStateOf(
        this.countSkulls(fighter.id),
        this.countSkeletons(fighter.id),
        this.hasStandingBoneWall(fighter.id),
      ) === 'empty'
    ) {
      this.emit({
        type: 'skill',
        team: fighter.team,
        warriorId: fighter.warriorId,
        skillId: 'skelly_requiem_empty',
        x: fighter.x,
        z: fighter.z,
      });
    }
  }

  /** Fighter `owner`'s own Skull Markers (cremated ones aside), skeletons and standing Bone Walls */
  private countSkulls(owner: FighterId): number {
    let n = 0;
    for (const sk of this.state.skulls) if (sk.active && ownerSlotOf(sk) === owner && sk.state !== 'cremated') n++;
    return n;
  }

  private countSkeletons(owner: FighterId): number {
    let n = 0;
    for (const s of this.state.skeletons) if (s.active && ownerSlotOf(s) === owner) n++;
    return n;
  }

  private hasStandingBoneWall(owner: FighterId): boolean {
    for (const wall of this.state.boneWalls) if (wall.active && ownerSlotOf(wall) === owner) return true;
    return false;
  }

  /**
   * Requiem OFF (toggled or interrupted): the arms come down, Q / W locked for REQUIEM_QW_UNLOCK_SEC, and
   * all Requiem does lingers on through that window (requiemInEffect), its countdowns keeping their progress
   */
  private endSkellyRequiem(fighter: FighterState): void {
    if (!fighter.skellyRequiem) return;
    fighter.skellyRequiem = false;
    fighter.skellyRequiemTime = 0;
    fighter.ultCooldown = REQUIEM_COOLDOWN_SEC;
    fighter.skellyHandsLockTimer = REQUIEM_QW_UNLOCK_SEC;
    this.emit({
      type: 'skill',
      team: fighter.team,
      warriorId: fighter.warriorId,
      skillId: 'skelly_requiem_end',
      x: fighter.x,
      z: fighter.z,
    });
  }

  /**
   * Requiem's travel-speed multiplier for `team`'s shots right now: REQUIEM_SKELETON_SPEED_MULT while a
   * living Skelly Belly on that side has it in effect (requiemInEffect: ON, or its linger), else 1. In a
   * 2v2 it reaches his teammate's shots too, the fall of his God's Knight teammate's God's Hand (its
   * launch alone: GODS_HAND_SKILL reads this each tick, godsHandTiming.ts) and the steering of his Sun
   * teammate's Sunray (its beam's sweep alone: its damage, ticks, channel and cooldown stand). That benefit
   * was asked for with no cost to the teammate, so it is not a SHARED_TEAM_BUFFS entry (teamBuffs.ts). It
   * only speeds things up: no cooldown, attack cycle, cast rate or cast lock is touched.
   */
  public requiemShotMult(team: Team): number {
    return this.requiemSkellyOf(team) ? REQUIEM_SKELETON_SPEED_MULT : 1;
  }

  /**
   * The living Skelly Belly on `team` with Requiem in effect right now (ON, or lingering as his arms come
   * down: requiemInEffect; the first in slot order), or null
   */
  private requiemSkellyOf(team: Team): FighterState | null {
    for (const f of this.state.fighters) {
      if (f.team === team && requiemInEffect(f) && !this.isOut(f)) return f;
    }
    return null;
  }

  /**
   * Requiem's payout as a boosted shot of his side ends at (x, z) (its caller drops the shot): a back
   * or side wall leaves 1 Skull Marker there (the Skeleton Ball's wall-shatter skull: dropWallSkull);
   * any other end pops out 1 Skeleton for him (the Skeleton Ball's own: knocked back off a hit or a
   * guard, launchSkeletonHop, or on the spot in a Solar Wind or a Soul Siphon), credited to E, from his
   * pool (its cap recycling the oldest, as always). Only an end pays: a hit a shot flies on after (a
   * Hellfire tick, a Sacred Sword's pierce) or a wall bounce never does. It pays only if, right then,
   * the shot is carrying the boost and still flies for his side with Requiem in effect and him up (ON or
   * lingering as his arms come down: requiemInEffect; not once Flicked or parried away, nor once its linger
   * has run out or he is down), never for a Skeleton Ball (its
   * own rules stand) or a sword no longer in flight, and at most once a shot (requiemSpawnUsed).
   * Seeded: the bounces draw from the match's RNG like the Skeleton Ball's.
   */
  public endRequiemShot(proj: Projectile, cause: SkeletonBallBurstCause | 'back_wall' | 'side_wall', x: number, z: number): void {
    if (this.state.status !== 'playing') return;
    if (proj.isSkeletonBall || proj.requiemSpawnUsed || (proj.requiemMult ?? 1) <= 1) return;
    if (proj.isStuckSword || proj.stuckWallId !== undefined) return;
    const skelly = this.requiemSkellyOf(proj.ownerTeam);
    if (!skelly) return;
    proj.requiemSpawnUsed = true;
    if (cause === 'back_wall' || cause === 'side_wall') {
      // Where it went through the wall (it is dropped a little way past it)
      const wx = clamp(x, -this.court.halfWidth, this.court.halfWidth);
      const wz = clamp(z, -this.court.halfLength, this.court.halfLength);
      this.emit({ type: 'requiem_shot_end', team: skelly.team, x: wx, z: wz, outcome: 'skull' });
      this.dropWallSkull(skelly.id, wx, wz, proj.vz, proj.ownerTeam, cause === 'back_wall' ? 'back' : 'side');
      return;
    }
    this.emit({ type: 'requiem_shot_end', team: skelly.team, x, z, outcome: 'skeleton' });
    if (cause === 'solar_wind' || cause === 'siphon') {
      this.spawnBallSkeleton(skelly.id, x, z, cause, proj.id, 0, true);
      return;
    }
    this.launchSkeletonHop(proj.id, shotTravelZ(proj), skelly.id, skelly.team, x, z, cause, true);
  }

  /**
   * Requiem's boost on a shot in flight, before it moves this step. Its velocity, and the speed a Solar
   * Wind holding it will hand back (windBaseSpeed), are scaled by the change from the multiplier it
   * carries (requiemMult) to the one its side's Requiem gives now. So it is applied once however often
   * Requiem is re-cast, and undone the step Requiem ends; a Divine Aegis parry or a Flick undoes it at
   * once (clearRequiemBoost: only ownerTeam counts, and such a shot flies for the other side now, boosted
   * only if Requiem is ON there, at once: the parry or the Flick calls this with `dt` 0). It never changes
   * a shot's path, pierce or ricochets. A shot it reaches already flying (past its first step) is marked
   * for the renderer's pop (requiemBoostedAt). It draws no random number.
   */
  private applyRequiemShotBoost(proj: Projectile, dt: number): void {
    const want = this.requiemShotMult(proj.ownerTeam);
    const had = proj.requiemMult ?? 1;
    if (want === had) return;
    this.rescaleRequiemBoost(proj, want);
    if (want > had && proj.age - dt > 1e-9) proj.requiemBoostedAt = proj.age;
  }

  /**
   * A Divine Aegis parry or a Flick sends a shot back: Requiem's boost leaves it at once, before the
   * return's speed is read, so it goes back as fast as it would have unboosted, its return and ricochets
   * as ever. It pays nothing for the side it left (endRequiemShot: it no longer flies for it); it is only
   * boosted again if it flies for a side with Requiem ON, and then there and then (the parry or the Flick
   * applies applyRequiemShotBoost once its return is set): an enemy shot Skelly Belly's teammate turns
   * onto his side is his side's shot from that moment, paying out once where it ends.
   */
  private clearRequiemBoost(proj: Projectile): void {
    if ((proj.requiemMult ?? 1) !== 1) this.rescaleRequiemBoost(proj, 1);
  }

  /** Scales a shot's flight from the Requiem multiplier it carries to `want` (1 = unboosted) */
  private rescaleRequiemBoost(proj: Projectile, want: number): void {
    const k = want / (proj.requiemMult ?? 1);
    proj.vx *= k;
    proj.vz *= k;
    if (proj.windBaseSpeed !== undefined) proj.windBaseSpeed *= k;
    // A Hellfire column's own line under its fan (its fan rate follows its new speed by itself)
    if (proj.spreadDriftVx !== undefined) proj.spreadDriftVx *= k;
    proj.requiemMult = want === 1 ? undefined : want;
  }

  /**
   * Requiem while it is in effect (requiemInEffect: ON, and through its REQUIEM_QW_UNLOCK_SEC linger as his
   * arms come down): the revive countdown runs and his side's spawner pops (updateRequiemSpawner, once a
   * side). Once it is over, or he is down, nothing runs and both countdowns hold their progress.
   */
  private updateSkellyRequiem(fighter: FighterState, dt: number): void {
    if (!requiemInEffect(fighter)) {
      this.unbindRequiemSpawner(fighter);
      return;
    }
    if (fighter.skellyRequiem) fighter.skellyRequiemTime += dt;
    // Counts down only while in effect; ready with no skull to raise, it waits at 0 for the next one to fall
    fighter.skellyReviveTimer = Math.max(0, fighter.skellyReviveTimer - dt);
    if (fighter.skellyReviveTimer <= 1e-6 && this.reviveClosestSkull(fighter)) {
      fighter.skellyReviveTimer = REQUIEM_REVIVE_INTERVAL_SEC;
    }
    // Once a side, however many of its Skelly Bellies have it in effect (a second one never doubles the beat)
    if (this.requiemSkellyOf(fighter.team) === fighter) this.updateRequiemSpawner(fighter, dt);
    else this.unbindRequiemSpawner(fighter);
  }

  /**
   * Requiem's Universal 1-Spawner Rule, for `skelly` (his side's first Skelly Belly with Requiem in
   * effect). Each tick it binds the one spawner of his side closest to the enemy's baseline
   * (bindRequiemSpawner), so a closer one coming up, or the bound one going, swaps the spawn point at once.
   * His one clock (skellyRequiemPopTimer) runs only while a spawner is bound: it keeps its progress across
   * toggles, swaps and stretches with none bound, and a pop always leaves it a full beat or nearly, so it
   * never starts ready and a swap never pops twice. Due, it pops 1 Skeleton every
   * REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC (a tick's leftover carried so the beat never drifts) just outside
   * the bound spawner (requiemPopSpot: his own left first, then strictly alternating, whichever spawner it
   * is; inside the side walls and the baselines). Raised by the Requiem: on its second life (hunter) and
   * flagged `Skeleton.noSkull` (no skull however it ends), from his pool, boosted like the rest,
   * credited to E. A spawner going leaves nothing behind (no Skull Marker), and a Sacred Sword planting
   * is no shot ending (no payout). Draws no random number.
   */
  private updateRequiemSpawner(skelly: FighterState, dt: number): void {
    if (!this.bindRequiemSpawner(skelly)) return;
    skelly.skellyRequiemPopTimer -= dt;
    if (skelly.skellyRequiemPopTimer > 1e-6) return;
    skelly.skellyRequiemPopTimer += REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC;
    if (skelly.skellyRequiemPopTimer <= 1e-6) skelly.skellyRequiemPopTimer = REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC;
    const spot = requiemPopSpot(
      skelly.skellyRequiemSpawnerX,
      skelly.skellyRequiemSpawnerZ,
      skelly.skellyRequiemSpawnerHalfWidth,
      skelly.skellyRequiemPopSide,
      skelly.facingZ,
      this.court.halfWidth,
      this.court.p1BaselineZ,
    );
    skelly.skellyRequiemPopSide = skelly.skellyRequiemPopSide === -1 ? 1 : -1;
    // (on its second life, and a Bone Wall's: heaven, never a skull)
    this.spawnSkeleton(skelly.id, spot.x, spot.z, 'e', true, 0, true);
    const spawner = skelly.skellyRequiemSpawner ?? 'bone_wall';
    const spawnerId = skelly.skellyRequiemSpawnerId;
    this.emit(
      spawner === 'sunray'
        ? {
            type: 'requiem_revive',
            team: skelly.team,
            x: spot.x,
            z: spot.z,
            spawner,
            spawnerId,
            cast: this.state.fighters[spawnerId]?.sunrayEndCount ?? 0,
          }
        : { type: 'requiem_revive', team: skelly.team, x: spot.x, z: spot.z, spawner, spawnerId },
    );
  }

  /**
   * Binds `skelly`'s side's Requiem spawner for this tick (skellyRequiemSpawner*: its kind, id, spot and
   * half width), or unbinds it, and says whether one is bound. Its spawners (2v2: his teammate's too;
   * never an enemy's, a Skeleton, or a Cursed Ritual Circle): a Bone Wall standing (not
   * broken), a Sacred Sword planted past the far baseline (not one stuck in a Bone Wall, nor in flight),
   * a Tangled Yarn Patch on the floor (not its lob in the air), a Sunray's beam tip while it fires (where
   * the beam ends: cut short at a Bone Wall or a Winion, or at the mouth of a Demzo gulping it), and a Winion.
   * Each stands at its spot kept inside the side walls and the baselines (a sword planted past the far
   * baseline stands on it); the one whose spot is closest to the enemy's baseline is bound, a tie going
   * to the first kind in that order, then to the lowest id (the oldest; a patch or a beam: its
   * fighter's slot), so a swap is as deterministic as the rest.
   */
  private bindRequiemSpawner(skelly: FighterState): boolean {
    const team = skelly.team;
    const pick = this.requiemPick;
    pick.kind = null;
    pick.depth = Infinity;
    pick.enemyBaselineZ = skelly.facingZ < 0 ? this.court.p2BaselineZ : this.court.p1BaselineZ;
    for (const wall of this.state.boneWalls) {
      if (wall.active && !wall.wallBroken && wall.ownerTeam === team && this.isSubSkillEnabled(skelly.id, 'skelly_requiem_wall_pop')) {
        this.considerRequiemSpawner('bone_wall', wall.id, wall.x, wall.z, wall.halfWidth);
      }
    }
    for (const proj of this.state.projectiles) {
      if (proj.isStuckSword && proj.ownerTeam === team && (proj.groundTimer ?? 0) > 0) {
        this.considerRequiemSpawner('sword', proj.id, proj.x, proj.z, proj.halfWidth ?? proj.radius);
      }
    }
    const fighters = this.state.fighters;
    for (const cat of fighters) {
      if (cat.team === team && cat.yarnLobTimer <= 0 && cat.yarnPatchTimer > 0) {
        this.considerRequiemSpawner('yarn_patch', cat.id, cat.yarnPatchX, cat.yarnPatchZ, CAT_YARN_PATCH_HALF_WIDTH);
      }
    }
    for (const sun of fighters) {
      if (sun.team !== team || sun.sunrayTimer <= 0 || sun.hp <= 0 || this.isOut(sun)) continue;
      const beam = fighterSunrayBeam(sun, this.sunrayGulpedBy(sun) ?? undefined, this.court.halfWidth, this.court);
      this.considerRequiemSpawner(
        'sunray',
        sun.id,
        beam.startX + beam.dirX * beam.length,
        beam.startZ + beam.dirZ * beam.length,
        SUNRAY_HALF_WIDTH,
      );
    }
    for (const w of this.state.winions) {
      if (w.active && w.hp > 0 && w.ownerTeam === team) this.considerRequiemSpawner('winion', w.id, w.x, w.z, w.radius);
    }
    if (pick.kind === null) {
      this.unbindRequiemSpawner(skelly);
      return false;
    }
    skelly.skellyRequiemSpawner = pick.kind;
    skelly.skellyRequiemSpawnerId = pick.id;
    skelly.skellyRequiemSpawnerX = pick.x;
    skelly.skellyRequiemSpawnerZ = pick.z;
    skelly.skellyRequiemSpawnerHalfWidth = pick.halfWidth;
    return true;
  }

  /**
   * One candidate for bindRequiemSpawner (called kind by kind, in its tie order): kept if its spot is
   * closer to the enemy's baseline than the pick so far, or as close, of the same kind, with a lower id
   */
  private considerRequiemSpawner(kind: RequiemSpawnerKind, id: number, x: number, z: number, halfWidth: number): void {
    const pick = this.requiemPick;
    const spotX = clamp(x, -this.court.halfWidth, this.court.halfWidth);
    const spotZ = clamp(z, this.court.p2BaselineZ, this.court.p1BaselineZ);
    const depth = Math.abs(pick.enemyBaselineZ - spotZ);
    if (depth > pick.depth || (depth === pick.depth && (pick.kind !== kind || id >= pick.id))) return;
    pick.kind = kind;
    pick.id = id;
    pick.x = spotX;
    pick.z = spotZ;
    pick.halfWidth = halfWidth;
    pick.depth = depth;
  }

  /** No Requiem spawner bound for `skelly` (its spot is left where it was, for the renderer's fade) */
  private unbindRequiemSpawner(skelly: FighterState): void {
    if (skelly.skellyRequiemSpawner === null) return;
    skelly.skellyRequiemSpawner = null;
    skelly.skellyRequiemSpawnerId = 0;
  }

  /**
   * Skelly Belly's Requiem on his God's Knight teammate's God's Hand (2v2): the fist landing while a
   * Skelly Belly of his side is up with Requiem in effect (ON or lingering: requiemInEffect; whatever it
   * was as it fell) pays out once, as one of
   * his side's boosted shots ending would (endRequiemShot), credited to E: on an enemy, 1 Skeleton
   * knocked back off the hit as a Skeleton Ball's (launchSkeletonHop: SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX
   * back toward God's Knight's side, one draw); on nobody, 1 Skull Marker as off a back wall (dropWallSkull:
   * the Skeleton Ball's back-wall shatter skull, SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX in from the
   * enemy's back wall, two draws), both from (x, z) where it struck. A hand crushing both enemies still
   * pays once (`data.requiemPaid`); none once the match is over.
   */
  private payGodsHandRequiem(gk: FighterState, entity: SkillEntity, hit: boolean, x: number, z: number): void {
    if (this.state.status !== 'playing' || entity.data.requiemPaid === true) return;
    const skelly = this.requiemSkellyOf(gk.team);
    if (!skelly) return;
    entity.data.requiemPaid = true;
    this.emit({ type: 'requiem_shot_end', team: skelly.team, x, z, outcome: hit ? 'skeleton' : 'skull' });
    if (hit) this.launchSkeletonHop(0, gk.facingZ, skelly.id, skelly.team, x, z, 'hit', true);
    else this.dropWallSkull(skelly.id, x, z, gk.facingZ, gk.team, 'back');
  }

  /**
   * Revives 1 dead skeleton strictly choosing the oldest / soonest-to-expire eligible allied Skull Marker
   * (lowest remaining `lifeTimer`, deterministic tie-break on lowest `id`; blocks transitioning & cremated).
   */
  private reviveClosestSkull(fighter: FighterState): boolean {
    let best: SkullMarker | null = null;
    let bestLife = Infinity;
    for (const sk of this.state.skulls) {
      if (!sk.active || ownerSlotOf(sk) !== fighter.id) continue;
      if (sk.state === 'transitioning' || sk.state === 'cremated') continue;
      if (
        sk.lifeTimer < bestLife - 1e-9 ||
        (Math.abs(sk.lifeTimer - bestLife) <= 1e-9 && (!best || sk.id < best.id))
      ) {
        bestLife = sk.lifeTimer;
        best = sk;
      }
    }
    if (!best) return false;
    const { x, z } = best;
    // Clear burn/transition flags on revive and reset hitCount to 0 on spawned skeleton
    best.active = false;
    best.state = 'skull';
    best.transitionTimer = 0;
    best.lifeTimer = 0;
    best.burnTimer = 0;
    const revived = this.spawnSkeleton(fighter.id, x, z, 'e', true, 0);
    revived.hitCount = 0;
    this.emit({ type: 'requiem_revive', team: fighter.team, x, z });
    return true;
  }

  private syncHudSummary(): void {
    const skillEntities = this.skillEntities.exportEntitiesSnapshot();
    const fighters = this.state.fighters;
    const fighterHooks = fighters.map((f) => this.skillEntities.buildFighterHookSummary(f.id));
    this.state.nextSkillEntityId = this.skillEntities.getNextEntityId();
    this.state.skillEntities = skillEntities;
    this.state.fighterHooks = fighterHooks;
    this.state.fightersHud = fighters.map((f) =>
      buildFighterHud(
        f,
        opponentOf(fighters, f),
        this.state.projectiles,
        this.state.winions,
        this.state.skeletons,
        this.state.skulls,
        this.state.boneWalls,
        skillEntities,
        fighterHooks[f.id],
        fighterHooks,
        fighters,
        !this.isSkillEnabled(f, 'w'),
      ),
    );
  }
}
