import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, type Group, type Mesh, type MeshBasicMaterial } from 'three';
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
import { teamOfSlot } from '../engine/teams';
import type { FighterState } from '../engine/types';

const GOLD = '#f2c14e';
const GOLD_EMISSIVE = '#c98a00';
const SLOTS = [0, 1, 2, 3] as const;
/** Height the slam fist drops from */
const SLAM_START_Y = 7.5;
/** Where the edge punch winds up, just outside the court wall */
/** The edge punch winds up this far outside the fighters' lane (past the side wall) */
const PUNCH_START_PAST_LANE = 1.7;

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
 * Renders `gods_hand` SkillEntity instances directly from `state.skillEntities`
 * (`position`, `hitbox`, `state`, `elapsed`, `data.edge`, `data.hit`) with zero
 * warrior-specific boolean polling.
 */
/**
 * The enemy a God's Hand works on: the only one in a 1v1; in a 2v2 the enemy of its caster nearest
 * the hand (the one it is punching or throwing)
 */
function handTarget(fighters: readonly FighterState[], ownerId: number, x: number, z: number): FighterState {
  const ownerTeam = teamOfSlot(ownerId);
  if (fighters.length <= 2) return fighters[ownerTeam === 0 ? 1 : 0];
  let best = fighters[ownerTeam === 0 ? 1 : 0];
  let bestD2 = Infinity;
  for (const f of fighters) {
    if (f.team === ownerTeam) continue;
    const d2 = (f.x - x) * (f.x - x) + (f.z - z) * (f.z - z);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = f;
    }
  }
  return best;
}

export function GodsHandLayer({ simulation }: { simulation: GameSimulation }) {
  const rootRefs = useRef<(Group | null)[]>([]);
  const slamRuneRefs = useRef<(Group | null)[]>([]);
  const edgeRuneRefs = useRef<(Group | null)[]>([]);
  const runeMatRefs = useRef<(MeshBasicMaterial | null)[][]>(SLOTS.map(() => []));
  const fistRefs = useRef<(Group | null)[]>([]);
  const beamRefs = useRef<(Mesh | null)[]>([]);
  const beamMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);

  useFrame(() => {
    const state = simulation.getState();
    const punchStartX = simulation.getCourt().playerMaxX + PUNCH_START_PAST_LANE;
    let slotIdx = 0;
    for (const entity of state.skillEntities) {
      if (entity.skillId !== 'gods_hand' || entity.state === 'expired') continue;
      if (slotIdx >= SLOTS.length) break;
      const slot = slotIdx++;
      const root = rootRefs.current[slot];
      if (!root) continue;
      root.visible = true;

      const target = handTarget(state.fighters, entity.ownerId, entity.position.x, entity.position.z);
      const age = entity.elapsed;
      const handX = entity.position.x;
      const handZ = entity.position.z;
      const rawEdge = Number(entity.data.edge ?? 0);
      const edge: -1 | 0 | 1 =
        rawEdge < 0
          ? -1
          : rawEdge > 0
            ? 1
            : entity.hitbox.kind === 'rect'
              ? handX < 0
                ? -1
                : 1
              : 0;
      const hit = Boolean(entity.data.hit);
      const slamRadiusScale =
        entity.hitbox.kind === 'circle' ? entity.hitbox.radius / GODS_HAND_RADIUS : 1;
      const edgeWidthScale =
        entity.hitbox.kind === 'rect' ? entity.hitbox.halfWidth / GODS_HAND_PUNCH_HALF_WIDTH : 1;

      const raise = Math.min(1, age / GODS_HAND_RAISE_SEC);
      const launch = Math.max(0, Math.min(1, (age - GODS_HAND_RAISE_SEC) / GODS_HAND_LAUNCH_SEC));
      const tele = Math.min(1, age / GODS_HAND_TELEGRAPH_SEC);
      const after = Math.max(0, age - GODS_HAND_TELEGRAPH_SEC);
      const fade = 1 - Math.min(1, after / GODS_HAND_LINGER_SEC);

      // ---- Warning rune ----
      const slamRune = slamRuneRefs.current[slot];
      const edgeRune = edgeRuneRefs.current[slot];
      if (slamRune) {
        slamRune.visible = edge === 0;
        slamRune.position.set(handX, 0.035, handZ);
        slamRune.rotation.y = age * 2.4;
        slamRune.scale.setScalar((0.35 + 0.65 * easeOutCubic(raise)) * slamRadiusScale);
      }
      if (edgeRune) {
        edgeRune.visible = edge !== 0;
        edgeRune.position.set(handX, 0.035, handZ);
        edgeRune.scale.set((edge < 0 ? 1 : -1) * edgeWidthScale, 1, 1);
      }
      const pulse = 0.55 + Math.sin(age * (14 + tele * 30)) * 0.25;
      for (const mat of runeMatRefs.current[slot]) {
        if (mat) mat.opacity = (after > 0 ? fade * 0.6 : pulse) * 0.9;
      }

      // ---- Light beam for the vertical slam ----
      const beam = beamRefs.current[slot];
      const beamMat = beamMatRefs.current[slot];
      if (beam && beamMat) {
        beam.visible = edge === 0;
        beam.position.set(handX, 4, handZ);
        beam.scale.set(slamRadiusScale, 1, slamRadiusScale);
        beamMat.opacity = after > 0 ? 0.3 * fade : 0.08 + raise * 0.12 + launch * 0.2;
      }

      // ---- The fist ----
      const fist = fistRefs.current[slot];
      if (!fist) continue;
      if (edge === 0) {
        const hover = SLAM_START_Y + Math.sin(age * 9) * 0.12 * (1 - launch);
        const y =
          after > 0
            ? 0.62 + after * after * 6
            : launch > 0
              ? SLAM_START_Y - (SLAM_START_Y - 0.62) * easeInCubic(launch)
              : hover;
        fist.position.set(handX, y, handZ);
        fist.rotation.set(Math.PI / 2, launch > 0 ? 0 : age * 3.2, 0);
        const squash = after > 0 && after < 0.12 ? 1 - Math.sin((after / 0.12) * Math.PI) * 0.18 : 1;
        const grow = (0.3 + 0.7 * easeOutCubic(raise)) * slamRadiusScale;
        fist.scale.set(1.75 * grow, 1.75 * grow, 1.75 * grow * squash);
      } else {
        const windX = edge * punchStartX;
        const jabX = handX;
        let x: number;
        if (after <= 0) {
          const cocked = windX + edge * 0.5 * easeOutCubic(raise);
          x = cocked + (jabX - cocked) * easeInCubic(launch);
        } else if (hit) {
          const pull = Math.max(0, after - GODS_HAND_THROW_SEC);
          x = target.x + edge * (0.9 + pull * 6);
        } else {
          x = jabX + edge * after * 4.5;
        }
        fist.position.set(x, 0.95 + (after <= 0 ? Math.sin(age * 9) * 0.06 * (1 - launch) : 0), handZ);
        fist.rotation.set(0, (-edge * Math.PI) / 2, 0);
        fist.scale.setScalar((after <= 0 ? 1.6 * (0.3 + 0.7 * easeOutCubic(raise)) : 1.6) * edgeWidthScale);
      }
      fist.visible = fade > 0.02;
    }

    for (let s = slotIdx; s < SLOTS.length; s++) {
      const root = rootRefs.current[s];
      if (root) root.visible = false;
    }
  });

  return (
    <group name="gods-hand">
      {SLOTS.map((slot) => (
        <group
          key={slot}
          ref={(el) => {
            rootRefs.current[slot] = el;
          }}
          visible={false}
        >
          {/* Circular slam rune */}
          <group
            ref={(el) => {
              slamRuneRefs.current[slot] = el;
            }}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[GODS_HAND_RADIUS * 0.86, GODS_HAND_RADIUS, 48]} />
              <meshBasicMaterial
                ref={(el) => {
                  runeMatRefs.current[slot][0] = el;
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
                  runeMatRefs.current[slot][1] = el;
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
                    runeMatRefs.current[slot][2 + k] = el;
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
              edgeRuneRefs.current[slot] = el;
            }}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[GODS_HAND_PUNCH_HALF_WIDTH * 2, 1.1]} />
              <meshBasicMaterial
                ref={(el) => {
                  runeMatRefs.current[slot][4] = el;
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
                        runeMatRefs.current[slot][5 + k * 2 + (s === 1 ? 0 : 1)] = el;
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
              beamRefs.current[slot] = el;
            }}
          >
            <cylinderGeometry args={[GODS_HAND_RADIUS * 0.85, GODS_HAND_RADIUS, 8, 24, 1, true]} />
            <meshBasicMaterial
              ref={(el) => {
                beamMatRefs.current[slot] = el;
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
              fistRefs.current[slot] = el;
            }}
          >
            <GauntletFist />
          </group>
        </group>
      ))}
    </group>
  );
}
