import type { MapDefinition, MapTheme } from '../../engine/maps';
import { createArenaLayout, createRandom, type ArenaLayout } from './arenaLayout';
import type { MapCourtBounds } from './courtBounds';
import { GeometryBatch, GroundBatch, toColor, type LightSource, type Paint } from './geometryBatch';

/** Which end something belongs to: -1 the far one (-z), 1 the near one, 0 neither */
export type ArenaEnd = -1 | 0 | 1;

/** A fire: where its flame starts, how tall it burns, and in what colors */
export interface FlameSpot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly size: number;
  /** Hidden together with this end's tall building (see ArenaKit.end) */
  readonly end: ArenaEnd;
}

/** A spectator: feet at (x, y, z), turned by `yaw` */
export interface Seat {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Liquid fire: a flat pool or a falling sheet, with the way it flows */
export interface LavaSheet {
  /** Corners (counter-clockwise from the front) with their place in the flow: u across it, v along it */
  readonly corners: readonly { readonly at: readonly [number, number, number]; readonly uv: readonly [number, number] }[];
}

/**
 * Everything an arena is built into. Parts go into a batch by what they are made of; each batch
 * becomes one mesh (see MapArena).
 */
export interface ArenaKit {
  readonly map: MapDefinition;
  readonly theme: MapTheme;
  readonly layout: ArenaLayout;
  readonly random: () => number;
  /** Matte: stone, earth, plants, wood */
  readonly stone: GeometryBatch;
  /** Matte and right at the court: casts shadows too */
  readonly frame: GeometryBatch;
  /** Gold, bronze, iron */
  readonly metal: GeometryBatch;
  /** Gives off its own light: coals, embers, hot cracks */
  readonly glow: GeometryBatch;
  /** The rope or chain over the center line: never in front of a skill's ground marks and labels */
  readonly divider: GeometryBatch;
  /** Hangs and sways */
  readonly cloth: GeometryBatch;
  /** Far away and out of the fog, behind everything: clouds, stars, a cavern's walls (drawn in order) */
  readonly sky: GeometryBatch;
  /** Light lying on the ground (added on top of it) */
  readonly light: GroundBatch;
  /**
   * The tall building behind the far end, drawn a second time turned round for the near end: both
   * teams look at one from their side. The one a camera stands over is hidden.
   */
  readonly end: GeometryBatch;
  readonly flames: FlameSpot[];
  readonly lava: LavaSheet[];
  readonly seats: Seat[];
  /** Fires that light the stones and people near them (baked in, see buildArena) */
  readonly lights: LightSource[];
  /** Soft shadows painted on the floor under what stands on it: [x, z, radius] */
  readonly shadows: (readonly [number, number, number])[];
}

/** FNV-1a: a seed out of a map's id */
function seedOf(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export function createArenaKit(map: MapDefinition, bounds: MapCourtBounds): ArenaKit {
  return {
    map,
    theme: map.theme,
    layout: createArenaLayout(bounds),
    random: createRandom(seedOf(map.id)),
    stone: new GeometryBatch(),
    frame: new GeometryBatch(),
    metal: new GeometryBatch(),
    glow: new GeometryBatch(),
    divider: new GeometryBatch(),
    cloth: new GeometryBatch(),
    sky: new GeometryBatch(),
    light: new GroundBatch(),
    end: new GeometryBatch(),
    flames: [],
    lava: [],
    seats: [],
    lights: [],
    shadows: [],
  };
}

/** Lights up everything within `reach` of a spot */
export function shine(kit: ArenaKit, x: number, y: number, z: number, reach: number, strength: number, paint: Paint): void {
  kit.lights.push({ x, y, z, reach, strength, color: toColor(paint) });
}

/** A soft pool of light on the ground */
export function lightPool(kit: ArenaKit, x: number, z: number, radius: number, paint: Paint, strength: number): void {
  kit.light.ring(x, z, 0, radius * 0.35, 0.02, paint, strength, strength * 0.62, 20);
  kit.light.ring(x, z, radius * 0.35, radius, 0.02, paint, strength * 0.62, 0, 20);
}

/** Both sides of the court (-1 left, 1 right), both ends (-1 far, 1 near), and its four corners */
export const SIDES = [-1, 1] as const;
export const CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;
