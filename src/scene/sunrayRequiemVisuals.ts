import type { FighterState } from '../engine/types';
import { REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC } from '../engine/warriors/constants/skelly_belly_skills';
import { requiemInEffect } from '../engine/warriors/skellyBelly';
import { REQUIEM_BOOST_COLOR } from './requiemBoostVisuals';

/**
 * Skelly Belly's Requiem on his Sun teammate's Sunray (2v2; render only). While a Skelly Belly of Sun's side
 * has Requiem in effect (requiemInEffect: ON, or lingering while his arms come down), the beam sweeps faster
 * (the sim) and wears Requiem's spectral look on top of its own, never in its place: Sun's bright
 * yellow-white core and gold glow are drawn exactly as ever (SunrayLayer). Two strands of translucent
 * teal-green and cyan wisps spiral round it from Sun's hands up to the tip, flowing toward it; small glowing
 * ghost skulls drift along the shaft, orbiting it; at the tip a green-gold spectral flare blooms where the
 * skeletons emerge, a few tiny skulls circling it, swelling as the next Skeleton nears while the tip is his
 * side's Requiem spawner (GameSimulation.updateRequiemSpawner). The whole look fades in and out with Requiem
 * (stepRequiemFade), never switching, and follows the beam's own spine (bent into a gulping Demzo's jaws, or
 * shrinking back into Sun's mouth as it ends). Nothing here reads or writes anything but what it is handed.
 */

/** Two strands of wisps spiral round the beam, half a turn apart, each this many puffs long */
export const SUNRAY_REQUIEM_STRANDS = 2;
export const SUNRAY_REQUIEM_STRAND_WISPS = 11;
export const SUNRAY_REQUIEM_WISPS = SUNRAY_REQUIEM_STRANDS * SUNRAY_REQUIEM_STRAND_WISPS;
/** Small ghost skulls drifting along the shaft, orbiting it */
export const SUNRAY_REQUIEM_SKULLS = 7;
/** Tiny skulls circling the tip flare */
export const SUNRAY_REQUIEM_TIP_SKULLS = 3;
/** The strands' turns round the beam from Sun's hands to the tip */
export const SUNRAY_REQUIEM_TURNS = 3.5;
/** The strands wind this far round the beam's spine (just outside its gold glow) */
export const SUNRAY_REQUIEM_WISP_RADIUS = 0.72;
/** ...and the ghost skulls orbit it this far out */
export const SUNRAY_REQUIEM_SKULL_RADIUS = 0.95;
/** How fast the wisps flow up the beam (beam lengths a second), and the skulls drift */
export const SUNRAY_REQUIEM_FLOW = 0.55;
export const SUNRAY_REQUIEM_DRIFT = 0.2;
/** The wisps' and skulls' tints in turn: Requiem's teal, a cyan and a spectral green */
export const SUNRAY_REQUIEM_TINTS: readonly string[] = [REQUIEM_BOOST_COLOR, '#67e8f9', '#86efac'];
/** The tip flare: a spectral green-gold glow and its pale core */
export const SUNRAY_REQUIEM_FLARE_COLOR = '#bef264';
export const SUNRAY_REQUIEM_FLARE_HOT_COLOR = '#ecfccb';
/** ...swelling up to this much bigger as the next Skeleton nears (the tip his side's spawner) */
export const SUNRAY_REQUIEM_FLARE_SWELL = 0.45;

/** Whether Sun's beam wears Requiem's look: a Skelly Belly of Sun's side has Requiem in effect */
export function sunrayRequiemBoosted(
  fighters: readonly Readonly<Pick<FighterState, 'team' | 'warriorId' | 'skellyRequiem' | 'skellyHandsLockTimer' | 'hp'>>[],
  sun: Readonly<Pick<FighterState, 'team'>>,
): boolean {
  return fighters.some((f) => f.team === sun.team && f.warriorId === 'skelly_belly' && requiemInEffect(f));
}

/**
 * How far the pop beat has run while Sun's beam tip is his side's Requiem spawner (0 just after a pop, near
 * 1 as the next nears), or -1 while it is not (another spawner bound, or none)
 */
export function sunrayRequiemBeat(
  fighters: readonly Readonly<
    Pick<FighterState, 'team' | 'warriorId' | 'skellyRequiemSpawner' | 'skellyRequiemSpawnerId' | 'skellyRequiemPopTimer'>
  >[],
  sun: Readonly<Pick<FighterState, 'team' | 'id'>>,
): number {
  for (const f of fighters) {
    if (f.team !== sun.team || f.warriorId !== 'skelly_belly') continue;
    if (f.skellyRequiemSpawner !== 'sunray' || f.skellyRequiemSpawnerId !== sun.id) continue;
    return clamp01(1 - f.skellyRequiemPopTimer / REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC);
  }
  return -1;
}

/** One frame of a Sun's beam, as SunrayLayer draws it, and how much of Requiem's look shows on it */
export interface SunrayRequiemFrame {
  /** 0..1 how much of the look shows (stepRequiemFade); 0 draws nothing */
  level: number;
  /** The beam's own strength: 0..1 as it ramps in, falling as it shrinks back into Sun's mouth */
  strength: number;
  /** sunrayRequiemBeat: the beat's share while the tip is his side's spawner, else -1 */
  beat: number;
  /** Render clock (seconds) and a per-beam phase */
  t: number;
  phase: number;
  /** Less Animation: nothing flows, orbits or flickers on the render clock (a still spiral) */
  lessAnim: boolean;
}

/** One sprite along the beam this frame: `v` along its spine (0 at Sun's hands, 1 at the tip), off it round it */
export interface SunrayRequiemSprite {
  v: number;
  /** Off the spine, in its own cross-section (across the court, up), world units */
  across: number;
  up: number;
  /** World width and height */
  w: number;
  h: number;
  /** Its turn in the picture plane (radians), as a sprite turns */
  spin: number;
  opacity: number;
}

export function createSunrayRequiemSprite(): SunrayRequiemSprite {
  return { v: 0, across: 0, up: 0, w: 0, h: 0, spin: 0, opacity: 0 };
}

/** The tip flare this frame (in the beam's flare group, at its tip): its glow, its ring and their spin */
export interface SunrayRequiemFlare {
  glowScale: number;
  glowOpacity: number;
  ringScale: number;
  ringOpacity: number;
  ringSpin: number;
}

export function createSunrayRequiemFlare(): SunrayRequiemFlare {
  return { glowScale: 0, glowOpacity: 0, ringScale: 0, ringOpacity: 0, ringSpin: 0 };
}

/** A tiny skull circling the tip, in the flare group's own frame (x across, y up, z along the beam) */
export interface SunrayRequiemTipSkull {
  x: number;
  y: number;
  z: number;
  size: number;
  opacity: number;
}

export function createSunrayRequiemTipSkull(): SunrayRequiemTipSkull {
  return { x: 0, y: 0, z: 0, size: 0, opacity: 0 };
}

const TAU = Math.PI * 2;

function hash01(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function frac(v: number): number {
  return v - Math.floor(v);
}

/** How much of the look shows this frame: Requiem's fade times the beam's own strength */
export function sunrayRequiemPresence(f: Readonly<SunrayRequiemFrame>): number {
  if (!(f.level > 0) || !(f.strength > 0)) return 0;
  return clamp01(f.level) * clamp01(f.strength);
}

/** Fading in just off Sun's hands and out just short of the tip, so nothing pops as it wraps round */
function alongEnvelope(v: number): number {
  return clamp01(v / 0.08) * clamp01((1 - v) / 0.1);
}

/**
 * Wisp `w` this frame: puff `w % SUNRAY_REQUIEM_STRAND_WISPS` of strand `floor(w / ...)`, the strands half a
 * turn apart, winding SUNRAY_REQUIEM_TURNS times round the beam from Sun's hands to the tip and flowing up it
 * at SUNRAY_REQUIEM_FLOW (Less Animation: a still spiral)
 */
export function sunrayRequiemWisp(
  w: number,
  f: Readonly<SunrayRequiemFrame>,
  out: SunrayRequiemSprite = createSunrayRequiemSprite(),
): SunrayRequiemSprite {
  const show = sunrayRequiemPresence(f);
  if (show <= 0 || !(w >= 0 && w < SUNRAY_REQUIEM_WISPS)) {
    out.opacity = 0;
    return out;
  }
  const t = f.lessAnim ? 0 : f.t;
  const strand = Math.floor(w / SUNRAY_REQUIEM_STRAND_WISPS);
  const i = w % SUNRAY_REQUIEM_STRAND_WISPS;
  const h = (n: number) => hash01(w + 7, n);
  const v = frac(i / SUNRAY_REQUIEM_STRAND_WISPS + t * SUNRAY_REQUIEM_FLOW + 0.5 * strand / SUNRAY_REQUIEM_STRAND_WISPS);
  const angle = TAU * (strand / SUNRAY_REQUIEM_STRANDS) + TAU * SUNRAY_REQUIEM_TURNS * v - t * 2.4 + f.phase;
  // (a touch tighter at Sun's hands, flaring out a little toward the tip)
  const r = SUNRAY_REQUIEM_WISP_RADIUS * (0.78 + 0.3 * v) * (f.lessAnim ? 1 : 1 + 0.06 * Math.sin(t * 5.1 + TAU * h(1)));
  out.v = v;
  out.across = Math.cos(angle) * r;
  out.up = Math.sin(angle) * r;
  out.w = 0.36 + 0.1 * h(2);
  out.h = 0.58 + 0.16 * h(3);
  out.spin = angle + Math.PI / 2;
  const flicker = f.lessAnim ? 1 : 0.8 + 0.2 * Math.sin(t * 8.3 + TAU * h(4));
  out.opacity = show * alongEnvelope(v) * 0.5 * flicker;
  return out;
}

/** Ghost skull `k` this frame: drifting along the shaft from Sun's hands to the tip, orbiting it, bobbing */
export function sunrayRequiemSkull(
  k: number,
  f: Readonly<SunrayRequiemFrame>,
  out: SunrayRequiemSprite = createSunrayRequiemSprite(),
): SunrayRequiemSprite {
  const show = sunrayRequiemPresence(f);
  if (show <= 0 || !(k >= 0 && k < SUNRAY_REQUIEM_SKULLS)) {
    out.opacity = 0;
    return out;
  }
  const t = f.lessAnim ? 0 : f.t;
  const h = (n: number) => hash01(k + 41, n);
  const v = frac(k / SUNRAY_REQUIEM_SKULLS + 0.4 * h(1) / SUNRAY_REQUIEM_SKULLS + t * SUNRAY_REQUIEM_DRIFT * (1 + 0.35 * h(2)));
  const angle = TAU * h(3) + t * (1.6 + 0.8 * h(4)) + f.phase;
  const r = SUNRAY_REQUIEM_SKULL_RADIUS * (0.85 + 0.3 * h(5));
  out.v = v;
  out.across = Math.cos(angle) * r;
  out.up = Math.sin(angle) * r * 0.8 + 0.12 + (f.lessAnim ? 0 : 0.06 * Math.sin(t * 3.3 + TAU * h(6)));
  const size = 0.32 + 0.14 * h(7);
  out.w = size;
  out.h = size;
  out.spin = f.lessAnim ? 0 : Math.sin(t * 1.9 + TAU * h(8)) * 0.4;
  const flicker = f.lessAnim ? 1 : 0.84 + 0.16 * Math.sin(t * 6.7 + TAU * h(9));
  out.opacity = show * alongEnvelope(v) * (0.62 + 0.3 * h(10)) * flicker;
  return out;
}

/**
 * The green-gold spectral flare at the tip this frame: a glow round Sun's own flare and a teal ring
 * turning round it, breathing; while the tip is his side's spawner it swells as the beat runs on (up to
 * SUNRAY_REQUIEM_FLARE_SWELL bigger as the next Skeleton nears), snapping back as one emerges
 */
export function sunrayRequiemFlare(
  f: Readonly<SunrayRequiemFrame>,
  out: SunrayRequiemFlare = createSunrayRequiemFlare(),
): SunrayRequiemFlare {
  const show = sunrayRequiemPresence(f);
  const t = f.lessAnim ? 0 : f.t;
  const swell = f.beat >= 0 ? 1 + SUNRAY_REQUIEM_FLARE_SWELL * clamp01(f.beat) ** 2 : 1;
  const breathe = f.lessAnim ? 1 : 1 + 0.08 * Math.sin(t * 9 + f.phase);
  out.glowScale = 1.25 * swell * breathe;
  out.glowOpacity = show * 0.55;
  out.ringScale = 1.35 * swell;
  out.ringOpacity = show * (f.beat >= 0 ? 0.85 : 0.6);
  out.ringSpin = f.lessAnim ? 0 : -t * 4.2;
  return out;
}

/** Tiny skull `j` circling the tip this frame (flare group frame: x across, y up, z along the beam) */
export function sunrayRequiemTipSkull(
  j: number,
  f: Readonly<SunrayRequiemFrame>,
  out: SunrayRequiemTipSkull = createSunrayRequiemTipSkull(),
): SunrayRequiemTipSkull {
  const show = sunrayRequiemPresence(f);
  if (show <= 0 || !(j >= 0 && j < SUNRAY_REQUIEM_TIP_SKULLS)) {
    out.opacity = 0;
    return out;
  }
  const t = f.lessAnim ? 0 : f.t;
  const angle = TAU * (j / SUNRAY_REQUIEM_TIP_SKULLS) + t * 2.2 + f.phase;
  const r = 1.05 + (f.beat >= 0 ? 0.25 * clamp01(f.beat) : 0);
  out.x = Math.cos(angle) * r;
  out.y = 0.35 + (f.lessAnim ? 0 : 0.1 * Math.sin(t * 4 + j));
  out.z = Math.sin(angle) * r * 0.6;
  out.size = 0.26;
  out.opacity = show * 0.85;
  return out;
}
