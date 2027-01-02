import { CENTER_CIRCLE_RADIUS, SPAWN_PEDESTAL_RADIUS, TEAM_COLORS } from '../../engine/constants';
import type { MapTheme } from '../../engine/maps';
import type { MapCourtBounds } from './courtBounds';
import { GroundBatch } from './geometryBatch';

/** Everything painted on the court. It lies under every skill's ground marks, which start at y = 0.02 */
export interface CourtMarks {
  /** Team zones, and the dark edges that set the lines off from the floor */
  readonly zones: GroundBatch;
  readonly lines: GroundBatch;
  /** Spawn rings: they give off their own light */
  readonly rings: GroundBatch;
}

const ZONE_Y = 0.006;
const EDGE_Y = 0.009;
const LINE_Y = 0.013;
const RING_Y = 0.016;

/** Width of the boundary lines, how far in from the side and end walls their middle runs, and the center line's width */
const LINE_WIDTH = 0.11;
const LINE_INSET = 0.07;
const CENTER_LINE_WIDTH = 0.15;

/** Draws the court exactly on its bounds: outer lines, center line and circle, both teams' zones, baselines and spawn rings */
export function paintCourtMarks(bounds: MapCourtBounds, theme: MapTheme): CourtMarks {
  const { halfWidth, halfLength, baselineZ, laneHalfWidth, spawnXs, scale } = bounds;
  const { line, lineEdge } = theme.court;
  const zones = new GroundBatch();
  const lines = new GroundBatch();
  const rings = new GroundBatch();

  for (const [sideZ, palette, tint] of [
    // Blue over warm sand turns gray unless it is laid on thicker
    [1, TEAM_COLORS.blue, 0.52],
    [-1, TEAM_COLORS.red, 0.36],
  ] as const) {
    const depth = halfLength - baselineZ;
    zones.rect(0, sideZ * (baselineZ + depth / 2), halfWidth * 2 - 0.24, depth - 0.16, ZONE_Y, palette.primary, tint);
    // The baseline: as wide as the lane a fighter can walk
    zones.rect(0, sideZ * baselineZ, laneHalfWidth * 2 + 0.06, 0.16, EDGE_Y, lineEdge, 0.4);
    lines.rect(0, sideZ * baselineZ, laneHalfWidth * 2, 0.08, LINE_Y, palette.light, 0.92);
    for (const sideX of [-1, 1]) lines.rect(sideX * laneHalfWidth, sideZ * baselineZ, 0.09, 0.34, LINE_Y, palette.light);
  }

  const x = halfWidth - LINE_INSET;
  const z = halfLength - LINE_INSET;
  const w = halfWidth * 2 - 0.06;
  const l = halfLength * 2 - 0.06;
  for (const side of [-1, 1]) {
    zones.rect(side * x, 0, LINE_WIDTH * 2.1, l, EDGE_Y, lineEdge, 0.42);
    zones.rect(0, side * z, w, LINE_WIDTH * 2.1, EDGE_Y, lineEdge, 0.42);
    lines.rect(side * x, 0, LINE_WIDTH, l, LINE_Y, line);
    lines.rect(0, side * z, w, LINE_WIDTH, LINE_Y, line);
  }
  const circle = CENTER_CIRCLE_RADIUS * scale;
  const spot = 0.62 * scale;
  zones.rect(0, 0, w, CENTER_LINE_WIDTH * 1.9, EDGE_Y, lineEdge, 0.42);
  zones.ring(0, 0, circle - 0.21, circle + 0.07, EDGE_Y, lineEdge, 0.42, 0.42, 72);
  lines.rect(0, 0, w - 0.1, CENTER_LINE_WIDTH, LINE_Y, line);
  lines.ring(0, 0, circle - 0.14, circle, LINE_Y, line, 1, 1, 72);
  zones.ring(0, 0, 0, spot, EDGE_Y, lineEdge, 0.62, 0.62, 40);
  lines.ring(0, 0, spot - 0.1, spot, LINE_Y, line, 1, 1, 40);

  for (const [sideZ, palette] of [
    [1, TEAM_COLORS.blue],
    [-1, TEAM_COLORS.red],
  ] as const) {
    for (const spawnX of spawnXs) {
      const at = [sideZ * spawnX, sideZ * baselineZ] as const;
      rings.ring(...at, SPAWN_PEDESTAL_RADIUS - 0.2, SPAWN_PEDESTAL_RADIUS + 0.06, RING_Y, '#1f2738');
      rings.ring(...at, 0, SPAWN_PEDESTAL_RADIUS - 0.2, RING_Y, palette.glow, 0.16, 0.34);
      rings.ring(...at, SPAWN_PEDESTAL_RADIUS - 0.1, SPAWN_PEDESTAL_RADIUS, RING_Y, palette.light);
    }
  }
  return { zones, lines, rings };
}

/** Light spilling from glowing lines onto the floor on both sides of them */
export function addLineGlow(light: GroundBatch, bounds: MapCourtBounds, paint: string, reach: number, strength: number): void {
  const x = bounds.halfWidth - LINE_INSET;
  const z = bounds.halfLength - LINE_INSET;
  const y = 0.018;
  for (const side of [-1, 1]) {
    for (const out of [-1, 1]) {
      const nearX = side * x + out * (LINE_WIDTH / 2);
      const farX = nearX + out * reach;
      const [x0, x1, a0, a1] = nearX < farX ? [nearX, farX, strength, 0] : [farX, nearX, 0, strength];
      light.quad([x0, z], [x1, z], [x1, -z], [x0, -z], y, paint, [a0, a1, a1, a0]);
      const nearZ = side * z + out * (LINE_WIDTH / 2);
      const farZ = nearZ + out * reach;
      const [z0, z1, b0, b1] = nearZ < farZ ? [nearZ, farZ, strength, 0] : [farZ, nearZ, 0, strength];
      light.quad([-x, z1], [x, z1], [x, z0], [-x, z0], y, paint, [b1, b1, b0, b0]);
    }
  }
  for (const out of [-1, 1]) {
    const near = out * (CENTER_LINE_WIDTH / 2);
    const far = near + out * reach;
    const [z0, z1, b0, b1] = near < far ? [near, far, strength, 0] : [far, near, 0, strength];
    light.quad([-x, z1], [x, z1], [x, z0], [-x, z0], y, paint, [b1, b1, b0, b0]);
  }
  const circle = CENTER_CIRCLE_RADIUS * bounds.scale;
  light.ring(0, 0, circle, circle + reach * 0.8, y, paint, strength * 0.8, 0, 64);
  light.ring(0, 0, Math.max(0, circle - 0.14 - reach * 0.8), circle - 0.14, y, paint, 0, strength * 0.8, 64);
}
