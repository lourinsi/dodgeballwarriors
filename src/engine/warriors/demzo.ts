import {
  FIGHTER_MOVE_SPEED,
  FIGHTER_RADIUS,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
  ARENA_HALF_WIDTH,
} from '../constants';
import { SUNRAY_MUZZLE_OFFSET, SUNRAY_TICK_SEC } from './constants/sun_skills';
import {
  DEMZO_DIGEST_SEC,
  DEMZO_EMBER_COOLDOWN_SEC,
  DEMZO_GRAB_SEC,
  HELLFIRE_CAST_SEC,
  HELLFIRE_COOLDOWN_SEC,
  HELLFIRE_END_GAP_FIGHTERS,
  HELLFIRE_END_HALF_WIDTH,
  HELLFIRE_END_SPACING,
  HELLFIRE_GUARD_ABSORB,
  HELLFIRE_GUARD_SHRINK_MULT,
  HELLFIRE_HALF_DEPTH,
  HELLFIRE_LINGER_BURN_SEC,
  HELLFIRE_LINGER_TICK_DAMAGE,
  HELLFIRE_LINGER_TICK_SEC,
  HELLFIRE_START_OFFSET,
  HELLFIRE_START_HALF_WIDTH,
  HELLFIRE_START_SPACING,
  HELLFIRE_SPEED,
  HELLFIRE_TICK_DAMAGE,
  HELLFIRE_TICK_SEC,
  HELLFIRE_WALL_BURN_SEC,
  HELLFIRE_WALL_TICK_SEC,
  SIPHON_ATTACK_SIZE_PER_STACK,
  SIPHON_BEAM_HEAL,
  SIPHON_COOLDOWN_SEC,
  SIPHON_GROWTH_PER_STACK,
  SIPHON_HEAL,
  SIPHON_AUTO_RANGE,
  SIPHON_MAX_STACKS,
  SIPHON_RANGE,
  SIPHON_STANDARD_MAX_HP,
} from './constants/demzo_skills';
import { getCourtBounds } from '../deathmatch';
import { CAT_YARN_PATCH_LOB_DURATION_SEC } from './constants/cat_skills';
import { SKULL_BURN_SEC } from './constants/skelly_belly_skills';
import type { GameSimulation } from '../simulation';
import type { ArmedSkillHooks, FighterState, Projectile, Skeleton, WarriorDefinition } from '../types';
import { resolveClosestEnemy } from '../combatHooks';
import { closestPointOnSunray, fighterSunrayBeam, type SunrayBeam, type SunrayCourt } from './sunray';

/** Demzo's wide-open mouth offset in unscaled rig space (scales with `siphonScale`) */
export const DEMZO_MOUTH_LOCAL_Y = 0.95;
export const DEMZO_MOUTH_LOCAL_Z = 0.32;

/** The Soul Siphon stacks his attacks grow with: all of them, but for an ablation (demzo_siphon_attack_scale) */
function attackStacks(fighter: Readonly<FighterState>, sim: GameSimulation): number {
  return sim.isSubSkillEnabled(fighter.id, 'demzo_siphon_attack_scale') ? fighter.siphonStacks : 0;
}

/** Q: Ember Toss (1.00x base radius, scaled +3% per Soul Siphon stack up to 1.60x, clamped inside active court bounds) */
function fireEmber(fighter: FighterState, sim: GameSimulation): void {
  if (fighter.demzoGulpingSunray) return;
  const stacks = attackStacks(fighter, sim);
  const scale = siphonAttackSizeScale(stacks);
  const radius = demzoEmberRadius(stacks);
  const bounds = getCourtBounds(sim.getState());
  const nextHand = fighter.throwHand === 1 ? -1 : 1;
  const rawX = fighter.x + nextHand * 0.16;
  const spawnX = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, rawX));
  const rawZ = fighter.z + fighter.facingZ * (fighter.radius + radius + 0.12);
  const spawnZ = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, rawZ));
  sim.spawnProjectile(fighter, {
    visualType: 'demzo_ember',
    damage: STANDARD_ATTACK_DAMAGE,
    speed: STANDARD_ATTACK_SPEED,
    radius,
    attackScale: scale,
    spawnX,
    spawnZ,
  });
}

function canCastEmber(fighter: FighterState): boolean {
  return !fighter.demzoGulpingSunray;
}

/** Visual + hitbox scale for a number of eaten souls (1.0 .. 3.0 at 20 souls) */
export function siphonScale(stacks: number): number {
  return 1 + SIPHON_GROWTH_PER_STACK * Math.min(SIPHON_MAX_STACKS, stacks);
}

/**
 * Attack size/radius multiplier for ALL Demzo attacks (Ember Toss Q and Hellfire Firestorm E)
 * from Soul Siphon stacks: `1 + 0.03 * Math.min(souls, SIPHON_MAX_STACKS)` (1.00x .. 1.60x).
 */
export function siphonAttackSizeScale(stacks: number): number {
  return 1 + SIPHON_ATTACK_SIZE_PER_STACK * Math.min(SIPHON_MAX_STACKS, Math.max(0, stacks));
}

/** Scaled Ember Toss (Q) hitbox & visual radius for `stacks` Soul Siphon stacks (1.00x .. 1.60x) */
export function demzoEmberRadius(stacks: number): number {
  return STANDARD_ATTACK_RADIUS * siphonAttackSizeScale(stacks);
}

/** Keep the entire fan on the active court, including the wider outer columns after Siphon. */
export function hellfireCenterX(x: number, courtHalfWidth: number, endHalfWidth: number): number {
  const margin = Math.max(0, courtHalfWidth - HELLFIRE_END_SPACING - endHalfWidth);
  return Math.max(-margin, Math.min(margin, x));
}

/** Scaled Hellfire Firestorm (E) column dimensions for `stacks` Soul Siphon stacks (0.90x base * (1 + 0.03 * stacks)) */
export function demzoHellfireDimensions(stacks: number): {
  halfDepth: number;
  startHalfWidth: number;
  endHalfWidth: number;
} {
  const scale = siphonAttackSizeScale(stacks);
  return {
    halfDepth: HELLFIRE_HALF_DEPTH * scale,
    startHalfWidth: HELLFIRE_START_HALF_WIDTH * scale,
    endHalfWidth: HELLFIRE_END_HALF_WIDTH * scale,
  };
}

/**
 * World-space coordinates `(x, y, z)` of Demzo's open jaws, scaled by his current Soul
 * stacks and oriented toward `sun`'s beam origin while gulping (or straight ahead at rest).
 */
export function computeDemzoMouth(
  demzo: Readonly<FighterState>,
  sun: Readonly<FighterState> | null,
): { x: number; y: number; z: number } {
  const scale = siphonScale(demzo.siphonStacks);
  let ux = 0;
  let uz: number = demzo.facingZ;
  if (sun) {
    const muzzleX = sun.x;
    const muzzleZ = sun.z + sun.facingZ * SUNRAY_MUZZLE_OFFSET;
    const dx = muzzleX - demzo.x;
    const dz = muzzleZ - demzo.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-6) {
      ux = dx / dist;
      uz = dz / dist;
    }
  }
  return {
    x: demzo.x + ux * (DEMZO_MOUTH_LOCAL_Z * scale),
    y: demzo.y + DEMZO_MOUTH_LOCAL_Y * scale,
    z: demzo.z + uz * (DEMZO_MOUTH_LOCAL_Z * scale),
  };
}

/** Soul Siphon's reach in this mode: Classic's hand-pressed W reaches further than Standard's auto-cast */
export function siphonRangeFor(classic: boolean): number {
  return classic ? SIPHON_RANGE : SIPHON_AUTO_RANGE;
}

/** Whether (z) is on `team`'s own half (Soul Siphon never reaches past the middle line) */
function onOwnHalf(team: number, z: number): boolean {
  return team === 0 ? z > 0 : z < 0;
}

/** The part of a beam that lies on `team`'s own half (null if none of it does) */
function beamOnOwnHalf(beam: SunrayBeam, team: number): SunrayBeam | null {
  const side = team === 0 ? 1 : -1;
  let from = 0;
  let to = beam.length;
  if (Math.abs(beam.dirZ) < 1e-6) {
    if (beam.startZ * side <= 0) return null;
  } else {
    // Where the beam crosses the middle line (z = 0)
    const cross = -beam.startZ / beam.dirZ;
    if (beam.dirZ * side > 0) from = Math.max(from, cross);
    else to = Math.min(to, cross);
  }
  if (to <= from) return null;
  return {
    startX: beam.startX + beam.dirX * from,
    startZ: beam.startZ + beam.dirZ * from,
    dirX: beam.dirX,
    dirZ: beam.dirZ,
    length: to - from,
  };
}

/**
 * Checks whether `opponent` currently has an active Sunray whose beam capsule comes within
 * `range` of Demzo's center on his own half of the court. Returns the grab point on the beam.
 */
export function findSunrayGulpTarget(
  fighter: Readonly<FighterState>,
  opponent: Readonly<FighterState>,
  range = SIPHON_RANGE,
  /** The court's side walls (ARENA_HALF_WIDTH on the 1v1 court; wider in a 2v2) */
  courtHalfWidth: number = ARENA_HALF_WIDTH,
  court?: SunrayCourt,
): { grabX: number; grabZ: number } | null {
  if (opponent.sunrayTimer <= 0 || opponent.hp <= 0) return null;
  const full = fighterSunrayBeam(opponent, fighter, courtHalfWidth, court);
  const beam = beamOnOwnHalf(full, fighter.team);
  if (!beam) return null;
  const closest = closestPointOnSunray(beam, fighter.x, fighter.z);
  if (closest.distance > range) return null;
  return { grabX: closest.segX, grabZ: closest.segZ };
}

/** True when `proj` is a Hellfire Firestorm column (enemy-cast or enemy-owned reflected) */
export function isHellfireProjectile(proj: Readonly<Pick<Projectile, 'visualType' | 'burnShared'>>): boolean {
  return proj.visualType === 'demzo_hellfire' || proj.burnShared === true;
}

/** Closest point on `proj` to `fighter` (box footprint for Hellfire columns, center for standard balls) */
function siphonTargetPoint(
  fighter: Readonly<FighterState>,
  proj: Readonly<Projectile>,
): { x: number; z: number } {
  if (isHellfireProjectile(proj) && proj.halfWidth !== undefined) {
    return {
      x: Math.max(proj.x - proj.halfWidth, Math.min(proj.x + proj.halfWidth, fighter.x)),
      z: Math.max(proj.z - proj.radius, Math.min(proj.z + proj.radius, fighter.z)),
    };
  }
  return { x: proj.x, z: proj.z };
}

/**
 * Soul Siphon target: the nearest enemy projectile or Hellfire column within `range` of Demzo
 * (his tongue's reach) on his half of the court. Planted swords and Burnt Solar Orb shrapnel don't count.
 */
export function findSiphonTarget(
  fighter: Readonly<FighterState>,
  projectiles: readonly Projectile[],
  range = SIPHON_RANGE,
): Projectile | null {
  const candidates: Array<{ id: number; ownerTeam: 0 | 1; x: number; z: number; proj: Projectile }> = [];
  for (const proj of projectiles) {
    const hellfireCol = isHellfireProjectile(proj);
    // Real projectiles plus enemy Hellfire columns (planted swords, other specials, and Burnt Solar Orb shrapnel can't be eaten)
    if (
      proj.ownerTeam === fighter.team ||
      proj.isStuckSword ||
      proj.stuckWallId !== undefined ||
      (proj.isSpecial && !hellfireCol) ||
      proj.isBurntShrapnel
    ) continue;
    const pt = siphonTargetPoint(fighter, proj);
    if (!onOwnHalf(fighter.team, pt.z)) continue;
    if (Math.hypot(pt.x - fighter.x, pt.z - fighter.z) <= range) {
      candidates.push({ id: proj.id, ownerTeam: proj.ownerTeam, x: pt.x, z: pt.z, proj });
    }
  }
  return resolveClosestEnemy(fighter, candidates)?.proj ?? null;
}

/** Beam and Hellfire grabs are exempt from the ordinary meal HP gate. */
export function canSiphonRegularMeal(fighter: Readonly<FighterState>, classic: boolean): boolean {
  return fighter.hp < fighter.maxHp && (classic || fighter.hp <= SIPHON_STANDARD_MAX_HP);
}

/** Soul Siphon on Skelly Belly's skeletons: the nearest enemy skeleton within `range` on his half */
export function findSiphonSkeleton(
  fighter: Readonly<FighterState>,
  skeletons: readonly Skeleton[],
  range = SIPHON_RANGE,
): Skeleton | null {
  const candidates: Skeleton[] = [];
  for (const skel of skeletons) {
    if (!skel.active || skel.ownerTeam === fighter.team || !onOwnHalf(fighter.team, skel.z)) continue;
    if (Math.hypot(skel.x - fighter.x, skel.z - fighter.z) <= range) candidates.push(skel);
  }
  return resolveClosestEnemy(fighter, candidates);
}

/** What Soul Siphon eats right now: the nearer of the nearest ball and the nearest skeleton in reach */
export interface SiphonMeal {
  x: number;
  z: number;
  proj: Projectile | null;
  skel: Skeleton | null;
  yarnCat: Readonly<FighterState> | null;
}

function yarnLobPosition(cat: Readonly<FighterState>): { x: number; z: number } | null {
  if (cat.yarnLobTimer <= 0) return null;
  const progress = Math.max(0, Math.min(1, 1 - cat.yarnLobTimer / CAT_YARN_PATCH_LOB_DURATION_SEC));
  return {
    x: cat.yarnLobFromX + (cat.yarnPatchX - cat.yarnLobFromX) * progress,
    z: cat.yarnLobFromZ + (cat.yarnPatchZ - cat.yarnLobFromZ) * progress,
  };
}

/** 2v2: the enemy Cat whose Yarnball in flight is nearest to Demzo (none in flight: undefined) */
export function siphonYarnCat(fighter: Readonly<FighterState>, enemies: readonly FighterState[]): FighterState | undefined {
  let best: FighterState | undefined;
  let bestDist = Infinity;
  for (const cat of enemies) {
    if (cat.warriorId !== 'cat') continue;
    const yarn = yarnLobPosition(cat);
    if (!yarn) continue;
    const dist = Math.hypot(yarn.x - fighter.x, yarn.z - fighter.z);
    if (dist < bestDist) {
      best = cat;
      bestDist = dist;
    }
  }
  return best;
}

export function findSiphonMeal(
  fighter: Readonly<FighterState>,
  projectiles: readonly Projectile[],
  skeletons: readonly Skeleton[],
  range = SIPHON_RANGE,
  yarnCat?: Readonly<FighterState>,
): SiphonMeal | null {
  const proj = findSiphonTarget(fighter, projectiles, range);
  const skel = findSiphonSkeleton(fighter, skeletons, range);
  const candidates: Array<SiphonMeal & { ownerTeam: 0 | 1 }> = [];
  if (skel) candidates.push({ x: skel.x, z: skel.z, proj: null, skel, yarnCat: null, ownerTeam: skel.ownerTeam });
  if (proj) {
    const pt = siphonTargetPoint(fighter, proj);
    candidates.push({ x: pt.x, z: pt.z, proj, skel: null, yarnCat: null, ownerTeam: proj.ownerTeam });
  }
  if (yarnCat && yarnCat.team !== fighter.team) {
    const yarn = yarnLobPosition(yarnCat);
    if (yarn && onOwnHalf(fighter.team, yarn.z) && Math.hypot(yarn.x - fighter.x, yarn.z - fighter.z) <= range) {
      candidates.push({ ...yarn, proj: null, skel: null, yarnCat, ownerTeam: yarnCat.team });
    }
  }
  const best = resolveClosestEnemy(fighter, candidates);
  if (!best) return null;
  return { x: best.x, z: best.z, proj: best.proj, skel: best.skel, yarnCat: best.yarnCat };
}

/**
 * Soul Siphon arming gate (Classic: W is disabled while this is non-null): still digesting,
 * already gulping, or at full HP with no enemy Sunray up. Nothing has to be in reach: an armed
 * Siphon waits for its meal. An active enemy Sunray can always be armed for (even at full HP).
 */
export function siphonGate(
  fighter: Readonly<FighterState>,
  projectiles: readonly Projectile[],
  opponent?: Readonly<FighterState>,
  _skeletons: readonly Skeleton[] = [],
): string | null {
  if (fighter.demzoGulpingSunray) return 'gulping';
  if (fighter.demzoDigestTimer > 0) return 'digesting';
  if (opponent && opponent.sunrayTimer > 0) return null;
  if (projectiles.some((p) => p.ownerTeam !== fighter.team && isHellfireProjectile(p))) return null;
  if (fighter.hp >= fighter.maxHp) return 'full';
  return null;
}

/**
 * W: Soul Siphon - arm it (like the Divine Aegis): it waits, with its cooldown held, until
 * something is in reach (Classic SIPHON_RANGE, Standard's auto-arm SIPHON_AUTO_RANGE; his own
 * half only), then fires by itself (see soulSiphonTrigger). Pressing W again unarms it.
 */
function armSoulSiphon(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.demzoSiphonArmed || fighter.demzoGulpingSunray || fighter.demzoDigestTimer > 0) return false;
  fighter.demzoSiphonArmed = true;
  sim.emitEvent({
    type: 'skill',
    team: fighter.team,
    warriorId: fighter.warriorId,
    skillId: 'soul_siphon_armed',
    x: fighter.x,
    z: fighter.z,
  });
  // Nothing is spent until it fires (the trigger check runs this same tick)
  return false;
}

/** Soul Siphon's arm toggle hooks: unarming costs nothing (the cooldown only starts after a meal) */
const SOUL_SIPHON_ARMED: ArmedSkillHooks = {
  isArmed: (fighter) => fighter.demzoSiphonArmed,
  disarm: (fighter) => {
    fighter.demzoSiphonArmed = false;
  },
  trigger: (fighter, sim) => soulSiphonTrigger(fighter, sim),
};

/**
 * Armed Soul Siphon's trigger, checked every tick while armed: if an enemy Sunray is active
 * within reach (Classic SIPHON_RANGE, Standard's SIPHON_AUTO_RANGE; his own half only), grab the
 * beam and pull it into Demzo's mouth (channeled gulp: cooldown & digest wait until the gulp
 * ends). Otherwise stretch out, eat an enemy ball, skeleton, or airborne Cat Yarnball, +SIPHON_HEAL HP,
 * grow, digest for DEMZO_DIGEST_SEC. Returns true when it ate (the sim counts the cast); either way it is
 * no longer armed once it fired. Nothing in reach (or full HP): it keeps waiting.
 */
function soulSiphonTrigger(fighter: FighterState, sim: GameSimulation): boolean {
  if (!fighter.demzoSiphonArmed || fighter.demzoGulpingSunray || fighter.demzoDigestTimer > 0) return false;
  // Standard's automatic Siphon only fires on something closer than Classic's reach
  const range = siphonRangeFor(sim.isClassicMode());

  // A Sunray in reach is always worth grabbing (any HP: it stops the beam and feeds souls). In a 2v2,
  // any enemy Sun's beam in reach (the first in slot order)
  const opponent = sim.getOpponent(fighter);
  const court = sim.getCourt();
  const courtHalfWidth = court.halfWidth;
  for (const sun of sim.isTeamMatch() ? sim.enemiesOf(fighter.team) : [opponent]) {
    const sunrayTarget = findSunrayGulpTarget(fighter, sun, range, courtHalfWidth, court);
    if (!sunrayTarget) continue;
    fighter.demzoSiphonArmed = false;
    sim.startSunrayGulp(fighter, sun, sunrayTarget.grabX, sunrayTarget.grabZ);
    // Cooldown and digest stay paused until the gulp ends
    return false;
  }

  // Standard mode only auto-eats regular balls at/below SIPHON_STANDARD_MAX_HP, and regular
  // projectile siphon keeps waiting at full HP; an enemy Hellfire column can always be siphoned
  // (like Sunray) so a full-HP Demzo can still extinguish an incoming column without taking direct ticks first
  const threats = sim.reactiveThreatsFor(fighter);
  let target: SiphonMeal | null;
  if (!canSiphonRegularMeal(fighter, sim.isClassicMode())) {
    const hellfireOnly = threats.filter((p) => p.ownerTeam !== fighter.team && isHellfireProjectile(p));
    target = hellfireOnly.length > 0 ? findSiphonMeal(fighter, hellfireOnly, [], range, undefined) : null;
  } else {
    // 2v2: only what threatens him (no shot flying strictly at his teammate, no skeleton on his
    // teammate), and the nearest enemy Cat's Yarnball in flight
    const yarnCat = sim.isTeamMatch()
      ? siphonYarnCat(fighter, sim.enemiesOf(fighter.team))
      : opponent.warriorId === 'cat'
        ? opponent
        : undefined;
    target = findSiphonMeal(
      fighter,
      threats,
      sim.reactiveSkeletonsFor(fighter),
      range,
      yarnCat,
    );
  }
  if (!target) return false;

  const eatenHellfire = target.proj !== null && isHellfireProjectile(target.proj);
  fighter.demzoSiphonArmed = false;
  fighter.demzoGrabX = target.x;
  fighter.demzoGrabZ = target.z;
  fighter.demzoGrabTimer = DEMZO_GRAB_SEC;
  if (target.proj) {
    sim.removeProjectile(target.proj);
    // Eating a Skeleton Ball stops it without sending it back: it bursts open right where it was grabbed.
    // A shot an enemy Skelly Belly's Requiem was speeding up leaves its Skeleton there the same way
    if (target.proj.isSkeletonBall) {
      if (sim.ballLeavesSkeleton(target.proj)) sim.burstSkeletonBall(target.proj, target.x, target.z, 'siphon');
    } else sim.endRequiemShot(target.proj, 'siphon', target.x, target.z);
  }
  if (target.skel) sim.eatSkeleton(target.skel);
  if (target.yarnCat) sim.consumeYarnLob(target.yarnCat.id);

  // Heal first, burn second: resolve the Soul Siphon heal and Soul stack immediately on absorb
  // before Hellfire's lingering burn is applied so a low-HP clutch siphon still saves Demzo
  const heal = sim.isSubSkillEnabled(fighter.id, 'demzo_siphon_heal') ? SIPHON_HEAL : 0;
  fighter.hp = Math.min(fighter.maxHp, fighter.hp + heal);
  const before = fighter.siphonStacks;
  fighter.siphonStacks = Math.min(SIPHON_MAX_STACKS, fighter.siphonStacks + 1);
  fighter.radius = FIGHTER_RADIUS * siphonScale(fighter.siphonStacks);
  fighter.demzoDigestTimer = DEMZO_DIGEST_SEC;
  fighter.vx = 0;
  const mouth = computeDemzoMouth(fighter, null);
  fighter.demzoMouthX = mouth.x;
  fighter.demzoMouthY = mouth.y;
  fighter.demzoMouthZ = mouth.z;

  if (eatenHellfire && target.proj) {
    // Extinguished the single column, but eating Hellfire still scorches Demzo with its lingering burn
    // (updateHellfireBurns resolves/refreshes the 3s non-stacking burn and respects demzo_firestorm_burn)
    sim.touchHellfire(fighter, target.proj);
  }

  sim.emitEvent({
    type: 'soul_eat',
    team: fighter.team,
    x: fighter.x,
    z: fighter.z,
    grabX: target.x,
    grabZ: target.z,
    hpGained: heal,
    stacks: fighter.siphonStacks,
    grew: fighter.siphonStacks > before,
  });
  return true;
}

/**
 * E: Hellfire Firestorm - Demzo spews three tall flame columns that
 * start as one tight blaze and fan out as they creep very slowly down the court, so
 * that by the far baseline each gap fits HELLFIRE_END_GAP_FIGHTERS fighters (the sim spreads them).
 * HELLFIRE_TICK_DAMAGE dmg / HELLFIRE_TICK_SEC of contact; Divine Aegis parries columns back.
 */
function hellfire(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.demzoHellfireCastTimer > 0 || fighter.demzoGulpingSunray) return false;
  fighter.demzoHellfireCastTimer = HELLFIRE_CAST_SEC;
  const stacks = attackStacks(fighter, sim);
  const scale = siphonAttackSizeScale(stacks);
  const dims = demzoHellfireDimensions(stacks);
  const bounds = getCourtBounds(sim.getState());
  const halfDepth = Math.min(dims.halfDepth, bounds.halfLength - 0.1);
  const startHalfWidth = Math.min(dims.startHalfWidth, bounds.halfWidth - 0.05);
  const centerX = hellfireCenterX(fighter.x, bounds.halfWidth, dims.endHalfWidth);
  const rawSpawnZ = fighter.z + fighter.facingZ * HELLFIRE_START_OFFSET;
  const spawnZ = Math.max(bounds.minZ + halfDepth, Math.min(bounds.maxZ - halfDepth, rawSpawnZ));
  for (const lane of [0, -1, 1]) {
    const rawColX = centerX + lane * HELLFIRE_START_SPACING;
    const spawnX = Math.max(bounds.minX + startHalfWidth, Math.min(bounds.maxX - startHalfWidth, rawColX));
    const column = sim.spawnProjectile(fighter, {
      spawnX,
      spawnZ,
      vx: 0,
      speed: HELLFIRE_SPEED,
      radius: halfDepth,
      halfWidth: startHalfWidth,
      attackScale: scale,
      damage: HELLFIRE_TICK_DAMAGE,
      damageType: 'burn',
      visualType: 'demzo_hellfire',
      burnShared: true,
      isUltimate: true,
      isSpecial: true,
      swapHand: false,
    });
    sim.startHellfireSpread(column, lane, centerX);
  }
  sim.emitEvent({ type: 'hellfire_start', team: fighter.team, x: fighter.x, z: fighter.z });
  return true;
}

/**
 * Demzo - the soul-eating imp.
 *  Q Ember Toss        (1.0s): 15 dmg ember.
 *  W Soul Siphon       (3.0s after 2s digest): eats the nearest enemy ball within 3 units (Standard auto:
 *                              2.0 units; his own half only) (+5 HP, +10% size, max 20
 *                              souls = 3.0x), or physically grabs an active Sunray
 *                              within that reach and puts it in his mouth (roots Demzo until
 *                              the beam ends or he is interrupted, 0 beam damage, +2 HP &
 *                              +1 Soul per tick), then digests for 2s before the cooldown starts.
 *  E Hellfire Firestorm(6s after 1.5s cast): spews three tall flame columns that start
 *                              as one tight blaze and fan out wider as they creep very
 *                              slowly down the court, 5 dmg per 0.25s of contact.
 *                              By the far baseline each gap fits 1.8 fighters: hide in one.
 *                              Mr. Eyeballs and Bone Walls wear them down over three hits;
 *                              Divine Aegis parries them back diagonally; Flick returns one to
 *                              its caster. Touching one, even to send it back, leaves the
 *                              same linger burn (HELLFIRE_LINGER_*).
 */
export const DEMZO_WARRIOR: WarriorDefinition = {
  id: 'demzo',
  name: 'Demzo',
  maxHp: 100,
  baseMoveSpeed: FIGHTER_MOVE_SPEED,
  attackInterval: DEMZO_EMBER_COOLDOWN_SEC,
  projectileVisual: 'demzo_ember',
  extraProjectileVisuals: ['demzo_hellfire'],
  taunts: ['Feel the heat!', 'Hehehe~', 'Your soul looks tasty!', 'Burn, baby!'],
  innate: {
    name: 'Ember Toss & Soul Siphon',
    description:
      `Auto-throws an ember every ${DEMZO_EMBER_COOLDOWN_SEC}s. Soul Siphon arms itself whenever it is ready and fires on anything within ${SIPHON_AUTO_RANGE} units on his half: at ${SIPHON_STANDARD_MAX_HP} HP or below it eats enemy projectiles, skeletons and airborne Cat Yarnballs (+${SIPHON_HEAL} HP), and at any HP it grabs an active Sunray into his mouth (+1 Soul & +${SIPHON_BEAM_HEAL} HP per tick, up to ${SIPHON_MAX_STACKS} souls).`,
  },
  primary: {
    name: 'Ember Toss',
    attackType: 'projectile',
    shortLabel: 'Ember',
    description: `Throws a burning ember (${STANDARD_ATTACK_DAMAGE} dmg; grows +${Math.round(SIPHON_ATTACK_SIZE_PER_STACK * 100)}% per Soul Siphon stack, up to ${Math.round((1 + SIPHON_ATTACK_SIZE_PER_STACK * SIPHON_MAX_STACKS) * 100)}%). ${DEMZO_EMBER_COOLDOWN_SEC}s cooldown.`,
  },
  onPrimary: fireEmber,
  canPrimary: canCastEmber,
  secondary: {
    name: 'Soul Siphon',
    attackType: 'defense',
    extraTags: ['regen'],
    shortLabel: 'SOUL',
    icon: '👻',
    description:
      `Arm it (press again to unarm; nothing is spent): it waits until something is in reach, then stretchy arms eat the nearest enemy projectile, skeleton, or airborne Cat Yarnball within ${SIPHON_RANGE} units of you on your half (Standard: arms itself and fires within ${SIPHON_AUTO_RANGE} units) (+${SIPHON_HEAL} HP, +${Math.round(SIPHON_GROWTH_PER_STACK * 100)}% body size, and +${Math.round(SIPHON_ATTACK_SIZE_PER_STACK * 100)}% size on Ember Toss and Hellfire Firestorm per soul, up to ${SIPHON_MAX_STACKS} souls); skeletons ascend immediately without leaving a Skull Marker, and eating a Yarnball removes it before it lands. A landed Yarn Patch cannot be eaten. Or physically grab an active Sunray within that reach and put it in your mouth—rooting Demzo until the beam ends or he is interrupted while granting 1 Soul and ${SIPHON_BEAM_HEAL} HP per ${SUNRAY_TICK_SEC}s tick (0 beam damage), then ${DEMZO_DIGEST_SEC}s digesting (you move and cast normally; only Soul Siphon waits). ${SIPHON_COOLDOWN_SEC}s cooldown once digestion ends.`,
    maxCooldown: SIPHON_COOLDOWN_SEC,
    cooldownOnEnd: true,
    castGate: siphonGate,
    armed: SOUL_SIPHON_ARMED,
    onUse: armSoulSiphon,
  },
  ultimate: {
    name: 'Hellfire Firestorm',
    attackType: 'dps',
    shortLabel: 'FIRE',
    icon: '🔥',
    description:
      `Demzo spews three towering columns of hellfire. They leave him as one tight blaze and fan out as they creep very slowly down the court, growing wider and further apart: by the far baseline each gap is ${HELLFIRE_END_GAP_FIGHTERS} fighter widths across. ${HELLFIRE_TICK_DAMAGE} dmg per ${HELLFIRE_TICK_SEC}s of contact (immune to block/wall damage reduction), and whoever gets out of it keeps burning for ${HELLFIRE_LINGER_TICK_DAMAGE} dmg every ${HELLFIRE_LINGER_TICK_SEC}s for ${HELLFIRE_LINGER_BURN_SEC}s (never stacked; going back in stops it, leaving again restarts it), straight to HP through any armor. Parrying a column, Flicking it back or dashing through it still sets you burning: only Cat's leap and Fastboy's Quick Step escape (unless he blinks into the fire). Mr. Eyeballs and Bone Walls shrink a column to ${Math.round(HELLFIRE_GUARD_SHRINK_MULT * 100)}% per hit/tick and flame it out on the ${HELLFIRE_GUARD_ABSORB}rd (a column creeps very slowly while stuck ticking through a Bone Wall until the wall breaks or the column flames out); Divine Aegis parries columns back diagonally like standard projectiles. A Bone Wall it passes through keeps burning for ${HELLFIRE_WALL_BURN_SEC}s once the column is past (${HELLFIRE_LINGER_TICK_DAMAGE} dmg every ${HELLFIRE_WALL_TICK_SEC}s). Continuously burning exposed Skelly Belly skulls for ${SKULL_BURN_SEC}s leaves them Cremated. Hide in a gap or leap over. ${HELLFIRE_COOLDOWN_SEC}s cooldown once the cast finishes.`,
    maxCooldown: HELLFIRE_COOLDOWN_SEC,
    cooldownOnEnd: true,
    kind: 'skill',
  },
  onAutoAttackCycle: fireEmber,
  onUseUltimate: hellfire,
};
