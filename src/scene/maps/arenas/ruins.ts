import type { ArenaDesign } from '../arenaDesign';
import { SIDES, type ArenaKit } from '../arenaKit';
import { facingCourt, FIRST_ROW, SEAT_DEPTH, SEAT_RISE, SEAT_ROWS } from '../arenaLayout';
import { buildCorners, buildCourtFrame, buildDivider } from '../courtFrame';
import { shade, vary, type Vec3 } from '../geometryBatch';
import { brokenColumn, bush, column, columnDrum, gate, grass, ivy, moss, pedestal, rock, root, statue, tree } from '../parts';
import { buildClouds, buildHills, buildSky } from '../sky';
import { buildGallery, buildStands, endStairs, seatCrowd } from '../stands';

const AISLES = [0.09, 0.165, 0.25, 0.335, 0.41, 0.59, 0.665, 0.75, 0.835, 0.91];
const GREENS = ['#7f9f4a', '#5f8238', '#97b45c', '#4e6f30'];
const MOSS = ['#7c9148', '#8fa556', '#677f3c'];
const BARK = '#6b543c';
const COLUMN = { radius: 0.31, paint: '#b9b095', groove: '#8d8468', light: '#d2caaf' };
const BAYS = 40;

/** Where ivy hangs over the arena wall [place on the oval, width, length] */
const IVY: readonly (readonly [number, number, number])[] = [
  [0.028, 1.5, 1.7], [0.07, 1.1, 2.1], [0.13, 2, 1.5], [0.19, 1.3, 2.3], [0.235, 1, 1.4], [0.29, 1.9, 1.9], [0.36, 1.3, 2.3], [0.43, 1.6, 1.5], [0.474, 1.2, 2],
  [0.528, 1.5, 1.7], [0.57, 1.1, 2.1], [0.63, 2, 1.5], [0.69, 1.3, 2.3], [0.735, 1, 1.4], [0.79, 1.9, 1.9], [0.86, 1.3, 2.3], [0.93, 1.6, 1.5], [0.974, 1.2, 2],
];
const ROOTS = [0.052, 0.155, 0.215, 0.315, 0.4, 0.455, 0.552, 0.655, 0.715, 0.815, 0.9, 0.955];

/** How much of an arch of the gallery is left: whole ones in small groups, stumps between them */
function standing(kit: ArenaKit, index: number): number {
  const half = index % (BAYS / 2);
  if ([4, 5, 6, 9, 10, 14, 15, 16].includes(half)) return 1;
  const left = kit.random();
  return left < 0.18 ? 0 : 0.12 + left * 0.62;
}

/** Above the gate: a fallen temple, and what is left of the god it was built for */
function buildShrine(kit: ArenaKit): void {
  const { end, random, layout, theme } = kit;
  const { stone, stoneLight, stoneDark } = theme.architecture;
  const base = layout.wallHeight + 0.34;
  end.at(0, 0, -layout.oval.halfLength, 0, () => {
    end.box(0, base - 0.4, -2.3, 5.2, 1.06, 3.6, stone, { foot: shade(stoneDark, 1.1), top: stoneLight });
    end.box(0, base + 0.66, -2.5, 4.5, 0.22, 3, stoneLight, { bevel: 0.05 });
    const floor = base + 0.88;
    for (const [x, height] of [[-1.9, 3.2], [-0.95, 0], [1.05, 1.25], [1.95, 2.3]] as const) {
      if (height > 3) end.at(x, floor, -1.9, 0, () => column(end, { height, ...COLUMN, radius: 0.27 }));
      else if (height > 0) end.at(x, floor, -1.9, 0, () => brokenColumn(end, { height, ...COLUMN, radius: 0.27 }, random));
    }
    end.at(-1.9, floor, -3.5, 0, () => column(end, { height: 3.2, ...COLUMN, radius: 0.27 }));
    // The last piece of the roof beam
    end.box(-1.9, floor + 3.2, -2.7, 0.86, 0.42, 2.5, stoneLight, { bevel: 0.04, bottom: true });
    end.box(-1.52, floor + 3.24, -1.9, 1.3, 0.34, 0.62, stone, { bevel: 0.05, bottom: true, taper: 0.94 });
    end.at(-1.7, floor + 3.6, -1.5, 0, () => ivy(end, 1.5, 1.9, GREENS, random));
    end.at(0.12, floor, -2.6, 0, () => {
      const top = pedestal(end, 1.25, 0.72, stone, stoneLight);
      end.at(0, top, 0, 0.12, () => statue(end, '#c4bca2', { headless: true }), 1.5);
      moss(end, 0.1, top, 0.52, 0.34, MOSS[0], random);
      end.at(0.1, 0.62, 0.66, 0, () => ivy(end, 1, 0.62, GREENS, random));
    });
    end.at(1.2, floor + 0.02, -0.98, 0.5, () => columnDrum(end, 0.85, 0.26, COLUMN.paint, COLUMN.groove, COLUMN.light));
    for (const [x, z, size] of [[-0.75, -1.2, 0.34], [2.15, -1.05, 0.3], [-2.3, -0.9, 0.26]] as const) bush(end, x, floor, z, size, GREENS, random);
    end.at(-1.3, base + 0.62, -0.46, 0, () => ivy(end, 1.7, 1, GREENS, random));
    end.at(1.4, base + 0.62, -0.46, 0, () => ivy(end, 1.3, 1.3, GREENS, random));
  });
}

/** A crack from the top row down to the parapet, over seats and steps alike */
function crackDown(kit: ArenaKit, u: number): void {
  const { oval, wallHeight } = kit.layout;
  let at = u;
  const next = () => (at += ((kit.random() - 0.5) * 1.5) / oval.length);
  const spot = (place: number, offset: number, y: number): Vec3 => {
    const p = oval.at(place, offset);
    return [p.x, y, p.z];
  };
  const dark = '#453e30';
  for (let row = SEAT_ROWS - 1; row >= 0; row--) {
    const wide = ((0.1 + kit.random() * 0.2) * 0.5) / oval.length;
    const y = wallHeight + row * SEAT_RISE;
    const from = FIRST_ROW + row * SEAT_DEPTH;
    const a = at;
    const b = next();
    kit.stone.facing([0, 1, 0], [spot(a - wide, from + SEAT_DEPTH, y + 0.012), spot(a + wide, from + SEAT_DEPTH, y + 0.012), spot(b + wide * 0.7, from, y + 0.012), spot(b - wide * 0.7, from, y + 0.012)], dark);
    if (row === 0) break;
    const p = oval.at(b, from);
    kit.stone.facing([-p.nx, 0, -p.nz], [spot(b - wide, from - 0.012, y - SEAT_RISE), spot(b + wide, from - 0.012, y - SEAT_RISE), spot(b + wide * 0.8, from - 0.012, y), spot(b - wide * 0.8, from - 0.012, y)], dark);
  }
}

/** Moss, grass, rubble and cracks all over the seats */
function overgrow(kit: ArenaKit): void {
  const { stone, random, layout } = kit;
  const { oval, wallHeight, galleryOffset, standsHeight } = layout;
  const { stone: gray, stoneLight } = kit.theme.architecture;
  for (let i = 0; i < 150; i++) {
    const row = Math.floor(random() * (SEAT_ROWS + 1));
    const offset = row === SEAT_ROWS ? FIRST_ROW + SEAT_ROWS * SEAT_DEPTH + random() * (galleryOffset - 5.6) : FIRST_ROW + (row + 0.2 + random() * 0.7) * SEAT_DEPTH;
    const p = oval.at(random(), offset);
    const y = wallHeight + row * SEAT_RISE;
    if (random() < 0.6) moss(stone, p.x, y, p.z, 0.2 + random() * 0.36, MOSS[i % MOSS.length], random);
    if (random() < 0.6) grass(stone, p.x + 0.1, y, p.z, 0.2 + random() * 0.24, GREENS, random);
    if (random() < 0.24) stone.at(p.x, y, p.z, random() * 3, () => stone.box(0, 0, 0, 0.3 + random() * 0.4, 0.16 + random() * 0.22, 0.26 + random() * 0.2, vary(gray, random, 0.14), { taper: 0.8, top: stoneLight }));
  }
  for (let i = 0; i < 46; i++) {
    const p = oval.at(random(), 0.1 + random() * 0.2);
    moss(stone, p.x, wallHeight + 0.34, p.z, 0.15 + random() * 0.2, MOSS[i % MOSS.length], random);
  }
  for (const u of [0.062, 0.2, 0.37, 0.545, 0.7, 0.87]) crackDown(kit, u);
  // A bush here and there has taken over a whole place
  for (const u of [0.11, 0.225, 0.3, 0.455, 0.61, 0.725, 0.8, 0.955]) {
    const row = 1 + Math.floor(random() * 4);
    const p = oval.at(u, FIRST_ROW + (row + 0.6) * SEAT_DEPTH);
    bush(stone, p.x, wallHeight + row * SEAT_RISE, p.z, 0.44 + random() * 0.2, GREENS, random);
  }
  // The forest behind it all
  for (let i = 0; i < 30; i++) {
    const p = oval.at((i + random() * 0.7) / 30, galleryOffset + 1.8 + random() * 2.6);
    stone.at(p.x, standsHeight - 2.2, p.z, random() * 3, () => tree(stone, 5 + random() * 2.4, GREENS, BARK, random));
  }
}

/** What stands and lies on the arena floor, between the low walls and the arena wall */
function buildFloorRuins(kit: ArenaKit): void {
  const { stone, random, layout, theme, shadows } = kit;
  const { bounds, oval } = layout;
  const { stone: gray, stoneLight } = theme.architecture;
  // The same from both teams' sides: whatever stands at (x, z) stands at (-x, -z) as well
  for (const turn of [1, -1]) {
    const spot = (sideX: number, share: number): [number, number] => {
      const z = -bounds.halfLength * share;
      const x = sideX * Math.min(bounds.halfWidth + 1.66, oval.halfWidthAt(z) - 0.66);
      return [x * turn, z * turn];
    };
    const [sx, sz] = spot(-1, 0.34);
    // Looking across the court
    stone.at(sx, 0, sz, (turn * Math.PI) / 2, () => {
      const top = pedestal(stone, 0.92, 1, gray, stoneLight);
      stone.at(0, top, 0, 0, () => statue(stone, '#c0b89e', { spear: turn > 0 ? '#9a917a' : undefined, mirror: turn < 0 }), 1.15);
      moss(stone, 0.2, top, 0.3, 0.26, MOSS[1], random);
      stone.at(0.1, 0.86, 0.58, 0, () => ivy(stone, 0.9, 0.85, GREENS, random));
    });
    shadows.push([sx, sz, 1.15]);
    const [ax, az] = spot(1, 0.5);
    stone.at(ax, 0, az, 0, () => brokenColumn(stone, { height: 2.3, ...COLUMN }, random));
    stone.at(ax, 1.9, az + 0.33, 0, () => ivy(stone, 0.55, 1.6, GREENS, random));
    const [bx, bz] = spot(-1, 0.86);
    stone.at(bx, 0, bz, 0, () => brokenColumn(stone, { height: 3.1, ...COLUMN }, random));
    const [cx, cz] = spot(1, 0.93);
    stone.at(cx, 0, cz, 0, () => brokenColumn(stone, { height: 1.1, ...COLUMN }, random));
    const [dx, dz] = spot(1, 0.7);
    stone.at(dx, 0, dz, 0.7, () => columnDrum(stone, 1.1, 0.33, COLUMN.paint, COLUMN.groove, COLUMN.light));
    for (const [x, z, r] of [[ax, az, 1], [bx, bz, 1.05], [cx, cz, 1], [dx, dz, 0.95]]) shadows.push([x, z, r]);
    for (const [sideX, share, size] of [[1, 0.16, 0.42], [-1, 0.6, 0.36], [1, 0.32, 0.3], [-1, 0.06, 0.3]] as const) {
      const [x, z] = spot(sideX, share);
      bush(stone, x + sideX * turn * 0.3, 0, z, size, GREENS, random);
      shadows.push([x + sideX * turn * 0.3, z, size * 2]);
    }
  }
  for (const sideZ of SIDES) {
    const z = sideZ * (oval.halfLength - 0.85);
    for (const [x, size] of [[-3.6, 0.42], [-2.7, 0.3], [3.2, 0.46], [2.2, 0.26]] as const) bush(stone, x * sideZ, 0, z + sideZ * 0.25, size, GREENS, random);
    stone.at(sideZ * -1.75, 0, z - sideZ * 0.7, 0.35, () => columnDrum(stone, 0.95, 0.3, COLUMN.paint, COLUMN.groove, COLUMN.light));
    shadows.push([sideZ * -1.75, z - sideZ * 0.7, 0.9]);
  }
  for (let i = 0; i < 120; i++) {
    const p = oval.at(random(), -0.2 - random() ** 2 * 1.5);
    const inside = Math.abs(p.x) < bounds.halfWidth + 1.05 && Math.abs(p.z) < bounds.halfLength + 1.05;
    if (inside) continue;
    if (random() < 0.72) grass(stone, p.x, 0, p.z, 0.24 + random() * 0.26, GREENS, random);
    else rock(stone, p.x, 0, p.z, 0.1 + random() * 0.16, gray, random);
  }
}

function build(kit: ArenaKit): void {
  const { theme, layout, stone, random } = kit;
  const { stone: gray, stoneLight: light, stoneDark: dark } = theme.architecture;
  const { oval, wallHeight, standsHeight, galleryOffset } = layout;
  const iron = '#4b4438';
  const aisles = [...endStairs(kit, 3), ...AISLES];

  buildSky(kit, theme.lighting.skyTop, theme.lighting.skyHorizon);
  buildHills(kit, ['#a8cdb4', '#8dbb90']);
  buildClouds(kit, '#ffffff', '#cfe0dc');
  buildStands(kit, { stone: gray, light, dark, seat: shade(gray, 1.04), stairs: shade(light, 0.95), aisles, vary: 0.17 });
  seatCrowd(kit, { aisles, density: theme.crowd.density, taken: (x, z) => Math.abs(z) > oval.halfLength && Math.abs(x) < 3 });
  buildGallery(kit, { stone: gray, light, dark, bays: BAYS, height: 3.9, standing: (_u, index) => standing(kit, index) });
  for (const index of [4.5, 6, 9.5, 14.5, 16, 24.5, 26, 29.5, 34.5, 36]) {
    const p = oval.at(index / BAYS, galleryOffset - 0.08);
    stone.at(p.x, standsHeight + 3.8, p.z, facingCourt(p), () => ivy(stone, 1.2, 2.6, GREENS, random));
  }
  overgrow(kit);
  buildShrine(kit);

  gate(kit, 0, -oval.halfLength + 0.02, 0, { w: 2, spring: 1.35, stone: gray, light, dark, iron, onEnd: true });
  for (const u of [0.112, 0.388, 0.612, 0.888]) {
    const p = oval.at(u);
    gate(kit, p.x, p.z, facingCourt(p), { w: 1.4, spring: 1, stone: gray, light, dark, iron });
  }
  for (const [u, w, h] of IVY) {
    const p = oval.at(u, -0.16);
    stone.at(p.x, wallHeight + 0.36, p.z, facingCourt(p), () => ivy(stone, w, h, GREENS, random));
  }
  for (const u of ROOTS) {
    const p = oval.at(u, -0.05);
    stone.at(p.x, 0, p.z, facingCourt(p), () => root(stone, wallHeight + 0.3, 1.15, BARK, random));
  }
  buildFloorRuins(kit);

  const frame = { stone: gray, light, dark, trim: '#8f8462', worn: 0.85, bevel: 0.07 };
  buildCourtFrame(kit, frame);
  buildCorners(kit, { ...frame, height: 0.92 }, (x, y, z, sideX, sideZ, scale) => {
    if (sideX * sideZ > 0) stone.at(x, y, z, 0, () => brokenColumn(stone, { height: 0.95, ...COLUMN, radius: 0.27 }, random), scale);
    else bush(stone, x, y - 0.06, z, 0.42 * scale, GREENS, random);
    stone.at(x - sideX * 0.42 * scale, y - 0.1, z, (-sideX * Math.PI) / 2, () => ivy(stone, 0.8 * scale, 0.8, GREENS, random));
  });
  buildDivider(kit, theme.divider, { post: gray, postLight: light, trim: '#7a5a38', line: '#c2a06a' });
}

export const ruinsArena: ArenaDesign = {
  build,
  halo: 0.25,
  paintFloor: (f) => {
    const { surface, surfaceAlt, surround } = f.kit.theme.court;
    const slab = { light: '#d9d1b4', dark: '#5d5540', alpha: 0.6 };
    const grays = ['#a89f84', '#b5ac90', '#9a9178', '#aba489'];
    const blades = (count: number, halfX: number, halfZ: number, alpha: number) => {
      for (let i = 0; i < count; i++) {
        const x = f.between(-halfX, halfX);
        const z = f.between(-halfZ, halfZ);
        for (let b = 0; b < 4; b++) f.stroke([[x + b * 0.04, z], [x + b * 0.04 + f.between(-0.07, 0.07), z - f.between(0.08, 0.17)]], 0.026, f.pick(['#6d8c3c', '#89a650', '#56742e']), alpha);
      }
    };
    f.fill(surround);
    f.patches(80, f.halfX, f.halfZ, [0.6, 2.2], ['#7f9048', '#a5a468', '#8a7c50', '#6f8640'], 0.5);
    f.stones({ x0: -f.halfX, z0: -f.halfZ, x1: f.halfX, z1: f.halfZ }, 0.92, 0.05, () => (f.random() < 0.42 ? { color: f.pick(grays), alpha: 0.85 } : null), slab);
    blades(420, f.halfX, f.halfZ, 0.7);
    f.onCourt((hw, hl) => {
      f.g.fillStyle = surface;
      f.g.fillRect(-hw, -hl, hw * 2, hl * 2);
      f.patches(44, hw, hl, [0.8, 2.4], ['#c6a673', '#9b7d4e', '#a99258'], 0.42);
      f.sweeps(80, hw, hl, ['#94764a', '#cfb283'], 0.34);
      // Old paving shows through toward the sides, sand has buried the middle
      f.stones({ x0: -hw - 0.3, z0: -hl - 0.3, x1: hw + 0.3, z1: hl + 0.3 }, 0.86, 0.035, (x, z) => {
        const buried = Math.sin(z * 0.85 + (x > 0 ? 1.7 : 0)) * 0.22 + Math.sin(z * 2.1 + x) * 0.1;
        return Math.abs(x) / hw > 0.66 + buried ? { color: f.pick([surfaceAlt, '#9c9176', '#877c60']), alpha: 0.62 } : null;
      }, { ...slab, alpha: 0.42 });
      for (let i = 0; i < 9; i++) f.crack(f.between(-hw, hw), f.between(-hl, hl), f.between(0, 6.3), f.between(0.8, 2), 0.028, '#5c4a2c', 0.5);
      f.pebbles(80, hw, hl, [0.016, 0.04], ['#8d8468', '#c9bd97'], 0.6);
      // Grass creeps in from the edges only
      for (let i = 0; i < 44; i++) {
        const long = f.random() < 0.6;
        const x = long ? f.pick([-1, 1]) * (hw - f.random() ** 2 * 0.9) : f.between(-hw, hw);
        const z = long ? f.between(-hl, hl) : f.pick([-1, 1]) * (hl - f.random() ** 2 * 0.7);
        f.patch(x, z, f.between(0.25, 0.6), '#7f9148', 0.5);
      }
    });
    f.shadeEdges('#2f2f16', 0.5);
    f.grain(0.11);
  },
};
