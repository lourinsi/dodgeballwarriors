import { useCallback, useRef } from 'react';
import type { Group } from 'three';
import { getTeamPalette } from '../../engine/constants';
import type { GameSimulation } from '../../engine/simulation';
import type { Team } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, useRigRefs, type RigAnimContext } from './rigKit';
import { Blob, Box, Capsule, Chain, Cloth, Cylinder, KoEye, SquintEye, Torus, Wrap } from './rigParts';

const YELLOW = '#ffe11a';
const YELLOW_DARK = '#e0b800';
const ORANGE = '#ff8a2a';
const SNEAKER = '#36d16b';

/** Energetic wedge-shaped speedster: googly eyes, goggles, big green sneakers, streamlined scarf */
export function FastBoyRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const palette = getTeamPalette(team);
  const scarfRef = useRef<(Group | null)[]>([]);

  const animate = useCallback((ctx: RigAnimContext) => {
    const flutter = 0.15 + ctx.speedNorm * 0.45 + (ctx.airborne ? 0.3 : 0);
    scarfRef.current.forEach((seg, i) => {
      if (seg) seg.rotation.y = Math.sin(ctx.t * 12 - i * 0.9) * flutter * 0.6;
      if (seg) seg.rotation.x = 0.1 + ctx.speedNorm * 0.15;
    });
  }, []);

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} animate={animate}>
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
        <Box size={[0.5, 0.22, 0.2]} radius={0.08} position={[0, 0.33, 0.24]} rotation={[0.5, 0, 0]} color={YELLOW} roughness={0.5} />
        <Blob radius={0.2} position={[0, -0.25, 0.2]} scale={[1.2, 0.8, 0.4]} color={YELLOW_DARK} />

        {/* Goggles on the forehead */}
        <Torus radius={0.31} tube={0.03} position={[0, 0.32, 0]} rotation={[Math.PI / 2 + 0.1, 0, 0]} scale={[1, 0.8, 1]}>
          <Cloth color={palette.primary} />
        </Torus>
        {([-1, 1] as const).map((side) => (
          <group key={side} position={[side * 0.11, 0.36, 0.28]} rotation={[Math.PI / 2 - 0.4, 0, 0]}>
            <Cylinder radiusTop={0.075} height={0.05} color="#334155" metalness={0.6} roughness={0.3} />
            <Cylinder radiusTop={0.06} height={0.055} position={[0, 0.004, 0]} color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.4} roughness={0.1} />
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
              <ProjectileCore visualType="fastboy_spark" team={team} />
            </group>
          )}
        </group>
      ))}
    </WarriorShell>
  );
}
