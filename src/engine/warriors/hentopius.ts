import {
  INK_BASE_DAMAGE,
  INK_BURST_COUNT,
  INK_BURST_DELAY_SEC,
  INK_GLOB_HALF_WIDTH,
  INK_MAX_SLOW,
  INK_MAX_STACKS,
  INK_SLOW_PER_STACK,
  INK_SPIT_COOLDOWN_SEC,
  FLICK_SIZE_MULT,
  FLICK_SKELETON_REACH,
  TENTACLE_DEFLECT_COOLDOWN_SEC,
  TENTACLE_DEFLECT_SPEED_MULT,
  TENTACLE_SLAP_COOLDOWN_SEC,
  TENTACLE_SLAP_DAMAGE,
  TENTACLE_SWEEP_DAMAGE,
  TENTACLE_WHIP_SEC,
  TENTACLE_SWEEP_LENGTH,
  TENTACLE_BLOCKED_STUN_ENABLED,
  TENTACLE_BLOCKED_STUN_SEC,
} from './constants/hentopius_skills';
import { FIGHTER_MOVE_SPEED, STANDARD_ATTACK_RADIUS } from '../constants';
import {
  HELLFIRE_FLICKED_BURN_SEC,
  HELLFIRE_FLICKED_TICK_DAMAGE,
  HELLFIRE_FLICKED_TICK_SEC,
} from './constants/demzo_skills';
import type { FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

/**
 * Q: Ink - a burst of 3 wide U-shaped ink splashes, 0.2s apart (the follow-ups run in the sim). Each
 * deals 1 + the target's Ink stacks, then adds a stack (permanent, max 10). Ink stacks
 * amplify EVERY hit on whoever carries them (+1 per stack, the sim's dealDamage).
 */
function castInk(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnInkGlob(fighter);
  fighter.inkBurstRemaining = INK_BURST_COUNT - 1;
  fighter.inkBurstTimer = INK_BURST_DELAY_SEC;
}

/**
 * W: Flick - a toggle. Arming it sends the nearest enemy skeleton within immediate reach to
 * heaven, then waits for the first other enemy attack that touches him: a projectile is batted
 * at the opponent, a Sunray is knocked just off him, or a Tentacle Slap is parried. Flicked
 * skeletons leave no Skull Marker. Each use spends Flick on a hit and starts its 5s cooldown
 * (set by the sim), so this always returns false. In Classic a fresh W press while armed
 * switches it off again (no cooldown); Standard mode arms it whenever ready.
 */
function flick(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.tentacleFlickArmed) {
    // (Classic calls this once per fresh W press: secondary.toggle)
    if (sim.isClassicMode()) fighter.tentacleFlickArmed = false;
    return false;
  }
  fighter.tentacleFlickArmed = true;
  sim.emitEvent({ type: 'tentacle_guard', team: fighter.team, x: fighter.x, z: fighter.z });
  sim.flickClosestSkeletonInReach(fighter);
  return false;
}

/**
 * E: Tentacle Slap - a giant tentacle thrusts straight down his lane to the far end: 10 dmg
 * on contact (no slow, no interrupt). While it winds out the lane slides
 * along with Hentopius (the sim moves it); it locks where the thrust lands. From there it
 * sweeps a fixed length toward wherever the enemy is at that moment (no homing): 5 dmg to a
 * target it sweeps across, even one the thrust already hit (two separate attacks). Then it
 * slithers home (resolved by the sim).
 */
function tentacleSlap(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.tentacleWhipTimer > 0) return false;
  fighter.tentacleWhipTimer = TENTACLE_WHIP_SEC;
  fighter.tentacleWhipDuration = TENTACLE_WHIP_SEC;
  fighter.tentacleWhipResolved = false;
  fighter.tentacleWhipHit = false;
  fighter.tentacleSweepHit = false;
  fighter.tentacleWinionsKilled = 0;
  fighter.tentacleWallPassedId = 0;
  fighter.tentacleWhipBlockedAt = -1;
  fighter.tentacleLaneX = fighter.x;
  fighter.tentacleWindSkew = 0;
  fighter.tentacleWindSide = 0;
  fighter.tentacleSizeMult = 1;
  fighter.tentacleWindShrinkTimer = 0;
  // The far end is fixed now: a Boar who starts charging afterwards does not shorten it
  fighter.tentacleTargetZ = sim.skillTargetZ(sim.getOpponent(fighter));
  // Picked when the tip reaches the far end (toward the enemy then)
  fighter.tentacleSweepDir = 0;
  fighter.tentacleTipX = fighter.x;
  fighter.throwAnimTimer = TENTACLE_WHIP_SEC;
  sim.emitEvent({ type: 'tentacle_whip', team: fighter.team, x: fighter.x, z: fighter.z });
  return true;
}

/** "1", "0.2", "1.5": seconds / numbers for the kit text, without trailing zeros */
const n = (v: number): string => String(Math.round(v * 100) / 100);

/**
 * Hentopius - the smug ink-stacking octopus. (Numbers come from constants.ts.)
 *  Q Ink (3s): 3-splash burst (each 1.8 wide); each deals 1 + the target's Ink stacks, then adds one
 *    (permanent, max 10: up to 11 dmg a glob). Ink amplifies every hit on the inked
 *    fighter by +1 per stack, whatever the source (himself included if he gets inked),
 *    and slows them 10% per stack (max 50%), for good.
 *  W Flick (5s after a flick): sends the nearest enemy skeleton within reach straight to heaven.
 *  E Tentacle Slap (4.85s after): thrust down his lane, which follows him until it lands (10 dmg),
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
    description: `Ink stacks never wear off and are never used up (max ${INK_MAX_STACKS}). Every stack makes EVERY hit on the inked fighter deal +1: Ink globs, Tentacle Slap, flicked balls, everything. Each stack also slows them ${Math.round(INK_SLOW_PER_STACK * 100)}% (up to ${Math.round(INK_MAX_SLOW * 100)}%), for good; a raging Boar shrugs it off while raging. It works both ways: if his own ink is turned back on him, he takes the bonus too.`,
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
    description: `Toggle: arm a spinning tentacle that sends the nearest enemy Skelly Belly skeleton within ${n(FLICK_SKELETON_REACH)} units straight to heaven, without leaving a Skull Marker. It then flicks the first other enemy attack to touch you: a projectile (even Hellfire) is batted at where the opponent stands, ${n(TENTACLE_DEFLECT_SPEED_MULT)}x faster and ${n(FLICK_SIZE_MULT)}x larger. Flicking Hellfire burns you for ${n(HELLFIRE_FLICKED_TICK_DAMAGE)} dmg every ${n(HELLFIRE_FLICKED_TICK_SEC)}s for ${n(HELLFIRE_FLICKED_BURN_SEC)}s; a Sunray is knocked just off you; a Tentacle Slap is parried. Press W again to disarm. ${n(TENTACLE_DEFLECT_COOLDOWN_SEC)}s cooldown after a flick.`,
    maxCooldown: TENTACLE_DEFLECT_COOLDOWN_SEC,
    toggle: true,
    onUse: flick,
  },
  ultimate: {
    name: 'Tentacle Slap',
    attackType: 'strike',
    shortLabel: 'SLAP',
    icon: '🐙',
    description: `A giant tentacle thrusts straight down your lane to the far end (it moves with you while it winds out, and locks where it lands): ${n(TENTACLE_SLAP_DAMAGE)} dmg. There it sweeps ${n(TENTACLE_SWEEP_LENGTH)} units sideways toward where the enemy stands at that moment (it picks the side once, it does not home): ${n(TENTACLE_SWEEP_DAMAGE)} dmg, a second hit on top of the thrust if it caught them too. Mr. Eyeballs weaken the thrust and the second one stops it (no sweep). A Bone Wall stops the thrust and takes ${n(TENTACLE_SLAP_DAMAGE)} damage${TENTACLE_BLOCKED_STUN_ENABLED ? ` (stunning Hentopius for ${n(TENTACLE_BLOCKED_STUN_SEC)}s if it survives)` : ''}. Mr. Eyeballs cannot block the sweep. ${n(TENTACLE_SLAP_COOLDOWN_SEC)}s cooldown once the tentacle returns.`,
    maxCooldown: TENTACLE_SLAP_COOLDOWN_SEC,
    cooldownOnEnd: true,
    kind: 'skill',
  },
  onAutoAttackCycle: castInk,
  onUseUltimate: tentacleSlap,
};
