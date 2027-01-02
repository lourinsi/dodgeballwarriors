import { Box3, BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from 'three';

export type Vec3 = readonly [number, number, number];

/** A color to paint with: CSS hex, or one already mixed by the helpers below */
export type Paint = string | Color;

const parsed = new Map<string, Color>();

/** A paint as a color (shared: never change the one you get) */
export function toColor(paint: Paint): Color {
  if (typeof paint !== 'string') return paint;
  let color = parsed.get(paint);
  if (!color) {
    color = new Color(paint);
    parsed.set(paint, color);
  }
  return color;
}

/** Lighter (> 1) or darker (< 1) */
export function shade(paint: Paint, amount: number): Color {
  return toColor(paint).clone().multiplyScalar(amount);
}

export function mix(a: Paint, b: Paint, t: number): Color {
  return toColor(a).clone().lerp(toColor(b), t);
}

/** The same color, a little lighter or darker by chance: stones that were not all cut from one block */
export function vary(paint: Paint, random: () => number, amount: number = 0.08): Color {
  return shade(paint, 1 + (random() * 2 - 1) * amount);
}

export interface BoxOptions {
  /** Color of the top face (default: a little lighter than the sides) */
  readonly top?: Paint;
  /** Color at the foot of the sides (default: the sides' own) */
  readonly foot?: Paint;
  /** Width and depth of the top as a share of the base's */
  readonly taper?: number;
  /** Cuts the top edges off by this much, so they catch the light */
  readonly bevel?: number;
  /** Also draw the underside (only seen on parts that hang in the air) */
  readonly bottom?: boolean;
}

export interface TubeOptions {
  /** Radius at the top (default: the same) */
  readonly top?: number;
  readonly sides?: number;
  /** Every other side gets this color: the grooves of a fluted column */
  readonly groove?: Paint;
  readonly foot?: Paint;
  readonly capColor?: Paint;
  readonly cap?: boolean;
  /** Flat sides instead of a round one */
  readonly faceted?: boolean;
}

/** A fire (or lava) that lights what stands near it. There are no real lights: it is baked into the colors */
export interface LightSource {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Nothing further away gets any of it */
  readonly reach: number;
  readonly strength: number;
  readonly color: Color;
}

/** How much brighter a spot is for the lights near it: what to multiply its color with */
export function lightAt(lights: readonly LightSource[], x: number, y: number, z: number, target: Color): Color {
  target.setRGB(1, 1, 1);
  for (const light of lights) {
    const far = Math.hypot(light.x - x, light.y - y, light.z - z) / light.reach;
    if (far < 1) {
      const s = (1 - far) ** 2 * light.strength * 0.8;
      target.r += light.color.r * s;
      target.g += light.color.g * s;
      target.b += light.color.b * s;
    }
  }
  return target;
}

/**
 * Builds one mesh out of many simple solids. An arena is thousands of stones, seats and spikes: merged
 * like this, with a color on every corner instead of a material each, the whole of it takes a handful
 * of draw calls. Parts are drawn in their own coordinates and put in place with `at`.
 */
export class GeometryBatch {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  /** How far each corner swings in the wind (cloth only, see face) */
  private readonly sway: number[] = [];
  private matrix = new Matrix4();
  private readonly scratch = new Vector3();
  private readonly edgeA = new Vector3();
  private readonly edgeB = new Vector3();

  public get vertexCount(): number {
    return this.positions.length / 3;
  }

  public get triangleCount(): number {
    return this.indices.length / 3;
  }

  /** Draws a part standing at (x, y, z), turned by `yaw` about its vertical axis and scaled */
  public at(x: number, y: number, z: number, yaw: number, draw: () => void, scale: number = 1): this {
    return this.under(
      new Matrix4().makeRotationY(yaw).scale(new Vector3(scale, scale, scale)).setPosition(x, y, z),
      draw,
    );
  }

  /** Draws a part under any transform, on top of the current one */
  public under(transform: Matrix4, draw: () => void): this {
    const outer = this.matrix;
    this.matrix = outer.clone().multiply(transform);
    draw();
    this.matrix = outer;
    return this;
  }

  private vertex(p: Vec3, color: Color): number {
    const v = this.scratch.set(p[0], p[1], p[2]).applyMatrix4(this.matrix);
    this.positions.push(v.x, v.y, v.z);
    this.colors.push(color.r, color.g, color.b);
    return this.positions.length / 3 - 1;
  }

  /**
   * A flat polygon (convex, corners counter-clockwise from the front); one color, or one per corner.
   * `sway`, per corner: how far it swings when this batch is hanging cloth.
   */
  public face(corners: readonly Vec3[], paint: Paint | readonly Paint[], sway?: readonly number[]): this {
    const first = this.positions.length / 3;
    corners.forEach((corner, i) => this.vertex(corner, toColor(Array.isArray(paint) ? paint[i] : (paint as Paint))));
    const p = this.positions;
    const f = first * 3;
    // The corners furthest round: a sliver's first edge may be too short to tell its direction
    const mid = (first + (corners.length >> 1)) * 3;
    const last = (first + corners.length - 1) * 3;
    this.edgeA.set(p[mid] - p[f], p[mid + 1] - p[f + 1], p[mid + 2] - p[f + 2]);
    this.edgeB.set(p[last] - p[f], p[last + 1] - p[f + 1], p[last + 2] - p[f + 2]);
    const n = this.edgeA.cross(this.edgeB).normalize();
    for (let i = 0; i < corners.length; i++) {
      this.normals.push(n.x, n.y, n.z);
      this.sway.push(sway ? sway[i] : 0);
    }
    for (let i = 1; i < corners.length - 1; i++) this.indices.push(first, first + i, first + i + 1);
    return this;
  }

  /** A flat polygon whose front looks toward `out`, whichever way round its corners are given */
  public facing(out: Vec3, corners: readonly Vec3[], paint: Paint): this {
    const [a, b, c] = [corners[0], corners[corners.length >> 1], corners[corners.length - 1]];
    this.edgeA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    this.edgeB.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const n = this.edgeA.cross(this.edgeB);
    return this.face(n.x * out[0] + n.y * out[1] + n.z * out[2] < 0 ? [...corners].reverse() : corners, paint);
  }

  /** An upright quad, bottom edge first, shaded from its foot to its top */
  public wall(a: Vec3, b: Vec3, c: Vec3, d: Vec3, foot: Paint, top: Paint = foot): this {
    return this.face([a, b, c, d], [foot, foot, top, top]);
  }

  /** A block standing on (x, y, z): the center of its base */
  public box(x: number, y: number, z: number, w: number, h: number, d: number, paint: Paint, options: BoxOptions = {}): this {
    const { taper = 1, bevel = 0 } = options;
    const foot = options.foot ?? paint;
    const top = options.top ?? shade(paint, 1.12);
    const x0 = w / 2;
    const z0 = d / 2;
    const x1 = x0 * taper;
    const z1 = z0 * taper;
    const yTop = y + h - bevel;
    const base: Vec3[] = [
      [x - x0, y, z + z0],
      [x + x0, y, z + z0],
      [x + x0, y, z - z0],
      [x - x0, y, z - z0],
    ];
    const upper: Vec3[] = [
      [x - x1, yTop, z + z1],
      [x + x1, yTop, z + z1],
      [x + x1, yTop, z - z1],
      [x - x1, yTop, z - z1],
    ];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.wall(base[i], base[j], upper[j], upper[i], foot, paint);
    }
    if (bevel > 0) {
      const lid: Vec3[] = [
        [x - x1 + bevel, y + h, z + z1 - bevel],
        [x + x1 - bevel, y + h, z + z1 - bevel],
        [x + x1 - bevel, y + h, z - z1 + bevel],
        [x - x1 + bevel, y + h, z - z1 + bevel],
      ];
      const edge = mix(paint, top, 0.6);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        this.face([upper[i], upper[j], lid[j], lid[i]], edge);
      }
      this.face(lid, top);
    } else {
      this.face(upper, top);
    }
    if (options.bottom) this.face([base[3], base[2], base[1], base[0]], foot);
    return this;
  }

  /** A flat slab over any convex outline, given as [x, z] corners counter-clockwise from above */
  public slab(outline: readonly (readonly [number, number])[], y: number, h: number, paint: Paint, top: Paint = shade(paint, 1.12)): this {
    outline.forEach(([x0, z0], i) => {
      const [x1, z1] = outline[(i + 1) % outline.length];
      this.wall([x0, y, z0], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z0], shade(paint, 0.9), paint);
    });
    this.face(outline.map(([x, z]): Vec3 => [x, y + h, z]), top);
    this.face([...outline].reverse().map(([x, z]): Vec3 => [x, y, z]), shade(paint, 0.7));
    return this;
  }

  /** A round (or faceted) shaft standing on (x, y, z) */
  public tube(x: number, y: number, z: number, radius: number, height: number, paint: Paint, options: TubeOptions = {}): this {
    const { sides = 10, cap = true, faceted = false } = options;
    const radiusTop = options.top ?? radius;
    const color = toColor(paint);
    const foot = toColor(options.foot ?? paint);
    const groove = options.groove ? toColor(options.groove) : null;
    const slope = (radius - radiusTop) / (height || 1);
    const rim = (i: number, r: number, level: number): Vec3 => {
      const a = (i / sides) * Math.PI * 2;
      return [x + Math.sin(a) * r, level, z + Math.cos(a) * r];
    };
    for (let i = 0; i < sides; i++) {
      const side = groove && i % 2 === 1 ? groove : color;
      const sideFoot = groove && i % 2 === 1 ? shade(groove, 0.9) : foot;
      const corners: Vec3[] = [rim(i, radius, y), rim(i + 1, radius, y), rim(i + 1, radiusTop, y + height), rim(i, radiusTop, y + height)];
      const first = this.positions.length / 3;
      this.face(corners, [sideFoot, sideFoot, side, side]);
      if (faceted || groove) continue;
      // Round it off: each corner takes the direction it points in, not its side's
      const turn = new Matrix4().extractRotation(this.matrix);
      for (let k = 0; k < 4; k++) {
        const a = ((k === 0 || k === 3 ? i : i + 1) / sides) * Math.PI * 2;
        const n = this.scratch.set(Math.sin(a), slope, Math.cos(a)).normalize().applyMatrix4(turn);
        const at = (first + k) * 3;
        this.normals[at] = n.x;
        this.normals[at + 1] = n.y;
        this.normals[at + 2] = n.z;
      }
    }
    if (cap && radiusTop > 0) {
      this.face(
        Array.from({ length: sides }, (_, i) => rim(i, radiusTop, y + height)),
        options.capColor ?? shade(paint, 1.12),
      );
    }
    return this;
  }

  /** A smooth body turned about its vertical axis: [radius, height] rings, bottom up. `paint` may color each side of each band */
  public turned(x: number, y: number, z: number, rings: readonly (readonly [number, number])[], sides: number, paint: Paint | ((band: number, side: number) => Paint)): this {
    const turn = new Matrix4().extractRotation(this.matrix);
    const corner = (r: number, s: number): Vec3 => {
      const a = (s / sides) * Math.PI * 2;
      return [x + Math.sin(a) * rings[r][0], y + rings[r][1], z + Math.cos(a) * rings[r][0]];
    };
    for (let r = 0; r < rings.length - 1; r++) {
      for (let s = 0; s < sides; s++) {
        const spots = [[r, s], [r, s + 1], [r + 1, s + 1], [r + 1, s]].filter(([ring], i) => rings[ring][0] > 0 || i % 2 === 0);
        const first = this.positions.length / 3;
        this.face(spots.map(([ring, side]) => corner(ring, side)), typeof paint === 'function' ? paint(r, s) : paint);
        spots.forEach(([ring, side], k) => {
          const low = rings[Math.max(0, ring - 1)];
          const high = rings[Math.min(rings.length - 1, ring + 1)];
          const a = (side / sides) * Math.PI * 2;
          const rise = high[1] - low[1];
          const n = this.scratch.set(Math.sin(a) * rise, low[0] - high[0], Math.cos(a) * rise).normalize().applyMatrix4(turn);
          const at = (first + k) * 3;
          this.normals[at] = n.x;
          this.normals[at + 1] = n.y;
          this.normals[at + 2] = n.z;
        });
      }
    }
    return this;
  }

  public ball(x: number, y: number, z: number, radius: number, paint: Paint, sides: number = 12): this {
    const rings = Math.max(4, Math.round(sides / 2));
    return this.turned(x, y, z, Array.from({ length: rings + 1 }, (_, i): [number, number] => {
      const tilt = (i / rings) * Math.PI;
      return [i === 0 || i === rings ? 0 : Math.sin(tilt) * radius, -Math.cos(tilt) * radius];
    }), sides, paint);
  }

  /** A rough lump (rock, foliage, coal) resting at (x, y, z): a squashed ball with faces of its own */
  public lump(
    x: number,
    y: number,
    z: number,
    radius: Vec3,
    paint: Paint,
    random: () => number,
    options: { readonly rough?: number; readonly rings?: number; readonly sides?: number; readonly vary?: number } = {},
  ): this {
    const { rough = 0.18, rings = 3, sides = 6, vary: varied = 0.12 } = options;
    const base = toColor(paint);
    const rows: Vec3[][] = [];
    for (let r = 0; r <= rings; r++) {
      const tilt = (r / rings) * Math.PI;
      const row: Vec3[] = [];
      for (let s = 0; s < sides; s++) {
        const a = ((s + (r % 2) * 0.5) / sides) * Math.PI * 2;
        const bump = 1 + (random() * 2 - 1) * rough;
        const flat = Math.sin(tilt) * bump;
        row.push([x + Math.sin(a) * flat * radius[0], y - Math.cos(tilt) * bump * radius[1], z + Math.cos(a) * flat * radius[2]]);
      }
      rows.push(row);
    }
    const poleLow: Vec3 = [x, y - radius[1], z];
    const poleHigh: Vec3 = [x, y + radius[1], z];
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < sides; s++) {
        const t = (s + 1) % sides;
        const light = 0.86 + (0.24 * (r + 0.5)) / rings;
        const tone = () => vary(shade(base, light), random, varied);
        const odd = r % 2 === 1;
        if (r === 0) this.face([poleLow, rows[1][t], rows[1][s]], tone());
        else if (r === rings - 1) this.face([rows[r][s], rows[r][t], poleHigh], tone());
        else {
          const [a, b, c, d] = [rows[r][s], rows[r][t], rows[r + 1][t], rows[r + 1][s]];
          if (odd) {
            this.face([a, b, d], tone());
            this.face([b, c, d], tone());
          } else {
            this.face([a, b, c], tone());
            this.face([a, c, d], tone());
          }
        }
      }
    }
    return this;
  }

  /** A bent tube through some points, thinner toward its end: roots, vines, ropes, horns */
  public cord(points: readonly Vec3[], radius: number, paint: Paint, options: { readonly end?: number; readonly sides?: number } = {}): this {
    const { end = radius, sides = 5 } = options;
    const along = new Vector3();
    const side = new Vector3();
    const up = new Vector3();
    const rims = points.map((p, i) => {
      const from = points[Math.max(0, i - 1)];
      const to = points[Math.min(points.length - 1, i + 1)];
      along.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
      side.set(0, 1, 0).cross(along);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      up.copy(along).cross(side);
      const r = radius + ((end - radius) * i) / (points.length - 1);
      return Array.from({ length: sides }, (_, s): Vec3 => {
        const a = (s / sides) * Math.PI * 2;
        const c = Math.cos(a) * r;
        const u = Math.sin(a) * r;
        return [p[0] + side.x * c + up.x * u, p[1] + side.y * c + up.y * u, p[2] + side.z * c + up.z * u];
      });
    });
    for (let i = 0; i < rims.length - 1; i++) {
      for (let s = 0; s < sides; s++) {
        const t = (s + 1) % sides;
        // The upper sides catch the light
        const light = 0.82 + 0.3 * Math.max(0, Math.sin(((s + 0.5) / sides) * Math.PI * 2));
        this.face([rims[i][s], rims[i][t], rims[i + 1][t], rims[i + 1][s]], shade(paint, light));
      }
    }
    return this;
  }

  /** Bakes the light of nearby fires into everything drawn so far: brighter where it is close and faces them */
  public lightUp(lights: readonly LightSource[]): this {
    const { positions: p, normals: n, colors: c, scratch } = this;
    // One stretch of corners after another: they were drawn together, so only a few of the fires are near them
    const stretch = 64 * 3;
    const box = new Box3();
    for (let from = 0; from < p.length; from += stretch) {
      const to = Math.min(from + stretch, p.length);
      box.makeEmpty();
      for (let i = from; i < to; i += 3) box.expandByPoint(scratch.set(p[i], p[i + 1], p[i + 2]));
      const near = lights.filter((light) => box.distanceToPoint(scratch.set(light.x, light.y, light.z)) < light.reach);
      if (near.length === 0) continue;
      for (let i = from; i < to; i += 3) {
        let r = 1;
        let g = 1;
        let b = 1;
        for (const light of near) {
          const dx = light.x - p[i];
          const dy = light.y - p[i + 1];
          const dz = light.z - p[i + 2];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= light.reach * light.reach) continue;
          const d = Math.sqrt(d2) + 1e-6;
          const facing = Math.max(0, (dx * n[i] + dy * n[i + 1] + dz * n[i + 2]) / d);
          const s = (1 - d / light.reach) ** 2 * (0.25 + 0.75 * facing) * light.strength;
          r += light.color.r * s;
          g += light.color.g * s;
          b += light.color.b * s;
        }
        c[i] *= r;
        c[i + 1] *= g;
        c[i + 2] *= b;
      }
    }
    return this;
  }

  /** The finished mesh: an empty one if nothing was drawn */
  public build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    if (this.sway.some((s) => s !== 0)) geometry.setAttribute('sway', new Float32BufferAttribute(this.sway, 1));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/**
 * Flat marks on the ground (y up) with an opacity on every corner: lines, zones, rings and pools of
 * light. Drawn in the order they are added.
 */
export class GroundBatch {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  private vertex(x: number, y: number, z: number, color: Color, alpha: number): number {
    this.positions.push(x, y, z);
    this.colors.push(color.r, color.g, color.b, alpha);
    return this.positions.length / 3 - 1;
  }

  /** A rectangle around (x, z), `w` wide and `d` deep */
  public rect(x: number, z: number, w: number, d: number, y: number, paint: Paint, alpha: number = 1): this {
    return this.quad([x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2], y, paint, [alpha, alpha, alpha, alpha]);
  }

  /** Any quad, given as [x, z] corners counter-clockwise from above, with an opacity per corner */
  public quad(
    a: readonly [number, number],
    b: readonly [number, number],
    c: readonly [number, number],
    d: readonly [number, number],
    y: number,
    paint: Paint,
    alpha: readonly [number, number, number, number],
  ): this {
    const color = toColor(paint);
    const first = this.vertex(a[0], y, a[1], color, alpha[0]);
    this.vertex(b[0], y, b[1], color, alpha[1]);
    this.vertex(c[0], y, c[1], color, alpha[2]);
    this.vertex(d[0], y, d[1], color, alpha[3]);
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    return this;
  }

  /** Light lying along a path, strongest on it and fading out `reach` to both sides */
  public glowPath(points: readonly (readonly [number, number])[], reach: number, y: number, paint: Paint, strength: number): this {
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, az] = points[i];
      const [bx, bz] = points[i + 1];
      const length = Math.hypot(bx - ax, bz - az) || 1;
      const ox = (-(bz - az) / length) * reach;
      const oz = ((bx - ax) / length) * reach;
      this.quad([ax + ox, az + oz], [bx + ox, bz + oz], [bx, bz], [ax, az], y, paint, [0, 0, strength, strength]);
      this.quad([ax, az], [bx, bz], [bx - ox, bz - oz], [ax - ox, az - oz], y, paint, [strength, strength, 0, 0]);
    }
    return this;
  }

  /** A ring (inner 0 = a disc) that can fade from its inner to its outer edge */
  public ring(
    x: number,
    z: number,
    inner: number,
    outer: number,
    y: number,
    paint: Paint,
    alphaInner: number = 1,
    alphaOuter: number = alphaInner,
    segments: number = 48,
  ): this {
    const color = toColor(paint);
    const first = this.positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const s = Math.sin(a);
      const c = Math.cos(a);
      this.vertex(x + s * inner, y, z + c * inner, color, alphaInner);
      this.vertex(x + s * outer, y, z + c * outer, color, alphaOuter);
    }
    for (let i = 0; i < segments; i++) {
      const k = first + i * 2;
      this.indices.push(k, k + 1, k + 3, k, k + 3, k + 2);
    }
    return this;
  }

  public build(): BufferGeometry {
    const count = this.positions.length / 3;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(Array.from({ length: count * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 4));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}
