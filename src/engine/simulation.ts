import {
  ARENA_HALF_LENGTH,
  ARENA_HALF_WIDTH,
  HOMING_MAX_STEER_SPEED,
  HOMING_SLOW_SPEED,
  HOMING_SPEED,
  HOMING_SIDEWAYS_SPEED,
  HOMING_STEER_ACCEL,
  HOMING_WINDOW_SEC,
  GK_DEFLECT_SPEED_MULT,
  GK_PARRY_BASE_DEG,
  GK_PARRY_EDGE_DEG,
  GK_PARRY_OFFSET_DEG,
  GK_PARRY_MAX_HITS,
  GK_PARRY_SEC,
  FLICK_SIZE_MULT,
  GK_SWORD_GROUND_SEC,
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
  GODS_HAND_TELEGRAPH_SEC,
  GODS_HAND_THROW_SEC,
  GODS_HAND_THROW_X,
  GODS_HAND_WALL_DAMAGE,
  GK_AEGIS_COOLDOWN_SEC,
  HELLFIRE_TICK_SEC,
  HELLFIRE_END_HALF_WIDTH,
  HELLFIRE_END_SPACING,
  HELLFIRE_HALF_DEPTH,
  HELLFIRE_START_HALF_WIDTH,
  HELLFIRE_START_SPACING,
  POOP_MAX_SLOW,
  INK_BURST_DELAY_SEC,
  INK_GLOB_RADIUS,
  INK_GLOB_SPEED,
  INK_BASE_DAMAGE,
  INK_MAX_STACKS,
  SOS_CHANNEL_MAX_SEC,
  SOS_MIN_CHANNEL_SEC,
  SOS_TOO_SHORT_HINT_SEC,
  SKILL_DENIED_HINT_SEC,
  SOS_MOVE_MULT,
  SOS_Q_INTERVAL_SEC,
  SOS_CRAMP_SEC,
  IRON_HIDE_BREAK_SLOW_SEC,
  IRON_HIDE_DOWN_MOVE_MULT,
  IRON_HIDE_UP_MOVE_MULT,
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
  SUNRAY_TICK_SEC,
  FLICK_ANIM_SEC,
  FLICK_MAX_BOUNCES,
  TENTACLE_DEFLECT_COOLDOWN_SEC,
  TENTACLE_DEFLECT_SPEED_MULT,
  TENTACLE_SWEEP_DAMAGE,
  TENTACLE_SWEEP_HALF_WIDTH,
  TENTACLE_WINION_ABSORB,
  TENTACLE_WINION_DAMAGE_MULT,
  TENTACLE_SLAP_DAMAGE,
  TENTACLE_SLAP_HALF_WIDTH,
  TENTACLE_WHIP_APEX_SEC,
  CAT_LEAP_PEAK_HEIGHT,
  CLASSIC_ATTACK_COOLDOWN,
  CLASSIC_THROW_LOCKOUT,
  IRON_HIDE_ARMOR,
  IRON_HIDE_COOLDOWN_SEC,
  BOAR_RAGE_DASH_SPEED,
  BOAR_RAGE_DURATION_SEC,
  BOAR_RAGE_HOLD_GAP_Z,
  BOAR_RAGE_MID_Z,
  BOAR_RAGE_SIZE_MULT,
  BOAR_RAGE_SWELL_AFTER_SEC,
  BOAR_RAGE_MUD_SEEK_ACCEL,
  BOAR_RAGE_MUD_SEEK_SPEED,
  BOAR_RAGE_SHIELD,
  BOAR_BRAWL_DAMAGE,
  BOAR_BRAWL_GAP_Z,
  BOAR_BRAWL_SEC,
  TENTACLE_BLOCKED_STUN_SEC,
  POOP_MAX_STACKS,
  POOP_SLOW_PER_STACK,
  SECONDARY_INITIAL_COOLDOWN_SEC,
  TAUNT_COOLDOWN_SEC,
  TAUNT_DURATION_SEC,
  COUNTDOWN_SEC,
  DEMZO_DIGEST_SEC,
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
  SIPHON_BEAM_HEAL,
  SIPHON_COOLDOWN_SEC,
  SIPHON_MAX_STACKS,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
  SUNRAY_MUZZLE_OFFSET,
  THROW_ANIM_DURATION_SEC,
  ULT_WINION_ABSORB,
  ULT_WINION_SHRINK_MULT,
  WINION_LIFESPAN_SEC,
  WINION_EYEBALL_DAMAGE,
  WINION_EYEBALL_RADIUS,
  WINION_EYEBALL_REVEAL_DIST,
  WINION_EYEBALL_SPEED,
  WINION_EYEBALL_STEALTH_SEC,
  WINION_FORWARD_OFFSET,
  WINION_MAX_PER_TEAM,
  WINION_HP,
  WINION_RADIUS,
  WITCH_RITUAL_CD_MULT,
  WITCH_RITUAL_COOLDOWN_SEC,
  roundHalfUp,
  WITCH_RITUAL_DRAIN_SEC,
  WITCH_RITUAL_CAST_HP_COST,
  WITCH_RITUAL_LOW_HP,
  WITCH_RITUAL_LOW_REGEN_HP,
  WITCH_RITUAL_LOW_REGEN_SEC,
  WITCH_RITUAL_RECOVER_HP,
  WITCH_WINION_HP_COST,
} from './constants';
import {
  createEmptyPlayerInput,
  type DamageType,
  type FighterHud,
  type FighterState,
  type FighterStatusType,
  type GameplayMode,
  type GameStateSnapshot,
  type ImpactEffectState,
  type MatchPhase,
  type NetMatchSnapshot,
  type NetWinion,
  type OpponentChoice,
  type PlayerInput,
  type ProjectileEffect,
  type Projectile,
  type SimEvent,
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

function createInitialFighter(team: Team, warriorId: string): FighterState {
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
    wCooldown: warrior.secondary ? SECONDARY_INITIAL_COOLDOWN_SEC : 0,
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
    gkShieldUp: false,
    gkParryTimer: 0,
    gkParryHits: 0,
    gkCastTimer: 0,
    gkHandActive: false,
    gkHandAge: 0,
    gkHandX: 0,
    gkHandZ: 0,
    gkHandEdge: 0,
    gkHandResolved: false,
    gkHandHit: false,
    witchChanneling: false,
    witchTickTimer: 0,
    witchRitualTime: 0,
    witchRegenTimer: 0,
    witchBrewActive: false,
    witchLowBlood: false,
    qCdMult: 1,
    wCdMult: 1,
    knockbackTimer: 0,
    knockbackFromX: 0,
    knockbackTargetX: 0,
    ultWasDown: false,
    wWasDown: false,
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

function buildFighterHud(
  fighter: FighterState,
  opponent: Readonly<FighterState>,
  projectiles: readonly Projectile[],
  winions: readonly Winion[],
): FighterHud {
  const warrior = getWarriorDefinition(fighter.warriorId);
  let winionCount = 0;
  for (const w of winions) if (w.active && w.ownerTeam === fighter.team) winionCount++;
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
      ((fighter.warriorId === 'boar' && fighter.hideState !== 'up') ||
        (fighter.warriorId === 'witch' && !fighter.witchChanneling)),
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
    witchChannelActive: fighter.witchChanneling,
    witchBrewActive: fighter.witchChanneling && fighter.witchBrewActive,
    witchLowBlood: fighter.witchChanneling && fighter.witchLowBlood,
    witchRitualTime: fighter.witchChanneling ? fighter.witchRitualTime : 0,
    winionActive: winionCount > 0,
    winionCount,
    tentacleOut: fighter.tentacleWhipTimer > 0,
    gkParryLeft: fighter.gkShieldUp ? Math.max(0, fighter.gkParryTimer) : 0,
    gkParryHitsLeft: fighter.gkShieldUp ? Math.max(0, GK_PARRY_MAX_HITS - fighter.gkParryHits) : 0,
    slowed: isSlowed(fighter),
    qName: warrior.primary?.shortLabel ?? 'Toss',
    qFullName: warrior.primary?.name ?? 'Toss',
    hasSecondary: warrior.secondary !== undefined,
    wGateReason: warrior.secondary?.castGate ? warrior.secondary.castGate(fighter, projectiles, opponent) : null,
    wName: warrior.secondary?.name ?? warrior.classicSecondary?.name ?? 'Quick',
    wShortLabel: warrior.secondary?.shortLabel ?? warrior.classicSecondary?.shortLabel ?? 'QUICK',
    // Max = the cooldown the last cast actually got (halved if cast during the Ritual)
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
      buildFighterHud(f0, f1, source.projectiles, source.winions),
      buildFighterHud(f1, f0, source.projectiles, source.winions),
    ],
    projectiles: source.projectiles.map((p) => ({ ...p })),
    impacts: source.impacts.map((imp) => ({ ...imp })),
    winions: source.winions.map((w) => ({ ...w })),
  };
}

/** Where a raging Boar holds: short of the center line, on his own side (team 0 owns +z) */
function boarRageHoldZ(team: Team): number {
  return (team === 0 ? 1 : -1) * (BOAR_RAGE_MID_Z + BOAR_RAGE_HOLD_GAP_Z);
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
    const f0 = createInitialFighter(0, this.warriorIds[0]);
    const f1 = createInitialFighter(1, this.warriorIds[1]);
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
      fightersHud: [buildFighterHud(f0, f1, [], []), buildFighterHud(f1, f0, [], [])],
      projectiles: [],
      impacts: [],
      winions: createWinionPool(),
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
    this.gulpEndedAtTick[0] = -1;
    this.gulpEndedAtTick[1] = -1;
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

  public isInvulnerable(fighter: FighterState): boolean {
    return (
      fighter.statuses.invulnerable > 0 ||
      fighter.jumpTimer > 0 ||
      // Boar Rage: immune while charging to the midline and back home
      fighter.boarDashingMid ||
      fighter.boarDashingHome
    );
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
      fightersHud: [buildFighterHud(f0, f1, projectiles, winions), buildFighterHud(f1, f0, projectiles, winions)],
      projectiles,
      impacts: snapshot.impacts.map((imp) => ({ ...imp })),
      winions,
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
      (raging ? 1 : 1 - Math.min(POOP_MAX_SLOW, POOP_SLOW_PER_STACK * demzo.poopStacks));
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
   * (and Cat's Double Paw follow-up). Identical hitbox, speed, and damage.
   */
  public spawnStandardAttack(fighter: FighterState): Projectile {
    // Mid-leap (Cat Leap): the ball is aimed at where the opponent stands right now
    const leapAimed = getWarriorDefinition(fighter.warriorId).leapAimsAttacks === true && fighter.jumpTimer > 0;
    return this.spawnProjectile(fighter, leapAimed ? { aimX: this.getOpponent(fighter).x } : {});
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
      damage?: number;
      speed?: number;
      effect?: ProjectileEffect;
      visualType?: string;
      swapHand?: boolean;
      radius?: number;
      homing?: boolean;
      /** Bends toward the target's current x while the target is still ahead (raging mud) */
      seeking?: boolean;
      isInk?: boolean;
      /** Box hitbox half-width on x (radius is then the half-depth) */
      halfWidth?: number;
      /** Fixed sideways drift (Hellfire spread); ignored when aimX is given */
      vx?: number;
      damageType?: DamageType;
      stunOnHit?: number;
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
    const vz = fighter.facingZ * speed;

    let vx = opts.vx ?? 0;
    if (opts.aimX !== undefined) {
      const opponent = this.state.fighters[fighter.team === 0 ? 1 : 0];
      const travelSec = Math.max(0.2, Math.abs(this.skillTargetZ(opponent) - spawnZ) / speed);
      vx = (opts.aimX - spawnX) / travelSec;
    }

    const projectile: Projectile = {
      id: this.state.nextEntityId++,
      ownerTeam: fighter.team,
      visualType: opts.visualType ?? warrior.projectileVisual,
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
    if (opts.seeking) projectile.seeking = true;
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

  /** Classic mode (manual Q / W) rather than Standard (auto-cast) */
  public isClassicMode(): boolean {
    return this.gameplayMode === 'classic';
  }


  /**
   * There are no stuns: this slows the fighter to 10% of their current speed for the given
   * time and announces it (popup / VFX). Nothing is interrupted: a Sunray keeps channeling,
   * Speed of Sound keeps charging, the Witch Ritual keeps going. (Only a God's Hand hit
   * stops channels: see interruptChannels.)
   */
  public stun(target: FighterState, durationSec: number, x: number, z: number): void {
    // Boar's Rage dashes shrug off slows too
    if (target.boarDashingMid || target.boarDashingHome) return;
    this.applyStatus(target, 'slowed', durationSec);
    this.emit({ type: 'stun', team: target.team, x, z, duration: durationSec });
  }

  /** Hentopius Ink glob: on hit deals 1 + the target's Ink stacks, then adds a stack */
  public spawnInkGlob(fighter: FighterState): Projectile {
    return this.spawnProjectile(fighter, {
      damage: INK_BASE_DAMAGE,
      speed: INK_GLOB_SPEED,
      radius: INK_GLOB_RADIUS,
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

    // 1. Update fighter timers, jump arcs, movement, and auto-attacks, and the ultimate
    for (const team of [0, 1] as const) {
      const fighter = this.state.fighters[team];
      const input = inputs[team];

      // Witch Ritual: Q / W cast while it runs get 50% CDR (see castCooldownMult)
      // (Out of blood the cut is off and she cannot cast: see syncWitchBlood)
      this.syncWitchBlood(fighter);
      this.updateFighterTimersAndJump(fighter, dt);
      const warrior = getWarriorDefinition(fighter.warriorId);

      // Skill locks: the Sunray channel roots Sun; God's Knight casting God's Hand blocks his
      // Q + W (+ E, already on CD) but he keeps moving
      const channeling = fighter.sunrayTimer > 0;
      const casting = fighter.gkCastTimer > 0;
      // Witch Ritual: she moves at 40% speed (60% slow) and can cast throughout (Q / W cast during it
      // get 50% CDR); it drains her HP instead of healing (updateWitchRitual)
      // Only the Sunray (and a knockback shove) holds a fighter in place; self-casts just slow
      // (currentMoveSpeed)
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
        // Witch's Ritual out of blood: no casting at all until it has refilled her
        const lowBlood = fighter.witchChanneling && fighter.witchLowBlood;
        const qBlocked =
          casting ||
          brawling ||
          gulping ||
          lowBlood ||
          fighter.sosChanneling ||
          (warrior.canPrimary !== undefined && !warrior.canPrimary(fighter, this));
        const wBlocked = casting || brawling || gulping || lowBlood || fighter.sosChanneling;
        if (this.gameplayMode === 'classic') {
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
              ? warrior.secondary.castGate(fighter, this.state.projectiles, this.getOpponent(fighter))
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
        if (warrior.ultimate.kind === 'channel') {
          this.updateSosChannel(fighter, input.ult, dt, casting || gulping);
        } else if (warrior.ultimate.kind === 'stance') {
          // One action per press (start / cancel); the kit owns its cooldown
          if (input.ult && !fighter.ultWasDown && !casting && !gulping && warrior.onUseUltimate(fighter, this)) {
            this.noteSkillCast(fighter, 'e');
          }
        } else if (input.ult && !casting && !gulping) {
          this.tryUseUltimate(fighter);
        }
      } else {
        // Sunray can be cancelled by pressing E again once SUNRAY_CANCEL_DELAY_SEC has elapsed
        if (
          input.ult &&
          !fighter.ultWasDown &&
          SUNRAY_DURATION_SEC - fighter.sunrayTimer >= SUNRAY_CANCEL_DELAY_SEC - 1e-6
        ) {
          this.endSunray(fighter, true);
        }
        if (
          fighter.sunrayTimer > 0 &&
          warrior.secondary?.castWhileChanneling &&
          fighter.wCooldown <= 0 &&
          (this.gameplayMode !== 'classic' || input.w)
        ) {
          // Solar Wind can be armed mid-Sunray (it only arms; its cooldown starts when it ends)
          warrior.secondary.onUse(fighter, this);
        }
      }
      fighter.wWasDown = input.w;
      fighter.ultWasDown = input.ult;
      if (input.taunt !== null) {
        this.tryTaunt(fighter, input.taunt);
      }

      this.updateWarriorEffects(fighter, dt);
      if (this.state.status !== 'playing') break;
    }

    // 1b. Boar vs Boar: two raging Boars on the midline brawl
    if (this.state.status === 'playing') this.updateBoarBrawl(dt);

    // 2. Winion turrets spit, then projectiles advance & resolve collisions
    this.updateWinions(dt);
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

  /** Share of the normal Q / W cooldown a cast made right now gets (Witch Ritual: 50% CDR) */
  private castCooldownMult(fighter: FighterState): number {
    return fighter.witchChanneling && !fighter.witchLowBlood ? WITCH_RITUAL_CD_MULT : 1;
  }

  private updateFighterTimersAndJump(fighter: FighterState, dt: number): void {
    fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
    fighter.throwAnimTimer = Math.max(0, fighter.throwAnimTimer - dt);
    // Cooldowns always tick at normal speed; the Ritual's CDR is applied when a skill is cast
    fighter.ultCooldown = Math.max(0, fighter.ultCooldown - dt);
    fighter.qCooldown = Math.max(0, fighter.qCooldown - dt);
    // While gulping Sunray, Soul Siphon's cooldown and digest timer stay paused until the gulp ends
    if (!fighter.demzoGulpingSunray && this.gulpEndedAtTick[fighter.team] !== this.state.tick) {
      fighter.wCooldown = Math.max(0, fighter.wCooldown - dt);
      if (fighter.demzoDigestTimer > 0) {
        fighter.demzoDigestTimer = Math.max(0, fighter.demzoDigestTimer - dt);
        if (fighter.demzoDigestTimer <= 0) {
          fighter.wCdMult = this.castCooldownMult(fighter);
          fighter.wCooldown = SIPHON_COOLDOWN_SEC * fighter.wCdMult;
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
        (raging ? 1 : 1 - Math.min(POOP_MAX_SLOW, POOP_SLOW_PER_STACK * fighter.poopStacks));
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
    fighter.sosTooShortTimer = Math.max(0, fighter.sosTooShortTimer - dt);
    fighter.skillDeniedTimer = Math.max(0, fighter.skillDeniedTimer - dt);
    // Rage pauses every slow on Boar: the time left comes back once he is home
    if (!raging) {
      fighter.statuses.slowed = Math.max(0, fighter.statuses.slowed - dt);
      fighter.sosCrampTimer = Math.max(0, fighter.sosCrampTimer - dt);
      fighter.hideBreakSlowTimer = Math.max(0, fighter.hideBreakSlowTimer - dt);
    }
  }

  /** Advances the leap arc and emits 'jump_land' on the tick jumpTimer reaches 0 */
  private updateJumpArc(fighter: FighterState, dt: number): void {
    fighter.jumpTimer = Math.max(0, fighter.jumpTimer - dt);
    if (fighter.jumpTimer > 0 && fighter.jumpDuration > 0) {
      const p = 1 - fighter.jumpTimer / fighter.jumpDuration;
      fighter.y = Math.sin(p * Math.PI) * CAT_LEAP_PEAK_HEIGHT;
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

    if (fighter.warriorId === 'witch') this.updateWitchRitual(fighter, dt);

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
        this.checkSunrayDeflect(fighter);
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
    fighter.sunrayTimer = 0;
    fighter.sunrayTickTimer = 0;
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
    const foe = this.getOpponent(fighter);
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
    // The sweep is its own attack: it can land even when the thrust already did
    if (hen.tentacleSweepHit || tip === prevTip) return;
    const target = this.getOpponent(hen);
    if (Math.abs(target.z - hen.tentacleTargetZ) > target.radius + 0.3) return;
    // Where the tentacle crosses the target's z, before and after this tick's slide
    const dir = hen.facingZ;
    const startZ = tentacleWhipStartZ(hen.z, dir);
    const endZ = tentacleWhipEndZ(hen.tentacleTargetZ, dir);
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

  /**
   * Tentacle Slap vs an enemy Winion: once the tip reaches a Winion standing in the lane,
   * the slap is spent on it (the Winion dies, the target is untouched) and the tentacle
   * slithers home from there without sweeping.
   */
  private checkTentacleWinionBlock(hen: FighterState, elapsed: number): void {
    const target = this.getOpponent(hen);
    const dir = hen.facingZ;
    const startZ = tentacleWhipStartZ(hen.z, dir);
    const span = Math.abs(tentacleWhipEndZ(hen.tentacleTargetZ, dir) - startZ);
    if (span <= 1e-3) return;
    const reach = tentacleWhipReach(Math.min(elapsed, TENTACLE_WHIP_APEX_SEC), hen.tentacleWhipDuration);
    // Like Hellfire: every enemy Winion the thrust reaches in its lane dies; the 1st halves
    // the slap, the 2nd stops it right there. Several can be reached on the same tick.
    for (;;) {
      // The nearest live enemy Winion down the lane (fraction of full reach to its near side)
      let guard: Winion | null = null;
      let guardReach = Infinity;
      for (const w of this.state.winions) {
        if (!w.active || w.ownerTeam !== target.team) continue;
        if (Math.abs(w.x - hen.tentacleLaneX) > TENTACLE_SLAP_HALF_WIDTH * hen.tentacleSizeMult + w.radius) continue;
        const wr = clamp(((w.z - dir * w.radius) - startZ) * dir / span, 0, 1);
        if (wr < guardReach) {
          guardReach = wr;
          guard = w;
        }
      }
      if (!guard || reach < guardReach) return;
      this.killWinion(guard);
      hen.tentacleWinionsKilled += 1;
      if (hen.tentacleWinionsKilled >= TENTACLE_WINION_ABSORB) {
        hen.tentacleWhipHit = true;
        this.retractTentacleAtReach(hen, elapsed, guardReach);
        this.emit({ type: 'tentacle_slap', team: hen.team, x: hen.tentacleLaneX, z: guard.z, hit: false, damage: 0 });
        return;
      }
    }
  }

  /**
   * An enemy Divine Aegis or armed Flick parries the slap and Hentopius is slowed. The
   * Aegis starts (or keeps) its active parry; the Flick is spent.
   */
  private blockTentacleSlap(hen: FighterState, target: FighterState): void {
    if (target.gkShieldUp) {
      this.startAegisParry(target);
      this.emit({ type: 'shield_deflect', team: target.team, x: target.x, z: target.z });
    } else {
      target.tentacleFlickDir = hen.x >= target.x ? 1 : -1;
      target.tentacleFlickTimer = FLICK_ANIM_SEC;
      this.spendFlick(target);
      this.emit({ type: 'tentacle_deflect', team: target.team, x: target.x, z: target.z, kind: 'projectile' });
    }
    this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
    this.stun(hen, TENTACLE_BLOCKED_STUN_SEC, hen.x, hen.z);
  }

  /**
   * Flick: bat a projectile straight at where the opponent stands right now, 1.25x faster
   * and 1.5x larger. It is aimed once, not homing, so a moving opponent can still step out
   * of its path. This spends the Flick.
   */
  private flickProjectile(proj: Projectile, hen: FighterState): void {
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
    proj.seeking = undefined;
    proj.flickBounces = FLICK_MAX_BOUNCES;
    proj.flickedAt = proj.age;
    if (proj.tickTimer !== undefined) proj.tickTimer = 0;
    hen.tentacleFlickDir = side;
    hen.tentacleFlickTimer = FLICK_ANIM_SEC;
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
    proj.seeking = undefined;
    proj.flickBounces = FLICK_MAX_BOUNCES;
    proj.flickedAt = proj.age;
    if (proj.tickTimer !== undefined) proj.tickTimer = 0;
  }

  /**
   * The Aegis blocked a hit (the hit itself is already parried / blocked by the caller). The
   * first hit starts its active parry window; every hit counts, and the GK_PARRY_MAX_HITS-th
   * breaks the shield early (cooldown starts). `hitstop` false skips the impact freeze (a
   * Sunray steered back onto the shield re-blocks: only the block that opens the window freezes)
   */
  private startAegisParry(gk: FighterState, hitstop = true): void {
    if (gk.gkParryTimer <= 0) {
      gk.gkParryTimer = GK_PARRY_SEC;
      hitstop = true;
    }
    if (hitstop) this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
    gk.gkParryHits += 1;
    if (gk.gkParryHits >= GK_PARRY_MAX_HITS) this.endAegis(gk);
  }

  /** The Aegis parry window is over: the shield drops and its cooldown starts */
  private endAegis(gk: FighterState): void {
    gk.gkShieldUp = false;
    gk.gkParryTimer = 0;
    gk.gkParryHits = 0;
    gk.wCdMult = this.castCooldownMult(gk);
    gk.wCooldown = GK_AEGIS_COOLDOWN_SEC * gk.wCdMult;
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
    hen.wCdMult = this.castCooldownMult(hen);
    hen.wCooldown = TENTACLE_DEFLECT_COOLDOWN_SEC * hen.wCdMult;
  }

  /**
   * An enemy Sunray that touches a Hentopius with Flick armed or a God's Knight with the
   * Divine Aegis up is blocked: the beam is knocked just off the blocker (knockSunrayOff)
   * The Flick is spent; the Aegis starts its active parry.
   */
  private checkSunrayDeflect(sun: FighterState): void {
    const foe = this.getOpponent(sun);
    // An enemy Winion in the beam fully parries it, exactly like a Flick: it dies and the beam
    // is knocked just off it (the first one along the beam, nearest Sun)
    // Blocking always comes before damage: checked every tick (not just once the steering lock
    // is over), except while the beam is already sliding off a block
    if (sun.sunraySlideTimer > 0) return;
    let guard: Winion | null = null;
    {
      const beam = sunrayBeam(sun.x, sun.z, sun.facingZ, sun.sunrayX);
      for (const w of this.state.winions) {
        if (!w.active || w.ownerTeam !== foe.team) continue;
        if (!sunrayHitsBody(beam, w.x, w.z, w.radius)) continue;
        if (!guard || Math.abs(w.z - sun.z) < Math.abs(guard.z - sun.z)) guard = w;
      }
    }
    if (guard) {
      this.killWinion(guard);
      this.knockSunrayOff(sun, guard.x, guard.z, guard.radius);
      return;
    }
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
      this.emit({ type: 'shield_deflect', team: foe.team, x: foe.x, z: foe.z, kind: 'sunray' });
    }
  }

  /**
   * A blocked Sunray is knocked just off the blocker: its lane slides away from them (the way
   * it already leaned; dead-on, toward the roomier side) until the beam clears their body by
   * SUNRAY_BLOCK_CLEARANCE, then stays put until the push lock ends.
   */
  private knockSunrayOff(sun: FighterState, bx: number, bz: number, radius: number): void {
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
    sun.wCdMult = this.castCooldownMult(sun);
    sun.wCooldown = SOLAR_WIND_COOLDOWN_SEC * sun.wCdMult;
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
   * SOLAR_WIND_SHRINK_SEC. Once its smallest half-size is under the burn threshold it burns
   * up. Returns true when it burned (the caller drops it).
   */
  private shrinkProjectileInWind(proj: Projectile, dt: number): boolean {
    proj.windShrinkTimer = (proj.windShrinkTimer ?? 0) + dt;
    while (proj.windShrinkTimer >= SOLAR_WIND_SHRINK_SEC - 1e-6) {
      proj.windShrinkTimer -= SOLAR_WIND_SHRINK_SEC;
      proj.sizeMult = (proj.sizeMult ?? 1) * SOLAR_WIND_SHRINK_MULT;
      proj.radius *= SOLAR_WIND_SHRINK_MULT;
      if (proj.halfWidth !== undefined) proj.halfWidth *= SOLAR_WIND_SHRINK_MULT;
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
      proj.seeking = undefined;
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
    if (this.isInvulnerable(target)) return;
    // The hitbox is the drawn beam itself (angled capsule, tip included)
    const beam = fighterSunrayBeam(sun, target);
    if (!sunrayHitsBody(beam, target.x, target.z, target.radius)) return;
    // A raised Divine Aegis (its whole parry window) or an armed Flick blocks the beam instead:
    // a blocker never takes Sunray damage while it is up
    if (target.gkShieldUp || target.tentacleFlickArmed) return;
    this.dealDamage(sun, target, SUNRAY_TICK_DAMAGE, 'lingering', target.x, target.z, true);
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
    const inReach =
      edge !== 0
        ? Math.abs(target.x - gk.gkHandX) <= GODS_HAND_PUNCH_HALF_WIDTH + target.radius &&
          Math.abs(target.z - gk.gkHandZ) <= GODS_HAND_RADIUS + target.radius
        : Math.hypot(target.x - gk.gkHandX, target.z - gk.gkHandZ) <= GODS_HAND_RADIUS + target.radius;
    let hit = false;
    if (inReach) {
      if (this.isInvulnerable(target)) {
        target.dodgesCount += 1;
        this.emit({ type: 'dodge', team: target.team, warriorId: target.warriorId, x: target.x, z: target.z });
      } else {
        hit = true;
      }
    }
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
    this.dealDamage(gk, target, GODS_HAND_DAMAGE, 'standard', target.x, target.z, true);
    if (this.state.status !== 'playing') return;
    this.stun(target, GODS_HAND_STUN_SEC, target.x, target.z);
    // Slam or edge punch alike: a God's Hand hit stops whatever the target is channeling
    this.interruptChannels(target);
    if (edge !== 0) {
      target.knockbackFromX = target.x;
      target.knockbackTargetX = edge < 0 ? GODS_HAND_THROW_X : -GODS_HAND_THROW_X;
      target.knockbackTimer = GODS_HAND_THROW_SEC;
    }
  }

  /**
   * God's Hand interrupt: ends every channel / cast the fighter is in. Witch's Ritual ends
   * normally (cooldown); the Sunray beam cuts off; the Speed of Sound charge
   * fizzles (no Speed of Sound, no HP cost, no cooldown); the Hellfire cast root ends
   * (its flames are already out); an enemy God's Knight's own unlanded hand is cancelled.
   */
  private interruptChannels(target: FighterState): void {
    let interrupted = false;
    if (target.witchChanneling) {
      this.endWitchRitual(target);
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
    // Boar's Iron Hide armor soaks damage first (only the damage: slows / interrupts still
    // land); emptied, it shatters
    if (target.hideState === 'up' && target.hideArmor > 0 && damage > 0) {
      const absorbed = Math.min(target.hideArmor, damage);
      target.hideArmor -= absorbed;
      damage -= absorbed;
      this.emit({ type: 'hide_armor', team: target.team, x, z, absorbed, remaining: target.hideArmor });
      if (target.hideArmor <= 1e-6) this.breakHide(target, x, z);
      if (damage <= 1e-6) {
        target.hitFlashTimer = HIT_FLASH_DURATION_SEC;
        if (emitHit && damageType === 'standard') {
          attacker.hitsLanded += 1;
          this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
        }
        return 0;
      }
    }
    // ...then his Rage shield
    if (target.boarRageShield > 0 && damage > 0) {
      const absorbed = Math.min(target.boarRageShield, damage);
      target.boarRageShield -= absorbed;
      damage -= absorbed;
      this.emit({ type: 'rage_shield', team: target.team, x, z, absorbed, remaining: target.boarRageShield });
      // The shield shattering ends the Rage: he charges home next tick
      if (target.boarRageShield <= 1e-6) {
        target.boarRageShield = 0;
        if (target.boarRageTimer > 0) target.boarRageTimer = 1e-6;
      }
      if (damage <= 1e-6) {
        target.hitFlashTimer = HIT_FLASH_DURATION_SEC;
        if (emitHit && damageType === 'standard') {
          attacker.hitsLanded += 1;
          this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
        }
        return 0;
      }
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
   * Boar's raging mud follows the enemy: while they are still ahead of it, it bends its
   * sideways speed toward arriving on their current x, capped at BOAR_RAGE_MUD_SEEK_SPEED
   * and turning at most BOAR_RAGE_MUD_SEEK_ACCEL. Once past them it flies straight on.
   */
  private steerSeeking(proj: Projectile, dt: number): void {
    const dir = proj.vz < 0 ? -1 : 1;
    const target = this.state.fighters[proj.ownerTeam === 0 ? 1 : 0];
    const ahead = (this.skillTargetZ(target) - proj.z) * dir;
    if (ahead <= 0) return;
    const timeToReach = Math.max(0.08, ahead / Math.max(0.5, Math.abs(proj.vz)));
    const desiredVx = clamp((target.x - proj.x) / timeToReach, -BOAR_RAGE_MUD_SEEK_SPEED, BOAR_RAGE_MUD_SEEK_SPEED);
    const maxDelta = BOAR_RAGE_MUD_SEEK_ACCEL * dt;
    proj.vx += clamp(desiredVx - proj.vx, -maxDelta, maxDelta);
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
        fighter.wCdMult = this.castCooldownMult(fighter);
        fighter.wCooldown = warrior.secondary.maxCooldown * fighter.wCdMult;
      }
    }

    // A blocked Q holds its timer at 0 and fires the moment it unlocks
    if (qBlocked) {
      fighter.attackTimer = Math.max(0, fighter.attackTimer - dt);
      return;
    }
    fighter.attackTimer -= dt;
    if (fighter.attackTimer <= 0) {
      fighter.qCdMult = this.castCooldownMult(fighter);
      fighter.attackTimer += fighter.attackInterval * fighter.qCdMult;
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
        fighter.wCdMult = this.castCooldownMult(fighter);
        fighter.wCooldown = warrior.secondary.maxCooldown * fighter.wCdMult;
      }
    } else {
      if (warrior.onPrimary) warrior.onPrimary(fighter, this);
      else this.spawnStandardAttack(fighter);
      const mult = this.castCooldownMult(fighter);
      // Each slot has its own cooldown: Q = the attack interval for a warrior with a W
      // skill; a warrior without one throws plainly from either slot, each with its own
      const base = warrior.secondary
        ? fighter.attackInterval
        : ((slot === 'q' ? warrior.classicQCooldown : warrior.classicWCooldown) ?? CLASSIC_ATTACK_COOLDOWN);
      const cooldown = base * mult;
      if (slot === 'q') {
        fighter.qCdMult = mult;
        fighter.qCooldown = cooldown;
      } else {
        fighter.wCdMult = mult;
        fighter.wCooldown = cooldown;
      }
    }
    fighter.throwLockout = CLASSIC_THROW_LOCKOUT;
  }

  /** Classic: a gated skill was pressed while its gate says no - overhead line + denied sound */
  private denySkill(fighter: FighterState, slot: 'w', reason: string): void {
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
   * Costs WITCH_WINION_HP_COST (3) HP, but never takes her below 1.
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
    const paid = Math.min(WITCH_WINION_HP_COST, Math.max(0, witch.hp - 1));
    witch.hp = Math.max(1, witch.hp - WITCH_WINION_HP_COST);
    if (paid > 0) this.emit({ type: 'hp_cost', team: witch.team, x: witch.x, z: witch.z, amount: paid, label: 'MR. EYEBALL' });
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
   * Winions stand guard. Each keeps exactly one eyeball in the air: it spits on summon,
   * and again the moment that eyeball's flight ends (hit, blocked, dodged off the court
   * or batted back), for as long as the Winion is alive.
   */
  private updateWinions(dt: number): void {
    if (this.state.status !== 'playing') return;
    for (const winion of this.state.winions) {
      if (!winion.active) continue;
      winion.age += dt;
      winion.spitTimer = Math.max(0, winion.spitTimer - dt);
      if (winion.age >= WINION_LIFESPAN_SEC) {
        this.killWinion(winion, true);
        continue;
      }
      if (!this.hasLiveEyeball(winion)) this.spitEyeball(winion);
    }
  }

  /** Its own eyeball still flying for its side (one batted back no longer counts) */
  private hasLiveEyeball(winion: Winion): boolean {
    for (const proj of this.state.projectiles) {
      if (proj.winionId === winion.id && proj.ownerTeam === winion.ownerTeam) return true;
    }
    return false;
  }

  /**
   * Winion eyeball: aimed in a straight line at the opponent's spot right now
   * (no homing), visible at first, then stealthed mid-flight.
   */
  private spitEyeball(winion: Winion): void {
    const owner = this.state.fighters[winion.ownerTeam];
    const opponent = this.getOpponent(owner);
    const forward = owner.facingZ;
    const spawnX = winion.x;
    const spawnZ = winion.z + forward * (winion.radius + WINION_EYEBALL_RADIUS + 0.05);
    let dx = opponent.x - spawnX;
    let dz = this.skillTargetZ(opponent) - spawnZ;
    // Never fire backwards (the opponent is always across the net, but stay safe)
    if (Math.sign(dz) !== forward) dz = forward * Math.max(1, Math.abs(dz));
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    // One eyeball in the air at a time: the next spits once this one's flight ends
    winion.attackTimer = 0;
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

  /**
   * Witch E Ritual: a full toggle (like Iron Hide). Off: start it (once off cooldown). On:
   * turn it off at once - that starts the cooldown.
   */
  public toggleWitchRitual(witch: FighterState): void {
    if (witch.witchChanneling) {
      this.endWitchRitual(witch);
      return;
    }
    if (witch.ultCooldown > 0 || witch.jumpTimer > 0 || witch.hp <= 0) return;
    witch.witchChanneling = true;
    witch.witchRegenTimer = 0;
    // Started under the blood line (or still out of blood from the last one): a healing Ritual
    if (witch.hp < WITCH_RITUAL_LOW_HP) witch.witchLowBlood = true;
    this.syncWitchBlood(witch);
    this.noteSkillCast(witch, 'e');
    witch.witchTickTimer = 0;
    witch.witchRitualTime = 0;
    this.emit({
      type: 'skill',
      team: witch.team,
      warriorId: witch.warriorId,
      skillId: 'witch_ritual',
      x: witch.x,
      z: witch.z,
    });
  }

  /**
   * Ritual blood price: each Q / W cast while it runs costs WITCH_RITUAL_CAST_HP_COST HP
   * (never below 1 - she cannot cast once out of blood anyway).
   */
  public payWitchRitualCast(witch: FighterState): void {
    if (!witch.witchChanneling || witch.hp <= 0) return;
    const paid = Math.min(WITCH_RITUAL_CAST_HP_COST, Math.max(0, witch.hp - 1));
    if (paid <= 0) return;
    witch.hp -= paid;
    this.emit({ type: 'hp_cost', team: witch.team, x: witch.x, z: witch.z, amount: paid, label: 'RITUAL' });
    this.syncWitchBlood(witch);
  }

  /**
   * Ritual blood line: the casting Ritual dropping under WITCH_RITUAL_LOW_HP ends at once (its
   * cooldown starts) and leaves her out of blood. A Ritual on while she is out of blood heals
   * (no Q / W, no cooldown cut) until it has refilled her to WITCH_RITUAL_RECOVER_HP, where it
   * turns back into the casting Ritual; damage taken while healing does not end it.
   */
  private syncWitchBlood(witch: FighterState): void {
    if (!witch.witchChanneling) {
      witch.witchBrewActive = false;
      return;
    }
    if (!witch.witchLowBlood && witch.hp < WITCH_RITUAL_LOW_HP && witch.hp > 0) {
      witch.witchLowBlood = true;
      this.endWitchRitual(witch);
      return;
    }
    if (witch.witchLowBlood && witch.hp >= WITCH_RITUAL_RECOVER_HP) witch.witchLowBlood = false;
    witch.witchBrewActive = !witch.witchLowBlood;
  }

  /**
   * Ritual over (turned off or interrupted): its WITCH_RITUAL_COOLDOWN_SEC cooldown starts
   * now, like Iron Hide's after it drops.
   */
  private endWitchRitual(witch: FighterState): void {
    if (!witch.witchChanneling) return;
    witch.witchChanneling = false;
    witch.witchBrewActive = false;
    // Ended above the line: the next Ritual starts fresh. Ended under it: still out of blood.
    if (witch.hp >= WITCH_RITUAL_LOW_HP) witch.witchLowBlood = false;
    witch.witchTickTimer = 0;
    witch.witchRitualTime = 0;
    witch.ultCooldown = WITCH_RITUAL_COOLDOWN_SEC;
    this.emit({
      type: 'skill',
      team: witch.team,
      warriorId: witch.warriorId,
      skillId: 'witch_ritual_end',
      x: witch.x,
      z: witch.z,
    });
  }

  /**
   * Witch every tick while the Ritual runs. No regen in the casting Ritual (dropping under
   * WITCH_RITUAL_LOW_HP ends it, see syncWitchBlood); a healing Ritual (started out of blood)
   * regenerates WITCH_RITUAL_LOW_REGEN_HP every WITCH_RITUAL_LOW_REGEN_SEC until it has refilled
   * her to WITCH_RITUAL_RECOVER_HP, then carries on as the casting Ritual.
   */
  private updateWitchRitual(witch: FighterState, dt: number): void {
    if (witch.hp <= 0 || !witch.witchChanneling) return;
    // The tick timer only paces the visual pulse
    witch.witchRitualTime += dt;
    witch.witchTickTimer = (witch.witchTickTimer + dt) % WITCH_RITUAL_DRAIN_SEC;
    // Regen only in a healing Ritual (out of blood: no casting, no cooldown cut), up to
    // WITCH_RITUAL_RECOVER_HP (the casting Ritual dropping under the line just ended instead)
    this.syncWitchBlood(witch);
    if (!witch.witchChanneling || !witch.witchLowBlood) {
      witch.witchRegenTimer = 0;
      return;
    }
    witch.witchRegenTimer += dt;
    if (witch.witchRegenTimer >= WITCH_RITUAL_LOW_REGEN_SEC - 1e-6) {
      witch.witchRegenTimer = 0;
      const healed = Math.min(WITCH_RITUAL_LOW_REGEN_HP, witch.maxHp - witch.hp);
      if (healed > 0) {
        witch.hp += healed;
        this.emit({ type: 'witch_heal', team: witch.team, x: witch.x, z: witch.z, amount: healed, label: 'RITUAL' });
      }
      this.syncWitchBlood(witch);
    }
  }

  private tryUseUltimate(fighter: FighterState): void {
    const warrior = getWarriorDefinition(fighter.warriorId);
    if (fighter.ultCooldown > 0 || fighter.demzoGulpingSunray || isUltActive(fighter, warrior)) return;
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

      if (proj.isStuckSword) {
        // Planted sword: a 2.5s ground hazard
        proj.groundTimer = (proj.groundTimer ?? 0) - dt;
        if (proj.groundTimer <= 0) continue;
      } else {
        // Shrunk past the burn threshold by a Solar Wind: burned up, gone
        if (this.applySolarWind(proj, dt)) continue;
        if (proj.homingPhase) this.steerHoming(proj, dt);
        else if (proj.seeking) this.steerSeeking(proj, dt);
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

        // Sacred Sword plants itself just past the far baseline
        if (proj.isSword && Math.abs(proj.z) >= GK_SWORD_STICK_Z && Math.sign(proj.z) === Math.sign(proj.vz)) {
          proj.z = Math.sign(proj.z) * GK_SWORD_STICK_Z;
          proj.vx = 0;
          proj.vz = 0;
          proj.isStuckSword = true;
          proj.groundTimer = GK_SWORD_GROUND_SEC;
          // Planted: only the 5 dps hazard is left (the 10-dmg flight hit is spent)
          proj.damage = GK_SWORD_TICK_DAMAGE;
          this.emit({ type: 'sword_stuck', team: proj.ownerTeam, x: proj.x, z: proj.z });
        }
      }

      if (Math.abs(proj.z) > ARENA_HALF_LENGTH + 0.85 || Math.abs(proj.x) > ARENA_HALF_WIDTH + 1.2) {
        continue;
      }

      const targetTeam: Team = proj.ownerTeam === 0 ? 1 : 0;
      const target = this.state.fighters[targetTeam];

      if (proj.isStealthEyeball) this.updateEyeballStealth(proj, target, dt);

      // An enemy Winion bodyguards its Witch: it absorbs the first BASIC attack that touches
      // it and dies (balls, Hex Bolts...). Ultimate-class shots (Hellfire, a raging Boar's
      // boulder) and Winion-tough ones (the Sacred Sword, the Homing Ball) kill each Winion they
      // touch, halve their damage and size on the 1st kill and are absorbed by the 2nd.
      let absorbed = false;
      for (const guard of this.state.winions) {
        if (!guard.active || guard.ownerTeam !== targetTeam) continue;
        if (!this.projectileTouches(proj, guard.x, guard.z, guard.radius)) continue;
        this.killWinion(guard);
        if (!proj.isUltimate && !proj.winionTough) {
          absorbed = true;
          break;
        }
        const killed = (proj.winionsDestroyed ?? 0) + 1;
        proj.winionsDestroyed = killed;
        if (killed >= ULT_WINION_ABSORB) {
          absorbed = true;
          break;
        }
        // Each Winion it survives halves the damage (once -> 1/2, twice -> absorbed); halves round up (5 -> 3)
        proj.damage = roundHalfUp(proj.damage * 0.5);
        // ...and shrinks the whole shot (width, depth and, in the render, height)
        proj.sizeMult = (proj.sizeMult ?? 1) * ULT_WINION_SHRINK_MULT;
        proj.radius *= ULT_WINION_SHRINK_MULT;
        if (proj.halfWidth !== undefined) proj.halfWidth *= ULT_WINION_SHRINK_MULT;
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

      // Armed Flick: bat the first flying projectile (Hellfire included) at the opponent
      if (target.tentacleFlickArmed && !proj.isStuckSword) {
        this.flickProjectile(proj, target);
        // The original caster can be burned right away
        if (proj.burnShared) attacker.hellfireTickTimer = 0;
        this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
        this.emit({ type: 'tentacle_deflect', team: target.team, x: proj.x, z: proj.z, kind: 'projectile' });
        activeProjectiles.push(proj);
        continue;
      }

      // Divine Aegis: parry the ball (Hellfire included) diagonally across the court; the
      // first hit starts a 2s window in which every ball is parried. Planted swords excepted.
      if (target.gkShieldUp && !proj.unblockableByShield && !proj.isStuckSword) {
        this.aegisParryProjectile(proj, target);
        // A parried Hellfire column can burn its caster right away
        if (proj.burnShared) attacker.hellfireTickTimer = 0;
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
        if (proj.burnShared) target.hellfireTickTimer = HELLFIRE_TICK_SEC;
        else proj.tickTimer = GK_SWORD_TICK_SEC;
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

  private syncHudSummary(): void {
    this.state.fightersHud = [
      buildFighterHud(this.state.fighters[0], this.state.fighters[1], this.state.projectiles, this.state.winions),
      buildFighterHud(this.state.fighters[1], this.state.fighters[0], this.state.projectiles, this.state.winions),
    ];
  }
}
