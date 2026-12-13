import { useCallback, useMemo, useRef } from 'react';
import { AdditiveBlending, Shape, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { DEMZO_GRAB_SEC, HELLFIRE_CAST_SEC, getTeamPalette } from '../../engine/constants';
import { siphonScale } from '../../engine/warriors/demzo';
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

const GRAB_TARGET_Y = 0.8;
/** Hellfire spew: cone length, ember count, and the backward lean while casting */
const SPEW_LEN = 2.5;
const SPEW_EMBERS = 14;
const SPEW_LEAN = -0.3;
/** [radius, length, color, emissive, opacity] - dark crimson shell to white-hot core */
const SPEW_LAYERS: readonly (readonly [number, number, string, string, number])[] = [
  [0.62, SPEW_LEN, '#7f1d1d', '#b91c1c', 0.42],
  [0.42, SPEW_LEN * 0.88, '#ff5a00', '#ff3d00', 0.55],
  [0.22, SPEW_LEN * 0.7, '#ffd27a', '#ffb347', 0.8],
];
const tmpTarget = new Vector3();
const tmpShoulder = new Vector3();

/** One stretchy grab arm: a unit-length limb along local +Z that scales out to the ball */
function GrabArm({ armRef, limbRef, handRef }: {
  armRef: (el: Group | null) => void;
  limbRef: (el: Group | null) => void;
  handRef: (el: Group | null) => void;
}) {
  return (
    <group ref={armRef}>
      <group ref={limbRef}>
        <mesh position={[0, 0, 0.5]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.075, 1, 10]} />
          <meshStandardMaterial color={SKIN} roughness={0.55} />
        </mesh>
      </group>
      <group ref={handRef}>
        <mesh scale={[1.15, 1, 1.2]} castShadow>
          <sphereGeometry args={[0.11, 14, 10]} />
          <meshStandardMaterial color={SKIN} roughness={0.5} />
        </mesh>
        {[-1, 0, 1].map((c) => (
          <mesh key={c} position={[c * 0.06, 0.02, 0.1]} rotation={[Math.PI / 2 - 0.4, 0, 0]}>
            <coneGeometry args={[0.025, 0.09, 6]} />
            <meshStandardMaterial color={CLAW} roughness={0.35} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** E ready: horns and spade tail ignite with crimson-orange hellfire embers */
const DEMZO_ULT: UltSignalStyle = { glow: '#ff4d00', tint: '#ff7a1a', tintMix: 0.35, glowIntensity: 1.6, ring: '#ef4444', spark: '#fb923c', motion: 'rise', height: 1.55 };

/**
 * Demzo - soul-eating crimson imp: glowing curved horns, slit-pupil glowing
 * eyes, fanged cheeky grin with purple tongue, bat wings, spade tail, charcoal
 * harness with a spiked pauldron, team sash and wraps, ember dodgeball.
 * Soul Siphon: stretchy arms shoot out to snatch an enemy ball, then he
 * chews with puffed cheeks, and grows 8% bigger per soul (up to 1.40x).
 */

export function DemzoRig({ simulation, team }: { simulation: GameSimulation; team: Team }) {
  const refs = useRigRefs();
  const ultParts = useUltParts();
  const palette = getTeamPalette(team);
  const cloth = palette.primary;
  const clothDark = palette.dark;

  const wingLRef = useRef<Group>(null);
  const wingRRef = useRef<Group>(null);
  const tailChainRef = useRef<(Group | null)[]>([]);
  const sashRef = useRef<Group>(null);
  const growRef = useRef<Group>(null);
  const growScaleRef = useRef(1);
  const grabArmRefs = useRef<(Group | null)[]>([null, null]);
  const grabLimbRefs = useRef<(Group | null)[]>([null, null]);
  const grabHandRefs = useRef<(Group | null)[]>([null, null]);
  const cheeksRef = useRef<Group>(null);
  const bellyGlowRef = useRef<Mesh>(null);
  const bellyGlowMatRef = useRef<MeshStandardMaterial>(null);
  const spewRef = useRef<Group>(null);
  const spewLayerRefs = useRef<(Group | null)[]>([]);
  const emberRefs = useRef<(Mesh | null)[]>([]);
  const jawRef = useRef<Group>(null);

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
    const { t, dt, airborne, taunting, speedNorm, isKo, fighter } = ctx;

    // ---- Soul growth: ease toward 1 + 8% per soul ----
    const targetScale = siphonScale(fighter.siphonStacks);
    growScaleRef.current += (targetScale - growScaleRef.current) * Math.min(1, dt * 6);
    // Gulp bounce right after a swallow
    const gulp = fighter.demzoDigestTimer > 0.85 ? Math.sin(((1 - fighter.demzoDigestTimer) / 0.15) * Math.PI) * 0.08 : 0;
    growRef.current?.scale.set(
      growScaleRef.current * (1 + gulp),
      growScaleRef.current * (1 - gulp * 0.6),
      growScaleRef.current * (1 + gulp),
    );

    // ---- Stretchy grab arms: out to the ball and back in 0.25s ----
    const grabbing = fighter.demzoGrabTimer > 0 && !isKo;
    const reach = grabbing ? Math.sin((1 - fighter.demzoGrabTimer / DEMZO_GRAB_SEC) * Math.PI) : 0;
    for (let i = 0; i < 2; i++) {
      const arm = grabArmRefs.current[i];
      const limb = grabLimbRefs.current[i];
      const hand = grabHandRefs.current[i];
      if (!arm || !limb || !hand) continue;
      arm.visible = grabbing && reach > 0.02;
      if (!arm.visible) continue;
      tmpTarget.set(fighter.demzoGrabX + (i === 0 ? -0.12 : 0.12), GRAB_TARGET_Y, fighter.demzoGrabZ);
      arm.lookAt(tmpTarget);
      arm.getWorldPosition(tmpShoulder);
      const len = (tmpShoulder.distanceTo(tmpTarget) / growScaleRef.current) * reach;
      limb.scale.set(1, 1, Math.max(0.05, len));
      hand.position.set(0, 0, len);
    }
    if (refs.armL.current) refs.armL.current.visible = !(grabbing && reach > 0.02);
    if (refs.armR.current) refs.armR.current.visible = !(grabbing && reach > 0.02);

    // ---- Digesting: puffed chewing cheeks, glowing belly, hands patting the tummy ----
    const digesting = fighter.demzoDigestTimer > 0 && !isKo && !grabbing;
    if (cheeksRef.current) {
      cheeksRef.current.visible = digesting;
      if (digesting) {
        const chew = 1 + Math.abs(Math.sin(t * 16)) * 0.22;
        cheeksRef.current.scale.set(chew, 1 / chew + 0.2, chew);
      }
    }
    if (bellyGlowRef.current && bellyGlowMatRef.current) {
      bellyGlowRef.current.visible = fighter.demzoDigestTimer > 0 && !isKo;
      bellyGlowMatRef.current.emissiveIntensity = 1.2 + Math.sin(t * 12) * 0.6;
    }
    if (digesting) {
      for (const [ref, side] of [[refs.armL, -1], [refs.armR, 1]] as const) {
        const a = ref.current;
        if (!a) continue;
        a.rotation.set(-0.75 + Math.sin(t * 16 + side) * 0.12, 0, side * -0.35);
      }
      if (refs.head.current) refs.head.current.rotation.x = Math.sin(t * 16) * 0.06;
    }

    // ---- Hellfire Firestorm: leans back, jaw wide open, spewing a roaring cone of flame ----
    const castLeft = isKo ? 0 : fighter.demzoHellfireCastTimer;
    const spewing = castLeft > 0;
    const spewK = spewing
      ? Math.min(1, (HELLFIRE_CAST_SEC - castLeft) / 0.1) * Math.min(1, castLeft / 0.14)
      : 0;
    if (growRef.current) growRef.current.rotation.x = SPEW_LEAN * spewK;
    if (jawRef.current) jawRef.current.visible = spewing;
    if (spewRef.current) {
      spewRef.current.visible = spewing;
      if (spewing) {
        spewRef.current.scale.set(spewK, spewK, 0.25 + spewK * 0.75);
        for (let i = 0; i < SPEW_LAYERS.length; i++) {
          const layer = spewLayerRefs.current[i];
          if (!layer) continue;
          const flick = 1 + Math.sin(t * (31 + i * 9) + i) * 0.1 + Math.sin(t * 53 + i * 2) * 0.05;
          layer.scale.set(flick, 1 + Math.sin(t * 23 + i) * 0.05, flick);
        }
        // Embers stream down the cone, each on its own lane
        for (let i = 0; i < SPEW_EMBERS; i++) {
          const ember = emberRefs.current[i];
          if (!ember) continue;
          const u = (t * 2.6 + i / SPEW_EMBERS) % 1;
          ember.position.set(
            Math.sin(i * 7.3) * u * 0.55,
            Math.cos(i * 3.1) * u * 0.4 + u * u * 0.25,
            u * SPEW_LEN * 1.05,
          );
          ember.scale.setScalar(0.035 + (1 - u) * 0.05);
        }
      }
    }
    if (spewing) {
      if (refs.head.current) refs.head.current.rotation.x = -0.32 * spewK + Math.sin(t * 40) * 0.02;
      for (const [ref, side] of [[refs.armL, -1], [refs.armR, 1]] as const) {
        const a = ref.current;
        if (!a) continue;
        a.rotation.set(-0.55 - spewK * 0.3, 0, side * (0.4 + spewK * 0.75));
      }
    }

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
  }, [refs]);

  return (
    <WarriorShell simulation={simulation} team={team} refs={refs} animate={animate} ultSignal={DEMZO_ULT} ultParts={ultParts}>
      <group ref={growRef}>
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
                <mesh ref={ultPart(ultParts, 1)} position={[0, 0.13, 0]} scale={[1, 1.3, 0.35]}>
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
              <ProjectileCore visualType="demzo_ember" team={team} />
            </group>
          )}
        </group>
      ))}

      {/* ===================== HEAD ===================== */}
      <group ref={refs.head} position={[0, 1.1, 0.02]}>
        <Blob radius={0.35} segments={30} scale={[1.08, 0.97, 1]} color={SKIN} castShadow />
        {/* Darker widow's peak cap */}
        <Blob radius={0.356} segments={30} scale={[1.08, 0.97, 1]} phi={[3.4, 2.8]} theta={[0, 1.2]} color={SKIN_DARK} />
        <group ref={ultPart(ultParts, 0)}>
          <Horn side={-1} />
          <Horn side={1} />
        </group>

        {/* Pointy imp ears */}
        {([-1, 1] as const).map((side) => (
          <group key={side} ref={side === -1 ? refs.earL : refs.earR} position={[side * 0.36, 0.02, 0]} rotation={[0, 0, side * -1.2]}>
            <Cone radius={0.075} height={0.24} radialSegments={12} position={[0, 0.11, 0]} scale={[1, 1, 0.45]} color={SKIN} castShadow />
            <Cone radius={0.04} height={0.15} radialSegments={10} position={[0, 0.09, 0.022]} scale={[1, 1, 0.3]} color={SKIN_DARK} />
          </group>
        ))}

        {/* Puffed, chewing cheeks while digesting a soul */}
        <group ref={cheeksRef} visible={false} position={[0, -0.1, 0.2]}>
          {([-1, 1] as const).map((side) => (
            <Blob key={side} radius={0.12} position={[side * 0.2, 0, 0]} scale={[1, 0.9, 0.85]} color={BELLY} />
          ))}
        </group>

        {/* Hellfire: jaw dropped wide open with a molten throat */}
        <group ref={jawRef} visible={false} position={[0, -0.15, 0.3]}>
          <Blob radius={0.13} scale={[1.1, 1.05, 0.5]} color="#2a050a" />
          <Blob radius={0.085} position={[0, -0.01, 0.03]} scale={[1, 0.9, 0.4]} color="#ffb347" emissive="#ff4d00" emissiveIntensity={2.2} />
          {([-1, 1] as const).map((side) => (
            <Cone key={side} radius={0.024} height={0.07} position={[side * 0.08, 0.1, 0.05]} rotation={[Math.PI, 0, 0]} color="#fffaf0" roughness={0.3} />
          ))}
          {([-1, 1] as const).map((side) => (
            <Cone key={`l${side}`} radius={0.02} height={0.06} position={[side * 0.07, -0.11, 0.05]} color="#fffaf0" roughness={0.3} />
          ))}
        </group>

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

      {/* ===================== SOUL SIPHON ===================== */}
      {([-1, 1] as const).map((side, i) => (
        <group key={side} position={[side * 0.3, 0.75, 0.05]}>
          <GrabArm
            armRef={(el) => {
              grabArmRefs.current[i] = el;
            }}
            limbRef={(el) => {
              grabLimbRefs.current[i] = el;
            }}
            handRef={(el) => {
              grabHandRefs.current[i] = el;
            }}
          />
        </group>
      ))}
      {/* ===================== HELLFIRE SPEW ===================== */}
      {/* Mouth-anchored flame cone angled down onto the court (compensates the lean) */}
      <group ref={spewRef} position={[0, 0.97, 0.38]} rotation={[0.36 - SPEW_LEAN, 0, 0]} visible={false}>
        {SPEW_LAYERS.map(([r, len, color, emissive, opacity], i) => (
          <group
            key={i}
            ref={(el) => {
              spewLayerRefs.current[i] = el;
            }}
          >
            <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, len / 2]}>
              <mesh renderOrder={3}>
                <coneGeometry args={[r, len, 14, 1, true]} />
                <meshBasicMaterial
                  color={i === 2 ? color : emissive}
                  transparent
                  opacity={opacity}
                  blending={AdditiveBlending}
                  depthWrite={false}
                  side={2}
                  toneMapped={false}
                />
              </mesh>
            </group>
          </group>
        ))}
        {Array.from({ length: SPEW_EMBERS }, (_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              emberRefs.current[i] = el;
            }}
          >
            <sphereGeometry args={[1, 6, 5]} />
            <meshBasicMaterial color={i % 3 === 0 ? '#1c0a0a' : i % 2 ? '#ffb347' : '#ff4d00'} toneMapped={false} />
          </mesh>
        ))}
        {/* Hot glow right at the lips */}
        <mesh>
          <sphereGeometry args={[0.16, 12, 10]} />
          <meshBasicMaterial color="#ffe08a" transparent opacity={0.85} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>

      <mesh ref={bellyGlowRef} position={[0, 0.52, 0.2]} visible={false}>
        <sphereGeometry args={[0.13, 14, 10]} />
        <meshStandardMaterial
          ref={bellyGlowMatRef}
          color="#fda4af"
          emissive="#e11d48"
          emissiveIntensity={1.4}
          transparent
          opacity={0.75}
          depthWrite={false}
        />
      </mesh>
      </group>
    </WarriorShell>
  );
}
