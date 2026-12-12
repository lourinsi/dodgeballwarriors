import {
  BOAR_BRAWL_DAMAGE,
  BOAR_MUD_COOLDOWN_SEC,
  BOAR_RAGE_COOLDOWN_SEC,
  BOAR_RAGE_DURATION_SEC,
  BOAR_RAGE_MUD_DAMAGE_BONUS,
  BOAR_RAGE_MUD_RADIUS,
  BOAR_RAGE_SHIELD,
  IRON_HIDE_COOLDOWN_SEC,
  IRON_HIDE_REGEN_SEC,
  STANDARD_ATTACK_DAMAGE,
} from '../constants';
import type { GameSimulation } from '../simulation';
import type { FighterState, WarriorDefinition } from '../types';

/** Boar is raging: dash in, midline hold or dash home */
export function isBoarRaging(fighter: Readonly<FighterState>): boolean {
  return fighter.boarRageTimer > 0 || fighter.boarDashingMid || fighter.boarDashingHome;
}

/** Q: a mud boulder, twice the size and +5 damage while raging */
function throwMud(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnProjectile(
    fighter,
    isBoarRaging(fighter)
      ? { radius: BOAR_RAGE_MUD_RADIUS, damage: STANDARD_ATTACK_DAMAGE + BOAR_RAGE_MUD_DAMAGE_BONUS }
      : {},
  );
}

/**
 * W: Iron Hide - put the mud armor on. It blocks the next hit, then shatters; the
 * cooldown starts on the shatter (not now), so this always returns false.
 */
function raiseIronHide(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.hideState === 'up') return false;
  fighter.hideState = 'up';
  sim.notifyHide(fighter, true);
  return false;
}

/** E: Rage - one press starts it (off cooldown, not already raging); the sim runs the rest */
function startRage(fighter: FighterState, sim: GameSimulation): boolean {
  if (isBoarRaging(fighter) || fighter.ultCooldown > 0) return false;
  sim.startBoarRage(fighter);
  return true;
}

/**
 * Boar - the tank.
 *  Q Mud Throw (1.0s): 15 dmg mud boulder (auto in Standard mode); 2x size, 20 dmg while raging.
 *  W Iron Hide (7.0s): armor that blocks the first hit, then shatters; the cooldown
 *              starts on the shatter (auto re-armed in Standard mode). While it is not
 *              on (broken or unused) Boar regenerates 1 HP every 2s.
 *  E Rage      (7.0s, 5.0s): charges to the midline (immune while dashing), strafes it
 *              with a 20 HP damage shield and 2x mud, then charges home (immune) and
 *              the cooldown starts.
 */
export const BOAR_WARRIOR: WarriorDefinition = {
  id: 'boar',
  name: 'Boar',
  maxHp: 100,
  baseMoveSpeed: 8.5,
  attackInterval: BOAR_MUD_COOLDOWN_SEC,
  projectileVisual: 'boar_boulder',
  taunts: ['OINK-RAWR!', 'Iron hide!', 'Come at me!', 'Oink oink!'],
  innate: {
    name: 'Mud Tank',
    description: 'Auto-throws mud every 1s. Iron Hide soaks a hit, and Rage takes the fight to the midline.',
  },
  primary: {
    name: 'Mud Throw',
    shortLabel: 'Mud',
    description: `Hurls a mud boulder (15 dmg). Twice the size and ${STANDARD_ATTACK_DAMAGE + BOAR_RAGE_MUD_DAMAGE_BONUS} dmg while raging. 1s cooldown.`,
  },
  onPrimary: throwMud,
  secondary: {
    name: 'Iron Hide',
    shortLabel: 'HIDE',
    icon: '🛡️',
    description: `Put on mud armor that blocks the first hit, then shatters. The ${IRON_HIDE_COOLDOWN_SEC}s cooldown starts when it breaks (re-armed automatically in Standard mode). While it is not on (broken or unused) you regenerate 1 HP every ${IRON_HIDE_REGEN_SEC}s.`,
    maxCooldown: IRON_HIDE_COOLDOWN_SEC,
    onUse: raiseIronHide,
  },
  ultimate: {
    name: 'Rage',
    shortLabel: 'RAGE',
    icon: '🔥',
    description: `Charge to the center line (immune while dashing) and hold it for ${BOAR_RAGE_DURATION_SEC}s, strafing left and right with a ${BOAR_RAGE_SHIELD} HP damage shield (it slows you when it breaks) and mud balls twice the size, +${BOAR_RAGE_MUD_DAMAGE_BONUS} dmg. Two raging Boars on the line brawl: ${BOAR_BRAWL_DAMAGE} damage to both. Then charge home (immune). ${BOAR_RAGE_COOLDOWN_SEC}s cooldown, starting when the rage ends.`,
    maxCooldown: BOAR_RAGE_COOLDOWN_SEC,
    kind: 'stance',
  },

  onAutoAttackCycle: throwMud,
  onUseUltimate: startRage,
};
