import type { ArenaDesign } from '../arenaDesign';
import type { FloorCanvas } from '../arenaFloor';
import { CORNERS, SIDES, type ArenaKit } from '../arenaKit';
import { facingCourt } from '../arenaLayout';
import { buildCorners, buildCourtFrame, buildDivider } from '../courtFrame';
import { shade } from '../geometryBatch';
import { awning, balustrade, banner, brazier, column, drape, drawEmblem, eagle, figure, gate, pedestal, statue, throne, valance } from '../parts';
import { buildClouds, buildSky } from '../sky';
import { buildGallery, buildStands, endStairs, ringBalustrade, seatCrowd, stairCarpet, stairWalls } from '../stands';
import { temple } from '../temple';

const AISLES = [0.165, 0.25, 0.335, 0.665, 0.75, 0.835];
const SIDE_GATES = [0.104, 0.396, 0.604, 0.896];
const BANNERS = [0.07, 0.14, 0.2, 0.3, 0.36, 0.43, 0.57, 0.64, 0.7, 0.8, 0.86, 0.93];
/** Golden warriors among the seats, on both sides of the balcony */
const STATUES = [0.086, 0.414, 0.586, 0.914];
const AWNINGS = [0.118, 0.382, 0.618, 0.882];
/** Long banners down the arcade */
const STREAMERS = [0.05, 0.1, 0.4, 0.45, 0.55, 0.6, 0.9, 0.95];

const MARBLE = { paint: '#f4e8d0', groove: '#d6c5a2', light: '#fff8e8' };
const ROOF = '#b04a35';
const WINE = '#6e2238';

/** The imperial balcony: a gate below, the throne under a purple canopy above it */
function buildBalcony(kit: ArenaKit): void {
  const { end, layout, theme } = kit;
  const { stone, stoneLight, stoneDark, trim, banners, emblem, emblemColor } = theme.architecture;
  const [purple, crimson] = banners;
  const wall = -layout.oval.halfLength;
  const deck = 3.62;
  end.at(0, 0, wall, 0, () => {
    end.box(0, 0, -0.1, 5.5, 3.1, 1.7, stone, { foot: shade(stoneDark, 1.2) });
    end.box(0, 0, -0.1, 5.7, 0.4, 1.86, stoneLight, { bevel: 0.05 });
    for (const x of [-2.35, -1.62, 1.62, 2.35]) {
      end.at(x, 0.36, 0.92, 0, () => column(end, { height: 2.75, radius: 0.16, ...MARBLE, trim }));
    }
    end.box(0, 3.08, 0.1, 5.75, 0.16, 2.3, trim, { bottom: true });
    const outline = [[-2.95, -3.2], [-2.85, 0.95], [-1.75, 1.85], [1.75, 1.85], [2.85, 0.95], [2.95, -3.2]] as const;
    end.slab(outline, 3.22, deck - 3.22, stoneLight, stoneLight);
    end.at(0, deck, 1.66, 0, () => balustrade(end, 3.4, 0.62, MARBLE.paint, MARBLE.light, trim));
    for (const side of SIDES) {
      end.at(side * 2.24, deck, 1.26, side * 0.69, () => balustrade(end, 1.36, 0.62, MARBLE.paint, MARBLE.light, trim));
      end.at(side * 2.76, deck, -0.2, Math.PI / 2, () => balustrade(end, 2.1, 0.62, MARBLE.paint, MARBLE.light, trim));
      for (const [x, z] of [[1.72, 1.66], [2.74, 0.9]]) end.box(side * x, deck, z, 0.3, 0.74, 0.3, MARBLE.light, { top: trim });
    }
  });
  gate(kit, 0, wall + 0.75, 0, { w: 2.1, spring: 1.35, stone, light: stoneLight, dark: stoneDark, iron: '#6b4a24', depth: 0.3, onEnd: true });
  end.at(0, deck, wall - 1.85, 0, () => {
    const hall = temple(end, {
      w: 5.4,
      columns: [-2.4, -1.62, 1.62, 2.4],
      column: { radius: 0.2, ...MARBLE, trim },
      height: 3.05,
      depth: 1.7,
      stone,
      light: stoneLight,
      back: WINE,
      trim,
      roof: ROOF,
      gable: 1.25,
    });
    end.at(0, hall.lintel, 0.12, 0, () => valance(end, 3.1, 0.62, purple, trim, 7));
    for (const side of SIDES) {
      end.at(side * 1.44, hall.lintel - 0.1, -0.1, 0, () => drape(end, 0.95, 2.75, purple, trim, side));
      end.at(side * 1.02, hall.floor, -0.55, 0, () => figure(end, { robe: crimson, skin: '#d9a273', hair: trim, plume: '#d8343a', cape: purple, spear: '#c8902e' }));
    }
    end.at(0, hall.gable + 0.52, 0.4, 0, () => drawEmblem(end, emblem, 0, 0.62, 0.02, emblemColor));
    for (const side of SIDES) end.at(side * 2.85, hall.gable + 0.1, 0.4, 0, () => eagle(end, trim), 0.55);
    end.at(0, hall.gable + 1.36, 0.4, 0, () => eagle(end, trim), 0.8);
    end.at(0, hall.floor, -0.75, 0, () => {
      end.box(0, 0, 0.1, 1.5, 0.18, 1.3, stoneLight, { bevel: 0.03, top: crimson });
      end.at(0, 0.18, 0, 0, () => {
        throne(end, '#c98f2c', trim, crimson);
        end.at(0, 0.3, 0.06, 0, () => figure(end, { robe: '#fbf3e0', skin: '#f0c39a', hair: '#6b4226', cape: purple, crown: emblemColor, seated: true }));
      });
    });
  });
  banner(kit, 0, deck + 0.66, wall + 1.9, 0, { w: 1.6, h: 1.35, cloth: purple, trim, emblem, emblemColor, tail: 'point', onEnd: true });
  for (const side of SIDES) brazier(kit, side * 2.74, deck + 0.74, wall + 0.9, 0.62, trim, { legs: false, pool: 0, light: 0.3, onEnd: true });
}

/** Red panels in gold frames, let into the arena wall */
function buildPanels(kit: ArenaKit, count: number, taken: readonly number[]): void {
  const { stone, metal, theme, layout } = kit;
  const { trim, banners, emblemColor } = theme.architecture;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    if (taken.some((t) => Math.abs(t - u) < 0.02 || Math.abs(t - u) > 0.98)) continue;
    const p = layout.oval.at(u, -0.01);
    const yaw = facingCourt(p);
    metal.at(p.x, 0.85, p.z, yaw, () => {
      metal.box(0, 0, 0.02, 1.42, 1.3, 0.05, trim, { bottom: true });
      drawEmblem(metal, 'laurel', 0.65, 0.4, 0.1, emblemColor);
    });
    stone.at(p.x, 0.95, p.z, yaw, () => stone.box(0, 0, 0.045, 1.22, 1.1, 0.05, i % 2 ? shade(banners[1], 0.9) : shade(banners[0], 1.05), { bottom: true }));
  }
}

function build(kit: ArenaKit): void {
  const { theme, layout, stone, metal, cloth, shadows } = kit;
  const { stone: wall, stoneLight: light, stoneDark: dark, trim, banners, emblem, emblemColor } = theme.architecture;
  const { oval, bounds, wallHeight, standsHeight, galleryOffset } = layout;
  const aisles = [...endStairs(kit, 5), ...AISLES];

  buildSky(kit, theme.lighting.skyTop, theme.lighting.skyHorizon);
  buildClouds(kit, '#fffaf0', '#e8d3b8');
  buildStands(kit, { stone: wall, light, dark, seat: shade(wall, 0.98), stairs: light, aisles, vary: 0.035 });
  stairWalls(kit, 2.72, wall, light);
  stairCarpet(kit, 1.5, shade(banners[1], 0.95), trim);
  ringBalustrade(kit, { ...MARBLE, rail: trim, skip: (x, z) => Math.abs(z) > oval.halfLength - 1 && Math.abs(x) < 2.9 });
  buildPanels(kit, 26, [0, 0.5, ...SIDE_GATES, ...BANNERS]);

  const statues = STATUES.map((u) => oval.at(u, 1.55));
  seatCrowd(kit, {
    aisles,
    density: theme.crowd.density,
    taken: (x, z) => (Math.abs(z) > oval.halfLength && Math.abs(x) < 3.25) || statues.some((s) => Math.hypot(s.x - x, s.z - z) < 0.95),
  });
  statues.forEach((s, i) => {
    stone.at(s.x, wallHeight, s.z, facingCourt(s), () => pedestal(stone, 0.95, 1.5, wall, light));
    metal.at(s.x, wallHeight + 1.5, s.z, facingCourt(s), () => statue(metal, trim, { spear: '#d8952a', mirror: i % 2 === 0 }), 1.3);
  });

  buildGallery(kit, { stone: wall, light, dark, bays: 44, height: 3.7, trim });
  for (const u of AWNINGS) {
    const p = oval.at(u, galleryOffset - 0.05);
    cloth.at(p.x, standsHeight + 3.35, p.z, facingCourt(p), () => awning(cloth, 4.4, 2.3, 1.05, [banners[0], banners[1]], 6));
    metal.at(p.x, standsHeight + 3.35, p.z, facingCourt(p), () => {
      for (const side of SIDES) metal.cord([[side * 2.2, 0, 0], [side * 2.2, -1.1, 2.3]], 0.04, trim, { sides: 4 });
    });
  }
  STREAMERS.forEach((u, i) => {
    // On a pier between two arches
    const p = oval.at(Math.round(u * 44) / 44, galleryOffset - 0.3);
    banner(kit, p.x, standsHeight + 3.1, p.z, facingCourt(p), { w: 0.72, h: 2.5, cloth: banners[i % 2], trim, emblem: 'laurel', emblemColor, tail: 'swallow' });
  });

  buildBalcony(kit);
  for (const u of SIDE_GATES) {
    const p = oval.at(u);
    gate(kit, p.x, p.z, facingCourt(p), { w: 1.4, spring: 1.1, stone: wall, light, dark, iron: '#6b4a24' });
  }
  BANNERS.forEach((u, i) => {
    const p = oval.at(u, -0.22);
    banner(kit, p.x, wallHeight + 0.86, p.z, facingCourt(p), { w: 1.15, h: 2.3, cloth: banners[i % 2], trim, emblem, emblemColor });
  });
  for (const [sideX, sideZ] of CORNERS) {
    const z = sideZ * bounds.halfLength * 0.5;
    const x = sideX * Math.min(bounds.halfWidth + 1.62, oval.halfWidthAt(z) - 0.62);
    stone.at(x, 0, z, 0, () => column(stone, { height: 3.7, radius: 0.31, ...MARBLE, trim }));
    metal.at(x, 3.7, z, 0, () => metal.ball(0, 0.26, 0, 0.27, trim));
    shadows.push([x, z, 1.05]);
    const end = sideZ * (bounds.halfLength + 1.75);
    brazier(kit, sideX * Math.min(bounds.halfWidth + 0.7, oval.halfWidthAt(end) - 0.75), 0, end, 1, trim, { light: 0.35, pool: 0.8 });
  }

  const frame = { stone: shade(wall, 0.98), light, dark, trim };
  buildCourtFrame(kit, frame);
  buildCorners(kit, frame, (x, y, z, _sideX, sideZ, scale) => {
    metal.box(x, y, z, 0.44 * scale, 0.1 * scale, 0.44 * scale, trim, { taper: 0.8 });
    metal.at(x, y + 0.1 * scale, z, sideZ < 0 ? 0 : Math.PI, () => eagle(metal, trim), 0.9 * scale);
  });
  buildDivider(kit, theme.divider, { post: wall, postLight: light, trim, line: '#e8b53c' });
}

/** A gold border just inside the lines: two rails with a running key pattern between them */
function paintGoldBorder(f: FloorCanvas, hw: number, hl: number): void {
  const { g } = f;
  const outer = 0.2;
  const width = 0.46;
  const middle = outer + width / 2;
  const frame = (inset: number, line: number, color: string, alpha: number) => {
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = line;
    g.lineJoin = 'miter';
    g.strokeRect(-hw + inset, -hl + inset, (hw - inset) * 2, (hl - inset) * 2);
  };
  frame(middle, width + 0.08, '#6b451a', 0.4);
  frame(middle, width, '#a9782e', 0.95);
  frame(outer + 0.035, 0.05, '#ecc566', 0.95);
  frame(outer + width - 0.035, 0.05, '#ecc566', 0.95);
  // One key: out, round and back
  const key: readonly (readonly [number, number])[] = [[0, 0.8], [0, 0.1], [0.72, 0.1], [0.72, 0.62], [0.36, 0.62], [0.36, 0.38]];
  const tall = width - 0.16;
  const side = (length: number, place: (along: number, across: number) => [number, number]) => {
    const count = Math.round(length / 0.36);
    for (let i = 0; i < count; i++) {
      f.stroke(key.map(([a, b]) => place(((i + a + 0.14) / count - 0.5) * length, (b - 0.45) * tall)), 0.035, '#f3d584', 0.85);
    }
  };
  const long = (hl - outer - width) * 2;
  const wide = (hw - outer - width) * 2;
  for (const s of SIDES) {
    side(long, (along, across) => [s * (hw - middle + across), s * along]);
    side(wide, (along, across) => [-s * along, s * (hl - middle + across)]);
    for (const t of SIDES) {
      const [x, z] = [s * (hw - middle), t * (hl - middle)];
      g.globalAlpha = 0.95;
      g.fillStyle = '#8a5c20';
      g.fillRect(x - width / 2, z - width / 2, width, width);
      f.stroke([[x, z - 0.15], [x + 0.15, z], [x, z + 0.15], [x - 0.15, z], [x, z - 0.15]], 0.05, '#f3d584', 0.95);
    }
  }
  g.globalAlpha = 1;
  g.lineJoin = 'round';
}

export const goldenArena: ArenaDesign = {
  build,
  halo: 0.3,
  paintFloor: (f) => {
    const { surface, surfaceAlt, surround } = f.kit.theme.court;
    f.fill(surround);
    f.stones({ x0: -f.halfX, z0: -f.halfZ, x1: f.halfX, z1: f.halfZ }, 1.05, 0.02, () => ({ color: f.pick(['#b3563d', '#a34a34', '#bb6146', '#ab5039']), alpha: 0.75 }), { light: '#d98a68', dark: '#6b2c1e', alpha: 0.35 }, 0.04);
    f.patches(50, f.halfX, f.halfZ, [0.8, 2.6], ['#8f3f2c', '#c9735a'], 0.22);
    f.onCourt((hw, hl) => {
      f.g.fillStyle = surface;
      f.g.fillRect(-hw, -hl, hw * 2, hl * 2);
      f.patches(40, hw, hl, [0.9, 2.6], [surfaceAlt, '#cba56f', surfaceAlt], 0.4);
      f.sweeps(110, hw, hl, [surfaceAlt, '#d2af7a', '#8d693a'], 0.42);
      f.pebbles(50, hw, hl, [0.014, 0.03], ['#8f6c40', '#ecca94'], 0.5);
      paintGoldBorder(f, hw, hl);
    });
    f.shadeEdges('#4a1c14', 0.55);
    f.grain(0.09);
  },
};
