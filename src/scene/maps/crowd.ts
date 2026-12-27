import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import type { MapCrowdTheme } from '../../engine/maps';
import type { Seat } from './arenaKit';
import { createRandom } from './arenaLayout';
import { lightAt, type LightSource } from './geometryBatch';

/** What a corner of the spectator model is painted with (the shader looks its color up per spectator) */
const CLOTH = 0;
const SKIN = 1;
const HAIR = 2;
const HORN = 3;
const EYE = 4;

const HAIR_COLORS = ['#2b1d16', '#4a2f1d', '#7a5230', '#171313', '#b9a184', '#8a4a26', '#d8b26a'];

/** A cross-section of a body part: an ellipse around (x, y, z) */
interface Ring {
  readonly y: number;
  readonly rx: number;
  readonly rz?: number;
  readonly x?: number;
  readonly z?: number;
  /** How far along an arm it is: 0 at the shoulder, 1 (right) or -1 (left) at the hand */
  readonly limb?: number;
}

/**
 * One spectator, about 0.9 high: a robe, a big round head, two arms and a pair of horns only the
 * underworld shows. Few enough triangles for a full amphitheater. `part` tells the shader what each
 * corner is, `limb` which arm it belongs to and how far along it.
 */
export function createSpectatorGeometry(): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const parts: number[] = [];
  const limbs: number[] = [];
  const indices: number[] = [];

  const corner = (x: number, y: number, z: number, nx: number, ny: number, nz: number, part: number, limb: number = 0): number => {
    const n = Math.hypot(nx, ny, nz) || 1;
    positions.push(x, y, z);
    normals.push(nx / n, ny / n, nz / n);
    parts.push(part);
    limbs.push(limb);
    return parts.length - 1;
  };

  /** A smooth skin over some rings, bottom up; `paint` says what each side of each band is */
  const shell = (rings: readonly Ring[], sides: number, paint: (band: number, side: number) => number) => {
    const made = new Map<string, number>();
    const at = (r: number, s: number, part: number): number => {
      const key = `${r}|${s % sides}|${part}`;
      const known = made.get(key);
      if (known !== undefined) return known;
      const ring = rings[r];
      const low = rings[Math.max(0, r - 1)];
      const high = rings[Math.min(rings.length - 1, r + 1)];
      const a = (s / sides) * Math.PI * 2;
      const rise = Math.abs(high.y - low.y);
      const rz = ring.rz ?? ring.rx;
      const index = corner(
        (ring.x ?? 0) + Math.sin(a) * ring.rx,
        ring.y,
        (ring.z ?? 0) + Math.cos(a) * rz,
        Math.sin(a) * rise,
        low.rx - high.rx,
        Math.cos(a) * rise,
        part,
        ring.limb,
      );
      made.set(key, index);
      return index;
    };
    for (let r = 0; r < rings.length - 1; r++) {
      for (let s = 0; s < sides; s++) {
        const part = paint(r, s);
        const [a, b, c, d] = [at(r, s, part), at(r, s + 1, part), at(r + 1, s + 1, part), at(r + 1, s, part)];
        if (rings[r].rx > 0) indices.push(a, b, c);
        if (rings[r + 1].rx > 0) indices.push(a, c, d);
      }
    }
  };

  // Robe
  shell([{ y: 0, rx: 0.2, rz: 0.17 }, { y: 0.27, rx: 0.205, rz: 0.16 }, { y: 0.44, rx: 0.1 }], 6, () => CLOTH);
  // Head: the front half is its face (local +z looks at the court), hair on top and behind
  const isFace = (side: number) => side < 2 || side > 5;
  shell(
    [{ y: 0.41, rx: 0.11 }, { y: 0.52, rx: 0.215 }, { y: 0.67, rx: 0.235 }, { y: 0.8, rx: 0.185 }, { y: 0.87, rx: 0.09 }, { y: 0.89, rx: 0 }],
    8,
    (band, side) => (band < 2 && isFace(side) ? SKIN : HAIR),
  );
  for (const side of [-1, 1]) {
    // Arms hang from the shoulders; the shader lifts them
    const arm: Ring[] = [
      { x: side * 0.17, y: 0.4, rx: 0.06, limb: 0 },
      { x: side * 0.245, y: 0.25, rx: 0.058, limb: side * 0.5 },
      { x: side * 0.265, y: 0.1, rx: 0.055, z: 0.03, limb: side },
      { x: side * 0.265, y: 0.06, rx: 0, z: 0.03, limb: side },
    ];
    // Rings go bottom up
    shell([...arm].reverse(), 4, (band) => (band < 2 ? SKIN : CLOTH));
    const eye = [
      [-0.026, -0.042],
      [0.026, -0.042],
      [0.026, 0.042],
      [-0.026, 0.042],
    ].map(([x, y]) => corner(side * 0.085 + x, 0.59 + y, 0.225, 0, 0, 1, EYE));
    indices.push(eye[0], eye[1], eye[2], eye[0], eye[2], eye[3]);
    shell([{ x: side * 0.14, y: 0.74, rx: 0.055 }, { x: side * 0.27, y: 0.98, rx: 0, z: 0.03 }], 3, () => HORN);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('part', new Float32BufferAttribute(parts, 1));
  geometry.setAttribute('limb', new Float32BufferAttribute(limbs, 1));
  geometry.setIndex(indices);
  return geometry;
}

/** Per spectator: how it looks and moves (see createCrowdMaterial) */
export interface CrowdLooks {
  readonly cloth: Float32Array;
  readonly skin: Float32Array;
  readonly hair: Float32Array;
  /** x: when it moves, y: how much it cheers (0 sits still), z: 1 with horns */
  readonly mood: Float32Array;
  readonly scale: Float32Array;
}

/** How lively each kind of crowd is, and how big its people are */
const STYLES: Record<MapCrowdTheme['style'], { readonly cheer: number; readonly horns: number; readonly size: readonly [number, number]; readonly bones: number }> = {
  cheering: { cheer: 1, horns: 0, size: [1.12, 1.32], bones: 0 },
  torchlit: { cheer: 0.8, horns: 0, size: [1.12, 1.32], bones: 0 },
  scattered: { cheer: 0.3, horns: 0, size: [1.12, 1.3], bones: 0.38 },
  noble: { cheer: 0.85, horns: 0, size: [1.12, 1.3], bones: 0 },
  underworld: { cheer: 1, horns: 0.88, size: [1.18, 1.52], bones: 0.1 },
};

/** Dresses the crowd: every spectator gets a look of its own from the arena's colors, lit by the fires near it */
export function dressCrowd(seats: readonly Seat[], theme: MapCrowdTheme, lights: readonly LightSource[]): CrowdLooks {
  const random = createRandom(seats.length * 7919 + theme.palette.length);
  const style = STYLES[theme.style];
  const count = seats.length;
  const looks: CrowdLooks = {
    cloth: new Float32Array(count * 3),
    skin: new Float32Array(count * 3),
    hair: new Float32Array(count * 3),
    mood: new Float32Array(count * 3),
    scale: new Float32Array(count),
  };
  const color = new Color();
  const light = new Color();
  const pick = (from: readonly string[]) => from[Math.floor(random() * from.length)];
  seats.forEach((seat, i) => {
    lightAt(lights, seat.x, seat.y + 0.6, seat.z, light);
    const bony = random() < style.bones;
    const cloth = pick(theme.palette);
    color.set(bony ? '#cfc5a8' : cloth).multiplyScalar(0.86 + random() * 0.28).multiply(light).toArray(looks.cloth, i * 3);
    color.set(bony ? '#efe7d0' : pick(theme.skin)).multiplyScalar(0.92 + random() * 0.16).multiply(light).toArray(looks.skin, i * 3);
    // The underworld is bald, and a few in any crowd wear a hood
    const hooded = random() < 0.12;
    if (bony) color.set('#e2d8bc').multiply(light);
    else if (theme.style === 'underworld') color.fromArray(looks.skin, i * 3).multiplyScalar(0.8);
    else color.set(hooded ? cloth : pick(HAIR_COLORS)).multiply(light);
    color.toArray(looks.hair, i * 3);
    looks.mood[i * 3] = random() * Math.PI * 2;
    looks.mood[i * 3 + 1] = random() < 0.16 ? 0 : style.cheer * (0.35 + random() * 0.65);
    looks.mood[i * 3 + 2] = !bony && random() < style.horns ? 1 : 0;
    looks.scale[i] = style.size[0] + random() * (style.size[1] - style.size[0]);
  });
  return looks;
}
