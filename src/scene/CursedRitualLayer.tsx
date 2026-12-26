import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, type Group, type Mesh, type MeshBasicMaterial, type PointLight } from 'three';
import { PLAYER_MAX_X, PLAYER_MIN_X } from '../engine/constants';
import { WITCH_RITUAL_CIRCLE_WIDTH_FRAC, witchRitualContains } from '../engine/warriors/constants/witch_skills';
import type { GameSimulation } from '../engine/simulation';
import { teammateOf } from '../engine/teams';
import type { FighterId, FighterState } from '../engine/types';

const RADIUS = ((PLAYER_MAX_X - PLAYER_MIN_X) * WITCH_RITUAL_CIRCLE_WIDTH_FRAC) / 2;
const FLOOR_ROTATION: [number, number, number] = [-Math.PI / 2, 0, 0];
const RITUAL_PINK = '#f472d0';
const RITUAL_RED = '#ff304f';
const RING_RADII = [RADIUS * 0.96, RADIUS * 0.79, RADIUS * 0.62, RADIUS * 0.43] as const;
const CANDLE_SIDES = [-1, 1] as const;
const STAR_POINTS = Array.from({ length: 5 }, (_, i) => {
  const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
  return { x: Math.cos(angle) * RADIUS * 0.62, z: Math.sin(angle) * RADIUS * 0.62 };
});
const STAR_SEGMENTS = Array.from({ length: 5 }, (_, i) => {
  const a = STAR_POINTS[i];
  const b = STAR_POINTS[(i + 2) % STAR_POINTS.length];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  return {
    x: (a.x + b.x) / 2,
    z: (a.z + b.z) / 2,
    length: Math.hypot(dx, dz),
    rotation: -Math.atan2(dz, dx),
  };
});
const SIGIL_POSITIONS = Array.from({ length: 5 }, (_, i) => {
  const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
  return { x: Math.cos(angle) * RADIUS * 0.87, z: Math.sin(angle) * RADIUS * 0.87, angle };
});
const STROKE_COUNT = RING_RADII.length + STAR_SEGMENTS.length + SIGIL_POSITIONS.length;

/**
 * The circle burns red while someone it buffs (and drains) stands inside: the Witch herself, or (2v2)
 * her living teammate, who gets the same cooldown speed and pays the same HP
 */
function ritualOccupied(fighters: readonly FighterState[], witch: Readonly<FighterState>): boolean {
  if (witchRitualContains(witch.x, witch.z, witch.witchRitualX, witch.witchRitualZ)) return true;
  if (fighters.length <= 2) return false;
  const ally = teammateOf(fighters, witch);
  return ally !== null && ally.hp > 0 && witchRitualContains(ally.x, ally.z, witch.witchRitualX, witch.witchRitualZ);
}

function RitualCandle({
  simulation,
  slot,
  side,
}: {
  simulation: GameSimulation;
  /** The Witch's fighter slot */
  slot: FighterId;
  side: -1 | 1;
}) {
  const rootRef = useRef<Group>(null);
  const flameRef = useRef<Mesh>(null);
  const flameMaterialRef = useRef<MeshBasicMaterial>(null);
  const lightRef = useRef<PointLight>(null);

  useFrame(({ clock }) => {
    const fighters = simulation.getState().fighters;
    const witch = fighters[slot];
    if (!witch) return;
    const visible = witch.witchRitualActive && witch.witchRitualTime > 0;
    const inside = visible && ritualOccupied(fighters, witch);
    const pulse = (Math.sin(clock.elapsedTime * 8 + side) + 1) / 2;

    if (rootRef.current) {
      rootRef.current.visible = visible;
      rootRef.current.position.set(
        witch.witchRitualX + side * RADIUS * 0.74,
        0,
        witch.witchRitualZ - RADIUS * 0.08,
      );
    }
    if (flameRef.current) {
      flameRef.current.visible = inside;
      flameRef.current.scale.set(0.9 + pulse * 0.2, 0.85 + pulse * 0.3, 0.9 + pulse * 0.2);
    }
    if (flameMaterialRef.current) flameMaterialRef.current.opacity = inside ? 0.86 + pulse * 0.14 : 0;
    if (lightRef.current) {
      lightRef.current.visible = inside;
      lightRef.current.intensity = inside ? 1.2 + pulse * 0.7 : 0;
    }
  });

  return (
    <group ref={rootRef} visible={false}>
      <mesh position={[0, 0.045, 0]}>
        <cylinderGeometry args={[0.25, 0.29, 0.09, 16]} />
        <meshStandardMaterial color="#33253e" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.39, 0]}>
        <cylinderGeometry args={[0.15, 0.2, 0.62, 16]} />
        <meshStandardMaterial color="#f0e2c6" roughness={0.82} />
      </mesh>
      <mesh position={[0.12, 0.54, 0]}>
        <sphereGeometry args={[0.075, 10, 8]} />
        <meshStandardMaterial color="#f0e2c6" roughness={0.82} />
      </mesh>
      <mesh position={[-0.1, 0.31, 0.08]}>
        <sphereGeometry args={[0.06, 10, 8]} />
        <meshStandardMaterial color="#f0e2c6" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.735, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.11, 6]} />
        <meshBasicMaterial color="#241b25" />
      </mesh>
      <mesh ref={flameRef} position={[0, 0.84, 0]} visible={false}>
        <octahedronGeometry args={[0.12, 0]} />
        <meshBasicMaterial
          ref={flameMaterialRef}
          color="#ff4d9d"
          transparent
          opacity={0}
          toneMapped={false}
        />
      </mesh>
      <pointLight ref={lightRef} position={[0, 0.88, 0]} color={RITUAL_RED} intensity={0} distance={2.5} decay={2} />
    </group>
  );
}

function CursedRitualCircle({ simulation, slot }: { simulation: GameSimulation; slot: FighterId }) {
  const floorRef = useRef<Mesh>(null);
  const floorMaterialRef = useRef<MeshBasicMaterial>(null);
  const ringRef = useRef<Mesh>(null);
  const ringMaterialRef = useRef<MeshBasicMaterial>(null);
  const strokeGroupRef = useRef<Group>(null);
  const strokeMaterialsRef = useRef<(MeshBasicMaterial | null)[]>(new Array(STROKE_COUNT).fill(null));

  useFrame(({ clock }) => {
    const fighters = simulation.getState().fighters;
    const witch = fighters[slot];
    if (!witch) return;
    const visible = witch.witchRitualActive && witch.witchRitualTime > 0;
    if (!visible) {
      if (floorRef.current) floorRef.current.visible = false;
      if (ringRef.current) ringRef.current.visible = false;
      if (strokeGroupRef.current) strokeGroupRef.current.visible = false;
      return;
    }
    const inside = ritualOccupied(fighters, witch);
    const pulse = (Math.sin(clock.elapsedTime * 5.5) + 1) / 2;
    const color = inside ? RITUAL_RED : RITUAL_PINK;

    if (floorRef.current) {
      floorRef.current.visible = true;
      floorRef.current.position.set(witch.witchRitualX, 0.025, witch.witchRitualZ);
    }
    if (ringRef.current) {
      ringRef.current.visible = true;
      ringRef.current.position.set(witch.witchRitualX, 0.04, witch.witchRitualZ);
    }
    if (strokeGroupRef.current) {
      strokeGroupRef.current.visible = true;
      strokeGroupRef.current.position.set(witch.witchRitualX, 0, witch.witchRitualZ);
    }
    if (floorMaterialRef.current) {
      floorMaterialRef.current.color.set(color);
      floorMaterialRef.current.opacity = inside ? 0.12 + pulse * 0.08 : 0.045 + pulse * 0.025;
    }
    if (ringMaterialRef.current) {
      ringMaterialRef.current.color.set(color);
      ringMaterialRef.current.opacity = inside ? 0.78 + pulse * 0.22 : 0.58 + pulse * 0.12;
    }
    for (const material of strokeMaterialsRef.current) {
      if (material) {
        material.color.set(color);
        material.opacity = inside ? 0.84 + pulse * 0.16 : 0.58 + pulse * 0.12;
      }
    }
  });

  const strokeRef = (index: number) => (material: MeshBasicMaterial | null) => {
    strokeMaterialsRef.current[index] = material;
  };

  return (
    <group>
      <mesh ref={floorRef} rotation={FLOOR_ROTATION} visible={false}>
        <circleGeometry args={[RADIUS * 0.99, 64]} />
        <meshBasicMaterial
          ref={floorMaterialRef}
          color={RITUAL_PINK}
          transparent
          opacity={0}
          depthWrite={false}
          side={DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={ringRef} rotation={FLOOR_ROTATION} visible={false}>
        <ringGeometry args={[RADIUS * 0.94, RADIUS, 96]} />
        <meshBasicMaterial
          ref={ringMaterialRef}
          color={RITUAL_PINK}
          transparent
          opacity={0}
          depthWrite={false}
          side={DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <group ref={strokeGroupRef} visible={false}>
        {RING_RADII.map((radius, i) => (
          <mesh key={`ring-${i}`} position={[0, 0.047 + i * 0.001, 0]} rotation={FLOOR_ROTATION}>
            <torusGeometry args={[radius, i === 0 ? 0.025 : 0.014, 6, 96]} />
            <meshBasicMaterial
              ref={strokeRef(i)}
              color={RITUAL_PINK}
              transparent
              opacity={0}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
        {STAR_SEGMENTS.map((segment, i) => (
          <mesh
            key={`star-${i}`}
            position={[segment.x, 0.052, segment.z]}
            rotation={[0, segment.rotation, 0]}
          >
            <boxGeometry args={[segment.length, 0.018, 0.025]} />
            <meshBasicMaterial
              ref={strokeRef(RING_RADII.length + i)}
              color={RITUAL_PINK}
              transparent
              opacity={0}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
        {SIGIL_POSITIONS.map((sigil, i) => (
          <mesh
            key={`sigil-${i}`}
            position={[sigil.x, 0.054, sigil.z]}
            rotation={[0, sigil.angle, 0]}
          >
            <boxGeometry args={[0.14, 0.016, 0.14]} />
            <meshBasicMaterial
              ref={strokeRef(RING_RADII.length + STAR_SEGMENTS.length + i)}
              color={RITUAL_PINK}
              transparent
              opacity={0}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
      {CANDLE_SIDES.map((side) => (
        <RitualCandle key={side} simulation={simulation} slot={slot} side={side} />
      ))}
    </group>
  );
}

export function CursedRitualLayer({
  simulation,
  owners,
}: {
  simulation: GameSimulation;
  /** The Witches' fighter slots */
  owners: readonly FighterId[];
}) {
  return (
    <group name="cursed-ritual-circles">
      {owners.map((slot) => (
        <CursedRitualCircle key={slot} simulation={simulation} slot={slot} />
      ))}
    </group>
  );
}
