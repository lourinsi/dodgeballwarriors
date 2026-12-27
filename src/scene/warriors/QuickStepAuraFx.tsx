import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { AdditiveBlending, DynamicDrawUsage, type BufferGeometry, type Group, type Mesh, type MeshBasicMaterial } from 'three';

/**
 * Fastboy's Quick Step electric aura (shared by Fastboy when Quick Step is armed and by his living
 * 2v2 teammate while buffed by Active Speed of Sound). Rebuilds jagged forked lightning bolts into
 * two small vertex buffers (a white-blue core and a soft sky-blue glow) alongside a breathing shell
 * and spitting sparks. Render only: fixed hashes drive each strike so it never touches the sim.
 */

const ARC_BOLTS = 10;
const ARC_POINTS = 8;
const ARC_BRANCH_SEGS = 3;
const ARC_MAX_SEGS = ARC_BOLTS * (ARC_POINTS - 1 + ARC_BRANCH_SEGS);
/** Two crossed ribbons per segment, each two half-quads lit along the line and fading to the edges */
const ARC_QUADS_PER_SEG = 4;
const ARC_MAX_VERTS = ARC_MAX_SEGS * ARC_QUADS_PER_SEG * 4;
const ARC_CORE_WIDTH = 0.03;
const ARC_GLOW_WIDTH = 0.21;
const ARC_RATE = 9;
const ARC_RATE_CALM = 3;
const SHIMMERS = 6;
const ARC_DEPTH = 0.85;
const TAU = Math.PI * 2;

interface ArcBuffer {
  pos: Float32Array;
  col: Float32Array;
}

export interface QuickStepAuraHandle {
  step: (t: number, dt: number, targetAmt: number, snapOffOnDrop: boolean, calm: boolean, scaleY?: number) => void;
}

function arcHash(a: number, b: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function arcShellRadius(y: number): number {
  if (y < 0.32) return 0.22 + (Math.max(0, y) / 0.32) * 0.18;
  if (y > 1.3) return Math.max(0.1, 0.4 - (y - 1.3) * 1.4);
  return 0.4;
}

function createArcBuffer(): ArcBuffer {
  return { pos: new Float32Array(ARC_MAX_VERTS * 3), col: new Float32Array(ARC_MAX_VERTS * 3) };
}

function createArcIndex(): Uint16Array {
  const index = new Uint16Array(ARC_MAX_SEGS * ARC_QUADS_PER_SEG * 6);
  for (let q = 0; q < ARC_MAX_SEGS * ARC_QUADS_PER_SEG; q++) {
    const v = q * 4;
    index.set([v, v + 1, v + 2, v, v + 2, v + 3], q * 6);
  }
  return index;
}

const arcPts = new Float32Array((ARC_POINTS + ARC_BRANCH_SEGS + 1) * 3);

function arcTaper(s: number): number {
  return 0.35 + 0.65 * Math.sin(Math.PI * s);
}

function writeArcHalf(
  buf: ArcBuffer,
  quad: number,
  i0: number,
  i1: number,
  ox: number,
  oy: number,
  oz: number,
  wa: number,
  wb: number,
  r: number,
  g: number,
  b: number,
  edge: number,
): void {
  const ax = arcPts[i0 * 3];
  const ay = arcPts[i0 * 3 + 1];
  const az = arcPts[i0 * 3 + 2];
  const bx = arcPts[i1 * 3];
  const by = arcPts[i1 * 3 + 1];
  const bz = arcPts[i1 * 3 + 2];
  buf.pos.set(
    [ax, ay, az, ax + ox * wa, ay + oy * wa, az + oz * wa, bx + ox * wb, by + oy * wb, bz + oz * wb, bx, by, bz],
    quad * 12,
  );
  buf.col.set([r, g, b, r * edge, g * edge, b * edge, r * edge, g * edge, b * edge, r, g, b], quad * 12);
}

function pushArcSegment(
  core: ArcBuffer,
  glow: ArcBuffer,
  quad: number,
  i0: number,
  i1: number,
  wa: number,
  wb: number,
  intensity: number,
): number {
  let dx = arcPts[i1 * 3] - arcPts[i0 * 3];
  let dy = arcPts[i1 * 3 + 1] - arcPts[i0 * 3 + 1];
  let dz = arcPts[i1 * 3 + 2] - arcPts[i0 * 3 + 2];
  const len = Math.hypot(dx, dy, dz) || 1;
  dx /= len;
  dy /= len;
  dz /= len;
  let ux = Math.abs(dy) > 0.95 ? 0 : -dz;
  let uy = Math.abs(dy) > 0.95 ? dz : 0;
  let uz = Math.abs(dy) > 0.95 ? -dy : dx;
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul;
  uy /= ul;
  uz /= ul;
  const vx = dy * uz - dz * uy;
  const vy = dz * ux - dx * uz;
  const vz = dx * uy - dy * ux;
  const c = Math.min(1, intensity);
  const gl = Math.min(1, intensity) * 0.75;
  let q = quad;
  for (const [ox, oy, oz] of [
    [ux, uy, uz],
    [-ux, -uy, -uz],
    [vx, vy, vz],
    [-vx, -vy, -vz],
  ] as const) {
    writeArcHalf(core, q, i0, i1, ox, oy, oz, wa * ARC_CORE_WIDTH * 0.5, wb * ARC_CORE_WIDTH * 0.5, 0.88 * c, 0.96 * c, c, 0.45);
    writeArcHalf(glow, q, i0, i1, ox, oy, oz, wa * ARC_GLOW_WIDTH * 0.5, wb * ARC_GLOW_WIDTH * 0.5, 0.2 * gl, 0.58 * gl, gl, 0);
    q += 1;
  }
  return q;
}

function writeArcs(core: ArcBuffer, glow: ArcBuffer, t: number, rate: number, amt: number, surge: number, calm: boolean): number {
  let quads = 0;
  if (amt <= 0.01) return 0;
  const activeChance = calm ? 1 : 0.72 + surge * 0.28;
  for (let bolt = 0; bolt < ARC_BOLTS; bolt++) {
    const tt = t * rate + arcHash(bolt, 99) * 7;
    const strike = Math.floor(tt);
    const k = tt - strike;
    if (arcHash(bolt * 7 + 3, strike) > activeChance) continue;
    const flash = calm ? 0.7 : Math.sqrt(1 - k) * (0.8 + 0.2 * Math.sin(t * 90 + bolt * 2.3));
    const intensity = amt * flash * (0.75 + surge * 0.5);
    const h = (n: number) => arcHash(bolt * 31 + n, strike);
    const a0 = h(1) * TAU + (h(9) < 0.5 ? -1 : 1) * k * 0.35;
    const span = (h(2) - 0.5) * 2.8;
    const y0 = 0.06 + h(3) * 1.4;
    const y1 = h(5) < 0.35 ? y0 + (h(6) - 0.5) * 0.3 : 0.06 + h(4) * 1.4;
    const bulge = h(7) < 0.3 ? 0.35 + h(8) * 0.6 : h(8) * 0.12;
    for (let j = 0; j < ARC_POINTS; j++) {
      const s = j / (ARC_POINTS - 1);
      const inner = j > 0 && j < ARC_POINTS - 1;
      const a = a0 + span * s + (inner ? (h(20 + j) - 0.5) * 0.5 : 0);
      const y = y0 + (y1 - y0) * s + (inner ? (h(40 + j) - 0.5) * 0.18 : 0);
      const r = arcShellRadius(y) * (1 + bulge * Math.sin(Math.PI * s)) + 0.04 + (inner ? (h(60 + j) - 0.5) * 0.12 : 0);
      arcPts[j * 3] = Math.cos(a) * r;
      arcPts[j * 3 + 1] = y;
      arcPts[j * 3 + 2] = Math.sin(a) * r * ARC_DEPTH;
    }
    for (let j = 0; j < ARC_POINTS - 1; j++) {
      quads = pushArcSegment(core, glow, quads, j, j + 1, arcTaper(j / (ARC_POINTS - 1)), arcTaper((j + 1) / (ARC_POINTS - 1)), intensity);
    }
    if (h(80) < 0.6) {
      const from = 2 + Math.floor(h(81) * (ARC_POINTS - 4));
      let px = arcPts[from * 3];
      let py = arcPts[from * 3 + 1];
      let pz = arcPts[from * 3 + 2];
      const out = Math.atan2(pz / ARC_DEPTH, px);
      for (let m = 0; m <= ARC_BRANCH_SEGS; m++) {
        if (m > 0) {
          const ang = out + (h(90 + m) - 0.5) * 1.1;
          px += Math.cos(ang) * 0.1;
          pz += Math.sin(ang) * 0.1 * ARC_DEPTH;
          py += (h(95 + m) - 0.5) * 0.16;
        }
        const at = (ARC_POINTS + m) * 3;
        arcPts[at] = px;
        arcPts[at + 1] = py;
        arcPts[at + 2] = pz;
      }
      for (let m = 0; m < ARC_BRANCH_SEGS; m++) {
        const wa = 0.7 * (1 - m / ARC_BRANCH_SEGS) + 0.1;
        const wb = 0.7 * (1 - (m + 1) / ARC_BRANCH_SEGS) + 0.1;
        quads = pushArcSegment(core, glow, quads, ARC_POINTS + m, ARC_POINTS + m + 1, wa, wb, intensity * 0.8);
      }
    }
  }
  return quads;
}

/**
 * Shared Quick Step electric aura mesh group driven imperatively via `handleRef.current.step(...)`
 * inside a parent `useFrame` (zero React re-renders, zero per-frame allocations).
 */
export function QuickStepAuraFx({ handleRef }: { handleRef: RefObject<QuickStepAuraHandle | null> }) {
  const stepFxRef = useRef<Group>(null);
  const stepAuraRef = useRef<Mesh>(null);
  const stepAuraMatRef = useRef<MeshBasicMaterial>(null);
  const shimmerRefs = useRef<(Mesh | null)[]>([]);
  const shimmerMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const armedAmtRef = useRef(0);
  const arcCoreGeoRef = useRef<BufferGeometry>(null);
  const arcGlowGeoRef = useRef<BufferGeometry>(null);
  const arcCore = useMemo(() => createArcBuffer(), []);
  const arcGlow = useMemo(() => createArcBuffer(), []);
  const arcIndex = useMemo(() => createArcIndex(), []);

  const handle = useMemo<QuickStepAuraHandle>(
    () => ({
      step(t, dt, targetAmt, snapOffOnDrop, calm, scaleY = 1) {
        armedAmtRef.current += (targetAmt - armedAmtRef.current) * Math.min(1, dt * 8);
        if (snapOffOnDrop && targetAmt <= 0.01 && armedAmtRef.current > 0.5) armedAmtRef.current = 0;
        const armedAmt = armedAmtRef.current;
        if (stepFxRef.current) {
          stepFxRef.current.visible = armedAmt > 0.01;
          stepFxRef.current.scale.set(1 + (scaleY - 1) * 0.6, scaleY, 1 + (scaleY - 1) * 0.6);
        }
        if (armedAmt <= 0.01) return;

        const surge = calm ? 0.5 : Math.max(0, Math.sin(t * 5.3)) ** 3;
        if (stepAuraRef.current && stepAuraMatRef.current) {
          const breathe = 1 + Math.sin(t * 3.2) * 0.03;
          stepAuraRef.current.scale.set(breathe, breathe * 1.04, breathe);
          stepAuraMatRef.current.opacity = armedAmt * (0.025 + surge * 0.035);
        }
        const rate = calm ? ARC_RATE_CALM : ARC_RATE;
        const quads = writeArcs(arcCore, arcGlow, t, rate, armedAmt, surge, calm);
        for (const geo of [arcCoreGeoRef.current, arcGlowGeoRef.current]) {
          if (!geo) continue;
          geo.setDrawRange(0, quads * 6);
          geo.attributes.position.needsUpdate = true;
          geo.attributes.color.needsUpdate = true;
        }
        for (let i = 0; i < SHIMMERS; i++) {
          const mesh = shimmerRefs.current[i];
          const mat = shimmerMatRefs.current[i];
          if (!mesh || !mat) continue;
          const tt = t * (calm ? ARC_RATE_CALM : 6) + i * 0.53;
          const strike = Math.floor(tt);
          const k = tt - strike;
          const a = arcHash(i * 5 + 1, strike) * TAU;
          const y = 0.15 + arcHash(i * 5 + 2, strike) * 1.2;
          const r = arcShellRadius(y) + 0.05 + k * 0.32;
          mesh.position.set(Math.cos(a) * r, y + (arcHash(i * 5 + 3, strike) - 0.5) * k * 0.3, Math.sin(a) * r * ARC_DEPTH);
          mesh.rotation.set(0, -a, Math.PI / 2);
          mesh.scale.set(1, 0.3 + (1 - k) * 0.45, 1);
          const lit = calm || arcHash(i * 5 + 4, strike) < 0.7;
          mat.opacity = lit ? (1 - k) * armedAmt * 0.9 : 0;
        }
      },
    }),
    [arcCore, arcGlow],
  );

  useEffect(() => {
    handleRef.current = handle;
    return () => {
      if (handleRef.current === handle) handleRef.current = null;
    };
  }, [handleRef, handle]);

  return (
    <group ref={stepFxRef} visible={false}>
      <mesh ref={stepAuraRef} position={[0, 0.72, 0]}>
        <sphereGeometry args={[0.66, 20, 16]} />
        <meshBasicMaterial ref={stepAuraMatRef} color="#bae6fd" transparent opacity={0} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <group>
        {([
          [arcGlowGeoRef, arcGlow],
          [arcCoreGeoRef, arcCore],
        ] as const).map(([geoRef, buf], layer) => (
          <mesh key={layer} frustumCulled={false} renderOrder={layer + 1}>
            <bufferGeometry ref={geoRef} drawRange={{ start: 0, count: 0 }}>
              <bufferAttribute attach="attributes-position" args={[buf.pos, 3]} usage={DynamicDrawUsage} />
              <bufferAttribute attach="attributes-color" args={[buf.col, 3]} usage={DynamicDrawUsage} />
              <bufferAttribute attach="index" args={[arcIndex, 1]} />
            </bufferGeometry>
            <meshBasicMaterial vertexColors transparent blending={AdditiveBlending} depthWrite={false} side={2} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {Array.from({ length: SHIMMERS }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            shimmerRefs.current[i] = el;
          }}
        >
          <capsuleGeometry args={[0.008, 0.16, 3, 6]} />
          <meshBasicMaterial
            ref={(el) => {
              shimmerMatRefs.current[i] = el;
            }}
            color={i % 2 === 0 ? '#ffffff' : '#93c5fd'}
            transparent
            opacity={0}
            blending={AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
