import { MIN_MOVE_SPEED_MULT, SELF_CAST_SPEED_MULT, SLOW_SPEED_MULT } from './constants';
import { IRON_HIDE_BREAK_SLOW_MULT } from './warriors/constants/boar_skills';
import { SOS_CRAMP_SLOW_MULT } from './warriors/constants/fastboy_skills';
import { WITCH_RITUAL_SPEED_MULT } from './warriors/constants/witch_skills';
import type { FighterState } from './types';
import { isBoarRaging } from './warriors/boar';
import { getWarriorDefinition } from './warriors/registry';

/**
 * Share of speed kept while casting something that slows the caster: the SoS charge (85%
 * slow) or the Witch Ritual, casting or healing (60% slow). God's Hand no longer does.
 */
export function selfCastSpeedMult(fighter: Readonly<FighterState>): number {
  if (fighter.sosChanneling) return SELF_CAST_SPEED_MULT;
  if (fighter.witchChanneling) return WITCH_RITUAL_SPEED_MULT;
  return 1;
}

/**
 * Under a slow debuff right now: the slowed debuff, the SoS cramp or the Iron Hide stagger.
 * A raging Boar shrugs them all off: their timers pause (see the sim) and they come back
 * when the Rage is over.
 */
export function isSlowed(fighter: Readonly<FighterState>): boolean {
  if (isBoarRaging(fighter)) return false;
  return fighter.statuses.slowed > 0 || fighter.sosCrampTimer > 0 || fighter.hideBreakSlowTimer > 0;
}

/**
 * How fast a fighter can strafe right now (units/s). Every slow stacks multiplicatively on
 * moveSpeed (which already holds Speed of Sound, Iron Hide weight and Poop): digesting, the
 * slowed debuff, the SoS cramp, the Iron Hide stagger and a self-cast crawl. A raging Boar
 * ignores the debuffs (and Poop, in moveSpeed) until the Rage ends. The total is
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
    selfCastSpeedMult(fighter);
  const floor = getWarriorDefinition(fighter.warriorId).baseMoveSpeed * MIN_MOVE_SPEED_MULT;
  return Math.max(slowed, floor);
}
