import { useCallback, useRef } from 'react';
import type { Group } from 'three';
import { getTeamPalette } from '../../engine/constants';
import type { GameSimulation } from '../../engine/simulation';
import type { Team } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, useRigRefs, type RigAnimContext } from './rigKit';
import { Blob, Box, Capsule, Chain, Cloth, Cone, Cylinder, KoEye, SquintEye, Torus } from './rigParts';

const SKIN = '#8fd16a';
const SKIN_DARK = '#5fa83f';
const HAT = '#3d4fb8';
const ROBE = '#5b3fa8';
const HAIR = '#eef2f7';
const GOLD_CHAIN = '#f2c14e';

/** Hex-slinging witch: bent pointy hat, long nose, white hair, flared robe, glowing amulet, broom on back */
export function WitchRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const palette = getTeamPalette(team);
  const hatTipRef = useRef<(Group | null)[]>([]);
  const amuletRef = useRef<Group>(null);

  const animate = useCallback((ctx: RigAnimContext) => {
    hatTipRef.current.forEach((seg, i) => {
      if (seg) seg.rotation.z = -0.45 - i * 0.1 + Math.sin(ctx.t * 3 + i) * 0.08 - (ctx.airborne ? 0.3 : 0);
    });
    if (amuletRef.current) amuletRef.current.rotation.y += ctx.dt * 2;
  }, []);

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} animate={animate}>
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.12, 0.28, 0]}>
          <Capsule radius={0.05} length={0.12} position={[0, -0.1, 0]} color="#2e1f4f" />
          <Blob radius={1} position={[0, -0.23, 0.07]} scale={[0.08, 0.06, 0.17]} color="#2e1f4f" castShadow />
          <Cone radius={0.03} height={0.08} position={[0, -0.2, 0.24]} rotation={[1.2, 0, 0]} color="#2e1f4f" />
        </group>
      ))}

      {/* Flared robe */}
      <Cylinder radiusTop={0.2} radiusBottom={0.36} height={0.6} radialSegments={20} position={[0, 0.5, 0]} color={ROBE} roughness={0.75} castShadow />
      <Blob radius={0.22} position={[0, 0.78, 0]} scale={[1, 0.6, 0.9]} color={ROBE} roughness={0.75} />
      <Cylinder radiusTop={0.215} radiusBottom={0.22} height={0.06} position={[0, 0.6, 0]}>
        <Cloth color={palette.primary} />
      </Cylinder>
      {/* Glowing amulet */}
      <group position={[0, 0.72, 0.21]}>
        <Torus radius={0.08} tube={0.006} position={[0, 0.07, -0.04]} rotation={[0.4, 0, 0]} color={GOLD_CHAIN} metalness={0.8} />
        <group ref={amuletRef}>
          <mesh>
            <octahedronGeometry args={[0.045, 0]} />
            <meshStandardMaterial color="#67e8f9" emissive="#06b6d4" emissiveIntensity={1.6} />
          </mesh>
        </group>
      </group>
      {/* Broom on the back */}
      <group position={[0, 0.62, -0.25]} rotation={[0.2, 0, 0.9]}>
        <Capsule radius={0.025} length={0.8} color="#8b5a2b" roughness={0.8} />
        <Cone radius={0.1} height={0.22} position={[0, -0.5, 0]} color="#e6b450" roughness={0.9} />
        <Torus radius={0.05} tube={0.012} position={[0, -0.4, 0]} rotation={[Math.PI / 2, 0, 0]} color="#7c2d12" />
      </group>

      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === 1 ? refs.armR : refs.armL} position={[side * 0.25, 0.76, 0]} rotation={[-0.15, 0, side * 0.3]}>
          <Cone radius={0.1} height={0.24} position={[0, -0.12, 0]} rotation={[Math.PI, 0, 0]} color={ROBE} roughness={0.75} castShadow />
          <Blob radius={0.07} position={[0, -0.28, 0.01]} color={SKIN} castShadow />
          {side === 1 && (
            <group ref={refs.heldBall} position={[0.03, -0.34, 0.13]} scale={0.42}>
              <ProjectileCore visualType="witch_eye" team={team} />
            </group>
          )}
        </group>
      ))}

      <group ref={refs.head} position={[0, 1.08, 0.03]}>
        <Blob radius={0.3} segments={28} scale={[1, 1.05, 0.95]} color={SKIN} castShadow />
        {/* White hair spilling from under the hat */}
        {[-1, 1].map((side) =>
          [0, 1, 2].map((i) => (
            <Capsule key={`${side}-${i}`} radius={0.05} length={0.2} position={[side * (0.26 + i * 0.02), 0.02 - i * 0.06, -0.05 - i * 0.06]} rotation={[0.2, 0, side * 0.25]} color={HAIR} roughness={0.8} />
          )),
        )}
        {/* Long hooked nose with a wart */}
        <Cone radius={0.06} height={0.24} position={[0, -0.02, 0.36]} rotation={[Math.PI / 2 + 0.35, 0, 0]} color={SKIN} castShadow />
        <Blob radius={0.018} position={[0.035, 0.0, 0.4]} color={SKIN_DARK} />
        {/* Pointy chin */}
        <Cone radius={0.08} height={0.14} position={[0, -0.3, 0.12]} rotation={[Math.PI + 0.5, 0, 0]} color={SKIN} />

        <group ref={refs.face}>
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * 0.12, 0.07, 0.26]}>
              <Blob radius={0.055} scale={[1, 0.8, 0.5]} color="#fef08a" emissive="#facc15" emissiveIntensity={0.4} />
              <Capsule radius={0.012} length={0.03} position={[0, 0, 0.025]} color="#1b1420" />
              <Capsule radius={0.014} length={0.09} position={[0, 0.06, 0.01]} rotation={[0, 0, Math.PI / 2 + side * 0.4]} color="#3f3f46" />
            </group>
          ))}
          <Torus radius={0.08} tube={0.012} arc={Math.PI} position={[0, -0.12, 0.25]} rotation={[0.2, 0, Math.PI]} color="#2a1a35" />
          <Box size={[0.03, 0.035, 0.02]} radius={0.006} position={[0.03, -0.19, 0.28]} color="#fffbeb" />
        </group>
        <group ref={refs.faceHurt} visible={false}>
          <SquintEye side={1} position={[-0.12, 0.07, 0.29]} size={0.06} />
          <SquintEye side={-1} position={[0.12, 0.07, 0.29]} size={0.06} />
        </group>
        <group ref={refs.faceKo} visible={false}>
          <KoEye position={[-0.12, 0.07, 0.29]} size={0.06} />
          <KoEye position={[0.12, 0.07, 0.29]} size={0.06} />
        </group>

        {/* Pointy hat: brim, team band + buckle, cone, bent tip */}
        <group position={[0, 0.2, -0.02]} rotation={[-0.12, 0, 0.08]}>
          <Cylinder radiusTop={0.5} radiusBottom={0.5} height={0.03} radialSegments={28} color={HAT} roughness={0.7} castShadow />
          <Cylinder radiusTop={0.25} radiusBottom={0.3} height={0.3} position={[0, 0.16, 0]} color={HAT} roughness={0.7} castShadow />
          <Cylinder radiusTop={0.255} radiusBottom={0.305} height={0.07} position={[0, 0.05, 0]}>
            <Cloth color={palette.primary} />
          </Cylinder>
          <Box size={[0.1, 0.08, 0.02]} radius={0.01} position={[0, 0.05, 0.3]} color={GOLD_CHAIN} metalness={0.7} />
          <Chain
            count={3}
            chainRef={hatTipRef}
            position={[0, 0.3, 0]}
            joint={(i) => ({ position: [0, i === 0 ? 0 : 0.14, 0], rotation: [0, 0, -0.45 - i * 0.1] })}
            render={(i) => (
              <Cylinder radiusTop={0.2 - (i + 1) * 0.065} radiusBottom={0.25 - i * 0.065} height={0.15} position={[0, 0.07, 0]} color={HAT} roughness={0.7} />
            )}
          />
        </group>
      </group>
    </WarriorShell>
  );
}
