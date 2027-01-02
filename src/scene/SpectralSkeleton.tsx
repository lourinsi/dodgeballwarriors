import { useEffect, useMemo } from 'react';
import { AdditiveBlending, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { SPECTRAL_GEO, type SpectralSkeletonSink } from './requiemBoostDraw';
import {
  REQUIEM_BOOST_COLOR,
  REQUIEM_BOOST_HOT_COLOR,
  SPECTRAL_ARM_REACH,
  SPECTRAL_SHOULDER_Y,
} from './requiemBoostVisuals';

/** Its translucent bone: pale cyan, lit from within by Requiem's teal */
const SPECTRAL_BONE = '#a5f3fc';

/**
 * A translucent, glowing cyan-teal spectral skeleton (Skelly Belly's Requiem shoving a boosted shot
 * along; see requiemBoostVisuals): model units facing +Z with its origin at the hip, about 1.1 units
 * from foot to skull top, with a wisp of ghost-smoke streaming off behind. Hidden until
 * drawSpectralSkeleton places, poses and fades it; each joint and material goes to `onPart`.
 */
export function SpectralSkeleton({ onPart }: { onPart: SpectralSkeletonSink }) {
  // Its own materials (it fades on its own), shared by all its bones
  const mats = useMemo(
    () => ({
      bone: new MeshStandardMaterial({
        color: SPECTRAL_BONE,
        emissive: REQUIEM_BOOST_COLOR,
        emissiveIntensity: 0.75,
        roughness: 0.4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
      glow: new MeshBasicMaterial({
        color: REQUIEM_BOOST_HOT_COLOR,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
      wisp: new MeshBasicMaterial({
        color: REQUIEM_BOOST_COLOR,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    }),
    [],
  );
  useEffect(
    () => () => {
      mats.bone.dispose();
      mats.glow.dispose();
      mats.wisp.dispose();
    },
    [mats],
  );
  const g = SPECTRAL_GEO;
  return (
    <group
      ref={(el) => {
        onPart('root', el);
        onPart('boneMat', el ? mats.bone : null);
        onPart('glowMat', el ? mats.glow : null);
        onPart('wispMat', el ? mats.wisp : null);
      }}
      visible={false}
    >
      <group
        ref={(el) => {
          onPart('body', el);
        }}
      >
        {/* Ghost-smoke streaming off behind the pelvis (the cone's tip turned back) */}
        <mesh
          ref={(el) => {
            onPart('tail', el);
          }}
          geometry={g.tail}
          material={mats.wisp}
          position={[0, -0.02, -0.26]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
        <mesh geometry={g.pelvis} material={mats.bone} scale={[1.35, 0.7, 0.95]} />
        <mesh geometry={g.spine} material={mats.bone} position={[0, 0.19, -0.01]} />
        {[0.23, 0.3, 0.36].map((y, i) => (
          <mesh
            key={i}
            geometry={g.ribs[i]}
            material={mats.bone}
            position={[0, y, 0.01]}
            rotation={[Math.PI / 2 + 0.1, 0, 0]}
            scale={[1.05, 0.85, 1]}
          />
        ))}
        {([-1, 1] as const).map((side) => (
          <group
            key={`arm-${side}`}
            ref={(el) => {
              if (side === -1) onPart('armL', el);
              else onPart('armR', el);
            }}
            position={[side * 0.13, SPECTRAL_SHOULDER_Y, 0]}
          >
            <mesh geometry={g.arm} material={mats.bone} position={[0, -0.11, 0]} />
            <mesh geometry={g.hand} material={mats.bone} position={[0, -SPECTRAL_ARM_REACH, 0]} />
          </group>
        ))}
        {([-1, 1] as const).map((side) => (
          <group
            key={`leg-${side}`}
            ref={(el) => {
              if (side === -1) onPart('legL', el);
              else onPart('legR', el);
            }}
            position={[side * 0.06, -0.03, 0]}
          >
            <mesh geometry={g.leg} material={mats.bone} position={[0, -0.13, 0]} />
            <mesh geometry={g.foot} material={mats.bone} position={[0, -0.26, 0.03]} scale={[0.9, 0.7, 1.4]} />
          </group>
        ))}
        <group
          ref={(el) => {
            onPart('head', el);
          }}
          position={[0, 0.45, 0.02]}
        >
          <mesh geometry={g.skull} material={mats.bone} position={[0, 0.12, 0]} scale={[1.05, 0.98, 0.96]} />
          <mesh geometry={g.jaw} material={mats.bone} position={[0, 0.01, 0.06]} scale={[0.8, 0.5, 0.7]} />
          {/* Glowing eye fire */}
          {([-1, 1] as const).map((side) => (
            <mesh key={side} geometry={g.eye} material={mats.glow} position={[side * 0.062, 0.12, 0.15]} />
          ))}
        </group>
      </group>
    </group>
  );
}
