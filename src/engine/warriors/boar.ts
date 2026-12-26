import { FIGHTER_MOVE_SPEED, P1_BASELINE_Z, P2_BASELINE_Z, STANDARD_ATTACK_DAMAGE } from '../constants';
import {
  BOAR_BRAWL_DAMAGE,
  BOAR_IRON_HIDE_ARMOR_BONUS,
  BOAR_IRON_HIDE_STEP_FORWARD,
  BOAR_MUD_COOLDOWN_SEC,
  BOAR_MUD_PUDDLE_DURATION_SEC,
  BOAR_MUD_PUDDLE_SLOW_MULT,
  BOAR_RAGE_ARMOR_BONUS,
  BOAR_RAGE_COOLDOWN_SEC,
  BOAR_RAGE_DURATION_SEC,
  BOAR_RAGE_MUD_DAMAGE_BONUS,
  BOAR_RAGE_MOVE_SPEED_MULT,
  BOAR_RAGE_MUD_RADIUS,
  BOAR_RAGE_SHIELD,
  BOAR_RAGE_SIZE_MULT,
  BOAR_RAGE_SWELL_AFTER_SEC,
  BOAR_RAGE_SWELL_MOVE_SPEED_MULT,
  IRON_HIDE_ARMOR,
  IRON_HIDE_BREAK_SLOW_MULT,
  IRON_HIDE_BREAK_SLOW_SEC,
  IRON_HIDE_COOLDOWN_SEC,
  IRON_HIDE_DOWN_MOVE_MULT,
  IRON_HIDE_UP_MOVE_MULT,
} from './constants/boar_skills';
import type { GameSimulation } from '../simulation';
import type { FighterState, GameplayMode, MatchFormat, WarriorDefinition } from '../types';

/** A speed multiplier as the percentage it slows by (0.7 -> 30) */
const pct = (mult: number): number => Math.round((1 - mult) * 100);

/** Boar's armor bonus is on in this match: any 2v2, and Classic in a 1v1 too (only a 1v1 Auto plays without it) */
export function boarArmorBonusApplies(format: MatchFormat, mode: GameplayMode): boolean {
  return format === '2v2' || mode === 'classic';
}

/** A full Iron Hide of this Boar's, his match's bonus in (FighterState.boarArmorBonus) */
export function ironHideArmorOf(fighter: Readonly<FighterState>): number {
  return IRON_HIDE_ARMOR + (fighter.boarArmorBonus ? BOAR_IRON_HIDE_ARMOR_BONUS : 0);
}

/** A full Rage shield of this Boar's, his match's bonus in (FighterState.boarArmorBonus) */
export function rageArmorOf(fighter: Readonly<FighterState>): number {
  return BOAR_RAGE_SHIELD + (fighter.boarArmorBonus ? BOAR_RAGE_ARMOR_BONUS : 0);
}

/**
 * Where a fighter stands (z) when nothing else moves him: his baseline, or, for a Boar with Iron Hide on,
 * BOAR_IRON_HIDE_STEP_FORWARD ahead of it, his body never past the center line. A raging Boar has his own line
 * (GameSimulation.updateBoarRage), which no Iron Hide moves him off.
 */
export function standZOf(fighter: Readonly<FighterState>): number {
  const baseline = fighter.team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z;
  if (fighter.warriorId !== 'boar' || fighter.hideState !== 'up') return baseline;
  const depth = Math.abs(baseline);
  return Math.sign(baseline) * Math.min(depth, Math.max(fighter.radius, depth - BOAR_IRON_HIDE_STEP_FORWARD));
}

/** Boar is raging: dash in, midline hold or dash home */
export function isBoarRaging(fighter: Readonly<FighterState>): boolean {
  return fighter.boarRageTimer > 0 || fighter.boarDashingMid || fighter.boarDashingHome;
}

/**
 * Boar is charging on his Rage, in to the midline or back home (not holding it): immune, and parrying
 * every enemy attack he runs into (GameSimulation.rageParryProjectile)
 */
export function isBoarRageDashing(fighter: Readonly<FighterState>): boolean {
  return fighter.hp > 0 && (fighter.boarDashingMid || fighter.boarDashingHome);
}

/** Raging and in place at the midline (not dashing): heavy on his feet (BOAR_RAGE_MOVE_SPEED_MULT), and slowed like anyone */
export function isBoarHoldingMid(fighter: Readonly<FighterState>): boolean {
  return fighter.boarRageTimer > 0 && !fighter.boarDashingMid && !fighter.boarDashingHome;
}

/** His own bulk on his strafe speed: holding the midline, then swollen at home after the Rage; 1 on the dashes */
export function boarBulkSpeedMult(fighter: Readonly<FighterState>): number {
  if (isBoarHoldingMid(fighter)) return BOAR_RAGE_MOVE_SPEED_MULT;
  return fighter.boarSwellTimer > 0 && !isBoarRaging(fighter) ? BOAR_RAGE_SWELL_MOVE_SPEED_MULT : 1;
}

/** Boar's body / hitbox scale: BOAR_RAGE_SIZE_MULT while raging and the swell after it, else 1 */
export function boarSizeMult(fighter: Readonly<FighterState>): number {
  return isBoarRaging(fighter) || fighter.boarSwellTimer > 0 ? BOAR_RAGE_SIZE_MULT : 1;
}

/**
 * Q: a mud boulder, larger (BOAR_RAGE_MUD_RADIUS) and +BOAR_RAGE_MUD_DAMAGE_BONUS damage while raging,
 * and then it is aimed like a Mr. Eyeball: in a straight line at the spot the enemy stands on when it
 * is thrown (no homing, so moving after the throw dodges it). The raging boulder is ultimate-class: a
 * Winion does not stop it (the 2nd does; the 1st halves its damage and size). Only the raging boulder
 * leaves a Mud Puddle, where it ends: on an enemy warrior, the back wall, or the Winion or Bone Wall that
 * stopped it (GameSimulation.spawnMudPuddle).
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
          leavesMud: true,
        }
      : {},
  );
}

/**
 * W: Iron Hide - a toggle, on from the start of the match. On, its armor (ironHideArmorOf) soaks damage
 * (slows / interrupts still land; the sim does it) and he stands a step ahead of his baseline
 * (standZOf), until it runs out and shatters; the cooldown starts on the shatter (not now), so this
 * always returns false. In Classic a fresh W press while it is on takes it off (no cooldown); Standard
 * mode puts it on whenever it is ready and never takes it off.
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
  if (fighter.hideArmor <= 0) fighter.hideArmor = ironHideArmorOf(fighter);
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
 *  Q Mud Throw (1.0s): 15 dmg mud boulder (auto in Standard mode); larger (0.7 radius), 20 dmg and
 *              aimed straight at the enemy's spot while raging (like a Mr. Eyeball). A raging one leaves
 *              a Mud Puddle where it hits or is blocked (2.0s, no damage, 50% slow).
 *  W Iron Hide (3.0s): toggle armor, on from the start: 13 armor (15 in Classic and 2v2) soaks damage (not slows or interrupts),
 *              and he stands 1.0 ahead of his baseline while it is on;
 *              emptied it shatters and starts its cooldown (auto re-armed in Standard mode).
 *  E Rage      (7.0s after): swells to 2.5x size, charges to the midline (immune while dashing, and
 *              parrying every attack he runs into, with no limit), strafes it at half speed with a 15 HP damage
 *              shield (18 in Classic and 2v2) and larger aimed mud, then charges home (immune and parrying again).
 *              The press ends every temporary slow on him, and holds off Ink and Poop until he is home; new
 *              slows work on the midline.
 *              Home again he stays swollen, at half speed, for 3.0s. The cooldown starts when Rage ends.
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
    description: `Auto-throws mud every ${BOAR_MUD_COOLDOWN_SEC}s. Iron Hide armor soaks damage, and Rage takes the fight to the midline.`,
  },
  primary: {
    name: 'Mud Throw',
    attackType: 'projectile',
    shortLabel: 'Mud',
    description: `Hurls a mud boulder (${STANDARD_ATTACK_DAMAGE} dmg). Larger (${BOAR_RAGE_MUD_RADIUS} radius) and ${STANDARD_ATTACK_DAMAGE + BOAR_RAGE_MUD_DAMAGE_BONUS} dmg while raging, and aimed straight at the spot the enemy stands on when he throws (like a Mr. Eyeball: no homing, so moving dodges it); a raging boulder also smashes through the first Mr. Eyeball in its way (at half damage and half size) and deals ${STANDARD_ATTACK_DAMAGE + BOAR_RAGE_MUD_DAMAGE_BONUS} dmg to a Bone Wall. Only a raging boulder leaves a Mud Puddle, wherever it hits an enemy or the back wall or is blocked, for ${BOAR_MUD_PUDDLE_DURATION_SEC}s: no damage, but enemies standing in it are ${pct(BOAR_MUD_PUDDLE_SLOW_MULT)}% slower. Rage no longer tramples skeletons by body contact. ${BOAR_MUD_COOLDOWN_SEC}s cooldown.`,
  },
  onPrimary: throwMud,
  secondary: {
    name: 'Iron Hide',
    attackType: 'defense',
    shortLabel: 'HIDE',
    icon: '🛡️',
    description: `Toggle mud armor (on from the start): ${IRON_HIDE_ARMOR} armor (${IRON_HIDE_ARMOR + BOAR_IRON_HIDE_ARMOR_BONUS} in Classic and 2v2) soaks damage in its own isolated layer before Rage armor or HP (overkill never bleeds through on the same hit). When it runs out it shatters${IRON_HIDE_BREAK_SLOW_SEC > 0 && IRON_HIDE_BREAK_SLOW_MULT < 1 ? `, staggering you (${pct(IRON_HIDE_BREAK_SLOW_MULT)}% slow for ${IRON_HIDE_BREAK_SLOW_SEC}s)` : ''}. It soaks damage only: slows and interrupts still land, and the burn Hellfire leaves goes straight to HP. While it is on you stand ${BOAR_IRON_HIDE_STEP_FORWARD} ahead of your baseline, in front of your teammate (never past the center line, or off your line while raging), and step back once it shatters or comes off. Armor left when you take it off is kept.${IRON_HIDE_UP_MOVE_MULT < 1 || IRON_HIDE_DOWN_MOVE_MULT < 1 ? ` Heavy: ${pct(IRON_HIDE_UP_MOVE_MULT)}% slower while on, ${pct(IRON_HIDE_DOWN_MOVE_MULT)}% slower while broken (no penalty while merely off).` : ''} The ${IRON_HIDE_COOLDOWN_SEC}s cooldown starts when it breaks (re-armed automatically in Standard mode).`,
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
    description: `Swell to ${BOAR_RAGE_SIZE_MULT}x your size (a much bigger target) and charge to the center line (immune while dashing, and parrying every attack you run into: shots fly back at the enemy for your side, as many as come, though touching Hellfire still sets you burning, straight to HP) and hold it for ${BOAR_RAGE_DURATION_SEC}s, strafing left and right with ${BOAR_RAGE_SHIELD} HP (${BOAR_RAGE_SHIELD + BOAR_RAGE_ARMOR_BONUS} in Classic and 2v2) layer-isolated Rage armor (overkill never bleeds into HP; when it breaks, your Rage ends and you charge home) and larger mud balls (+${BOAR_RAGE_MUD_DAMAGE_BONUS} dmg), aimed straight at the enemy's spot, that take two Mr. Eyeballs to stop and leave Mud Puddles. Raging ends every temporary slow on you and holds off the permanent ones (Ink, Poop) until you are home, and none lands while you dash; holding the line you strafe ${pct(BOAR_RAGE_MOVE_SPEED_MULT)}% slower, and new slows work on you on top of that. Two raging Boars on the line brawl: ${BOAR_BRAWL_DAMAGE} damage to both. Then charge home (immune and parrying again), still swollen and ${pct(BOAR_RAGE_SWELL_MOVE_SPEED_MULT)}% slower for ${BOAR_RAGE_SWELL_AFTER_SEC}s once there (no shield). ${BOAR_RAGE_COOLDOWN_SEC}s cooldown once Rage ends.`,
    maxCooldown: BOAR_RAGE_COOLDOWN_SEC,
    cooldownOnEnd: true,
    kind: 'stance',
  },

  onAutoAttackCycle: throwMud,
  onUseUltimate: startRage,
};
