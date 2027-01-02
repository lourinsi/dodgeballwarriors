import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, DoubleSide, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { FIGHTER_RADIUS } from '../engine/constants';
import type { GameSimulation } from '../engine/simulation';
import { DIVINE_AEGIS_TUNING, FLICK_TUNING } from '../engine/skills/pass1Skills';
import { teamOfSlot } from '../engine/teams';
import type { FighterId, SkillEntitySnapshot } from '../engine/types';
import { GK_PARRY_SWING_SEC } from '../engine/warriors/constants/gods_knight_skills';
import { GodsHandLayer } from './GodsHandLayer';
import { TentacleSlapLayer } from './TentacleSlapLayer';
import { AegisShield } from './warriors/GodsKnightRig';
import { Blob, Torus } from './warriors/rigParts';

/** Fighter slots that can own a world entity drawn here (a 1v1 has 0 and 1; a 2v2 adds 2 and 3) */
const MAX_OWNERS = 4;
const OWNER_SLOT_LISTS: readonly (readonly FighterId[])[] = [[], [0], [0, 1], [0, 1, 2], [0, 1, 2, 3]];
/** Team 0 faces -Z (its shields and flicks rest turned around) */
function restAngle(slot: FighterId): number {
  return teamOfSlot(slot) === 0 ? Math.PI : 0;
}
function nulls<T>(): (T | null)[] {
  return new Array<T | null>(MAX_OWNERS).fill(null);
}

// Divine Aegis visual offsets in entity-local space (+Z = entity.facing). The entity already
// sits DIVINE_AEGIS_TUNING.offsetDistance ahead of God's Knight, so the drawn shield stays 0.5 out.
const AEGIS_X = -0.05;
const AEGIS_Y = 0.72;
const AEGIS_REACH = 0.5 - DIVINE_AEGIS_TUNING.offsetDistance;
const AEGIS_SWING_REACH = 0.16;
const AEGIS_SWING_MAX_YAW = 1.3;

// Flick C-curve visual tuning, drawn in entity-local space (+Z = entity.facing). The C's pivot
// sits FLICK_TUNING.curveRadius behind the entity (apex) position; everything below reads the
// SkillEntity transform, hitbox and lifecycle only.
const GREEN = '#5ccf6a';
const GREEN_DARK = '#2f9a45';
const SUCKER = '#dfffd2';
const INK = '#1e1b3a';
const FLICK_Y = 0.62;
const FLICK_R = FLICK_TUNING.curveRadius;
const FLICK_HALF = (FLICK_TUNING.curveHalfAngleDeg * Math.PI) / 180;
/** Arm segments from Hentopius out to the sweeping tip */
const FLICK_ARM_SEGS = 9;
/** Suckers studding the swept C */
const FLICK_SUCKERS = 9;
/** Contact flash lifetime (seconds of entity time after the contact) */
const FLICK_FLASH_SEC = 0.16;

interface AegisSlotState {
  scale: number;
  lastX: number;
  lastY: number;
  lastZ: number;
  lastAngle: number;
}

interface FlickSlotState {
  lastX: number;
  lastY: number;
  lastZ: number;
  lastAngle: number;
}

/** Entity-local point on the C at signed angle `theta` off facing (pivot is FLICK_R behind the apex). */
function flickArcLocal(theta: number, radius = FLICK_R): [number, number] {
  return [Math.sin(theta) * radius, Math.cos(theta) * radius - FLICK_R];
}

/** The sweep's eased progress (0..1) through the live window: fast out, settling into the far tip */
function flickSweepProgress(elapsed: number): number {
  const p = Math.min(1, Math.max(0, elapsed / FLICK_TUNING.activeSec));
  return 1 - (1 - p) * (1 - p) * (1 - p);
}

/**
 * Unified SkillEntity render pass.
 * Draws all four Pass 1 spatial skills (`divine_aegis`, `flick`, `tentacle_slap`, `gods_hand`)
 * directly from their `SkillEntitySnapshot` transform, hitbox, lifecycle `state`, and `skillId`
 * without polling warrior-specific booleans.
 */
export function SkillEntityLayer({
  simulation,
  fighterCount = 2,
  roster,
}: {
  simulation: GameSimulation;
  /** Fighters in the match (2 for a 1v1, 4 for a 2v2): one world-entity rig per fighter slot */
  fighterCount?: number;
  /** Optional match roster so unused warrior skill rigs are not mounted */
  roster?: readonly string[];
}) {
  const OWNER_SLOTS = OWNER_SLOT_LISTS[Math.max(0, Math.min(MAX_OWNERS, fighterCount))];
  const hasGodsKnight = !roster || roster.includes('gods_knight');
  const hasHentopius = !roster || roster.includes('hentopius');
  const activeAegisScratchRef = useRef<(SkillEntitySnapshot | null)[]>(nulls<SkillEntitySnapshot>());
  const activeFlickScratchRef = useRef<(SkillEntitySnapshot | null)[]>(nulls<SkillEntitySnapshot>());
  const fadingFlickScratchRef = useRef<(SkillEntitySnapshot | null)[]>(nulls<SkillEntitySnapshot>());
  // Divine Aegis world-entity refs (indexed by owner slot so raise/drop scale eases smoothly)
  const aegisRootRefs = useRef<(Group | null)[]>(nulls<Group>());
  const aegisShieldRefs = useRef<(Group | null)[]>(nulls<Group>());
  const aegisGlowRefs = useRef<(Mesh | null)[]>(nulls<Mesh>());
  const aegisGlowMatRefs = useRef<(MeshBasicMaterial | null)[]>(nulls<MeshBasicMaterial>());
  const aegisStateRef = useRef<AegisSlotState[]>(
    Array.from({ length: MAX_OWNERS }, (_, slot) => ({ scale: 0, lastX: 0, lastY: 0, lastZ: 0, lastAngle: restAngle(slot) })),
  );

  // Flick world-entity refs (indexed by owner slot)
  const flickRootRefs = useRef<(Group | null)[]>(nulls<Group>());
  const flickSweepRefs = useRef<(Group | null)[]>(nulls<Group>());
  const flickArmRefs = useRef<(Mesh | null)[][]>(Array.from({ length: MAX_OWNERS }, () => []));
  const flickSuckerRefs = useRef<(Mesh | null)[][]>(Array.from({ length: MAX_OWNERS }, () => []));
  const flickTrailMatRefs = useRef<(MeshBasicMaterial | null)[]>(nulls<MeshBasicMaterial>());
  const flickSmearRefs = useRef<(Group | null)[]>(nulls<Group>());
  const flickSmearMatRefs = useRef<(MeshBasicMaterial | null)[]>(nulls<MeshBasicMaterial>());
  const flickFlashRefs = useRef<(Mesh | null)[]>(nulls<Mesh>());
  const flickFlashMatRefs = useRef<(MeshBasicMaterial | null)[]>(nulls<MeshBasicMaterial>());
  const flickStateRef = useRef<FlickSlotState[]>(
    Array.from({ length: MAX_OWNERS }, (_, slot) => ({ lastX: 0, lastY: 0, lastZ: 0, lastAngle: restAngle(slot) })),
  );

  const elapsedRef = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current;
    const state = simulation.getState();

    const activeAegis = activeAegisScratchRef.current;
    const activeFlick = activeFlickScratchRef.current;
    const fadingFlick = fadingFlickScratchRef.current;
    activeAegis.fill(null);
    activeFlick.fill(null);
    fadingFlick.fill(null);

    for (const entity of state.skillEntities) {
      if (entity.state === 'expired') continue;
      if (entity.skillId === 'divine_aegis') {
        activeAegis[entity.ownerId] = entity;
      } else if (entity.skillId === 'flick') {
        if (entity.state === 'active') activeFlick[entity.ownerId] = entity;
        else if (entity.state === 'fading') fadingFlick[entity.ownerId] = entity;
      }
    }

    // ---- 1. Divine Aegis (`skillId === 'divine_aegis'`) ----
    for (const ownerId of OWNER_SLOTS) {
      const root = aegisRootRefs.current[ownerId];
      const shield = aegisShieldRefs.current[ownerId];
      const glow = aegisGlowRefs.current[ownerId];
      const glowMat = aegisGlowMatRefs.current[ownerId];
      const slot = aegisStateRef.current[ownerId];
      if (!root || !shield) continue;

      const entity = activeAegis[ownerId];
      const owner = state.fighters[ownerId];
      if (!owner) continue;
      const isKo = owner.hp <= 0;

      if (entity && !isKo) {
        slot.lastX = entity.position.x;
        slot.lastY = entity.position.y;
        slot.lastZ = entity.position.z;
        slot.lastAngle = entity.angle;
      }

      const swingLeft = entity && !isKo ? Number(entity.data.swingTimer ?? 0) : 0;
      let swing = 0;
      let swingYaw = 0;
      if (entity && swingLeft > 0) {
        const p = 1 - swingLeft / GK_PARRY_SWING_SEC;
        const back = Math.min(1, Math.max(0, (p - 0.45) / 0.55));
        swing = p < 0.3 ? 1 - (1 - p / 0.3) ** 3 : 1 - back * back * (3 - 2 * back);
        // Convert world swing vector into entity-local space (+Z = entity.facing)
        const fx = entity.facing.x;
        const fz = entity.facing.z;
        const sdx = Number(entity.data.swingDirX ?? 0);
        const sdz = Number(entity.data.swingDirZ ?? fz);
        const localZ = sdx * fx + sdz * fz;
        const localX = sdx * fz - sdz * fx;
        const yaw = Math.atan2(localX, localZ);
        swingYaw = Math.max(-AEGIS_SWING_MAX_YAW, Math.min(AEGIS_SWING_MAX_YAW, yaw)) * swing;
      }

      const shieldUp = entity !== null && entity.state === 'active' && !isKo;
      const shieldShown = (entity !== null && !isKo) || swing > 0;
      slot.scale += ((shieldShown ? 1 : 0) - slot.scale) * Math.min(1, dt * 14);
      const k = isKo ? 0 : slot.scale;

      root.visible = k > 0.03;
      if (root.visible) {
        root.position.set(slot.lastX, slot.lastY, slot.lastZ);
        root.rotation.set(0, slot.lastAngle, 0);

        const hitboxScale =
          entity && entity.hitbox.kind === 'circle' && owner.radius > 0
            ? entity.hitbox.radius / FIGHTER_RADIUS
            : 1;
        const reach = AEGIS_REACH + AEGIS_SWING_REACH * swing;
        shield.scale.setScalar(k * hitboxScale);
        shield.position.set(
          AEGIS_X + Math.sin(swingYaw) * reach,
          AEGIS_Y + Math.sin(t * 3) * 0.015 + 0.05 * swing,
          Math.cos(swingYaw) * reach,
        );
        shield.rotation.set(-0.12 * swing, swingYaw, -swingYaw * 0.3);

        if (glow && glowMat) {
          const parryTimer = entity ? Number(entity.data.parryTimer ?? 0) : 0;
          const parrying = shieldUp && parryTimer > 0 ? 1 : 0;
          glowMat.opacity =
            (0.18 +
              Math.sin(t * 6) * 0.06 +
              parrying * (0.4 + Math.sin(t * 24) * 0.12) -
              swing * 0.15) *
            k;
          glow.scale.setScalar(
            1 +
              Math.sin(t * 6) * 0.04 +
              parrying * (0.22 + Math.sin(t * 24) * 0.05) -
              swing * 0.1,
          );
        }
      }
    }

    // ---- 2. Flick (`skillId === 'flick'`) ----
    // active  (FLICK_TUNING.activeSec): the arm whips its tip around the C, a glowing trail marks
    //         the live hitbox swept so far; contact flashes pop at the exact contact point.
    // fading  (FLICK_TUNING.inkSmearSec): non-interactive ink smear along the swept arc, fading out.
    for (const ownerId of OWNER_SLOTS) {
      const root = flickRootRefs.current[ownerId];
      const sweep = flickSweepRefs.current[ownerId];
      const smear = flickSmearRefs.current[ownerId];
      const smearMat = flickSmearMatRefs.current[ownerId];
      const trailMat = flickTrailMatRefs.current[ownerId];
      const flash = flickFlashRefs.current[ownerId];
      const flashMat = flickFlashMatRefs.current[ownerId];
      const slot = flickStateRef.current[ownerId];
      if (!root) continue;

      const owner = state.fighters[ownerId];
      if (!owner) continue;
      const isKo = owner.hp <= 0;
      const live = isKo ? null : activeFlick[ownerId];
      const fading = isKo ? null : fadingFlick[ownerId];
      const entity = live ?? fading;

      if (entity) {
        slot.lastX = entity.position.x;
        slot.lastY = entity.position.y;
        slot.lastZ = entity.position.z;
        slot.lastAngle = entity.angle;
      }
      root.visible = entity !== null;

      if (flash) {
        const contactAt = entity ? Number(entity.data.lastContactAt ?? -1) : -1;
        const since = entity && contactAt >= 0 ? entity.elapsed - contactAt : -1;
        const showFlash = since >= 0 && since < FLICK_FLASH_SEC && typeof entity?.data.lastContactX === 'number';
        flash.visible = showFlash;
        if (showFlash && entity) {
          const k = since / FLICK_FLASH_SEC;
          flash.position.set(Number(entity.data.lastContactX), entity.position.y + FLICK_Y, Number(entity.data.lastContactZ));
          flash.scale.setScalar(0.18 + k * 0.55);
          if (flashMat) flashMat.opacity = 0.95 * (1 - k);
        }
      }

      if (!entity) continue;
      root.position.set(slot.lastX, slot.lastY, slot.lastZ);
      root.rotation.set(0, slot.lastAngle, 0);

      // Sweep side-to-side across the C (the side mirrors per owner so both players read it the same way)
      const mirror = teamOfSlot(ownerId) === 0 ? 1 : -1;
      if (sweep) {
        sweep.visible = live !== null;
        if (live) {
          const p = flickSweepProgress(live.elapsed);
          const tipTheta = mirror * (-FLICK_HALF + 2 * FLICK_HALF * p);
          const [tipX, tipZ] = flickArcLocal(tipTheta);
          // Arm: from Hentopius (offsetDistance behind the apex) out to the tip on the C
          const baseZ = -FLICK_TUNING.offsetDistance;
          const arm = flickArmRefs.current[ownerId];
          for (let i = 0; i < arm.length; i++) {
            const seg = arm[i];
            if (!seg) continue;
            const s01 = i / (arm.length - 1);
            const bow = Math.sin(s01 * Math.PI) * 0.18 * mirror * Math.cos(tipTheta);
            seg.position.set(tipX * s01 + bow, FLICK_Y + Math.sin(s01 * Math.PI) * 0.12, baseZ + (tipZ - baseZ) * s01);
            seg.scale.setScalar(0.15 * (1 - s01 * 0.55));
          }
          // Suckers appear along the C as the tip passes them
          const suckers = flickSuckerRefs.current[ownerId];
          for (let k = 0; k < suckers.length; k++) {
            const sk = suckers[k];
            if (!sk) continue;
            const kTheta = mirror * (-FLICK_HALF + (2 * FLICK_HALF * (k + 0.5)) / suckers.length);
            const passed = mirror > 0 ? kTheta <= tipTheta : kTheta >= tipTheta;
            sk.visible = passed;
            if (passed) {
              const [sx, sz] = flickArcLocal(kTheta);
              sk.position.set(sx, FLICK_Y - 0.05, sz);
            }
          }
          if (trailMat) trailMat.opacity = 0.42 * (1 - p * 0.35) + Math.sin(t * 40) * 0.05;
        }
      }

      if (smear) {
        smear.visible = fading !== null;
        if (fading) {
          const k = Math.min(1, Math.max(0, (fading.elapsed - FLICK_TUNING.activeSec) / FLICK_TUNING.inkSmearSec));
          smear.scale.set(1 + k * 0.1, 1, 1 + k * 0.1);
          smear.position.y = FLICK_Y - 0.25 * k;
          if (smearMat) smearMat.opacity = 0.75 * (1 - k) * (1 - k);
        }
      }
    }
  });

  return (
    <group name="skill-entities">
      {/* Divine Aegis world entities */}
      {OWNER_SLOTS.map((slot) => (
        <group
          key={`aegis-${slot}`}
          ref={(el) => {
            aegisRootRefs.current[slot] = el;
          }}
          visible={false}
        >
          <group
            ref={(el) => {
              aegisShieldRefs.current[slot] = el;
            }}
            position={[AEGIS_X, AEGIS_Y, AEGIS_REACH]}
          >
            <AegisShield />
            <mesh
              ref={(el) => {
                aegisGlowRefs.current[slot] = el;
              }}
              position={[0, 0, 0.02]}
            >
              <circleGeometry args={[0.62, 32]} />
              <meshBasicMaterial
                ref={(el) => {
                  aegisGlowMatRefs.current[slot] = el;
                }}
                color="#ffe066"
                transparent
                opacity={0.2}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>
      ))}

      {/* Flick world entities: C-curve sweep (live window) + ink smear (cosmetic fade) */}
      {OWNER_SLOTS.map((slot) => (
        <group key={`flick-${slot}`}>
          <group
            ref={(el) => {
              flickRootRefs.current[slot] = el;
            }}
            visible={false}
          >
            <group
              ref={(el) => {
                flickSweepRefs.current[slot] = el;
              }}
              visible={false}
            >
              {Array.from({ length: FLICK_ARM_SEGS }, (_, i) => (
                <mesh
                  key={`arm-${i}`}
                  ref={(el) => {
                    flickArmRefs.current[slot][i] = el;
                  }}
                >
                  <sphereGeometry args={[1, 14, 10]} />
                  <meshPhysicalMaterial
                    color={i % 3 === 2 ? GREEN_DARK : GREEN}
                    emissive="#0e7490"
                    emissiveIntensity={0.3}
                    roughness={0.2}
                    clearcoat={1}
                  />
                </mesh>
              ))}
              {Array.from({ length: FLICK_SUCKERS }, (_, k) => (
                <mesh
                  key={`sucker-${k}`}
                  ref={(el) => {
                    flickSuckerRefs.current[slot][k] = el;
                  }}
                  scale={[0.07, 0.04, 0.07]}
                  visible={false}
                >
                  <sphereGeometry args={[1, 10, 8]} />
                  <meshStandardMaterial color={SUCKER} roughness={0.45} />
                </mesh>
              ))}
              {/* The live C band (the hitbox), drawn along the full arc */}
              <group position={[0, FLICK_Y, -FLICK_R]} rotation={[-Math.PI / 2, 0, 0]}>
                <Torus
                  radius={FLICK_R}
                  tube={FLICK_TUNING.curveHalfThickness}
                  arc={FLICK_HALF * 2}
                  rotation={[0, 0, -FLICK_HALF - Math.PI / 2]}
                  radialSegments={10}
                  tubularSegments={40}
                >
                  <meshBasicMaterial
                    ref={(el) => {
                      flickTrailMatRefs.current[slot] = el;
                    }}
                    color="#5eead4"
                    transparent
                    opacity={0.4}
                    blending={AdditiveBlending}
                    depthWrite={false}
                    toneMapped={false}
                  />
                </Torus>
              </group>
            </group>
            <group
              ref={(el) => {
                flickSmearRefs.current[slot] = el;
              }}
              visible={false}
            >
              <group position={[0, 0, -FLICK_R]} rotation={[-Math.PI / 2, 0, 0]}>
                <Torus
                  radius={FLICK_R}
                  tube={FLICK_TUNING.curveHalfThickness * 0.8}
                  arc={FLICK_HALF * 2}
                  rotation={[0, 0, -FLICK_HALF - Math.PI / 2]}
                  scale={[1, 1, 0.35]}
                  radialSegments={8}
                  tubularSegments={40}
                >
                  <meshBasicMaterial
                    ref={(el) => {
                      flickSmearMatRefs.current[slot] = el;
                    }}
                    color={INK}
                    transparent
                    opacity={0.75}
                    depthWrite={false}
                    side={DoubleSide}
                  />
                </Torus>
              </group>
              <Blob radius={0.09} position={[0, 0.1, 0]} color={INK} />
            </group>
          </group>
          {/* Contact-point impact flash (world space, at the exact contact point on the C) */}
          <mesh
            ref={(el) => {
              flickFlashRefs.current[slot] = el;
            }}
            visible={false}
          >
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial
              ref={(el) => {
                flickFlashMatRefs.current[slot] = el;
              }}
              color="#ecfeff"
              transparent
              opacity={0.9}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Tentacle Slap & God's Hand world entities (mounted only when those warriors are in the match) */}
      {hasHentopius && <TentacleSlapLayer simulation={simulation} />}
      {hasGodsKnight && <GodsHandLayer simulation={simulation} />}
    </group>
  );
}
