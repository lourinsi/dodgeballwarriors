import assert from 'node:assert/strict';
import { computeAiInput, computeTeacherAiInput } from '../src/engine/ai';
import { getTrainedNet } from '../src/engine/ai/policyNet';
import {
  ballArrivalSec,
  besidePatchX,
  classicReloadX,
  clockRead,
  godsHandPlan,
  hasInitiative,
  laneInTheWay,
  mudPuddleExitX,
  OPENING_SEC,
  pennedIn,
  plantedSwordReach,
  siphonReadyIn,
  sweptLane,
  swordHerdX,
  yarnPatchExitX,
  type BallLanes,
} from '../src/engine/ai/tactics';
import { TEAM_SPREAD, teamTacticsInput } from '../src/engine/ai/teamTactics';
import { computeSlotAiInput, teamAiView } from '../src/engine/ai/teamView';
import { FIGHTER_RADIUS, MATCH_DURATION_SEC, PLAYER_MAX_X, PLAYER_MIN_X, SIMULATION_STEP_SEC } from '../src/engine/constants';
import { gkSwordStickZ } from '../src/engine/deathmatch';
import { GameSimulation } from '../src/engine/simulation';
import {
  createEmptyPlayerInput,
  type AiDifficulty,
  type FighterState,
  type GameplayMode,
  type GameState,
  type PlayerInput,
  type Projectile,
  type Team,
} from '../src/engine/types';
import { CAT_YARN_PATCH_DURATION_SEC, CAT_YARN_PATCH_HALF_WIDTH } from '../src/engine/warriors/constants/cat_skills';
import { DEMZO_DIGEST_SEC, HELLFIRE_END_HALF_WIDTH, HELLFIRE_END_SPACING, SIPHON_COOLDOWN_SEC } from '../src/engine/warriors/constants/demzo_skills';
import {
  GK_SWORD_GROUND_SEC,
  GK_SWORD_RADIUS,
  GK_SWORD_TICK_DAMAGE,
  GODS_HAND_RADIUS,
  GODS_HAND_TELEGRAPH_SEC,
} from '../src/engine/warriors/constants/gods_knight_skills';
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

/** Two Suns, each with his Sunray ready, take turns: neither waits for ever, and they never root in each other's beam */
function verifySunsTakeTurns(): void {
  const { sim, blue, red } = faceOff('sun', 'sun', 'classic');
  const cast = [0, 0];
  for (let k = 0; k < ticksOf(12); k++) {
    disarm(blue);
    disarm(red);
    blue.ultCooldown = red.ultCooldown = 0;
    const wants = [teacher(sim, 0).ult, teacher(sim, 1).ult];
    assert.ok(!(wants[0] && wants[1]), `Sun vs Sun: never both at once (tick ${k})`);
    if (wants[0]) cast[0] += 1;
    if (wants[1]) cast[1] += 1;
    sim.stepWithInputs([IDLE, IDLE], DT);
  }
  assert.ok(cast[0] > 0 && cast[1] > 0, `Sun vs Sun: each of them moves first in his turn (${cast.join(' / ')} ticks)`);
}

/** The clock: HP decides when it runs out, so whoever is not ahead makes a last push, and the further behind, the sooner */
function verifyClock(): void {
  const { sim, blue, red } = faceOff('sun', 'gods_knight', 'classic');
  const state = sim.getState() as GameState;
  /** Seconds left as blue's last push starts, `behind` HP behind (0: never) */
  const startsAt = (behind: number): number => {
    blue.hp = blue.maxHp - Math.max(0, behind);
    red.hp = red.maxHp + Math.min(0, behind);
    assert.equal(clockRead(state, 1).lead, behind, 'Their lead is what we are behind');
    assert.equal(clockRead(state, 0).lead + behind, 0, '...and ours the opposite');
    for (let left = MATCH_DURATION_SEC; left > 0; left -= 0.5) {
      state.timeRemaining = left;
      if (clockRead(state, 0).lastPush) return left;
    }
    return 0;
  };
  assert.equal(startsAt(-3), 0, 'Ahead: time is on our side, right to the end');
  const level = startsAt(0);
  assert.ok(level >= 5 && level <= 20, `Level: a last push, not a whole match of it (the last ${level} s)`);
  assert.ok(level < startsAt(5) && startsAt(5) < startsAt(25) && startsAt(25) < MATCH_DURATION_SEC, 'The further behind, the sooner it starts');

  const ids: [string, string, string, string] = ['cat', 'boar', 'witch', 'sun'];
  const teams = new GameSimulation(ids);
  teams.reset(ids, 'playing', 'classic');
  for (const f of [0, 1, 2, 3].map((slot) => teams.getFighterById(slot))) f.hp = f.team === 0 ? 40 : 55;
  for (const slot of [0, 1, 2, 3]) {
    const { team } = teams.getFighterById(slot);
    assert.equal(clockRead(teamAiView(teams.getState(), slot, 'normal'), team).lead, team === 0 ? -30 : 30, '2v2: the HP of both teammates count');
  }

  const deathmatch = new GameSimulation(['sun', 'gods_knight'], { deathmatch: true });
  deathmatch.reset(['sun', 'gods_knight'], 'playing', 'classic', true);
  const overtime = deathmatch.getState() as GameState;
  overtime.timeRemaining = 3;
  assert.equal(clockRead(overtime, 0).lastPush, false, 'A Deathmatch goes on when its first clock runs out: no last push yet');
  overtime.deathmatchActive = true;
  assert.equal(clockRead(overtime, 0).lastPush, true, '...but in its overtime');
}

/**
 * Sun's Sunray against a ready God's Hand: in normal match time neither throws their ultimate into the other's counter
 * (God's Knight holds his fist until Sun beams or is trapped, and Sun holds his beam while the fist is ready). When time
 * runs low ("panic mode"), the loser on HP breaks the standoff to try to turn the tide before the clock expires.
 */
function verifySunAgainstGodsHand(): void {
  const { sim, blue: sun, red: gk } = faceOff('sun', 'gods_knight', 'classic');
  const state = sim.getState() as GameState;
  /** `sec` s with only their ultimates ready (God's Knight `lead` HP ahead, `left` s to go): the ticks each wants his */
  const watch = (sec: number, lead: number, left: number, fistIn = 0): { sun: number; gk: number } => {
    const wants = { sun: 0, gk: 0 };
    for (let k = 0; k < ticksOf(sec); k++) {
      disarm(sun);
      disarm(gk);
      sun.ultCooldown = 0;
      gk.ultCooldown = fistIn;
      sun.hp = sun.maxHp - Math.max(0, lead);
      gk.hp = gk.maxHp + Math.min(0, lead);
      state.timeRemaining = left;
      if (teacher(sim, 0).ult) wants.sun += 1;
      if (teacher(sim, 1).ult) wants.gk += 1;
      sim.stepWithInputs([IDLE, IDLE], DT);
    }
    return wants;
  };
  for (const [lead, how] of [
    [0, 'level'],
    [-20, 'behind'],
    [15, 'ahead'],
  ] as const) {
    const w = watch(8, lead, 40);
    assert.equal(w.sun, 0, `Normal clock (${how}): Sun holds Sunray against a ready fist`);
    assert.equal(w.gk, 0, `Normal clock (${how}): God's Knight holds God's Hand waiting for Sunray`);
  }
  // Panic mode: trailing God's Knight breaks the standoff before time runs out, while leading Sun holds
  {
    const w = watch(2, -20, 7);
    assert.ok(w.gk > 0, "Panic mode (God's Knight behind, 7s left): God's Knight casts God's Hand to break standoff");
    assert.equal(w.sun, 0, "Panic mode (God's Knight behind, 7s left): leading Sun keeps holding");
  }
  // Panic mode: trailing Sun breaks the standoff once lined up, while leading God's Knight holds until Sun beams
  {
    const w = watch(2, 20, 7);
    assert.ok(w.sun > 0, 'Panic mode (Sun behind, 7s left): trailing Sun casts Sunray to turn the tide');
    assert.equal(w.gk, 0, "Panic mode (Sun behind, 7s left): leading God's Knight still waits for the beam");
  }
  assert.ok(watch(0.2, 5, GODS_HAND_TELEGRAPH_SEC - 0.05).sun > 0, 'Too late for a fist to land: Sun beams');
  assert.ok(watch(0.5, 5, 40, gk.ultMaxCooldown).sun > 0, 'And right away once the fist is spent');
}

/** A Sacred Sword of `gk`'s planted at `x`, just behind `foe`'s line */
function plantSword(sim: GameSimulation, gk: FighterState, foe: FighterState, x: number): Projectile {
  const sword = sim.spawnProjectile(gk, { visualType: 'gk_sword', radius: GK_SWORD_RADIUS, damage: GK_SWORD_TICK_DAMAGE, pierce: true, isSword: true });
  const z = Math.sign(foe.z) * gkSwordStickZ(sim.getCourt());
  Object.assign(sword, { x, z, vx: 0, vz: 0, isStuckSword: true, remainingPlants: 0, groundTimer: GK_SWORD_GROUND_SEC });
  return sword;
}

/** How near a planted Sacred Sword touches them, against the match itself (a Boar on his Iron Hide stands a step ahead of it) */
function verifyPlantedSwordReach(): void {
  for (const foeId of ['demzo', 'boar']) {
    for (let off = 0; off <= 1.5; off += 0.1) {
      const { sim, blue: gk, red: foe } = faceOff('gods_knight', foeId, 'classic');
      const room = off - plantedSwordReach(plantSword(sim, gk, foe, foe.x + off), foe);
      if (Math.abs(room) < 0.03) continue;
      const before = foe.hp + foe.hideArmor;
      for (let k = 0; k < ticksOf(0.3); k++) sim.stepWithInputs([IDLE, IDLE], DT);
      assert.equal(foe.hp + foe.hideArmor < before, room < 0, `A planted sword ${off.toFixed(1)} beside ${foeId}: ${room.toFixed(2)} out of its reach`);
    }
  }
}

/**
 * Sacred Sword, then God's Hand: the sword goes where they will step out from under the fist, on the side with the room, and
 * then the fist comes. And they, driven out by it, don't step onto a planted one if there is another way
 */
function verifySwordThenFist(): void {
  for (const side of [-1, 1] as const) {
    const { sim, blue: gk, red: foe } = faceOff('gods_knight', 'demzo', 'classic');
    const state = sim.getState() as GameState;
    foe.x = side * 1.5;
    gk.ultCooldown = 0;
    const alone = godsHandPlan(state, 0);
    assert.equal(alone.herded, false, 'No sword yet');
    const from = swordHerdX(gk, alone, 0);
    assert.ok(from !== null && (foe.x - from) * side > GODS_HAND_RADIUS + foe.radius, 'It goes to the inner side of them, clear of the fist');
    assert.equal(swordHerdX(gk, alone, 5), null, '...if it can leave soon');
    gk.ultCooldown = 5;
    assert.equal(swordHerdX(gk, alone, 0), null, '...and the fist is about ready');
    gk.ultCooldown = 0;

    // Thrown from there: by the time it lands, and while it stands, they step out onto it
    gk.x = from;
    gk.qCooldown = gk.throwLockout = 0;
    sim.stepWithInputs([{ ...IDLE, q: true }, IDLE], DT);
    const sword = state.projectiles.find((p) => p.isSword);
    assert.ok(sword, 'Thrown');
    let ready = 0;
    let planted = 0;
    for (let k = 0; k < ticksOf(3) && state.projectiles.includes(sword); k++) {
      disarm(gk);
      disarm(foe);
      const { herded, worthCasting } = godsHandPlan(state, 0);
      if (herded) {
        assert.ok(worthCasting, 'With the sword there, the fist comes');
        if (sword.isStuckSword) planted += 1;
        else ready += 1;
      }
      sim.stepWithInputs([IDLE, IDLE], DT);
    }
    assert.ok(ready > 0 && planted > 0, `On its way and planted, it is the sword to drive them onto (${ready} / ${planted} ticks)`);
    assert.equal(swordHerdX(gk, { ...alone, herded: true }, 0), null, 'One in place: any throw will do');
  }

  // Left alone he plays it like that
  for (const mode of ['standard', 'classic'] as const) {
    const { sim, blue: gk, red: foe } = faceOff('gods_knight', 'demzo', mode);
    gk.attackTimer = gk.throwLockout = gk.qCooldown = gk.wCooldown = gk.ultCooldown = 0;
    let fists = 0;
    let herded = 0;
    for (let k = 0; k < ticksOf(40); k++) {
      disarm(foe);
      foe.hp = foe.maxHp;
      foe.x = 1.5;
      foe.statuses.stunned = 0;
      const plan = godsHandPlan(sim.getState(), 0);
      sim.stepWithInputs([teacher(sim, 0), IDLE], DT);
      for (const e of sim.drainEvents()) {
        if (e.type !== 'gods_hand_start') continue;
        fists += 1;
        if (plan.herded) herded += 1;
      }
    }
    assert.ok(fists >= 4 && herded >= fists / 2, `${mode}: ${herded} of ${fists} fists came with a sword where they step out`);
  }

  // Driven out from under it: not toward the middle, where there is more room, with a sword planted there
  for (const side of [-1, 1] as const) {
    const { sim, blue: gk, red: foe } = faceOff('gods_knight', 'demzo', 'standard');
    foe.x = side * 0.3;
    plantSword(sim, gk, foe, foe.x - side * (foe.radius + GK_SWORD_RADIUS + 0.1));
    sim.startGodsHand(gk);
    for (let k = 0; k < ticksOf(GODS_HAND_TELEGRAPH_SEC + 0.3); k++) {
      disarm(gk);
      disarm(foe);
      sim.stepWithInputs([IDLE, teacher(sim, 1)], DT);
    }
    assert.equal(foe.hp, foe.maxHp, `Out from under the fist without touching the sword (at x ${foe.x.toFixed(2)})`);
  }
}

/** What is saved for later, and that in the last push nothing is: Cat's leap for a big hit to come, Demzo's Soul Siphon for the next Sunray */
function verifyLastPushSavesNothing(): void {
  /**
   * Does red use `skill` in a while, with Sun's Sunray about to come back and balls of his coming down `off` beside them
   * (first seen `inSec` before they land)? `lead`: HP ahead of him, `left`: seconds to go
   */
  const uses = (redId: string, mode: GameplayMode, skill: 'ult' | 'w', hp: number, off: number, inSec: number) =>
    (lead: number, left: number): boolean => {
      const { sim, blue: sun, red } = faceOff('sun', redId, mode);
      const state = sim.getState() as GameState;
      for (let k = 0; k < ticksOf(8); k++) {
        disarm(sun);
        disarm(red);
        sun.ultCooldown = 1;
        if (skill === 'ult') red.ultCooldown = 0;
        else red.wCooldown = 0;
        red.hp = red.maxHp * hp;
        sun.hp = red.hp - lead;
        state.timeRemaining = left;
        if (state.projectiles.length === 0) {
          const ball = sim.spawnStandardAttack(sun);
          Object.assign(ball, { x: red.x + off, vx: 0, z: red.z + Math.abs(ball.vz) * inSec });
        }
        const input = teacher(sim, 1);
        if (input[skill]) return true;
        sim.stepWithInputs([IDLE, { ...IDLE, moveX: input.moveX }], DT);
      }
      return false;
    };
  const leaps = uses('cat', 'standard', 'ult', 0.8, 1.5, 0.6);
  assert.equal(leaps(-10, 40), false, "Cat's leap is saved while the Sunray is about to come back");
  assert.equal(leaps(-10, 5), true, '...but not in the last push');
  assert.equal(leaps(10, 5), false, 'Ahead, she makes none');
  // (Classic; in Auto it goes off by itself)
  const eats = uses('demzo', 'classic', 'w', 0.3, 0.9, 0.22);
  assert.equal(eats(10, 40), false, 'Ahead, Demzo keeps his Soul Siphon for the Sunray');
  assert.equal(eats(-10, 40), true, '...else he has a ball when it is his turn');
  assert.equal(eats(10, 5), false, 'Ahead to the end');
}

/**
 * A Hellfire passing: from the middle of the gap between two columns, or right beside one, nobody walks across it on the way
 * to somewhere (their enemy is behind it, and a throw is ready), and nobody leaves before its back edge has passed
 */
function verifyNeverAcrossAColumn(): void {
  for (const id of PLAYABLE_WARRIOR_IDS) {
    for (const side of [-1, 1] as const) {
      for (const beside of [false, true]) {
        const { sim, blue: demzo, red } = faceOff('demzo', id, 'classic');
        const state = sim.getState();
        demzo.ultCooldown = 0;
        sim.stepWithInputs([{ ...IDLE, ult: true }, IDLE], DT);
        const gap = (side * HELLFIRE_END_SPACING) / 2;
        const next = (sec: number, plays: boolean): number => {
          let burned = 0;
          for (let k = 0; k < ticksOf(sec); k++) {
            disarm(demzo);
            red.attackTimer = red.wCooldown = red.ultCooldown = 99;
            red.qCooldown = red.throwLockout = 0;
            demzo.x = -gap;
            const hp = red.hp;
            const input = plays ? teacher(sim, 1) : IDLE;
            sim.stepWithInputs([IDLE, { ...input, w: false, ult: false }], DT);
            burned += Math.max(0, hp - red.hp);
          }
          return burned;
        };
        red.x = gap;
        next(5, false);
        const column = state.projectiles.find((p) => p.burnShared && p.spreadLane === 0);
        assert.ok(column, 'The middle column is on its way');
        if (beside) red.x = side * (HELLFIRE_END_HALF_WIDTH + red.radius + 0.1);
        const burned = next(4, true);
        assert.ok(!state.projectiles.includes(column), 'It has passed');
        assert.equal(burned, 0, `${id}, ${beside ? 'right beside it' : 'in the gap'} (${side < 0 ? 'left' : 'right'}), burned for ${burned} HP`);
      }
    }
  }
}

/**
 * The lane a shot sweeps along our line, against the match itself: whoever stands inside it is hit, whoever stands outside
 * isn't, also for one sent back at an angle (read as a straight one, it hit those who had stopped just beside it)
 */
function verifySweptLanes(): void {
  for (const deg of [0, 20, 40, 60]) {
    for (let off = -2.4; off <= 2.4; off += 0.2) {
      const { sim, blue, red } = faceOff('sun', 'demzo', 'classic');
      const ball = sim.spawnStandardAttack(blue);
      const speed = Math.hypot(ball.vx, ball.vz);
      const angle = (deg * Math.PI) / 180;
      Object.assign(ball, { vx: speed * Math.sin(angle), vz: Math.sign(ball.vz) * speed * Math.cos(angle), noWallBounce: true, flickedAt: ball.age });
      // (from near enough to start inside the court)
      const flight = 0.2;
      Object.assign(ball, { x: red.x + off - ball.vx * flight, z: red.z - ball.vz * flight });
      const lane = sweptLane(ball, ballArrivalSec(ball, red.z), red.radius);
      const room = Math.abs(red.x - lane.x) - lane.half;
      if (Math.abs(room) < 0.05) continue;
      const hp = red.hp;
      for (let k = 0; k < ticksOf(1); k++) sim.stepWithInputs([IDLE, IDLE], DT);
      assert.equal(red.hp < hp, room < 0, `${deg} degrees, ${off.toFixed(1)} beside them: ${room.toFixed(2)} off its lane`);
    }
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
  verifySunsTakeTurns();
  verifyClock();
  verifySunAgainstGodsHand();
  verifyLastPushSavesNothing();
  verifyPlantedSwordReach();
  verifySwordThenFist();
  verifySweptLanes();
  verifyNeverAcrossAColumn();
  verifySunraySiphonWait();
  verifyTeammatesWalkOn();
  verifyDoubleHellfire();
  return `initiative one side at a time; out of a patch or puddle away from the balls; ${PLAYABLE_WARRIOR_IDS.length} mirrors keep moving while they reload; penned in beside a patch they stroll and throw; balls beside a Cat hold nothing back; two Suns take turns; no Sunray into a ready Soul Siphon; whoever is not ahead makes a last push and saves nothing; God's Knight opens unless he is ahead, with a sword where they step out; lanes, planted swords and fire columns read as the match plays them; 2v2 teammates make room and walk on, and a Hellfire lined up on two is cast`;
}

/** Long enough to see a standoff, short enough for a test */
const WATCH_SEC = 30;

/** How a match between two AIs went, in seconds */
interface Fight {
  length: number;
  /** The longest both stood still at once */
  still: number;
  /** The longest both had their ultimate ready and neither used it (a God's Knight who is ahead may: verifySunAgainstGodsHand) */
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
    const gkVsSunMutualHold =
      fighters.some((f) => f.warriorId === 'gods_knight') && fighters.some((f) => f.warriorId === 'sun');
    const sitsOnIt =
      gkVsSunMutualHold || fighters.some((f) => f.warriorId === 'gods_knight' && f.hp > fighters[f.team === 0 ? 1 : 0].hp);
    ready = !sitsOnIt && fighters.every((f) => f.ultCooldown <= 0 && f.sunrayTimer <= 0 && f.statuses.stunned <= 0) ? ready + DT : 0;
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
  // Sun vs God's Knight: mutual ult hold in normal play is intentional, but they must keep actively moving & trading Q/W
  watch(['sun', 'gods_knight'], [['standard', 'sweaty'], ['classic', 'perfect']], (f, label) => {
    assert.ok(f.still <= 5, `${label}: both stood still for ${f.still.toFixed(1)} s`);
  });
  return `at worst: ${report.join('; ')}`;
}
