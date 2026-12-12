import {
  WINION_EYEBALL_DAMAGE,
  WINION_EYEBALL_STEALTH_SEC,
  WINION_LIFESPAN_SEC,
  WINION_MAX_PER_TEAM,
  WITCH_CANCEL_SEC,
  WITCH_CHANNEL_MAX_SEC,
  WITCH_DOCTORING_COOLDOWN_SEC,
  WITCH_HEAL_AMOUNT,
  WITCH_HEAL_TICK_SEC,
  WITCH_HEX_COOLDOWN_SEC,
  WITCH_HEX_DAMAGE,
  WITCH_HEX_RADIUS,
  WITCH_HEX_SPEED,
  WITCH_WINION_COOLDOWN_SEC,
  WITCH_WINION_HP_COST,
} from '../constants';
import type { GameSimulation } from '../simulation';
import type { FighterState, WarriorDefinition } from '../types';

/** Witch Doctoring channel or its cancel wind-down: she walks at 10% speed but can still cast */
export function isWitchChannelling(fighter: FighterState): boolean {
  return fighter.witchChanneling && fighter.witchCancelTimer <= 0;
}

export function isWitchLocked(fighter: FighterState): boolean {
  return fighter.witchChanneling || fighter.witchCancelTimer > 0;
}

/** Q: Hex Bolt - a straight arcane bolt */
function castHexBolt(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnProjectile(fighter, {
    visualType: 'witch_hex',
    damage: WITCH_HEX_DAMAGE,
    speed: WITCH_HEX_SPEED,
    radius: WITCH_HEX_RADIUS,
  });
}

/** W: Summon Winion - a 1 HP immobile turret in front of Witch (older ones stay: an army) */
function summonWinion(fighter: FighterState, sim: GameSimulation): boolean {
  return sim.summonWinion(fighter);
}

/** E: Witch Doctoring - press to start channeling, press again to begin the 2s cancel */
function toggleWitchDoctoring(fighter: FighterState, sim: GameSimulation): boolean {
  sim.toggleWitchDoctoring(fighter);
  // The sim starts the 2s cooldown itself, once the cancel wind-down ends
  return false;
}

/** "1", "0.2", "1.5": seconds / numbers for the kit text, without trailing zeros */
const n = (v: number): string => String(Math.round(v * 100) / 100);

/**
 * Witch - the hex-slinging swamp witch. (Numbers come from constants.ts.)
 *  Q Hex Bolt: a straight arcane bolt.
 *  W Summon Winion: a 1 HP Winion pops up in front of her and never moves. Older
 *    Winions stay, so she builds an army (WINION_MAX_PER_TEAM cap). Each keeps one slow
 *    stealth eyeball in the air at the opponent while it lives, and absorbs the first
 *    basic attack touching it (Q-type projectiles, Sacred Sword, Tentacle Slap). Ultimates
 *    (Hellfire: half dmg after 1 kill, absorbed by the 2nd; Sunray: fully parried like a Flick). God's Hand ignores it.
 *  E Witch Doctoring: channel (+1 HP per 0.5s, cooldowns 2x, 5s max, she crawls at 10% speed but casts freely). Press again
 *    to cancel: a 1s wind-down at the same slow speed, then the 7s cooldown starts.
 */
export const WITCH_WARRIOR: WarriorDefinition = {
  id: 'witch',
  name: 'Witch',
  maxHp: 95,
  baseMoveSpeed: 8.0,
  attackInterval: WITCH_HEX_COOLDOWN_SEC,
  projectileVisual: 'witch_hex',
  extraProjectileVisuals: ['winion_eyeball'],
  taunts: ['Eye see you!', 'Hehehe!', 'Hex marks the spot!', 'Winion, fetch!'],
  innate: {
    name: 'Winion Army',
    description:
      'Her Winions stay where they were summoned until the opponent kills them (or they expire after 7s), so they pile up into an army. Each one spits a stealth eyeball the moment it appears and another each time the last one lands, and absorbs the first basic attack (Q-type: balls, the Sacred Sword, a Tentacle Slap) that touches it. Hellfire is only weakened: it loses half its damage when it kills a Winion (the 2nd absorbs it). A Sunray is fully parried by a Winion, like a Flick: the Winion dies and the beam is shoved to the far edge.',
  },
  primary: {
    name: 'Hex Bolt',
    shortLabel: 'Hex',
    description: `A straight arcane bolt: ${n(WITCH_HEX_DAMAGE)} dmg. ${n(WITCH_HEX_COOLDOWN_SEC)}s cooldown. Can be cast while Witch Doctoring heals.`,
  },
  onPrimary: castHexBolt,
  secondary: {
    name: 'Summon Winion',
    shortLabel: 'WINION',
    icon: '👁️',
    description: `Summon a 1 HP Winion in front of you. Older Winions stay, so you build an army (new ones line up toward the net, then beside them; up to ${WINION_MAX_PER_TEAM}). A Winion cannot move: it stays on that spot as a meatshield. The moment it appears it spits a slow ${n(WINION_EYEBALL_DAMAGE)} dmg eyeball straight at where the opponent stands: visible for ${n(WINION_EYEBALL_STEALTH_SEC)}s, then invisible until it pops back into view a few units before it lands. As soon as that eyeball's flight ends it spits the next one, for as long as it lives. A Winion absorbs the first BASIC attack (Q-type) that touches it and dies: any ball is destroyed, the Sacred Sword is gone, and a Tentacle Slap stops on it and pulls back. A Hellfire column that kills a Winion deals half damage (the 2nd one absorbs it). A Sunray is fully parried like a Flick: the Winion dies and the beam is shoved to the far edge (God's Hand ignores Winions). Costs ${n(WITCH_WINION_HP_COST)} HP (refused if it would kill you). Can be cast while Witch Doctoring heals. A Winion that survives expires after ${n(WINION_LIFESPAN_SEC)}s. ${n(WITCH_WINION_COOLDOWN_SEC)}s cooldown.`,
    maxCooldown: WITCH_WINION_COOLDOWN_SEC,
    onUse: summonWinion,
  },
  ultimate: {
    name: 'Witch Doctoring',
    shortLabel: 'HEAL',
    icon: '🌿',
    description: `Press to channel (up to ${n(WITCH_CHANNEL_MAX_SEC)}s): heal +${n(WITCH_HEAL_AMOUNT)} HP every ${n(WITCH_HEAL_TICK_SEC)}s and recover all cooldowns 50% faster. You crawl at 10% speed but can still cast everything, and damage never interrupts it. Press again to cancel: after a ${n(WITCH_CANCEL_SEC)}s wind-down (still slowed, no healing or faster cooldowns) your speed returns. ${n(WITCH_DOCTORING_COOLDOWN_SEC)}s cooldown starts once it ends.`,
    maxCooldown: WITCH_DOCTORING_COOLDOWN_SEC,
    kind: 'stance',
  },
  onAutoAttackCycle: castHexBolt,
  onUseUltimate: toggleWitchDoctoring,
};
