import type { FighterState, WarriorDefinition } from './types';
import { getWarriorDefinition } from './warriors/registry';

/**
 * Whether a fighter's E (Ultimate) is in effect right now: airborne leap, or any channel /
 * cast / stance (Sunray, Speed of Sound, Witch's Ritual, God's Hand, Hellfire, Tentacle
 * Slap, Boar's Rage).
 */
export function isUltActive(fighter: Readonly<FighterState>, warrior: WarriorDefinition): boolean {
  const kind = warrior.ultimate.kind ?? 'leap';
  if (kind === 'leap') return fighter.jumpTimer > 0 || fighter.y > 0.05;
  return (
    fighter.sunrayTimer > 0 ||
    fighter.speedOfSoundTimer > 0 ||
    fighter.sosChanneling ||
    fighter.witchChanneling ||
    fighter.gkCastTimer > 0 ||
    fighter.demzoHellfireCastTimer > 0 ||
    fighter.tentacleWhipTimer > 0 ||
    fighter.boarRageTimer > 0 ||
    fighter.boarDashingMid ||
    fighter.boarDashingHome
  );
}

/** E is ready to use: alive, off cooldown and not already running */
export function isUltReady(fighter: Readonly<FighterState>): boolean {
  if (fighter.hp <= 0 || fighter.ultCooldown > 0.01 || fighter.demzoGulpingSunray) return false;
  const warrior = getWarriorDefinition(fighter.warriorId);
  return !isUltActive(fighter, warrior);
}

/**
 * Worth announcing as "ULT READY" (overhead badge, rig glow): ready, and it has a cooldown
 * to come back from. A free toggle (the Witch's Ritual) is always available, so it never flashes.
 */
export function showsUltReady(fighter: Readonly<FighterState>): boolean {
  return fighter.ultMaxCooldown > 0 && isUltReady(fighter);
}
