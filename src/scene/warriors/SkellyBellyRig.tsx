import { useCallback, useRef } from 'react';
import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from 'three';
import { getTeamPalette, THROW_ANIM_DURATION_SEC } from '../../engine/constants';
import {
  BONE_WALL_COOLDOWN_SEC,
  REQUIEM_QW_UNLOCK_SEC,
  REQUIEM_REVIVE_INTERVAL_SEC,
} from '../../engine/warriors/constants/skelly_belly_skills';
import { ownerSlotOf } from '../../engine/teams';
import type { FighterId, GameState } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, ultPart, useRigRefs, useUltParts, type RigAnimContext, type RigProps, type UltSignalStyle } from './rigKit';
import { Blob, Box, Capsule, Chain, Cloth, Cone, Cylinder, KoEye, SquintEye, Torus } from './rigParts';

const BONE = '#f3ead7';
const BONE_LIGHT = '#faf4e6';
const BONE_SHADE = '#dfd1b5';
const SOCKET = '#131722';
const BANDANA_RED = '#e03c3c';
const BANDANA_DARK = '#b91c1c';
const WRIST_BLUE = '#2b6cb0';
const DENIM = '#365d8a';
const DENIM_DARK = '#254264';
const LEATHER = '#7c4a24';
const LEATHER_DARK = '#5c3417';
const SNEAKER_BLUE = '#2b6cb0';
const SNEAKER_WHITE = '#f8fafc';

const EYE_CYAN = new Color('#3cf0ff');
const EYE_CYAN_EMISSIVE = new Color('#06b6d4');
/** Requiem: the cyan eyes burn hotter, almost white */
const EYE_AURA = new Color('#d9feff');
const EYE_AURA_EMISSIVE = new Color('#22e5ff');

const AURA_VIOLET = '#6d28d9';
const AURA_VIOLET_DEEP = '#3b0764';
const AURA_GOLD = '#fbbf24';
const AURA_GOLD_LIGHT = '#fde68a';

/** Smoky plumes rising around him, alternating dark violet smoke and gold glow */
const PLUME_COUNT = 10;
/** Thin wind streaks rushing upward */
const STREAK_COUNT = 8;

/** Smoothstep: eases the arms down over the unlock window */
const ease = (x: number): number => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};

/**
 * Q unleash: instead of the overhead pitch, both arms swing low and forward together, open palms
 * pushing the ball of bones off along the turf (arm pivot pitch, rest -0.14), held, then relaxed
 */
const UNLEASH_ARM_X = -0.9;
/** Arms drawn in from their splay (rest side * 0.32), the hands either side of his belly */
const UNLEASH_ARM_Z = 0.08;
/** The wrists open back so the palms face the ball they just let go */
const UNLEASH_WRIST_X = 0.6;
/** He crouches into it: a forward lean and a squash */
const UNLEASH_LEAN = 0.14;
const UNLEASH_SQUASH = 0.06;
/** Share of the throw anim the push swings out over, and where it starts relaxing */
const UNLEASH_SWING = 0.25;
const UNLEASH_RELAX = 0.68;

/** 0..1..0 over the throw anim: a fast low swing forward, held, then eased back to rest */
const unleashCurve = (throwAnimTimer: number): number => {
  const u = 1 - throwAnimTimer / THROW_ANIM_DURATION_SEC;
  return ease(u / UNLEASH_SWING) * (1 - ease((u - UNLEASH_RELAX) / (1 - UNLEASH_RELAX)));
};

/** A Skeleton Ball of this fighter's just left his hands (the W summon plays the same throw anim) */
function rolledSkeletonBall(state: Readonly<GameState>, slot: FighterId): boolean {
  for (const p of state.projectiles) {
    if (p.isSkeletonBall && ownerSlotOf(p) === slot && p.age <= THROW_ANIM_DURATION_SEC + 0.05) return true;
  }
  return false;
}

/** E ready: red pirate bandana & skull buckle flush spectral violet-gold (never shown: Requiem has no cooldown) */
const SKELLY_ULT: UltSignalStyle = {
  glow: '#c084fc',
  tint: '#e879f9',
  tintMix: 0.55,
  glowIntensity: 1.45,
  ring: '#a855f7',
  spark: '#d8b4fe',
  spark2: '#fde047',
  motion: 'orbit',
  height: 1.55,
};

/**
 * Skelly Belly — chubby cartoon skeleton with an oversized protruding bone belly,
 * 4-pair thick ribcage, red pirate bandana, blue wristbands, tattered denim shorts
 * with skull-and-crossbones belt buckle & tiny hip dagger, and chunky blue sneakers.
 *  E Requiem (aura farming): arms spread wide with palms up, chest and belly puffed, chin up,
 *  gliding just above the turf at full speed inside rising violet & gold smoke, upward wind
 *  streaks and a light shaft from above, his cyan eyes burning hot; each revive lifts his arms.
 *  Once it ends his arms ease back down over the Q / W unlock window (REQUIEM_QW_UNLOCK_SEC).
 */
export function SkellyBellyRig({ simulation, team, slot = team }: RigProps) {
  const refs = useRigRefs();
  const ultParts = useUltParts();
  const palette = getTeamPalette(team);

  const bodyBounceRef = useRef<Group>(null);
  const bellyRef = useRef<Group>(null);
  const chestRef = useRef<Group>(null);
  const jawRef = useRef<Group>(null);
  const daggerRef = useRef<Group>(null);
  const bandanaTailRefs = useRef<(Group | null)[]>([null, null]);
  const pupilMatRefs = useRef<(MeshStandardMaterial | null)[]>([null, null]);
  /** [left, right] bony hands: rolled palms-up in the aura pose */
  const handRefs = useRef<(Group | null)[]>([null, null]);

  const requiemFxRef = useRef<Group>(null);
  const groundRingMatRef = useRef<MeshBasicMaterial>(null);
  const groundPoolMatRef = useRef<MeshBasicMaterial>(null);
  const shaftRef = useRef<Mesh>(null);
  const shaftMatRef = useRef<MeshBasicMaterial>(null);
  const haloRef = useRef<Mesh>(null);
  const haloMatRef = useRef<MeshBasicMaterial>(null);
  const plumeRefs = useRef<(Mesh | null)[]>([]);
  const plumeMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const streakRefs = useRef<(Mesh | null)[]>([]);
  const streakMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);

  /** 0..1 arms-wide aura pose (eases back down through the unlock window) */
  const poseAmtRef = useRef(0);
  /** 0..1 aura effects (fade quickly once it ends) */
  const fxAmtRef = useRef(0);
  /** 0..1 the arms-lift each revive gives */
  const pulseRef = useRef(0);
  /** The throw anim timer last frame, and whether the throw anim playing rolled out a Skeleton Ball */
  const lastThrowTimerRef = useRef(0);
  const unleashingRef = useRef(false);

  const animate = useCallback(
    (ctx: RigAnimContext) => {
      const f = ctx.fighter;
      const aura = f.skellyRequiem && !ctx.isKo;
      // Off: the arms come down as the Q / W lock runs out
      const lowering =
        !aura && !ctx.isKo && f.skellyHandsLockTimer > 0 ? ease(f.skellyHandsLockTimer / REQUIEM_QW_UNLOCK_SEC) : 0;
      const poseTarget = aura ? 1 : lowering;
      poseAmtRef.current += (poseTarget - poseAmtRef.current) * Math.min(1, ctx.dt * (aura ? 10 : 16));
      fxAmtRef.current += ((aura ? 1 : 0) - fxAmtRef.current) * Math.min(1, ctx.dt * (aura ? 7 : 5));
      // A revive just happened (the countdown was reset): the arms lift with it
      const sinceReset = REQUIEM_REVIVE_INTERVAL_SEC - f.skellyReviveTimer;
      const pulseTarget = aura && f.skellyReviveTimer > 0 && sinceReset < 0.22 ? 1 - sinceReset / 0.22 : 0;
      pulseRef.current += (pulseTarget - pulseRef.current) * Math.min(1, ctx.dt * 18);
      const pose = poseAmtRef.current;
      const fx = fxAmtRef.current;
      const pulse = pulseRef.current;

      // W Bone Wall just summoned: left arm sweeps up in a ground-raising gesture
      const wElapsed = BONE_WALL_COOLDOWN_SEC * f.wCdMult - f.wCooldown;
      const wCast = f.wCooldown > 0 && wElapsed >= 0 && wElapsed < 0.42 ? Math.sin((wElapsed / 0.42) * Math.PI) : 0;

      // Q: every throw anim but the Bone Wall summon's rolls a Skeleton Ball out low, never pitched
      // (a ball of his just let go settles it when both come at once)
      if (f.throwAnimTimer > lastThrowTimerRef.current + 1e-4) {
        const wallJustRaised = f.wCooldown > 0 && wElapsed >= 0 && wElapsed < 0.1;
        unleashingRef.current = !wallJustRaised || rolledSkeletonBall(ctx.state, f.id);
      }
      lastThrowTimerRef.current = f.throwAnimTimer;
      const unleash =
        unleashingRef.current && f.throwAnimTimer > 0 && !ctx.isKo ? unleashCurve(f.throwAnimTimer) * (1 - pose) : 0;

      // Bandana tails flutter in the breeze, and stream upward in the aura's wind
      const flutter = 0.14 + ctx.speedNorm * 0.42 + fx * 0.32 + (ctx.airborne ? 0.25 : 0);
      bandanaTailRefs.current.forEach((tail, i) => {
        if (!tail) return;
        tail.rotation.y = (i === 0 ? -0.25 : 0.18) + Math.sin(ctx.t * (6.5 + i * 1.4 + fx * 4) + i) * flutter;
        tail.rotation.z = (i === 0 ? -0.35 : -0.65) + fx * 0.55 + Math.cos(ctx.t * 5.2 + i * 2) * flutter * 0.6;
      });

      // Hip dagger bobs slightly with stride
      if (daggerRef.current) {
        daggerRef.current.rotation.x = 0.28 + Math.sin(ctx.t * 7) * 0.05 * (0.3 + ctx.speedNorm);
      }

      // ---- Heavy bouncy idle, or (aura) gliding just above the turf, chest out ----
      if (bodyBounceRef.current) {
        const idle = !ctx.isKo && !ctx.airborne && ctx.speedNorm < 0.15;
        const hop = idle ? Math.abs(Math.sin(ctx.t * 3.4)) * 0.028 * (1 - pose) : 0;
        const hover = pose * (0.13 + Math.sin(ctx.t * 2.4) * 0.035);
        bodyBounceRef.current.position.y = hop + hover;
        bodyBounceRef.current.rotation.x = -0.1 * pose - wCast * 0.12 + unleash * UNLEASH_LEAN;
        // Gliding: banks into the way he drifts, and sways to his own beat
        bodyBounceRef.current.rotation.z = pose * (-ctx.strafe * 0.12 + Math.sin(ctx.t * 1.8) * 0.04);
        // Q: crouched low into the push (squashed from the turf up, so his sneakers stay put)
        const squash = unleash * UNLEASH_SQUASH;
        bodyBounceRef.current.scale.set(1 + squash * 0.7, 1 - squash, 1 + squash * 0.7);
      }

      // ---- Oversized Bone Belly: jiggles, or (aura) puffed out, breathing slow and proud ----
      if (bellyRef.current) {
        const jiggleFreq = 4.2 + ctx.speedNorm * 5;
        const jiggleAmp = ctx.isKo ? 0 : (0.038 + ctx.throwPunch * 0.06 + (ctx.taunting ? 0.05 : 0)) * (1 - pose * 0.7);
        const s = Math.sin(ctx.t * jiggleFreq) * jiggleAmp;
        const puff = 1 + pose * (0.1 + Math.sin(ctx.t * 2.2) * 0.025);
        bellyRef.current.scale.set((1 + s * 0.75) * puff, (1 - s * 0.9) * puff, (1 + s * 1.1) * puff);
        bellyRef.current.position.set(0, 0.56 + s * 0.18, 0.085 + pose * 0.04);
      }
      if (chestRef.current) {
        chestRef.current.scale.setScalar(1 + pose * 0.07);
        chestRef.current.position.z = 0.02 + pose * 0.03;
        chestRef.current.rotation.x = -0.08 * pose;
      }

      if (jawRef.current) {
        const laugh = ctx.taunting ? Math.abs(Math.sin(ctx.t * 14)) * 0.22 : 0;
        // Aura: mouth open, bellowing at his bellies (wider on each revive)
        const bellow = pose * (0.14 + Math.abs(Math.sin(ctx.t * 7.5)) * 0.06) + pulse * 0.12;
        jawRef.current.rotation.x = 0.06 + laugh + bellow + wCast * 0.14 + unleash * 0.1;
      }

      // ---- Eyes: glowing cyan, burning hotter in the aura ----
      for (const mat of pupilMatRefs.current) {
        if (!mat) continue;
        mat.color.copy(EYE_CYAN).lerp(EYE_AURA, fx);
        mat.emissive.copy(EYE_CYAN_EMISSIVE).lerp(EYE_AURA_EMISSIVE, fx);
        mat.emissiveIntensity = 1.6 + fx * (2.2 + pulse * 1.2) + Math.sin(ctx.t * (6 + fx * 10)) * (0.15 + fx * 0.25);
      }

      // ---- Q Skeleton Ball unleashed: both arms swing low and forward, open palms pushing it off ----
      // (replaces the base throw's punch while it plays; the ball itself already rolls in the sim)
      if (unleash > 0.005) {
        for (const [arm, side] of [
          [refs.armR.current, 1],
          [refs.armL.current, -1],
        ] as const) {
          if (!arm) continue;
          arm.rotation.x += (UNLEASH_ARM_X - arm.rotation.x) * unleash;
          arm.rotation.y -= arm.rotation.y * unleash;
          arm.rotation.z += (side * UNLEASH_ARM_Z - arm.rotation.z) * unleash;
        }
        // Eyes kept on the ball as he leans in after it
        if (refs.head.current) refs.head.current.rotation.x -= unleash * UNLEASH_LEAN * 1.4;
      }

      // ---- W Bone Wall summon gesture on left arm ----
      if (wCast > 0.01 && refs.armL.current && pose < 0.2) {
        refs.armL.current.rotation.x += -1.35 * wCast;
        refs.armL.current.rotation.z += 0.35 * wCast;
      }

      // ---- E Requiem: arms spread wide, palms up, chin up ----
      for (const [arm, side] of [
        [refs.armR.current, 1],
        [refs.armL.current, -1],
      ] as const) {
        if (!arm || pose <= 0.005) continue;
        // Just above horizontal, swaying to his own beat; each revive lifts them higher
        const lift = Math.sin(ctx.t * 2.6 + (side === 1 ? 0 : 0.6)) * 0.06 + pulse * 0.32;
        arm.rotation.x = arm.rotation.x * (1 - pose) + (-0.2 + Math.sin(ctx.t * 1.9) * 0.04) * pose;
        arm.rotation.y = arm.rotation.y * (1 - pose);
        arm.rotation.z = arm.rotation.z * (1 - pose) + side * (1.68 + lift) * pose;
      }
      handRefs.current.forEach((hand, i) => {
        if (!hand) return;
        const side = i === 1 ? 1 : -1;
        // Rolled about the arm so the open palms face the sky (Q: wrists opened back after the ball)
        hand.rotation.set(-0.15 - pose * 0.2 + unleash * UNLEASH_WRIST_X, side * 1.45 * pose, 0);
      });
      if (refs.head.current && pose > 0.005) {
        refs.head.current.rotation.x += -0.3 * pose;
        refs.head.current.rotation.z += Math.sin(ctx.t * 1.8) * 0.06 * pose;
      }
      // Feet dangle, toes down, as he glides (no stride)
      for (const [foot, side] of [
        [refs.footL.current, -1],
        [refs.footR.current, 1],
      ] as const) {
        if (!foot || pose <= 0.005) continue;
        const dangle = 0.36 + Math.sin(ctx.t * 2.4 + side) * 0.07;
        foot.rotation.x = foot.rotation.x * (1 - pose) + dangle * pose;
        foot.position.y = foot.position.y * (1 - pose) + 0.31 * pose;
      }

      // Hands busy: no ball in hand while the aura is on
      if (refs.heldBall.current && pose > 0.02) {
        refs.heldBall.current.scale.multiplyScalar(Math.max(0.001, 1 - pose));
      }

      // ---- Rim glow hugging him (follows the glide) ----
      if (haloRef.current && haloMatRef.current) {
        haloRef.current.visible = fx > 0.03;
        if (haloRef.current.visible) {
          const breathe = 1 + Math.sin(ctx.t * 3.2) * 0.035 + pulse * 0.08;
          haloRef.current.scale.set(0.62 * breathe, 0.86 * breathe, 0.56 * breathe);
          haloMatRef.current.opacity = fx * (0.3 + pulse * 0.2);
        }
      }

      // ---- Aura: rising violet & gold smoke, upward wind, a light shaft from above ----
      if (requiemFxRef.current) {
        requiemFxRef.current.visible = fx > 0.03;
        if (requiemFxRef.current.visible) {
          if (groundRingMatRef.current) {
            groundRingMatRef.current.opacity = fx * (0.55 + Math.sin(ctx.t * 6) * 0.15 + pulse * 0.3);
          }
          if (groundPoolMatRef.current) groundPoolMatRef.current.opacity = fx * 0.3;
          if (shaftRef.current && shaftMatRef.current) {
            shaftRef.current.rotation.y = ctx.t * 0.35;
            shaftMatRef.current.opacity = fx * (0.075 + Math.sin(ctx.t * 2.1) * 0.02 + pulse * 0.06);
          }
          for (let i = 0; i < PLUME_COUNT; i++) {
            const plume = plumeRefs.current[i];
            const mat = plumeMatRefs.current[i];
            if (!plume || !mat) continue;
            const gold = i % 2 === 1;
            const p = (ctx.t * (gold ? 0.5 : 0.38) + i / PLUME_COUNT) % 1;
            const a = (i / PLUME_COUNT) * Math.PI * 2 + ctx.t * (gold ? 0.9 : -0.6) + p * 1.4;
            const rad = 0.34 + p * 0.3 + Math.sin(ctx.t * 1.7 + i) * 0.04;
            plume.position.set(Math.cos(a) * rad, 0.12 + p * 2.3, Math.sin(a) * rad);
            const size = (gold ? 0.09 : 0.14) + p * (gold ? 0.14 : 0.26);
            plume.scale.set(size, size * 1.35, size);
            const life = Math.sin(p * Math.PI);
            mat.opacity = fx * life * (gold ? 0.55 : 0.42);
          }
          for (let i = 0; i < STREAK_COUNT; i++) {
            const streak = streakRefs.current[i];
            const mat = streakMatRefs.current[i];
            if (!streak || !mat) continue;
            const p = (ctx.t * 1.8 + (i * 0.37) % 1) % 1;
            const a = (i / STREAK_COUNT) * Math.PI * 2 + i * 0.7;
            const rad = 0.52 + (i % 3) * 0.1;
            streak.position.set(Math.cos(a) * rad, 0.2 + p * 2.4, Math.sin(a) * rad);
            streak.scale.set(1, 0.6 + p * 0.8, 1);
            mat.opacity = fx * Math.sin(p * Math.PI) * 0.7;
          }
        }
      }
    },
    [refs],
  );

  return (
    <WarriorShell
      simulation={simulation}
      team={team}
      slot={slot}
      refs={refs}
      animate={animate}
      ultSignal={SKELLY_ULT}
      ultParts={ultParts}
    >
      {/* Requiem aura (on the turf): a light shaft from above, rising violet & gold smoke, upward wind */}
      <group ref={requiemFxRef} visible={false}>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.84, 32]} />
          <meshBasicMaterial ref={groundPoolMatRef} color={AURA_VIOLET_DEEP} transparent opacity={0.3} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.036, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.66, 0.84, 40]} />
          <meshBasicMaterial
            ref={groundRingMatRef}
            color={AURA_GOLD}
            transparent
            opacity={0.6}
            depthWrite={false}
            blending={AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
        <mesh ref={shaftRef} position={[0, 1.7, 0]}>
          <coneGeometry args={[0.95, 3.4, 28, 1, true]} />
          <meshBasicMaterial
            ref={shaftMatRef}
            color={AURA_GOLD_LIGHT}
            transparent
            opacity={0.08}
            depthWrite={false}
            side={DoubleSide}
            blending={AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
        {Array.from({ length: PLUME_COUNT }).map((_, i) => {
          const gold = i % 2 === 1;
          return (
            <mesh
              key={`plume-${i}`}
              ref={(el) => {
                plumeRefs.current[i] = el;
              }}
            >
              <sphereGeometry args={[1, 10, 8]} />
              <meshBasicMaterial
                ref={(el) => {
                  plumeMatRefs.current[i] = el;
                }}
                color={gold ? AURA_GOLD : i % 4 === 0 ? AURA_VIOLET_DEEP : AURA_VIOLET}
                transparent
                opacity={0.4}
                depthWrite={false}
                blending={gold ? AdditiveBlending : undefined}
                toneMapped={false}
              />
            </mesh>
          );
        })}
        {Array.from({ length: STREAK_COUNT }).map((_, i) => (
          <mesh
            key={`streak-${i}`}
            ref={(el) => {
              streakRefs.current[i] = el;
            }}
          >
            <boxGeometry args={[0.014, 0.42, 0.014]} />
            <meshBasicMaterial
              ref={(el) => {
                streakMatRefs.current[i] = el;
              }}
              color={i % 2 === 0 ? '#fff7d6' : '#e9d5ff'}
              transparent
              opacity={0.6}
              depthWrite={false}
              blending={AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      <group ref={bodyBounceRef}>
        {/* Requiem rim glow hugging his body (a soft violet back-lit outline) */}
        <mesh ref={haloRef} position={[0, 0.86, 0.04]} visible={false}>
          <sphereGeometry args={[1, 20, 16]} />
          <meshBasicMaterial
            ref={haloMatRef}
            color="#c084fc"
            transparent
            opacity={0.3}
            depthWrite={false}
            side={BackSide}
            blending={AdditiveBlending}
            toneMapped={false}
          />
        </mesh>

        {/* ---- Bony Lower Legs & Chunky Blue Mid-Top Sneakers ---- */}
        {([-1, 1] as const).map((side) => (
          <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.19, 0.31, 0]}>
            {/* Knee condyle knobs + tibia bone */}
            <Blob radius={0.052} position={[-0.022, -0.01, 0.01]} color={BONE} roughness={0.52} />
            <Blob radius={0.052} position={[0.022, -0.01, 0.01]} color={BONE} roughness={0.52} />
            <Cylinder radiusTop={0.038} radiusBottom={0.034} height={0.13} position={[0, -0.07, 0]} color={BONE} roughness={0.52} castShadow />

            {/* Sneaker mid-top ankle collar */}
            <Cylinder radiusTop={0.088} radiusBottom={0.094} height={0.085} position={[0, -0.155, 0.01]} color={SNEAKER_BLUE} roughness={0.65} castShadow />
            <Torus radius={0.088} tube={0.017} position={[0, -0.115, 0.01]} rotation={[Math.PI / 2, 0, 0]} color="#3b82f6" roughness={0.6} />

            {/* Blue canvas shoe upper */}
            <Blob radius={1} position={[0, -0.215, 0.045]} scale={[0.105, 0.072, 0.165]} color={SNEAKER_BLUE} roughness={0.65} castShadow />
            {/* Team-colored heel tab */}
            <Box size={[0.055, 0.07, 0.03]} radius={0.01} position={[0, -0.18, -0.095]} color={palette.primary} roughness={0.5} />
            {/* White rubber toe cap */}
            <Blob radius={1} position={[0, -0.225, 0.145]} scale={[0.098, 0.058, 0.082]} color={SNEAKER_WHITE} roughness={0.4} castShadow />
            {/* Thick white rubber outsole */}
            <Box size={[0.205, 0.042, 0.33]} radius={0.018} position={[0, -0.268, 0.06]} color={SNEAKER_WHITE} roughness={0.45} castShadow />
            {/* 3 white crisscross shoelaces */}
            {[0, 1, 2].map((l) => (
              <Capsule
                key={l}
                radius={0.009}
                length={0.085}
                position={[0, -0.155 - l * 0.024, 0.095 + l * 0.025]}
                rotation={[0, (l % 2 === 0 ? 1 : -1) * 0.24, Math.PI / 2]}
                color={SNEAKER_WHITE}
                roughness={0.5}
              />
            ))}
            {/* Cute loose white lace tails sticking out to the sides (as in Image 1) */}
            <Capsule
              radius={0.008}
              length={0.075}
              position={[side * 0.115, -0.245, 0.09]}
              rotation={[0.2, 0, Math.PI / 2 + side * 0.35]}
              color={SNEAKER_WHITE}
              roughness={0.5}
            />
          </group>
        ))}

        {/* ---- Tattered Blue Denim Shorts, Leather Belt, Skull Buckle & Hip Dagger ---- */}
        <group position={[0, 0.37, 0.02]}>
          {/* Main denim shorts pelvis */}
          <Cylinder radiusTop={0.285} radiusBottom={0.275} height={0.18} radialSegments={22} position={[0, 0, 0]} color={DENIM} roughness={0.82} castShadow />
          {/* Distressed denim rip patch on left thigh */}
          <Box size={[0.075, 0.04, 0.02]} radius={0.006} position={[-0.17, -0.05, 0.21]} rotation={[0, -0.45, 0.1]} color={BONE_SHADE} roughness={0.6} />
          {/* Short leg cuffs + jagged tattered denim triangles */}
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * 0.17, -0.09, 0]}>
              <Cylinder radiusTop={0.125} radiusBottom={0.132} height={0.11} radialSegments={16} color={DENIM} roughness={0.82} castShadow />
              {[0, 1, 2, 3, 4, 5].map((t) => {
                const a = (t / 6) * Math.PI * 2 + side * 0.3;
                return (
                  <Cone
                    key={t}
                    radius={0.036}
                    height={0.065}
                    radialSegments={4}
                    position={[Math.cos(a) * 0.122, -0.065, Math.sin(a) * 0.122]}
                    rotation={[Math.PI, a, 0]}
                    color={t % 2 === 0 ? DENIM : DENIM_DARK}
                    roughness={0.85}
                  />
                );
              })}
            </group>
          ))}

          {/* Brown leather belt + belt loops */}
          <Cylinder radiusTop={0.296} radiusBottom={0.292} height={0.062} radialSegments={24} position={[0, 0.068, 0]} color={LEATHER} roughness={0.68} />
          {[-0.75, 0.75, -2.2, 2.2].map((a, idx) => (
            <Box
              key={idx}
              size={[0.028, 0.076, 0.025]}
              radius={0.006}
              position={[Math.sin(a) * 0.298, 0.068, Math.cos(a) * 0.298]}
              rotation={[0, a, 0]}
              color={DENIM_DARK}
              roughness={0.8}
            />
          ))}

          {/* Ivory Skull-and-Crossbones Belt Buckle (lights up with ultSignal!) */}
          <group ref={ultPart(ultParts, 1)} position={[0, 0.062, 0.298]}>
            {/* Crossed mini bones behind skull */}
            {([-1, 1] as const).map((diag) => (
              <group key={diag} rotation={[0, 0, diag * 0.68]}>
                <Capsule radius={0.015} length={0.15} color={BONE_LIGHT} roughness={0.48} />
                {([-1, 1] as const).map((end) => (
                  <Blob key={end} radius={0.022} position={[0, end * 0.082, 0]} scale={[1.3, 0.85, 0.9]} color={BONE_LIGHT} roughness={0.48} />
                ))}
              </group>
            ))}
            {/* Mini buckle skull */}
            <Blob radius={0.062} position={[0, 0.01, 0.018]} scale={[1.05, 0.96, 0.72]} color={BONE_LIGHT} roughness={0.45} />
            <Box size={[0.058, 0.036, 0.04]} radius={0.01} position={[0, -0.042, 0.02]} color={BONE_LIGHT} roughness={0.45} />
            {[-1, 1].map((s) => (
              <Blob key={s} radius={0.016} position={[s * 0.022, 0.012, 0.056]} color={SOCKET} />
            ))}
            <Cone radius={0.01} height={0.018} radialSegments={3} position={[0, -0.012, 0.06]} rotation={[0, 0, Math.PI]} color={SOCKET} />
          </group>

          {/* Tiny Sheathed Blade at left hip (-X) with bone-end pommel */}
          <group ref={daggerRef} position={[-0.3, 0.055, 0.1]} rotation={[0.28, 0.15, -0.38]}>
            {/* Brown leather scabbard */}
            <Cylinder radiusTop={0.036} radiusBottom={0.024} height={0.21} position={[0, -0.08, 0]} color={LEATHER_DARK} roughness={0.72} castShadow />
            {/* Silver metal chape tip */}
            <Cone radius={0.026} height={0.07} radialSegments={6} position={[0, -0.215, 0]} rotation={[Math.PI, 0, 0]} color="#94a3b8" metalness={0.7} roughness={0.3} />
            {/* Crossguard */}
            <Box size={[0.11, 0.024, 0.04]} radius={0.008} position={[0, 0.032, 0]} color="#cbd5e1" metalness={0.6} roughness={0.35} />
            {/* Bone hilt & double-knob bone pommel */}
            <Cylinder radiusTop={0.02} radiusBottom={0.022} height={0.075} position={[0, 0.08, 0]} color={BONE} roughness={0.5} />
            <Blob radius={0.024} position={[-0.016, 0.125, 0]} color={BONE_LIGHT} roughness={0.48} />
            <Blob radius={0.024} position={[0.016, 0.125, 0]} color={BONE_LIGHT} roughness={0.48} />
          </group>
        </group>

        {/* ---- Oversized Protruding Round Bone Belly ---- */}
        <group ref={bellyRef} position={[0, 0.56, 0.085]}>
          <Blob
            radius={0.315}
            segments={28}
            scale={[1.06, 0.92, 1.04]}
            color={BONE}
            roughness={0.54}
            castShadow
          />
          {/* Subtle cartoon bone-surface dimples */}
          <Blob radius={0.022} position={[-0.14, 0.07, 0.27]} scale={[1, 0.8, 0.4]} color={BONE_SHADE} roughness={0.7} />
          <Blob radius={0.015} position={[-0.17, 0.03, 0.25]} scale={[1, 0.8, 0.4]} color={BONE_SHADE} roughness={0.7} />
          {/* Cute sculpted belly-button ring + sunken navel dimple */}
          <group position={[0, -0.025, 0.312]} rotation={[0.08, 0, 0]}>
            <Torus radius={0.034} tube={0.014} color={BONE_LIGHT} roughness={0.5} />
            <Blob radius={0.022} position={[0, 0, -0.008]} scale={[1, 1, 0.5]} color="#8c7a62" roughness={0.85} />
          </group>
        </group>

        {/* ---- Thick Cartoon Ribcage, Sternum, Spine & Clavicles ---- */}
        <group ref={chestRef} position={[0, 0.83, 0.02]}>
          {/* Dark inner chest shadow so individual ivory ribs pop with high contrast */}
          <Blob radius={0.215} position={[0, 0.01, -0.01]} scale={[1.06, 0.88, 0.86]} color="#26201a" roughness={0.95} />

          {/* Spine vertebrae column down the back */}
          {[0, 1, 2, 3, 4].map((v) => (
            <group key={v} position={[0, -0.14 + v * 0.075, -0.19]}>
              <Cylinder radiusTop={0.042} radiusBottom={0.045} height={0.055} color={BONE_SHADE} roughness={0.58} />
              <Blob radius={0.026} position={[0, 0, -0.038]} scale={[0.8, 0.8, 1.2]} color={BONE} roughness={0.55} />
            </group>
          ))}

          {/* Front vertical sternum bone */}
          <Capsule radius={0.036} length={0.17} position={[0, 0.03, 0.215]} rotation={[-0.12, 0, 0]} color={BONE_LIGHT} roughness={0.5} castShadow />
          <Blob radius={0.034} position={[0, -0.08, 0.235]} scale={[1.1, 0.8, 0.8]} color={BONE} roughness={0.5} />

          {/* 4 pairs of thick curved cartoon ribs hugging over the big belly */}
          {[
            { y: 0.11, rx: 0.245, rz: 0.2, tilt: 0.08, tube: 0.03 },
            { y: 0.04, rx: 0.285, rz: 0.23, tilt: 0.12, tube: 0.032 },
            { y: -0.03, rx: 0.305, rz: 0.25, tilt: 0.18, tube: 0.032 },
            { y: -0.1, rx: 0.295, rz: 0.24, tilt: 0.26, tube: 0.029 },
          ].map((rib, idx) =>
            ([-1, 1] as const).map((side) => (
              <group
                key={`${idx}-${side}`}
                position={[0, rib.y, 0.01]}
                rotation={[rib.tilt, side === 1 ? -Math.PI * 0.48 : -Math.PI * 0.52, 0]}
                scale={[rib.rz / rib.rx, 1, 1]}
              >
                <Torus
                  radius={rib.rx}
                  tube={rib.tube}
                  arc={Math.PI * 0.92}
                  rotation={[Math.PI / 2, 0, side === 1 ? 0.06 : Math.PI + 0.02]}
                  color={idx % 2 === 0 ? BONE_LIGHT : BONE}
                  roughness={0.52}
                  castShadow={idx < 2}
                />
              </group>
            )),
          )}

          {/* Curved collarbones / clavicles & knobby shoulder sockets */}
          {([-1, 1] as const).map((side) => (
            <group key={side}>
              <Capsule
                radius={0.028}
                length={0.22}
                position={[side * 0.15, 0.155, 0.11]}
                rotation={[0.25, -side * 0.38, Math.PI / 2 - side * 0.14]}
                color={BONE_LIGHT}
                roughness={0.5}
                castShadow
              />
              <Blob radius={0.058} position={[side * 0.31, 0.135, 0.01]} color={BONE} roughness={0.52} />
            </group>
          ))}

          {/* Neck vertebrae */}
          <Cylinder radiusTop={0.052} radiusBottom={0.06} height={0.13} position={[0, 0.21, 0.01]} color={BONE_SHADE} roughness={0.56} />
        </group>

        {/* ---- Skeletal Arms, Blue Wristbands, Bony Hands & Held Skeleton Ball ---- */}
        {([-1, 1] as const).map((side) => (
          <group
            key={side}
            ref={side === 1 ? refs.armR : refs.armL}
            position={[side * 0.33, 0.96, 0.02]}
            rotation={[-0.14, 0, side * 0.32]}
          >
            {/* Humerus upper arm bone + elbow condyles */}
            <Capsule radius={0.036} length={0.15} position={[0, -0.1, 0]} color={BONE} roughness={0.52} castShadow />
            <Blob radius={0.044} position={[-0.016, -0.2, 0]} color={BONE_LIGHT} roughness={0.52} />
            <Blob radius={0.044} position={[0.016, -0.2, 0]} color={BONE_LIGHT} roughness={0.52} />
            {/* Forearm bone */}
            <Capsule radius={0.033} length={0.13} position={[0, -0.29, 0.02]} rotation={[-0.18, 0, 0]} color={BONE} roughness={0.52} castShadow />
            {/* Blue sweatband wristband (+ subtle team stripe) */}
            <group position={[0, -0.375, 0.038]} rotation={[-0.18, 0, 0]}>
              <Cylinder radiusTop={0.068} radiusBottom={0.07} height={0.076} radialSegments={18} castShadow>
                <Cloth color={WRIST_BLUE} />
              </Cylinder>
              <Torus radius={0.069} tube={0.009} rotation={[Math.PI / 2, 0, 0]} color={palette.light} roughness={0.45} />
            </group>
            {/* Cartoon skeletal hand + 4 bony fingers */}
            <group
              ref={(el) => {
                handRefs.current[side === 1 ? 1 : 0] = el;
              }}
              position={[0, -0.44, 0.05]}
              rotation={[-0.15, 0, 0]}
            >
              <Blob radius={0.056} scale={[1.05, 0.78, 0.75]} color={BONE_LIGHT} roughness={0.5} castShadow />
              {[-1.5, -0.5, 0.5, 1.5].map((f, fi) => (
                <Capsule
                  key={fi}
                  radius={0.015}
                  length={0.055}
                  position={[f * 0.024, -0.052, 0.012]}
                  rotation={[0.35, 0, f * 0.08]}
                  color={BONE_LIGHT}
                  roughness={0.5}
                />
              ))}
              {/* Thumb */}
              <Capsule
                radius={0.016}
                length={0.045}
                position={[-side * 0.058, -0.015, 0.028]}
                rotation={[0.4, 0, -side * 0.6]}
                color={BONE_LIGHT}
                roughness={0.5}
              />
            </group>

            {side === 1 && (
              <group ref={refs.heldBall} position={[0.04, -0.48, 0.19]} scale={0.56}>
                <ProjectileCore visualType="skelly_ball" team={team} />
              </group>
            )}
          </group>
        ))}

        {/* ---- Expressive Cartoon Skull Head & Red Pirate Bandana ---- */}
        <group ref={refs.head} position={[0, 1.19, 0.03]}>
          {/* Rounded skull cranium */}
          <Blob radius={0.285} segments={28} scale={[1.05, 0.98, 0.98]} color={BONE_LIGHT} roughness={0.48} castShadow />
          {/* Prominent cute cartoon cheekbones */}
          {([-1, 1] as const).map((side) => (
            <Blob
              key={side}
              radius={0.11}
              position={[side * 0.175, -0.065, 0.155]}
              scale={[1.05, 0.72, 0.85]}
              color={BONE_LIGHT}
              roughness={0.48}
            />
          ))}
          {/* Upper muzzle / tooth arch */}
          <Box size={[0.25, 0.09, 0.18]} radius={0.035} position={[0, -0.125, 0.17]} color={BONE_LIGHT} roughness={0.48} castShadow />
          {/* Dark inner mouth cavity */}
          <Box size={[0.21, 0.085, 0.12]} radius={0.02} position={[0, -0.165, 0.17]} color={SOCKET} roughness={0.85} />
          {/* Upper cartoon teeth */}
          {[-2, -1, 0, 1, 2].map((t) => (
            <Box
              key={`ut-${t}`}
              size={[0.038, 0.042, 0.032]}
              radius={0.008}
              position={[t * 0.043, -0.152, 0.246 - Math.abs(t) * 0.012]}
              color="#ffffff"
              roughness={0.35}
            />
          ))}

          {/* Animated lower jaw + lower teeth */}
          <group ref={jawRef} position={[0, -0.185, 0.06]}>
            <Box size={[0.235, 0.082, 0.2]} radius={0.036} position={[0, -0.035, 0.105]} color={BONE} roughness={0.5} castShadow />
            {[-1.5, -0.5, 0.5, 1.5].map((t, ti) => (
              <Box
                key={`lt-${ti}`}
                size={[0.04, 0.038, 0.03]}
                radius={0.008}
                position={[t * 0.045, 0.008, 0.182 - Math.abs(t) * 0.01]}
                color="#ffffff"
                roughness={0.35}
              />
            ))}
          </group>

          {/* Deep dark eye sockets + inverted-heart nasal cavity */}
          {([-1, 1] as const).map((side) => (
            <Blob
              key={`sock-${side}`}
              radius={0.082}
              position={[side * 0.112, 0.015, 0.232]}
              scale={[1.05, 1.08, 0.52]}
              color={SOCKET}
              roughness={0.85}
            />
          ))}
          <group position={[0, -0.062, 0.268]}>
            <Cone radius={0.032} height={0.056} radialSegments={4} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.45]} color={SOCKET} roughness={0.85} />
          </group>

          {/* Normal Face: glowing cyan pupils (burning hotter during Requiem!) */}
          <group ref={refs.face}>
            {([-1, 1] as const).map((side, idx) => (
              <group key={side} position={[side * 0.112, 0.015, 0.268]}>
                <mesh scale={[1, 1, 0.55]}>
                  <sphereGeometry args={[0.036, 14, 12]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      pupilMatRefs.current[idx] = el;
                    }}
                    color="#3cf0ff"
                    emissive="#06b6d4"
                    emissiveIntensity={1.6}
                    roughness={0.2}
                  />
                </mesh>
                <mesh position={[0.012, 0.014, 0.018]}>
                  <sphereGeometry args={[0.011, 8, 6]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}
          </group>

          {/* Hurt & KO expressions inside the eye sockets */}
          <group ref={refs.faceHurt} visible={false}>
            <SquintEye side={1} position={[-0.112, 0.015, 0.272]} size={0.058} color="#3cf0ff" />
            <SquintEye side={-1} position={[0.112, 0.015, 0.272]} size={0.058} color="#3cf0ff" />
          </group>
          <group ref={refs.faceKo} visible={false}>
            <KoEye position={[-0.112, 0.015, 0.272]} size={0.058} color="#3cf0ff" />
            <KoEye position={[0.112, 0.015, 0.272]} size={0.058} color="#3cf0ff" />
          </group>

          {/* Red Pirate Bandana (cap + brow fold + side knot & fluttering tails) */}
          <group ref={ultPart(ultParts, 0)}>
            {/* Bandana skullcap dome */}
            <Blob
              radius={0.296}
              segments={26}
              theta={[0, Math.PI * 0.46]}
              position={[0, 0.03, -0.005]}
              scale={[1.05, 0.96, 1.0]}
              color={BANDANA_RED}
              roughness={0.72}
              castShadow
            />
            {/* Thick folded bandana headband */}
            <Torus
              radius={0.278}
              tube={0.044}
              position={[0, 0.115, 0.005]}
              rotation={[Math.PI / 2 + 0.08, 0, 0]}
              scale={[1.05, 0.99, 1]}
              color={BANDANA_RED}
              roughness={0.7}
              castShadow
            />
            <Torus
              radius={0.281}
              tube={0.012}
              position={[0, 0.095, 0.008]}
              rotation={[Math.PI / 2 + 0.08, 0, 0]}
              scale={[1.05, 0.99, 1]}
              color={BANDANA_DARK}
              roughness={0.75}
            />
            {/* Side pirate knot & two fluttering bandana tails on his left (-X) */}
            <group position={[-0.285, 0.095, -0.09]}>
              <Blob radius={0.056} scale={[1.1, 0.95, 1.05]} color={BANDANA_RED} roughness={0.7} castShadow />
              {[0, 1].map((ti) => (
                <group
                  key={ti}
                  ref={(el) => {
                    bandanaTailRefs.current[ti] = el;
                  }}
                  position={[-0.03, ti === 0 ? 0.02 : -0.025, -0.02]}
                >
                  <Chain
                    count={2}
                    joint={(j) => ({
                      position: [j === 0 ? -0.07 : -0.09, j === 0 ? (ti === 0 ? 0.03 : -0.03) : -0.02, -0.02],
                    })}
                    render={(j) => (
                      <Cone
                        radius={j === 0 ? 0.048 : 0.034}
                        height={0.13}
                        radialSegments={6}
                        rotation={[0, 0, Math.PI / 2]}
                        scale={[1, 1, 0.36]}
                        color={ti === 0 ? BANDANA_RED : BANDANA_DARK}
                        roughness={0.72}
                      />
                    )}
                  />
                </group>
              ))}
            </group>
          </group>
        </group>
      </group>
    </WarriorShell>
  );
}
