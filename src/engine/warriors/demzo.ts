import {
  DEMZO_DIGEST_SEC,
  DEMZO_EMBER_COOLDOWN_SEC,
  DEMZO_GRAB_SEC,
  FIGHTER_RADIUS,
  HELLFIRE_CAST_SEC,
  HELLFIRE_COOLDOWN_SEC,
  HELLFIRE_END_GAP_FIGHTERS,
  HELLFIRE_END_SPACING,
  HELLFIRE_HALF_DEPTH,
  HELLFIRE_START_HALF_WIDTH,
  HELLFIRE_START_SPACING,
  HELLFIRE_SPEED,
  HELLFIRE_TICK_DAMAGE,
  SIPHON_COOLDOWN_SEC,
  SIPHON_GROWTH_PER_STACK,
  SIPHON_HEAL,
  SIPHON_MAX_STACKS,
  SIPHON_RANGE,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
  PLAYER_MAX_X,
} from '../constants';
import type { GameSimulation } from '../simulation';
import type { FighterState, Projectile, WarriorDefinition } from '../types';

/** Q: Ember Toss */
function fireEmber(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnProjectile(fighter, {
    visualType: 'demzo_ember',
    damage: STANDARD_ATTACK_DAMAGE,
    speed: STANDARD_ATTACK_SPEED,
    radius: STANDARD_ATTACK_RADIUS,
  });
}

/**
 * Soul Siphon target: the nearest enemy projectile within SIPHON_RANGE of Demzo (his
 * tongue's reach) on his half of the court. Planted swords and Hellfire don't count.
 */
export function findSiphonTarget(
  fighter: Readonly<FighterState>,
  projectiles: readonly Projectile[],
): Projectile | null {
  let best: Projectile | null = null;
  let bestDist = SIPHON_RANGE;
  for (const proj of projectiles) {
    // Only real projectiles: planted swords and Hellfire columns (a Special) can't be eaten
    if (proj.ownerTeam === fighter.team || proj.isStuckSword || proj.isSpecial) continue;
    const onMySide = fighter.team === 0 ? proj.z > 0 : proj.z < 0;
    if (!onMySide) continue;
    const d = Math.hypot(proj.x - fighter.x, proj.z - fighter.z);
    if (d <= bestDist) {
      bestDist = d;
      best = proj;
    }
  }
  return best;
}

/**
 * Soul Siphon cast gate (Classic: W is disabled until this is null): still digesting, at
 * full HP (nothing to heal), or no enemy ball within reach
 */
export function siphonGate(fighter: Readonly<FighterState>, projectiles: readonly Projectile[]): string | null {
  if (fighter.demzoDigestTimer > 0) return 'digesting';
  if (fighter.hp >= fighter.maxHp) return 'full';
  if (!findSiphonTarget(fighter, projectiles)) return 'too_far';
  return null;
}

/** Visual + hitbox scale for a number of eaten souls (1.0 .. 1.40) */
export function siphonScale(stacks: number): number {
  return 1 + SIPHON_GROWTH_PER_STACK * Math.min(SIPHON_MAX_STACKS, stacks);
}

/** W: Soul Siphon - stretch out, eat an enemy ball, +5 HP, grow, digest for 2s (no slow, no lockout: only W waits) */
function soulSiphon(fighter: FighterState, sim: GameSimulation): boolean {
  // Declined (no cooldown spent) while digesting, at full HP or with nothing in reach
  if (siphonGate(fighter, sim.getState().projectiles) !== null) return false;
  const target = findSiphonTarget(fighter, sim.getState().projectiles);
  if (!target) return false;

  fighter.demzoGrabX = target.x;
  fighter.demzoGrabZ = target.z;
  fighter.demzoGrabTimer = DEMZO_GRAB_SEC;
  sim.removeProjectile(target);

  fighter.hp = Math.min(fighter.maxHp, fighter.hp + SIPHON_HEAL);
  const before = fighter.siphonStacks;
  fighter.siphonStacks = Math.min(SIPHON_MAX_STACKS, fighter.siphonStacks + 1);
  fighter.radius = FIGHTER_RADIUS * siphonScale(fighter.siphonStacks);
  fighter.demzoDigestTimer = DEMZO_DIGEST_SEC;
  fighter.vx = 0;

  sim.emitEvent({
    type: 'soul_eat',
    team: fighter.team,
    x: fighter.x,
    z: fighter.z,
    grabX: target.x,
    grabZ: target.z,
    hpGained: SIPHON_HEAL,
    stacks: fighter.siphonStacks,
    grew: fighter.siphonStacks > before,
  });
  return true;
}

/**
 * E: Hellfire Firestorm - Demzo spews three tall flame columns that
 * start as one tight blaze and fan out as they creep very slowly down the court, so
 * that by the far baseline each gap fits 1.8 fighters (the sim spreads them).
 * 10 dmg / 0.5s of contact, unblockable by shields.
 */
function hellfire(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.demzoHellfireCastTimer > 0) return false;
  fighter.demzoHellfireCastTimer = HELLFIRE_CAST_SEC;
  // The fan is centered on Demzo but kept far enough in that it still fits on court
  // once fully spread
  const centerX = Math.max(
    -(PLAYER_MAX_X - HELLFIRE_END_SPACING),
    Math.min(PLAYER_MAX_X - HELLFIRE_END_SPACING, fighter.x),
  );
  for (const lane of [0, -1, 1]) {
    const column = sim.spawnProjectile(fighter, {
      offsetX: centerX + lane * HELLFIRE_START_SPACING - fighter.x,
      vx: 0,
      speed: HELLFIRE_SPEED,
      radius: HELLFIRE_HALF_DEPTH,
      halfWidth: HELLFIRE_START_HALF_WIDTH,
      damage: HELLFIRE_TICK_DAMAGE,
      damageType: 'burn',
      visualType: 'demzo_hellfire',
      burnShared: true,
      isUltimate: true,
      isSpecial: true,
      swapHand: false,
    });
    sim.startHellfireSpread(column, lane, centerX);
  }
  sim.emitEvent({ type: 'hellfire_start', team: fighter.team, x: fighter.x, z: fighter.z });
  return true;
}

/**
 * Demzo - the soul-eating imp.
 *  Q Ember Toss        (1.0s): 15 dmg ember.
 *  W Soul Siphon       (5.0s): eats the nearest enemy ball on his half: +5 HP, +5% size
 *                              (max 10 souls), then digests for 2s (moves and casts normally).
 *  E Hellfire Firestorm(5.0s): spews three tall flame columns that start
 *                              as one tight blaze and fan out wider as they creep very
 *                              slowly down the court, 10 dmg per 0.5s of contact.
 *                              By the far baseline each gap fits 1.8 fighters: hide in one.
 *                              Shields can't stop them.
 */
export const DEMZO_WARRIOR: WarriorDefinition = {
  id: 'demzo',
  name: 'Demzo',
  maxHp: 100,
  baseMoveSpeed: 7.8,
  attackInterval: DEMZO_EMBER_COOLDOWN_SEC,
  projectileVisual: 'demzo_ember',
  extraProjectileVisuals: ['demzo_hellfire'],
  taunts: ['Feel the heat!', 'Hehehe~', 'Your soul looks tasty!', 'Burn, baby!'],
  innate: {
    name: 'Ember Toss & Soul Siphon',
    description:
      `Auto-throws an ember every ${DEMZO_EMBER_COOLDOWN_SEC}s. Soul Siphon eats an enemy projectile within ${SIPHON_RANGE} units of him (+${SIPHON_HEAL} HP, grows bigger).`,
  },
  primary: {
    name: 'Ember Toss',
    attackType: 'projectile',
    shortLabel: 'Ember',
    description: `Throws a burning ember (15 dmg). ${DEMZO_EMBER_COOLDOWN_SEC}s cooldown.`,
  },
  onPrimary: fireEmber,
  secondary: {
    name: 'Soul Siphon',
    attackType: 'defense',
    shortLabel: 'SOUL',
    icon: '👻',
    description:
      `Stretchy arms eat the nearest enemy projectile within ${SIPHON_RANGE} units of you (not Hellfire, slaps, beams or other specials): +${SIPHON_HEAL} HP and +${Math.round(SIPHON_GROWTH_PER_STACK * 100)}% size (up to ${SIPHON_MAX_STACKS} souls), then ${DEMZO_DIGEST_SEC}s digesting (you move and cast normally; only Soul Siphon waits). Classic: disabled until a projectile is within reach (and you are not at full HP).`,
    maxCooldown: SIPHON_COOLDOWN_SEC,
    castGate: siphonGate,
    onUse: soulSiphon,
  },
  ultimate: {
    name: 'Hellfire Firestorm',
    attackType: 'breath',
    shortLabel: 'FIRE',
    icon: '🔥',
    description:
      `Demzo spews three towering columns of hellfire. They leave him as one tight blaze and fan out as they creep very slowly down the court, growing wider and further apart: by the far baseline each gap is ${HELLFIRE_END_GAP_FIGHTERS} fighter widths across. 10 dmg per 0.5s of contact. Shields can't block them; hide in a gap or leap over. ${HELLFIRE_COOLDOWN_SEC}s cooldown, starting on cast.`,
    maxCooldown: HELLFIRE_COOLDOWN_SEC,
    kind: 'skill',
  },
  onAutoAttackCycle: fireEmber,
  onUseUltimate: hellfire,
};
