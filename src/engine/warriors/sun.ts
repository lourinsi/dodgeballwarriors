import {
  SUN_ORB_COOLDOWN_SEC,
  SOLAR_WIND_COOLDOWN_SEC,
  SOLAR_WIND_DURATION_SEC,
  SOLAR_WIND_RADIUS,
  SUNRAY_COOLDOWN_SEC,
  SUNRAY_DURATION_SEC,
  SUNRAY_TICK_SEC,
} from '../constants';
import type { FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

/** Q: Solar Orb (the shared standard ball with a sun visual) */
function fireSolarOrb(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnProjectile(fighter, { visualType: 'sun_orb' });
}

/**
 * W: Solar Wind - arm it, like the Divine Aegis. It holds (and W holds its cooldown) until
 * the first enemy ball enters the field; that sets off 2s of wind that slows incoming balls
 * by 85% and curves them toward the sidelines. The cooldown starts when the wind dies down
 * (both run in the sim). It can be armed mid-Sunray.
 */
function armSolarWind(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.sunWindArmed) return false;
  fighter.sunWindArmed = true;
  fighter.sunWindTimer = 0;
  sim.emitEvent({ type: 'skill', team: fighter.team, warriorId: fighter.warriorId, skillId: 'solar_wind', x: fighter.x, z: fighter.z });
  // Cooldown starts when the wind ends, not now
  return false;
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
    name: 'Solar Orb & Solar Wind',
    description: `Auto-throws a Solar Orb every ${SUN_ORB_COOLDOWN_SEC}s. Solar Wind arms whenever it is ready; the first enemy ball to come within ${SOLAR_WIND_RADIUS} units sets it off.`,
  },
  primary: {
    name: 'Solar Orb',
    attackType: 'projectile',
    shortLabel: 'Orb',
    description: 'Throws a blazing orb (15 dmg). 1s cooldown.',
  },
  onPrimary: fireSolarOrb,
  secondary: {
    name: 'Solar Wind',
    attackType: 'defense',
    shortLabel: 'WIND',
    icon: '🌬️',
    description: `Arm a swirling wind around you. The first enemy ball to come within ${SOLAR_WIND_RADIUS} units sets it off for ${SOLAR_WIND_DURATION_SEC}s: every incoming ball inside it flies 85% slower and curves out toward the sidelines. A ball thrown straight at you still lands if you stand still, but you get far more time to step aside. Can be armed during Sunray. ${SOLAR_WIND_COOLDOWN_SEC}s cooldown once the wind dies down.`,
    maxCooldown: SOLAR_WIND_COOLDOWN_SEC,
    castWhileChanneling: true,
    onUse: armSolarWind,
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
