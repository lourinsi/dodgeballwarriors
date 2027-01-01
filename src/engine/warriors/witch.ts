import {
  WINION_EYEBALL_COOLDOWN_SEC,
  WINION_EYEBALL_DAMAGE,
  WINION_EYEBALL_HEAL,
  WINION_EYEBALL_REVEAL_DIST,
  WINION_EYEBALL_STEALTH_SEC,
  WINION_LIFESPAN_SEC,
  WITCH_HEX_COOLDOWN_SEC,
  WITCH_HEX_DAMAGE,
  WITCH_HEX_RADIUS,
  WITCH_HEX_SPEED,
  WITCH_RITUAL_CD_SPEED_MULT,
  WITCH_RITUAL_COOLDOWN_SEC,
  WITCH_RITUAL_DRAIN_HP,
  WITCH_RITUAL_DRAIN_SEC,
  WITCH_RITUAL_FIRST_TICK_SEC,
  WITCH_RITUAL_DURATION_SEC,
  WITCH_WINION_COOLDOWN_SEC,
  witchRitualRadius,
} from './constants/witch_skills';
import { FIGHTER_MOVE_SPEED } from '../constants';
import type { GameSimulation } from '../simulation';
import type { FighterState, WarriorDefinition } from '../types';

/** Q: Hex Bolt - during the Ritual, angle toward the closest enemy warrior (never a skeleton, winion or wall). */
function castHexBolt(fighter: FighterState, sim: GameSimulation): void {
  const aimed = fighter.witchRitualActive && sim.isSubSkillEnabled(fighter.id, 'witch_ritual_q_amp');
  const target = aimed ? sim.resolveClosestEnemyFor(fighter, { warriorsOnly: true }) : null;
  sim.spawnProjectile(fighter, {
    visualType: 'witch_hex',
    damage: WITCH_HEX_DAMAGE,
    speed: WITCH_HEX_SPEED,
    radius: WITCH_HEX_RADIUS,
    ...(target ? { aimX: target.x, aimZ: target.z } : {}),
  });
}

/** W: summon a free, stationary Winion that fires immediately. */
function summonWinion(fighter: FighterState, sim: GameSimulation): boolean {
  return sim.summonWinion(fighter);
}

/** E: place a timed Cursed Ritual Circle at Witch's current position. */
function castRitual(fighter: FighterState, sim: GameSimulation): boolean {
  return sim.castWitchRitual(fighter);
}

/** "1", "0.2", "1.5": seconds / numbers for the kit text, without trailing zeros */
const n = (v: number): string => String(Math.round(v * 100) / 100);

/**
 * Witch - the hex-slinging swamp witch.
 * Q Hex Bolt: a straight arcane bolt.
 * W Summon Winion: a free 1 HP stationary turret that stacks, expires, and fires stealth
 *   eyeballs (WINION_EYEBALL_HEAL is currently 0).
 * E Cursed Ritual Circle: a persistent 4s circle that speeds cooldowns and drains blood only
 *   from warriors inside. Mr. Eyeball fires faster if either it or Witch is inside.
 */
export const WITCH_WARRIOR: WarriorDefinition = {
  id: 'witch',
  name: 'Witch',
  maxHp: 100,
  baseMoveSpeed: FIGHTER_MOVE_SPEED,
  attackInterval: WITCH_HEX_COOLDOWN_SEC,
  projectileVisual: 'witch_hex',
  extraProjectileVisuals: ['winion_eyeball'],
  taunts: ['Eye see you!', 'Hehehe!', 'Hex marks the spot!', 'Mr. Eyeball, fetch!'],
  innate: {
    name: 'Mr. Eyeball Guard',
    description:
      `Each Mr. Eyeball stands where it was summoned until the opponent kills it or it expires, so they stack up. Each one spits a stealth eyeball the moment it appears and another every ${n(WINION_EYEBALL_COOLDOWN_SEC)}s (every ${n(WINION_EYEBALL_COOLDOWN_SEC / WITCH_RITUAL_CD_SPEED_MULT)}s while it or Witch is inside her Cursed Ritual Circle).${(WINION_EYEBALL_HEAL as number) > 0 ? ` An eyeball hit heals Witch for ${n(WINION_EYEBALL_HEAL)} HP, up to max HP.` : ''} Each Winion absorbs the first basic attack that touches it.`,
  },
  primary: {
    name: 'Hex Bolt',
    attackType: 'projectile',
    shortLabel: 'Hex',
    description: `A straight arcane bolt: ${n(WITCH_HEX_DAMAGE)} dmg. ${n(WITCH_HEX_COOLDOWN_SEC)}s cooldown. During the Ritual, it angles toward the closest enemy warrior (not homing). Can be cast at any HP.`,
  },
  onPrimary: castHexBolt,
  secondary: {
    name: 'Summon Mr. Eyeball',
    attackType: 'summon',
    shortLabel: 'EYEBALL',
    icon: '👁️',
    description: `Summon a 1 HP Mr. Eyeball for free, even at 1 HP. Earlier Mr. Eyeballs stay, lining up side by side. Each cannot move and expires after ${n(WINION_LIFESPAN_SEC)}s if nobody kills it. Outside Ritual it spits a slow ${n(WINION_EYEBALL_DAMAGE)} dmg eyeball straight ahead; while Ritual is active it angles toward the closest enemy warrior. Visible for ${n(WINION_EYEBALL_STEALTH_SEC)}s, then invisible until ${n(WINION_EYEBALL_REVEAL_DIST)} units away. It absorbs the first basic attack (Q-type) that touches it and dies; a Skelly Belly skeleton that reaches it (with you out of its reach) latches on and hacks at it, while its eyeballs still kill skeletons. Hellfire and Sacred Sword are immune to damage reduction (Sacred Sword is also immune to size reduction); other tough shots halve damage and size on the 1st Mr. Eyeball and are stopped by a 2nd. Sunray stops at and destroys one on its next damage tick (God's Hand ignores Mr. Eyeballs). ${n(WITCH_WINION_COOLDOWN_SEC)}s cooldown.`,
    maxCooldown: WITCH_WINION_COOLDOWN_SEC,
    onUse: summonWinion,
  },
  ultimate: {
    name: 'Ritual',
    attackType: 'buff',
    shortLabel: 'RITUAL',
    icon: '🕯️',
    description: `Place a glowing Cursed Ritual Circle under you for ${n(WITCH_RITUAL_DURATION_SEC)}s (${n(WITCH_RITUAL_COOLDOWN_SEC)}s cooldown, starts on cast). It is ${n(2 * witchRitualRadius())} units wide on every court. While active, all attacks (including Mr. Eyeball eyeballs) angle toward the closest enemy warrior, and standing inside grants 50% CDR (${n(WITCH_RITUAL_CD_SPEED_MULT)}x cooldown speed) while draining ${n(WITCH_RITUAL_DRAIN_HP)} HP: ${n(WITCH_RITUAL_FIRST_TICK_SEC)}s after every step in, then every ${n(WITCH_RITUAL_DRAIN_SEC)}s (cannot drop below 1 HP). Allied Mr. Eyeballs fire ${n(WITCH_RITUAL_CD_SPEED_MULT)}x as fast if you or the individual Mr. Eyeball are inside. Leaving stops your drain and CDR boost but keeps the circle active, and stepping back in burns again. In 2v2 her teammate standing inside gets the same CDR and pays the same drain (never below 1 HP). Full movement speed; castable at any HP.`,
    maxCooldown: WITCH_RITUAL_COOLDOWN_SEC,
    kind: 'skill',
  },
  onAutoAttackCycle: castHexBolt,
  onUseUltimate: castRitual,
};
