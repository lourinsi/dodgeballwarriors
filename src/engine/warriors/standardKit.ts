import {
  AUTO_ATTACK_INTERVAL_SEC,
  TAUNT_DURATION_SEC,
  DOUBLE_PAW_DELAY_SEC,
} from '../constants';
import type { FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

export const STANDARD_LEAP_DURATION_SEC = 0.85;
export const STANDARD_LEAP_COOLDOWN_SEC = 3.5;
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
  ultimate: { name: string; shortLabel: string; description?: string; maxCooldown?: number };
  /** Queue a second shot per cycle (Cat's Double Paw) */
  doubleShot?: boolean;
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

  return {
    id: config.id,
    name: config.name,
    maxHp: config.maxHp ?? 100,
    baseMoveSpeed: config.baseMoveSpeed ?? 8.5,
    attackInterval: AUTO_ATTACK_INTERVAL_SEC,
    projectileVisual: config.projectileVisual,
    taunts: config.taunts,
    innate: config.innate ?? {
      name: 'Steady Toss',
      description: 'Automatically throws a ball every second.',
    },
    ultimate: {
      name: config.ultimate.name,
      shortLabel: config.ultimate.shortLabel,
      description:
        config.ultimate.description ??
        'Leaps into the air to dodge incoming attacks.',
      maxCooldown: config.ultimate.maxCooldown ?? STANDARD_LEAP_COOLDOWN_SEC,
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
      sim.startJump(fighter, STANDARD_LEAP_DURATION_SEC);
      return true;
    },
  };
}
