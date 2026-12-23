import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { PLAYER_MAX_X } from '../engine/constants';
import {
  GODS_HAND_LAUNCH_SEC,
  GODS_HAND_LINGER_SEC,
  GODS_HAND_PUNCH_HALF_WIDTH,
  GODS_HAND_RADIUS,
  GODS_HAND_RAISE_SEC,
  GODS_HAND_TELEGRAPH_SEC,
  GODS_HAND_THROW_SEC,
} from '../engine/warriors/constants/gods_knight_skills';
import type { GameSimulation } from '../engine/simulation';

const GOLD = '#f2c14e';
const GOLD_EMISSIVE = '#c98a00';
const TEAMS = [0, 1] as const;
/** Height the slam fist drops from */
const SLAM_START_Y = 7.5;
/** Where the edge punch winds up, just outside the court wall */
const PUNCH_START_X = PLAYER_MAX_X + 1.7;

function easeInCubic(p: number): number {
  return p * p * p;
}

function easeOutCubic(p: number): number {
  return 1 - (1 - p) ** 3;
}

/** One giant golden gauntleted fist; knuckles face local +Z */
function GauntletFist() {
  const metal = { color: GOLD, emissive: GOLD_EMISSIVE, emissiveIntensity: 0.55, metalness: 0.85, roughness: 0.25 };
  return (
    <group>
      {/* Divine glow around the whole fist */}
      <mesh>
        <sphereGeometry args={[0.95, 18, 14]} />
        <meshBasicMaterial color="#fff1a8" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      {/* Back of the hand */}
      <mesh castShadow>
        <boxGeometry args={[0.92, 0.78, 0.66]} />
        <meshStandardMaterial {...metal} />
      </mesh>
      {/* Curled fingers: four knuckle rolls across the front */}
      {[-0.33, -0.11, 0.11, 0.33].map((x, i) => (
        <group key={i} position={[x, 0.08, 0.36]}>
          <mesh castShadow>
            <capsuleGeometry args={[0.105, 0.36, 4, 10]} />
            <meshStandardMaterial {...metal} />
          </mesh>
          <mesh position={[0, 0.2, 0.06]}>
            <sphereGeometry args={[0.07, 10, 8]} />
            <meshStandardMaterial color="#fff3b0" emissive="#ffd54a" emissiveIntensity={0.9} metalness={0.6} roughness={0.2} />
          </mesh>
        </group>
      ))}
      {/* Thumb wrapped across the front */}
      <mesh position={[-0.12, -0.27, 0.42]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <capsuleGeometry args={[0.11, 0.42, 4, 10]} />
        <meshStandardMaterial {...metal} />
      </mesh>
      {/* Engraved holy cross on the back plate */}
      <mesh position={[0, 0.39, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.12, 0.5]} />
        <meshBasicMaterial color="#fff7d6" side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0.395, 0.06]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.36, 0.11]} />
        <meshBasicMaterial color="#fff7d6" side={DoubleSide} />
      </mesh>
      {/* Wrist cuff + divine light forearm */}
      <mesh position={[0, 0, -0.5]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.46, 0.42, 0.34, 20]} />
        <meshStandardMaterial {...metal} color="#d4a017" />
      </mesh>
      <mesh position={[0, 0, -0.68]}>
        <torusGeometry args={[0.46, 0.05, 8, 24]} />
        <meshStandardMaterial color="#fff3b0" emissive="#ffd54a" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[0, 0, -1.9]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.36, 0.44, 2.4, 16, 1, true]} />
        <meshBasicMaterial color="#ffe9a0" transparent opacity={0.35} depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * God's Knight E. Per team: a golden warning rune on the enemy baseline that builds while
 * GK raises his arms (the fist charges up in the sky), then a giant gauntlet that is launched: it slams down (center) or jabs a
 * 2-unit zone at the court edge (edge). An edge hit shoves the target into the
 * far wall; an edge miss just whiffs in place and pulls back.
 * Driven entirely by FighterState in useFrame (zero React re-renders).
 */
export function GodsHandLayer({ simulation }: { simulation: GameSimulation }) {
  const rootRefs = useRef<(Group | null)[]>([]);
  const slamRuneRefs = useRef<(Group | null)[]>([]);
  const edgeRuneRefs = useRef<(Group | null)[]>([]);
  const runeMatRefs = useRef<(MeshBasicMaterial | null)[][]>([[], []]);
  const fistRefs = useRef<(Group | null)[]>([]);
  const beamRefs = useRef<(Mesh | null)[]>([]);
  const beamMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);

  useFrame(() => {
    const state = simulation.getState();
    for (const team of TEAMS) {
      const root = rootRefs.current[team];
      if (!root) continue;
      const gk = state.fighters[team];
      if (!gk.gkHandActive) {
        root.visible = false;
        continue;
      }
      root.visible = true;
      const target = state.fighters[team === 0 ? 1 : 0];
      const age = gk.gkHandAge;
      // Phase 1: GK raises his arms (fist charges). Phase 2: the hand is launched.
      const raise = Math.min(1, age / GODS_HAND_RAISE_SEC);
      const launch = Math.max(0, Math.min(1, (age - GODS_HAND_RAISE_SEC) / GODS_HAND_LAUNCH_SEC));
      const tele = Math.min(1, age / GODS_HAND_TELEGRAPH_SEC);
      const after = Math.max(0, age - GODS_HAND_TELEGRAPH_SEC);
      const fade = 1 - Math.min(1, after / GODS_HAND_LINGER_SEC);
      const edge = gk.gkHandEdge;

      // ---- Warning rune ----
      const slamRune = slamRuneRefs.current[team];
      const edgeRune = edgeRuneRefs.current[team];
      if (slamRune) {
        slamRune.visible = edge === 0;
        slamRune.position.set(gk.gkHandX, 0.035, gk.gkHandZ);
        slamRune.rotation.y = age * 2.4;
        slamRune.scale.setScalar(0.35 + 0.65 * easeOutCubic(raise));
      }
      if (edgeRune) {
        edgeRune.visible = edge !== 0;
        edgeRune.position.set(gk.gkHandX, 0.035, gk.gkHandZ);
        // Chevrons point the way the fist will shove
        edgeRune.scale.set(edge < 0 ? 1 : -1, 1, 1);
      }
      // Pulse speeds up as the launch nears
      const pulse = 0.55 + Math.sin(age * (14 + tele * 30)) * 0.25;
      for (const mat of runeMatRefs.current[team]) {
        if (mat) mat.opacity = (after > 0 ? fade * 0.6 : pulse) * 0.9;
      }

      // ---- Light beam for the vertical slam ----
      const beam = beamRefs.current[team];
      const beamMat = beamMatRefs.current[team];
      if (beam && beamMat) {
        beam.visible = edge === 0;
        beam.position.set(gk.gkHandX, 4, gk.gkHandZ);
        beamMat.opacity = after > 0 ? 0.3 * fade : 0.08 + raise * 0.12 + launch * 0.2;
      }

      // ---- The fist ----
      const fist = fistRefs.current[team];
      if (!fist) continue;
      if (edge === 0) {
        // Charges up in the sky while GK raises his arms, then is launched: drops accelerating, knuckles down
        const hover = SLAM_START_Y + Math.sin(age * 9) * 0.12 * (1 - launch);
        const y =
          after > 0
            ? 0.62 + after * after * 6
            : launch > 0
              ? SLAM_START_Y - (SLAM_START_Y - 0.62) * easeInCubic(launch)
              : hover;
        fist.position.set(gk.gkHandX, y, gk.gkHandZ);
        fist.rotation.set(Math.PI / 2, launch > 0 ? 0 : age * 3.2, 0);
        const squash = after > 0 && after < 0.12 ? 1 - Math.sin((after / 0.12) * Math.PI) * 0.18 : 1;
        const grow = 0.3 + 0.7 * easeOutCubic(raise);
        fist.scale.set(1.75 * grow, 1.75 * grow, 1.75 * grow * squash);
      } else {
        // Winds up just outside the wall, then a short jab into its 2-unit edge zone
        const windX = edge * PUNCH_START_X;
        const jabX = gk.gkHandX;
        let x: number;
        if (after <= 0) {
          // Charges just outside the wall (drawing back) while GK raises his arms, then jabs in
          const cocked = windX + edge * 0.5 * easeOutCubic(raise);
          x = cocked + (jabX - cocked) * easeInCubic(launch);
        } else if (gk.gkHandHit) {
          // Hit: ride behind the target as it's hurled into the far wall, then pull away
          const pull = Math.max(0, after - GODS_HAND_THROW_SEC);
          x = target.x + edge * (0.9 + pull * 6);
        } else {
          // Whiff: no cross-court sweep - just recoil back out of the court
          x = jabX + edge * after * 4.5;
        }
        fist.position.set(x, 0.95 + (after <= 0 ? Math.sin(age * 9) * 0.06 * (1 - launch) : 0), gk.gkHandZ);
        fist.rotation.set(0, (-edge * Math.PI) / 2, 0);
        fist.scale.setScalar(after <= 0 ? 1.6 * (0.3 + 0.7 * easeOutCubic(raise)) : 1.6);
      }
      fist.visible = fade > 0.02;
    }
  });

  return (
    <group name="gods-hand">
      {TEAMS.map((team) => (
        <group
          key={team}
          ref={(el) => {
            rootRefs.current[team] = el;
          }}
          visible={false}
        >
          {/* Circular slam rune */}
          <group
            ref={(el) => {
              slamRuneRefs.current[team] = el;
            }}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[GODS_HAND_RADIUS * 0.86, GODS_HAND_RADIUS, 48]} />
              <meshBasicMaterial
                ref={(el) => {
                  runeMatRefs.current[team][0] = el;
                }}
                color="#ffd54a"
                transparent
                depthWrite={false}
              />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[GODS_HAND_RADIUS * 0.5, GODS_HAND_RADIUS * 0.57, 6]} />
              <meshBasicMaterial
                ref={(el) => {
                  runeMatRefs.current[team][1] = el;
                }}
                color="#fff3b0"
                transparent
                depthWrite={false}
              />
            </mesh>
            {[0, 1].map((k) => (
              <mesh key={k} rotation={[-Math.PI / 2, 0, (k * Math.PI) / 2]}>
                <planeGeometry args={[0.16, GODS_HAND_RADIUS * 1.5]} />
                <meshBasicMaterial
                  ref={(el) => {
                    runeMatRefs.current[team][2 + k] = el;
                  }}
                  color="#ffe066"
                  transparent
                  depthWrite={false}
                />
              </mesh>
            ))}
          </group>

          {/* Edge punch rune: the 2-unit strike zone + chevrons showing the throw direction */}
          <group
            ref={(el) => {
              edgeRuneRefs.current[team] = el;
            }}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[GODS_HAND_PUNCH_HALF_WIDTH * 2, 1.1]} />
              <meshBasicMaterial
                ref={(el) => {
                  runeMatRefs.current[team][4] = el;
                }}
                color="#ffd54a"
                transparent
                depthWrite={false}
              />
            </mesh>
            {[-0.45, 0.35].map((x, k) => (
              <group key={k} position={[x, 0.004, 0]}>
                {[1, -1].map((s) => (
                  <mesh key={s} position={[0.12, 0, s * 0.15]} rotation={[-Math.PI / 2, 0, s * 0.75]}>
                    <planeGeometry args={[0.46, 0.1]} />
                    <meshBasicMaterial
                      ref={(el) => {
                        runeMatRefs.current[team][5 + k * 2 + (s === 1 ? 0 : 1)] = el;
                      }}
                      color="#fff7d6"
                      transparent
                      depthWrite={false}
                    />
                  </mesh>
                ))}
              </group>
            ))}
          </group>

          <mesh
            ref={(el) => {
              beamRefs.current[team] = el;
            }}
          >
            <cylinderGeometry args={[GODS_HAND_RADIUS * 0.85, GODS_HAND_RADIUS, 8, 24, 1, true]} />
            <meshBasicMaterial
              ref={(el) => {
                beamMatRefs.current[team] = el;
              }}
              color="#ffe9a0"
              transparent
              opacity={0.2}
              depthWrite={false}
              side={DoubleSide}
            />
          </mesh>

          <group
            ref={(el) => {
              fistRefs.current[team] = el;
            }}
          >
            <GauntletFist />
          </group>
        </group>
      ))}
    </group>
  );
}
