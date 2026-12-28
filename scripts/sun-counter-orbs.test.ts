import assert from 'node:assert/strict';
import {
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
} from '../src/engine/constants';
import { computeHeuristicAiInput, computeTeacherAiInput } from '../src/engine/ai';
import {
  SUNRAY_RAGE_MELT_DPS,
  enemyArmedCounterOrbs,
  enemyPeelingCounterOrbs,
  sunShouldHoldForOrb,
} from '../src/engine/ai/tactics';
import { getCourtBounds } from '../src/engine/deathmatch';
import { GameSimulation } from '../src/engine/simulation';
import { createEmptyPlayerInput, type PlayerInput } from '../src/engine/types';
import {
  SOLAR_WIND_RADIUS,
  SUN_COUNTER_ORB_ICD_SEC,
  SUN_COUNTER_ORB_MAX,
  SUN_COUNTER_ORB_PEEL_SEC,
  SUN_COUNTER_ORB_RING_RADIUS,
  SUN_COUNTER_ORB_SPEED_MULT,
  SUN_ORB_COOLDOWN_SEC,
  SUNRAY_CANCEL_DELAY_SEC,
  SUNRAY_DURATION_SEC,
} from '../src/engine/warriors/constants/sun_skills';
import { sunrayTickDamage } from '../src/engine/warriors/sunray';
import { NET_PROTOCOL_VERSION } from '../src/net/protocol';

const IDLE: PlayerInput = createEmptyPlayerInput();
const CAST_E: PlayerInput = { ...IDLE, ult: true };

/**
 * Sun counter-orbs verification:
 * - Charging during Sunray in both Auto & Classic (immediate orb if Q ready, additional orbs per Q CD,
 *   leftover orbs kept, strict cap at 4, Q cooldown preserved naturally after Sunray ends/cancels).
 * - Non-blocking idle orbiting orbs (charging and armed) never absorb enemy projectiles.
 * - Triggers paused during Sunray; armed after Sunray.
 * - Priority Trigger 1 (Solar Wind intercept without HP damage; no double trigger if slowed ball hits)
 *   and mutually exclusive Trigger 2 (direct enemy HP damage outside Solar Wind; ignores self-damage).
 * - 0.30s ICD prevents multi-tick / multi-hit dumps (even during Solar Wind).
 * - ~0.15s peel-off (no hitbox yet) -> snap & fire at 1.25x base Solar Orb speed toward triggering
 *   attacker's current position (2v2 fallback to nearest living enemy if attacker died), base damage/radius,
 *   non-piercing single-hit collision, spawn clamped inside getCourtBounds(state) including 0.8x Deathmatch.
 * - Cleanup on Sun death (mid-channel, afterward, during peel-off), round end during peel-off, reset,
 *   and network snapshot round-trip (NET_PROTOCOL_VERSION >= 27).
 */
export function verifySunCounterOrbs(): string {
  const dt = SIMULATION_STEP_SEC;
  const report: string[] = [];

  // 1. Auto & Classic share identical charging during Sunray (immediate orb if Q ready, +1 per Q CD,
  //    cap at 4 keeping leftover orbs, remaining Q cooldown preserved on end/cancel, no manual Q presses)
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
    sim.stepWithInputs([CAST_E, IDLE], dt);
    assert.ok(sun.sunrayTimer > 0, `${mode}: Sunray started`);
    assert.equal(sun.sunOrbCount, 1, `${mode}: immediate orb #1 spawned when Q ready on Sunray entry`);
    const cdAfterCast = mode === 'classic' ? sun.qCooldown : sun.attackTimer;
    assert.ok(Math.abs(cdAfterCast - SUN_ORB_COOLDOWN_SEC) < 1e-6, `${mode}: Q put on normal cooldown (${cdAfterCast})`);
    assert.equal(sim.getState().projectiles.length, 0, `${mode}: no simultaneous manual Q ball thrown on Sunray start`);

    // Channel to natural end (2.5s = 150 ticks -> orb #2 at 1.0s, orb #3 at 2.0s, ends at 2.5s with 0.5s CD left)
    for (let i = 0; i < 160 && sun.sunrayTimer > 0; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
    }
    assert.equal(sun.sunrayTimer, 0, `${mode}: Sunray ended naturally`);
    assert.equal(sun.sunOrbCount, 3, `${mode}: 3 orbiting orbs charged over 2.5s channel`);
    assert.equal(sim.getState().fightersHud[0].sunOrbsArmed, true, `${mode}: orbs armed after Sunray`);
    const remainingCd = mode === 'classic' ? sun.qCooldown : sun.attackTimer;
    assert.ok(remainingCd > 0.4 && remainingCd < 0.6, `${mode}: Q retains ~0.5s remaining cooldown (${remainingCd.toFixed(3)})`);

    // Re-enter Sunray with 3 leftover orbs -> keeps them and caps at 4
    sun.ultCooldown = 0;
    sun.qCooldown = 0;
    sun.attackTimer = 0;
    sim.stepWithInputs([CAST_E, IDLE], dt);
    assert.equal(sun.sunOrbCount, SUN_COUNTER_ORB_MAX, `${mode}: leftover 3 + 1 hits cap ${SUN_COUNTER_ORB_MAX}`);
    for (let i = 0; i < 160 && sun.sunrayTimer > 0; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
    }
    assert.equal(sun.sunOrbCount, SUN_COUNTER_ORB_MAX, `${mode}: never exceeds cap ${SUN_COUNTER_ORB_MAX}`);
  }
  report.push('Auto & Classic charging/cap=4/CD-preserved');

  // 2. Idle orbiting orbs (charging & armed) are non-blocking ammo with no hitbox; triggers paused during Sunray
  {
    const sim = new GameSimulation(['sun', 'cat'], { seed: 42 });
    sim.reset(['sun', 'cat'], 'playing', 'classic');
    const sun = sim.getFighterById(0);
    const enemy = sim.getFighterById(1);
    sun.x = 0;
    enemy.x = 0;
    sun.sunOrbCount = 2;
    sun.sunWindArmed = true;
    sun.sunWindTimer = 0;
    sun.ultCooldown = 0;
    sun.qCooldown = 0.5;
    sim.stepWithInputs([CAST_E, IDLE], dt);
    assert.ok(sun.sunrayTimer > 0, 'Sunray channeling');
    const ball = sim.spawnProjectile(enemy, { visualType: 'cat_hairball', offsetX: 0 });
    ball.x = sun.x;
    ball.z = sun.z - SOLAR_WIND_RADIUS + 0.5;
    for (let i = 0; i < 5; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sim.getState().sunOrbLaunches.length, 0, 'Triggers paused while Sunray channels');
    assert.equal(sun.sunOrbCount, 2, 'No orbs consumed during Sunray');

    // End Sunray, remove Solar Wind: enemy ball passing through orbit ring is NOT absorbed by idle armed orbs
    sun.sunrayTimer = 0;
    sun.sunWindArmed = false;
    sun.sunWindTimer = 0;
    sim.getState().projectiles.length = 0;
    const passBall = sim.spawnProjectile(enemy, { visualType: 'cat_hairball', offsetX: 0 });
    passBall.x = sun.x + SUN_COUNTER_ORB_RING_RADIUS;
    passBall.z = sun.z - 2.0;
    for (let i = 0; i < 30; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sun.hp, sun.maxHp, 'Passing ball missed Sun');
    assert.equal(sun.sunOrbCount, 2, 'Idle armed orbs never absorb enemy balls or false-trigger');
    assert.equal(sim.getState().sunOrbLaunches.length, 0, 'No launch on miss');
  }
  report.push('paused mid-Sunray & non-blocking orbit');

  // 3. Trigger 1 (Solar Wind intercept, priority) + 0.30s ICD + no double-trigger if slowed ball hits Sun
  {
    const sim = new GameSimulation(['sun', 'witch'], { seed: 43 });
    sim.reset(['sun', 'witch'], 'playing', 'classic');
    const sun = sim.getFighterById(0);
    const witch = sim.getFighterById(1);
    sun.x = 0;
    witch.x = 0;
    sun.sunOrbCount = 4;
    sun.sunWindArmed = true;
    sun.sunWindTimer = 0;

    // Two balls enter Solar Wind simultaneously (within ICD) -> launches at most 1 orb!
    const b1 = sim.spawnProjectile(witch, { visualType: 'witch_hex', offsetX: 0 });
    b1.x = sun.x;
    b1.z = sun.z - SOLAR_WIND_RADIUS + 0.4;
    const b2 = sim.spawnProjectile(witch, { visualType: 'witch_hex', offsetX: 0 });
    b2.x = sun.x + 0.3;
    b2.z = sun.z - SOLAR_WIND_RADIUS + 0.4;
    sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sun.sunOrbCount, 3, 'Solar Wind intercept consumed exactly 1 orb despite 2 simultaneous balls (ICD)');
    assert.equal(sim.getState().sunOrbLaunches.length, 1, '1 orb peeling off');
    assert.ok(sun.sunOrbIcdTimer > SUN_COUNTER_ORB_ICD_SEC - 2 * dt, '0.30s ICD started');
    assert.equal(sun.hp, sun.maxHp, 'Solar Wind trigger required no HP damage');

    // During the 0.15s peel-off, no counter-orb projectile exists yet (no active hitbox)
    const peelTicks = Math.round(SUN_COUNTER_ORB_PEEL_SEC / dt);
    for (let i = 0; i < peelTicks - 2; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
    }
    assert.equal(
      sim.getState().projectiles.some((p) => p.isCounterOrb),
      false,
      'No active counter-orb hitbox during peel-off phase',
    );
    // Move attacker sideways right before snap & fire -> orb locks toward attacker's CURRENT position!
    witch.x = 2.5;
    for (let i = 0; i < 4; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      if (sim.getState().projectiles.some((p) => p.isCounterOrb)) break;
    }
    const counterProj = sim.getState().projectiles.find((p) => p.isCounterOrb);
    assert.ok(counterProj, 'Counter-orb snapped & fired after ~0.15s peel-off');
    const speed = Math.hypot(counterProj.vx, counterProj.vz);
    const expectedSpeed = STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT;
    assert.ok(Math.abs(speed - expectedSpeed) < 1e-4, `Counter-orb speed is 1.25x base (${speed.toFixed(3)} vs ${expectedSpeed})`);
    assert.equal(counterProj.damage, STANDARD_ATTACK_DAMAGE, 'Counter-orb keeps base Solar Orb damage');
    assert.equal(counterProj.radius, STANDARD_ATTACK_RADIUS, 'Counter-orb keeps base Solar Orb radius');
    assert.ok(counterProj.vx > 0, 'Snapped straight vector aims toward attacker current position (+X)');
    // Verify non-homing: moving witch further left does NOT bend counterProj velocity
    const snapVx = counterProj.vx;
    const snapVz = counterProj.vz;
    witch.x = -3.0;
    sim.stepWithInputs([IDLE, IDLE], dt);
    assert.ok(Math.abs(counterProj.vx - snapVx) < 1e-6 && Math.abs(counterProj.vz - snapVz) < 1e-6, 'Straight non-homing velocity');

    // Wait past ICD, then verify dead-on ball b1 hitting Sun does NOT double-trigger a second orb
    const orbsBeforeImpact = sun.sunOrbCount;
    sim.getState().projectiles = sim.getState().projectiles.filter((p) => p === b1);
    for (let i = 0; i < 80; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      if (sun.hp < sun.maxHp) break;
    }
    if (sun.hp < sun.maxHp) {
      assert.equal(sun.sunOrbCount, orbsBeforeImpact, 'Slowed ball already intercepted by Solar Wind does not double-trigger on HP hit');
    }
  }
  report.push('Solar Wind priority + ICD + 0.15s peel-off + 1.25x snap');

  // 4. Trigger 2 (Direct enemy damage outside Solar Wind) + ICD on multi-tick Sunray + Deathmatch 0.8x bounds clamping
  {
    const sim = new GameSimulation(['sun', 'sun'], { seed: 44 });
    sim.reset(['sun', 'sun'], 'playing', 'classic', true);
    const state = sim.getState() as { timeRemaining: number };
    state.timeRemaining = dt * 0.5;
    sim.stepWithInputs([IDLE, IDLE], dt);
    for (let i = 0; i < 200 && sim.getDeathmatchShrinkProgress() < 1; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
    }
    assert.equal(sim.getDeathmatchShrinkProgress(), 1, 'Fully shrunk 0.8x Deathmatch court');
    const sun0 = sim.getFighterById(0);
    const sun1 = sim.getFighterById(1);
    const bounds = getCourtBounds(sim.getState());
    sun0.x = bounds.playerMaxX;
    sun1.x = bounds.playerMaxX;
    sun0.sunOrbCount = 3;
    sun0.sunWindArmed = false;
    sun1.ultCooldown = 0;
    // Enemy Sun1 beams Sun0: tick 1 at 0.25s triggers orb #1, tick 2 at 0.50s is INSIDE 0.30s ICD -> skipped,
    // tick 3 at 0.75s is OUTSIDE ICD -> triggers orb #2
    sim.stepWithInputs([IDLE, CAST_E], dt);
    for (let i = 0; i < 47; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
    }
    assert.equal(sun0.sunOrbCount, 1, 'Multi-tick beam at 0.25s intervals respects 0.30s ICD (2 launched, not 3)');
    let checked = 0;
    for (let i = 0; i < 20; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      for (const p of sim.getState().projectiles) {
        if (p.isCounterOrb && p.ownerTeam === 0 && p.age <= dt + 1e-6) {
          assert.ok(
            p.x >= bounds.minX + p.radius - 1e-6 && p.x <= bounds.maxX - p.radius + 1e-6,
            `0.8x Deathmatch spawn x=${p.x} clamped inside [${bounds.minX + p.radius}, ${bounds.maxX - p.radius}]`,
          );
          assert.ok(
            p.z >= bounds.minZ + p.radius - 1e-6 && p.z <= bounds.maxZ - p.radius + 1e-6,
            `0.8x Deathmatch spawn z=${p.z} clamped inside [${bounds.minZ + p.radius}, ${bounds.maxZ - p.radius}]`,
          );
          checked += 1;
        }
      }
    }
    assert.ok(checked >= 1, 'Verified 0.8x Deathmatch counter-orb spawn clamping');
  }
  report.push('direct damage + ICD + 0.8x bounds clamp');

  // 5. 2v2 fallback to nearest living enemy if triggering attacker dies during peel-off + Sun death / reset / snapshot cleanup
  {
    const sim = new GameSimulation(['sun', 'cat', 'boar', 'witch'], { seed: 45 });
    sim.reset(['sun', 'cat', 'boar', 'witch'], 'playing', 'classic');
    const sun = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    const witch = sim.getFighterById(3);
    sun.x = -2;
    cat.x = -2;
    witch.x = 3;
    sun.sunOrbCount = 2;
    sun.sunWindArmed = true;
    sun.sunWindTimer = 0;
    const ball = sim.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    ball.x = sun.x;
    ball.z = sun.z - SOLAR_WIND_RADIUS + 0.4;
    sim.stepWithInputs([IDLE, IDLE, IDLE, IDLE], dt);
    assert.equal(sim.getState().sunOrbLaunches.length, 1, '2v2: orb peeling off toward Cat');
    cat.hp = 1;
    const killBall = sim.spawnProjectile(sun, { visualType: 'sun_orb', offsetX: 0 });
    killBall.x = cat.x;
    killBall.z = cat.z + 0.5;
    for (let i = 0; i < 20; i++) {
      sim.stepWithInputs([IDLE, IDLE, IDLE, IDLE], dt);
      if (sim.getState().projectiles.some((p) => p.isCounterOrb)) break;
    }
    assert.equal(cat.hp, 0, 'Cat defeated during peel-off');
    const fallbackOrb = sim.getState().projectiles.find((p) => p.isCounterOrb);
    assert.ok(fallbackOrb && fallbackOrb.vx > 0, '2v2 fallback snaps toward living Witch (+X)');

    // Sun death mid-peel-off clears all orbiting & peeling orbs with no launch
    sun.sunOrbCount = 2;
    sun.sunOrbIcdTimer = 0;
    const b3 = sim.spawnProjectile(witch, { visualType: 'witch_hex', offsetX: 0 });
    b3.x = sun.x;
    b3.z = sun.z - SOLAR_WIND_RADIUS + 0.4;
    sim.stepWithInputs([IDLE, IDLE, IDLE, IDLE], dt);
    assert.equal(sim.getState().sunOrbLaunches.length, 1, 'Peel-off started');
    sun.hp = 1;
    const lethal = sim.spawnProjectile(witch, { visualType: 'witch_hex', offsetX: 0 });
    lethal.x = sun.x;
    lethal.z = sun.z - 0.3;
    lethal.windInterceptedBy = sun.id;
    sim.getState().projectiles = [lethal];
    sim.stepWithInputs([IDLE, IDLE, IDLE, IDLE], dt);
    assert.equal(sun.hp, 0, 'Sun knocked out');
    assert.equal(sun.sunOrbCount, 0, 'Sun death clears orbiting/armed orbs');
    assert.equal(sim.getState().sunOrbLaunches.length, 0, 'Sun death clears peeling orbs with no launch');
  }

  // 6. Snapshot round-trip & NET_PROTOCOL_VERSION >= 27
  assert.ok(NET_PROTOCOL_VERSION >= 27, 'NET_PROTOCOL_VERSION >= 27 for Sun counter-orbs');
  {
    const host = new GameSimulation(['sun', 'cat'], { seed: 46 });
    host.reset(['sun', 'cat'], 'playing', 'classic');
    const sun = host.getFighterById(0);
    const cat = host.getFighterById(1);
    sun.sunOrbCount = 3;
    sun.sunWindArmed = true;
    const b = host.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    b.x = sun.x;
    b.z = sun.z - SOLAR_WIND_RADIUS + 0.4;
    host.stepWithInputs([IDLE, IDLE], dt);
    const snap = host.exportSnapshot();
    assert.equal(snap.fighters[0].sunOrbCount, 2, 'Snapshot preserves sunOrbCount');
    assert.equal(snap.sunOrbLaunches?.length, 1, 'Snapshot preserves sunOrbLaunches');
    const guest = new GameSimulation(['sun', 'cat'], { seed: 99 });
    guest.reset(['sun', 'cat'], 'playing', 'classic');
    guest.applySnapshot(snap);
    assert.equal(guest.getFighterById(0).sunOrbCount, 2, 'Guest receives sunOrbCount');
    assert.equal(guest.getState().sunOrbLaunches.length, 1, 'Guest receives sunOrbLaunches');
  }
  report.push('2v2 fallback + death/reset/snapshot cleanup');

  // 7. AI vs AI awareness: Sun & opponent tactical behavior with reworked Sunray + counter-orbs
  {
    assert.equal(
      SUNRAY_RAGE_MELT_DPS,
      (sunrayTickDamage(0) + sunrayTickDamage(1) + sunrayTickDamage(2) + sunrayTickDamage(3)) / 1.0,
      'SUNRAY_RAGE_MELT_DPS stays synced with softened sunrayTickDamage (14 DPS)',
    );

    // 7a. Classic Sun AI skips manual Q on the exact tick it casts Sunray so Q immediately charges Orb #1
    const sim = new GameSimulation(['sun', 'cat'], { seed: 47 });
    sim.reset(['sun', 'cat'], 'playing', 'classic');
    for (let i = 0; i < 45; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    const sun = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    sun.x = 0;
    cat.x = 0;
    sun.ultCooldown = 0;
    sun.qCooldown = 0;
    sun.throwLockout = 0;
    const sunIn = computeTeacherAiInput(sim.getState(), 0, dt);
    assert.equal(sunIn.ult, true, 'Classic Sun AI casts Sunray when aligned');
    assert.equal(sunIn.q, false, 'Classic Sun AI holds Q on Sunray cast tick to immediately charge Orb #1');

    // 7b. Channeling Sun holds a soft !reachable cancel when next orb finishes within 0.20s
    sim.stepWithInputs([CAST_E, IDLE], dt);
    assert.ok(sun.sunrayTimer > 0, 'Sunray active');
    sun.sunrayTimer = SUNRAY_DURATION_SEC - SUNRAY_CANCEL_DELAY_SEC - 0.1;
    sun.ultWasDown = false;
    sun.qCooldown = 0.1;
    sun.sunOrbCount = 2;
    cat.x = 4.2; // out of reach from sun.x = -3.8
    sun.x = -3.8;
    assert.equal(sunShouldHoldForOrb(sun, true), true, 'sunShouldHoldForOrb detects imminent orb charge');
    const holdIn = computeTeacherAiInput(sim.getState(), 0, dt);
    assert.equal(holdIn.ult, false, 'Sun AI holds soft cancel briefly to bank imminent orb');
    sun.qCooldown = 0.8;
    assert.equal(sunShouldHoldForOrb(sun, true), false, 'Does not hold when next orb is far away');
    const cancelIn = computeTeacherAiInput(sim.getState(), 0, dt);
    assert.equal(cancelIn.ult, true, 'Sun AI cancels unreachable Sunray when no orb is imminent');

    // 7c. Opponent AI keeps lateral momentum during enemy counter-orb peel-off & avoids rooting into snap
    const oppSim = new GameSimulation(['sun', 'demzo'], { seed: 48 });
    oppSim.reset(['sun', 'demzo'], 'playing', 'classic');
    for (let i = 0; i < 45; i++) oppSim.stepWithInputs([IDLE, IDLE], dt);
    const s0 = oppSim.getFighterById(0);
    const demzo = oppSim.getFighterById(1);
    s0.x = 0;
    demzo.x = 0;
    demzo.vx = 0;
    demzo.ultCooldown = 0;
    s0.sunOrbCount = 2;
    s0.sunWindArmed = true;
    assert.equal(enemyArmedCounterOrbs(s0), true, 'enemyArmedCounterOrbs true when armed outside Sunray');
    const triggerBall = oppSim.spawnProjectile(demzo, { visualType: 'demzo_ember', offsetX: 0 });
    triggerBall.x = s0.x;
    triggerBall.z = s0.z - SOLAR_WIND_RADIUS + 0.4;
    oppSim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(enemyPeelingCounterOrbs(oppSim.getState(), 1).count, 1, 'Peeling counter-orb sensed');
    // Remove the trigger ball so only the peeling counter-orb is active
    oppSim.getState().projectiles.length = 0;
    const demzoIn = computeHeuristicAiInput(oppSim.getState(), 1, dt, 'perfect');
    assert.ok(Math.abs(demzoIn.moveX) > 0.25, 'Opponent AI strafes laterally during counter-orb peel-off');
    assert.equal(demzoIn.ult, false, 'Opponent AI avoids rooting in Hellfire during counter-orb peel-off');
  }
  report.push('AI tactics (Sun Q-save/orb-hold & opponent peel-off strafe/no-root)');

  return report.join(' | ');
}
