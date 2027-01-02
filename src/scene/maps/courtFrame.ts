import { PROJECTILE_SPAWN_Y, TEAM_COLORS } from '../../engine/constants';
import type { MapDividerStyle } from '../../engine/maps';
import { CORNERS, SIDES, type ArenaKit } from './arenaKit';
import { PLINTH } from './arenaLayout';
import { chain, sagging } from './parts';
import { mix, shade, vary, type Paint } from './geometryBatch';

/** The team on this end's side: Team 0 (Blue) owns +z */
function teamPalette(sideZ: number) {
  return sideZ > 0 ? TEAM_COLORS.blue : TEAM_COLORS.red;
}

export interface FrameOptions {
  readonly stone: Paint;
  readonly light: Paint;
  readonly dark: Paint;
  /** Edges of the team cloth, caps of the pillars */
  readonly trim: Paint;
  /** How far the stones have weathered: 0 cut to size .. 1 crumbling */
  readonly worn?: number;
  readonly bevel?: number;
}

/**
 * The low walls right round the court, exactly where balls bounce: along both sides, behind both
 * baselines, and a pillar on every corner. A band in the team's color runs along its half.
 */
export function buildCourtFrame(kit: ArenaKit, o: FrameOptions): void {
  const { frame, random, layout } = kit;
  const { bounds, sideWallX, endWallZ } = layout;
  const worn = o.worn ?? 0;
  const bevel = o.bevel ?? 0.05;

  /** One stone of a low wall, `length` along x, with its capstone */
  const stone = (length: number) => {
    const h = 0.54 * (1 - worn * random() * 0.22);
    const gap = 0.02 + worn * 0.03;
    const paint = vary(o.stone, random, 0.05 + worn * 0.07);
    frame.box(0, 0, 0, length - gap, h, 0.76, paint, { bevel: 0.02, foot: shade(o.dark, 1.05) });
    if (random() < worn * 0.34) return;
    frame.box((random() - 0.5) * worn * 0.12, h, 0, length - gap * 1.4, 0.13, 0.84, vary(o.light, random, 0.04 + worn * 0.05), { bevel });
  };
  const run = (from: number, to: number, place: (middle: number, draw: () => void) => void) => {
    const count = Math.max(1, Math.round((to - from) / 1.08));
    const length = (to - from) / count;
    for (let i = 0; i < count; i++) place(from + (i + 0.5) * length, () => stone(length));
  };

  const tilt = () => (random() - 0.5) * worn * 0.07;
  for (const sideX of SIDES) {
    for (const sideZ of SIDES) {
      const from = 0.46;
      const to = bounds.halfLength - 0.12;
      run(from, to, (z, draw) => frame.at(sideX * sideWallX, 0, sideZ * z, (sideX * Math.PI) / 2 + tilt(), draw));
      const band = to - from - 0.3;
      frame.box(sideX * (sideWallX - 0.39), 0.3, sideZ * (from + to) * 0.5, 0.045, 0.15, band, teamPalette(sideZ).primary, { bottom: true });
    }
  }
  for (const sideZ of SIDES) {
    const palette = teamPalette(sideZ);
    const half = bounds.halfWidth - 0.1;
    run(-half, half, (x, draw) => frame.at(x, 0, sideZ * endWallZ, tilt(), draw));
    // Team cloth over the middle of the end wall
    const w = 2.5 * bounds.scale;
    frame.box(0, 0, sideZ * endWallZ, w, 0.7, 0.92, palette.primary, { bevel: 0.05, top: mix(palette.primary, palette.light, 0.4), foot: palette.dark });
    for (const side of SIDES) frame.box((side * (w - 0.16)) / 2, 0, sideZ * endWallZ, 0.17, 0.72, 0.945, o.trim, { bevel: 0.05 });
  }
}

/** The four corner pillars. `ornament` draws what stands on each, given the height of its top */
export function buildCorners(
  kit: ArenaKit,
  o: FrameOptions & { readonly height?: number },
  ornament: (x: number, y: number, z: number, sideX: number, sideZ: number, scale: number) => void,
): void {
  const { frame, layout } = kit;
  const { scale } = layout.corner;
  const body = o.height ?? 1.05;
  for (const [sideX, sideZ] of CORNERS) {
    const x = sideX * layout.corner.x;
    const z = sideZ * layout.corner.z;
    const palette = teamPalette(sideZ);
    frame.at(
      x,
      0,
      z,
      0,
      () => {
        frame.box(0, 0, 0, PLINTH, 0.3, PLINTH, shade(o.stone, 0.9), { bevel: 0.05, foot: shade(o.dark, 0.9) });
        frame.box(0, 0.3, 0, 0.9, body, 0.9, o.stone, { foot: shade(o.stone, 0.82) });
        frame.box(0, 0.3 + body * 0.52, 0, 0.955, 0.2, 0.955, palette.primary, { top: palette.light, bottom: true });
        frame.box(0, 0.3 + body, 0, 1.08, 0.2, 1.08, o.light, { bevel: 0.06, bottom: true });
      },
      scale,
    );
    ornament(x, (0.5 + body) * scale, z, sideX, sideZ, scale);
  }
}

/** How high a rope or chain hangs at its posts, and how far it sags: under the balls that cross it */
const LINE_HEIGHT = PROJECTILE_SPAWN_Y - 0.33;
const LINE_SAG = 0.1;

export interface DividerOptions {
  readonly post: Paint;
  readonly postLight: Paint;
  readonly trim: Paint;
  readonly line?: Paint;
}

/** Marks the center line at both side walls; ropes and chains also hang low across the court */
export function buildDivider(kit: ArenaKit, style: MapDividerStyle, o: DividerOptions): void {
  const { frame, metal, divider, layout } = kit;
  const { sideWallX, bounds } = layout;
  const span = sideWallX - 0.24;
  const width = style === 'stone_posts' ? 0.96 : 0.92;
  for (const side of SIDES) {
    const x = side * (bounds.halfWidth + width / 2 + 0.01);
    if (style === 'stone_posts') {
      frame.box(x, 0, 0, width, 0.92, 0.9, o.post, { bevel: 0.06, foot: shade(o.post, 0.72), top: o.postLight });
      metal.box(x, 0.92, 0, 0.7, 0.13, 0.66, o.trim, { bevel: 0.04 });
      continue;
    }
    frame.box(x, 0, 0, width, 0.62, 0.88, o.post, { bevel: 0.05, foot: shade(o.post, 0.7), top: o.postLight });
    if (style === 'rope') {
      frame.tube(side * span, 0, 0, 0.12, 1.02, o.trim, { top: 0.1, sides: 7, faceted: true, foot: shade(o.trim, 0.6), capColor: shade(o.trim, 1.5) });
      for (const y of [-0.06, 0, 0.06]) frame.tube(side * span, LINE_HEIGHT + y - 0.03, 0, 0.15, 0.055, o.line ?? o.trim, { sides: 8 });
    } else if (style === 'gold_rope') {
      metal.tube(side * span, 0, 0, 0.17, 0.12, o.trim, { top: 0.13, sides: 10 });
      metal.tube(side * span, 0.1, 0, 0.07, 0.86, o.trim, { sides: 8 });
      metal.ball(side * span, 1.04, 0, 0.13, o.trim, 10);
    } else {
      metal.tube(side * span, 0, 0, 0.13, 0.96, o.trim, { top: 0.1, sides: 6, faceted: true, foot: shade(o.trim, 0.6) });
      metal.tube(side * span, 0.94, 0, 0.18, 0.36, shade(o.trim, 1.3), { top: 0, sides: 6, faceted: true });
    }
  }
  if (style === 'stone_posts') return;
  const from = [-span, LINE_HEIGHT, 0] as const;
  const to = [span, LINE_HEIGHT, 0] as const;
  const paint = o.line ?? o.trim;
  if (style === 'chain') chain(divider, sagging(from, to, LINE_SAG, Math.round((span * 2) / 0.23)), 0.13, paint);
  else divider.cord(sagging(from, to, LINE_SAG, 26), 0.05, paint, { sides: 6 });
}
