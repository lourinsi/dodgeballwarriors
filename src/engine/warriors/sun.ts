import {
  SUN_ORB_COOLDOWN_SEC,
  SUN_COUNTER_ORB_ICD_SEC,
  SUN_COUNTER_ORB_MAX,
  SUN_COUNTER_ORB_SPEED_MULT,
  SOLAR_WIND_COOLDOWN_SEC,
  SOLAR_WIND_DURATION_SEC,
  SOLAR_WIND_RADIUS,
  SOLAR_WIND_SHRINK_SEC,
  SOLAR_WIND_SPEED_MULT,
  SUNRAY_CANCEL_DELAY_SEC,
  SUNRAY_COOLDOWN_SEC,
  SUNRAY_DURATION_SEC,
  SUNRAY_TICK_DAMAGE,
  SUNRAY_TICK_DAMAGE_INCREMENT,
  SUNRAY_TICK_RAMP_STEP,
  SUNRAY_TICK_SEC,
} from './constants/sun_skills';
import { FIGHTER_MOVE_SPEED, STANDARD_ATTACK_DAMAGE } from '../constants';
import { getSunrayLength } from '../deathmatch';
import type { ArmedSkillHooks, FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

/** Q: Solar Orb (the shared standard ball with a sun visual) */
function fireSolarOrb(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnProjectile(fighter, { visualType: 'sun_orb' });
}

/**
 * W: Solar Wind - arm it, like the Divine Aegis. It holds (and W holds its cooldown) until
 * the first enemy ball enters the field; that sets off SOLAR_WIND_DURATION_SEC of wind that slows
 * incoming balls by 85% and curves them toward the sidelines. The cooldown starts when the wind dies
 * down (both run in the sim). It can be armed mid-Sunray.
 */
function armSolarWind(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.sunWindArmed) return false;
  fighter.sunWindArmed = true;
  fighter.sunWindTimer = 0;
  sim.emitEvent({ type: 'skill', team: fighter.team, warriorId: fighter.warriorId, skillId: 'solar_wind', x: fighter.x, z: fighter.z });
  // Cooldown starts when the wind ends, not now
  return false;
}

/** Solar Wind's arm toggle hooks: armed = waiting for its first ball (a blowing wind has fired) */
const SOLAR_WIND_ARMED: ArmedSkillHooks = {
  isArmed: (fighter) => fighter.sunWindArmed && fighter.sunWindTimer <= 0,
  disarm: (fighter) => {
    fighter.sunWindArmed = false;
    fighter.sunWindTimer = 0;
  },
};

/** E: Sunray - rooted beam (cooldown starts when it ends; cancellable after 1.0s), steered with move input */
function castSunray(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.sunrayTimer > 0 || fighter.jumpTimer > 0) return false;
  fighter.sunrayTimer = SUNRAY_DURATION_SEC;
  fighter.sunrayX = fighter.x;
  fighter.sunrayLength = getSunrayLength(sim.getState());
  fighter.sunrayTickTimer = SUNRAY_TICK_SEC;
  fighter.sunrayPushTimer = 0;
  fighter.sunraySlideTimer = 0;
  fighter.sunrayWallId = 0;
  fighter.sunrayWallDistance = 0;
  fighter.sunrayWinionId = 0;
  fighter.sunrayWinionDistance = 0;
  fighter.sunrayEndTimer = 0;
  fighter.sunrayEndCaptionTimer = 0;
  fighter.vx = 0;
  sim.onSunrayStart(fighter);
  sim.emitEvent({ type: 'sunray_start', team: fighter.team, x: fighter.x, z: fighter.z });
  return true;
}

export const SUN_WARRIOR: WarriorDefinition = {
  id: 'sun',
  name: 'Sun',
  maxHp: 100,
  baseMoveSpeed: FIGHTER_MOVE_SPEED,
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
    description: `Throws a blazing orb (${STANDARD_ATTACK_DAMAGE} dmg). ${SUN_ORB_COOLDOWN_SEC}s cooldown. While channeling Sunray, Solar Orb's cooldown instead charges up to ${SUN_COUNTER_ORB_MAX} orbiting counter-orbs around Sun; once Sunray ends, they arm and launch one at a time (${SUN_COUNTER_ORB_ICD_SEC}s ICD) at ${SUN_COUNTER_ORB_SPEED_MULT}x speed toward attackers when Solar Wind intercepts an attack or Sun takes direct enemy damage.`,
  },
  onPrimary: fireSolarOrb,
  secondary: {
    name: 'Solar Wind',
    attackType: 'defense',
    shortLabel: 'WIND',
    icon: '🌬️',
    description: `Arm a swirling wind around you. The first enemy ball to come within ${SOLAR_WIND_RADIUS} units sets it off for ${SOLAR_WIND_DURATION_SEC}s: every incoming ball, Hellfire column or Tentacle Slap inside it is slowed ${Math.round((1 - SOLAR_WIND_SPEED_MULT) * 100)}% and bent out toward the sidelines, and shrinks every ${SOLAR_WIND_SHRINK_SEC}s it stays in. Anything that shrinks too small burns up and is gone (Mr. Eyeball's eyeballs burn at the first shrink); a Skelly Belly Skeleton Ball burns away around its rider, which pops out right there as a full-size Skeleton. A Skelly Belly skeleton that walks in sets it off too, crawling ${Math.round((1 - SOLAR_WIND_SPEED_MULT) * 100)}% slower and shrinking until it burns up. Can be armed during Sunray. ${SOLAR_WIND_COOLDOWN_SEC}s cooldown once the wind dies down.`,
    maxCooldown: SOLAR_WIND_COOLDOWN_SEC,
    castWhileChanneling: true,
    armed: SOLAR_WIND_ARMED,
    onUse: armSolarWind,
  },
  ultimate: {
    name: 'Sunray',
    attackType: 'channeling',
    extraTags: ['dps'],
    shortLabel: 'RAY',
    icon: '☀️',
    description: `Root yourself and fire a beam for ${SUNRAY_DURATION_SEC}s that ticks every ${SUNRAY_TICK_SEC}s: ${SUNRAY_TICK_DAMAGE} dmg on the first ${SUNRAY_TICK_RAMP_STEP} ticks on a target, then +${SUNRAY_TICK_DAMAGE_INCREMENT} every ${SUNRAY_TICK_RAMP_STEP} landed ticks on that same target (3, 3, 4, 4, 5, 5...; each enemy fighter, Mr. Eyeball and Bone Wall ramps on its own; misses pause progression, and every ramp resets when the beam ends). While channeling, Solar Orb's cooldown charges up to ${SUN_COUNTER_ORB_MAX} orbiting counter-orbs that arm when Sunray ends. Move to steer it. Bone Walls stop the beam and take its ramping DPS until broken. Press again after ${SUNRAY_CANCEL_DELAY_SEC}s to cancel early (disabled once tethered by Demzo's Soul Siphon). The beam is a little shorter than the court diagonal, so from mid-court it cannot reach the far left or right edge: hide there. ${SUNRAY_COOLDOWN_SEC}s cooldown once the beam ends.`,
    maxCooldown: SUNRAY_COOLDOWN_SEC,
    toggle: true,
    cooldownOnEnd: true,
    kind: 'skill',
  },
  onAutoAttackCycle: fireSolarOrb,
  onUseUltimate: castSunray,
};
