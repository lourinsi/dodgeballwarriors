import { shade, vary, type GeometryBatch, type Paint, type Vec3 } from './geometryBatch';
import { column, type ColumnOptions } from './parts';

/** A gable on a building `w` wide, its foot at the origin: a triangular front, and a roof reaching back by `depth` */
function pediment(batch: GeometryBatch, w: number, h: number, depth: number, o: { readonly wall: Paint; readonly edge: Paint; readonly roof: Paint }): void {
  const x = w / 2;
  const rim = 0.22;
  const out = 0.24;
  batch.face([[-x + 0.1, 0, 0], [x - 0.1, 0, 0], [0, h, 0]], o.wall);
  for (const s of [-1, 1]) {
    batch.facing([0, 0, 1], [[s * x, 0, out], [s * x, rim, out], [0, h + rim, out], [0, h, out]], o.edge);
    batch.facing([-s, -2, 0], [[s * x, 0, out], [0, h, out], [0, h, 0], [s * x, 0, 0]], shade(o.edge, 0.7));
    batch.facing([s, 2, 0], [[s * x, rim, out], [0, h + rim, out], [0, h + rim, -depth], [s * x, rim, -depth]], o.roof);
    batch.facing([s, 0, 0], [[s * x, 0, out], [s * x, rim, out], [s * x, rim, -depth], [s * x, 0, -depth]], shade(o.edge, 0.86));
    // Ridges of the roof tiles
    const rows = 5;
    for (let i = 0; i <= rows; i++) {
      const z = out - 0.06 - ((depth + out - 0.12) * i) / rows;
      batch.facing([s, 2, 0], [[s * x, rim + 0.05, z + 0.05], [0, h + rim + 0.05, z + 0.05], [0, h + rim + 0.05, z - 0.05], [s * x, rim + 0.05, z - 0.05]], shade(o.roof, 1.2));
    }
  }
}

export interface TempleOptions {
  readonly w: number;
  /** x of its columns */
  readonly columns: readonly number[];
  readonly column: Omit<ColumnOptions, 'height'>;
  readonly height: number;
  readonly depth: number;
  readonly stone: Paint;
  readonly light: Paint;
  /** The wall behind the columns */
  readonly back: Paint;
  /** A band along the entablature */
  readonly trim: Paint;
  readonly roof: Paint;
  readonly gable: number;
}

/**
 * A temple front standing at the origin, its columns along z = 0: steps, columns, a hall behind them,
 * an entablature and a gable. Returns the heights things can be hung from.
 */
export function temple(batch: GeometryBatch, o: TempleOptions): { readonly floor: number; readonly lintel: number; readonly gable: number } {
  const { w, height, depth } = o;
  const floor = 0.26;
  const lintel = floor + height;
  const beam = 0.52;
  batch.box(0, 0, -depth / 2 + 0.2, w + 0.7, floor / 2, depth + 1.1, shade(o.light, 0.94), { bevel: 0.02 });
  batch.box(0, floor / 2, -depth / 2 + 0.1, w + 0.4, floor / 2, depth + 0.7, o.light, { bevel: 0.02 });
  for (const x of o.columns) batch.at(x, floor, 0, 0, () => column(batch, { ...o.column, height }));
  const half = w / 2 - 0.12;
  const deep = shade(o.back, 0.55);
  batch.wall([-half, floor, -depth], [half, floor, -depth], [half, lintel, -depth], [-half, lintel, -depth], o.back, deep);
  for (const s of [-1, 1]) {
    batch.facing([-s, 0, 0], [[s * half, floor, -depth], [s * half, lintel, -depth], [s * half, lintel, -0.55], [s * half, floor, -0.55]], shade(o.back, 0.8));
    batch.facing([s, 0, 0], [[s * (half + 0.05), floor, -depth], [s * (half + 0.05), lintel, -depth], [s * (half + 0.05), lintel, -0.5], [s * (half + 0.05), floor, -0.5]], o.stone);
  }
  batch.box(0, lintel, -depth / 2 + 0.1, w + 0.24, beam, depth + 0.72, o.stone, { bottom: true, top: o.light });
  batch.box(0, lintel + beam * 0.3, 0.44, w + 0.28, 0.13, 0.08, o.trim);
  batch.box(0, lintel + beam, -depth / 2 + 0.14, w + 0.62, 0.13, depth + 1, o.light, { bevel: 0.03, bottom: true });
  const gable = lintel + beam + 0.13;
  batch.at(0, gable, 0.36, 0, () => pediment(batch, w + 0.5, o.gable, depth + 0.6, { wall: o.stone, edge: o.light, roof: o.roof }));
  return { floor, lintel, gable };
}

/** An arched doorway on a wall at z = 0: `inside` is what shines out of it */
export function doorway(batch: GeometryBatch, w: number, h: number, inside: Paint, frame: Paint): void {
  const r = w / 2;
  const spring = h - r;
  const steps = 8;
  const arc = (radius: number, i: number, z: number): Vec3 => {
    const a = Math.PI - (i / steps) * Math.PI;
    return [Math.cos(a) * radius, spring + Math.sin(a) * radius, z];
  };
  const dim = shade(inside, 0.45);
  batch.wall([-r, 0, 0.03], [r, 0, 0.03], [r, spring, 0.03], [-r, spring, 0.03], inside, dim);
  for (let i = 0; i < steps; i++) {
    batch.face([[0, spring, 0.03], arc(r, i + 1, 0.03), arc(r, i, 0.03)], dim);
    batch.face([arc(r, i, 0.09), arc(r, i + 1, 0.09), arc(r + 0.17, i + 1, 0.09), arc(r + 0.17, i, 0.09)], shade(frame, i % 2 ? 1 : 0.88));
  }
  for (const s of [-1, 1]) batch.box(s * (r + 0.085), 0, 0.05, 0.17, spring, 0.1, frame);
}

/** A solid block of stone courses, `w` wide: its front stands at z = 0, it reaches back by `d` */
export function masonry(batch: GeometryBatch, w: number, h: number, d: number, paint: Paint, foot: Paint, random: () => number, course: number = 0.55): void {
  const rows = Math.max(1, Math.round(h / course));
  const side = (length: number, place: (from: number, to: number, y0: number, y1: number, tone: Paint) => void) => {
    const stones = Math.max(1, Math.round(length / 0.95));
    for (let r = 0; r < rows; r++) {
      const shift = r % 2 ? 0.5 : 0;
      for (let i = 0; i < stones + (shift ? 1 : 0); i++) {
        const from = Math.max(0, (i - shift) / stones) * length;
        const to = Math.min(1, (i + 1 - shift) / stones) * length;
        place(from, to, (r * h) / rows, ((r + 1) * h) / rows, vary(r === 0 ? foot : paint, random, 0.09));
      }
    }
  };
  side(w, (a, b, y0, y1, tone) => batch.wall([a - w / 2, y0, 0], [b - w / 2, y0, 0], [b - w / 2, y1, 0], [a - w / 2, y1, 0], shade(tone, 0.84), tone));
  for (const s of [-1, 1]) {
    side(d, (a, b, y0, y1, tone) =>
      batch.facing([s, 0, 0], [[(s * w) / 2, y0, -a], [(s * w) / 2, y0, -b], [(s * w) / 2, y1, -b], [(s * w) / 2, y1, -a]], shade(tone, 0.92)),
    );
  }
  batch.facing([0, 1, 0], [[-w / 2, h, 0], [w / 2, h, 0], [w / 2, h, -d], [-w / 2, h, -d]], shade(paint, 1.1));
}
