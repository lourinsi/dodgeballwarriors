import { SLOW_SPEED_MULT } from '../constants';
import {
  GK_AEGIS_COOLDOWN_SEC,
  GK_PARRY_MAX_HITS,
  GK_PARRY_SEC,
  GK_SWORD_COOLDOWN_SEC,
  GK_SWORD_GROUND_SEC,
  GK_SWORD_RADIUS,
  GK_SWORD_HIT_DAMAGE,
  GK_SWORD_SPEED,
  GK_SWORD_TICK_DAMAGE,
  GODS_HAND_COOLDOWN_SEC,
  GODS_HAND_DAMAGE,
  GODS_HAND_LAUNCH_SEC,
  GODS_HAND_RAISE_SEC,
  GODS_HAND_WALL_DAMAGE,
} from './constants/gods_knight_skills';
import type { GameSimulation } from '../simulation';
import type { FighterState, WarriorDefinition } from '../types';

/**
 * Q is locked only while God's Hand is being cast. Divine Aegis does not block it, and
 * swords already out (flying or planted) do not either: several can be on the court at once.
 */
function canThrowSword(fighter: FighterState): boolean {
  return fighter.gkCastTimer <= 0;
}

/** Q: Sacred Sword - pierces (10 dmg on its first hit, then 5 dmg / 1s contact), then plants at the far baseline for 1.5s */
function throwSword(fighter: FighterState, sim: GameSimulation): void {
  if (!canThrowSword(fighter)) return;
  sim.spawnProjectile(fighter, {
    visualType: 'gk_sword',
    speed: GK_SWORD_SPEED,
    radius: GK_SWORD_RADIUS,
    damage: GK_SWORD_HIT_DAMAGE,
    pierce: true,
    isSword: true,
    // Mr. Eyeballs: the 1st one it kills halves it, the 2nd stops it
    winionTough: true,
  });
}

/**
 * W: Divine Aegis - raise the shield. It stays up (and W holds its cooldown) until the
 * first hit; that starts a 2s active parry (broken early by its 3rd blocked hit) in which every ball is launched diagonally
 * across the court (bouncing off the side walls). The shield drops when the window ends
 * and the cooldown starts then (both run in the sim).
 */
function raiseAegis(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.gkShieldUp || fighter.gkCastTimer > 0) return false;
  fighter.gkShieldUp = true;
  fighter.gkParryHits = 0;
  sim.emitEvent({
    type: 'skill',
    team: fighter.team,
    warriorId: fighter.warriorId,
    skillId: 'divine_aegis',
    x: fighter.x,
    z: fighter.z,
  });
  // Cooldown starts when the shield deflects, not now
  return false;
}

/** E: God's Hand - no slow: raise both arms, then launch the hand; the fist strikes the enemy baseline at his x */
function castGodsHand(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.gkCastTimer > 0 || fighter.jumpTimer > 0) return false;
  sim.startGodsHand(fighter);
  return true;
}

/**
 * God's Knight - the holy paladin.
 *  Q Sacred Sword (2.0s): piercing sword (10 dmg first hit, then 5 dps) that plants at the far baseline (1.5s hazard, 5 dps).
 *                          Several swords can be out at once (no waiting for the last one).
 *  W Divine Aegis (5.0s): shield up until the first hit, then a 2s / 2-hit active parry: every ball
 *                          is launched diagonally (away from his side) and bounces off the walls.
 *                          Independent of Q (he keeps throwing behind it); the cooldown
 *                          starts when it drops.
 *  E God's Hand   (4.3s after cast): fist strikes the enemy baseline at your x. Center = slam
 *                          (12 + 2s 85% slow); near an edge = a 2-unit punch at that edge
 *                          that hurls a target into the far wall (+5), or whiffs.
 */
export const GODS_KNIGHT_WARRIOR: WarriorDefinition = {
  id: 'gods_knight',
  name: "God's Knight",
  maxHp: 100,
  baseMoveSpeed: 7.6,
  attackInterval: GK_SWORD_COOLDOWN_SEC,
  projectileVisual: 'gk_sword',
  taunts: ['For glory!', 'Kneel!', 'By divine right!', 'Deus vult!'],
  innate: {
    name: 'Sacred Sword & Divine Aegis',
    description:
      `Auto-throws a piercing sword whenever Q is ready. Divine Aegis rises whenever it is ready; its first hit starts a ${GK_PARRY_SEC}s active parry that breaks after ${GK_PARRY_MAX_HITS} hits.`,
  },
  primary: {
    name: 'Sacred Sword',
    attackType: 'projectile',
    extraTags: ['dps'],
    shortLabel: 'Sword',
    description:
      `Piercing sword: ${GK_SWORD_HIT_DAMAGE} dmg on its first hit, then ${GK_SWORD_TICK_DAMAGE} dps while in contact. It plants at the far baseline as a ${GK_SWORD_GROUND_SEC}s hazard (${GK_SWORD_TICK_DAMAGE} dps). It cuts through one Mr. Eyeball (halving its damage and size) and is stopped by a second. Several swords can be out at once, and you keep throwing with the shield up. ${GK_SWORD_COOLDOWN_SEC}s cooldown.`,
  },
  onPrimary: throwSword,
  canPrimary: canThrowSword,
  secondary: {
    name: 'Divine Aegis',
    attackType: 'defense',
    shortLabel: 'AEGIS',
    icon: '🛡️',
    description: `Raise a golden shield that waits for the first hit. That hit starts a ${GK_PARRY_SEC}s active parry (it breaks early once it has blocked ${GK_PARRY_MAX_HITS} hits, the first one included): every ball or Hellfire column that reaches you is launched diagonally across the court, away from the side you stand on, and bounces off the side walls. It also blocks a Sunray (knocking the beam just off you) and a Tentacle Slap. You can keep throwing swords while it is up. ${GK_AEGIS_COOLDOWN_SEC}s cooldown once it drops.`,
    maxCooldown: GK_AEGIS_COOLDOWN_SEC,
    onUse: raiseAegis,
  },
  ultimate: {
    name: "God's Hand",
    attackType: 'strike',
    shortLabel: 'HAND',
    icon: '✊',
    description:
      `Raise both arms (${GODS_HAND_RAISE_SEC}s), then launch the hand (${GODS_HAND_LAUNCH_SEC}s): a giant fist strikes the enemy baseline at your x. You keep moving at full speed while you cast. Center = slam (${GODS_HAND_DAMAGE} dmg + 2s ${Math.round((1 - SLOW_SPEED_MULT) * 100)}% slow). Near an edge = a 2-unit-wide punch at that edge: a hit throws them into the far wall (${GODS_HAND_DAMAGE} + ${GODS_HAND_WALL_DAMAGE} wall slam + 2s slow), a miss whiffs. ${GODS_HAND_COOLDOWN_SEC}s cooldown once the cast finishes.`,
    maxCooldown: GODS_HAND_COOLDOWN_SEC,
    cooldownOnEnd: true,
    kind: 'skill',
  },
  onAutoAttackCycle: throwSword,
  onUseUltimate: castGodsHand,
};
