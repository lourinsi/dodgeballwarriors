import {
  HOMING_PRE_SPEED,
  HOMING_STUN_SEC,
  SKILL_COOLDOWN_SEC,
  SOS_CHANNEL_MAX_SEC,
  SOS_DURATION_SEC,
  SOS_MAX_DURATION_SEC,
  SOS_HP_COST,
  SOS_Q_SPEED,
  STANDARD_ATTACK_SPEED,
} from '../constants';
import type { FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

/** Q: Dash Ball - double speed (and 0.22s recast) during Speed of Sound */
function fireDashBall(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnProjectile(fighter, {
    visualType: 'fastboy_bolt',
    speed: fighter.speedOfSoundTimer > 0 ? SOS_Q_SPEED : STANDARD_ATTACK_SPEED,
  });
}

/** W: Homing Ball - drifts at 7, surges to 29 + homes for 0.5s past midline; 15 dmg + 2s 97% slow */
function fireHomingBall(fighter: FighterState, sim: GameSimulation): boolean {
  sim.spawnProjectile(fighter, {
    visualType: 'fastboy_homing',
    homing: true,
    speed: HOMING_PRE_SPEED,
    stunOnHit: HOMING_STUN_SEC,
  });
  return true;
}

export const FASTBOY_WARRIOR: WarriorDefinition = {
  id: 'fastboy',
  name: 'Fastboy',
  maxHp: 100,
  baseMoveSpeed: 9.8,
  attackInterval: 1.0,
  projectileVisual: 'fastboy_bolt',
  extraProjectileVisuals: ['fastboy_homing'],
  taunts: ['Fast!', 'Gotta zoom!', 'Catch me!', 'Too slow~'],
  innate: {
    name: 'Dash Ball & Homing Ball',
    description: 'Auto-throws a Dash Ball every 1s and a Homing Ball every 5s that surges at you past midcourt and slows.',
  },
  primary: {
    name: 'Dash Ball',
    shortLabel: 'Dash',
    description: 'Throws a speed ball (15 dmg). 1s cooldown, 0.22s at 2x speed during Speed of Sound.',
  },
  onPrimary: fireDashBall,
  secondary: {
    name: 'Homing Ball',
    shortLabel: 'HOME',
    icon: '🎯',
    description: 'A slow ball that surges to 4x speed past midcourt and curves at the enemy for 0.5s. 15 dmg + 2s 97% slow.',
    maxCooldown: SKILL_COOLDOWN_SEC,
    onUse: fireHomingBall,
  },
  ultimate: {
    name: 'Speed of Sound',
    shortLabel: 'SONIC',
    icon: '⚡',
    description: `HOLD to charge (up to ${SOS_CHANNEL_MAX_SEC}s): you crawl at 10% speed and cannot cast, and your evade chance climbs from 0% to 100%. Release to go supersonic for ${SOS_DURATION_SEC}s at no charge, scaling up to ${SOS_MAX_DURATION_SEC}s at full charge: 1.85x speed, no Q cooldown, 2x-speed balls, and that evade chance against every attack. Costs ${SOS_HP_COST} HP.`,
    maxCooldown: SKILL_COOLDOWN_SEC,
    kind: 'channel',
  },
  onAutoAttackCycle: fireDashBall,
  // Held E is run by the sim (channel), so there is nothing to fire on a press
  onUseUltimate: () => false,
};
