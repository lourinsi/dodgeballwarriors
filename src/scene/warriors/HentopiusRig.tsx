import { useCallback, useRef, type ReactNode, type RefObject } from 'react';
import type { Group } from 'three';
import { getTeamPalette } from '../../engine/constants';
import type { GameSimulation } from '../../engine/simulation';
import type { Team } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, useRigRefs, type RigAnimContext } from './rigKit';
import {
  Blob,
  Box,
  Capsule,
  Chain,
  Cloth,
  Cylinder,
  KoEye,
  SquintEye,
  Torus,
  Wrap,
} from './rigParts';

const GREEN = '#5ccf6a';
const GREEN_DARK = '#2f9a45';
const SPOT = '#43b358';
const SUCKER = '#dfffd2';
const INK = '#16301c';

const LEG_SEGMENTS = 5;
const LEG_CURL = [0.05, 0.25, 0.35, 0.45, 0.55];
const ARM_SEGMENTS = 4;

/** One curling tentacle extending down from its pivot and curling toward local +X */
function Tentacle({
  chainRef,
  segments,
  curl,
  baseRadius,
  segLen,
  tip,
}: {
  chainRef: RefObject<(Group | null)[]>;
  segments: number;
  curl: readonly number[];
  baseRadius: number;
  segLen: number;
  tip?: ReactNode;
}) {
  return (
    <Chain
      count={segments}
      chainRef={chainRef}
      joint={(i) => ({ position: [0, i === 0 ? 0 : -segLen, 0], rotation: [0, 0, curl[i] ?? 0] })}
      render={(i) => {
        const r = baseRadius * (1 - (i / segments) * 0.6);
        return (
          <>
            <Capsule radius={r} length={segLen * 1.05} position={[0, -segLen / 2, 0]} color={GREEN} castShadow={i < 2} />
            {/* Suckers on the curling (+X) side */}
            <Blob radius={r * 0.38} position={[r * 0.82, -segLen / 2, 0]} scale={[0.5, 1, 1]} color={SUCKER} roughness={0.5} />
            {i === segments - 1 && tip}
          </>
        );
      }}
    />
  );
}

/**
 * Smug octopus brawler: bulbous spotted mantle, half-lidded "¬ Ü ¬" side-eye,
 * sailor cap and team neckerchief, curling sucker tentacles (arms + legs),
 * team tentacle wraps, and an ink-vortex dodgeball.
 */
export function HentopiusRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const palette = getTeamPalette(team);
  const cloth = palette.primary;
  const clothDark = palette.dark;

  const mantleRef = useRef<Group>(null);
  const legChains = useRef(
    Array.from({ length: 4 }, () => ({ current: [] as (Group | null)[] })),
  );
  const armChainL = useRef<(Group | null)[]>([]);
  const armChainR = useRef<(Group | null)[]>([]);
  const pupilsRef = useRef<Group>(null);

  const animate = useCallback((ctx: RigAnimContext) => {
    const { t, speedNorm, airborne, taunting, isKo } = ctx;

    // Mantle breathing / squish
    if (mantleRef.current) {
      const breath = isKo ? 0 : Math.sin(t * 2.6) * 0.025 + (taunting ? Math.sin(t * 14) * 0.04 : 0);
      mantleRef.current.scale.set(1 - breath * 0.6, 1 + breath, 1 - breath * 0.6);
    }

    // Leg tentacles ripple; tuck up when airborne
    legChains.current.forEach((chain, legIdx) => {
      const segs = chain.current;
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        if (!seg) continue;
        const wave = Math.sin(t * (5 + speedNorm * 7) - i * 0.8 + legIdx * 1.7) * (0.08 + speedNorm * 0.12);
        seg.rotation.z = (LEG_CURL[i] ?? 0) * (airborne ? 1.6 : 1) + wave;
      }
    });

    // Arm tentacles sway softly with a curl at the tip
    for (const [segs, phase] of [
      [armChainL.current, 0],
      [armChainR.current, 1.3],
    ] as const) {
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        if (!seg) continue;
        seg.rotation.x = -0.1 * i + Math.sin(t * 3.5 - i * 0.7 + phase) * 0.08;
      }
    }

    // Smug side-eye drifts left and right
    if (pupilsRef.current) {
      pupilsRef.current.position.x = 0.022 + Math.sin(t * 0.9) * 0.012;
    }
  }, []);

  const legs = [
    { y: -Math.PI * 0.25, x: 0.12, z: 0.1, ref: refs.footR },
    { y: -Math.PI * 0.75, x: -0.12, z: 0.1, ref: refs.footL },
    { y: Math.PI * 0.25, x: 0.14, z: -0.1, ref: null },
    { y: Math.PI * 0.75, x: -0.14, z: -0.1, ref: null },
  ];

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} animate={animate} shadowRadius={0.6}>
      {/* ===================== LEG TENTACLES ===================== */}
      {legs.map((leg, i) => (
        <group key={i} ref={leg.ref ?? undefined} position={[leg.x, 0.42, leg.z]}>
          <group rotation={[0, leg.y, 0.2]}>
            <Tentacle chainRef={legChains.current[i]} segments={LEG_SEGMENTS} curl={LEG_CURL} baseRadius={0.075} segLen={0.095} />
          </group>
        </group>
      ))}

      {/* ===================== BODY SKIRT ===================== */}
      <Blob radius={1} position={[0, 0.52, 0]} scale={[0.3, 0.17, 0.28]} color={GREEN} castShadow />
      <Blob radius={1.01} position={[0, 0.52, 0]} scale={[0.3, 0.17, 0.28]} theta={[1.6, 1.0]} color={GREEN_DARK} />

      {/* Team neckerchief */}
      <group position={[0, 0.66, 0.24]} rotation={[0.35, 0, 0]}>
        <Torus radius={0.17} tube={0.04} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.17]} scale={[1.3, 1, 1]}>
          <Cloth color={cloth} />
        </Torus>
        <Blob radius={0.05} position={[0, 0, 0]}>
          <Cloth color={clothDark} />
        </Blob>
        <mesh position={[0, -0.09, 0.0]} rotation={[0, 0, Math.PI]} scale={[1, 1, 0.25]}>
          <coneGeometry args={[0.11, 0.17, 3]} />
          <Cloth color={cloth} />
        </mesh>
      </group>

      {/* ===================== ARM TENTACLES ===================== */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={side === 1 ? refs.armR : refs.armL}
          position={[side * 0.3, 0.64, 0.06]}
          rotation={[-0.1, 0, side * 0.35]}
        >
          <group rotation={[0, side === 1 ? Math.PI : 0, 0]}>
            <Tentacle
              chainRef={side === 1 ? armChainR : armChainL}
              segments={ARM_SEGMENTS}
              curl={[0, 0.12, 0.18, 0.28]}
              baseRadius={0.07}
              segLen={0.09}
              tip={
                <group position={[0, -0.09, 0]}>
                  <Wrap radius={0.042} length={0.06} color={cloth} />
                  <Blob radius={0.06} position={[0, -0.06, 0]} scale={[1, 0.8, 1]} color={GREEN} />
                </group>
              }
            />
          </group>
          {side === 1 && (
            <group ref={refs.heldBall} position={[0.03, -0.44, 0.14]} scale={0.43}>
              <ProjectileCore visualType="hentopius_ink" team={team} />
            </group>
          )}
        </group>
      ))}

      {/* ===================== MANTLE HEAD ===================== */}
      <group ref={refs.head} position={[0, 0.95, 0]}>
        <group ref={mantleRef}>
          <Blob radius={0.4} segments={32} position={[0, 0.06, -0.02]} scale={[1, 1.12, 0.96]} color={GREEN} castShadow />
          {[
            [-0.2, 0.32, -0.15, 0.07],
            [0.18, 0.38, -0.2, 0.06],
            [0.05, 0.22, -0.34, 0.08],
            [-0.3, 0.1, -0.2, 0.05],
            [0.32, 0.16, -0.12, 0.05],
          ].map(([x, y, z, r], i) => (
            <Blob key={i} radius={r} position={[x, y, z]} scale={[1, 1, 0.4]} rotation={[0, Math.atan2(x, z), 0]} color={SPOT} />
          ))}
        </group>

        {/* Tilted sailor cap */}
        <group position={[0.1, 0.49, 0.0]} rotation={[0.1, 0, -0.28]}>
          <Cylinder radiusTop={0.16} radiusBottom={0.15} height={0.08} color="#f8fafc" roughness={0.55} castShadow />
          <Cylinder radiusTop={0.155} height={0.03} position={[0, -0.02, 0]}>
            <Cloth color={cloth} />
          </Cylinder>
          <Box size={[0.2, 0.02, 0.1]} radius={0.008} position={[0, -0.035, 0.16]} rotation={[0.2, 0, 0]} color="#111827" roughness={0.3} />
          <Blob radius={0.025} position={[0, 0.045, 0]} color={clothDark} />
        </group>

        {/* Shared mouth "Ü" dots */}
        {([-1, 1] as const).map((side) => (
          <Blob key={side} radius={0.012} position={[side * 0.025, -0.12, 0.345]} color={INK} />
        ))}

        {/* Normal: smug half-lidded side-eye with "¬" brows and a little U mouth */}
        <group ref={refs.face}>
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * 0.14, 0.0, 0.33]} rotation={[0, side * 0.32, 0]}>
              <Blob radius={0.08} scale={[1, 1, 0.6]} color="#fbfff8" roughness={0.25} />
              <Blob radius={0.083} scale={[1, 1, 0.62]} theta={[0, 1.55]} rotation={[0.15, 0, 0]} color={GREEN} />
              <Torus radius={0.07} tube={0.008} arc={Math.PI} rotation={[0.15, 0, 0]} position={[0, -0.005, 0.02]} color={GREEN_DARK} />
              <Capsule radius={0.013} length={0.1} position={[0, 0.11, 0.02]} rotation={[0, 0, Math.PI / 2]} color={INK} />
              <Capsule radius={0.013} length={0.05} position={[side * 0.062, 0.085, 0.02]} color={INK} />
            </group>
          ))}
          <group ref={pupilsRef} position={[0.022, -0.035, 0.375]}>
            {([-1, 1] as const).map((side) => (
              <Blob key={side} radius={0.03} position={[side * 0.14, 0, 0]} scale={[1, 0.8, 0.5]} color="#0b1210" roughness={0.15} />
            ))}
          </group>
          <Torus radius={0.03} tube={0.009} arc={Math.PI} position={[0.005, -0.17, 0.335]} rotation={[0.25, 0, Math.PI + 0.15]} color={INK} />
        </group>

        <group ref={refs.faceHurt} visible={false}>
          <SquintEye side={1} position={[-0.14, 0.0, 0.37]} />
          <SquintEye side={-1} position={[0.14, 0.0, 0.37]} />
          <Blob radius={0.035} position={[0, -0.17, 0.34]} scale={[1, 1.2, 0.4]} color={INK} />
        </group>

        <group ref={refs.faceKo} visible={false}>
          <KoEye position={[-0.14, 0.0, 0.37]} />
          <KoEye position={[0.14, 0.0, 0.37]} />
          <Blob radius={0.03} position={[0, -0.17, 0.34]} scale={[1.4, 0.6, 0.4]} color={INK} />
        </group>

        {/* Smug blush */}
        {([-1, 1] as const).map((side) => (
          <Blob key={side} radius={0.045} position={[side * 0.25, -0.1, 0.285]} scale={[1.3, 0.65, 0.4]} rotation={[0, side * 0.6, 0]} color="#ff9fb2" roughness={0.7} />
        ))}
      </group>
    </WarriorShell>
  );
}
