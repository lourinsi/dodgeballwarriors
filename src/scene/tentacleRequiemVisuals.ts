import type { FighterState, Team } from '../engine/types';
import { requiemInEffect } from '../engine/warriors/skellyBelly';
import {
  createRequiemPusherPose,
  REQUIEM_BOOST_COLOR,
  REQUIEM_BOOST_HOT_COLOR,
  type RequiemPusherPose,
} from './requiemBoostVisuals';

/**
 * Skelly Belly's Requiem on his Hentopius teammate's Tentacle Slap (2v2; render only). While a Skelly Belly
 * of Hentopius's side has Requiem in effect (requiemInEffect: ON, or lingering through REQUIEM_QW_UNLOCK_SEC
 * while his arms come down), the segmented green tentacle stays intact and wears Requiem's spectral overlay:
 *  - Two helical strands of glowing teal-green/cyan spectral wisps spiraling tightly along the tentacle shaft
 *    from Hentopius out to the tip.
 *  - Small floating ghostly cartoon skulls drifting along and alternating around the tentacle length.
 *  - At the tip on hit/apex/sweep, a bright cyan-teal spectral burst (ring, glow flare, tiny rising skulls)
 *    with a translucent spectral skeleton rising from the impact.
 * The entire overlay fades in and out smoothly with Requiem (RequiemFadeBook / stepRequiemFade) whenever
 * Requiem toggles off, exits linger, or Skelly Belly goes down. Nothing here mutates simulation state.
 */

export const TENTACLE_REQUIEM_STRANDS = 2;
export const TENTACLE_REQUIEM_STRAND_WISPS = 11;
export const TENTACLE_REQUIEM_WISPS = TENTACLE_REQUIEM_STRANDS * TENTACLE_REQUIEM_STRAND_WISPS;
/** Floating ghostly cartoon skulls drifting along both sides of the tentacle */
export const TENTACLE_REQUIEM_SKULLS = 8;
/** Tiny skulls popping/orbiting around the tip spectral burst */
export const TENTACLE_REQUIEM_TIP_SKULLS = 4;
/** Full helical turns each wisp strand makes from base to tip */
export const TENTACLE_REQUIEM_TURNS = 3.25;
/** Flow rate (tentacle lengths per second) for wisps and drifting skulls */
export const TENTACLE_REQUIEM_WISP_FLOW = 0.6;
export const TENTACLE_REQUIEM_SKULL_DRIFT = 0.22;
/** Spectral palette: Requiem teal, cyan, and pale spectral mint */
export const TENTACLE_REQUIEM_TINTS: readonly string[] = [REQUIEM_BOOST_COLOR, '#67e8f9', '#86efac'];
export const TENTACLE_REQUIEM_BURST_COLOR = '#5eead4';
export const TENTACLE_REQUIEM_BURST_HOT_COLOR = REQUIEM_BOOST_HOT_COLOR;

/** Whether a Tentacle Slap owned by `ownerTeam` wears Requiem's spectral look right now */
export function tentacleRequiemBoosted(
  fighters: readonly Readonly<Pick<FighterState, 'team' | 'warriorId' | 'skellyRequiem' | 'skellyHandsLockTimer' | 'hp'>>[],
  ownerTeam: Team,
): boolean {
  return fighters.some((f) => f.team === ownerTeam && f.warriorId === 'skelly_belly' && requiemInEffect(f));
}

/** One frame of a Tentacle Slap's Requiem overlay */
export interface TentacleRequiemFrame {
  /** 0..1 smooth fade level (stepRequiemFade / RequiemFadeBook); 0 hides everything */
  level: number;
  /** 0..1 tentacle reach along the lane (scales spiral length and envelope) */
  reach: number;
  /** Tentacle scale multiplier (Solar Wind shrink) */
  sizeMult: number;
  /** 0..1 tip hit/apex burst intensity (peaks on thrust hit, apex slam, and sweep hit) */
  tipBurst: number;
  /** True once thrust or sweep hit an enemy (boosts spectral skeleton & burst presence) */
  hit: boolean;
  /** Render clock (seconds) and a per-entity phase */
  t: number;
  phase: number;
  /** Less Animation: holds spiral and skulls still without flicker */
  lessAnim: boolean;
}

/** One sprite positioned along the tentacle spine (`v` in 0..1 from base to tip) */
export interface TentacleRequiemSprite {
  v: number;
  /** Offset in the spine cross-section (world units: across the lane, up) */
  across: number;
  up: number;
  w: number;
  h: number;
  spin: number;
  opacity: number;
}

export function createTentacleRequiemSprite(): TentacleRequiemSprite {
  return { v: 0, across: 0, up: 0, w: 0, h: 0, spin: 0, opacity: 0 };
}

/** Tip burst ring, core glow, and emerging spectral skeleton frame */
export interface TentacleRequiemTipFx {
  glowScale: number;
  glowOpacity: number;
  ringScale: number;
  ringOpacity: number;
  ringSpin: number;
  /** Emerging spectral skeleton (level 0 hides it) */
  skelLevel: number;
  skelPop: number;
  skelRiseY: number;
  skelScale: number;
}

export function createTentacleRequiemTipFx(): TentacleRequiemTipFx {
  return {
    glowScale: 0,
    glowOpacity: 0,
    ringScale: 0,
    ringOpacity: 0,
    ringSpin: 0,
    skelLevel: 0,
    skelPop: 0,
    skelRiseY: 0,
    skelScale: 0.9,
  };
}

/** One tiny skull orbiting/popping around the tip burst (tip-local world units) */
export interface TentacleRequiemTipSkull {
  x: number;
  y: number;
  z: number;
  size: number;
  opacity: number;
}

export function createTentacleRequiemTipSkull(): TentacleRequiemTipSkull {
  return { x: 0, y: 0, z: 0, size: 0, opacity: 0 };
}

const TAU = Math.PI * 2;

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function frac(v: number): number {
  return v - Math.floor(v);
}

function hash01(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Overall visibility: fades smoothly with Requiem level and vanishes when retracted */
export function tentacleRequiemPresence(f: Readonly<TentacleRequiemFrame>): number {
  if (!(f.level > 0) || !(f.reach > 0.03)) return 0;
  return clamp01(f.level) * clamp01(f.reach / 0.15);
}

/** Soft fade at the base and tip so wrapped wisps/skulls never pop */
function alongEnvelope(v: number): number {
  return clamp01(v / 0.08) * clamp01((1 - v) / 0.08);
}

/**
 * Spiraling wisp `w` around the segmented tentacle: two helical strands wrapping the shaft tightly
 * from base (`v = 0`) to tip (`v = 1`), tapering with the tentacle's own radius.
 */
export function tentacleRequiemWisp(
  w: number,
  f: Readonly<TentacleRequiemFrame>,
  out: TentacleRequiemSprite = createTentacleRequiemSprite(),
): TentacleRequiemSprite {
  const show = tentacleRequiemPresence(f);
  if (show <= 0 || !(w >= 0 && w < TENTACLE_REQUIEM_WISPS)) {
    out.opacity = 0;
    return out;
  }
  const t = f.lessAnim ? 0 : f.t;
  const strand = Math.floor(w / TENTACLE_REQUIEM_STRAND_WISPS);
  const i = w % TENTACLE_REQUIEM_STRAND_WISPS;
  const h = (n: number) => hash01(w + 13, n);
  const v = frac(
    i / TENTACLE_REQUIEM_STRAND_WISPS +
      t * TENTACLE_REQUIEM_WISP_FLOW +
      (0.5 * strand) / TENTACLE_REQUIEM_STRAND_WISPS,
  );
  const angle = TAU * (strand / TENTACLE_REQUIEM_STRANDS) + TAU * TENTACLE_REQUIEM_TURNS * v - t * 2.8 + f.phase;
  // Hugs just outside the tapered tentacle segments (base radius ~0.4 -> tip ~0.15)
  const segRadius = 0.4 * Math.max(0.35, f.sizeMult) * (1 - v * 0.55);
  const r = (segRadius + 0.18) * (f.lessAnim ? 1 : 1 + 0.07 * Math.sin(t * 5.6 + TAU * h(1)));
  out.v = v;
  out.across = Math.cos(angle) * r;
  out.up = Math.sin(angle) * r * 0.85 + 0.06;
  out.w = (0.34 + 0.1 * h(2)) * Math.max(0.6, f.sizeMult);
  out.h = (0.56 + 0.16 * h(3)) * Math.max(0.6, f.sizeMult);
  out.spin = angle + Math.PI / 2;
  const flicker = f.lessAnim ? 1 : 0.82 + 0.18 * Math.sin(t * 8.5 + TAU * h(4));
  out.opacity = show * alongEnvelope(v) * 0.58 * flicker;
  return out;
}

/**
 * Ghostly cartoon skull `k` drifting along and alternating around the tentacle length.
 */
export function tentacleRequiemSkull(
  k: number,
  f: Readonly<TentacleRequiemFrame>,
  out: TentacleRequiemSprite = createTentacleRequiemSprite(),
): TentacleRequiemSprite {
  const show = tentacleRequiemPresence(f);
  if (show <= 0 || !(k >= 0 && k < TENTACLE_REQUIEM_SKULLS)) {
    out.opacity = 0;
    return out;
  }
  const t = f.lessAnim ? 0 : f.t;
  const h = (n: number) => hash01(k + 53, n);
  const v = frac(
    k / TENTACLE_REQUIEM_SKULLS +
      (0.35 * h(1)) / TENTACLE_REQUIEM_SKULLS +
      t * TENTACLE_REQUIEM_SKULL_DRIFT * (1 + 0.3 * h(2)),
  );
  // Alternate left and right sides along the tentacle with gentle orbital drift
  const side = k % 2 === 0 ? -1 : 1;
  const drift = f.lessAnim ? 0 : Math.sin(t * (2.1 + 0.6 * h(3)) + TAU * h(4)) * 0.18;
  const segRadius = 0.4 * Math.max(0.35, f.sizeMult) * (1 - v * 0.5);
  const outDist = segRadius + 0.36 + 0.22 * h(5);
  out.v = v;
  out.across = side * outDist + drift;
  out.up = 0.24 + 0.24 * h(6) + (f.lessAnim ? 0 : 0.08 * Math.sin(t * 3.4 + TAU * h(7)));
  const size = (0.34 + 0.13 * h(8)) * Math.max(0.65, f.sizeMult);
  out.w = size;
  out.h = size;
  out.spin = f.lessAnim ? 0 : Math.sin(t * 2.0 + TAU * h(9)) * 0.32;
  const flicker = f.lessAnim ? 1 : 0.85 + 0.15 * Math.sin(t * 6.5 + TAU * h(10));
  out.opacity = show * alongEnvelope(v) * (0.68 + 0.24 * h(11)) * flicker;
  return out;
}

/**
 * Tip spectral burst & emerging spectral skeleton on hit/apex/sweep.
 */
export function tentacleRequiemTipFx(
  f: Readonly<TentacleRequiemFrame>,
  out: TentacleRequiemTipFx = createTentacleRequiemTipFx(),
): TentacleRequiemTipFx {
  const show = tentacleRequiemPresence(f);
  const burst = clamp01(f.tipBurst);
  if (show <= 0 || burst <= 0.003) {
    out.glowScale = 0;
    out.glowOpacity = 0;
    out.ringScale = 0;
    out.ringOpacity = 0;
    out.ringSpin = 0;
    out.skelLevel = 0;
    out.skelPop = 0;
    out.skelRiseY = 0;
    out.skelScale = 0.9;
    return out;
  }
  const t = f.lessAnim ? 0 : f.t;
  const amp = f.hit ? 1.25 : 0.9;
  const pulse = f.lessAnim ? 1 : 1 + 0.08 * Math.sin(t * 11 + f.phase);
  const scale = Math.max(0.65, f.sizeMult);
  out.glowScale = (0.65 + 0.55 * burst) * amp * pulse * scale;
  out.glowOpacity = show * burst * (f.hit ? 0.65 : 0.45);
  out.ringScale = (0.85 + 0.65 * burst) * amp * scale;
  out.ringOpacity = show * burst * (f.hit ? 0.9 : 0.65);
  out.ringSpin = f.lessAnim ? 0 : -t * 4.5;
  // Emerging spectral skeleton rising out of the cyan impact burst
  const rise = clamp01((burst - 0.12) / 0.88);
  out.skelLevel = show * rise * (f.hit ? 0.95 : 0.72);
  out.skelPop = show * clamp01(burst * 1.15) * (f.hit ? 1 : 0.6);
  out.skelRiseY = 0.28 + 0.55 * rise + (f.lessAnim ? 0 : 0.05 * Math.sin(t * 6 + f.phase));
  out.skelScale = (0.78 + 0.24 * rise) * scale;
  return out;
}

/**
 * Tiny skull `j` popping/orbiting around the tip burst.
 */
export function tentacleRequiemTipSkull(
  j: number,
  f: Readonly<TentacleRequiemFrame>,
  out: TentacleRequiemTipSkull = createTentacleRequiemTipSkull(),
): TentacleRequiemTipSkull {
  const show = tentacleRequiemPresence(f);
  const burst = clamp01(f.tipBurst);
  if (show <= 0 || burst <= 0.003 || !(j >= 0 && j < TENTACLE_REQUIEM_TIP_SKULLS)) {
    out.opacity = 0;
    return out;
  }
  const t = f.lessAnim ? 0 : f.t;
  const h = (n: number) => hash01(j + 89, n);
  const angle = TAU * (j / TENTACLE_REQUIEM_TIP_SKULLS) + t * 2.6 + f.phase;
  const r = (0.65 + 0.55 * burst) * (0.85 + 0.3 * h(1)) * Math.max(0.65, f.sizeMult);
  out.x = Math.cos(angle) * r;
  out.y = 0.25 + 0.65 * burst * (0.7 + 0.5 * h(2)) + (f.lessAnim ? 0 : 0.08 * Math.sin(t * 5 + j));
  out.z = Math.sin(angle) * r * 0.75;
  out.size = (0.24 + 0.08 * h(3)) * Math.max(0.65, f.sizeMult);
  out.opacity = show * burst * (f.hit ? 0.92 : 0.72);
  return out;
}

/**
 * Rising arms-up pose for the spectral skeleton emerging at the tentacle tip.
 */
export function tentacleRequiemTipPose(
  t: number,
  phase: number,
  lessAnim: boolean,
  out: RequiemPusherPose = createRequiemPusherPose(),
): RequiemPusherPose {
  const w = lessAnim ? 0 : Math.sin(t * 9 + phase);
  out.lean = -0.08 + w * 0.04;
  out.armL = -2.45 + w * 0.14;
  out.armR = -2.45 - w * 0.14;
  out.spread = 0.45;
  out.legL = 0.12 + w * 0.12;
  out.legR = 0.12 - w * 0.12;
  out.head = -0.15;
  out.bob = lessAnim ? 0 : Math.sin(t * 5 + phase) * 0.03;
  out.sway = lessAnim ? 0 : Math.sin(t * 7 + phase) * 0.22;
  return out;
}
