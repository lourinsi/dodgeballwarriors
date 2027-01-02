import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { computeAiInput, computeHeuristicAiInput, computeTeacherAiInput, computeTeacherLabel } from '../src/engine/ai';
import { computeSlotAiInput, teamAiView } from '../src/engine/ai/teamView';
import { buildObservation, captureWorld, OBS_SIZE } from '../src/engine/ai/observation';
import { sunraySteerX } from '../src/engine/ai/teamTactics';
import {
  ballArrivalSec,
  ballXAfter,
  bestEnemyBoneWallToPop,
  blockerCoversSunray,
  boneWallGuarded,
  boneWallReads,
  enemySkeletons,
  enemySlapLane,
  enemyYarnPatch,
  godsHandPlan,
  nextSpitIn,
  pickDodgeSpot,
  plantedSwordExitDir,
  playTimeLeft,
  REQUIEM_ARMY_SKULLS,
  ritualStillPays,
  slapEscapeSpot,
  sunrayShieldedByAegis,
  sunrayWeaveTargetX,
  sunShouldHoldRayForAegis,
  sweepReachesIn,
  swordHerdX,
  shotPastGuards,
  swordThrownFrom,
  windBurnedSwords,
  windBurnsSword,
  witchShouldHoldCircle,
} from '../src/engine/ai/tactics';
import { PLAYER_MAX_X, PLAYER_MIN_X, SIMULATION_STEP_SEC, ULT_WINION_ABSORB, ULT_WINION_SHRINK_MULT } from '../src/engine/constants';
import { DEATHMATCH_OVERTIME_DURATION_SEC, DEATHMATCH_SHRINK_DURATION_SEC, godsHandPunchX } from '../src/engine/deathmatch';
import { GameSimulation } from '../src/engine/simulation';
import { leadSlotOf, skeletonWindSun } from '../src/engine/teams';
import {
  createEmptyPlayerInput,
  type FighterState,
  type GameplayMode,
  type GameState,
  type NetMatchSnapshot,
  type PlayerInput,
  type Projectile,
  type Skeleton,
  type SkeletonSourceSlot,
  type SkullMarker,
} from '../src/engine/types';
import { BOAR_MUD_PUDDLE_DURATION_SEC, BOAR_RAGE_MUD_RADIUS } from '../src/engine/warriors/constants/boar_skills';
import { CAT_LEAP_DODGE_HEAL, CAT_YARN_PATCH_DURATION_SEC, CAT_YARN_PATCH_HALF_WIDTH } from '../src/engine/warriors/constants/cat_skills';
import {
  DEMZO_DIGEST_SEC,
  HELLFIRE_GUARD_ABSORB,
  HELLFIRE_LINGER_BURN_SEC,
  HELLFIRE_LINGER_TICK_DAMAGE,
  HELLFIRE_LINGER_TICK_SEC,
  HELLFIRE_TICK_DAMAGE,
  SIPHON_HEAL,
} from '../src/engine/warriors/constants/demzo_skills';
import {
  GK_PARRY_MAX_HITS,
  GK_PARRY_SEC,
  GK_SWORD_GROUND_SEC,
  GK_SWORD_HIT_DAMAGE,
  GK_SWORD_RADIUS,
  GK_SWORD_SPEED,
  GK_SWORD_TICK_DAMAGE,
} from '../src/engine/warriors/constants/gods_knight_skills';
import { gkSwordStickZ } from '../src/engine/deathmatch';
import { quickStepDodgesShot } from '../src/engine/warriors/fastboy';
import {
  TENTACLE_SLAP_DAMAGE,
  TENTACLE_SWEEP_DAMAGE,
  TENTACLE_SWEEP_HALF_WIDTH,
  TENTACLE_SWEEP_SEC,
  TENTACLE_WHIP_APEX_SEC,
} from '../src/engine/warriors/constants/hentopius_skills';
import { BONE_WALL_HALF_WIDTH, SKULL_MAX_PER_TEAM, SKULL_TRANSITION_SEC } from '../src/engine/warriors/constants/skelly_belly_skills';
import {
  SOLAR_WIND_BURN_SIZE,
  SOLAR_WIND_RADIUS,
  SOLAR_WIND_SHRINK_MULT,
  SUNRAY_TICK_DAMAGE,
} from '../src/engine/warriors/constants/sun_skills';
import { fighterSunrayBeam, sunrayLaneBeam } from '../src/engine/warriors/sunray';
import {
  WITCH_RITUAL_CD_SPEED_MULT,
  WITCH_RITUAL_DRAIN_HP,
  WITCH_RITUAL_DRAIN_SEC,
  WITCH_RITUAL_DURATION_SEC,
  WITCH_RITUAL_FIRST_TICK_SEC,
  witchRitualEntryClock,
  witchRitualRadius,
} from '../src/engine/warriors/constants/witch_skills';
import { isWarriorId } from '../src/engine/warriors/registry';
import { applyReflectTint, REFLECT_PALETTES, shouldShowParrierBadge } from '../src/scene/reflectVisuals';
import { SkeletonBallVisualTracker } from '../src/scene/skeletonBallVisuals';

/**
 * One check per bug fixed in the 2026-12 audit of the engine and the AI, each on the smallest setup that
 * showed it. (Net, input and screen flow: online.test.ts.)
 */

const DT = SIMULATION_STEP_SEC;
const IDLE = createEmptyPlayerInput();
type Check = readonly [name: string, run: () => void];
type Lineup = readonly [string, string] | readonly [string, string, string, string];

/** Private members these checks set up a moment with, or call on their own */
interface SimPrivates {
  spawnSkeleton(owner: number, x: number, z: number, source: SkeletonSourceSlot, revived: boolean, ball: number): Skeleton;
  spawnSkullMarker(owner: number, x: number, z: number): SkullMarker | null;
  aegisParryProjectile(proj: Projectile, by: FighterState): void;
  flickProjectile(proj: Projectile, by: FighterState): void;
  rageParryProjectile(proj: Projectile, by: FighterState): void;
  setProjectileOwner(proj: Projectile, by: FighterState): void;
}
const privates = (sim: GameSimulation): SimPrivates => sim as unknown as SimPrivates;

/** Whoever can send a Hellfire column back, and how */
const SENDS_FIRE_BACK = [
  ['hentopius', 'flickProjectile'],
  ['gods_knight', 'aegisParryProjectile'],
  ['boar', 'rageParryProjectile'],
] as const;

function rig(lineup: Lineup, mode: GameplayMode = 'classic', deathmatch = false) {
  const ids = [...lineup] as unknown as ConstructorParameters<typeof GameSimulation>[0];
  const sim = new GameSimulation(ids, { seed: 3, deathmatch });
  sim.reset(ids, 'playing', mode, deathmatch);
  sim.drainEvents();
  const state = sim.getState() as GameState;
  return { sim, state, f: state.fighters };
}

function step(sim: GameSimulation, inputs: Readonly<Record<number, PlayerInput>> = {}): void {
  sim.stepWithInputs(sim.getState().fighters.map((_, slot) => inputs[slot] ?? IDLE), DT);
}

/** What the other peer makes of this match's snapshot once it has crossed the wire as JSON */
function overTheWire(sim: GameSimulation): GameSimulation {
  const snapshot = JSON.parse(JSON.stringify(sim.exportSnapshot())) as NetMatchSnapshot;
  const peer = new GameSimulation(snapshot.fighters.map((f) => f.warriorId) as [string, string]);
  peer.applySnapshot(snapshot);
  return peer;
}

/** `thrower`'s plain ball, `gap` short of `target` on their lane, flying at them */
function ballAt(sim: GameSimulation, thrower: FighterState, target: FighterState, gap: number, speed: number): Projectile {
  const ball = sim.spawnStandardAttack(thrower);
  const dir = Math.sign(target.z - thrower.z);
  Object.assign(ball, { x: target.x, z: target.z - dir * gap, vx: 0, vz: dir * speed, homingPhase: undefined });
  return ball;
}

/** Into Deathmatch overtime: the tick it starts on, with the court about to close in */
function startOvertime(sim: GameSimulation): void {
  (sim.getState() as GameState).timeRemaining = DT / 2;
  step(sim);
  assert.equal(sim.isDeathmatchActive(), true, 'Overtime is on');
}

const close = (got: number, want: number, label: string): void =>
  assert.ok(Math.abs(got - want) < 1e-9, `${label}: ${got}, not ${want}`);

/** `gk`'s Sacred Sword, thrown right now */
const throwSwordOf = (sim: GameSimulation, gk: FighterState): Projectile =>
  sim.spawnProjectile(gk, {
    visualType: 'gk_sword',
    speed: GK_SWORD_SPEED,
    radius: GK_SWORD_RADIUS,
    damage: GK_SWORD_HIT_DAMAGE,
    pierce: true,
    isSword: true,
    remainingPlants: 1,
    winionTough: true,
    offsetX: 0,
  });

/** God's Knight against `foe`, nothing of theirs ready */
function swordRig(foe: 'sun' | 'witch') {
  const { sim, state, f } = rig(['gods_knight', foe]);
  for (const fighter of f) fighter.attackTimer = fighter.qCooldown = fighter.wCooldown = fighter.ultCooldown = 99;
  return { sim, state, gk: f[0], foe: f[1] };
}

/** A Witch just in her new Ritual Circle, and how many ticks go by until its next drain (null: none within `max` s) */
function ritualRig() {
  const { sim, f } = rig(['witch', 'cat']);
  const witch = f[0];
  witch.ultCooldown = 0;
  assert.equal(sim.castWitchRitual(witch), true);
  const cx = witch.witchRitualX;
  const wait = (sec: number): number => {
    const hp = witch.hp;
    for (let t = DT; t < sec - 1e-6; t += DT) step(sim);
    step(sim);
    return hp - witch.hp;
  };
  const drainIn = (max = WITCH_RITUAL_DURATION_SEC): number | null => {
    const hp = witch.hp;
    for (let k = 1; k * DT < max; k++) {
      step(sim);
      if (witch.hp === hp) continue;
      assert.equal(hp - witch.hp, WITCH_RITUAL_DRAIN_HP, 'One drain at a time');
      return k * DT;
    }
    return null;
  };
  return { witch, wait, drainIn, goIn: () => (witch.x = cx), goOut: () => (witch.x = cx + witchRitualRadius() + 0.6) };
}

export const SIM_REGRESSIONS: readonly Check[] = [
  [
    'Ritual doubles each allied Mr. Eyeball timer when Witch or that guard is inside, without stacking',
    () => {
      const { sim, state, f } = rig(['witch', 'witch']);
      const [witch, enemy] = f;
      witch.ultCooldown = 0;
      assert.ok(sim.castWitchRitual(witch));
      assert.ok(sim.summonWinion(witch) && sim.summonWinion(witch) && sim.summonWinion(enemy));
      const guards = state.winions.filter((w) => w.active);
      const [inside, outside, foe] = guards;
      const center = witch.witchRitualX;
      const edge = center + witchRitualRadius() + 0.5;
      inside.x = foe.x = center;
      outside.x = edge;
      for (const w of guards) {
        w.z = witch.witchRitualZ;
        w.attackTimer = 1;
      }
      const check = (x: number, speeds: number[]) => {
        witch.x = x;
        const before = guards.map((w) => w.attackTimer);
        step(sim);
        guards.forEach((w, i) => {
          close(w.attackTimer, before[i] - DT * speeds[i], 'Ritual firing clock');
          close(nextSpitIn(w, f), w.attackTimer / speeds[i], 'AI prediction');
        });
      };
      const boost = WITCH_RITUAL_CD_SPEED_MULT;
      check(center, [boost, boost, 1]);
      check(edge, [boost, 1, 1]);
      check(center, [boost, boost, 1]);
      witch.witchRitualActive = false;
      check(center, [1, 1, 1]);
    },
  ],
  [
    'every step into the Ritual Circle burns on the first ritual tick, and hopping over its edge never puts one off',
    () => {
      const near = (got: number | null, want: number, label: string) =>
        assert.ok(got !== null && Math.abs(got - want) <= DT + 1e-6, `${label}: ${got}, not ${want}`);
      const { witch, wait, drainIn, goIn, goOut } = ritualRig();
      near(drainIn(), WITCH_RITUAL_FIRST_TICK_SEC, 'The cast');
      near(drainIn(), WITCH_RITUAL_DRAIN_SEC, 'Staying in');
      goOut();
      assert.equal(wait(0.3), 0, 'Nothing outside');
      goIn();
      near(drainIn(), WITCH_RITUAL_FIRST_TICK_SEC, 'Back in');
      assert.ok(witch.witchRitualActive);

      // Out again just before each tick: the next step in finds it as close as it was
      const hopper = ritualRig();
      const stay = WITCH_RITUAL_FIRST_TICK_SEC * 0.6;
      let burned = 0;
      for (let hop = 0; hop < 4; hop++) {
        burned += hopper.wait(stay);
        hopper.goOut();
        assert.equal(hopper.wait(0.05), 0, 'Nothing outside');
        hopper.goIn();
      }
      assert.equal(burned, 2 * WITCH_RITUAL_DRAIN_HP, 'Two hops a burn, however short each stay');
    },
  ],
  [
    'a snapshot from the first tick of overtime: the court has yet to shrink',
    () => {
      const { sim } = rig(['boar', 'cat'], 'classic', true);
      startOvertime(sim);
      for (let k = 0; k < 3; k++) {
        const guest = overTheWire(sim);
        assert.equal(guest.getDeathmatchShrinkProgress(), sim.getDeathmatchShrinkProgress(), 'Same shrink progress');
        assert.equal(guest.getCourt().halfWidth, sim.getCourt().halfWidth, 'Same court');
        step(sim);
      }
    },
  ],
  [
    'the closing court takes everything on its floor in with it',
    () => {
      const { sim, state, f } = rig(['witch', 'cat', 'skelly_belly', 'gods_knight'], 'classic', true);
      const [witch, cat, skelly, gk] = f;
      const wide = sim.getCourt();
      startOvertime(sim);
      witch.x = wide.playerMaxX;
      skelly.x = wide.playerMinX;
      assert.equal(sim.castWitchRitual(witch), true);
      cat.yarnPatchX = -(wide.halfWidth - CAT_YARN_PATCH_HALF_WIDTH);
      cat.yarnPatchZ = wide.p1BaselineZ;
      cat.yarnPatchTimer = 3;
      state.quickStepWaves.push({ ownerTeam: 0, x: wide.playerMaxX, z: wide.p1BaselineZ, landTick: state.tick, age: 0, radius: 0 });
      const ritual = wide.playerMaxX - witch.witchRitualX;
      let hands = 0;
      let waves = 0;
      sim.startGodsHand(gk);
      for (let k = 0; k * DT < DEATHMATCH_SHRINK_DURATION_SEC + 0.1; k++) {
        step(sim);
        const court = sim.getCourt();
        const inside = (what: string, x: number, maxX: number, z: number) => {
          assert.ok(Math.abs(x) <= maxX + 1e-9, `${what} past the side wall: ${x} of ${maxX}`);
          assert.ok(Math.abs(z) <= court.p1BaselineZ + 1e-9, `${what} past the baseline: ${z}`);
        };
        assert.equal(witch.witchRitualActive, true);
        inside('Ritual', witch.witchRitualX, court.playerMaxX - ritual, witch.witchRitualZ);
        if (cat.yarnPatchTimer > 0) {
          inside('Yarn Patch', cat.yarnPatchX, court.halfWidth - CAT_YARN_PATCH_HALF_WIDTH, cat.yarnPatchZ);
        }
        for (const wave of state.quickStepWaves) {
          inside('Quick Step wave', wave.x, court.playerMaxX, wave.z);
          waves += 1;
        }
        for (const hand of sim.skillEntities.getEntities()) {
          if (hand.skillId !== 'gods_hand' || hand.state !== 'startup') continue;
          const edge = Number(hand.data.edge ?? 0);
          assert.notEqual(edge, 0, 'A punch at the edge');
          assert.ok(Math.abs(hand.position.x - edge * godsHandPunchX(court)) < 1e-9, "God's Hand still punches at the edge");
          hands += 1;
        }
      }
      assert.equal(sim.getDeathmatchShrinkProgress(), 1);
      assert.ok(hands > 5 && waves > 5, `Checked ${hands} God's Hand and ${waves} wave ticks`);
    },
  ],
  [
    'Flick stays armed under a beam that a guard cuts short of him',
    () => {
      const { sim, f } = rig(['hentopius', 'sun']);
      const [hen, sun] = f;
      Object.assign(sun, { sunrayTimer: 1, sunrayX: hen.x, sunrayWallId: 0, sunrayWinionId: 0 });
      assert.equal(sim.flickThreatImminent(hen), true, 'A beam on him');
      Object.assign(sun, { sunrayWallId: 99, sunrayWallDistance: 3 });
      assert.equal(sim.flickThreatImminent(hen), false, 'A Bone Wall stops it');
    },
  ],
  [
    'a Flicked Hellfire column flies home live: it burns whoever threw it and their side, and leaves past their back wall',
    () => {
      const { sim, state, f } = rig(['demzo', 'hentopius', 'skelly_belly', 'boar']);
      const [demzo, hen, skelly, boar] = f;
      demzo.x = 1.6;
      skelly.x = 2.4;
      hen.x = boar.x = -4;
      demzo.ultCooldown = 0;
      step(sim, { 0: { ...IDLE, ult: true } });
      const [col, ...others] = state.projectiles.filter((p) => p.ownerTeam === 0);
      for (const other of others) sim.removeProjectile(other);
      Object.assign(col, { spreadLane: undefined, x: 2, z: 0, vx: 0 });
      privates(sim).flickProjectile(col, hen);
      Object.assign(col, { x: 2, vx: 0 });
      const skel = privates(sim).spawnSkeleton(skelly.id, 2, 2, 'q', false, 0);
      const hp = [demzo.hp, skelly.hp];
      const dealt = hen.damageDealt;
      let z = col.z;
      for (let k = 0; k < 400 && state.projectiles.includes(col); k++) {
        z = col.z;
        step(sim);
      }
      const lost = [hp[0] - demzo.hp, hp[1] - skelly.hp];
      assert.ok(Math.min(...lost) >= 2 * HELLFIRE_TICK_DAMAGE, `Both burned for as long as it passed over them (${lost})`);
      assert.equal(hen.damageDealt - dealt, lost[0] + lost[1], 'All of it dealt by Hentopius');
      assert.equal(skel.active, false, 'A Skeleton of theirs in its way died');
      assert.ok(z > sim.getCourt().halfLength, `It left past their back wall, not on the first body it met (z ${z})`);
      assert.equal(demzo.hellfireBurnOwnerTeam, hen.id, 'Out of it, Demzo burns on for Hentopius');
      assert.ok(demzo.hellfireBurnTimer > 0, '...as after any column');
    },
  ],
  [
    "a Hellfire sent back is the sender's own: it burns Demzo's side tick for tick as one they threw themselves",
    () => {
      for (const [by, sendBack] of SENDS_FIRE_BACK) {
        for (const mate of ['cat', 'fastboy', 'sun', 'witch', 'skelly_belly', 'gods_knight', 'boar', 'hentopius'] as const) {
          /** What it did to everyone, and to all they have up, after each tick; `own`: one the sender threw, on the same path */
          const pass = (own: boolean): { log: string[]; lost: number } => {
            const { sim, state, f } = rig([by, 'demzo', 'demzo', mate], 'standard');
            const [sender, demzo, ally, partner] = f;
            demzo.ultCooldown = ally.ultCooldown = 0;
            // Hold Demzo's Soul Siphon so this burn-through parity check lets the column cross him un-siphoned
            demzo.wCooldown = 99;
            step(sim, { 1: { ...IDLE, ult: true }, 2: { ...IDLE, ult: true } });
            const middle = (team: number) => state.projectiles.find((p) => p.spreadLane === 0 && p.ownerTeam === team)!;
            const [thrown, theirOwn] = [middle(1), middle(0)];
            for (const p of state.projectiles.filter((x) => x !== thrown && x !== theirOwn)) sim.removeProjectile(p);
            sender.x = -1;
            ally.x = 4.5;
            Object.assign(thrown, { x: sender.x, z: 0 });
            privates(sim)[sendBack](thrown, sender);
            const col = own ? theirOwn : thrown;
            if (own) {
              // (only its flight: what it does is its own)
              const { x, z, vx, vz, radius, halfWidth, noWallBounce, flickBounces } = thrown;
              Object.assign(theirOwn, { x, z, vx, vz, radius, halfWidth, noWallBounce, flickBounces, spreadLane: undefined });
              privates(sim).setProjectileOwner(theirOwn, sender);
            }
            sim.removeProjectile(own ? thrown : theirOwn);
            // Demzo stands where it comes down, their teammate beside them
            demzo.x = thrown.x + (thrown.vx * (demzo.z - thrown.z)) / thrown.vz;
            partner.x = demzo.x - Math.sign(demzo.x) * 0.9;
            const log: string[] = [];
            for (let k = 0, after = 0; k < 900 && after < (HELLFIRE_LINGER_BURN_SEC + 0.5) / DT; k++) {
              if (!state.projectiles.includes(col)) after += 1;
              step(sim);
              log.push(
                JSON.stringify([
                  f.map((x) => [x.hp, x.inHellfire, x.hellfireBurnTimer, x.hellfireBurnOwnerTeam, x.hideArmor, x.damageDealt]),
                  state.boneWalls.map((w) => [w.active, w.hitsLeft, w.hellfireBurnTimer]),
                  [...state.winions, ...state.skeletons].map((x) => [x.active, x.hp]),
                  [col.x, col.z, col.halfWidth, col.radius],
                ]),
              );
            }
            return { log, lost: demzo.maxHp - demzo.hp };
          };
          const [back, own] = [pass(false), pass(true)];
          const at = back.log.findIndex((tick, k) => tick !== own.log[k]);
          assert.equal(at, -1, `${sendBack} at Demzo and ${mate}: not the same from tick ${at} on`);
          if (mate === 'cat') assert.ok(back.lost > 2 * HELLFIRE_TICK_DAMAGE, `${sendBack}: Demzo burns (${back.lost})`);
        }
      }
    },
  ],
  [
    "a God's Hand that knocks someone out in a 2v2 leaves no throw or stun on them",
    () => {
      const { sim, f } = rig(['gods_knight', 'witch', 'boar', 'cat']);
      const [gk, witch, , cat] = f;
      cat.x = -4;
      witch.x = gk.x = sim.getCourt().playerMaxX;
      witch.hp = 1;
      sim.startGodsHand(gk);
      for (let k = 0; k < 120 && witch.hp > 0; k++) {
        witch.x = sim.getCourt().playerMaxX;
        step(sim);
      }
      assert.equal(witch.hp, 0, 'Knocked out');
      assert.equal(witch.knockbackTimer, 0, 'Not thrown');
      assert.equal(sim.getState().status, 'playing', 'Her teammate fights on');
    },
  ],
  [
    'a Sacred Sword sent back hits in full again, however it was worn down',
    () => {
      for (const by of ['aegisParryProjectile', 'flickProjectile'] as const) {
        const { sim, state, f } = rig(['gods_knight', by === 'flickProjectile' ? 'hentopius' : 'gods_knight']);
        f[0].qCooldown = 0;
        step(sim, { 0: { ...IDLE, q: true } });
        const sword = state.projectiles.find((p) => p.isSword);
        assert.ok(sword, 'Sword thrown');
        sword.damage = GK_SWORD_TICK_DAMAGE;
        privates(sim)[by](sword, f[1]);
        assert.equal(sword.damage, GK_SWORD_HIT_DAMAGE, by);
      }
    },
  ],
  [
    'a Sacred Sword keeps its damage but shrinks on a Mr. Eyeball, on a Bone Wall and in a Solar Wind, which burns it up',
    () => {
      const thrown = (foe: 'witch' | 'skelly_belly' | 'sun') => {
        const { sim, state, f } = rig(['gods_knight', foe]);
        for (const fighter of f) fighter.attackTimer = 99;
        f[0].x = f[1].x = 0;
        const sword = sim.spawnProjectile(f[0], {
          visualType: 'gk_sword',
          speed: GK_SWORD_SPEED,
          radius: GK_SWORD_RADIUS,
          damage: GK_SWORD_HIT_DAMAGE,
          pierce: true,
          isSword: true,
          remainingPlants: 1,
          winionTough: true,
        });
        return { sim, state, foe: f[1], sword };
      };
      const small = GK_SWORD_RADIUS * ULT_WINION_SHRINK_MULT;

      const eyeball = thrown('witch');
      assert.equal(eyeball.sword.radius, GK_SWORD_RADIUS, 'Full size as it leaves the hand');
      eyeball.sim.summonWinion(eyeball.foe);
      const winion = eyeball.state.winions.find((w) => w.active);
      assert.ok(winion, 'A Mr. Eyeball stands');
      winion.x = eyeball.sword.x;
      for (let k = 0; k < 120 && winion.active; k++) step(eyeball.sim);
      assert.equal(winion.active, false, 'Mr. Eyeball cut down');
      assert.ok(eyeball.state.projectiles.includes(eyeball.sword), 'The sword flies on');
      close(eyeball.sword.radius, small, 'Smaller past a Mr. Eyeball');
      assert.equal(eyeball.sword.damage, GK_SWORD_HIT_DAMAGE, 'At full damage');

      for (const breaks of [false, true]) {
        const label = breaks ? 'Breaking the 2-hit wall' : 'Stuck in a 3-hit wall';
        const { sim, state, foe, sword } = thrown('skelly_belly');
        sim.summonBoneWall(foe);
        const wall = state.boneWalls.find((w) => w.active);
        assert.ok(wall, 'A Bone Wall stands');
        wall.x = sword.x;
        wall.hitsLeft = breaks ? 2 : 3;
        const before = wall.hitsLeft;
        for (let k = 0; k < 120 && wall.active && wall.hitsLeft === before; k++) step(sim);
        assert.equal(sword.stuckWallId !== undefined, !breaks, label);
        close(sword.radius, small, `${label}: smaller`);
        assert.equal(sword.damage, GK_SWORD_HIT_DAMAGE, `${label}: at full damage`);
      }

      const wind = thrown('sun');
      wind.foe.sunWindArmed = true;
      wind.sword.x = wind.foe.x + 0.5;
      let last = wind.sword.radius;
      let shrinks = 0;
      for (let k = 0; k < 240 && wind.state.projectiles.includes(wind.sword); k++) {
        step(wind.sim);
        if (wind.sword.radius === last) continue;
        close(wind.sword.radius, last * SOLAR_WIND_SHRINK_MULT, 'One shrink step at a time');
        last = wind.sword.radius;
        shrinks += 1;
      }
      assert.equal(
        shrinks,
        Math.floor(Math.log(SOLAR_WIND_BURN_SIZE / GK_SWORD_RADIUS) / Math.log(SOLAR_WIND_SHRINK_MULT)) + 1,
        'Burned up on the step that leaves it under the burn size',
      );
      assert.ok(!wind.state.projectiles.includes(wind.sword) && last < SOLAR_WIND_BURN_SIZE, 'Burned up');
    },
  ],
  [
    'a borrowed Quick Step slips the grip of the skeletons on them, and none dies',
    () => {
      const { sim, f } = rig(['fastboy', 'skelly_belly', 'witch', 'boar']);
      const [fastboy, skelly, ally] = f;
      fastboy.x = -4;
      ally.x = 1.5;
      for (const fighter of f) fighter.attackTimer = 99;
      const skel = privates(sim).spawnSkeleton(skelly.id, ally.x + 0.8, ally.z - 0.8, 'q', false, 0);
      for (let k = 0; k < 60 && !skel.latched; k++) step(sim);
      assert.equal(skel.latched, true, 'Latched on');
      fastboy.speedOfSoundTimer = 2;
      ally.sosAllyQuickStepCooldown = 0;
      // Its own sword swing sets the blink off, which lands just inside the reach it holds on within
      const fromX = ally.x;
      for (let k = 0; k < 30 && ally.x === fromX; k++) step(sim);
      assert.notEqual(ally.x, fromX, 'Blinked');
      assert.deepEqual([skel.active, skel.latched], [true, false], 'Alive, and let go');
    },
  ],
  [
    'a dodge a Cat Leap was healed for is not healed again on the other peer',
    () => {
      const { sim, f } = rig(['cat', 'sun']);
      const [cat, sun] = f;
      sim.startJump(cat, 2);
      cat.hp = 40;
      Object.assign(sun, { sunrayTimer: 1.5, sunrayX: cat.x });
      for (let k = 0; k < 20 && cat.hp === 40; k++) step(sim);
      assert.ok(cat.hp > 40, 'Healed for the dodge');
      const guest = overTheWire(sim);
      for (let k = 0; k < 20; k++) {
        step(sim);
        step(guest);
      }
      assert.equal(guest.getFighterById(0).hp, cat.hp, 'Same HP on both');
    },
  ],
  [
    'an open-ended skill crosses the wire still open-ended',
    () => {
      const { sim, f } = rig(['gods_knight', 'boar']);
      const shield = sim.spawnDivineAegis(f[0]);
      assert.equal(shield.duration, Infinity);
      const guest = overTheWire(sim);
      for (let k = 0; k < 30; k++) step(guest);
      const copy = guest.skillEntities.findActiveByOwnerAndSkill(0, 'divine_aegis');
      assert.equal(copy?.duration, Infinity, 'Still up, with no end');
    },
  ],
  [
    'a ball ricocheting off the wall inside a Solar Wind is bent away from that wall',
    () => {
      const { sim, state, f } = rig(['sun', 'boar']);
      const [sun, boar] = f;
      const { playerMaxX, halfWidth } = sim.getCourt();
      sun.x = playerMaxX;
      sun.sunWindArmed = true;
      const ball = ballAt(sim, boar, sun, SOLAR_WIND_RADIUS - 0.4, 8);
      Object.assign(ball, { x: halfWidth - 0.6, vx: 6, flickBounces: 5 });
      for (let k = 0; k < 60 && ball.vx >= 0; k++) step(sim);
      const off = ball.vx;
      assert.ok(off < 0 && ball.windSide !== undefined, 'Off the wall, still in the wind');
      for (let k = 0; k < 15; k++) step(sim);
      assert.ok(state.projectiles.includes(ball) && ball.vx < off, `Bent further away from it: ${off} to ${ball.vx}`);
    },
  ],
  [
    'inherited object keys are no warriors',
    () => {
      for (const id of ['constructor', 'toString', '__proto__']) assert.equal(isWarriorId(id), false, id);
      assert.equal(isWarriorId('boar'), true);
    },
  ],
  [
    'a 2v2 shows P1, and P2 beside them once P1 is down',
    () => {
      const down = (...slots: number[]) => (slot: number) => slots.includes(slot);
      assert.equal(leadSlotOf(['p1', 'ai', 'p2', 'ai'], 0, down()), 0);
      assert.equal(leadSlotOf(['p1', 'ai', 'p2', 'ai'], 0, down(0)), 2);
      assert.equal(leadSlotOf(['p1', 'ai', 'p2', 'ai'], 0, down(0, 2)), 0);
      assert.equal(leadSlotOf(['p1', 'ai', 'ai', 'ai'], 0, down(0)), 0);
      assert.equal(leadSlotOf(['ai', 'p2', 'ai', 'ai'], 1, down()), 1);
      assert.equal(leadSlotOf(['ai', 'p2', 'ai', 'ai'], 0, down()), null);
    },
  ],
  [
    'a shot that survives a Mr. Eyeball flies straight on through it, wherever it was struck, and the last one stops it',
    () => {
      const shots = [
        {
          name: 'Sacred Sword',
          from: 'gods_knight',
          stoppedBy: ULT_WINION_ABSORB,
          opts: { visualType: 'gk_sword', radius: GK_SWORD_RADIUS, speed: GK_SWORD_SPEED, isSword: true, remainingPlants: 1, winionTough: true },
        },
        {
          name: 'raging boulder',
          from: 'boar',
          stoppedBy: ULT_WINION_ABSORB,
          opts: { radius: BOAR_RAGE_MUD_RADIUS, isUltimate: true, rageMud: true, leavesMud: true },
        },
        {
          name: 'Hellfire',
          from: 'demzo',
          stoppedBy: HELLFIRE_GUARD_ABSORB,
          opts: { visualType: 'demzo_hellfire', isUltimate: true, isSpecial: true, pierce: true },
        },
      ] as const;
      for (const { name, from, stoppedBy, opts } of shots) {
        for (const aimX of [0, 1.5]) {
          for (const off of [-0.2, 0, 0.2]) {
            const label = `${name} aimed at ${aimX}, ${off} off the Mr. Eyeballs`;
            const { sim, state, f } = rig([from, 'witch']);
            for (const fighter of f) fighter.attackTimer = 99;
            f[0].x = 0;
            f[1].x = -4;
            for (let k = 0; k < stoppedBy; k++) assert.equal(sim.summonWinion(f[1]), true);
            state.projectiles.length = 0;
            const shot = sim.spawnProjectile(f[0], { damage: 10, offsetX: 0, aimX, ...opts });
            const { vx, vz } = shot;
            const eyeballs = state.winions.filter((w) => w.active);
            // In its way one after the other, well apart
            eyeballs.forEach((w, k) => {
              w.attackTimer = 99;
              w.z = -Math.sign(f[0].z) * (1 + 1.2 * k);
              w.x = ballXAfter(shot, (w.z - shot.z) / vz) + off;
            });
            for (let k = 0; k < stoppedBy; k++) {
              for (let t = 0; t < 300 && eyeballs[k].active; t++) step(sim);
              assert.equal(eyeballs[k].active, false, `${label}: Mr. Eyeball ${k + 1} dies`);
              const last = k + 1 === stoppedBy;
              assert.equal(state.projectiles.includes(shot), !last, `${label}: ${last ? 'stopped by' : 'through'} Mr. Eyeball ${k + 1}`);
              if (last) break;
              close(shot.vx, vx, `${label}: sideways speed`);
              close(shot.vz, vz, `${label}: forward speed`);
            }
            assert.equal(state.mudPuddles.length > 0, name === 'raging boulder', `${label}: mud where it was stopped`);
          }
        }
      }
    },
  ],
  [
    'Tentacle Slap thrust (1 hit) + sweep (1 hit) breaks a 2-hit Bone Wall in one cast (while still halting short of Skelly), and an unblocked sweep crossing a wall deals 1 hit',
    () => {
      // 1. Direct slap into a fresh 2-hit Bone Wall: thrust chips 2->1, halted sweep finishes 1->0, Skelly takes 0 dmg
      {
        const { sim, state, f } = rig(['hentopius', 'skelly_belly']);
        const [hen, skelly] = f;
        for (const fighter of f) fighter.attackTimer = 99;
        hen.x = 0;
        skelly.x = 0;
        hen.ultCooldown = 0;
        assert.equal(sim.summonBoneWall(skelly), true);
        const wall = state.boneWalls.find((w) => w.active)!;
        assert.equal(wall.hitsLeft, 2);
        const hp0 = skelly.hp;
        step(sim, { 0: { ...IDLE, ult: true } });
        const slap = sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap')!;
        assert.ok(slap);
        // Step until thrust halts on the wall -> wall dropped 2 -> 1
        for (let i = 0; i < 60 && slap.state === 'extending'; i++) step(sim);
        assert.equal(slap.state, 'sweeping', 'Halted thrust transitions to sweeping');
        assert.equal(wall.hitsLeft, 1, 'Thrust alone deals 1 hit (2 -> 1)');
        assert.equal(wall.active, true, 'Wall survives the thrust before the sweep lands');
        // Continue sweeping -> sweep lands the 2nd hit and destroys the 2-hit Bone Wall
        for (let i = 0; i < 40 && wall.active; i++) step(sim);
        assert.equal(wall.active, false, 'Sweep deals the 2nd hit and breaks the 2-hit Bone Wall');
        assert.equal(wall.hitsLeft, 0);
        // Finish the slap: Skelly behind the wall takes 0 damage
        for (let i = 0; i < 90 && sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap'); i++) step(sim);
        assert.equal(skelly.hp, hp0, 'Skelly behind the wall still takes 0 damage from the halted slap');
      }

      // 2. Direct slap into a 3-hit wall leaves exactly 1 hit (1 thrust + 1 sweep = 2, never multi-hits in sweep)
      {
        const { sim, state, f } = rig(['hentopius', 'skelly_belly']);
        const [hen, skelly] = f;
        for (const fighter of f) fighter.attackTimer = 99;
        hen.x = 0;
        skelly.x = 0;
        hen.ultCooldown = 0;
        assert.equal(sim.summonBoneWall(skelly), true);
        const wall = state.boneWalls.find((w) => w.active)!;
        wall.hitsLeft = 3;
        wall.maxHits = 3;
        step(sim, { 0: { ...IDLE, ult: true } });
        for (let i = 0; i < 150 && sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap'); i++) step(sim);
        assert.equal(wall.active, true, '3-hit wall survives thrust + sweep');
        assert.equal(wall.hitsLeft, 1, 'Exactly 2 hits taken (1 thrust + 1 sweep)');
      }

      // 3. Unblocked thrust beside a 2-hit Bone Wall whose sweep crosses the wall deals 1 hit (2 -> 1)
      {
        const { sim, state, f } = rig(['hentopius', 'skelly_belly']);
        const [hen, skelly] = f;
        for (const fighter of f) fighter.attackTimer = 99;
        skelly.x = 0;
        assert.equal(sim.summonBoneWall(skelly), true);
        const wall = state.boneWalls.find((w) => w.active)!;
        // Stand just clear of the wall's thrust lane (wall halfWidth 1.25 + thrust halfWidth 0.85 = 2.10),
        // then sweep toward Skelly at x = 0 across the wall
        hen.x = 2.35;
        hen.ultCooldown = 0;
        step(sim, { 0: { ...IDLE, ult: true } });
        for (let i = 0; i < 150 && sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap'); i++) step(sim);
        assert.equal(wall.active, true, 'Sweep alone only deals 1 hit to a 2-hit wall');
        assert.equal(wall.hitsLeft, 1, 'Unblocked sweep crossing a Bone Wall removes 1 hit');
      }
    },
  ],
  [
    '2-hit Bone Wall vs Hellfire (2 ticks, 2 shrinks, slow crawl until break or extinguish), Fused Orb (worth 2, reduced), and Sunray (2 ticks, no reduction)',
    () => {
      // 1. Fresh Hellfire vs 2-hit Bone Wall: crawls very slowly while stuck, ticks twice, shrinks twice (0.81x), then pushes through at full speed
      {
        const { sim, state, f } = rig(['skelly_belly', 'demzo']);
        const [skelly, demzo] = f;
        for (const fighter of f) fighter.attackTimer = 99;
        skelly.x = 0;
        demzo.x = 0;
        assert.equal(sim.summonBoneWall(skelly), true);
        const wall = state.boneWalls.find((w) => w.active)!;
        assert.equal(wall.hitsLeft, 2, 'Fresh Bone Wall has 2 hits');
        skelly.x = sim.getCourt().playerMaxX;
        const fire = sim.spawnProjectile(demzo, {
          spawnX: wall.x,
          spawnZ: wall.z - 2.0,
          vx: 0,
          speed: 2.0,
          radius: 1.26,
          halfWidth: 0.45,
          damage: 5,
          damageType: 'burn',
          visualType: 'demzo_hellfire',
          burnShared: true,
          isUltimate: true,
          isSpecial: true,
        });
        const startRadius = fire.radius;
        const startHalfW = fire.halfWidth!;
        // Advance until first tick chips the wall to 1 hit
        for (let i = 0; i < 60 && wall.hitsLeft === 2; i++) step(sim);
        assert.equal(wall.hitsLeft, 1, 'Tick 1 chips wall 2 -> 1');
        assert.equal(wall.active, true, 'Wall survives tick 1');
        assert.equal(fire.winionsDestroyed, 1, 'Hellfire counted 1 guard hit');
        close(fire.radius, startRadius * 0.9, 'Shrunk once on tick 1');
        close(fire.halfWidth!, startHalfW * 0.9, 'Half-width shrunk once on tick 1');
        assert.equal(fire.damage, 5, 'Hellfire damage never reduced');
        // While stuck against the surviving wall, measure movement per tick (must crawl very slowly: ~0.1x)
        const zBeforeCrawl = fire.z;
        let crawlTicks = 0;
        for (let i = 0; i < 30 && wall.active; i++) {
          step(sim);
          if (wall.active) crawlTicks++;
        }
        const zAfterBreak = fire.z;
        assert.equal(wall.active, false, 'Tick 2 breaks the 2-hit wall');
        assert.equal(state.projectiles.includes(fire), true, 'Fresh Hellfire survives and pushes through');
        assert.equal(fire.winionsDestroyed, 2, 'Hellfire counted 2 guard hits');
        close(fire.radius, startRadius * 0.81, 'Shrunk twice (0.81x) before pushing through');
        close(fire.halfWidth!, startHalfW * 0.81, 'Half-width shrunk twice (0.81x)');
        assert.ok(crawlTicks >= 10, `Stuck crawling for ~0.25s between ticks (${crawlTicks} ticks)`);
        const avgCrawlSpeed = (zAfterBreak - zBeforeCrawl) / (crawlTicks * (1 / 60));
        assert.ok(avgCrawlSpeed < 0.6, `Crawls very slowly against wall (${avgCrawlSpeed.toFixed(2)} u/s << 2.0 u/s)`);
        // Resumes full speed once wall is broken (wait out the wall-break hitstop freeze first)
        for (let i = 0; i < 6 && state.hitstopTimer > 0; i++) step(sim);
        const zFree0 = fire.z;
        step(sim);
        close((fire.z - zFree0) * 60, 2.0, 'Resumes full 2.0 u/s speed after breaking wall');
      }

      // 2. Pre-weakened Hellfire (winionsDestroyed = 1) vs 2-hit Bone Wall: ticks twice, breaks wall AND extinguishes itself!
      {
        const { sim, state, f } = rig(['skelly_belly', 'demzo']);
        const [skelly, demzo] = f;
        for (const fighter of f) fighter.attackTimer = 99;
        skelly.x = 0;
        demzo.x = 0;
        assert.equal(sim.summonBoneWall(skelly), true);
        const wall = state.boneWalls.find((w) => w.active)!;
        skelly.x = sim.getCourt().playerMaxX;
        const fire = sim.spawnProjectile(demzo, {
          spawnX: wall.x,
          spawnZ: wall.z - 2.0,
          vx: 0,
          speed: 2.0,
          radius: 1.26,
          halfWidth: 0.45,
          damage: 5,
          damageType: 'burn',
          visualType: 'demzo_hellfire',
          burnShared: true,
          isUltimate: true,
          isSpecial: true,
        });
        fire.winionsDestroyed = 1;
        // AI reads it as extinguished (guarded) and shotPastGuards returns null
        assert.equal(boneWallGuarded(state, skelly.team, [fire]).has(fire), true, 'AI knows weakened Hellfire extinguishes on 2-hit wall');
        assert.equal(shotPastGuards(state, skelly.team, fire), null, 'AI shotPastGuards returns null for extinguishing Hellfire');
        for (let i = 0; i < 60 && state.projectiles.includes(fire); i++) step(sim);
        assert.equal(wall.active, false, 'Breaks the 2-hit wall on tick 2');
        assert.equal(state.projectiles.includes(fire), false, 'Extinguishes itself on the 3rd total guard hit');
      }

      // 3. Sun Fused Orb (worth 2) vs 2-hit Bone Wall: breaks wall and punches through at half size & half damage
      {
        const { sim, state, f } = rig(['skelly_belly', 'sun']);
        const [skelly, sun] = f;
        for (const fighter of f) fighter.attackTimer = 99;
        skelly.x = 0;
        sun.x = 0;
        assert.equal(sim.summonBoneWall(skelly), true);
        const wall = state.boneWalls.find((w) => w.active)!;
        skelly.x = sim.getCourt().playerMaxX;
        const fused = sim.spawnProjectile(sun, {
          visualType: 'sun_orb_fused',
          skillSlot: 'w',
          damage: 18,
          radius: 0.5625,
          speed: 21,
          vx: 0,
          vz: 21,
          spawnX: wall.x,
          spawnZ: wall.z - 2.0,
          isCounterOrb: true,
          counterOrbOrigin: 'fused',
        });
        assert.equal(boneWallGuarded(state, skelly.team, [fused]).has(fused), false, 'AI knows fresh Fused Orb punches through 2-hit wall');
        const predicted = shotPastGuards(state, skelly.team, fused);
        assert.ok(predicted !== null, 'AI shotPastGuards sees Fused Orb through 2-hit wall');
        close(predicted!.radius, fused.radius * ULT_WINION_SHRINK_MULT, 'AI predicts shrunk Fused Orb radius');
        assert.equal(predicted!.damage, 9, 'AI predicts halved Fused Orb damage');
        for (let i = 0; i < 40 && wall.active; i++) step(sim);
        assert.equal(wall.active, false, 'Fused Orb breaks 2-hit Bone Wall');
        assert.equal(state.projectiles.includes(fused), true, 'Fused Orb punches through without shattering');
        assert.equal(fused.fusedGuardPierced, true, 'Marked guard-pierced');
        close(fused.radius, 0.5625 * ULT_WINION_SHRINK_MULT, 'Fused Orb radius halved past Bone Wall');
        assert.equal(fused.damage, 9, 'Fused Orb damage halved past Bone Wall');
      }

      // 4. Sunray vs 2-hit Bone Wall: takes 2 ticks (0.50s), no damage or size reduction
      {
        const { sim, state, f } = rig(['skelly_belly', 'sun']);
        const [skelly, sun] = f;
        for (const fighter of f) fighter.attackTimer = 99;
        skelly.x = 0;
        sun.x = 0;
        assert.equal(sim.summonBoneWall(skelly), true);
        const wall = state.boneWalls.find((w) => w.active)!;
        const hp0 = skelly.hp;
        sun.ultCooldown = 0;
        step(sim, { 1: { ...IDLE, ult: true } });
        assert.ok(sun.sunrayTimer > 0, 'Sunray firing');
        // After 1 tick (0.25s = 15 frames): wall has 1 hit left, Skelly untouched
        for (let i = 0; i < 16; i++) step(sim);
        assert.equal(wall.active, true, '2-hit wall survives 1st Sunray tick');
        assert.equal(wall.hitsLeft, 1, '1 hit left after tick 1');
        assert.equal(skelly.hp, hp0, 'Skelly shielded during tick 1');
        // After 2nd tick (+15 frames): wall breaks, Skelly still untouched until tick 3
        for (let i = 0; i < 15; i++) step(sim);
        assert.equal(wall.active, false, '2nd Sunray tick breaks the 2-hit wall');
        // After 3rd tick (+16 frames): full unreduced base Sunray tick hits Skelly behind it
        for (let i = 0; i < 16; i++) step(sim);
        assert.equal(hp0 - skelly.hp, SUNRAY_TICK_DAMAGE, 'Sunray deals full damage after breaking the 2-hit wall');
      }
    },
  ],
  [
    'a Sacred Sword or raging boulder breaks through one Bone Wall, worn down as by a Mr. Eyeball, and any two guards stop it; the AI sees both coming',
    () => {
      const shots = [
        { name: 'Sacred Sword', from: 'gods_knight', opts: { visualType: 'gk_sword', radius: GK_SWORD_RADIUS, speed: GK_SWORD_SPEED, isSword: true, winionTough: true } },
        { name: 'raging boulder', from: 'boar', opts: { radius: BOAR_RAGE_MUD_RADIUS, isUltimate: true, rageMud: true, leavesMud: true } },
      ] as const;
      for (const { name, from, opts } of shots) {
        for (const guards of [['wall'], ['wall', 'wall'], ['wall', 'eyeball'], ['eyeball', 'wall']] as const) {
          const label = `${name} into ${guards.join(' + ')}`;
          // (2v2: the only match with both kinds of guard on one side)
          const { sim, state, f } = rig([from, 'skelly_belly', 'cat', 'witch']);
          const mine = f[0];
          const skelly = f.find((x) => x.warriorId === 'skelly_belly')!;
          const witch = f.find((x) => x.warriorId === 'witch')!;
          assert.notEqual(skelly.team, mine.team);
          assert.equal(witch.team, skelly.team);
          for (const fighter of f) fighter.attackTimer = 99;
          for (const kind of guards) assert.equal(kind === 'wall' ? sim.summonBoneWall(skelly) : sim.summonWinion(witch), true, label);
          state.projectiles.length = 0;
          for (const enemy of [skelly, witch]) enemy.x = sim.getCourt().playerMaxX;
          mine.x = 0;
          const shot = sim.spawnProjectile(mine, { damage: 10, offsetX: 0, aimX: 0, ...opts });
          const { vx, vz, radius } = shot;
          const walls = state.boneWalls.filter((w) => w.active);
          const eyeballs = state.winions.filter((w) => w.active);
          const row = guards.map((kind, k) => {
            const guard = kind === 'wall' ? walls.shift()! : eyeballs.shift()!;
            guard.x = 0;
            guard.z = Math.sign(vz) * (1 + 1.6 * k);
            if ('attackTimer' in guard) guard.attackTimer = 99;
            return guard;
          });
          const read = shotPastGuards(state, skelly.team, shot);
          assert.equal(read === null, guards.length === 2, `${label}: the AI sees whether it is stopped`);
          assert.equal(boneWallGuarded(state, skelly.team, [shot]).has(shot), guards.join() === 'wall,wall', `${label}: by the walls alone`);
          for (const [k, guard] of row.entries()) {
            for (let t = 0; t < 300 && guard.active; t++) step(sim);
            assert.equal(guard.active, false, `${label}: guard ${k + 1} breaks`);
            assert.equal(state.projectiles.includes(shot), k === 0, `${label}: ${k === 0 ? 'through the first' : 'stopped by the second'}`);
            if (k > 0) break;
            close(shot.radius, radius * ULT_WINION_SHRINK_MULT, `${label}: its size`);
            if (read) close(read.radius, shot.radius, `${label}: the size the AI reads`);
            close(shot.vx, vx, `${label}: sideways speed`);
            close(shot.vz, vz, `${label}: forward speed`);
            assert.equal(shot.damage, from === 'boar' ? 5 : 10, `${label}: the sword's damage is never reduced, a boulder's is halved`);
            assert.equal(state.mudPuddles.length, 0, `${label}: no mud where it broke through`);
          }
          if (guards.length === 2) assert.equal(state.mudPuddles.length, from === 'boar' ? 1 : 0, `${label}: mud where it was stopped`);
        }
      }
    },
  ],
  [
    'reflected visual ownership metadata (reflectedBy), re-reflects, pooled tint/reset, and parrier badge gating',
    () => {
      // 1. reflectedBy tracks Divine Aegis & Flick cleanly across re-reflects and clears on Rage dash parry
      const { sim, f } = rig(['gods_knight', 'hentopius']);
      const [gk, hen] = f;
      const ball = sim.spawnStandardAttack(gk);
      assert.equal(ball.reflectedBy, undefined, 'Fresh projectile is unreflected');

      privates(sim).flickProjectile(ball, hen);
      assert.equal(ball.reflectedBy, 'flick', 'Flick sets reflectedBy = flick');
      assert.equal(ball.ownerTeam, hen.team);

      privates(sim).aegisParryProjectile(ball, gk);
      assert.equal(ball.reflectedBy, 'aegis', 'Re-reflect (Flick -> Aegis) overwrites reflectedBy = aegis');
      assert.equal(ball.ownerTeam, gk.team);

      privates(sim).flickProjectile(ball, hen);
      assert.equal(ball.reflectedBy, 'flick', 'Re-reflect (Aegis -> Flick) overwrites reflectedBy = flick');

      // Snapshots preserve reflectedBy
      const snap = sim.getState();
      assert.equal(snap.projectiles.find((p) => p.id === ball.id)?.reflectedBy, 'flick');

      // Rage parry clears stale Aegis/Flick metadata
      const rageRig = rig(['boar', 'gods_knight']);
      const rBall = rageRig.sim.spawnStandardAttack(rageRig.f[0]);
      privates(rageRig.sim).aegisParryProjectile(rBall, rageRig.f[1]);
      assert.equal(rBall.reflectedBy, 'aegis');
      privates(rageRig.sim).rageParryProjectile(rBall, rageRig.f[0]);
      assert.equal(rBall.reflectedBy, undefined, 'Boar Rage parry clears stale aegis/flick visual source');

      // SkeletonBallVisualTracker mirrors reflectedBy across re-reflects without mutating sim
      const skRig = rig(['skelly_belly', 'hentopius']);
      const skBall = skRig.sim.spawnSkeletonBall(skRig.f[0]);
      const tracker = new SkeletonBallVisualTracker();
      tracker.sync(skRig.state, DT);
      assert.equal(tracker.get(skBall.id)?.reflectedBy, null);
      privates(skRig.sim).flickProjectile(skBall, skRig.f[1]);
      tracker.sync(skRig.state, DT);
      assert.equal(tracker.get(skBall.id)?.reflectedBy, 'flick');
      privates(skRig.sim).aegisParryProjectile(skBall, skRig.f[0]);
      tracker.sync(skRig.state, DT);
      assert.equal(tracker.get(skBall.id)?.reflectedBy, 'aegis');

      // 2. Pooled material tinting: Aegis gold, Flick purple/magenta, re-reflect non-compounding, clean reset
      const buildMockHellfireGroup = () => {
        const g = new Group();
        const geo = new BoxGeometry(1, 1, 1);
        const outerMat = new MeshStandardMaterial({ color: '#4c0a0a', emissive: '#991b1b', emissiveIntensity: 1.1 });
        const innerMat = new MeshStandardMaterial({ color: '#ff8a3d', emissive: '#ff4d00', emissiveIntensity: 2.2 });
        const smokeMat = new MeshBasicMaterial({ color: '#1c0a0a' });
        g.add(new Mesh(geo, outerMat), new Mesh(geo, innerMat), new Mesh(geo, smokeMat));
        return { g, outerMat, innerMat, smokeMat };
      };
      const pooled = buildMockHellfireGroup();
      const freshFlick = buildMockHellfireGroup();
      const freshAegis = buildMockHellfireGroup();
      const baseOuterHex = pooled.outerMat.color.getHex();
      const baseOuterEmHex = pooled.outerMat.emissive.getHex();
      const baseOuterEmInt = pooled.outerMat.emissiveIntensity;
      const baseInnerHex = pooled.innerMat.color.getHex();
      const baseInnerEmHex = pooled.innerMat.emissive.getHex();
      const baseInnerEmInt = pooled.innerMat.emissiveIntensity;
      const baseSmokeHex = pooled.smokeMat.color.getHex();

      applyReflectTint(pooled.g, 'aegis');
      applyReflectTint(freshAegis.g, 'aegis');
      assert.equal(pooled.outerMat.emissive.getHex(), REFLECT_PALETTES.aegis.emissiveMid.getHex(), 'Aegis outer flame -> gold emissive');
      assert.equal(pooled.innerMat.emissive.getHex(), REFLECT_PALETTES.aegis.emissiveHot.getHex(), 'Aegis inner flame -> radiant warm-white emissive');
      assert.equal(pooled.smokeMat.color.getHex(), REFLECT_PALETTES.aegis.dark.getHex(), 'Aegis smoke -> warm burnished gold');

      // Re-reflect Aegis -> Flick must match fresh Flick bit-for-bit (no color compounding)
      applyReflectTint(pooled.g, 'flick');
      applyReflectTint(freshFlick.g, 'flick');
      assert.equal(pooled.outerMat.color.getHex(), freshFlick.outerMat.color.getHex(), 'Aegis->Flick outer color matches fresh Flick');
      assert.equal(pooled.outerMat.emissive.getHex(), REFLECT_PALETTES.flick.emissiveMid.getHex(), 'Flick outer flame -> purple emissive');
      assert.equal(pooled.innerMat.emissive.getHex(), REFLECT_PALETTES.flick.emissiveHot.getHex(), 'Flick inner flame -> inky magenta emissive');
      assert.equal(pooled.smokeMat.color.getHex(), REFLECT_PALETTES.flick.dark.getHex(), 'Flick smoke -> deep purple');

      // Re-reflect Flick -> Aegis must match fresh Aegis bit-for-bit
      applyReflectTint(pooled.g, 'aegis');
      assert.equal(pooled.outerMat.color.getHex(), freshAegis.outerMat.color.getHex(), 'Flick->Aegis matches fresh Aegis');
      assert.equal(pooled.innerMat.color.getHex(), freshAegis.innerMat.color.getHex());

      // Pool recycle reset (null) must restore exact baseline colors and emissives
      applyReflectTint(pooled.g, null);
      assert.equal(pooled.outerMat.color.getHex(), baseOuterHex, 'Reset restores outer color');
      assert.equal(pooled.outerMat.emissive.getHex(), baseOuterEmHex, 'Reset restores outer emissive');
      assert.equal(pooled.outerMat.emissiveIntensity, baseOuterEmInt, 'Reset restores outer emissiveIntensity');
      assert.equal(pooled.innerMat.color.getHex(), baseInnerHex, 'Reset restores inner color');
      assert.equal(pooled.innerMat.emissive.getHex(), baseInnerEmHex, 'Reset restores inner emissive');
      assert.equal(pooled.innerMat.emissiveIntensity, baseInnerEmInt, 'Reset restores inner emissiveIntensity');
      assert.equal(pooled.smokeMat.color.getHex(), baseSmokeHex, 'Reset restores smoke color');

      // 3. Parrier badge gating: shown on reflected ultimates/lingering hazards only, never on fast Q balls
      assert.equal(shouldShowParrierBadge({ reflectedBy: undefined, isUltimate: true, isSpecial: true }), false, 'Unreflected Hellfire: no badge');
      assert.equal(shouldShowParrierBadge({ reflectedBy: 'aegis', isUltimate: true, isSpecial: true }), true, 'Aegis Hellfire: badge');
      assert.equal(shouldShowParrierBadge({ reflectedBy: 'flick', isUltimate: true, isSpecial: true }), true, 'Flick Hellfire: badge');
      assert.equal(shouldShowParrierBadge({ reflectedBy: 'flick', isStuckSword: true }), true, 'Flick planted Sacred Sword hazard: badge');
      assert.equal(shouldShowParrierBadge({ reflectedBy: 'aegis' }), false, 'Reflected fast Q ball (Aegis): no badge');
      assert.equal(shouldShowParrierBadge({ reflectedBy: 'flick' }), false, 'Reflected fast Q ball (Flick): no badge');
    },
  ],
  [
    'Demzo Soul Siphon vs enemy Hellfire: extinguishes 1 column, heals +1 stack, ends Siphon, applies non-stacking 3s lingering burn (heal-first, respects toggle)',
    () => {
      const PRESS_W: PlayerInput = { ...IDLE, w: true };
      const PRESS_E: PlayerInput = { ...IDLE, ult: true };
      const stepEv = (sim: GameSimulation, inputs: Readonly<Record<number, PlayerInput>> = {}) => {
        step(sim, inputs);
        return sim.drainEvents();
      };
      const parkCol = (c: Projectile, x: number) => {
        c.spreadLane = undefined;
        c.vx = 0;
        c.x = x;
      };

      // 1. Standard absorb vs enemy Hellfire Firestorm: extinguishes 1 of 3 columns, heals first, +1 stack,
      //    ends Siphon, no direct column damage, applies 3s (1 dmg/s) lingering burn
      {
        const { sim, state, f } = rig(['demzo', 'demzo']);
        const [d0, d1] = f;
        d0.x = 0;
        d1.x = 0;
        d0.hp = 60;
        d0.wCooldown = 0;
        d1.ultCooldown = 0;
        stepEv(sim, { 0: PRESS_W, 1: PRESS_E });
        assert.equal(d0.demzoSiphonArmed, true, 'Demzo 0 arms Soul Siphon');
        const cols0 = state.projectiles.filter((p) => p.visualType === 'demzo_hellfire');
        assert.equal(cols0.length, 3, 'Enemy Demzo spawns 3 Hellfire columns');

        let ate = false;
        for (let k = 0; k < 600 && !ate; k++) {
          const evs = stepEv(sim);
          if (evs.some((e) => e.type === 'soul_eat' && e.team === 0)) ate = true;
        }
        assert.equal(ate, true, 'Soul Siphon intercepts and eats an incoming enemy Hellfire column');
        const colsAfter = state.projectiles.filter((p) => p.visualType === 'demzo_hellfire');
        assert.equal(colsAfter.length, 2, 'Exactly 1 column extinguished; the other 2 remain active');
        assert.equal(d0.demzoSiphonArmed, false, 'Soul Siphon ends after absorbing 1 column');
        assert.equal(d0.demzoDigestTimer, DEMZO_DIGEST_SEC, 'Normal digestion starts');
        assert.equal(d0.siphonStacks, 1, 'Grants +1 Soul stack');
        assert.equal(d0.hp, 60 + SIPHON_HEAL, 'Immediately grants full Soul Siphon heal with ZERO direct column damage');
        close(d0.hellfireBurnTimer, HELLFIRE_LINGER_BURN_SEC, 'Lingering burn starts at full 3s');
        close(d0.hellfireBurnTickTimer, HELLFIRE_LINGER_TICK_SEC, 'First burn tick waits 1s');
        assert.equal(d0.hellfireBurnOwnerTeam, d1.id, 'Burn credits column owner');

        // Move Demzo 0 clear of the remaining 2 columns and verify exact 3x 1-dmg burn ticks
        d0.x = PLAYER_MAX_X;
        for (const p of colsAfter) parkCol(p, PLAYER_MIN_X);
        let burnTicks = 0;
        const hpBeforeBurn = d0.hp;
        for (let k = 0; k < Math.ceil((HELLFIRE_LINGER_BURN_SEC + 0.5) / DT); k++) {
          const evs = stepEv(sim);
          for (const e of evs) {
            if (e.type === 'hit' && e.target === 0 && e.damageType === 'burn') {
              assert.equal(e.damage, HELLFIRE_LINGER_TICK_DAMAGE);
              burnTicks += 1;
            }
          }
        }
        assert.equal(burnTicks, 3, 'Exactly 3 lingering burn ticks (1 dmg/s for 3s)');
        assert.equal(d0.hp, hpBeforeBurn - 3 * HELLFIRE_LINGER_TICK_DAMAGE, 'Net HP reflects heal minus 3 burn damage');
        assert.equal(d0.hellfireBurnTimer, 0, 'Burn cleanly expires after 3s');
      }

      // 2. Heal first, burn second: low-HP clutch siphon at 1 HP (even with a burn tick imminent) saves Demzo
      {
        const { sim, state, f } = rig(['demzo', 'demzo']);
        const [d0, d1] = f;
        d0.x = 0;
        d1.x = 0;
        d0.hp = 1;
        d0.wCooldown = 0;
        d1.ultCooldown = 0;
        stepEv(sim, { 0: PRESS_W, 1: PRESS_E });
        // Now set an imminent lethal burn tick AND place the center column in Siphon reach:
        // on the very next tick, Soul Siphon heals first (1 -> 6 HP) and refreshes the burn to 3s/1s!
        d0.hellfireBurnTimer = 2.0;
        d0.hellfireBurnTickTimer = 0.005;
        d0.hellfireBurnOwnerTeam = d1.id;
        const cols = state.projectiles.filter((p) => p.visualType === 'demzo_hellfire');
        const center = cols.find((p) => p.spreadLane === 0) ?? cols[0];
        center.x = d0.x;
        center.z = d0.z - 1.5;
        for (const c of cols) if (c !== center) parkCol(c, PLAYER_MIN_X);

        const evs = stepEv(sim);
        assert.ok(evs.some((e) => e.type === 'soul_eat' && e.team === 0), 'Clutch siphon triggers');
        assert.equal(state.status, 'playing', 'Demzo survives the clutch siphon');
        assert.equal(d0.hp, 1 + SIPHON_HEAL, 'Heal resolves immediately before any burn ticks');
        close(d0.hellfireBurnTimer, HELLFIRE_LINGER_BURN_SEC, 'Existing burn refreshes cleanly to 3s');
        close(d0.hellfireBurnTickTimer, HELLFIRE_LINGER_TICK_SEC, 'Burn tick timer resets to 1s');
      }

      // 3. Non-stacking refresh: siphoning a 2nd Hellfire column while already burning refreshes 3s timer (no double burn)
      {
        const { sim, state, f } = rig(['demzo', 'demzo']);
        const [d0, d1] = f;
        d0.x = 0;
        d1.x = 0;
        d0.hp = 70;
        d0.wCooldown = 0;
        d1.ultCooldown = 0;
        stepEv(sim, { 0: PRESS_W, 1: PRESS_E });
        const cols = state.projectiles.filter((p) => p.visualType === 'demzo_hellfire');
        parkCol(cols[0], 0);
        cols[0].z = d0.z - 1.5;
        parkCol(cols[1], PLAYER_MIN_X);
        parkCol(cols[2], PLAYER_MAX_X);
        stepEv(sim);
        assert.equal(d0.siphonStacks, 1);

        // Advance 1.2s (1 burn tick lands; ~1.8s remaining)
        for (let k = 0; k < Math.round(1.2 / DT); k++) stepEv(sim);
        assert.equal(d0.hp, 70 + SIPHON_HEAL - 1, '1 burn tick landed before refresh');
        assert.ok(d0.hellfireBurnTimer > 1.5 && d0.hellfireBurnTimer < 2.0);

        // Re-arm Siphon and feed column #2
        d0.demzoDigestTimer = 0;
        d0.wCooldown = 0;
        parkCol(cols[1], d0.x);
        cols[1].z = d0.z - 1.5;
        stepEv(sim, { 0: PRESS_W });
        assert.equal(d0.siphonStacks, 2, 'Siphoned 2nd column');
        close(d0.hellfireBurnTimer, HELLFIRE_LINGER_BURN_SEC, 'Burn timer refreshed to 3s');
        parkCol(cols[2], PLAYER_MAX_X);
        d0.x = PLAYER_MIN_X;

        let burnTicksAfterRefresh = 0;
        for (let k = 0; k < Math.ceil((HELLFIRE_LINGER_BURN_SEC + 0.5) / DT); k++) {
          const evs = stepEv(sim);
          for (const e of evs) if (e.type === 'hit' && e.target === 0 && e.damageType === 'burn') burnTicksAfterRefresh += 1;
        }
        assert.equal(burnTicksAfterRefresh, 3, 'Non-stacking: only 3 burn ticks after refresh (never 2 dmg/s)');
      }

      // 4. Enemy-owned reflected Hellfire column: Demzo siphons his own Hellfire after Aegis parry
      {
        const { sim, state, f } = rig(['demzo', 'gods_knight']);
        const [demzo, gk] = f;
        demzo.x = 0;
        gk.x = 0;
        demzo.hp = 60;
        demzo.ultCooldown = 0;
        demzo.wCooldown = 0;
        stepEv(sim, { 0: PRESS_E });
        const cols = state.projectiles.filter((p) => p.visualType === 'demzo_hellfire');
        assert.equal(cols.length, 3);
        const parried = cols[0];
        privates(sim).aegisParryProjectile(parried, gk);
        assert.equal(parried.ownerTeam, gk.team, 'Column now belongs to enemy God\'s Knight');
        assert.equal(parried.reflectedBy, 'aegis');
        parried.x = demzo.x;
        parried.z = demzo.z - 1.4;
        // Move Demzo's own unreflected columns away
        for (const c of cols) if (c !== parried) parkCol(c, PLAYER_MIN_X);

        const evs = stepEv(sim, { 0: PRESS_W });
        assert.ok(evs.some((e) => e.type === 'soul_eat' && e.team === 0), 'Demzo siphons enemy-owned reflected Hellfire column');
        assert.equal(state.projectiles.includes(parried), false, 'Reflected column extinguished');
        assert.equal(demzo.hp, 60 + SIPHON_HEAL, 'Healed on reflected column absorb');
        assert.equal(demzo.siphonStacks, 1);
        close(demzo.hellfireBurnTimer, HELLFIRE_LINGER_BURN_SEC, 'Reflected Hellfire still applies lingering burn');
        assert.equal(demzo.hellfireBurnOwnerTeam, gk.id, 'Lingering burn credits enemy parrier');
      }

      // 5. Sub-mechanic ablation: when `demzo_firestorm_burn` is disabled, skip applying lingering burn
      {
        const sim = new GameSimulation(['demzo', 'demzo'], {
          seed: 7,
          disabledSubSkills: [[], ['demzo_firestorm_burn']],
        });
        sim.reset(['demzo', 'demzo'], 'playing', 'classic');
        sim.drainEvents();
        const state = sim.getState();
        const [d0, d1] = state.fighters;
        d0.x = 0;
        d1.x = 0;
        d0.hp = 60;
        d0.wCooldown = 0;
        d1.ultCooldown = 0;
        stepEv(sim, { 0: PRESS_W, 1: PRESS_E });
        const cols = state.projectiles.filter((p) => p.visualType === 'demzo_hellfire');
        parkCol(cols[0], d0.x);
        cols[0].z = d0.z - 1.5;
        parkCol(cols[1], PLAYER_MIN_X);
        parkCol(cols[2], PLAYER_MAX_X);

        const evs = stepEv(sim);
        assert.ok(evs.some((e) => e.type === 'soul_eat' && e.team === 0), 'Still siphons when lingering burn is disabled');
        assert.equal(d0.hp, 60 + SIPHON_HEAL);
        assert.equal(d0.siphonStacks, 1);
        assert.equal(d0.hellfireBurnTimer, 0, 'Respects demzo_firestorm_burn sub-skill toggle: no burn applied');
        for (let k = 0; k < Math.ceil((HELLFIRE_LINGER_BURN_SEC + 0.5) / DT); k++) stepEv(sim);
        assert.equal(d0.hp, 60 + SIPHON_HEAL, 'Zero burn damage taken when sub-skill is disabled');
      }

      // 6. Full HP (100/100): Classic W gate still allows arming against an active enemy Hellfire column
      //    so Demzo can extinguish it before taking direct column ticks
      {
        const { sim, state, f } = rig(['demzo', 'demzo']);
        const [d0, d1] = f;
        d0.x = 0;
        d1.x = 0;
        d0.hp = d0.maxHp;
        d0.wCooldown = 0;
        d1.ultCooldown = 0;
        stepEv(sim, { 1: PRESS_E });
        const cols = state.projectiles.filter((p) => p.visualType === 'demzo_hellfire');
        parkCol(cols[0], d0.x);
        cols[0].z = d0.z - 1.5;
        parkCol(cols[1], PLAYER_MIN_X);
        parkCol(cols[2], PLAYER_MAX_X);
        const evs = stepEv(sim, { 0: PRESS_W });
        assert.ok(evs.some((e) => e.type === 'soul_eat' && e.team === 0), 'Full-HP Demzo can siphon an enemy Hellfire column');
        assert.equal(state.projectiles.filter((p) => p.visualType === 'demzo_hellfire').length, 2);
        assert.equal(d0.siphonStacks, 1);
        assert.equal(d0.hp, d0.maxHp, 'Zero direct column damage at full HP');
        close(d0.hellfireBurnTimer, HELLFIRE_LINGER_BURN_SEC, 'Still takes lingering burn at full HP');
      }
    },
  ],
  [
    'Divine Aegis blocks Sunray without consuming parryHits or breaking early',
    () => {
      const { sim, f } = rig(['gods_knight', 'sun']);
      const [gk, sun] = f;
      const court = sim.getCourt();
      gk.attackTimer = gk.qCooldown = sun.attackTimer = sun.qCooldown = sun.wCooldown = 99;
      gk.wCooldown = 0;
      sun.ultCooldown = 0;
      gk.x = 0;
      sun.x = 0;
      const startHp = gk.hp;

      // Raise Aegis and cast Sunray directly on GK: beam is cut at the shield face (like Bone Wall)
      step(sim, { 0: { ...IDLE, w: true }, 1: { ...IDLE, ult: true } });
      const initialEvents = sim.drainEvents();
      assert.ok(
        initialEvents.some((e) => e.type === 'shield_deflect' && e.kind === 'sunray' && e.team === gk.team),
        'First Sunray touch triggers shield_deflect (sunray)',
      );
      const aegis = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis');
      assert.ok(aegis, 'Divine Aegis remains active after first Sunray block');
      const parryTimer = Number(aegis.data.parryTimer ?? 0);
      assert.ok(
        parryTimer > GK_PARRY_SEC - 0.1 && parryTimer <= GK_PARRY_SEC + 1e-6,
        `First Sunray block starts GK_PARRY_SEC window (got ${parryTimer})`,
      );
      assert.equal(Number(aegis.data.parryHits ?? 0), 0, 'First Sunray block does not increment parryHits');
      assert.equal(
        sim.getSnapshot().fightersHud[0].gkParryHitsLeft,
        GK_PARRY_MAX_HITS,
        'HUD still shows all parry hits remaining',
      );
      const fullBeam = sunrayLaneBeam(sun, sun.sunrayX, court);
      const cutBeam = fighterSunrayBeam(sun, gk, court.halfWidth, court);
      assert.ok(sun.sunrayAegisDistance != null, 'Sunray stores Aegis cut distance');
      assert.equal(cutBeam.truncated, true, 'Sunray is truncated at Divine Aegis');
      assert.ok(cutBeam.length < fullBeam.length, `Cut beam (${cutBeam.length}) is shorter than full beam (${fullBeam.length})`);
      assert.ok(cutBeam.startZ + cutBeam.dirZ * cutBeam.length < gk.z, 'Beam tip stops strictly in front of GK');
      assert.equal(sun.sunraySlideTimer, 0, 'Sunray does not laterally slide off Aegis');
      assert.equal(sun.sunrayPushTimer, 0, 'Sunray is not push-locked by Aegis');
      assert.equal(sun.sunrayX, gk.x, 'Sunray stays aimed on GK');
      assert.equal(gk.hp, startHp, 'No Sunray damage taken on initial block');

      // Holding Sunray continuously keeps it cut with zero shield_deflect event spam
      for (let i = 0; i < 6; i++) {
        step(sim);
        const holdEvents = sim.drainEvents();
        assert.equal(
          holdEvents.some((e) => e.type === 'shield_deflect' && e.kind === 'sunray'),
          false,
          'Holding Sunray on Aegis does not spam shield_deflect',
        );
        assert.ok(sun.sunrayAegisDistance != null, 'Beam remains cut while held on Aegis');
        assert.equal(gk.hp, startHp, 'GK takes no Sunray damage while holding beam on Aegis');
      }

      // Steer Sunray off (re-extends) and back onto GK repeatedly: 1 fresh event per re-entry, 0 parryHits
      let sunrayBlocks = 1;
      for (let cycle = 0; cycle < GK_PARRY_MAX_HITS; cycle++) {
        sun.sunrayX = PLAYER_MAX_X;
        step(sim);
        sim.drainEvents();
        assert.equal(sun.sunrayAegisDistance, undefined, 'Steering off clears sunrayAegisDistance');
        assert.equal(fighterSunrayBeam(sun, gk, court.halfWidth, court).truncated, undefined, 'Beam re-extends off Aegis');

        sun.sunrayX = gk.x;
        step(sim);
        const reenterEvents = sim.drainEvents();
        if (reenterEvents.some((e) => e.type === 'shield_deflect' && e.kind === 'sunray' && e.team === gk.team)) {
          sunrayBlocks += 1;
        }
        const liveAegis = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis');
        assert.ok(liveAegis, `Aegis must stay active after ${sunrayBlocks} Sunray block(s)`);
        assert.equal(Number(liveAegis.data.parryHits ?? 0), 0, 'Repeated Sunray blocks keep parryHits at 0');
        assert.ok(sun.sunrayAegisDistance != null, 'Re-entry cuts beam again');
        assert.equal(gk.hp, startHp, 'GK takes no Sunray damage while Aegis is active');
      }
      assert.equal(sunrayBlocks, GK_PARRY_MAX_HITS + 1, 'One fresh shield_deflect emitted per re-entry');
      const stillUp = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis');
      assert.ok(stillUp && Number(stillUp.data.parryTimer ?? 0) > 0.2, 'Parry window still active for orb parries');
      assert.equal(sim.getSnapshot().fightersHud[0].gkParryHitsLeft, GK_PARRY_MAX_HITS);

      // All GK_PARRY_MAX_HITS projectile parries must still be available while Sunray is cut on Aegis
      for (let hit = 1; hit <= GK_PARRY_MAX_HITS; hit++) {
        const orb = ballAt(sim, sun, gk, 0.9, 14);
        let parried = false;
        for (let t = 0; t < 15 && !parried; t++) {
          step(sim);
          sim.drainEvents();
          if (orb.ownerTeam === gk.team) parried = true;
        }
        assert.equal(parried, true, `Incoming Solar Orb #${hit} must be parried back`);
        assert.equal(gk.hp, startHp, `GK takes no damage from Solar Orb #${hit}`);
        const postAegis = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis');
        if (hit < GK_PARRY_MAX_HITS) {
          assert.ok(postAegis, `Aegis stays active after orb parry #${hit}`);
          assert.equal(Number(postAegis.data.parryHits ?? 0), hit, `parryHits increments to ${hit}`);
        } else {
          assert.equal(postAegis, undefined, `Aegis breaks cleanly after orb parry #${GK_PARRY_MAX_HITS}`);
        }
      }

      // Once hitstop from the breaking orb ends, sunrayAegisDistance clears and the beam extends back to full length
      for (let t = 0; t < 6 && sim.getState().hitstopTimer > 0; t++) step(sim);
      step(sim);
      sim.drainEvents();
      assert.equal(sun.sunrayAegisDistance, undefined, 'Aegis cut clears once shield drops');
      assert.equal(fighterSunrayBeam(sun, gk, court.halfWidth, court).truncated, undefined, 'Sunray extends back to full length');
    },
  ],
  [
    'Fastboy Quick Step ignores planted abilities (Mud Puddle, Tangled Yarn Patch, planted Sacred Sword) in 1v1 and 2v2 borrowed Quick Step',
    () => {
      // 1. Boar Mud Puddle
      {
        const { sim, state, f } = rig(['fastboy', 'boar'], 'classic');
        const [fb, boar] = f;
        fb.x = 0;
        boar.x = 2.0;
        fb.quickStepArmed = true;
        fb.wCooldown = 0;
        state.mudPuddles.push({
          id: state.nextEntityId++,
          ownerTeam: 1,
          ownerSlot: 1,
          x: fb.x,
          z: fb.z,
          timer: BOAR_MUD_PUDDLE_DURATION_SEC,
        });
        const evs: ReturnType<typeof sim.drainEvents> = [];
        for (let t = 0; t < 30; t++) {
          step(sim);
          evs.push(...sim.drainEvents());
        }
        assert.equal(fb.quickStepArmed, true, 'Mud Puddle leaves Quick Step armed');
        assert.equal(fb.inMudPuddle, true, 'Mud Puddle still slows Fastboy');
        assert.equal(evs.filter((e) => e.type === 'quick_step').length, 0, 'Mud Puddle never triggers Quick Step');
        assert.equal(state.projectiles.filter((p) => p.visualType === 'fastboy_volt').length, 0, 'No Volt Ball from Mud Puddle');

        // Flying Boar raging Mud Throw (leavesMud) still triggers Quick Step before planting
        state.mudPuddles.length = 0;
        const mudBall = sim.spawnProjectile(boar, {
          radius: BOAR_RAGE_MUD_RADIUS,
          damage: 18,
          isUltimate: true,
          rageMud: true,
          leavesMud: true,
        });
        mudBall.x = fb.x;
        mudBall.z = fb.z - 0.8;
        let blinkedMud = false;
        for (let t = 0; t < 20 && !blinkedMud; t++) {
          step(sim);
          if (sim.drainEvents().some((e) => e.type === 'quick_step' && e.team === 0)) blinkedMud = true;
        }
        assert.equal(blinkedMud, true, 'Flying Boar raging Mud Throw still triggers Quick Step');
      }

      // 2. Cat Tangled Yarn: landing lob triggers Quick Step (1v1 & 2v2 borrowed); grounded patch does NOT; W Yarnball still triggers it
      {
        const { sim, state, f } = rig(['fastboy', 'cat'], 'classic');
        const [fb, cat] = f;
        fb.x = 0;
        cat.x = 0;
        fb.quickStepArmed = true;
        cat.yarnLobTimer = DT;
        cat.yarnPatchX = fb.x;
        cat.yarnPatchZ = fb.z;
        step(sim);
        const landEvs = sim.drainEvents();
        assert.ok(cat.yarnPatchTimer > 0, 'Yarn Patch landed');
        assert.equal(fb.quickStepArmed, false, 'Landing Yarn lob consumes armed Quick Step');
        assert.equal(fb.yarnTangled, false, 'Landing Yarn lob does not tangle Fastboy who Quick Stepped');
        assert.equal(landEvs.filter((e) => e.type === 'quick_step' && e.team === 0).length, 1, 'Quick Step triggers on landing Yarn lob');
        assert.equal(state.projectiles.filter((p) => p.visualType === 'fastboy_volt').length, 1, 'Landing Yarn lob fires Volt Ball');
      }
      {
        const { sim, state, f } = rig(['fastboy', 'cat'], 'classic');
        const [fb, cat] = f;
        fb.x = 0;
        cat.x = 0;
        fb.quickStepArmed = true;
        cat.yarnPatchX = fb.x;
        cat.yarnPatchZ = fb.z;
        cat.yarnPatchTimer = CAT_YARN_PATCH_DURATION_SEC;
        cat.yarnPatchBurnTimer = 0.05;
        const hpBefore = fb.hp;
        const burnEvs: ReturnType<typeof sim.drainEvents> = [];
        for (let t = 0; t < 40; t++) {
          step(sim);
          burnEvs.push(...sim.drainEvents());
        }
        assert.equal(fb.yarnTangled, true, 'Grounded Yarn Patch tangles armed Fastboy');
        assert.ok(fb.hp < hpBefore, 'Grounded Yarn Patch burns armed Fastboy');
        assert.equal(fb.quickStepArmed, true, 'Grounded Yarn Patch leaves Quick Step armed');
        assert.equal(burnEvs.filter((e) => e.type === 'quick_step').length, 0, 'No Quick Step from grounded Yarn Patch');
        assert.equal(state.projectiles.filter((p) => p.visualType === 'fastboy_volt').length, 0, 'No Volt Ball from grounded Yarn Patch');

        // Cat's W Yarnball projectile still triggers Quick Step
        cat.yarnPatchTimer = 0;
        const yarnBall = sim.spawnProjectile(cat, { offsetX: 0, visualType: 'cat_yarn', skillSlot: 'w' });
        yarnBall.x = fb.x;
        yarnBall.z = fb.z - 0.8;
        let blinked = false;
        for (let t = 0; t < 20 && !blinked; t++) {
          step(sim);
          if (sim.drainEvents().some((e) => e.type === 'quick_step' && e.team === 0)) blinked = true;
        }
        assert.equal(blinked, true, 'Flying Cat W Yarnball still triggers Quick Step');
      }
      {
        const { sim, f } = rig(['fastboy', 'cat', 'witch', 'boar'], 'classic');
        const [fb, cat, ally] = f;
        fb.x = -3.0;
        ally.x = 0;
        fb.speedOfSoundTimer = 2.0;
        ally.sosAllyQuickStepCooldown = 0;
        cat.yarnLobTimer = DT;
        cat.yarnPatchX = ally.x;
        cat.yarnPatchZ = ally.z;
        step(sim);
        const landEvs = sim.drainEvents();
        assert.equal(ally.yarnTangled, false, '2v2 ally dodged landing Yarn lob with borrowed Quick Step');
        assert.ok((ally.sosAllyQuickStepCooldown ?? 0) > 0, 'Borrowed Quick Step CD consumed on landing Yarn lob');
        assert.equal(landEvs.filter((e) => e.type === 'quick_step' && e.team === 0).length, 1, '2v2 borrowed Quick Step triggers on landing Yarn lob');
      }
      {
        const { sim, f } = rig(['fastboy', 'cat', 'witch', 'boar'], 'classic');
        const [fb, cat, ally] = f;
        fb.x = -3.0;
        ally.x = 0;
        fb.speedOfSoundTimer = 2.0;
        ally.sosAllyQuickStepCooldown = 0;
        cat.yarnPatchX = ally.x;
        cat.yarnPatchZ = ally.z;
        cat.yarnPatchTimer = CAT_YARN_PATCH_DURATION_SEC;
        cat.yarnPatchBurnTimer = 0.05;
        const hpBefore = ally.hp;
        const evs: ReturnType<typeof sim.drainEvents> = [];
        for (let t = 0; t < 20; t++) {
          step(sim);
          evs.push(...sim.drainEvents());
        }
        assert.equal(ally.yarnTangled, true, '2v2 ally tangled by grounded Yarn Patch');
        assert.ok(ally.hp < hpBefore, '2v2 ally takes grounded Yarn Patch burn damage');
        assert.equal(ally.sosAllyQuickStepCooldown, 0, 'Borrowed Quick Step CD untouched by grounded Yarn Patch');
        assert.equal(evs.filter((e) => e.type === 'quick_step' && e.team === 0).length, 0, 'No borrowed Quick Step on grounded Yarn Patch');
      }

      // 3. Planted Sacred Sword (`isStuckSword`) and wall-stuck sword (`stuckWallId`) in 1v1 and 2v2 borrowed Quick Step
      {
        const { sim, state, f } = rig(['fastboy', 'gods_knight'], 'classic');
        const [fb, gk] = f;
        fb.x = 0;
        gk.x = 0;
        fb.quickStepArmed = true;
        const sword = sim.spawnStandardAttack(gk);
        sword.visualType = 'gk_sword';
        sword.isSword = true;
        sword.isStuckSword = true;
        sword.remainingPlants = 0;
        sword.groundTimer = GK_SWORD_GROUND_SEC;
        sword.pierce = true;
        sword.tickTimer = 0;
        sword.damage = GK_SWORD_TICK_DAMAGE;
        sword.radius = GK_SWORD_RADIUS;
        sword.vx = 0;
        sword.vz = 0;
        sword.x = fb.x;
        sword.z = fb.z;
        assert.equal(quickStepDodgesShot(sword), false, 'quickStepDodgesShot rejects planted sword');
        assert.equal(sim.quickStepThreatImminent(fb), false, 'Look-ahead ignores planted sword');
        const hpBefore = fb.hp;
        const evs: ReturnType<typeof sim.drainEvents> = [];
        for (let t = 0; t < 15; t++) {
          step(sim);
          evs.push(...sim.drainEvents());
        }
        assert.equal(fb.hp, hpBefore - GK_SWORD_TICK_DAMAGE, 'Planted sword deals tick damage to armed Fastboy');
        assert.equal(fb.quickStepArmed, true, 'Planted sword leaves Quick Step armed');
        assert.equal(evs.filter((e) => e.type === 'quick_step').length, 0, 'Planted sword never triggers Quick Step');
        assert.equal(state.projectiles.filter((p) => p.visualType === 'fastboy_volt').length, 0, 'No Volt Ball from planted sword');

        // Wall-stuck sword check
        sword.isStuckSword = false;
        sword.stuckWallId = 999;
        assert.equal(quickStepDodgesShot(sword), false, 'quickStepDodgesShot rejects wall-stuck sword');
        assert.equal(sim.quickStepThreatImminent(fb), false, 'Look-ahead ignores wall-stuck sword');
      }
      {
        const { sim, f } = rig(['fastboy', 'gods_knight', 'witch', 'boar'], 'classic');
        const [fb, gk, ally] = f;
        fb.x = -3.0;
        ally.x = 0;
        fb.speedOfSoundTimer = 2.0;
        ally.sosAllyQuickStepCooldown = 0;
        const sword = sim.spawnStandardAttack(gk);
        sword.visualType = 'gk_sword';
        sword.isSword = true;
        sword.isStuckSword = true;
        sword.remainingPlants = 0;
        sword.groundTimer = GK_SWORD_GROUND_SEC;
        sword.pierce = true;
        sword.tickTimer = 0;
        sword.damage = GK_SWORD_TICK_DAMAGE;
        sword.radius = GK_SWORD_RADIUS;
        sword.vx = 0;
        sword.vz = 0;
        sword.x = ally.x;
        sword.z = ally.z;
        const hpBefore = ally.hp;
        const evs: ReturnType<typeof sim.drainEvents> = [];
        for (let t = 0; t < 15; t++) {
          step(sim);
          evs.push(...sim.drainEvents());
        }
        assert.equal(ally.hp, hpBefore - GK_SWORD_TICK_DAMAGE, '2v2 ally takes planted sword damage');
        assert.equal(ally.sosAllyQuickStepCooldown, 0, 'Borrowed Quick Step CD untouched by planted sword');
        assert.equal(evs.filter((e) => e.type === 'quick_step' && e.team === 0).length, 0, 'No borrowed Quick Step on planted sword');
      }
      // Flying Sacred Sword still triggers Quick Step, and once planted its dodge flag clears so it damages normally
      {
        const { sim, f } = rig(['fastboy', 'gods_knight'], 'classic');
        const [fb, gk] = f;
        fb.x = 0;
        gk.x = 0;
        fb.quickStepArmed = true;
        const sword = sim.spawnProjectile(gk, {
          visualType: 'gk_sword',
          speed: GK_SWORD_SPEED,
          radius: GK_SWORD_RADIUS,
          damage: GK_SWORD_HIT_DAMAGE,
          pierce: true,
          isSword: true,
          remainingPlants: 1,
          winionTough: true,
        });
        sword.z = fb.z - 0.8;
        let blinked = false;
        for (let t = 0; t < 20 && !blinked; t++) {
          step(sim);
          if (sim.drainEvents().some((e) => e.type === 'quick_step')) blinked = true;
        }
        assert.equal(blinked, true, 'Flying Sacred Sword still triggers Quick Step');
        assert.equal(sword.quickStepped, true, 'Sword flagged quickStepped while flying');
        // Step until sword plants past baseline
        for (let t = 0; t < 60 && !sword.isStuckSword; t++) step(sim);
        assert.equal(sword.isStuckSword, true, 'Sword plants past baseline');
        assert.equal(sword.quickStepped, false, 'quickStepped cleared when sword plants');
        assert.equal(sword.quickSteppedBy, undefined, 'quickSteppedBy cleared when sword plants');
        assert.equal(sword.quickSteppedBy2, undefined, 'quickSteppedBy2 cleared when sword plants');
        // Re-arm and move onto planted sword: takes tick damage without triggering Quick Step
        fb.wCooldown = 0;
        fb.quickStepArmed = true;
        fb.x = sword.x;
        sword.z = gkSwordStickZ(sim.getCourt());
        fb.z = sword.z;
        sword.tickTimer = 0;
        const hpBefore = fb.hp;
        const evs: ReturnType<typeof sim.drainEvents> = [];
        for (let t = 0; t < 10; t++) {
          step(sim);
          evs.push(...sim.drainEvents());
        }
        assert.equal(fb.hp, hpBefore - GK_SWORD_TICK_DAMAGE, 'Newly planted sword damages Fastboy after flight Quick Step');
        assert.equal(evs.filter((e) => e.type === 'quick_step').length, 0, 'Newly planted sword does not trigger Quick Step');
      }
    },
  ],
  [
    'Cat Leap vs Tentacle Slap heals and flags dodge at most once per cast (thrust + sweep)',
    () => {
      const PRESS_E: PlayerInput = { ...IDLE, ult: true };
      const stepEv = (sim: GameSimulation, inputs: Readonly<Record<number, PlayerInput>> = {}) => {
        step(sim, inputs);
        return sim.drainEvents();
      };

      // 1. Cat leaps thrust and stays airborne through sweep -> 0 dmg, 1 heal, 1 dodge, bitmask flagged
      {
        const { sim, f } = rig(['cat', 'hentopius'], 'classic');
        const [cat, hen] = f;
        cat.x = 0;
        hen.x = 0;
        cat.hp = 60;
        hen.ultCooldown = 0;
        stepEv(sim, { 1: PRESS_E });
        const slap = sim.skillEntities.findActiveByOwnerAndSkill(1, 'tentacle_slap')!;
        assert.ok(slap, 'Tentacle Slap spawned');
        assert.equal(slap.data.leapedMask, 0, 'leapedMask starts at 0');
        // Keep Cat airborne across thrust apex and full sweep
        cat.jumpDuration = 2.5;
        cat.jumpTimer = 2.5;
        const evs: ReturnType<typeof sim.drainEvents> = [];
        for (let t = 0; t < Math.ceil((TENTACLE_WHIP_APEX_SEC + TENTACLE_SWEEP_SEC + 0.2) / DT); t++) {
          evs.push(...stepEv(sim));
        }
        assert.equal(cat.hp, 60 + CAT_LEAP_DODGE_HEAL, 'Heals exactly once across thrust + sweep');
        assert.equal(evs.filter((e) => e.type === 'cat_leap_heal' && e.team === 0).length, 1, 'Exactly 1 cat_leap_heal event');
        assert.equal(evs.filter((e) => e.type === 'dodge' && e.team === 0).length, 1, 'Exactly 1 dodge event');
        assert.equal(Number(slap.data.leapedMask ?? 0), 1 << cat.id, 'leapedMask bit set for Cat');
        assert.equal(slap.data.sweepHit, true, 'Sweep resolved against Cat');
      }

      // 2. Cat takes thrust on the ground, then leaps the sweep -> heals once, bitmask flagged
      {
        const { sim, f } = rig(['cat', 'hentopius'], 'classic');
        const [cat, hen] = f;
        cat.x = 0;
        hen.x = 0;
        cat.hp = 60;
        hen.ultCooldown = 0;
        stepEv(sim, { 1: PRESS_E });
        const slap = sim.skillEntities.findActiveByOwnerAndSkill(1, 'tentacle_slap')!;
        const evs: ReturnType<typeof sim.drainEvents> = [];
        for (let t = 0; t < 120 && !slap.data.thrustResolved; t++) evs.push(...stepEv(sim));
        assert.equal(cat.hp, 60 - TENTACLE_SLAP_DAMAGE, 'Grounded Cat takes thrust damage');
        assert.equal(Number(slap.data.leapedMask ?? 0), 0, 'Not flagged on grounded thrust hit');
        // Now leap before sweep touches Cat
        cat.jumpDuration = 1.0;
        cat.jumpTimer = 1.0;
        for (let t = 0; t < Math.ceil((TENTACLE_SWEEP_SEC + 0.2) / DT); t++) evs.push(...stepEv(sim));
        assert.equal(cat.hp, 60 - TENTACLE_SLAP_DAMAGE + CAT_LEAP_DODGE_HEAL, 'Leaping sweep heals once');
        assert.equal(evs.filter((e) => e.type === 'cat_leap_heal' && e.team === 0).length, 1, 'Exactly 1 heal on sweep leap');
        assert.equal(Number(slap.data.leapedMask ?? 0), 1 << cat.id, 'leapedMask flagged on sweep leap');
      }

      // 3. Two separate leaps on the same Tentacle Slap cast -> still heals only once
      {
        const { sim, f } = rig(['cat', 'hentopius'], 'classic');
        const [cat, hen] = f;
        cat.x = 0;
        hen.x = 0;
        cat.hp = 60;
        hen.ultCooldown = 0;
        stepEv(sim, { 1: PRESS_E });
        const slap = sim.skillEntities.findActiveByOwnerAndSkill(1, 'tentacle_slap')!;
        // First leap catches thrust
        cat.jumpDuration = 1.0;
        cat.jumpTimer = 1.0;
        const evs1: ReturnType<typeof sim.drainEvents> = [];
        for (let t = 0; t < 120 && !slap.data.thrustResolved; t++) evs1.push(...stepEv(sim));
        assert.equal(cat.hp, 60 + CAT_LEAP_DODGE_HEAL, 'First leap heals on thrust');
        // Simulate landing, then a second leap before sweep connects
        cat.jumpTimer = 0;
        stepEv(sim);
        cat.jumpDuration = 1.0;
        cat.jumpTimer = 1.0;
        const evs2: ReturnType<typeof sim.drainEvents> = [];
        for (let t = 0; t < Math.ceil((TENTACLE_SWEEP_SEC + 0.2) / DT); t++) evs2.push(...stepEv(sim));
        assert.equal(cat.hp, 60 + CAT_LEAP_DODGE_HEAL, 'Second leap on same cast grants NO second heal');
        assert.equal(evs2.filter((e) => e.type === 'cat_leap_heal' && e.team === 0).length, 0, 'Zero extra heals');
        assert.equal(evs2.filter((e) => e.type === 'dodge' && e.team === 0).length, 0, 'Zero extra dodge events');
      }

      // 4. A fresh second Tentacle Slap cast allows Cat to heal once again
      {
        const { sim, f } = rig(['cat', 'hentopius'], 'classic');
        const [cat, hen] = f;
        cat.x = 0;
        hen.x = 0;
        cat.hp = 60;
        hen.ultCooldown = 0;
        stepEv(sim, { 1: PRESS_E });
        cat.jumpDuration = 2.0;
        cat.jumpTimer = 2.0;
        for (let t = 0; t < Math.ceil((TENTACLE_WHIP_APEX_SEC + TENTACLE_SWEEP_SEC + 1.0) / DT); t++) stepEv(sim);
        assert.equal(cat.hp, 60 + CAT_LEAP_DODGE_HEAL, 'First cast healed once');
        hen.ultCooldown = 0;
        stepEv(sim, { 1: PRESS_E });
        cat.jumpDuration = 2.0;
        cat.jumpTimer = 2.0;
        for (let t = 0; t < Math.ceil((TENTACLE_WHIP_APEX_SEC + TENTACLE_SWEEP_SEC + 0.2) / DT); t++) stepEv(sim);
        assert.equal(cat.hp, 60 + 2 * CAT_LEAP_DODGE_HEAL, 'New Tentacle Slap cast heals once again');
      }

      // 5. 2v2: each airborne fighter has its own bit on leapedMask (Cat heals once; teammate dodges once)
      {
        const { sim, f } = rig(['cat', 'hentopius', 'witch', 'boar'], 'classic');
        const [cat0, hen, ally2, boar] = f;
        cat0.x = 0;
        ally2.x = 0.6;
        hen.x = 0;
        boar.x = 4.0;
        cat0.hp = 60;
        ally2.hp = 60;
        hen.ultCooldown = 0;
        stepEv(sim, { 1: PRESS_E });
        const slap = sim.skillEntities.findActiveByOwnerAndSkill(1, 'tentacle_slap')!;
        cat0.jumpDuration = 2.5;
        cat0.jumpTimer = 2.5;
        ally2.jumpDuration = 2.5;
        ally2.jumpTimer = 2.5;
        const evs: ReturnType<typeof sim.drainEvents> = [];
        for (let t = 0; t < Math.ceil((TENTACLE_WHIP_APEX_SEC + TENTACLE_SWEEP_SEC + 0.2) / DT); t++) {
          evs.push(...stepEv(sim));
        }
        assert.equal(cat0.hp, 60 + CAT_LEAP_DODGE_HEAL, 'Cat 0 healed once');
        assert.equal(ally2.hp, 60, 'Non-Cat ally takes 0 damage and no Cat Leap heal');
        assert.equal(
          Number(slap.data.leapedMask ?? 0),
          (1 << cat0.id) | (1 << ally2.id),
          'Both airborne fighter bits set independently on leapedMask',
        );
        assert.equal(evs.filter((e) => e.type === 'cat_leap_heal').length, 1, 'Exactly one cat_leap_heal event (Cat 0 only)');
        assert.equal(evs.filter((e) => e.type === 'dodge' && e.team === 0).length, 2, 'One dodge event per airborne fighter');
      }

      // 6. Netcode snapshot round-trip preserves leapedMask on active Tentacle Slap entity
      {
        const host = rig(['cat', 'hentopius'], 'classic');
        const [cat, hen] = host.f;
        cat.x = 0;
        hen.x = 0;
        cat.hp = 60;
        hen.ultCooldown = 0;
        stepEv(host.sim, { 1: PRESS_E });
        const slap = host.sim.skillEntities.findActiveByOwnerAndSkill(1, 'tentacle_slap')!;
        cat.jumpDuration = 2.5;
        cat.jumpTimer = 2.5;
        for (let t = 0; t < 120 && !slap.data.thrustResolved; t++) stepEv(host.sim);
        assert.equal(cat.hp, 60 + CAT_LEAP_DODGE_HEAL, 'Host healed Cat on thrust');
        assert.equal(Number(slap.data.leapedMask ?? 0), 1 << cat.id, 'Host set leapedMask');

        const snap = JSON.parse(JSON.stringify(host.sim.exportSnapshot())) as NetMatchSnapshot;
        const guest = rig(['cat', 'hentopius'], 'classic').sim;
        guest.applySnapshot(snap);
        const guestSlap = guest.skillEntities.findActiveByOwnerAndSkill(1, 'tentacle_slap')!;
        assert.ok(guestSlap, 'Guest restored active Tentacle Slap');
        assert.equal(Number(guestSlap.data.leapedMask ?? 0), 1 << cat.id, 'Snapshot preserved leapedMask');
        const guestCat = guest.getFighterById(0);
        const guestHpBefore = guestCat.hp;
        const guestEvs: ReturnType<typeof guest.drainEvents> = [];
        for (let t = 0; t < Math.ceil((TENTACLE_SWEEP_SEC + 0.2) / DT); t++) {
          guestEvs.push(...stepEv(guest));
        }
        assert.equal(guestCat.hp, guestHpBefore, 'Guest does not double-heal on sweep after snapshot import');
        assert.equal(guestEvs.filter((e) => e.type === 'cat_leap_heal').length, 0, 'No extra cat_leap_heal on guest');
      }
      void TENTACLE_SWEEP_DAMAGE;
    },
  ],
];

export const AI_REGRESSIONS: readonly Check[] = [
  [
    'the Witch goes back into her Ritual Circle for what a tick is worth, and a careless one whatever it burns',
    () => {
      const { witch, goIn, goOut } = ritualRig();
      const holds = (reads: boolean) => witchShouldHoldCircle(witch, 100, false, false, false, false, reads);
      const at = (inside: boolean, left: number, clock: number) => {
        if (inside) goIn();
        else goOut();
        witch.witchRitualTime = left;
        witch.witchTickTimer = clock;
        assert.equal(holds(false), true, 'Careless: always in');
        assert.equal(holds(true), ritualStillPays(witch, witch, clock));
        return holds(true);
      };
      const entry = witchRitualEntryClock();
      assert.equal(at(false, WITCH_RITUAL_DURATION_SEC, entry), true, 'Most of it left: back in');
      assert.equal(at(false, WITCH_RITUAL_FIRST_TICK_SEC + 0.3, entry), false, 'Burned for next to nothing: stays out');
      assert.equal(at(false, WITCH_RITUAL_FIRST_TICK_SEC - 0.1, entry), true, 'Gone before it burns: free');
      const dueSoon = WITCH_RITUAL_DRAIN_SEC - 0.05;
      assert.equal(at(true, WITCH_RITUAL_DURATION_SEC, dueSoon), true, 'A tick due with most of it left: pays it');
      assert.equal(at(true, 0.5, dueSoon), false, 'A tick due with little left: out of its way');
      assert.equal(at(true, 0.5, 0), true, 'Paid for, and gone before the next tick: stays');
    },
  ],
  [
    'a Sacred Sword cut down by Mr. Eyeballs is read where it comes out, as small as it is then',
    () => {
      let cut = 0;
      for (let off = -0.8; off <= 0.81; off += 0.1) {
        const { sim, state, gk, foe: witch } = swordRig('witch');
        gk.x = off;
        assert.equal(sim.summonWinion(witch), true);
        state.projectiles.length = 0;
        const sword = throwSwordOf(sim, gk);
        const read = shotPastGuards(state, 1, sword);
        assert.ok(read !== null, 'One Mr. Eyeball does not stop it');
        const readX = ballXAfter(read, ballArrivalSec(read, witch.z));
        for (let k = 0; k < 200 && sword.z > witch.z; k++) {
          // (she is out of its way, so it gets to her line)
          witch.x = -Math.sign(readX || 1) * 4;
          step(sim);
        }
        assert.ok(state.projectiles.includes(sword), 'It got through');
        close(sword.radius, read.radius, 'Its size');
        assert.ok(Math.abs(sword.x - readX) < 0.15, `Where it comes down: ${sword.x.toFixed(2)}, read ${readX.toFixed(2)}`);
        if (sword.radius < GK_SWORD_RADIUS) cut += 1;
      }
      assert.ok(cut > 5, `Cut down ${cut} times`);
    },
  ],
  [
    'a Solar Wind burning a Sacred Sword up is seen coming, as the match has it',
    () => {
      let burns = 0;
      let lets = 0;
      for (const windLeft of [0, 0.4, 0.8, 1.2, 1.6, 2.4]) {
        for (const off of [0, 0.4, 1, 2, 2.9]) {
          const { sim, state, gk, foe: sun } = swordRig('sun');
          sun.sunWindArmed = true;
          sun.sunWindTimer = windLeft;
          sun.x = -1;
          gk.x = sun.x + off;
          const read = windBurnsSword(swordThrownFrom(gk, gk.x), sun);
          const sword = throwSwordOf(sim, gk);
          for (let k = 0; k < 400 && state.projectiles.includes(sword) && !sword.isStuckSword && sun.hp === sun.maxHp; k++) step(sim);
          const burned = !state.projectiles.includes(sword) && sun.hp === sun.maxHp;
          assert.equal(read, burned, `${off} beside him, ${windLeft}s of wind left`);
          if (burned) burns += 1;
          else lets += 1;
        }
      }
      assert.ok(burns > 5 && lets > 5, `${burns} burned, ${lets} not`);
    },
  ],
  [
    "God's Knight keeps his Sacred Sword out of a blowing Solar Wind, sets off a waiting one, and never waits for a sword to lead his fist through it",
    () => {
      /** Does he throw, with the wind this far along? (0: waiting for its first ball) */
      const throws = (armed: boolean, windLeft: number): boolean => {
        const { sim, state, gk, foe: sun } = swordRig('sun');
        state.tick = 600;
        gk.x = sun.x = 0;
        gk.qCooldown = gk.throwLockout = 0;
        sun.sunWindArmed = armed;
        sun.sunWindTimer = windLeft;
        return computeTeacherAiInput(sim.getState(), 0).q;
      };
      assert.equal(throws(false, 0), true, 'No wind');
      assert.equal(throws(true, 0), true, 'Waiting: the sword sets it off');
      assert.equal(throws(true, 2.5), false, 'Blowing: it would burn up');
      assert.equal(throws(true, 0.3), true, 'Gone by the time it gets there');

      const { state, gk, foe: sun } = swordRig('sun');
      gk.ultCooldown = 0;
      assert.equal(godsHandPlan(state, 0).swordBurns, false);
      assert.ok(swordHerdX(gk, godsHandPlan(state, 0), 0) !== null, 'No wind: sword first');
      sun.sunWindArmed = true;
      sun.sunWindTimer = 2.5;
      const plan = godsHandPlan(state, 0);
      assert.equal(plan.swordBurns, true);
      assert.equal(swordHerdX(gk, plan, 0), null, 'In the wind: no sword to wait for');
    },
  ],
  [
    'rooted in his Sunray, Sun does not count a sword his Solar Wind burns up; on his feet he does',
    () => {
      const { sim, state, gk, foe: sun } = swordRig('sun');
      gk.x = sun.x = 0;
      sun.sunWindArmed = true;
      const sword = throwSwordOf(sim, gk);
      assert.equal(windBurnedSwords(state, 1, [sword]).size, 0, 'On his feet');
      sun.sunrayTimer = 2;
      assert.equal(windBurnedSwords(state, 1, [sword]).has(sword), true, 'In his beam');
      sun.sunWindArmed = false;
      assert.equal(windBurnedSwords(state, 1, [sword]).size, 0, 'No wind');
    },
  ],
  [
    'a Skeleton after a Sun\'s teammate is caught by his wind only when its way reaches him',
    () => {
      const { sim, f } = rig(['sun', 'skelly_belly', 'boar', 'witch']);
      const [sun, skelly, boar] = f;
      sun.x = 0;
      sun.sunWindArmed = true;
      boar.x = 3;
      const skel = privates(sim).spawnSkeleton(skelly.id, 0, sun.z - SOLAR_WIND_RADIUS + 0.2, 'q', false, 0);
      Object.assign(skel, { targetSlot: boar.id, dirX: 0, dirZ: 1 });
      assert.equal(skeletonWindSun(skel, boar, f), sun, 'Walking over him on its way');
      Object.assign(skel, { dirX: 1, dirZ: 0 });
      assert.equal(skeletonWindSun(skel, boar, f), null, 'Strictly after the teammate');
      Object.assign(skel, { targetSlot: sun.id });
      assert.equal(skeletonWindSun(skel, sun, f), sun, 'After him');
      sun.sunWindArmed = false;
      assert.equal(skeletonWindSun(skel, sun, f), null, 'No wind up');
    },
  ],
  [
    'a Skeleton after our teammate is a lane to keep out of, not a hunter of ours',
    () => {
      const { sim, state, f } = rig(['boar', 'skelly_belly', 'witch', 'cat']);
      const [boar, skelly, witch] = f;
      const skel = privates(sim).spawnSkeleton(skelly.id, 0, boar.z - 3, 'q', true, 0);
      skel.targetSlot = witch.id;
      const read = enemySkeletons(teamAiView(state, 0), boar);
      assert.deepEqual(read.map((r) => r.hunter), [false]);
      Object.assign(skel, { latched: true, latchTargetId: 0 });
      assert.equal(enemySkeletons(teamAiView(state, 0), boar).length, 0, 'Busy with our teammate');
      skel.targetSlot = boar.id;
      assert.deepEqual(enemySkeletons(teamAiView(state, 0), boar).map((r) => r.latched), [true], 'On us');
    },
  ],
  [
    'a 2-hit Bone Wall takes two plain hits whatever the damage: the first two Ink globs, not the third',
    () => {
      const { sim, state, f } = rig(['skelly_belly', 'hentopius']);
      assert.equal(sim.summonBoneWall(f[0]), true);
      const wall = state.boneWalls.find((w) => w.active)!;
      assert.equal(wall.hitsLeft, 2, '2-hit Bone Wall');
      const glob1 = sim.spawnInkGlob(f[1]);
      const glob2 = sim.spawnInkGlob(f[1]);
      const glob3 = sim.spawnInkGlob(f[1]);
      Object.assign(glob1, { x: wall.x, z: wall.z - 1, vx: 0, vz: 8 });
      Object.assign(glob2, { x: wall.x, z: wall.z - 2, vx: 0, vz: 8 });
      Object.assign(glob3, { x: wall.x, z: wall.z - 3, vx: 0, vz: 8 });
      // 2-hit Bone Wall absorbs the first two globs regardless of damage; the third passes through
      assert.equal(boneWallGuarded(state, 0, [glob1]).size, 1, '2-hit wall absorbs the first glob');
      const guardedAll = boneWallGuarded(state, 0, [glob1, glob2, glob3]);
      assert.equal(guardedAll.has(glob1), true, 'First glob is absorbed');
      assert.equal(guardedAll.has(glob2), true, 'Second glob is absorbed and breaks the wall');
      assert.equal(guardedAll.has(glob3), false, 'Third glob passes through after the wall breaks');
    },
  ],
  [
    'the AI reads a 2-hit Bone Wall as the engine plays it: first two shots to touch the bones, their real edge',
    () => {
      // Each shot: how far short of the wall it starts, how far to its side, how fast, and its damage
      type Shot = { back: number; side: number; speed: number; damage?: number };
      const play = (label: string, shots: Shot[]) => {
        const { sim, state, f } = rig(['skelly_belly', 'hentopius']);
        const [skelly, hen] = f;
        assert.equal(sim.summonBoneWall(skelly), true);
        const wall = state.boneWalls.find((w) => w.active)!;
        const toward = Math.sign(skelly.z - hen.z);
        const balls = shots.map(({ back, side, speed, damage }) => {
          const p = sim.spawnInkGlob(hen);
          Object.assign(p, { x: wall.x + side, z: wall.z - toward * back, vx: 0, vz: toward * speed });
          if (damage !== undefined) p.damage = damage;
          return p;
        });
        // (as every caller hands them over: by arrival at us)
        const sorted = [...balls].sort((a, b) => ballArrivalSec(a, skelly.z) - ballArrivalSec(b, skelly.z));
        const guarded = boneWallGuarded(state, 0, sorted);
        // Skelly well out of the way: whatever goes past his line got through
        skelly.x = wall.x > 0 ? -4 : 4;
        const through = new Set<number>();
        for (let i = 0; i < 120; i++) {
          step(sim);
          for (const p of sim.getState().projectiles) if ((p.z - wall.z) * toward > 0.8) through.add(p.id);
        }
        balls.forEach((p, i) => assert.equal(guarded.has(p), !through.has(p.id), `${label}: shot ${i}`));
        return balls.map((p) => guarded.has(p));
      };
      assert.deepEqual(play('two huge hits absorbed', [{ back: 2, side: 0, speed: 8, damage: 500 }, { back: 3.5, side: 0, speed: 8, damage: 500 }]), [true, true]);
      assert.deepEqual(
        play('two slow shots at the bones, a fast one that would be at us first', [
          { back: 1.2, side: 0, speed: 3 },
          { back: 1.8, side: 0, speed: 3 },
          { back: 5.5, side: 0.4, speed: 12 },
        ]),
        [true, true, false],
      );
      const { sim: other, f: two } = rig(['skelly_belly', 'hentopius']);
      const glob = other.spawnInkGlob(two[1]);
      const r = glob.halfWidth ?? glob.radius;
      // Its outer bones end a little short of its half width
      const edge = (BONE_WALL_HALF_WIDTH * 1.18) / 1.25;
      assert.deepEqual(play('just past the edge', [{ back: 2, side: edge + r + 0.02, speed: 8 }]), [false]);
      assert.deepEqual(
        play('two grazes break it for the third one', [
          { back: 1.8, side: edge + r - 0.02, speed: 8 },
          { back: 2.8, side: edge + r - 0.02, speed: 8 },
          { back: 4.2, side: 0, speed: 8 },
        ]),
        [true, true, false],
      );
    },
  ],
  [
    'a 2-hit Bone Wall a Tentacle Slap is about to break (thrust + sweep = 2 hits) is no cover from shots behind it, and Hentopius AI uses Ink instead of wasting Tentacle Slap on a Bone Wall',
    () => {
      // 1. Once a Tentacle Slap is already cast into a 2-hit Bone Wall, thrust + sweep breaks it (2 hits),
      //    so shots arriving behind it are NOT covered and no extra ball is needed to pop it
      {
        const { sim, state, f } = rig(['skelly_belly', 'hentopius']);
        const [skelly, hen] = f;
        assert.equal(sim.summonBoneWall(skelly), true);
        const wall = state.boneWalls.find((w) => w.active)!;
        hen.x = wall.x;
        const toward = Math.sign(skelly.z - hen.z);
        const glob1 = sim.spawnInkGlob(hen);
        const glob2 = sim.spawnInkGlob(hen);
        Object.assign(glob1, { x: wall.x, z: wall.z - toward * 4.5, vx: 0, vz: toward * 8 });
        Object.assign(glob2, { x: wall.x, z: wall.z - toward * 5.5, vx: 0, vz: toward * 8 });
        state.projectiles.length = 0;
        assert.equal(bestEnemyBoneWallToPop(state, hen, skelly)?.id, wall.id, 'Worth popping with Ink');
        assert.equal(boneWallGuarded(state, 0, [glob1, glob2]).size, 2, '2-hit wall covers both globs alone');
        hen.ultCooldown = 0;
        step(sim, { 1: { ...IDLE, ult: true } });
        assert.ok((state.skillEntities ?? []).some((e) => e.skillId === 'tentacle_slap'), 'Slap out');
        assert.equal(boneWallGuarded(state, 0, [glob1]).has(glob1), false, 'Thrust + sweep breaks the 2-hit wall before glob1');
        assert.equal(bestEnemyBoneWallToPop(state, hen, skelly), null, 'Active slap already breaks the 2-hit wall');
      }

      // 2. Hentopius AI scales Bone Wall discipline across difficulty (Chill < Normal < Sweaty < Perfect=100%):
      //    Perfect NEVER wastes Tentacle Slap on a regular Bone Wall (uses Ink Q instead, then slaps once
      //    in-flight Ink globs will break the wall), and ONLY intentionally breaks a wall with E in rare
      //    high-value spots when Ink is down (active Requiem wall-spawner or 2v2 teammate's blocked Sunray)
      {
        const { sim, state, f } = rig(['skelly_belly', 'hentopius']);
        const [skelly, hen] = f;
        for (let i = 0; i < 60; i++) step(sim);
        skelly.x = 0;
        hen.x = 0;
        hen.ultCooldown = 0;
        hen.qCooldown = 1.5;
        hen.attackTimer = 1.5;
        // Pick a decision window where even Chill's abilityRate roll passes on an open lane, so the
        // 100-wall sweep below measures pure Bone Wall discipline across all four difficulties.
        while (!computeAiInput(state, 1, 1 / 60, 'chill').ult) {
          state.tick += 32;
        }
        assert.equal(sim.summonBoneWall(skelly), true);
        const wall = state.boneWalls.find((w) => w.active)!;

        // Across 100 distinct Bone Wall IDs, accidental wall-slaps scale monotonically down with difficulty
        const counts = { chill: 0, normal: 0, sweaty: 0, perfect: 0 };
        const origWallId = wall.id;
        for (let wid = 100; wid < 200; wid++) {
          wall.id = wid;
          for (const diff of ['chill', 'normal', 'sweaty', 'perfect'] as const) {
            if (computeAiInput(state, 1, 1 / 60, diff).ult) counts[diff] += 1;
          }
        }
        wall.id = origWallId;
        assert.equal(counts.perfect, 0, 'Perfect AI must NEVER accidentally waste Tentacle Slap into a regular Bone Wall');
        assert.ok(counts.sweaty < counts.normal, `Sweaty (${counts.sweaty}) must slap walls less often than Normal (${counts.normal})`);
        assert.ok(counts.normal < counts.chill, `Normal (${counts.normal}) must slap walls less often than Chill (${counts.chill})`);
        assert.ok(counts.sweaty <= 20, `Sweaty should rarely slip up against Bone Walls (got ${counts.sweaty}/100)`);
        assert.ok(counts.normal >= 20 && counts.normal <= 60, `Normal should partially hold E vs Bone Walls (got ${counts.normal}/100)`);
        assert.ok(counts.chill >= 60, `Chill should frequently slap into Bone Walls (got ${counts.chill}/100)`);

        // When Ink Q IS ready, Perfect Hentopius uses Ink Q (not Tentacle Slap!) to break through the Bone Wall
        hen.qCooldown = 0;
        hen.attackTimer = 0;
        const inkTurn = computeAiInput(state, 1, 1 / 60, 'perfect');
        assert.equal(inkTurn.q, true, 'Perfect Hentopius fires Ink Q to break through the Bone Wall');
        assert.equal(inkTurn.ult, false, 'Perfect Hentopius holds Tentacle Slap until Ink breaks the Bone Wall');

        // Rare optimal YES: Skelly is channeling Requiem behind a fresh Bone Wall AND Ink is on long cooldown ->
        // Perfect chooses to smash the Requiem spawner wall with Tentacle Slap (thrust + sweep = 2 hits)
        skelly.skellyRequiem = true;
        hen.qCooldown = 2.0;
        hen.attackTimer = 2.0;
        assert.equal(
          computeAiInput(state, 1, 1 / 60, 'perfect').ult,
          true,
          'Perfect Hentopius smashes an active Requiem Bone Wall with Tentacle Slap when Ink is on long cooldown',
        );
        // ...but if Ink IS ready during Requiem, Perfect still uses Ink Q instead of spending E!
        hen.qCooldown = 0;
        hen.attackTimer = 0;
        const requiemInk = computeAiInput(state, 1, 1 / 60, 'perfect');
        assert.equal(requiemInk.q, true, 'Perfect still prefers Ink Q over E to break a Requiem wall when Ink is ready');
        assert.equal(requiemInk.ult, false, 'Perfect holds E during Requiem when Ink Q is ready');
        skelly.skellyRequiem = false;

        // Once 2 Ink globs are already in flight and will break the 2-hit Bone Wall before the whip arrives,
        // the lane is clear and Hentopius can follow up with Tentacle Slap!
        const toward = Math.sign(skelly.z - hen.z);
        const g1 = sim.spawnInkGlob(hen);
        const g2 = sim.spawnInkGlob(hen);
        Object.assign(g1, { x: wall.x, z: wall.z - toward * 1.2, vx: 0, vz: toward * 15.5 });
        Object.assign(g2, { x: wall.x, z: wall.z - toward * 2.2, vx: 0, vz: toward * 15.5 });
        const followUp = computeAiInput(state, 1, 1 / 60, 'perfect');
        assert.equal(followUp.ult, true, 'Perfect Hentopius casts Tentacle Slap once in-flight Ink globs will break the wall first');
      }
    },
  ],
  [
    'two balls on their way to a 2-hit Bone Wall are enough (one is not), and a raging boulder behind them comes at full size',
    () => {
      const { sim, state, f } = rig(['skelly_belly', 'boar']);
      const [skelly, boar] = f;
      assert.equal(sim.summonBoneWall(skelly), true);
      const wall = state.boneWalls.find((w) => w.active)!;
      const toward = Math.sign(skelly.z - boar.z);
      assert.equal(bestEnemyBoneWallToPop(state, boar, skelly)?.id, wall.id, 'Worth popping');
      const rock1 = ballAt(sim, boar, skelly, 3, 8);
      Object.assign(rock1, { x: wall.x, z: wall.z - toward * 1.5 });
      assert.equal(bestEnemyBoneWallToPop(state, boar, skelly)?.id, wall.id, 'One plain ball only chips 2->1: still needs one more');
      const rock2 = ballAt(sim, boar, skelly, 3, 8);
      Object.assign(rock2, { x: wall.x, z: wall.z - toward * 2.5 });
      assert.equal(bestEnemyBoneWallToPop(state, boar, skelly), null, 'Two balls in flight: already as good as broken');
      const boulder: Projectile = { ...rock1, id: rock1.id + 1000, isUltimate: true, damage: 18, z: wall.z - toward * 4 };
      const alone = shotPastGuards(state, 0, boulder);
      assert.equal(alone?.radius, boulder.radius * ULT_WINION_SHRINK_MULT, 'Alone against 2-hit wall: punches through shrunk');
      assert.equal(alone?.damage, 9, 'Alone against 2-hit wall: punches through at half damage');
      const { broken } = boneWallReads(state, 0, [rock1, rock2, boulder]);
      assert.equal(broken.get(wall.id)?.by, rock2);
      const behind = shotPastGuards(state, 0, boulder, broken);
      assert.equal(behind?.radius, boulder.radius, 'Behind the two rocks: whole');
      assert.equal(behind?.damage, 18, 'Behind the two rocks: full damage');
    },
  ],
  [
    'AI refuses to waste 1-hit Q on a 2-hit Bone Wall about to expire before 2 shots can land, while 2-hit Q (GK Sword) still breaks it',
    () => {
      const { sim, state, f } = rig(['skelly_belly', 'demzo']);
      const [skelly, demzo] = f;
      assert.equal(sim.summonBoneWall(skelly), true);
      const wall = state.boneWalls.find((w) => w.active)!;
      // Only 0.9s left on a 2-hit wall: Demzo (1.0s Q CD) cannot land 2 hits before it expires
      wall.age = wall.maxDuration - 0.9;
      demzo.ultCooldown = 5;
      assert.equal(bestEnemyBoneWallToPop(state, demzo, skelly), null, 'Demzo does not waste 1-hit Q on expiring 2-hit wall');
      // Chipped to 1 hit: now 1 shot easily arrives in time (~0.4s)
      wall.hitsLeft = 1;
      assert.equal(bestEnemyBoneWallToPop(state, demzo, skelly)?.id, wall.id, 'Demzo finishes chipped 1-hit wall in time');

      // GK Sacred Sword (worth 2 hits) breaks a fresh 2-hit wall in 1 shot even with 0.9s left
      const gkRig = rig(['skelly_belly', 'gods_knight']);
      assert.equal(gkRig.sim.summonBoneWall(gkRig.f[0]), true);
      const gkWall = gkRig.state.boneWalls.find((w) => w.active)!;
      gkWall.age = gkWall.maxDuration - 0.9;
      gkRig.f[1].qCooldown = 0;
      gkRig.f[1].attackTimer = 0;
      assert.equal(bestEnemyBoneWallToPop(gkRig.state, gkRig.f[1], gkRig.f[0])?.id, gkWall.id, 'GK breaks 2-hit wall in 1 sword');
    },
  ],
  [
    "a 2v2 AI reads both enemies' Yarn Patches",
    () => {
      const { state, f } = rig(['boar', 'cat', 'witch', 'sun']);
      const [boar, cat, , sun] = f;
      Object.assign(cat, { yarnPatchX: boar.x + 1, yarnPatchZ: boar.z, yarnPatchTimer: 2 });
      cat.x = -5;
      sun.x = boar.x;
      const view = teamAiView(state, 0);
      const patch = enemyYarnPatch({ ...view, fighters: [boar, sun] } as GameState, 0);
      assert.ok(patch && Math.abs((patch.a + patch.b) / 2 - cat.yarnPatchX) < 1e-9, "The other enemy's patch");
    },
  ],
  [
    'Skelly Belly holds his Requiem for a Bone Wall that is ready, never for one his W-off replay will not raise',
    () => {
      /** Does he call it, with an army of skulls about to time out? */
      const calls = (wOn: boolean, wCooldown: number): boolean => {
        const { sim, state, f } = rig(['skelly_belly', 'cat']);
        sim.setSkillEnabled(0, 'w', wOn);
        const skullCount = Math.min(REQUIEM_ARMY_SKULLS, SKULL_MAX_PER_TEAM);
        const skulls = Array.from({ length: skullCount }, (_, k) => privates(sim).spawnSkullMarker(0, -2 + k * 0.5, 2));
        for (let t = 0; t <= SKULL_TRANSITION_SEC / DT; t++) step(sim);
        for (const skull of skulls) skull!.lifeTimer = 0.5;
        state.tick = 600;
        f[0].ultCooldown = 0;
        f[0].wCooldown = wCooldown;
        return computeTeacherAiInput(sim.getState(), 0).ult;
      };
      assert.equal(calls(true, 5), true, 'No wall for a while: now');
      assert.equal(calls(true, 0), false, 'The wall first');
      assert.equal(calls(false, 0), true, 'W off: no wall is coming');
    },
  ],
  [
    'a Deathmatch is not over when its first clock runs out',
    () => {
      const { sim, state } = rig(['boar', 'cat'], 'classic', true);
      state.timeRemaining = 2;
      assert.equal(playTimeLeft(state), 2 + DEATHMATCH_OVERTIME_DURATION_SEC);
      startOvertime(sim);
      assert.equal(playTimeLeft(state), state.timeRemaining);
      assert.equal(playTimeLeft(rig(['boar', 'cat']).state), rig(['boar', 'cat']).state.timeRemaining);
    },
  ],
  [
    'a Tentacle Slap already sweeping is still coming: run past its end, or know when it lands',
    () => {
      const { f, sim } = rig(['boar', 'hentopius']);
      const me = f[0];
      const { playerMinX, playerMaxX } = sim.getCourt();
      const startAt = TENTACLE_WHIP_APEX_SEC;
      const sweep = { dir: 1, startAt };
      const slap = { laneX: -1.5, elapsed: startAt, halfWidth: TENTACLE_SWEEP_HALF_WIDTH, sweep };
      assert.equal(sweepReachesIn(-3, me.radius, slap, sweep, playerMaxX), Infinity, 'It slides the other way');
      const near = sweepReachesIn(-0.5, me.radius, slap, sweep, playerMaxX);
      const far = sweepReachesIn(0.5, me.radius, slap, sweep, playerMaxX);
      assert.ok(near < far && far <= TENTACLE_SWEEP_SEC, `Nearer first: ${near} then ${far}`);
      me.x = -3;
      assert.equal(slapEscapeSpot(me, slap, 0, playerMinX, playerMaxX), null, 'Nothing to leave');
    },
  ],
  [
    'every 2v2 slot AI answers with finite sticks under both enemies\' skills',
    () => {
      for (const lineup of [
        ['sun', 'skelly_belly', 'cat', 'hentopius'],
        ['demzo', 'sun', 'skelly_belly', 'cat'],
      ] as const) {
        const { sim, state } = rig(lineup, 'standard');
        for (let k = 0; k < 900 && state.phase === 'playing'; k++) {
          const inputs = state.fighters.map((_, slot) => computeSlotAiInput(state, slot, DT, 'perfect'));
          for (const input of inputs) assert.ok(Math.abs(input.moveX) <= 1, `Stick ${input.moveX}`);
          sim.stepWithInputs(inputs, DT);
        }
      }
    },
  ],
  [
    'a 2v2 AI splits up from its teammate only once a Hellfire column beside it is all the way past',
    () => {
      for (const level of ['normal', 'sweaty', 'perfect'] as const) {
        const { sim, state, f } = rig(['hentopius', 'demzo', 'witch', 'cat']);
        const [self, demzo, ally, cat] = f;
        demzo.ultCooldown = 0;
        step(sim, { 1: { ...IDLE, ult: true } });
        const [col, ...others] = state.projectiles.filter((p) => p.ownerTeam === 1);
        for (const other of others) sim.removeProjectile(other);
        // Its middle is just past them, its back half still to come, on the side they would step to
        self.x = 0;
        ally.x = -0.3;
        demzo.x = cat.x = 4;
        Object.assign(col, { spreadLane: undefined, x: self.radius + col.halfWidth! + 0.35, z: self.z + Math.sign(col.vz) * 0.2 });
        const hp = self.hp;
        for (let k = 0; k < 150; k++) {
          const input = computeSlotAiInput(state, 0, DT, level, (view, team) => computeTeacherAiInput(view, team));
          step(sim, { 0: { ...IDLE, moveX: input.moveX } });
        }
        assert.equal(self.hp, hp, `${level}: never into it`);
        assert.ok(Math.abs(self.x - ally.x) > 1, `${level}: and apart once it is gone (${self.x - ally.x})`);
      }
    },
  ],
  [
    'whoever threw a Hellfire gets clear of a column sent back at them: Flicked, or parried by a Divine Aegis or a Rage dash',
    () => {
      for (const [by, sendBack] of SENDS_FIRE_BACK) {
        /** The HP Demzo loses from `x` on, playing or standing there, and where the column crossed their line */
        const pass = (x: number, plays: boolean): { lost: number; at: number } => {
          const { sim, state, f } = rig(['demzo', by]);
          const [demzo, foe] = f;
          demzo.ultCooldown = 0;
          step(sim, { 0: { ...IDLE, ult: true } });
          const col = state.projectiles.find((p) => p.spreadLane === 0);
          assert.ok(col, 'The middle column');
          for (const other of state.projectiles.filter((p) => p !== col)) sim.removeProjectile(other);
          Object.assign(col, { x: foe.x, z: foe.z + col.radius + foe.radius });
          privates(sim)[sendBack](col, foe);
          demzo.x = x;
          const hp = demzo.hp;
          let at = col.x;
          for (let k = 0; k < 600 && state.projectiles.includes(col); k++) {
            if (col.z < demzo.z) at = col.x;
            step(sim, { 0: { ...IDLE, moveX: plays ? computeTeacherAiInput(state, 0).moveX : 0 } });
          }
          return { lost: hp - demzo.hp, at };
        };
        const { at } = pass(PLAYER_MIN_X, false);
        const spot = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, at));
        assert.ok(pass(spot, false).lost > 0, `${sendBack}: it burns whoever stays where it comes down`);
        assert.equal(pass(spot, true).lost, 0, `${sendBack}: the AI steps out of its way`);
      }
    },
  ],
  [
    'Demzo Classic AI skips full-HP dodgeable Hellfire siphon (-3 net HP), siphons when injured or trapped, and keeps siphonBerth when reserving Siphon for Sunray',
    () => {
      // Helper: place one enemy Hellfire column heading straight down lane `colX` at distance `gap` ahead of Demzo 0
      const setupSingleColumn = (hp: number, colX: number, gap: number, inHellfire = false) => {
        const { sim, state, f } = rig(['demzo', 'demzo'], 'classic');
        const [d0, d1] = f;
        d0.x = 0;
        d1.x = 0;
        d0.hp = hp;
        d0.wCooldown = 0;
        d0.inHellfire = inHellfire;
        d1.ultCooldown = 0;
        step(sim, { 1: { ...IDLE, ult: true } });
        // Past the opening 24-tick Classic W gate so `wReady` is live
        state.tick = 40;
        const cols = state.projectiles.filter((p) => p.visualType === 'demzo_hellfire');
        const col = cols[0];
        for (const other of cols) if (other !== col) sim.removeProjectile(other);
        col.spreadLane = undefined;
        col.vx = 0;
        col.x = colX;
        col.z = d0.z - gap;
        return { sim, state, d0, col };
      };

      // 1. Full HP with enough lead to walk clear (front edge ~1.9u away, inside SIPHON_CLASSIC_ARM_RANGE):
      //    teacher steps aside cleanly instead of taking -3 HP lingering burn
      {
        const { state } = setupSingleColumn(100, 0, 3.2, false);
        const inp = computeTeacherAiInput(state, 0);
        assert.equal(inp.w, false, 'Full HP with room to dodge: skip wasteful Hellfire siphon');
        assert.ok(Math.abs(inp.moveX) > 0.2, 'Steps aside into the clear lane instead');
      }

      // 2. Full HP when too close to walk out in time (trapped / dodgeFails) or already inside fire:
      //    teacher DOES press W to extinguish instead of eating direct column ticks
      {
        const { state } = setupSingleColumn(100, 0, 2.0, false);
        const inp = computeTeacherAiInput(state, 0);
        assert.equal(inp.w, true, 'Full HP when trapped (dodgeFails): siphon to avoid direct column ticks');
      }
      {
        const { state } = setupSingleColumn(100, 0, 1.5, true);
        const inp = computeTeacherAiInput(state, 0);
        assert.equal(inp.w, true, 'Full HP when already inside Hellfire: siphon to extinguish');
      }

      // 3. Injured (60 HP -> +5 heal vs 3 burn = +2 net HP + 1 stack) and grab safe: teacher DOES press W
      {
        const { state } = setupSingleColumn(60, 0, 3.2, false);
        const inp = computeTeacherAiInput(state, 0);
        assert.equal(inp.w, true, 'Injured with net-positive heal & safe grab: siphon Hellfire column');
      }

      // 4. Standard Demzo reserving Soul Siphon for Sun's upcoming Sunray keeps siphonBerth around a stray enemy Hellfire column
      {
        const { sim, state, f } = rig(['demzo', 'sun', 'cat', 'demzo'], 'standard');
        const [d0, sun, , foeDemzo] = f;
        d0.x = 0;
        sun.x = -0.3;
        foeDemzo.x = 3.5;
        d0.hp = 80;
        d0.wCooldown = 0;
        d0.demzoSiphonArmed = true;
        sun.ultCooldown = 0.5;
        foeDemzo.ultCooldown = 0;
        step(sim, { 3: { ...IDLE, ult: true } });
        const cols = state.projectiles.filter((p) => p.visualType === 'demzo_hellfire');
        const col = cols[0];
        for (const other of cols) if (other !== col) sim.removeProjectile(other);
        col.spreadLane = undefined;
        col.vx = 0;
        // Put the column just outside body collision (~1.6u off center) but inside SIPHON_AUTO_RANGE (2.0u from its box edge)
        col.x = -1.6;
        col.z = d0.z - 2.6;
        const view = teamAiView(state, 0);
        assert.equal(view.fighters[1].warriorId, 'sun', 'Target view sees enemy Sun');
        const trace = { want: 0 };
        const inp = computeTeacherLabel(view, 0, trace);
        assert.ok(trace.want > 0.8 && inp.moveX > 0, `Reserving Siphon for Sunray: steers away (+x) from Hellfire column (want=${trace.want}, moveX=${inp.moveX})`);

        // Control: when Sun's Sunray is far off cooldown, Demzo does not need siphonBerth and stays/tracks toward Sun (-x)
        sun.ultCooldown = 99;
        const ctrlTrace = { want: 0 };
        computeTeacherLabel(teamAiView(state, 0), 0, ctrlTrace);
        assert.ok(ctrlTrace.want < trace.want - 0.5, `Control (no Sunray reserve): no siphonBerth push right (ctrl=${ctrlTrace.want}, reserve=${trace.want})`);
      }
    },
  ],
  [
    'AI accounts for Divine Aegis blocking Sunray without consuming parryHits',
    () => {
      const sync = (sim: GameSimulation) => (sim as unknown as { syncHudSummary: () => void }).syncHudSummary();

      // 1. Sun holds Sunray against raised Divine Aegis (waiting & active), still throws Q, and beams once Aegis drops
      {
        const { sim, state, f } = rig(['sun', 'gods_knight']);
        const [sun, gk] = f;
        for (let t = 0; t < 45; t++) step(sim);
        sun.x = gk.x = 0;
        sun.sunWindArmed = true;
        sun.ultCooldown = 0;
        sun.qCooldown = 0;
        gk.ultCooldown = 99; // isolate Aegis decision from God's Hand standoff
        gk.wCooldown = 0;
        assert.equal(sunShouldHoldRayForAegis(true, 0, false, 40), true);
        assert.equal(sunShouldHoldRayForAegis(true, 1.5, false, 40), true);
        assert.equal(sunShouldHoldRayForAegis(true, 1.5, true, 1.0), false);
        assert.equal(sunShouldHoldRayForAegis(true, 0, true, 3.0), false);

        // Waiting Aegis
        sim.spawnDivineAegis(gk);
        sync(sim);
        const aegis = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis')!;
        const waitingInp = computeTeacherAiInput(state, 0);
        assert.equal(waitingInp.ult, false, 'Sun holds Sunray against a waiting Divine Aegis');
        assert.equal(waitingInp.q, true, 'Sun still throws Q Solar Orb against a waiting Aegis');
        const obsWait = buildObservation(state, 0, captureWorld(state, 0, null));
        assert.equal(obsWait.length, OBS_SIZE, 'OBS_SIZE unchanged');
        assert.equal(OBS_SIZE, 430);

        // Active ticking Aegis
        aegis.data.parryTimer = 1.5;
        sync(sim);
        assert.equal(computeTeacherAiInput(state, 0).ult, false, 'Sun holds Sunray against a ticking Divine Aegis');

        // Aegis gone -> Sun casts Sunray immediately
        sim.skillEntities.cancelEntity(aegis.id, 'round_reset', sim);
        sync(sim);
        assert.equal(computeTeacherAiInput(state, 0).ult, true, 'Sun casts Sunray once Divine Aegis drops');
      }

      // 2. Sun cancels Sunray to dodge a non-lethal 5-dmg shot when GK has Divine Aegis up (control: holds without Aegis)
      {
        const { sim, state, f } = rig(['sun', 'gods_knight']);
        const [sun, gk] = f;
        for (let t = 0; t < 45; t++) step(sim);
        sun.x = gk.x = 0;
        sun.sunrayTimer = 2.0;
        sun.sunrayX = gk.x;
        sun.ultCooldown = 3.0;
        sun.qCooldown = 0.8;
        gk.ultCooldown = 99;
        const incoming = ballAt(sim, gk, sun, 0.35 * 14, 14);
        incoming.damage = 5;

        // Control: no Aegis -> stays rooted because beam is on target
        assert.equal(sunrayShieldedByAegis(false, 0, sun.sunrayTimer), false);
        assert.equal(computeTeacherAiInput(state, 0).ult, false, 'Control: Sun stays rooted when beaming unshielded target');
        const ctrlReads = { requiemDrop: false, sunrayCancel: false, urgent: false };
        buildObservation(state, 0, captureWorld(state, 0, null), new Float32Array(OBS_SIZE), ctrlReads);
        assert.equal(ctrlReads.sunrayCancel, false, 'Control: obs sunrayCancel stays false without Aegis');

        // With Aegis up -> beam is shielded so Sun cancels defensively to dodge
        sim.spawnDivineAegis(gk);
        sync(sim);
        assert.equal(sunrayShieldedByAegis(true, 0, sun.sunrayTimer), true);
        assert.equal(computeTeacherAiInput(state, 0).ult, true, 'Sun cancels Sunray to dodge when GK Aegis blocks beam');
        const aegisReads = { requiemDrop: false, sunrayCancel: false, urgent: false };
        buildObservation(state, 0, captureWorld(state, 0, null), new Float32Array(OBS_SIZE), aegisReads);
        assert.equal(aegisReads.sunrayCancel, true, 'Obs sunrayCancel triggers when GK Aegis shields beam');
      }

      // 3. God's Knight holds ground inside Sunray while Aegis covers it, steps clear right before expiry if Sunray outlasts Aegis
      {
        const { sim, state, f } = rig(['gods_knight', 'sun']);
        const [gk, sun] = f;
        for (let t = 0; t < 45; t++) step(sim);
        gk.x = sun.x = 0;
        gk.qCooldown = 99;
        gk.attackTimer = 99;
        sun.qCooldown = 99;
        sun.attackTimer = 99;
        sun.sunrayTimer = 1.2;
        sun.sunrayX = gk.x;
        sun.sunrayPushTimer = 0;
        sun.sunrayAegisDistance = 10;
        sim.spawnDivineAegis(gk);
        const aegis = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis')!;

        // Covered by ticking Aegis (1.5s > AEGIS_SUNRAY_EXIT_LEAD_SEC)
        aegis.data.parryTimer = 1.5;
        sync(sim);
        assert.equal(blockerCoversSunray({ entity: aegis, x: gk.x, z: gk.z, radius: 0.5, parryTimer: 1.5 }, 1.2), true);
        assert.ok(Math.abs(computeTeacherAiInput(state, 0).moveX) < 0.1, 'GK holds ground while Aegis covers Sunray');

        // About to expire (0.2s) while Sunray lasts 1.2s -> steps clear
        aegis.data.parryTimer = 0.2;
        sync(sim);
        assert.equal(blockerCoversSunray({ entity: aegis, x: gk.x, z: gk.z, radius: 0.5, parryTimer: 0.2 }, 1.2), false);
        assert.ok(Math.abs(computeTeacherAiInput(state, 0).moveX) > 0.2, 'GK steps clear before Aegis expires under lingering Sunray');

        // Aegis outlasts Sunray (0.2s >= 0.15s) -> holds ground
        sun.sunrayTimer = 0.15;
        sync(sim);
        assert.equal(blockerCoversSunray({ entity: aegis, x: gk.x, z: gk.z, radius: 0.5, parryTimer: 0.2 }, 0.15), true);
        assert.ok(Math.abs(computeTeacherAiInput(state, 0).moveX) < 0.1, 'GK holds ground when Aegis outlasts Sunray');
      }

      // 4. God's Knight saves Aegis for imminent Sunray when God's Hand is on cooldown
      {
        const { sim, state, f } = rig(['gods_knight', 'sun']);
        const [gk, sun] = f;
        for (let t = 0; t < 45; t++) step(sim);
        gk.x = sun.x = 0;
        gk.wCooldown = 0;
        gk.ultCooldown = 3.0;
        sun.ultCooldown = 1.2;
        const orb = ballAt(sim, sun, gk, 0.38 * 14, 14);
        orb.damage = 10;
        sync(sim);
        assert.equal(computeTeacherAiInput(state, 0).w, false, "GK saves Aegis for imminent Sunray instead of a plain dodgeable orb");

        // Once Sunray is active and hits GK, GK raises Aegis immediately
        sim.removeProjectile(orb);
        sun.sunrayTimer = 2.0;
        sun.sunrayX = gk.x;
        sun.sunrayPushTimer = 0;
        sync(sim);
        assert.equal(computeTeacherAiInput(state, 0).w, true, 'GK raises Aegis immediately when Sunray hits');
      }

      // 5. 2v2 sunraySteerX steers onto the unshielded enemy instead of aiming between both enemies
      {
        const { sim, state, f } = rig(['sun', 'gods_knight', 'cat', 'witch'], 'standard');
        const [sun, gk, , witch] = f;
        sun.sunrayTimer = 2.0;
        gk.x = -0.3;
        witch.x = 0.6;
        witch.vx = 0;
        sync(sim);
        const between = sunraySteerX(state, sun);
        assert.ok(between !== null && between < witch.x - 0.1, 'Without Aegis, steers between both clustered enemies');

        sim.spawnDivineAegis(gk);
        sync(sim);
        const steered = sunraySteerX(state, sun);
        assert.ok(steered !== null && Math.abs(steered - witch.x) < 0.05, `With GK Aegis up, steers onto unshielded Witch (got ${steered})`);

        sim.spawnDivineAegis(witch);
        sync(sim);
        assert.equal(sunraySteerX(state, sun), null, 'With both enemies shielded, returns null');
      }
    },
  ],
  [
    'Perfect AI never steps onto planted Sacred Swords unforced; Chill misses most planted swords and struggles',
    () => {
      const plantAt = (sim: GameSimulation, gk: FighterState, foe: FighterState, x: number, id = 9001): Projectile => {
        const sword = sim.spawnProjectile(gk, {
          visualType: 'gk_sword',
          radius: GK_SWORD_RADIUS,
          damage: GK_SWORD_TICK_DAMAGE,
          pierce: true,
          isSword: true,
        });
        sword.id = id;
        sword.x = x;
        sword.z = foe.z;
        sword.vx = 0;
        sword.vz = 0;
        sword.isStuckSword = true;
        sword.remainingPlants = 0;
        sword.groundTimer = 1.65;
        return sword;
      };

      // 1. plantedSwordExitDir never walks across a sword from safety, even near a wall
      const reach = GK_SWORD_RADIUS + 0.54;
      assert.equal(plantedSwordExitDir(3.65, [{ x: 2.6, half: reach }], PLAYER_MIN_X, PLAYER_MAX_X), 1, 'Outside near right wall: steps further out (never crosses sword center)');
      assert.equal(plantedSwordExitDir(4.1, [{ x: 3.05, half: reach }], PLAYER_MIN_X, PLAYER_MAX_X), 0, 'Pinned against wall strictly outside exact hitbox: holds instead of crossing sword');

      // 2. Running at full speed toward a newly planted sword: Perfect (scripted & trained) brakes cleanly with 0 damage
      for (const mode of ['classic', 'standard'] as const) {
        for (const useTrained of [false, true]) {
          const { sim, f } = rig(['gods_knight', 'demzo'], mode);
          const [gk, foe] = f;
          for (let t = 0; t < 50; t++) step(sim);
          gk.qCooldown = gk.attackTimer = gk.wCooldown = gk.ultCooldown = 99;
          foe.qCooldown = foe.attackTimer = foe.wCooldown = foe.ultCooldown = 99;
          foe.x = -2.2;
          foe.vx = 8.0;
          plantAt(sim, gk, foe, -0.5, 9101);
          const startHp = foe.hp;
          for (let t = 0; t < 60; t++) {
            const inp = useTrained
              ? computeAiInput(sim.getState(), 1, DT, 'perfect')
              : computeTeacherAiInput(sim.getState(), 1);
            step(sim, { 1: inp });
          }
          assert.equal(foe.hp, startHp, `Perfect (${useTrained ? 'trained' : 'scripted'}, ${mode}) takes 0 dmg from planted sword when running at it`);
        }
      }

      // 3. Difficulty progression across 100 sword IDs: Chill misses most planted swords; Normal > Chill; Sweaty > Normal; Perfect = 100%
      const sawExit = { chill: 0, normal: 0, sweaty: 0, perfect: 0 };
      const { sim: sSim, state: sState, f: sF } = rig(['gods_knight', 'demzo'], 'classic');
      const [gkS, foeS] = sF;
      for (let t = 0; t < 50; t++) step(sSim);
      gkS.qCooldown = gkS.attackTimer = gkS.wCooldown = gkS.ultCooldown = 99;
      foeS.qCooldown = foeS.attackTimer = foeS.wCooldown = foeS.ultCooldown = 99;
      gkS.x = 0;
      foeS.x = -0.05; // exit is left (-1), opposite classicReloadX (+1) so idle drift cannot mask sword avoidance
      foeS.vx = 0;
      const sw = plantAt(sSim, gkS, foeS, 0.0, 9200);
      for (let id = 500; id < 600; id++) {
        sw.id = id;
        for (const diff of ['chill', 'normal', 'sweaty', 'perfect'] as const) {
          const inp = computeHeuristicAiInput(sState, 1, DT, diff);
          if (inp.moveX < -0.05) sawExit[diff] += 1;
        }
      }
      assert.equal(sawExit.perfect, 100, `Perfect exits planted sword 100% of the time (got ${sawExit.perfect}/100)`);
      assert.ok(sawExit.chill <= 30, `Chill struggles and misses most planted swords (got ${sawExit.chill}/100)`);
      assert.ok(sawExit.normal > sawExit.chill, `Normal (${sawExit.normal}) avoids more swords than Chill (${sawExit.chill})`);
      assert.ok(sawExit.sweaty > sawExit.normal, `Sweaty (${sawExit.sweaty}) avoids more swords than Normal (${sawExit.normal})`);

      // Verify trained network AI sees the same swordRead progression on fresh perception frames
      const gameExit = { chill: 0, normal: 0, sweaty: 0, perfect: 0 };
      for (const diff of ['chill', 'normal', 'sweaty', 'perfect'] as const) {
        for (let id = 500; id < 550; id++) {
          const gRig = rig(['gods_knight', 'demzo'], 'classic');
          const [gGk, gFoe] = gRig.f;
          for (let t = 0; t < 40; t++) step(gRig.sim);
          gGk.qCooldown = gGk.attackTimer = gGk.wCooldown = gGk.ultCooldown = 99;
          gFoe.qCooldown = gFoe.attackTimer = gFoe.wCooldown = gFoe.ultCooldown = 99;
          gGk.x = 0;
          gFoe.x = -0.05;
          gFoe.vx = 0;
          plantAt(gRig.sim, gGk, gFoe, 0.0, id);
          if (computeAiInput(gRig.state, 1, DT, diff).moveX < -0.05) gameExit[diff] += 1;
        }
      }
      assert.equal(gameExit.perfect, 50, `Trained Perfect exits planted sword 100% of the time (got ${gameExit.perfect}/50)`);
      assert.ok(gameExit.chill <= 15, `Trained Chill struggles against planted swords (got ${gameExit.chill}/50)`);
      assert.ok(gameExit.sweaty > gameExit.normal && gameExit.normal > gameExit.chill, `Trained AI sword progression monotonic (chill=${gameExit.chill}, normal=${gameExit.normal}, sweaty=${gameExit.sweaty})`);

      // 4. 2v2 calm positioning respects planted swords for Sweaty/Perfect
      const team = rig(['gods_knight', 'cat', 'demzo', 'witch'], 'classic');
      const [, , d2, w2] = team.f;
      for (let t = 0; t < 50; t++) step(team.sim);
      d2.x = 0.1;
      w2.x = 0.5;
      plantAt(team.sim, team.f[0], d2, 0.0, 9301);
      const tInp = computeSlotAiInput(team.state, 2, DT, 'perfect');
      assert.ok(tInp.moveX >= 0, `2v2 Perfect avoids stepping left across planted sword toward teammate spread (moveX=${tInp.moveX})`);
    },
  ],
  [
    'Sunray weave commits early to an unreachable safe corner; Hentopius does not oscillate on beam edge',
    () => {
      // 1. One corner unreachable (sun.x = 3.0 -> left corner -4.2 is safe): commits left immediately instead of running into right trap wall
      const { sim, f } = rig(['sun', 'demzo'], 'classic');
      const [sun, foe] = f;
      for (let t = 0; t < 50; t++) step(sim);
      sun.x = 3.0;
      sun.ultCooldown = 0;
      step(sim, { 0: { ...IDLE, ult: true } });
      sun.sunrayX = 1.5;
      foe.x = 2.6;
      foe.vx = 0;
      const weaveX = sunrayWeaveTargetX(sim.getState(), foe, sun, sim.getCourt(), sun.sunrayX);
      assert.ok(weaveX < sun.sunrayX, `Commits immediately to unreachable left corner (got weaveX=${weaveX.toFixed(2)})`);

      // 2. Hentopius with Flick unarmed does not step back toward Sunray across the beam when Sun's lane is on the opposite side
      const henRig = rig(['sun', 'hentopius'], 'classic');
      const [sunH, hen] = henRig.f;
      for (let t = 0; t < 50; t++) step(henRig.sim);
      sunH.x = 0;
      sunH.ultCooldown = 0;
      step(henRig.sim, { 0: { ...IDLE, ult: true } });
      hen.ultCooldown = 0;
      hen.wCooldown = 99;
      hen.x = 1.6;
      sunH.sunrayX = 1.0; // between hen (1.6) and sunH (0.0)
      const henIn = computeTeacherAiInput(henRig.sim.getState(), 1);
      assert.ok(henIn.moveX > 0, `Hentopius retreats away from Sunray instead of stepping onto its edge (moveX=${henIn.moveX})`);
    },
  ],
  [
    'Perfect exits Cat Yarn Patch when a ball flies beside it, and avoids dodging Ink into active Tentacle Slap',
    () => {
      // 1. Yarn Patch exit while a ball passes harmlessly beside fighter
      {
        const { sim, f } = rig(['cat', 'demzo'], 'classic');
        const [cat, demzo] = f;
        for (let t = 0; t < 50; t++) step(sim);
        cat.qCooldown = cat.wCooldown = cat.ultCooldown = 99;
        demzo.qCooldown = demzo.wCooldown = demzo.ultCooldown = 99;
        demzo.x = 0.2;
        demzo.vx = 0;
        cat.yarnPatchX = 0;
        cat.yarnPatchZ = demzo.z;
        cat.yarnPatchTimer = 2.5;
        // Ball passing safely to the left (does NOT hit demzo at x=0.2)
        const ball = sim.spawnStandardAttack(cat);
        ball.x = -1.1;
        ball.z = demzo.z + Math.abs(ball.vz) * 0.4;
        ball.vx = 0;
        const inp = computeTeacherAiInput(sim.getState(), 1);
        assert.ok(inp.moveX > 0.2, `Exits Yarn Patch away from passing ball instead of freezing (moveX=${inp.moveX})`);
      }

      // 2. Dodge spot avoids active Tentacle Slap thrust lane when dodging Ink
      {
        const { sim, f } = rig(['hentopius', 'demzo'], 'classic');
        const [hen, demzo] = f;
        for (let t = 0; t < 50; t++) step(sim);
        demzo.x = 0;
        hen.x = 1.4;
        const slapLane = enemySlapLane(demzo, { laneX: 1.4, halfWidth: 0.85, elapsed: 0.25 });
        assert.ok(slapLane !== null, 'Active slap creates a timed dodge lane');
        const inkLane = { a: -0.9, b: 0.9, from: 0.15, to: 0.3, cost: 10, tick: 0 };
        const spot = pickDodgeSpot(0, 8.0, [inkLane, slapLane!], [-0.92, 0.92, slapLane!.a - 0.02, slapLane!.b + 0.02], PLAYER_MIN_X + 0.25, PLAYER_MAX_X - 0.25);
        assert.ok(spot !== null && spot.x < 0, `Dodges Ink to the left away from active Tentacle Slap lane (got x=${spot?.x.toFixed(2)})`);
      }

      // 3. slapEscapeSpot prefers early crossing to the wide side instead of trapping itself against a near wall
      {
        const { f } = rig(['hentopius', 'demzo'], 'classic');
        const demzo = f[1];
        demzo.x = 3.2;
        const spot = slapEscapeSpot(
          demzo,
          { laneX: 3.1, halfWidth: 0.85, elapsed: 0.08, sweep: null },
          0.8,
          PLAYER_MIN_X,
          PLAYER_MAX_X,
          8.0,
        );
        assert.ok(spot !== null && spot < 3.1, `Commits across early to the wide side instead of hugging right wall (got spot=${spot?.toFixed(2)})`);
      }
    },
  ],
  [
    'Fastboy teacher AI respects planted hazards for Speed of Sound (does not start on them, cancels early channel)',
    () => {
      // 1. Does not start channeling Speed of Sound while standing on a planted Sacred Sword
      {
        const { sim, f } = rig(['fastboy', 'gods_knight'], 'classic');
        const [fb, gk] = f;
        for (let t = 0; t < 200; t++) step(sim);
        fb.ultCooldown = 0;
        fb.quickStepArmed = true;
        fb.x = 0;
        gk.x = 3.0;
        const sword = sim.spawnStandardAttack(gk);
        sword.visualType = 'gk_sword';
        sword.isSword = true;
        sword.isStuckSword = true;
        sword.groundTimer = GK_SWORD_GROUND_SEC;
        sword.vx = 0;
        sword.vz = 0;
        sword.x = fb.x;
        sword.z = fb.z;
        const inp = computeTeacherAiInput(sim.getState(), 0);
        assert.equal(inp.ult, false, 'Fastboy does not start SoS channel on a planted Sacred Sword');
      }

      // 2. Does not start channeling Speed of Sound while inside a Tangled Yarn Patch
      {
        const { sim, f } = rig(['fastboy', 'cat'], 'classic');
        const [fb, cat] = f;
        for (let t = 0; t < 200; t++) step(sim);
        fb.ultCooldown = 0;
        fb.quickStepArmed = true;
        fb.x = 0;
        cat.x = 3.0;
        cat.yarnPatchX = fb.x;
        cat.yarnPatchZ = fb.z;
        cat.yarnPatchTimer = CAT_YARN_PATCH_DURATION_SEC;
        const inp = computeTeacherAiInput(sim.getState(), 0);
        assert.equal(inp.ult, false, 'Fastboy does not start SoS channel inside a Tangled Yarn Patch');
      }

      // 3. Does not start channeling Speed of Sound while inside a Mud Puddle
      {
        const { sim, state, f } = rig(['fastboy', 'boar'], 'classic');
        const [fb, boar] = f;
        for (let t = 0; t < 200; t++) step(sim);
        fb.ultCooldown = 0;
        fb.quickStepArmed = true;
        fb.x = 0;
        boar.x = 3.0;
        state.mudPuddles.push({
          id: state.nextEntityId++,
          ownerTeam: 1,
          ownerSlot: 1,
          x: fb.x,
          z: fb.z,
          timer: BOAR_MUD_PUDDLE_DURATION_SEC,
        });
        const inp = computeTeacherAiInput(sim.getState(), 0);
        assert.equal(inp.ult, false, 'Fastboy does not start SoS channel inside a Mud Puddle');
      }

      // 4. Cancels an early (<1s) channel when standing on a planted Sacred Sword or inside a Tangled Yarn Patch
      {
        const { sim, f } = rig(['fastboy', 'gods_knight'], 'classic');
        const [fb, gk] = f;
        for (let t = 0; t < 200; t++) step(sim);
        fb.sosChanneling = true;
        fb.sosCharge = 0.2;
        fb.quickStepArmed = true;
        fb.x = 0;
        gk.x = 3.0;
        const sword = sim.spawnStandardAttack(gk);
        sword.visualType = 'gk_sword';
        sword.isSword = true;
        sword.isStuckSword = true;
        sword.groundTimer = GK_SWORD_GROUND_SEC;
        sword.vx = 0;
        sword.vz = 0;
        sword.x = fb.x;
        sword.z = fb.z;
        const inp = computeTeacherAiInput(sim.getState(), 0);
        assert.equal(inp.ult, false, 'Fastboy cancels early SoS channel on a planted Sacred Sword');
      }
      {
        const { sim, f } = rig(['fastboy', 'cat'], 'classic');
        const [fb, cat] = f;
        for (let t = 0; t < 200; t++) step(sim);
        fb.sosChanneling = true;
        fb.sosCharge = 0.2;
        fb.quickStepArmed = true;
        fb.x = 0;
        cat.x = 3.0;
        cat.yarnPatchX = fb.x;
        cat.yarnPatchZ = fb.z;
        cat.yarnPatchTimer = CAT_YARN_PATCH_DURATION_SEC;
        const inp = computeTeacherAiInput(sim.getState(), 0);
        assert.equal(inp.ult, false, 'Fastboy cancels early SoS channel inside a grounded Tangled Yarn Patch');
      }
      // 5. Airborne Yarn lob with Quick Step armed does NOT force-cancel an active early channel
      {
        const { sim, f } = rig(['fastboy', 'cat'], 'classic');
        const [fb, cat] = f;
        for (let t = 0; t < 200; t++) step(sim);
        fb.sosChanneling = true;
        fb.sosCharge = 0.2;
        fb.quickStepArmed = true;
        fb.x = 0;
        cat.x = 3.0;
        cat.yarnLobTimer = 0.2;
        cat.yarnPatchX = fb.x;
        cat.yarnPatchZ = fb.z;
        cat.yarnPatchTimer = 0;
        const inp = computeTeacherAiInput(sim.getState(), 0);
        assert.equal(inp.ult, true, 'Fastboy keeps channeling SoS against an airborne Yarn lob when Quick Step is armed');
      }
    },
  ],
];

function runAll(checks: readonly Check[]): string {
  for (const [name, run] of checks) {
    try {
      run();
    } catch (err) {
      if (err instanceof Error) err.message = `${name}: ${err.message}`;
      throw err;
    }
  }
  return `${checks.length} checks`;
}

export const verifySimRegressions = (): string => runAll(SIM_REGRESSIONS);
export const verifyAiRegressions = (): string => runAll(AI_REGRESSIONS);

