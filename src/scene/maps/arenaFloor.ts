import { CanvasTexture, SRGBColorSpace } from 'three';
import type { ArenaKit } from './arenaKit';
import { createRandom } from './arenaLayout';

/** Paints an arena's floor. The context is set up in world units: (x, z) as on the court, lengths in meters */
export type FloorPainter = (floor: FloorCanvas) => void;

/** Lines, zones and rings are not painted here (courtMarks.ts), so finer looks no better: 62 took the GPU 2.5 times as long */
const PIXELS_PER_UNIT = 48;
/** The floor reaches this far under the arena wall */
const UNDER_WALL = 0.5;

/** Half the size of the floor: everything inside the arena wall */
export function floorHalfSize(kit: ArenaKit): { readonly x: number; readonly z: number } {
  const { oval } = kit.layout;
  return { x: oval.halfWidth + UNDER_WALL, z: oval.halfLength + UNDER_WALL };
}

/** Brushes for the floor painters. Its dice are its own: a floor never changes what is built on it */
export class FloorCanvas {
  public readonly g: CanvasRenderingContext2D;
  public readonly kit: ArenaKit;
  public readonly random = createRandom(9241);
  public readonly halfX: number;
  public readonly halfZ: number;

  constructor(g: CanvasRenderingContext2D, kit: ArenaKit) {
    this.g = g;
    this.kit = kit;
    const half = floorHalfSize(kit);
    this.halfX = half.x;
    this.halfZ = half.z;
    g.setTransform(g.canvas.width / (2 * half.x), 0, 0, g.canvas.height / (2 * half.z), g.canvas.width / 2, g.canvas.height / 2);
    g.lineCap = 'round';
    g.lineJoin = 'round';
  }

  public between(from: number, to: number): number {
    return from + this.random() * (to - from);
  }

  public pick<T>(from: readonly T[]): T {
    return from[Math.floor(this.random() * from.length)];
  }

  public fill(color: string): void {
    this.g.fillStyle = color;
    this.g.fillRect(-this.halfX, -this.halfZ, this.halfX * 2, this.halfZ * 2);
  }

  /** Draws only on the playable court */
  public onCourt(paint: (halfWidth: number, halfLength: number) => void): void {
    const { halfWidth, halfLength } = this.kit.layout.bounds;
    this.g.save();
    this.g.beginPath();
    this.g.rect(-halfWidth, -halfLength, halfWidth * 2, halfLength * 2);
    this.g.clip();
    paint(halfWidth, halfLength);
    this.g.restore();
  }

  /** A soft patch: round, or squashed to `flat` of its depth and turned by `angle` */
  public patch(x: number, z: number, radius: number, color: string, alpha: number, flat: number = 1, angle: number = 0): void {
    const { g } = this;
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, radius);
    fade.addColorStop(0, color);
    fade.addColorStop(1, `${color}00`);
    g.save();
    g.translate(x, z);
    g.rotate(angle);
    g.scale(1, flat);
    g.globalAlpha = alpha;
    g.fillStyle = fade;
    g.fillRect(-radius, -radius, radius * 2, radius * 2);
    g.restore();
  }

  /** Long soft sweeps, as wind and feet leave them in sand */
  public sweeps(count: number, halfX: number, halfZ: number, colors: readonly string[], alpha: number): void {
    for (let i = 0; i < count; i++) {
      const length = this.between(0.9, 2.6);
      this.patch(this.between(-halfX, halfX), this.between(-halfZ, halfZ), length, this.pick(colors), alpha * this.between(0.4, 1), this.between(0.1, 0.24), this.between(-0.35, 0.35));
    }
  }

  /** Small stones, each with its shadow */
  public pebbles(count: number, halfX: number, halfZ: number, size: readonly [number, number], colors: readonly string[], alpha: number): void {
    const { g } = this;
    for (let i = 0; i < count; i++) {
      const x = this.between(-halfX, halfX);
      const z = this.between(-halfZ, halfZ);
      const r = this.between(...size);
      const turn = this.between(0, Math.PI);
      g.globalAlpha = alpha * 0.55;
      g.fillStyle = '#2a1a0c';
      g.beginPath();
      g.ellipse(x + r * 0.35, z + r * 0.35, r * 1.1, r * 0.8, turn, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = alpha;
      g.fillStyle = this.pick(colors);
      g.beginPath();
      g.ellipse(x, z, r, r * 0.72, turn, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  /** Many soft patches over an area */
  public patches(count: number, halfX: number, halfZ: number, radius: readonly [number, number], colors: readonly string[], alpha: number): void {
    for (let i = 0; i < count; i++) {
      this.patch(this.between(-halfX, halfX), this.between(-halfZ, halfZ), this.between(...radius), this.pick(colors), alpha * this.between(0.5, 1));
    }
  }

  public stroke(points: readonly (readonly [number, number])[], width: number, color: string, alpha: number): void {
    const { g } = this;
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    points.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    g.stroke();
    g.globalAlpha = 1;
  }

  /** A crack wandering off from a spot */
  public crack(x: number, z: number, angle: number, length: number, width: number, color: string, alpha: number): void {
    const steps = Math.max(3, Math.round(length / 0.22));
    const points: [number, number][] = [[x, z]];
    let a = angle;
    for (let i = 0; i < steps; i++) {
      a += this.between(-0.65, 0.65);
      x += Math.cos(a) * (length / steps);
      z += Math.sin(a) * (length / steps);
      points.push([x, z]);
      if (i > 0 && this.random() < 0.18) this.crack(x, z, a + this.pick([-1, 1]) * this.between(0.5, 1.1), length * 0.35, width * 0.7, color, alpha);
    }
    this.stroke(points, width, color, alpha);
  }

  /** Fine grain over everything painted so far */
  public grain(strength: number): void {
    const { g } = this;
    const size = 192;
    const tile = document.createElement('canvas');
    tile.width = size;
    tile.height = size;
    const t = tile.getContext('2d');
    if (!t) return;
    const pixels = t.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const tone = this.random() < 0.5 ? 0 : 255;
      pixels.data[i * 4] = tone;
      pixels.data[i * 4 + 1] = tone;
      pixels.data[i * 4 + 2] = tone;
      pixels.data[i * 4 + 3] = this.random() ** 2 * 255 * strength;
    }
    t.putImageData(pixels, 0, 0);
    const pattern = g.createPattern(tile, 'repeat');
    if (!pattern) return;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = pattern;
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    // And once more, coarser
    g.globalAlpha = 0.4;
    g.setTransform(1.9, 0, 0, 1.9, 0, 0);
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    g.restore();
  }

  /** The dark where the floor meets the arena wall and the low walls round the court */
  public shadeEdges(color: string, strength: number): void {
    const { g, kit } = this;
    const { oval, bounds, sideWallX, endWallZ } = kit.layout;
    g.save();
    g.strokeStyle = color;
    for (const width of [2.6, 1.7, 0.9, 0.4]) {
      g.globalAlpha = strength * 0.3;
      g.lineWidth = width;
      g.beginPath();
      for (let i = 0; i <= 160; i++) {
        const p = oval.at(i / 160);
        if (i) g.lineTo(p.x, p.z);
        else g.moveTo(p.x, p.z);
      }
      g.stroke();
      // Outside the low walls only: the court itself stays clear
      g.beginPath();
      g.rect(-this.halfX, -this.halfZ, this.halfX * 2, this.halfZ * 2);
      g.rect(-bounds.halfWidth, -bounds.halfLength, bounds.halfWidth * 2, bounds.halfLength * 2);
      g.save();
      g.clip('evenodd');
      g.strokeRect(-sideWallX, -endWallZ, sideWallX * 2, endWallZ * 2);
      g.restore();
    }
    g.restore();
    this.onCourt((hw, hl) => {
      for (const width of [0.7, 0.3]) {
        g.globalAlpha = strength * 0.26;
        g.strokeStyle = color;
        g.lineWidth = width;
        g.strokeRect(-hw, -hl, hw * 2, hl * 2);
      }
      g.globalAlpha = 1;
    });
  }

  /** Stones side by side: corners of a grid, each nudged by up to `uneven` of its size. `stone` colors one, or leaves a gap (null) */
  public stones(
    area: { readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number },
    size: number,
    joint: number,
    stone: (x: number, z: number) => { readonly color: string; readonly alpha: number } | null,
    edges: { readonly light: string; readonly dark: string; readonly alpha: number },
    uneven: number = 0.24,
  ): void {
    const { g } = this;
    const columns = Math.ceil((area.x1 - area.x0) / size);
    const rows = Math.ceil((area.z1 - area.z0) / size);
    const nudge = Array.from({ length: (columns + 1) * (rows + 1) }, () => [this.between(-uneven, uneven) * size, this.between(-uneven, uneven) * size]);
    const at = (c: number, r: number): [number, number] => {
      const n = nudge[r * (columns + 1) + c];
      return [area.x0 + c * size + n[0], area.z0 + r * size + n[1]];
    };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const corners = [at(c, r), at(c + 1, r), at(c + 1, r + 1), at(c, r + 1)];
        const mx = corners.reduce((sum, p) => sum + p[0], 0) / 4;
        const mz = corners.reduce((sum, p) => sum + p[1], 0) / 4;
        const look = stone(mx, mz);
        if (!look) continue;
        // Pull the corners in a little: the joint
        const inset = corners.map(([x, z]): [number, number] => {
          const d = Math.hypot(x - mx, z - mz) || 1;
          return [x - ((x - mx) / d) * joint, z - ((z - mz) / d) * joint];
        });
        g.globalAlpha = look.alpha;
        g.fillStyle = look.color;
        g.beginPath();
        inset.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
        g.closePath();
        g.fill();
        // Light on the far edges, shade on the near ones
        this.stroke([inset[3], inset[0], inset[1]], 0.03, edges.light, look.alpha * edges.alpha);
        this.stroke([inset[1], inset[2], inset[3]], 0.04, edges.dark, look.alpha * edges.alpha);
      }
    }
    g.globalAlpha = 1;
  }
}

/** The painted floor as a texture, or null without a browser (tests build arenas in Node) */
export function createFloorTexture(kit: ArenaKit, paint: FloorPainter): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const half = floorHalfSize(kit);
  canvas.width = Math.round(half.x * 2 * PIXELS_PER_UNIT);
  canvas.height = Math.round(half.z * 2 * PIXELS_PER_UNIT);
  const g = canvas.getContext('2d');
  if (!g) return null;
  const floor = new FloorCanvas(g, kit);
  paint(floor);
  for (const [x, z, radius] of kit.shadows) floor.patch(x, z, radius, '#140a06', 0.55);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
