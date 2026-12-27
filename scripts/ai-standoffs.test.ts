import assert from 'node:assert/strict';
import { computeAiInput, computeTeacherAiInput } from '../src/engine/ai';
import { getTrainedNet } from '../src/engine/ai/policyNet';
import {
  besidePatchX,
  classicReloadX,
  hasInitiative,
  laneInTheWay,
  mudPuddleExitX,
  OPENING_SEC,
  pennedIn,
  siphonReadyIn,
  yarnPatchExitX,
  type BallLanes,
} from '../src/engine/ai/tactics';
import { TEAM_SPREAD, teamTacticsInput } from '../src/engine/ai/teamTactics';
import { computeSlotAiInput, teamAiView } from '../src/engine/ai/teamView';
import { FIGHTER_RADIUS, MATCH_DURATION_SEC, PLAYER_MAX_X, PLAYER_MIN_X, SIMULATION_STEP_SEC } from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import {
  createEmptyPlayerInput,
  type AiDifficulty,
  type FighterState,
  type GameplayMode,
  type PlayerInput,
  type Team,
} from '../src/engine/types';
import { CAT_YARN_PATCH_DURATION_SEC, CAT_YARN_PATCH_HALF_WIDTH } from '../src/engine/warriors/constants/cat_skills';
import { DEMZO_DIGEST_SEC, SIPHON_COOLDOWN_SEC } from '../src/engine/warriors/constants/demzo_skills';
import { SUNRAY_DURATION_SEC } from '../src/engine/warriors/constants/sun_skills';
import { PLAYABLE_WARRIOR_IDS } from '../src/engine/warriors/registry';

const DT = SIMULATION_STEP_SEC;
const IDLE = createEmptyPlayerInput();
const ticksOf = (sec: number): number => Math.round(sec / DT);
/** Slower than this (units/s) is standing still */
const STILL_SPEED = 0.6;

/** Nothing of theirs is ready, and nothing gets thrown */
function disarm(f: FighterState): void {
  f.attackTimer = f.throwLockout = f.qCooldown = f.wCooldown = f.ultCooldown = 99;
}

/** Two disarmed warriors facing each other mid-court, past the first moments of a match (the AI casts nothing in those) */
function faceOff(blueId: string, redId: string, mode: GameplayMode): { sim: GameSimulation; blue: FighterState; red: FighterState } {
  const sim = new GameSimulation([blueId, redId], { seed: 5 });
  sim.reset([blueId, redId], 'playing', mode);
  const [blue, red] = [sim.getFighterById(0), sim.getFighterById(1)];
  disarm(blue);
  disarm(red);
  for (let k = 0; k < 60; k++) sim.stepWithInputs([IDLE, IDLE], DT);
  blue.x = red.x = 0;
  return { sim, blue, red };
}

const teacher = (sim: GameSimulation, team: Team): PlayerInput => computeTeacherAiInput(sim.getState(), team);

/** The longest both stood still at once over `sec` s of the scripted AI on both sides; `before(k)` runs ahead of every tick */
function longestStill(sim: GameSimulation, sec: number, before: (tick: number) => void): number {
  const [blue, red] = [sim.getFighterById(0), sim.getFighterById(1)];
  let still = 0;
  let longest = 0;
  for (let k = 0; k < ticksOf(sec); k++) {
    before(k);
    sim.stepWithInputs([teacher(sim, 0), teacher(sim, 1)], DT);
    still = Math.abs(blue.vx) < STILL_SPEED && Math.abs(red.vx) < STILL_SPEED ? still + DT : 0;
    longest = Math.max(longest, still);
  }
  return longest;
}

/** The initiative: exactly one side has it at any moment, both as often, and never for long */
function verifyInitiative(): void {
  const ticks = ticksOf(MATCH_DURATION_SEC);
  let blue = 0;
  let run = 0;
  let longest = 0;
  for (let t = 0; t < ticks; t++) {
    assert.notEqual(hasInitiative(t, 0), hasInitiative(t, 1), `Exactly one side has the initiative (tick ${t})`);
    if (hasInitiative(t, 0)) blue += 1;
    run = t > 0 && hasInitiative(t, 0) === hasInitiative(t - 1, 0) ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  assert.ok(Math.abs(blue / ticks - 0.5) <= 0.1, `Both sides have it about as often (blue ${((100 * blue) / ticks).toFixed(0)}%)`);
  assert.ok(longest * DT <= 5, `It changes hands at least every 5 s (${(longest * DT).toFixed(1)} s)`);
}

/** Out of a Yarn Patch or Mud Puddle by the nearer side, unless a ball is coming down that way and not the other */
function verifyWaysOut(): void {
  const none: BallLanes = [];
  assert.equal(laneInTheWay([[1, 2]], 0, 3), true, 'A lane between us and the spot is in the way');
  assert.equal(laneInTheWay([[1, 2]], 0, -3), false, '...not when we go the other way');
  assert.equal(laneInTheWay([[-1, 2]], 0, 3), false, '...nor when we already stand in it');
  const patch = { a: -1.75, b: 1.75, from: 0, to: 3 };
  for (const [name, exit] of [
    ['Yarn Patch', yarnPatchExitX],
    ['Mud Puddle', mudPuddleExitX],
  ] as const) {
    const from = (x: number, lanes: BallLanes, lo = -4, hi = 4) => exit(patch, x, x, lo, hi, lanes);
    assert.ok(from(-0.3, none) < patch.a, `${name}: the nearer side`);
    assert.ok(from(-0.3, [[-2, -0.6]]) > patch.b, `${name}: the other side with a ball coming down the near one`);
    assert.ok(from(-0.3, [[-2, -0.6], [0.6, 2]]) < patch.a, `${name}: the nearer side when both have one`);
    assert.ok(from(-0.3, [[-2, -0.6]], -4, 1.8) < patch.a, `${name}: never off the court`);
    assert.equal(from(3, none), 3, `${name}: a spot outside it stays as it is`);
  }
}

/** Classic, everything reloading: nobody freezes on the reload spot (a fixed distance away, both once stood there facing each other) */
function verifyReloadKeepsMoving(): void {
  for (const team of [0, 1] as const) {
    const me = faceOff('cat', 'cat', 'classic').sim.getFighterById(team);
    const spots = Array.from({ length: ticksOf(12) }, (_, t) => classicReloadX(me, 0, FIGHTER_RADIUS, t, PLAYER_MIN_X, PLAYER_MAX_X));
    assert.ok(Math.max(...spots) - Math.min(...spots) > 1, 'The reload spot strolls');
    assert.ok(spots.every((x) => Math.sign(x) === (team === 0 ? -1 : 1)), 'on our usual side');
    assert.ok(spots.every((x) => Math.abs(x) > 2 * FIGHTER_RADIUS), "out of the opponent's lane");
    const wall = team === 0 ? PLAYER_MIN_X : PLAYER_MAX_X;
    const cornered = classicReloadX(me, wall, FIGHTER_RADIUS, 0, PLAYER_MIN_X, PLAYER_MAX_X);
    assert.ok(cornered > PLAYER_MIN_X && cornered < PLAYER_MAX_X, 'or the other one, with a wall there');
  }
  for (const id of PLAYABLE_WARRIOR_IDS) {
    const { sim, blue, red } = faceOff(id, id, 'classic');
    const longest = longestStill(sim, 8, () => {
      disarm(blue);
      disarm(red);
    });
    assert.ok(longest < 1.5, `${id} vs ${id}, reloading: both stood still for ${longest.toFixed(1)} s`);
  }
}

/**
 * Classic, kept from lining up: two Cats, each in the pocket between the other's Yarn Patch and a wall, both stood at its
 * edge with their throws ready until it was gone. They stroll there and throw anyway
 */
function verifyPennedIn(): void {
  const fence = { a: -1, b: 1, to: 2 };
  assert.equal(pennedIn([fence], 3, -3, 1.5, 1), true, 'Kept from lining up for longer than the throw takes to come back');
  assert.equal(pennedIn([fence], 3, -3, 1.5, 2.5), false, '...not when it comes back later: saved for when the way is clear');
  assert.equal(pennedIn([fence], 3, 2, 1.5, 1), false, 'Lined up already');
  assert.equal(pennedIn([fence], 3, 0.2, 1.5, 1), false, 'A spot to throw from on our side of it');
  assert.equal(pennedIn([null], 3, -3, 1.5, 1), false, 'Nothing in the way');

  const { sim, blue, red } = faceOff('cat', 'cat', 'classic');
  blue.x = 3;
  red.x = -3;
  const waits = Array.from({ length: ticksOf(12) }, (_, t) => besidePatchX(fence, blue, -3, t, PLAYER_MIN_X, PLAYER_MAX_X) ?? NaN);
  assert.ok(waits.every((x) => x > fence.b && x < PLAYER_MAX_X), 'Waits on our side of it, on the court');
  assert.ok(Math.max(...waits) - Math.min(...waits) > 0.8, '...strolling');
  assert.equal(besidePatchX(fence, blue, 2, 0, PLAYER_MIN_X, PLAYER_MAX_X), null, 'Nothing in between: no wait');

  const longest = longestStill(sim, 6, () => {
    // Her patch on each one's side, in the middle, for good; throws come back as usual, leaps don't
    for (const [me, foe] of [
      [blue, red],
      [red, blue],
    ]) {
      me.yarnPatchX = 0;
      me.yarnPatchZ = foe.z;
      me.yarnPatchTimer = CAT_YARN_PATCH_DURATION_SEC;
      me.ultCooldown = 99;
      if (me.qCooldown > 10) me.qCooldown = me.wCooldown = me.throwLockout = 0;
    }
  });
  const thrown = [blue.projectilesThrown, red.projectilesThrown];
  assert.ok(Math.abs(blue.x) > CAT_YARN_PATCH_HALF_WIDTH && Math.abs(red.x) > CAT_YARN_PATCH_HALF_WIDTH, 'Both stay out of the patches');
  assert.ok(longest < 1.5, `Penned in beside a patch, both stood still for ${longest.toFixed(1)} s`);
  assert.ok(Math.min(...thrown) >= 6, `...and threw on (${thrown.join(' / ')} balls in 6 s)`);
}

/** Balls landing just beside a Cat: no reason to stay in a Yarn Patch, nor to hold her leap back for a dodge heal */
function verifyBallsBesideACat(): void {
  for (const side of [-1, 1] as const) {
    for (const off of [1.5, 1.6, 1.7]) {
      const beside = (sim: GameSimulation, foe: FighterState, me: FighterState) => {
        const ball = sim.spawnStandardAttack(foe);
        ball.x = me.x + side * off;
        ball.vx = 0;
        ball.z = me.z + Math.abs(ball.vz) * 0.6;
      };
      {
        const { sim, blue, red } = faceOff('cat', 'cat', 'standard');
        blue.yarnPatchX = red.x;
        blue.yarnPatchZ = red.z;
        blue.yarnPatchTimer = CAT_YARN_PATCH_DURATION_SEC;
        beside(sim, blue, red);
        for (let k = 0; k < ticksOf(0.5); k++) sim.stepWithInputs([IDLE, teacher(sim, 1)], DT);
        assert.ok(-side * red.x > 0.6, `In a patch, a ball landing ${off} beside her: out by the other side (${(side * red.x).toFixed(2)})`);
      }
      {
        const { sim, blue, red } = faceOff('cat', 'cat', 'standard');
        red.hp = red.maxHp - 10;
        red.ultCooldown = 0;
        let leaptAt = -1;
        for (let k = 0; k < ticksOf(4) && leaptAt < 0; k++) {
          if (sim.getState().projectiles.length === 0) beside(sim, blue, red);
          const input = teacher(sim, 1);
          if (input.ult) leaptAt = k * DT;
          sim.stepWithInputs([IDLE, input], DT);
        }
        assert.ok(leaptAt >= 0, `A steady stream of balls landing ${off} beside a hurt Cat never held her leap back`);
      }
    }
  }
}

/** Two ready ultimates that wait for each other: Sun against God's Knight, and Sun against Sun, take turns */
function verifyReadyUltimatesTakeTurns(): void {
  for (const foeId of ['gods_knight', 'sun']) {
    const { sim, blue, red } = faceOff('sun', foeId, 'classic');
    const cast = [0, 0];
    for (let k = 0; k < ticksOf(12); k++) {
      disarm(blue);
      disarm(red);
      blue.ultCooldown = red.ultCooldown = 0;
      const wants = [teacher(sim, 0).ult, teacher(sim, 1).ult];
      assert.ok(!(wants[0] && wants[1]), `Sun vs ${foeId}: never both at once (tick ${k})`);
      if (wants[0]) cast[0] += 1;
      if (wants[1]) cast[1] += 1;
      sim.stepWithInputs([IDLE, IDLE], DT);
    }
    assert.ok(cast[0] > 0 && cast[1] > 0, `Sun vs ${foeId}: each of them moves first in his turn (${cast.join(' / ')} ticks)`);
  }
}

/** Sun keeps his Sunray from a Soul Siphon that would drink it, and uses it as soon as the Siphon is spent */
function verifySunraySiphonWait(): void {
  const { sim, blue: sun, red: demzo } = faceOff('sun', 'demzo', 'classic');
  const wants = (siphonIn: number, sec: number): number => {
    let ticks = 0;
    for (let k = 0; k < ticksOf(sec); k++) {
      disarm(sun);
      disarm(demzo);
      sun.ultCooldown = 0;
      demzo.wCooldown = siphonIn;
      if (teacher(sim, 0).ult) ticks += 1;
      sim.stepWithInputs([IDLE, IDLE], DT);
    }
    return ticks;
  };
  assert.equal(wants(0, 8), 0, 'Never into a ready Soul Siphon');
  assert.ok(wants(SUNRAY_DURATION_SEC + 1, 1) > 0, 'Right away once it is spent');
  disarm(demzo);
  demzo.wCooldown = 0;
  assert.equal(siphonReadyIn(demzo), 0, 'Ready');
  demzo.demzoDigestTimer = DEMZO_DIGEST_SEC;
  assert.ok(Math.abs(siphonReadyIn(demzo) - DEMZO_DIGEST_SEC - SIPHON_COOLDOWN_SEC) < 1e-6, 'Digesting: his cooldown comes after it');
  demzo.demzoDigestTimer = 0;
  demzo.demzoSiphonArmed = true;
  demzo.wCooldown = 1;
  assert.equal(siphonReadyIn(demzo), 0, 'Armed: ready');
  assert.equal(siphonReadyIn(sun), Infinity, 'No Soul Siphon');
}

/**
 * 2v2: teammates make room for each other. A hair short of the room they wanted, both once stopped there, and neither
 * could walk off any more
 */
function verifyTeammatesWalkOn(): void {
  const ids: [string, string, string, string] = ['cat', 'boar', 'witch', 'sun'];
  const sim = new GameSimulation(ids);
  sim.reset(ids, 'playing', 'classic');
  const [left, right] = [sim.getFighterById(0), sim.getFighterById(2)];
  const plays = (self: FighterState, moveX: number): number => {
    const state = sim.getState();
    const view = teamAiView(state, self.id, 'normal');
    return teamTacticsInput(state, view, self, view.fighters[1], { ...IDLE, moveX }, 'normal').moveX;
  };
  for (let gap = 0.05; gap < TEAM_SPREAD; gap += 0.01) {
    left.x = 0;
    right.x = gap;
    const label = `${gap.toFixed(2)} apart`;
    // From a first eased step to a full run
    for (const wish of [0.1, 1]) {
      assert.ok(plays(left, -wish) <= -wish && plays(right, wish) >= wish, `${label}: who walks off is never slowed down`);
    }
    assert.ok(plays(left, 0) < 0 && plays(right, 0) > 0, `${label}: they make room, all the way`);
  }
}

/**
 * 2v2: a Demzo who goes to line his Hellfire up on both enemies fires it there, on the weaker one too (the one he plays
 * then, even if the other is nearer). He once waited on spots his own cast rule refused
 */
function verifyDoubleHellfire(): void {
  const ids: [string, string, string, string] = ['demzo', 'cat', 'witch', 'sun'];
  for (const from of [-1, 1]) {
    for (let gap = 0.92; gap < 5; gap += 0.3) {
      const sim = new GameSimulation(ids);
      sim.reset(ids, 'playing', 'classic');
      const all = [0, 1, 2, 3].map((slot) => sim.getFighterById(slot));
      const [demzo, near, , weak] = all;
      // Past the opening (he casts right away in it)
      all.forEach(disarm);
      for (let k = 0; k < ticksOf(OPENING_SEC + 1); k++) sim.stepWithInputs([IDLE, IDLE, IDLE, IDLE], DT);
      demzo.x = from;
      weak.hp = weak.maxHp * 0.25;
      let cast = false;
      for (let k = 0; k < ticksOf(3) && !cast; k++) {
        all.forEach(disarm);
        demzo.ultCooldown = 0;
        near.x = -gap / 2;
        weak.x = gap / 2;
        const input = computeSlotAiInput(sim.getState(), 0, DT, 'sweaty', computeTeacherAiInput);
        cast = input.ult;
        sim.stepWithInputs([input, IDLE, IDLE, IDLE], DT);
      }
      assert.ok(cast, `Enemies ${gap.toFixed(2)} apart: he stood at x ${demzo.x.toFixed(2)} with it ready and never cast`);
    }
  }
}

/** The rules that keep two AIs from freezing in front of each other, on the scripted AI (the networks learn from it and read the same ones) */
export function verifyStandoffRules(): string {
  verifyInitiative();
  verifyWaysOut();
  verifyReloadKeepsMoving();
  verifyPennedIn();
  verifyBallsBesideACat();
  verifyReadyUltimatesTakeTurns();
  verifySunraySiphonWait();
  verifyTeammatesWalkOn();
  verifyDoubleHellfire();
  return `initiative one side at a time; out of a patch or puddle away from the balls; ${PLAYABLE_WARRIOR_IDS.length} mirrors keep moving while they reload; penned in beside a patch they stroll and throw; balls beside a Cat hold nothing back; ready ultimates take turns; no Sunray into a ready Soul Siphon; 2v2 teammates make room and walk on, and a Hellfire lined up on two is cast`;
}

/** Long enough to see a standoff, short enough for a test */
const WATCH_SEC = 30;

/** How a match between two AIs went, in seconds */
interface Fight {
  length: number;
  /** The longest both stood still at once */
  still: number;
  /** The longest both had their ultimate ready and neither used it */
  bothReady: number;
  /** Both rooted in their own Sunray at once, and a Soul Siphon drinking one: all in all */
  bothBeaming: number;
  drinking: number;
  /** Leaps, by both together */
  leaps: number;
}

/**
 * The first WATCH_SEC of a match as the game plays it. Every match starts alike: `shift` moves the clock the AIs draw
 * their luck from, for another one
 */
function playFight(pair: [string, string], mode: GameplayMode, difficulty: AiDifficulty, shift: number): Fight {
  const sim = new GameSimulation(pair);
  sim.reset(pair, 'playing', mode);
  const fight: Fight = { length: 0, still: 0, bothReady: 0, bothBeaming: 0, drinking: 0, leaps: 0 };
  let still = 0;
  let ready = 0;
  while (sim.getState().status === 'playing' && fight.length < WATCH_SEC) {
    const live = sim.getState();
    const view = { ...live, tick: live.tick + shift };
    sim.stepWithInputs([computeAiInput(view, 0, DT, difficulty), computeAiInput(view, 1, DT, difficulty)], DT);
    for (const e of sim.drainEvents()) if (e.type === 'jump_start') fight.leaps += 1;
    const { fighters } = sim.getState();
    fight.length += DT;
    still = fighters.every((f) => Math.abs(f.vx) < STILL_SPEED) ? still + DT : 0;
    ready = fighters.every((f) => f.ultCooldown <= 0 && f.sunrayTimer <= 0 && f.statuses.stunned <= 0) ? ready + DT : 0;
    fight.still = Math.max(fight.still, still);
    fight.bothReady = Math.max(fight.bothReady, ready);
    if (fighters.every((f) => f.sunrayTimer > 0)) fight.bothBeaming += DT;
    if (fighters.some((f) => f.demzoGulpingSunray)) fight.drinking += DT;
  }
  return fight;
}

/**
 * Matches between the trained networks that used to freeze. What they were is in brackets; the bounds lie between that
 * and what they are now, with room for a retrain
 */
export function verifyNoAiStandoffs(): string {
  assert.ok(getTrainedNet('cat') !== null, 'The trained networks are loaded');
  const report: string[] = [];
  /** Two matches of `pair` each, checked with `check` */
  const watch = (pair: [string, string], levels: Array<[GameplayMode, AiDifficulty]>, check: (fight: Fight, label: string) => void) => {
    const fights = levels.flatMap(([mode, difficulty]) =>
      [1, 2].map((k) => {
        const fight = playFight(pair, mode, difficulty, k * 7919);
        check(fight, `${pair.join(' vs ')}, ${mode}, ${difficulty}, match ${k}`);
        return fight;
      }),
    );
    const worst = (of: (fight: Fight) => number) => Math.max(...fights.map(of)).toFixed(1);
    report.push(`${pair.join(' vs ')} ${worst((f) => f.still)} s still / ${worst((f) => f.bothReady)} s ready`);
  };

  // Both held for balls landing just beside them, or for their throws, and hardly ever leapt (still for 7-59 s, 1-9 leaps a minute each)
  watch(['cat', 'cat'], [['standard', 'sweaty'], ['standard', 'perfect'], ['classic', 'perfect']], (f, label) => {
    assert.ok(f.still <= 5, `${label}: both stood still for ${f.still.toFixed(1)} s`);
    const perMinute = (f.leaps / 2 / f.length) * 60;
    assert.ok(perMinute >= 11, `${label}: ${perMinute.toFixed(1)} leaps a minute each`);
  });
  // Both beamed at once and stood in each other's Sunray until one dropped (all of a 3 s match)
  watch(['sun', 'sun'], [['standard', 'normal'], ['classic', 'sweaty']], (f, label) => {
    assert.ok(f.bothBeaming <= f.length * 0.5, `${label}: both beaming for ${f.bothBeaming.toFixed(1)} of ${f.length.toFixed(1)} s`);
  });
  // Sun fed one beam after the other to the Soul Siphon, both rooted (30-36% of the match)
  watch(['sun', 'demzo'], [['standard', 'normal'], ['standard', 'perfect']], (f, label) => {
    assert.ok(f.drinking <= f.length * 0.2, `${label}: Soul Siphon on the beam for ${f.drinking.toFixed(1)} of ${f.length.toFixed(1)} s`);
  });
  // Each sat on a ready ultimate, waiting for the other to go first (for up to 49 s)
  watch(['sun', 'gods_knight'], [['standard', 'sweaty'], ['classic', 'perfect']], (f, label) => {
    assert.ok(f.bothReady <= 2, `${label}: both ultimates ready and unused for ${f.bothReady.toFixed(1)} s`);
  });
  return `at worst: ${report.join('; ')}`;
}
