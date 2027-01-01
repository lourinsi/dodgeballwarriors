import {
  INK_BASE_DAMAGE,
  INK_BURST_COUNT,
  INK_BURST_DELAY_SEC,
  INK_GLOB_HALF_WIDTH,
  INK_MAX_SLOW,
  INK_MAX_STACKS,
  INK_SLOW_PER_STACK,
  INK_SPIT_COOLDOWN_SEC,
  FLICK_ACTIVE_SEC,
  TENTACLE_BLOCK_KNOCKBACK,
  FLICK_SIZE_MULT,
  FLICK_SKELETON_REACH,
  TENTACLE_DEFLECT_COOLDOWN_SEC,
  TENTACLE_DEFLECT_SPEED_MULT,
  TENTACLE_SLAP_COOLDOWN_SEC,
  TENTACLE_SLAP_DAMAGE,
  TENTACLE_SWEEP_DAMAGE,
  TENTACLE_SWEEP_LENGTH,
  TENTACLE_BLOCKED_STUN_ENABLED,
  TENTACLE_BLOCKED_STUN_SEC,
} from './constants/hentopius_skills';
import { FIGHTER_MOVE_SPEED, STANDARD_ATTACK_RADIUS } from '../constants';
import {
  HELLFIRE_LINGER_BURN_SEC,
  HELLFIRE_LINGER_TICK_DAMAGE,
  HELLFIRE_LINGER_TICK_SEC,
} from './constants/demzo_skills';
import type { ArmedSkillHooks, FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

/**
 * Q: Ink - a burst of INK_BURST_COUNT wide U-shaped ink splashes, INK_BURST_DELAY_SEC apart (the
 * follow-ups run in the sim). Each deals INK_BASE_DAMAGE + the target's Ink stacks, then adds a stack
 * (permanent, max INK_MAX_STACKS). Ink stacks amplify EVERY hit on whoever carries them (+1 per stack,
 * the sim's dealDamage).
 */
function castInk(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnInkGlob(fighter);
  fighter.inkBurstRemaining = INK_BURST_COUNT - 1;
  fighter.inkBurstTimer = INK_BURST_DELAY_SEC;
}

/**
 * W: Flick - arm it, like the Divine Aegis / Solar Wind. It waits (holding W's cooldown) until the
 * first reflectable attack is about to reach the C in front of him, then casts a 0.25s C-curve
 * tentacle sweep that sends every attack entering it back to sender, sends skeletons to heaven (no
 * Skull Marker), knocks a Sunray off and stops a Tentacle Slap. The cooldown starts when the C is
 * cast (the `flick` SkillEntity sets it), so this always returns false. Classic arms it on a fresh
 * W press (secondary.instant); Standard arms it whenever it is ready.
 */
function flick(fighter: FighterState, sim: GameSimulation): boolean {
  if (sim.skillEntities.findActiveByOwnerAndSkill(fighter.id, 'flick')) return false;
  if (sim.skillEntities.findActiveByOwnerAndSkill(fighter.id, 'flick_armed')) return false;
  sim.spawnFlickArmed(fighter);
  return false;
}

/** Flick's arm toggle hooks: the armed stance has no hitbox and no cooldown to refund */
const FLICK_ARMED: ArmedSkillHooks = {
  isArmed: (fighter, sim) => sim.skillEntities.findActiveByOwnerAndSkill(fighter.id, 'flick_armed') !== undefined,
  disarm: (fighter, sim, reason) => {
    const armed = sim.skillEntities.findActiveByOwnerAndSkill(fighter.id, 'flick_armed');
    if (armed) sim.skillEntities.cancelEntity(armed.id, reason, sim);
  },
};

/**
 * E: Tentacle Slap - spawns an `offsetFromOwner` SkillEntity that extends straight down his lane
 * (`extending` -> `sweeping`, transitioning to `retracting` on cancel/completion).
 */
function tentacleSlap(fighter: FighterState, sim: GameSimulation): boolean {
  if (sim.skillEntities.findActiveByOwnerAndSkill(fighter.id, 'tentacle_slap')) return false;
  sim.spawnTentacleSlap(fighter);
  return true;
}

/** "1", "0.2", "1.5": seconds / numbers for the kit text, without trailing zeros */
const n = (v: number): string => String(Math.round(v * 100) / 100);

/**
 * Hentopius - the smug ink-stacking octopus. (Numbers come from hentopius_skills.ts.)
 *  Q Ink: 3-splash burst (each 1.7 wide); each deals 5 + the target's Ink stacks, then adds one
 *    (permanent, max 10: up to 15 dmg a glob). Ink amplifies every enemy hit on the inked
 *    fighter by +1 per stack (in a 2v2 his teammate's too; himself included if he gets inked),
 *    and slows them 18% per stack (max 50%), for good.
 *  W Flick (4.5s from cast): a 0.25s C-curve sweep that flicks back everything entering it.
 *  E Tentacle Slap (cooldown after it): thrust down his lane, which follows him until it lands (12 dmg),
 *    then a fixed-length sweep toward where the enemy is when it lands (5 dmg).
 */
export const HENTOPIUS_WARRIOR: WarriorDefinition = {
  id: 'hentopius',
  name: 'Hentopius',
  maxHp: 100,
  baseMoveSpeed: FIGHTER_MOVE_SPEED,
  attackInterval: INK_SPIT_COOLDOWN_SEC,
  projectileVisual: 'hentopius_ink',
  taunts: ['¬‿¬', 'Ink-credible!', 'Too many arms!', 'Slap-tastic!'],
  innate: {
    name: 'Permanent Ink',
    description: `Ink stacks never wear off and are never used up (max ${INK_MAX_STACKS}). Every stack makes EVERY hit on the inked fighter deal +1: Ink globs, Tentacle Slap, flicked balls, everything. A Bone Wall takes Ink the same way, until it falls. Each stack also slows them ${Math.round(INK_SLOW_PER_STACK * 100)}% (up to ${Math.round(INK_MAX_SLOW * 100)}%), for good; Boar's Rage lifts the slow (not the damage) of the stacks he has until it ends. It works both ways: if his own ink is turned back on him, he takes the bonus too. In 2v2 his teammate's hits get it too, summons and hazards included. HP a fighter pays for its own skills is never amplified.`,
  },
  primary: {
    name: 'Ink',
    attackType: 'projectile',
    shortLabel: 'Ink',
    description: `Spits ${INK_BURST_COUNT} rapid ink splashes, each a wide U ${n(2 * INK_GLOB_HALF_WIDTH)} units across (a ball is ${n(2 * STANDARD_ATTACK_RADIUS)}). Each deals ${n(INK_BASE_DAMAGE)} (+1 per Ink stack the target already has, like every hit) and adds a stack (permanent, max ${INK_MAX_STACKS}: up to ${n(INK_BASE_DAMAGE + INK_MAX_STACKS)} dmg a glob). ${n(INK_SPIT_COOLDOWN_SEC)}s cooldown.`,
  },
  onPrimary: castInk,
  secondary: {
    name: 'Flick',
    attackType: 'defense',
    shortLabel: 'FLICK',
    icon: '🌀',
    description: `Arm it: it waits until an enemy attack is about to reach you, then casts a ${n(FLICK_ACTIVE_SEC)}s C-shaped tentacle sweep in front of you. Every enemy attack that enters the C while it sweeps is flicked back ${n(TENTACLE_DEFLECT_SPEED_MULT)}x faster${(FLICK_SIZE_MULT as number) > 1 ? ` and ${n(FLICK_SIZE_MULT)}x larger` : ''}: straight back to sender, angled at the enemy who threw it (no homing, no wall bounces). Enemy Skelly Belly skeletons it touches (and the nearest within ${n(FLICK_SKELETON_REACH)} units on cast) go straight to heaven, without leaving a Skull Marker. Touching Hellfire still sets you burning, like any block (${n(HELLFIRE_LINGER_TICK_DAMAGE)} dmg every ${n(HELLFIRE_LINGER_TICK_SEC)}s for ${n(HELLFIRE_LINGER_BURN_SEC)}s); a Sunray is knocked off; a Tentacle Slap stops on the C. ${n(TENTACLE_DEFLECT_COOLDOWN_SEC)}s cooldown from the cast (none while it waits armed).`,
    maxCooldown: TENTACLE_DEFLECT_COOLDOWN_SEC,
    instant: true,
    armed: FLICK_ARMED,
    onUse: flick,
  },
  ultimate: {
    name: 'Tentacle Slap',
    attackType: 'strike',
    shortLabel: 'SLAP',
    icon: '🐙',
    description: `A giant tentacle thrusts straight down your lane to the far end (it moves with you while it winds out, and locks where it lands): ${n(TENTACLE_SLAP_DAMAGE)} dmg. There it sweeps ${n(TENTACLE_SWEEP_LENGTH)} units sideways toward where the enemy stands at that moment (it picks the side once, it does not home): ${n(TENTACLE_SWEEP_DAMAGE)} dmg, a second hit on top of the thrust if it caught them too. Mr. Eyeballs never weaken or shrink it, but the second one in the lane blocks the thrust. Whatever blocks it (that Mr. Eyeball, a Divine Aegis, a Flick or a Bone Wall) stops it where it touches and knocks it back ${n(TENTACLE_BLOCK_KNOCKBACK)} units, and it sweeps from there at full damage, short of whoever stood behind the block. God's Hand cancels it outright. Against a Bone Wall, the thrust deals 1 hit and the sweep deals another 1 hit (breaking a 2-hit Bone Wall in one cast while still halting short of Skelly Belly)${TENTACLE_BLOCKED_STUN_ENABLED ? ` (stunning Hentopius for ${n(TENTACLE_BLOCKED_STUN_SEC)}s if it survives)` : ''}. Mr. Eyeballs cannot block the sweep. ${n(TENTACLE_SLAP_COOLDOWN_SEC)}s cooldown once the tentacle returns.`,
    maxCooldown: TENTACLE_SLAP_COOLDOWN_SEC,
    cooldownOnEnd: true,
    kind: 'skill',
  },
  onAutoAttackCycle: castInk,
  onUseUltimate: tentacleSlap,
};
