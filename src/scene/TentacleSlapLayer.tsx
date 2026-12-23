import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, type Group, type Mesh } from 'three';
import { TENTACLE_SWEEP_SEC, TENTACLE_WHIP_APEX_SEC } from '../engine/warriors/constants/hentopius_skills';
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
 * Hentopius E Tentacle Slap: a thick, glossy, segmented tentacle that thrusts out of his
 * body straight down its lane (sliding along with him until it lands, then locked) to the
 * far end, slams down, whips its tip a fixed length toward where the enemy stood as it
 * landed (the body trailing like a whip), then slithers home. The tip follows the engine's live tentacleTipX.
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

      const dur = hen.tentacleWhipDuration;
      const e = dur - hen.tentacleWhipTimer;
      const blockedAt = hen.tentacleWhipBlockedAt;
      const blocked = blockedAt >= 0 && e >= blockedAt;
      const beforeApex = e < TENTACLE_WHIP_APEX_SEC && !blocked;
      // 0..1 through the sweep along the far end (0 before it, 1 after)
      const sweepT = blocked ? 0 : Math.min(1, Math.max(0, (e - TENTACLE_WHIP_APEX_SEC) / TENTACLE_SWEEP_SEC));
      const sweeping = !blocked && sweepT > 0 && sweepT < 1;
      // Reach out to full length by the apex, hold it through the sweep, then slither back
      // (or stop on a Winion / shield / Flick and slither back from there)
      const reach = tentacleWhipReach(e, dur, blockedAt);
      // Arched high while extending, slammed flat at the apex, hugging the floor as it sweeps
      const raise = beforeApex ? 1 - e / TENTACLE_WHIP_APEX_SEC : 0;
      const arch = 0.18 + raise * 1.1;
      const wave = calm || sweeping ? 0 : Math.sin(e * 34) * (0.18 + raise * 0.25);
      // Base at Hentopius, tip on the locked lane (then wherever the sweep has dragged it)
      const baseX = hen.x;
      const tipX = blocked || beforeApex ? hen.tentacleLaneX : hen.tentacleTipX;
      // While sweeping the body lags behind the tip like a cracked whip
      const lag = sweeping ? 1.9 : 1;

      const dir = hen.facingZ;
      const startZ = tentacleWhipStartZ(hen.z, dir);
      const endZ = tentacleWhipEndZ(hen.tentacleTargetZ, dir);
      const length = Math.abs(endZ - startZ) * Math.max(0.02, reach);
      const spacing = length / (SEGMENTS - 1);

      for (let i = 0; i < SEGMENTS; i++) {
        const seg = w.segs[i];
        if (!seg) continue;
        const s = i / (SEGMENTS - 1);
        const r = BASE_RADIUS * hen.tentacleSizeMult * (1 - s * TIP_TAPER);
        // Whipping S-curve pinned at both ends: from his body out to the tip
        const x =
          baseX +
          (tipX - baseX) * Math.pow(s, lag) +
          Math.sin(s * Math.PI) * Math.sin(s * Math.PI * 2 - e * 20) * wave;
        const y =
          START_Y * (1 - s) +
          TIP_GROUND_Y * s +
          Math.sin(s * Math.PI) * arch * 0.75 +
          raise * s * s * 1.4;
        seg.position.set(x, y, startZ + dir * length * s);
        // Stretch each sphere along the court (and sideways, where the body slants toward the
        // swept tip) so neighbours always overlap
        const stretch = Math.max(1, (spacing * 0.65) / r);
        const sideStep = (Math.abs(tipX - baseX) * lag * Math.pow(Math.max(s, 0.02), lag - 1)) / (SEGMENTS - 1);
        const sideStretch = Math.max(1, (sideStep * 0.65) / r);
        seg.scale.set(r * sideStretch, r * (calm ? 1 : 1 + Math.sin(t * 9 - i * 0.6) * 0.04), r * stretch);
      }

      // Suckers ride the underside of every other segment
      for (let k = 0; k < SUCKERS; k++) {
        const sucker = w.suckers[k];
        const seg = w.segs[k * 2 + 1];
        if (!sucker || !seg) continue;
        const s = (k * 2 + 1) / (SEGMENTS - 1);
        const r = BASE_RADIUS * hen.tentacleSizeMult * (1 - s * TIP_TAPER);
        sucker.position.set(seg.position.x, seg.position.y - r * 0.82, seg.position.z);
        sucker.scale.set(r * 0.42, r * 0.18, r * 0.42 * Math.max(1, seg.scale.z / r) * 0.6);
      }

      // Wet glint at the tip as it slams
      if (w.tipGlow) {
        const tip = w.segs[SEGMENTS - 1];
        if (tip) w.tipGlow.position.copy(tip.position);
        // Glows as it slams, and stays lit while the tip drags along the far end
        const slam = beforeApex
          ? e / TENTACLE_WHIP_APEX_SEC
          : sweeping
            ? 0.75 + Math.sin(e * 40) * 0.1
            : Math.max(0, 1 - (e - (blocked ? blockedAt : TENTACLE_WHIP_APEX_SEC + TENTACLE_SWEEP_SEC)) / 0.12);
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
