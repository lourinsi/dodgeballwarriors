import {
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from 'three';
import {
  createRequiemPopRing,
  REQUIEM_BOOST_COLOR,
  REQUIEM_BOOST_HOT_COLOR,
  requiemGlowCalm,
  requiemHaloReach,
  requiemPopRing,
  type RequiemPusherPose,
} from './requiemBoostVisuals';

/** Requiem's speed-glow teal and its pale core, for the trails that turn to it (see requiemBoostVisuals) */
export const REQUIEM_BOOST_GLOW = new Color(REQUIEM_BOOST_COLOR);
export const REQUIEM_BOOST_GLOW_HOT = new Color(REQUIEM_BOOST_HOT_COLOR);

// ---- The glow: halo, pop ring, speed streaks and motes ----

/** Speed streaks and motes trailing behind a boosted shot */
export const REQUIEM_STREAK_COUNT = 4;
export const REQUIEM_MOTE_COUNT = 6;

/** One glow's meshes, handed out by RequiemBoostFx as they mount */
export interface RequiemBoostFxRefs {
  aura: Mesh | null;
  auraMat: MeshBasicMaterial | null;
  ring: Mesh | null;
  ringMat: MeshBasicMaterial | null;
  /** Streaks and motes, turned to the shot's heading (its local -Z is behind the shot) */
  trail: Group | null;
  streaks: (Mesh | null)[];
  motes: (Mesh | null)[];
}

export function emptyRequiemBoostFxRefs(): RequiemBoostFxRefs {
  return {
    aura: null,
    auraMat: null,
    ring: null,
    ringMat: null,
    trail: null,
    streaks: new Array<Mesh | null>(REQUIEM_STREAK_COUNT).fill(null),
    motes: new Array<Mesh | null>(REQUIEM_MOTE_COUNT).fill(null),
  };
}

type RequiemBoostListPart = 'streaks' | 'motes';
type RequiemBoostSinglePart = Exclude<keyof RequiemBoostFxRefs, RequiemBoostListPart>;
export type RequiemBoostPart = RequiemBoostSinglePart | RequiemBoostListPart;
/** What RequiemBoostFx hands out for a part (one of a list's meshes, for a streak or mote) */
export type RequiemBoostPartEl<K extends RequiemBoostPart> = K extends RequiemBoostSinglePart
  ? RequiemBoostFxRefs[K]
  : Mesh | null;

/** RequiemBoostFx hands each of its parts to this as it mounts (and null as it unmounts); `index` places a streak or mote */
export type RequiemBoostFxSink = <K extends RequiemBoostPart>(part: K, el: RequiemBoostPartEl<K>, index?: number) => void;

/** Keeps one part RequiemBoostFx handed out (call it from the sink, never during render) */
export function storeRequiemBoostPart<K extends RequiemBoostPart>(
  refs: RequiemBoostFxRefs,
  part: K,
  el: RequiemBoostPartEl<K>,
  index = 0,
): void {
  if (part === 'streaks') refs.streaks[index] = el as Mesh | null;
  else if (part === 'motes') refs.motes[index] = el as Mesh | null;
  else (refs as unknown as Record<string, unknown>)[part] = el;
}

/** One frame of a Requiem speed glow */
export interface RequiemBoostFxFrame {
  /** 0..1 how much of it shows (the fade in and out: stepRequiemFade); 0 hides it */
  level: number;
  /** 0..1 pop strength (requiemBoostPop): a small ring blinking out and the halo flashing, brighter */
  pop: number;
  /** Height of the glow's center over the ground spot */
  y: number;
  /** Half-size of what it wraps: across (x), up (y) and along its travel (z) */
  rx: number;
  ry: number;
  rz: number;
  /** Halo opacity at rest (smaller for the crowd of skeletons than for a lone shot) */
  strength: number;
  /** Travel heading (yaw, 0 faces +Z) and speed (world units/s): streaks and motes trail behind it; speed 0 draws none */
  heading: number;
  speed: number;
  /** Render clock (seconds) and a per-thing phase, for the shimmer and the trail's flow */
  t: number;
  phase: number;
  /** Less Animation: a steady halo, no shimmer, no ring and no streaks or motes (the pop is the halo's brief flash) */
  lessAnim: boolean;
}

const ring = createRequiemPopRing();

/** Lanes of the streaks behind a shot: across and up, as fractions of its half-width and half-height */
const STREAK_LANES: readonly (readonly [number, number])[] = [
  [-0.78, 0.32],
  [0.74, 0.18],
  [-0.36, -0.38],
  [0.42, -0.5],
];

function hash01(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Sizes, places and fades one Requiem speed glow for this frame (hides it at level 0) */
export function drawRequiemBoostFx(fx: RequiemBoostFxRefs, f: Readonly<RequiemBoostFxFrame>): void {
  const shown = f.level > 0.003;
  // A big shot (a Hellfire column, the Ink splash) is toned down so it never swamps the court
  const calm = requiemGlowCalm(f.rx, f.rz);
  const { aura, auraMat } = fx;
  if (aura && auraMat) {
    aura.visible = shown;
    if (shown) {
      const shimmer = f.lessAnim ? 0 : Math.sin(f.t * 13 + f.phase) * 0.5 + Math.sin(f.t * 21 + f.phase * 1.7) * 0.5;
      // Hugging a big shot closer and fainter, so the floor under a boosted column still reads
      const swell = requiemHaloReach(f.rx, f.rz) * (1 + f.pop * 0.3 * calm + shimmer * 0.04);
      aura.position.set(0, f.y, 0);
      aura.scale.set(f.rx * swell, f.ry * swell, f.rz * swell);
      auraMat.color.copy(REQUIEM_BOOST_GLOW).lerp(REQUIEM_BOOST_GLOW_HOT, f.pop * 0.6);
      const rest = f.strength * calm * (1 + shimmer * 0.15);
      auraMat.opacity = Math.min(0.9, rest + f.pop * 0.4 * calm * calm) * f.level;
    }
  }
  if (fx.ring && fx.ringMat) {
    const show = shown && f.pop > 0 && !f.lessAnim;
    fx.ring.visible = show;
    if (show) {
      // A small blink out from the halo's edge (the ring lies flat: its local y runs along z)
      requiemPopRing(f.pop, f.rx, f.rz, ring);
      fx.ring.position.set(0, f.y, 0);
      fx.ring.scale.set(ring.rx, ring.rz, 1);
      fx.ringMat.opacity = ring.opacity * f.level;
    }
  }
  const trail = fx.trail;
  if (!trail) return;
  const flowing = shown && !f.lessAnim && f.speed > 0.05;
  trail.visible = flowing;
  if (!flowing) return;
  trail.position.set(0, f.y, 0);
  trail.rotation.set(0, f.heading, 0);
  // Longer streaks the faster it goes, each one flowing back off the shot and thinning out
  const len = Math.max(0.35, Math.min(1.2, f.speed * 0.08));
  const thick = Math.max(0.022, Math.min(0.06, Math.max(f.rx, f.ry) * 0.07));
  for (let k = 0; k < REQUIEM_STREAK_COUNT; k++) {
    const streak = fx.streaks[k];
    if (!streak) continue;
    const frac = (f.t * 2.4 + k * 0.27 + f.phase * 0.1) % 1;
    const [lx, ly] = STREAK_LANES[k];
    const l = len * (k % 2 === 0 ? 1 : 0.75) * (1 - frac * 0.35);
    streak.position.set(lx * f.rx, ly * f.ry * 0.8, -(f.rz * 0.7 + frac * len * 1.2 + l / 2));
    streak.scale.set(thick * (1 - frac * 0.8), l, thick * (1 - frac * 0.8));
    (streak.material as MeshBasicMaterial).opacity = 0.7 * (1 - frac * 0.7) * f.level;
  }
  // Motes: specks shed off its back, drifting behind and up as they fade
  const moteSize = Math.max(0.035, Math.min(0.08, Math.max(f.rx, f.ry) * 0.09));
  for (let k = 0; k < REQUIEM_MOTE_COUNT; k++) {
    const mote = fx.motes[k];
    if (!mote) continue;
    const u = f.t * 1.6 + k / REQUIEM_MOTE_COUNT + f.phase * 0.05;
    const frac = u % 1;
    const cycle = Math.floor(u);
    const side = (hash01(k, cycle) - 0.5) * 1.8 * f.rx;
    const up = (hash01(cycle, k + 3) - 0.5) * f.ry * 0.9 + frac * 0.3;
    mote.position.set(side, up, -(f.rz * 0.5 + frac * len * 1.7));
    mote.scale.setScalar(moteSize * (1 - frac * 0.6));
    (mote.material as MeshBasicMaterial).opacity = 0.85 * (1 - frac) * f.level;
  }
}

// ---- The spectral skeletons shoving a boosted shot along ----

/** Shared model geometry (model units: facing +Z, origin at the hip; see SPECTRAL_SHOULDER_Y / SPECTRAL_ARM_REACH) */
export const SPECTRAL_GEO = {
  pelvis: new SphereGeometry(0.075, 10, 8),
  spine: new CylinderGeometry(0.022, 0.026, 0.36, 6),
  ribs: [new TorusGeometry(0.1, 0.017, 5, 14), new TorusGeometry(0.11, 0.017, 5, 14), new TorusGeometry(0.095, 0.016, 5, 14)],
  arm: new CapsuleGeometry(0.022, 0.17, 3, 6),
  hand: new SphereGeometry(0.038, 8, 6),
  leg: new CapsuleGeometry(0.024, 0.18, 3, 6),
  foot: new SphereGeometry(0.035, 8, 6),
  skull: new SphereGeometry(0.17, 16, 12),
  jaw: new SphereGeometry(0.11, 12, 8),
  eye: new SphereGeometry(0.036, 8, 6),
  tail: new ConeGeometry(0.12, 0.5, 10, 1, true),
} as const;

/** A streak (unit, tapering to its tail) and a mote, shared by every glow */
export const REQUIEM_TRAIL_GEO = {
  streak: new CylinderGeometry(0.5, 0.12, 1, 6, 1, true),
  mote: new SphereGeometry(1, 8, 6),
} as const;

/** One spectral skeleton's joints and materials, handed out by SpectralSkeleton as they mount */
export interface SpectralSkeletonRefs {
  root: Group | null;
  body: Group | null;
  armL: Group | null;
  armR: Group | null;
  legL: Group | null;
  legR: Group | null;
  head: Group | null;
  tail: Mesh | null;
  boneMat: MeshStandardMaterial | null;
  glowMat: MeshBasicMaterial | null;
  wispMat: MeshBasicMaterial | null;
}

export function emptySpectralSkeletonRefs(): SpectralSkeletonRefs {
  return {
    root: null,
    body: null,
    armL: null,
    armR: null,
    legL: null,
    legR: null,
    head: null,
    tail: null,
    boneMat: null,
    glowMat: null,
    wispMat: null,
  };
}

/** SpectralSkeleton hands each joint and material to this as it mounts (and null as it unmounts) */
export type SpectralSkeletonSink = <K extends keyof SpectralSkeletonRefs>(part: K, el: SpectralSkeletonRefs[K]) => void;

/** Keeps one part SpectralSkeleton handed out (call it from the sink, never during render) */
export function storeSpectralPart<K extends keyof SpectralSkeletonRefs>(
  refs: SpectralSkeletonRefs,
  part: K,
  el: SpectralSkeletonRefs[K],
): void {
  refs[part] = el;
}

/** One frame of a spectral skeleton: where (in its parent's frame), facing, size, fade and pose */
export interface SpectralSkeletonFrame {
  x: number;
  y: number;
  z: number;
  heading: number;
  scale: number;
  /** 0..1 fade (it materializes a little smaller and grows in) */
  level: number;
  /** 0..1 the boost's pop: it flashes brighter as it arrives */
  pop: number;
  pose: Readonly<RequiemPusherPose>;
}

const BONE_EMISSIVE = 0.75;

/** Places, poses and fades one spectral skeleton (null hides it) */
export function drawSpectralSkeleton(r: SpectralSkeletonRefs, f: Readonly<SpectralSkeletonFrame> | null): void {
  const root = r.root;
  if (!root) return;
  const shown = f !== null && f.level > 0.003;
  root.visible = shown;
  if (!shown) return;
  const p = f.pose;
  root.position.set(f.x, f.y, f.z);
  root.rotation.set(0, f.heading, 0);
  root.scale.setScalar(f.scale * (0.82 + 0.18 * f.level));
  if (r.body) {
    r.body.position.set(0, p.bob, 0);
    r.body.rotation.set(p.lean, 0, 0);
  }
  if (r.armL) r.armL.rotation.set(p.armL, 0, -p.spread);
  if (r.armR) r.armR.rotation.set(p.armR, 0, p.spread);
  if (r.legL) r.legL.rotation.set(p.legL, 0, 0);
  if (r.legR) r.legR.rotation.set(p.legR, 0, 0);
  if (r.head) r.head.rotation.set(p.head, 0, 0);
  // The wisp streams out behind (its cone's tip turned to -Z), swaying side to side
  if (r.tail) r.tail.rotation.set(-Math.PI / 2, 0, p.sway);
  if (r.boneMat) {
    r.boneMat.opacity = 0.68 * f.level;
    r.boneMat.emissiveIntensity = BONE_EMISSIVE + f.pop * 0.9;
  }
  if (r.glowMat) r.glowMat.opacity = 0.95 * f.level;
  if (r.wispMat) r.wispMat.opacity = 0.32 * f.level;
}
