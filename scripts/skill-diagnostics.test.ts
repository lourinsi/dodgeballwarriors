/**
 * The DIAGNOSTICS and SUB-MECHANIC tables of npm run skills (scripts/skill-sim.ts): scripted scenes with every number
 * worked out by hand or read off the fighters, then real matches where they must add up to the main tables.
 * Run by scripts/verify-skill-entity.mjs in a bundle of its own: the report hooks the engine's methods.
 */
import assert from 'node:assert/strict';
import { computeHeuristicAiInput } from '../src/engine/ai';
import { SIMULATION_STEP_SEC, STANDARD_ATTACK_DAMAGE, STANDARD_ATTACK_SPEED } from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import { createEmptyPlayerInput } from '../src/engine/types';
import type { BoneWall, FighterState, GameplayMode, PlayerInput, Projectile, SubSkillId, SunOrbOrigin } from '../src/engine/types';
import { BOAR_RAGE_SHIELD, IRON_HIDE_ARMOR } from '../src/engine/warriors/constants/boar_skills';
import { HELLFIRE_TICK_DAMAGE } from '../src/engine/warriors/constants/demzo_skills';
import { GK_SWORD_HIT_DAMAGE, GK_SWORD_TICK_DAMAGE } from '../src/engine/warriors/constants/gods_knight_skills';
import {
  BONE_WALL_BREAK_SPAWN_SKELETONS,
  BONE_WALL_DURATION_SEC,
  BONE_WALL_EXPIRE_SPAWN_SKELETONS,
  BONE_WALL_SPAWN_SKELETONS,
  SKELETON_DAMAGE,
  SKELETON_MAX_HITS,
  SKELLY_BALL_DAMAGE,
  SKELLY_START_SKULLS,
} from '../src/engine/warriors/constants/skelly_belly_skills';
import {
  SOLAR_WIND_BURN_SIZE,
  SOLAR_WIND_RADIUS,
  SOLAR_WIND_SHRINK_MULT,
  SUN_BURNT_ORB_DAMAGE,
  SUN_BURNT_SHRAPNEL_COUNT,
  SUN_BURNT_SHRAPNEL_DAMAGE,
  SUN_COUNTER_ORB_MAX,
  SUN_COUNTER_ORB_SPEED_MULT,
  SUN_FUSED_ORB_DAMAGE,
  SUN_FUSED_SHRAPNEL_COUNT,
  SUN_FUSED_SHRAPNEL_DAMAGE,
  SUN_SUNRAY_ORB_DAMAGE,
} from '../src/engine/warriors/constants/sun_skills';
import { WINION_EYEBALL_DAMAGE } from '../src/engine/warriors/constants/witch_skills';
import { sunCounterOrbDamage, sunCounterOrbRadius, sunCounterOrbVisual } from '../src/engine/warriors/sun';
// (with its extension: './skill-sim' is the launcher, skill-sim.mjs)
import {
  addDiagMatch,
  addDiagReplayWithoutE,
  DIAG_TABLES,
  diagCell,
  diagKey,
  diagValue,
  emptyDiagNumbers,
  helpText,
  measure,
  startRecording,
  SUB_SKILLS,
  type DiagNumbers,
} from './skill-sim.ts';

const DT = SIMULATION_STEP_SEC;
const IDLE: PlayerInput = createEmptyPlayerInput();
const Q: PlayerInput = { ...IDLE, q: true };
const W: PlayerInput = { ...IDLE, w: true };
const E: PlayerInput = { ...IDLE, ult: true };

/** The engine's private methods the scenes call, as skill-sim.ts reaches them */
interface Private {
  hitBoneWall(wall: BoneWall, hits?: number): number;
  hellfireBurnHit(owner: FighterState, target: FighterState, damage: number): void;
}

/** A Classic match being recorded where nobody does anything but what the scene has them do */
function scene(hero: string, foe: string) {
  const sim = new GameSimulation([hero, foe], { seed: 7 });
  sim.reset([hero, foe], 'playing', 'classic');
  const a = sim.getFighterById(0);
  const b = sim.getFighterById(1);
  for (const f of [a, b]) {
    f.maxHp = 5000;
    f.hp = 5000;
    f.x = 0;
  }
  const recording = startRecording(sim);
  const step = (input: PlayerInput = IDLE) => {
    // (a press waits out an impact freeze, which would swallow it)
    while (input !== IDLE && sim.getState().hitstopTimer > 0) step();
    sim.stepWithInputs([input, IDLE], DT);
    recording.afterStep();
  };
  const run = (seconds: number, each?: () => void) => {
    for (let t = 0; t < seconds; t += DT) {
      step();
      each?.();
    }
  };
  /** Steps until `done`, failing after 20 s */
  const until = (what: string, done: () => boolean) => {
    for (let i = 0; !done(); i++) {
      assert.ok(i < 1200, `${what}: never happened`);
      step();
    }
  };
  /** A plain ball of `from`'s, right in front of `at` */
  const throwAt = (from: FighterState, at: FighterState, damage = STANDARD_ATTACK_DAMAGE): Projectile => {
    const ball = sim.spawnProjectile(from, { damage, skillSlot: 'q', offsetX: 0 });
    ball.x = at.x;
    ball.z = at.z - from.facingZ * (at.radius + ball.radius + 1);
    return ball;
  };
  /** The scene's numbers for the hero (0) or the foe (1), as one match */
  const finish = (team: 0 | 1 = 0): DiagNumbers => {
    const { tallies, diag, unattributed } = recording.finish();
    assert.equal(unattributed, 0, 'every hit is credited to a skill');
    const n = emptyDiagNumbers();
    addDiagMatch(n, tallies[team], diag[team]);
    return n;
  };
  return { sim, a, b, engine: sim as unknown as Private, step, run, until, throwAt, finish };
}

const COLUMNS = new Map(DIAG_TABLES.flatMap((t) => t.columns.map((c) => [`${c.warriorId} ${c.name}`, c] as const)));
const columnOf = (warrior: string, name: string) => {
  const column = COLUMNS.get(`${warrior} ${name}`);
  assert.ok(column, `${warrior} has a ${name} column`);
  return column;
};
/** A table cell as printed (no colors: not a terminal, or NO_COLOR) */
// oxlint-disable-next-line no-control-regex -- strips ANSI colors
const cell = (warrior: string, name: string, n: DiagNumbers) => diagCell(columnOf(warrior, name), n).replace(/\x1b\[[0-9;]*m/g, '');
const value = (warrior: string, name: string, n: DiagNumbers) => diagValue(columnOf(warrior, name), n) ?? 0;
const near = (actual: number, expected: number, what: string) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${what}: ${actual}, expected ${expected}`);

/** Recording reads a match and never changes it: the same final state as on the engine without the hooks */
function verifyRecordingChangesNothing(): string {
  const pairs = [
    ['skelly_belly', 'demzo'],
    ['gods_knight', 'witch'],
    ['boar', 'cat'],
    ['hentopius', 'sun'],
    ['fastboy', 'skelly_belly'],
  ] as const;
  const play = (pair: readonly [string, string], mode: GameplayMode, recorded: boolean): string => {
    const sim = new GameSimulation(pair);
    sim.reset(pair, 'playing', mode);
    const recording = recorded ? startRecording(sim) : null;
    while (sim.getState().status === 'playing') {
      const state = sim.getState();
      sim.stepWithInputs(
        [computeHeuristicAiInput(state, 0, DT, 'sweaty'), computeHeuristicAiInput(state, 1, DT, 'sweaty')],
        DT,
      );
      if (recording) recording.afterStep();
      else sim.drainEvents();
    }
    recording?.finish();
    return JSON.stringify(sim.exportSnapshot());
  };
  const modes = ['standard', 'classic'] as const;
  // (all the plain ones first: the first recording installs the hooks for good)
  const plain = modes.map((mode) => pairs.map((pair) => play(pair, mode, false)));
  modes.forEach((mode, m) =>
    pairs.forEach((pair, p) => assert.equal(play(pair, mode, true), plain[m][p], `${pair.join(' vs ')} (${mode})`)),
  );
  return `${modes.length * pairs.length} matches bit-identical, RNG state included`;
}

function verifySkellyBelly(): string {
  const { sim, a: skelly, b: foe, engine, run, until, step, finish } = scene('skelly_belly', 'cat');
  const state = sim.getState();
  // (Requiem's head start has a scene of its own: verifyHeadStartCredit)
  state.skulls.forEach((s) => (s.active = false));
  const quiet = () => !state.skeletons.some((s) => s.active) && state.skellyBounces.length === 0 && state.projectiles.length === 0;

  // W 1 runs out, W 2 is broken: their Skeletons are killed at once, before they strike (run before
  // Q 1 so the 3s wall expiry does not age Q 1's skull past SKULL_LIFESPAN_SEC)
  const killAll = () => state.skeletons.forEach((s) => (s.active = false));
  assert.ok(sim.summonBoneWall(skelly));
  run(BONE_WALL_DURATION_SEC + 0.1);
  until('expired wall skeletons landed', () => state.skellyBounces.length === 0);
  killAll();
  assert.ok(sim.summonBoneWall(skelly));
  const wall = state.boneWalls.find((w) => w.active)!;
  engine.hitBoneWall(wall, wall.maxHits);
  until('broken wall skeleton landed', () => state.skellyBounces.length === 0);
  killAll();

  // Q 1: the ball hits, and the Skeleton it bursts into strikes until it crumbles into a skull
  sim.spawnSkeletonBall(skelly);
  until('the ball hits', () => foe.hp < 5000);
  assert.equal(foe.hp, 5000 - SKELLY_BALL_DAMAGE);
  until('its Skeleton rises', () => state.skeletons.some((s) => s.active));
  until('...and is gone', quiet);
  const skeletonDamage = SKELETON_MAX_HITS * SKELETON_DAMAGE;
  assert.equal(foe.hp, 5000 - SKELLY_BALL_DAMAGE - skeletonDamage);

  // Q 2: the ball misses and shatters on the back wall: a skull, no Skeleton
  skelly.x = -3;
  foe.x = 3;
  sim.spawnSkeletonBall(skelly);
  until('the ball shatters', quiet);
  assert.equal(state.skulls.filter((s) => s.active).length, 2, 'one skull off the Skeleton, one off the wall');

  // W 3 is broken too, and its Skeletons get to strike and crumble into a Skull Marker
  foe.x = skelly.x;
  assert.ok(sim.summonBoneWall(skelly));
  const third = state.boneWalls.find((w) => w.active)!;
  engine.hitBoneWall(third, third.maxHits);
  const beforeWall = foe.hp;
  until('its Skeletons are gone', quiet);
  until('the W skeleton skull has buried', () => !state.skulls.some((s) => s.active && s.state === 'transitioning'));
  const wallDamage = beforeWall - foe.hp;
  assert.equal(wallDamage, BONE_WALL_BREAK_SPAWN_SKELETONS * skeletonDamage);

  // E: all 3 skulls (Q hit, Q backwall, W break crumble) are revived; then one pop out of a standing wall
  const expectedSkulls = 2 + BONE_WALL_BREAK_SPAWN_SKELETONS;
  const skulls = state.skulls.filter((s) => s.active && s.state === 'skull').length;
  assert.equal(skulls, expectedSkulls);
  const beforeRequiem = foe.hp;
  step(E);
  until('all skulls are up again', () => !state.skulls.some((s) => s.active));
  until('the revived Skeletons are gone', quiet);
  const revivedDamage = beforeRequiem - foe.hp;
  assert.ok(revivedDamage > 0, 'they struck');
  assert.ok(sim.summonBoneWall(skelly));
  until('a Skeleton pops out of the wall', () => state.skeletons.some((s) => s.active));
  step(E);
  assert.equal(skelly.skellyRequiem, false);

  const n = finish();
  const { diag, slots } = n;
  assert.equal(slots.q.shots, 2);
  assert.equal(slots.q.shotsHit, 1, 'main table: the ball and its Skeleton are one hit');
  assert.deepEqual([diag.ballHits, diag.ballDamage], [1, SKELLY_BALL_DAMAGE], 'the ball itself');
  assert.deepEqual([diag.ballSkeletons, diag.ballSkeletonsHit, diag.ballSkeletonDamage], [1, 1, skeletonDamage], 'its Skeleton');
  assert.deepEqual([diag.onHitSkeletons, diag.backWallSkulls, diag.skulls], [1, 1, expectedSkulls], 'on-hit vs back wall + W skull');
  assert.deepEqual([diag.wallsExpired, diag.wallsBroken], [1, 2]);
  const expectedWallSkels = BONE_WALL_EXPIRE_SPAWN_SKELETONS + 2 * BONE_WALL_BREAK_SPAWN_SKELETONS;
  assert.deepEqual(
    [diag.wallSkeletons, diag.wallSkeletonsHit, diag.wallSkeletonDamage],
    [expectedWallSkels, BONE_WALL_BREAK_SPAWN_SKELETONS, wallDamage],
  );
  assert.deepEqual([diag.revivedSkeletons, diag.revivedSkeletonDamage], [expectedSkulls, revivedDamage]);
  assert.ok(diag.poppedSkeletons >= 1, 'a pop is no revive');
  assert.equal(diag.ballDamage + diag.ballSkeletonDamage, slots.q.damage, 'Q adds up');
  assert.equal(diag.wallSkeletonDamage, slots.w.damage, 'W adds up');
  assert.equal(diag.revivedSkeletonDamage + diag.poppedSkeletonDamage, slots.e.damage, 'E adds up');
  assert.deepEqual(
    ['BALL-HIT%', 'QSK-HIT%', 'BW-BRK%', 'WSK-HIT%', 'SKULL/G'].map((name) => cell('skelly_belly', name, n)),
    ['50%', '100%', '67%', '25%', `${expectedSkulls.toFixed(1)}`],
  );
  return `ball ${diag.ballDamage} + Skeleton ${diag.ballSkeletonDamage}, walls 2 broken / 1 expired, ${expectedSkulls} skulls revived, ${diag.poppedSkeletons} popped`;
}

/** Requiem's head start is E's alone: never a back-wall skull of Q's, nor a skull W's Skeletons left */
function verifyHeadStartCredit(): string {
  const { sim, a: skelly, b: foe, engine, until, step, finish } = scene('skelly_belly', 'cat');
  const state = sim.getState();
  const quiet = () => !state.skeletons.some((s) => s.active) && state.skellyBounces.length === 0 && state.projectiles.length === 0;
  assert.equal(state.skulls.filter((s) => s.active).length, SKELLY_START_SKULLS);
  // E at once: every start skull rises and strikes
  skelly.ultCooldown = 0;
  step(E);
  until('the start skulls are all up', () => !state.skulls.some((s) => s.active));
  until('...and gone', quiet);
  step(E);
  const requiemDamage = 5000 - foe.hp;
  assert.ok(requiemDamage > 0, 'they struck');
  // Then one skull of Q's (a ball shattering on the back wall) and one of W's (its Skeleton killed)
  skelly.x = -3;
  foe.x = 3;
  sim.spawnSkeletonBall(skelly);
  until('the ball shatters', quiet);
  assert.ok(sim.summonBoneWall(skelly));
  const wall = state.boneWalls.find((w) => w.active)!;
  foe.x = skelly.x;
  engine.hitBoneWall(wall, wall.maxHits);
  const beforeWall = foe.hp;
  until('its Skeletons are gone', quiet);

  const n = finish();
  const { diag, slots } = n;
  const wallSkulls = BONE_WALL_BREAK_SPAWN_SKELETONS;
  assert.equal(diag.startSkulls, SKELLY_START_SKULLS, 'counted once, on their own');
  assert.deepEqual([diag.backWallSkulls, diag.skulls], [1, 1 + wallSkulls], 'only what Q and W dropped');
  assert.deepEqual([diag.revivedSkeletons, diag.revivedSkeletonDamage], [SKELLY_START_SKULLS, requiemDamage]);
  assert.deepEqual([diag.ballSkeletons, diag.wallSkeletons, diag.poppedSkeletons], [0, wallSkulls, 0]);
  assert.deepEqual([slots.q.damage, slots.w.damage, slots.e.damage], [0, beforeWall - foe.hp, requiemDamage], 'their damage is E\'s');
  assert.deepEqual(
    ['BW-SKL/G', 'SKULL/G', 'ST-SKL/G', 'ESK-REV/G'].map((name) => value('skelly_belly', name, n)),
    [1, 1 + wallSkulls, SKELLY_START_SKULLS, SKELLY_START_SKULLS],
  );
  return `${SKELLY_START_SKULLS} start skulls, ${requiemDamage} damage, all E's; BW-SKL/G 1, W ${wallSkulls}`;
}

function verifyDemzo(): string {
  const { sim, a: demzo, b: foe, step, until, throwAt, run, finish } = scene('demzo', 'cat');
  const state = sim.getState();
  // Contact ticks, read off the foe's HP (the burn it leaves ticks for less)
  let hp = foe.hp;
  let ticks = 0;
  const count = () => {
    if (hp - foe.hp === HELLFIRE_TICK_DAMAGE) ticks += 1;
    hp = foe.hp;
  };
  const firestorm = (stopAfter: number) => {
    demzo.ultCooldown = 0;
    demzo.demzoHellfireCastTimer = 0;
    ticks = 0;
    hp = foe.hp;
    foe.statuses.invulnerable = stopAfter === 0 ? 1e6 : 0;
    step(E);
    count();
    until('the fire is out', () => {
      count();
      if (ticks >= stopAfter) foe.statuses.invulnerable = 1e6;
      return !state.projectiles.some((p) => p.visualType === 'demzo_hellfire');
    });
    foe.statuses.invulnerable = 0;
    return ticks;
  };
  // One ember at 2 souls, then three Firestorms at 6: all its ticks, exactly 1, none
  demzo.siphonStacks = 2;
  step(Q);
  until('the ember lands', () => foe.hp < 5000);
  assert.equal(foe.hp, 5000 - STANDARD_ATTACK_DAMAGE);
  demzo.siphonStacks = 6;
  const landed = [firestorm(Infinity), firestorm(1), firestorm(0)];
  assert.ok(landed[0] >= 2, `standing in it: ${landed[0]} ticks`);
  assert.deepEqual(landed.slice(1), [1, 0]);
  run(4);
  // Two of the foe's balls land on him
  throwAt(foe, demzo);
  throwAt(foe, demzo, 4).z -= 1.5;
  run(1);
  assert.equal(demzo.hp, 5000 - STANDARD_ATTACK_DAMAGE - 4);
  demzo.siphonStacks = 9;

  const n = finish();
  near(value('demzo', 'AVG-STK', n), (2 + 3 * 6) / 4, 'AVG-STK (1 ember at 2, 3 Firestorms at 6)');
  assert.equal(cell('demzo', 'END-STK', n), '9.0');
  near(value('demzo', 'FS-H/C', n), (landed[0] + 1) / 3, 'FS-H/C');
  assert.equal(cell('demzo', 'FS-H/C', n), ((landed[0] + 1) / 3).toFixed(2));
  assert.equal(cell('demzo', 'FS-MULT%', n), '33%');
  assert.equal(cell('demzo', 'Q-HIT%', n), '100%');
  assert.equal(value('demzo', 'Q-DMG/G', n), STANDARD_ATTACK_DAMAGE);
  assert.equal(value('demzo', 'DMG-TKN/G', n), STANDARD_ATTACK_DAMAGE + 4);
  return `stacks 5.0 at cast / 9.0 at the end, Firestorms of ${landed.join(' / ')} ticks`;
}

function verifyGodsKnight(): string {
  /** Swords: `hits` at the foe, `misses` past them; the ticks are read off the foe's HP */
  const swords = (hits: number, misses: number) => {
    const { sim, a: gk, b: foe, step, until, finish } = scene('gods_knight', 'cat');
    let ticks = 0;
    for (let i = 0; i < hits + misses; i++) {
      gk.x = i < hits ? 0 : 3;
      gk.qCooldown = 0;
      gk.throwLockout = 0;
      step(Q);
      let hp = foe.hp;
      until('the sword is gone', () => {
        const lost = hp - foe.hp;
        hp = foe.hp;
        if (lost > 0) {
          assert.ok(lost === GK_SWORD_HIT_DAMAGE || lost === GK_SWORD_TICK_DAMAGE, `a sword hit for ${lost}`);
          ticks += 1;
        }
        return sim.getState().projectiles.length === 0;
      });
    }
    return { n: finish(), ticks };
  };
  const { n, ticks } = swords(1, 3);
  assert.equal(cell('gods_knight', 'SWD-EOFF%', n), '—', 'no replays: not measured');
  addDiagReplayWithoutE(n, swords(2, 1).n.slots);
  assert.equal(cell('gods_knight', 'SWD-FHT%', n), '25%');
  assert.equal(cell('gods_knight', 'SWD-EOFF%', n), '67%', 'the replays count apart from the matches');
  assert.equal(value('gods_knight', 'SWD-TKS/H', n), ticks);
  assert.equal(cell('gods_knight', 'SWD-OBJ/G', n), '·');

  // One sword through a Mr. Eyeball, a Bone Wall and a Skeleton: objects, never fighter hits
  const guards = [
    ['witch', (s: ReturnType<typeof scene>) => assert.ok(s.sim.summonWinion(s.b))],
    ['skelly_belly', (s: ReturnType<typeof scene>) => assert.ok(s.sim.summonBoneWall(s.b))],
    ['skelly_belly', (s: ReturnType<typeof scene>) => s.sim.burstSkeletonBall({ id: 0, ownerTeam: 1, skeletonTeam: 1 } as Projectile, 0, 0, 'siphon')],
  ] as const;
  const objects = guards.map(([foe, place]) => {
    const s = scene('gods_knight', foe);
    place(s);
    // (they step aside: only what they put up is in the way)
    s.b.x = 3.4;
    s.step(Q);
    s.until('the sword is gone', () => !s.sim.getState().projectiles.some((p) => p.isSword));
    const m = s.finish();
    assert.equal(cell('gods_knight', 'SWD-FHT%', m), '0%', `${foe}: no fighter hit`);
    return m.diag.swordObjects;
  });
  // (a broken Bone Wall lets its Skeletons out: the sword may meet them too)
  assert.equal(objects[0], 1, 'a Mr. Eyeball');
  assert.ok(objects[1] >= 1 && objects[1] <= 1 + BONE_WALL_SPAWN_SKELETONS, `a Bone Wall: ${objects[1]}`);
  assert.equal(objects[2], 1, 'a Skeleton');
  return `25% vs 67% without God's Hand, ${ticks} tick(s) a hit, objects ${objects.join(' / ')}`;
}

/** Divine Aegis and Flick: two shots sent back, one of them brought onto the thrower */
function verifyReflects(): string {
  const shown = [
    { hero: 'gods_knight', prefix: 'AEG', raise: (sim: GameSimulation, f: FighterState) => void sim.spawnDivineAegis(f) },
    { hero: 'hentopius', prefix: 'FLK', raise: (sim: GameSimulation, f: FighterState) => void sim.spawnFlickArmed(f) },
  ].map(({ hero, prefix, raise }) => {
    const { sim, a, b: foe, step, until, throwAt, finish } = scene(hero, 'cat');
    for (const comesBack of [true, false]) {
      foe.x = 0;
      sim.skillEntities.reset();
      raise(sim, a);
      step();
      const ball = throwAt(foe, a);
      until(`${hero} sends it back`, () => ball.ownerTeam === 0);
      foe.x = comesBack ? 0 : 3.4;
      if (comesBack) {
        // Whatever its angle, onto the thrower
        ball.x = foe.x;
        ball.z = foe.z + 2;
        ball.vx = 0;
      } else {
        ball.x = -3;
        ball.vx = 0;
      }
      until('the ball is gone', () => !sim.getState().projectiles.includes(ball));
    }
    assert.equal(foe.hp, 5000 - STANDARD_ATTACK_DAMAGE);
    assert.equal(a.hp, 5000);
    const n = finish();
    assert.equal(n.slots.q.shotsHit, 0, 'never a hit of his own Q');
    const cells = ['REF/G', 'HIT%', 'DMG/G'].map((name) => cell(hero, `${prefix}-${name}`, n));
    assert.deepEqual(cells, ['2.0', '50%', STANDARD_ATTACK_DAMAGE.toFixed(1)], hero);
    return `${prefix} ${cells.join(' ')}`;
  });

  // Reflected Burnt Solar Orb / Fused Orb back-wall shatter -> shrapnel damage credited to reflector's W, reflectHits <= reflects
  for (const [origin, chunkDamage, chunkCount] of [
    ['solar_wind_w', SUN_BURNT_SHRAPNEL_DAMAGE, SUN_BURNT_SHRAPNEL_COUNT],
    ['fused', SUN_FUSED_SHRAPNEL_DAMAGE, SUN_FUSED_SHRAPNEL_COUNT],
  ] as const) {
    const { sim, a: hen, b: sun, step, until, finish } = scene('hentopius', 'sun');
    hen.x = 0;
    sun.x = 0;
    sim.spawnFlickArmed(hen);
    step();
    const burntOrb = sim.spawnProjectile(sun, {
      visualType: sunCounterOrbVisual(origin),
      skillSlot: 'w',
      damage: sunCounterOrbDamage(origin),
      radius: 0.4,
      speed: 12.5,
      vx: 0,
      vz: 12.5,
      spawnX: 0,
      spawnZ: hen.z - 1.2,
      swapHand: false,
      playThrowAnim: false,
      isCounterOrb: true,
      counterOrbOrigin: origin,
    });
    until('Flick sends Burnt Solar Orb back', () => burntOrb.ownerTeam === 0);
    // Send reflected orb past Sun onto Sun's back wall so its shrapnel rebounds into Sun
    burntOrb.x = 0;
    burntOrb.z = sun.z - 0.8;
    burntOrb.vx = 0;
    burntOrb.vz = -12.5;
    until('reflected orb and shrapnel finish', () => sim.getState().projectiles.length === 0);
    const taken = 5000 - sun.hp;
    assert.ok(
      taken >= chunkDamage && taken <= chunkCount * chunkDamage && taken % chunkDamage === 0,
      `Reflected ${origin} orb's back-wall shrapnel hits Sun (${taken} dmg)`,
    );
    const n = finish();
    assert.equal(n.slots.w.damage, taken, 'Reflected Burnt Orb shrapnel damage credited strictly to Flick W');
    assert.deepEqual([n.slots.w.fusedOrbDamage, n.slots.w.counterOrbDamage], [0, 0], "...and to no orb of Sun's");
    assert.equal(n.diag.reflects, 1, '1 reflected Burnt Solar Orb');
    assert.equal(n.diag.reflectHits, 1, 'Multi-chunk shatter counts as at most 1 reflectHit (reflectHits <= reflects)');
  }
  return shown.join(', ');
}

/** Sun's three kinds of counter-orbs: each counted once, a Fused Orb in the F- columns only */
function verifySunOrbs(): string {
  const { sim, a: sun, b: foe, step, until, throwAt, finish } = scene('sun', 'cat');
  // A ring one short of full, all Sunray orbs: Sunray fills it up (Q-born), then a ball burned in Solar Wind fuses one
  sun.sunOrbs = Array.from({ length: SUN_COUNTER_ORB_MAX - 1 }, () => 'sunray_q');
  sun.sunOrbCount = SUN_COUNTER_ORB_MAX - 1;
  // (and E on it too)
  sun.ultCooldown = 0;
  step(E);
  assert.equal(sun.sunOrbCount, SUN_COUNTER_ORB_MAX);
  sun.sunrayTimer = 0;
  sun.sunOrbIcdTimer = 999;
  // (a match starts with W on cooldown)
  sun.wCooldown = 0;
  step(W);
  assert.ok(sun.sunWindArmed);
  // (from the wind's edge, small enough to burn up at its first shrink)
  const ball = throwAt(foe, sun);
  ball.z = sun.z + sun.facingZ * SOLAR_WIND_RADIUS;
  ball.radius = (SOLAR_WIND_BURN_SIZE / SOLAR_WIND_SHRINK_MULT) * 0.99;
  until('the ball burns up', () => !sim.getState().projectiles.includes(ball));
  assert.deepEqual(sun.sunOrbs.map((o) => o === 'fused'), sun.sunOrbs.map((_, k) => k === 0));
  sun.sunWindArmed = false;
  sun.sunWindTimer = 0;
  const hpAfterCasts = foe.hp;

  // One orb of each kind hits, and another Fused Orb goes past into the back wall: its chunks come back at the foe
  const orb = (origin: SunOrbOrigin, past: boolean) => {
    foe.x = 0;
    foe.inkStacks = 0;
    const speed = STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT;
    sim.spawnProjectile(sun, {
      visualType: sunCounterOrbVisual(origin),
      skillSlot: origin === 'sunray_q' ? 'q' : 'w',
      damage: sunCounterOrbDamage(origin),
      radius: sunCounterOrbRadius(origin),
      speed,
      vx: 0,
      vz: -speed,
      spawnX: 0,
      spawnZ: foe.z + (past ? -0.8 : 0.8),
      swapHand: false,
      playThrowAnim: false,
      isCounterOrb: true,
      counterOrbOrigin: origin,
    });
    const before = foe.hp;
    until('the orb and its chunks are gone', () => sim.getState().projectiles.length === 0);
    return before - foe.hp;
  };
  assert.equal(orb('fused', false), SUN_FUSED_ORB_DAMAGE);
  assert.equal(orb('solar_wind_w', false), SUN_BURNT_ORB_DAMAGE);
  assert.equal(orb('sunray_q', false), SUN_SUNRAY_ORB_DAMAGE);
  const chunks = orb('fused', true);
  // (how much of the fan lands on one body depends on its spread)
  assert.ok(chunks > 0 && chunks <= SUN_FUSED_SHRAPNEL_COUNT * SUN_FUSED_SHRAPNEL_DAMAGE && chunks % SUN_FUSED_SHRAPNEL_DAMAGE === 0, `Fused shrapnel hits (${chunks} dmg)`);

  const { q, w, e } = finish().slots;
  assert.deepEqual([w.fusedOrbsFormed, w.fusedOrbsFired, w.fusedOrbHits, w.fusedOrbDamage], [1, 2, 1, SUN_FUSED_ORB_DAMAGE + chunks], 'Fused Orbs');
  assert.deepEqual([w.counterOrbsCreated, w.counterOrbsFired, w.counterOrbHits, w.counterOrbDamage], [0, 1, 1, SUN_BURNT_ORB_DAMAGE], 'W-born: no Fused one');
  assert.deepEqual([q.counterOrbsCreated, q.counterOrbsFired, q.counterOrbHits, q.counterOrbDamage], [1, 1, 1, SUN_SUNRAY_ORB_DAMAGE], 'Q-born: no Fused one');
  assert.deepEqual([q.fusedOrbsFormed, q.fusedOrbsFired, q.fusedOrbHits, q.fusedOrbDamage], [0, 0, 0, 0], "Fused Orbs are W's alone");
  assert.equal(w.shots, w.counterOrbsFired + w.fusedOrbsFired, "All W's shots");
  assert.equal(w.damage, w.counterOrbDamage + w.fusedOrbDamage, "All W's damage, each hit once");
  assert.equal(q.damage + w.damage + e.damage, 5000 - foe.hp, 'Together, all the foe lost');
  assert.equal(e.damage, 5000 - hpAfterCasts, 'The rest is Sunray');
  return `formed ${w.fusedOrbsFormed}, fired ${w.fusedOrbsFired}, hit ${w.fusedOrbHits} for ${w.fusedOrbDamage} with ${chunks} of shrapnel; Burnt ${w.counterOrbDamage}, Sunray ${q.counterOrbDamage}`;
}

function verifyWitch(): string {
  const { sim, a: witch, b: foe, step, until, run, finish } = scene('witch', 'cat');
  const state = sim.getState();
  let ticks = 0;
  let up = 0;
  let last = state.tick;
  const watch = () => {
    if (state.tick === last) return;
    last = state.tick;
    ticks += 1;
    if (witch.witchRitualActive) up += 1;
  };
  const gone = () => state.projectiles.length === 0;
  const shoot = () => {
    witch.qCooldown = 0;
    witch.throwLockout = 0;
    step(Q);
    watch();
  };
  const settle = (what: string) => until(what, () => (watch(), gone()));

  // Outside: 2 Hex Bolts and 1 eyeball land
  shoot();
  settle('Hex 1');
  shoot();
  settle('Hex 2');
  assert.ok(sim.summonWinion(witch));
  state.winions.forEach((w) => (w.attackTimer = 1e6));
  until('an eyeball is out', () => (watch(), !gone()));
  const outside = 5000 - foe.hp;
  state.winions.forEach((w) => (w.attackTimer = 1e6));
  settle('the eyeball');
  const outsideAll = 5000 - foe.hp;

  // During Ritual: 1 Hex Bolt, and 1 eyeball that lands long after the circle is gone
  witch.ultCooldown = 0;
  step(E);
  watch();
  assert.ok(witch.witchRitualActive);
  shoot();
  settle('Hex 3');
  // (late enough that the slow eyeball outlives the circle)
  run(1.5, watch);
  assert.ok(sim.summonWinion(witch));
  until('an eyeball is out', () => (watch(), !gone()));
  state.winions.forEach((w) => (w.attackTimer = 1e6));
  until('Ritual is over', () => (watch(), !witch.witchRitualActive));
  assert.ok(!gone(), 'the eyeball is still in the air');
  settle('it lands after Ritual');
  const paid = 5000 - witch.hp;
  run(0.5, watch);

  const n = finish();
  const names = ['Q-NRM/G', 'Q-RIT/G', 'W-NRM/G', 'W-RIT/G'];
  const [qOut, qRit, wOut, wRit] = names.map((name) => value('witch', name, n));
  assert.deepEqual([qOut, qRit], [2 * STANDARD_ATTACK_DAMAGE, STANDARD_ATTACK_DAMAGE]);
  assert.deepEqual([wOut, wRit], [WINION_EYEBALL_DAMAGE, WINION_EYEBALL_DAMAGE]);
  assert.equal(outside, 2 * STANDARD_ATTACK_DAMAGE);
  assert.equal(outsideAll, qOut + wOut);
  assert.equal(qOut + qRit, n.slots.q.damage, "Q's DMG/G");
  assert.equal(wOut + wRit, n.slots.w.damage, "W's DMG/G");
  assert.equal(qOut + qRit + wOut + wRit, 5000 - foe.hp, 'all the HP the foe lost');
  assert.ok(paid > 0);
  assert.equal(value('witch', 'HP-COST/G', n), paid);
  assert.equal(value('witch', 'HP-COST/G', n), -n.slots.e.hp, "Ritual's HP/G");
  near(value('witch', 'RIT-UP%', n), (100 * up) / ticks, 'RIT-UP%');
  return `Q ${qOut} + ${qRit}, W ${wOut} + ${wRit}, Ritual up ${cell('witch', 'RIT-UP%', n)}, ${paid} HP paid`;
}

function verifyBoar(): string {
  const { sim, a: boar, b: foe, engine, step, until, run, throwAt, finish } = scene('boar', 'cat');
  assert.equal(boar.hideArmor, IRON_HIDE_ARMOR, 'on from the start');
  // Broken by one ball: only what it had counts, not the ball's overkill
  throwAt(foe, boar, IRON_HIDE_ARMOR + 20);
  until('it breaks', () => boar.hideState === 'broken');
  assert.equal(boar.hp, 5000);
  // Put on again, scratched, taken off and put back on: the armor it kept is not granted twice
  until('W is ready', () => boar.wCooldown <= 0);
  step(W);
  step();
  throwAt(foe, boar, 5);
  until('it soaks 5', () => boar.hideArmor === IRON_HIDE_ARMOR - 5);
  run(0.3);
  step(W);
  assert.equal(boar.hideState, 'off');
  // Bare: a ball before Rage is HP lost, but no Rage damage
  throwAt(foe, boar, 7);
  until('it hits him', () => boar.hp < 5000);
  run(0.3);

  // Rage: his dash sends a ball back, a boulder of his hits, a ball lands on the shield, fire goes to HP
  boar.ultCooldown = 0;
  step(E);
  assert.ok(boar.boarDashingMid);
  const parried = sim.spawnProjectile(foe, { damage: STANDARD_ATTACK_DAMAGE, skillSlot: 'q', offsetX: 0 });
  parried.x = boar.x;
  parried.z = boar.z + boar.facingZ * (boar.radius + parried.radius + 0.2);
  until('he sends it back', () => parried.ownerTeam === 0);
  parried.x = foe.x;
  parried.z = foe.z + 2;
  parried.vx = 0;
  until('he holds the line', () => !boar.boarDashingMid);
  boar.qCooldown = 0;
  boar.throwLockout = 0;
  step(Q);
  until('both land', () => !sim.getState().projectiles.some((p) => p.ownerTeam === 0));
  const dealt = 5000 - foe.hp;
  assert.ok(boar.boarRageTimer > 0, 'still raging');
  const hpBefore = boar.hp;
  throwAt(foe, boar, BOAR_RAGE_SHIELD - 2);
  until('the shield soaks it', () => boar.boarRageShield === 2);
  engine.hellfireBurnHit(foe, boar, 4);
  assert.equal(boar.hp, hpBefore - 4);
  until('Rage is over', () => boar.boarRageTimer <= 0 && !boar.boarDashingHome);
  throwAt(foe, boar, 9);
  until('one more hits him, home again', () => boar.hp === hpBefore - 4 - 9);
  step(W);
  assert.equal(boar.hideState, 'up');
  step();

  const n = finish();
  assert.deepEqual([n.diag.hideGranted, n.diag.hideAbsorbed], [2 * IRON_HIDE_ARMOR, IRON_HIDE_ARMOR + 5]);
  assert.equal(n.diag.hideAbsorbed, n.slots.w.hp, "Iron Hide's HP/G");
  assert.equal(n.diag.hideGranted - n.diag.hideAbsorbed, boar.hideArmor, 'the rest is still on him');
  const efficiency = value('boar', 'IH-EFF%', n);
  near(efficiency, (100 * (IRON_HIDE_ARMOR + 5)) / (2 * IRON_HIDE_ARMOR), 'IH-EFF%');
  assert.ok(efficiency <= 100);
  assert.equal(n.slots.e.casts, 1);
  assert.equal(cell('boar', 'RG-H/C', n), '2.00', 'the ball sent back and the boulder');
  assert.equal(value('boar', 'RG-DMG/G', n), dealt);
  assert.equal(value('boar', 'RG-TKN/G', n), BOAR_RAGE_SHIELD - 2 + 4, 'shield and HP, only while raging');
  assert.equal(n.diag.damageTaken, 5000 - boar.hp);
  return `Iron Hide ${n.diag.hideAbsorbed} of ${n.diag.hideGranted}, Rage 2 hits for ${dealt}, takes ${n.diag.rageTaken}`;
}

function verifyCatLeap(): string {
  const { sim, a: cat, b: foe, step, until, throwAt, finish } = scene('cat', 'demzo');
  // A Hairball on a free foe, then one on them tangled in the Yarn Patch
  throwAt(cat, foe);
  until('the first lands', () => foe.hp < 5000);
  cat.ultCooldown = 0;
  step(E);
  let tangled = 0;
  let last = sim.getState().tick;
  const watch = () => {
    if (sim.getState().tick !== last && foe.yarnTangled) tangled += DT;
    last = sim.getState().tick;
  };
  until('the patch is under them', () => (watch(), foe.yarnTangled));
  const second = throwAt(cat, foe);
  until('the second lands', () => (watch(), !sim.getState().projectiles.includes(second)));
  until('the patch is gone', () => (watch(), !foe.yarnTangled && cat.yarnPatchTimer <= 0));
  const n = finish();
  assert.equal(n.slots.q.damage, 2 * STANDARD_ATTACK_DAMAGE);
  assert.equal(value('cat', 'CC-FLW-DMG/G', n), STANDARD_ATTACK_DAMAGE, 'only the hit in the patch');
  assert.ok(Math.abs(value('cat', 'CC-S/G', n) - tangled) <= DT + 1e-6, `CC-S/G ${value('cat', 'CC-S/G', n)} vs ${tangled}`);
  return `${cell('cat', 'CC-S/G', n)} s tangled, 1 of 2 Hairballs in it`;
}

/** Real matches of every warrior: the diagnostics add up to the main tables' numbers */
function verifyAddsUp(): string {
  const { jobs, results, summaries, diagnostics } = measure(['--ai', 'scripted', '-d', 'chill,perfect', '-n', '1', '--no-worth']);
  assert.ok(results.every((r) => r.tallies && r.diag), 'every unchanged match is recorded');
  const rowsOf = (warriorId: string) =>
    (['standard', 'classic'] as const).flatMap((mode) =>
      (['chill', 'perfect', 'all'] as const).map((row) => {
        const n = diagnostics.get(diagKey(mode, warriorId, row));
        assert.ok(n, `${mode} ${warriorId} ${row}`);
        // The same matches and totals as the main tables
        for (const slot of ['q', 'w', 'e'] as const) {
          const summary = summaries.find((s) => s.mode === mode && s.warriorId === warriorId && s.slot === slot);
          if (!summary) continue;
          const main = row === 'all' ? summary.all : summary.byDifficulty[row];
          assert.equal(n.games, main?.games);
          assert.deepEqual(n.slots[slot], main?.total, `${mode} ${warriorId} ${slot} ${row}`);
        }
        return n;
      }),
    );
  for (const n of rowsOf('skelly_belly')) {
    const { diag, slots } = n;
    near(diag.ballDamage + diag.ballSkeletonDamage, slots.q.damage, 'Skelly Q');
    near(diag.wallSkeletonDamage, slots.w.damage, 'Skelly W');
    near(diag.revivedSkeletonDamage + diag.poppedSkeletonDamage, slots.e.damage, 'Skelly E');
    assert.ok(diag.ballHits <= slots.q.shotsHit && slots.q.shotsHit <= diag.ballHits + diag.ballSkeletonsHit, 'Skelly Q hits');
    assert.ok(diag.onHitSkeletons <= diag.ballHits && diag.onHitSkeletons <= diag.ballSkeletons);
    assert.equal(diag.startSkulls, SKELLY_START_SKULLS * n.games, 'the head start, every match');
    assert.ok(
      diag.revivedSkeletons <= diag.skulls + diag.startSkulls && diag.backWallSkulls <= diag.skulls,
      'the Requiem funnel only narrows',
    );
    assert.ok(diag.wallsBroken + diag.wallsExpired <= slots.w.casts);
  }
  for (const { diag, slots } of rowsOf('demzo')) {
    assert.equal(diag.stackCasts, slots.q.shots + slots.e.casts, 'Demzo Q + E casts');
    assert.ok(diag.hellfireMultiCasts <= slots.e.casts && 2 * diag.hellfireMultiCasts <= diag.hellfireTicks);
  }
  for (const { diag, slots } of rowsOf('gods_knight')) assert.ok(diag.swordTicks >= slots.q.shotsHit);
  for (const { diag, slots } of rowsOf('witch')) {
    assert.ok(diag.ritualHexDamage <= slots.q.damage && diag.ritualEyeballDamage <= slots.w.damage);
    near(diag.ritualHpPaid, -slots.e.hp, 'Witch HP cost');
  }
  for (const { diag, slots } of rowsOf('boar')) {
    near(diag.hideAbsorbed, slots.w.hp, 'Iron Hide');
    assert.ok(diag.hideAbsorbed <= diag.hideGranted && diag.hideAbsorbed > 0, 'never over 100%');
    assert.ok(diag.rageHits >= slots.e.shotsHit);
  }
  for (const id of ['gods_knight', 'hentopius', 'boar']) {
    for (const { diag } of rowsOf(id)) assert.ok(diag.reflectHits <= diag.reflects, id);
  }
  // In a 1v1 every HP a fighter lost to a hit is damage of the other's skills
  for (const job of jobs) {
    const { tallies, diag } = results[job.index - 1];
    if (!tallies || !diag) continue;
    for (const team of [0, 1] as const) {
      const other = tallies[team === 0 ? 1 : 0];
      near(diag[team].damageTaken, other.q.damage + other.w.damage + other.e.damage, `match ${job.index}: damage taken`);
    }
  }
  return `${results.length} matches`;
}

/** SWD-EOFF% comes from the God's Hand replays alone, and reading them moves no main-table number */
function verifyEoffReplays(): string {
  const argv = ['--ai', 'scripted', '--auto', '-d', 'perfect', '-n', '2', '-w', 'gods_knight,cat,boar'];
  const { jobs, results, summaries, diagnostics } = measure(argv);
  const n = diagnostics.get(diagKey('standard', 'gods_knight', 'perfect'))!;
  let shots = 0;
  let hits = 0;
  for (const job of jobs) {
    const { tallies } = results[job.index - 1];
    const eOff = job.off?.slot === 'e' && job.warriors[job.off.team] === 'gods_knight';
    assert.equal(tallies !== null, job.off === null || eOff, 'only those replays are recorded');
    if (!eOff || !tallies || !job.off) continue;
    assert.equal(tallies[job.off.team].e.casts, 0, "God's Hand is off");
    shots += tallies[job.off.team].q.shots;
    hits += tallies[job.off.team].q.shotsHit;
  }
  assert.ok(shots > 0);
  near(value('gods_knight', 'SWD-EOFF%', n), (100 * hits) / shots, 'SWD-EOFF%');
  // The unchanged matches alone: the same numbers without any replay
  const plain = measure([...argv, '--no-worth']);
  for (const s of summaries) {
    const twin = plain.summaries.find((p) => p.warriorId === s.warriorId && p.slot === s.slot)!;
    assert.deepEqual([s.all.games, s.all.winWith, s.all.total], [twin.all.games, twin.all.winWith, twin.all.total], s.skill);
  }
  const alone = plain.diagnostics.get(diagKey('standard', 'gods_knight', 'perfect'))!;
  assert.deepEqual([alone.diag, alone.qWithoutE], [n.diag, null]);
  return `${cell('gods_knight', 'SWD-FHT%', n)} with, ${cell('gods_knight', 'SWD-EOFF%', n)} without`;
}

/** Every asked-for column, in order, and a line for each in --help */
function verifyColumnsAndHelp(): string {
  const expected: Record<string, string> = {
    'SKELLY BELLY DIAGNOSTICS':
      'BALL-HIT% BALL-DMG/G QSK-SPN/G QSK-HIT% QSK-DMG/G BW-SKL/G OH-SKL/G BW-BRK% WSK-SPN/G WSK-HIT% WSK-DMG/G SKULL/G ST-SKL/G ESK-REV/G ESK-HIT% ESK-DMG/G POP-SPN/G POP-DMG/G',
    'DEMZO DIAGNOSTICS': 'AVG-STK END-STK Q-HIT% Q-DMG/G FS-H/C FS-MULT% DMG-TKN/G',
    "GOD'S KNIGHT DIAGNOSTICS": 'SWD-FHT% SWD-EOFF% SWD-TKS/H SWD-OBJ/G AEG-REF/G AEG-HIT% AEG-DMG/G',
    'WITCH DIAGNOSTICS': 'RIT-UP% Q-NRM/G Q-RIT/G W-NRM/G W-RIT/G HP-COST/G',
    'BOAR DIAGNOSTICS': 'IH-GRNT/G IH-ABS/G IH-EFF% RG-H/C RG-DMG/G RG-TKN/G',
    'REFLECT & CC DIAGNOSTICS': 'FLK-REF/G FLK-HIT% FLK-DMG/G CC-S/G CC-FLW-DMG/G',
  };
  assert.deepEqual(Object.fromEntries(DIAG_TABLES.map((t) => [t.title, t.columns.map((c) => c.name).join(' ')])), expected);
  const help = helpText();
  for (const table of DIAG_TABLES) {
    const section = help.slice(help.indexOf(`\n${table.title}\n`));
    assert.ok(help.includes(`\n${table.title}\n`), table.title);
    for (const c of table.columns) assert.ok(section.includes(`\n  ${c.name} `) && c.help.length > 0, c.name);
  }
  // Nothing played: every cell is a dot, as in the SUN DIAGNOSTICS
  for (const c of COLUMNS.values()) assert.ok(diagCell(c, undefined).includes('·') && diagCell(c, emptyDiagNumbers()).includes('·'));
  return `${COLUMNS.size} columns`;
}

/** --subskills replays the same matches once more per sub-mechanic, and leaves every other number of the report alone */
function verifySubSkillReport(): string {
  const argv = ['--ai', 'scripted', '-d', 'chill,perfect', '-n', '1', '-w', 'sun,skelly_belly,demzo'];
  const plain = measure(argv);
  const asked = measure([...argv, '--subskills=demzo,sun']);
  assert.deepEqual(plain.subSkills, [], 'only when asked for');
  // The unchanged matches and the Q / W / E replays come first, the very same ones
  const main = plain.jobs.length;
  assert.deepEqual(asked.jobs.slice(0, main), plain.jobs);
  assert.deepEqual(asked.results.slice(0, main), plain.results);
  assert.deepEqual(asked.summaries, plain.summaries);
  assert.deepEqual([...asked.diagnostics], [...plain.diagnostics]);

  // Only the listed warriors' parts, in every mode; without a list, all of them
  const ids = (Object.keys(SUB_SKILLS) as SubSkillId[]).filter((id) => ['demzo', 'sun'].includes(SUB_SKILLS[id].warriorId));
  assert.deepEqual([...new Set(asked.subSkills.map((s) => s.id))], ids);
  assert.equal(asked.subSkills.length, 2 * ids.length);
  const all = measure(['--ai', 'scripted', '--auto', '-d', 'chill', '-n', '1', '--no-worth', '--subskills']);
  assert.deepEqual(all.subSkills.map((s) => s.id), Object.keys(SUB_SKILLS));

  // POINTS = the main table's win rate minus the replays', match by match on the same seeds
  const near100 = (rate: number) => Math.round(rate * 1e9) / 1e9;
  for (const s of asked.subSkills) {
    const { warriorId, slot } = SUB_SKILLS[s.id];
    const parent = asked.summaries.find((m) => m.mode === s.mode && m.warriorId === warriorId && m.slot === slot)!;
    for (const [row, numbers] of [['all', s.all], ...Object.entries(s.byDifficulty)] as const) {
      const jobs = asked.jobs.filter(
        (j) => j.sub?.id === s.id && j.mode === s.mode && (row === 'all' || j.difficulty === row),
      );
      let without = 0;
      for (const job of jobs) {
        const base = asked.jobs[job.baseIndex - 1];
        assert.deepEqual([base.warriors, base.noiseShift, base.mode, base.difficulty], [job.warriors, job.noiseShift, job.mode, job.difficulty]);
        assert.ok(!base.off && !base.sub, 'measured against the unchanged match');
        assert.equal(job.warriors[job.sub!.team], warriorId);
        const { winner } = asked.results[job.index - 1];
        without += winner === 'draw' ? 0.5 : Number(winner === job.sub!.team);
      }
      const main = row === 'all' ? parent.all : parent.byDifficulty[row as 'chill'];
      assert.equal(numbers!.games, main!.games, s.id);
      assert.equal(jobs.length, numbers!.games, s.id);
      assert.equal(near100(numbers!.winWith), near100(main!.winWith), `${s.id}: the warrior's own win rate`);
      near(numbers!.worth!.points, 100 * (main!.winWith - without / jobs.length), `${s.id} ${row} POINTS`);
    }
  }

  // --help says what each one leaves out; a warrior who is not there is an error
  const help = helpText();
  for (const { name, off } of Object.values(SUB_SKILLS)) assert.ok(help.includes(name) && help.includes(off), name);
  assert.throws(() => measure([...argv, '--subskills=nobody']), /--subskills/);
  assert.throws(() => measure([...argv, '--subskills=cat']), /--warriors/);
  return `${ids.length} parts of 2 warriors, ${asked.jobs.length - main} replays; ${all.subSkills.length} without a list`;
}

const SUITES: readonly (readonly [string, () => string])[] = [
  ['Recording a match never changes it (hooked = plain engine)', verifyRecordingChangesNothing],
  ['Skelly Belly: ball vs its Skeleton, back wall vs on-hit, Bone Wall broken vs expired, revives vs pops', verifySkellyBelly],
  ["Skelly Belly: Requiem's start skulls are E's, never Q's back-wall skulls or W's", verifyHeadStartCredit],
  ['Demzo: stacks per cast and at the end, Firestorm ticks per cast, damage taken', verifyDemzo],
  ["God's Knight: Sacred Sword on fighters with and without God's Hand, ticks, objects", verifyGodsKnight],
  ['Divine Aegis and Flick: shots sent back, and those that hit', verifyReflects],
  ['Sun: Fused, Burnt and Sunray orbs, each counted once', verifySunOrbs],
  ['Witch: damage inside vs outside Ritual adds up, uptime, HP paid', verifyWitch],
  ['Boar: Iron Hide granted vs absorbed, Rage hits, damage dealt and taken', verifyBoar],
  ['Cat: time tangled, and her hits meanwhile', verifyCatLeap],
  ['Real matches: the diagnostics add up to the main tables', verifyAddsUp],
  ["SWD-EOFF%: only the God's Hand replays, and no main-table number moves", verifyEoffReplays],
  ['Every column is there, in order, and in --help', verifyColumnsAndHelp],
  ['--subskills: POINTS against the same matches, only what was asked for, and nothing else moves', verifySubSkillReport],
];

export function main(): number {
  console.log('\n  SKILL REPORT DIAGNOSTICS (scripts/skill-diagnostics.test.ts)\n');
  let failed = 0;
  for (const [name, verify] of SUITES) {
    try {
      console.log(`  [PASS] ${name} (${verify()})`);
    } catch (err) {
      failed += 1;
      console.error(`  [FAIL] ${name}:`, err);
    }
  }
  console.log(failed === 0 ? `\n  ALL ${SUITES.length}/${SUITES.length} DIAGNOSTICS SUITES PASSED.\n` : `\n  [FAIL] ${failed} diagnostics suite(s) failed.\n`);
  return failed === 0 ? 0 : 1;
}
