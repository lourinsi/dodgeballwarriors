import { useEffect, useImperativeHandle, useMemo, useRef, type RefObject } from 'react';
import {
  AdditiveBlending,
  BackSide,
  CanvasTexture,
  Color,
  MeshPhysicalMaterial,
  SRGBColorSpace,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from 'three';
import type { FighterState } from '../../engine/types';
import { isBoarRaging } from '../../engine/warriors/boar';
import {
  WARRIOR_INK_BLOTCHES,
  inkBlotchScale,
  inkBodySheen,
  inkCoatShellMetrics,
  inkGroundPuddleMetrics,
  inkHighStackFraction,
  inkStackFraction,
  shouldEmitInkFootTrail,
} from '../inkVisuals';

const DRIP_COUNT = 8;
const VAPOR_COUNT = 6;
const BUBBLE_COUNT = 4;
const TRAIL_POOL_SIZE = 6;
const TRAIL_INTERVAL_SEC = 0.085;
const TRAIL_MAX_AGE_SEC = 0.48;

const BLOTCH_BASE_COLOR = new Color('#240a38');
const BLOTCH_EMISSIVE_PURPLE = new Color('#581c87');
const BLOTCH_EMISSIVE_MAGENTA = new Color('#d946ef');
const RIM_VIOLET = new Color('#9333ea');
const RIM_MAGENTA = new Color('#f0abfc');

const PUDDLE_Y = 0.024;
const SLOW_RING_Y = 0.0285;
const TRAIL_Y = 0.025;

let sharedInkPuddleTex: CanvasTexture | null = null;
let sharedInkSmudgeTex: CanvasTexture | null = null;

/** Shared organic dark-purple glossy puddle texture with violet-magenta wet sheen */
function getInkPuddleTexture(): CanvasTexture | null {
  if (sharedInkPuddleTex || typeof document === 'undefined') return sharedInkPuddleTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let seed = 447711;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const cx = size * 0.5;
  const cy = size * 0.5;
  const lobes = 26;
  ctx.beginPath();
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const wave =
      Math.sin(a * 3 + 0.6) * 10 +
      Math.cos(a * 5 - 0.7) * 7 +
      (rand() - 0.5) * 10;
    const r = 82 + wave;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 102);
  grad.addColorStop(0, 'rgba(30, 8, 48, 0.94)');
  grad.addColorStop(0.55, 'rgba(59, 7, 100, 0.88)');
  grad.addColorStop(0.84, 'rgba(134, 25, 143, 0.62)');
  grad.addColorStop(1, 'rgba(42, 15, 61, 0)');
  ctx.fillStyle = grad;
  ctx.fill();

  // Detached perimeter ink drops
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (rand() - 0.5) * 0.3;
    const d = 92 + rand() * 22;
    const r = 4 + rand() * 6;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(162, 28, 175, 0.75)' : 'rgba(36, 10, 56, 0.88)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wet specular crescent
  ctx.strokeStyle = 'rgba(232, 121, 249, 0.45)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, 58, -0.8, 0.55);
  ctx.stroke();

  sharedInkPuddleTex = new CanvasTexture(canvas);
  sharedInkPuddleTex.colorSpace = SRGBColorSpace;
  sharedInkPuddleTex.needsUpdate = true;
  return sharedInkPuddleTex;
}

/** Shared soft dark-purple foot-smudge decal texture */
function getInkSmudgeTexture(): CanvasTexture | null {
  if (sharedInkSmudgeTex || typeof document === 'undefined') return sharedInkSmudgeTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
  grad.addColorStop(0, 'rgba(36, 10, 56, 0.88)');
  grad.addColorStop(0.58, 'rgba(88, 28, 135, 0.65)');
  grad.addColorStop(1, 'rgba(134, 25, 143, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 56, 42, 0.2, 0, Math.PI * 2);
  ctx.fill();

  sharedInkSmudgeTex = new CanvasTexture(canvas);
  sharedInkSmudgeTex.colorSpace = SRGBColorSpace;
  sharedInkSmudgeTex.needsUpdate = true;
  return sharedInkSmudgeTex;
}

export interface WarriorInkBodyHandle {
  step: (
    fighter: Readonly<FighterState>,
    bodyScale: number,
    isKo: boolean,
    hidden: boolean,
    t: number,
    dt: number,
    lessAnim: boolean,
    restarted: boolean,
  ) => void;
}

export interface WarriorInkGroundHandle {
  step: (
    fighter: Readonly<FighterState>,
    bodyScale: number,
    isKo: boolean,
    hidden: boolean,
    t: number,
    dt: number,
    lessAnim: boolean,
    restarted: boolean,
  ) => void;
}

const DRIP_ANCHORS: readonly (readonly [number, number, number])[] = [
  [-0.22, 0.72, 0.2],
  [0.24, 0.68, 0.14],
  [-0.14, 0.58, -0.24],
  [0.16, 0.62, -0.2],
  [-0.28, 0.8, 0.02],
  [0.29, 0.78, -0.02],
  [0.05, 0.52, 0.26],
  [-0.06, 0.54, -0.25],
];

const BUBBLE_ANCHORS: readonly (readonly [number, number, number])[] = [
  [-0.2, 0.76, 0.18],
  [0.22, 0.56, 0.2],
  [-0.18, 0.5, -0.22],
  [0.12, 0.84, -0.18],
];

/**
 * Persistent stack-scaling body ink coating mounted inside `WarriorShell`'s `bodyPivotRef`
 * (`userData.skipHitFlash` keeps WarriorShell's hit-flash collector from overwriting ink materials).
 * Zero per-frame allocations.
 */
export function WarriorInkBodyFx({ handleRef }: { handleRef: RefObject<WarriorInkBodyHandle | null> }) {
  const rootRef = useRef<Group>(null);
  const blotchRefs = useRef<(Mesh | null)[]>([]);
  const blotchMat = useMemo(
    () =>
      new MeshPhysicalMaterial({
        color: '#240a38',
        emissive: '#581c87',
        emissiveIntensity: 0.35,
        roughness: 0.1,
        metalness: 0.08,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
      }),
    [],
  );
  useEffect(() => () => blotchMat.dispose(), [blotchMat]);
  const coatRef = useRef<Mesh>(null);
  const coatMatRef = useRef<MeshStandardMaterial>(null);
  const rimRef = useRef<Mesh>(null);
  const rimMatRef = useRef<MeshBasicMaterial>(null);
  const dripRefs = useRef<(Mesh | null)[]>([]);
  const vaporRefs = useRef<(Mesh | null)[]>([]);
  const vaporMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const bubbleRefs = useRef<(Mesh | null)[]>([]);
  const popAmountsRef = useRef<Float32Array>(new Float32Array(WARRIOR_INK_BLOTCHES.length));
  const workColorRef = useRef(new Color());

  useImperativeHandle(handleRef, () => ({
    step(fighter, bodyScale, isKo, hidden, t, dt, lessAnim, restarted) {
      const root = rootRef.current;
      if (!root) return;

      const pops = popAmountsRef.current;
      const stacks = fighter.inkStacks;

      if (restarted || isKo || hidden || stacks <= 0) {
        root.visible = false;
        if (restarted || stacks <= 0) pops.fill(0);
        return;
      }

      root.visible = true;
      root.scale.setScalar(bodyScale);

      const frac = inkStackFraction(stacks);
      const high = inkHighStackFraction(stacks);
      const sheen = inkBodySheen(stacks, t, lessAnim);

      // Update shared glossy blotch material sheen
      blotchMat.color.copy(BLOTCH_BASE_COLOR);
      blotchMat.emissive.copy(BLOTCH_EMISSIVE_PURPLE).lerp(BLOTCH_EMISSIVE_MAGENTA, sheen.magentaShift * 0.55);
      blotchMat.emissiveIntensity = 0.25 + frac * 0.4 + high * 0.32;

      // 1. 10 sculpted glossy body blotches growing continuously with each stack
      for (let i = 0; i < WARRIOR_INK_BLOTCHES.length; i++) {
        const mesh = blotchRefs.current[i];
        if (!mesh) continue;
        const m = inkBlotchScale(stacks, i);
        if (!m.visible) {
          mesh.visible = false;
          pops[i] = 0;
          continue;
        }
        pops[i] = Math.min(1, pops[i] + dt * 7.5);
        const pop = pops[i] < 1 ? 0.35 + pops[i] * (0.65 + Math.sin(pops[i] * Math.PI) * 0.25) : 1;
        const anchor = WARRIOR_INK_BLOTCHES[i];
        const pulse = lessAnim ? 1 : 1 + Math.sin(t * 2.4 + i * 1.1) * (0.02 + high * 0.025);
        mesh.visible = true;
        mesh.scale.set(
          anchor[6] * m.scaleX * pop * pulse,
          anchor[7] * m.scaleY * pop * pulse,
          anchor[8] * m.scaleZ * pop,
        );
      }

      // 2. Translucent wet enveloping coat shell (starts subtle at 3, thickens across 7..10)
      const coat = coatRef.current;
      const coatMat = coatMatRef.current;
      if (coat && coatMat) {
        const cm = inkCoatShellMetrics(stacks);
        coat.visible = cm.visible;
        if (cm.visible) {
          const breathe = lessAnim ? 1 : 1 + Math.sin(t * 3.1) * 0.015;
          coat.scale.set(0.32 * cm.scale * breathe, 0.35 * cm.scale * breathe, 0.29 * cm.scale * breathe);
          coatMat.opacity = cm.opacity;
          coatMat.emissiveIntensity = 0.22 + frac * 0.35 + high * 0.28;
        }
      }

      // 3. Iridescent magenta-violet BackSide rim highlight (6..10 stacks — keeps dark rigs readable)
      const rim = rimRef.current;
      const rimMat = rimMatRef.current;
      if (rim && rimMat) {
        rim.visible = sheen.rimOpacity > 0.01;
        if (rim.visible) {
          const breathe = lessAnim ? 1 : 1 + Math.sin(t * 4.2) * 0.025;
          rim.scale.set(0.37 * (1 + high * 0.14) * breathe, 0.42 * (1 + high * 0.12) * breathe, 0.34 * (1 + high * 0.14) * breathe);
          workColorRef.current.copy(RIM_VIOLET).lerp(RIM_MAGENTA, sheen.magentaShift);
          rimMat.color.copy(workColorRef.current);
          rimMat.opacity = sheen.rimOpacity;
        }
      }

      // 4. Falling glossy ink drips (2..8 active across 1..10 stacks)
      for (let i = 0; i < DRIP_COUNT; i++) {
        const drip = dripRefs.current[i];
        if (!drip) continue;
        if (i >= sheen.dripCount) {
          drip.visible = false;
          continue;
        }
        const anchor = DRIP_ANCHORS[i];
        const speed = lessAnim ? 0.45 : 0.72 + (i % 3) * 0.16 + high * 0.3;
        const p = (t * speed + i * 0.31) % 1;
        const dropLen = 0.38 + frac * 0.28;
        const s = (0.026 + frac * 0.018) * (1 - p * 0.55);
        drip.visible = true;
        drip.position.set(anchor[0], anchor[1] - p * p * dropLen, anchor[2]);
        drip.scale.set(s, s * (1.35 + p * 0.9), s);
      }

      // 5. Rising inky vapor wisps (6..10 stacks)
      for (let i = 0; i < VAPOR_COUNT; i++) {
        const wisp = vaporRefs.current[i];
        const wMat = vaporMatRefs.current[i];
        if (!wisp || !wMat) continue;
        if (i >= sheen.vaporCount) {
          wisp.visible = false;
          continue;
        }
        const speed = lessAnim ? 0.25 : 0.42 + (i % 2) * 0.12;
        const p = (t * speed + i / VAPOR_COUNT) % 1;
        const angle = (i / VAPOR_COUNT) * Math.PI * 2 + (lessAnim ? 0 : t * 0.7);
        const radius = 0.28 + Math.sin(p * Math.PI) * 0.12 + high * 0.08;
        const s = (0.055 + high * 0.05) * (0.65 + p * 0.75);
        wisp.visible = true;
        wisp.position.set(Math.cos(angle) * radius, 0.45 + p * 1.0, Math.sin(angle) * radius);
        wisp.scale.setScalar(s);
        wMat.opacity = Math.sin(p * Math.PI) * (0.18 + high * 0.22);
      }

      // 6. Wet bubbling sheen beads (6..10 stacks)
      for (let i = 0; i < BUBBLE_COUNT; i++) {
        const bub = bubbleRefs.current[i];
        if (!bub) continue;
        if (i >= sheen.bubbleCount || lessAnim) {
          bub.visible = false;
          continue;
        }
        const anchor = BUBBLE_ANCHORS[i];
        const p = (t * (1.1 + i * 0.2) + i * 0.47) % 1;
        const pop = p < 0.8 ? p / 0.8 : Math.max(0, 1 - (p - 0.8) / 0.2);
        const s = (0.025 + high * 0.028) * pop;
        bub.visible = s > 0.004;
        bub.position.set(anchor[0], anchor[1], anchor[2]);
        bub.scale.setScalar(s);
      }
    },
  }));

  return (
    <group ref={rootRef} name="warrior-ink-body" visible={false} userData={{ skipHitFlash: true }}>
      {WARRIOR_INK_BLOTCHES.map(([x, y, z, rx, ry, rz], i) => (
        <mesh
          key={`ink-blotch-${i}`}
          ref={(el) => {
            blotchRefs.current[i] = el;
          }}
          material={blotchMat}
          position={[x, y, z]}
          rotation={[rx, ry, rz]}
          visible={false}
          userData={{ skipHitFlash: true }}
        >
          <sphereGeometry args={[1, 10, 8]} />
        </mesh>
      ))}

      {/* Enveloping wet-ink body coat (subtle at 3, thick wet coat at 7..10) */}
      <mesh ref={coatRef} position={[0, 0.56, 0]} visible={false} userData={{ skipHitFlash: true }} renderOrder={1}>
        <sphereGeometry args={[1, 18, 14]} />
        <meshStandardMaterial
          ref={coatMatRef}
          color="#240a38"
          emissive="#6b21a8"
          emissiveIntensity={0.35}
          roughness={0.1}
          metalness={0.15}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>

      {/* Iridescent purple-magenta rim highlight (6..10 stacks — preserves dark silhouette readability) */}
      <mesh ref={rimRef} position={[0, 0.62, 0]} visible={false} userData={{ skipHitFlash: true }} renderOrder={2}>
        <sphereGeometry args={[1, 18, 14]} />
        <meshBasicMaterial
          ref={rimMatRef}
          color="#d946ef"
          side={BackSide}
          transparent
          opacity={0}
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      {/* Pooled falling ink drips */}
      {DRIP_ANCHORS.map((_, i) => (
        <mesh
          key={`ink-drip-${i}`}
          ref={(el) => {
            dripRefs.current[i] = el;
          }}
          material={blotchMat}
          visible={false}
          userData={{ skipHitFlash: true }}
        >
          <sphereGeometry args={[1, 8, 6]} />
        </mesh>
      ))}

      {/* Rising inky vapor wisps (6..10 stacks) */}
      {Array.from({ length: VAPOR_COUNT }).map((_, i) => (
        <mesh
          key={`ink-vapor-${i}`}
          ref={(el) => {
            vaporRefs.current[i] = el;
          }}
          visible={false}
          userData={{ skipHitFlash: true }}
          renderOrder={2}
        >
          <sphereGeometry args={[1, 8, 6]} />
          <meshBasicMaterial
            ref={(el) => {
              vaporMatRefs.current[i] = el;
            }}
            color={i % 2 === 0 ? '#a21caf' : '#581c87'}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Bubbling wet-sheen beads (6..10 stacks) */}
      {BUBBLE_ANCHORS.map((_, i) => (
        <mesh
          key={`ink-bubble-${i}`}
          ref={(el) => {
            bubbleRefs.current[i] = el;
          }}
          material={blotchMat}
          visible={false}
          userData={{ skipHitFlash: true }}
        >
          <sphereGeometry args={[1, 8, 6]} />
        </mesh>
      ))}
    </group>
  );
}

interface TrailSmudgeSlot {
  active: boolean;
  x: number;
  z: number;
  rotZ: number;
  age: number;
  scale: number;
}

/**
 * Persistent stack-scaling ground ink puddle, slow-cap rim ring, and world-anchored
 * foot-smudge trail mounted inside `WarriorShell`'s `rootRef`.
 * Pauses the foot-smudge trail and hides the heavy slow-cap rim ring while Boar is raging.
 */
export function WarriorInkGroundFx({
  handleRef,
  shadowRadius,
}: {
  handleRef: RefObject<WarriorInkGroundHandle | null>;
  shadowRadius: number;
}) {
  const puddleRef = useRef<Mesh>(null);
  const puddleMatRef = useRef<MeshBasicMaterial>(null);
  const ringRef = useRef<Mesh>(null);
  const ringMatRef = useRef<MeshBasicMaterial>(null);
  const trailRefs = useRef<(Mesh | null)[]>([]);
  const trailMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);

  const trailSlotsRef = useRef<TrailSmudgeSlot[]>(
    Array.from({ length: TRAIL_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      z: 0,
      rotZ: 0,
      age: 0,
      scale: 0.25,
    })),
  );
  const trailCursorRef = useRef(0);
  const trailCooldownRef = useRef(0);
  const trailSpinRef = useRef(0);

  const puddleTex = getInkPuddleTexture();
  const smudgeTex = getInkSmudgeTexture();

  useImperativeHandle(handleRef, () => ({
    step(fighter, bodyScale, isKo, hidden, t, dt, lessAnim, restarted) {
      const puddle = puddleRef.current;
      const puddleMat = puddleMatRef.current;
      const ring = ringRef.current;
      const ringMat = ringMatRef.current;
      const slots = trailSlotsRef.current;

      const stacks = fighter.inkStacks;
      if (restarted || isKo || hidden || stacks <= 0) {
        if (puddle) puddle.visible = false;
        if (ring) ring.visible = false;
        for (let i = 0; i < TRAIL_POOL_SIZE; i++) {
          slots[i].active = false;
          const m = trailRefs.current[i];
          if (m) m.visible = false;
        }
        trailCooldownRef.current = 0;
        return;
      }

      const slowPaused = isBoarRaging(fighter);
      const gm = inkGroundPuddleMetrics(stacks, bodyScale, slowPaused);
      const airborneFade = fighter.y > 0.05 ? Math.max(0.25, 1 - fighter.y * 0.28) : 1;

      if (puddle && puddleMat) {
        puddle.visible = gm.visible;
        if (gm.visible) {
          const baseDiam = shadowRadius * 2.1 * gm.radiusScale;
          puddle.scale.set(baseDiam, baseDiam, 1);
          puddle.rotation.set(-Math.PI / 2, 0, lessAnim ? 0 : Math.sin(t * 0.7) * 0.06);
          puddleMat.opacity = gm.opacity * airborneFade;
        }
      }

      if (ring && ringMat) {
        ring.visible = gm.ringVisible;
        if (gm.ringVisible) {
          const pulse = lessAnim ? 1 : 1 + Math.sin(t * 3.8) * 0.035;
          const rs = shadowRadius * gm.ringScale * pulse;
          ring.scale.set(rs, rs, 1);
          ringMat.opacity = gm.ringOpacity * airborneFade;
        }
      }

      // Foot-smudge trail: paused immediately when slow is lifted (e.g. Boar Rage)
      const emitTrail = !lessAnim && shouldEmitInkFootTrail(fighter);
      if (!emitTrail) {
        trailCooldownRef.current = 0;
      } else if (Math.abs(fighter.vx) > 0.6) {
        trailCooldownRef.current -= dt;
        if (trailCooldownRef.current <= 0) {
          trailCooldownRef.current = TRAIL_INTERVAL_SEC;
          const idx = trailCursorRef.current % TRAIL_POOL_SIZE;
          trailCursorRef.current += 1;
          trailSpinRef.current += 1.3;
          const s = slots[idx];
          s.active = true;
          s.x = fighter.x;
          s.z = fighter.z;
          s.rotZ = trailSpinRef.current;
          s.age = 0;
          s.scale = (0.34 + inkStackFraction(stacks) * 0.42) * (1 + Math.max(0, bodyScale - 1) * 0.45);
        }
      }

      // Update world-relative foot smudges; fade faster while Rage pauses the trail
      const ageSpeed = slowPaused ? 3.5 : 1;
      for (let i = 0; i < TRAIL_POOL_SIZE; i++) {
        const s = slots[i];
        const m = trailRefs.current[i];
        const mat = trailMatRefs.current[i];
        if (!m || !mat) continue;
        if (!s.active) {
          m.visible = false;
          continue;
        }
        s.age += dt * ageSpeed;
        if (s.age >= TRAIL_MAX_AGE_SEC) {
          s.active = false;
          m.visible = false;
          continue;
        }
        const p = s.age / TRAIL_MAX_AGE_SEC;
        m.visible = true;
        m.position.set(s.x - fighter.x, TRAIL_Y + i * 0.0004, s.z - fighter.z);
        m.rotation.set(-Math.PI / 2, 0, s.rotZ);
        const sc = s.scale * (1 + p * 0.25);
        m.scale.set(sc, sc, 1);
        mat.opacity = Math.max(0, (1 - p) * (slowPaused ? 0.22 : 0.72));
      }
    },
  }));

  return (
    <group name="warrior-ink-ground">
      {/* Growing dark-purple wet puddle under fighter's feet (just under team ring) */}
      <mesh ref={puddleRef} position={[0, PUDDLE_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          ref={puddleMatRef}
          map={puddleTex ?? undefined}
          color="#ffffff"
          transparent
          opacity={0}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* Slow-cap wet magenta-violet ring (3+ stacks; hidden while Boar is raging) */}
      <mesh ref={ringRef} position={[0, SLOW_RING_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.88, 1.0, 40]} />
        <meshBasicMaterial
          ref={ringMatRef}
          color="#c026d3"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>

      {/* Pooled foot-smudge trail decals */}
      {Array.from({ length: TRAIL_POOL_SIZE }).map((_, i) => (
        <mesh
          key={`ink-trail-${i}`}
          ref={(el) => {
            trailRefs.current[i] = el;
          }}
          position={[0, TRAIL_Y, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            ref={(el) => {
              trailMatRefs.current[i] = el;
            }}
            map={smudgeTex ?? undefined}
            color="#ffffff"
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
