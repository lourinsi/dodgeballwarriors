import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh, MeshStandardMaterial } from 'three';
import { getTeamPalette } from '../engine/constants';
import { TEAM_SLOTS } from '../engine/teams';
import type { Team } from '../engine/types';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';
import { STAGE_SCALE, stagePedestal, turntable, wrapAngle } from './turntable';

const TEAMS: readonly Team[] = [0, 1];
const SLOTS = [0, 1, 2, 3] as const;

/**
 * Warrior Select stage: drives the select blend (warriors glide onto their pedestals and
 * back to the baselines when the match starts), every warrior's turntable spin (idle sway,
 * drag flick inertia, ease back to front on exit) and renders a glowing team pedestal
 * under each team (Blue always on the left). All animation lives in useFrame.
 */
export function SelectStage({ session }: { session: GameSession }) {
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const selecting = session.getFlow().phase === 'select';
    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    turntable.selecting = selecting;

    // Warriors glide onto the pedestals (fast) and back to their baselines when it ends
    const target = selecting ? 1 : 0;
    turntable.blend += (target - turntable.blend) * Math.min(1, delta * (selecting ? 5 : 3.2));
    if (Math.abs(target - turntable.blend) < 0.001) turntable.blend = target;

    for (const slot of SLOTS) {
      if (selecting) {
        if (!turntable.dragging[slot]) {
          // Gentle idle sway instead of a full spin, so every warrior stays readable
          turntable.yaw[slot] += turntable.velocity[slot] * delta;
          turntable.velocity[slot] *= Math.exp(-delta * 3.2);
          if (Math.abs(turntable.velocity[slot]) < 0.05 && !lessAnim) {
            const home = Math.sin(performance.now() / 1000 * 0.7 + slot * 1.7) * 0.22;
            const drift = wrapAngle(turntable.yaw[slot] - home);
            turntable.yaw[slot] -= drift * Math.min(1, delta * 1.4);
          }
        }
      } else {
        turntable.dragging[slot] = false;
        turntable.hovered[slot] = false;
        turntable.velocity[slot] = 0;
        turntable.yaw[slot] = wrapAngle(turntable.yaw[slot]);
        turntable.yaw[slot] += (0 - turntable.yaw[slot]) * Math.min(1, delta * 6);
        if (Math.abs(turntable.yaw[slot]) < 0.001) turntable.yaw[slot] = 0;
      }
    }
  });

  return (
    <>
      {TEAMS.map((team) => (
        <Pedestal key={team} team={team} session={session} />
      ))}
    </>
  );
}

function Pedestal({ team, session }: { team: Team; session: GameSession }) {
  const palette = getTeamPalette(team);
  const groupRef = useRef<Group>(null);
  const ringRef = useRef<Mesh>(null);
  const outerRingRef = useRef<Mesh>(null);
  const outerMatRef = useRef<MeshStandardMaterial>(null);
  const beamMatRef = useRef<MeshStandardMaterial>(null);
  const highlightRef = useRef(0);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const group = groupRef.current;
    if (!group) return;
    const reveal = turntable.blend;
    group.visible = reveal > 0.01;
    if (!group.visible) return;

    const hovered = TEAM_SLOTS[team].some((slot) => turntable.hovered[slot]);
    const active = turntable.activeTeam === team;
    const targetHighlight = hovered ? 1 : active ? 0.45 : 0;
    highlightRef.current += (targetHighlight - highlightRef.current) * Math.min(1, delta * 10);
    const hi = highlightRef.current;

    // A 2v2 team stands both warriors on one wider pedestal; the height stays (figurines stand on its top)
    const pose = stagePedestal(team, session.simulation.getState().fighters.length);
    group.position.set(pose.x, 0, pose.z);
    const scale = (0.6 + reveal * 0.4) * STAGE_SCALE * (1 + hi * 0.08);
    group.scale.set(scale * pose.wide, scale, scale * pose.wide);

    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    if (ringRef.current) ringRef.current.rotation.z += delta * (team === 0 ? 0.6 : -0.6) * (1 + hi * 1.2);
    if (outerRingRef.current) {
      const pulse = lessAnim ? 1 : 1 + Math.sin(performance.now() / 1000 * 2.4 + team) * (0.04 + hi * 0.03);
      outerRingRef.current.scale.set(pulse, pulse, 1);
    }
    if (outerMatRef.current) {
      outerMatRef.current.emissiveIntensity = 2.2 + hi * 1.8;
    }
    if (beamMatRef.current) {
      beamMatRef.current.opacity = (0.14 + hi * 0.22) * reveal;
      beamMatRef.current.emissiveIntensity = 0.8 + hi * 1.1;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {/* Two-tier pedestal disc */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <cylinderGeometry args={[0.92, 1.02, 0.06, 48]} />
        <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.075, 0]} receiveShadow>
        <cylinderGeometry args={[0.78, 0.84, 0.03, 48]} />
        <meshStandardMaterial color="#273449" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.092, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.66, 0.74, 6, 1]} />
        <meshStandardMaterial color={palette.light} emissive={palette.glow} emissiveIntensity={1.4} />
      </mesh>
      <mesh ref={outerRingRef} position={[0, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.93, 1.0, 64]} />
        <meshStandardMaterial ref={outerMatRef} color={palette.light} emissive={palette.glow} emissiveIntensity={2.2} />
      </mesh>
      {/* Soft team-colored light beam */}
      <mesh position={[0, 1.4, 0]}>
        <cylinderGeometry args={[0.8, 1.0, 2.8, 32, 1, true]} />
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
