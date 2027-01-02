/**
 * Centralized deterministic combat hooks shared across simulation, SkillEntity definitions,
 * warrior kits, and AI:
 *  - Shared closest-enemy lookup (`resolveClosestEnemy`)
 *  - Centralized damage-reduction and size-reduction immunity checks (supporting Projectiles,
 *    SkillEntity instances, and string keys)
 *  - Centralized mitigation helpers enforcing those immunities
 *  - Single-tick `(entityAId, entityBId, hookType)` substep guard preventing multi-substep
 *    double application across both SkillEntity collisions and legacy combat hooks
 *
 * Pure TypeScript only — zero React, Three.js, or DOM imports.
 */
import { roundHalfUp } from './constants';
import type { Projectile, Team } from './types';

/** Every damaging enemy hit gains one damage per Ink stack. Zero-damage effects stay harmless. */
export function inkAmplified(damage: number, inkStacks: number): number {
  return damage > 0 && inkStacks > 0 ? damage + inkStacks : damage;
}

export interface PositionedTeamEntity {
  readonly x: number;
  readonly z: number;
  readonly team?: Team;
  readonly ownerTeam?: Team;
  readonly active?: boolean;
  readonly hp?: number;
  readonly id?: number;
}

export interface AbilityTaggedLike {
  readonly skillId: string;
  readonly tags?: readonly string[];
}

export type AbilityKey =
  | string
  | Readonly<Pick<Projectile, 'visualType' | 'isSword' | 'burnShared'>>
  | AbilityTaggedLike
  | null
  | undefined;

export type CombatHookType =
  | 'damage'
  | 'shrink'
  | 'spawn'
  | 'wall_hit'
  | 'winion_hit'
  | 'aegis_hit'
  | 'sword_wall_tick'
  | 'hellfire_wall_tick'
  | 'hellfire_skull_burn'
  | 'entity_collide'
  | 'warrior_collide'
  | 'block'
  | 'reflect'
  | 'halt'
  | 'cancel';

/** Returns the team owning `entity` (supports FighterState `.team` and summons/SkillEntity `.ownerTeam`). */
export function entityTeamOf(entity: PositionedTeamEntity): Team | null {
  if (entity.ownerTeam !== undefined) return entity.ownerTeam;
  if (entity.team !== undefined) return entity.team;
  return null;
}

/**
 * Shared deterministic closest-enemy lookup.
 * Filters out same-team, inactive (`active === false`), and dead (`hp <= 0`) entities, then
 * selects the closest enemy by squared Euclidean distance on (x, z), breaking ties deterministically
 * by ascending `id` (when present) and then array order.
 */
export function resolveClosestEnemy<T extends PositionedTeamEntity>(
  actor: PositionedTeamEntity,
  entities: readonly T[],
): T | null {
  const actorTeam = entityTeamOf(actor);
  let best: T | null = null;
  let bestDistSq = Infinity;

  for (let i = 0; i < entities.length; i++) {
    const candidate = entities[i];
    if (candidate.active === false) continue;
    if (candidate.hp !== undefined && candidate.hp <= 0) continue;
    const candidateTeam = entityTeamOf(candidate);
    if (actorTeam !== null && candidateTeam !== null && candidateTeam === actorTeam) continue;

    const dx = candidate.x - actor.x;
    const dz = candidate.z - actor.z;
    const distSq = dx * dx + dz * dz;

    if (distSq < bestDistSq - 1e-9) {
      bestDistSq = distSq;
      best = candidate;
    } else if (Math.abs(distSq - bestDistSq) <= 1e-9 && best !== null) {
      const candId = candidate.id ?? Infinity;
      const bestId = best.id ?? Infinity;
      if (candId < bestId) {
        best = candidate;
      }
    }
  }

  return best;
}

function normalizeAbilityString(raw: string): string {
  const key = raw.toLowerCase();
  if (key === 'demzo_hellfire' || key === 'hellfire') return 'hellfire';
  if (key === 'gk_sword' || key === 'sacred_sword') return 'gk_sword';
  return key;
}

/** Normalizes ability string identifiers, Projectile instances, or SkillEntity instances to canonical ability keys. */
export function getAbilityId(ability: AbilityKey): string {
  if (!ability) return '';
  if (typeof ability === 'string') {
    return normalizeAbilityString(ability);
  }
  if ('skillId' in ability) {
    return normalizeAbilityString(ability.skillId);
  }
  if (ability.visualType === 'demzo_hellfire' || ability.burnShared) return 'hellfire';
  if (ability.visualType === 'gk_sword' || ability.isSword) return 'gk_sword';
  return ability.visualType.toLowerCase();
}

const DAMAGE_REDUCTION_IMMUNE_ABILITIES: ReadonlySet<string> = new Set(['hellfire', 'gk_sword', 'gods_hand']);
/** (the Sacred Sword keeps its full damage through a guard, but guards and winds do shrink it) */
const SIZE_REDUCTION_IMMUNE_ABILITIES: ReadonlySet<string> = new Set(['gods_hand']);

/**
 * Where a mitigation comes from. Global immunities (above) cover every source; these per-source
 * sets cover one source only (e.g. Tentacle Slap ignores Winion damage / size reduction but can
 * still be shrunk by a Solar Wind).
 */
export type MitigationSource = 'winion' | 'wall' | 'wind' | 'guard';

const SOURCE_DAMAGE_REDUCTION_IMMUNE: Readonly<Record<MitigationSource, ReadonlySet<string>>> = {
  winion: new Set(['tentacle_slap']),
  wall: new Set(),
  wind: new Set(),
  guard: new Set(),
};
const SOURCE_SIZE_REDUCTION_IMMUNE: Readonly<Record<MitigationSource, ReadonlySet<string>>> = {
  winion: new Set(['tentacle_slap']),
  wall: new Set(),
  wind: new Set(),
  guard: new Set(),
};

/**
 * Abilities a `reflector` (Flick) can never send back. Entities tagged `unblockable` are always
 * immune; projectiles are keyed by ability id. Empty today: the hook future bypass skills use.
 */
const REFLECT_IMMUNE_ABILITIES: ReadonlySet<string> = new Set();

/**
 * Abilities exempt from damage reduction across blocks, walls, and mitigation hooks. With a
 * `source`, also checks the immunities that apply to that mitigation source only.
 */
export function isDamageReductionImmune(ability: AbilityKey, source?: MitigationSource): boolean {
  if (ability && typeof ability === 'object' && 'tags' in ability && ability.tags) {
    if (ability.tags.includes('unblockable')) return true;
  }
  const id = getAbilityId(ability);
  if (DAMAGE_REDUCTION_IMMUNE_ABILITIES.has(id)) return true;
  return source !== undefined && SOURCE_DAMAGE_REDUCTION_IMMUNE[source].has(id);
}

/**
 * Abilities exempt from size/scale reduction across blocks, walls, and mitigation hooks. With a
 * `source`, also checks the immunities that apply to that mitigation source only.
 */
export function isSizeReductionImmune(ability: AbilityKey, source?: MitigationSource): boolean {
  if (ability && typeof ability === 'object' && 'tags' in ability && ability.tags) {
    if (ability.tags.includes('unblockable')) return true;
  }
  const id = getAbilityId(ability);
  if (SIZE_REDUCTION_IMMUNE_ABILITIES.has(id)) return true;
  return source !== undefined && SOURCE_SIZE_REDUCTION_IMMUNE[source].has(id);
}

/** True when a `reflector` must let this attack through (tagged `unblockable`, or a reflect-immune ability). */
export function isReflectImmune(ability: AbilityKey): boolean {
  if (ability && typeof ability === 'object' && 'tags' in ability && ability.tags) {
    if (ability.tags.includes('unblockable')) return true;
  }
  return REFLECT_IMMUNE_ABILITIES.has(getAbilityId(ability));
}

/**
 * How many hits `proj` is worth against Skelly Belly's Bone Wall:
 *  - Burnt / Fused Orb shrapnel: 0 (crumbles harmlessly without hitting the wall)
 *  - Hellfire Firestorm: 1 per tick (ticks every HELLFIRE_TICK_SEC, crawling slowly while stuck)
 *  - Guard-piercing / heavy shots (Boar's raging mud boulder, GK Sacred Sword, Sun's Fused Orb): 2
 *    (punches straight through a 2-hit wall, reduced in size and—for non-immune shots—damage)
 *  - Every other projectile: 1 (absorbed on impact)
 */
export function boneWallHitPower(
  proj: Readonly<
    Pick<
      Projectile,
      'visualType' | 'isSword' | 'burnShared' | 'isUltimate' | 'winionTough' | 'counterOrbOrigin' | 'isBurntShrapnel'
    >
  >,
): number {
  if (proj.isBurntShrapnel) return 0;
  if (getAbilityId(proj) === 'hellfire') return 1;
  if (
    proj.isSword === true ||
    proj.winionTough === true ||
    proj.isUltimate === true ||
    proj.counterOrbOrigin === 'fused'
  ) {
    return 2;
  }
  return 1;
}

/**
 * Centralized damage-reduction hook for projectiles hitting blocks/walls/guards.
 * Enforces `isDamageReductionImmune` at the entry point.
 * Returns true if damage was reduced, false if immune.
 */
export function applyProjectileDamageReduction(proj: Projectile, multiplier: number): boolean {
  if (isDamageReductionImmune(proj)) return false;
  if (multiplier >= 1) return false;
  proj.damage = roundHalfUp(proj.damage * multiplier);
  return true;
}

/**
 * Centralized size-reduction hook for projectiles hitting blocks/walls/winds.
 * Enforces `isSizeReductionImmune` at the entry point.
 * Returns true if size was reduced, false if immune.
 */
export function applyProjectileSizeReduction(proj: Projectile, multiplier: number): boolean {
  if (isSizeReductionImmune(proj)) return false;
  if (multiplier >= 1) return false;
  proj.sizeMult = (proj.sizeMult ?? 1) * multiplier;
  proj.radius *= multiplier;
  if (proj.halfWidth !== undefined) proj.halfWidth *= multiplier;
  return true;
}

/**
 * Centralized damage-reduction helper for SkillEntity attacks hitting guards/walls.
 * Enforces `isDamageReductionImmune` on the SkillEntity.
 */
export function computeReducedEntityDamage(
  entity: AbilityTaggedLike,
  baseDamage: number,
  multiplier: number,
  source?: MitigationSource,
): number {
  if (multiplier >= 1 || isDamageReductionImmune(entity, source)) return baseDamage;
  return roundHalfUp(baseDamage * multiplier);
}

/**
 * Single-tick substep guard tracking `(entityAId, entityBId, hookType)` per `hitFrameId`
 * (simulation tick) so multi-substep or multi-phase ticks never double-trigger collisions,
 * callbacks, damage, shrink, or spawns.
 */
export class TickHitGuard {
  private processedTick = -1;
  private readonly keys = new Set<string>();

  public reset(): void {
    this.processedTick = -1;
    this.keys.clear();
  }

  public tryAcquire(
    hitFrameId: number,
    entityAId: number | string,
    entityBId: number | string,
    hookType: CombatHookType,
  ): boolean {
    if (hitFrameId !== this.processedTick) {
      this.processedTick = hitFrameId;
      this.keys.clear();
    }
    const key = `${entityAId}:${entityBId}:${hookType}`;
    if (this.keys.has(key)) return false;
    this.keys.add(key);
    return true;
  }
}
