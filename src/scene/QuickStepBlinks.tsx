import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Quaternion, Vector3, type Mesh, type MeshBasicMaterial } from 'three';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';

/**
 * Fastboy's Quick Step blink (render only): the instant he blinks, a lightning streak (two crackling
 * strands) bridges where he stood and where he lands, re-struck a few times as it fizzles, and an
 * electric afterimage of him is left at the old spot (his yellow outline in a blue shell, small arcs
 * crackling round it) to flicker out. Pre-allocated pools, all motion in useFrame against refs.
 */

/** Blinks that can show at once */
const BLINK_POOL = 4;
/** The streak's strands (the first is the thick main bolt) and the segments in each */
const STRANDS = 2;
const STRAND_SCALE = [1, 0.55] as const;
const BOLT_SEGS = 10;
/** Chest height the streak runs at */
const BOLT_Y = 0.82;
/** The streak lasts this long, re-struck every BOLT_RESTRIKE_SEC while it fizzles */
const BOLT_SEC = 0.28;
const BOLT_RESTRIKE_SEC = 0.05;
/** How far the streak crackles off its straight line (up/down and in depth), at its middle */
const BOLT_JAG = 0.2;
/** Bright core and soft glow widths, at the main strand's middle (it tapers to its ends) */
const BOLT_CORE_W = 0.075;
const BOLT_GLOW_W = 0.34;
/** The afterimage at the old spot fades over this long */
const GHOST_SEC = 0.55;
const GHOST_Y = 0.74;
/** Arcs crackling round the afterimage, segments in each */
const GHOST_ARCS = 3;
const GHOST_ARC_SEGS = 4;
const GHOST_ARC_W = 0.035;

const SEGS_PER_BLINK = STRANDS * BOLT_SEGS + GHOST_ARCS * GHOST_ARC_SEGS;

interface BlinkSlot {
  active: boolean;
  fromX: number;
  toX: number;
  z: number;
  age: number;
  seed: number;
}

const X_AXIS = new Vector3(1, 0, 0);
const segDir = new Vector3();
const segQuat = new Quaternion();
const pts = Array.from({ length: BOLT_SEGS + 1 }, () => new Vector3());

function blinkHash(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** A strand's points for this strike: its ends pinned to him, the middle jagged */
function writeStrand(slot: BlinkSlot, strand: number, strike: number): void {
  const jag = BOLT_JAG * (strand === 0 ? 1 : 1.5);
  for (let i = 0; i <= BOLT_SEGS; i++) {
    const env = Math.sin((i / BOLT_SEGS) * Math.PI);
    const jy = (blinkHash(slot.seed + i * 3.1 + strand * 41, strike) - 0.5) * 2 * jag * env;
    const jz = (blinkHash(slot.seed * 1.7 + i * 5.3 + strand * 13, strike + 17) - 0.5) * 2 * jag * env;
    pts[i].set(slot.fromX + (slot.toX - slot.fromX) * (i / BOLT_SEGS), BOLT_Y + jy, slot.z + jz);
  }
}

/** A short arc crackling off the afterimage: a zigzag rising up its side, fresh on every strike */
function writeGhostArc(slot: BlinkSlot, arc: number, strike: number): void {
  const h = (k: number) => blinkHash(slot.seed + arc * 7.7 + k * 2.3, strike + arc * 5);
  const a = h(1) * Math.PI * 2;
  const y0 = 0.25 + h(2) * 0.9;
  for (let i = 0; i <= GHOST_ARC_SEGS; i++) {
    const t = i / GHOST_ARC_SEGS;
    const ang = a + (t - 0.5) * 1.1;
    const r = 0.36 + (i % 2 === 1 ? 0.12 : 0) + h(3 + i) * 0.06;
    pts[i].set(slot.fromX + Math.cos(ang) * r, y0 + (t - 0.5) * 0.45 + (h(9 + i) - 0.5) * 0.12, slot.z + Math.sin(ang) * r * 0.85);
  }
}

function placeSegment(mesh: Mesh, a: Vector3, b: Vector3, width: number): void {
  segDir.subVectors(b, a);
  const len = segDir.length();
  if (len < 1e-6) {
    mesh.visible = false;
    return;
  }
  segDir.divideScalar(len);
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.quaternion.copy(segQuat.setFromUnitVectors(X_AXIS, segDir));
  // A touch longer than the gap so neighbouring segments overlap at the joints
  mesh.scale.set(len + width * 0.6, width, width);
  mesh.visible = true;
}

export function QuickStepBlinks({ session }: { session: GameSession }) {
  const coreRefs = useRef<(Mesh | null)[]>([]);
  const coreMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const glowRefs = useRef<(Mesh | null)[]>([]);
  const glowMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const ghostRefs = useRef<(Mesh | null)[]>([]);
  const ghostMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const shellRefs = useRef<(Mesh | null)[]>([]);
  const shellMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const cursorRef = useRef(0);
  const slotsRef = useRef<BlinkSlot[]>(
    Array.from({ length: BLINK_POOL }, () => ({ active: false, fromX: 0, toX: 0, z: 0, age: 0, seed: 0 })),
  );

  useEffect(
    () =>
      session.subscribeEvents((events) => {
        for (const ev of events) {
          if (ev.type !== 'quick_step') continue;
          const slot = slotsRef.current[cursorRef.current % BLINK_POOL];
          cursorRef.current += 1;
          slot.active = true;
          slot.fromX = ev.fromX;
          slot.toX = ev.toX;
          slot.z = ev.z;
          slot.age = 0;
          // Render only: the streak's shape is cosmetic, so it may differ between clients
          slot.seed = Math.random() * 1000;
        }
      }),
    [session],
  );

  const wasActiveRef = useRef<boolean[]>(new Array<boolean>(BLINK_POOL).fill(false));

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const calm = gameSettings.getSnapshot().lessAnimation;
    for (let s = 0; s < BLINK_POOL; s++) {
      const slot = slotsRef.current[s];
      if (!slot.active && !wasActiveRef.current[s]) continue;
      if (slot.active) {
        slot.age += dt;
        if (slot.age >= GHOST_SEC) slot.active = false;
      }
      wasActiveRef.current[s] = slot.active;
      const strike = calm ? 0 : Math.floor(slot.age / BOLT_RESTRIKE_SEC);
      const flash = calm ? 1 : 0.7 + 0.3 * blinkHash(slot.seed, strike + 5);
      const base = s * SEGS_PER_BLINK;

      // The streak: snaps on at full strength, re-struck (with Less Animation: held steady) as it fades
      const boltOn = slot.active && slot.age < BOLT_SEC;
      const lit = boltOn ? Math.sqrt(1 - slot.age / BOLT_SEC) * flash : 0;
      for (let strand = 0; strand < STRANDS; strand++) {
        if (boltOn) writeStrand(slot, strand, strike);
        const w = STRAND_SCALE[strand];
        for (let i = 0; i < BOLT_SEGS; i++) {
          const idx = base + strand * BOLT_SEGS + i;
          const core = coreRefs.current[idx];
          const glow = glowRefs.current[idx];
          const coreMat = coreMatRefs.current[idx];
          const glowMat = glowMatRefs.current[idx];
          if (!core || !glow || !coreMat || !glowMat) continue;
          if (!boltOn || lit <= 0.001) {
            core.visible = false;
            glow.visible = false;
            continue;
          }
          const taper = 0.45 + 0.55 * Math.sin(((i + 0.5) / BOLT_SEGS) * Math.PI);
          placeSegment(core, pts[i], pts[i + 1], BOLT_CORE_W * w * taper);
          placeSegment(glow, pts[i], pts[i + 1], BOLT_GLOW_W * w * taper);
          coreMat.opacity = lit;
          glowMat.opacity = lit * 0.6;
        }
      }

      // The afterimage he leaves behind: his yellow outline in an electric shell, arcs crackling round it
      const p = slot.active ? slot.age / GHOST_SEC : 1;
      const fade = slot.active ? (1 - p) ** 1.4 * (calm ? 1 : 0.75 + 0.25 * Math.sin(slot.age * 70 + slot.seed)) : 0;
      for (let arc = 0; arc < GHOST_ARCS; arc++) {
        // Each arc fizzles on its own beat (some strikes skip it)
        const on = slot.active && (calm || blinkHash(slot.seed + arc, strike + 3) < 0.75);
        if (on) writeGhostArc(slot, arc, strike);
        for (let i = 0; i < GHOST_ARC_SEGS; i++) {
          const idx = base + STRANDS * BOLT_SEGS + arc * GHOST_ARC_SEGS + i;
          const core = coreRefs.current[idx];
          const glow = glowRefs.current[idx];
          const coreMat = coreMatRefs.current[idx];
          const glowMat = glowMatRefs.current[idx];
          if (!core || !glow || !coreMat || !glowMat) continue;
          if (!on || fade <= 0.001) {
            core.visible = false;
            glow.visible = false;
            continue;
          }
          placeSegment(core, pts[i], pts[i + 1], GHOST_ARC_W);
          placeSegment(glow, pts[i], pts[i + 1], GHOST_ARC_W * 4);
          coreMat.opacity = fade;
          glowMat.opacity = fade * 0.5;
        }
      }
      const ghost = ghostRefs.current[s];
      const ghostMat = ghostMatRefs.current[s];
      const shell = shellRefs.current[s];
      const shellMat = shellMatRefs.current[s];
      if (!ghost || !ghostMat || !shell || !shellMat) continue;
      ghost.visible = slot.active;
      shell.visible = slot.active;
      if (!slot.active) continue;
      ghost.position.set(slot.fromX, GHOST_Y + p * 0.06, slot.z);
      ghost.scale.set(1 - p * 0.3, 1 + p * 0.1, 1 - p * 0.3);
      ghostMat.opacity = 0.42 * fade;
      shell.position.copy(ghost.position);
      shell.scale.set(1.18 + p * 0.25, 1.1 + p * 0.15, 1.18 + p * 0.25);
      shellMat.opacity = 0.3 * fade;
    }
  });

  return (
    <group name="quick-step-blinks">
      {Array.from({ length: BLINK_POOL * SEGS_PER_BLINK }).map((_, idx) => (
        <group key={idx}>
          <mesh
            ref={(el) => {
              glowRefs.current[idx] = el;
            }}
            visible={false}
            frustumCulled={false}
            renderOrder={3}
          >
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial
              ref={(el) => {
                glowMatRefs.current[idx] = el;
              }}
              color="#60a5fa"
              transparent
              opacity={0}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh
            ref={(el) => {
              coreRefs.current[idx] = el;
            }}
            visible={false}
            frustumCulled={false}
            renderOrder={4}
          >
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial
              ref={(el) => {
                coreMatRefs.current[idx] = el;
              }}
              color="#ffffff"
              transparent
              opacity={0}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      {Array.from({ length: BLINK_POOL }).map((_, idx) => (
        <group key={`ghost-${idx}`}>
          <mesh
            ref={(el) => {
              ghostRefs.current[idx] = el;
            }}
            visible={false}
            renderOrder={2}
          >
            <capsuleGeometry args={[0.3, 0.62, 4, 14]} />
            <meshBasicMaterial
              ref={(el) => {
                ghostMatRefs.current[idx] = el;
              }}
              color="#fde047"
              transparent
              opacity={0}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh
            ref={(el) => {
              shellRefs.current[idx] = el;
            }}
            visible={false}
            renderOrder={2}
          >
            <capsuleGeometry args={[0.3, 0.62, 4, 14]} />
            <meshBasicMaterial
              ref={(el) => {
                shellMatRefs.current[idx] = el;
              }}
              color="#7dd3fc"
              transparent
              opacity={0}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
