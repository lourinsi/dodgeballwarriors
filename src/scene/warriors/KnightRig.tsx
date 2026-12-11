import { useCallback, useRef } from 'react';
import type { Group } from 'three';
import { getTeamPalette } from '../../engine/constants';
import type { GameSimulation } from '../../engine/simulation';
import type { Team } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, useRigRefs, type RigAnimContext } from './rigKit';
import { Blob, Box, Capsule, Chain, Cloth, Cylinder, Torus } from './rigParts';

const STEEL = '#b9c8e8';
const STEEL_DARK = '#7b8db3';
const GOLD = '#f2c14e';
const PLUME = '#8b3fd1';

/** Chunky paladin: crested bucket helm with glowing visor, purple plume, team tabard, shield, sword on back */
export function KnightRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const palette = getTeamPalette(team);
  const plumeRef = useRef<(Group | null)[]>([]);
  const visorGlowRef = useRef<Group>(null);

  const animate = useCallback((ctx: RigAnimContext) => {
    plumeRef.current.forEach((seg, i) => {
      if (seg) seg.rotation.x = -0.35 - ctx.speedNorm * 0.15 + Math.sin(ctx.t * 5 - i * 0.7) * 0.08;
    });
    if (visorGlowRef.current) visorGlowRef.current.visible = !ctx.isKo;
  }, []);

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} animate={animate}>
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.14, 0.32, 0]}>
          <Capsule radius={0.095} length={0.1} position={[0, -0.09, 0]} color={STEEL} metalness={0.3} roughness={0.28} castShadow />
          <Blob radius={1} position={[0, -0.26, 0.05]} scale={[0.11, 0.075, 0.17]} color={STEEL_DARK} metalness={0.3} roughness={0.3} castShadow />
        </group>
      ))}

      <Blob radius={1} position={[0, 0.56, 0]} scale={[0.3, 0.33, 0.27]} color={STEEL} metalness={0.3} roughness={0.28} castShadow />
      {/* Team tabard with gold cross */}
      <Box size={[0.3, 0.46, 0.03]} radius={0.012} position={[0, 0.5, 0.265]} rotation={[0.08, 0, 0]}>
        <Cloth color={palette.primary} />
      </Box>
      <Box size={[0.05, 0.2, 0.02]} radius={0.006} position={[0, 0.56, 0.285]} color={GOLD} metalness={0.3} roughness={0.25} />
      <Box size={[0.14, 0.05, 0.02]} radius={0.006} position={[0, 0.6, 0.285]} color={GOLD} metalness={0.3} roughness={0.25} />
      <group position={[0, 0.36, 0]} scale={[0.26, 1, 0.235]}>
        <Torus radius={1} tube={0.05} rotation={[Math.PI / 2, 0, 0]} color="#4b3621" roughness={0.6} />
      </group>
      {/* Sword sheathed on the back */}
      <group position={[0.06, 0.62, -0.3]} rotation={[0.15, 0, 0.5]}>
        <Box size={[0.07, 0.55, 0.03]} radius={0.01} color="#dbe4f5" metalness={0.3} roughness={0.2} />
        <Box size={[0.2, 0.04, 0.05]} radius={0.01} position={[0, 0.3, 0]} color={GOLD} metalness={0.3} />
        <Capsule radius={0.025} length={0.1} position={[0, 0.38, 0]} color="#5b3a1e" />
      </group>

      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === 1 ? refs.armR : refs.armL} position={[side * 0.31, 0.76, 0]} rotation={[-0.15, 0, side * 0.25]}>
          <Blob radius={0.13} scale={[1, 0.7, 1]} theta={[0, 1.65]} position={[side * 0.01, 0.03, 0]} color={STEEL} metalness={0.3} roughness={0.25} castShadow />
          <Capsule radius={0.08} length={0.12} position={[0, -0.12, 0]} color={STEEL_DARK} metalness={0.3} roughness={0.3} />
          <Blob radius={0.09} position={[0, -0.31, 0.01]} color={STEEL} metalness={0.3} roughness={0.3} castShadow />
          {side === -1 && (
            // Kite shield on the off-hand
            <group position={[-0.06, -0.24, 0.1]} rotation={[0, -0.5, 0]}>
              <Cylinder radiusTop={0.2} height={0.04} rotation={[Math.PI / 2, 0, 0]} scale={[0.85, 1, 1.15]} color={palette.primary} roughness={0.45} castShadow />
              <Torus radius={0.2} tube={0.018} scale={[0.85, 1.15, 1]} color={GOLD} metalness={0.3} roughness={0.25} />
              <Box size={[0.04, 0.22, 0.02]} radius={0.006} position={[0, 0, 0.025]} color={GOLD} metalness={0.3} />
              <Box size={[0.16, 0.04, 0.02]} radius={0.006} position={[0, 0.04, 0.025]} color={GOLD} metalness={0.3} />
            </group>
          )}
          {side === 1 && (
            <group ref={refs.heldBall} position={[0.04, -0.38, 0.15]} scale={0.43}>
              <ProjectileCore visualType="knight_light" team={team} />
            </group>
          )}
        </group>
      ))}

      {/* Bucket helm */}
      <group ref={refs.head} position={[0, 1.1, 0.02]}>
        <Cylinder radiusTop={0.3} radiusBottom={0.33} height={0.42} radialSegments={24} color={STEEL} metalness={0.3} roughness={0.25} castShadow />
        <Blob radius={0.3} position={[0, 0.2, 0]} theta={[0, Math.PI / 2]} color={STEEL} metalness={0.3} roughness={0.25} />
        <Box size={[0.04, 0.5, 0.06]} radius={0.015} position={[0, 0.12, 0.3]} color={GOLD} metalness={0.3} roughness={0.25} />
        {/* Visor slit + glowing eyes */}
        <Box size={[0.42, 0.06, 0.04]} radius={0.015} position={[0, 0.04, 0.315]} color="#111827" />
        <group ref={visorGlowRef}>
          {([-1, 1] as const).map((side) => (
            <Blob key={side} radius={0.022} position={[side * 0.1, 0.04, 0.33]} color="#a5f3fc" emissive="#22d3ee" emissiveIntensity={2} />
          ))}
        </group>
        {[-1, 0, 1].map((i) => (
          <Blob key={i} radius={0.012} position={[i * 0.07, -0.1, 0.33]} color="#1f2937" />
        ))}
        {/* Purple plume */}
        <Chain
          count={5}
          chainRef={plumeRef}
          position={[0, 0.48, -0.02]}
          joint={(i) => ({ position: [0, i === 0 ? 0 : 0.08, i === 0 ? 0 : -0.02], rotation: [-0.35, 0, 0] })}
          render={(i) => <Blob radius={0.085 - i * 0.008} scale={[0.8, 1, 1]} color={i % 2 ? '#a855f7' : PLUME} roughness={0.75} castShadow={i < 2} />}
        />
      </group>
    </WarriorShell>
  );
}
