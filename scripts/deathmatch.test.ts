import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { computeAiInput } from '../src/engine/ai';
import { loadTrainedWeights } from '../src/engine/ai/policyNet';
import { computeSlotAiInput, teamAiView } from '../src/engine/ai/teamView';
import {
  ARENA_HALF_LENGTH,
  ARENA_HALF_WIDTH,
  ARENA_LENGTH,
  ARENA_WIDTH,
  CENTER_LINE_Z,
  FIGHTER_MAX_HP,
  FIGHTER_RADIUS,
  MATCH_DURATION_SEC,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
  SIMULATION_STEP_SEC,
} from '../src/engine/constants';
import { COURT_1V1, COURT_2V2, aiCourtOf, spawnXForSlot } from '../src/engine/court';
import {
  COURT_1V1_DEATHMATCH,
  COURT_2V2_DEATHMATCH,
  DEATHMATCH_LENGTH_SCALE,
  DEATHMATCH_OVERTIME_DURATION_SEC,
  DEATHMATCH_SHRINK_DURATION_SEC,
  DEATHMATCH_WIDTH_SCALE,
  getActiveCourtBounds,
  getCourtBounds,
  getSunrayLength,
  gkSwordStickZ,
  godsHandEdgeX,
  godsHandPunchX,
  godsHandThrowX,
  interpolateCourtBounds,
  skeletonAscendZ,
  sunrayLengthForCourt,
} from '../src/engine/deathmatch';
import { GameSimulation } from '../src/engine/simulation';
import {
  createEmptyPlayerInput,
  type AiDifficulty,
  type GameplayMode,
  type GameState,
  type PlayerInput,
  type SimEvent,
} from '../src/engine/types';
import { BOAR_MUD_PUDDLE_RADIUS } from '../src/engine/warriors/constants/boar_skills';
import { CAT_YARN_PATCH_HALF_WIDTH } from '../src/engine/warriors/constants/cat_skills';
import { QUICK_STEP_DODGE_DIST } from '../src/engine/warriors/constants/fastboy_skills';
import {
  GK_PARRY_SEC,
  GK_SWORD_STICK_Z,
  GODS_HAND_DAMAGE,
  GODS_HAND_EDGE_X,
  GODS_HAND_PUNCH_X,
  GODS_HAND_THROW_X,
  GODS_HAND_WALL_DAMAGE,
} from '../src/engine/warriors/constants/gods_knight_skills';
import { SKELETON_ASCEND_Z, SKELETON_RADIUS } from '../src/engine/warriors/constants/skelly_belly_skills';
import { boneWallLineZ } from '../src/engine/warriors/skellyBelly';
import {
  BASE_SUNRAY_LENGTH,
  SUNRAY_COURT_SCALE_FACTOR,
  SUNRAY_DURATION_SEC,
  SUNRAY_HALF_WIDTH,
  SUNRAY_MUZZLE_OFFSET,
  SUNRAY_TICK_SEC,
} from '../src/engine/warriors/constants/sun_skills';
import { WITCH_RITUAL_CIRCLE_WIDTH_FRAC } from '../src/engine/warriors/constants/witch_skills';
import { fighterSunrayBeam, sunrayLaneBeam, sunrayTickDamage } from '../src/engine/warriors/sunray';
import { GameSession } from '../src/game/session';

const DT = SIMULATION_STEP_SEC;
const IDLE = createEmptyPlayerInput();

function close(actual: number, expected: number, message: string, eps = 1e-6): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${message}: expected ${expected}, got ${actual} (diff=${Math.abs(actual - expected)})`,
  );
}

/**
 * Steps a classic-mode Deathmatch simulation with idle inputs past the 1-minute regulation timer
 * and through the smooth court-shrink transition so True Deathmatch (0.7x, 30s overtime) is fully active.
 */
function advanceToDeathmatchOvertime(sim: GameSimulation): SimEvent[] {
  const count = sim.getState().fighters.length;
  const idleAll = Array.from({ length: count }, () => IDLE);
  const events: SimEvent[] = [];
  const maxRegTicks = Math.round(MATCH_DURATION_SEC / DT) + 5;
  for (let t = 0; t < maxRegTicks && !sim.isDeathmatchActive(); t++) {
    sim.stepWithInputs(idleAll, DT);
    events.push(...sim.drainEvents());
  }
  assert.equal(sim.isDeathmatchActive(), true, 'True Deathmatch must activate after 1-minute regulation');
  const shrinkTicks = Math.ceil(DEATHMATCH_SHRINK_DURATION_SEC / DT) + 2;
  for (let t = 0; t < shrinkTicks; t++) {
    sim.stepWithInputs(idleAll, DT);
    events.push(...sim.drainEvents());
  }
  assert.equal(sim.getDeathmatchShrinkProgress(), 1, 'Court shrink must complete to 1.0');
  return events;
}

/**
 * 1. Exact 0.7x scaling: Deathmatch court width & length are strictly 30% shorter (0.7x) than
 *    standard across both 1v1 and 2v2, while standard mode remains exact 1.0x.
 */
export function verifyDeathmatchBoundsScaling(): string {
  assert.equal(DEATHMATCH_WIDTH_SCALE, 0.7, 'DEATHMATCH_WIDTH_SCALE must be 0.7');
  assert.equal(DEATHMATCH_LENGTH_SCALE, 0.7, 'DEATHMATCH_LENGTH_SCALE must be 0.7');

  // Standard 1v1 & 2v2 remain exact 1.0x singletons
  assert.equal(getCourtBounds(false), COURT_1V1, 'Standard 1v1 returns exact COURT_1V1');
  assert.equal(getCourtBounds(false, '2v2'), COURT_2V2, 'Standard 2v2 returns exact COURT_2V2');
  assert.equal(COURT_1V1.isDeathmatch, false);
  assert.equal(COURT_2V2.isDeathmatch, false);
  assert.equal(COURT_1V1.width, ARENA_WIDTH);
  assert.equal(COURT_1V1.halfWidth, ARENA_HALF_WIDTH);
  assert.equal(COURT_1V1.length, ARENA_LENGTH);
  assert.equal(COURT_1V1.p1BaselineZ, P1_BASELINE_Z);
  assert.equal(COURT_1V1.p2BaselineZ, P2_BASELINE_Z);

  // 1v1 Deathmatch: strictly 0.7x width and 0.7x length
  const dm1v1 = getCourtBounds(true, '1v1');
  assert.equal(dm1v1, COURT_1V1_DEATHMATCH);
  assert.equal(dm1v1.isDeathmatch, true);
  assert.equal(dm1v1.format, '1v1');
  close(dm1v1.width / COURT_1V1.width, 0.7, '1v1 Deathmatch width ratio');
  close(dm1v1.length / COURT_1V1.length, 0.7, '1v1 Deathmatch length ratio');
  close(dm1v1.width, 7.0, '1v1 Deathmatch width');
  close(dm1v1.halfWidth, 3.5, '1v1 Deathmatch halfWidth');
  close(dm1v1.minX, -3.5, '1v1 Deathmatch minX');
  close(dm1v1.maxX, 3.5, '1v1 Deathmatch maxX');
  close(dm1v1.length, 11.2, '1v1 Deathmatch length');
  close(dm1v1.halfLength, 5.6, '1v1 Deathmatch halfLength');
  close(dm1v1.minZ, -5.6, '1v1 Deathmatch minZ');
  close(dm1v1.maxZ, 5.6, '1v1 Deathmatch maxZ');
  close(dm1v1.playerMinX, PLAYER_MIN_X * 0.7, '1v1 Deathmatch playerMinX (-2.94)');
  close(dm1v1.playerMaxX, PLAYER_MAX_X * 0.7, '1v1 Deathmatch playerMaxX (+2.94)');
  close(dm1v1.p1BaselineZ, P1_BASELINE_Z * 0.7, '1v1 Deathmatch p1BaselineZ (+4.34)');
  close(dm1v1.p2BaselineZ, P2_BASELINE_Z * 0.7, '1v1 Deathmatch p2BaselineZ (-4.34)');
  assert.equal(dm1v1.centerLineZ, CENTER_LINE_Z, 'Center line remains at z = 0');

  // 2v2 Deathmatch: strictly 0.7x of 2v2 width and 0.7x of 2v2 length
  const dm2v2 = getCourtBounds(true, '2v2');
  assert.equal(dm2v2, COURT_2V2_DEATHMATCH);
  assert.equal(dm2v2.isDeathmatch, true);
  assert.equal(dm2v2.format, '2v2');
  close(dm2v2.width / COURT_2V2.width, 0.7, '2v2 Deathmatch width ratio');
  close(dm2v2.length / COURT_2V2.length, 0.7, '2v2 Deathmatch length ratio');
  close(dm2v2.halfWidth, COURT_2V2.halfWidth * 0.7, '2v2 Deathmatch halfWidth (4.2)');
  close(dm2v2.halfLength, COURT_2V2.halfLength * 0.7, '2v2 Deathmatch halfLength (5.6)');
  close(dm2v2.playerMinX, COURT_2V2.playerMinX * 0.7, '2v2 Deathmatch playerMinX (-3.528)');
  close(dm2v2.playerMaxX, COURT_2V2.playerMaxX * 0.7, '2v2 Deathmatch playerMaxX (+3.528)');
  close(dm2v2.p1BaselineZ, P1_BASELINE_Z * 0.7, '2v2 Deathmatch p1BaselineZ');
  close(dm2v2.p2BaselineZ, P2_BASELINE_Z * 0.7, '2v2 Deathmatch p2BaselineZ');

  // GameState exposure: Deathmatch starts on regular 1.0x court, shrinks after 60s for 30s overtime
  const sim = new GameSimulation(['cat', 'boar'], { deathmatch: true });
  sim.reset(['cat', 'boar'], 'playing', 'classic', true);
  assert.equal(sim.isDeathmatch(), true);
  assert.equal(sim.isDeathmatchActive(), false, 'Deathmatch overtime is not active at match start');
  assert.equal(sim.getDeathmatchShrinkProgress(), 0, 'Shrink progress starts at 0');
  assert.equal(sim.getCourt(), COURT_1V1, 'Deathmatch starts with regular 1.0x map size');
  assert.equal(sim.getState().isDeathmatch, true);
  assert.equal(sim.getState().deathmatchActive, false);
  assert.equal(sim.getState().courtBounds, COURT_1V1);
  assert.equal(getCourtBounds(sim.getState()), COURT_1V1);
  assert.equal(getActiveCourtBounds(sim.getState()), COURT_1V1);
  assert.equal(aiCourtOf(sim.getState()), COURT_1V1);

  // Standard match rules during regulation: 100 HP, 60s timer
  assert.equal(sim.getState().timeRemaining, MATCH_DURATION_SEC);
  assert.equal(sim.getState().fighters[0].maxHp, FIGHTER_MAX_HP);
  assert.equal(sim.getState().fighters[1].maxHp, FIGHTER_MAX_HP);

  // Run 60s regulation: stays 1.0x until 0:00, then emits deathmatch_start and starts 30s overtime
  const regTicks = Math.round(MATCH_DURATION_SEC / DT);
  let dmStartCount = 0;
  let elapsedRegTicks = 0;
  for (let t = 0; t < regTicks + 5 && !sim.isDeathmatchActive(); t++) {
    assert.equal(sim.getCourt(), COURT_1V1, `Court remains 1.0x during regulation tick ${t}`);
    sim.stepWithInputs([IDLE, IDLE], DT);
    elapsedRegTicks += 1;
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'deathmatch_start') dmStartCount += 1;
    }
  }
  assert.ok(elapsedRegTicks >= regTicks && elapsedRegTicks <= regTicks + 2, `Regulation lasted ~60s (${elapsedRegTicks} ticks)`);
  assert.equal(dmStartCount, 1, 'deathmatch_start emitted exactly once when 1-minute timer ends');
  assert.equal(sim.getState().status, 'playing', 'Match continues into Deathmatch overtime instead of ending');
  assert.equal(sim.isDeathmatchActive(), true, 'True Deathmatch is now active');
  close(sim.getState().timeRemaining, DEATHMATCH_OVERTIME_DURATION_SEC, 'Overtime timer starts at 30s');

  // Verify smooth shrinking effect midway through DEATHMATCH_SHRINK_DURATION_SEC
  const halfShrinkTicks = Math.round((DEATHMATCH_SHRINK_DURATION_SEC * 0.5) / DT);
  for (let t = 0; t < halfShrinkTicks; t++) {
    sim.stepWithInputs([IDLE, IDLE], DT);
    sim.drainEvents();
  }
  const midCourt = sim.getCourt();
  assert.ok(
    midCourt.width < COURT_1V1.width && midCourt.width > COURT_1V1_DEATHMATCH.width,
    `Court smoothly shrinks mid-transition: width=${midCourt.width}`,
  );
  assert.ok(
    midCourt.length < COURT_1V1.length && midCourt.length > COURT_1V1_DEATHMATCH.length,
    `Court smoothly shrinks mid-transition: length=${midCourt.length}`,
  );
  close(
    midCourt.width,
    interpolateCourtBounds('1v1', sim.getDeathmatchShrinkProgress()).width,
    'Interpolated court width matches progress',
  );

  // An X-only throw must follow the moving baseline, including its final tick.
  const thrown = sim.getFighterById(0);
  sim.applyMovement(thrown.id, {
    kind: 'curve', sourceEntityId: -1, persistAfterSourceExpiry: true,
    fromX: thrown.x, targetX: 1, duration: 2 * DT,
  });
  for (let t = 0; t < 2; t++) {
    sim.stepWithInputs([IDLE, IDLE], DT);
    close(thrown.z, sim.getCourt().p1BaselineZ, 'Throw stays on the shrinking baseline');
  }
  close(thrown.x, 1, 'Throw still reaches the target X');

  // Finish shrinking and verify exact 0.7x bounds
  const remainShrinkTicks = Math.ceil((DEATHMATCH_SHRINK_DURATION_SEC * 0.5) / DT) + 2;
  for (let t = 0; t < remainShrinkTicks; t++) {
    sim.stepWithInputs([IDLE, IDLE], DT);
    sim.drainEvents();
  }
  assert.equal(sim.getCourt(), COURT_1V1_DEATHMATCH, 'Court locks into exact 0.7x COURT_1V1_DEATHMATCH');
  assert.equal(getActiveCourtBounds(sim.getState()), COURT_1V1_DEATHMATCH);
  assert.equal(aiCourtOf(sim.getState()), COURT_1V1_DEATHMATCH);

  // Run remainder of 30s overtime: match ends by timeup at 0:00 of overtime
  const overtimeTicksLeft = Math.ceil(sim.getState().timeRemaining / DT) + 5;
  for (let t = 0; t < overtimeTicksLeft && sim.getState().status === 'playing'; t++) {
    sim.stepWithInputs([IDLE, IDLE], DT);
    sim.drainEvents();
  }
  assert.equal(sim.getState().status, 'timeup', 'Match ends by timeup after 30s Deathmatch overtime');
  assert.equal(sim.getState().winner, 'draw', 'Equal HP ends in draw after 30s overtime');

  // Verify Standard mode (deathmatch: false) still ends immediately at 60s
  const simStd = new GameSimulation(['cat', 'boar'], { deathmatch: false });
  simStd.reset(['cat', 'boar'], 'playing', 'classic', false);
  for (let t = 0; t < regTicks + 5 && simStd.getState().status === 'playing'; t++) {
    simStd.stepWithInputs([IDLE, IDLE], DT);
    simStd.drainEvents();
  }
  assert.equal(simStd.getState().status, 'timeup', 'Standard mode ends after 60s without Deathmatch overtime');
  assert.equal(simStd.isDeathmatchActive(), false);

  return `1v1 DM starts 1.0x (${ARENA_WIDTH}x${ARENA_LENGTH}) for 60s, smoothly shrinks to 0.7x (${dm1v1.width}x${dm1v1.length}) for 30s overtime, 2v2 DM ${dm2v2.width.toFixed(1)}x${dm2v2.length}, std 1.0x intact`;
}

/**
 * 2. Spawns, movement clamping, Boar baseline return, and Fastboy / Draft Quick Step side-wall flip.
 */
export function verifyDeathmatchSpawnsAndClamping(): string {
  // 1v1 Deathmatch starts at 1.0x spawns, then pulls fighters inward to 0.7x baselines & sidelines on shrink
  const sim1 = new GameSimulation(['cat', 'boar'], { deathmatch: true });
  sim1.reset(['cat', 'boar'], 'playing', 'classic', true);
  const [f0, f1] = sim1.getState().fighters;
  close(f0.x, 0, '1v1 DM Team 0 start X');
  close(f0.z, P1_BASELINE_Z, '1v1 DM Team 0 starts at regular baseline (+6.2)');
  close(f1.x, 0, '1v1 DM Team 1 start X');
  close(f1.z, P2_BASELINE_Z, '1v1 DM Team 1 starts at regular baseline (-6.2)');

  // Walk to the 1.0x sidelines before shrink, then let the shrink pull both fighters inside 0.7x!
  f0.x = PLAYER_MAX_X;
  f1.x = PLAYER_MIN_X;
  advanceToDeathmatchOvertime(sim1);
  close(f0.z, P1_BASELINE_Z * 0.7, '1v1 DM Team 0 pulled inward to +4.34 baseline');
  close(f1.z, P2_BASELINE_Z * 0.7 + 1.0, '1v1 DM Team 1 (Boar with Iron Hide) stands 1.0 ahead of -4.34 baseline (-3.34)');
  close(f0.x, COURT_1V1_DEATHMATCH.playerMaxX, '1v1 DM shrink pulls right-edge fighter inward to +2.94');
  close(f1.x, COURT_1V1_DEATHMATCH.playerMinX, '1v1 DM shrink pulls left-edge fighter inward to -2.94');

  for (let t = 0; t < 120; t++) {
    sim1.stepWithInputs(
      [
        { ...IDLE, moveX: 1 },
        { ...IDLE, moveX: -1 },
      ],
      DT,
    );
  }
  close(f0.x, COURT_1V1_DEATHMATCH.playerMaxX, '1v1 DM clamps right movement at +2.94');
  close(f1.x, COURT_1V1_DEATHMATCH.playerMinX, '1v1 DM clamps left movement at -2.94');
  assert.ok(Math.abs(f0.x) < PLAYER_MAX_X, 'Cannot walk out to 1.0x sideline');
  // Boar with Iron Hide stepped 1.0 forward from -4.34 -> -3.34; toggling Iron Hide off returns to -4.34 (never -6.2)
  sim1.stepWithInputs([IDLE, { ...IDLE, w: true }], DT);
  sim1.stepWithInputs([IDLE, IDLE], DT);
  for (let t = 0; t < 60; t++) sim1.stepWithInputs([IDLE, IDLE], DT);
  close(f1.z, COURT_1V1_DEATHMATCH.p2BaselineZ, 'Boar returns to Deathmatch baseline (-4.34), never -6.2');

  // 2v2 Deathmatch starts at 1.0x 2v2 spawns, then shrinks to 0.7x 2v2 court
  const sim2 = new GameSimulation(['cat', 'boar', 'witch', 'demzo'], { deathmatch: true });
  sim2.reset(['cat', 'boar', 'witch', 'demzo'], 'playing', 'classic', true);
  const fighters2 = sim2.getState().fighters;
  assert.equal(sim2.getCourt(), COURT_2V2, '2v2 Deathmatch starts on regular 2v2 court');
  for (let slot = 0; slot < 4; slot++) {
    const f = fighters2[slot];
    close(f.x, spawnXForSlot(slot, COURT_2V2), `2v2 DM slot ${slot} starts at regular 2v2 spawn X`);
    close(f.z, f.team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z, `2v2 DM slot ${slot} starts at regular baseline Z`);
  }
  advanceToDeathmatchOvertime(sim2);
  assert.equal(sim2.getCourt(), COURT_2V2_DEATHMATCH);
  assert.equal(aiCourtOf(teamAiView(sim2.getState(), 0, 'perfect')), COURT_2V2_DEATHMATCH);
  for (let slot = 0; slot < 4; slot++) {
    const f = fighters2[slot];
    const baseZ = (f.team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z) * 0.7;
    const expectedZ = f.warriorId === 'boar' && f.hideState === 'up' ? baseZ + f.facingZ * 1.0 : baseZ;
    close(f.z, expectedZ, `2v2 DM slot ${slot} baseline Z shrunk to 0.7x`);
  }
  for (let t = 0; t < 180; t++) {
    sim2.stepWithInputs(
      [
        { ...IDLE, moveX: -1 },
        { ...IDLE, moveX: 1 },
        { ...IDLE, moveX: 1 },
        { ...IDLE, moveX: -1 },
      ],
      DT,
    );
  }
  close(fighters2[0].x, COURT_2V2_DEATHMATCH.playerMinX, '2v2 DM left clamp (-3.528)');
  close(fighters2[2].x, COURT_2V2_DEATHMATCH.playerMaxX, '2v2 DM right clamp (+3.528)');

  // Fastboy Quick Step near both Deathmatch side walls (plus Draft loadout: Cat carrying quick_step)
  let wallFlips = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const side = seed % 2 === 0 ? 1 : -1;
    const isDraft = seed > 18;
    const sim = new GameSimulation([isDraft ? 'cat' : 'fastboy', 'sun'], { seed, deathmatch: true });
    sim.reset([isDraft ? 'cat' : 'fastboy', 'sun'], 'playing', 'classic', true);
    advanceToDeathmatchOvertime(sim);
    const stepper = sim.getFighterById(0);
    const enemy = sim.getFighterById(1);
    if (isDraft) {
      stepper.loadout = { ...stepper.loadout, W: 'quick_step' };
    }
    // Stand near the Deathmatch sideline (inside 2.94, where +2.0 outward would exceed 2.94 but NOT 4.2!)
    const startX = side * 1.9;
    assert.ok(
      Math.abs(startX) + QUICK_STEP_DODGE_DIST > COURT_1V1_DEATHMATCH.playerMaxX &&
        Math.abs(startX) + QUICK_STEP_DODGE_DIST < COURT_1V1.playerMaxX,
      'Test position specifically probes the gap between 0.7x (2.94) and 1.0x (4.20) sidelines',
    );
    stepper.x = startX;
    stepper.quickStepArmed = true;
    const ball = sim.spawnStandardAttack(enemy);
    ball.x = startX;
    ball.z = stepper.z - 1.1;
    ball.vx = 0;
    sim.drainEvents();

    let blinked = false;
    for (let t = 0; t < 15; t++) {
      sim.stepWithInputs([IDLE, IDLE], DT);
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'quick_step') {
          blinked = true;
          assert.ok(
            ev.toX >= COURT_1V1_DEATHMATCH.playerMinX - 1e-9 &&
              ev.toX <= COURT_1V1_DEATHMATCH.playerMaxX + 1e-9,
            `Quick Step landed out of Deathmatch bounds: ${ev.toX}`,
          );
          // Outward (+side * 2.0 = +-3.90) exceeds 2.94, so Quick Step MUST always flip inward (-side * 2.0 = -+0.10)
          close(ev.toX, startX - side * QUICK_STEP_DODGE_DIST, 'Quick Step flipped inward off Deathmatch side wall');
          wallFlips += 1;
        }
      }
      if (blinked) break;
    }
    assert.ok(blinked, `Quick Step triggered on seed ${seed}`);
  }

  return `1v1/2v2 spawns @0.7x, clamps +/-${COURT_1V1_DEATHMATCH.playerMaxX}/+/-${COURT_2V2_DEATHMATCH.playerMaxX.toFixed(3)}, Boar baseline +-4.34, ${wallFlips}/24 Quick Step wall flips (incl. Draft)`;
}

/**
 * 3. Skill-specific edge & boundary mechanics on the 0.7x Deathmatch court:
 *    God's Hand edge-punch & cross-court wall slam, Sacred Sword baseline plant,
 *    projectile despawn & wall bounce, Skelly Belly shatter/skulls/ascend/Bone Wall,
 *    Witch Winions & Ritual, Cat Yarn Patch, Hentopius Tentacle Slap, Demzo Hellfire & Siphon,
 *    Sun Sunray, and Boar Mud Puddle.
 */
export function verifyDeathmatchEdgeAndSkillMechanics(): string {
  const dm = COURT_1V1_DEATHMATCH;
  close(godsHandEdgeX(dm), GODS_HAND_EDGE_X * 0.7, "God's Hand DM edge X (1.925)");
  close(godsHandPunchX(dm), GODS_HAND_PUNCH_X * 0.7, "God's Hand DM punch X (2.38)");
  close(godsHandThrowX(dm), GODS_HAND_THROW_X * 0.7, "God's Hand DM throw X (2.52)");
  close(gkSwordStickZ(dm), GK_SWORD_STICK_Z * 0.7, 'Sacred Sword DM stick Z (4.55)');
  close(skeletonAscendZ(dm), SKELETON_ASCEND_Z * 0.7, 'Skeleton DM ascend Z (4.725)');

  // 3a. God's Hand: center slam inside 1.925 vs edge punch in [1.925, 2.94] (even below 1.0x 2.75!)
  {
    const simCenter = new GameSimulation(['gods_knight', 'cat'], { deathmatch: true });
    simCenter.reset(['gods_knight', 'cat'], 'playing', 'classic', true);
    advanceToDeathmatchOvertime(simCenter);
    simCenter.getFighterById(1).x = 1.8; // < 1.925 -> center slam
    simCenter.drainEvents();
    simCenter.stepWithInputs([{ ...IDLE, ult: true }, IDLE], DT);
    const startCenter = simCenter.drainEvents().find((e) => e.type === 'gods_hand_start');
    assert.ok(startCenter && startCenter.type === 'gods_hand_start');
    assert.equal(startCenter.edge, 0, 'Target at x=1.80 (<1.925) gets vertical center slam');

    // Target at x=2.20: below full-court 2.75, but >= Deathmatch 1.925 -> edge punch + cross-court wall slam!
    const simEdge = new GameSimulation(['gods_knight', 'cat'], { deathmatch: true });
    simEdge.reset(['gods_knight', 'cat'], 'playing', 'classic', true);
    advanceToDeathmatchOvertime(simEdge);
    const cat = simEdge.getFighterById(1);
    cat.x = 2.2;
    simEdge.drainEvents();
    simEdge.stepWithInputs([{ ...IDLE, ult: true }, IDLE], DT);
    const startEdge = simEdge.drainEvents().find((e) => e.type === 'gods_hand_start');
    assert.ok(startEdge && startEdge.type === 'gods_hand_start');
    assert.equal(startEdge.edge, 1, 'Target at x=2.20 (>=1.925 DM edge) triggers right-edge punch');
    close(startEdge.x, godsHandPunchX(dm), 'Punch strikes at scaled Deathmatch punch X (2.38)');

    const events: SimEvent[] = [];
    for (let t = 0; t < 90; t++) {
      simEdge.stepWithInputs([IDLE, IDLE], DT);
      events.push(...simEdge.drainEvents());
      assert.ok(
        cat.x >= dm.playerMinX - 1e-6 && cat.x <= dm.playerMaxX + 1e-6,
        `Thrown target stayed within DM sidelines: x=${cat.x}`,
      );
    }
    const impact = events.find((e) => e.type === 'gods_hand_impact');
    const slam = events.find((e) => e.type === 'wall_slam');
    assert.ok(impact && impact.type === 'gods_hand_impact' && impact.hit, 'Edge punch hit target near DM sideline');
    assert.ok(slam && slam.type === 'wall_slam', 'Edge punch hurled target into far DM wall');
    close(cat.x, -godsHandThrowX(dm), 'Target landed at -2.52 against far DM wall');
    assert.equal(cat.hp, FIGHTER_MAX_HP - GODS_HAND_DAMAGE - GODS_HAND_WALL_DAMAGE, 'Dealt punch + wall slam damage');
  }

  // 3b. Sacred Sword plants at |z| = 4.55 (inside 5.60 DM back wall) & parried balls bounce off +-3.5 DM side walls
  {
    const sim = new GameSimulation(['gods_knight', 'gods_knight'], { deathmatch: true });
    sim.reset(['gods_knight', 'gods_knight'], 'playing', 'classic', true);
    advanceToDeathmatchOvertime(sim);
    const gk0 = sim.getFighterById(0);
    const gk1 = sim.getFighterById(1);
    gk0.x = -2.0;
    gk1.x = 2.0; // out of sword lane so sword reaches back baseline
    sim.drainEvents();
    sim.stepWithInputs([{ ...IDLE, q: true }, { ...IDLE, w: true }], DT);
    let stuckAt: number | null = null;
    for (let t = 0; t < 90; t++) {
      sim.stepWithInputs([IDLE, IDLE], DT);
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'sword_stuck') stuckAt = ev.z;
      }
      if (stuckAt !== null) break;
    }
    assert.notEqual(stuckAt, null, 'Sacred Sword planted before despawning off Deathmatch back wall');
    close(Math.abs(stuckAt!), gkSwordStickZ(dm), 'Sacred Sword planted at |z| = 4.55');

    // Parry a ball diagonally into the Deathmatch side wall and confirm wall_bounce at |x| <= 3.5
    const simParry = new GameSimulation(['cat', 'gods_knight'], { deathmatch: true });
    simParry.reset(['cat', 'gods_knight'], 'playing', 'classic', true);
    advanceToDeathmatchOvertime(simParry);
    const cat0 = simParry.getFighterById(0);
    const gkParry = simParry.getFighterById(1);
    cat0.x = -2.0;
    gkParry.x = 2.6;
    gkParry.wCooldown = 0;
    simParry.drainEvents();
    const ball = simParry.spawnStandardAttack(cat0);
    ball.x = gkParry.x;
    ball.z = gkParry.z + 1.6;
    ball.vx = 0;
    simParry.stepWithInputs([IDLE, { ...IDLE, w: true }], DT);
    let bounceX: number | null = null;
    for (let t = 0; t < 90; t++) {
      simParry.stepWithInputs([IDLE, IDLE], DT);
      for (const ev of simParry.drainEvents()) {
        if (ev.type === 'wall_bounce') bounceX = ev.x;
      }
      if (bounceX !== null) break;
    }
    assert.notEqual(bounceX, null, 'Parried ball bounced off Deathmatch side wall');
    close(Math.abs(bounceX!), dm.halfWidth - ball.radius, 'Wall bounce occurred at Deathmatch side wall (3.5 - r)');
  }

  // 3c. Skelly Belly: back-wall shatter at 5.6 - r, skull within DM bounds, unlatched skeleton ascends at 4.725
  {
    const sim = new GameSimulation(['skelly_belly', 'cat'], { seed: 7, deathmatch: true });
    sim.reset(['skelly_belly', 'cat'], 'playing', 'classic', true);
    advanceToDeathmatchOvertime(sim);
    const skelly = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    skelly.x = -2.5;
    cat.x = 2.5;
    sim.drainEvents();
    // Q Skeleton Ball misses Cat and shatters on DM back wall (-5.6 + r); W Bone Wall rises and later spawns a W skeleton
    sim.stepWithInputs([{ ...IDLE, q: true }, IDLE], DT);
    let shatterZ: number | null = null;
    for (let t = 0; t < 160; t++) {
      sim.stepWithInputs([IDLE, IDLE], DT);
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'skelly_ball_shatter') shatterZ = ev.z;
      }
      if (shatterZ !== null) break;
    }
    assert.notEqual(shatterZ, null, 'Skeleton Ball shattered on Deathmatch back wall');
    assert.ok(Math.abs(shatterZ!) < ARENA_HALF_LENGTH - 1.0, 'Shattered at DM back wall (~6.0), not 8.0');
    const activeSkulls = sim.getState().skulls.filter((s) => s.active);
    assert.equal(activeSkulls.length, 1, 'Back-wall shatter dropped 1 Skull Marker');
    assert.ok(
      Math.abs(activeSkulls[0].x) <= dm.halfWidth - SKELETON_RADIUS + 1e-6 &&
        activeSkulls[0].z >= dm.p2BaselineZ - 1e-6 &&
        activeSkulls[0].z <= dm.p1BaselineZ + 1e-6,
      'Bounced skull landed inside Deathmatch sidelines and baselines',
    );

    // Summon W Bone Wall at x = -2.5 (away from Cat at +2.5): when it expires, its W skeleton marches past -4.34 and ascends at -4.725!
    skelly.wCooldown = 0;
    sim.stepWithInputs([{ ...IDLE, w: true }, IDLE], DT);
    let ascended = false;
    for (let t = 0; t < 360; t++) {
      sim.stepWithInputs([IDLE, IDLE], DT);
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'heaven_ascension') ascended = true;
      }
      if (ascended) break;
    }
    assert.ok(ascended, 'Unlatched W skeleton ascended past Deathmatch baseline (-4.725) without getting stuck at back wall');
  }

  // 3d. Witch Winions & Ritual, Cat Yarn Patch, Hentopius Tentacle Slap, Demzo Hellfire, Boar Mud Puddle
  {
    // Witch Winions & Ritual near DM corner
    const simW = new GameSimulation(['witch', 'boar'], { deathmatch: true });
    simW.reset(['witch', 'boar'], 'playing', 'classic', true);
    advanceToDeathmatchOvertime(simW);
    const witch = simW.getFighterById(0);
    witch.x = dm.playerMaxX;
    for (let k = 0; k < 6; k++) {
      witch.wCooldown = 0;
      simW.summonWinion(witch);
    }
    for (const w of simW.getState().winions.filter((x) => x.active)) {
      assert.ok(w.x >= dm.playerMinX - 1e-6 && w.x <= dm.playerMaxX + 1e-6, `Winion X in DM lane: ${w.x}`);
      assert.ok(w.z >= 1.0 - 1e-6 && w.z <= dm.p1BaselineZ + 1e-6, `Winion Z on Witch's DM half: ${w.z}`);
    }
    simW.castWitchRitual(witch);
    const ritualRadius = ((PLAYER_MAX_X - PLAYER_MIN_X) * WITCH_RITUAL_CIRCLE_WIDTH_FRAC) / 2;
    assert.ok(
      Math.abs(witch.witchRitualX) + ritualRadius <= dm.playerMaxX + 1e-6,
      'Witch Ritual Circle clamped cleanly inside Deathmatch lane',
    );

    // Cat Yarn Patch + Hentopius Tentacle Slap at DM sideline
    const simCH = new GameSimulation(['cat', 'hentopius'], { deathmatch: true });
    simCH.reset(['cat', 'hentopius'], 'playing', 'classic', true);
    advanceToDeathmatchOvertime(simCH);
    const cat = simCH.getFighterById(0);
    const hen = simCH.getFighterById(1);
    cat.x = dm.playerMaxX;
    hen.x = dm.playerMaxX;
    simCH.stepWithInputs([{ ...IDLE, ult: true }, { ...IDLE, ult: true }], DT);
    for (let t = 0; t < 80; t++) {
      simCH.stepWithInputs([IDLE, IDLE], DT);
      for (const e of simCH.getState().skillEntities) {
        if (e.skillId === 'tentacle_slap') {
          const tipX = Number(e.data.tipX ?? 0);
          assert.ok(Math.abs(tipX) <= dm.playerMaxX + 1e-6, `Tentacle Slap tip clamped to DM lane: ${tipX}`);
          close(Number(e.data.targetZ ?? 0), dm.p1BaselineZ, 'Tentacle Slap targets DM baseline (+4.34)');
        }
      }
    }
    assert.ok(
      Math.abs(cat.yarnPatchX) + CAT_YARN_PATCH_HALF_WIDTH <= dm.halfWidth + 1e-6,
      'Cat Yarn Patch stays inside Deathmatch side walls',
    );

    // Demzo Hellfire spread & Boar Mud Puddle on DM back wall
    const simDB = new GameSimulation(['demzo', 'boar'], { deathmatch: true });
    simDB.reset(['demzo', 'boar'], 'playing', 'classic', true);
    advanceToDeathmatchOvertime(simDB);
    const demzo = simDB.getFighterById(0);
    const boar = simDB.getFighterById(1);
    demzo.x = dm.playerMaxX;
    boar.x = dm.playerMinX;
    simDB.stepWithInputs([{ ...IDLE, ult: true }, { ...IDLE, ult: true }], DT);
    for (let t = 0; t < 260; t++) {
      simDB.stepWithInputs([IDLE, { ...IDLE, q: t % 62 === 20 }], DT);
    }
    for (const puddle of simDB.getState().mudPuddles) {
      assert.ok(Math.abs(puddle.x) + BOAR_MUD_PUDDLE_RADIUS <= dm.halfWidth + 1e-6, 'Mud puddle X inside DM walls');
      assert.ok(puddle.z >= dm.p2BaselineZ - 1e-6 && puddle.z <= dm.p1BaselineZ + 1e-6, 'Mud puddle Z inside DM baselines');
    }
  }

  return "God's Hand (slam <1.925, punch @2.38, wall slam @-2.52), Sword @4.55, Skelly shatter/skull/ascend @4.725, Winions, Ritual, Yarn, Slap, Hellfire & Mud Puddle all respect 0.7x bounds";
}

/**
 * 4. AI compatibility (1v1 & 2v2 across Chill/Normal/Sweaty/Perfect, Auto & Classic),
 *    100% deterministic replays (rngState + NetMatchSnapshot round-trip), Standard non-regression,
 *    and GameSession lobby toggle integration.
 */
export async function verifyDeathmatchAiAndDeterminism(): Promise<string> {
  await loadTrainedWeights();
  // The whole clock, and room for the impact freezes it stops in: a match may go all the way to time
  const wholeMatchTicks = Math.round((MATCH_DURATION_SEC + DEATHMATCH_OVERTIME_DURATION_SEC + 10) / DT);

  const runDuelMatch = (
    pair: readonly [string, string],
    mode: GameplayMode,
    difficulty: AiDifficulty,
    seed: number,
    deathmatch: boolean,
    maxTicks = wholeMatchTicks,
  ) => {
    const sim = new GameSimulation(pair, { seed, deathmatch });
    sim.reset(pair, 'playing', mode, deathmatch);
    const h = createHash('sha1');
    let ticks = 0;
    while (sim.getState().status === 'playing' && ticks < maxTicks) {
      const s = sim.getState();
      const i0 = computeAiInput(s, 0, DT, difficulty);
      const i1 = computeAiInput(s, 1, DT, difficulty);
      assert.ok(Number.isFinite(i0.moveX) && Number.isFinite(i1.moveX), 'AI moveX must never be NaN');
      sim.stepWithInputs([i0, i1], DT);
      const bounds = sim.getCourt();
      const evs = sim.drainEvents();
      for (const f of sim.getState().fighters) {
        assert.ok(Number.isFinite(f.x) && Number.isFinite(f.z) && Number.isFinite(f.hp), 'Fighter state finite');
        assert.ok(
          f.x >= bounds.playerMinX - 1e-6 && f.x <= bounds.playerMaxX + 1e-6,
          `Fighter X (${f.x}) out of ${deathmatch ? 'DM' : 'std'} bounds [${bounds.playerMinX}, ${bounds.playerMaxX}]`,
        );
        assert.ok(
          f.z >= bounds.p2BaselineZ - 1e-5 && f.z <= bounds.p1BaselineZ + 1e-5,
          `Fighter Z (${f.z}) out of ${deathmatch ? 'DM' : 'std'} baselines [${bounds.p2BaselineZ}, ${bounds.p1BaselineZ}]`,
        );
      }
      if (ticks % 30 === 0) {
        h.update(JSON.stringify([sim.exportSnapshot(), evs]));
      }
      ticks += 1;
    }
    assert.notEqual(sim.getState().status, 'playing', `Match ${pair.join(' vs ')} (${mode}, ${difficulty}) finished cleanly`);
    return {
      hash: h.digest('hex'),
      rngState: sim.getState().rngState,
      winner: sim.getState().winner,
      status: sim.getState().status,
      ticks,
    };
  };

  // 4a. Full AI vs AI 1v1 Deathmatch smoke tests across difficulties & Auto / Classic
  const matchups: Array<[[string, string], GameplayMode, AiDifficulty, number]> = [
    [['gods_knight', 'fastboy'], 'classic', 'sweaty', 101],
    [['skelly_belly', 'demzo'], 'standard', 'perfect', 202],
    [['sun', 'witch'], 'classic', 'normal', 303],
    [['boar', 'hentopius'], 'standard', 'chill', 404],
  ];
  for (const [pair, mode, diff, seed] of matchups) {
    runDuelMatch(pair, mode, diff, seed, true);
  }

  // 4b. Full AI vs AI 2v2 Deathmatch smoke test (Auto & Classic)
  for (const [lineup, mode] of [
    [['gods_knight', 'cat', 'skelly_belly', 'demzo'], 'classic'],
    [['boar', 'witch', 'sun', 'fastboy'], 'standard'],
  ] as const) {
    const sim2 = new GameSimulation(lineup, { seed: 505, deathmatch: true });
    sim2.reset(lineup, 'playing', mode, true);
    let ticks = 0;
    while (sim2.getState().status === 'playing' && ticks < wholeMatchTicks) {
      const s = sim2.getState();
      const inputs: PlayerInput[] = [0, 1, 2, 3].map((slot) => computeSlotAiInput(s, slot, DT, 'sweaty'));
      for (const inp of inputs) assert.ok(Number.isFinite(inp.moveX), '2v2 AI moveX finite');
      sim2.stepWithInputs(inputs, DT);
      const bounds2 = sim2.getCourt();
      sim2.drainEvents();
      for (const f of sim2.getState().fighters) {
        if (f.hp <= 0) continue;
        assert.ok(f.x >= bounds2.playerMinX - 1e-6 && f.x <= bounds2.playerMaxX + 1e-6, '2v2 DM X clamped');
        assert.ok(f.z >= bounds2.p2BaselineZ - 1e-5 && f.z <= bounds2.p1BaselineZ + 1e-5, '2v2 DM Z clamped');
      }
      ticks += 1;
    }
    assert.notEqual(sim2.getState().status, 'playing', `2v2 Deathmatch (${mode}) completed cleanly`);
  }

  // 4c. 100% deterministic replay (same seed -> bit-identical hash & rngState) + mid-match snapshot sync
  const runA = runDuelMatch(['skelly_belly', 'fastboy'], 'classic', 'perfect', 777, true);
  const runB = runDuelMatch(['skelly_belly', 'fastboy'], 'classic', 'perfect', 777, true);
  assert.deepEqual(runA, runB, 'Identical seeds produce bit-identical Deathmatch replays and rngState');

  {
    const host = new GameSimulation(['gods_knight', 'skelly_belly'], { seed: 888, deathmatch: true });
    host.reset(['gods_knight', 'skelly_belly'], 'playing', 'classic', true);
    advanceToDeathmatchOvertime(host);
    const script = (t: number): [PlayerInput, PlayerInput] => [
      { moveX: Math.sin(t / 13), ult: t % 55 === 10, q: t % 18 === 3, w: t % 45 === 15, taunt: null },
      { moveX: Math.cos(t / 17), ult: t % 70 === 20, q: t % 16 === 5, w: t % 50 === 12, taunt: null },
    ];
    for (let t = 0; t < 120; t++) {
      host.stepWithInputs(script(t), DT);
      host.drainEvents();
    }
    const snap = host.exportSnapshot();
    assert.equal(snap.deathmatch, true, 'Deathmatch NetMatchSnapshot carries deathmatch: true');
    assert.equal(snap.deathmatchActive, true, 'Active Deathmatch snapshot carries deathmatchActive: true');
    assert.equal(snap.deathmatchShrinkProgress, 1, 'Completed shrink snapshot carries deathmatchShrinkProgress: 1');

    const guest = new GameSimulation(['cat', 'cat'], { seed: 1, deathmatch: false });
    guest.applySnapshot(JSON.parse(JSON.stringify(snap)) as typeof snap);
    assert.equal(guest.isDeathmatch(), true, 'Guest simulation switches to Deathmatch from snapshot');
    assert.equal(guest.isDeathmatchActive(), true, 'Guest simulation syncs deathmatchActive from snapshot');
    assert.equal(guest.getCourt(), COURT_1V1_DEATHMATCH);

    for (let t = 120; t < 360; t++) {
      host.stepWithInputs(script(t), DT);
      guest.stepWithInputs(script(t), DT);
      assert.deepEqual(guest.drainEvents(), host.drainEvents(), `Snapshot replay events match at tick ${t}`);
    }
    assert.equal(guest.getState().rngState, host.getState().rngState, 'Snapshot replay rngState bit-identical');
    assert.equal(JSON.stringify(guest.exportSnapshot()), JSON.stringify(host.exportSnapshot()), 'Snapshot state bit-identical');
  }

  // 4d. GameSession Deathmatch lobby toggle & 1v1/2v2 court switching (starts at 1.0x until overtime)
  {
    const session = new GameSession();
    assert.equal(session.input.getConfig().deathmatch, false);
    assert.equal(session.getMatchCourt(), COURT_1V1);

    session.setDeathmatch(true);
    assert.equal(session.input.getConfig().deathmatch, true);
    assert.equal(session.getMatchCourt(), COURT_1V1, 'Deathmatch starts on regular 1.0x 1v1 court');
    assert.equal(session.simulation.getState().isDeathmatch, true);
    assert.equal(session.simulation.getState().deathmatchActive, false);

    session.setMatchFormat('2v2');
    assert.equal(session.getMatchCourt(), COURT_2V2, '2v2 Deathmatch starts on regular 1.0x 2v2 court');

    session.enterOnline(0);
    assert.equal(session.getMatchCourt(), COURT_1V1, 'Online room temporarily uses standard 1v1 court');
    session.exitOnline();
    assert.equal(session.input.getConfig().deathmatch, true, 'Exiting online restores Deathmatch preference');
    session.setMatchFormat('1v1');
    session.setDeathmatch(false);
    assert.equal(session.getMatchCourt(), COURT_1V1);
  }

  return `4 1v1 + 2 2v2 full AI matches (all difficulties, Auto & Classic), replay hash=${runA.hash.slice(0, 10)} rng=${runA.rngState}, snapshot sync & session toggle verified`;
}

function verifyDeathmatchSunrayAegis(): void {
  const ids = ['sun', 'gods_knight'] as const;
  const sim = new GameSimulation(ids, { deathmatch: true });
  sim.reset(ids, 'playing', 'classic', true);
  advanceToDeathmatchOvertime(sim);
  const court = sim.getCourt();
  const [sun, knight] = sim.getState().fighters;
  const straight = sunrayLaneBeam(sun, sun.x, court);
  close(straight.startZ + straight.dirZ * straight.length, court.minZ, 'Long beam ends at the back wall');
  const diagonal = sunrayLaneBeam({ ...sun, x: court.playerMinX }, court.playerMaxX, court);
  const along = (court.p2BaselineZ - diagonal.startZ) / diagonal.dirZ;
  close(diagonal.startX + diagonal.dirX * along, court.playerMaxX, 'Side wall does not rotate the aim');
  assert.ok(diagonal.startX + diagonal.dirX * diagonal.length <= court.halfWidth, 'Tip stays on court');

  sun.ultCooldown = knight.wCooldown = 0;
  const hp = knight.hp;
  let blocks = 0;
  let aegisBlockedTicks = 0;
  for (let i = 0; i < SUNRAY_DURATION_SEC / DT; i++) {
    sim.stepWithInputs([
      { ...IDLE, ult: i === 0, moveX: Math.sign(knight.x - sun.sunrayX) },
      { ...IDLE, w: i === 0 },
    ], DT);
    for (const event of sim.drainEvents()) {
      if (event.type !== 'shield_deflect' || event.kind !== 'sunray') continue;
      blocks++;
    }
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(knight.id, 'divine_aegis');
    if (aegis) {
      aegisBlockedTicks++;
      const beam = fighterSunrayBeam(sun, knight, court.halfWidth, court);
      assert.ok(sun.sunrayAegisDistance != null, 'Sunray tracks Aegis cut distance');
      assert.equal(sun.sunraySlideTimer, 0, 'Aegis cuts beam without sliding it off');
      assert.equal(sun.sunrayPushTimer, 0, 'Aegis cuts beam without push-locking Sun');
      assert.ok(beam.truncated && beam.startZ + beam.dirZ * beam.length > knight.z, 'Beam stops in front of GK');
      assert.equal(Number(aegis.data.parryHits ?? 0), 0, 'Sunray blocks never consume parryHits');
      assert.equal(knight.hp, hp, 'No Sunray damage through Aegis');
      assert.equal(knight.sunrayStacks, 0);
    }
  }
  assert.equal(blocks, 1, 'Holding Sunray on Aegis emits a single fresh shield_deflect event');
  assert.ok(
    aegisBlockedTicks >= Math.floor(GK_PARRY_SEC / DT) - 2,
    `Aegis cuts Sunray for the full GK_PARRY_SEC window (ticks=${aegisBlockedTicks})`,
  );
  assert.ok(knight.hp < hp, 'Sunray can hit again after Aegis parry window expires');

  // A diagonal grazing GK's shoulder can miss the shield's forward-offset circle.
  sim.reset(ids, 'playing', 'classic', true);
  advanceToDeathmatchOvertime(sim);
  const [caster, defender] = sim.getState().fighters;
  caster.x = court.playerMinX;
  defender.x = court.playerMaxX;
  caster.ultCooldown = defender.wCooldown = 0;
  sim.stepWithInputs([{ ...IDLE, ult: true }, { ...IDLE, w: true }], DT);
  caster.sunrayX = defender.x - 1.35;
  caster.sunrayTickTimer = DT;
  stepSun(sim);
  const gBeam = fighterSunrayBeam(caster, defender, court.halfWidth, court);
  assert.ok(caster.sunrayAegisDistance != null, 'Aegis stops a grazing beam on the damage tick');
  assert.equal(caster.sunraySlideTimer, 0, 'Grazing beam is cut without sliding off');
  assert.ok(gBeam.truncated && gBeam.startZ + gBeam.dirZ * gBeam.length > defender.z, 'Grazing beam stops in front of GK');
  assert.equal(defender.hp, hp);
}

/** A classic match of a Sun (slot 0) against a Cat (slot 1), on the 1v1 or 2v2 court, in Deathmatch overtime or not */
function sunrayRig(format: '1v1' | '2v2', deathmatch: boolean): GameSimulation {
  const ids = format === '2v2' ? (['sun', 'cat', 'boar', 'witch'] as const) : (['sun', 'cat'] as const);
  const sim = new GameSimulation(ids, { deathmatch });
  sim.reset(ids, 'playing', 'classic', deathmatch);
  if (deathmatch) advanceToDeathmatchOvertime(sim);
  sim.getFighterById(0).ultCooldown = 0;
  sim.drainEvents();
  return sim;
}

function stepSun(sim: GameSimulation, input: PlayerInput = IDLE): void {
  sim.stepWithInputs(sim.getState().fighters.map((_, slot) => (slot === 0 ? input : IDLE)), DT);
  sim.drainEvents();
}

/**
 * One real Sunray tick on an enemy standing `offset` past the farthest spot the beam should reach (its
 * tip, rounded by its half-width, plus his body). That spot comes from the length and the lane alone,
 * never from the engine's own beam. Returns the HP he lost.
 */
function sunrayTickAtReach(format: '1v1' | '2v2', deathmatch: boolean, offset: number): number {
  const sim = sunrayRig(format, deathmatch);
  const court = sim.getCourt();
  const sun = sim.getFighterById(0);
  const foe = sim.getFighterById(1);
  const label = `${format}${deathmatch ? ' Deathmatch' : ''}`;
  const length = getSunrayLength(sim.getState());
  // From one side wall, across the court: the lane is long enough there for the tip to end inside it
  sun.x = court.playerMinX;
  stepSun(sim, { ...IDLE, ult: true });
  assert.ok(sun.sunrayTimer > 0, `${label}: Sunray cast`);
  assert.equal(sun.sunrayLength, length, `${label}: the cast locks in the court's length`);
  // Aim toward the far corner so both probes fit even with a full-length beam in overtime.
  const startZ = sun.z + sun.facingZ * SUNRAY_MUZZLE_OFFSET;
  sun.sunrayX = sun.x + (court.playerMaxX - sun.x) * (court.p2BaselineZ - startZ) / (court.minZ - startZ);
  const dx = sun.sunrayX - sun.x;
  const dz = sun.facingZ * Math.abs(court.p1BaselineZ) - startZ;
  const lane = Math.hypot(dx, dz);
  const reach = length - SUNRAY_MUZZLE_OFFSET + SUNRAY_HALF_WIDTH + foe.radius + offset;
  const spot = { x: sun.x + (dx / lane) * reach, z: startZ + (dz / lane) * reach };
  assert.ok(Math.abs(spot.x) < court.playerMaxX && Math.abs(spot.z) < court.halfLength, `${label}: the spot is on the court`);

  // What SunrayLayer draws (the same call, on the same court) ends where the hitbox does
  const drawn = fighterSunrayBeam(sun, foe, court.halfWidth, court);
  close(drawn.length + SUNRAY_MUZZLE_OFFSET, length, `${label}: drawn length`);
  assert.deepEqual(drawn, sunrayLaneBeam(sun, sun.sunrayX, court), `${label}: the drawn beam is the one the engine and AI test`);

  const hp = foe.hp;
  for (let t = 0; t < Math.round(SUNRAY_TICK_SEC / DT) + 1 && sun.sunrayTickTimer > DT + 1e-6; t++) {
    foe.x = spot.x;
    foe.z = spot.z;
    stepSun(sim);
  }
  assert.equal(foe.hp, hp, `${label}: no tick yet`);
  foe.x = spot.x;
  foe.z = spot.z;
  stepSun(sim);
  close(foe.x, spot.x, `${label}: he stood still (x)`);
  close(foe.z, spot.z, `${label}: he stood still (z)`);
  return hp - foe.hp;
}

/**
 * 5. Sunray's length follows the court (getSunrayLength): BASE_SUNRAY_LENGTH on the 1v1 court, elsewhere
 *    SUNRAY_COURT_SCALE_FACTOR of the way along with the court's diagonal. Real ticks land just inside it and
 *    miss just past it, the drawn beam ends there too, and a cast keeps its length while the court closes in.
 */
export function verifySunrayCourtScaling(): string {
  verifyDeathmatchSunrayAegis();
  const base = Math.hypot(COURT_1V1.width, COURT_1V1.length);
  const lengths: string[] = [];
  const measured: Record<string, number> = {};
  for (const [label, format, deathmatch] of [
    ['1v1', '1v1', false],
    ['2v2', '2v2', false],
    ['1v1 DM', '1v1', true],
    ['2v2 DM', '2v2', true],
  ] as const) {
    const sim = sunrayRig(format, deathmatch);
    const court = getCourtBounds(deathmatch, format);
    assert.equal(sim.getCourt(), court, `${label}: on its court`);
    const length = getSunrayLength(sim.getState());
    const expected = BASE_SUNRAY_LENGTH * (1 + (Math.hypot(court.width, court.length) / base - 1) * SUNRAY_COURT_SCALE_FACTOR);
    close(length, expected, `${label}: length`, 1e-9);
    assert.equal(getSunrayLength(teamAiView(sim.getState(), 0)), length, `${label}: a Sun AI reads the same length`);
    measured[label] = length;
    lengths.push(`${label} ${length.toFixed(2)}`);
  }
  assert.equal(measured['1v1'], BASE_SUNRAY_LENGTH, '1v1: exactly the base length');
  close(measured['1v1 DM'], BASE_SUNRAY_LENGTH * (1 - 0.3 * SUNRAY_COURT_SCALE_FACTOR), '1v1 Deathmatch: 0.7x on both sides, dampened');
  if (SUNRAY_COURT_SCALE_FACTOR === 0) {
    for (const length of Object.values(measured)) assert.equal(length, BASE_SUNRAY_LENGTH, 'Fixed reach on every court');
  } else {
    assert.ok(measured['2v2'] > measured['1v1'], '2v2: a little longer');
    assert.ok(measured['2v2'] < BASE_SUNRAY_LENGTH * (COURT_2V2.width / COURT_1V1.width), '2v2: by less than the court widens');
    assert.ok(measured['2v2 DM'] > measured['1v1 DM'] && measured['2v2 DM'] < measured['1v1'], '2v2 Deathmatch: between the two');
  }

  for (const format of ['1v1', '2v2'] as const) {
    for (const deathmatch of [false, true]) {
      const label = `${format}${deathmatch ? ' Deathmatch' : ''}`;
      const court = getCourtBounds(deathmatch, format);
      const length = sunrayLengthForCourt(court);
      const startZ = court.p1BaselineZ - SUNRAY_MUZZLE_OFFSET;
      const maxDiag = Math.hypot(court.playerMaxX - court.playerMinX, startZ - court.minZ);
      const probeReach = length - SUNRAY_MUZZLE_OFFSET + SUNRAY_HALF_WIDTH + FIGHTER_RADIUS + 0.05;
      if (probeReach >= maxDiag) continue;
      assert.equal(sunrayTickAtReach(format, deathmatch, -0.05), sunrayTickDamage(0), `${label}: just inside its reach, hit`);
      assert.equal(sunrayTickAtReach(format, deathmatch, 0.05), 0, `${label}: just past its reach, missed`);
    }
  }

  // A cast as regulation runs out: the court closes in around it, its length stays; the next one uses the current court
  const sim = new GameSimulation(['sun', 'cat'], { deathmatch: true });
  sim.reset(['sun', 'cat'], 'playing', 'classic', true);
  const sun = sim.getFighterById(0);
  sun.ultCooldown = 0;
  // (a whole cast on an enemy who never moves would KO her and end the match)
  sim.getFighterById(1).maxHp = 1000;
  sim.getFighterById(1).hp = 1000;
  (sim.getState() as { timeRemaining: number }).timeRemaining = 0.5;
  stepSun(sim, { ...IDLE, ult: true });
  let castTicks = 0;
  let guest: GameSimulation | null = null;
  while (sun.sunrayTimer > 0 && castTicks < 2 * Math.round(SUNRAY_DURATION_SEC / DT)) {
    assert.equal(sun.sunrayLength, BASE_SUNRAY_LENGTH, `Locked in through the shrink (${sim.getDeathmatchShrinkProgress().toFixed(2)})`);
    if (!guest && sim.getDeathmatchShrinkProgress() > 0.5) {
      // Mid-cast, mid-shrink snapshot: an online guest draws and plays the very same beam
      const snapshot = sim.exportSnapshot();
      guest = new GameSimulation(['sun', 'cat'], { deathmatch: true });
      guest.applySnapshot(snapshot);
      assert.equal(guest.getFighterById(0).sunrayLength, BASE_SUNRAY_LENGTH, 'The locked length travels');
      const old = structuredClone(snapshot);
      delete (old.fighters[0] as Partial<GameState['fighters'][number]>).sunrayLength;
      const older = new GameSimulation(['sun', 'cat'], { deathmatch: true });
      older.applySnapshot(old);
      assert.equal(older.getFighterById(0).sunrayLength, 0, 'An older snapshot carries none: the beam reads the court');
    }
    stepSun(sim);
    if (guest) {
      stepSun(guest);
      const court = sim.getCourt();
      assert.deepEqual(
        fighterSunrayBeam(guest.getFighterById(0), guest.getFighterById(1), guest.getCourt().halfWidth, guest.getCourt()),
        fighterSunrayBeam(sun, sim.getFighterById(1), court.halfWidth, court),
        'Guest and host: the same beam',
      );
      assert.equal(guest.getFighterById(1).hp, sim.getFighterById(1).hp, 'Guest and host: the same damage');
    }
    castTicks += 1;
  }
  assert.ok(guest, 'The court was closing in mid-cast');
  assert.equal(sim.getCourt(), COURT_1V1_DEATHMATCH, 'It had closed in by the end of the cast');
  assert.equal(sim.getState().status, 'playing', 'The match goes on');
  assert.ok(sim.getFighterById(1).hp < 1000, 'It hit her');
  assert.equal(sun.sunrayLength, 0, 'Let go of with the cast');
  sun.ultCooldown = 0;
  stepSun(sim);
  stepSun(sim, { ...IDLE, ult: true });
  assert.ok(sun.sunrayTimer > 0, 'Cast again');
  assert.equal(sun.sunrayLength, measured['1v1 DM'], 'The next cast: the Deathmatch length');

  return `${lengths.join(', ')}; hit 0.05 inside / missed 0.05 past in all four; a cast keeps its length through the shrink`;
}

/**
 * 4. Stuck, planted, and lingering abilities stay active with intact timers and track the
 *    closing court bounds cleanly across both 1v1 and 2v2 Deathmatch shrinks.
 */
export function verifyDeathmatchShrinkPreservesAbilities(): string {
  for (const format of ['1v1', '2v2'] as const) {
    const roster: readonly [string, string] | readonly [string, string, string, string] =
      format === '1v1' ? ['gods_knight', 'skelly_belly'] : ['gods_knight', 'skelly_belly', 'witch', 'cat'];
    const sim = new GameSimulation(roster, { deathmatch: true });
    sim.reset(roster, 'playing', 'classic', true);
    const state = sim.getState();
    const wide = sim.getCourt();
    const dm = format === '1v1' ? COURT_1V1_DEATHMATCH : COURT_2V2_DEATHMATCH;
    let fakeId = 9000;

    // Trigger Deathmatch overtime immediately on the next tick
    (state as { timeRemaining: number }).timeRemaining = DT * 0.5;
    sim.stepWithInputs(
      Array.from({ length: roster.length }, () => IDLE),
      DT,
    );
    assert.equal(sim.isDeathmatchActive(), true, `${format}: Deathmatch overtime active`);

    // 1. Baseline-planted Sacred Sword at far corner of 1.0x court
    const gk = sim.getFighterById(0);
    // Keep Team 1's slot-1 fighter clear of the far right corner so the shrinking sword isn't consumed on contact
    sim.getFighterById(1).x = 0;
    const plantedSword = sim.spawnStandardAttack(gk);
    plantedSword.visualType = 'gk_sword';
    plantedSword.isSword = true;
    plantedSword.isStuckSword = true;
    plantedSword.vx = 0;
    plantedSword.vz = 0;
    plantedSword.halfWidth = 0.4;
    plantedSword.x = wide.halfWidth - 0.1;
    plantedSword.z = -gkSwordStickZ(wide);
    plantedSword.groundTimer = 4.0;
    plantedSword.remainingPlants = 0;

    // 2. Bone Wall at outer right edge + wall-stuck Sacred Sword attached to it
    const wall = state.boneWalls[0];
    wall.id = fakeId++;
    wall.active = true;
    wall.ownerTeam = 1;
    wall.x = wide.playerMaxX;
    wall.z = boneWallLineZ(1, undefined, wide.p1BaselineZ);
    wall.halfWidth = 0.9;
    wall.halfDepth = 0.35;
    wall.hitsLeft = 3;
    wall.maxHits = 3;
    wall.wallBroken = false;
    wall.age = 0;
    wall.maxDuration = 6.0;
    const wallSword = sim.spawnStandardAttack(gk);
    wallSword.visualType = 'gk_sword';
    wallSword.isSword = true;
    wallSword.isStuckSword = false;
    wallSword.stuckWallId = wall.id;
    wallSword.vx = 0;
    wallSword.vz = 0;
    wallSword.x = wall.x + 0.15;
    wallSword.z = wall.z;
    wallSword.groundTimer = 4.0;
    const wallSwordOffsetX = wallSword.x - wall.x;

    // 3. Cat's Tangled Yarn Patch hugging the left outer corner
    const yarnOwner = sim.getFighterById(format === '1v1' ? 1 : 3);
    yarnOwner.yarnLobTimer = 0;
    yarnOwner.yarnPatchTimer = 4.0;
    yarnOwner.yarnPatchX = -(wide.halfWidth - CAT_YARN_PATCH_HALF_WIDTH);
    yarnOwner.yarnPatchZ = wide.p1BaselineZ;

    // 4. Boar's Mud Puddle hugging the right outer edge
    const puddle = {
      id: fakeId++,
      ownerTeam: 0 as const,
      x: wide.halfWidth - BOAR_MUD_PUDDLE_RADIUS,
      z: wide.p1BaselineZ,
      timer: 5.0,
    };
    state.mudPuddles.push(puddle);

    // 5. Winion hugging the left wall
    const winion = state.winions[0];
    winion.id = fakeId++;
    winion.active = true;
    winion.ownerTeam = 0;
    winion.x = -wide.halfWidth + winion.radius;
    winion.z = wide.p1BaselineZ;
    winion.hp = 50;
    winion.attackTimer = 5.0;

    // 6. Skull Marker hugging the far right corner
    const skull = state.skulls[0];
    skull.id = fakeId++;
    skull.active = true;
    skull.ownerTeam = 1;
    skull.x = wide.halfWidth - 0.35;
    skull.z = -wide.halfLength + 0.4;
    skull.state = 'skull';
    skull.transitionTimer = 0;
    skull.lifeTimer = 6.0;

    // 7. Witch's Cursed Ritual Circle (2v2 uses actual Witch; 1v1 enables ritual field directly)
    const witch = sim.getFighterById(format === '1v1' ? 0 : 2);
    witch.x = wide.playerMaxX;
    witch.z = wide.p1BaselineZ;
    witch.witchRitualActive = true;
    witch.witchRitualTime = 5.0;
    witch.witchRitualX = wide.playerMaxX - 1.2;
    witch.witchRitualZ = wide.p1BaselineZ;

    // 8. Lingering Hellfire column + burn timer on enemy
    const hellfire = sim.spawnStandardAttack(gk);
    hellfire.visualType = 'demzo_hellfire';
    hellfire.isUltimate = true;
    hellfire.isSpecial = true;
    hellfire.vx = 0;
    hellfire.vz = 0;
    hellfire.x = -wide.halfWidth + 0.1;
    hellfire.z = -wide.halfLength + 0.3;
    const burnTarget = sim.getFighterById(1);
    burnTarget.hellfireBurnTimer = 4.0;

    const shrinkTicks = Math.ceil(DEATHMATCH_SHRINK_DURATION_SEC / DT) + 2;
    const idleAll = Array.from({ length: roster.length }, () => IDLE);
    for (let t = 0; t < shrinkTicks; t++) {
      sim.stepWithInputs(idleAll, DT);
      const court = sim.getCourt();

      // Baseline-planted sword tracks gkSwordStickZ(court) and stays inside side walls
      assert.ok(state.projectiles.includes(plantedSword), `${format} tick ${t}: planted sword stayed active`);
      assert.ok(
        Math.abs(plantedSword.x) <= court.halfWidth - (plantedSword.halfWidth ?? plantedSword.radius) + 1e-6,
        `${format} tick ${t}: planted sword X (${plantedSword.x}) inside halfWidth (${court.halfWidth})`,
      );
      close(
        Math.abs(plantedSword.z),
        gkSwordStickZ(court),
        `${format} tick ${t}: planted sword Z tracks gkSwordStickZ`,
        1e-5,
      );

      // Bone wall & wall-stuck sword stay active and move together
      assert.equal(wall.active, true, `${format} tick ${t}: bone wall stayed active`);
      assert.ok(wall.x >= court.playerMinX - 1e-6 && wall.x <= court.playerMaxX + 1e-6, `${format}: bone wall X clamped`);
      close(wall.z, boneWallLineZ(1, undefined, court.p1BaselineZ), `${format}: bone wall Z tracks shrunk line`, 1e-5);
      assert.ok(state.projectiles.includes(wallSword), `${format} tick ${t}: wall-stuck sword stayed active`);
      const swordMaxX = Math.max(0, court.halfWidth - wallSword.radius);
      const expectedWallSwordX = Math.max(-swordMaxX, Math.min(swordMaxX, wall.x + wallSwordOffsetX));
      close(wallSword.x, expectedWallSwordX, `${format}: wall-stuck sword follows wall X (clamped to court)`, 1e-5);
      close(wallSword.z, wall.z, `${format}: wall-stuck sword follows wall Z`, 1e-5);

      // Yarn patch
      assert.ok(yarnOwner.yarnPatchTimer > 0, `${format}: yarn patch timer stayed active`);
      assert.ok(
        Math.abs(yarnOwner.yarnPatchX) <= court.halfWidth - CAT_YARN_PATCH_HALF_WIDTH + 1e-6,
        `${format}: yarn patch X clamped`,
      );
      assert.ok(yarnOwner.yarnPatchZ >= court.p2BaselineZ - 1e-6 && yarnOwner.yarnPatchZ <= court.p1BaselineZ + 1e-6);

      // Mud puddle
      assert.ok(puddle.timer > 0, `${format}: mud puddle stayed active`);
      assert.ok(
        Math.abs(puddle.x) <= Math.max(0, court.halfWidth - BOAR_MUD_PUDDLE_RADIUS) + 1e-6,
        `${format}: mud puddle X (${puddle.x}) clamped by BOAR_MUD_PUDDLE_RADIUS`,
      );
      assert.ok(puddle.z >= court.p2BaselineZ - 1e-6 && puddle.z <= court.p1BaselineZ + 1e-6);

      // Winion & Skull
      assert.equal(winion.active, true, `${format}: winion stayed active`);
      assert.ok(Math.abs(winion.x) <= court.halfWidth - winion.radius + 1e-6, `${format}: winion X clamped`);
      assert.ok(winion.z >= court.p2BaselineZ - 1e-6 && winion.z <= court.p1BaselineZ + 1e-6);
      assert.equal(skull.active, true, `${format}: skull marker stayed active`);
      assert.ok(Math.abs(skull.x) <= court.halfWidth - 0.35 + 1e-6, `${format}: skull X clamped`);
      assert.ok(Math.abs(skull.z) <= court.halfLength - 0.4 + 1e-6, `${format}: skull Z clamped`);

      // Witch Ritual & Hellfire
      assert.equal(witch.witchRitualActive, true, `${format}: ritual circle stayed active`);
      assert.ok(witch.witchRitualZ >= court.p2BaselineZ - 1e-6 && witch.witchRitualZ <= court.p1BaselineZ + 1e-6);
      assert.ok(state.projectiles.includes(hellfire), `${format}: hellfire column stayed active`);
      assert.ok(Math.abs(hellfire.x) <= court.halfWidth + 1e-6, `${format}: hellfire X clamped`);
      assert.ok(Math.abs(hellfire.z) <= court.halfLength - 0.3 + 1e-6, `${format}: hellfire Z clamped`);
      assert.ok(burnTarget.hellfireBurnTimer > 0, `${format}: hellfire burn timer stayed active`);
    }

    assert.equal(sim.getCourt(), dm, `${format}: locked to 0.7x Deathmatch bounds`);
    close(Math.abs(plantedSword.z), gkSwordStickZ(dm), `${format}: final planted sword Z is exact 0.7x stick Z (4.55)`);
  }

  return '1v1 & 2v2: planted/wall-stuck Sacred Swords, Bone Wall, Yarn, Mud Puddle, Winion, Skull, Ritual, and Hellfire preserved & clamped inside 0.7x bounds';
}
