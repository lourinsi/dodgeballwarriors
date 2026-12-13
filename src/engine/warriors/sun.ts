import {
  SUN_ORB_COOLDOWN_SEC,
  SUN_STAR_COOLDOWN_SEC,
  SUNRAY_COOLDOWN_SEC,
  SUN_THORNS_DAMAGE,
  SUN_THORNS_DURATION_SEC,
  SUNRAY_DURATION_SEC,
  SUNRAY_TICK_SEC,
} from '../constants';
import type { FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

/** Q: Solar Orb (the shared standard ball with a sun visual) */
function fireSolarOrb(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnProjectile(fighter, { visualType: 'sun_orb' });
}

/** W: Sun Star - 2.2s of thorns: every enemy hit on Sun deals SUN_THORNS_DAMAGE back (Ink-amplified) */
function castSunStar(fighter: FighterState, sim: GameSimulation): boolean {
  fighter.sunThornsTimer = SUN_THORNS_DURATION_SEC;
  sim.emitEvent({ type: 'skill', team: fighter.team, warriorId: fighter.warriorId, skillId: 'sun_star', x: fighter.x, z: fighter.z });
  return true;
}

/** E: Sunray - rooted 1.5s beam, steered with move input; its length leaves the far edges out of range */
function castSunray(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.sunrayTimer > 0 || fighter.jumpTimer > 0) return false;
  fighter.sunrayTimer = SUNRAY_DURATION_SEC;
  fighter.sunrayX = fighter.x;
  fighter.sunrayTickTimer = SUNRAY_TICK_SEC;
  fighter.vx = 0;
  sim.emitEvent({ type: 'sunray_start', team: fighter.team, x: fighter.x, z: fighter.z });
  return true;
}

export const SUN_WARRIOR: WarriorDefinition = {
  id: 'sun',
  name: 'Sun',
  maxHp: 100,
  baseMoveSpeed: 8.0,
  attackInterval: SUN_ORB_COOLDOWN_SEC,
  projectileVisual: 'sun_orb',
  taunts: ['Shine on!', 'Feeling hot?', 'Rise and shine!', 'Bask in it!'],
  innate: {
    name: 'Solar Orb & Sun Star',
    description: `Auto-throws a Solar Orb every ${SUN_ORB_COOLDOWN_SEC}s. Sun Star thorns hit back for ${SUN_THORNS_DAMAGE} whenever a ball strikes Sun (+1 per Ink stack on the attacker).`,
  },
  primary: {
    name: 'Solar Orb',
    attackType: 'projectile',
    shortLabel: 'Orb',
    description: 'Throws a blazing orb (15 dmg). 1s cooldown.',
  },
  onPrimary: fireSolarOrb,
  secondary: {
    name: 'Sun Star',
    attackType: 'defense',
    shortLabel: 'STAR',
    icon: '🌟',
    description: `Thorns for 2.2s: every enemy ball that hits you deals ${SUN_THORNS_DAMAGE} damage back to the thrower (+1 per Ink stack on them). 7s cooldown.`,
    maxCooldown: SUN_STAR_COOLDOWN_SEC,
    onUse: castSunStar,
  },
  ultimate: {
    name: 'Sunray',
    attackType: 'beam',
    shortLabel: 'RAY',
    icon: '☀️',
    description: 'Root yourself and fire a beam for 1.5s (5 dmg / 0.25s). Move to steer it. The beam is a little shorter than the court diagonal, so from mid-court it cannot reach the far left or right edge: hide there. 9s cooldown.',
    maxCooldown: SUNRAY_COOLDOWN_SEC,
    kind: 'skill',
  },
  onAutoAttackCycle: fireSolarOrb,
  onUseUltimate: castSunray,
};
