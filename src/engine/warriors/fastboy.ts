import {
  FIGHTER_MOVE_SPEED,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_SPEED,
  SLOW_SPEED_MULT,
} from '../constants';
import {
  HOMING_PRE_SPEED,
  HOMING_STUN_SEC,
  FASTBOY_DASH_BALL_COOLDOWN_SEC,
  FASTBOY_HOMING_COOLDOWN_SEC,
  FASTBOY_HOMING_STUN_ENABLED,
  FASTBOY_SOS_COOLDOWN_SEC,
  SOS_CHANNEL_MAX_SEC,
  SOS_CHANNEL_SPEED_MULT,
  SOS_CRAMP_SEC,
  SOS_CRAMP_SLOW_MULT,
  SOS_MIN_CHANNEL_SEC,
  SOS_Q_DAMAGE,
  SOS_Q_SPEED,
} from './constants/fastboy_skills';
import type { FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

/**
 * Q: Dash Ball. During Speed of Sound: double speed, 0.22s recast, 5 damage each (Ink still
 * adds on top), and each one is aimed at the opponent's spot at
 * the throw (like a Winion eyeball, but it stays visible)
 */
function fireDashBall(fighter: FighterState, sim: GameSimulation): void {
  const supersonic = fighter.speedOfSoundTimer > 0;
  sim.spawnProjectile(fighter, {
    visualType: 'fastboy_bolt',
    speed: supersonic ? SOS_Q_SPEED : STANDARD_ATTACK_SPEED,
    aimX: supersonic ? sim.getOpponent(fighter).x : undefined,
    damage: supersonic ? SOS_Q_DAMAGE : STANDARD_ATTACK_DAMAGE,
  });
}

/**
 * W: Homing Ball - drifts at 7, surges to 29 + homes for 0.5s past midline; 15 dmg + 2s
 * stun/85% slow. Against a raging Boar on the midline it turns sideways there and chases him along
 * the line until it hits him or the side wall (run by the sim).
 */
function fireHomingBall(fighter: FighterState, sim: GameSimulation): boolean {
  sim.spawnProjectile(fighter, {
    visualType: 'fastboy_homing',
    homing: true,
    speed: HOMING_PRE_SPEED,
    stunOnHit: FASTBOY_HOMING_STUN_ENABLED ? HOMING_STUN_SEC : undefined,
    // Mr. Eyeballs: the 1st one it kills halves it, the 2nd stops it
    winionTough: true,
  });
  return true;
}

export const FASTBOY_WARRIOR: WarriorDefinition = {
  id: 'fastboy',
  name: 'Fastboy',
  maxHp: 100,
  baseMoveSpeed: FIGHTER_MOVE_SPEED,
  attackInterval: FASTBOY_DASH_BALL_COOLDOWN_SEC,
  projectileVisual: 'fastboy_bolt',
  extraProjectileVisuals: ['fastboy_homing'],
  taunts: ['Fast!', 'Gotta zoom!', 'Catch me!', 'Too slow~'],
  innate: {
    name: 'Dash Ball & Homing Ball',
    description: `Auto-throws a Dash Ball every ${FASTBOY_DASH_BALL_COOLDOWN_SEC}s and a Homing Ball every ${FASTBOY_HOMING_COOLDOWN_SEC}s that surges at you past midcourt and slows.`,
  },
  primary: {
    name: 'Dash Ball',
    attackType: 'projectile',
    shortLabel: 'Dash',
    description: `Throws a speed ball (${STANDARD_ATTACK_DAMAGE} dmg). ${FASTBOY_DASH_BALL_COOLDOWN_SEC}s cooldown. During Speed of Sound: 0.22s cooldown, 2x speed, ${SOS_Q_DAMAGE} dmg each, and each one is aimed at where the enemy stands.`,
  },
  onPrimary: fireDashBall,
  secondary: {
    name: 'Homing Ball',
    attackType: 'projectile',
    shortLabel: 'HOME',
    icon: '🎯',
    description: `A slow ball that surges to 4x speed past midcourt and curves at the enemy for 0.5s. Against a raging Boar holding the midline it turns sideways there and chases him along the line until it hits him or the wall. 15 dmg + ${HOMING_STUN_SEC}s stun and ${Math.round((1 - SLOW_SPEED_MULT) * 100)}% slow. It plows through one Mr. Eyeball (halving its damage and size) and is stopped by a second.`,
    maxCooldown: FASTBOY_HOMING_COOLDOWN_SEC,
    onUse: fireHomingBall,
  },
  ultimate: {
    name: 'Speed of Sound',
    attackType: 'mobility',
    extraTags: ['channeling'],
    shortLabel: 'SONIC',
    icon: '⚡',
    description: `HOLD to charge for at least ${SOS_MIN_CHANNEL_SEC}s (up to ${SOS_CHANNEL_MAX_SEC}s, when it fires by itself): you move at ${Math.round(SOS_CHANNEL_SPEED_MULT * 100)}% speed and cannot cast. Release to go supersonic for as many seconds as you held: 1.85x speed, no Q cooldown, and 2x-speed ${SOS_Q_DAMAGE}-damage balls aimed at the enemy. Let go before ${SOS_MIN_CHANNEL_SEC}s and nothing happens (no cooldown). When it runs out your legs cramp: ${Math.round((1 - SOS_CRAMP_SLOW_MULT) * 100)}% slower for ${SOS_CRAMP_SEC}s. The ${FASTBOY_SOS_COOLDOWN_SEC}s cooldown starts when the supersonic run ends; a charge that fizzles or gets interrupted costs no cooldown.`,
    maxCooldown: FASTBOY_SOS_COOLDOWN_SEC,
    cooldownOnEnd: true,
    kind: 'channel',
  },
  onAutoAttackCycle: fireDashBall,
  // Held E is run by the sim (channel), so there is nothing to fire on a press
  onUseUltimate: () => false,
};
