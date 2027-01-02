import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Color,
  DodecahedronGeometry,
  InstancedMesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
} from 'three';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';

const RUBBLE_POOL_SIZE = 72;
const DUST_POOL_SIZE = 56;
const DM_PREQUAKE_END = 0.14;
const RUBBLE_GRAVITY = 18;
const RUBBLE_PALETTE = ['#8c7d6b', '#6e6254', '#a69580', '#544a40'] as const;

interface RubbleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  age: number;
  maxAge: number;
  scale: number;
  bounced: boolean;
}

interface DustSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  baseScale: number;
}

/**
 * Render-only instanced rubble chunks and rising dust plumes along the shrinking
 * Deathmatch perimeter. Uses bounded pools with zero per-frame allocations and
 * cleans up cleanly on reset or when Less Animation is enabled.
 */
export function DeathmatchQuakeVfx({ session }: { session: GameSession }) {
  const rubbleRef = useRef<InstancedMesh>(null);
  const dustRef = useRef<InstancedMesh>(null);

  const rubbleGeo = useMemo(() => new DodecahedronGeometry(0.15, 0), []);
  const rubbleMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.9,
        metalness: 0.05,
        flatShading: true,
      }),
    [],
  );
  const dustGeo = useMemo(() => new SphereGeometry(0.28, 8, 8), []);
  const dustMat = useMemo(
    () =>
      new MeshLambertMaterial({
        color: '#ddd0bc',
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    [],
  );

  useEffect(
    () => () => {
      rubbleGeo.dispose();
      rubbleMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
    },
    [rubbleGeo, rubbleMat, dustGeo, dustMat],
  );

  const rubblePool = useRef<RubbleSlot[]>(
    Array.from({ length: RUBBLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
      age: 0,
      maxAge: 0.9,
      scale: 1,
      bounced: false,
    })),
  );

  const dustPool = useRef<DustSlot[]>(
    Array.from({ length: DUST_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      maxAge: 0.75,
      baseScale: 1,
    })),
  );

  const stateRef = useRef({
    prevProgress: 0,
    wasActive: false,
    rubbleCursor: 0,
    dustCursor: 0,
    rubbleTimer: 0,
    dustTimer: 0,
    dummy: new Object3D(),
    color: new Color(),
    colorsReady: false,
  });

  useFrame((_, rawDelta) => {
    const rubbleMesh = rubbleRef.current;
    const dustMesh = dustRef.current;
    if (!rubbleMesh || !dustMesh) return;

    const s = stateRef.current;
    if (!s.colorsReady) {
      for (let i = 0; i < RUBBLE_POOL_SIZE; i++) {
        s.color.set(RUBBLE_PALETTE[i % RUBBLE_PALETTE.length]);
        rubbleMesh.setColorAt(i, s.color);
      }
      if (rubbleMesh.instanceColor) rubbleMesh.instanceColor.needsUpdate = true;
      s.colorsReady = true;
    }

    const dt = Math.min(rawDelta, 0.05);
    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    const active = session.simulation.isDeathmatchActive();
    const progress = session.simulation.getDeathmatchShrinkProgress();
    const court = session.simulation.getCourt();
    const rPool = rubblePool.current;
    const dPool = dustPool.current;

    // Reset pools cleanly on restart, rollback, or Less Animation
    if (!active || progress < s.prevProgress - 1e-4 || lessAnim) {
      s.prevProgress = active && !lessAnim ? progress : 0;
      s.wasActive = active && !lessAnim;
      s.rubbleTimer = 0;
      s.dustTimer = 0;
      for (let i = 0; i < RUBBLE_POOL_SIZE; i++) rPool[i].active = false;
      for (let i = 0; i < DUST_POOL_SIZE; i++) dPool[i].active = false;
      rubbleMesh.count = 0;
      dustMesh.count = 0;
      rubbleMesh.visible = false;
      dustMesh.visible = false;
      return;
    }

    const pickEdgePoint = (edgeIndex: number, out: Object3D) => {
      const hw = court.halfWidth;
      const hl = court.halfLength;
      const u = Math.random() * 2 - 1;
      if (edgeIndex === 0) {
        // Right side wall
        out.position.set(hw, 0.12, u * hl);
        out.scale.set(-1, 0, 0);
      } else if (edgeIndex === 1) {
        // Left side wall
        out.position.set(-hw, 0.12, u * hl);
        out.scale.set(1, 0, 0);
      } else if (edgeIndex === 2) {
        // Blue baseline (+Z)
        out.position.set(u * hw, 0.12, hl);
        out.scale.set(0, 0, -1);
      } else {
        // Red baseline (-Z)
        out.position.set(u * hw, 0.12, -hl);
        out.scale.set(0, 0, 1);
      }
    };

    const spawnRubble = (edgeIndex: number) => {
      const slot = rPool[s.rubbleCursor % RUBBLE_POOL_SIZE];
      s.rubbleCursor += 1;
      pickEdgePoint(edgeIndex, s.dummy);
      const nx = s.dummy.scale.x;
      const nz = s.dummy.scale.z;
      const perpSpeed = (Math.random() < 0.65 ? 1 : -1) * (0.9 + Math.random() * 2.4);
      const tanSpeed = (Math.random() - 0.5) * 2.2;
      slot.active = true;
      slot.x = s.dummy.position.x + (Math.random() - 0.5) * 0.25;
      slot.y = 0.14 + Math.random() * 0.22;
      slot.z = s.dummy.position.z + (Math.random() - 0.5) * 0.25;
      slot.vx = nx * perpSpeed + (nx === 0 ? tanSpeed : 0);
      slot.vy = 2.8 + Math.random() * 3.4;
      slot.vz = nz * perpSpeed + (nz === 0 ? tanSpeed : 0);
      slot.rx = Math.random() * Math.PI * 2;
      slot.ry = Math.random() * Math.PI * 2;
      slot.rz = Math.random() * Math.PI * 2;
      slot.vrx = (Math.random() - 0.5) * 14;
      slot.vry = (Math.random() - 0.5) * 14;
      slot.vrz = (Math.random() - 0.5) * 14;
      slot.age = 0;
      slot.maxAge = 0.65 + Math.random() * 0.5;
      slot.scale = 0.65 + Math.random() * 0.9;
      slot.bounced = false;
    };

    const spawnDust = (edgeIndex: number) => {
      const slot = dPool[s.dustCursor % DUST_POOL_SIZE];
      s.dustCursor += 1;
      pickEdgePoint(edgeIndex, s.dummy);
      const nx = s.dummy.scale.x;
      const nz = s.dummy.scale.z;
      const drift = 0.45 + Math.random() * 0.95;
      slot.active = true;
      slot.x = s.dummy.position.x + (Math.random() - 0.5) * 0.35;
      slot.y = 0.16 + Math.random() * 0.18;
      slot.z = s.dummy.position.z + (Math.random() - 0.5) * 0.35;
      slot.vx = nx * drift + (Math.random() - 0.5) * 0.45;
      slot.vy = 0.6 + Math.random() * 0.9;
      slot.vz = nz * drift + (Math.random() - 0.5) * 0.45;
      slot.age = 0;
      slot.maxAge = 0.55 + Math.random() * 0.4;
      slot.baseScale = 0.8 + Math.random() * 0.65;
    };

    // 1. Spawning synced to Deathmatch seismic beats
    if (progress > 0 && progress <= DM_PREQUAKE_END) {
      s.dustTimer += dt;
      while (s.dustTimer >= 0.085) {
        s.dustTimer -= 0.085;
        spawnDust(Math.floor(Math.random() * 4));
      }
    } else if (progress > DM_PREQUAKE_END && progress < 1) {
      s.rubbleTimer += dt;
      while (s.rubbleTimer >= 1 / 45) {
        s.rubbleTimer -= 1 / 45;
        spawnRubble(Math.floor(Math.random() * 4));
      }
      s.dustTimer += dt;
      while (s.dustTimer >= 1 / 38) {
        s.dustTimer -= 1 / 38;
        spawnDust(Math.floor(Math.random() * 4));
      }
    } else if (s.wasActive && s.prevProgress < 1 && progress >= 1) {
      // Final wall-lock perimeter burst
      for (let i = 0; i < 18; i++) spawnRubble(i % 4);
      for (let i = 0; i < 16; i++) spawnDust(i % 4);
    }

    s.wasActive = active;
    s.prevProgress = progress;

    // 2. Step rubble instances
    const dummy = s.dummy;
    let rubbleCount = 0;
    for (let i = 0; i < RUBBLE_POOL_SIZE; i++) {
      const slot = rPool[i];
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        continue;
      }
      slot.vy -= RUBBLE_GRAVITY * dt;
      slot.x += slot.vx * dt;
      slot.y += slot.vy * dt;
      slot.z += slot.vz * dt;
      const floorY = 0.1 * slot.scale;
      if (slot.y < floorY) {
        slot.y = floorY;
        if (!slot.bounced && slot.vy < -0.5) {
          slot.vy *= -0.34;
          slot.vx *= 0.62;
          slot.vz *= 0.62;
          slot.bounced = true;
        } else {
          slot.vy = 0;
          slot.vx *= 0.85;
          slot.vz *= 0.85;
        }
      }
      slot.rx += slot.vrx * dt;
      slot.ry += slot.vry * dt;
      slot.rz += slot.vrz * dt;

      const p = slot.age / slot.maxAge;
      const fade = p < 0.65 ? 1 : Math.max(0.01, (1 - p) / 0.35);
      const sc = slot.scale * fade;
      dummy.position.set(slot.x, slot.y, slot.z);
      dummy.rotation.set(slot.rx, slot.ry, slot.rz);
      dummy.scale.set(sc, sc * 0.82, sc * 1.15);
      dummy.updateMatrix();
      rubbleMesh.setMatrixAt(rubbleCount, dummy.matrix);
      rubbleCount += 1;
    }
    rubbleMesh.count = rubbleCount;
    rubbleMesh.visible = rubbleCount > 0;
    if (rubbleCount > 0) rubbleMesh.instanceMatrix.needsUpdate = true;

    // 3. Step dust plume instances
    let dustCount = 0;
    for (let i = 0; i < DUST_POOL_SIZE; i++) {
      const slot = dPool[i];
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        continue;
      }
      slot.x += slot.vx * dt;
      slot.y += slot.vy * dt;
      slot.z += slot.vz * dt;
      slot.vx *= 0.96;
      slot.vz *= 0.96;

      const p = slot.age / slot.maxAge;
      const size = slot.baseScale * (p < 0.45 ? 0.4 + (p / 0.45) * 1.45 : 1.85 * Math.max(0.01, (1 - p) / 0.55));
      dummy.position.set(slot.x, slot.y, slot.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      dustMesh.setMatrixAt(dustCount, dummy.matrix);
      dustCount += 1;
    }
    dustMesh.count = dustCount;
    dustMesh.visible = dustCount > 0;
    if (dustCount > 0) dustMesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="deathmatch-quake-vfx">
      <instancedMesh
        ref={rubbleRef}
        args={[rubbleGeo, rubbleMat, RUBBLE_POOL_SIZE]}
        visible={false}
        frustumCulled={false}
      />
      <instancedMesh
        ref={dustRef}
        args={[dustGeo, dustMat, DUST_POOL_SIZE]}
        visible={false}
        frustumCulled={false}
        renderOrder={1}
      />
    </group>
  );
}
