import type { ArenaDesign } from '../arenaDesign';
import { CORNERS, SIDES, type ArenaKit } from '../arenaKit';
import { facingCourt } from '../arenaLayout';
import { buildCorners, buildCourtFrame, buildDivider } from '../courtFrame';
import { shade } from '../geometryBatch';
import { banner, brazier, column, figure, gate, pedestal, throne, torch } from '../parts';
import { buildSky, buildStars } from '../sky';
import { buildGallery, buildStands, endStairs, seatCrowd, stairWalls } from '../stands';
import { doorway, masonry, temple } from '../temple';

const AISLES = [0.165, 0.25, 0.335, 0.665, 0.75, 0.835];
/** Barred gates on both sides of the podium */
const SIDE_GATES = [0.078, 0.422, 0.578, 0.922];
const BANNERS = [0.128, 0.19, 0.31, 0.372, 0.628, 0.69, 0.81, 0.872];
/** Cauldrons that burn between the seats */
const CAULDRONS = [0.103, 0.397, 0.603, 0.897];
const TORCHES = [0.06, 0.14, 0.2, 0.3, 0.36, 0.44, 0.56, 0.64, 0.7, 0.8, 0.86, 0.94];
const BRONZE = '#a8743c';
const COLUMN = { radius: 0.27, paint: '#93807a', groove: '#5e4f50', light: '#b3998a' };

/** The Emperor's box: a podium out of the arena wall, a throne between two fires, a temple behind it */
function buildEmperorsBox(kit: ArenaKit): void {
  const { end, random, layout, theme } = kit;
  const { stone, stoneLight, stoneDark, trim, banners, emblem, emblemColor } = theme.architecture;
  const [red, deepRed] = banners;
  const deck = 3.95;
  const front = -layout.oval.halfLength + 0.95;
  end.at(0, 0, front, 0, () => {
    masonry(end, 4.9, deck - 0.24, 5.6, shade(stone, 0.94), shade(stoneDark, 1.2), random);
    end.box(0, deck - 0.24, -2.6, 5.2, 0.24, 5.6, stoneLight, { bevel: 0.04, bottom: true });
    // A low rail, open in the middle: the throne looks down on the court
    for (const side of SIDES) {
      end.box(side * 1.72, deck, 0, 1.45, 0.42, 0.3, stone);
      end.box(side * 1.72, deck + 0.42, 0, 1.6, 0.12, 0.42, stoneLight, { bevel: 0.03 });
      end.box(side * 2.38, deck, -1.35, 0.3, 0.42, 2.5, stone, { top: stoneLight });
      end.at(side * 1.25, deck, -1.15, 0, () => pedestal(end, 0.62, 0.7, stone, stoneLight));
      end.at(side * 1.98, deck, -0.95, 0, () => figure(end, { robe: '#6d2a2a', skin: '#c08a5e', hair: BRONZE, plume: red, spear: '#7a5a34' }));
    }
    end.at(0, deck, -1.3, 0, () => {
      end.box(0, 0, 0, 1.5, 0.2, 1.5, stoneLight, { bevel: 0.03 });
      end.at(0, 0.2, 0, 0, () => {
        throne(end, '#8a2a24', '#d8a03c', deepRed);
        end.at(0, 0.3, 0.06, 0, () => figure(end, { robe: '#efe3cc', skin: '#d9a273', hair: '#5a3a24', cape: red, crown: '#e0a94a', seated: true }));
      });
    });
    end.at(0, deck, -2.95, 0, () => {
      const hall = temple(end, {
        w: 5,
        columns: [-2.16, -0.98, 0.98, 2.16],
        column: { ...COLUMN, radius: 0.25 },
        height: 3.15,
        depth: 1.25,
        stone,
        light: stoneLight,
        back: '#5e4a48',
        trim,
        roof: shade(stoneDark, 1.5),
        gable: 1.15,
      });
      end.at(0, hall.floor, -1.24, 0, () => doorway(end, 1.05, 2.15, '#c8642a', stoneLight));
      end.ball(0, hall.gable + 0.44, 0.34, 0.24, trim);
    });
  });
  const podium = front + 0.06;
  banner(kit, 0, deck - 0.34, podium, 0, { w: 1.4, h: 1.75, cloth: red, trim, emblem, emblemColor, onEnd: true });
  for (const side of SIDES) {
    banner(kit, side * 1.55, deck - 0.34, podium, 0, { w: 0.85, h: 2.35, cloth: deepRed, trim, emblem: 'laurel', emblemColor, onEnd: true });
    banner(kit, side * 1.57, deck + 3.2, front - 2.9, 0, { w: 0.62, h: 1.9, cloth: red, trim, emblem: 'laurel', emblemColor, onEnd: true });
    brazier(kit, side * 1.25, deck + 0.7, front - 1.15, 0.72, BRONZE, { legs: false, pool: 0, onEnd: true });
    brazier(kit, side * 3.35, 0, front + 0.35, 1.05, BRONZE, { onEnd: true });
  }
}

function build(kit: ArenaKit): void {
  const { theme, layout, stone, shadows } = kit;
  const { stone: wall, stoneLight: light, stoneDark: dark, trim, banners, emblem, emblemColor } = theme.architecture;
  const { oval, bounds, wallHeight, standsHeight, galleryOffset } = layout;
  const iron = '#2e2a30';
  const aisles = [...endStairs(kit, 5), ...AISLES];

  buildSky(kit, theme.lighting.skyTop, theme.lighting.skyHorizon);
  buildStars(kit, 260, '#dfe8ff');
  buildStands(kit, { stone: wall, light, dark, seat: shade(wall, 0.92), stairs: shade(light, 0.86), aisles, vary: 0.1 });
  stairWalls(kit, 2.7, shade(wall, 0.9), light);

  const cauldrons = CAULDRONS.map((u) => oval.at(u, 1.5));
  seatCrowd(kit, {
    aisles,
    density: theme.crowd.density,
    taken: (x, z) => (Math.abs(z) > oval.halfLength && Math.abs(x) < 3.2) || cauldrons.some((c) => Math.hypot(c.x - x, c.z - z) < 1.25),
  });
  for (const c of cauldrons) {
    stone.at(c.x, wallHeight, c.z, facingCourt(c), () => pedestal(stone, 1.3, 1.15, wall, light));
    brazier(kit, c.x, wallHeight + 1.15, c.z, 1.3, BRONZE, { legs: false, pool: 0, light: 1.15 });
  }

  buildGallery(kit, { stone: wall, light, dark, inside: '#1a1218', bays: 40, height: 3.5 });
  for (const u of TORCHES) {
    // On the pier between two arches
    const p = oval.at(Math.round(u * 40) / 40, galleryOffset - 0.16);
    torch(kit, p.x, standsHeight + 1.5, p.z, facingCourt(p), 0.95);
  }

  buildEmperorsBox(kit);
  for (const u of SIDE_GATES) {
    const p = oval.at(u);
    gate(kit, p.x, p.z, facingCourt(p), { w: 1.75, spring: 1.25, stone: wall, light, dark, iron, inside: '#1b1012' });
  }
  for (const u of BANNERS) {
    const p = oval.at(u, -0.2);
    banner(kit, p.x, wallHeight + 0.16, p.z, facingCourt(p), { w: 1, h: 2, cloth: banners[0], trim, emblem, emblemColor });
  }
  for (const [sideX, sideZ] of CORNERS) {
    const z = sideZ * bounds.halfLength * 0.62;
    const x = sideX * Math.min(bounds.halfWidth + 1.62, oval.halfWidthAt(z) - 0.62);
    stone.at(x, 0, z, 0, () => column(stone, { height: 3.9, ...COLUMN, radius: 0.32 }));
    shadows.push([x, z, 1.05]);
  }

  const frame = { stone: shade(wall, 1.02), light, dark, trim };
  buildCourtFrame(kit, frame);
  buildCorners(kit, frame, (x, y, z, _sideX, _sideZ, scale) => brazier(kit, x, y, z, 0.86 * scale, BRONZE, { legs: false, pool: 1.5, light: 0.9 }));
  buildDivider(kit, theme.divider, { post: wall, postLight: light, trim: '#7a5230', line: '#c49a62' });
}

export const nightArena: ArenaDesign = {
  build,
  halo: 0.62,
  paintFloor: (f) => {
    const { surface, surfaceAlt, surround } = f.kit.theme.court;
    f.fill(surround);
    f.patches(60, f.halfX, f.halfZ, [0.8, 2.6], ['#6b472c', '#94683f', '#7a5434'], 0.4);
    f.sweeps(110, f.halfX, f.halfZ, ['#5a3a24', '#9c7046'], 0.4);
    f.pebbles(140, f.halfX, f.halfZ, [0.025, 0.06], ['#8d7460', '#6a5548', '#a88a68'], 0.8);
    f.onCourt((hw, hl) => {
      f.g.fillStyle = surface;
      f.g.fillRect(-hw, -hl, hw * 2, hl * 2);
      f.patches(40, hw, hl, [0.9, 2.6], [surfaceAlt, '#c9a072', surfaceAlt], 0.4);
      f.sweeps(110, hw, hl, [surfaceAlt, '#cfa678', '#85603d'], 0.4);
      f.pebbles(60, hw, hl, [0.014, 0.034], ['#7c5733', '#c79a64'], 0.6);
    });
    f.shadeEdges('#1c0f12', 0.7);
    f.grain(0.1);
  },
};
