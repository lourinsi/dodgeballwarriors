import type { MapCourtBounds } from './courtBounds';

/** A spot on the arena's oval, with the direction pointing away from the court */
export interface RingPoint {
  readonly x: number;
  readonly z: number;
  readonly nx: number;
  readonly nz: number;
}

/** Turns a part so that its front (local +Z) faces the court from a spot on the oval */
export function facingCourt(p: RingPoint): number {
  return Math.atan2(-p.nx, -p.nz);
}

/** 2 would be an ellipse: a squarer oval keeps the court's corners inside it and the walls close to the lines */
const OVAL_POWER = 3;
const OVAL_SAMPLES = 1200;

/**
 * The arena's outline: an oval round the court that walls, stands and crowd follow. `u` runs once round
 * it from 0 to 1 in equal steps of length: 0 is the middle of the far end (-z), 0.25 the right side (+x),
 * 0.5 the near end, 0.75 the left side. `offset` moves a spot straight outwards.
 */
export class ArenaOval {
  public readonly halfWidth: number;
  public readonly halfLength: number;
  /** Length of the outline */
  public readonly length: number;
  private readonly points: RingPoint[] = [];
  private readonly distance: number[] = [0];

  constructor(halfWidth: number, halfLength: number) {
    this.halfWidth = halfWidth;
    this.halfLength = halfLength;
    const power = 2 / OVAL_POWER;
    const curve = (v: number) => Math.sign(v) * Math.abs(v) ** power;
    for (let i = 0; i <= OVAL_SAMPLES; i++) {
      const angle = (i / OVAL_SAMPLES) * Math.PI * 2;
      const x = halfWidth * curve(Math.sin(angle));
      const z = -halfLength * curve(Math.cos(angle));
      const gx = (Math.sign(x) * Math.abs(x / halfWidth) ** (OVAL_POWER - 1)) / halfWidth;
      const gz = (Math.sign(z) * Math.abs(z / halfLength) ** (OVAL_POWER - 1)) / halfLength;
      const g = Math.hypot(gx, gz) || 1;
      this.points.push({ x, z, nx: gx / g, nz: gz / g });
      if (i > 0) {
        const last = this.points[i - 1];
        this.distance.push(this.distance[i - 1] + Math.hypot(x - last.x, z - last.z));
      }
    }
    this.length = this.distance[OVAL_SAMPLES];
  }

  public at(u: number, offset: number = 0): RingPoint {
    const target = (u - Math.floor(u)) * this.length;
    let lo = 0;
    let hi = OVAL_SAMPLES;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.distance[mid] <= target) lo = mid;
      else hi = mid;
    }
    const a = this.points[lo];
    const b = this.points[hi];
    const t = (target - this.distance[lo]) / (this.distance[hi] - this.distance[lo] || 1);
    const nx = a.nx + (b.nx - a.nx) * t;
    const nz = a.nz + (b.nz - a.nz) * t;
    const n = Math.hypot(nx, nz) || 1;
    return {
      x: a.x + (b.x - a.x) * t + (nx / n) * offset,
      z: a.z + (b.z - a.z) * t + (nz / n) * offset,
      nx: nx / n,
      nz: nz / n,
    };
  }

  /** Visits evenly spaced spots all the way round, `offset` outside the outline */
  public walk(offset: number, spacing: number, visit: (point: RingPoint, u: number) => void): void {
    const around: number[] = [0];
    const steps = 480;
    let last = this.at(0, offset);
    for (let i = 1; i <= steps; i++) {
      const p = this.at(i / steps, offset);
      around.push(around[i - 1] + Math.hypot(p.x - last.x, p.z - last.z));
      last = p;
    }
    const total = around[steps];
    const count = Math.max(1, Math.round(total / spacing));
    let i = 0;
    for (let k = 0; k < count; k++) {
      const target = ((k + 0.5) / count) * total;
      while (around[i + 1] < target) i++;
      const u = (i + (target - around[i]) / (around[i + 1] - around[i])) / steps;
      visit(this.at(u, offset), u);
    }
  }

  /** |x| of the outline at depth z (0 past its ends) */
  public halfWidthAt(z: number): number {
    const t = Math.abs(z) / this.halfLength;
    return t >= 1 ? 0 : this.halfWidth * (1 - t ** OVAL_POWER) ** (1 / OVAL_POWER);
  }
}

/** Seat rows, counted up from the arena wall */
export const SEAT_ROWS = 5;
export const SEAT_DEPTH = 1;
export const SEAT_RISE = 0.55;
/** The first row starts behind the arena wall's parapet */
export const FIRST_ROW = 0.5;

/** Free floor between the side walls and the arena wall: columns, braziers and lava stand here */
const SIDE_FLOOR = 2.6;
/** Free floor behind the end walls */
const END_FLOOR = 3.9;
/** Warrior Select's camera (2v2: z = 11.1) has to stand on the arena floor, in front of the near wall */
const MIN_END = 11.9;
/** The menu camera circles at this radius, 8.2 up: anything as tall as that stays outside it */
const ORBIT_CLEARANCE = 13.4;

/** Width of a corner pillar's plinth on a standard court */
export const PLINTH = 1.16;

/** Half width of the oval (this long) that passes just outside a spot */
function ovalWidthRound(x: number, z: number, halfLength: number): number {
  const gap = 0.02;
  return (x + gap) / (1 - ((z + gap) / halfLength) ** OVAL_POWER) ** (1 / OVAL_POWER);
}

/** Where everything around a court stands. All of it follows from the court's bounds */
export interface ArenaLayout {
  readonly bounds: MapCourtBounds;
  /** The arena wall's foot, facing the court */
  readonly oval: ArenaOval;
  readonly wallHeight: number;
  /** Behind the last seat row, and how high it is */
  readonly standsDepth: number;
  readonly standsHeight: number;
  /** The gallery on top of the stands: outside the menu camera's circle */
  readonly galleryOffset: number;
  /** x of the low walls along the court's sides, z of the ones behind its ends (centers) */
  readonly sideWallX: number;
  readonly endWallZ: number;
  /** Middle of the corner pillars, their plinths just clear of the court, and their size next to a standard court's */
  readonly corner: { readonly x: number; readonly z: number; readonly scale: number };
}

export function createArenaLayout(bounds: MapCourtBounds): ArenaLayout {
  const scale = 0.6 + bounds.scale * 0.4;
  const out = (PLINTH / 2) * scale + 0.01;
  const corner = { x: bounds.halfWidth + out, z: bounds.halfLength + out, scale };
  const ovalLength = Math.max(MIN_END, bounds.halfLength + END_FLOOR);
  // On a wide court SIDE_FLOOR alone would have the oval cut through the corner pillars
  const ovalWidth = Math.max(bounds.halfWidth + SIDE_FLOOR, ovalWidthRound(corner.x + out, corner.z + out, ovalLength));
  const oval = new ArenaOval(ovalWidth, ovalLength);
  const wallHeight = 2.8;
  const standsDepth = FIRST_ROW + SEAT_ROWS * SEAT_DEPTH;
  return {
    bounds,
    oval,
    wallHeight,
    standsDepth,
    standsHeight: wallHeight + SEAT_ROWS * SEAT_RISE,
    galleryOffset: Math.max(standsDepth + 0.5, ORBIT_CLEARANCE - oval.halfWidth),
    sideWallX: bounds.halfWidth + 0.44,
    // (the team cloth laid over it is the deepest part: 0.95)
    endWallZ: bounds.halfLength + 0.48,
    corner,
  };
}

/** Seeded random numbers (mulberry32): an arena looks the same every time it is built */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
