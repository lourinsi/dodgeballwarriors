import {
  SUN_ORB_COOLDOWN_SEC,
  SUN_COUNTER_ORB_ICD_SEC,
  SUN_COUNTER_ORB_MAX,
  SUN_COUNTER_ORB_PEEL_SEC,
  SUN_COUNTER_ORB_RING_RADIUS,
  SUN_COUNTER_ORB_SPEED_MULT,
  SUN_COUNTER_ORB_SPIN_DIR,
  SUN_COUNTER_ORB_WHIP_MIN_SEC,
  SUN_COUNTER_ORB_WHIP_SPEED,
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
import { FIGHTER_MOVE_SPEED, STANDARD_ATTACK_DAMAGE, STANDARD_ATTACK_RADIUS } from '../constants';
import type { CourtGeometry } from '../court';
import { getSunrayLength } from '../deathmatch';
import type { ArmedSkillHooks, FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

const TWO_PI = Math.PI * 2;

function modTwoPi(rad: number): number {
  const m = rad % TWO_PI;
  return m < 0 ? m + TWO_PI : m;
}

/**
 * World-space orbit angle (rad) of Sun's release shoulder: the exact point on the orbit ring whose
 * spin tangent points strictly straight ahead along `facingZ` (12 o'clock toward the enemy baseline).
 * - CW (`spinDir = +1`): 9 o'clock (left shoulder relative to `facingZ`: `Sun.x - R` for team 0, `Sun.x + R` for team 1).
 * - CCW (`spinDir = -1`): 3 o'clock (right shoulder relative to `facingZ`: `Sun.x + R` for team 0, `Sun.x - R` for team 1).
 */
export function sunReleaseShoulderAngle(
  facingZ: -1 | 1,
  spinDir: 1 | -1 = SUN_COUNTER_ORB_SPIN_DIR,
): number {
  return facingZ * spinDir > 0 ? 0 : Math.PI;
}

/** Signed world-space X offset from `Sun.x` to his release shoulder (`-R` for team 0 CW / `+R` for team 1 CW). */
export function sunReleaseShoulderOffsetX(
  facingZ: -1 | 1,
  spinDir: 1 | -1 = SUN_COUNTER_ORB_SPIN_DIR,
): number {
  return facingZ * spinDir * SUN_COUNTER_ORB_RING_RADIUS;
}

/**
 * Clamped world-space release shoulder coordinate inside `bounds` (minus `STANDARD_ATTACK_RADIUS`),
 * shared by simulation, AI threat/dodge prediction, and 3D release-shoulder indicator rendering.
 */
export function sunReleaseShoulderSpot(
  sun: Readonly<Pick<FighterState, 'x' | 'z' | 'facingZ'>>,
  bounds: Readonly<Pick<CourtGeometry, 'minX' | 'maxX' | 'minZ' | 'maxZ'>>,
  spinDir: 1 | -1 = SUN_COUNTER_ORB_SPIN_DIR,
): { x: number; z: number; angle: number } {
  const angle = sunReleaseShoulderAngle(sun.facingZ, spinDir);
  const rawX = sun.x + sunReleaseShoulderOffsetX(sun.facingZ, spinDir);
  const rawZ = sun.z;
  const r = STANDARD_ATTACK_RADIUS;
  return {
    x: Math.max(bounds.minX + r, Math.min(bounds.maxX - r, rawX)),
    z: Math.max(bounds.minZ + r, Math.min(bounds.maxZ - r, rawZ)),
    angle,
  };
}

/**
 * Picks which evenly-spaced orbiting counter-orb (`0..orbCount-1`, oldest first) is next in line
 * approaching the release shoulder along `spinDir`, breaking exact ties by oldest created (lowest index).
 */
export function sunNextCounterOrbIndex(
  orbAngle: number,
  orbCount: number,
  facingZ: -1 | 1,
  spinDir: 1 | -1 = SUN_COUNTER_ORB_SPIN_DIR,
): { index: number; startAngle: number; sweepAngle: number; releaseAngle: number } {
  const releaseAngle = sunReleaseShoulderAngle(facingZ, spinDir);
  if (orbCount <= 0) {
    return { index: -1, startAngle: releaseAngle, sweepAngle: 0, releaseAngle };
  }
  let bestIdx = 0;
  let bestStart = modTwoPi(orbAngle);
  let bestSweep = Infinity;
  for (let k = 0; k < orbCount; k++) {
    const a = modTwoPi(orbAngle + (k / orbCount) * TWO_PI);
    const sweep = modTwoPi(spinDir * (releaseAngle - a));
    if (sweep < bestSweep - 1e-6) {
      bestSweep = sweep;
      bestIdx = k;
      bestStart = a;
    }
  }
  return { index: bestIdx, startAngle: bestStart, sweepAngle: bestSweep, releaseAngle };
}

/** Catch-up spin duration (s) along the orbit ring to reach the release shoulder, capped at `SUN_COUNTER_ORB_PEEL_SEC`. */
export function sunCounterOrbCatchupDuration(sweepAngle: number): number {
  return Math.max(
    SUN_COUNTER_ORB_WHIP_MIN_SEC,
    Math.min(SUN_COUNTER_ORB_PEEL_SEC, sweepAngle / SUN_COUNTER_ORB_WHIP_SPEED),
  );
}

/** Q: Solar Orb (strictly straight-ahead standard ball with a sun visual) */
function fireSolarOrb(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnProjectile(fighter, { visualType: 'sun_orb', skillSlot: 'q' });
}

/**
 * W: Solar Wind - arm it, like the Divine Aegis. It holds (and W holds its cooldown) until
 * the first enemy ball enters the field; that sets off SOLAR_WIND_DURATION_SEC of wind that slows
 * incoming balls by 85% and curves them toward the sidelines. Whenever Solar Wind finishes burning
 * away an enemy projectile (including a Skeleton Ball, never a live skeleton), it stores +1 orbiting
 * Solar Orb (up to SUN_COUNTER_ORB_MAX). The cooldown starts when the wind dies down.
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
    description: `Auto-throws a straight Solar Orb every ${SUN_ORB_COOLDOWN_SEC}s. Solar Wind arms whenever it is ready; the first enemy ball to come within ${SOLAR_WIND_RADIUS} units sets it off.`,
  },
  primary: {
    name: 'Solar Orb',
    attackType: 'projectile',
    shortLabel: 'Orb',
    description: `Throws a blazing orb straight ahead (${STANDARD_ATTACK_DAMAGE} dmg). ${SUN_ORB_COOLDOWN_SEC}s cooldown. While channeling Sunray, Solar Orb's cooldown instead stores orbiting counter-orbs around Sun (up to ${SUN_COUNTER_ORB_MAX} total, shared with Solar Wind burns). Outside Sunray, armed orbs whip along the ring to Sun's release shoulder and fire straight ahead one at a time (${SUN_COUNTER_ORB_ICD_SEC}s ICD) at ${SUN_COUNTER_ORB_SPEED_MULT}x speed when Solar Wind intercepts an attack or Sun takes direct enemy damage.`,
  },
  onPrimary: fireSolarOrb,
  secondary: {
    name: 'Solar Wind',
    attackType: 'defense',
    shortLabel: 'WIND',
    icon: '🌬️',
    description: `Arm a swirling wind around you. The first enemy ball to come within ${SOLAR_WIND_RADIUS} units sets it off for ${SOLAR_WIND_DURATION_SEC}s: every incoming ball, Hellfire column or Tentacle Slap inside it is slowed ${Math.round((1 - SOLAR_WIND_SPEED_MULT) * 100)}% and bent out toward the sidelines, and shrinks every ${SOLAR_WIND_SHRINK_SEC}s it stays in. Whenever Solar Wind finishes burning away an enemy projectile (including a Skeleton Ball, whose Skeleton still pops out full size), it stores +1 orbiting Solar Orb (up to ${SUN_COUNTER_ORB_MAX}) that fires straight ahead from Sun's release shoulder on the next intercept or direct hit. Live skeletons that walk in crawl ${Math.round((1 - SOLAR_WIND_SPEED_MULT) * 100)}% slower and burn straight to heaven (no Skull Marker, 0 orbs). Can be armed during Sunray. ${SOLAR_WIND_COOLDOWN_SEC}s cooldown once the wind dies down.`,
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
    description: `Root yourself and fire a beam for ${SUNRAY_DURATION_SEC}s that ticks every ${SUNRAY_TICK_SEC}s: ${SUNRAY_TICK_DAMAGE} dmg on the first ${SUNRAY_TICK_RAMP_STEP} ticks on a target, then +${SUNRAY_TICK_DAMAGE_INCREMENT} every ${SUNRAY_TICK_RAMP_STEP} landed ticks on that same target (3, 3, 4, 4, 5, 5...; each enemy fighter, Mr. Eyeball and Bone Wall ramps on its own; misses pause progression, and every ramp resets when the beam ends). While channeling, Solar Orb's cooldown charges orbiting counter-orbs (up to ${SUN_COUNTER_ORB_MAX} total) that arm when Sunray ends. Move to steer it. Bone Walls stop the beam and take its ramping DPS until broken. Press again after ${SUNRAY_CANCEL_DELAY_SEC}s to cancel early (disabled once tethered by Demzo's Soul Siphon). The beam is a little shorter than the court diagonal, so from mid-court it cannot reach the far left or right edge: hide there. ${SUNRAY_COOLDOWN_SEC}s cooldown once the beam ends.`,
    maxCooldown: SUNRAY_COOLDOWN_SEC,
    toggle: true,
    cooldownOnEnd: true,
    kind: 'skill',
  },
  onAutoAttackCycle: fireSolarOrb,
  onUseUltimate: castSunray,
};
