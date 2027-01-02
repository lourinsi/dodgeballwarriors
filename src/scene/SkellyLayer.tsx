import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshPhysicalMaterial,
  type MeshStandardMaterial,
} from 'three';
import { getTeamPalette } from '../engine/constants';
import {
  boneWallInkBaseMetrics,
  boneWallInkStainMetrics,
  inkStackFraction,
  WALL_INK_STAINS,
} from './inkVisuals';
import {
  BONE_WALL_MAX_PER_TEAM,
  SKELETON_MAX_PER_TEAM,
  SKELETON_SWING_ANIM_SEC,
  SKULL_BURN_SEC,
  SKULL_MAX_PER_TEAM,
  SKULL_TRANSITION_SEC,
  SKULL_WARNING_SEC,
} from '../engine/warriors/constants/skelly_belly_skills';
import { skullWarningPulse } from '../engine/warriors/skellyBelly';
import { SOLAR_WIND_RADIUS } from '../engine/warriors/constants/sun_skills';
import type { GameSimulation } from '../engine/simulation';
import { ownerSlotOf, teamOfSlot } from '../engine/teams';
import type { FighterId, Team } from '../engine/types';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import {
  MINI_ARM_L_REST_Z,
  MINI_ARM_R_REST_Z,
  MINI_SCALE,
  emptyMiniSkeletonJoints,
  storeMiniSkeletonJoint,
  type MiniSkeletonJoints,
} from './miniSkeletonJoints';
import { MiniSkeletonModel } from './miniSkeletonModel';
import { matchRestarted } from './matchRestart';
import {
  drawRequiemBoostFx,
  emptyRequiemBoostFxRefs,
  storeRequiemBoostPart,
  type RequiemBoostFxRefs,
} from './requiemBoostDraw';
import { RequiemBoostFx } from './RequiemBoostFx';
import { createRequiemGlow, requiemBoostPop, requiemSkeletonGlow, stepRequiemFade } from './requiemBoostVisuals';
import {
  boneWallLaunchPose,
  clashLandingFrame,
  createBoneWallLaunchPose,
  createClashLandingFrame,
  createDropOffFrame,
  createRiderPose,
  createSkeletonLandingStart,
  dropOffFrame,
  riderPose,
  skeletonBallTracker,
  skeletonLandingStart,
  skullArcPose,
  type SkullArcPose,
} from './skeletonBallVisuals';

/** Fighter slots that can own a pool block (a 1v1 has 0 and 1; a 2v2 adds 2 and 3) */
const OWNERS: readonly FighterId[] = [0, 1, 2, 3];
const DUEL_OWNERS: readonly FighterId[] = [0, 1];

const SKEL_SLOT_COUNT = SKELETON_MAX_PER_TEAM * OWNERS.length;
const SKULL_SLOT_COUNT = SKULL_MAX_PER_TEAM * OWNERS.length;
const WALL_SLOT_COUNT = BONE_WALL_MAX_PER_TEAM * OWNERS.length;
const ASCEND_POOL_SIZE = 10;
const DEATH_POOL_SIZE = 10;
/** Pooled airborne forward-launching Bone Wall skeletons (up to 2 per wall across teams) */
const WALL_LAUNCH_POOL_SIZE = 8;
/** Tumble pivot about the mini skeleton's middle while vaulting out of a Bone Wall */
const WALL_LAUNCH_PIVOT = 0.44 * MINI_SCALE;
const WALL_LAUNCH_INDICES = Array.from({ length: WALL_LAUNCH_POOL_SIZE }, (_, i) => i);
const WALL_LAUNCH_TEAM_COLORS = [new Color(getTeamPalette(0).light), new Color(getTeamPalette(1).light)] as const;

/** Pool index -> owning fighter slot and its team (fighter slot f owns pool block f) */
function poolSlots(perOwner: number): { owner: FighterId; team: Team; slot: number }[] {
  return OWNERS.flatMap((owner) =>
    Array.from({ length: perOwner }, (_, k) => ({ owner, team: teamOfSlot(owner), slot: owner * perOwner + k })),
  );
}
const SKEL_SLOTS = poolSlots(SKELETON_MAX_PER_TEAM);
const SKULL_SLOTS = poolSlots(SKULL_MAX_PER_TEAM);
const WALL_SLOTS = poolSlots(BONE_WALL_MAX_PER_TEAM);

/** The half width the Bone Wall model is built for; it stretches along its row to the wall's own `halfWidth` */
const WALL_MODEL_HALF_WIDTH = 1.25;
const WALL_BONE_XS = [-1.0, -0.5, 0, 0.5, 1.0] as const;
const WALL_BONE_HEIGHTS = [0.96, 1.12, 1.2, 1.1, 0.98] as const;
const WALL_CRUMBLE_SHARDS = 7;
const WALL_CRUMBLE_SEC = 0.55;
/** Slow glossy drips sliding down an inked Bone Wall (visible from 3+ stacks) */
const WALL_INK_DRIPS: readonly (readonly [number, number])[] = [
  [-0.5, 0.78],
  [0.04, 0.86],
  [0.52, 0.74],
  [-0.98, 0.72],
];
const SKULL_REVIVE_SEC = 0.52;
/** Scratch pose for a bouncing skull's arc (skullArcPose), reused every frame */
const skullArc: SkullArcPose = { p: 0, dx: 0, dz: 0, lift: 0 };
const SKEL_DEATH_SHARDS = 5;
const SKEL_DEATH_SEC = 0.46;
const ASCEND_SEC = 1.35;

const BONE = '#f3ead7';
const BONE_LIGHT = '#faf4e6';
const BONE_SHADE = '#dfd1b5';
const SOCKET = '#141822';
const BURY_PUFF_COUNT = 5;

const SKULL_IVORY = new Color('#f8eed6');
const SKULL_JAW_IVORY = new Color('#f3e5c8');
const SKULL_GOLD_EMISSIVE = new Color('#f59e0b');
const SKULL_JAW_GOLD_EMISSIVE = new Color('#d97706');
const SKULL_RING_GOLD = new Color('#fbbf24');
const SKULL_DISC_GOLD = new Color('#fde047');
const BURN_CRIMSON = new Color('#dc2626');
const BURN_ORANGE = new Color('#fb923c');
const BURN_CHARRED = new Color('#5c1d15');
const BURN_WORK = new Color();
const BURN_BASE_WORK = new Color();
/** Expiry warning crackle: a cold soul-white fracture glow on each 1s beat (render only) */
const CRACKLE_GLOW = new Color('#e0f2fe');
const CRACKLE_WORK = new Color();
/** Hairline fractures on the cranium surface (radius ~0.175): [x, y, z, rotX, rotY, rotZ, length], skull-local */
const SKULL_CRACKS: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [0.0, 0.15, 0.08, 0.9, 0, 0.4, 0.13],
  [-0.09, 0.11, 0.1, 0.6, -0.5, -0.8, 0.11],
  [0.1, 0.09, 0.11, 0.5, 0.6, 0.9, 0.1],
  [0.05, 0.16, -0.04, 1.4, 0.3, -0.3, 0.12],
  [-0.06, 0.15, -0.05, 1.3, -0.4, 0.6, 0.1],
];
const CRACKLE_SPARK_COUNT = 6;
/** Shake burst: peak sideways jitter (world units) and wobble (rad); the final beat plays 1.5x */
const SKULL_SHAKE_AMP = 0.05;
const SKULL_WOBBLE_RAD = 0.24;
const SKULL_FINAL_BEAT_MULT = 1.5;

function popScale(p: number): number {
  if (p >= 1) return 1;
  return 1 - Math.cos(p * Math.PI * 2.1) * Math.exp(-p * 5.2) * (1 - p);
}

interface MiniSkelRefs extends MiniSkeletonJoints {
  root: Group | null;
  reviveAura: Mesh | null;
  reviveMat: MeshBasicMaterial | null;
  ringMat: MeshBasicMaterial | null;
  /** Skelly Belly's Requiem speed glow (halo + pop ring) while his Requiem speeds it up */
  requiem: RequiemBoostFxRefs;
}

/**
 * A Q Skeleton's drop-off (render only): its Skeleton Ball's rider hops off the bursting ball and
 * lands as this Skeleton, which the sim already has running from the burst spot. A Soul Siphon's (or
 * a Solar Wind's burn's) Skeleton instead pops out of its cracked-open ball right on the turf: no ball top to drop from,
 * just a squash-stretch into its run (clashLandingFrame). (While projectile clashing ran, a clash's
 * Skeleton touched down the same way out of its airborne flight; that flight is commented out.)
 */
interface SkelDrop {
  /** Seconds into the drop-off or the clash landing (-1: none playing) */
  age: number;
  /** This Skeleton came off a ball's rider: no pop-in, ever */
  fromBall: boolean;
  /** Popped out of a cracked-open ball (a Soul Siphon's, or a Solar Wind's burn) on the turf (clashLandingFrame), not a rider stepping off (dropOffFrame) */
  clash: boolean;
  /** Where the rider was drawn, relative to the Skeleton's sim spot when it appeared */
  gapX: number;
  gapZ: number;
  /** Rider height on the ball top (a cracked-open ball's: 0, on the turf) */
  lift: number;
  heading: number;
  stride: number;
  seed: number;
  // (projectile clashing disabled) A clash's: seconds it had flown since the crack, its airborne pose
  // carrying on from there
  // flyAge: number;
}

/** Shortest-way blend between two yaws */
function lerpYaw(from: number, to: number, k: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return from + d * k;
}

interface SkullRefs {
  root: Group | null;
  skull: Group | null;
  craniumMat: MeshStandardMaterial | null;
  jawMat: MeshStandardMaterial | null;
  ringMat: MeshBasicMaterial | null;
  discMat: MeshBasicMaterial | null;
  sparks: (Mesh | null)[];
  buryGroup: Group | null;
  buryMound: Mesh | null;
  buryPuffs: (Mesh | null)[];
  buryPuffMats: (MeshBasicMaterial | null)[];
  burnGroup: Group | null;
  burnFlameMats: (MeshBasicMaterial | null)[];
  reviveGroup: Group | null;
  reviveRing: Mesh | null;
  reviveRingMat: MeshBasicMaterial | null;
  reviveBeamMat: MeshBasicMaterial | null;
  /** Expiry warning: glowing fracture lines on the skull, and the sparks each crackle throws off */
  crackleGroup: Group | null;
  crackMats: (MeshBasicMaterial | null)[];
  crackleSparks: (Mesh | null)[];
}

interface BoneWallRefs {
  root: Group | null;
  liveGroup: Group | null;
  fireGroup: Group | null;
  /** Ink stains stuck on the bones, growing larger and glossier with each Ink stack (1..INK_MAX_STACKS) */
  inkBlobs: (Mesh | null)[];
  inkBlobMats: (MeshPhysicalMaterial | null)[];
  inkBlobPops: number[];
  inkBasePuddle: Mesh | null;
  inkBaseMat: MeshBasicMaterial | null;
  inkDrips: (Mesh | null)[];
  bones: (Group | null)[];
  topCaps: (Group | null)[];
  cracks: (Group | null)[];
  crumbleGroup: Group | null;
  shards: (Mesh | null)[];
  shardMats: (MeshStandardMaterial | null)[];
}

interface DeathBurstSlot {
  active: boolean;
  x: number;
  z: number;
  age: number;
}

interface AscendSlot {
  active: boolean;
  x: number;
  z: number;
  age: number;
}

interface AscendRefs {
  root: Group | null;
  spirit: Group | null;
  wingL: Group | null;
  wingR: Group | null;
  beamMat: MeshBasicMaterial | null;
  ringMat: MeshBasicMaterial | null;
  spiritMats: (MeshStandardMaterial | null)[];
  haloMat: MeshBasicMaterial | null;
  stars: (Mesh | null)[];
  starMats: (MeshBasicMaterial | null)[];
}

interface WallLaunchRefs extends MiniSkeletonJoints {
  root: Group | null;
  shadow: Mesh | null;
  ring: Mesh | null;
  ringMat: MeshBasicMaterial | null;
  landingMarker: Mesh | null;
  landingMat: MeshBasicMaterial | null;
  aura: Mesh | null;
  auraMat: MeshBasicMaterial | null;
}

function emptyWallLaunchRefs(): WallLaunchRefs {
  return {
    ...emptyMiniSkeletonJoints(),
    root: null,
    shadow: null,
    ring: null,
    ringMat: null,
    landingMarker: null,
    landingMat: null,
    aura: null,
    auraMat: null,
  };
}

interface RecentWallLaunch {
  team: Team;
  x: number;
  z: number;
  heading: number;
  seed: number;
  ttl: number;
}

function emptySkelRefs(): MiniSkelRefs {
  return {
    ...emptyMiniSkeletonJoints(),
    root: null,
    reviveAura: null,
    reviveMat: null,
    ringMat: null,
    requiem: emptyRequiemBoostFxRefs(),
  };
}

function emptySkullRefs(): SkullRefs {
  return {
    root: null,
    skull: null,
    craniumMat: null,
    jawMat: null,
    ringMat: null,
    discMat: null,
    sparks: [],
    buryGroup: null,
    buryMound: null,
    buryPuffs: [],
    buryPuffMats: [],
    burnGroup: null,
    burnFlameMats: [],
    reviveGroup: null,
    reviveRing: null,
    reviveRingMat: null,
    reviveBeamMat: null,
    crackleGroup: null,
    crackMats: [],
    crackleSparks: [],
  };
}

function emptyWallRefs(): BoneWallRefs {
  return {
    root: null,
    liveGroup: null,
    fireGroup: null,
    inkBlobs: Array.from({ length: WALL_INK_STAINS.length }, () => null),
    inkBlobMats: Array.from({ length: WALL_INK_STAINS.length }, () => null),
    inkBlobPops: new Array<number>(WALL_INK_STAINS.length).fill(0),
    inkBasePuddle: null,
    inkBaseMat: null,
    inkDrips: Array.from({ length: WALL_INK_DRIPS.length }, () => null),
    bones: [],
    topCaps: [],
    cracks: [],
    crumbleGroup: null,
    shards: [],
    shardMats: [],
  };
}

function emptyAscendRefs(): AscendRefs {
  return {
    root: null,
    spirit: null,
    wingL: null,
    wingR: null,
    beamMat: null,
    ringMat: null,
    spiritMats: [],
    haloMat: null,
    stars: [],
    starMats: [],
  };
}

/**
 * Pooled 3D renderer for Skelly Belly's summoned Mini Skeletons, persistent Skull Markers,
 * Bone Walls (with 1-hit crack/chip state & crumble shards), and Heaven Ascension spirits.
 * Zero runtime mesh allocations or React re-renders.
 */
export function SkellyLayer({
  simulation,
  session,
  owners = DUEL_OWNERS,
}: {
  simulation: GameSimulation;
  session?: GameSession;
  /** The Skelly Bellies' fighter slots (only their pool blocks get figurines) */
  owners?: readonly FighterId[];
}) {
  const skelRefs = useRef<MiniSkelRefs[]>(Array.from({ length: SKEL_SLOT_COUNT }, emptySkelRefs));
  const requiemGlow = useRef(createRequiemGlow());
  /**
   * Each skeleton's Requiem look, faded (stepRequiemFade) rather than switched: in as Requiem comes on,
   * out once it is over (its linger run out, or Skelly Belly down)
   */
  const requiemFade = useRef<number[]>(new Array<number>(SKEL_SLOT_COUNT).fill(0));
  /** Walk-cycle phase per skeleton slot (accumulated, so a slower stride never jumps) */
  const stridePhase = useRef<number[]>(new Array<number>(SKEL_SLOT_COUNT).fill(0));
  /** Skeleton id each slot last drew: a new id is a fresh summon */
  const slotSkelId = useRef<number[]>(new Array<number>(SKEL_SLOT_COUNT).fill(0));
  const skelDrops = useRef<SkelDrop[]>(
    Array.from({ length: SKEL_SLOT_COUNT }, () => ({
      age: -1,
      fromBall: false,
      clash: false,
      gapX: 0,
      gapZ: 0,
      lift: 0,
      heading: 0,
      stride: 0,
      seed: 0,
      // flyAge: 0, (projectile clashing disabled)
    })),
  );
  const dropFrameRef = useRef(createDropOffFrame());
  const riderPoseRef = useRef(createRiderPose());
  const landFrameRef = useRef(createClashLandingFrame());
  // const flyPoseRef = useRef(createFlyingSkeletonPose()); (projectile clashing disabled)
  const landStartRef = useRef(createSkeletonLandingStart());
  const launchPoseRef = useRef(createBoneWallLaunchPose());
  const wallLaunchRefs = useRef<WallLaunchRefs[]>(Array.from({ length: WALL_LAUNCH_POOL_SIZE }, emptyWallLaunchRefs));
  /** Active Bone Wall launches seen last frame, used to detect touchdown and hand off to clashLandingFrame */
  const prevWallLaunchesRef = useRef<Map<number, { team: Team; x: number; z: number; heading: number; seed: number }>>(new Map());
  /** Recently landed Bone Wall launches waiting briefly to match their newly spawned W Skeleton */
  const recentWallLandingsRef = useRef<RecentWallLaunch[]>([]);
  /** Skeleton Balls as SkeletonBallLayer draws them: where a burst Skeleton's rider was */
  const ballTracker = useMemo(() => skeletonBallTracker(simulation), [simulation]);
  const skullRefs = useRef<SkullRefs[]>(Array.from({ length: SKULL_SLOT_COUNT }, emptySkullRefs));
  const wallRefs = useRef<BoneWallRefs[]>(Array.from({ length: WALL_SLOT_COUNT }, emptyWallRefs));

  const skullWasActive = useRef<boolean[]>(new Array<boolean>(SKULL_SLOT_COUNT).fill(false));
  const skullReviveAge = useRef<number[]>(new Array<number>(SKULL_SLOT_COUNT).fill(-1));
  const skullLastPos = useRef<[number, number][]>(
    Array.from({ length: SKULL_SLOT_COUNT }, (): [number, number] => [0, 0]),
  );
  /** Recent requiem_revive world spots so only true revives (not cremations) play the purple revive pillar */
  const recentRevivesRef = useRef<Array<{ x: number; z: number; team: Team }>>([]);

  const wallWasActive = useRef<boolean[]>(new Array<boolean>(WALL_SLOT_COUNT).fill(false));
  const wallCrumbleAge = useRef<number[]>(new Array<number>(WALL_SLOT_COUNT).fill(-1));
  const wallLastPos = useRef<[number, number][]>(
    Array.from({ length: WALL_SLOT_COUNT }, (): [number, number] => [0, 0]),
  );
  const wallLastTeam = useRef<Team[]>(new Array<Team>(WALL_SLOT_COUNT).fill(0));

  const deathSlotsRef = useRef<DeathBurstSlot[]>(
    Array.from({ length: DEATH_POOL_SIZE }, () => ({ active: false, x: 0, z: 0, age: 0 })),
  );
  const deathCursorRef = useRef(0);
  const deathGroupRefs = useRef<(Group | null)[]>([]);
  const deathShardRefs = useRef<(Mesh | null)[][]>(
    Array.from({ length: DEATH_POOL_SIZE }, () => new Array<Mesh | null>(SKEL_DEATH_SHARDS).fill(null)),
  );
  const deathMatRefs = useRef<(MeshBasicMaterial | null)[][]>(
    Array.from({ length: DEATH_POOL_SIZE }, () => new Array<MeshBasicMaterial | null>(SKEL_DEATH_SHARDS).fill(null)),
  );

  const ascendSlotsRef = useRef<AscendSlot[]>(
    Array.from({ length: ASCEND_POOL_SIZE }, () => ({ active: false, x: 0, z: 0, age: 0 })),
  );
  const ascendCursorRef = useRef(0);
  const ascendRefs = useRef<AscendRefs[]>(Array.from({ length: ASCEND_POOL_SIZE }, emptyAscendRefs));

  const clockRef = useRef(0);
  const lastTickRef = useRef(0);

  useEffect(() => {
    if (!session) return;
    return session.subscribeEvents((events) => {
      let matchEnds = false;
      for (let i = 0; i < events.length; i++) {
        if (events[i].type === 'ko') {
          matchEnds = true;
          break;
        }
      }
      let deathBurstCount = 0;
      let ascendBurstCount = 0;
      const maxAscendBatch = matchEnds ? 3 : 4;
      const maxDeathBatch = 4;

      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (ev.type === 'skeleton_death') {
          if (deathBurstCount >= maxDeathBatch) continue;
          deathBurstCount++;
          const idx = deathCursorRef.current % DEATH_POOL_SIZE;
          deathCursorRef.current += 1;
          const s = deathSlotsRef.current[idx];
          s.active = true;
          s.x = ev.x;
          s.z = ev.z;
          s.age = 0;
        } else if (ev.type === 'requiem_revive') {
          // One popped off a planted sword, a beam's tip... rose from no skull
          if (!ev.spawner) recentRevivesRef.current.push({ x: ev.x, z: ev.z, team: ev.team });
        } else if (ev.type === 'heaven_ascension') {
          if (ascendBurstCount >= maxAscendBatch) continue;
          const idx = ascendCursorRef.current % ASCEND_POOL_SIZE;
          ascendCursorRef.current += 1;
          const s = ascendSlotsRef.current[idx];
          s.active = true;
          s.x = ev.x;
          s.z = ev.z;
          // Stagger simultaneous ascensions across frames so they never pop all 22 meshes on frame 0
          s.age = -ascendBurstCount * 0.085;
          ascendBurstCount++;
        }
      }
    });
  }, [session]);

  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    clockRef.current += dt;
    const t = clockRef.current;
    const state = simulation.getState();
    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    // A rematch clears the court: last match's skulls and walls did not just crumble
    if (matchRestarted(lastTickRef.current, state.tick)) {
      slotSkelId.current.fill(0);
      skullWasActive.current.fill(false);
      skullReviveAge.current.fill(-1);
      wallWasActive.current.fill(false);
      wallCrumbleAge.current.fill(-1);
      prevWallLaunchesRef.current.clear();
      recentWallLandingsRef.current.length = 0;
      deathSlotsRef.current.forEach((burst) => (burst.active = false));
      ascendSlotsRef.current.forEach((soul) => (soul.active = false));
    }
    lastTickRef.current = state.tick;

    // ---- 0. Airborne Bone Wall Forward-Launching Skeletons (invulnerable until touchdown) ----
    const recentLandings = recentWallLandingsRef.current;
    for (let i = recentLandings.length - 1; i >= 0; i--) {
      recentLandings[i].ttl -= dt;
      if (recentLandings[i].ttl <= 0) recentLandings.splice(i, 1);
    }
    const prevLaunches = prevWallLaunchesRef.current;
    const seenLaunchIds = new Set<number>();
    let launchCursor = 0;
    for (const b of state.skellyBounces) {
      if (!b.boneWall || b.fizzledAt !== undefined) continue;
      seenLaunchIds.add(b.ballId);
      const lp = boneWallLaunchPose(b, lessAnim, launchPoseRef.current);
      prevLaunches.set(b.ballId, { team: b.team, x: b.x, z: b.z, heading: lp.heading, seed: b.ballId * 1.7 });
      if (launchCursor >= WALL_LAUNCH_POOL_SIZE) continue;
      const lr = wallLaunchRefs.current[launchCursor++];
      if (!lr.root) continue;
      lr.root.visible = true;
      lr.root.position.set(lp.x, 0, lp.z);
      if (lr.shadow) {
        lr.shadow.visible = true;
        lr.shadow.scale.setScalar(1 - Math.min(0.45, lp.lift * 0.3));
      }
      if (lr.ring && lr.ringMat) {
        lr.ring.visible = true;
        lr.ringMat.color.copy(WALL_LAUNCH_TEAM_COLORS[b.team]);
        lr.ringMat.opacity = 0.35 + 0.4 * lp.p;
      }
      if (lr.landingMarker && lr.landingMat) {
        // Faint target ring on the turf where this Bone Wall skeleton will touch down
        lr.landingMarker.visible = lp.p < 0.98;
        lr.landingMarker.position.set(b.x - lp.x, 0.022, b.z - lp.z);
        lr.landingMarker.scale.setScalar(0.65 + 0.35 * lp.p);
        lr.landingMat.color.copy(WALL_LAUNCH_TEAM_COLORS[b.team]);
        lr.landingMat.opacity = 0.25 + 0.35 * lp.p;
      }
      if (lr.aura && lr.auraMat) {
        // Subtle ivory invulnerable air shimmer around the vaulted skeleton
        lr.aura.visible = !lessAnim;
        lr.aura.position.set(0, lp.lift + 0.38 * MINI_SCALE, 0);
        lr.aura.scale.setScalar(0.32 + 0.06 * Math.sin(t * 24 + b.ballId));
        lr.auraMat.opacity = 0.26 * (1 - lp.p * 0.45);
      }
      const fp = lp.pose;
      const sc = Math.max(0.01, fp.pop) * MINI_SCALE;
      if (lr.body) {
        const h = WALL_LAUNCH_PIVOT * (1 - Math.min(1, Math.max(0, (lp.p - 0.6) / 0.4)));
        const cr = Math.cos(fp.roll);
        lr.body.position.set(
          h * Math.sin(fp.roll),
          lp.lift + h - h * cr * Math.cos(fp.pitch),
          -h * cr * Math.sin(fp.pitch),
        );
        lr.body.rotation.set(fp.pitch, lp.heading + fp.spin, fp.roll);
        lr.body.scale.setScalar(sc);
      }
      if (lr.armL) lr.armL.rotation.set(fp.armForwardL, 0, -fp.armSpreadL);
      if (lr.armR) lr.armR.rotation.set(fp.armForwardR, 0, fp.armSpreadR);
      if (lr.legL) lr.legL.rotation.x = fp.legL;
      if (lr.legR) lr.legR.rotation.x = fp.legR;
      if (lr.head) lr.head.rotation.set(fp.headPitch, 0, fp.headTilt);
      if (lr.sword) lr.sword.visible = false;
      if (lr.fastEyes) lr.fastEyes.visible = false;
      if (lr.ghostEyes) lr.ghostEyes.visible = false;
      if (lr.speedLines) lr.speedLines.visible = false;
      if (lr.fingersL) {
        lr.fingersL.visible = true;
        lr.fingersL.rotation.x = fp.curlL * 1.2;
      }
      if (lr.fingersR) {
        lr.fingersR.visible = true;
        lr.fingersR.rotation.x = fp.curlR * 1.2;
      }
    }
    for (let k = launchCursor; k < WALL_LAUNCH_POOL_SIZE; k++) {
      const lr = wallLaunchRefs.current[k];
      if (lr.root) lr.root.visible = false;
    }
    for (const [id, prev] of prevLaunches) {
      if (seenLaunchIds.has(id)) continue;
      prevLaunches.delete(id);
      if (state.status === 'playing') {
        recentLandings.push({ ...prev, ttl: 0.12 });
      }
    }

    // ---- 1. Active Mini Skeletons ----
    for (let slot = 0; slot < SKEL_SLOT_COUNT; slot++) {
      const r = skelRefs.current[slot];
      const skel = state.skeletons[slot];
      if (!r.root || !skel) continue;

      r.root.visible = skel.active;
      if (!skel.active) continue;

      // A fresh Q Skeleton whose ball was drawn rolling (or flying its knock-back arc): its rider hops off
      // where it came down (render only; the sim Skeleton is already running from the burst spot and
      // never waits for this). A Soul Siphon's ball cracked open where Demzo grabbed it, a Solar Wind's
      // where it burned: its skeleton pops out right there on the turf, no ball top to drop from.
      const drop = skelDrops.current[slot];
      if (slotSkelId.current[slot] !== skel.id) {
        slotSkelId.current[slot] = skel.id;
        requiemFade.current[slot] = 0;
        drop.age = -1;
        drop.fromBall = false;
        drop.clash = false;
        const ball = skel.sourceSlot === 'q' && skel.sourceProjId > 0 ? ballTracker.get(skel.sourceProjId) : undefined;
        if (ball) {
          // (a rider steps off its ball's top, about 0.75 up; a clash's skeleton is already down: no drop)
          const start = skeletonLandingStart(ball, landStartRef.current);
          drop.age = 0;
          drop.fromBall = true;
          drop.clash = start.clash;
          drop.gapX = start.x - skel.x;
          drop.gapZ = start.z - skel.z;
          drop.lift = start.lift;
          // drop.flyAge = start.flyAge; (projectile clashing disabled)
          drop.heading = ball.heading;
          drop.stride = ball.stride;
          drop.seed = ball.id * 1.7;
        } else if (skel.sourceSlot === 'w') {
          // Touchdown out of a Bone Wall forward launch: squash-stretch onto the turf and draw sword
          const landIdx = recentLandings.findIndex(
            (rl) => rl.team === skel.ownerTeam && Math.hypot(rl.x - skel.x, rl.z - skel.z) < 0.65,
          );
          if (landIdx >= 0) {
            const rl = recentLandings.splice(landIdx, 1)[0];
            drop.age = 0;
            drop.fromBall = true;
            drop.clash = true;
            drop.gapX = rl.x - skel.x;
            drop.gapZ = rl.z - skel.z;
            drop.lift = 0;
            drop.heading = rl.heading;
            drop.stride = 0;
            drop.seed = rl.seed;
          }
        }
      }
      const df = drop.age >= 0 && !drop.clash ? dropOffFrame(drop.age, drop.lift, dropFrameRef.current) : null;
      const dropping = df !== null && !df.done;
      const lf = drop.age >= 0 && drop.clash ? clashLandingFrame(drop.age, drop.lift, landFrameRef.current) : null;
      const landing = lf !== null && !lf.done;
      // How much of its pop out of the cracked ball is left (the ball's heading easing into its run)
      const air = landing ? lf.air : 0;
      // (projectile clashing disabled) The airborne pose a clash's skeleton landed out of:
      // const flying = landing ? flyingSkeletonPose(drop.flyAge + drop.age, 1, drop.seed, lessAnim, flyPoseRef.current) : null;
      const ride = dropping ? df.ride : 0;
      const rider = dropping ? riderPose(t, drop.stride + drop.age * 34, drop.seed, lessAnim, riderPoseRef.current) : null;
      if (drop.age >= 0) drop.age = dropping || landing ? drop.age + dt : -1;

      const owner = state.fighters[ownerSlotOf(skel)];
      // Sped up by his Requiem (REQUIEM_SKELETON_SPEED_MULT, its linger too): the shared teal glow, below
      const glow = requiemSkeletonGlow(owner, requiemGlow.current);
      const boosted = glow.boosted;
      // Its look (eye fire, streaks, halo, eager pose) fades in and out with the boost, never popping
      const fx = stepRequiemFade(requiemFade.current[slot], boosted, dt);
      requiemFade.current[slot] = fx;
      // Inside its target's Solar Wind it crawls (85% slower): a slow, straining stride
      const foe = state.fighters[skel.targetSlot ?? (skel.ownerTeam === 0 ? 1 : 0)];
      const inWind =
        foe.sunWindArmed && foe.hp > 0 && Math.hypot(skel.x - foe.x, skel.z - foe.z) <= SOLAR_WIND_RADIUS;
      // A dropped-off rider is already full size: no pop-in
      const pop = drop.fromBall ? 1 : popScale(Math.min(1, skel.age / 0.25));
      // (its stride keeps time with how fast it really walks)
      const strideRate = (boosted ? 22 : 11.5) * (inWind ? 0.3 : 1);
      stridePhase.current[slot] = (stridePhase.current[slot] + dt * strideRate) % (Math.PI * 200);
      const runPhase = stridePhase.current[slot] + slot * 1.7;
      const running = !skel.latched;
      const hop = lessAnim || !running ? 0 : Math.abs(Math.sin(runPhase)) * (0.055 + 0.035 * fx);

      if (dropping) {
        r.root.position.set(skel.x + drop.gapX * df.offset, 0, skel.z + drop.gapZ * df.offset);
      } else if (landing) {
        r.root.position.set(skel.x + drop.gapX * lf.offset, 0, skel.z + drop.gapZ * lf.offset);
      } else {
        r.root.position.set(skel.x, 0, skel.z);
      }

      if (r.body) {
        const runYaw = Math.atan2(skel.dirX, skel.dirZ);
        const runLean = running ? (inWind ? 0.32 : 0.14 + 0.1 * fx) : 0.06;
        const s = Math.max(0.01, pop) * MINI_SCALE * (skel.sizeMult ?? 1);
        if (dropping && rider) {
          r.body.position.y = df.lift + rider.bob * ride + hop * (1 - ride);
          r.body.rotation.set(runLean + (rider.lean - runLean) * ride, lerpYaw(drop.heading, runYaw, 1 - ride), rider.tilt * ride);
          r.body.scale.set(s, s * df.squash, s);
        } else if (landing) {
          // Popped out on the turf: squash-stretch on its feet, the ball's heading easing into its run
          r.body.position.y = lf.lift + hop * (1 - air);
          r.body.rotation.set(runLean, lerpYaw(drop.heading, runYaw, 1 - air), 0);
          r.body.scale.set(s * lf.squashXZ, s * lf.squashY, s * lf.squashXZ);
          // (projectile clashing disabled) A clash's flight's pitch, tumble and twist eased into its run:
          // r.body.rotation.set(
          //   runLean + (flying.pitch - runLean) * air,
          //   lerpYaw(drop.heading + flying.spin, runYaw, 1 - air),
          //   flying.roll * air,
          // );
        } else {
          r.body.position.y = hop;
          r.body.rotation.set(runLean, runYaw, 0);
          r.body.scale.setScalar(s);
        }
      }

      const legSwing = running && !lessAnim ? Math.sin(runPhase) * (0.78 + 0.27 * fx) : 0;
      // (projectile clashing disabled: a clash's flying legs, `flying.legL * air + legSwing * (1 - air)`
      // and `flying.legR * air - legSwing * (1 - air)`, no longer blend in here or on the arms and hands)
      if (r.legL) {
        r.legL.rotation.x = rider ? rider.legL * ride + legSwing * (1 - ride) : legSwing;
      }
      if (r.legR) {
        r.legR.rotation.x = rider ? rider.legR * ride - legSwing * (1 - ride) : -legSwing;
      }
      if (r.armL) {
        const runX = -legSwing * 0.85 - 0.2;
        if (rider) {
          r.armL.rotation.x = rider.armForwardL * ride + runX * (1 - ride);
          r.armL.rotation.z = -rider.armSpreadL * ride + MINI_ARM_L_REST_Z * (1 - ride);
        // } else if (flying) {
        //   r.armL.rotation.x = flying.armForwardL * air + runX * (1 - air);
        //   r.armL.rotation.z = -flying.armSpreadL * air + MINI_ARM_L_REST_Z * (1 - air);
        } else {
          r.armL.rotation.x = runX;
          r.armL.rotation.z = MINI_ARM_L_REST_Z;
        }
      }

      const slashP = skel.swingAnimTimer > 0 ? 1 - skel.swingAnimTimer / SKELETON_SWING_ANIM_SEC : -1;
      if (r.armR) {
        if (slashP >= 0) {
          // Overhead windup -> sharp downward sword chop
          const chop = slashP < 0.25 ? -1.9 * (slashP / 0.25) : -1.9 + 2.75 * Math.min(1, (slashP - 0.25) / 0.45);
          r.armR.rotation.x = chop;
          r.armR.rotation.z = 0.18;
        } else {
          const runX = legSwing * 0.7 - (0.45 + 0.3 * fx);
          if (rider) {
            r.armR.rotation.x = rider.armForwardR * ride + runX * (1 - ride);
            r.armR.rotation.z = rider.armSpreadR * ride + MINI_ARM_R_REST_Z * (1 - ride);
          // } else if (flying) {
          //   r.armR.rotation.x = flying.armForwardR * air + runX * (1 - air);
          //   r.armR.rotation.z = flying.armSpreadR * air + MINI_ARM_R_REST_Z * (1 - air);
          } else {
            r.armR.rotation.x = runX;
            r.armR.rotation.z = MINI_ARM_R_REST_Z;
          }
        }
      }
      // The rider's open hands close on a sword drawn on the way down (a cracked-open ball's, as it pops out)
      if (r.sword) {
        r.sword.scale.setScalar(dropping ? Math.max(0.001, df.sword) : landing ? Math.max(0.001, lf.sword) : 1);
      }
      const openHands = rider !== null && ride > 0.35;
      // (projectile clashing disabled) `|| (flying !== null && air > 0.35)`, curling `flying.curlL / curlR`
      if (r.fingersL) {
        r.fingersL.visible = openHands;
        if (rider) r.fingersL.rotation.x = rider.curlL * 1.2;
      }
      if (r.fingersR) {
        r.fingersR.visible = openHands;
        if (rider) r.fingersR.rotation.x = rider.curlR * 1.2;
      }

      if (r.slashArc && r.slashMat) {
        const showSlash = slashP >= 0.18 && slashP <= 0.85;
        r.slashArc.visible = showSlash;
        if (showSlash) {
          const sp = (slashP - 0.18) / 0.67;
          r.slashArc.rotation.z = -0.35 + sp * 0.7;
          r.slashArc.scale.setScalar(0.85 + sp * 0.35);
          r.slashMat.opacity = (1 - sp) * 0.9;
        }
      }

      if (r.head) {
        r.head.rotation.z = lessAnim ? 0 : Math.sin(runPhase * 0.5) * 0.09;
        r.head.rotation.x = -0.1 * fx;
      }

      // Eyes: purple for the second (last) life, else cyan fire while the Requiem buff is on (it gutters
      // out as the boost fades, the streaks drawing in)
      if (r.fastEyes) {
        r.fastEyes.visible = fx > 0.01 && !skel.revived;
        if (r.fastEyes.visible) r.fastEyes.scale.setScalar(fx);
      }
      if (r.ghostEyes) r.ghostEyes.visible = skel.revived;
      if (r.speedLines) {
        r.speedLines.visible = fx > 0.01 && !lessAnim;
        if (r.speedLines.visible) {
          r.speedLines.position.z = -0.32 - Math.sin(t * 28 + slot) * 0.06;
          r.speedLines.scale.set(fx, fx, fx);
        }
      }

      if (r.reviveAura && r.reviveMat) {
        const showRevive = skel.revived && skel.age < 0.7;
        r.reviveAura.visible = showRevive;
        if (showRevive) {
          const rp = skel.age / 0.7;
          r.reviveAura.position.y = 0.15 + rp * 0.65;
          r.reviveAura.scale.setScalar(0.75 + rp * 0.6);
          r.reviveMat.opacity = (1 - rp) * 0.75;
        }
      }

      if (r.ringMat) {
        r.ringMat.opacity = 0.65 + 0.25 * fx;
      }

      // Requiem's speed glow: the same teal halo his boosted Skeleton Ball and shots wear, popping a
      // ring as Requiem comes on (its teal speed streaks are the model's speedLines, above), fading out
      // once Requiem is over
      const glowSize = MINI_SCALE * (skel.sizeMult ?? 1);
      drawRequiemBoostFx(r.requiem, {
        level: fx,
        pop: requiemBoostPop(glow.since),
        y: (r.body?.position.y ?? 0) + 0.55 * glowSize,
        rx: 0.42 * glowSize,
        ry: 0.62 * glowSize,
        rz: 0.42 * glowSize,
        strength: 0.3,
        // Its streaks are the model's own speedLines: no shot trail behind a running skeleton
        heading: 0,
        speed: 0,
        t,
        phase: slot * 1.7,
        lessAnim,
      });
    }

    // ---- 2. Persistent Skull Markers (0.5s burying transition, idle skull, crimson-orange burning, purple revive flare) ----
    for (let slot = 0; slot < SKULL_SLOT_COUNT; slot++) {
      const r = skullRefs.current[slot];
      const sk = state.skulls[slot];
      if (!r.root || !sk) continue;

      if (skullWasActive.current[slot] && !sk.active) {
        const lastX = skullLastPos.current[slot][0];
        const lastZ = skullLastPos.current[slot][1];
        const revIdx = recentRevivesRef.current.findIndex(
          (rv) => rv.team === sk.ownerTeam && Math.hypot(rv.x - lastX, rv.z - lastZ) < 0.4,
        );
        if (revIdx >= 0) {
          recentRevivesRef.current.splice(revIdx, 1);
          skullReviveAge.current[slot] = 0;
        } else {
          skullReviveAge.current[slot] = -1;
        }
      }
      skullWasActive.current[slot] = sk.active;
      if (sk.active) {
        skullLastPos.current[slot][0] = sk.x;
        skullLastPos.current[slot][1] = sk.z;
        skullReviveAge.current[slot] = -1;
      }

      const reviving = skullReviveAge.current[slot] >= 0 && skullReviveAge.current[slot] < SKULL_REVIVE_SEC;
      r.root.visible = sk.active || reviving;
      if (!r.root.visible) continue;

      r.root.position.set(skullLastPos.current[slot][0], 0, skullLastPos.current[slot][1]);
      if (r.skull) r.skull.visible = sk.active;
      if (r.reviveGroup) r.reviveGroup.visible = reviving;

      if (reviving) {
        if (r.buryGroup) r.buryGroup.visible = false;
        if (r.buryMound) r.buryMound.visible = false;
        if (r.burnGroup) r.burnGroup.visible = false;
        for (const p of r.buryPuffs) if (p) p.visible = false;
        skullReviveAge.current[slot] += dt;
        const p = Math.min(1, skullReviveAge.current[slot] / SKULL_REVIVE_SEC);
        if (r.reviveRing && r.reviveRingMat) {
          r.reviveRing.position.y = 0.05 + p * 0.75;
          r.reviveRing.scale.setScalar(0.65 + p * 1.15);
          r.reviveRingMat.opacity = (1 - p) * 0.9;
        }
        if (r.reviveBeamMat) {
          r.reviveBeamMat.opacity = (1 - p) * 0.52;
        }
        if (r.ringMat) r.ringMat.opacity = (1 - p) * 0.65;
        if (r.discMat) r.discMat.opacity = (1 - p) * 0.3;
        continue;
      }

      const transitioning = sk.state === 'transitioning';
      const burning = sk.state === 'burning';
      // Bounced (every drop: off a skeleton killed or crumbled where it stood, or off the back wall a
      // Skeleton Ball shattered on): a lone skull, no skeleton body to bury
      const bounced = sk.airSec > 0;

      if (transitioning && sk.airTimer > 0) {
        // Still in the air: a tumbling skull on a render-only arc (skullArcPose) from where it took off
        // (launchX, launchZ: its fallen skeleton, or the back wall) down to its landing spot (the sim's
        // x, z), its sideways scatter included, peaking in proportion to that flight (a 2-3 unit hop off
        // a skeleton stays low, a 4-5 unit back-wall ricochet flies high); a faint shadow grows where it
        // lands
        const arc = skullArcPose(sk, skullArc);
        const p = arc.p;
        if (r.buryGroup) r.buryGroup.visible = false;
        if (r.buryMound) r.buryMound.visible = false;
        for (const puff of r.buryPuffs) if (puff) puff.visible = false;
        if (r.burnGroup) r.burnGroup.visible = false;
        if (r.crackleGroup) r.crackleGroup.visible = false;
        if (r.skull) {
          r.skull.position.set(arc.dx, 0.56 + arc.lift, arc.dz);
          r.skull.rotation.set(lessAnim ? 0 : p * Math.PI * 3 * Math.sign(sk.z - sk.launchZ || 1), Math.atan2(sk.dirX, sk.dirZ), 0);
          r.skull.scale.setScalar(1);
        }
        if (r.craniumMat) {
          r.craniumMat.color.copy(SKULL_IVORY);
          r.craniumMat.emissive.copy(SKULL_GOLD_EMISSIVE);
          r.craniumMat.emissiveIntensity = 0.12;
        }
        if (r.jawMat) {
          r.jawMat.color.copy(SKULL_JAW_IVORY);
          r.jawMat.emissive.copy(SKULL_JAW_GOLD_EMISSIVE);
          r.jawMat.emissiveIntensity = 0.1;
        }
        if (r.ringMat) r.ringMat.opacity = 0;
        if (r.discMat) {
          r.discMat.color.copy(SKULL_DISC_GOLD);
          r.discMat.opacity = 0.16 * p;
        }
        for (const sp of r.sparks) if (sp) sp.visible = false;
        continue;
      }

      if (transitioning) {
        // 0.5s burying/sinking transition: torso sinks into the ground with brief dirt/dust puffs
        // while the skull settles smoothly down onto the court surface (a bounced skull has no torso:
        // it just thuds down in its dust).
        const p = Math.min(1, Math.max(0, 1 - sk.transitionTimer / SKULL_TRANSITION_SEC));
        const sink = p * p * (3 - 2 * p);
        const facingYaw = Math.atan2(sk.dirX, sk.dirZ);

        if (r.buryGroup) {
          r.buryGroup.visible = !bounced && p < 0.96;
          r.buryGroup.position.y = -0.58 * sink;
          r.buryGroup.rotation.y = facingYaw;
          r.buryGroup.rotation.z = lessAnim ? 0 : Math.sin(p * Math.PI * 5) * 0.14 * (1 - p);
        }
        if (r.buryMound) {
          r.buryMound.visible = true;
          const moundSwell = Math.sin(p * Math.PI) * 0.35 + (1 - p) * 0.25;
          r.buryMound.scale.set(0.36 + moundSwell * 0.22, 0.06 + moundSwell * 0.12, 0.36 + moundSwell * 0.22);
        }
        for (let pi = 0; pi < BURY_PUFF_COUNT; pi++) {
          const puff = r.buryPuffs[pi];
          const pMat = r.buryPuffMats[pi];
          if (!puff || !pMat) continue;
          const localP = (p - pi * 0.06) / 0.72;
          const showPuff = !lessAnim && localP > 0 && localP < 1;
          puff.visible = showPuff;
          if (showPuff) {
            const a = (pi / BURY_PUFF_COUNT) * Math.PI * 2 + slot * 0.9;
            const rad = 0.14 + localP * 0.38;
            puff.position.set(Math.cos(a) * rad, 0.06 + Math.sin(localP * Math.PI) * 0.24, Math.sin(a) * rad);
            puff.scale.setScalar(0.055 + Math.sin(localP * Math.PI) * 0.065);
            pMat.opacity = (1 - localP) * 0.7;
          }
        }
        if (r.burnGroup) r.burnGroup.visible = false;
        if (r.crackleGroup) r.crackleGroup.visible = false;
        if (r.skull) {
          r.skull.position.set(0, 0.56 * (1 - sink) + 0.19 * sink, 0);
          r.skull.rotation.y = facingYaw;
          r.skull.rotation.x = -0.22 * sink;
          r.skull.rotation.z = 0;
          r.skull.scale.setScalar(1);
        }
        if (r.craniumMat) {
          r.craniumMat.color.copy(SKULL_IVORY);
          r.craniumMat.emissive.copy(SKULL_GOLD_EMISSIVE);
          r.craniumMat.emissiveIntensity = 0.22 * sink;
        }
        if (r.jawMat) {
          r.jawMat.color.copy(SKULL_JAW_IVORY);
          r.jawMat.emissive.copy(SKULL_JAW_GOLD_EMISSIVE);
          r.jawMat.emissiveIntensity = 0.18 * sink;
        }
        if (r.ringMat) {
          r.ringMat.color.copy(SKULL_RING_GOLD);
          r.ringMat.opacity = 0.65 * sink;
        }
        if (r.discMat) {
          r.discMat.color.copy(SKULL_DISC_GOLD);
          r.discMat.opacity = 0.22 * sink;
        }
        for (const sp of r.sparks) if (sp) sp.visible = false;
        continue;
      }

      if (r.buryGroup) r.buryGroup.visible = false;
      if (r.buryMound) r.buryMound.visible = false;
      for (const p of r.buryPuffs) if (p) p.visible = false;

      const pop = popScale(Math.min(1, Math.max(0, sk.age - sk.airSec - SKULL_TRANSITION_SEC) / 0.18));
      const bob = lessAnim ? 0 : Math.sin(t * (burning ? 14 : 3.4) + slot * 1.1) * (burning ? 0.02 : 0.03);
      if (r.skull) {
        r.skull.position.set(0, 0.19 + bob, 0);
        r.skull.rotation.x = -0.22;
        r.skull.rotation.y = (sk.ownerTeam === 0 ? Math.PI : 0) + Math.sin(t * 1.4 + slot) * 0.16;
        r.skull.rotation.z = 0;
        r.skull.scale.setScalar(Math.max(0.01, pop));
      }

      if (burning) {
        // Pulsing/shifting crimson-to-orange burn effect while state === 'burning'
        const burnFrac = Math.min(1, Math.max(0, sk.burnTimer / SKULL_BURN_SEC));
        const wave = lessAnim ? 0.5 : 0.5 + 0.5 * Math.sin(t * 20 + slot * 1.3);
        const altWave = lessAnim ? 0.5 : 0.5 + 0.5 * Math.sin(t * 26 + slot * 2.1 + 1.4);
        BURN_WORK.lerpColors(BURN_CRIMSON, BURN_ORANGE, wave);
        BURN_BASE_WORK.lerpColors(SKULL_IVORY, BURN_CHARRED, burnFrac * 0.52);

        if (r.craniumMat) {
          r.craniumMat.color.copy(BURN_BASE_WORK);
          r.craniumMat.emissive.copy(BURN_WORK);
          r.craniumMat.emissiveIntensity = 0.9 + burnFrac * 1.5 + wave * 0.55;
        }
        if (r.jawMat) {
          r.jawMat.color.copy(BURN_BASE_WORK);
          r.jawMat.emissive.copy(BURN_WORK);
          r.jawMat.emissiveIntensity = 0.8 + burnFrac * 1.4 + altWave * 0.5;
        }
        if (r.ringMat) {
          r.ringMat.color.copy(BURN_WORK);
          r.ringMat.opacity = 0.78 + wave * 0.22;
        }
        if (r.discMat) {
          r.discMat.color.copy(BURN_WORK);
          r.discMat.opacity = 0.34 + burnFrac * 0.25 + wave * 0.1;
        }
        if (r.burnGroup) {
          r.burnGroup.visible = true;
          const pulse = 0.82 + burnFrac * 0.45 + (lessAnim ? 0 : Math.sin(t * 24 + slot) * 0.12);
          r.burnGroup.scale.set(pulse, pulse * (0.95 + burnFrac * 0.45), pulse);
          r.burnGroup.rotation.y = lessAnim ? 0 : t * 2.4 + slot;
        }
        for (let fi = 0; fi < r.burnFlameMats.length; fi++) {
          const fm = r.burnFlameMats[fi];
          if (!fm) continue;
          const mix = fi % 2 === 0 ? wave : 1 - wave;
          fm.color.lerpColors(BURN_CRIMSON, BURN_ORANGE, mix);
          fm.opacity = 0.68 + burnFrac * 0.28;
        }
      } else {
        if (r.burnGroup) r.burnGroup.visible = false;
        if (r.craniumMat) {
          r.craniumMat.color.copy(SKULL_IVORY);
          r.craniumMat.emissive.copy(SKULL_GOLD_EMISSIVE);
          r.craniumMat.emissiveIntensity = 0.22;
        }
        if (r.jawMat) {
          r.jawMat.color.copy(SKULL_JAW_IVORY);
          r.jawMat.emissive.copy(SKULL_JAW_GOLD_EMISSIVE);
          r.jawMat.emissiveIntensity = 0.18;
        }
        if (r.ringMat) {
          r.ringMat.color.copy(SKULL_RING_GOLD);
          r.ringMat.opacity = 0.72 + Math.sin(t * 5 + slot) * 0.16;
        }
        if (r.discMat) {
          r.discMat.color.copy(SKULL_DISC_GOLD);
          r.discMat.opacity = 0.24 + Math.sin(t * 5 + slot) * 0.06;
        }
      }

      // Expiry warning (last SKULL_WARNING_SEC of its lifespan): a crackle-and-shake burst on every
      // 1s beat, the last one stronger. Render-only: the shake moves the skull mesh inside its marker,
      // never the sim's (x, z), and comes straight from the remaining lifespan.
      const warn = skullWarningPulse(sk.lifeTimer);
      const burst = warn.envelope * (warn.final ? SKULL_FINAL_BEAT_MULT : 1);
      if (warn.beat >= 0) {
        // Between beats the soul glow dims toward the end
        const fade = 0.55 + 0.45 * Math.min(1, Math.max(0, sk.lifeTimer / SKULL_WARNING_SEC));
        if (r.ringMat) r.ringMat.opacity *= fade;
        if (r.discMat) r.discMat.opacity *= fade;
      }
      if (r.skull && burst > 0 && !lessAnim) {
        r.skull.position.x = Math.sin(t * 97 + slot * 1.3) * SKULL_SHAKE_AMP * burst;
        r.skull.position.z = Math.cos(t * 83 + slot * 1.7) * SKULL_SHAKE_AMP * 0.8 * burst;
        r.skull.rotation.z = Math.sin(t * 71 + slot) * SKULL_WOBBLE_RAD * burst;
      }
      if (burst > 0) {
        CRACKLE_WORK.copy(r.craniumMat?.emissive ?? SKULL_GOLD_EMISSIVE).lerp(CRACKLE_GLOW, Math.min(1, warn.envelope));
        if (r.craniumMat) {
          r.craniumMat.emissive.copy(CRACKLE_WORK);
          r.craniumMat.emissiveIntensity += 1.6 * burst;
        }
        if (r.jawMat) r.jawMat.emissiveIntensity += 0.9 * burst;
      }
      if (r.crackleGroup) {
        r.crackleGroup.visible = burst > 0;
        if (burst > 0) {
          for (const cm of r.crackMats) if (cm) cm.opacity = Math.min(1, 0.35 + 0.65 * warn.envelope);
          for (let si = 0; si < r.crackleSparks.length; si++) {
            const spark = r.crackleSparks[si];
            if (!spark) continue;
            spark.visible = !lessAnim;
            if (!spark.visible) continue;
            const a = (si / CRACKLE_SPARK_COUNT) * Math.PI * 2 + warn.beat * 0.9 + slot;
            const out = 0.16 + (1 - warn.envelope) * (warn.final ? 0.34 : 0.26);
            spark.position.set(Math.cos(a) * out, 0.04 + Math.sin(a * 2.3) * 0.05 + (1 - warn.envelope) * 0.12, Math.sin(a) * out);
            spark.scale.setScalar(0.035 * warn.envelope * (warn.final ? 1.3 : 1));
          }
        }
      }

      for (let i = 0; i < r.sparks.length; i++) {
        const sp = r.sparks[i];
        if (!sp) continue;
        sp.visible = !lessAnim && !burning;
        if (!sp.visible) continue;
        const p = (t * 0.8 + i / 3 + slot * 0.2) % 1;
        const a = (i / 3) * Math.PI * 2 + t * 1.6;
        sp.position.set(Math.cos(a) * 0.26, 0.08 + p * 0.42, Math.sin(a) * 0.26);
        sp.scale.setScalar(Math.sin(p * Math.PI) * 0.042);
      }
    }
    if (recentRevivesRef.current.length > 0) recentRevivesRef.current.length = 0;

    // ---- 3. Bone Walls (pop-up, 1st-hit crack/chip, 2nd-hit/timeout crumble) ----
    for (let slot = 0; slot < WALL_SLOT_COUNT; slot++) {
      const r = wallRefs.current[slot];
      const wall = state.boneWalls[slot];
      if (!r.root || !wall) continue;

      if (wallWasActive.current[slot] && !wall.active) {
        wallCrumbleAge.current[slot] = 0;
      }
      wallWasActive.current[slot] = wall.active;
      if (wall.active) {
        wallLastPos.current[slot][0] = wall.x;
        wallLastPos.current[slot][1] = wall.z;
        wallLastTeam.current[slot] = wall.ownerTeam;
        wallCrumbleAge.current[slot] = -1;
      }

      const crumbling = wallCrumbleAge.current[slot] >= 0 && wallCrumbleAge.current[slot] < WALL_CRUMBLE_SEC;
      r.root.visible = wall.active || crumbling;
      if (!r.root.visible) continue;

      r.root.position.set(wallLastPos.current[slot][0], 0, wallLastPos.current[slot][1]);
      r.root.scale.x = wall.halfWidth / WALL_MODEL_HALF_WIDTH;
      if (r.liveGroup) r.liveGroup.visible = wall.active;
      if (r.crumbleGroup) r.crumbleGroup.visible = crumbling;

      if (crumbling) {
        wallCrumbleAge.current[slot] += dt;
        const p = Math.min(1, wallCrumbleAge.current[slot] / WALL_CRUMBLE_SEC);
        // Shards burst slightly forward toward the enemy as the wall launches its skeleton(s) forward
        const forwardZ = wallLastTeam.current[slot] === 0 ? -1 : 1;
        for (let i = 0; i < WALL_CRUMBLE_SHARDS; i++) {
          const sh = r.shards[i];
          const mat = r.shardMats[i];
          if (!sh || !mat) continue;
          const side = (i - (WALL_CRUMBLE_SHARDS - 1) / 2) * 0.28;
          const vz = forwardZ * (0.65 + (i % 3) * 0.28) + (i % 2 === 0 ? 0.18 : -0.18);
          const yArc = Math.max(0.05, 0.48 + p * 1.05 - p * p * 2.2);
          sh.position.set(side * (1 + p * 0.85), yArc, vz * p);
          sh.rotation.set(p * 7 * (i % 2 ? 1 : -1), p * 5, i * 0.8 + p * 6);
          sh.scale.setScalar(Math.max(0.01, 1 - p * 0.55));
          mat.opacity = 1 - p * p;
        }
        continue;
      }

      const pop = popScale(Math.min(1, wall.age / 0.22));
      const shudder = wall.hitFlashTimer > 0 ? Math.sin(wall.hitFlashTimer * 85) * 0.06 : 0;
      const hitsRatio = Math.max(0, Math.min(1, wall.hitsLeft / Math.max(1, wall.maxHits)));
      const damaged = hitsRatio < 0.75;
      const heavilyDamaged = hitsRatio <= 0.5;
      // Burning: a Hellfire column in contact (ignited) or the lingering burn once it has passed
      const wallBurning = wall.hellfireBurnTimer > 0 || wall.hellfireIgnited;
      if (r.fireGroup) {
        const burning = wallBurning;
        r.fireGroup.visible = burning;
        if (burning) {
          r.fireGroup.rotation.y = lessAnim ? 0 : t * 1.2 + slot;
          const pulse = lessAnim ? 1 : 1 + Math.sin(t * 11 + slot) * 0.08;
          r.fireGroup.scale.set(pulse, pulse, pulse);
        }
      }
      if (r.liveGroup) {
        r.liveGroup.position.x = shudder;
        r.liveGroup.scale.set(1, Math.max(0.05, pop), 1);
      }
      // Ink splashed on the Bone Wall: every stain grows larger and glossier with each stack
      const wallInk = wall.active ? wall.inkStacks : 0;
      const wallInkFrac = inkStackFraction(wallInk);
      for (let bi = 0; bi < WALL_INK_STAINS.length; bi++) {
        const blob = r.inkBlobs[bi];
        const bMat = r.inkBlobMats[bi];
        if (!blob) continue;
        const sm = boneWallInkStainMetrics(wallInk, bi);
        if (!sm.visible) {
          blob.visible = false;
          r.inkBlobPops[bi] = 0;
          continue;
        }
        r.inkBlobPops[bi] = Math.min(1, r.inkBlobPops[bi] + dt * 7.5);
        const p = r.inkBlobPops[bi];
        const blobPop = p < 1 ? 0.35 + p * (0.65 + Math.sin(p * Math.PI) * 0.25) : 1;
        const stain = WALL_INK_STAINS[bi];
        blob.visible = true;
        blob.scale.set(
          stain[4] * sm.scaleX * blobPop,
          stain[5] * sm.scaleY * blobPop,
          stain[6] * sm.scaleZ * blobPop,
        );
        if (bMat) bMat.emissiveIntensity = sm.emissiveIntensity;
      }
      const baseMetrics = boneWallInkBaseMetrics(wallInk);
      if (r.inkBasePuddle && r.inkBaseMat) {
        r.inkBasePuddle.visible = baseMetrics.visible;
        if (baseMetrics.visible) {
          r.inkBasePuddle.scale.set(baseMetrics.scaleX, baseMetrics.scaleZ, 1);
          r.inkBaseMat.opacity = baseMetrics.opacity;
        }
      }
      for (let di = 0; di < WALL_INK_DRIPS.length; di++) {
        const drip = r.inkDrips[di];
        if (!drip) continue;
        if (di >= baseMetrics.dripCount) {
          drip.visible = false;
          continue;
        }
        const [dx, dy] = WALL_INK_DRIPS[di];
        const curveZ = (0.22 - (Math.abs(dx) / 1.0) * 0.16) * (wall.ownerTeam === 0 ? -1 : 1);
        const speed = lessAnim ? 0.32 : 0.56 + (di % 2) * 0.16 + wallInkFrac * 0.22;
        const dp = (t * speed + di * 0.29) % 1;
        const ds = (0.028 + wallInkFrac * 0.018) * (1 - dp * 0.5);
        drip.visible = true;
        drip.position.set(dx, dy - dp * dp * 0.44, curveZ + (wall.ownerTeam === 0 ? -0.11 : 0.11));
        drip.scale.set(ds, ds * (1.4 + dp * 0.8), ds);
      }
      for (let b = 0; b < WALL_BONE_XS.length; b++) {
        const bone = r.bones[b];
        const cap = r.topCaps[b];
        const crack = r.cracks[b];
        const chipped = heavilyDamaged && (b === 1 || b === 3);
        if (bone) {
          bone.rotation.z = (b - 2) * 0.045 + (damaged ? (b % 2 === 0 ? 0.08 : -0.11) : 0);
        }
        if (cap) {
          cap.visible = !chipped;
        }
        if (crack) {
          crack.visible = damaged;
        }
      }
    }

    // ---- 4. Skeleton Death Bone-Scatter Bursts ----
    for (let i = 0; i < DEATH_POOL_SIZE; i++) {
      const s = deathSlotsRef.current[i];
      const g = deathGroupRefs.current[i];
      if (!g) continue;
      if (!s.active) {
        g.visible = false;
        continue;
      }
      s.age += dt;
      if (s.age >= SKEL_DEATH_SEC) {
        s.active = false;
        g.visible = false;
        continue;
      }
      g.visible = true;
      g.position.set(s.x, 0, s.z);
      const p = s.age / SKEL_DEATH_SEC;
      for (let k = 0; k < SKEL_DEATH_SHARDS; k++) {
        const mesh = deathShardRefs.current[i][k];
        const mat = deathMatRefs.current[i][k];
        if (!mesh || !mat) continue;
        const a = (k / SKEL_DEATH_SHARDS) * Math.PI * 2 + 0.4;
        const rad = 0.1 + p * 0.58;
        const y = Math.max(0.05, 0.28 + p * 0.85 - p * p * 1.65);
        mesh.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
        mesh.rotation.set(p * 9, a, p * 7);
        mat.opacity = 1 - p;
      }
    }

    // ---- 5. Heaven Ascension Winged Spirit Silhouettes ----
    for (let i = 0; i < ASCEND_POOL_SIZE; i++) {
      const s = ascendSlotsRef.current[i];
      const r = ascendRefs.current[i];
      if (!r.root) continue;
      if (!s.active) {
        r.root.visible = false;
        continue;
      }
      s.age += dt;
      if (s.age < 0) {
        r.root.visible = false;
        continue;
      }
      if (s.age >= ASCEND_SEC) {
        s.active = false;
        r.root.visible = false;
        continue;
      }
      r.root.visible = true;
      r.root.position.set(s.x, 0, s.z);
      const p = s.age / ASCEND_SEC;
      const fade = p < 0.16 ? p / 0.16 : 1 - Math.max(0, (p - 0.52) / 0.48);

      if (r.spirit) {
        r.spirit.position.y = 0.34 + p * 2.35;
        r.spirit.position.x = Math.sin(p * Math.PI * 2 + i) * 0.08;
        r.spirit.scale.setScalar(0.78 + p * 0.18);
      }
      const flap = lessAnim ? 0.25 : Math.sin(s.age * 16) * 0.48;
      if (r.wingL) r.wingL.rotation.y = -0.25 - flap;
      if (r.wingR) r.wingR.rotation.y = 0.25 + flap;

      if (r.beamMat) r.beamMat.opacity = fade * 0.26;
      if (r.ringMat) r.ringMat.opacity = (1 - p) * 0.72;
      if (r.haloMat) r.haloMat.opacity = fade * 0.95;
      for (const m of r.spiritMats) {
        if (m) m.opacity = fade * 0.88;
      }
      for (let k = 0; k < r.stars.length; k++) {
        const star = r.stars[k];
        const sm = r.starMats[k];
        if (!star || !sm) continue;
        const a = (k / 4) * Math.PI * 2 + p * 2.6;
        star.position.set(Math.cos(a) * 0.36, 0.25 + ((p + k * 0.2) % 1) * 2.2, Math.sin(a) * 0.36);
        star.rotation.z = p * 5 + k;
        sm.opacity = fade * 0.9;
      }
    }
  });

  return (
    <group name="skelly-belly-entities">
      {/* ---- 1. Pooled Mini Skeletons ---- */}
      {SKEL_SLOTS.filter((s) => owners.includes(s.owner)).map(({ team, slot }) => {
        const palette = getTeamPalette(team);
        return (
          <group
            key={`skel-${slot}`}
            ref={(el) => {
              skelRefs.current[slot].root = el;
            }}
            visible={false}
          >
            {/* Team floor ring + shadow */}
            <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.25, 0.34, 24]} />
              <meshBasicMaterial
                ref={(el) => {
                  skelRefs.current[slot].ringMat = el;
                }}
                color={palette.light}
                transparent
                opacity={0.7}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.25, 20]} />
              <meshBasicMaterial color="#0a121c" transparent opacity={0.32} depthWrite={false} />
            </mesh>

            {/* Revived purple spectral rise ring */}
            <mesh
              ref={(el) => {
                skelRefs.current[slot].reviveAura = el;
              }}
              rotation={[-Math.PI / 2, 0, 0]}
              visible={false}
            >
              <ringGeometry args={[0.24, 0.42, 24]} />
              <meshBasicMaterial
                ref={(el) => {
                  skelRefs.current[slot].reviveMat = el;
                }}
                color="#c084fc"
                transparent
                opacity={0.75}
                depthWrite={false}
                side={DoubleSide}
              />
            </mesh>

            {/* Requiem speed glow (halo + pop ring), sized per frame */}
            <RequiemBoostFx
              onPart={(part, el, index) => {
                storeRequiemBoostPart(skelRefs.current[slot].requiem, part, el, index);
              }}
            />

            <MiniSkeletonModel
              onJoint={(joint, el) => {
                storeMiniSkeletonJoint(skelRefs.current[slot], joint, el);
              }}
            />
          </group>
        );
      })}

      {/* ---- 2. Persistent Skull Markers ---- */}
      {SKULL_SLOTS.filter((s) => owners.includes(s.owner)).map(({ team, slot }) => {
        const palette = getTeamPalette(team);
        return (
          <group
            key={`skull-${slot}`}
            ref={(el) => {
              skullRefs.current[slot].root = el;
            }}
            visible={false}
          >
            {/* Glowing golden turf ring + soft golden disc */}
            <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.31, 24]} />
              <meshBasicMaterial
                ref={(el) => {
                  skullRefs.current[slot].discMat = el;
                }}
                color="#fde047"
                transparent
                opacity={0.25}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.27, 0.37, 28]} />
              <meshBasicMaterial
                ref={(el) => {
                  skullRefs.current[slot].ringMat = el;
                }}
                color="#fbbf24"
                transparent
                opacity={0.8}
                depthWrite={false}
              />
            </mesh>
            {/* Subtle team outer pip ring so allied vs enemy skulls read cleanly */}
            <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.38, 0.42, 24]} />
              <meshBasicMaterial color={palette.light} transparent opacity={0.45} depthWrite={false} />
            </mesh>

            {/* 3 tiny rising golden sparkles */}
            {[0, 1, 2].map((si) => (
              <mesh
                key={si}
                ref={(el) => {
                  skullRefs.current[slot].sparks[si] = el;
                }}
              >
                <octahedronGeometry args={[1, 0]} />
                <meshBasicMaterial color="#fef08a" toneMapped={false} />
              </mesh>
            ))}

            {/* 0.5s burying skeleton body (sinks into ground leaving only the skull on the surface) */}
            <group
              ref={(el) => {
                skullRefs.current[slot].buryGroup = el;
              }}
              visible={false}
              scale={MINI_SCALE}
            >
              <mesh position={[0, 0.31, 0]} scale={[1.2, 0.7, 0.88]}>
                <sphereGeometry args={[0.11, 10, 8]} />
                <meshStandardMaterial color={BONE} roughness={0.52} />
              </mesh>
              <mesh position={[0, 0.45, -0.02]}>
                <cylinderGeometry args={[0.036, 0.04, 0.26, 8]} />
                <meshStandardMaterial color={BONE_SHADE} roughness={0.55} />
              </mesh>
              {[0.39, 0.47, 0.54].map((ry, ri) => (
                <mesh key={ri} position={[0, ry, 0.01]} rotation={[Math.PI / 2 + 0.12, 0, 0]} scale={[1.08, 0.84, 1]}>
                  <torusGeometry args={[0.125 - ri * 0.008, 0.022, 6, 14]} />
                  <meshStandardMaterial color={BONE_LIGHT} roughness={0.5} />
                </mesh>
              ))}
              {([-1, 1] as const).map((side) => (
                <mesh key={side} position={[side * 0.18, 0.45, 0.03]} rotation={[-0.45, 0, side * 0.32]}>
                  <capsuleGeometry args={[0.028, 0.15, 4, 6]} />
                  <meshStandardMaterial color={BONE} roughness={0.52} />
                </mesh>
              ))}
            </group>

            {/* Earthen dirt mound + brief dust puff particles during the 0.5s bury animation */}
            <mesh
              ref={(el) => {
                skullRefs.current[slot].buryMound = el;
              }}
              position={[0, 0.04, 0]}
              visible={false}
            >
              <sphereGeometry args={[1, 14, 10]} />
              <meshStandardMaterial color="#78583a" roughness={0.95} />
            </mesh>
            {Array.from({ length: BURY_PUFF_COUNT }).map((_, pi) => (
              <mesh
                key={`bury-puff-${pi}`}
                ref={(el) => {
                  skullRefs.current[slot].buryPuffs[pi] = el;
                }}
                visible={false}
              >
                <sphereGeometry args={[1, 8, 6]} />
                <meshBasicMaterial
                  ref={(el) => {
                    skullRefs.current[slot].buryPuffMats[pi] = el;
                  }}
                  color={pi % 2 === 0 ? '#b69775' : '#8c6d4e'}
                  transparent
                  opacity={0.65}
                  depthWrite={false}
                />
              </mesh>
            ))}

            {/* Pulsing crimson-to-orange burn flames while state === 'burning' */}
            <group
              ref={(el) => {
                skullRefs.current[slot].burnGroup = el;
              }}
              position={[0, 0.08, 0]}
              visible={false}
            >
              {[
                [0, 0.24, 0, 0.19, 0.46],
                [-0.14, 0.18, 0.08, 0.13, 0.34],
                [0.14, 0.18, -0.06, 0.13, 0.34],
              ].map(([fx, fy, fz, fr, fh], fi) => (
                <mesh key={`skull-burn-${fi}`} position={[fx, fy, fz]}>
                  <coneGeometry args={[fr, fh, 7]} />
                  <meshBasicMaterial
                    ref={(el) => {
                      skullRefs.current[slot].burnFlameMats[fi] = el;
                    }}
                    color={fi % 2 === 0 ? '#dc2626' : '#fb923c'}
                    transparent
                    opacity={0.78}
                    depthWrite={false}
                    blending={AdditiveBlending}
                    toneMapped={false}
                  />
                </mesh>
              ))}
            </group>

            {/* Resting ivory-gold skull */}
            <group
              ref={(el) => {
                skullRefs.current[slot].skull = el;
              }}
              position={[0, 0.19, 0]}
              rotation={[-0.22, team === 0 ? Math.PI : 0, 0]}
            >
              <mesh castShadow scale={[1.06, 0.95, 0.96]}>
                <sphereGeometry args={[0.175, 18, 14]} />
                <meshStandardMaterial
                  ref={(el) => {
                    skullRefs.current[slot].craniumMat = el;
                  }}
                  color="#f8eed6"
                  emissive="#f59e0b"
                  emissiveIntensity={0.22}
                  roughness={0.45}
                />
              </mesh>
              <mesh position={[0, -0.1, 0.07]} scale={[0.76, 0.42, 0.62]}>
                <sphereGeometry args={[0.14, 12, 10]} />
                <meshStandardMaterial
                  ref={(el) => {
                    skullRefs.current[slot].jawMat = el;
                  }}
                  color="#f3e5c8"
                  emissive="#d97706"
                  emissiveIntensity={0.18}
                  roughness={0.48}
                />
              </mesh>
              {([-1, 1] as const).map((side) => (
                <mesh key={side} position={[side * 0.068, 0.01, 0.145]} scale={[1, 1.05, 0.5]}>
                  <sphereGeometry args={[0.048, 10, 8]} />
                  <meshStandardMaterial color={SOCKET} />
                </mesh>
              ))}
              <mesh position={[0, -0.038, 0.165]} rotation={[0, 0, Math.PI]}>
                <coneGeometry args={[0.02, 0.035, 3]} />
                <meshStandardMaterial color={SOCKET} />
              </mesh>
              {/* Expiry warning crackle: glowing hairline fractures + sparks thrown off on each beat */}
              <group
                ref={(el) => {
                  skullRefs.current[slot].crackleGroup = el;
                }}
                visible={false}
              >
                {SKULL_CRACKS.map(([cx, cy, cz, rx, ry, rz, len], ci) => (
                  <mesh key={`crack-${ci}`} position={[cx, cy, cz]} rotation={[rx, ry, rz]}>
                    <boxGeometry args={[0.012, 0.012, len]} />
                    <meshBasicMaterial
                      ref={(el) => {
                        skullRefs.current[slot].crackMats[ci] = el;
                      }}
                      color="#e0f2fe"
                      transparent
                      opacity={0.9}
                      depthWrite={false}
                      blending={AdditiveBlending}
                      toneMapped={false}
                    />
                  </mesh>
                ))}
                {Array.from({ length: CRACKLE_SPARK_COUNT }).map((_, si) => (
                  <mesh
                    key={`crackle-spark-${si}`}
                    ref={(el) => {
                      skullRefs.current[slot].crackleSparks[si] = el;
                    }}
                  >
                    <octahedronGeometry args={[1, 0]} />
                    <meshBasicMaterial color={si % 2 === 0 ? '#bae6fd' : '#fef9c3'} toneMapped={false} />
                  </mesh>
                ))}
              </group>
            </group>

            {/* Requiem revive purple spectral pillar */}
            <group
              ref={(el) => {
                skullRefs.current[slot].reviveGroup = el;
              }}
              visible={false}
            >
              <mesh
                ref={(el) => {
                  skullRefs.current[slot].reviveRing = el;
                }}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <ringGeometry args={[0.22, 0.38, 24]} />
                <meshBasicMaterial
                  ref={(el) => {
                    skullRefs.current[slot].reviveRingMat = el;
                  }}
                  color="#e879f9"
                  transparent
                  opacity={0.85}
                  depthWrite={false}
                  side={DoubleSide}
                />
              </mesh>
              <mesh position={[0, 0.55, 0]}>
                <cylinderGeometry args={[0.18, 0.32, 1.1, 16, 1, true]} />
                <meshBasicMaterial
                  ref={(el) => {
                    skullRefs.current[slot].reviveBeamMat = el;
                  }}
                  color="#a855f7"
                  transparent
                  opacity={0.45}
                  depthWrite={false}
                  side={DoubleSide}
                  blending={AdditiveBlending}
                />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* ---- 3. Bone Walls ---- */}
      {WALL_SLOTS.filter((s) => owners.includes(s.owner)).map(({ team, slot }) => {
        const palette = getTeamPalette(team);
        return (
          <group
            key={`wall-${slot}`}
            ref={(el) => {
              wallRefs.current[slot].root = el;
            }}
            visible={false}
          >
            <group
              ref={(el) => {
                wallRefs.current[slot].liveGroup = el;
              }}
            >
              {/* Cracked earthen turf mound + team base accent */}
              <mesh position={[0, 0.06, 0]} scale={[1.05, 0.18, 0.42]} castShadow>
                <sphereGeometry args={[0.95, 18, 12]} />
                <meshStandardMaterial color="#6b4c33" roughness={0.95} />
              </mesh>
              <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.88, 1.02, 28]} />
                <meshBasicMaterial color={palette.light} transparent opacity={0.55} depthWrite={false} />
              </mesh>

              <group
                ref={(el) => {
                  wallRefs.current[slot].fireGroup = el;
                }}
                visible={false}
              >
                {[-0.8, 0, 0.8].map((x, i) => (
                  <group key={i} position={[x, 0.18, 0.05]}>
                    <mesh position={[0, 0.32, 0]}>
                      <coneGeometry args={[0.22, 0.64, 7]} />
                      <meshBasicMaterial
                        color={i === 1 ? '#fb923c' : '#dc2626'}
                        transparent
                        opacity={0.72}
                        depthWrite={false}
                        blending={AdditiveBlending}
                      />
                    </mesh>
                    <mesh position={[0, 0.22, 0.01]} scale={[0.55, 0.7, 0.55]}>
                      <coneGeometry args={[0.17, 0.44, 7]} />
                      <meshBasicMaterial color="#fef08a" transparent opacity={0.72} depthWrite={false} />
                    </mesh>
                  </group>
                ))}
              </group>

              {/* Base wet ink puddle & slow drips on inked Bone Walls */}
              <mesh
                ref={(el) => {
                  wallRefs.current[slot].inkBasePuddle = el;
                }}
                position={[0, 0.025, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                visible={false}
              >
                <circleGeometry args={[1.05, 28]} />
                <meshBasicMaterial
                  ref={(el) => {
                    wallRefs.current[slot].inkBaseMat = el;
                  }}
                  color="#3b0764"
                  transparent
                  opacity={0}
                  depthWrite={false}
                />
              </mesh>
              {WALL_INK_DRIPS.map((_, di) => (
                <mesh
                  key={`ink-drip-${di}`}
                  ref={(el) => {
                    wallRefs.current[slot].inkDrips[di] = el;
                  }}
                  visible={false}
                >
                  <sphereGeometry args={[1, 8, 6]} />
                  <meshPhysicalMaterial
                    color="#2a0f3d"
                    emissive="#6b21a8"
                    emissiveIntensity={0.42}
                    roughness={0.1}
                    clearcoat={1}
                  />
                </mesh>
              ))}

              {/* Ink stains (Hentopius Ink): glossy purple-black decals scaling larger with each stack (1..INK_MAX_STACKS) */}
              {WALL_INK_STAINS.map(([x, y, zOff, rotZ], bi) => {
                const curveZ = (0.22 - (Math.abs(x) / 1.0) * 0.16) * (team === 0 ? -1 : 1);
                return (
                  <mesh
                    key={`ink-${bi}`}
                    ref={(el) => {
                      wallRefs.current[slot].inkBlobs[bi] = el;
                    }}
                    position={[x, y, curveZ + zOff * (team === 0 ? -1 : 1)]}
                    rotation={[0, 0, rotZ]}
                    visible={false}
                  >
                    <sphereGeometry args={[1, 10, 8]} />
                    <meshPhysicalMaterial
                      ref={(el) => {
                        wallRefs.current[slot].inkBlobMats[bi] = el;
                      }}
                      color="#2a0f3d"
                      emissive="#6b21a8"
                      emissiveIntensity={0.32}
                      roughness={0.12}
                      clearcoat={1}
                      clearcoatRoughness={0.08}
                    />
                  </mesh>
                );
              })}

              {/* Row of 5 thick vertical cartoon femur/rib bones */}
              {WALL_BONE_XS.map((bx, bi) => {
                const h = WALL_BONE_HEIGHTS[bi];
                const col = bi % 2 === 0 ? BONE_LIGHT : BONE;
                const curve = (0.22 - (Math.abs(bx) / 1.0) * 0.16) * (team === 0 ? -1 : 1);
                return (
                  <group
                    key={bi}
                    ref={(el) => {
                      wallRefs.current[slot].bones[bi] = el;
                    }}
                    position={[bx, 0, curve]}
                  >
                    {/* Thick vertical bone shaft */}
                    <mesh position={[0, h * 0.48, 0]} castShadow>
                      <cylinderGeometry args={[0.105, 0.125, h * 0.92, 12]} />
                      <meshStandardMaterial color={col} roughness={0.54} />
                    </mesh>
                    {/* Base condyle swell */}
                    <mesh position={[-0.06, 0.12, 0]}>
                      <sphereGeometry args={[0.11, 10, 8]} />
                      <meshStandardMaterial color={BONE_SHADE} roughness={0.6} />
                    </mesh>
                    <mesh position={[0.06, 0.12, 0]}>
                      <sphereGeometry args={[0.11, 10, 8]} />
                      <meshStandardMaterial color={BONE_SHADE} roughness={0.6} />
                    </mesh>
                    {/* Top double-knob bone condyles (chipped on bones 1 & 3 after 1st hit!) */}
                    <group
                      ref={(el) => {
                        wallRefs.current[slot].topCaps[bi] = el;
                      }}
                      position={[0, h * 0.94, 0]}
                    >
                      <mesh position={[-0.075, 0.02, 0]} castShadow>
                        <sphereGeometry args={[0.125, 12, 10]} />
                        <meshStandardMaterial color={col} roughness={0.52} />
                      </mesh>
                      <mesh position={[0.075, 0.02, 0]} castShadow>
                        <sphereGeometry args={[0.125, 12, 10]} />
                        <meshStandardMaterial color={col} roughness={0.52} />
                      </mesh>
                    </group>
                    {/* Dark jagged crack lines revealed after 1st hit (HIT 1/2) */}
                    <group
                      ref={(el) => {
                        wallRefs.current[slot].cracks[bi] = el;
                      }}
                      visible={false}
                    >
                      <mesh position={[0, h * 0.58, 0.108]} rotation={[0, 0, 0.52]}>
                        <boxGeometry args={[0.15, 0.026, 0.02]} />
                        <meshBasicMaterial color="#3b2a1e" />
                      </mesh>
                      <mesh position={[0.03, h * 0.44, -0.108]} rotation={[0, 0, -0.48]}>
                        <boxGeometry args={[0.14, 0.024, 0.02]} />
                        <meshBasicMaterial color="#3b2a1e" />
                      </mesh>
                    </group>
                  </group>
                );
              })}
            </group>

            {/* Crumbling bone shards on 2nd hit or 5.0s expiration */}
            <group
              ref={(el) => {
                wallRefs.current[slot].crumbleGroup = el;
              }}
              visible={false}
            >
              {Array.from({ length: WALL_CRUMBLE_SHARDS }).map((_, si) => (
                <mesh
                  key={si}
                  ref={(el) => {
                    wallRefs.current[slot].shards[si] = el;
                  }}
                >
                  <capsuleGeometry args={[0.065, 0.22, 4, 8]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      wallRefs.current[slot].shardMats[si] = el;
                    }}
                    color={si % 2 === 0 ? BONE_LIGHT : BONE}
                    roughness={0.55}
                    transparent
                    opacity={1}
                  />
                </mesh>
              ))}
            </group>
          </group>
        );
      })}

      {/* ---- 4. Skeleton Death Bone-Scatter Pool ---- */}
      {Array.from({ length: DEATH_POOL_SIZE }).map((_, idx) => (
        <group
          key={`death-${idx}`}
          ref={(el) => {
            deathGroupRefs.current[idx] = el;
          }}
          visible={false}
        >
          {Array.from({ length: SKEL_DEATH_SHARDS }).map((__, k) => (
            <mesh
              key={k}
              ref={(el) => {
                deathShardRefs.current[idx][k] = el;
              }}
            >
              <capsuleGeometry args={[0.032, 0.12, 4, 6]} />
              <meshBasicMaterial
                ref={(el) => {
                  deathMatRefs.current[idx][k] = el;
                }}
                color={BONE_LIGHT}
                transparent
                opacity={1}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* ---- 5. Heaven Ascension Winged Skeleton Spirit Pool ---- */}
      {Array.from({ length: ASCEND_POOL_SIZE }).map((_, idx) => (
        <group
          key={`ascend-${idx}`}
          ref={(el) => {
            ascendRefs.current[idx].root = el;
          }}
          visible={false}
        >
          {/* Golden floor halo + vertical heaven sunbeam */}
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.26, 0.48, 28]} />
            <meshBasicMaterial
              ref={(el) => {
                ascendRefs.current[idx].ringMat = el;
              }}
              color="#fde047"
              transparent
              opacity={0.7}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 1.65, 0]}>
            <cylinderGeometry args={[0.34, 0.48, 3.3, 20, 1, true]} />
            <meshBasicMaterial
              ref={(el) => {
                ascendRefs.current[idx].beamMat = el;
              }}
              color="#fef08a"
              transparent
              opacity={0.25}
              depthWrite={false}
              side={DoubleSide}
              blending={AdditiveBlending}
            />
          </mesh>

          {/* Twinkling rising golden stars */}
          {[0, 1, 2, 3].map((k) => (
            <mesh
              key={k}
              ref={(el) => {
                ascendRefs.current[idx].stars[k] = el;
              }}
              scale={[0.055, 0.085, 0.055]}
            >
              <octahedronGeometry args={[1, 0]} />
              <meshBasicMaterial
                ref={(el) => {
                  ascendRefs.current[idx].starMats[k] = el;
                }}
                color="#fef9c3"
                transparent
                opacity={0.9}
                toneMapped={false}
              />
            </mesh>
          ))}

          {/* Winged skeleton angel silhouette with golden halo */}
          <group
            ref={(el) => {
              ascendRefs.current[idx].spirit = el;
            }}
            position={[0, 0.35, 0]}
          >
            {/* Golden Halo */}
            <mesh position={[0, 0.64, 0]} rotation={[Math.PI / 2 + 0.14, 0, 0]}>
              <torusGeometry args={[0.14, 0.024, 8, 24]} />
              <meshBasicMaterial
                ref={(el) => {
                  ascendRefs.current[idx].haloMat = el;
                }}
                color="#fbbf24"
                transparent
                opacity={0.95}
                toneMapped={false}
              />
            </mesh>

            {/* Cute translucent glowing skull + ribs + wispy ghost tail */}
            <mesh position={[0, 0.42, 0]}>
              <sphereGeometry args={[0.155, 16, 12]} />
              <meshStandardMaterial
                ref={(el) => {
                  ascendRefs.current[idx].spiritMats[0] = el;
                }}
                color="#fffbeb"
                emissive="#fde68a"
                emissiveIntensity={1.25}
                transparent
                opacity={0.88}
                depthWrite={false}
              />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.055, 0.43, 0.13]}>
                <sphereGeometry args={[0.032, 8, 6]} />
                <meshBasicMaterial color="#78350f" transparent opacity={0.65} />
              </mesh>
            ))}
            {/* Ribcage & outstretched joyful arms */}
            {[0.24, 0.17, 0.1].map((ry, ri) => (
              <mesh key={ri} position={[0, ry, 0]} scale={[1.1, 0.36, 0.65]}>
                <sphereGeometry args={[0.11 - ri * 0.01, 10, 8]} />
                <meshStandardMaterial
                  ref={(el) => {
                    ascendRefs.current[idx].spiritMats[1 + ri] = el;
                  }}
                  color="#fffbeb"
                  emissive="#fde68a"
                  emissiveIntensity={1.15}
                  transparent
                  opacity={0.85}
                  depthWrite={false}
                />
              </mesh>
            ))}
            {([-1, 1] as const).map((side, ai) => (
              <mesh key={side} position={[side * 0.18, 0.25, 0.02]} rotation={[0, 0, -side * 0.78]}>
                <capsuleGeometry args={[0.024, 0.14, 4, 6]} />
                <meshStandardMaterial
                  ref={(el) => {
                    ascendRefs.current[idx].spiritMats[4 + ai] = el;
                  }}
                  color="#fffbeb"
                  emissive="#fde68a"
                  emissiveIntensity={1.15}
                  transparent
                  opacity={0.85}
                  depthWrite={false}
                />
              </mesh>
            ))}
            {/* Wispy tapered spirit tail */}
            <mesh position={[0, -0.05, -0.02]} rotation={[Math.PI, 0.12, 0.14]}>
              <coneGeometry args={[0.085, 0.28, 10]} />
              <meshStandardMaterial
                ref={(el) => {
                  ascendRefs.current[idx].spiritMats[6] = el;
                }}
                color="#fffbeb"
                emissive="#fde68a"
                emissiveIntensity={1.1}
                transparent
                opacity={0.78}
                depthWrite={false}
              />
            </mesh>

            {/* Feathered Angel Wings */}
            {([-1, 1] as const).map((side, wi) => (
              <group
                key={`wing-${side}`}
                ref={(el) => {
                  if (side === -1) ascendRefs.current[idx].wingL = el;
                  else ascendRefs.current[idx].wingR = el;
                }}
                position={[side * 0.09, 0.25, -0.05]}
              >
                {[0, 1, 2].map((feather) => (
                  <mesh
                    key={feather}
                    position={[side * (0.14 + feather * 0.055), 0.06 - feather * 0.055, 0]}
                    rotation={[0, 0, side * (-1.05 - feather * 0.22)]}
                    scale={[1, 1, 0.35]}
                  >
                    <capsuleGeometry args={[0.042 - feather * 0.006, 0.18 - feather * 0.02, 4, 8]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        ascendRefs.current[idx].spiritMats[7 + wi * 3 + feather] = el;
                      }}
                      color="#ffffff"
                      emissive="#fef08a"
                      emissiveIntensity={1.3}
                      transparent
                      opacity={0.9}
                      depthWrite={false}
                    />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        </group>
      ))}
      {/* ---- 0. Pooled Airborne Bone Wall Forward-Launching Skeletons ---- */}
      {WALL_LAUNCH_INDICES.map((li) => (
        <group
          key={`wall-launch-${li}`}
          ref={(el) => {
            wallLaunchRefs.current[li].root = el;
          }}
          visible={false}
        >
          <mesh
            ref={(el) => {
              wallLaunchRefs.current[li].shadow = el;
            }}
            position={[0, 0.02, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[0.25, 20]} />
            <meshBasicMaterial color="#0a121c" transparent opacity={0.34} depthWrite={false} />
          </mesh>
          <mesh
            ref={(el) => {
              wallLaunchRefs.current[li].ring = el;
            }}
            position={[0, 0.025, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.25, 0.34, 24]} />
            <meshBasicMaterial
              ref={(el) => {
                wallLaunchRefs.current[li].ringMat = el;
              }}
              color="#f8fafc"
              transparent
              opacity={0.5}
              depthWrite={false}
            />
          </mesh>
          <mesh
            ref={(el) => {
              wallLaunchRefs.current[li].landingMarker = el;
            }}
            position={[0, 0.022, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.2, 0.29, 20]} />
            <meshBasicMaterial
              ref={(el) => {
                wallLaunchRefs.current[li].landingMat = el;
              }}
              color="#f8fafc"
              transparent
              opacity={0.35}
              depthWrite={false}
            />
          </mesh>
          <mesh
            ref={(el) => {
              wallLaunchRefs.current[li].aura = el;
            }}
            visible={false}
          >
            <sphereGeometry args={[1, 14, 10]} />
            <meshBasicMaterial
              ref={(el) => {
                wallLaunchRefs.current[li].auraMat = el;
              }}
              color="#f8fafc"
              transparent
              opacity={0.22}
              depthWrite={false}
              blending={AdditiveBlending}
            />
          </mesh>
          <MiniSkeletonModel
            onJoint={(joint, el) => {
              storeMiniSkeletonJoint(wallLaunchRefs.current[li], joint, el);
            }}
          />
        </group>
      ))}
    </group>
  );
}
