import assert from 'node:assert/strict';
import { computeSlotAiInput, teamAiView } from '../src/engine/ai/teamView';
import {
  boneWallGuarded,
  enemySkeletons,
  enemyYarnPatch,
  playTimeLeft,
  slapEscapeSpot,
  sweepReachesIn,
} from '../src/engine/ai/tactics';
import { SIMULATION_STEP_SEC } from '../src/engine/constants';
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
} from '../src/engine/types';
import { CAT_YARN_PATCH_HALF_WIDTH } from '../src/engine/warriors/constants/cat_skills';
import { GK_SWORD_HIT_DAMAGE, GK_SWORD_TICK_DAMAGE } from '../src/engine/warriors/constants/gods_knight_skills';
import {
  TENTACLE_SWEEP_HALF_WIDTH,
  TENTACLE_SWEEP_SEC,
  TENTACLE_WHIP_APEX_SEC,
} from '../src/engine/warriors/constants/hentopius_skills';
import { SOLAR_WIND_RADIUS } from '../src/engine/warriors/constants/sun_skills';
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
  aegisParryProjectile(proj: Projectile, by: FighterState): void;
  flickProjectile(proj: Projectile, by: FighterState): void;
}
const privates = (sim: GameSimulation): SimPrivates => sim as unknown as SimPrivates;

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

export const SIM_REGRESSIONS: readonly Check[] = [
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
    'a Flicked Hellfire column flies home without touching a guard',
    () => {
      const { sim, state, f } = rig(['demzo', 'hentopius', 'skelly_belly', 'boar']);
      const [demzo, hen, skelly, boar] = f;
      demzo.x = -3;
      skelly.x = 2;
      hen.x = boar.x = -4;
      demzo.ultCooldown = 0;
      step(sim, { 0: { ...IDLE, ult: true } });
      const [col, ...others] = state.projectiles.filter((p) => p.ownerTeam === 0);
      for (const other of others) sim.removeProjectile(other);
      Object.assign(col, { spreadLane: undefined, x: 2, z: 0, vx: 0 });
      privates(sim).flickProjectile(col, hen);
      assert.equal(col.flickedHellfire, true);
      Object.assign(col, { x: 2, vx: 0 });
      assert.equal(sim.summonBoneWall(skelly), true);
      const wall = state.boneWalls.find((w) => w.active)!;
      const skel = privates(sim).spawnSkeleton(skelly.id, 2, 2, 'q', false, 0);
      const hp = [wall.hitsLeft, skel.hp];
      for (let k = 0; k < 90 && state.projectiles.includes(col); k++) {
        Object.assign(skel, { x: 2, z: 2, latched: false });
        step(sim);
      }
      assert.deepEqual([wall.hitsLeft, skel.hp, skel.active], [...hp, true], 'Bone Wall and Skeleton untouched');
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
];

export const AI_REGRESSIONS: readonly Check[] = [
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
    'an Ink glob is weighed against a Bone Wall at the damage it does',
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

