import { useCallback, useMemo, useRef } from 'react';
import { AdditiveBlending, DynamicDrawUsage, type BufferGeometry, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { getTeamPalette } from '../../engine/constants';
import { gameSettings } from '../../game/settings';
import { SOS_CHANNEL_MAX_SEC } from '../../engine/warriors/constants/fastboy_skills';
import type { GameSimulation } from '../../engine/simulation';
import type { Team } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, ultPart, useRigRefs, useUltParts, type RigAnimContext, type UltSignalStyle } from './rigKit';
import { Blob, Box, Capsule, Chain, Cloth, Cylinder, KoEye, SquintEye, Torus, Wrap } from './rigParts';

const YELLOW = '#ffe11a';
const YELLOW_DARK = '#e0b800';
const ORANGE = '#ff8a2a';
const SNEAKER = '#36d16b';
const STREAKS = 10;
const GHOSTS = 2;
/** Sweat drops flying off his head while he cramps after Speed of Sound */
const SWEAT = 4;
/** W Quick Step armed: electricity surging round him. Jagged bolts crawl over and loop off his body,
 * each re-struck several times a second (and fizzling out between strikes), swelling in surges */
const ARC_BOLTS = 10;
/** Points along each bolt (segments = points - 1) */
const ARC_POINTS = 8;
/** Each bolt may fork once: a short branch of this many segments */
const ARC_BRANCH_SEGS = 3;
const ARC_MAX_SEGS = ARC_BOLTS * (ARC_POINTS - 1 + ARC_BRANCH_SEGS);
/**
 * Every segment is two crossed ribbons (it reads from any angle), each two half-quads lit along the
 * bolt's line and fading to its edges: 4 quads, 16 vertices
 */
const ARC_QUADS_PER_SEG = 4;
const ARC_MAX_VERTS = ARC_MAX_SEGS * ARC_QUADS_PER_SEG * 4;
/** Bright core and soft glow widths, at a bolt's middle (it tapers to its ends) */
const ARC_CORE_WIDTH = 0.03;
const ARC_GLOW_WIDTH = 0.21;
/** Bolt strikes per second while armed, and with Less Animation on */
const ARC_RATE = 9;
const ARC_RATE_CALM = 3;
/** ...and sparks spitting off him */
const SHIMMERS = 6;

/** E ready: goggles and swept crest crackle with electric cyan arcs */
const FASTBOY_ULT: UltSignalStyle = { glow: '#22d3ee', tint: '#a5f3fc', tintMix: 0.3, glowIntensity: 1.7, ring: '#06b6d4', spark: '#e0f2fe', motion: 'crackle', height: 1.3 };

/** Energetic wedge-shaped speedster: googly eyes, goggles, big green sneakers, streamlined scarf */

export function FastBoyRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const ultParts = useUltParts();
  const palette = getTeamPalette(team);
  const scarfRef = useRef<(Group | null)[]>([]);
  const bounceRef = useRef<Group>(null);
  const sonicRef = useRef<Group>(null);
  const streakRefs = useRef<(Mesh | null)[]>([]);
  const streakMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const ghostRefs = useRef<(Group | null)[]>([]);
  const auraRef = useRef<Mesh>(null);
  const auraMatRef = useRef<MeshBasicMaterial>(null);
  const ringRef = useRef<Mesh>(null);
  const lastDirRef = useRef(1);
  const sonicAmtRef = useRef(0);
  const crampAmtRef = useRef(0);
  const sweatRefs = useRef<(Mesh | null)[]>([]);
  const sweatGroupRef = useRef<Group>(null);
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

  const animate = useCallback((ctx: RigAnimContext) => {
    const f = ctx.fighter;
    const sonic = f.speedOfSoundTimer > 0 && !ctx.isKo;
    // Holding E: crouched, shaking and gathering lightning; stronger the longer it is held
    const charge = f.sosChanneling && !ctx.isKo ? Math.min(1, f.sosCharge / SOS_CHANNEL_MAX_SEC) : 0;
    const charging = charge > 0;
    const flutter = 0.15 + ctx.speedNorm * 0.45 + (ctx.airborne ? 0.3 : 0) + (sonic ? 0.5 : 0);
    scarfRef.current.forEach((seg, i) => {
      if (seg) seg.rotation.y = Math.sin(ctx.t * (sonic ? 24 : 12) - i * 0.9) * flutter * 0.6;
      if (seg) seg.rotation.x = 0.1 + ctx.speedNorm * 0.15;
    });

    // Restless idle: can't stand still - bouncy toe-hops (bigger when supersonic)
    if (bounceRef.current) {
      const idle = !ctx.isKo && !ctx.airborne && ctx.speedNorm < 0.15 && !charging;
      const hop = idle ? Math.abs(Math.sin(ctx.t * (sonic ? 16 : 8.5))) * (sonic ? 0.07 : 0.045) : 0;
      bounceRef.current.position.y = hop - charge * 0.05;
      bounceRef.current.scale.set(1 + charge * 0.08, 1 - charge * 0.12, 1 + charge * 0.08);
      bounceRef.current.rotation.z = charging
        ? Math.sin(ctx.t * 55) * 0.03 * (0.4 + charge)
        : idle
          ? Math.sin(ctx.t * 4.25) * 0.05
          : 0;
    }

    // ---- After Speed of Sound: leg cramp. Hunched, wobbling, clutching a twitching leg,
    // sweat flying off his head ----
    const cramped = f.sosCrampTimer > 0 && !ctx.isKo;
    crampAmtRef.current += ((cramped ? 1 : 0) - crampAmtRef.current) * Math.min(1, ctx.dt * 12);
    const cramp = crampAmtRef.current;
    if (sweatGroupRef.current) sweatGroupRef.current.visible = cramp > 0.05;
    if (cramp > 0.02) {
      const twitch = Math.sin(ctx.t * 38) * 0.12;
      if (bounceRef.current) {
        bounceRef.current.rotation.x = 0.32 * cramp;
        bounceRef.current.rotation.z = Math.sin(ctx.t * 9) * 0.09 * cramp;
        bounceRef.current.position.y = -0.06 * cramp + Math.abs(Math.sin(ctx.t * 9)) * 0.02 * cramp;
      }
      // The cramped leg is hiked up and twitching; the other one wobbles to keep balance
      if (refs.footR.current) {
        refs.footR.current.rotation.x = (-1.15 + twitch) * cramp;
        refs.footR.current.position.y = 0.3 + 0.14 * cramp;
      }
      if (refs.footL.current) refs.footL.current.rotation.z = Math.sin(ctx.t * 9) * 0.12 * cramp;
      // Both hands grab at the leg / flail for balance
      if (refs.armR.current) refs.armR.current.rotation.set(0.75 * cramp, 0, 0.15 + Math.sin(ctx.t * 20) * 0.1 * cramp);
      if (refs.armL.current) refs.armL.current.rotation.set(-0.3 * cramp, 0, -0.35 - (0.9 + Math.sin(ctx.t * 11) * 0.35) * cramp);
      for (let i = 0; i < SWEAT; i++) {
        const drop = sweatRefs.current[i];
        if (!drop) continue;
        const p = (ctx.t * 1.9 + i / SWEAT) % 1;
        const side = i % 2 ? 1 : -1;
        drop.position.set(side * (0.22 + p * 0.35), 1.35 + p * 0.25 - p * p * 0.75, 0.1 + (i % 3) * 0.05);
        drop.scale.setScalar((1 - p * 0.6) * cramp);
      }
    }

    // ---- W Quick Step armed: electricity surging round him (bolts and sparks), his pose untouched.
    // The blink itself (the lightning streak and the afterimage left behind) is VfxLayer's ----
    const armedNow = f.quickStepArmed && !ctx.isKo;
    armedAmtRef.current += ((armedNow ? 1 : 0) - armedAmtRef.current) * Math.min(1, ctx.dt * 8);
    // It snaps off the instant he blinks (he is somewhere else now); it fades in when armed
    if (!armedNow && armedAmtRef.current > 0.5) armedAmtRef.current = 0;
    const armedAmt = armedAmtRef.current;
    if (stepFxRef.current) stepFxRef.current.visible = armedAmt > 0.01;
    if (armedAmt > 0.01) {
      const calm = gameSettings.getSnapshot().lessAnimation;
      // Surges: every so often the charge swells (more bolts, brighter) - steady with Less Animation
      const surge = calm ? 0.5 : Math.max(0, Math.sin(ctx.t * 5.3)) ** 3;
      if (stepAuraRef.current && stepAuraMatRef.current) {
        const breathe = 1 + Math.sin(ctx.t * 3.2) * 0.03;
        stepAuraRef.current.scale.set(breathe, breathe * 1.04, breathe);
        stepAuraMatRef.current.opacity = armedAmt * (0.025 + surge * 0.035);
      }
      const rate = calm ? ARC_RATE_CALM : ARC_RATE;
      const quads = writeArcs(arcCore, arcGlow, ctx.t, rate, armedAmt, surge, calm);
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
        // Sparks spitting off him: each flies out from a fresh spot on every strike and dies
        const tt = ctx.t * (calm ? ARC_RATE_CALM : 6) + i * 0.53;
        const strike = Math.floor(tt);
        const k = tt - strike;
        const a = arcHash(i * 5 + 1, strike) * Math.PI * 2;
        const y = 0.15 + arcHash(i * 5 + 2, strike) * 1.2;
        const r = arcShellRadius(y) + 0.05 + k * 0.32;
        mesh.position.set(Math.cos(a) * r, y + (arcHash(i * 5 + 3, strike) - 0.5) * k * 0.3, Math.sin(a) * r * ARC_DEPTH);
        mesh.rotation.set(0, -a, Math.PI / 2);
        mesh.scale.set(1, 0.3 + (1 - k) * 0.45, 1);
        const lit = calm || arcHash(i * 5 + 4, strike) < 0.7;
        mat.opacity = lit ? (1 - k) * armedAmt * 0.9 : 0;
      }
    }

    // ---- Speed of Sound: electric streaks, afterimages, aura ----
    const amtTarget = sonic ? 1 : charging ? 0.3 + charge * 0.7 : 0;
    sonicAmtRef.current += (amtTarget - sonicAmtRef.current) * Math.min(1, ctx.dt * 10);
    const amt = sonicAmtRef.current;
    if (sonicRef.current) sonicRef.current.visible = amt > 0.02;
    if (amt <= 0.02) return;

    if (Math.abs(ctx.strafe) > 0.08) lastDirRef.current = Math.sign(ctx.strafe);
    const dir = lastDirRef.current;
    const moving = Math.min(1, ctx.speedNorm * 1.4);

    for (let i = 0; i < STREAKS; i++) {
      const mesh = streakRefs.current[i];
      const mat = streakMatRefs.current[i];
      if (!mesh || !mat) continue;
      const phase = (ctx.t * 2.6 + i / STREAKS) % 1;
      const yy = 0.15 + ((i * 0.37) % 1) * 1.05;
      const zz = -0.28 + ((i * 0.61) % 1) * 0.56;
      if (moving > 0.2) {
        // Trail behind the strafe direction
        mesh.position.set(-dir * (0.3 + phase * 1.1), yy, zz);
        mesh.rotation.set(0, 0, Math.PI / 2);
        mesh.scale.set(1, (0.35 + moving * 0.75) * (1 - phase * 0.4), 1);
      } else {
        // Standing: streaks race up and around the body
        const a = i * 2.4 + ctx.t * 7;
        mesh.position.set(Math.cos(a) * 0.48, 0.1 + phase * 1.3, Math.sin(a) * 0.48);
        mesh.rotation.set(0, 0, 0);
        mesh.scale.set(1, 0.45, 1);
      }
      mat.opacity = (1 - phase) * 0.85 * amt;
    }

    ghostRefs.current.forEach((ghost, i) => {
      if (!ghost) return;
      const lag = (i + 1) * (0.22 + moving * 0.25);
      ghost.position.set(-dir * lag * (0.35 + moving), Math.sin(ctx.t * 20 + i) * 0.02, -0.04 * (i + 1));
      ghost.visible = sonic && (moving > 0.15 || Math.sin(ctx.t * 30 + i * 2) > 0);
    });

    if (auraRef.current && auraMatRef.current) {
      const grow = 1 + charge * 0.7;
      auraRef.current.scale.set(grow * (1 + Math.sin(ctx.t * 26) * 0.05), grow * (1.05 + Math.sin(ctx.t * 19) * 0.05), grow);
      auraMatRef.current.opacity = (0.12 + charge * 0.2 + Math.sin(ctx.t * 33) * 0.04) * amt;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += ctx.dt * (14 + charge * 30);
      ringRef.current.scale.setScalar(1 + charge * 0.9);
    }
  }, [arcCore, arcGlow]);

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} animate={animate} ultSignal={FASTBOY_ULT} ultParts={ultParts}>
      {/* ---- Speed of Sound FX (hidden until supersonic) ---- */}
      <group ref={sonicRef} visible={false}>
        {Array.from({ length: STREAKS }).map((_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              streakRefs.current[i] = el;
            }}
          >
            <capsuleGeometry args={[0.018, 0.5, 3, 6]} />
            <meshBasicMaterial
              ref={(el) => {
                streakMatRefs.current[i] = el;
              }}
              color={i % 3 === 0 ? '#fde047' : '#67e8f9'}
              transparent
              opacity={0}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
        {Array.from({ length: GHOSTS }).map((_, i) => (
          <group
            key={i}
            ref={(el) => {
              ghostRefs.current[i] = el;
            }}
          >
            <mesh position={[0, 0.82, 0]} rotation={[0.12, 0, 0]}>
              <boxGeometry args={[0.62, 0.95, 0.5]} />
              <meshBasicMaterial
                color={i === 0 ? '#22d3ee' : '#fde047'}
                transparent
                opacity={0.22 - i * 0.07}
                blending={AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          </group>
        ))}
        <mesh ref={auraRef} position={[0, 0.72, 0]}>
          <sphereGeometry args={[0.62, 20, 16]} />
          <meshBasicMaterial ref={auraMatRef} color="#67e8f9" transparent opacity={0.2} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh ref={ringRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.62, 0.74, 6]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.8} blending={AdditiveBlending} depthWrite={false} side={2} />
        </mesh>
      </group>

      {/* ---- W Quick Step armed FX (hidden unless armed) ---- */}
      <group ref={stepFxRef} visible={false}>
        <mesh ref={stepAuraRef} position={[0, 0.72, 0]}>
          <sphereGeometry args={[0.66, 20, 16]} />
          <meshBasicMaterial ref={stepAuraMatRef} color="#bae6fd" transparent opacity={0} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
        {/* Armed: the surging bolts (glow under core); vertex colors fade them out, black = unseen */}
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

      {/* Cramp sweat drops (hidden unless cramped) */}
      <group ref={sweatGroupRef} visible={false}>
        {Array.from({ length: SWEAT }).map((_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              sweatRefs.current[i] = el;
            }}
            scale={[0, 0, 0]}
          >
            <sphereGeometry args={[0.045, 10, 8]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.35} roughness={0.1} transparent opacity={0.9} />
          </mesh>
        ))}
      </group>

      <group ref={bounceRef}>
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.14, 0.3, 0]}>
          <Capsule radius={0.035} length={0.16} position={[0, -0.12, 0]} color="#1b1420" castShadow />
          {/* Chunky sneaker */}
          <Blob radius={1} position={[0, -0.24, 0.06]} scale={[0.12, 0.08, 0.19]} color={SNEAKER} roughness={0.45} castShadow />
          <Box size={[0.22, 0.04, 0.36]} radius={0.018} position={[0, -0.3, 0.06]} color="#f8fafc" />
          {[0, 1].map((l) => (
            <Capsule key={l} radius={0.008} length={0.08} position={[0, -0.18, 0.1 + l * 0.05]} rotation={[0, 0, Math.PI / 2]} color="#ffffff" />
          ))}
        </group>
      ))}

      {/* One-piece leaning wedge body/head */}
      <group ref={refs.head} position={[0, 0.82, 0]}>
        <Box size={[0.62, 0.95, 0.5]} radius={0.2} rotation={[0.12, 0, 0]} color={YELLOW} roughness={0.5} castShadow />
        {/* Swept crest: crackles when E is ready */}
        <group ref={ultPart(ultParts, 0)}>
          <Box size={[0.5, 0.22, 0.2]} radius={0.08} position={[0, 0.33, 0.24]} rotation={[0.5, 0, 0]} color={YELLOW} roughness={0.5} />
        </group>
        <Blob radius={0.2} position={[0, -0.25, 0.2]} scale={[1.2, 0.8, 0.4]} color={YELLOW_DARK} />

        {/* Goggles on the forehead */}
        <Torus radius={0.31} tube={0.03} position={[0, 0.32, 0]} rotation={[Math.PI / 2 + 0.1, 0, 0]} scale={[1, 0.8, 1]}>
          <Cloth color={palette.primary} />
        </Torus>
        {([-1, 1] as const).map((side) => (
          <group key={side} position={[side * 0.11, 0.36, 0.28]} rotation={[Math.PI / 2 - 0.4, 0, 0]}>
            <Cylinder radiusTop={0.075} height={0.05} color="#334155" metalness={0.6} roughness={0.3} />
            <group ref={ultPart(ultParts, side === -1 ? 1 : 2)}>
              <Cylinder radiusTop={0.06} height={0.055} position={[0, 0.004, 0]} color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.4} roughness={0.1} />
            </group>
          </group>
        ))}

        {/* Streamlined scarf trailing back */}
        <Chain
          count={4}
          chainRef={scarfRef}
          position={[0.18, -0.05, -0.2]}
          rotation={[0, Math.PI, 0]}
          joint={(i) => ({ position: [0, 0, i === 0 ? 0 : 0.14] })}
          render={(i) => (
            <mesh position={[0, 0, 0.07]}>
              <boxGeometry args={[0.025, 0.11 - i * 0.015, 0.15]} />
              <Cloth color={i % 2 ? palette.dark : palette.primary} doubleSide />
            </mesh>
          )}
        />

        <group ref={refs.face}>
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * 0.12, 0.12, 0.25]}>
              <Blob radius={0.1} scale={[1, 1.1, 0.6]} color="#ffffff" roughness={0.2} />
              <Blob radius={0.045} position={[side * 0.02, -0.01, 0.055]} color="#0b0710" roughness={0.15} />
              <Blob radius={0.014} position={[0.02, 0.02, 0.085]} color="#ffffff" />
            </group>
          ))}
          <Torus radius={0.05} tube={0.012} arc={Math.PI * 0.8} position={[0.03, -0.06, 0.255]} rotation={[0, 0, Math.PI + 0.3]} color="#1b1420" />
        </group>
        <group ref={refs.faceHurt} visible={false}>
          <SquintEye side={1} position={[-0.12, 0.12, 0.3]} />
          <SquintEye side={-1} position={[0.12, 0.12, 0.3]} />
        </group>
        <group ref={refs.faceKo} visible={false}>
          <KoEye position={[-0.12, 0.12, 0.3]} />
          <KoEye position={[0.12, 0.12, 0.3]} />
        </group>
      </group>

      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === 1 ? refs.armR : refs.armL} position={[side * 0.32, 0.68, 0.05]} rotation={[-0.2, 0, side * 0.35]}>
          <Capsule radius={0.035} length={0.18} position={[0, -0.1, 0]} color="#1b1420" />
          <Wrap radius={0.05} length={0.05} color={palette.primary} position={[0, -0.2, 0]} />
          <Blob radius={0.075} position={[0, -0.27, 0.01]} color={ORANGE} castShadow />
          {side === 1 && (
            <group ref={refs.heldBall} position={[0.03, -0.33, 0.13]} scale={0.42}>
              <ProjectileCore visualType="fastboy_bolt" team={team} />
            </group>
          )}
        </group>
      ))}
      </group>
    </WarriorShell>
  );
}

// =====================================================================================
// W Quick Step armed: the electricity, rebuilt every frame into two small vertex buffers (a bright core
// and its soft glow). Render only: a fixed hash picks each strike's shape, so it never touches the sim.
// =====================================================================================

/** The bolts crawl over a shell round him, this much shallower front to back than side to side */
const ARC_DEPTH = 0.85;
const TAU = Math.PI * 2;

/** Stable 0..1 per (a, b): the same bolt on the same strike always takes the same shape */
function arcHash(a: number, b: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Radius of that shell at height y: snug round his sneakers, then his body, closing over his crest */
function arcShellRadius(y: number): number {
  if (y < 0.32) return 0.22 + (Math.max(0, y) / 0.32) * 0.18;
  if (y > 1.3) return Math.max(0.1, 0.4 - (y - 1.3) * 1.4);
  return 0.4;
}

interface ArcBuffer {
  pos: Float32Array;
  col: Float32Array;
}

function createArcBuffer(): ArcBuffer {
  return { pos: new Float32Array(ARC_MAX_VERTS * 3), col: new Float32Array(ARC_MAX_VERTS * 3) };
}

/** Two triangles per quad, for every quad the bolts can use */
function createArcIndex(): Uint16Array {
  const index = new Uint16Array(ARC_MAX_SEGS * ARC_QUADS_PER_SEG * 6);
  for (let q = 0; q < ARC_MAX_SEGS * ARC_QUADS_PER_SEG; q++) {
    const v = q * 4;
    index.set([v, v + 1, v + 2, v, v + 2, v + 3], q * 6);
  }
  return index;
}

/** The current bolt's points (its fork's after them) */
const arcPts = new Float32Array((ARC_POINTS + ARC_BRANCH_SEGS + 1) * 3);

/** Thin at a bolt's ends, full in its middle */
function arcTaper(s: number): number {
  return 0.35 + 0.65 * Math.sin(Math.PI * s);
}

/**
 * Half a ribbon along points i0 -> i1: from the bolt's line out to one edge (offset o, half-widths
 * wa / wb at each end), lit `edge` times as bright at the edge as on the line
 */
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
  // On the line at a, out at a's edge, out at b's edge, on the line at b
  buf.pos.set(
    [ax, ay, az, ax + ox * wa, ay + oy * wa, az + oz * wa, bx + ox * wb, by + oy * wb, bz + oz * wb, bx, by, bz],
    quad * 12,
  );
  buf.col.set([r, g, b, r * edge, g * edge, b * edge, r * edge, g * edge, b * edge, r, g, b], quad * 12);
}

/**
 * One bolt segment (points i0 -> i1) as two crossed ribbons in both buffers: a white-blue core and a
 * wider sky-blue glow fading out to its edges, `intensity` bright (additive: 0 is unseen). Returns the
 * next free quad.
 */
function pushArcSegment(core: ArcBuffer, glow: ArcBuffer, quad: number, i0: number, i1: number, wa: number, wb: number, intensity: number): number {
  let dx = arcPts[i1 * 3] - arcPts[i0 * 3];
  let dy = arcPts[i1 * 3 + 1] - arcPts[i0 * 3 + 1];
  let dz = arcPts[i1 * 3 + 2] - arcPts[i0 * 3 + 2];
  const len = Math.hypot(dx, dy, dz) || 1;
  dx /= len;
  dy /= len;
  dz /= len;
  // u: across the segment (d x up, or d x X when it runs straight up), v: d x u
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

/**
 * Strikes this frame's bolts into both buffers and returns how many quads each now holds. Each bolt
 * is re-struck `rate` times a second on its own beat (a strike flashes on and fizzles out; some beats
 * stay dark, fewer during a surge); it runs up, down or round him over the shell, sometimes looping
 * out off his side, zig-zagging as it goes, and may fork. `calm` (Less Animation): every bolt stays
 * lit at a steady brightness and is re-struck slowly.
 */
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
    // Its run: anywhere from his sneakers to over his crest, crawling a little while it lives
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
    // A fork off its middle, shooting further out from him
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
