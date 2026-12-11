import { useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { GameSimulation } from '../engine/simulation';
import type { Team } from '../engine/types';
import { WARRIOR_ROSTER } from '../engine/warriors/registry';
import { STANDARD_LEAP_DURATION_SEC, STANDARD_TAUNT_DURATION_SEC } from '../engine/warriors/standardKit';
import { THROW_ANIM_DURATION_SEC } from '../engine/constants';
import { WarriorRig } from './warriors/WarriorRig';

const POSES = ['idle', 'run', 'throw', 'leap', 'taunt', 'hit', 'ko'] as const;
type Pose = (typeof POSES)[number];
const SPACING = 1.7;

interface ShowcaseEntry {
  id: string;
  name: string;
  sim: GameSimulation;
  x: number;
}

/** Drives static showcase fighters through a looping pose (no gameplay stepping) */
function PoseDriver({ entries, team, pose }: { entries: ShowcaseEntry[]; team: Team; pose: Pose }) {
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (const e of entries) {
      const f = e.sim.getState().fighters[team];
      f.x = e.x;
      f.z = 0;
      f.hp = pose === 'ko' ? 0 : f.maxHp;
      f.vx = pose === 'run' ? f.moveSpeed * (team === 0 ? -1 : 1) : 0;
      f.throwHand = 1;
      f.throwAnimTimer = 0;
      f.jumpTimer = 0;
      f.jumpDuration = 0;
      f.y = 0;
      f.tauntTimer = 0;
      f.hitFlashTimer = 0;
      if (pose === 'throw') {
        f.throwAnimTimer = Math.max(0, THROW_ANIM_DURATION_SEC - (t % 0.8));
      } else if (pose === 'leap') {
        const phase = t % 1.4;
        if (phase < STANDARD_LEAP_DURATION_SEC) {
          f.jumpDuration = STANDARD_LEAP_DURATION_SEC;
          f.jumpTimer = STANDARD_LEAP_DURATION_SEC - phase;
          f.y = Math.sin((phase / STANDARD_LEAP_DURATION_SEC) * Math.PI) * 1.1;
        }
      } else if (pose === 'taunt') {
        f.tauntTimer = Math.max(0, STANDARD_TAUNT_DURATION_SEC - (t % 1.8));
      } else if (pose === 'hit') {
        f.hitFlashTimer = Math.max(0, 0.22 - (t % 1.1));
      }
    }
  });
  return null;
}

/**
 * Dev / art-review turntable: every roster warrior lined up on a wooden
 * stage with looping poses. Open with `?showcase` (optional `&w=cat`,
 * `&team=0|1`, `&pose=throw`).
 */
export function Showcase() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const [team, setTeam] = useState<Team>(params.get('team') === '0' ? 0 : 1);
  const [pose, setPose] = useState<Pose>(
    (POSES as readonly string[]).includes(params.get('pose') ?? '') ? (params.get('pose') as Pose) : 'idle',
  );
  const [only, setOnly] = useState<string | null>(params.get('w'));

  const entries = useMemo<ShowcaseEntry[]>(() => {
    const list = WARRIOR_ROSTER.filter((w) => !only || w.id === only);
    return list.map((w, i) => ({
      id: w.id,
      name: w.name,
      sim: new GameSimulation([w.id, w.id]),
      x: (i - (list.length - 1) / 2) * SPACING,
    }));
  }, [only]);

  const single = entries.length === 1;
  // Team 1 figurines face +Z, team 0 face -Z: put the camera in front of them
  const camZ = team === 1 ? 1 : -1;
  const camPos: [number, number, number] = single
    ? [0.9 * camZ, 1.35, 3.1 * camZ]
    : [0, 3.2, 11.5 * camZ];

  return (
    <div className="relative h-dvh w-screen bg-[#20313a]">
      <Canvas
        key={`${team}-${only ?? 'all'}`}
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: camPos, fov: 35 }}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
      >
        <color attach="background" args={['#2a3f4a']} />
        <hemisphereLight args={['#fff6e5', '#3b4d7a', 1.0]} />
        <directionalLight
          position={[4 * camZ, 9, 6 * camZ]}
          intensity={2.2}
          color="#fff2d6"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-6 * camZ, 4, -7 * camZ]} intensity={0.7} color="#8bb8ff" />

        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[single ? 2.6 : 9, 64]} />
          <meshStandardMaterial color="#c99a62" roughness={0.75} />
        </mesh>

        <PoseDriver entries={entries} team={team} pose={pose} />
        {entries.map((e) => (
          <WarriorRig key={`${e.id}-${team}`} warriorId={e.id} simulation={e.sim} team={team} />
        ))}
        <OrbitControls target={[0, single ? 0.8 : 0.9, 0]} enableDamping makeDefault />
      </Canvas>

      <div className="pointer-events-auto absolute left-2 top-2 flex max-w-[95vw] flex-wrap gap-1 text-xs font-bold">
        {POSES.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPose(p)}
            className={`rounded-full px-2.5 py-1 ${pose === p ? 'bg-amber-400 text-slate-900' : 'bg-slate-900/80 text-white'}`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setTeam(team === 0 ? 1 : 0)}
          className="rounded-full bg-slate-900/80 px-2.5 py-1 text-white"
        >
          team: {team === 0 ? 'blue' : 'red'}
        </button>
        <select
          value={only ?? ''}
          onChange={(e) => setOnly(e.target.value || null)}
          className="rounded-full bg-slate-900/80 px-2 py-1 text-white"
        >
          <option value="">all warriors</option>
          {WARRIOR_ROSTER.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
