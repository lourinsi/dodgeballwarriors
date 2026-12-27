import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Object3D,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type Group,
  type InstancedMesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  type Mesh,
  type Sprite,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameSimulation } from '../engine/simulation';
import { BOAR_MUD_PUDDLE_DURATION_SEC, BOAR_MUD_PUDDLE_RADIUS, BOAR_MUD_PUDDLE_SLOW_MULT } from '../engine/warriors/constants/boar_skills';
import { gameSettings } from '../game/settings';
import {
  MUD_BLOBS,
  MUD_BREAK_SEC,
  MUD_CLODS,
  MUD_DROPS,
  MUD_PUDDLE_POOL,
  mudBurstZ,
  mudClodFrame,
  mudDropFrame,
  mudLabelScale,
  mudPuddleFrame,
  mudSurface,
  type MudBit,
} from './mudPuddleVisuals';

const FLOOR_ROTATION: [number, number, number] = [-Math.PI / 2, 0, 0];
/** Just over the court's lines; each pooled puddle a hair higher, so overlapping ones never flicker */
const FLOOR_Y = 0.022;
const FLOOR_STEP_Y = 0.0012;
const LABEL_WIDTH = 1.75;
const LABEL_HEIGHT = LABEL_WIDTH / 3.8;
/** The rings round it: the outer one's edge is exactly where the slow ends */
const RING_COLOR = '#ffbd8c';
const CLOD_COLORS = ['#7b4a28', '#8f5a33', '#66391d', '#a06a3f'].map((c) => new Color(c));
const UP = new Vector3(0, 1, 0);

interface PuddleRefs {
  root: Group | null;
  mud: Mesh | null;
  mudMat: MeshStandardMaterial | null;
  stainMat: MeshBasicMaterial | null;
  ringMat: MeshBasicMaterial | null;
  label: Sprite | null;
}

/** The mud and its bubbles as one mesh */
function createMudGeometry(): BufferGeometry {
  const { positions, indices } = mudSurface();
  const surface = new BufferGeometry();
  surface.setAttribute('position', new Float32BufferAttribute(positions, 3));
  surface.setIndex(indices);
  surface.computeVertexNormals();
  const parts = [surface];
  for (const blob of MUD_BLOBS) {
    const sphere = new SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    sphere.deleteAttribute('uv');
    sphere.scale(blob.size, blob.height, blob.size);
    sphere.translate(blob.x, 0.02, blob.z);
    parts.push(sphere);
  }
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

/** A clod of dried mud: a lump with flat broken faces, each one its own way round */
function createClodGeometry(): BufferGeometry {
  const geometry = new DodecahedronGeometry(1, 0);
  geometry.scale(1, 0.82, 0.92);
  return geometry;
}

/** "MUD PUDDLE!" over its slow, as tuned, beside a running boot */
function createLabelTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 200;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.fillStyle = 'rgba(62, 40, 24, 0.8)';
  g.beginPath();
  g.roundRect(4, 4, 752, 192, 96);
  g.fill();
  // The boot, and the speed lines behind its heel
  g.fillStyle = '#ffb27a';
  g.fill(new Path2D('M98 34 L146 50 L140 92 Q146 106 176 116 Q192 124 190 142 L96 142 Q84 118 92 92 Z'));
  g.fillRect(60, 152, 130, 11);
  g.fillRect(42, 110, 40, 10);
  g.fillRect(52, 86, 32, 10);
  g.fillRect(34, 134, 46, 10);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = '900 74px Fredoka, Nunito, sans-serif';
  g.fillText('MUD PUDDLE!', 216, 68, 500);
  g.fillStyle = '#fff4e8';
  g.font = '900 64px Fredoka, Nunito, sans-serif';
  g.fillText(`−${Math.round((1 - BOAR_MUD_PUDDLE_SLOW_MULT) * 100)}% SPEED`, 216, 138, 500);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * Boar's Mud Puddles (state.mudPuddles): glossy mud flat on the court over exactly the ground that slows
 * (BOAR_MUD_PUDDLE_RADIUS), from the tick one lands to the tick it dries up, with the boulder that
 * made it breaking up over it. Each side's newest one carries a "MUD PUDDLE!" label.
 * Reads the simulation, never writes it.
 */
export function MudPuddleLayer({ simulation }: { simulation: GameSimulation }) {
  const refs = useRef<PuddleRefs[]>(
    Array.from({ length: MUD_PUDDLE_POOL }, () => ({
      root: null,
      mud: null,
      mudMat: null,
      stainMat: null,
      ringMat: null,
      label: null,
    })),
  );
  const geometry = useMemo(() => createMudGeometry(), []);
  const clodGeometry = useMemo(() => createClodGeometry(), []);
  const labelTexture = useMemo(() => createLabelTexture(), []);
  const clodsRef = useRef<InstancedMesh>(null);
  const dropsRef = useRef<InstancedMesh>(null);
  /** Seconds since each live puddle's boulder broke, by puddle id */
  const breakAges = useRef(new Map<number, number>());
  const scratch = useRef({
    bit: { x: 0, y: 0, z: 0, size: 0, spin: 0, vx: 0, vy: 0, vz: 0 } as MudBit,
    at: new Object3D(),
    dir: new Vector3(),
  });
  useEffect(
    () => () => {
      geometry.dispose();
      clodGeometry.dispose();
      labelTexture?.dispose();
    },
    [geometry, clodGeometry, labelTexture],
  );

  useFrame(({ camera }, delta) => {
    const puddles = simulation.getState().mudPuddles;
    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    const newest = [0, 0];
    for (const p of puddles) newest[p.ownerTeam] = Math.max(newest[p.ownerTeam], p.id);
    // More live than the pool holds: the oldest go undrawn
    const from = Math.max(0, puddles.length - MUD_PUDDLE_POOL);
    // The break runs on the frame clock, straight through the hit's freeze, as a Skeleton Ball's bones do
    // (never behind the puddle's own age: one first seen late, in a snapshot, does not break again)
    const ages = breakAges.current;
    for (const id of ages.keys()) if (!puddles.some((p) => p.id === id)) ages.delete(id);
    for (const p of puddles) {
      const last = ages.get(p.id);
      ages.set(p.id, Math.max(BOAR_MUD_PUDDLE_DURATION_SEC - p.timer, last === undefined ? 0 : last + Math.min(delta, 0.05)));
    }
    const { bit, at, dir } = scratch.current;
    const clods = clodsRef.current;
    const drops = dropsRef.current;
    let clodCount = 0;
    let dropCount = 0;
    for (let i = 0; i < MUD_PUDDLE_POOL; i++) {
      const slot = refs.current[i];
      if (!slot.root) continue;
      const puddle = puddles[from + i];
      slot.root.visible = puddle !== undefined;
      if (!puddle) continue;
      const breakAge = ages.get(puddle.id) ?? MUD_BREAK_SEC;
      const burstZ = mudBurstZ(puddle.z, simulation.getCourt().p1BaselineZ);
      const { opacity, height, spread } = mudPuddleFrame(puddle.timer, lessAnim, breakAge);
      slot.root.position.set(puddle.x, FLOOR_Y + i * FLOOR_STEP_Y, puddle.z);
      if (slot.mud) {
        slot.mud.rotation.y = puddle.id * 2.4;
        // Out from under the boulder, wherever over the puddle it broke
        slot.mud.scale.set(spread, height, spread);
        slot.mud.position.z = burstZ * (1 - spread);
      }
      if (slot.mudMat) slot.mudMat.opacity = opacity;
      if (slot.stainMat) slot.stainMat.opacity = opacity * 0.2;
      if (slot.ringMat) slot.ringMat.opacity = opacity * 0.62;
      if (slot.label) {
        slot.label.visible = puddle.id === newest[puddle.ownerTeam];
        // On its near side, whichever end of the court the camera stands at
        const dx = camera.position.x - puddle.x;
        const dz = camera.position.z - puddle.z;
        const reach = (BOAR_MUD_PUDDLE_RADIUS + LABEL_HEIGHT * 0.6) / (Math.hypot(dx, dz) || 1);
        slot.label.position.set(dx * reach, 0.12, dz * reach);
        slot.label.material.opacity = opacity * 0.95;
        const pop = mudLabelScale(breakAge, lessAnim);
        slot.label.scale.set(LABEL_WIDTH * pop, LABEL_HEIGHT * pop, 1);
      }

      // The breaking boulder: its clods, and the spatter of drops stretched along their flight
      if (breakAge >= MUD_BREAK_SEC) continue;
      for (let c = 0; clods && c < MUD_CLODS; c++) {
        mudClodFrame(puddle.id, c, breakAge, burstZ, lessAnim, bit);
        if (bit.size <= 1e-3) continue;
        at.position.set(puddle.x + bit.x, bit.y, puddle.z + bit.z);
        at.rotation.set(bit.spin, bit.spin * 0.7 + c, c * 1.3);
        // Broken pieces, not balls: each one a different slab
        at.scale.set(bit.size * (1.05 + (c % 3) * 0.14), bit.size * (0.72 + (c % 4) * 0.09), bit.size);
        at.updateMatrix();
        clods.setMatrixAt(clodCount, at.matrix);
        clods.setColorAt(clodCount, CLOD_COLORS[c % CLOD_COLORS.length]);
        clodCount += 1;
      }
      for (let d = 0; drops && d < MUD_DROPS; d++) {
        mudDropFrame(puddle.id, d, breakAge, burstZ, lessAnim, bit);
        if (bit.size <= 1e-3) continue;
        at.position.set(puddle.x + bit.x, bit.y, puddle.z + bit.z);
        dir.set(bit.vx, bit.vy, bit.vz);
        const speed = dir.length();
        at.quaternion.setFromUnitVectors(UP, dir.divideScalar(speed || 1));
        at.scale.set(bit.size, bit.size * (1 + speed * 0.5), bit.size);
        at.updateMatrix();
        drops.setMatrixAt(dropCount, at.matrix);
        dropCount += 1;
      }
    }
    if (clods) {
      const prevCount = clods.count;
      clods.count = clodCount;
      if (clodCount > 0 || prevCount > 0) {
        clods.instanceMatrix.needsUpdate = true;
        if (clods.instanceColor) clods.instanceColor.needsUpdate = true;
      }
    }
    if (drops) {
      const prevCount = drops.count;
      drops.count = dropCount;
      if (dropCount > 0 || prevCount > 0) {
        drops.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group name="mud-puddles">
      {Array.from({ length: MUD_PUDDLE_POOL }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i].root = el;
          }}
          visible={false}
        >
          <mesh rotation={FLOOR_ROTATION}>
            <circleGeometry args={[BOAR_MUD_PUDDLE_RADIUS, 56]} />
            <meshBasicMaterial
              ref={(el) => {
                refs.current[i].stainMat = el;
              }}
              color={RING_COLOR}
              transparent
              opacity={0}
              depthWrite={false}
            />
          </mesh>
          <mesh rotation={FLOOR_ROTATION} position={[0, 0.0004, 0]}>
            <ringGeometry args={[BOAR_MUD_PUDDLE_RADIUS * 0.94, BOAR_MUD_PUDDLE_RADIUS, 72]} />
            <meshBasicMaterial
              color={RING_COLOR}
              ref={(el) => {
                refs.current[i].ringMat = el;
              }}
              transparent
              opacity={0}
              depthWrite={false}
            />
          </mesh>
          <mesh
            ref={(el) => {
              refs.current[i].mud = el;
            }}
            geometry={geometry}
            position={[0, 0.0008, 0]}
            receiveShadow
          >
            <meshStandardMaterial
              ref={(el) => {
                refs.current[i].mudMat = el;
              }}
              color="#61402a"
              roughness={0.24}
              metalness={0.05}
              transparent
              opacity={0}
            />
          </mesh>
          <sprite
            ref={(el) => {
              refs.current[i].label = el;
            }}
            scale={[LABEL_WIDTH, LABEL_HEIGHT, 1]}
          >
            <spriteMaterial map={labelTexture} transparent opacity={0} depthWrite={false} />
          </sprite>
        </group>
      ))}
      <instancedMesh
        ref={clodsRef}
        args={[clodGeometry, undefined, MUD_PUDDLE_POOL * MUD_CLODS]}
        count={0}
        frustumCulled={false}
      >
        <meshStandardMaterial flatShading roughness={0.85} />
      </instancedMesh>
      <instancedMesh
        ref={dropsRef}
        args={[undefined, undefined, MUD_PUDDLE_POOL * MUD_DROPS]}
        count={0}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#4d2f1b" roughness={0.35} />
      </instancedMesh>
    </group>
  );
}
