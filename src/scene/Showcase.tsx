import { useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { GameSimulation } from '../engine/simulation';
import type { Team } from '../engine/types';
import { WARRIOR_ROSTER } from '../engine/warriors/registry';
import { STANDARD_LEAP_DURATION_SEC, STANDARD_TAUNT_DURATION_SEC } from '../engine/warriors/standardKit';
import { THROW_ANIM_DURATION_SEC } from '../engine/constants';
import { BOAR_RAGE_SHIELD } from '../engine/warriors/constants/boar_skills';
import { TENTACLE_WHIP_SEC } from '../engine/warriors/constants/hentopius_skills';
import { SOS_CHANNEL_MAX_SEC } from '../engine/warriors/constants/fastboy_skills';
import { GODS_HAND_CAST_SEC } from '../engine/warriors/constants/gods_knight_skills';
import { WINION_FORWARD_OFFSET, WINION_MAX_PER_TEAM, WITCH_RITUAL_DRAIN_SEC } from '../engine/warriors/constants/witch_skills';
import { WarriorRig } from './warriors/WarriorRig';
import { WinionLayer } from './WinionLayer';

const POSES = ['idle', 'run', 'throw', 'leap', 'taunt', 'hit', 'ko', 'hide', 'skill'] as const;
/** 'skill' pose: first half of each cycle shows the W effect, second half the E effect */
const SKILL_CYCLE_SEC = 2.4;
/** 'hide' pose: Iron Hide cycle (Boar) - up, shatter, reform, toggle off */
const HIDE_CYCLE = ['up', 'broken', 'up', 'off'] as const;
const HIDE_STEP_SEC = 1.2;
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
      f.sunWindArmed = false;
      f.sunWindTimer = 0;
      f.sunrayTimer = 0;
      f.sunrayEndTimer = 0;
      f.sunrayEndCaptionTimer = 0;
      f.speedOfSoundTimer = 0;
      f.sosChanneling = false;
      f.sosCharge = 0;
      f.wCooldown = 0;
      f.ultCooldown = 0;
      f.demzoDigestTimer = 0;
      f.demzoGrabTimer = 0;
      f.demzoGulpingSunray = false;
      f.demzoGulpTime = 0;
      f.gkShieldUp = false;
      f.gkCastTimer = 0;
      f.gkHandActive = false;
      f.demzoHellfireCastTimer = 0;
      f.tentacleWhipTimer = 0;
      f.tentacleWhipBlockedAt = -1;
      f.tentacleFlickArmed = false;
      f.gkParryTimer = 0;
      f.tentacleFlickTimer = 0;
      f.sosCrampTimer = 0;
      f.hideBreakSlowTimer = 0;
      f.statuses.slowed = 0;
      f.witchChanneling = false;
      f.witchBrewActive = false;
      f.witchLowBlood = false;
      f.boarRageTimer = 0;
      f.boarDashingMid = false;
      f.boarDashingHome = false;
      f.boarRageShield = 0;
      f.boarSwellTimer = 0;
      const winion = e.sim.getState().winions[team * WINION_MAX_PER_TEAM];
      winion.active = false;
      if (e.id === 'boar') {
        f.hideState = pose === 'hide' ? HIDE_CYCLE[Math.floor(t / HIDE_STEP_SEC) % HIDE_CYCLE.length] : 'off';
      }
      if (e.id === 'demzo') {
        // Soul count cycles 0..5 so the growth reads on the turntable
        f.siphonStacks = pose === 'skill' ? Math.floor(t / SKILL_CYCLE_SEC) % 6 : 0;
      }
      if (pose === 'throw') {
        f.throwAnimTimer = Math.max(0, THROW_ANIM_DURATION_SEC - (t % 0.8));
        if (e.id === 'hentopius') {
          f.tentacleWhipDuration = TENTACLE_WHIP_SEC;
          f.tentacleWhipTimer = Math.max(0, TENTACLE_WHIP_SEC - (t % (TENTACLE_WHIP_SEC + 0.7)));
        }
      } else if (pose === 'leap') {
        const phase = t % 1.4;
        if (phase < STANDARD_LEAP_DURATION_SEC) {
          f.jumpDuration = STANDARD_LEAP_DURATION_SEC;
          f.jumpTimer = STANDARD_LEAP_DURATION_SEC - phase;
          f.y = Math.sin((phase / STANDARD_LEAP_DURATION_SEC) * Math.PI) * 1.1;
        }
      } else if (pose === 'taunt') {
        f.tauntTimer = Math.max(0, STANDARD_TAUNT_DURATION_SEC - (t % 1.8));
      } else if (pose === 'skill') {
        const c = t % SKILL_CYCLE_SEC;
        const half = SKILL_CYCLE_SEC / 2;
        const wPhase = c < half;
        const since = wPhase ? c : c - half;
        if (wPhase) {
          // Solar Wind: armed a beat, then blowing
          f.sunWindArmed = true;
          f.sunWindTimer = since > 0.6 ? Math.max(0.05, 2 - (since - 0.6)) : 0;
          f.wCooldown = 5 - since;
          f.gkShieldUp = true;
          // Aegis: waits a beat, then shows the active parry window
          f.gkParryTimer = since > 0.6 ? Math.max(0.05, 2 - (since - 0.6)) : 0;
          // Witch: Winion pops up in front of her and spits on a loop (dies into smoke at the switch)
          winion.active = true;
          winion.x = e.x;
          winion.z = f.facingZ * WINION_FORWARD_OFFSET;
          winion.age = since;
          winion.spitTimer = since % 0.8 < 0.35 ? 0.35 - (since % 0.8) : 0;
          // Demzo: grab (0.25s) toward a ball out front, then digest
          if (since < 0.25) {
            f.demzoGrabTimer = 0.25 - since;
            f.demzoGrabX = e.x + 0.8;
            f.demzoGrabZ = team === 0 ? -2.2 : 2.2;
          } else {
            f.demzoDigestTimer = Math.max(0, 1.25 - since);
          }
        } else {
          // God's Hand: raise the arms, then launch (stretched to span the whole cast)
          const castAge = since * 1.4;
          f.gkHandActive = true;
          f.gkHandAge = castAge;
          f.gkCastTimer = Math.max(0, GODS_HAND_CAST_SEC - castAge);
          // Demzo spews fire for the 1s cast; Hentopius holds his parry wheel
          f.demzoHellfireCastTimer = Math.max(0, 1 - since);
          // Flick armed: the parry wheel whirls the whole time, snapping a flick every 0.7s
          const flickCycle = since % 0.7;
          f.tentacleFlickArmed = true;
          f.tentacleFlickDir = Math.floor(since / 0.7) % 2 ? 1 : -1;
          f.tentacleFlickTimer = flickCycle < 0.34 ? 0.34 - flickCycle : 0;
          f.sunrayTimer = half - since;
          f.sunrayX = e.x + Math.sin(t * 2.2) * 3;
          f.ultCooldown = f.ultMaxCooldown - since;
          // Witch Ritual: runes, float, hand-seal, pulsing on each drain tick
          f.witchChanneling = true;
          f.witchTickTimer = since % WITCH_RITUAL_DRAIN_SEC;
          f.witchBrewActive = true;
          // Boar Rage: the shield drains 20 -> 0 across the pose (no dash on the turntable)
          f.boarRageTimer = Math.max(0.01, half - since);
          f.boarRageShield = BOAR_RAGE_SHIELD * Math.max(0, 1 - since / half);
          // Fastboy: hold to charge for the first half of the pose, then supersonic
          const charging = since < half * 0.55;
          f.sosChanneling = charging;
          f.sosCharge = charging ? (since / (half * 0.55)) * SOS_CHANNEL_MAX_SEC : 0;
          f.speedOfSoundTimer = charging ? 0 : half - since;
          if (since > half * 0.5) f.vx = f.moveSpeed * (team === 0 ? -1 : 1);
        }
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
        {entries
          .filter((e) => e.id === 'witch')
          .map((e) => (
            <WinionLayer key={`winion-${team}`} simulation={e.sim} teams={[team]} />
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
