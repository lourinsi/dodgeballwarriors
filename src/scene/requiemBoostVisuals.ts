import type { FighterState, Projectile, SkeletonBallBounce } from '../engine/types';
import { requiemInEffect } from '../engine/warriors/skellyBelly';

/**
 * Skelly Belly's Requiem speed glow (render only). Everything his Requiem is speeding up gets the same
 * look: his skeletons, his Skeleton Ball and every boosted shot of his side (his teammate's too, in a
 * 2v2), so a glance tells what is sped up. Its color is the spectral teal of a boosted skeleton's eye
 * fire. A boosted shot wears a soft halo, teal speed streaks and motes trailing behind it, and
 * translucent spectral skeletons clinging to it and shoving it along (one on a ball, a little crew on a
 * Hellfire column). A brief, small pop flashes when the boost reaches something already moving, and the
 * whole look fades in and out quickly rather than switching. Nothing here reads or writes anything but
 * what it is handed.
 */
export const REQUIEM_BOOST_COLOR = '#5eead4';
/** Its pale core: the trail's alternate beads, the streaks' hot lines and the pop's flash */
export const REQUIEM_BOOST_HOT_COLOR = '#ccfbf1';
/** The pop ring and flash when the boost reaches something already moving: a blink, never a burst */
export const REQUIEM_BOOST_POP_SEC = 0.15;
/** The spectral look materializing on a shot the boost just reached (or one thrown while it plays) */
export const REQUIEM_FADE_IN_SEC = 0.1;
/** ...and dissolving off a shot the boost left (Requiem over, parried or Flicked away, Skelly down) */
export const REQUIEM_FADE_OUT_SEC = 0.15;

/** The pop's strength `since` seconds after the boost reached it: 1 at once, fading to 0 over REQUIEM_BOOST_POP_SEC */
export function requiemBoostPop(since: number): number {
  if (!(since >= 0) || since >= REQUIEM_BOOST_POP_SEC) return 0;
  return 1 - since / REQUIEM_BOOST_POP_SEC;
}

/** What the glow shows on one thing Requiem may be speeding up */
export interface RequiemGlow {
  /** It glows: sped up by Requiem right now */
  boosted: boolean;
  /** Seconds since the boost reached it already moving (Infinity: boosted from its first step, or not at all) */
  since: number;
}

export function createRequiemGlow(): RequiemGlow {
  return { boosted: false, since: Infinity };
}

/**
 * A shot's glow from the sim's own record of its boost (Projectile.requiemMult / requiemBoostedAt). It
 * glows only while it is boosted and flying: never as a planted sword or one stuck in a Bone Wall, and
 * never while a stealth eyeball is hidden (the glow must not give its stealth away). It pops only when
 * the boost reached it already in flight.
 */
export function requiemShotGlow(
  proj: Readonly<
    Pick<Projectile, 'requiemMult' | 'requiemBoostedAt' | 'age' | 'isStuckSword' | 'stuckWallId' | 'isInvisible'>
  >,
  out: RequiemGlow = createRequiemGlow(),
): RequiemGlow {
  out.boosted =
    (proj.requiemMult ?? 1) > 1 && proj.isStuckSword !== true && proj.stuckWallId === undefined && proj.isInvisible !== true;
  out.since = out.boosted && proj.requiemBoostedAt !== undefined ? Math.max(0, proj.age - proj.requiemBoostedAt) : Infinity;
  return out;
}

/**
 * A skeleton's glow from its summoner: boosted while he is up with Requiem in effect (ON, or lingering
 * after it ends while his arms come down: requiemInEffect, the sim's own rule for
 * REQUIEM_SKELETON_SPEED_MULT), popping as Requiem comes on (skellyRequiemTime counts from it; never
 * again as it lingers). Once it is over the look fades out (stepRequiemFade), never switching off.
 */
export function requiemSkeletonGlow(
  owner: Readonly<Pick<FighterState, 'skellyRequiem' | 'skellyRequiemTime' | 'skellyHandsLockTimer' | 'hp'>>,
  out: RequiemGlow = createRequiemGlow(),
): RequiemGlow {
  out.boosted = requiemInEffect(owner);
  out.since = out.boosted && owner.skellyRequiem ? Math.max(0, owner.skellyRequiemTime) : Infinity;
  return out;
}

// ---- Fading in and out ----

/**
 * One frame of the spectral look's fade: toward 1 over REQUIEM_FADE_IN_SEC while boosted, toward 0 over
 * REQUIEM_FADE_OUT_SEC once not. (A shot that hits something is simply gone, its look with it: nothing
 * of it lingers where it hit.)
 */
export function stepRequiemFade(level: number, boosted: boolean, dt: number): number {
  const step = Math.max(0, dt);
  if (boosted) return Math.min(1, level + step / REQUIEM_FADE_IN_SEC);
  return Math.max(0, level - step / REQUIEM_FADE_OUT_SEC);
}

/**
 * The fade of every shot on the court by projectile id (a shot's pool slot shifts as others land, its
 * id never does). Once per frame: begin(), level() for each shot drawn, end() forgets the shots no
 * longer drawn.
 */
export class RequiemFadeBook {
  private readonly levels = new Map<number, number>();
  private readonly seen = new Set<number>();

  begin(): void {
    this.seen.clear();
  }

  /** The shot's fade this frame, stepped by `dt` toward its boost (a shot first met starts unlit) */
  level(id: number, boosted: boolean, dt: number): number {
    const next = stepRequiemFade(this.levels.get(id) ?? 0, boosted, dt);
    this.levels.set(id, next);
    this.seen.add(id);
    return next;
  }

  end(): void {
    for (const id of this.levels.keys()) {
      if (!this.seen.has(id)) this.levels.delete(id);
    }
  }

  /** Shots it is tracking (for tests) */
  get size(): number {
    return this.levels.size;
  }
}

// ---- The spectral skeletons shoving a boosted shot along ----

/**
 * The spectral skeleton's frame (model units, facing +Z, its origin at the hip): the shoulder height
 * over the hip and the reach from shoulder to the middle of the hand. SpectralSkeleton is built on them
 * and the layout below grips the shot with them.
 */
export const SPECTRAL_SHOULDER_Y = 0.38;
export const SPECTRAL_ARM_REACH = 0.25;

/**
 * How many spectral skeletons shove a boosted shot: exactly one on anything ball-sized (a Skeleton Ball,
 * a mud throw, an ember, a hairball), two on a heavy or wide one (a raging Boar's boulder, the U-shaped
 * Ink splash), three on a Hellfire column (long along the court).
 */
export function requiemPusherCount(proj: Readonly<Pick<Projectile, 'radius' | 'halfWidth'>>): 1 | 2 | 3 {
  if (proj.radius >= 1) return 3;
  if ((proj.halfWidth ?? proj.radius) >= 0.65) return 2;
  return 1;
}

/** 'push': behind the shot, leaning in with both hands on its back. 'surge': alongside a column, arms flung up and ahead */
export type RequiemPusherRole = 'push' | 'surge';

/** Where one spectral skeleton clings to its shot, in the shot's frame (+side to its right, back behind it) */
export interface RequiemPusherSpot {
  role: RequiemPusherRole;
  /** World units to the shot's right (negative: its left) */
  side: number;
  /** World units behind the shot's center */
  back: number;
  /** Hip height over the shot's center (balls), or over the ground (a column's crew) */
  up: number;
  /** Model scale (the model is about 1.1 units from foot to skull top) */
  scale: number;
  /** Per-skeleton animation phase, so a crew never moves in lockstep */
  phase: number;
}

export function createRequiemPusherSpot(): RequiemPusherSpot {
  return { role: 'push', side: 0, back: 0, up: 0, scale: 1, phase: 0 };
}

/** The 'push' pose's lean and arm angle (see requiemPusherPose): the grip below follows from them */
const PUSH_LEAN = 0.75;
const PUSH_ARM_WORLD = -Math.PI / 2 + 0.3;
/** Hand position over and ahead of the hip in the push pose (model units) */
const PUSH_GRIP_UP = SPECTRAL_SHOULDER_Y * Math.cos(PUSH_LEAN) - SPECTRAL_ARM_REACH * Math.cos(PUSH_ARM_WORLD);
const PUSH_GRIP_FWD = SPECTRAL_SHOULDER_Y * Math.sin(PUSH_LEAN) - SPECTRAL_ARM_REACH * Math.sin(PUSH_ARM_WORLD);

/** A column's crew: their size, and their hip height over the ground */
const COLUMN_CREW_SCALE = 1.1;
const COLUMN_CREW_HIP = 0.9;

/**
 * Lays out the `count` skeletons (requiemPusherCount) on a shot `across` wide (half-width) and `along`
 * deep (half-depth along its flight), filling out[0..count-1]. A pusher's hands rest on the upper back
 * of the shot; a column's two surgers ride its flanks, just behind its middle.
 */
export function requiemPusherLayout(
  count: 1 | 2 | 3,
  across: number,
  along: number,
  seed: number,
  out: RequiemPusherSpot[],
): void {
  while (out.length < count) out.push(createRequiemPusherSpot());
  if (count === 3) {
    const s = COLUMN_CREW_SCALE;
    const behind = out[0];
    behind.role = 'push';
    behind.side = 0;
    behind.back = along * 0.92 + PUSH_GRIP_FWD * s;
    behind.up = COLUMN_CREW_HIP;
    behind.scale = s;
    behind.phase = seed;
    for (const k of [1, 2] as const) {
      const flank = out[k];
      flank.role = 'surge';
      flank.side = (k === 1 ? -1 : 1) * (across + 0.16 * s);
      flank.back = along * 0.18;
      flank.up = COLUMN_CREW_HIP + 0.12;
      flank.scale = s;
      flank.phase = seed + k * 2.1;
    }
    return;
  }
  // Hands on the shot's upper back: just behind its rear surface, a little over its center
  const s = count === 1 ? clamp(along * 2, 0.55, 1) : clamp(along * 1.3, 0.65, 0.95);
  for (let k = 0; k < count; k++) {
    const p = out[k];
    p.role = 'push';
    p.side = count === 1 ? 0 : (k === 0 ? -1 : 1) * across * 0.5;
    p.back = along * 0.82 + PUSH_GRIP_FWD * s;
    p.up = along * 0.3 - PUSH_GRIP_UP * s;
    p.scale = s;
    p.phase = seed + k * 2.1;
  }
}

/** One frame of a spectral skeleton's pose (radians, model frame: +x tips toward +Z, its front) */
export interface RequiemPusherPose {
  /** The whole body tipped forward from the hip */
  lean: number;
  /** Arms swung from hanging (0) toward the front (negative) and up over the head (about -PI) */
  armL: number;
  armR: number;
  /** Arms spread out to the sides */
  spread: number;
  /** Legs swung back (positive) from hanging, kicking */
  legL: number;
  legR: number;
  /** Head tipped back up to look ahead past the lean */
  head: number;
  /** Bob up and down (model units) */
  bob: number;
  /** The wispy tail's sway */
  sway: number;
}

export function createRequiemPusherPose(): RequiemPusherPose {
  return { lean: 0, armL: 0, armR: 0, spread: 0, legL: 0, legR: 0, head: 0, bob: 0, sway: 0 };
}

/**
 * A spectral skeleton's pose at render time `t`: a pusher heaves in short shoves, legs kicking behind;
 * a surger flies with its arms flung up and ahead. Less Animation holds it still.
 */
export function requiemPusherPose(
  role: RequiemPusherRole,
  t: number,
  phase: number,
  lessAnim: boolean,
  out: RequiemPusherPose = createRequiemPusherPose(),
): RequiemPusherPose {
  const a = lessAnim ? 0 : t * 13 + phase;
  const heave = lessAnim ? 0 : Math.sin(a);
  const kick = lessAnim ? 0 : Math.sin(a * 1.15 + 0.7);
  if (role === 'push') {
    out.lean = PUSH_LEAN + heave * 0.05;
    const arm = PUSH_ARM_WORLD - PUSH_LEAN;
    out.armL = arm - heave * 0.08;
    out.armR = arm + heave * 0.08;
    out.spread = 0.18;
    out.head = -0.55;
  } else {
    out.lean = 0.45 + heave * 0.04;
    out.armL = -2.75 - 0.45 + heave * 0.12;
    out.armR = -2.75 - 0.45 - heave * 0.12;
    out.spread = 0.38;
    out.head = -0.3;
  }
  out.legL = 0.35 + kick * 0.45;
  out.legR = 0.35 - kick * 0.45;
  out.bob = lessAnim ? 0 : Math.sin(a * 0.5) * 0.03;
  out.sway = lessAnim ? 0 : Math.sin(a * 0.6 + 1.3) * 0.25;
  return out;
}

// ---- The pop ring, kept small ----

/** The halo's reach, as a multiple of the half-size it wraps (requiemBoostDraw sizes the halo by it) */
export const REQUIEM_HALO_REACH = 1.55;
/** How far the pop ring travels out past the halo's edge on anything ball-sized (world units) */
export const REQUIEM_POP_RING_GROW = 0.5;
/** The pop ring's peak opacity on anything ball-sized */
export const REQUIEM_POP_RING_OPACITY = 0.75;
/** Past this half-size the shot is big (a column, a splash): its pop calms down in proportion */
const CALM_FROM = 0.75;

/**
 * How much to tone a big shot's glow down so it never swamps the court: 1 on anything ball-sized,
 * CALM_FROM / size past it (about 0.5 on a Hellfire column)
 */
export function requiemGlowCalm(rx: number, rz: number): number {
  const size = Math.max(rx, rz);
  return size > CALM_FROM ? CALM_FROM / size : 1;
}

/** The halo's reach on a shot rx across and rz deep: REQUIEM_HALO_REACH on a ball, hugging a big shot closer */
export function requiemHaloReach(rx: number, rz: number): number {
  return REQUIEM_HALO_REACH * (0.7 + 0.3 * requiemGlowCalm(rx, rz));
}

export interface RequiemPopRing {
  /** Ring radius across (x) and along the court (z), world units */
  rx: number;
  rz: number;
  opacity: number;
}

export function createRequiemPopRing(): RequiemPopRing {
  return { rx: 0, rz: 0, opacity: 0 };
}

/**
 * The pop ring `pop` (1 → 0) into its blink on a shot rx across and rz deep: from the halo's edge, out
 * by at most REQUIEM_POP_RING_GROW (less on a big shot), faint on a big shot, so the floor markings and
 * an enemy's telegraphs under a boosted Hellfire column stay readable.
 */
export function requiemPopRing(
  pop: number,
  rx: number,
  rz: number,
  out: RequiemPopRing = createRequiemPopRing(),
): RequiemPopRing {
  const calm = requiemGlowCalm(rx, rz);
  const reach = requiemHaloReach(rx, rz);
  const grow = (1 - pop) * REQUIEM_POP_RING_GROW * calm;
  out.rx = rx * reach + grow;
  out.rz = rz * reach + grow;
  out.opacity = pop > 0 ? REQUIEM_POP_RING_OPACITY * pop * calm * calm : 0;
  return out;
}

// ---- Breaking free: a boosted shot's end ----

/**
 * A boosted shot ending on a hit or a guard hops its Skeleton back like a knocked-back Skeleton Ball
 * (GameSimulation.endRequiemShot, a SkeletonBallBounce with `requiem`): drawn as the shot's spectral
 * skeleton leaping off it, over this high an arc at its apex (world units)...
 */
export const REQUIEM_HOP_HEIGHT = 0.75;
/** ...about a Skeleton's size, which it becomes where it lands... */
export const REQUIEM_HOP_SCALE = 1.05;
/** ...flashing as it breaks free over this first share of its hop, and fading over the last one into the Skeleton popping up there */
export const REQUIEM_HOP_FLASH_SHARE = 0.3;
export const REQUIEM_HOP_FADE_SHARE = 0.2;
/** The spectral model's soles below its origin, per unit of scale: the hop starts and ends standing on the turf */
const SPECTRAL_SOLE_DROP = 0.31;

/** Where a breaking-free spectral skeleton is drawn this frame */
export interface RequiemHopFrame {
  x: number;
  y: number;
  z: number;
  /** Facing the way it leaps (around world +y, 0 = toward +z) */
  heading: number;
  scale: number;
  /** Its fade, 0 = not drawn */
  level: number;
  /** Its break-free flash, 1 → 0 */
  pop: number;
}

export function createRequiemHopFrame(): RequiemHopFrame {
  return { x: 0, y: 0, z: 0, heading: 0, scale: REQUIEM_HOP_SCALE, level: 0, pop: 0 };
}

/**
 * The spectral skeleton on its hop, from where its shot ended (fromX, fromZ) to where its Skeleton
 * lands (x, z), on the sim's own flight clock (airTimer counting down airSec): a 0 flight (nowhere to
 * go: it lands on the spot) draws nothing. One that fizzled (requiemHopFizzle) fades out as it flies on.
 */
export function requiemHopFrame(
  hop: Readonly<Pick<SkeletonBallBounce, 'fromX' | 'fromZ' | 'x' | 'z' | 'airSec' | 'airTimer' | 'fizzledAt'>>,
  out: RequiemHopFrame = createRequiemHopFrame(),
): RequiemHopFrame {
  const flies = hop.airSec > 1e-6;
  const p = flies ? clamp(1 - hop.airTimer / hop.airSec, 0, 1) : 1;
  const dx = hop.x - hop.fromX;
  const dz = hop.z - hop.fromZ;
  const fizzle = requiemHopFizzle(hop);
  out.x = hop.fromX + dx * p;
  out.z = hop.fromZ + dz * p;
  out.scale = REQUIEM_HOP_SCALE;
  out.y = SPECTRAL_SOLE_DROP * REQUIEM_HOP_SCALE + REQUIEM_HOP_HEIGHT * 4 * p * (1 - p);
  out.heading = Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : 0;
  out.level = flies ? Math.min(1, (1 - p) / REQUIEM_HOP_FADE_SHARE) * fizzle : 0;
  out.pop = flies ? Math.max(0, 1 - p / REQUIEM_HOP_FLASH_SHARE) * fizzle : 0;
  return out;
}

/**
 * A Requiem hop that fizzled (its Skelly Belly's Requiem over, its linger run out, or him down while it
 * flew: SkeletonBallBounce.fizzledAt) flies on as a ghost fading out over REQUIEM_FADE_OUT_SEC, or over
 * the flight it had left if that is shorter, so it is gone before it would have landed (it lands as
 * nothing). 1 while it still lands.
 */
export function requiemHopFizzle(hop: Readonly<Pick<SkeletonBallBounce, 'airTimer' | 'fizzledAt'>>): number {
  if (hop.fizzledAt === undefined) return 1;
  const span = Math.min(hop.fizzledAt, REQUIEM_FADE_OUT_SEC);
  if (!(span > 1e-6)) return 0;
  return clamp(1 - (hop.fizzledAt - hop.airTimer) / span, 0, 1);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
