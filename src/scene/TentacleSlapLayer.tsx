import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, DoubleSide, type Group, type Mesh, type MeshBasicMaterial, type Sprite } from 'three';
import { TENTACLE_SWEEP_SEC, TENTACLE_WHIP_APEX_SEC } from '../engine/warriors/constants/hentopius_skills';
import { tentacleWhipEndZ } from '../engine/warriors/tentacle';
import { tentacleEntityReach } from '../engine/skills/pass1Skills';
import type { GameSimulation } from '../engine/simulation';
import { teamOfSlot } from '../engine/teams';
import { gameSettings } from '../game/settings';
import {
  drawSpectralSkeleton,
  emptySpectralSkeletonRefs,
  storeSpectralPart,
  type SpectralSkeletonRefs,
} from './requiemBoostDraw';
import { createRequiemPusherPose, REQUIEM_BOOST_COLOR, RequiemFadeBook } from './requiemBoostVisuals';
import { REQUIEM_RING_TEX_PEAK, spectralRingTexture, spectralSkullTexture, spectralWispTexture } from './requiemSpectralTextures';
import { SpectralSkeleton } from './SpectralSkeleton';
import {
  createTentacleRequiemSprite,
  createTentacleRequiemTipFx,
  createTentacleRequiemTipSkull,
  TENTACLE_REQUIEM_BURST_COLOR,
  TENTACLE_REQUIEM_BURST_HOT_COLOR,
  TENTACLE_REQUIEM_SKULLS,
  TENTACLE_REQUIEM_TINTS,
  TENTACLE_REQUIEM_TIP_SKULLS,
  TENTACLE_REQUIEM_WISPS,
  tentacleRequiemBoosted,
  tentacleRequiemSkull,
  tentacleRequiemTipFx,
  tentacleRequiemTipPose,
  tentacleRequiemTipSkull,
  tentacleRequiemWisp,
  type TentacleRequiemFrame,
  type TentacleRequiemSprite,
} from './tentacleRequiemVisuals';

const SLOTS = [0, 1, 2, 3] as const;
const WISP_KEYS = Array.from({ length: TENTACLE_REQUIEM_WISPS }, (_, k) => k);
const SKULL_KEYS = Array.from({ length: TENTACLE_REQUIEM_SKULLS }, (_, k) => k);
const TIP_SKULL_KEYS = Array.from({ length: TENTACLE_REQUIEM_TIP_SKULLS }, (_, k) => k);
/** Segments along the giant tentacle (one pre-allocated sphere each) */
const SEGMENTS = 30;
const SUCKERS = 14;
const BASE_RADIUS = 0.4;
const TIP_TAPER = 0.62;
const START_Y = 0.62;
const TIP_GROUND_Y = 0.16;

const GREEN = '#5ccf6a';
const GREEN_DARK = '#2f9a45';
const SUCKER = '#dfffd2';

interface WhipRefs {
  root: Group | null;
  segs: (Mesh | null)[];
  suckers: (Mesh | null)[];
  tipGlow: Mesh | null;
  /** Requiem spectral overlay (spiraling wisps, drifting skulls, tip burst + emerging spectral skeleton) */
  requiem: Group | null;
  requiemWisps: (Sprite | null)[];
  requiemSkulls: (Sprite | null)[];
  requiemTip: Group | null;
  requiemTipGlow: Mesh | null;
  requiemTipGlowMat: MeshBasicMaterial | null;
  requiemTipRing: Mesh | null;
  requiemTipRingMat: MeshBasicMaterial | null;
  requiemTipSkulls: (Sprite | null)[];
  requiemTipSkel: SpectralSkeletonRefs;
}

const requiemFrame: TentacleRequiemFrame = {
  level: 0,
  reach: 0,
  sizeMult: 1,
  tipBurst: 0,
  hit: false,
  t: 0,
  phase: 0,
  lessAnim: false,
};
const requiemSprite = createTentacleRequiemSprite();
const requiemTipFx = createTentacleRequiemTipFx();
const requiemTipSkull = createTentacleRequiemTipSkull();
const requiemTipPose = createRequiemPusherPose();
const spineSample = { x: 0, y: 0, z: 0 };

/** Samples a world position offset from the rendered tentacle segments at `v` (0 = base, 1 = tip) */
function sampleTentacleSpine(
  segs: readonly (Mesh | null)[],
  v: number,
  across: number,
  up: number,
  out: { x: number; y: number; z: number },
): boolean {
  const maxIdx = SEGMENTS - 1;
  const f = Math.max(0, Math.min(maxIdx, v * maxIdx));
  const i0 = Math.floor(f);
  const i1 = Math.min(maxIdx, i0 + 1);
  const a = segs[i0];
  const b = segs[i1];
  if (!a || !b) return false;
  const frac = f - i0;
  const px = a.position.x + (b.position.x - a.position.x) * frac;
  const py = a.position.y + (b.position.y - a.position.y) * frac;
  const pz = a.position.z + (b.position.z - a.position.z) * frac;
  const prev = segs[Math.max(0, i0 - 1)] ?? a;
  const next = segs[Math.min(maxIdx, i1 + 1)] ?? b;
  let tx = next.position.x - prev.position.x;
  let tz = next.position.z - prev.position.z;
  const tLen = Math.hypot(tx, tz);
  let rx = 1;
  let rz = 0;
  if (tLen > 1e-5) {
    tx /= tLen;
    tz /= tLen;
    rx = tz;
    rz = -tx;
  }
  out.x = px + rx * across;
  out.y = py + up;
  out.z = pz + rz * across;
  return true;
}

function placeTentacleSprite(s: Sprite | null, segs: readonly (Mesh | null)[], p: Readonly<TentacleRequiemSprite>): void {
  if (!s) return;
  s.visible = p.opacity > 0.003;
  if (!s.visible) return;
  if (!sampleTentacleSpine(segs, p.v, p.across, p.up, spineSample)) {
    s.visible = false;
    return;
  }
  s.position.set(spineSample.x, spineSample.y, spineSample.z);
  s.scale.set(p.w, p.h, 1);
  s.material.opacity = p.opacity;
  s.material.rotation = p.spin;
}

/**
 * Renders `tentacle_slap` SkillEntity instances directly from `state.skillEntities`
 * (`position`, `facing`, `state`, `elapsed`, `duration`, `data`) with zero warrior-body
 * boolean polling, plus Requiem's spectral overlay when an allied Skelly Belly has Requiem in effect.
 */
export function TentacleSlapLayer({ simulation }: { simulation: GameSimulation }) {
  const whips = useRef<WhipRefs[]>(
    SLOTS.map(() => ({
      root: null,
      segs: [],
      suckers: [],
      tipGlow: null,
      requiem: null,
      requiemWisps: new Array<Sprite | null>(TENTACLE_REQUIEM_WISPS).fill(null),
      requiemSkulls: new Array<Sprite | null>(TENTACLE_REQUIEM_SKULLS).fill(null),
      requiemTip: null,
      requiemTipGlow: null,
      requiemTipGlowMat: null,
      requiemTipRing: null,
      requiemTipRingMat: null,
      requiemTipSkulls: new Array<Sprite | null>(TENTACLE_REQUIEM_TIP_SKULLS).fill(null),
      requiemTipSkel: emptySpectralSkeletonRefs(),
    })),
  );
  const requiemFades = useMemo(() => new RequiemFadeBook(), []);
  const tex = useMemo(
    () => ({ skull: spectralSkullTexture(), wisp: spectralWispTexture(), ring: spectralRingTexture() }),
    [],
  );

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = simulation.getState();
    const t = clock.elapsedTime;
    const calm = gameSettings.getSnapshot().lessAnimation;
    requiemFades.begin();

    let slotIdx = 0;
    for (const entity of state.skillEntities) {
      if (entity.skillId !== 'tentacle_slap' || entity.state === 'expired') continue;
      if (slotIdx >= SLOTS.length) break;
      const slot = slotIdx++;
      const w = whips.current[slot];
      if (!w.root) continue;

      const dur = entity.duration;
      const e = entity.elapsed;
      if (dur <= 0 || e >= dur) {
        w.root.visible = false;
        continue;
      }
      w.root.visible = true;

      const blockedAt = Number(entity.data.blockedAt ?? -1);
      const blocked = blockedAt >= 0 && e >= blockedAt;
      // Stop-and-sweep: a blocked thrust recoils (knockback) and sweeps early, from there
      const sweepStartAt = Number(entity.data.sweepStartAt ?? TENTACLE_WHIP_APEX_SEC);
      const beforeApex = entity.state === 'extending' && e < TENTACLE_WHIP_APEX_SEC && !blocked;
      const sweepT = blocked ? 0 : Math.min(1, Math.max(0, (e - sweepStartAt) / TENTACLE_SWEEP_SEC));
      const sweeping = entity.state === 'sweeping' || (!blocked && sweepT > 0 && sweepT < 1);
      // A hard cancel mid-sweep (God's Hand) retracts from where the tip was
      const sweptBeforeBlock = blocked && blockedAt > sweepStartAt + 1e-6;
      const reach = tentacleEntityReach(entity);
      const raise = beforeApex ? 1 - e / TENTACLE_WHIP_APEX_SEC : 0;
      const arch = 0.18 + raise * 1.1;
      const wave = calm || sweeping ? 0 : Math.sin(e * 34) * (0.18 + raise * 0.25);

      const offsetDist = entity.anchor.offsetDistance ?? 0;
      const baseX = entity.position.x - entity.facing.x * offsetDist;
      const baseY = entity.position.y;
      const laneX = Number(entity.data.laneX ?? baseX);
      const tipX = (blocked && !sweptBeforeBlock) || beforeApex ? laneX : Number(entity.data.tipX ?? laneX);
      const lag = sweeping ? 1.9 : 1;

      const dir = entity.facing.z >= 0 ? 1 : -1;
      const startZ = entity.position.z;
      const targetZ = Number(entity.data.targetZ ?? 0);
      const endZ = tentacleWhipEndZ(targetZ, dir);
      const length = Math.abs(endZ - startZ) * Math.max(0.02, reach);
      const spacing = length / (SEGMENTS - 1);
      const sizeMult = Number(entity.data.sizeMult ?? 1);

      for (let i = 0; i < SEGMENTS; i++) {
        const seg = w.segs[i];
        if (!seg) continue;
        const s = i / (SEGMENTS - 1);
        const r = BASE_RADIUS * sizeMult * (1 - s * TIP_TAPER);
        const x =
          baseX +
          (tipX - baseX) * Math.pow(s, lag) +
          Math.sin(s * Math.PI) * Math.sin(s * Math.PI * 2 - e * 20) * wave;
        const y =
          (baseY + START_Y) * (1 - s) +
          TIP_GROUND_Y * s +
          Math.sin(s * Math.PI) * arch * 0.75 +
          raise * s * s * 1.4;
        seg.position.set(x, y, startZ + dir * length * s);
        const stretch = Math.max(1, (spacing * 0.65) / r);
        const sideStep =
          (Math.abs(tipX - baseX) * lag * Math.pow(Math.max(s, 0.02), lag - 1)) / (SEGMENTS - 1);
        const sideStretch = Math.max(1, (sideStep * 0.65) / r);
        seg.scale.set(
          r * sideStretch,
          r * (calm ? 1 : 1 + Math.sin(t * 9 - i * 0.6) * 0.04),
          r * stretch,
        );
      }

      for (let k = 0; k < SUCKERS; k++) {
        const sucker = w.suckers[k];
        const seg = w.segs[k * 2 + 1];
        if (!sucker || !seg) continue;
        const s = (k * 2 + 1) / (SEGMENTS - 1);
        const r = BASE_RADIUS * sizeMult * (1 - s * TIP_TAPER);
        sucker.position.set(seg.position.x, seg.position.y - r * 0.82, seg.position.z);
        sucker.scale.set(r * 0.42, r * 0.18, r * 0.42 * Math.max(1, seg.scale.z / r) * 0.6);
      }

      const slam = beforeApex
        ? e / TENTACLE_WHIP_APEX_SEC
        : sweeping
          ? 0.75 + Math.sin(e * 40) * 0.1
          : Math.max(
              0,
              1 - (e - (blocked ? blockedAt : sweepStartAt + TENTACLE_SWEEP_SEC)) / 0.18,
            );
      const tip = w.segs[SEGMENTS - 1];
      if (w.tipGlow) {
        if (tip) w.tipGlow.position.copy(tip.position);
        w.tipGlow.scale.setScalar(0.2 + slam * 0.45);
        w.tipGlow.visible = slam > 0.05;
      }

      // ---- Requiem spectral overlay: spiraling teal-cyan wisps, floating skulls & tip burst ----
      const boosted = tentacleRequiemBoosted(state.fighters, teamOfSlot(entity.ownerId));
      const level = requiemFades.level(entity.id, boosted, dt);
      const showReq = level > 0.003;
      if (w.requiem) w.requiem.visible = showReq;
      if (showReq) {
        const hit = Boolean(entity.data.whipHit) || Boolean(entity.data.sweepHit);
        const tipBurst = beforeApex ? Math.max(0, (slam - 0.55) / 0.45) * (hit ? 1 : 0.6) : Math.max(0, slam);
        requiemFrame.level = level;
        requiemFrame.reach = reach;
        requiemFrame.sizeMult = sizeMult;
        requiemFrame.tipBurst = tipBurst;
        requiemFrame.hit = hit;
        requiemFrame.t = t;
        requiemFrame.phase = entity.id * 1.7;
        requiemFrame.lessAnim = calm;

        for (let k = 0; k < TENTACLE_REQUIEM_WISPS; k++) {
          placeTentacleSprite(w.requiemWisps[k], w.segs, tentacleRequiemWisp(k, requiemFrame, requiemSprite));
        }
        for (let k = 0; k < TENTACLE_REQUIEM_SKULLS; k++) {
          placeTentacleSprite(w.requiemSkulls[k], w.segs, tentacleRequiemSkull(k, requiemFrame, requiemSprite));
        }
        tentacleRequiemTipFx(requiemFrame, requiemTipFx);
        const showTip = Boolean(tip) && (requiemTipFx.glowOpacity > 0.003 || requiemTipFx.ringOpacity > 0.003);
        if (w.requiemTip) {
          w.requiemTip.visible = showTip;
          if (showTip && tip) w.requiemTip.position.copy(tip.position);
        }
        if (showTip && tip) {
          if (w.requiemTipGlow && w.requiemTipGlowMat) {
            w.requiemTipGlow.scale.setScalar(requiemTipFx.glowScale);
            w.requiemTipGlowMat.opacity = requiemTipFx.glowOpacity;
          }
          if (w.requiemTipRing && w.requiemTipRingMat) {
            w.requiemTipRing.scale.setScalar(requiemTipFx.ringScale / REQUIEM_RING_TEX_PEAK);
            w.requiemTipRing.rotation.z = requiemTipFx.ringSpin;
            w.requiemTipRingMat.opacity = requiemTipFx.ringOpacity;
          }
          for (let j = 0; j < TENTACLE_REQUIEM_TIP_SKULLS; j++) {
            const s = w.requiemTipSkulls[j];
            if (!s) continue;
            const p = tentacleRequiemTipSkull(j, requiemFrame, requiemTipSkull);
            s.visible = p.opacity > 0.003;
            if (!s.visible) continue;
            s.position.set(p.x, p.y, p.z);
            s.scale.set(p.size, p.size, 1);
            s.material.opacity = p.opacity;
          }
          drawSpectralSkeleton(w.requiemTipSkel, {
            x: tip.position.x,
            y: tip.position.y + requiemTipFx.skelRiseY,
            z: tip.position.z,
            heading: dir > 0 ? 0 : Math.PI,
            scale: requiemTipFx.skelScale,
            level: requiemTipFx.skelLevel,
            pop: requiemTipFx.skelPop,
            pose: tentacleRequiemTipPose(t, requiemFrame.phase, calm, requiemTipPose),
          });
        } else {
          drawSpectralSkeleton(w.requiemTipSkel, {
            x: 0,
            y: 0,
            z: 0,
            heading: 0,
            scale: 1,
            level: 0,
            pop: 0,
            pose: requiemTipPose,
          });
        }
      }
    }
    requiemFades.end();

    for (let s = slotIdx; s < SLOTS.length; s++) {
      const w = whips.current[s];
      if (w.root) w.root.visible = false;
      if (w.requiem) w.requiem.visible = false;
    }
  });

  return (
    <group name="tentacle-slaps">
      {SLOTS.map((slot) => (
        <group
          key={slot}
          ref={(el) => {
            whips.current[slot].root = el;
          }}
          visible={false}
        >
          {Array.from({ length: SEGMENTS }, (_, i) => (
            <mesh
              key={i}
              castShadow={i % 3 === 0}
              ref={(el) => {
                whips.current[slot].segs[i] = el;
              }}
            >
              <sphereGeometry args={[1, 16, 12]} />
              <meshPhysicalMaterial
                color={i % 4 === 3 ? GREEN_DARK : GREEN}
                emissive="#0e7490"
                emissiveIntensity={0.12}
                roughness={0.18}
                clearcoat={1}
                clearcoatRoughness={0.08}
              />
            </mesh>
          ))}
          {Array.from({ length: SUCKERS }, (_, k) => (
            <mesh
              key={k}
              ref={(el) => {
                whips.current[slot].suckers[k] = el;
              }}
            >
              <sphereGeometry args={[1, 10, 8]} />
              <meshStandardMaterial color={SUCKER} roughness={0.45} />
            </mesh>
          ))}
          <mesh
            ref={(el) => {
              whips.current[slot].tipGlow = el;
            }}
          >
            <sphereGeometry args={[1, 14, 10]} />
            <meshBasicMaterial
              color="#a5f3fc"
              transparent
              opacity={0.45}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>

          {/* Requiem spectral overlay: spiraling wisps, drifting skulls, and tip burst/skeleton */}
          <group
            ref={(el) => {
              whips.current[slot].requiem = el;
            }}
            visible={false}
          >
            {WISP_KEYS.map((k) => (
              <sprite
                key={`wisp-${k}`}
                ref={(el) => {
                  whips.current[slot].requiemWisps[k] = el;
                }}
                renderOrder={4}
              >
                <spriteMaterial
                  map={tex.wisp}
                  color={TENTACLE_REQUIEM_TINTS[k % TENTACLE_REQUIEM_TINTS.length]}
                  transparent
                  opacity={0}
                  depthWrite={false}
                  blending={AdditiveBlending}
                  toneMapped={false}
                />
              </sprite>
            ))}
            {SKULL_KEYS.map((k) => (
              <sprite
                key={`skull-${k}`}
                ref={(el) => {
                  whips.current[slot].requiemSkulls[k] = el;
                }}
                renderOrder={5}
              >
                <spriteMaterial
                  map={tex.skull}
                  color={TENTACLE_REQUIEM_TINTS[k % TENTACLE_REQUIEM_TINTS.length]}
                  transparent
                  opacity={0}
                  depthWrite={false}
                  toneMapped={false}
                />
              </sprite>
            ))}
            <group
              ref={(el) => {
                whips.current[slot].requiemTip = el;
              }}
              visible={false}
            >
              <mesh
                ref={(el) => {
                  whips.current[slot].requiemTipGlow = el;
                }}
                renderOrder={4}
              >
                <sphereGeometry args={[0.5, 16, 12]} />
                <meshBasicMaterial
                  ref={(el) => {
                    whips.current[slot].requiemTipGlowMat = el;
                  }}
                  color={TENTACLE_REQUIEM_BURST_COLOR}
                  transparent
                  opacity={0}
                  blending={AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
              <mesh
                ref={(el) => {
                  whips.current[slot].requiemTipRing = el;
                }}
                position={[0, -0.08, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                renderOrder={4}
              >
                <planeGeometry args={[2, 2]} />
                <meshBasicMaterial
                  ref={(el) => {
                    whips.current[slot].requiemTipRingMat = el;
                  }}
                  map={tex.ring}
                  color={TENTACLE_REQUIEM_BURST_HOT_COLOR}
                  transparent
                  opacity={0}
                  side={DoubleSide}
                  blending={AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
              {TIP_SKULL_KEYS.map((j) => (
                <sprite
                  key={`tip-skull-${j}`}
                  ref={(el) => {
                    whips.current[slot].requiemTipSkulls[j] = el;
                  }}
                  renderOrder={5}
                >
                  <spriteMaterial
                    map={tex.skull}
                    color={j % 2 === 0 ? TENTACLE_REQUIEM_BURST_HOT_COLOR : REQUIEM_BOOST_COLOR}
                    transparent
                    opacity={0}
                    depthWrite={false}
                    toneMapped={false}
                  />
                </sprite>
              ))}
            </group>
            <SpectralSkeleton
              onPart={(part, el) => {
                storeSpectralPart(whips.current[slot].requiemTipSkel, part, el);
              }}
            />
          </group>
        </group>
      ))}
    </group>
  );
}
