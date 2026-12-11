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
import type { Team } from '../engine/types';
import { getWarriorDefinition } from '../engine/warriors/registry';
import { gameSettings } from '../game/settings';
import { ProjectileAura, ProjectileCore } from './projectileVisuals';

const MAX_RENDERED_PROJECTILES = 16;
const MAX_RENDERED_IMPACTS = 12;
const TRAIL_GHOST_COUNT = 4;
const TEAMS = [0, 1] as const;

const COURT_BASELINE_SPAN = Math.abs(P1_BASELINE_Z - P2_BASELINE_Z);
const NOMINAL_FLIGHT_SEC = COURT_BASELINE_SPAN / STANDARD_ATTACK_SPEED;

function makeGrid<T>(rows: number, cols: number, fill: T): T[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill));
}

/**
 * Pooled imperative renderer for every warrior's projectile visual plus
 * ghost trails and hit shockwaves. Each pool slot pre-mounts one pre-tinted
 * variant per team (from that team's warrior) and simply toggles visibility,
 * so flight costs zero allocations or React re-renders.
 */
export function ProjectilesLayer({
  simulation,
  roster,
}: {
  simulation: GameSimulation;
  roster: readonly [string, string];
}) {
  const visualByTeam = useMemo(
    () =>
      [
        getWarriorDefinition(roster[0]).projectileVisual,
        getWarriorDefinition(roster[1]).projectileVisual,
      ] as const,
    [roster],
  );

  const rootRefs = useRef<(Group | null)[]>([]);
  const shadowRefs = useRef<(Mesh | null)[]>([]);
  const shadowMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const elevatedRefs = useRef<(Group | null)[]>([]);
  const variantRefs = useRef<(Group | null)[][]>(makeGrid(MAX_RENDERED_PROJECTILES, 2, null));
  const spinRefs = useRef<(Group | null)[][]>(makeGrid(MAX_RENDERED_PROJECTILES, 2, null));
  const trailMeshRefs = useRef<(Mesh | null)[][]>(
    makeGrid(MAX_RENDERED_PROJECTILES, TRAIL_GHOST_COUNT, null),
  );
  const trailMatRefs = useRef<(MeshBasicMaterial | null)[][]>(
    makeGrid(MAX_RENDERED_PROJECTILES, TRAIL_GHOST_COUNT, null),
  );
  const impactMeshRefs = useRef<(Mesh | null)[]>([]);
  const impactMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);

  const teamColors = useMemo(
    () =>
      TEAMS.map((team) => {
        const p = getTeamPalette(team);
        return { light: new Color(p.light), glow: new Color(p.glow) };
      }),
    [],
  );

  useFrame((_, delta) => {
    const state = simulation.getState();
    const lessAnim = gameSettings.getSnapshot().lessAnimation;

    for (let i = 0; i < MAX_RENDERED_PROJECTILES; i++) {
      const root = rootRefs.current[i];
      if (!root) continue;

      const proj = state.projectiles[i];
      if (!proj) {
        root.visible = false;
        continue;
      }

      root.visible = true;
      root.position.set(proj.x, 0, proj.z);

      // Subtle parabolic flight arc above the pinned ground shadow
      const flightProgress = Math.min(1, proj.age / NOMINAL_FLIGHT_SEC);
      const arc = Math.sin(flightProgress * Math.PI) * 0.36;
      const visualY = proj.y + arc;

      const shadow = shadowRefs.current[i];
      const shadowMat = shadowMatRefs.current[i];
      if (shadow && shadowMat) {
        const s = Math.max(0.62, 1 - arc * 0.42);
        shadow.scale.set(s, s, 1);
        shadowMat.opacity = 0.38 * s;
      }

      const elevated = elevatedRefs.current[i];
      if (elevated) elevated.position.y = visualY;

      const dir = proj.vz > 0 ? 1 : -1;
      for (const team of TEAMS) {
        const active = proj.ownerTeam === team;
        const variant = variantRefs.current[i][team];
        if (variant) variant.visible = active;
        const spin = spinRefs.current[i][team];
        if (active && spin) {
          spin.rotation.x += dir * delta * 15;
          spin.rotation.y += delta * 8.5;
          spin.rotation.z += dir * delta * 5;
        }
      }

      // Shrinking, fading team-colored ghost trail spheres
      const tc = teamColors[proj.ownerTeam];
      for (let g = 0; g < TRAIL_GHOST_COUNT; g++) {
        const gMesh = trailMeshRefs.current[i][g];
        const gMat = trailMatRefs.current[i][g];
        if (!gMesh || !gMat) continue;

        const lagSec = (g + 1) * 0.021;
        if (lessAnim || proj.age < lagSec * 0.65) {
          gMesh.visible = false;
          continue;
        }
        const lagProg = Math.min(1, Math.max(0, proj.age - lagSec) / NOMINAL_FLIGHT_SEC);
        gMesh.visible = true;
        gMesh.position.set(
          -proj.vx * lagSec,
          proj.y + Math.sin(lagProg * Math.PI) * 0.36,
          -proj.vz * lagSec,
        );
        gMat.color.copy(g % 2 === 0 ? tc.glow : tc.light);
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
      const tc = teamColors[imp.team];
      mat.color.copy(tc.light);
      mat.emissive.copy(tc.glow);
      mat.opacity = Math.max(0, (1 - progress) * 0.85);
    }
  });

  return (
    <group name="projectiles-and-impacts">
      {Array.from({ length: MAX_RENDERED_PROJECTILES }).map((_, idx) => (
        <group
          key={`proj-pool-${idx}`}
          ref={(el) => {
            rootRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh
            ref={(el) => {
              shadowRefs.current[idx] = el;
            }}
            position={[0, 0.02, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[STANDARD_ATTACK_RADIUS * 0.96, 24]} />
            <meshBasicMaterial
              ref={(el) => {
                shadowMatRefs.current[idx] = el;
              }}
              color="#0a121c"
              transparent
              opacity={0.38}
              depthWrite={false}
            />
          </mesh>

          {Array.from({ length: TRAIL_GHOST_COUNT }).map((__, gIdx) => (
            <mesh
              key={`trail-${gIdx}`}
              ref={(el) => {
                trailMeshRefs.current[idx][gIdx] = el;
              }}
              visible={false}
            >
              <sphereGeometry args={[STANDARD_ATTACK_RADIUS * (0.72 - gIdx * 0.14), 12, 12]} />
              <meshBasicMaterial
                ref={(el) => {
                  trailMatRefs.current[idx][gIdx] = el;
                }}
                transparent
                depthWrite={false}
                opacity={0.44 - gIdx * 0.095}
              />
            </mesh>
          ))}

          <group
            ref={(el) => {
              elevatedRefs.current[idx] = el;
            }}
            position={[0, 0.65, 0]}
          >
            {TEAMS.map((team: Team) => (
              <group
                key={`${team}-${visualByTeam[team]}`}
                ref={(el) => {
                  variantRefs.current[idx][team] = el;
                }}
                visible={false}
              >
                {/* Aura stays aligned with travel: team 0 flies toward -Z */}
                <group rotation={[0, team === 0 ? Math.PI : 0, 0]}>
                  <ProjectileAura visualType={visualByTeam[team]} team={team} />
                </group>
                <group
                  ref={(el) => {
                    spinRefs.current[idx][team] = el;
                  }}
                >
                  <ProjectileCore visualType={visualByTeam[team]} team={team} />
                </group>
              </group>
            ))}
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
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
