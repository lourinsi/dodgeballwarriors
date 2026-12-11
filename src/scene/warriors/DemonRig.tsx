import { useCallback, useMemo, useRef } from 'react';
import { Shape, type Group } from 'three';
import { getTeamPalette } from '../../engine/constants';
import type { GameSimulation } from '../../engine/simulation';
import type { Team } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, useRigRefs, type RigAnimContext } from './rigKit';
import {
  Blob,
  Box,
  Capsule,
  Chain,
  Cloth,
  Cone,
  Cylinder,
  KoEye,
  SquintEye,
  Torus,
  Wrap,
} from './rigParts';

const SKIN = '#d8333a';
const SKIN_DARK = '#9b1c24';
const BELLY = '#ef6b5b';
const LEATHER = '#2b2230';
const IRON = '#4b4552';
const CLAW = '#2a1518';
const MEMBRANE = '#7f1d1d';
const TONGUE = '#9b5cf6';
const EYE_GLOW = '#ffd23f';

/** Glowing curved horn: charcoal base fading to an ember tip */
function Horn({ side }: { side: 1 | -1 }) {
  const seg = 0.075;
  const radii = [0.062, 0.05, 0.038, 0.024, 0.004];
  const paint = [
    { color: '#2b1a1a' },
    { color: '#3a1d17' },
    { color: '#c2410c', emissive: '#ff5a00', emissiveIntensity: 0.6 },
    { color: '#ffb347', emissive: '#ff8a00', emissiveIntensity: 1.6 },
  ];
  return (
    <Chain
      count={4}
      position={[side * 0.2, 0.22, 0.02]}
      rotation={[-0.15, 0, -side * 0.75]}
      joint={(i) => ({ position: [0, i === 0 ? 0 : seg, 0], rotation: [-0.08, 0, i === 0 ? 0 : side * 0.42] })}
      render={(i) => (
        <Cylinder
          radiusTop={radii[i + 1]}
          radiusBottom={radii[i]}
          height={seg * 1.08}
          radialSegments={12}
          position={[0, seg / 2, 0]}
          roughness={0.45}
          castShadow={i < 2}
          {...paint[i]}
        />
      )}
    />
  );
}

/**
 * Feisty crimson imp brawler: glowing curved horns, slit-pupil glowing eyes,
 * fanged cheeky grin with purple tongue, bat wings, spade tail, charcoal
 * harness with a spiked pauldron, team sash and wraps, magma dodgeball.
 */
export function DemonRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const palette = getTeamPalette(team);
  const cloth = palette.primary;
  const clothDark = palette.dark;

  const wingLRef = useRef<Group>(null);
  const wingRRef = useRef<Group>(null);
  const tailChainRef = useRef<(Group | null)[]>([]);
  const sashRef = useRef<Group>(null);

  const wingShape = useMemo(() => {
    const s = new Shape();
    s.moveTo(0, 0);
    s.lineTo(0.07, 0.15);
    s.lineTo(0.4, 0.33);
    s.quadraticCurveTo(0.35, 0.18, 0.39, 0.05);
    s.quadraticCurveTo(0.3, 0.1, 0.25, -0.03);
    s.quadraticCurveTo(0.16, 0.05, 0.1, -0.08);
    s.quadraticCurveTo(0.06, 0.0, 0, 0);
    return s;
  }, []);
  const wingExtrude = useMemo(
    () => ({ depth: 0.014, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 }),
    [],
  );

  const animate = useCallback((ctx: RigAnimContext) => {
    const { t, airborne, taunting, speedNorm, isKo } = ctx;
    const flapSpeed = airborne ? 22 : taunting ? 16 : 5 + speedNorm * 6;
    const flapAmp = isKo ? 0 : airborne ? 0.55 : taunting ? 0.4 : 0.14 + speedNorm * 0.15;
    const flap = Math.sin(t * flapSpeed) * flapAmp;
    if (wingLRef.current) wingLRef.current.rotation.y = 0.55 + flap;
    if (wingRRef.current) wingRRef.current.rotation.y = -0.55 - flap;

    const tail = tailChainRef.current;
    for (let i = 0; i < tail.length; i++) {
      const seg = tail[i];
      if (!seg) continue;
      seg.rotation.z = Math.sin(t * 4.5 - i * 0.7) * (0.18 + speedNorm * 0.12);
      seg.rotation.x = 0.22 + Math.cos(t * 3 - i * 0.5) * 0.05;
    }
    if (sashRef.current) {
      sashRef.current.rotation.x = 0.15 + Math.sin(t * 8) * (0.08 + speedNorm * 0.15);
    }
  }, []);

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} animate={animate}>
      {/* ===================== LEGS ===================== */}
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.14, 0.33, 0]}>
          <Capsule radius={0.095} length={0.1} position={[0, -0.09, 0]} color={SKIN} castShadow />
          <Wrap radius={0.08} length={0.06} color={cloth} position={[0, -0.2, 0]} />
          <Blob radius={1} position={[0, -0.26, 0.05]} scale={[0.11, 0.075, 0.16]} color={SKIN} castShadow />
          {[-1, 0, 1].map((toe) => (
            <Cone
              key={toe}
              radius={0.022}
              height={0.07}
              position={[toe * 0.05, -0.27, 0.2]}
              rotation={[Math.PI / 2 + 0.3, 0, 0]}
              color={CLAW}
              roughness={0.35}
            />
          ))}
        </group>
      ))}

      {/* ===================== TORSO ===================== */}
      <Blob radius={1} position={[0, 0.55, 0]} scale={[0.29, 0.32, 0.26]} color={SKIN} castShadow />
      <Blob radius={1.012} position={[0, 0.55, 0]} scale={[0.29, 0.32, 0.26]} phi={[0.9, 1.35]} theta={[0.7, 1.5]} color={BELLY} />
      {/* Belly abs lines */}
      {[0, 1].map((i) => (
        <Capsule key={i} radius={0.007} length={0.08} position={[0, 0.56 - i * 0.08, 0.262]} rotation={[0, 0, Math.PI / 2]} color={SKIN_DARK} />
      ))}
      {/* Brawler shorts */}
      <Blob radius={1.02} position={[0, 0.55, 0]} scale={[0.29, 0.32, 0.26]} theta={[2.05, Math.PI - 2.05]} color={LEATHER} roughness={0.7} />
      {/* Team sash belt with fluttering tails */}
      <group position={[0, 0.37, 0]} scale={[0.255, 1, 0.23]}>
        <Torus radius={1} tube={0.05} rotation={[Math.PI / 2, 0, 0]} tubularSegments={32}>
          <Cloth color={cloth} />
        </Torus>
      </group>
      <Blob radius={0.05} position={[-0.17, 0.37, 0.17]}>
        <Cloth color={clothDark} />
      </Blob>
      <group ref={sashRef} position={[-0.17, 0.35, 0.18]}>
        {([-1, 1] as const).map((s) => (
          <Box key={s} size={[0.05, 0.16, 0.02]} radius={0.008} position={[s * 0.03, -0.08, 0]} rotation={[0, 0, s * 0.2]}>
            <Cloth color={cloth} />
          </Box>
        ))}
      </group>

      {/* Crossing leather bandoliers wrapped around the torso, with a center rivet */}
      {([-1, 1] as const).map((s) => (
        <group key={s} position={[0, 0.55, 0]} scale={[0.3, 0.33, 0.27]}>
          <group rotation={[0, 0, s * 0.62]}>
            <Torus radius={1.035} tube={0.075} rotation={[0, Math.PI / 2, 0]} color={LEATHER} roughness={0.6} radialSegments={6} tubularSegments={36} />
          </group>
        </group>
      ))}
      <Blob radius={0.032} position={[0, 0.555, 0.272]} scale={[1, 1, 0.6]} color="#d9d3de" metalness={0.85} roughness={0.25} />
      {/* Spiked pauldron on the off-hand shoulder */}
      <group position={[-0.27, 0.78, 0]} rotation={[0, 0, 0.5]}>
        <Blob radius={0.13} scale={[1, 0.62, 1]} theta={[0, 1.6]} color={IRON} metalness={0.75} roughness={0.35} castShadow />
        {[-1, 0, 1].map((i) => (
          <Cone key={i} radius={0.03} height={0.1} position={[i * 0.06, 0.07, 0]} rotation={[0, 0, -i * 0.3]} color="#d6d0dc" metalness={0.85} roughness={0.25} />
        ))}
      </group>

      {/* ===================== WINGS ===================== */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * 0.08, 0.8, -0.2]}>
          <group ref={side === 1 ? wingRRef : wingLRef} rotation={[0, side === 1 ? -0.55 : 0.55, 0]}>
            <group scale={[side * 1.3, 1.3, 1.3]} rotation={[0.2, 0, 0]}>
              <mesh castShadow>
                <extrudeGeometry args={[wingShape, wingExtrude]} />
                <meshStandardMaterial color={MEMBRANE} roughness={0.55} emissive="#3d0707" emissiveIntensity={0.3} />
              </mesh>
              <Capsule radius={0.016} length={0.42} position={[0.2, 0.165, 0.01]} rotation={[0, 0, -1.07]} color={SKIN_DARK} />
              <Capsule radius={0.012} length={0.3} position={[0.18, 0.04, 0.01]} rotation={[0, 0, -1.4]} color={SKIN_DARK} />
            </group>
          </group>
        </group>
      ))}

      {/* ===================== SPADE TAIL ===================== */}
      <group ref={refs.tail} position={[0, 0.36, -0.22]} rotation={[-1.1, 0, 0]}>
        <Chain
          count={6}
          chainRef={tailChainRef}
          joint={(i) => ({ position: [0, i === 0 ? 0 : 0.085, 0], rotation: [0.22, 0, 0] })}
          render={(i) => (
            <>
              <Capsule radius={0.032 - i * 0.002} length={0.06} position={[0, 0.04, 0]} color={SKIN} castShadow={i < 2} />
              {i === 5 && (
                <mesh position={[0, 0.13, 0]} scale={[1, 1.3, 0.35]}>
                  <octahedronGeometry args={[0.075, 0]} />
                  <meshStandardMaterial color={SKIN_DARK} emissive="#ff4d00" emissiveIntensity={0.35} roughness={0.4} flatShading />
                </mesh>
              )}
            </>
          )}
        />
      </group>

      {/* ===================== ARMS ===================== */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={side === 1 ? refs.armR : refs.armL}
          position={[side * 0.3, 0.75, 0]}
          rotation={[-0.15, 0, side * 0.28]}
        >
          <Capsule radius={0.08} length={0.11} position={[0, -0.11, 0]} color={SKIN} castShadow />
          <Wrap radius={0.084} length={0.09} color={cloth} position={[0, -0.22, 0]} />
          <Blob radius={0.09} position={[0, -0.32, 0.01]} color={SKIN} castShadow />
          {[-1, 0, 1].map((c) => (
            <Cone
              key={c}
              radius={0.018}
              height={0.06}
              position={[c * 0.04, -0.37, 0.07]}
              rotation={[Math.PI / 2 + 0.6, 0, 0]}
              color={CLAW}
              roughness={0.35}
            />
          ))}
          {side === 1 && (
            <group ref={refs.heldBall} position={[0.04, -0.39, 0.15]} scale={0.43}>
              <ProjectileCore visualType="demon_magma" team={team} />
            </group>
          )}
        </group>
      ))}

      {/* ===================== HEAD ===================== */}
      <group ref={refs.head} position={[0, 1.1, 0.02]}>
        <Blob radius={0.35} segments={30} scale={[1.08, 0.97, 1]} color={SKIN} castShadow />
        {/* Darker widow's peak cap */}
        <Blob radius={0.356} segments={30} scale={[1.08, 0.97, 1]} phi={[3.4, 2.8]} theta={[0, 1.2]} color={SKIN_DARK} />
        <Horn side={-1} />
        <Horn side={1} />

        {/* Pointy imp ears */}
        {([-1, 1] as const).map((side) => (
          <group key={side} ref={side === -1 ? refs.earL : refs.earR} position={[side * 0.36, 0.02, 0]} rotation={[0, 0, side * -1.2]}>
            <Cone radius={0.075} height={0.24} radialSegments={12} position={[0, 0.11, 0]} scale={[1, 1, 0.45]} color={SKIN} castShadow />
            <Cone radius={0.04} height={0.15} radialSegments={10} position={[0, 0.09, 0.022]} scale={[1, 1, 0.3]} color={SKIN_DARK} />
          </group>
        ))}

        {/* Snub nose */}
        <Blob radius={0.045} position={[0, -0.04, 0.34]} scale={[1.2, 0.8, 0.8]} color={SKIN_DARK} />

        {/* Normal: angry brows, glowing slit eyes (one squinting), fanged grin, purple blep */}
        <group ref={refs.face}>
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * 0.135, 0.04, 0.29]} rotation={[0, side * 0.28, 0]}>
              <Blob radius={0.075} scale={[1, side === 1 ? 0.7 : 1.05, 0.5]} color={EYE_GLOW} emissive="#ffb000" emissiveIntensity={0.8} roughness={0.25} />
              <Capsule radius={0.014} length={side === 1 ? 0.04 : 0.07} position={[0, 0, 0.035]} color="#1a0a0a" />
              <Blob radius={0.016} position={[0.025, 0.03, 0.04]} color="#ffffff" emissive="#ffffff" emissiveIntensity={1} />
              <Capsule
                radius={0.02}
                length={0.12}
                position={[0, side === 1 ? 0.075 : 0.095, 0.02]}
                rotation={[0, 0, Math.PI / 2 + side * (side === 1 ? 0.35 : 0.2)]}
                color="#3a0a10"
              />
            </group>
          ))}
          <Blob radius={0.1} position={[0, -0.13, 0.3]} scale={[1.25, 0.5, 0.45]} color="#3a0a12" />
          {([-1, 1] as const).map((side) => (
            <Cone key={side} radius={0.022} height={0.06} position={[side * 0.07, -0.12, 0.335]} rotation={[Math.PI, 0, 0]} color="#fffaf0" roughness={0.3} />
          ))}
          <Cone radius={0.016} height={0.045} position={[0.03, -0.165, 0.33]} color="#fffaf0" roughness={0.3} />
          <group position={[-0.04, -0.17, 0.33]} rotation={[0.6, 0, 0.25]}>
            <Capsule radius={0.03} length={0.04} scale={[1.2, 1, 0.5]} color={TONGUE} roughness={0.35} />
          </group>
        </group>

        <group ref={refs.faceHurt} visible={false}>
          <SquintEye side={1} position={[-0.135, 0.04, 0.32]} />
          <SquintEye side={-1} position={[0.135, 0.04, 0.32]} />
          <Blob radius={0.05} position={[0, -0.13, 0.32]} scale={[1, 0.9, 0.4]} color="#3a0a12" />
        </group>

        <group ref={refs.faceKo} visible={false}>
          <KoEye position={[-0.135, 0.04, 0.32]} />
          <KoEye position={[0.135, 0.04, 0.32]} />
          <group position={[0.02, -0.15, 0.33]} rotation={[0.9, 0, -0.2]}>
            <Capsule radius={0.035} length={0.06} scale={[1.2, 1, 0.5]} color={TONGUE} />
          </group>
        </group>
      </group>
    </WarriorShell>
  );
}
