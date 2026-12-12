import {
  DEMZO_DIGEST_MOVE_MULT,
  IRON_HIDE_BREAK_SLOW_MULT,
  MIN_MOVE_SPEED_MULT,
  SELF_CAST_SPEED_MULT,
  SLOW_SPEED_MULT,
  SOS_CRAMP_SLOW_MULT,
  TENTACLE_SLAP_SLOW_MULT,
} from './constants';
import type { FighterState } from './types';
import { getWarriorDefinition } from './warriors/registry';

/** Casting something that makes the caster crawl (God's Knight, Hellfire, SoS charge, Witch Ritual) */
export function isSelfCastSlowed(fighter: Readonly<FighterState>): boolean {
  return (
    fighter.gkCastTimer > 0 || fighter.demzoHellfireCastTimer > 0 || fighter.sosChanneling || fighter.witchChanneling
  );
}

/**
 * How fast a fighter can strafe right now (units/s). Every slow stacks multiplicatively on
 * moveSpeed (which already holds Speed of Sound, Iron Hide weight and Poop): digesting, the
 * slowed debuff, the Tentacle snare, the SoS cramp, the Iron Hide stagger and a self-cast
 * crawl. The total is hard-capped: never below MIN_MOVE_SPEED_MULT of base speed.
 */
export function currentMoveSpeed(fighter: Readonly<FighterState>): number {
  const slowed =
    fighter.moveSpeed *
    (fighter.demzoDigestTimer > 0 ? DEMZO_DIGEST_MOVE_MULT : 1) *
    (fighter.statuses.slowed > 0 ? SLOW_SPEED_MULT : 1) *
    (fighter.tentacleSnareTimer > 0 ? TENTACLE_SLAP_SLOW_MULT : 1) *
    (fighter.sosCrampTimer > 0 ? SOS_CRAMP_SLOW_MULT : 1) *
    (fighter.hideBreakSlowTimer > 0 ? IRON_HIDE_BREAK_SLOW_MULT : 1) *
    (isSelfCastSlowed(fighter) ? SELF_CAST_SPEED_MULT : 1);
  const floor = getWarriorDefinition(fighter.warriorId).baseMoveSpeed * MIN_MOVE_SPEED_MULT;
  return Math.max(slowed, floor);
}
