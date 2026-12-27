import { BufferGeometry, CanvasTexture, Float32BufferAttribute } from 'three';
import { getMapDefinition, type ConcreteMapId, type MapDefinition } from '../../engine/maps';
import { ARENA_DESIGNS, type ArenaDesign } from './arenaDesign';
import { createFloorTexture, floorHalfSize } from './arenaFloor';
import { createArenaKit, type ArenaKit, type LavaSheet } from './arenaKit';
import type { MapCourtBounds } from './courtBounds';
import { paintCourtMarks } from './courtMarks';

/** An arena, built and ready to draw: one mesh per kind of material, empty where it has none of that kind */
export interface ArenaModel {
  readonly map: MapDefinition;
  readonly bounds: MapCourtBounds;
  readonly kit: ArenaKit;
  readonly design: ArenaDesign;
  readonly floor: BufferGeometry;
  readonly floorTexture: CanvasTexture | null;
  readonly zones: BufferGeometry;
  readonly lines: BufferGeometry;
  readonly rings: BufferGeometry;
  readonly light: BufferGeometry;
  readonly stone: BufferGeometry;
  readonly frame: BufferGeometry;
  readonly metal: BufferGeometry;
  readonly glow: BufferGeometry;
  readonly divider: BufferGeometry;
  readonly cloth: BufferGeometry;
  readonly end: BufferGeometry;
  readonly sky: BufferGeometry;
  readonly lava: BufferGeometry;
}

function buildFloor(kit: ArenaKit): BufferGeometry {
  const { x, z } = floorHalfSize(kit);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([-x, 0, z, x, 0, z, x, 0, -z, -x, 0, -z], 3));
  geometry.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geometry.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeBoundingSphere();
  return geometry;
}

function buildLava(sheets: readonly LavaSheet[]): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (const { corners } of sheets) {
    const first = positions.length / 3;
    for (const corner of corners) {
      positions.push(...corner.at);
      uvs.push(...corner.uv);
    }
    for (let i = 1; i < corners.length - 1; i++) indices.push(first, first + i, first + i + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Builds an arena around a court of any size. Whoever builds one has to dispose it (disposeArena) */
export function buildArena(mapId: ConcreteMapId, bounds: MapCourtBounds): ArenaModel {
  const map = getMapDefinition(mapId);
  const design = ARENA_DESIGNS[mapId];
  const kit = createArenaKit(map, bounds);
  design.build(kit);
  if (kit.lights.length > 0) {
    for (const batch of [kit.stone, kit.frame, kit.metal, kit.divider, kit.cloth, kit.end]) batch.lightUp(kit.lights);
  }
  const marks = paintCourtMarks(bounds, map.theme);
  return {
    map,
    bounds,
    kit,
    design,
    floor: buildFloor(kit),
    floorTexture: createFloorTexture(kit, design.paintFloor),
    zones: marks.zones.build(),
    lines: marks.lines.build(),
    rings: marks.rings.build(),
    light: kit.light.build(),
    stone: kit.stone.build(),
    frame: kit.frame.build(),
    metal: kit.metal.build(),
    glow: kit.glow.build(),
    divider: kit.divider.build(),
    cloth: kit.cloth.build(),
    end: kit.end.build(),
    sky: kit.sky.build(),
    lava: buildLava(kit.lava),
  };
}

/** Frees everything buildArena put on the GPU */
export function disposeArena(model: ArenaModel): void {
  for (const part of Object.values(model)) {
    if (part instanceof BufferGeometry || part instanceof CanvasTexture) part.dispose();
  }
}
