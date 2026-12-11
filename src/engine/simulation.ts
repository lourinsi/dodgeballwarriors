import {
  ARENA_HALF_LENGTH,
  CAT_LEAP_PEAK_HEIGHT,
  COUNTDOWN_SEC,
  FIGHTER_MAX_ULT_CHARGE,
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
  ULT_CHARGE_ON_DAMAGE_TAKEN,
  ULT_CHARGE_ON_HIT,
  ULT_CHARGE_ON_THROW,
} from './constants';
import {
  SKILL_SLOTS,
  type FighterHud,
  type FighterSkills,
  type FighterState,
  type FighterStatusType,
  type GameStateSnapshot,
  type ImpactEffectState,
  type MatchPhase,
  type PlayerInput,
  type Projectile,
  type SimEvent,
  type SkillSlot,
  type Team,
  type WarriorDefinition,
} from './types';
import {
  DEFAULT_WARRIOR_ID,
  getWarriorDefinition,
} from './warriors/registry';

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** 3, 2, 1 beat for the remaining countdown seconds */
function countdownBeat(secondsLeft: number): number {
  return clamp(Math.ceil(secondsLeft / (COUNTDOWN_SEC / 3) - 1e-6), 1, 3);
}

function createInitialSkills(warrior: WarriorDefinition): FighterSkills {
  return {
    q: {
      cooldown: 0,
      maxCooldown: warrior.skills.q.maxCooldown,
      activeTimer: 0,
      unlocked: true,
    },
    w: {
      cooldown: 0,
      maxCooldown: warrior.skills.w.maxCooldown,
      activeTimer: 0,
      unlocked: true,
    },
    e: {
      cooldown: 0,
      maxCooldown: warrior.skills.e.maxCooldown,
      activeTimer: 0,
      unlocked: true,
    },
    r: {
      cooldown: 0,
      maxCooldown: warrior.skills.r.maxCooldown,
      activeTimer: 0,
      unlocked: true,
    },
  };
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
    throwLockout: 0,
    queuedThrowSlot: null,
    throwHand: 1,
    ultCharge: 0,
    maxUltCharge: FIGHTER_MAX_ULT_CHARGE,
    hitFlashTimer: 0,
    throwAnimTimer: 0,
    statuses: {
      invulnerable: 0,
      stunned: 0,
    },
    skills: createInitialSkills(warrior),
    hitsLanded: 0,
    dodgesCount: 0,
    damageDealt: 0,
  };
}

function cloneSkills(skills: FighterSkills): FighterSkills {
  return {
    q: { ...skills.q },
    w: { ...skills.w },
    e: { ...skills.e },
    r: { ...skills.r },
  };
}

function cloneFighter(fighter: FighterState): FighterState {
  return {
    ...fighter,
    statuses: { ...fighter.statuses },
    skills: cloneSkills(fighter.skills),
  };
}

function buildFighterHud(fighter: FighterState): FighterHud {
  const warrior = getWarriorDefinition(fighter.warriorId);
  return {
    team: fighter.team,
    warriorId: warrior.id,
    warriorName: warrior.name,
    hp: fighter.hp,
    maxHp: fighter.maxHp,
    ultCharge: fighter.ultCharge,
    maxUltCharge: fighter.maxUltCharge,
    isAirborne: fighter.jumpTimer > 0 || fighter.y > 0.05,
    tauntText: fighter.tauntText,
    tauntTimer: fighter.tauntTimer,
    skills: cloneSkills(fighter.skills),
    skillMeta: warrior.skills,
  };
}

function cloneSnapshot(source: GameStateSnapshot): GameStateSnapshot {
  const f0 = cloneFighter(source.fighters[0]);
  const f1 = cloneFighter(source.fighters[1]);
  return {
    tick: source.tick,
    phase: source.phase,
    countdownTimer: source.countdownTimer,
    timeRemaining: source.timeRemaining,
    status: source.status,
    winner: source.winner,
    nextEntityId: source.nextEntityId,
    hitstopTimer: source.hitstopTimer,
    fighters: [f0, f1],
    fightersHud: [buildFighterHud(f0), buildFighterHud(f1)],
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
      countdownTimer: COUNTDOWN_SEC,
      timeRemaining: MATCH_DURATION_SEC,
      status: 'playing',
      winner: null,
      nextEntityId: 1,
      hitstopTimer: 0,
      fighters: [f0, f1],
      fightersHud: [buildFighterHud(f0), buildFighterHud(f1)],
      projectiles: [],
      impacts: [],
    };
  }

  /**
   * Fully resets HP, cooldowns, statuses, projectiles, impacts, hitstop,
   * stats and the event buffer. Defaults to a fresh 'countdown' phase.
   */
  public reset(warriorIds?: [string, string], phase: MatchPhase = 'countdown'): void {
    if (warriorIds) {
      this.warriorIds = warriorIds;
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
   * Shared Standard Attack projectile spawner used by every warrior's Q
   * (and Cat's W Quick Paw). Identical hitbox, speed, and damage across all warriors.
   */
  public spawnStandardAttack(
    fighter: FighterState,
    slot: SkillSlot = 'q',
  ): Projectile {
    const warrior = getWarriorDefinition(fighter.warriorId);

    fighter.throwAnimTimer = THROW_ANIM_DURATION_SEC;
    fighter.throwHand = fighter.throwHand === 1 ? -1 : 1;
    fighter.ultCharge = Math.min(
      fighter.maxUltCharge,
      fighter.ultCharge + ULT_CHARGE_ON_THROW,
    );

    const lateralHandOffset = fighter.throwHand * 0.16;
    const spawnX = clamp(
      fighter.x + lateralHandOffset,
      PLAYER_MIN_X,
      PLAYER_MAX_X,
    );
    const spawnOffsetZ =
      fighter.facingZ * (fighter.radius + STANDARD_ATTACK_RADIUS + 0.12);

    const projectile: Projectile = {
      id: this.state.nextEntityId++,
      ownerTeam: fighter.team,
      visualType: warrior.projectileVisual,
      x: spawnX,
      y: PROJECTILE_SPAWN_Y + fighter.y * 0.35,
      z: fighter.z + spawnOffsetZ,
      vx: 0,
      vz: fighter.facingZ * STANDARD_ATTACK_SPEED,
      radius: STANDARD_ATTACK_RADIUS,
      damage: STANDARD_ATTACK_DAMAGE,
      damageType: 'standard',
      age: 0,
    };

    this.state.projectiles.push(projectile);
    this.emit({
      type: 'throw',
      team: fighter.team,
      slot,
      warriorId: fighter.warriorId,
      x: projectile.x,
      z: projectile.z,
      visualType: projectile.visualType,
    });
    return projectile;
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

    // 1. Update fighter timers, jump arcs, movement, and QWER skills
    for (const team of [0, 1] as const) {
      const fighter = this.state.fighters[team];
      const input = inputs[team];

      this.updateFighterTimersAndJump(fighter, dt);

      if (fighter.statuses.stunned <= 0) {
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

      // Fire buffered rapid Q+W combo shot as soon as stagger lockout clears
      if (fighter.throwLockout <= 0 && fighter.queuedThrowSlot !== null) {
        const queuedSlot = fighter.queuedThrowSlot;
        fighter.queuedThrowSlot = null;
        this.tryActivateSkill(fighter, queuedSlot);
      }

      for (const slot of SKILL_SLOTS) {
        if (input[slot]) {
          this.tryActivateSkill(fighter, slot);
        }
      }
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
    fighter.throwLockout = Math.max(0, fighter.throwLockout - dt);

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

    for (const slot of SKILL_SLOTS) {
      const skill = fighter.skills[slot];
      skill.cooldown = Math.max(0, skill.cooldown - dt);
      skill.activeTimer = Math.max(0, skill.activeTimer - dt);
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

  private tryActivateSkill(fighter: FighterState, slot: SkillSlot): void {
    const skill = fighter.skills[slot];
    if (!skill.unlocked || skill.cooldown > 0) {
      return;
    }

    // Buffer rapid Q+W double-tap during the 0.12s anti-overlap stagger window
    if (
      (slot === 'q' || slot === 'w') &&
      fighter.throwLockout > 0 &&
      fighter.statuses.stunned <= 0
    ) {
      fighter.queuedThrowSlot = slot;
      return;
    }

    const warrior = getWarriorDefinition(fighter.warriorId);
    const activated = warrior.onUseSkill(slot, fighter, this);
    if (activated) {
      skill.cooldown = skill.maxCooldown;
    }
  }

  private updateProjectiles(dt: number): void {
    const activeProjectiles: Projectile[] = [];

    for (const proj of this.state.projectiles) {
      proj.x += proj.vx * dt;
      proj.z += proj.vz * dt;
      proj.age += dt;
      // Smoothly settle mid-air throws toward standard court flight height
      proj.y += (PROJECTILE_SPAWN_Y - proj.y) * Math.min(1, dt * 7);

      if (Math.abs(proj.z) > ARENA_HALF_LENGTH + 0.85) {
        continue;
      }

      const targetTeam: Team = proj.ownerTeam === 0 ? 1 : 0;
      const target = this.state.fighters[targetTeam];
      const dx = proj.x - target.x;
      const dz = proj.z - target.z;
      const hitRadius = proj.radius + target.radius;
      const overlaps = dx * dx + dz * dz <= hitRadius * hitRadius;

      // Invulnerable / airborne fighters (e.g., Cat Leap E) let balls fly straight underneath!
      if (this.isInvulnerable(target)) {
        if (overlaps && !proj.dodgedBy) {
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

      if (overlaps) {
        const dealt = Math.min(target.hp, proj.damage);
        target.hp = Math.max(0, target.hp - proj.damage);
        attacker.hitsLanded += 1;
        attacker.damageDealt += dealt;
        target.hitFlashTimer = HIT_FLASH_DURATION_SEC;
        target.ultCharge = Math.min(
          target.maxUltCharge,
          target.ultCharge + ULT_CHARGE_ON_DAMAGE_TAKEN,
        );
        attacker.ultCharge = Math.min(
          attacker.maxUltCharge,
          attacker.ultCharge + ULT_CHARGE_ON_HIT,
        );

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

        this.state.hitstopTimer = Math.max(
          this.state.hitstopTimer,
          HITSTOP_HIT_SEC,
        );
        this.emit({
          type: 'hit',
          attacker: proj.ownerTeam,
          target: target.team,
          targetWarriorId: target.warriorId,
          x: impact.x,
          z: impact.z,
          damage: proj.damage,
          damageType: proj.damageType,
          remainingHp: target.hp,
        });

        if (target.hp <= 0 && this.state.status === 'playing') {
          this.state.status = 'ko';
          this.state.winner = proj.ownerTeam;
          this.emitKo(proj.ownerTeam);
        }

        continue;
      }

      activeProjectiles.push(proj);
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
      buildFighterHud(this.state.fighters[0]),
      buildFighterHud(this.state.fighters[1]),
    ];
  }
}
