import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, type Group, type Mesh } from 'three';
import { TENTACLE_WHIP_APEX_SEC } from '../engine/constants';
import { tentacleWhipEndZ, tentacleWhipReach, tentacleWhipStartZ } from '../engine/warriors/tentacle';
import type { GameSimulation } from '../engine/simulation';
import { gameSettings } from '../game/settings';

const TEAMS = [0, 1] as const;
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
 * Hentopius Q: a thick, glossy, segmented tentacle that shoots out of his body
 * to the far baseline, slams down at the apex and snaps back. Its lane follows
 * his live x every frame (matching the engine, which checks his x at the apex).
 * Pure useFrame + refs over pre-allocated meshes.
 */
export function TentacleSlapLayer({ simulation }: { simulation: GameSimulation }) {
  const whips = useRef<WhipRefs[]>(
    TEAMS.map(() => ({ root: null, segs: [], suckers: [], tipGlow: null })),
  );

  useFrame(({ clock }) => {
    const state = simulation.getState();
    const t = clock.elapsedTime;
    const calm = gameSettings.getSnapshot().lessAnimation;

    for (const team of TEAMS) {
      const w = whips.current[team];
      if (!w.root) continue;
      const hen = state.fighters[team];
      if (hen.tentacleWhipTimer <= 0 || hen.tentacleWhipDuration <= 0) {
        w.root.visible = false;
        continue;
      }
      w.root.visible = true;

      const target = state.fighters[team === 0 ? 1 : 0];
      const dur = hen.tentacleWhipDuration;
      const e = dur - hen.tentacleWhipTimer;
      const blockedAt = hen.tentacleWhipBlockedAt;
      const blocked = blockedAt >= 0 && e >= blockedAt;
      const beforeApex = e < TENTACLE_WHIP_APEX_SEC && !blocked;
      // Reach out to full length by the apex, then slither back just as slowly
      // (or stop on an enemy Winion and slither back from there)
      const reach = tentacleWhipReach(e, dur, blockedAt);
      // Arched high while extending, slammed flat at the apex
      const raise = beforeApex ? 1 - e / TENTACLE_WHIP_APEX_SEC : 0;
      const arch = 0.18 + raise * 1.1;
      const wave = calm ? 0 : Math.sin(e * 34) * (0.18 + raise * 0.25);

      const dir = hen.facingZ;
      const startZ = tentacleWhipStartZ(hen.z, dir);
      const endZ = tentacleWhipEndZ(target.z, dir);
      const length = Math.abs(endZ - startZ) * Math.max(0.02, reach);
      const spacing = length / (SEGMENTS - 1);

      for (let i = 0; i < SEGMENTS; i++) {
        const seg = w.segs[i];
        if (!seg) continue;
        const s = i / (SEGMENTS - 1);
        const r = BASE_RADIUS * (1 - s * TIP_TAPER);
        // Whipping S-curve that is pinned at both ends (the lane stays on his x)
        const x = hen.x + Math.sin(s * Math.PI) * Math.sin(s * Math.PI * 2 - e * 20) * wave;
        const y =
          START_Y * (1 - s) +
          TIP_GROUND_Y * s +
          Math.sin(s * Math.PI) * arch * 0.75 +
          raise * s * s * 1.4;
        seg.position.set(x, y, startZ + dir * length * s);
        // Stretch each sphere along the court so neighbours always overlap
        const stretch = Math.max(1, (spacing * 0.65) / r);
        seg.scale.set(r, r * (calm ? 1 : 1 + Math.sin(t * 9 - i * 0.6) * 0.04), r * stretch);
      }

      // Suckers ride the underside of every other segment
      for (let k = 0; k < SUCKERS; k++) {
        const sucker = w.suckers[k];
        const seg = w.segs[k * 2 + 1];
        if (!sucker || !seg) continue;
        const s = (k * 2 + 1) / (SEGMENTS - 1);
        const r = BASE_RADIUS * (1 - s * TIP_TAPER);
        sucker.position.set(seg.position.x, seg.position.y - r * 0.82, seg.position.z);
        sucker.scale.set(r * 0.42, r * 0.18, r * 0.42 * Math.max(1, seg.scale.z / r) * 0.6);
      }

      // Wet glint at the tip as it slams
      if (w.tipGlow) {
        const tip = w.segs[SEGMENTS - 1];
        if (tip) w.tipGlow.position.copy(tip.position);
        const slam = beforeApex
          ? e / TENTACLE_WHIP_APEX_SEC
          : Math.max(0, 1 - (e - (blocked ? blockedAt : TENTACLE_WHIP_APEX_SEC)) / 0.12);
        w.tipGlow.scale.setScalar(0.2 + slam * 0.45);
        w.tipGlow.visible = slam > 0.05;
      }
    }
  });

  return (
    <group name="tentacle-slaps">
      {TEAMS.map((team) => (
        <group
          key={team}
          ref={(el) => {
            whips.current[team].root = el;
          }}
          visible={false}
        >
          {Array.from({ length: SEGMENTS }, (_, i) => (
            <mesh
              key={i}
              castShadow={i % 3 === 0}
              ref={(el) => {
                whips.current[team].segs[i] = el;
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
                whips.current[team].suckers[k] = el;
              }}
            >
              <sphereGeometry args={[1, 10, 8]} />
              <meshStandardMaterial color={SUCKER} roughness={0.45} />
            </mesh>
          ))}
          <mesh
            ref={(el) => {
              whips.current[team].tipGlow = el;
            }}
          >
            <sphereGeometry args={[1, 14, 10]} />
            <meshBasicMaterial color="#a5f3fc" transparent opacity={0.45} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
