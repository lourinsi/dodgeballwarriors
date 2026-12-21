import { FIGHTER_MOVE_SPEED, STANDARD_ATTACK_DAMAGE } from '../constants';
import {
  BOAR_BRAWL_DAMAGE,
  BOAR_MUD_COOLDOWN_SEC,
  BOAR_RAGE_COOLDOWN_SEC,
  BOAR_RAGE_DURATION_SEC,
  BOAR_RAGE_MUD_DAMAGE_BONUS,
  BOAR_RAGE_MUD_RADIUS,
  BOAR_RAGE_SHIELD,
  BOAR_RAGE_SIZE_MULT,
  BOAR_RAGE_SWELL_AFTER_SEC,
  IRON_HIDE_ARMOR,
  IRON_HIDE_BREAK_SLOW_MULT,
  IRON_HIDE_BREAK_SLOW_SEC,
  IRON_HIDE_COOLDOWN_SEC,
  IRON_HIDE_DOWN_MOVE_MULT,
  IRON_HIDE_UP_MOVE_MULT,
} from './constants/boar_skills';
import type { GameSimulation } from '../simulation';
import type { FighterState, WarriorDefinition } from '../types';

/** A speed multiplier as the percentage it slows by (0.7 -> 30) */
const pct = (mult: number): number => Math.round((1 - mult) * 100);

/** Boar is raging: dash in, midline hold or dash home */
export function isBoarRaging(fighter: Readonly<FighterState>): boolean {
  return fighter.boarRageTimer > 0 || fighter.boarDashingMid || fighter.boarDashingHome;
}

/** Boar's body / hitbox scale: BOAR_RAGE_SIZE_MULT while raging and the swell after it, else 1 */
export function boarSizeMult(fighter: Readonly<FighterState>): number {
  return isBoarRaging(fighter) || fighter.boarSwellTimer > 0 ? BOAR_RAGE_SIZE_MULT : 1;
}

/**
 * Q: a mud boulder, twice the size and +5 damage while raging, and then it is aimed like a
 * Mr. Eyeball: in a straight line at the spot the enemy stands on when it is thrown (no
 * homing, so moving after the throw dodges it). The raging boulder is ultimate-class: a Winion does not
 * stop it (the 2nd does; the 1st halves its damage and size).
 */
function throwMud(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnProjectile(
    fighter,
    isBoarRaging(fighter)
      ? {
          radius: BOAR_RAGE_MUD_RADIUS,
          damage: STANDARD_ATTACK_DAMAGE + BOAR_RAGE_MUD_DAMAGE_BONUS,
          isUltimate: true,
          aimX: sim.getOpponent(fighter).x,
          rageMud: true,
        }
      : {},
  );
}

/**
 * W: Iron Hide - a toggle, on from the start of the match. On, its 20 armor soaks damage
 * (slows / interrupts still land; the sim does it) until it runs out and shatters; the
 * cooldown starts on the shatter (not now), so this always returns false. In Classic a fresh W press while it is
 * on takes it off (no cooldown); Standard mode puts it on whenever it is ready and never
 * takes it off.
 */
function raiseIronHide(fighter: FighterState, sim: GameSimulation): boolean {
  // (Classic calls this once per fresh W press: secondary.toggle)
  if (fighter.hideState === 'up') {
    if (sim.isClassicMode()) {
      fighter.hideState = 'off';
      sim.notifyHide(fighter, false);
    }
    return false;
  }
  fighter.hideState = 'up';
  // Armor left over from a toggle-off is kept; a fresh hide (after a shatter) is full
  if (fighter.hideArmor <= 0) fighter.hideArmor = IRON_HIDE_ARMOR;
  sim.notifyHide(fighter, true);
  return false;
}

/** E: Rage - one press starts it (off cooldown, not already raging); the sim runs the rest */
function startRage(fighter: FighterState, sim: GameSimulation): boolean {
  if (isBoarRaging(fighter) || fighter.ultCooldown > 0) return false;
  sim.startBoarRage(fighter);
  return true;
}

/**
 * Boar - the tank.
 *  Q Mud Throw (1.0s): 15 dmg mud boulder (auto in Standard mode); 2x size, 20 dmg and
 *              aimed straight at the enemy's spot while raging (like a Mr. Eyeball).
 *  W Iron Hide (3.0s): toggle armor, on from the start: 20 armor soaks damage (not
 *              slows or interrupts); emptied it shatters (a 2s 85% slow); the
 *              cooldown starts on the shatter (auto re-armed in Standard mode). On, Boar
 *              moves at 70% speed (broken too); toggled off at full speed, and regenerates 1 HP every 2s.
 *  E Rage      (after, 5.0s): swells to 3x size, charges to the midline (immune while
 *              dashing), strafes it with a 25 HP damage shield and 2x mud aimed at the
 *              enemy, then charges home (immune). The cooldown starts when Rage ends.
 */
export const BOAR_WARRIOR: WarriorDefinition = {
  id: 'boar',
  name: 'Boar',
  maxHp: 100,
  baseMoveSpeed: FIGHTER_MOVE_SPEED,
  attackInterval: BOAR_MUD_COOLDOWN_SEC,
  projectileVisual: 'boar_boulder',
  taunts: ['OINK-RAWR!', 'Iron hide!', 'Come at me!', 'Oink oink!'],
  innate: {
    name: 'Mud Tank',
    description: "Auto-throws mud every 1s. Iron Hide armor soaks damage, and Rage takes the fight to the midline.",
  },
  primary: {
    name: 'Mud Throw',
    attackType: 'projectile',
    shortLabel: 'Mud',
    description: `Hurls a mud boulder (15 dmg). Twice the size and ${STANDARD_ATTACK_DAMAGE + BOAR_RAGE_MUD_DAMAGE_BONUS} dmg while raging, and it is aimed straight at the spot the enemy stands on when he throws (like a Mr. Eyeball: no homing, so moving dodges it); a raging boulder also smashes through the first Mr. Eyeball in its way (at half damage and half size) and deals ${STANDARD_ATTACK_DAMAGE + BOAR_RAGE_MUD_DAMAGE_BONUS} dmg to a Bone Wall. Rage no longer tramples skeletons by body contact. 1s cooldown.`,
  },
  onPrimary: throwMud,
  secondary: {
    name: 'Iron Hide',
    attackType: 'defense',
    shortLabel: 'HIDE',
    icon: '🛡️',
    description: `Toggle mud armor (on from the start): ${IRON_HIDE_ARMOR} armor soaks damage in its own isolated layer before Rage armor or HP (overkill never bleeds through on the same hit). When it runs out it shatters, staggering you (${pct(IRON_HIDE_BREAK_SLOW_MULT)}% slow for ${IRON_HIDE_BREAK_SLOW_SEC}s). It soaks damage only: slows and interrupts still land. Armor left when you take it off is kept. Heavy: ${pct(IRON_HIDE_UP_MOVE_MULT)}% slower while on, ${pct(IRON_HIDE_DOWN_MOVE_MULT)}% slower while broken (no penalty while merely off). The ${IRON_HIDE_COOLDOWN_SEC}s cooldown starts when it breaks (re-armed automatically in Standard mode).`,
    maxCooldown: IRON_HIDE_COOLDOWN_SEC,
    toggle: true,
    onUse: raiseIronHide,
  },
  ultimate: {
    name: 'Rage',
    attackType: 'mobility',
    extraTags: ['buff'],
    shortLabel: 'RAGE',
    icon: '🔥',
    description: `Swell to ${BOAR_RAGE_SIZE_MULT}x your size (a much bigger target) and charge to the center line (immune while dashing) and hold it for ${BOAR_RAGE_DURATION_SEC}s, strafing left and right with ${BOAR_RAGE_SHIELD} HP layer-isolated Rage armor (overkill never bleeds into HP; when it breaks, your Rage ends and you charge home) and mud balls twice the size, +${BOAR_RAGE_MUD_DAMAGE_BONUS} dmg, aimed straight at the enemy's spot, that take two Mr. Eyeballs to stop. Raging shrugs off every slow (debuffs and Poop alike): they pause and come back once you are home. Two raging Boars on the line brawl: ${BOAR_BRAWL_DAMAGE} damage to both. Then charge home (immune), still swollen for ${BOAR_RAGE_SWELL_AFTER_SEC}s once there (no shield). ${BOAR_RAGE_COOLDOWN_SEC}s cooldown once Rage ends.`,
    maxCooldown: BOAR_RAGE_COOLDOWN_SEC,
    cooldownOnEnd: true,
    kind: 'stance',
  },

  onAutoAttackCycle: throwMud,
  onUseUltimate: startRage,
};
