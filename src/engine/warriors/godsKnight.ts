import { FIGHTER_MOVE_SPEED } from '../constants';
import {
  GK_AEGIS_COOLDOWN_SEC,
  GK_PARRY_MAX_HITS,
  GK_PARRY_SEC,
  GK_SWORD_COOLDOWN_SEC,
  GK_SWORD_GROUND_SEC,
  GK_SWORD_RADIUS,
  GK_SWORD_HIT_DAMAGE,
  GK_SWORD_SPEED,
  GK_SWORD_TICK_DAMAGE,
  GODS_HAND_COOLDOWN_SEC,
  GODS_HAND_DAMAGE,
  GODS_HAND_LAUNCH_SEC,
  GODS_HAND_RAISE_SEC,
  GODS_HAND_STUN_ENABLED,
  GODS_HAND_STUN_SEC,
  GODS_HAND_TELEGRAPH_SEC,
  GODS_HAND_WALL_DAMAGE,
} from './constants/gods_knight_skills';
import type { GameSimulation } from '../simulation';
import type { ArmedSkillHooks, FighterState, WarriorDefinition } from '../types';

/**
 * God's Knight's Sacred Sword (Q) can be cast freely even while God's Hand or Divine Aegis is active.
 * Only a generic external castLock (never God's Hand) blocks it; several swords can be out at once.
 */
function canThrowSword(fighter: FighterState, sim: GameSimulation): boolean {
  return !sim.hasCastLock(fighter.id);
}

/** Q: Sacred Sword - pierces (10 dmg on its first hit, then 3 dmg / 1s contact), then plants at the far baseline */
function throwSword(fighter: FighterState, sim: GameSimulation): void {
  if (!canThrowSword(fighter, sim)) return;
  sim.spawnProjectile(fighter, {
    visualType: 'gk_sword',
    speed: GK_SWORD_SPEED,
    radius: GK_SWORD_RADIUS,
    damage: GK_SWORD_HIT_DAMAGE,
    pierce: true,
    isSword: true,
    remainingPlants: 1,
    // Mr. Eyeballs: cuts through the 1st at full damage but smaller (ULT_WINION_SHRINK_MULT), stopped by the 2nd
    winionTough: true,
  });
}

/**
 * W: Divine Aegis - raise the shield as an `offsetFromOwner` SkillEntity (`blocker` tag). It stays up
 * (and W holds its cooldown) until the first hit; that starts a 2s active parry (broken early by its
 * 3rd blocked hit) in which every ball is launched diagonally across the court.
 */
function raiseAegis(fighter: FighterState, sim: GameSimulation): boolean {
  if (
    sim.skillEntities.findActiveByOwnerAndSkill(fighter.id, 'divine_aegis') ||
    sim.hasCastLock(fighter.id)
  ) {
    return false;
  }
  sim.spawnDivineAegis(fighter);
  // Cooldown starts when the shield drops, not now
  return false;
}

/** The Divine Aegis while it is still waiting for its first hit (a parry in progress has fired) */
function waitingAegis(fighter: Readonly<FighterState>, sim: GameSimulation) {
  const aegis = sim.skillEntities.findActiveByOwnerAndSkill(fighter.id, 'divine_aegis');
  if (!aegis || aegis.state !== 'active') return undefined;
  if (Number(aegis.data.parryHits ?? 0) > 0 || Number(aegis.data.parryTimer ?? 0) > 0) return undefined;
  return aegis;
}

/** Divine Aegis's arm toggle hooks: lowering a shield that never parried costs no cooldown */
const DIVINE_AEGIS_ARMED: ArmedSkillHooks = {
  isArmed: (fighter, sim) => waitingAegis(fighter, sim) !== undefined,
  disarm: (fighter, sim, reason) => {
    const aegis = waitingAegis(fighter, sim);
    if (aegis) sim.skillEntities.cancelEntity(aegis.id, reason, sim);
  },
};

/**
 * E: God's Hand - spawns a `detached` SkillEntity (`canceler` tag) on the closest living enemy, locked where
 * he stands right now. One hand at a time: the next waits until this one has landed.
 */
function castGodsHand(fighter: FighterState, sim: GameSimulation): boolean {
  if (
    sim.hasCastLock(fighter.id) ||
    fighter.jumpTimer > 0 ||
    sim.skillEntities.findActiveByOwnerAndSkill(fighter.id, 'gods_hand') !== undefined
  ) {
    return false;
  }
  sim.startGodsHand(fighter);
  return true;
}

/**
 * God's Knight - the holy paladin. (Cooldowns and damage: gods_knight_skills.ts.)
 *  Q Sacred Sword (2.0s): piercing sword (10 dmg first hit, then 3 dps) that plants at the far baseline (2.0s hazard, 3 dps).
 *                          Several swords can be out at once (no waiting for the last one).
 *  W Divine Aegis: shield up until the first hit, then a 2s / 3-hit active parry: every projectile
 *                          (including Hellfire columns) is launched diagonally (away from his side) and bounces off the walls.
 *                          Independent of Q (he keeps throwing behind it); the cooldown
 *                          starts when it drops.
 *  E God's Hand   (cooldown from the cast): locks onto the closest enemy's spot as it is cast and strikes it 0.6s
 *                          later, never following him, while you stay free to move and cast Q / W. Center = slam
 *                          (damage + 1.5s true stun); an enemy near an edge = a 2-unit punch at that edge that hurls
 *                          him into the far wall (+5 + stun), or whiffs.
 */
export const GODS_KNIGHT_WARRIOR: WarriorDefinition = {
  id: 'gods_knight',
  name: "God's Knight",
  maxHp: 100,
  baseMoveSpeed: FIGHTER_MOVE_SPEED,
  attackInterval: GK_SWORD_COOLDOWN_SEC,
  projectileVisual: 'gk_sword',
  taunts: ['For glory!', 'Kneel!', 'By divine right!', 'Deus vult!'],
  innate: {
    name: 'Sacred Sword & Divine Aegis',
    description:
      `Auto-throws a piercing sword whenever Q is ready. Divine Aegis rises whenever it is ready; its first hit starts a ${GK_PARRY_SEC}s active parry that breaks after ${GK_PARRY_MAX_HITS} hits.`,
  },
  primary: {
    name: 'Sacred Sword',
    attackType: 'projectile',
    extraTags: ['dps'],
    shortLabel: 'Sword',
    description:
      `Piercing sword: ${GK_SWORD_HIT_DAMAGE} dmg on its first hit, then ${GK_SWORD_TICK_DAMAGE} dps while in contact. Blocks and walls never reduce its damage, but each one it hits halves its size, and a Solar Wind shrinks it until it burns up. Sends alive Skeletons straight to heaven. Plants at the far baseline as a ${GK_SWORD_GROUND_SEC}s hazard. Cuts straight through one Mr. Eyeball or Bone Wall and is stopped by a second. ${GK_SWORD_COOLDOWN_SEC}s cooldown.`,
  },
  onPrimary: throwSword,
  canPrimary: canThrowSword,
  secondary: {
    name: 'Divine Aegis',
    attackType: 'defense',
    shortLabel: 'AEGIS',
    icon: '🛡️',
    description: `Raise a golden shield that waits for the first hit. That hit starts a ${GK_PARRY_SEC}s active parry (it breaks early once it has blocked ${GK_PARRY_MAX_HITS} hits, the first one included): projectiles and Hellfire Firestorm columns are parried diagonally across the court, away from the side you stand on, flipping ownership and bouncing off the side walls (touching Hellfire still sets you burning). The shield also blocks a Tentacle Slap. Blocking a Sunray (stopping the beam at your shield) and banishing Skelly Belly skeletons when they reach you both activate the parry without counting toward the ${GK_PARRY_MAX_HITS}-hit parry limit. You can keep throwing swords while it is up. ${GK_AEGIS_COOLDOWN_SEC}s cooldown once it drops.`,
    maxCooldown: GK_AEGIS_COOLDOWN_SEC,
    armed: DIVINE_AEGIS_ARMED,
    onUse: raiseAegis,
  },
  ultimate: {
    name: "God's Hand",
    attackType: 'strike',
    shortLabel: 'HAND',
    icon: '✊',
    description:
      `Raise both arms (${GODS_HAND_RAISE_SEC}s), then launch the hand (${GODS_HAND_LAUNCH_SEC}s): a giant fist strikes the spot where the closest enemy stood when you cast. It locks on at once and never follows them, so they have ${Math.round(GODS_HAND_TELEGRAPH_SEC * 100) / 100}s to step out. You keep moving at full speed and can freely cast Sacred Sword (Q) and Divine Aegis (W) while it resolves. If it lands on a fighter, it cannot be blocked or dodged, even by a leap, and brings Cat back to the ground. Center = slam (${GODS_HAND_DAMAGE} dmg + ${GODS_HAND_STUN_SEC}s ${GODS_HAND_STUN_ENABLED ? 'true stun (locks movement and abilities)' : 'stun'}). If they stood near an edge = a 2-unit-wide punch at that edge: a hit throws them into the far wall (${GODS_HAND_DAMAGE} + ${GODS_HAND_WALL_DAMAGE} wall slam, plus the same stun), a miss whiffs. ${GODS_HAND_COOLDOWN_SEC}s cooldown, from the moment you cast.`,
    maxCooldown: GODS_HAND_COOLDOWN_SEC,
    kind: 'skill',
  },
  onAutoAttackCycle: throwSword,
  onUseUltimate: castGodsHand,
};
