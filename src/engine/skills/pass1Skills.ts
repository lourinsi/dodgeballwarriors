/**
 * SkillDefinitions on SkillEntity (Pass 1 foundation + Hentopius rework):
 *  1. Divine Aegis  (`divine_aegis`, slot W) - offsetFromOwner `blocker`: a spatial shield zone held
 *                                              in front of the owner
 *  2. Flick         (`flick`, slot W)        - offsetFromOwner `reflector`: a 0.25s C-curve sweep in
 *                                              front of the owner; flicked attacks go back to sender
 *  3. Tentacle Slap (`tentacle_slap`, slot E)- offsetFromOwner `extending` -> `sweeping` -> `retracting`;
 *                                              any block halts it, knocks it back, and it sweeps from there
 *  4. God's Hand    (`gods_hand`, slot E)    - detached `canceler`: hard-cancels enemy startups and
 *                                              extending / sweeping entities
 * (Fastboy's retired W Fartboy was a 5th: archived in src/engine/skillBank.ts.)
 *
 * Strict architectural constraint:
 *  - Pure TypeScript only (zero React, Three.js, or DOM imports).
 *  - Zero warrior-name / warrior-type checks; all lookups route through `ownerId`,
 *    `resolveClosestEnemy(actor, entities)`, SkillEntity tags, and world geometry.
 */
import { HITSTOP_HIT_SEC } from '../constants';
import { courtLandmarkX } from '../court';
import { isReflectImmune } from '../combatHooks';
import {
  GK_AEGIS_COOLDOWN_SEC,
  GK_AEGIS_OFFSET_DISTANCE,
  GK_AEGIS_ZONE_HALF_DEPTH,
  GK_AEGIS_ZONE_HALF_WIDTH,
  GK_PARRY_MAX_HITS,
  GK_PARRY_SEC,
  GK_PARRY_SWING_SEC,
  GODS_HAND_CAST_SEC,
  GODS_HAND_EDGE_X,
  GODS_HAND_LINGER_SEC,
  GODS_HAND_PUNCH_HALF_WIDTH,
  GODS_HAND_PUNCH_X,
  GODS_HAND_RADIUS,
  GODS_HAND_TELEGRAPH_SEC,
} from '../warriors/constants/gods_knight_skills';
import {
  FLICK_ACTIVE_SEC,
  FLICK_AUTO_TRIGGER_LEAD_SEC,
  FLICK_CENTER_HALF_ANGLE_DEG,
  FLICK_CURVE_HALF_ANGLE_DEG,
  FLICK_CURVE_HALF_THICKNESS,
  FLICK_CURVE_RADIUS,
  FLICK_INK_SMEAR_SEC,
  FLICK_OFFSET_DISTANCE,
  FLICK_RETURN_MAX_ANGLE_DEG,
  FLICK_SKELETON_REACH,
  TENTACLE_BLOCK_KNOCKBACK,
  TENTACLE_BLOCK_RECOIL_SEC,
  TENTACLE_BLOCKED_STUN_ENABLED,
  TENTACLE_BLOCKED_STUN_SEC,
  TENTACLE_DEFLECT_COOLDOWN_SEC,
  TENTACLE_SLAP_HALF_WIDTH,
  TENTACLE_SWEEP_HALF_WIDTH,
  TENTACLE_SWEEP_SEC,
  TENTACLE_WHIP_APEX_SEC,
  TENTACLE_WHIP_SEC,
} from '../warriors/constants/hentopius_skills';
import {
  tentacleExtendTime,
  tentacleRetractTime,
  tentacleSweepDir,
  tentacleSweepProgress,
  tentacleSweepTipX,
  tentacleWhipEndZ,
  tentacleWhipReach,
} from '../warriors/tentacle';
import {
  crescentClosestPoint,
  findExtendingContact,
  hasSkillTag,
  hitboxHitsCircle,
  hitboxHitsRect,
  skillEntitiesOverlap,
  type SkillCancelReason,
  type SkillDefinition,
  type SkillEntity,
  type SkillEntityData,
  type SkillEntityManager,
  type SkillEntitySnapshot,
  type SkillHitbox,
} from '../skillEntity';
import type { GameSimulation } from '../simulation';
import { teamOfSlot } from '../teams';
import type { FighterState, Projectile, Team } from '../types';
import { advanceGodsHandFall, godsHandProgressAge } from './godsHandTiming';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

const DEG = Math.PI / 180;

// =====================================================================================
// 0. Shared spatial-defense contact: halting `extending` entities (order-independent)
// =====================================================================================

/**
 * True when `defense` is a live spatial defense (`blocker` / `reflector`) that should stop the
 * still-unresolved `extending` entity `attacker` (tags read generically; never warrior names).
 */
export function isHaltableByDefense(attacker: Readonly<SkillEntity>, defense: Readonly<SkillEntity>): boolean {
  if (attacker.ownerTeam === defense.ownerTeam) return false;
  if (defense.state !== 'active') return false;
  if (!hasSkillTag(defense, 'blocker') && !hasSkillTag(defense, 'reflector')) return false;
  if (attacker.state !== 'extending' || !hasSkillTag(attacker, 'extending')) return false;
  if (attacker.data.thrustResolved === true) return false;
  if (isReflectImmune(attacker)) return false;
  return true;
}

/**
 * Stamps (idempotently, keeping the nearest contact) where an `extending` entity touched a spatial
 * defense this tick: `haltX` / `haltZ` world contact point and the defense's id. The extending
 * skill reads it itself (Tentacle Slap converts it into a sweep from that point in Step 5d), so
 * the result never depends on which of the two collision handlers runs first.
 */
export function markExtendingHalt(
  attacker: SkillEntity,
  defense: Readonly<SkillEntity>,
): { x: number; z: number; fraction: number } | null {
  const contact = findExtendingContact(attacker, defense);
  if (!contact) return null;
  const prevFrac = typeof attacker.data.haltFraction === 'number' ? attacker.data.haltFraction : Infinity;
  if (contact.fraction < prevFrac) {
    attacker.data.haltFraction = contact.fraction;
    attacker.data.haltX = contact.x;
    attacker.data.haltZ = contact.z;
    attacker.data.haltById = defense.id;
  }
  return contact;
}

/**
 * Same halt mark for a non-entity blocker (legacy Winion / Bone Wall bridge): the extending ray
 * stops at lane reach `reach` (0..1 of its full lane); `rayReach` is the ray's current reach, so
 * the stored fraction compares with `markExtendingHalt`'s within the same tick (nearest wins).
 */
export function markExtendingHaltAtReach(
  attacker: SkillEntity,
  reach: number,
  rayReach: number,
  x: number,
  z: number,
): void {
  const fraction = rayReach > 1e-9 ? clamp(reach / rayReach, 0, 1) : 0;
  const prevFrac = typeof attacker.data.haltFraction === 'number' ? attacker.data.haltFraction : Infinity;
  if (fraction < prevFrac) {
    attacker.data.haltFraction = fraction;
    attacker.data.haltX = x;
    attacker.data.haltZ = z;
    attacker.data.haltById = 0;
  }
}

// =====================================================================================
// 1. Divine Aegis (`divine_aegis`, W) — offsetFromOwner spatial shield zone, `blocker` tag
// =====================================================================================

export const DIVINE_AEGIS_TUNING = {
  /** Forward offset of the shield zone's center from the owner, along facing */
  offsetDistance: GK_AEGIS_OFFSET_DISTANCE,
  /** Shield zone box half-width (lateral, x) */
  zoneHalfWidth: GK_AEGIS_ZONE_HALF_WIDTH,
  /** Shield zone box half-depth (along facing, z); its front face sits offsetDistance + zoneHalfDepth ahead */
  zoneHalfDepth: GK_AEGIS_ZONE_HALF_DEPTH,
  followFacing: true,
  parryWindowSec: GK_PARRY_SEC,
  maxBlockedHits: GK_PARRY_MAX_HITS,
  swingAnimSec: GK_PARRY_SWING_SEC,
  cooldownSec: GK_AEGIS_COOLDOWN_SEC,
} as const;

export function createDivineAegisZoneHitbox(): SkillHitbox {
  return {
    kind: 'rect',
    halfWidth: DIVINE_AEGIS_TUNING.zoneHalfWidth,
    halfDepth: DIVINE_AEGIS_TUNING.zoneHalfDepth,
  };
}

export function swingDivineAegisEntity(entity: SkillEntity, dirX: number, dirZ: number): void {
  const len = Math.hypot(dirX, dirZ);
  if (len < 1e-6) return;
  entity.data.swingDirX = dirX / len;
  entity.data.swingDirZ = dirZ / len;
  entity.data.swingTimer = DIVINE_AEGIS_TUNING.swingAnimSec;
}

export function dropDivineAegisEntity(entity: SkillEntity, sim: GameSimulation): void {
  if (entity.state === 'expired' || entity.state === 'fading') return;
  if (!entity.data.cooldownStarted) {
    entity.data.cooldownStarted = true;
    const owner = sim.getFighterById(entity.ownerId);
    owner.wCdMult = 1;
    owner.wCooldown = DIVINE_AEGIS_TUNING.cooldownSec;
  }
  entity.data.parryTimer = 0;
  entity.data.parryHits = 0;
  // Strip active block hooks/tags immediately; linger briefly in 'fading' only if a parry swing anim is mid-arc
  sim.skillEntities.teardownForSourceEntity(entity.id);
  entity.tags = [];
  const swingLeft = Number(entity.data.swingTimer ?? 0);
  if (swingLeft > 1e-6) {
    sim.skillEntities.transitionState(entity, 'fading');
    entity.duration = entity.elapsed + swingLeft;
  } else {
    sim.skillEntities.expireEntity(entity.id, sim);
  }
}

/**
 * Records one blocked attack on a Divine Aegis SkillEntity:
 *  - Opens the 2.0s active parry window on the first hit.
 *  - Applies hitstop when requested (or when opening the window).
 *  - Increments blocked hit count (when `countHit` is true) and drops the shield at `maxBlockedHits`.
 */
export function recordDivineAegisBlock(
  entity: SkillEntity,
  sim: GameSimulation,
  hitstop = true,
  countHit = true,
): void {
  let applyFreeze = hitstop;
  if (Number(entity.data.parryTimer ?? 0) <= 0) {
    entity.data.parryTimer = DIVINE_AEGIS_TUNING.parryWindowSec;
    applyFreeze = true;
  }
  if (applyFreeze) {
    sim.addHitstop(HITSTOP_HIT_SEC);
  }
  if (!countHit) return;
  const hits = Number(entity.data.parryHits ?? 0) + 1;
  entity.data.parryHits = hits;
  if (hits >= DIVINE_AEGIS_TUNING.maxBlockedHits) {
    dropDivineAegisEntity(entity, sim);
  }
}

export const DIVINE_AEGIS_SKILL: SkillDefinition = {
  skillId: 'divine_aegis',
  slot: 'W',
  defaultTags: ['blocker'],
  defaultAnchor: {
    mode: 'offsetFromOwner',
    offsetDistance: DIVINE_AEGIS_TUNING.offsetDistance,
    followFacing: DIVINE_AEGIS_TUNING.followFacing,
  },
  tuning: DIVINE_AEGIS_TUNING,

  onSpawn(entity: SkillEntity, sim: GameSimulation): void {
    const owner = sim.getFighterById(entity.ownerId);
    entity.hitbox = createDivineAegisZoneHitbox();
    entity.data.parryTimer = 0;
    entity.data.parryHits = 0;
    entity.data.swingTimer = 0;
    entity.data.swingDirX = 0;
    entity.data.swingDirZ = owner.facingZ;
    entity.data.cooldownStarted = false;
    sim.skillEntities.setPose({
      sourceEntityId: entity.id,
      targetId: entity.ownerId,
      pose: 'block',
      priority: 2,
    });
    sim.emitSkillActivated(entity.ownerId, entity.skillId, entity.position.x, entity.position.z);
  },

  onTick(entity: SkillEntity, dt: number, sim: GameSimulation): void {
    const swingLeft = Math.max(0, Number(entity.data.swingTimer ?? 0) - dt);
    entity.data.swingTimer = swingLeft;

    if (entity.state === 'fading') {
      if (swingLeft <= 1e-6) {
        sim.skillEntities.expireEntity(entity.id, sim);
      }
      return;
    }

    const parryLeft = Number(entity.data.parryTimer ?? 0);
    if (parryLeft > 0) {
      const next = parryLeft - dt;
      entity.data.parryTimer = next;
      if (next <= 1e-6) {
        dropDivineAegisEntity(entity, sim);
      }
    }
  },

  onCollideEntity(self: SkillEntity, other: SkillEntity, sim: GameSimulation): void {
    if (!hasSkillTag(self, 'blocker') || !isHaltableByDefense(other, self)) return;
    // An incoming extending attack (e.g. Tentacle Slap) halts at the shield zone's contact point;
    // it then sweeps from there and only geometry decides whether that sweep reaches the owner.
    const key = `entity:${other.id}`;
    if (self.hitTargetIds.has(key)) return;
    const contact = markExtendingHalt(other, self);
    if (!contact) return;
    self.hitTargetIds.add(key);

    const attacker = sim.getFighterById(other.ownerId);
    swingDivineAegisEntity(self, attacker.x - self.position.x, attacker.z - self.position.z);
    sim.emitEvent({ type: 'shield_deflect', team: self.ownerTeam, x: contact.x, z: contact.z });
    if (TENTACLE_BLOCKED_STUN_ENABLED) {
      sim.stun(attacker, TENTACLE_BLOCKED_STUN_SEC, attacker.x, attacker.z);
    }
    recordDivineAegisBlock(self, sim, true, true);
  },

  onCollideWarrior(_self: SkillEntity, _warrior: FighterState, _sim: GameSimulation): void {
    // Defensive blocker: does not deal contact damage to overlapping warriors
  },

  onCancel(entity: SkillEntity, reason: SkillCancelReason, sim: GameSimulation): void {
    if (reason !== 'owner_death' && reason !== 'round_reset' && !entity.data.cooldownStarted) {
      if (Number(entity.data.parryHits ?? 0) > 0) {
        entity.data.cooldownStarted = true;
        const owner = sim.getFighterById(entity.ownerId);
        owner.wCdMult = 1;
        owner.wCooldown = DIVINE_AEGIS_TUNING.cooldownSec;
      }
    }
  },

  onExpire(entity: SkillEntity, sim: GameSimulation): void {
    if (!entity.data.cooldownStarted) {
      entity.data.cooldownStarted = true;
      const owner = sim.getFighterById(entity.ownerId);
      owner.wCdMult = 1;
      owner.wCooldown = DIVINE_AEGIS_TUNING.cooldownSec;
    }
  },
};

// =====================================================================================
// 2. Flick (`flick`, W) — offsetFromOwner 0.25s C-curve sweep, `reflector` tag
// =====================================================================================

export const FLICK_TUNING = {
  /** Forward offset of the C-curve's apex from the owner, along facing */
  offsetDistance: FLICK_OFFSET_DISTANCE,
  /** Radius of curvature of the C (pivot = apex - facing x curveRadius) */
  curveRadius: FLICK_CURVE_RADIUS,
  /** Half the angular span of the C each side of facing (degrees) */
  curveHalfAngleDeg: FLICK_CURVE_HALF_ANGLE_DEG,
  /** Half-thickness of the C band */
  curveHalfThickness: FLICK_CURVE_HALF_THICKNESS,
  /** Contacts within this angle of the apex are the center segment (degrees; flash only) */
  centerHalfAngleDeg: FLICK_CENTER_HALF_ANGLE_DEG,
  /** Back to sender: the return line toward the thrower is clamped to this angle off facing (degrees) */
  returnMaxAngleDeg: FLICK_RETURN_MAX_ANGLE_DEG,
  /** Live hitbox window */
  activeSec: FLICK_ACTIVE_SEC,
  /** Cosmetic ink smear after the window (no hitbox) */
  inkSmearSec: FLICK_INK_SMEAR_SEC,
  /** Casting sends the nearest enemy skeleton within this reach of the apex to heaven */
  skeletonReachRadius: FLICK_SKELETON_REACH,
  /** Standard (Auto) reflex: fires when an attack will reach the C within this lead */
  autoTriggerLeadSec: FLICK_AUTO_TRIGGER_LEAD_SEC,
  followFacing: true,
  cooldownSec: TENTACLE_DEFLECT_COOLDOWN_SEC,
} as const;

export type FlickSegment = 'left' | 'center' | 'right';

export function createFlickCrescentHitbox(): Extract<SkillHitbox, { kind: 'crescent' }> {
  return {
    kind: 'crescent',
    radius: FLICK_TUNING.curveRadius,
    halfAngleRad: FLICK_TUNING.curveHalfAngleDeg * DEG,
    halfThickness: FLICK_TUNING.curveHalfThickness,
  };
}

/** True while a Flick SkillEntity's C-curve hitbox is live (inclusive of the exact `activeSec` tick). */
export function isFlickWindowLive(entity: Readonly<Pick<SkillEntity, 'state' | 'elapsed'>>): boolean {
  return entity.state === 'active' && entity.elapsed <= FLICK_TUNING.activeSec + 1e-6;
}

/**
 * Where an attack at `(px, pz)` touches a `reflector`'s C-curve, which segment that is (flash only),
 * and the world direction it is sent back along: back to sender, on a straight angled line from
 * `(px, pz)` toward `returnTo` (the thrower, where they stand right now), clamped to
 * `returnMaxAngleDeg` off the caster's facing. Without a `returnTo` it goes straight along facing.
 */
export function computeFlickReflection(
  entity: Readonly<Pick<SkillEntity, 'position' | 'angle' | 'hitbox'>>,
  px: number,
  pz: number,
  returnTo?: Readonly<{ x: number; z: number }>,
): { segment: FlickSegment; theta: number; contactX: number; contactZ: number; dirX: number; dirZ: number } {
  const hb = entity.hitbox;
  let contactX = entity.position.x;
  let contactZ = entity.position.z;
  let theta = 0;
  if (hb.kind === 'crescent') {
    const q = crescentClosestPoint(entity.position.x, entity.position.z, entity.angle, hb, px, pz);
    contactX = q.x;
    contactZ = q.z;
    theta = q.theta;
  } else {
    // Non-crescent reflector zones: classify by the attack's signed angle off facing
    const dx = px - entity.position.x;
    const dz = pz - entity.position.z;
    let diff = dx * dx + dz * dz <= 1e-12 ? 0 : Math.atan2(dx, dz) - entity.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    theta = diff;
  }
  const center = FLICK_TUNING.centerHalfAngleDeg * DEG;
  const segment: FlickSegment = theta > center ? 'left' : theta < -center ? 'right' : 'center';
  let turn = 0;
  if (returnTo) {
    const tx = returnTo.x - px;
    const tz = returnTo.z - pz;
    if (tx * tx + tz * tz > 1e-12) {
      turn = Math.atan2(tx, tz) - entity.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      const maxTurn = FLICK_TUNING.returnMaxAngleDeg * DEG;
      turn = clamp(turn, -maxTurn, maxTurn);
    }
  }
  const a = entity.angle + turn;
  return { segment, theta, contactX, contactZ, dirX: Math.sin(a), dirZ: Math.cos(a) };
}

/**
 * Records one reflection on a live Flick: counts it, remembers the contact point (for the
 * renderer's flash), applies hitstop, and emits the contact-point `tentacle_deflect` flash event.
 * Flick is NOT spent: it keeps reflecting everything else entering the C until its window ends.
 */
export function recordFlickContact(
  entity: SkillEntity,
  sim: GameSimulation,
  contactX: number,
  contactZ: number,
  segment: FlickSegment,
  kind: 'projectile' | 'sunray' = 'projectile',
): void {
  entity.data.reflectCount = Number(entity.data.reflectCount ?? 0) + 1;
  entity.data.lastContactX = contactX;
  entity.data.lastContactZ = contactZ;
  entity.data.lastContactAt = entity.elapsed;
  entity.data.lastSegment = segment;
  // flickDir: world x side the last reflection went (+1 / -1) for the rig's snap
  if (segment !== 'center') {
    const sideX = Math.sin(entity.angle + (segment === 'left' ? 1 : -1) * Math.PI * 0.5);
    if (Math.abs(sideX) > 1e-6) entity.data.flickDir = sideX > 0 ? 1 : -1;
  }
  sim.addHitstop(HITSTOP_HIT_SEC);
  sim.emitEvent({ type: 'tentacle_deflect', team: entity.ownerTeam, x: contactX, z: contactZ, kind, segment });
}

/**
 * Ends Flick's live window: strips the `reflector` tag & block pose (`sourceEntityId` teardown)
 * and moves it into `fading` for the purely cosmetic ink smear (zero hitbox / collisions).
 */
export function endFlickActiveWindow(entity: SkillEntity, sim: GameSimulation): void {
  if (entity.state !== 'active') return;
  sim.skillEntities.teardownForSourceEntity(entity.id);
  entity.tags = [];
  sim.skillEntities.transitionState(entity, 'fading');
  entity.duration = Math.max(entity.elapsed, FLICK_TUNING.activeSec) + FLICK_TUNING.inkSmearSec;
}

export const FLICK_SKILL: SkillDefinition = {
  skillId: 'flick',
  slot: 'W',
  defaultTags: ['reflector'],
  defaultAnchor: {
    mode: 'offsetFromOwner',
    offsetDistance: FLICK_TUNING.offsetDistance,
    followFacing: FLICK_TUNING.followFacing,
  },
  tuning: FLICK_TUNING,

  onSpawn(entity: SkillEntity, sim: GameSimulation): void {
    const owner = sim.getFighterById(entity.ownerId);
    entity.hitbox = createFlickCrescentHitbox();
    entity.state = 'active';
    entity.duration = FLICK_TUNING.activeSec + FLICK_TUNING.inkSmearSec;
    entity.data.flickDir = 1;
    entity.data.reflectCount = 0;
    entity.data.lastContactX = null;
    entity.data.lastContactZ = null;
    entity.data.lastContactAt = -1;
    entity.data.lastSegment = null;
    // The cooldown starts on cast (the window is short and always ends on its own)
    entity.data.cooldownStarted = true;
    owner.wCdMult = 1;
    owner.wCooldown = FLICK_TUNING.cooldownSec;
    sim.skillEntities.setPose({
      sourceEntityId: entity.id,
      targetId: entity.ownerId,
      pose: 'block',
      priority: 2,
      remainingSec: FLICK_TUNING.activeSec,
    });
    sim.emitEvent({
      type: 'tentacle_guard',
      team: owner.team,
      x: entity.position.x,
      z: entity.position.z,
    });
    // Immediate skeleton flick within reach (routed through resolveClosestEnemy in sim bridge)
    sim.flickClosestSkeletonForEntity(entity, FLICK_TUNING.skeletonReachRadius);
  },

  onTick(entity: SkillEntity, _dt: number, sim: GameSimulation): void {
    // Exact cutoff: live through the tick whose elapsed reaches activeSec, then ink smear only
    if (entity.state === 'active' && !isFlickWindowLive(entity)) {
      endFlickActiveWindow(entity, sim);
    }
  },

  onCollideEntity(self: SkillEntity, other: SkillEntity, sim: GameSimulation): void {
    if (!hasSkillTag(self, 'reflector') || !isFlickWindowLive(self)) return;
    if (!isHaltableByDefense(other, self)) return;
    // An incoming extending attack (e.g. Tentacle Slap) halts on the C at its contact point
    const key = `entity:${other.id}`;
    if (self.hitTargetIds.has(key)) return;
    const contact = markExtendingHalt(other, self);
    if (!contact) return;
    self.hitTargetIds.add(key);
    const reflection = computeFlickReflection(self, contact.x, contact.z);
    recordFlickContact(self, sim, contact.x, contact.z, reflection.segment, 'projectile');
    if (TENTACLE_BLOCKED_STUN_ENABLED) {
      const attacker = sim.getFighterById(other.ownerId);
      sim.stun(attacker, TENTACLE_BLOCKED_STUN_SEC, attacker.x, attacker.z);
    }
  },

  onCollideWarrior(_self: SkillEntity, _warrior: FighterState, _sim: GameSimulation): void {
    // Defensive reflector: does not deal direct contact damage to overlapping warriors
  },

  onCancel(_entity: SkillEntity, _reason: SkillCancelReason, _sim: GameSimulation): void {
    // Owner death / round reset: expires at once (the cooldown was already paid on cast)
  },

  onExpire(_entity: SkillEntity, _sim: GameSimulation): void {
    // Cooldown was already started on cast
  },
};

/**
 * Flick, armed (`flick_armed`, W): pressing W arms Flick like a Divine Aegis / Solar Wind. The armed
 * entity sits on its owner with no tags and no hitbox effect, holding the W cooldown, and waits for
 * the trigger: the first reflectable attack about to reach the C (`sim.flickThreatImminent`, within
 * `FLICK_TUNING.autoTriggerLeadSec`). Then it hands off to a fresh `flick` entity (the live 0.25s
 * C-curve, whose cast starts the cooldown) and expires. No time limit (pressing W again in Classic disarms it with no cooldown); owner death or a
 * round reset tears it down like any anchored entity.
 */
export const FLICK_ARMED_SKILL_ID = 'flick_armed';

export const FLICK_ARMED_SKILL: SkillDefinition = {
  skillId: FLICK_ARMED_SKILL_ID,
  slot: 'W',
  defaultTags: [],
  defaultAnchor: {
    mode: 'attachedToOwner',
    followFacing: FLICK_TUNING.followFacing,
  },
  tuning: { autoTriggerLeadSec: FLICK_TUNING.autoTriggerLeadSec },

  onSpawn(entity: SkillEntity, sim: GameSimulation): void {
    entity.state = 'active';
    entity.tags = [];
    entity.hitbox = { kind: 'circle', radius: 0 };
    entity.duration = Infinity;
    sim.emitSkillActivated(entity.ownerId, FLICK_ARMED_SKILL_ID, entity.position.x, entity.position.z);
  },

  onTick(entity: SkillEntity, _dt: number, sim: GameSimulation): void {
    if (entity.state !== 'active') return;
    const owner = sim.getFighterById(entity.ownerId);
    if (owner.hp <= 0 || !sim.flickThreatImminent(owner)) return;
    // Triggered: the live C-curve takes over this very tick (it is ticked later in this pass)
    sim.skillEntities.expireEntity(entity.id, sim);
    sim.spawnFlick(owner);
  },

  onCollideEntity(_self: SkillEntity, _other: SkillEntity, _sim: GameSimulation): void {
    // Armed only: nothing touches it until it fires
  },

  onCollideWarrior(_self: SkillEntity, _warrior: FighterState, _sim: GameSimulation): void {
    // Armed only: no contact effect
  },

  onCancel(_entity: SkillEntity, _reason: SkillCancelReason, _sim: GameSimulation): void {
    // Disarmed (owner death / round reset): the cooldown was never started, nothing to pay
  },

  onExpire(_entity: SkillEntity, _sim: GameSimulation): void {
    // Fired: the `flick` entity it spawned starts the cooldown on its cast
  },
};

/** Minimal read-only shapes the Flick threat predictor needs (live sim objects and AI snapshots both fit). */
export interface FlickThreatOwner {
  /** The owner's fighter slot (its team's number in 1v1; absent reads as the team) */
  readonly id?: number;
  readonly team: Team;
  readonly x: number;
  readonly z: number;
  readonly facingZ: number;
}

export interface FlickThreatSkeleton {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly ownerTeam: Team;
  readonly active: boolean;
}

/** A virtual (not yet cast) Flick zone in front of `owner`, for prediction. */
export function virtualFlickZone(owner: FlickThreatOwner): SkillEntity {
  const fz = owner.facingZ >= 0 ? 1 : -1;
  const x = owner.x;
  const z = owner.z + fz * FLICK_TUNING.offsetDistance;
  return {
    id: 0,
    skillId: 'flick',
    ownerId: owner.id ?? owner.team,
    slot: 'W',
    position: { x, y: 0, z },
    velocity: { x: 0, y: 0, z: 0 },
    facing: { x: 0, z: fz },
    angle: Math.atan2(0, fz),
    hitbox: createFlickCrescentHitbox(),
    anchor: { mode: 'offsetFromOwner', offsetDistance: FLICK_TUNING.offsetDistance, followFacing: true },
    tags: ['reflector'],
    state: 'active',
    elapsed: 0,
    duration: FLICK_TUNING.activeSec,
    cancelled: false,
    links: { linkedEntityId: null },
    hitTargetIds: new Set<string>(),
    data: {},
    x,
    z,
    ownerTeam: owner.team,
    active: true,
  };
}

function projectileHitsZone(zone: Readonly<SkillEntity>, x: number, z: number, p: Readonly<Projectile>): boolean {
  return p.halfWidth !== undefined
    ? hitboxHitsRect(zone.position.x, zone.position.z, zone.angle, zone.hitbox, x, z, p.halfWidth, p.radius)
    : hitboxHitsCircle(zone.position.x, zone.position.z, zone.angle, zone.hitbox, x, z, p.radius);
}

/**
 * Seconds until the first reflectable enemy attack reaches a Flick C-curve cast right now by
 * `owner` (0 = already inside, Infinity = nothing within `lookaheadSec`). Straight-line projectile
 * paths, the Tentacle Slap reach curve for `extending` entities, and skeletons near the C.
 * Shared by Standard mode's auto reflex and the AI's Classic timing; deterministic.
 */
export function predictFlickContactSec(
  owner: FlickThreatOwner,
  projectiles: readonly Readonly<Projectile>[],
  entities: readonly (Readonly<SkillEntity> | Readonly<SkillEntitySnapshot>)[],
  skeletons: readonly Readonly<FlickThreatSkeleton>[],
  lookaheadSec: number,
  options?: { ignoreInvisible?: boolean },
): number {
  const zone = virtualFlickZone(owner);
  const step = 1 / 60;
  const steps = Math.max(0, Math.ceil(lookaheadSec / step - 1e-9));
  let best = Infinity;

  for (const p of projectiles) {
    if (p.ownerTeam === owner.team || p.isStuckSword || p.flickedHellfire) continue;
    if (options?.ignoreInvisible && p.isInvisible) continue;
    if (isReflectImmune(p)) continue;
    for (let i = 0; i <= steps; i++) {
      const t = i * step;
      if (t >= best) break;
      if (projectileHitsZone(zone, p.x + p.vx * t, p.z + p.vz * t, p)) {
        best = t;
        break;
      }
    }
  }

  for (const e of entities) {
    if (teamOfSlot(e.ownerId) === owner.team || e.state !== 'extending' || !e.tags.includes('extending')) continue;
    if (e.data.thrustResolved === true || e.hitbox.kind !== 'ray' || e.tags.includes('unblockable')) continue;
    const dir = e.facing.z >= 0 ? 1 : -1;
    const startZ = e.position.z;
    const endZFull = tentacleWhipEndZ(Number(e.data.targetZ ?? 0), dir);
    const laneX = Number(e.data.laneX ?? e.position.x);
    const ray = { kind: 'ray' as const, startX: laneX, startZ, endX: laneX, endZ: startZ, halfWidth: e.hitbox.halfWidth };
    const probe: SkillEntity = {
      ...zone,
      id: -1,
      ownerId: e.ownerId,
      ownerTeam: teamOfSlot(e.ownerId),
      tags: ['extending'],
      state: 'extending',
      hitbox: ray,
    };
    for (let i = 0; i <= steps; i++) {
      const t = i * step;
      if (t >= best) break;
      const reach = tentacleWhipReach(Math.min(e.elapsed + t, TENTACLE_WHIP_APEX_SEC), e.duration);
      ray.endZ = startZ + (endZFull - startZ) * reach;
      // Same flat-fronted lane test the halt uses (`findExtendingContact`), so AI and sim agree
      if (skillEntitiesOverlap(probe, zone)) {
        best = t;
        break;
      }
    }
  }

  for (const skel of skeletons) {
    if (!skel.active || skel.ownerTeam === owner.team) continue;
    // Skeletons walk slowly: one already at (or a step from) the C counts as arriving now
    if (hitboxHitsCircle(zone.position.x, zone.position.z, zone.angle, zone.hitbox, skel.x, skel.z, skel.radius + 0.25)) {
      best = 0;
      break;
    }
  }
  return best;
}

/**
 * How far in front of its owner a spatial defense's front face sits (along facing): where a thrust
 * coming straight down the owner's lane first touches it.
 */
export function defenseFrontDepth(defense: Readonly<Pick<SkillEntity, 'hitbox' | 'anchor'>>): number {
  const offset = defense.anchor.offsetDistance ?? 0;
  const hb = defense.hitbox;
  switch (hb.kind) {
    case 'rect':
      return offset + hb.halfDepth;
    case 'circle':
      return offset + hb.radius;
    case 'crescent':
      return offset + hb.halfThickness;
    default:
      return offset;
  }
}

/**
 * Geometry read (no flags): does a Tentacle Slap halted on `defense`'s front face (and knocked back
 * `blockKnockback`) still sweep over its owner (a body of `ownerRadius` standing `defenseFrontDepth`
 * behind the contact point)? Runs the
 * real sweep-arc hit test on a canonical lane, so AI reads and the sim always agree.
 */
export function sweepReachesBehindDefense(
  defense: Readonly<Pick<SkillEntity, 'hitbox' | 'anchor'>>,
  ownerRadius: number,
): boolean {
  // Owner at the origin facing +z; the attacker's tentacle comes from far +z down toward it, halts
  // on the defense's front face and is knocked back TENTACLE_BLOCK_KNOCKBACK before it sweeps
  const impactZ = defenseFrontDepth(defense) + TENTACLE_SLAP_TUNING.blockKnockback;
  const arc: SkillHitbox = {
    kind: 'arc',
    startX: 0,
    startZ: impactZ + 10,
    endZ: impactZ,
    fromTipX: 0,
    toTipX: 0.25,
    halfThickness: TENTACLE_SWEEP_HALF_WIDTH,
  };
  return hitboxHitsCircle(0, impactZ + 10, Math.PI, arc, 0, 0, ownerRadius);
}

// =====================================================================================
// 3. Tentacle Slap (`tentacle_slap`, E) — offsetFromOwner, `extending` -> `sweeping` -> `retracting`
// =====================================================================================

export const TENTACLE_SLAP_TUNING = {
  /** Base attachment offset in front of owner (`tentacleWhipStartZ(z, facingZ) = z + facingZ * 0.38`) */
  offsetDistance: 0.38,
  followFacing: true,
  /** Thrust lane half-width / sweep body half-thickness (target radius added on top) */
  thrustHalfWidth: TENTACLE_SLAP_HALF_WIDTH,
  sweepHalfThickness: TENTACLE_SWEEP_HALF_WIDTH,
  apexSec: TENTACLE_WHIP_APEX_SEC,
  sweepSec: TENTACLE_SWEEP_SEC,
  /** A blocked thrust is knocked back this far (world units) from the contact before it sweeps */
  blockKnockback: TENTACLE_BLOCK_KNOCKBACK,
} as const;

/** Current reach (0..1 of the lane) of a Tentacle Slap entity, honoring stop-and-sweep halts and cancels. */
export function tentacleEntityReach(entity: Readonly<Pick<SkillEntity, 'elapsed' | 'duration' | 'data'>>): number {
  // Blocked: recoil from the contact point to the knocked-back reach as the sweep starts
  const contactReach = entity.data.contactReach;
  if (typeof contactReach === 'number' && Number(entity.data.blockedAt ?? -1) < 0) {
    const since = entity.elapsed - Number(entity.data.sweepStartAt ?? TENTACLE_WHIP_APEX_SEC);
    if (since >= 0 && since < TENTACLE_BLOCK_RECOIL_SEC) {
      const knocked = Number(entity.data.maxReach ?? 1);
      const t = since / TENTACLE_BLOCK_RECOIL_SEC;
      return contactReach + (knocked - contactReach) * (1 - (1 - t) * (1 - t));
    }
  }
  return tentacleWhipReach(
    entity.elapsed,
    entity.duration,
    Number(entity.data.blockedAt ?? -1),
    Number(entity.data.sweepStartAt ?? TENTACLE_WHIP_APEX_SEC),
    Number(entity.data.maxReach ?? 1),
  );
}

export function syncTentacleSlapRayHitbox(entity: SkillEntity): void {
  const dir = entity.facing.z >= 0 ? 1 : -1;
  const startZ = entity.position.z;
  const targetZ = Number(entity.data.targetZ ?? 0);
  const endZFull = tentacleWhipEndZ(targetZ, dir);
  const reach = tentacleEntityReach(entity);
  const laneX = Number(entity.data.laneX ?? entity.position.x);
  const sizeMult = Number(entity.data.sizeMult ?? 1);
  entity.hitbox = {
    kind: 'ray',
    startX: laneX,
    startZ,
    endX: laneX,
    endZ: startZ + (endZFull - startZ) * reach,
    halfWidth: TENTACLE_SLAP_HALF_WIDTH * sizeMult,
  };
}

/** Lane reach (0..1) of a halt mark's contact z for this entity (null when it has none). */
function haltReachOf(entity: Readonly<SkillEntity>): number | null {
  const haltZ = entity.data.haltZ;
  if (typeof haltZ !== 'number') return null;
  const dir = entity.facing.z >= 0 ? 1 : -1;
  const startZ = entity.position.z;
  const span = tentacleWhipEndZ(Number(entity.data.targetZ ?? 0), dir) - startZ;
  if (Math.abs(span) < 1e-6) return 0;
  return clamp((haltZ - startZ) / span, 0, 1);
}

function freshTentacleSlapData(owner: FighterState, targetZ: number): SkillEntityData {
  return {
    laneX: owner.x,
    tipX: owner.x,
    prevTipX: owner.x,
    targetZ,
    sweepDir: 0,
    thrustResolved: false,
    whipHit: false,
    sweepHit: false,
    blockedAt: -1,
    stopReach: -1,
    sweepStartAt: TENTACLE_WHIP_APEX_SEC,
    maxReach: 1,
    haltFraction: null,
    haltX: null,
    haltZ: null,
    haltById: 0,
    halted: false,
    contactReach: null,
    winionsKilled: 0,
    wallPassedId: 0,
    windSkew: 0,
    windSide: 0,
    sizeMult: 1,
    windShrinkTimer: 0,
    cooldownStarted: false,
  };
}

export const TENTACLE_SLAP_SKILL: SkillDefinition = {
  skillId: 'tentacle_slap',
  slot: 'E',
  defaultTags: ['extending'],
  defaultAnchor: {
    mode: 'offsetFromOwner',
    offsetDistance: TENTACLE_SLAP_TUNING.offsetDistance,
    followFacing: TENTACLE_SLAP_TUNING.followFacing,
  },
  tuning: TENTACLE_SLAP_TUNING,

  onSpawn(entity: SkillEntity, sim: GameSimulation): void {
    const owner = sim.getFighterById(entity.ownerId);
    const opponent = sim.getOpponentById(entity.ownerId);
    const targetZ = sim.skillTargetZ(opponent);

    entity.state = 'extending';
    entity.duration = TENTACLE_WHIP_SEC;
    entity.tags = ['extending'];
    entity.data = freshTentacleSlapData(owner, targetZ);
    syncTentacleSlapRayHitbox(entity);

    owner.throwAnimTimer = TENTACLE_WHIP_SEC;
    sim.skillEntities.setPose({
      sourceEntityId: entity.id,
      targetId: entity.ownerId,
      pose: 'cast',
      priority: 3,
    });
    sim.emitEvent({
      type: 'tentacle_whip',
      team: owner.team,
      x: owner.x,
      z: owner.z,
    });
  },

  onTick(entity: SkillEntity, dt: number, sim: GameSimulation): void {
    if (entity.state === 'extending') {
      if (!entity.data.thrustResolved && Number(entity.data.blockedAt ?? -1) < 0) {
        if (sim.applySolarWindToTentacleEntity(entity, dt)) {
          return;
        }
        const playerMaxX = sim.getCourt().playerMaxX;
        const laneX = clamp(entity.position.x + Number(entity.data.windSkew ?? 0), -playerMaxX, playerMaxX);
        entity.data.laneX = laneX;
        entity.data.tipX = laneX;
        entity.data.prevTipX = laneX;
      }
      syncTentacleSlapRayHitbox(entity);
      return;
    }

    if (entity.state === 'sweeping') {
      const laneX = Number(entity.data.laneX ?? entity.position.x);
      const sweepStartAt = Number(entity.data.sweepStartAt ?? TENTACLE_WHIP_APEX_SEC);
      let sweepDir = Number(entity.data.sweepDir ?? 0);
      if (sweepDir === 0) {
        const opponent = sim.getOpponentById(entity.ownerId);
        sweepDir = tentacleSweepDir(laneX, opponent.x);
        entity.data.sweepDir = sweepDir;
      }
      const prevTip = Number(entity.data.tipX ?? laneX);
      entity.data.prevTipX = prevTip;
      const playerMaxX = sim.getCourt().playerMaxX;
      const step =
        tentacleSweepTipX(laneX, sweepDir, tentacleSweepProgress(entity.elapsed, sweepStartAt), playerMaxX) -
        tentacleSweepTipX(laneX, sweepDir, tentacleSweepProgress(entity.elapsed - dt, sweepStartAt), playerMaxX);
      const windStep = sim.solarWindSweepStepForEntity(entity, prevTip, step, dt);
      if (entity.state !== 'sweeping') return;
      const tip = clamp(prevTip + windStep, -playerMaxX, playerMaxX);
      entity.data.tipX = tip;

      // The sweep arc runs from the base out to its reach (a blocked one: knocked back from the contact)
      const dir = entity.facing.z >= 0 ? 1 : -1;
      const startZ = entity.position.z;
      const endZFull = tentacleWhipEndZ(Number(entity.data.targetZ ?? 0), dir);
      const maxReach = Number(entity.data.maxReach ?? 1);
      const endZ = startZ + (endZFull - startZ) * maxReach;
      const sizeMult = Number(entity.data.sizeMult ?? 1);
      entity.hitbox = {
        kind: 'arc',
        startX: entity.position.x,
        startZ,
        endZ,
        fromTipX: prevTip,
        toTipX: tip,
        halfThickness: TENTACLE_SWEEP_HALF_WIDTH * sizeMult,
      };
      return;
    }

    if (entity.state === 'retracting') {
      syncTentacleSlapRayHitbox(entity);
    }
  },

  onCollideEntity(self: SkillEntity, other: SkillEntity, _sim: GameSimulation): void {
    // A spatial defense in the thrust's path halts extension at the contact offset (the defense's
    // own handler stamps the same mark; whichever runs first, the nearest contact wins).
    if (isHaltableByDefense(self, other)) {
      markExtendingHalt(self, other);
    }
  },

  onCollideWarrior(self: SkillEntity, warrior: FighterState, sim: GameSimulation): void {
    const targetKey = `warrior:${warrior.id}`;
    if (self.hitTargetIds.has(targetKey)) return;
    const targetZ = Number(self.data.targetZ ?? 0);
    if (Math.abs(warrior.z - targetZ) > warrior.radius + 0.3) return;

    const owner = sim.getFighterById(self.ownerId);

    if (self.state === 'extending') {
      if (self.data.thrustResolved) return;
      // Exact reach check along the lane span so tip contact matches tentacleWhipReach curve
      const dir = self.facing.z >= 0 ? 1 : -1;
      const startZ = self.position.z;
      const span = Math.abs(tentacleWhipEndZ(targetZ, dir) - startZ);
      if (span <= 1e-3) return;
      let reach = tentacleEntityReach(self);
      // Halted by a defense this tick: the thrust stops at the contact point, short of the body
      const haltReach = haltReachOf(self);
      if (haltReach !== null) reach = Math.min(reach, haltReach);
      const targetReach = clamp(((warrior.z - dir * warrior.radius - startZ) * dir) / span, 0, 1);
      if (reach < targetReach) return;

      self.data.thrustResolved = true;
      self.hitTargetIds.add(targetKey);
      sim.landTentacleForEntity(owner, warrior, self, false);
      return;
    }

    if (self.state === 'sweeping') {
      // One sweep, one hit in 1v1; in a 2v2 it lashes each enemy it crosses once (hitTargetIds)
      if (self.data.sweepHit && !sim.isTeamMatch()) return;
      if (Number(self.data.tipX) === Number(self.data.prevTipX)) return;
      self.hitTargetIds.add(targetKey);
      sim.landTentacleForEntity(owner, warrior, self, true);
    }
  },

  onCancel(entity: SkillEntity, reason: SkillCancelReason, sim: GameSimulation): void {
    if (reason === 'owner_death' || reason === 'round_reset') {
      return;
    }
    // Hard cancel (wall / winion stop, God's Hand canceler): retract from the exact reach right
    // now, out of `extending` or `sweeping`; hitboxes go dead in `retracting`.
    const rawStop = Number(entity.data.stopReach ?? -1);
    const stopReach = rawStop >= 0 ? rawStop : tentacleEntityReach(entity);
    const back = tentacleExtendTime(stopReach);
    entity.data.thrustResolved = true;
    entity.data.stopReach = stopReach;
    entity.data.blockedAt = entity.elapsed;
    entity.duration = entity.elapsed + back;
    entity.tags = [];
    sim.skillEntities.transitionState(entity, 'retracting');
    syncTentacleSlapRayHitbox(entity);

    const owner = sim.getFighterById(entity.ownerId);
    owner.throwAnimTimer = Math.min(owner.throwAnimTimer, back);
    sim.skillEntities.setPose({
      sourceEntityId: entity.id,
      targetId: entity.ownerId,
      pose: 'cast',
      priority: 3,
      remainingSec: back,
    });
  },

  onExpire(entity: SkillEntity, sim: GameSimulation): void {
    if (!entity.data.cooldownStarted) {
      entity.data.cooldownStarted = true;
      const owner = sim.getFighterById(entity.ownerId);
      owner.ultCooldown = owner.ultMaxCooldown;
    }
  },
};

/**
 * `extending -> sweeping`: clears `hitTargetIds` (so the sweep resolves cleanly against targets the
 * thrust touched, once each), starts the sweep clock at `sweepStartAt`, and holds reach at `maxReach`.
 */
function beginTentacleSweep(entity: SkillEntity, sim: GameSimulation, maxReach: number): void {
  entity.data.sweepStartAt = entity.elapsed;
  entity.data.maxReach = maxReach;
  sim.skillEntities.transitionState(entity, 'sweeping', { resetHits: true });
  entity.tags = ['sweep'];
  if (Number(entity.data.sweepDir ?? 0) === 0) {
    const opponent = sim.getOpponentById(entity.ownerId);
    const laneX = Number(entity.data.laneX ?? entity.position.x);
    entity.data.sweepDir = tentacleSweepDir(laneX, opponent.x);
  }
  entity.data.prevTipX = entity.data.tipX;
}

/**
 * Post-collision phase transition for Tentacle Slap at the end of Step 5:
 *  - Blocked this tick (`haltZ` mark from a spatial defense, the stopping Winion or a Bone Wall):
 *    stop extending at the contact, get knocked back `blockKnockback`, and sweep from there right
 *    away (full-damage sweep; geometry decides what it hits, never the defender behind the block).
 *  - On the apex tick (`extending`, `elapsed >= TENTACLE_WHIP_APEX_SEC`), emits a whiff slam if
 *    the thrust hit nothing and starts the normal full-reach sweep.
 *  - At the end of the sweep, transitions `sweeping -> retracting` (and triggers cooldown when a
 *    cancelled one finishes retracting).
 */
export function finalizeTentacleSlapPostCollision(entity: SkillEntity, sim: GameSimulation): void {
  if (entity.state === 'extending') {
    const haltReach = haltReachOf(entity);
    if (haltReach !== null) {
      // Knocked back from the contact point before it sweeps (never reaches the defender behind it)
      const contactAt = Math.min(tentacleEntityReach(entity), haltReach);
      const dirZ = entity.facing.z >= 0 ? 1 : -1;
      const span = Math.abs(tentacleWhipEndZ(Number(entity.data.targetZ ?? 0), dirZ) - entity.position.z);
      const knockback = span > 1e-6 ? TENTACLE_SLAP_TUNING.blockKnockback / span : 1;
      const stopAt = Math.max(0, contactAt - knockback);
      entity.data.contactReach = contactAt;
      const laneX = Number(entity.data.laneX ?? entity.position.x);
      entity.data.halted = true;
      entity.data.whipHit = true;
      entity.data.thrustResolved = true;
      sim.emitEvent({
        type: 'tentacle_slap',
        team: entity.ownerTeam,
        x: Number(entity.data.haltX ?? laneX),
        z: Number(entity.data.haltZ ?? entity.position.z),
        hit: false,
        damage: 0,
      });
      beginTentacleSweep(entity, sim, stopAt);
      entity.duration = entity.elapsed + TENTACLE_SWEEP_SEC + tentacleRetractTime(stopAt);
      const owner = sim.getFighterById(entity.ownerId);
      owner.throwAnimTimer = Math.min(owner.throwAnimTimer, entity.duration - entity.elapsed);
      return;
    }
    if (entity.elapsed >= TENTACLE_WHIP_APEX_SEC - 1e-6) {
      if (!entity.data.thrustResolved) {
        entity.data.thrustResolved = true;
        sim.emitEvent({
          type: 'tentacle_slap',
          team: entity.ownerTeam,
          x: Number(entity.data.laneX ?? entity.position.x),
          z: Number(entity.data.targetZ ?? 0),
          hit: false,
          damage: 0,
        });
      }
      beginTentacleSweep(entity, sim, 1);
      return;
    }
  }

  if (
    entity.state === 'sweeping' &&
    entity.elapsed >= Number(entity.data.sweepStartAt ?? TENTACLE_WHIP_APEX_SEC) + TENTACLE_SWEEP_SEC - 1e-6
  ) {
    sim.skillEntities.transitionState(entity, 'retracting');
    entity.tags = [];
  }

  if (
    entity.cancelled &&
    entity.state === 'retracting' &&
    entity.elapsed >= entity.duration - 1e-6 &&
    !entity.data.cooldownStarted
  ) {
    entity.data.cooldownStarted = true;
    const owner = sim.getFighterById(entity.ownerId);
    owner.ultCooldown = owner.ultMaxCooldown;
  }
}

// =====================================================================================
// 4. God's Hand (`gods_hand`, E) — detached, `canceler` + `unblockable` + `undodgeable` tags
// =====================================================================================

export const GODS_HAND_SKILL: SkillDefinition = {
  skillId: 'gods_hand',
  slot: 'E',
  defaultTags: ['canceler', 'unblockable', 'undodgeable'],
  defaultAnchor: {
    mode: 'detached',
  },
  tuning: {
    telegraphSec: GODS_HAND_TELEGRAPH_SEC,
    lingerSec: GODS_HAND_LINGER_SEC,
    castSec: GODS_HAND_CAST_SEC,
    radius: GODS_HAND_RADIUS,
    punchHalfWidth: GODS_HAND_PUNCH_HALF_WIDTH,
  },

  onSpawn(entity: SkillEntity, sim: GameSimulation): void {
    const owner = sim.getFighterById(entity.ownerId);
    const opponent = sim.getOpponentById(entity.ownerId);
    const targetX = owner.x;
    // The edge zone and the punch spot sit by the side walls (stretched with a 2v2's wider court)
    const court = sim.getCourt();
    const edge: -1 | 0 | 1 = Math.abs(targetX) < courtLandmarkX(GODS_HAND_EDGE_X, court) ? 0 : targetX < 0 ? -1 : 1;
    const handX = edge === 0 ? targetX : edge * courtLandmarkX(GODS_HAND_PUNCH_X, court);
    const handZ = sim.skillTargetZ(opponent);

    entity.position.x = handX;
    entity.position.y = 0;
    entity.position.z = handZ;
    entity.hitbox =
      edge === 0
        ? { kind: 'circle', radius: GODS_HAND_RADIUS }
        : { kind: 'rect', halfWidth: GODS_HAND_PUNCH_HALF_WIDTH, halfDepth: GODS_HAND_RADIUS };
    entity.state = 'startup';
    entity.duration = GODS_HAND_TELEGRAPH_SEC + GODS_HAND_LINGER_SEC;
    entity.data = {
      edge,
      resolved: false,
      hit: false,
      cooldownStarted: false,
    };

    // God's Hand executes independently on its own entity timer: no castLock or blocking pose
    // so God's Knight can freely move and cast Sacred Sword (Q) and Divine Aegis (W) from 0.00s.

    sim.emitEvent({
      type: 'gods_hand_start',
      team: owner.team,
      x: handX,
      z: handZ,
      edge,
    });
  },

  onTick(entity: SkillEntity, dt: number, sim: GameSimulation): void {
    // Cooldown starts at GODS_HAND_CAST_SEC on the unhurried cast clock (never hurried by Requiem)
    if (!entity.data.cooldownStarted && entity.elapsed >= GODS_HAND_CAST_SEC - 1e-6) {
      entity.data.cooldownStarted = true;
      const owner = sim.getFighterById(entity.ownerId);
      owner.ultCooldown = owner.ultMaxCooldown;
    }
    if (entity.state !== 'startup') return;
    // A Skelly Belly teammate's Requiem (2v2), ON this tick, hurries the fall alone: never the raise,
    // the cast window or the cooldown (godsHandTiming.ts)
    advanceGodsHandFall(entity, dt, sim.requiemShotMult(entity.ownerTeam));
    if (godsHandProgressAge(entity.elapsed, entity.data) >= GODS_HAND_TELEGRAPH_SEC - 1e-6) {
      entity.state = 'active';
      entity.active = true;
    }
  },

  onCollideEntity(self: SkillEntity, other: SkillEntity, sim: GameSimulation): void {
    // Canceler tag: when God's Hand strikes, it hard-cancels any overlapping enemy SkillEntity still
    // in `startup`, and any enemy `extending` / `sweep` attack mid-thrust or mid-sweep (straight into
    // its own `onCancel` wind-down, e.g. Tentacle Slap -> `retracting`: hitboxes dead, hooks stripped).
    if (self.state !== 'active' || !hasSkillTag(self, 'canceler')) return;
    if (other.ownerTeam === self.ownerTeam) return;
    if (other.state === 'startup') {
      sim.skillEntities.cancelEntity(other.id, 'cancelled_by_canceler', sim);
      return;
    }
    const striking =
      (other.state === 'extending' || other.state === 'sweeping') &&
      (hasSkillTag(other, 'extending') || hasSkillTag(other, 'sweep'));
    if (striking && sim.skillEntities.cancelEntity(other.id, 'cancelled_by_canceler', sim)) {
      sim.emitEvent({ type: 'interrupt', team: other.ownerTeam, x: other.position.x, z: other.position.z });
    }
  },

  onCollideWarrior(self: SkillEntity, warrior: FighterState, sim: GameSimulation): void {
    if (self.state !== 'active') return;
    const targetKey = `warrior:${warrior.id}`;
    if (self.hitTargetIds.has(targetKey)) return;
    // The one thing it misses: a Fastboy mid-blink on the very tick it lands
    if (sim.isBlinking(warrior)) return;

    self.hitTargetIds.add(targetKey);
    self.data.resolved = true;
    self.data.hit = true;
    const owner = sim.getFighterById(self.ownerId);
    sim.resolveGodsHandForEntity(owner, self, warrior);
    // 1v1: one fighter to crush. 2v2: it stays live through this collision pass so a second enemy
    // under the same hand is crushed too; finalizeGodsHandPostCollision fades it right after
    if (!sim.isTeamMatch()) sim.skillEntities.transitionState(self, 'fading');
  },

  onCancel(entity: SkillEntity, reason: SkillCancelReason, sim: GameSimulation): void {
    if (reason !== 'round_reset' && reason !== 'owner_death' && !entity.data.cooldownStarted) {
      entity.data.cooldownStarted = true;
      const owner = sim.getFighterById(entity.ownerId);
      owner.ultCooldown = owner.ultMaxCooldown;
    }
  },

  onExpire(entity: SkillEntity, sim: GameSimulation): void {
    if (!entity.data.cooldownStarted) {
      entity.data.cooldownStarted = true;
      const owner = sim.getFighterById(entity.ownerId);
      owner.ultCooldown = owner.ultMaxCooldown;
    }
  },
};

/** If God's Hand reached its `active` impact frame without overlapping any enemy warrior, emit whiff and fade. */
export function finalizeGodsHandPostCollision(entity: SkillEntity, sim: GameSimulation): void {
  if (entity.state !== 'active') return;
  // 2v2: it landed on one or both enemies this pass (each already crushed): it fades now
  if (entity.data.hit === true) {
    sim.skillEntities.transitionState(entity, 'fading');
    return;
  }
  entity.data.resolved = true;
  entity.data.hit = false;
  const owner = sim.getFighterById(entity.ownerId);
  sim.resolveGodsHandForEntity(owner, entity, null);
  sim.skillEntities.transitionState(entity, 'fading');
}

export function registerPass1Skills(manager: SkillEntityManager): void {
  manager.registerDefinition(DIVINE_AEGIS_SKILL);
  manager.registerDefinition(FLICK_SKILL);
  manager.registerDefinition(FLICK_ARMED_SKILL);
  manager.registerDefinition(TENTACLE_SLAP_SKILL);
  manager.registerDefinition(GODS_HAND_SKILL);
}
