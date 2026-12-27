import type { ArenaDesign } from '../arenaDesign';
import { CORNERS, SIDES, type ArenaKit } from '../arenaKit';
import { facingCourt } from '../arenaLayout';
import { buildCorners, buildCourtFrame, buildDivider } from '../courtFrame';
import { shade } from '../geometryBatch';
import { awning, balustrade, banner, column, figure, gate, throne } from '../parts';
import { buildClouds, buildSky } from '../sky';
import { buildGallery, buildStands, endStairs, seatCrowd, stairWalls } from '../stands';

/** Stairs up through the seats, besides the ones in the middle of both ends */
const AISLES = [0.085, 0.165, 0.25, 0.335, 0.415, 0.585, 0.665, 0.75, 0.835, 0.915];
/** Small gates in the bends of the arena wall */
const SIDE_GATES = [0.115, 0.385, 0.615, 0.885];
const BANNERS = [0.062, 0.158, 0.342, 0.438, 0.562, 0.658, 0.842, 0.938];
const AWNINGS = [0.048, 0.112, 0.388, 0.452, 0.548, 0.612, 0.888, 0.952];

const MARBLE = { paint: '#f0e4cc', groove: '#cdbb98', light: '#fff6e2' };

/** The gatehouse in the middle of the far wall, with the magistrate's box on its roof */
function buildGatehouse(kit: ArenaKit): void {
  const { end, layout, theme } = kit;
  const { stone, stoneLight, stoneDark, trim, banners } = theme.architecture;
  const [red] = banners;
  const pale = '#f3e0bd';
  const deck = 3.56;
  end.at(0, 0, -layout.oval.halfLength, 0, () => {
    for (const side of SIDES) {
      end.box(side * 1.98, 0, 0.16, 0.86, 3.2, 0.72, stone, { foot: shade(stoneDark, 1.15) });
      end.at(side * 1.98, 0, 0.72, 0, () => column(end, { height: 3.2, radius: 0.2, ...MARBLE }));
    }
    end.box(0, 3.2, -0.7, 5.1, 0.36, 3.3, stoneLight, { bevel: 0.05, bottom: true });
    end.box(0, 2.72, 0.24, 3.1, 0.48, 0.5, stone, { bottom: true });
    end.box(0, 2.84, 0.5, 0.62, 0.32, 0.06, trim, { taper: 0.7 });
    // The box: a rail, a red canopy on four posts, its guests
    end.at(0, deck, 0.7, 0, () => balustrade(end, 4.5, 0.62, MARBLE.paint, MARBLE.light));
    for (const side of SIDES) {
      end.at(side * 2.3, deck, -0.5, Math.PI / 2, () => balustrade(end, 2.3, 0.62, MARBLE.paint, MARBLE.light));
      for (const z of [0.66, -1.9]) end.tube(side * 2.1, deck, z, 0.07, 2.25, '#8a5c30', { sides: 7 });
      end.at(side * 1.25, deck, -0.35, 0, () => figure(end, { robe: '#c9403a', skin: '#d9a273', hair: trim, plume: red, spear: '#9a6b3a' }));
    }
    end.at(0, deck, -0.7, 0, () => {
      throne(end, '#8a5c30', trim, red);
      end.at(0, 0.3, 0.06, 0, () => figure(end, { robe: '#fbf3e0', skin: '#f0c39a', hair: '#b9a184', cape: red, crown: trim, seated: true }));
    });
    // A drape behind them, so they stand out against it
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.6;
      end.wall([x - 0.3, deck, -1.86], [x + 0.3, deck, -1.86], [x + 0.3, deck + 2.3, -1.86], [x - 0.3, deck + 2.3, -1.86], shade(red, i % 2 ? 0.55 : 0.75), shade(red, i % 2 ? 0.8 : 1));
    }
    end.at(0, deck + 2.62, -1.95, 0, () => awning(end, 4.7, 2.95, 0.5, [red, pale], 9));
  });
}

function build(kit: ArenaKit): void {
  const { theme, layout, stone, metal, cloth, shadows } = kit;
  const { stone: wall, stoneLight: light, stoneDark: dark, trim, banners, emblem, emblemColor } = theme.architecture;
  const { oval, bounds, wallHeight, standsHeight, galleryOffset } = layout;
  const iron = '#4a4038';
  const aisles = [...endStairs(kit, 3), ...AISLES];

  buildSky(kit, theme.lighting.skyTop, theme.lighting.skyHorizon);
  buildClouds(kit, '#ffffff', '#c9dbe8');
  buildStands(kit, { stone: wall, light, dark, seat: shade(wall, 1.02), stairs: shade(light, 0.94), aisles });
  stairWalls(kit, 1.72, wall, light);
  seatCrowd(kit, { aisles, density: theme.crowd.density, taken: (x, z, row) => Math.abs(z) > oval.halfLength && Math.abs(x) < (row < 4 ? 2.75 : 2.2) });
  buildGallery(kit, { stone: wall, light, dark, bays: 44, height: 3.7, trim });
  buildGatehouse(kit);

  // Red awnings hang from the arcade over the last rows
  const reach = 2.3;
  for (const u of AWNINGS) {
    const p = oval.at(u, galleryOffset - 0.05);
    cloth.at(p.x, standsHeight + 3.35, p.z, facingCourt(p), () => awning(cloth, 3.7, reach, 1.05, [banners[0], '#d4513f'], 6));
    metal.at(p.x, standsHeight + 3.35, p.z, facingCourt(p), () => {
      for (const side of SIDES) metal.cord([[side * 1.85, 0, 0], [side * 1.85, -1.1, reach]], 0.04, '#8a6034', { sides: 4 });
    });
  }

  gate(kit, 0, -oval.halfLength + 0.02, 0, { w: 2.5, spring: 1.4, stone: wall, light, dark, iron, onEnd: true });
  for (const u of SIDE_GATES) {
    const p = oval.at(u);
    gate(kit, p.x, p.z, facingCourt(p), { w: 1.35, spring: 1, stone: wall, light, dark, iron });
  }
  for (const u of BANNERS) {
    const p = oval.at(u, -0.2);
    banner(kit, p.x, wallHeight + 0.16, p.z, facingCourt(p), { w: 1.05, h: 1.95, cloth: banners[0], trim, emblem, emblemColor });
  }

  // White columns along the sides
  for (const [sideX, sideZ] of CORNERS) {
    for (const [share, height] of [
      [0.95, 4.1],
      [0.36, 3.7],
    ] as const) {
      const z = sideZ * bounds.halfLength * share;
      const x = sideX * Math.min(bounds.halfWidth + 1.62, oval.halfWidthAt(z) - 0.62);
      stone.at(x, 0, z, 0, () => column(stone, { height, radius: 0.31, ...MARBLE, trim: '#f7e8c8' }));
      shadows.push([x, z, 1.05]);
    }
  }

  const frame = { stone: shade(wall, 0.98), light, dark, trim };
  buildCourtFrame(kit, frame);
  buildCorners(kit, frame, (x, y, z, _sideX, _sideZ, scale) => {
    metal.tube(x, y, z, 0.2 * scale, 0.12 * scale, trim, { top: 0.1 * scale, sides: 10 });
    metal.ball(x, y + 0.34 * scale, z, 0.25 * scale, trim, 14);
  });
  buildDivider(kit, theme.divider, { post: wall, postLight: light, trim });
}

export const classicArena: ArenaDesign = {
  build,
  halo: 0.25,
  paintFloor: (f) => {
    const { surface, surfaceAlt, surround } = f.kit.theme.court;
    f.fill(surround);
    f.patches(60, f.halfX, f.halfZ, [0.8, 2.8], ['#efd0a0', '#c19a66', '#e6c794'], 0.35);
    f.sweeps(120, f.halfX, f.halfZ, ['#a87f4c', '#f3dbb0'], 0.35);
    f.pebbles(150, f.halfX, f.halfZ, [0.02, 0.055], ['#a98758', '#efd9b0', '#8f7048'], 0.75);
    f.onCourt((hw, hl) => {
      f.g.fillStyle = surface;
      f.g.fillRect(-hw, -hl, hw * 2, hl * 2);
      f.patches(40, hw, hl, [0.9, 2.6], [surfaceAlt, '#c8a26d', surfaceAlt], 0.4);
      f.sweeps(110, hw, hl, [surfaceAlt, '#cfac7a', '#936d3e'], 0.42);
      f.pebbles(70, hw, hl, [0.014, 0.034], ['#8f6c40', '#e2c08c'], 0.6);
    });
    f.shadeEdges('#5b3a1a', 0.5);
    f.grain(0.1);
  },
};

