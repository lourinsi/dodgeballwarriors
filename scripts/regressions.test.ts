import assert from 'node:assert/strict';
import { computeTeacherAiInput } from '../src/engine/ai';
import { computeSlotAiInput, teamAiView } from '../src/engine/ai/teamView';
import {
  ballArrivalSec,
  ballXAfter,
  bestEnemyBoneWallToPop,
  boneWallGuarded,
  boneWallReads,
  enemySkeletons,
  enemyYarnPatch,
  godsHandPlan,
  playTimeLeft,
  REQUIEM_ARMY_SKULLS,
  ritualStillPays,
  slapEscapeSpot,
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
import { BOAR_RAGE_MUD_RADIUS } from '../src/engine/warriors/constants/boar_skills';
import { CAT_YARN_PATCH_HALF_WIDTH } from '../src/engine/warriors/constants/cat_skills';
import { HELLFIRE_GUARD_ABSORB, HELLFIRE_LINGER_BURN_SEC, HELLFIRE_TICK_DAMAGE } from '../src/engine/warriors/constants/demzo_skills';
import {
  GK_SWORD_HIT_DAMAGE,
  GK_SWORD_RADIUS,
  GK_SWORD_SPEED,
  GK_SWORD_TICK_DAMAGE,
} from '../src/engine/warriors/constants/gods_knight_skills';
import {
  TENTACLE_SWEEP_HALF_WIDTH,
  TENTACLE_SWEEP_SEC,
  TENTACLE_WHIP_APEX_SEC,
} from '../src/engine/warriors/constants/hentopius_skills';
import { BONE_WALL_HALF_WIDTH, SKULL_TRANSITION_SEC } from '../src/engine/warriors/constants/skelly_belly_skills';
import { SOLAR_WIND_BURN_SIZE, SOLAR_WIND_RADIUS, SOLAR_WIND_SHRINK_MULT } from '../src/engine/warriors/constants/sun_skills';
import {
  WITCH_RITUAL_DRAIN_HP,
  WITCH_RITUAL_DRAIN_SEC,
  WITCH_RITUAL_DURATION_SEC,
  WITCH_RITUAL_FIRST_TICK_SEC,
  witchRitualEntryClock,
  witchRitualRadius,
} from '../src/engine/warriors/constants/witch_skills';
import { isWarriorId } from '../src/engine/warriors/registry';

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
        const label = breaks ? 'Breaking the wall' : 'Stuck in the wall';
        const { sim, state, foe, sword } = thrown('skelly_belly');
        sim.summonBoneWall(foe);
        const wall = state.boneWalls.find((w) => w.active);
        assert.ok(wall, 'A Bone Wall stands');
        wall.x = sword.x;
        wall.hitsLeft = breaks ? 1 : 2;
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
    'a Bone Wall takes one hit whatever the damage: the first Ink glob, not the second',
    () => {
      const { sim, state, f } = rig(['skelly_belly', 'hentopius']);
      assert.equal(sim.summonBoneWall(f[0]), true);
      const wall = state.boneWalls.find((w) => w.active)!;
      const glob1 = sim.spawnInkGlob(f[1]);
      const glob2 = sim.spawnInkGlob(f[1]);
      Object.assign(glob1, { x: wall.x, z: wall.z - 1, vx: 0, vz: 8 });
      Object.assign(glob2, { x: wall.x, z: wall.z - 2, vx: 0, vz: 8 });
      // 1-hit Bone Wall absorbs the first glob regardless of damage (> 1 HP); the second passes through
      assert.equal(boneWallGuarded(state, 0, [glob1]).size, 1, '1-hit wall absorbs the first glob even when damage > hp');
      const guardedBoth = boneWallGuarded(state, 0, [glob1, glob2]);
      assert.equal(guardedBoth.has(glob1), true, 'First glob is absorbed');
      assert.equal(guardedBoth.has(glob2), false, 'Second glob passes through after the wall breaks');
    },
  ],
  [
    'the AI reads a one-hit Bone Wall as the engine plays it: first shot to touch the bones, their real edge',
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
        for (let i = 0; i < 90; i++) {
          step(sim);
          for (const p of sim.getState().projectiles) if ((p.z - wall.z) * toward > 0.8) through.add(p.id);
        }
        balls.forEach((p, i) => assert.equal(guarded.has(p), !through.has(p.id), `${label}: shot ${i}`));
        return balls.map((p) => guarded.has(p));
      };
      assert.deepEqual(play('one huge hit', [{ back: 2, side: 0, speed: 8, damage: 500 }]), [true]);
      assert.deepEqual(
        play('a slow shot at the bones, a fast one that would be at us first', [
          { back: 1.6, side: 0, speed: 3 },
          { back: 4.5, side: 0.4, speed: 12 },
        ]),
        [true, false],
      );
      const { sim: other, f: two } = rig(['skelly_belly', 'hentopius']);
      const glob = other.spawnInkGlob(two[1]);
      const r = glob.halfWidth ?? glob.radius;
      // Its outer bones end a little short of its half width
      const edge = (BONE_WALL_HALF_WIDTH * 1.18) / 1.25;
      assert.deepEqual(play('just past the edge', [{ back: 2, side: edge + r + 0.02, speed: 8 }]), [false]);
      assert.deepEqual(
        play('a graze breaks it for the next one', [
          { back: 2, side: edge + r - 0.02, speed: 8 },
          { back: 4, side: 0, speed: 8 },
        ]),
        [true, false],
      );
    },
  ],
  [
    'a Bone Wall a Tentacle Slap is about to break is no cover from the shot behind it, and needs no ball to pop it',
    () => {
      const { sim, state, f } = rig(['skelly_belly', 'hentopius']);
      const [skelly, hen] = f;
      assert.equal(sim.summonBoneWall(skelly), true);
      const wall = state.boneWalls.find((w) => w.active)!;
      hen.x = wall.x;
      const toward = Math.sign(skelly.z - hen.z);
      const glob = sim.spawnInkGlob(hen);
      Object.assign(glob, { x: wall.x, z: wall.z - toward * 5, vx: 0, vz: toward * 8 });
      state.projectiles.length = 0;
      assert.equal(bestEnemyBoneWallToPop(state, hen, skelly)?.id, wall.id, 'Worth a ball');
      assert.equal(boneWallGuarded(state, 0, [glob]).has(glob), true, 'Cover while nothing else is on it');
      hen.ultCooldown = 0;
      step(sim, { 1: { ...IDLE, ult: true } });
      assert.ok((state.skillEntities ?? []).some((e) => e.skillId === 'tentacle_slap'), 'Slap out');
      assert.equal(boneWallGuarded(state, 0, [glob]).has(glob), false, 'The whip gets there first');
      assert.equal(bestEnemyBoneWallToPop(state, hen, skelly), null, 'The whip pops it');
    },
  ],
  [
    'one ball on its way to a Bone Wall is enough, and a raging boulder behind it comes at full size',
    () => {
      const { sim, state, f } = rig(['skelly_belly', 'boar']);
      const [skelly, boar] = f;
      assert.equal(sim.summonBoneWall(skelly), true);
      const wall = state.boneWalls.find((w) => w.active)!;
      const toward = Math.sign(skelly.z - boar.z);
      assert.equal(bestEnemyBoneWallToPop(state, boar, skelly)?.id, wall.id, 'Worth a ball');
      const rock = ballAt(sim, boar, skelly, 3, 8);
      Object.assign(rock, { x: wall.x, z: wall.z - toward * 2 });
      assert.equal(bestEnemyBoneWallToPop(state, boar, skelly), null, 'Already as good as broken');
      const boulder: Projectile = { ...rock, id: rock.id + 1000, isUltimate: true, z: wall.z - toward * 4 };
      assert.equal(shotPastGuards(state, 0, boulder)?.radius, boulder.radius * ULT_WINION_SHRINK_MULT, 'Alone: worn down');
      const { broken } = boneWallReads(state, 0, [rock, boulder]);
      assert.equal(broken.get(wall.id)?.by, rock);
      assert.equal(shotPastGuards(state, 0, boulder, broken)?.radius, boulder.radius, 'Behind the rock: whole');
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
        const skulls = Array.from({ length: REQUIEM_ARMY_SKULLS }, (_, k) => privates(sim).spawnSkullMarker(0, -2 + k * 0.5, 2));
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

