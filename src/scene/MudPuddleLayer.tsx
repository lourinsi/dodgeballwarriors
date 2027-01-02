import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferGeometry,
  Color,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Object3D,
  SphereGeometry,
  Vector3,
  type Group,
  type InstancedMesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  type Mesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameSimulation } from '../engine/simulation';
import { BOAR_MUD_PUDDLE_DURATION_SEC, BOAR_MUD_PUDDLE_RADIUS } from '../engine/warriors/constants/boar_skills';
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
  mudPuddleFrame,
  mudSurface,
  type MudBit,
} from './mudPuddleVisuals';

const FLOOR_ROTATION: [number, number, number] = [-Math.PI / 2, 0, 0];
/** Just over the court's lines; each pooled puddle a hair higher, so overlapping ones never flicker */
const FLOOR_Y = 0.022;
const FLOOR_STEP_Y = 0.0012;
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

/**
 * Boar's Mud Puddles (state.mudPuddles): glossy mud flat on the court over exactly the ground that slows
 * (BOAR_MUD_PUDDLE_RADIUS), from the tick one lands to the tick it dries up, with the boulder that
 * made it breaking up over it.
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
    })),
  );
  const geometry = useMemo(() => createMudGeometry(), []);
  const clodGeometry = useMemo(() => createClodGeometry(), []);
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
    },
    [geometry, clodGeometry],
  );

  useFrame((_, delta) => {
    const puddles = simulation.getState().mudPuddles;
    const lessAnim = gameSettings.getSnapshot().lessAnimation;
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
