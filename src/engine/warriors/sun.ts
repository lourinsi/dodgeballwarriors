import {
  SUN_ORB_COOLDOWN_SEC,
  SUN_BURNT_ORB_DAMAGE,
  SUN_BURNT_SHRAPNEL_COUNT,
  SUN_BURNT_SHRAPNEL_DAMAGE,
  SUN_BURNT_SHRAPNEL_SPREAD_DEG,
  SUN_COUNTER_ORB_CURVE_DURATION_SEC,
  SUN_COUNTER_ORB_ICD_SEC,
  SUN_COUNTER_ORB_MAX,
  SUN_COUNTER_ORB_MAX_CURVE_RAD,
  SUN_COUNTER_ORB_PEEL_SEC,
  SUN_COUNTER_ORB_RADIUS,
  SUN_COUNTER_ORB_RING_RADIUS,
  SUN_COUNTER_ORB_SIZE_MULT,
  SUN_COUNTER_ORB_SPEED_MULT,
  SUN_COUNTER_ORB_SPIN_DIR,
  SUN_COUNTER_ORB_WHIP_MIN_SEC,
  SUN_COUNTER_ORB_WHIP_SPEED,
  SUN_FUSED_ORB_DAMAGE,
  SUN_FUSED_ORB_RADIUS,
  SUN_FUSED_ORB_SIZE_MULT,
  SUN_FUSED_SHRAPNEL_COUNT,
  SUN_FUSED_SHRAPNEL_DAMAGE,
  SUN_FUSED_SHRAPNEL_SPREAD_DEG,
  SUN_SUNRAY_ORB_DAMAGE,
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
import { FIGHTER_MOVE_SPEED, STANDARD_ATTACK_DAMAGE, STANDARD_ATTACK_SPEED } from '../constants';
import type { CourtGeometry } from '../court';
import { getSunrayLength } from '../deathmatch';
import type { ArmedSkillHooks, FighterState, SunOrbOrigin, WarriorDefinition } from '../types';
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
 * Clamped world-space release shoulder coordinate inside `bounds` (minus `orbRadius`),
 * shared by simulation, AI threat/dodge prediction, and 3D release-shoulder indicator rendering.
 */
export function sunReleaseShoulderSpot(
  sun: Readonly<Pick<FighterState, 'x' | 'z' | 'facingZ'>>,
  bounds: Readonly<Pick<CourtGeometry, 'minX' | 'maxX' | 'minZ' | 'maxZ'>>,
  spinDir: 1 | -1 = SUN_COUNTER_ORB_SPIN_DIR,
  orbRadius: number = SUN_COUNTER_ORB_RADIUS,
): { x: number; z: number; angle: number } {
  const angle = sunReleaseShoulderAngle(sun.facingZ, spinDir);
  const rawX = sun.x + sunReleaseShoulderOffsetX(sun.facingZ, spinDir);
  const rawZ = sun.z;
  return {
    x: Math.max(bounds.minX + orbRadius, Math.min(bounds.maxX - orbRadius, rawX)),
    z: Math.max(bounds.minZ + orbRadius, Math.min(bounds.maxZ - orbRadius, rawZ)),
    angle,
  };
}

/**
 * Computes the fixed curveball arc parameters for a counter-orb launched off the release shoulder
 * toward `(targetX, targetZ)` captured once at launch:
 * - Launches strictly straight off the tangent (`vx = 0`, `vz = facingZ * speed`).
 * - Smoothly bends at constant angular rate `curveRate` across `curveDuration` (first ~0.35s or
 *   first half of court travel), capped at `+-SUN_COUNTER_ORB_MAX_CURVE_RAD`.
 * - Locks straight for the closing stretch to the baseline (no late-flight homing).
 */
export function computeSunCounterOrbCurve(
  spawnX: number,
  spawnZ: number,
  facingZ: -1 | 1,
  targetX: number,
  targetZ: number,
  speed: number = STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT,
): { curveRate: number; curveDuration: number; totalAngle: number } {
  const dz = Math.max(0.5, (targetZ - spawnZ) * facingZ);
  const halfTravelSec = 0.5 * (dz / Math.max(1e-3, speed));
  const curveDuration = Math.min(SUN_COUNTER_ORB_CURVE_DURATION_SEC, Math.max(0.12, halfTravelSec));
  const effectiveDz = Math.max(0.5, dz - 0.5 * speed * curveDuration);
  const rawAngle = Math.atan2(targetX - spawnX, effectiveDz);
  const totalAngle = Math.max(-SUN_COUNTER_ORB_MAX_CURVE_RAD, Math.min(SUN_COUNTER_ORB_MAX_CURVE_RAD, rawAngle));
  const curveRate = curveDuration > 1e-6 ? totalAngle / curveDuration : 0;
  return { curveRate, curveDuration, totalAngle };
}

/**
 * Exact closed-form position of a fixed-curveball projectile after `t` seconds of flight
 * (bending at `curveRate` for `curveRemaining` seconds, then flying straight at its locked heading).
 * Shared by AI trajectory / dodge predictions so Sweaty and Perfect read the true curveball arc.
 */
export function predictCurveballFlight(
  x: number,
  z: number,
  vx: number,
  vz: number,
  curveRate: number,
  curveRemaining: number,
  t: number,
  drift = 1,
): { x: number; z: number } {
  if (t <= 0) return { x, z };
  const rem = Math.max(0, curveRemaining);
  if (rem <= 1e-6 || Math.abs(curveRate) <= 1e-6) {
    return { x: x + vx * t * drift, z: z + vz * t };
  }
  const speed = Math.hypot(vx, vz);
  if (speed <= 1e-6) return { x, z };
  const forward = vz >= 0 ? 1 : -1;
  const theta0 = Math.atan2(vx, Math.abs(vz));
  const tc = Math.min(t, rem);
  const ts = Math.max(0, t - rem);
  const thetaC = theta0 + curveRate * tc;
  const dxCurve = (speed / curveRate) * (Math.cos(theta0) - Math.cos(thetaC));
  const dzCurve = forward * (speed / curveRate) * (Math.sin(thetaC) - Math.sin(theta0));
  const dxStraight = speed * Math.sin(thetaC) * ts;
  const dzStraight = forward * speed * Math.cos(thetaC) * ts;
  return {
    x: x + (dxCurve + dxStraight) * drift,
    z: z + dzCurve + dzStraight,
  };
}

/**
 * Exact closed-form time (s) until a fixed-curveball projectile reaches `lineZ`.
 */
export function predictCurveballArrivalSec(
  z: number,
  vx: number,
  vz: number,
  curveRate: number,
  curveRemaining: number,
  lineZ: number,
): number {
  if (Math.abs(vz) <= 1e-6) return Infinity;
  const forward = vz > 0 ? 1 : -1;
  const dzTarget = (lineZ - z) * forward;
  if (dzTarget <= 0) return (lineZ - z) / vz;
  const rem = Math.max(0, curveRemaining);
  if (rem <= 1e-6 || Math.abs(curveRate) <= 1e-6) return (lineZ - z) / vz;
  const speed = Math.hypot(vx, vz);
  if (speed <= 1e-6) return Infinity;
  const theta0 = Math.atan2(vx, Math.abs(vz));
  const theta1 = theta0 + curveRate * rem;
  const dzCurveFull = (speed / curveRate) * (Math.sin(theta1) - Math.sin(theta0));
  if (dzTarget >= dzCurveFull) {
    const cos1 = Math.max(0.1, Math.cos(theta1));
    return rem + (dzTarget - dzCurveFull) / (speed * cos1);
  }
  const sinNext = Math.max(-0.9999, Math.min(0.9999, Math.sin(theta0) + (curveRate * dzTarget) / speed));
  return Math.max(0, (Math.asin(sinNext) - theta0) / curveRate);
}

/** Which stored counter-orb fires first, at all times: the highest here */
const SUN_ORB_PRIORITY: Readonly<Record<SunOrbOrigin, number>> = { fused: 2, solar_wind_w: 1, sunray_q: 0 };

/** World-space angle (rad) of place `slot` (`0..SUN_COUNTER_ORB_MAX-1`) on an orbit ring turned to `orbAngle`. */
export function sunOrbSlotAngle(orbAngle: number, slot: number): number {
  return modTwoPi(orbAngle + (slot / SUN_COUNTER_ORB_MAX) * TWO_PI);
}

/**
 * The place on the ring a new counter-orb takes: the free one farthest from every orb already there (the
 * lowest on a tie), so the ring fills up evenly without moving any of them. -1 when none is free.
 */
export function sunFreeOrbSlot(taken: readonly number[]): number {
  let best = -1;
  let bestGap = -1;
  for (let slot = 0; slot < SUN_COUNTER_ORB_MAX; slot++) {
    let gap = SUN_COUNTER_ORB_MAX;
    for (const t of taken) {
      const d = Math.abs(slot - t);
      gap = Math.min(gap, d, SUN_COUNTER_ORB_MAX - d);
    }
    if (gap > 0 && gap > bestGap) {
      best = slot;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * Which orbiting counter-orb (index into `orbs`, oldest first) one more `incoming` orb turns into a Fused
 * Orb, in its place: the oldest of the other kind (Sunray for a Burnt one, Burnt for a Sunray one), however
 * many are in orbit. So the two never orbit side by side. -1: none there, no fusion.
 */
export function sunFusionIndex(orbs: readonly SunOrbOrigin[], incoming: Exclude<SunOrbOrigin, 'fused'>): number {
  return orbs.indexOf(incoming === 'sunray_q' ? 'solar_wind_w' : 'sunray_q');
}

/**
 * Picks which orbiting counter-orb (index into `orbs`, oldest first, each on its place in `slots`) fires
 * next: a Fused Orb if there is one, else a Burnt one, else a Sunray one (SUN_ORB_PRIORITY). Among those,
 * the next in line approaching the release shoulder along `spinDir`, breaking exact ties by oldest created.
 */
export function sunNextCounterOrbIndex(
  orbAngle: number,
  orbs: readonly SunOrbOrigin[],
  slots: readonly number[],
  facingZ: -1 | 1,
  spinDir: 1 | -1 = SUN_COUNTER_ORB_SPIN_DIR,
): { index: number; startAngle: number; sweepAngle: number; releaseAngle: number } {
  const releaseAngle = sunReleaseShoulderAngle(facingZ, spinDir);
  let bestIdx = -1;
  let bestStart = releaseAngle;
  let bestSweep = 0;
  let bestPriority = -1;
  for (let k = 0; k < orbs.length; k++) {
    const priority = SUN_ORB_PRIORITY[orbs[k]];
    if (priority < bestPriority) continue;
    const a = sunOrbSlotAngle(orbAngle, slots[k]);
    const sweep = modTwoPi(spinDir * (releaseAngle - a));
    if (priority > bestPriority || sweep < bestSweep - 1e-6) {
      bestPriority = priority;
      bestSweep = sweep;
      bestIdx = k;
      bestStart = a;
    }
  }
  return { index: bestIdx, startAngle: bestStart, sweepAngle: bestSweep, releaseAngle };
}

/** Direct-hit damage of a launched Sun counter-orb by origin. */
export function sunCounterOrbDamage(origin: SunOrbOrigin | null | undefined): number {
  if (origin === 'fused') return SUN_FUSED_ORB_DAMAGE;
  return origin === 'solar_wind_w' ? SUN_BURNT_ORB_DAMAGE : SUN_SUNRAY_ORB_DAMAGE;
}

/** Collision & visual size of a Sun counter-orb by origin, as a multiple of the regular Solar Orb. */
export function sunCounterOrbSizeMult(origin: SunOrbOrigin | null | undefined): number {
  return origin === 'fused' ? SUN_FUSED_ORB_SIZE_MULT : SUN_COUNTER_ORB_SIZE_MULT;
}

/** Collision & visual radius of a Sun counter-orb by origin. */
export function sunCounterOrbRadius(origin: SunOrbOrigin | null | undefined): number {
  return origin === 'fused' ? SUN_FUSED_ORB_RADIUS : SUN_COUNTER_ORB_RADIUS;
}

/** True for a counter-orb that shatters into shrapnel on impact: a Burnt Solar Orb or a Fused Orb. */
export function sunOrbShatters(origin: SunOrbOrigin | null | undefined): boolean {
  return origin === 'solar_wind_w' || origin === 'fused';
}

/** Damage of each shrapnel chunk a shattering counter-orb of `origin` bursts into. */
export function sunShrapnelDamage(origin: SunOrbOrigin | null | undefined): number {
  return origin === 'fused' ? SUN_FUSED_SHRAPNEL_DAMAGE : SUN_BURNT_SHRAPNEL_DAMAGE;
}

/** Number of shrapnel chunks a shattering counter-orb of `origin` bursts into. */
export function sunShrapnelCount(origin: SunOrbOrigin | null | undefined): number {
  return origin === 'fused' ? SUN_FUSED_SHRAPNEL_COUNT : SUN_BURNT_SHRAPNEL_COUNT;
}

/** Angular spread (degrees) between adjacent shrapnel chunks for a shattering counter-orb of `origin`. */
export function sunShrapnelSpreadDeg(origin: SunOrbOrigin | null | undefined): number {
  return origin === 'fused' ? SUN_FUSED_SHRAPNEL_SPREAD_DEG : SUN_BURNT_SHRAPNEL_SPREAD_DEG;
}

/** Projectile visual of a launched counter-orb by origin. */
export function sunCounterOrbVisual(origin: SunOrbOrigin): string {
  if (origin === 'fused') return 'sun_orb_fused';
  return origin === 'solar_wind_w' ? 'sun_orb_burnt' : 'sun_orb';
}

/** Projectile visual of the shrapnel a shattering counter-orb of `origin` bursts into. */
export function sunShrapnelVisual(origin: SunOrbOrigin | null | undefined): string {
  return origin === 'fused' ? 'sun_fused_shrapnel' : 'sun_burnt_shrapnel';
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
  if (!sim.isSubSkillEnabled(fighter.id, 'sun_neutral_orb')) return;
  sim.spawnProjectile(fighter, { visualType: 'sun_orb', skillSlot: 'q' });
}

/**
 * W: Solar Wind - arm it, like the Divine Aegis. It holds (and W holds its cooldown) until
 * the first enemy ball enters the field; that sets off SOLAR_WIND_DURATION_SEC of wind that slows
 * incoming balls by 85% and curves them toward the sidelines. Whenever Solar Wind finishes burning
 * away an enemy projectile (including a Skeleton Ball, never a live skeleton), it stores +1 orbiting
 * Solar Orb (up to SUN_COUNTER_ORB_MAX), which fuses at once with a Sunray one in orbit (sunFusionIndex). The cooldown starts
 * when the wind dies down.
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
  extraProjectileVisuals: ['sun_orb_burnt', 'sun_burnt_shrapnel', 'sun_orb_fused', 'sun_fused_shrapnel'],
  taunts: ['Shine on!', 'Feeling hot?', 'Rise and shine!', 'Bask in it!'],
  innate: {
    name: 'Solar Orb & Solar Wind',
    description: `Auto-throws a straight Solar Orb every ${SUN_ORB_COOLDOWN_SEC}s. Solar Wind arms whenever it is ready; the first enemy ball to come within ${SOLAR_WIND_RADIUS} units sets it off.`,
  },
  primary: {
    name: 'Solar Orb',
    attackType: 'projectile',
    shortLabel: 'Orb',
    description: `Throws a blazing orb straight ahead (${STANDARD_ATTACK_DAMAGE} dmg). ${SUN_ORB_COOLDOWN_SEC}s cooldown. While channeling Sunray, Solar Orb's cooldown instead stores orbiting counter-orbs around Sun (up to ${SUN_COUNTER_ORB_MAX} total, shared with Solar Wind's Burnt Solar Orbs). Outside Sunray, armed orbs whip along the ring to Sun's release shoulder and fire one at a time (${SUN_COUNTER_ORB_ICD_SEC}s ICD) as compact ${SUN_COUNTER_ORB_SIZE_MULT}x curveballs (${SUN_SUNRAY_ORB_DAMAGE} dmg for Sunray orbs, ${SUN_COUNTER_ORB_SPEED_MULT}x speed) that bend toward the enemy's launch position before locking straight. A Sunray orb and a Burnt one in orbit together fuse at once into a bigger ${SUN_FUSED_ORB_SIZE_MULT}x Fused Orb (${SUN_FUSED_ORB_DAMAGE} dmg, breaks through 1 Mr. Eyeball or 2-hit Bone Wall—at half size and half damage past a Bone Wall—and shatters into ${SUN_FUSED_SHRAPNEL_COUNT} chunks of ${SUN_FUSED_SHRAPNEL_DAMAGE} dmg in an ${SUN_FUSED_SHRAPNEL_SPREAD_DEG}° fan). Fused Orbs always fire first, then Burnt, then Sunray ones.`,
  },
  onPrimary: fireSolarOrb,
  secondary: {
    name: 'Solar Wind',
    attackType: 'defense',
    shortLabel: 'WIND',
    icon: '🌬️',
    description: `Arm a swirling wind around you. The first enemy ball to come within ${SOLAR_WIND_RADIUS} units sets it off for ${SOLAR_WIND_DURATION_SEC}s: every incoming ball, Hellfire column or Tentacle Slap inside it is slowed ${Math.round((1 - SOLAR_WIND_SPEED_MULT) * 100)}% and bent out toward the sidelines, and shrinks every ${SOLAR_WIND_SHRINK_SEC}s it stays in. Whenever Solar Wind finishes burning away an enemy projectile (including a Skeleton Ball, whose Skeleton still pops out full size), it stores +1 orbiting Burnt Solar Orb (up to ${SUN_COUNTER_ORB_MAX}, ${SUN_COUNTER_ORB_SIZE_MULT}x size, ${SUN_BURNT_ORB_DAMAGE} dmg, ${SUN_COUNTER_ORB_SPEED_MULT}x speed) that shatters on impact into ${SUN_BURNT_SHRAPNEL_COUNT} small ${SUN_BURNT_SHRAPNEL_DAMAGE}-dmg volcanic shrapnel chunks (forward on fighter/blocker/side-wall hit, backward off the back wall). Live skeletons that walk in crawl ${Math.round((1 - SOLAR_WIND_SPEED_MULT) * 100)}% slower and burn straight to heaven (no Skull Marker, 0 orbs). Can be armed during Sunray. ${SOLAR_WIND_COOLDOWN_SEC}s cooldown once the wind dies down.`,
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
