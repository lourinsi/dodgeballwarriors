/**
 * Centralized deterministic combat hooks shared across simulation, warrior kits, and AI:
 *  - Shared closest-enemy lookup (`resolveClosestEnemy`)
 *  - Centralized damage-reduction and size-reduction immunity checks
 *  - Centralized projectile mitigation helpers enforcing those immunities
 *  - Single-tick `(projectileId, targetId, hookType)` guard preventing multi-substep double application
 *
 * Pure TypeScript only — zero React, Three.js, or DOM imports.
 */
import { roundHalfUp } from './constants';
import type { Projectile, Team } from './types';

export interface PositionedTeamEntity {
  readonly x: number;
  readonly z: number;
  readonly team?: Team;
  readonly ownerTeam?: Team;
  readonly active?: boolean;
  readonly hp?: number;
  readonly id?: number;
}

export type AbilityKey =
  | string
  | Readonly<Pick<Projectile, 'visualType' | 'isSword' | 'burnShared'>>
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
  | 'hellfire_skull_burn';

/** Returns the team owning `entity` (supports FighterState `.team` and summons/props `.ownerTeam`). */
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

/** Normalizes ability string identifiers or Projectile instances to canonical ability keys. */
export function getAbilityId(ability: AbilityKey): string {
  if (!ability) return '';
  if (typeof ability === 'string') {
    const key = ability.toLowerCase();
    if (key === 'demzo_hellfire' || key === 'hellfire') return 'hellfire';
    if (key === 'gk_sword' || key === 'sacred_sword') return 'gk_sword';
    return key;
  }
  if (ability.visualType === 'demzo_hellfire' || ability.burnShared) return 'hellfire';
  if (ability.visualType === 'gk_sword' || ability.isSword) return 'gk_sword';
  return ability.visualType.toLowerCase();
}

const DAMAGE_REDUCTION_IMMUNE_ABILITIES: ReadonlySet<string> = new Set(['hellfire', 'gk_sword']);
const SIZE_REDUCTION_IMMUNE_ABILITIES: ReadonlySet<string> = new Set(['gk_sword']);

/** Abilities exempt from damage reduction across blocks, walls, and mitigation hooks. */
export function isDamageReductionImmune(ability: AbilityKey): boolean {
  return DAMAGE_REDUCTION_IMMUNE_ABILITIES.has(getAbilityId(ability));
}

/** Abilities exempt from size/scale reduction across blocks, walls, and mitigation hooks. */
export function isSizeReductionImmune(ability: AbilityKey): boolean {
  return SIZE_REDUCTION_IMMUNE_ABILITIES.has(getAbilityId(ability));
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
 * Single-tick guard tracking `(projectileId, targetId, hookType)` per `hitFrameId` (simulation tick)
 * so multi-substep or multi-tick frames can never double-apply damage, shrink, or spawns.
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
    projectileId: number,
    targetId: number,
    hookType: CombatHookType,
  ): boolean {
    if (hitFrameId !== this.processedTick) {
      this.processedTick = hitFrameId;
      this.keys.clear();
    }
    const key = `${projectileId}:${targetId}:${hookType}`;
    if (this.keys.has(key)) return false;
    this.keys.add(key);
    return true;
  }
}
