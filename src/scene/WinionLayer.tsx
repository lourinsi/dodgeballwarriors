import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import { getTeamPalette } from '../engine/constants';
import { matchRestarted } from './matchRestart';
import { WINION_MAX_PER_TEAM } from '../engine/warriors/constants/witch_skills';
import type { GameSimulation } from '../engine/simulation';
import { teamOfSlot } from '../engine/teams';
import type { FighterId } from '../engine/types';
import { gameSettings } from '../game/settings';

/** Fighter slots that can own Winions (a 1v1 has 0 and 1; a 2v2 adds 2 and 3) */
const OWNERS: readonly FighterId[] = [0, 1, 2, 3];
const DUEL_OWNERS: readonly FighterId[] = [0, 1];
/** One pre-allocated figurine per sim pool slot (fighter slot f owns a contiguous block) */
const SLOT_COUNT = WINION_MAX_PER_TEAM * OWNERS.length;
const SLOTS = OWNERS.flatMap((owner) =>
  Array.from({ length: WINION_MAX_PER_TEAM }, (_, k) => ({
    owner,
    team: teamOfSlot(owner),
    slot: owner * WINION_MAX_PER_TEAM + k,
  })),
);
const SMOKE_COUNT = 9;
const DEATH_SEC = 0.7;
const POP_IN_SEC = 0.32;
const SPRING_COILS = 5;
/** Figurine scale so the little turret reads from the match camera */
const WINION_SCALE = 1.3;

const SKIN = '#8b5cf6';
const SKIN_DARK = '#5b21b6';
const SPRING_A = '#f97316';
const SPRING_B = '#1c1917';

/** Elastic overshoot 0 -> 1 for the summon pop */
function popScale(p: number): number {
  if (p >= 1) return 1;
  return 1 - Math.cos(p * Math.PI * 2.2) * Math.exp(-p * 5.5) * (1 - p);
}

interface WinionVisualRefs {
  root: Group | null;
  body: Group | null;
  spring: Group | null;
  head: Group | null;
  jaw: Group | null;
  eye: Group | null;
  stalks: (Group | null)[];
  ring: MeshBasicMaterial | null;
  smoke: Group | null;
  puffs: (Mesh | null)[];
  puffMats: (MeshBasicMaterial | null)[];
}

function emptyRefs(): WinionVisualRefs {
  return {
    root: null,
    body: null,
    spring: null,
    head: null,
    jaw: null,
    eye: null,
    stalks: [],
    ring: null,
    smoke: null,
    puffs: [],
    puffMats: [],
  };
}

/**
 * Witch's Winions (a whole army of them): a purple cyclops imp on a striped jack-in-the-box spring that
 * pops out of a potion bottle. Rooted to its summon spot on a tiny team ring; bobs
 * on its spring, recoils when it spits an eyeball, and bursts into purple smoke when
 * it dies. Driven entirely from sim state in useFrame (no React re-renders).
 */
export function WinionLayer({
  simulation,
  owners = DUEL_OWNERS,
}: {
  simulation: GameSimulation;
  /** Only the Witches' fighter slots need figurines (each one's pool block is a fair few meshes) */
  owners?: readonly FighterId[];
}) {
  // Mutable per-slot handles, filled by ref callbacks and driven in useFrame
  const slotsRef = useRef<WinionVisualRefs[]>(Array.from({ length: SLOT_COUNT }, emptyRefs));
  // Death puff bookkeeping per slot
  const wasActive = useRef<boolean[]>(new Array<boolean>(SLOT_COUNT).fill(false));
  const deathAge = useRef<number[]>(new Array<number>(SLOT_COUNT).fill(-1));
  const lastPos = useRef<[number, number][]>(Array.from({ length: SLOT_COUNT }, (): [number, number] => [0, 0]));
  const clock = useRef(0);
  const lastTick = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    clock.current += dt;
    const t = clock.current;
    const state = simulation.getState();
    const lessAnim = gameSettings.getSnapshot().lessAnimation;
    // A rematch clears the court: last match's Winions did not just die
    if (matchRestarted(lastTick.current, state.tick)) {
      wasActive.current.fill(false);
      deathAge.current.fill(-1);
    }
    lastTick.current = state.tick;

    for (let slot = 0; slot < SLOT_COUNT; slot++) {
      const r = slotsRef.current[slot];
      const w = state.winions[slot];
      if (!r.root || !w) continue;

      // Death: the Winion vanished this frame -> start the smoke puff where it stood
      if (wasActive.current[slot] && !w.active) deathAge.current[slot] = 0;
      wasActive.current[slot] = w.active;
      if (w.active) {
        lastPos.current[slot][0] = w.x;
        lastPos.current[slot][1] = w.z;
        deathAge.current[slot] = -1;
      }

      const dying = deathAge.current[slot] >= 0 && deathAge.current[slot] < DEATH_SEC;
      r.root.visible = w.active || dying;
      if (!r.root.visible) continue;
      r.root.position.set(lastPos.current[slot][0], 0, lastPos.current[slot][1]);

      if (r.body) r.body.visible = w.active;
      if (r.smoke) r.smoke.visible = dying;

      if (dying) {
        deathAge.current[slot] += dt;
        const p = Math.min(1, deathAge.current[slot] / DEATH_SEC);
        for (let i = 0; i < SMOKE_COUNT; i++) {
          const puff = r.puffs[i];
          const mat = r.puffMats[i];
          if (!puff || !mat) continue;
          const a = (i / SMOKE_COUNT) * Math.PI * 2 + i * 0.4;
          const spread = (0.1 + p * 0.5) * (0.75 + (i % 3) * 0.15);
          puff.position.set(Math.cos(a) * spread, 0.3 + p * (0.5 + (i % 4) * 0.1), Math.sin(a) * spread);
          puff.scale.setScalar((0.1 + (i % 3) * 0.03) * (0.8 + p * 1.2));
          mat.opacity = 0.7 * (1 - p) * (1 - p * 0.3);
        }
        if (r.ring) r.ring.opacity = 0.8 * (1 - p);
        continue;
      }

      // ---- Alive: pop in, bob on the spring, recoil on spit ----
      const pop = popScale(Math.min(1, w.age / POP_IN_SEC));
      const spit = w.spitTimer > 0 ? Math.sin((w.spitTimer / 0.35) * Math.PI) : 0;
      const bob = lessAnim ? 0 : Math.sin(t * 5.2 + slot * 1.3);
      if (r.body) r.body.scale.setScalar(Math.max(0.01, pop) * WINION_SCALE);
      if (r.spring) {
        // The spring compresses as the head recoils, then springs back
        r.spring.scale.set(1, 1 + bob * 0.08 - spit * 0.28, 1);
      }
      if (r.head) {
        r.head.position.y = 0.72 + bob * 0.04 - spit * 0.12;
        r.head.rotation.x = -spit * 0.55 + Math.sin(t * 2.3 + slot) * 0.06;
        r.head.rotation.z = lessAnim ? 0 : Math.sin(t * 3.1 + slot) * 0.08;
      }
      if (r.jaw) r.jaw.rotation.x = 0.15 + spit * 0.75;
      if (r.eye) {
        // The big eye bulges as it spits one of its own
        const s = 1 + spit * 0.25;
        r.eye.scale.set(s, s, s);
      }
      r.stalks.forEach((stalk, i) => {
        if (stalk) stalk.rotation.z = (i === 0 ? 0.35 : -0.35) + Math.sin(t * 6 + i * 1.7) * 0.15 + spit * (i === 0 ? 0.3 : -0.3);
      });
      if (r.ring) r.ring.opacity = 0.75 + Math.sin(t * 6) * 0.15;
    }
  });

  return (
    <group name="winions">
      {SLOTS.filter((s) => owners.includes(s.owner)).map(({ team, slot }) => {
        const palette = getTeamPalette(team);
        // Faces the opponent: team 0 looks toward -Z
        const yaw = team === 0 ? Math.PI : 0;
        return (
          <group
            key={slot}
            ref={(el) => {
              slotsRef.current[slot].root = el;
            }}
            visible={false}
          >
            {/* Tiny team ring under the Winion */}
            <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.36, 0.48, 32]} />
              <meshBasicMaterial
                ref={(el) => {
                  slotsRef.current[slot].ring = el;
                }}
                color={palette.light}
                transparent
                opacity={0.8}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.36, 24]} />
              <meshBasicMaterial color="#0a121c" transparent opacity={0.35} depthWrite={false} />
            </mesh>

            <group
              ref={(el) => {
                slotsRef.current[slot].body = el;
              }}
              rotation={[0, yaw, 0]}
              scale={WINION_SCALE}
            >
              {/* Potion bottle base with a team-colored label (no transmission: avoids full-scene transmission pass) */}
              <mesh position={[0, 0.16, 0]}>
                <sphereGeometry args={[0.2, 20, 16]} />
                <meshPhysicalMaterial color="#a5f3fc" roughness={0.05} transparent opacity={0.55} clearcoat={1} />
              </mesh>
              <mesh position={[0, 0.12, 0]}>
                <sphereGeometry args={[0.17, 16, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
                <meshStandardMaterial color="#4ade80" emissive="#16a34a" emissiveIntensity={0.7} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.17, 0]} rotation={[0, 0, 0]}>
                <cylinderGeometry args={[0.205, 0.205, 0.08, 24, 1, true]} />
                <meshStandardMaterial color={palette.primary} emissive={palette.glow} emissiveIntensity={0.35} roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.37, 0]}>
                <cylinderGeometry args={[0.075, 0.1, 0.1, 16]} />
                <meshPhysicalMaterial color="#a5f3fc" roughness={0.05} transparent opacity={0.6} clearcoat={1} />
              </mesh>

              {/* Orange / black striped jack-in-the-box spring */}
              <group
                ref={(el) => {
                  slotsRef.current[slot].spring = el;
                }}
                position={[0, 0.4, 0]}
              >
                {Array.from({ length: SPRING_COILS }).map((_, i) => (
                  <mesh key={i} position={[0, 0.035 + i * 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.07, 0.026, 8, 18]} />
                    <meshStandardMaterial color={i % 2 === 0 ? SPRING_A : SPRING_B} roughness={0.45} />
                  </mesh>
                ))}
              </group>

              {/* Purple imp head: one big eye, toothy grin, green tongue, two little stalk-eyes */}
              <group
                ref={(el) => {
                  slotsRef.current[slot].head = el;
                }}
                position={[0, 0.72, 0]}
              >
                <mesh scale={[1, 0.95, 0.92]}>
                  <sphereGeometry args={[0.22, 26, 20]} />
                  <meshStandardMaterial color={SKIN} roughness={0.55} />
                </mesh>
                {/* Big cyclops eye */}
                <group
                  ref={(el) => {
                    slotsRef.current[slot].eye = el;
                  }}
                  position={[0, 0.05, 0.15]}
                >
                  <mesh>
                    <sphereGeometry args={[0.105, 20, 16]} />
                    <meshPhysicalMaterial color="#fffdf7" roughness={0.15} clearcoat={1} />
                  </mesh>
                  <mesh position={[0, 0, 0.075]} scale={[1, 1, 0.45]}>
                    <sphereGeometry args={[0.06, 16, 12]} />
                    <meshStandardMaterial color="#5eead4" emissive="#22d3ee" emissiveIntensity={1.1} />
                  </mesh>
                  <mesh position={[0, 0, 0.1]} scale={[1, 1, 0.4]}>
                    <sphereGeometry args={[0.028, 12, 8]} />
                    <meshStandardMaterial color="#111827" roughness={0.1} />
                  </mesh>
                  <mesh position={[0.018, 0.02, 0.112]}>
                    <sphereGeometry args={[0.01, 6, 5]} />
                    <meshBasicMaterial color="#ffffff" />
                  </mesh>
                </group>
                {/* Grumpy brow */}
                <mesh position={[0, 0.16, 0.14]} rotation={[0.5, 0, 0]}>
                  <boxGeometry args={[0.17, 0.035, 0.05]} />
                  <meshStandardMaterial color={SKIN_DARK} roughness={0.6} />
                </mesh>
                {/* Jaw: drops open when it spits */}
                <group
                  ref={(el) => {
                    slotsRef.current[slot].jaw = el;
                  }}
                  position={[0, -0.08, 0.06]}
                >
                  <mesh position={[0, -0.03, 0.08]} scale={[1, 0.5, 0.8]}>
                    <sphereGeometry args={[0.13, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
                    <meshStandardMaterial color="#3b0764" roughness={0.6} />
                  </mesh>
                  <mesh position={[0, -0.05, 0.12]} rotation={[0.3, 0, 0]} scale={[1, 0.35, 1]}>
                    <sphereGeometry args={[0.06, 12, 8]} />
                    <meshStandardMaterial color="#4ade80" emissive="#16a34a" emissiveIntensity={0.3} roughness={0.4} />
                  </mesh>
                  {[-0.07, -0.025, 0.025, 0.07].map((x, i) => (
                    <mesh key={i} position={[x, -0.005, 0.165 - Math.abs(x) * 0.5]} rotation={[0, 0, Math.PI]}>
                      <coneGeometry args={[0.018, 0.045, 4]} />
                      <meshStandardMaterial color="#fffbeb" roughness={0.3} />
                    </mesh>
                  ))}
                </group>
                {/* Upper teeth */}
                {[-0.05, 0, 0.05].map((x, i) => (
                  <mesh key={i} position={[x, -0.075, 0.19 - Math.abs(x) * 0.4]}>
                    <coneGeometry args={[0.018, 0.045, 4]} />
                    <meshStandardMaterial color="#fffbeb" roughness={0.3} />
                  </mesh>
                ))}
                {/* Little stalk eyes / imp horns */}
                {([-1, 1] as const).map((side, i) => (
                  <group
                    key={side}
                    ref={(el) => {
                      slotsRef.current[slot].stalks[i] = el;
                    }}
                    position={[side * 0.11, 0.17, 0]}
                  >
                    <mesh position={[0, 0.09, 0]}>
                      <cylinderGeometry args={[0.014, 0.022, 0.18, 8]} />
                      <meshStandardMaterial color={SKIN_DARK} roughness={0.6} />
                    </mesh>
                    <mesh position={[0, 0.2, 0.01]}>
                      <sphereGeometry args={[0.04, 12, 10]} />
                      <meshPhysicalMaterial color="#fffdf7" roughness={0.2} clearcoat={1} />
                    </mesh>
                    <mesh position={[0, 0.2, 0.045]} scale={[1, 1, 0.5]}>
                      <sphereGeometry args={[0.017, 8, 6]} />
                      <meshStandardMaterial color="#111827" />
                    </mesh>
                  </group>
                ))}
                {/* Pointy imp ears */}
                {([-1, 1] as const).map((side) => (
                  <mesh key={side} position={[side * 0.21, 0.02, -0.02]} rotation={[0, 0, side * -1.2]}>
                    <coneGeometry args={[0.05, 0.14, 6]} />
                    <meshStandardMaterial color={SKIN} roughness={0.55} />
                  </mesh>
                ))}
              </group>
            </group>

            {/* Purple smoke puff on death */}
            <group
              ref={(el) => {
                slotsRef.current[slot].smoke = el;
              }}
              visible={false}
            >
              {Array.from({ length: SMOKE_COUNT }).map((_, i) => (
                <mesh
                  key={i}
                  ref={(el) => {
                    slotsRef.current[slot].puffs[i] = el;
                  }}
                >
                  <sphereGeometry args={[1, 12, 10]} />
                  <meshBasicMaterial
                    ref={(el) => {
                      slotsRef.current[slot].puffMats[i] = el;
                    }}
                    color={i % 3 === 0 ? '#4c1d95' : i % 3 === 1 ? '#7c3aed' : '#c4b5fd'}
                    transparent
                    opacity={0.7}
                    depthWrite={false}
                  />
                </mesh>
              ))}
            </group>
          </group>
        );
      })}
    </group>
  );
}
