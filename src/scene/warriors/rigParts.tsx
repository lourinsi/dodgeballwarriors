import { RoundedBox } from '@react-three/drei';
import { DoubleSide } from 'three';
import type { Group } from 'three';
import type { ReactNode, RefObject } from 'react';

/**
 * Small declarative building blocks for the toy-figurine warrior rigs.
 * Materials default to a soft matte "painted vinyl" finish.
 */

export type V3 = [number, number, number];

export interface Paint {
  /** Omit when passing a custom material as children */
  color?: string;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  doubleSide?: boolean;
  flat?: boolean;
}

interface Placement {
  position?: V3;
  rotation?: V3;
  scale?: V3 | number;
  castShadow?: boolean;
}

function Vinyl({
  color = '#ffffff',
  roughness = 0.6,
  metalness = 0.02,
  emissive,
  emissiveIntensity,
  transparent,
  opacity,
  doubleSide,
  flat,
}: Paint) {
  return (
    <meshStandardMaterial
      color={color}
      roughness={roughness}
      metalness={metalness}
      emissive={emissive ?? '#000000'}
      emissiveIntensity={emissive ? (emissiveIntensity ?? 1) : 0}
      transparent={transparent}
      opacity={opacity ?? 1}
      side={doubleSide ? DoubleSide : undefined}
      flatShading={flat}
    />
  );
}

/** Soft woven cloth (scarves, bows, wraps, capes) */
export function Cloth({ color, sheen = '#ffffff', doubleSide }: { color: string; sheen?: string; doubleSide?: boolean }) {
  return (
    <meshPhysicalMaterial
      color={color}
      roughness={0.78}
      sheen={0.7}
      sheenRoughness={0.5}
      sheenColor={sheen}
      side={doubleSide ? DoubleSide : undefined}
    />
  );
}

/** Ellipsoid via scaled sphere */
export function Blob({
  radius = 1,
  segments = 22,
  phi,
  theta,
  position,
  rotation,
  scale,
  castShadow,
  children,
  ...paint
}: Placement &
  Paint & {
    radius?: number;
    segments?: number;
    /** [phiStart, phiLength] partial sphere around Y */
    phi?: [number, number];
    /** [thetaStart, thetaLength] partial sphere from +Y */
    theta?: [number, number];
    children?: ReactNode;
  }) {
  return (
    <mesh position={position} rotation={rotation} scale={scale} castShadow={castShadow}>
      <sphereGeometry
        args={[
          radius,
          segments,
          Math.max(8, Math.round(segments * 0.75)),
          phi?.[0] ?? 0,
          phi?.[1] ?? Math.PI * 2,
          theta?.[0] ?? 0,
          theta?.[1] ?? Math.PI,
        ]}
      />
      {children ?? <Vinyl {...paint} />}
    </mesh>
  );
}

export function Capsule({
  radius,
  length,
  segments = 10,
  position,
  rotation,
  scale,
  castShadow,
  children,
  ...paint
}: Placement & Paint & { radius: number; length: number; segments?: number; children?: ReactNode }) {
  return (
    <mesh position={position} rotation={rotation} scale={scale} castShadow={castShadow}>
      <capsuleGeometry args={[radius, length, 6, segments]} />
      {children ?? <Vinyl {...paint} />}
    </mesh>
  );
}

export function Torus({
  radius,
  tube,
  arc = Math.PI * 2,
  radialSegments = 10,
  tubularSegments = 28,
  position,
  rotation,
  scale,
  castShadow,
  children,
  ...paint
}: Placement &
  Paint & {
    radius: number;
    tube: number;
    arc?: number;
    radialSegments?: number;
    tubularSegments?: number;
    children?: ReactNode;
  }) {
  return (
    <mesh position={position} rotation={rotation} scale={scale} castShadow={castShadow}>
      <torusGeometry args={[radius, tube, radialSegments, tubularSegments, arc]} />
      {children ?? <Vinyl {...paint} />}
    </mesh>
  );
}

export function Cone({
  radius,
  height,
  radialSegments = 14,
  position,
  rotation,
  scale,
  castShadow,
  children,
  ...paint
}: Placement & Paint & { radius: number; height: number; radialSegments?: number; children?: ReactNode }) {
  return (
    <mesh position={position} rotation={rotation} scale={scale} castShadow={castShadow}>
      <coneGeometry args={[radius, height, radialSegments]} />
      {children ?? <Vinyl {...paint} />}
    </mesh>
  );
}

export function Cylinder({
  radiusTop,
  radiusBottom,
  height,
  radialSegments = 16,
  openEnded,
  position,
  rotation,
  scale,
  castShadow,
  children,
  ...paint
}: Placement &
  Paint & {
    radiusTop: number;
    radiusBottom?: number;
    height: number;
    radialSegments?: number;
    openEnded?: boolean;
    children?: ReactNode;
  }) {
  return (
    <mesh position={position} rotation={rotation} scale={scale} castShadow={castShadow}>
      <cylinderGeometry
        args={[radiusTop, radiusBottom ?? radiusTop, height, radialSegments, 1, openEnded]}
      />
      {children ?? <Vinyl {...paint} />}
    </mesh>
  );
}

export function Box({
  size,
  radius = 0.04,
  position,
  rotation,
  scale,
  castShadow,
  children,
  ...paint
}: Placement & Paint & { size: V3; radius?: number; children?: ReactNode }) {
  return (
    <RoundedBox
      args={size}
      radius={Math.min(radius, Math.min(...size) * 0.49)}
      smoothness={3}
      position={position}
      rotation={rotation}
      scale={scale}
      castShadow={castShadow}
    >
      {children ?? <Vinyl {...paint} />}
    </RoundedBox>
  );
}

/** Ice-cream-cone style spike made of stacked frustums bending along one axis */
export function CurvedSpike({
  segments = 4,
  length,
  baseRadius,
  bend,
  position,
  rotation,
  ...paint
}: Placement & Paint & { segments?: number; length: number; baseRadius: number; bend: number }) {
  const segLen = length / segments;
  const build = (i: number): ReactNode => {
    if (i >= segments) return null;
    const r0 = baseRadius * (1 - i / segments);
    const r1 = i === segments - 1 ? 0.002 : baseRadius * (1 - (i + 1) / segments);
    return (
      <group position={[0, i === 0 ? 0 : segLen, 0]} rotation={[0, 0, i === 0 ? 0 : bend]}>
        <Cylinder
          radiusTop={r1}
          radiusBottom={r0}
          height={segLen * 1.04}
          radialSegments={10}
          position={[0, segLen / 2, 0]}
          {...paint}
        />
        {build(i + 1)}
      </group>
    );
  };
  return (
    <group position={position} rotation={rotation}>
      {build(0)}
    </group>
  );
}

/**
 * Nested chain of joints (tails, tentacles, scarf ribbons). Each joint group is
 * written into `chainRef` so rigs can animate joint rotations per frame.
 */
export function Chain({
  count,
  chainRef,
  joint,
  render,
  position,
  rotation,
}: {
  count: number;
  chainRef?: RefObject<(Group | null)[]>;
  joint: (i: number) => { position: V3; rotation?: V3 };
  render: (i: number) => ReactNode;
  position?: V3;
  rotation?: V3;
}) {
  const build = (i: number): ReactNode => {
    if (i >= count) return null;
    const j = joint(i);
    return (
      <group
        ref={(el) => {
          if (chainRef?.current) chainRef.current[i] = el;
        }}
        position={j.position}
        rotation={j.rotation}
      >
        {render(i)}
        {build(i + 1)}
      </group>
    );
  };
  return (
    <group position={position} rotation={rotation}>
      {build(0)}
    </group>
  );
}

/**
 * Big glossy cartoon eye: dark lens, colored iris, twin highlights and
 * optional lashes flicking toward `lashSide` (+1 = +X, -1 = -X).
 */
export function GlossyEye({
  size = 0.08,
  iris = '#c9851d',
  stretchY = 1.2,
  lashSide,
  lashColor = '#1b1420',
  position,
  rotation,
}: {
  size?: number;
  iris?: string;
  stretchY?: number;
  lashSide?: 1 | -1;
  lashColor?: string;
  position?: V3;
  rotation?: V3;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh scale={[size, size * stretchY, size * 0.55]}>
        <sphereGeometry args={[1, 20, 16]} />
        <meshPhysicalMaterial color="#120d18" roughness={0.12} clearcoat={1} clearcoatRoughness={0.05} />
      </mesh>
      <mesh position={[0, -size * 0.28, size * 0.36]} scale={[size * 0.74, size * 0.66 * stretchY, size * 0.22]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial color={iris} roughness={0.3} emissive={iris} emissiveIntensity={0.25} />
      </mesh>
      <mesh position={[0, -size * 0.2, size * 0.46]} scale={[size * 0.4, size * 0.42 * stretchY, size * 0.12]}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial color="#0b0710" roughness={0.2} />
      </mesh>
      <mesh position={[size * 0.32, size * 0.42, size * 0.5]}>
        <sphereGeometry args={[size * 0.3, 10, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={[-size * 0.3, -size * 0.5, size * 0.48]}>
        <sphereGeometry args={[size * 0.13, 8, 6]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {lashSide !== undefined &&
        [0, 1, 2].map((i) => (
          <Capsule
            key={i}
            radius={size * 0.09}
            length={size * (0.55 - i * 0.08)}
            position={[
              lashSide * size * (0.55 + i * 0.22),
              size * stretchY * (0.92 - i * 0.28),
              size * 0.2,
            ]}
            rotation={[0, 0, -lashSide * (0.9 + i * 0.35)]}
            color={lashColor}
            roughness={0.4}
          />
        ))}
    </group>
  );
}

/** Closed happy/wink eye: a thick downward arc with lashes at the outer end */
export function WinkEye({
  width = 0.075,
  thickness = 0.017,
  lashSide = 1,
  color = '#1b1420',
  position,
  rotation,
}: {
  width?: number;
  thickness?: number;
  lashSide?: 1 | -1;
  color?: string;
  position?: V3;
  rotation?: V3;
}) {
  return (
    <group position={position} rotation={rotation}>
      <Torus radius={width} tube={thickness} arc={Math.PI} rotation={[0, 0, Math.PI]} color={color} roughness={0.4} tubularSegments={20} radialSegments={8} />
      {[0, 1].map((i) => (
        <Capsule
          key={i}
          radius={thickness * 0.55}
          length={width * 0.38}
          position={[lashSide * width * (1.05 + i * 0.12), -width * (0.05 + i * 0.28), 0]}
          rotation={[0, 0, lashSide * (1.9 + i * 0.4)]}
          color={color}
          roughness={0.4}
        />
      ))}
    </group>
  );
}

/** ">" or "<" squeezed-shut hurt eye */
export function SquintEye({
  size = 0.07,
  side = 1,
  color = '#1b1420',
  position,
}: {
  size?: number;
  side?: 1 | -1;
  color?: string;
  position?: V3;
}) {
  return (
    <group position={position}>
      <Capsule radius={size * 0.2} length={size * 0.9} position={[0, size * 0.28, 0]} rotation={[0, 0, side * 1.05]} color={color} />
      <Capsule radius={size * 0.2} length={size * 0.9} position={[0, -size * 0.28, 0]} rotation={[0, 0, -side * 1.05]} color={color} />
    </group>
  );
}

/** "X" knocked-out eye */
export function KoEye({ size = 0.07, color = '#1b1420', position }: { size?: number; color?: string; position?: V3 }) {
  return (
    <group position={position}>
      <Capsule radius={size * 0.2} length={size * 1.2} rotation={[0, 0, Math.PI / 4]} color={color} />
      <Capsule radius={size * 0.2} length={size * 1.2} rotation={[0, 0, -Math.PI / 4]} color={color} />
    </group>
  );
}

/** Brawler bandage wrap around a limb (Y-axis aligned) */
export function Wrap({
  radius,
  length,
  color,
  position,
  rotation,
}: {
  radius: number;
  length: number;
  color: string;
  position?: V3;
  rotation?: V3;
}) {
  const bands = Math.max(2, Math.round(length / (radius * 0.9)));
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow>
        <cylinderGeometry args={[radius, radius * 1.04, length, 16]} />
        <Cloth color={color} />
      </mesh>
      {Array.from({ length: bands }).map((_, i) => (
        <mesh
          key={i}
          position={[0, -length / 2 + ((i + 0.5) / bands) * length, 0]}
          rotation={[Math.PI / 2 + 0.28, 0, 0]}
        >
          <torusGeometry args={[radius * 1.04, radius * 0.16, 6, 20]} />
          <Cloth color={color} />
        </mesh>
      ))}
    </group>
  );
}

/** Pink toe-bean pads on a paw palm facing +Z */
export function PawBeans({ size = 0.05, position, rotation }: { size?: number; position?: V3; rotation?: V3 }) {
  return (
    <group position={position} rotation={rotation}>
      <Blob radius={size} scale={[1.1, 0.85, 0.45]} color="#ff8fa6" roughness={0.45} />
      {[-1, 0, 1].map((i) => (
        <Blob
          key={i}
          radius={size * 0.42}
          position={[i * size * 0.78, size * (1.05 - Math.abs(i) * 0.2), 0]}
          scale={[1, 1, 0.5]}
          color="#ff8fa6"
          roughness={0.45}
        />
      ))}
    </group>
  );
}
