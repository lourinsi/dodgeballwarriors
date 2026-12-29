import assert from 'node:assert/strict';
import {
  FIGHTER_RADIUS,
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
} from '../src/engine/constants';
import { computeHeuristicAiInput, computeTeacherAiInput } from '../src/engine/ai';
import {
  SUNRAY_RAGE_MELT_DPS,
  ballArrivalSec,
  ballXAfter,
  bestEnemyBoneWallToPop,
  enemyArmedCounterOrbs,
  enemyBoneWallPopScore,
  enemyPeelingCounterOrbs,
  enemySkeletons,
  sunShouldHoldForOrb,
  sunShouldWaitForSolarWind,
  sunrayWeaveTargetX,
} from '../src/engine/ai/tactics';
import { getCourtBounds } from '../src/engine/deathmatch';
import { GameSimulation } from '../src/engine/simulation';
import { createEmptyPlayerInput, type PlayerInput, type Projectile } from '../src/engine/types';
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
  REQUIEM_SKELETON_SPEED_MULT,
  SKELETON_MAX_CHARGE_DEG,
  SKELETON_SOLAR_WIND_MIN_RADIUS,
  SKELETON_SPEED,
  SKELETON_TURN_RAD_PER_SEC,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN,
  SKELLY_NON_BACKWALL_BOUNCE_MAX,
  SKELLY_NON_BACKWALL_BOUNCE_MIN,
} from '../src/engine/warriors/constants/skelly_belly_skills';
import {
  SOLAR_WIND_BURN_SIZE,
  SOLAR_WIND_RADIUS,
  SOLAR_WIND_SHRINK_MULT,
  SOLAR_WIND_SHRINK_SEC,
  SUN_COUNTER_ORB_CURVE_DURATION_SEC,
  SUN_COUNTER_ORB_DAMAGE,
  SUN_COUNTER_ORB_MAX,
  SUN_COUNTER_ORB_MAX_CURVE_DEG,
  SUN_COUNTER_ORB_PEEL_SEC,
  SUN_COUNTER_ORB_RADIUS,
  SUN_COUNTER_ORB_RING_RADIUS,
  SUN_COUNTER_ORB_SIZE_MULT,
  SUN_COUNTER_ORB_SPEED_MULT,
  SUN_COUNTER_ORB_SPIN_DIR,
  SUN_ORB_COOLDOWN_SEC,
  SUNRAY_CANCEL_DELAY_SEC,
  SUNRAY_DURATION_SEC,
  SUNRAY_STEER_SPEED,
} from '../src/engine/warriors/constants/sun_skills';
import {
  sunCounterOrbCatchupDuration,
  sunNextCounterOrbIndex,
  sunReleaseShoulderAngle,
  sunReleaseShoulderOffsetX,
  sunReleaseShoulderSpot,
} from '../src/engine/warriors/sun';
import { sunrayTickDamage } from '../src/engine/warriors/sunray';
import { NET_PROTOCOL_VERSION } from '../src/net/protocol';

const IDLE: PlayerInput = createEmptyPlayerInput();
const CAST_E: PlayerInput = { ...IDLE, ult: true };
const CAST_Q: PlayerInput = { ...IDLE, q: true };

/**
 * Sun Solar Wind burn-orbs, True Slingshot straight-ahead release, Skelly Belly burned-skeleton
 * ascension / steering / Bone Wall 1-hit absorb & AI tactical verification.
 */
export function verifySunCounterOrbs(): string {
  const dt = SIMULATION_STEP_SEC;
  const report: string[] = [];

  // 0. Core constants check
  assert.equal(SUN_COUNTER_ORB_MAX, 8, 'Sun orbiting counter-orb cap is 8');
  assert.equal(SUNRAY_STEER_SPEED, 5.5, 'SUNRAY_STEER_SPEED is 5.5');
  assert.equal(SUN_COUNTER_ORB_SIZE_MULT, 0.8, 'Sun counter-orbs are 0.8x size');
  assert.equal(SUN_COUNTER_ORB_DAMAGE, 10, 'Sun counter-orbs deal 10 flat dmg');
  assert.equal(SUN_COUNTER_ORB_SPEED_MULT, 1.25, 'Sun counter-orbs fly at 1.25x speed');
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
  assert.equal(REQUIEM_SKELETON_SPEED_MULT, 1.25, 'Requiem skeleton speed multiplier is 1.25');
  assert.equal(SKELETON_SPEED * REQUIEM_SKELETON_SPEED_MULT, 5.0, 'Boosted skeleton speed is 5.0');
  assert.equal(BONE_WALL_MAX_HITS, 1, 'Bone Wall is 1-hit full-absorb');
  assert.equal(BONE_WALL_BREAK_SPAWN_SKELETONS, 1, 'Early Bone Wall break spawns 1 skeleton');
  assert.equal(BONE_WALL_EXPIRE_SPAWN_SKELETONS, 2, 'Natural Bone Wall expiration spawns 2 skeletons');
  assert.equal(HELLFIRE_BASE_SIZE_MULT, 0.9, 'Hellfire base size nerfed to 0.90x');
  assert.equal(SIPHON_ATTACK_SIZE_PER_STACK, 0.03, 'Soul Siphon grants +3% attack size per stack');
  assert.equal(SIPHON_GROWTH_PER_STACK, 0.1, 'Soul Siphon body growth rate unchanged (10% per stack)');
  assert.equal(HELLFIRE_TICK_DAMAGE, 5, 'Hellfire tick damage unchanged (5)');
  assert.equal(HELLFIRE_TICK_SEC, 0.25, 'Hellfire tick interval unchanged (0.25s)');

  // 1. Auto & Classic share identical Sunray charging ('sunray_q'), cap=8, CD preserved, straight Q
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
    assert.ok(Math.abs(cdAfterCast - SUN_ORB_COOLDOWN_SEC) < 1e-6, `${mode}: Q put on normal cooldown (${cdAfterCast})`);
    assert.equal(sim.getState().projectiles.length, 0, `${mode}: no simultaneous manual Q ball thrown on Sunray start`);

    // Channel 3.0s -> spawns orbs at t=0, t=1, t=2 (and t=3 if exact) = 3 or 4 orbs
    for (let i = 0; i < 200 && sun.sunrayTimer > 0; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
    }
    assert.equal(sun.sunrayTimer, 0, `${mode}: Sunray ended naturally`);
    const firstChannelOrbs = sun.sunOrbCount;
    assert.ok(firstChannelOrbs >= 3 && firstChannelOrbs <= 4, `${mode}: charged ${firstChannelOrbs} orbs over 3.0s Sunray`);
    assert.equal(sun.sunOrbs.every((o) => o === 'sunray_q'), true, `${mode}: all Sunray orbs tagged 'sunray_q'`);
    assert.equal(sim.getState().fightersHud[0].sunOrbsArmed, true, `${mode}: orbs armed after Sunray`);

    // Cancel mid-cooldown -> remaining Q cooldown preserved naturally (no free reset)
    sun.ultCooldown = 0;
    sun.qCooldown = 0;
    sun.attackTimer = 0;
    sim.stepWithInputs([CAST_E, IDLE], dt);
    const stepsTo150 = Math.round(1.5 / dt);
    for (let i = 0; i < stepsTo150; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    sim.stepWithInputs([CAST_E, IDLE], dt); // cancel at 1.5s
    assert.equal(sun.sunrayTimer, 0, `${mode}: Sunray cancelled at 1.5s`);
    const remCd = mode === 'classic' ? sun.qCooldown : sun.attackTimer;
    assert.ok(remCd > 0.35 && remCd < 0.65, `${mode}: Q retains ~0.5s remaining CD on cancel (${remCd.toFixed(3)})`);

    // Fill up to cap = 8 and confirm never exceeds 8
    sun.sunOrbs = Array.from({ length: 6 }, () => 'sunray_q');
    sun.sunOrbCount = 6;
    sun.ultCooldown = 0;
    sun.qCooldown = 0;
    sun.attackTimer = 0;
    sim.stepWithInputs([CAST_E, IDLE], dt);
    for (let i = 0; i < 200 && sun.sunrayTimer > 0; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    assert.equal(sun.sunOrbCount, SUN_COUNTER_ORB_MAX, `${mode}: capped strictly at ${SUN_COUNTER_ORB_MAX}`);
    assert.equal(sun.sunOrbs.length, SUN_COUNTER_ORB_MAX, `${mode}: sunOrbs array length matches cap ${SUN_COUNTER_ORB_MAX}`);
  }
  report.push('Auto & Classic charging/cap=8/straight-Q');

  // 2. True Slingshot Release geometry: 9 o'clock CW / 3 o'clock CCW mirrored per team, next-in-line selection,
  //    <=0.15s catch-up spin (zero hitbox), strictly straight-ahead 1.25x launch along shoulder lane, clamped bounds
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

    // Next-in-line selection along CW spin (6->7->8->9): orb at 0.75*PI (7:30) beats orb at 1.25*PI (10:30)
    // With 2 orbs at sunOrbAngle = 0.25*PI (4:30) and 1.25*PI (10:30): 0.25*PI sweeps 0.75*PI to PI, 1.25*PI sweeps 1.75*PI
    const pick = sunNextCounterOrbIndex(0.25 * Math.PI, 2, -1, 1);
    assert.equal(pick.index, 0, 'Selects orb next approaching release shoulder along CW spin');
    assert.ok(Math.abs(pick.sweepAngle - 0.75 * Math.PI) < 1e-6, 'Exact forward CW sweep angle to 9 o-clock');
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
    // Place orb 1 ('solar_wind_w') at 0.8*PI (right behind 9 o'clock) and orb 0 at 1.8*PI -> orb 1 goes FIRST!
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
    assert.ok(Math.abs(Math.hypot(firedOrb.vx, firedOrb.vz) - expectedSpeed) < 1e-4, `Speed is 1.25x base (${Math.hypot(firedOrb.vx, firedOrb.vz)} vs ${expectedSpeed})`);
    assert.equal(firedOrb.damage, SUN_COUNTER_ORB_DAMAGE, 'Unified counter-orb damage is 10');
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

    // Verify Sun hugging sideline wall on 0.8x Deathmatch clamps release shoulder cleanly inside court bounds
    // and that 'sunray_q' counter-orbs share the exact unified stats (0.8x radius, 10 dmg, 1.25x speed) with golden visual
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
          assert.equal(p.damage, SUN_COUNTER_ORB_DAMAGE, "'sunray_q' counter-orb deals 10 flat dmg");
          assert.ok(Math.abs(p.radius - SUN_COUNTER_ORB_RADIUS) < 1e-6, "'sunray_q' counter-orb has 0.8x radius");
          assert.ok(
            Math.abs(Math.hypot(p.vx, p.vz) - STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT) < 1e-4,
            "'sunray_q' counter-orb flies at 1.25x speed",
          );
          assert.ok(
            p.x >= bounds.minX + p.radius - 1e-6 && p.x <= bounds.maxX - p.radius + 1e-6,
            `0.8x Deathmatch release shoulder x=${p.x} clamped inside [${bounds.minX + p.radius}, ${bounds.maxX - p.radius}]`,
          );
          verifiedClamped += 1;
        }
      }
    }
    assert.ok(maxConcurrentLaunches <= 1, '0.30s ICD keeps at most 1 orb in catch-up spin at once');
    assert.ok(verifiedClamped >= 1, 'Verified 0.8x Deathmatch sideline-clamped release shoulder');
  }
  report.push('fixed curveball slingshot + unified 0.8x/10dmg/1.25x + burnt visual + 0.8x clamp');

  // 3. Solar Wind projectile burn creates 'solar_wind_w' orb (cap=8), store-first (never self-triggers on burn),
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

    // 3d. Burn cap strictly respected at 8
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
    assert.equal(sun.sunOrbCount, SUN_COUNTER_ORB_MAX, 'Solar Wind burn respects cap=8');
  }
  report.push('Solar Wind burn creation/store-first/cap=8');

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
    for (let i = 0; i < 200 && sun.sunrayTimer > 0; i++) sim.stepWithInputs([IDLE, IDLE], dt);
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

    // Next intercept fires it despite Q disabled, and it hits Cat for unified counter-orb damage (10)!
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
    assert.equal(catHpBefore - cat.hp, SUN_COUNTER_ORB_DAMAGE, 'Q disabled: solar_wind_w orb deals 10 flat counter-orb damage');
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
    for (let i = 0; i < 200 && sun.sunrayTimer > 0; i++) sim.stepWithInputs([IDLE, IDLE], dt);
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

  // 7. KO/reset cleanup + Snapshot round-trip (NET_PROTOCOL_VERSION >= 28)
  assert.ok(NET_PROTOCOL_VERSION >= 28, 'NET_PROTOCOL_VERSION >= 28 for Solar Wind burn orbs & slingshot');
  {
    const host = new GameSimulation(['sun', 'cat'], { seed: 49 });
    host.reset(['sun', 'cat'], 'playing', 'classic');
    const sun = host.getFighterById(0);
    const cat = host.getFighterById(1);
    sun.sunOrbs = ['sunray_q', 'solar_wind_w', 'solar_wind_w'];
    sun.sunOrbCount = 3;
    sun.sunWindArmed = true;
    const b = host.spawnProjectile(cat, { visualType: 'cat_hairball', offsetX: 0 });
    b.x = sun.x;
    b.z = sun.z - SOLAR_WIND_RADIUS + 0.4;
    host.stepWithInputs([IDLE, IDLE], dt);
    const snap = host.exportSnapshot();
    assert.equal(snap.fighters[0].sunOrbCount, 2, 'Snapshot preserves sunOrbCount');
    assert.equal(snap.fighters[0].sunOrbs.length, 2, 'Snapshot preserves sunOrbs array');
    assert.equal(snap.sunOrbLaunches?.length, 1, 'Snapshot preserves sunOrbLaunches');
    const guest = new GameSimulation(['sun', 'cat'], { seed: 99 });
    guest.reset(['sun', 'cat'], 'playing', 'classic');
    guest.applySnapshot(snap);
    assert.equal(guest.getFighterById(0).sunOrbCount, 2, 'Guest receives sunOrbCount');
    assert.equal(guest.getFighterById(0).sunOrbs.length, 2, 'Guest receives sunOrbs');
    assert.equal(guest.getState().sunOrbLaunches.length, 1, 'Guest receives sunOrbLaunches');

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
    assert.equal(host.getState().sunOrbLaunches.length, 0, 'KO clears winding-up launches with no firing');
  }
  report.push('snapshot round-trip v28 + KO/reset cleanup');

  // 8. AI tactics: Sunray Solar Wind wait, Sunray cross-weaving vs 5.0 steer speed,
  //    slingshot shoulder-lane dodging, skeleton steering prediction, and situational Bone Wall popping
  {
    assert.equal(
      SUNRAY_RAGE_MELT_DPS,
      (sunrayTickDamage(0) + sunrayTickDamage(1) + sunrayTickDamage(2) + sunrayTickDamage(3)) / 1.0,
      'SUNRAY_RAGE_MELT_DPS stays synced with sunrayTickDamage',
    );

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

    // 8b. Sun holds soft cancel briefly when next orb finishes within 0.20s
    sim.stepWithInputs([CAST_E, IDLE], dt);
    sun.sunrayTimer = SUNRAY_DURATION_SEC - SUNRAY_CANCEL_DELAY_SEC - 0.1;
    sun.ultWasDown = false;
    sun.qCooldown = 0.1;
    sun.sunOrbCount = 2;
    sun.sunOrbs = ['sunray_q', 'sunray_q'];
    cat.x = 4.2;
    sun.x = -3.8;
    assert.equal(sunShouldHoldForOrb(sun, true), true, 'sunShouldHoldForOrb detects imminent orb');
    const holdIn = computeTeacherAiInput(sim.getState(), 0);
    assert.equal(holdIn.ult, false, 'Sun holds soft cancel briefly to bank imminent orb');
    sun.qCooldown = 0.8;
    const cancelIn = computeTeacherAiInput(sim.getState(), 0);
    assert.equal(cancelIn.ult, true, 'Sun cancels unreachable Sunray when no orb is imminent');

    // 8c. Sunray cross-weaving vs SUNRAY_STEER_SPEED = 5.0: reverses sideways across beam near reachable wall
    const weaveSim = new GameSimulation(['sun', 'cat'], { seed: 51 });
    weaveSim.reset(['sun', 'cat'], 'playing', 'classic');
    const s = weaveSim.getFighterById(0);
    const c = weaveSim.getFighterById(1);
    s.x = 2.0; // beam easily reaches right wall (+4.6)!
    c.x = 3.8; // near reachable right wall (roomAway = 0.8 < 1.35)
    s.ultCooldown = 0;
    weaveSim.stepWithInputs([CAST_E, IDLE], dt);
    s.sunrayX = 2.8; // beam chasing Cat toward +4.6 wall (gap = 1.0 < 1.65)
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
    // 9a. Direct-hit Skeleton Ball bounce (2-3u toward Skelly Belly's side, clamped, no frame-1 double-hit)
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
    assert.ok(
      bounce.distance >= SKELLY_NON_BACKWALL_BOUNCE_MIN - 1e-6 &&
        bounce.distance <= SKELLY_NON_BACKWALL_BOUNCE_MAX + 1e-6,
      `Direct-hit bounce distance ${bounce.distance.toFixed(2)} in [${SKELLY_NON_BACKWALL_BOUNCE_MIN}, ${SKELLY_NON_BACKWALL_BOUNCE_MAX}]`,
    );
    assert.ok(bounce.z > cat.z + 1.5, `Bounced spawn z=${bounce.z.toFixed(2)} sits clearly in front of hit target z=${cat.z.toFixed(2)}`);
    assert.equal(sim.getState().skeletons.some((s) => s.active), false, 'No frame-1 double-hit skeleton on impact tick');
    // Step until bounce lands -> spawns 1st-life skeleton clearly in front of cat without immediate damage
    for (let i = 0; i < 30 && sim.getState().skellyBounces.length > 0; i++) sim.stepWithInputs([IDLE, IDLE], dt);
    const landedSkel = sim.getState().skeletons.find((s) => s.active && s.ownerTeam === 0);
    assert.ok(landedSkel, '1st-life skeleton spawned after bounce');
    assert.equal(landedSkel.latched, false, 'Spawned skeleton is not instantly latched on frame 1');
    assert.equal(cat.hp, hpAfterBall, 'No unavoidable frame-1 double-hit');
    const bounds = getCourtBounds(sim.getState());
    assert.ok(
      landedSkel.x >= bounds.minX && landedSkel.x <= bounds.maxX && landedSkel.z >= bounds.p2BaselineZ && landedSkel.z <= bounds.p1BaselineZ,
      'Landed skeleton clamped inside getCourtBounds(state)',
    );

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

    // 9c. Bone Wall early break -> 1 skeleton vs natural expiration -> 2 skeletons
    for (const earlyBreak of [true, false]) {
      const wSim = new GameSimulation(['skelly_belly', 'cat'], { seed: 63 });
      wSim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
      const skW = wSim.getFighterById(0);
      const caW = wSim.getFighterById(1);
      skW.x = 0;
      caW.x = 0;
      assert.equal(wSim.summonBoneWall(skW), true, 'Bone Wall summoned');
      if (earlyBreak) {
        const shot = wSim.spawnStandardAttack(caW);
        shot.x = 0;
        shot.vx = 0;
        for (let i = 0; i < 80 && wSim.getState().boneWalls.some((w) => w.active); i++) {
          wSim.stepWithInputs([IDLE, IDLE], dt);
        }
      } else {
        for (let i = 0; i < Math.ceil(BONE_WALL_DURATION_SEC / dt) + 5 && wSim.getState().boneWalls.some((w) => w.active); i++) {
          wSim.stepWithInputs([IDLE, IDLE], dt);
        }
      }
      const spawned = wSim.getState().skeletons.filter((s) => s.active && s.sourceSlot === 'w');
      assert.equal(
        spawned.length,
        earlyBreak ? 1 : 2,
        earlyBreak ? 'Early broken Bone Wall spawns exactly 1 skeleton' : 'Naturally expired Bone Wall spawns exactly 2 skeletons',
      );
    }
  }
  report.push('Skelly 2-3u direct-hit bounce + back-wall unchanged + Bone Wall 1-vs-2 spawn');

  // 10. Demzo: 0.90x base Firestorm, 1.00x base Ember Toss, +3%/soul scaling up to 20-stack cap,
  //     unchanged body growth rate, and court-bounds clamping on Standard & 0.8x Deathmatch
  {
    // Pure math checks (0, 4, 20, and >20 cap)
    assert.ok(Math.abs(siphonAttackSizeScale(0) - 1.0) < 1e-9, '0 stacks = 1.00x attack scale');
    assert.ok(Math.abs(siphonAttackSizeScale(4) - 1.12) < 1e-9, '4 stacks = 1.12x attack scale');
    assert.ok(Math.abs(siphonAttackSizeScale(20) - 1.6) < 1e-9, '20 stacks = 1.60x attack scale');
    assert.ok(Math.abs(siphonAttackSizeScale(25) - 1.6) < 1e-9, '>20 stacks capped at 20-stack scale (1.60x)');
    assert.ok(Math.abs(siphonScale(0) - 1.0) < 1e-9 && Math.abs(siphonScale(20) - 3.0) < 1e-9, 'Body growth unchanged (1.0x -> 3.0x)');
    assert.ok(Math.abs(HELLFIRE_HALF_DEPTH - 1.26) < 1e-6, 'Hellfire base half-depth = 0.90 * 1.4 = 1.26');
    assert.ok(Math.abs(HELLFIRE_START_HALF_WIDTH - 0.27) < 1e-6, 'Hellfire base start half-width = 0.90 * 0.3 = 0.27');
    assert.ok(Math.abs(HELLFIRE_END_HALF_WIDTH - 0.63) < 1e-6, 'Hellfire base end half-width = 0.90 * 0.7 = 0.63');
    // At 4 stacks: Firestorm is 0.90 * 1.12 = 1.008x original; at 20 stacks: 0.90 * 1.60 = 1.44x original
    assert.ok(Math.abs(demzoHellfireDimensions(4).endHalfWidth - 0.7 * 1.008) < 1e-6, '4 stacks Firestorm = 1.008x original');
    assert.ok(Math.abs(demzoHellfireDimensions(20).endHalfWidth - 0.7 * 1.44) < 1e-6, '20 stacks Firestorm = 1.44x original');
    assert.ok(Math.abs(demzoEmberRadius(0) - STANDARD_ATTACK_RADIUS) < 1e-6, '0 stacks Ember Toss = 1.00x');
    assert.ok(Math.abs(demzoEmberRadius(20) - STANDARD_ATTACK_RADIUS * 1.6) < 1e-6, '20 stacks Ember Toss = 1.60x');

    // Live simulation: verify hitboxes, attackScale, and bounds clamping on Standard & 0.8x Deathmatch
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

  return report.join(' | ');
}
