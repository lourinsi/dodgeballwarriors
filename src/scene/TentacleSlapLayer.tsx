import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, type Group, type Mesh } from 'three';
import { TENTACLE_SWEEP_SEC, TENTACLE_WHIP_APEX_SEC } from '../engine/warriors/constants/hentopius_skills';
import { tentacleWhipEndZ } from '../engine/warriors/tentacle';
import { tentacleEntityReach } from '../engine/skills/pass1Skills';
import type { GameSimulation } from '../engine/simulation';
import { gameSettings } from '../game/settings';

const SLOTS = [0, 1, 2, 3] as const;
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
}

/**
 * Renders `tentacle_slap` SkillEntity instances directly from `state.skillEntities`
 * (`position`, `facing`, `state`, `elapsed`, `duration`, `data`) with zero warrior-body
 * boolean polling.
 */
export function TentacleSlapLayer({ simulation }: { simulation: GameSimulation }) {
  const whips = useRef<WhipRefs[]>(
    SLOTS.map(() => ({ root: null, segs: [], suckers: [], tipGlow: null })),
  );

  useFrame(({ clock }) => {
    const state = simulation.getState();
    const t = clock.elapsedTime;
    const calm = gameSettings.getSnapshot().lessAnimation;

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

      if (w.tipGlow) {
        const tip = w.segs[SEGMENTS - 1];
        if (tip) w.tipGlow.position.copy(tip.position);
        const slam = beforeApex
          ? e / TENTACLE_WHIP_APEX_SEC
          : sweeping
            ? 0.75 + Math.sin(e * 40) * 0.1
            : Math.max(
                0,
                1 - (e - (blocked ? blockedAt : sweepStartAt + TENTACLE_SWEEP_SEC)) / 0.12,
              );
        w.tipGlow.scale.setScalar(0.2 + slam * 0.45);
        w.tipGlow.visible = slam > 0.05;
      }
    }

    for (let s = slotIdx; s < SLOTS.length; s++) {
      const w = whips.current[s];
      if (w.root) w.root.visible = false;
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
        </group>
      ))}
    </group>
  );
}
