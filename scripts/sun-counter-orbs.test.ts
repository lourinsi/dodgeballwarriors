import assert from 'node:assert/strict';
import {
  FIGHTER_RADIUS,
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_COOLDOWN_SEC,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
} from '../src/engine/constants';
import { computeHeuristicAiInput, computeTeacherAiInput } from '../src/engine/ai';
import { netFromFlat, OUT_ULT, policyParameterCount, runPolicy } from '../src/engine/ai/policyNet';
import { OBS_SIZE, THREAT_SLOTS, buildObservation, captureWorld } from '../src/engine/ai/observation';
import {
  SUNRAY_RAGE_MELT_DPS,
  ballArrivalSec,
  ballXAfter,
  bestEnemyBoneWallToPop,
  boneWallGuarded,
  enemyArmedCounterOrbs,
  enemyBoneWallPopScore,
  enemyPeelingCounterOrbs,
  enemySkeletons,
  enemySlingshotOrbLane,
  enemySunWindFeedsOrbs,
  predictedBurntOrbSplash,
  shrapnelCanReachLine,
  shrapnelDodgeCost,
  sunShouldHoldForOrb,
  sunShouldWaitForSolarWind,
  sunrayWeaveTargetX,
} from '../src/engine/ai/tactics';
import { getCourtBounds } from '../src/engine/deathmatch';
import { GameSimulation } from '../src/engine/simulation';
import {
  createEmptyPlayerInput,
  type FighterState,
  type PlayerInput,
  type Projectile,
  type SunOrbOrigin,
} from '../src/engine/types';
import {
  HELLFIRE_BASE_SIZE_MULT,
  HELLFIRE_END_HALF_WIDTH,
  HELLFIRE_HALF_DEPTH,
  HELLFIRE_START_HALF_WIDTH,
  HELLFIRE_TICK_DAMAGE,
  HELLFIRE_TICK_SEC,
  SIPHON_ATTACK_SIZE_PER_STACK,
  SIPHON_GROWTH_PER_STACK,
  SIPHON_MAX_STACKS,
} from '../src/engine/warriors/constants/demzo_skills';
import {
  demzoEmberRadius,
  demzoHellfireDimensions,
  siphonAttackSizeScale,
  siphonScale,
} from '../src/engine/warriors/demzo';
import {
  BONE_WALL_BREAK_SPAWN_SKELETONS,
  BONE_WALL_DURATION_SEC,
  BONE_WALL_EXPIRE_SPAWN_SKELETONS,
  BONE_WALL_MAX_HITS,
  BONE_WALL_POP_FORWARD_MIN,
  BONE_WALL_POP_LATERAL_HOP,
  REQUIEM_SKELETON_SPEED_MULT,
  SKELETON_MAX_CHARGE_DEG,
  SKELETON_SOLAR_WIND_MIN_RADIUS,
  SKELETON_SPEED,
  SKELETON_TURN_RAD_PER_SEC,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN,
  SKELLY_DIRECT_HIT_LATERAL_HOP,
  SKELLY_NON_BACKWALL_BOUNCE_MAX,
  SKELLY_NON_BACKWALL_BOUNCE_MIN,
} from '../src/engine/warriors/constants/skelly_belly_skills';
import {
  SOLAR_WIND_BURN_SIZE,
  SOLAR_WIND_RADIUS,
  SOLAR_WIND_SHRINK_MULT,
  SOLAR_WIND_SHRINK_SEC,
  SUN_BURNT_ORB_DAMAGE,
  SUN_BURNT_SHRAPNEL_COUNT,
  SUN_BURNT_SHRAPNEL_DAMAGE,
  SUN_BURNT_SHRAPNEL_RADIUS,
  SUN_BURNT_SHRAPNEL_RANGE,
  SUN_BURNT_SHRAPNEL_SPEED,
  SUN_BURNT_SHRAPNEL_SPREAD_DEG,
  SUN_COUNTER_ORB_CURVE_DURATION_SEC,
  SUN_COUNTER_ORB_MAX,
  SUN_COUNTER_ORB_MAX_CURVE_DEG,
  SUN_COUNTER_ORB_ORBIT_SPEED,
  SUN_COUNTER_ORB_PEEL_SEC,
  SUN_COUNTER_ORB_RADIUS,
  SUN_COUNTER_ORB_RING_RADIUS,
  SUN_COUNTER_ORB_SIZE_MULT,
  SUN_COUNTER_ORB_SPEED_MULT,
  SUN_COUNTER_ORB_SPIN_DIR,
  SUN_FUSED_ORB_DAMAGE,
  SUN_FUSED_ORB_RADIUS,
  SUN_FUSED_ORB_SIZE_MULT,
  SUN_FUSED_SHRAPNEL_COUNT,
  SUN_FUSED_SHRAPNEL_DAMAGE,
  SUN_FUSED_SHRAPNEL_SPREAD_DEG,
  SUN_SUNRAY_ORB_DAMAGE,
  SUNRAY_CANCEL_DELAY_SEC,
  SUNRAY_DURATION_SEC,
  SUNRAY_TICK_DAMAGE,
  SUNRAY_TICK_SEC,
  SUNRAY_STEER_SPEED,
} from '../src/engine/warriors/constants/sun_skills';
import {
  sunCounterOrbCatchupDuration,
  sunCounterOrbDamage,
  sunCounterOrbRadius,
  sunCounterOrbVisual,
  sunNextCounterOrbIndex,
  sunOrbSlotAngle,
  sunReleaseShoulderAngle,
  sunReleaseShoulderOffsetX,
  sunReleaseShoulderSpot,
} from '../src/engine/warriors/sun';
import { NET_PROTOCOL_VERSION } from '../src/net/protocol';

const IDLE: PlayerInput = createEmptyPlayerInput();
const CAST_E: PlayerInput = { ...IDLE, ult: true };
const CAST_Q: PlayerInput = { ...IDLE, q: true };

const ORB_SPEED = STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT;
const TWO_PI = Math.PI * 2;
/** A full ring of `rest`, but for its oldest orbs */
const fullRing = (oldest: readonly SunOrbOrigin[], rest: SunOrbOrigin): SunOrbOrigin[] =>
  Array.from({ length: SUN_COUNTER_ORB_MAX }, (_, k) => oldest[k] ?? rest);

/** Puts `orbs` (oldest first) on Sun's ring, on `slots` or one after the other */
function setRing(sun: FighterState, orbs: readonly SunOrbOrigin[], slots: readonly number[] = orbs.map((_, k) => k)): void {
  sun.sunOrbs = [...orbs];
  sun.sunOrbCount = orbs.length;
  sun.sunOrbSlots = [...slots];
}

/** A launched counter-orb of `origin`, as updateSunOrbLaunches spawns it, on a straight line */
function throwOrb(sim: GameSimulation, origin: SunOrbOrigin, x: number, z: number, vx = 0, vz = -ORB_SPEED): Projectile {
  return sim.spawnProjectile(sim.getFighterById(0), {
    visualType: sunCounterOrbVisual(origin),
    skillSlot: origin === 'sunray_q' ? 'q' : 'w',
    damage: sunCounterOrbDamage(origin),
    radius: sunCounterOrbRadius(origin),
    speed: ORB_SPEED,
    vx,
    vz,
    spawnX: x,
    spawnZ: z,
    swapHand: false,
    playThrowAnim: false,
    isCounterOrb: true,
    counterOrbOrigin: origin,
  });
}

/** How much sooner a surface stops the bigger Fused Orb than a Burnt one: its extra radius, to the simulation step */
const FUSED_REACH = SUN_FUSED_ORB_RADIUS - SUN_COUNTER_ORB_RADIUS + ORB_SPEED * SIMULATION_STEP_SEC + 1e-6;

const shrapnelOf = (sim: GameSimulation): Projectile[] => sim.getState().projectiles.filter((p) => p.isBurntShrapnel);

/** 13. A Sunray and a Burnt orb fuse as soon as both are in orbit: which one turns, and what a ring without a fusion does */
function verifyFusedOrbFormation(): string {
  const dt = SIMULATION_STEP_SEC;
  const MAX = SUN_COUNTER_ORB_MAX;

  // What one more orb of `incoming` makes of `ring`, through the skill that brings it (a Sunray cast with Q ready, or
  // a Solar Wind burning a ball up)
  const add = (ring: readonly SunOrbOrigin[], incoming: 'sunray_q' | 'solar_wind_w', mode: 'classic' | 'standard') => {
    const sim = new GameSimulation(['sun', 'cat'], { seed: 101 });
    sim.reset(['sun', 'cat'], 'playing', mode);
    const sun = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    sun.x = -3;
    cat.x = 3;
    // (a shuffled ring, turned: a fusion must not move anything on it)
    const slots = ring.map((_, k) => (k * (MAX % 2 === 0 ? MAX - 1 : 2)) % MAX);
    setRing(sun, ring, slots);
    sun.sunOrbAngle = 1.234;
    sun.sunOrbIcdTimer = 99;
    const cd = () => (mode === 'classic' ? sun.qCooldown : sun.attackTimer);
    let turned = 0;
    if (incoming === 'sunray_q') {
      sun.ultCooldown = 0;
      sun.qCooldown = 0;
      sun.attackTimer = 0;
      sim.stepWithInputs([CAST_E, IDLE], dt);
      turned = 1;
      assert.ok(sun.sunrayTimer > 0, 'Sunray is on');
    } else {
      sun.sunWindArmed = true;
      sun.sunWindTimer = 2.5;
      sun.qCooldown = 5;
      sun.attackTimer = 5;
      const ball = sim.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
      ball.x = sun.x;
      ball.z = sun.z - 2.2;
      ball.radius = (SOLAR_WIND_BURN_SIZE / SOLAR_WIND_SHRINK_MULT) * 0.99;
      while (sim.getState().projectiles.includes(ball)) {
        sim.stepWithInputs([IDLE, IDLE], dt);
        turned += 1;
        assert.ok(turned < 60, 'the ball burns up');
      }
    }
    assert.equal(sun.sunOrbCount, sun.sunOrbs.length, 'count and orbs agree');
    assert.deepEqual(sun.sunOrbSlots.slice(0, ring.length), slots, 'Every orb keeps its place on the ring');
    const expectedAngle = 1.234 + SUN_COUNTER_ORB_SPIN_DIR * SUN_COUNTER_ORB_ORBIT_SPEED * dt * turned;
    // (an empty ring stands still until its first orb)
    if (ring.length > 0) assert.ok(Math.abs(Math.sin((sun.sunOrbAngle - expectedAngle) / 2)) < 1e-6, 'The ring only turns on');
    assert.equal(sim.getState().sunOrbLaunches.length, 0, 'Nothing fires');
    return { orbs: [...sun.sunOrbs], cooldown: cd() };
  };

  for (const mode of ['classic', 'standard'] as const) {
    for (const incoming of ['sunray_q', 'solar_wind_w'] as const) {
      const other = incoming === 'sunray_q' ? 'solar_wind_w' : 'sunray_q';
      const label = `${mode} + ${incoming}`;
      const check = (ring: readonly SunOrbOrigin[], expected: readonly SunOrbOrigin[], costsQ = true) => {
        const { orbs, cooldown } = add(ring, incoming, mode);
        assert.deepEqual(orbs, expected, `${label} on [${ring.join(', ')}]`);
        if (incoming === 'sunray_q') {
          const cd = costsQ ? STANDARD_ATTACK_COOLDOWN_SEC : 0;
          assert.ok(Math.abs(cooldown - cd) < 1e-6, `${label} on [${ring.join(', ')}]: Q's cooldown is ${cd}`);
        }
      };
      // One of the other kind in orbit, and nothing else: one Fused Orb in its place, at any count up to the cap
      check([other], ['fused']);
      for (let n = 2; n <= MAX; n++) {
        const others = Array.from({ length: n }, () => other);
        check(others, ['fused', ...others.slice(1)]);
        check(['fused', ...others.slice(1)], ['fused', 'fused', ...others.slice(2)]);
      }
      // None of the other kind: the new orb takes a place of its own while there is one...
      check([], [incoming]);
      check([incoming], [incoming, incoming]);
      check(['fused'], ['fused', incoming]);
      // ...and a full ring stays as it is, nothing lost, no cooldown spent
      for (const ring of [fullRing([], incoming), fullRing(['fused'], incoming), fullRing([], 'fused')]) check(ring, ring, false);
    }
  }

  // Orbs of one kind never fuse, and new orbs take free places without moving the others
  const sim = new GameSimulation(['sun', 'cat'], { seed: 102 });
  sim.reset(['sun', 'cat'], 'playing', 'classic');
  const sun = sim.getFighterById(0);
  for (let n = 1; n <= MAX; n++) {
    const before = [...sun.sunOrbSlots];
    sun.qCooldown = 0;
    sim.onSunrayStart(sun);
    assert.equal(sun.sunOrbCount, n);
    assert.deepEqual(sun.sunOrbSlots.slice(0, n - 1), before, 'A new orb moves none of the others');
    assert.equal(new Set(sun.sunOrbSlots).size, n, 'Every orb has a place of its own');
    assert.ok(sun.sunOrbs.every((o) => o === 'sunray_q'), 'No fusion out of Sunray orbs alone');
  }
  // A ring of Burnt orbs, then Sunray orbs until nothing changes: every orb ends up Fused, one at a time
  sun.sunOrbs = fullRing([], 'solar_wind_w');
  for (let fused = 1; fused <= MAX; fused++) {
    sun.qCooldown = 0;
    sim.onSunrayStart(sun);
    assert.equal(sun.sunOrbs.filter((o) => o === 'fused').length, fused, 'One more Fused Orb per orb');
  }
  return `a Sunray and a Burnt orb fuse at once, 1 + 1 up to a full ring (oldest first; nothing moved, lost or downgraded at cap=${MAX})`;
}

/** 14. Fused, then Burnt, then Sunray, during and after Solar Wind; the orbs left behind never move on the ring */
function verifyCounterOrbLaunchPriority(): string {
  const dt = SIMULATION_STEP_SEC;
  const MAX = SUN_COUNTER_ORB_MAX;
  const kinds: readonly SunOrbOrigin[] = ['sunray_q', 'fused', 'solar_wind_w'];
  const rank = (o: SunOrbOrigin) => ['sunray_q', 'solar_wind_w', 'fused'].indexOf(o);
  const angleOf = (sun: FighterState, slot: number) => sunOrbSlotAngle(sun.sunOrbAngle, slot);
  let launched = 0;
  for (const facing of [0, 1] as const) {
    for (const wind of [true, false]) {
      for (let shift = 0; shift < kinds.length; shift++) {
        const sim = new GameSimulation(facing === 0 ? ['sun', 'cat'] : ['cat', 'sun'], { seed: 103 + shift });
        sim.reset(facing === 0 ? ['sun', 'cat'] : ['cat', 'sun'], 'playing', 'classic');
        const sun = sim.getFighterById(facing);
        const foe = sim.getFighterById(facing === 0 ? 1 : 0);
        sun.x = 0;
        foe.x = 3.5;
        foe.hp = foe.maxHp = 5000;
        const ring = Array.from({ length: MAX }, (_, k) => kinds[(k + shift) % kinds.length]);
        setRing(sun, ring);
        sun.sunOrbAngle = 0.7 + shift;
        const fired: SunOrbOrigin[] = [];
        while (sun.sunOrbCount > 0) {
          sun.sunWindArmed = wind;
          sun.sunWindTimer = wind ? 2 : 0;
          sun.sunOrbIcdTimer = 0;
          sun.hp = sun.maxHp;
          sim.getState().projectiles.length = 0;
          const ball = sim.spawnProjectile(foe, { visualType: 'cat_hairball', offsetX: 0 });
          ball.x = sun.x;
          ball.z = sun.z + sun.facingZ * (wind ? SOLAR_WIND_RADIUS - 0.4 : 0.3);
          const before = new Map(sun.sunOrbSlots.map((slot, k) => [slot, { origin: sun.sunOrbs[k], angle: angleOf(sun, slot) }]));
          sim.stepWithInputs([IDLE, IDLE], dt);
          const launch = sim.getState().sunOrbLaunches.at(-1);
          assert.ok(launch, `${wind ? 'A Solar Wind intercept' : 'A direct hit'} launches an orb`);
          assert.equal(sun.sunOrbCount, before.size - 1, 'One orb left the ring');
          fired.push(launch.origin);
          launched += 1;
          // Those left: same place, same kind, turned on by one tick
          const turn = SUN_COUNTER_ORB_SPIN_DIR * SUN_COUNTER_ORB_ORBIT_SPEED * dt;
          for (const [k, slot] of sun.sunOrbSlots.entries()) {
            const was = before.get(slot);
            assert.ok(was, 'An orb left behind stays on its place');
            assert.equal(sun.sunOrbs[k], was.origin, 'An orb left behind keeps its kind');
            assert.ok(Math.abs(Math.sin((angleOf(sun, slot) - was.angle - turn) / 2)) < 1e-6, 'An orb left behind only orbits on');
            before.delete(slot);
          }
          // The one that left: of the highest kind there was, and the nearest of it to the shoulder
          const [[goneSlot, gone]] = [...before];
          assert.equal(gone.origin, launch.origin);
          assert.ok(sun.sunOrbs.every((o) => rank(o) <= rank(launch.origin)), `${launch.origin} fires before any ${sun.sunOrbs.join(', ')}`);
          const sweepOf = (slot: number) => {
            const s = (launch.spinDir * (sunReleaseShoulderAngle(sun.facingZ) - angleOf(sun, slot))) % TWO_PI;
            return s < 0 ? s + TWO_PI : s;
          };
          assert.ok(Math.abs(launch.sweepAngle - sweepOf(goneSlot)) < 1e-6 && Math.abs(Math.sin((launch.startAngle - angleOf(sun, goneSlot)) / 2)) < 1e-6, 'It whips off from where it orbited');
          for (const [k, slot] of sun.sunOrbSlots.entries()) {
            if (sun.sunOrbs[k] === launch.origin) assert.ok(sweepOf(slot) >= launch.sweepAngle, 'Within a kind, the next in line goes first');
          }
          for (let i = 0; i < 12 && sim.getState().sunOrbLaunches.length > 0; i++) sim.stepWithInputs([IDLE, IDLE], dt);
        }
        const expected = [...ring].sort((a, b) => rank(b) - rank(a));
        assert.deepEqual(fired, expected, `${wind ? 'during' : 'after'} Solar Wind: Fused, then Burnt, then Sunray`);
      }
    }
  }
  return `launch priority Fused > Burnt > Sunray in and out of Solar Wind, orbit unbroken (${launched} launches)`;
}

/** 15. A Fused Orb is a counter-orb like the others, hits for its own damage and shatters like a Burnt one */
function verifyFusedOrbCombat(): string {
  const dt = SIMULATION_STEP_SEC;
  // 15a. Launched off the ring: W's, its own look and damage, everything else as any counter-orb
  {
    const sim = new GameSimulation(['sun', 'cat'], { seed: 110 });
    sim.reset(['sun', 'cat'], 'playing', 'classic');
    const sun = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    sun.x = 0;
    cat.x = 0;
    setRing(sun, ['fused']);
    sun.sunWindArmed = false;
    const ball = sim.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    ball.x = sun.x;
    ball.z = sun.z - 0.3;
    let orb: Projectile | undefined;
    const hp0 = cat.hp;
    for (let i = 0; i < 120 && cat.hp === hp0; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      orb ??= sim.getState().projectiles.find((p) => p.isCounterOrb);
    }
    assert.ok(orb, 'The Fused Orb launches');
    assert.equal(orb.counterOrbOrigin, 'fused');
    assert.equal(orb.visualType, 'sun_orb_fused');
    assert.equal(orb.skillSlot, 'w');
    assert.equal(orb.radius, SUN_FUSED_ORB_RADIUS);
    assert.ok(orb.radius > SUN_COUNTER_ORB_RADIUS, 'It is bigger than the orbs it is made of');
    assert.ok(Math.abs(Math.hypot(orb.vx, orb.vz) - ORB_SPEED) < 1e-4);
    assert.ok(orb.curveTargetX !== undefined, 'It flies the same curveball');
    assert.equal(hp0 - cat.hp, SUN_FUSED_ORB_DAMAGE, 'A Fused Orb hits for its own damage');
  }
  // 15b. Direct hit in a 2v2: the struck fighter is immune to its chunks, the one behind is not; Ink adds up
  {
    const sim = new GameSimulation(['sun', 'cat', 'boar', 'witch'], { seed: 81 });
    sim.reset(['sun', 'cat', 'boar', 'witch'], 'playing', 'classic');
    const cat = sim.getFighterById(1);
    const witch = sim.getFighterById(3);
    cat.x = 0;
    cat.z = -3;
    cat.inkStacks = 2;
    witch.x = 0.85;
    witch.z = -5;
    const before = [cat.hp, witch.hp];
    throwOrb(sim, 'fused', 0, cat.z + 0.7);
    let most = 0;
    let shatters = 0;
    sim.drainEvents();
    for (let i = 0; i < 60; i++) {
      sim.stepWithInputs([IDLE, IDLE, IDLE, IDLE], dt);
      const chunks = shrapnelOf(sim);
      most = Math.max(most, chunks.length);
      assert.ok(chunks.every((c) => c.damage === SUN_FUSED_SHRAPNEL_DAMAGE && c.visualType === 'sun_fused_shrapnel' && c.shrapnelImmuneSlot === cat.id));
      for (const ev of sim.drainEvents()) if (ev.type === 'burnt_orb_shatter' && ev.fused === true) shatters += 1;
    }
    assert.equal(most, SUN_FUSED_SHRAPNEL_COUNT, 'It shatters into SUN_FUSED_SHRAPNEL_COUNT chunks');
    assert.equal(shatters, 1, 'One shatter, marked as a Fused one');
    assert.equal(before[0] - cat.hp, SUN_FUSED_ORB_DAMAGE + 2, 'Struck fighter: the hit and its Ink, no chunk');
    // (how many of them depends on the fan's spread)
    const behind = (before[1] - witch.hp) / SUN_FUSED_SHRAPNEL_DAMAGE;
    assert.ok(Number.isInteger(behind) && behind >= 1 && behind <= SUN_FUSED_SHRAPNEL_COUNT, `Teammate behind: whole chunks (${behind})`);
  }
  // 15c. Back wall: every chunk that reaches a fighter counts, up to all of them
  const rebound = [0.8, 0].map((x) => {
    const sim = new GameSimulation(['sun', 'cat'], { seed: 82 });
    sim.reset(['sun', 'cat'], 'playing', 'classic');
    const cat = sim.getFighterById(1);
    cat.x = x;
    const hp0 = cat.hp;
    throwOrb(sim, 'fused', 0, getCourtBounds(sim.getState()).minZ + SUN_FUSED_ORB_RADIUS + 0.1);
    for (let i = 0; i < 75; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    return (hp0 - cat.hp) / SUN_FUSED_SHRAPNEL_DAMAGE;
  });
  // (how many at each spot depends on the fan's spread)
  assert.ok(rebound.every((hits) => Number.isInteger(hits) && hits >= 1 && hits <= SUN_FUSED_SHRAPNEL_COUNT), `Back-wall rebound: whole chunks (${rebound.join(', ')})`);
  assert.ok(rebound[1] > rebound[0], `...more of them in the middle of the fan than at its edge (${rebound.join(', ')})`);
  // 15d. Off every surface its chunks fly exactly as a Burnt Solar Orb's (a guard: the second one in its way, as it breaks
  // through the first)
  const surfaces: Record<string, (sim: GameSimulation, origin: SunOrbOrigin) => void> = {
    fighter: (sim, origin) => throwOrb(sim, origin, 0, sim.getFighterById(1).z + 0.8),
    back_wall: (sim, origin) => throwOrb(sim, origin, 1, getCourtBounds(sim.getState()).minZ + 0.6),
    side_wall: (sim, origin) => throwOrb(sim, origin, getCourtBounds(sim.getState()).maxX - SUN_COUNTER_ORB_RADIUS - 0.05, 0, ORB_SPEED * 0.5, -ORB_SPEED * 0.866),
    bone_wall: (sim, origin) => {
      assert.ok(sim.summonBoneWall(sim.getFighterById(1)));
      const wall = sim.getState().boneWalls.find((w) => w.active)!;
      throwOrb(sim, origin, 0, wall.z + wall.halfDepth + SUN_COUNTER_ORB_RADIUS + 0.1).fusedGuardPierced = origin === 'fused';
    },
    eyeball: (sim, origin) => {
      assert.ok(sim.summonWinion(sim.getFighterById(1)));
      const winion = sim.getState().winions.find((w) => w.active)!;
      winion.attackTimer = 1e6;
      winion.x = 0;
      throwOrb(sim, origin, 0, winion.z + 1).fusedGuardPierced = origin === 'fused';
    },
  };
  for (const [surface, launch] of Object.entries(surfaces)) {
    const foe = surface === 'bone_wall' ? 'skelly_belly' : surface === 'eyeball' ? 'witch' : 'cat';
    const chunksOff = (origin: SunOrbOrigin) => {
      const sim = new GameSimulation(['sun', foe], { seed: 84 });
      sim.reset(['sun', foe], 'playing', 'classic');
      sim.getFighterById(1).x = 0;
      launch(sim, origin);
      for (let i = 0; i < 20 && shrapnelOf(sim).length === 0; i++) sim.stepWithInputs([IDLE, IDLE], dt);
      return shrapnelOf(sim);
    };
    const path = (p: Projectile) => [p.vx, p.vz, p.radius, p.shrapnelRemainingRange, p.shrapnelImmuneSlot];
    const fused = chunksOff('fused');
    const burnt = chunksOff('solar_wind_w');
    assert.equal(fused.length, SUN_FUSED_SHRAPNEL_COUNT, `${surface}: fused shatters into ${SUN_FUSED_SHRAPNEL_COUNT} chunks`);
    assert.equal(burnt.length, SUN_BURNT_SHRAPNEL_COUNT, `${surface}: burnt shatters into ${SUN_BURNT_SHRAPNEL_COUNT} chunks`);
    // Center chunk (index 2 of 5 vs index 1 of 3) shares the exact same path, speed, range, and immunity
    assert.deepEqual(path(fused[2]), path(burnt[1]), `${surface}: center chunk matches Burnt Solar Orb`);
    assert.ok(Math.hypot(fused[2].x - burnt[1].x, fused[2].z - burnt[1].z) <= FUSED_REACH, `${surface}: ...from where the bigger orb touches it`);
    assert.ok(fused.every((c) => c.damage === SUN_FUSED_SHRAPNEL_DAMAGE), `${surface}: chunks deal a Fused Orb's damage`);
  }
  // 15e. Sent back by a Flick or an Aegis: the orb whole, then its chunks, all the reflector's; and a lone chunk too
  for (const hero of ['hentopius', 'gods_knight'] as const) {
    const guard = () => {
      const sim = new GameSimulation(['sun', hero], { seed: 85 });
      sim.reset(['sun', hero], 'playing', 'classic');
      const [sun, def] = [sim.getFighterById(0), sim.getFighterById(1)];
      sun.x = 0;
      def.x = 0;
      if (hero === 'hentopius') sim.spawnFlick(def);
      else sim.spawnDivineAegis(def);
      return { sim, sun, def };
    };
    const { sim, sun, def } = guard();
    const orb = throwOrb(sim, 'fused', 0, def.z + 1.1);
    for (let i = 0; i < 15 && orb.ownerTeam === 0; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(orb.ownerTeam, 1, `${hero}: sends the Fused Orb back`);
    assert.equal(orb.damage, SUN_FUSED_ORB_DAMAGE, `${hero}: at its damage`);
    assert.equal(shrapnelOf(sim).length, 0, `${hero}: whole`);
    const hp0 = sun.hp;
    Object.assign(orb, { x: 0, z: getCourtBounds(sim.getState()).maxZ - orb.radius - 0.08, vx: 0, vz: ORB_SPEED });
    let seen = 0;
    for (let i = 0; i < 90; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      const chunks = shrapnelOf(sim);
      seen = Math.max(seen, chunks.length);
      assert.ok(chunks.every((c) => c.ownerTeam === 1 && c.skillSlot === 'w' && c.damage === SUN_FUSED_SHRAPNEL_DAMAGE), `${hero}: its chunks are the reflector's`);
    }
    assert.equal(seen, SUN_FUSED_SHRAPNEL_COUNT, `${hero}: it shatters on Sun's back wall`);
    const onSun = (hp0 - sun.hp) / SUN_FUSED_SHRAPNEL_DAMAGE;
    assert.ok(Number.isInteger(onSun) && onSun >= 1 && onSun <= SUN_FUSED_SHRAPNEL_COUNT, `${hero}: onto Sun himself (${onSun} chunks)`);

    const lone = guard();
    const chunk = lone.sim.spawnProjectile(lone.sun, {
      visualType: 'sun_fused_shrapnel',
      skillSlot: 'w',
      damage: SUN_FUSED_SHRAPNEL_DAMAGE,
      radius: SUN_BURNT_SHRAPNEL_RADIUS,
      speed: SUN_BURNT_SHRAPNEL_SPEED,
      vx: 0,
      vz: -SUN_BURNT_SHRAPNEL_SPEED,
      spawnX: 0,
      spawnZ: lone.def.z + 1.1,
      swapHand: false,
      playThrowAnim: false,
      isBurntShrapnel: true,
      shrapnelRemainingRange: 0.6,
    });
    for (let i = 0; i < 15 && chunk.ownerTeam === 0; i++) lone.sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(chunk.ownerTeam, 1, `${hero}: sends a Fused Orb's chunk back`);
    assert.equal(chunk.damage, SUN_FUSED_SHRAPNEL_DAMAGE, `${hero}: at its damage`);
  }
  return `Fused Orb ${SUN_FUSED_ORB_DAMAGE} dmg + ${SUN_FUSED_SHRAPNEL_COUNT}x${SUN_FUSED_SHRAPNEL_DAMAGE} shrapnel @ ${SUN_FUSED_SHRAPNEL_SPREAD_DEG}° (immunity, Ink, every surface, reflect flip)`;
}

/** 16. What the AIs read of Fused Orbs: on the ring, whipping round it, in flight, and about to shatter */
function verifyFusedOrbAiReads(): string {
  const dt = SIMULATION_STEP_SEC;
  assert.equal(sunCounterOrbDamage('fused'), SUN_FUSED_ORB_DAMAGE);
  assert.equal(sunCounterOrbDamage('solar_wind_w'), SUN_BURNT_ORB_DAMAGE);
  assert.equal(sunCounterOrbDamage('sunray_q'), SUN_SUNRAY_ORB_DAMAGE);

  // The next orb to fire: by kind before the place on the ring or its age
  const orbs: SunOrbOrigin[] = ['sunray_q', 'solar_wind_w', 'fused'];
  for (let turn = 0; turn < 12; turn++) {
    const angle = (turn / 12) * TWO_PI;
    for (const facingZ of [-1, 1] as const) {
      for (let left = orbs.length; left > 0; left--) {
        const next = sunNextCounterOrbIndex(angle, orbs.slice(0, left), [0, 1, 2], facingZ);
        assert.equal(next.index, left - 1, `${orbs[left - 1]} is next of [${orbs.slice(0, left).join(', ')}]`);
      }
    }
  }

  // In flight and still on the ring's whip: the splash is traced with its own damage, on a Burnt orb's paths
  const splash = (origin: SunOrbOrigin, launching: boolean) => {
    const sim = new GameSimulation(['sun', 'witch'], { seed: 120 });
    sim.reset(['sun', 'witch'], 'playing', 'classic');
    const sun = sim.getFighterById(0);
    const witch = sim.getFighterById(1);
    sun.x = 0;
    witch.x = 0;
    if (launching) {
      setRing(sun, [origin, 'sunray_q']);
      sun.sunOrbs = origin === 'sunray_q' ? ['sunray_q'] : sun.sunOrbs;
      sun.sunOrbCount = sun.sunOrbs.length;
      sun.sunWindArmed = true;
      const ball = sim.spawnProjectile(witch, { visualType: 'witch_hex', offsetX: 0 });
      ball.x = sun.x;
      ball.z = sun.z - SOLAR_WIND_RADIUS + 0.4;
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.getState().projectiles.length = 0;
      assert.equal(sim.getState().sunOrbLaunches.length, 1);
      const read = enemyPeelingCounterOrbs(sim.getState(), 1);
      assert.equal(read.origin, origin, 'The whipping orb is read for what it is');
      assert.equal(enemySlingshotOrbLane(witch, read, 0).cost, sunCounterOrbDamage(origin), '...and what it costs');
    } else throwOrb(sim, origin, 0, witch.z - 0.65);
    return predictedBurntOrbSplash(sim.getState(), 1).map((r) => ({
      damage: r.proj.damage,
      visual: r.proj.visualType,
      velocity: [r.proj.vx, r.proj.vz],
      from: [r.proj.x, r.proj.z],
      tta: r.tta,
    }));
  };
  for (const launching of [false, true]) {
    const fused = splash('fused', launching);
    const burnt = splash('solar_wind_w', launching);
    assert.equal(fused.length, SUN_FUSED_SHRAPNEL_COUNT, 'Fused Orb predicts 5 chunks');
    assert.equal(burnt.length, SUN_BURNT_SHRAPNEL_COUNT, 'Burnt Orb predicts 3 chunks');
    assert.ok(fused.every((c) => c.damage === SUN_FUSED_SHRAPNEL_DAMAGE && c.visual === 'sun_fused_shrapnel'));
    assert.ok(burnt.every((c) => c.damage === SUN_BURNT_SHRAPNEL_DAMAGE && c.visual === 'sun_burnt_shrapnel'));
    // Center chunk (index 2 of 5 vs index 1 of 3) shares the exact same path
    assert.deepEqual(fused[2].velocity, burnt[1].velocity, 'Center chunk shares Burnt Orb path');
    assert.ok(Math.hypot(fused[2].from[0] - burnt[1].from[0], fused[2].from[1] - burnt[1].from[1]) <= FUSED_REACH, '...from where the bigger orb shatters');
    assert.ok(Math.abs(fused[2].tta - burnt[1].tta) <= 0.1, '...at about the same time');
    assert.equal(splash('sunray_q', launching).length, 0, 'A Sunray orb does not');
  }

  // Its chunks are kept out of by what they deal, and for as long as they are still beside us past our line
  assert.ok(
    Math.abs(shrapnelDodgeCost(SUN_FUSED_SHRAPNEL_DAMAGE) / shrapnelDodgeCost(SUN_BURNT_SHRAPNEL_DAMAGE) - SUN_FUSED_SHRAPNEL_DAMAGE / SUN_BURNT_SHRAPNEL_DAMAGE) < 1e-9,
    'A chunk is worth dodging by its damage',
  );
  const passing = { isBurntShrapnel: true, vx: 0, vz: SUN_BURNT_SHRAPNEL_SPEED, z: 0.4, radius: SUN_BURNT_SHRAPNEL_RADIUS } as Projectile;
  assert.equal(shrapnelCanReachLine(passing, 0, FIGHTER_RADIUS), true, 'A chunk just past our line still overlaps us');
  assert.equal(shrapnelCanReachLine({ ...passing, z: SUN_BURNT_SHRAPNEL_RADIUS + FIGHTER_RADIUS + 0.1 }, 0, FIGHTER_RADIUS), false, '...until it has cleared us');

  // One Bone Wall is no cover from a Fused Orb still whole, but it is once the orb has broken through a guard
  {
    const s = new GameSimulation(['sun', 'skelly_belly'], { seed: 124 });
    s.reset(['sun', 'skelly_belly'], 'playing', 'classic');
    assert.ok(s.summonBoneWall(s.getFighterById(1)));
    const wall = s.getState().boneWalls.find((w) => w.active)!;
    const covered = (origin: SunOrbOrigin, pierced: boolean) => {
      const orb = throwOrb(s, origin, wall.x, 0);
      orb.fusedGuardPierced = pierced;
      return boneWallGuarded(s.getState(), 1, [orb]).has(orb);
    };
    assert.deepEqual([covered('fused', false), covered('fused', true), covered('solar_wind_w', false)], [false, true, true], 'Cover behind one Bone Wall');
  }

  // On foot, from the middle of the court, the teacher clears the orb and its whole fan, and does not stroll back into it
  for (const origin of ['fused', 'solar_wind_w'] as const) {
    for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) {
      const s = new GameSimulation(['sun', 'witch'], { seed: 123 });
      s.reset(['sun', 'witch'], 'playing', 'classic');
      const foe = s.getFighterById(1);
      foe.x = x;
      throwOrb(s, origin, x, 3.5);
      let chunks = 0;
      for (let i = 0; i < 110; i++) {
        s.stepWithInputs([IDLE, { ...computeTeacherAiInput(s.getState(), 1), q: false, w: false, ult: false }], dt);
        chunks = Math.max(chunks, shrapnelOf(s).length);
      }
      assert.equal(chunks, origin === 'fused' ? SUN_FUSED_SHRAPNEL_COUNT : SUN_BURNT_SHRAPNEL_COUNT, 'The orb shattered behind him');
      assert.equal(foe.hp, foe.maxHp, `The teacher walks clear of a '${origin}' orb thrown at x = ${x} and of its fan`);
    }
  }

  // A full ring still has a use for one more orb of the other kind, as it fuses: Sun waits for it, and his wind is worth starving
  const sim = new GameSimulation(['sun', 'cat'], { seed: 121 });
  sim.reset(['sun', 'cat'], 'playing', 'classic');
  const sun = sim.getFighterById(0);
  sun.sunrayTimer = 1;
  sun.qCooldown = 0.1;
  sun.sunWindArmed = true;
  sun.sunWindTimer = 1;
  for (const [ring, sunrayFuses, burntFuses] of [
    [fullRing([], 'solar_wind_w'), true, false],
    [fullRing([], 'sunray_q'), false, true],
    [fullRing([], 'fused'), false, false],
  ] as const) {
    setRing(sun, ring);
    assert.equal(sunShouldHoldForOrb(sun, true), sunrayFuses, `Hold Sunray for one more orb on [${ring.join(', ')}]`);
    assert.equal(enemySunWindFeedsOrbs(sun), burntFuses, `A burned shot feeds [${ring.join(', ')}] during Sunray`);
  }

  // The trained nets see it through the same inputs, as many as before, none of them out of the range they know
  assert.equal(OBS_SIZE, 430, 'OBS_SIZE unchanged: the trained weights still load');
  const seen = (origin: SunOrbOrigin) => {
    const s = new GameSimulation(['sun', 'witch'], { seed: 122 });
    s.reset(['sun', 'witch'], 'playing', 'classic');
    s.getFighterById(1).x = 0;
    throwOrb(s, origin, 0, 0);
    return [...buildObservation(s.getState(), 1, captureWorld(s.getState(), 1, null))];
  };
  const [fused, burnt] = [seen('fused'), seen('solar_wind_w')];
  const differs = fused.flatMap((v, k) => (v === burnt[k] ? [] : [k]));
  assert.ok(fused.every(Number.isFinite));
  // (its bigger fan fills more of the ball slots they see, 24 inputs each)
  const slotsSeen = (chunks: number) => Math.min(THREAT_SLOTS, 1 + chunks);
  const moreSlots = slotsSeen(SUN_FUSED_SHRAPNEL_COUNT) - slotsSeen(SUN_BURNT_SHRAPNEL_COUNT);
  assert.ok(differs.length > 0 && differs.length <= 26 + 24 * moreSlots, `Only its damage, its size, its fan and what follows from them reads differently from a Burnt orb (${differs.length} inputs)`);
  return 'AI reads Fused Orbs (damage, splash, next in line, full-ring fusions, 430 inputs)';
}

/** E during Sunray is a defensive toggle, even with a network trained before the cooldown change. */
export function verifySunrayCancelAi(): void {
  assert.equal(SUNRAY_RAGE_MELT_DPS, SUNRAY_TICK_DAMAGE / SUNRAY_TICK_SEC, 'Flat beam DPS');
  assert.equal(OBS_SIZE, 430);
  const sim = new GameSimulation(['sun', 'cat'], { seed: 50 });
  sim.reset(['sun', 'cat'], 'playing', 'classic');
  const sun = sim.getFighterById(0);
  const cat = sim.getFighterById(1);
  sun.x = -3.8;
  cat.x = 4.2;
  sun.ultCooldown = 0;
  sim.stepWithInputs([CAST_E, IDLE], SIMULATION_STEP_SEC);
  for (let i = 0; i < Math.ceil(SUNRAY_CANCEL_DELAY_SEC / SIMULATION_STEP_SEC); i++) {
    sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
  }
  assert.ok(sim.getState().fightersHud[0].sunrayCanCancel);
  // Force contradictory network preferences to check both sides of the decision.
  const net = netFromFlat(new Float32Array(policyParameterCount()));
  net.b2[OUT_ULT] = 1;
  assert.ok(sun.ultCooldown > 0);
  sun.qCooldown = 0.8;
  assert.equal(computeTeacherAiInput(sim.getState(), 0).ult, false, 'No threat, keep charging');
  assert.equal(runPolicy(sim.getState(), 0, net, null).ult, false, 'Ignore a non-defensive E press');
  const incoming = sim.spawnStandardAttack(cat);
  incoming.x = sun.x;
  incoming.z = sun.z - incoming.vz * 0.4;
  incoming.damage = 5;
  sun.qCooldown = 0.1;
  assert.equal(computeTeacherAiInput(sim.getState(), 0).ult, false, 'Hold a soft cancel for an imminent orb');
  sun.qCooldown = 0.8;
  net.b2[OUT_ULT] = -1;
  assert.equal(computeTeacherAiInput(sim.getState(), 0).ult, true, 'Cancel to dodge while missing');
  assert.equal(runPolicy(sim.getState(), 0, net, null).ult, true, 'A cooling E can still release the root');
}

/**
 * Sun Solar Wind burn-orbs, True Slingshot straight-ahead release, Skelly Belly burned-skeleton
 * ascension / steering / Bone Wall absorption & AI tactical verification.
 */
export function verifySunCounterOrbs(): string {
  const dt = SIMULATION_STEP_SEC;
  const report: string[] = [];

  const channelTicks = Math.ceil(SUNRAY_DURATION_SEC / dt);
  const finishBeam = (sim: GameSimulation, sun: FighterState) => {
    for (let i = 0; i < channelTicks + 1 && sun.sunrayTimer > 0; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sun.sunrayTimer, 0, 'Sunray ended naturally');
  };

  // 0. Core constants check
  assert.ok(Number.isInteger(SUN_COUNTER_ORB_MAX) && SUN_COUNTER_ORB_MAX >= 3, 'Sun orbiting counter-orb cap holds at least one orb of each kind');
  assert.ok(SUNRAY_STEER_SPEED > 0, 'Sunray can be steered');
  assert.equal(SUN_COUNTER_ORB_SIZE_MULT, 0.8, 'Sunray and Burnt counter-orbs are 0.8x size');
  assert.equal(sunCounterOrbRadius('fused'), STANDARD_ATTACK_RADIUS * SUN_FUSED_ORB_SIZE_MULT, 'Fused Orb radius scales with its multiplier');
  assert.equal(SUN_SUNRAY_ORB_DAMAGE, 12, 'Sunray counter-orbs deal 12 direct dmg');
  assert.equal(SUN_BURNT_ORB_DAMAGE, 8, 'Burnt Solar Orbs deal 8 impact dmg');
  assert.ok(SUN_FUSED_ORB_DAMAGE > Math.max(SUN_SUNRAY_ORB_DAMAGE, SUN_BURNT_ORB_DAMAGE), 'Fusion increases direct damage');
  assert.equal(SUN_FUSED_SHRAPNEL_COUNT, 5, 'Fused Orb shatters into 5 shrapnel chunks');
  assert.ok(SUN_FUSED_SHRAPNEL_SPREAD_DEG >= SUN_BURNT_SHRAPNEL_SPREAD_DEG, 'A Fused Orb sprays at least as wide as a Burnt one');
  assert.equal(SUN_FUSED_SHRAPNEL_DAMAGE, 3, 'Each Fused Orb shrapnel chunk deals 3 dmg');
  assert.equal(SUN_BURNT_SHRAPNEL_COUNT, 3, 'Burnt Solar Orb shatters into 3 shrapnel chunks');
  assert.equal(SUN_BURNT_SHRAPNEL_DAMAGE, 2, 'Each shrapnel chunk deals 2 dmg');
  assert.equal(SUN_BURNT_SHRAPNEL_SPREAD_DEG, 12, 'Shrapnel spread is -12/0/+12 deg');
  assert.ok(SUN_BURNT_SHRAPNEL_RADIUS >= 0.16 && SUN_BURNT_SHRAPNEL_RADIUS <= 0.2, 'Shrapnel radius in [0.16, 0.20]');
  assert.ok(SUN_BURNT_SHRAPNEL_SPEED >= 4.0 && SUN_BURNT_SHRAPNEL_SPEED <= 7.5, 'Shrapnel speed in [4.0, 7.5]');
  assert.ok(SUN_BURNT_SHRAPNEL_RANGE >= 2.5 && SUN_BURNT_SHRAPNEL_RANGE <= 3.0, 'Shrapnel range in [2.5, 3.0]');
  assert.ok(SUN_COUNTER_ORB_SPEED_MULT > 1, 'Sun counter-orbs fly faster than a Solar Orb');
  assert.ok(Math.abs(SKELLY_DIRECT_HIT_LATERAL_HOP - 0.7) < 1e-6, 'Skelly direct-hit lateral hop is 0.7');
  assert.ok(
    SUN_COUNTER_ORB_MAX_CURVE_DEG >= 25 && SUN_COUNTER_ORB_MAX_CURVE_DEG <= 30,
    `Curveball max bend ${SUN_COUNTER_ORB_MAX_CURVE_DEG} deg in [25, 30]`,
  );
  assert.ok(
    SUN_COUNTER_ORB_CURVE_DURATION_SEC >= 0.3 && SUN_COUNTER_ORB_CURVE_DURATION_SEC <= 0.4,
    `Curveball window ${SUN_COUNTER_ORB_CURVE_DURATION_SEC}s in [0.30, 0.40]`,
  );
  assert.equal(SKELETON_MAX_CHARGE_DEG, 24, 'SKELETON_MAX_CHARGE_DEG reverted to 24');
  assert.equal(SKELETON_TURN_RAD_PER_SEC, 0.22, 'SKELETON_TURN_RAD_PER_SEC reverted to 0.22');
  assert.equal(SKELETON_SPEED, 4.0, 'SKELETON_SPEED increased to 4.0');
  assert.ok(REQUIEM_SKELETON_SPEED_MULT > 1, 'Requiem speeds up skeletons');
  assert.ok(Number.isInteger(BONE_WALL_MAX_HITS) && BONE_WALL_MAX_HITS > 0, 'Bone Wall has a positive hit count');
  assert.equal(BONE_WALL_BREAK_SPAWN_SKELETONS, 1, 'Early Bone Wall break spawns 1 skeleton');
  assert.equal(BONE_WALL_EXPIRE_SPAWN_SKELETONS, 2, 'Natural Bone Wall expiration spawns 2 skeletons');
  assert.equal(HELLFIRE_BASE_SIZE_MULT, 0.9, 'Hellfire base size nerfed to 0.90x');
  assert.equal(SIPHON_ATTACK_SIZE_PER_STACK, 0.03, 'Soul Siphon grants +3% attack size per stack');
  assert.equal(HELLFIRE_TICK_DAMAGE, 5, 'Hellfire tick damage unchanged (5)');
  assert.equal(HELLFIRE_TICK_SEC, 0.25, 'Hellfire tick interval unchanged (0.25s)');

  // 1. Auto & Classic share identical Sunray charging ('sunray_q'), cap, CD preserved, straight Q
  for (const mode of ['classic', 'standard'] as const) {
    const sim = new GameSimulation(['sun', 'cat'], { seed: 41 });
    sim.reset(['sun', 'cat'], 'playing', mode);
    const sun = sim.getFighterById(0);
    const enemy = sim.getFighterById(1);
    sun.x = -3;
    enemy.x = 3;
    enemy.maxHp = 500;
    enemy.hp = 500;
    sun.ultCooldown = 0;
    sun.qCooldown = 0;
    sun.attackTimer = 0;

    // Standard Q shot travels strictly straight ahead down forward axis (vx === 0)
    if (mode === 'classic') {
      sim.stepWithInputs([CAST_Q, IDLE], dt);
      const qBall = sim.getState().projectiles.find((p) => p.ownerTeam === 0);
      assert.ok(qBall, 'Classic Q spawns Solar Orb');
      assert.equal(qBall.vx, 0, 'Standard Q Solar Orb travels strictly straight ahead (vx === 0)');
      assert.equal(qBall.radius, STANDARD_ATTACK_RADIUS, 'Manual Q Solar Orb keeps 1.0x radius');
      assert.equal(qBall.damage, STANDARD_ATTACK_DAMAGE, 'Manual Q Solar Orb keeps regular damage');
      assert.ok(Math.abs(Math.abs(qBall.vz) - STANDARD_ATTACK_SPEED) < 1e-6, 'Manual Q Solar Orb keeps 1.0x speed');
      assert.equal(qBall.visualType, 'sun_orb', 'Manual Q uses regular golden sun_orb visual');
      assert.ok(qBall.vz < 0, 'Team 0 Solar Orb flies toward -Z');
      sim.getState().projectiles.length = 0;
      sun.qCooldown = 0;
      sun.throwLockout = 0;
    }

    sim.stepWithInputs([CAST_E, IDLE], dt);
    assert.ok(sun.sunrayTimer > 0, `${mode}: Sunray started`);
    assert.equal(sun.sunOrbCount, 1, `${mode}: immediate orb #1 spawned when Q ready on Sunray entry`);
    assert.deepEqual(sun.sunOrbs, ['sunray_q'], `${mode}: Sunray orb tagged 'sunray_q'`);
    const cdAfterCast = mode === 'classic' ? sun.qCooldown : sun.attackTimer;
    assert.ok(Math.abs(cdAfterCast - STANDARD_ATTACK_COOLDOWN_SEC) < 1e-6, `${mode}: Q put on normal cooldown (${cdAfterCast})`);
    assert.equal(sim.getState().projectiles.length, 0, `${mode}: no simultaneous manual Q ball thrown on Sunray start`);

    // The cast is the first channel tick. Q must recharge before the channel ends.
    finishBeam(sim, sun);
    const qTicks = Math.max(1, Math.ceil((STANDARD_ATTACK_COOLDOWN_SEC - 1e-6) / dt));
    const charges = Math.min(SUN_COUNTER_ORB_MAX, Math.ceil(channelTicks / qTicks));
    assert.equal(sun.sunOrbCount, charges, 'Charge count follows the channel and Q cooldown');
    assert.equal(sun.sunOrbs.every((o) => o === 'sunray_q'), true, `${mode}: all Sunray orbs tagged 'sunray_q'`);
    assert.equal(sim.getState().fightersHud[0].sunOrbsArmed, true, `${mode}: orbs armed after Sunray`);

    // Cancel mid-cooldown -> remaining Q cooldown preserved naturally (no free reset). From an empty ring: on a full
    // one Q charges nothing, so it stays ready
    setRing(sun, []);
    sun.ultCooldown = 0;
    sun.qCooldown = 0;
    sun.attackTimer = 0;
    sim.stepWithInputs([CAST_E, IDLE], dt);
    const cancelAt = Math.max(Math.ceil(SUNRAY_CANCEL_DELAY_SEC / dt), Math.round(1.5 * qTicks));
    for (let i = 0; i < cancelAt; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    const remaining = mode === 'classic' ? sun.qCooldown : sun.attackTimer;
    assert.ok(remaining > dt, 'Cancel while Q is still charging');
    sim.stepWithInputs([CAST_E, IDLE], dt);
    assert.equal(sun.sunrayTimer, 0, 'Sunray cancelled');
    const remCd = mode === 'classic' ? sun.qCooldown : sun.attackTimer;
    assert.ok(Math.abs(remCd - (remaining - dt)) < 1e-6, 'Q keeps counting down through the cancel');

    // Fill up to the cap and confirm it is never exceeded
    sun.sunOrbs = Array.from({ length: SUN_COUNTER_ORB_MAX - 2 }, () => 'sunray_q');
    sun.sunOrbCount = SUN_COUNTER_ORB_MAX - 2;
    sun.ultCooldown = 0;
    sun.qCooldown = 0;
    sun.attackTimer = 0;
    sim.stepWithInputs([CAST_E, IDLE], dt);
    finishBeam(sim, sun);
    assert.equal(sun.sunOrbCount, SUN_COUNTER_ORB_MAX, `${mode}: capped strictly at ${SUN_COUNTER_ORB_MAX}`);
    assert.equal(sun.sunOrbs.length, SUN_COUNTER_ORB_MAX, `${mode}: sunOrbs array length matches cap ${SUN_COUNTER_ORB_MAX}`);
  }
  report.push(`Auto & Classic charging/cap=${SUN_COUNTER_ORB_MAX}/straight-Q`);

  // 2. True Slingshot Release geometry: 9 o'clock CW / 3 o'clock CCW mirrored per team, next-in-line selection,
  //    <=0.15s catch-up spin (zero hitbox), strictly straight-ahead launch along shoulder lane, clamped bounds
  {
    // Verify pure geometry for both teams and both spin directions
    assert.equal(sunReleaseShoulderAngle(-1, 1), Math.PI, 'Team 0 CW release shoulder = 9 o-clock (PI)');
    assert.equal(sunReleaseShoulderOffsetX(-1, 1), -SUN_COUNTER_ORB_RING_RADIUS, 'Team 0 CW shoulder = Sun.x - R');
    assert.equal(sunReleaseShoulderAngle(-1, -1), 0, 'Team 0 CCW release shoulder = 3 o-clock (0)');
    assert.equal(sunReleaseShoulderOffsetX(-1, -1), SUN_COUNTER_ORB_RING_RADIUS, 'Team 0 CCW shoulder = Sun.x + R');
    assert.equal(sunReleaseShoulderAngle(1, 1), 0, 'Team 1 CW release shoulder = 9 o-clock relative to +Z (0)');
    assert.equal(sunReleaseShoulderOffsetX(1, 1), SUN_COUNTER_ORB_RING_RADIUS, 'Team 1 CW shoulder = Sun.x + R');
    assert.equal(sunReleaseShoulderAngle(1, -1), Math.PI, 'Team 1 CCW release shoulder = 3 o-clock relative to +Z (PI)');
    assert.equal(sunReleaseShoulderOffsetX(1, -1), -SUN_COUNTER_ORB_RING_RADIUS, 'Team 1 CCW shoulder = Sun.x - R');

    // Next-in-line selection along CW spin (6->7->8->9) among orbs of one kind: the one at 0.25*PI (4:30) has
    // 0.75*PI to go to PI (9 o'clock), the one a place further round is nearer, the one a place past PI goes all the way round
    const place = (2 * Math.PI) / SUN_COUNTER_ORB_MAX;
    const pick = sunNextCounterOrbIndex(0.25 * Math.PI, ['sunray_q', 'sunray_q'], [0, 1], -1, 1);
    assert.equal(pick.index, 1, 'Selects orb next approaching release shoulder along CW spin');
    assert.ok(Math.abs(pick.sweepAngle - (0.75 * Math.PI - place)) < 1e-6, 'Exact forward CW sweep angle to 9 o-clock');
    const past = sunNextCounterOrbIndex(Math.PI, ['sunray_q', 'sunray_q'], [1, SUN_COUNTER_ORB_MAX - 1], -1, 1);
    assert.equal(past.index, 1, 'An orb just past the release shoulder goes last');
    assert.equal(sunNextCounterOrbIndex(0, [], [], -1, 1).index, -1, 'No orb, nothing to launch');
    assert.ok(sunCounterOrbCatchupDuration(Math.PI * 1.99) <= SUN_COUNTER_ORB_PEEL_SEC + 1e-9, 'Catch-up spin capped at 0.15s');

    // Live simulation: team 0 Sun triggers Burnt Solar Orb ('solar_wind_w') while enemy sits at +2.5 ->
    // launches straight off shoulder tangent (vx === 0), bends on a fixed curveball arc toward launch-captured
    // enemy X (capped at +-28 deg), then locks velocity vector straight for closing stretch (no late homing!)
    const sim = new GameSimulation(['sun', 'witch'], { seed: 42 });
    sim.reset(['sun', 'witch'], 'playing', 'classic');
    const sun = sim.getFighterById(0);
    const witch = sim.getFighterById(1);
    sun.x = 0;
    witch.x = 2.5;
    sun.sunOrbs = ['sunray_q', 'solar_wind_w'];
    sun.sunOrbCount = 2;
    // Orb 0 at 1.8*PI, orb 1 ('solar_wind_w') across the ring from it, right behind 9 o'clock -> orb 1 goes FIRST!
    sun.sunOrbAngle = 1.8 * Math.PI;
    sun.sunWindArmed = true;
    sun.sunWindTimer = 0;

    const triggerBall = sim.spawnProjectile(witch, { visualType: 'witch_hex', offsetX: 0 });
    triggerBall.x = sun.x;
    triggerBall.z = sun.z - SOLAR_WIND_RADIUS + 0.4;
    sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sun.sunOrbCount, 1, '1 orb popped from ring');
    assert.deepEqual(sun.sunOrbs, ['sunray_q'], 'Orb 1 (solar_wind_w, closest approaching shoulder) picked before orb 0');
    assert.equal(sim.getState().sunOrbLaunches.length, 1, 'At most 1 orb in catch-up spin');
    const launch = sim.getState().sunOrbLaunches[0];
    assert.equal(launch.origin, 'solar_wind_w', 'Launch preserves picked orb origin');
    assert.ok(launch.duration <= SUN_COUNTER_ORB_PEEL_SEC + 1e-9, `Catch-up spin <= 0.15s (${launch.duration})`);
    assert.equal(sim.getState().projectiles.some((p) => p.isCounterOrb), false, 'No active hitbox during catch-up spin');

    // Advance until release
    let firedOrb: Projectile | null = null;
    for (let i = 0; i < 15; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      firedOrb = sim.getState().projectiles.find((p) => p.isCounterOrb) ?? null;
      if (firedOrb) break;
    }
    assert.ok(firedOrb, 'Slingshot counter-orb released after catch-up spin');
    const expectedShoulder = sunReleaseShoulderSpot(sun, getCourtBounds(sim.getState()), SUN_COUNTER_ORB_SPIN_DIR);
    // Note: updateSunOrbLaunches runs before updateProjectiles on the release tick, so after 1 step (dt = 1/60s)
    // the orb has advanced 1 tick along its curve starting from exact (expectedShoulder.x, vx = 0).
    assert.ok(
      Math.abs(firedOrb.x - expectedShoulder.x) < 0.01,
      `Released from release shoulder x=${expectedShoulder.x} (1-tick pos ${firedOrb.x.toFixed(5)})`,
    );
    const tick1Angle = Math.atan2(firedOrb.vx, Math.abs(firedOrb.vz));
    const expectedTick1Angle = (firedOrb.curveRate ?? 0) * dt;
    assert.ok(
      Math.abs(tick1Angle - expectedTick1Angle) < 1e-3,
      `Launched straight off 0-deg tangent (1-tick bend ${tick1Angle.toFixed(5)} vs ${expectedTick1Angle.toFixed(5)} rad)`,
    );
    assert.ok((firedOrb.curveRate ?? 0) > 0, 'Fixed curveball bends inward toward enemy at +2.5');
    assert.ok((firedOrb.curveRemaining ?? 0) > 0.25 && (firedOrb.curveRemaining ?? 0) <= SUN_COUNTER_ORB_CURVE_DURATION_SEC + 1e-6, 'Curve window in range');
    const expectedSpeed = STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT;
    assert.ok(Math.abs(Math.hypot(firedOrb.vx, firedOrb.vz) - expectedSpeed) < 1e-4, `Launch speed follows SUN_COUNTER_ORB_SPEED_MULT (${Math.hypot(firedOrb.vx, firedOrb.vz)} vs ${expectedSpeed})`);
    assert.equal(firedOrb.damage, SUN_BURNT_ORB_DAMAGE, 'Burnt Solar Orb impact damage is 8');
    assert.ok(Math.abs(firedOrb.radius - SUN_COUNTER_ORB_RADIUS) < 1e-6, 'Unified counter-orb radius is 0.8x');
    assert.equal(firedOrb.counterOrbOrigin, 'solar_wind_w', 'Projectile tagged with counterOrbOrigin');
    assert.equal(firedOrb.visualType, 'sun_orb_burnt', "'solar_wind_w' counter-orb uses Burnt Solar Orb visual");
    assert.equal(firedOrb.skillSlot, 'w', "'solar_wind_w' counter-orb carries skillSlot 'w' for W attribution");

    // Verify AI trajectory predictor predicts the curved landing X accurately right from frame 0
    const predTta = ballArrivalSec(firedOrb, witch.z);
    const predX = ballXAfter(firedOrb, predTta, 1, getCourtBounds(sim.getState()).halfWidth);
    assert.ok(predX > expectedShoulder.x + 1.5, `AI ballXAfter predicts curved inward path (${predX.toFixed(2)} vs shoulder ${expectedShoulder.x.toFixed(2)})`);

    // Move enemy far to the opposite sideline (-3.5) mid-flight -> confirm curveball locks straight with NO late-flight homing!
    const orb: Projectile = firedOrb;
    let lockedVx: number | null = null;
    let lockedVz: number | null = null;
    for (let i = 0; i < 60 && sim.getState().projectiles.includes(orb); i++) {
      witch.x = -3.5;
      sim.stepWithInputs([IDLE, IDLE], dt);
      if ((orb.curveRemaining ?? 0) <= 1e-6) {
        if (lockedVx === null) {
          const vx0: number = orb.vx;
          const vz0: number = orb.vz;
          lockedVx = vx0;
          lockedVz = vz0;
          const bendDeg: number = (Math.abs(Math.atan2(vx0, Math.abs(vz0))) * 180) / Math.PI;
          assert.ok(bendDeg > 5 && bendDeg <= SUN_COUNTER_ORB_MAX_CURVE_DEG + 0.1, `Final curve bend ${bendDeg.toFixed(1)} deg capped within +-${SUN_COUNTER_ORB_MAX_CURVE_DEG}`);
        } else {
          assert.ok(Math.abs(orb.vx - lockedVx) < 1e-6, 'Velocity X stays strictly locked straight on closing stretch');
          assert.ok(Math.abs(orb.vz - lockedVz!) < 1e-6, 'Velocity Z stays strictly locked straight on closing stretch');
        }
      }
    }
    assert.ok(lockedVx !== null && lockedVx > 0, 'Curveball locked positive vx toward original +2.5 target despite enemy sprinting to -3.5');

    // Verify Sun hugging sideline wall on 0.7x Deathmatch clamps release shoulder cleanly inside court bounds
    // and that 'sunray_q' counter-orbs use their configured radius, damage and speed with the golden visual
    const dm = new GameSimulation(['sun', 'sun'], { seed: 44 });
    dm.reset(['sun', 'sun'], 'playing', 'classic', true);
    (dm.getState() as { timeRemaining: number }).timeRemaining = dt * 0.5;
    dm.stepWithInputs([IDLE, IDLE], dt);
    for (let i = 0; i < 200 && dm.getDeathmatchShrinkProgress() < 1; i++) dm.stepWithInputs([IDLE, IDLE], dt);
    const bounds = getCourtBounds(dm.getState());
    const s0 = dm.getFighterById(0);
    const s1 = dm.getFighterById(1);
    s0.x = bounds.playerMinX; // hugging left wall where Sun.x - R would exceed minX!
    s1.x = bounds.playerMinX;
    s0.sunOrbs = ['sunray_q', 'sunray_q'];
    s0.sunOrbCount = 2;
    s0.sunWindArmed = false;
    s1.ultCooldown = 0;
    // Direct enemy Sunray ticks respect 0.30s ICD -> at most 1 orb in catch-up spin at once
    dm.stepWithInputs([IDLE, CAST_E], dt);
    let maxConcurrentLaunches = 0;
    let verifiedClamped = 0;
    for (let i = 0; i < 55; i++) {
      dm.stepWithInputs([IDLE, IDLE], dt);
      maxConcurrentLaunches = Math.max(maxConcurrentLaunches, dm.getState().sunOrbLaunches.length);
      for (const p of dm.getState().projectiles) {
        if (p.isCounterOrb && p.ownerTeam === 0 && p.age <= dt + 1e-6) {
          assert.equal(p.skillSlot, 'q', "'sunray_q' counter-orb carries skillSlot 'q' for Q attribution");
          assert.equal(p.visualType, 'sun_orb', "'sunray_q' counter-orb uses golden sun_orb visual");
          assert.equal(p.damage, SUN_SUNRAY_ORB_DAMAGE, "'sunray_q' counter-orb deals 12 direct dmg");
          assert.ok(Math.abs(p.radius - SUN_COUNTER_ORB_RADIUS) < 1e-6, "'sunray_q' counter-orb has 0.8x radius");
          assert.ok(
            Math.abs(Math.hypot(p.vx, p.vz) - STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT) < 1e-4,
            "'sunray_q' counter-orb uses the configured speed",
          );
          assert.ok(
            p.x >= bounds.minX + p.radius - 1e-6 && p.x <= bounds.maxX - p.radius + 1e-6,
            `0.7x Deathmatch release shoulder x=${p.x} clamped inside [${bounds.minX + p.radius}, ${bounds.maxX - p.radius}]`,
          );
          verifiedClamped += 1;
        }
      }
    }
    assert.ok(maxConcurrentLaunches <= 1, '0.30s ICD keeps at most 1 orb in catch-up spin at once');
    assert.ok(verifiedClamped >= 1, 'Verified 0.7x Deathmatch sideline-clamped release shoulder');
  }
  report.push('fixed curveball slingshot + launch speed, damage and visuals + Deathmatch clamp');

  // 3. Solar Wind projectile burn creates 'solar_wind_w' orb (up to the cap), store-first (never self-triggers on burn),
  //    grazing bends & beam ticks create 0 orbs, and fires on NEXT intercept/hit
  {
    const sim = new GameSimulation(['sun', 'cat'], { seed: 45 });
    sim.reset(['sun', 'cat'], 'playing', 'classic');
    const sun = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    sun.x = 0;
    cat.x = 0;
    sun.sunWindArmed = true;
    sun.sunWindTimer = 0;

    // 3a. Grazing bend (enters Solar Wind far off-center, shrinks once without burning, exits) -> 0 orbs created
    const graze = sim.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    graze.x = sun.x + SOLAR_WIND_RADIUS - 0.15;
    graze.z = sun.z - 0.6;
    for (let i = 0; i < 40; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sun.sunOrbCount, 0, 'Grazing bend without burning creates 0 orbs');

    // 3b. Projectile that burns in Solar Wind -> +1 'solar_wind_w' orb, stored visibly (NOT self-triggered!)
    sim.getState().projectiles.length = 0;
    sun.sunWindArmed = true;
    sun.sunWindTimer = 2.5;
    const burnBall = sim.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    burnBall.x = sun.x;
    burnBall.z = sun.z - 2.2;
    burnBall.radius = (SOLAR_WIND_BURN_SIZE / SOLAR_WIND_SHRINK_MULT) * 0.99; // burns on 1st shrink step
    const shrinkTicks = Math.ceil(SOLAR_WIND_SHRINK_SEC / dt) + 2;
    for (let i = 0; i < shrinkTicks; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sun.sunOrbCount, 1, 'Projectile burn creates +1 orbiting orb');
    assert.deepEqual(sun.sunOrbs, ['solar_wind_w'], "Burn-created orb tagged 'solar_wind_w'");
    assert.equal(sim.getState().sunOrbLaunches.length, 0, 'Store first: burn event never self-triggers its own orb');
    assert.equal(sim.getState().projectiles.some((p) => p.isCounterOrb), false, 'No immediate launch on burn');

    // 3c. Next qualifying intercept fires that stored 'solar_wind_w' orb!
    sun.sunOrbIcdTimer = 0;
    const nextBall = sim.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    nextBall.x = sun.x;
    nextBall.z = sun.z - SOLAR_WIND_RADIUS + 0.4;
    sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sun.sunOrbCount, 0, 'Next intercept triggers the stored solar_wind_w orb');
    assert.equal(sim.getState().sunOrbLaunches.length, 1, 'Stored orb enters catch-up spin');
    assert.equal(sim.getState().sunOrbLaunches[0].origin, 'solar_wind_w', 'Fires with solar_wind_w origin');

    // 3d. Burn cap strictly respected
    sim.getState().projectiles.length = 0;
    sim.getState().sunOrbLaunches.length = 0;
    sun.sunOrbs = Array.from({ length: SUN_COUNTER_ORB_MAX }, () => 'solar_wind_w');
    sun.sunOrbCount = SUN_COUNTER_ORB_MAX;
    sun.sunWindArmed = true;
    sun.sunWindTimer = 2.5;
    sun.sunOrbIcdTimer = 1.0; // prevent firing during test
    const capBall = sim.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    capBall.x = sun.x;
    capBall.z = sun.z - 2.2;
    capBall.radius = (SOLAR_WIND_BURN_SIZE / SOLAR_WIND_SHRINK_MULT) * 0.99;
    for (let i = 0; i < shrinkTicks; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sun.sunOrbCount, SUN_COUNTER_ORB_MAX, 'Solar Wind burn respects the cap');
  }
  report.push(`Solar Wind burn creation/store-first/cap=${SUN_COUNTER_ORB_MAX}`);

  // 4. Q disabled + W enabled -> Sunray spawns 0 'sunray_q' orbs; Solar Wind burns still create, fire & deal full dmg
  {
    const sim = new GameSimulation(['sun', 'cat'], { seed: 46 });
    sim.reset(['sun', 'cat'], 'playing', 'classic');
    sim.setSkillEnabled(0, 'q', false);
    const sun = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    const shoulderOffset = sunReleaseShoulderOffsetX(sun.facingZ, SUN_COUNTER_ORB_SPIN_DIR);
    sun.x = 0;
    cat.x = sun.x + shoulderOffset; // stand directly in Sun's release-shoulder lane
    sun.ultCooldown = 0;
    sun.qCooldown = 0;
    sun.attackTimer = 0;

    // Channel full Sunray with Q disabled -> 0 orbs spawned!
    sim.stepWithInputs([CAST_E, IDLE], dt);
    finishBeam(sim, sun);
    assert.equal(sun.sunOrbCount, 0, 'Q disabled: Sunray spawns 0 sunray_q orbs');

    // Solar Wind burn with Q disabled STILL creates 'solar_wind_w' orb, launches on next hit/intercept, deals full damage!
    sun.sunWindArmed = true;
    sun.sunWindTimer = 2.5;
    const burnBall = sim.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    burnBall.x = sun.x;
    burnBall.z = sun.z - 2.2;
    burnBall.radius = (SOLAR_WIND_BURN_SIZE / SOLAR_WIND_SHRINK_MULT) * 0.99;
    for (let i = 0; i < Math.ceil(SOLAR_WIND_SHRINK_SEC / dt) + 2; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sun.sunOrbCount, 1, 'Q disabled + W enabled: Solar Wind burn creates +1 orb');
    assert.deepEqual(sun.sunOrbs, ['solar_wind_w'], "Q disabled: burn orb tagged 'solar_wind_w'");

    // Next intercept fires it despite Q disabled, and it hits Cat for Burnt Orb damage
    const catHpBefore = cat.hp;
    const triggerBall = sim.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    triggerBall.x = sun.x;
    triggerBall.z = sun.z - SOLAR_WIND_RADIUS + 0.4;
    let launchedSkillSlot: string | undefined;
    let launchedVisual: string | undefined;
    for (let i = 0; i < 90; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      const orb = sim.getState().projectiles.find((p) => p.isCounterOrb);
      if (orb) {
        launchedSkillSlot = orb.skillSlot;
        launchedVisual = orb.visualType;
      }
      if (cat.hp < catHpBefore) break;
    }
    assert.equal(launchedSkillSlot, 'w', "Q disabled: launched solar_wind_w orb credited to 'w'");
    assert.equal(launchedVisual, 'sun_orb_burnt', "Q disabled: solar_wind_w orb uses Burnt Solar Orb visual");
    assert.equal(catHpBefore - cat.hp, SUN_BURNT_ORB_DAMAGE, 'Q disabled: solar_wind_w orb deals 8 impact dmg (struck fighter immune to own shatter)');
  }
  report.push('Q-disabled + W-enabled full independence');

  // 5. W disabled + Q enabled -> Sun AI does NOT deadlock on Sunray wait, creates/fires/credits 'sunray_q' orbs
  {
    const sim = new GameSimulation(['sun', 'cat'], { seed: 47 });
    sim.reset(['sun', 'cat'], 'playing', 'classic');
    sim.setSkillEnabled(0, 'w', false);
    for (let i = 0; i < 45; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    const sun = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    sun.x = 0;
    cat.x = 0;
    sun.ultCooldown = 0;
    sun.wCooldown = 0;
    sun.sunWindArmed = false;
    assert.equal(sim.getState().fightersHud[0].wDisabled, true, 'HUD reports wDisabled when W is disabled');
    assert.equal(
      sunShouldWaitForSolarWind(sun, sim.getState().fightersHud[0], sim.getState().tick, false, false, cat.hp),
      false,
      'Deadlock guard: skips Solar Wind wait when W is disabled',
    );
    const sunAiIn = computeTeacherAiInput(sim.getState(), 0);
    assert.equal(sunAiIn.ult, true, 'W disabled: Sun AI casts Sunray immediately without deadlock');

    // Cast Sunray -> creates 'sunray_q' orbs, then direct HP damage fires & credits 'q'
    sim.stepWithInputs([CAST_E, IDLE], dt);
    finishBeam(sim, sun);
    assert.ok(sun.sunOrbCount >= 3, 'W disabled: Sunray still charges sunray_q orbs');
    const hitBall = sim.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    hitBall.x = sun.x;
    hitBall.z = sun.z - 0.3;
    let launchedSlot: string | undefined;
    for (let i = 0; i < 20; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      const orb = sim.getState().projectiles.find((p) => p.isCounterOrb);
      if (orb) {
        launchedSlot = orb.skillSlot;
        break;
      }
    }
    assert.equal(launchedSlot, 'q', "W disabled: direct HP damage fires 'sunray_q' orb credited to 'q'");
  }
  report.push('W-disabled no-deadlock + sunray_q attribution');

  // 6. Skelly Belly: burnt live skeleton (even 1st-life Q) -> Heaven Ascension, 0 Skull Markers, 0 Solar Orbs;
  //    burnt Skeleton Ball -> +1 'solar_wind_w' orb AND still pops its Skeleton without self-triggering
  {
    const sim = new GameSimulation(['sun', 'skelly_belly'], { seed: 48 });
    sim.reset(['sun', 'skelly_belly'], 'playing', 'classic');
    const sun = sim.getFighterById(0);
    const skelly = sim.getFighterById(1);
    sun.x = 0;
    skelly.x = 0;
    sun.sunWindArmed = true;
    sun.sunWindTimer = 2.8;

    // 6a. Burnt 1st-life Q live skeleton -> Heaven Ascension, 0 skulls, 0 Solar Orbs
    const ballForSkel = sim.spawnSkeletonBall(skelly);
    const liveSkel = sim.burstSkeletonBall(ballForSkel, sun.x, sun.z - 1.2, 'hit');
    sim.getState().projectiles.length = 0;
    assert.equal(liveSkel.revived, false, '1st-life Q skeleton');
    assert.equal(liveSkel.noSkull, false, '1st-life Q skeleton normally drops a skull on kill');
    liveSkel.radius = (SKELETON_SOLAR_WIND_MIN_RADIUS / SOLAR_WIND_SHRINK_MULT) * 0.99;
    sim.drainEvents();
    let sawAscend = false;
    let sawSkelDeath = false;
    for (let i = 0; i < Math.ceil(SOLAR_WIND_SHRINK_SEC / dt) + 2; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'heaven_ascension') sawAscend = true;
        if (ev.type === 'skeleton_death') sawSkelDeath = true;
      }
    }
    assert.equal(liveSkel.active, false, 'Burnt live skeleton removed');
    assert.equal(sawAscend, true, 'Burnt live skeleton goes straight to Heaven Ascension');
    assert.equal(sawSkelDeath, false, 'Burnt live skeleton does NOT trigger normal skull-drop death');
    assert.equal(sim.getState().skulls.filter((s) => s.active).length, 0, '0 Skull Markers left by Solar Wind burnt skeleton');
    assert.equal(sun.sunOrbCount, 0, 'Burnt live skeleton grants 0 Solar Orbs to Sun');

    // 6b. Burnt Skeleton Ball -> +1 'solar_wind_w' orb AND still pops its Skeleton, without self-triggering on that popped Skeleton!
    sun.sunWindArmed = true;
    sun.sunWindTimer = 2.8;
    const skellyBall = sim.spawnSkeletonBall(skelly);
    skellyBall.x = sun.x;
    skellyBall.z = sun.z - 2.2;
    skellyBall.radius = (SOLAR_WIND_BURN_SIZE / SOLAR_WIND_SHRINK_MULT) * 0.99;
    for (let i = 0; i < Math.ceil(SOLAR_WIND_SHRINK_SEC / dt) + 3; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
    }
    assert.equal(sun.sunOrbCount, 1, 'Burnt Skeleton Ball grants +1 solar_wind_w orb');
    assert.deepEqual(sun.sunOrbs, ['solar_wind_w'], "Skeleton Ball burn orb tagged 'solar_wind_w'");
    assert.equal(sim.getState().sunOrbLaunches.length, 0, 'Skeleton popped from burned Skeleton Ball does NOT self-trigger the newly created orb');
    assert.equal(
      sim.getState().skeletons.filter((s) => s.active && s.ownerTeam === 1).length,
      1,
      'Burnt Skeleton Ball still pops out its full-size Skeleton',
    );
  }
  report.push('burnt skeleton->heaven/0-orbs + burnt SkeletonBall->+1-orb/pops-skel');

  // 7. KO/reset cleanup + Snapshot round-trip (NET_PROTOCOL_VERSION >= 31)
  assert.ok(NET_PROTOCOL_VERSION >= 31, 'NET_PROTOCOL_VERSION >= 31 for Fused Orbs & the place each orb keeps on the ring');
  {
    const host = new GameSimulation(['sun', 'cat'], { seed: 49 });
    host.reset(['sun', 'cat'], 'playing', 'classic');
    const sun = host.getFighterById(0);
    const cat = host.getFighterById(1);
    sun.sunOrbs = ['sunray_q', 'fused', 'solar_wind_w'];
    sun.sunOrbCount = 3;
    sun.sunOrbSlots = [2, 0, 1];
    sun.sunWindArmed = true;
    const b = host.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    b.x = sun.x;
    b.z = sun.z - SOLAR_WIND_RADIUS + 0.4;
    host.stepWithInputs([IDLE, IDLE], dt);
    const snap = host.exportSnapshot();
    assert.equal(snap.fighters[0].sunOrbCount, 2, 'Snapshot preserves sunOrbCount');
    assert.equal(snap.fighters[0].sunOrbs.length, 2, 'Snapshot preserves sunOrbs array');
    assert.deepEqual(snap.fighters[0].sunOrbSlots, [2, 1], 'Snapshot preserves the places of the orbs left');
    assert.equal(snap.sunOrbLaunches?.length, 1, 'Snapshot preserves sunOrbLaunches');
    assert.equal(snap.sunOrbLaunches?.[0].origin, 'fused', 'Snapshot preserves a Fused Orb launching');
    const guest = new GameSimulation(['sun', 'cat'], { seed: 99 });
    guest.reset(['sun', 'cat'], 'playing', 'classic');
    guest.applySnapshot(snap);
    assert.equal(guest.getFighterById(0).sunOrbCount, 2, 'Guest receives sunOrbCount');
    assert.equal(guest.getFighterById(0).sunOrbs.length, 2, 'Guest receives sunOrbs');
    assert.deepEqual(guest.getFighterById(0).sunOrbSlots, [2, 1], 'Guest receives the places of the orbs');
    assert.equal(guest.getState().sunOrbLaunches.length, 1, 'Guest receives sunOrbLaunches');
    // A snapshot from before orbs had places: each gets one of its own
    const old = host.exportSnapshot();
    delete (old.fighters[0] as { sunOrbSlots?: number[] }).sunOrbSlots;
    guest.applySnapshot(old);
    assert.equal(new Set(guest.getFighterById(0).sunOrbSlots).size, 2, 'Orbs without places get distinct ones');

    // Sun KO clears all orbiting and winding-up orbs cleanly with no launch
    sun.hp = 1;
    const lethal = host.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    lethal.x = sun.x;
    lethal.z = sun.z - 0.25;
    lethal.windInterceptedBy = sun.id;
    host.getState().projectiles.splice(0, host.getState().projectiles.length, lethal);
    host.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sun.hp, 0, 'Sun KOed');
    assert.equal(sun.sunOrbCount, 0, 'KO clears orbiting orbs');
    assert.equal(sun.sunOrbs.length, 0, 'KO clears sunOrbs array');
    assert.equal(sun.sunOrbSlots.length, 0, 'KO clears the orbs\' places');
    assert.equal(host.getState().sunOrbLaunches.length, 0, 'KO clears winding-up launches with no firing');
  }
  report.push('snapshot round-trip v28 + KO/reset cleanup');

  // 8. AI tactics: Sunray Solar Wind wait, Sunray cross-weaving,
  //    slingshot shoulder-lane dodging, skeleton steering prediction, and situational Bone Wall popping
  {
    // 8a. Sun AI waits for Solar Wind off CD before casting Sunray (when W is enabled and on CD)
    const sim = new GameSimulation(['sun', 'cat'], { seed: 50 });
    sim.reset(['sun', 'cat'], 'playing', 'classic');
    for (let i = 0; i < 45; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    const sun = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    sun.x = 0;
    cat.x = 0;
    sun.ultCooldown = 0;
    sun.wCooldown = 1.2;
    sun.sunWindArmed = false;
    const waitIn = computeTeacherAiInput(sim.getState(), 0);
    assert.equal(waitIn.ult, false, 'Sun AI waits for Solar Wind off cooldown before casting Sunray');
    // Once Solar Wind is armed, Sun casts Sunray and holds Q on cast tick
    sun.wCooldown = 0;
    sun.sunWindArmed = true;
    sun.qCooldown = 0;
    sun.throwLockout = 0;
    const castIn = computeTeacherAiInput(sim.getState(), 0);
    assert.equal(castIn.ult, true, 'Sun AI casts Sunray once Solar Wind is ready & armed');
    assert.equal(castIn.q, false, 'Classic Sun AI holds Q on Sunray cast tick to bank Orb #1');

    // 8c. Sunray cross-weaving vs SUNRAY_STEER_SPEED: reverses sideways across beam near reachable wall
    const weaveSim = new GameSimulation(['sun', 'cat'], { seed: 51 });
    weaveSim.reset(['sun', 'cat'], 'playing', 'classic');
    const s = weaveSim.getFighterById(0);
    const c = weaveSim.getFighterById(1);
    s.x = 2.0; // beam easily reaches right wall (+4.2)!
    c.x = 4.0; // near reachable right wall (roomAway = 0.2 < 0.35)
    s.ultCooldown = 0;
    weaveSim.stepWithInputs([CAST_E, IDLE], dt);
    s.sunrayX = 2.9; // beam chasing Cat toward +4.2 wall (gap = 1.1 < 1.42)
    const weaveX = sunrayWeaveTargetX(weaveSim.getState(), c, s, getCourtBounds(weaveSim.getState()));
    assert.ok(weaveX < s.sunrayX, `Sweaty/Perfect weaves BACK across beam (${weaveX.toFixed(2)} < ${s.sunrayX}) instead of stalling at wall`);

    // 8d. Opponent AI dodges OUT of Sun's predictable release-shoulder lane during catch-up spin
    const oppSim = new GameSimulation(['sun', 'demzo'], { seed: 52 });
    oppSim.reset(['sun', 'demzo'], 'playing', 'classic');
    for (let i = 0; i < 45; i++) oppSim.stepWithInputs([IDLE, IDLE], dt);
    const s0 = oppSim.getFighterById(0);
    const demzo = oppSim.getFighterById(1);
    s0.x = 1.0;
    const shoulder = sunReleaseShoulderSpot(s0, getCourtBounds(oppSim.getState()));
    demzo.x = shoulder.x; // standing directly in Sun's release-shoulder lane!
    demzo.vx = 0;
    demzo.ultCooldown = 0;
    s0.sunOrbs = ['solar_wind_w', 'sunray_q'];
    s0.sunOrbCount = 2;
    s0.sunWindArmed = true;
    assert.equal(enemyArmedCounterOrbs(s0), true, 'enemyArmedCounterOrbs true outside Sunray');
    const triggerBall = oppSim.spawnProjectile(demzo, { visualType: 'demzo_ember', offsetX: 0 });
    triggerBall.x = s0.x;
    triggerBall.z = s0.z - SOLAR_WIND_RADIUS + 0.4;
    oppSim.stepWithInputs([IDLE, IDLE], dt);
    const peelRead = enemyPeelingCounterOrbs(oppSim.getState(), 1);
    assert.equal(peelRead.count, 1, 'Spinning-up slingshot counter-orb sensed');
    assert.ok(Math.abs(peelRead.shoulderX - shoulder.x) < 1e-4, 'Senses exact release-shoulder lane X');
    oppSim.getState().projectiles.length = 0;
    const demzoIn = computeHeuristicAiInput(oppSim.getState(), 1, dt, 'perfect');
    assert.ok(Math.abs(demzoIn.moveX) > 0.25, 'Opponent AI steps out of predictable release-shoulder lane');
    assert.equal(demzoIn.ult, false, 'Opponent AI avoids rooting in Hellfire during slingshot spin-up');

    // 8e. Skeleton steering prediction dynamically accounts for 30 deg / 0.28 rad/s turn toward target
    const skelSim = new GameSimulation(['cat', 'skelly_belly'], { seed: 53 });
    skelSim.reset(['cat', 'skelly_belly'], 'playing', 'classic');
    const catF = skelSim.getFighterById(0);
    const skelF = skelSim.getFighterById(1);
    catF.x = 2.0;
    const sb = skelSim.spawnSkeletonBall(skelF);
    const sk = skelSim.burstSkeletonBall(sb, -1.5, -1.0, 'hit');
    sk.dirX = 0;
    sk.dirZ = 1; // initially pointing straight +Z, will steer toward catF.x = +2.0 at 0.28 rad/s!
    const reads = enemySkeletons(skelSim.getState(), catF);
    assert.equal(reads.length, 1, 'Skeleton read produced');
    assert.ok(reads[0].arrivalX > sk.x + 0.2, `Predicted steered arrivalX (${reads[0].arrivalX.toFixed(2)}) curves toward target from ${sk.x}`);

    // 8f. Updated Bone Wall early-pop scoring (1 on break vs 2 on expire):
    //     rewards popping early with cheap Q to deny 1 skeleton, skips when too close to expiration or overwhelmed
    const wallSim = new GameSimulation(['cat', 'skelly_belly'], { seed: 54 });
    wallSim.reset(['cat', 'skelly_belly'], 'playing', 'classic');
    for (let i = 0; i < 45; i++) wallSim.stepWithInputs([IDLE, IDLE], dt);
    const catW = wallSim.getFighterById(0);
    const skellyW = wallSim.getFighterById(1);
    skellyW.x = 0;
    skellyW.wCooldown = 0;
    wallSim.summonBoneWall(skellyW);
    const wall = wallSim.getState().boneWalls.find((w) => w.active && w.ownerTeam === 1)!;
    assert.ok(wall, 'Bone Wall summoned');
    // Guarding active lane -> strong positive pop score
    assert.ok(enemyBoneWallPopScore(wallSim.getState(), catW, skellyW, wall) > 0, 'Active-lane Bone Wall scored positive to pop');
    assert.equal(bestEnemyBoneWallToPop(wallSim.getState(), catW, skellyW)?.id, wall.id, 'Picks active-lane wall to pop');
    // Distant early wall still has plenty of duration -> rewarded to pop early with cheap Q (denies 1 skeleton: 1 vs 2)
    wall.x = -3.5;
    skellyW.x = 4.0;
    catW.x = -3.5;
    catW.qCooldown = 0;
    catW.throwLockout = 0;
    assert.ok(enemyBoneWallPopScore(wallSim.getState(), catW, skellyW, wall) > 0, 'Early Bone Wall scored positive to deny 2nd skeleton');
    // About to expire too soon for a Q ball to arrive -> scored <= 0 (don't waste Q)
    wall.age = BONE_WALL_DURATION_SEC - 0.12;
    assert.ok(enemyBoneWallPopScore(wallSim.getState(), catW, skellyW, wall) <= 0, 'Expiring Bone Wall scored <= 0 (ball arrives too late)');
    assert.equal(bestEnemyBoneWallToPop(wallSim.getState(), catW, skellyW), null, 'Skips expiring wall');
    const catIn = computeHeuristicAiInput({ ...wallSim.getState(), tick: 80 }, 0, dt, 'perfect');
    assert.equal(catIn.q, false, 'Perfect AI skips popping an expiring distant Bone Wall');
  }
  report.push('AI tactics (wind-wait/weave/curve-dodge/skel-steer/early-wall-pop)');

  // 9. Skelly Belly: 2-3u direct-hit bounce (clamped, no frame-1 double-hit) vs unchanged back-wall shatter,
  //    and Bone Wall 1 skeleton on early break vs 2 skeletons on natural expiration
  {
    // 9a. Direct-hit Skeleton Ball bounce (2-3u back + ~0.7u lateral off-lane hop, clamped, no frame-1 double-hit,
    //     spawns a hunting 1st-life Q skeleton that still drops its 1st-life Skull Marker on death/crumble)
    const sim = new GameSimulation(['skelly_belly', 'cat'], { seed: 61 });
    sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    const skelly = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    skelly.x = 0;
    cat.x = 0;
    const ball = sim.spawnSkeletonBall(skelly);
    ball.x = cat.x;
    ball.z = cat.z + 0.6;
    const hpBefore = cat.hp;
    sim.stepWithInputs([IDLE, IDLE], dt);
    assert.ok(cat.hp < hpBefore, 'Skeleton Ball direct hit deals ball damage');
    const hpAfterBall = cat.hp;
    assert.equal(sim.getState().skellyBounces.length, 1, 'Direct hit launches bounce back toward Skelly side');
    const bounce = sim.getState().skellyBounces[0];
    assert.equal(bounce.hunter, true, 'Direct enemy fighter hit bounce is marked as hunter');
    assert.ok(
      Math.abs(Math.abs(bounce.x - bounce.fromX) - SKELLY_DIRECT_HIT_LATERAL_HOP) < 1e-6,
      `Direct-hit hops ${SKELLY_DIRECT_HIT_LATERAL_HOP}u off-lane laterally (from ${bounce.fromX} to ${bounce.x})`,
    );
    assert.ok(
      bounce.distance >= SKELLY_NON_BACKWALL_BOUNCE_MIN - 1e-6 &&
        bounce.distance <= SKELLY_NON_BACKWALL_BOUNCE_MAX + 1e-6,
      `Direct-hit bounce distance ${bounce.distance.toFixed(2)} in [${SKELLY_NON_BACKWALL_BOUNCE_MIN}, ${SKELLY_NON_BACKWALL_BOUNCE_MAX}]`,
    );
    assert.ok(bounce.z > cat.z + 1.5, `Bounced spawn z=${bounce.z.toFixed(2)} sits clearly in front of hit target z=${cat.z.toFixed(2)}`);
    assert.equal(sim.getState().skeletons.some((s) => s.active), false, 'No frame-1 double-hit skeleton on impact tick');
    // Step until bounce lands -> spawns hunting 1st-life skeleton clearly off-lane without immediate damage
    for (let i = 0; i < 30 && sim.getState().skellyBounces.length > 0; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    const landedSkel = sim.getState().skeletons.find((s) => s.active && s.ownerTeam === 0);
    assert.ok(landedSkel, '1st-life skeleton spawned after bounce');
    assert.equal(landedSkel.revived, false, 'Direct-hit hunter skeleton is still 1st-life (revived=false)');
    assert.equal(landedSkel.noSkull, false, 'Direct-hit hunter skeleton still drops a 1st-life Skull Marker');
    assert.equal(landedSkel.hunter, true, 'Direct-hit Q skeleton has hunter=true');
    assert.equal(landedSkel.latched, false, 'Spawned skeleton is not instantly latched on frame 1');
    assert.equal(cat.hp, hpAfterBall, 'No unavoidable frame-1 double-hit');
    const bounds = getCourtBounds(sim.getState());
    assert.ok(
      landedSkel.x >= bounds.minX && landedSkel.x <= bounds.maxX && landedSkel.z >= bounds.p2BaselineZ && landedSkel.z <= bounds.p1BaselineZ,
      'Landed skeleton clamped inside getCourtBounds(state)',
    );
    // Verify hunting behavior: move Cat far sideways -> skeleton turns sharply (> 24 deg) straight toward Cat!
    cat.x = -3.8;
    for (let i = 0; i < 20; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    assert.ok(landedSkel.x < bounce.x - 0.5, 'Direct-hit hunter tracks laterally straight toward moved opponent');
    const aiReads = enemySkeletons(sim.getState(), cat);
    assert.equal(aiReads.length, 1, 'AI sees direct-hit Q skeleton');
    assert.equal(aiReads[0].hunter, true, 'AI threat read distinguishes direct-hit Q skeleton as a hunter');
    // Kill the direct-hit hunter skeleton -> confirms it still drops its 1st-life Skull Marker!
    const killShot = sim.spawnStandardAttack(cat);
    killShot.x = landedSkel.x;
    killShot.z = landedSkel.z - 0.25;
    killShot.vx = 0;
    for (let i = 0; i < 10 && landedSkel.active; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(landedSkel.active, false, '1 HP direct-hit hunter killed by enemy shot');
    assert.equal(
      sim.getState().skulls.filter((sk) => sk.active && sk.ownerTeam === 0).length,
      1,
      'Direct-hit hunter 1st-life Q skeleton still drops its Skull Marker on death',
    );

    // 9a-ii. Guard/blocker hits (Bone Wall, Mr. Eyeball) keep straight bounce & non-hunting 24-deg behavior
    const guardSim = new GameSimulation(['skelly_belly', 'witch'], { seed: 64 });
    guardSim.reset(['skelly_belly', 'witch'], 'playing', 'classic');
    const skG = guardSim.getFighterById(0);
    const wiG = guardSim.getFighterById(1);
    skG.x = 0;
    wiG.x = 0;
    assert.ok(guardSim.summonWinion(wiG), 'Winion summoned');
    const winion = guardSim.getState().winions.find((w) => w.active)!;
    winion.x = 0;
    winion.attackTimer = 1e6;
    const gBall = guardSim.spawnSkeletonBall(skG);
    for (let i = 0; i < 80 && guardSim.getState().projectiles.includes(gBall); i++) guardSim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(guardSim.getState().skellyBounces.length, 1, 'Winion hit launches bounce');
    const gBounce = guardSim.getState().skellyBounces[0];
    assert.equal(gBounce.hunter, undefined, 'Guard/blocker hit bounce is NOT a hunter');
    assert.ok(Math.abs(gBounce.x - gBounce.fromX) < 1e-6, 'Guard/blocker hit keeps straight-line bounce');
    for (let i = 0; i < 40 && guardSim.getState().skellyBounces.length > 0; i++) guardSim.stepWithInputs([IDLE, IDLE], dt);
    const gSkel = guardSim.getState().skeletons.find((s) => s.active && s.ownerTeam === 0)!;
    assert.ok(gSkel, 'Guard-hit Q skeleton spawned');
    assert.equal(gSkel.hunter, undefined, 'Guard-hit Q skeleton is non-hunting');
    assert.equal(enemySkeletons(guardSim.getState(), wiG)[0]?.hunter, false, 'AI sees guard-hit Q skeleton as non-hunting');

    // 9b. Back-wall shatter unchanged (0 skeletons, 1 skull bounced 4-5u inward)
    const bwSim = new GameSimulation(['skelly_belly', 'cat'], { seed: 62 });
    bwSim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    const sBw = bwSim.getFighterById(0);
    const cBw = bwSim.getFighterById(1);
    sBw.x = -3.0;
    cBw.x = 3.0;
    const missBall = bwSim.spawnSkeletonBall(sBw);
    missBall.z = -getCourtBounds(bwSim.getState()).halfLength + missBall.radius + 0.05;
    for (let i = 0; i < 6; i++) bwSim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(bwSim.getState().skeletons.filter((s) => s.active).length, 0, 'Back-wall shatter spawns 0 skeletons');
    const bwSkull = bwSim.getState().skulls.find((sk) => sk.active && sk.ownerTeam === 0);
    assert.ok(bwSkull, 'Back-wall shatter drops 1 Skull Marker');
    const inwardDist = bwSkull.z - (-getCourtBounds(bwSim.getState()).halfLength);
    assert.ok(
      inwardDist >= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN - 0.1 &&
        inwardDist <= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX + 0.1,
      `Back-wall skull inward bounce ${inwardDist.toFixed(2)} unchanged in [4, 5]`,
    );

    // 9c. Bone Wall early break -> 1 forward-launched skeleton vs natural expiration -> 2 forward-launched skeletons
    for (const earlyBreak of [true, false]) {
      const wSim = new GameSimulation(['skelly_belly', 'cat'], { seed: 63 });
      wSim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
      const skW = wSim.getFighterById(0);
      const caW = wSim.getFighterById(1);
      skW.x = 0;
      caW.x = 0;
      assert.equal(wSim.summonBoneWall(skW), true, 'Bone Wall summoned');
      const wall = wSim.getState().boneWalls.find((w) => w.active)!;
      const wallZ = wall.z;
      const expectedSpawns = earlyBreak ? BONE_WALL_BREAK_SPAWN_SKELETONS : BONE_WALL_EXPIRE_SPAWN_SKELETONS;
      assert.equal(wall.hitsLeft, BONE_WALL_MAX_HITS);
      if (earlyBreak) {
        for (let hit = 0; hit < wall.hitsLeft; hit++) {
          const shot = wSim.spawnStandardAttack(caW);
          shot.x = 0;
          shot.vx = 0;
        }
        for (let i = 0; i < 80 && wSim.getState().boneWalls.some((w) => w.active); i++) {
          wSim.stepWithInputs([IDLE, IDLE], dt);
        }
      } else {
        for (let i = 0; i < Math.ceil(BONE_WALL_DURATION_SEC / dt) + 5 && wSim.getState().boneWalls.some((w) => w.active); i++) {
          wSim.stepWithInputs([IDLE, IDLE], dt);
        }
      }
      // Launched forward invulnerably in skellyBounces before hitting the ground
      const wallBounces = wSim.getState().skellyBounces.filter((b) => b.boneWall === true);
      assert.equal(wallBounces.length, expectedSpawns, 'Bone Wall launches the configured number of skeletons');
      for (const b of wallBounces) {
        assert.ok(b.z < wallZ - BONE_WALL_POP_FORWARD_MIN + 1e-6, 'Bone Wall launches skeleton FORWARD toward enemy');
        assert.ok(
          Math.abs(Math.abs(b.x - b.fromX) - BONE_WALL_POP_LATERAL_HOP) < 1e-6,
          'Bone Wall launch hops BONE_WALL_POP_LATERAL_HOP off-lane',
        );
      }
      for (let i = 0; i < 40 && wSim.getState().skellyBounces.length > 0; i++) {
        wSim.stepWithInputs([IDLE, IDLE], dt);
      }
      const spawned = wSim.getState().skeletons.filter((s) => s.active && s.sourceSlot === 'w');
      assert.equal(spawned.length, expectedSpawns, 'All launched skeletons land');
      for (const s of spawned) {
        assert.equal(s.noSkull, false, 'Bone Wall break/expiry skeleton drops a Skull Marker when dead');
        assert.equal(s.revived, false, 'Bone Wall break/expiry skeleton is 1st-life');
        assert.equal(Boolean(s.hunter), false, 'Bone Wall break/expiry skeleton is a regular non-hunter skeleton');
      }
    }
  }
  report.push('Skelly 2-3u direct-hit bounce + back-wall unchanged + Bone Wall 1-vs-2 spawn');

  // 10. Demzo: 0.90x base Firestorm, 1.00x base Ember Toss, +3%/soul scaling up to 20-stack cap,
  //     unchanged body growth rate, and court-bounds clamping on Standard & 0.7x Deathmatch
  {
    // Pure math checks (0, 4, 20, and >20 cap)
    assert.ok(Math.abs(siphonAttackSizeScale(0) - 1.0) < 1e-9, '0 stacks = 1.00x attack scale');
    assert.ok(Math.abs(siphonAttackSizeScale(4) - 1.12) < 1e-9, '4 stacks = 1.12x attack scale');
    assert.ok(Math.abs(siphonAttackSizeScale(20) - 1.6) < 1e-9, '20 stacks = 1.60x attack scale');
    assert.ok(Math.abs(siphonAttackSizeScale(25) - 1.6) < 1e-9, '>20 stacks capped at 20-stack scale (1.60x)');
    assert.ok(
      Math.abs(siphonScale(0) - 1.0) < 1e-9 && Math.abs(siphonScale(20) - (1 + SIPHON_GROWTH_PER_STACK * 20)) < 1e-9,
      'Body growth matches SIPHON_GROWTH_PER_STACK',
    );
    assert.ok(Math.abs(HELLFIRE_HALF_DEPTH - 1.26) < 1e-6, 'Hellfire base half-depth = 0.90 * 1.4 = 1.26');
    assert.ok(Math.abs(HELLFIRE_START_HALF_WIDTH - 0.27) < 1e-6, 'Hellfire base start half-width = 0.90 * 0.3 = 0.27');
    assert.ok(Math.abs(HELLFIRE_END_HALF_WIDTH - 0.63) < 1e-6, 'Hellfire base end half-width = 0.90 * 0.7 = 0.63');
    // At 4 stacks: Firestorm is 0.90 * 1.12 = 1.008x original; at 20 stacks: 0.90 * 1.60 = 1.44x original
    assert.ok(Math.abs(demzoHellfireDimensions(4).endHalfWidth - 0.7 * 1.008) < 1e-6, '4 stacks Firestorm = 1.008x original');
    assert.ok(Math.abs(demzoHellfireDimensions(20).endHalfWidth - 0.7 * 1.44) < 1e-6, '20 stacks Firestorm = 1.44x original');
    assert.ok(Math.abs(demzoEmberRadius(0) - STANDARD_ATTACK_RADIUS) < 1e-6, '0 stacks Ember Toss = 1.00x');
    assert.ok(Math.abs(demzoEmberRadius(20) - STANDARD_ATTACK_RADIUS * 1.6) < 1e-6, '20 stacks Ember Toss = 1.60x');

    // Live simulation: verify hitboxes, attackScale, and bounds clamping on Standard & 0.7x Deathmatch
    for (const isDm of [false, true]) {
      const dSim = new GameSimulation(['demzo', 'cat'], { seed: isDm ? 71 : 70 });
      dSim.reset(['demzo', 'cat'], 'playing', 'classic', isDm);
      if (isDm) {
        (dSim.getState() as { timeRemaining: number }).timeRemaining = dt * 0.5;
        dSim.stepWithInputs([IDLE, IDLE], dt);
        for (let i = 0; i < 200 && dSim.getDeathmatchShrinkProgress() < 1; i++) dSim.stepWithInputs([IDLE, IDLE], dt);
      }
      const bounds = getCourtBounds(dSim.getState());
      const demzo = dSim.getFighterById(0);
      for (const stacks of [0, 4, SIPHON_MAX_STACKS]) {
        dSim.getState().projectiles.length = 0;
        demzo.siphonStacks = stacks;
        demzo.radius = FIGHTER_RADIUS * siphonScale(stacks);
        demzo.x = bounds.playerMaxX; // test sideline edge clamping!
        demzo.qCooldown = 0;
        demzo.throwLockout = 0;
        demzo.ultCooldown = 0;
        demzo.demzoHellfireCastTimer = 0;

        // Cast Q Ember Toss
        dSim.stepWithInputs([CAST_Q, IDLE], dt);
        const ember = dSim.getState().projectiles.find((p) => p.visualType === 'demzo_ember');
        assert.ok(ember, `dm=${isDm} stacks=${stacks}: Ember Toss spawned`);
        const expectedR = demzoEmberRadius(stacks);
        assert.ok(Math.abs(ember.radius - expectedR) < 1e-5, `Ember Toss radius matches ${expectedR.toFixed(4)}`);
        assert.ok(Math.abs((ember.attackScale ?? 1) - siphonAttackSizeScale(stacks)) < 1e-6, 'Ember Toss attackScale set');
        assert.ok(
          ember.x >= bounds.minX + ember.radius - 1e-6 &&
            ember.x <= bounds.maxX - ember.radius + 1e-6 &&
            ember.z >= bounds.minZ + ember.radius - 1e-6 &&
            ember.z <= bounds.maxZ - ember.radius + 1e-6,
          `dm=${isDm} stacks=${stacks}: Ember Toss clamped inside court bounds`,
        );

        // Cast E Hellfire Firestorm
        dSim.getState().projectiles.length = 0;
        dSim.stepWithInputs([CAST_E, IDLE], dt);
        const cols = dSim.getState().projectiles.filter((p) => p.visualType === 'demzo_hellfire');
        assert.equal(cols.length, 3, `dm=${isDm} stacks=${stacks}: 3 Hellfire columns spawned`);
        const expectedDims = demzoHellfireDimensions(stacks);
        for (const col of cols) {
          assert.ok(Math.abs(col.radius - Math.min(expectedDims.halfDepth, bounds.halfLength - 0.1)) < 1e-5, 'Firestorm halfDepth scaled');
          assert.ok(Math.abs((col.attackScale ?? 1) - siphonAttackSizeScale(stacks)) < 1e-6, 'Firestorm attackScale set');
          assert.ok(
            col.x - (col.halfWidth ?? 0) >= bounds.minX - 1e-5 &&
              col.x + (col.halfWidth ?? 0) <= bounds.maxX + 1e-5,
            `dm=${isDm} stacks=${stacks}: Firestorm column X clamped inside court bounds`,
          );
        }
        // Advance to full spread on standard court and verify scaled end half-width is NOT capped at unscaled base!
        if (!isDm) {
          for (let step = 0; step < 360; step++) {
            dSim.stepWithInputs([IDLE, IDLE], dt);
            if (cols[0].z <= (cols[0].spreadToZ ?? -99)) break;
          }
          assert.ok(
            Math.abs((cols[0].halfWidth ?? 0) - expectedDims.endHalfWidth) < 1e-4,
            `stacks=${stacks}: fully spread Firestorm halfWidth=${cols[0].halfWidth} matches ${expectedDims.endHalfWidth}`,
          );
        }
      }
    }
  }
  report.push('Demzo 0.90x Firestorm + +3%/soul Q/E scaling + bounds clamping');

  // 11. Burnt Solar Orb Physical On-Impact Shatter:
  //     - 'sunray_q' deals 12 dmg with 0 shrapnel
  //     - 'solar_wind_w' deals 8 dmg + shatters forward into 3 x 2-dmg shrapnel chunks (struck fighter immune; 2v2 ally hit!)
  //     - Blocker (Bone Wall, Mr. Eyeball) -> forward shatter; Side wall -> mirrored inward shatter; Back wall -> backward shatter
  //     - Flick & Divine Aegis flip ownership on BOTH Burnt Orbs (subsequent shatter belongs to reflector) AND individual shrapnel
  //     - Kit-economy guardrails: shrapnel does NOT feed Demzo Soul Siphon, spawn Sun Solar Wind orbs, pop Bone Walls, or kill 1 HP skeletons
  {
    const spawnBurntOrb = (sim: GameSimulation, ownerId: number, x: number, z: number, vx: number, vz: number) =>
      sim.spawnProjectile(sim.getFighterById(ownerId), {
        visualType: 'sun_orb_burnt',
        skillSlot: 'w',
        damage: SUN_BURNT_ORB_DAMAGE,
        radius: SUN_COUNTER_ORB_RADIUS,
        speed: STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT,
        vx,
        vz,
        spawnX: x,
        spawnZ: z,
        swapHand: false,
        playThrowAnim: false,
        isCounterOrb: true,
        counterOrbOrigin: 'solar_wind_w',
      });

    const spawnSunrayOrb = (sim: GameSimulation, ownerId: number, x: number, z: number, vx: number, vz: number) =>
      sim.spawnProjectile(sim.getFighterById(ownerId), {
        visualType: 'sun_orb',
        skillSlot: 'q',
        damage: SUN_SUNRAY_ORB_DAMAGE,
        radius: SUN_COUNTER_ORB_RADIUS,
        speed: STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT,
        vx,
        vz,
        spawnX: x,
        spawnZ: z,
        swapHand: false,
        playThrowAnim: false,
        isCounterOrb: true,
        counterOrbOrigin: 'sunray_q',
      });

    // 11a. 'sunray_q' deals 12 dmg with NO shatter (0 shrapnel)
    {
      const sim = new GameSimulation(['sun', 'cat'], { seed: 80 });
      sim.reset(['sun', 'cat'], 'playing', 'classic');
      const cat = sim.getFighterById(1);
      cat.x = 0;
      const hp0 = cat.hp;
      spawnSunrayOrb(sim, 0, 0, cat.z + 0.8, 0, -STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT);
      for (let i = 0; i < 15; i++) sim.stepWithInputs([IDLE, IDLE], dt);
      assert.equal(hp0 - cat.hp, SUN_SUNRAY_ORB_DAMAGE, 'Sunray counter-orb deals 12 direct dmg');
      assert.equal(sim.getState().projectiles.filter((p) => p.isBurntShrapnel).length, 0, 'Sunray counter-orb spawns 0 shrapnel');
    }

    // 11b. 'solar_wind_w' fighter direct hit -> 8 dmg + 3 forward shrapnel chunks; struck fighter immune; 2v2 ally behind/beside hit for 2 dmg!
    {
      const sim = new GameSimulation(['sun', 'cat', 'boar', 'witch'], { seed: 81 });
      sim.reset(['sun', 'cat', 'boar', 'witch'], 'playing', 'classic');
      const cat = sim.getFighterById(1);
      const witch = sim.getFighterById(3);
      cat.x = 0;
      cat.z = -3.0; // forward position so shrapnel flies forward toward witch behind her
      // Place Witch offset behind Cat so the +12-deg shrapnel wing hits her for 2 dmg (proving spread & non-immunity)
      witch.x = 0.85;
      witch.z = -5.0;
      const catHp0 = cat.hp;
      const witchHp0 = witch.hp;
      spawnBurntOrb(sim, 0, 0, cat.z + 0.7, 0, -STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT);
      let sawShrapnelCount = 0;
      for (let i = 0; i < 60; i++) {
        sim.stepWithInputs([IDLE, IDLE, IDLE, IDLE], dt);
        const chunks = sim.getState().projectiles.filter((p) => p.isBurntShrapnel);
        if (chunks.length > sawShrapnelCount) {
          sawShrapnelCount = chunks.length;
          assert.ok(chunks.every((c) => c.vz < 0), 'Fighter-hit shatter sprays forward (-Z)');
          assert.ok(chunks.every((c) => c.shrapnelImmuneSlot === cat.id), 'Struck fighter marked immune');
          assert.ok(chunks.every((c) => c.damage === SUN_BURNT_SHRAPNEL_DAMAGE), 'Each shrapnel deals 2 dmg');
        }
      }
      assert.equal(sawShrapnelCount, SUN_BURNT_SHRAPNEL_COUNT, 'Direct hit spawns 3 shrapnel chunks');
      assert.equal(catHp0 - cat.hp, SUN_BURNT_ORB_DAMAGE, 'Struck fighter takes exactly 8 dmg (immune to own shatter)');
      assert.equal(witchHp0 - witch.hp, SUN_BURNT_SHRAPNEL_DAMAGE, '2v2 teammate behind/beside struck fighter takes 2 dmg from forward shrapnel');
    }

    // 11c. Back-wall hit -> shatters BACKWARDS across baseline, hitting fighter for 2 dmg, and crumbles at max range
    {
      const sim = new GameSimulation(['sun', 'cat'], { seed: 82 });
      sim.reset(['sun', 'cat'], 'playing', 'classic');
      const cat = sim.getFighterById(1);
      // Cat stands at x = 0.80 so only the +12-deg rebounding wing chunk clips her for 2 dmg (proving spread & dodgeable gaps)
      cat.x = 0.8;
      const hp0 = cat.hp;
      const bounds = getCourtBounds(sim.getState());
      // Place Burnt Solar Orb just past Cat's baseline heading into Team 1's back wall (-Z)
      spawnBurntOrb(sim, 0, 0, bounds.minZ + SUN_COUNTER_ORB_RADIUS + 0.1, 0, -STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT);
      sim.stepWithInputs([IDLE, IDLE], dt);
      const chunks = sim.getState().projectiles.filter((p) => p.isBurntShrapnel);
      assert.equal(chunks.length, SUN_BURNT_SHRAPNEL_COUNT, 'Back-wall hit spawns 3 shrapnel chunks');
      assert.ok(chunks.every((c) => c.vz > 0), 'Back-wall shatter rebounds BACKWARDS (+Z) into court');
      // Let them fly: wing chunk hits Cat on baseline for 2 dmg, remaining chunks crumble cleanly at max range (~2.8u)
      let maxZReached = -Infinity;
      for (let i = 0; i < 75; i++) {
        sim.stepWithInputs([IDLE, IDLE], dt);
        for (const c of sim.getState().projectiles) {
          if (c.isBurntShrapnel) maxZReached = Math.max(maxZReached, c.z);
        }
      }
      assert.equal(hp0 - cat.hp, SUN_BURNT_SHRAPNEL_DAMAGE, 'Back-wall rebounding wing shrapnel hits baseline fighter for 2 dmg');
      assert.equal(sim.getState().projectiles.filter((p) => p.isBurntShrapnel).length, 0, 'Shrapnel crumbles cleanly after max range');
      assert.ok(maxZReached < bounds.minZ + SUN_BURNT_SHRAPNEL_RANGE + 0.6, 'Shrapnel stops at short-to-moderate range');
    }

    // 11d. Side-wall hit -> mirrors sideways component inward so chunks spray forward-inward
    {
      const sim = new GameSimulation(['sun', 'cat'], { seed: 83 });
      sim.reset(['sun', 'cat'], 'playing', 'classic');
      const bounds = getCourtBounds(sim.getState());
      const speed = STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT;
      spawnBurntOrb(sim, 0, bounds.maxX - SUN_COUNTER_ORB_RADIUS - 0.05, 0, speed * 0.5, -speed * 0.866);
      sim.stepWithInputs([IDLE, IDLE], dt);
      const chunks = sim.getState().projectiles.filter((p) => p.isBurntShrapnel);
      assert.equal(chunks.length, SUN_BURNT_SHRAPNEL_COUNT, 'Side-wall hit spawns 3 shrapnel chunks');
      const centerChunk = chunks[1];
      assert.ok(centerChunk.vx < -0.5 && centerChunk.vz < 0, 'Side-wall shatter mirrors sideways component inward & stays forward');
    }

    // 11e. Blocker hit (Bone Wall & Mr. Eyeball) -> shatters forward
    {
      const sim = new GameSimulation(['sun', 'skelly_belly'], { seed: 84 });
      sim.reset(['sun', 'skelly_belly'], 'playing', 'classic');
      const skelly = sim.getFighterById(1);
      skelly.x = 0;
      assert.ok(sim.summonBoneWall(skelly), 'Bone Wall up');
      const wall = sim.getState().boneWalls.find((w) => w.active)!;
      spawnBurntOrb(sim, 0, 0, wall.z + wall.halfDepth + SUN_COUNTER_ORB_RADIUS + 0.1, 0, -STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT);
      for (let i = 0; i < 6 && sim.getState().projectiles.filter((p) => p.isBurntShrapnel).length === 0; i++) {
        sim.stepWithInputs([IDLE, IDLE], dt);
      }
      const chunks = sim.getState().projectiles.filter((p) => p.isBurntShrapnel);
      assert.equal(chunks.length, SUN_BURNT_SHRAPNEL_COUNT, 'Bone Wall hit spawns 3 forward shrapnel chunks');
      assert.ok(chunks.every((c) => c.vz < 0), 'Bone Wall shatter sprays forward');
    }

    // 11f. Full Parry/Reflect ownership flip (Flick & Divine Aegis) on BOTH Burnt Orbs AND individual shrapnel chunks
    for (const [reflectorWarrior, spawnDefense] of [
      ['hentopius', (s: GameSimulation, f: number) => s.spawnFlick(s.getFighterById(f))],
      ['gods_knight', (s: GameSimulation, f: number) => s.spawnDivineAegis(s.getFighterById(f))],
    ] as const) {
      // 11f-i. Reflecting a Burnt Solar Orb flips it intact -> subsequent back-wall shatter belongs to reflector!
      const sim = new GameSimulation(['sun', reflectorWarrior], { seed: 85 });
      sim.reset(['sun', reflectorWarrior], 'playing', 'classic');
      const sun = sim.getFighterById(0);
      const def = sim.getFighterById(1);
      sun.x = 0;
      def.x = 0;
      spawnDefense(sim, 1);
      const orb = spawnBurntOrb(sim, 0, 0, def.z + 1.1, 0, -STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT);
      for (let i = 0; i < 15 && orb.ownerTeam === 0; i++) sim.stepWithInputs([IDLE, IDLE], dt);
      assert.equal(orb.ownerTeam, 1, `${reflectorWarrior}: reflected Burnt Solar Orb flips ownership intact`);
      assert.equal(sim.getState().projectiles.filter((p) => p.isBurntShrapnel).length, 0, `${reflectorWarrior}: no premature shatter on reflect`);
      // Send reflected orb into Sun's back wall (+Z) -> shatters backwards owned by reflector! (step past Flick hitstop)
      const bounds = getCourtBounds(sim.getState());
      orb.x = 0;
      orb.z = bounds.maxZ - orb.radius - 0.08;
      orb.vx = 0;
      orb.vz = STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT;
      for (let i = 0; i < 15 && sim.getState().projectiles.filter((p) => p.isBurntShrapnel).length === 0; i++) {
        sim.stepWithInputs([IDLE, IDLE], dt);
      }
      const refChunks = sim.getState().projectiles.filter((p) => p.isBurntShrapnel);
      assert.equal(refChunks.length, SUN_BURNT_SHRAPNEL_COUNT, `${reflectorWarrior}: reflected Burnt Orb shatters on Sun back wall`);
      assert.ok(refChunks.every((c) => c.ownerTeam === 1 && c.skillSlot === 'w'), `${reflectorWarrior}: shatter chunks belong to reflector & W skill`);

      // 11f-ii. Reflecting an individual shrapnel chunk flips it to reflector as 2-dmg shrapnel with reset range!
      const sSim = new GameSimulation(['sun', reflectorWarrior], { seed: 86 });
      sSim.reset(['sun', reflectorWarrior], 'playing', 'classic');
      const sDef = sSim.getFighterById(1);
      sDef.x = 0;
      spawnDefense(sSim, 1);
      const chunk = sSim.spawnProjectile(sSim.getFighterById(0), {
        visualType: 'sun_burnt_shrapnel',
        skillSlot: 'w',
        damage: SUN_BURNT_SHRAPNEL_DAMAGE,
        radius: SUN_BURNT_SHRAPNEL_RADIUS,
        speed: SUN_BURNT_SHRAPNEL_SPEED,
        vx: 0,
        vz: -SUN_BURNT_SHRAPNEL_SPEED,
        spawnX: 0,
        spawnZ: sDef.z + 1.1,
        swapHand: false,
        playThrowAnim: false,
        isBurntShrapnel: true,
        shrapnelRemainingRange: 0.6,
      });
      for (let i = 0; i < 15 && chunk.ownerTeam === 0; i++) sSim.stepWithInputs([IDLE, IDLE], dt);
      assert.equal(chunk.ownerTeam, 1, `${reflectorWarrior}: reflected shrapnel flips ownership`);
      assert.equal(chunk.damage, SUN_BURNT_SHRAPNEL_DAMAGE, `${reflectorWarrior}: reflected shrapnel stays 2 dmg`);
      assert.equal(chunk.skillSlot, 'w', `${reflectorWarrior}: reflected shrapnel credited to reflect W skill`);
      assert.ok(
        (chunk.shrapnelRemainingRange ?? 0) > SUN_BURNT_SHRAPNEL_RANGE - 0.5,
        `${reflectorWarrior}: reflected shrapnel resets remaining range from reflect point`,
      );
    }

    // 11g. Kit-economy guardrails: shrapnel does NOT feed Demzo Soul Siphon, spawn Sun Solar Wind orbs,
    //      pop Bone Walls, or kill 1 HP skeletons
    {
      // Demzo Soul Siphon ignores shrapnel
      const dSim = new GameSimulation(['sun', 'demzo'], { seed: 87 });
      dSim.reset(['sun', 'demzo'], 'playing', 'classic');
      const demzo = dSim.getFighterById(1);
      demzo.x = 0;
      demzo.hp = 80;
      demzo.demzoSiphonArmed = true;
      dSim.spawnProjectile(dSim.getFighterById(0), {
        visualType: 'sun_burnt_shrapnel',
        skillSlot: 'w',
        damage: SUN_BURNT_SHRAPNEL_DAMAGE,
        radius: SUN_BURNT_SHRAPNEL_RADIUS,
        speed: SUN_BURNT_SHRAPNEL_SPEED,
        vx: 0,
        vz: -SUN_BURNT_SHRAPNEL_SPEED,
        spawnX: 0,
        spawnZ: demzo.z + 1.2,
        swapHand: false,
        playThrowAnim: false,
        isBurntShrapnel: true,
        shrapnelRemainingRange: SUN_BURNT_SHRAPNEL_RANGE,
      });
      for (let i = 0; i < 20; i++) dSim.stepWithInputs([IDLE, IDLE], dt);
      assert.equal(demzo.siphonStacks, 0, 'Shrapnel does NOT grant Demzo Soul Siphon stacks');

      // Sun Solar Wind does NOT gain orbs from shrapnel
      const wSim = new GameSimulation(['sun', 'sun'], { seed: 88 });
      wSim.reset(['sun', 'sun'], 'playing', 'classic');
      const sun1 = wSim.getFighterById(1);
      sun1.x = 0;
      sun1.sunWindArmed = true;
      sun1.sunWindTimer = 2.5;
      wSim.spawnProjectile(wSim.getFighterById(0), {
        visualType: 'sun_burnt_shrapnel',
        skillSlot: 'w',
        damage: SUN_BURNT_SHRAPNEL_DAMAGE,
        radius: SUN_BURNT_SHRAPNEL_RADIUS,
        speed: SUN_BURNT_SHRAPNEL_SPEED,
        vx: 0,
        vz: -SUN_BURNT_SHRAPNEL_SPEED,
        spawnX: 0,
        spawnZ: sun1.z + 1.5,
        swapHand: false,
        playThrowAnim: false,
        isBurntShrapnel: true,
        shrapnelRemainingRange: SUN_BURNT_SHRAPNEL_RANGE,
      });
      for (let i = 0; i < 30; i++) wSim.stepWithInputs([IDLE, IDLE], dt);
      assert.equal(sun1.sunOrbCount, 0, 'Shrapnel does NOT spawn Sun Solar Wind orbs');

      // Bone Wall & 1 HP Skeleton unaffected by shrapnel
      const skSim = new GameSimulation(['sun', 'skelly_belly'], { seed: 89 });
      skSim.reset(['sun', 'skelly_belly'], 'playing', 'classic');
      const skelly = skSim.getFighterById(1);
      skelly.x = 0;
      assert.ok(skSim.summonBoneWall(skelly), 'Bone Wall summoned');
      const wall = skSim.getState().boneWalls.find((w) => w.active)!;
      const skBall = skSim.spawnSkeletonBall(skelly);
      const skel = skSim.burstSkeletonBall(skBall, 0, wall.z + 1.0, 'siphon');
      skSim.getState().projectiles.length = 0;
      skSim.spawnProjectile(skSim.getFighterById(0), {
        visualType: 'sun_burnt_shrapnel',
        skillSlot: 'w',
        damage: SUN_BURNT_SHRAPNEL_DAMAGE,
        radius: SUN_BURNT_SHRAPNEL_RADIUS,
        speed: SUN_BURNT_SHRAPNEL_SPEED,
        vx: 0,
        vz: -SUN_BURNT_SHRAPNEL_SPEED,
        spawnX: 0,
        spawnZ: wall.z + 1.6,
        swapHand: false,
        playThrowAnim: false,
        isBurntShrapnel: true,
        shrapnelRemainingRange: SUN_BURNT_SHRAPNEL_RANGE,
      });
      for (let i = 0; i < 25; i++) skSim.stepWithInputs([IDLE, IDLE], dt);
      assert.equal(skel.active, true, 'Shrapnel passes over 1 HP skeletons without killing them');
      assert.equal(wall.active, true, 'Shrapnel crumbles harmlessly without breaking Bone Wall');
      assert.equal(wall.hitsLeft, BONE_WALL_MAX_HITS, 'Bone Wall keeps all hits against shrapnel');
    }
  }
  report.push('Burnt Solar Orb 12/8 split + 3x2dmg shrapnel (surfaces, immunity, full reflect flip, kit guardrails)');

  // 12. Burnt Solar Orb shrapnel splash anticipation (perfect dodges pre-shatter vs chill) &
  //     sunrayWeaveTargetX vx crossover hysteresis against SUNRAY_STEER_SPEED (zero stutter)
  {
    // 12a. sunrayWeaveTargetX commits cleanly across Sunray without oscillating at the wall trigger
    const hysteresisSim = new GameSimulation(['sun', 'witch'], { seed: 91 });
    hysteresisSim.reset(['sun', 'witch'], 'playing', 'classic');
    for (let i = 0; i < 45; i++) hysteresisSim.stepWithInputs([IDLE, IDLE], dt);
    const sunH = hysteresisSim.getFighterById(0);
    const witchH = hysteresisSim.getFighterById(1);
    sunH.x = 0; // dead center: both -4.2 and +4.2 walls are reachable by Sunray
    witchH.x = 3.92; // roomAway = 4.2 - 3.92 = 0.28 (< 0.35 crossover trigger)
    witchH.vx = 8.0; // fleeing right toward reachable wall
    sunH.ultCooldown = 0;
    hysteresisSim.stepWithInputs([CAST_E, IDLE], dt);
    sunH.sunrayX = 2.75; // chasing right ~1.17u behind Witch (beamGap < 1.42)
    let crossedBeam = false;
    let directionFlipsBeforeCross = 0;
    let prevSign = 0;
    for (let i = 0; i < 45; i++) {
      const sunIn = computeTeacherAiInput(hysteresisSim.getState(), 0);
      const witchIn = computeTeacherAiInput(hysteresisSim.getState(), 1);
      if (!crossedBeam) {
        const sign = Math.sign(witchIn.moveX);
        if (sign !== 0 && prevSign !== 0 && sign !== prevSign) directionFlipsBeforeCross += 1;
        if (sign !== 0) prevSign = sign;
      }
      hysteresisSim.stepWithInputs([sunIn, witchIn], dt);
      if (witchH.x < sunH.sunrayX - 0.6) crossedBeam = true;
    }
    assert.equal(crossedBeam, true, 'Teacher commits cleanly across Sunray to the open side of the court');
    assert.ok(
      directionFlipsBeforeCross <= 1,
      `Zero crossover oscillation before clearing beam (flips=${directionFlipsBeforeCross})`,
    );

    // 12b. Pre-shatter Burnt Orb back-wall splash anticipation: Perfect steps clear before shatter, Chill gets hit
    const runBackWallSplashTrial = (
      difficulty: 'perfect' | 'chill',
      origin: 'solar_wind_w' | 'fused' = 'solar_wind_w',
    ): { dmg: number; preShatterMove: number } => {
      const splashSim = new GameSimulation(['sun', 'witch'], { seed: 92 });
      splashSim.reset(['sun', 'witch'], 'playing', 'classic');
      for (let i = 0; i < 45; i++) splashSim.stepWithInputs([IDLE, IDLE], dt);
      const sunS = splashSim.getFighterById(0);
      const foeS = splashSim.getFighterById(1);
      sunS.x = 0; // aligned at 0 so Chill's neutral Classic throw alignment stays at x = 0 unless splash is anticipated
      foeS.x = 0;
      foeS.vx = 0;
      const orbSpeed = STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT;
      const burnt = splashSim.spawnProjectile(sunS, {
        visualType: sunCounterOrbVisual(origin),
        skillSlot: 'w',
        damage: sunCounterOrbDamage(origin),
        radius: sunCounterOrbRadius(origin),
        speed: orbSpeed,
        vx: 0,
        vz: -orbSpeed,
        spawnX: 0,
        // already past foeS (by as much for the bigger Fused Orb), heading to the -8.0 back wall
        spawnZ: foeS.z - 0.65 - (sunCounterOrbRadius(origin) - SUN_COUNTER_ORB_RADIUS),
        swapHand: false,
        playThrowAnim: false,
        isCounterOrb: true,
        counterOrbOrigin: origin,
      });
      burnt.age = 0.5;
      const splashReads = predictedBurntOrbSplash(splashSim.getState(), 1);
      const expectedCount = origin === 'fused' ? SUN_FUSED_SHRAPNEL_COUNT : SUN_BURNT_SHRAPNEL_COUNT;
      assert.equal(splashReads.length, expectedCount, `Predicts ${expectedCount} rebounding shrapnel chunks before back-wall shatter`);
      assert.ok(
        splashReads.every((r) => r.proj.damage === (origin === 'fused' ? SUN_FUSED_SHRAPNEL_DAMAGE : SUN_BURNT_SHRAPNEL_DAMAGE)),
        `Predicted '${origin}' chunks carry its own shrapnel damage`,
      );
      const preShatterMove = Math.abs(computeHeuristicAiInput(splashSim.getState(), 1, dt, difficulty).moveX);
      const startHp = foeS.hp;
      for (let i = 0; i < 36; i++) {
        const foeIn = computeHeuristicAiInput(splashSim.getState(), 1, dt, difficulty);
        splashSim.stepWithInputs([IDLE, { ...foeIn, q: false, w: false, ult: false }], dt);
      }
      return { dmg: startHp - foeS.hp, preShatterMove };
    };
    const perfectSplash = runBackWallSplashTrial('perfect');
    const chillSplash = runBackWallSplashTrial('chill');
    assert.ok(perfectSplash.preShatterMove > 0.35, 'Perfect reacts to Burnt Orb back-wall splash before shatter');
    assert.ok(chillSplash.preShatterMove < 0.1, 'Chill does not anticipate Burnt Orb back-wall splash before shatter');
    assert.equal(perfectSplash.dmg, 0, 'Perfect anticipates Burnt Orb back-wall shrapnel splash and dodges completely');
    assert.ok(chillSplash.dmg >= SUN_BURNT_SHRAPNEL_DAMAGE, 'Chill does not anticipate Burnt Orb shrapnel splash and takes shrapnel hit');
    // A Fused Orb's splash is read, and dodged or not, just the same
    const perfectFused = runBackWallSplashTrial('perfect', 'fused');
    const chillFused = runBackWallSplashTrial('chill', 'fused');
    assert.deepEqual(perfectFused, perfectSplash, 'Perfect dodges a Fused Orb splash exactly as a Burnt one');
    assert.ok(chillFused.preShatterMove < 0.1 && chillFused.dmg >= SUN_FUSED_SHRAPNEL_DAMAGE, 'Chill walks into a Fused Orb splash');
  }
  report.push('Burnt Orb pre-shatter splash prediction + Sunray crossover hysteresis');

  report.push(verifyFusedOrbFormation());
  report.push(verifyCounterOrbLaunchPriority());
  report.push(verifyFusedOrbCombat());
  report.push(verifyFusedOrbAiReads());

  return report.join(' | ');
}
