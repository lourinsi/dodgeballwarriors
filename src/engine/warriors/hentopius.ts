import {
  INK_BASE_DAMAGE,
  INK_BURST_COUNT,
  INK_BURST_DELAY_SEC,
  INK_MAX_STACKS,
  INK_SPIT_COOLDOWN_SEC,
  FLICK_SIZE_MULT,
  TENTACLE_DEFLECT_COOLDOWN_SEC,
  TENTACLE_DEFLECT_SPEED_MULT,
  TENTACLE_SLAP_COOLDOWN_SEC,
  TENTACLE_SLAP_DAMAGE,
  TENTACLE_SLAP_SLOW_MULT,
  TENTACLE_SLAP_SLOW_SEC,
  TENTACLE_SWEEP_DAMAGE,
  TENTACLE_WHIP_SEC,
  TENTACLE_SWEEP_LENGTH,
} from '../constants';
import type { FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

/**
 * Q: Ink - a burst of 3 ink globs, 0.2s apart (the follow-ups run in the sim). Each glob
 * deals 1 + the target's Ink stacks, then adds a stack (permanent, max 10). Ink stacks
 * amplify EVERY hit on whoever carries them (+1 per stack, the sim's dealDamage).
 */
function castInk(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnInkGlob(fighter);
  fighter.inkBurstRemaining = INK_BURST_COUNT - 1;
  fighter.inkBurstTimer = INK_BURST_DELAY_SEC;
}

/**
 * W: Flick - a toggle. Armed, the first enemy attack that touches him is flicked away (the
 * sim does it): a projectile (Hellfire included) is batted straight at where the opponent
 * stands, 1.25x faster and 1.5x larger; a Sunray is shoved to the far edge; a Tentacle
 * Slap is parried. That spends it and starts the 5s cooldown (set by the sim), so this
 * always returns false. In Classic a fresh W press while armed switches it off again
 * (no cooldown); Standard mode arms it whenever it is ready and never switches it off.
 */
function flick(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.tentacleFlickArmed) {
    // (Classic calls this once per fresh W press: secondary.toggle)
    if (sim.isClassicMode()) fighter.tentacleFlickArmed = false;
    return false;
  }
  fighter.tentacleFlickArmed = true;
  sim.emitEvent({ type: 'tentacle_guard', team: fighter.team, x: fighter.x, z: fighter.z });
  return false;
}

/**
 * E: Tentacle Slap - a giant tentacle thrusts straight down his lane to the far end: 10 dmg
 * + 85% slow for 2s + interrupts channels on contact. While it winds out the lane slides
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
  fighter.tentacleWhipBlockedAt = -1;
  fighter.tentacleLaneX = fighter.x;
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
/** The thrust's slow as a percentage (0.15 speed = 85% slow) */
const SNARE_PCT = Math.round((1 - TENTACLE_SLAP_SLOW_MULT) * 100);

/**
 * Hentopius - the smug ink-stacking octopus. (Numbers come from constants.ts.)
 *  Q Ink (3s): 3-glob burst; each glob deals 1 + the target's Ink stacks, then adds one
 *    (permanent, max 10: up to 11 dmg a glob). Ink amplifies every hit on the inked
 *    fighter by +1 per stack, whatever the source (himself included if he gets inked).
 *  W Flick (5s after a flick): toggle; flicks the first enemy attack that touches him,
 *    batting a projectile straight at the opponent 1.25x faster and 1.5x larger.
 *  E Tentacle Slap (7s): thrust down his lane, which follows him until it lands (10 dmg,
 *    85% slow 2s, interrupts channels),
 *    then a fixed-length sweep toward where the enemy is when it lands (5 dmg).
 */
export const HENTOPIUS_WARRIOR: WarriorDefinition = {
  id: 'hentopius',
  name: 'Hentopius',
  maxHp: 100,
  baseMoveSpeed: 8.0,
  attackInterval: INK_SPIT_COOLDOWN_SEC,
  projectileVisual: 'hentopius_ink',
  taunts: ['¬‿¬', 'Ink-credible!', 'Too many arms!', 'Slap-tastic!'],
  innate: {
    name: 'Permanent Ink',
    description: `Ink stacks never wear off and are never used up (max ${INK_MAX_STACKS}). Every stack makes EVERY hit on the inked fighter deal +1: Ink globs, Tentacle Slap, flicked balls, everything. It works both ways: if his own ink is turned back on him, he takes the bonus too.`,
  },
  primary: {
    name: 'Ink',
    shortLabel: 'Ink',
    description: `Spits ${INK_BURST_COUNT} rapid ink globs. Each deals ${n(INK_BASE_DAMAGE)} (+1 per Ink stack the target already has, like every hit) and adds a stack (permanent, max ${INK_MAX_STACKS}: up to ${n(INK_BASE_DAMAGE + INK_MAX_STACKS)} dmg a glob). ${n(INK_SPIT_COOLDOWN_SEC)}s cooldown.`,
  },
  onPrimary: castInk,
  secondary: {
    name: 'Flick',
    shortLabel: 'FLICK',
    icon: '🌀',
    description: `Toggle: arm a spinning tentacle that flicks the first enemy attack to touch you. A projectile (even Hellfire) is batted straight at where the opponent stands, ${n(TENTACLE_DEFLECT_SPEED_MULT)}x faster and ${n(FLICK_SIZE_MULT)}x larger; a Sunray is shoved to the far edge; a Tentacle Slap is parried. Press W again to disarm. ${n(TENTACLE_DEFLECT_COOLDOWN_SEC)}s cooldown after a flick.`,
    maxCooldown: TENTACLE_DEFLECT_COOLDOWN_SEC,
    toggle: true,
    onUse: flick,
  },
  ultimate: {
    name: 'Tentacle Slap',
    shortLabel: 'SLAP',
    icon: '🐙',
    description: `A giant tentacle thrusts straight down your lane to the far end (it moves with you while it winds out, and locks where it lands): ${n(TENTACLE_SLAP_DAMAGE)} dmg, a ${SNARE_PCT}% slow for ${n(TENTACLE_SLAP_SLOW_SEC)}s and it interrupts channels. There it sweeps ${n(TENTACLE_SWEEP_LENGTH)} units sideways toward where the enemy stands at that moment (it picks the side once, it does not home): ${n(TENTACLE_SWEEP_DAMAGE)} dmg, a second hit on top of the thrust if it caught them too. Like Hellfire, the thrust crushes enemy Winions in the lane: after the 1st it deals half damage, and the 2nd stops it (no sweep). Winions cannot block the sweep. ${n(TENTACLE_SLAP_COOLDOWN_SEC)}s cooldown.`,
    maxCooldown: TENTACLE_SLAP_COOLDOWN_SEC,
    kind: 'skill',
  },
  onAutoAttackCycle: castInk,
  onUseUltimate: tentacleSlap,
};
