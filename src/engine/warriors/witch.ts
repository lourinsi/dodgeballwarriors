import {
  WINION_EYEBALL_DAMAGE,
  WINION_EYEBALL_STEALTH_SEC,
  WINION_MAX_PER_TEAM,
  WITCH_CANCEL_SEC,
  WITCH_DOCTORING_COOLDOWN_SEC,
  WITCH_HEAL_AMOUNT,
  WITCH_HEAL_TICK_SEC,
  WITCH_HEX_COOLDOWN_SEC,
  WITCH_HEX_DAMAGE,
  WITCH_HEX_RADIUS,
  WITCH_HEX_SPEED,
  WITCH_WINION_COOLDOWN_SEC,
} from '../constants';
import type { GameSimulation } from '../simulation';
import type { FighterState, WarriorDefinition } from '../types';

/** Witch Doctoring channel or its cancel wind-down: rooted, and no Q (W only while healing) */
export function isWitchLocked(fighter: FighterState): boolean {
  return fighter.witchChanneling || fighter.witchCancelTimer > 0;
}

function canHex(fighter: FighterState): boolean {
  return !isWitchLocked(fighter);
}

/** Q: Hex Bolt - a straight arcane bolt */
function castHexBolt(fighter: FighterState, sim: GameSimulation): void {
  if (!canHex(fighter)) return;
  sim.spawnProjectile(fighter, {
    visualType: 'witch_hex',
    damage: WITCH_HEX_DAMAGE,
    speed: WITCH_HEX_SPEED,
    radius: WITCH_HEX_RADIUS,
  });
}

/** W: Summon Winion - a 1 HP immobile turret in front of Witch (older ones stay: an army) */
function summonWinion(fighter: FighterState, sim: GameSimulation): boolean {
  // She can summon while healing; never during the cancel wind-down (stuns are gated by the sim)
  if (fighter.witchCancelTimer > 0) return false;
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
 *    attack touching it (any projectile, incl. Hellfire / Sacred Sword; a Sunray is
 *    shoved away; a Tentacle Slap stops on it). God's Hand ignores it.
 *  E Witch Doctoring: channel +HP per tick (rooted, no Q; W still works). Press again to
 *    cancel: a vulnerable wind-down, then the cooldown starts.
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
      'Her Winions stay where they were summoned until the opponent kills them, so they pile up into an army. Each one spits a stealth eyeball the moment it appears and another each time the last one lands, and absorbs the first attack that touches it - even Hellfire, the Sacred Sword, a Sunray or a Tentacle Slap.',
  },
  primary: {
    name: 'Hex Bolt',
    shortLabel: 'Hex',
    description: `A straight arcane bolt: ${n(WITCH_HEX_DAMAGE)} dmg. ${n(WITCH_HEX_COOLDOWN_SEC)}s cooldown. Locked while Witch Doctoring is channeling or winding down.`,
  },
  onPrimary: castHexBolt,
  canPrimary: canHex,
  secondary: {
    name: 'Summon Winion',
    shortLabel: 'WINION',
    icon: '👁️',
    description: `Summon a 1 HP Winion in front of you. Older Winions stay, so you build an army (new ones line up toward the net, then beside them; up to ${WINION_MAX_PER_TEAM}). A Winion cannot move: it stays on that spot as a meatshield. The moment it appears it spits a slow ${n(WINION_EYEBALL_DAMAGE)} dmg eyeball straight at where the opponent stands: visible for ${n(WINION_EYEBALL_STEALTH_SEC)}s, then invisible until it pops back into view a few units before it lands. As soon as that eyeball's flight ends it spits the next one, for as long as it lives. A Winion absorbs the first attack that touches it and dies: any ball is destroyed, a Hellfire column is snuffed out (only that one), the Sacred Sword is gone, a Sunray is shoved to the far edge like a Flick, and a Tentacle Slap stops on it and pulls back (God's Hand ignores Winions). Can be cast while Witch Doctoring heals. ${n(WITCH_WINION_COOLDOWN_SEC)}s cooldown.`,
    maxCooldown: WITCH_WINION_COOLDOWN_SEC,
    onUse: summonWinion,
  },
  ultimate: {
    name: 'Witch Doctoring',
    shortLabel: 'HEAL',
    icon: '🌿',
    description: `Press to channel: heal +${n(WITCH_HEAL_AMOUNT)} HP every ${n(WITCH_HEAL_TICK_SEC)}s while rooted, with no Hex Bolt (Summon Winion still works). Press again to cancel: a ${n(WITCH_CANCEL_SEC)}s wind-down where you stay rooted, vulnerable and unable to cast. ${n(WITCH_DOCTORING_COOLDOWN_SEC)}s cooldown after the wind-down. A stun breaks the channel at once.`,
    maxCooldown: WITCH_DOCTORING_COOLDOWN_SEC,
    kind: 'stance',
  },
  onAutoAttackCycle: castHexBolt,
  onUseUltimate: toggleWitchDoctoring,
};
