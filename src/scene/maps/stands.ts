import { SIDES, type ArenaKit } from './arenaKit';
import { facingCourt, FIRST_ROW, SEAT_DEPTH, SEAT_RISE, SEAT_ROWS } from './arenaLayout';
import { shade, vary, type GeometryBatch, type Paint, type Vec3 } from './geometryBatch';
import { balustrade } from './parts';

/** Straight pieces the oval is built from */
const SEGMENTS = 96;

/** A spot on the oval as a corner */
function corner(kit: ArenaKit, u: number, offset: number, y: number): Vec3 {
  const p = kit.layout.oval.at(u, offset);
  return [p.x, y, p.z];
}

export interface MasonryOptions {
  readonly offset?: number;
  readonly from: number;
  readonly to: number;
  readonly courses: number;
  readonly paint: Paint;
  /** Color of the lowest course */
  readonly foot: Paint;
  readonly vary?: number;
}

/** A wall of stone courses all the way round, facing the court */
function ringMasonry(kit: ArenaKit, batch: GeometryBatch, o: MasonryOptions): void {
  const { offset = 0, from, to, courses } = o;
  for (let c = 0; c < courses; c++) {
    const y0 = from + ((to - from) * c) / courses;
    const y1 = from + ((to - from) * (c + 1)) / courses;
    // Every other course starts half a stone later
    const shift = c % 2 ? 0.5 : 0;
    for (let i = 0; i < SEGMENTS; i++) {
      const a = (i + shift) / SEGMENTS;
      const b = (i + 1 + shift) / SEGMENTS;
      const paint = vary(c === 0 ? o.foot : o.paint, kit.random, o.vary ?? 0.07);
      batch.wall(corner(kit, a, offset, y0), corner(kit, b, offset, y0), corner(kit, b, offset, y1), corner(kit, a, offset, y1), shade(paint, 0.86), paint);
    }
  }
}

/** A flat band round the arena between two offsets, facing up */
export function ringFloor(kit: ArenaKit, batch: GeometryBatch, inner: number, outer: number, y: number, paint: Paint, varied: number = 0.05): void {
  for (let i = 0; i < SEGMENTS; i++) {
    const a = i / SEGMENTS;
    const b = (i + 1) / SEGMENTS;
    const tone = vary(paint, kit.random, varied);
    const back = shade(tone, 0.8);
    batch.face([corner(kit, a, inner, y), corner(kit, b, inner, y), corner(kit, b, outer, y), corner(kit, a, outer, y)], [tone, tone, back, back]);
  }
}

/** A band round the arena facing the court */
export function ringFace(kit: ArenaKit, batch: GeometryBatch, offset: number, from: number, to: number, foot: Paint, top: Paint = foot, varied: number = 0.05): void {
  for (let i = 0; i < SEGMENTS; i++) {
    const a = i / SEGMENTS;
    const b = (i + 1) / SEGMENTS;
    const v = 1 + (kit.random() * 2 - 1) * varied;
    batch.wall(corner(kit, a, offset, from), corner(kit, b, offset, from), corner(kit, b, offset, to), corner(kit, a, offset, to), shade(foot, v), shade(top, v));
  }
}

export interface StandsOptions {
  readonly stone: Paint;
  readonly light: Paint;
  readonly dark: Paint;
  readonly seat: Paint;
  /** Runs along the top of the arena wall */
  readonly rail?: Paint;
  readonly stairs: Paint;
  /** Where the stairs climb (places on the oval, see ArenaOval) */
  readonly aisles: readonly number[];
  readonly vary?: number;
}

/** Places on the oval for stairs `width` wide up the middle of both ends */
export function endStairs(kit: ArenaKit, width: number): number[] {
  const step = 0.98 / kit.layout.oval.length;
  return [0, 0.5].flatMap((u) => Array.from({ length: width }, (_, i) => u + (i - (width - 1) / 2) * step));
}

/** A carpet up the middle of those stairs, and out over the parapet */
export function stairCarpet(kit: ArenaKit, halfWidth: number, paint: Paint, trim: Paint): void {
  const { oval, wallHeight } = kit.layout;
  const strip = (x: number, w: number, color: Paint, lift: number) => {
    for (const sideZ of SIDES) {
      kit.stone.box(x, wallHeight + 0.34, sideZ * (oval.halfLength + 0.19), w, lift, FIRST_ROW + 0.16, color, { top: color });
      for (let row = 0; row < SEAT_ROWS; row++) {
        const y = wallHeight + row * SEAT_RISE;
        const z = sideZ * (oval.halfLength + FIRST_ROW + row * SEAT_DEPTH);
        // Two steps a row, as buildStands cuts them
        kit.stone.box(x, y, z + sideZ * SEAT_DEPTH * 0.25, w, 0.03 + lift, SEAT_DEPTH * 0.5, color, { top: color });
        kit.stone.box(x, y, z + sideZ * SEAT_DEPTH * 0.74, w, SEAT_RISE / 2 + lift, SEAT_DEPTH * 0.52, color, { top: shade(color, 1.06) });
      }
    }
  };
  strip(0, halfWidth * 2, paint, 0.03);
  for (const side of SIDES) strip(side * (halfWidth - 0.08), 0.16, trim, 0.045);
}

/** Low walls on both sides of those stairs, stepping up with the seats */
export function stairWalls(kit: ArenaKit, halfWidth: number, paint: Paint, light: Paint): void {
  const { oval, wallHeight } = kit.layout;
  for (const sideX of SIDES) {
    for (const sideZ of SIDES) {
      for (let row = 0; row < SEAT_ROWS; row++) {
        const z = sideZ * (oval.halfLength + FIRST_ROW + (row + 0.5) * SEAT_DEPTH);
        kit.stone.box(sideX * halfWidth, wallHeight + row * SEAT_RISE, z, 0.36, 0.52, SEAT_DEPTH, vary(paint, kit.random, 0.05));
        kit.stone.box(sideX * halfWidth, wallHeight + row * SEAT_RISE + 0.52, z, 0.46, 0.1, SEAT_DEPTH + 0.04, light);
      }
    }
  }
}

/** The arena wall and the seat rows behind it, up to the walkway below the gallery */
export function buildStands(kit: ArenaKit, o: StandsOptions): void {
  const { layout, stone } = kit;
  const { wallHeight, standsDepth, standsHeight, galleryOffset } = layout;
  const varied = o.vary ?? 0.07;
  ringMasonry(kit, stone, { from: 0, to: wallHeight, courses: 5, paint: o.stone, foot: shade(o.dark, 1.15), vary: varied });
  // Parapet: juts out over the wall
  const lip = 0.12;
  ringFloor(kit, stone, -lip, FIRST_ROW, wallHeight + 0.34, o.rail ?? o.light, varied * 0.6);
  ringFace(kit, stone, -lip, wallHeight, wallHeight + 0.34, shade(o.light, 0.92), o.rail ?? o.light, varied * 0.6);
  for (let i = 0; i < SEGMENTS; i++) {
    const a = i / SEGMENTS;
    const b = (i + 1) / SEGMENTS;
    stone.face([corner(kit, a, 0, wallHeight), corner(kit, b, 0, wallHeight), corner(kit, b, -lip, wallHeight), corner(kit, a, -lip, wallHeight)], shade(o.dark, 0.8));
  }
  for (let row = 0; row < SEAT_ROWS; row++) {
    const y = wallHeight + row * SEAT_RISE;
    const from = FIRST_ROW + row * SEAT_DEPTH;
    ringFloor(kit, stone, from, from + SEAT_DEPTH, y, o.seat, varied);
    ringFace(kit, stone, from + SEAT_DEPTH, y, y + SEAT_RISE, shade(o.dark, 1.1), shade(o.stone, 0.96), varied);
  }
  ringFloor(kit, stone, standsDepth, galleryOffset + 0.6, standsHeight, shade(o.seat, 0.94), varied);
  for (const u of o.aisles) {
    for (let row = 0; row < SEAT_ROWS; row++) {
      const y = wallHeight + row * SEAT_RISE;
      const p = layout.oval.at(u, FIRST_ROW + (row + 0.5) * SEAT_DEPTH);
      stone.at(p.x, y, p.z, facingCourt(p), () => {
        stone.box(0, 0, 0, 1, 0.03, SEAT_DEPTH, o.stairs);
        stone.box(0, 0, -SEAT_DEPTH / 4, 1, SEAT_RISE / 2, SEAT_DEPTH / 2, vary(o.stairs, kit.random, 0.05), { top: shade(o.stairs, 1.1) });
      });
    }
  }
}

/** Turned stone posts under a hand rail along the top of the arena wall, a square pillar every few meters */
export function ringBalustrade(kit: ArenaKit, o: { readonly paint: Paint; readonly light: Paint; readonly rail?: Paint; readonly height?: number; readonly skip?: (x: number, z: number) => boolean }): void {
  const { oval, wallHeight } = kit.layout;
  const height = o.height ?? 0.56;
  const y = wallHeight + 0.34;
  const pieces = Math.round(oval.length / 2.15);
  for (let i = 0; i < pieces; i++) {
    const a = oval.at(i / pieces, 0.08);
    const b = oval.at((i + 1) / pieces, 0.08);
    const x = (a.x + b.x) / 2;
    const z = (a.z + b.z) / 2;
    if (o.skip?.(x, z)) continue;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    kit.stone.at(x, y, z, Math.atan2(-(b.z - a.z), b.x - a.x), () => balustrade(kit.stone, length, height, o.paint, o.light, o.rail));
    kit.stone.at(a.x, y, a.z, facingCourt(a), () => {
      kit.stone.box(0, 0, 0, 0.42, height * 1.08, 0.42, o.paint);
      kit.stone.box(0, height * 1.08, 0, 0.52, 0.09, 0.52, o.light, { bevel: 0.02, bottom: true });
    });
  }
}

export interface CrowdOptions {
  readonly aisles: readonly number[];
  readonly density: number;
  readonly spacing?: number;
  /** Seats someone else took (a building, a balcony): true leaves the place empty */
  readonly taken?: (x: number, z: number, row: number) => boolean;
}

/** Puts spectators on the seat rows, leaving the stairs free */
export function seatCrowd(kit: ArenaKit, o: CrowdOptions): void {
  const { oval, wallHeight } = kit.layout;
  for (let row = 0; row < SEAT_ROWS; row++) {
    const offset = FIRST_ROW + (row + 0.52) * SEAT_DEPTH;
    const steps = o.aisles.map((u) => oval.at(u, offset));
    oval.walk(offset, o.spacing ?? 0.72, (p) => {
      const lucky = kit.random() < o.density;
      const dx = (kit.random() - 0.5) * 0.16;
      const dz = (kit.random() - 0.5) * 0.16;
      const turn = (kit.random() - 0.5) * 0.5;
      if (!lucky || o.taken?.(p.x, p.z, row)) return;
      if (steps.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 0.78)) return;
      kit.seats.push({ x: p.x + dx, y: wallHeight + row * SEAT_RISE, z: p.z + dz, yaw: facingCourt(p) + turn });
    });
  }
}

export interface GalleryOptions {
  readonly stone: Paint;
  readonly light: Paint;
  readonly dark: Paint;
  /** Behind the arches: a color, or nothing (open to the sky) */
  readonly inside?: Paint;
  readonly trim?: Paint;
  /** Arches all the way round */
  readonly bays: number;
  readonly height: number;
  /** How much of a bay still stands (1 = all of it, 0 = nothing): by its place on the oval */
  readonly standing?: (u: number, index: number) => number;
}

/** The arcade on top of the stands: arch beside arch, each on its own straight piece of the oval */
export function buildGallery(kit: ArenaKit, o: GalleryOptions): void {
  const { layout, stone, random } = kit;
  const base = layout.standsHeight;
  const deep = 0.7;
  for (let i = 0; i < o.bays; i++) {
    const a = layout.oval.at(i / o.bays, layout.galleryOffset);
    const b = layout.oval.at((i + 1) / o.bays, layout.galleryOffset);
    const w = Math.hypot(b.x - a.x, b.z - a.z);
    const standing = o.standing?.((i + 0.5) / o.bays, i) ?? 1;
    if (standing <= 0) continue;
    stone.at((a.x + b.x) / 2, base, (a.z + b.z) / 2, Math.atan2(-(b.z - a.z), b.x - a.x), () => {
      const paint = vary(o.stone, random, 0.05);
      const sill = o.height * 0.16;
      const pier = w * 0.15;
      const r = w / 2 - pier;
      const top = o.height * 0.86;
      const spring = top - r - 0.16;
      stone.wall([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, sill, 0], [-w / 2, sill, 0], shade(o.dark, 1.1), paint);
      stone.face([[-w / 2, sill, 0], [w / 2, sill, 0], [w / 2, sill, -deep], [-w / 2, sill, -deep]], o.light);
      if (standing < 1) {
        // Broken off: two uneven stumps
        for (const side of [-1, 1]) {
          const h = (o.height - sill) * standing * (0.55 + random() * 0.6);
          stone.box(side * (w / 2 - pier / 2), sill, -deep / 2, pier, h, deep, vary(paint, random, 0.08), { taper: 0.82, top: o.light });
          if (random() < 0.5) stone.box(side * w * 0.18, sill, -deep / 2, w * 0.2, 0.12 + random() * 0.22, deep * 0.7, vary(o.stone, random, 0.1), { taper: 0.8 });
        }
        return;
      }
      const steps = 8;
      const arc = (k: number, z: number): Vec3 => {
        const t = Math.PI - (k / steps) * Math.PI;
        return [Math.cos(t) * r, spring + Math.sin(t) * r, z];
      };
      if (o.inside) stone.face([[-r, sill, -deep], [r, sill, -deep], [r, top, -deep], [-r, top, -deep]], [o.inside, o.inside, shade(o.inside, 0.6), shade(o.inside, 0.6)]);
      for (const side of [-1, 1] as const) {
        const x0 = side * (w / 2);
        const x1 = side * r;
        const [l, m] = side < 0 ? [x0, x1] : [x1, x0];
        stone.wall([l, sill, 0], [m, sill, 0], [m, spring, 0], [l, spring, 0], shade(paint, 0.9), paint);
        // The inside of the opening
        const reveal = shade(o.dark, side < 0 ? 1.2 : 0.95);
        const jamb: Vec3[] = [[x1, sill, 0], [x1, sill, -deep], [x1, spring, -deep], [x1, spring, 0]];
        stone.face(side < 0 ? jamb : jamb.reverse(), reveal);
        // A half column on the pier
        stone.box(side * (w / 2 - pier * 0.5), sill, 0.07, pier * 0.62, top - sill, 0.16, shade(o.light, 0.98), { taper: 0.94 });
      }
      for (let k = 0; k < steps; k++) {
        const p = arc(k, 0);
        const q = arc(k + 1, 0);
        const spandrel = vary(paint, random, 0.03);
        // The first and last piece reach out over the piers
        const left = k === 0 ? -w / 2 : p[0];
        const right = k === steps - 1 ? w / 2 : q[0];
        if (k === 0) stone.face([[left, spring, 0], [p[0], spring, 0], [p[0], top, 0], [left, top, 0]], spandrel);
        if (k === steps - 1) stone.face([[q[0], spring, 0], [right, spring, 0], [right, top, 0], [q[0], top, 0]], spandrel);
        stone.face([p, q, [q[0], top, 0], [p[0], top, 0]], spandrel);
        stone.face([arc(k, -deep), arc(k + 1, -deep), q, p], shade(o.dark, 0.8));
      }
      stone.box(0, top, -deep / 2 + 0.06, w + 0.04, o.height * 0.14, deep + 0.3, o.light, { bottom: true, top: shade(o.light, 1.06) });
      if (o.trim) stone.box(0, top + o.height * 0.045, 0.17, w + 0.04, o.height * 0.05, 0.12, o.trim, { bottom: true });
    });
  }
}
