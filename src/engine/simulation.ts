import {
  ARENA_HALF_LENGTH,
  ARENA_HALF_WIDTH,
  HOMING_MAX_STEER_SPEED,
  HOMING_SLOW_SPEED,
  HOMING_SPEED,
  HOMING_STEER_ACCEL,
  HOMING_WINDOW_SEC,
  GK_DEFLECT_SPEED_MULT,
  GK_SWORD_GROUND_SEC,
  GK_SWORD_STICK_Z,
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
  POOP_MAX_SLOW,
  INK_BURST_DELAY_SEC,
  INK_GLOB_RADIUS,
  INK_GLOB_SPEED,
  INK_HIT_FLASH_SEC,
  INK_MAX_STACKS,
  SOS_MOVE_MULT,
  SUN_THORNS_DAMAGE,
  SUNRAY_PUSH_LOCK_SEC,
  SUNRAY_STEER_SPEED,
  SUNRAY_TICK_DAMAGE,
  SUNRAY_TICK_SEC,
  FLICK_ANIM_SEC,
  FLICK_BASE_DEG,
  FLICK_EDGE_DEG,
  FLICK_MAX_BOUNCES,
  FLICK_OFFSET_DEG,
  TENTACLE_DEFLECT_COOLDOWN_SEC,
  TENTACLE_DEFLECT_SPEED_MULT,
  TENTACLE_INK_BONUS,
  TENTACLE_SLAP_DAMAGE,
  TENTACLE_SLAP_HALF_WIDTH,
  TENTACLE_WHIP_APEX_SEC,
  CAT_LEAP_PEAK_HEIGHT,
  CLASSIC_ATTACK_COOLDOWN,
  CLASSIC_THROW_LOCKOUT,
  IRON_HIDE_BREAK_COOLDOWN_SEC,
  IRON_HIDE_BROKEN_SPEED_MULT,
  IRON_HIDE_REGEN_HP,
  IRON_HIDE_REGEN_SEC,
  IRON_HIDE_SPEED_MULT,
  TENTACLE_BLOCKED_STUN_SEC,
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
} from './constants';
import {
  type DamageType,
  type FighterHud,
  type FighterState,
  type FighterStatusType,
  type GameplayMode,
  type GameStateSnapshot,
  type ImpactEffectState,
  type MatchPhase,
  type OpponentChoice,
  type PlayerInput,
  type ProjectileEffect,
  type Projectile,
  type SimEvent,
  type Team,
} from './types';
import {
  DEFAULT_WARRIOR_ID,
  PLAYABLE_WARRIOR_IDS,
  getWarriorDefinition,
  isWarriorId,
} from './warriors/registry';
import { sunrayBeam, sunrayHitsBody } from './warriors/sunray';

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
    // Iron Hide (E toggle) starts lowered: the player raises it when they want it
    hideState: 'off',
    hideEnabled: false,
    poopStacks: 0,
    regenTimer: 0,
    sunThornsTimer: 0,
    sunrayTimer: 0,
    sunrayX: 0,
    sunrayTickTimer: 0,
    sunrayPushTimer: 0,
    inkStacks: 0,
    inkBurstRemaining: 0,
    inkBurstTimer: 0,
    tentacleWhipTimer: 0,
    tentacleWhipDuration: 0,
    tentacleWhipResolved: true,
    tentacleWhipHit: false,
    tentacleDeflectTimer: 0,
    tentacleFlickTimer: 0,
    tentacleFlickDir: 1,
    speedOfSoundTimer: 0,
    siphonStacks: 0,
    demzoDigestTimer: 0,
    demzoGrabTimer: 0,
    demzoGrabX: 0,
    demzoGrabZ: 0,
    demzoHellfireCastTimer: 0,
    hellfireTickTimer: 0,
    gkShieldUp: false,
    gkCastTimer: 0,
    gkHandActive: false,
    gkHandAge: 0,
    gkHandX: 0,
    gkHandZ: 0,
    gkHandEdge: 0,
    gkHandResolved: false,
    gkHandHit: false,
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
      stunned: 0,
    },
    hitsLanded: 0,
    dodgesCount: 0,
    damageDealt: 0,
  };
}

function cloneFighter(fighter: FighterState): FighterState {
  return {
    ...fighter,
    statuses: { ...fighter.statuses },
  };
}

/** God's Knight's single-sword rule: his sword is still flying or planted */
function hasSwordOut(team: Team, projectiles: readonly Projectile[]): boolean {
  for (const p of projectiles) if (p.swordOf === team) return true;
  return false;
}

function buildFighterHud(fighter: FighterState, projectiles: readonly Projectile[]): FighterHud {
  const warrior = getWarriorDefinition(fighter.warriorId);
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
    ultToggle: warrior.ultimate.kind === 'toggle',
    ultLeap: (warrior.ultimate.kind ?? 'leap') === 'leap',
    wIcon: warrior.secondary?.icon ?? '🧶',
    ultActive:
      (warrior.ultimate.kind ?? 'leap') === 'leap'
        ? fighter.jumpTimer > 0 || fighter.y > 0.05
        : warrior.ultimate.kind === 'toggle'
          ? fighter.hideState === 'up'
          : fighter.sunrayTimer > 0 ||
            fighter.speedOfSoundTimer > 0 ||
            fighter.gkCastTimer > 0 ||
            fighter.demzoHellfireCastTimer > 0 ||
            fighter.tentacleDeflectTimer > 0,
    hideState: fighter.hideState,
    poopStacks: fighter.poopStacks,
    regenerating:
      warrior.ultimate.kind === 'toggle' &&
      fighter.hideState !== 'up' &&
      fighter.hp > 0 &&
      fighter.hp < fighter.maxHp,
    sunThornsActive: fighter.sunThornsTimer > 0,
    sunrayActive: fighter.sunrayTimer > 0,
    sunrayX: fighter.sunrayX,
    inkStacks: fighter.inkStacks,
    speedOfSoundActive: fighter.speedOfSoundTimer > 0,
    siphonStacks: fighter.siphonStacks,
    digesting: fighter.demzoDigestTimer > 0,
    gkShieldUp: fighter.gkShieldUp,
    gkCasting: fighter.gkCastTimer > 0,
    gkSwordOut: warrior.id === 'gods_knight' && hasSwordOut(fighter.team, projectiles),
    hellfireCasting: fighter.demzoHellfireCastTimer > 0,
    tentacleDeflecting: fighter.tentacleDeflectTimer > 0,
    tentacleOut: fighter.tentacleWhipTimer > 0,
    stunned: fighter.statuses.stunned > 0,
    qName: warrior.primary?.shortLabel ?? 'Toss',
    hasSecondary: warrior.secondary !== undefined,
    wName: warrior.secondary?.name ?? 'Quick',
    wShortLabel: warrior.secondary?.shortLabel ?? 'QUICK',
    wMaxCooldown: warrior.secondary?.maxCooldown ?? CLASSIC_ATTACK_COOLDOWN,
    qMaxCooldown: warrior.secondary ? fighter.attackInterval : CLASSIC_ATTACK_COOLDOWN,
    isAirborne: fighter.jumpTimer > 0 || fighter.y > 0.05,
    attackProgress:
      fighter.attackInterval > 0
        ? clamp(1 - fighter.attackTimer / fighter.attackInterval, 0, 1)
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
    fightersHud: [buildFighterHud(f0, source.projectiles), buildFighterHud(f1, source.projectiles)],
    projectiles: source.projectiles.map((p) => ({ ...p })),
    impacts: source.impacts.map((imp) => ({ ...imp })),
  };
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
      fightersHud: [buildFighterHud(f0, []), buildFighterHud(f1, [])],
      projectiles: [],
      impacts: [],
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

  /** Lets warrior kits announce skill events (VFX / SFX / popups) */
  public emitEvent(event: SimEvent): void {
    this.emit(event);
  }

  public getOpponent(fighter: FighterState): FighterState {
    return this.state.fighters[fighter.team === 0 ? 1 : 0];
  }

  public isInvulnerable(fighter: FighterState): boolean {
    return fighter.statuses.invulnerable > 0 || fighter.jumpTimer > 0;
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

  /** Restores authoritative match state from a serialized snapshot */
  public applySnapshot(snapshot: GameStateSnapshot): void {
    this.state = cloneSnapshot(snapshot);
  }

  /** Applies or extends a timed status effect on a fighter */
  public applyStatus(
    fighter: FighterState,
    status: FighterStatusType,
    durationSec: number,
  ): void {
    fighter.statuses[status] = Math.max(fighter.statuses[status], durationSec);
  }

  /**
   * Shared auto-attack projectile spawner used by every warrior's attack cycle
   * (and Cat's Double Paw follow-up). Identical hitbox, speed, and damage.
   */
  public spawnStandardAttack(fighter: FighterState): Projectile {
    return this.spawnProjectile(fighter, {});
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
      isZeroDamageInk?: boolean;
      /** Box hitbox half-width on x (radius is then the half-depth) */
      halfWidth?: number;
      /** Fixed sideways drift (Hellfire spread); ignored when aimX is given */
      vx?: number;
      damageType?: DamageType;
      stunOnHit?: number;
      pierce?: boolean;
      burnShared?: boolean;
      unblockableByShield?: boolean;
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
      const travelSec = Math.max(0.2, Math.abs(opponent.z - spawnZ) / speed);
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
    if (opts.isZeroDamageInk) projectile.isZeroDamageInk = true;
    if (opts.halfWidth) projectile.halfWidth = opts.halfWidth;
    if (opts.stunOnHit) projectile.stunOnHit = opts.stunOnHit;
    if (opts.pierce) {
      projectile.pierce = true;
      projectile.tickTimer = 0;
    }
    if (opts.burnShared) projectile.burnShared = true;
    if (opts.unblockableByShield) projectile.unblockableByShield = true;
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

  /** True while this fighter's Sacred Sword is in flight or planted (single-sword rule) */
  public hasSwordOut(fighter: FighterState): boolean {
    return hasSwordOut(fighter.team, this.state.projectiles);
  }

  /** Stuns a fighter and announces it (popup / VFX) */
  public stun(target: FighterState, durationSec: number, x: number, z: number): void {
    this.applyStatus(target, 'stunned', durationSec);
    target.vx = 0;
    // A stunned Sun loses concentration: the Sunray stops at once
    if (target.sunrayTimer > 0) {
      target.sunrayTimer = 0;
      target.sunrayTickTimer = 0;
    }
    this.emit({ type: 'stun', team: target.team, x, z, duration: durationSec });
  }

  /** Hentopius Ink Spit glob: 0 HP damage, adds one ink stack on hit */
  public spawnInkGlob(fighter: FighterState): Projectile {
    return this.spawnProjectile(fighter, {
      damage: 0,
      speed: INK_GLOB_SPEED,
      radius: INK_GLOB_RADIUS,
      visualType: 'hentopius_ink',
      isZeroDamageInk: true,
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

    // 1. Update fighter timers, jump arcs, movement, and auto-attacks, and the ultimate
    for (const team of [0, 1] as const) {
      const fighter = this.state.fighters[team];
      const input = inputs[team];

      this.updateFighterTimersAndJump(fighter, dt);
      const warrior = getWarriorDefinition(fighter.warriorId);

      // Skill locks: Sunray channel / Demzo digesting / God's Knight casting root the
      // fighter; digesting also blocks Q + E, casting blocks Q + W (+ E, already on CD)
      const channeling = fighter.sunrayTimer > 0;
      const digesting = fighter.demzoDigestTimer > 0;
      const casting = fighter.gkCastTimer > 0;
      const stunned = fighter.statuses.stunned > 0;
      const rooted = fighter.demzoHellfireCastTimer > 0 || fighter.knockbackTimer > 0;
      if (channeling) {
        // moveX steers the beam lane instead of Sun (not while it is slapped away)
        fighter.vx = 0;
        if (fighter.sunrayPushTimer <= 0) fighter.sunrayX = clamp(
          fighter.sunrayX + clamp(input.moveX, -1, 1) * SUNRAY_STEER_SPEED * dt,
          PLAYER_MIN_X,
          PLAYER_MAX_X,
        );
      } else if (!stunned && !digesting && !casting && !rooted) {
        const clampedMoveX = clamp(input.moveX, -1, 1);
        fighter.vx = clampedMoveX * fighter.moveSpeed;
        fighter.x = clamp(
          fighter.x + fighter.vx * dt,
          PLAYER_MIN_X,
          PLAYER_MAX_X,
        );
      } else {
        fighter.vx = 0;
      }

      if (!stunned && !channeling) {
        const qBlocked =
          digesting || casting || (warrior.canPrimary !== undefined && !warrior.canPrimary(fighter, this));
        const wBlocked = digesting || casting;
        if (this.gameplayMode === 'classic') {
          if (fighter.queuedThrow && fighter.throwLockout <= 0) {
            const queued = fighter.queuedThrow;
            fighter.queuedThrow = null;
            if (queued === 'q' ? !qBlocked : !wBlocked) this.tryManualThrow(fighter, queued);
          }
          if (input.q && !qBlocked) this.tryManualThrow(fighter, 'q');
          if (input.w && !wBlocked) this.tryManualThrow(fighter, 'w');
        } else {
          this.tickAutoAttack(fighter, dt, qBlocked, wBlocked);
        }
        if (warrior.ultimate.kind === 'toggle') {
          // One flip per press (Iron Hide), never blocked by its own cooldown
          if (input.ult && !fighter.ultWasDown && !digesting && !casting) {
            warrior.onUseUltimate(fighter, this);
          }
        } else if (input.ult && !digesting && !casting) {
          this.tryUseUltimate(fighter);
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

    // 2. Advance projectiles & resolve collisions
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

  private updateFighterTimersAndJump(fighter: FighterState, dt: number): void {
    fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
    fighter.throwAnimTimer = Math.max(0, fighter.throwAnimTimer - dt);
    fighter.ultCooldown = Math.max(0, fighter.ultCooldown - dt);
    fighter.qCooldown = Math.max(0, fighter.qCooldown - dt);
    fighter.wCooldown = Math.max(0, fighter.wCooldown - dt);
    fighter.demzoDigestTimer = Math.max(0, fighter.demzoDigestTimer - dt);
    fighter.demzoGrabTimer = Math.max(0, fighter.demzoGrabTimer - dt);
    fighter.hellfireTickTimer = Math.max(0, fighter.hellfireTickTimer - dt);
    fighter.gkCastTimer = Math.max(0, fighter.gkCastTimer - dt);
    fighter.demzoHellfireCastTimer = Math.max(0, fighter.demzoHellfireCastTimer - dt);
    fighter.sunrayPushTimer = Math.max(0, fighter.sunrayPushTimer - dt);
    fighter.tentacleFlickTimer = Math.max(0, fighter.tentacleFlickTimer - dt);
    if (fighter.knockbackTimer > 0) this.updateKnockback(fighter, dt);

    // Iron Hide reforms once its E break cooldown ends (unless toggled off)
    if (fighter.hideState === 'broken' && fighter.ultCooldown <= 0) {
      fighter.hideState = fighter.hideEnabled ? 'up' : 'off';
      if (fighter.hideState === 'up') this.notifyHide(fighter, true);
    }
    // Boar: 1 HP per second whenever Iron Hide is not up (toggled off or broken)
    if (
      getWarriorDefinition(fighter.warriorId).ultimate.kind === 'toggle' &&
      fighter.hideState !== 'up' &&
      fighter.hp > 0 &&
      fighter.hp < fighter.maxHp
    ) {
      fighter.regenTimer += dt;
      if (fighter.regenTimer >= IRON_HIDE_REGEN_SEC - 1e-6) {
        fighter.regenTimer -= IRON_HIDE_REGEN_SEC;
        fighter.hp = Math.min(fighter.maxHp, fighter.hp + IRON_HIDE_REGEN_HP);
        this.emit({ type: 'regen', team: fighter.team, x: fighter.x, z: fighter.z, amount: IRON_HIDE_REGEN_HP });
      }
    } else {
      fighter.regenTimer = 0;
    }
    // Movement speed: Iron Hide slows, a broken hide slows more, Poop stacks last all match
    const hideMult =
      fighter.hideState === 'up'
        ? IRON_HIDE_SPEED_MULT
        : fighter.hideState === 'broken'
          ? IRON_HIDE_BROKEN_SPEED_MULT
          : 1;
    fighter.moveSpeed =
      getWarriorDefinition(fighter.warriorId).baseMoveSpeed *
      hideMult *
      (fighter.speedOfSoundTimer > 0 ? SOS_MOVE_MULT : 1) *
      (1 - Math.min(POOP_MAX_SLOW, POOP_SLOW_PER_STACK * fighter.poopStacks));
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
   * Timed warrior skill states that run in both modes: Sun Star thorns,
   * Sunray damage ticks, Ink Spit follow-up globs, Speed of Sound expiry.
   */
  private updateWarriorEffects(fighter: FighterState, dt: number): void {
    fighter.sunThornsTimer = Math.max(0, fighter.sunThornsTimer - dt);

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
      if (!fighter.tentacleWhipResolved && elapsed >= TENTACLE_WHIP_APEX_SEC - 1e-6) {
        fighter.tentacleWhipResolved = true;
        this.resolveTentacleSlap(fighter);
        if (this.state.status !== 'playing') return;
      }
      // The slap cooldown only starts once the tentacle is back home
      if (fighter.tentacleWhipTimer <= 0) {
        fighter.attackTimer = fighter.attackInterval;
        fighter.qCooldown = fighter.attackInterval;
      }
    }

    if (fighter.tentacleDeflectTimer > 0) {
      fighter.tentacleDeflectTimer -= dt;
      if (fighter.tentacleDeflectTimer <= 1e-6) this.endTentacleDeflect(fighter);
    }

    if (fighter.speedOfSoundTimer > 0) {
      fighter.speedOfSoundTimer -= dt;
      if (fighter.speedOfSoundTimer <= 0) {
        // Supersonic over: back to the normal Q rhythm, with Q ready right away
        fighter.speedOfSoundTimer = 0;
        fighter.attackInterval = getWarriorDefinition(fighter.warriorId).attackInterval;
        fighter.attackTimer = 0;
        fighter.qCooldown = 0;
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

    if (fighter.sunrayTimer > 0) {
      this.checkSunrayDeflect(fighter);
      fighter.sunrayTimer -= dt;
      fighter.sunrayTickTimer -= dt;
      if (fighter.sunrayTickTimer <= 1e-6) {
        fighter.sunrayTickTimer += SUNRAY_TICK_SEC;
        this.sunrayTick(fighter);
      }
      if (fighter.sunrayTimer <= 1e-6) {
        fighter.sunrayTimer = 0;
        fighter.sunrayTickTimer = 0;
      }
    }
  }

  /**
   * Hentopius Q apex: the tentacle slams the far baseline in his live lane.
   * 15 dmg + 5 per ink stack (stacks are wiped).
   */
  private resolveTentacleSlap(hen: FighterState): void {
    const target = this.getOpponent(hen);
    let hit = false;
    let damage = 0;
    if (Math.abs(target.x - hen.x) <= TENTACLE_SLAP_HALF_WIDTH + target.radius) {
      if (this.isInvulnerable(target)) {
        target.dodgesCount += 1;
        this.emit({ type: 'dodge', team: target.team, warriorId: target.warriorId, x: target.x, z: target.z });
      } else if (target.gkShieldUp || target.tentacleDeflectTimer > 0) {
        // Blocked by Divine Aegis / flicked by an enemy Hentopius: the slapper is stunned
        this.blockTentacleSlap(hen, target);
      } else if (target.hideState === 'up') {
        this.breakHide(target, target.x, target.z);
      } else {
        hit = true;
        damage = TENTACLE_SLAP_DAMAGE + TENTACLE_INK_BONUS * target.inkStacks;
      }
    }
    hen.tentacleWhipHit = hit;
    this.emit({ type: 'tentacle_slap', team: hen.team, x: hen.x, z: target.z, hit, damage });
    if (!hit) return;
    target.inkStacks = 0;
    this.dealDamage(hen, target, damage, 'standard', target.x, target.z, true);
    this.applyThorns(hen, target, damage);
  }

  /** An enemy Divine Aegis or Flick stops the slap; the shield / stance is spent and Hentopius is stunned */
  private blockTentacleSlap(hen: FighterState, target: FighterState): void {
    if (target.gkShieldUp) {
      target.gkShieldUp = false;
      target.wCooldown = GK_AEGIS_COOLDOWN_SEC;
      this.emit({ type: 'shield_deflect', team: target.team, x: target.x, z: target.z });
    } else {
      target.tentacleFlickDir = hen.x >= target.x ? 1 : -1;
      target.tentacleFlickTimer = FLICK_ANIM_SEC;
      this.endTentacleDeflect(target);
      this.emit({ type: 'tentacle_deflect', team: target.team, x: target.x, z: target.z, kind: 'projectile' });
    }
    this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
    this.stun(hen, TENTACLE_BLOCKED_STUN_SEC, hen.x, hen.z);
  }

  /**
   * Flick: bat a projectile away at a diagonal angle (not straight back). The angle
   * depends on where Hentopius stands; the ball then ricochets off the side walls.
   */
  private flickProjectile(proj: Projectile, hen: FighterState): void {
    const speed = Math.hypot(proj.vx, proj.vz) * TENTACLE_DEFLECT_SPEED_MULT;
    const dirZ = proj.vz >= 0 ? 1 : -1;
    const edgeness = Math.min(1, Math.abs(hen.x) / PLAYER_MAX_X);
    const offset = clamp(proj.x - hen.x, -1, 1);
    const angle =
      ((FLICK_BASE_DEG + FLICK_EDGE_DEG * edgeness + Math.abs(offset) * FLICK_OFFSET_DEG) * Math.PI) / 180;
    // Cross the court: flick toward the side opposite the one Hentopius stands on
    // (dead center: toward the side the ball struck)
    const side = hen.x > 0.6 ? -1 : hen.x < -0.6 ? 1 : offset >= 0 ? 1 : -1;
    proj.ownerTeam = hen.team;
    proj.vz = -dirZ * speed * Math.cos(angle);
    proj.vx = side * speed * Math.sin(angle);
    proj.dodgedBy = undefined;
    proj.homingPhase = undefined;
    proj.homingTimer = undefined;
    proj.flickBounces = FLICK_MAX_BOUNCES;
    proj.flickedAt = proj.age;
    if (proj.tickTimer !== undefined) proj.tickTimer = 0;
    hen.tentacleFlickDir = side;
    hen.tentacleFlickTimer = FLICK_ANIM_SEC;
  }

  /** Tentacle Deflect stance is over (timed out or used): start its 2s cooldown */
  private endTentacleDeflect(hen: FighterState): void {
    hen.tentacleDeflectTimer = 0;
    hen.ultCooldown = TENTACLE_DEFLECT_COOLDOWN_SEC;
  }

  /**
   * An enemy Sunray that touches a Flicking Hentopius or a God's Knight with the Divine
   * Aegis up is blocked: the beam is shoved to the far edge, away from the blocker (it
   * never turns back on Sun), and the stance / shield is spent.
   */
  private checkSunrayDeflect(sun: FighterState): void {
    const foe = this.getOpponent(sun);
    const flicking = foe.tentacleDeflectTimer > 0;
    if ((!flicking && !foe.gkShieldUp) || sun.sunrayPushTimer > 0) return;
    if (!sunrayHitsBody(sunrayBeam(sun.x, sun.z, sun.facingZ, sun.sunrayX), foe.x, foe.z, foe.radius)) return;
    sun.sunrayX = foe.x >= 0 ? PLAYER_MIN_X : PLAYER_MAX_X;
    sun.sunrayPushTimer = SUNRAY_PUSH_LOCK_SEC;
    if (flicking) {
      foe.tentacleFlickDir = sun.sunrayX >= foe.x ? 1 : -1;
      foe.tentacleFlickTimer = FLICK_ANIM_SEC;
      this.endTentacleDeflect(foe);
      this.emit({ type: 'tentacle_deflect', team: foe.team, x: foe.x, z: foe.z, kind: 'sunray' });
    } else {
      foe.gkShieldUp = false;
      foe.wCooldown = GK_AEGIS_COOLDOWN_SEC;
      this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
      this.emit({ type: 'shield_deflect', team: foe.team, x: foe.x, z: foe.z, kind: 'sunray' });
    }
  }

  /** Sun Star thorns: a fixed 5 back at the attacker per damaging hit */
  private applyThorns(attacker: FighterState, target: FighterState, damage: number): void {
    if (damage <= 0 || target.sunThornsTimer <= 0 || this.state.status !== 'playing') return;
    this.emit({
      type: 'thorns_reflect',
      attacker: attacker.team,
      target: target.team,
      x: attacker.x,
      z: attacker.z,
      damage: SUN_THORNS_DAMAGE,
    });
    this.dealDamage(target, attacker, SUN_THORNS_DAMAGE, 'standard', attacker.x, attacker.z, false);
  }

  /** One Sunray damage tick down the beam lane (full court length) */
  private sunrayTick(sun: FighterState): void {
    const target = this.getOpponent(sun);
    if (this.isInvulnerable(target)) return;
    // The hitbox is the drawn beam itself (angled capsule, tip included)
    const beam = sunrayBeam(sun.x, sun.z, sun.facingZ, sun.sunrayX);
    if (!sunrayHitsBody(beam, target.x, target.z, target.radius)) return;
    if (target.hideState === 'up') {
      this.breakHide(target, target.x, target.z);
      return;
    }
    this.dealDamage(sun, target, SUNRAY_TICK_DAMAGE, 'lingering', target.x, target.z, true);
  }

  /** Iron Hide absorbs one hit, then shatters (reforms when its E cooldown ends) */
  private breakHide(target: FighterState, x: number, z: number): void {
    target.hideState = 'broken';
    target.ultCooldown = IRON_HIDE_BREAK_COOLDOWN_SEC;
    this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
    this.emit({ type: 'block', team: target.team, warriorId: target.warriorId, x, z });
  }

  /** God's Knight E: starts the cast lock and drops the hand on the opponent's baseline */
  public startGodsHand(gk: FighterState): void {
    const opponent = this.getOpponent(gk);
    const targetX = gk.x;
    gk.gkCastTimer = GODS_HAND_CAST_SEC;
    gk.vx = 0;
    gk.gkHandActive = true;
    gk.gkHandAge = 0;
    gk.gkHandEdge = Math.abs(targetX) < GODS_HAND_EDGE_X ? 0 : targetX < 0 ? -1 : 1;
    // Center: slam at his x. Edge: a sideways punch landing at +-3.4
    gk.gkHandX = gk.gkHandEdge === 0 ? targetX : gk.gkHandEdge * GODS_HAND_PUNCH_X;
    gk.gkHandZ = opponent.team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z;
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
        ? Math.abs(target.x - gk.gkHandX) <= GODS_HAND_PUNCH_HALF_WIDTH + target.radius
        : Math.hypot(target.x - gk.gkHandX, target.z - gk.gkHandZ) <= GODS_HAND_RADIUS + target.radius;
    let hit = false;
    if (inReach) {
      if (this.isInvulnerable(target)) {
        target.dodgesCount += 1;
        this.emit({ type: 'dodge', team: target.team, warriorId: target.warriorId, x: target.x, z: target.z });
      } else if (target.hideState === 'up') {
        this.breakHide(target, target.x, target.z);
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
    if (edge !== 0) {
      target.knockbackFromX = target.x;
      target.knockbackTargetX = edge < 0 ? GODS_HAND_THROW_X : -GODS_HAND_THROW_X;
      target.knockbackTimer = GODS_HAND_THROW_SEC;
    }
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
      this.state.status = 'ko';
      this.state.winner = attacker.team;
      this.emitKo(attacker.team);
    }
    return dealt;
  }

  /** Fastboy Homing Ball flight: straight -> midline surge + homing -> slow drift */
  private steerHoming(proj: Projectile, dt: number): void {
    const dir = proj.vz < 0 ? -1 : 1;
    if (proj.homingPhase === 'pre_midline') {
      const crossed = dir < 0 ? proj.z <= 0 : proj.z >= 0;
      if (!crossed) return;
      proj.homingPhase = 'homing';
      proj.homingTimer = HOMING_WINDOW_SEC;
      proj.vz = dir * HOMING_SPEED;
    }
    if (proj.homingPhase === 'homing') {
      const target = this.state.fighters[proj.ownerTeam === 0 ? 1 : 0];
      // Aim to arrive on the target's current x by the time the ball reaches its z
      const timeToReach = Math.max(0.08, Math.abs(target.z - proj.z) / Math.abs(proj.vz));
      const desiredVx = clamp(
        (target.x - proj.x) / timeToReach,
        -HOMING_MAX_STEER_SPEED,
        HOMING_MAX_STEER_SPEED,
      );
      const maxDelta = HOMING_STEER_ACCEL * dt;
      proj.vx += clamp(desiredVx - proj.vx, -maxDelta, maxDelta);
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
      fighter.wCooldown = warrior.secondary.maxCooldown;
    }

    // A blocked Q holds its timer at 0 and fires the moment it unlocks
    if (qBlocked) {
      fighter.attackTimer = Math.max(0, fighter.attackTimer - dt);
      return;
    }
    fighter.attackTimer -= dt;
    if (fighter.attackTimer <= 0) {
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
      fighter.wCooldown = warrior.secondary.maxCooldown;
    } else {
      if (warrior.onPrimary) warrior.onPrimary(fighter, this);
      else this.spawnStandardAttack(fighter);
      const cooldown = warrior.secondary ? fighter.attackInterval : CLASSIC_ATTACK_COOLDOWN;
      if (slot === 'q') fighter.qCooldown = cooldown;
      else fighter.wCooldown = cooldown;
    }
    fighter.throwLockout = CLASSIC_THROW_LOCKOUT;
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

  private tryUseUltimate(fighter: FighterState): void {
    if (fighter.statuses.stunned > 0) return;
    const warrior = getWarriorDefinition(fighter.warriorId);
    if (fighter.ultCooldown > 0) return;
    if (warrior.onUseUltimate(fighter, this)) {
      fighter.ultCooldown = fighter.ultMaxCooldown;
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
        if (proj.homingPhase) this.steerHoming(proj, dt);
        proj.x += proj.vx * dt;
        if (proj.homingPhase) {
          proj.x = clamp(proj.x, -ARENA_HALF_WIDTH + proj.radius, ARENA_HALF_WIDTH - proj.radius);
        }
        proj.z += proj.vz * dt;
        // Flicked balls ricochet off the side walls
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
          this.emit({ type: 'sword_stuck', team: proj.ownerTeam, x: proj.x, z: proj.z });
        }
      }

      if (Math.abs(proj.z) > ARENA_HALF_LENGTH + 0.85 || Math.abs(proj.x) > ARENA_HALF_WIDTH + 1.2) {
        continue;
      }

      const targetTeam: Team = proj.ownerTeam === 0 ? 1 : 0;
      const target = this.state.fighters[targetTeam];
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

      // Tentacle Deflect: bat any flying projectile (Hellfire included) straight back
      if (target.tentacleDeflectTimer > 0 && !proj.isStuckSword) {
        this.flickProjectile(proj, target);
        // The original caster can be burned right away
        if (proj.burnShared) attacker.hellfireTickTimer = 0;
        this.endTentacleDeflect(target);
        this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
        this.emit({ type: 'tentacle_deflect', team: target.team, x: proj.x, z: proj.z, kind: 'projectile' });
        activeProjectiles.push(proj);
        continue;
      }

      // Divine Aegis: bat the ball back (Hellfire included) at 1.25x speed in a straight line; planted swords excepted
      if (target.gkShieldUp && !proj.unblockableByShield && !proj.isStuckSword) {
        proj.ownerTeam = target.team;
        proj.vz = -proj.vz * GK_DEFLECT_SPEED_MULT;
        proj.dodgedBy = undefined;
        if (proj.tickTimer !== undefined) proj.tickTimer = 0;
        // A blocked Hellfire column can burn its caster right away
        if (proj.burnShared) attacker.hellfireTickTimer = 0;
        target.gkShieldUp = false;
        target.wCooldown = GK_AEGIS_COOLDOWN_SEC;
        this.state.hitstopTimer = Math.max(this.state.hitstopTimer, HITSTOP_HIT_SEC);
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

      // Iron Hide: negates this projectile (a persistent one rolls on), then shatters
      if (target.hideState === 'up') {
        this.breakHide(target, proj.x, proj.z);
        continue;
      }

      // Ink Spit glob: no HP damage, stacks ink for Tentacle Slap
      if (proj.isZeroDamageInk) {
        target.inkStacks = Math.min(INK_MAX_STACKS, target.inkStacks + 1);
        target.hitFlashTimer = Math.max(target.hitFlashTimer, INK_HIT_FLASH_SEC);
        attacker.hitsLanded += 1;
        this.emit({
          type: 'ink_stack',
          target: target.team,
          x: target.x,
          z: target.z,
          stacks: target.inkStacks,
        });
        continue;
      }

      let damage = proj.damage;
      // Flick cashes in the target Ink stacks: +5 each, then they are wiped
      if (proj.flickedAt !== undefined && target.inkStacks > 0) {
        damage += TENTACLE_INK_BONUS * target.inkStacks;
        target.inkStacks = 0;
      }
      if (proj.effect === 'poop') {
        target.poopStacks = Math.min(POOP_MAX_STACKS, target.poopStacks + 1);
      }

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

      if (proj.stunOnHit && this.state.status === 'playing') {
        this.stun(target, proj.stunOnHit, target.x, target.z);
      }

      // Sun Star thorns: every damaging enemy ball (or persistent tick) deals a fixed 5 back
      this.applyThorns(attacker, target, damage);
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
      buildFighterHud(this.state.fighters[0], this.state.projectiles),
      buildFighterHud(this.state.fighters[1], this.state.projectiles),
    ];
  }
}
