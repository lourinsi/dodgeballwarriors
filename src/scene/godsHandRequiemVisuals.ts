import type { SkillEntityData } from '../engine/skillEntity';
import { godsHandPace } from '../engine/skills/godsHandTiming';
import { GODS_HAND_LINGER_SEC } from '../engine/warriors/constants/gods_knight_skills';

/**
 * Skelly Belly's Requiem on his God's Knight teammate's God's Hand (2v2; render only). While a Skelly Belly
 * of the caster's side has Requiem ON, the fist's fall comes down faster (godsHandTiming.ts), and the hand
 * wears Requiem's spectral teal on top of its own gold, never in its place: the chunky golden fist with its
 * white cross, the gold beam and the gold rune are drawn exactly as ever (GodsHandLayer). Translucent teal
 * ghost skulls swirl in and around the beam, drifting up through it; a few ride the fist down, streaming up
 * off it the faster it falls; misty teal wisps trail the fist; a mist ring stands round the rune with tiny
 * glowing skulls circling on it. As the fist lands, a ring of spectral energy rolls out across the court
 * from the rune carrying those tiny skulls, the wisps unfurl over the turf and the ghost skulls burst
 * outward and fly up. An edge punch has no beam: its skulls swirl round the fist and stream back off it the
 * way it came. Every piece follows the hand's own clock, the shares GodsHandLayer draws it with (so it stays
 * on the sim's impact tick), and the whole look fades in and out with Requiem like every boosted thing
 * (stepRequiemFade). Nothing here reads or writes anything but what it is handed.
 */

/** The slam's light beam: an open column this tall standing on its rune (GodsHandLayer draws it gold) */
export const GODS_HAND_BEAM_HEIGHT = 8;
/** Ghost skulls swirling in and around the beam; the first GODS_HAND_REQUIEM_RIDERS of them ride the fist */
export const GODS_HAND_REQUIEM_SKULLS = 16;
export const GODS_HAND_REQUIEM_RIDERS = 4;
/** Misty spectral wisps trailing the fist, unfurling over the turf round the rune as it lands */
export const GODS_HAND_REQUIEM_WISPS = 6;
/** Tiny glowing skulls circling the rune on its mist ring, carried out on the impact ring as it lands */
export const GODS_HAND_REQUIEM_RIM_SKULLS = 8;
/** The impact ring rolling out across the court from the rune: how long it takes (within the linger) */
export const GODS_HAND_REQUIEM_RING_SEC = 0.45;
/** ...and how far it rolls, times the rune's own reach */
export const GODS_HAND_REQUIEM_RING_REACH = 2.4;
/** The mist ring's radius, times the rune's reach (just outside its gold ring) */
export const GODS_HAND_REQUIEM_MIST_REACH = 1.1;
/** The ghost skulls in the beam: from this share of its radius (inside it) out to this share (just outside it) */
export const GODS_HAND_REQUIEM_SWIRL_IN = 0.3;
export const GODS_HAND_REQUIEM_SWIRL_OUT = 1.25;

/**
 * Whether a God's Hand wears Requiem's look, from the sim's own record of its fall (godsHandTiming.ts):
 * still in its tell, only while its fall's pace as the sim last read it is past 1 (a Skelly Belly of its
 * side has Requiem ON right now: a hand nothing ever hurried has no pace at all); once it has landed, only
 * if it landed under Requiem (its payout, `data.requiemPaid`). Anything else dissolves the look.
 */
export function godsHandRequiemBoosted(entity: Readonly<{ state: string; data: Readonly<SkillEntityData> }>): boolean {
  if (entity.state === 'startup') return godsHandPace(entity.data) > 1;
  return entity.data.requiemPaid === true;
}

/** One frame of a God's Hand as GodsHandLayer draws it, and how much of Requiem's look shows on it */
export interface GodsHandRequiemFrame {
  /** 0..1 how much of the look shows (stepRequiemFade); 0 draws nothing */
  level: number;
  /** The slam (its beam and round rune), or an edge punch */
  slam: boolean;
  /** The hand's own shares: its arms rising (0..1), its fall (0..1), seconds since it landed, its linger fade (1..0) */
  raise: number;
  launch: number;
  after: number;
  fade: number;
  /** The fist's center, from the hand's ground spot (x across the court, y up) */
  fistX: number;
  fistY: number;
  /** The slam rune's radius, or the punch's half-width */
  reach: number;
  /** An edge punch's side (-1 | 1: it comes in from there, its trail streaming back that way); 0 for the slam */
  edge: number;
  /** Render clock (seconds) and a per-hand phase */
  t: number;
  phase: number;
  /** Less Animation: nothing drifts, swirls or flickers on the render clock (the fist still carries its riders) */
  lessAnim: boolean;
}

/** One ghost skull or wisp this frame, from the hand's ground spot (world units); opacity 0 hides it */
export interface GodsHandRequiemSprite {
  x: number;
  y: number;
  z: number;
  /** World width and height (a skull is as tall as it is wide; a wisp streams long) */
  w: number;
  h: number;
  /** Its turn in the picture plane (radians), as a sprite turns */
  spin: number;
  opacity: number;
}

export function createGodsHandRequiemSprite(): GodsHandRequiemSprite {
  return { x: 0, y: 0, z: 0, w: 0, h: 0, spin: 0, opacity: 0 };
}

/** The rings on the court, and the teal mist inside the beam */
export interface GodsHandRequiemRings {
  /** The mist ring standing round the rune (GODS_HAND_REQUIEM_MIST_REACH), fading with the linger */
  mistRadius: number;
  mistOpacity: number;
  /** The impact ring rolling out once it lands (0 before) */
  shockRadius: number;
  shockOpacity: number;
  /** The teal mist column inside the slam's beam (0 for a punch) */
  column: number;
}

export function createGodsHandRequiemRings(): GodsHandRequiemRings {
  return { mistRadius: 0, mistOpacity: 0, shockRadius: 0, shockOpacity: 0, column: 0 };
}

const TAU = Math.PI * 2;

function hash01(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOut(p: number): number {
  return 1 - (1 - p) ** 3;
}

/** How far through its linger it is: 0 until it lands, 1 as it goes */
function lingerShare(f: Readonly<GodsHandRequiemFrame>): number {
  return clamp01(f.after / GODS_HAND_LINGER_SEC);
}

/** The impact ring's progress: 0 as it lands, 1 once it has rolled out (GODS_HAND_REQUIEM_RING_SEC) */
function ringShare(f: Readonly<GodsHandRequiemFrame>): number {
  return clamp01(f.after / GODS_HAND_REQUIEM_RING_SEC);
}

/**
 * How much of the look shows on the hand's own clock: faint as its arms start rising, full through its
 * fall, fading with its linger once it has landed
 */
export function godsHandRequiemPresence(f: Readonly<GodsHandRequiemFrame>): number {
  if (!(f.level > 0)) return 0;
  const tell = 0.35 + 0.65 * clamp01(f.raise);
  return f.level * (f.after > 0 ? tell * clamp01(f.fade) : tell);
}

/**
 * Ghost skull `k` this frame. Riders (k < GODS_HAND_REQUIEM_RIDERS) swirl tight round the fist, streaming
 * up off it the faster it falls (its fall share squared, as its eased drop speeds up), and are flung up and
 * away as it lands. The rest swirl in and around the beam, from GODS_HAND_REQUIEM_SWIRL_IN of its radius out
 * to GODS_HAND_REQUIEM_SWIRL_OUT, drifting up through it and wrapping round from the top (fading in off the
 * turf and out near the top, so none ever pops), gathering in as the arms rise, swirling and climbing
 * faster as the fist slams down and bursting outward once it lands. An edge punch's swirl round its fist.
 */
export function godsHandRequiemSkull(
  k: number,
  f: Readonly<GodsHandRequiemFrame>,
  out: GodsHandRequiemSprite = createGodsHandRequiemSprite(),
): GodsHandRequiemSprite {
  const show = godsHandRequiemPresence(f);
  if (show <= 0 || !(k >= 0 && k < GODS_HAND_REQUIEM_SKULLS)) {
    out.opacity = 0;
    return out;
  }
  const t = f.lessAnim ? 0 : f.t;
  const h = (n: number) => hash01(k + 1, n);
  const burst = 1 + 2.4 * easeOut(lingerShare(f));
  const flicker = f.lessAnim ? 1 : 0.82 + 0.18 * Math.sin(t * 7.3 + TAU * h(9));
  const size = 0.46 + 0.2 * h(10);
  out.w = size;
  out.h = size;
  out.spin = f.lessAnim ? 0 : Math.sin(t * 1.7 + TAU * h(11)) * 0.35;

  if (k < GODS_HAND_REQUIEM_RIDERS) {
    const angle = TAU * (k / GODS_HAND_REQUIEM_RIDERS) + f.phase + t * (3.2 + 2.6 * f.launch);
    const lag = (0.45 + 0.42 * k) * (1 + 1.8 * f.launch * f.launch) + f.after * (4 + 2 * h(4));
    const r = (0.95 + 0.3 * h(3)) * burst;
    if (f.slam) {
      out.x = f.fistX + Math.cos(angle) * r;
      out.y = f.fistY + lag;
      out.z = Math.sin(angle) * r;
    } else {
      // Streaming back off the punch the way it came, round its forearm
      out.x = f.fistX + f.edge * lag;
      out.y = f.fistY + Math.cos(angle) * r * 0.8;
      out.z = Math.sin(angle) * r * 0.8;
    }
    out.opacity = show * 0.92 * flicker;
    return out;
  }

  const i = k - GODS_HAND_REQUIEM_RIDERS;
  const count = GODS_HAND_REQUIEM_SKULLS - GODS_HAND_REQUIEM_RIDERS;
  const spin = (1 + 0.8 * h(2)) * (1 + 2.2 * f.launch * f.launch);
  const angle = TAU * ((i + 0.6 * h(1)) / count) + f.phase + t * spin;
  if (!f.slam) {
    const r = (1.05 + 0.45 * h(3)) * burst;
    out.x = f.fistX + (h(5) - 0.5) * 1.4 + f.edge * f.after * 2;
    out.y = f.fistY + 0.2 + Math.cos(angle) * r * 0.75;
    out.z = Math.sin(angle) * r;
    out.opacity = show * (0.5 + 0.3 * h(8)) * flicker;
    return out;
  }
  const gather = 1 + 0.8 * (1 - easeOut(clamp01(f.raise)));
  const share = GODS_HAND_REQUIEM_SWIRL_IN + (GODS_HAND_REQUIEM_SWIRL_OUT - GODS_HAND_REQUIEM_SWIRL_IN) * h(3);
  const r = f.reach * share * gather * burst;
  const rise = (0.7 + 0.9 * h(4)) * (1 + 1.4 * f.launch) * (1 + 2 * lingerShare(f));
  const H = GODS_HAND_BEAM_HEIGHT;
  const climb = (((H * h(5) + t * rise) % H) + H) % H;
  const env = clamp01(climb / 0.7) * clamp01((H - 0.6 - climb) / 1.4);
  out.x = Math.cos(angle) * r;
  out.y = climb + (f.lessAnim ? 0 : Math.sin(t * (2 + h(6)) + TAU * h(7)) * 0.08);
  out.z = Math.sin(angle) * r;
  out.opacity = show * env * (0.62 + 0.3 * h(8)) * flicker;
  return out;
}

/**
 * Wisp `w` this frame (none with Less Animation): misty teal streaks trailing the fist, streaming up off it
 * longer the faster it falls (back along a punch); once it lands they unfurl outward over the turf round the
 * rune as soft puffs, rising a little as they go.
 */
export function godsHandRequiemWisp(
  w: number,
  f: Readonly<GodsHandRequiemFrame>,
  out: GodsHandRequiemSprite = createGodsHandRequiemSprite(),
): GodsHandRequiemSprite {
  const show = godsHandRequiemPresence(f);
  if (show <= 0 || f.lessAnim || !(w >= 0 && w < GODS_HAND_REQUIEM_WISPS)) {
    out.opacity = 0;
    return out;
  }
  const t = f.t;
  const h = (n: number) => hash01(w + 31, n);
  const flicker = 0.75 + 0.25 * Math.sin(t * 9 + TAU * h(1));
  const angle = TAU * (w / GODS_HAND_REQUIEM_WISPS) + f.phase + t * (1.6 + 0.6 * h(2));
  if (f.after > 0) {
    const spread = easeOut(lingerShare(f));
    const r = f.reach * (0.95 + 1.3 * spread);
    out.x = Math.cos(angle) * r;
    out.y = 0.28 + 0.4 * spread;
    out.z = Math.sin(angle) * r;
    const puff = (0.75 + 0.35 * h(3)) * (1 - 0.35 * spread);
    out.w = puff;
    out.h = puff;
    out.spin = t * 0.6 + TAU * h(4);
    out.opacity = show * 0.5 * flicker;
    return out;
  }
  const len = (0.7 + 0.5 * h(4)) * (1 + 2.4 * f.launch * f.launch);
  const r = 0.5 + 0.25 * h(3);
  if (f.slam) {
    out.x = f.fistX + Math.cos(angle) * r;
    out.y = f.fistY + 0.3 + len / 2;
    out.z = Math.sin(angle) * r;
    out.spin = 0;
  } else {
    out.x = f.fistX + f.edge * (0.35 + len / 2);
    out.y = f.fistY + Math.cos(angle) * r * 0.6;
    out.z = Math.sin(angle) * r * 0.6;
    out.spin = Math.PI / 2;
  }
  out.w = 0.38 + 0.18 * h(5);
  out.h = len;
  out.opacity = show * 0.5 * flicker;
  return out;
}

/**
 * The rings this frame: the mist ring standing round the rune (breathing a little), fading with the
 * linger; the impact ring rolling out from the rune to GODS_HAND_REQUIEM_RING_REACH times its reach over
 * GODS_HAND_REQUIEM_RING_SEC once it lands, fading as it goes (Less Animation: shown out there at once,
 * fading); and the teal mist inside the slam's beam, brightening as the fist falls
 */
export function godsHandRequiemRings(
  f: Readonly<GodsHandRequiemFrame>,
  out: GodsHandRequiemRings = createGodsHandRequiemRings(),
): GodsHandRequiemRings {
  const show = godsHandRequiemPresence(f);
  const t = f.lessAnim ? 0 : f.t;
  out.mistRadius = f.reach * (GODS_HAND_REQUIEM_MIST_REACH + (f.lessAnim ? 0 : 0.04 * Math.sin(t * 3.1 + f.phase)));
  out.mistOpacity = show * 0.5;
  out.column = f.slam ? show * (0.1 + 0.12 * clamp01(f.launch)) * (f.lessAnim ? 1 : 0.85 + 0.15 * Math.sin(t * 5 + f.phase)) : 0;
  if (f.after > 0 && f.level > 0) {
    const p = ringShare(f);
    out.shockRadius = f.reach * (1 + (GODS_HAND_REQUIEM_RING_REACH - 1) * (f.lessAnim ? 1 : easeOut(p)));
    out.shockOpacity = f.level * (1 - p) * 0.9;
  } else {
    out.shockRadius = f.reach;
    out.shockOpacity = 0;
  }
  return out;
}

/**
 * Tiny skull `j` on the rings this frame: circling the rune on the mist ring while the fist comes down,
 * then carried out on the impact ring as it lands, lifting and growing a little as it goes (from where it
 * was circling: one angle all the way)
 */
export function godsHandRequiemRimSkull(
  j: number,
  f: Readonly<GodsHandRequiemFrame>,
  rings: Readonly<GodsHandRequiemRings>,
  out: GodsHandRequiemSprite = createGodsHandRequiemSprite(),
): GodsHandRequiemSprite {
  if (!(j >= 0 && j < GODS_HAND_REQUIEM_RIM_SKULLS) || !(f.level > 0)) {
    out.opacity = 0;
    return out;
  }
  const t = f.lessAnim ? 0 : f.t;
  const h = (n: number) => hash01(j + 61, n);
  const angle = TAU * (j / GODS_HAND_REQUIEM_RIM_SKULLS) + f.phase + t * 0.8;
  const size = 0.15 + 0.05 * h(1);
  out.spin = 0;
  if (f.after > 0) {
    const p = ringShare(f);
    out.x = Math.cos(angle) * rings.shockRadius;
    out.y = 0.18 + 0.7 * p;
    out.z = Math.sin(angle) * rings.shockRadius;
    out.w = size * (1 + 0.4 * p);
    out.h = out.w;
    out.opacity = rings.shockOpacity;
    return out;
  }
  out.x = Math.cos(angle) * rings.mistRadius;
  out.y = 0.16 + (f.lessAnim ? 0 : 0.05 * Math.sin(t * 4 + TAU * h(2)));
  out.z = Math.sin(angle) * rings.mistRadius;
  out.w = size;
  out.h = size;
  out.opacity = rings.mistOpacity * 0.9;
  return out;
}
