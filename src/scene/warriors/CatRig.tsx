import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import {
  Color,
  MeshStandardMaterial,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from 'three';
import {
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  THROW_ANIM_DURATION_SEC,
  getTeamPalette,
} from '../../engine/constants';
import type { GameSimulation } from '../../engine/simulation';
import type { Team } from '../../engine/types';

const CREAM_FUR_HEX = '#fff1dc';
const GINGER_FUR_HEX = '#f49d52';
const FLASH_HEX = '#ffffff';

export interface CatRigProps {
  simulation: GameSimulation;
  team: Team;
}

/**
 * Stylized Clash-style procedural 3D Cat Warrior rig.
 * Updates all transforms, jump elevation, landing squash, shadow scale,
 * ear/tail/paw animations, hit flash, and floating taunt bubble directly
 * inside useFrame with zero React re-renders.
 */
export function CatRig({ simulation, team }: CatRigProps) {
  const palette = getTeamPalette(team);

  const colors = useMemo(
    () => ({
      cream: new Color(CREAM_FUR_HEX),
      ginger: new Color(GINGER_FUR_HEX),
      creamEmissive: new Color('#3d2514'),
      flash: new Color(FLASH_HEX),
    }),
    [],
  );

  const rootRef = useRef<Group>(null);
  const shadowMeshRef = useRef<Mesh>(null);
  const shadowMatRef = useRef<MeshBasicMaterial>(null);
  const leapBeaconRef = useRef<Mesh>(null);

  const elevatedRef = useRef<Group>(null);
  const bodyPivotRef = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const earLeftRef = useRef<Group>(null);
  const earRightRef = useRef<Group>(null);
  const pawLeftRef = useRef<Group>(null);
  const pawRightRef = useRef<Group>(null);
  const footLeftRef = useRef<Group>(null);
  const footRightRef = useRef<Group>(null);
  const tailPivotRef = useRef<Group>(null);
  const scarfTailRef = useRef<Group>(null);
  const heldYarnRef = useRef<Group>(null);

  const [materials] = useState(() => ({
    cream: new MeshStandardMaterial({
      color: CREAM_FUR_HEX,
      roughness: 0.58,
      metalness: 0.04,
    }),
    ginger: new MeshStandardMaterial({
      color: GINGER_FUR_HEX,
      roughness: 0.55,
      metalness: 0.04,
    }),
  }));
  const materialsRef = useRef(materials);

  useEffect(() => {
    materialsRef.current = materials;
    return () => {
      materials.cream.dispose();
      materials.ginger.dispose();
    };
  }, [materials]);

  const elapsedRef = useRef(0);
  const wasAirborneRef = useRef(false);
  const landingSquashTimerRef = useRef(0);

  // Team 0 (+Z) faces -Z (Math.PI); Team 1 (-Z) faces +Z (0)
  const baseRotationY = team === 0 ? Math.PI : 0;

  useFrame((_, delta) => {
    elapsedRef.current += delta;
    const t = elapsedRef.current;

    const state = simulation.getState();
    const fighter = state.fighters[team];
    const root = rootRef.current;
    if (!root) return;

    // 1. Keep root & ground shadow/ring pinned to court floor (y = 0)
    root.position.set(fighter.x, 0, fighter.z);

    const airborne = fighter.jumpTimer > 0 || fighter.y > 0.02;
    if (wasAirborneRef.current && !airborne) {
      landingSquashTimerRef.current = 0.18;
    }
    wasAirborneRef.current = airborne;
    landingSquashTimerRef.current = Math.max(
      0,
      landingSquashTimerRef.current - delta,
    );

    // Scale pinned contact shadow inversely with jump height
    if (shadowMeshRef.current && shadowMatRef.current) {
      const heightRatio = Math.min(1, fighter.y / 3.2);
      const shadowScale = 1 - heightRatio * 0.62;
      shadowMeshRef.current.scale.set(shadowScale, shadowScale, 1);
      shadowMatRef.current.opacity = 0.44 * (1 - heightRatio * 0.55);
    }

    if (leapBeaconRef.current) {
      leapBeaconRef.current.visible = airborne;
      if (airborne) {
        const pulse = 1 + Math.sin(t * 16) * 0.08;
        leapBeaconRef.current.scale.set(pulse, pulse, 1);
      }
    }

    // 2. Elevated Cat rig transforms
    const isKo = fighter.hp <= 0;
    const speedNorm = Math.min(1, Math.abs(fighter.vx) / fighter.moveSpeed);
    const taunting = fighter.tauntTimer > 0;

    const strideBob =
      !airborne && !isKo
        ? speedNorm > 0.06
          ? Math.abs(Math.sin(t * 16)) * 0.09 * speedNorm
          : Math.sin(t * 3.1 + team) * 0.022
        : 0;
    const tauntHop =
      taunting && !airborne && !isKo
        ? Math.abs(Math.sin(t * 13)) * 0.16
        : 0;

    if (elevatedRef.current) {
      elevatedRef.current.position.y = fighter.y + strideBob + tauntHop;
    }

    // 3. Body squash-and-stretch, bank, jump pose, throw punch, and taunt spin
    if (bodyPivotRef.current) {
      if (isKo) {
        bodyPivotRef.current.position.y = 0.18;
        bodyPivotRef.current.rotation.set(-Math.PI * 0.44, baseRotationY, 0);
        bodyPivotRef.current.scale.set(1, 1, 1);
      } else {
        const throwProg =
          fighter.throwAnimTimer > 0
            ? fighter.throwAnimTimer / THROW_ANIM_DURATION_SEC
            : 0;
        const throwPunch = Math.sin(throwProg * Math.PI);

        // Acrobatic mid-air pitch during Cat Leap
        let jumpPitch = 0;
        if (airborne && fighter.jumpDuration > 0) {
          const jumpProg = 1 - fighter.jumpTimer / fighter.jumpDuration;
          jumpPitch = Math.sin(jumpProg * Math.PI * 2) * -0.28;
        }

        // Playful 360 twirl during Taunt
        let tauntSpinOffset = 0;
        if (taunting) {
          const tauntElapsed = Math.max(0, 1.3 - fighter.tauntTimer);
          const spinPhase = Math.min(1, tauntElapsed / 0.55);
          tauntSpinOffset = Math.sin(spinPhase * Math.PI * 0.5) * Math.PI * 2;
        }

        // Hit recoil wobble
        const hitWobble =
          fighter.hitFlashTimer > 0
            ? Math.sin(fighter.hitFlashTimer * 45) * 0.18
            : 0;

        const lateralBank =
          (fighter.vx / fighter.moveSpeed) * -0.18 * (team === 0 ? -1 : 1);

        // Squash-and-stretch on throw, jump stretch, or landing impact
        let scaleXZ = 1;
        let scaleY = 1;
        if (landingSquashTimerRef.current > 0) {
          const s =
            Math.sin((landingSquashTimerRef.current / 0.18) * Math.PI) * 0.18;
          scaleXZ = 1 + s;
          scaleY = 1 - s * 0.85;
        } else if (airborne) {
          const stretch = Math.min(0.12, fighter.y * 0.04);
          scaleXZ = 1 - stretch * 0.55;
          scaleY = 1 + stretch;
        } else if (throwPunch > 0.01) {
          scaleXZ = 1 + throwPunch * 0.08;
          scaleY = 1 - throwPunch * 0.06;
        }

        bodyPivotRef.current.position.y = 0;
        bodyPivotRef.current.rotation.set(
          throwPunch * 0.28 + jumpPitch + hitWobble,
          baseRotationY + tauntSpinOffset,
          lateralBank,
        );
        bodyPivotRef.current.scale.set(scaleXZ, scaleY, scaleXZ);
      }
    }

    // 4. Head, pointy ears, paws, feet, scarf & curved tail
    if (headRef.current) {
      const headTilt = taunting
        ? Math.sin(t * 14) * 0.18
        : Math.sin(t * 2.5 + team) * 0.04;
      headRef.current.rotation.z = headTilt;
      headRef.current.rotation.x = airborne ? -0.18 : 0;
    }

    if (earLeftRef.current && earRightRef.current) {
      const earWiggle = taunting
        ? Math.sin(t * 24) * 0.24
        : Math.sin(t * 3.8) * 0.05;
      const earBack = airborne ? -0.22 : 0;
      earLeftRef.current.rotation.set(earBack, 0, 0.28 + earWiggle);
      earRightRef.current.rotation.set(earBack, 0, -0.28 - earWiggle);
    }

    // Front paws: alternate throw punch, tuck in mid-air, wave during taunt
    const throwProg =
      fighter.throwAnimTimer > 0
        ? fighter.throwAnimTimer / THROW_ANIM_DURATION_SEC
        : 0;
    const punchAngle = Math.sin(throwProg * Math.PI) * 1.35;

    if (pawRightRef.current && pawLeftRef.current) {
      if (airborne) {
        pawRightRef.current.rotation.set(-0.9, 0, -0.25);
        pawLeftRef.current.rotation.set(-0.9, 0, 0.25);
      } else if (taunting) {
        pawRightRef.current.rotation.set(
          -2.2 + Math.sin(t * 18) * 0.35,
          0,
          -0.25 + Math.cos(t * 18) * 0.25,
        );
        pawLeftRef.current.rotation.set(-0.4, 0, 0.2);
      } else {
        const rightSwing =
          fighter.throwHand === 1 ? -punchAngle : Math.sin(t * 14) * 0.3 * speedNorm;
        const leftSwing =
          fighter.throwHand === -1 ? -punchAngle : -Math.sin(t * 14) * 0.3 * speedNorm;
        pawRightRef.current.rotation.set(-0.3 + rightSwing, 0, -0.12);
        pawLeftRef.current.rotation.set(-0.3 + leftSwing, 0, 0.12);
      }
    }

    // Back stubby feet: brisk walk cycle or mid-air tuck
    if (footLeftRef.current && footRightRef.current) {
      if (airborne) {
        footLeftRef.current.position.y = 0.2;
        footRightRef.current.position.y = 0.2;
        footLeftRef.current.rotation.x = 0.55;
        footRightRef.current.rotation.x = 0.55;
      } else {
        const walkCycle = Math.sin(t * 16) * 0.38 * speedNorm;
        footLeftRef.current.position.y = 0.11 + Math.max(0, walkCycle) * 0.14;
        footRightRef.current.position.y = 0.11 + Math.max(0, -walkCycle) * 0.14;
        footLeftRef.current.rotation.x = walkCycle;
        footRightRef.current.rotation.x = -walkCycle;
      }
    }

    // Expressive curved cat tail & scarf tails
    if (tailPivotRef.current) {
      const wagSpeed = taunting ? 16 : 4.6 + speedNorm * 5;
      const wagAmp = taunting ? 0.55 : 0.32;
      tailPivotRef.current.rotation.z = Math.sin(t * wagSpeed + team) * wagAmp;
      tailPivotRef.current.rotation.x =
        -0.35 + Math.cos(t * 3.2) * 0.08 - (airborne ? 0.35 : 0);
    }

    if (scarfTailRef.current) {
      scarfTailRef.current.rotation.y =
        Math.sin(t * 10) * (0.12 + speedNorm * 0.22);
      scarfTailRef.current.rotation.x = airborne ? 0.35 : 0.12;
    }

    // Show ready yarn dodgeball when either Q or W is ready to throw
    if (heldYarnRef.current) {
      const hasReadyThrow =
        (fighter.skills.q.cooldown <= 0.08 || fighter.skills.w.cooldown <= 0.08) &&
        fighter.throwLockout <= 0.02;
      heldYarnRef.current.visible =
        !isKo && state.status === 'playing' && hasReadyThrow;
    }

    // 5. Hit flash material tinting across all fur parts simultaneously
    const flashing = fighter.hitFlashTimer > 0;
    const mats = materialsRef.current;
    mats.cream.color.copy(flashing ? colors.flash : colors.cream);
    mats.cream.emissive.copy(
      flashing ? colors.flash : colors.creamEmissive,
    );
    mats.cream.emissiveIntensity = flashing ? 0.9 : 0.08;

    mats.ginger.color.copy(flashing ? colors.flash : colors.ginger);
    mats.ginger.emissive.copy(
      flashing ? colors.flash : colors.creamEmissive,
    );
    mats.ginger.emissiveIntensity = flashing ? 0.9 : 0.1;
  });

  return (
    <group
      ref={rootRef}
      position={[0, 0, team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z]}
    >
      {/* ===================================================================
          PINNED COURT FLOOR SHADOW & TEAM RING (y = 0.02..0.03)
         =================================================================== */}
      <mesh
        ref={shadowMeshRef}
        position={[0, 0.022, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[0.56, 32]} />
        <meshBasicMaterial
          ref={shadowMatRef}
          color="#0a121c"
          transparent
          opacity={0.44}
        />
      </mesh>

      <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.52, 0.65, 36]} />
        <meshStandardMaterial
          color={palette.light}
          emissive={palette.glow}
          emissiveIntensity={1.25}
          roughness={0.28}
        />
      </mesh>

      {/* Extra golden landing beacon ring visible while airborne */}
      <mesh
        ref={leapBeaconRef}
        position={[0, 0.03, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.68, 0.8, 36]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#f59e0b"
          emissiveIntensity={1.6}
          transparent
          opacity={0.85}
          roughness={0.2}
        />
      </mesh>

      {/* ===================================================================
          ELEVATED CAT BODY GROUP (moves up by fighter.y)
         =================================================================== */}
      <group ref={elevatedRef}>
        <group ref={bodyPivotRef} rotation={[0, baseRotationY, 0]}>
          {/* Stubby Hind Feet */}
          <group ref={footLeftRef} position={[-0.2, 0.11, 0.04]}>
            <RoundedBox
              args={[0.21, 0.2, 0.3]}
              radius={0.08}
              smoothness={3}
              material={materials.cream}
              castShadow
            />
          </group>
          <group ref={footRightRef} position={[0.2, 0.11, 0.04]}>
            <RoundedBox
              args={[0.21, 0.2, 0.3]}
              radius={0.08}
              smoothness={3}
              material={materials.cream}
              castShadow
            />
          </group>

          {/* Chunky Rounded Cat Torso */}
          <RoundedBox
            args={[0.66, 0.64, 0.54]}
            radius={0.22}
            smoothness={4}
            position={[0, 0.5, 0]}
            material={materials.cream}
            castShadow
            receiveShadow
          />

          {/* Ginger Tabby Back Patch */}
          <RoundedBox
            args={[0.5, 0.38, 0.22]}
            radius={0.1}
            smoothness={3}
            position={[0, 0.54, -0.2]}
            material={materials.ginger}
            castShadow
          />

          {/* Team-Colored Bandana / Scarf Collar */}
          <group position={[0, 0.78, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.27, 0.085, 12, 28]} />
              <meshStandardMaterial
                color={palette.primary}
                emissive={palette.dark}
                emissiveIntensity={0.2}
                roughness={0.42}
              />
            </mesh>
            {/* Golden Cat Bell in Front */}
            <mesh position={[0, -0.06, 0.33]} castShadow>
              <sphereGeometry args={[0.085, 14, 14]} />
              <meshStandardMaterial
                color="#fbbf24"
                emissive="#d97706"
                emissiveIntensity={0.25}
                roughness={0.25}
                metalness={0.6}
              />
            </mesh>
            {/* Twin Fluttering Bandana Tails at Back */}
            <group ref={scarfTailRef} position={[0, -0.02, -0.3]}>
              <RoundedBox
                args={[0.15, 0.06, 0.34]}
                radius={0.025}
                smoothness={2}
                position={[-0.1, -0.05, -0.14]}
                rotation={[-0.25, -0.22, 0]}
                castShadow
              >
                <meshStandardMaterial color={palette.primary} roughness={0.45} />
              </RoundedBox>
              <RoundedBox
                args={[0.15, 0.06, 0.34]}
                radius={0.025}
                smoothness={2}
                position={[0.1, -0.05, -0.14]}
                rotation={[-0.25, 0.22, 0]}
                castShadow
              >
                <meshStandardMaterial color={palette.light} roughness={0.45} />
              </RoundedBox>
            </group>
          </group>

          {/* Animated Curved Tail */}
          <group ref={tailPivotRef} position={[0, 0.38, -0.28]}>
            <RoundedBox
              args={[0.13, 0.36, 0.13]}
              radius={0.06}
              smoothness={3}
              position={[0, 0.16, -0.12]}
              rotation={[-0.55, 0, 0]}
              material={materials.cream}
              castShadow
            />
            <RoundedBox
              args={[0.14, 0.3, 0.14]}
              radius={0.065}
              smoothness={3}
              position={[0, 0.4, -0.24]}
              rotation={[-0.15, 0, 0]}
              material={materials.ginger}
              castShadow
            />
          </group>

          {/* Front Left Stubby Paw */}
          <group ref={pawLeftRef} position={[-0.4, 0.64, 0.06]}>
            <RoundedBox
              args={[0.19, 0.36, 0.2]}
              radius={0.085}
              smoothness={3}
              position={[0, -0.14, 0.06]}
              material={materials.cream}
              castShadow
            />
            <mesh position={[0, -0.28, 0.14]}>
              <sphereGeometry args={[0.065, 10, 10]} />
              <meshStandardMaterial color="#ff8da1" roughness={0.5} />
            </mesh>
          </group>

          {/* Front Right Stubby Throwing Paw + Ready Mini Yarn Ball */}
          <group ref={pawRightRef} position={[0.4, 0.64, 0.06]}>
            <RoundedBox
              args={[0.19, 0.36, 0.2]}
              radius={0.085}
              smoothness={3}
              position={[0, -0.14, 0.06]}
              material={materials.cream}
              castShadow
            />
            <mesh position={[0, -0.28, 0.14]}>
              <sphereGeometry args={[0.065, 10, 10]} />
              <meshStandardMaterial color="#ff8da1" roughness={0.5} />
            </mesh>

            {/* Held Ready Yarn Ball */}
            <group ref={heldYarnRef} position={[0.05, -0.28, 0.28]}>
              <mesh castShadow>
                <sphereGeometry args={[0.2, 16, 16]} />
                <meshStandardMaterial
                  color={palette.primary}
                  emissive={palette.dark}
                  emissiveIntensity={0.25}
                  roughness={0.45}
                />
              </mesh>
              <mesh rotation={[0.6, 0.4, 0]}>
                <torusGeometry args={[0.19, 0.032, 8, 20]} />
                <meshStandardMaterial color="#fde68a" roughness={0.4} />
              </mesh>
            </group>
          </group>

          {/* ===============================================================
              OVERSIZED CUTE CAT HEAD, POINTY EARS & EXPRESSIVE FACE
             =============================================================== */}
          <group ref={headRef} position={[0, 1.13, 0.03]}>
            {/* Chubby Kawaii Head Sphere */}
            <mesh
              scale={[1.14, 0.96, 1.02]}
              material={materials.cream}
              castShadow
              receiveShadow
            >
              <sphereGeometry args={[0.38, 28, 24]} />
            </mesh>

            {/* Ginger Forehead Cap / Tabby Crown */}
            <mesh
              position={[0, 0.12, -0.04]}
              scale={[1.08, 0.85, 0.98]}
              material={materials.ginger}
              castShadow
            >
              <sphereGeometry
                args={[0.355, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48]}
              />
            </mesh>

            {/* Team-Colored Headband Strip for Instant Overhead Mirror-Match Readability */}
            <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2 - 0.25, 0, 0]}>
              <torusGeometry args={[0.365, 0.042, 10, 28]} />
              <meshStandardMaterial
                color={palette.primary}
                emissive={palette.glow}
                emissiveIntensity={0.35}
                roughness={0.35}
              />
            </mesh>

            {/* Pointy Left Cat Ear + Pink Inner Triangle */}
            <group ref={earLeftRef} position={[-0.27, 0.3, 0.02]}>
              <mesh
                position={[0, 0.14, 0]}
                rotation={[0, Math.PI * 0.25, 0]}
                material={materials.ginger}
                castShadow
              >
                <coneGeometry args={[0.16, 0.34, 4]} />
              </mesh>
              <mesh position={[0, 0.13, 0.055]} rotation={[0.12, 0, 0]}>
                <coneGeometry args={[0.09, 0.21, 3]} />
                <meshStandardMaterial color="#ff859d" roughness={0.5} />
              </mesh>
            </group>

            {/* Pointy Right Cat Ear + Pink Inner Triangle */}
            <group ref={earRightRef} position={[0.27, 0.3, 0.02]}>
              <mesh
                position={[0, 0.14, 0]}
                rotation={[0, Math.PI * 0.25, 0]}
                material={materials.ginger}
                castShadow
              >
                <coneGeometry args={[0.16, 0.34, 4]} />
              </mesh>
              <mesh position={[0, 0.13, 0.055]} rotation={[0.12, 0, 0]}>
                <coneGeometry args={[0.09, 0.21, 3]} />
                <meshStandardMaterial color="#ff859d" roughness={0.5} />
              </mesh>
            </group>

            {/* Expressive Eyes (+Z Forward) */}
            <group position={[-0.15, 0.02, 0.35]}>
              <mesh scale={[0.9, 1.15, 0.55]}>
                <sphereGeometry args={[0.075, 14, 14]} />
                <meshStandardMaterial color="#181c2a" roughness={0.2} />
              </mesh>
              <mesh position={[0.022, 0.028, 0.036]}>
                <sphereGeometry args={[0.024, 8, 8]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            </group>
            <group position={[0.15, 0.02, 0.35]}>
              <mesh scale={[0.9, 1.15, 0.55]}>
                <sphereGeometry args={[0.075, 14, 14]} />
                <meshStandardMaterial color="#181c2a" roughness={0.2} />
              </mesh>
              <mesh position={[0.022, 0.028, 0.036]}>
                <sphereGeometry args={[0.024, 8, 8]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            </group>

            {/* Cute Chubby Muzzle Puffs & Pink Button Nose */}
            <mesh position={[-0.065, -0.075, 0.365]} scale={[1.1, 0.85, 0.7]}>
              <sphereGeometry args={[0.075, 12, 12]} />
              <meshStandardMaterial color="#ffffff" roughness={0.6} />
            </mesh>
            <mesh position={[0.065, -0.075, 0.365]} scale={[1.1, 0.85, 0.7]}>
              <sphereGeometry args={[0.075, 12, 12]} />
              <meshStandardMaterial color="#ffffff" roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.04, 0.415]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.042, 0.045, 3]} />
              <meshStandardMaterial color="#ff6b8b" roughness={0.4} />
            </mesh>

            {/* Whiskers */}
            <mesh position={[-0.31, -0.05, 0.28]} rotation={[0, 0.25, 0.14]}>
              <boxGeometry args={[0.18, 0.016, 0.016]} />
              <meshStandardMaterial color="#3b2f2a" roughness={0.6} />
            </mesh>
            <mesh position={[-0.31, -0.1, 0.27]} rotation={[0, 0.25, -0.1]}>
              <boxGeometry args={[0.17, 0.016, 0.016]} />
              <meshStandardMaterial color="#3b2f2a" roughness={0.6} />
            </mesh>
            <mesh position={[0.31, -0.05, 0.28]} rotation={[0, -0.25, -0.14]}>
              <boxGeometry args={[0.18, 0.016, 0.016]} />
              <meshStandardMaterial color="#3b2f2a" roughness={0.6} />
            </mesh>
            <mesh position={[0.31, -0.1, 0.27]} rotation={[0, -0.25, 0.1]}>
              <boxGeometry args={[0.17, 0.016, 0.016]} />
              <meshStandardMaterial color="#3b2f2a" roughness={0.6} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
