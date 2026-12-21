import { useCallback, useRef } from 'react';
import type { Group } from 'three';
import { getTeamPalette } from '../../engine/constants';
import type { GameSimulation } from '../../engine/simulation';
import type { Team } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, ultPart, useRigRefs, useUltParts, type RigAnimContext, type UltSignalStyle } from './rigKit';
import {
  Blob,
  Box,
  Capsule,
  Chain,
  Cloth,
  Cone,
  GlossyEye,
  KoEye,
  PawBeans,
  SquintEye,
  Torus,
  WinkEye,
  Wrap,
  type V3,
} from './rigParts';

const WHITE = '#fbf4ea';
const ORANGE = '#ee9440';
const BROWN = '#6f4a38';
const EAR_PINK = '#ff9db0';
const NOSE_PINK = '#ff8aa0';
const TONGUE = '#ff7593';
const GOLD = '#e9b949';
const INK = '#1b1420';

// Torso ellipsoid (center y + radii) shared by vest, belt and trims
const TORSO_Y = 0.56;
const TORSO: V3 = [0.3, 0.33, 0.27];
const VEST: V3 = [0.318, 0.345, 0.288];
const VEST_GAP = 0.9;
const VEST_THETA: [number, number] = [0.5, 1.45];

/** Gold piping along one vertical vest opening edge (phi = edge angle) */
function VestEdgeTrim({ phi }: { phi: number }) {
  return (
    <group position={[0, TORSO_Y, 0]} scale={VEST}>
      <group rotation={[0, Math.PI + phi, 0]}>
        <Torus
          radius={1.01}
          tube={0.065}
          arc={VEST_THETA[1]}
          rotation={[0, 0, Math.PI / 2 - (VEST_THETA[0] + VEST_THETA[1])]}
          color={GOLD}
          metalness={0.65}
          roughness={0.3}
          tubularSegments={18}
          radialSegments={6}
        />
      </group>
    </group>
  );
}

/** E ready: ear tips and tail tip glow golden-amber, paw-sparkle motes */
const CAT_ULT: UltSignalStyle = { glow: '#ffb020', tint: '#ffd166', tintMix: 0.45, glowIntensity: 1.4, ring: '#fbbf24', spark: '#fde68a', motion: 'orbit', height: 1.45 };

/**
 * Flagship cheeky calico Cat brawler (reference: winking, tongue-out "blep",
 * ear bow, flowing scarf, gold-trim brawler vest, bandage wraps, yarn ball).
 */

export function CatRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const ultParts = useUltParts();
  const palette = getTeamPalette(team);
  const cloth = palette.primary;
  const clothDark = palette.dark;
  const vest = team === 0 ? '#2c58c7' : '#7f1832';
  const belt = team === 0 ? '#34497a' : '#4b2626';

  const openEyeRef = useRef<Group>(null);
  const scarfARef = useRef<(Group | null)[]>([]);
  const scarfBRef = useRef<(Group | null)[]>([]);
  const tailChainRef = useRef<(Group | null)[]>([]);
  const bowTailsRef = useRef<Group>(null);

  const animate = useCallback((ctx: RigAnimContext) => {
    const { t, speedNorm, airborne, taunting } = ctx;

    // Occasional blink of the open eye
    const eye = openEyeRef.current;
    if (eye) {
      const cycle = (t + 1.3) % 3.4;
      eye.scale.y = cycle < 0.12 ? Math.max(0.12, Math.abs(cycle - 0.06) / 0.06) : 1;
    }

    // Scarf tails flutter harder with speed / in the air
    const flutter = 0.12 + speedNorm * 0.25 + (airborne ? 0.3 : 0) + (taunting ? 0.2 : 0);
    for (const [chain, phase] of [
      [scarfARef.current, 0],
      [scarfBRef.current, 1.4],
    ] as const) {
      for (let i = 0; i < chain.length; i++) {
        const seg = chain[i];
        if (!seg) continue;
        // Streamers extend along local +Z; flutter in the horizontal plane and droop a bit
        seg.rotation.y = (i === 0 ? 0 : 0.18) + Math.sin(t * 9 - i * 0.9 + phase) * flutter * 0.7;
        seg.rotation.x = (i === 0 ? 0.25 : 0.1) + Math.sin(t * 7 - i * 0.7 + phase) * flutter * 0.35;
      }
    }

    // Tail curls through its joints
    const tail = tailChainRef.current;
    for (let i = 0; i < tail.length; i++) {
      const seg = tail[i];
      if (!seg) continue;
      seg.rotation.x = 0.32 + Math.sin(t * 3 - i * 0.6) * 0.06;
      seg.rotation.z = Math.sin(t * 4.2 - i * 0.8) * (0.12 + speedNorm * 0.1);
    }

    if (bowTailsRef.current) {
      bowTailsRef.current.rotation.x = Math.sin(t * 6) * 0.15 + (airborne ? 0.4 : 0);
    }
  }, []);

  // Twin scarf streamers flowing out from the side of the neck and back
  const scarfTail = (chainRef: typeof scarfARef, lift: number) => (
    <Chain
      count={4}
      chainRef={chainRef}
      position={[0.22, 0.83 + lift, -0.08]}
      rotation={[0, -2.2 + lift * 2, 0]}
      joint={(i) => ({ position: [0, 0, i === 0 ? 0 : 0.15] })}
      render={(i) => (
        <mesh position={[0, 0, 0.075]} castShadow={i < 2}>
          <boxGeometry args={[0.025, 0.13 - i * 0.015, 0.17]} />
          <Cloth color={i % 2 === 0 ? cloth : clothDark} doubleSide />
        </mesh>
      )}
    />
  );

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} animate={animate} ultSignal={CAT_ULT} ultParts={ultParts}>
      {/* ===================== LEGS (hip pivots) ===================== */}
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.14, 0.33, 0]}>
          <Capsule radius={0.1} length={0.1} position={[0, -0.09, 0]} color={side === -1 ? WHITE : WHITE} castShadow />
          {side === 1 && <Blob radius={0.07} position={[0.05, -0.06, -0.04]} scale={[1, 1.3, 1]} color={ORANGE} />}
          <Wrap radius={0.085} length={0.07} color={cloth} position={[0, -0.2, 0.01]} />
          <Blob radius={1} position={[0, -0.26, 0.05]} scale={[0.115, 0.08, 0.17]} color={WHITE} castShadow />
          {[-1, 0, 1].map((toe) => (
            <Blob key={toe} radius={0.03} position={[toe * 0.045, -0.27, 0.2]} color={WHITE} />
          ))}
        </group>
      ))}

      {/* ===================== TORSO ===================== */}
      <Blob radius={1} position={[0, TORSO_Y, 0]} scale={TORSO} color={WHITE} castShadow />
      {/* Calico back + side patches */}
      <Blob
        radius={1.012}
        position={[0, TORSO_Y, 0]}
        scale={TORSO}
        phi={[3.7, 2.0]}
        theta={[0.3, 1.5]}
        color={ORANGE}
      />
      <Blob
        radius={1.02}
        position={[0, TORSO_Y, 0]}
        scale={TORSO}
        phi={[-0.4, 0.9]}
        theta={[1.6, 0.9]}
        color={BROWN}
      />
      {/* Soft fluffy chest tuft */}
      {[-1, 0, 1].map((i) => (
        <Blob
          key={i}
          radius={0.045}
          position={[i * 0.04, 0.68 - Math.abs(i) * 0.02, 0.245]}
          rotation={[0, 0, i * 0.5]}
          scale={[0.8, 1.5, 0.6]}
          color={WHITE}
        />
      ))}

      {/* Open brawler vest with gold piping and paw emblem */}
      <Blob
        radius={1}
        position={[0, TORSO_Y, 0]}
        scale={VEST}
        phi={[Math.PI / 2 + VEST_GAP / 2, Math.PI * 2 - VEST_GAP]}
        theta={VEST_THETA}
        color={vest}
        roughness={0.55}
        doubleSide
        castShadow
      />
      <VestEdgeTrim phi={Math.PI / 2 + VEST_GAP / 2} />
      <VestEdgeTrim phi={Math.PI / 2 - VEST_GAP / 2} />
      <group position={[0, TORSO_Y, 0]} scale={VEST}>
        <Torus
          radius={Math.sin(VEST_THETA[0] + VEST_THETA[1]) * 1.01}
          tube={0.06}
          arc={Math.PI * 2 - VEST_GAP}
          position={[0, Math.cos(VEST_THETA[0] + VEST_THETA[1]), 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2 + VEST_GAP / 2]}
          color={GOLD}
          metalness={0.65}
          roughness={0.3}
          radialSegments={6}
        />
      </group>
      {/* Shoulder armholes trim */}
      {([-1, 1] as const).map((side) => (
        <Torus
          key={side}
          radius={0.09}
          tube={0.018}
          position={[side * 0.25, 0.75, 0]}
          rotation={[0, Math.PI / 2, 0]}
          color={GOLD}
          metalness={0.65}
          roughness={0.3}
        />
      ))}
      <group position={[0.19, 0.72, 0.195]} rotation={[-0.2, 0.8, 0]}>
        <Blob radius={0.04} scale={[1.1, 0.9, 0.35]} color={GOLD} metalness={0.7} roughness={0.25} />
        {[-1, 0, 1].map((i) => (
          <Blob
            key={i}
            radius={0.016}
            position={[i * 0.03, 0.045 - Math.abs(i) * 0.008, 0]}
            scale={[1, 1, 0.5]}
            color={GOLD}
            metalness={0.7}
            roughness={0.25}
          />
        ))}
      </group>

      {/* Belt, buckle and side pouch */}
      <group position={[0, 0.36, 0]} scale={[0.25, 1, 0.228]}>
        <Torus radius={1} tube={0.045} rotation={[Math.PI / 2, 0, 0]} color={belt} roughness={0.55} radialSegments={8} tubularSegments={32} />
      </group>
      <Box size={[0.1, 0.075, 0.03]} radius={0.012} position={[0, 0.36, 0.228]} color={GOLD} metalness={0.7} roughness={0.25} />
      <Box size={[0.05, 0.035, 0.035]} radius={0.008} position={[0, 0.36, 0.235]} color={belt} />
      <Box size={[0.09, 0.1, 0.06]} radius={0.02} position={[-0.2, 0.33, 0.1]} rotation={[0, -0.6, 0]} color={belt} castShadow />

      {/* ===================== SCARF ===================== */}
      <Torus radius={0.215} tube={0.088} position={[0, 0.83, 0.01]} rotation={[Math.PI / 2 - 0.16, 0, 0]} castShadow>
        <Cloth color={cloth} />
      </Torus>
      <Blob radius={0.08} position={[0.13, 0.79, 0.21]} scale={[1, 0.85, 0.8]}>
        <Cloth color={clothDark} />
      </Blob>
      {/* Knot lobe hanging off the side of the scarf */}
      <Blob radius={0.06} position={[0.2, 0.74, 0.17]} rotation={[0, 0, -0.5]} scale={[0.8, 1.25, 0.55]}>
        <Cloth color={cloth} />
      </Blob>
      {scarfTail(scarfARef, 0.02)}
      {scarfTail(scarfBRef, -0.06)}

      {/* ===================== TAIL ===================== */}
      <group ref={refs.tail} position={[0, 0.36, -0.24]} rotation={[-0.95, 0, 0]}>
        <Chain
          count={5}
          chainRef={tailChainRef}
          joint={(i) => ({ position: [0, i === 0 ? 0 : 0.105, 0], rotation: [0.32, 0, 0] })}
          render={(i) => {
            const seg = (
              <Capsule
                radius={0.062 - i * 0.003}
                length={0.07}
                position={[0, 0.05, 0]}
                color={i === 4 ? WHITE : i % 2 === 0 ? ORANGE : BROWN}
                castShadow={i < 3}
              />
            );
            // The white tail tip lights up when E is ready
            return i === 4 ? <group ref={ultPart(ultParts, 2)}>{seg}</group> : seg;
          }}
        />
      </group>

      {/* ===================== ARMS ===================== */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={side === 1 ? refs.armR : refs.armL}
          position={[side * 0.3, 0.76, 0]}
          rotation={[-0.15, 0, side * 0.25]}
        >
          <Capsule radius={0.082} length={0.1} position={[0, -0.12, 0]} color={WHITE} castShadow />
          {side === 1 && (
            <Blob radius={0.06} position={[0.035, -0.1, -0.03]} scale={[0.8, 1.2, 1]} color={ORANGE} />
          )}
          <Wrap radius={0.088} length={0.1} color={cloth} position={[0, -0.22, 0]} />
          <Blob radius={0.095} position={[0, -0.33, 0.01]} scale={[1, 0.95, 1]} color={WHITE} castShadow />
          <PawBeans size={0.028} position={[0, -0.34, 0.095]} />
          {side === 1 && (
            <group ref={refs.heldBall} position={[0.04, -0.39, 0.15]} scale={0.43}>
              <ProjectileCore visualType="cat_hairball" team={team} />
            </group>
          )}
        </group>
      ))}

      {/* ===================== HEAD ===================== */}
      <group ref={refs.head} position={[0, 1.12, 0.02]}>
        <group scale={[1.1, 0.95, 1]}>
          <Blob radius={0.36} segments={32} color={WHITE} castShadow />
          {/* Calico mask: brown frames the open eye (-X), orange frames the wink (+X),
              leaving a white blaze down the middle of the face */}
          <Blob radius={0.3655} segments={32} phi={[-0.7, 2.02]} theta={[0.12, 1.52]} color={BROWN} />
          <Blob radius={0.3655} segments={32} phi={[1.84, 2.0]} theta={[0.12, 1.5]} color={ORANGE} />
          <Blob radius={0.362} segments={32} phi={[3.6, 2.1]} theta={[0.0, 1.6]} color={ORANGE} />
          {/* Darker brown fleck on the orange side for a true calico read */}
          <Blob radius={0.369} segments={24} phi={[3.25, 0.5]} theta={[0.45, 0.45]} color={BROWN} />
        </group>
        {/* White forehead blaze accent + orange freckle */}
        <Blob radius={0.035} position={[0.06, 0.25, 0.25]} scale={[1, 0.7, 0.4]} color={ORANGE} />

        {/* Fluffy cheek tufts */}
        {([-1, 1] as const).map((side) => (
          <group key={side}>
            <Blob radius={0.12} position={[side * 0.3, -0.12, 0.06]} scale={[1, 0.85, 0.9]} color={side === -1 ? BROWN : WHITE} />
            <Cone radius={0.05} height={0.12} position={[side * 0.41, -0.13, 0.06]} rotation={[0, 0, side * -1.9]} color={side === -1 ? BROWN : WHITE} />
            <Cone radius={0.04} height={0.1} position={[side * 0.38, -0.2, 0.06]} rotation={[0, 0, side * -2.4]} color={WHITE} />
          </group>
        ))}

        {/* Ears (earL = brown on -X, earR = orange on +X with the bow) */}
        {([-1, 1] as const).map((side) => (
          <group
            key={side}
            ref={side === -1 ? refs.earL : refs.earR}
            position={[side * 0.22, 0.25, -0.01]}
            rotation={[0, 0, -side * 0.32]}
          >
            <Cone radius={0.13} height={0.26} radialSegments={18} position={[0, 0.1, 0]} scale={[1, 1, 0.6]} color={side === -1 ? BROWN : ORANGE} castShadow />
            {/* Ear tip: glows when E is ready */}
            <group ref={ultPart(ultParts, side === -1 ? 0 : 1)}>
              <Cone radius={0.055} height={0.11} radialSegments={14} position={[0, 0.185, 0.002]} scale={[1, 1, 0.62]} color={side === -1 ? BROWN : ORANGE} />
            </group>
            <Cone radius={0.08} height={0.17} radialSegments={14} position={[0, 0.08, 0.04]} scale={[1, 1, 0.32]} color={EAR_PINK} />
            <Blob radius={0.045} position={[side * -0.02, 0.02, 0.05]} color={WHITE} />
            {side === 1 && (
              <group position={[-0.02, 0.06, 0.07]} rotation={[0.1, 0, -0.25]}>
                {([-1, 1] as const).map((loop) => (
                  <Blob key={loop} radius={0.085} position={[loop * 0.085, 0.01, 0]} rotation={[0, 0, loop * 0.45]} scale={[1, 0.68, 0.45]} castShadow>
                    <Cloth color={cloth} />
                  </Blob>
                ))}
                <Blob radius={0.042} scale={[1, 1, 0.8]}>
                  <Cloth color={clothDark} />
                </Blob>
                <group ref={bowTailsRef}>
                  {([-1, 1] as const).map((tl) => (
                    <Box key={tl} size={[0.045, 0.1, 0.018]} radius={0.008} position={[tl * 0.035, -0.06, 0]} rotation={[0, 0, tl * 0.35]}>
                      <Cloth color={cloth} />
                    </Box>
                  ))}
                </group>
              </group>
            )}
          </group>
        ))}

        {/* Muzzle, nose, blush, whiskers (shared by all expressions) */}
        {([-1, 1] as const).map((side) => (
          <group key={side}>
            <Blob radius={0.075} position={[side * 0.056, -0.1, 0.305]} scale={[1.1, 0.85, 0.75]} color={WHITE} />
            <Blob radius={0.045} position={[side * 0.2, -0.07, 0.285]} scale={[1.35, 0.7, 0.4]} color="#ffb3c1" roughness={0.7} />
            {[0, 1, 2].map((w) => (
              <Capsule
                key={w}
                radius={0.0055}
                length={0.2}
                segments={4}
                position={[side * 0.28, -0.08 - w * 0.035, 0.26]}
                rotation={[0, side * 0.35, Math.PI / 2 + side * (0.12 - w * 0.12)]}
                color="#e8e1d8"
              />
            ))}
          </group>
        ))}
        <Blob radius={0.036} position={[0, -0.045, 0.36]} scale={[1.3, 0.8, 0.8]} color={NOSE_PINK} roughness={0.35} />

        {/* Normal expression: big glossy eye + wink + "ω" mouth + blep tongue */}
        <group ref={refs.face}>
          <group ref={openEyeRef} position={[-0.14, 0.03, 0.3]} rotation={[0, -0.28, 0]}>
            <GlossyEye size={0.085} iris="#d38b1f" lashSide={-1} />
          </group>
          <WinkEye width={0.062} position={[0.14, 0.01, 0.318]} rotation={[0, 0.28, 0]} lashSide={1} />
          {([-1, 1] as const).map((side) => (
            <Torus
              key={side}
              radius={0.028}
              tube={0.008}
              arc={Math.PI}
              position={[side * 0.028, -0.115, 0.37]}
              rotation={[0.2, 0, Math.PI]}
              color={INK}
              tubularSegments={12}
              radialSegments={5}
            />
          ))}
          <group position={[-0.012, -0.15, 0.365]} rotation={[0.55, 0, 0.12]}>
            <Capsule radius={0.036} length={0.035} scale={[1.15, 1, 0.55]} color={TONGUE} roughness={0.35} />
            <Capsule radius={0.006} length={0.04} position={[0, -0.005, 0.02]} color="#e04f72" />
          </group>
        </group>

        {/* Hurt expression: >_< */}
        <group ref={refs.faceHurt} visible={false}>
          <SquintEye side={1} position={[-0.14, 0.03, 0.33]} />
          <SquintEye side={-1} position={[0.14, 0.03, 0.33]} />
          <Blob radius={0.03} position={[0, -0.13, 0.36]} scale={[1.3, 0.8, 0.5]} color="#5a1f2e" />
        </group>

        {/* KO expression: X X with the tongue flopped out */}
        <group ref={refs.faceKo} visible={false}>
          <KoEye position={[-0.14, 0.03, 0.33]} />
          <KoEye position={[0.14, 0.03, 0.33]} />
          <group position={[0.02, -0.16, 0.36]} rotation={[0.8, 0, -0.2]}>
            <Capsule radius={0.04} length={0.06} scale={[1.15, 1, 0.55]} color={TONGUE} />
          </group>
        </group>
      </group>
    </WarriorShell>
  );
}
