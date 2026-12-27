import type { ArenaDesign } from '../arenaDesign';
import { CORNERS, shine, SIDES, type ArenaKit } from '../arenaKit';
import { facingCourt, FIRST_ROW, SEAT_DEPTH, SEAT_RISE, SEAT_ROWS, type RingPoint } from '../arenaLayout';
import { buildCorners, buildCourtFrame, buildDivider } from '../courtFrame';
import { addLineGlow } from '../courtMarks';
import { shade, vary, type GeometryBatch, type Paint, type Vec3 } from '../geometryBatch';
import { banner, brazier, gargoyle, gate, pedestal, rock, skull, spike } from '../parts';
import { buildCavern, buildSky } from '../sky';
import { buildStands, endStairs, ringFace, ringFloor, seatCrowd, stairWalls } from '../stands';
import { masonry } from '../temple';

const AISLES = [0.185, 0.25, 0.315, 0.685, 0.75, 0.815];
const SIDE_GATES = [0.074, 0.426, 0.574, 0.926];
const BANNERS = [0.108, 0.392, 0.608, 0.892, 0.172, 0.328, 0.672, 0.828];
/** Gargoyles on the rampart */
const WATCHERS = [0.045, 0.1, 0.18, 0.25, 0.32, 0.4, 0.455, 0.545, 0.6, 0.68, 0.75, 0.82, 0.9, 0.955];

const IRON = '#4d4853';
const HOT = '#ff5a1c';
/** What stones near it catch */
const GLOW = '#ff8442';
const BONE = '#d8c9a8';
const RAMPART = 1.25;

/** Glowing eyes and the like: bright enough to look lit under any light */
const EMBER = shade('#ff7a1e', 2.4);

/** A lava pool in the strip along each side of the court, its banks lined with rock */
function buildMoats(kit: ArenaKit, ends: number): void {
  const { stone, light, lava, layout, theme, random } = kit;
  const { bounds, oval } = layout;
  const { stoneDark, stone: gray } = theme.architecture;
  const steps = 14;
  for (const [sideX, sideZ] of CORNERS) {
    const at = (i: number) => {
      const t = i / steps;
      const z = 0.85 + (ends - 0.85) * t;
      // Rounded off at both ends
      const open = Math.min(1, Math.sin(Math.PI * Math.min(1, Math.max(0.02, t * 0.98))) * 2.2);
      const wall = oval.halfWidthAt(z) - 0.1;
      const bank = bounds.halfWidth + 1.08 + 0.12 * Math.sin(i * 1.9 + sideX * 2 + sideZ);
      const mid = (wall + bank) / 2;
      return { z: sideZ * z, inner: sideX * (mid + (bank - mid) * open), outer: sideX * (mid + (wall - mid) * open) };
    };
    for (let i = 0; i < steps; i++) {
      const [a, b] = [at(i), at(i + 1)];
      const corners: { at: Vec3; uv: [number, number] }[] = [
        { at: [a.inner, 0.05, a.z], uv: [Math.abs(a.inner) * 1.1, a.z] },
        { at: [b.inner, 0.05, b.z], uv: [Math.abs(b.inner) * 1.1, b.z] },
        { at: [b.outer, 0.05, b.z], uv: [Math.abs(b.outer) * 1.1, b.z] },
        { at: [a.outer, 0.05, a.z], uv: [Math.abs(a.outer) * 1.1, a.z] },
      ];
      // Counter-clockwise from above in every quarter of the arena
      lava.push({ corners: sideX * sideZ > 0 ? corners : [...corners].reverse() });
      light.glowPath([[a.inner, a.z], [b.inner, b.z]], 0.6, 0.02, HOT, 0.7);
      for (const [x, size] of [[a.inner, 0.15 + random() * 0.13], [a.outer, 0.17 + random() * 0.18]]) {
        rock(stone, x + (random() - 0.5) * 0.12, -0.06, a.z + (random() - 0.5) * 0.3, size, random() < 0.5 ? stoneDark : shade(gray, 0.62), random);
      }
      if (random() < 0.28) rock(stone, a.inner + (a.outer - a.inner) * (0.3 + random() * 0.4), -0.05, a.z, 0.13 + random() * 0.1, stoneDark, random);
      if (i % 3 === 1) shine(kit, (a.inner + a.outer) / 2, 0.3, a.z, 3.2, 1.5, GLOW);
    }
  }
}

/** Lava out of a skull on the rampart, down over the seats and the arena wall into a moat */
function buildLavaStream(kit: ArenaKit, p: RingPoint): void {
  const { stone, lava, random, layout } = kit;
  const { wallHeight, standsHeight, galleryOffset } = layout;
  const yaw = facingCourt(p);
  // Local: +z toward the court, 0 at the arena wall
  const path: [number, number][] = [[-galleryOffset + 0.5, standsHeight + 0.85], [-galleryOffset + 0.62, standsHeight + 0.06]];
  for (let row = SEAT_ROWS - 1; row >= 0; row--) {
    const y = wallHeight + row * SEAT_RISE + 0.06;
    const back = -(FIRST_ROW + (row + 1) * SEAT_DEPTH);
    path.push([back + 0.06, y + SEAT_RISE], [back + 0.08, y], [back + SEAT_DEPTH - 0.1, y]);
  }
  path.push([-0.4, wallHeight + 0.4], [0.16, wallHeight + 0.4], [0.2, 0.05]);
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const spot = (x: number, y: number, z: number): Vec3 => [p.x + x * cos + z * sin, y, p.z - x * sin + z * cos];
  const half = path.map((_, i) => 0.36 + 0.07 * Math.sin(i * 2.3) + (i < 2 ? -0.14 : 0));
  let run = random() * 10;
  for (let i = 0; i < path.length - 1; i++) {
    const [z0, y0] = path[i];
    const [z1, y1] = path[i + 1];
    const length = Math.hypot(z1 - z0, y1 - y0);
    lava.push({
      corners: [
        { at: spot(-half[i + 1], y1, z1), uv: [0, -run - length] },
        { at: spot(half[i + 1], y1, z1), uv: [half[i + 1] * 2, -run - length] },
        { at: spot(half[i], y0, z0), uv: [half[i] * 2, -run] },
        { at: spot(-half[i], y0, z0), uv: [0, -run] },
      ],
    });
    run += length;
    if (i % 3 === 1) shine(kit, ...spot(0, y1 + 0.5, z1 + 0.2), 2.7, 1.5, GLOW);
  }
  // Rocks hold it in its bed
  for (let row = 0; row < SEAT_ROWS; row++) {
    for (const side of SIDES) {
      const at = spot(side * (0.56 + random() * 0.1), wallHeight + row * SEAT_RISE - 0.05, -(FIRST_ROW + (row + 0.5) * SEAT_DEPTH));
      rock(stone, ...at, 0.2 + random() * 0.12, kit.theme.architecture.stoneDark, random);
    }
  }
  shine(kit, ...spot(0, 1.4, 0.6), 3.2, 1.7, GLOW);
  shine(kit, ...spot(0, standsHeight + 1, -galleryOffset + 1.2), 3, 1.7, GLOW);
  stone.at(...spot(0, standsHeight + 1.35, -galleryOffset + 0.2), yaw, () => {
    skull(stone, 0.62, BONE, EMBER);
    horns(stone, 0.62, shade(BONE, 0.7));
  });
}

/** A pair of curved horns for a skull of this size */
function horns(batch: GeometryBatch, size: number, paint: Paint): void {
  for (const s of SIDES) {
    batch.cord([[s * size * 0.72, size * 0.5, 0], [s * size * 1.4, size * 0.86, 0.02], [s * size * 1.78, size * 1.5, 0.12], [s * size * 1.62, size * 2.2, 0.3]], size * 0.27, paint, { end: size * 0.02, sides: 7 });
  }
}

/** The gate of the pit: a crag with a horned skull on top, its eyes alight */
function buildMaw(kit: ArenaKit): void {
  const { end, random, layout, theme } = kit;
  const { stone, stoneLight, stoneDark, banners, emblem, emblemColor, trim } = theme.architecture;
  const front = -layout.oval.halfLength + 0.55;
  const top = 3.75;
  end.at(0, 0, front, 0, () => {
    masonry(end, 5, top, 4.6, stone, shade(stoneDark, 1.25), random, 0.62);
    end.box(0, top, -2.2, 5.3, 0.24, 5, stoneLight, { bevel: 0.05, bottom: true });
    for (const side of SIDES) {
      end.box(side * 2.35, 0, 0.12, 0.85, top + 0.5, 0.9, shade(stone, 0.9), { taper: 0.86, foot: stoneDark, top: stoneLight });
      end.at(side * 0.8, top - 0.4, 0.06, 0, () => skull(end, 0.27, BONE));
    }
    end.at(0, top - 0.36, 0.06, 0, () => {
      skull(end, 0.36, BONE, EMBER);
      horns(end, 0.36, shade(BONE, 0.72));
    });
    // The great skull
    const size = 1.3;
    const bone = '#b3a48c';
    end.at(0, top + 1.95, -1.6, 0, () => {
      skull(end, size, bone, EMBER);
      horns(end, size, '#6f6058');
      // Its lower jaw, half open over a red glow
      end.box(0, -size * 1.56, size * 0.2, size * 0.86, size * 0.34, size * 1.06, shade(bone, 0.86), { taper: 1.14, foot: shade(bone, 0.6) });
      end.box(0, -size * 1.24, size * 0.1, size * 0.8, size * 0.3, size * 0.9, shade(HOT, 0.9), { top: HOT });
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * size * 0.155;
        end.box(x, -size * 1.16, size * 0.77, size * 0.12, size * 0.22, size * 0.1, '#e6dcc2', { taper: 1.2, bottom: true });
        end.box(x * 0.92, -size * 1.24, size * 0.69, size * 0.11, size * 0.16, size * 0.09, '#d6cbb0', { taper: 0.7 });
      }
    });
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.62;
      if (Math.abs(x) < 1.4) continue;
      end.at(x, top + 0.1, -1.6 - random() * 1.4, 0, () => end.tube(0, 0, 0, 0.42 + random() * 0.2, 1.2 + random() * 1.7, shade(stoneDark, 1.1 + random() * 0.5), { top: 0, sides: 5, faceted: true }));
    }
  });
  gate(kit, 0, front - 0.02, 0, { w: 2.2, spring: 1.3, stone, light: stoneLight, dark: stoneDark, iron: IRON, skulls: BONE, inside: '#5a1608', onEnd: true });
  for (const side of SIDES) {
    brazier(kit, side * 2.35, top + 0.5, front + 0.12, 0.8, IRON, { legs: false, pool: 0, onEnd: true });
    brazier(kit, side * 1.75, 0, front + 1.15, 0.95, IRON, { onEnd: true });
    banner(kit, side * 1.62, top - 0.2, front + 0.07, 0, { w: 0.62, h: 1.9, cloth: banners[0], trim, emblem, emblemColor, onEnd: true, tail: 'swallow' });
  }
}

/** An iron fence along the top of the arena wall */
function buildFence(kit: ArenaKit): void {
  const { metal, layout } = kit;
  const { oval, wallHeight } = layout;
  const y = wallHeight + 0.34;
  oval.walk(0.08, 0.46, (p) => {
    if (Math.abs(p.z) > oval.halfLength - 1 && Math.abs(p.x) < 2.8) return;
    spike(metal, p.x, y, p.z, 0.86, 0.035, IRON);
  });
  const pieces = 72;
  for (let i = 0; i < pieces; i++) {
    const [a, b] = [oval.at(i / pieces, 0.08), oval.at((i + 1) / pieces, 0.08)];
    if (Math.abs(a.z) > oval.halfLength - 1 && Math.abs(a.x) < 2.8) continue;
    for (const level of [0.16, 0.5]) metal.cord([[a.x, y + level, a.z], [b.x, y + level, b.z]], 0.03, IRON, { sides: 4 });
  }
}

function build(kit: ArenaKit): void {
  const { theme, layout, stone, metal, light, random, shadows } = kit;
  const { stone: wall, stoneLight: pale, stoneDark: dark, trim, banners, emblem, emblemColor } = theme.architecture;
  const { oval, bounds, wallHeight, standsHeight, galleryOffset } = layout;
  const aisles = [...endStairs(kit, 5), ...AISLES];

  buildSky(kit, theme.lighting.skyTop, theme.lighting.skyHorizon);
  buildCavern(kit, '#2b1214', '#6d2414');
  buildStands(kit, { stone: wall, light: pale, dark, seat: shade(wall, 0.86), stairs: shade(pale, 0.8), aisles, vary: 0.14 });
  stairWalls(kit, 2.7, shade(wall, 0.85), pale);

  // The streams come down where they fall into the far tips of the moats
  const moatEnd = bounds.halfLength * 0.9;
  let fall = 0.05;
  while (fall < 0.25 && Math.abs(oval.at(fall).z) > moatEnd - 0.75) fall += 0.001;
  const streams = [fall, 0.5 - fall, 0.5 + fall, 1 - fall].map((u) => oval.at(u));
  buildMoats(kit, moatEnd);
  for (const p of streams) buildLavaStream(kit, p);

  seatCrowd(kit, {
    aisles,
    density: theme.crowd.density,
    spacing: 0.8,
    taken: (x, z) =>
      (Math.abs(z) > oval.halfLength && Math.abs(x) < 3.2) ||
      // As wide as the stream, all the way up
      streams.some((p) => (x - p.x) * p.nx + (z - p.z) * p.nz > 0 && Math.abs((x - p.x) * p.nz - (z - p.z) * p.nx) < 1.1),
  });

  // A rampart instead of an arcade: spikes, and beasts watching from it
  ringFace(kit, stone, galleryOffset, standsHeight, standsHeight + RAMPART, shade(dark, 1.2), wall, 0.14);
  ringFloor(kit, stone, galleryOffset, galleryOffset + 0.8, standsHeight + RAMPART, pale, 0.1);
  oval.walk(galleryOffset + 0.3, 1.15, (p) => {
    const height = 0.9 + random() * 0.8;
    stone.at(p.x, standsHeight + RAMPART - 0.05, p.z, random() * 3, () => stone.tube(0, 0, 0, 0.24, height, vary(dark, random, 0.2), { top: 0, sides: 5, faceted: true, foot: shade(wall, 0.9) }));
  });
  for (const u of WATCHERS) {
    const p = oval.at(u, galleryOffset + 0.1);
    stone.at(p.x, standsHeight, p.z, facingCourt(p), () => {
      const top = pedestal(stone, 1.15, RAMPART + 0.6, wall, pale);
      stone.at(0, top, 0, 0, () => gargoyle(stone, '#564a53', EMBER), 1.45);
    });
  }

  buildMaw(kit);
  buildFence(kit);
  for (const u of SIDE_GATES) {
    const p = oval.at(u);
    gate(kit, p.x, p.z, facingCourt(p), { w: 1.6, spring: 1.15, stone: wall, light: pale, dark, iron: IRON, skulls: BONE, inside: '#3a0f08' });
  }
  for (const u of BANNERS) {
    const p = oval.at(u, -0.2);
    if (streams.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 1.3)) continue;
    banner(kit, p.x, wallHeight + 0.16, p.z, facingCourt(p), { w: 0.98, h: 2, cloth: banners[0], trim, emblem, emblemColor, tail: 'swallow', torn: random });
  }
  for (const [sideX, sideZ] of CORNERS) {
    const z = sideZ * (bounds.halfLength + 1.95);
    const x = sideX * (oval.halfWidthAt(z) - 1);
    stone.at(x, 0, z, Math.atan2(-x, -z), () => {
      const top = pedestal(stone, 0.95, 0.95, wall, pale);
      stone.at(0, top, 0, 0, () => gargoyle(stone, '#6a5c64', EMBER), 1.15);
    });
    shadows.push([x, z, 1.2]);
  }

  const frame = { stone: shade(wall, 1.05), light: pale, dark, trim: '#8a5a34', worn: 0.2 };
  buildCourtFrame(kit, frame);
  buildCorners(kit, frame, (x, y, z, _sideX, _sideZ, scale) => brazier(kit, x, y, z, 0.8 * scale, IRON, { legs: false, pool: 1.2, light: 0.8 }));
  buildDivider(kit, theme.divider, { post: wall, postLight: pale, trim: IRON, line: '#5a525c' });
  for (const side of SIDES) spike(metal, side * layout.sideWallX, 0.62, 0, 0.5, 0.09, IRON);
  addLineGlow(light, bounds, HOT, 0.34, 0.5);

  // Ember-filled cracks in the ground behind both ends
  for (const sideZ of SIDES) {
    const near = bounds.halfLength + 1.05;
    for (let i = 0; i < 9; i++) {
      const points: [number, number][] = [[(random() - 0.5) * bounds.halfWidth * 1.7, near + random() * (oval.halfLength - near - 0.4)]];
      let turn = random() * Math.PI * 2;
      for (let k = 0; k < 9; k++) {
        turn += (random() - 0.5) * 1.5;
        const [x, z] = points[points.length - 1];
        const next: [number, number] = [x + Math.cos(turn) * 0.2, z + Math.sin(turn) * 0.2];
        if (next[1] < near || next[1] > oval.halfLength - 0.25) break;
        points.push(next);
      }
      const path = points.map(([x, z]): [number, number] => [x * sideZ, z * sideZ]);
      light.glowPath(path, 0.2, 0.02, HOT, 0.42);
      light.glowPath(path, 0.035, 0.021, '#ffa53a', 1);
    }
  }

  // Lava pouring from the cavern's roof, far behind the stands
  for (const sideZ of SIDES) {
    for (const [x, w] of [[-9.4, 1.5], [8.6, 1.1]]) {
      const z = sideZ * 31;
      const at = (dx: number, y: number, u: number): { at: Vec3; uv: [number, number] } => ({ at: [sideZ * -(x + dx), y, z], uv: [u, -y * 0.6] });
      kit.lava.push({ corners: [at(-w, 2, 0), at(w, 2, w * 1.3), at(w * 0.7, 26, w * 1.1), at(-w * 0.7, 26, 0.2)] });
    }
  }
}

export const infernalArena: ArenaDesign = {
  build,
  halo: 0.6,
  paintFloor: (f) => {
    const { surface, surfaceAlt, surround } = f.kit.theme.court;
    f.fill('#1c0f11');
    f.stones({ x0: -f.halfX, z0: -f.halfZ, x1: f.halfX, z1: f.halfZ }, 0.95, 0.045, () => ({ color: f.pick([surround, '#46302f', '#382326', '#4d3534']), alpha: 1 }), { light: '#6a4a48', dark: '#170b0d', alpha: 0.6 }, 0.3);
    f.patches(50, f.halfX, f.halfZ, [0.6, 2], ['#2a1719', '#5a3a36'], 0.35);
    f.onCourt((hw, hl) => {
      f.g.fillStyle = '#4a3032';
      f.g.fillRect(-hw, -hl, hw * 2, hl * 2);
      // Close-fitting plates: the joints stay quiet, the skills need the floor to themselves
      f.stones({ x0: -hw - 0.4, z0: -hl - 0.4, x1: hw + 0.4, z1: hl + 0.4 }, 1.25, 0.014, () => ({ color: f.pick([surface, surface, '#6b5558', '#7a6265']), alpha: 0.94 }), { light: '#94787a', dark: '#4a3234', alpha: 0.4 }, 0.3);
      f.patches(40, hw, hl, [0.8, 2.4], [surfaceAlt, '#836a6b', '#56403f'], 0.32);
      f.sweeps(60, hw, hl, ['#533a3c', '#877072'], 0.26);
      for (let i = 0; i < 10; i++) f.crack(f.between(-hw, hw), f.between(-hl, hl), f.between(0, 6.3), f.between(0.7, 1.8), 0.026, '#331c1e', 0.6);
    });
    f.shadeEdges('#0d0405', 0.6);
    f.grain(0.12);
  },
};
