import { useMemo } from 'react';
import { DoubleSide, Quaternion, Vector3 } from 'three';
import { STANDARD_ATTACK_RADIUS, getTeamPalette } from '../engine/constants';
import type { Team } from '../engine/types';

/** Visual radius of a thrown ball (slightly inside the gameplay hitbox) */
export const BALL_R = STANDARD_ATTACK_RADIUS * 0.86;

const UP = new Vector3(0, 1, 0);

/** Evenly spread unit directions on a sphere (Fibonacci lattice) */
function sphereDirections(count: number, seed = 0): Vector3[] {
  const out: Vector3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * golden + seed;
    out.push(new Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return out;
}

// Dense, irregular crust plates so only thin glowing cracks show between them
const ROCK_DIRS = sphereDirections(20, 0.7).map((d, i) => {
  const spin = new Quaternion().setFromAxisAngle(UP, i * 1.7);
  return {
    pos: d.clone().multiplyScalar(BALL_R * 0.88),
    quat: new Quaternion().setFromUnitVectors(UP, d).multiply(spin),
    size: BALL_R * (0.3 + ((i * 37) % 10) * 0.012),
    color: i % 3 === 0 ? '#3a1f16' : '#2b1712',
  };
});
const RAY_DIRS = sphereDirections(14, 1.3).map((d) => ({
  pos: d.clone().multiplyScalar(BALL_R * 1.02),
  quat: new Quaternion().setFromUnitVectors(UP, d),
}));
const LUMP_DIRS = sphereDirections(9, 2.1).map((d) => d.clone().multiplyScalar(BALL_R * 0.62));

/** Team-specific signature tints (ball identity color stays recognizable) */
function teamTint(team: Team) {
  const p = getTeamPalette(team);
  return { primary: p.primary, light: p.light, dark: p.dark, glow: p.glow };
}

// ============================================================================
// CORES (spin while in flight)
// ============================================================================

function YarnCore({ team }: { team: Team }) {
  const c = teamTint(team);
  const bands: [number, number, number][] = [
    [0.45, 0.2, 0],
    [-0.65, 0.85, 0.35],
    [1.25, -0.35, 0.75],
    [0.1, 1.15, -0.8],
    [1.6, 0.6, -0.3],
    [-1.1, -0.9, 1.2],
  ];
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[BALL_R * 0.93, 22, 18]} />
        <meshStandardMaterial color={c.primary} roughness={0.85} emissive={c.dark} emissiveIntensity={0.3} />
      </mesh>
      {bands.map((rot, i) => (
        <mesh key={i} rotation={rot}>
          <torusGeometry args={[BALL_R * (0.95 - (i % 3) * 0.01), BALL_R * 0.075, 8, 30]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? c.light : c.primary}
            roughness={0.9}
            emissive={c.glow}
            emissiveIntensity={i % 2 === 0 ? 0.35 : 0.15}
          />
        </mesh>
      ))}
      {/* Loose trailing strand */}
      <mesh position={[BALL_R * 0.55, -BALL_R * 0.7, 0]} rotation={[0.3, 0, 0.9]}>
        <torusGeometry args={[BALL_R * 0.45, BALL_R * 0.06, 6, 16, Math.PI * 0.9]} />
        <meshStandardMaterial color={c.light} roughness={0.9} emissive={c.glow} emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

function MagmaCore({ team }: { team: Team }) {
  // Team 0 burns with blue hellfire, team 1 with classic orange magma
  const hot = team === 0 ? '#5cc8ff' : '#ff6a1a';
  const hotEmissive = team === 0 ? '#1e88ff' : '#ff3d00';
  return (
    <group>
      <mesh>
        <sphereGeometry args={[BALL_R * 0.86, 20, 16]} />
        <meshStandardMaterial color={hot} emissive={hotEmissive} emissiveIntensity={2.2} roughness={0.4} />
      </mesh>
      {ROCK_DIRS.map((d, i) => (
        <mesh key={i} position={d.pos} quaternion={d.quat} scale={[1.5, 0.42, 1.3]} castShadow={i < 3}>
          <dodecahedronGeometry args={[d.size, 0]} />
          <meshStandardMaterial color={d.color} roughness={0.95} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function InkCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[BALL_R * 0.9, 24, 18]} />
        <meshPhysicalMaterial color="#1a1430" roughness={0.15} clearcoat={1} clearcoatRoughness={0.08} />
      </mesh>
      {/* Water-vortex swirl bands */}
      {[
        [0.5, 0, 0.2],
        [-0.4, 0.9, -0.3],
      ].map((rot, i) => (
        <mesh key={i} rotation={rot as [number, number, number]}>
          <torusGeometry args={[BALL_R * (1.0 + i * 0.08), BALL_R * 0.07, 8, 32, Math.PI * 1.5]} />
          <meshStandardMaterial
            color={i === 0 ? '#5eead4' : c.light}
            emissive={i === 0 ? '#14b8a6' : c.glow}
            emissiveIntensity={1.1}
            roughness={0.3}
          />
        </mesh>
      ))}
      {/* Sucker dots */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[Math.cos(i * 2.1) * BALL_R * 0.82, BALL_R * 0.3, Math.sin(i * 2.1) * BALL_R * 0.82]} scale={[1, 1, 0.5]}>
          <sphereGeometry args={[BALL_R * 0.14, 10, 8]} />
          <meshStandardMaterial color="#86efac" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function BoulderCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group>
      <mesh castShadow>
        <icosahedronGeometry args={[BALL_R * 0.9, 1]} />
        <meshStandardMaterial color="#7a5a3e" roughness={0.95} flatShading />
      </mesh>
      {LUMP_DIRS.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]}>
          <dodecahedronGeometry args={[BALL_R * 0.34, 0]} />
          <meshStandardMaterial color={i % 2 ? '#6b4c33' : '#8a6a48'} roughness={0.95} flatShading />
        </mesh>
      ))}
      {[0, Math.PI / 2].map((ry, i) => (
        <mesh key={i} rotation={[Math.PI / 2, ry, 0]}>
          <torusGeometry args={[BALL_R * 0.98, BALL_R * 0.08, 8, 32]} />
          <meshStandardMaterial color="#8b93a3" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, BALL_R * 0.98, 0]}>
        <octahedronGeometry args={[BALL_R * 0.16, 0]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.4} />
      </mesh>
    </group>
  );
}

function SunCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group>
      <mesh>
        <sphereGeometry args={[BALL_R * 0.84, 22, 18]} />
        <meshStandardMaterial color="#fff6c4" emissive="#ffd447" emissiveIntensity={1.7} roughness={0.35} />
      </mesh>
      {RAY_DIRS.map((d, i) => (
        <mesh key={i} position={d.pos} quaternion={d.quat}>
          <coneGeometry args={[BALL_R * 0.13, BALL_R * 0.42, 6]} />
          <meshStandardMaterial
            color={i % 2 ? '#ffb02e' : '#ff8a1f'}
            emissive={i % 2 ? '#ff9d00' : '#ff6a00'}
            emissiveIntensity={1.2}
          />
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BALL_R * 0.9, BALL_R * 0.06, 8, 32]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}

function SparkCore({ team }: { team: Team }) {
  const c = teamTint(team);
  const bolt = (key: number, rot: [number, number, number]) => (
    <group key={key} rotation={rot}>
      <group position={[0, 0, BALL_R * 1.02]}>
        {[
          [0, BALL_R * 0.22, 0.5],
          [0, 0, -0.6],
          [0, -BALL_R * 0.22, 0.5],
        ].map(([x, y, r], i) => (
          <mesh key={i} position={[x + (i === 1 ? BALL_R * 0.02 : 0), y, 0]} rotation={[0, 0, r]}>
            <boxGeometry args={[BALL_R * 0.08, BALL_R * 0.3, BALL_R * 0.08]} />
            <meshStandardMaterial color="#4dff88" emissive="#22ff66" emissiveIntensity={1.8} />
          </mesh>
        ))}
      </group>
    </group>
  );
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[BALL_R * 0.9, 22, 18]} />
        <meshStandardMaterial color={c.primary} roughness={0.25} metalness={0.1} emissive={c.dark} emissiveIntensity={0.4} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <sphereGeometry args={[BALL_R * 0.92, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.4]} />
        <meshStandardMaterial color="#ffffff" emissive="#e0f2ff" emissiveIntensity={0.7} roughness={0.2} />
      </mesh>
      {bolt(0, [0, 0, 0])}
      {bolt(1, [0, 2.1, 0.4])}
      {bolt(2, [0, -2.1, -0.4])}
    </group>
  );
}

function LightCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group>
      <mesh>
        <sphereGeometry args={[BALL_R * 0.82, 22, 18]} />
        <meshStandardMaterial color="#effcff" emissive="#9be8ff" emissiveIntensity={1.6} roughness={0.2} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BALL_R * 1.0, BALL_R * 0.09, 10, 36]} />
        <meshStandardMaterial color="#f7c948" emissive="#d99a00" emissiveIntensity={0.6} metalness={0.75} roughness={0.25} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[BALL_R * 1.0, BALL_R * 0.05, 8, 36]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.3} />
      </mesh>
      {/* Holy cross emblem */}
      <group position={[0, 0, BALL_R * 0.8]}>
        <mesh>
          <boxGeometry args={[BALL_R * 0.14, BALL_R * 0.5, BALL_R * 0.1]} />
          <meshStandardMaterial color="#f7c948" emissive="#ffb700" emissiveIntensity={0.9} metalness={0.6} />
        </mesh>
        <mesh position={[0, BALL_R * 0.08, 0]}>
          <boxGeometry args={[BALL_R * 0.36, BALL_R * 0.12, BALL_R * 0.1]} />
          <meshStandardMaterial color="#f7c948" emissive="#ffb700" emissiveIntensity={0.9} metalness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

function EyeCore({ team }: { team: Team }) {
  const iris = team === 0 ? '#22d3ee' : '#c084fc';
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[BALL_R * 0.9, 24, 18]} />
        <meshPhysicalMaterial color="#fbf7f2" roughness={0.2} clearcoat={1} clearcoatRoughness={0.1} />
      </mesh>
      <mesh position={[0, 0, BALL_R * 0.72]} scale={[1, 1, 0.42]}>
        <sphereGeometry args={[BALL_R * 0.46, 20, 14]} />
        <meshStandardMaterial color={iris} emissive={iris} emissiveIntensity={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, BALL_R * 0.86]} scale={[1, 1, 0.4]}>
        <sphereGeometry args={[BALL_R * 0.22, 14, 10]} />
        <meshStandardMaterial color="#09060f" roughness={0.15} />
      </mesh>
      <mesh position={[BALL_R * 0.12, BALL_R * 0.14, BALL_R * 0.95]}>
        <sphereGeometry args={[BALL_R * 0.07, 8, 6]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {/* Bloodshot veins */}
      {[0, 1.6, 3.2, 4.6].map((a, i) => (
        <mesh key={i} rotation={[0, a, 0.3 + i * 0.2]}>
          <torusGeometry args={[BALL_R * 0.905, BALL_R * 0.018, 4, 18, 0.9]} />
          <meshStandardMaterial color="#e0294a" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

// ============================================================================
// AURAS (non-spinning; local +Z = travel direction, trail extends to -Z)
// ============================================================================

function FlameAura({ hot, glow, count = 3 }: { hot: string; glow: string; count?: number }) {
  return (
    <group>
      {Array.from({ length: count }).map((_, i) => {
        const a = (i / count) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * BALL_R * 0.4, Math.sin(a) * BALL_R * 0.4, -BALL_R * 1.05]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <coneGeometry args={[BALL_R * 0.36, BALL_R * 1.4, 8]} />
            <meshStandardMaterial
              color={hot}
              emissive={glow}
              emissiveIntensity={1.8}
              transparent
              opacity={0.62}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function GlowShell({ color, opacity = 0.22, scale = 1.28 }: { color: string; opacity?: number; scale?: number }) {
  return (
    <mesh scale={scale}>
      <sphereGeometry args={[BALL_R, 18, 14]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}

function SpeedLines({ color }: { color: string }) {
  return (
    <group>
      {[
        [0, BALL_R * 0.45],
        [BALL_R * 0.5, -BALL_R * 0.25],
        [-BALL_R * 0.5, -BALL_R * 0.25],
      ].map(([x, y], i) => (
        <mesh key={i} position={[x, y, -BALL_R * 1.5]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[BALL_R * 0.05, BALL_R * 1.6, 4, 6]} />
          <meshBasicMaterial color={color} transparent opacity={0.55} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Droplets({ color, count = 4 }: { color: string; count?: number }) {
  return (
    <group>
      {Array.from({ length: count }).map((_, i) => (
        <mesh
          key={i}
          position={[
            Math.sin(i * 2.4) * BALL_R * 0.55,
            Math.cos(i * 2.4) * BALL_R * 0.4,
            -BALL_R * (1.1 + i * 0.32),
          ]}
        >
          <sphereGeometry args={[BALL_R * (0.16 - i * 0.025), 10, 8]} />
          <meshPhysicalMaterial color={color} roughness={0.15} clearcoat={1} transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function HexRing({ color }: { color: string }) {
  return (
    <mesh rotation={[0, 0, 0]}>
      <torusGeometry args={[BALL_R * 1.25, BALL_R * 0.05, 4, 6]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} transparent opacity={0.75} side={DoubleSide} depthWrite={false} />
    </mesh>
  );
}

export function ProjectileCore({ visualType, team }: { visualType: string; team: Team }) {
  switch (visualType) {
    case 'demon_magma':
      return <MagmaCore team={team} />;
    case 'hentopius_ink':
      return <InkCore team={team} />;
    case 'broar_boulder':
      return <BoulderCore team={team} />;
    case 'sun_orb':
      return <SunCore team={team} />;
    case 'fastboy_spark':
      return <SparkCore team={team} />;
    case 'knight_light':
      return <LightCore team={team} />;
    case 'witch_eye':
      return <EyeCore team={team} />;
    case 'cat_yarn':
    default:
      return <YarnCore team={team} />;
  }
}

export function ProjectileAura({ visualType, team }: { visualType: string; team: Team }) {
  const c = useMemo(() => teamTint(team), [team]);
  switch (visualType) {
    case 'demon_magma':
      return team === 0 ? <FlameAura hot="#7dd3fc" glow="#0ea5e9" /> : <FlameAura hot="#ffb347" glow="#ff5a00" />;
    case 'hentopius_ink':
      return <Droplets color="#241b45" />;
    case 'broar_boulder':
      return <Droplets color="#a8906f" count={3} />;
    case 'sun_orb':
      return (
        <>
          <GlowShell color="#ffe27a" opacity={0.28} scale={1.4} />
          <FlameAura hot="#fff0a8" glow="#ffb000" count={3} />
        </>
      );
    case 'fastboy_spark':
      return <SpeedLines color="#e0f2fe" />;
    case 'knight_light':
      return <GlowShell color="#a5f3fc" opacity={0.3} scale={1.45} />;
    case 'witch_eye':
      return <HexRing color={team === 0 ? '#22d3ee' : '#c084fc'} />;
    case 'cat_yarn':
    default:
      return <GlowShell color={c.glow} opacity={0.16} scale={1.22} />;
  }
}
