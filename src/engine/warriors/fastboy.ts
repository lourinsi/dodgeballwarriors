import {
  HOMING_PRE_SPEED,
  HOMING_STUN_SEC,
  SKILL_COOLDOWN_SEC,
  SOS_DURATION_SEC,
  SOS_HP_COST,
  SOS_Q_INTERVAL_SEC,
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

/** W: Homing Ball - drifts at 7, surges to 29 + homes for 0.5s past midline; 15 dmg + 1s stun */
function fireHomingBall(fighter: FighterState, sim: GameSimulation): boolean {
  sim.spawnProjectile(fighter, {
    visualType: 'fastboy_homing',
    homing: true,
    speed: HOMING_PRE_SPEED,
    stunOnHit: HOMING_STUN_SEC,
  });
  return true;
}

/** E: Speed of Sound - pay 5 HP for 2.2s of 1.85x speed and no Q cooldown */
function castSpeedOfSound(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.speedOfSoundTimer > 0) return false;
  fighter.hp = Math.max(1, fighter.hp - SOS_HP_COST);
  fighter.speedOfSoundTimer = SOS_DURATION_SEC;
  fighter.attackInterval = SOS_Q_INTERVAL_SEC;
  fighter.attackTimer = 0;
  fighter.qCooldown = 0;
  sim.emitEvent({ type: 'speed_of_sound', team: fighter.team, x: fighter.x, z: fighter.z });
  return true;
}

export const FASTBOY_WARRIOR: WarriorDefinition = {
  id: 'fastboy',
  name: 'Fastboy',
  maxHp: 95,
  baseMoveSpeed: 9.8,
  attackInterval: 1.0,
  projectileVisual: 'fastboy_bolt',
  extraProjectileVisuals: ['fastboy_homing'],
  taunts: ['Fast!', 'Gotta zoom!', 'Catch me!', 'Too slow~'],
  innate: {
    name: 'Dash Ball & Homing Ball',
    description: 'Auto-throws a Dash Ball every 1s and a Homing Ball every 5s that surges at you past midcourt and stuns.',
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
    description: 'A slow ball that surges to 4x speed past midcourt and curves at the enemy for 0.5s. 15 dmg + 1s stun.',
    maxCooldown: SKILL_COOLDOWN_SEC,
    onUse: fireHomingBall,
  },
  ultimate: {
    name: 'Speed of Sound',
    shortLabel: 'SONIC',
    icon: '⚡',
    description: 'Costs 5 HP. 2.2s of 1.85x speed and no Q cooldown with 2x-speed balls.',
    maxCooldown: SKILL_COOLDOWN_SEC,
    kind: 'skill',
  },
  onAutoAttackCycle: fireDashBall,
  onUseUltimate: castSpeedOfSound,
};
