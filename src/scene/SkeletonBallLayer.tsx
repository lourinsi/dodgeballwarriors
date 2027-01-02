import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { getTeamPalette } from '../engine/constants';
import type { GameSimulation } from '../engine/simulation';
import type { Team } from '../engine/types';
import { gameSettings } from '../game/settings';
import { emptyMiniSkeletonJoints, storeMiniSkeletonJoint, type MiniSkeletonJoints } from './miniSkeletonJoints';
import { MiniSkeletonModel } from './miniSkeletonModel';
import { BALL_R, ProjectileCore } from './projectileVisuals';
import { applyReflectTint, REFLECT_PALETTES } from './reflectVisuals';
import {
  drawRequiemBoostFx,
  drawSpectralSkeleton,
  emptyRequiemBoostFxRefs,
  emptySpectralSkeletonRefs,
  REQUIEM_BOOST_GLOW,
  REQUIEM_BOOST_GLOW_HOT,
  storeRequiemBoostPart,
  storeSpectralPart,
  type RequiemBoostFxRefs,
  type SpectralSkeletonRefs,
} from './requiemBoostDraw';
import { RequiemBoostFx } from './RequiemBoostFx';
import {
  createRequiemPusherPose,
  requiemBoostPop,
  requiemPusherLayout,
  requiemPusherPose,
  type RequiemPusherSpot,
} from './requiemBoostVisuals';
import { SpectralSkeleton } from './SpectralSkeleton';
// import { MINI_SCALE } from './miniSkeletonJoints'; (projectile clashing disabled: only its flight used it)
import {
  BALL_DISSOLVE_SEC,
  CLASH_CRACK_SEC,
  // (projectile clashing disabled: its airborne flight, createFlyingSkeletonPose / flyingSkeletonPose /
  // skeletonBallLook, is commented out in skeletonBallVisuals)
  createRiderPose,
  keepSkeletonBallDrawn,
  riderPose,
  riderStandHeight,
  skeletonBallExitFx,
  skeletonBallTracker,
  spawnEaseBack,
  type SkeletonBallOutcome,
  type SkeletonBallVisual,
} from './skeletonBallVisuals';

const TEAMS = [0, 1] as const;

/** Balls drawn at once (about two a Skelly Belly in flight, plus a dissolving one) */
const BALL_SLOTS = 6;
/** Translucent team-colored echoes of the ball trailing behind it */
const ECHO_COUNT = 4;
/** Pinkish flecks shed off the fleshy bands */
const FLECK_COUNT = 8;
const FLECK_LIFE_SEC = 0.42;
/** Tiny dust wisps kicked up where the ball meets the turf */
const WISP_COUNT = 5;
const WISP_LIFE_SEC = 0.38;
/** Bone fragments flying off a ball as it breaks open (and off a dissolving rider) */
const FRAG_BURSTS = 8;
const FRAG_COUNT = 9;
const FRAG_SEC = 0.62;
const FRAG_GRAVITY = 13;
const DUST_PUFFS = 3;
/** The rider hops on as the ball leaves Skelly Belly's hands */
const HOP_ON_SEC = 0.14;
/** A Flick's cyan flare on the ball */
const FLICK_FLASH_SEC = 0.55;
/** Crack-opens (a Soul Siphon's) drawn at once */
const CRACK_BURSTS = 6;
/** Team-tinted flecks bursting off a cracked ball */
const CRACK_FLECKS = 10;
/** The crack's quick team-colored flare */
const CRACK_FLASH_SEC = 0.14;
// (projectile clashing disabled, with its airborne flight)
// /** The flying skeleton's tumble pivots about its middle (mini skeleton units at MINI_SCALE), easing to its feet to land */
// const FLY_PIVOT = 0.44 * MINI_SCALE;
// /** A flying skeleton's shadow and team ring: the size a Skeleton's are on the turf (SkellyLayer) */
// const FLY_SHADOW_R = 0.25;

/** Pool indices the JSX mounts (the pools themselves live in refs, read only in callbacks) */
const SLOT_INDICES = Array.from({ length: BALL_SLOTS }, (_, i) => i);
const BURST_INDICES = Array.from({ length: FRAG_BURSTS }, (_, i) => i);
const CRACK_INDICES = Array.from({ length: CRACK_BURSTS }, (_, i) => i);

const FLECK_COLORS = ['#f9a8d4', '#fbcfe8', '#f472b6'] as const;
const FLECK_BASE = FLECK_COLORS.map((c) => new Color(c));
const WISP_COLOR = '#f5efe3';
/** A Flick's flare on the ball */
const FLARE_FLICK = new Color('#22d3ee');
/** Smouldering in a Solar Wind: the flare runs orange to white-hot (the colors every other burning ball shows)... */
const FLARE_BURN = new Color('#ff6a00');
const FLARE_BURN_HOT = new Color('#fff1a8');
/** ...its echo trail turns to smoke and its flecks to embers */
const SMOKE = new Color('#57534e');
const EMBERS = [new Color('#ffb020'), new Color('#ff6a00'), new Color('#e63b0a')];
/** A cracked shell's halves, and charred when a Solar Wind burned it open */
const SHELL_COLOR = new Color('#fdf2f8');
const SHELL_CHAR = new Color('#3f2a1d');
const BONE = '#f3ead7';
const BONE_SHADE = '#e4d6bc';
const DUST = '#e9dfcc';

interface BallSlot {
  /** Bound ball id (0: free) */
  id: number;
  /** Its ball's outcome as of the last frame (a change to burst / shatter throws the bones once) */
  seen: SkeletonBallOutcome;
  /** Its ball cracked open (a Soul Siphon's) and the crack has been thrown (once) */
  cracked: boolean;
  root: Group | null;
  shadowMat: MeshBasicMaterial | null;
  shadow: Mesh | null;
  /** A clash's flying skeleton's team ring on the turf below (projectile clashing disabled: always hidden) */
  ring: Mesh | null;
  ringMat: MeshBasicMaterial | null;
  roll: Group | null;
  variants: (Group | null)[];
  shell: Mesh | null;
  shellMat: MeshBasicMaterial | null;
  flash: Mesh | null;
  flashMat: MeshBasicMaterial | null;
  rider: Group | null;
  joints: MiniSkeletonJoints;
  echoes: (Mesh | null)[];
  echoMats: (MeshBasicMaterial | null)[];
  flecks: (Mesh | null)[];
  fleckMats: (MeshBasicMaterial | null)[];
  wisps: (Mesh | null)[];
  wispMats: (MeshBasicMaterial | null)[];
  /** Skelly Belly's Requiem speed glow (halo, pop ring, streaks and motes) while Requiem speeds the ball up */
  requiem: RequiemBoostFxRefs;
  /** ...and the one spectral skeleton shoving it along from behind */
  pusher: SpectralSkeletonRefs;
}

function emptySlot(): BallSlot {
  return {
    id: 0,
    seen: 'rolling',
    cracked: false,
    root: null,
    shadow: null,
    shadowMat: null,
    ring: null,
    ringMat: null,
    roll: null,
    variants: [null, null],
    shell: null,
    shellMat: null,
    flash: null,
    flashMat: null,
    rider: null,
    joints: emptyMiniSkeletonJoints(),
    echoes: [],
    echoMats: [],
    flecks: [],
    fleckMats: [],
    wisps: [],
    wispMats: [],
    requiem: emptyRequiemBoostFxRefs(),
    pusher: emptySpectralSkeletonRefs(),
  };
}

interface FragBurst {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  seed: number;
  /** Fragment size and spread (a rider's dissolve throws smaller, closer shards) */
  size: number;
  spread: number;
  /** Thrown by a crack-open (its shards, its skeleton's pop-out puff): cleared on a reset or the match's end */
  clash: boolean;
  /** Dust puffs only, no bone fragments (a cracked ball's skeleton popping out on the turf) */
  dustOnly: boolean;
  group: Group | null;
  frags: (Group | null)[];
  puffs: (Mesh | null)[];
  puffMats: (MeshBasicMaterial | null)[];
}

function emptyBurst(): FragBurst {
  return {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    age: 0,
    seed: 0,
    size: 1,
    spread: 1,
    clash: false,
    dustOnly: false,
    group: null,
    frags: [],
    puffs: [],
    puffMats: [],
  };
}

/**
 * A crack-open (render only; a Soul Siphon's, first built for projectile clashes): the translucent
 * bubble shell splitting into two halves flung apart across the ball's line, a quick flare and
 * team-tinted flecks bursting off, all fading in place where Demzo grabbed it (its bone shards and dust
 * are a FragBurst thrown with it)
 */
interface CrackBurst {
  /** The ball it cracked (0: free) */
  ballId: number;
  x: number;
  y: number;
  z: number;
  /** Seconds since the crack */
  age: number;
  seed: number;
  team: Team;
  /** Burnt open by a Solar Wind: charred halves, a white-hot flare and embers instead of team flecks */
  burned: boolean;
  /** Drawn radius of the cracked ball */
  radius: number;
  /** Unit split axis over the ground: across the ball's line */
  sideX: number;
  sideZ: number;
  group: Group | null;
  halves: (Group | null)[];
  halfMats: (MeshBasicMaterial | null)[];
  flash: Mesh | null;
  flashMat: MeshBasicMaterial | null;
  flecks: (Mesh | null)[];
  fleckMats: (MeshBasicMaterial | null)[];
}

function emptyCrack(): CrackBurst {
  return {
    ballId: 0,
    x: 0,
    y: 0,
    z: 0,
    age: 0,
    seed: 0,
    team: 0,
    burned: false,
    radius: 0,
    sideX: 1,
    sideZ: 0,
    group: null,
    halves: [null, null],
    halfMats: [null, null],
    flash: null,
    flashMat: null,
    flecks: [],
    fleckMats: [],
  };
}

/** Deterministic 0..1 noise for particle jitter (render only) */
function hash01(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function easeOutBack(p: number): number {
  const k = p - 1;
  return 1 + 2.4 * k * k * k + 1.4 * k * k;
}

/**
 * Skelly Belly's rolling Q Skeleton Ball (render only; the ball flies in the sim like any straight
 * throw): the bone ball rolls along the turf by the distance it covers, a tiny skeleton balancing on
 * its topmost curve with its arms flung out and its feet scurrying on the bones, trailed by team-colored
 * echoes, pink flecks and dust wisps. Knocked back off an unblocked hit it flies a parabolic arc to
 * where it lands (peaking in proportion to its length), still tumbling with its rider on (its shadow on
 * the turf below); breaking open there it throws bone fragments and its rider hops off as the spawned
 * Skeleton (SkellyLayer plays the drop-off). A Soul Siphon is different: the ball cracks open right
 * where Demzo grabbed it (bone shards, the bubble shell splitting in halves, a team flare, dust,
 * team-tinted flecks, all fading in place over CLASH_CRACK_SEC) and its mini skeleton pops out on the
 * turf in a puff of dust (SkellyLayer squashes it into its run: no drop off a ball top). Caught in a
 * Solar Wind the ball shrinks and smoulders (a flare running orange to white-hot, its trail turning to
 * smoke, its flecks to embers) while its rider keeps its full size, and when the wind burns it away it
 * cracks open the same way where it burned (charred halves, a white-hot flare, embers). (Projectile
 * clashing, which first used the crack and flew the skeleton on a forward hop, is disabled; its flight,
 * drawFlyingSkeleton, is commented out below.) On a back wall ball and rider dissolve into bone shards.
 * A reflected ball keeps Skelly Belly's colors and its rider turns to face the new way. A reset or the
 * match's end clears every crack effect at once.
 * Everything is read from skeletonBallVisuals' tracker; nothing here writes the simulation.
 */
export function SkeletonBallLayer({
  simulation,
  teams = TEAMS,
}: {
  simulation: GameSimulation;
  teams?: readonly Team[];
}) {
  const tracker = useMemo(() => skeletonBallTracker(simulation), [simulation]);
  const slots = useRef<BallSlot[]>(Array.from({ length: BALL_SLOTS }, emptySlot));
  const bursts = useRef<FragBurst[]>(Array.from({ length: FRAG_BURSTS }, emptyBurst));
  const burstCursor = useRef(0);
  const cracks = useRef<CrackBurst[]>(Array.from({ length: CRACK_BURSTS }, emptyCrack));
  const crackCursor = useRef(0);
  /** The tracker's clear count last frame: a new one is a reset */
  const seenEpoch = useRef(tracker.epoch);
  const pose = useRef(createRiderPose());
  const pusherPose = useRef(createRequiemPusherPose());
  const pusherSpots = useRef<RequiemPusherSpot[]>([]);
  // const flyPose = useRef(createFlyingSkeletonPose()); (projectile clashing disabled)
  const clock = useRef(0);
  const teamColors = useMemo(
    () =>
      TEAMS.map((team) => {
        const p = getTeamPalette(team);
        return { light: new Color(p.light), glow: new Color(p.glow) };
      }),
    [],
  );

  const spawnBurst = (
    x: number,
    y: number,
    z: number,
    seed: number,
    size: number,
    spread: number,
    clash = false,
    dustOnly = false,
    age = 0,
  ) => {
    if (age >= FRAG_SEC) return;
    const b = bursts.current[burstCursor.current % FRAG_BURSTS];
    burstCursor.current += 1;
    b.active = true;
    b.x = x;
    b.y = y;
    b.z = z;
    b.age = Math.max(0, age);
    b.seed = seed;
    b.size = size;
    b.spread = spread;
    b.clash = clash;
    b.dustOnly = dustOnly;
  };

  /**
   * A Soul Siphon just cracked this ball open (bone shards and dust out of it, its shell splitting, its
   * team's flare and flecks, where Demzo grabbed it), or a Solar Wind just burned it open where it
   * burned (the same, its halves charred, a white-hot flare and embers); the crack as old as the
   * tracker says
   */
  const spawnCrack = (v: Readonly<SkeletonBallVisual>) => {
    spawnBurst(v.crackX, v.drawRadius, v.crackZ, v.id, 1.1, 1.2, true, false, v.crackAge);
    if (v.crackAge >= CLASH_CRACK_SEC) return;
    const c = cracks.current.find((k) => k.ballId === 0) ?? cracks.current[crackCursor.current++ % CRACK_BURSTS];
    c.ballId = v.id;
    c.x = v.crackX;
    c.y = v.drawRadius;
    c.z = v.crackZ;
    c.age = v.crackAge;
    c.seed = v.id;
    c.team = v.team;
    c.burned = v.burned;
    c.radius = v.drawRadius;
    // Split across the ball's line (it rolled straight down the court)
    const len = Math.hypot(v.dirX, v.dirZ);
    c.sideX = len > 1e-6 ? v.dirZ / len : 1;
    c.sideZ = len > 1e-6 ? -v.dirX / len : 0;
  };

  /** A reset or the match's end: every crack effect (cracks, their shards and pop-out puffs) gone at once */
  const clearClashEffects = () => {
    for (const c of cracks.current) {
      c.ballId = 0;
      if (c.group) c.group.visible = false;
    }
    for (const b of bursts.current) {
      if (!b.clash) continue;
      b.active = false;
      if (b.group) b.group.visible = false;
    }
  };

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    clock.current += dt;
    const t = clock.current;
    const state = simulation.getState();
    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    tracker.sync(state, dt);
    // A reset (the tracker forgot everything) or the match over: no crack effect outlives it
    if (tracker.epoch !== seenEpoch.current || state.status !== 'playing') {
      seenEpoch.current = tracker.epoch;
      clearClashEffects();
    }

    // ---- Bind balls to slots by id (their projectile pool index shifts; ids do not) ----
    for (const slot of slots.current) {
      if (slot.id === 0) continue;
      const v = tracker.get(slot.id);
      const wasOnCourt = slot.seen === 'rolling' || slot.seen === 'bouncing';
      const exitFx = v && wasOnCourt && slot.root?.visible ? skeletonBallExitFx(v) : 'none';
      if (v && exitFx === 'crack_open') {
        // Eaten by a Soul Siphon, or burnt away by a Solar Wind: it cracks open where Demzo grabbed it, or
        // where it burned (never an intact ball over its Skeleton, never a rider dropping off its top)...
        if (!slot.cracked) {
          slot.cracked = true;
          spawnCrack(v);
        }
        // ...its skeleton popping out on the turf in a puff of dust; SkellyLayer squashes it into its run
        spawnBurst(v.crackX, 0.04, v.crackZ, v.id + 0.25, 0.8, 0.75, true, true);
        // (projectile clashing disabled) 'landing_dust': a clash's flying skeleton touched down at (v.x, v.z)
      } else if (v && (exitFx === 'bones' || exitFx === 'bones_rider')) {
        // Just broke open (where it was stopped, or where its knock-back landed) or smashed on a back
        // wall: its bones fly apart where it was drawn
        const back = spawnEaseBack(v.age);
        spawnBurst(v.x - v.dirX * back, v.drawRadius + v.lift, v.z - v.dirZ * back, v.id, 1, 1);
        if (exitFx === 'bones_rider') {
          // ...and its rider comes apart into smaller shards as it dissolves
          spawnBurst(v.x - v.dirX * back, riderStandHeight(v.drawRadius) + v.lift + 0.3, v.z - v.dirZ * back, v.id + 0.5, 0.6, 0.65);
        }
      }
      if (v) slot.seen = v.outcome;
      // A burst ball's rider is the Skeleton now (SkellyLayer drops it off); a shattered one dissolves first
      // (a cracked-open ball never dissolves: its crack plays on its own)
      const keep = v !== undefined && keepSkeletonBallDrawn(v);
      if (!keep) {
        slot.id = 0;
        slot.seen = 'rolling';
        slot.cracked = false;
        if (slot.root) slot.root.visible = false;
      }
    }
    for (let i = 0; i < tracker.count; i++) {
      const v = tracker.at(i);
      if (v.outcome !== 'rolling' && v.outcome !== 'bouncing') continue;
      let bound = false;
      for (const slot of slots.current) {
        if (slot.id === v.id) {
          bound = true;
          break;
        }
      }
      if (bound) continue;
      const free = slots.current.find((s) => s.id === 0);
      if (free) {
        free.id = v.id;
        free.seen = 'rolling';
        free.cracked = false;
      }
    }

    // ---- Draw each bound ball ----
    for (const slot of slots.current) {
      if (slot.id === 0 || !slot.root) continue;
      const v = tracker.get(slot.id);
      if (!v) continue;
      drawBall(slot, slot.root, v, t, lessAnim);
      // (projectile clashing disabled) A clash's was drawn cracked open, its skeleton flying alone:
      // if (skeletonBallLook(v) === 'flying') {
      //   if (!slot.cracked) {
      //     slot.cracked = true;
      //     spawnCrack(v);
      //   }
      //   drawFlyingSkeleton(slot, slot.root, v, lessAnim);
      // } else {
      //   drawBall(slot, slot.root, v, t, lessAnim);
      // }
    }

    // ---- Crack-opens (a Soul Siphon's): the shell splitting, a flare and team flecks, fading where it cracked ----
    for (const c of cracks.current) {
      if (!c.group) continue;
      c.group.visible = c.ballId !== 0;
      if (c.ballId === 0) continue;
      c.age += dt;
      if (c.age >= CLASH_CRACK_SEC) {
        c.ballId = 0;
        c.group.visible = false;
        continue;
      }
      drawCrack(c, teamColors[c.team], lessAnim);
    }

    // ---- Bone fragments and dust from balls breaking open ----
    for (const b of bursts.current) {
      if (!b.group) continue;
      b.group.visible = b.active;
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= FRAG_SEC) {
        b.active = false;
        b.group.visible = false;
        continue;
      }
      const shrink = b.age > FRAG_SEC * 0.55 ? 1 - (b.age - FRAG_SEC * 0.55) / (FRAG_SEC * 0.45) : 1;
      for (let k = 0; k < FRAG_COUNT; k++) {
        const frag = b.frags[k];
        if (!frag) continue;
        frag.visible = !b.dustOnly && (!lessAnim || k < 4);
        const a = (k / FRAG_COUNT) * Math.PI * 2 + hash01(b.seed, k) * 0.7;
        const out = (1.5 + hash01(b.seed, k + 11) * 1.6) * b.spread;
        const vy = 2.2 + hash01(b.seed, k + 23) * 1.8;
        const y = Math.max(0.03, b.y + vy * b.age - 0.5 * FRAG_GRAVITY * b.age * b.age);
        frag.position.set(Math.cos(a) * out * b.age, y, Math.sin(a) * out * b.age);
        frag.rotation.set(b.age * (9 + k), b.age * (6 + hash01(b.seed, k) * 8), b.age * 7 + k);
        frag.scale.setScalar(Math.max(0.001, b.size * shrink));
      }
      const pp = b.age / FRAG_SEC;
      for (let k = 0; k < DUST_PUFFS; k++) {
        const puff = b.puffs[k];
        const mat = b.puffMats[k];
        if (!puff || !mat) continue;
        puff.visible = !lessAnim;
        const a = (k / DUST_PUFFS) * Math.PI * 2 + b.seed;
        puff.position.set(Math.cos(a) * 0.32 * pp * b.spread, 0.12 + pp * 0.3, Math.sin(a) * 0.32 * pp * b.spread);
        puff.scale.setScalar((0.16 + pp * 0.36) * b.size);
        mat.opacity = 0.45 * (1 - pp);
      }
      b.group.position.set(b.x, 0, b.z);
    }
  });

  function drawBall(slot: BallSlot, root: Group, v: Readonly<SkeletonBallVisual>, t: number, lessAnim: boolean): void {
    root.visible = true;
    const shattering = v.outcome === 'shatter';
    const dissolve = shattering ? Math.min(1, v.goneAge / BALL_DISSOLVE_SEC) : 0;
    const back = spawnEaseBack(v.age);
    const x = v.x - v.dirX * back;
    const z = v.z - v.dirZ * back;
    root.position.set(x, 0, z);
    const r = v.drawRadius;
    // Up on its knock-back arc (0 on the turf): ball, rider and trails ride it, the shadow stays below
    const lift = v.lift;

    // The ball: rolled (world-space quaternion from the tracker), tinted to the latest parrier when reflected
    const reflectPal = v.reflectedBy ? REFLECT_PALETTES[v.reflectedBy] : null;
    if (slot.roll) {
      slot.roll.visible = !shattering;
      slot.roll.position.set(0, r + lift, 0);
      slot.roll.quaternion.set(v.qx, v.qy, v.qz, v.qw);
      slot.roll.scale.setScalar(r / BALL_R);
    }
    for (let k = 0; k < slot.variants.length; k++) {
      const variant = slot.variants[k];
      if (!variant) continue;
      const active = k === v.team;
      variant.visible = active;
      if (active) applyReflectTint(variant, v.reflectedBy);
    }
    if (slot.shell) {
      slot.shell.visible = !shattering;
      slot.shell.position.set(0, r + lift, 0);
      slot.shell.scale.setScalar(r);
    }
    if (slot.shellMat) {
      if (reflectPal) {
        slot.shellMat.color.copy(reflectPal.shell);
        slot.shellMat.opacity = 0.28;
      } else {
        slot.shellMat.color.copy(SHELL_COLOR);
        slot.shellMat.opacity = 0.16;
      }
    }
    if (slot.shadow && slot.shadowMat) {
      slot.shadow.visible = !shattering;
      // A smaller shadow the higher it flies
      slot.shadow.scale.setScalar(r * (1 - Math.min(0.45, lift * 0.3)));
    }
    if (slot.ring && slot.ringMat) {
      const showRing = reflectPal !== null && !shattering;
      slot.ring.visible = showRing;
      if (showRing) {
        slot.ring.scale.setScalar((r * 1.48) / 0.34);
        slot.ringMat.color.copy(reflectPal.ring);
        slot.ringMat.opacity = 0.85;
      }
    }
    // Caught and shrinking in a Solar Wind: the ball smoulders, hotter the smaller it gets (r already
    // follows its shrunk hitbox), until the wind burns it away and its rider pops out
    const heat = shattering ? 0 : v.heat;
    const burning = heat > 0;
    if (slot.flash && slot.flashMat) {
      const flicking = !shattering && v.flickAgo < FLICK_FLASH_SEC;
      slot.flash.visible = burning || flicking;
      if (burning) {
        const flicker = lessAnim ? 0 : Math.sin(t * 37 + v.id) * 0.5 + Math.sin(t * 61 + v.id * 0.7) * 0.5;
        slot.flash.position.set(0, r + lift, 0);
        slot.flash.scale.setScalar(r * (1.25 + heat * 0.45 + flicker * 0.08));
        slot.flashMat.color.copy(FLARE_BURN).lerp(FLARE_BURN_HOT, heat * 0.7);
        slot.flashMat.opacity = 0.3 + heat * 0.45 + flicker * 0.08;
      } else if (flicking) {
        const k = v.flickAgo / FLICK_FLASH_SEC;
        slot.flash.position.set(0, r + lift, 0);
        slot.flash.scale.setScalar(r * (1.5 + (1 - k) * 0.9));
        slot.flashMat.color.copy(reflectPal ? reflectPal.flare : FLARE_FLICK);
        slot.flashMat.opacity = 0.55 * (1 - k);
      }
    }

    // Sped up by his Requiem while it rolls: the shared teal halo around ball and rider's feet, a small
    // pop if the boost caught it mid-flight, teal streaks and motes, a spectral skeleton shoving it
    // along from behind, a teal trail (below) and the rider's boosted eye fire. All of it fades out
    // quickly once the boost leaves it rolling, and is gone at once when it hits something
    const boosted = v.requiemBoosted && v.outcome === 'rolling';
    const level = v.outcome === 'rolling' ? v.requiemLevel : 0;
    const pop = requiemBoostPop(v.requiemSince);
    const travel = Math.atan2(v.dirX, v.dirZ);
    drawRequiemBoostFx(slot.requiem, {
      level,
      pop,
      y: r * 1.15 + lift,
      rx: r * 1.3,
      ry: r * 1.45,
      rz: r * 1.3,
      strength: 0.42,
      heading: travel,
      speed: v.speed,
      t,
      phase: v.id * 0.7,
      lessAnim,
    });
    if (level > 0.003) {
      const spots = pusherSpots.current;
      requiemPusherLayout(1, r, r, v.id * 1.37, spots);
      const spot = spots[0];
      drawSpectralSkeleton(slot.pusher, {
        x: -v.dirX * spot.back,
        y: r + lift + spot.up,
        z: -v.dirZ * spot.back,
        heading: travel,
        scale: spot.scale,
        level,
        pop,
        pose: requiemPusherPose(spot.role, t, spot.phase, lessAnim, pusherPose.current),
      });
    } else {
      drawSpectralSkeleton(slot.pusher, null);
    }

    // The rider: on the topmost curve, facing where the ball goes, arms out, feet scurrying. Always its
    // full size: a Solar Wind shrinks the ball under it, never the rider (it rides lower on the smaller ball)
    const rider = slot.rider;
    const j = slot.joints;
    if (rider) {
      const hopOn = v.age < HOP_ON_SEC ? easeOutBack(Math.max(0, v.age) / HOP_ON_SEC) : 1;
      const p = riderPose(t, v.stride, v.id * 1.7, lessAnim, pose.current);
      const shrink = shattering ? (1 - dissolve) * (1 - dissolve) : 1;
      rider.visible = shrink > 0.02;
      rider.position.set(0, riderStandHeight(r) + lift + p.bob - dissolve * 0.35 + (1 - hopOn) * 0.25, 0);
      rider.rotation.set(0, v.heading + (shattering ? dissolve * 2.4 : 0), 0);
      rider.scale.set(Math.max(0.01, hopOn) * (1 + dissolve * 0.25) * shrink, Math.max(0.01, hopOn) * shrink, Math.max(0.01, hopOn) * shrink);
      if (j.body) {
        j.body.rotation.set(p.lean - dissolve * 0.6, 0, p.tilt);
        j.body.position.set(0, 0, 0);
      }
      if (j.armL) j.armL.rotation.set(p.armForwardL, 0, -p.armSpreadL);
      if (j.armR) j.armR.rotation.set(p.armForwardR, 0, p.armSpreadR);
      if (j.legL) j.legL.rotation.x = p.legL;
      if (j.legR) j.legR.rotation.x = p.legR;
      if (j.head) j.head.rotation.set(-0.12, 0, p.headTilt);
      if (j.sword) j.sword.visible = false;
      // Requiem's boost: the cyan-teal eye fire and teal speed streaks a boosted skeleton runs with
      if (j.fastEyes) j.fastEyes.visible = boosted;
      if (j.speedLines) j.speedLines.visible = boosted && !lessAnim;
      if (j.fingersL) {
        j.fingersL.visible = true;
        j.fingersL.rotation.x = p.curlL * 1.2;
      }
      if (j.fingersR) {
        j.fingersR.visible = true;
        j.fingersR.rotation.x = p.curlR * 1.2;
      }
    }

    // Trails: team-colored echoes of the ball, pink flecks off its bands, dust wisps off the turf
    const trails = !lessAnim && !shattering && v.speed > 0.5;
    const tc = teamColors[v.team];
    const spacing = Math.max(0.16, v.speed * 0.028);
    for (let k = 0; k < ECHO_COUNT; k++) {
      const echo = slot.echoes[k];
      const mat = slot.echoMats[k];
      if (!echo || !mat) continue;
      const lag = (k + 1) * spacing;
      echo.visible = trails && v.age * v.speed > lag * 0.6;
      if (!echo.visible) continue;
      echo.position.set(-v.dirX * lag, r + lift, -v.dirZ * lag);
      echo.scale.setScalar(r * (0.95 - k * 0.12));
      // Reflected shots shift echoes into the parrier's palette; Requiem-boosted uses teal; burning turns to smoke
      if (reflectPal) mat.color.copy(k % 2 === 0 ? reflectPal.trailHot : reflectPal.trailPrimary);
      else if (boosted) mat.color.copy(k % 2 === 0 ? REQUIEM_BOOST_GLOW_HOT : REQUIEM_BOOST_GLOW);
      else mat.color.copy(k % 2 === 0 ? tc.light : tc.glow);
      mat.color.lerp(SMOKE, Math.min(1, heat * 1.4));
    }
    for (let k = 0; k < FLECK_COUNT; k++) {
      const fleck = slot.flecks[k];
      const mat = slot.fleckMats[k];
      if (!fleck || !mat) continue;
      fleck.visible = trails;
      if (!trails) continue;
      const a = (v.age + (k / FLECK_COUNT) * FLECK_LIFE_SEC) % FLECK_LIFE_SEC;
      const cycle = Math.floor((v.age + (k / FLECK_COUNT) * FLECK_LIFE_SEC) / FLECK_LIFE_SEC);
      const side = (hash01(v.id + cycle, k) - 0.5) * 0.5;
      // Born at the back of the ball, left behind as it rolls on, drifting up and fading
      const behind = r * 0.6 + v.speed * a * 0.85;
      fleck.position.set(
        -v.dirX * behind + v.dirZ * side,
        r * (1.05 + hash01(k, cycle) * 0.5) + a * 0.9 + lift,
        -v.dirZ * behind - v.dirX * side,
      );
      fleck.rotation.set(a * 9, a * 7 + k, 0);
      fleck.scale.setScalar(0.034 + hash01(cycle, k + 3) * 0.028);
      // Reflected shifts flecks into the parrier palette; burning turns them to embers
      const baseFleck = reflectPal
        ? (k % 2 === 0 ? reflectPal.trailHot : reflectPal.trailPrimary)
        : FLECK_BASE[k % FLECK_BASE.length];
      mat.color.copy(baseFleck).lerp(EMBERS[k % EMBERS.length], Math.min(1, heat * 1.6));
      mat.opacity = 0.85 * (1 - a / FLECK_LIFE_SEC);
    }
    for (let k = 0; k < WISP_COUNT; k++) {
      const wisp = slot.wisps[k];
      const mat = slot.wispMats[k];
      if (!wisp || !mat) continue;
      // Dust off the turf: none while it flies its arc
      wisp.visible = trails && lift < 0.05;
      if (!wisp.visible) continue;
      const a = (v.age + (k / WISP_COUNT) * WISP_LIFE_SEC) % WISP_LIFE_SEC;
      const cycle = Math.floor((v.age + (k / WISP_COUNT) * WISP_LIFE_SEC) / WISP_LIFE_SEC);
      const side = (k % 2 === 0 ? 1 : -1) * (0.08 + a * 0.7 + hash01(cycle, k) * 0.08);
      const behind = r * 0.85 + v.speed * a * 0.9;
      wisp.position.set(-v.dirX * behind + v.dirZ * side, 0.05 + a * 0.24, -v.dirZ * behind - v.dirX * side);
      wisp.rotation.y = v.heading;
      const s = 0.06 + (a / WISP_LIFE_SEC) * 0.16;
      wisp.scale.set(s * 1.3, s * 0.55, s);
      mat.opacity = 0.42 * (1 - a / WISP_LIFE_SEC);
    }
  }

  // PROJECTILE CLASHING DISABLED (kept commented, not deleted, in case it returns: see
  // SKELLY_BALL_CLASH_BOUNCE_MIN). A clash's skeleton flew its forward pop alone, drawn here:
  // /**
  //  * A clash's forward pop: no ball (it cracked open where it was stopped), only its mini skeleton
  //  * vaulting the low arc forward (flyingSkeletonPose: its feet on the arc, pitching forward about its
  //  * middle, easing to pivot on its feet as it comes down to land), its shadow and team ring on the
  //  * turf right below it
  //  */
  // function drawFlyingSkeleton(slot: BallSlot, root: Group, v: Readonly<SkeletonBallVisual>, lessAnim: boolean): void {
  //   root.visible = true;
  //   root.position.set(v.x, 0, v.z);
  //   if (slot.roll) slot.roll.visible = false;
  //   if (slot.shell) slot.shell.visible = false;
  //   if (slot.flash) slot.flash.visible = false;
  //   for (const echo of slot.echoes) if (echo) echo.visible = false;
  //   for (const fleck of slot.flecks) if (fleck) fleck.visible = false;
  //   for (const wisp of slot.wisps) if (wisp) wisp.visible = false;
  //   const lift = v.lift;
  //   // Where it will land is right under it: a Skeleton-sized shadow, smaller the higher it flies...
  //   if (slot.shadow) {
  //     slot.shadow.visible = true;
  //     slot.shadow.scale.setScalar((FLY_SHADOW_R / 0.96) * (1 - Math.min(0.45, lift * 0.3)));
  //   }
  //   // ...ringed in its team's color, as the Skeleton it lands as is
  //   if (slot.ring && slot.ringMat) {
  //     slot.ring.visible = true;
  //     slot.ringMat.color.copy(teamColors[v.team].light);
  //     slot.ringMat.opacity = 0.35 + 0.35 * v.airP;
  //   }
  //   const rider = slot.rider;
  //   const j = slot.joints;
  //   if (!rider) return;
  //   const fp = flyingSkeletonPose(v.crackAge, v.airP, v.id * 1.7, lessAnim, flyPose.current);
  //   rider.visible = true;
  //   rider.position.set(0, lift, 0);
  //   rider.rotation.set(0, v.heading + fp.spin, 0);
  //   rider.scale.setScalar(Math.max(0.01, fp.pop));
  //   if (j.body) {
  //     // Tumbles about its middle in the air, about its feet by the landing (SkellyLayer takes it from there)
  //     const h = FLY_PIVOT * (1 - Math.min(1, Math.max(0, (v.airP - 0.6) / 0.4)));
  //     j.body.rotation.set(fp.pitch, 0, fp.roll);
  //     const cr = Math.cos(fp.roll);
  //     j.body.position.set(h * Math.sin(fp.roll), h - h * cr * Math.cos(fp.pitch), -h * cr * Math.sin(fp.pitch));
  //   }
  //   if (j.armL) j.armL.rotation.set(fp.armForwardL, 0, -fp.armSpreadL);
  //   if (j.armR) j.armR.rotation.set(fp.armForwardR, 0, fp.armSpreadR);
  //   if (j.legL) j.legL.rotation.x = fp.legL;
  //   if (j.legR) j.legR.rotation.x = fp.legR;
  //   if (j.head) j.head.rotation.set(fp.headPitch, 0, fp.headTilt);
  //   if (j.sword) j.sword.visible = false;
  //   if (j.fingersL) {
  //     j.fingersL.visible = true;
  //     j.fingersL.rotation.x = fp.curlL * 1.2;
  //   }
  //   if (j.fingersR) {
  //     j.fingersR.visible = true;
  //     j.fingersR.rotation.x = fp.curlR * 1.2;
  //   }
  // }

  /**
   * One frame of a crack-open (a Soul Siphon's, or a Solar Wind's burn: charred halves, a white-hot
   * flare, embers), where the ball cracked (its shards and dust are a FragBurst)
   */
  function drawCrack(c: CrackBurst, colors: { light: Color; glow: Color }, lessAnim: boolean): void {
    if (!c.group) return;
    c.group.position.set(c.x, 0, c.z);
    const pp = c.age / CLASH_CRACK_SEC;
    const fade = (1 - pp) * (1 - pp);
    // The bubble shell splits in two, the halves flung apart across its line, tipping open and fading
    for (let k = 0; k < 2; k++) {
      const half = c.halves[k];
      const mat = c.halfMats[k];
      if (!half || !mat) continue;
      const side = k === 0 ? 1 : -1;
      const out = 0.08 + 1.1 * Math.pow(pp, 0.7);
      const y = Math.max(c.radius * 0.6, c.y + 1.1 * c.age - 5 * c.age * c.age);
      half.position.set(c.sideX * side * out, y, c.sideZ * side * out);
      // The half's dome faces away from the split and tips over outward, its open side turning up
      half.rotation.set(pp * 1.1, Math.atan2(c.sideX * side, c.sideZ * side), 0, 'YXZ');
      half.scale.setScalar(c.radius * 1.28 * (1 + pp * 0.15));
      mat.color.copy(c.burned ? SHELL_CHAR : SHELL_COLOR);
      mat.opacity = (c.burned ? 0.55 : 0.3) * fade;
    }
    // A quick flare in its team's glow (burnt open: white-hot)
    if (c.flash && c.flashMat) {
      const fk = c.age / CRACK_FLASH_SEC;
      c.flash.visible = fk < 1;
      if (fk < 1) {
        c.flash.position.set(0, c.y, 0);
        c.flash.scale.setScalar(c.radius * (1.1 + fk * 1.6));
        c.flashMat.color.copy(c.burned ? FLARE_BURN_HOT : colors.glow);
        c.flashMat.opacity = 0.5 * (1 - fk);
      }
    }
    // Team-tinted flecks bursting off and falling (burnt open: embers)
    for (let k = 0; k < CRACK_FLECKS; k++) {
      const fleck = c.flecks[k];
      const mat = c.fleckMats[k];
      if (!fleck || !mat) continue;
      fleck.visible = !lessAnim || k < 4;
      const a = (k / CRACK_FLECKS) * Math.PI * 2 + hash01(c.seed, k + 41) * 0.6;
      const speed = 2.1 + hash01(c.seed, k + 53) * 1.3;
      const vy = 1.6 + hash01(c.seed, k + 67) * 1.6;
      const y = Math.max(0.03, c.y + vy * c.age - 0.5 * FRAG_GRAVITY * c.age * c.age);
      fleck.position.set(Math.cos(a) * speed * c.age, y, Math.sin(a) * speed * c.age);
      fleck.rotation.set(c.age * (11 + k), c.age * 8 + k, 0);
      fleck.scale.setScalar(0.05 + hash01(k, c.seed) * 0.035);
      if (c.burned) mat.color.copy(EMBERS[k % EMBERS.length]);
      else mat.color.copy(k % 2 === 0 ? colors.light : colors.glow);
      mat.opacity = 0.9 * fade;
    }
  }

  return (
    <group name="skeleton-balls">
      {SLOT_INDICES.map((si) => (
        <group
          key={`ball-${si}`}
          ref={(el) => {
            slots.current[si].root = el;
          }}
          visible={false}
        >
          {/* Ground shadow */}
          <mesh
            ref={(el) => {
              slots.current[si].shadow = el;
            }}
            position={[0, 0.02, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[0.96, 24]} />
            <meshBasicMaterial
              ref={(el) => {
                slots.current[si].shadowMat = el;
              }}
              color="#0a121c"
              transparent
              opacity={0.38}
              depthWrite={false}
            />
          </mesh>

          {/* A clash's flying skeleton's team ring on the turf below (projectile clashing disabled: always hidden) */}
          <mesh
            ref={(el) => {
              slots.current[si].ring = el;
            }}
            position={[0, 0.025, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}
          >
            <ringGeometry args={[0.25, 0.34, 24]} />
            <meshBasicMaterial
              ref={(el) => {
                slots.current[si].ringMat = el;
              }}
              transparent
              opacity={0.6}
              depthWrite={false}
            />
          </mesh>

          {/* The rolling bone ball, pre-tinted per team */}
          <group
            ref={(el) => {
              slots.current[si].roll = el;
            }}
          >
            {teams.map((team) => (
              <group
                key={team}
                ref={(el) => {
                  slots.current[si].variants[team] = el;
                }}
                visible={false}
              >
                <ProjectileCore visualType="skelly_ball" team={team} />
              </group>
            ))}
          </group>

          {/* Translucent bubble shell around it */}
          <mesh
            ref={(el) => {
              slots.current[si].shell = el;
            }}
          >
            <sphereGeometry args={[1.28, 18, 14]} />
            <meshBasicMaterial
              ref={(el) => {
                slots.current[si].shellMat = el;
              }}
              color="#fdf2f8"
              transparent
              opacity={0.16}
              depthWrite={false}
            />
          </mesh>

          {/* Flick flare, or its smoulder in a Solar Wind (colored per frame) */}
          <mesh
            ref={(el) => {
              slots.current[si].flash = el;
            }}
            visible={false}
          >
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial
              ref={(el) => {
                slots.current[si].flashMat = el;
              }}
              color="#22d3ee"
              transparent
              opacity={0.5}
              depthWrite={false}
            />
          </mesh>

          {/* Skelly Belly's Requiem speed glow (halo, pop ring, streaks and motes) and its spectral pusher, sized per frame */}
          <RequiemBoostFx
            onPart={(part, el, index) => {
              storeRequiemBoostPart(slots.current[si].requiem, part, el, index);
            }}
          />
          <SpectralSkeleton
            onPart={(part, el) => {
              storeSpectralPart(slots.current[si].pusher, part, el);
            }}
          />

          {/* The tiny balancing rider (the same mini skeleton the ball bursts into) */}
          <group
            ref={(el) => {
              slots.current[si].rider = el;
            }}
          >
            <MiniSkeletonModel
              onJoint={(joint, el) => {
                storeMiniSkeletonJoint(slots.current[si].joints, joint, el);
              }}
            />
          </group>

          {/* Motion echoes */}
          {Array.from({ length: ECHO_COUNT }, (_, k) => (
            <mesh
              key={`echo-${k}`}
              ref={(el) => {
                slots.current[si].echoes[k] = el;
              }}
              visible={false}
            >
              <sphereGeometry args={[1, 14, 10]} />
              <meshBasicMaterial
                ref={(el) => {
                  slots.current[si].echoMats[k] = el;
                }}
                transparent
                opacity={0.26 - k * 0.05}
                depthWrite={false}
              />
            </mesh>
          ))}

          {/* Pink flecks */}
          {Array.from({ length: FLECK_COUNT }, (_, k) => (
            <mesh
              key={`fleck-${k}`}
              ref={(el) => {
                slots.current[si].flecks[k] = el;
              }}
              visible={false}
            >
              <octahedronGeometry args={[1, 0]} />
              <meshBasicMaterial
                ref={(el) => {
                  slots.current[si].fleckMats[k] = el;
                }}
                color={FLECK_COLORS[k % FLECK_COLORS.length]}
                transparent
                opacity={0.85}
                depthWrite={false}
              />
            </mesh>
          ))}

          {/* Rolling dust wisps */}
          {Array.from({ length: WISP_COUNT }, (_, k) => (
            <mesh
              key={`wisp-${k}`}
              ref={(el) => {
                slots.current[si].wisps[k] = el;
              }}
              visible={false}
            >
              <sphereGeometry args={[1, 10, 8]} />
              <meshBasicMaterial
                ref={(el) => {
                  slots.current[si].wispMats[k] = el;
                }}
                color={WISP_COLOR}
                transparent
                opacity={0.42}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* Bone fragments + dust puffs from balls breaking open */}
      {BURST_INDICES.map((bi) => (
        <group
          key={`burst-${bi}`}
          ref={(el) => {
            bursts.current[bi].group = el;
          }}
          visible={false}
        >
          {Array.from({ length: FRAG_COUNT }, (_, k) => (
            <group
              key={`frag-${k}`}
              ref={(el) => {
                bursts.current[bi].frags[k] = el;
              }}
            >
              <mesh>
                <capsuleGeometry args={[0.028, 0.1, 3, 6]} />
                <meshStandardMaterial color={k % 2 === 0 ? BONE : BONE_SHADE} roughness={0.55} />
              </mesh>
              <mesh position={[0, 0.075, 0]} scale={[1.5, 0.9, 1]}>
                <sphereGeometry args={[0.036, 8, 6]} />
                <meshStandardMaterial color={k % 2 === 0 ? BONE : BONE_SHADE} roughness={0.55} />
              </mesh>
            </group>
          ))}
          {Array.from({ length: DUST_PUFFS }, (_, k) => (
            <mesh
              key={`puff-${k}`}
              ref={(el) => {
                bursts.current[bi].puffs[k] = el;
              }}
            >
              <sphereGeometry args={[1, 10, 8]} />
              <meshBasicMaterial
                ref={(el) => {
                  bursts.current[bi].puffMats[k] = el;
                }}
                color={DUST}
                transparent
                opacity={0.45}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* Clash crack-opens: the shell's two halves, a team flare and team-tinted flecks */}
      {CRACK_INDICES.map((ci) => (
        <group
          key={`crack-${ci}`}
          ref={(el) => {
            cracks.current[ci].group = el;
          }}
          visible={false}
        >
          {[0, 1].map((k) => (
            <group
              key={`half-${k}`}
              ref={(el) => {
                cracks.current[ci].halves[k] = el;
              }}
            >
              {/* A hemisphere (its dome toward local +z), open toward the other half */}
              <mesh>
                <sphereGeometry args={[1, 16, 10, 0, Math.PI]} />
                <meshBasicMaterial
                  ref={(el) => {
                    cracks.current[ci].halfMats[k] = el;
                  }}
                  color="#fdf2f8"
                  transparent
                  opacity={0.3}
                  depthWrite={false}
                  side={DoubleSide}
                />
              </mesh>
            </group>
          ))}
          <mesh
            ref={(el) => {
              cracks.current[ci].flash = el;
            }}
            visible={false}
          >
            <sphereGeometry args={[1, 14, 10]} />
            <meshBasicMaterial
              ref={(el) => {
                cracks.current[ci].flashMat = el;
              }}
              transparent
              opacity={0.5}
              depthWrite={false}
            />
          </mesh>
          {Array.from({ length: CRACK_FLECKS }, (_, k) => (
            <mesh
              key={`crack-fleck-${k}`}
              ref={(el) => {
                cracks.current[ci].flecks[k] = el;
              }}
            >
              <octahedronGeometry args={[1, 0]} />
              <meshBasicMaterial
                ref={(el) => {
                  cracks.current[ci].fleckMats[k] = el;
                }}
                transparent
                opacity={0.9}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
