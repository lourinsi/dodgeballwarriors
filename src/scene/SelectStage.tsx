import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh, MeshStandardMaterial } from 'three';
import { getTeamPalette } from '../engine/constants';
import type { Team } from '../engine/types';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { turntable, wrapAngle } from './turntable';

/**
 * Warrior Select hero stage: drives the turntable spin (auto-rotate, drag
 * flick inertia, ease back to front on exit) and renders a glowing team
 * pedestal under the local warrior. All animation lives in useFrame.
 */
export function SelectStage({ session, localTeam }: { session: GameSession; localTeam: Team }) {
  const palette = getTeamPalette(localTeam);
  const groupRef = useRef<Group>(null);
  const ringRef = useRef<Mesh>(null);
  const outerRingRef = useRef<Mesh>(null);
  const beamMatRef = useRef<MeshStandardMaterial>(null);
  const revealRef = useRef(0);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const { phase } = session.getFlow();
    const selecting = phase === 'select';
    const lessAnim = gameSettings.getSnapshot().lessAnimation;

    // ---- Turntable spin ----
    turntable.team = localTeam;
    if (selecting) {
      if (!turntable.dragging) {
        turntable.yaw += turntable.velocity * delta + (lessAnim ? 0 : delta * 0.45);
        turntable.velocity *= Math.exp(-delta * 3.2);
      }
    } else {
      turntable.dragging = false;
      turntable.velocity = 0;
      turntable.yaw = wrapAngle(turntable.yaw);
      turntable.yaw += (0 - turntable.yaw) * Math.min(1, delta * 6);
      if (Math.abs(turntable.yaw) < 0.001) turntable.yaw = 0;
    }

    // ---- Pedestal reveal / pulse ----
    revealRef.current += ((selecting ? 1 : 0) - revealRef.current) * Math.min(1, delta * 5);
    const reveal = revealRef.current;
    const group = groupRef.current;
    if (!group) return;
    group.visible = reveal > 0.01;
    if (!group.visible) return;

    const f = session.simulation.getState().fighters[localTeam];
    group.position.set(f.x, 0, f.z);
    group.scale.setScalar(0.6 + reveal * 0.4);

    const t = performance.now() / 1000;
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.6;
    }
    if (outerRingRef.current) {
      const pulse = lessAnim ? 1 : 1 + Math.sin(t * 2.4) * 0.05;
      outerRingRef.current.scale.set(pulse, pulse, 1);
    }
    if (beamMatRef.current) {
      beamMatRef.current.opacity = 0.16 * reveal;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {/* Pedestal disc */}
      <mesh position={[0, 0.009, 0]} receiveShadow>
        <cylinderGeometry args={[0.95, 1.02, 0.018, 48]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.021, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.8, 0.9, 6, 1]} />
        <meshStandardMaterial color={palette.light} emissive={palette.glow} emissiveIntensity={1.6} />
      </mesh>
      <mesh ref={outerRingRef} position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.98, 1.06, 64]} />
        <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1.5} />
      </mesh>
      {/* Soft light beam */}
      <mesh position={[0, 1.4, 0]}>
        <cylinderGeometry args={[0.85, 1.0, 2.8, 32, 1, true]} />
        <meshStandardMaterial
          ref={beamMatRef}
          color={palette.light}
          emissive={palette.glow}
          emissiveIntensity={0.8}
          transparent
          opacity={0}
          depthWrite={false}
          side={2}
        />
      </mesh>
    </group>
  );
}
