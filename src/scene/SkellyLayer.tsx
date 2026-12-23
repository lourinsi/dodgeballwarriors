import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from 'three';
import { getTeamPalette } from '../engine/constants';
import {
  BONE_WALL_MAX_PER_TEAM,
  SKELETON_MAX_PER_TEAM,
  SKELETON_SWING_ANIM_SEC,
  SKULL_BURN_SEC,
  SKULL_MAX_PER_TEAM,
  SKULL_TRANSITION_SEC,
} from '../engine/warriors/constants/skelly_belly_skills';
import { SOLAR_WIND_RADIUS } from '../engine/warriors/constants/sun_skills';
import type { GameSimulation } from '../engine/simulation';
import type { Team } from '../engine/types';
import type { GameSession } from '../game/session';
import { gameSettings } from '../game/settings';

const TEAMS = [0, 1] as const;

const SKEL_SLOT_COUNT = SKELETON_MAX_PER_TEAM * 2;
const SKULL_SLOT_COUNT = SKULL_MAX_PER_TEAM * 2;
const WALL_SLOT_COUNT = BONE_WALL_MAX_PER_TEAM * 2;
const ASCEND_POOL_SIZE = 10;
const DEATH_POOL_SIZE = 10;

const SKEL_SLOTS = TEAMS.flatMap((team) =>
  Array.from({ length: SKELETON_MAX_PER_TEAM }, (_, k) => ({ team, slot: team * SKELETON_MAX_PER_TEAM + k })),
);
const SKULL_SLOTS = TEAMS.flatMap((team) =>
  Array.from({ length: SKULL_MAX_PER_TEAM }, (_, k) => ({ team, slot: team * SKULL_MAX_PER_TEAM + k })),
);
const WALL_SLOTS = TEAMS.flatMap((team) =>
  Array.from({ length: BONE_WALL_MAX_PER_TEAM }, (_, k) => ({ team, slot: team * BONE_WALL_MAX_PER_TEAM + k })),
);

const MINI_SCALE = 0.72;
const WALL_BONE_XS = [-1.0, -0.5, 0, 0.5, 1.0] as const;
const WALL_BONE_HEIGHTS = [0.96, 1.12, 1.2, 1.1, 0.98] as const;
const WALL_CRUMBLE_SHARDS = 7;
const WALL_CRUMBLE_SEC = 0.55;
const SKULL_REVIVE_SEC = 0.52;
const SKEL_DEATH_SHARDS = 5;
const SKEL_DEATH_SEC = 0.46;
const ASCEND_SEC = 1.35;

const BONE = '#f3ead7';
const BONE_LIGHT = '#faf4e6';
const BONE_SHADE = '#dfd1b5';
const SOCKET = '#141822';
const BURY_PUFF_COUNT = 5;
const WALL_HP_BAR_WIDTH = 1.32;
const WALL_HP_BAR_HEIGHT = 0.1;

const SKULL_IVORY = new Color('#f8eed6');
const SKULL_JAW_IVORY = new Color('#f3e5c8');
const SKULL_GOLD_EMISSIVE = new Color('#f59e0b');
const SKULL_JAW_GOLD_EMISSIVE = new Color('#d97706');
const SKULL_RING_GOLD = new Color('#fbbf24');
const SKULL_DISC_GOLD = new Color('#fde047');
const BURN_CRIMSON = new Color('#dc2626');
const BURN_ORANGE = new Color('#fb923c');
const BURN_CHARRED = new Color('#5c1d15');
const BURN_WORK = new Color();
const BURN_BASE_WORK = new Color();
const WALL_HP_HIGH = new Color('#86efac');
const WALL_HP_MID = new Color('#facc15');
const WALL_HP_LOW = new Color('#ef4444');

function popScale(p: number): number {
  if (p >= 1) return 1;
  return 1 - Math.cos(p * Math.PI * 2.1) * Math.exp(-p * 5.2) * (1 - p);
}

interface MiniSkelRefs {
  root: Group | null;
  body: Group | null;
  head: Group | null;
  armL: Group | null;
  armR: Group | null;
  legL: Group | null;
  legR: Group | null;
  fastEyes: Group | null;
  /** Purple eye glow: raised by Requiem, on its second (last) life */
  ghostEyes: Group | null;
  speedLines: Group | null;
  slashArc: Mesh | null;
  slashMat: MeshBasicMaterial | null;
  reviveAura: Mesh | null;
  reviveMat: MeshBasicMaterial | null;
  ringMat: MeshBasicMaterial | null;
}

interface SkullRefs {
  root: Group | null;
  skull: Group | null;
  craniumMat: MeshStandardMaterial | null;
  jawMat: MeshStandardMaterial | null;
  ringMat: MeshBasicMaterial | null;
  discMat: MeshBasicMaterial | null;
  sparks: (Mesh | null)[];
  buryGroup: Group | null;
  buryMound: Mesh | null;
  buryPuffs: (Mesh | null)[];
  buryPuffMats: (MeshBasicMaterial | null)[];
  burnGroup: Group | null;
  burnFlameMats: (MeshBasicMaterial | null)[];
  reviveGroup: Group | null;
  reviveRing: Mesh | null;
  reviveRingMat: MeshBasicMaterial | null;
  reviveBeamMat: MeshBasicMaterial | null;
}

interface BoneWallRefs {
  root: Group | null;
  liveGroup: Group | null;
  fireGroup: Group | null;
  hpBarGroup: Group | null;
  hpFillMesh: Mesh | null;
  hpFillMat: MeshBasicMaterial | null;
  bones: (Group | null)[];
  topCaps: (Group | null)[];
  cracks: (Group | null)[];
  crumbleGroup: Group | null;
  shards: (Mesh | null)[];
  shardMats: (MeshStandardMaterial | null)[];
}

interface DeathBurstSlot {
  active: boolean;
  x: number;
  z: number;
  age: number;
}

interface AscendSlot {
  active: boolean;
  x: number;
  z: number;
  age: number;
}

interface AscendRefs {
  root: Group | null;
  spirit: Group | null;
  wingL: Group | null;
  wingR: Group | null;
  beamMat: MeshBasicMaterial | null;
  ringMat: MeshBasicMaterial | null;
  spiritMats: (MeshStandardMaterial | null)[];
  haloMat: MeshBasicMaterial | null;
  stars: (Mesh | null)[];
  starMats: (MeshBasicMaterial | null)[];
}

function emptySkelRefs(): MiniSkelRefs {
  return {
    root: null,
    body: null,
    head: null,
    armL: null,
    armR: null,
    legL: null,
    legR: null,
    fastEyes: null,
    ghostEyes: null,
    speedLines: null,
    slashArc: null,
    slashMat: null,
    reviveAura: null,
    reviveMat: null,
    ringMat: null,
  };
}

function emptySkullRefs(): SkullRefs {
  return {
    root: null,
    skull: null,
    craniumMat: null,
    jawMat: null,
    ringMat: null,
    discMat: null,
    sparks: [],
    buryGroup: null,
    buryMound: null,
    buryPuffs: [],
    buryPuffMats: [],
    burnGroup: null,
    burnFlameMats: [],
    reviveGroup: null,
    reviveRing: null,
    reviveRingMat: null,
    reviveBeamMat: null,
  };
}

function emptyWallRefs(): BoneWallRefs {
  return {
    root: null,
    liveGroup: null,
    fireGroup: null,
    hpBarGroup: null,
    hpFillMesh: null,
    hpFillMat: null,
    bones: [],
    topCaps: [],
    cracks: [],
    crumbleGroup: null,
    shards: [],
    shardMats: [],
  };
}

function emptyAscendRefs(): AscendRefs {
  return {
    root: null,
    spirit: null,
    wingL: null,
    wingR: null,
    beamMat: null,
    ringMat: null,
    spiritMats: [],
    haloMat: null,
    stars: [],
    starMats: [],
  };
}

/**
 * Pooled 3D renderer for Skelly Belly's summoned Mini Skeletons, persistent Skull Markers,
 * Bone Walls (with 1-hit crack/chip state & crumble shards), and Heaven Ascension spirits.
 * Zero runtime mesh allocations or React re-renders.
 */
export function SkellyLayer({
  simulation,
  session,
  teams = TEAMS,
}: {
  simulation: GameSimulation;
  session?: GameSession;
  teams?: readonly Team[];
}) {
  const skelRefs = useRef<MiniSkelRefs[]>(Array.from({ length: SKEL_SLOT_COUNT }, emptySkelRefs));
  /** Walk-cycle phase per skeleton slot (accumulated, so a slower stride never jumps) */
  const stridePhase = useRef<number[]>(new Array<number>(SKEL_SLOT_COUNT).fill(0));
  const skullRefs = useRef<SkullRefs[]>(Array.from({ length: SKULL_SLOT_COUNT }, emptySkullRefs));
  const wallRefs = useRef<BoneWallRefs[]>(Array.from({ length: WALL_SLOT_COUNT }, emptyWallRefs));

  const skullWasActive = useRef<boolean[]>(new Array<boolean>(SKULL_SLOT_COUNT).fill(false));
  const skullReviveAge = useRef<number[]>(new Array<number>(SKULL_SLOT_COUNT).fill(-1));
  const skullLastPos = useRef<[number, number][]>(
    Array.from({ length: SKULL_SLOT_COUNT }, (): [number, number] => [0, 0]),
  );
  /** Recent requiem_revive world spots so only true revives (not cremations) play the purple revive pillar */
  const recentRevivesRef = useRef<Array<{ x: number; z: number; team: Team }>>([]);

  const wallWasActive = useRef<boolean[]>(new Array<boolean>(WALL_SLOT_COUNT).fill(false));
  const wallCrumbleAge = useRef<number[]>(new Array<number>(WALL_SLOT_COUNT).fill(-1));
  const wallLastPos = useRef<[number, number][]>(
    Array.from({ length: WALL_SLOT_COUNT }, (): [number, number] => [0, 0]),
  );

  const deathSlotsRef = useRef<DeathBurstSlot[]>(
    Array.from({ length: DEATH_POOL_SIZE }, () => ({ active: false, x: 0, z: 0, age: 0 })),
  );
  const deathCursorRef = useRef(0);
  const deathGroupRefs = useRef<(Group | null)[]>([]);
  const deathShardRefs = useRef<(Mesh | null)[][]>(
    Array.from({ length: DEATH_POOL_SIZE }, () => new Array<Mesh | null>(SKEL_DEATH_SHARDS).fill(null)),
  );
  const deathMatRefs = useRef<(MeshBasicMaterial | null)[][]>(
    Array.from({ length: DEATH_POOL_SIZE }, () => new Array<MeshBasicMaterial | null>(SKEL_DEATH_SHARDS).fill(null)),
  );

  const ascendSlotsRef = useRef<AscendSlot[]>(
    Array.from({ length: ASCEND_POOL_SIZE }, () => ({ active: false, x: 0, z: 0, age: 0 })),
  );
  const ascendCursorRef = useRef(0);
  const ascendRefs = useRef<AscendRefs[]>(Array.from({ length: ASCEND_POOL_SIZE }, emptyAscendRefs));

  const clockRef = useRef(0);

  useEffect(() => {
    if (!session) return;
    return session.subscribeEvents((events) => {
      for (const ev of events) {
        if (ev.type === 'skeleton_death') {
          const idx = deathCursorRef.current % DEATH_POOL_SIZE;
          deathCursorRef.current += 1;
          const s = deathSlotsRef.current[idx];
          s.active = true;
          s.x = ev.x;
          s.z = ev.z;
          s.age = 0;
        } else if (ev.type === 'requiem_revive') {
          recentRevivesRef.current.push({ x: ev.x, z: ev.z, team: ev.team });
        } else if (ev.type === 'heaven_ascension') {
          const idx = ascendCursorRef.current % ASCEND_POOL_SIZE;
          ascendCursorRef.current += 1;
          const s = ascendSlotsRef.current[idx];
          s.active = true;
          s.x = ev.x;
          s.z = ev.z;
          s.age = 0;
        }
      }
    });
  }, [session]);

  useFrame(({ camera }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    clockRef.current += dt;
    const t = clockRef.current;
    const state = simulation.getState();
    const lessAnim = gameSettings.getSnapshot().lessAnimation;

    // ---- 1. Active Mini Skeletons ----
    for (let slot = 0; slot < SKEL_SLOT_COUNT; slot++) {
      const r = skelRefs.current[slot];
      const skel = state.skeletons[slot];
      if (!r.root || !skel) continue;

      r.root.visible = skel.active;
      if (!skel.active) continue;

      const owner = state.fighters[skel.ownerTeam];
      const boosted = owner.skellyRequiem && owner.hp > 0;
      // Inside its target's Solar Wind it crawls (85% slower): a slow, straining stride
      const foe = state.fighters[skel.ownerTeam === 0 ? 1 : 0];
      const inWind =
        foe.sunWindArmed && foe.hp > 0 && Math.hypot(skel.x - foe.x, skel.z - foe.z) <= SOLAR_WIND_RADIUS;
      const pop = popScale(Math.min(1, skel.age / 0.25));
      const strideRate = (boosted ? 22 : 11.5) * (inWind ? 0.3 : 1);
      stridePhase.current[slot] = (stridePhase.current[slot] + dt * strideRate) % (Math.PI * 200);
      const runPhase = stridePhase.current[slot] + slot * 1.7;
      const running = !skel.latched;
      const hop = lessAnim || !running ? 0 : Math.abs(Math.sin(runPhase)) * (boosted ? 0.09 : 0.055);

      r.root.position.set(skel.x, 0, skel.z);

      if (r.body) {
        r.body.position.y = hop;
        r.body.rotation.y = Math.atan2(skel.dirX, skel.dirZ);
        r.body.rotation.x = running ? (inWind ? 0.32 : boosted ? 0.24 : 0.14) : 0.06;
        r.body.scale.setScalar(Math.max(0.01, pop) * MINI_SCALE * (skel.sizeMult ?? 1));
      }

      const legSwing = running && !lessAnim ? Math.sin(runPhase) * (boosted ? 1.05 : 0.78) : 0;
      if (r.legL) r.legL.rotation.x = legSwing;
      if (r.legR) r.legR.rotation.x = -legSwing;
      if (r.armL) r.armL.rotation.x = -legSwing * 0.85 - 0.2;

      const slashP = skel.swingAnimTimer > 0 ? 1 - skel.swingAnimTimer / SKELETON_SWING_ANIM_SEC : -1;
      if (r.armR) {
        if (slashP >= 0) {
          // Overhead windup -> sharp downward sword chop
          const chop = slashP < 0.25 ? -1.9 * (slashP / 0.25) : -1.9 + 2.75 * Math.min(1, (slashP - 0.25) / 0.45);
          r.armR.rotation.x = chop;
          r.armR.rotation.z = 0.18;
        } else {
          r.armR.rotation.x = legSwing * 0.7 - (boosted ? 0.75 : 0.45);
          r.armR.rotation.z = 0.24;
        }
      }

      if (r.slashArc && r.slashMat) {
        const showSlash = slashP >= 0.18 && slashP <= 0.85;
        r.slashArc.visible = showSlash;
        if (showSlash) {
          const sp = (slashP - 0.18) / 0.67;
          r.slashArc.rotation.z = -0.35 + sp * 0.7;
          r.slashArc.scale.setScalar(0.85 + sp * 0.35);
          r.slashMat.opacity = (1 - sp) * 0.9;
        }
      }

      if (r.head) {
        r.head.rotation.z = lessAnim ? 0 : Math.sin(runPhase * 0.5) * 0.09;
        r.head.rotation.x = boosted ? -0.1 : 0;
      }

      // Eyes: purple for the second (last) life, else cyan fire while the Requiem buff is on
      if (r.fastEyes) r.fastEyes.visible = boosted && !skel.revived;
      if (r.ghostEyes) r.ghostEyes.visible = skel.revived;
      if (r.speedLines) {
        r.speedLines.visible = boosted && !lessAnim;
        if (r.speedLines.visible) {
          r.speedLines.position.z = -0.32 - Math.sin(t * 28 + slot) * 0.06;
        }
      }

      if (r.reviveAura && r.reviveMat) {
        const showRevive = skel.revived && skel.age < 0.7;
        r.reviveAura.visible = showRevive;
        if (showRevive) {
          const rp = skel.age / 0.7;
          r.reviveAura.position.y = 0.15 + rp * 0.65;
          r.reviveAura.scale.setScalar(0.75 + rp * 0.6);
          r.reviveMat.opacity = (1 - rp) * 0.75;
        }
      }

      if (r.ringMat) {
        r.ringMat.opacity = boosted ? 0.9 : 0.65;
      }
    }

    // ---- 2. Persistent Skull Markers (0.5s burying transition, idle skull, crimson-orange burning, purple revive flare) ----
    for (let slot = 0; slot < SKULL_SLOT_COUNT; slot++) {
      const r = skullRefs.current[slot];
      const sk = state.skulls[slot];
      if (!r.root || !sk) continue;

      if (skullWasActive.current[slot] && !sk.active) {
        const lastX = skullLastPos.current[slot][0];
        const lastZ = skullLastPos.current[slot][1];
        const revIdx = recentRevivesRef.current.findIndex(
          (rv) => rv.team === sk.ownerTeam && Math.hypot(rv.x - lastX, rv.z - lastZ) < 0.4,
        );
        if (revIdx >= 0) {
          recentRevivesRef.current.splice(revIdx, 1);
          skullReviveAge.current[slot] = 0;
        } else {
          skullReviveAge.current[slot] = -1;
        }
      }
      skullWasActive.current[slot] = sk.active;
      if (sk.active) {
        skullLastPos.current[slot][0] = sk.x;
        skullLastPos.current[slot][1] = sk.z;
        skullReviveAge.current[slot] = -1;
      }

      const reviving = skullReviveAge.current[slot] >= 0 && skullReviveAge.current[slot] < SKULL_REVIVE_SEC;
      r.root.visible = sk.active || reviving;
      if (!r.root.visible) continue;

      r.root.position.set(skullLastPos.current[slot][0], 0, skullLastPos.current[slot][1]);
      if (r.skull) r.skull.visible = sk.active;
      if (r.reviveGroup) r.reviveGroup.visible = reviving;

      if (reviving) {
        if (r.buryGroup) r.buryGroup.visible = false;
        if (r.buryMound) r.buryMound.visible = false;
        if (r.burnGroup) r.burnGroup.visible = false;
        for (const p of r.buryPuffs) if (p) p.visible = false;
        skullReviveAge.current[slot] += dt;
        const p = Math.min(1, skullReviveAge.current[slot] / SKULL_REVIVE_SEC);
        if (r.reviveRing && r.reviveRingMat) {
          r.reviveRing.position.y = 0.05 + p * 0.75;
          r.reviveRing.scale.setScalar(0.65 + p * 1.15);
          r.reviveRingMat.opacity = (1 - p) * 0.9;
        }
        if (r.reviveBeamMat) {
          r.reviveBeamMat.opacity = (1 - p) * 0.52;
        }
        if (r.ringMat) r.ringMat.opacity = (1 - p) * 0.65;
        if (r.discMat) r.discMat.opacity = (1 - p) * 0.3;
        continue;
      }

      const transitioning = sk.state === 'transitioning';
      const burning = sk.state === 'burning';

      if (transitioning) {
        // 0.5s burying/sinking transition: torso sinks into the ground with brief dirt/dust puffs
        // while the skull settles smoothly down onto the court surface.
        const p = Math.min(1, Math.max(0, 1 - sk.transitionTimer / SKULL_TRANSITION_SEC));
        const sink = p * p * (3 - 2 * p);
        const facingYaw = Math.atan2(sk.dirX, sk.dirZ);

        if (r.buryGroup) {
          r.buryGroup.visible = p < 0.96;
          r.buryGroup.position.y = -0.58 * sink;
          r.buryGroup.rotation.y = facingYaw;
          r.buryGroup.rotation.z = lessAnim ? 0 : Math.sin(p * Math.PI * 5) * 0.14 * (1 - p);
        }
        if (r.buryMound) {
          r.buryMound.visible = true;
          const moundSwell = Math.sin(p * Math.PI) * 0.35 + (1 - p) * 0.25;
          r.buryMound.scale.set(0.36 + moundSwell * 0.22, 0.06 + moundSwell * 0.12, 0.36 + moundSwell * 0.22);
        }
        for (let pi = 0; pi < BURY_PUFF_COUNT; pi++) {
          const puff = r.buryPuffs[pi];
          const pMat = r.buryPuffMats[pi];
          if (!puff || !pMat) continue;
          const localP = (p - pi * 0.06) / 0.72;
          const showPuff = !lessAnim && localP > 0 && localP < 1;
          puff.visible = showPuff;
          if (showPuff) {
            const a = (pi / BURY_PUFF_COUNT) * Math.PI * 2 + slot * 0.9;
            const rad = 0.14 + localP * 0.38;
            puff.position.set(Math.cos(a) * rad, 0.06 + Math.sin(localP * Math.PI) * 0.24, Math.sin(a) * rad);
            puff.scale.setScalar(0.055 + Math.sin(localP * Math.PI) * 0.065);
            pMat.opacity = (1 - localP) * 0.7;
          }
        }
        if (r.burnGroup) r.burnGroup.visible = false;
        if (r.skull) {
          r.skull.position.y = 0.56 * (1 - sink) + 0.19 * sink;
          r.skull.rotation.y = facingYaw;
          r.skull.rotation.x = -0.22 * sink;
          r.skull.scale.setScalar(1);
        }
        if (r.craniumMat) {
          r.craniumMat.color.copy(SKULL_IVORY);
          r.craniumMat.emissive.copy(SKULL_GOLD_EMISSIVE);
          r.craniumMat.emissiveIntensity = 0.22 * sink;
        }
        if (r.jawMat) {
          r.jawMat.color.copy(SKULL_JAW_IVORY);
          r.jawMat.emissive.copy(SKULL_JAW_GOLD_EMISSIVE);
          r.jawMat.emissiveIntensity = 0.18 * sink;
        }
        if (r.ringMat) {
          r.ringMat.color.copy(SKULL_RING_GOLD);
          r.ringMat.opacity = 0.65 * sink;
        }
        if (r.discMat) {
          r.discMat.color.copy(SKULL_DISC_GOLD);
          r.discMat.opacity = 0.22 * sink;
        }
        for (const sp of r.sparks) if (sp) sp.visible = false;
        continue;
      }

      if (r.buryGroup) r.buryGroup.visible = false;
      if (r.buryMound) r.buryMound.visible = false;
      for (const p of r.buryPuffs) if (p) p.visible = false;

      const pop = popScale(Math.min(1, Math.max(0, sk.age - SKULL_TRANSITION_SEC) / 0.18));
      const bob = lessAnim ? 0 : Math.sin(t * (burning ? 14 : 3.4) + slot * 1.1) * (burning ? 0.02 : 0.03);
      if (r.skull) {
        r.skull.position.y = 0.19 + bob;
        r.skull.rotation.x = -0.22;
        r.skull.rotation.y = (sk.ownerTeam === 0 ? Math.PI : 0) + Math.sin(t * 1.4 + slot) * 0.16;
        r.skull.scale.setScalar(Math.max(0.01, pop));
      }

      if (burning) {
        // Pulsing/shifting crimson-to-orange burn effect while state === 'burning'
        const burnFrac = Math.min(1, Math.max(0, sk.burnTimer / SKULL_BURN_SEC));
        const wave = lessAnim ? 0.5 : 0.5 + 0.5 * Math.sin(t * 20 + slot * 1.3);
        const altWave = lessAnim ? 0.5 : 0.5 + 0.5 * Math.sin(t * 26 + slot * 2.1 + 1.4);
        BURN_WORK.lerpColors(BURN_CRIMSON, BURN_ORANGE, wave);
        BURN_BASE_WORK.lerpColors(SKULL_IVORY, BURN_CHARRED, burnFrac * 0.52);

        if (r.craniumMat) {
          r.craniumMat.color.copy(BURN_BASE_WORK);
          r.craniumMat.emissive.copy(BURN_WORK);
          r.craniumMat.emissiveIntensity = 0.9 + burnFrac * 1.5 + wave * 0.55;
        }
        if (r.jawMat) {
          r.jawMat.color.copy(BURN_BASE_WORK);
          r.jawMat.emissive.copy(BURN_WORK);
          r.jawMat.emissiveIntensity = 0.8 + burnFrac * 1.4 + altWave * 0.5;
        }
        if (r.ringMat) {
          r.ringMat.color.copy(BURN_WORK);
          r.ringMat.opacity = 0.78 + wave * 0.22;
        }
        if (r.discMat) {
          r.discMat.color.copy(BURN_WORK);
          r.discMat.opacity = 0.34 + burnFrac * 0.25 + wave * 0.1;
        }
        if (r.burnGroup) {
          r.burnGroup.visible = true;
          const pulse = 0.82 + burnFrac * 0.45 + (lessAnim ? 0 : Math.sin(t * 24 + slot) * 0.12);
          r.burnGroup.scale.set(pulse, pulse * (0.95 + burnFrac * 0.45), pulse);
          r.burnGroup.rotation.y = lessAnim ? 0 : t * 2.4 + slot;
        }
        for (let fi = 0; fi < r.burnFlameMats.length; fi++) {
          const fm = r.burnFlameMats[fi];
          if (!fm) continue;
          const mix = fi % 2 === 0 ? wave : 1 - wave;
          fm.color.lerpColors(BURN_CRIMSON, BURN_ORANGE, mix);
          fm.opacity = 0.68 + burnFrac * 0.28;
        }
      } else {
        if (r.burnGroup) r.burnGroup.visible = false;
        if (r.craniumMat) {
          r.craniumMat.color.copy(SKULL_IVORY);
          r.craniumMat.emissive.copy(SKULL_GOLD_EMISSIVE);
          r.craniumMat.emissiveIntensity = 0.22;
        }
        if (r.jawMat) {
          r.jawMat.color.copy(SKULL_JAW_IVORY);
          r.jawMat.emissive.copy(SKULL_JAW_GOLD_EMISSIVE);
          r.jawMat.emissiveIntensity = 0.18;
        }
        if (r.ringMat) {
          r.ringMat.color.copy(SKULL_RING_GOLD);
          r.ringMat.opacity = 0.72 + Math.sin(t * 5 + slot) * 0.16;
        }
        if (r.discMat) {
          r.discMat.color.copy(SKULL_DISC_GOLD);
          r.discMat.opacity = 0.24 + Math.sin(t * 5 + slot) * 0.06;
        }
      }

      for (let i = 0; i < r.sparks.length; i++) {
        const sp = r.sparks[i];
        if (!sp) continue;
        sp.visible = !lessAnim && !burning;
        if (!sp.visible) continue;
        const p = (t * 0.8 + i / 3 + slot * 0.2) % 1;
        const a = (i / 3) * Math.PI * 2 + t * 1.6;
        sp.position.set(Math.cos(a) * 0.26, 0.08 + p * 0.42, Math.sin(a) * 0.26);
        sp.scale.setScalar(Math.sin(p * Math.PI) * 0.042);
      }
    }
    if (recentRevivesRef.current.length > 0) recentRevivesRef.current.length = 0;

    // ---- 3. Bone Walls (pop-up, 1st-hit crack/chip, 2nd-hit/timeout crumble) ----
    for (let slot = 0; slot < WALL_SLOT_COUNT; slot++) {
      const r = wallRefs.current[slot];
      const wall = state.boneWalls[slot];
      if (!r.root || !wall) continue;

      if (wallWasActive.current[slot] && !wall.active) {
        wallCrumbleAge.current[slot] = 0;
      }
      wallWasActive.current[slot] = wall.active;
      if (wall.active) {
        wallLastPos.current[slot][0] = wall.x;
        wallLastPos.current[slot][1] = wall.z;
        wallCrumbleAge.current[slot] = -1;
      }

      const crumbling = wallCrumbleAge.current[slot] >= 0 && wallCrumbleAge.current[slot] < WALL_CRUMBLE_SEC;
      r.root.visible = wall.active || crumbling;
      if (!r.root.visible) continue;

      r.root.position.set(wallLastPos.current[slot][0], 0, wallLastPos.current[slot][1]);
      if (r.liveGroup) r.liveGroup.visible = wall.active;
      if (r.crumbleGroup) r.crumbleGroup.visible = crumbling;

      if (crumbling) {
        wallCrumbleAge.current[slot] += dt;
        const p = Math.min(1, wallCrumbleAge.current[slot] / WALL_CRUMBLE_SEC);
        for (let i = 0; i < WALL_CRUMBLE_SHARDS; i++) {
          const sh = r.shards[i];
          const mat = r.shardMats[i];
          if (!sh || !mat) continue;
          const side = (i - (WALL_CRUMBLE_SHARDS - 1) / 2) * 0.28;
          const vz = (i % 2 === 0 ? 1 : -1) * (0.3 + (i % 3) * 0.16);
          const yArc = Math.max(0.05, 0.45 + p * 0.9 - p * p * 2.1);
          sh.position.set(side * (1 + p * 0.75), yArc, vz * p);
          sh.rotation.set(p * 7 * (i % 2 ? 1 : -1), p * 5, i * 0.8 + p * 6);
          sh.scale.setScalar(Math.max(0.01, 1 - p * 0.55));
          mat.opacity = 1 - p * p;
        }
        continue;
      }

      const pop = popScale(Math.min(1, wall.age / 0.22));
      const shudder = wall.hitFlashTimer > 0 ? Math.sin(wall.hitFlashTimer * 85) * 0.06 : 0;
      const hpRatio = Math.max(0, Math.min(1, wall.hp / Math.max(1, wall.maxHp)));
      const damaged = hpRatio < 0.75;
      const heavilyDamaged = hpRatio <= 0.5;
      if (r.fireGroup) {
        const burning = wall.hellfireBurnTimer > 0;
        r.fireGroup.visible = burning;
        if (burning) {
          r.fireGroup.rotation.y = lessAnim ? 0 : t * 1.2 + slot;
          const pulse = lessAnim ? 1 : 1 + Math.sin(t * 11 + slot) * 0.08;
          r.fireGroup.scale.set(pulse, pulse, pulse);
        }
      }
      if (r.liveGroup) {
        r.liveGroup.position.x = shudder;
        r.liveGroup.scale.set(1, Math.max(0.05, pop), 1);
      }
      // World-space billboarded HP bar floating above the Bone Wall
      if (r.hpBarGroup) {
        r.hpBarGroup.quaternion.copy(camera.quaternion);
      }
      if (r.hpFillMesh && r.hpFillMat) {
        const fillScale = Math.max(0.001, hpRatio);
        r.hpFillMesh.scale.set(fillScale, 1, 1);
        r.hpFillMesh.position.x = -WALL_HP_BAR_WIDTH * 0.5 + (WALL_HP_BAR_WIDTH * fillScale) * 0.5;
        r.hpFillMat.color.copy(hpRatio > 0.5 ? WALL_HP_HIGH : hpRatio > 0.25 ? WALL_HP_MID : WALL_HP_LOW);
      }
      for (let b = 0; b < WALL_BONE_XS.length; b++) {
        const bone = r.bones[b];
        const cap = r.topCaps[b];
        const crack = r.cracks[b];
        const chipped = heavilyDamaged && (b === 1 || b === 3);
        if (bone) {
          bone.rotation.z = (b - 2) * 0.045 + (damaged ? (b % 2 === 0 ? 0.08 : -0.11) : 0);
        }
        if (cap) {
          cap.visible = !chipped;
        }
        if (crack) {
          crack.visible = damaged;
        }
      }
    }

    // ---- 4. Skeleton Death Bone-Scatter Bursts ----
    for (let i = 0; i < DEATH_POOL_SIZE; i++) {
      const s = deathSlotsRef.current[i];
      const g = deathGroupRefs.current[i];
      if (!g) continue;
      if (!s.active) {
        g.visible = false;
        continue;
      }
      s.age += dt;
      if (s.age >= SKEL_DEATH_SEC) {
        s.active = false;
        g.visible = false;
        continue;
      }
      g.visible = true;
      g.position.set(s.x, 0, s.z);
      const p = s.age / SKEL_DEATH_SEC;
      for (let k = 0; k < SKEL_DEATH_SHARDS; k++) {
        const mesh = deathShardRefs.current[i][k];
        const mat = deathMatRefs.current[i][k];
        if (!mesh || !mat) continue;
        const a = (k / SKEL_DEATH_SHARDS) * Math.PI * 2 + 0.4;
        const rad = 0.1 + p * 0.58;
        const y = Math.max(0.05, 0.28 + p * 0.85 - p * p * 1.65);
        mesh.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
        mesh.rotation.set(p * 9, a, p * 7);
        mat.opacity = 1 - p;
      }
    }

    // ---- 5. Heaven Ascension Winged Spirit Silhouettes ----
    for (let i = 0; i < ASCEND_POOL_SIZE; i++) {
      const s = ascendSlotsRef.current[i];
      const r = ascendRefs.current[i];
      if (!r.root) continue;
      if (!s.active) {
        r.root.visible = false;
        continue;
      }
      s.age += dt;
      if (s.age >= ASCEND_SEC) {
        s.active = false;
        r.root.visible = false;
        continue;
      }
      r.root.visible = true;
      r.root.position.set(s.x, 0, s.z);
      const p = s.age / ASCEND_SEC;
      const fade = p < 0.16 ? p / 0.16 : 1 - Math.max(0, (p - 0.52) / 0.48);

      if (r.spirit) {
        r.spirit.position.y = 0.34 + p * 2.35;
        r.spirit.position.x = Math.sin(p * Math.PI * 2 + i) * 0.08;
        r.spirit.scale.setScalar(0.78 + p * 0.18);
      }
      const flap = lessAnim ? 0.25 : Math.sin(s.age * 16) * 0.48;
      if (r.wingL) r.wingL.rotation.y = -0.25 - flap;
      if (r.wingR) r.wingR.rotation.y = 0.25 + flap;

      if (r.beamMat) r.beamMat.opacity = fade * 0.26;
      if (r.ringMat) r.ringMat.opacity = (1 - p) * 0.72;
      if (r.haloMat) r.haloMat.opacity = fade * 0.95;
      for (const m of r.spiritMats) {
        if (m) m.opacity = fade * 0.88;
      }
      for (let k = 0; k < r.stars.length; k++) {
        const star = r.stars[k];
        const sm = r.starMats[k];
        if (!star || !sm) continue;
        const a = (k / 4) * Math.PI * 2 + p * 2.6;
        star.position.set(Math.cos(a) * 0.36, 0.25 + ((p + k * 0.2) % 1) * 2.2, Math.sin(a) * 0.36);
        star.rotation.z = p * 5 + k;
        sm.opacity = fade * 0.9;
      }
    }
  });

  return (
    <group name="skelly-belly-entities">
      {/* ---- 1. Pooled Mini Skeletons ---- */}
      {SKEL_SLOTS.filter((s) => teams.includes(s.team)).map(({ team, slot }) => {
        const palette = getTeamPalette(team);
        return (
          <group
            key={`skel-${slot}`}
            ref={(el) => {
              skelRefs.current[slot].root = el;
            }}
            visible={false}
          >
            {/* Team floor ring + shadow */}
            <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.25, 0.34, 24]} />
              <meshBasicMaterial
                ref={(el) => {
                  skelRefs.current[slot].ringMat = el;
                }}
                color={palette.light}
                transparent
                opacity={0.7}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.25, 20]} />
              <meshBasicMaterial color="#0a121c" transparent opacity={0.32} depthWrite={false} />
            </mesh>

            {/* Revived purple spectral rise ring */}
            <mesh
              ref={(el) => {
                skelRefs.current[slot].reviveAura = el;
              }}
              rotation={[-Math.PI / 2, 0, 0]}
              visible={false}
            >
              <ringGeometry args={[0.24, 0.42, 24]} />
              <meshBasicMaterial
                ref={(el) => {
                  skelRefs.current[slot].reviveMat = el;
                }}
                color="#c084fc"
                transparent
                opacity={0.75}
                depthWrite={false}
                side={DoubleSide}
              />
            </mesh>

            <group
              ref={(el) => {
                skelRefs.current[slot].body = el;
              }}
              scale={MINI_SCALE}
            >
              {/* Requiem +100% speed golden wind streaks trailing behind (-Z) */}
              <group
                ref={(el) => {
                  skelRefs.current[slot].speedLines = el;
                }}
                position={[0, 0.48, -0.34]}
                visible={false}
              >
                {[
                  [-0.22, 0.16, 0.52],
                  [0.22, 0.16, 0.52],
                  [-0.16, -0.1, 0.42],
                  [0.16, -0.1, 0.42],
                ].map(([lx, ly, len], li) => (
                  <mesh key={li} position={[lx, ly, -len * 0.4]} rotation={[Math.PI / 2, 0, 0]}>
                    <capsuleGeometry args={[0.02, len, 4, 6]} />
                    <meshBasicMaterial
                      color={li < 2 ? '#fde047' : '#fbbf24'}
                      transparent
                      opacity={0.78}
                      depthWrite={false}
                      blending={AdditiveBlending}
                    />
                  </mesh>
                ))}
              </group>

              {/* Legs */}
              {([-1, 1] as const).map((side) => (
                <group
                  key={`leg-${side}`}
                  ref={(el) => {
                    if (side === -1) skelRefs.current[slot].legL = el;
                    else skelRefs.current[slot].legR = el;
                  }}
                  position={[side * 0.11, 0.28, 0]}
                >
                  <mesh position={[0, -0.11, 0]} castShadow>
                    <capsuleGeometry args={[0.032, 0.14, 4, 8]} />
                    <meshStandardMaterial color={BONE} roughness={0.52} />
                  </mesh>
                  <mesh position={[0, -0.23, 0.045]} scale={[0.9, 0.65, 1.45]}>
                    <sphereGeometry args={[0.052, 10, 8]} />
                    <meshStandardMaterial color={BONE_LIGHT} roughness={0.5} />
                  </mesh>
                </group>
              ))}

              {/* Pelvis + Spine + 3 Cute Rib Pairs */}
              <mesh position={[0, 0.31, 0]} scale={[1.25, 0.7, 0.9]}>
                <sphereGeometry args={[0.11, 12, 10]} />
                <meshStandardMaterial color={BONE} roughness={0.52} />
              </mesh>
              <mesh position={[0, 0.46, -0.02]} castShadow>
                <cylinderGeometry args={[0.036, 0.04, 0.26, 8]} />
                <meshStandardMaterial color={BONE_SHADE} roughness={0.55} />
              </mesh>
              {[0.4, 0.48, 0.55].map((ry, ri) => (
                <mesh key={ri} position={[0, ry, 0.01]} rotation={[Math.PI / 2 + 0.12, 0, 0]} scale={[1.1, 0.85, 1]}>
                  <torusGeometry args={[0.13 - ri * 0.008, 0.024, 6, 16]} />
                  <meshStandardMaterial color={BONE_LIGHT} roughness={0.5} />
                </mesh>
              ))}

              {/* Left Arm */}
              <group
                ref={(el) => {
                  skelRefs.current[slot].armL = el;
                }}
                position={[-0.18, 0.56, 0]}
                rotation={[0, 0, -0.26]}
              >
                <mesh position={[0, -0.11, 0]}>
                  <capsuleGeometry args={[0.028, 0.14, 4, 8]} />
                  <meshStandardMaterial color={BONE} roughness={0.52} />
                </mesh>
                <mesh position={[0, -0.22, 0.02]}>
                  <sphereGeometry args={[0.042, 8, 8]} />
                  <meshStandardMaterial color={BONE_LIGHT} roughness={0.5} />
                </mesh>
              </group>

              {/* Right Arm + Iron Short-Sword */}
              <group
                ref={(el) => {
                  skelRefs.current[slot].armR = el;
                }}
                position={[0.18, 0.56, 0]}
                rotation={[-0.45, 0, 0.24]}
              >
                <mesh position={[0, -0.11, 0]}>
                  <capsuleGeometry args={[0.028, 0.14, 4, 8]} />
                  <meshStandardMaterial color={BONE} roughness={0.52} />
                </mesh>
                <mesh position={[0, -0.22, 0.02]}>
                  <sphereGeometry args={[0.042, 8, 8]} />
                  <meshStandardMaterial color={BONE_LIGHT} roughness={0.5} />
                </mesh>
                {/* Cute cartoon short-sword */}
                <group position={[0, -0.23, 0.06]} rotation={[1.25, 0, 0]}>
                  <mesh position={[0, -0.04, 0]}>
                    <cylinderGeometry args={[0.02, 0.022, 0.11, 8]} />
                    <meshStandardMaterial color="#7c4a24" roughness={0.7} />
                  </mesh>
                  <mesh position={[0, 0.02, 0]}>
                    <boxGeometry args={[0.15, 0.032, 0.045]} />
                    <meshStandardMaterial color="#b45309" metalness={0.35} roughness={0.5} />
                  </mesh>
                  <mesh position={[0, 0.19, 0]} castShadow>
                    <boxGeometry args={[0.078, 0.31, 0.024]} />
                    <meshStandardMaterial color="#dbeafe" metalness={0.65} roughness={0.28} />
                  </mesh>
                  <mesh position={[0, 0.39, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.32]}>
                    <coneGeometry args={[0.056, 0.11, 4]} />
                    <meshStandardMaterial color="#eff6ff" metalness={0.65} roughness={0.28} />
                  </mesh>
                </group>
              </group>

              {/* Sword Slash Crescent Arc */}
              <mesh
                ref={(el) => {
                  skelRefs.current[slot].slashArc = el;
                }}
                position={[0.12, 0.52, 0.32]}
                rotation={[0.35, Math.PI / 2, 0]}
                visible={false}
              >
                <torusGeometry args={[0.34, 0.035, 6, 16, Math.PI * 0.85]} />
                <meshBasicMaterial
                  ref={(el) => {
                    skelRefs.current[slot].slashMat = el;
                  }}
                  color="#fef08a"
                  transparent
                  opacity={0.85}
                  depthWrite={false}
                  blending={AdditiveBlending}
                />
              </mesh>

              {/* Oversized Cute Mini Skull Head */}
              <group
                ref={(el) => {
                  skelRefs.current[slot].head = el;
                }}
                position={[0, 0.78, 0.02]}
              >
                <mesh castShadow scale={[1.05, 0.98, 0.96]}>
                  <sphereGeometry args={[0.23, 20, 16]} />
                  <meshStandardMaterial color={BONE_LIGHT} roughness={0.46} />
                </mesh>
                <mesh position={[0, -0.15, 0.09]} scale={[0.78, 0.45, 0.65]}>
                  <sphereGeometry args={[0.18, 14, 10]} />
                  <meshStandardMaterial color={BONE} roughness={0.48} />
                </mesh>
                {([-1, 1] as const).map((side) => (
                  <mesh key={side} position={[side * 0.088, 0.01, 0.19]} scale={[1, 1.08, 0.5]}>
                    <sphereGeometry args={[0.068, 12, 10]} />
                    <meshStandardMaterial color={SOCKET} roughness={0.85} />
                  </mesh>
                ))}
                {/* Glowing cyan eye fire when Requiem +100% speed buff is active */}
                <group
                  ref={(el) => {
                    skelRefs.current[slot].fastEyes = el;
                  }}
                  visible={false}
                >
                  {([-1, 1] as const).map((side) => (
                    <mesh key={side} position={[side * 0.088, 0.01, 0.215]}>
                      <sphereGeometry args={[0.034, 10, 8]} />
                      <meshBasicMaterial color="#5eead4" toneMapped={false} />
                    </mesh>
                  ))}
                </group>
                {/* Purple ghost-fire eyes on a raised skeleton: its next death sends it to heaven */}
                <group
                  ref={(el) => {
                    skelRefs.current[slot].ghostEyes = el;
                  }}
                  visible={false}
                >
                  {([-1, 1] as const).map((side) => (
                    <mesh key={side} position={[side * 0.088, 0.01, 0.215]}>
                      <sphereGeometry args={[0.034, 10, 8]} />
                      <meshBasicMaterial color="#c084fc" toneMapped={false} />
                    </mesh>
                  ))}
                </group>
                <mesh position={[0, -0.055, 0.215]} rotation={[0, 0, Math.PI]}>
                  <coneGeometry args={[0.026, 0.045, 3]} />
                  <meshStandardMaterial color={SOCKET} />
                </mesh>
                {[-1, 0, 1].map((ti) => (
                  <mesh key={ti} position={[ti * 0.042, -0.135, 0.195]}>
                    <boxGeometry args={[0.032, 0.036, 0.025]} />
                    <meshStandardMaterial color="#ffffff" roughness={0.35} />
                  </mesh>
                ))}
              </group>
            </group>
          </group>
        );
      })}

      {/* ---- 2. Persistent Skull Markers ---- */}
      {SKULL_SLOTS.filter((s) => teams.includes(s.team)).map(({ team, slot }) => {
        const palette = getTeamPalette(team);
        return (
          <group
            key={`skull-${slot}`}
            ref={(el) => {
              skullRefs.current[slot].root = el;
            }}
            visible={false}
          >
            {/* Glowing golden turf ring + soft golden disc */}
            <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.31, 24]} />
              <meshBasicMaterial
                ref={(el) => {
                  skullRefs.current[slot].discMat = el;
                }}
                color="#fde047"
                transparent
                opacity={0.25}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.27, 0.37, 28]} />
              <meshBasicMaterial
                ref={(el) => {
                  skullRefs.current[slot].ringMat = el;
                }}
                color="#fbbf24"
                transparent
                opacity={0.8}
                depthWrite={false}
              />
            </mesh>
            {/* Subtle team outer pip ring so allied vs enemy skulls read cleanly */}
            <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.38, 0.42, 24]} />
              <meshBasicMaterial color={palette.light} transparent opacity={0.45} depthWrite={false} />
            </mesh>

            {/* 3 tiny rising golden sparkles */}
            {[0, 1, 2].map((si) => (
              <mesh
                key={si}
                ref={(el) => {
                  skullRefs.current[slot].sparks[si] = el;
                }}
              >
                <octahedronGeometry args={[1, 0]} />
                <meshBasicMaterial color="#fef08a" toneMapped={false} />
              </mesh>
            ))}

            {/* 0.5s burying skeleton body (sinks into ground leaving only the skull on the surface) */}
            <group
              ref={(el) => {
                skullRefs.current[slot].buryGroup = el;
              }}
              visible={false}
              scale={MINI_SCALE}
            >
              <mesh position={[0, 0.31, 0]} scale={[1.2, 0.7, 0.88]}>
                <sphereGeometry args={[0.11, 10, 8]} />
                <meshStandardMaterial color={BONE} roughness={0.52} />
              </mesh>
              <mesh position={[0, 0.45, -0.02]}>
                <cylinderGeometry args={[0.036, 0.04, 0.26, 8]} />
                <meshStandardMaterial color={BONE_SHADE} roughness={0.55} />
              </mesh>
              {[0.39, 0.47, 0.54].map((ry, ri) => (
                <mesh key={ri} position={[0, ry, 0.01]} rotation={[Math.PI / 2 + 0.12, 0, 0]} scale={[1.08, 0.84, 1]}>
                  <torusGeometry args={[0.125 - ri * 0.008, 0.022, 6, 14]} />
                  <meshStandardMaterial color={BONE_LIGHT} roughness={0.5} />
                </mesh>
              ))}
              {([-1, 1] as const).map((side) => (
                <mesh key={side} position={[side * 0.18, 0.45, 0.03]} rotation={[-0.45, 0, side * 0.32]}>
                  <capsuleGeometry args={[0.028, 0.15, 4, 6]} />
                  <meshStandardMaterial color={BONE} roughness={0.52} />
                </mesh>
              ))}
            </group>

            {/* Earthen dirt mound + brief dust puff particles during the 0.5s bury animation */}
            <mesh
              ref={(el) => {
                skullRefs.current[slot].buryMound = el;
              }}
              position={[0, 0.04, 0]}
              visible={false}
            >
              <sphereGeometry args={[1, 14, 10]} />
              <meshStandardMaterial color="#78583a" roughness={0.95} />
            </mesh>
            {Array.from({ length: BURY_PUFF_COUNT }).map((_, pi) => (
              <mesh
                key={`bury-puff-${pi}`}
                ref={(el) => {
                  skullRefs.current[slot].buryPuffs[pi] = el;
                }}
                visible={false}
              >
                <sphereGeometry args={[1, 8, 6]} />
                <meshBasicMaterial
                  ref={(el) => {
                    skullRefs.current[slot].buryPuffMats[pi] = el;
                  }}
                  color={pi % 2 === 0 ? '#b69775' : '#8c6d4e'}
                  transparent
                  opacity={0.65}
                  depthWrite={false}
                />
              </mesh>
            ))}

            {/* Pulsing crimson-to-orange burn flames while state === 'burning' */}
            <group
              ref={(el) => {
                skullRefs.current[slot].burnGroup = el;
              }}
              position={[0, 0.08, 0]}
              visible={false}
            >
              {[
                [0, 0.24, 0, 0.19, 0.46],
                [-0.14, 0.18, 0.08, 0.13, 0.34],
                [0.14, 0.18, -0.06, 0.13, 0.34],
              ].map(([fx, fy, fz, fr, fh], fi) => (
                <mesh key={`skull-burn-${fi}`} position={[fx, fy, fz]}>
                  <coneGeometry args={[fr, fh, 7]} />
                  <meshBasicMaterial
                    ref={(el) => {
                      skullRefs.current[slot].burnFlameMats[fi] = el;
                    }}
                    color={fi % 2 === 0 ? '#dc2626' : '#fb923c'}
                    transparent
                    opacity={0.78}
                    depthWrite={false}
                    blending={AdditiveBlending}
                    toneMapped={false}
                  />
                </mesh>
              ))}
            </group>

            {/* Resting ivory-gold skull */}
            <group
              ref={(el) => {
                skullRefs.current[slot].skull = el;
              }}
              position={[0, 0.19, 0]}
              rotation={[-0.22, team === 0 ? Math.PI : 0, 0]}
            >
              <mesh castShadow scale={[1.06, 0.95, 0.96]}>
                <sphereGeometry args={[0.175, 18, 14]} />
                <meshStandardMaterial
                  ref={(el) => {
                    skullRefs.current[slot].craniumMat = el;
                  }}
                  color="#f8eed6"
                  emissive="#f59e0b"
                  emissiveIntensity={0.22}
                  roughness={0.45}
                />
              </mesh>
              <mesh position={[0, -0.1, 0.07]} scale={[0.76, 0.42, 0.62]}>
                <sphereGeometry args={[0.14, 12, 10]} />
                <meshStandardMaterial
                  ref={(el) => {
                    skullRefs.current[slot].jawMat = el;
                  }}
                  color="#f3e5c8"
                  emissive="#d97706"
                  emissiveIntensity={0.18}
                  roughness={0.48}
                />
              </mesh>
              {([-1, 1] as const).map((side) => (
                <mesh key={side} position={[side * 0.068, 0.01, 0.145]} scale={[1, 1.05, 0.5]}>
                  <sphereGeometry args={[0.048, 10, 8]} />
                  <meshStandardMaterial color={SOCKET} />
                </mesh>
              ))}
              <mesh position={[0, -0.038, 0.165]} rotation={[0, 0, Math.PI]}>
                <coneGeometry args={[0.02, 0.035, 3]} />
                <meshStandardMaterial color={SOCKET} />
              </mesh>
            </group>

            {/* Requiem revive purple spectral pillar */}
            <group
              ref={(el) => {
                skullRefs.current[slot].reviveGroup = el;
              }}
              visible={false}
            >
              <mesh
                ref={(el) => {
                  skullRefs.current[slot].reviveRing = el;
                }}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <ringGeometry args={[0.22, 0.38, 24]} />
                <meshBasicMaterial
                  ref={(el) => {
                    skullRefs.current[slot].reviveRingMat = el;
                  }}
                  color="#e879f9"
                  transparent
                  opacity={0.85}
                  depthWrite={false}
                  side={DoubleSide}
                />
              </mesh>
              <mesh position={[0, 0.55, 0]}>
                <cylinderGeometry args={[0.18, 0.32, 1.1, 16, 1, true]} />
                <meshBasicMaterial
                  ref={(el) => {
                    skullRefs.current[slot].reviveBeamMat = el;
                  }}
                  color="#a855f7"
                  transparent
                  opacity={0.45}
                  depthWrite={false}
                  side={DoubleSide}
                  blending={AdditiveBlending}
                />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* ---- 3. Bone Walls ---- */}
      {WALL_SLOTS.filter((s) => teams.includes(s.team)).map(({ team, slot }) => {
        const palette = getTeamPalette(team);
        return (
          <group
            key={`wall-${slot}`}
            ref={(el) => {
              wallRefs.current[slot].root = el;
            }}
            visible={false}
          >
            <group
              ref={(el) => {
                wallRefs.current[slot].liveGroup = el;
              }}
            >
              {/* Cracked earthen turf mound + team base accent */}
              <mesh position={[0, 0.06, 0]} scale={[1.05, 0.18, 0.42]} castShadow>
                <sphereGeometry args={[0.95, 18, 12]} />
                <meshStandardMaterial color="#6b4c33" roughness={0.95} />
              </mesh>
              <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.88, 1.02, 28]} />
                <meshBasicMaterial color={palette.light} transparent opacity={0.55} depthWrite={false} />
              </mesh>

              <group
                ref={(el) => {
                  wallRefs.current[slot].fireGroup = el;
                }}
                visible={false}
              >
                {[-0.8, 0, 0.8].map((x, i) => (
                  <group key={i} position={[x, 0.18, 0.05]}>
                    <mesh position={[0, 0.32, 0]}>
                      <coneGeometry args={[0.22, 0.64, 7]} />
                      <meshBasicMaterial
                        color={i === 1 ? '#fb923c' : '#dc2626'}
                        transparent
                        opacity={0.72}
                        depthWrite={false}
                        blending={AdditiveBlending}
                      />
                    </mesh>
                    <mesh position={[0, 0.22, 0.01]} scale={[0.55, 0.7, 0.55]}>
                      <coneGeometry args={[0.17, 0.44, 7]} />
                      <meshBasicMaterial color="#fef08a" transparent opacity={0.72} depthWrite={false} />
                    </mesh>
                  </group>
                ))}
              </group>

              {/* World-space billboarded HP bar floating above the 20 HP Bone Wall */}
              <group
                ref={(el) => {
                  wallRefs.current[slot].hpBarGroup = el;
                }}
                position={[0, 1.56, 0]}
              >
                {/* Outer border frame */}
                <mesh renderOrder={10}>
                  <planeGeometry args={[WALL_HP_BAR_WIDTH + 0.12, WALL_HP_BAR_HEIGHT + 0.09]} />
                  <meshBasicMaterial color="#0f172a" transparent opacity={0.92} depthWrite={false} />
                </mesh>
                {/* Inner track */}
                <mesh position={[0, 0, 0.002]} renderOrder={11}>
                  <planeGeometry args={[WALL_HP_BAR_WIDTH + 0.03, WALL_HP_BAR_HEIGHT + 0.02]} />
                  <meshBasicMaterial color="#1e293b" transparent opacity={0.95} depthWrite={false} />
                </mesh>
                {/* Live HP fill */}
                <mesh
                  ref={(el) => {
                    wallRefs.current[slot].hpFillMesh = el;
                  }}
                  position={[0, 0, 0.004]}
                  renderOrder={12}
                >
                  <planeGeometry args={[WALL_HP_BAR_WIDTH, WALL_HP_BAR_HEIGHT]} />
                  <meshBasicMaterial
                    ref={(el) => {
                      wallRefs.current[slot].hpFillMat = el;
                    }}
                    color="#86efac"
                    toneMapped={false}
                    depthWrite={false}
                  />
                </mesh>
                {/* 5-HP segment notches at 25%, 50%, 75% */}
                {[-0.25, 0, 0.25].map((frac, ni) => (
                  <mesh key={`wall-tick-${ni}`} position={[frac * WALL_HP_BAR_WIDTH, 0, 0.006]} renderOrder={13}>
                    <planeGeometry args={[0.022, WALL_HP_BAR_HEIGHT + 0.01]} />
                    <meshBasicMaterial color="#0f172a" transparent opacity={0.75} depthWrite={false} />
                  </mesh>
                ))}
              </group>

              {/* Row of 5 thick vertical cartoon femur/rib bones */}
              {WALL_BONE_XS.map((bx, bi) => {
                const h = WALL_BONE_HEIGHTS[bi];
                const col = bi % 2 === 0 ? BONE_LIGHT : BONE;
                const curve = (0.22 - (Math.abs(bx) / 1.0) * 0.16) * (team === 0 ? -1 : 1);
                return (
                  <group
                    key={bi}
                    ref={(el) => {
                      wallRefs.current[slot].bones[bi] = el;
                    }}
                    position={[bx, 0, curve]}
                  >
                    {/* Thick vertical bone shaft */}
                    <mesh position={[0, h * 0.48, 0]} castShadow>
                      <cylinderGeometry args={[0.105, 0.125, h * 0.92, 12]} />
                      <meshStandardMaterial color={col} roughness={0.54} />
                    </mesh>
                    {/* Base condyle swell */}
                    <mesh position={[-0.06, 0.12, 0]}>
                      <sphereGeometry args={[0.11, 10, 8]} />
                      <meshStandardMaterial color={BONE_SHADE} roughness={0.6} />
                    </mesh>
                    <mesh position={[0.06, 0.12, 0]}>
                      <sphereGeometry args={[0.11, 10, 8]} />
                      <meshStandardMaterial color={BONE_SHADE} roughness={0.6} />
                    </mesh>
                    {/* Top double-knob bone condyles (chipped on bones 1 & 3 after 1st hit!) */}
                    <group
                      ref={(el) => {
                        wallRefs.current[slot].topCaps[bi] = el;
                      }}
                      position={[0, h * 0.94, 0]}
                    >
                      <mesh position={[-0.075, 0.02, 0]} castShadow>
                        <sphereGeometry args={[0.125, 12, 10]} />
                        <meshStandardMaterial color={col} roughness={0.52} />
                      </mesh>
                      <mesh position={[0.075, 0.02, 0]} castShadow>
                        <sphereGeometry args={[0.125, 12, 10]} />
                        <meshStandardMaterial color={col} roughness={0.52} />
                      </mesh>
                    </group>
                    {/* Dark jagged crack lines revealed after 1st hit (HIT 1/2) */}
                    <group
                      ref={(el) => {
                        wallRefs.current[slot].cracks[bi] = el;
                      }}
                      visible={false}
                    >
                      <mesh position={[0, h * 0.58, 0.108]} rotation={[0, 0, 0.52]}>
                        <boxGeometry args={[0.15, 0.026, 0.02]} />
                        <meshBasicMaterial color="#3b2a1e" />
                      </mesh>
                      <mesh position={[0.03, h * 0.44, -0.108]} rotation={[0, 0, -0.48]}>
                        <boxGeometry args={[0.14, 0.024, 0.02]} />
                        <meshBasicMaterial color="#3b2a1e" />
                      </mesh>
                    </group>
                  </group>
                );
              })}
            </group>

            {/* Crumbling bone shards on 2nd hit or 5.0s expiration */}
            <group
              ref={(el) => {
                wallRefs.current[slot].crumbleGroup = el;
              }}
              visible={false}
            >
              {Array.from({ length: WALL_CRUMBLE_SHARDS }).map((_, si) => (
                <mesh
                  key={si}
                  ref={(el) => {
                    wallRefs.current[slot].shards[si] = el;
                  }}
                >
                  <capsuleGeometry args={[0.065, 0.22, 4, 8]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      wallRefs.current[slot].shardMats[si] = el;
                    }}
                    color={si % 2 === 0 ? BONE_LIGHT : BONE}
                    roughness={0.55}
                    transparent
                    opacity={1}
                  />
                </mesh>
              ))}
            </group>
          </group>
        );
      })}

      {/* ---- 4. Skeleton Death Bone-Scatter Pool ---- */}
      {Array.from({ length: DEATH_POOL_SIZE }).map((_, idx) => (
        <group
          key={`death-${idx}`}
          ref={(el) => {
            deathGroupRefs.current[idx] = el;
          }}
          visible={false}
        >
          {Array.from({ length: SKEL_DEATH_SHARDS }).map((__, k) => (
            <mesh
              key={k}
              ref={(el) => {
                deathShardRefs.current[idx][k] = el;
              }}
            >
              <capsuleGeometry args={[0.032, 0.12, 4, 6]} />
              <meshBasicMaterial
                ref={(el) => {
                  deathMatRefs.current[idx][k] = el;
                }}
                color={BONE_LIGHT}
                transparent
                opacity={1}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* ---- 5. Heaven Ascension Winged Skeleton Spirit Pool ---- */}
      {Array.from({ length: ASCEND_POOL_SIZE }).map((_, idx) => (
        <group
          key={`ascend-${idx}`}
          ref={(el) => {
            ascendRefs.current[idx].root = el;
          }}
          visible={false}
        >
          {/* Golden floor halo + vertical heaven sunbeam */}
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.26, 0.48, 28]} />
            <meshBasicMaterial
              ref={(el) => {
                ascendRefs.current[idx].ringMat = el;
              }}
              color="#fde047"
              transparent
              opacity={0.7}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 1.65, 0]}>
            <cylinderGeometry args={[0.34, 0.48, 3.3, 20, 1, true]} />
            <meshBasicMaterial
              ref={(el) => {
                ascendRefs.current[idx].beamMat = el;
              }}
              color="#fef08a"
              transparent
              opacity={0.25}
              depthWrite={false}
              side={DoubleSide}
              blending={AdditiveBlending}
            />
          </mesh>

          {/* Twinkling rising golden stars */}
          {[0, 1, 2, 3].map((k) => (
            <mesh
              key={k}
              ref={(el) => {
                ascendRefs.current[idx].stars[k] = el;
              }}
              scale={[0.055, 0.085, 0.055]}
            >
              <octahedronGeometry args={[1, 0]} />
              <meshBasicMaterial
                ref={(el) => {
                  ascendRefs.current[idx].starMats[k] = el;
                }}
                color="#fef9c3"
                transparent
                opacity={0.9}
                toneMapped={false}
              />
            </mesh>
          ))}

          {/* Winged skeleton angel silhouette with golden halo */}
          <group
            ref={(el) => {
              ascendRefs.current[idx].spirit = el;
            }}
            position={[0, 0.35, 0]}
          >
            {/* Golden Halo */}
            <mesh position={[0, 0.64, 0]} rotation={[Math.PI / 2 + 0.14, 0, 0]}>
              <torusGeometry args={[0.14, 0.024, 8, 24]} />
              <meshBasicMaterial
                ref={(el) => {
                  ascendRefs.current[idx].haloMat = el;
                }}
                color="#fbbf24"
                transparent
                opacity={0.95}
                toneMapped={false}
              />
            </mesh>

            {/* Cute translucent glowing skull + ribs + wispy ghost tail */}
            <mesh position={[0, 0.42, 0]}>
              <sphereGeometry args={[0.155, 16, 12]} />
              <meshStandardMaterial
                ref={(el) => {
                  ascendRefs.current[idx].spiritMats[0] = el;
                }}
                color="#fffbeb"
                emissive="#fde68a"
                emissiveIntensity={1.25}
                transparent
                opacity={0.88}
                depthWrite={false}
              />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.055, 0.43, 0.13]}>
                <sphereGeometry args={[0.032, 8, 6]} />
                <meshBasicMaterial color="#78350f" transparent opacity={0.65} />
              </mesh>
            ))}
            {/* Ribcage & outstretched joyful arms */}
            {[0.24, 0.17, 0.1].map((ry, ri) => (
              <mesh key={ri} position={[0, ry, 0]} scale={[1.1, 0.36, 0.65]}>
                <sphereGeometry args={[0.11 - ri * 0.01, 10, 8]} />
                <meshStandardMaterial
                  ref={(el) => {
                    ascendRefs.current[idx].spiritMats[1 + ri] = el;
                  }}
                  color="#fffbeb"
                  emissive="#fde68a"
                  emissiveIntensity={1.15}
                  transparent
                  opacity={0.85}
                  depthWrite={false}
                />
              </mesh>
            ))}
            {([-1, 1] as const).map((side, ai) => (
              <mesh key={side} position={[side * 0.18, 0.25, 0.02]} rotation={[0, 0, -side * 0.78]}>
                <capsuleGeometry args={[0.024, 0.14, 4, 6]} />
                <meshStandardMaterial
                  ref={(el) => {
                    ascendRefs.current[idx].spiritMats[4 + ai] = el;
                  }}
                  color="#fffbeb"
                  emissive="#fde68a"
                  emissiveIntensity={1.15}
                  transparent
                  opacity={0.85}
                  depthWrite={false}
                />
              </mesh>
            ))}
            {/* Wispy tapered spirit tail */}
            <mesh position={[0, -0.05, -0.02]} rotation={[Math.PI, 0.12, 0.14]}>
              <coneGeometry args={[0.085, 0.28, 10]} />
              <meshStandardMaterial
                ref={(el) => {
                  ascendRefs.current[idx].spiritMats[6] = el;
                }}
                color="#fffbeb"
                emissive="#fde68a"
                emissiveIntensity={1.1}
                transparent
                opacity={0.78}
                depthWrite={false}
              />
            </mesh>

            {/* Feathered Angel Wings */}
            {([-1, 1] as const).map((side, wi) => (
              <group
                key={`wing-${side}`}
                ref={(el) => {
                  if (side === -1) ascendRefs.current[idx].wingL = el;
                  else ascendRefs.current[idx].wingR = el;
                }}
                position={[side * 0.09, 0.25, -0.05]}
              >
                {[0, 1, 2].map((feather) => (
                  <mesh
                    key={feather}
                    position={[side * (0.14 + feather * 0.055), 0.06 - feather * 0.055, 0]}
                    rotation={[0, 0, side * (-1.05 - feather * 0.22)]}
                    scale={[1, 1, 0.35]}
                  >
                    <capsuleGeometry args={[0.042 - feather * 0.006, 0.18 - feather * 0.02, 4, 8]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        ascendRefs.current[idx].spiritMats[7 + wi * 3 + feather] = el;
                      }}
                      color="#ffffff"
                      emissive="#fef08a"
                      emissiveIntensity={1.3}
                      transparent
                      opacity={0.9}
                      depthWrite={false}
                    />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        </group>
      ))}
    </group>
  );
}
