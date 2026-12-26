import type { FighterHookSummary, SkillEntitySnapshot } from './skillEntity';
import type { FighterState, GameState, WarriorDefinition } from './types';
import { getWarriorDefinition, getWarriorLoadout } from './warriors/registry';

/**
 * Whether a fighter's E (Ultimate) is in effect right now: inspects `loadout.E` and active
 * `SkillEntity` instances / `castLock` hooks first, falling back cleanly for unmigrated E skills.
 */
export function isUltActive(
  fighter: Readonly<FighterState>,
  warrior: WarriorDefinition,
  skillEntities?: readonly SkillEntitySnapshot[],
  hooks?: Readonly<FighterHookSummary>,
): boolean {
  const loadout = warrior.loadout ?? getWarriorLoadout(warrior.id);
  const kind = warrior.ultimate.kind ?? 'leap';
  if (kind === 'leap') return fighter.jumpTimer > 0 || fighter.y > 0.05;

  if (loadout.E.usesSkillEntity && skillEntities) {
    const hasActiveUltEntity = skillEntities.some(
      (e) =>
        e.ownerId === (fighter.id ?? fighter.team) &&
        e.skillId === loadout.E.skillId &&
        e.state !== 'expired' &&
        (e.state !== 'fading' || e.data.cooldownStarted === false),
    );
    const hasCastLock = hooks ? hooks.castLock : fighter.gkCastTimer > 0;
    if (hasActiveUltEntity || hasCastLock) return true;
    return false;
  }

  return (
    fighter.sunrayTimer > 0 ||
    fighter.speedOfSoundTimer > 0 ||
    fighter.sosChanneling ||
    fighter.witchRitualActive ||
    fighter.skellyRequiem ||
    (hooks ? hooks.castLock : fighter.gkCastTimer > 0) ||
    fighter.demzoHellfireCastTimer > 0 ||
    fighter.tentacleWhipTimer > 0 ||
    fighter.boarRageTimer > 0 ||
    fighter.boarDashingMid ||
    fighter.boarDashingHome
  );
}

/** E is ready to use: alive, off cooldown and not already running */
export function isUltReady(
  fighter: Readonly<FighterState>,
  state?: Pick<Readonly<GameState>, 'skillEntities' | 'fighterHooks'>,
): boolean {
  if (fighter.hp <= 0 || fighter.ultCooldown > 0.01 || fighter.demzoGulpingSunray) return false;
  const warrior = getWarriorDefinition(fighter.warriorId);
  return !isUltActive(
    fighter,
    warrior,
    state?.skillEntities,
    state?.fighterHooks[fighter.id ?? fighter.team],
  );
}

/**
 * Worth announcing as "ULT READY" (overhead badge, rig glow): ready, and it has a cooldown
 * to come back from.
 */
export function showsUltReady(
  fighter: Readonly<FighterState>,
  state?: Pick<Readonly<GameState>, 'skillEntities' | 'fighterHooks'>,
): boolean {
  return fighter.ultMaxCooldown > 0 && isUltReady(fighter, state);
}
