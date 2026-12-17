import { TAUNT_DURATION_SEC } from '../constants';
import { DOUBLE_PAW_DELAY_SEC } from './constants/cat_skills';
import type { AttackType, FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

/** Default leap airtime (a kit can set its own: leapDurationSec) */
export const STANDARD_LEAP_DURATION_SEC = 0.85;
/** Cosmetic taunt length (rigs keep a taunt pose for showcase / future use) */
export const STANDARD_TAUNT_DURATION_SEC = TAUNT_DURATION_SEC;

export interface StandardKitWarriorConfig {
  id: string;
  name: string;
  maxHp?: number;
  baseMoveSpeed?: number;
  /** Selects the 3D projectile visual in the scene layer */
  projectileVisual: string;
  taunts: readonly string[];
  innate?: { name: string; description: string };
  primary?: { name: string; shortLabel: string; description: string; attackType?: AttackType };
  classicSecondary?: { name: string; shortLabel: string };
  /** Each skill has its own cooldown: Q auto-throw cycle, Classic plain Q / W throws, E */
  attackInterval: number;
  classicQCooldown: number;
  classicWCooldown: number;
  ultimate: { name: string; shortLabel: string; description?: string; maxCooldown: number };
  /** Leap ultimates are evasion: 'mobility' unless overridden */
  ultimateAttackType?: AttackType;
  /** Queue a second shot per cycle (Cat's Double Paw) */
  doubleShot?: boolean;
  /** Balls thrown mid-leap are aimed at the opponent (Cat Leap) */
  leapAimsAttacks?: boolean;
  /** Taking off refreshes the Q and W throw cooldowns (Cat Leap) */
  leapRefreshesAttacks?: boolean;
  /** Seconds in the air per leap (default STANDARD_LEAP_DURATION_SEC) */
  leapDurationSec?: number;
}

/**
 * Builds a warrior on the shared kit: one automatic attack cycle every second
 * (optionally a quick 1-2 double volley) plus one invulnerable-leap Ultimate.
 * Every roster warrior shares these mechanics for now; only visuals differ.
 */
export function createStandardKitWarrior(
  config: StandardKitWarriorConfig,
): WarriorDefinition {
  const doubleShot = config.doubleShot === true;
  const leapRefreshes = config.leapRefreshesAttacks === true;
  const leapDurationSec = config.leapDurationSec ?? STANDARD_LEAP_DURATION_SEC;

  return {
    id: config.id,
    name: config.name,
    maxHp: config.maxHp ?? 100,
    baseMoveSpeed: config.baseMoveSpeed ?? 8.5,
    attackInterval: config.attackInterval,
    classicQCooldown: config.classicQCooldown,
    classicWCooldown: config.classicWCooldown,
    leapAimsAttacks: config.leapAimsAttacks === true,
    leapDurationSec,
    projectileVisual: config.projectileVisual,
    taunts: config.taunts,
    innate: config.innate ?? {
      name: 'Steady Toss',
      description: 'Automatically throws a ball every second.',
    },
    primary: config.primary,
    classicSecondary: config.classicSecondary,
    ultimate: {
      name: config.ultimate.name,
      shortLabel: config.ultimate.shortLabel,
      description:
        config.ultimate.description ??
        'Leaps into the air to dodge incoming attacks.',
      attackType: config.ultimateAttackType ?? 'mobility',
      maxCooldown: config.ultimate.maxCooldown,
      cooldownOnEnd: true,
    },

    onAutoAttackCycle(fighter: FighterState, sim: GameSimulation): void {
      sim.spawnStandardAttack(fighter);
      if (doubleShot) {
        fighter.burstShotsRemaining = 1;
        fighter.burstDelayTimer = DOUBLE_PAW_DELAY_SEC;
      }
    },

    onUseUltimate(fighter: FighterState, sim: GameSimulation): boolean {
      if (fighter.jumpTimer > 0) return false;
      sim.startJump(fighter, leapDurationSec);
      if (leapRefreshes) {
        // Both throws are ready again on take-off (Classic: Q and W; Standard: the next volley)
        fighter.qCooldown = 0;
        fighter.wCooldown = 0;
        fighter.throwLockout = 0;
        fighter.attackTimer = 0;
      }
      return true;
    },
  };
}
