import { SIDES, type ArenaKit } from './arenaKit';
import { mix, shade, type Paint, type Vec3 } from './geometryBatch';

const RADIUS = 86;

/** A spot on the sky: `turn` round the horizon (0 = the far end), `height` above it (0..1 = the zenith) */
function skyPoint(turn: number, height: number, radius: number = RADIUS): Vec3 {
  const tilt = (height * Math.PI) / 2;
  return [Math.sin(turn) * Math.cos(tilt) * radius, Math.sin(tilt) * radius, -Math.cos(turn) * Math.cos(tilt) * radius];
}

/** The dome, from the horizon's color up to the zenith's */
export function buildSky(kit: ArenaKit, top: Paint, horizon: Paint): void {
  const levels = [-0.2, 0, 0.08, 0.18, 0.32, 0.55, 1];
  const tone = (h: number) => mix(horizon, top, Math.max(0, h) ** 0.6);
  const sides = 28;
  for (let l = 0; l < levels.length - 1; l++) {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const b = ((i + 1) / sides) * Math.PI * 2;
      const [low, high] = [levels[l], levels[l + 1]];
      kit.sky.face([skyPoint(a, low), skyPoint(b, low), skyPoint(b, high), skyPoint(a, high)], [tone(low), tone(low), tone(high), tone(high)]);
    }
  }
}

/** Wooded hills round the horizon, one ridge in front of the other (given far to near) */
export function buildHills(kit: ArenaKit, paints: readonly Paint[]): void {
  const sides = 72;
  paints.forEach((paint, k) => {
    const radius = RADIUS * (0.97 - k * 0.03);
    const height = (i: number) => {
      const a = (i / sides) * Math.PI * 2;
      return 0.075 - k * 0.022 + 0.028 * Math.sin(a * 5 + k * 2.1) + 0.016 * Math.sin(a * 13 + k);
    };
    for (let i = 0; i < sides; i++) {
      const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
      const low = shade(paint, 1.12);
      kit.sky.face([skyPoint(a, -0.2, radius), skyPoint(b, -0.2, radius), skyPoint(b, height(i + 1), radius), skyPoint(a, height(i), radius)], [low, low, paint, paint]);
    }
  });
}

/** The inside of a cavern: rock spires from the ground and from the roof, a hot haze behind them */
export function buildCavern(kit: ArenaKit, rock: Paint, haze: Paint): void {
  const { random, sky } = kit;
  for (let layer = 0; layer < 3; layer++) {
    const radius = RADIUS * (0.95 - layer * 0.06);
    const paint = mix(haze, rock, 0.35 + layer * 0.32);
    const count = 26 + layer * 6;
    for (let i = 0; i < count; i++) {
      const turn = ((i + random() * 0.8) / count) * Math.PI * 2;
      const wide = 0.09 + random() * 0.1;
      const lean = (random() - 0.5) * 0.06;
      for (const hangs of [false, true]) {
        const foot = hangs ? 0.62 : -0.15;
        const tip = hangs ? 0.2 + layer * 0.06 + random() * 0.26 : 0.1 + random() * (0.16 - layer * 0.03);
        const point = skyPoint(turn + lean, tip, radius);
        const near = skyPoint(turn, foot, radius);
        const [low, high] = [shade(paint, hangs ? 0.55 : 1.5), shade(paint, hangs ? 1.1 : 0.9)];
        sky.face([skyPoint(turn - wide, foot, radius), near, point], [low, low, high]);
        sky.face([near, skyPoint(turn + wide, foot, radius), point], [shade(low, 0.7), shade(low, 0.7), shade(high, 0.7)]);
      }
    }
  }
}

/** Fair-weather clouds low over the stands, the same at both ends */
export function buildClouds(kit: ArenaKit, light: Paint, dark: Paint): void {
  const { random, sky } = kit;
  for (const side of SIDES) {
    for (let c = 0; c < 7; c++) {
      const turn = (side < 0 ? Math.PI : 0) + (c / 6 - 0.5) * 2.5 + (random() - 0.5) * 0.2;
      const height = 0.13 + random() * 0.16;
      const size = 4 + random() * 4;
      const puffs = 5;
      for (let i = 0; i < puffs; i++) {
        const along = (i / (puffs - 1) - 0.5) * 2;
        const [x, y, z] = skyPoint(turn + along * size * 0.017, height, RADIUS * 0.9);
        const r = size * (0.62 - Math.abs(along) * 0.3) * (0.85 + random() * 0.3);
        sky.lump(x, y + r * 0.2, z, [r, r * 0.55, r], mix(dark, light, 0.75), random, { rough: 0.08, sides: 8, rings: 5, vary: 0.02 });
      }
    }
  }
}

/** A sky full of stars */
export function buildStars(kit: ArenaKit, count: number, paint: Paint): void {
  const { random, sky } = kit;
  for (let i = 0; i < count; i++) {
    const turn = random() * Math.PI * 2;
    const height = 0.05 + random() ** 1.4 * 0.75;
    const size = 0.0016 + random() ** 3 * 0.004;
    const color = shade(paint, 0.45 + random() * 0.75);
    sky.face([skyPoint(turn - size, height), skyPoint(turn, height - size * 0.7), skyPoint(turn + size, height), skyPoint(turn, height + size * 0.7)], color);
  }
}
