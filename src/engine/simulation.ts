import {
  ARENA_HALF_LENGTH,
  ARENA_HALF_WIDTH,
  POOP_MAX_SLOW,
  SKILL_DENIED_HINT_SEC,
  CLASSIC_ATTACK_COOLDOWN,
  CLASSIC_THROW_LOCKOUT,
  POOP_MAX_STACKS,
  POOP_SLOW_PER_STACK,
  SECONDARY_INITIAL_COOLDOWN_SEC,
  TAUNT_COOLDOWN_SEC,
  TAUNT_DURATION_SEC,
  COUNTDOWN_SEC,
  FIRST_ATTACK_DELAY_SEC,
  FIGHTER_RADIUS,
  HIT_FLASH_DURATION_SEC,
  HITSTOP_HIT_SEC,
  HITSTOP_KO_SEC,
  IMPACT_EFFECT_DURATION_SEC,
  MATCH_DURATION_SEC,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
  PROJECTILE_SPAWN_Y,
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
  THROW_ANIM_DURATION_SEC,
  ULT_WINION_ABSORB,
  ULT_WINION_SHRINK_MULT,
  roundHalfUp,
} from './constants';
import {
  applyProjectileDamageReduction,
  applyProjectileSizeReduction,
  getAbilityId,
  isDamageReductionImmune,
  isSizeReductionImmune,
  resolveClosestEnemy,
  TickHitGuard,
  type PositionedTeamEntity,
} from './combatHooks';
export { isDamageReductionImmune, isSizeReductionImmune, resolveClosestEnemy };
import {
  IRON_HIDE_BREAK_SLOW_SEC,
  IRON_HIDE_DOWN_MOVE_MULT,
  IRON_HIDE_UP_MOVE_MULT,
  IRON_HIDE_ARMOR,
  IRON_HIDE_COOLDOWN_SEC,
  BOAR_RAGE_DASH_SPEED,
  BOAR_RAGE_DURATION_SEC,
  BOAR_RAGE_HOLD_Z,
  BOAR_RAGE_SIZE_MULT,
  BOAR_RAGE_SWELL_AFTER_SEC,
  BOAR_RAGE_SHIELD,
  BOAR_BRAWL_DAMAGE,
  BOAR_BRAWL_GAP_Z,
  BOAR_BRAWL_SEC,
} from './warriors/constants/boar_skills';
import {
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
  SUNRAY_CANCEL_DELAY_SEC,
  SUNRAY_DURATION_SEC,
  SUNRAY_END_ANIM_SEC,
  SUNRAY_END_CAPTION_SEC,
  SUNRAY_PUSH_LOCK_SEC,
  SUNRAY_BLOCK_SLIDE_SEC,
  SUNRAY_BLOCK_CLEARANCE,
  SUNRAY_STEER_SPEED,
  SUNRAY_TICK_DAMAGE,
  SUNRAY_TICK_DAMAGE_INCREMENT,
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
  FLICK_ANIM_SEC,
  FLICK_MAX_BOUNCES,
  FLICK_SKELETON_REACH,
  TENTACLE_DEFLECT_COOLDOWN_SEC,
  TENTACLE_DEFLECT_SPEED_MULT,
  TENTACLE_SWEEP_DAMAGE,
  TENTACLE_SWEEP_HALF_WIDTH,
  TENTACLE_WINION_ABSORB,
  TENTACLE_WINION_DAMAGE_MULT,
  TENTACLE_SLAP_DAMAGE,
  TENTACLE_SLAP_HALF_WIDTH,
  TENTACLE_WHIP_APEX_SEC,
  TENTACLE_BLOCKED_STUN_SEC,
  TENTACLE_BLOCKED_STUN_ENABLED,
} from './warriors/constants/hentopius_skills';
import {
  HOMING_MAX_STEER_SPEED,
  HOMING_SLOW_SPEED,
  HOMING_SPEED,
  HOMING_SIDEWAYS_SPEED,
  HOMING_STEER_ACCEL,
  HOMING_WINDOW_SEC,
  SOS_CHANNEL_MAX_SEC,
  SOS_MIN_CHANNEL_SEC,
  SOS_TOO_SHORT_HINT_SEC,
  SOS_MOVE_MULT,
  SOS_Q_INTERVAL_SEC,
  SOS_CRAMP_SEC,
} from './warriors/constants/fastboy_skills';
import {
  CAT_LEAP_DODGE_HEAL,
  CAT_LEAP_PEAK_HEIGHT,
  CAT_YARNBALL_START_DELAY_SEC,
  CAT_YARN_PATCH_DEPTH,
  CAT_YARN_PATCH_DURATION_SEC,
  CAT_YARN_PATCH_HALF_WIDTH,
  CAT_YARN_PATCH_LOB_DURATION_SEC,
  CAT_YARN_PATCH_TICK_SEC,
} from './warriors/constants/cat_skills';
import {
  HELLFIRE_FLICKED_BURN_SEC,
  HELLFIRE_FLICKED_TICK_DAMAGE,
  HELLFIRE_FLICKED_TICK_SEC,
  HELLFIRE_GUARD_ABSORB,
  HELLFIRE_GUARD_SHRINK_MULT,
  HELLFIRE_TICK_SEC,
  HELLFIRE_END_HALF_WIDTH,
  HELLFIRE_END_SPACING,
  HELLFIRE_HALF_DEPTH,
  HELLFIRE_START_HALF_WIDTH,
  HELLFIRE_START_SPACING,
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
  GK_PARRY_SEC,
  GK_PARRY_SWING_SEC,
  GK_SWORD_GROUND_SEC,
  GK_SWORD_SPEED,
  GK_SWORD_STICK_Z,
  GK_SWORD_TICK_DAMAGE,
  GK_SWORD_TICK_SEC,
  GODS_HAND_CAST_SEC,
  GODS_HAND_DAMAGE,
  GODS_HAND_EDGE_X,
  GODS_HAND_PUNCH_HALF_WIDTH,
  GODS_HAND_PUNCH_X,
  GODS_HAND_LINGER_SEC,
  GODS_HAND_RADIUS,
  GODS_HAND_STUN_SEC,
  GODS_HAND_STUN_ENABLED,
  GODS_HAND_TELEGRAPH_SEC,
  GODS_HAND_THROW_SEC,
  GODS_HAND_THROW_X,
  GODS_HAND_WALL_DAMAGE,
  GK_AEGIS_COOLDOWN_SEC,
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
  WINION_SURVIVING_HIT_DEFLECT_DEG,
  WINION_SURVIVING_HIT_DEFLECT_DISTANCE,
  WITCH_RITUAL_CIRCLE_WIDTH_FRAC,
  WITCH_RITUAL_COOLDOWN_MULT,
  WITCH_RITUAL_DURATION_SEC,
  WITCH_RITUAL_DRAIN_SEC,
  WITCH_RITUAL_DRAIN_HP,
  witchRitualContains,
} from './warriors/constants/witch_skills';
import {
  BONE_WALL_DURATION_SEC,
  BONE_WALL_FORWARD_OFFSET,
  BONE_WALL_HALF_DEPTH,
  BONE_WALL_HALF_WIDTH,
  BONE_WALL_MAX_HP,
  BONE_WALL_MAX_PER_TEAM,
  BONE_WALL_SPAWN_SKELETONS,
  BONE_WALL_SURVIVING_HIT_DEFLECT_DEG,
  BONE_WALL_SURVIVING_HIT_DEFLECT_DISTANCE,
  REQUIEM_COOLDOWN_SEC,
  REQUIEM_QW_UNLOCK_SEC,
  REQUIEM_REVIVE_INTERVAL_SEC,
  REQUIEM_SKELETON_SPEED_MULT,
  SKELETON_FRONT_DEPTH,
  SKELETON_FRONT_X_SPREAD,
  SKELETON_QUEUE_DEPTH,
  SKELETON_ASCEND_Z,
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
  SKELLY_BALL_DAMAGE,
  SKELLY_BALL_LAND_Z,
  SKELLY_BALL_RADIUS,
  SKELLY_BALL_SPEED,
  SKULL_BURN_SEC,
  SKULL_MAX_PER_TEAM,
  SKULL_RADIUS,
  SKULL_TRANSITION_SEC,
} from './warriors/constants/skelly_belly_skills';
import {
  createEmptyPlayerInput,
  type BoneWall,
  type DamageType,
  type FighterHud,
  type FighterState,
  type FighterStatusType,
  type GameplayMode,
  type GameStateSnapshot,
  type ImpactEffectState,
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
  type SimEvent,
  type Skeleton,
  type SkeletonSourceSlot,
  type SkullMarker,
  type SnapshotPrediction,
  type Team,
  type Winion,
} from './types';
import {
  DEFAULT_WARRIOR_ID,
  PLAYABLE_WARRIOR_IDS,
  getWarriorDefinition,
  isWarriorId,
} from './warriors/registry';
import { fighterSunrayBeam, sunrayBeam, sunrayHitsBody } from './warriors/sunray';
import {
  computeDemzoMouth,
  DEMZO_MOUTH_LOCAL_Y,
  DEMZO_MOUTH_LOCAL_Z,
  siphonScale,
} from './warriors/demzo';
import { isUltActive, isUltReady } from './ultReady';
import { currentMoveSpeed, isSlowed } from './movement';
import { boarSizeMult, isBoarRaging } from './warriors/boar';
import { skellyRequiemStateOf } from './warriors/skellyBelly';
import {
  tentacleExtendTime,
  tentacleSweepDir,
  tentacleSweepProgress,
  tentacleSweepTipX,
  tentacleWhipEndZ,
  tentacleWhipReach,
  tentacleWhipStartZ,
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

function createInitialFighter(team: Team, warriorId: string, mode: GameplayMode): FighterState {
  const warrior = getWarriorDefinition(warriorId);
  const isTeam0 = team === 0;

  return {
    team,
    warriorId: warrior.id,
    x: 0,
    y: 0,
    z: isTeam0 ? P1_BASELINE_Z : P2_BASELINE_Z,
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
    // Cat's Yarnball (W) follows her Hairball (Q) 0.2s later, so the two fire in a 1-2 rhythm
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
    sunrayTimer: 0,
    sunrayX: 0,
    sunrayTickTimer: 0,
    sunrayTicks: 0,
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
    inkBurstRemaining: 0,
    inkBurstTimer: 0,
    tentacleWhipTimer: 0,
    tentacleWhipDuration: 0,
    tentacleWhipResolved: true,
    tentacleWhipHit: false,
    tentacleSweepHit: false,
    tentacleWhipBlockedAt: -1,
    tentacleWinionsKilled: 0,
    tentacleWallPassedId: 0,
    tentacleFlickArmed: false,
    tentacleFlickTimer: 0,
    tentacleFlickDir: 1,
    tentacleLaneX: 0,
    tentacleTargetZ: 0,
    tentacleSweepDir: 0,
    tentacleTipX: 0,
    tentacleWindSkew: 0,
    tentacleWindSide: 0,
    tentacleSizeMult: 1,
    tentacleWindShrinkTimer: 0,
    sosCrampTimer: 0,
    hideArmor: warriorId === 'boar' ? IRON_HIDE_ARMOR : 0,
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
    demzoMouthZ: (isTeam0 ? P1_BASELINE_Z : P2_BASELINE_Z) + (isTeam0 ? -1 : 1) * DEMZO_MOUTH_LOCAL_Z,
    demzoHellfireCastTimer: 0,
    hellfireTickTimer: 0,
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
    gkShieldUp: false,
    gkParryTimer: 0,
    gkParryHits: 0,
    gkParrySwingTimer: 0,
    gkParrySwingDirX: 0,
    gkParrySwingDirZ: 0,
    gkCastTimer: 0,
    gkHandActive: false,
    gkHandAge: 0,
    gkHandX: 0,
    gkHandZ: 0,
    gkHandEdge: 0,
    gkHandResolved: false,
    gkHandHit: false,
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
    ultCooldown: 0,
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
  };
}

function cloneFighter(fighter: FighterState): FighterState {
  return {
    ...fighter,
    statuses: { ...fighter.statuses },
  };
}

function copyInputInto(target: PlayerInput, source: PlayerInput): void {
  target.moveX = source.moveX;
  target.ult = source.ult;
  target.taunt = null;
  target.q = source.q;
  target.w = source.w;
}

function createWinionPool(): Winion[] {
  return Array.from({ length: WINION_MAX_PER_TEAM * 2 }, (_, i) =>
    createWinion(i < WINION_MAX_PER_TEAM ? 0 : 1),
  );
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
    swingTimer: 0,
    hitCount: 0,
    swingAnimTimer: 0,
    age: 0,
    revived: false,
    frontSlot: null,
    queueLane: null,
    sizeMult: 1,
    windShrinkTimer: 0,
  };
}

function createSkeletonPool(): Skeleton[] {
  return Array.from({ length: SKELETON_MAX_PER_TEAM * 2 }, (_, i) =>
    createSkeleton(i < SKELETON_MAX_PER_TEAM ? 0 : 1),
  );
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
    burnTimer: 0,
    dirX: 0,
    dirZ: team === 0 ? -1 : 1,
  };
}

function createSkullPool(): SkullMarker[] {
  return Array.from({ length: SKULL_MAX_PER_TEAM * 2 }, (_, i) =>
    createSkullMarker(i < SKULL_MAX_PER_TEAM ? 0 : 1),
  );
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
    hp: 0,
    maxHp: BONE_WALL_MAX_HP,
    wallBroken: false,
    age: 0,
    maxDuration: BONE_WALL_DURATION_SEC,
    hitFlashTimer: 0,
    hellfireBurnTimer: 0,
    hellfireBurnTickTimer: 0,
  };
}

function createBoneWallPool(): BoneWall[] {
  return Array.from({ length: BONE_WALL_MAX_PER_TEAM * 2 }, (_, i) =>
    createBoneWall(i < BONE_WALL_MAX_PER_TEAM ? 0 : 1),
  );
}

function buildFighterHud(
  fighter: FighterState,
  opponent: Readonly<FighterState>,
  projectiles: readonly Projectile[],
  winions: readonly Winion[],
  skeletons: readonly Skeleton[],
  skulls: readonly SkullMarker[],
  boneWalls: readonly BoneWall[],
): FighterHud {
  const warrior = getWarriorDefinition(fighter.warriorId);
  let winionCount = 0;
  for (const w of winions) if (w.active && w.ownerTeam === fighter.team) winionCount++;
  let skeletonCount = 0;
  for (const s of skeletons) if (s.active && s.ownerTeam === fighter.team) skeletonCount++;
  let skullCount = 0;
  for (const sk of skulls) if (sk.active && sk.ownerTeam === fighter.team && sk.state !== 'cremated') skullCount++;
  let boneWallActive = false;
  let boneWallHp = 0;
  let boneWallMaxHp = BONE_WALL_MAX_HP;
  for (const bw of boneWalls) {
    if (bw.active && bw.ownerTeam === fighter.team) {
      boneWallActive = true;
      if (bw.hp > boneWallHp) {
        boneWallHp = bw.hp;
        boneWallMaxHp = bw.maxHp;
      }
    }
  }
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
    ultActive: isUltActive(fighter, warrior),
    ultReady: isUltReady(fighter),
    hideState: fighter.hideState,
    poopStacks: fighter.poopStacks,
    regenerating:
      fighter.hp > 0 &&
      fighter.hp < fighter.maxHp &&
      fighter.warriorId === 'boar' && fighter.hideState !== 'up',
    boarRaging: fighter.boarRageTimer > 0 || fighter.boarDashingMid || fighter.boarDashingHome,
    boarRageLeft: fighter.boarRageTimer,
    rageShield: fighter.boarRageShield,
    hideArmor: fighter.hideState === 'up' ? fighter.hideArmor : 0,
    boarBrawling: fighter.boarBrawlTimer > 0,
    sunWindArmed: fighter.sunWindArmed,
    sunWindLeft: fighter.sunWindArmed ? Math.max(0, fighter.sunWindTimer) : 0,
    sunrayActive: fighter.sunrayTimer > 0,
    sunrayCanCancel:
      fighter.sunrayTimer > 0 &&
      !opponent.demzoGulpingSunray &&
      SUNRAY_DURATION_SEC - fighter.sunrayTimer >= SUNRAY_CANCEL_DELAY_SEC - 1e-6,
    sunrayX: fighter.sunrayX,
    inkStacks: fighter.inkStacks,
    speedOfSoundActive: fighter.speedOfSoundTimer > 0,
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
    gkShieldUp: fighter.gkShieldUp,
    gkCasting: fighter.gkCastTimer > 0,
    hellfireCasting: fighter.demzoHellfireCastTimer > 0,
    tentacleDeflecting: fighter.tentacleFlickArmed,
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
    skellyRequiemState: fighter.skellyRequiem ? skellyRequiemStateOf(skullCount, skeletonCount) : null,
    skellyHandsLockLeft: Math.max(0, fighter.skellyHandsLockTimer),
    skeletonCount,
    skullCount,
    boneWallActive,
    boneWallHp,
    boneWallMaxHp,
    tentacleOut: fighter.tentacleWhipTimer > 0,
    gkParryLeft: fighter.gkShieldUp ? Math.max(0, fighter.gkParryTimer) : 0,
    gkParryHitsLeft: fighter.gkShieldUp ? Math.max(0, GK_PARRY_MAX_HITS - fighter.gkParryHits) : 0,
    slowed: isSlowed(fighter),
    stunned: fighter.statuses.stunned > 0,
    hellfireBurning: fighter.hellfireBurnTimer > 0,
    qName: warrior.primary?.shortLabel ?? 'Toss',
    qFullName: warrior.primary?.name ?? 'Toss',
    hasSecondary: warrior.secondary !== undefined,
    wGateReason: warrior.secondary?.castGate ? warrior.secondary.castGate(fighter, projectiles, opponent, skeletons) : null,
    wName: warrior.secondary?.name ?? warrior.classicSecondary?.name ?? 'Quick',
    wShortLabel: warrior.secondary?.shortLabel ?? warrior.classicSecondary?.shortLabel ?? 'QUICK',
    // Max = the cooldown the last cast actually got
    wMaxCooldown: (warrior.secondary?.maxCooldown ?? warrior.classicWCooldown ?? CLASSIC_ATTACK_COOLDOWN) * fighter.wCdMult,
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

function cloneSnapshot(source: GameStateSnapshot): GameStateSnapshot {
  const f0 = cloneFighter(source.fighters[0]);
  const f1 = cloneFighter(source.fighters[1]);
  return {
    tick: source.tick,
    phase: source.phase,
    gameplayMode: source.gameplayMode,
    countdownTimer: source.countdownTimer,
    timeRemaining: source.timeRemaining,
    status: source.status,
    winner: source.winner,
    nextEntityId: source.nextEntityId,
    hitstopTimer: source.hitstopTimer,
    fighters: [f0, f1],
    fightersHud: [
      buildFighterHud(f0, f1, source.projectiles, source.winions, source.skeletons, source.skulls, source.boneWalls),
      buildFighterHud(f1, f0, source.projectiles, source.winions, source.skeletons, source.skulls, source.boneWalls),
    ],
    projectiles: source.projectiles.map((p) => ({ ...p })),
    impacts: source.impacts.map((imp) => ({ ...imp })),
    winions: source.winions.map((w) => ({ ...w })),
    skeletons: source.skeletons.map((s) => ({ ...s })),
    skulls: source.skulls.map((sk) => ({ ...sk })),
    boneWalls: source.boneWalls.map((bw) => ({ ...bw })),
  };
}

/** Where a raging Boar holds: short of the center line, on his own side (team 0 owns +z) */
function boarRageHoldZ(team: Team): number {
  return (team === 0 ? 1 : -1) * BOAR_RAGE_HOLD_Z;
}

/**
 * Permanent stack slows on a fighter's move speed: Poop (25% a stack, max 75%) and Ink (10% a
 * stack, max INK_MAX_SLOW). Callers skip it for a raging Boar.
 */
function stackSlowMult(fighter: Readonly<FighterState>): number {
  return (
    (1 - Math.min(POOP_MAX_SLOW, POOP_SLOW_PER_STACK * fighter.poopStacks)) *
    (1 - Math.min(INK_MAX_SLOW, INK_SLOW_PER_STACK * fighter.inkStacks))
  );
}

/**
 * Ink amplifies every damaging hit on the fighter carrying it: +1 damage per stack, from any
 * source (balls, Tentacle Slap, flicked / parried balls, burns, God's Hand...).
 * HP costs a fighter pays itself never go through here.
 */
function inkAmplified(target: FighterState, damage: number): number {
  return damage > 0 && target.inkStacks > 0 ? damage + target.inkStacks : damage;
}

/**
 * Pure authoritative Dodge Ball Warriors simulation engine.
 * Zero React, Three.js, or DOM imports.
 */
export class GameSimulation {
  private warriorIds: [string, string];
  private gameplayMode: GameplayMode = 'standard';
  private state: GameStateSnapshot;
  private events: SimEvent[] = [];
  /** Prevents double-decrementing W / digest timers on the same tick a Sunray Gulp ends */
  private readonly gulpEndedAtTick: [number, number] = [-1, -1];
  /** Single-tick guard per (projectileId, targetId, hookType) */
  private readonly hitGuard = new TickHitGuard();
  /** Enemy attacks already healed by each Cat's current leap */
  private readonly catLeapDodgedAttacks: [Set<string>, Set<string>] = [new Set(), new Set()];
  /** Lobs the Tangled Yarn once at the apex of each Cat Leap */
  private readonly catLeapApexThrown: [boolean, boolean] = [false, false];
  /** Inputs of the latest combat tick (no taunts): online snapshots carry them for extrapolation */
  private readonly lastInputs: [PlayerInput, PlayerInput] = [
    createEmptyPlayerInput(),
    createEmptyPlayerInput(),
  ];

  constructor(
    warriorIds: [string, string] = [DEFAULT_WARRIOR_ID, DEFAULT_WARRIOR_ID],
  ) {
    this.warriorIds = warriorIds;
    this.state = this.createInitialState();
  }

  private createInitialState(): GameStateSnapshot {
    const f0 = createInitialFighter(0, this.warriorIds[0], this.gameplayMode);
    const f1 = createInitialFighter(1, this.warriorIds[1], this.gameplayMode);
    const winions = createWinionPool();
    const skeletons = createSkeletonPool();
    const skulls = createSkullPool();
    const boneWalls = createBoneWallPool();
    return {
      tick: 0,
      phase: 'countdown',
      gameplayMode: this.gameplayMode,
      countdownTimer: COUNTDOWN_SEC,
      timeRemaining: MATCH_DURATION_SEC,
      status: 'playing',
      winner: null,
      nextEntityId: 1,
      hitstopTimer: 0,
      fighters: [f0, f1],
      fightersHud: [
        buildFighterHud(f0, f1, [], winions, skeletons, skulls, boneWalls),
        buildFighterHud(f1, f0, [], winions, skeletons, skulls, boneWalls),
      ],
      projectiles: [],
      impacts: [],
      winions,
      skeletons,
      skulls,
      boneWalls,
    };
  }

  /**
   * Fully resets HP, cooldowns, statuses, projectiles, impacts, hitstop,
   * stats and the event buffer. Defaults to a fresh 'countdown' phase.
   */
  public reset(
    warriorIds?: [string, string],
    phase: MatchPhase = 'countdown',
    mode?: GameplayMode,
  ): void {
    if (warriorIds) {
      this.warriorIds = warriorIds;
    }
    if (mode) {
      this.gameplayMode = mode;
    }
    this.state = this.createInitialState();
    this.events = [];
    this.hitGuard.reset();
    this.gulpEndedAtTick[0] = -1;
    this.gulpEndedAtTick[1] = -1;
    this.catLeapDodgedAttacks[0].clear();
    this.catLeapDodgedAttacks[1].clear();
    this.catLeapApexThrown[0] = false;
    this.catLeapApexThrown[1] = false;
    const idle = createEmptyPlayerInput();
    copyInputInto(this.lastInputs[0], idle);
    copyInputInto(this.lastInputs[1], idle);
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

  public getOpponent(fighter: FighterState): FighterState {
    return this.state.fighters[fighter.team === 0 ? 1 : 0];
  }

  /**
   * Shared enemy lookup routing through `resolveClosestEnemy(actor, entities)`.
   * Evaluates active enemy fighters, skeletons, winions, and bone walls.
   * When `forwardOnly` is true, filters non-fighter targets to those ahead of the actor.
   */
  public resolveClosestEnemyFor(
    actor: PositionedTeamEntity & { readonly facingZ?: -1 | 1 },
    forwardOnly = false,
  ): { x: number; z: number; team: Team } | null {
    const actorTeam = actor.ownerTeam ?? actor.team;
    if (actorTeam === undefined) return null;
    const enemyTeam: Team = actorTeam === 0 ? 1 : 0;
    const forward = actor.facingZ ?? (actorTeam === 0 ? -1 : 1);
    const candidates: Array<{ x: number; z: number; team: Team; hp: number; id: number }> = [];

    const opp = this.state.fighters[enemyTeam];
    if (opp.hp > 0) {
      candidates.push({ x: opp.x, z: this.skillTargetZ(opp), team: opp.team, hp: opp.hp, id: opp.team });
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
      if (!bw.active || bw.ownerTeam !== enemyTeam || bw.hp <= 0) continue;
      if (forwardOnly && (bw.z - actor.z) * forward <= 0.05) continue;
      candidates.push({ x: bw.x, z: bw.z, team: bw.ownerTeam, hp: bw.hp, id: bw.id });
    }
    return resolveClosestEnemy(actor, candidates);
  }

  public isInvulnerable(fighter: FighterState): boolean {
    return (
      fighter.statuses.invulnerable > 0 ||
      fighter.jumpTimer > 0 ||
      // Boar Rage: immune while charging to the midline and back home
      fighter.boarDashingMid ||
      fighter.boarDashingHome
    );
  }

  private healCatLeapDodge(target: FighterState, attackId: string): void {
    if (target.warriorId !== 'cat' || target.jumpTimer <= 0) return;
    const dodgedAttacks = this.catLeapDodgedAttacks[target.team];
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
   * The z a skill aims at on this fighter: their baseline, or the midline once a raging
   * Boar is already holding it. A Boar still charging in (or heading home) is aimed at on
   * his baseline, so skills never bend to follow the charge.
   */
  public skillTargetZ(target: FighterState): number {
    if (target.boarRageTimer > 0 && !target.boarDashingMid && !target.boarDashingHome) return boarRageHoldZ(target.team);
    return target.team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z;
  }

  /** Boar E Rage: charge to the midline with a damage shield (cooldown starts once Rage ends) */
  public startBoarRage(fighter: FighterState): void {
    fighter.boarRageTimer = BOAR_RAGE_DURATION_SEC;
    fighter.boarDashingMid = true;
    fighter.boarDashingHome = false;
    fighter.boarRageShield = BOAR_RAGE_SHIELD;
    fighter.boarBrawled = false;
    fighter.boarBrawlTimer = 0;
    fighter.boarSwellTimer = 0;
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
    const x = clamp((a.x + b.x) * 0.5, PLAYER_MIN_X, PLAYER_MAX_X);
    for (const f of [a, b]) {
      f.boarBrawlTimer = BOAR_BRAWL_SEC;
      f.boarBrawlX = x;
      f.boarBrawled = true;
      f.vx = 0;
    }
    this.emit({ type: 'boar_brawl', x, z: 0 });
  }

  /** End of the brawl: both take the damage at once (a double KO is a draw) */
  private resolveBoarBrawl(a: FighterState, b: FighterState): void {
    for (const [target, attacker] of [
      [a, b],
      [b, a],
    ] as const) {
      const damage = inkAmplified(target, BOAR_BRAWL_DAMAGE);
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
      const home = fighter.team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z;
      fighter.z = approach(fighter.z, home, step);
      if (fighter.z === home) {
        fighter.boarDashingHome = false;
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
      this.catLeapDodgedAttacks[fighter.team].clear();
      this.catLeapApexThrown[fighter.team] = false;
    }
    fighter.jumpDuration = durationSec;
    fighter.jumpTimer = durationSec;
    this.applyStatus(fighter, 'invulnerable', durationSec);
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

  /** Inputs the latest combat tick stepped with (taunts stripped) */
  public getLastInputs(): Readonly<[Readonly<PlayerInput>, Readonly<PlayerInput>]> {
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
      fighters: [cloneFighter(s.fighters[0]), cloneFighter(s.fighters[1])],
      projectiles: s.projectiles.map((p) => ({ ...p })),
      winions,
      skeletons,
      skulls,
      boneWalls,
      impacts: s.impacts.map((imp) => ({ ...imp })),
      lastInputs: [{ ...this.lastInputs[0], taunt: null }, { ...this.lastInputs[1], taunt: null }],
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

    const f0 = cloneFighter(snapshot.fighters[0]);
    const f1 = cloneFighter(snapshot.fighters[1]);
    this.warriorIds = [f0.warriorId, f1.warriorId];
    this.gameplayMode = snapshot.combatMode;
    copyInputInto(this.lastInputs[0], snapshot.lastInputs[0]);
    copyInputInto(this.lastInputs[1], snapshot.lastInputs[1]);

    const winions = createWinionPool();
    for (const w of snapshot.winions) {
      if (!Number.isInteger(w.slot) || w.slot < 0 || w.slot >= winions.length) continue;
      const { slot, ...winion } = w;
      winions[slot] = winion;
    }
    const skeletons = createSkeletonPool();
    for (const s of snapshot.skeletons ?? []) {
      if (!Number.isInteger(s.slot) || s.slot < 0 || s.slot >= skeletons.length) continue;
      const { slot, ...skel } = s;
      skeletons[slot] = { ...skel, hitCount: skel.hitCount ?? 0 };
    }
    const skulls = createSkullPool();
    for (const sk of snapshot.skulls ?? []) {
      if (!Number.isInteger(sk.slot) || sk.slot < 0 || sk.slot >= skulls.length) continue;
      const { slot, ...skull } = sk;
      skulls[slot] = {
        ...skull,
        state: skull.state ?? 'skull',
        transitionTimer: skull.transitionTimer ?? 0,
        burnTimer: skull.burnTimer ?? 0,
        dirX: skull.dirX ?? 0,
        dirZ: skull.dirZ ?? (skull.ownerTeam === 0 ? -1 : 1),
      };
    }
    const boneWalls = createBoneWallPool();
    for (const bw of snapshot.boneWalls ?? []) {
      if (!Number.isInteger(bw.slot) || bw.slot < 0 || bw.slot >= boneWalls.length) continue;
      const { slot, ...wall } = bw;
      boneWalls[slot] = {
        ...wall,
        hp: wall.hp ?? BONE_WALL_MAX_HP,
        maxHp: wall.maxHp ?? BONE_WALL_MAX_HP,
        wallBroken: wall.wallBroken ?? false,
      };
    }
    this.hitGuard.reset();
    const projectiles = snapshot.projectiles.map((p) => ({ ...p }));

    this.state = {
      tick: snapshot.tick,
      phase: snapshot.phase,
      gameplayMode: snapshot.combatMode,
      countdownTimer: snapshot.countdownTimer,
      timeRemaining: snapshot.timeRemaining,
      status: snapshot.status,
      winner: snapshot.winner,
      nextEntityId: snapshot.nextEntityId,
      hitstopTimer: snapshot.hitstopTimer,
      fighters: [f0, f1],
      fightersHud: [
        buildFighterHud(f0, f1, projectiles, winions, skeletons, skulls, boneWalls),
        buildFighterHud(f1, f0, projectiles, winions, skeletons, skulls, boneWalls),
      ],
      projectiles,
      impacts: snapshot.impacts.map((imp) => ({ ...imp })),
      winions,
      skeletons,
      skulls,
      boneWalls,
    };

    if (!prediction || !predicted || !wasPlaying || snapshot.phase !== 'playing') return 0;
    const fighter = this.state.fighters[prediction.team];
    if (fighter.warriorId !== predicted.warriorId || !Number.isFinite(prediction.pastPredictedX)) return 0;
    // Host-driven motion / locks (God's Hand throw, Sunray Gulp) are authoritative: take them as-is
    if (fighter.knockbackTimer > 0 || fighter.demzoGulpingSunray) return fighter.x - localX;

    const divergence = fighter.x - prediction.pastPredictedX;
    const step =
      Math.abs(divergence) > prediction.snapDistance
        ? divergence
        : divergence * clamp(prediction.blend, 0, 1);
    const x = clamp(localX + step, PLAYER_MIN_X, PLAYER_MAX_X);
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
    if (status === 'slowed' && durationSec > 0 && fighter.demzoGulpingSunray) {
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
    const targetZ = sun.facingZ * Math.abs(P1_BASELINE_Z);
    const dz = mouth.z - startZ;
    const aimX =
      Math.abs(dz) > 1e-6
        ? startX + ((mouth.x - startX) * (targetZ - startZ)) / dz
        : mouth.x;
    sun.sunrayX = clamp(aimX, PLAYER_MIN_X, PLAYER_MAX_X);
    sun.sunraySlideTimer = 0;
    sun.sunrayPushTimer = 0;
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
    const raging = isBoarRaging(demzo);
    demzo.moveSpeed =
      getWarriorDefinition(demzo.warriorId).baseMoveSpeed *
      (demzo.speedOfSoundTimer > 0 ? SOS_MOVE_MULT : 1) *
      (raging ? 1 : stackSlowMult(demzo));
    demzo.demzoDigestTimer = DEMZO_DIGEST_SEC;
    this.gulpEndedAtTick[demzo.team] = this.state.tick;
    const mouth = computeDemzoMouth(demzo, null);
    demzo.demzoMouthX = mouth.x;
    demzo.demzoMouthY = mouth.y;
    demzo.demzoMouthZ = mouth.z;
    const foe = this.getOpponent(demzo);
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
      homing?: boolean;
      /** Boar's raging mud boulder (the AI reads it; aim it with aimX) */
      rageMud?: boolean;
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
    },
  ): Projectile {
    const warrior = getWarriorDefinition(fighter.warriorId);

    fighter.throwAnimTimer = THROW_ANIM_DURATION_SEC;
    if (opts.swapHand !== false) {
      fighter.throwHand = fighter.throwHand === 1 ? -1 : 1;
    }

    const lateralOffset = opts.offsetX ?? fighter.throwHand * 0.16;
    const spawnX = clamp(fighter.x + lateralOffset, PLAYER_MIN_X, PLAYER_MAX_X);
    const radius = opts.radius ?? STANDARD_ATTACK_RADIUS;
    const spawnOffsetZ = fighter.facingZ * (fighter.radius + radius + 0.12);
    const spawnZ = fighter.z + spawnOffsetZ;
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
        const opponent = this.state.fighters[fighter.team === 0 ? 1 : 0];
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
    if (opts.homing) {
      projectile.homingPhase = 'pre_midline';
      projectile.homingTimer = 0;
    }
    if (opts.rageMud) projectile.rageMud = true;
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
    else fighter.projectilesThrown += 1;
    if (opts.isSword) {
      projectile.isSword = true;
      projectile.swordOf = fighter.team;
      projectile.remainingPlants = opts.remainingPlants ?? 1;
    }
    if (opts.visualType === 'demzo_hellfire') {
      projectile.wallTickTimer = 0;
    }

    this.state.projectiles.push(projectile);
    this.emit({
      type: 'throw',
      team: fighter.team,
      warriorId: fighter.warriorId,
      x: projectile.x,
      z: projectile.z,
      visualType: projectile.visualType,
    });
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
   * A stun prevents new ability casts and also retains the existing movement slow.
   */
  public stun(target: FighterState, durationSec: number, x: number, z: number): void {
    // Boar's Rage dashes shrug off slows too
    if (target.boarDashingMid || target.boarDashingHome) return;
    this.applyStatus(target, 'stunned', durationSec);
    this.applyStatus(target, 'slowed', durationSec);
    this.emit({ type: 'stun', team: target.team, x, z, duration: durationSec, stunned: true });
  }

  /** Hentopius Ink glob (a wide U-shaped splash): on hit deals 1 + the target's Ink stacks, then adds a stack */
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
  public stepWithInputs(
    inputs: readonly [PlayerInput, PlayerInput],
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
    copyInputInto(this.lastInputs[0], inputs[0]);
    copyInputInto(this.lastInputs[1], inputs[1]);

    // Cat's Tangled Yarn: lands lobs, tangles (slows) and burns the enemy standing in a patch
    this.updateYarnPatches(dt);

    // 1. Update fighter timers, jump arcs, movement, and auto-attacks, and the ultimate
    for (const team of [0, 1] as const) {
      const fighter = this.state.fighters[team];
      const input = inputs[team];

      this.updateFighterTimersAndJump(fighter, dt);
      const warrior = getWarriorDefinition(fighter.warriorId);

      // Skill locks: the Sunray channel roots Sun; God's Knight casting God's Hand blocks his
      // Q + W (+ E, already on CD) but he keeps moving
      const channeling = fighter.sunrayTimer > 0;
      const casting = fighter.gkCastTimer > 0;
      const stunned = fighter.statuses.stunned > 0;
      // Only the Sunray (and a knockback shove) holds a fighter in place.
      // A Boar vs Boar brawl or Sunray Gulp locks the fighter in place
      const rooted = fighter.knockbackTimer > 0 || fighter.boarBrawlTimer > 0 || fighter.demzoGulpingSunray;
      if (channeling) {
        // moveX steers the beam lane instead of Sun (not while slapped away or grabbed by Demzo)
        const foe = this.getOpponent(fighter);
        fighter.vx = 0;
        if (fighter.sunrayPushTimer <= 0 && !foe.demzoGulpingSunray) fighter.sunrayX = clamp(
          fighter.sunrayX + clamp(input.moveX, -1, 1) * SUNRAY_STEER_SPEED * dt,
          PLAYER_MIN_X,
          PLAYER_MAX_X,
        );
      } else if (!rooted) {
        // Every slow stacks multiplicatively, down to the slow cap; self-casts crawl on top
        const clampedMoveX = clamp(input.moveX, -1, 1);
        fighter.vx = clampedMoveX * currentMoveSpeed(fighter);
        fighter.x = clamp(
          fighter.x + fighter.vx * dt,
          PLAYER_MIN_X,
          PLAYER_MAX_X,
        );
      } else {
        fighter.vx = 0;
      }

      if (fighter.warriorId === 'witch') {
        const cooldownDt = dt * this.witchCooldownSpeedMult(fighter);
        fighter.qCooldown = Math.max(0, fighter.qCooldown - cooldownDt);
        fighter.wCooldown = Math.max(0, fighter.wCooldown - cooldownDt);
        this.updateWitchRitual(fighter, dt);
      }

      if (fighter.warriorId === 'demzo' && !fighter.demzoGulpingSunray) {
        const mouth = computeDemzoMouth(fighter, null);
        fighter.demzoMouthX = mouth.x;
        fighter.demzoMouthY = mouth.y;
        fighter.demzoMouthZ = mouth.z;
      }

      if (!channeling) {
        // Charging Speed of Sound or gulping Sunray: no casting at all until the channel ends
        const brawling = fighter.boarBrawlTimer > 0;
        const gulping = fighter.demzoGulpingSunray;
        // Skelly Belly's Requiem keeps his arms spread wide: no Q / W while it plays, nor for
        // REQUIEM_QW_UNLOCK_SEC after it ends while they come down (their cooldowns keep ticking)
        const handsBusy = fighter.skellyRequiem || fighter.skellyHandsLockTimer > 0;
        const qBlocked =
          casting ||
          brawling ||
          gulping ||
          stunned ||
          handsBusy ||
          fighter.sosChanneling ||
          (warrior.canPrimary !== undefined && !warrior.canPrimary(fighter, this));
        const wBlocked = casting || brawling || gulping || stunned || handsBusy || fighter.sosChanneling;
        if (this.gameplayMode === 'classic') {
          if (handsBusy) {
            // A fresh Q / W press only gets his "hands busy" line and the denied sound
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
          // A gated W (e.g. Soul Siphon with nothing in reach) is disabled: a fresh press only
          // gets the warrior's "can't" line and the denied sound
          const wGate =
            input.w && !wBlocked && fighter.wCooldown <= 0 && warrior.secondary?.castGate
              ? warrior.secondary.castGate(fighter, this.state.projectiles, this.getOpponent(fighter), this.state.skeletons)
              : null;
          if (wGate !== null) {
            if (!fighter.wWasDown) this.denySkill(fighter, 'w', wGate);
          } else if (input.w && !wBlocked) {
            // Toggles flip once per fresh press; everything else is a throw-like cast
            if (warrior.secondary?.toggle) {
              if (!fighter.wWasDown && fighter.wCooldown <= 0 && warrior.secondary.onUse(fighter, this)) {
                this.noteSkillCast(fighter, 'w');
              }
            } else {
              this.tryManualThrow(fighter, 'w');
            }
          }
        } else {
          this.tickAutoAttack(fighter, dt, qBlocked, wBlocked);
        }
        const ultimateEnabled = warrior.ultimate.enabled !== false;
        if (warrior.ultimate.kind === 'channel') {
          this.updateSosChannel(fighter, ultimateEnabled && input.ult, dt, casting || gulping || stunned);
        } else if (warrior.ultimate.kind === 'stance') {
          // One action per press (start / cancel); the kit owns its cooldown
          if (ultimateEnabled && input.ult && !fighter.ultWasDown && !casting && !gulping && !stunned && warrior.onUseUltimate(fighter, this)) {
            this.noteSkillCast(fighter, 'e');
          }
        } else if (ultimateEnabled && input.ult && !casting && !gulping && !stunned) {
          this.tryUseUltimate(fighter);
        }
      } else {
        // Sunray can be cancelled by pressing E again once SUNRAY_CANCEL_DELAY_SEC has elapsed,
        // unless tethered onto Demzo's Soul Siphon (manual cancel disabled while gulped)
        if (
          input.ult &&
          !fighter.ultWasDown &&
          !stunned &&
          !this.getOpponent(fighter).demzoGulpingSunray &&
          SUNRAY_DURATION_SEC - fighter.sunrayTimer >= SUNRAY_CANCEL_DELAY_SEC - 1e-6
        ) {
          this.endSunray(fighter, true);
        }
        if (
          fighter.sunrayTimer > 0 &&
          !stunned &&
          warrior.secondary?.castWhileChanneling &&
          fighter.wCooldown <= 0 &&
          (this.gameplayMode !== 'classic' || input.w)
        ) {
          // Solar Wind can be armed mid-Sunray (it only arms; its cooldown starts when it ends)
          warrior.secondary.onUse(fighter, this);
        }
      }
      fighter.wWasDown = input.w;
      fighter.qWasDown = input.q;
      fighter.ultWasDown = input.ult;
      if (input.taunt !== null) {
        this.tryTaunt(fighter, input.taunt);
      }

      this.updateWarriorEffects(fighter, dt);
      if (this.state.status !== 'playing') break;
    }

    // 1b. Boar vs Boar: two raging Boars on the midline brawl
    if (this.state.status === 'playing') this.updateBoarBrawl(dt);

    // 2. Winion turrets, Bone Walls & Skeletons advance, then projectiles advance & resolve collisions
    this.updateWinions(dt);
    this.updateBoneWalls(dt);
    this.updateSkulls(dt);
    this.updateSkeletons(dt);
    this.updateProjectiles(dt);

    // 3. Resolve match timer expiration
    if (this.state.status === 'playing' && this.state.timeRemaining <= 0) {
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

    this.syncHudSummary();
  }

  private emitKo(winner: Team | 'draw'): void {
    const loser =
      winner === 'draw' ? null : this.state.fighters[winner === 0 ? 1 : 0];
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
    return fighter.warriorId === 'witch' &&
      fighter.witchRitualActive &&
      witchRitualContains(fighter.x, fighter.z, fighter.witchRitualX, fighter.witchRitualZ)
      ? WITCH_RITUAL_COOLDOWN_MULT
      : 1;
  }

  /** Cooldowns tick twice as fast (1 / cooldownMultiplier) while Witch stands inside her Ritual Circle. */
  private witchCooldownSpeedMult(fighter: FighterState): number {
    return 1 / this.witchCooldownMultiplier(fighter);
  }

  private updateFighterTimersAndJump(fighter: FighterState, dt: number): void {
    fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
    fighter.throwAnimTimer = Math.max(0, fighter.throwAnimTimer - dt);
    this.updateHellfireBurn(fighter, dt);
    // Witch accelerates already-running Q / W cooldowns while she stands inside her circle.
    fighter.ultCooldown = Math.max(0, fighter.ultCooldown - dt);
    if (fighter.warriorId !== 'witch') {
      fighter.qCooldown = Math.max(0, fighter.qCooldown - dt);
    }
    // While gulping Sunray, Soul Siphon's cooldown and digest timer stay paused until the gulp ends
    if (!fighter.demzoGulpingSunray && this.gulpEndedAtTick[fighter.team] !== this.state.tick) {
      fighter.wCooldown = Math.max(
        0,
        fighter.wCooldown - (fighter.warriorId === 'witch' ? 0 : dt),
      );
      if (fighter.demzoDigestTimer > 0) {
        fighter.demzoDigestTimer = Math.max(0, fighter.demzoDigestTimer - dt);
        if (fighter.demzoDigestTimer <= 0) {
          fighter.wCdMult = 1;
          fighter.wCooldown = SIPHON_COOLDOWN_SEC;
        }
      }
    }
    fighter.demzoGrabTimer = Math.max(0, fighter.demzoGrabTimer - dt);
    fighter.hellfireTickTimer = Math.max(0, fighter.hellfireTickTimer - dt);
    if (fighter.gkCastTimer > 0) {
      fighter.gkCastTimer = Math.max(0, fighter.gkCastTimer - dt);
      if (fighter.gkCastTimer <= 0) {
        fighter.ultCooldown = fighter.ultMaxCooldown;
      }
    }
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
    fighter.tentacleFlickTimer = Math.max(0, fighter.tentacleFlickTimer - dt);
    fighter.gkParrySwingTimer = Math.max(0, fighter.gkParrySwingTimer - dt);
    if (fighter.knockbackTimer > 0) this.updateKnockback(fighter, dt);

    // A shattered Iron Hide is gone for good once W is ready again (W re-arms it)
    if (fighter.hideState === 'broken' && fighter.wCooldown <= 0) fighter.hideState = 'off';
    // Movement speed: Speed of Sound boost, Iron Hide weight (Boar), Poop stacks last all match
    // (a raging Boar ignores Poop until the Rage ends)
    const raging = isBoarRaging(fighter);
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
        (raging ? 1 : stackSlowMult(fighter));
    fighter.throwLockout = Math.max(0, fighter.throwLockout - dt);
    fighter.tauntCooldown = Math.max(0, fighter.tauntCooldown - dt);

    fighter.tauntTimer = Math.max(0, fighter.tauntTimer - dt);
    if (fighter.tauntTimer <= 0) {
      fighter.tauntText = null;
    }

    this.updateJumpArc(fighter, dt);

    fighter.statuses.invulnerable = Math.max(
      0,
      fighter.statuses.invulnerable - dt,
    );
    fighter.statuses.stunned = Math.max(0, fighter.statuses.stunned - dt);
    fighter.sosTooShortTimer = Math.max(0, fighter.sosTooShortTimer - dt);
    fighter.skillDeniedTimer = Math.max(0, fighter.skillDeniedTimer - dt);
    fighter.skellyHandsLockTimer = Math.max(0, fighter.skellyHandsLockTimer - dt);
    // Rage pauses every slow on Boar: the time left comes back once he is home
    if (!raging) {
      fighter.statuses.slowed = Math.max(0, fighter.statuses.slowed - dt);
      fighter.sosCrampTimer = Math.max(0, fighter.sosCrampTimer - dt);
      fighter.hideBreakSlowTimer = Math.max(0, fighter.hideBreakSlowTimer - dt);
    }
  }

  private updateHellfireBurn(fighter: FighterState, dt: number): void {
    if (fighter.hellfireBurnTimer <= 0) return;
    const burnStep = Math.min(dt, fighter.hellfireBurnTimer);
    fighter.hellfireBurnTimer = Math.max(0, fighter.hellfireBurnTimer - dt);
    fighter.hellfireBurnTickTimer -= burnStep;
    while (fighter.hellfireBurnTickTimer <= 1e-6 && burnStep > 0) {
      const attacker = this.state.fighters[fighter.hellfireBurnOwnerTeam];
      this.dealDamage(attacker, fighter, HELLFIRE_FLICKED_TICK_DAMAGE, 'burn', fighter.x, fighter.z, true);
      fighter.hellfireBurnTickTimer += HELLFIRE_FLICKED_TICK_SEC;
      if (this.state.status !== 'playing') break;
    }
    if (fighter.hellfireBurnTimer <= 0) fighter.hellfireBurnTickTimer = 0;
  }

  private igniteHellfire(target: FighterState, attacker: FighterState): void {
    const wasBurning = target.hellfireBurnTimer > 0;
    target.hellfireBurnTimer = Math.max(target.hellfireBurnTimer, HELLFIRE_FLICKED_BURN_SEC);
    target.hellfireBurnOwnerTeam = attacker.team;
    if (!wasBurning) target.hellfireBurnTickTimer = HELLFIRE_FLICKED_TICK_SEC;
  }

  /**
   * Cat Leap (E): the Tangled Yarn lobbed from the top of the leap. It arcs over everything
   * toward where the enemy stands at release (x pulled inward by half the patch width, so the
   * whole patch stays in the arena) and lands CAT_YARN_PATCH_LOB_DURATION_SEC later. It ignores
   * court props; defender-level parries, Flick, and Soul Siphon can still clear it.
   */
  private throwCatYarnLob(cat: FighterState): void {
    const opponent = this.getOpponent(cat);
    const maxX = ARENA_HALF_WIDTH - CAT_YARN_PATCH_HALF_WIDTH;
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
  public consumeYarnLob(catTeam: Team): void {
    const cat = this.state.fighters[catTeam];
    cat.yarnLobTimer = 0;
  }

  /**
   * Cat's Tangled Yarn: lands the lob, then runs the patch. A new lob replaces the old patch
   * at once. The enemy inside it (not airborne, not invulnerable) is tangled: 50% slower (in
   * currentMoveSpeed; a raging Boar ignores it) and takes CAT_YARN_PATCH_DPS as 1-HP ticks.
   */
  private updateYarnPatches(dt: number): void {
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
      if (justLanded && enemyInside && !this.isInvulnerable(enemy) && this.blockYarnLob(cat, enemy)) continue;
      if (justLanded) this.emit({ type: 'yarn_patch', team: cat.team, x: cat.yarnPatchX, z: cat.yarnPatchZ });
      if (enemyInside && !this.isInvulnerable(enemy)) {
        this.yarnPatchTangle(cat, enemy, dt);
      }
    }
  }

  /** A fighter-level parry can intercept the lob at impact; court props cannot intercept it. */
  private blockYarnLob(cat: FighterState, target: FighterState): boolean {
    if (target.tentacleFlickArmed) {
      target.tentacleFlickDir = cat.x >= target.x ? 1 : -1;
      target.tentacleFlickTimer = FLICK_ANIM_SEC;
      this.spendFlick(target);
      this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
      this.emit({ type: 'tentacle_deflect', team: target.team, x: target.x, z: target.z, kind: 'projectile' });
    } else if (target.gkShieldUp) {
      this.startAegisParry(target);
      this.swingAegis(target, cat.x - target.x, cat.z - target.z);
      this.emit({ type: 'shield_deflect', team: target.team, x: target.x, z: target.z });
    } else {
      return false;
    }
    cat.yarnPatchTimer = 0;
    cat.yarnPatchBurnTimer = 0;
    return true;
  }

  /** One tick of the enemy standing in Cat's Tangled Yarn (skill-sim hooks this) */
  private yarnPatchTangle(cat: FighterState, target: FighterState, dt: number): void {
    target.yarnTangled = true;
    cat.yarnPatchBurnTimer -= dt;
    while (cat.yarnPatchBurnTimer <= 1e-6) {
      cat.yarnPatchBurnTimer += CAT_YARN_PATCH_TICK_SEC;
      this.dealDamage(cat, target, 1, 'lingering', target.x, target.z, true);
      if (this.state.status !== 'playing') break;
    }
  }

  /** Advances the leap arc and emits 'jump_land' on the tick jumpTimer reaches 0 */
  private updateJumpArc(fighter: FighterState, dt: number): void {
    fighter.jumpTimer = Math.max(0, fighter.jumpTimer - dt);
    if (fighter.jumpTimer > 0 && fighter.jumpDuration > 0) {
      const p = 1 - fighter.jumpTimer / fighter.jumpDuration;
      fighter.y = Math.sin(p * Math.PI) * CAT_LEAP_PEAK_HEIGHT;
      if (fighter.warriorId === 'cat' && p >= 0.5 && !this.catLeapApexThrown[fighter.team]) {
        this.catLeapApexThrown[fighter.team] = true;
        if (this.state.status === 'playing') this.throwCatYarnLob(fighter);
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
   * Timed warrior skill states that run in both modes: Solar Wind,
   * Sunray damage ticks, Ink Spit follow-up globs, Speed of Sound expiry.
   */
  private updateWarriorEffects(fighter: FighterState, dt: number): void {
    // Solar Wind: counts down once a ball set it off, then dies down and its cooldown starts
    if (fighter.sunWindArmed && fighter.sunWindTimer > 0) {
      fighter.sunWindTimer -= dt;
      if (fighter.sunWindTimer <= 1e-6) this.endSolarWind(fighter);
    }

    if (fighter.warriorId === 'skelly_belly') this.updateSkellyRequiem(fighter, dt);

    if (fighter.boarRageTimer > 0 || fighter.boarDashingMid || fighter.boarDashingHome) {
      this.updateBoarRage(fighter, dt);
    }
    // Raging Boar is BOAR_RAGE_SIZE_MULT times bigger (body and hitbox) until he has been home
    // for BOAR_RAGE_SWELL_AFTER_SEC
    if (fighter.warriorId === 'boar') fighter.radius = FIGHTER_RADIUS * boarSizeMult(fighter);

    if (fighter.gkHandActive) {
      fighter.gkHandAge += dt;
      if (!fighter.gkHandResolved && fighter.gkHandAge >= GODS_HAND_TELEGRAPH_SEC) {
        fighter.gkHandResolved = true;
        this.resolveGodsHand(fighter);
      }
      if (fighter.gkHandAge >= GODS_HAND_TELEGRAPH_SEC + GODS_HAND_LINGER_SEC) {
        fighter.gkHandActive = false;
      }
    }

    if (fighter.tentacleWhipTimer > 0) {
      fighter.tentacleWhipTimer = Math.max(0, fighter.tentacleWhipTimer - dt);
      const elapsed = fighter.tentacleWhipDuration - fighter.tentacleWhipTimer;
      // Winding out, the tentacle shoots straight out of Hentopius: its lane slides along
      // with him (not with the enemy) until the thrust lands - at the far end, on a target
      // or on a Winion wall. There it locks, and the sweep runs from where it landed. An
      // enemy Solar Wind skews it outward while its tip is inside the field.
      if (!fighter.tentacleWhipResolved && fighter.tentacleWhipBlockedAt < 0) {
        this.applySolarWindToSlap(fighter, elapsed, dt);
        fighter.tentacleLaneX = clamp(fighter.x + fighter.tentacleWindSkew, -PLAYER_MAX_X, PLAYER_MAX_X);
        fighter.tentacleTipX = fighter.tentacleLaneX;
      }
      if (!fighter.tentacleWhipResolved) {
        // Thrust: an enemy Winion in the lane stops it first, else it reaches the target
        this.checkTentacleWinionBlock(fighter, elapsed);
        if (!fighter.tentacleWhipResolved) this.checkTentacleThrust(fighter, elapsed);
        if (this.state.status !== 'playing') return;
        if (!fighter.tentacleWhipResolved && elapsed >= TENTACLE_WHIP_APEX_SEC - 1e-6) {
          // Full reach without contact: the tip slams the far end (miss)
          fighter.tentacleWhipResolved = true;
          this.emit({ type: 'tentacle_slap', team: fighter.team, x: fighter.tentacleLaneX, z: fighter.tentacleTargetZ, hit: false, damage: 0 });
        }
      }
      // Sweep a fixed length toward the enemy (skipped when the tentacle was stopped or burned)
      if (fighter.tentacleWhipTimer > 0 && fighter.tentacleWhipBlockedAt < 0 && elapsed >= TENTACLE_WHIP_APEX_SEC - 1e-6) {
        this.updateTentacleSweep(fighter, elapsed, dt);
        if (this.state.status !== 'playing') return;
      }
      if (fighter.tentacleWhipTimer <= 0) {
        fighter.ultCooldown = fighter.ultMaxCooldown;
      }
    }

    // Divine Aegis active parry: counts down from the first hit, then the shield drops
    if (fighter.gkShieldUp && fighter.gkParryTimer > 0) {
      fighter.gkParryTimer -= dt;
      if (fighter.gkParryTimer <= 1e-6) this.endAegis(fighter);
    }

    if (fighter.speedOfSoundTimer > 0) {
      fighter.speedOfSoundTimer -= dt;
      if (fighter.speedOfSoundTimer <= 0) {
        // Supersonic over: back to the normal Q rhythm, with Q ready right away; cooldown starts now
        fighter.speedOfSoundTimer = 0;
        fighter.ultCooldown = fighter.ultMaxCooldown;
        fighter.attackInterval = getWarriorDefinition(fighter.warriorId).attackInterval;
        fighter.attackTimer = 0;
        fighter.qCooldown = 0;
        // ...and his legs give out: an 85% slow cramp
        fighter.sosCrampTimer = SOS_CRAMP_SEC;
        fighter.sosCrampCount += 1;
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

    if (fighter.inkBurstRemaining > 0) {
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
      const foe = this.getOpponent(fighter);
      if (foe.demzoGulpingSunray) {
        this.syncGrabbedSunray(fighter, foe);
      } else {
        // A blocked beam slides quickly off the blocker (ease-out)
        if (fighter.sunraySlideTimer > 0) {
          fighter.sunraySlideTimer = Math.max(0, fighter.sunraySlideTimer - dt);
          const p = 1 - fighter.sunraySlideTimer / SUNRAY_BLOCK_SLIDE_SEC;
          const ease = 1 - (1 - p) * (1 - p) * (1 - p);
          fighter.sunrayX = fighter.sunraySlideFromX + (fighter.sunraySlideToX - fighter.sunraySlideFromX) * ease;
        }
        this.checkSunrayBlockers(fighter);
        if (fighter.sunraySlideTimer <= 0) {
          this.killSkeletonsInSunray(fighter, foe);
        }
      }
      fighter.sunrayTimer -= dt;
      fighter.sunrayTickTimer -= dt;
      if (fighter.sunrayTickTimer <= 1e-6) {
        fighter.sunrayTickTimer += SUNRAY_TICK_SEC;
        this.sunrayTick(fighter);
      }
      if (fighter.sunrayTimer <= 1e-6) {
        this.endSunray(fighter, false);
      }
    }
  }

  /** Sunray over (natural finish, manual cancel, or interrupt): clears the beam, plays shrink-to-mouth anim + caption, and starts cooldown */
  private endSunray(fighter: FighterState, cancelled = false): void {
    if (fighter.sunrayTimer <= 0) return;
    const foe = this.getOpponent(fighter);
    if (cancelled && foe.demzoGulpingSunray) return;
    fighter.sunrayTimer = 0;
    fighter.sunrayTickTimer = 0;
    fighter.sunrayTicks = 0;
    fighter.sunrayWallId = 0;
    fighter.sunrayWallDistance = 0;
    fighter.sunrayWinionId = 0;
    fighter.sunrayWinionDistance = 0;
    fighter.sunrayPushTimer = 0;
    fighter.sunraySlideTimer = 0;
    fighter.sunrayEndTimer = SUNRAY_END_ANIM_SEC;
    fighter.sunrayEndCaptionTimer = SUNRAY_END_CAPTION_SEC;
    fighter.sunrayEndCount += 1;
    fighter.ultCooldown = fighter.ultMaxCooldown;
    this.emit({
      type: 'sunray_end',
      team: fighter.team,
      x: fighter.x,
      z: fighter.z,
      cancelled,
    });
    if (foe.demzoGulpingSunray) {
      this.endSunrayGulp(foe, false);
    }
  }

  /**
   * Tentacle Slap thrust: once the tip, winding out down the locked lane, reaches a target
   * standing in that lane, it lands (see landTentacle).
   */
  private checkTentacleThrust(hen: FighterState, elapsed: number): void {
    const target = this.getOpponent(hen);
    if (Math.abs(target.x - hen.tentacleLaneX) > TENTACLE_SLAP_HALF_WIDTH * hen.tentacleSizeMult + target.radius) return;
    // Only a target standing where the slap was aimed (a Boar who charged off it is missed)
    if (Math.abs(target.z - hen.tentacleTargetZ) > target.radius + 0.3) return;
    const dir = hen.facingZ;
    const startZ = tentacleWhipStartZ(hen.z, dir);
    const span = Math.abs(tentacleWhipEndZ(hen.tentacleTargetZ, dir) - startZ);
    if (span <= 1e-3) return;
    const reach = tentacleWhipReach(Math.min(elapsed, TENTACLE_WHIP_APEX_SEC), hen.tentacleWhipDuration);
    const targetReach = clamp(((target.z - dir * target.radius - startZ) * dir) / span, 0, 1);
    if (reach < targetReach) return;
    hen.tentacleWhipResolved = true;
    this.landTentacle(hen, target, elapsed, false);
  }

  /**
   * Tentacle Slap sweep: fully extended, the tip slides a fixed length along the far end from
   * the lane, toward where the enemy stood as it got there (no homing). The body (Hentopius -> tip) catches a target it sweeps
   * across: 5 dmg, a separate attack from the thrust (both can land).
   */
  private updateTentacleSweep(hen: FighterState, elapsed: number, dt: number): void {
    // The tip just reached the far end: the sweep heads toward where the enemy is now, once
    // (it does not home in on them afterwards)
    if (hen.tentacleSweepDir === 0) {
      hen.tentacleSweepDir = tentacleSweepDir(hen.tentacleLaneX, this.getOpponent(hen).x);
    }
    const prevTip = hen.tentacleTipX;
    // The tip advances by this tick's share of the eased sweep (an enemy Solar Wind can bend it)
    const step =
      tentacleSweepTipX(hen.tentacleLaneX, hen.tentacleSweepDir, tentacleSweepProgress(elapsed)) -
      tentacleSweepTipX(hen.tentacleLaneX, hen.tentacleSweepDir, tentacleSweepProgress(elapsed - dt));
    const tip = clamp(prevTip + this.solarWindSweepStep(hen, prevTip, step, dt), -PLAYER_MAX_X, PLAYER_MAX_X);
    hen.tentacleTipX = tip;
    if (tip === prevTip) return;
    const target = this.getOpponent(hen);
    const dir = hen.facingZ;
    const startZ = tentacleWhipStartZ(hen.z, dir);
    const endZ = tentacleWhipEndZ(hen.tentacleTargetZ, dir);
    // Enemy skeletons in the sweep arc die in 1 hit without stopping or weakening the sweep
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam !== target.team) continue;
      if ((skel.z - startZ) * dir < -skel.radius || (skel.z - endZ) * dir > skel.radius + 0.3) continue;
      const sFrac = Math.abs(endZ - startZ) < 1e-3 ? 1 : clamp((skel.z - startZ) / (endZ - startZ), 0, 1);
      const sFrom = hen.x + (prevTip - hen.x) * sFrac;
      const sTo = hen.x + (tip - hen.x) * sFrac;
      const sReach = TENTACLE_SWEEP_HALF_WIDTH * hen.tentacleSizeMult + skel.radius;
      if (skel.x >= Math.min(sFrom, sTo) - sReach && skel.x <= Math.max(sFrom, sTo) + sReach) {
        this.killSkeleton(skel);
      }
    }
    // The sweep is its own attack: it can land even when the thrust already did
    if (hen.tentacleSweepHit) return;
    if (Math.abs(target.z - hen.tentacleTargetZ) > target.radius + 0.3) return;
    // Where the tentacle crosses the target's z, before and after this tick's slide
    const frac = Math.abs(endZ - startZ) < 1e-3 ? 1 : clamp((target.z - startZ) / (endZ - startZ), 0, 1);
    const from = hen.x + (prevTip - hen.x) * frac;
    const to = hen.x + (tip - hen.x) * frac;
    const reach = TENTACLE_SWEEP_HALF_WIDTH * hen.tentacleSizeMult + target.radius;
    if (target.x < Math.min(from, to) - reach || target.x > Math.max(from, to) + reach) return;
    this.landTentacle(hen, target, elapsed, true);
  }

  /**
   * The Tentacle Slap reaches its target. Thrust: 10 dmg + 85% slow for 2s (no interrupt).
   * Sweep: 5 dmg, a separate attack. A dodge (invulnerable) spends the sweep but lets a
   * dodged thrust sweep on; a shield or Flick parries it (Hentopius is slowed, and a
   * parried thrust stops there - no sweep); Iron Hide soaks it.
   */
  private landTentacle(hen: FighterState, target: FighterState, elapsed: number, sweep: boolean): void {
    // Thrust and sweep are two separate attacks: each resolves (hit, dodge, parry) on its own
    if (this.isInvulnerable(target)) {
      if (sweep) hen.tentacleSweepHit = true;
      target.dodgesCount += 1;
      const attackStartTick = this.state.tick - Math.round(elapsed * 60);
      this.healCatLeapDodge(target, `attack:tentacle:${hen.team}:${sweep ? 'sweep' : 'thrust'}:${attackStartTick}`);
      this.emit({ type: 'dodge', team: target.team, warriorId: target.warriorId, x: target.x, z: target.z });
      return;
    }
    if (sweep) hen.tentacleSweepHit = true;
    else hen.tentacleWhipHit = true;
    if (target.gkShieldUp || target.tentacleFlickArmed) {
      this.blockTentacleSlap(hen, target);
      if (!sweep) this.retractTentacleFrom(hen, elapsed);
      this.emit({ type: 'tentacle_slap', team: hen.team, x: target.x, z: target.z, hit: false, damage: 0 });
      return;
    }
    // (Iron Hide armor soaks part of the damage in dealDamage; the snare still lands)
    const base = sweep ? TENTACLE_SWEEP_DAMAGE : TENTACLE_SLAP_DAMAGE;
    // A Winion the thrust plowed through halves the thrust (10 -> 5). Winions only ever
    // stop the initial thrust: the sweep cannot be blocked or weakened by them
    const damage = !sweep && hen.tentacleWinionsKilled > 0 ? roundHalfUp(base * TENTACLE_WINION_DAMAGE_MULT) : base;
    this.emit({ type: 'tentacle_slap', team: hen.team, x: target.x, z: target.z, hit: true, damage });
    this.dealDamage(hen, target, damage, 'standard', target.x, target.z, true);
  }

  /** Stops the slap tentacle where it is now: it slithers home from there (no sweep) */
  private retractTentacleFrom(hen: FighterState, elapsed: number): void {
    const reach = tentacleWhipReach(Math.min(elapsed, TENTACLE_WHIP_APEX_SEC), hen.tentacleWhipDuration);
    this.retractTentacleAtReach(hen, elapsed, reach);
  }

  private retractTentacleAtReach(hen: FighterState, elapsed: number, reach: number): void {
    hen.tentacleWhipResolved = true;
    hen.tentacleWhipBlockedAt = elapsed;
    // Retract over the same time the way out to that point took
    const back = tentacleExtendTime(reach);
    hen.tentacleWhipTimer = back;
    hen.tentacleWhipDuration = elapsed + back;
    hen.throwAnimTimer = Math.min(hen.throwAnimTimer, back);
  }

  /** A thrust that survives its first guard is shoved sideways and continues on the new lane. */
  private deflectTentacleSlapAtGuard(hen: FighterState, guardX: number, distance: number): void {
    let side = Math.sign(hen.tentacleLaneX - guardX);
    if (side === 0) side = PLAYER_MAX_X - hen.tentacleLaneX >= hen.tentacleLaneX + PLAYER_MAX_X ? 1 : -1;
    let laneX = clamp(hen.tentacleLaneX + side * distance, -PLAYER_MAX_X, PLAYER_MAX_X);
    if (Math.abs(laneX - hen.tentacleLaneX) < 0.05) {
      side *= -1;
      laneX = clamp(hen.tentacleLaneX + side * distance, -PLAYER_MAX_X, PLAYER_MAX_X);
    }
    hen.tentacleWindSkew = laneX - hen.x;
    hen.tentacleLaneX = laneX;
    hen.tentacleTipX = laneX;
  }

  /**
   * Tentacle Slap vs enemy Winions, Bone Walls, and Skeletons:
   * - Enemy Skeletons reached in the lane die in 1 hit WITHOUT stopping or weakening the slap.
   * - A Bone Wall always stops the thrust and takes up to 2 hits; it stuns Hentopius only if it
   *   had at least 2 hits left before impact. Winions weaken the first thrust and stop the second.
   */
  private checkTentacleWinionBlock(hen: FighterState, elapsed: number): void {
    const target = this.getOpponent(hen);
    const dir = hen.facingZ;
    const startZ = tentacleWhipStartZ(hen.z, dir);
    const span = Math.abs(tentacleWhipEndZ(hen.tentacleTargetZ, dir) - startZ);
    if (span <= 1e-3) return;
    const reach = tentacleWhipReach(Math.min(elapsed, TENTACLE_WHIP_APEX_SEC), hen.tentacleWhipDuration);
    const laneHalf = TENTACLE_SLAP_HALF_WIDTH * hen.tentacleSizeMult;

    let stopReach = reach;
    for (;;) {
      let guardWinion: Winion | null = null;
      let guardWall: BoneWall | null = null;
      let guardReach = Infinity;
      for (const w of this.state.winions) {
        if (!w.active || w.ownerTeam !== target.team) continue;
        if (Math.abs(w.x - hen.tentacleLaneX) > laneHalf + w.radius) continue;
        const wr = clamp(((w.z - dir * w.radius) - startZ) * dir / span, 0, 1);
        if (wr < guardReach) {
          guardReach = wr;
          guardWinion = w;
          guardWall = null;
        }
      }
      for (const bw of this.state.boneWalls) {
        if (!bw.active || bw.ownerTeam !== target.team || bw.id === hen.tentacleWallPassedId) continue;
        if (Math.abs(bw.x - hen.tentacleLaneX) > laneHalf + bw.halfWidth) continue;
        const br = clamp(((bw.z - dir * bw.halfDepth) - startZ) * dir / span, 0, 1);
        if (br < guardReach) {
          guardReach = br;
          guardWall = bw;
          guardWinion = null;
        }
      }
      if ((!guardWinion && !guardWall) || reach < guardReach) break;
      if (guardWall) {
        const wallHpBefore = guardWall.hp;
        hen.tentacleWallPassedId = guardWall.id;
        this.damageBoneWall(guardWall, TENTACLE_SLAP_DAMAGE);
        hen.tentacleWinionsKilled += 1;
        if (wallHpBefore > TENTACLE_SLAP_DAMAGE && TENTACLE_BLOCKED_STUN_ENABLED) {
          this.stun(hen, TENTACLE_BLOCKED_STUN_SEC, hen.x, hen.z);
        }
        stopReach = guardReach;
        hen.tentacleWhipHit = true;
        this.retractTentacleAtReach(hen, elapsed, guardReach);
        this.emit({ type: 'tentacle_slap', team: hen.team, x: hen.tentacleLaneX, z: guardWall.z, hit: false, damage: 0 });
        break;
      }
      if (guardWinion) {
        this.killWinion(guardWinion);
        hen.tentacleWinionsKilled += 1;
        if (hen.tentacleWinionsKilled >= TENTACLE_WINION_ABSORB) {
          stopReach = guardReach;
          hen.tentacleWhipHit = true;
          this.retractTentacleAtReach(hen, elapsed, guardReach);
          this.emit({ type: 'tentacle_slap', team: hen.team, x: hen.tentacleLaneX, z: guardWinion.z, hit: false, damage: 0 });
          break;
        }
        this.deflectTentacleSlapAtGuard(hen, guardWinion.x, WINION_SURVIVING_HIT_DEFLECT_DISTANCE);
      }
    }

    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam !== target.team) continue;
      if (Math.abs(skel.x - hen.tentacleLaneX) > laneHalf + skel.radius) continue;
      const sr = clamp(((skel.z - dir * skel.radius) - startZ) * dir / span, 0, 1);
      if (sr <= stopReach) {
        this.killSkeleton(skel);
      }
    }
  }

  /**
   * An enemy Divine Aegis or armed Flick parries the slap and stuns Hentopius. The
   * Aegis starts (or keeps) its active parry; the Flick is spent.
   */
  private blockTentacleSlap(hen: FighterState, target: FighterState): void {
    if (target.gkShieldUp) {
      this.startAegisParry(target);
      // (Visual) the shield bashes the tentacle back at Hentopius
      this.swingAegis(target, hen.x - target.x, hen.z - target.z);
      this.emit({ type: 'shield_deflect', team: target.team, x: target.x, z: target.z });
    } else {
      target.tentacleFlickDir = hen.x >= target.x ? 1 : -1;
      target.tentacleFlickTimer = FLICK_ANIM_SEC;
      this.spendFlick(target);
      this.emit({ type: 'tentacle_deflect', team: target.team, x: target.x, z: target.z, kind: 'projectile' });
    }
    this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
    if (TENTACLE_BLOCKED_STUN_ENABLED) this.stun(hen, TENTACLE_BLOCKED_STUN_SEC, hen.x, hen.z);
  }

  /**
   * Flick: bat a projectile straight at where the opponent stands right now, 1.25x faster
   * and 1.5x larger. It is aimed once, not homing, so a moving opponent can still step out
   * of its path. This spends the Flick.
   */
  private flickProjectile(proj: Projectile, hen: FighterState): void {
    const hellfireCaster = this.state.fighters[proj.ownerTeam];
    proj.radius *= FLICK_SIZE_MULT;
    if (proj.halfWidth !== undefined) proj.halfWidth *= FLICK_SIZE_MULT;
    const speed = Math.hypot(proj.vx, proj.vz) * TENTACLE_DEFLECT_SPEED_MULT;
    const foe = this.getOpponent(hen);
    let dx = foe.x - proj.x;
    // Always send it across the net, toward the opponent's side (team 0 faces -Z)
    let dz = this.skillTargetZ(foe) - proj.z;
    const towardFoe = hen.team === 0 ? -1 : 1;
    if (Math.sign(dz) !== towardFoe) dz = towardFoe * Math.max(1, Math.abs(dz));
    const len = Math.hypot(dx, dz);
    dx /= len;
    dz /= len;
    // Which way the tentacle snaps (rig animation): toward the side the ball is sent
    const side = dx > 0.02 ? 1 : dx < -0.02 ? -1 : proj.x >= hen.x ? 1 : -1;
    proj.ownerTeam = hen.team;
    proj.vx = dx * speed;
    proj.vz = dz * speed;
    // A flicked Hellfire column stops fanning out and keeps its current width
    proj.spreadLane = undefined;
    proj.dodgedBy = undefined;
    proj.homingPhase = undefined;
    proj.homingTimer = undefined;
    proj.rageMud = undefined;
    proj.flickBounces = FLICK_MAX_BOUNCES;
    proj.flickedAt = proj.age;
    if (proj.visualType === 'demzo_hellfire') {
      proj.burnShared = undefined;
      proj.flickedHellfire = true;
      this.igniteHellfire(hen, hellfireCaster);
    } else if (proj.tickTimer !== undefined) {
      proj.tickTimer = 0;
    }
    if (proj.isSword) {
      proj.remainingPlants = 1;
      proj.stuckWallId = undefined;
      proj.boneWallPassedId = undefined;
    }
    hen.tentacleFlickDir = side;
    hen.tentacleFlickTimer = FLICK_ANIM_SEC;
    this.spendFlick(hen);
  }

  /** Flick only the nearest enemy skeleton within the tentacle's immediate reach (routed via resolveClosestEnemy). */
  public flickClosestSkeletonInReach(hen: FighterState): void {
    const inReach: Skeleton[] = [];
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam === hen.team) continue;
      const distance = Math.hypot(skel.x - hen.x, skel.z - hen.z);
      if (distance <= FLICK_SKELETON_REACH + skel.radius) inReach.push(skel);
    }
    const closestSkeleton = resolveClosestEnemy(hen, inReach);
    if (!closestSkeleton) return;
    hen.tentacleFlickDir = closestSkeleton.x >= hen.x ? 1 : -1;
    hen.tentacleFlickTimer = FLICK_ANIM_SEC;
    this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
    this.emit({
      type: 'tentacle_deflect',
      team: hen.team,
      x: closestSkeleton.x,
      z: closestSkeleton.z,
      kind: 'projectile',
    });
    this.ascendSkeleton(closestSkeleton);
    this.spendFlick(hen);
  }

  /**
   * Divine Aegis parry: launch the ball diagonally across the court, away from the side
   * God's Knight stands on (dead center: away from where it struck), at GK_DEFLECT_SPEED_MULT.
   * The further out he stands, the sharper the angle; it bounces off the side walls.
   */
  private aegisParryProjectile(proj: Projectile, gk: FighterState): void {
    const speed = Math.hypot(proj.vx, proj.vz) * GK_DEFLECT_SPEED_MULT;
    const edgeness = Math.min(1, Math.abs(gk.x) / PLAYER_MAX_X);
    const offset = clamp(proj.x - gk.x, -1, 1);
    const angle =
      ((GK_PARRY_BASE_DEG + GK_PARRY_EDGE_DEG * edgeness + Math.abs(offset) * GK_PARRY_OFFSET_DEG) * Math.PI) / 180;
    const side = gk.x > 0.6 ? -1 : gk.x < -0.6 ? 1 : offset >= 0 ? -1 : 1;
    // Always back across the net (team 0 faces -Z)
    const towardFoe = gk.team === 0 ? -1 : 1;
    proj.ownerTeam = gk.team;
    proj.vz = towardFoe * speed * Math.cos(angle);
    proj.vx = side * speed * Math.sin(angle);
    // A parried Hellfire column stops fanning out and keeps its current width
    proj.spreadLane = undefined;
    proj.dodgedBy = undefined;
    proj.homingPhase = undefined;
    proj.homingTimer = undefined;
    proj.rageMud = undefined;
    proj.flickBounces = FLICK_MAX_BOUNCES;
    proj.flickedAt = proj.age;
    if (proj.tickTimer !== undefined) proj.tickTimer = 0;
    if (proj.isSword) {
      proj.remainingPlants = 1;
      proj.stuckWallId = undefined;
      proj.boneWallPassedId = undefined;
    }
  }

  /**
   * Visual only: God's Knight swings the Aegis toward (dirX, dirZ), the way the attack he
   * just parried is sent (the rig plays it; nothing in play reads it)
   */
  private swingAegis(gk: FighterState, dirX: number, dirZ: number): void {
    const len = Math.hypot(dirX, dirZ);
    if (len < 1e-6) return;
    gk.gkParrySwingDirX = dirX / len;
    gk.gkParrySwingDirZ = dirZ / len;
    gk.gkParrySwingTimer = GK_PARRY_SWING_SEC;
  }

  /**
   * The Aegis blocked a hit (the hit itself is already parried / blocked by the caller). The
   * first hit starts its active parry window; every hit counts, and the GK_PARRY_MAX_HITS-th
   * breaks the shield early (cooldown starts). `hitstop` false skips the impact freeze (a
   * Sunray steered back onto the shield re-blocks: only the block that opens the window freezes)
   */
  private startAegisParry(gk: FighterState, hitstop = true, countHit = true): void {
    if (gk.gkParryTimer <= 0) {
      gk.gkParryTimer = GK_PARRY_SEC;
      hitstop = true;
    }
    if (hitstop) this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
    if (!countHit) return;
    gk.gkParryHits += 1;
    if (gk.gkParryHits >= GK_PARRY_MAX_HITS) this.endAegis(gk);
  }

  /** The Aegis parry window is over: the shield drops and its cooldown starts */
  private endAegis(gk: FighterState): void {
    gk.gkShieldUp = false;
    gk.gkParryTimer = 0;
    gk.gkParryHits = 0;
    gk.wCdMult = 1;
    gk.wCooldown = GK_AEGIS_COOLDOWN_SEC;
  }

  /**
   * Demzo Hellfire: makes a just-spawned column fan out from the cast spot. It is fully
   * spread once its front edge reaches a fighter standing on the far baseline.
   */
  public startHellfireSpread(proj: Projectile, lane: number, centerX: number): void {
    const dir = proj.vz < 0 ? -1 : 1;
    const farBaseline = dir < 0 ? P2_BASELINE_Z : P1_BASELINE_Z;
    proj.spreadLane = lane;
    proj.spreadCenterX = centerX;
    proj.spreadFromZ = proj.z;
    proj.spreadToZ = farBaseline - dir * (HELLFIRE_HALF_DEPTH + FIGHTER_RADIUS);
    this.updateHellfireSpread(proj);
  }

  /**
   * Places a fanning Hellfire column for how far it has crept: spacing and width grow
   * linearly from the packed cast shape to the final one (gaps of 1.2 fighter widths),
   * then hold. vx mirrors the sideways drift so anything predicting x + vx * t is right.
   */
  private updateHellfireSpread(proj: Projectile): void {
    const lane = proj.spreadLane ?? 0;
    const from = proj.spreadFromZ ?? proj.z;
    const span = (proj.spreadToZ ?? proj.z) - from;
    const t = Math.abs(span) < 1e-6 ? 1 : clamp((proj.z - from) / span, 0, 1);
    proj.x = (proj.spreadCenterX ?? proj.x) + lane * (HELLFIRE_START_SPACING + (HELLFIRE_END_SPACING - HELLFIRE_START_SPACING) * t);
    proj.halfWidth =
      (HELLFIRE_START_HALF_WIDTH + (HELLFIRE_END_HALF_WIDTH - HELLFIRE_START_HALF_WIDTH) * t) * (proj.sizeMult ?? 1);
    proj.vx =
      t < 1 && Math.abs(span) > 1e-6
        ? (lane * (HELLFIRE_END_SPACING - HELLFIRE_START_SPACING) * Math.abs(proj.vz)) / Math.abs(span)
        : 0;
  }

  /** The armed Flick (W) was used up on an attack: it switches off and its cooldown starts */
  private spendFlick(hen: FighterState): void {
    hen.tentacleFlickArmed = false;
    hen.wCdMult = 1;
    hen.wCooldown = TENTACLE_DEFLECT_COOLDOWN_SEC;
  }

  /** Returns the first beam contact distance with the segmented Bone Wall, or null if missed. */
  private sunrayBoneWallDistance(beam: ReturnType<typeof sunrayBeam>, wall: BoneWall): number | null {
    const owner = this.state.fighters[wall.ownerTeam];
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
   * Winions and Bone Walls stop the beam and are hit on each normal Sunray tick. Flick and
   * Aegis still deflect it when no earlier blocker is in the beam.
   */
  private checkSunrayBlockers(sun: FighterState): void {
    const foe = this.getOpponent(sun);
    // Blocking comes before fighter damage: checked every tick (not just once the steering lock
    // is over), except while the beam is already sliding off a block
    if (sun.sunraySlideTimer > 0) return;
    let guardWinion: Winion | null = null;
    let guardWall: BoneWall | null = null;
    let guardDist = Infinity;
    const beam = sunrayBeam(sun.x, sun.z, sun.facingZ, sun.sunrayX);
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
    const flicking = foe.tentacleFlickArmed;
    if (!flicking && !foe.gkShieldUp) return;
    if (!sunrayHitsBody(sunrayBeam(sun.x, sun.z, sun.facingZ, sun.sunrayX), foe.x, foe.z, foe.radius)) return;
    this.knockSunrayOff(sun, foe.x, foe.z, foe.radius);
    if (flicking) {
      foe.tentacleFlickDir = sun.sunrayX >= foe.x ? 1 : -1;
      foe.tentacleFlickTimer = FLICK_ANIM_SEC;
      this.spendFlick(foe);
      this.emit({ type: 'tentacle_deflect', team: foe.team, x: foe.x, z: foe.z, kind: 'sunray' });
    } else {
      this.startAegisParry(foe, false);
      // (Visual) the shield shoves the beam out toward the side it slides off to, back at Sun
      this.swingAegis(foe, Math.sign(sun.sunraySlideToX - foe.x), Math.sign(sun.z - foe.z));
      this.emit({ type: 'shield_deflect', team: foe.team, x: foe.x, z: foe.z, kind: 'sunray' });
    }
  }

  /**
   * A blocked Sunray is knocked just off the blocker: its lane slides away from them (the way
   * it already leaned; dead-on, toward the roomier side) until the beam clears their body by
   * SUNRAY_BLOCK_CLEARANCE, then stays put until the push lock ends.
   */
  private knockSunrayOff(sun: FighterState, bx: number, bz: number, radius: number): void {
    sun.sunrayWallId = 0;
    sun.sunrayWallDistance = 0;
    sun.sunrayWinionId = 0;
    sun.sunrayWinionDistance = 0;
    const clearsAt = (laneX: number): boolean =>
      !sunrayHitsBody(sunrayBeam(sun.x, sun.z, sun.facingZ, laneX), bx, bz, radius, SUNRAY_BLOCK_CLEARANCE);
    const offset = sun.sunrayX - bx;
    const lean = Math.abs(offset) > 0.05 ? Math.sign(offset) : bx >= 0 ? -1 : 1;
    let target: number | null = null;
    for (const side of [lean, -lean]) {
      // Step out from the blocker until the beam clears them (or the court ends)
      for (let d = 0.2; d <= PLAYER_MAX_X - PLAYER_MIN_X; d += 0.05) {
        const x = bx + side * d;
        if (x < PLAYER_MIN_X || x > PLAYER_MAX_X) break;
        if (clearsAt(x)) {
          target = x;
          break;
        }
      }
      if (target !== null) break;
    }
    sun.sunraySlideFromX = sun.sunrayX;
    sun.sunraySlideToX = target ?? (bx >= 0 ? PLAYER_MIN_X : PLAYER_MAX_X);
    sun.sunraySlideTimer = SUNRAY_BLOCK_SLIDE_SEC;
    sun.sunrayPushTimer = SUNRAY_PUSH_LOCK_SEC;
  }

  /** The Solar Wind died down: it is spent and its cooldown starts */
  private endSolarWind(sun: FighterState): void {
    sun.sunWindArmed = false;
    sun.sunWindTimer = 0;
    sun.wCdMult = 1;
    sun.wCooldown = SOLAR_WIND_COOLDOWN_SEC;
  }

  /**
   * Sun's Solar Wind on a Tentacle Slap thrust: once the tip winds out into the field (armed:
   * that sets it off), the landing lane slides out toward the sideline on the tip's side of
   * Sun for as long as the tip stays inside it and the wind blows. The skew stays afterwards.
   */
  private applySolarWindToSlap(hen: FighterState, elapsed: number, dt: number): void {
    const sun = this.getOpponent(hen);
    if (!sun.sunWindArmed || sun.hp <= 0) return;
    const dir = hen.facingZ;
    const startZ = tentacleWhipStartZ(hen.z, dir);
    const endZ = tentacleWhipEndZ(hen.tentacleTargetZ, dir);
    const reach = tentacleWhipReach(Math.min(elapsed, TENTACLE_WHIP_APEX_SEC), hen.tentacleWhipDuration);
    const tipX = hen.x + hen.tentacleWindSkew;
    const tipZ = startZ + (endZ - startZ) * reach;
    const dx = tipX - sun.x;
    const dz = tipZ - sun.z;
    if (dx * dx + dz * dz > SOLAR_WIND_RADIUS * SOLAR_WIND_RADIUS) return;
    if (sun.sunWindTimer <= 0) {
      sun.sunWindTimer = SOLAR_WIND_DURATION_SEC;
      this.emit({ type: 'solar_wind', team: sun.team, x: sun.x, z: sun.z });
    }
    if (hen.tentacleWindSide === 0) {
      hen.tentacleWindSide = Math.abs(dx) > 0.05 ? (dx > 0 ? 1 : -1) : sun.x >= 0 ? -1 : 1;
    }
    hen.tentacleWindSkew += hen.tentacleWindSide * SOLAR_WIND_SLAP_SKEW_SPEED * dt;
    this.shrinkSlapInWind(hen, dt);
  }

  /**
   * A Tentacle Slap inside the blowing Solar Wind shrinks one step every SOLAR_WIND_SHRINK_SEC.
   * Once its sweeping body is thinner than the burn threshold it burns up: the tentacle is
   * gone (no more hits, nothing left to retract). Returns true when it burned.
   */
  private shrinkSlapInWind(hen: FighterState, dt: number): boolean {
    hen.tentacleWindShrinkTimer += dt;
    while (hen.tentacleWindShrinkTimer >= SOLAR_WIND_SHRINK_SEC - 1e-6) {
      hen.tentacleWindShrinkTimer -= SOLAR_WIND_SHRINK_SEC;
      hen.tentacleSizeMult *= SOLAR_WIND_SHRINK_MULT;
      const size = TENTACLE_SWEEP_HALF_WIDTH * hen.tentacleSizeMult;
      if (size < SOLAR_WIND_BURN_SIZE) {
        hen.tentacleWhipHit = true;
        hen.tentacleSweepHit = true;
        hen.tentacleWhipResolved = true;
        hen.tentacleWhipTimer = 0;
        hen.throwAnimTimer = 0;
        const dir = hen.facingZ;
        this.emit({
          type: 'wind_burn',
          team: hen.team,
          x: hen.tentacleTipX,
          z: tentacleWhipEndZ(hen.tentacleTargetZ, dir),
          size,
          kind: 'tentacle',
        });
        return true;
      }
    }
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

  /**
   * Sun's Solar Wind on a Tentacle Slap sweep: while the tip slides along the far end inside
   * the field, it advances 85% slower and is pushed back out toward the sideline (away from
   * Sun). Returns this tick's tip movement on x.
   */
  private solarWindSweepStep(hen: FighterState, tipX: number, step: number, dt: number): number {
    const sun = this.getOpponent(hen);
    if (!sun.sunWindArmed || sun.hp <= 0 || step === 0) return step;
    const dx = tipX - sun.x;
    const dz = tentacleWhipEndZ(hen.tentacleTargetZ, hen.facingZ) - sun.z;
    if (dx * dx + dz * dz > SOLAR_WIND_RADIUS * SOLAR_WIND_RADIUS) return step;
    if (sun.sunWindTimer <= 0) {
      sun.sunWindTimer = SOLAR_WIND_DURATION_SEC;
      this.emit({ type: 'solar_wind', team: sun.team, x: sun.x, z: sun.z });
    }
    // Away from Sun (the sweep came from that side, so dead-on it blows back the way it came)
    const away = Math.abs(dx) > 0.05 ? (dx > 0 ? 1 : -1) : -Math.sign(step);
    if (this.shrinkSlapInWind(hen, dt)) return 0;
    return step * SOLAR_WIND_SPEED_MULT + away * SOLAR_WIND_SLAP_SKEW_SPEED * dt;
  }

  /** A ball leaves the Solar Wind (or the wind ends): it picks its full speed back up on its new line */
  private releaseFromWind(proj: Projectile): void {
    const base = proj.windBaseSpeed;
    if (base === undefined) return;
    proj.windBaseSpeed = undefined;
    proj.windSide = undefined;
    const speed = Math.hypot(proj.vx, proj.vz);
    if (speed > 1e-6) {
      proj.vx *= base / speed;
      proj.vz *= base / speed;
    }
  }

  /**
   * Sun's Solar Wind on an enemy ball, before it moves this tick. Armed, the first incoming
   * ball to enter the field sets it off; while it blows, every incoming ball inside it flies
   * 85% slower and curves outward toward the sideline (away from Sun's line). Hellfire
   * columns are caught too (they stop fanning out and keep their width, like an Aegis parry);
   * planted swords are not flying and stay put. Everything inside also shrinks, and burns up
   * past the burn threshold: returns true then (the caller drops it).
   */
  private applySolarWind(proj: Projectile, dt: number): boolean {
    const sun = this.state.fighters[proj.ownerTeam === 0 ? 1 : 0];
    if (!sun.sunWindArmed || sun.hp <= 0 || proj.isStuckSword) {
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
    if (proj.windBaseSpeed === undefined) {
      // Only a ball still flying at Sun is caught (one already past him flies on)
      if (dz * proj.vz >= 0) return false;
      if (sun.sunWindTimer <= 0) {
        sun.sunWindTimer = SOLAR_WIND_DURATION_SEC;
        this.emit({ type: 'solar_wind', team: sun.team, x: sun.x, z: sun.z });
      }
      proj.windBaseSpeed = Math.hypot(proj.vx, proj.vz);
      // Out toward the sideline on the ball's side of Sun (dead-on: the roomier side)
      proj.windSide =
        Math.abs(dx) > 0.05 ? (dx > 0 ? 1 : -1) : Math.abs(proj.vx) > 0.05 ? (proj.vx > 0 ? 1 : -1) : sun.x >= 0 ? -1 : 1;
      // The wind takes over the ball's flight: a Homing Ball (or raging mud) stops chasing,
      // a Hellfire column stops fanning out (it keeps its current width)
      proj.homingPhase = undefined;
      proj.homingTimer = undefined;
      proj.rageMud = undefined;
      proj.spreadLane = undefined;
    }
    const side = proj.windSide ?? 1;
    const dirZ = proj.vz >= 0 ? 1 : -1;
    // Angle off straight-on, measured toward `side`; it only ever turns further out
    const angle = Math.atan2(side * proj.vx, Math.abs(proj.vz));
    const maxTurn = (SOLAR_WIND_MAX_TURN_DEG * Math.PI) / 180;
    const turned = angle >= maxTurn ? angle : Math.min(maxTurn, angle + ((SOLAR_WIND_TURN_DEG_PER_SEC * Math.PI) / 180) * dt);
    const speed = proj.windBaseSpeed * SOLAR_WIND_SPEED_MULT;
    proj.vx = side * Math.sin(turned) * speed;
    proj.vz = dirZ * Math.cos(turned) * speed;
    return this.shrinkProjectileInWind(proj, dt);
  }

  /** One Sunray damage tick down the beam lane (or gulp heal + stack tick while grabbed by Demzo) */
  private sunrayTick(sun: FighterState): void {
    const tickDamage = SUNRAY_TICK_DAMAGE + sun.sunrayTicks * SUNRAY_TICK_DAMAGE_INCREMENT;
    sun.sunrayTicks += 1;
    const target = this.getOpponent(sun);
    if (target.demzoGulpingSunray) {
      const prevHp = target.hp;
      target.hp = Math.min(target.maxHp, target.hp + SIPHON_BEAM_HEAL);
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
    if (sun.sunrayWinionId !== 0) {
      const winion = this.state.winions.find(
        (candidate) => candidate.id === sun.sunrayWinionId && candidate.active,
      );
      if (winion) {
        this.killWinion(winion);
        return;
      }
      sun.sunrayWinionId = 0;
      sun.sunrayWinionDistance = 0;
    }
    if (sun.sunrayWallId !== 0) {
      const wall = this.state.boneWalls.find((candidate) => candidate.id === sun.sunrayWallId && candidate.active);
      if (wall) {
        this.damageBoneWall(wall, tickDamage, false);
        if (!wall.active) {
          sun.sunrayWallId = 0;
          sun.sunrayWallDistance = 0;
        }
        return;
      }
      sun.sunrayWallId = 0;
      sun.sunrayWallDistance = 0;
    }
    // The hitbox is the drawn beam itself (angled capsule, tip included)
    const beam = fighterSunrayBeam(sun, target);
    if (!sunrayHitsBody(beam, target.x, target.z, target.radius)) return;
    // A raised Divine Aegis (its whole parry window) or an armed Flick blocks the beam instead:
    // a blocker never takes Sunray damage while it is up
    if (target.gkShieldUp || target.tentacleFlickArmed) return;
    if (this.isInvulnerable(target)) {
      this.healCatLeapDodge(target, `sunray:${sun.team}:${sun.sunrayEndCount + 1}`);
      return;
    }
    this.dealDamage(sun, target, tickDamage, 'lingering', target.x, target.z, true);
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
      target.inkStacks = Math.min(INK_MAX_STACKS, target.inkStacks + 1);
      this.emit({ type: 'ink_stack', target: target.team, x: target.x, z: target.z, stacks: target.inkStacks });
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

  /** God's Knight E: starts the cast lock and drops the hand on the opponent's baseline */
  public startGodsHand(gk: FighterState): void {
    const opponent = this.getOpponent(gk);
    const targetX = gk.x;
    // No slow: he keeps moving at full speed (only his Q / W wait out the cast)
    gk.gkCastTimer = GODS_HAND_CAST_SEC;
    gk.gkHandActive = true;
    gk.gkHandAge = 0;
    gk.gkHandEdge = Math.abs(targetX) < GODS_HAND_EDGE_X ? 0 : targetX < 0 ? -1 : 1;
    // Center: slam at his x. Edge: a sideways punch landing at +-3.4
    gk.gkHandX = gk.gkHandEdge === 0 ? targetX : gk.gkHandEdge * GODS_HAND_PUNCH_X;
    // The hand comes down where the opponent fights from: their baseline, or the midline
    // when a raging Boar is already holding it (not while he is still charging in)
    gk.gkHandZ = this.skillTargetZ(opponent);
    gk.gkHandResolved = false;
    gk.gkHandHit = false;
    this.emit({
      type: 'gods_hand_start',
      team: gk.team,
      x: gk.gkHandX,
      z: gk.gkHandZ,
      edge: gk.gkHandEdge,
    });
  }

  /**
   * God's Hand lands. Center: vertical slam (radius 1.15). Edge: a sideways punch
   * with a 2-unit-wide hitbox at +-3.4; a hit hurls the target into the opposite
   * wall, a miss just whiffs in place.
   */
  private resolveGodsHand(gk: FighterState): void {
    const target = this.getOpponent(gk);
    const edge = gk.gkHandEdge;
    // Any enemy skeletons caught in the God's Hand impact zone are crushed in 1 hit
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam !== target.team) continue;
      const skelHit =
        edge !== 0
          ? Math.abs(skel.x - gk.gkHandX) <= GODS_HAND_PUNCH_HALF_WIDTH + skel.radius &&
            Math.abs(skel.z - gk.gkHandZ) <= GODS_HAND_RADIUS + skel.radius
          : Math.hypot(skel.x - gk.gkHandX, skel.z - gk.gkHandZ) <= GODS_HAND_RADIUS + skel.radius;
      if (skelHit) this.killSkeleton(skel);
    }
    const inReach =
      edge !== 0
        ? Math.abs(target.x - gk.gkHandX) <= GODS_HAND_PUNCH_HALF_WIDTH + target.radius &&
          Math.abs(target.z - gk.gkHandZ) <= GODS_HAND_RADIUS + target.radius
        : Math.hypot(target.x - gk.gkHandX, target.z - gk.gkHandZ) <= GODS_HAND_RADIUS + target.radius;
    const hit = inReach;
    gk.gkHandHit = hit;
    this.emit({
      type: 'gods_hand_impact',
      team: gk.team,
      x: edge !== 0 && hit ? target.x : gk.gkHandX,
      z: gk.gkHandZ,
      edge,
      hit,
    });
    if (!hit) return;
    const leapInterrupted = this.interruptCatLeap(target);
    this.dealDamage(gk, target, GODS_HAND_DAMAGE, 'standard', target.x, target.z, true);
    if (this.state.status !== 'playing') return;
    if (GODS_HAND_STUN_ENABLED) this.stun(target, GODS_HAND_STUN_SEC, target.x, target.z);
    // Slam or edge punch alike: a God's Hand hit stops whatever the target is channeling
    this.interruptChannels(target, leapInterrupted);
    if (edge !== 0) {
      target.knockbackFromX = target.x;
      target.knockbackTargetX = edge < 0 ? GODS_HAND_THROW_X : -GODS_HAND_THROW_X;
      target.knockbackTimer = GODS_HAND_THROW_SEC;
    }
  }

  /**
   * God's Hand interrupt: ends every channel / cast the fighter is in. The Witch's Ritual Circle
   * persists; the Sunray beam cuts off; the Speed of Sound charge
   * fizzles (no Speed of Sound, no HP cost, no cooldown); the Hellfire cast root ends
   * (its flames are already out); an enemy God's Knight's own unlanded hand is cancelled.
   */
  private interruptCatLeap(target: FighterState): boolean {
    if (target.warriorId !== 'cat' || target.jumpTimer <= 0) return false;
    target.jumpTimer = 0;
    target.jumpDuration = 0;
    target.y = 0;
    target.statuses.invulnerable = 0;
    target.ultCooldown = target.ultMaxCooldown;
    if (!this.catLeapApexThrown[target.team]) target.yarnLobTimer = 0;
    this.emit({
      type: 'jump_land',
      team: target.team,
      warriorId: target.warriorId,
      x: target.x,
      z: target.z,
    });
    return true;
  }

  private interruptChannels(target: FighterState, alreadyInterrupted = false): void {
    let interrupted = alreadyInterrupted;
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
      // The charge fizzles before it was unleashed: no Speed of Sound, no HP cost and no
      // cooldown (it can be charged again right away)
      target.sosChanneling = false;
      target.sosCharge = 0;
      interrupted = true;
    }
    if (target.demzoHellfireCastTimer > 0) {
      target.demzoHellfireCastTimer = 0;
      target.ultCooldown = target.ultMaxCooldown;
      interrupted = true;
    }
    if (target.gkCastTimer > 0) {
      target.gkCastTimer = 0;
      target.ultCooldown = target.ultMaxCooldown;
      if (target.gkHandActive && !target.gkHandResolved) target.gkHandActive = false;
      interrupted = true;
    }
    if (interrupted) this.emit({ type: 'interrupt', team: target.team, x: target.x, z: target.z });
  }

  /** Flies a God's-Hand-punched fighter across the court; wall slam on arrival */
  private updateKnockback(fighter: FighterState, dt: number): void {
    fighter.knockbackTimer = Math.max(0, fighter.knockbackTimer - dt);
    const p = 1 - fighter.knockbackTimer / GODS_HAND_THROW_SEC;
    const eased = 1 - (1 - p) * (1 - p);
    fighter.x = fighter.knockbackFromX + (fighter.knockbackTargetX - fighter.knockbackFromX) * eased;
    fighter.vx = 0;
    if (fighter.knockbackTimer > 0) return;
    fighter.x = fighter.knockbackTargetX;
    if (this.state.status !== 'playing') return;
    const attacker = this.getOpponent(fighter);
    const wallX = fighter.x + Math.sign(fighter.x) * fighter.radius;
    this.emit({ type: 'wall_slam', team: fighter.team, x: wallX, z: fighter.z, damage: GODS_HAND_WALL_DAMAGE });
    this.dealDamage(attacker, fighter, GODS_HAND_WALL_DAMAGE, 'standard', fighter.x, fighter.z, false);
  }

  /**
   * Applies damage + hit flash + stats, emits 'hit' (optional) and resolves KO.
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
  ): number {
    // Ink: every hit on an inked fighter deals +1 per stack (whoever the attacker is)
    damage = inkAmplified(target, damage);
    // Boar's layer-isolated armor: apply damage ONLY to the active layer (ironHide -> rageArmor -> hp).
    // Overkill damage never bleeds into the next armor layer or HP on the same hit.
    if (target.hideState === 'up' && target.hideArmor > 0 && damage > 0) {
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
    if (target.boarRageShield > 0 && damage > 0) {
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
      if (target.skellyRequiem) {
        target.skellyRequiem = false;
        target.skellyHandsLockTimer = 0;
      }
      if (target.demzoGulpingSunray) this.endSunrayGulp(target, false);
      if (attacker.demzoGulpingSunray && target.sunrayTimer > 0) {
        target.sunrayTimer = 0;
        this.endSunrayGulp(attacker, false);
      }
      this.state.status = 'ko';
      this.state.winner = attacker.team;
      this.emitKo(attacker.team);
    }
    return dealt;
  }

  /**
   * Fastboy Homing Ball flight: straight -> surge + homing at the midline -> slow drift.
   * A raging Boar holds the midline itself: there the ball turns sideways instead and runs
   * along the line after him until it hits him or the side wall.
   */
  private steerHoming(proj: Projectile, dt: number): void {
    const dir = proj.vz < 0 ? -1 : 1;
    const target = this.state.fighters[proj.ownerTeam === 0 ? 1 : 0];
    // How far the target's line still is ahead of the ball (<= 0: already passed). A Boar
    // still charging in is chased on his baseline: the ball never bends to the charge
    const ahead = (this.skillTargetZ(target) - proj.z) * dir;
    // A raging Boar already holding the midline (not while charging in or heading home)
    const boarOnLine = target.boarRageTimer > 0 && !target.boarDashingMid && !target.boarDashingHome;
    if (proj.homingPhase === 'sideways') {
      // Chase him along the line while he holds it; afterwards run on to the wall
      if (boarOnLine && Math.abs(target.x - proj.x) > 0.05) {
        proj.vx = Math.sign(target.x - proj.x) * HOMING_SIDEWAYS_SPEED;
      }
      return;
    }
    if (proj.homingPhase === 'pre_midline') {
      // A raging Boar holds just short of the midline, on his side: the ball turns on his line
      const lineZ = boarOnLine ? this.skillTargetZ(target) : 0;
      const crossed = dir < 0 ? proj.z <= lineZ : proj.z >= lineZ;
      if (!crossed) return;
      if (boarOnLine) {
        proj.homingPhase = 'sideways';
        proj.z = lineZ;
        proj.vz = 0;
        const side = Math.abs(target.x - proj.x) > 0.05 ? Math.sign(target.x - proj.x) : proj.x >= 0 ? -1 : 1;
        proj.vx = side * HOMING_SIDEWAYS_SPEED;
        return;
      }
      proj.homingPhase = 'homing';
      proj.homingTimer = HOMING_WINDOW_SEC;
      proj.vz = dir * HOMING_SPEED;
    }
    if (proj.homingPhase === 'homing') {
      // Steer only while the target is still ahead: once the ball is past it, it flies
      // straight on (no curling back toward a target behind it)
      if (ahead > 0) {
        // Aim to arrive on the target's current x by the time the ball reaches its z
        const timeToReach = Math.max(0.08, ahead / Math.abs(proj.vz));
        const desiredVx = clamp(
          (target.x - proj.x) / timeToReach,
          -HOMING_MAX_STEER_SPEED,
          HOMING_MAX_STEER_SPEED,
        );
        const maxDelta = HOMING_STEER_ACCEL * dt;
        proj.vx += clamp(desiredVx - proj.vx, -maxDelta, maxDelta);
      }
      proj.homingTimer = (proj.homingTimer ?? 0) - dt;
      if (proj.homingTimer <= 0) {
        proj.homingPhase = 'post_homing';
        proj.homingTimer = 0;
        proj.vx = 0;
        proj.vz = dir * HOMING_SLOW_SPEED;
      }
    }
  }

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
      fighter.attackTimer = Math.max(0, fighter.attackTimer - dt * this.witchCooldownSpeedMult(fighter));
      return;
    }
    fighter.attackTimer -= dt * this.witchCooldownSpeedMult(fighter);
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
      fighter.x = clamp(fighter.x - fighter.vx * dt, PLAYER_MIN_X, PLAYER_MAX_X);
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
    const base = witch.team * WINION_MAX_PER_TEAM;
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
    const x0 = clamp(witch.x, PLAYER_MIN_X, PLAYER_MAX_X);
    const z0 = witch.z + fwd * WINION_FORWARD_OFFSET;
    const step = WINION_RADIUS * 2 + 0.06;
    for (const col of WINION_SPOT_COLUMNS) {
      const x = x0 + col * step;
      if (x < PLAYER_MIN_X - 1e-6 || x > PLAYER_MAX_X + 1e-6) continue;
      for (let row = 0; row < 6; row++) {
        const z = z0 + fwd * row * step;
        // Stay on her own half, clear of the net
        if (z * -fwd < 1.0) break;
        let taken = false;
        for (const w of this.state.winions) {
          if (!w.active || w.ownerTeam !== witch.team) continue;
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

  /** The Winion sacrifices its 1 HP */
  private killWinion(winion: Winion, expired = false): void {
    winion.hp = 0;
    winion.active = false;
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

  /**
   * Tough shots that survive a guard are knocked off its lane and sent on a sideways-skewed path,
   * always AWAY from the guard. `clearHalf` (a Bone Wall's half-width): the shot is moved right out
   * of the guard's footprint, so it leaves beside it instead of flying on through its bones.
   */
  private deflectSurvivingProjectile(
    proj: Projectile,
    guardX: number,
    distance: number,
    angleDeg: number,
    clearHalf = 0,
  ): void {
    const halfWidth = proj.halfWidth ?? proj.radius;
    const minX = -ARENA_HALF_WIDTH + halfWidth;
    const maxX = ARENA_HALF_WIDTH - halfWidth;
    const clearance = clearHalf > 0 ? clearHalf + halfWidth + 0.1 : 0;
    let side = Math.sign(proj.x - guardX);
    if (side === 0) side = maxX - proj.x >= proj.x - minX ? 1 : -1;
    const push = (dir: number) =>
      clamp(proj.x + dir * Math.max(distance, clearance - Math.abs(proj.x - guardX)), minX, maxX);
    let nextX = push(side);
    // Against a side wall with no room to clear the guard on this side: leave on its other side
    if (clearance > 0 && Math.abs(nextX - guardX) < clearance - 0.05) {
      const otherX = clamp(guardX - side * clearance, minX, maxX);
      if (Math.abs(otherX - guardX) > Math.abs(nextX - guardX)) {
        side = -side;
        nextX = otherX;
      }
    }
    if (Math.abs(nextX - proj.x) < 0.05) {
      side *= -1;
      nextX = push(side);
    }
    if (Math.abs(nextX - proj.x) >= 0.05) side = Math.sign(nextX - proj.x);
    proj.x = nextX;

    // Always AWAY from the guard: whatever sideways speed the shot carried (an aimed boulder or a
    // homing ball heading back toward the fighter behind the guard has it pointing inward), only its
    // outward share is kept and the skew is added on top, so the shot never bends back across the guard
    const speed = Math.hypot(proj.vx, proj.vz);
    const skew = (angleDeg * Math.PI) / 180;
    if (speed > 1e-6 && Math.abs(proj.vz) > 1e-6) {
      const maxAngle = (75 * Math.PI) / 180;
      const outward = Math.max(0, side * Math.atan2(proj.vx, Math.abs(proj.vz)));
      const angle = side * Math.min(maxAngle, outward + skew);
      proj.vx = Math.sin(angle) * speed;
      proj.vz = Math.sign(proj.vz) * Math.cos(angle) * speed;
    } else if (speed > 1e-6) {
      // Running sideways along a line (no forward speed): just keep going away from the guard
      proj.vx = side * Math.max(Math.abs(proj.vx), Math.sin(skew) * speed);
    }

    proj.homingPhase = undefined;
    proj.homingTimer = undefined;
    proj.rageMud = undefined;
    proj.spreadLane = undefined;
  }

  /** Winions' spit clocks accelerate only while their Witch stands inside her Ritual Circle. */
  private updateWinions(dt: number): void {
    if (this.state.status !== 'playing') return;
    for (const winion of this.state.winions) {
      if (!winion.active) continue;
      winion.age += dt;
      winion.spitTimer = Math.max(0, winion.spitTimer - dt);
      winion.attackTimer -= dt * this.witchCooldownSpeedMult(this.state.fighters[winion.ownerTeam]);
      if (winion.age >= WINION_LIFESPAN_SEC) {
        this.killWinion(winion, true);
        continue;
      }
      if (winion.attackTimer <= 0) this.spitEyeball(winion);
    }
  }

  /**
   * Winion eyeball:
   * - While Witch's Ritual is active, angle toward `resolveClosestEnemy(actor, entities)`.
   * - Outside Ritual, spit straight ahead along the facing vector (no auto-angling).
   */
  private spitEyeball(winion: Winion): void {
    const owner = this.state.fighters[winion.ownerTeam];
    const forward = owner.facingZ;
    const spawnX = winion.x;
    const spawnZ = winion.z + forward * (winion.radius + WINION_EYEBALL_RADIUS + 0.05);
    let dx = 0;
    let dz: number = forward;
    if (owner.witchRitualActive) {
      const target = this.resolveClosestEnemyFor(
        { x: spawnX, z: spawnZ, ownerTeam: winion.ownerTeam, facingZ: forward },
        true,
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
    this.state.projectiles.push(projectile);
    this.state.fighters[winion.ownerTeam].projectilesThrown += 1;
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
    const radius = ((PLAYER_MAX_X - PLAYER_MIN_X) * WITCH_RITUAL_CIRCLE_WIDTH_FRAC) / 2;
    witch.witchRitualActive = true;
    witch.witchRitualX = clamp(witch.x, PLAYER_MIN_X + radius, PLAYER_MAX_X - radius);
    witch.witchRitualZ = witch.z;
    witch.witchTickTimer = 0;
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

  /** Advance the circle's lifetime and pause-preserving blood-drain timer. */
  private updateWitchRitual(witch: FighterState, dt: number): void {
    if (!witch.witchRitualActive) return;
    const inside = witchRitualContains(witch.x, witch.z, witch.witchRitualX, witch.witchRitualZ);
    witch.witchRitualTime = Math.max(0, witch.witchRitualTime - dt);
    if (inside) {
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
      isUltActive(fighter, warrior)
    ) return;
    if (warrior.onUseUltimate(fighter, this)) {
      if (!warrior.ultimate.cooldownOnEnd) {
        fighter.ultCooldown = fighter.ultMaxCooldown;
      }
      this.noteSkillCast(fighter, 'e');
    }
  }

  private updateProjectiles(dt: number): void {
    const activeProjectiles: Projectile[] = [];

    for (const proj of this.state.projectiles) {
      if (this.state.status !== 'playing') {
        activeProjectiles.push(proj);
        continue;
      }
      proj.age += dt;
      if (proj.tickTimer !== undefined) proj.tickTimer = Math.max(0, proj.tickTimer - dt);
      if (proj.wallTickTimer !== undefined) proj.wallTickTimer = Math.max(0, proj.wallTickTimer - dt);

      if (proj.isSkeletonBall) {
        proj.x = clamp(proj.x + proj.vx * dt, PLAYER_MIN_X, PLAYER_MAX_X);
        proj.z += proj.vz * dt;
        const targetZ = proj.lobTargetZ ?? 0;
        const landed = proj.vz < 0 ? proj.z <= targetZ : proj.z >= targetZ;
        if (landed) {
          this.emit({ type: 'skelly_ball_land', team: proj.ownerTeam, x: proj.x, z: targetZ });
          this.skeletonBallLandsOn(proj, targetZ);
          this.spawnSkeleton(proj.ownerTeam, proj.x, targetZ, 'q', false, proj.id);
        } else {
          activeProjectiles.push(proj);
        }
        continue;
      }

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
            this.damageBoneWall(wall, GK_SWORD_TICK_DAMAGE, false);
          }
        }
        // If damageBoneWall broke the wall, releaseSwordsStuckToWall already restored flight or marked despawn.
        if (proj.stuckWallId === undefined && (proj.groundTimer ?? GK_SWORD_GROUND_SEC) <= 1e-6) {
          continue;
        }
        activeProjectiles.push(proj);
        continue;
      } else {
        // Shrunk past the burn threshold by a Solar Wind: burned up, gone
        if (this.applySolarWind(proj, dt)) continue;
        if (proj.homingPhase) this.steerHoming(proj, dt);
        proj.x += proj.vx * dt;
        if (proj.homingPhase) {
          proj.x = clamp(proj.x, -ARENA_HALF_WIDTH + proj.radius, ARENA_HALF_WIDTH - proj.radius);
          // A Homing Ball running sideways along the midline is gone when it hits the side wall
          if (proj.homingPhase === 'sideways' && Math.abs(proj.x) >= ARENA_HALF_WIDTH - proj.radius - 1e-6) {
            this.emit({ type: 'wall_bounce', team: proj.ownerTeam, x: proj.x, z: proj.z });
            continue;
          }
        }
        proj.z += proj.vz * dt;
        if (proj.spreadLane !== undefined) this.updateHellfireSpread(proj);
        // Flicked / Aegis-parried balls ricochet off the side walls
        if (proj.flickBounces) {
          const limit = ARENA_HALF_WIDTH - (proj.halfWidth ?? proj.radius);
          if (Math.abs(proj.x) > limit && Math.sign(proj.x) === Math.sign(proj.vx)) {
            proj.x = Math.sign(proj.x) * limit;
            proj.vx = -proj.vx;
            proj.flickBounces -= 1;
            this.emit({ type: 'wall_bounce', team: proj.ownerTeam, x: proj.x, z: proj.z });
          }
        }
        // Smoothly settle mid-air throws toward standard court flight height
        proj.y += (PROJECTILE_SPAWN_Y - proj.y) * Math.min(1, dt * 7);

        // Sacred Sword plants itself just past the far baseline if a plant & duration remain
        if (
          proj.isSword &&
          (proj.remainingPlants ?? 1) > 0 &&
          (proj.groundTimer ?? GK_SWORD_GROUND_SEC) > 1e-6 &&
          Math.abs(proj.z) >= GK_SWORD_STICK_Z &&
          Math.sign(proj.z) === Math.sign(proj.vz)
        ) {
          proj.z = Math.sign(proj.z) * GK_SWORD_STICK_Z;
          proj.vx = 0;
          proj.vz = 0;
          proj.isStuckSword = true;
          proj.remainingPlants = Math.max(0, (proj.remainingPlants ?? 1) - 1);
          proj.groundTimer = proj.groundTimer ?? GK_SWORD_GROUND_SEC;
          // Planted: only the tick DPS hazard is left (the flight hit is spent)
          proj.damage = GK_SWORD_TICK_DAMAGE;
          this.emit({ type: 'sword_stuck', team: proj.ownerTeam, x: proj.x, z: proj.z });
        }
      }

      if (Math.abs(proj.z) > ARENA_HALF_LENGTH + 0.85 || Math.abs(proj.x) > ARENA_HALF_WIDTH + 1.2) {
        continue;
      }

      const targetTeam: Team = proj.ownerTeam === 0 ? 1 : 0;
      const target = this.state.fighters[targetTeam];
      const abilityId = getAbilityId(proj);
      const isHellfire = abilityId === 'hellfire';
      const isSword = abilityId === 'gk_sword';

      if (proj.isStealthEyeball) this.updateEyeballStealth(proj, target, dt);

      // Bone Wall collision (20 HP barrier with DPS exemptions for Hellfire & GK Sword)
      let blockingWall: BoneWall | null = null;
      let wallStopsProjectile = false;
      if (!proj.isStuckSword && proj.stuckWallId === undefined) {
        for (const bw of this.state.boneWalls) {
          if (!bw.active || bw.ownerTeam !== targetTeam || proj.boneWallPassedId === bw.id) continue;
          const projHalfW = proj.halfWidth ?? proj.radius;
          if (this.boneWallHitsPoint(bw, proj.x, proj.z, projHalfW, proj.radius)) {
            blockingWall = bw;
            if (isHellfire) {
              wallStopsProjectile = false;
            } else if (isSword) {
              wallStopsProjectile = proj.damage < bw.hp;
            } else {
              const hitDamage = proj.isInk ? INK_BASE_DAMAGE : proj.damage;
              wallStopsProjectile = hitDamage <= bw.hp;
            }
            break;
          }
        }
      }

      // Enemy Skeletons die in 1 hit to any enemy projectile / hazard WITHOUT blocking or stopping it
      // (a skeleton standing behind a Bone Wall that stops this projectile on this tick is shielded).
      // GK Sword passing through alive skeletons sends them straight to heaven.
      const travelDirZ = Math.sign(proj.vz);
      for (const skel of this.state.skeletons) {
        if (!skel.active || skel.ownerTeam !== targetTeam) continue;
        if (blockingWall && wallStopsProjectile && travelDirZ !== 0 && (skel.z - blockingWall.z) * travelDirZ > 0.05) {
          continue;
        }
        if (this.projectileTouches(proj, skel.x, skel.z, skel.radius)) {
          if (isSword) this.ascendSkeleton(skel);
          else this.killSkeleton(skel);
        }
      }

      if (blockingWall) {
        const hitZ = blockingWall.z - Math.sign(proj.vz || 1) * blockingWall.halfDepth;
        if (isHellfire) {
          // DPS exemption: Hellfire is not absorbed; no damage reduction, shrinks each tick,
          // and flames out after the 3rd tick (matching Hellfire vs. Winion logic).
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
              this.damageBoneWall(blockingWall, proj.damage, false);
              if (blockingWall.active) {
                blockingWall.hellfireBurnTimer = Math.max(blockingWall.hellfireBurnTimer, HELLFIRE_TICK_SEC + 0.15);
              }
              // Centralized immunity hooks: Hellfire is damage-reduction immune, NOT size-reduction immune.
              applyProjectileDamageReduction(proj, 0.5);
              if (this.hitGuard.tryAcquire(this.state.tick, proj.id, blockingWall.id, 'shrink')) {
                applyProjectileSizeReduction(proj, HELLFIRE_GUARD_SHRINK_MULT);
              }
              proj.winionsDestroyed = (proj.winionsDestroyed ?? 0) + 1;
              proj.wallTickTimer = HELLFIRE_TICK_SEC;
              if (proj.winionsDestroyed >= HELLFIRE_GUARD_ABSORB) continue;
            }
          }
        } else if (isSword) {
          // DPS exemption: GK Sword with impact damage < wall.hp sticks to the Bone Wall,
          // pauses remaining planted/active duration, and applies unreduced DPS until detached.
          if (this.hitGuard.tryAcquire(this.state.tick, proj.id, blockingWall.id, 'wall_hit')) {
            const wallHpBefore = blockingWall.hp;
            const impactDamage = proj.damage;
            this.state.impacts.push({
              id: this.state.nextEntityId++,
              x: clamp(proj.x, blockingWall.x - blockingWall.halfWidth, blockingWall.x + blockingWall.halfWidth),
              y: PROJECTILE_SPAWN_Y,
              z: hitZ,
              team: proj.ownerTeam,
              timer: IMPACT_EFFECT_DURATION_SEC,
              maxTimer: IMPACT_EFFECT_DURATION_SEC,
            });
            // Centralized immunity hooks: GK Sword is immune to both damage and size reduction.
            applyProjectileDamageReduction(proj, 0.5);
            applyProjectileSizeReduction(proj, ULT_WINION_SHRINK_MULT);
            this.damageBoneWall(blockingWall, impactDamage);
            if (impactDamage < wallHpBefore && blockingWall.active) {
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
            // Impact >= wall.hp (including exact depletion): DPS-exempt ability continues unreduced
            proj.boneWallPassedId = blockingWall.id;
          }
        } else {
          // Standard / non-exempt projectile vs wall.hp:
          // - damage < wall.hp: absorb, wall.hp -= damage, stop projectile
          // - damage === wall.hp: break wall (clearing pool) and consume projectile
          // - damage > wall.hp: break wall, wall.hp = 0, continue at unreduced damage and size
          if (this.hitGuard.tryAcquire(this.state.tick, proj.id, blockingWall.id, 'wall_hit')) {
            const wallHpBefore = blockingWall.hp;
            const hitDamage = proj.isInk ? INK_BASE_DAMAGE : proj.damage;
            this.state.impacts.push({
              id: this.state.nextEntityId++,
              x: clamp(proj.x, blockingWall.x - blockingWall.halfWidth, blockingWall.x + blockingWall.halfWidth),
              y: PROJECTILE_SPAWN_Y,
              z: hitZ,
              team: proj.ownerTeam,
              timer: IMPACT_EFFECT_DURATION_SEC,
              maxTimer: IMPACT_EFFECT_DURATION_SEC,
            });
            this.damageBoneWall(blockingWall, hitDamage);
            if (hitDamage <= wallHpBefore) continue;
            proj.boneWallPassedId = blockingWall.id;
          }
        }
      }

      // An enemy Winion bodyguards its Witch: it absorbs the first BASIC attack that touches
      // it and dies (balls, Hex Bolts...). Ultimate-class shots (Hellfire, a raging Boar's
      // boulder) and Winion-tough ones (the Sacred Sword, the Homing Ball) kill each Winion they
      // touch; mitigation hooks enforce centralized damage/size reduction immunities.
      let absorbed = false;
      for (const guard of this.state.winions) {
        if (!guard.active || guard.ownerTeam !== targetTeam) continue;
        if (!this.projectileTouches(proj, guard.x, guard.z, guard.radius)) continue;
        if (!this.hitGuard.tryAcquire(this.state.tick, proj.id, guard.id, 'winion_hit')) continue;
        this.killWinion(guard);
        if (!proj.isUltimate && !proj.winionTough) {
          absorbed = true;
          break;
        }
        const killed = (proj.winionsDestroyed ?? 0) + 1;
        proj.winionsDestroyed = killed;
        const guardAbsorb = isHellfire ? HELLFIRE_GUARD_ABSORB : ULT_WINION_ABSORB;
        if (killed >= guardAbsorb) {
          absorbed = true;
          break;
        }
        // Centralized immunity-checked mitigation (hellfire & gk_sword exempt from dmg reduction; gk_sword exempt from size reduction)
        if (this.hitGuard.tryAcquire(this.state.tick, proj.id, guard.id, 'damage')) {
          applyProjectileDamageReduction(proj, 0.5);
        }
        const shrinkMult = isHellfire ? HELLFIRE_GUARD_SHRINK_MULT : ULT_WINION_SHRINK_MULT;
        if (this.hitGuard.tryAcquire(this.state.tick, proj.id, guard.id, 'shrink')) {
          applyProjectileSizeReduction(proj, shrinkMult);
        }
        this.deflectSurvivingProjectile(
          proj,
          guard.x,
          WINION_SURVIVING_HIT_DEFLECT_DISTANCE,
          WINION_SURVIVING_HIT_DEFLECT_DEG,
        );
      }
      if (absorbed) continue;
      const dx = proj.x - target.x;
      const dz = proj.z - target.z;
      const hitRadius = proj.radius + target.radius;
      // Hellfire walls use a wide box; everything else is a circle
      const overlaps =
        proj.halfWidth !== undefined
          ? Math.abs(dx) <= proj.halfWidth + target.radius && Math.abs(dz) <= hitRadius
          : dx * dx + dz * dz <= hitRadius * hitRadius;
      if (!overlaps) {
        activeProjectiles.push(proj);
        continue;
      }

      // Invulnerable / airborne fighters (e.g., Cat Leap) let balls fly straight underneath!
      if (this.isInvulnerable(target)) {
        if (!proj.dodgedBy) {
          proj.dodgedBy = true;
          target.dodgesCount += 1;
          this.healCatLeapDodge(target, `projectile:${proj.id}`);
          this.emit({
            type: 'dodge',
            team: target.team,
            warriorId: target.warriorId,
            x: target.x,
            z: target.z,
          });
        }
        activeProjectiles.push(proj);
        continue;
      }

      const attacker = this.state.fighters[proj.ownerTeam];
      const persistent = proj.pierce === true || proj.burnShared === true;

      // Hellfire wears down Aegis like another guard: it is not returned, shrinks per hit
      // (exempt from damage reduction via centralized immunity hook), and skews aside.
      if (target.gkShieldUp && isHellfire && !proj.isStuckSword) {
        if (!this.hitGuard.tryAcquire(this.state.tick, proj.id, target.team, 'aegis_hit')) {
          activeProjectiles.push(proj);
          continue;
        }
        this.startAegisParry(target);
        this.emit({ type: 'shield_deflect', team: target.team, x: proj.x, z: proj.z });
        // (Visual) the shield shoves the column back up the court; a surviving one swings it aside below
        const shoveZ = target.team === 0 ? -1 : 1;
        this.swingAegis(target, -proj.vx, shoveZ * Math.max(0.1, Math.abs(proj.vz)));
        const guardHits = (proj.winionsDestroyed ?? 0) + 1;
        if (guardHits >= HELLFIRE_GUARD_ABSORB) continue;
        proj.winionsDestroyed = guardHits;
        applyProjectileDamageReduction(proj, 0.5);
        if (this.hitGuard.tryAcquire(this.state.tick, proj.id, target.team, 'shrink')) {
          applyProjectileSizeReduction(proj, HELLFIRE_GUARD_SHRINK_MULT);
        }
        this.deflectSurvivingProjectile(
          proj,
          target.x,
          BONE_WALL_SURVIVING_HIT_DEFLECT_DISTANCE,
          BONE_WALL_SURVIVING_HIT_DEFLECT_DEG,
          target.radius,
        );
        // (Visual) it carries on past him, knocked to one side: the shield swings out that side
        this.swingAegis(target, proj.vx, shoveZ * Math.abs(proj.vz));
        activeProjectiles.push(proj);
        continue;
      }

      // Flicking Hellfire burns Hentopius; its returned column does not damage Demzo on impact.
      if (proj.flickedHellfire) {
        continue;
      }

      // Armed Flick: bat the first flying projectile (Hellfire included) at the opponent
      if (target.tentacleFlickArmed && !proj.isStuckSword) {
        this.flickProjectile(proj, target);
        this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
        this.emit({ type: 'tentacle_deflect', team: target.team, x: proj.x, z: proj.z, kind: 'projectile' });
        activeProjectiles.push(proj);
        continue;
      }

      // Divine Aegis: parry the ball (Hellfire included) diagonally across the court; the
      // first hit starts a 2s window in which every ball is parried. Planted swords excepted.
      if (target.gkShieldUp && !proj.unblockableByShield && !proj.isStuckSword) {
        this.aegisParryProjectile(proj, target);
        this.swingAegis(target, proj.vx, proj.vz);
        this.startAegisParry(target);
        this.emit({ type: 'shield_deflect', team: target.team, x: proj.x, z: proj.z });
        activeProjectiles.push(proj);
        continue;
      }

      // Persistent damage (Hellfire burn / Sacred Sword) only lands on its tick
      if (persistent) {
        const ready = proj.burnShared ? target.hellfireTickTimer <= 0 : (proj.tickTimer ?? 0) <= 0;
        activeProjectiles.push(proj);
        if (!ready) continue;
        if (!this.hitGuard.tryAcquire(this.state.tick, proj.id, target.team, 'damage')) continue;
        if (proj.burnShared) target.hellfireTickTimer = HELLFIRE_TICK_SEC;
        else proj.tickTimer = GK_SWORD_TICK_SEC;
      } else if (!this.hitGuard.tryAcquire(this.state.tick, proj.id, target.team, 'damage')) {
        continue;
      }

      // Ink glob: 1 dmg (+1 per Ink stack already on the target, like every hit)
      const damage = proj.isInk ? INK_BASE_DAMAGE : proj.damage;

      const impact: ImpactEffectState = {
        id: this.state.nextEntityId++,
        x: (proj.x + target.x) * 0.5,
        y: PROJECTILE_SPAWN_Y,
        z: (proj.z + target.z) * 0.5,
        team: proj.ownerTeam,
        timer: IMPACT_EFFECT_DURATION_SEC,
        maxTimer: IMPACT_EFFECT_DURATION_SEC,
      };
      this.state.impacts.push(impact);

      this.dealDamage(attacker, target, damage, proj.damageType, impact.x, impact.z, true);
      if (proj.isStealthEyeball && attacker.warriorId === 'witch') {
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
      // Sacred Sword: only its first hit deals the full GK_SWORD_HIT_DAMAGE; then it ticks for 5
      if (proj.isSword) proj.damage = GK_SWORD_TICK_DAMAGE;

    }

    this.state.projectiles = activeProjectiles;
  }

  private decayImpactEffects(dt: number): void {
    if (this.state.impacts.length === 0) return;
    const remaining: ImpactEffectState[] = [];
    for (const imp of this.state.impacts) {
      imp.timer -= dt;
      if (imp.timer > 0) {
        remaining.push(imp);
      }
    }
    this.state.impacts = remaining;
  }

  /**
   * Skelly Belly Q: lobs a bone-cluster Skeleton Ball along his throw lane, high over everything,
   * past the center line to SKELLY_BALL_LAND_Z in the enemy half (the line a raging Boar holds).
   * Where it lands it breaks open and spawns 1 Skeleton.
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
    proj.lobStartZ = proj.z;
    proj.lobTargetZ = fighter.facingZ * SKELLY_BALL_LAND_Z;
    return proj;
  }

  /**
   * A Skeleton Ball coming down on the enemy deals its damage (in practice a raging Boar holding the
   * line it lands on: everyone else stands at their baseline). The Skeleton is summoned either way.
   * An immune fighter (a Boar still dashing in) lets it land beside him, like any dodged ball.
   */
  private skeletonBallLandsOn(proj: Projectile, landZ: number): void {
    if (this.state.status !== 'playing') return;
    const target = this.state.fighters[proj.ownerTeam === 0 ? 1 : 0];
    const dx = proj.x - target.x;
    const dz = landZ - target.z;
    const reach = proj.radius + target.radius;
    if (dx * dx + dz * dz > reach * reach) return;
    if (this.isInvulnerable(target)) {
      target.dodgesCount += 1;
      this.emit({ type: 'dodge', team: target.team, warriorId: target.warriorId, x: target.x, z: target.z });
      return;
    }
    const impact: ImpactEffectState = {
      id: this.state.nextEntityId++,
      x: (proj.x + target.x) * 0.5,
      y: PROJECTILE_SPAWN_Y,
      z: (landZ + target.z) * 0.5,
      team: proj.ownerTeam,
      timer: IMPACT_EFFECT_DURATION_SEC,
      maxTimer: IMPACT_EFFECT_DURATION_SEC,
    };
    this.state.impacts.push(impact);
    this.dealDamage(this.state.fighters[proj.ownerTeam], target, proj.damage, proj.damageType, impact.x, impact.z, true);
    this.applyProjectileEffects(proj, target);
  }

  /**
   * Skelly Belly W: raises a 20 HP Bone Wall in front of him lasting up to BONE_WALL_DURATION_SEC,
   * spawning BONE_WALL_SPAWN_SKELETONS (2) Skeletons when destroyed or expired (single trigger).
   */
  public summonBoneWall(fighter: FighterState): boolean {
    const base = fighter.team * BONE_WALL_MAX_PER_TEAM;
    let wall: BoneWall | null = null;
    for (let k = 0; k < BONE_WALL_MAX_PER_TEAM; k++) {
      const candidate = this.state.boneWalls[base + k];
      if (!candidate.active) {
        wall = candidate;
        break;
      }
    }
    if (!wall) return false;
    const x = clamp(fighter.x, PLAYER_MIN_X, PLAYER_MAX_X);
    const z = clamp(
      fighter.z + fighter.facingZ * BONE_WALL_FORWARD_OFFSET,
      -ARENA_HALF_LENGTH + 0.6,
      ARENA_HALF_LENGTH - 0.6,
    );
    wall.id = this.state.nextEntityId++;
    wall.active = true;
    wall.ownerTeam = fighter.team;
    wall.x = x;
    wall.z = z;
    wall.halfWidth = BONE_WALL_HALF_WIDTH;
    wall.halfDepth = BONE_WALL_HALF_DEPTH;
    wall.hp = BONE_WALL_MAX_HP;
    wall.maxHp = BONE_WALL_MAX_HP;
    wall.wallBroken = false;
    wall.age = 0;
    wall.maxDuration = BONE_WALL_DURATION_SEC;
    wall.hitFlashTimer = 0;
    wall.hellfireBurnTimer = 0;
    wall.hellfireBurnTickTimer = 0;
    fighter.throwAnimTimer = THROW_ANIM_DURATION_SEC;
    this.emit({ type: 'bone_wall_up', team: fighter.team, x, z });
    return true;
  }

  private damageBoneWall(wall: BoneWall, damage: number, hitstop = true): void {
    if (!wall.active || wall.wallBroken || damage <= 0) return;
    wall.hp = Math.max(0, wall.hp - damage);
    wall.hitFlashTimer = 0.22;
    if (hitstop || wall.hp <= 1e-6) {
      this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC * 0.65);
    }
    if (wall.hp <= 1e-6) {
      this.destroyBoneWall(wall, false);
    } else {
      this.emit({
        type: 'bone_wall_hit',
        team: wall.ownerTeam,
        x: wall.x,
        z: wall.z,
        hpLeft: wall.hp,
        damage,
      });
    }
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
    wall.hp = 0;
    const { ownerTeam, x, z, id } = wall;
    wall.active = false;
    wall.hellfireBurnTimer = 0;
    wall.hellfireBurnTickTimer = 0;
    // Clear any Sunray truncation pointing at this wall
    for (const f of this.state.fighters) {
      if (f.sunrayWallId === id) {
        f.sunrayWallId = 0;
        f.sunrayWallDistance = 0;
      }
    }
    this.releaseSwordsStuckToWall(id);
    this.emit({ type: 'bone_wall_break', team: ownerTeam, x, z, expired });
    // Spawn 2 Skeletons across the broken wall footprint
    const spread = 0.85;
    for (let i = 0; i < BONE_WALL_SPAWN_SKELETONS; i++) {
      const offset = BONE_WALL_SPAWN_SKELETONS === 2 ? (i === 0 ? -spread : spread) : 0;
      this.spawnSkeleton(ownerTeam, x + offset, z, 'w', false, 0);
    }
  }

  private updateBoneWalls(dt: number): void {
    if (this.state.status !== 'playing') return;
    for (const wall of this.state.boneWalls) {
      if (!wall.active) continue;
      wall.hitFlashTimer = Math.max(0, wall.hitFlashTimer - dt);
      wall.hellfireBurnTimer = Math.max(0, wall.hellfireBurnTimer - dt);
      wall.age += dt;
      if (wall.age >= wall.maxDuration) {
        this.destroyBoneWall(wall, true);
      }
    }
  }

  /**
   * Drops a Skull Marker for Requiem in the `transitioning` state (0.5s burying transition that
   * blocks revive and blocks Hellfire burn start). At most SKULL_MAX_PER_TEAM lie on the field per
   * team: one more and the skull deepest in Skelly Belly's own half flies to heaven to make room.
   */
  private spawnSkullMarker(team: Team, x: number, z: number, dirX = 0, dirZ: number = team === 0 ? -1 : 1): void {
    const base = team * SKULL_MAX_PER_TEAM;
    const sx = clamp(x, -ARENA_HALF_WIDTH + 0.35, ARENA_HALF_WIDTH - 0.35);
    const sz = clamp(z, -ARENA_HALF_LENGTH + 0.4, ARENA_HALF_LENGTH - 0.4);
    let slot: SkullMarker | null = null;
    for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) {
      const sk = this.state.skulls[base + k];
      if (!sk.active) {
        slot = sk;
        break;
      }
    }
    if (!slot) {
      // Depth into his own half: bigger = nearer his baseline
      const homeSign = Math.sign(team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z);
      let deepest: SkullMarker | null = null;
      let deepestDepth = sz * homeSign;
      for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) {
        const sk = this.state.skulls[base + k];
        const depth = sk.z * homeSign;
        if (depth > deepestDepth) {
          deepestDepth = depth;
          deepest = sk;
        }
      }
      if (!deepest) {
        this.emit({ type: 'heaven_ascension', team, x: sx, z: sz });
        return;
      }
      deepest.active = false;
      deepest.state = 'skull';
      deepest.transitionTimer = 0;
      deepest.burnTimer = 0;
      this.emit({ type: 'heaven_ascension', team, x: deepest.x, z: deepest.z });
      slot = deepest;
    }
    slot.id = this.state.nextEntityId++;
    slot.active = true;
    slot.ownerTeam = team;
    slot.x = sx;
    slot.z = sz;
    slot.age = 0;
    slot.state = 'transitioning';
    slot.transitionTimer = SKULL_TRANSITION_SEC;
    slot.burnTimer = 0;
    slot.dirX = dirX;
    slot.dirZ = dirZ;
  }

  /**
   * Advances Skull lifecycle:
   *  - transitioning (0.5s): blocks revive and Hellfire ignition
   *  - skull: eligible for revive or Hellfire ignition
   *  - burning (1.0s continuous Hellfire exposure): transitions to terminal 'cremated'
   *  - cremated: terminal state (active = false, emits 'skull_cremated')
   */
  private updateSkulls(dt: number): void {
    if (this.state.status !== 'playing') return;
    for (const sk of this.state.skulls) {
      if (!sk.active || sk.state === 'cremated') continue;
      sk.age += dt;
      let burnDt = dt;

      if (sk.state === 'transitioning') {
        const prevTransition = sk.transitionTimer;
        sk.transitionTimer = Math.max(0, sk.transitionTimer - dt);
        if (sk.transitionTimer > 1e-6) continue;
        sk.transitionTimer = 0;
        sk.state = 'skull';
        burnDt = Math.max(0, dt - prevTransition);
        if (burnDt <= 1e-6) continue;
      }

      // Check continuous exposure to any enemy Hellfire column (single-tick guarded per skull)
      let exposedToHellfire = false;
      for (const proj of this.state.projectiles) {
        if (proj.ownerTeam === sk.ownerTeam || proj.flickedHellfire) continue;
        if (getAbilityId(proj) !== 'hellfire') continue;
        if (this.projectileTouches(proj, sk.x, sk.z, SKULL_RADIUS)) {
          exposedToHellfire = true;
          break;
        }
      }

      if (exposedToHellfire) {
        if (!this.hitGuard.tryAcquire(this.state.tick, 0, sk.id, 'hellfire_skull_burn')) continue;
        sk.state = 'burning';
        sk.burnTimer += burnDt;
        if (sk.burnTimer >= SKULL_BURN_SEC - 1e-6) {
          sk.burnTimer = SKULL_BURN_SEC;
          sk.state = 'cremated';
          sk.active = false;
          this.emit({ type: 'skull_cremated', team: sk.ownerTeam, x: sk.x, z: sk.z });
        }
      } else if (sk.state === 'burning') {
        sk.state = 'skull';
        sk.burnTimer = 0;
      }
    }
  }

  private spawnSkeleton(
    team: Team,
    x: number,
    z: number,
    sourceSlot: SkeletonSourceSlot,
    revived: boolean,
    sourceProjId: number,
  ): Skeleton {
    const base = team * SKELETON_MAX_PER_TEAM;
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

    const owner = this.state.fighters[team];
    const opponent = this.getOpponent(owner);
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
    skel.x = clamp(x, -ARENA_HALF_WIDTH + SKELETON_RADIUS, ARENA_HALF_WIDTH - SKELETON_RADIUS);
    skel.z = clamp(z, -ARENA_HALF_LENGTH + 0.35, ARENA_HALF_LENGTH - 0.35);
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
    skel.frontSlot = null;
    skel.queueLane = null;
    skel.sizeMult = 1;
    skel.windShrinkTimer = 0;
    return skel;
  }

  /**
   * Slain (an enemy attack, or crumbling after its last sword hit). A first death drops a persistent
   * Skull Marker at the spot for Requiem; a skeleton Requiem already raised is taken to heaven instead.
   */
  private killSkeleton(skel: Skeleton): void {
    if (!skel.active) return;
    if (skel.revived) {
      this.ascendSkeleton(skel);
      return;
    }
    const { ownerTeam, x, z, dirX, dirZ } = skel;
    skel.hp = 0;
    skel.active = false;
    skel.latched = false;
    skel.frontSlot = null;
    skel.queueLane = null;
    this.spawnSkullMarker(ownerTeam, x, z, dirX, dirZ);
    this.emit({ type: 'skeleton_death', team: ownerTeam, x, z });
  }

  /** Taken to Heaven (a Q / W skeleton past the far end unlatched, after 2 max hits, GK Sword, Flick, Aegis, or a raised one dying): NO Skull Marker left */
  private ascendSkeleton(skel: Skeleton): void {
    if (!skel.active) return;
    const { ownerTeam, x, z } = skel;
    skel.hp = 0;
    skel.active = false;
    skel.latched = false;
    skel.frontSlot = null;
    skel.queueLane = null;
    this.emit({ type: 'heaven_ascension', team: ownerTeam, x, z });
  }

  /** Sunray burns through enemy skeletons in 1 hit without deflecting or stopping the beam */
  private killSkeletonsInSunray(sun: FighterState, foe: FighterState): void {
    if (foe.demzoGulpingSunray) return;
    const beam = fighterSunrayBeam(sun, foe);
    for (const skel of this.state.skeletons) {
      if (!skel.active || skel.ownerTeam !== foe.team) continue;
      if (sunrayHitsBody(beam, skel.x, skel.z, skel.radius)) {
        this.killSkeleton(skel);
      }
    }
  }

  /** Dedicated melee hit point so skill-sim attributes Q / W / E skeleton sword damage cleanly */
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
    this.dealDamage(owner, target, SKELETON_DAMAGE, 'standard', impact.x, impact.z, true);
    // After 2 max hits, send the Skeleton straight to heaven (no skull marker)
    skel.hitCount += 1;
    if (skel.hitCount >= SKELETON_MAX_HITS) this.ascendSkeleton(skel);
  }

  /** Point-vs-C-shaped Bone Wall collision, using five curved femur segments. */
  private boneWallHitsPoint(
    wall: BoneWall,
    x: number,
    z: number,
    radiusX: number,
    radiusZ: number = radiusX,
  ): boolean {
    const owner = this.state.fighters[wall.ownerTeam];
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
   * An enemy guard in front of the skeleton's target stops it like a basic attack (it dies; it is
   * never sent back): an enemy Bone Wall it walks into (the wall takes a hit), or an enemy Mr.
   * Eyeball it touches (both die). Returns true when it died.
   */
  private stopSkeletonInGuard(skel: Skeleton, target: FighterState): boolean {
    for (const bw of this.state.boneWalls) {
      if (!bw.active || bw.ownerTeam !== target.team) continue;
      if (this.boneWallHitsPoint(bw, skel.x, skel.z, skel.radius)) {
        this.killSkeleton(skel);
        this.damageBoneWall(bw, SKELETON_DAMAGE);
        return true;
      }
    }
    for (const guard of this.state.winions) {
      if (!guard.active || guard.ownerTeam !== target.team) continue;
      if (Math.hypot(skel.x - guard.x, skel.z - guard.z) <= guard.radius + skel.radius) {
        this.killSkeleton(skel);
        this.killWinion(guard);
        return true;
      }
    }
    return false;
  }

  /**
   * An enemy Solar Wind crawls a skeleton inside its field to SOLAR_WIND_SPEED_MULT of its speed
   * (no damage). Armed, it is set off by a skeleton walking in, as by a ball. Returns the multiplier.
   */
  private skeletonWindMult(skel: Skeleton, target: FighterState, dt: number): number {
    if (!target.sunWindArmed || target.hp <= 0) return 1;
    const dx = skel.x - target.x;
    const dz = skel.z - target.z;
    if (dx * dx + dz * dz > SOLAR_WIND_RADIUS * SOLAR_WIND_RADIUS) return 1;
    if (target.sunWindTimer <= 0) {
      target.sunWindTimer = SOLAR_WIND_DURATION_SEC;
      this.emit({ type: 'solar_wind', team: target.team, x: target.x, z: target.z });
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
        this.killSkeleton(skel);
        break;
      }
    }
    return SOLAR_WIND_SPEED_MULT;
  }

  /**
   * A skeleton reaching its target (or latched on it) while an armed Flick or a raised Divine
   * Aegis is up is batted / parried away and sent to heaven, never back to its owner.
   * The Flick is spent; the Aegis counts it as a parried hit. Returns true when it died.
   */
  private parrySkeleton(skel: Skeleton, target: FighterState): boolean {
    if (target.tentacleFlickArmed) {
      target.tentacleFlickDir = skel.x >= target.x ? 1 : -1;
      target.tentacleFlickTimer = FLICK_ANIM_SEC;
      this.spendFlick(target);
      this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
      this.emit({ type: 'tentacle_deflect', team: target.team, x: skel.x, z: skel.z, kind: 'projectile' });
      this.ascendSkeleton(skel);
      return true;
    }
    if (target.gkShieldUp) {
      this.startAegisParry(target, true, false);
      // (Visual) the shield bats the skeleton away
      this.swingAegis(target, skel.x - target.x, skel.z - target.z);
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
    const laneCounts: Record<'center' | 'left' | 'right', number> = { center: 0, left: 0, right: 0 };
    let frontCount = 0;
    for (const other of this.state.skeletons) {
      if (
        other.active &&
        other.ownerTeam === skel.ownerTeam &&
        other.latched &&
        (other.frontSlot === 'center' || other.frontSlot === 'left' || other.frontSlot === 'right')
      ) {
        frontCount++;
        laneCounts[other.frontSlot]++;
      }
    }
    if (frontCount >= SKELETON_MAX_FRONT_SLOTS) {
      skel.frontSlot = 'queue';
      const lanes: ('center' | 'left' | 'right')[] = ['center', 'left', 'right'];
      lanes.sort((a, b) => laneCounts[a] - laneCounts[b] || (a === 'center' ? -1 : b === 'center' ? 1 : 0));
      skel.queueLane = lanes[0];
      skel.latched = false;
      return;
    }
    if (laneCounts.center === 0) skel.frontSlot = 'center';
    else if (laneCounts.left === 0) skel.frontSlot = 'left';
    else if (laneCounts.right === 0) skel.frontSlot = 'right';
    else {
      const available: ('center' | 'left' | 'right')[] = ['left', 'right', 'center'];
      skel.frontSlot = available.sort((a, b) => laneCounts[a] - laneCounts[b])[0];
    }
    skel.queueLane = null;
    skel.latched = true;
    skel.swingTimer = Math.max(skel.swingTimer, SKELETON_FIRST_SWING_SEC);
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
    skel.x = clamp(skel.x + nx * move, -ARENA_HALF_WIDTH + skel.radius, ARENA_HALF_WIDTH - skel.radius);
    if (anyWay) {
      skel.z = clamp(skel.z + nz * move, -ARENA_HALF_LENGTH + 0.35, ARENA_HALF_LENGTH - 0.35);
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

  /** Fill vacant frontal slots from the nearest queued skeletons, without exceeding three latches. */
  private promoteWaitingSkeletons(target: FighterState): void {
    if (this.isInvulnerable(target) || target.hp <= 0) return;
    const occupied: Record<'center' | 'left' | 'right', Skeleton | null> = {
      center: null,
      left: null,
      right: null,
    };
    for (const skel of this.state.skeletons) {
      if (
        skel.active &&
        skel.ownerTeam !== target.team &&
        skel.latched &&
        skel.frontSlot &&
        skel.frontSlot !== 'queue'
      ) {
        occupied[skel.frontSlot] = skel;
      }
    }
    for (const lane of ['center', 'left', 'right'] as const) {
      if (occupied[lane]) continue;
      let waiter: Skeleton | null = null;
      let nearestSq = Infinity;
      for (const skel of this.state.skeletons) {
        if (
          !skel.active ||
          skel.ownerTeam === target.team ||
          skel.ownerTeam !== this.getOpponent(target).team ||
          skel.frontSlot !== 'queue' ||
          skel.queueLane !== lane
        ) continue;
        const d2 = Math.hypot(skel.x - target.x, skel.z - target.z);
        if (d2 < nearestSq) {
          nearestSq = d2;
          waiter = skel;
        }
      }
      if (waiter) {
        waiter.frontSlot = lane;
        waiter.queueLane = null;
        waiter.latched = true;
        waiter.swingTimer = Math.max(waiter.swingTimer, SKELETON_FIRST_SWING_SEC);
      }
    }
  }

  /**
   * Skeletons: a Q / W skeleton charges forward (gently drifting toward its target's lane, never
   * backward), latches in reach and swings, and is taken to heaven past the enemy baseline or once
   * its target gets away. A Requiem-raised one hunts: it walks straight at its target, lets go and
   * chases again when the target gets away, and never walks off - it only dies when something hits
   * it or once it has landed its last swing.
   */
  private updateSkeletons(dt: number): void {
    if (this.state.status !== 'playing') return;
    const maxAngle = (SKELETON_MAX_CHARGE_DEG * Math.PI) / 180;
    for (const skel of this.state.skeletons) {
      if (!skel.active) continue;
      skel.age += dt;
      skel.swingAnimTimer = Math.max(0, skel.swingAnimTimer - dt);

      const owner = this.state.fighters[skel.ownerTeam];
      const target = this.getOpponent(owner);
      this.promoteWaitingSkeletons(target);
      const forward = owner.facingZ;
      const hunter = skel.revived;
      const isCatLeaping = target.warriorId === 'cat' && target.jumpTimer > 0;
      const requiemForcedChase = hunter || owner.skellyRequiem;

      // The target's guards stop it too: an enemy Bone Wall, Mr. Eyeball
      if (this.stopSkeletonInGuard(skel, target)) continue;
      // Requiem boosts its speed; an enemy Solar Wind crawls it
      const speed =
        SKELETON_SPEED * (owner.skellyRequiem ? REQUIEM_SKELETON_SPEED_MULT : 1) * this.skeletonWindMult(skel, target, dt);
      if (!skel.active) continue;

      if (skel.frontSlot === 'queue') {
        if (isCatLeaping) {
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
              front.frontSlot === skel.queueLane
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
            skel.x = clamp(skel.x + (dx / dist) * move, -ARENA_HALF_WIDTH + skel.radius, ARENA_HALF_WIDTH - skel.radius);
            skel.z = clamp(skel.z + (dz / dist) * move, -ARENA_HALF_LENGTH + 0.35, ARENA_HALF_LENGTH - 0.35);
            skel.dirX = dx / dist;
            skel.dirZ = dz / dist;
          }
          continue;
        }
      }

      if (skel.latched) {
        const dist = Math.hypot(target.x - skel.x, target.z - skel.z);
        const breakDist = SKELETON_LATCH_BREAK_DIST + Math.max(0, target.radius - FIGHTER_RADIUS);
        if (isCatLeaping) {
          // Cat Leap removes latching/cling without popping the skeleton to heaven:
          // it stays grounded and continues forward (unless Requiem forced chase applies).
          this.healCatLeapDodge(target, `skeleton:${skel.id}`);
          skel.latched = false;
          skel.frontSlot = null;
          skel.queueLane = null;
          if (!requiemForcedChase && skel.dirZ * forward <= 0.25) {
            skel.dirX = 0;
            skel.dirZ = forward;
          }
        } else if (this.isInvulnerable(target) || target.hp <= 0 || dist > breakDist) {
          if (this.isInvulnerable(target)) {
            this.healCatLeapDodge(target, `skeleton:${skel.id}`);
          }
          if (!hunter) {
            this.ascendSkeleton(skel);
            continue;
          }
          skel.latched = false;
          skel.frontSlot = null;
          skel.queueLane = null;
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
              skel.x = clamp(skel.x + (dx / dist) * move, -ARENA_HALF_WIDTH + skel.radius, ARENA_HALF_WIDTH - skel.radius);
              skel.z = clamp(skel.z + (dz / dist) * move, -ARENA_HALF_LENGTH + 0.35, ARENA_HALF_LENGTH - 0.35);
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
            this.skeletonSwingHit(owner, target, skel);
            if (this.state.status !== 'playing') return;
          }
          continue;
        }
      }

      const engageDist = skel.radius + target.radius + SKELETON_ENGAGE_RANGE;
      if (Math.hypot(target.x - skel.x, target.z - skel.z) <= engageDist) {
        if (this.isInvulnerable(target)) {
          this.healCatLeapDodge(target, `skeleton:${skel.id}`);
        } else {
          this.engageSkeleton(skel, target);
          continue;
        }
      }

      if (hunter || (isCatLeaping && owner.skellyRequiem)) {
        // Requiem forced chase: straight toward its target, whichever way that is
        this.stepSkeletonToward(skel, target, speed * dt, forward, true);
      } else {
        // Gentle forward charge: never redirected by Cat Leap when Requiem is inactive
        if (!isCatLeaping) {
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

        skel.x = clamp(skel.x + skel.dirX * speed * dt, -ARENA_HALF_WIDTH + skel.radius, ARENA_HALF_WIDTH - skel.radius);
        skel.z += skel.dirZ * speed * dt;
      }

      if (Math.hypot(target.x - skel.x, target.z - skel.z) <= engageDist) {
        if (this.isInvulnerable(target)) {
          this.healCatLeapDodge(target, `skeleton:${skel.id}`);
        } else {
          this.engageSkeleton(skel, target);
          continue;
        }
      }

      // Past the opponent's baseline without latching -> taken to Heaven (no skull marker); a hunter never walks off
      if (!hunter && skel.z * forward >= SKELETON_ASCEND_Z) {
        this.ascendSkeleton(skel);
      }
    }
  }

  /**
   * Skelly Belly E Requiem: toggle the aura-farming pose ON / OFF (no cooldown, full speed).
   * ON: arms spread wide (no Q / W), revives 1 dead skeleton every REQUIEM_REVIVE_INTERVAL_SEC (closest
   * skull first), allied skeletons move REQUIEM_SKELETON_SPEED_MULT times as fast. A raised skeleton is
   * on its second life: its next death sends it to heaven.
   * OFF: drops the skeleton speed buff; Q / W stay locked REQUIEM_QW_UNLOCK_SEC while his arms come down.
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
    if (skellyRequiemStateOf(this.countSkulls(fighter.team), this.countSkeletons(fighter.team)) === 'empty') {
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

  private countSkulls(team: Team): number {
    let n = 0;
    for (const sk of this.state.skulls) if (sk.active && sk.ownerTeam === team && sk.state !== 'cremated') n++;
    return n;
  }

  private countSkeletons(team: Team): number {
    let n = 0;
    for (const s of this.state.skeletons) if (s.active && s.ownerTeam === team) n++;
    return n;
  }

  /** Requiem OFF (toggled or interrupted): the revive countdown keeps its progress, the arms come down */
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

  private updateSkellyRequiem(fighter: FighterState, dt: number): void {
    if (fighter.hp <= 0 || !fighter.skellyRequiem) return;
    fighter.skellyRequiemTime += dt;
    // Counts down only while ON; ready with no skull to raise, it waits at 0 for the next one to fall
    fighter.skellyReviveTimer = Math.max(0, fighter.skellyReviveTimer - dt);
    if (fighter.skellyReviveTimer <= 1e-6 && this.reviveClosestSkull(fighter)) {
      fighter.skellyReviveTimer = REQUIEM_REVIVE_INTERVAL_SEC;
    }
  }

  /** Revives 1 dead skeleton strictly choosing the closest eligible allied Skull Marker (blocks transitioning & cremated). */
  private reviveClosestSkull(fighter: FighterState): boolean {
    let best: SkullMarker | null = null;
    let bestDistSq = Infinity;
    for (const sk of this.state.skulls) {
      if (!sk.active || sk.ownerTeam !== fighter.team) continue;
      if (sk.state === 'transitioning' || sk.state === 'cremated') continue;
      const dx = sk.x - fighter.x;
      const dz = sk.z - fighter.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq - 1e-9 || (Math.abs(d2 - bestDistSq) <= 1e-9 && (!best || sk.id < best.id))) {
        bestDistSq = d2;
        best = sk;
      }
    }
    if (!best) return false;
    const { x, z } = best;
    // Clear burn/transition flags on revive and reset hitCount to 0 on spawned skeleton
    best.active = false;
    best.state = 'skull';
    best.transitionTimer = 0;
    best.burnTimer = 0;
    const revived = this.spawnSkeleton(fighter.team, x, z, 'e', true, 0);
    revived.hitCount = 0;
    this.emit({ type: 'requiem_revive', team: fighter.team, x, z });
    return true;
  }

  private syncHudSummary(): void {
    this.state.fightersHud = [
      buildFighterHud(
        this.state.fighters[0],
        this.state.fighters[1],
        this.state.projectiles,
        this.state.winions,
        this.state.skeletons,
        this.state.skulls,
        this.state.boneWalls,
      ),
      buildFighterHud(
        this.state.fighters[1],
        this.state.fighters[0],
        this.state.projectiles,
        this.state.winions,
        this.state.skeletons,
        this.state.skulls,
        this.state.boneWalls,
      ),
    ];
  }
}
