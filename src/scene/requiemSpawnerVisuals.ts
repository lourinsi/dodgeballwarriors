import type { FighterState, RequiemSpawnerKind } from '../engine/types';
import { REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC } from '../engine/warriors/constants/skelly_belly_skills';
import { requiemInEffect, requiemPopSpot } from '../engine/warriors/skellyBelly';
import { stepRequiemFade } from './requiemBoostVisuals';

/**
 * Skelly Belly's Requiem spawner on the court (render only). His side's one spawner (the Universal 1-Spawner
 * Rule, GameSimulation.updateRequiemSpawner: a Bone Wall, a planted Sacred Sword, a Tangled Yarn Patch, a
 * Winion or a firing Sunray's tip) wears a small teal skull-in-a-circle marker floating over it with a soft
 * ring on the turf, and the spot the next Skeleton will emerge at (requiemPopSpot: his left, then his right)
 * shows a spawn ghost: a faint spectral skull rising out of a little glowing circle as the beat runs on,
 * brightest just before the Skeleton emerges. On a swap the marker glides to the new spawner instead of
 * jumping. Once none is bound, or Requiem is over (its linger run out) or he is down, both fade out
 * (stepRequiemFade, never popping off) where they last stood. Nothing here reads or writes anything but what
 * it is handed.
 */

/** The marker's glide to a new spawner on a swap (its time constant), or after a moving one (a beam's tip) */
export const REQUIEM_SPAWNER_GLIDE_SEC = 0.12;
/** The marker floats this high over its spawner, the skull in its circle this wide */
export const REQUIEM_SPAWNER_MARK_Y = 1.15;
export const REQUIEM_SPAWNER_MARK_SIZE = 0.5;
/** The marker's ring on the turf, and the spawn ghost's circle at its fullest */
export const REQUIEM_SPAWNER_RING_RADIUS = 0.62;
export const REQUIEM_SPAWNER_GHOST_RADIUS = 0.42;
/** The spawn ghost's skull: from the turf up to this high, as wide as this at its fullest */
export const REQUIEM_SPAWNER_GHOST_RISE = 0.75;
export const REQUIEM_SPAWNER_GHOST_SIZE = 0.46;

/** What the marker and the spawn ghost show for one Skelly Belly, carried frame to frame */
export interface RequiemSpawnerView {
  /** 0..1 how much shows (stepRequiemFade): in while a spawner is bound and Requiem is in effect */
  level: number;
  /** A spawner was seen since it last faded out: the marker stands somewhere */
  seen: boolean;
  /** The marker's spot (gliding to the bound spawner's) */
  x: number;
  z: number;
  /** Where the next Skeleton emerges (the spawn ghost) */
  ghostX: number;
  ghostZ: number;
  /** 0..1 share of the pop beat run (0 just after a pop) */
  beat: number;
  /** The spawner it last showed */
  kind: RequiemSpawnerKind | null;
  id: number;
}

export function createRequiemSpawnerView(): RequiemSpawnerView {
  return { level: 0, seen: false, x: 0, z: 0, ghostX: 0, ghostZ: 0, beat: 0, kind: null, id: 0 };
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

/**
 * One frame of `skelly`'s marker (the court's side walls, `courtHalfWidth`): live while his side's spawner is
 * his to beat (bound) and Requiem is in effect. Live, it stands on the spawner (gliding there on a swap or as
 * it moves; straight there if it was faded out), the ghost on the next pop's spot, the beat from his pop
 * clock. Not live, it fades out where it stood.
 */
export function stepRequiemSpawnerView(
  view: RequiemSpawnerView,
  skelly: Readonly<
    Pick<
      FighterState,
      | 'skellyRequiem'
      | 'skellyHandsLockTimer'
      | 'hp'
      | 'facingZ'
      | 'skellyRequiemSpawner'
      | 'skellyRequiemSpawnerId'
      | 'skellyRequiemSpawnerX'
      | 'skellyRequiemSpawnerZ'
      | 'skellyRequiemSpawnerHalfWidth'
      | 'skellyRequiemPopTimer'
      | 'skellyRequiemPopSide'
    >
  >,
  courtHalfWidth: number,
  dt: number,
): RequiemSpawnerView {
  const live = skelly.skellyRequiemSpawner !== null && requiemInEffect(skelly);
  const wasShown = view.seen && view.level > 0;
  view.level = stepRequiemFade(view.level, live, dt);
  if (!live) {
    if (view.level <= 0) view.seen = false;
    return view;
  }
  const tx = skelly.skellyRequiemSpawnerX;
  const tz = skelly.skellyRequiemSpawnerZ;
  if (!wasShown) {
    view.x = tx;
    view.z = tz;
  } else {
    const k = clamp01(Math.max(0, dt) / REQUIEM_SPAWNER_GLIDE_SEC);
    view.x += (tx - view.x) * k;
    view.z += (tz - view.z) * k;
  }
  view.seen = true;
  view.kind = skelly.skellyRequiemSpawner;
  view.id = skelly.skellyRequiemSpawnerId;
  const spot = requiemPopSpot(tx, tz, skelly.skellyRequiemSpawnerHalfWidth, skelly.skellyRequiemPopSide, skelly.facingZ, courtHalfWidth);
  view.ghostX = spot.x;
  view.ghostZ = spot.z;
  view.beat = clamp01(1 - skelly.skellyRequiemPopTimer / REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC);
  return view;
}

/** The marker this frame: its skull-in-a-circle floating over the spawner and its ring on the turf */
export interface RequiemSpawnerMark {
  /** The floating skull and its circle */
  y: number;
  opacity: number;
  spin: number;
  /** Its ring on the turf */
  ringRadius: number;
  ringOpacity: number;
}

export function createRequiemSpawnerMark(): RequiemSpawnerMark {
  return { y: 0, opacity: 0, spin: 0, ringRadius: 0, ringOpacity: 0 };
}

/** The marker's look this frame (`t` the render clock; Less Animation holds it still) */
export function requiemSpawnerMark(
  view: Readonly<RequiemSpawnerView>,
  t: number,
  lessAnim: boolean,
  out: RequiemSpawnerMark = createRequiemSpawnerMark(),
): RequiemSpawnerMark {
  const show = view.seen ? clamp01(view.level) : 0;
  const time = lessAnim ? 0 : t;
  out.y = REQUIEM_SPAWNER_MARK_Y + (lessAnim ? 0 : 0.07 * Math.sin(time * 3.2));
  out.opacity = show * 0.85;
  out.spin = lessAnim ? 0 : time * 0.9;
  out.ringRadius = REQUIEM_SPAWNER_RING_RADIUS * (lessAnim ? 1 : 1 + 0.05 * Math.sin(time * 4.1));
  out.ringOpacity = show * 0.4;
  return out;
}

/** The spawn ghost this frame: its skull rising off the turf and its glowing circle */
export interface RequiemSpawnerGhost {
  y: number;
  size: number;
  opacity: number;
  ringRadius: number;
  ringOpacity: number;
}

export function createRequiemSpawnerGhost(): RequiemSpawnerGhost {
  return { y: 0, size: 0, opacity: 0, ringRadius: 0, ringOpacity: 0 };
}

/**
 * The spawn ghost's look this frame: from nothing just after a pop, rising and brightening as the beat runs
 * on (its square, so it gathers late), fullest as the next Skeleton emerges; faded with the marker
 */
export function requiemSpawnerGhost(
  view: Readonly<RequiemSpawnerView>,
  t: number,
  lessAnim: boolean,
  out: RequiemSpawnerGhost = createRequiemSpawnerGhost(),
): RequiemSpawnerGhost {
  const show = view.seen ? clamp01(view.level) : 0;
  const gather = clamp01(view.beat) ** 2;
  const flicker = lessAnim ? 1 : 0.85 + 0.15 * Math.sin(t * 11);
  out.y = 0.12 + REQUIEM_SPAWNER_GHOST_RISE * gather;
  out.size = REQUIEM_SPAWNER_GHOST_SIZE * (0.55 + 0.45 * gather);
  out.opacity = show * 0.7 * gather * flicker;
  out.ringRadius = REQUIEM_SPAWNER_GHOST_RADIUS * (0.4 + 0.6 * gather);
  out.ringOpacity = show * (0.15 + 0.45 * gather);
  return out;
}
