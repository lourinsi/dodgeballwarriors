import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import {
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  SUNRAY_DURATION_SEC,
} from '../engine/constants';
import { sunrayBeam, sunrayHitsBody } from '../engine/warriors/sunray';
import type { GameSimulation } from '../engine/simulation';
import { gameSettings } from '../game/settings';

const TEAMS = [0, 1] as const;
const BEAM_Y = 0.95;
const RAMP_IN_SEC = 0.12;
const RAMP_OUT_SEC = 0.16;

interface BeamRefs {
  root: Group | null;
  axis: Group | null;
  core: Mesh | null;
  inner: Mesh | null;
  outer: Mesh | null;
  outerMat: MeshBasicMaterial | null;
  origin: Mesh | null;
  flare: Group | null;
  flareRing: Mesh | null;
  lane: Mesh | null;
  laneMat: MeshBasicMaterial | null;
}

function emptyRefs(): BeamRefs {
  return {
    root: null,
    axis: null,
    core: null,
    inner: null,
    outer: null,
    outerMat: null,
    origin: null,
    flare: null,
    flareRing: null,
    lane: null,
    laneMat: null,
  };
}

/**
 * Sun's full-court Sunray: one pre-mounted beam per team (core + glow layers,
 * hand glow, far-wall impact flare, and a lane marker on the target baseline).
 * The beam is angled so it crosses the target baseline exactly at `sunrayX`,
 * which is where the engine checks for damage. Pure useFrame + refs.
 */
export function SunrayLayer({ simulation }: { simulation: GameSimulation }) {
  const beams = useRef<BeamRefs[]>([emptyRefs(), emptyRefs()]);

  useFrame(({ clock }) => {
    const state = simulation.getState();
    const t = clock.elapsedTime;
    const calm = gameSettings.getSnapshot().lessAnimation;

    for (const team of TEAMS) {
      const b = beams.current[team];
      if (!b.root) continue;
      const sun = state.fighters[team];
      if (sun.sunrayTimer <= 0) {
        b.root.visible = false;
        if (b.lane) b.lane.visible = false;
        continue;
      }
      b.root.visible = true;
      if (b.lane) b.lane.visible = true;

      const elapsed = SUNRAY_DURATION_SEC - sun.sunrayTimer;
      const ramp = Math.min(1, elapsed / RAMP_IN_SEC, sun.sunrayTimer / RAMP_OUT_SEC);
      const pulse = calm ? 1 : 1 + Math.sin(t * 38) * 0.14 + Math.sin(t * 17) * 0.06;

      // Exactly the beam the engine hit-tests (angled capsule, cut off at SUNRAY_LENGTH)
      const beam = sunrayBeam(sun.x, sun.z, sun.facingZ, sun.sunrayX);
      const targetZ = team === 0 ? P2_BASELINE_Z : P1_BASELINE_Z;
      const length = beam.length;
      const reaches = sunrayHitsBody(beam, sun.sunrayX, targetZ, state.fighters[team === 0 ? 1 : 0].radius);

      b.root.position.set(beam.startX, BEAM_Y, beam.startZ);
      b.root.rotation.set(0, Math.atan2(beam.dirX, beam.dirZ), 0);
      for (const [mesh, width] of [
        [b.core, 1],
        [b.inner, 1],
        [b.outer, 1.05],
      ] as const) {
        if (!mesh) continue;
        const w = ramp * pulse * width;
        mesh.position.set(0, length / 2, 0);
        mesh.scale.set(w, length, w);
      }
      if (b.outerMat) b.outerMat.opacity = 0.32 * ramp;
      if (b.origin) b.origin.scale.setScalar(ramp * (0.9 + Math.sin(t * 30) * 0.12));
      if (b.flare) {
        b.flare.position.set(0, 0, length);
        b.flare.scale.setScalar(ramp * (1 + Math.sin(t * 24) * 0.18));
      }
      if (b.flareRing) b.flareRing.rotation.z = t * 6;

      // Lane marker where the beam crosses the target's baseline (world space)
      if (b.lane && b.laneMat) {
        b.lane.position.set(sun.sunrayX, 0.05, targetZ);
        b.lane.scale.setScalar(0.9 + Math.sin(t * 18) * 0.08);
        b.laneMat.opacity = (reaches ? 0.65 : 0.18) * ramp;
      }
    }
  });

  return (
    <group name="sunray-beams">
      {TEAMS.map((team) => (
        <group key={team}>
          <group
            ref={(el) => {
              beams.current[team].root = el;
            }}
            visible={false}
          >
            {/* Beam axis: local +Y of the cylinders points down the court */}
            <group
              rotation={[Math.PI / 2, 0, 0]}
              ref={(el) => {
                beams.current[team].axis = el;
              }}
            >
              <mesh
                ref={(el) => {
                  beams.current[team].core = el;
                }}
                renderOrder={3}
              >
                <cylinderGeometry args={[0.12, 0.12, 1, 14, 1, true]} />
                <meshBasicMaterial color="#fffbe8" toneMapped={false} />
              </mesh>
              <mesh
                ref={(el) => {
                  beams.current[team].inner = el;
                }}
                renderOrder={3}
              >
                <cylinderGeometry args={[0.3, 0.3, 1, 18, 1, true]} />
                <meshBasicMaterial
                  color="#ffd23f"
                  transparent
                  opacity={0.55}
                  blending={AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
              <mesh
                ref={(el) => {
                  beams.current[team].outer = el;
                }}
                renderOrder={2}
              >
                <cylinderGeometry args={[0.62, 0.62, 1, 22, 1, true]} />
                <meshBasicMaterial
                  ref={(el) => {
                    beams.current[team].outerMat = el;
                  }}
                  color="#ff9d1c"
                  transparent
                  opacity={0.32}
                  blending={AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            </group>

            {/* Glow cupped in Sun's hands */}
            <mesh
              ref={(el) => {
                beams.current[team].origin = el;
              }}
            >
              <sphereGeometry args={[0.38, 18, 14]} />
              <meshBasicMaterial color="#fff1a8" transparent opacity={0.85} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
            </mesh>

            {/* Far-wall impact flare */}
            <group
              ref={(el) => {
                beams.current[team].flare = el;
              }}
            >
              <mesh>
                <sphereGeometry args={[0.55, 18, 14]} />
                <meshBasicMaterial color="#fff6c4" transparent opacity={0.9} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
              </mesh>
              <mesh
                ref={(el) => {
                  beams.current[team].flareRing = el;
                }}
              >
                <ringGeometry args={[0.7, 1.05, 10]} />
                <meshBasicMaterial color="#ffb400" transparent opacity={0.7} blending={AdditiveBlending} depthWrite={false} side={2} toneMapped={false} />
              </mesh>
            </group>
          </group>

          <mesh
            ref={(el) => {
              beams.current[team].lane = el;
            }}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={2}
          >
            <ringGeometry args={[0.55, 0.85, 32]} />
            <meshBasicMaterial
              ref={(el) => {
                beams.current[team].laneMat = el;
              }}
              color="#ffd23f"
              transparent
              opacity={0}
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
