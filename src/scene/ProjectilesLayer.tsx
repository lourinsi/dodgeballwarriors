import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Color,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from 'three';
import {
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
  getTeamPalette,
} from '../engine/constants';
import type { GameSimulation } from '../engine/simulation';
import { gameSettings } from '../game/settings';

const MAX_RENDERED_PROJECTILES = 20;
const MAX_RENDERED_IMPACTS = 12;
const TRAIL_GHOST_COUNT = 4;

const COURT_BASELINE_SPAN = Math.abs(P1_BASELINE_Z - P2_BASELINE_Z);
const NOMINAL_FLIGHT_SEC = COURT_BASELINE_SPAN / STANDARD_ATTACK_SPEED;

/**
 * Pooled imperative renderer for warrior projectiles ('cat_yarn' and 'standard')
 * plus hit-impact shockwaves. Zero allocations or React re-renders per frame.
 */
export function ProjectilesLayer({
  simulation,
}: {
  simulation: GameSimulation;
}) {
  const projRootRefs = useRef<(Group | null)[]>([]);
  const projShadowRefs = useRef<(Mesh | null)[]>([]);
  const projShadowMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const projSpinGroupRefs = useRef<(Group | null)[]>([]);
  const yarnVisualRefs = useRef<(Group | null)[]>([]);
  const standardVisualRefs = useRef<(Group | null)[]>([]);

  const yarnCoreMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);
  const yarnBandPrimaryMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);
  const yarnBandAccentMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);
  const wakeMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);
  const trailMeshRefs = useRef<(Mesh | null)[][]>(
    Array.from({ length: MAX_RENDERED_PROJECTILES }, () =>
      Array.from({ length: TRAIL_GHOST_COUNT }, () => null),
    ),
  );
  const trailMatRefs = useRef<(MeshBasicMaterial | null)[][]>(
    Array.from({ length: MAX_RENDERED_PROJECTILES }, () =>
      Array.from({ length: TRAIL_GHOST_COUNT }, () => null),
    ),
  );

  const impactMeshRefs = useRef<(Mesh | null)[]>([]);
  const impactMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);

  const teamPalettes = useMemo(() => {
    const p0 = getTeamPalette(0);
    const p1 = getTeamPalette(1);
    return {
      0: {
        primary: new Color(p0.primary),
        light: new Color(p0.light),
        dark: new Color(p0.dark),
        glow: new Color(p0.glow),
      },
      1: {
        primary: new Color(p1.primary),
        light: new Color(p1.light),
        dark: new Color(p1.dark),
        glow: new Color(p1.glow),
      },
      cream: new Color('#fde68a'),
    };
  }, []);

  useFrame((_, delta) => {
    const state = simulation.getState();

    for (let i = 0; i < MAX_RENDERED_PROJECTILES; i++) {
      const root = projRootRefs.current[i];
      if (!root) continue;

      const proj = state.projectiles[i];
      if (!proj) {
        root.visible = false;
        continue;
      }

      root.visible = true;
      root.position.set(proj.x, 0, proj.z);

      // Subtle parabolic visual flight arc above the pinned ground shadow
      const flightProgress = Math.min(1, proj.age / NOMINAL_FLIGHT_SEC);
      const parabolicArc = Math.sin(flightProgress * Math.PI) * 0.36;
      const visualY = proj.y + parabolicArc;

      const shadowMesh = projShadowRefs.current[i];
      const shadowMat = projShadowMatRefs.current[i];
      if (shadowMesh && shadowMat) {
        const shadowScale = Math.max(0.62, 1 - parabolicArc * 0.42);
        shadowMesh.scale.set(shadowScale, shadowScale, 1);
        shadowMat.opacity = 0.38 * shadowScale;
      }

      const spinGroup = projSpinGroupRefs.current[i];
      if (spinGroup) {
        spinGroup.position.y = visualY;
        const dir = proj.vz > 0 ? 1 : -1;
        spinGroup.rotation.x += dir * delta * 15;
        spinGroup.rotation.y += delta * 8.5;
        spinGroup.rotation.z += dir * delta * 5;
      }

      const isYarn = proj.visualType === 'cat_yarn';
      const yarnGroup = yarnVisualRefs.current[i];
      const stdGroup = standardVisualRefs.current[i];
      if (yarnGroup) yarnGroup.visible = isYarn;
      if (stdGroup) stdGroup.visible = !isYarn;

      const tp = teamPalettes[proj.ownerTeam];
      const coreMat = yarnCoreMatRefs.current[i];
      if (coreMat) {
        coreMat.color.copy(tp.primary);
        coreMat.emissive.copy(tp.dark);
      }
      const bandPrimaryMat = yarnBandPrimaryMatRefs.current[i];
      if (bandPrimaryMat) {
        bandPrimaryMat.color.copy(tp.light);
        bandPrimaryMat.emissive.copy(tp.glow);
      }
      const bandAccentMat = yarnBandAccentMatRefs.current[i];
      if (bandAccentMat) {
        bandAccentMat.color.copy(teamPalettes.cream);
      }
      const wakeMat = wakeMatRefs.current[i];
      if (wakeMat) {
        wakeMat.color.copy(tp.light);
        wakeMat.emissive.copy(tp.glow);
      }

      // Update 4 shrinking, fading ghost trail spheres behind projectile
      const lessAnim = gameSettings.getSnapshot().lessAnimation;
      const trailMeshes = trailMeshRefs.current[i];
      const trailMats = trailMatRefs.current[i];
      for (let g = 0; g < TRAIL_GHOST_COUNT; g++) {
        const gMesh = trailMeshes[g];
        const gMat = trailMats[g];
        if (!gMesh || !gMat) continue;

        const lagSec = (g + 1) * 0.021;
        if (lessAnim || proj.age < lagSec * 0.65) {
          gMesh.visible = false;
          continue;
        }

        const laggedAge = Math.max(0, proj.age - lagSec);
        const lagProg = Math.min(1, laggedAge / NOMINAL_FLIGHT_SEC);
        const lagArc = Math.sin(lagProg * Math.PI) * 0.36;

        gMesh.visible = true;
        gMesh.position.set(
          -proj.vx * lagSec,
          proj.y + lagArc,
          -proj.vz * lagSec,
        );
        gMat.color.copy(g % 2 === 0 ? tp.glow : tp.light);
      }
    }

    for (let i = 0; i < MAX_RENDERED_IMPACTS; i++) {
      const mesh = impactMeshRefs.current[i];
      const mat = impactMatRefs.current[i];
      if (!mesh || !mat) continue;

      const imp = state.impacts[i];
      if (!imp) {
        mesh.visible = false;
        continue;
      }

      const progress = 1 - imp.timer / imp.maxTimer;
      const scale = 0.45 + progress * 1.5;
      mesh.visible = true;
      mesh.position.set(imp.x, 0.04, imp.z);
      mesh.scale.set(scale, scale, 1);

      const tp = teamPalettes[imp.team];
      mat.color.copy(tp.light);
      mat.emissive.copy(tp.glow);
      mat.opacity = Math.max(0, (1 - progress) * 0.85);
    }
  });

  const coreR = STANDARD_ATTACK_RADIUS * 0.86;
  const bandR = STANDARD_ATTACK_RADIUS * 0.86;
  const bandTube = STANDARD_ATTACK_RADIUS * 0.14;

  return (
    <group name="projectiles-and-impacts">
      {Array.from({ length: MAX_RENDERED_PROJECTILES }).map((_, idx) => (
        <group
          key={`proj-pool-${idx}`}
          ref={(el) => {
            projRootRefs.current[idx] = el;
          }}
          visible={false}
        >
          {/* Pinned Ground Shadow Disc */}
          <mesh
            ref={(el) => {
              projShadowRefs.current[idx] = el;
            }}
            position={[0, 0.02, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[STANDARD_ATTACK_RADIUS * 0.96, 24]} />
            <meshBasicMaterial
              ref={(el) => {
                projShadowMatRefs.current[idx] = el;
              }}
              color="#0a121c"
              transparent
              opacity={0.38}
            />
          </mesh>

          {/* 4 Shrinking, Fading Team-Colored Ghost Motion Trail Spheres */}
          {Array.from({ length: TRAIL_GHOST_COUNT }).map((__, gIdx) => {
            const radiusScale = 0.72 - gIdx * 0.14;
            const ghostOpacity = 0.44 - gIdx * 0.095;
            return (
              <mesh
                key={`proj-trail-${idx}-${gIdx}`}
                ref={(el) => {
                  trailMeshRefs.current[idx][gIdx] = el;
                }}
                visible={false}
              >
                <sphereGeometry
                  args={[STANDARD_ATTACK_RADIUS * radiusScale, 12, 12]}
                />
                <meshBasicMaterial
                  ref={(el) => {
                    trailMatRefs.current[idx][gIdx] = el;
                  }}
                  transparent
                  depthWrite={false}
                  opacity={ghostOpacity}
                />
              </mesh>
            );
          })}

          {/* Elevated Spinning Projectile Visual */}
          <group
            ref={(el) => {
              projSpinGroupRefs.current[idx] = el;
            }}
            position={[0, 0.65, 0]}
          >
            {/* Team-Colored Glowing Aura Ring */}
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry
                args={[
                  STANDARD_ATTACK_RADIUS * 1.02,
                  STANDARD_ATTACK_RADIUS * 1.32,
                  24,
                ]}
              />
              <meshStandardMaterial
                ref={(el) => {
                  wakeMatRefs.current[idx] = el;
                }}
                emissiveIntensity={1.4}
                transparent
                opacity={0.68}
                roughness={0.25}
              />
            </mesh>

            {/* 'cat_yarn' Visual: Chunky Criss-Crossed Yarn Ball */}
            <group
              ref={(el) => {
                yarnVisualRefs.current[idx] = el;
              }}
            >
              <mesh castShadow>
                <sphereGeometry args={[coreR, 20, 20]} />
                <meshStandardMaterial
                  ref={(el) => {
                    yarnCoreMatRefs.current[idx] = el;
                  }}
                  emissiveIntensity={0.25}
                  roughness={0.62}
                />
              </mesh>

              {/* Overlapping chunky yarn strands */}
              <mesh rotation={[0.45, 0.2, 0]} castShadow>
                <torusGeometry args={[bandR, bandTube, 10, 24]} />
                <meshStandardMaterial
                  ref={(el) => {
                    yarnBandPrimaryMatRefs.current[idx] = el;
                  }}
                  emissiveIntensity={0.35}
                  roughness={0.55}
                />
              </mesh>
              <mesh rotation={[-0.65, 0.85, 0.35]}>
                <torusGeometry args={[bandR * 0.99, bandTube * 0.92, 10, 24]} />
                <meshStandardMaterial
                  color="#fff3d6"
                  roughness={0.58}
                />
              </mesh>
              <mesh rotation={[1.25, -0.35, 0.75]}>
                <torusGeometry args={[bandR * 0.98, bandTube * 0.95, 10, 24]} />
                <meshStandardMaterial
                  ref={(el) => {
                    yarnBandAccentMatRefs.current[idx] = el;
                  }}
                  roughness={0.55}
                />
              </mesh>
              <mesh rotation={[0.1, 1.15, -0.8]}>
                <torusGeometry args={[bandR * 0.97, bandTube * 0.85, 10, 24]} />
                <meshStandardMaterial
                  color="#ffffff"
                  roughness={0.6}
                />
              </mesh>
            </group>

            {/* 'standard' Fallback Dodgeball Visual */}
            <group
              ref={(el) => {
                standardVisualRefs.current[idx] = el;
              }}
              visible={false}
            >
              <mesh castShadow>
                <sphereGeometry args={[STANDARD_ATTACK_RADIUS, 22, 22]} />
                <meshStandardMaterial
                  color="#ff5a1f"
                  emissive="#ea580c"
                  emissiveIntensity={0.25}
                  roughness={0.3}
                />
              </mesh>
            </group>
          </group>
        </group>
      ))}

      {Array.from({ length: MAX_RENDERED_IMPACTS }).map((_, idx) => (
        <mesh
          key={`impact-pool-${idx}`}
          ref={(el) => {
            impactMeshRefs.current[idx] = el;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.55, 0.88, 32]} />
          <meshStandardMaterial
            ref={(el) => {
              impactMatRefs.current[idx] = el;
            }}
            emissiveIntensity={1.8}
            transparent
            opacity={0.8}
            roughness={0.2}
          />
        </mesh>
      ))}
    </group>
  );
}
