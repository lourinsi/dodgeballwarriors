import { useCallback, useRef } from 'react';
import { AdditiveBlending, type Group, type MeshBasicMaterial } from 'three';
import { getTeamPalette } from '../../engine/constants';
import { getActiveCourtBounds } from '../../engine/deathmatch';
import { ownerSlotOf } from '../../engine/teams';
import {
  SOLAR_WIND_RADIUS,
  SUN_COUNTER_ORB_MAX,
  SUN_COUNTER_ORB_RING_RADIUS,
  SUN_COUNTER_ORB_SIZE_MULT,
  SUN_COUNTER_ORB_SPIN_DIR,
  SUNRAY_END_ANIM_SEC,
} from '../../engine/warriors/constants/sun_skills';
import { sunCounterOrbSizeMult, sunNextCounterOrbIndex, sunOrbSlotAngle, sunReleaseShoulderAngle } from '../../engine/warriors/sun';
import type { SunOrbOrigin } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, ultPart, useRigRefs, useUltParts, type RigAnimContext, type RigProps, type UltSignalStyle } from './rigKit';
import { Blob, Box, Capsule, Cloth, Cone, Cylinder, KoEye, SquintEye, Torus, Wrap } from './rigParts';

const GOLD = '#ffcf3a';
const RAY = '#f28c28';
const BRONZE = '#c4692b';
const BRONZE_DARK = '#8a431a';
const INK = '#5a2a06';
const RAYS = 14;
/** Solar Wind streaks: [radius as a share of the field, height, arc length (rad)] */
const WIND_STREAKS: readonly (readonly [number, number, number])[] = [
  [0.38, 0.95, 1.5],
  [0.52, 0.3, 1.2],
  [0.66, 0.7, 1.35],
  [0.8, 0.18, 1.0],
  [0.9, 0.5, 1.15],
  [0.97, 0.85, 0.8],
];
/** While armed (waiting for a ball) the swirl hugs Sun at this share of the field */
const WIND_ARMED_SCALE = 0.3;

/** How each kind of orbiting counter-orb tints the ring, the release-shoulder mark and its own halo */
interface OrbTint {
  /** The ring line while this orb is the next to fire */
  ring: string;
  /** The release mark's ring and chevron: this orb next in line, and this orb launching */
  mark: string;
  markLaunch: string;
  arrow: string;
  arrowLaunch: string;
  /** Its halo: next in line, armed, and paused (Sunray running) */
  haloNext: string;
  halo: string;
  haloPaused: string;
  haloOpacity: number;
  haloOpacityPaused: number;
}
const ORB_TINTS: Readonly<Record<SunOrbOrigin, OrbTint>> = {
  sunray_q: {
    ring: '#fff4b8',
    mark: '#fff7c2',
    markLaunch: '#ffffff',
    arrow: '#fff4b8',
    arrowLaunch: '#ffffff',
    haloNext: '#ffffff',
    halo: '#fff5b8',
    haloPaused: '#ffd447',
    haloOpacity: 0.34,
    haloOpacityPaused: 0.22,
  },
  solar_wind_w: {
    ring: '#ff944d',
    mark: '#ff7b29',
    markLaunch: '#ff6a1a',
    arrow: '#ff6a1a',
    arrowLaunch: '#ff4500',
    haloNext: '#ff6a1a',
    halo: '#dc2626',
    haloPaused: '#dc2626',
    haloOpacity: 0.42,
    haloOpacityPaused: 0.32,
  },
  fused: {
    ring: '#ffd08a',
    mark: '#ffb84d',
    markLaunch: '#fff3c4',
    arrow: '#ffa726',
    arrowLaunch: '#fff3c4',
    haloNext: '#ffd27a',
    halo: '#ff9a1f',
    haloPaused: '#ff9a1f',
    // (faint: the halo adds its light to the dark crust plates, which would read as plain orange)
    haloOpacity: 0.16,
    haloOpacityPaused: 0.14,
  },
};

/** E ready: the ray crown blazes white-gold, radiating solar shimmer */
const SUN_ULT: UltSignalStyle = { glow: '#fff1a8', tint: '#fff7d6', tintMix: 0.5, glowIntensity: 1.6, ring: '#fde047', spark: '#fffbeb', motion: 'orbit', height: 1.6 };

/** Radiant sun-disk warrior: spinning ray crown, spiral eye, zigzag grin, bronze sun-mail, team cloak */

export function SunRig({ simulation, team, slot = team }: RigProps) {
  const refs = useRigRefs();
  const ultParts = useUltParts();
  const cloth = getTeamPalette(team).primary;
  const raysRef = useRef<Group>(null);
  const spiralRef = useRef<Group>(null);
  const cloakRef = useRef<Group>(null);
  const aimRef = useRef<Group>(null);
  const windRef = useRef<Group>(null);
  const windSwirlRef = useRef<Group>(null);
  const windEdgeRef = useRef<Group>(null);
  const windEdgeMatRef = useRef<MeshBasicMaterial>(null);
  const windScaleRef = useRef(0);
  const miniOrbRef = useRef<Group>(null);
  const counterOrbsRef = useRef<(Group | null)[]>([]);
  const counterOrbGoldRefs = useRef<(Group | null)[]>([]);
  const counterOrbBurntRefs = useRef<(Group | null)[]>([]);
  const counterOrbFusedRefs = useRef<(Group | null)[]>([]);
  const counterOrbHaloRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const counterOrbRingMatRef = useRef<MeshBasicMaterial>(null);
  const counterOrbRingRef = useRef<Group>(null);
  const releaseMarkRef = useRef<Group>(null);
  const releaseMarkRingMatRef = useRef<MeshBasicMaterial>(null);
  const releaseMarkArrowMatRef = useRef<MeshBasicMaterial>(null);
  const handGlowRef = useRef<Group>(null);
  const mouthGlowRef = useRef<Group>(null);

  const animate = useCallback((ctx: RigAnimContext) => {
    const f = ctx.fighter;
    const channeling = f.sunrayTimer > 0 && !ctx.isKo;
    const retracting = !channeling && f.sunrayEndTimer > 0 && !ctx.isKo;
    const retractU = retracting ? Math.min(1, Math.max(0, 1 - f.sunrayEndTimer / SUNRAY_END_ANIM_SEC)) : 0;
    const swallow = retracting ? Math.sin(retractU * Math.PI) : 0;
    const spin = channeling ? 9 : retracting ? 2 + (1 - retractU) * 7 : ctx.taunting ? 6 : 0.6 + ctx.speedNorm * 1.5;
    if (raysRef.current) raysRef.current.rotation.z += ctx.dt * spin;
    if (spiralRef.current) spiralRef.current.rotation.z -= ctx.dt * (channeling ? 9 : retracting ? 3 + (1 - retractU) * 6 : 3);
    if (cloakRef.current) {
      cloakRef.current.rotation.x =
        0.18 + ctx.speedNorm * 0.35 + (ctx.airborne ? 0.5 : 0) + (channeling ? 0.55 + Math.sin(ctx.t * 22) * 0.12 : Math.sin(ctx.t * 6) * 0.05);
    }

    // ---- Sunray: turn toward the beam lane and brace with both hands forward ----
    if (aimRef.current) {
      let yaw = 0;
      if (channeling) {
        const bounds = getActiveCourtBounds(ctx.state);
        const targetZ = f.team === 0 ? bounds.p2BaselineZ : bounds.p1BaselineZ;
        const dx = (f.sunrayX - f.x) * (f.team === 0 ? -1 : 1);
        yaw = Math.atan2(dx, Math.abs(targetZ - f.z));
      }
      aimRef.current.rotation.y += (yaw - aimRef.current.rotation.y) * Math.min(1, ctx.dt * 18);
      aimRef.current.position.z = channeling ? -0.05 : 0;
    }
    if (channeling) {
      for (const [arm, side] of [
        [refs.armR.current, 1],
        [refs.armL.current, -1],
      ] as const) {
        if (arm) arm.rotation.set(-1.5 + Math.sin(ctx.t * 40) * 0.03, 0, side * -0.2);
      }
      if (refs.head.current) refs.head.current.rotation.x = -0.12;
      if (refs.heldBall.current) refs.heldBall.current.visible = false;
    } else if (retracting) {
      // Head tilts slightly back as Sun slurps the shrinking ray back into his mouth
      if (refs.head.current) refs.head.current.rotation.x = -0.22 * swallow;
    }
    if (handGlowRef.current) {
      handGlowRef.current.visible = channeling;
      if (channeling) handGlowRef.current.scale.setScalar(0.85 + Math.sin(ctx.t * 34) * 0.15);
    }
    if (mouthGlowRef.current) {
      mouthGlowRef.current.visible = retracting;
      if (retracting) {
        mouthGlowRef.current.scale.setScalar(0.35 + swallow * 0.95);
      }
    }

    // ---- Solar Wind: a small swirl while armed, the full field while it blows ----
    const windArmed = f.sunWindArmed && !ctx.isKo;
    const blowing = windArmed && f.sunWindTimer > 0;
    const windTarget = blowing ? 1 : windArmed ? WIND_ARMED_SCALE : 0;
    windScaleRef.current += (windTarget - windScaleRef.current) * Math.min(1, ctx.dt * (blowing ? 14 : 8));
    const ws = windScaleRef.current;
    if (windRef.current) {
      windRef.current.visible = ws > 0.02;
      windRef.current.scale.set(ws, 1, ws);
      // Flicker as the wind runs out
      if (blowing && f.sunWindTimer < 0.4) windRef.current.visible = Math.sin(ctx.t * 50) > -0.3;
    }
    if (windSwirlRef.current) windSwirlRef.current.rotation.y += ctx.dt * (blowing ? 7 : 2.4);
    if (windEdgeRef.current) windEdgeRef.current.visible = blowing || ws > WIND_ARMED_SCALE + 0.05;
    if (windEdgeMatRef.current) windEdgeMatRef.current.opacity = 0.35 + Math.sin(ctx.t * 10) * 0.12;

    // ---- Floating mini sun orb bobbing over the shoulder (hidden while counter-orbs orbit) ----
    if (miniOrbRef.current) {
      miniOrbRef.current.visible = !channeling && !ctx.isKo && f.sunOrbCount <= 0;
      miniOrbRef.current.position.set(
        Math.cos(ctx.t * 1.4) * 0.5,
        1.25 + Math.sin(ctx.t * 2.2) * 0.07,
        -0.1 + Math.sin(ctx.t * 1.4) * 0.25,
      );
      miniOrbRef.current.rotation.y += ctx.dt * 2;
    }

    // ---- Orbiting counter-orbs: each on its own place on the ring for as long as it orbits, a look per
    //      origin, next-in-line highlight & release shoulder launch mark ----
    const orbCount = ctx.isKo ? 0 : Math.min(SUN_COUNTER_ORB_MAX, Math.max(0, f.sunOrbCount));
    const hasActiveLaunch =
      !ctx.isKo && ctx.state.sunOrbLaunches.some((l) => ownerSlotOf(l) === f.id);
    const showRing = orbCount > 0 || hasActiveLaunch;
    const armed = orbCount > 0 && !channeling;
    const localSign = team === 0 ? -1 : 1;
    const nextOrbIdx = armed
      ? sunNextCounterOrbIndex(f.sunOrbAngle, f.sunOrbs, f.sunOrbSlots, f.facingZ, SUN_COUNTER_ORB_SPIN_DIR).index
      : -1;
    const activeLaunch = !ctx.isKo
      ? ctx.state.sunOrbLaunches.find((l) => ownerSlotOf(l) === f.id)
      : undefined;
    // The orb the ring and the release mark announce: the one launching, else the next in line
    const markTint = ORB_TINTS[activeLaunch?.origin ?? f.sunOrbs[nextOrbIdx] ?? 'sunray_q'];
    if (counterOrbRingRef.current) {
      counterOrbRingRef.current.visible = showRing;
      if (showRing && counterOrbRingMatRef.current) {
        const ringPulse = armed ? 0.32 + Math.sin(ctx.t * 7.5) * 0.12 : 0.18;
        counterOrbRingMatRef.current.color.set(armed ? markTint.ring : '#ffd447');
        counterOrbRingMatRef.current.opacity = ringPulse;
      }
    }
    if (releaseMarkRef.current) {
      releaseMarkRef.current.visible = showRing;
      if (showRing) {
        const shoulderAngle = sunReleaseShoulderAngle(f.facingZ, SUN_COUNTER_ORB_SPIN_DIR);
        const sx = localSign * Math.cos(shoulderAngle) * SUN_COUNTER_ORB_RING_RADIUS;
        const sz = localSign * Math.sin(shoulderAngle) * SUN_COUNTER_ORB_RING_RADIUS;
        releaseMarkRef.current.position.set(sx, 0.74, sz);
        const pulse = 0.5 + 0.5 * Math.sin(ctx.t * 8.5);
        const flare = hasActiveLaunch ? 1 : 0;
        const markScale = 0.92 + pulse * 0.12 + flare * 0.28;
        releaseMarkRef.current.scale.setScalar(markScale);
        if (releaseMarkRingMatRef.current) {
          releaseMarkRingMatRef.current.color.set(
            hasActiveLaunch ? markTint.markLaunch : armed ? markTint.mark : '#ffd447',
          );
          releaseMarkRingMatRef.current.opacity = hasActiveLaunch
            ? 0.82
            : armed
              ? 0.32 + pulse * 0.18
              : 0.14;
        }
        if (releaseMarkArrowMatRef.current) {
          releaseMarkArrowMatRef.current.color.set(hasActiveLaunch ? markTint.arrowLaunch : markTint.arrow);
          releaseMarkArrowMatRef.current.opacity = hasActiveLaunch
            ? 0.88
            : armed
              ? 0.38 + pulse * 0.18
              : 0.12;
        }
      }
    }
    const baseOrbScale = orbCount > 5 ? 0.32 : orbCount > 4 ? 0.35 : 0.39;
    // One pooled model per place on the ring, not per index: an orb keeps its model (its spin, bob and look)
    // when another one leaves the ring
    for (let slot = 0; slot < SUN_COUNTER_ORB_MAX; slot++) {
      const orbGroup = counterOrbsRef.current[slot];
      if (!orbGroup) continue;
      const k = f.sunOrbSlots.indexOf(slot);
      const show = k >= 0 && k < orbCount;
      orbGroup.visible = show;
      if (!show) continue;
      const a = sunOrbSlotAngle(f.sunOrbAngle, slot);
      const wx = Math.cos(a) * SUN_COUNTER_ORB_RING_RADIUS;
      const wz = Math.sin(a) * SUN_COUNTER_ORB_RING_RADIUS;
      const bob = Math.sin(ctx.t * (armed ? 5.2 : 3.2) + slot * 1.6) * (armed ? 0.055 : 0.04);
      orbGroup.position.set(localSign * wx, 0.74 + bob, localSign * wz);
      const pulseWave = 0.5 + 0.5 * Math.sin(ctx.t * 9.5 + slot * 1.4);
      const isNext = k === nextOrbIdx;
      const origin = f.sunOrbs[k];
      const tint = ORB_TINTS[origin];
      const goldCore = counterOrbGoldRefs.current[slot];
      const burntCore = counterOrbBurntRefs.current[slot];
      const fusedCore = counterOrbFusedRefs.current[slot];
      if (goldCore) goldCore.visible = origin === 'sunray_q';
      if (burntCore) burntCore.visible = origin === 'solar_wind_w';
      if (fusedCore) fusedCore.visible = origin === 'fused';
      const s = armed
        ? baseOrbScale + 0.03 + pulseWave * 0.045 + (isNext ? 0.06 : 0)
        : baseOrbScale - 0.02;
      // (a Fused Orb orbits as much bigger than the other two as it flies)
      orbGroup.scale.setScalar(s * (sunCounterOrbSizeMult(origin) / SUN_COUNTER_ORB_SIZE_MULT));
      orbGroup.rotation.y += ctx.dt * (armed ? (isNext ? 6.0 : 4.2) : 2.2);
      const haloMat = counterOrbHaloRefs.current[slot];
      if (haloMat) {
        haloMat.color.set(isNext ? tint.haloNext : armed ? tint.halo : tint.haloPaused);
        haloMat.opacity = isNext
          ? 0.62 + pulseWave * 0.28
          : armed
            ? tint.haloOpacity + pulseWave * 0.24
            : tint.haloOpacityPaused;
      }
    }
  }, [refs, team]);

  return (
    <WarriorShell simulation={simulation} team={team} slot={slot} refs={refs} animate={animate} ultSignal={SUN_ULT} ultParts={ultParts}>
      {/* Solar Wind: swirling streaks (scaled on x/z only, so their heights stay put) */}
      <group ref={windRef} visible={false}>
        <group ref={windSwirlRef}>
          {WIND_STREAKS.map(([share, y, arc], i) => (
            <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, (i / WIND_STREAKS.length) * Math.PI * 2]}>
              <torusGeometry args={[share * SOLAR_WIND_RADIUS, 0.03, 4, 28, arc]} />
              <meshBasicMaterial color={i % 2 ? '#fff7d6' : '#ffe08a'} transparent opacity={0.6} blending={AdditiveBlending} depthWrite={false} />
            </mesh>
          ))}
        </group>
        <group ref={windEdgeRef}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
            <ringGeometry args={[SOLAR_WIND_RADIUS - 0.07, SOLAR_WIND_RADIUS, 64]} />
            <meshBasicMaterial ref={windEdgeMatRef} color="#fff1b8" transparent opacity={0.4} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
            <circleGeometry args={[SOLAR_WIND_RADIUS, 48]} />
            <meshBasicMaterial color="#ffe9a3" transparent opacity={0.06} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
      </group>

      <group ref={miniOrbRef} position={[0.5, 1.25, -0.1]} scale={0.26}>
        <ProjectileCore visualType="sun_orb" team={team} />
      </group>

      {/* Orbiting counter-orbs ring + subtle release-shoulder launch mark + one pooled orb per place */}
      <group ref={counterOrbRingRef} visible={false} position={[0, 0.74, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[SUN_COUNTER_ORB_RING_RADIUS, 0.022, 6, 48]} />
          <meshBasicMaterial
            ref={counterOrbRingMatRef}
            color="#ffd447"
            transparent
            opacity={0.22}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>
      {/* Faint launch mark & forward chevron at Sun's spin-tangent release shoulder (local +Z faces enemy) */}
      <group ref={releaseMarkRef} visible={false} position={[SUN_COUNTER_ORB_RING_RADIUS, 0.74, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.14, 0.22, 24]} />
          <meshBasicMaterial
            ref={releaseMarkRingMatRef}
            color="#fff7c2"
            transparent
            opacity={0.34}
            blending={AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0, 0.28]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.09, 0.2, 4]} />
          <meshBasicMaterial
            ref={releaseMarkArrowMatRef}
            color="#fff4b8"
            transparent
            opacity={0.4}
            blending={AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>
      {Array.from({ length: SUN_COUNTER_ORB_MAX }).map((_, k) => (
        <group
          key={`counter-orb-${k}`}
          ref={(el) => {
            counterOrbsRef.current[k] = el;
          }}
          visible={false}
          scale={0.42}
        >
          <group
            ref={(el) => {
              counterOrbGoldRefs.current[k] = el;
            }}
          >
            <ProjectileCore visualType="sun_orb" team={team} />
          </group>
          <group
            ref={(el) => {
              counterOrbBurntRefs.current[k] = el;
            }}
            visible={false}
          >
            <ProjectileCore visualType="sun_orb_burnt" team={team} />
          </group>
          <group
            ref={(el) => {
              counterOrbFusedRefs.current[k] = el;
            }}
            visible={false}
          >
            <ProjectileCore visualType="sun_orb_fused" team={team} />
          </group>
          <mesh scale={1.45}>
            <sphereGeometry args={[0.42, 14, 12]} />
            <meshBasicMaterial
              ref={(el) => {
                counterOrbHaloRefs.current[k] = el;
              }}
              color="#ffd447"
              transparent
              opacity={0.28}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      <group ref={aimRef}>
      <group ref={handGlowRef} position={[0, 0.72, 0.42]} visible={false}>
        <mesh>
          <sphereGeometry args={[0.16, 14, 12]} />
          <meshBasicMaterial color="#fff6c4" transparent opacity={0.9} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.13, 0.32, 0]}>
          <Capsule radius={0.09} length={0.1} position={[0, -0.09, 0]} color={BRONZE} metalness={0.55} roughness={0.35} castShadow />
          <Blob radius={1} position={[0, -0.26, 0.05]} scale={[0.1, 0.07, 0.16]} color={BRONZE_DARK} metalness={0.5} castShadow />
        </group>
      ))}

      {/* Bronze sun-mail torso with sun emblem */}
      <Blob radius={1} position={[0, 0.56, 0]} scale={[0.28, 0.32, 0.25]} color={BRONZE} metalness={0.6} roughness={0.32} castShadow />
      <group position={[0, 0.6, 0.245]}>
        <Cylinder radiusTop={0.07} height={0.02} rotation={[Math.PI / 2, 0, 0]} color={GOLD} emissive="#ffb000" emissiveIntensity={0.5} metalness={0.5} />
        {Array.from({ length: 8 }).map((_, i) => (
          <Cone
            key={i}
            radius={0.018}
            height={0.05}
            position={[Math.cos((i / 8) * Math.PI * 2) * 0.1, Math.sin((i / 8) * Math.PI * 2) * 0.1, 0]}
            rotation={[0, 0, (i / 8) * Math.PI * 2 - Math.PI / 2]}
            color={GOLD}
            metalness={0.5}
          />
        ))}
      </group>
      <group position={[0, 0.36, 0]} scale={[0.25, 1, 0.22]}>
        <Torus radius={1} tube={0.045} rotation={[Math.PI / 2, 0, 0]}>
          <Cloth color={cloth} />
        </Torus>
      </group>

      {/* Team cloak */}
      <group ref={cloakRef} position={[0, 0.82, -0.2]}>
        <Box size={[0.42, 0.55, 0.03]} radius={0.012} position={[0, -0.27, -0.02]}>
          <Cloth color={cloth} doubleSide />
        </Box>
      </group>

      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === 1 ? refs.armR : refs.armL} position={[side * 0.29, 0.76, 0]} rotation={[-0.15, 0, side * 0.25]}>
          <Blob radius={0.11} scale={[1, 0.7, 1]} theta={[0, 1.6]} position={[0, 0.03, 0]} color={BRONZE_DARK} metalness={0.6} />
          <Capsule radius={0.075} length={0.12} position={[0, -0.11, 0]} color={GOLD} castShadow />
          <Wrap radius={0.08} length={0.09} color={cloth} position={[0, -0.22, 0]} />
          <Blob radius={0.085} position={[0, -0.32, 0.01]} color={GOLD} castShadow />
          {side === 1 && (
            <group ref={refs.heldBall} position={[0.04, -0.38, 0.15]} scale={0.43}>
              <ProjectileCore visualType="sun_orb" team={team} />
            </group>
          )}
        </group>
      ))}

      {/* Sun-disk head with spinning ray crown */}
      <group ref={refs.head} position={[0, 1.13, 0.02]}>
        <group ref={raysRef}>
          <group ref={ultPart(ultParts, 0)}>
          {Array.from({ length: RAYS }).map((_, i) => {
            const a = (i / RAYS) * Math.PI * 2;
            const long = i % 2 === 0;
            return (
              <Cone
                key={i}
                radius={long ? 0.07 : 0.055}
                height={long ? 0.22 : 0.15}
                radialSegments={4}
                position={[Math.cos(a) * (long ? 0.43 : 0.4), Math.sin(a) * (long ? 0.43 : 0.4), -0.04]}
                rotation={[0, 0, a - Math.PI / 2]}
                scale={[1, 1, 0.45]}
                color={long ? RAY : '#ffad33'}
                emissive="#ff8a00"
                emissiveIntensity={0.35}
                castShadow={i < 4}
              />
            );
          })}
          </group>
        </group>
        <Blob radius={0.35} segments={30} scale={[1, 1, 0.85]} color={GOLD} emissive="#ffb000" emissiveIntensity={0.18} castShadow />

        <group ref={refs.face}>
          {/* Spiral eye */}
          <group position={[-0.13, 0.05, 0.29]}>
            <Blob radius={0.085} scale={[1, 1, 0.4]} color="#fff7d1" />
            <group ref={spiralRef} position={[0, 0, 0.03]}>
              {[0.065, 0.045, 0.025].map((r, i) => (
                <Torus key={i} radius={r} tube={0.008} arc={Math.PI * 1.7} rotation={[0, 0, i * 1.2]} color={INK} radialSegments={5} tubularSegments={18} />
              ))}
            </group>
          </group>
          {/* Small sly eye */}
          <group position={[0.14, 0.07, 0.29]}>
            <Blob radius={0.05} scale={[1, 1, 0.4]} color="#ffffff" />
            <Blob radius={0.022} position={[0.01, 0, 0.02]} color="#1b1420" />
          </group>
          {/* Zigzag grin */}
          {[0, 1, 2, 3].map((i) => (
            <Capsule key={i} radius={0.011} length={0.045} position={[-0.075 + i * 0.05, -0.13, 0.305]} rotation={[0, 0, Math.PI / 2 + (i % 2 ? 0.7 : -0.7)]} color={INK} />
          ))}
        </group>
        <group ref={refs.faceHurt} visible={false}>
          <SquintEye side={1} position={[-0.13, 0.06, 0.32]} />
          <SquintEye side={-1} position={[0.13, 0.06, 0.32]} />
        </group>
        <group ref={refs.faceKo} visible={false}>
          <KoEye position={[-0.13, 0.06, 0.32]} />
          <KoEye position={[0.13, 0.06, 0.32]} />
        </group>
        {/* Mouth glow while slurping Sunray back in */}
        <group ref={mouthGlowRef} position={[0, -0.13, 0.325]} visible={false}>
          <mesh>
            <sphereGeometry args={[0.11, 14, 10]} />
            <meshBasicMaterial color="#fffbe8" transparent opacity={0.95} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.18, 14, 10]} />
            <meshBasicMaterial color="#ffb400" transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
        {([-1, 1] as const).map((side) => (
          <Blob key={side} radius={0.05} position={[side * 0.22, -0.07, 0.25]} scale={[1.2, 0.8, 0.4]} color="#ff9a8a" roughness={0.7} />
        ))}
      </group>
      </group>
    </WarriorShell>
  );
}
