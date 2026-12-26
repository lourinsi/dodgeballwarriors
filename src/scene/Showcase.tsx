import { useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { GameSimulation } from '../engine/simulation';
import { createEmptyFighterHookSummary } from '../engine/skillEntity';
import type { SkillEntitySnapshot, Team } from '../engine/types';
import { WARRIOR_ROSTER } from '../engine/warriors/registry';
import { STANDARD_LEAP_DURATION_SEC, STANDARD_TAUNT_DURATION_SEC } from '../engine/warriors/standardKit';
import { P1_BASELINE_Z, P2_BASELINE_Z, THROW_ANIM_DURATION_SEC } from '../engine/constants';
import { BOAR_RAGE_SHIELD } from '../engine/warriors/constants/boar_skills';
import { TENTACLE_SLAP_HALF_WIDTH, TENTACLE_WHIP_SEC } from '../engine/warriors/constants/hentopius_skills';
import { createFlickCrescentHitbox, FLICK_TUNING } from '../engine/skills/pass1Skills';
import { SOS_CHANNEL_MAX_SEC } from '../engine/warriors/constants/fastboy_skills';
import { GK_PARRY_SWING_SEC, GODS_HAND_CAST_SEC, GODS_HAND_RADIUS, GODS_HAND_TELEGRAPH_SEC } from '../engine/warriors/constants/gods_knight_skills';
import {
  WINION_FORWARD_OFFSET,
  WINION_MAX_PER_TEAM,
  WITCH_RITUAL_DRAIN_SEC,
  WITCH_RITUAL_DURATION_SEC,
} from '../engine/warriors/constants/witch_skills';
import {
  BONE_WALL_HALF_DEPTH,
  BONE_WALL_HALF_WIDTH,
  BONE_WALL_MAX_HP,
  BONE_WALL_MAX_PER_TEAM,
  SKELETON_MAX_PER_TEAM,
  SKULL_MAX_PER_TEAM,
} from '../engine/warriors/constants/skelly_belly_skills';
import { boneWallLineZ } from '../engine/warriors/skellyBelly';
import { WarriorRig } from './warriors/WarriorRig';
import { SkillEntityLayer } from './SkillEntityLayer';
import { WinionLayer } from './WinionLayer';
import { SkellyLayer } from './SkellyLayer';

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
      const state = e.sim.getState();
      const f = state.fighters[team];
      state.skillEntities.length = 0;
      state.fighterHooks[team] = createEmptyFighterHookSummary();
      const facingAngle = Math.atan2(0, f.facingZ);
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
      f.quickStepArmed = false;
      f.sunrayTimer = 0;
      f.sunrayWallId = 0;
      f.sunrayWallDistance = 0;
      f.sunrayWinionId = 0;
      f.sunrayWinionDistance = 0;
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
      f.demzoHellfireCastTimer = 0;
      f.sosCrampTimer = 0;
      f.hideBreakSlowTimer = 0;
      f.statuses.slowed = 0;
      f.statuses.stunned = 0;
      f.inHellfire = false;
      f.hellfireBurnTimer = 0;
      f.hellfireBurnTickTimer = 0;
      f.hellfireBurnOwnerTeam = team;
      f.witchRitualActive = false;
      f.witchRitualTime = 0;
      f.witchTickTimer = 0;
      f.boarRageTimer = 0;
      f.boarDashingMid = false;
      f.boarDashingHome = false;
      f.boarRageShield = 0;
      f.boarSwellTimer = 0;
      f.skellyRequiem = false;
      f.skellyRequiemTime = 0;
      f.skellyHandsLockTimer = 0;
      const winion = e.sim.getState().winions[team * WINION_MAX_PER_TEAM];
      winion.active = false;
      const boneWall = e.sim.getState().boneWalls[team * BONE_WALL_MAX_PER_TEAM];
      boneWall.active = false;
      const skeleton = e.sim.getState().skeletons[team * SKELETON_MAX_PER_TEAM];
      skeleton.active = false;
      const skull = e.sim.getState().skulls[team * SKULL_MAX_PER_TEAM];
      skull.active = false;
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
          const whipElapsed = t % (TENTACLE_WHIP_SEC + 0.7);
          if (whipElapsed < TENTACLE_WHIP_SEC) {
            const slapSnap: SkillEntitySnapshot = {
              id: 1,
              skillId: 'tentacle_slap',
              ownerId: team,
              slot: 'E',
              position: { x: f.x, y: f.y, z: f.z + f.facingZ * 0.38 },
              velocity: { x: 0, y: 0, z: 0 },
              facing: { x: 0, z: f.facingZ },
              angle: facingAngle,
              hitbox: {
                kind: 'ray',
                startX: f.x,
                startZ: f.z + f.facingZ * 0.38,
                endX: f.x,
                endZ: f.z + f.facingZ * 2.2,
                halfWidth: TENTACLE_SLAP_HALF_WIDTH,
              },
              anchor: { mode: 'offsetFromOwner', offsetDistance: 0.38, followFacing: true },
              tags: ['extending'],
              state: 'extending',
              elapsed: whipElapsed,
              duration: TENTACLE_WHIP_SEC,
              cancelled: false,
              links: { linkedEntityId: null },
              hitTargetIds: [],
              data: {
                laneX: f.x,
                tipX: f.x,
                targetZ: f.z + f.facingZ * 2.2,
                blockedAt: -1,
                sizeMult: 1,
              },
            };
            state.skillEntities.push(slapSnap);
            state.fighterHooks[team].pose = 'cast';
          }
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
          // Quick Step: armed (surging electricity) the whole beat
          f.quickStepArmed = true;
          if (e.id === 'gods_knight') {
            const parryAge = since - 0.6;
            const parrySide = Math.floor(t / SKILL_CYCLE_SEC) % 2 ? 1 : -1;
            const swingTimer =
              parryAge > 0 && parryAge < GK_PARRY_SWING_SEC ? GK_PARRY_SWING_SEC - parryAge : 0;
            const aegisSnap: SkillEntitySnapshot = {
              id: 1,
              skillId: 'divine_aegis',
              ownerId: team,
              slot: 'W',
              position: { x: f.x, y: f.y, z: f.z },
              velocity: { x: 0, y: 0, z: 0 },
              facing: { x: 0, z: f.facingZ },
              angle: facingAngle,
              hitbox: { kind: 'circle', radius: f.radius },
              anchor: { mode: 'offsetFromOwner', offsetDistance: 0, followFacing: true },
              tags: ['blocker'],
              state: 'active',
              elapsed: since,
              duration: Infinity,
              cancelled: false,
              links: { linkedEntityId: null },
              hitTargetIds: [],
              data: {
                parryTimer: since > 0.6 ? Math.max(0.05, 2 - (since - 0.6)) : 0,
                parryHits: since > 0.6 ? 1 : 0,
                swingTimer,
                swingDirX: parrySide * Math.sin(0.7),
                swingDirZ: f.facingZ * Math.cos(0.7),
              },
            };
            state.skillEntities.push(aegisSnap);
            state.fighterHooks[team].pose = 'block';
          }
          // Witch: Winion pops up in front of her and spits on a loop (dies into smoke at the switch)
          winion.active = true;
          winion.x = e.x;
          winion.z = f.facingZ * WINION_FORWARD_OFFSET;
          winion.age = since;
          winion.spitTimer = since % 0.8 < 0.35 ? 0.35 - (since % 0.8) : 0;
          // Bone Wall: as far in front of him as it rises in a match, where he stands on his baseline
          // and it on its line (boneWallLineZ); left out of the close single-warrior view, whose camera
          // sits in front of that spot
          if (e.id === 'skelly_belly' && entries.length > 1) {
            boneWall.active = true;
            boneWall.x = e.x;
            boneWall.z = f.z + boneWallLineZ(team) - (team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z);
            boneWall.halfWidth = BONE_WALL_HALF_WIDTH;
            boneWall.halfDepth = BONE_WALL_HALF_DEPTH;
            boneWall.maxHp = BONE_WALL_MAX_HP;
            boneWall.hp = since > 0.65 ? 10 : BONE_WALL_MAX_HP;
            boneWall.wallBroken = false;
            boneWall.hitFlashTimer = since > 0.65 && since < 0.85 ? 0.85 - since : 0;
            boneWall.age = since;
          }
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
          if (e.id === 'gods_knight') {
            const castLeft = Math.max(0, GODS_HAND_CAST_SEC - castAge);
            state.fighterHooks[team].castLock = castLeft > 0;
            state.fighterHooks[team].castLockRemaining = castLeft;
            if (castLeft > 0) state.fighterHooks[team].pose = 'cast';
            const handSnap: SkillEntitySnapshot = {
              id: 1,
              skillId: 'gods_hand',
              ownerId: team,
              slot: 'E',
              position: { x: f.x, y: 0, z: f.z + f.facingZ * 2.2 },
              velocity: { x: 0, y: 0, z: 0 },
              facing: { x: 0, z: f.facingZ },
              angle: facingAngle,
              hitbox: { kind: 'circle', radius: GODS_HAND_RADIUS },
              anchor: { mode: 'detached' },
              tags: ['canceler', 'unblockable', 'undodgeable'],
              state: castAge < GODS_HAND_TELEGRAPH_SEC ? 'startup' : 'fading',
              elapsed: castAge,
              duration: GODS_HAND_TELEGRAPH_SEC + 0.5,
              cancelled: false,
              links: { linkedEntityId: null },
              hitTargetIds: [],
              data: { edge: 0, resolved: castAge >= GODS_HAND_TELEGRAPH_SEC, hit: false },
            };
            state.skillEntities.push(handSnap);
          }
          // Demzo spews fire for the 1s cast; Hentopius holds his parry wheel
          f.demzoHellfireCastTimer = Math.max(0, 1 - since);
          if (e.id === 'hentopius') {
            // Flick loop: armed (the tentacle wheel whirls around him), then the live C-curve sweep,
            // then its ink smear, then a beat of rest
            const armedSec = 0.9;
            const cycleLen = armedSec + FLICK_TUNING.activeSec + FLICK_TUNING.inkSmearSec + 0.15;
            const loopAt = since % cycleLen;
            const flickCycle = loopAt - armedSec;
            if (flickCycle < 0) {
              state.skillEntities.push({
                id: 2,
                skillId: 'flick_armed',
                ownerId: team,
                slot: 'W',
                position: { x: f.x, y: f.y, z: f.z },
                velocity: { x: 0, y: 0, z: 0 },
                facing: { x: 0, z: f.facingZ },
                angle: facingAngle,
                hitbox: { kind: 'circle', radius: 0 },
                anchor: { mode: 'attachedToOwner', followFacing: true },
                tags: [],
                state: 'active',
                elapsed: loopAt,
                duration: Infinity,
                cancelled: false,
                links: { linkedEntityId: null },
                hitTargetIds: [],
                data: {},
              });
            } else if (flickCycle < FLICK_TUNING.activeSec + FLICK_TUNING.inkSmearSec) {
              const live = flickCycle <= FLICK_TUNING.activeSec;
              if (live) state.fighterHooks[team].pose = 'block';
              const offset = FLICK_TUNING.offsetDistance;
              const flickSnap: SkillEntitySnapshot = {
                id: 1,
                skillId: 'flick',
                ownerId: team,
                slot: 'W',
                position: { x: f.x, y: f.y, z: f.z + f.facingZ * offset },
                velocity: { x: 0, y: 0, z: 0 },
                facing: { x: 0, z: f.facingZ },
                angle: facingAngle,
                hitbox: createFlickCrescentHitbox(),
                anchor: { mode: 'offsetFromOwner', offsetDistance: offset, followFacing: true },
                tags: live ? ['reflector'] : [],
                state: live ? 'active' : 'fading',
                elapsed: flickCycle,
                duration: FLICK_TUNING.activeSec + FLICK_TUNING.inkSmearSec,
                cancelled: false,
                links: { linkedEntityId: null },
                hitTargetIds: [],
                data: { flickDir: 1 },
              };
              state.skillEntities.push(flickSnap);
            }
          }
          f.sunrayTimer = half - since;
          f.sunrayX = e.x + Math.sin(t * 2.2) * 3;
          f.ultCooldown = f.ultMaxCooldown - since;
          // Witch Ritual: runes, float, hand-seal, pulsing on each drain tick
          f.witchRitualActive = true;
          f.witchRitualX = f.x;
          f.witchRitualZ = f.z;
          f.witchRitualTime = WITCH_RITUAL_DURATION_SEC;
          f.witchTickTimer = since % WITCH_RITUAL_DRAIN_SEC;
          if (e.id === 'skelly_belly') {
            f.skellyRequiem = true;
            f.skellyRequiemTime = since;
            skull.active = since < 0.45;
            skull.x = e.x - 0.55;
            skull.z = f.facingZ * 0.7;
            skull.age = since;
            skull.state = 'skull';
            skull.transitionTimer = 0;
            skull.burnTimer = 0;
            skeleton.active = since >= 0.45;
            skeleton.x = e.x - 0.55 + (since - 0.45) * 0.35;
            skeleton.z = f.facingZ * (0.7 + (since - 0.45) * 1.1);
            skeleton.dirX = 0.25;
            skeleton.dirZ = f.facingZ;
            skeleton.age = Math.max(0, since - 0.45);
            skeleton.revived = true;
          }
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
          .filter((e) => e.id === 'gods_knight' || e.id === 'hentopius')
          .map((e) => (
            <SkillEntityLayer key={`skill-entity-${e.id}-${team}`} simulation={e.sim} />
          ))}
        {entries
          .filter((e) => e.id === 'witch')
          .map((e) => (
            <WinionLayer key={`winion-${team}`} simulation={e.sim} owners={[team]} />
          ))}
        {entries
          .filter((e) => e.id === 'skelly_belly')
          .map((e) => (
            <SkellyLayer key={`skelly-${team}`} simulation={e.sim} owners={[team]} />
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
