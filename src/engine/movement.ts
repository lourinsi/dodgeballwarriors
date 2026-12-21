import { MIN_MOVE_SPEED_MULT, SLOW_SPEED_MULT } from './constants';
import { IRON_HIDE_BREAK_SLOW_MULT } from './warriors/constants/boar_skills';
import { CAT_YARN_PATCH_SLOW_MULT } from './warriors/constants/cat_skills';
import { SOS_CHANNEL_SPEED_MULT, SOS_CRAMP_SLOW_MULT } from './warriors/constants/fastboy_skills';
import { REQUIEM_SPEED_MULT } from './warriors/constants/skelly_belly_skills';
import type { FighterState } from './types';
import { isBoarRaging } from './warriors/boar';
import { getWarriorDefinition } from './warriors/registry';

/**
 * Share of speed kept while casting something that slows the caster: Fastboy's SoS charge
 * (65% slow) or Skelly Belly's Requiem (60% slow).
 */
export function selfCastSpeedMult(fighter: Readonly<FighterState>): number {
  if (fighter.sosChanneling) return SOS_CHANNEL_SPEED_MULT;
  if (fighter.skellyRequiem) return REQUIEM_SPEED_MULT;
  return 1;
}

/**
 * Under a slow debuff right now: the slowed debuff, the SoS cramp, the Iron Hide stagger, or
 * Cat's Tangled Yarn. A raging Boar shrugs them all off.
 */
export function isSlowed(fighter: Readonly<FighterState>): boolean {
  if (isBoarRaging(fighter)) return false;
  return (
    fighter.statuses.slowed > 0 ||
    fighter.sosCrampTimer > 0 ||
    fighter.hideBreakSlowTimer > 0 ||
    fighter.yarnTangled
  );
}

/**
 * How fast a fighter can strafe right now (units/s). Every slow stacks multiplicatively on
 * moveSpeed (which already holds Speed of Sound, Iron Hide weight and Poop): digesting, the
 * slowed debuff, the SoS cramp, the Iron Hide stagger, an enemy Cat's Tangled Yarn Patch
 * underfoot and a self-cast crawl.
 * A raging Boar ignores the debuffs (and Poop, in moveSpeed) until the Rage ends. The total is
 * hard-capped: never below MIN_MOVE_SPEED_MULT of base speed.
 */
export function currentMoveSpeed(fighter: Readonly<FighterState>): number {
  if (fighter.demzoGulpingSunray) return 0;
  const debuffed = !isBoarRaging(fighter);
  const slowed =
    fighter.moveSpeed *
    (debuffed && fighter.statuses.slowed > 0 ? SLOW_SPEED_MULT : 1) *
    (debuffed && fighter.sosCrampTimer > 0 ? SOS_CRAMP_SLOW_MULT : 1) *
    (debuffed && fighter.hideBreakSlowTimer > 0 ? IRON_HIDE_BREAK_SLOW_MULT : 1) *
    (debuffed && fighter.yarnTangled ? CAT_YARN_PATCH_SLOW_MULT : 1) *
    selfCastSpeedMult(fighter);
  const floor = getWarriorDefinition(fighter.warriorId).baseMoveSpeed * MIN_MOVE_SPEED_MULT;
  return Math.max(slowed, floor);
}
