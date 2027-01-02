import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Vector3,
  type Group,
  type Object3D,
} from 'three';
import { STANDARD_ATTACK_RADIUS, getTeamPalette } from '../engine/constants';
import type { Team } from '../engine/types';
import { INK_GLOB_HALF_WIDTH, INK_GLOB_RADIUS } from '../engine/warriors/constants/hentopius_skills';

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
type YarnColors = ReturnType<typeof teamTint>;
const CAT_YARNBALL_COLORS: YarnColors = {
  primary: '#2563eb',
  light: '#93c5fd',
  dark: '#1e3a8a',
  glow: '#60a5fa',
};
const CAT_HAIRBALL_COLORS: YarnColors = {
  primary: '#ea580c',
  light: '#fdba74',
  dark: '#9a3412',
  glow: '#fb923c',
};

function createCatHairGeometry() {
  const positions: number[] = [];
  const colors: number[] = [];
  const shades = ['#7c2d12', '#9a3412', '#c2410c', '#ea580c', '#fb923c'].map((hex) => new Color(hex));
  const pushTriangle = (a: Vector3, b: Vector3, c: Vector3, shade: Color) => {
    for (const point of [a, b, c]) {
      positions.push(point.x, point.y, point.z);
      colors.push(shade.r, shade.g, shade.b);
    }
  };

  sphereDirections(24, 0.4).forEach((direction, i) => {
    const tangent = new Vector3(-direction.z, 0, direction.x);
    if (tangent.lengthSq() < 0.001) tangent.set(1, 0, 0);
    tangent.normalize();
    const bitangent = new Vector3().crossVectors(direction, tangent).normalize();
    const root = direction.clone().multiplyScalar(BALL_R * 0.68);
    const tip = direction
      .clone()
      .multiplyScalar(BALL_R * (0.88 + (i % 4) * 0.025))
      .addScaledVector(tangent, BALL_R * ((i % 3) - 1) * 0.025);
    const baseRadius = BALL_R * 0.09;
    const facets = 5;
    const shade = shades[i % shades.length];
    for (let face = 0; face < facets; face++) {
      const a0 = (face / facets) * Math.PI * 2;
      const a1 = ((face + 1) / facets) * Math.PI * 2;
      const a = root
        .clone()
        .addScaledVector(tangent, Math.cos(a0) * baseRadius)
        .addScaledVector(bitangent, Math.sin(a0) * baseRadius);
      const b = root
        .clone()
        .addScaledVector(tangent, Math.cos(a1) * baseRadius)
        .addScaledVector(bitangent, Math.sin(a1) * baseRadius);
      pushTriangle(a, b, tip, shade);
    }
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

const CAT_HAIR_GEOMETRY = createCatHairGeometry();

const CAT_YARN_STRANDS = Array.from({ length: 7 }, (_, i) => {
  const phase = (i / 7) * Math.PI * 2;
  const rotationAxis = new Vector3(1, 0.5 + (i % 3) * 0.2, 0.3).normalize();
  const points = Array.from({ length: 81 }, (_, pointIndex) => {
    const t = (pointIndex / 80) * Math.PI * 3;
    const latitude = 0.82 * Math.sin(t / 3 + phase);
    const point = new Vector3(
      Math.cos(latitude) * Math.cos(t + phase),
      Math.sin(latitude),
      Math.cos(latitude) * Math.sin(t + phase),
    );
    return point.multiplyScalar(BALL_R * 0.92).applyAxisAngle(rotationAxis, phase);
  });
  return { curve: new CatmullRomCurve3(points), color: i % 3 === 0 ? '#bfdbfe' : i % 3 === 1 ? '#3b82f6' : '#1d4ed8' };
});

const CAT_YARN_TAIL = new CatmullRomCurve3([
  new Vector3(BALL_R * 0.76, -BALL_R * 0.08, 0),
  new Vector3(BALL_R * 0.96, -BALL_R * 0.2, BALL_R * 0.04),
  new Vector3(BALL_R * 1.08, -BALL_R * 0.42, BALL_R * 0.07),
  new Vector3(BALL_R * 1.2, -BALL_R * 0.46, BALL_R * 0.09),
]);

const CAT_JINGLE_BARS = Array.from({ length: 9 }, (_, i) => {
  const angle = (i / 9) * Math.PI * 2;
  const points = Array.from({ length: 13 }, (_, j) => {
    const polar = 0.24 + (j / 12) * (Math.PI - 0.48);
    return new Vector3(
      BALL_R * 0.86 * Math.sin(polar) * Math.cos(angle),
      BALL_R * 0.86 * Math.cos(polar),
      BALL_R * 0.86 * Math.sin(polar) * Math.sin(angle),
    );
  });
  return new CatmullRomCurve3(points);
});

// ============================================================================
// CORES (spin while in flight)
// ============================================================================

function CatHairballCore() {
  return (
    <group>
      <mesh castShadow>
        <icosahedronGeometry args={[BALL_R * 0.76, 1]} />
        <meshStandardMaterial color={CAT_HAIRBALL_COLORS.primary} flatShading roughness={0.95} />
      </mesh>
      <mesh geometry={CAT_HAIR_GEOMETRY}>
        <meshStandardMaterial vertexColors side={DoubleSide} flatShading roughness={0.95} />
      </mesh>
    </group>
  );
}

function YarnCore({ team, colors }: { team: Team; colors?: YarnColors }) {
  const c = colors ?? teamTint(team);
  const strandColors = colors
    ? ['#bfdbfe', '#3b82f6', '#1d4ed8']
    : [c.light, c.primary, c.dark];
  return (
    <group>
      <mesh castShadow>
        <icosahedronGeometry args={[BALL_R * 0.78, 1]} />
        <meshStandardMaterial color={c.dark} flatShading roughness={0.95} />
      </mesh>
      {CAT_YARN_STRANDS.map((strand, i) => {
        const color = colors ? strand.color : strandColors[i % strandColors.length];
        return (
          <mesh key={i} castShadow>
            <tubeGeometry args={[strand.curve, 64, BALL_R * 0.06, 5, false]} />
            <meshStandardMaterial color={color} flatShading roughness={0.92} />
          </mesh>
        );
      })}
      <mesh>
        <tubeGeometry args={[CAT_YARN_TAIL, 20, BALL_R * 0.025, 5, false]} />
        <meshStandardMaterial color={colors ? '#60a5fa' : c.light} flatShading roughness={0.92} />
      </mesh>
    </group>
  );
}

function CatJingleBallCore() {
  const cageRadius = BALL_R * 0.86;
  const rings = [-0.68, 0, 0.68];
  return (
    <group>
      {CAT_JINGLE_BARS.map((curve, i) => (
        <mesh key={i} castShadow>
          <tubeGeometry args={[curve, 24, BALL_R * 0.065, 5, false]} />
          <meshStandardMaterial
            color={i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#facc15' : '#eab308'}
            flatShading
            roughness={0.82}
          />
        </mesh>
      ))}
      {rings.map((fraction) => {
        const y = cageRadius * fraction;
        const radius = cageRadius * Math.sqrt(1 - fraction * fraction);
        return (
          <mesh key={fraction} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[radius, BALL_R * 0.07, 6, 24]} />
            <meshStandardMaterial color="#facc15" flatShading roughness={0.82} />
          </mesh>
        );
      })}
      <mesh position={[0, cageRadius * 0.97, 0]}>
        <sphereGeometry args={[BALL_R * 0.12, 12, 10]} />
        <meshStandardMaterial color="#eab308" roughness={0.42} />
      </mesh>
      <mesh position={[0, -cageRadius * 0.97, 0]}>
        <sphereGeometry args={[BALL_R * 0.12, 12, 10]} />
        <meshStandardMaterial color="#eab308" roughness={0.42} />
      </mesh>
      <mesh castShadow>
        <sphereGeometry args={[BALL_R * 0.18, 16, 12]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.3} />
      </mesh>
      <mesh position={[0, -BALL_R * 0.13, 0]}>
        <sphereGeometry args={[BALL_R * 0.045, 10, 8]} />
        <meshStandardMaterial color="#64748b" metalness={0.55} roughness={0.42} />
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

/**
 * Burnt Solar Orb (`'solar_wind_w'` counter-orb variant): charred obsidian volcanic core with
 * glowing magma fissures, scorched conical spikes with molten ember tips, and a scorched-crimson rim.
 */
function BurntSunCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group>
      {/* Glowing molten volcanic interior peeking through cracked crust fissures */}
      <mesh>
        <sphereGeometry args={[BALL_R * 0.84, 22, 18]} />
        <meshStandardMaterial color="#ff7a1a" emissive="#ff3b00" emissiveIntensity={2.1} roughness={0.38} />
      </mesh>
      {/* Dense charred dark volcanic crust plates leaving glowing magma cracks */}
      {ROCK_DIRS.map((d, i) => (
        <mesh key={`crust-${i}`} position={d.pos} quaternion={d.quat} scale={[1.42, 0.4, 1.24]} castShadow={i < 3}>
          <dodecahedronGeometry args={[d.size, 0]} />
          <meshStandardMaterial color={i % 3 === 0 ? '#2b1814' : '#1b100e'} roughness={0.96} flatShading />
        </mesh>
      ))}
      {/* Scorched conical spikes (dark charred base + glowing ember tip) */}
      {RAY_DIRS.map((d, i) => (
        <group key={`spike-${i}`} position={d.pos} quaternion={d.quat}>
          <mesh>
            <coneGeometry args={[BALL_R * 0.145, BALL_R * 0.44, 6]} />
            <meshStandardMaterial
              color={i % 2 ? '#3a1a12' : '#26110c'}
              emissive={i % 2 ? '#b83208' : '#7c1d0a'}
              emissiveIntensity={0.95}
              roughness={0.72}
            />
          </mesh>
          <mesh position={[0, BALL_R * 0.15, 0]}>
            <coneGeometry args={[BALL_R * 0.075, BALL_R * 0.2, 6]} />
            <meshStandardMaterial
              color={i % 2 ? '#ffb347' : '#ff6a1a'}
              emissive={i % 2 ? '#ff6a00' : '#dc2626'}
              emissiveIntensity={1.8}
            />
          </mesh>
        </group>
      ))}
      {/* Scorched ember-crimson rim ring with subtle team tint */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BALL_R * 0.9, BALL_R * 0.06, 8, 32]} />
        <meshStandardMaterial color={c.dark} emissive="#ea580c" emissiveIntensity={1.5} roughness={0.45} />
      </mesh>
    </group>
  );
}

/** The Fused Orb's obsidian crust: every other plate, so the core blazes through between them */
const FUSED_CRUST = ROCK_DIRS.filter((_, i) => i % 2 === 0);

/**
 * Fused Orb (`'fused'` counter-orb variant, a Sunray orb and a Burnt one in one): a white-hot solar core
 * under broken obsidian plates, inside two crossed corona rings that neither of the other two orbs has.
 */
function FusedSunCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group>
      <mesh>
        <sphereGeometry args={[BALL_R * 0.86, 22, 18]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffe9a8" emissiveIntensity={2.4} roughness={0.3} />
      </mesh>
      {FUSED_CRUST.map((d, i) => (
        <mesh key={`crust-${i}`} position={d.pos} quaternion={d.quat} scale={[1.5, 0.5, 1.3]} castShadow={i < 3}>
          <dodecahedronGeometry args={[d.size, 0]} />
          <meshStandardMaterial color="#120b12" emissive="#ff4a00" emissiveIntensity={0.05} roughness={0.5} metalness={0.3} flatShading />
        </mesh>
      ))}
      {/* Twin-ring corona, crossed like a gyroscope: white-gold and molten orange */}
      <mesh rotation={[Math.PI / 2 + 0.75, 0, 0]}>
        <torusGeometry args={[BALL_R * 1.34, BALL_R * 0.075, 8, 36]} />
        <meshStandardMaterial color="#fff6d0" emissive="#ffd76a" emissiveIntensity={2.4} />
      </mesh>
      <mesh rotation={[Math.PI / 2 - 0.75, 0, 0]}>
        <torusGeometry args={[BALL_R * 1.34, BALL_R * 0.075, 8, 36]} />
        <meshStandardMaterial color="#ffb14a" emissive="#ff6a00" emissiveIntensity={2.2} />
      </mesh>
      {/* Team-tinted equator, as on the golden orb */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BALL_R * 0.98, BALL_R * 0.06, 8, 32]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.4} />
      </mesh>
    </group>
  );
}

/**
 * Fused Orb shrapnel chunk: a white-gold molten splinter in a cracked obsidian shell, brighter and with more
 * of its core bare than a Burnt Solar Orb's, with the same team-colored glint for reflected ones.
 */
function FusedShrapnelCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group>
      <mesh scale={[1.0, 0.86, 1.5]}>
        <octahedronGeometry args={[BALL_R * 0.95, 0]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffdf85" emissiveIntensity={2.5} roughness={0.3} flatShading />
      </mesh>
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * BALL_R * 0.5, side * BALL_R * 0.16, -side * BALL_R * 0.2]} rotation={[0.5 * side, 0.6, 0.7 * side]} scale={[0.6, 0.55, 1.25]}>
          <dodecahedronGeometry args={[BALL_R * 0.62, 0]} />
          <meshStandardMaterial color="#120b12" emissive="#ff4a00" emissiveIntensity={0.08} roughness={0.5} metalness={0.3} flatShading />
        </mesh>
      ))}
      <mesh position={[0, BALL_R * 0.62, BALL_R * 0.3]}>
        <octahedronGeometry args={[BALL_R * 0.22, 0]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}

/**
 * Burnt Solar Orb physical shrapnel chunk: compact jagged dark-charred volcanic shard with glowing
 * molten-amber cracks and a subtle team-tinted ember core so reflected ownership flips stay readable.
 */
function BurntShrapnelCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group>
      {/* Glowing molten-amber interior showing through jagged fissures */}
      <mesh scale={[0.92, 0.72, 1.18]}>
        <icosahedronGeometry args={[BALL_R * 0.78, 0]} />
        <meshStandardMaterial color="#ffb347" emissive="#ff4500" emissiveIntensity={2.2} roughness={0.35} flatShading />
      </mesh>
      {/* Primary dark-charred jagged volcanic shard shell */}
      <mesh scale={[1.06, 0.64, 1.32]} rotation={[0.35, 0.5, 0.2]} castShadow>
        <dodecahedronGeometry args={[BALL_R * 0.84, 0]} />
        <meshStandardMaterial color="#1f120f" emissive="#7c1d0a" emissiveIntensity={0.45} roughness={0.95} flatShading />
      </mesh>
      {/* Secondary angular chipped crust slivers */}
      <mesh position={[BALL_R * 0.36, BALL_R * 0.14, -BALL_R * 0.16]} rotation={[0.8, 0.4, 1.1]} scale={[0.7, 0.45, 1.1]}>
        <octahedronGeometry args={[BALL_R * 0.5, 0]} />
        <meshStandardMaterial color="#2c1610" emissive="#ea580c" emissiveIntensity={0.65} roughness={0.92} flatShading />
      </mesh>
      <mesh position={[-BALL_R * 0.32, -BALL_R * 0.12, BALL_R * 0.18]} rotation={[-0.6, 0.9, 0.4]} scale={[0.65, 0.5, 0.95]}>
        <octahedronGeometry args={[BALL_R * 0.44, 0]} />
        <meshStandardMaterial color="#170c0a" emissive="#f97316" emissiveIntensity={0.55} roughness={0.94} flatShading />
      </mesh>
      {/* Subtle team-colored molten glint on the leading ridge (signals reflect ownership flips) */}
      <mesh position={[0, BALL_R * 0.36, BALL_R * 0.32]}>
        <octahedronGeometry args={[BALL_R * 0.2, 0]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.6} />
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

/** God's Knight Sacred Sword: blade along +Y (tip up), pivot near the crossguard */
function SwordCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group>
      {/* Blade + fuller */}
      <mesh position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.1, 0.72, 0.026]} />
        <meshStandardMaterial color="#eef2fb" emissive="#fff1b8" emissiveIntensity={0.35} metalness={0.85} roughness={0.18} />
      </mesh>
      <mesh position={[0, 0.2, 0.014]}>
        <boxGeometry args={[0.022, 0.62, 0.006]} />
        <meshStandardMaterial color="#ffd54a" emissive="#ffb000" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0, 0.6, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.26]}>
        <coneGeometry args={[0.07, 0.12, 4]} />
        <meshStandardMaterial color="#eef2fb" metalness={0.85} roughness={0.18} />
      </mesh>
      {/* Crossguard with team gems */}
      <mesh position={[0, -0.17, 0]}>
        <boxGeometry args={[0.34, 0.05, 0.06]} />
        <meshStandardMaterial color="#f2c14e" emissive="#c98a00" emissiveIntensity={0.45} metalness={0.8} roughness={0.25} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.17, -0.17, 0]}>
          <sphereGeometry args={[0.035, 10, 8]} />
          <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.4} />
        </mesh>
      ))}
      {/* Grip + pommel */}
      <mesh position={[0, -0.27, 0]}>
        <cylinderGeometry args={[0.024, 0.026, 0.16, 10]} />
        <meshStandardMaterial color="#5b3a1e" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.37, 0]}>
        <sphereGeometry args={[0.042, 12, 10]} />
        <meshStandardMaterial color="#f2c14e" emissive="#c98a00" emissiveIntensity={0.45} metalness={0.8} roughness={0.25} />
      </mesh>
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

/**
 * Witch Hex Bolt: a dark violet hex orb caged in a glowing green rune shell,
 * with a team-tinted rim so Blue / Red stays readable.
 */
function HexBoltCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[BALL_R * 0.62, 20, 16]} />
        <meshStandardMaterial color="#2a0f4a" emissive="#7c3aed" emissiveIntensity={1.1} roughness={0.35} />
      </mesh>
      {/* Rune cage: two crossed glowing octahedra */}
      <mesh scale={BALL_R * 0.95}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#86efac" emissive="#22c55e" emissiveIntensity={1.6} wireframe transparent opacity={0.9} />
      </mesh>
      <mesh scale={BALL_R * 0.95} rotation={[0, Math.PI / 4, Math.PI / 4]}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#d8b4fe" emissive="#a855f7" emissiveIntensity={1.4} wireframe transparent opacity={0.8} />
      </mesh>
      {/* Team rim */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BALL_R * 0.78, BALL_R * 0.07, 6, 24]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.4} roughness={0.3} />
      </mesh>
    </group>
  );
}

/** Ref-art eyeball: cyan iris with red veins and a grey pupil, team-tinted limbal ring */
/** Modelled eyeball radius; ProjectilesLayer scales it so the drawn eye matches WINION_EYEBALL_RADIUS */
export const EYEBALL_MODEL_RADIUS = BALL_R * 0.95;

function EyeballCore({ team }: { team: Team }) {
  const c = teamTint(team);
  const r = EYEBALL_MODEL_RADIUS;
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[r, 26, 20]} />
        <meshPhysicalMaterial color="#fbf6ee" roughness={0.18} clearcoat={1} clearcoatRoughness={0.08} />
      </mesh>
      {/* Team limbal ring around the iris */}
      <mesh position={[0, 0, r * 0.8]} scale={[1, 1, 0.38]}>
        <sphereGeometry args={[r * 0.56, 22, 14]} />
        <meshStandardMaterial color={c.dark} emissive={c.glow} emissiveIntensity={0.7} roughness={0.3} />
      </mesh>
      {/* Glowing cyan iris */}
      <mesh position={[0, 0, r * 0.84]} scale={[1, 1, 0.4]}>
        <sphereGeometry args={[r * 0.47, 22, 14]} />
        <meshStandardMaterial color="#5eead4" emissive="#22d3ee" emissiveIntensity={1.5} roughness={0.25} />
      </mesh>
      {/* Grey pupil + catchlight */}
      <mesh position={[0, 0, r * 0.97]} scale={[1, 1, 0.4]}>
        <sphereGeometry args={[r * 0.21, 16, 10]} />
        <meshStandardMaterial color="#3f4652" roughness={0.12} />
      </mesh>
      <mesh position={[r * 0.14, r * 0.16, r * 1.02]}>
        <sphereGeometry args={[r * 0.07, 8, 6]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {/* Bloodshot veins creeping toward the iris */}
      {[0.2, 1.4, 2.6, 3.8, 5.0].map((a, i) => (
        // Meridian arcs from just outside the iris back over the sclera
        <group key={i} rotation={[0, 0, a]}>
          <mesh rotation={[0, -Math.PI / 2, 0.6 + (i % 2) * 0.12]}>
            <torusGeometry args={[r * 1.005, r * 0.024, 4, 14, 0.75 + (i % 3) * 0.12]} />
            <meshStandardMaterial color="#e0294a" roughness={0.5} />
          </mesh>
        </group>
      ))}
      {/* Optic-nerve wisps trailing behind (local -Z = behind its travel) */}
      {[
        [0, 0, 0.0, 1.0],
        [0.32, 0.18, 0.45, 0.78],
        [-0.3, -0.16, -0.5, 0.7],
      ].map(([x, y, bend, len], i) => (
        <group key={i} position={[x * r, y * r, -r * 0.78]} rotation={[-Math.PI / 2 + y * 0.6, 0, x * 0.5]}>
          <mesh position={[0, r * 0.55 * len, 0]} rotation={[0, 0, bend * 0.5]}>
            <coneGeometry args={[r * (0.16 - i * 0.03), r * 1.25 * len, 7, 1, true]} />
            <meshStandardMaterial
              color={i === 0 ? '#f472b6' : '#c084fc'}
              emissive={i === 0 ? '#db2777' : '#9333ea'}
              emissiveIntensity={0.9}
              transparent
              opacity={0.85}
              side={DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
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

/** Boar's Poop: stacked brown swirl with a smiley face and a team-tinted tip */
function PoopCore({ team }: { team: Team }) {
  const c = teamTint(team);
  const brown = '#5b3a1a';
  return (
    <group rotation={[0.35, 0, 0]}>
      {[
        { y: -0.42, r: 0.78, sy: 0.55, col: '#4a2f14' },
        { y: -0.12, r: 0.6, sy: 0.55, col: brown },
        { y: 0.14, r: 0.42, sy: 0.55, col: '#6b4423' },
      ].map((t, i) => (
        <mesh key={i} position={[0, t.y * BALL_R, 0]} scale={[1, t.sy, 1]} castShadow>
          <sphereGeometry args={[t.r * BALL_R, 18, 14]} />
          <meshStandardMaterial color={t.col} roughness={0.55} />
        </mesh>
      ))}
      <mesh position={[BALL_R * 0.05, BALL_R * 0.52, 0]} rotation={[0, 0, -0.35]} castShadow>
        <coneGeometry args={[BALL_R * 0.24, BALL_R * 0.62, 12]} />
        <meshStandardMaterial color="#6b4423" roughness={0.5} />
      </mesh>
      <mesh position={[BALL_R * 0.13, BALL_R * 0.82, 0]}>
        <sphereGeometry args={[BALL_R * 0.09, 8, 6]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.5} />
      </mesh>
      {/* face looks down the flight path (+Z) */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * BALL_R * 0.17, BALL_R * 0.02, BALL_R * 0.56]}>
          <sphereGeometry args={[BALL_R * 0.075, 8, 6]} />
          <meshStandardMaterial color="#120a04" roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, -BALL_R * 0.14, BALL_R * 0.6]} rotation={[0.1, 0, Math.PI]}>
        <torusGeometry args={[BALL_R * 0.16, BALL_R * 0.022, 6, 14, Math.PI]} />
        <meshStandardMaterial color="#120a04" roughness={0.3} />
      </mesh>
    </group>
  );
}

function StinkAura() {
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[Math.sin(i * 2.2) * BALL_R * 0.6, BALL_R * (0.7 + i * 0.25), -BALL_R * (0.9 + i * 0.35)]}>
          <sphereGeometry args={[BALL_R * (0.22 - i * 0.04), 8, 6]} />
          <meshBasicMaterial color="#9bd45a" transparent opacity={0.4 - i * 0.08} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Hentopius Ink: a wide U-shaped splash of glossy purple-black ink, drawn at its box hitbox
 * (INK_GLOB_HALF_WIDTH to each side, INK_GLOB_RADIUS deep each way). Authored flying toward
 * +Z: the curve leads, the two dripping tips trail behind.
 */
const INK_TUBE = 0.17;
const INK_RING_R = INK_GLOB_HALF_WIDTH - INK_TUBE;
/** Flattens the half ring (front to back) to the hitbox depth */
const INK_DEPTH_SCALE = (2 * INK_GLOB_RADIUS) / (INK_RING_R + 2 * INK_TUBE);

function InkSplashCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group position={[0, 0, -(INK_RING_R * INK_DEPTH_SCALE) / 2]}>
      <group scale={[1, 1, INK_DEPTH_SCALE]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[INK_RING_R, INK_TUBE, 12, 30, Math.PI]} />
          <meshPhysicalMaterial color="#2a0f3d" emissive="#3b0764" emissiveIntensity={0.35} roughness={0.12} clearcoat={1} clearcoatRoughness={0.06} />
        </mesh>
      </group>
      {/* Fat dripping tips */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * INK_RING_R, -0.02, -0.04]} scale={[1, 0.85, 1.25]}>
          <sphereGeometry args={[INK_TUBE * 1.2, 14, 10]} />
          <meshPhysicalMaterial color="#1b0a2a" roughness={0.1} clearcoat={1} />
        </mesh>
      ))}
      {/* Glossy blobs along the curve */}
      {[0.3, 0.5, 0.7].map((t, i) => {
        const a = Math.PI * t;
        return (
          <mesh key={i} position={[Math.cos(a) * INK_RING_R, 0.04, Math.sin(a) * INK_RING_R * INK_DEPTH_SCALE]}>
            <sphereGeometry args={[INK_TUBE * (i === 1 ? 1.3 : 1.1), 12, 10]} />
            <meshPhysicalMaterial color={i === 1 ? '#3d1559' : '#2a0f3d'} roughness={0.1} clearcoat={1} />
          </mesh>
        );
      })}
      <mesh position={[0.12, INK_TUBE * 0.9, INK_RING_R * INK_DEPTH_SCALE + 0.02]}>
        <sphereGeometry args={[0.05, 8, 6]} />
        <meshBasicMaterial color="#f3e8ff" />
      </mesh>
      <mesh position={[0, INK_TUBE * 1.25, INK_RING_R * INK_DEPTH_SCALE]}>
        <sphereGeometry args={[0.045, 8, 6]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.4} />
      </mesh>
    </group>
  );
}

/** Ink drops trailing behind the splash, spread across its width */
function InkSplashTrail() {
  return (
    <group>
      {[-0.7, -0.25, 0.25, 0.7, 0].map((x, i) => (
        <mesh key={i} position={[x * INK_GLOB_HALF_WIDTH, -0.04 + (i % 2) * 0.06, -INK_GLOB_RADIUS - 0.18 - (i % 3) * 0.16]}>
          <sphereGeometry args={[0.06 - (i % 3) * 0.012, 10, 8]} />
          <meshPhysicalMaterial color="#2a0f3d" roughness={0.15} clearcoat={1} transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

/** Fastboy Dash Ball: cyan-gold speed orb with a lightning band */
function BoltCore({ team }: { team: Team }) {
  const c = teamTint(team);
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[BALL_R * 0.88, 22, 18]} />
        <meshStandardMaterial color="#5ff3ff" emissive="#06b6d4" emissiveIntensity={1.1} roughness={0.25} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BALL_R * 0.9, BALL_R * 0.12, 8, 6]} />
        <meshStandardMaterial color="#ffd23f" emissive="#f59e0b" emissiveIntensity={1.4} metalness={0.4} roughness={0.3} flatShading />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[0, (i / 3) * Math.PI * 2, 0.5]} position={[0, 0, 0]}>
          <torusGeometry args={[BALL_R * 0.92, BALL_R * 0.035, 4, 7, Math.PI * 0.7]} />
          <meshBasicMaterial color="#fffbe6" />
        </mesh>
      ))}
      <mesh position={[0, BALL_R * 0.82, 0]}>
        <octahedronGeometry args={[BALL_R * 0.16, 0]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}

/** Volt Ball lightning: arcs wrapped round the ball, each re-struck at a fresh angle this often (Hz) */
const VOLT_RESTRIKE_HZ = 14;
const VOLT_ARC_COUNT = 4;
const VOLT_ARC_POINTS = 6;
const X_AXIS = new Vector3(1, 0, 0);
/** Each arc: a zigzag hugging the ball in one plane (the re-strike turns it to a fresh angle) */
const VOLT_ARCS = Array.from({ length: VOLT_ARC_COUNT }, (_, arc) => {
  const span = Math.PI * (0.62 + arc * 0.07);
  const pts = Array.from({ length: VOLT_ARC_POINTS }, (__, k) => {
    const a = -span / 2 + (k / (VOLT_ARC_POINTS - 1)) * span;
    const r = BALL_R * (k === 0 || k === VOLT_ARC_POINTS - 1 ? 0.9 : k % 2 ? 1.24 : 1.02);
    return new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
  });
  return pts.slice(1).map((b, k) => {
    const a = pts[k];
    const dir = new Vector3().subVectors(b, a);
    const len = dir.length();
    return {
      pos: new Vector3().addVectors(a, b).multiplyScalar(0.5),
      quat: new Quaternion().setFromUnitVectors(X_AXIS, dir.normalize()),
      len,
    };
  });
});

function voltHash(a: number, b: number): number {
  const s = Math.sin(a * 91.7 + b * 47.3) * 24634.6345;
  return s - Math.floor(s);
}

/** Shown on screen: it and every parent visible (pooled variants stay mounted while hidden) */
function isShown(obj: Object3D): boolean {
  for (let o: Object3D | null = obj; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/**
 * Fastboy's Volt Ball (Quick Step's counter-shot, a lightning-charged Dash Ball): a bright gold core
 * with a white-hot band, wrapped in lightning arcs that crackle (re-strike at fresh angles, some
 * fizzling out between strikes)
 */
function VoltCore({ team }: { team: Team }) {
  const c = teamTint(team);
  const arcRefs = useRef<(Group | null)[]>([]);
  useFrame(({ clock }) => {
    const first = arcRefs.current[0];
    if (!first || !isShown(first)) return;
    const strike = Math.floor(clock.elapsedTime * VOLT_RESTRIKE_HZ);
    arcRefs.current.forEach((g, i) => {
      if (!g) return;
      const h = voltHash(i + 1, strike);
      g.visible = h < 0.8;
      g.rotation.set(h * Math.PI * 2, voltHash(i + 11, strike) * Math.PI * 2, voltHash(i + 23, strike) * Math.PI * 2);
    });
  });
  return (
    <group>
      <mesh castShadow>
        <sphereGeometry args={[BALL_R * 0.84, 22, 18]} />
        <meshStandardMaterial color="#ffe14d" emissive="#f5b400" emissiveIntensity={1.7} roughness={0.28} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BALL_R * 0.86, BALL_R * 0.1, 8, 6]} />
        <meshStandardMaterial color="#fffbe6" emissive="#fde047" emissiveIntensity={1.8} roughness={0.3} flatShading />
      </mesh>
      {VOLT_ARCS.map((segs, i) => (
        <group
          key={i}
          ref={(el) => {
            arcRefs.current[i] = el;
          }}
        >
          {segs.map((s, k) => (
            <mesh key={k} position={s.pos} quaternion={s.quat}>
              <boxGeometry args={[s.len + BALL_R * 0.05, BALL_R * 0.075, BALL_R * 0.075]} />
              <meshBasicMaterial color={i % 2 === 0 ? '#ffffff' : '#fef08a'} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, BALL_R * 0.8, 0]}>
        <octahedronGeometry args={[BALL_R * 0.16, 0]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}

// Homing Ball retired (archived in skillBank.ts): its model is kept
// commented, not deleted, so it can be restored.
// /** Fastboy Homing Ball: orange seeker core in a cyan cage with a lock-on fin ring */
// function HomingCore({ team }: { team: Team }) {
//   const c = teamTint(team);
//   return (
//     <group>
//       <mesh castShadow>
//         <sphereGeometry args={[BALL_R * 0.74, 22, 18]} />
//         <meshStandardMaterial color="#ff8a1f" emissive="#ff5a00" emissiveIntensity={1.6} roughness={0.3} />
//       </mesh>
//       {[0, Math.PI / 2, Math.PI / 4].map((ry, i) => (
//         <mesh key={i} rotation={[i === 2 ? Math.PI / 2 : 0, ry, 0]}>
//           <torusGeometry args={[BALL_R * 0.95, BALL_R * 0.045, 6, 28]} />
//           <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.5} />
//         </mesh>
//       ))}
//       {[0, 1, 2, 3].map((i) => (
//         <mesh key={i} position={[Math.cos((i / 4) * Math.PI * 2) * BALL_R * 1.02, 0, Math.sin((i / 4) * Math.PI * 2) * BALL_R * 1.02]} rotation={[0, -(i / 4) * Math.PI * 2, 0]}>
//           <boxGeometry args={[BALL_R * 0.1, BALL_R * 0.42, BALL_R * 0.22]} />
//           <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.2} />
//         </mesh>
//       ))}
//     </group>
//   );
// }

// Hellfire column flame tongues: [x, z, height, radius, layer] (layer 0 = dark crimson shell, 1 = hot core)
// Authored HELLFIRE_MODEL_HALF_WIDTH across the court and HELLFIRE_MODEL_HALF_DEPTH deep;
// ProjectilesLayer scales it on x/y/z to the column's live hitbox dimensions (base 0.90x + Soul Siphon scaling).
export const HELLFIRE_MODEL_HALF_WIDTH = 0.45;
export const HELLFIRE_MODEL_HALF_DEPTH = 1.4;
const HELLFIRE_TONGUES: readonly (readonly [number, number, number, number, number])[] = [
  [0, -1.2, 1.3, 0.26, 0],
  [-0.18, -0.75, 2.0, 0.32, 0],
  [0.16, -0.3, 2.5, 0.36, 0],
  [-0.14, 0.2, 2.75, 0.38, 0],
  [0.17, 0.65, 2.3, 0.34, 0],
  [-0.1, 1.05, 1.8, 0.3, 0],
  [0.05, 1.38, 1.1, 0.22, 0],
  [0.05, -0.85, 1.4, 0.18, 1],
  [-0.06, -0.15, 1.9, 0.22, 1],
  [0.06, 0.45, 1.75, 0.2, 1],
  [-0.03, 1.0, 1.2, 0.16, 1],
];

/**
 * Demzo Hellfire Firestorm: a towering column of dark-crimson flame, long along
 * the court and narrow across it, creeping slowly toward the enemy baseline.
 */
function HellfireWave() {
  // Group origin sits 0.22 above the floor (non-spinning visuals); flames grow from the ground
  return (
    <group position={[0, -0.22, 0]}>
      {/* Smouldering ember bed under the whole column */}
      <mesh position={[0, 0.05, 0]} scale={[0.55, 0.16, 1.55]}>
        <sphereGeometry args={[1, 20, 14]} />
        <meshStandardMaterial color="#3b0a0a" emissive="#b91c1c" emissiveIntensity={1.3} roughness={0.8} />
      </mesh>
      {HELLFIRE_TONGUES.map(([x, z, h, r, layer], i) => (
        <mesh key={i} position={[x, h / 2 + 0.04, z]}>
          <coneGeometry args={[r, h, 8]} />
          <meshStandardMaterial
            color={layer ? '#ff8a3d' : '#4c0a0a'}
            emissive={layer ? '#ff4d00' : '#991b1b'}
            emissiveIntensity={layer ? 2.2 : 1.1}
            transparent
            opacity={layer ? 0.9 : 0.82}
            depthWrite={false}
          />
        </mesh>
      ))}
      {/* Black smoke billowing off the top */}
      {[-0.9, -0.2, 0.5, 1.1].map((z, i) => (
        <mesh key={i} position={[(i % 2 ? 0.12 : -0.12), 2.7 + (i % 2) * 0.35, z]}>
          <sphereGeometry args={[0.26 - i * 0.02, 8, 6]} />
          <meshBasicMaterial color="#1c0a0a" transparent opacity={0.45} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Skelly Belly Q — Skeleton Ball: a dark marrow-maroon core bound by two pink fleshy bands, cartoon
 * femurs strapped along the bands and in between, and a thin team-colored ring. It rolls along the
 * turf (SkeletonBallLayer) with a tiny skeleton balancing on top; the same ball sits in his hand.
 */
const SKELLY_FEMURS = (() => {
  const out: { pos: Vector3; quat: Quaternion }[] = [];
  // Lies flat on the ball at normal `n`, its shaft along `t` (projected onto the surface), condyles side by side
  const lay = (n: Vector3, t: Vector3) => {
    const normal = n.clone().normalize();
    const along = t.clone().sub(normal.clone().multiplyScalar(t.dot(normal))).normalize();
    const across = new Vector3().crossVectors(along, normal);
    out.push({
      pos: normal.clone().multiplyScalar(BALL_R * 0.9),
      quat: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(across, along, normal)),
    });
  };
  // Band A (XY plane), clear of where band B crosses it (+-Y)
  for (const a of [0, 0.85, 2.3, 3.14, 3.99, 5.44]) {
    lay(new Vector3(Math.cos(a), Math.sin(a), 0), new Vector3(-Math.sin(a), Math.cos(a), 0));
  }
  // Band B (YZ plane)
  for (const a of [0.4, 2.75, 3.55, 5.9]) {
    lay(new Vector3(0, Math.sin(a), Math.cos(a)), new Vector3(0, Math.cos(a), -Math.sin(a)));
  }
  // Between the bands
  for (const [x, y, z] of [
    [1, 1, 1],
    [-1, -1, 1],
    [1, -1, -1],
  ] as const) {
    lay(new Vector3(x, y, z), new Vector3(-y, x, 0.4));
  }
  return out;
})();

/** Fleshy pink bands: [rotation x, rotation y] of each torus (band A in the XY plane, band B in YZ) */
const SKELLY_FLESH_BANDS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, Math.PI / 2],
];

function SkellyBallCore({ team }: { team: Team }) {
  const c = teamTint(team);
  const bone = '#f3ead7';
  const boneShade = '#e4d6bc';
  return (
    <group>
      {/* Dark marrow-maroon core */}
      <mesh castShadow>
        <sphereGeometry args={[BALL_R * 0.8, 20, 16]} />
        <meshStandardMaterial color="#5b1e2c" emissive="#2a0710" emissiveIntensity={0.4} roughness={0.5} />
      </mesh>
      {/* Pink fleshy bands binding the bones on */}
      {SKELLY_FLESH_BANDS.map(([rx, ry], i) => (
        <mesh key={i} rotation={[rx, ry, 0]}>
          <torusGeometry args={[BALL_R * 0.8, BALL_R * 0.15, 10, 32]} />
          <meshStandardMaterial
            color={i === 0 ? '#f2a1b3' : '#f6b5c3'}
            emissive="#e57b91"
            emissiveIntensity={0.14}
            roughness={0.42}
          />
        </mesh>
      ))}
      {/* Cartoon femurs strapped on: a shaft with a fat condyle at each end */}
      {SKELLY_FEMURS.map((b, i) => {
        const col = i % 2 === 0 ? bone : boneShade;
        return (
          <group key={i} position={b.pos} quaternion={b.quat}>
            <mesh castShadow={i < 3}>
              <cylinderGeometry args={[BALL_R * 0.1, BALL_R * 0.1, BALL_R * 0.5, 8]} />
              <meshStandardMaterial color={col} roughness={0.55} />
            </mesh>
            {([-1, 1] as const).map((end) => (
              <mesh key={end} position={[0, end * BALL_R * 0.27, 0]} scale={[1.55, 0.9, 0.95]}>
                <sphereGeometry args={[BALL_R * 0.13, 10, 8]} />
                <meshStandardMaterial color={col} roughness={0.55} />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* Thin team-colored spectral ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BALL_R * 0.98, BALL_R * 0.035, 6, 28]} />
        <meshStandardMaterial color={c.light} emissive={c.glow} emissiveIntensity={1.1} transparent opacity={0.75} />
      </mesh>
    </group>
  );
}

/** Visuals rendered entirely by the (non-spinning) aura */
export const NON_SPINNING_VISUALS: ReadonlySet<string> = new Set(['demzo_hellfire']);

export function ProjectileCore({ visualType, team }: { visualType: string; team: Team }) {
  switch (visualType) {
    case 'demzo_ember':
      return <MagmaCore team={team} />;
    case 'demzo_hellfire':
      return null;
    case 'gk_sword':
      return <SwordCore team={team} />;
    case 'hentopius_ink':
      return <InkSplashCore team={team} />;
    case 'fastboy_bolt':
      return <BoltCore team={team} />;
    case 'fastboy_volt':
      return <VoltCore team={team} />;
    // case 'fastboy_homing': (Homing Ball retired, archived in skillBank.ts)
    //   return <HomingCore team={team} />;
    case 'boar_boulder':
      return <BoulderCore team={team} />;
    case 'boar_poop':
      return <PoopCore team={team} />;
    case 'sun_orb':
      return <SunCore team={team} />;
    case 'sun_orb_burnt':
      return <BurntSunCore team={team} />;
    case 'sun_burnt_shrapnel':
      return <BurntShrapnelCore team={team} />;
    case 'sun_orb_fused':
      return <FusedSunCore team={team} />;
    case 'sun_fused_shrapnel':
      return <FusedShrapnelCore team={team} />;
    case 'fastboy_spark':
      return <SparkCore team={team} />;
    case 'witch_eye':
      return <EyeCore team={team} />;
    case 'witch_hex':
      return <HexBoltCore team={team} />;
    case 'winion_eyeball':
      return <EyeballCore team={team} />;
    case 'skelly_ball':
      return <SkellyBallCore team={team} />;
    case 'cat_hairball':
      return <CatHairballCore />;
    case 'cat_yarn':
      return <YarnCore team={team} colors={CAT_YARNBALL_COLORS} />;
    case 'cat_jingle':
      return <CatJingleBallCore />;
    default:
      return <YarnCore team={team} />;
  }
}

export function ProjectileAura({ visualType, team }: { visualType: string; team: Team }) {
  const c = useMemo(() => teamTint(team), [team]);
  switch (visualType) {
    case 'demzo_ember':
      return team === 0 ? <FlameAura hot="#7dd3fc" glow="#0ea5e9" /> : <FlameAura hot="#ffb347" glow="#ff5a00" />;
    case 'demzo_hellfire':
      return <HellfireWave />;
    case 'gk_sword':
      return null;
    case 'hentopius_ink':
      return <InkSplashTrail />;
    case 'fastboy_bolt':
      return (
        <>
          <GlowShell color="#67e8f9" opacity={0.22} scale={1.3} />
          <SpeedLines color="#fde68a" />
        </>
      );
    case 'fastboy_volt':
      // Volt Ball: a hot gold glow inside a faint electric-blue halo, gold speed lines behind
      return (
        <>
          <GlowShell color="#fde047" opacity={0.34} scale={1.45} />
          <GlowShell color="#7dd3fc" opacity={0.1} scale={1.8} />
          <SpeedLines color="#fef08a" />
        </>
      );
    // Homing Ball retired, archived in skillBank.ts (kept commented, not deleted):
    // case 'fastboy_homing':
    //   return (
    //     <>
    //       <GlowShell color="#fb923c" opacity={0.25} scale={1.35} />
    //       <SpeedLines color="#67e8f9" />
    //     </>
    //   );
    case 'boar_boulder':
      return <Droplets color="#a8906f" count={3} />;
    case 'boar_poop':
      return <StinkAura />;
    case 'sun_orb':
      return (
        <>
          <GlowShell color="#ffe27a" opacity={0.28} scale={1.4} />
          <FlameAura hot="#fff0a8" glow="#ffb000" count={3} />
        </>
      );
    case 'sun_orb_burnt':
      return (
        <>
          {/* Smoldering heat aura bubble with scorched-amber / crimson rim */}
          <GlowShell color="#ea580c" opacity={0.26} scale={1.36} />
          <GlowShell color="#991b1b" opacity={0.14} scale={1.54} />
          <FlameAura hot="#ff6a1a" glow="#dc2626" count={3} />
        </>
      );
    case 'sun_burnt_shrapnel':
      return (
        <>
          <GlowShell color="#ff6a1a" opacity={0.26} scale={1.3} />
          <FlameAura hot="#ffb347" glow="#ea580c" count={2} />
        </>
      );
    case 'sun_orb_fused':
      return (
        <>
          {/* White-hot bloom inside a wide molten halo, with a fuller white-gold flame behind */}
          <GlowShell color="#fff3c4" opacity={0.3} scale={1.46} />
          <GlowShell color="#ff7a1a" opacity={0.16} scale={1.85} />
          <FlameAura hot="#fffbe8" glow="#ffb000" count={4} />
        </>
      );
    case 'sun_fused_shrapnel':
      return (
        <>
          <GlowShell color="#ffe9a8" opacity={0.36} scale={1.5} />
          <FlameAura hot="#fffbe8" glow="#ffb000" count={2} />
        </>
      );
    case 'fastboy_spark':
      return <SpeedLines color="#e0f2fe" />;
    case 'witch_eye':
      return <HexRing color={team === 0 ? '#22d3ee' : '#c084fc'} />;
    case 'witch_hex':
      return (
        <>
          <HexRing color={c.glow} />
          <FlameAura hot="#bbf7d0" glow="#16a34a" count={3} />
        </>
      );
    case 'winion_eyeball':
      return <GlowShell color="#c084fc" opacity={0.18} scale={1.35} />;
    case 'skelly_ball':
      return <GlowShell color="#fef3c7" opacity={0.2} scale={1.32} />;
    case 'cat_hairball':
    case 'cat_yarn':
    case 'cat_jingle':
      return null;
    default:
      return <GlowShell color={c.glow} opacity={0.16} scale={1.22} />;
  }
}
