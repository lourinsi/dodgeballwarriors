/**
 * Boar's Mud Puddle, the pure numbers behind its look (three.js-free, so the suite can read them
 * headless; MudPuddleLayer copies them onto meshes). The puddle covers BOAR_MUD_PUDDLE_RADIUS exactly:
 * its tint and rim end there, and its longest drips reach that far and never past it. The boulder breaks
 * up over it: it squashes flat on the hit and cracks into a few big chunks and many small ones that bounce off
 * the turf, while the mud gushes out from under it, recoils off its edge and jiggles still.
 * Everything here reads the simulation and never writes it.
 */
import {
  BOAR_MUD_COOLDOWN_SEC,
  BOAR_MUD_PUDDLE_DURATION_SEC,
  BOAR_MUD_PUDDLE_RADIUS,
} from '../engine/warriors/constants/boar_skills';
import { P1_BASELINE_Z } from '../engine/constants';
import { WITCH_RITUAL_COOLDOWN_MULT } from '../engine/warriors/constants/witch_skills';

/** Puddles drawn at once: a Boar on each side throwing in a Witch's circle, and a few sent back */
export const MUD_PUDDLE_POOL =
  2 * Math.ceil(BOAR_MUD_PUDDLE_DURATION_SEC / (BOAR_MUD_COOLDOWN_SEC * Math.min(1, WITCH_RITUAL_COOLDOWN_MULT))) + 4;

/** The boulder squashes on the hit for this long, then it cracks and the mud comes out */
export const MUD_SQUASH_SEC = 0.05;
/** It thins out over its last MUD_FADE_SEC */
export const MUD_FADE_SEC = 0.45;
/** What is left of its opacity on its last tick: still plainly there while it still slows */
export const MUD_END_OPACITY = 0.3;

/**
 * Opacity, height (x its settled relief) and spread (share of its full size: never past it) of a puddle with
 * `timer` seconds left, `age` seconds after its boulder broke; nothing once it is out. The mud rushes out to
 * its edge, springs back off it and settles, sloshing up and down as it does. (What slows is always the full
 * circle: its rim and tint are drawn whole from the first frame.)
 */
export function mudPuddleFrame(
  timer: number,
  still = false,
  age = Math.max(0, BOAR_MUD_PUDDLE_DURATION_SEC - timer),
): { opacity: number; height: number; spread: number } {
  if (timer <= 0) return { opacity: 0, height: 0, spread: 0 };
  const opacity = MUD_END_OPACITY + (1 - MUD_END_OPACITY) * Math.min(1, timer / MUD_FADE_SEC);
  if (still) return { opacity, height: 1, spread: 1 };
  const t = Math.max(0, age - MUD_SQUASH_SEC);
  return {
    opacity,
    height: 1 + 1.6 * Math.exp(-6.5 * t) * Math.cos(23 * t),
    spread: 1 - Math.abs(0.85 * Math.exp(-11 * t) * Math.cos(15 * t)),
  };
}

/** The label popping up once the mud is out: 0, past full size, then 1 */
export function mudLabelScale(age: number, still = false): number {
  if (still) return 1;
  const k = Math.min(1, Math.max(0, (age - 0.12) / 0.24)) - 1;
  return Math.max(0, 1 + 2.9 * k * k * k + 1.9 * k * k);
}

/** Drips splashed out of the mud: [angle, half-width (radians), how far out as a share of the radius] */
const DRIPS: readonly (readonly [number, number, number])[] = [
  [0.1, 0.17, 0.97],
  [0.62, 0.13, 0.86],
  [1.12, 0.16, 1],
  [1.72, 0.13, 0.88],
  [2.2, 0.16, 0.98],
  [2.78, 0.14, 0.85],
  [3.3, 0.17, 1],
  [3.95, 0.14, 0.9],
  [4.5, 0.16, 0.97],
  [5.05, 0.13, 0.84],
  [5.6, 0.17, 1],
];

/** The mud's outline at `angle`, as a share of the puddle's radius: a wavy body with drips running out of it */
export function mudPuddleEdge(angle: number): number {
  const body = 0.72 + 0.035 * Math.sin(angle * 3 + 0.6) + 0.02 * Math.sin(angle * 5 - 1.1);
  let edge = body;
  for (const [at, width, reach] of DRIPS) {
    const off = Math.abs(Math.atan2(Math.sin(angle - at), Math.cos(angle - at))) / width;
    if (off < 1) edge = Math.max(edge, body + (reach - body) * Math.cos((off * Math.PI) / 2) ** 0.75);
  }
  return edge;
}

/** Settled mud height at share `r` (0..1) of the way out to its edge: a thick rolled rim round slow ripples */
function mudHeight(r: number, angle: number): number {
  const rim = Math.exp(-(((r - 0.86) / 0.09) ** 2)) * 0.05;
  const ripple = Math.cos(r * 17 + Math.sin(angle * 2) * 0.7) * 0.014 * (1 - r * 0.6);
  const body = 0.035 * Math.sqrt(Math.max(0, 1 - r ** 6));
  return Math.max(0, r >= 1 ? 0 : body + rim + ripple);
}

const RINGS = 24;
const SEGMENTS = 180;

/** The mud's surface as a grid of rings (y up, in world units), its outer edge on the turf */
export function mudSurface(): { positions: number[]; indices: number[] } {
  const positions = [0, mudHeight(0, 0), 0];
  const indices: number[] = [];
  for (let ring = 1; ring <= RINGS; ring++) {
    for (let k = 0; k < SEGMENTS; k++) {
      const angle = (k / SEGMENTS) * Math.PI * 2;
      const reach = (ring / RINGS) * mudPuddleEdge(angle) * BOAR_MUD_PUDDLE_RADIUS;
      positions.push(Math.cos(angle) * reach, mudHeight(ring / RINGS, angle), Math.sin(angle) * reach);
      const next = (k + 1) % SEGMENTS;
      const at = (r: number, s: number) => (r === 0 ? 0 : 1 + (r - 1) * SEGMENTS + s);
      // (the innermost ring is a plain fan round the center)
      indices.push(at(ring - 1, k), at(ring, next), at(ring, k));
      if (ring > 1) indices.push(at(ring - 1, k), at(ring - 1, next), at(ring, next));
    }
  }
  return { positions, indices };
}

export interface MudBlob {
  readonly x: number;
  readonly z: number;
  /** Radius and height of the blob, flattened onto the mud (or the turf) */
  readonly size: number;
  readonly height: number;
}

/** Bubbles standing in the mud, then the fat ends of its drips and a few drops shaken loose between them */
export const MUD_BLOBS: readonly MudBlob[] = (
  [
    [0.35, 0.3, 0.075],
    [0.52, 2.2, 0.06],
    [0.2, 3.9, 0.05],
    [0.62, 4.9, 0.07],
    [0.6, 1.2, 0.045],
    [0.45, 5.7, 0.04],
    [0.62, 3.3, 0.05],
    ...DRIPS.map(([angle, , reach]) => [reach - 0.078, angle, 0.076] as const),
    [0.92, 0.86, 0.045],
    [0.95, 1.45, 0.03],
    [0.9, 2.5, 0.04],
    [0.93, 3.66, 0.035],
    [0.91, 4.78, 0.045],
    [0.94, 5.9, 0.03],
  ] as readonly (readonly [number, number, number])[]
).map(([share, angle, size]) => ({
  x: Math.cos(angle) * share * BOAR_MUD_PUDDLE_RADIUS,
  z: Math.sin(angle) * share * BOAR_MUD_PUDDLE_RADIUS,
  size: size * BOAR_MUD_PUDDLE_RADIUS,
  height: size * BOAR_MUD_PUDDLE_RADIUS * 1.15,
}));

/** Clods the boulder breaks into (the first MUD_CHUNKS big and heavy), and drops of mud spattered out of it */
export const MUD_CHUNKS = 6;
export const MUD_CLODS = 30;
export const MUD_DROPS = 34;
/** With less animation, only this many clods fly (and no drops) */
export const MUD_CLODS_LESS = 6;
/** The whole break, start to finish, its clods shrinking away from MUD_SHRINK_FROM of the way on */
export const MUD_BREAK_SEC = 0.95;
const MUD_SHRINK_FROM = 0.72;
const MUD_DROP_SEC = 0.42;
/** Heavier than the match's own arcs: it lands, and bounces, with a snap */
const GRAVITY = 24;
/** Of its speed, what a clod keeps up and along on each bounce */
const BOUNCE_UP = 0.44;
const BOUNCE_ALONG = 0.6;
const GOLDEN_ANGLE = 2.399963;
/** Where in the air it breaks, and how big a ball its clods start out as */
const BREAK_Y = 0.65;
const BALL_RADIUS = 0.42;

export interface MudBit {
  /** From the puddle's center; y over the turf */
  x: number;
  y: number;
  z: number;
  /** Its size (0 = not drawn) */
  size: number;
  /** How far it has tumbled (radians) */
  spin: number;
  /** Its velocity, for a drop to stretch along */
  vx: number;
  vy: number;
  vz: number;
}

/** A fixed 0..1 for bit `n` of puddle `id` (looks only: the match's seeded rng is never touched) */
function noise(id: number, n: number): number {
  const v = Math.sin(id * 12.9898 + n * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** Where the boulder broke, from the puddle's center: off a back wall, back toward that wall */
export function mudBurstZ(puddleZ: number, p1BaselineZ: number = P1_BASELINE_Z): number {
  return Math.abs(puddleZ) >= Math.abs(p1BaselineZ) - 1e-6 ? Math.sign(puddleZ) * BOAR_MUD_PUDDLE_RADIUS * 0.45 : 0;
}

/** Launch of a flung bit: never back through the wall it broke on */
function launch(angle: number, burstZ: number, speed: number): { vx: number; vz: number } {
  const vz = Math.sin(angle) * speed;
  return { vx: Math.cos(angle) * speed, vz: burstZ !== 0 && vz * burstZ > 0 ? vz * 0.25 : vz };
}

/** A bouncing flight at `t` seconds, thrown up at `up` from `from` over the turf: height, and how long it has carried on */
function bounce(from: number, up: number, t: number): { y: number; along: number } {
  let left = t;
  let y0 = from;
  let vy = up;
  let along = 0;
  let keep = 1;
  for (let hop = 0; hop < 4; hop++) {
    const land = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * y0)) / GRAVITY;
    if (left <= land) return { y: y0 + vy * left - 0.5 * GRAVITY * left * left, along: along + keep * left };
    left -= land;
    along += keep * land;
    vy = (GRAVITY * land - vy) * BOUNCE_UP;
    y0 = 0;
    keep *= BOUNCE_ALONG;
  }
  return { y: 0, along: along + (keep * left) / (1 + left * 8) };
}

/** Clod `i` of the boulder that made puddle `id`, `age` seconds after it struck */
export function mudClodFrame(id: number, i: number, age: number, burstZ: number, still: boolean, out: MudBit): MudBit {
  out.size = out.vx = out.vy = out.vz = 0;
  if (age >= MUD_BREAK_SEC || (still && i >= MUD_CLODS_LESS)) return out;
  const n = 100 + i * 7;
  const chunk = i < MUD_CHUNKS;
  // Packed in the boulder, which flattens and bulges out for MUD_SQUASH_SEC...
  const lift = chunk ? 0.35 - 0.5 * noise(id, n + 5) : 1 - (2 * (i - MUD_CHUNKS + 0.5)) / (MUD_CLODS - MUD_CHUNKS);
  const around = (chunk ? (i / MUD_CHUNKS) * Math.PI * 2 : i * GOLDEN_ANGLE) + id;
  const squash = Math.sin((Math.min(1, age / MUD_SQUASH_SEC) * Math.PI) / 2);
  const ring = Math.sqrt(1 - lift * lift) * BALL_RADIUS * (chunk ? 0.6 : 1) * (1 + 0.45 * squash);
  const from = (BREAK_Y + lift * BALL_RADIUS) * (1 - 0.5 * squash);
  // ...then thrown out of it: the big chunks slow and heavy, the small ones fast and high
  const speed = chunk ? 1.0 + 0.8 * noise(id, n + 1) : 1.5 + 2 * noise(id, n + 1);
  const up = chunk ? 3.2 + 1.4 * noise(id, n + 2) : 3 + 3.4 * noise(id, n + 2);
  const { vx, vz } = launch(around, burstZ, speed);
  const { y, along } = bounce(from, up, Math.max(0, age - MUD_SQUASH_SEC));
  const share = age / MUD_BREAK_SEC;
  const shrink = share > MUD_SHRINK_FROM ? (1 - share) / (1 - MUD_SHRINK_FROM) : 1;
  out.size = (chunk ? 0.25 + 0.08 * noise(id, n + 3) : 0.08 + 0.1 * noise(id, n + 3)) * shrink;
  out.x = Math.cos(around) * ring + vx * along;
  out.z = burstZ + Math.sin(around) * ring + vz * along;
  out.y = y + out.size * 0.6;
  // It tumbles as far as it travels, so each bounce slows its roll
  out.spin = noise(id, n + 4) * 6 + along * (chunk ? 7 : 13);
  return out;
}

/** Drop `i` of the spatter, `age` seconds after it struck: squirted out as it cracks, flung out fast and thin, gone in MUD_DROP_SEC */
export function mudDropFrame(id: number, i: number, sinceHit: number, burstZ: number, still: boolean, out: MudBit): MudBit {
  out.size = 0;
  const age = sinceHit - MUD_SQUASH_SEC * 0.6;
  const n = 900 + i * 5;
  const life = MUD_DROP_SEC * (0.6 + 0.4 * noise(id, n + 1));
  if (still || age < 0 || age >= life) return out;
  const { vx, vz } = launch(noise(id, n) * Math.PI * 2, burstZ, 2 + 3.4 * noise(id, n + 2));
  const up = 2.4 + 5 * noise(id, n + 3);
  out.x = vx * age;
  out.z = burstZ + vz * age;
  out.y = Math.max(0.04, 0.35 + up * age - 0.5 * GRAVITY * age * age);
  out.vx = vx;
  out.vy = up - GRAVITY * age;
  out.vz = vz;
  out.size = (0.016 + 0.026 * noise(id, n + 4)) * (1 - (age / life) ** 3);
  return out;
}
