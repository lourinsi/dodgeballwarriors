import {
  BONE_WALL_COOLDOWN_SEC,
  BONE_WALL_DURATION_SEC,
  BONE_WALL_MAX_HP,
  BONE_WALL_SPAWN_SKELETONS,
  REQUIEM_COOLDOWN_SEC,
  REQUIEM_QW_UNLOCK_SEC,
  REQUIEM_REVIVE_INTERVAL_SEC,
  REQUIEM_SKELETON_SPEED_MULT,
  SKELETON_DAMAGE,
  SKELETON_HP,
  SKELETON_MAX_HITS,
  SKELETON_SWING_SEC,
  SKELLY_BALL_COOLDOWN_SEC,
  SKELLY_BALL_DAMAGE,
  SKELLY_BASE_MOVE_SPEED,
  SKULL_BURN_SEC,
  SKULL_MAX_PER_TEAM,
  SKULL_TRANSITION_SEC,
} from './constants/skelly_belly_skills';
import type { GameSimulation } from '../simulation';
import type { FighterState, SkellyRequiemState, WarriorDefinition } from '../types';

/** Q: Skeleton Ball - arcing lob past midcourt (the raging-Boar line) that bursts open and spawns 1 Skeleton */
function castSkeletonBall(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnSkeletonBall(fighter);
}

/** W: Bone Wall - rises in front of Skelly Belly, guards like a Mr. Eyeball for 3 hits or 5.0s, then spawns 1 Skeleton */
function summonBoneWall(fighter: FighterState, sim: GameSimulation): boolean {
  return sim.summonBoneWall(fighter);
}

/** E: Requiem - toggle the aura-farming pose on / off (Q / W stay locked 1.0s after it ends) */
function toggleRequiem(fighter: FighterState, sim: GameSimulation): boolean {
  sim.toggleSkellyRequiem(fighter);
  return false;
}

/**
 * What a running Requiem is doing, from Skelly's own Skull Markers and skeletons on the field:
 * reviving while skulls are left to raise, commanding once they are all up but his skeletons are
 * out, empty with neither
 */
export function skellyRequiemStateOf(skullCount: number, skeletonCount: number): SkellyRequiemState {
  if (skullCount > 0) return 'reviving';
  return skeletonCount > 0 ? 'commanding' : 'empty';
}

const n = (v: number): string => String(Math.round(v * 100) / 100);

/**
 * Skelly Belly - the chubby aura-farming summoner & defender.
 *  Passive Skull Markers & Heaven Ascension:
 *    A skeleton's first death (an enemy attack, or crumbling after its 2nd sword hit) leaves a
 *    persistent Skull Marker on the court at its death spot. Each skeleton is raised only once, and
 *    a raised one hunts: it chases its target anywhere, lets go and chases again if the target gets
 *    away, and never walks off; when it dies (hit, or after its 2nd hit) it ascends to heaven. A Q /
 *    W skeleton that marches past the enemy baseline without latching, or loses its latched target
 *    (e.g. Cat Leap or sprinting out of latch range), ascends too: NO skull marker left behind.
 *    At most 10 skulls lie on the field: one more and the skull nearest his own baseline ascends.
 *  Q Skeleton Ball (1.0s):
 *    Lobs a cluster-of-bones ball high up along his throw lane, past the center line to the line a
 *    raging Boar holds (SKELLY_BALL_LAND_Z = BOAR_RAGE_HOLD_Z), that breaks open on landing and spawns
 *    1 Skeleton (1 HP, very slow forward charge, does NOT block enemy attacks, latches in melee to swing
 *    its sword for 5 dmg every 1.0s, and crumbles after its 2nd hit). Landing on the enemy (a raging
 *    Boar holding that line) it deals 5 dmg too, and the Skeleton still comes out.
 *  W Bone Wall (7.0s):
 *    Juts a row of thick bones in front of him that guards like a Mr. Eyeball, each enemy attack it
 *    meets costing it a hit: a basic one is absorbed; Hellfire, a Rage boulder, a Sacred Sword, a
 *    Homing Ball and a Tentacle Slap thrust break through at half damage (all but the slap at half
 *    size too), knocked sideways and off course; a Sunray stops at and melts it one hit per damage tick.
 *    Lasts for 3 hits or 5.0s, whichever comes first, then
 *    crumbles and spawns 1 Skeleton.
 *  E Requiem (toggle, no cooldown):
 *     Aura farming at 40% movement speed: arms spread wide, he revives 1 dead skeleton every 0.5s (closest
 *    skull to Skelly Belly first) as a hunter, and all active allied skeletons move twice as fast.
 *    His hands are busy: no Q / W while it plays, nor for 1.0s after it ends (toggled off, or
 *    interrupted by God's Hand). The revive countdown only runs while it plays and keeps its
 *    progress, but never starts ready, so flicking it on and off never revives any faster.
 */
export const SKELLY_BELLY_WARRIOR: WarriorDefinition = {
  id: 'skelly_belly',
  name: 'Skelly Belly',
  maxHp: 100,
  baseMoveSpeed: SKELLY_BASE_MOVE_SPEED,
  attackInterval: SKELLY_BALL_COOLDOWN_SEC,
  projectileVisual: 'skelly_ball',
  taunts: ['Rattle rattle!', 'Belly full of bones!', 'Feel it in my gut!', 'Aura farming!'],
  innate: {
    name: 'Skull Markers & Heaven Ascension',
    description:
      `A skeleton that dies for the first time buries itself over ${n(SKULL_TRANSITION_SEC)}s (blocking revive and Hellfire ignition) into a persistent Skull Marker that Requiem can revive once. Exposed skulls continuously burned by Hellfire for ${n(SKULL_BURN_SEC)}s are Cremated. Landing ${SKELETON_MAX_HITS} max hits, getting pierced by Sacred Sword, Flick, or Aegis, or marching past the far baseline sends skeletons straight to heaven (no skull). At most ` +
      `${SKULL_MAX_PER_TEAM} skulls lie on the field: one more and the skull nearest your own baseline flies to heaven.`,
  },
  primary: {
    name: 'Skeleton Ball',
    attackType: 'projectile',
    extraTags: ['summon'],
    shortLabel: 'Skelly',
    description: `Lobs a ball of bones high into the air; it lands just past midcourt (where a raging Boar holds), breaks open and releases 1 Skeleton (${SKELETON_HP} HP). Landing on the enemy, it deals ${n(SKELLY_BALL_DAMAGE)} dmg and still releases its Skeleton. Skeletons charge slowly toward the enemy side without blocking attacks (projectiles and beams kill them and keep going), latching in melee to swing their sword for ${n(SKELETON_DAMAGE)} dmg every ${n(SKELETON_SWING_SEC)}s, and crumble the moment they have landed ${SKELETON_MAX_HITS} hits. ${n(SKELLY_BALL_COOLDOWN_SEC)}s cooldown.`,
  },
  onPrimary: castSkeletonBall,
  secondary: {
    name: 'Bone Wall',
    attackType: 'defense',
    extraTags: ['summon'],
    shortLabel: 'WALL',
    icon: '🦴',
    description: `Raises a ${BONE_WALL_MAX_HP} HP row of femur bones in front of you for up to ${n(BONE_WALL_DURATION_SEC)}s. Standard projectiles with damage < wall HP are absorbed; damage > wall HP breaks it and continues unreduced; exact depletion breaks it and consumes non-DPS shots. Hellfire ticks and shrinks against it (flaming out after 3 ticks), Sacred Sword sticks for DPS if impact < wall HP (pausing its duration until detached), and Sunray applies DPS until broken. On break or expiration it releases ${BONE_WALL_SPAWN_SKELETONS} Skeletons. ${n(BONE_WALL_COOLDOWN_SEC)}s cooldown.`,
    maxCooldown: BONE_WALL_COOLDOWN_SEC,
    onUse: summonBoneWall,
  },
  ultimate: {
    name: 'Requiem',
    attackType: 'summon',
    extraTags: ['buff'],
    shortLabel: 'REQUIEM',
    icon: '🙌',
    description: `Toggle an aura-farming pose at 40% movement speed, with no cooldown: arms spread wide, you revive 1 dead skeleton every ${n(REQUIEM_REVIVE_INTERVAL_SEC)}s from your Skull Markers (closest skull first; each skeleton gets only this one second life, and spends it hunting the enemy down until something hits it or it lands its last swing), and all active allied skeletons move ${n(REQUIEM_SKELETON_SPEED_MULT)}x as fast. Your hands are busy: no Skeleton Ball or Bone Wall while it plays, nor for ${n(REQUIEM_QW_UNLOCK_SEC)}s after it ends (toggled off, or interrupted by God's Hand) while your arms come down; their cooldowns keep ticking. The revive countdown only runs while it plays and keeps its progress, so flicking it on and off never raises skulls any faster.`,
    maxCooldown: REQUIEM_COOLDOWN_SEC,
    toggle: true,
    cooldownOnEnd: true,
    kind: 'stance',
  },
  onAutoAttackCycle: castSkeletonBall,
  onUseUltimate: toggleRequiem,
};
