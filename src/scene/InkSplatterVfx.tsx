import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CanvasTexture,
  Color,
  Object3D,
  SRGBColorSpace,
  Vector3,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
} from 'three';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { inkSplatterBurstMetrics, notifyInkHit } from './inkVisuals';
import { matchRestarted } from './matchRestart';

const INK_DROPLET_POOL = 96;
const INK_SPLASH_RING_POOL = 12;
const INK_FLOOR_Y = 0.038;
const INK_RING_DURATION_SEC = 0.31;
const INK_GRAVITY = 13.5;

const UP = new Vector3(0, 1, 0);
const INK_DROPLET_COLORS: readonly Color[] = [
  '#240a38',
  '#3b0764',
  '#6b21a8',
  '#a21caf',
  '#d946ef',
].map((hex) => new Color(hex));

interface DropletSlot {
  active: boolean;
  landed: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  baseScale: number;
  colorIndex: number;
}

interface SplashRingSlot {
  active: boolean;
  x: number;
  z: number;
  rotZ: number;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

/** Deterministic organic dark-purple glossy splash ring with radial tendrils and magenta rim */
function createInkSplashRingTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let seed = 902107;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Outer uneven splash ring
  const pts = 32;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const r = 74 + Math.sin(a * 5 + 0.4) * 11 + Math.cos(a * 7 - 0.9) * 8 + (rand() - 0.5) * 14;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  // Inner cutout for ring feel
  for (let i = pts - 1; i >= 0; i--) {
    const a = (i / pts) * Math.PI * 2;
    const r = 38 + Math.sin(a * 4 - 0.6) * 7 + (rand() - 0.5) * 8;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === pts - 1) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(cx, cy, 34, cx, cy, 102);
  grad.addColorStop(0, 'rgba(217, 70, 239, 0.88)');
  grad.addColorStop(0.45, 'rgba(88, 28, 135, 0.92)');
  grad.addColorStop(0.82, 'rgba(42, 15, 61, 0.94)');
  grad.addColorStop(1, 'rgba(24, 6, 38, 0.0)');
  ctx.fillStyle = grad;
  ctx.fill('evenodd');
  ctx.restore();

  // Radial splatter tendrils & detached wet droplets
  const tendrils = 14;
  for (let i = 0; i < tendrils; i++) {
    const a = (i / tendrils) * Math.PI * 2 + (rand() - 0.5) * 0.3;
    const r0 = 70 + rand() * 8;
    const r1 = 96 + rand() * 24;
    const sx = cx + Math.cos(a) * r0;
    const sy = cy + Math.sin(a) * r0;
    const ex = cx + Math.cos(a) * r1;
    const ey = cy + Math.sin(a) * r1;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(192, 38, 211, 0.82)' : 'rgba(59, 7, 100, 0.88)';
    ctx.lineWidth = 4 + rand() * 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    const dotR = 3.5 + rand() * 5.5;
    ctx.fillStyle = i % 4 === 0 ? 'rgba(232, 121, 249, 0.88)' : 'rgba(42, 15, 61, 0.92)';
    ctx.beginPath();
    ctx.arc(ex + Math.cos(a) * 6, ey + Math.sin(a) * 6, dotR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy specular arcs
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    ctx.strokeStyle = 'rgba(245, 208, 254, 0.62)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 62 + (i % 2) * 10, a, a + 0.42);
    ctx.stroke();
  }

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Pooled on-hit splatter burst for Hentopius's Ink (`hentopius_ink`):
 * - Glossy dark-purple / inky-magenta droplets fanning outward (InstancedMesh)
 *   that flatten briefly into wet floor splats when landing.
 * - Expanding organic wet floor splash ring fading over ~0.3s.
 * Zero per-frame allocations in `useFrame`; clears cleanly on match reset.
 */
export function InkSplatterVfx({ session }: { session: GameSession }) {
  const dropletMeshRef = useRef<InstancedMesh>(null);
  const ringMeshRefs = useRef<(Mesh | null)[]>([]);
  const ringMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);

  const dropletCursorRef = useRef(0);
  const ringCursorRef = useRef(0);
  const lastTickRef = useRef(0);
  const seedRef = useRef(1);

  const scratchObjRef = useRef(new Object3D());
  const scratchDirRef = useRef(new Vector3());

  const splashTex = useMemo(() => createInkSplashRingTexture(), []);
  useEffect(
    () => () => {
      splashTex?.dispose();
    },
    [splashTex],
  );

  const dropletsRef = useRef<DropletSlot[]>(
    Array.from({ length: INK_DROPLET_POOL }, () => ({
      active: false,
      landed: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      maxAge: 0.38,
      baseScale: 0.08,
      colorIndex: 0,
    })),
  );

  const ringsRef = useRef<SplashRingSlot[]>(
    Array.from({ length: INK_SPLASH_RING_POOL }, () => ({
      active: false,
      x: 0,
      z: 0,
      rotZ: 0,
      age: 0,
      maxAge: INK_RING_DURATION_SEC,
      startScale: 0.42,
      endScale: 1.4,
    })),
  );

  useEffect(() => {
    const nextRand = () => {
      let s = seedRef.current;
      s = (s * 1664525 + 1013904223) >>> 0;
      seedRef.current = s;
      return s / 4294967296;
    };

    const spawnBurst = (x: number, y: number, z: number, stacks: number) => {
      const lessAnim = gameSettings.getSnapshot().lessAnimation;
      const metrics = inkSplatterBurstMetrics(stacks, lessAnim);

      // Wet floor splash ring
      const rIdx = ringCursorRef.current % INK_SPLASH_RING_POOL;
      ringCursorRef.current += 1;
      const rSlot = ringsRef.current[rIdx];
      rSlot.active = true;
      rSlot.x = x;
      rSlot.z = z;
      rSlot.rotZ = nextRand() * Math.PI * 2;
      rSlot.age = 0;
      rSlot.maxAge = INK_RING_DURATION_SEC;
      rSlot.startScale = 0.42;
      rSlot.endScale = metrics.ringEndScale;

      // Fanning glossy droplets
      for (let i = 0; i < metrics.dropletCount; i++) {
        const dIdx = dropletCursorRef.current % INK_DROPLET_POOL;
        dropletCursorRef.current += 1;
        const slot = dropletsRef.current[dIdx];
        const angle = (Math.PI * 2 * i) / metrics.dropletCount + (nextRand() - 0.5) * 0.45;
        const speed = (2.1 + nextRand() * 3.1) * metrics.speedMult;

        slot.active = true;
        slot.landed = false;
        slot.x = x + Math.cos(angle) * 0.08;
        slot.y = y + (nextRand() - 0.5) * 0.16;
        slot.z = z + Math.sin(angle) * 0.08;
        slot.vx = Math.cos(angle) * speed;
        slot.vy = (1.9 + nextRand() * 3.1) * metrics.speedMult;
        slot.vz = Math.sin(angle) * speed;
        slot.age = 0;
        slot.maxAge = 0.3 + nextRand() * 0.16;
        slot.baseScale = (0.055 + nextRand() * 0.045) * metrics.dropletScale;
        slot.colorIndex = i % INK_DROPLET_COLORS.length;
      }
    };

    return session.subscribeEvents((events) => {
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (ev.type === 'ink_stack') {
          notifyInkHit(session.simulation, ev.targetSlot ?? ev.target);
          spawnBurst(ev.x, 0.78, ev.z, ev.stacks);
        } else if (ev.type === 'ink_splat') {
          spawnBurst(ev.x, 0.72, ev.z, ev.stacks);
        }
      }
    });
  }, [session]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const tick = session.simulation.getState().tick;
    const restarted = matchRestarted(lastTickRef.current, tick) || (tick === 0 && lastTickRef.current > 0);
    lastTickRef.current = tick;

    const droplets = dropletsRef.current;
    const rings = ringsRef.current;
    const inst = dropletMeshRef.current;

    if (restarted) {
      for (let i = 0; i < INK_DROPLET_POOL; i++) droplets[i].active = false;
      for (let i = 0; i < INK_SPLASH_RING_POOL; i++) {
        rings[i].active = false;
        const m = ringMeshRefs.current[i];
        if (m) m.visible = false;
      }
      if (inst) {
        inst.count = 0;
        inst.instanceMatrix.needsUpdate = true;
      }
      return;
    }

    // 1. Update floor splash rings (~0.3s fade)
    for (let i = 0; i < INK_SPLASH_RING_POOL; i++) {
      const slot = rings[i];
      const mesh = ringMeshRefs.current[i];
      const mat = ringMatRefs.current[i];
      if (!mesh || !mat) continue;

      if (!slot.active) {
        mesh.visible = false;
        continue;
      }

      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        mesh.visible = false;
        continue;
      }

      const p = slot.age / slot.maxAge;
      const easeOut = 1 - (1 - p) * (1 - p);
      const scale = slot.startScale + (slot.endScale - slot.startScale) * easeOut;

      mesh.visible = true;
      mesh.position.set(slot.x, INK_FLOOR_Y + i * 0.0006, slot.z);
      mesh.rotation.set(-Math.PI / 2, 0, slot.rotZ);
      mesh.scale.set(scale, scale, 1);
      mat.opacity = Math.max(0, (1 - p * p) * 0.92);
    }

    // 2. Update instanced glossy droplets
    if (!inst) return;
    const obj = scratchObjRef.current;
    const dir = scratchDirRef.current;
    let count = 0;

    for (let i = 0; i < INK_DROPLET_POOL; i++) {
      const slot = droplets[i];
      if (!slot.active) continue;

      slot.age += dt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        continue;
      }

      if (!slot.landed) {
        slot.vy -= INK_GRAVITY * dt;
        slot.x += slot.vx * dt;
        slot.y += slot.vy * dt;
        slot.z += slot.vz * dt;
        if (slot.y <= 0.05) {
          slot.y = 0.046;
          slot.vy = 0;
          slot.vx *= 0.18;
          slot.vz *= 0.18;
          slot.landed = true;
        }
      } else {
        slot.x += slot.vx * dt;
        slot.z += slot.vz * dt;
        slot.vx *= 0.85;
        slot.vz *= 0.85;
      }

      const p = slot.age / slot.maxAge;
      const fadeScale = Math.max(0.01, 1 - Math.max(0, (p - 0.55) / 0.45));
      const s = slot.baseScale * fadeScale;

      obj.position.set(slot.x, slot.y, slot.z);
      if (slot.landed) {
        obj.quaternion.identity();
        obj.scale.set(s * 1.45, Math.max(0.01, s * 0.22), s * 1.45);
      } else {
        dir.set(slot.vx, slot.vy, slot.vz);
        const speed = dir.length();
        if (speed > 0.05) {
          dir.multiplyScalar(1 / speed);
          obj.quaternion.setFromUnitVectors(UP, dir);
        } else {
          obj.quaternion.identity();
        }
        obj.scale.set(s, s * Math.min(2.1, 1 + speed * 0.14), s);
      }

      obj.updateMatrix();
      inst.setMatrixAt(count, obj.matrix);
      inst.setColorAt(count, INK_DROPLET_COLORS[slot.colorIndex]);
      count += 1;
    }

    const prevCount = inst.count;
    inst.count = count;
    if (count > 0 || prevCount > 0) {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group name="ink-splatter-vfx">
      <instancedMesh
        ref={dropletMeshRef}
        args={[undefined, undefined, INK_DROPLET_POOL]}
        count={0}
        frustumCulled={false}
        renderOrder={2}
      >
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#4c1d95"
          emissiveIntensity={0.45}
          roughness={0.12}
          metalness={0.08}
        />
      </instancedMesh>

      {Array.from({ length: INK_SPLASH_RING_POOL }).map((_, idx) => (
        <mesh
          key={`ink-splash-ring-${idx}`}
          ref={(el) => {
            ringMeshRefs.current[idx] = el;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          renderOrder={1}
        >
          <planeGeometry args={[1.6, 1.6]} />
          <meshBasicMaterial
            ref={(el) => {
              ringMatRefs.current[idx] = el;
            }}
            map={splashTex ?? undefined}
            transparent
            opacity={0}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      ))}
    </group>
  );
}
