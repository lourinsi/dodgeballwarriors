import { useCallback, useRef } from 'react';
import type { Group, Mesh } from 'three';
import { getTeamPalette } from '../../engine/constants';
import {
  GK_PARRY_SWING_SEC,
  GODS_HAND_LAUNCH_SEC,
  GODS_HAND_RAISE_SEC,
  GODS_HAND_TELEGRAPH_SEC,
} from '../../engine/warriors/constants/gods_knight_skills';
import { godsHandProgressAge } from '../../engine/skills/godsHandTiming';
import type { SkillEntitySnapshot } from '../../engine/types';
import { ProjectileCore } from '../projectileVisuals';
import { WarriorShell, ultPart, useRigRefs, useUltParts, type RigAnimContext, type RigProps, type UltSignalStyle } from './rigKit';
import { Blob, Box, Capsule, Chain, Cloth, Cylinder, Torus } from './rigParts';

const SILVER = '#d7dde8';
const SILVER_DARK = '#9aa6bd';
const GOLD = '#f2c14e';
const GOLD_DARK = '#c98a00';
const AEGIS_FACE = '#1f2440';

/** Max yaw turn of the left brace arm during a parry swing (rad) */
const AEGIS_SWING_MAX_YAW = 1.3;

/** How long his raised arms take to come back down once God's Hand has landed (look only: he is never held) */
const GK_HAND_RECOVER_SEC = 0.25;

const gold = { color: GOLD, metalness: 0.75, roughness: 0.25, emissive: GOLD_DARK, emissiveIntensity: 0.18 } as const;
const silver = { color: SILVER, metalness: 0.55, roughness: 0.22 } as const;

/** Divine Aegis: dark round shield with a golden sunburst cross and rim */
export function AegisShield() {
  return (
    <group>
      <Cylinder radiusTop={0.42} height={0.06} radialSegments={28} rotation={[Math.PI / 2, 0, 0]} color={AEGIS_FACE} roughness={0.4} castShadow />
      <Torus radius={0.42} tube={0.04} tubularSegments={40} {...gold} />
      <Box size={[0.09, 0.62, 0.03]} radius={0.01} position={[0, 0, 0.04]} {...gold} />
      <Box size={[0.62, 0.09, 0.03]} radius={0.01} position={[0, 0.04, 0.04]} {...gold} />
      {/* Sunburst studs between the cross arms */}
      {[0.785, 2.356, 3.927, 5.498].map((a) => (
        <Box key={a} size={[0.07, 0.07, 0.02]} radius={0.008} position={[Math.cos(a) * 0.24, Math.sin(a) * 0.24 + 0.02, 0.04]} rotation={[0, 0, Math.PI / 4]} {...gold} />
      ))}
      <Blob radius={0.07} position={[0, 0.04, 0.06]} scale={[1, 1, 0.6]} color="#fff3b0" emissive="#ffd54a" emissiveIntensity={1.2} />
    </group>
  );
}

/** E ready: golden halo over the helm, blazing cross and gold trim */
const GODS_KNIGHT_ULT: UltSignalStyle = { glow: '#ffd54a', tint: '#ffe9a0', tintMix: 0.3, glowIntensity: 1.5, ring: '#fbbf24', spark: '#fff3b0', motion: 'orbit', height: 1.6, haloY: 1.86 };

/**
 * God's Knight: silver-and-gold paladin with a crested great helm, glowing
 * visor, team cape and tabard. Raises the Divine Aegis forward while it is up,
 * and kneels into a prayer channel (hands raised, halo blazing) for God's Hand.
 */

export function GodsKnightRig({ simulation, team, slot = team }: RigProps) {
  const refs = useRigRefs();
  const ultParts = useUltParts();
  const palette = getTeamPalette(team);
  const capeRef = useRef<(Group | null)[]>([]);
  const visorGlowRef = useRef<Group>(null);
  const aegisScaleRef = useRef(0);
  const castBlendRef = useRef(0);
  const bucklerRef = useRef<Group>(null);
  const haloRef = useRef<Group>(null);
  const handGlowRefs = useRef<(Mesh | null)[]>([]);
  const backSwordRef = useRef<Group>(null);

  const animate = useCallback(
    (ctx: RigAnimContext) => {
      const { t, dt, state, fighter, isKo, speedNorm, airborne, throwPunch } = ctx;
      const isStunned = fighter.statuses.stunned > 0 && !isKo;

      // Cape billows with speed
      capeRef.current.forEach((seg, i) => {
        if (seg) seg.rotation.x = (i === 0 ? 0.08 : 0.06) + speedNorm * 0.22 + (airborne ? 0.3 : 0) + Math.sin(t * 6 - i * 0.8) * 0.05;
      });
      if (visorGlowRef.current) visorGlowRef.current.visible = !isKo;

      // Inspect owned SkillEntities & caster hooks (world Divine Aegis & God's Hand visuals run independently)
      const hooks = state.fighterHooks[fighter.id];
      let aegisEntity: SkillEntitySnapshot | null = null;
      let handEntity: SkillEntitySnapshot | null = null;
      for (const e of state.skillEntities) {
        if (e.ownerId !== fighter.id || e.state === 'expired') continue;
        if (e.skillId === 'divine_aegis') aegisEntity = e;
        else if (e.skillId === 'gods_hand') handEntity = e;
      }

      const swingLeft = isKo || isStunned || !aegisEntity ? 0 : Number(aegisEntity.data.swingTimer ?? 0);
      let swing = 0;
      let swingYaw = 0;
      if (aegisEntity && swingLeft > 0) {
        const p = 1 - swingLeft / GK_PARRY_SWING_SEC;
        const back = Math.min(1, Math.max(0, (p - 0.45) / 0.55));
        swing = p < 0.3 ? 1 - (1 - p / 0.3) ** 3 : 1 - back * back * (3 - 2 * back);
        const flip = fighter.team === 0 ? -1 : 1;
        const sdx = Number(aegisEntity.data.swingDirX ?? 0);
        const sdz = Number(aegisEntity.data.swingDirZ ?? fighter.facingZ);
        const yaw = Math.atan2(sdx * flip, sdz * flip);
        swingYaw = Math.max(-AEGIS_SWING_MAX_YAW, Math.min(AEGIS_SWING_MAX_YAW, yaw)) * swing;
      }

      const blocking = (hooks.pose === 'block' || aegisEntity !== null) && !isKo && !isStunned;
      const shieldShown = blocking || swing > 0;
      aegisScaleRef.current += ((shieldShown ? 1 : 0) - aegisScaleRef.current) * Math.min(1, dt * 14);
      const k = aegisScaleRef.current;
      if (bucklerRef.current) bucklerRef.current.visible = k < 0.5;
      const armL = refs.armL.current;
      if (armL && k > 0.03 && !isStunned) {
        armL.rotation.set(-1.25 * k - 0.2 * swing, 0.35 * k + swingYaw * 0.85, -0.25 + 0.1 * (1 - k));
      }

      // ---- Non-blocking God's Hand cast flourish: driven directly by the detached `gods_hand` entity ----
      // Yields smoothly per-limb to Sacred Sword throws (Q) and Divine Aegis blocks/parries (W) so GK
      // cleanly transitions into Q/W animations while the ground rune and giant fist resolve uninterrupted.
      // On the hand's own clock (its progress age), so his arms rise and come down with the fist, also when
      // a teammate's Requiem hurries its fall. Once it has landed they lower over GK_HAND_RECOVER_SEC.
      const castSpan = GODS_HAND_TELEGRAPH_SEC + GK_HAND_RECOVER_SEC;
      const castAge = handEntity ? godsHandProgressAge(handEntity.elapsed, handEntity.data) : castSpan;
      const castActive = handEntity !== null && !isKo && !isStunned && castAge < castSpan;
      castBlendRef.current += ((castActive ? 1 : 0) - castBlendRef.current) * Math.min(1, dt * 16);
      if (!castActive && castBlendRef.current < 0.005) castBlendRef.current = 0;
      const cb = isKo || isStunned ? 0 : castBlendRef.current;

      const raiseP = Math.min(1, castAge / GODS_HAND_RAISE_SEC);
      const launchP = Math.max(0, Math.min(1, (castAge - GODS_HAND_RAISE_SEC) / GODS_HAND_LAUNCH_SEC));
      const recoverP = Math.max(0, Math.min(1, (castAge - GODS_HAND_TELEGRAPH_SEC) / GK_HAND_RECOVER_SEC));

      const throwing = fighter.throwAnimTimer > 0.02 || throwPunch > 0.02;
      const throwFade = throwing ? Math.max(0, 1 - throwPunch * 2.2) : 1;
      const castL = cb * (1 - k) * (fighter.throwHand === -1 ? throwFade : 1);
      const castR = cb * (fighter.throwHand === 1 ? throwFade : 1);

      if (haloRef.current) {
        haloRef.current.visible = cb > 0.02;
        if (haloRef.current.visible) {
          haloRef.current.rotation.z = t * (3 + raiseP * 5);
          haloRef.current.scale.setScalar((0.55 + raiseP * 0.75) * (1 + Math.sin(t * 18) * 0.06) * (1 - recoverP * 0.4) * cb);
        }
      }
      const glowWeights = [castL, castR] as const;
      for (let g = 0; g < handGlowRefs.current.length; g++) {
        const glow = handGlowRefs.current[g];
        if (!glow) continue;
        const w = glowWeights[g] ?? 0;
        glow.visible = w > 0.12 && recoverP < 1;
        if (glow.visible) {
          glow.scale.setScalar((0.3 + raiseP * 0.9) * (1 + Math.sin(t * 24) * 0.12) * (1 - recoverP) * w);
        }
      }
      if (cb > 0.01) {
        const easeOut = 1 - (1 - raiseP) ** 3;
        const thrust = launchP * launchP;
        const raiseX = -2.95 * easeOut;
        const armX = (raiseX + thrust * 1.75) * (1 - recoverP);
        const tremble = Math.sin(t * 38) * 0.035 * raiseP * (1 - launchP);
        const limbs: readonly [typeof refs.armL, -1 | 1, number][] = [
          [refs.armL, -1, castL],
          [refs.armR, 1, castR],
        ];
        for (const [ref, side, weight] of limbs) {
          const a = ref.current;
          if (!a || weight <= 0.01) continue;
          const targetX = armX + tremble;
          const targetZ = side * (0.25 + 0.75 * easeOut * (1 - launchP));
          a.rotation.set(
            a.rotation.x + (targetX - a.rotation.x) * weight,
            a.rotation.y * (1 - weight),
            a.rotation.z + (targetZ - a.rotation.z) * weight,
          );
        }
        const headWeight = cb * (1 - k * 0.45) * (throwing ? 0.35 : 1);
        if (refs.head.current && headWeight > 0.01) {
          const headTargetX = -0.45 * easeOut * (1 - launchP) + 0.2 * thrust * (1 - recoverP);
          refs.head.current.rotation.x += (headTargetX - refs.head.current.rotation.x) * headWeight;
        }
        const footWeight = cb * (1 - k * 0.6) * (1 - speedNorm * 0.65);
        if (refs.footL.current && footWeight > 0.01) {
          refs.footL.current.rotation.x += (-0.5 * easeOut - refs.footL.current.rotation.x) * footWeight;
        }
      }
      // Keep Sacred Sword visible in right hand whenever GK can throw (hide only when right arm is high in prayer)
      if (refs.heldBall.current && castR > 0.65 && !throwing) refs.heldBall.current.visible = false;
      if (backSwordRef.current) backSwordRef.current.visible = true;
    },
    [refs],
  );

  return (
    <WarriorShell simulation={simulation} team={team} slot={slot} refs={refs} animate={animate} ultSignal={GODS_KNIGHT_ULT} ultParts={ultParts}>
      {/* ===================== LEGS ===================== */}
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === -1 ? refs.footL : refs.footR} position={[side * 0.14, 0.32, 0]}>
          <Capsule radius={0.095} length={0.1} position={[0, -0.09, 0]} {...silver} castShadow />
          <Blob radius={0.06} position={[0, -0.05, 0.08]} {...gold} />
          <Blob radius={1} position={[0, -0.26, 0.05]} scale={[0.11, 0.075, 0.17]} color={SILVER_DARK} metalness={0.5} roughness={0.3} castShadow />
        </group>
      ))}

      {/* ===================== TORSO ===================== */}
      <Blob radius={1} position={[0, 0.56, 0]} scale={[0.3, 0.33, 0.27]} {...silver} castShadow />
      {/* Gold breastplate trim */}
      <group ref={ultPart(ultParts, 0)} position={[0, 0.66, 0]} scale={[0.305, 1, 0.275]}>
        <Torus radius={1} tube={0.035} rotation={[Math.PI / 2, 0, 0]} tubularSegments={32} {...gold} />
      </group>
      {/* Team tabard with a gold cross */}
      <Box size={[0.3, 0.46, 0.03]} radius={0.012} position={[0, 0.5, 0.265]} rotation={[0.08, 0, 0]}>
        <Cloth color={palette.primary} />
      </Box>
      <group ref={ultPart(ultParts, 1)}>
        <Box size={[0.05, 0.22, 0.02]} radius={0.006} position={[0, 0.55, 0.285]} {...gold} />
        <Box size={[0.15, 0.05, 0.02]} radius={0.006} position={[0, 0.6, 0.285]} {...gold} />
      </group>
      {/* Belt */}
      <group position={[0, 0.36, 0]} scale={[0.26, 1, 0.235]}>
        <Torus radius={1} tube={0.05} rotation={[Math.PI / 2, 0, 0]} color="#4b3621" roughness={0.6} />
      </group>
      <Box size={[0.1, 0.07, 0.03]} radius={0.01} position={[0, 0.36, 0.24]} {...gold} />

      {/* Team cape hanging from the shoulders */}
      <group position={[0, 0.84, -0.2]}>
        <Chain
          count={3}
          chainRef={capeRef}
          joint={(i) => ({ position: [0, i === 0 ? 0 : -0.2, 0], rotation: [0.08, 0, 0] })}
          render={(i) => (
            <Box size={[0.46 + i * 0.05, 0.22, 0.025]} radius={0.01} position={[0, -0.1, 0]}>
              <Cloth color={i % 2 ? palette.dark : palette.primary} />
            </Box>
          )}
        />
      </group>

      {/* Spare sword on the back */}
      <group ref={backSwordRef} position={[0.12, 0.66, -0.26]} rotation={[0.1, 0, 0.55]} scale={0.7}>
        <ProjectileCore visualType="gk_sword" team={team} />
      </group>

      {/* ===================== ARMS ===================== */}
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === 1 ? refs.armR : refs.armL} position={[side * 0.31, 0.76, 0]} rotation={[-0.15, 0, side * 0.25]}>
          {/* Gold-trimmed pauldron */}
          <Blob radius={0.14} scale={[1, 0.7, 1]} theta={[0, 1.65]} position={[side * 0.01, 0.03, 0]} {...silver} castShadow />
          <Blob radius={0.05} position={[side * 0.06, 0.1, 0]} {...gold} />
          <Capsule radius={0.08} length={0.12} position={[0, -0.12, 0]} color={SILVER_DARK} metalness={0.5} roughness={0.3} />
          <Cylinder radiusTop={0.09} radiusBottom={0.095} height={0.07} position={[0, -0.24, 0]} {...gold} />
          <Blob radius={0.09} position={[0, -0.31, 0.01]} {...silver} castShadow />
          {/* Holy light gathering in each raised hand (God's Hand charge) */}
          <mesh
            ref={(el) => {
              handGlowRefs.current[side === -1 ? 0 : 1] = el;
            }}
            position={[0, -0.34, 0.01]}
            visible={false}
          >
            <sphereGeometry args={[0.2, 14, 12]} />
            <meshBasicMaterial color="#ffe27a" transparent opacity={0.55} depthWrite={false} toneMapped={false} />
          </mesh>
          {side === -1 && (
            // Small buckler while the Aegis is down
            <group ref={bucklerRef} position={[-0.07, -0.24, 0.08]} rotation={[0, -0.6, 0]} scale={0.42}>
              <AegisShield />
            </group>
          )}
          {side === 1 && (
            <group ref={refs.heldBall} position={[0.04, -0.36, 0.08]} rotation={[0.9, 0, 0]} scale={0.62}>
              <ProjectileCore visualType="gk_sword" team={team} />
            </group>
          )}
        </group>
      ))}

      {/* ===================== HEAD: crested great helm ===================== */}
      <group ref={refs.head} position={[0, 1.1, 0.02]}>
        <Cylinder radiusTop={0.3} radiusBottom={0.33} height={0.42} radialSegments={24} {...silver} castShadow />
        <Blob radius={0.3} position={[0, 0.2, 0]} theta={[0, Math.PI / 2]} {...silver} />
        {/* Gold brow band + nasal cross */}
        <group ref={ultPart(ultParts, 2)}>
          <Cylinder radiusTop={0.335} radiusBottom={0.335} height={0.05} radialSegments={24} position={[0, 0.12, 0]} {...gold} />
          <Box size={[0.05, 0.34, 0.05]} radius={0.015} position={[0, 0.0, 0.32]} {...gold} />
        </group>
        {/* Visor slit + glowing eyes */}
        <Box size={[0.42, 0.06, 0.04]} radius={0.015} position={[0, 0.04, 0.315]} color="#111827" />
        <group ref={visorGlowRef}>
          {([-1, 1] as const).map((side) => (
            <Blob key={side} radius={0.024} position={[side * 0.1, 0.04, 0.33]} color="#fff3b0" emissive="#ffd54a" emissiveIntensity={2.2} />
          ))}
        </group>
        {[-1, 0, 1].map((i) => (
          <Blob key={i} radius={0.012} position={[i * 0.07, -0.1, 0.33]} color="#1f2937" />
        ))}
        {/* Golden crest fin front-to-back */}
        <group position={[0, 0.44, -0.02]}>
          <group ref={ultPart(ultParts, 3)}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Box
              key={i}
              size={[0.045, 0.17 - Math.abs(i - 1.5) * 0.025, 0.1]}
              radius={0.012}
              position={[0, 0.06 - Math.abs(i - 1.5) * 0.02, 0.17 - i * 0.09]}
              rotation={[-0.2 + i * 0.12, 0, 0]}
              {...gold}
            />
          ))}
          </group>
          {/* Team-colored crest plume */}
          <Blob radius={0.07} position={[0, 0.06, -0.3]} scale={[0.7, 1, 1.4]}>
            <Cloth color={palette.primary} />
          </Blob>
        </group>
        {/* Wings on the helm sides */}
        {([-1, 1] as const).map((side) => (
          <group key={side} position={[side * 0.33, 0.12, -0.02]} rotation={[0, 0, side * -0.5]}>
            <Box size={[0.04, 0.16, 0.12]} radius={0.015} position={[side * 0.02, 0.06, 0]} {...gold} />
            <Box size={[0.035, 0.12, 0.1]} radius={0.012} position={[side * 0.05, 0.14, -0.03]} rotation={[0, 0, side * -0.3]} {...gold} />
          </group>
        ))}
        {/* Prayer halo */}
        <group ref={haloRef} position={[0, 0.62, -0.05]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <Torus radius={0.3} tube={0.03} tubularSegments={40} color="#fff3b0" emissive="#ffd54a" emissiveIntensity={2.4} />
        </group>
      </group>
    </WarriorShell>
  );
}
