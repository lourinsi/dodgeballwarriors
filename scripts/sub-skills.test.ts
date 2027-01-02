/**
 * The sub-mechanic ablations of `npm run skills -- --subskills` (GameSimulationOptions.disabledSubSkills).
 * Every warrior's kit is played out in scripted scenes and measured, once with everything on and once with
 * each flag off: a flag may move only the numbers listed for it, and every other one must stay the same.
 */
import assert from 'node:assert/strict';
import { computeHeuristicAiInput } from '../src/engine/ai';
import {
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_COOLDOWN_SEC,
  STANDARD_ATTACK_DAMAGE,
} from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import { createEmptyPlayerInput } from '../src/engine/types';
import type { BoneWall, FighterState, GameplayMode, PlayerInput, Projectile, SubSkillId } from '../src/engine/types';
import { BOAR_RAGE_DURATION_SEC, BOAR_RAGE_SHIELD } from '../src/engine/warriors/constants/boar_skills';
import { CAT_LEAP_DODGE_HEAL } from '../src/engine/warriors/constants/cat_skills';
import {
  HELLFIRE_LINGER_BURN_SEC,
  HELLFIRE_LINGER_TICK_DAMAGE,
  HELLFIRE_LINGER_TICK_SEC,
  HELLFIRE_WALL_BURN_SEC,
  SIPHON_BEAM_HEAL,
  SIPHON_HEAL,
} from '../src/engine/warriors/constants/demzo_skills';
import { SOS_Q_DAMAGE, VOLT_BALL_DAMAGE } from '../src/engine/warriors/constants/fastboy_skills';
import {
  GK_SWORD_HIT_DAMAGE,
  GODS_HAND_DAMAGE,
  GODS_HAND_EDGE_X,
  GODS_HAND_WALL_DAMAGE,
} from '../src/engine/warriors/constants/gods_knight_skills';
import {
  BONE_WALL_BREAK_SPAWN_SKELETONS,
  BONE_WALL_DURATION_SEC,
  BONE_WALL_EXPIRE_SPAWN_SKELETONS,
  REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC,
  SKELETON_DAMAGE,
  SKELETON_MAX_HITS,
  SKELLY_BALL_DAMAGE,
} from '../src/engine/warriors/constants/skelly_belly_skills';
import {
  SOLAR_WIND_BURN_SIZE,
  SOLAR_WIND_RADIUS,
  SOLAR_WIND_SHRINK_MULT,
  SUN_BURNT_ORB_DAMAGE,
  SUN_COUNTER_ORB_MAX,
  SUN_SUNRAY_ORB_DAMAGE,
} from '../src/engine/warriors/constants/sun_skills';
import { WINION_EYEBALL_DAMAGE, WITCH_RITUAL_COOLDOWN_MULT } from '../src/engine/warriors/constants/witch_skills';
import { demzoEmberRadius, demzoHellfireDimensions } from '../src/engine/warriors/demzo';

const DT = SIMULATION_STEP_SEC;
const HP = 5000;
const STACKS = 10;
const IDLE: PlayerInput = createEmptyPlayerInput();
const Q: PlayerInput = { ...IDLE, q: true };
const W: PlayerInput = { ...IDLE, w: true };
const E: PlayerInput = { ...IDLE, ult: true };

/** What a kit does, by name: compared whole, with a flag off against everything on */
type Numbers = Record<string, number>;
type Kit = (off: readonly SubSkillId[]) => Numbers;

/** A Classic match where nobody does anything but what the scene has them do; `off` is for the hero (slot 0) */
function scene(hero: string, foe: string, off: readonly SubSkillId[]) {
  const sim = new GameSimulation([hero, foe], { seed: 7, disabledSubSkills: [off] });
  // (the flags outlive a reset: every match of the simulation is played with them)
  sim.reset([hero, foe], 'playing', 'classic');
  const a = sim.getFighterById(0);
  const b = sim.getFighterById(1);
  for (const f of [a, b]) {
    f.maxHp = HP;
    f.hp = HP;
    f.x = 0;
    // (a match opens with the skills on cooldown)
    f.qCooldown = 0;
    f.wCooldown = 0;
    f.ultCooldown = 0;
  }
  const state = sim.getState();
  const step = (input: PlayerInput = IDLE, foeInput: PlayerInput = IDLE) => {
    // (a press waits out an impact freeze, which would swallow it)
    while ((input !== IDLE || foeInput !== IDLE) && state.hitstopTimer > 0) step();
    sim.stepWithInputs([input, foeInput], DT);
  };
  const run = (seconds: number, each?: () => void) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      step();
      each?.();
    }
  };
  /** Steps until `done`, failing after 20 s */
  const until = (what: string, done: () => boolean, each?: () => void) => {
    for (let i = 0; !done(); i++) {
      assert.ok(i < 1200, `${hero} (${off.join() || 'all on'}): ${what} never happened`);
      step();
      each?.();
    }
  };
  /** A plain ball of `from`'s, `gap` in front of `at` */
  const throwAt = (from: FighterState, at: FighterState, damage = STANDARD_ATTACK_DAMAGE, gap = 1): Projectile => {
    const ball = sim.spawnProjectile(from, { damage, skillSlot: 'q', offsetX: 0 });
    ball.x = at.x;
    ball.z = at.z - from.facingZ * (at.radius + ball.radius + gap);
    return ball;
  };
  const flying = (p: Projectile) => state.projectiles.includes(p);
  /** Distinct Skeletons that rose since, and whether the court is clear of Skelly Belly's things again */
  const seen = new Set<number>();
  const countSkeletons = () => {
    for (const s of state.skeletons) if (s.active) seen.add(s.id);
  };
  const quiet = () => state.projectiles.length === 0 && state.skellyBounces.length === 0 && !state.skeletons.some((s) => s.active);
  return { sim, a, b, state, step, run, until, throwAt, flying, seen, countSkeletons, quiet };
}

function sunKit(off: readonly SubSkillId[]): Numbers {
  const n: Numbers = {};
  /** A ball at the edge of the wind, small enough to burn up at its first shrink (however far the wind reaches) */
  const throwIntoWind = ({ a: sun, b: foe, throwAt }: ReturnType<typeof scene>): Projectile => {
    const ball = throwAt(foe, sun, STANDARD_ATTACK_DAMAGE, SOLAR_WIND_RADIUS);
    ball.radius = (SOLAR_WIND_BURN_SIZE / SOLAR_WIND_SHRINK_MULT) * 0.99;
    return ball;
  };
  {
    // Q by hand
    const { a: sun, b: foe, state, step, run } = scene('sun', 'cat', off);
    step(Q);
    n.orbsThrown = state.projectiles.length;
    n.orbCooldown = sun.qCooldown;
    run(2);
    n.orbDamage = HP - foe.hp;
  }
  {
    // E on a foe who stands in it; then a ball hits Sun, and one of the orbs it charged answers
    const { a: sun, b: foe, step, until, run, throwAt } = scene('sun', 'cat', off);
    step(E);
    let ticks = 0;
    until('Sunray is over', () => sun.sunrayTimer <= 0, () => (ticks = Math.max(ticks, foe.sunrayStacks)));
    n.beamTicks = ticks;
    n.beamDamage = HP - foe.hp;
    n.sunrayOrbs = sun.sunOrbs.filter((o) => o === 'sunray_q').length;
    n.otherOrbs = sun.sunOrbs.length - n.sunrayOrbs;
    n.cooldownRunsOn = sun.qCooldown;
    const before = foe.hp;
    throwAt(foe, sun);
    run(2);
    n.sunrayOrbDamage = before - foe.hp;
    n.sunHurt = HP - sun.hp;
  }
  {
    // E on a Mr. Eyeball and on a Bone Wall
    const eye = scene('sun', 'witch', off);
    assert.ok(eye.sim.summonWinion(eye.b));
    const winion = eye.state.winions.find((w) => w.active)!;
    winion.attackTimer = 1e6;
    winion.x = 0;
    eye.step(E);
    eye.run(1);
    n.beamKillsEyeball = Number(!winion.active);
    const wall = scene('sun', 'skelly_belly', off);
    assert.ok(wall.sim.summonBoneWall(wall.b));
    const bones = wall.state.boneWalls.find((w) => w.active)!;
    wall.step(E);
    wall.run(1);
    n.beamBreaksWall = Number(!bones.active);
  }
  {
    // W burns two balls up: the first is stored, the second sets it off
    const wind = scene('sun', 'cat', off);
    const { a: sun, b: foe, state, step, run, until, flying } = wind;
    step(W);
    const first = throwIntoWind(wind);
    until('the first ball burns up', () => !flying(first));
    n.burntOrbs = sun.sunOrbs.filter((o) => o === 'solar_wind_w').length;
    const second = throwIntoWind(wind);
    until('the second ball burns up', () => !flying(second));
    run(2);
    n.burntOrbDamage = HP - foe.hp;
    n.windLetsThrough = HP - sun.hp;
    assert.equal(state.projectiles.length, 0);
  }
  for (const [name, ring] of [['Wind', 'sunray_q'], ['Sunray', 'solar_wind_w']] as const) {
    // One more orb on a ring of the other kind makes a Fused Orb, a full ring included (none fires meanwhile)
    const full = scene('sun', 'cat', off);
    const { a: sun, step, until, flying } = full;
    sun.sunOrbs = Array.from({ length: SUN_COUNTER_ORB_MAX }, () => ring);
    sun.sunOrbCount = SUN_COUNTER_ORB_MAX;
    sun.sunOrbIcdTimer = HP;
    if (name === 'Wind') {
      step(W);
      const ball = throwIntoWind(full);
      until('the ball burns up', () => !flying(ball));
    } else step(E);
    n[`fusedBy${name}`] = sun.sunOrbs.filter((o) => o === 'fused').length;
    n[`fullRingAfter${name}`] = sun.sunOrbCount;
    n[`fullRingCooldownAfter${name}`] = sun.qCooldown;
  }
  return n;
}

function skellyKit(off: readonly SubSkillId[]): Numbers {
  const n: Numbers = {};
  {
    // A ball in the face, and what it leaves
    const { sim, a: skelly, b: foe, until, flying, seen, countSkeletons, quiet } = scene('skelly_belly', 'cat', off);
    const ball = sim.spawnSkeletonBall(skelly);
    until('the ball lands', () => !flying(ball));
    n.ballDamage = HP - foe.hp;
    until('its Skeleton is gone', quiet, countSkeletons);
    n.ballSkeletons = seen.size;
    n.ballSkeletonDamage = HP - n.ballDamage - foe.hp;
  }
  for (const wall of ['back', 'side'] as const) {
    // Past them: a skull off the back wall, and one off a side wall. Requiem then raises it
    const { sim, a: skelly, b: foe, state, step, until, seen, countSkeletons, quiet } = scene('skelly_belly', 'cat', off);
    skelly.x = -3;
    foe.x = 3;
    const ball = sim.spawnSkeletonBall(skelly);
    if (wall === 'side') ball.vx = -8;
    until('the ball shatters', quiet, countSkeletons);
    n[`${wall}Skulls`] = state.skulls.filter((s) => s.active).length;
    if (wall === 'back') continue;
    step(E);
    until('the skull is up again', () => !state.skulls.some((s) => s.active), countSkeletons);
    n.revived = seen.size;
  }
  for (const guard of ['wind', 'siphon', 'eyeball'] as const) {
    // Stopped by a guard, it leaves its Skeleton all the same
    const { sim, a: skelly, b: foe, state, step, until, flying, seen, countSkeletons, quiet } = scene(
      'skelly_belly',
      guard === 'wind' ? 'sun' : guard === 'siphon' ? 'demzo' : 'witch',
      off,
    );
    if (guard === 'eyeball') {
      assert.ok(sim.summonWinion(foe));
      const winion = state.winions.find((w) => w.active)!;
      winion.attackTimer = 1e6;
      winion.x = 0;
      state.projectiles.length = 0;
    } else {
      // (a Demzo at full HP eats nothing)
      foe.hp = HP / 2;
      step(IDLE, W);
    }
    const before = foe.hp;
    const ball = sim.spawnSkeletonBall(skelly);
    until(`${guard} stops it`, () => !flying(ball), countSkeletons);
    n[`${guard}LetsThrough`] = Math.max(0, before - foe.hp);
    until('its Skeleton is gone', quiet, countSkeletons);
    n[`${guard}Skeletons`] = seen.size;
  }
  for (const end of ['broken', 'expired'] as const) {
    const { sim, a: skelly, state, run, throwAt, b: foe, seen, countSkeletons } = scene('skelly_belly', 'cat', off);
    assert.ok(sim.summonBoneWall(skelly));
    const wall = state.boneWalls.find((w) => w.active)!;
    if (end === 'broken') {
      for (let h = 0; h < wall.hitsLeft; h++) throwAt(foe, skelly).z = wall.z - 1.5 - h * 0.8;
    }
    run(end === 'broken' ? 1 : BONE_WALL_DURATION_SEC + 0.6, countSkeletons);
    assert.equal(wall.active, false, end);
    n[`${end}WallSkeletons`] = seen.size;
    n[`${end}WallLetsThrough`] = HP - skelly.hp;
  }
  {
    // Requiem with a wall up: a Skeleton pops out of it on every beat (until just before it runs out)
    const { sim, a: skelly, run, step, seen, countSkeletons } = scene('skelly_belly', 'cat', off);
    assert.ok(sim.summonBoneWall(skelly));
    step(E);
    run(BONE_WALL_DURATION_SEC - 0.45, countSkeletons);
    n.wallPops = seen.size;
  }
  return n;
}

function demzoKit(off: readonly SubSkillId[]): Numbers {
  const n: Numbers = {};
  for (const stacks of [0, STACKS]) {
    // Q, then E, at no stacks and at 10
    const { a: demzo, b: foe, state, step, until, run } = scene('demzo', 'cat', off);
    foe.x = 3.4;
    demzo.x = -2;
    demzo.siphonStacks = stacks;
    step(Q);
    n[`emberRadius${stacks}`] = state.projectiles[0].radius;
    run(2);
    step(E);
    const columns = () => state.projectiles.filter((p) => p.visualType === 'demzo_hellfire');
    until('the fire is lit', () => columns().length > 0);
    let widest = 0;
    until('the fire is out', () => columns().length === 0, () => {
      for (const p of columns()) widest = Math.max(widest, p.halfWidth ?? p.radius);
    });
    n[`fireWidth${stacks}`] = widest;
  }
  {
    // One Ember and one Firestorm on a foe who stands there, burnt on after it
    const { b: foe, state, step, until, run } = scene('demzo', 'cat', off);
    step(Q);
    until('the ember lands', () => state.projectiles.length === 0);
    n.emberDamage = HP - foe.hp;
    step(E);
    let hp = foe.hp;
    n.fireDamage = 0;
    n.burnDamage = 0;
    const count = () => {
      n[foe.inHellfire ? 'fireDamage' : 'burnDamage'] += hp - foe.hp;
      hp = foe.hp;
    };
    until('the fire is lit', () => state.projectiles.length > 0, count);
    until('the fire is out', () => state.projectiles.length === 0, count);
    run(HELLFIRE_LINGER_BURN_SEC + 1, count);
  }
  {
    // ...and on a Bone Wall that lasts: it burns on, too
    const { sim, b: skelly, state, step, run, until } = scene('demzo', 'skelly_belly', off);
    step(E);
    until('the fire is lit', () => state.projectiles.length > 0);
    assert.ok(sim.summonBoneWall(skelly));
    const wall: BoneWall = state.boneWalls.find((w) => w.active)!;
    wall.maxDuration = 1000;
    wall.maxHits = 1000;
    wall.hitsLeft = 1000;
    let burning = 0;
    const watch = () => (burning = Math.max(burning, wall.hellfireBurnTimer));
    until('the fire is out', () => state.projectiles.length === 0, watch);
    run(0.1, watch);
    n.fireOnWall = Number(wall.hitsLeft < 1000);
    n.wallBurnSec = burning;
  }
  {
    // W: a ball eaten, then a Sunray gulped
    const { a: demzo, b: foe, step, until, throwAt, flying } = scene('demzo', 'cat', off);
    demzo.hp = HP / 2;
    const body = demzo.radius;
    step(W);
    const meal = throwAt(foe, demzo);
    until('the ball is eaten', () => !flying(meal));
    n.mealHeal = demzo.hp - HP / 2;
    n.mealStacks = demzo.siphonStacks;
    n.mealGrows = Number(demzo.radius > body);
    const beam = scene('demzo', 'sun', off);
    beam.a.hp = HP / 2;
    beam.step(W, E);
    beam.until('a tick is gulped', () => beam.a.siphonStacks > 0);
    n.gulpHeal = beam.a.hp - HP / 2;
  }
  return n;
}

function godsKnightKit(off: readonly SubSkillId[]): Numbers {
  const n: Numbers = {};
  {
    // W: a ball meets the shield
    const { sim, a: gk, b: foe, step, run, until, throwAt, flying } = scene('gods_knight', 'cat', off);
    step(W);
    const ball = throwAt(foe, gk);
    foe.x = 3.4;
    until('the shield is hit', () => !flying(ball) || ball.ownerTeam === 0);
    n.sentBack = Number(flying(ball));
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(0, 'divine_aegis')!;
    n.parryHits = Number(aegis.data.parryHits);
    n.parrySec = Number(aegis.data.parryTimer);
    run(1);
    n.aegisLetsThrough = HP - gk.hp;
  }
  {
    const { b: foe, step, until } = scene('gods_knight', 'cat', off);
    step(Q);
    until('the sword hits', () => foe.hp < HP);
    n.swordDamage = HP - foe.hp;
  }
  for (const where of ['center', 'edge'] as const) {
    // E on a foe in the middle, and on one by the edge
    const { a: gk, b: foe, step, until, run } = scene('gods_knight', 'cat', off);
    foe.x = where === 'center' ? 0 : GODS_HAND_EDGE_X + 0.4;
    const x = foe.x;
    step(E);
    let stunned = 0;
    until('it lands', () => foe.hp < HP);
    run(2, () => (stunned = Math.max(stunned, foe.statuses.stunned)));
    n[`${where}Damage`] = HP - foe.hp;
    n[`${where}Stuns`] = Number(stunned > 0);
    n[`${where}Throws`] = Number(foe.x !== x);
    n[`${where}Cooldown`] = gk.ultCooldown;
  }
  {
    // E on a Cat in mid-leap
    const { b: cat, step, until } = scene('gods_knight', 'cat', off);
    step(E);
    step(IDLE, E);
    until('it lands', () => cat.hp < HP);
    n.leapDamage = HP - cat.hp;
    n.knocksDown = Number(cat.jumpTimer <= 0);
  }
  return n;
}

function witchKit(off: readonly SubSkillId[]): Numbers {
  const n: Numbers = {};
  for (const ritual of [false, true]) {
    // Q, held for 1.5 s, on a foe two units off her lane
    const { a: witch, b: foe, state, step } = scene('witch', 'cat', off);
    foe.x = 2;
    if (ritual) step(E);
    witch.wCooldown = 100;
    const bolts = new Set<Projectile>();
    let steps = 0;
    let first = 0;
    let second = 0;
    for (; steps < 1.5 / DT; steps++) {
      step(Q);
      for (const p of state.projectiles) if (p.visualType === 'witch_hex') bolts.add(p);
      if (bolts.size === 1 && !first) first = steps;
      if (bolts.size === 2 && !second) second = steps;
    }
    const name = ritual ? 'ritual' : 'plain';
    n[`${name}HexEvery`] = (second - first) * DT;
    n[`${name}HexAimed`] = Number([...bolts].some((p) => Math.abs(p.vx) > 1e-6));
    n[`${name}WinionRate`] = (100 - witch.wCooldown) / (steps * DT);
    n[`${name}Cost`] = HP - witch.hp;
  }
  {
    const { b: foe, step, run } = scene('witch', 'cat', off);
    step(Q);
    run(2);
    n.hexDamage = HP - foe.hp;
  }
  {
    // W: one shot of Mr. Eyeball's, and it breaks the guard it meets as ever
    const { sim, a: witch, b: foe, state, run } = scene('witch', 'cat', off);
    assert.ok(sim.summonWinion(witch));
    for (const w of state.winions) w.attackTimer = 1e6;
    n.eyeballs = state.projectiles.length;
    run(6);
    assert.equal(state.projectiles.length, 0);
    n.eyeballDamage = HP - foe.hp;
    const guard = scene('witch', 'gods_knight', off);
    guard.step(IDLE, W);
    assert.ok(guard.sim.summonWinion(guard.a));
    for (const w of guard.state.winions) w.attackTimer = 1e6;
    const aegis = guard.sim.skillEntities.findActiveByOwnerAndSkill(1, 'divine_aegis')!;
    guard.run(6, () => (n.eyeballMeetsAegis = Math.max(n.eyeballMeetsAegis ?? 0, Number(aegis.data.parryHits ?? 0))));
  }
  return n;
}

function boarKit(off: readonly SubSkillId[]): Numbers {
  const n: Numbers = {};
  {
    // E, a ball at him on the way, and how long it lasts
    const { a: boar, b: foe, state, step, until, throwAt, flying } = scene('boar', 'cat', off);
    foe.x = 3.4;
    step(E);
    n.rageShield = boar.boarRageShield;
    n.dashes = Number(boar.boarDashingMid);
    const ball = throwAt(foe, boar);
    ball.z = boar.z + boar.facingZ * (boar.radius + ball.radius + 0.2);
    until('he meets it', () => ball.ownerTeam === 0 || !flying(ball));
    n.dashParries = Number(ball.ownerTeam === 0);
    const start = state.tick;
    until('Rage is over', () => boar.boarRageTimer <= 0);
    n.rageTicks = state.tick - start;
    n.rageTakes = HP - boar.hp;
  }
  {
    // Bare of Iron Hide and raging, a ball lands on him: on the shield, or on his HP
    const { a: boar, b: foe, step, until, throwAt, flying } = scene('boar', 'cat', off);
    boar.hideArmor = 0;
    boar.hideState = 'broken';
    step(E);
    until('he holds the line', () => !boar.boarDashingMid);
    const ball = throwAt(foe, boar, 5);
    until('it hits him', () => !flying(ball));
    n.bareRageTakes = HP - boar.hp;
  }
  {
    // A raging boulder: its hit, and its puddle under the foe
    const { a: boar, b: foe, state, step, until, run } = scene('boar', 'cat', off);
    step(E);
    until('he holds the line', () => !boar.boarDashingMid);
    step(Q);
    until('it lands', () => foe.hp < HP);
    let slowed = 0;
    let puddles = 0;
    run(1, () => {
      slowed += Number(foe.inMudPuddle);
      puddles = Math.max(puddles, state.mudPuddles.length);
    });
    n.boulderDamage = HP - foe.hp;
    n.puddles = puddles;
    n.puddleSlows = Number(slowed > 0);
  }
  return n;
}

function catKit(off: readonly SubSkillId[]): Numbers {
  const n: Numbers = {};
  {
    // E: the leap, the Yarn Patch under the foe
    const { a: cat, b: foe, state, step, until, run } = scene('cat', 'demzo', off);
    step(E);
    const start = state.tick;
    let tangled = 0;
    const watch = () => (tangled += Number(foe.yarnTangled));
    until('she lands', () => cat.jumpTimer <= 0, watch);
    n.leapTicks = state.tick - start;
    until('the patch is gone', () => cat.yarnPatchTimer <= 0, watch);
    run(0.5, watch);
    n.patchDamage = HP - foe.hp;
    n.patchTangles = Number(tangled > 0);
  }
  {
    // ...and a ball at her in mid-leap
    const { a: cat, b: foe, step, run, throwAt } = scene('cat', 'demzo', off);
    cat.hp = HP / 2;
    step(E);
    run(0.2);
    throwAt(foe, cat);
    run(0.6);
    n.leapHp = cat.hp - HP / 2;
    n.stillUp = Number(cat.jumpTimer > 0);
  }
  {
    const { b: foe, step, run } = scene('cat', 'demzo', off);
    step(Q);
    run(2);
    step(W);
    run(2);
    n.ballDamage = HP - foe.hp;
  }
  return n;
}

function hentopiusKit(off: readonly SubSkillId[]): Numbers {
  const n: Numbers = {};
  {
    // W: a ball meets Flick
    const { a: hen, b: foe, step, until, run, throwAt, flying } = scene('hentopius', 'cat', off);
    step(W);
    const ball = throwAt(foe, hen);
    foe.x = 3.4;
    until('Flick meets it', () => !flying(ball) || ball.ownerTeam === 0);
    n.flickedBack = Number(flying(ball));
    run(1);
    n.flickLetsThrough = HP - hen.hp;
    n.flickCooldown = Number(hen.wCooldown > 0);
  }
  {
    const { b: foe, step, run } = scene('hentopius', 'cat', off);
    step(Q);
    run(2.5);
    n.inkDamage = HP - foe.hp;
    n.inkStacks = foe.inkStacks;
  }
  {
    const { b: foe, step, run } = scene('hentopius', 'cat', off);
    step(E);
    run(3);
    n.slapDamage = HP - foe.hp;
  }
  return n;
}

function fastboyKit(off: readonly SubSkillId[]): Numbers {
  const n: Numbers = {};
  for (const sos of [false, true]) {
    // Q, on foot and at the Speed of Sound
    const { a: fastboy, b: foe, state, step, run } = scene('fastboy', 'cat', off);
    if (sos) fastboy.speedOfSoundTimer = 1;
    step(Q);
    const name = sos ? 'sos' : 'dash';
    n[`${name}Balls`] = state.projectiles.length;
    n[`${name}Cooldown`] = fastboy.qCooldown;
    run(2);
    n[`${name}Damage`] = HP - foe.hp;
  }
  {
    // W: a ball sets Quick Step off
    const { a: fastboy, b: foe, state, step, until, run, throwAt } = scene('fastboy', 'cat', off);
    step(W);
    throwAt(foe, fastboy);
    let volts = 0;
    until('he blinks', () => !fastboy.quickStepArmed);
    run(2, () => (volts = Math.max(volts, state.projectiles.filter((p) => p.visualType === 'fastboy_volt').length)));
    n.blinks = Number(Math.abs(fastboy.x) > 1);
    n.blinkTakes = HP - fastboy.hp;
    n.volts = volts;
    n.voltDamage = HP - foe.hp;
  }
  return n;
}

const EMBER = demzoEmberRadius(0);
const FIRE = demzoHellfireDimensions(0).endHalfWidth;

/** Each flag's warrior, and the only numbers of the kit it may move, with what they become */
const ABLATIONS: Record<SubSkillId, { kit: Kit; becomes: Numbers }> = {
  sun_burnt_orbs: { kit: sunKit, becomes: { burntOrbs: 0, burntOrbDamage: 0, fusedByWind: 0 } },
  sun_sunray_orbs: { kit: sunKit, becomes: { sunrayOrbs: 0, sunrayOrbDamage: 0, fusedBySunray: 0 } },
  // (the ring stays full of what it held, and Q, with nothing to charge, ready)
  sun_fused_orbs: { kit: sunKit, becomes: { fusedByWind: 0, fusedBySunray: 0, fullRingCooldownAfterSunray: 0 } },
  sun_neutral_orb: { kit: sunKit, becomes: { orbsThrown: 0, orbDamage: 0 } },
  sun_sunray_beam_dmg: { kit: sunKit, becomes: { beamDamage: 0, beamKillsEyeball: 0, beamBreaksWall: 0 } },
  skelly_ball_direct_dmg: { kit: skellyKit, becomes: { ballDamage: 0 } },
  skelly_q_skeletons: {
    kit: skellyKit,
    becomes: { ballSkeletons: 0, ballSkeletonDamage: 0, windSkeletons: 0, siphonSkeletons: 0, eyeballSkeletons: 0 },
  },
  skelly_backwall_skulls: { kit: skellyKit, becomes: { backSkulls: 0 } },
  skelly_bone_wall_skeletons: { kit: skellyKit, becomes: { brokenWallSkeletons: 0, expiredWallSkeletons: 0 } },
  skelly_requiem_wall_pop: { kit: skellyKit, becomes: { wallPops: 0 } },
  demzo_siphon_attack_scale: { kit: demzoKit, becomes: { [`emberRadius${STACKS}`]: EMBER, [`fireWidth${STACKS}`]: FIRE } },
  demzo_siphon_heal: { kit: demzoKit, becomes: { mealHeal: 0, gulpHeal: 0 } },
  demzo_firestorm_burn: { kit: demzoKit, becomes: { burnDamage: 0, wallBurnSec: 0 } },
  gk_aegis_reflect: { kit: godsKnightKit, becomes: { sentBack: 0 } },
  gk_hand_cc: { kit: godsKnightKit, becomes: { centerStuns: 0, edgeStuns: 0, edgeThrows: 0, knocksDown: 0 } },
  witch_ritual_q_amp: { kit: witchKit, becomes: { ritualHexEvery: NaN, ritualHexAimed: 0 } },
  witch_eyeball_dmg: { kit: witchKit, becomes: { eyeballDamage: 0 } },
  boar_rage_heal: { kit: boarKit, becomes: { rageShield: 0, bareRageTakes: 5 } },
  boar_rage_cc: { kit: boarKit, becomes: { puddleSlows: 0 } },
  cat_leap_stun: { kit: catKit, becomes: { patchTangles: 0 } },
  cat_leap_utility: { kit: catKit, becomes: { leapHp: -STANDARD_ATTACK_DAMAGE } },
  hentopius_flick_reflect: { kit: hentopiusKit, becomes: { flickedBack: 0 } },
  fastboy_dash_ball_proj: { kit: fastboyKit, becomes: { dashBalls: 0, dashDamage: 0, sosBalls: 0, sosDamage: 0 } },
  fastboy_quick_step_dmg: { kit: fastboyKit, becomes: { voltDamage: 0 } },
};
const IDS = Object.keys(ABLATIONS) as SubSkillId[];

/** With everything on, the kits do what the skill constants say (so a flag's 0 is really something taken away) */
function verifyKitsWithEverythingOn(on: ReadonlyMap<Kit, Numbers>): void {
  const has = (kit: Kit, expected: Numbers) => {
    const numbers = on.get(kit)!;
    for (const [name, value] of Object.entries(expected)) assert.equal(numbers[name], value, `${kit.name} ${name}`);
  };
  const skeleton = SKELETON_MAX_HITS * SKELETON_DAMAGE;
  has(sunKit, {
    orbsThrown: 1,
    orbDamage: STANDARD_ATTACK_DAMAGE,
    orbCooldown: STANDARD_ATTACK_COOLDOWN_SEC,
    otherOrbs: 0,
    sunrayOrbDamage: SUN_SUNRAY_ORB_DAMAGE,
    sunHurt: STANDARD_ATTACK_DAMAGE,
    beamKillsEyeball: 1,
    beamBreaksWall: 1,
    burntOrbs: 1,
    burntOrbDamage: SUN_BURNT_ORB_DAMAGE,
    windLetsThrough: 0,
    fusedByWind: 1,
    fusedBySunray: 1,
    fullRingAfterWind: SUN_COUNTER_ORB_MAX,
    fullRingAfterSunray: SUN_COUNTER_ORB_MAX,
    fullRingCooldownAfterSunray: STANDARD_ATTACK_COOLDOWN_SEC,
  });
  assert.ok(on.get(sunKit)!.sunrayOrbs >= 2 && on.get(sunKit)!.beamDamage > 0 && on.get(sunKit)!.beamTicks > 1);
  has(skellyKit, {
    ballDamage: SKELLY_BALL_DAMAGE,
    ballSkeletons: 1,
    ballSkeletonDamage: skeleton,
    backSkulls: 1,
    sideSkulls: 1,
    revived: 1,
    windSkeletons: 1,
    siphonSkeletons: 1,
    eyeballSkeletons: 1,
    windLetsThrough: 0,
    siphonLetsThrough: 0,
    eyeballLetsThrough: 0,
    brokenWallSkeletons: BONE_WALL_BREAK_SPAWN_SKELETONS,
    expiredWallSkeletons: BONE_WALL_EXPIRE_SPAWN_SKELETONS,
    brokenWallLetsThrough: 0,
  });
  assert.ok(on.get(skellyKit)!.wallPops >= Math.floor((BONE_WALL_DURATION_SEC - 0.5) / REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC));
  has(demzoKit, {
    emberRadius0: EMBER,
    [`emberRadius${STACKS}`]: demzoEmberRadius(STACKS),
    emberDamage: STANDARD_ATTACK_DAMAGE,
    burnDamage: HELLFIRE_LINGER_TICK_DAMAGE * Math.round(HELLFIRE_LINGER_BURN_SEC / HELLFIRE_LINGER_TICK_SEC),
    fireOnWall: 1,
    wallBurnSec: HELLFIRE_WALL_BURN_SEC,
    mealHeal: SIPHON_HEAL,
    mealStacks: 1,
    mealGrows: 1,
    gulpHeal: SIPHON_BEAM_HEAL,
  });
  const demzo = on.get(demzoKit)!;
  assert.ok(demzo.fireDamage > 0 && demzo[`fireWidth${STACKS}`] > demzo.fireWidth0);
  has(godsKnightKit, {
    sentBack: 1,
    parryHits: 1,
    aegisLetsThrough: 0,
    swordDamage: GK_SWORD_HIT_DAMAGE,
    centerDamage: GODS_HAND_DAMAGE,
    centerStuns: 1,
    centerThrows: 0,
    edgeDamage: GODS_HAND_DAMAGE + GODS_HAND_WALL_DAMAGE,
    edgeStuns: 1,
    edgeThrows: 1,
    leapDamage: GODS_HAND_DAMAGE,
    knocksDown: 1,
  });
  const witch = on.get(witchKit)!;
  has(witchKit, {
    plainHexAimed: 0,
    ritualHexAimed: 1,
    hexDamage: STANDARD_ATTACK_DAMAGE,
    eyeballs: 1,
    eyeballDamage: WINION_EYEBALL_DAMAGE,
    eyeballMeetsAegis: 1,
  });
  assert.ok(Math.abs(witch.ritualHexEvery / witch.plainHexEvery - WITCH_RITUAL_COOLDOWN_MULT) < 0.05, 'Ritual speeds Q up');
  assert.ok(witch.ritualWinionRate > witch.plainWinionRate && witch.ritualCost > 0 && witch.plainCost === 0);
  has(boarKit, { rageShield: BOAR_RAGE_SHIELD, dashes: 1, dashParries: 1, rageTakes: 0, bareRageTakes: 0, puddles: 1, puddleSlows: 1 });
  const boar = on.get(boarKit)!;
  assert.ok(boar.boulderDamage > 0 && boar.rageTicks * DT > BOAR_RAGE_DURATION_SEC / 2);
  has(catKit, { patchTangles: 1, leapHp: CAT_LEAP_DODGE_HEAL, stillUp: 1, ballDamage: 2 * STANDARD_ATTACK_DAMAGE });
  assert.ok(on.get(catKit)!.patchDamage > 0);
  has(hentopiusKit, { flickedBack: 1, flickLetsThrough: 0, flickCooldown: 1 });
  assert.ok(on.get(hentopiusKit)!.inkDamage > 0 && on.get(hentopiusKit)!.slapDamage > 0);
  has(fastboyKit, {
    dashBalls: 1,
    dashDamage: STANDARD_ATTACK_DAMAGE,
    sosBalls: 1,
    sosDamage: SOS_Q_DAMAGE,
    blinks: 1,
    blinkTakes: 0,
    volts: 1,
    voltDamage: VOLT_BALL_DAMAGE,
  });
}

/** Every flag moves its own numbers, and no other number of its warrior's kit */
export function verifySubSkillFlags(): string {
  const kits = new Set(IDS.map((id) => ABLATIONS[id].kit));
  const on = new Map([...kits].map((kit) => [kit, kit([])] as const));
  verifyKitsWithEverythingOn(on);
  for (const id of IDS) {
    const { kit, becomes } = ABLATIONS[id];
    const expected = { ...on.get(kit)!, ...becomes };
    // (Hex Bolt during a Ritual that leaves it alone comes as often as outside one)
    if (id === 'witch_ritual_q_amp') expected.ritualHexEvery = expected.plainHexEvery;
    for (const name of Object.keys(becomes)) assert.notEqual(expected[name], on.get(kit)![name], `${id} moves ${name}`);
    assert.deepEqual(kit([id]), expected, id);
  }
  const measured = [...on.values()].reduce((sum, n) => sum + Object.keys(n).length, 0);
  return `${IDS.length} flags over ${measured} measured effects of ${kits.size} kits`;
}

/** Everything is on unless asked, per fighter, for the whole simulation; and a flag of another warrior's kit does nothing */
export function verifySubSkillDefaults(): string {
  const allOn = (sim: GameSimulation, slot: 0 | 1) => IDS.every((id) => sim.isSubSkillEnabled(slot, id));
  const plain = new GameSimulation(['sun', 'sun']);
  assert.ok(allOn(plain, 0) && allOn(plain, 1), 'on by default');
  // A mirror match: only the fighter asked for, before and after a reset
  const sim = new GameSimulation(['sun', 'sun'], { disabledSubSkills: [[], ['sun_neutral_orb']] });
  for (let match = 0; match < 2; match++) {
    sim.reset(['sun', 'sun'], 'playing', 'classic');
    assert.ok(allOn(sim, 0));
    assert.deepEqual(IDS.filter((id) => !sim.isSubSkillEnabled(1, id)), ['sun_neutral_orb']);
    sim.stepWithInputs([Q, Q], DT);
    assert.deepEqual(sim.getState().projectiles.map((p) => p.ownerTeam), [0], 'only his orb stays in his hand');
  }

  // Whole AI matches, RNG state included
  const prefixes: Record<string, string> = { skelly_belly: 'skelly_', gods_knight: 'gk_' };
  const others = (warrior: string) => IDS.filter((id) => !id.startsWith(prefixes[warrior] ?? `${warrior}_`));
  const play = (pair: readonly [string, string], mode: GameplayMode, disabledSubSkills?: readonly (readonly SubSkillId[])[]): string => {
    const match = new GameSimulation(pair, disabledSubSkills ? { disabledSubSkills } : {});
    match.reset(pair, 'playing', mode);
    while (match.getState().status === 'playing') {
      const state = match.getState();
      match.stepWithInputs(
        [computeHeuristicAiInput(state, 0, DT, 'sweaty'), computeHeuristicAiInput(state, 1, DT, 'sweaty')],
        DT,
      );
      match.drainEvents();
    }
    return JSON.stringify(match.exportSnapshot());
  };
  const pairs = [
    ['skelly_belly', 'demzo'],
    ['gods_knight', 'witch'],
    ['boar', 'cat'],
    ['hentopius', 'sun'],
    ['fastboy', 'skelly_belly'],
  ] as const;
  for (const pair of pairs) {
    for (const mode of ['standard', 'classic'] as const) {
      const expected = play(pair, mode);
      assert.equal(play(pair, mode, [[], []]), expected, `${pair.join(' vs ')} (${mode}): nothing switched off`);
      assert.equal(play(pair, mode, pair.map(others)), expected, `${pair.join(' vs ')} (${mode}): only other warriors' parts`);
    }
  }
  return `${pairs.length * 2} matches bit-identical, one side of a mirror match, kept through a reset`;
}
