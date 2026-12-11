import { useCallback, useRef } from 'react';
import type { Group } from 'three';
import { getTeamPalette } from '../../engine/constants';
import type { GameSimulation } from '../../engine/simulation';
import type { Team } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, useRigRefs, type RigAnimContext } from './rigKit';
import { Blob, Box, Capsule, Cloth, Cone, Cylinder, KoEye, SquintEye, Torus, Wrap } from './rigParts';

const GOLD = '#ffcf3a';
const RAY = '#f28c28';
const BRONZE = '#c4692b';
const BRONZE_DARK = '#8a431a';
const INK = '#5a2a06';
const RAYS = 14;

/** Radiant sun-disk warrior: spinning ray crown, spiral eye, zigzag grin, bronze sun-mail, team cloak */
export function SunRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const cloth = getTeamPalette(team).primary;
  const raysRef = useRef<Group>(null);
  const spiralRef = useRef<Group>(null);
  const cloakRef = useRef<Group>(null);

  const animate = useCallback((ctx: RigAnimContext) => {
    const spin = ctx.taunting ? 6 : 0.6 + ctx.speedNorm * 1.5;
    if (raysRef.current) raysRef.current.rotation.z += ctx.dt * spin;
    if (spiralRef.current) spiralRef.current.rotation.z -= ctx.dt * 3;
    if (cloakRef.current) {
      cloakRef.current.rotation.x = 0.18 + ctx.speedNorm * 0.35 + (ctx.airborne ? 0.5 : 0) + Math.sin(ctx.t * 6) * 0.05;
    }
  }, []);

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} animate={animate}>
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.13, 0.32, 0]}>
          <Capsule radius={0.09} length={0.1} position={[0, -0.09, 0]} color={BRONZE} metalness={0.55} roughness={0.35} castShadow />
          <Blob radius={1} position={[0, -0.26, 0.05]} scale={[0.1, 0.07, 0.16]} color={BRONZE_DARK} metalness={0.5} castShadow />
        </group>
      ))}

      {/* Bronze sun-mail torso with sun emblem */}
      <Blob radius={1} position={[0, 0.56, 0]} scale={[0.28, 0.32, 0.25]} color={BRONZE} metalness={0.6} roughness={0.32} castShadow />
      <group position={[0, 0.6, 0.245]}>
        <Cylinder radiusTop={0.07} height={0.02} rotation={[Math.PI / 2, 0, 0]} color={GOLD} emissive="#ffb000" emissiveIntensity={0.5} metalness={0.5} />
        {Array.from({ length: 8 }).map((_, i) => (
          <Cone
            key={i}
            radius={0.018}
            height={0.05}
            position={[Math.cos((i / 8) * Math.PI * 2) * 0.1, Math.sin((i / 8) * Math.PI * 2) * 0.1, 0]}
            rotation={[0, 0, (i / 8) * Math.PI * 2 - Math.PI / 2]}
            color={GOLD}
            metalness={0.5}
          />
        ))}
      </group>
      <group position={[0, 0.36, 0]} scale={[0.25, 1, 0.22]}>
        <Torus radius={1} tube={0.045} rotation={[Math.PI / 2, 0, 0]}>
          <Cloth color={cloth} />
        </Torus>
      </group>

      {/* Team cloak */}
      <group ref={cloakRef} position={[0, 0.82, -0.2]}>
        <Box size={[0.42, 0.55, 0.03]} radius={0.012} position={[0, -0.27, -0.02]}>
          <Cloth color={cloth} doubleSide />
        </Box>
      </group>

      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === 1 ? refs.armR : refs.armL} position={[side * 0.29, 0.76, 0]} rotation={[-0.15, 0, side * 0.25]}>
          <Blob radius={0.11} scale={[1, 0.7, 1]} theta={[0, 1.6]} position={[0, 0.03, 0]} color={BRONZE_DARK} metalness={0.6} />
          <Capsule radius={0.075} length={0.12} position={[0, -0.11, 0]} color={GOLD} castShadow />
          <Wrap radius={0.08} length={0.09} color={cloth} position={[0, -0.22, 0]} />
          <Blob radius={0.085} position={[0, -0.32, 0.01]} color={GOLD} castShadow />
          {side === 1 && (
            <group ref={refs.heldBall} position={[0.04, -0.38, 0.15]} scale={0.43}>
              <ProjectileCore visualType="sun_orb" team={team} />
            </group>
          )}
        </group>
      ))}

      {/* Sun-disk head with spinning ray crown */}
      <group ref={refs.head} position={[0, 1.13, 0.02]}>
        <group ref={raysRef}>
          {Array.from({ length: RAYS }).map((_, i) => {
            const a = (i / RAYS) * Math.PI * 2;
            const long = i % 2 === 0;
            return (
              <Cone
                key={i}
                radius={long ? 0.07 : 0.055}
                height={long ? 0.22 : 0.15}
                radialSegments={4}
                position={[Math.cos(a) * (long ? 0.43 : 0.4), Math.sin(a) * (long ? 0.43 : 0.4), -0.04]}
                rotation={[0, 0, a - Math.PI / 2]}
                scale={[1, 1, 0.45]}
                color={long ? RAY : '#ffad33'}
                emissive="#ff8a00"
                emissiveIntensity={0.35}
                castShadow={i < 4}
              />
            );
          })}
        </group>
        <Blob radius={0.35} segments={30} scale={[1, 1, 0.85]} color={GOLD} emissive="#ffb000" emissiveIntensity={0.18} castShadow />

        <group ref={refs.face}>
          {/* Spiral eye */}
          <group position={[-0.13, 0.05, 0.29]}>
            <Blob radius={0.085} scale={[1, 1, 0.4]} color="#fff7d1" />
            <group ref={spiralRef} position={[0, 0, 0.03]}>
              {[0.065, 0.045, 0.025].map((r, i) => (
                <Torus key={i} radius={r} tube={0.008} arc={Math.PI * 1.7} rotation={[0, 0, i * 1.2]} color={INK} radialSegments={5} tubularSegments={18} />
              ))}
            </group>
          </group>
          {/* Small sly eye */}
          <group position={[0.14, 0.07, 0.29]}>
            <Blob radius={0.05} scale={[1, 1, 0.4]} color="#ffffff" />
            <Blob radius={0.022} position={[0.01, 0, 0.02]} color="#1b1420" />
          </group>
          {/* Zigzag grin */}
          {[0, 1, 2, 3].map((i) => (
            <Capsule key={i} radius={0.011} length={0.045} position={[-0.075 + i * 0.05, -0.13, 0.305]} rotation={[0, 0, Math.PI / 2 + (i % 2 ? 0.7 : -0.7)]} color={INK} />
          ))}
        </group>
        <group ref={refs.faceHurt} visible={false}>
          <SquintEye side={1} position={[-0.13, 0.06, 0.32]} />
          <SquintEye side={-1} position={[0.13, 0.06, 0.32]} />
        </group>
        <group ref={refs.faceKo} visible={false}>
          <KoEye position={[-0.13, 0.06, 0.32]} />
          <KoEye position={[0.13, 0.06, 0.32]} />
        </group>
        {([-1, 1] as const).map((side) => (
          <Blob key={side} radius={0.05} position={[side * 0.22, -0.07, 0.25]} scale={[1.2, 0.8, 0.4]} color="#ff9a8a" roughness={0.7} />
        ))}
      </group>
    </WarriorShell>
  );
}
