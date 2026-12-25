import type { Group, Mesh, MeshBasicMaterial, Sprite } from 'three';
import { GODS_HAND_RADIUS } from '../engine/warriors/constants/gods_knight_skills';
import {
  createGodsHandRequiemRings,
  createGodsHandRequiemSprite,
  GODS_HAND_REQUIEM_RIM_SKULLS,
  GODS_HAND_REQUIEM_SKULLS,
  GODS_HAND_REQUIEM_WISPS,
  godsHandRequiemRimSkull,
  godsHandRequiemRings,
  godsHandRequiemSkull,
  godsHandRequiemWisp,
  type GodsHandRequiemFrame,
  type GodsHandRequiemSprite,
} from './godsHandRequiemVisuals';
import { REQUIEM_RING_TEX_PEAK } from './requiemSpectralTextures';

/**
 * The parts of one hand's Requiem look that GodsHandRequiemFx mounts, and drawGodsHandRequiem, which stands
 * them on the hand's ground spot each frame from godsHandRequiemVisuals' shares. GodsHandLayer keeps one set
 * of refs per hand slot.
 */

/** The ring texture's bright band sits this far out (a share of the plane's half-size: requiemSpectralTextures) */
export const GODS_HAND_REQUIEM_RING_TEX_PEAK = REQUIEM_RING_TEX_PEAK;

/** One hand's look, handed out by GodsHandRequiemFx as it mounts */
export interface GodsHandRequiemFxRefs {
  root: Group | null;
  column: Mesh | null;
  columnMat: MeshBasicMaterial | null;
  mist: Mesh | null;
  mistMat: MeshBasicMaterial | null;
  shock: Mesh | null;
  shockMat: MeshBasicMaterial | null;
  skulls: (Sprite | null)[];
  rims: (Sprite | null)[];
  wisps: (Sprite | null)[];
}

export function emptyGodsHandRequiemFxRefs(): GodsHandRequiemFxRefs {
  return {
    root: null,
    column: null,
    columnMat: null,
    mist: null,
    mistMat: null,
    shock: null,
    shockMat: null,
    skulls: new Array<Sprite | null>(GODS_HAND_REQUIEM_SKULLS).fill(null),
    rims: new Array<Sprite | null>(GODS_HAND_REQUIEM_RIM_SKULLS).fill(null),
    wisps: new Array<Sprite | null>(GODS_HAND_REQUIEM_WISPS).fill(null),
  };
}

type GodsHandRequiemListPart = 'skulls' | 'rims' | 'wisps';
type GodsHandRequiemSinglePart = Exclude<keyof GodsHandRequiemFxRefs, GodsHandRequiemListPart>;
export type GodsHandRequiemPart = GodsHandRequiemSinglePart | GodsHandRequiemListPart;
/** What GodsHandRequiemFx hands out for a part (one of a list's sprites, for a skull or wisp) */
export type GodsHandRequiemPartEl<K extends GodsHandRequiemPart> = K extends GodsHandRequiemSinglePart
  ? GodsHandRequiemFxRefs[K]
  : Sprite | null;
/** GodsHandRequiemFx hands each part to this as it mounts (null as it unmounts); `index` places a list's sprite */
export type GodsHandRequiemFxSink = <K extends GodsHandRequiemPart>(
  part: K,
  el: GodsHandRequiemPartEl<K>,
  index?: number,
) => void;

/** Keeps one part GodsHandRequiemFx handed out (call it from the sink, never during render) */
export function storeGodsHandRequiemPart<K extends GodsHandRequiemPart>(
  refs: GodsHandRequiemFxRefs,
  part: K,
  el: GodsHandRequiemPartEl<K>,
  index = 0,
): void {
  if (part === 'skulls') refs.skulls[index] = el as Sprite | null;
  else if (part === 'rims') refs.rims[index] = el as Sprite | null;
  else if (part === 'wisps') refs.wisps[index] = el as Sprite | null;
  else (refs as unknown as Record<string, unknown>)[part] = el;
}

const sprite = createGodsHandRequiemSprite();
const rings = createGodsHandRequiemRings();

function placeSprite(s: Sprite | null, p: Readonly<GodsHandRequiemSprite>): void {
  if (!s) return;
  s.visible = p.opacity > 0.003;
  if (!s.visible) return;
  s.position.set(p.x, p.y, p.z);
  s.scale.set(p.w, p.h, 1);
  s.material.opacity = p.opacity;
  s.material.rotation = p.spin;
}

function placeRing(mesh: Mesh | null, mat: MeshBasicMaterial | null, radius: number, opacity: number): void {
  if (!mesh || !mat) return;
  mesh.visible = opacity > 0.003 && radius > 0;
  if (!mesh.visible) return;
  // (the plane lies flat: its own x and y are the court's x and z)
  const s = radius / GODS_HAND_REQUIEM_RING_TEX_PEAK;
  mesh.scale.set(s, s, 1);
  mat.opacity = opacity;
}

/** Stands one hand's look on its ground spot (x, z) for this frame, from its frame (hidden at level 0) */
export function drawGodsHandRequiem(fx: GodsHandRequiemFxRefs, x: number, z: number, f: Readonly<GodsHandRequiemFrame>): void {
  const root = fx.root;
  if (!root) return;
  root.visible = f.level > 0.003;
  if (!root.visible) return;
  root.position.set(x, 0, z);
  godsHandRequiemRings(f, rings);
  if (fx.column && fx.columnMat) {
    fx.column.visible = rings.column > 0.002;
    const across = f.reach / GODS_HAND_RADIUS;
    fx.column.scale.set(across, 1, across);
    fx.columnMat.opacity = rings.column;
  }
  placeRing(fx.mist, fx.mistMat, rings.mistRadius, rings.mistOpacity);
  placeRing(fx.shock, fx.shockMat, rings.shockRadius, rings.shockOpacity);
  for (let k = 0; k < fx.skulls.length; k++) placeSprite(fx.skulls[k], godsHandRequiemSkull(k, f, sprite));
  for (let j = 0; j < fx.rims.length; j++) placeSprite(fx.rims[j], godsHandRequiemRimSkull(j, f, rings, sprite));
  for (let w = 0; w < fx.wisps.length; w++) placeSprite(fx.wisps[w], godsHandRequiemWisp(w, f, sprite));
}
