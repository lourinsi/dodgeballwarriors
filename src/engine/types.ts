/**
 * Pure TypeScript types for the authoritative Dodge Ball Warriors engine.
 * Zero React, Three.js, or DOM imports allowed here.
 */

import type { GameSimulation } from './simulation';

export type Team = 0 | 1;

export const SKILL_SLOTS = ['q', 'w', 'e', 'r'] as const;
export type SkillSlot = (typeof SKILL_SLOTS)[number];

export interface PlayerInput {
  /** Horizontal movement intent in world X (-1 = -X, +1 = +X) */
  moveX: number;
  /** Q: Standard Attack */
  q: boolean;
  /** W: Warrior Skill */
  w: boolean;
  /** E: Ultimate Skill */
  e: boolean;
  /** R: Cosmetic Taunt */
  r: boolean;
}

export interface SkillSlotState {
  cooldown: number;
  maxCooldown: number;
  activeTimer: number;
  unlocked: boolean;
}

export type FighterSkills = Record<SkillSlot, SkillSlotState>;

export interface SkillMeta {
  slot: SkillSlot;
  name: string;
  shortLabel: string;
  isUlt?: boolean;
  isTaunt?: boolean;
  maxCooldown: number;
}

export type FighterStatusType = 'invulnerable' | 'stunned';

export type DamageType = 'standard';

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
  throwLockout: number;
  queuedThrowSlot: 'q' | 'w' | null;
  throwHand: 1 | -1;
  ultCharge: number;
  maxUltCharge: number;
  hitFlashTimer: number;
  throwAnimTimer: number;
  statuses: FighterStatuses;
  skills: FighterSkills;
  /** Per-match battle highlights for the post-match summary */
  hitsLanded: number;
  dodgesCount: number;
  damageDealt: number;
}

export interface FighterHud {
  team: Team;
  warriorId: string;
  warriorName: string;
  hp: number;
  maxHp: number;
  ultCharge: number;
  maxUltCharge: number;
  isAirborne: boolean;
  tauntText: string | null;
  tauntTimer: number;
  skills: FighterSkills;
  skillMeta: Record<SkillSlot, SkillMeta>;
}

export interface Projectile {
  id: number;
  ownerTeam: Team;
  visualType: string;
  damageType: DamageType;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  age: number;
  /** Set once this projectile has passed through an invulnerable (airborne) target */
  dodgedBy?: boolean;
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
  projectileVisual: string;
  tauntLines: string[];
  skills: Record<SkillSlot, SkillMeta>;
  onUseSkill: (
    slot: SkillSlot,
    fighter: FighterState,
    sim: GameSimulation,
  ) => boolean;
}

/** Result state of the current match ('playing' until a KO or time-up) */
export type MatchStatus = 'playing' | 'ko' | 'timeup';

/**
 * Screen / flow phase. Only 'playing' advances combat; 'countdown' keeps
 * fighters idling on their baselines; 'menu' / 'select' are idle backdrops.
 */
export type MatchPhase = 'menu' | 'select' | 'countdown' | 'playing' | 'ended';

export type AiDifficulty = 'chill' | 'normal' | 'sweaty';

/**
 * Discrete gameplay events emitted by the simulation each tick and drained by
 * presentation layers (audio, VFX, camera shake, popups, haptics).
 */
export type SimEvent =
  | {
      type: 'throw';
      team: Team;
      slot: SkillSlot;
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
  | { type: 'dodge'; team: Team; warriorId: string; x: number; z: number }
  | { type: 'jump_start'; team: Team; warriorId: string; x: number; z: number }
  | { type: 'jump_land'; team: Team; warriorId: string; x: number; z: number }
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
  | { type: 'countdown'; count: number };

export type SimEventType = SimEvent['type'];

/**
 * Pure JSON-serializable snapshot of a match tick for authoritative server sync,
 * client prediction/reconciliation, or UI rendering.
 */
export interface GameStateSnapshot {
  tick: number;
  phase: MatchPhase;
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
}

export type GameState = GameStateSnapshot;

export function createEmptyPlayerInput(): PlayerInput {
  return {
    moveX: 0,
    q: false,
    w: false,
    e: false,
    r: false,
  };
}
