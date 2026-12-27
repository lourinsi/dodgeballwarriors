/**
 * Quick Step's landing shockwave, render side only: a thin ring of lightning hugging the ground and the
 * static spitting behind it, drawn at exactly the radius the simulation's wave has this tick
 * (state.quickStepWaves), and the arc that leaps out to every skeleton the wave zaps ('quick_step_zap').
 *
 * It READS the simulation and never writes it. Three.js-free on purpose, so it runs headless
 * (scripts/verify-skill-entity.ts checks the drawn ring against the sim's radius): everything goes into
 * one pair of vertex buffers in court coordinates, which QuickStepWaves draws in a single call. Colors
 * are additive, so black is unseen.
 */
import type { QuickStepWave } from '../engine/types';
import { QUICK_STEP_SHOCKWAVE_RADIUS } from '../engine/warriors/constants/fastboy_skills';

/** Shockwaves (one per fighter at most) and zaps that can show at once; past that the oldest go undrawn */
export const WAVE_POOL = 4;
export const ZAP_POOL = 8;
/** Once the simulation's wave is over, its ring fizzles out where it stopped over this long */
export const WAVE_FIZZLE_SEC = 0.1;
export const ZAP_SEC = 0.26;
/** The lightning takes a new shape this often (with Less Animation: it holds one shape) */
const RESTRIKE_SEC = 0.045;

/** The ring lies this far off the ground, its crackle rising no more than RING_LIFT above that */
const GROUND_Y = 0.07;
const RING_LIFT = 0.08;
const RING_SEGS = 48;
/** How far the ring crackles in from the wave's edge, never out past it */
const RING_JAG = 0.13;
const RING_CORE_W = 0.055;
const RING_GLOW_W = 0.24;
/** Ground static: short crooked sparks trailing in from the ring */
const SPARKS = 11;
const SPARK_SEGS = 3;
const SPARK_LEN = 0.42;
const SPARK_CORE_W = 0.03;
const SPARK_GLOW_W = 0.12;
/** A zap: one bolt out from the landing spot, and arcs crawling up the skeleton it hit */
const BOLT_SEGS = 9;
const BOLT_CORE_W = 0.06;
const BOLT_GLOW_W = 0.3;
const CRAWLS = 3;
const CRAWL_SEGS = 5;
const CRAWL_CORE_W = 0.045;
const CRAWL_GLOW_W = 0.2;

/** A flat segment is two ribbons (core, glow) of two halves each; a standing one has two more crossing it */
const FLAT_QUADS = 4;
const CROSSED_QUADS = 8;
const WAVE_QUADS = (RING_SEGS + SPARKS * SPARK_SEGS) * FLAT_QUADS;
const ZAP_QUADS = (BOLT_SEGS + CRAWLS * CRAWL_SEGS) * CROSSED_QUADS;
export const QUICK_STEP_FX_MAX_QUADS = WAVE_POOL * WAVE_QUADS + ZAP_POOL * ZAP_QUADS;

type Rgb = readonly [number, number, number];
const CORE: Rgb = [0.92, 0.98, 1];
const GLOW: Rgb = [0.16, 0.5, 1];
/** Fastboy's gold, in the sparks */
const SPARK_GLOW: Rgb = [0.95, 0.72, 0.16];

interface DrawnWave {
  readonly ownerTeam: number;
  readonly landTick: number;
  readonly x: number;
  readonly z: number;
  radius: number;
  /** Seconds since the simulation's wave was over (0: still rolling out) */
  overFor: number;
}

interface DrawnZap {
  readonly x: number;
  readonly z: number;
  readonly fromX: number;
  readonly fromZ: number;
  readonly seed: number;
  age: number;
}

export interface QuickStepFx {
  readonly pos: Float32Array;
  readonly col: Float32Array;
  /** Quads written this frame: 0 = nothing to draw */
  quads: number;
  waves: DrawnWave[];
  zaps: DrawnZap[];
  clock: number;
  lastTick: number;
  zapSeed: number;
}

export function createQuickStepFx(): QuickStepFx {
  return {
    pos: new Float32Array(QUICK_STEP_FX_MAX_QUADS * 12),
    col: new Float32Array(QUICK_STEP_FX_MAX_QUADS * 12),
    quads: 0,
    waves: [],
    zaps: [],
    clock: 0,
    lastTick: 0,
    zapSeed: 0,
  };
}

/** Two triangles per quad, for every quad the buffers can hold */
export function createQuickStepFxIndex(): Uint16Array {
  const index = new Uint16Array(QUICK_STEP_FX_MAX_QUADS * 6);
  for (let q = 0; q < QUICK_STEP_FX_MAX_QUADS; q++) {
    const v = q * 4;
    index.set([v, v + 1, v + 2, v, v + 2, v + 3], q * 6);
  }
  return index;
}

/** The wave zapped a skeleton at (x, z): its arc shows from the next frame */
export function addQuickStepZap(fx: QuickStepFx, zap: { readonly x: number; readonly z: number; readonly fromX: number; readonly fromZ: number }): void {
  fx.zapSeed = (fx.zapSeed + 1) % 997;
  fx.zaps.push({ x: zap.x, z: zap.z, fromX: zap.fromX, fromZ: zap.fromZ, seed: fx.zapSeed * 3.7, age: 0 });
  if (fx.zaps.length > ZAP_POOL) fx.zaps.shift();
}

/** Stable 0..1 per (a, b): the same bolt on the same strike always takes the same shape */
function fxHash(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Half a ribbon: lit along its line (a -> b), black along its edge (ea -> eb) */
function pushHalf(
  fx: QuickStepFx,
  ax: number, ay: number, az: number,
  eax: number, eay: number, eaz: number,
  ebx: number, eby: number, ebz: number,
  bx: number, by: number, bz: number,
  rgb: Rgb,
  lit: number,
  edge: number,
): void {
  if (fx.quads >= QUICK_STEP_FX_MAX_QUADS) return;
  const at = fx.quads * 12;
  const p = fx.pos;
  p[at] = ax; p[at + 1] = ay; p[at + 2] = az;
  p[at + 3] = eax; p[at + 4] = eay; p[at + 5] = eaz;
  p[at + 6] = ebx; p[at + 7] = eby; p[at + 8] = ebz;
  p[at + 9] = bx; p[at + 10] = by; p[at + 11] = bz;
  const c = fx.col;
  for (let i = 0; i < 3; i++) {
    c[at + i] = c[at + 9 + i] = rgb[i] * lit;
    c[at + 3 + i] = c[at + 6 + i] = rgb[i] * lit * edge;
  }
  fx.quads += 1;
}

/** The points of the bolt being written */
const pts = new Float32Array((Math.max(RING_SEGS, BOLT_SEGS, CRAWL_SEGS, SPARK_SEGS) + 1) * 3);

function setPoint(i: number, x: number, y: number, z: number): void {
  pts[i * 3] = x;
  pts[i * 3 + 1] = y;
  pts[i * 3 + 2] = z;
}

/** One ribbon along points i -> i + 1, half its width each way along (ox, oy, oz) */
function pushRibbon(fx: QuickStepFx, i: number, ox: number, oy: number, oz: number, wa: number, wb: number, rgb: Rgb, lit: number, edge: number): void {
  const a = i * 3;
  const b = a + 3;
  for (const side of [0.5, -0.5]) {
    const da = side * wa;
    const db = side * wb;
    pushHalf(
      fx,
      pts[a], pts[a + 1], pts[a + 2],
      pts[a] + ox * da, pts[a + 1] + oy * da, pts[a + 2] + oz * da,
      pts[b] + ox * db, pts[b + 1] + oy * db, pts[b + 2] + oz * db,
      pts[b], pts[b + 1], pts[b + 2],
      rgb, lit, edge,
    );
  }
}

/** The bolt along the first `segs` + 1 points: a bright core in a soft glow, thinning toward its ends */
function pushBolt(fx: QuickStepFx, segs: number, coreW: number, glowW: number, glow: Rgb, lit: number, crossed: boolean, tail: number): void {
  for (let i = 0; i < segs; i++) {
    const dx = pts[i * 3 + 3] - pts[i * 3];
    const dy = pts[i * 3 + 4] - pts[i * 3 + 1];
    const dz = pts[i * 3 + 5] - pts[i * 3 + 2];
    const flat = Math.hypot(dx, dz);
    // Across it on the ground (along x where it runs straight up), and square to both
    const ox = flat > 1e-4 ? -dz / flat : 1;
    const oz = flat > 1e-4 ? dx / flat : 0;
    const wa = 1 - (1 - tail) * (i / segs);
    const wb = 1 - (1 - tail) * ((i + 1) / segs);
    pushRibbon(fx, i, ox, 0, oz, coreW * wa, coreW * wb, CORE, lit, 0.45);
    pushRibbon(fx, i, ox, 0, oz, glowW * wa, glowW * wb, glow, lit * 0.8, 0);
    if (!crossed) continue;
    const len = Math.hypot(dx, dy, dz) || 1;
    const ux = (dy * oz) / len;
    const uy = (dz * ox - dx * oz) / len;
    const uz = (-dy * ox) / len;
    pushRibbon(fx, i, ux, uy, uz, coreW * wa, coreW * wb, CORE, lit, 0.45);
    pushRibbon(fx, i, ux, uy, uz, glowW * wa, glowW * wb, glow, lit * 0.8, 0);
  }
}

/** The ring at the wave's radius (its core's outer edge touches it, never past it) and the static behind it */
function writeWave(fx: QuickStepFx, wave: DrawnWave, calm: boolean): void {
  const { x, z, radius } = wave;
  if (radius <= 1e-3) return;
  const seed = wave.landTick * 0.37 + wave.ownerTeam * 19.1;
  const strike = calm ? 0 : Math.floor(fx.clock / RESTRIKE_SEC);
  const reach = Math.min(1, radius / QUICK_STEP_SHOCKWAVE_RADIUS);
  const flicker = calm ? 0.95 : 0.8 + 0.2 * fxHash(seed, strike + 3);
  const lit = flicker * (1 - 0.25 * reach) * (1 - Math.min(1, wave.overFor / WAVE_FIZZLE_SEC));
  if (lit <= 0.004) return;

  // Every third point runs out to the very edge; the ones between crackle in from it
  const jag = Math.min(RING_JAG, radius * 0.3);
  const coreW = Math.min(RING_CORE_W, radius * 0.5);
  const glowW = Math.min(RING_GLOW_W, radius);
  const ringR = (i: number) => radius - coreW * 0.5 - (i % 3 === 0 ? 0 : jag * fxHash(seed + i * 3.1, strike));
  const ringY = (i: number) => GROUND_Y + RING_LIFT * fxHash(seed + i * 5.7, strike + 11);
  for (let i = 0; i < RING_SEGS; i++) {
    const a0 = (i / RING_SEGS) * Math.PI * 2;
    const a1 = ((i + 1) / RING_SEGS) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const j = (i + 1) % RING_SEGS;
    const r0 = ringR(i), r1 = ringR(j), y0 = ringY(i), y1 = ringY(j);
    for (const side of [0.5, -0.5]) {
      for (const [w, rgb, k, edge] of [[coreW, CORE, lit, 0.45], [glowW, GLOW, lit * 0.85, 0]] as const) {
        // The glow spills inward, behind the front, hardly past it
        const e0 = r0 + side * w * (side > 0 && rgb === GLOW ? 0.4 : 1);
        const e1 = r1 + side * w * (side > 0 && rgb === GLOW ? 0.4 : 1);
        pushHalf(
          fx,
          x + c0 * r0, y0, z + s0 * r0,
          x + c0 * e0, y0, z + s0 * e0,
          x + c1 * e1, y1, z + s1 * e1,
          x + c1 * r1, y1, z + s1 * r1,
          rgb, k, edge,
        );
      }
    }
  }

  if (calm) return;
  for (let k = 0; k < SPARKS; k++) {
    const h = (n: number) => fxHash(seed + k * 7.3 + n * 1.9, strike + k * 5);
    // Each fizzles on its own beat
    if (h(0) > 0.7) continue;
    let ang = ((k + h(1)) / SPARKS) * Math.PI * 2;
    let r = radius * (0.72 + 0.24 * h(2));
    const step = (Math.min(SPARK_LEN, radius * 0.6) * (0.5 + 0.5 * h(3))) / SPARK_SEGS;
    for (let i = 0; i <= SPARK_SEGS; i++) {
      setPoint(i, x + Math.cos(ang) * r, GROUND_Y + h(10 + i) * 0.05, z + Math.sin(ang) * r);
      r = Math.max(0.04, r - step);
      ang += ((h(4 + i) - 0.5) * 0.34) / Math.max(0.3, r);
    }
    pushBolt(fx, SPARK_SEGS, SPARK_CORE_W, SPARK_GLOW_W, k % 2 ? GLOW : SPARK_GLOW, lit * 0.8, false, 0.2);
  }
}

/** The arc from the landing spot to the skeleton, and the ones crawling up where it stood */
function writeZap(fx: QuickStepFx, zap: DrawnZap, calm: boolean): void {
  const strike = calm ? 0 : Math.floor(zap.age / RESTRIKE_SEC);
  const lit = Math.sqrt(Math.max(0, 1 - zap.age / ZAP_SEC)) * (calm ? 0.9 : 0.8 + 0.2 * fxHash(zap.seed, strike + 7));
  if (lit <= 0.004) return;
  const dx = zap.x - zap.fromX;
  const dz = zap.z - zap.fromZ;
  const len = Math.hypot(dx, dz) || 1;
  for (let i = 0; i <= BOLT_SEGS; i++) {
    const t = i / BOLT_SEGS;
    const mid = Math.sin(t * Math.PI);
    const off = (fxHash(zap.seed + i * 3.1, strike) - 0.5) * 0.34 * mid;
    const y = 0.1 + 0.38 * t + (fxHash(zap.seed + i * 5.3, strike + 17) - 0.5) * 0.22 * mid;
    setPoint(i, zap.fromX + dx * t - (dz / len) * off, y, zap.fromZ + dz * t + (dx / len) * off);
  }
  pushBolt(fx, BOLT_SEGS, BOLT_CORE_W, BOLT_GLOW_W, GLOW, lit, true, 0.7);
  for (let k = 0; k < CRAWLS; k++) {
    const h = (n: number) => fxHash(zap.seed + k * 11.3 + n * 2.3, strike + k * 3);
    const a0 = ((k + h(1)) / CRAWLS) * Math.PI * 2;
    for (let i = 0; i <= CRAWL_SEGS; i++) {
      const t = i / CRAWL_SEGS;
      const ang = a0 + (t - 0.5) * 1.6 + (h(4 + i) - 0.5) * 0.5;
      const r = 0.24 + h(12 + i) * 0.16;
      setPoint(i, zap.x + Math.cos(ang) * r, 0.08 + t * (0.75 + h(2) * 0.3), zap.z + Math.sin(ang) * r);
    }
    pushBolt(fx, CRAWL_SEGS, CRAWL_CORE_W, CRAWL_GLOW_W, k % 2 ? SPARK_GLOW : GLOW, lit, true, 0.4);
  }
}

/**
 * One frame: follows the simulation's waves (each ring drawn at its wave's own radius, however fast the
 * frames come) and rewrites the buffers. A wave that is over fizzles out where it stopped. `calm` (Less
 * Animation): the ring alone, holding one shape and a steady light.
 */
export function stepQuickStepFx(
  fx: QuickStepFx,
  state: { readonly tick: number; readonly quickStepWaves: readonly Readonly<QuickStepWave>[] },
  dt: number,
  calm: boolean,
): void {
  fx.quads = 0;
  // A new match: nothing of the last one lingers
  if (state.tick < fx.lastTick) {
    fx.waves.length = 0;
    fx.zaps.length = 0;
  }
  fx.lastTick = state.tick;
  const live = state.quickStepWaves;
  if (live.length === 0 && fx.waves.length === 0 && fx.zaps.length === 0) return;
  fx.clock += dt;

  const isLive = (d: DrawnWave, w: Readonly<QuickStepWave>) => d.landTick === w.landTick && d.ownerTeam === w.ownerTeam && d.x === w.x && d.z === w.z;
  for (const drawn of fx.waves) {
    const wave = live.find((w) => isLive(drawn, w));
    if (wave) drawn.radius = wave.radius;
    else drawn.overFor += dt;
  }
  for (const w of live) {
    if (fx.waves.some((d) => isLive(d, w))) continue;
    fx.waves.push({ ownerTeam: w.ownerTeam, landTick: w.landTick, x: w.x, z: w.z, radius: w.radius, overFor: 0 });
  }
  fx.waves = fx.waves.filter((d) => d.overFor < WAVE_FIZZLE_SEC).slice(-WAVE_POOL);
  for (const wave of fx.waves) writeWave(fx, wave, calm);

  for (const zap of fx.zaps) writeZap(fx, zap, calm);
  for (const zap of fx.zaps) zap.age += dt;
  fx.zaps = fx.zaps.filter((zap) => zap.age < ZAP_SEC);
}
