/**
 * Unified, deterministic SkillEntity data model, geometry collision helpers,
 * target-agnostic sourceEntityId-scoped modifier/lock/pose/displacement hooks,
 * and SkillEntityManager.
 *
 * Strict architectural constraint:
 *  - Pure TypeScript only (zero React, Three.js, or DOM imports).
 *  - Zero warrior-name or warrior-type checks inside SkillEntityManager; all lookups go
 *    through `ownerId`, `resolveClosestEnemy(actor, entities)`, and `SkillEntity` tags.
 */
import { isDamageReductionImmune, isSizeReductionImmune, type PositionedTeamEntity, type TickHitGuard } from './combatHooks';
import type { GameSimulation } from './simulation';
import { teamOfSlot } from './teams';
import type { FighterId, FighterState, Team } from './types';

// =====================================================================================
// 1. Core SkillEntity Types
// =====================================================================================

export type SkillSlot = 'Q' | 'W' | 'E';

export type SkillAnchorMode = 'detached' | 'offsetFromOwner' | 'attachedToOwner';

export interface SkillAnchor {
  mode: SkillAnchorMode;
  offsetDistance?: number;
  offsetLateral?: number;
  followFacing?: boolean;
}

export type SkillEntityTag =
  | 'projectile'
  | 'beam'
  | 'extending'
  | 'sweep'
  | 'blocker'
  | 'reflector'
  | 'canceler'
  | 'summon'
  | 'wall'
  | 'aura'
  | 'dps'
  | 'unblockable'
  | 'undodgeable';

export type SkillEntityLifecycleState =
  | 'startup'
  | 'active'
  | 'extending'
  | 'sweeping'
  | 'stuck'
  | 'retracting'
  | 'fading'
  | 'expired';

export type SkillHitbox =
  | {
      kind: 'circle';
      radius: number;
    }
  | {
      kind: 'rect';
      halfWidth: number;
      halfDepth: number;
    }
  | {
      /** Swept whip / arc body from `(startX, startZ)` out to `(fromTipX..toTipX, endZ)` */
      kind: 'arc';
      startX: number;
      startZ: number;
      endZ: number;
      fromTipX: number;
      toTipX: number;
      halfThickness: number;
      /** Optional radial cap around the origin for polar sector arcs */
      radius?: number;
    }
  | {
      /** Directed segment / capsule ray from `(startX, startZ)` to `(endX, endZ)` with `halfWidth` */
      kind: 'ray';
      startX: number;
      startZ: number;
      endX: number;
      endZ: number;
      halfWidth: number;
    }
  | {
      /** Forward cone sector originating at entity `position` along `angle` */
      kind: 'cone';
      radius: number;
      halfAngleRad: number;
    }
  | {
      /**
       * C-curve band: a circular arc whose apex (middle) sits at entity `position`, bulging along
       * `angle`. Its pivot (center of curvature) is `radius` behind the apex; the arc spans
       * `halfAngleRad` each side of facing and is `halfThickness` thick each way (a swept capsule).
       */
      kind: 'crescent';
      radius: number;
      halfAngleRad: number;
      halfThickness: number;
    }
  | {
      /**
       * Wedge / cone footprint: an isosceles triangle centered (halfway along its length) on entity
       * `position`. Its base, `2 * halfWidth` across, leads `length / 2` ahead along `angle`; its
       * apex trails `length / 2` behind.
       */
      kind: 'triangle';
      length: number;
      halfWidth: number;
    };

export interface SkillEntityLinks {
  linkedEntityId: number | null;
  linkedWarriorId?: FighterId | null;
}

export type SkillEntityDataValue = number | boolean | string | null;
export type SkillEntityData = Record<string, SkillEntityDataValue>;

export type SkillCancelReason =
  | 'manual'
  | 'toggle_off'
  | 'parried'
  | 'reflected'
  | 'blocked_by_wall'
  | 'blocked_by_winion'
  | 'cancelled_by_canceler'
  | 'interrupted'
  | 'owner_death'
  | 'round_reset';

/**
 * Runtime SkillEntity instance managed by SkillEntityManager.
 * Implements `PositionedTeamEntity` (`x`, `z`, `ownerTeam`, `active`, `id`) so any SkillEntity
 * works directly with `resolveClosestEnemy(actor, entities)`.
 */
export interface SkillEntity extends PositionedTeamEntity {
  readonly id: number;
  readonly skillId: string;
  /** The fighter (slot) that cast it; `ownerTeam` is that fighter's team (the same number in 1v1) */
  readonly ownerId: FighterId;
  readonly slot: SkillSlot;

  /** 3D court transform (`x` lateral, `y` vertical height, `z` court depth) */
  position: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
  /** Unit ground-plane facing vector `(x, z)` */
  facing: { x: number; z: number };
  /** Ground-plane facing angle in radians (`atan2(facing.x, facing.z)`) */
  angle: number;
  hitbox: SkillHitbox;
  anchor: SkillAnchor;

  tags: SkillEntityTag[];
  state: SkillEntityLifecycleState;
  elapsed: number;
  /** Total lifetime in seconds (`Infinity` or `<= 0` when open-ended until spent/toggled) */
  duration: number;
  cancelled: boolean;
  links: SkillEntityLinks;

  /** Optional health pool for target-agnostic HP drain / destructible SkillEntity skills */
  hp?: number;
  maxHp?: number;

  /**
   * Per-entity / per-state hit target guard (`'warrior:0'`, `'entity:3'`, `'proj:9'`, etc.).
   * Resettable on explicit state transitions such as `'extending' -> 'sweeping'`.
   */
  readonly hitTargetIds: Set<string>;

  /** JSON-serializable skill-specific runtime fields (lane coordinates, parry counters, etc.) */
  data: SkillEntityData;

  /** Synced PositionedTeamEntity fields for zero-allocation `resolveClosestEnemy` */
  x: number;
  z: number;
  ownerTeam: Team;
  active: boolean;
}

/** Pure JSON-serializable snapshot of a SkillEntity for state cloning & network sync. */
export interface SkillEntitySnapshot {
  id: number;
  skillId: string;
  ownerId: FighterId;
  slot: SkillSlot;
  position: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
  facing: { x: number; z: number };
  angle: number;
  hitbox: SkillHitbox;
  anchor: SkillAnchor;
  tags: SkillEntityTag[];
  state: SkillEntityLifecycleState;
  elapsed: number;
  duration: number;
  cancelled: boolean;
  links: SkillEntityLinks;
  hp?: number;
  maxHp?: number;
  hitTargetIds: string[];
  data: SkillEntityData;
}

// =====================================================================================
// 2. Standardized Skill Handler Contract
// =====================================================================================

export interface SkillDefinition {
  readonly skillId: string;
  readonly slot: SkillSlot;
  readonly defaultTags: readonly SkillEntityTag[];
  readonly defaultAnchor: SkillAnchor;
  /**
   * Named spatial / timing tuning for the skill (offsetDistance, zone dimensions, windows...),
   * exposed on the definition so spacing and reach can be tuned in one place.
   */
  readonly tuning?: Readonly<Record<string, number | boolean>>;
  /**
   * A detached entity that still ends with the round (KO / time-up), like anchored ones do: e.g. a
   * status effect riding on a target, which must not linger on the end screen
   */
  readonly endsWithRound?: boolean;
  onSpawn(entity: SkillEntity, sim: GameSimulation): void;
  onTick(entity: SkillEntity, dt: number, sim: GameSimulation): void;
  onCollideEntity(self: SkillEntity, other: SkillEntity, sim: GameSimulation): void;
  onCollideWarrior(self: SkillEntity, warrior: FighterState, sim: GameSimulation): void;
  onCancel(entity: SkillEntity, reason: SkillCancelReason, sim: GameSimulation): void;
  onExpire(entity: SkillEntity, sim: GameSimulation): void;
}

// =====================================================================================
// 3. Generic Modifier, Lock, Pose & Displacement Hook System (sourceEntityId-scoped)
// =====================================================================================

export type ModifierTargetKind = 'warrior' | 'entity';

export interface ScopedArmorLayer {
  id: string;
  hp: number;
  maxHp: number;
  priority: number;
}

/**
 * Target-agnostic modifier scoped to `sourceEntityId`.
 * Can attach to ANY warrior (`targetKind: 'warrior'`) or ANY SkillEntity (`targetKind: 'entity'`).
 */
export interface ScopedModifier {
  sourceEntityId: number;
  targetKind: ModifierTargetKind;
  targetId: number;
  /** Cooldown duration multiplier (`0.5` = 50% cooldown duration = 2x faster cooldown recovery, matching `WITCH_RITUAL_COOLDOWN_MULT`) */
  cdrMultiplier?: number;
  speedMultiplier?: number;
  armorLayers?: ScopedArmorLayer[];
  hpDrainPerSec?: number;
  hpDrainAccum?: number;
}

/** Caster / warrior action locks keyed by `sourceEntityId`. */
export interface ScopedLock {
  sourceEntityId: number;
  targetId: FighterId;
  moveLock: boolean;
  castLock: boolean;
  cancelLock: boolean;
  /** Optional independent lock duration (`null` = lasts until `sourceEntityId` teardown) */
  remainingSec: number | null;
  /** Optional callback key fired when a timed lock naturally finishes before entity expiry */
  startUltCooldownOnRelease?: boolean;
}

/** Extensible caster pose tag (`cast`, `channel`, `block`, `leap`, `turnAround`, ...). */
export type CasterPose = 'cast' | 'channel' | 'block' | 'leap' | 'turnAround' | (string & {});

export interface ScopedPose {
  sourceEntityId: number;
  targetId: FighterId;
  pose: CasterPose;
  priority: number;
  remainingSec: number | null;
}

/** Generic warrior movement / displacement hook (e.g. cross-court knockback throw or dash). */
export interface ScopedDisplacement {
  sourceEntityId: number;
  targetId: FighterId;
  fromX: number;
  targetX: number;
  fromZ: number;
  targetZ: number;
  elapsed: number;
  duration: number;
  easing: 'linear' | 'easeOutQuad';
  /** Persist even if the spawning detached entity expires mid-flight */
  persistAfterSourceExpiry?: boolean;
  tag?: string;
}

/** Read-only per-fighter hook summary exposed on GameStateSnapshot for HUD, rigs, and AI. */
export interface FighterHookSummary {
  moveLock: boolean;
  castLock: boolean;
  cancelLock: boolean;
  /** Remaining timed castLock duration in seconds (0 when unlocked) */
  castLockRemaining: number;
  cdrMultiplier: number;
  speedMultiplier: number;
  armorHp: number;
  hpDrainPerSec: number;
  pose: CasterPose | null;
}

export interface SkillHooksSnapshot {
  modifiers: ScopedModifier[];
  locks: ScopedLock[];
  poses: ScopedPose[];
  displacements: ScopedDisplacement[];
}

export function createEmptyFighterHookSummary(): FighterHookSummary {
  return {
    moveLock: false,
    castLock: false,
    cancelLock: false,
    castLockRemaining: 0,
    cdrMultiplier: 1,
    speedMultiplier: 1,
    armorHp: 0,
    hpDrainPerSec: 0,
    pose: null,
  };
}

// =====================================================================================
// 4. Deterministic 2D Ground-Plane (x, z) Hitbox Collision Helpers
// =====================================================================================

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/** Closest distance squared from point `(px, pz)` to line segment `(ax, az) -> (bx, bz)`. */
export function pointToSegmentDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 1e-12) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = clamp(((px - ax) * vx + (pz - az) * vz) / lenSq, 0, 1);
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

/** Tests whether `hitbox` at `(posX, posZ, angle)` overlaps a circle at `(cx, cz)` with `radius`. */
export function hitboxHitsCircle(
  posX: number,
  posZ: number,
  angle: number,
  hitbox: Readonly<SkillHitbox>,
  cx: number,
  cz: number,
  radius: number,
): boolean {
  switch (hitbox.kind) {
    case 'circle': {
      const dx = cx - posX;
      const dz = cz - posZ;
      const r = hitbox.radius + radius;
      return dx * dx + dz * dz <= r * r;
    }
    case 'rect': {
      return (
        Math.abs(cx - posX) <= hitbox.halfWidth + radius &&
        Math.abs(cz - posZ) <= hitbox.halfDepth + radius
      );
    }
    case 'ray': {
      // Axis-aligned lane ray fast path (exact parity with lane thrusts) + general rotated capsule ray
      if (Math.abs(hitbox.endX - hitbox.startX) <= 1e-6) {
        const minZ = Math.min(hitbox.startZ, hitbox.endZ);
        const maxZ = Math.max(hitbox.startZ, hitbox.endZ);
        return (
          Math.abs(cx - hitbox.startX) <= hitbox.halfWidth + radius &&
          cz >= minZ - radius &&
          cz <= maxZ + radius
        );
      }
      const r = hitbox.halfWidth + radius;
      return (
        pointToSegmentDistSq(cx, cz, hitbox.startX, hitbox.startZ, hitbox.endX, hitbox.endZ) <=
        r * r
      );
    }
    case 'arc': {
      const spanZ = hitbox.endZ - hitbox.startZ;
      const dir = spanZ >= 0 ? 1 : -1;
      if ((cz - hitbox.startZ) * dir < -radius || (cz - hitbox.endZ) * dir > radius + 0.3) {
        return false;
      }
      if (hitbox.radius !== undefined) {
        const dx = cx - hitbox.startX;
        const dz = cz - hitbox.startZ;
        const rMax = hitbox.radius + radius;
        if (dx * dx + dz * dz > rMax * rMax) return false;
      }
      const frac = Math.abs(spanZ) < 1e-3 ? 1 : clamp((cz - hitbox.startZ) / spanZ, 0, 1);
      const fromX = hitbox.startX + (hitbox.fromTipX - hitbox.startX) * frac;
      const toX = hitbox.startX + (hitbox.toTipX - hitbox.startX) * frac;
      const reach = hitbox.halfThickness + radius;
      return cx >= Math.min(fromX, toX) - reach && cx <= Math.max(fromX, toX) + reach;
    }
    case 'cone': {
      const dx = cx - posX;
      const dz = cz - posZ;
      const distSq = dx * dx + dz * dz;
      const maxR = hitbox.radius + radius;
      if (distSq > maxR * maxR) return false;
      const dist = Math.sqrt(distSq);
      if (dist <= radius + 1e-6) return true;
      const dirAngle = Math.atan2(dx, dz);
      let diff = dirAngle - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const angularPad = Math.asin(clamp(radius / dist, 0, 1));
      return Math.abs(diff) <= hitbox.halfAngleRad + angularPad;
    }
    case 'crescent': {
      const q = crescentClosestPoint(posX, posZ, angle, hitbox, cx, cz);
      const dx = cx - q.x;
      const dz = cz - q.z;
      const r = hitbox.halfThickness + radius;
      return dx * dx + dz * dz <= r * r;
    }
    case 'triangle': {
      const t = triangleVertices(posX, posZ, angle, hitbox);
      if (pointInTriangle(cx, cz, t)) return true;
      const rSq = radius * radius;
      return (
        pointToSegmentDistSq(cx, cz, t[0], t[1], t[2], t[3]) <= rSq ||
        pointToSegmentDistSq(cx, cz, t[0], t[1], t[4], t[5]) <= rSq ||
        pointToSegmentDistSq(cx, cz, t[2], t[3], t[4], t[5]) <= rSq
      );
    }
  }
}

/**
 * World corners of a `triangle` hitbox: `[apexX, apexZ, baseLeftX, baseLeftZ, baseRightX, baseRightZ]`
 * (left / right of the facing seen from above; the order never matters to the tests below).
 */
export function triangleVertices(
  posX: number,
  posZ: number,
  angle: number,
  hitbox: Readonly<Extract<SkillHitbox, { kind: 'triangle' }>>,
): [number, number, number, number, number, number] {
  const fx = Math.sin(angle);
  const fz = Math.cos(angle);
  const half = hitbox.length * 0.5;
  const baseX = posX + fx * half;
  const baseZ = posZ + fz * half;
  // Lateral axis: the facing turned a quarter (x, z) -> (z, -x)
  const lx = fz * hitbox.halfWidth;
  const lz = -fx * hitbox.halfWidth;
  return [posX - fx * half, posZ - fz * half, baseX + lx, baseZ + lz, baseX - lx, baseZ - lz];
}

/** Point-in-triangle by edge signs (inclusive of the edges; either winding). */
function pointInTriangle(px: number, pz: number, t: Readonly<[number, number, number, number, number, number]>): boolean {
  const d1 = (px - t[2]) * (t[1] - t[3]) - (t[0] - t[2]) * (pz - t[3]);
  const d2 = (px - t[4]) * (t[3] - t[5]) - (t[2] - t[4]) * (pz - t[5]);
  const d3 = (px - t[0]) * (t[5] - t[1]) - (t[4] - t[0]) * (pz - t[1]);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

/** Separating-axis test: a triangle vs an axis-aligned box `(rx, rz, halfW, halfD)`. */
function triangleHitsBox(
  t: Readonly<[number, number, number, number, number, number]>,
  rx: number,
  rz: number,
  halfW: number,
  halfD: number,
): boolean {
  // Box axes (x, z)
  if (Math.max(t[0], t[2], t[4]) < rx - halfW || Math.min(t[0], t[2], t[4]) > rx + halfW) return false;
  if (Math.max(t[1], t[3], t[5]) < rz - halfD || Math.min(t[1], t[3], t[5]) > rz + halfD) return false;
  // The triangle's three edge normals
  for (let i = 0; i < 3; i++) {
    const ax = t[i * 2];
    const az = t[i * 2 + 1];
    const bx = t[((i + 1) % 3) * 2];
    const bz = t[((i + 1) % 3) * 2 + 1];
    const nx = bz - az;
    const nz = -(bx - ax);
    let triMin = Infinity;
    let triMax = -Infinity;
    for (let k = 0; k < 3; k++) {
      const p = t[k * 2] * nx + t[k * 2 + 1] * nz;
      if (p < triMin) triMin = p;
      if (p > triMax) triMax = p;
    }
    const center = rx * nx + rz * nz;
    const extent = halfW * Math.abs(nx) + halfD * Math.abs(nz);
    if (triMax < center - extent || triMin > center + extent) return false;
  }
  return true;
}

/**
 * Closest point on a crescent hitbox's centerline arc to `(px, pz)`, plus `theta`: its signed
 * angle off the entity's facing (positive = the caster's left, negative = the caster's right,
 * for a y-up court seen from above), clamped to the arc's span.
 */
export function crescentClosestPoint(
  posX: number,
  posZ: number,
  angle: number,
  hitbox: Readonly<Extract<SkillHitbox, { kind: 'crescent' }>>,
  px: number,
  pz: number,
): { x: number; z: number; theta: number } {
  const pivotX = posX - Math.sin(angle) * hitbox.radius;
  const pivotZ = posZ - Math.cos(angle) * hitbox.radius;
  const dx = px - pivotX;
  const dz = pz - pivotZ;
  let diff = dx * dx + dz * dz <= 1e-12 ? 0 : Math.atan2(dx, dz) - angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const theta = clamp(diff, -hitbox.halfAngleRad, hitbox.halfAngleRad);
  const a = angle + theta;
  return {
    x: pivotX + Math.sin(a) * hitbox.radius,
    z: pivotZ + Math.cos(a) * hitbox.radius,
    theta,
  };
}

/** Tests whether `hitbox` at `(posX, posZ, angle)` overlaps an axis-aligned box `(rx, rz, halfW, halfD)`. */
export function hitboxHitsRect(
  posX: number,
  posZ: number,
  angle: number,
  hitbox: Readonly<SkillHitbox>,
  rx: number,
  rz: number,
  halfW: number,
  halfD: number,
): boolean {
  switch (hitbox.kind) {
    case 'circle': {
      // Exact box-with-halfWidth parity: matches `Math.abs(dx) <= halfW + circleR && Math.abs(dz) <= halfD + circleR`
      return (
        Math.abs(rx - posX) <= halfW + hitbox.radius &&
        Math.abs(rz - posZ) <= halfD + hitbox.radius
      );
    }
    case 'rect': {
      return (
        Math.abs(rx - posX) <= hitbox.halfWidth + halfW &&
        Math.abs(rz - posZ) <= hitbox.halfDepth + halfD
      );
    }
    case 'ray': {
      if (Math.abs(hitbox.endX - hitbox.startX) <= 1e-6) {
        const minZ = Math.min(hitbox.startZ, hitbox.endZ);
        const maxZ = Math.max(hitbox.startZ, hitbox.endZ);
        return (
          Math.abs(rx - hitbox.startX) <= hitbox.halfWidth + halfW &&
          rz + halfD >= minZ &&
          rz - halfD <= maxZ
        );
      }
      const approxR = Math.hypot(halfW, halfD);
      return hitboxHitsCircle(posX, posZ, angle, hitbox, rx, rz, approxR);
    }
    case 'arc': {
      const spanZ = hitbox.endZ - hitbox.startZ;
      const dir = spanZ >= 0 ? 1 : -1;
      if ((rz - hitbox.startZ) * dir < -halfD || (rz - hitbox.endZ) * dir > halfD + 0.3) {
        return false;
      }
      const frac = Math.abs(spanZ) < 1e-3 ? 1 : clamp((rz - hitbox.startZ) / spanZ, 0, 1);
      const fromX = hitbox.startX + (hitbox.fromTipX - hitbox.startX) * frac;
      const toX = hitbox.startX + (hitbox.toTipX - hitbox.startX) * frac;
      const reach = hitbox.halfThickness + halfW;
      return rx >= Math.min(fromX, toX) - reach && rx <= Math.max(fromX, toX) + reach;
    }
    case 'cone': {
      const closestX = clamp(posX, rx - halfW, rx + halfW);
      const closestZ = clamp(posZ, rz - halfD, rz + halfD);
      return hitboxHitsCircle(posX, posZ, angle, hitbox, closestX, closestZ, 0.01);
    }
    case 'crescent': {
      // Nearest arc point to the box center, then the box point nearest that arc point
      const q = crescentClosestPoint(posX, posZ, angle, hitbox, rx, rz);
      const closestX = clamp(q.x, rx - halfW, rx + halfW);
      const closestZ = clamp(q.z, rz - halfD, rz + halfD);
      return hitboxHitsCircle(posX, posZ, angle, hitbox, closestX, closestZ, 0.01);
    }
    case 'triangle':
      return triangleHitsBox(triangleVertices(posX, posZ, angle, hitbox), rx, rz, halfW, halfD);
  }
}

/** Tests whether two SkillEntity hitboxes overlap in world `(x, z)` space. */
export function skillEntitiesOverlap(a: Readonly<SkillEntity>, b: Readonly<SkillEntity>): boolean {
  if (b.hitbox.kind === 'circle') {
    return hitboxHitsCircle(a.position.x, a.position.z, a.angle, a.hitbox, b.position.x, b.position.z, b.hitbox.radius);
  }
  if (a.hitbox.kind === 'circle') {
    return hitboxHitsCircle(b.position.x, b.position.z, b.angle, b.hitbox, a.position.x, a.position.z, a.hitbox.radius);
  }
  if (b.hitbox.kind === 'rect') {
    return hitboxHitsRect(
      a.position.x,
      a.position.z,
      a.angle,
      a.hitbox,
      b.position.x,
      b.position.z,
      b.hitbox.halfWidth,
      b.hitbox.halfDepth,
    );
  }
  if (a.hitbox.kind === 'rect') {
    return hitboxHitsRect(
      b.position.x,
      b.position.z,
      b.angle,
      b.hitbox,
      a.position.x,
      a.position.z,
      a.hitbox.halfWidth,
      a.hitbox.halfDepth,
    );
  }
  // Ray/Arc/Cone vs Ray/Arc/Cone fallback: sample representative points along `b` against `a`
  const samples = sampleHitboxPoints(b);
  for (const pt of samples) {
    if (hitboxHitsCircle(a.position.x, a.position.z, a.angle, a.hitbox, pt.x, pt.z, pt.r)) {
      return true;
    }
  }
  return false;
}

function sampleHitboxPoints(entity: Readonly<SkillEntity>): Array<{ x: number; z: number; r: number }> {
  const hb = entity.hitbox;
  if (hb.kind === 'crescent') {
    const out: Array<{ x: number; z: number; r: number }> = [];
    const pivotX = entity.position.x - Math.sin(entity.angle) * hb.radius;
    const pivotZ = entity.position.z - Math.cos(entity.angle) * hb.radius;
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const a = entity.angle - hb.halfAngleRad + (2 * hb.halfAngleRad * i) / n;
      out.push({ x: pivotX + Math.sin(a) * hb.radius, z: pivotZ + Math.cos(a) * hb.radius, r: hb.halfThickness });
    }
    return out;
  }
  if (hb.kind === 'ray') {
    const out: Array<{ x: number; z: number; r: number }> = [];
    // Dense enough (spacing <= max(halfWidth, 0.15)) that thin zones (e.g. a C-curve band) never slip between samples
    const len = Math.hypot(hb.endX - hb.startX, hb.endZ - hb.startZ);
    const n = Math.min(96, Math.max(4, Math.ceil(len / Math.max(0.15, hb.halfWidth))));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      out.push({
        x: hb.startX + (hb.endX - hb.startX) * t,
        z: hb.startZ + (hb.endZ - hb.startZ) * t,
        r: hb.halfWidth,
      });
    }
    return out;
  }
  if (hb.kind === 'arc') {
    const out: Array<{ x: number; z: number; r: number }> = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      out.push({
        x: hb.startX + ((hb.fromTipX + hb.toTipX) * 0.5 - hb.startX) * t,
        z: hb.startZ + (hb.endZ - hb.startZ) * t,
        r: hb.halfThickness + Math.abs(hb.toTipX - hb.fromTipX) * 0.5 * t,
      });
    }
    return out;
  }
  if (hb.kind === 'triangle') {
    // Apex to base along the centerline, each sample as wide as the wedge is there
    const out: Array<{ x: number; z: number; r: number }> = [];
    const fx = Math.sin(entity.angle);
    const fz = Math.cos(entity.angle);
    const half = hb.length * 0.5;
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const along = -half + hb.length * t;
      out.push({ x: entity.position.x + fx * along, z: entity.position.z + fz * along, r: hb.halfWidth * t });
    }
    return out;
  }
  return [{ x: entity.position.x, z: entity.position.z, r: hb.kind === 'cone' ? hb.radius * 0.5 : 0.5 }];
}

/**
 * Generic stop-on-contact search for an `extending` ray hitbox: the smallest fraction (0..1) of
 * `extending`'s current ray (from its start toward its end) at which it already overlaps
 * `other`, with the world contact point at that fraction's tip. Null when they do not overlap
 * at all or `extending` is not a ray. Deterministic bisection (fixed iteration count).
 */
export function findExtendingContact(
  extending: Readonly<SkillEntity>,
  other: Readonly<SkillEntity>,
): { fraction: number; x: number; z: number } | null {
  const hb = extending.hitbox;
  if (hb.kind !== 'ray') return null;
  // One fixed order: `other`'s shape tested against the ray as a flat-fronted lane (its half-width is
  // lateral only). The reverse order samples the ray as round-capped circles, which would stop the
  // tip a whole half-width short of thin zones such as a C-curve band.
  const overlaps = (probe: Readonly<SkillEntity>): boolean => skillEntitiesOverlap(probe, other);
  if (!overlaps(extending)) return null;
  const probeHitbox = { ...hb };
  const probe: SkillEntity = { ...(extending as SkillEntity), hitbox: probeHitbox };
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) * 0.5;
    probeHitbox.endX = hb.startX + (hb.endX - hb.startX) * mid;
    probeHitbox.endZ = hb.startZ + (hb.endZ - hb.startZ) * mid;
    if (overlaps(probe)) hi = mid;
    else lo = mid;
  }
  return {
    fraction: hi,
    x: hb.startX + (hb.endX - hb.startX) * hi,
    z: hb.startZ + (hb.endZ - hb.startZ) * hi,
  };
}

/** Bounding circle (center + radius) of any SkillEntity hitbox, for beam / lob style legacy bridges. */
export function skillEntityBoundingCircle(entity: Readonly<SkillEntity>): { x: number; z: number; radius: number } {
  const hb = entity.hitbox;
  switch (hb.kind) {
    case 'circle':
      return { x: entity.position.x, z: entity.position.z, radius: hb.radius };
    case 'rect':
      return { x: entity.position.x, z: entity.position.z, radius: Math.hypot(hb.halfWidth, hb.halfDepth) };
    case 'crescent': {
      // Chord midpoint of the C, radius reaching both tips and the apex band
      const sagitta = hb.radius * (1 - Math.cos(hb.halfAngleRad));
      const cx = entity.position.x - Math.sin(entity.angle) * sagitta * 0.5;
      const cz = entity.position.z - Math.cos(entity.angle) * sagitta * 0.5;
      const halfChord = hb.radius * Math.sin(hb.halfAngleRad);
      return { x: cx, z: cz, radius: Math.hypot(halfChord, sagitta * 0.5) + hb.halfThickness };
    }
    case 'cone':
      return { x: entity.position.x, z: entity.position.z, radius: hb.radius };
    case 'ray': {
      const mx = (hb.startX + hb.endX) * 0.5;
      const mz = (hb.startZ + hb.endZ) * 0.5;
      return { x: mx, z: mz, radius: Math.hypot(hb.endX - mx, hb.endZ - mz) + hb.halfWidth };
    }
    case 'arc': {
      const mx = (hb.startX + (hb.fromTipX + hb.toTipX) * 0.5) * 0.5;
      const mz = (hb.startZ + hb.endZ) * 0.5;
      return { x: mx, z: mz, radius: Math.abs(hb.endZ - hb.startZ) * 0.5 + Math.abs(hb.toTipX - hb.fromTipX) + hb.halfThickness };
    }
    case 'triangle':
      // Centered halfway along it: the base corners are the farthest points
      return { x: entity.position.x, z: entity.position.z, radius: Math.hypot(hb.length * 0.5, hb.halfWidth) };
  }
}

export function hasSkillTag(
  entity: Readonly<Pick<SkillEntity, 'tags'>>,
  tag: SkillEntityTag,
): boolean {
  return entity.tags.includes(tag);
}

export function cloneHitbox(hitbox: Readonly<SkillHitbox>): SkillHitbox {
  return { ...hitbox };
}

// =====================================================================================
// 5. SkillEntityManager
// =====================================================================================

export interface SpawnSkillEntityOptions {
  skillId: string;
  ownerId: FighterId;
  slot?: SkillSlot;
  position?: { x: number; y?: number; z: number };
  velocity?: { x?: number; y?: number; z?: number };
  facing?: { x: number; z: number };
  hitbox: SkillHitbox;
  anchor?: SkillAnchor;
  tags?: readonly SkillEntityTag[];
  state?: SkillEntityLifecycleState;
  duration?: number;
  hp?: number;
  maxHp?: number;
  links?: Partial<SkillEntityLinks>;
  data?: SkillEntityData;
}

export class SkillEntityManager {
  private nextEntityId = 1;
  private readonly definitions = new Map<string, SkillDefinition>();
  /** Active SkillEntity instances, strictly maintained in ascending `id` order. */
  private entities: SkillEntity[] = [];

  /** Target-agnostic modifiers, locks, poses, and displacements keyed by `sourceEntityId`. */
  private modifiers: ScopedModifier[] = [];
  private locks: ScopedLock[] = [];
  private poses: ScopedPose[] = [];
  private displacements: ScopedDisplacement[] = [];

  public registerDefinition(definition: SkillDefinition): void {
    this.definitions.set(definition.skillId, definition);
  }

  public getDefinition(skillId: string): SkillDefinition | undefined {
    return this.definitions.get(skillId);
  }

  public getNextEntityId(): number {
    return this.nextEntityId;
  }

  public getEntities(): readonly SkillEntity[] {
    return this.entities;
  }

  public getEntityById(id: number): SkillEntity | undefined {
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.id === id) return e;
    }
    return undefined;
  }

  /**
   * Match / round reset: clears all entities, strips all `sourceEntityId` locks, modifiers,
   * poses, and displacements, and resets `nextEntityId = 1`.
   */
  public reset(): void {
    this.nextEntityId = 1;
    this.entities = [];
    this.modifiers = [];
    this.locks = [];
    this.poses = [];
    this.displacements = [];
  }

  // -----------------------------------------------------------------------------------
  // Entity Lifecycle & Spawning
  // -----------------------------------------------------------------------------------

  public spawn(options: SpawnSkillEntityOptions, sim: GameSimulation): SkillEntity {
    const def = this.definitions.get(options.skillId);
    const owner = sim.getFighterById(options.ownerId);
    const anchor: SkillAnchor = options.anchor
      ? { ...options.anchor }
      : def
        ? { ...def.defaultAnchor }
        : { mode: 'detached' };

    const facing = options.facing
      ? { x: options.facing.x, z: options.facing.z }
      : { x: 0, z: owner.facingZ };
    const fLen = Math.hypot(facing.x, facing.z) || 1;
    facing.x /= fLen;
    facing.z /= fLen;
    const angle = Math.atan2(facing.x, facing.z);

    let posX = options.position?.x ?? owner.x;
    let posY = options.position?.y ?? owner.y;
    let posZ = options.position?.z ?? owner.z;
    if (!options.position && (anchor.mode === 'offsetFromOwner' || anchor.mode === 'attachedToOwner')) {
      const dist = anchor.mode === 'offsetFromOwner' ? (anchor.offsetDistance ?? 0) : 0;
      const lat = anchor.mode === 'offsetFromOwner' ? (anchor.offsetLateral ?? 0) : 0;
      posX = owner.x + facing.x * dist + lat;
      posY = owner.y;
      posZ = owner.z + facing.z * dist;
    }

    const id = this.nextEntityId++;
    const entity: SkillEntity = {
      id,
      skillId: options.skillId,
      ownerId: options.ownerId,
      slot: options.slot ?? def?.slot ?? 'W',
      position: { x: posX, y: posY, z: posZ },
      velocity: {
        x: options.velocity?.x ?? 0,
        y: options.velocity?.y ?? 0,
        z: options.velocity?.z ?? 0,
      },
      facing,
      angle,
      hitbox: cloneHitbox(options.hitbox),
      anchor,
      tags: [...(options.tags ?? def?.defaultTags ?? [])],
      state: options.state ?? 'active',
      elapsed: 0,
      duration: options.duration ?? Infinity,
      cancelled: false,
      links: {
        linkedEntityId: options.links?.linkedEntityId ?? null,
        linkedWarriorId: options.links?.linkedWarriorId ?? null,
      },
      hp: options.hp,
      maxHp: options.maxHp ?? options.hp,
      hitTargetIds: new Set<string>(),
      data: options.data ? { ...options.data } : {},
      x: posX,
      z: posZ,
      ownerTeam: owner.team,
      active: (options.state ?? 'active') !== 'expired',
    };

    // Maintain strict ascending `id` order
    this.entities.push(entity);
    if (def) {
      def.onSpawn(entity, sim);
    }
    this.syncPositionedFields(entity);
    return entity;
  }

  /** Transitions an entity to `nextState`, optionally resetting `hitTargetIds` (e.g. `extending -> sweeping`). */
  public transitionState(
    entity: SkillEntity,
    nextState: SkillEntityLifecycleState,
    options?: { resetHits?: boolean },
  ): void {
    if (options?.resetHits) {
      entity.hitTargetIds.clear();
    }
    entity.state = nextState;
    entity.active = nextState !== 'expired';
    if (nextState === 'expired') {
      this.teardownForSourceEntity(entity.id);
    }
  }

  public resetEntityHits(entity: SkillEntity): void {
    entity.hitTargetIds.clear();
  }

  /**
   * Cancels an active SkillEntity: invokes `def.onCancel(entity, reason, sim)` and automatically
   * strips all locks, modifiers, poses, and links tied to `entity.id` across all warriors and entities.
   * Note: `onCancel` may transition `entity.state` into `'retracting'` (e.g. Tentacle Slap) rather
   * than `'expired'`; if `onCancel` leaves it unchanged, it defaults to `'expired'`.
   */
  public cancelEntity(entityId: number, reason: SkillCancelReason, sim: GameSimulation): boolean {
    const entity = this.getEntityById(entityId);
    if (!entity || entity.state === 'expired') return false;
    const prevState = entity.state;
    entity.cancelled = true;

    // Strip all locks, modifiers, poses, and entity links tied to this entity.id
    this.teardownForSourceEntity(entity.id);

    const def = this.definitions.get(entity.skillId);
    if (def) {
      def.onCancel(entity, reason, sim);
    }

    // Owner death or round reset always forces immediate expiry; otherwise if onCancel did not
    // move the entity into a graceful wind-down state (such as 'retracting' or 'fading'), expire it.
    if (reason === 'owner_death' || reason === 'round_reset' || entity.state === prevState) {
      entity.state = 'expired';
    }
    entity.active = entity.state !== 'expired';
    if (entity.state === 'expired') {
      this.teardownForSourceEntity(entity.id);
    }
    return true;
  }

  /** Marks an entity expired and triggers `onExpire` (if not already cancelled) + automatic teardown. */
  public expireEntity(entityId: number, sim: GameSimulation): void {
    const entity = this.getEntityById(entityId);
    if (!entity || entity.state === 'expired') return;
    entity.state = 'expired';
    entity.active = false;
    this.teardownForSourceEntity(entity.id);
    if (!entity.cancelled) {
      const def = this.definitions.get(entity.skillId);
      if (def) def.onExpire(entity, sim);
    }
  }

  /**
   * Owner death teardown: automatically cancels & expires all `offsetFromOwner` and
   * `attachedToOwner` entities belonging to `ownerId`, and strips all locks/modifiers on `ownerId`.
   */
  public handleOwnerDeath(ownerId: FighterId, sim: GameSimulation): void {
    for (let i = 0; i < this.entities.length; i++) {
      const entity = this.entities[i];
      if (entity.ownerId !== ownerId || entity.state === 'expired') continue;
      if (entity.anchor.mode === 'offsetFromOwner' || entity.anchor.mode === 'attachedToOwner') {
        this.cancelEntity(entity.id, 'owner_death', sim);
      } else {
        // Detached entity continues in world space, but release any caster locks/poses on dead owner
        this.stripHooksTargetingWarrior(ownerId, entity.id);
      }
    }
    this.stripAllHooksTargetingWarrior(ownerId);
    this.compactExpiredEntities();
  }

  /**
   * Round / match end teardown: cancels/expires all anchored entities for all owners and cleans up
   * all `sourceEntityId` locks/modifiers.
   */
  public handleRoundEnd(sim: GameSimulation): void {
    for (let i = 0; i < this.entities.length; i++) {
      const entity = this.entities[i];
      if (entity.state === 'expired') continue;
      if (
        entity.anchor.mode === 'offsetFromOwner' ||
        entity.anchor.mode === 'attachedToOwner' ||
        this.definitions.get(entity.skillId)?.endsWithRound === true
      ) {
        this.cancelEntity(entity.id, 'round_reset', sim);
      } else {
        this.teardownForSourceEntity(entity.id);
      }
    }
    this.modifiers = [];
    this.locks = [];
    this.poses = [];
    this.displacements = [];
    this.compactExpiredEntities();
  }

  // -----------------------------------------------------------------------------------
  // Deterministic Tick Pipeline Phases (Steps 2, 3, 4, 5, 6)
  // -----------------------------------------------------------------------------------

  /** Advances timed locks, poses, and target-agnostic HP drain modifiers at the start of a tick. */
  public tickTimedHooks(dt: number, sim: GameSimulation): void {
    // 1. Timed caster locks (in-place compaction — zero array allocations)
    if (this.locks.length > 0) {
      let write = 0;
      for (let i = 0; i < this.locks.length; i++) {
        const lock = this.locks[i];
        if (lock.remainingSec !== null) {
          lock.remainingSec = Math.max(0, lock.remainingSec - dt);
          if (lock.remainingSec <= 1e-6) {
            if (lock.startUltCooldownOnRelease) {
              const fighter = sim.getFighterById(lock.targetId);
              fighter.ultCooldown = fighter.ultMaxCooldown;
            }
            continue;
          }
        }
        if (write !== i) this.locks[write] = lock;
        write++;
      }
      this.locks.length = write;
    }

    // 2. Timed caster poses (in-place compaction)
    if (this.poses.length > 0) {
      let write = 0;
      for (let i = 0; i < this.poses.length; i++) {
        const pose = this.poses[i];
        if (pose.remainingSec !== null) {
          pose.remainingSec = Math.max(0, pose.remainingSec - dt);
          if (pose.remainingSec <= 1e-6) continue;
        }
        if (write !== i) this.poses[write] = pose;
        write++;
      }
      this.poses.length = write;
    }

    // 3. Target-agnostic `hpDrainPerSec` modifiers across warriors and SkillEntities
    for (let i = 0; i < this.modifiers.length; i++) {
      const mod = this.modifiers[i];
      if (!mod.hpDrainPerSec || mod.hpDrainPerSec <= 0) continue;
      mod.hpDrainAccum = (mod.hpDrainAccum ?? 0) + mod.hpDrainPerSec * dt;
      const whole = Math.floor(mod.hpDrainAccum + 1e-6);
      if (whole <= 0) continue;
      mod.hpDrainAccum = Math.max(0, mod.hpDrainAccum - whole);
      if (mod.targetKind === 'warrior') {
        const fighter = sim.getFighterById(mod.targetId as FighterId);
        if (fighter.hp > 1) {
          fighter.hp = Math.max(1, fighter.hp - whole);
        }
      } else {
        const entity = this.getEntityById(mod.targetId);
        if (entity && entity.hp !== undefined && entity.hp > 0) {
          entity.hp = Math.max(0, entity.hp - whole);
          if (entity.hp <= 0) {
            this.expireEntity(entity.id, sim);
          }
        }
      }
    }
  }

  /** Step 2 helper: advances active `applyMovement` displacements for `targetId`. Returns true if displaced. */
  public stepDisplacementsForWarrior(targetId: FighterId, dt: number, sim: GameSimulation): boolean {
    if (this.displacements.length === 0) return false;
    let displaced = false;
    let write = 0;
    for (let i = 0; i < this.displacements.length; i++) {
      const disp = this.displacements[i];
      if (disp.targetId !== targetId) {
        if (write !== i) this.displacements[write] = disp;
        write++;
        continue;
      }
      displaced = true;
      disp.elapsed = Math.min(disp.duration, disp.elapsed + dt);
      const fighter = sim.getFighterById(targetId);
      const p = disp.duration <= 1e-6 ? 1 : clamp(disp.elapsed / disp.duration, 0, 1);
      const k = disp.easing === 'easeOutQuad' ? 1 - (1 - p) * (1 - p) : p;
      const court = sim.getCourt();
      // A curve can outlive the baseline it started on during Deathmatch shrink.
      const finished = disp.elapsed >= disp.duration - 1e-6;
      const x = finished ? disp.targetX : disp.fromX + (disp.targetX - disp.fromX) * k;
      const z = finished ? disp.targetZ : disp.fromZ + (disp.targetZ - disp.fromZ) * k;
      fighter.x = clamp(x, court.playerMinX, court.playerMaxX);
      fighter.z = clamp(z, court.p2BaselineZ, court.p1BaselineZ);
      fighter.vx = 0;
      if (!finished) {
        if (write !== i) this.displacements[write] = disp;
        write++;
      } else if (disp.tag === 'gods_hand_wall_slam') {
        sim.onDisplacementWallSlam(fighter);
      }
    }
    // A wall slam above can end the match, which clears this list mid-loop: only ever shrink it (growing leaves a hole)
    if (write < this.displacements.length) this.displacements.length = write;
    return displaced;
  }

  /** Step 3: Anchored SkillEntity transform sync (`offsetFromOwner` / `attachedToOwner`). */
  public syncAnchoredTransforms(sim: GameSimulation): void {
    for (let i = 0; i < this.entities.length; i++) {
      const entity = this.entities[i];
      if (entity.state === 'expired') continue;
      if (entity.anchor.mode === 'detached') {
        this.syncPositionedFields(entity);
        continue;
      }
      const owner = sim.getFighterById(entity.ownerId);
      if (entity.anchor.followFacing !== false) {
        entity.facing.x = 0;
        entity.facing.z = owner.facingZ;
        entity.angle = Math.atan2(entity.facing.x, entity.facing.z);
      }
      if (entity.anchor.mode === 'attachedToOwner') {
        entity.position.x = owner.x;
        entity.position.y = owner.y;
        entity.position.z = owner.z;
      } else if (entity.anchor.mode === 'offsetFromOwner') {
        const dist = entity.anchor.offsetDistance ?? 0;
        const lat = entity.anchor.offsetLateral ?? 0;
        entity.position.x = owner.x + entity.facing.x * dist + lat;
        entity.position.y = owner.y;
        entity.position.z = owner.z + entity.facing.z * dist;
      }
      this.syncPositionedFields(entity);
    }
  }

  /** Step 4: Advance SkillEntity velocity, elapsed time, and `onTick` in ascending `id` order. */
  public tickEntities(dt: number, sim: GameSimulation): void {
    for (let i = 0; i < this.entities.length; i++) {
      // A damage tick in an onTick can end the round mid-pass (KO): nothing after it ticks on
      if (sim.getState().status !== 'playing') return;
      const entity = this.entities[i];
      if (entity.state === 'expired') continue;

      if (entity.anchor.mode === 'detached') {
        // Scoped speed modifiers, times every enemy slow field it is moving through
        const moving = entity.velocity.x !== 0 || entity.velocity.y !== 0 || entity.velocity.z !== 0;
        const speedMult =
          this.getSpeedMultiplier('entity', entity.id) * (moving ? this.entitySlowFieldMultiplier(entity) : 1);
        entity.position.x += entity.velocity.x * speedMult * dt;
        entity.position.y += entity.velocity.y * speedMult * dt;
        entity.position.z += entity.velocity.z * speedMult * dt;
      }

      entity.elapsed += dt;
      this.syncPositionedFields(entity);

      const def = this.definitions.get(entity.skillId);
      if (def) {
        def.onTick(entity, dt, sim);
      }
      this.syncPositionedFields(entity);
    }
  }

  /**
   * Step 5: Deterministic SkillEntity collision resolution.
   *  1) SkillEntity vs SkillEntity pairs iterated strictly in ascending `id` order, guarded by
   *     the per-tick substep guard `(entityA.id, entityB.id, 'entity_collide')`.
   *  2) SkillEntity vs Warriors in ascending `entity.id` order (each enemy fighter in slot order, so a
   *     wide hitbox over both 2v2 enemies hits each of them), guarded by
   *     `(entity.id, 'warrior:' + warrior.id, 'warrior_collide')`. Allies (the owner's team) are never touched.
   */
  public resolveCollisions(tick: number, hitGuard: TickHitGuard, sim: GameSimulation): void {
    const canCollideEntity = (e: SkillEntity): boolean =>
      e.state !== 'expired' && e.state !== 'fading' && e.state !== 'retracting';
    const canCollideWarrior = (e: SkillEntity): boolean =>
      e.state !== 'expired' &&
      e.state !== 'startup' &&
      e.state !== 'fading' &&
      e.state !== 'retracting';

    // 5a. SkillEntity vs SkillEntity pairs in strict ascending `id` order
    // (`startup` entities participate here so `canceler` entities can interrupt enemy startups)
    for (let i = 0; i < this.entities.length; i++) {
      const a = this.entities[i];
      if (!canCollideEntity(a)) continue;
      for (let j = i + 1; j < this.entities.length; j++) {
        if (!canCollideEntity(a)) break;
        const b = this.entities[j];
        if (!canCollideEntity(b)) continue;
        if (a.ownerTeam === b.ownerTeam) continue;
        if (!skillEntitiesOverlap(a, b)) continue;
        if (!hitGuard.tryAcquire(tick, `se:${a.id}`, `se:${b.id}`, 'entity_collide')) continue;

        const defA = this.definitions.get(a.skillId);
        const defB = this.definitions.get(b.skillId);
        if (defA) defA.onCollideEntity(a, b, sim);
        if (canCollideEntity(a) && canCollideEntity(b) && defB) {
          defB.onCollideEntity(b, a, sim);
        }
      }
    }

    // 5b. SkillEntity vs Warriors in strict ascending `entity.id` order
    const fighters = sim.getState().fighters;
    for (let i = 0; i < this.entities.length; i++) {
      const entity = this.entities[i];
      if (!canCollideWarrior(entity)) continue;
      const def = this.definitions.get(entity.skillId);
      if (!def) continue;

      for (let t = 0; t < fighters.length; t++) {
        if (sim.getState().status !== 'playing') return;
        if (!canCollideWarrior(entity)) break;
        const warrior = fighters[t];
        if (warrior.team === entity.ownerTeam || warrior.hp <= 0) continue;
        if (
          !hitboxHitsCircle(
            entity.position.x,
            entity.position.z,
            entity.angle,
            entity.hitbox,
            warrior.x,
            warrior.z,
            warrior.radius,
          )
        ) {
          continue;
        }
        if (!hitGuard.tryAcquire(tick, `se:${entity.id}`, `w:${warrior.id}`, 'warrior_collide')) {
          continue;
        }
        def.onCollideWarrior(entity, warrior, sim);
      }
    }
  }

  /** Step 6: Expiry / cancel teardown and modifier cleanup. */
  public cleanupExpired(sim: GameSimulation): void {
    for (let i = 0; i < this.entities.length; i++) {
      const entity = this.entities[i];
      if (entity.state === 'expired') {
        this.teardownForSourceEntity(entity.id);
        continue;
      }
      if (Number.isFinite(entity.duration) && entity.duration > 0 && entity.elapsed >= entity.duration - 1e-6) {
        this.expireEntity(entity.id, sim);
      }
    }
    this.compactExpiredEntities();
  }

  private compactExpiredEntities(): void {
    if (this.entities.every((e) => e.state !== 'expired')) return;
    this.entities = this.entities.filter((e) => e.state !== 'expired');
  }

  private syncPositionedFields(entity: SkillEntity): void {
    entity.x = entity.position.x;
    entity.z = entity.position.z;
    entity.ownerTeam = teamOfSlot(entity.ownerId);
    entity.active = entity.state !== 'expired';
  }

  // -----------------------------------------------------------------------------------
  // Modifier, Lock, Pose & Displacement API
  // -----------------------------------------------------------------------------------

  public addModifier(modifier: ScopedModifier): void {
    this.modifiers.push({
      ...modifier,
      armorLayers: modifier.armorLayers?.map((l) => ({ ...l })),
    });
  }

  /** True while `sourceEntityId` holds any modifier on that warrior / entity. */
  public hasModifier(sourceEntityId: number, targetKind: ModifierTargetKind, targetId: number): boolean {
    for (let i = 0; i < this.modifiers.length; i++) {
      const m = this.modifiers[i];
      if (m.sourceEntityId === sourceEntityId && m.targetKind === targetKind && m.targetId === targetId) return true;
    }
    return false;
  }

  /** Strips the modifiers `sourceEntityId` holds on one warrior / entity (its others stay). */
  public removeModifiers(sourceEntityId: number, targetKind: ModifierTargetKind, targetId: number): void {
    this.modifiers = this.modifiers.filter(
      (m) => !(m.sourceEntityId === sourceEntityId && m.targetKind === targetKind && m.targetId === targetId),
    );
  }

  /**
   * How fast something of `team` moves at `(x, z)`: the product of every enemy slow field (an
   * `active` entity whose `data.slowFieldMult` is a number below 1) its footprint overlaps there, a
   * circle of `radius` or, given `halfWidth`, an axis-aligned box `halfWidth` x `radius`. 1 = none.
   * Read every step, so the slow lasts exactly as long as the overlap.
   */
  public enemySlowFieldMultiplier(team: Team, x: number, z: number, radius: number, halfWidth?: number): number {
    let mult = 1;
    for (let i = 0; i < this.entities.length; i++) {
      const field = this.entities[i];
      if (field.ownerTeam === team || field.state !== 'active') continue;
      const fieldMult = field.data.slowFieldMult;
      if (typeof fieldMult !== 'number' || fieldMult >= 1) continue;
      const touches =
        halfWidth !== undefined
          ? hitboxHitsRect(field.position.x, field.position.z, field.angle, field.hitbox, x, z, halfWidth, radius)
          : hitboxHitsCircle(field.position.x, field.position.z, field.angle, field.hitbox, x, z, radius);
      if (touches) mult *= fieldMult;
    }
    return mult;
  }

  /** The same for a moving SkillEntity: every enemy slow field its hitbox overlaps. */
  public entitySlowFieldMultiplier(entity: Readonly<SkillEntity>): number {
    let mult = 1;
    for (let i = 0; i < this.entities.length; i++) {
      const field = this.entities[i];
      if (field === entity || field.ownerTeam === entity.ownerTeam || field.state !== 'active') continue;
      const fieldMult = field.data.slowFieldMult;
      if (typeof fieldMult !== 'number' || fieldMult >= 1) continue;
      if (skillEntitiesOverlap(field, entity)) mult *= fieldMult;
    }
    return mult;
  }

  public setLock(lock: {
    sourceEntityId: number;
    targetId: FighterId;
    moveLock?: boolean;
    castLock?: boolean;
    cancelLock?: boolean;
    remainingSec?: number | null;
    startUltCooldownOnRelease?: boolean;
  }): void {
    this.locks = this.locks.filter(
      (l) => !(l.sourceEntityId === lock.sourceEntityId && l.targetId === lock.targetId),
    );
    this.locks.push({
      sourceEntityId: lock.sourceEntityId,
      targetId: lock.targetId,
      moveLock: lock.moveLock ?? false,
      castLock: lock.castLock ?? false,
      cancelLock: lock.cancelLock ?? false,
      remainingSec: lock.remainingSec ?? null,
      startUltCooldownOnRelease: lock.startUltCooldownOnRelease,
    });
  }

  public setPose(pose: {
    sourceEntityId: number;
    targetId: FighterId;
    pose: CasterPose;
    priority?: number;
    remainingSec?: number | null;
  }): void {
    this.poses = this.poses.filter(
      (p) => !(p.sourceEntityId === pose.sourceEntityId && p.targetId === pose.targetId),
    );
    this.poses.push({
      sourceEntityId: pose.sourceEntityId,
      targetId: pose.targetId,
      pose: pose.pose,
      priority: pose.priority ?? 1,
      remainingSec: pose.remainingSec ?? null,
    });
  }

  public applyMovement(
    sim: GameSimulation,
    targetId: FighterId,
    movement:
      | { kind: 'instant'; dx?: number; dz?: number; x?: number; z?: number }
      | {
          kind: 'curve';
          sourceEntityId: number;
          fromX: number;
          targetX: number;
          fromZ?: number;
          targetZ?: number;
          duration: number;
          easing?: 'linear' | 'easeOutQuad';
          persistAfterSourceExpiry?: boolean;
          tag?: string;
        },
  ): void {
    const fighter = sim.getFighterById(targetId);
    if (movement.kind === 'instant') {
      const nextX = movement.x !== undefined ? movement.x : fighter.x + (movement.dx ?? 0);
      const nextZ = movement.z !== undefined ? movement.z : fighter.z + (movement.dz ?? 0);
      fighter.x = clamp(nextX, sim.getCourt().playerMinX, sim.getCourt().playerMaxX);
      fighter.z = nextZ;
      return;
    }
    this.displacements = this.displacements.filter((d) => d.targetId !== targetId);
    this.displacements.push({
      sourceEntityId: movement.sourceEntityId,
      targetId,
      fromX: movement.fromX,
      targetX: movement.targetX,
      fromZ: movement.fromZ ?? fighter.z,
      targetZ: movement.targetZ ?? fighter.z,
      elapsed: 0,
      duration: movement.duration,
      easing: movement.easing ?? 'easeOutQuad',
      persistAfterSourceExpiry: movement.persistAfterSourceExpiry ?? false,
      tag: movement.tag,
    });
  }

  /**
   * Automatic teardown for `sourceEntityId`: strips all locks, modifiers, poses, non-persisted
   * displacements, and `links` tied to `sourceEntityId` across all warriors and entities.
   */
  public teardownForSourceEntity(sourceEntityId: number): void {
    if (this.modifiers.length > 0) {
      this.modifiers = this.modifiers.filter((m) => m.sourceEntityId !== sourceEntityId);
    }
    if (this.locks.length > 0) {
      this.locks = this.locks.filter((l) => l.sourceEntityId !== sourceEntityId);
    }
    if (this.poses.length > 0) {
      this.poses = this.poses.filter((p) => p.sourceEntityId !== sourceEntityId);
    }
    if (this.displacements.length > 0) {
      this.displacements = this.displacements.filter(
        (d) => d.sourceEntityId !== sourceEntityId || d.persistAfterSourceExpiry === true,
      );
    }
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.id === sourceEntityId) {
        e.links.linkedEntityId = null;
        e.links.linkedWarriorId = null;
      } else if (e.links.linkedEntityId === sourceEntityId) {
        e.links.linkedEntityId = null;
      }
    }
  }

  private stripHooksTargetingWarrior(targetId: FighterId, sourceEntityId: number): void {
    this.modifiers = this.modifiers.filter(
      (m) => !(m.sourceEntityId === sourceEntityId && m.targetKind === 'warrior' && m.targetId === targetId),
    );
    this.locks = this.locks.filter(
      (l) => !(l.sourceEntityId === sourceEntityId && l.targetId === targetId),
    );
    this.poses = this.poses.filter(
      (p) => !(p.sourceEntityId === sourceEntityId && p.targetId === targetId),
    );
  }

  private stripAllHooksTargetingWarrior(targetId: FighterId): void {
    this.modifiers = this.modifiers.filter(
      (m) => !(m.targetKind === 'warrior' && m.targetId === targetId),
    );
    this.locks = this.locks.filter((l) => l.targetId !== targetId);
    this.poses = this.poses.filter((p) => p.targetId !== targetId);
    this.displacements = this.displacements.filter((d) => d.targetId !== targetId);
  }

  public hasMoveLock(targetId: FighterId): boolean {
    for (let i = 0; i < this.locks.length; i++) {
      const l = this.locks[i];
      if (l.targetId === targetId && l.moveLock) return true;
    }
    return false;
  }

  public hasCastLock(targetId: FighterId): boolean {
    for (let i = 0; i < this.locks.length; i++) {
      const l = this.locks[i];
      if (l.targetId === targetId && l.castLock) return true;
    }
    return false;
  }

  public hasCancelLock(targetId: FighterId): boolean {
    for (let i = 0; i < this.locks.length; i++) {
      const l = this.locks[i];
      if (l.targetId === targetId && l.cancelLock) return true;
    }
    return false;
  }

  public getCastLockRemaining(targetId: FighterId): number {
    let maxRem = 0;
    for (let i = 0; i < this.locks.length; i++) {
      const l = this.locks[i];
      if (l.targetId === targetId && l.castLock) {
        maxRem = Math.max(maxRem, l.remainingSec ?? 0.01);
      }
    }
    return maxRem;
  }

  public getCastLockSourceIds(targetId: FighterId): number[] {
    const ids: number[] = [];
    for (let i = 0; i < this.locks.length; i++) {
      const l = this.locks[i];
      if (l.targetId === targetId && l.castLock) ids.push(l.sourceEntityId);
    }
    return ids;
  }

  public getSpeedMultiplier(targetKind: ModifierTargetKind, targetId: number): number {
    let mult = 1;
    for (let i = 0; i < this.modifiers.length; i++) {
      const m = this.modifiers[i];
      if (m.targetKind === targetKind && m.targetId === targetId && m.speedMultiplier !== undefined) {
        mult *= m.speedMultiplier;
      }
    }
    return mult;
  }

  public getCdrMultiplier(targetKind: ModifierTargetKind, targetId: number): number {
    let mult = 1;
    for (let i = 0; i < this.modifiers.length; i++) {
      const m = this.modifiers[i];
      if (m.targetKind === targetKind && m.targetId === targetId && m.cdrMultiplier !== undefined) {
        mult *= m.cdrMultiplier;
      }
    }
    return mult;
  }

  public getArmorHp(targetKind: ModifierTargetKind, targetId: number): number {
    let total = 0;
    for (let i = 0; i < this.modifiers.length; i++) {
      const m = this.modifiers[i];
      if (m.targetKind === targetKind && m.targetId === targetId && m.armorLayers) {
        for (const layer of m.armorLayers) total += Math.max(0, layer.hp);
      }
    }
    return total;
  }

  /** Absorbs incoming damage through the highest-priority active scoped armor layer (layer-isolated). */
  public absorbDamageWithArmorLayer(
    targetKind: ModifierTargetKind,
    targetId: number,
    damage: number,
  ): { absorbed: number; remainingLayerHp: number; layerId: string } | null {
    if (damage <= 0) return null;
    let bestLayer: ScopedArmorLayer | null = null;
    for (let i = 0; i < this.modifiers.length; i++) {
      const m = this.modifiers[i];
      if (m.targetKind !== targetKind || m.targetId !== targetId || !m.armorLayers) continue;
      for (const layer of m.armorLayers) {
        if (layer.hp <= 1e-6) continue;
        if (!bestLayer || layer.priority > bestLayer.priority) {
          bestLayer = layer;
        }
      }
    }
    if (!bestLayer) return null;
    const absorbed = Math.min(bestLayer.hp, damage);
    bestLayer.hp = Math.max(0, bestLayer.hp - damage);
    return { absorbed, remainingLayerHp: bestLayer.hp, layerId: bestLayer.id };
  }

  public getActivePose(targetId: FighterId): CasterPose | null {
    let best: ScopedPose | null = null;
    for (let i = 0; i < this.poses.length; i++) {
      const p = this.poses[i];
      if (p.targetId !== targetId) continue;
      if (!best || p.priority >= best.priority) best = p;
    }
    return best ? best.pose : null;
  }

  public buildFighterHookSummary(targetId: FighterId): FighterHookSummary {
    let hpDrainPerSec = 0;
    for (let i = 0; i < this.modifiers.length; i++) {
      const m = this.modifiers[i];
      if (m.targetKind === 'warrior' && m.targetId === targetId && m.hpDrainPerSec) {
        hpDrainPerSec += m.hpDrainPerSec;
      }
    }
    return {
      moveLock: this.hasMoveLock(targetId),
      castLock: this.hasCastLock(targetId),
      cancelLock: this.hasCancelLock(targetId),
      castLockRemaining: this.getCastLockRemaining(targetId),
      cdrMultiplier: this.getCdrMultiplier('warrior', targetId),
      speedMultiplier: this.getSpeedMultiplier('warrior', targetId),
      armorHp: this.getArmorHp('warrior', targetId),
      hpDrainPerSec,
      pose: this.getActivePose(targetId),
    };
  }

  public getModifiersCount(): number {
    return this.modifiers.length;
  }

  public getLocksCount(): number {
    return this.locks.length;
  }

  public getPosesCount(): number {
    return this.poses.length;
  }

  // -----------------------------------------------------------------------------------
  // Tag & Owner Query Helpers (Zero warrior-name checks)
  // -----------------------------------------------------------------------------------

  public findActiveByOwnerAndSkill(
    ownerId: FighterId,
    skillId: string,
    includeFading = false,
  ): SkillEntity | undefined {
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.ownerId !== ownerId || e.skillId !== skillId || e.state === 'expired') continue;
      if (!includeFading && e.state === 'fading') continue;
      return e;
    }
    return undefined;
  }

  public findActiveByOwnerAndTag(
    ownerId: FighterId,
    tag: SkillEntityTag,
    includeFading = false,
  ): SkillEntity | undefined {
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.ownerId !== ownerId || e.state === 'expired') continue;
      if (!includeFading && e.state === 'fading') continue;
      if (e.tags.includes(tag)) return e;
    }
    return undefined;
  }

  public findAllByTag(tag: SkillEntityTag, ownerId?: FighterId): SkillEntity[] {
    const out: SkillEntity[] = [];
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.state === 'expired' || e.state === 'fading') continue;
      if (ownerId !== undefined && e.ownerId !== ownerId) continue;
      if (e.tags.includes(tag)) out.push(e);
    }
    return out;
  }

  public hasActiveSlot(ownerId: FighterId, slot: SkillSlot): boolean {
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.ownerId === ownerId && e.slot === slot && e.state !== 'expired' && e.state !== 'fading') {
        return true;
      }
    }
    return false;
  }

  /** Applies size reduction to a SkillEntity, respecting centralized `isSizeReductionImmune`. */
  public applySizeReduction(entity: SkillEntity, multiplier: number): boolean {
    if (multiplier >= 1 || isSizeReductionImmune(entity)) return false;
    const hb = entity.hitbox;
    if (hb.kind === 'circle') hb.radius *= multiplier;
    else if (hb.kind === 'rect') {
      hb.halfWidth *= multiplier;
      hb.halfDepth *= multiplier;
    } else if (hb.kind === 'ray') {
      hb.halfWidth *= multiplier;
    } else if (hb.kind === 'arc') {
      hb.halfThickness *= multiplier;
    } else if (hb.kind === 'cone') {
      hb.radius *= multiplier;
    } else if (hb.kind === 'crescent') {
      hb.halfThickness *= multiplier;
    } else if (hb.kind === 'triangle') {
      hb.halfWidth *= multiplier;
      hb.length *= multiplier;
    }
    return true;
  }

  public isEntityDamageReductionImmune(entity: SkillEntity): boolean {
    return isDamageReductionImmune(entity);
  }

  // -----------------------------------------------------------------------------------
  // Snapshot Serialization / Deserialization
  // -----------------------------------------------------------------------------------

  public exportEntitiesSnapshot(): SkillEntitySnapshot[] {
    if (this.entities.length === 0) return [];
    const out: SkillEntitySnapshot[] = [];
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.state === 'expired') continue;
      out.push({
        id: e.id,
        skillId: e.skillId,
        ownerId: e.ownerId,
        slot: e.slot,
        position: { ...e.position },
        velocity: { ...e.velocity },
        facing: { ...e.facing },
        angle: e.angle,
        hitbox: cloneHitbox(e.hitbox),
        anchor: { ...e.anchor },
        tags: [...e.tags],
        state: e.state,
        elapsed: e.elapsed,
        duration: e.duration,
        cancelled: e.cancelled,
        links: { ...e.links },
        hp: e.hp,
        maxHp: e.maxHp,
        hitTargetIds: [...e.hitTargetIds],
        data: { ...e.data },
      });
    }
    return out;
  }

  public exportHooksSnapshot(): SkillHooksSnapshot {
    return {
      modifiers: this.modifiers.map((m) => ({
        ...m,
        armorLayers: m.armorLayers?.map((l) => ({ ...l })),
      })),
      locks: this.locks.map((l) => ({ ...l })),
      poses: this.poses.map((p) => ({ ...p })),
      displacements: this.displacements.map((d) => ({ ...d })),
    };
  }

  public importSnapshots(
    nextEntityId: number,
    entities: readonly SkillEntitySnapshot[],
    hooks?: SkillHooksSnapshot,
  ): void {
    this.nextEntityId = nextEntityId;
    this.entities = entities
      .map((s): SkillEntity => ({
        id: s.id,
        skillId: s.skillId,
        ownerId: s.ownerId,
        slot: s.slot,
        position: { ...s.position },
        velocity: { ...s.velocity },
        facing: { ...s.facing },
        angle: s.angle,
        hitbox: cloneHitbox(s.hitbox),
        anchor: { ...s.anchor },
        tags: [...s.tags],
        state: s.state,
        elapsed: s.elapsed,
        // An open-ended skill's Infinity crosses the wire as null: JSON has no word for it
        duration: Number.isFinite(s.duration) ? s.duration : Infinity,
        cancelled: s.cancelled,
        links: { ...s.links },
        hp: s.hp,
        maxHp: s.maxHp,
        hitTargetIds: new Set(s.hitTargetIds),
        data: { ...s.data },
        x: s.position.x,
        z: s.position.z,
        ownerTeam: teamOfSlot(s.ownerId),
        active: s.state !== 'expired',
      }))
      .sort((a, b) => a.id - b.id);

    if (hooks) {
      this.modifiers = hooks.modifiers.map((m) => ({
        ...m,
        armorLayers: m.armorLayers?.map((l) => ({ ...l })),
      }));
      this.locks = hooks.locks.map((l) => ({ ...l }));
      this.poses = hooks.poses.map((p) => ({ ...p }));
      this.displacements = hooks.displacements.map((d) => ({ ...d }));
    } else {
      this.modifiers = [];
      this.locks = [];
      this.poses = [];
      this.displacements = [];
    }
  }
}

// =====================================================================================
// 6. Snapshot Query Helpers (used by Renderer, AI, HUD, and Compatibility Getters)
// =====================================================================================

export function findSnapshotEntityByOwnerAndSkill(
  entities: readonly SkillEntitySnapshot[],
  ownerId: FighterId,
  skillId: string,
  includeFading = false,
): SkillEntitySnapshot | undefined {
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (e.ownerId !== ownerId || e.skillId !== skillId || e.state === 'expired') continue;
    if (!includeFading && e.state === 'fading') continue;
    return e;
  }
  return undefined;
}

export function findSnapshotEntityByOwnerAndTag(
  entities: readonly SkillEntitySnapshot[],
  ownerId: FighterId,
  tag: SkillEntityTag,
  includeFading = false,
): SkillEntitySnapshot | undefined {
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (e.ownerId !== ownerId || e.state === 'expired') continue;
    if (!includeFading && e.state === 'fading') continue;
    if (e.tags.includes(tag)) return e;
  }
  return undefined;
}

/**
 * Attaches non-enumerable, read-only compatibility getters on a `FighterState` backed by a live
 * or snapshot `SkillEntity` lookup source.
 *
 * Non-enumerable getters ensure:
 *  1) Zero warrior-body state flags are stored or serialized on `FighterState` for the 4 migrated skills.
 *  2) Legacy readers (including `scripts/skill-sim.ts` and unmigrated skills) transparently read
 *     live `SkillEntity` state (`aegisActive`, `gkShieldUp`, `tentacleFlickArmed`, etc.).
 */
export function attachFighterSkillCompatGetters(
  fighter: FighterState,
  getEntities: () => readonly (SkillEntity | SkillEntitySnapshot)[],
  getHooks: () => FighterHookSummary,
): FighterState {
  const findSkill = (skillId: string, includeFading = false) => {
    const list = getEntities();
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.ownerId !== fighter.id || e.skillId !== skillId || e.state === 'expired') continue;
      if (!includeFading && e.state === 'fading') continue;
      return e;
    }
    return undefined;
  };
  const findTag = (tag: SkillEntityTag, includeFading = false) => {
    const list = getEntities();
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.ownerId !== fighter.id || e.state === 'expired') continue;
      if (!includeFading && e.state === 'fading') continue;
      if (e.tags.includes(tag)) return e;
    }
    return undefined;
  };

  const num = (v: SkillEntityDataValue | undefined, fallback = 0): number =>
    typeof v === 'number' ? v : fallback;
  const bool = (v: SkillEntityDataValue | undefined, fallback = false): boolean =>
    typeof v === 'boolean' ? v : fallback;

  const props: PropertyDescriptorMap = {
    aegisActive: {
      enumerable: false,
      configurable: true,
      get: () => findTag('blocker', false) !== undefined,
    },
    gkShieldUp: {
      enumerable: false,
      configurable: true,
      get: () => findTag('blocker', false) !== undefined,
    },
    gkParryTimer: {
      enumerable: false,
      configurable: true,
      get: () => num(findTag('blocker', false)?.data.parryTimer, 0),
    },
    gkParryHits: {
      enumerable: false,
      configurable: true,
      get: () => num(findTag('blocker', false)?.data.parryHits, 0),
    },
    gkParrySwingTimer: {
      enumerable: false,
      configurable: true,
      get: () => num((findSkill('divine_aegis', true) ?? findTag('blocker', true))?.data.swingTimer, 0),
    },
    gkParrySwingDirX: {
      enumerable: false,
      configurable: true,
      get: () => num((findSkill('divine_aegis', true) ?? findTag('blocker', true))?.data.swingDirX, 0),
    },
    gkParrySwingDirZ: {
      enumerable: false,
      configurable: true,
      get: () => num((findSkill('divine_aegis', true) ?? findTag('blocker', true))?.data.swingDirZ, 0),
    },
    gkCastTimer: {
      enumerable: false,
      configurable: true,
      get: () => getHooks().castLockRemaining,
    },
    gkHandActive: {
      enumerable: false,
      configurable: true,
      get: () => findSkill('gods_hand', true) !== undefined,
    },
    gkHandAge: {
      enumerable: false,
      configurable: true,
      get: () => findSkill('gods_hand', true)?.elapsed ?? 0,
    },
    gkHandX: {
      enumerable: false,
      configurable: true,
      get: () => findSkill('gods_hand', true)?.position.x ?? 0,
    },
    gkHandZ: {
      enumerable: false,
      configurable: true,
      get: () => findSkill('gods_hand', true)?.position.z ?? 0,
    },
    gkHandEdge: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('gods_hand', true)?.data.edge, 0) as -1 | 0 | 1,
    },
    gkHandResolved: {
      enumerable: false,
      configurable: true,
      get: () => bool(findSkill('gods_hand', true)?.data.resolved, false),
    },
    gkHandHit: {
      enumerable: false,
      configurable: true,
      get: () => bool(findSkill('gods_hand', true)?.data.hit, false),
    },
    tentacleFlickArmed: {
      enumerable: false,
      configurable: true,
      // Armed (waiting for its trigger) or live
      get: () => findTag('reflector', false) !== undefined || findSkill('flick_armed', false) !== undefined,
    },
    tentacleFlickTimer: {
      enumerable: false,
      configurable: true,
      get: () => {
        const e = findSkill('flick', true) ?? findTag('reflector', true);
        if (!e || e.state !== 'fading') return 0;
        return Math.max(0, e.duration - e.elapsed);
      },
    },
    tentacleFlickDir: {
      enumerable: false,
      configurable: true,
      get: () => num((findSkill('flick', true) ?? findTag('reflector', true))?.data.flickDir, 1),
    },
    tentacleWhipTimer: {
      enumerable: false,
      configurable: true,
      get: () => {
        const e = findSkill('tentacle_slap', false);
        return e ? Math.max(0, e.duration - e.elapsed) : 0;
      },
    },
    tentacleWhipDuration: {
      enumerable: false,
      configurable: true,
      get: () => findSkill('tentacle_slap', false)?.duration ?? 0,
    },
    tentacleWhipResolved: {
      enumerable: false,
      configurable: true,
      get: () => {
        const e = findSkill('tentacle_slap', false);
        return e ? bool(e.data.thrustResolved, false) : true;
      },
    },
    tentacleWhipHit: {
      enumerable: false,
      configurable: true,
      get: () => bool(findSkill('tentacle_slap', false)?.data.whipHit, false),
    },
    tentacleSweepHit: {
      enumerable: false,
      configurable: true,
      get: () => bool(findSkill('tentacle_slap', false)?.data.sweepHit, false),
    },
    tentacleWhipBlockedAt: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('tentacle_slap', false)?.data.blockedAt, -1),
    },
    tentacleWinionsKilled: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('tentacle_slap', false)?.data.winionsKilled, 0),
    },
    tentacleWallPassedId: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('tentacle_slap', false)?.data.wallPassedId, 0),
    },
    tentacleLaneX: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('tentacle_slap', false)?.data.laneX, 0),
    },
    tentacleTargetZ: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('tentacle_slap', false)?.data.targetZ, 0),
    },
    tentacleSweepDir: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('tentacle_slap', false)?.data.sweepDir, 0),
    },
    tentacleTipX: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('tentacle_slap', false)?.data.tipX, 0),
    },
    tentacleWindSkew: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('tentacle_slap', false)?.data.windSkew, 0),
    },
    tentacleWindSide: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('tentacle_slap', false)?.data.windSide, 0),
    },
    tentacleSizeMult: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('tentacle_slap', false)?.data.sizeMult, 1),
    },
    tentacleWindShrinkTimer: {
      enumerable: false,
      configurable: true,
      get: () => num(findSkill('tentacle_slap', false)?.data.windShrinkTimer, 0),
    },
  };

  Object.defineProperties(fighter, props);
  return fighter;
}
