import {
  INK_BURST_COUNT,
  INK_BURST_DELAY_SEC,
  INK_SPIT_COOLDOWN_SEC,
  TENTACLE_DEFLECT_COOLDOWN_SEC,
  TENTACLE_DEFLECT_SEC,
  TENTACLE_SLAP_COOLDOWN_SEC,
  TENTACLE_WHIP_SEC,
} from '../constants';
import type { FighterState, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

/** Q is locked until the slap tentacle is back home (Flick can run at the same time) */
function canSlap(fighter: FighterState): boolean {
  return fighter.tentacleWhipTimer <= 0;
}

/**
 * Q: Tentacle Slap - a giant tentacle slowly reaches down Hentopius's lane to the far
 * baseline and snaps back. It follows his live x; the slap lands at the apex
 * (resolved by the sim): 15 dmg + 5 per Ink stack, then the stacks are wiped.
 * Only reusable once the tentacle is back.
 */
function tentacleSlap(fighter: FighterState, sim: GameSimulation): void {
  if (!canSlap(fighter)) return;
  fighter.tentacleWhipTimer = TENTACLE_WHIP_SEC;
  fighter.tentacleWhipDuration = TENTACLE_WHIP_SEC;
  fighter.tentacleWhipResolved = false;
  fighter.tentacleWhipHit = false;
  fighter.tentacleWhipBlockedAt = -1;
  fighter.throwAnimTimer = TENTACLE_WHIP_SEC;
  sim.emitEvent({ type: 'tentacle_whip', team: fighter.team, x: fighter.x, z: fighter.z });
}

/** W: Ink Spit - 3 zero-damage ink globs, 0.13s apart (follow-ups run in the sim) */
function castInkSpit(fighter: FighterState, sim: GameSimulation): boolean {
  sim.spawnInkGlob(fighter);
  fighter.inkBurstRemaining = INK_BURST_COUNT - 1;
  fighter.inkBurstTimer = INK_BURST_DELAY_SEC;
  return true;
}

/**
 * E: Flick - cock a tentacle for 0.85s. The first enemy projectile (Hellfire
 * included) to touch it is flicked straight at where the opponent stands at that
 * moment (aimed once, not homing), twice as big; an enemy Sunray is shoved to the far edge. The 2s cooldown starts on a flick or when the stance ends (handled
 * by the sim), so this returns false. It runs independently of Q.
 */
function tentacleDeflect(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.tentacleDeflectTimer > 0) return false;
  fighter.tentacleDeflectTimer = TENTACLE_DEFLECT_SEC;
  sim.emitEvent({ type: 'tentacle_guard', team: fighter.team, x: fighter.x, z: fighter.z });
  return false;
}

export const HENTOPIUS_WARRIOR: WarriorDefinition = {
  id: 'hentopius',
  name: 'Hentopius',
  maxHp: 100,
  baseMoveSpeed: 8.0,
  attackInterval: TENTACLE_SLAP_COOLDOWN_SEC,
  // No Q ball any more: the ink glob is his only projectile
  projectileVisual: 'hentopius_ink',
  taunts: ['¬‿¬', 'Ink-credible!', 'Too many arms!', 'Slap-tastic!'],
  innate: {
    name: 'Tentacle Slap & Ink Spit',
    description:
      `Auto-slaps down his lane whenever his tentacle is home and spits 3 ink globs every ${INK_SPIT_COOLDOWN_SEC}s. Each Ink stack adds +5 to the next slap.`,
  },
  primary: {
    name: 'Tentacle Slap',
    shortLabel: 'Slap',
    description:
      'A giant tentacle slowly reaches down your lane to the far baseline, slams, and slithers back just as slowly, following you as you move. 15 dmg +5 per Ink stack (wipes the stacks). Slow out, slow back: only reusable once the tentacle is home, then a long cooldown.',
  },
  onPrimary: tentacleSlap,
  canPrimary: canSlap,
  secondary: {
    name: 'Ink Spit',
    shortLabel: 'INK',
    icon: '🦑',
    description: `Spits 3 rapid ink globs: 0 dmg, each hit adds 1 Ink stack. ${INK_SPIT_COOLDOWN_SEC}s cooldown.`,
    maxCooldown: INK_SPIT_COOLDOWN_SEC,
    onUse: castInkSpit,
  },
  ultimate: {
    name: 'Flick',
    shortLabel: 'FLICK',
    icon: '🐙',
    description:
      'Cock a tentacle for 0.85s and flick the next enemy projectile (even Hellfire) straight at where the opponent is standing, twice as big and at 1.25x speed. It is aimed, not homing: it flies in a straight line, so they can still sidestep it. Also shoves a Sunray to the far edge. A flicked projectile also cashes in the Ink stacks on its target (+5 each). Works at the same time as Tentacle Slap. 2s cooldown after a flick or when the stance ends.',
    maxCooldown: TENTACLE_DEFLECT_COOLDOWN_SEC,
    kind: 'skill',
  },
  onAutoAttackCycle: tentacleSlap,
  onUseUltimate: tentacleDeflect,
};
