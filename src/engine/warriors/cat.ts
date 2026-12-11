import {
  STANDARD_ATTACK_COOLDOWN,
  THROW_ANIM_DURATION_SEC,
  THROW_STAGGER_LOCKOUT,
} from '../constants';
import type { FighterState, SkillSlot, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

const CAT_LEAP_DURATION_SEC = 0.85;
const CAT_LEAP_COOLDOWN_SEC = 5.5;

const CAT_TAUNT_DURATION_SEC = 1.3;
const CAT_TAUNT_COOLDOWN_SEC = 2.5;

const CAT_TAUNT_LINES = [
  "I'm a cute kitten!",
  'Meow~',
  'Too slow!',
];

export const CAT_WARRIOR: WarriorDefinition = {
  id: 'cat',
  name: 'Cat',
  maxHp: 100,
  baseMoveSpeed: 8.5,
  projectileVisual: 'cat_yarn',
  tauntLines: CAT_TAUNT_LINES,
  skills: {
    q: {
      slot: 'q',
      name: 'Paw Toss',
      shortLabel: 'TOSS',
      maxCooldown: STANDARD_ATTACK_COOLDOWN,
    },
    w: {
      slot: 'w',
      name: 'Quick Paw',
      shortLabel: 'QUICK',
      maxCooldown: STANDARD_ATTACK_COOLDOWN,
    },
    e: {
      slot: 'e',
      name: 'Cat Leap',
      shortLabel: 'LEAP',
      isUlt: true,
      maxCooldown: CAT_LEAP_COOLDOWN_SEC,
    },
    r: {
      slot: 'r',
      name: 'Cute Kitten',
      shortLabel: 'TAUNT',
      isTaunt: true,
      maxCooldown: CAT_TAUNT_COOLDOWN_SEC,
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
        sim.startJump(fighter, CAT_LEAP_DURATION_SEC);
        fighter.skills.e.activeTimer = CAT_LEAP_DURATION_SEC;
        return true;
      }

      case 'r': {
        // Cosmetic taunt: never interrupts movement, throwing, or jumping
        const line =
          CAT_TAUNT_LINES[fighter.tauntCount % CAT_TAUNT_LINES.length];
        fighter.tauntCount += 1;
        sim.startTaunt(fighter, line, CAT_TAUNT_DURATION_SEC);
        fighter.skills.r.activeTimer = CAT_TAUNT_DURATION_SEC;
        return true;
      }
    }
  },
};
