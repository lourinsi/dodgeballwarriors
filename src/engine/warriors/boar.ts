import {
  BOAR_MUD_COOLDOWN_SEC,
  BOAR_POOP_COOLDOWN_SEC,
  BOAR_POOP_DAMAGE,
  BOAR_POOP_FLANK_X,
  BOAR_POOP_PINCER_X,
  BOAR_POOP_SPEED,
  IRON_HIDE_BREAK_COOLDOWN_SEC,
} from '../constants';
import type { GameSimulation } from '../simulation';
import type { FighterState, WarriorDefinition } from '../types';

/** Fires the twin pincer poop balls from Boar's left and right flanks */
function firePoop(fighter: FighterState, sim: GameSimulation): boolean {
  const opponent = sim.getState().fighters[fighter.team === 0 ? 1 : 0];
  for (const side of [-1, 1] as const) {
    sim.spawnProjectile(fighter, {
      offsetX: side * BOAR_POOP_FLANK_X,
      // Pincer: both balls close in toward the opponent, landing either side of them
      aimX: opponent.x + side * BOAR_POOP_PINCER_X,
      damage: BOAR_POOP_DAMAGE,
      speed: BOAR_POOP_SPEED,
      effect: 'poop',
      visualType: 'boar_poop',
      swapHand: false,
    });
  }
  return true;
}

/** E toggle: shell up <-> off; while broken it flips whether the hide will reform. */
function toggleIronHide(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.hideState === 'up') {
    fighter.hideState = 'off';
    fighter.hideEnabled = false;
    sim.notifyHide(fighter, false);
  } else if (fighter.hideState === 'off') {
    if (fighter.ultCooldown > 0) return false;
    fighter.hideState = 'up';
    fighter.hideEnabled = true;
    sim.notifyHide(fighter, true);
  } else {
    fighter.hideEnabled = !fighter.hideEnabled;
  }
  return true;
}

/**
 * Boar - the tank.
 *  Q Mud Throw (1.0s): 15 dmg mud boulder (auto in Standard mode).
 *  W Poop      (5.0s): twin flank balls; each hit = permanent slow (12% each, max 45%).
 *  E Iron Hide (toggle, 7.0s break CD): 0.60x speed, blocks the first hit, then shatters
 *              (0.30x speed until it cools down) and reforms unless toggled off.
 *              Boar regenerates 1 HP per second whenever the hide is not up (off or broken).
 */
export const BOAR_WARRIOR: WarriorDefinition = {
  id: 'boar',
  name: 'Boar',
  maxHp: 100,
  baseMoveSpeed: 8.5,
  attackInterval: BOAR_MUD_COOLDOWN_SEC,
  projectileVisual: 'boar_boulder',
  extraProjectileVisuals: ['boar_poop'],
  taunts: ['OINK-RAWR!', 'Iron hide!', 'Come at me!', 'Oink oink!'],
  innate: {
    name: 'Mud & Poop',
    description: 'Auto-throws mud every 1s and twin poop balls every 5s that slow for the whole match.',
  },
  primary: { name: 'Mud Throw', shortLabel: 'Mud', description: 'Hurls a mud boulder (15 dmg). 1s cooldown.' },
  secondary: {
    name: 'Poop',
    shortLabel: 'POOP',
    icon: '💩',
    description: 'Two poop balls from both flanks. Each hit slows the target 12% for the rest of the match (max 45%).',
    maxCooldown: BOAR_POOP_COOLDOWN_SEC,
    onUse: firePoop,
  },
  ultimate: {
    name: 'Iron Hide',
    shortLabel: 'HIDE',
    icon: '🛡️',
    description:
      'Toggle a mud-armor shell: 0.6x speed, blocks the first hit. Once broken you crawl at 0.3x for 7s, then it reforms unless toggled off. You regenerate 1 HP per second whenever it is off or broken.',
    maxCooldown: IRON_HIDE_BREAK_COOLDOWN_SEC,
    kind: 'toggle',
  },

  onAutoAttackCycle(fighter: FighterState, sim: GameSimulation): void {
    sim.spawnStandardAttack(fighter);
  },

  onUseUltimate: toggleIronHide,
};
