import type { MapEmblem } from '../../engine/maps';
import { lightPool, shine, type ArenaKit } from './arenaKit';
import { mix, shade, vary, type GeometryBatch, type Paint, type Vec3 } from './geometryBatch';

/**
 * The pieces arenas are put together from. Each is drawn in its own coordinates, standing at the
 * origin with its front to +Z, and placed with GeometryBatch.at.
 */

type Random = () => number;

// ------------------------------------------------------------------------------------------ cloth

const LEAF_COUNT = 7;

/** A flat sign made of small polygons, around (0, cy), `r` across from its middle; `lift` in front of z = 0 */
export function drawEmblem(
  batch: GeometryBatch,
  kind: MapEmblem,
  cy: number,
  r: number,
  lift: number,
  paint: Paint,
  swayAt: (y: number) => number = () => 0,
): void {
  const face = (points: readonly (readonly [number, number])[], color: Paint = paint) => {
    // Any winding: turn it to face the front
    let area = 0;
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length];
      area += p[0] * q[1] - q[0] * p[1];
    });
    const ordered = area < 0 ? [...points].reverse() : points;
    batch.face(
      ordered.map(([x, y]): Vec3 => [x * r, cy + y * r, lift]),
      color,
      ordered.map(([, y]) => swayAt(cy + y * r)),
    );
  };
  const dim = shade(paint, 0.72);
  if (kind === 'laurel') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < LEAF_COUNT; i++) {
        const a = -Math.PI / 2 + ((i + 0.6) / (LEAF_COUNT + 0.4)) * Math.PI * 0.92;
        const x = Math.cos(a) * 0.72;
        const y = Math.sin(a) * 0.78;
        // Leaves point along the branch, fanned a little outwards
        const turn = a + Math.PI / 2 - 0.45;
        const lx = Math.cos(turn) * 0.32;
        const ly = Math.sin(turn) * 0.32;
        const wx = -Math.sin(turn) * 0.13;
        const wy = Math.cos(turn) * 0.13;
        face(
          [
            [side * (x - lx), y - ly],
            [side * (x + wx), y + wy],
            [side * (x + lx), y + ly],
            [side * (x - wx), y - wy],
          ],
          i % 2 ? paint : dim,
        );
      }
    }
    face([
      [0, 0.34],
      [0.12, 0],
      [0, -0.34],
      [-0.12, 0],
    ]);
  } else if (kind === 'eagle') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const a = 0.72 - i * 0.42;
        const reach = [1, 0.96, 0.82, 0.6][i];
        const width = 0.15;
        face(
          [
            [side * 0.06, 0.26 - i * 0.12],
            [side * (Math.cos(a) * reach), 0.12 + Math.sin(a) * reach * 0.86],
            [side * (Math.cos(a - width * 1.6) * reach * 0.9), 0.06 + Math.sin(a - width * 1.6) * reach * 0.8],
            [side * 0.06, 0.1 - i * 0.12],
          ],
          i % 2 ? dim : paint,
        );
      }
      face([
        [0, -0.3],
        [side * 0.26, -0.78],
        [side * 0.08, -0.74],
      ]);
    }
    face([
      [0, 0.44],
      [0.17, 0.1],
      [0, -0.52],
      [-0.17, 0.1],
    ]);
    face([
      [-0.09, 0.4],
      [0.09, 0.4],
      [0.1, 0.62],
      [-0.02, 0.7],
      [-0.1, 0.62],
    ]);
    face([
      [0.08, 0.6],
      [0.24, 0.52],
      [0.08, 0.5],
    ]);
  } else {
    for (const side of [-1, 1]) {
      face([
        [side * 0.12, 0.1],
        [side * 0.5, 0.3],
        [side * 0.72, 0.82],
        [side * 0.3, 0.52],
      ]);
      face(
        [
          [side * 0.1, 0.02],
          [side * 0.52, 0.04],
          [side * 0.34, -0.22],
        ],
        dim,
      );
    }
    face([
      [-0.2, 0.2],
      [0.2, 0.2],
      [0.26, -0.18],
      [0, -0.82],
      [-0.26, -0.18],
    ]);
  }
}

export interface BannerOptions {
  readonly w: number;
  readonly h: number;
  readonly cloth: Paint;
  readonly trim: Paint;
  readonly emblem?: MapEmblem;
  readonly emblemColor?: Paint;
  /** The lower edge: one point, two points, or straight */
  readonly tail?: 'point' | 'swallow' | 'straight';
  /** Torn along its lower edge */
  readonly torn?: Random;
  readonly rod?: Paint;
  /** Hangs on the tall building behind the far end (ArenaKit.end) */
  readonly onEnd?: boolean;
}

/** Cloth hanging from a rod at the origin, its emblem in the middle */
export function banner(kit: ArenaKit, x: number, y: number, z: number, yaw: number, o: BannerOptions): void {
  const { w, h, tail = 'point' } = o;
  const tailDepth = tail === 'straight' ? 0 : w * 0.38;
  const swayAt = (at: number) => (Math.max(0, -at) / h) ** 1.4 * Math.min(0.16, h * 0.06);
  const columns = [0, 0.09, 0.36, 0.64, 0.91, 1];
  const folds = [0.9, 1.06, 0.92, 1.05, 0.88, 1];
  const rows = 4;
  const cloth = o.onEnd ? kit.end : kit.cloth;
  cloth.at(x, y, z, yaw, () => {
    const lower = columns.map((u) => {
      const edge = Math.abs(2 * u - 1);
      const cut = tail === 'point' ? edge : tail === 'swallow' ? 1 - edge : 0;
      return -h + tailDepth * cut + (o.torn ? o.torn() * h * 0.22 : 0);
    });
    for (let c = 0; c < columns.length - 1; c++) {
      const edgeStrip = c === 0 || c === columns.length - 2;
      const color = shade(edgeStrip ? o.trim : o.cloth, folds[c]);
      const x0 = (columns[c] - 0.5) * w;
      const x1 = (columns[c + 1] - 0.5) * w;
      for (let r = 0; r < rows; r++) {
        const y0 = (lower[c] * (r + 1)) / rows;
        const y1 = (lower[c + 1] * (r + 1)) / rows;
        const y2 = (lower[c + 1] * r) / rows;
        const y3 = (lower[c] * r) / rows;
        const low = shade(color, 0.96 - ((r + 1) / rows) * 0.16);
        const high = shade(color, 0.96 - (r / rows) * 0.16);
        const bulge = (k: number) => (k % 2 ? 0.035 : 0);
        cloth.face(
          [
            [x0, y0, bulge(c)],
            [x1, y1, bulge(c + 1)],
            [x1, y2, bulge(c + 1)],
            [x0, y3, bulge(c)],
          ],
          [low, low, high, high],
          [swayAt(y0), swayAt(y1), swayAt(y2), swayAt(y3)],
        );
      }
    }
    if (o.emblem) {
      drawEmblem(cloth, o.emblem, -h * 0.43, Math.min(w * 0.34, h * 0.26), 0.055, o.emblemColor ?? o.trim, swayAt);
    }
  });
  const metal = o.onEnd ? kit.end : kit.metal;
  metal.at(x, y, z, yaw, () => {
    const rod = o.rod ?? o.trim;
    metal.box(0, -0.02, 0, w + 0.18, 0.06, 0.06, rod);
    for (const side of [-1, 1]) metal.box(side * (w / 2 + 0.11), -0.05, 0, 0.1, 0.12, 0.1, rod, { bevel: 0.025 });
  });
}

/** A striped awning: from its back edge (y, z = 0) out over the seats, its front edge lower and scalloped */
export function awning(batch: GeometryBatch, w: number, reach: number, drop: number, stripes: readonly [Paint, Paint], count: number = 6): void {
  for (let i = 0; i < count; i++) {
    const x0 = (i / count - 0.5) * w;
    const x1 = ((i + 1) / count - 0.5) * w;
    const paint = stripes[i % 2];
    const sag = -drop * 0.62;
    const sway = [0.05, 0.05, 0, 0];
    batch.face([[x0, sag, reach * 0.5], [x1, sag, reach * 0.5], [x1, 0, 0], [x0, 0, 0]], [shade(paint, 0.94), shade(paint, 0.94), paint, paint], sway);
    batch.face([[x0, -drop, reach], [x1, -drop, reach], [x1, sag, reach * 0.5], [x0, sag, reach * 0.5]], [shade(paint, 1.06), shade(paint, 1.06), shade(paint, 0.94), shade(paint, 0.94)], [0.1, 0.1, 0.05, 0.05]);
    const mid = (x0 + x1) / 2;
    batch.face([[mid, -drop - 0.3, reach], [x1, -drop, reach], [x0, -drop, reach]], shade(paint, 0.82), [0.14, 0.1, 0.1]);
  }
}

/** A scalloped strip of cloth under a beam, along x: its upper edge at y = 0 */
export function valance(batch: GeometryBatch, w: number, drop: number, cloth: Paint, trim: Paint, count: number): void {
  for (let i = 0; i < count; i++) {
    const x0 = (i / count - 0.5) * w;
    const x1 = ((i + 1) / count - 0.5) * w;
    const mid = (x0 + x1) / 2;
    const tone = shade(cloth, i % 2 ? 0.84 : 1.04);
    batch.face([[x0, -drop * 0.6, 0], [mid, -drop, 0.05], [x1, -drop * 0.6, 0], [x1, 0, 0], [x0, 0, 0]], tone);
    for (const [ax, ay, bx, by] of [
      [x0, -drop * 0.6, mid, -drop],
      [mid, -drop, x1, -drop * 0.6],
    ]) {
      batch.face([[ax, ay - 0.07, 0.06], [bx, by - 0.07, 0.06], [bx, by + 0.02, 0.06], [ax, ay + 0.02, 0.06]], trim);
    }
  }
  batch.box(0, -0.05, 0.03, w, 0.09, 0.09, trim);
}

/** A curtain `h` long hanging from (0, 0), gathered to one side (`side` -1 left, 1 right) by a cord */
export function drape(batch: GeometryBatch, w: number, h: number, cloth: Paint, trim: Paint, side: number): void {
  const folds = 5;
  const tie = -h * 0.62;
  const edge = (t: number, level: 0 | 1 | 2): Vec3 => {
    const across = [t * w, w * 0.72 + t * w * 0.28, w * 0.5 + t * w * 0.5][level];
    return [side * (across - w), [0, tie, -h][level], (Math.round(t * folds) % 2) * 0.08];
  };
  for (let i = 0; i < folds; i++) {
    const tone = shade(cloth, i % 2 ? 0.72 : 1.08);
    const [a, b] = [i / folds, (i + 1) / folds];
    for (const level of [0, 1] as const) {
      const next = (level + 1) as 1 | 2;
      batch.facing([0, 0, 1], [edge(a, next), edge(b, next), edge(b, level), edge(a, level)], shade(tone, level ? 0.86 : 1));
    }
  }
  batch.box(-side * w * 0.14, tie - 0.05, 0.06, w * 0.34, 0.1, 0.16, trim);
}

// ------------------------------------------------------------------------------------------ stone

export interface ColumnOptions {
  readonly height: number;
  readonly radius: number;
  readonly paint: Paint;
  readonly groove: Paint;
  readonly light: Paint;
  /** Gold rings, or any other color for its base and capital */
  readonly trim?: Paint;
}

/** A fluted column with a square foot and a flared capital */
export function column(batch: GeometryBatch, o: ColumnOptions): void {
  const { height, radius: r } = o;
  const trim = o.trim ?? o.light;
  batch.box(0, 0, 0, r * 3, r * 0.6, r * 3, o.light, { bevel: r * 0.16, foot: shade(o.paint, 0.72) });
  batch.tube(0, r * 0.6, 0, r * 1.32, r * 0.42, trim, { top: r * 1.12, sides: 14 });
  const shaft = height - r * 2.5;
  batch.tube(0, r * 1.02, 0, r, shaft, o.paint, { top: r * 0.84, sides: 18, groove: o.groove, foot: shade(o.paint, 0.86), cap: false });
  const y = r * 1.02 + shaft;
  batch.tube(0, y, 0, r * 0.88, r * 0.24, trim, { sides: 14 });
  batch.tube(0, y + r * 0.24, 0, r * 0.92, r * 0.62, o.light, { top: r * 1.36, sides: 12 });
  batch.box(0, y + r * 0.86, 0, r * 2.9, r * 0.5, r * 2.9, o.light, { bevel: r * 0.12, bottom: true });
}

/** What is left of a column: a jagged stump, and maybe its drums lying beside it */
export function brokenColumn(batch: GeometryBatch, o: ColumnOptions, random: Random): void {
  const { height, radius: r } = o;
  batch.box(0, 0, 0, r * 3, r * 0.6, r * 3, o.light, { bevel: r * 0.18, foot: shade(o.paint, 0.7) });
  batch.tube(0, r * 0.6, 0, r * 1.28, r * 0.36, o.paint, { top: r * 1.1, sides: 14 });
  const sides = 14;
  const base = r * 0.96;
  const rim = Array.from({ length: sides }, () => height * (0.72 + random() * 0.28));
  const point = (i: number, y: number): Vec3 => {
    const a = (i / sides) * Math.PI * 2;
    const at = r * (1 - 0.12 * (y / height));
    return [Math.sin(a) * at, y, Math.cos(a) * at];
  };
  const middle: Vec3 = [0, height * 0.76, 0];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    const side = i % 2 ? o.groove : o.paint;
    batch.wall(point(i, base), point(i + 1, base), point(i + 1, rim[j]), point(i, rim[i]), shade(side, 0.84), side);
    batch.face([point(i, rim[i]), point(i + 1, rim[j]), middle], vary(o.light, random, 0.1));
  }
}

/** A fallen piece of a column, lying along x */
export function columnDrum(batch: GeometryBatch, length: number, r: number, paint: Paint, groove: Paint, light: Paint): void {
  const sides = 14;
  const at = (i: number, x: number): Vec3 => {
    const a = (i / sides) * Math.PI * 2;
    return [x, r + Math.cos(a) * r, Math.sin(a) * r];
  };
  for (let i = 0; i < sides; i++) {
    const top = 0.72 + 0.36 * Math.max(0, Math.cos(((i + 0.5) / sides) * Math.PI * 2));
    batch.face([at(i, -length / 2), at(i + 1, -length / 2), at(i + 1, length / 2), at(i, length / 2)], shade(i % 2 ? groove : paint, top));
  }
  batch.face(Array.from({ length: sides }, (_, i) => at(i, length / 2)), light);
  batch.face(Array.from({ length: sides }, (_, i) => at(sides - i, -length / 2)), light);
}

export interface GateOptions {
  /** Width of the opening, and height up to where its arch springs */
  readonly w: number;
  readonly spring: number;
  readonly stone: Paint;
  readonly light: Paint;
  readonly dark: Paint;
  readonly iron: Paint;
  /** Skulls on the grille */
  readonly skulls?: Paint;
  /** What glows behind the bars */
  readonly inside?: Paint;
  /** Stands this far out from the wall */
  readonly depth?: number;
  /** Belongs to the tall building behind the far end (ArenaKit.end) */
  readonly onEnd?: boolean;
}

/** An arched gate in the arena wall, its iron grille down. Returns its full height */
export function gate(kit: ArenaKit, x: number, z: number, yaw: number, o: GateOptions): number {
  const { w, spring, depth = 0.42 } = o;
  const r = w / 2;
  const rim = Math.max(0.26, w * 0.15);
  const steps = 10;
  const arc = (radius: number, i: number, front: number): Vec3 => {
    const a = Math.PI - (i / steps) * Math.PI;
    return [Math.cos(a) * radius, spring + Math.sin(a) * radius, front];
  };
  const dark = o.inside ?? '#0d0a0d';
  const deep = shade(dark, 0.5);
  const stone = o.onEnd ? kit.end : kit.stone;
  const metal = o.onEnd ? kit.end : kit.metal;
  stone.at(x, 0, z, yaw, () => {
    const b = stone;
    // The dark passage
    b.face([[-r, 0, 0.05], [r, 0, 0.05], [r, spring, 0.05], [-r, spring, 0.05]], [dark, dark, deep, deep]);
    for (let i = 0; i < steps; i++) b.face([[0, spring, 0.05], arc(r, i + 1, 0.05), arc(r, i, 0.05)], deep);
    // Jambs, and the wedge stones of the arch
    const courses = Math.max(2, Math.round(spring / 0.5));
    for (const side of [-1, 1]) {
      for (let i = 0; i < courses; i++) {
        const wide = rim * (i % 2 ? 1 : 1.16);
        b.box(side * (r + wide / 2), (i * spring) / courses, depth / 2, wide, spring / courses, depth, vary(i % 2 ? o.stone : o.light, kit.random, 0.05), { bevel: 0.025 });
      }
    }
    for (let i = 0; i < steps; i++) {
      const paint = vary(i % 2 ? o.stone : o.light, kit.random, 0.05);
      const outer = r + rim;
      const under = shade(o.dark, 0.8);
      b.face([arc(r, i, depth), arc(r, i + 1, depth), arc(outer, i + 1, depth), arc(outer, i, depth)], paint);
      b.face([arc(outer, i, depth), arc(outer, i + 1, depth), arc(outer, i + 1, 0), arc(outer, i, 0)], shade(paint, 1.08));
      b.face([arc(r, i, 0), arc(r, i + 1, 0), arc(r, i + 1, depth), arc(r, i, depth)], under);
    }
    b.box(0, spring + r - 0.04, depth / 2, rim * 0.9, rim + 0.14, depth + 0.12, o.light, { taper: 1.18, bevel: 0.02, bottom: true });
  });
  metal.at(x, 0, z, yaw, () => {
    const b = metal;
    const bars = Math.max(3, Math.round(w / 0.27));
    for (let i = 0; i < bars; i++) {
      const bx = ((i + 0.5) / bars - 0.5) * w;
      const top = spring + Math.sqrt(Math.max(0, r * r - bx * bx));
      b.box(bx, 0.02, 0.16, 0.055, top - 0.02, 0.055, o.iron);
    }
    for (let y = 0.45; y < spring + r * 0.8; y += 0.5) {
      const reach = y <= spring ? r : Math.sqrt(Math.max(0, r * r - (y - spring) ** 2));
      b.box(0, y, 0.18, reach * 2, 0.055, 0.05, o.iron);
    }
  });
  if (o.skulls) {
    const skullPaint = o.skulls;
    stone.at(x, spring * 0.78, z, yaw, () => {
      stone.at(0, 0, 0.3, 0, () => skull(stone, w * 0.16, skullPaint));
    });
  }
  return spring + r + rim + 0.1;
}

/** Turned stone posts between a base and a hand rail, along x */
export function balustrade(batch: GeometryBatch, length: number, height: number, paint: Paint, light: Paint, rail: Paint = light): void {
  batch.box(0, 0, 0, length, height * 0.16, 0.34, light, { bevel: 0.02 });
  const posts = Math.max(1, Math.round(length / 0.3));
  for (let i = 0; i < posts; i++) {
    const x = ((i + 0.5) / posts - 0.5) * length;
    const low = height * 0.16;
    const belly = height * 0.36;
    batch.tube(x, low, 0, 0.055, belly * 0.55, paint, { top: 0.1, sides: 6, cap: false, foot: shade(paint, 0.72) });
    batch.tube(x, low + belly * 0.55, 0, 0.1, height * 0.84 - low - belly * 0.55, paint, { top: 0.05, sides: 6, cap: false });
  }
  batch.box(0, height * 0.84, 0, length, height * 0.16, 0.38, rail, { bevel: 0.03 });
}

// --------------------------------------------------------------------------------------- metal, fire

export interface FireOptions {
  /** Strength of the light it throws on the ground (0 for one that stands high up) */
  readonly pool?: number;
  /** Strength of the light it throws on stones and people */
  readonly light?: number;
  /** Stands on three legs; otherwise the bowl sits right at (x, y, z) */
  readonly legs?: boolean;
  /** Stands on the tall building behind the far end (ArenaKit.end): its twin at the near end burns as well */
  readonly onEnd?: boolean;
}

/** Height of a fire bowl's rim at size 1, on its legs */
const BOWL_RIM = 0.95;
const BOWL_DEPTH = 0.3;

/** A fire: its light, and its flame at both ends if it stands on the end building */
export function flame(kit: ArenaKit, x: number, y: number, z: number, size: number, light: number, onEnd: boolean): void {
  for (const end of onEnd ? ([-1, 1] as const) : ([0] as const)) {
    const turn = end === 1 ? -1 : 1;
    kit.flames.push({ x: x * turn, y, z: z * turn, size, end });
    if (light > 0) shine(kit, x * turn, y + size * 0.7, z * turn, 3.4 + size * 2.2, 2.6 * light, '#ff8636');
  }
}

/** A fire bowl. `size` 1 is one meter across, its rim about as high */
export function brazier(kit: ArenaKit, x: number, y: number, z: number, size: number, metal: Paint, options: FireOptions = {}): void {
  const { pool = 1, light = 1, legs = true, onEnd = false } = options;
  const rim = legs ? BOWL_RIM : BOWL_DEPTH;
  const batch = onEnd ? kit.end : kit.metal;
  batch.at(
    x,
    y,
    z,
    kit.random() * Math.PI,
    () => {
      if (legs) {
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          const foot: Vec3 = [Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42];
          const top: Vec3 = [Math.sin(a) * 0.2, rim - 0.18, Math.cos(a) * 0.2];
          batch.cord([foot, [Math.sin(a) * 0.24, 0.42, Math.cos(a) * 0.24], top], 0.05, shade(metal, 0.8), { sides: 4 });
        }
        batch.tube(0, 0.38, 0, 0.2, 0.06, shade(metal, 0.8), { sides: 10 });
      }
      batch.tube(0, rim - BOWL_DEPTH, 0, 0.2, BOWL_DEPTH + 0.04, metal, { top: 0.46, sides: 12, foot: shade(metal, 0.6), cap: false });
      batch.tube(0, rim + 0.04, 0, 0.5, 0.07, shade(metal, 1.2), { top: 0.5, sides: 12, cap: false });
    },
    size,
  );
  coals(onEnd ? kit.end : kit.glow, x, y + (rim + 0.06) * size, z, 0.46 * size);
  flame(kit, x, y + (rim + 0.04) * size, z, size * 1.25, light, onEnd);
  if (pool > 0) {
    lightPool(kit, x, z, 2.5 * size * pool, '#ff9a48', 0.34);
    if (y === 0) kit.shadows.push([x, z, 0.8 * size]);
  }
}

/** A torch on a wall: `yaw` turns it to face away from it */
export function torch(kit: ArenaKit, x: number, y: number, z: number, yaw: number, size: number, onEnd: boolean = false): void {
  const batch = onEnd ? kit.end : kit.metal;
  batch.at(x, y, z, yaw, () => {
    batch.box(0, -0.16 * size, 0.05 * size, 0.14 * size, 0.3 * size, 0.1 * size, '#3a3034');
    batch.cord([[0, 0, 0.06 * size], [0, 0.14 * size, 0.26 * size], [0, 0.42 * size, 0.3 * size]], 0.045 * size, '#5a4030', { end: 0.09 * size });
  });
  const out = 0.3 * size;
  flame(kit, x + Math.sin(yaw) * out, y + 0.4 * size, z + Math.cos(yaw) * out, size * 0.62, 0.8, onEnd);
}

/** Glowing coals filling a bowl */
export function coals(batch: GeometryBatch, x: number, y: number, z: number, radius: number): void {
  const sides = 10;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const b = ((i + 1) / sides) * Math.PI * 2;
    batch.face(
      [
        [x, y + 0.04, z],
        [x + Math.sin(a) * radius, y, z + Math.cos(a) * radius],
        [x + Math.sin(b) * radius, y, z + Math.cos(b) * radius],
      ],
      ['#ffd35c', i % 2 ? '#ff7a1c' : '#d8420f', i % 2 ? '#ff7a1c' : '#d8420f'],
    );
  }
}

/** A hanging line between two points, lower in its middle */
export function sagging(from: Vec3, to: Vec3, sag: number, steps: number): Vec3[] {
  return Array.from({ length: steps + 1 }, (_, i): Vec3 => {
    const t = i / steps;
    return [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t),
      from[2] + (to[2] - from[2]) * t,
    ];
  });
}

/** Iron links along a line, every other one turned on its side */
export function chain(batch: GeometryBatch, points: readonly Vec3[], size: number, paint: Paint): void {
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay, az] = points[i];
    const [bx, by, bz] = points[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    const flat = i % 2 === 0;
    batch.at((ax + bx) / 2, (ay + by) / 2 - size * 0.25, (az + bz) / 2, Math.atan2(bx - ax, bz - az), () => {
      const w = flat ? size : size * 0.34;
      const h = flat ? size * 0.34 : size;
      const reach = length * 1.28;
      // Each link: two long sides, two short ones
      if (flat) {
        for (const side of [-1, 1]) {
          batch.box(side * w * 0.36, size * 0.33, 0, size * 0.28, h, reach, paint);
          batch.box(0, size * 0.33, side * reach * 0.42, w, h, size * 0.28, paint);
        }
      } else {
        for (const level of [0, 0.72]) batch.box(0, level * h, 0, w, h * 0.28, reach, paint);
        for (const side of [-1, 1]) batch.box(0, 0, side * reach * 0.42, w, h, size * 0.28, paint);
      }
    });
  }
}

/** A pointed iron stake */
export function spike(batch: GeometryBatch, x: number, y: number, z: number, height: number, radius: number, paint: Paint): void {
  batch.tube(x, y, z, radius, height * 0.72, paint, { sides: 4, faceted: true, cap: false, foot: shade(paint, 0.6) });
  batch.tube(x, y + height * 0.66, z, radius * 1.7, height * 0.34, shade(paint, 1.35), { top: 0, sides: 4, faceted: true });
}

// ----------------------------------------------------------------------------------------- figures

/** Rings of a round head, its middle at 0 */
const HEAD: readonly (readonly [number, number])[] = [[0.1, -0.25], [0.21, -0.17], [0.245, -0.04], [0.235, 0.07], [0.18, 0.17], [0.08, 0.225], [0, 0.235]];

/** A robed statue with one arm raised, 2 high at size 1. `spear` puts a staff in its hand */
export function statue(batch: GeometryBatch, paint: Paint, options: { readonly spear?: Paint; readonly headless?: boolean; readonly mirror?: boolean } = {}): void {
  const dark = shade(paint, 0.72);
  const light = shade(paint, 1.14);
  const s = options.mirror ? -1 : 1;
  batch.tube(0, 0, 0, 0.36, 0.95, paint, { top: 0.23, sides: 14, groove: shade(paint, 0.84), foot: dark, cap: false });
  batch.turned(0, 0.93, 0, [[0.225, 0], [0.25, 0.16], [0.29, 0.32], [0.25, 0.44], [0.1, 0.52]], 14, paint);
  // A fold of the robe across the chest
  batch.cord([[-0.25 * s, 1.34, 0.08], [-0.08 * s, 1.22, 0.25], [0.13 * s, 1.04, 0.27], [0.27 * s, 0.82, 0.12]], 0.07, light, { end: 0.09, sides: 6 });
  if (options.headless) {
    batch.tube(0, 1.42, 0, 0.09, 0.07, paint, { top: 0.07, sides: 7, faceted: true, capColor: light });
  } else {
    batch.turned(0, 1.42, 0, [[0.095, 0], [0.08, 0.12]], 8, paint);
    batch.turned(0, 1.69, 0, HEAD.map(([r, h]) => [r * 0.64, h * 0.8] as const), 12, (band, side) => (band < 3 && (side < 3 || side > 8) ? light : dark));
  }
  batch.cord([[0.25 * s, 1.35, 0], [0.42 * s, 1.2, 0.05], [0.5 * s, 1.34, 0.15], [0.5 * s, 1.52, 0.2]], 0.078, paint, { end: 0.055, sides: 7 });
  batch.cord([[-0.25 * s, 1.35, 0], [-0.38 * s, 1.15, 0.04], [-0.35 * s, 0.98, 0.16], [-0.2 * s, 0.93, 0.26]], 0.078, paint, { end: 0.055, sides: 7 });
  if (options.spear) {
    batch.tube(0.5 * s, 0, 0.22, 0.03, 2.05, options.spear, { sides: 5 });
    batch.tube(0.5 * s, 2.05, 0.22, 0.07, 0.24, shade(options.spear, 1.3), { top: 0, sides: 4, faceted: true });
  }
}

export interface FigureOptions {
  readonly robe: Paint;
  readonly skin: Paint;
  /** Hair, or a helmet */
  readonly hair: Paint;
  readonly cape?: Paint;
  readonly crown?: Paint;
  /** A crest on the helmet */
  readonly plume?: Paint;
  readonly spear?: Paint;
  readonly seated?: boolean;
}

/** Someone who matters, about 1.1 high and built like the crowd (a big head on a small body): guards, an emperor */
export function figure(batch: GeometryBatch, o: FigureOptions): void {
  const low = o.seated ? 0.16 : 0;
  batch.tube(0, low, 0, 0.25, 0.4, o.robe, { top: 0.19, sides: 10, foot: shade(o.robe, 0.7), cap: false });
  batch.tube(0, low + 0.4, 0, 0.19, 0.14, shade(o.robe, 1.12), { top: 0.1, sides: 10 });
  if (o.seated) batch.box(0, 0.2, 0.2, 0.4, 0.2, 0.36, o.robe, { bevel: 0.05, foot: shade(o.robe, 0.7) });
  const head = low + 0.74;
  // The front half of the head is its face, below the hair line
  batch.turned(0, head, 0, HEAD, 12, (band, side) => (band < 3 && (side < 3 || side > 8) ? o.skin : o.hair));
  for (const side of [-1, 1]) {
    batch.box(side * 0.09, head - 0.07, 0.235, 0.05, 0.085, 0.02, '#17100e', { top: '#17100e' });
    batch.cord([[side * 0.17, low + 0.44, 0.02], [side * 0.29, low + 0.3, 0.1], [side * 0.27, low + 0.24, 0.24]], 0.07, o.robe, { end: 0.055 });
  }
  if (o.cape) batch.box(0, low + 0.04, -0.2, 0.5, 0.46, 0.07, o.cape, { taper: 0.7, foot: shade(o.cape, 0.7) });
  if (o.crown) {
    batch.tube(0, head + 0.1, 0, 0.25, 0.08, o.crown, { top: 0.26, sides: 12, cap: false });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      batch.tube(Math.sin(a) * 0.24, head + 0.16, Math.cos(a) * 0.24, 0.045, 0.12, o.crown, { top: 0, sides: 4 });
    }
  }
  if (o.plume) batch.box(0, head + 0.2, -0.05, 0.08, 0.16, 0.42, o.plume, { taper: 0.9, bevel: 0.03 });
  if (o.spear) {
    batch.tube(0.31, 0, 0.26, 0.028, 1.5, o.spear, { sides: 5 });
    batch.tube(0.31, 1.5, 0.26, 0.07, 0.22, shade(o.spear, 1.3), { top: 0, sides: 4, faceted: true });
  }
}

/** A high-backed throne with its seat 0.4 up */
export function throne(batch: GeometryBatch, paint: Paint, trim: Paint, cushion: Paint): void {
  batch.box(0, 0, 0, 1.1, 0.12, 0.96, trim, { bevel: 0.03 });
  batch.box(0, 0.12, 0, 0.94, 0.26, 0.78, paint);
  batch.box(0, 0.38, 0.04, 0.72, 0.08, 0.62, cushion, { bevel: 0.03 });
  batch.box(0, 0.12, -0.36, 0.94, 1.62, 0.14, paint);
  batch.box(0, 0.5, -0.28, 0.66, 1.02, 0.04, cushion);
  for (const side of [-1, 1]) {
    batch.box(side * 0.44, 0.38, 0.02, 0.13, 0.32, 0.72, paint, { top: trim });
    batch.box(side * 0.46, 0.12, -0.36, 0.13, 1.78, 0.18, trim);
    batch.ball(side * 0.46, 1.99, -0.36, 0.1, trim, 8);
  }
  batch.box(0, 1.74, -0.36, 0.8, 0.2, 0.18, trim, { taper: 0.6 });
}

/** A block with a base and a cornice for something to stand on. Returns the height of its top */
export function pedestal(batch: GeometryBatch, w: number, h: number, paint: Paint, light: Paint): number {
  batch.box(0, 0, 0, w * 1.22, h * 0.16, w * 1.22, light, { bevel: 0.03, foot: shade(paint, 0.7) });
  batch.box(0, h * 0.16, 0, w, h * 0.68, w, paint, { foot: shade(paint, 0.82) });
  batch.box(0, h * 0.84, 0, w * 1.2, h * 0.16, w * 1.2, light, { bevel: 0.03, bottom: true });
  return h;
}

/** An eagle with its wings spread, 1 high */
export function eagle(batch: GeometryBatch, paint: Paint): void {
  const dark = shade(paint, 0.74);
  const light = shade(paint, 1.18);
  batch.turned(0, 0, 0, [[0.05, 0], [0.13, 0.1], [0.18, 0.3], [0.13, 0.5], [0.08, 0.6]], 10, paint);
  batch.ball(0, 0.68, 0.04, 0.115, light, 10);
  batch.tube(0, 0.62, 0.16, 0.04, 0.1, dark, { top: 0.01, sides: 4 });
  batch.box(0, 0.02, -0.14, 0.2, 0.3, 0.06, dark, { taper: 0.6 });
  for (const s of [-1, 1]) {
    const shoulder: Vec3 = [s * 0.1, 0.5, 0];
    const tips: Vec3[] = [[s * 0.36, 0.98, -0.06], [s * 0.62, 0.92, -0.08], [s * 0.72, 0.7, -0.08], [s * 0.66, 0.48, -0.06], [s * 0.48, 0.3, -0.02]];
    for (let i = 0; i < tips.length - 1; i++) {
      const tone = shade(paint, 1.14 - i * 0.12);
      batch.facing([0, 0, 1], [shoulder, tips[i], tips[i + 1]], tone);
      batch.facing([0, 0, -1], [shoulder, tips[i], tips[i + 1]], shade(tone, 0.7));
    }
  }
}

/** A crouching winged beast, about 1.4 high, wings raised. `eyes` is what they glow with */
export function gargoyle(batch: GeometryBatch, paint: Paint, eyes: Paint): void {
  const light = shade(paint, 1.28);
  const dark = shade(paint, 0.68);
  batch.turned(0, 0.04, -0.06, [[0.2, 0], [0.34, 0.14], [0.33, 0.36], [0.25, 0.58], [0.13, 0.74]], 10, paint);
  batch.ball(0, 0.5, 0.12, 0.2, light, 10);
  batch.ball(0, 0.94, 0.18, 0.2, paint, 10);
  batch.box(0, 0.84, 0.37, 0.2, 0.12, 0.2, light, { taper: 0.82, bevel: 0.02 });
  batch.box(0, 0.78, 0.35, 0.16, 0.05, 0.16, dark);
  for (const s of [-1, 1]) {
    batch.box(s * 0.09, 1.0, 0.34, 0.13, 0.045, 0.09, dark, { bottom: true });
    batch.box(s * 0.085, 0.945, 0.365, 0.07, 0.05, 0.03, eyes, { top: eyes });
    batch.cord([[s * 0.11, 1.07, 0.14], [s * 0.24, 1.21, 0.08], [s * 0.23, 1.42, 0.15]], 0.055, light, { end: 0.008, sides: 5 });
    batch.ball(s * 0.27, 0.22, 0.08, 0.2, paint, 8);
    batch.cord([[s * 0.2, 0.64, 0.12], [s * 0.27, 0.36, 0.3], [s * 0.22, 0.05, 0.4]], 0.085, paint, { end: 0.065, sides: 6 });
    batch.box(s * 0.22, 0, 0.45, 0.19, 0.08, 0.2, dark, { taper: 0.7 });
    // A bat's wing: skin between four fingers, seen from both sides
    const shoulder: Vec3 = [s * 0.12, 0.74, -0.16];
    const elbow: Vec3 = [s * 0.4, 1.34, -0.28];
    const tips: Vec3[] = [[s * 0.8, 1.56, -0.34], [s * 0.98, 1.08, -0.42], [s * 0.82, 0.66, -0.38], [s * 0.5, 0.34, -0.26]];
    const skin: Vec3[][] = [];
    for (let i = 0; i < tips.length - 1; i++) {
      const from = i < 2 ? elbow : shoulder;
      const [p, q] = [tips[i], tips[i + 1]];
      const notch = [0, 1, 2].map((k) => ((p[k] + q[k]) / 2) * 0.8 + from[k] * 0.2) as unknown as Vec3;
      skin.push([from, p, notch], [from, notch, q]);
    }
    skin.push([shoulder, elbow, tips[2]]);
    skin.forEach((corners, i) => {
      batch.facing([0, 0, 1], corners, shade(dark, 0.9 + (i % 3) * 0.14));
      batch.facing([0, 0, -1], corners, shade(dark, 0.75));
    });
    batch.cord([shoulder, elbow, tips[0]], 0.05, light, { end: 0.014, sides: 5 });
    for (const tip of [tips[1], tips[2]]) batch.cord([elbow, tip], 0.03, light, { end: 0.01, sides: 4 });
  }
}

/** A skull looking to +Z, its middle at the origin, `size` half as wide as it is. `eyes` burn in its sockets */
export function skull(batch: GeometryBatch, size: number, paint: Paint, eyes?: Paint): void {
  const dark = '#150b0c';
  batch.turned(0, 0, -size * 0.1, [[0.5, -0.62], [0.84, -0.3], [0.99, 0.08], [0.97, 0.45], [0.8, 0.8], [0.46, 1.03], [0, 1.1]].map(([r, h]) => [r * size, h * size] as const), 14, paint);
  batch.box(0, -size * 0.98, size * 0.24, size * 0.98, size * 0.72, size * 1.1, shade(paint, 0.94), { taper: 1.14, foot: shade(paint, 0.74), bottom: true });
  const flat = (corners: readonly (readonly [number, number])[], z: number, color: Paint) => batch.facing([0, 0, 1], corners.map(([x, y]): Vec3 => [x * size, y * size, z * size]), color);
  for (const s of [-1, 1]) {
    flat([[s * 0.13, -0.1], [s * 0.18, 0.16], [s * 0.48, 0.3], [s * 0.74, 0.2], [s * 0.7, -0.12], [s * 0.42, -0.28]], 0.93, dark);
    if (eyes) flat(Array.from({ length: 8 }, (_, i) => [s * 0.44 + Math.cos((i / 8) * Math.PI * 2) * 0.15, 0 + Math.sin((i / 8) * Math.PI * 2) * 0.13] as const), 0.95, eyes);
    // Brow and cheekbone
    batch.cord([[s * 0.06, 0.24, 0.92], [s * 0.46, 0.42, 0.88], [s * 0.88, 0.2, 0.5]].map(([x, y, z]): Vec3 => [x * size, y * size, z * size]), size * 0.11, shade(paint, 1.08), { end: size * 0.08, sides: 6 });
    batch.cord([[s * 0.3, -0.42, 0.88], [s * 0.66, -0.36, 0.74], [s * 0.9, -0.16, 0.42]].map(([x, y, z]): Vec3 => [x * size, y * size, z * size]), size * 0.1, paint, { end: size * 0.07, sides: 6 });
  }
  flat([[0, -0.16], [0.15, -0.5], [0, -0.42], [-0.15, -0.5]], 0.95, dark);
  for (const x of [-0.36, -0.18, 0, 0.18, 0.36]) flat([[x - 0.02, -0.96], [x + 0.02, -0.96], [x + 0.02, -0.68], [x - 0.02, -0.68]], 0.855, dark);
}

// ------------------------------------------------------------------------------------------ nature

export function rock(batch: GeometryBatch, x: number, y: number, z: number, size: number, paint: Paint, random: Random): void {
  batch.lump(
    x,
    y + size * 0.28,
    z,
    [size * (0.8 + random() * 0.5), size * (0.5 + random() * 0.4), size * (0.8 + random() * 0.5)],
    paint,
    random,
    { rough: 0.3, sides: 6, vary: 0.1 },
  );
}

export function bush(batch: GeometryBatch, x: number, y: number, z: number, size: number, greens: readonly Paint[], random: Random): void {
  const count = 3 + Math.floor(random() * 2);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + random();
    const reach = i === 0 ? 0 : size * 0.6;
    const r = size * (0.5 + random() * 0.32);
    batch.lump(x + Math.sin(a) * reach, y + r * 0.7, z + Math.cos(a) * reach, [r, r * 0.86, r], greens[i % greens.length], random, { rough: 0.22, sides: 7, rings: 4, vary: 0.14 });
  }
}

export function tree(batch: GeometryBatch, height: number, greens: readonly Paint[], bark: Paint, random: Random): void {
  const lean = (random() - 0.5) * 0.6;
  batch.cord([[0, 0, 0], [lean * 0.4, height * 0.4, 0], [lean, height * 0.72, 0]], height * 0.05, bark, { end: height * 0.028, sides: 6 });
  const crowns = 5;
  for (let i = 0; i < crowns; i++) {
    const a = (i / (crowns - 1)) * Math.PI * 2 + random() * 0.8;
    const reach = i === crowns - 1 ? 0 : height * 0.2;
    const r = height * (0.19 + random() * 0.07);
    const y = height * (i === crowns - 1 ? 0.9 : 0.68 + random() * 0.12);
    batch.lump(lean + Math.sin(a) * reach, y, Math.cos(a) * reach, [r, r * 0.84, r], greens[i % greens.length], random, { rough: 0.2, sides: 8, rings: 5, vary: 0.13 });
  }
}

/** Ivy hanging down a wall (z = 0) from y = 0: dense at the top, thinning out into strands */
export function ivy(batch: GeometryBatch, w: number, h: number, greens: readonly Paint[], random: Random): void {
  const leaves = Math.round(w * h * 13) + 6;
  for (let i = 0; i < leaves; i++) {
    const down = random() ** 1.7;
    const spread = 1 - down * 0.55;
    const strand = Math.sin(down * 9 + Math.floor(random() * 4) * 1.9) * 0.1;
    const x = ((random() - 0.5) * spread + strand * down) * w;
    const y = -down * h;
    const size = 0.1 + random() * 0.11;
    const turn = random() * Math.PI * 2;
    const out = 0.04 + random() * 0.13;
    const corner = (k: number, r: number, z: number): Vec3 => [x + Math.cos(turn + k) * r, y + Math.sin(turn + k) * r, z];
    batch.face([corner(0, size, out), corner(1.6, size * 0.8, out + 0.05), corner(3.14, size, out), corner(4.7, size * 0.8, out - 0.03)], vary(greens[i % greens.length], random, 0.2));
  }
}

/** A cushion of moss lying on a stone */
export function moss(batch: GeometryBatch, x: number, y: number, z: number, size: number, paint: Paint, random: Random): void {
  const reach = Array.from({ length: 8 }, () => size * (0.68 + random() * 0.38));
  const ring = (share: number, height: number) =>
    reach.map((r, i): Vec3 => {
      const a = (i / reach.length) * Math.PI * 2;
      return [x + Math.sin(a) * r * share, y + height, z + Math.cos(a) * r * share];
    });
  const rim = ring(1, 0.012);
  const crown = ring(0.66, 0.024 + size * 0.07);
  const top: Vec3 = [x, y + 0.03 + size * 0.1, z];
  const low = shade(paint, 0.74);
  const tones = reach.map(() => vary(paint, random, 0.12));
  reach.forEach((_, i) => {
    const next = (i + 1) % reach.length;
    batch.face([rim[i], rim[next], crown[next], crown[i]], [low, low, tones[next], tones[i]]);
    batch.face([crown[i], crown[next], top], [tones[i], tones[next], shade(paint, 1.14)]);
  });
}

/** A few blades of grass */
export function grass(batch: GeometryBatch, x: number, y: number, z: number, size: number, greens: readonly Paint[], random: Random): void {
  const blades = 6;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + random();
    const reach = size * (0.2 + random() * 0.3);
    const wide = size * 0.13;
    const tip: Vec3 = [x + Math.sin(a) * (reach + size * 0.34), y + size * (0.7 + random() * 0.5), z + Math.cos(a) * (reach + size * 0.34)];
    const left: Vec3 = [x + Math.sin(a) * reach * 0.3 - Math.cos(a) * wide, y, z + Math.cos(a) * reach * 0.3 + Math.sin(a) * wide];
    const right: Vec3 = [x + Math.sin(a) * reach * 0.3 + Math.cos(a) * wide, y, z + Math.cos(a) * reach * 0.3 - Math.sin(a) * wide];
    const paint = vary(greens[i % greens.length], random, 0.18);
    const low = shade(paint, 0.7);
    batch.face([left, right, tip], [low, low, paint]);
    batch.face([right, left, tip], [low, low, paint]);
  }
}

/** A tree root creeping down a wall and over the ground: from (0, h, 0) to `reach` in front of the wall */
export function root(batch: GeometryBatch, h: number, reach: number, paint: Paint, random: Random): void {
  const bend = (random() - 0.5) * 1.2;
  const main: Vec3[] = [
    [0, h, -0.1],
    [bend * 0.3, h * 0.72, 0.1],
    [bend * 0.1, h * 0.36, 0.12],
    [bend * 0.5, 0.16, 0.26],
    [bend, 0.05, reach * 0.6],
    [bend * 1.3, -0.02, reach],
  ];
  batch.cord(main, 0.13, paint, { end: 0.035, sides: 6 });
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    const from = main[2 + i];
    batch.cord(
      [from, [from[0] + side * 0.35, Math.max(0.06, from[1] * 0.45), from[2] + 0.12], [from[0] + side * (0.6 + random() * 0.4), 0, from[2] + 0.35 + random() * 0.4]],
      0.07,
      mix(paint, '#2f2418', 0.25),
      { end: 0.02, sides: 5 },
    );
  }
}
