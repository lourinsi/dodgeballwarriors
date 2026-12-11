import {
  STANDARD_ATTACK_COOLDOWN,
  THROW_ANIM_DURATION_SEC,
  THROW_STAGGER_LOCKOUT,
} from '../constants';
import type {
  FighterState,
  SkillMeta,
  SkillSlot,
  WarriorDefinition,
} from '../types';
import type { GameSimulation } from '../simulation';

export const STANDARD_LEAP_DURATION_SEC = 0.85;
export const STANDARD_LEAP_COOLDOWN_SEC = 5.5;
export const STANDARD_TAUNT_DURATION_SEC = 1.3;
export const STANDARD_TAUNT_COOLDOWN_SEC = 2.5;

type SkillLabel = Pick<SkillMeta, 'name' | 'shortLabel'>;

export interface StandardKitWarriorConfig {
  id: string;
  name: string;
  maxHp?: number;
  baseMoveSpeed?: number;
  /** Selects the 3D projectile visual in the scene layer */
  projectileVisual: string;
  tauntLines: readonly string[];
  /** Cosmetic per-warrior skill names; mechanics are identical for every warrior */
  skillLabels: Record<SkillSlot, SkillLabel>;
}

/**
 * Builds a warrior that uses the shared standard kit:
 * Q/W = standard throw, E = invulnerable leap (ult), R = cosmetic taunt.
 * Every roster warrior shares these mechanics for now; only visuals differ.
 */
export function createStandardKitWarrior(
  config: StandardKitWarriorConfig,
): WarriorDefinition {
  const { skillLabels, tauntLines } = config;

  return {
    id: config.id,
    name: config.name,
    maxHp: config.maxHp ?? 100,
    baseMoveSpeed: config.baseMoveSpeed ?? 8.5,
    projectileVisual: config.projectileVisual,
    tauntLines: [...tauntLines],
    skills: {
      q: { slot: 'q', ...skillLabels.q, maxCooldown: STANDARD_ATTACK_COOLDOWN },
      w: { slot: 'w', ...skillLabels.w, maxCooldown: STANDARD_ATTACK_COOLDOWN },
      e: {
        slot: 'e',
        ...skillLabels.e,
        isUlt: true,
        maxCooldown: STANDARD_LEAP_COOLDOWN_SEC,
      },
      r: {
        slot: 'r',
        ...skillLabels.r,
        isTaunt: true,
        maxCooldown: STANDARD_TAUNT_COOLDOWN_SEC,
      },
    },

    onUseSkill(
      slot: SkillSlot,
      fighter: FighterState,
      sim: GameSimulation,
    ): boolean {
      switch (slot) {
        case 'q':
        case 'w': {
          if (fighter.statuses.stunned > 0 || fighter.throwLockout > 0) {
            return false;
          }
          sim.spawnStandardAttack(fighter, slot);
          fighter.throwLockout = THROW_STAGGER_LOCKOUT;
          fighter.skills[slot].activeTimer = THROW_ANIM_DURATION_SEC;
          return true;
        }

        case 'e': {
          if (fighter.statuses.stunned > 0 || fighter.jumpTimer > 0) {
            return false;
          }
          sim.startJump(fighter, STANDARD_LEAP_DURATION_SEC);
          fighter.skills.e.activeTimer = STANDARD_LEAP_DURATION_SEC;
          return true;
        }

        case 'r': {
          // Cosmetic taunt: never interrupts movement, throwing, or jumping
          const line = tauntLines[fighter.tauntCount % tauntLines.length];
          fighter.tauntCount += 1;
          sim.startTaunt(fighter, line, STANDARD_TAUNT_DURATION_SEC);
          fighter.skills.r.activeTimer = STANDARD_TAUNT_DURATION_SEC;
          return true;
        }
      }
    },
  };
}
