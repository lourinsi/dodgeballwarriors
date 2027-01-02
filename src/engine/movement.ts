import { MIN_MOVE_SPEED_MULT, SLOW_SPEED_MULT } from './constants';
import type { FighterHookSummary } from './skillEntity';
import { BOAR_MUD_PUDDLE_SLOW_MULT, IRON_HIDE_BREAK_SLOW_MULT } from './warriors/constants/boar_skills';
import { CAT_YARN_PATCH_SLOW_MULT } from './warriors/constants/cat_skills';
import { SOS_CHANNEL_SPEED_MULT, SOS_CRAMP_SLOW_MULT } from './warriors/constants/fastboy_skills';
import { REQUIEM_SPEED_MULT } from './warriors/constants/skelly_belly_skills';
import type { FighterState } from './types';
import { isBoarRageDashing } from './warriors/boar';
import { isCatLeaping } from './warriors/cat';
import { getWarriorDefinition } from './warriors/registry';

/**
 * Share of speed kept while casting something that slows the caster: Fastboy's SoS charge
 * (SOS_CHANNEL_SPEED_MULT: 60% slow) or Skelly Belly's Requiem (REQUIEM_SPEED_MULT: 50% slow).
 */
export function selfCastSpeedMult(fighter: Readonly<FighterState>): number {
  if (fighter.sosChanneling) return SOS_CHANNEL_SPEED_MULT;
  if (fighter.skellyRequiem) return REQUIEM_SPEED_MULT;
  return 1;
}

/** No slow has any hold on them right now: a Boar on his Rage dashes, a Cat in mid-leap */
export function ignoresSlows(fighter: Readonly<FighterState>): boolean {
  return isBoarRageDashing(fighter) || isCatLeaping(fighter);
}

/**
 * Under a slow debuff right now: the slowed debuff, the SoS cramp, the Iron Hide stagger,
 * Cat's Tangled Yarn, Boar's Mud Puddle, or a `sourceEntityId`-scoped `speedMultiplier < 1`. A Boar on his Rage dashes and a Cat in
 * mid-leap shrug them all off (ignoresSlows).
 */
export function isSlowed(
  fighter: Readonly<FighterState>,
  hooks?: Readonly<FighterHookSummary>,
): boolean {
  if (ignoresSlows(fighter)) return false;
  return (
    fighter.statuses.slowed > 0 ||
    fighter.sosCrampTimer > 0 ||
    fighter.hideBreakSlowTimer > 0 ||
    fighter.yarnTangled ||
    fighter.inMudPuddle ||
    (hooks !== undefined && hooks.speedMultiplier < 1 - 1e-6)
  );
}

/**
 * How fast a fighter can strafe right now (units/s). Every slow stacks multiplicatively on
 * moveSpeed (which already holds Speed of Sound, Iron Hide weight, a raging or swollen Boar's bulk and Poop), including any
 * `sourceEntityId`-scoped `speedMultiplier` modifiers; `moveLock` roots the fighter completely.
 * A Boar on his Rage dashes and a Cat in mid-leap ignore the debuffs (and Poop and Ink, in moveSpeed). The total is
 * hard-capped: never below MIN_MOVE_SPEED_MULT of base speed.
 */
export function currentMoveSpeed(
  fighter: Readonly<FighterState>,
  hooks?: Readonly<FighterHookSummary>,
  // Planning a cast or release changes this factor before the minimum speed is applied.
  castMultiplier = selfCastSpeedMult(fighter),
): number {
  if (fighter.demzoGulpingSunray || fighter.statuses.stunned > 0 || hooks?.moveLock) return 0;
  const debuffed = !ignoresSlows(fighter);
  const hookMult = hooks ? (debuffed || hooks.speedMultiplier >= 1 ? hooks.speedMultiplier : 1) : 1;
  const slowed =
    fighter.moveSpeed *
    hookMult *
    (debuffed && fighter.statuses.slowed > 0 ? SLOW_SPEED_MULT : 1) *
    (debuffed && fighter.sosCrampTimer > 0 ? SOS_CRAMP_SLOW_MULT : 1) *
    (debuffed && fighter.hideBreakSlowTimer > 0 ? IRON_HIDE_BREAK_SLOW_MULT : 1) *
    (debuffed && fighter.yarnTangled ? CAT_YARN_PATCH_SLOW_MULT : 1) *
    (debuffed && fighter.inMudPuddle ? BOAR_MUD_PUDDLE_SLOW_MULT : 1) *
    castMultiplier;
  const floor = getWarriorDefinition(fighter.warriorId).baseMoveSpeed * MIN_MOVE_SPEED_MULT;
  return Math.max(slowed, floor);
}
