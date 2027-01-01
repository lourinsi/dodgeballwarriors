import { ARENA_HALF_WIDTH, P1_BASELINE_Z } from '../constants';
import { BOAR_RAGE_HOLD_Z } from './constants/boar_skills';
import {
  BONE_WALL_ALLY_BOAR_OFFSET,
  BONE_WALL_BREAK_SPAWN_SKELETONS,
  BONE_WALL_COOLDOWN_SEC,
  BONE_WALL_DURATION_SEC,
  BONE_WALL_EXPIRE_SPAWN_SKELETONS,
  BONE_WALL_HITS_BONUS,
  BONE_WALL_MAX_HITS,
  BONE_WALL_POP_FORWARD_MAX,
  BONE_WALL_POP_FORWARD_MIN,
  BONE_WALL_POP_LATERAL_HOP,
  REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC,
  REQUIEM_COOLDOWN_SEC,
  REQUIEM_QW_UNLOCK_SEC,
  REQUIEM_REVIVE_INTERVAL_SEC,
  REQUIEM_SKELETON_SPEED_MULT,
  REQUIEM_SPEED_MULT,
  SKELETON_DAMAGE,
  SKELETON_HP,
  SKELETON_MAX_HITS,
  SKELETON_RADIUS,
  SKELETON_SWING_SEC,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN,
  // (projectile clashing disabled: SKELLY_BALL_CLASH_BOUNCE_MAX / _MIN commented out with it)
  SKELLY_BALL_COOLDOWN_SEC,
  SKELLY_BALL_DAMAGE,
  SKELLY_BASE_MOVE_SPEED,
  SKELLY_DIRECT_HIT_LATERAL_HOP,
  SKELLY_NON_BACKWALL_BOUNCE_MAX,
  SKELLY_NON_BACKWALL_BOUNCE_MIN,
  SKELLY_START_SKULLS,
  SKULL_BOUNCE_LATERAL_SPREAD,
  SKULL_BURN_SEC,
  SKULL_LIFESPAN_SEC,
  SKULL_MAX_PER_TEAM,
  SKULL_RADIUS,
  SKULL_TRANSITION_SEC,
  SKULL_WARNING_PULSE_INTERVAL_SEC,
  SKULL_WARNING_SEC,
} from './constants/skelly_belly_skills';
import type { CourtGeometry } from '../court';
import type { GameSimulation } from '../simulation';
import type { FighterState, MatchFormat, Skeleton, SkellyRequiemState, Team, WarriorDefinition } from '../types';

/**
 * Q: Skeleton Ball - a straight throw that ends in 1 Skeleton: knocked back
 * SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX units off an unblocked hit, it bursts open where it lands (on the
 * spot in a Soul Siphon, and where a Solar Wind burns it up); it passes straight through enemy projectiles
 */
function castSkeletonBall(fighter: FighterState, sim: GameSimulation): void {
  sim.spawnSkeletonBall(fighter);
}

/**
 * W: Bone Wall - rises on one fixed line (boneWallLineZ) in his lane, guards for its hit count
 * (boneWallFullHits) for up to BONE_WALL_DURATION_SEC, then spawns its Skeleton(s)
 */
function summonBoneWall(fighter: FighterState, sim: GameSimulation): boolean {
  return sim.summonBoneWall(fighter);
}

/**
 * True when a Skeleton uses hunting movement (tracking and chasing its target anywhere, never walking
 * off the far baseline): either raised by E Requiem (`revived`) or spawned from a direct enemy fighter
 * hit on Q Skeleton Ball (`hunter`, still 1st-life and still drops its Skull Marker).
 */
export function isHunterSkeleton(skel: Readonly<Pick<Skeleton, 'revived' | 'hunter'>>): boolean {
  return skel.revived || skel.hunter === true;
}

/**
 * Off-lane landing X for a direct enemy fighter hit on Q Skeleton Ball: hops SKELLY_DIRECT_HIT_LATERAL_HOP
 * units laterally away from the nearest side wall (alternating by `ballId` parity at exact center x=0),
 * clamped inside the playable lane (`bounds.minX + SKELETON_RADIUS .. bounds.maxX - SKELETON_RADIUS`).
 */
export function skellyDirectHitHopX(
  fromX: number,
  ballId: number,
  bounds: Readonly<Pick<CourtGeometry, 'minX' | 'maxX'>>,
): number {
  const side = fromX > 1e-6 ? -1 : fromX < -1e-6 ? 1 : ballId % 2 === 0 ? 1 : -1;
  const rawX = fromX + side * SKELLY_DIRECT_HIT_LATERAL_HOP;
  return Math.min(bounds.maxX - SKELETON_RADIUS, Math.max(bounds.minX + SKELETON_RADIUS, rawX));
}

/**
 * Off-lane landing X for a broken or expiring W Bone Wall's forward-launched Skeleton(s):
 * - Single launch (early break, `count === 1`): hops `lateralHop` (default BONE_WALL_POP_LATERAL_HOP)
 *   away from the nearer side wall (alternating by `wallId` parity at exact center x = 0).
 * - Multi-launch (natural expiry, `count >= 2`): fans left and right (`-1`, `+1`, ...) by `lateralHop`
 *   from the wall's lane.
 * Tuned independently of Q Skeleton Ball's SKELLY_DIRECT_HIT_LATERAL_HOP. Always clamped inside
 * `[bounds.minX + SKELETON_RADIUS, bounds.maxX - SKELETON_RADIUS]`.
 */
export function boneWallPopHopX(
  fromX: number,
  wallId: number,
  index: number,
  count: number,
  bounds: Readonly<Pick<CourtGeometry, 'minX' | 'maxX'>>,
  lateralHop: number = BONE_WALL_POP_LATERAL_HOP,
): number {
  const side =
    count <= 1
      ? fromX > 1e-6
        ? -1
        : fromX < -1e-6
          ? 1
          : wallId % 2 === 0
            ? 1
            : -1
      : index % 2 === 0
        ? -1
        : 1;
  const rawX = fromX + side * lateralHop;
  return Math.min(bounds.maxX - SKELETON_RADIUS, Math.max(bounds.minX + SKELETON_RADIUS, rawX));
}

/**
 * Where a bouncing Skull Marker comes down across the court: `fromX` (where it took off) moved `dx`, its
 * seeded sideways scatter (within SKULL_BOUNCE_LATERAL_SPREAD). A landing past a side wall's limit
 * (SKELETON_RADIUS inside it) is reflected back in off that limit, then held inside it as a guard: it
 * never stacks up flat against the wall and never crosses the court.
 */
export function skullBounceLandingX(
  fromX: number,
  dx: number,
  /** The court's side walls (ARENA_HALF_WIDTH on the 1v1 court; wider in a 2v2) */
  courtHalfWidth: number = ARENA_HALF_WIDTH,
): number {
  const maxX = courtHalfWidth - SKELETON_RADIUS;
  const rawX = fromX + dx;
  const x = rawX > maxX ? 2 * maxX - rawX : rawX < -maxX ? -2 * maxX - rawX : rawX;
  return Math.min(maxX, Math.max(-maxX, x));
}

/**
 * W Bone Wall's line for `team` (z): `offset` (BONE_WALL_ALLY_BOAR_OFFSET) in front of where a raging
 * Boar of his own team would hold, toward the enemy. That hold line is boar_skills' BOAR_RAGE_HOLD_Z from
 * the center line on the team's own side (team 0 owns +z, its forward is -z): team 0's wall rises at
 * +1, team 1's at -1. The same on every cast, with a Boar ally or without, kept between the baselines.
 */
export function boneWallLineZ(
  team: Team,
  offset = BONE_WALL_ALLY_BOAR_OFFSET,
  p1BaselineZ: number = P1_BASELINE_Z,
): number {
  const ownSide = team === 0 ? 1 : -1;
  const allyBoarHoldZ = ownSide * BOAR_RAGE_HOLD_Z;
  const teamForward = -ownSide;
  const limit = Math.abs(p1BaselineZ);
  return Math.min(limit, Math.max(-limit, allyBoarHoldZ + teamForward * offset));
}

/**
 * E Requiem's head start: where `team`'s SKELLY_START_SKULLS Skull Markers lie buried as a match starts. They
 * sit on his Bone Wall's line (boneWallLineZ), each in the middle of its own equal share of the court between
 * the side walls (a skull's radius in from them): left, center and right for 3. Never more than the field
 * holds (SKULL_MAX_PER_TEAM). `bounds`: the match's court, so a wider 2v2 one spreads them wider.
 */
export function skellyStartSkullSpots(
  team: Team,
  bounds: Readonly<Pick<CourtGeometry, 'minX' | 'maxX' | 'p1BaselineZ'>>,
): { x: number; z: number }[] {
  const count = Math.min(SKELLY_START_SKULLS, SKULL_MAX_PER_TEAM);
  const minX = bounds.minX + SKULL_RADIUS;
  const share = (bounds.maxX - SKULL_RADIUS - minX) / count;
  const z = boneWallLineZ(team, undefined, bounds.p1BaselineZ);
  return Array.from({ length: count }, (_, k) => ({ x: minX + (k + 0.5) * share, z }));
}

/** A fresh Bone Wall's hit count in this match: BONE_WALL_HITS_BONUS more in any 2v2, Auto or Classic; never in a 1v1 */
export function boneWallFullHits(format: MatchFormat): number {
  return BONE_WALL_MAX_HITS + (format === '2v2' ? BONE_WALL_HITS_BONUS : 0);
}

/** E: Requiem - toggle the aura-farming pose on / off (Q / W stay locked REQUIEM_QW_UNLOCK_SEC after it ends) */
function toggleRequiem(fighter: FighterState, sim: GameSimulation): boolean {
  sim.toggleSkellyRequiem(fighter);
  return false;
}

/**
 * Skelly Belly's Requiem is in effect: ON, or lingering after it ends (toggled off or interrupted) for
 * as long as his arms come down and Q / W stay locked (skellyHandsLockTimer, REQUIEM_QW_UNLOCK_SEC), and
 * he is up. Everything Requiem does for his side runs on this: the speed-ups, the revives, the spawner's
 * pops and the shot payouts. A KO (which clears both) ends it at once. His own crawl and his stance
 * (Q / W locked, the HUD, the AI's toggle) go by skellyRequiem alone. Shared by the sim, the AI and the
 * renderer.
 */
export function requiemInEffect(f: Readonly<Pick<FighterState, 'skellyRequiem' | 'skellyHandsLockTimer' | 'hp'>>): boolean {
  return f.hp > 0 && (f.skellyRequiem || f.skellyHandsLockTimer > 0);
}

/**
 * Where Requiem's spawner pops its next Skeleton out (GameSimulation.updateRequiemSpawner): just past one
 * edge of the spawner at (`x`, `z`), `halfWidth` of it either side across the court, on `side` (-1 = the
 * Skelly Belly's own left, 1 = his right; `facingZ` his facing: his left is -x facing -z), kept inside the
 * side walls (a Skeleton's radius in) and between the baselines. Shared by the sim and the renderer's
 * spawn ghost.
 */
export function requiemPopSpot(
  x: number,
  z: number,
  halfWidth: number,
  side: number,
  facingZ: number,
  /** The court's side walls (ARENA_HALF_WIDTH on the 1v1 court; wider in a 2v2) */
  courtHalfWidth: number = ARENA_HALF_WIDTH,
  p1BaselineZ: number = P1_BASELINE_Z,
): { x: number; z: number } {
  const limitX = courtHalfWidth - SKELETON_RADIUS;
  const limitZ = Math.abs(p1BaselineZ);
  const popX = x - side * facingZ * (halfWidth + SKELETON_RADIUS);
  return {
    x: Math.min(limitX, Math.max(-limitX, popX)),
    z: Math.min(limitZ, Math.max(-limitZ, z)),
  };
}

/**
 * What a running Requiem is doing, from Skelly's own Skull Markers, skeletons and Bone Walls on the
 * field: reviving while skulls are left to raise or a wall of his stands (it pops Skeletons),
 * commanding once there is nothing left to raise but his skeletons are out, empty with neither
 */
export function skellyRequiemStateOf(skullCount: number, skeletonCount: number, boneWallUp = false): SkellyRequiemState {
  if (skullCount > 0 || boneWallUp) return 'reviving';
  return skeletonCount > 0 ? 'commanding' : 'empty';
}

/** Each skull warning burst (crackle and shake) lasts this long from its beat (render only) */
export const SKULL_WARNING_BURST_SEC = 0.3;

/** One beat of a Skull Marker's expiry warning, as the renderer plays it */
export interface SkullWarningPulse {
  /** 0, 1, 2... from the first beat (SKULL_WARNING_SEC left); -1 outside the warning */
  beat: number;
  /** The last beat before it ascends (plays a little stronger) */
  final: boolean;
  /** Burst envelope: 1 on the beat, fading to 0 over SKULL_WARNING_BURST_SEC; 0 between bursts */
  envelope: number;
}

/**
 * A skull's crackle-and-shake warning from its revivable life left (`SkullMarker.lifeTimer`): one
 * burst every SKULL_WARNING_PULSE_INTERVAL_SEC through the last SKULL_WARNING_SEC (at 3s, 2s and 1s
 * left), the last one stronger, then it ascends at 0. Pure, so the renderer never touches the sim.
 */
export function skullWarningPulse(lifeLeft: number): SkullWarningPulse {
  if (!(lifeLeft > 0) || lifeLeft > SKULL_WARNING_SEC + 1e-9) return { beat: -1, final: false, envelope: 0 };
  const beats = Math.max(1, Math.ceil(SKULL_WARNING_SEC / SKULL_WARNING_PULSE_INTERVAL_SEC - 1e-9));
  const elapsed = Math.max(0, SKULL_WARNING_SEC - lifeLeft);
  const beat = Math.min(beats - 1, Math.floor(elapsed / SKULL_WARNING_PULSE_INTERVAL_SEC + 1e-9));
  const phase = elapsed - beat * SKULL_WARNING_PULSE_INTERVAL_SEC;
  const envelope = phase < SKULL_WARNING_BURST_SEC ? 1 - phase / SKULL_WARNING_BURST_SEC : 0;
  return { beat, final: beat === beats - 1, envelope };
}

const n = (v: number): string => String(Math.round(v * 100) / 100);

/**
 * Skelly Belly - the chubby aura-farming summoner & defender.
 *  Passive Skull Markers & Heaven Ascension:
 *    A 1st-life skeleton's first death (from Q Skeleton Ball, W Bone Wall break/expiry, or a Requiem-boosted
 *    shot payout — killed by an enemy attack, or crumbling after its last sword hit: SKELETON_MAX_HITS, on
 *    a fighter, a Mr. Eyeball or a Bone Wall) leaves a persistent Skull Marker on the court, popped back
 *    SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX toward his own side and up to SKULL_BOUNCE_LATERAL_SPREAD to either
 *    side of where it fell (seeded; every skull drop bounces, a back-wall shatter's too, further:
 *    SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX). Requiem spawner pops (popped from a Bone Wall or 2v2
 *    spawner under Requiem) leave none: they are raised hunters that ascend to heaven however they end. Each
 *    skeleton is raised only once, and a raised one (revived from a skull, or popped by a Bone Wall under
 *    Requiem) hunts: it chases its target anywhere, lets go and chases again if the target gets away, and
 *    never walks off; when it dies or crumbles it ascends to heaven. Straight to heaven with NO skull marker,
 *    whatever its life: a Q / W skeleton marching past the enemy baseline without latching, and a Sacred
 *    Sword, Flick or Divine Aegis it touches. One whose latched target gets away (e.g. Cat Leap or sprinting
 *    out of latch range), or whose Mr. Eyeball or Bone Wall is gone, only lets go: it marches on, its hits
 *    kept, and latches on again whoever it reaches (the enemy first).
 *    At most SKULL_MAX_PER_TEAM skulls lie on the field: one more and the oldest skull (closest to its
 *    lifespan timer) ascends. A skull left unrevived for SKULL_LIFESPAN_SEC (counted once it is buried)
 *    ascends too; it crackles and shakes once a second through its last SKULL_WARNING_SEC.
 *  Q Skeleton Ball (SKELLY_BALL_COOLDOWN_SEC):
 *    Rolls a cluster-of-bones ball straight down his lane like any dodgeball (a render-only tiny
 *    skeleton balances on top and hops off as the spawned Skeleton). It ends in 1 Skeleton (1 HP,
 *    slow forward charge, does NOT block enemy attacks, latches in melee onto the enemy, or the nearest
 *    enemy Mr. Eyeball or Bone Wall in reach with the enemy not, to swing its sword every
 *    SKELETON_SWING_SEC, and crumbles after its last hit). Stopped unblocked (on a fighter, dealing
 *    SKELLY_BALL_DAMAGE; on a Bone Wall or a Mr. Eyeball) it lands that impact at once, then is
 *    knocked back SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX against its travel (seeded, straight down
 *    its lane, at SKELLY_BALL_SPEED), inert in the air, and bursts open where it lands. It passes
 *    straight through enemy projectiles (projectile clashing is disabled: see
 *    SKELLY_BALL_CLASH_BOUNCE_MIN). A Solar Wind slows, bends and shrinks it like any ball (the ball
 *    only: its rider keeps its size) and, once it shrinks past the burn threshold, burns it away: it
 *    cracks open right there (render only), its full-size Skeleton on the turf; a Soul Siphon eats it
 *    and it cracks open there the same way, its Skeleton on the turf in front of Demzo. A Flick or a
 *    Divine Aegis sends it back intact (it can hit him): the ball is theirs now, but wherever it then
 *    ends the Skeleton is still his, and a Divine Aegis's ricochets off the side walls like any parried
 *    ball (FLICK_MAX_BOUNCES). A back wall shatters it with no Skeleton: one Skull Marker of his bounces
 *    back SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX into the court, up to SKULL_BOUNCE_LATERAL_SPREAD
 *    to either side. A side wall it does not ricochet off shatters it the same way, its skull hopping
 *    the shorter SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX back along the court against its travel.
 *  W Bone Wall (BONE_WALL_COOLDOWN_SEC):
 *    Juts a row of thick bones on one fixed line, BONE_WALL_ALLY_BOAR_OFFSET in front of where a raging
 *    Boar of his own team would hold (on his side of the center line, Boar ally or not; boneWallLineZ),
 *    in his lane: takes BONE_WALL_MAX_HITS hit(s) (BONE_WALL_HITS_BONUS more in a 2v2) regardless of
 *    damage for up to BONE_WALL_DURATION_SEC (each non-exempt projectile takes 1 hit and is absorbed;
 *    Hellfire, Sacred Sword, Sunray, Tentacle Slap and Skeleton swings each take 1 hit per strike/tick),
 *    then crumbles and spawns BONE_WALL_SPAWN_SKELETONS regular 1st-life Skeleton(s) (they drop a Skull
 *    Marker when killed or crumbled). Enemy skeletons can't walk through it: they latch on and hack at it.
 *  E Requiem (toggle):
 *    Head start: every match opens with SKELLY_START_SKULLS Skull Markers of his already buried along his Bone
 *    Wall's line, ready to raise (skellyStartSkullSpots; none with Requiem switched off).
 *    Aura farming at REQUIEM_SPEED_MULT movement speed: arms spread wide, he revives 1 dead skeleton
 *    every REQUIEM_REVIVE_INTERVAL_SEC (oldest / soonest-to-expire skull first) as a hunter, his side's one
 *    spawner (a standing Bone Wall; in a 2v2 his teammate's planted or lasting attacks too, whichever is
 *    closest to the enemy's baseline: GameSimulation.updateRequiemSpawner) pops one every
 *    REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC (left edge, then right), and
 *    all active allied skeletons move REQUIEM_SKELETON_SPEED_MULT times as fast, and so does every shot
 *    of his side in flight (his Skeleton Ball; his teammate's balls and abilities in a 2v2; never an
 *    enemy's), travel speed only (no cooldown or attack rate changes; flight, pierce and ricochets as
 *    ever). A boosted shot (not his Skeleton Ball) that ends still boosted pays out once: out through a
 *    back or side wall it leaves 1 Skull Marker, any other end pops out 1 Skeleton for him
 *    (GameSimulation.endRequiemShot); a ricochet off a side wall is no end. A Divine Aegis parry or a
 *    Flick strips the boost at once: the shot goes back at its unboosted speed and pays nothing for
 *    him, on a ricochet or wherever it ends; one his teammate's Aegis or Flick turns onto his side is
 *    his side's shot from then on, boosted at once (return and ricochets as ever), paying out where it
 *    ends. In a 2v2 his side's planted and lasting attacks work like his Bone Walls (a Sacred Sword
 *    planted past the far baseline, a Tangled Yarn Patch on the floor, a Winion, a firing Sunray's beam
 *    tip), one spawner at a time (the Universal 1-Spawner Rule): the one closest to the enemy's baseline
 *    pops 1 Skeleton every REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC, the spawn point swapping at once as
 *    another gets closer or it goes, on his one clock, and nothing more when it goes. His Sun teammate's
 *    Sunray steers REQUIEM_SKELETON_SPEED_MULT times as fast, and his God's Knight teammate's God's Hand
 *    falls REQUIEM_SKELETON_SPEED_MULT times as fast (its fall only, never its raise, linger or
 *    cooldown: godsHandTiming.ts) and, landing with Requiem in effect, pays out once: 1 Skeleton
 *    knocked back off a hit, or 1 Skull Marker as off a back wall when it whiffs. His hands are busy:
 *    no Q / W while it plays, nor for REQUIEM_QW_UNLOCK_SEC after it ends (toggled off, or interrupted
 *    by God's Hand), and all of Requiem's effects linger through that window (requiemInEffect),
 *    stopping once it runs out (at once on a KO). The countdowns only run while it is in effect and
 *    keep their progress, but never start ready, so flicking it on and off never raises any faster.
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
      `A 1st-life skeleton (from Skeleton Ball or a broken/expired Bone Wall) that dies for the first time, killed or crumbling after landing its ${SKELETON_MAX_HITS} max hits, leaves a Skull Marker that pops ${n(SKELLY_NON_BACKWALL_BOUNCE_MIN)}-${n(SKELLY_NON_BACKWALL_BOUNCE_MAX)} units back toward your side and up to ${n(SKULL_BOUNCE_LATERAL_SPREAD)} to either side of where it fell. Skeletons popped by a spawner during Requiem leave none: however they end, they go to heaven. The skull buries itself over ${n(SKULL_TRANSITION_SEC)}s where it lands (blocking revive and Hellfire ignition), and Requiem can revive it once within ${n(SKULL_LIFESPAN_SEC)}s; unrevived, it crackles and shakes through its last ${n(SKULL_WARNING_SEC)}s and then flies to heaven. Exposed skulls continuously burned by Hellfire for ${n(SKULL_BURN_SEC)}s are Cremated. A raised skeleton (revived or popped by Requiem) goes to heaven when it dies or crumbles, and getting pierced by Sacred Sword or Flick, touching a Divine Aegis, burning away inside Sun's Solar Wind, or marching past the far baseline sends any skeleton straight to heaven (no skull); one that loses its target (or the Mr. Eyeball or Bone Wall it hacked at) only lets go, its hits kept. At most ` +
      `${SKULL_MAX_PER_TEAM} skulls lie on the field: one more and the oldest skull (closest to expiring) flies to heaven.`,
  },
  primary: {
    name: 'Skeleton Ball',
    attackType: 'projectile',
    extraTags: ['summon'],
    shortLabel: 'Skelly',
    description: `Rolls a ball of bones straight ahead, a tiny skeleton balancing on top. When it hits a fighter (${n(SKELLY_BALL_DAMAGE)} dmg), a Bone Wall or a Mr. Eyeball, the hit lands at once and the ball is knocked back ${n(SKELLY_NON_BACKWALL_BOUNCE_MIN)}-${n(SKELLY_NON_BACKWALL_BOUNCE_MAX)} units the way it came (harmless and untouchable in the air), then breaks open where it lands and releases 1 Skeleton (${SKELETON_HP} HP). It passes straight through enemy projectiles. A Solar Wind slows and shrinks the ball like any other until it burns away, its Skeleton popping out right there at full size; a Soul Siphon eats it and it cracks open right there, its Skeleton landing in front of Demzo. A Flick or a Divine Aegis sends it back intact as their ball (a Divine Aegis's ricochets off the side walls like any parried ball), and wherever it then breaks the Skeleton is still yours; a back wall shatters it with no Skeleton, but a Skull Marker bounces ${n(SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN)}-${n(SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX)} units back into the court, up to ${n(SKULL_BOUNCE_LATERAL_SPREAD)} to either side, and a side wall it does not ricochet off shatters it the same way, its Skull Marker bouncing ${n(SKELLY_NON_BACKWALL_BOUNCE_MIN)}-${n(SKELLY_NON_BACKWALL_BOUNCE_MAX)} units back the way it came. Skeletons charge slowly toward the enemy side without blocking attacks (projectiles and beams kill them and keep going), latching in melee onto the enemy (or, with the enemy out of reach, the nearest enemy Mr. Eyeball or Bone Wall) to swing their sword for ${n(SKELETON_DAMAGE)} dmg every ${n(SKELETON_SWING_SEC)}s (shaken off, or what they hacked at gone, they march on and latch on again whoever they reach, the enemy first), and crumble the moment they have landed ${SKELETON_MAX_HITS} hits; killed or crumbled, their Skull Marker pops ${n(SKELLY_NON_BACKWALL_BOUNCE_MIN)}-${n(SKELLY_NON_BACKWALL_BOUNCE_MAX)} units back toward your side, up to ${n(SKULL_BOUNCE_LATERAL_SPREAD)} to either side. ${n(SKELLY_BALL_COOLDOWN_SEC)}s cooldown.`,
  },
  onPrimary: castSkeletonBall,
  secondary: {
    name: 'Bone Wall',
    attackType: 'defense',
    extraTags: ['summon'],
    shortLabel: 'WALL',
    icon: '🦴',
    description: `Raises a ${BONE_WALL_MAX_HITS}-hit${BONE_WALL_HITS_BONUS > 0 ? ` (${BONE_WALL_MAX_HITS + BONE_WALL_HITS_BONUS} in 2v2)` : ''} row of femur bones for up to ${n(BONE_WALL_DURATION_SEC)}s, always on the same line, ${n(BONE_WALL_ALLY_BOAR_OFFSET)} in front of where a raging Boar of your team would hold (${n(Math.abs(boneWallLineZ(0)))} units short of the center, on your side), in your lane. Ordinary projectiles, Sunray ticks, Tentacle Slap thrust, Tentacle Slap sweep and enemy skeleton swings each deal 1 hit regardless of damage (ordinary projectiles are absorbed; Tentacle Slap halts at its face and its sweep lands a 2nd hit, breaking a ${BONE_WALL_MAX_HITS}-hit wall in one cast while stopping short of you; Sunray takes ${BONE_WALL_MAX_HITS} ticks with no damage or size reduction). Heavy guard-piercing shots worth 2 hits (Sacred Sword, raging boulder, Fused Orb) punch straight through a ${BONE_WALL_MAX_HITS}-hit wall and fly on smaller (non-immune shots at half damage too). Hellfire ticks it ${BONE_WALL_MAX_HITS} times—shrinking each tick while creeping very slowly stuck against the wall until the wall breaks or the column flames out. Destroyed early by enemy damage it launches ${BONE_WALL_BREAK_SPAWN_SKELETONS} regular Skeleton forward ${n(BONE_WALL_POP_FORWARD_MIN)}-${n(BONE_WALL_POP_FORWARD_MAX)} units and ${n(BONE_WALL_POP_LATERAL_HOP)} off-lane (invulnerable while airborne); completing its full duration it expires and launches ${BONE_WALL_EXPIRE_SPAWN_SKELETONS} regular Skeletons forward the same way (both leave a Skull Marker when killed or crumbled). While Requiem plays it also pops a raised hunter Skeleton every ${n(REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC)}s (no Skull Marker). ${n(BONE_WALL_COOLDOWN_SEC)}s cooldown.`,
    maxCooldown: BONE_WALL_COOLDOWN_SEC,
    onUse: summonBoneWall,
  },
  ultimate: {
    name: 'Requiem',
    attackType: 'summon',
    extraTags: ['buff'],
    shortLabel: 'REQUIEM',
    icon: '🙌',
    description: `You start every match with ${SKELLY_START_SKULLS} Skull Markers already buried along your Bone Wall's line, ready to raise (they last ${n(SKULL_LIFESPAN_SEC)}s, like any skull). Toggle an aura-farming pose at ${Math.round(REQUIEM_SPEED_MULT * 100)}% movement speed (${n(REQUIEM_COOLDOWN_SEC)}s cooldown on end): arms spread wide, you revive 1 dead skeleton every ${n(REQUIEM_REVIVE_INTERVAL_SEC)}s from your Skull Markers (oldest skull closest to expiring first; each skeleton gets only this one second life, and spends it hunting the enemy down until something hits it or it lands its last swing), your standing Bone Wall pops out a Skeleton every ${n(REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC)}s (by its left edge first, then its right, alternating; no Skull Marker when it ends; with more than one spawner only the one closest to the enemy's baseline pops), and all active allied skeletons move ${n(REQUIEM_SKELETON_SPEED_MULT)}x as fast, as does every shot of your side already in flight or thrown while it plays (your Skeleton Ball, and your teammate's balls and abilities in 2v2), glowing teal with spectral skeletons shoving them along while sped up; cooldowns and attack rates stay the same. When a sped-up shot other than your Skeleton Ball ends, its spectral skeleton breaks free: out through a back or side wall it leaves a Skull Marker, and any other way (hitting an enemy, soaked up by a Bone Wall or Mr. Eyeball, burned up by a Solar Wind, eaten by a Soul Siphon) it pops out 1 Skeleton for you, hopping back ${n(SKELLY_NON_BACKWALL_BOUNCE_MIN)}-${n(SKELLY_NON_BACKWALL_BOUNCE_MAX)} units off a hit; each Hellfire column counts on its own, and only once it ends (a ricochet off a side wall is no end). A shot a Divine Aegis parries or a Flick sends back loses the speed at once and leaves nothing; an enemy shot your teammate's Divine Aegis or Flick turns onto your side is sped up at once and pays out where it ends. In 2v2 your side's planted and lasting attacks work like your Bone Walls, popping out a Skeleton every ${n(REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC)}s while they lie there (a Sacred Sword planted past the far baseline, a Tangled Yarn Patch, a Winion, the tip of a Sunray while it fires), but only one spawner of your side pops at a time: whichever is closest to the enemy's baseline, the spawn point moving the moment another gets closer or it goes, on the same beat. Your teammate's Sunray sweeps ${n(REQUIEM_SKELETON_SPEED_MULT)}x as fast (its damage, ticks and duration as ever), and their God's Hand falls ${n(REQUIEM_SKELETON_SPEED_MULT)}x as fast (its arms rise and its fist lingers as ever, and its cooldown stays the same); landing, it leaves 1 Skeleton for you off a hit, or a Skull Marker when it whiffs. Your hands are busy: no Skeleton Ball or Bone Wall while it plays, nor for ${n(REQUIEM_QW_UNLOCK_SEC)}s after it ends (toggled off, or interrupted by God's Hand) while your arms come down; their cooldowns keep ticking. All of Requiem's effects linger through those ${n(REQUIEM_QW_UNLOCK_SEC)}s, then fade (at once if you go down). The revive and pop countdowns only run while it is in effect and keep their progress, so flicking it on and off never raises skeletons any faster.`,
    maxCooldown: REQUIEM_COOLDOWN_SEC,
    toggle: true,
    cooldownOnEnd: true,
    kind: 'stance',
  },
  onAutoAttackCycle: castSkeletonBall,
  onUseUltimate: toggleRequiem,
};
