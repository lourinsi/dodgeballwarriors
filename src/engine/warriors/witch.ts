import {
  WINION_EYEBALL_DAMAGE,
  WINION_EYEBALL_REVEAL_DIST,
  WINION_EYEBALL_STEALTH_SEC,
  WINION_LIFESPAN_SEC,
  WITCH_REGEN_HP,
  WITCH_REGEN_SEC,
  WITCH_RITUAL_COOLDOWN_SEC,
  WITCH_RITUAL_END_HEAL_PER_SEC,
  WITCH_RITUAL_DRAIN_HP,
  WITCH_RITUAL_DRAIN_SEC,
  WITCH_HEX_COOLDOWN_SEC,
  WITCH_HEX_DAMAGE,
  WITCH_HEX_RADIUS,
  WITCH_HEX_SPEED,
  WITCH_WINION_COOLDOWN_SEC,
  WITCH_WINION_HP_COST,
  roundHalfUp,
  SELF_CAST_SPEED_MULT,
} from '../constants';
import type { GameSimulation } from '../simulation';
import type { FighterState, WarriorDefinition } from '../types';

/** Q: Hex Bolt - a straight arcane bolt */
function castHexBolt(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnProjectile(fighter, {
    visualType: 'witch_hex',
    damage: WITCH_HEX_DAMAGE,
    speed: WITCH_HEX_SPEED,
    radius: WITCH_HEX_RADIUS,
  });
}

/**
 * W: Summon Winion - a 1 HP immobile turret in front of Witch. Spammable: it fires
 * whenever it is off cooldown (Standard auto-casts it), and earlier Winions stay until
 * killed or their lifespan runs out.
 */
function summonWinion(fighter: FighterState, sim: GameSimulation): boolean {
  return sim.summonWinion(fighter);
}

/** E: Ritual - press to start it, press again to turn it off at once */
function toggleRitual(fighter: FighterState, sim: GameSimulation): boolean {
  sim.toggleWitchRitual(fighter);
  // The sim starts the cooldown itself, when the ritual ends
  return false;
}

/** "1", "0.2", "1.5": seconds / numbers for the kit text, without trailing zeros */
const n = (v: number): string => String(Math.round(v * 100) / 100);

/**
 * Witch - the hex-slinging swamp witch. (Numbers come from constants.ts.)
 *  Q Hex Bolt: a straight arcane bolt.
 *  W Summon Winion (3 HP): a 1 HP Winion pops up in front of her (beside any still standing)
 *    and never moves; earlier ones stay, each expiring after its own lifespan. It keeps one slow stealth eyeball in
 *    the air at the opponent while it lives, and absorbs the first basic attack touching
 *    it (Q-type projectiles, Sacred Sword). Hellfire and the Tentacle Slap thrust: half damage
 *    after 1 kill, stopped by the 2nd (the slap's sweep ignores Winions); Sunray: fully parried like a Flick. God's Hand ignores it.
 *  E Ritual (toggle): while on she crawls at 15% speed but casts freely, Q / W cast
 *    during it get half their cooldown (already-running ones are untouched), and it drains 1 HP every 2s (never below 1). While off she regenerates
 *    1 HP every 2s. Press again to turn it off; ending it heals 0.25 HP per second it ran
 *    (halves round up: 10s -> +3 HP) and starts the 3s cooldown.
 */
export const WITCH_WARRIOR: WarriorDefinition = {
  id: 'witch',
  name: 'Witch',
  maxHp: 100,
  baseMoveSpeed: 8.0,
  attackInterval: WITCH_HEX_COOLDOWN_SEC,
  projectileVisual: 'witch_hex',
  extraProjectileVisuals: ['winion_eyeball'],
  taunts: ['Eye see you!', 'Hehehe!', 'Hex marks the spot!', 'Winion, fetch!'],
  innate: {
    name: 'Winion Guard',
    description:
      'Each Winion stands where it was summoned until the opponent kills it or it expires, so they stack up. Each one spits a stealth eyeball the moment it appears and another each time the last one lands, and absorbs the first basic attack that touches it.',
  },
  primary: {
    name: 'Hex Bolt',
    shortLabel: 'Hex',
    description: `A straight arcane bolt: ${n(WITCH_HEX_DAMAGE)} dmg. ${n(WITCH_HEX_COOLDOWN_SEC)}s cooldown. Can be cast during the Ritual.`,
  },
  onPrimary: castHexBolt,
  secondary: {
    name: 'Summon Winion',
    shortLabel: 'WINION',
    icon: '👁️',
    description: `Pay ${n(WITCH_WINION_HP_COST)} HP (never below 1) to summon a 1 HP Winion right in front of you. Spam it: your earlier Winions stay, lining up side by side. Each cannot move and expires after ${n(WINION_LIFESPAN_SEC)}s if nobody kills it. It spits a slow ${n(WINION_EYEBALL_DAMAGE)} dmg eyeball at the spot where the opponent stands: visible for ${n(WINION_EYEBALL_STEALTH_SEC)}s, then invisible until it is ${n(WINION_EYEBALL_REVEAL_DIST)} units from them. It absorbs the first basic attack (Q-type) that touches it and dies. Hellfire, a raging Boar's boulder and a Tentacle Slap thrust deal half damage after killing one (Hellfire and the boulder also shrink to half size), and are stopped by a second (Winions cannot block the slap's sweep); a Sunray is fully parried like a Flick (God's Hand ignores Winions). ${n(WITCH_WINION_COOLDOWN_SEC)}s cooldown.`,
    maxCooldown: WITCH_WINION_COOLDOWN_SEC,
    onUse: summonWinion,
  },
  ultimate: {
    name: 'Ritual',
    shortLabel: 'RITUAL',
    icon: '🕯️',
    description: `Toggle a dark ritual: while it runs you crawl at ${Math.round(SELF_CAST_SPEED_MULT * 100)}% speed but can still cast Q and W, and every Q / W cast during the ritual gets 50% cooldown reduction (cooldowns already running are unchanged), and it drains ${n(WITCH_RITUAL_DRAIN_HP)} HP every ${n(WITCH_RITUAL_DRAIN_SEC)}s (never below 1 HP). Damage never interrupts it. While it is off you regenerate ${n(WITCH_REGEN_HP)} HP every ${n(WITCH_REGEN_SEC)}s. Press again to turn it off: when the ritual ends you heal ${n(WITCH_RITUAL_END_HEAL_PER_SEC)} HP for every second it ran (halves round up: 10s = +${n(roundHalfUp(10 * WITCH_RITUAL_END_HEAL_PER_SEC))} HP). ${n(WITCH_RITUAL_COOLDOWN_SEC)}s cooldown, starting when the ritual ends.`,
    maxCooldown: WITCH_RITUAL_COOLDOWN_SEC,
    kind: 'stance',
  },
  onAutoAttackCycle: castHexBolt,
  onUseUltimate: toggleRitual,
};
