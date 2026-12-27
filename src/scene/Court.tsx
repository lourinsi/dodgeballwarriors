import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import type { Mesh } from 'three';
import {
  ARENA_HALF_LENGTH,
  ARENA_LENGTH,
  ARENA_WIDTH,
  CENTER_CIRCLE_RADIUS,
  CENTER_LINE_Z,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  SPAWN_PEDESTAL_RADIUS,
  TEAM_COLORS,
  type TeamId,
} from '../engine/constants';
import { COURT_1V1, spawnXForSlot, type CourtGeometry } from '../engine/court';
import { TEAM_SLOTS } from '../engine/teams';

const NUM_TURF_BANDS = 8;
const NUM_TURF_COLS = 5;

interface SpawnPedestalProps {
  team: TeamId;
  x?: number;
  z: number;
}

function SpawnPedestal({ team, x = 0, z }: SpawnPedestalProps) {
  const palette = TEAM_COLORS[team];
  const glowDiscRef = useRef<Mesh>(null);
  const outerRingRef = useRef<Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.6 + (team === 'blue' ? 0 : Math.PI));
    if (glowDiscRef.current) {
      const scale = 0.96 + pulse * 0.06;
      glowDiscRef.current.scale.set(scale, scale, 1);
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = t * 0.25 * (team === 'blue' ? 1 : -1);
    }
  });

  return (
    <group position={[x, 0.014, z]}>
      {/* Dark stone recess ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry
          args={[SPAWN_PEDESTAL_RADIUS - 0.2, SPAWN_PEDESTAL_RADIUS + 0.06, 48]}
        />
        <meshStandardMaterial color="#1f2738" roughness={0.78} />
      </mesh>

      {/* Soft translucent team energy disc */}
      <mesh
        ref={glowDiscRef}
        position={[0, 0.002, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[SPAWN_PEDESTAL_RADIUS - 0.16, 48]} />
        <meshStandardMaterial
          color={palette.primary}
          emissive={palette.glow}
          emissiveIntensity={0.65}
          transparent
          opacity={0.2}
          roughness={0.35}
        />
      </mesh>

      {/* Crisp glowing outer team ring */}
      <mesh
        ref={outerRingRef}
        position={[0, 0.004, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry
          args={[SPAWN_PEDESTAL_RADIUS - 0.1, SPAWN_PEDESTAL_RADIUS, 48]}
        />
        <meshStandardMaterial
          color={palette.light}
          emissive={palette.glow}
          emissiveIntensity={1.1}
          roughness={0.3}
        />
      </mesh>
    </group>
  );
}

interface CornerPillarProps {
  x: number;
  z: number;
  team: TeamId;
}

function CornerPillar({ x, z, team }: CornerPillarProps) {
  const palette = TEAM_COLORS[team];
  const flameRef = useRef<Mesh>(null);
  const bodyHeight = 1.18;
  const bannerSideX = x < 0 ? -0.44 : 0.44;

  useFrame(({ clock }) => {
    if (!flameRef.current) return;
    const t = clock.getElapsedTime();
    const flicker = 1 + Math.sin(t * 7.5 + x + z) * 0.09;
    flameRef.current.scale.set(1, flicker, 1);
  });

  return (
    <group position={[x, 0, z]}>
      {/* Broad stone plinth */}
      <RoundedBox
        args={[1.16, 0.32, 1.16]}
        radius={0.07}
        smoothness={3}
        position={[0, 0.16, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#677089" roughness={0.78} />
      </RoundedBox>

      {/* Main carved pillar shaft */}
      <RoundedBox
        args={[0.9, bodyHeight, 0.9]}
        radius={0.08}
        smoothness={3}
        position={[0, 0.28 + bodyHeight / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#9aa3ba" roughness={0.68} />
      </RoundedBox>

      {/* Team colored collar band */}
      <RoundedBox
        args={[0.96, 0.2, 0.96]}
        radius={0.04}
        smoothness={2}
        position={[0, 0.22 + bodyHeight * 0.72, 0]}
        castShadow
      >
        <meshStandardMaterial color={palette.primary} roughness={0.45} />
      </RoundedBox>

      {/* Beveled capstone */}
      <RoundedBox
        args={[1.06, 0.2, 1.06]}
        radius={0.06}
        smoothness={3}
        position={[0, 0.3 + bodyHeight, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#c9d1e3" roughness={0.6} />
      </RoundedBox>

      {/* Dark bronze brazier bowl */}
      <mesh position={[0, 0.45 + bodyHeight, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.2, 0.18, 12]} />
        <meshStandardMaterial
          color="#353947"
          roughness={0.45}
          metalness={0.5}
        />
      </mesh>

      {/* Stylized warm glowing ember & flame */}
      <mesh position={[0, 0.55 + bodyHeight, 0]}>
        <sphereGeometry args={[0.2, 14, 14]} />
        <meshStandardMaterial
          color="#ff8c24"
          emissive="#ff6b00"
          emissiveIntensity={1.6}
          roughness={0.2}
        />
      </mesh>
      <mesh ref={flameRef} position={[0, 0.7 + bodyHeight, 0]}>
        <coneGeometry args={[0.15, 0.32, 10]} />
        <meshStandardMaterial
          color="#ffd86b"
          emissive="#ffae2b"
          emissiveIntensity={1.8}
          roughness={0.2}
        />
      </mesh>

      {/* Hanging outer team banner */}
      <group position={[bannerSideX, 0.18 + bodyHeight * 0.62, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.56, 10]} />
          <meshStandardMaterial
            color="#eab308"
            roughness={0.35}
            metalness={0.55}
          />
        </mesh>
        <RoundedBox
          args={[0.06, 0.58, 0.44]}
          radius={0.02}
          smoothness={2}
          position={[x < 0 ? -0.03 : 0.03, -0.31, 0]}
          castShadow
        >
          <meshStandardMaterial color={palette.primary} roughness={0.55} />
        </RoundedBox>
        <mesh position={[x < 0 ? -0.065 : 0.065, -0.31, 0]}>
          <boxGeometry args={[0.015, 0.42, 0.14]} />
          <meshStandardMaterial
            color="#facc15"
            roughness={0.35}
            metalness={0.4}
          />
        </mesh>
      </group>
    </group>
  );
}

function EndWallParapet({ z, team, width }: { z: number; team: TeamId; width: number }) {
  const palette = TEAM_COLORS[team];
  const crestOffset = z < 0 ? -0.06 : 0.06;

  return (
    <group position={[0, 0, z]}>
      {/* Symmetric low stadium parapet so mirrored camera works cleanly from both ends */}
      <RoundedBox
        args={[width - 0.2, 0.48, 0.76]}
        radius={0.07}
        smoothness={3}
        position={[0, 0.24, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#8d96ad" roughness={0.7} />
      </RoundedBox>
      <RoundedBox
        args={[width - 0.16, 0.14, 0.84]}
        radius={0.05}
        smoothness={3}
        position={[0, 0.52, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#c6cee2" roughness={0.58} />
      </RoundedBox>

      {/* Team crest centerpiece */}
      <RoundedBox
        args={[2.5, 0.62, 0.96]}
        radius={0.07}
        smoothness={3}
        position={[0, 0.31, crestOffset]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={palette.primary} roughness={0.48} />
      </RoundedBox>
      <RoundedBox
        args={[1.0, 0.16, 1.0]}
        radius={0.04}
        smoothness={2}
        position={[0, 0.65, crestOffset]}
        castShadow
      >
        <meshStandardMaterial
          color="#f59e0b"
          roughness={0.35}
          metalness={0.45}
        />
      </RoundedBox>
    </group>
  );
}

function ExteriorShrub({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  return (
    <group position={[x, -0.3, z]} scale={scale}>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.14, 0.18, 0.44, 8]} />
        <meshStandardMaterial color="#5c3d28" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.58, 1.05, 9]} />
        <meshStandardMaterial color="#256348" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.42, 0.82, 9]} />
        <meshStandardMaterial color="#2f7858" roughness={0.82} />
      </mesh>
    </group>
  );
}

/**
 * The tabletop stadium around the playable court. `court` sets its width: the classic 1v1 court,
 * or the 20% wider 2v2 court (its lane, side walls and spawn rings, two a side, follow it).
 */
export function Court({ court = COURT_1V1 }: { court?: CourtGeometry }) {
  const courtWidth = court.width;
  const halfWidth = court.halfWidth;
  const courtLength = court.length ?? ARENA_LENGTH;
  const halfLength = court.halfLength ?? ARENA_HALF_LENGTH;
  const laneMinX = court.playerMinX;
  const laneMaxX = court.playerMaxX;
  const p1BaselineZ = court.p1BaselineZ ?? P1_BASELINE_Z;
  const p2BaselineZ = court.p2BaselineZ ?? P2_BASELINE_Z;
  const centerLineZ = court.centerLineZ ?? CENTER_LINE_Z;
  const tileWidth = courtWidth / NUM_TURF_COLS;
  const bandDepth = courtLength / NUM_TURF_BANDS;
  /** Scenery outside the walls moves out with a wider court */
  const sceneryX = Math.max(1, courtWidth / ARENA_WIDTH);
  const baselineSpan = laneMaxX - laneMinX;
  const sideWallX = halfWidth + 0.44;
  const endWallZ = halfLength + 0.42;
  /** Spawn ring x positions per team: the center line in a 1v1, two evenly spaced rings in a 2v2 */
  const spawnXs = (team: 0 | 1): number[] =>
    court.format === '1v1' ? [0] : TEAM_SLOTS[team].map((slot) => spawnXForSlot(slot, court));

  return (
    <group name="dodgeball-tabletop-arena">
      {/* 1. EXTERIOR SURROUND & RAISED TABLETOP STADIUM PLINTH */}
      <mesh
        position={[0, -0.38, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[260, 260]} />
        <meshStandardMaterial color="#18382f" roughness={0.95} />
      </mesh>

      <RoundedBox
        args={[22, 0.12, 30]}
        radius={0.05}
        smoothness={2}
        position={[0, -0.34, 0]}
        receiveShadow
      >
        <meshStandardMaterial color="#214d3f" roughness={0.9} />
      </RoundedBox>

      <RoundedBox
        args={[courtWidth + 3.4, 0.24, courtLength + 3.4]}
        radius={0.08}
        smoothness={3}
        position={[0, -0.24, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#485168" roughness={0.82} />
      </RoundedBox>

      <RoundedBox
        args={[courtWidth + 2.1, 0.2, courtLength + 2.1]}
        radius={0.07}
        smoothness={3}
        position={[0, -0.13, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#6d7691" roughness={0.76} />
      </RoundedBox>

      <ExteriorShrub x={-7.8 * sceneryX} z={-10.4} scale={1.0} />
      <ExteriorShrub x={7.8 * sceneryX} z={-10.4} scale={1.0} />
      <ExteriorShrub x={-8.1 * sceneryX} z={-3.6} scale={0.88} />
      <ExteriorShrub x={8.1 * sceneryX} z={3.8} scale={0.88} />
      <ExteriorShrub x={-7.8 * sceneryX} z={10.4} scale={1.0} />
      <ExteriorShrub x={7.8 * sceneryX} z={10.4} scale={1.0} />

      {/* 2. PLAYABLE COURT FLOOR */}
      <group name="playable-floor">
        {Array.from({ length: NUM_TURF_BANDS }).map((_, rowIdx) => {
          const zCenter = -halfLength + (rowIdx + 0.5) * bandDepth;
          const isEvenBand = rowIdx % 2 === 0;

          return Array.from({ length: NUM_TURF_COLS }).map((__, colIdx) => {
            const xCenter = -halfWidth + (colIdx + 0.5) * tileWidth;
            const isEvenChecker = (rowIdx + colIdx) % 2 === 0;

            const tileColor = isEvenBand
              ? isEvenChecker
                ? '#5cb04b'
                : '#54a544'
              : isEvenChecker
                ? '#4c993e'
                : '#468f38';

            return (
              <mesh
                key={`tile-${rowIdx}-${colIdx}`}
                position={[xCenter, 0, zCenter]}
                rotation={[-Math.PI / 2, 0, 0]}
                receiveShadow
              >
                <planeGeometry args={[tileWidth, bandDepth]} />
                <meshStandardMaterial color={tileColor} roughness={0.84} />
              </mesh>
            );
          });
        })}

        {/* Red Team (-Z) End-Zone & Baseline */}
        <mesh
          position={[0, 0.005, (-halfLength + p2BaselineZ) / 2]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry
            args={[
              courtWidth - 0.24,
              Math.abs(-halfLength - p2BaselineZ) - 0.16,
            ]}
          />
          <meshStandardMaterial
            color={TEAM_COLORS.red.zoneTint}
            transparent
            opacity={0.34}
            roughness={0.8}
          />
        </mesh>
        <mesh position={[0, 0.011, p2BaselineZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[baselineSpan, 0.08]} />
          <meshStandardMaterial
            color={TEAM_COLORS.red.light}
            transparent
            opacity={0.78}
            roughness={0.4}
          />
        </mesh>
        {([laneMinX, laneMaxX] as const).map((bx) => (
          <mesh
            key={`p2-bound-${bx}`}
            position={[bx, 0.012, p2BaselineZ]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[0.09, 0.34]} />
            <meshStandardMaterial color={TEAM_COLORS.red.light} roughness={0.4} />
          </mesh>
        ))}

        {/* Blue Team (+Z) End-Zone & Baseline */}
        <mesh
          position={[0, 0.005, (halfLength + p1BaselineZ) / 2]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry
            args={[
              courtWidth - 0.24,
              Math.abs(halfLength - p1BaselineZ) - 0.16,
            ]}
          />
          <meshStandardMaterial
            color={TEAM_COLORS.blue.zoneTint}
            transparent
            opacity={0.34}
            roughness={0.8}
          />
        </mesh>
        <mesh position={[0, 0.011, p1BaselineZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[baselineSpan, 0.08]} />
          <meshStandardMaterial
            color={TEAM_COLORS.blue.light}
            transparent
            opacity={0.82}
            roughness={0.4}
          />
        </mesh>
        {([laneMinX, laneMaxX] as const).map((bx) => (
          <mesh
            key={`p1-bound-${bx}`}
            position={[bx, 0.012, p1BaselineZ]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[0.09, 0.34]} />
            <meshStandardMaterial color={TEAM_COLORS.blue.light} roughness={0.4} />
          </mesh>
        ))}

        {/* Perimeter Foul Lines */}
        <mesh
          position={[0, 0.012, -halfLength + 0.07]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[courtWidth - 0.06, 0.1]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
        </mesh>
        <mesh
          position={[0, 0.012, halfLength - 0.07]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[courtWidth - 0.06, 0.1]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
        </mesh>
        <mesh
          position={[-halfWidth + 0.07, 0.012, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[0.1, courtLength - 0.06]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
        </mesh>
        <mesh
          position={[halfWidth - 0.07, 0.012, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[0.1, courtLength - 0.06]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
        </mesh>

        {/* Center Line & Dodgeball Circle */}
        <mesh
          position={[0, 0.013, centerLineZ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[courtWidth - 0.16, 0.15]} />
          <meshStandardMaterial color="#ffffff" roughness={0.45} />
        </mesh>
        <mesh
          position={[0, 0.015, centerLineZ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry
            args={[CENTER_CIRCLE_RADIUS - 0.14, CENTER_CIRCLE_RADIUS, 64]}
          />
          <meshStandardMaterial color="#ffffff" roughness={0.45} />
        </mesh>
        <mesh
          position={[0, 0.014, centerLineZ]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <circleGeometry args={[0.66, 40]} />
          <meshStandardMaterial color="#3c6e38" roughness={0.8} />
        </mesh>
        <mesh
          position={[0, 0.016, centerLineZ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.56, 0.66, 40]} />
          <meshStandardMaterial color="#f3d078" roughness={0.45} />
        </mesh>
      </group>

      {/* 3. CHUNKY BORDER WALLS & CORNER PILLARS */}
      <group name="border-walls">
        {([-sideWallX, sideWallX] as const).map((wx) => (
          <group key={`side-wall-${wx}`}>
            {/* Red Half Side Wall (z < 0) */}
            <RoundedBox
              args={[0.76, 0.66, halfLength - 0.8]}
              radius={0.08}
              smoothness={3}
              position={[wx, 0.33, -halfLength / 2 - 0.1]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial color="#8d96ad" roughness={0.7} />
            </RoundedBox>
            <RoundedBox
              args={[0.84, 0.15, halfLength - 0.76]}
              radius={0.05}
              smoothness={3}
              position={[wx, 0.68, -halfLength / 2 - 0.1]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial color="#c4cce0" roughness={0.6} />
            </RoundedBox>
            <mesh
              position={[
                wx > 0 ? wx - 0.39 : wx + 0.39,
                0.44,
                -halfLength / 2 - 0.1,
              ]}
            >
              <boxGeometry args={[0.04, 0.14, halfLength - 1.1]} />
              <meshStandardMaterial
                color={TEAM_COLORS.red.primary}
                roughness={0.45}
              />
            </mesh>

            {/* Blue Half Side Wall (z > 0) */}
            <RoundedBox
              args={[0.76, 0.66, halfLength - 0.8]}
              radius={0.08}
              smoothness={3}
              position={[wx, 0.33, halfLength / 2 + 0.1]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial color="#8d96ad" roughness={0.7} />
            </RoundedBox>
            <RoundedBox
              args={[0.84, 0.15, halfLength - 0.76]}
              radius={0.05}
              smoothness={3}
              position={[wx, 0.68, halfLength / 2 + 0.1]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial color="#c4cce0" roughness={0.6} />
            </RoundedBox>
            <mesh
              position={[
                wx > 0 ? wx - 0.39 : wx + 0.39,
                0.44,
                halfLength / 2 + 0.1,
              ]}
            >
              <boxGeometry args={[0.04, 0.14, halfLength - 1.1]} />
              <meshStandardMaterial
                color={TEAM_COLORS.blue.primary}
                roughness={0.45}
              />
            </mesh>

            {/* Midfield Divider Post */}
            <RoundedBox
              args={[0.98, 0.94, 0.94]}
              radius={0.08}
              smoothness={3}
              position={[wx, 0.47, centerLineZ]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial color="#adb6cc" roughness={0.62} />
            </RoundedBox>
            <RoundedBox
              args={[0.72, 0.14, 0.72]}
              radius={0.04}
              smoothness={2}
              position={[wx, 0.98, centerLineZ]}
              castShadow
            >
              <meshStandardMaterial
                color="#eab308"
                roughness={0.35}
                metalness={0.45}
              />
            </RoundedBox>
          </group>
        ))}

        {/* Symmetric End-Wall Parapets */}
        <EndWallParapet z={-endWallZ} team="red" width={courtWidth} />
        <EndWallParapet z={endWallZ} team="blue" width={courtWidth} />

        {/* Symmetric Corner Towers */}
        <CornerPillar x={-sideWallX - 0.06} z={-endWallZ - 0.04} team="red" />
        <CornerPillar x={sideWallX + 0.06} z={-endWallZ - 0.04} team="red" />
        <CornerPillar x={-sideWallX - 0.06} z={endWallZ + 0.04} team="blue" />
        <CornerPillar x={sideWallX + 0.06} z={endWallZ + 0.04} team="blue" />
      </group>

      {/* 4. BASELINE SPAWN RINGS (one per warrior: two a side in a 2v2) */}
      {spawnXs(0).map((x) => (
        <SpawnPedestal key={`blue-spawn-${x}`} team="blue" x={x} z={p1BaselineZ} />
      ))}
      {spawnXs(1).map((x) => (
        <SpawnPedestal key={`red-spawn-${x}`} team="red" x={x} z={p2BaselineZ} />
      ))}
    </group>
  );
}
