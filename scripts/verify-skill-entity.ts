import assert from 'node:assert/strict';
import { verifyCheckpoints } from './checkpoint.test';
import { verifyRepairSelection } from './repair-ai.test';
import {
  verifyDeathmatchAiAndDeterminism,
  verifyDeathmatchBoundsScaling,
  verifyDeathmatchEdgeAndSkillMechanics,
  verifyDeathmatchShrinkPreservesAbilities,
  verifyDeathmatchSpawnsAndClamping,
  verifySunrayCourtScaling,
} from './deathmatch.test';
import { verifyNoAiStandoffs, verifyStandoffRules } from './ai-standoffs.test';
import { verifySubSkillDefaults, verifySubSkillFlags } from './sub-skills.test';
import { verifyBoneWallLaunchAndPopoutInvulnerability } from './bone-wall-launch.test';
import { verifySunCounterOrbs, verifySunrayCancelAi } from './sun-counter-orbs.test';
import { verifyInputAndFlow, verifyNetProtocol, verifyOnlineMatches } from './online.test';
import { verifyAiRegressions, verifySimRegressions } from './regressions.test';
import {
  verifyGameModeSettingPersistenceAndSync,
  verifySkellyEndOfGameMassCleanup,
  verifyTipsLevelFiltering,
} from './verify-settings-and-perf';
import {
  verifyFirstUseIsHeard,
  verifyImportantSfxAlwaysPlay,
  verifyPickIntros,
  verifySkillClips,
  verifyTipsLevelNeverChangesSound,
} from './verify-sound';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { computeAiInput, computeHeuristicAiInput, computeTeacherAiInput } from '../src/engine/ai';
import { computeSlotAiInput } from '../src/engine/ai/teamView';
import {
  buildObservation,
  captureWorld,
  OBS_ENEMY_STUN_REM,
  OBS_ENEMY_STUNNED,
  OBS_SELF_STUN_REM,
  OBS_SELF_STUNNED,
  OBS_SIZE,
} from '../src/engine/ai/observation';
import {
  computePolicyPlayerInput,
  getTrainedNet,
  loadTrainedWeights,
  MOVE_BINS,
  netFromFlat,
  OUT_Q,
  OUT_ULT,
  OUT_W,
  POLICY_HIDDEN,
  POLICY_OUTPUTS,
  policyParameterCount,
  runPolicy,
} from '../src/engine/ai/policyNet';
import {
  isDamageReductionImmune,
  isSizeReductionImmune,
  TickHitGuard,
} from '../src/engine/combatHooks';
import {
  ARENA_HALF_LENGTH,
  ARENA_HALF_WIDTH,
  ARM_TOGGLE_COOLDOWN_SEC,
  FIGHTER_MOVE_SPEED,
  FIGHTER_RADIUS,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
  SIMULATION_STEP_SEC,
  START_ULT_COOLDOWN_SEC,
} from '../src/engine/constants';
import {
  HELLFIRE_TICK_DAMAGE,
  HELLFIRE_WALL_BURN_SEC,
  HELLFIRE_WALL_TICK_SEC,
  SIPHON_COOLDOWN_SEC,
  SIPHON_HEAL,
  SIPHON_RANGE,
} from '../src/engine/warriors/constants/demzo_skills';
import {
  REQUIEM_ARMY_SKULLS,
  REQUIEM_LOW_HP_ARMY,
  REQUIEM_WALL_MIN_SKULLS,
  requiemWallFirst,
  requiemWorthKeeping,
  requiemWorthStarting,
  wallPaysRequiem,
  sunrayBlockerWillExpireBeforeBreak,
} from '../src/engine/ai/tactics';
import { BOAR_RAGE_HOLD_Z } from '../src/engine/warriors/constants/boar_skills';
import { currentMoveSpeed } from '../src/engine/movement';
import { GameSimulation } from '../src/engine/simulation';
import {
  hitboxHitsCircle,
  hitboxHitsRect,
  type SkillDefinition,
  type SkillEntity,
} from '../src/engine/skillEntity';
import {
  createEmptyPlayerInput,
  type AiDifficulty,
  type GameplayMode,
  type BoneWall,
  type PlayerInput,
  type SimEvent,
  type Skeleton,
  type SkeletonBallBounce,
  type SkeletonBallBurstCause,
  type SkeletonSourceSlot,
  type SkullMarker,
  type Winion,
} from '../src/engine/types';
import {
  defenseFrontDepth,
  DIVINE_AEGIS_TUNING,
  FLICK_TUNING,
  computeFlickReflection,
  isFlickWindowLive,
  sweepReachesBehindDefense,
} from '../src/engine/skills/pass1Skills';
import {
  QUICK_STEP_AUTO_TRIGGER_LEAD_SEC,
  QUICK_STEP_COOLDOWN_SEC,
  QUICK_STEP_SOS_COOLDOWN_SEC,
  QUICK_STEP_DODGE_DIST,
  QUICK_STEP_SHOCKWAVE_DURATION_SEC,
  QUICK_STEP_SHOCKWAVE_RADIUS,
  QUICK_STEP_SHOT_NAME,
  SOS_CHANNEL_MAX_SEC,
  SOS_CRAMP_SEC,
  SOS_MIN_CHANNEL_SEC,
  VOLT_BALL_DAMAGE,
  VOLT_BALL_SOS_DAMAGE,
  VOLT_BALL_SPEED,
} from '../src/engine/warriors/constants/fastboy_skills';
import { getCourtBounds } from '../src/engine/deathmatch';
import { FARTBOY, HOMING_BALL, HOMING_MR_EYEBALL, OLD_BONE_WALL, RAMPING_SUNRAY, SKILL_BANK, SUMMON_RITUAL, VIBRATE } from '../src/engine/skillBank';
import { PLAYABLE_WARRIOR_IDS, getWarriorDefinition } from '../src/engine/warriors/registry';
import {
  BONE_WALL_ALLY_BOAR_OFFSET,
  BONE_WALL_BREAK_SPAWN_SKELETONS,
  BONE_WALL_EXPIRE_SPAWN_SKELETONS,
  BONE_WALL_MAX_HITS,
  REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC,
  REQUIEM_QW_UNLOCK_SEC,
  REQUIEM_SKELETON_SPEED_MULT,
  SKELETON_ASCEND_Z,
  SKELETON_DAMAGE,
  SKELETON_ENGAGE_RANGE,
  SKELETON_FIRST_SWING_SEC,
  SKELETON_FRONT_DEPTH,
  SKELETON_HP,
  SKELETON_MAX_CHARGE_DEG,
  SKELETON_MAX_HITS,
  SKELETON_MAX_PER_TEAM,
  SKELETON_RADIUS,
  SKELETON_SPEED,
  SKELETON_SWING_SEC,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN,
  SKELLY_BALL_DAMAGE,
  SKELLY_BALL_RADIUS,
  SKELLY_BALL_SPEED,
  // (projectile clashing disabled: SKELLY_BALL_CLASH_BOUNCE_MAX / _MIN commented out with it)
  SKELLY_NON_BACKWALL_BOUNCE_MAX,
  SKELLY_NON_BACKWALL_BOUNCE_MIN,
  SKULL_BOUNCE_LATERAL_SPREAD,
  SKULL_BURN_SEC,
  SKULL_LIFESPAN_SEC,
  SKULL_MAX_PER_TEAM,
  SKULL_TRANSITION_SEC,
  SKULL_WARNING_PULSE_INTERVAL_SEC,
  SKULL_WARNING_SEC,
} from '../src/engine/warriors/constants/skelly_belly_skills';
import { boneWallLineZ, skellyDirectHitHopX, skullBounceLandingX, skullWarningPulse } from '../src/engine/warriors/skellyBelly';
import {
  SOLAR_WIND_BURN_SIZE,
  SOLAR_WIND_COOLDOWN_SEC,
  SOLAR_WIND_DURATION_SEC,
  SOLAR_WIND_RADIUS,
  SOLAR_WIND_SHRINK_MULT,
  SOLAR_WIND_SPEED_MULT,
  SUNRAY_CANCEL_DELAY_SEC,
  SUNRAY_DURATION_SEC,
  SUNRAY_TICK_DAMAGE,
  SUNRAY_TICK_DAMAGE_INCREMENT,
  SUNRAY_COOLDOWN_SEC,
  SUNRAY_TICK_SEC,
} from '../src/engine/warriors/constants/sun_skills';
import { WINION_LIFESPAN_SEC } from '../src/engine/warriors/constants/witch_skills';
import { sunrayTickDamage } from '../src/engine/warriors/sunray';
import { NET_PROTOCOL_VERSION } from '../src/net/protocol';
import {
  verifyAegisParryHellfire,
  verifyYarnLobReturn,
  verifyDuelControllersAndFixedSelect,
  verifyDuelUntouchedByTeamPlay,
  verifyGodsHandTeamLock,
  verifyRequiemClocks,
  verifyRequiemShotBoost,
  verifyRequiemSunrayAndLingerFade,
  verifyRequiemTentacleSlapRender,
  verifyRequiemUniversalSpawner,
  verifyHellfireLingerBurn,
  verifyStatusLabelsAndDescriptions,
  verifyBoarMudPuddle,
  verifyBoarRageParry,
  verifyBoarRageSlows,
  verifyBoarArmorBonus,
  verifyBoneWallHpBonus,
  verifyCatLeapSlows,
  verifyIronHideBodyblock,
  verifyIronHideStep,
  verifyTeamAiTraining,
  verifyTeamControllers,
  verifyTeamCourt,
  verifyTeamFastboySosAllySynergy,
  verifyTeamInkAmp,
  verifyTeamKnockouts,
  verifyTeamLineupRules,
  verifyTeamNetsIsolated,
  verifyTeamPassThroughNoFriendlyFire,
  verifyTeamReactiveCover,
  verifyTeamReactiveScoping,
  verifyTeamReport,
  verifyTeamRoundRobinSim,
  verifyTeamSharedBuffAudit,
  verifyTeamSharedHitboxes,
  verifyAiReads,
  verifyTeamTactics,
  verifyTeamWitchRitual,
} from './verify-team-play';
import {
  INK_MAX_STACKS,
  TENTACLE_BLOCK_KNOCKBACK,
  TENTACLE_DEFLECT_SPEED_MULT,
  TENTACLE_SLAP_DAMAGE,
  TENTACLE_SLAP_HALF_WIDTH,
  TENTACLE_SWEEP_DAMAGE,
  TENTACLE_WHIP_APEX_SEC,
} from '../src/engine/warriors/constants/hentopius_skills';
import {
  GODS_HAND_COOLDOWN_SEC,
  GODS_HAND_DAMAGE,
  GODS_HAND_EDGE_X,
  GODS_HAND_LAUNCH_SEC,
  GODS_HAND_LINGER_SEC,
  GODS_HAND_PUNCH_HALF_WIDTH,
  GODS_HAND_PUNCH_X,
  GODS_HAND_RADIUS,
  GODS_HAND_RAISE_SEC,
  GODS_HAND_STUN_SEC,
  GODS_HAND_TELEGRAPH_SEC,
  GODS_HAND_THROW_SEC,
  GODS_HAND_WALL_DAMAGE,
} from '../src/engine/warriors/constants/gods_knight_skills';
import {
  BALL_DISSOLVE_SEC,
  BOUNCE_ARC_MAX_PEAK,
  BOUNCE_ARC_MAX_RISE,
  BOUNCE_ARC_MIN_PEAK,
  BOUNCE_ARC_PEAK_PER_UNIT,
  bounceArcLift,
  bounceArcPeak,
  CLASH_CRACK_SEC,
  CLASH_LAND_SEC,
  // CLASH_POP_SEC, (projectile clashing disabled: its flight pose commented out)
  clashLandingFrame,
  createClashLandingFrame,
  createDropOffFrame,
  // createFlyingSkeletonPose, (projectile clashing disabled)
  createRiderPose,
  createSkeletonLandingStart,
  DEPARTED_KEEP_SEC,
  dropOffFrame,
  // FLYING_LAND_PITCH, FLYING_LAUNCH_PITCH, flyingSkeletonPose, (projectile clashing disabled)
  keepSkeletonBallDrawn,
  RIDER_ARM_SPREAD,
  RIDER_DROP_SEC,
  RIDER_STRIDE_PER_ROLL,
  RIDER_TURN_RAD_PER_SEC,
  riderPose,
  riderStandHeight,
  skeletonBallDrawRadius,
  skeletonBallExitFx,
  skeletonBallHeat,
  // skeletonBallLook, (projectile clashing disabled: every ball is drawn intact)
  SIPHON_GRAB_MATCH_DIST,
  SkeletonBallVisualTracker,
  skeletonLandingStart,
  skullArcPose,
  BURN_HEAT_SPAN,
  WIND_BURN_MATCH_DIST,
  // type SkeletonBallLook, (projectile clashing disabled)
  type SkeletonBallSource,
  type SkeletonBallVisual,
  type SkullArcPose,
} from '../src/scene/skeletonBallVisuals';
import {
  addQuickStepZap,
  createQuickStepFx,
  QUICK_STEP_FX_MAX_QUADS,
  stepQuickStepFx,
  WAVE_FIZZLE_SEC,
  WAVE_POOL,
  ZAP_POOL,
} from '../src/scene/quickStepWaveVisuals';
import {
  boneWallInkBaseMetrics,
  boneWallInkStainMetrics,
  clearInkHits,
  consumeInkHit,
  INK_SLOW_CAP_STACKS,
  inkBlotchScale,
  inkBodySheen,
  inkCoatShellMetrics,
  inkGroundPuddleMetrics,
  inkSplatterBurstMetrics,
  notifyInkHit,
  shouldEmitInkFootTrail,
} from '../src/scene/inkVisuals';

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
}

const results: TestResult[] = [];

function runTest(name: string, fn: () => string | void): void {
  const detail = fn() ?? 'ok';
  results.push({ name, passed: true, detail });
  console.log(`  [PASS] ${name} (${detail})`);
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

/**
 * 1. Audit source files to confirm zero warrior-name / warrior-type checks exist inside
 *    SkillEntityManager (`src/engine/skillEntity.ts`) or the 4 migrated SkillDefinitions
 *    (`src/engine/skills/pass1Skills.ts`).
 */
function verifyZeroWarriorNameChecks(): string {
  const root = process.cwd();
  const files = [
    resolve(root, 'src/engine/skillEntity.ts'),
    resolve(root, 'src/engine/skills/pass1Skills.ts'),
  ];
  const forbiddenPatterns: Array<{ label: string; regex: RegExp }> = [
    { label: 'warriorId property check', regex: /\.\s*warriorId\b/ },
    { label: 'warrior.name / fighter.name check', regex: /\b(?:warrior|fighter|owner|opponent|attacker|target)\s*\.\s*name\b/ },
    { label: 'warrior.type / fighter.type check', regex: /\b(?:warrior|fighter|owner|opponent|attacker|target)\s*\.\s*type\b/ },
    {
      label: 'warrior ID literal',
      regex: /['"](?:gods_knight|hentopius|skelly_belly|fastboy|demzo|witch|boar|cat)['"]/,
    },
    {
      label: 'sun warrior ID literal',
      regex: /===\s*['"]sun['"]|!==\s*['"]sun['"]/,
    },
  ];

  for (const filePath of files) {
    const code = stripComments(readFileSync(filePath, 'utf8'));
    for (const { label, regex } of forbiddenPatterns) {
      const match = regex.exec(code);
      assert.equal(
        match,
        null,
        `Forbidden ${label} found in ${filePath}: ${match ? match[0] : ''}`,
      );
    }
  }
  return '0 warrior-name/type checks in skillEntity.ts & pass1Skills.ts';
}

/**
 * 2. Verify hitbox union geometry (`circle`, `rect`, `arc`, `ray`, `cone`), incremental entity IDs
 *    starting at 1, immunity tag integration, and Two-Level Deterministic Hit Guard.
 */
function verifyCoreModelAndHitGuards(): string {
  // Hitbox union checks: circle, rect, arc, ray, cone
  assert.equal(hitboxHitsCircle(0, 0, 0, { kind: 'circle', radius: 1 }, 0.8, 0, 0.3), true);
  assert.equal(hitboxHitsCircle(0, 0, 0, { kind: 'circle', radius: 1 }, 2.0, 0, 0.3), false);
  assert.equal(
    hitboxHitsCircle(2, 3, 0, { kind: 'rect', halfWidth: 1, halfDepth: 0.5 }, 2.9, 3.2, 0.2),
    true,
  );
  assert.equal(
    hitboxHitsRect(0, 0, 0, { kind: 'ray', startX: 0, startZ: -4, endX: 0, endZ: 4, halfWidth: 0.5 }, 0.4, 1, 0.3, 0.3),
    true,
  );
  assert.equal(
    hitboxHitsCircle(
      0,
      0,
      0,
      { kind: 'arc', startX: 0, startZ: -6, endZ: 6, fromTipX: 0, toTipX: 3, halfThickness: 0.45 },
      1.5,
      6.1,
      0.4,
    ),
    true,
  );
  // Forward cone facing +Z (`angle = 0`) with 45 deg half-angle and radius 4
  assert.equal(
    hitboxHitsCircle(0, 0, 0, { kind: 'cone', radius: 4, halfAngleRad: Math.PI / 4 }, 0.5, 2.5, 0.3),
    true,
  );
  assert.equal(
    hitboxHitsCircle(0, 0, 0, { kind: 'cone', radius: 4, halfAngleRad: Math.PI / 4 }, 3.2, 0.2, 0.2),
    false,
  );

  // Two-level hit guard: Level 1 (per-tick substep guard)
  const guard = new TickHitGuard();
  assert.equal(guard.tryAcquire(10, 'se:1', 'se:2', 'entity_collide'), true);
  assert.equal(guard.tryAcquire(10, 'se:1', 'se:2', 'entity_collide'), false);
  assert.equal(guard.tryAcquire(10, 'se:1', 'se:2', 'reflect'), true); // distinct hookType allowed
  assert.equal(guard.tryAcquire(11, 'se:1', 'se:2', 'entity_collide'), true); // next tick resets

  // Incremental ID starting at 1 + immunity helpers
  const sim = new GameSimulation(['gods_knight', 'hentopius']);
  sim.reset(['gods_knight', 'hentopius'], 'playing', 'classic');
  assert.equal(sim.skillEntities.getNextEntityId(), 1);

  const defaultBox = { kind: 'circle' as const, radius: 0.5 };
  const aegis = sim.skillEntities.spawn({ skillId: 'divine_aegis', ownerId: 0, hitbox: defaultBox }, sim);
  const hand = sim.skillEntities.spawn({ skillId: 'gods_hand', ownerId: 0, hitbox: defaultBox }, sim);
  const slap = sim.skillEntities.spawn({ skillId: 'tentacle_slap', ownerId: 1, hitbox: defaultBox }, sim);
  assert.equal(aegis.id, 1);
  assert.equal(hand.id, 2);
  assert.equal(slap.id, 3);
  assert.ok(isDamageReductionImmune(hand));
  assert.ok(isSizeReductionImmune(hand));
  assert.ok(!isDamageReductionImmune(slap));
  assert.ok(!isSizeReductionImmune(slap));

  // Round reset clears entities & hooks and resets nextEntityId = 1
  sim.reset(['gods_knight', 'hentopius'], 'playing', 'classic');
  assert.equal(sim.skillEntities.getEntities().length, 0);
  assert.equal(sim.skillEntities.getNextEntityId(), 1);
  assert.equal(sim.hasCastLock(0), false);
  return 'all 5 hitbox kinds, incremental IDs (1..3), immunities & TickHitGuard verified';
}

/**
 * 3. Verify target-agnostic modifiers (`cdrMultiplier`, `speedMultiplier`, `armorLayers`,
 *    `hpDrainPerSec`), locks (`moveLock`, `castLock`, `cancelLock`), `applyMovement`, `CasterPose`,
 *    `links`, and automatic `sourceEntityId` teardown on expire/cancel.
 */
function verifyTargetAgnosticModifiersAndTeardown(): string {
  const sim = new GameSimulation(['gods_knight', 'hentopius']);
  const dummyDef: SkillDefinition = {
    skillId: 'test_tether_aura',
    slot: 'W',
    defaultTags: ['aura', 'dps'],
    defaultAnchor: { mode: 'attachedToOwner', followFacing: true },
    onSpawn: () => {},
    onTick: () => {},
    onCollideEntity: () => {},
    onCollideWarrior: () => {},
    onCancel: () => {},
    onExpire: () => {},
  };
  sim.skillEntities.registerDefinition(dummyDef);
  sim.reset(['gods_knight', 'hentopius'], 'playing', 'classic');

  const source = sim.skillEntities.spawn(
    {
      skillId: 'test_tether_aura',
      ownerId: 0,
      hitbox: { kind: 'circle', radius: 1 },
      duration: 5,
      hp: 20,
      maxHp: 20,
    },
    sim,
  );
  const targetEntity = sim.skillEntities.spawn(
    {
      skillId: 'test_tether_aura',
      ownerId: 1,
      hitbox: { kind: 'circle', radius: 1 },
      duration: 5,
      hp: 15,
      maxHp: 15,
    },
    sim,
  );
  assert.ok(source && targetEntity);
  source.links.linkedEntityId = targetEntity.id;
  targetEntity.links.linkedEntityId = source.id;

  // Attach modifiers to BOTH enemy warrior (team 1) and enemy SkillEntity (`targetEntity.id`)
  sim.skillEntities.addModifier({
    sourceEntityId: source.id,
    targetKind: 'warrior',
    targetId: 1,
    speedMultiplier: 0.5,
    cdrMultiplier: 0.5, // 50% cooldown duration -> 2.0x faster cooldown tick speed
    hpDrainPerSec: 10,
    armorLayers: [{ id: 'hex_shell', hp: 12, maxHp: 12, priority: 1 }],
  });
  sim.skillEntities.addModifier({
    sourceEntityId: source.id,
    targetKind: 'entity',
    targetId: targetEntity.id,
    hpDrainPerSec: 6,
    speedMultiplier: 0.4,
  });
  sim.skillEntities.setLock({
    sourceEntityId: source.id,
    targetId: 0,
    moveLock: true,
    castLock: true,
    cancelLock: true,
  });
  sim.skillEntities.setPose({
    sourceEntityId: source.id,
    targetId: 0,
    pose: 'turnAround',
    priority: 5,
  });
  const f0 = sim.getFighterById(0);
  const f1 = sim.getFighterById(1);
  const startX1 = f1.x;
  sim.applyMovement(1, {
    kind: 'curve',
    sourceEntityId: source.id,
    fromX: startX1,
    targetX: startX1 + 1.2,
    duration: 0.25,
  });

  // Verify speedMultiplier & moveLock apply via FighterHookSummary
  f1.qCooldown = 2.0;
  const hooks0 = sim.skillEntities.buildFighterHookSummary(0);
  const hooks1 = sim.skillEntities.buildFighterHookSummary(1);
  assert.equal(currentMoveSpeed(f0, hooks0), 0);
  assert.ok(Math.abs(hooks1.speedMultiplier - 0.5) < 1e-6);
  assert.ok(Math.abs(hooks1.cdrMultiplier - 0.5) < 1e-6);
  assert.equal(hooks1.armorHp, 12);
  assert.equal(hooks0.pose, 'turnAround');
  assert.ok(Math.abs(sim.skillEntities.getSpeedMultiplier('entity', targetEntity.id) - 0.4) < 1e-6);

  // Step 30 ticks (0.5s): verify HP drain on both warrior & SkillEntity, CDR boost, and displacement
  const idle = createEmptyPlayerInput();
  for (let i = 0; i < 30; i++) {
    sim.stepWithInputs([idle, idle], SIMULATION_STEP_SEC);
  }
  assert.ok(f1.x > startX1 + 0.5, `Expected applyMovement displacement on warrior 1, got x=${f1.x}`);
  // 0.5s at 2.0x cdrMultiplier ticks ~1.0s off qCooldown (from 2.0 -> ~1.0)
  assert.ok(f1.qCooldown <= 1.05, `Expected 2x CDR to reduce qCooldown <= 1.05, got ${f1.qCooldown}`);
  // 0.5s at 10 hp/s drains 5 HP directly from warrior 1 (bypassing armor as pure drain)
  assert.equal(f1.hp, f1.maxHp - 5);
  // 0.5s at 6 hp/s drains 3 HP from targetEntity (15 -> 12)
  assert.ok(targetEntity.hp !== undefined && Math.abs(targetEntity.hp - 12) < 0.25);

  // Verify armor layer absorbs incoming combat damage on warrior 1
  const absorbed = sim.skillEntities.absorbDamageWithArmorLayer('warrior', 1, 9);
  assert.equal(absorbed?.absorbed, 9);
  assert.equal(sim.skillEntities.buildFighterHookSummary(1).armorHp, 3);

  // Cancel `source`: ALL locks, modifiers, poses, displacements, and reciprocal links must strip!
  sim.skillEntities.cancelEntity(source.id, 'manual', sim);
  sim.skillEntities.cleanupExpired(sim);

  const cleanHooks0 = sim.skillEntities.buildFighterHookSummary(0);
  const cleanHooks1 = sim.skillEntities.buildFighterHookSummary(1);
  assert.equal(cleanHooks0.moveLock, false);
  assert.equal(cleanHooks0.castLock, false);
  assert.equal(cleanHooks0.cancelLock, false);
  assert.equal(cleanHooks0.pose, null);
  assert.equal(cleanHooks1.speedMultiplier, 1);
  assert.equal(cleanHooks1.cdrMultiplier, 1);
  assert.equal(cleanHooks1.armorHp, 0);
  assert.equal(cleanHooks1.hpDrainPerSec, 0);
  assert.equal(sim.skillEntities.getSpeedMultiplier('entity', targetEntity.id), 1);
  assert.equal(targetEntity.links.linkedEntityId, null);

  return 'warrior & entity modifiers, locks, turnAround pose, displacement & auto-teardown verified';
}

/**
 * 4. Verify Pass 1 skill lifecycles, Tentacle Slap extending -> sweeping hitTargetIds reset,
 *    onCancel -> retracting, God's Hand canceler interrupting enemy startup, and owner death teardown.
 */
function verifyPass1LifecyclesAndEdgeCases(): string {
  // 4a. Tentacle Slap extending -> sweeping resets hitTargetIds (hits thrust + sweep once each)
  {
    const sim = new GameSimulation(['hentopius', 'cat']);
    sim.reset(['hentopius', 'cat'], 'playing', 'classic');
    const hen = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    hen.x = 0;
    cat.x = 0.2;
    cat.z = P2_BASELINE_Z;
    hen.ultCooldown = 0;

    const castE: PlayerInput = { moveX: 0, ult: true, taunt: null, q: false, w: false };
    const idle = createEmptyPlayerInput();
    sim.stepWithInputs([castE, idle], SIMULATION_STEP_SEC);
    const slap = sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap');
    assert.ok(slap);
    assert.equal(slap.state, 'extending');

    let sawSweeping = false;
    let sawRetracting = false;
    const liveSlap: SkillEntity = slap;
    for (let i = 0; i < 150; i++) {
      sim.stepWithInputs([idle, idle], SIMULATION_STEP_SEC);
      if (liveSlap.state === 'sweeping') sawSweeping = true;
      if (liveSlap.state === 'retracting') sawRetracting = true;
    }
    assert.equal(sawSweeping, true, 'Tentacle Slap must enter sweeping state');
    assert.equal(sawRetracting, true, 'Tentacle Slap must enter retracting state');
    // Thrust + Sweep, once each (never double-hitting within extending or sweeping)
    const slapTotal = TENTACLE_SLAP_DAMAGE + TENTACLE_SWEEP_DAMAGE;
    assert.equal(cat.hp, cat.maxHp - slapTotal, `Expected ${slapTotal} total thrust+sweep damage, got ${cat.maxHp - cat.hp}`);
    assert.equal(sim.skillEntities.getEntities().length, 0, 'Tentacle Slap must expire cleanly');
  }

  // 4b. Tentacle Slap meeting Divine Aegis (`blocker`): stop-and-sweep (full Hentopius-rework coverage in suite 6)
  {
    const sim = new GameSimulation(['hentopius', 'gods_knight']);
    sim.reset(['hentopius', 'gods_knight'], 'playing', 'classic');
    const hen = sim.getFighterById(0);
    const gk = sim.getFighterById(1);
    hen.x = 0;
    gk.x = 0;
    hen.ultCooldown = 0;
    gk.wCooldown = 0;

    const idle = createEmptyPlayerInput();
    // GK raises Divine Aegis (W), Hentopius casts Tentacle Slap (E)
    sim.stepWithInputs(
      [
        { moveX: 0, ult: true, taunt: null, q: false, w: false },
        { moveX: 0, ult: false, taunt: null, q: false, w: true },
      ],
      SIMULATION_STEP_SEC,
    );
    const slap = sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap');
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(1, 'divine_aegis');
    assert.ok(slap && aegis);

    let sawSweeping = false;
    let sawRetracting = false;
    for (let i = 0; i < 150; i++) {
      sim.stepWithInputs([idle, idle], SIMULATION_STEP_SEC);
      if (slap.state === 'sweeping') sawSweeping = true;
      if (slap.state === 'retracting') sawRetracting = true;
    }
    assert.equal(slap.data.halted, true, 'Divine Aegis must halt the extending Tentacle Slap');
    assert.equal(sawSweeping && sawRetracting, true, 'Halted Tentacle Slap must sweep, then retract');
    assert.equal(slap.cancelled, false, 'A halt is not a cancel: the sweep still plays');
    assert.equal(sim.skillEntities.getEntities().some((e) => e.skillId === 'tentacle_slap'), false);
  }

  // 4c. Tentacle Slap blocked by a sturdy Bone Wall: halts, is knocked back and sweeps short of Skelly
  {
    const sim = new GameSimulation(['hentopius', 'skelly_belly']);
    sim.reset(['hentopius', 'skelly_belly'], 'playing', 'classic');
    const hen = sim.getFighterById(0);
    const skelly = sim.getFighterById(1);
    hen.x = 0;
    skelly.x = 0;
    hen.ultCooldown = 0;
    skelly.wCooldown = 0;

    const idle = createEmptyPlayerInput();
    sim.stepWithInputs(
      [
        idle,
        { moveX: 0, ult: false, taunt: null, q: false, w: true },
      ],
      SIMULATION_STEP_SEC,
    );
    assert.ok(sim.getState().boneWalls.some((bw) => bw.active && bw.hitsLeft === BONE_WALL_MAX_HITS));

    sim.stepWithInputs(
      [
        { moveX: 0, ult: true, taunt: null, q: false, w: false },
        idle,
      ],
      SIMULATION_STEP_SEC,
    );
    const slap = sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap');
    assert.ok(slap);
    const wall = sim.getState().boneWalls.find((bw) => bw.active && bw.ownerTeam === 1);
    assert.ok(wall);
    const sweep = { endZ: null as number | null };
    let sawRetracting = false;
    for (let i = 0; i < 150; i++) {
      sim.stepWithInputs([idle, idle], SIMULATION_STEP_SEC);
      trackSweepEndZ(slap, sweep);
      if (slap.state === 'retracting') sawRetracting = true;
    }
    assert.equal(slap.data.halted, true, 'Bone Wall must halt the Tentacle Slap');
    assert.equal(slap.cancelled, false, 'A Bone Wall block is a halt (sweep), not a cancel');
    assert.equal(wall.hitsLeft, Math.max(0, BONE_WALL_MAX_HITS - 2), 'The wall takes 1 hit from thrust + 1 hit from sweep (2 total)');
    assert.equal(wall.active, BONE_WALL_MAX_HITS > 2, 'Thrust + sweep destroys a 2-hit Bone Wall in one cast');
    assertKnockedBack(slap, sweep.endZ, 'Bone Wall');
    assert.equal(sawRetracting, true, 'Halted slap sweeps, then retracts');
    assert.equal(skelly.hp, skelly.maxHp, 'Neither the blocked thrust nor the knocked-back sweep reaches Skelly');
  }

  // 4d. Active God's Hand (`canceler`) interrupts an enemy SkillEntity in `startup`
  {
    const sim = new GameSimulation(['gods_knight', 'gods_knight']);
    sim.reset(['gods_knight', 'gods_knight'], 'playing', 'classic');
    const gk0 = sim.getFighterById(0);
    const gk1 = sim.getFighterById(1);
    gk0.x = 0;
    gk1.x = 0;
    gk0.z = P1_BASELINE_Z;
    gk1.z = P2_BASELINE_Z;
    gk0.ultCooldown = 0;
    gk1.ultCooldown = 0;

    const idle = createEmptyPlayerInput();
    // Team 0 casts God's Hand at P2_BASELINE_Z first
    sim.stepWithInputs([{ moveX: 0, ult: true, taunt: null, q: false, w: false }, idle], SIMULATION_STEP_SEC);
    const hand0 = sim.skillEntities.findActiveByOwnerAndSkill(0, 'gods_hand');
    assert.ok(hand0);

    // Advance partway into telegraph, then spawn a startup entity for Team 1 right at P2_BASELINE_Z
    const stepsBefore = Math.floor((GODS_HAND_TELEGRAPH_SEC - 0.1) / SIMULATION_STEP_SEC);
    for (let i = 0; i < stepsBefore; i++) {
      sim.stepWithInputs([idle, idle], SIMULATION_STEP_SEC);
    }
    const enemyStartup = sim.skillEntities.spawn(
      { skillId: 'gods_hand', ownerId: 1, hitbox: { kind: 'circle', radius: 0.5 } },
      sim,
    );
    assert.ok(enemyStartup);
    // Move enemyStartup into hand0's strike zone while still in 'startup'
    enemyStartup.position.x = hand0.position.x;
    enemyStartup.position.z = hand0.position.z;
    enemyStartup.x = hand0.position.x;
    enemyStartup.z = hand0.position.z;
    assert.equal(enemyStartup.state, 'startup');
    assert.equal(sim.hasCastLock(1), false, "God's Hand itself does not apply a castLock");
    // Attach a scoped castLock to enemyStartup to verify canceler teardown releases locks on cancel
    sim.skillEntities.setLock({ sourceEntityId: enemyStartup.id, targetId: 1, castLock: true, remainingSec: 0.5 });
    assert.equal(sim.hasCastLock(1), true);

    // Step across hand0's impact tick: hand0 (`canceler`) must cancel enemyStartup and strip team 1's castLock!
    for (let i = 0; i < 12; i++) {
      sim.stepWithInputs([idle, idle], SIMULATION_STEP_SEC);
    }
    assert.equal(enemyStartup.cancelled, true, "God's Hand canceler must cancel overlapping enemy startup SkillEntity");
    assert.equal(sim.hasCastLock(1), false, 'Cancelled startup SkillEntity must immediately release castLock');
  }

  // 4e. Owner death immediately tears down all `offsetFromOwner` & `attachedToOwner` entities + locks
  {
    const sim = new GameSimulation(['hentopius', 'gods_knight']);
    sim.reset(['hentopius', 'gods_knight'], 'playing', 'classic');
    const hen = sim.getFighterById(0);
    const gk = sim.getFighterById(1);
    hen.x = 0;
    gk.x = 0;
    hen.hp = 5;
    gk.ultCooldown = 0;

    // GK casts unblockable God's Hand (E) onto Hen's position
    const idle = createEmptyPlayerInput();
    sim.stepWithInputs(
      [
        idle,
        { moveX: 0, ult: true, taunt: null, q: false, w: false },
      ],
      SIMULATION_STEP_SEC,
    );
    const stepsBeforeImpact = Math.floor((GODS_HAND_TELEGRAPH_SEC - 0.1) / SIMULATION_STEP_SEC);
    for (let i = 0; i < stepsBeforeImpact; i++) {
      sim.stepWithInputs([idle, idle], SIMULATION_STEP_SEC);
    }

    // Just before lethal impact, Hen has active `offsetFromOwner` (Flick + Tentacle Slap)
    // and `attachedToOwner` entities + locks/poses
    const box = { kind: 'circle' as const, radius: 0.5 };
    const flick = sim.skillEntities.spawn({ skillId: 'flick', ownerId: 0, hitbox: box }, sim);
    const slap = sim.skillEntities.spawn({ skillId: 'tentacle_slap', ownerId: 0, hitbox: box }, sim);
    const attached = sim.skillEntities.spawn(
      {
        skillId: 'divine_aegis',
        ownerId: 0,
        hitbox: box,
        anchor: { mode: 'attachedToOwner', followFacing: true },
      },
      sim,
    );
    sim.skillEntities.setLock({ sourceEntityId: attached.id, targetId: 0, moveLock: true });
    assert.ok(flick && slap && attached);

    for (let i = 0; i < 20 && hen.hp > 0; i++) {
      sim.stepWithInputs([idle, idle], SIMULATION_STEP_SEC);
    }
    assert.equal(hen.hp, 0, 'Expected owner 0 to be KOed by unblockable Gods Hand');
    const remainingOwner0 = sim.skillEntities
      .getEntities()
      .filter((e) => e.ownerId === 0 && e.anchor.mode !== 'detached');
    assert.equal(remainingOwner0.length, 0, 'Owner death must strip all anchored SkillEntities');
    const cleanHooks0 = sim.skillEntities.buildFighterHookSummary(0);
    assert.equal(cleanHooks0.pose, null);
    assert.equal(cleanHooks0.moveLock, false);
    assert.equal(cleanHooks0.castLock, false);
  }

  return 'extending->sweeping hit reset, aegis/wall halt+knockback, canceler vs startup & owner death teardown verified';
}

// =====================================================================================
// Hentopius rework verification helpers
// =====================================================================================

const IDLE: PlayerInput = createEmptyPlayerInput();
const CAST_E: PlayerInput = { moveX: 0, ult: true, taunt: null, q: false, w: false };
const PRESS_W: PlayerInput = { moveX: 0, ult: false, taunt: null, q: false, w: true };

/** Steps idle inputs, collecting events; `onTick` runs after every step (return true to stop early). */
function stepIdle(sim: GameSimulation, ticks: number, onTick?: (events: SimEvent[]) => boolean | void): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
    const events = sim.drainEvents();
    all.push(...events);
    if (onTick?.(events)) break;
  }
  return all;
}

/** A blocked slap's sweep runs TENTACLE_BLOCK_KNOCKBACK short of its contact point, back toward its base. */
function assertKnockedBack(slap: SkillEntity, sweepEndZ: number | null, label: string): void {
  assert.ok(sweepEndZ !== null, `${label}: blocked slap must sweep`);
  const laneDir = slap.facing.z >= 0 ? 1 : -1;
  const knocked = (Number(slap.data.haltZ) - sweepEndZ!) * laneDir;
  assert.ok(
    Math.abs(knocked - TENTACLE_BLOCK_KNOCKBACK) < 1e-6,
    `${label}: sweep must start ${TENTACLE_BLOCK_KNOCKBACK} short of the contact (got ${knocked.toFixed(3)})`,
  );
}

/** The farthest point the Tentacle tip reached along its lane during `sweeping` (arc `endZ`). */
function trackSweepEndZ(slap: SkillEntity, acc: { endZ: number | null }): void {
  if (slap.state === 'sweeping' && slap.hitbox.kind === 'arc') acc.endZ = slap.hitbox.endZ;
}

/**
 * 6. Tentacle Slap rework: stop-and-sweep against spatial defenses (Divine Aegis / Flick), Winion
 *    immunity to damage & size reduction, and God's Hand hard-cancel from extending / sweeping.
 */
function verifyTentacleSlapRework(): string {
  // 6a. vs Divine Aegis (`blocker`, close shield): halts at the shield face, is knocked back
  //     TENTACLE_BLOCK_KNOCKBACK and sweeps from there, so the sweep no longer reaches GK.
  let aegisDetail = '';
  {
    const sim = new GameSimulation(['hentopius', 'gods_knight']);
    sim.reset(['hentopius', 'gods_knight'], 'playing', 'classic');
    const hen = sim.getFighterById(0);
    const gk = sim.getFighterById(1);
    hen.x = 0;
    gk.x = 0;
    hen.ultCooldown = 0;
    gk.wCooldown = 0;
    sim.stepWithInputs([CAST_E, PRESS_W], SIMULATION_STEP_SEC);
    sim.drainEvents();
    const slap = sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap');
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(1, 'divine_aegis');
    assert.ok(slap && aegis);
    const parryBefore = Number(aegis.data.parryHits ?? 0);
    const frontDepth = defenseFrontDepth(aegis);
    assert.ok(
      Math.abs(frontDepth - (DIVINE_AEGIS_TUNING.offsetDistance + DIVINE_AEGIS_TUNING.zoneHalfDepth)) < 1e-9,
      'Aegis front face must come from its SkillDefinition tuning (offsetDistance + zoneHalfDepth)',
    );
    const geometryReaches = sweepReachesBehindDefense(aegis, gk.radius);
    assert.equal(geometryReaches, false, 'Knocked back from the close shield, the sweep must not reach GK');

    const sweep = { endZ: null as number | null };
    let thrustDamage = -1;
    const events = stepIdle(sim, 150, () => {
      trackSweepEndZ(slap, sweep);
      if (slap.state === 'sweeping' && thrustDamage < 0) thrustDamage = gk.maxHp - gk.hp;
    });
    assert.equal(slap.data.halted, true, 'Aegis must halt the Tentacle Slap extension');
    assert.equal(slap.data.haltById, aegis.id, 'Halt must be stamped by the Aegis entity');
    assert.equal(thrustDamage, 0, 'The halted thrust must deal no damage to GK');
    assert.ok(Number(slap.data.maxReach) < 1, 'Sweep must start early, from the halt point (maxReach < 1)');
    assert.ok(sweep.endZ !== null, 'Halted slap must sweep');
    // Sweep arc never passes the shield's front face (knocked back short of it)
    const shieldFaceZ = gk.z + frontDepth; // GK faces +z
    assert.ok(sweep.endZ! >= shieldFaceZ - 1e-6, `Sweep endZ ${sweep.endZ} must not pass the Aegis face ${shieldFaceZ}`);
    assertKnockedBack(slap, sweep.endZ, 'Divine Aegis');
    assert.equal(gk.hp, gk.maxHp, `Knocked-back sweep must not reach GK, took ${gk.maxHp - gk.hp}`);
    assert.ok(Number(aegis.data.parryHits ?? 0) >= parryBefore + 1, 'Aegis must count the halt as a block');
    assert.ok(events.some((e) => e.type === 'shield_deflect'), 'Aegis halt must flash at the contact point');
    assert.equal(sim.skillEntities.getEntities().some((e) => e.skillId === 'tentacle_slap'), false);
    aegisDetail = `aegis halt @z=${Number(slap.data.haltZ).toFixed(2)} knockback->sweep @z=${sweep.endZ!.toFixed(2)} 0dmg`;
  }

  // 6b. vs Flick (`reflector`, far C-curve): halts on the C, sweeps from there, and the sweep
  //     geometry does NOT reach the Flick caster. Flick is armed with W and casts itself on the thrust.
  let flickDetail = '';
  {
    const sim = new GameSimulation(['hentopius', 'hentopius']);
    sim.reset(['hentopius', 'hentopius'], 'playing', 'classic');
    const atk = sim.getFighterById(0);
    const def = sim.getFighterById(1);
    atk.x = 0;
    def.x = 0;
    atk.ultCooldown = 0;
    def.wCooldown = 0;
    sim.stepWithInputs([CAST_E, PRESS_W], SIMULATION_STEP_SEC);
    sim.drainEvents();
    const slap = sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap');
    assert.ok(slap);
    assert.ok(sim.skillEntities.findActiveByOwnerAndSkill(1, 'flick_armed'), 'W must arm Flick');

    let flick: SkillEntity | null = null;
    let flickSpawnTick = -1;
    const sweep = { endZ: null as number | null };
    stepIdle(sim, 150, () => {
      if (!flick) {
        const live = sim.skillEntities.findActiveByOwnerAndSkill(1, 'flick');
        if (live) {
          flick = live;
          flickSpawnTick = sim.getState().tick;
          assert.equal(slap.state, 'extending', 'Armed Flick must cast on the incoming thrust');
        }
      }
      trackSweepEndZ(slap, sweep);
    });
    const f = flick as SkillEntity | null;
    assert.ok(f, 'Armed Flick must cast against the incoming tentacle');
    assert.equal(sweepReachesBehindDefense(f, def.radius), false, 'Flick C is far: the halted sweep cannot reach Hentopius');
    assert.equal(slap.data.halted, true, 'Flick must halt the Tentacle Slap extension');
    assert.equal(slap.data.haltById, f.id, 'Halt must be stamped by the Flick entity');
    assert.ok(Number(f.data.reflectCount) >= 1, 'Flick must record the contact');
    assert.ok(sweep.endZ !== null, 'Halted slap must sweep');
    const cFaceZ = def.z + defenseFrontDepth(f);
    assert.ok(sweep.endZ! >= cFaceZ - 1e-6, `Sweep endZ ${sweep.endZ} must not pass the Flick C face ${cFaceZ}`);
    assertKnockedBack(slap, sweep.endZ, 'Flick');
    assert.equal(def.hp, def.maxHp, 'Neither the thrust nor the sweep may touch the Flick caster');
    flickDetail = `flick halt @z=${Number(slap.data.haltZ).toFixed(2)} (fired t${flickSpawnTick}) 0dmg`;
  }

  // 6c. vs Winions: kill counts and lateral nudge stay, but NO damage or size reduction
  {
    const sim = new GameSimulation(['hentopius', 'witch']);
    sim.reset(['hentopius', 'witch'], 'playing', 'classic');
    const hen = sim.getFighterById(0);
    const witch = sim.getFighterById(1);
    hen.x = 0;
    witch.x = 0;
    hen.ultCooldown = 0;
    assert.equal(sim.summonWinion(witch), true);
    const winion = sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    assert.ok(winion);
    sim.stepWithInputs([CAST_E, IDLE], SIMULATION_STEP_SEC);
    sim.drainEvents();
    const slap = sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap');
    assert.ok(slap);
    const winionId = winion.id;
    let minRayHalfWidth = Infinity;
    const slapHits: number[] = [];
    stepIdle(sim, 150, (events) => {
      if (slap.hitbox.kind === 'ray') minRayHalfWidth = Math.min(minRayHalfWidth, slap.hitbox.halfWidth);
      for (const e of events) {
        if (e.type === 'tentacle_slap' && e.hit) slapHits.push(e.damage);
      }
    });
    assert.equal(Number(slap.data.winionsKilled), 1, 'The Winion in the lane must be killed by the thrust');
    assert.ok(!(winion.active && winion.id === winionId), 'Killed Winion must be inactive');
    assert.equal(Number(slap.data.sizeMult), 1, 'Winions must not shrink Tentacle Slap');
    assert.equal(minRayHalfWidth, TENTACLE_SLAP_HALF_WIDTH, 'Thrust ray width must never be reduced by Winions');
    assert.ok(isDamageReductionImmune('tentacle_slap', 'winion'), 'tentacle_slap must be winion damage-reduction immune');
    assert.ok(isSizeReductionImmune('tentacle_slap', 'winion'), 'tentacle_slap must be winion size-reduction immune');
    assert.equal(isSizeReductionImmune('tentacle_slap', 'wind'), false, 'Winion immunity must not leak to Solar Wind');
    assert.deepEqual(
      slapHits,
      [TENTACLE_SLAP_DAMAGE, TENTACLE_SWEEP_DAMAGE],
      `Witch must take full thrust (${TENTACLE_SLAP_DAMAGE}) + sweep (${TENTACLE_SWEEP_DAMAGE}) through a Winion, got ${slapHits.join('+')}`,
    );
  }

  // 6c'. The 2nd Winion in the lane BLOCKS the thrust: halt, knockback, sweep (no retract-cancel),
  //      and the knocked-back sweep does not reach the Witch
  {
    const sim = new GameSimulation(['hentopius', 'witch']);
    sim.reset(['hentopius', 'witch'], 'playing', 'classic');
    const hen = sim.getFighterById(0);
    const witch = sim.getFighterById(1);
    hen.x = 0;
    witch.x = 0;
    hen.ultCooldown = 0;
    assert.equal(sim.summonWinion(witch), true);
    assert.equal(sim.summonWinion(witch), true);
    sim.stepWithInputs([CAST_E, IDLE], SIMULATION_STEP_SEC);
    sim.drainEvents();
    const slap = sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap');
    assert.ok(slap);
    const sweep = { endZ: null as number | null };
    let sawSweeping = false;
    let sawRetracting = false;
    stepIdle(sim, 150, () => {
      trackSweepEndZ(slap, sweep);
      if (slap.state === 'sweeping') sawSweeping = true;
      if (slap.state === 'retracting') sawRetracting = true;
    });
    assert.equal(Number(slap.data.winionsKilled), 2, 'Both Winions in the lane die');
    assert.equal(slap.data.halted, true, 'The 2nd Winion must halt (block) the thrust');
    assert.equal(slap.cancelled, false, 'A Winion block must not cancel straight into retracting');
    assert.equal(sawSweeping && sawRetracting, true, 'Winion-blocked slap must sweep, then retract');
    assertKnockedBack(slap, sweep.endZ, 'Winion');
    assert.equal(witch.hp, witch.maxHp, 'Knocked-back sweep must not reach the Witch behind her Winions');
  }

  // 6d. vs God's Hand (`canceler`): hard-cancel straight into `retracting` from extending AND from
  //     sweeping, with hitbox / pose / lock teardown and no further damage.
  const cancelStates: string[] = [];
  for (const target of ['extending', 'sweeping'] as const) {
    // Cast so that it lands a few ticks short of the slap's full reach, or a few into its sweep
    const apexTicks = Math.round(TENTACLE_WHIP_APEX_SEC / SIMULATION_STEP_SEC);
    const handTicks = Math.round(GODS_HAND_TELEGRAPH_SEC / SIMULATION_STEP_SEC);
    const castHandAt = apexTicks - handTicks + (target === 'extending' ? -4 : 10);
    const sim = new GameSimulation(['hentopius', 'gods_knight']);
    sim.reset(['hentopius', 'gods_knight'], 'playing', 'classic');
    const hen = sim.getFighterById(0);
    const gk = sim.getFighterById(1);
    // GK stands just off the thrust lane (dx 1.45 > lane half-width 0.85 + body 0.54) while the hand
    // comes down on Hentopius, right over the base of his tentacle
    hen.x = -0.85;
    gk.x = 0.6;
    hen.ultCooldown = 0;
    gk.ultCooldown = 0;
    sim.stepWithInputs([CAST_E, IDLE], SIMULATION_STEP_SEC);
    const slap = sim.skillEntities.findActiveByOwnerAndSkill(0, 'tentacle_slap');
    assert.ok(slap);
    stepIdle(sim, castHandAt - 1);
    sim.stepWithInputs([IDLE, CAST_E], SIMULATION_STEP_SEC);
    const hand = sim.skillEntities.findActiveByOwnerAndSkill(1, 'gods_hand');
    assert.ok(hand, "GK must cast God's Hand");
    let stateBeforeImpact = '';
    let cancelTick = -1;
    let interrupted = false;
    stepIdle(sim, 60, (events) => {
      if (hand.state === 'startup') stateBeforeImpact = slap.state;
      if (slap.cancelled && cancelTick < 0) {
        cancelTick = sim.getState().tick;
        interrupted = events.some((e) => e.type === 'interrupt' && e.team === 0);
        return true;
      }
      return false;
    });
    assert.equal(stateBeforeImpact, target, `Precondition: slap must be ${target} as God's Hand lands`);
    assert.ok(cancelTick > 0, `God's Hand must hard-cancel a ${target} Tentacle Slap`);
    assert.equal(interrupted, true, 'Canceler must emit an interrupt at the cancelled entity');
    assert.equal(slap.state, 'retracting', `Cancelled ${target} Tentacle Slap must go straight into retracting`);
    assert.equal(slap.tags.length, 0, 'Retracting slap must drop its extending/sweep tags');
    assert.equal(slap.hitbox.kind, 'ray', 'Retracting slap shows only its retract ray');
    const gkHpAtCancel = gk.hp;
    const posesFromSlap = sim.skillEntities.getActivePose(0);
    assert.ok(posesFromSlap === null || posesFromSlap === 'cast', 'Only the retract cast pose may remain');
    stepIdle(sim, 120);
    assert.equal(gk.hp, gkHpAtCancel, 'A cancelled Tentacle Slap must deal no further damage');
    assert.equal(sim.skillEntities.getEntities().some((e) => e.id === slap.id), false, 'Cancelled slap must expire');
    const hooks = sim.skillEntities.buildFighterHookSummary(0);
    assert.equal(hooks.castLock, false);
    assert.equal(hooks.moveLock, false);
    assert.equal(hen.ultCooldown > 0, true, 'Cancelled Tentacle Slap still pays its cooldown');
    cancelStates.push(target);
  }

  return `${aegisDetail}; ${flickDetail}; winion full 10+5 / no shrink, 2nd winion blocks+knockback; God's Hand cancels ${cancelStates.join(' & ')} -> retracting`;
}

interface FlickRig {
  sim: GameSimulation;
  hen: ReturnType<GameSimulation['getFighterById']>;
  flick: SkillEntity;
  proj: ReturnType<GameSimulation['spawnStandardAttack']>;
}

/**
 * Hentopius (team 0, facing -z) casts Flick; an enemy ball flies straight at the C along x = `laneX`
 * at `speed`, starting `gap` units short of the C's apex.
 */
function flickRig(laneX: number, gap: number, speed = 6, senderX = 3.5): FlickRig {
  const sim = new GameSimulation(['hentopius', 'cat']);
  sim.reset(['hentopius', 'cat'], 'playing', 'classic');
  const hen = sim.getFighterById(0);
  const cat = sim.getFighterById(1);
  hen.x = 0;
  hen.z = P1_BASELINE_Z;
  cat.x = senderX;
  cat.z = P2_BASELINE_Z;
  hen.wCooldown = 0;
  const proj = sim.spawnStandardAttack(cat);
  proj.x = laneX;
  proj.z = hen.z - FLICK_TUNING.offsetDistance - gap;
  proj.vx = 0;
  proj.vz = speed;
  proj.homingPhase = undefined;
  proj.spreadLane = undefined;
  const flick = sim.spawnFlick(hen);
  sim.drainEvents();
  return { sim, hen, flick, proj };
}

/**
 * 7. Flick rework: exact 0.25s live window (none during the ink smear), left/center/right
 *    contact segments, no wall bounces after a flick, no re-reflection, flash at the contact point.
 */
function verifyFlickRework(): string {
  const activeTicksExpected = Math.round(FLICK_TUNING.activeSec / SIMULATION_STEP_SEC);

  // 7a. Exact 0.25s cutoff, then a non-interactive ink smear
  {
    const { sim, hen, flick } = flickRig(0, 50); // ball far away (never arrives in this block)
    assert.equal(flick.hitbox.kind, 'crescent');
    assert.ok(Math.abs(flick.anchor.offsetDistance! - FLICK_TUNING.offsetDistance) < 1e-9);
    // C apex sits offsetDistance in front of the owner along facing (team 0 faces -z)
    assert.ok(Math.abs(flick.position.z - (hen.z - FLICK_TUNING.offsetDistance)) < 1e-6, 'C apex at offset');
    let liveTicks = 0;
    let fadingTicks = 0;
    for (let i = 0; i < 60; i++) {
      sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
      if (flick.state === 'active' && flick.tags.includes('reflector') && isFlickWindowLive(flick)) liveTicks += 1;
      if (flick.state === 'fading') {
        fadingTicks += 1;
        assert.equal(flick.tags.length, 0, 'Ink smear must carry no reflector tag');
        assert.equal(sim.skillEntities.buildFighterHookSummary(0).pose, null, 'Block pose must end with the window');
      }
    }
    assert.equal(liveTicks, activeTicksExpected, `Flick must be live for exactly ${activeTicksExpected} ticks, got ${liveTicks}`);
    assert.equal(
      fadingTicks,
      Math.round(FLICK_TUNING.inkSmearSec / SIMULATION_STEP_SEC),
      `Ink smear must last ${FLICK_TUNING.inkSmearSec}s`,
    );
    assert.equal(sim.skillEntities.getEntities().some((e) => e.id === flick.id), false, 'Flick must expire after its smear');
    assert.ok(hen.wCooldown > 0, 'Flick cooldown starts on cast');
  }

  // 7b. A ball arriving during the ink smear is NOT reflected (it hits Hentopius)
  {
    // Contact with the C band at ~0.35s (> 0.25s window)
    const { sim, hen, flick, proj } = flickRig(0, FLICK_TUNING.curveHalfThickness + 0.3 + 6 * 0.35);
    const events = stepIdle(sim, 60);
    assert.equal(Number(flick.data.reflectCount), 0, 'No reflection after the 0.25s window');
    assert.equal(events.some((e) => e.type === 'tentacle_deflect'), false, 'No deflect flash during the smear');
    assert.equal(proj.ownerTeam, 1, 'Ball must still belong to the attacker');
    assert.ok(hen.hp < hen.maxHp, 'Ball arriving during the ink smear must hit Hentopius');
  }

  // 7c. Back to sender: whichever segment it touches (left / center / right), a flicked ball flies an
  //     angled straight line at the enemy who threw it; flash at contact, no wall bounce, single reflection
  const facingAngle = Math.PI; // team 0 faces -z: atan2(0, -1)
  const lanes: Array<{ laneX: number; segment: 'left' | 'center' | 'right'; senderX: number }> = [
    // Team 0 faces -z, so its own left is world -x and its right is world +x. Senders stand on the
    // opposite side of the touched segment to show the segment does not steer the return.
    { laneX: -0.75, segment: 'left', senderX: 3.5 },
    { laneX: 0, segment: 'center', senderX: -2.5 },
    { laneX: 0.75, segment: 'right', senderX: -3.5 },
  ];
  const angleReport: string[] = [];
  for (const { laneX, segment, senderX } of lanes) {
    const { sim, hen, flick, proj } = flickRig(laneX, 0.6, 6, senderX);
    const sender = sim.getFighterById(1);
    const speedIn = Math.hypot(proj.vx, proj.vz);
    let reflectEvents: SimEvent[] = [];
    let reflectTick = -1;
    let vxAtReflect = 0;
    let vzAtReflect = 0;
    let ballAtReflect = { x: 0, z: 0 };
    let sawWallBounce = false;
    let vxFlipped = false;
    const projId = proj.id;
    for (let i = 0; i < 120; i++) {
      sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
      const events = sim.drainEvents();
      const deflects = events.filter((e) => e.type === 'tentacle_deflect');
      if (deflects.length) reflectEvents = reflectEvents.concat(deflects);
      if (reflectTick < 0 && proj.ownerTeam === 0) {
        reflectTick = i + 1;
        vxAtReflect = proj.vx;
        vzAtReflect = proj.vz;
        ballAtReflect = { x: proj.x, z: proj.z };
        assert.ok(isFlickWindowLive(flick), 'Reflection must happen inside the live window');
      }
      const live = sim.getState().projectiles.some((p) => p.id === projId);
      if (reflectTick > 0 && live) {
        if (events.some((e) => e.type === 'wall_bounce')) sawWallBounce = true;
        if (Math.abs(vxAtReflect) > 1e-6 && Math.sign(proj.vx) !== Math.sign(vxAtReflect)) vxFlipped = true;
      }
    }
    assert.ok(reflectTick > 0, `${segment}: ball must be reflected`);
    assert.equal(reflectEvents.length, 1, `${segment}: exactly one reflection flash, got ${reflectEvents.length}`);
    assert.equal(Number(flick.data.reflectCount), 1, `${segment}: exactly one reflection`);
    const ev = reflectEvents[0];
    assert.ok(ev.type === 'tentacle_deflect');
    assert.equal(ev.segment, segment, `lane x=${laneX} must hit the ${segment} segment`);
    // Flash at the contact point on the C (which the renderer reads from data.lastContactX/Z)
    assert.equal(ev.x, flick.data.lastContactX);
    assert.equal(ev.z, flick.data.lastContactZ);
    const pivotX = flick.position.x - Math.sin(flick.angle) * FLICK_TUNING.curveRadius;
    const pivotZ = flick.position.z - Math.cos(flick.angle) * FLICK_TUNING.curveRadius;
    assert.ok(
      Math.abs(Math.hypot(ev.x - pivotX, ev.z - pivotZ) - FLICK_TUNING.curveRadius) < 1e-6,
      `${segment}: flash must sit on the C-curve`,
    );
    // ...at the C point the ball actually touched (nearest to it; the ball may have moved one tick since)
    const touchReach = proj.radius + FLICK_TUNING.curveHalfThickness + Math.hypot(vxAtReflect, vzAtReflect) * SIMULATION_STEP_SEC;
    assert.ok(
      Math.hypot(ev.x - ballAtReflect.x, ev.z - ballAtReflect.z) <= touchReach + 1e-6,
      `${segment}: flash must be where the ball touched the C`,
    );
    assert.ok(Math.sign(ev.x) === Math.sign(laneX) || laneX === 0, `${segment}: flash on the touched side`);
    // Return direction & speed
    const speedOut = Math.hypot(vxAtReflect, vzAtReflect);
    assert.ok(Math.abs(speedOut - speedIn * TENTACLE_DEFLECT_SPEED_MULT) < 1e-6, `${segment}: return speed x${TENTACLE_DEFLECT_SPEED_MULT}`);
    const outAngle = Math.atan2(vxAtReflect, vzAtReflect);
    let off = outAngle - facingAngle;
    while (off > Math.PI) off -= Math.PI * 2;
    while (off < -Math.PI) off += Math.PI * 2;
    // Aimed at the sender (a ball moving along that line keeps the same bearing to a standing sender)
    const bearing = Math.atan2(sender.x - ballAtReflect.x, sender.z - ballAtReflect.z);
    let expectedOff = bearing - facingAngle;
    while (expectedOff > Math.PI) expectedOff -= Math.PI * 2;
    while (expectedOff < -Math.PI) expectedOff += Math.PI * 2;
    assert.ok(
      Math.abs(off - expectedOff) < 1e-6,
      `${segment}: return angle off facing ${(off * 180) / Math.PI}° expected ${(expectedOff * 180) / Math.PI}° (at sender)`,
    );
    assert.equal(Math.sign(vxAtReflect), Math.sign(senderX), `${segment}: angled toward the sender's side`);
    assert.ok(sender.hp < sender.maxHp, `${segment}: the flicked ball must fly back into its standing sender`);
    assert.equal(proj.noWallBounce, true);
    assert.equal(sawWallBounce, false, `${segment}: flicked ball must not wall-bounce`);
    assert.equal(vxFlipped, false, `${segment}: flicked ball must never reverse off a side wall`);
    assert.equal(hen.hp, hen.maxHp, `${segment}: reflected ball must not hit Hentopius`);
    angleReport.push(`${segment} ${((off * 180) / Math.PI).toFixed(0)}°`);
  }

  // 7c'. The return line is clamped to returnMaxAngleDeg off facing (a sender far off to the side)
  {
    const { flick } = flickRig(0, 50);
    const maxOff = (FLICK_TUNING.returnMaxAngleDeg * Math.PI) / 180;
    for (const side of [-1, 1]) {
      const r = computeFlickReflection(flick, flick.position.x, flick.position.z, {
        x: flick.position.x + side * 10,
        z: flick.position.z,
      });
      let off = Math.atan2(r.dirX, r.dirZ) - facingAngle;
      while (off > Math.PI) off -= Math.PI * 2;
      while (off < -Math.PI) off += Math.PI * 2;
      assert.ok(Math.abs(Math.abs(off) - maxOff) < 1e-9, `Return must clamp to ${FLICK_TUNING.returnMaxAngleDeg}°, got ${(off * 180) / Math.PI}°`);
      assert.equal(Math.sign(r.dirX), side);
    }
  }

  // 7d. No re-reflection loop: a ball already flicked by this C (hitTargetIds) is never flicked again,
  //     even if it re-enters the live C as an enemy ball on a later tick.
  {
    const { sim, hen, flick, proj } = flickRig(0, 0.4);
    let firstTick = -1;
    for (let i = 0; i < 10 && firstTick < 0; i++) {
      sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
      if (proj.ownerTeam === 0) firstTick = i + 1;
    }
    assert.ok(firstTick > 0);
    sim.drainEvents();
    assert.ok(isFlickWindowLive(flick), 'Window must still be live for the re-entry check');
    assert.ok(flick.hitTargetIds.has(`proj:${proj.id}`), 'Reflected ball must be in the Flick hitTargetIds');
    // Force it back at Hentopius as an enemy ball, inside the C
    proj.ownerTeam = 1;
    proj.vx = 0;
    proj.vz = Math.abs(proj.vz);
    proj.x = flick.position.x;
    proj.z = flick.position.z;
    const events = stepIdle(sim, 30);
    assert.equal(Number(flick.data.reflectCount), 1, 'A ball must never be reflected twice by one Flick');
    assert.equal(events.some((e) => e.type === 'tentacle_deflect'), false);
    assert.ok(hen.hp < hen.maxHp, 'The re-entering ball passes the spent contact and lands');
  }

  // 7e. Armed: W arms Flick (no C, no tags, cooldown held, no time limit); the first ball about
  //     to reach the C casts the live 0.25s C itself, which reflects it; the cooldown starts then.
  let armedDetail = '';
  {
    const sim = new GameSimulation(['hentopius', 'cat']);
    sim.reset(['hentopius', 'cat'], 'playing', 'classic');
    const hen = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    hen.x = 0;
    cat.x = 3.5;
    hen.wCooldown = 0;
    sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    const events0 = sim.drainEvents();
    const armed = sim.skillEntities.findActiveByOwnerAndSkill(0, 'flick_armed');
    // Holding W (no fresh press) neither stacks nor unarms it (the toggle is suite 9's)
    for (let i = 0; i < 20; i++) sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    assert.ok(armed, 'W must arm Flick');
    assert.equal(armed.tags.length, 0, 'Armed Flick carries no reflector tag');
    assert.equal(sim.skillEntities.findActiveByOwnerAndSkill(0, 'flick'), undefined, 'Arming must not cast the C');
    assert.ok(events0.some((e) => e.type === 'skill' && e.skillId === 'flick_armed'), 'Arming emits its cue');
    assert.equal(hen.tentacleFlickArmed, true, 'Compat getter reads armed');
    // Waits with no time limit, cooldown held
    stepIdle(sim, 300);
    assert.equal(armed.state, 'active', 'Armed Flick waits indefinitely');
    assert.equal(hen.wCooldown, 0, 'Cooldown is held while armed');
    assert.equal(
      sim.skillEntities.getEntities().filter((e) => e.ownerId === 0 && (e.skillId === 'flick' || e.skillId === 'flick_armed')).length,
      1,
      'Holding W while armed must not stack',
    );
    // An incoming ball triggers it
    const proj = sim.spawnStandardAttack(cat);
    proj.x = 0;
    proj.z = hen.z - FLICK_TUNING.offsetDistance - 1.5;
    proj.vx = 0;
    proj.vz = 6;
    proj.homingPhase = undefined;
    proj.spreadLane = undefined;
    let castTick = -1;
    let castWhileBallAway = false;
    let flick: SkillEntity | undefined;
    for (let i = 0; i < 90; i++) {
      sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
      if (!flick) {
        flick = sim.skillEntities.findActiveByOwnerAndSkill(0, 'flick');
        if (flick) {
          castTick = i + 1;
          castWhileBallAway = proj.ownerTeam === 1 || Number(flick.data.reflectCount) <= 1;
          assert.equal(armed.state, 'expired', 'The armed entity hands off to the live C');
          assert.ok(Math.abs(hen.wCooldown - FLICK_TUNING.cooldownSec) < 1e-9, 'Cooldown starts when the C is cast');
        }
      }
    }
    assert.ok(flick && castTick > 0, 'The incoming ball must set off the armed Flick');
    assert.ok(castWhileBallAway, 'The C is cast on the trigger, as the ball arrives');
    assert.equal(proj.ownerTeam, 0, 'The triggering ball is flicked back');
    assert.equal(hen.hp, hen.maxHp, 'Armed Flick protects Hentopius from the triggering ball');
    assert.equal(sim.skillEntities.findActiveByOwnerAndSkill(0, 'flick_armed'), undefined, 'Spent: no longer armed');
    armedDetail = `armed waits 300+ ticks, cast on trigger t+${castTick}`;
  }

  // 7f. Standard (Auto) arms Flick whenever it is ready
  {
    const sim = new GameSimulation(['hentopius', 'cat']);
    sim.reset(['hentopius', 'cat'], 'playing', 'standard');
    sim.getFighterById(0).wCooldown = 0;
    stepIdle(sim, 30);
    assert.ok(sim.skillEntities.findActiveByOwnerAndSkill(0, 'flick_armed') || sim.skillEntities.findActiveByOwnerAndSkill(0, 'flick'), 'Standard must arm Flick when ready');
  }

  return `${armedDetail}; ${activeTicksExpected} live ticks, smear inert, back to sender ${angleReport.join(' / ')} (clamp ${FLICK_TUNING.returnMaxAngleDeg}°), no wall bounce, single reflection, flash on C`;
}

/**
 * 8. Armed W defenses (Solar Wind, the reference Flick now follows): W arms it, it waits with its
 *    cooldown held, the first enemy ball inside its radius sets it off, and the cooldown starts when
 *    it ends.
 */
function verifyArmedSolarWind(): string {
  const sim = new GameSimulation(['sun', 'cat']);
  sim.reset(['sun', 'cat'], 'playing', 'classic');
  const sun = sim.getFighterById(0);
  const cat = sim.getFighterById(1);
  sun.x = 0;
  cat.x = 0;
  sun.wCooldown = 0;
  sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
  assert.equal(sun.sunWindArmed, true, 'W must arm Solar Wind');
  assert.equal(sun.sunWindTimer, 0, 'Armed Solar Wind is not blowing yet');
  stepIdle(sim, 240);
  assert.equal(sun.sunWindArmed && sun.sunWindTimer === 0 && sun.wCooldown === 0, true, 'Armed Solar Wind waits, cooldown held');
  const proj = sim.spawnStandardAttack(cat);
  proj.x = 0;
  proj.z = sun.z - SOLAR_WIND_RADIUS - 1;
  proj.vx = 0;
  proj.vz = 6;
  proj.homingPhase = undefined;
  let triggeredTick = -1;
  let endedTick = -1;
  for (let i = 0; i < 300 && endedTick < 0; i++) {
    sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
    if (triggeredTick < 0 && sun.sunWindTimer > 0) {
      triggeredTick = i + 1;
      assert.ok(Math.hypot(proj.x - sun.x, proj.z - sun.z) <= SOLAR_WIND_RADIUS + proj.radius + 0.2, 'Set off as the ball enters');
    }
    if (triggeredTick > 0 && !sun.sunWindArmed) endedTick = i + 1;
  }
  assert.ok(triggeredTick > 0, 'An incoming ball must set off the armed Solar Wind');
  assert.ok(endedTick > 0, 'The wind must die down');
  const blewSec = (endedTick - triggeredTick + 1) * SIMULATION_STEP_SEC;
  assert.ok(Math.abs(blewSec - SOLAR_WIND_DURATION_SEC) < 2 * SIMULATION_STEP_SEC, `Wind blows ${SOLAR_WIND_DURATION_SEC}s, got ${blewSec}`);
  assert.ok(Math.abs(sun.wCooldown - SOLAR_WIND_COOLDOWN_SEC) < 1e-9, 'Cooldown starts when the wind ends');
  return `armed 240+ ticks, set off at t+${triggeredTick}, blew ${blewSec.toFixed(2)}s, then ${SOLAR_WIND_COOLDOWN_SEC}s cooldown`;
}

/**
 * 9. Pre-cast arm toggle (Classic): a fresh press of an armed skill's key unarms it (no real
 *    cooldown, no cast cue); each slot ignores toggles for ARM_TOGGLE_COOLDOWN_SEC after arming or
 *    unarming (other keys don't touch it); firing on the trigger is never delayed; stuns,
 *    interrupts, KOs and round resets clear the armed state and the toggle timers. Soul Siphon
 *    arms with nothing in reach and eats the first meal to come within it.
 */
function verifyArmToggle(): string {
  const toggleTicks = Math.round(ARM_TOGGLE_COOLDOWN_SEC / SIMULATION_STEP_SEC);
  const castCue = (events: SimEvent[]) =>
    events.filter((e) => e.type === 'skill' || e.type === 'skill_denied' || e.type === 'shield_deflect');

  // 9a. Divine Aegis: arm -> unarm blocked before 0.2s -> unarm at 0.2s, no cooldown, no cue;
  //     re-arm blocked for 0.2s after the unarm, and holding W since the unarm never re-arms it.
  {
    const sim = new GameSimulation(['gods_knight', 'cat']);
    sim.reset(['gods_knight', 'cat'], 'playing', 'classic');
    const gk = sim.getFighterById(0);
    gk.wCooldown = 0;
    sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC); // pass 0: armed
    assert.ok(sim.isSlotArmed(gk, 'w'), 'W must arm the Divine Aegis');
    assert.ok(Math.abs(gk.wArmToggleTimer - ARM_TOGGLE_COOLDOWN_SEC) < 1e-9, 'Arming starts the toggle cooldown');
    sim.drainEvents();
    // Fresh presses inside the 0.2s are ignored (it stays armed)
    for (let k = 1; k < toggleTicks; k++) {
      sim.stepWithInputs([k % 2 === 0 ? PRESS_W : IDLE, IDLE], SIMULATION_STEP_SEC);
      assert.ok(sim.isSlotArmed(gk, 'w'), `Unarm must be blocked ${k} ticks after arming`);
    }
    assert.equal(castCue(sim.drainEvents()).length, 0, 'Blocked toggles play nothing');
    // At exactly 0.2s a fresh press unarms it (toggleTicks is even: the pass before was IDLE)
    assert.equal(toggleTicks % 2, 0);
    sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    const unarmEvents = sim.drainEvents();
    assert.equal(sim.isSlotArmed(gk, 'w'), false, 'A fresh press at 0.2s must unarm it');
    assert.equal(sim.skillEntities.findActiveByOwnerAndSkill(0, 'divine_aegis', true), undefined, 'The shield is gone at once');
    assert.equal(sim.getState().fighters[0].gkShieldUp, false, 'The armed indicator clears immediately');
    assert.equal(gk.wCooldown, 0, 'Unarming spends no cooldown');
    assert.equal(castCue(unarmEvents).length, 0, 'Unarming plays no cast flash or sound');
    // Held since the unarm: never re-arms, even after the toggle cooldown
    for (let i = 0; i < toggleTicks * 3; i++) sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    assert.equal(sim.isSlotArmed(gk, 'w'), false, 'Holding W after an unarm must not re-arm it');
    // Released: a fresh press inside the 0.2s after an unarm is ignored...
    const sim2 = new GameSimulation(['gods_knight', 'cat']);
    sim2.reset(['gods_knight', 'cat'], 'playing', 'classic');
    const gk2 = sim2.getFighterById(0);
    gk2.wCooldown = 0;
    sim2.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    stepIdle(sim2, toggleTicks);
    sim2.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC); // unarm
    assert.equal(sim2.isSlotArmed(gk2, 'w'), false);
    sim2.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
    sim2.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    assert.equal(sim2.isSlotArmed(gk2, 'w'), false, 'Re-arming is blocked inside the toggle cooldown');
    // ...and one after it arms it again
    stepIdle(sim2, toggleTicks);
    sim2.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    assert.ok(sim2.isSlotArmed(gk2, 'w'), 'A fresh press after the toggle cooldown re-arms it');
    assert.equal(gk2.wCooldown, 0, 'Arm / unarm / re-arm never spent the real cooldown');
  }

  // 9b. W -> E -> W within 0.2s: E (Sun's Sunray) casts normally, and W stays blocked by its own
  //     timer (W is handled on the channel path then); W unarms once its own 0.2s is up.
  {
    const sim = new GameSimulation(['sun', 'cat']);
    sim.reset(['sun', 'cat'], 'playing', 'classic');
    const sun = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    cat.x = 3.5;
    sun.x = -3.5;
    sun.wCooldown = 0;
    sun.ultCooldown = 0;
    sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC); // W at t0: armed
    sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
    sim.stepWithInputs([CAST_E, IDLE], SIMULATION_STEP_SEC); // E at t0+2
    assert.ok(sun.sunrayTimer > 0, 'E must cast through the W toggle cooldown');
    assert.equal(sun.eArmToggleTimer, 0, 'A non-armed E has no toggle timer');
    sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
    sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC); // W at t0+4 (< 0.2s)
    assert.ok(sim.isSlotArmed(sun, 'w'), 'W -> E -> W inside 0.2s: W is still blocked by its own timer');
    stepIdle(sim, toggleTicks - 5);
    sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC); // t0 + toggleTicks
    assert.equal(sim.isSlotArmed(sun, 'w'), false, 'W unarms once its own 0.2s is up');
    assert.equal(sun.sunWindArmed, false);
    assert.equal(sun.wCooldown, 0, 'Unarmed Solar Wind spends no cooldown');
    assert.ok(sun.sunrayTimer > 0, 'The Sunray keeps going');
  }

  // 9c. Armed Soul Siphon: W arms with nothing in reach (no "too far" denial), waits with its
  //     cooldown held, and the first ball to come within reach is eaten inside the 0.2s toggle
  //     cooldown (firing is never delayed). The cooldown starts after digestion.
  let siphonDetail = '';
  {
    const sim = new GameSimulation(['demzo', 'cat']);
    sim.reset(['demzo', 'cat'], 'playing', 'classic');
    const demzo = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    demzo.x = 0;
    cat.x = 0;
    demzo.hp = 80;
    demzo.wCooldown = 0;
    sim.drainEvents();
    sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    const armEvents = sim.drainEvents();
    assert.equal(armEvents.some((e) => e.type === 'skill_denied'), false, 'Nothing in reach is no longer denied');
    assert.ok(armEvents.some((e) => e.type === 'skill' && e.skillId === 'soul_siphon_armed'), 'Arming emits its cue');
    assert.equal(demzo.demzoSiphonArmed, true, 'W arms Soul Siphon with nothing in reach');
    assert.equal(sim.getState().fightersHud[0].wGateReason, null, 'Armed Siphon shows no W gate on the HUD');
    stepIdle(sim, 120);
    assert.ok(demzo.demzoSiphonArmed && demzo.wCooldown === 0 && demzo.hp === 80, 'Armed Siphon waits, cooldown held');
    // A ball flies in from beyond reach: the first tick it is in reach, it is eaten
    const proj = sim.spawnStandardAttack(cat);
    proj.x = 0;
    proj.vx = 0;
    proj.vz = 6 * Math.sign(demzo.z - cat.z);
    proj.z = demzo.z - Math.sign(demzo.z - cat.z) * (SIPHON_RANGE + 0.3);
    proj.homingPhase = undefined;
    let ateTick = -1;
    for (let i = 0; i < 60 && ateTick < 0; i++) {
      sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
      if (sim.drainEvents().some((e) => e.type === 'soul_eat')) ateTick = i + 1;
    }
    assert.ok(ateTick > 0, 'The armed Siphon must eat the first ball in reach');
    assert.equal(demzo.hp, 80 + SIPHON_HEAL, 'It heals as a cast does');
    assert.equal(demzo.demzoSiphonArmed, false, 'Spent: no longer armed');
    assert.equal(demzo.wArmToggleTimer, 0, 'Firing clears the toggle timer');
    assert.ok(!sim.getState().projectiles.some((p) => p.id === proj.id), 'The ball is gone');
    stepIdle(sim, 200);
    assert.ok(demzo.wCooldown > 0 && demzo.wCooldown <= SIPHON_COOLDOWN_SEC, 'Cooldown starts after digestion');

    // Firing is never held by the toggle cooldown: armed with a meal already in reach it eats
    // that same tick, and a ball reaching it a few ticks after arming (timer still running) too
    const sim2 = new GameSimulation(['demzo', 'cat']);
    sim2.reset(['demzo', 'cat'], 'playing', 'classic');
    const d2 = sim2.getFighterById(0);
    const c2 = sim2.getFighterById(1);
    d2.x = 0;
    c2.x = 0;
    d2.hp = 80;
    d2.wCooldown = 0;
    const toward = Math.sign(d2.z - c2.z);
    const near = sim2.spawnStandardAttack(c2);
    near.x = 0;
    near.vx = 0;
    near.vz = 0.01 * toward;
    near.z = d2.z - toward * 1.5;
    near.homingPhase = undefined;
    sim2.drainEvents();
    sim2.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    assert.ok(sim2.drainEvents().some((e) => e.type === 'soul_eat'), 'Armed with a meal in reach: eaten the same tick');
    assert.equal(d2.demzoSiphonArmed, false);
    const sim5 = new GameSimulation(['demzo', 'cat']);
    sim5.reset(['demzo', 'cat'], 'playing', 'classic');
    const d5 = sim5.getFighterById(0);
    const c5 = sim5.getFighterById(1);
    d5.x = 0;
    c5.x = 0;
    d5.hp = 80;
    d5.wCooldown = 0;
    const incoming = sim5.spawnStandardAttack(c5);
    incoming.x = 0;
    incoming.vx = 0;
    incoming.vz = 6 * toward;
    incoming.z = d5.z - toward * (SIPHON_RANGE + 0.35);
    incoming.homingPhase = undefined;
    sim5.drainEvents();
    sim5.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    assert.ok(d5.demzoSiphonArmed, 'Out of reach at the press: it arms and waits');
    let eatenAt = -1;
    for (let i = 1; i < toggleTicks && eatenAt < 0; i++) {
      assert.ok(d5.wArmToggleTimer > 0, 'The toggle cooldown is still running');
      sim5.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
      if (sim5.drainEvents().some((e) => e.type === 'soul_eat')) eatenAt = i;
    }
    assert.ok(eatenAt > 0, 'A trigger inside the 0.2s toggle cooldown still fires at once');
    // Toggle: armed Siphon unarms on a fresh press after 0.2s (nothing spent)
    const sim3 = new GameSimulation(['demzo', 'cat']);
    sim3.reset(['demzo', 'cat'], 'playing', 'classic');
    const d3 = sim3.getFighterById(0);
    d3.hp = 80;
    d3.wCooldown = 0;
    sim3.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    stepIdle(sim3, toggleTicks);
    sim3.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    assert.equal(d3.demzoSiphonArmed, false, 'A fresh W unarms Soul Siphon');
    assert.equal(d3.wCooldown, 0);
    // Full HP keeps its gate
    d3.hp = d3.maxHp;
    stepIdle(sim3, toggleTicks);
    sim3.drainEvents();
    sim3.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    assert.equal(d3.demzoSiphonArmed, false, 'Full HP: Soul Siphon still cannot be armed');
    assert.ok(sim3.drainEvents().some((e) => e.type === 'skill_denied' && e.reason === 'full'));
    // Standard arms it by itself
    const sim4 = new GameSimulation(['demzo', 'cat']);
    sim4.reset(['demzo', 'cat'], 'playing', 'standard');
    const d4 = sim4.getFighterById(0);
    d4.hp = 80;
    d4.wCooldown = 0;
    sim4.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
    assert.equal(d4.demzoSiphonArmed, true, 'Standard arms Soul Siphon whenever it is ready');
    siphonDetail = `siphon armed 120+ ticks, ate at t+${ateTick}; fired t+${eatenAt} inside the toggle cooldown`;
  }

  // 9d. Clean resets: a stun, a canceler interrupt, a KO and a round reset clear the armed state
  //     and the toggle timers, spending no cooldown and playing no cue.
  {
    const assertClean = (sim: GameSimulation, f: ReturnType<GameSimulation['getFighterById']>, what: string) => {
      assert.equal(sim.isSlotArmed(f, 'w'), false, `${what} must unarm`);
      assert.equal(f.wCooldown, 0, `${what}: no cooldown spent`);
      assert.equal(f.wArmToggleTimer, 0, `${what}: toggle timer cleared`);
      assert.equal(f.wArmedLast, false);
      assert.equal(f.wArmHoldLatch, false);
    };
    // Stun: Flick, Solar Wind, Soul Siphon, Divine Aegis
    for (const [warrior, setup] of [
      ['hentopius', () => {}],
      ['sun', () => {}],
      ['demzo', (f: ReturnType<GameSimulation['getFighterById']>) => { f.hp = 80; }],
      ['gods_knight', () => {}],
    ] as const) {
      const sim = new GameSimulation([warrior, 'cat']);
      sim.reset([warrior, 'cat'], 'playing', 'classic');
      const f = sim.getFighterById(0);
      setup(f);
      f.wCooldown = 0;
      sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
      assert.ok(sim.isSlotArmed(f, 'w'), `${warrior}: W must arm`);
      sim.drainEvents();
      sim.stun(f, 0.5, f.x, f.z);
      assert.equal(sim.drainEvents().some((e) => e.type === 'skill'), false, 'Disarm plays no cast cue');
      assertClean(sim, f, `Stun (${warrior})`);
      // The stun wears off: W arms again on a fresh press
      stepIdle(sim, 40);
      sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
      assert.ok(sim.isSlotArmed(f, 'w'), `${warrior}: re-armable after the stun`);
      // Canceler interrupt
      sim.interruptChannelsAndStartupEntities(f);
      assertClean(sim, f, `Interrupt (${warrior})`);
      // Round reset
      stepIdle(sim, 1);
      sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
      assert.ok(sim.isSlotArmed(f, 'w'));
      sim.reset([warrior, 'cat'], 'playing', 'classic');
      const fresh = sim.getFighterById(0);
      assert.equal(sim.isSlotArmed(fresh, 'w'), false, `Round reset (${warrior}) leaves nothing armed`);
      assert.equal(fresh.wArmToggleTimer, 0);
    }
    // KO: an armed Soul Siphon (it can't eat a tentacle) on a 1-HP Demzo is cleared by the KO
    const sim = new GameSimulation(['demzo', 'hentopius']);
    sim.reset(['demzo', 'hentopius'], 'playing', 'classic');
    const demzo = sim.getFighterById(0);
    const hen = sim.getFighterById(1);
    demzo.x = 0;
    hen.x = 0;
    demzo.hp = 1;
    demzo.wCooldown = 0;
    hen.ultCooldown = 0;
    sim.stepWithInputs([PRESS_W, IDLE], SIMULATION_STEP_SEC);
    assert.equal(demzo.demzoSiphonArmed, true);
    sim.stepWithInputs([IDLE, CAST_E], SIMULATION_STEP_SEC);
    for (let i = 0; i < 120 && sim.getState().status === 'playing'; i++) sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
    assert.notEqual(sim.getState().status, 'playing', 'The tentacle must KO the 1-HP Demzo');
    assertClean(sim, demzo, 'KO');
  }

  return `toggle ${toggleTicks} ticks per slot (arm -> blocked -> unarm at 0.2s, no cooldown, no cue), W -> E -> W blocked, ${siphonDetail}, stun / interrupt / KO / reset clean`;
}

interface FrameDigest {
  tick: number;
  nextEntityId: number;
  nextSkillEntityId: number;
  fighters: Array<{
    x: number;
    y: number;
    z: number;
    vx: number;
    hp: number;
    qCd: number;
    wCd: number;
    ultCd: number;
  }>;
  skillEntities: Array<{
    id: number;
    skillId: string;
    ownerId: number;
    state: string;
    x: number;
    z: number;
    elapsed: number;
  }>;
  projectiles: Array<{ id: number; x: number; z: number; vx: number; vz: number }>;
  events: SimEvent[];
}

function runDeterministicMatch(
  sim: GameSimulation,
  warriors: [string, string],
  mode: GameplayMode,
  ticks: number,
): FrameDigest[] {
  sim.reset(warriors, 'playing', mode);
  const frames: FrameDigest[] = [];
  for (let t = 0; t < ticks; t++) {
    const pre = sim.getState();
    if (pre.status !== 'playing') break;
    const i0 = computeHeuristicAiInput(pre, 0, SIMULATION_STEP_SEC, 'sweaty');
    const i1 = computeHeuristicAiInput(pre, 1, SIMULATION_STEP_SEC, 'sweaty');
    sim.stepWithInputs([i0, i1], SIMULATION_STEP_SEC);
    const s = sim.getState();
    const events = sim.drainEvents();
    frames.push({
      tick: s.tick,
      nextEntityId: s.nextEntityId,
      nextSkillEntityId: s.nextSkillEntityId,
      fighters: s.fighters.map((f) => ({
        x: f.x,
        y: f.y,
        z: f.z,
        vx: f.vx,
        hp: f.hp,
        qCd: f.qCooldown,
        wCd: f.wCooldown,
        ultCd: f.ultCooldown,
      })),
      skillEntities: s.skillEntities.map((e) => ({
        id: e.id,
        skillId: e.skillId,
        ownerId: e.ownerId,
        state: e.state,
        x: e.position.x,
        z: e.position.z,
        elapsed: e.elapsed,
      })),
      projectiles: s.projectiles.map((p) => ({
        id: p.id,
        x: p.x,
        z: p.z,
        vx: p.vx,
        vz: p.vz,
      })),
      events,
    });
  }
  return frames;
}

/**
 * 5. Verify deterministic replay consistency across back-to-back runs (both fresh instances and
 *    reused `sim.reset()` instances) with identical frame states and entity IDs.
 */
function verifyDeterministicReplayConsistency(): string {
  const matchups: Array<[string, string]> = [
    ['gods_knight', 'hentopius'],
    ['hentopius', 'skelly_belly'],
    ['gods_knight', 'sun'],
    ['hentopius', 'witch'],
    ['gods_knight', 'boar'],
    ['hentopius', 'demzo'],
    ['gods_knight', 'gods_knight'],
    ['hentopius', 'hentopius'],
  ];
  const modes: GameplayMode[] = ['standard', 'classic'];
  let totalFramesChecked = 0;
  let totalSkillEntityFrames = 0;

  const sharedSim = new GameSimulation(['cat', 'cat']);

  for (const mode of modes) {
    for (const pair of matchups) {
      const freshA = new GameSimulation(pair);
      const runA = runDeterministicMatch(freshA, pair, mode, 900);
      const runB = runDeterministicMatch(sharedSim, pair, mode, 900);

      assert.equal(
        runA.length,
        runB.length,
        `Frame count mismatch for ${pair[0]} vs ${pair[1]} (${mode})`,
      );
      for (let i = 0; i < runA.length; i++) {
        assert.deepEqual(
          runA[i],
          runB[i],
          `Determinism drift at frame ${i} (tick ${runA[i].tick}) in ${pair[0]} vs ${pair[1]} (${mode})`,
        );
        totalFramesChecked += 1;
        if (runA[i].skillEntities.length > 0) totalSkillEntityFrames += 1;
      }
    }
  }

  assert.ok(
    totalSkillEntityFrames > 100,
    `Expected active SkillEntities during replay verification, saw ${totalSkillEntityFrames} frames`,
  );
  return `${matchups.length * modes.length} matchups (${totalFramesChecked} frames, ${totalSkillEntityFrames} active SkillEntity frames) bit-identical`;
}

// =====================================================================================
// Skelly Belly: Q Skeleton Ball straight throw & Skull Marker lifespan
// =====================================================================================

type Sim = GameSimulation;
type Fighter = ReturnType<GameSimulation['getFighterById']>;
type Proj = ReturnType<GameSimulation['spawnSkeletonBall']>;

/** The engine's private Skelly Belly helpers, reached the way scripts/skill-sim.ts reaches them */
interface SkellyPrivates {
  spawnSkullMarker(team: 0 | 1, x: number, z: number): void;
  reviveClosestSkull(fighter: Fighter): boolean;
  spawnSkeleton(
    team: 0 | 1,
    x: number,
    z: number,
    sourceSlot: SkeletonSourceSlot,
    revived: boolean,
    sourceProjId: number,
    noSkull?: boolean,
  ): Skeleton;
}
const privates = (sim: Sim): SkellyPrivates => sim as unknown as SkellyPrivates;

/** Skelly Belly (team 0, z = +6.2, facing -z) vs `foe` (team 1, z = -6.2), Classic (no auto throws), both at x = 0 */
function skellyRig(foe: string): { sim: Sim; skelly: Fighter; enemy: Fighter } {
  const sim = new GameSimulation(['skelly_belly', foe]);
  sim.reset(['skelly_belly', foe], 'playing', 'classic');
  const skelly = sim.getFighterById(0);
  const enemy = sim.getFighterById(1);
  skelly.x = 0;
  skelly.z = P1_BASELINE_Z;
  enemy.x = 0;
  enemy.z = P2_BASELINE_Z;
  sim.drainEvents();
  return { sim, skelly, enemy };
}

const bursts = (events: SimEvent[]) =>
  events.filter((e): e is Extract<SimEvent, { type: 'skelly_ball_land' }> => e.type === 'skelly_ball_land');
const liveSkeletons = (sim: Sim, team: 0 | 1) => sim.getState().skeletons.filter((s) => s.active && s.ownerTeam === team);
const ballAlive = (sim: Sim, proj: Proj) => sim.getState().projectiles.includes(proj);

function assertInsideCourt(x: number, z: number, label: string): void {
  assert.ok(Math.abs(x) <= ARENA_HALF_WIDTH - SKELETON_RADIUS + 1e-9, `${label}: skeleton x ${x.toFixed(3)} inside the side walls`);
  assert.ok(Math.abs(z) <= P1_BASELINE_Z + 1e-9, `${label}: skeleton z ${z.toFixed(3)} inside the baselines`);
}

const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const bouncesOf = (sim: Sim) => sim.getState().skellyBounces;
type BallLand = Extract<SimEvent, { type: 'skelly_ball_land' }>;

/** The knock-back the sim holds for `ball` (asserted there) */
function bounceOfBall(sim: Sim, ball: Proj, label: string): SkeletonBallBounce {
  const b = bouncesOf(sim).find((e) => e.ballId === ball.id);
  assert.ok(b, `${label}: knocked back (in the air)`);
  return b;
}

/**
 * A Skeleton Ball knocked back off an unblocked hit, as it leaves (all of its flight still ahead): it
 * drew SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX (never the back-wall shatter's longer range) and lands that
 * far back along the court against its travel (`travelZ`: the way it was rolling), off where it was
 * stopped, held between the baselines, in its lane (kept inside the side walls: no sideways scatter),
 * flying there at SKELLY_BALL_SPEED, for `team` (Skelly Belly's side). (Projectile clashing is
 * disabled: no 'clash' stop ever comes, so its 0-1 forward pop is commented out below.)
 */
function assertKnockBack(
  b: SkeletonBallBounce,
  travelZ: number,
  cause: SkeletonBallBurstCause,
  label: string,
  team: 0 | 1 = 0,
): void {
  assert.equal(b.cause, cause, `${label}: stopped by ${cause}`);
  assert.equal(b.team, team, `${label}: Skelly Belly's side`);
  // PROJECTILE CLASHING DISABLED: a clash drew SKELLY_BALL_CLASH_BOUNCE_MIN..MAX and popped forward
  // const clash = cause === 'clash';
  // const min = clash ? SKELLY_BALL_CLASH_BOUNCE_MIN : SKELLY_NON_BACKWALL_BOUNCE_MIN;
  // const max = clash ? SKELLY_BALL_CLASH_BOUNCE_MAX : SKELLY_NON_BACKWALL_BOUNCE_MAX;
  const min = SKELLY_NON_BACKWALL_BOUNCE_MIN;
  const max = SKELLY_NON_BACKWALL_BOUNCE_MAX;
  assert.ok(Number.isFinite(b.distance) && Number.isFinite(b.z) && Number.isFinite(b.airSec), `${label}: no NaN`);
  assert.ok(b.distance >= min - 1e-9 && b.distance <= max + 1e-9, `${label}: drew ${b.distance.toFixed(3)}, in ${min}-${max}`);
  // Every stop rebounds against its travel (a clash, disabled, carried on the way it was going:
  // const way = clash ? Math.sign(travelZ) : -Math.sign(travelZ);)
  const way = -Math.sign(travelZ);
  const landZ = clampN(b.fromZ + way * b.distance, P2_BASELINE_Z, P1_BASELINE_Z);
  assert.ok(
    Math.abs(b.z - landZ) < 1e-9,
    `${label}: lands ${b.distance.toFixed(2)} back against its travel (between the baselines)`,
  );
  // if (clash) assert.ok((b.z - b.fromZ) * travelZ >= -1e-12, `${label}: on the way it was going, never back`);
  assert.ok((b.z - b.fromZ) * travelZ <= 1e-12, `${label}: back the way it came, never on`);
  assert.equal(b.sparedProjId, 0, `${label}: nothing spared (projectile clashing disabled)`);
  const expectedX =
    b.hunter === true
      ? skellyDirectHitHopX(b.fromX, b.ballId, { minX: -ARENA_HALF_WIDTH, maxX: ARENA_HALF_WIDTH })
      : clampN(b.fromX, -ARENA_HALF_WIDTH + SKELETON_RADIUS, ARENA_HALF_WIDTH - SKELETON_RADIUS);
  assert.ok(
    Math.abs(b.x - expectedX) < 1e-9,
    b.hunter === true
      ? `${label}: direct-hit off-lane hop to ${expectedX.toFixed(2)} (got ${b.x.toFixed(2)})`
      : `${label}: straight back down its lane`,
  );
  const expectedAirSec = Math.hypot(b.x - b.fromX, b.z - b.fromZ) / SKELLY_BALL_SPEED;
  assert.ok(Math.abs(b.airSec - expectedAirSec) < 1e-9, `${label}: at SKELLY_BALL_SPEED`);
  assert.equal(b.airTimer, b.airSec, `${label}: all of its flight ahead`);
}

/**
 * Flies a knocked-back ball out: in the air nothing comes of it (no landing, no projectile, no Skeleton
 * of it); on the live tick its flight runs out it bursts open where it lands into 1 first-life Q
 * Skeleton credited to it, carrying its cause (nothing spared: projectile clashing is disabled). Returns the landing, its
 * Skeleton and the live ticks it flew.
 */
function flyKnockBack(
  sim: Sim,
  b: SkeletonBallBounce,
  label: string,
): { landed: BallLand; skel: Skeleton; flown: number; events: SimEvent[] } {
  const dt = SIMULATION_STEP_SEC;
  const start = sim.getState().tick;
  const expected = Math.ceil(b.airTimer / dt - 1e-6);
  const events: SimEvent[] = [];
  let landed: BallLand | undefined;
  let landTick = -1;
  for (let i = 0; i < 900 && !landed; i++) {
    sim.stepWithInputs([IDLE, IDLE], dt);
    const tickEvents = sim.drainEvents();
    events.push(...tickEvents);
    const lands = bursts(tickEvents);
    const state = sim.getState();
    if (lands.length > 0) {
      assert.equal(lands.length, 1, `${label}: one landing`);
      landed = lands[0];
      landTick = state.tick;
      break;
    }
    assert.ok(state.skellyBounces.includes(b), `${label}: still in the air`);
    assert.equal(state.projectiles.some((p) => p.id === b.ballId), false, `${label}: no projectile in the air`);
    assert.equal(
      state.skeletons.some((sk) => sk.active && sk.sourceSlot === 'q' && sk.sourceProjId === b.ballId),
      false,
      `${label}: no Skeleton before it lands`,
    );
  }
  assert.ok(landed, `${label}: landed`);
  const flown = landTick - start;
  assert.ok(Math.abs(flown - expected) <= 1, `${label}: flew ${flown} live ticks (${expected} expected)`);
  assert.equal(sim.getState().skellyBounces.includes(b), false, `${label}: down`);
  assert.equal(landed.cause, b.cause, `${label}: its cause carried`);
  assert.equal(landed.team, b.team, `${label}: its side`);
  assert.ok(Math.abs(landed.x - b.x) < 1e-9 && Math.abs(landed.z - b.z) < 1e-9, `${label}: bursts where it lands`);
  if (b.sparedProjId > 0) assert.equal(landed.sparedProjId, b.sparedProjId, `${label}: the spared shot carried`);
  else assert.equal(landed.sparedProjId, undefined, `${label}: nothing to spare`);
  const skel = sim.getState().skeletons.find((sk) => sk.active && sk.sourceSlot === 'q' && sk.sourceProjId === b.ballId);
  assert.ok(skel, `${label}: its Skeleton`);
  assert.equal(skel.ownerTeam, b.team, `${label}: on its side`);
  assert.equal(skel.revived, false, `${label}: first life`);
  assert.equal(skel.hunter === true, b.hunter === true, `${label}: hunting flag matches bounce`);
  assert.equal(skel.noSkull, false, `${label}: a Q one (it leaves a skull)`);
  assert.equal(skel.sparedProjId, b.sparedProjId, `${label}: sparing the shot that stopped it`);
  // It lands before the skeletons move this tick: its first step is already taken
  assert.ok(
    Math.hypot(skel.x - b.x, skel.z - b.z) <= SKELETON_SPEED * REQUIEM_SKELETON_SPEED_MULT * dt + 1e-9,
    `${label}: standing where it landed`,
  );
  return { landed, skel, flown, events };
}

/**
 * 10. Q Skeleton Ball rework: a straight throw that ends in 1 Skeleton for Skelly Belly. Stopped
 *     unblocked (a hit, 5 dmg; a side wall) it lands that impact at once and is knocked back
 *     SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX against its travel, bursting open where it lands; it passes
 *     straight through enemy shots (projectile clashing disabled); a back wall shatters it (a
 *     skull bounces back out SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX, scattered up to
 *     SKULL_BOUNCE_LATERAL_SPREAD across its lane; no knock-back);
 *     a Flick or a Divine Aegis sends it back intact, and wherever it then ends the Skeleton is still
 *     Skelly Belly's.
 */
function verifySkeletonBallRework(): string {
  const report: string[] = [];

  // 10a. Direct hit: 5 dmg to the enemy at once, the ball spent and knocked back the way it came (no
  //      Skeleton in the air), then 1 Skelly Skeleton where it lands
  {
    const { sim, skelly, enemy } = skellyRig('cat');
    const ball = sim.spawnSkeletonBall(skelly);
    assert.equal(ball.isSkeletonBall, true);
    assert.equal(ball.skeletonTeam, 0, 'Allegiance is the caster');
    assert.equal(ball.vx, 0, 'Straight throw: no sideways drift');
    assert.ok(ball.vz < 0 && Math.abs(Math.abs(ball.vz) - SKELLY_BALL_SPEED) < 1e-9, 'Straight down his lane at SKELLY_BALL_SPEED');
    const hp = enemy.hp;
    const events = stepIdle(sim, 120, () => !ballAlive(sim, ball));
    assert.equal(ballAlive(sim, ball), false, 'Ball is consumed by the hit');
    assert.equal(hp - enemy.hp, SKELLY_BALL_DAMAGE, `Direct hit deals ${SKELLY_BALL_DAMAGE} at once`);
    assert.equal(bursts(events).length, 0, 'No Skeleton on the hit: knocked back first');
    assert.equal(liveSkeletons(sim, 0).length, 0, 'None yet');
    const b = bounceOfBall(sim, ball, 'hit');
    assertKnockBack(b, -1, 'hit', 'hit');
    const { skel } = flyKnockBack(sim, b, 'hit');
    assert.equal(enemy.hp, hp - SKELLY_BALL_DAMAGE, 'Nothing more from it in the air or landing');
    assert.equal(liveSkeletons(sim, 0).length, 1, 'Exactly 1 Skeleton');
    assert.equal(liveSkeletons(sim, 1).length, 0);
    assertInsideCourt(skel.x, skel.z, 'hit');
    report.push(`hit ${hp - enemy.hp}dmg, knocked back ${(b.z - b.fromZ).toFixed(2)} -> +1 skel @z=${b.z.toFixed(2)}`);
  }

  // 10b. Pass-through: projectile clashing is disabled (Standard auto-fire intercepted Q for 0 hero
  //      damage while letting enemy shots pass unimpeded), so the Skeleton Ball and an enemy ball meeting
  //      head-on fly straight through each other, neither slowed, shrunk or weakened, nothing knocked
  //      back or burst where they met; the ball goes on to hit the enemy ('hit', 5 dmg).
  {
    const { sim, skelly, enemy } = skellyRig('cat');
    const ball = sim.spawnSkeletonBall(skelly);
    const shot = sim.spawnStandardAttack(enemy);
    shot.x = 0;
    shot.vx = 0;
    shot.homingPhase = undefined;
    const ballSpeed = Math.hypot(ball.vx, ball.vz);
    const shotSpeed = Math.hypot(shot.vx, shot.vz);
    const look = { br: ball.radius, bd: ball.damage, sr: shot.radius, sd: shot.damage };
    let met = false;
    const crossing = stepIdle(sim, 240, () => {
      if (!ballAlive(sim, ball) || !sim.getState().projectiles.includes(shot)) return true;
      if (Math.abs(ball.z - shot.z) < ball.radius + shot.radius) met = true;
      if (met && ball.z < shot.z - 1) return true;
    });
    assert.ok(met, 'They met head-on');
    assert.equal(ballAlive(sim, ball), true, 'The Skeleton Ball flies on past the shot');
    assert.equal(sim.getState().projectiles.includes(shot), true, 'The enemy shot flies on past the ball');
    assert.ok(Math.abs(Math.hypot(ball.vx, ball.vz) - ballSpeed) < 1e-9, 'Skeleton Ball not slowed');
    assert.ok(Math.abs(Math.hypot(shot.vx, shot.vz) - shotSpeed) < 1e-9, 'Enemy shot not slowed');
    assert.deepEqual(
      { br: ball.radius, bd: ball.damage, sr: shot.radius, sd: shot.damage },
      look,
      'Neither shrunk nor weakened',
    );
    assert.equal(bouncesOf(sim).length, 0, 'Nothing knocked back where they met');
    assert.equal(bursts(crossing).length, 0, 'No Skeleton where they met');
    const hp = enemy.hp;
    stepIdle(sim, 240, () => !ballAlive(sim, ball));
    assert.equal(hp - enemy.hp, SKELLY_BALL_DAMAGE, 'It goes on to hit the enemy');
    const b = bounceOfBall(sim, ball, 'pass-through');
    assertKnockBack(b, -1, 'hit', 'pass-through');
    report.push(`pass-through: ball and shot crossed unslowed, then a hit for ${SKELLY_BALL_DAMAGE}`);
  }

  // PROJECTILE CLASHING DISABLED (kept commented, not deleted, in case it returns): the old clash test.
  // // 10b. Clash: an enemy ball meets the Skeleton Ball head-on. It flies on unharmed (same speed, size,
  // //      damage); the ball is knocked back carrying it, and the Skeleton it lands into spares it (the
  // //      shot passes through without killing it and hits Skelly Belly); another shot kills it.
  // {
  //   const { sim, skelly, enemy } = skellyRig('cat');
  //   const ball = sim.spawnSkeletonBall(skelly);
  //   const shot = sim.spawnStandardAttack(enemy);
  //   shot.x = 0;
  //   shot.vx = 0;
  //   shot.homingPhase = undefined;
  //   const speed = Math.hypot(shot.vx, shot.vz);
  //   const radius = shot.radius;
  //   const damage = shot.damage;
  //   const clash = stepIdle(sim, 120, () => !ballAlive(sim, ball));
  //   assert.equal(ballAlive(sim, ball), false, 'Skeleton Ball spent in the clash');
  //   assert.equal(bursts(clash).length, 0, 'No Skeleton on the clash: knocked back first');
  //   assert.equal(sim.getState().projectiles.includes(shot), true, 'Enemy shot still flying');
  //   assert.ok(Math.abs(Math.hypot(shot.vx, shot.vz) - speed) < 1e-9, 'Enemy shot not slowed');
  //   assert.equal(shot.radius, radius, 'Enemy shot not shrunk');
  //   assert.equal(shot.damage, damage, 'Enemy shot not weakened');
  //   const b = bounceOfBall(sim, ball, 'clash');
  //   assertKnockBack(b, -1, 'clash', 'clash');
  //   assert.ok(b.z <= b.fromZ + 1e-12, 'Popped forward, on toward the enemy (team 0 throws to -z)');
  //   assert.equal(b.sparedProjId, shot.id, 'It carries the shot that stopped it');
  //   // (held back while the ball flies, a test handle, so the shot is still on the court when it lands)
  //   const vz = shot.vz;
  //   shot.vz = Math.sign(vz) * 1.5;
  //   const { skel } = flyKnockBack(sim, b, 'clash');
  //   shot.vz = vz;
  //   assert.equal(sim.getState().projectiles.includes(shot), true, 'The shot still flying when it lands');
  //   assertInsideCourt(skel.x, skel.z, 'clash');
  //   // It popped forward past the shot: a test handle puts the shot back just in front of its Skeleton,
  //   // on its way, so the spare is still checked on the very shot that stopped it
  //   shot.x = skel.x;
  //   shot.z = skel.z - 1;
  //   const hp = skelly.hp;
  //   let met = false;
  //   stepIdle(sim, 600, () => {
  //     if (!sim.getState().projectiles.includes(shot)) return true;
  //     if (Math.abs(shot.z - skel.z) < 0.3 && Math.abs(shot.x - skel.x) < 0.3) met = true;
  //   });
  //   assert.ok(met, 'The shot came through its Skeleton');
  //   assert.equal(skel.active, true, 'The triggering shot passes through its fresh Skeleton');
  //   assert.ok(hp - skelly.hp > 0, 'The triggering shot flies on and hits Skelly Belly');
  //   // Any other shot still kills it
  //   const second = sim.spawnStandardAttack(enemy);
  //   second.x = skel.x;
  //   second.z = skel.z - 2;
  //   second.vx = 0;
  //   second.homingPhase = undefined;
  //   const after = stepIdle(sim, 60, () => !skel.active);
  //   assert.equal(skel.active, false, 'Another shot kills the popped Skeleton');
  //   assert.ok(after.some((e) => e.type === 'skeleton_death'), 'It dies (first death leaves a skull)');
  //   report.push(`clash: shot unimpeded, popped forward ${(b.fromZ - b.z).toFixed(2)}, skel spared then killed by 2nd`);
  // }

  // 10c. Side wall: shatters as on a back wall (no knock-back, no Skeleton, nothing dealt), its one Skull
  //      Marker hopping the shorter SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX back the way it came (in full:
  //      verifySideWallShatter); back wall: shatters with no knock-back and no Skeleton, but one Skull
  //      Marker of his bounces back SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX into the court
  {
    const { sim, skelly, enemy } = skellyRig('cat');
    const hp = enemy.hp;
    const ball = sim.spawnSkeletonBall(skelly);
    ball.vx = 9;
    ball.vz = -4;
    // (mid-court, so its skull's hop back never reaches his baseline)
    ball.z = 1;
    const events = stepIdle(sim, 120, () => !ballAlive(sim, ball));
    assert.equal(ballAlive(sim, ball), false, 'Side wall: stopped');
    const shatters = eventsOfType(events, 'skelly_ball_shatter');
    assert.equal(shatters.length, 1, 'Side wall: shatters');
    assert.ok(shatters[0].x >= ARENA_HALF_WIDTH - SKELLY_BALL_RADIUS - 1e-9, 'Side wall: on the wall it rolled into');
    assert.equal(bouncesOf(sim).length, 0, 'Side wall: no knock-back');
    assert.equal(bursts(events).length, 0, 'Side wall: no burst');
    assert.equal(liveSkeletons(sim, 0).length, 0, 'Side wall: 0 Skeletons');
    assert.equal(enemy.hp, hp, 'Side wall: deals nothing');
    const skulls = teamSkulls(sim, 0);
    assert.equal(skulls.length, 1, 'Side wall: 1 Skull Marker bounces out of it');
    const hop = skulls[0].z - shatters[0].z;
    assert.ok(
      hop >= SKELLY_NON_BACKWALL_BOUNCE_MIN - 1e-9 && hop <= SKELLY_NON_BACKWALL_BOUNCE_MAX + 1e-9,
      `Side wall: hopped ${hop.toFixed(3)} back the way it came (${SKELLY_NON_BACKWALL_BOUNCE_MIN}-${SKELLY_NON_BACKWALL_BOUNCE_MAX})`,
    );
    assert.equal(stepIdle(sim, 120).filter((e) => e.type === 'skelly_ball_land').length, 0, 'Side wall: nothing lands later');
    report.push(`side wall shatter 0 skel, skull hopped ${hop.toFixed(2)} back`);
  }
  {
    const { sim, skelly, enemy } = skellyRig('cat');
    skelly.x = -2.5;
    enemy.x = 3;
    const hp = enemy.hp;
    const ball = sim.spawnSkeletonBall(skelly);
    const events = stepIdle(sim, 180, () => !ballAlive(sim, ball));
    assert.equal(ballAlive(sim, ball), false);
    assert.equal(bursts(events).length, 0, 'Back wall: no burst');
    assert.equal(bouncesOf(sim).length, 0, 'Back wall: no knock-back');
    assert.equal(events.filter((e) => e.type === 'skelly_ball_shatter').length, 1, 'Back wall: shatters');
    assert.equal(liveSkeletons(sim, 0).length, 0, 'Back wall: 0 Skeletons');
    assert.equal(enemy.hp, hp, 'Missed ball deals nothing');
    const skulls = sim.getState().skulls.filter((s) => s.active);
    assert.equal(skulls.length, 1, 'Back wall: 1 Skull Marker bounces out of it');
    assert.equal(skulls[0].ownerTeam, 0, 'Bounced skull is Skelly Belly\'s');
    const bounce = skulls[0].z + ARENA_HALF_LENGTH;
    assert.ok(
      bounce >= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN - 1e-9 && bounce <= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX + 1e-9,
      `Bounced ${bounce.toFixed(3)} inward from the far wall`,
    );
    assert.ok(Math.abs(skulls[0].launchX - -2.5) < 1e-9, 'Off the ball, in its lane');
    const across = skulls[0].x - -2.5;
    assert.ok(Math.abs(across) <= SKULL_BOUNCE_LATERAL_SPREAD + 1e-9, `Scattered ${across.toFixed(2)} across its lane (up to ${SKULL_BOUNCE_LATERAL_SPREAD})`);
    assert.equal(stepIdle(sim, 120).filter((e) => e.type === 'skelly_ball_land').length, 0, 'Back wall: nothing lands later');
    report.push(`back wall shatter 0 skel, skull bounced ${bounce.toFixed(2)}, ${across.toFixed(2)} across`);
  }

  // 10d. Divine Aegis (returning): the standard Aegis parry sends it back intact, as God's Knight's shot
  //      (no knock-back, no burst, no damage to him), ricocheting off the side walls like any parried
  //      ball (never shattering on one it still has a ricochet for); its Skeleton is still Skelly
  //      Belly's wherever it then ends, and the renderer's roll and rider turn round with it
  {
    const { sim, skelly, enemy: gk } = skellyRig('gods_knight');
    gk.wCooldown = 0;
    const ball = sim.spawnSkeletonBall(skelly);
    ball.z = gk.z + 3;
    const tracker = new SkeletonBallVisualTracker();
    sim.stepWithInputs([IDLE, PRESS_W], SIMULATION_STEP_SEC);
    tracker.sync(sim.getState(), SIMULATION_STEP_SEC);
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(1, 'divine_aegis');
    assert.ok(aegis, 'Aegis raised');
    const hp = gk.hp;
    const events = [...sim.drainEvents()];
    events.push(
      ...stepIdle(sim, 90, () => {
        tracker.sync(sim.getState(), SIMULATION_STEP_SEC);
        return ball.ownerTeam === 1 || !ballAlive(sim, ball);
      }),
    );
    assert.equal(ballAlive(sim, ball), true, 'Aegis: not burst, sent back');
    assert.equal(bursts(events).length, 0, 'Aegis: no Skeleton on the block');
    assert.equal(bouncesOf(sim).length, 0, 'Aegis: no knock-back on the block');
    assert.equal(ball.ownerTeam, 1, 'Aegis: now God\'s Knight\'s shot');
    assert.equal(ball.skeletonTeam, 0, 'Aegis: its Skeleton stays Skelly Belly\'s');
    assert.ok(ball.vz > 0, 'Aegis: flying back toward Skelly Belly');
    assert.ok(events.some((e) => e.type === 'shield_deflect'), 'Aegis: the parry flash');
    assert.equal(gk.hp, hp, 'Aegis: no damage to God\'s Knight');
    const v = tracker.get(ball.id);
    assert.ok(v, 'Tracked');
    assert.equal(v.reflected, true, 'Renderer: reflected');
    assert.ok(v.dirZ > 0, 'Renderer: rolling the way it now goes');
    let after = tracker.get(ball.id);
    const ending = stepIdle(sim, 240, () => {
      tracker.sync(sim.getState(), SIMULATION_STEP_SEC);
      if (ballAlive(sim, ball)) after = tracker.get(ball.id);
      return !ballAlive(sim, ball);
    });
    assert.equal(ballAlive(sim, ball), false, 'Aegis: the returned ball lands somewhere');
    assert.ok(after && after.dirZ > 0 && Math.cos(after.heading) > 0, 'Renderer: the rider turned round with it');
    // God's Knight's ball now: off the side wall it ricochets, as any ball he parries does
    const ricochets = eventsOfType(ending, 'wall_bounce');
    assert.ok(ricochets.length >= 1, 'Aegis: it ricochets off a side wall');
    for (const r of ricochets) {
      assert.ok(Math.abs(r.x) >= ARENA_HALF_WIDTH - SKELLY_BALL_RADIUS - 1e-9, 'Aegis: on the side wall');
    }
    // Wherever it ends, what comes of it is his: a hit on him knocks it back into his Skeleton, a wall
    // shatters it into his Skull Marker
    stepIdle(sim, 240, () => bouncesOf(sim).length === 0);
    const skels = [...liveSkeletons(sim, 0), ...liveSkeletons(sim, 1)];
    const skulls = [...teamSkulls(sim, 0), ...teamSkulls(sim, 1)];
    assert.equal(liveSkeletons(sim, 1).length + teamSkulls(sim, 1).length, 0, 'Aegis: nothing of it for God\'s Knight');
    assert.equal(skels.length + skulls.length, 1, 'Wherever it ends: 1 Skeleton or 1 Skull Marker, Skelly Belly\'s');
    const shattered = eventsOfType(ending, 'skelly_ball_shatter');
    assert.equal(shattered.length, skulls.length, 'Aegis: a skull only out of a wall shatter');
    for (const s of shattered) {
      const onSideWall = Math.abs(s.x) >= ARENA_HALF_WIDTH - SKELLY_BALL_RADIUS - 1e-9;
      assert.ok(!onSideWall || (ball.flickBounces ?? 0) === 0, 'Aegis: a side wall shatters it only once its ricochets are spent');
    }
    if (skels.length === 1) assertInsideCourt(skels[0].x, skels[0].z, 'aegis');
    const end = shattered.length > 0 ? `shattered @(${shattered[0].x.toFixed(2)}, ${shattered[0].z.toFixed(2)}) -> skull` : 'skel';
    report.push(`aegis: returned intact (0 dmg, owner 1, skeletonTeam 0), ${ricochets.length} ricochet(s), ${end} team 0`);
  }

  // 10e. Flick (returning): no knock-back and no burst on contact; back to sender as Hentopius's shot;
  //      5 dmg to Skelly Belly on impact, then knocked back off him toward Hentopius: the Skeleton it
  //      lands into is Skelly Belly's (team 0), never Hentopius's
  {
    const { sim, skelly, enemy: hen } = skellyRig('hentopius');
    const ball = sim.spawnSkeletonBall(skelly);
    // Team 1 faces +z: the C apex sits offsetDistance in front of Hentopius
    ball.z = hen.z + FLICK_TUNING.offsetDistance + FLICK_TUNING.curveHalfThickness + 0.6;
    sim.spawnFlick(hen);
    sim.drainEvents();
    let flickEvents: SimEvent[] = [];
    stepIdle(sim, 30, (ev) => {
      if (ball.ownerTeam === 1) {
        flickEvents = ev;
        return true;
      }
    });
    assert.equal(ball.ownerTeam, 1, 'Flick returns it as Hentopius\'s shot');
    assert.equal(ballAlive(sim, ball), true, 'Not burst on contact');
    assert.equal(bursts(flickEvents).length, 0, 'No Skeleton on the Flick');
    assert.equal(bouncesOf(sim).length, 0, 'No knock-back on the Flick');
    assert.ok(flickEvents.some((e) => e.type === 'tentacle_deflect'), 'Flick contact flash');
    assert.equal(ball.skeletonTeam, 0, 'Allegiance stays Skelly Belly\'s');
    assert.ok(ball.vz > 0, 'Flying back toward Skelly Belly');
    // Back to sender, straight at him: line him up with where it is going (his lane only)
    const hp = skelly.hp;
    const events = stepIdle(sim, 120, () => !ballAlive(sim, ball));
    assert.equal(hp - skelly.hp, SKELLY_BALL_DAMAGE, `Returned ball deals ${SKELLY_BALL_DAMAGE} to Skelly Belly`);
    assert.equal(bursts(events).length, 0, 'Knocked back off him first');
    const b = bounceOfBall(sim, ball, 'flick');
    assertKnockBack(b, 1, 'hit', 'reflected, on him');
    assert.ok(b.z < b.fromZ, 'Knocked back toward Hentopius (against its reflected travel)');
    const { landed, skel } = flyKnockBack(sim, b, 'flick');
    assert.equal(landed.team, 0, 'Burst Skeleton is Skelly Belly\'s');
    assert.equal(liveSkeletons(sim, 1).length, 0, 'No Skeleton for Hentopius');
    assert.equal(liveSkeletons(sim, 0).length, 1, 'Reflected ball still pops 1 Skeleton');
    assert.ok(skel.dirZ < 0, 'It charges at the opponent (Skelly Belly\'s forward)');
    assertInsideCourt(skel.x, skel.z, 'flick');
    report.push(`flick: no pop, back ${hp - skelly.hp}dmg to Skelly, knocked back toward Hentopius, skel team 0`);
  }

  return report.join('; ');
}

/**
 * 11. Skull Marker lifespan: SKULL_LIFESPAN_SEC starts after the SKULL_TRANSITION_SEC bury, the skull
 *     stays revivable through the SKULL_WARNING_SEC warning (crackle-and-shake beats at 3s / 2s / 1s,
 *     render-only), expires into Heaven Ascension (never Cremated), and races cleanly with Hellfire.
 */
function verifySkullLifespan(): string {
  const transitionTicks = Math.round(SKULL_TRANSITION_SEC / SIMULATION_STEP_SEC);
  const lifeTicks = Math.round(SKULL_LIFESPAN_SEC / SIMULATION_STEP_SEC);
  const teamSkull = (sim: Sim) => sim.getState().skulls.find((s) => s.active && s.ownerTeam === 0);
  const freshSkull = (x = 0, z = 0) => {
    const { sim, skelly, enemy } = skellyRig('cat');
    privates(sim).spawnSkullMarker(0, x, z);
    const sk = teamSkull(sim);
    assert.ok(sk, 'Skull spawned');
    return { sim, skelly, enemy, sk };
  };
  const removals = (events: SimEvent[]) =>
    events.filter((e) => e.type === 'heaven_ascension' || e.type === 'skull_cremated');

  // 11a. Full timeline: bury, SKULL_LIFESPAN_SEC revivable, warning beats, Heaven Ascension at 0 (not Cremated)
  let expiredAt = -1;
  {
    const { sim, sk } = freshSkull(1.2, -0.8);
    const x = sk.x;
    const z = sk.z;
    let buriedAt = -1;
    const events: SimEvent[] = [];
    for (let i = 1; i <= transitionTicks + lifeTicks + 10 && expiredAt < 0; i++) {
      sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
      events.push(...sim.drainEvents());
      if (sk.state === 'transitioning') {
        assert.equal(sk.lifeTimer, SKULL_LIFESPAN_SEC, 'Lifespan does not run while burying');
      } else if (buriedAt < 0 && sk.active) {
        buriedAt = i;
      }
      if (sk.active) {
        assert.equal(sk.x, x, 'Sim position never moves (the shake is render-only)');
        assert.equal(sk.z, z, 'Sim position never moves (the shake is render-only)');
      } else if (expiredAt < 0) {
        expiredAt = i;
      }
    }
    assert.ok(Math.abs(buriedAt - transitionTicks) <= 1, `Buried after ${transitionTicks} ticks (got ${buriedAt})`);
    assert.ok(
      Math.abs(expiredAt - buriedAt - lifeTicks) <= 1,
      `Expires ${lifeTicks} ticks after burying (got ${expiredAt - buriedAt})`,
    );
    const gone = removals(events);
    assert.equal(gone.length, 1, 'Removed exactly once');
    assert.equal(gone[0].type, 'heaven_ascension', 'Expiry is Heaven Ascension, not Cremated');
    assert.ok(Math.abs(gone[0].x - x) < 1e-9 && Math.abs(gone[0].z - z) < 1e-9, 'Ascends from its spot');
    assert.notEqual(sk.state, 'cremated');
  }

  // 11b. Warning beats (render-only helper): one burst at 3s, 2s and 1s left, the last one final
  {
    const beats = [3.0, 2.0, 1.0].map((left) => skullWarningPulse(left));
    beats.forEach((p, k) => {
      assert.equal(p.beat, k, `Beat ${k} at ${3 - k}s left`);
      assert.ok(Math.abs(p.envelope - 1) < 1e-9, `Beat ${k} plays at full strength`);
      assert.equal(p.final, k === 2, 'Only the 1s beat is the final, stronger one');
    });
    assert.equal(skullWarningPulse(SKULL_WARNING_SEC + 0.01).beat, -1, 'No warning before the last 3s');
    assert.equal(skullWarningPulse(2.5).envelope, 0, 'Quiet between beats');
    assert.ok(skullWarningPulse(2.9).envelope > 0 && skullWarningPulse(2.9).envelope < 1, 'Each burst fades out');
    assert.equal(skullWarningPulse(SKULL_WARNING_PULSE_INTERVAL_SEC * 3 - 1e-6).beat >= 0, true);
    assert.equal(skullWarningPulse(0).beat, -1, 'Gone at 0');
  }

  // 11c. Still revivable inside the warning window (0.5s left): Requiem consumes it, no expiry ascension
  {
    const { sim, skelly, sk } = freshSkull(0, 0.5);
    stepIdle(sim, transitionTicks + lifeTicks - 30);
    assert.equal(sk.active, true);
    assert.ok(sk.lifeTimer > 0 && sk.lifeTimer < SKULL_WARNING_SEC, `In the warning window (${sk.lifeTimer.toFixed(2)}s left)`);
    assert.equal(privates(sim).reviveClosestSkull(skelly), true, 'Revivable through the warning');
    const events = [...sim.drainEvents(), ...stepIdle(sim, 90)];
    assert.ok(events.some((e) => e.type === 'requiem_revive'), 'Revived');
    assert.equal(
      events.filter((e) => e.type === 'heaven_ascension' && Math.abs(e.x - sk.x) < 1e-9 && Math.abs(e.z - sk.z) < 1e-9 && e.team === 0)
        .length,
      0,
      'A revived skull never expires',
    );
  }

  // 11d. Hellfire race: a full SKULL_BURN_SEC burn early cremates it (no ascension); a burn begun with
  //      less life left than SKULL_BURN_SEC loses to the lifespan (ascension, never cremated)
  const hellfireOver = (sim: Sim, x: number, z: number) => {
    const fire = sim.spawnStandardAttack(sim.getFighterById(1));
    fire.visualType = 'demzo_hellfire';
    fire.x = x;
    fire.z = z;
    fire.vx = 0;
    fire.vz = 0;
    fire.damage = 0;
    fire.homingPhase = undefined;
    fire.halfWidth = 0.6;
    fire.isSpecial = true;
    return fire;
  };
  let burnReport = '';
  {
    const { sim, sk } = freshSkull(-1.5, 0.4);
    stepIdle(sim, transitionTicks + 1);
    hellfireOver(sim, sk.x, sk.z);
    const events = stepIdle(sim, 120, () => !sk.active);
    const gone = removals(events);
    assert.equal(gone.length, 1, 'Burn removes it exactly once');
    assert.equal(gone[0].type, 'skull_cremated', 'Burn first: Cremated');
    burnReport = `burn wins @${sk.burnTimer.toFixed(2)}s`;
  }
  {
    const { sim, sk } = freshSkull(-1.5, 0.4);
    stepIdle(sim, transitionTicks + 1);
    sk.lifeTimer = SKULL_BURN_SEC * 0.5;
    hellfireOver(sim, sk.x, sk.z);
    let peakBurn = 0;
    const events = stepIdle(sim, 120, () => {
      if (sk.active) peakBurn = Math.max(peakBurn, sk.burnTimer);
      return !sk.active;
    });
    const gone = removals(events);
    assert.equal(gone.length, 1, 'Lifespan removes it exactly once');
    assert.equal(gone[0].type, 'heaven_ascension', 'Lifespan first: Heaven Ascension');
    assert.ok(peakBurn > 0, 'The burn was running when the lifespan ran out');
    assert.ok(peakBurn < SKULL_BURN_SEC, 'Burn never completed');
    assert.notEqual(sk.state, 'cremated');
    burnReport += `, lifespan wins mid-burn (${peakBurn.toFixed(2)}s of ${SKULL_BURN_SEC}s)`;
  }
  // ...and burying blocks the burn: Hellfire over a skull still being buried does nothing
  {
    const { sim, sk } = freshSkull(2, -1);
    hellfireOver(sim, sk.x, sk.z);
    stepIdle(sim, transitionTicks - 2);
    assert.equal(sk.state, 'transitioning');
    assert.equal(sk.burnTimer, 0, 'No burn while burying');
  }

  return `buried ${transitionTicks}t, expired +${lifeTicks}t -> heaven, beats 3/2/1s, revivable in warning; ${burnReport}`;
}

/**
 * 12. Q / W skeleton latch break: a latched target getting away (past SKELETON_LATCH_BREAK_DIST, or
 *     airborne in a Cat Leap) no longer sends the skeleton to heaven on the spot. It lets go (latch and
 *     melee slot freed), marches on in its forward charge at skeleton speed, latches on again whoever it
 *     reaches (sword hits kept, windup back to SKELETON_FIRST_SWING_SEC), dies when an enemy attack
 *     kills it or it crumbles on its last sword hit (hits from before the re-latch count) - a Q one
 *     into a Skull Marker, a Bone Wall's W one to heaven - and ascends (no skull) once it walks past
 *     the far baseline unlatched. A hunter raised by Requiem lets go and chases, as before.
 */
function verifySkeletonLatchBreak(): string {
  const report: string[] = [];
  // Skelly Belly is team 0: his skeletons charge toward -z
  const forward = -1;
  const maxCharge = (SKELETON_MAX_CHARGE_DEG * Math.PI) / 180;
  const removals = (events: SimEvent[]) =>
    events.filter((e) => e.type === 'heaven_ascension' || e.type === 'skeleton_death');
  const skullsOf = (sim: Sim) => sim.getState().skulls.filter((s) => s.active && s.ownerTeam === 0);

  /** A team-0 skeleton walks onto Cat (x = 0, on her baseline), latches on and lands its first sword hit */
  const latchedSkeleton = (slot: SkeletonSourceSlot, revived = false) => {
    const { sim, enemy } = skellyRig('cat');
    // Both Q and W Bone Wall break/expiry spawns are regular 1st-life skeletons (`noSkull: false`)
    const skel = privates(sim).spawnSkeleton(0, 0, enemy.z + 3, slot, revived, 0, false);
    stepIdle(sim, 120, () => skel.latched);
    assert.equal(skel.latched, true, `${slot}: latches on`);
    assert.equal(skel.frontSlot, 'center', `${slot}: in the center melee slot`);
    stepIdle(sim, 120, () => skel.hitCount >= 1);
    assert.equal(skel.hitCount, 1, `${slot}: first sword hit landed`);
    assert.equal(skel.active, true);
    // The hit's hitstop freezes the whole sim for a moment: wait it out, so every step below is live
    stepIdle(sim, 60, () => sim.getState().hitstopTimer <= 0);
    assert.equal(sim.getState().hitstopTimer, 0);
    assert.equal(skel.latched, true);
    return { sim, enemy, skel };
  };

  for (const slot of ['q', 'w'] as const) {
    const { sim, enemy, skel } = latchedSkeleton(slot);
    const id = skel.id;

    // 12a. Shaken off past the leash: it lets go on the spot (no heaven, no skull), its slot freed, hits kept
    enemy.x = PLAYER_MAX_X;
    const broke = stepIdle(sim, 1);
    assert.equal(skel.active, true, `${slot}: still up once the latch breaks`);
    assert.equal(skel.id, id, `${slot}: the same skeleton`);
    assert.equal(skel.latched, false, `${slot}: latch released`);
    assert.equal(skel.frontSlot, null, `${slot}: melee slot freed`);
    assert.equal(skel.queueLane, null, `${slot}: not queued`);
    assert.equal(skel.hitCount, 1, `${slot}: sword hits kept`);
    assert.equal(removals(broke).length, 0, `${slot}: no Heaven Ascension on the spot`);
    assert.equal(skullsOf(sim).length, 0, `${slot}: no skull`);
    const ahead = skel.dirZ * forward;
    assert.ok(ahead > 0, `${slot}: heading forward, toward the enemy baseline`);
    assert.ok(Math.abs(Math.atan2(skel.dirX, ahead)) <= maxCharge + 1e-9, `${slot}: inside the forward charge cone`);

    // 12b. It marches on at skeleton speed, never back
    const x0 = skel.x;
    const z0 = skel.z;
    stepIdle(sim, 3);
    const marched = Math.hypot(skel.x - x0, skel.z - z0);
    assert.ok(
      Math.abs(marched - 3 * SKELETON_SPEED * SIMULATION_STEP_SEC) < 1e-9,
      `${slot}: marches at SKELETON_SPEED (${(marched / (3 * SIMULATION_STEP_SEC)).toFixed(3)}/s)`,
    );
    assert.ok((skel.z - z0) * forward > 0, `${slot}: forward, never back`);
    assert.equal(skel.latched, false);

    // 12c. The target back in its path: it latches on again, the hit it has left preserved, windup reset
    enemy.x = skel.x;
    const relatch = stepIdle(sim, 30, () => skel.latched);
    assert.equal(skel.latched, true, `${slot}: latches on again`);
    assert.equal(skel.frontSlot, 'center', `${slot}: back in the freed melee slot`);
    assert.equal(skel.hitCount, 1, `${slot}: still ${SKELETON_MAX_HITS - 1} of ${SKELETON_MAX_HITS} hits to land`);
    assert.equal(skel.swingTimer, SKELETON_FIRST_SWING_SEC, `${slot}: windup back to the first swing`);
    assert.equal(removals(relatch).length, 0);

    // 12d. Shaken off again, it walks on past the far baseline unlatched: Heaven Ascension with NO
    //      skull, and never before SKELETON_ASCEND_Z
    enemy.x = -PLAYER_MAX_X;
    const walk = stepIdle(sim, 240, () => {
      if (skel.active) {
        assert.ok(skel.z * forward < SKELETON_ASCEND_Z, `${slot}: short of the far baseline while it is up`);
        assert.equal(skel.latched, false, `${slot}: nobody to latch on to`);
      }
      return !skel.active;
    });
    assert.equal(skel.active, false, `${slot}: walked off`);
    const gone = removals(walk);
    assert.equal(gone.length, 1, `${slot}: removed once`);
    assert.equal(gone[0].type, 'heaven_ascension', `${slot}: Heaven Ascension`);
    assert.ok(gone[0].z * forward >= SKELETON_ASCEND_Z, `${slot}: only past SKELETON_ASCEND_Z (z ${gone[0].z.toFixed(2)})`);
    assert.equal(skullsOf(sim).length, 0, `${slot}: NO skull`);
    report.push(`${slot}: let go (1 hit kept), marched, re-latched (windup ${SKELETON_FIRST_SWING_SEC}s), heaven @z=${gone[0].z.toFixed(2)}`);
  }

  // 12e. Killed after letting go (an enemy attack): an ordinary death; both Q and W Bone Wall
  //      break/expiry skeletons drop a Skull Marker popped off where they fell, back toward his side
  //      and scattered across (suite 27)
  for (const slot of ['q', 'w'] as const) {
    const { sim, enemy, skel } = latchedSkeleton(slot);
    enemy.x = PLAYER_MAX_X;
    stepIdle(sim, 1);
    assert.equal(skel.latched, false);
    const shot = sim.spawnStandardAttack(enemy);
    shot.x = skel.x;
    shot.z = skel.z + forward * 1.2;
    shot.vx = 0;
    shot.homingPhase = undefined;
    const events = stepIdle(sim, 60, () => !skel.active);
    assert.equal(skel.active, false, `${slot}: killed by the enemy shot`);
    const gone = removals(events);
    assert.equal(gone.length, 1);
    assert.equal(gone[0].type, 'skeleton_death', `${slot}: dies (not Heaven Ascension)`);
    const skulls = skullsOf(sim);
    assert.equal(skulls.length, 1, `${slot}: drops a Skull Marker`);
    const sk = skulls[0];
    assert.ok(Math.abs(sk.launchX - gone[0].x) < 1e-9 && Math.abs(sk.launchZ - gone[0].z) < 1e-9, `${slot}: pops off where it fell`);
    const back = (sk.z - gone[0].z) * -forward;
    assert.ok(
      back >= SKELLY_NON_BACKWALL_BOUNCE_MIN - 1e-9 && back <= SKELLY_NON_BACKWALL_BOUNCE_MAX + 1e-9,
      `${slot}: ${back.toFixed(2)} back toward his side (${SKELLY_NON_BACKWALL_BOUNCE_MIN}-${SKELLY_NON_BACKWALL_BOUNCE_MAX})`,
    );
    assert.ok(Math.abs(sk.x - gone[0].x) <= SKULL_BOUNCE_LATERAL_SPREAD + 1e-9, `${slot}: up to SKULL_BOUNCE_LATERAL_SPREAD across`);
    assert.equal(sk.state, 'transitioning', `${slot}: in the air`);
  }
  report.push('killed after letting go -> Q and W drop skull popped back');

  // 12f. Cat Leap (airborne): shaken off the same way and never latched mid-leap; once she lands within
  //      reach it latches on again, its hit kept and its windup reset
  {
    const { sim, enemy, skel } = latchedSkeleton('q');
    sim.startJump(enemy, 0.15);
    const leap = stepIdle(sim, 1);
    assert.equal(skel.active, true, 'Cat Leap: not sent to heaven');
    assert.equal(skel.latched, false, 'Cat Leap: shaken off');
    assert.equal(skel.frontSlot, null, 'Cat Leap: melee slot freed');
    assert.equal(skel.hitCount, 1, 'Cat Leap: hits kept');
    assert.equal(removals(leap).length, 0);
    let latchedAirborne = false;
    stepIdle(sim, 60, () => {
      if (skel.latched && enemy.jumpTimer > 0) latchedAirborne = true;
      return skel.latched || !skel.active;
    });
    assert.equal(latchedAirborne, false, 'Cat Leap: never latched on while she is airborne');
    assert.equal(skel.active, true);
    assert.equal(skel.latched, true, 'Cat Leap: latches on again once she lands');
    assert.equal(skel.hitCount, 1);
    assert.equal(skel.swingTimer, SKELETON_FIRST_SWING_SEC);
    report.push('cat leap: shaken off, re-latched on landing');
  }

  // 12g. A hunter raised by Requiem is unchanged: it lets go, chases its target down, never walks off
  {
    const { sim, enemy, skel } = latchedSkeleton('e', true);
    enemy.x = PLAYER_MAX_X;
    const broke = stepIdle(sim, 1);
    assert.equal(skel.active, true, 'Hunter: still up');
    assert.equal(skel.latched, false, 'Hunter: lets go');
    assert.equal(removals(broke).length, 0);
    let gap = Math.hypot(enemy.x - skel.x, enemy.z - skel.z);
    let closing = true;
    const chase = stepIdle(sim, 240, () => {
      const next = Math.hypot(enemy.x - skel.x, enemy.z - skel.z);
      if (!skel.latched && next >= gap - 1e-9) closing = false;
      gap = next;
      return skel.latched || !skel.active;
    });
    assert.equal(closing, true, 'Hunter: chases its target down');
    assert.equal(skel.latched, true, 'Hunter: latches on again');
    assert.equal(skel.hitCount, 1, 'Hunter: hits kept');
    assert.equal(removals(chase).length, 0, 'Hunter: never walks off');
    report.push('hunter chases & re-latches');
  }

  // 12h. Its last sword hit crumbles it where it stood, even when that hit lands after a re-latch: both
  //      Q and W Bone Wall break/expiry skeletons on their first life leave a Skull Marker bouncing back
  //      toward his side (one skeleton_death there, no Heaven Ascension)
  for (const slot of ['q', 'w'] as const) {
    const { sim, enemy, skel } = latchedSkeleton(slot);
    enemy.x = PLAYER_MAX_X;
    stepIdle(sim, 1);
    assert.equal(skel.latched, false, `${slot}: let go after its first hit`);
    enemy.x = skel.x;
    stepIdle(sim, 30, () => skel.latched);
    assert.equal(skel.latched, true, `${slot}: latched on again`);
    const hpBefore = enemy.hp;
    const last = stepIdle(sim, 120, () => !skel.active);
    assert.equal(skel.active, false, `${slot}: gone after its last hit`);
    assert.equal(skel.hitCount, SKELETON_MAX_HITS, `${slot}: ${SKELETON_MAX_HITS} hits landed in all`);
    assert.ok(enemy.hp < hpBefore, `${slot}: the last swing connected`);
    const gone = removals(last);
    assert.equal(gone.length, 1, `${slot}: removed once`);
    assert.ok(Math.hypot(gone[0].x - skel.x, gone[0].z - skel.z) < 1e-9, `${slot}: where it stood`);
    assert.equal(gone[0].type, 'skeleton_death', `${slot}: crumbles (first life: no heaven)`);
    const skulls = skullsOf(sim);
    assert.equal(skulls.length, 1, `${slot}: a Skull Marker`);
    assertCrumbleBounce(skulls[0], 0, skel.x, skel.z, slot);
  }
  report.push(`last hit after a re-latch -> Q and W drop skull bounced back toward his side`);

  return report.join('; ');
}

/** Structured copy of the slice the ball tracker reads, deep-frozen: any write to it would throw */
function frozenSource(state: SkeletonBallSource): SkeletonBallSource {
  const copy = structuredClone({
    tick: state.tick,
    projectiles: state.projectiles,
    skeletons: state.skeletons,
    skellyBounces: state.skellyBounces,
    status: state.status,
    // (only what the tracker reads off them: a Soul Siphon's grab)
    fighters: state.fighters?.map((f) => ({
      team: f.team,
      demzoGrabTimer: f.demzoGrabTimer,
      demzoGrabX: f.demzoGrabX,
      demzoGrabZ: f.demzoGrabZ,
    })),
  });
  const freeze = (o: unknown): void => {
    if (o === null || typeof o !== 'object' || Object.isFrozen(o)) return;
    Object.freeze(o);
    for (const value of Object.values(o)) freeze(value);
  };
  freeze(copy);
  return copy;
}

interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}
const quatOf = (v: Readonly<SkeletonBallVisual>): Quat => ({ x: v.qx, y: v.qy, z: v.qz, w: v.qw });

/** a * conj(b): the world-space turn taking orientation b to a */
function quatDelta(a: Quat, b: Quat): Quat {
  const bx = -b.x;
  const by = -b.y;
  const bz = -b.z;
  const bw = b.w;
  return {
    x: a.w * bx + a.x * bw + a.y * bz - a.z * by,
    y: a.w * by - a.x * bz + a.y * bw + a.z * bx,
    z: a.w * bz + a.x * by - a.y * bx + a.z * bw,
    w: a.w * bw - a.x * bx - a.y * by - a.z * bz,
  };
}

/** Unit axis and angle (0..PI) of a unit quaternion */
function axisAngle(q: Quat): { ax: number; ay: number; az: number; angle: number } {
  const sign = q.w < 0 ? -1 : 1;
  const w = Math.min(1, Math.abs(q.w));
  const s = Math.sqrt(Math.max(0, 1 - w * w)) || 1;
  return { ax: (q.x * sign) / s, ay: (q.y * sign) / s, az: (q.z * sign) / s, angle: 2 * Math.acos(w) };
}

/** Unsigned gap between two angles, 0..PI */
function angleGap(a: number, b: number): number {
  const d = Math.abs((a - b) % (Math.PI * 2));
  return d > Math.PI ? Math.PI * 2 - d : d;
}

/**
 * 13. Skeleton Ball visuals (SkeletonBallVisualTracker: the roll, the rider, the drop-off) live in
 *     renderer state only: they read the sim and never write it, so the sim runs bit-identical with
 *     and without them. The roll is the sim's own travel read back (distance / radius about up x
 *     travel), a Flick turns the roll and the rider round in Skelly Belly's colors, a knocked-back ball
 *     flies its arc (up and over the ground, tumbling, its rider on) to where it lands, its Skeleton
 *     live while the rider's drop-off plays, and a back wall shatters with no minion.
 */
function verifySkeletonBallVisualSeparation(): string {
  const dt = SIMULATION_STEP_SEC;
  const report: string[] = [];

  // 13a. The same AI match played twice, the second time with the tracker syncing every frame (once on
  //      the live state, once on a deep-frozen copy that throws on any write): every frame matches
  {
    const play = (pair: [string, string], watch: boolean) => {
      const sim = new GameSimulation(pair);
      sim.reset(pair, 'playing', 'standard');
      const live = new SkeletonBallVisualTracker();
      const frozen = new SkeletonBallVisualTracker();
      const balls = new Set<number>();
      const reflected = new Set<number>();
      const left = new Map<number, string>();
      const bounced = new Set<number>();
      const frames: string[] = [];
      for (let t = 0; t < 1800; t++) {
        const pre = sim.getState();
        if (pre.status !== 'playing') break;
        sim.stepWithInputs(
          [computeHeuristicAiInput(pre, 0, dt, 'sweaty'), computeHeuristicAiInput(pre, 1, dt, 'sweaty')],
          dt,
        );
        const state = sim.getState();
        const json = JSON.stringify(state);
        if (watch) {
          live.sync(state, dt);
          frozen.sync(frozenSource(state), dt);
          assert.equal(JSON.stringify(state), json, `Ball tracker wrote to the sim state (tick ${state.tick})`);
          assert.equal(frozen.count, live.count);
          for (let i = 0; i < live.count; i++) {
            const v = live.at(i);
            assert.deepEqual(frozen.get(v.id), v, `Same visuals off a frozen copy (ball ${v.id})`);
            balls.add(v.id);
            if (v.reflected) reflected.add(v.id);
            if (v.outcome === 'bouncing') bounced.add(v.id);
            else if (v.outcome !== 'rolling') left.set(v.id, v.outcome);
          }
        }
        frames.push(createHash('sha1').update(json).update(JSON.stringify(sim.drainEvents())).digest('hex'));
      }
      const outcomes = [...left.values()];
      return {
        frames,
        balls: balls.size,
        reflected: reflected.size,
        burst: outcomes.filter((o) => o === 'burst').length,
        shatter: outcomes.filter((o) => o === 'shatter').length,
        bounced: bounced.size,
      };
    };
    // Which matches have a ball burst depends on the tuning: play foes until every kind of exit was seen
    const watched = { matches: 0, frames: 0, balls: 0, reflected: 0, burst: 0, shatter: 0, bounced: 0 };
    for (const foe of ['hentopius', ...PLAYABLE_WARRIOR_IDS.filter((id) => id !== 'hentopius' && id !== 'skelly_belly')]) {
      const plain = play(['skelly_belly', foe], false);
      const seen = play(['skelly_belly', foe], true);
      assert.equal(seen.frames.length, plain.frames.length, 'Same match length');
      for (let i = 0; i < plain.frames.length; i++) {
        assert.equal(seen.frames[i], plain.frames[i], `Sim drift at frame ${i} with the ball visuals on (vs ${foe})`);
      }
      watched.matches += 1;
      watched.frames += plain.frames.length;
      for (const k of ['balls', 'reflected', 'burst', 'shatter', 'bounced'] as const) watched[k] += seen[k];
      if (watched.balls >= 3 && watched.burst >= 1 && watched.bounced >= 1) break;
    }
    assert.ok(watched.balls >= 3, `Skeleton Balls rolled in the match (${watched.balls})`);
    assert.ok(watched.burst >= 1, `Some burst into Skeletons (${watched.burst})`);
    assert.ok(watched.bounced >= 1, `Some were knocked back first (${watched.bounced})`);
    report.push(
      `${watched.frames} frames (${watched.matches} matches) bit-identical with/without (${watched.balls} balls: ${watched.bounced} knocked back, ${watched.burst} burst, ${watched.shatter} shattered, ${watched.reflected} reflected), never written`,
    );
  }

  // 13b. The roll is the sim's own travel read back: rolled as far as it flew, turned distance / drawn
  //      radius about up x travel (its top running ahead), the rider pedaling with it and facing it
  {
    const { sim, skelly } = skellyRig('cat');
    const ball = sim.spawnSkeletonBall(skelly);
    const tracker = new SkeletonBallVisualTracker();
    tracker.sync(sim.getState(), dt);
    const v = tracker.get(ball.id);
    assert.ok(v, 'Tracked from its first frame');
    assert.equal(v.outcome, 'rolling');
    assert.equal(v.team, 0, "Skelly Belly's colors");
    assert.equal(v.reflected, false);
    assert.equal(v.drawRadius, skeletonBallDrawRadius(ball.radius));
    assert.ok(angleGap(v.heading, Math.atan2(0, -1)) < 1e-9, 'Rider faces down his lane');
    const x0 = ball.x;
    const z0 = ball.z;
    const stride0 = v.stride;
    const steps = 4;
    stepIdle(sim, steps, () => {
      tracker.sync(sim.getState(), dt);
    });
    const flown = Math.hypot(ball.x - x0, ball.z - z0);
    assert.ok(Math.abs(flown - steps * SKELLY_BALL_SPEED * dt) < 1e-9, 'Sim flight untouched: straight at SKELLY_BALL_SPEED');
    assert.ok(Math.abs(v.rolled - flown) < 1e-9, 'Rolled exactly as far as it flew');
    const turn = axisAngle(quatOf(v));
    assert.ok(Math.abs(turn.angle - flown / v.drawRadius) < 1e-6, `Turned distance / radius (${turn.angle.toFixed(3)} rad)`);
    assert.ok(
      Math.abs(turn.ax + 1) < 1e-6 && Math.abs(turn.ay) < 1e-6 && Math.abs(turn.az) < 1e-6,
      'Rolling toward -z: about -X, its top running ahead',
    );
    assert.ok(
      Math.abs(v.stride - stride0 - (flown / v.drawRadius) * RIDER_STRIDE_PER_ROLL) < 1e-9,
      'Rider pedals with the roll',
    );
    report.push(`rolled ${turn.angle.toFixed(2)}rad over ${flown.toFixed(2)}u`);
  }

  // 13c. Flicked back: the roll turns the other way and the rider swings round to the reverse travel,
  //      the ball still in Skelly Belly's colors
  {
    const { sim, skelly, enemy: hen } = skellyRig('hentopius');
    const ball = sim.spawnSkeletonBall(skelly);
    ball.z = hen.z + FLICK_TUNING.offsetDistance + FLICK_TUNING.curveHalfThickness + 0.6;
    const tracker = new SkeletonBallVisualTracker();
    tracker.sync(sim.getState(), dt);
    sim.spawnFlick(hen);
    stepIdle(sim, 30, () => {
      tracker.sync(sim.getState(), dt);
      return ball.ownerTeam === 1;
    });
    assert.equal(ball.ownerTeam, 1, 'Flicked');
    const v = tracker.get(ball.id);
    assert.ok(v, 'Still tracked');
    assert.equal(v.outcome, 'rolling');
    assert.equal(v.team, 0, "Keeps Skelly Belly's team colors");
    assert.equal(v.reflected, true, 'Known to be reflected');
    assert.ok(v.dirZ > 0, 'Travel reversed');
    // The Flick's hitstop freezes the sim a moment (the renderer keeps syncing): wait it out
    stepIdle(sim, 60, () => {
      tracker.sync(sim.getState(), dt);
      return sim.getState().hitstopTimer <= 0;
    });
    const before = quatOf(v);
    stepIdle(sim, 1, () => {
      tracker.sync(sim.getState(), dt);
    });
    const turn = axisAngle(quatDelta(quatOf(v), before));
    assert.ok(turn.angle > 0, 'Still rolling');
    assert.ok(
      Math.abs(turn.ax - v.dirZ) < 1e-6 && Math.abs(turn.ay) < 1e-6 && Math.abs(turn.az + v.dirX) < 1e-6,
      'Rolls about up x its reversed travel',
    );
    let frames = 0;
    stepIdle(sim, 40, () => {
      if (!ballAlive(sim, ball)) return true;
      tracker.sync(sim.getState(), dt);
      frames++;
      return frames * dt * RIDER_TURN_RAD_PER_SEC > Math.PI + 0.2;
    });
    assert.ok(frames * dt * RIDER_TURN_RAD_PER_SEC > Math.PI, `In flight long enough to turn round (${frames} frames)`);
    assert.ok(angleGap(v.heading, Math.atan2(v.dirX, v.dirZ)) < 1e-9, 'Rider faces the reverse travel');
    assert.equal(v.team, 0);
    report.push('flick: roll & rider reversed, team colors kept');
  }

  // 13d. How it left: a hit knocks it back first, the tracker following the sim's knock-back on a
  //      parabolic arc (peaking at bounceArcPeak of its ground length: about 0.3 of it; over the ground
  //      from where it was stopped to where it lands, tumbling by the ground it covers, its rider on top
  //      still facing the way it rolled: intact, no clash crack), then it bursts into the Skeleton its
  //      rider drops off as, live at once (killable as soon as it lands: the drop-off never holds it); a
  //      back wall shatters it with no minion. Either is forgotten DEPARTED_KEEP_SEC later. Synced off a
  //      deep-frozen copy throughout: never written.
  {
    const { sim, skelly, enemy } = skellyRig('cat');
    const ball = sim.spawnSkeletonBall(skelly);
    const tracker = new SkeletonBallVisualTracker();
    stepIdle(sim, 120, () => {
      tracker.sync(frozenSource(sim.getState()), dt);
      return !ballAlive(sim, ball);
    });
    const v = tracker.get(ball.id);
    assert.ok(v, 'Followed once it left the court');
    assert.equal(v.outcome, 'bouncing', 'Hit: knocked back, on its arc');
    assert.equal(v.cracked, false, 'Hit: the intact ball and its rider fly the arc (no crack)');
    const b = bounceOfBall(sim, ball, 'tracked hit');
    const arcDist = Math.hypot(b.x - b.fromX, b.z - b.fromZ);
    assert.ok(Math.abs(v.x - b.fromX) < 1e-12 && Math.abs(v.z - b.fromZ) < 1e-12 && v.lift === 0, 'Off where it was stopped');
    const heading = v.heading;
    const rolled0 = v.rolled;
    let peak = 0;
    let arcFrames = 0;
    for (let i = 0; i < 900 && v.outcome === 'bouncing'; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.drainEvents();
      tracker.sync(frozenSource(sim.getState()), dt);
      if (v.outcome !== 'bouncing') break;
      arcFrames++;
      // (its hit's hitstop first: the sim holds, the arc holds)
      const p = 1 - b.airTimer / b.airSec;
      assert.ok(
        Math.abs(v.x - (b.fromX + (b.x - b.fromX) * p)) < 1e-9 && Math.abs(v.z - (b.fromZ + (b.z - b.fromZ) * p)) < 1e-9,
        'Over the ground along its arc',
      );
      assert.ok(
        Math.abs(v.lift - bounceArcLift(p, arcDist)) < 1e-12 && v.lift <= bounceArcPeak(arcDist) + 1e-12,
        'Up on the parabola, its peak in proportion to its ground',
      );
      assert.ok(Math.abs(v.arcDist - arcDist) < 1e-12 && Math.abs(v.airP - p) < 1e-12, 'Knows its arc and how far along');
      assert.ok(Math.abs(v.rolled - rolled0 - Math.hypot(v.x - b.fromX, v.z - b.fromZ)) < 1e-9, 'Tumbling by the ground it covers');
      assert.equal(v.heading, heading, 'Its rider still faces the way it rolled');
      assert.equal(v.cracked, false, 'Never cracked');
      peak = Math.max(peak, v.lift);
    }
    assert.equal(v.outcome, 'burst', 'Landed: burst open');
    assert.ok(arcFrames >= Math.floor(b.airSec / dt) - 1, `Drawn on its arc (${arcFrames} frames)`);
    assert.ok(
      peak > bounceArcPeak(arcDist) * 0.95 && peak <= bounceArcPeak(arcDist) + 1e-12,
      `Arced up to ${peak.toFixed(2)} (bounceArcPeak ${bounceArcPeak(arcDist).toFixed(2)} of its ${arcDist.toFixed(2)})`,
    );
    assert.ok(
      peak >= BOUNCE_ARC_PEAK_PER_UNIT * SKELLY_NON_BACKWALL_BOUNCE_MIN * 0.95 && peak <= BOUNCE_ARC_PEAK_PER_UNIT * SKELLY_NON_BACKWALL_BOUNCE_MAX + 1e-12,
      `A 2-3 unit hop peaks about 0.6-0.9 (${peak.toFixed(2)})`,
    );
    assert.equal(v.lift, 0, 'Down on the turf');
    const skel = liveSkeletons(sim, 0).find((s) => s.sourceSlot === 'q' && s.sourceProjId === ball.id);
    assert.ok(skel, 'The Skeleton its rider becomes');
    assert.ok(Math.hypot(v.x - b.x, v.z - b.z) <= SKELLY_BALL_SPEED * dt * 1.5, 'Its rider drops off where the arc came down');
    const shot = sim.spawnStandardAttack(enemy);
    shot.x = skel.x;
    shot.z = skel.z;
    shot.vx = 0;
    shot.homingPhase = undefined;
    const hit = stepIdle(sim, 2, () => !skel.active);
    assert.equal(skel.active, false, 'Its hitbox is live: an enemy shot kills it at once');
    assert.ok(hit.some((e) => e.type === 'skeleton_death'));
    for (let i = 0; i <= Math.ceil(DEPARTED_KEEP_SEC / dt) + 1; i++) tracker.sync(sim.getState(), dt);
    assert.equal(tracker.get(ball.id), undefined, 'Forgotten DEPARTED_KEEP_SEC later');
    report.push(`hit -> knocked back on a ${peak.toFixed(2)}u arc (${arcFrames} frames) -> burst, skel live`);
  }
  {
    const { sim, skelly, enemy } = skellyRig('cat');
    skelly.x = -2.5;
    enemy.x = 3;
    const ball = sim.spawnSkeletonBall(skelly);
    const tracker = new SkeletonBallVisualTracker();
    stepIdle(sim, 180, () => {
      tracker.sync(sim.getState(), dt);
      return !ballAlive(sim, ball);
    });
    const v = tracker.get(ball.id);
    assert.ok(v, 'Remembered once it left');
    assert.equal(v.outcome, 'shatter', 'Back wall: shattered, its rider dissolving with it');
    assert.equal(liveSkeletons(sim, 0).length, 0, 'No minion left');
  }
  report.push('back wall -> shatter');

  // 13e. The drop-off starts on the ball top as the rider and ends exactly on the Skeleton's own pose
  //      (no lift, no gap, no rider weight, full size, sword out), one smooth way; the rider balances
  //      arms flung wide, feet pedaling in turn, leaning forward
  {
    const startLift = riderStandHeight(skeletonBallDrawRadius(SKELLY_BALL_RADIUS));
    const f = createDropOffFrame();
    const start = { ...dropOffFrame(0, startLift, f) };
    assert.ok(
      Math.abs(start.lift - startLift) < 1e-12 &&
        start.offset === 1 &&
        start.ride === 1 &&
        start.sword === 0 &&
        start.squash === 1 &&
        !start.done,
      'Starts as the rider, on the ball top',
    );
    let prev = start;
    const samples = 56;
    for (let k = 1; k <= samples; k++) {
      const cur = { ...dropOffFrame((k / samples) * RIDER_DROP_SEC, startLift, f) };
      assert.ok(
        cur.lift <= prev.lift + 1e-12 &&
          cur.offset <= prev.offset + 1e-12 &&
          cur.ride <= prev.ride + 1e-12 &&
          cur.sword >= prev.sword - 1e-12,
        `One smooth way down (sample ${k})`,
      );
      assert.ok(cur.squash > 0.8 && cur.squash <= 1, 'Only a light landing squash');
      prev = cur;
    }
    const end = { ...dropOffFrame(RIDER_DROP_SEC, startLift, f) };
    assert.ok(
      end.done &&
        Math.abs(end.lift) < 1e-12 &&
        end.offset === 0 &&
        end.ride === 0 &&
        end.sword === 1 &&
        Math.abs(end.squash - 1) < 1e-9,
      "Ends on the Skeleton's own pose",
    );
    const pose = createRiderPose();
    for (const t of [0, 0.37, 1.1, 2.9]) {
      riderPose(t, t * 9, 1.7, false, pose);
      assert.equal(pose.legL, -pose.legR, 'Feet pedal in turn');
      assert.ok(
        Math.abs(pose.armSpreadL - RIDER_ARM_SPREAD) < 0.35 && Math.abs(pose.armSpreadR - RIDER_ARM_SPREAD) < 0.35,
        'Arms flung out wide',
      );
      assert.ok(pose.lean > 0, 'Leaning forward');
    }
    report.push(`drop-off ${RIDER_DROP_SEC}s from ${startLift.toFixed(2)}u up`);
  }

  // 13f. Nothing visual lives in the sim (no roll / rider / arc / drop-off fields on its projectiles,
  //      skeletons or knock-backs), and a reset (rematch) clears the tracker rather than dissolving
  //      stale balls, one on its arc included
  {
    const visualKeys = [
      'reflected',
      'drawRadius',
      'heading',
      'qx',
      'qy',
      'qz',
      'qw',
      'rolled',
      'stride',
      'flickAgo',
      'outcome',
      'goneAge',
      'seenSync',
      'lift',
      'cracked',
      'crackX',
      'crackZ',
      'crackAge',
      'airP',
      'arcDist',
    ];
    const { sim, skelly, enemy } = skellyRig('cat');
    sim.spawnSkeletonBall(skelly);
    privates(sim).spawnSkeleton(0, 0, 0, 'q', false, 0);
    const tracker = new SkeletonBallVisualTracker();
    stepIdle(sim, 5, () => {
      tracker.sync(sim.getState(), dt);
    });
    assert.equal(tracker.count, 1);
    // A second ball straight into the enemy: knocked back, on its arc
    const hitBall = sim.spawnSkeletonBall(skelly);
    hitBall.x = enemy.x;
    hitBall.z = enemy.z + enemy.radius + hitBall.radius + 0.05;
    stepIdle(sim, 30, () => {
      tracker.sync(sim.getState(), dt);
      return !ballAlive(sim, hitBall);
    });
    assert.equal(tracker.get(hitBall.id)?.outcome, 'bouncing', 'On its arc');
    const state = sim.getState();
    assert.equal(state.skellyBounces.length, 1, 'The sim holds its knock-back');
    for (const entity of [...state.projectiles, ...state.skeletons, ...state.skellyBounces]) {
      const leaked = Object.keys(entity).filter((k) => visualKeys.includes(k));
      assert.deepEqual(leaked, [], 'No visual-only fields in the sim state');
    }
    sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    assert.equal(sim.getState().skellyBounces.length, 0, 'A reset clears the knock-backs');
    tracker.sync(sim.getState(), dt);
    assert.equal(tracker.count, 0, 'A reset clears the tracker');
  }
  report.push('no visual fields in sim state (knock-backs included), reset clears');

  // 13g. Knocked back before any frame saw it roll (stopped on its very first tick): picked up on its
  //      arc, in Skelly Belly's colors at the ball's drawn size, then burst where it lands
  {
    const { sim, skelly, enemy } = skellyRig('cat');
    const ball = sim.spawnSkeletonBall(skelly);
    ball.x = enemy.x;
    ball.z = enemy.z + enemy.radius + ball.radius + 0.01;
    const tracker = new SkeletonBallVisualTracker();
    sim.stepWithInputs([IDLE, IDLE], dt);
    sim.drainEvents();
    assert.equal(ballAlive(sim, ball), false, 'Stopped on its first tick');
    tracker.sync(sim.getState(), dt);
    const v = tracker.get(ball.id);
    assert.ok(v, 'Picked up off its knock-back');
    assert.equal(v.outcome, 'bouncing');
    assert.equal(v.team, 0, "Skelly Belly's colors");
    assert.equal(v.drawRadius, skeletonBallDrawRadius(SKELLY_BALL_RADIUS));
    const b = bounceOfBall(sim, ball, 'first tick');
    assert.ok(Math.abs(v.x - b.fromX) < 1e-12 && Math.abs(v.z - b.fromZ) < 1e-12, 'Off where it was stopped');
    const expectedHeading = Math.atan2(-(b.x - b.fromX), -(b.z - b.fromZ));
    assert.ok(angleGap(v.heading, expectedHeading) < 1e-9, 'Its rider facing back along the knock-back arc');
    let peak = 0;
    for (let i = 0; i < 240 && v.outcome === 'bouncing'; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.drainEvents();
      tracker.sync(sim.getState(), dt);
      peak = Math.max(peak, v.lift);
    }
    assert.equal(v.outcome, 'burst', 'Burst where it landed');
    assert.ok(peak > 0, 'Flew its arc');
  }
  report.push('knocked back on its first tick: picked up on its arc');

  return report.join('; ');
}

// =====================================================================================
// Skelly Belly round 3: seeded back-wall skull bounce, the fixed Bone Wall line with Ink and
// Hellfire burns, Requiem's Bone Wall pops, Divine Aegis vs his skeletons, Mr. Eyeball latches,
// and the Requiem AI's payoff
// =====================================================================================

/** The engine's private Skelly Belly / Bone Wall helpers these tests reach directly */
interface SkellyRound3Privates {
  spawnSkullMarker(team: 0 | 1, x: number, z: number, dirX?: number, dirZ?: number): SkullMarker | null;
  reviveClosestSkull(fighter: Fighter): boolean;
  hitBoneWall(wall: BoneWall, hits?: number, hitstop?: boolean): number;
}
const r3 = (sim: Sim): SkellyRound3Privates => sim as unknown as SkellyRound3Privates;

const eventsOfType = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);
const teamSkulls = (sim: Sim, team: 0 | 1) => sim.getState().skulls.filter((s) => s.active && s.ownerTeam === team);
const teamWall = (sim: Sim, team: 0 | 1) => sim.getState().boneWalls.find((w) => w.active && w.ownerTeam === team);

/** A Skelly Belly sim seeded `seed`: Skelly (team 0) at x = `skellyX` throws straight past Cat (x = 3) */
function seededSkellyRig(seed: number, skellyX = -2.5): { sim: Sim; skelly: Fighter; enemy: Fighter } {
  const sim = new GameSimulation(['skelly_belly', 'cat'], { seed });
  sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
  const skelly = sim.getFighterById(0);
  const enemy = sim.getFighterById(1);
  skelly.x = skellyX;
  skelly.z = P1_BASELINE_Z;
  enemy.x = 3;
  enemy.z = P2_BASELINE_Z;
  sim.drainEvents();
  return { sim, skelly, enemy };
}

/** Throws a Skeleton Ball that misses and shatters on the far back wall; returns its events, the shatter z & tick */
function throwAtFarWall(sim: Sim, skelly: Fighter): { events: SimEvent[]; shatterZ: number; tick: number } {
  const ball = sim.spawnSkeletonBall(skelly);
  let shatterZ = NaN;
  let tick = -1;
  const events = stepIdle(sim, 300, (ev) => {
    const hit = ev.find((e) => e.type === 'skelly_ball_shatter');
    if (hit) {
      shatterZ = hit.z;
      tick = sim.getState().tick;
      return true;
    }
  });
  assert.equal(ballAlive(sim, ball), false, 'Ball gone');
  assert.ok(Number.isFinite(shatterZ), 'Shattered on the back wall');
  return { events, shatterZ, tick };
}

/** A stand-in Hellfire column (enemy team 1) at (x, z) moving `vz` (HELLFIRE_TICK_DAMAGE per wall tick) */
function hellfireColumn(sim: Sim, x: number, z: number, vz: number): Proj {
  const fire = sim.spawnStandardAttack(sim.getFighterById(1));
  fire.visualType = 'demzo_hellfire';
  fire.x = x;
  fire.z = z;
  fire.vx = 0;
  fire.vz = vz;
  fire.damage = HELLFIRE_TICK_DAMAGE;
  fire.homingPhase = undefined;
  fire.halfWidth = 0.6;
  fire.isSpecial = true;
  return fire;
}

/**
 * 14. Back-wall skull bounce on the simulation's seeded RNG: one Skull Marker for Skelly Belly's side
 *     lands SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX inward from the wall (uniform), up to
 *     SKULL_BOUNCE_LATERAL_SPREAD across the ball's lane (the shared bounce: exact draws in suite 27),
 *     on his side even off his own back wall after a reflect. Unrevivable and unburnable in the air and
 *     while it buries, its lifespan only starting after; the skull cap holds. Same seed: bit-identical
 *     runs (reset and snapshots included); another seed: other bounces.
 */
function verifyBackWallSkullBounce(): string {
  const report: string[] = [];
  const dt = SIMULATION_STEP_SEC;

  // 14a. Range, scatter, team and flight over 40 seeds
  const bounces: number[] = [];
  const scatters: number[] = [];
  for (let seed = 1; seed <= 40; seed++) {
    const { sim, skelly } = seededSkellyRig(seed);
    const { shatterZ } = throwAtFarWall(sim, skelly);
    const skulls = teamSkulls(sim, 0);
    assert.equal(skulls.length, 1, `seed ${seed}: one skull`);
    assert.equal(teamSkulls(sim, 1).length, 0, `seed ${seed}: none for the other side`);
    const sk = skulls[0];
    const bounce = sk.z + ARENA_HALF_LENGTH;
    assert.ok(
      bounce >= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN - 1e-9 && bounce <= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX + 1e-9,
      `seed ${seed}: bounce ${bounce.toFixed(3)} in range`,
    );
    assert.ok(
      Math.abs(sk.x - skelly.x) <= SKULL_BOUNCE_LATERAL_SPREAD + 1e-9,
      `seed ${seed}: within ${SKULL_BOUNCE_LATERAL_SPREAD} of the ball's lane`,
    );
    assert.equal(sk.state, 'transitioning', `seed ${seed}: not on the ground yet`);
    assert.ok(Math.abs(sk.launchX - skelly.x) < 1e-9, `seed ${seed}: launched from the ball's lane...`);
    assert.ok(Math.abs(sk.launchZ - shatterZ) < 1e-9, `seed ${seed}: ...at the wall`);
    assert.ok(
      Math.abs(sk.airSec - Math.hypot(sk.x - sk.launchX, sk.z - shatterZ) / SKELLY_BALL_SPEED) < 1e-9,
      `seed ${seed}: straight there at SKELLY_BALL_SPEED`,
    );
    assert.equal(sk.airTimer, sk.airSec, `seed ${seed}: still in the air`);
    assert.ok(sk.dirZ > 0, `seed ${seed}: facing back into the court`);
    bounces.push(bounce);
    scatters.push(sk.x - skelly.x);
  }
  const lo = Math.min(...bounces);
  const hi = Math.max(...bounces);
  assert.ok(
    lo < SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN + 0.25 && hi > SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX - 0.25,
    `Spread over the range (${lo.toFixed(2)}..${hi.toFixed(2)})`,
  );
  assert.ok(new Set(bounces.map((b) => b.toFixed(6))).size >= 35, 'Seeds give different bounces');
  const sLo = Math.min(...scatters);
  const sHi = Math.max(...scatters);
  assert.ok(
    sLo < -0.75 * SKULL_BOUNCE_LATERAL_SPREAD && sHi > 0.75 * SKULL_BOUNCE_LATERAL_SPREAD,
    `Scattered either way (${sLo.toFixed(2)}..${sHi.toFixed(2)})`,
  );
  assert.ok(new Set(scatters.map((s) => s.toFixed(6))).size >= 35, 'Seeds scatter differently');
  report.push(`40 seeds: ${lo.toFixed(2)}..${hi.toFixed(2)} from the wall, ${sLo.toFixed(2)}..${sHi.toFixed(2)} across`);

  // 14b. Same seed: bit-identical (fresh, reset, and a snapshot handed to a differently seeded sim)
  const runSeed = (sim: Sim): string[] => {
    sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    const skelly = sim.getFighterById(0);
    const enemy = sim.getFighterById(1);
    enemy.x = 0;
    const hashes: string[] = [];
    for (let t = 0; t < 420; t++) {
      if (t % 70 === 0) {
        skelly.x = t % 140 === 0 ? -2.5 : 2.5;
        sim.spawnSkeletonBall(skelly);
      }
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.drainEvents();
      hashes.push(createHash('sha1').update(JSON.stringify(sim.getState())).digest('hex'));
    }
    return hashes;
  };
  const a = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 7 }));
  const b = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 7 }));
  const reused = new GameSimulation(['skelly_belly', 'cat'], { seed: 7 });
  runSeed(reused);
  const c = runSeed(reused);
  const other = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 8 }));
  assert.deepEqual(a, b, 'Same seed: bit-identical');
  assert.deepEqual(a, c, 'Same seed after a reset: bit-identical');
  assert.notDeepEqual(a, other, 'Another seed: other bounces');
  {
    const host = seededSkellyRig(11).sim;
    stepIdle(host, 5);
    const guest = new GameSimulation(['skelly_belly', 'cat'], { seed: 99 });
    guest.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    guest.applySnapshot(host.exportSnapshot());
    assert.equal(guest.getState().rngState, host.getState().rngState, 'The RNG state travels in snapshots');
    const hz = throwAtFarWall(host, host.getFighterById(0));
    const gz = throwAtFarWall(guest, guest.getFighterById(0));
    assert.equal(hz.shatterZ, gz.shatterZ);
    assert.equal(teamSkulls(guest, 0)[0].z, teamSkulls(host, 0)[0].z, 'Same bounce after the snapshot');
  }
  report.push('same seed bit-identical (fresh/reset/snapshot), other seed differs');

  // 14c. Sent back by a Flick and missing him: it shatters on HIS back wall, the skull still his
  {
    const { sim, skelly, enemy: hen } = skellyRig('hentopius');
    const ball = sim.spawnSkeletonBall(skelly);
    ball.z = hen.z + FLICK_TUNING.offsetDistance + FLICK_TUNING.curveHalfThickness + 0.6;
    sim.spawnFlick(hen);
    stepIdle(sim, 30, () => ball.ownerTeam === 1);
    assert.equal(ball.ownerTeam, 1, 'Flicked back');
    skelly.x = PLAYER_MAX_X;
    const events = stepIdle(sim, 240, () => !ballAlive(sim, ball));
    const shatter = eventsOfType(events, 'skelly_ball_shatter');
    assert.equal(shatter.length, 1, 'Shatters on his own back wall');
    assert.ok(shatter[0].z > 0, 'His own (+z) back wall');
    assert.equal(shatter[0].team, 0);
    const skulls = teamSkulls(sim, 0);
    assert.equal(skulls.length, 1, 'One skull, his');
    assert.equal(teamSkulls(sim, 1).length, 0, 'None for Hentopius');
    const bounce = ARENA_HALF_LENGTH - skulls[0].z;
    assert.ok(
      bounce >= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN - 1e-9 && bounce <= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX + 1e-9,
      `Bounced ${bounce.toFixed(2)} in`,
    );
    assert.ok(skulls[0].dirZ < 0, 'Facing back into the court');
    assert.ok(Math.abs(skulls[0].launchX - shatter[0].x) < 1e-9, 'Off the ball where it broke');
    assert.ok(Math.abs(skulls[0].x) <= ARENA_HALF_WIDTH - SKELETON_RADIUS + 1e-9, 'Inside the side limits');
    report.push(`own back wall after a Flick: skull his, ${bounce.toFixed(2)} in`);
  }

  // 14d. In the air and burying: never revived, never burned; the lifespan starts once it has buried
  {
    const { sim, skelly } = seededSkellyRig(3);
    const { tick: shatterTick } = throwAtFarWall(sim, skelly);
    const sk = teamSkulls(sim, 0)[0];
    const air = sk.airSec;
    hellfireColumn(sim, sk.x, sk.z, 0).damage = 0;
    let buriedTick = -1;
    let airTicks = 0;
    for (let i = 0; i < 240 && buriedTick < 0; i++) {
      assert.equal(r3(sim).reviveClosestSkull(skelly), false, 'Not revivable in the air or burying');
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.drainEvents();
      if (sk.airTimer > 0) airTicks++;
      if (sk.state === 'transitioning') {
        assert.equal(sk.burnTimer, 0, 'Not burned in the air or burying');
        assert.equal(sk.lifeTimer, SKULL_LIFESPAN_SEC, 'Lifespan not started');
      } else {
        buriedTick = sim.getState().tick;
      }
    }
    const expected = Math.ceil((air + SKULL_TRANSITION_SEC) / dt - 1e-6);
    assert.ok(
      Math.abs(buriedTick - shatterTick - expected) <= 1,
      `Buried ${buriedTick - shatterTick} ticks after the shatter (${expected} expected)`,
    );
    assert.ok(Math.abs(airTicks - Math.ceil(air / dt - 1e-6)) <= 1, 'Flew its whole flight first');
    stepIdle(sim, 3);
    assert.ok(sk.burnTimer > 0, 'Once buried the Hellfire over it burns it');
  }
  {
    const { sim, skelly } = seededSkellyRig(3);
    throwAtFarWall(sim, skelly);
    const sk = teamSkulls(sim, 0)[0];
    stepIdle(sim, 240, () => sk.state !== 'transitioning');
    const buried = sim.getState().tick;
    assert.ok(Math.abs(sk.lifeTimer - SKULL_LIFESPAN_SEC) <= dt + 1e-9, 'Full lifespan at the bury');
    const events = stepIdle(sim, Math.round(SKULL_LIFESPAN_SEC / dt) + 10, () => !sk.active);
    assert.equal(sk.active, false, 'Expires');
    assert.equal(eventsOfType(events, 'heaven_ascension').length, 1, 'Heaven Ascension');
    const lived = sim.getState().tick - buried;
    assert.ok(Math.abs(lived - SKULL_LIFESPAN_SEC / dt) <= 1, `Lived ${lived} ticks after the bury`);
  }
  {
    const { sim, skelly } = seededSkellyRig(3);
    throwAtFarWall(sim, skelly);
    const sk = teamSkulls(sim, 0)[0];
    stepIdle(sim, 240, () => sk.state !== 'transitioning');
    assert.equal(r3(sim).reviveClosestSkull(skelly), true, 'Revivable once buried');
  }
  report.push('air+bury: no revive/burn, lifespan after');

  // 14e. The cap: an extra skull sends the oldest / soonest-expiring skull to heaven (even if it sits forward)
  {
    const { sim, skelly } = seededSkellyRig(5);
    for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) r3(sim).spawnSkullMarker(0, -4 + k * 0.9, 4);
    sim.drainEvents();
    const { events } = throwAtFarWall(sim, skelly);
    const skulls = teamSkulls(sim, 0);
    assert.equal(skulls.length, SKULL_MAX_PER_TEAM, 'Still at the cap');
    const up = eventsOfType(events, 'heaven_ascension');
    assert.equal(up.length, 1, 'One oldest skull made room');
    assert.equal(up[0].x, -4, 'The oldest skull ascended');
    assert.ok(skulls.some((s) => s.airTimer > 0 && s.z < 0), 'The bounced skull is in');
  }
  {
    const { sim, skelly } = seededSkellyRig(5);
    for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) r3(sim).spawnSkullMarker(0, -4 + k * 0.9, -7);
    sim.drainEvents();
    const { events } = throwAtFarWall(sim, skelly);
    const skulls = teamSkulls(sim, 0);
    assert.equal(skulls.length, SKULL_MAX_PER_TEAM, 'Still at the cap');
    const up = eventsOfType(events, 'heaven_ascension');
    assert.equal(up.length, 1, 'One to heaven');
    assert.equal(up[0].z, -7, 'Evicts the oldest existing skull even when it sits forward');
    assert.equal(up[0].x, -4, 'Specifically the oldest skull by id/lifespan');
    assert.equal(skulls.filter((s) => s.airTimer > 0).length, 1, 'The newly bounced skull enters in the air');
  }
  report.push('cap enforced');
  return report.join('; ');
}

/**
 * 15. Bone Wall: always on one line, BONE_WALL_ALLY_BOAR_OFFSET in front of where a raging Boar of his
 *     own team would hold (BOAR_RAGE_HOLD_Z on his side of the center line), toward the enemy: both
 *     sides, wherever he stands, every cast with no Boar ally (and never on an enemy Boar's line), kept
 *     between the baselines, in his lane (kept in the playable lane). Ink on it amplifies every
 *     damaging hit (+1 per stack; a glob adds one), and a Hellfire column passing through leaves it
 *     burning only once it is past: no burn while in contact, a refresh (never a stack) on another
 *     pass, lethal like any hit.
 */
function verifyBoneWallLineInkBurn(): string {
  const report: string[] = [];
  const dt = SIMULATION_STEP_SEC;
  assert.equal(BONE_WALL_ALLY_BOAR_OFFSET, 1.0, 'BONE_WALL_ALLY_BOAR_OFFSET = 1.0');

  // 15a. The line: his own side's Boar hold line, 1.0 toward the enemy. Both sides, wherever he
  //      stands, against a Boar or not (a 1v1 match never has a Boar ally), in his lane
  for (const team of [0, 1] as const) {
    const ownSide = team === 0 ? 1 : -1;
    const teamForward = -ownSide;
    const allyBoarHoldZ = ownSide * BOAR_RAGE_HOLD_Z;
    const lineZ = allyBoarHoldZ + teamForward * BONE_WALL_ALLY_BOAR_OFFSET;
    assert.equal(boneWallLineZ(team), lineZ, `team ${team}: allyBoarHoldZ + teamForward * ${BONE_WALL_ALLY_BOAR_OFFSET}`);
    assert.equal(lineZ, ownSide, `team ${team}: z ${ownSide > 0 ? '+' : '-'}1, on his own side`);
    const zs = team === 0 ? [P1_BASELINE_Z, 3.5, 0.6] : [P2_BASELINE_Z, -3.5, -0.6];
    const lanes: ReadonlyArray<readonly [number, number]> = [
      [0, 0],
      [-3.1, -3.1],
      [PLAYER_MAX_X, PLAYER_MAX_X],
      [4.9, PLAYER_MAX_X],
      [-4.9, PLAYER_MIN_X],
    ];
    for (const foe of ['cat', 'boar'] as const) {
      for (const z of zs) {
        for (const [x, laneX] of lanes) {
          const pair: [string, string] = team === 0 ? ['skelly_belly', foe] : [foe, 'skelly_belly'];
          const sim = new GameSimulation(pair);
          sim.reset(pair, 'playing', 'classic');
          const skelly = sim.getFighterById(team);
          skelly.x = x;
          skelly.z = z;
          assert.equal(sim.summonBoneWall(skelly), true);
          const wall = teamWall(sim, team);
          assert.ok(wall);
          const label = `team ${team} vs ${foe} at (${x}, ${z})`;
          assert.equal(wall.z, lineZ, `${label}: on the line`);
          assert.ok(wall.z * skelly.facingZ < 0, `${label}: on his own side of the center line`);
          assert.ok((wall.z - allyBoarHoldZ) * skelly.facingZ > 0, `${label}: in front of his side's Boar hold line`);
          assert.equal(wall.x, laneX, `${label}: in his lane`);
        }
      }
    }
  }
  // ...kept between the baselines whatever the offset
  assert.equal(boneWallLineZ(0, 20), P2_BASELINE_Z, 'Team 0, a huge offset: held at the far baseline');
  assert.equal(boneWallLineZ(1, 20), P1_BASELINE_Z, 'Team 1, a huge offset: held at the far baseline');
  assert.equal(boneWallLineZ(0, -20), P1_BASELINE_Z, 'Team 0, a huge negative offset: held at his own baseline');
  assert.equal(boneWallLineZ(1, -20), P2_BASELINE_Z, 'Team 1, a huge negative offset: held at his own baseline');
  report.push(
    `line z = +/-${Math.abs(boneWallLineZ(0))} (own Boar line ${BOAR_RAGE_HOLD_Z} - ${BONE_WALL_ALLY_BOAR_OFFSET}), both sides, any depth, vs Boar too, lane & baselines clamped`,
  );

  /** Skelly (team 0) raises a wall at x 0 that outlasts the test, then steps aside; foe team 1 */
  const wallRig = (foe: string) => {
    const rig = skellyRig(foe);
    rig.skelly.x = 0;
    assert.equal(rig.sim.summonBoneWall(rig.skelly), true);
    const wall = teamWall(rig.sim, 0);
    assert.ok(wall);
    wall.maxDuration = 99;
    rig.skelly.x = PLAYER_MAX_X;
    rig.sim.drainEvents();
    return { ...rig, wall };
  };

  // 15a2. 2-hit Bone Wall: ordinary projectiles (even high-damage 18-dmg plain shots) each remove 1 hit
  //       and are completely absorbed (2 hits to break); nothing reaches Skelly behind it.
  {
    const { sim, skelly, enemy, wall } = wallRig('cat');
    skelly.x = 0;
    enemy.x = 0;
    assert.equal(wall.hitsLeft, BONE_WALL_MAX_HITS);
    assert.equal(wall.maxHits, BONE_WALL_MAX_HITS);
    const heavy1 = sim.spawnStandardAttack(enemy);
    heavy1.vx = 0;
    heavy1.damage = 18;
    stepIdle(sim, 240, () => !sim.getState().projectiles.includes(heavy1));
    assert.equal(wall.active, true, '2-hit wall survives first plain hit');
    assert.equal(wall.hitsLeft, BONE_WALL_MAX_HITS - 1, 'First hit removes 1 hit regardless of damage');
    assert.equal(skelly.hp, skelly.maxHp, 'Skelly behind the wall takes 0 damage');

    const heavy2 = sim.spawnStandardAttack(enemy);
    heavy2.vx = 0;
    heavy2.damage = 18;
    const events = stepIdle(sim, 240, () => !wall.active && !sim.getState().projectiles.includes(heavy2));
    assert.equal(wall.active, false, '2-hit wall breaks on 2nd plain hit');
    assert.equal(wall.hitsLeft, 0, 'Hits depleted');
    assert.equal(sim.getState().projectiles.includes(heavy2), false, 'High-damage plain shot is completely absorbed (no pierce)');
    assert.equal(skelly.hp, skelly.maxHp, 'Skelly behind the 2-hit wall takes 0 damage');
    assert.equal(eventsOfType(events, 'bone_wall_break').length, 1, 'Normal wall break emitted');
    stepIdle(sim, 40, () => sim.getState().skellyBounces.length === 0);
    assert.equal(
      liveSkeletons(sim, 0).filter((s) => s.sourceSlot === 'w').length,
      BONE_WALL_BREAK_SPAWN_SKELETONS,
      'Early break spawns 1 Skeleton',
    );
    report.push('2-hit full absorb (no overkill pierce)');
  }

  // 15b. Multi-hit test handle: every projectile (Ink glob or plain ball, any damage) removes exactly
  //      1 hit regardless of damage or Ink stacks; surviving wall still tracks cosmetic Ink and clears on break
  {
    const { sim, enemy: hen, wall } = wallRig('hentopius');
    const testWallHits = 4;
    wall.hitsLeft = testWallHits;
    wall.maxHits = testWallHits;
    hen.x = 0;
    const hitsSeen: number[] = [];
    for (let g = 0; g < 2; g++) {
      const before = wall.hitsLeft;
      const stacks = wall.inkStacks;
      const glob = sim.spawnInkGlob(hen);
      const events = stepIdle(sim, 240, () => !sim.getState().projectiles.includes(glob));
      const hit = eventsOfType(events, 'bone_wall_hit');
      assert.equal(hit.length, 1, 'One glob hit');
      assert.equal(before - wall.hitsLeft, 1, `Glob ${g + 1}: removes 1 hit regardless of damage/Ink`);
      assert.equal(hit[0].hitsLeft, wall.hitsLeft, 'The hit event reports hitsLeft');
      assert.equal(wall.inkStacks, stacks + 1, 'The glob splashes one more visual Ink stack on');
      hitsSeen.push(wall.hitsLeft);
    }
    report.push(`ink globs -> hits ${hitsSeen.join('/')} (stacks ${wall.inkStacks})`);
  }
  {
    const { sim, enemy, wall } = wallRig('cat');
    wall.hitsLeft = 2;
    wall.maxHits = 2;
    enemy.x = 0;
    wall.inkStacks = 3;
    const shot = sim.spawnStandardAttack(enemy);
    shot.vx = 0;
    shot.homingPhase = undefined;
    shot.damage = 18;
    stepIdle(sim, 240, () => !sim.getState().projectiles.includes(shot));
    assert.equal(wall.hitsLeft, 1, 'Even an 18-dmg shot with 3 Ink removes only 1 hit');
    assert.equal(wall.inkStacks, 3, 'A plain ball adds no Ink');
    // Final hit breaks it: normal break, its Skeleton(s), Ink cleared with it
    const lethal = sim.spawnStandardAttack(enemy);
    lethal.vx = 0;
    lethal.homingPhase = undefined;
    lethal.damage = 1;
    const events = stepIdle(sim, 240, () => !wall.active);
    assert.equal(wall.active, false, 'Broken on its last hit');
    const brk = eventsOfType(events, 'bone_wall_break');
    assert.equal(brk.length, 1);
    assert.equal(brk[0].expired, false, 'A normal break');
    stepIdle(sim, 40, () => sim.getState().skellyBounces.length === 0);
    assert.equal(
      liveSkeletons(sim, 0).filter((s) => s.sourceSlot === 'w').length,
      BONE_WALL_BREAK_SPAWN_SKELETONS,
      'Early break spawns 1 Skeleton',
    );
    assert.equal(wall.inkStacks, 0, 'Ink cleared with it');
  }
  report.push('1 hit per strike regardless of dmg/Ink, lethal -> normal break, cleared');

  // 15c. Hellfire: a column stuck against a standing wall creeps very slowly and ticks it (1 hit per tick)
  //      until the wall breaks or the column extinguishes itself; igniting a surviving wall makes it burn on
  //      after contact ends: 1 hit every HELLFIRE_WALL_TICK_SEC for HELLFIRE_WALL_BURN_SEC
  const passThrough = (sim: Sim, wall: BoneWall, preUsedGuards = 0) => {
    const fire = hellfireColumn(sim, wall.x, wall.z - 2, 8);
    if (preUsedGuards > 0) fire.winionsDestroyed = preUsedGuards;
    let contactEnd = -1;
    const events: SimEvent[] = [];
    let contactTicks = 0;
    for (let i = 0; i < 240 && contactEnd < 0; i++) {
      const burnTimerBefore = wall.hellfireBurnTimer;
      sim.stepWithInputs([IDLE, IDLE], dt);
      const ev = sim.drainEvents();
      events.push(...ev);
      if (wall.hellfireIgnited) {
        contactTicks++;
        assert.equal(wall.hellfireBurnTimer, burnTimerBefore, 'No linger burn tick while the column is in contact');
      } else if (contactTicks > 0) {
        contactEnd = sim.getState().tick;
      }
    }
    assert.ok(contactTicks > 0, 'The column touched it');
    assert.ok(contactEnd > 0, 'and contact ended');
    return { fire, events, contactEnd };
  };
  {
    const { sim, wall } = wallRig('cat');
    wall.hitsLeft = 10;
    wall.maxHits = 10;
    const { fire, events, contactEnd } = passThrough(sim, wall);
    const passTicks = eventsOfType(events, 'bone_wall_hit').length;
    assert.equal(passTicks, 3, 'Stuck against a 10-hit wall, Hellfire ticks 3 times before extinguishing itself');
    assert.equal(sim.getState().projectiles.includes(fire), false, 'Extinguished on its 3rd guard tick');
    assert.equal(wall.hellfireBurnTimer, HELLFIRE_WALL_BURN_SEC, 'Burning from the moment contact ends');
    const hitsAfterPass = wall.hitsLeft;
    const burnAt: number[] = [];
    stepIdle(sim, Math.round(HELLFIRE_WALL_BURN_SEC / dt) + 30, (ev) => {
      for (let k = 0; k < eventsOfType(ev, 'bone_wall_hit').length; k++) burnAt.push(sim.getState().tick);
    });
    assert.equal(burnAt.length, Math.round(HELLFIRE_WALL_BURN_SEC / HELLFIRE_WALL_TICK_SEC), 'One burn tick a second for 3s');
    assert.ok(
      Math.abs(burnAt[0] - contactEnd - (HELLFIRE_WALL_TICK_SEC / dt - 1)) <= 1,
      `First tick ${burnAt[0] - contactEnd} ticks after contact ended`,
    );
    for (let i = 1; i < burnAt.length; i++) {
      assert.ok(Math.abs(burnAt[i] - burnAt[i - 1] - HELLFIRE_WALL_TICK_SEC / dt) <= 1, 'Ticks a second apart');
    }
    assert.equal(hitsAfterPass - wall.hitsLeft, burnAt.length, 'Each burn tick removes 1 hit');
    assert.equal(wall.hellfireBurnTimer, 0, 'Burned out');
    report.push(`hellfire: ${passTicks} pass tick(s), then ${burnAt.length}x1 burn from +${burnAt[0] - contactEnd}t`);
  }
  {
    // Refreshed by another pass (never stacked)
    const { sim, wall } = wallRig('cat');
    wall.hitsLeft = 12;
    wall.maxHits = 12;
    passThrough(sim, wall);
    stepIdle(sim, Math.round(1.5 / dt));
    assert.ok(wall.hellfireBurnTimer > 1 && wall.hellfireBurnTimer < 2, 'Half burned');
    wall.hitsLeft = 12;
    passThrough(sim, wall);
    assert.equal(wall.hellfireBurnTimer, HELLFIRE_WALL_BURN_SEC, 'Refreshed to a full burn, not stacked');
    const wantTicks = Math.round(HELLFIRE_WALL_BURN_SEC / HELLFIRE_WALL_TICK_SEC);
    wall.hitsLeft = wantTicks + 1;
    const hitsBefore = wall.hitsLeft;
    const events = stepIdle(sim, Math.round(HELLFIRE_WALL_BURN_SEC / dt) + 30);
    const ticks = eventsOfType(events, 'bone_wall_hit');
    assert.equal(ticks.length, wantTicks, 'A full burn after the refresh, one tick a second');
    assert.equal(hitsBefore - wall.hitsLeft, wantTicks, 'Each burn tick removes 1 hit');
  }
  {
    // Lethal burn on a 2-hit wall: a column with 2 guard hits already used ticks once (leaving 1 hit) and
    // extinguishes itself; the ignited lingering burn finishes the wall cleanly
    const { sim, wall } = wallRig('cat');
    wall.hitsLeft = 2;
    wall.maxHits = 2;
    passThrough(sim, wall, 2);
    assert.equal(wall.active, true, 'Survives the 1-tick extinguished pass with 1 hit left');
    assert.equal(wall.hitsLeft, 1, '1 hit remaining before burn');
    const events = stepIdle(sim, Math.round(HELLFIRE_WALL_BURN_SEC / dt) + 30, () => !wall.active);
    assert.equal(wall.active, false, 'The burn breaks it');
    const brk = eventsOfType(events, 'bone_wall_break');
    assert.equal(brk.length, 1);
    assert.equal(brk[0].expired, false);
    stepIdle(sim, 40, () => sim.getState().skellyBounces.length === 0);
    assert.equal(
      liveSkeletons(sim, 0).filter((s) => s.sourceSlot === 'w').length,
      BONE_WALL_BREAK_SPAWN_SKELETONS,
      'Early lethal burn break spawns 1 Skeleton',
    );
    assert.equal(wall.hellfireBurnTimer, 0, 'Burn cleared');
    assert.equal(wall.hellfireIgnited, false, 'Ignition cleared');
  }
  {
    // Expiry and the round reset clear it all too
    const { sim, wall } = wallRig('cat');
    wall.hitsLeft = 10;
    wall.maxHits = 10;
    wall.inkStacks = 4;
    passThrough(sim, wall);
    wall.maxDuration = wall.age + dt;
    stepIdle(sim, 3);
    assert.equal(wall.active, false, 'Expired');
    assert.equal(wall.inkStacks, 0);
    assert.equal(wall.hellfireBurnTimer, 0);
    sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    assert.ok(
      sim.getState().boneWalls.every((w) => !w.active && w.inkStacks === 0 && w.hellfireBurnTimer === 0 && !w.hellfireIgnited),
    );
  }
  report.push('burn refresh (no stack), lethal break, cleared on expiry/reset');
  return report.join('; ');
}

/**
 * 16. Requiem ON: each standing Bone Wall of his pops 1 Skeleton every REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC,
 *     his own left edge first then strictly alternating, inside the side walls; second-life hunters
 *     credited to E (no skull when they die), boosted, in the skeleton pool's cap. The countdown runs only
 *     while ON, never starts ready (no flicking it faster), and resets with the wall and the round.
 */
function verifyRequiemBoneWallPops(): string {
  const report: string[] = [];
  const dt = SIMULATION_STEP_SEC;
  const interval = Math.round(REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC / dt);

  /** Skelly (team `team`) at x with a long-standing wall up; a tough foe far away */
  const popRig = (team: 0 | 1, x = 0) => {
    const pair: [string, string] = team === 0 ? ['skelly_belly', 'cat'] : ['cat', 'skelly_belly'];
    const sim = new GameSimulation(pair);
    sim.reset(pair, 'playing', 'classic');
    const skelly = sim.getFighterById(team);
    const enemy = sim.getFighterById(team === 0 ? 1 : 0);
    skelly.x = x;
    enemy.x = x > 0 ? -PLAYER_MAX_X : PLAYER_MAX_X;
    enemy.maxHp = 100000;
    enemy.hp = 100000;
    assert.equal(sim.summonBoneWall(skelly), true);
    const wall = teamWall(sim, team);
    assert.ok(wall);
    wall.maxDuration = 999;
    sim.drainEvents();
    return { sim, skelly, enemy, wall };
  };
  const popsIn = (events: readonly SimEvent[], team: 0 | 1) =>
    eventsOfType(events, 'requiem_revive').filter((e) => e.team === team);
  /** Steps until `ticks` live ticks have passed (hitstop frames do not count), recording each pop's tick */
  const recordPops = (sim: Sim, team: 0 | 1, ticks: number) => {
    const pops: { tick: number; x: number; z: number }[] = [];
    const startTick = sim.getState().tick;
    for (let i = 0; i < ticks * 4 && sim.getState().tick - startTick < ticks; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      for (const e of popsIn(sim.drainEvents(), team)) pops.push({ tick: sim.getState().tick, x: e.x, z: e.z });
    }
    return pops;
  };

  // 16a. Strict left / right alternation every interval, just outside its edges, his left first
  for (const team of [0, 1] as const) {
    const { sim, skelly, wall } = popRig(team);
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, true);
    const on = sim.getState().tick;
    const pops = recordPops(sim, team, interval * 6 + 2);
    assert.equal(pops.length, 6, `team ${team}: one pop every ${REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC}s`);
    const edge = wall.halfWidth + SKELETON_RADIUS;
    const leftSign = team === 0 ? -1 : 1;
    pops.forEach((p, i) => {
      assert.equal(p.tick - on, interval * (i + 1), `team ${team} pop ${i + 1} on the beat (never at once)`);
      const side = i % 2 === 0 ? leftSign : -leftSign;
      assert.ok(Math.abs(p.x - (wall.x + side * edge)) < 1e-9, `team ${team} pop ${i + 1}: ${i % 2 === 0 ? 'left' : 'right'} edge`);
      assert.equal(p.z, wall.z, 'At the wall');
    });
    const popped = liveSkeletons(sim, team).filter((s) => s.sourceSlot === 'e');
    assert.ok(popped.length > 0);
    assert.ok(popped.every((s) => s.revived), 'Second-life hunters');
    report.push(`team ${team}: ${pops.length} pops every ${interval}t, L/R`);
  }
  // ...kept inside the side walls
  {
    const { sim, skelly, wall } = popRig(0, PLAYER_MAX_X);
    sim.toggleSkellyRequiem(skelly);
    const pops = recordPops(sim, 0, interval * 2 + 1);
    assert.equal(pops.length, 2);
    assert.ok(Math.abs(pops[0].x - (wall.x - wall.halfWidth - SKELETON_RADIUS)) < 1e-9, 'Left edge');
    assert.ok(Math.abs(pops[1].x - (ARENA_HALF_WIDTH - SKELETON_RADIUS)) < 1e-9, 'Right edge clamped inside the side wall');
  }

  // 16b. Boosted, credited to E, second life: killed, it goes to heaven with no skull
  {
    const { sim, skelly, enemy } = popRig(0);
    sim.toggleSkellyRequiem(skelly);
    recordPops(sim, 0, interval + 1);
    const skel = liveSkeletons(sim, 0).find((s) => s.sourceSlot === 'e');
    assert.ok(skel, 'Popped');
    assert.equal(skel.revived, true);
    const x0 = skel.x;
    const z0 = skel.z;
    stepIdle(sim, 1);
    const moved = Math.hypot(skel.x - x0, skel.z - z0);
    assert.ok(
      Math.abs(moved - SKELETON_SPEED * REQUIEM_SKELETON_SPEED_MULT * dt) < 1e-9,
      `Requiem-boosted (${(moved / dt).toFixed(2)}/s)`,
    );
    const shot = sim.spawnStandardAttack(enemy);
    shot.x = skel.x;
    shot.z = skel.z - 1;
    shot.vx = 0;
    shot.vz = 6;
    shot.homingPhase = undefined;
    const events = stepIdle(sim, 60, () => !skel.active);
    assert.equal(skel.active, false, 'Killed');
    assert.equal(eventsOfType(events, 'skeleton_death').length, 0, 'No first-life death');
    assert.ok(eventsOfType(events, 'heaven_ascension').length >= 1, 'Straight to heaven');
    assert.equal(teamSkulls(sim, 0).length, 0, 'No skull');
  }
  report.push('boosted, E-credited, no skull');

  // 16c. The pool's cap: never more than SKELETON_MAX_PER_TEAM alive
  {
    const { sim, skelly } = popRig(0);
    sim.toggleSkellyRequiem(skelly);
    let most = 0;
    const startTick = sim.getState().tick;
    let pops = 0;
    for (let i = 0; i < 4000 && sim.getState().tick - startTick < interval * (SKELETON_MAX_PER_TEAM + 4); i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      pops += popsIn(sim.drainEvents(), 0).length;
      most = Math.max(most, liveSkeletons(sim, 0).length);
    }
    assert.ok(pops >= SKELETON_MAX_PER_TEAM + 3, `Popped past the cap (${pops})`);
    assert.ok(most <= SKELETON_MAX_PER_TEAM, `Never more than ${SKELETON_MAX_PER_TEAM} alive (${most})`);
    report.push(`${pops} pops, at most ${most} alive`);
  }
  {
    // A full pool: the pop takes a slot like any Skeleton (the oldest makes room), never one more
    const { sim, skelly } = popRig(0);
    const parked = Array.from({ length: SKELETON_MAX_PER_TEAM }, (_, k) =>
      privates(sim).spawnSkeleton(0, -4 + k * 0.9, P1_BASELINE_Z - 0.5, 'q', false, 0),
    );
    const oldestId = parked[0].id;
    assert.equal(liveSkeletons(sim, 0).length, SKELETON_MAX_PER_TEAM, 'Pool full');
    sim.toggleSkellyRequiem(skelly);
    const pops = recordPops(sim, 0, interval + 1);
    assert.equal(pops.length, 1, 'It still pops');
    const live = liveSkeletons(sim, 0);
    assert.equal(live.length, SKELETON_MAX_PER_TEAM, `Still ${SKELETON_MAX_PER_TEAM}: it counts toward the cap`);
    assert.equal(live.filter((s) => s.sourceSlot === 'e').length, 1, 'The popped one is in');
    assert.equal(live.some((s) => s.id === oldestId), false, 'The oldest made room');
    report.push(`full pool: pop recycles the oldest (${live.length} alive)`);
  }

  // 16d. OFF: its linger (REQUIEM_QW_UNLOCK_SEC, while his arms come down) runs the clock on, then no more
  //      pops. Flicking it: his one countdown keeps its progress and never starts ready
  /** Requiem's linger after it ends: the live ticks his arms are still coming down (skellyHandsLockTimer), and its pops */
  const lingerTicks = (sim: Sim, skelly: Fighter): { linger: number; popped: number } => {
    const start = sim.getState().tick;
    const events = stepIdle(sim, 240, () => skelly.skellyHandsLockTimer <= 0);
    assert.equal(skelly.skellyHandsLockTimer, 0, 'The linger runs out');
    const ticks = sim.getState().tick - start - 1;
    assert.ok(Math.abs(ticks * dt - REQUIEM_QW_UNLOCK_SEC) <= dt + 1e-9, `Lingering REQUIEM_QW_UNLOCK_SEC (${ticks} ticks)`);
    return { linger: ticks, popped: popsIn(events, 0).length };
  };
  /** Ticks left to the next pop once the clock has run `head` ticks from a full beat */
  const beatLeft = (head: number): number => interval - (head % interval);
  {
    const { sim, skelly } = popRig(0);
    sim.toggleSkellyRequiem(skelly);
    recordPops(sim, 0, interval * 2);
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, false);
    const { linger, popped } = lingerTicks(sim, skelly);
    assert.equal(popped, Math.floor(linger / interval), 'On the beat through its linger');
    assert.equal(recordPops(sim, 0, interval * 4).length, 0, 'OFF, its linger over: no pops');
    assert.ok(
      Math.abs(skelly.skellyRequiemPopTimer - beatLeft(linger) * dt) < 1e-9,
      'A full beat after its last pop, less the linger, held there',
    );
    assert.equal(skelly.skellyRequiemSpawner, null, 'No spawner bound once it is over');
  }
  {
    const { sim, skelly } = popRig(0);
    const part = 18;
    sim.toggleSkellyRequiem(skelly);
    assert.equal(recordPops(sim, 0, part).length, 0);
    sim.toggleSkellyRequiem(skelly);
    const { linger, popped } = lingerTicks(sim, skelly);
    assert.equal(popped, Math.floor((part + linger) / interval), 'On the beat through its linger: only if it comes due');
    stepIdle(sim, 120, () => skelly.ultCooldown <= 0);
    assert.equal(recordPops(sim, 0, 30).length, 0, 'No pops while OFF');
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, true, 'ON again');
    const on = sim.getState().tick;
    const pops = recordPops(sim, 0, interval);
    assert.equal(pops.length, 1, 'One pop');
    const left = beatLeft(part + linger);
    assert.equal(pops[0].tick - on, left, `The beat kept its progress: ${left} ticks left, never ready at the toggle`);
  }
  {
    // A wall broken mid-beat leaves nothing (no skull) and his one clock holds; the next wall carries it on
    const { sim, skelly, wall } = popRig(0);
    sim.toggleSkellyRequiem(skelly);
    recordPops(sim, 0, 20);
    const held = skelly.skellyRequiemPopTimer;
    r3(sim).hitBoneWall(wall, 999);
    assert.equal(wall.active, false, 'Broken mid-beat');
    stepIdle(sim, 60, () => sim.getState().hitstopTimer <= 0);
    stepIdle(sim, 1);
    assert.equal(skelly.skellyRequiemSpawner, null, 'Nothing bound');
    assert.equal(skelly.skellyRequiemPopTimer, held, 'His clock held where it was');
    assert.equal(teamSkulls(sim, 0).length, 0, 'No Skull Marker off the spawner going');
    assert.equal(sim.summonBoneWall(skelly), true);
    const fresh = teamWall(sim, 0);
    assert.ok(fresh);
    fresh.maxDuration = 999;
    const at = sim.getState().tick;
    const pops = recordPops(sim, 0, interval + 1);
    assert.equal(pops.length, 1);
    assert.equal(pops[0].tick - at, interval - 20, 'The next wall: the rest of the beat (never reset, never ready)');
    assert.ok(pops[0].x < fresh.x, 'Left first');
  }
  {
    // Round reset: nothing carried
    const { sim, skelly } = popRig(0);
    sim.toggleSkellyRequiem(skelly);
    recordPops(sim, 0, interval * 3 + 10);
    sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    const st = sim.getState();
    const again = sim.getFighterById(0);
    assert.ok(st.boneWalls.every((w) => !w.active));
    assert.equal(again.skellyRequiemPopTimer, REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC, 'A full beat again');
    assert.equal(again.skellyRequiemPopSide, -1, 'His left first again');
    assert.equal(again.skellyRequiemSpawner, null);
    assert.equal(st.skeletons.filter((s) => s.active).length, 0);
  }
  report.push('linger then OFF stops, anti-flick kept progress, wall break holds the clock, round reset');

  // 16e. A standing wall is something to raise: no empty sting, HUD 'reviving'
  {
    const { sim, skelly } = popRig(0);
    sim.toggleSkellyRequiem(skelly);
    const events = sim.drainEvents();
    assert.equal(
      events.some((e) => e.type === 'skill' && e.skillId === 'skelly_requiem_empty'),
      false,
      'No empty sting with a wall up',
    );
    stepIdle(sim, 1);
    assert.equal(sim.getState().fightersHud[0].skellyRequiemState, 'reviving');
    const bare = skellyRig('cat');
    bare.sim.toggleSkellyRequiem(bare.skelly);
    assert.ok(
      bare.sim.drainEvents().some((e) => e.type === 'skill' && e.skillId === 'skelly_requiem_empty'),
      'Empty sting without',
    );
  }
  return report.join('; ');
}

/**
 * 17. Divine Aegis vs skeletons: any live enemy skeleton touching a raised Aegis goes to heaven (no
 *     skull, no damage, its slot freed), Q / W and Requiem-raised alike.
 */
function verifyAegisSkeletonAscension(): string {
  const report: string[] = [];
  const cases: Array<[SkeletonSourceSlot, boolean]> = [
    ['q', false],
    ['w', false],
    ['e', true],
  ];
  for (const [slot, revived] of cases) {
    const { sim, enemy: gk } = skellyRig('gods_knight');
    sim.spawnDivineAegis(gk);
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(1, 'divine_aegis');
    assert.ok(aegis);
    const skel = privates(sim).spawnSkeleton(0, 0, gk.z + 2.6, slot, revived, 0);
    const hp = gk.hp;
    const events = stepIdle(sim, 120, () => !skel.active);
    assert.equal(skel.active, false, `${slot}: gone at the shield`);
    assert.equal(eventsOfType(events, 'heaven_ascension').length, 1, `${slot}: to heaven`);
    assert.equal(eventsOfType(events, 'skeleton_death').length, 0, `${slot}: no death`);
    assert.equal(teamSkulls(sim, 0).length, 0, `${slot}: no skull`);
    assert.equal(gk.hp, hp, `${slot}: no damage`);
    assert.equal(skel.frontSlot, null, `${slot}: slot freed`);
    assert.equal(skel.latched, false);
  }
  report.push('q/w/e skeletons at the Aegis -> heaven');
  {
    // Latched on him when it goes up: sent off, its slot freed for the next
    const { sim, enemy: gk } = skellyRig('gods_knight');
    const skel = privates(sim).spawnSkeleton(0, 0, gk.z + 3, 'q', false, 0);
    stepIdle(sim, 120, () => skel.latched);
    assert.equal(skel.latched, true);
    sim.spawnDivineAegis(gk);
    const events = stepIdle(sim, 5, () => !skel.active);
    assert.equal(skel.active, false);
    assert.equal(eventsOfType(events, 'heaven_ascension').length, 1);
    assert.equal(teamSkulls(sim, 0).length, 0);
    assert.equal(skel.frontSlot, null, 'Slot freed');
  }
  report.push('latched -> heaven, slot freed');
  return report.join('; ');
}

/**
 * 18. Skeletons vs Mr. Eyeball (Witch's Winion): a skeleton reaching one (the Witch out of its reach) no
 *     longer dies on contact: it latches on with the fighter's latch, slot, windup and cadence, each swing
 *     SKELETON_DAMAGE off it and counted toward SKELETON_MAX_HITS. The Mr. Eyeball gone, it lets go with
 *     its hits kept: a Q / W one marches on and latches on again, a Requiem one chases. A Mr. Eyeball's
 *     eyeball still kills a skeleton.
 */
function verifySkeletonMrEyeballLatch(): string {
  const report: string[] = [];
  const dt = SIMULATION_STEP_SEC;
  const removals = (events: readonly SimEvent[]) =>
    events.filter((e) => e.type === 'heaven_ascension' || e.type === 'skeleton_death');
  /** Witch (team 1, x 0) with one quiet Mr. Eyeball in front of her (its spit cleared) */
  const eyeRig = () => {
    const rig = skellyRig('witch');
    assert.equal(rig.sim.summonWinion(rig.enemy), true);
    const eye = rig.sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    assert.ok(eye);
    eye.attackTimer = 999;
    rig.sim.getState().projectiles.length = 0;
    rig.sim.drainEvents();
    return { ...rig, eye };
  };

  // 18a. Survives the contact and latches on (center slot, first-swing windup), the Witch untouched
  for (const slot of ['q', 'w'] as const) {
    const { sim, enemy: witch, eye } = eyeRig();
    eye.hp = SKELETON_MAX_HITS * SKELETON_DAMAGE + 1;
    const skel = privates(sim).spawnSkeleton(0, eye.x, eye.z + 3, slot, false, 0);
    const before = stepIdle(sim, 120, () => skel.latched);
    assert.equal(skel.active, true, `${slot}: survives reaching it`);
    assert.equal(removals(before).length, 0);
    assert.equal(skel.latched, true, `${slot}: latched`);
    assert.equal(skel.latchTargetId, eye.id, `${slot}: on the Mr. Eyeball`);
    assert.equal(skel.frontSlot, 'center');
    assert.equal(skel.swingTimer, SKELETON_FIRST_SWING_SEC, `${slot}: first-swing windup`);
    const witchHp = witch.hp;
    // Swings on the cadence, SKELETON_DAMAGE each, counted toward its max hits
    const swings: number[] = [];
    const hp0 = eye.hp;
    stepIdle(sim, 240, () => {
      if (skel.hitCount > swings.length) swings.push(sim.getState().tick);
      return !skel.active;
    });
    assert.equal(swings.length, SKELETON_MAX_HITS, `${slot}: ${SKELETON_MAX_HITS} swings landed`);
    for (let i = 1; i < swings.length; i++) {
      assert.ok(Math.abs(swings[i] - swings[i - 1] - SKELETON_SWING_SEC / dt) <= 1, 'Swing cadence follows SKELETON_SWING_SEC');
    }
    assert.equal(hp0 - eye.hp, SKELETON_MAX_HITS * SKELETON_DAMAGE, `${slot}: ${SKELETON_DAMAGE} a swing`);
    assert.equal(eye.active, true, `${slot}: the tough Mr. Eyeball outlasts it`);
    assert.equal(skel.active, false, `${slot}: crumbled on its last hit`);
    assert.equal(witch.hp, witchHp, `${slot}: the Witch untouched`);
  }
  report.push(`q/w latch on Mr. Eyeball, ${SKELETON_MAX_HITS} swings @${SKELETON_SWING_SEC}s, ${SKELETON_DAMAGE} dmg each`);

  // 18b. It kills it: lets go with the hit kept, marches on, latches on the Witch, crumbles on her
  {
    const { sim, enemy: witch, eye } = eyeRig();
    const skel = privates(sim).spawnSkeleton(0, eye.x, eye.z + 3, 'q', false, 0);
    stepIdle(sim, 120, () => skel.latched);
    const kill = stepIdle(sim, 60, () => !eye.active);
    assert.equal(eye.active, false, 'Killed');
    const death = eventsOfType(kill, 'winion_death');
    assert.equal(death.length, 1);
    assert.equal(death[0].expired ?? false, false, 'Killed, not expired');
    stepIdle(sim, 1);
    assert.equal(skel.active, true, 'Still up');
    assert.equal(skel.latched, false, 'Let go');
    assert.equal(skel.latchTargetId, 0);
    assert.equal(skel.frontSlot, null, 'Slot freed');
    assert.equal(skel.hitCount, 1, 'Hit kept');
    assert.ok(skel.dirZ < 0, 'Marching on');
    const hp = witch.hp;
    stepIdle(sim, 240, () => skel.latched && skel.latchTargetId === 0);
    assert.equal(skel.latched, true, 'Latched on the Witch');
    assert.equal(skel.latchTargetId, 0);
    assert.equal(skel.hitCount, 1);
    stepIdle(sim, 120, () => !skel.active);
    assert.equal(hp - witch.hp, (SKELETON_MAX_HITS - 1) * SKELETON_DAMAGE, 'Only its remaining swings hit Witch');
    assert.equal(skel.active, false, 'Crumbled at the hit cap');
  }
  report.push('kill -> let go (hit kept) -> re-latch on Witch');

  // 18c. A Requiem hunter: the Mr. Eyeball gone, it chases its target
  {
    const { sim, enemy: witch, eye } = eyeRig();
    const skel = privates(sim).spawnSkeleton(0, eye.x, eye.z + 1.2, 'e', true, 0);
    stepIdle(sim, 60, () => skel.latched);
    assert.equal(skel.latchTargetId, eye.id, 'Hunter latched on the Mr. Eyeball');
    stepIdle(sim, 60, () => !eye.active);
    assert.equal(eye.active, false);
    // She steps aside: the hunter goes after her, not down its lane
    witch.x = -PLAYER_MAX_X;
    stepIdle(sim, 1);
    let gap = Math.hypot(witch.x - skel.x, witch.z - skel.z);
    let closing = true;
    stepIdle(sim, 120, () => {
      const next = Math.hypot(witch.x - skel.x, witch.z - skel.z);
      if (!skel.latched && next >= gap - 1e-9) closing = false;
      gap = next;
      return skel.latched || !skel.active;
    });
    assert.equal(closing, true, 'Chases her');
    assert.equal(skel.latched, true, 'and latches on her');
    assert.equal(skel.latchTargetId, 0);
  }
  report.push('hunter chases after');

  // 18d. Slots are per target: hacking at a Mr. Eyeball takes none of the Witch's
  {
    const { sim, enemy: witch, eye } = eyeRig();
    eye.hp = 99;
    eye.x = -2;
    witch.x = 2;
    const onEye = privates(sim).spawnSkeleton(0, eye.x, eye.z + 1.2, 'q', false, 0);
    const onWitch = privates(sim).spawnSkeleton(0, witch.x, witch.z + 2, 'q', false, 0);
    stepIdle(sim, 120, () => onEye.latched && onWitch.latched);
    assert.equal(onEye.latchTargetId, eye.id);
    assert.equal(onWitch.latchTargetId, 0);
    assert.equal(onEye.frontSlot, 'center', 'Center on the Mr. Eyeball');
    assert.equal(onWitch.frontSlot, 'center', 'Center on the Witch too');
  }

  // 18e. Mr. Eyeball's eyeball still kills a skeleton (first life: a skull)
  {
    const rig = skellyRig('witch');
    assert.equal(rig.sim.summonWinion(rig.enemy), true);
    const eye = rig.sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    assert.ok(eye);
    assert.ok(rig.sim.getState().projectiles.some((p) => p.ownerTeam === 1), 'It spat');
    const skel = privates(rig.sim).spawnSkeleton(0, eye.x, eye.z + 3, 'q', false, 0);
    const events = stepIdle(rig.sim, 120, () => !skel.active);
    assert.equal(skel.active, false, 'The eyeball kills it');
    assert.equal(skel.latched, false, 'Before it ever latched');
    assert.equal(eventsOfType(events, 'skeleton_death').length, 1);
    assert.equal(teamSkulls(rig.sim, 0).length, 1, 'First life: a skull');
    assert.equal(eye.active, true, 'Mr. Eyeball untouched');
  }
  report.push('eyeball still kills');
  return report.join('; ');
}

/**
 * 19. Requiem AI: it goes on only when it pays (3+ skulls ready to raise, or a wall of his standing in
 *     his lane with time left to pop and REQUIEM_WALL_MIN_SKULLS ready to raise), never for one or two expiring skulls, and goes off once nothing
 *     is left for it (no skull, no wall of his: his skeletons alone never keep it on).
 */
function verifyRequiemAiPayoff(): string {
  const wall = (over: Partial<BoneWall> = {}): BoneWall => ({
    id: 1,
    active: true,
    ownerTeam: 0,
    x: 0,
    z: boneWallLineZ(0),
    halfWidth: 1.25,
    halfDepth: 0.34,
    hitsLeft: BONE_WALL_MAX_HITS,
    maxHits: BONE_WALL_MAX_HITS,
    wallBroken: false,
    age: 0,
    maxDuration: 3,
    hitFlashTimer: 0,
    hellfireBurnTimer: 0,
    hellfireBurnTickTimer: 0,
    hellfireIgnited: false,
    hellfireContactTick: -1,
    inkStacks: 0,
    sunrayStacks: 0,
    ...over,
  });
  // One or two expiring skulls, no wall: never
  for (const n of [1, 2]) {
    assert.equal(requiemWorthStarting(n, false, 100, null, 8, 0.2, 0, n), false, `${n} expiring skull(s): no Requiem`);
    assert.equal(requiemWorthStarting(n, true, 100, null, 8, 0.2, 0, n), false, `${n} skull(s) with hunters out: no Requiem`);
    assert.equal(requiemWorthStarting(n, false, 3, null, 8, Infinity, 0, n), false, `${n} skull(s) at the buzzer: no Requiem`);
  }
  // Three ready to raise, about to time out: yes; three on the field but one still burying: not yet
  assert.equal(requiemWorthStarting(3, false, 100, null, 8, 0.2, 0, 3), true, '3 expiring skulls: Requiem');
  assert.equal(requiemWorthStarting(3, false, 100, null, 8, 0.2, 0, 2), false, 'Only 2 ready: not yet');
  // A wall of his in his lane with pops left pays once enough skulls lie ready beside it, never with one too few
  // (one still burying counts for nothing); out of its lane, about to fall or broken, not
  const few = REQUIEM_WALL_MIN_SKULLS;
  // Never with nothing to raise, however fresh the wall: it goes down on its first hit, the hands stay tied
  assert.equal(wallPaysRequiem(wall(), 0, 0), false, 'A fresh wall, 0 skulls: it does not pay');
  assert.equal(requiemWorthStarting(0, false, 100, wall(), 8, Infinity, 0, 0), false, 'A fresh wall, 0 skulls: no Requiem');
  assert.equal(requiemWorthStarting(0, true, 3, wall(), 1, Infinity, 0, 0), false, 'Hunters out, at the buzzer: still none');
  assert.equal(requiemWallFirst(0, false, 100, null, 0, 8, Infinity, 0, 0), false, 'Nor a wall raised to call it behind');
  assert.ok(few >= 1, 'So at least one skull');
  for (let n = few; n <= SKULL_MAX_PER_TEAM; n++) {
    assert.equal(wallPaysRequiem(wall(), 0, n), true, `A fresh wall, ${n} ready: it pays`);
    assert.equal(requiemWorthStarting(n, false, 100, wall(), 8, Infinity, 0, n), true, `A fresh wall, ${n} ready: Requiem`);
  }
  assert.equal(wallPaysRequiem(null, 0, few), false, 'No wall: nothing to pay');
  assert.equal(requiemWorthStarting(few, false, 100, wall(), 8, Infinity, 0, few), true, 'A fresh wall and a ready skull pay');
  assert.equal(requiemWorthStarting(few - 1, false, 100, wall(), 8, Infinity, 0, few - 1), false, 'A fresh wall alone does not');
  assert.equal(requiemWorthStarting(few, false, 100, wall(), 8, Infinity, 0, few - 1), false, 'Nor with the skull still burying');
  assert.equal(requiemWorthStarting(few, false, 100, wall(), 8, Infinity, 2, few), false, 'Not out of its lane');
  assert.equal(requiemWorthStarting(few, false, 100, wall({ age: 2.5 }), 8, Infinity, 0, few), false, 'Not with one pop left');
  assert.equal(requiemWorthStarting(few, false, 100, wall({ hitsLeft: 0 }), 8, Infinity, 0, few), false, 'Not a broken wall');
  // Full buried army (REQUIEM_ARMY_SKULLS, capped at SKULL_MAX_PER_TEAM) triggers Requiem even without a
  // wall; fewer buried skulls or still-burying skulls wait unless expiring/late
  assert.equal(REQUIEM_ARMY_SKULLS, 8, 'Requiem army threshold is 8 under the 10-skull cap');
  assert.equal(
    requiemWorthStarting(REQUIEM_ARMY_SKULLS, false, 100, null, REQUIEM_ARMY_SKULLS, Infinity, 0, REQUIEM_ARMY_SKULLS),
    true,
    'Full buried army without a wall triggers Requiem',
  );
  assert.equal(
    requiemWorthStarting(REQUIEM_ARMY_SKULLS, false, 100, null, REQUIEM_ARMY_SKULLS, Infinity, 0, REQUIEM_ARMY_SKULLS - 1),
    false,
    'Full skull count with one still burying waits when no hurry',
  );
  assert.equal(
    requiemWorthStarting(REQUIEM_ARMY_SKULLS - 1, false, 100, null, REQUIEM_ARMY_SKULLS, Infinity, 0, REQUIEM_ARMY_SKULLS - 1),
    false,
    'Below full army, no wall, no hurry: wait',
  );
  assert.equal(
    requiemWorthStarting(REQUIEM_LOW_HP_ARMY, false, 100, null, REQUIEM_LOW_HP_ARMY, Infinity, 0, REQUIEM_LOW_HP_ARMY),
    true,
    'Low-HP full buried army without a wall triggers Requiem',
  );
  // Kept on while it pays (a skull to raise, his wall standing), off once neither is: it takes no skeleton
  // count, so his skeletons alone never keep it on (suite 24 plays that out with skeletons of his out)
  assert.equal(requiemWorthKeeping(0, false), false, 'Nothing left: off');
  assert.equal(requiemWorthKeeping(0), false, 'Nothing left, no wall given: off');
  assert.equal(requiemWorthKeeping(0, true), true, 'Wall still up: on');
  assert.equal(requiemWorthKeeping(1, false), true, 'A skull left: on');
  assert.equal(requiemWorthKeeping(1, true), true, 'A skull and the wall: on');
  // In the AI itself: one skull about to time out never turns it on (dodging and Q / W go on)
  {
    const { sim, skelly } = skellyRig('cat');
    const sk = r3(sim).spawnSkullMarker(0, 1, 2);
    assert.ok(sk);
    stepIdle(sim, Math.round(SKULL_TRANSITION_SEC / SIMULATION_STEP_SEC) + 2);
    sk.lifeTimer = 0.4;
    skelly.ultCooldown = 0;
    const input = computeHeuristicAiInput(sim.getState(), 0, SIMULATION_STEP_SEC, 'sweaty');
    assert.equal(input.ult, false, 'No Requiem for one expiring skull');
  }
  // ...nor does a fresh wall with nothing to raise, at any level, scripted or trained; a buried skull beside it does
  for (const difficulty of ['chill', 'normal', 'sweaty', 'perfect'] as const) {
    for (const ai of [computeHeuristicAiInput, computeAiInput]) {
      for (const ready of [0, REQUIEM_WALL_MIN_SKULLS]) {
        const { sim, skelly } = skellyRig('cat');
        for (let k = 0; k < ready; k++) r3(sim).spawnSkullMarker(0, k, 2);
        stepIdle(sim, Math.round(SKULL_TRANSITION_SEC / SIMULATION_STEP_SEC) + 2);
        skelly.ultCooldown = 0;
        skelly.wCooldown = 0;
        assert.ok(sim.summonBoneWall(skelly));
        let pressed = false;
        for (let i = 0; i < 60 && !pressed; i++) {
          pressed = ai(sim.getState(), 0, SIMULATION_STEP_SEC, difficulty).ult;
          stepIdle(sim, 1);
        }
        assert.equal(pressed, ready > 0, `${ai.name} ${difficulty}: a fresh wall and ${ready} skull(s)`);
      }
    }
  }
  // ...not even for a network that wants E whatever it sees; with no skull down, or one still burying, it stays off
  const eager = netFromFlat(new Float32Array(policyParameterCount(OBS_SIZE, POLICY_HIDDEN, POLICY_OUTPUTS)), OBS_SIZE, POLICY_HIDDEN, POLICY_OUTPUTS, true);
  eager.b2[OUT_ULT] = 10;
  for (const skull of ['none', 'burying', 'buried'] as const) {
    const { sim, skelly } = skellyRig('cat');
    if (skull !== 'none') r3(sim).spawnSkullMarker(0, 1, 2);
    if (skull === 'buried') stepIdle(sim, Math.round(SKULL_TRANSITION_SEC / SIMULATION_STEP_SEC) + 2);
    skelly.ultCooldown = 0;
    skelly.wCooldown = 0;
    assert.ok(sim.summonBoneWall(skelly));
    assert.equal(runPolicy(sim.getState(), 0, eager, null).ult, skull === 'buried', `An eager network, a fresh wall, skull: ${skull}`);
  }
  return 'payoff: 3+ ready skulls or a wall in lane; 1-2 expiring never; off when no skull or wall is left (his skeletons alone never keep it on)';
}

// =====================================================================================
// Skelly Belly round 4: skeletons latch onto an enemy Bone Wall (mirror matches), the warrior first
// on every engage with nearest-then-id ties among guards, and a first-life crumble leaving a skull
// =====================================================================================

/**
 * Skelly Belly mirror: team 1's Bone Wall at `wallX` on its line (z = boneWallLineZ(1), in its own half),
 * built to last. Team 0's skeletons are spawned 2.2 in front of it (wall.z + 2.2), coming at its face.
 */
function mirrorWallRig(wallX = 0): { sim: Sim; skelly: Fighter; foe: Fighter; wall: BoneWall } {
  const sim = new GameSimulation(['skelly_belly', 'skelly_belly']);
  sim.reset(['skelly_belly', 'skelly_belly'], 'playing', 'classic');
  const skelly = sim.getFighterById(0);
  const foe = sim.getFighterById(1);
  skelly.x = 0;
  skelly.z = P1_BASELINE_Z;
  foe.x = wallX;
  foe.z = P2_BASELINE_Z;
  assert.equal(sim.summonBoneWall(foe), true);
  const wall = teamWall(sim, 1);
  assert.ok(wall);
  assert.equal(wall.z, boneWallLineZ(1), 'Team 1 wall on its line, in its own half');
  wall.maxDuration = 99;
  foe.x = 0;
  sim.drainEvents();
  return { sim, skelly, foe, wall };
}

const skeletonRemovals = (events: readonly SimEvent[]) =>
  events.filter((e) => e.type === 'heaven_ascension' || e.type === 'skeleton_death');

/** Steps until the hitstop of the last hit has run out, so the steps that follow are all live */
const waitOutHitstop = (sim: Sim) => stepIdle(sim, 60, () => sim.getState().hitstopTimer <= 0);

/**
 * 20. Skeletons vs an enemy Bone Wall (mirror match): no longer killed by the bones. In reach (nothing
 *     higher-priority in reach) one latches on with the usual latch, slot, windup and cadence, and each
 *     swing takes SKELETON_DAMAGE off the wall like any hit (Ink-amplified), counted to its max hits; a
 *     lethal swing is the wall's normal break (its Skeleton(s), its statuses cleared). Broken or expired
 *     under it, it lets go with its hits kept: Q / W march on and latch on again, a hunter chases. The
 *     wall never lets one through (a fourth waits at the bones for a slot); Mr. Eyeball's eyeballs still
 *     kill skeletons.
 */
function verifySkeletonBoneWallLatch(): string {
  const report: string[] = [];
  const centerSlotZ = (wall: BoneWall) => wall.z + wall.halfDepth + 0.22 + SKELETON_FRONT_DEPTH - FIGHTER_RADIUS;

  // 20a. Survives the bones, latches on (center slot, first-swing windup), hacks at it on the cadence (1 hit/swing)
  for (const slot of ['q', 'w'] as const) {
    const { sim, wall } = mirrorWallRig();
    const testWallHits = 5;
    wall.hitsLeft = testWallHits;
    wall.maxHits = testWallHits;
    const skel = privates(sim).spawnSkeleton(0, 0, wall.z + 2.2, slot, false, 0);
    const approach = stepIdle(sim, 120, () => skel.latched);
    assert.equal(skel.active, true, `${slot}: survives reaching the bones`);
    assert.equal(skeletonRemovals(approach).length, 0, `${slot}: no death, no heaven`);
    assert.equal(skel.latched, true, `${slot}: latched`);
    assert.equal(skel.latchTargetId, wall.id, `${slot}: on the Bone Wall`);
    assert.equal(skel.frontSlot, 'center');
    assert.equal(skel.swingTimer, SKELETON_FIRST_SWING_SEC, `${slot}: first-swing windup`);
    assert.equal(wall.hitsLeft, testWallHits, `${slot}: touching it costs the wall nothing`);
    assert.equal(eventsOfType(approach, 'bone_wall_hit').length, 0);
    const swings: number[] = [];
    const hitsAt: number[] = [];
    let inFront = true;
    stepIdle(sim, 240, () => {
      if (skel.active && skel.z <= wall.z + wall.halfDepth) inFront = false;
      if (skel.hitCount > swings.length) {
        swings.push(sim.getState().tick);
        hitsAt.push(wall.hitsLeft);
      }
      return !skel.active;
    });
    assert.equal(inFront, true, `${slot}: held its slot in front of the bones`);
    assert.equal(swings.length, SKELETON_MAX_HITS, `${slot}: ${SKELETON_MAX_HITS} swings`);
    assert.deepEqual(
      hitsAt,
      Array.from({ length: SKELETON_MAX_HITS }, (_, k) => testWallHits - (k + 1)),
      `${slot}: 1 hit off the wall per swing`,
    );
    assert.ok(Math.abs(swings[1] - swings[0] - SKELETON_SWING_SEC / SIMULATION_STEP_SEC) <= 1, `${slot}: a swing every ${SKELETON_SWING_SEC}s`);
    assert.equal(wall.active, true, `${slot}: the wall outlasts it`);
  }
  {
    // Its slot: against the face of the bones, facing them
    const { sim, wall } = mirrorWallRig();
    const skel = privates(sim).spawnSkeleton(0, 0, wall.z + 2.2, 'q', false, 0);
    stepIdle(sim, 120, () => skel.latched);
    stepIdle(sim, 6);
    // (a latched skeleton settles within 0.035 of its slot, as on a fighter)
    assert.ok(Math.abs(skel.z - centerSlotZ(wall)) <= 0.035 + 1e-9, `Center slot at the bones (z ${skel.z.toFixed(3)})`);
    assert.ok(Math.abs(skel.x - wall.x) <= 0.035 + 1e-9);
    assert.equal(skel.dirX, 0);
    assert.equal(skel.dirZ, -1, 'Facing the bones');
  }
  report.push(`q/w survive, latch (center, ${SKELETON_FIRST_SWING_SEC}s windup), ${SKELETON_MAX_HITS}x1 hit @${SKELETON_SWING_SEC}s`);

  // 20b. Even with Ink stacks on a multi-hit wall, each swing still removes exactly 1 hit
  {
    const { sim, wall } = mirrorWallRig();
    const testWallHits = 5;
    wall.hitsLeft = testWallHits;
    wall.maxHits = testWallHits;
    wall.inkStacks = 2;
    const skel = privates(sim).spawnSkeleton(0, 0, wall.z + 2.2, 'q', false, 0);
    const events = stepIdle(sim, 120, () => skel.hitCount >= 1);
    assert.equal(wall.hitsLeft, testWallHits - 1, 'Hit-based wall: 1 hit per swing regardless of Ink');
    assert.equal(eventsOfType(events, 'bone_wall_hit')[0]?.hitsLeft, testWallHits - 1);
  }

  // 20c. A lethal swing: the normal break (its Skeleton(s), statuses cleared); it lets go, hit kept,
  //      marches on, latches on the warrior and crumbles there on its last hit
  {
    const { sim, foe, wall } = mirrorWallRig();
    wall.hitsLeft = 1;
    wall.inkStacks = 3;
    const skel = privates(sim).spawnSkeleton(0, 0, wall.z + 2.2, 'q', false, 0);
    const events = stepIdle(sim, 120, () => !wall.active);
    assert.equal(wall.active, false, 'Its swing breaks the wall');
    const brk = eventsOfType(events, 'bone_wall_break');
    assert.equal(brk.length, 1);
    assert.equal(brk[0].expired, false, 'A normal break');
    assert.equal(
      sim.getState().skellyBounces.filter((b) => b.boneWall && b.team === 1).length,
      BONE_WALL_BREAK_SPAWN_SKELETONS,
      'Early break launches 1 Skeleton forward for its owner',
    );
    assert.equal(wall.inkStacks, 0, 'Its statuses cleared');
    assert.equal(skel.hitCount, 1);
    waitOutHitstop(sim);
    stepIdle(sim, 1);
    assert.equal(skel.active, true, 'Still up');
    assert.equal(skel.latched, false, 'Let go');
    assert.equal(skel.latchTargetId, 0);
    assert.equal(skel.frontSlot, null, 'Slot freed');
    assert.equal(skel.hitCount, 1, 'Hit kept');
    assert.ok(skel.dirZ < 0, 'Marching on');
    stepIdle(sim, 600, () => skel.latched || !skel.active);
    assert.equal(skel.latched, true, 'Latched on again, on the warrior');
    assert.equal(skel.latchTargetId, 0);
    assert.equal(skel.hitCount, 1, 'Its hit from the wall still counts');
    const hp = foe.hp;
    const last = stepIdle(sim, 120, () => !skel.active);
    assert.ok(foe.hp < hp, 'Its last hit on him');
    assert.equal(eventsOfType(last, 'skeleton_death').filter((e) => e.team === 0).length, 1, 'Crumbled, first life');
    report.push('lethal swing -> normal break, let go (hit kept), re-latched on the warrior');
  }

  // 20d. Expired under it: lets go, hit kept, marches on
  {
    const { sim, wall } = mirrorWallRig();
    wall.hitsLeft = 5;
    wall.maxHits = 5;
    const skel = privates(sim).spawnSkeleton(0, 0, wall.z + 2.2, 'w', false, 0);
    stepIdle(sim, 120, () => skel.hitCount >= 1);
    waitOutHitstop(sim);
    wall.maxDuration = wall.age + SIMULATION_STEP_SEC / 2;
    const events = stepIdle(sim, 2);
    const brk = eventsOfType(events, 'bone_wall_break');
    assert.equal(brk.length, 1);
    assert.equal(brk[0].expired, true, 'Expired');
    assert.equal(skel.active, true);
    assert.equal(skel.latched, false, 'Let go');
    assert.equal(skel.frontSlot, null);
    assert.equal(skel.hitCount, 1, 'Hit kept');
    const z0 = skel.z;
    stepIdle(sim, 3);
    assert.ok(skel.z < z0, 'Marching on');
  }

  // 20e. A Requiem hunter: the wall in its way is hacked at; once it is broken it chases its target
  {
    const { sim, foe, wall } = mirrorWallRig();
    const skel = privates(sim).spawnSkeleton(0, 0, wall.z + 2.2, 'e', true, 0);
    stepIdle(sim, 120, () => skel.latched);
    assert.equal(skel.latchTargetId, wall.id, 'The hunter latches on the wall in its way');
    r3(sim).hitBoneWall(wall, 999);
    assert.equal(wall.active, false);
    waitOutHitstop(sim);
    foe.x = -PLAYER_MAX_X;
    stepIdle(sim, 1);
    assert.equal(skel.latched, false, 'Let go');
    // (the wall's own Skeleton goes for Skelly Belly: its hits' hitstop frames move nobody, so only live ticks count)
    let gap = Math.hypot(foe.x - skel.x, foe.z - skel.z);
    let closing = true;
    let lastTick = sim.getState().tick;
    stepIdle(sim, 600, () => {
      const tick = sim.getState().tick;
      if (tick === lastTick) return false;
      lastTick = tick;
      const next = Math.hypot(foe.x - skel.x, foe.z - skel.z);
      if (!skel.latched && skel.active && next >= gap - 1e-9) closing = false;
      gap = next;
      return skel.latched || !skel.active;
    });
    assert.equal(closing, true, 'Chases him');
    assert.equal(skel.latched, true, 'and latches on him');
    assert.equal(skel.latchTargetId, 0);
  }
  report.push('expired -> let go; hunter chases after');

  // 20f. Three front slots on the wall; a fourth never walks through the bones, waits, takes a freed slot
  {
    const { sim, wall } = mirrorWallRig();
    wall.hitsLeft = 999;
    wall.maxHits = 999;
    const squad = [-0.4, -0.15, 0.15, 0.4].map((x, k) => privates(sim).spawnSkeleton(0, x, wall.z + 2.2 + k * 0.02, 'q', false, 0));
    stepIdle(sim, 120, () => squad.filter((s) => s.latched).length === 3);
    const latched = squad.filter((s) => s.latched);
    assert.equal(latched.length, 3, 'Three latch on');
    assert.ok(latched.every((s) => s.latchTargetId === wall.id));
    assert.deepEqual(latched.map((s) => s.frontSlot).sort(), ['center', 'left', 'right'], 'One per front slot');
    const waiter = squad.find((s) => !s.latched);
    assert.ok(waiter && waiter.active, 'The fourth is still up');
    let walkedThrough = false;
    let latchedEarly = false;
    stepIdle(sim, 240, () => {
      if (waiter.active && waiter.z <= wall.z + wall.halfDepth) walkedThrough = true;
      const freed = latched.some((s) => !s.active);
      if (waiter.latched && !freed) latchedEarly = true;
      return waiter.latched || !waiter.active;
    });
    assert.equal(walkedThrough, false, 'Never walked through the bones');
    assert.equal(latchedEarly, false, 'Waited for a slot');
    assert.equal(waiter.latched, true, 'Took a freed slot');
    assert.equal(waiter.latchTargetId, wall.id);
    report.push(`3 slots on the wall, a 4th waits at the bones and takes a freed one (${waiter.frontSlot})`);
  }

  // 20g. Mr. Eyeball's eyeballs still kill a skeleton
  {
    const rig = skellyRig('witch');
    assert.equal(rig.sim.summonWinion(rig.enemy), true);
    const eye = rig.sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    assert.ok(eye);
    const skel = privates(rig.sim).spawnSkeleton(0, eye.x, eye.z + 3, 'q', false, 0);
    const events = stepIdle(rig.sim, 120, () => !skel.active);
    assert.equal(skel.active, false, 'Killed by its eyeball');
    assert.equal(skel.latched, false, 'before it latched');
    assert.equal(eventsOfType(events, 'skeleton_death').length, 1);
    assert.equal(eye.active, true);
  }
  report.push('eyeball still kills');
  return report.join('; ');
}

/**
 * 21. Target priority on every engage (first engage and any re-latch): the enemy warrior in reach is
 *     chosen over any Mr. Eyeball or Bone Wall in reach, nearer or not. Among guards, the nearest by
 *     surface gap, an exact tie the lower (stable) entity id: never pool or iteration order.
 */
function verifySkeletonTargetPriority(): string {
  const report: string[] = [];
  /** Witch (team 1, x 0) with a quiet Mr. Eyeball and a Bone Wall of hers, both moved where the test needs them */
  const guardsRig = () => {
    const rig = skellyRig('witch');
    const witch = rig.enemy;
    assert.equal(rig.sim.summonWinion(witch), true);
    const eye = rig.sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    assert.ok(eye);
    eye.attackTimer = 999;
    eye.hp = 99;
    assert.equal(rig.sim.summonBoneWall(witch), true);
    const wall = teamWall(rig.sim, 1);
    assert.ok(wall);
    wall.maxDuration = 99;
    wall.hitsLeft = 999;
    wall.maxHits = 999;
    rig.sim.getState().projectiles.length = 0;
    rig.sim.drainEvents();
    return { ...rig, witch, eye, wall };
  };

  // 21a. First engage: the Witch in reach beats a nearer Mr. Eyeball, and a nearer Bone Wall
  {
    const { sim, witch, eye, wall } = guardsRig();
    eye.x = 0.9;
    eye.z = witch.z + 0.6;
    wall.x = 99;
    const skel = privates(sim).spawnSkeleton(0, 0.5, witch.z + 0.8, 'q', false, 0);
    assert.ok(Math.hypot(eye.x - skel.x, eye.z - skel.z) - eye.radius < Math.hypot(witch.x - skel.x, witch.z - skel.z) - witch.radius, 'The Mr. Eyeball is nearer');
    stepIdle(sim, 1);
    assert.equal(skel.latched, true);
    assert.equal(skel.latchTargetId, 0, 'The warrior first, over a nearer Mr. Eyeball');
  }
  {
    const { sim, witch, eye, wall } = guardsRig();
    eye.x = 99;
    wall.x = 1.3;
    wall.z = witch.z + 0.5;
    const skel = privates(sim).spawnSkeleton(0, 0.5, witch.z + 0.8, 'q', false, 0);
    stepIdle(sim, 1);
    assert.equal(skel.latched, true);
    assert.equal(skel.latchTargetId, 0, 'The warrior first, over a nearer Bone Wall');
  }
  report.push('first engage: warrior over a nearer eye / wall');

  // 21b. Re-latch: after a broken latch on her, and after the wall it hacked at breaks
  {
    const { sim, witch, eye, wall } = guardsRig();
    eye.x = 99;
    wall.x = 99;
    const skel = privates(sim).spawnSkeleton(0, 0, witch.z + 3, 'q', false, 0);
    stepIdle(sim, 120, () => skel.hitCount >= 1);
    waitOutHitstop(sim);
    witch.x = PLAYER_MAX_X;
    stepIdle(sim, 1);
    assert.equal(skel.latched, false, 'Shaken off');
    witch.x = skel.x - 0.5;
    eye.x = skel.x + 0.5;
    eye.z = skel.z;
    assert.ok(
      Math.hypot(eye.x - skel.x, eye.z - skel.z) - eye.radius < Math.hypot(witch.x - skel.x, witch.z - skel.z) - witch.radius,
    );
    stepIdle(sim, 1);
    assert.equal(skel.latched, true, 'Re-latched');
    assert.equal(skel.latchTargetId, 0, 'On her, over the nearer Mr. Eyeball');
  }
  {
    const { sim, witch, eye, wall } = guardsRig();
    eye.x = 99;
    wall.x = 0;
    wall.z = -1;
    witch.x = 3;
    const skel = privates(sim).spawnSkeleton(0, 0, 0.6, 'q', false, 0);
    stepIdle(sim, 120, () => skel.latched);
    assert.equal(skel.latchTargetId, wall.id, 'On the wall');
    r3(sim).hitBoneWall(wall, 9999);
    assert.equal(wall.active, false);
    waitOutHitstop(sim);
    stepIdle(sim, 1);
    assert.equal(skel.latched, false, 'Let go');
    witch.x = skel.x + 0.6;
    witch.z = skel.z - 0.5;
    eye.x = skel.x - 0.5;
    eye.z = skel.z - 0.2;
    stepIdle(sim, 1);
    assert.equal(skel.latched, true, 'Re-latched');
    assert.equal(skel.latchTargetId, 0, 'On her, over the nearer Mr. Eyeball');
  }
  report.push('re-latch: warrior over a nearer eye');

  // 21c. Among guards: the nearest wins, whichever is older
  for (const order of ['near-first', 'far-first'] as const) {
    const rig = skellyRig('witch');
    const witch = rig.enemy;
    assert.equal(rig.sim.summonWinion(witch), true);
    assert.equal(rig.sim.summonWinion(witch), true);
    const eyes = rig.sim.getState().winions.filter((w) => w.active && w.ownerTeam === 1).sort((a, b) => a.id - b.id);
    assert.equal(eyes.length, 2);
    for (const e of eyes) {
      e.attackTimer = 999;
      e.hp = 99;
    }
    rig.sim.getState().projectiles.length = 0;
    const [older, newer] = eyes;
    const near = order === 'near-first' ? older : newer;
    const far = order === 'near-first' ? newer : older;
    near.x = -0.6;
    near.z = 0;
    far.x = 0.7;
    far.z = 0;
    const skel = privates(rig.sim).spawnSkeleton(0, 0, 0, 'q', false, 0);
    stepIdle(rig.sim, 1);
    assert.equal(skel.latchTargetId, near.id, `${order}: the nearest Mr. Eyeball`);
  }
  // ...an exact tie (two walls mirrored about its lane): the lower entity id, whichever pool slot holds it
  {
    const sim = new GameSimulation(['skelly_belly', 'skelly_belly']);
    sim.reset(['skelly_belly', 'skelly_belly'], 'playing', 'classic');
    const foe = sim.getFighterById(1);
    foe.x = 0;
    assert.equal(sim.summonBoneWall(foe), true);
    const first = teamWall(sim, 1);
    assert.ok(first);
    assert.equal(sim.summonBoneWall(foe), true);
    const second = sim.getState().boneWalls.find((w) => w.active && w.ownerTeam === 1 && w !== first);
    assert.ok(second);
    // Free the first one's pool slot and raise another there: it holds the lower slot, but the newer id
    r3(sim).hitBoneWall(first, 9999);
    waitOutHitstop(sim);
    assert.equal(sim.summonBoneWall(foe), true);
    const third = sim.getState().boneWalls.find((w) => w.active && w.ownerTeam === 1 && w !== second);
    assert.ok(third);
    const pool = sim.getState().boneWalls;
    assert.ok(pool.indexOf(third) < pool.indexOf(second) && third.id > second.id, 'Lower pool slot, newer id');
    for (const w of [second, third]) {
      w.maxDuration = 99;
      w.hitsLeft = 999;
      w.maxHits = 999;
    }
    second.x = 1.4;
    third.x = -1.4;
    // Straight down the middle between them (no drift toward his lane)
    foe.x = 0;
    sim.drainEvents();
    const skel = privates(sim).spawnSkeleton(0, 0, second.z + 1.4, 'q', false, 0);
    stepIdle(sim, 60, () => skel.latched);
    assert.equal(skel.latched, true);
    assert.equal(skel.latchTargetId, second.id, 'Tied: the lower entity id, not the lower pool slot');
    // and swapped sides: still the lower id
    const again = new GameSimulation(['skelly_belly', 'skelly_belly']);
    again.reset(['skelly_belly', 'skelly_belly'], 'playing', 'classic');
    const foe2 = again.getFighterById(1);
    assert.equal(again.summonBoneWall(foe2), true);
    const a = teamWall(again, 1);
    assert.ok(a);
    assert.equal(again.summonBoneWall(foe2), true);
    const b = again.getState().boneWalls.find((w) => w.active && w.ownerTeam === 1 && w !== a);
    assert.ok(b);
    for (const w of [a, b]) {
      w.maxDuration = 99;
      w.hitsLeft = 999;
      w.maxHits = 999;
    }
    a.x = -1.4;
    b.x = 1.4;
    foe2.x = 0;
    const skel2 = privates(again).spawnSkeleton(0, 0, a.z + 1.4, 'q', false, 0);
    stepIdle(again, 60, () => skel2.latched);
    assert.equal(skel2.latchTargetId, Math.min(a.id, b.id), 'Swapped sides: still the lower id');
  }
  // ...and a Mr. Eyeball tied with a Bone Wall: the lower id, whichever kind it is
  for (const older of ['wall', 'eye'] as const) {
    const rig = skellyRig('witch');
    const witch = rig.enemy;
    if (older === 'wall') assert.equal(rig.sim.summonBoneWall(witch), true);
    assert.equal(rig.sim.summonWinion(witch), true);
    if (older === 'eye') assert.equal(rig.sim.summonBoneWall(witch), true);
    const eye = rig.sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    const wall = teamWall(rig.sim, 1);
    assert.ok(eye && wall);
    eye.attackTimer = 999;
    eye.hp = 99;
    wall.maxDuration = 99;
    rig.sim.getState().projectiles.length = 0;
    // Its gap to the wall's middle bone (0.1 past it) equals its gap to the Mr. Eyeball beside it
    wall.x = 0;
    const z0 = wall.z + 0.22 + wall.halfDepth + 0.1;
    eye.x = -(0.1 + eye.radius);
    eye.z = z0;
    const skel = privates(rig.sim).spawnSkeleton(0, 0, z0, 'q', false, 0);
    stepIdle(rig.sim, 1);
    assert.equal(skel.latched, true);
    const expected = older === 'wall' ? wall.id : eye.id;
    assert.equal(skel.latchTargetId, expected, `Tied, the ${older} older: the lower id`);
  }
  report.push('guards: nearest, then the lower id (pool order and kind ignored)');
  return report.join('; ');
}

/**
 * 22. A first-life Q skeleton crumbling on its last hit, on a warrior, a Mr. Eyeball or an enemy Bone
 *     Wall, leaves a Skull Marker bounced SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX back toward his
 *     side and up to SKULL_BOUNCE_LATERAL_SPREAD across (flying, then burying, revivable, capped and
 *     expiring like any; suites 23 and 27 for the bounce itself). A second-life one (revived from a skull, or popped by a Bone Wall under Requiem) still
 *     goes to heaven, as does a Bone Wall's W one (no skull whatever ends it: suite 26), one walking
 *     past the far baseline unlatched or one touching a Divine Aegis.
 */
function verifyFirstLifeCrumbleSkull(): string {
  const report: string[] = [];
  const dt = SIMULATION_STEP_SEC;
  /** Steps it through its last swing; returns the removal events (a crumble's skeleton_death is where it stood) */
  const crumble = (sim: Sim, skel: Skeleton) => {
    const events = stepIdle(sim, 600, () => !skel.active);
    assert.equal(skel.active, false, 'Gone');
    assert.equal(skel.hitCount, SKELETON_MAX_HITS, `After its ${SKELETON_MAX_HITS} hits`);
    return { gone: skeletonRemovals(events) };
  };
  const assertBounced = (sim: Sim, death: { x: number; z: number }, label: string) => {
    const skulls = teamSkulls(sim, 0);
    assert.equal(skulls.length, 1, `${label}: one Skull Marker`);
    assertCrumbleBounce(skulls[0], 0, death.x, death.z, label);
    return skulls[0];
  };

  // 22a. A Q one on a warrior: its skull bounces back toward his side, then the usual flight, bury,
  //      revive (or lifespan). A Bone Wall's W one there goes to heaven instead (no skull)
  for (const then of ['revive', 'expire'] as const) {
    const slot = 'q';
    const { sim, skelly, enemy } = skellyRig('cat');
    enemy.maxHp = 100000;
    enemy.hp = 100000;
    const skel = privates(sim).spawnSkeleton(0, 0, enemy.z + 3, slot, false, 0);
    const { gone } = crumble(sim, skel);
    assert.equal(gone.length, 1, `${slot}: removed once`);
    assert.equal(gone[0].type, 'skeleton_death', `${slot}: crumbles (no heaven on its first life)`);
    const sk = assertBounced(sim, gone[0], `${slot} on a warrior`);
    assert.equal(r3(sim).reviveClosestSkull(skelly), false, `${slot}: not revivable in the air`);
    // (its last hit's hitstop first: the flight and the bury only run on live ticks)
    waitOutHitstop(sim);
    stepIdle(sim, 240, () => sk.airTimer <= 0);
    assert.equal(sk.state, 'transitioning', `${slot}: landed, burying`);
    assert.equal(r3(sim).reviveClosestSkull(skelly), false, `${slot}: not revivable while it buries`);
    assert.equal(sk.lifeTimer, SKULL_LIFESPAN_SEC, `${slot}: its lifespan not started`);
    stepIdle(sim, Math.round(SKULL_TRANSITION_SEC / dt) + 1);
    assert.equal(sk.state, 'skull', `${slot}: buried ${SKULL_TRANSITION_SEC}s after landing`);
    if (then === 'revive') {
      assert.equal(r3(sim).reviveClosestSkull(skelly), true, 'Then revivable by Requiem');
    } else {
      const events = stepIdle(sim, Math.round(SKULL_LIFESPAN_SEC / dt) + 10, () => !sk.active);
      assert.equal(sk.active, false, 'Unrevived, it expires');
      assert.equal(eventsOfType(events, 'heaven_ascension').length, 1, 'to heaven, as any skull');
    }
  }
  {
    // A W Bone Wall break/expiry skeleton crumbling on a warrior: regular 1st-life skeleton drops a Skull Marker
    const { sim, enemy } = skellyRig('cat');
    enemy.maxHp = 100000;
    enemy.hp = 100000;
    const skel = privates(sim).spawnSkeleton(0, 0, enemy.z + 3, 'w', false, 0, false);
    const { gone } = crumble(sim, skel);
    assert.equal(gone.length, 1);
    assert.equal(gone[0].type, 'skeleton_death', 'w: Bone Wall skeleton crumbles into a skull');
    assertBounced(sim, gone[0], 'w on a warrior');
  }
  {
    // A Requiem spawner pop (`noSkull: true`) crumbling on a warrior: heaven where it stood, no skull
    const { sim, enemy } = skellyRig('cat');
    enemy.maxHp = 100000;
    enemy.hp = 100000;
    const skel = privates(sim).spawnSkeleton(0, 0, enemy.z + 3, 'e', true, 0, true);
    const { gone } = crumble(sim, skel);
    assert.equal(gone.length, 1);
    assert.equal(gone[0].type, 'heaven_ascension', 'e: Requiem pop crumbles to heaven');
    assert.equal(teamSkulls(sim, 0).length, 0, 'e: no skull');
  }
  {
    // The skull cap holds: with the field full, the oldest / soonest-expiring skull makes room
    const { sim, enemy } = skellyRig('cat');
    enemy.maxHp = 100000;
    enemy.hp = 100000;
    for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) r3(sim).spawnSkullMarker(0, -4 + k * 0.9, 5);
    sim.drainEvents();
    const skel = privates(sim).spawnSkeleton(0, 0, enemy.z + 3, 'q', false, 0);
    const events = stepIdle(sim, 600, () => !skel.active);
    assert.equal(teamSkulls(sim, 0).length, SKULL_MAX_PER_TEAM, 'Still at the cap');
    const up = eventsOfType(events, 'heaven_ascension');
    assert.equal(up.length, 1, 'One oldest skull made room');
    assert.equal(up[0].x, -4, 'The oldest one ascended');
    assert.ok(teamSkulls(sim, 0).some((s) => s.z < 4 && s.airTimer > 0), 'The crumbled one is in, in the air');
  }
  report.push('warrior: skull bounced back toward his side (flight, bury, revive, lifespan, cap)');

  // 22b. On a Mr. Eyeball
  {
    const rig = skellyRig('witch');
    assert.equal(rig.sim.summonWinion(rig.enemy), true);
    const eye = rig.sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    assert.ok(eye);
    eye.attackTimer = 999;
    eye.hp = 99;
    rig.sim.getState().projectiles.length = 0;
    const skel = privates(rig.sim).spawnSkeleton(0, eye.x, eye.z + 3, 'q', false, 0);
    stepIdle(rig.sim, 120, () => skel.latched);
    assert.equal(skel.latchTargetId, eye.id);
    const { gone } = crumble(rig.sim, skel);
    assert.equal(gone.length, 1);
    assert.equal(gone[0].type, 'skeleton_death', 'Crumbles on the Mr. Eyeball: first life');
    assertBounced(rig.sim, gone[0], 'on a Mr. Eyeball');
    assert.equal(eye.active, true);
  }
  // 22c. On an enemy Bone Wall
  {
    const { sim, wall } = mirrorWallRig();
    wall.hitsLeft = 99;
    wall.maxHits = 99;
    const skel = privates(sim).spawnSkeleton(0, 0, wall.z + 2.2, 'q', false, 0);
    stepIdle(sim, 120, () => skel.latched);
    assert.equal(skel.latchTargetId, wall.id);
    const { gone } = crumble(sim, skel);
    assert.equal(gone.length, 1);
    assert.equal(gone[0].type, 'skeleton_death', 'Crumbles on the wall: first life');
    assertBounced(sim, gone[0], 'on a Bone Wall');
    assert.equal(wall.active, true);
  }
  report.push('eye / wall: skull bounced back toward his side');

  // 22d. Second life, raised from a skull or popped by a Bone Wall under Requiem: heaven, no skull
  const raise = (sim: Sim, skelly: Fighter, how: 'skull' | 'wall', x: number, z: number): Skeleton => {
    if (how === 'wall') return privates(sim).spawnSkeleton(0, x, z, 'e', true, 0);
    const sk = r3(sim).spawnSkullMarker(0, x, z);
    assert.ok(sk);
    sk.state = 'skull';
    const before = new Set(liveSkeletons(sim, 0).map((s) => s.id));
    assert.equal(r3(sim).reviveClosestSkull(skelly), true, 'Revived');
    const raised = liveSkeletons(sim, 0).find((s) => !before.has(s.id));
    assert.ok(raised && raised.revived, 'On its second life');
    return raised;
  };
  for (const how of ['skull', 'wall'] as const) {
    {
      const { sim, skelly, enemy } = skellyRig('cat');
      enemy.maxHp = 100000;
      enemy.hp = 100000;
      const skel = raise(sim, skelly, how, 0, enemy.z + 2);
      const { gone } = crumble(sim, skel);
      assert.equal(gone.length, 1);
      assert.equal(gone[0].type, 'heaven_ascension', `${how}-raised, on a warrior: heaven`);
      assert.equal(teamSkulls(sim, 0).length, 0, `${how}-raised, on a warrior: no skull`);
    }
    {
      const rig = skellyRig('witch');
      assert.equal(rig.sim.summonWinion(rig.enemy), true);
      const eye = rig.sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
      assert.ok(eye);
      eye.attackTimer = 999;
      eye.hp = 99;
      rig.sim.getState().projectiles.length = 0;
      const skel = raise(rig.sim, rig.skelly, how, eye.x, eye.z + 1.2);
      stepIdle(rig.sim, 60, () => skel.latched);
      assert.equal(skel.latchTargetId, eye.id);
      const { gone } = crumble(rig.sim, skel);
      assert.equal(gone[0].type, 'heaven_ascension', `${how}-raised, on a Mr. Eyeball: heaven`);
      assert.equal(teamSkulls(rig.sim, 0).length, 0);
    }
    {
      const { sim, skelly, wall } = mirrorWallRig();
      wall.hitsLeft = 99;
      wall.maxHits = 99;
      const skel = raise(sim, skelly, how, 0, wall.z + 2.2);
      stepIdle(sim, 120, () => skel.latched);
      assert.equal(skel.latchTargetId, wall.id);
      const { gone } = crumble(sim, skel);
      assert.equal(gone[0].type, 'heaven_ascension', `${how}-raised, on a Bone Wall: heaven`);
      assert.equal(teamSkulls(sim, 0).length, 0);
    }
  }
  report.push('second life (skull / wall pop) on warrior / eye / wall: heaven');

  // 22e. Still heaven, no skull: past the far baseline unlatched, and a Divine Aegis
  {
    const { sim, enemy } = skellyRig('cat');
    enemy.x = PLAYER_MAX_X;
    const skel = privates(sim).spawnSkeleton(0, -PLAYER_MAX_X, 0, 'q', false, 0);
    const events = stepIdle(sim, 600, () => !skel.active);
    const gone = skeletonRemovals(events);
    assert.equal(gone.length, 1);
    assert.equal(gone[0].type, 'heaven_ascension', 'Far baseline: heaven');
    assert.equal(teamSkulls(sim, 0).length, 0);
  }
  {
    const { sim, enemy: gk } = skellyRig('gods_knight');
    sim.spawnDivineAegis(gk);
    const skel = privates(sim).spawnSkeleton(0, 0, gk.z + 2.6, 'q', false, 0);
    const events = stepIdle(sim, 120, () => !skel.active);
    assert.equal(skeletonRemovals(events)[0]?.type, 'heaven_ascension', 'Divine Aegis: heaven');
    assert.equal(teamSkulls(sim, 0).length, 0);
  }
  report.push('far baseline / Aegis: heaven');
  return report.join('; ');
}

// =====================================================================================
// Skelly Belly round 5: the Bone Wall on his own side's Boar line (suite 15), a first-life crumble's
// Skull Marker bouncing back toward his side, and Requiem going off on one plan at every difficulty
// =====================================================================================

/**
 * A first-life Q skeleton's Skull Marker (crumbled or killed: every drop bounces), as it leaves:
 * SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX back toward its owner's side from where it fell (or held at
 * that side's baseline), up to SKULL_BOUNCE_LATERAL_SPREAD across (inside the side limits; suite 27 for
 * the exact draws and the reflection off a side limit), launched from there straight at
 * SKELLY_BALL_SPEED and not on the ground yet. Returns how far back it went.
 */
function assertCrumbleBounce(sk: SkullMarker, team: 0 | 1, x: number, z: number, label: string): number {
  const home = team === 0 ? 1 : -1;
  const baseline = team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z;
  const bounce = (sk.z - z) * home;
  assert.ok(Math.abs(sk.x - x) <= SKULL_BOUNCE_LATERAL_SPREAD + 1e-9, `${label}: up to SKULL_BOUNCE_LATERAL_SPREAD across`);
  assert.ok(Math.abs(sk.x) <= ARENA_HALF_WIDTH - SKELETON_RADIUS + 1e-9, `${label}: inside the side limits`);
  assert.ok(bounce > 0, `${label}: back toward its own side`);
  if (Math.abs(sk.z - baseline) < 1e-9) {
    assert.ok(bounce <= SKELLY_NON_BACKWALL_BOUNCE_MAX + 1e-9, `${label}: held at its baseline`);
  } else {
    assert.ok(
      bounce >= SKELLY_NON_BACKWALL_BOUNCE_MIN - 1e-9 && bounce <= SKELLY_NON_BACKWALL_BOUNCE_MAX + 1e-9,
      `${label}: bounced ${bounce.toFixed(3)}, in ${SKELLY_NON_BACKWALL_BOUNCE_MIN}-${SKELLY_NON_BACKWALL_BOUNCE_MAX}`,
    );
  }
  assert.ok(sk.z >= P2_BASELINE_Z - 1e-9 && sk.z <= P1_BASELINE_Z + 1e-9, `${label}: between the baselines`);
  assert.ok(Math.abs(sk.launchX - x) < 1e-9 && Math.abs(sk.launchZ - z) < 1e-9, `${label}: off where it fell`);
  assert.ok(
    Math.abs(sk.airSec - Math.hypot(sk.x - x, sk.z - z) / SKELLY_BALL_SPEED) < 1e-9,
    `${label}: straight there at SKELLY_BALL_SPEED`,
  );
  assert.equal(sk.airTimer, sk.airSec, `${label}: still in the air`);
  assert.equal(sk.state, 'transitioning', `${label}: not on the ground yet`);
  return bounce;
}

/**
 * 23. A first-life skeleton crumbling on its last sword hit: its Skull Marker bounces
 *     SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX (uniform, the match's seeded RNG) back along the court
 *     toward its owner's side and up to SKULL_BOUNCE_LATERAL_SPREAD across (a second seeded draw), kept
 *     between the baselines, flying straight off the crumble spot at SKELLY_BALL_SPEED. Unrevivable and unburnable in the air and while it buries where it lands, its
 *     lifespan only starting after; the skull cap holds. Same seed: bit-identical (fresh, reset,
 *     snapshot); another seed: other bounces. Heaven exits (second life, far baseline, Aegis) drop no
 *     skull (suite 22).
 */
function verifyCrumbleSkullBounce(): string {
  const report: string[] = [];
  const dt = SIMULATION_STEP_SEC;
  /** Skelly Belly on `team` (seeded `seed`, off in a corner) vs a tough Cat at x = catX (z = catZ: her baseline by default) */
  const crumbleRig = (seed: number, team: 0 | 1, catZ?: number, catX = 0) => {
    const pair: [string, string] = team === 0 ? ['skelly_belly', 'cat'] : ['cat', 'skelly_belly'];
    const sim = new GameSimulation(pair, { seed });
    sim.reset(pair, 'playing', 'classic');
    const skelly = sim.getFighterById(team);
    const cat = sim.getFighterById(team === 0 ? 1 : 0);
    skelly.x = -PLAYER_MAX_X;
    cat.x = catX;
    if (catZ !== undefined) cat.z = catZ;
    cat.maxHp = 100000;
    cat.hp = 100000;
    sim.drainEvents();
    return { sim, skelly, cat };
  };
  /** A Q skeleton of `team` walks onto her and crumbles on its last hit; returns the events and its skeleton_death */
  const crumbleOn = (sim: Sim, team: 0 | 1, cat: Fighter) => {
    const forward = team === 0 ? -1 : 1;
    const skel = privates(sim).spawnSkeleton(team, cat.x, cat.z - forward * 3, 'q', false, 0);
    const events = stepIdle(sim, 600, () => !skel.active);
    assert.equal(skel.active, false, 'Crumbled');
    assert.equal(skel.hitCount, SKELETON_MAX_HITS, `On its last (${SKELETON_MAX_HITS}th) hit`);
    const death = eventsOfType(events, 'skeleton_death');
    assert.equal(death.length, 1, 'One skeleton_death');
    assert.ok(Math.abs(death[0].x - skel.x) < 1e-9 && Math.abs(death[0].z - skel.z) < 1e-9, 'Where it crumbled');
    return { events, death: death[0] };
  };

  // 23a. Range, scatter and side over 30 seeds, each side (mirrored: a seed bounces the same on either side)
  const bounces: number[] = [];
  const bySide: [number[], number[]] = [[], []];
  const acrossBySide: [number[], number[]] = [[], []];
  for (const team of [0, 1] as const) {
    for (let seed = 1; seed <= 30; seed++) {
      const { sim, cat } = crumbleRig(seed, team, undefined, (seed % 5) - 2);
      const { events, death } = crumbleOn(sim, team, cat);
      assert.equal(eventsOfType(events, 'heaven_ascension').length, 0, 'First life: no heaven');
      const skulls = teamSkulls(sim, team);
      assert.equal(skulls.length, 1, `team ${team} seed ${seed}: one skull`);
      assert.equal(teamSkulls(sim, team === 0 ? 1 : 0).length, 0, `team ${team} seed ${seed}: none for the other side`);
      const label = `team ${team} seed ${seed}`;
      const bounce = assertCrumbleBounce(skulls[0], team, death.x, death.z, label);
      assert.ok(Math.abs(Math.abs(skulls[0].z) - P1_BASELINE_Z) > 1e-6, `${label}: a full bounce here`);
      assert.ok(skulls[0].dirZ * (team === 0 ? -1 : 1) > 0, `${label}: still facing the way it marched`);
      bounces.push(bounce);
      bySide[team].push(bounce);
      acrossBySide[team].push(skulls[0].x - death.x);
    }
  }
  assert.deepEqual(bySide[1], bySide[0], 'Mirrored: the same seed bounces the same for either side');
  assert.deepEqual(acrossBySide[1], acrossBySide[0], 'And scatters the same');
  const across = acrossBySide[0];
  assert.ok(
    Math.min(...across) < -0.75 * SKULL_BOUNCE_LATERAL_SPREAD && Math.max(...across) > 0.75 * SKULL_BOUNCE_LATERAL_SPREAD,
    `Scattered either way (${Math.min(...across).toFixed(2)}..${Math.max(...across).toFixed(2)})`,
  );
  const lo = Math.min(...bounces);
  const hi = Math.max(...bounces);
  assert.ok(
    lo < SKELLY_NON_BACKWALL_BOUNCE_MIN + 0.25 && hi > SKELLY_NON_BACKWALL_BOUNCE_MAX - 0.25,
    `Spread over the range (${lo.toFixed(2)}..${hi.toFixed(2)})`,
  );
  assert.ok(new Set(bySide[0].map((b) => b.toFixed(6))).size >= 26, 'Seeds give different bounces');
  report.push(`30 seeds x 2 sides: ${lo.toFixed(2)}..${hi.toFixed(2)} back toward his side, up to ${SKULL_BOUNCE_LATERAL_SPREAD} across, mirrored`);

  // 23b. Kept between the baselines: crumbling deep in his own half (deep enough that even the
  //      shortest bounce would leave the court), the skull stops at his baseline
  for (const team of [0, 1] as const) {
    const home = team === 0 ? 1 : -1;
    const { sim, cat } = crumbleRig(4, team, home * 4.4);
    const { death } = crumbleOn(sim, team, cat);
    const [sk] = teamSkulls(sim, team);
    assert.ok(sk);
    assert.ok(death.z * home + SKELLY_NON_BACKWALL_BOUNCE_MIN > P1_BASELINE_Z, `team ${team}: a full bounce would leave the court`);
    assert.equal(sk.z, team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z, `team ${team}: held at his own baseline`);
    assertCrumbleBounce(sk, team, death.x, death.z, `team ${team} clamped`);
  }
  report.push('clamped at his baseline');

  // 23c. In the air and burying: never revived, never burned; the lifespan starts once it has buried
  {
    const { sim, skelly, cat } = crumbleRig(3, 0);
    crumbleOn(sim, 0, cat);
    const crumbleTick = sim.getState().tick;
    const [sk] = teamSkulls(sim, 0);
    const air = sk.airSec;
    hellfireColumn(sim, sk.x, sk.z, 0).damage = 0;
    let buriedTick = -1;
    let landedTick = -1;
    for (let i = 0; i < 300 && buriedTick < 0; i++) {
      assert.equal(r3(sim).reviveClosestSkull(skelly), false, 'Not revivable in the air or burying');
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.drainEvents();
      // (the sim tick stands still through its last hit's hitstop: flight and bury run on live ticks)
      if (sk.airTimer <= 0 && landedTick < 0) landedTick = sim.getState().tick;
      if (sk.state === 'transitioning') {
        assert.equal(sk.burnTimer, 0, 'Not burned in the air or burying');
        assert.equal(sk.lifeTimer, SKULL_LIFESPAN_SEC, 'Lifespan not started');
      } else {
        buriedTick = sim.getState().tick;
      }
    }
    const expected = Math.ceil((air + SKULL_TRANSITION_SEC) / dt - 1e-6);
    assert.ok(
      Math.abs(buriedTick - crumbleTick - expected) <= 1,
      `Buried ${buriedTick - crumbleTick} ticks after the crumble (${expected} expected)`,
    );
    assert.ok(
      Math.abs(landedTick - crumbleTick - Math.ceil(air / dt - 1e-6)) <= 1,
      `Landed ${landedTick - crumbleTick} ticks after the crumble: its whole flight first`,
    );
    stepIdle(sim, 3);
    assert.ok(sk.burnTimer > 0, 'Once buried the Hellfire over it burns it');
  }
  {
    const { sim, cat } = crumbleRig(3, 0);
    crumbleOn(sim, 0, cat);
    const [sk] = teamSkulls(sim, 0);
    stepIdle(sim, 300, () => sk.state !== 'transitioning');
    const buried = sim.getState().tick;
    assert.ok(Math.abs(sk.lifeTimer - SKULL_LIFESPAN_SEC) <= dt + 1e-9, 'Full lifespan at the bury');
    const events = stepIdle(sim, Math.round(SKULL_LIFESPAN_SEC / dt) + 10, () => !sk.active);
    assert.equal(sk.active, false, 'Expires');
    assert.equal(eventsOfType(events, 'heaven_ascension').length, 1, 'Heaven Ascension');
    const lived = sim.getState().tick - buried;
    assert.ok(Math.abs(lived - SKULL_LIFESPAN_SEC / dt) <= 1, `Lived ${lived} ticks after the bury`);
  }
  {
    const { sim, skelly, cat } = crumbleRig(3, 0);
    crumbleOn(sim, 0, cat);
    const [sk] = teamSkulls(sim, 0);
    stepIdle(sim, 300, () => sk.state !== 'transitioning');
    assert.equal(r3(sim).reviveClosestSkull(skelly), true, 'Revivable once buried');
  }
  report.push('air+bury: no revive/burn, lifespan after');

  // 23d. The cap: with the field full the oldest / soonest-expiring skull makes room (even if it sits forward)
  {
    const { sim, cat } = crumbleRig(5, 0);
    for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) r3(sim).spawnSkullMarker(0, -4 + k * 0.9, 4);
    sim.drainEvents();
    const { events } = crumbleOn(sim, 0, cat);
    const skulls = teamSkulls(sim, 0);
    assert.equal(skulls.length, SKULL_MAX_PER_TEAM, 'Still at the cap');
    const up = eventsOfType(events, 'heaven_ascension');
    assert.equal(up.length, 1, 'One oldest skull made room');
    assert.equal(up[0].x, -4, 'The oldest one');
    assert.ok(skulls.some((s) => s.airTimer > 0 && s.z < 3), 'The bounced skull is in, in the air');
  }
  {
    const { sim, cat } = crumbleRig(5, 0);
    for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) r3(sim).spawnSkullMarker(0, -4 + k * 0.9, -5);
    sim.drainEvents();
    const { events } = crumbleOn(sim, 0, cat);
    const skulls = teamSkulls(sim, 0);
    assert.equal(skulls.length, SKULL_MAX_PER_TEAM, 'Still at the cap');
    const up = eventsOfType(events, 'heaven_ascension');
    assert.equal(up.length, 1, 'One to heaven');
    assert.equal(up[0].z, -5, 'Evicts the oldest forward skull, not the new bounced skull');
    assert.equal(up[0].x, -4, 'Specifically the oldest one');
    assert.equal(skulls.filter((s) => s.airTimer > 0).length, 1, 'The new crumbled skull enters in the air');
  }
  report.push('cap enforced');

  // 23e. Same seed: bit-identical (fresh, reset, and a snapshot handed to a differently seeded sim)
  const runSeed = (sim: Sim): { hashes: string[]; crumbles: number } => {
    sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    const cat = sim.getFighterById(1);
    cat.maxHp = 100000;
    cat.hp = 100000;
    const hashes: string[] = [];
    let crumbles = 0;
    for (let t = 0; t < 600; t++) {
      if (t % 100 === 0) privates(sim).spawnSkeleton(0, 0, cat.z + 3, 'q', false, 0);
      sim.stepWithInputs([IDLE, IDLE], dt);
      crumbles += eventsOfType(sim.drainEvents(), 'skeleton_death').length;
      hashes.push(createHash('sha1').update(JSON.stringify(sim.getState())).digest('hex'));
    }
    return { hashes, crumbles };
  };
  const a = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 7 }));
  const b = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 7 }));
  const reused = new GameSimulation(['skelly_belly', 'cat'], { seed: 7 });
  runSeed(reused);
  const c = runSeed(reused);
  const other = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 8 }));
  assert.ok(a.crumbles >= 4, `The run crumbles skeletons (${a.crumbles})`);
  assert.deepEqual(a.hashes, b.hashes, 'Same seed: bit-identical');
  assert.deepEqual(a.hashes, c.hashes, 'Same seed after a reset: bit-identical');
  assert.notDeepEqual(a.hashes, other.hashes, 'Another seed: other bounces');
  {
    const host = crumbleRig(11, 0).sim;
    stepIdle(host, 5);
    const guest = new GameSimulation(['skelly_belly', 'cat'], { seed: 99 });
    guest.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    guest.applySnapshot(host.exportSnapshot());
    assert.equal(guest.getState().rngState, host.getState().rngState, 'The RNG state travels in snapshots');
    const hostDeath = crumbleOn(host, 0, host.getFighterById(1)).death;
    const guestDeath = crumbleOn(guest, 0, guest.getFighterById(1)).death;
    assert.equal(guestDeath.z, hostDeath.z);
    assert.equal(teamSkulls(guest, 0)[0].z, teamSkulls(host, 0)[0].z, 'Same bounce after the snapshot');
    assert.equal(teamSkulls(guest, 0)[0].airSec, teamSkulls(host, 0)[0].airSec);
  }
  report.push(`same seed bit-identical (fresh/reset/snapshot, ${a.crumbles} crumbles), other seed differs`);
  return report.join('; ');
}

/**
 * 24. Requiem goes off on one plan at every difficulty, trained AI and scripted alike. It stays on while it
 *     pays (a skull to raise, or a wall of his standing; never for his skeletons alone) and goes off on the
 *     first tick neither is left, read off the live state: no reaction delay, no hesitation, Chill,
 *     Normal, Sweaty and Perfect all on the same tick.
 */
function verifyRequiemCancelAllDifficulties(): string {
  const dt = SIMULATION_STEP_SEC;
  const levels: readonly AiDifficulty[] = ['chill', 'normal', 'sweaty', 'perfect'];
  const brains = ['trained', 'scripted'] as const;
  type Brain = (typeof brains)[number];
  assert.ok(getTrainedNet('skelly_belly'), 'Skelly Belly has a trained network');
  const think = (brain: Brain, sim: Sim, level: AiDifficulty): PlayerInput => {
    if (brain === 'scripted') return computeHeuristicAiInput(sim.getState(), 0, dt, level);
    const input = computePolicyPlayerInput(sim.getState(), 0, level);
    assert.ok(input, 'The trained AI plays him');
    return input;
  };
  /** Skelly Belly (team 0) in Requiem vs an idle, tough Cat in the far corner, Classic (no auto throws), an empty field */
  const requiemRig = () => {
    const sim = new GameSimulation(['skelly_belly', 'cat'], { seed: 5 });
    sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    const skelly = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    skelly.x = 0;
    cat.x = PLAYER_MAX_X;
    cat.maxHp = 100000;
    cat.hp = 100000;
    sim.drainEvents();
    return { sim, skelly, cat };
  };
  const requiemOn = (sim: Sim, skelly: Fighter) => {
    skelly.ultCooldown = 0;
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, true, 'Requiem on');
    sim.drainEvents();
  };
  /** One idle step, so the HUD the AI reads has what the test just set up (a match syncs it every step) */
  const settle = (sim: Sim) => {
    sim.stepWithInputs([IDLE, IDLE], dt);
    sim.drainEvents();
  };
  /** A Q skeleton of his far from her (it cannot reach her for 2s and more, even at Requiem's speed) */
  const farSkeleton = (sim: Sim) => privates(sim).spawnSkeleton(0, -PLAYER_MAX_X, P1_BASELINE_Z - 0.4, 'q', false, 0);
  /** Steps live ticks with the AI on him (her idle) until `stop`; returns the live ticks played */
  const play = (brain: Brain, sim: Sim, level: AiDifficulty, liveTicks: number, stop: () => boolean = () => false) => {
    const start = sim.getState().tick;
    for (let i = 0; i < liveTicks * 4 && sim.getState().tick - start < liveTicks && !stop(); i++) {
      sim.stepWithInputs([think(brain, sim, level), IDLE], dt);
      sim.drainEvents();
    }
    return sim.getState().tick - start;
  };

  // 24a. Kept on while it pays, at every difficulty: a skull left, or his wall standing
  const reasons = ['skull', 'wall'] as const;
  for (const brain of brains) {
    for (const level of levels) {
      for (const reason of reasons) {
        const { sim, skelly } = requiemRig();
        let still: () => boolean;
        if (reason === 'wall') {
          assert.equal(sim.summonBoneWall(skelly), true);
          const wall = teamWall(sim, 0);
          assert.ok(wall);
          wall.maxDuration = 999;
          requiemOn(sim, skelly);
          // (no pops in the window: only the wall keeps it)
          skelly.skellyRequiemPopTimer = 99;
          still = () => wall.active;
        } else {
          const sk = r3(sim).spawnSkullMarker(0, -PLAYER_MAX_X, 2);
          assert.ok(sk);
          sk.state = 'skull';
          requiemOn(sim, skelly);
          // (not raised in the window: only the skull keeps it)
          skelly.skellyReviveTimer = 99;
          still = () => sk.active;
        }
        settle(sim);
        play(brain, sim, level, 90);
        assert.equal(still(), true, `${brain} ${level} ${reason}: still there`);
        assert.equal(skelly.skellyRequiem, true, `${brain} ${level}: kept on while a ${reason} pays`);
      }
    }
  }

  // 24b. His skeletons alone never keep it on: one of his is out the whole time, and the last skull
  //      times out unraised after 40 ticks of Requiem (every difficulty's late look has caught up on a
  //      field with a skull on it). Off the first tick the skull is seen gone, his skeleton still out
  const offAfter: string[] = [];
  for (const brain of brains) {
    for (const level of levels) {
      const { sim, skelly } = requiemRig();
      const sk = r3(sim).spawnSkullMarker(0, -PLAYER_MAX_X, 2);
      assert.ok(sk);
      sk.state = 'skull';
      requiemOn(sim, skelly);
      // (not raised in the window: the skull goes unraised)
      skelly.skellyReviveTimer = 99;
      const skel = farSkeleton(sim);
      settle(sim);
      play(brain, sim, level, 40);
      assert.equal(skelly.skellyRequiem, true, `${brain} ${level}: on while the skull is there`);
      assert.equal(sk.active, true);
      assert.equal(skel.active, true);
      // Its lifespan runs out on this step (heaven); the HUD has it gone at the end of the step (the AI
      // reads the HUD, as in a match)
      sk.lifeTimer = 1e-7;
      sim.stepWithInputs([think(brain, sim, level), IDLE], dt);
      sim.drainEvents();
      assert.equal(sk.active, false, 'The skull timed out');
      const hud = sim.getState().fightersHud[0];
      assert.equal(hud.skullCount, 0);
      assert.equal(hud.skeletonCount, 1, 'His skeleton is still out');
      assert.equal(skelly.skellyRequiem, true, `${brain} ${level}: nothing seen gone yet`);
      const ticks = play(brain, sim, level, 600, () => !skelly.skellyRequiem);
      assert.equal(skelly.skellyRequiem, false, `${brain} ${level}: off with only a skeleton of his out`);
      assert.equal(ticks, 1, `${brain} ${level}: off on the first tick with nothing left to raise (${ticks})`);
      assert.equal(skel.active, true, `${brain} ${level}: his skeleton fights on without it`);
      offAfter.push(`${brain[0]}${level[0]}${ticks}`);
    }
  }

  // 24c. A whole Requiem on its own: it raises the one skull and goes off on the next live tick, the hunter
  //      it raised still out chasing her (it no longer waits for that hunter to crumble), on the same tick
  //      at every difficulty
  const offTicks = new Set<number>();
  for (const brain of brains) {
    for (const level of levels) {
      const { sim, skelly, cat } = requiemRig();
      const sk = r3(sim).spawnSkullMarker(0, cat.x, cat.z + 3);
      assert.ok(sk);
      sk.state = 'skull';
      requiemOn(sim, skelly);
      settle(sim);
      let emptyAt = -1;
      let offAt = -1;
      let early = false;
      for (let i = 0; i < 2400 && offAt < 0; i++) {
        sim.stepWithInputs([think(brain, sim, level), IDLE], dt);
        sim.drainEvents();
        const hud = sim.getState().fightersHud[0];
        const keep = requiemWorthKeeping(hud.skullCount, teamWall(sim, 0) !== undefined);
        if (!skelly.skellyRequiem) offAt = sim.getState().tick;
        else if (!keep && emptyAt < 0) emptyAt = sim.getState().tick;
        if (!skelly.skellyRequiem && emptyAt < 0) early = true;
      }
      assert.equal(early, false, `${brain} ${level}: never off while it paid`);
      assert.ok(emptyAt > 0 && offAt > 0, `${brain} ${level}: emptied and went off`);
      assert.equal(offAt - emptyAt, 1, `${brain} ${level}: off on the next live tick (${offAt - emptyAt})`);
      assert.equal(sk.active, false, 'The skull was raised');
      assert.ok(
        sim.getState().skeletons.some((s) => s.active && s.ownerTeam === 0 && s.revived),
        `${brain} ${level}: its hunter still out when it went off`,
      );
      offTicks.add(offAt);
    }
  }
  assert.equal(offTicks.size, 1, `The same off tick at every difficulty, trained and scripted (${[...offTicks].join(', ')})`);
  return `kept on for a skull / wall (4 levels x trained & scripted); never for his skeletons alone: off 1 tick after the last skull, his skeleton still out, for all (${offAfter.join(' ')}); full Requiem off at tick ${[...offTicks][0]} everywhere, its hunter still out`;
}

// =====================================================================================
// Skelly Belly round 6: the Q Skeleton Ball's knock-back before its Skeleton, and a Bone Wall's
// skeletons going to heaven however they end
// =====================================================================================

/**
 * 25. Skeleton Ball knock-back: stopped by an unblocked hit (a fighter, a Bone Wall, a Mr. Eyeball, a
 *     clash; a side wall shatters it instead: verifySideWallShatter) its impact lands at once (5 dmg;
 *     the wall's Ink-amplified hit; the clashing shot flying on), then the ball is knocked back
 *     SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX (uniform,
 *     the match's seeded RNG) against its travel, straight down its lane (kept inside the side walls), no
 *     deeper than the baselines, at SKELLY_BALL_SPEED. In the air it is inert: no projectile, nothing
 *     hits, blocks, parries, Flicks or clashes with it, it deals nothing and holds no skeleton slot.
 *     Landing, it bursts open into 1 first-life Q Skeleton for its side (the cap enforced, Q's credit).
 *     A Solar Wind slows, bends and shrinks it like any ball until it burns away, its Skeleton popping out
 *     right there at full size (a shrunk ball the wind lets go of still lands a full-size Skeleton); a Soul
 *     Siphon still bursts it on the spot; a reset or a KO clears it and a KO-ing hit knocks nothing back;
 *     same seed: bit-identical (fresh, reset, snapshots).
 */
function verifySkeletonBallKnockBack(): string {
  const report: string[] = [];
  const dt = SIMULATION_STEP_SEC;
  /** Skelly Belly (team 0) vs `foe` (team 1), seeded `seed`, Classic, both at x = 0 */
  const knockRig = (seed: number, foe: string) => {
    const sim = new GameSimulation(['skelly_belly', foe], { seed });
    sim.reset(['skelly_belly', foe], 'playing', 'classic');
    const skelly = sim.getFighterById(0);
    const enemy = sim.getFighterById(1);
    skelly.x = 0;
    skelly.z = P1_BASELINE_Z;
    enemy.x = 0;
    enemy.z = P2_BASELINE_Z;
    sim.drainEvents();
    return { sim, skelly, enemy };
  };
  /** Throws one down his lane and steps until it is stopped: no Skeleton yet, its knock-back in the air */
  const throwUntilStopped = (sim: Sim, skelly: Fighter, label: string) => {
    const ball = sim.spawnSkeletonBall(skelly);
    const events = stepIdle(sim, 240, () => !ballAlive(sim, ball));
    assert.equal(ballAlive(sim, ball), false, `${label}: stopped`);
    assert.equal(bursts(events).length, 0, `${label}: no Skeleton where it was stopped`);
    return { ball, events, b: bounceOfBall(sim, ball, label) };
  };

  // 25a. An enemy Bone Wall: takes 1 hit at once (regardless of damage or Ink),
  //      then knocked back off the face of the bones, landing into his Skeleton; the wall takes nothing more
  {
    const { sim, skelly, wall } = mirrorWallRig();
    wall.maxHits = wall.hitsLeft = 3;
    wall.inkStacks = 2;
    const hitsBefore = wall.hitsLeft;
    const { b } = throwUntilStopped(sim, skelly, 'bone wall');
    assert.equal(hitsBefore - wall.hitsLeft, 1, 'The wall takes 1 hit at once');
    assert.equal(wall.active, true, 'Still standing');
    assertKnockBack(b, -1, 'bone_wall', 'bone wall');
    assert.ok(Math.abs(b.fromZ - (wall.z + wall.halfDepth + SKELETON_RADIUS)) < 1e-9, 'Off the face of the bones');
    const hitsAfter = wall.hitsLeft;
    const { skel } = flyKnockBack(sim, b, 'bone wall');
    assert.equal(wall.hitsLeft, hitsAfter, 'Nothing more off the wall in the air or landing');
    assertInsideCourt(skel.x, skel.z, 'bone wall');
    report.push(`bone wall: 1 hit at once, back ${(b.z - b.fromZ).toFixed(2)}`);
  }

  // 25b. A Mr. Eyeball eats it (spent on it, as on any basic ball): knocked back off the front of where it
  //      stood
  {
    const { sim, skelly, enemy } = skellyRig('witch');
    assert.equal(sim.summonWinion(enemy), true);
    const eye = sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    assert.ok(eye);
    eye.attackTimer = 999;
    sim.getState().projectiles.length = 0;
    skelly.x = eye.x;
    const { x: eyeX, z: eyeZ, radius } = eye;
    const { b } = throwUntilStopped(sim, skelly, 'eyeball');
    assert.equal(eye.active, false, 'The Mr. Eyeball is spent on it');
    assertKnockBack(b, -1, 'winion', 'eyeball');
    assert.ok(Math.abs(b.fromX - eyeX) < 1e-9, 'In its lane');
    assert.ok(Math.abs(b.fromZ - (eyeZ + radius + SKELETON_RADIUS)) < 1e-9, 'Off the front of where it stood');
    const { skel } = flyKnockBack(sim, b, 'eyeball');
    assertInsideCourt(skel.x, skel.z, 'eyeball');
    report.push(`eyeball: back ${(b.z - b.fromZ).toFixed(2)}`);
  }

  // 25c. Two Skeleton Balls of opposite sides meet head-on and pass straight through each other
  //      (projectile clashing disabled), neither slowed nor knocked back where they met; each goes on to
  //      hit the opposing Skelly Belly ('hit', 5 dmg) and lands into one Skeleton for each side
  {
    const sim = new GameSimulation(['skelly_belly', 'skelly_belly'], { seed: 13 });
    sim.reset(['skelly_belly', 'skelly_belly'], 'playing', 'classic');
    const a = sim.getFighterById(0);
    const c = sim.getFighterById(1);
    a.x = 0;
    c.x = 0;
    sim.drainEvents();
    const ballA = sim.spawnSkeletonBall(a);
    const ballC = sim.spawnSkeletonBall(c);
    const speedA = Math.hypot(ballA.vx, ballA.vz);
    const speedC = Math.hypot(ballC.vx, ballC.vz);
    let met = false;
    const crossing = stepIdle(sim, 240, () => {
      if (!ballAlive(sim, ballA) || !ballAlive(sim, ballC)) return true;
      if (Math.abs(ballA.z - ballC.z) < ballA.radius + ballC.radius) met = true;
      if (met && ballA.z < ballC.z - 1) return true;
    });
    assert.ok(met, 'They met head-on');
    assert.ok(ballAlive(sim, ballA) && ballAlive(sim, ballC), 'Both fly on past each other');
    assert.ok(
      Math.abs(Math.hypot(ballA.vx, ballA.vz) - speedA) < 1e-9 && Math.abs(Math.hypot(ballC.vx, ballC.vz) - speedC) < 1e-9,
      'Neither slowed',
    );
    assert.equal(bouncesOf(sim).length, 0, 'Nothing knocked back where they met');
    assert.equal(bursts(crossing).length, 0, 'No Skeleton where they met');
    const hpA = a.hp;
    const hpC = c.hp;
    stepIdle(sim, 240, () => !ballAlive(sim, ballA) && !ballAlive(sim, ballC));
    assert.equal(hpC - c.hp, SKELLY_BALL_DAMAGE, "Team 0's ball hits the team 1 Skelly Belly");
    assert.equal(hpA - a.hp, SKELLY_BALL_DAMAGE, "Team 1's ball hits the team 0 Skelly Belly");
    const bA = bounceOfBall(sim, ballA, 'through, team 0');
    const bC = bounceOfBall(sim, ballC, 'through, team 1');
    assertKnockBack(bA, -1, 'hit', 'through, team 0', 0);
    assertKnockBack(bC, 1, 'hit', 'through, team 1', 1);
    const landed: BallLand[] = [];
    for (let i = 0; i < 600 && bouncesOf(sim).length > 0; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      landed.push(...bursts(sim.drainEvents()));
    }
    assert.equal(landed.length, 2, 'Both land');
    for (const [b, team] of [
      [bA, 0],
      [bC, 1],
    ] as const) {
      const land = landed.find((e) => e.team === team);
      assert.ok(land, `team ${team}: landed`);
      assert.equal(land.cause, 'hit');
      assert.equal(land.sparedProjId, undefined, `team ${team}: nothing spared`);
      const skel = liveSkeletons(sim, team).find((s) => s.sourceSlot === 'q' && s.sourceProjId === b.ballId);
      assert.ok(skel && !skel.revived && !skel.noSkull, `team ${team}: its first-life Q Skeleton`);
    }
    report.push(`ball vs ball: passed through each other, both hit (${SKELLY_BALL_DAMAGE} each), one Skeleton each`);
  }

  // PROJECTILE CLASHING DISABLED (kept commented, not deleted, in case it returns): the old
  // ball-vs-ball clash test.
  // // 25c. Two Skeleton Balls of opposite sides clash: both crack open, each popping forward 0-1 the way
  // //      it was going (past each other), each sparing the other, landing into one Skeleton for each side
  // {
  //   const sim = new GameSimulation(['skelly_belly', 'skelly_belly'], { seed: 13 });
  //   sim.reset(['skelly_belly', 'skelly_belly'], 'playing', 'classic');
  //   const a = sim.getFighterById(0);
  //   const c = sim.getFighterById(1);
  //   a.x = 0;
  //   c.x = 0;
  //   sim.drainEvents();
  //   const ballA = sim.spawnSkeletonBall(a);
  //   const ballC = sim.spawnSkeletonBall(c);
  //   const events = stepIdle(sim, 240, () => !ballAlive(sim, ballA) || !ballAlive(sim, ballC));
  //   assert.equal(ballAlive(sim, ballA) || ballAlive(sim, ballC), false, 'Both spent in the clash');
  //   assert.equal(bursts(events).length, 0, 'No Skeleton on the clash');
  //   const bA = bounceOfBall(sim, ballA, 'clash, team 0');
  //   const bC = bounceOfBall(sim, ballC, 'clash, team 1');
  //   assertKnockBack(bA, -1, 'clash', 'clash, team 0', 0);
  //   assertKnockBack(bC, 1, 'clash', 'clash, team 1', 1);
  //   assert.ok(bA.z <= bA.fromZ + 1e-12 && bC.z >= bC.fromZ - 1e-12, 'Each pops on its own way: past each other');
  //   assert.ok(bA.fromZ >= bC.fromZ, 'They met head-on (team 0 coming down from +z)');
  //   assert.equal(bA.sparedProjId, ballC.id, 'Each carries the other');
  //   assert.equal(bC.sparedProjId, ballA.id);
  //   const landed: BallLand[] = [];
  //   for (let i = 0; i < 600 && bouncesOf(sim).length > 0; i++) {
  //     sim.stepWithInputs([IDLE, IDLE], dt);
  //     landed.push(...bursts(sim.drainEvents()));
  //   }
  //   assert.equal(landed.length, 2, 'Both land');
  //   for (const [b, team] of [
  //     [bA, 0],
  //     [bC, 1],
  //   ] as const) {
  //     const land = landed.find((e) => e.team === team);
  //     assert.ok(land, `team ${team}: landed`);
  //     assert.equal(land.cause, 'clash');
  //     assert.equal(land.sparedProjId, b.sparedProjId);
  //     assert.ok(Math.abs(land.x - b.x) < 1e-9 && Math.abs(land.z - b.z) < 1e-9, `team ${team}: where it came down`);
  //     const skel = liveSkeletons(sim, team).find((s) => s.sourceSlot === 'q' && s.sourceProjId === b.ballId);
  //     assert.ok(skel && !skel.revived && !skel.noSkull, `team ${team}: its first-life Q Skeleton`);
  //   }
  //   report.push(`ball-vs-ball clash: both forward (${(bA.z - bA.fromZ).toFixed(2)} / ${(bC.z - bC.fromZ).toFixed(2)}), one Skeleton each`);
  // }

  // 25d. Inert in the air. Off a hit on the mirror Skelly Belly it flies back up the lane over the
  //      enemy's own Bone Wall (moved under its arc) while an enemy shot comes down the lane through it:
  //      the wall takes nothing, nothing clashes (no spared shot) and it lands on the same live tick, on
  //      the same spot, as when nothing is in its way. A Flick out over its arc touches nothing, nor a
  //      Divine Aegis raised over it.
  {
    const run = (disturb: boolean) => {
      const { sim, skelly, foe, wall } = mirrorWallRig(-3);
      const { b } = throwUntilStopped(sim, skelly, `${disturb ? 'disturbed' : 'alone'}`);
      const start = sim.getState().tick;
      const wallHits = wall.hitsLeft;
      const foeHp = foe.hp;
      let shot: Proj | null = null;
      if (disturb) {
        wall.x = b.x;
        shot = sim.spawnStandardAttack(foe);
        shot.x = b.x;
        shot.z = b.z;
        shot.vx = 0;
        shot.vz = -SKELLY_BALL_SPEED;
        shot.homingPhase = undefined;
      }
      const { landed, flown, events } = flyKnockBack(sim, b, disturb ? 'disturbed' : 'alone');
      assert.equal(wall.hitsLeft, wallHits, 'Its arc passes over the wall: no hit');
      assert.equal(foe.hp, foeHp, 'Nothing more to the one it hit');
      assert.equal(eventsOfType(events, 'bone_wall_hit').length, 0, 'No wall hit');
      if (shot) assert.ok(shot.vz === -SKELLY_BALL_SPEED && shot.vx === 0, 'The shot flew through it untouched');
      return { b: { ...b }, landed, flown, tick: sim.getState().tick - start };
    };
    const alone = run(false);
    const disturbed = run(true);
    assert.deepEqual(disturbed.b, { ...alone.b, airTimer: 0 }, 'The same knock-back');
    assert.deepEqual(disturbed.landed, alone.landed, 'The same landing (no spared shot)');
    assert.equal(disturbed.landed.sparedProjId, undefined, 'Nothing clashed with it');
    assert.equal(disturbed.tick, alone.tick, 'On the same live tick');
    assert.equal(disturbed.flown, alone.flown);
  }
  {
    const { sim, skelly, enemy: hen } = knockRig(21, 'hentopius');
    const { b } = throwUntilStopped(sim, skelly, 'under a Flick');
    // Its arc starts right in front of Hentopius: the C sits over it for the whole Flick window
    sim.spawnFlick(hen);
    const { events } = flyKnockBack(sim, b, 'under a Flick');
    assert.equal(eventsOfType(events, 'tentacle_deflect').length, 0, 'The Flick touches nothing');
  }
  {
    const { sim, skelly, enemy: gk } = knockRig(22, 'gods_knight');
    const { b } = throwUntilStopped(sim, skelly, 'over an Aegis');
    sim.spawnDivineAegis(gk);
    const hp = gk.hp;
    const { events } = flyKnockBack(sim, b, 'over an Aegis');
    assert.equal(eventsOfType(events, 'shield_deflect').length, 0, 'The Aegis blocks and parries nothing');
    assert.equal(gk.hp, hp, 'No damage to God\'s Knight');
  }
  report.push('inert in the air: wall under it, shot through it, Flick and Aegis over it -> same landing, nothing touched');

  // 25e. In the air it holds no skeleton slot: with it in the air a full pool of his own still spawns
  //      without recycling; landing into the full pool, its Skeleton recycles the oldest (the cap holds)
  {
    const { sim, skelly, enemy } = knockRig(5, 'cat');
    enemy.maxHp = 100000;
    enemy.hp = 100000;
    const { b } = throwUntilStopped(sim, skelly, 'pool');
    const parked: Skeleton[] = [];
    for (let k = 0; k < SKELETON_MAX_PER_TEAM; k++) {
      parked.push(privates(sim).spawnSkeleton(0, -4 + k * 0.9, 4, 'q', false, 0));
    }
    const ids = parked.map((s) => s.id);
    assert.equal(new Set(parked).size, SKELETON_MAX_PER_TEAM, 'Every one took a slot of its own');
    assert.equal(liveSkeletons(sim, 0).length, SKELETON_MAX_PER_TEAM, 'A full pool with it in the air');
    const { skel } = flyKnockBack(sim, b, 'pool');
    assert.equal(liveSkeletons(sim, 0).length, SKELETON_MAX_PER_TEAM, 'Landing: the cap holds');
    assert.equal(skel.id > Math.max(...ids), true, 'Its Skeleton is the newest');
    const live = new Set(liveSkeletons(sim, 0).map((s) => s.id));
    assert.equal(live.has(ids[0]), false, 'The oldest made room');
    assert.ok(ids.slice(1).every((id) => live.has(id)), 'The rest stand');
    report.push(`no slot in the air (${SKELETON_MAX_PER_TEAM} spawned meanwhile), cap on landing`);
  }

  // 25f. Seeded: over 30 seeds the knock-back spreads across MIN..MAX (uniform), a seed knocks back the
  //      same every time, each the full draw back down its lane
  {
    const draws: number[] = [];
    for (let seed = 1; seed <= 30; seed++) {
      const lane = (seed % 5) - 2;
      const once = () => {
        const { sim, skelly, enemy } = knockRig(seed, 'cat');
        skelly.x = lane;
        enemy.x = lane;
        const { b } = throwUntilStopped(sim, skelly, `seed ${seed}`);
        assertKnockBack(b, -1, 'hit', `seed ${seed}`);
        assert.ok(Math.abs(b.z - b.fromZ - b.distance) < 1e-9, `seed ${seed}: the full draw (no baseline in the way)`);
        const expectedX = skellyDirectHitHopX(lane, b.ballId, { minX: -ARENA_HALF_WIDTH, maxX: ARENA_HALF_WIDTH });
        assert.ok(Math.abs(b.x - expectedX) < 1e-9, `seed ${seed}: direct-hit off-lane hop`);
        return { ...b };
      };
      const first = once();
      assert.deepEqual(once(), first, `seed ${seed}: the same seed knocks back the same`);
      draws.push(first.distance);
    }
    const lo = Math.min(...draws);
    const hi = Math.max(...draws);
    assert.ok(
      lo < SKELLY_NON_BACKWALL_BOUNCE_MIN + 0.25 && hi > SKELLY_NON_BACKWALL_BOUNCE_MAX - 0.25,
      `Spread over the range (${lo.toFixed(2)}..${hi.toFixed(2)})`,
    );
    assert.ok(new Set(draws.map((d) => d.toFixed(6))).size >= 26, 'Seeds give different knock-backs');
    report.push(`30 seeds: ${lo.toFixed(2)}..${hi.toFixed(2)} back down its lane, repeatable`);
  }

  // 25g. Held between the baselines (projectile clashing disabled: no 0-1 forward pop to hold). A hit
  //      right in front of him is knocked back toward him and held on his own baseline (never behind
  //      him); a hit behind his baseline (the ball and the Cat there by hand) has nowhere back to go:
  //      airSec 0, landing on the next tick where it was stopped, no NaN, either side. Its lane is held a
  //      body's width inside the side walls (a guard: set by hand past where a ball rolls).
  for (const team of [0, 1] as const) {
    const pair: [string, string] = team === 0 ? ['skelly_belly', 'cat'] : ['cat', 'skelly_belly'];
    for (const where of ['hit in front of him', 'hit behind his baseline'] as const) {
      const sim = new GameSimulation(pair, { seed: 9 });
      sim.reset(pair, 'playing', 'classic');
      const skelly = sim.getFighterById(team);
      const cat = sim.getFighterById(team === 0 ? 1 : 0);
      const hisBaseline = team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z;
      skelly.x = 0;
      skelly.z = hisBaseline;
      const ball = sim.spawnSkeletonBall(skelly);
      const travel = Math.sign(ball.vz);
      if (where === 'hit in front of him') {
        cat.x = 0;
        cat.z = hisBaseline + travel * 1.2;
      } else {
        // (the Cat just behind his baseline, the ball by hand behind it, rolling into the Cat)
        cat.x = 0;
        cat.z = hisBaseline - travel * 0.5;
        ball.z = hisBaseline - travel * 0.9;
      }
      sim.drainEvents();
      const events = stepIdle(sim, 30, () => !ballAlive(sim, ball));
      assert.equal(bursts(events).length, 0);
      const label = `team ${team} ${where}`;
      const b = bounceOfBall(sim, ball, label);
      assertKnockBack(b, travel, 'hit', label, team);
      assert.equal(b.z, hisBaseline, `${label}: held on his baseline, never behind him`);
      assert.ok(b.distance > Math.abs(b.z - b.fromZ) + 1e-6, `${label}: a real draw, cut short by his baseline`);
      if (where === 'hit behind his baseline') {
        assert.equal(b.fromZ, hisBaseline, `${label}: stopped behind his baseline, held on it`);
        assert.ok(
          Math.abs(b.airSec - Math.abs(b.x - b.fromX) / SKELLY_BALL_SPEED) < 1e-9,
          `${label}: lateral-only hop flight`,
        );
      }
      const { flown, skel } = flyKnockBack(sim, b, label);
      if (b.airSec === 0) assert.equal(flown, 1, `${label}: down on the next live tick`);
      assert.ok(Number.isFinite(skel.x) && Number.isFinite(skel.z), `${label}: its Skeleton, no NaN`);
      assertInsideCourt(skel.x, skel.z, label);
    }
  }
  {
    // (a Mr. Eyeball set by hand past where a ball rolls: the ball rolling straight there, never into the wall)
    const { sim, skelly, enemy } = skellyRig('witch');
    assert.equal(sim.summonWinion(enemy), true);
    const eye = sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    assert.ok(eye);
    eye.attackTimer = 999;
    sim.getState().projectiles.length = 0;
    const outside = -(ARENA_HALF_WIDTH - 0.1);
    eye.x = outside;
    const ball = sim.spawnSkeletonBall(skelly);
    ball.x = outside;
    stepIdle(sim, 240, () => !ballAlive(sim, ball));
    const b = bounceOfBall(sim, ball, 'lane guard');
    assert.equal(b.cause, 'winion', 'lane guard: stopped by the Mr. Eyeball');
    assert.ok(Math.abs(b.fromX - outside) < 1e-9, 'Stopped outside the lane limit');
    assert.ok(Math.abs(b.x - -(ARENA_HALF_WIDTH - SKELETON_RADIUS)) < 1e-9, "Lands a body's width inside the wall");
    flyKnockBack(sim, b, 'lane guard');
  }
  report.push('held on his baseline (a hit in front of him; one behind it: 0 flight, no NaN), either side; lane guard');

  // PROJECTILE CLASHING DISABLED (kept commented, not deleted, in case it returns): the old clash
  // baseline-hold test and its ball-vs-ball lane guard.
  // // 25g. A clash right in front of him pops its Skeleton forward into the court, never behind him (the
  // //      old knock-back's baseline hold). Held between the baselines: a clash at the enemy's baseline (the
  // //      ball already past it, short of the back wall) pops 0 (held there): airSec 0, landing on the next
  // //      tick where it was stopped, its spared shot intact, no NaN, either side. A 0 draw anywhere lands
  // //      on the spot the same way. Its lane is held a body's width inside the side walls (a guard: set
  // //      by hand past where a ball rolls).
  // for (const team of [0, 1] as const) {
  //   const pair: [string, string] = team === 0 ? ['skelly_belly', 'cat'] : ['cat', 'skelly_belly'];
  //   for (const where of ['in front of him', 'at their baseline', 'zero draw'] as const) {
  //     const sim = new GameSimulation(pair, { seed: 9 });
  //     sim.reset(pair, 'playing', 'classic');
  //     const skelly = sim.getFighterById(team);
  //     const cat = sim.getFighterById(team === 0 ? 1 : 0);
  //     skelly.x = 0;
  //     // (out of the ball's lane: it must meet the shot, not the Cat)
  //     cat.x = where === 'in front of him' ? 0 : 4;
  //     sim.drainEvents();
  //     const ball = sim.spawnSkeletonBall(skelly);
  //     const travel = Math.sign(ball.vz);
  //     const theirBaseline = team === 0 ? P2_BASELINE_Z : P1_BASELINE_Z;
  //     if (where === 'at their baseline') ball.z = theirBaseline + travel * 0.6;
  //     if (where === 'zero draw') {
  //       ball.z = 0;
  //       // (a test handle on this throwaway match's RNG: the clash's one draw comes out 0)
  //       (sim as unknown as { nextRandom: () => number }).nextRandom = () => 0;
  //     }
  //     const shot = sim.spawnStandardAttack(cat);
  //     shot.x = ball.x;
  //     shot.z = where === 'in front of him' ? ball.z + skelly.facingZ * 1.2 : ball.z + travel * 0.5;
  //     shot.vx = 0;
  //     shot.homingPhase = undefined;
  //     const events = stepIdle(sim, 30, () => !ballAlive(sim, ball));
  //     assert.equal(bursts(events).length, 0);
  //     const label = `team ${team} ${where}`;
  //     const b = bounceOfBall(sim, ball, label);
  //     assertKnockBack(b, travel, 'clash', label, team);
  //     assert.equal(b.sparedProjId, shot.id, `${label}: carries the shot`);
  //     if (where === 'in front of him') {
  //       assert.ok((b.z - b.fromZ) * travel >= -1e-12, `${label}: on toward the enemy, never behind him`);
  //       assert.ok(Math.abs(b.z - b.fromZ - travel * b.distance) < 1e-9, `${label}: its full draw (nothing in the way)`);
  //     } else {
  //       if (where === 'at their baseline') {
  //         assert.equal(b.fromZ, theirBaseline, `${label}: stopped past their baseline, held on it`);
  //         assert.equal(b.z, theirBaseline, `${label}: lands on their baseline`);
  //         assert.ok(b.distance > 1e-6, `${label}: a real draw, cut to nothing`);
  //       } else {
  //         assert.equal(b.distance, 0, `${label}: drew 0`);
  //         assert.equal(b.z, b.fromZ, `${label}: on the spot`);
  //       }
  //       assert.equal(b.airSec, 0, `${label}: no flight`);
  //       const { flown, skel } = flyKnockBack(sim, b, label);
  //       assert.equal(flown, 1, `${label}: down on the next live tick`);
  //       assert.ok(Number.isFinite(skel.x) && Number.isFinite(skel.z), `${label}: its Skeleton, no NaN`);
  //       assert.equal(skel.sparedProjId, shot.id, `${label}: still sparing the shot`);
  //       continue;
  //     }
  //     flyKnockBack(sim, b, label);
  //   }
  // }
  // {
  //   const sim = new GameSimulation(['skelly_belly', 'skelly_belly'], { seed: 12 });
  //   sim.reset(['skelly_belly', 'skelly_belly'], 'playing', 'classic');
  //   const a = sim.getFighterById(0);
  //   const c = sim.getFighterById(1);
  //   a.x = 0;
  //   c.x = 0;
  //   sim.drainEvents();
  //   const ballA = sim.spawnSkeletonBall(a);
  //   const ballC = sim.spawnSkeletonBall(c);
  //   for (const ball of [ballA, ballC]) ball.x = -(ARENA_HALF_WIDTH - 0.1);
  //   ballC.z = ballA.z - 1.2;
  //   stepIdle(sim, 30, () => !ballAlive(sim, ballA));
  //   for (const ball of [ballA, ballC]) {
  //     const b = bounceOfBall(sim, ball, 'lane guard');
  //     assert.ok(Math.abs(b.fromX - -(ARENA_HALF_WIDTH - 0.1)) < 1e-9, 'Stopped outside the lane limit');
  //     assert.ok(Math.abs(b.x - -(ARENA_HALF_WIDTH - SKELETON_RADIUS)) < 1e-9, 'Lands a body\'s width inside the wall');
  //   }
  // }
  // report.push('forward in front of him, 0 at their baseline, 0 draw on the spot (no NaN), either side; lane guard');

  // 25h. A Solar Wind catches it like any ball: SOLAR_WIND_SPEED_MULT of its speed, bent outward, one
  //      SOLAR_WIND_SHRINK_MULT step at a time (no Skeleton while it burns), until it is under
  //      SOLAR_WIND_BURN_SIZE: it burns away ('wind_burn'), and its Skeleton pops out that same tick right
  //      where it burned ('solar_wind', no knock-back), at full size. A Soul Siphon still eats it and it
  //      bursts open on the spot (no knock-back).
  const windRig = (seed: number) => {
    const rig = knockRig(seed, 'sun');
    rig.enemy.wCooldown = 0;
    rig.sim.stepWithInputs([IDLE, PRESS_W], dt);
    assert.equal(rig.enemy.sunWindArmed, true, 'Solar Wind armed');
    rig.sim.drainEvents();
    return { ...rig, sun: rig.enemy, ball: rig.sim.spawnSkeletonBall(rig.skelly) };
  };
  const windSteps = Math.ceil(Math.log(SOLAR_WIND_BURN_SIZE / SKELLY_BALL_RADIUS) / Math.log(SOLAR_WIND_SHRINK_MULT));
  {
    const { sim, ball } = windRig(3);
    let last = { x: ball.x, z: ball.z };
    let lastRadius = ball.radius;
    let shrinks = 0;
    let caught = false;
    let bent = false;
    let gone: SimEvent[] = [];
    stepIdle(sim, 600, (ev) => {
      if (!ballAlive(sim, ball)) {
        gone = ev;
        return true;
      }
      assert.equal(bursts(ev).length, 0, 'Solar Wind: no Skeleton while it burns');
      if (ball.windBaseSpeed !== undefined) {
        caught = true;
        bent ||= Math.abs(ball.vx) > 1e-6;
        assert.ok(
          Math.abs(Math.hypot(ball.vx, ball.vz) - SKELLY_BALL_SPEED * SOLAR_WIND_SPEED_MULT) < 1e-9,
          'Solar Wind: slowed like any ball',
        );
      }
      if (ball.radius < lastRadius - 1e-12) {
        shrinks += 1;
        assert.ok(Math.abs(ball.radius - lastRadius * SOLAR_WIND_SHRINK_MULT) < 1e-9, 'Solar Wind: one shrink step at a time');
        lastRadius = ball.radius;
      }
      last = { x: ball.x, z: ball.z };
      return false;
    });
    assert.ok(caught && bent, 'Solar Wind: caught, slowed and bent outward');
    assert.ok(!ballAlive(sim, ball), 'Solar Wind: burned away');
    assert.ok(lastRadius >= SOLAR_WIND_BURN_SIZE && ball.radius < SOLAR_WIND_BURN_SIZE, 'Solar Wind: burned past the burn size');
    assert.equal(shrinks + 1, windSteps, `Solar Wind: burned on its ${windSteps}th shrink step`);
    const burnAt = gone.findIndex((e) => e.type === 'wind_burn');
    assert.ok(burnAt >= 0, "Solar Wind: its 'wind_burn'");
    const lands = bursts(gone);
    assert.equal(lands.length, 1, 'Solar Wind: its Skeleton pops out the tick it burns');
    assert.equal(lands[0].cause, 'solar_wind');
    assert.ok(gone.indexOf(lands[0]) > burnAt, 'Burned, then its Skeleton');
    assert.equal(bouncesOf(sim).length, 0, 'Solar Wind: no knock-back');
    assert.ok(Math.abs(lands[0].x - last.x) < 1e-9 && Math.abs(lands[0].z - last.z) < 1e-9, 'Solar Wind: right where it burned');
    const skels = liveSkeletons(sim, 0);
    assert.equal(skels.length, 1, 'Solar Wind: its Skeleton');
    assert.equal(skels[0].sourceProjId, ball.id, "Solar Wind: the ball's own Skeleton (Q's credit)");
    assert.ok(skels[0].radius === SKELETON_RADIUS && skels[0].sizeMult === 1, 'Solar Wind: its Skeleton at full size');
    report.push(
      `Solar Wind: burned away on shrink step ${windSteps} (radius ${ball.radius.toFixed(3)}), its Skeleton popping out there at full size`,
    );
  }
  // 25h'. A ball the wind lets go of before it burns flies on shrunk at its full speed; stopped by a hit,
  //       it is knocked back like any and lands into a full-size Skeleton
  {
    const { sim, sun, ball } = windRig(5);
    stepIdle(sim, 600, () => ball.radius < SKELLY_BALL_RADIUS * SOLAR_WIND_SHRINK_MULT ** 2 + 1e-9);
    assert.ok(ballAlive(sim, ball) && ball.windBaseSpeed !== undefined, 'Shrunk twice, still in the wind');
    const shrunk = ball.radius;
    sun.sunWindTimer = 1e-9; // the wind ends next tick
    stepIdle(sim, 10, () => ball.windBaseSpeed === undefined);
    assert.equal(sun.sunWindArmed, false, 'The wind ended');
    assert.ok(ballAlive(sim, ball) && ball.windBaseSpeed === undefined, 'Let go of');
    assert.ok(Math.abs(Math.hypot(ball.vx, ball.vz) - SKELLY_BALL_SPEED) < 1e-9, 'Its full speed back');
    assert.equal(ball.radius, shrunk, 'Still shrunk');
    // Straight down at Sun from here
    ball.vx = 0;
    ball.vz = -SKELLY_BALL_SPEED;
    sun.x = ball.x;
    const events = stepIdle(sim, 240, () => !ballAlive(sim, ball));
    assert.equal(bursts(events).length, 0, 'Let go of: no Skeleton where it was stopped');
    assert.ok(!events.some((e) => e.type === 'wind_burn'), 'Let go of: never burned');
    const b = bounceOfBall(sim, ball, 'let go of');
    assertKnockBack(b, -1, 'hit', 'let go of');
    const { skel } = flyKnockBack(sim, b, 'let go of');
    assert.ok(skel.radius === SKELETON_RADIUS && skel.sizeMult === 1, 'Let go of: a full-size Skeleton off the shrunk ball');
    report.push(`let go of by the wind at radius ${shrunk.toFixed(3)}: knocked back off a hit, a full-size Skeleton`);
  }
  {
    const { sim, skelly, enemy: demzo } = knockRig(4, 'demzo');
    demzo.hp = 80;
    demzo.wCooldown = 0;
    sim.stepWithInputs([IDLE, PRESS_W], dt);
    assert.equal(demzo.demzoSiphonArmed, true, 'Soul Siphon armed');
    sim.drainEvents();
    const ball = sim.spawnSkeletonBall(skelly);
    let gone: SimEvent[] = [];
    stepIdle(sim, 240, (ev) => {
      if (ballAlive(sim, ball)) return false;
      gone = ev;
      return true;
    });
    assert.ok(gone.some((e) => e.type === 'soul_eat'), 'Soul Siphon: eaten');
    const lands = bursts(gone);
    assert.equal(lands.length, 1, 'Soul Siphon: bursts the tick it is eaten');
    assert.equal(lands[0].cause, 'siphon');
    assert.equal(bouncesOf(sim).length, 0, 'Soul Siphon: no knock-back');
    assert.equal(liveSkeletons(sim, 0).length, 1, 'Soul Siphon: its Skeleton');
  }
  report.push('Soul Siphon: burst on the spot');

  // 25i. A reset clears it in the air; a KO clears it, and a KO-ing hit knocks nothing back
  {
    const { sim, skelly } = knockRig(6, 'cat');
    throwUntilStopped(sim, skelly, 'before a reset');
    sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    assert.equal(bouncesOf(sim).length, 0, 'A reset clears it');
    assert.equal(bursts(stepIdle(sim, 120)).length, 0, 'Nothing lands after the reset');
  }
  {
    const { sim, skelly, enemy } = knockRig(6, 'cat');
    enemy.hp = SKELLY_BALL_DAMAGE;
    const ball = sim.spawnSkeletonBall(skelly);
    let most = 0;
    const events = stepIdle(sim, 240, () => {
      most = Math.max(most, bouncesOf(sim).length);
      return !ballAlive(sim, ball);
    });
    assert.ok(events.some((e) => e.type === 'ko'), 'KO');
    events.push(...stepIdle(sim, 120, () => (most = Math.max(most, bouncesOf(sim).length)) < 0));
    assert.equal(most, 0, 'A KO-ing hit knocks nothing back');
    assert.equal(bursts(events).length, 0, 'And nothing lands');
  }
  {
    const { sim, skelly, enemy } = knockRig(6, 'cat');
    enemy.hp = SKELLY_BALL_DAMAGE * 2;
    const first = sim.spawnSkeletonBall(skelly);
    const second = sim.spawnSkeletonBall(skelly);
    second.z = first.z - Math.sign(first.vz) * 1.0;
    let inAir = 0;
    const events = stepIdle(sim, 240, (ev) => {
      if (!ev.some((e) => e.type === 'ko')) {
        inAir = bouncesOf(sim).length;
        return false;
      }
      return true;
    });
    assert.ok(events.some((e) => e.type === 'ko'), 'The second ball KOs');
    assert.equal(inAir, 1, 'The first one was in the air');
    assert.equal(bouncesOf(sim).length, 0, 'The KO cleared it');
    events.push(...stepIdle(sim, 120));
    assert.equal(bursts(events).length, 0, 'Nothing lands after the KO');
    assert.equal(liveSkeletons(sim, 0).length, 0, 'No Skeleton');
  }
  report.push('reset / KO clear it, KO-ing hit: none');

  // 25j. Same seed, same knock-backs: bit-identical fresh, after a reset and through snapshots (an
  //      older snapshot without the field: none in the air); another seed knocks back differently
  const runSeed = (sim: Sim): { hashes: string[]; landed: number } => {
    sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    const skelly = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    skelly.x = 0;
    cat.x = 0;
    cat.maxHp = 100000;
    cat.hp = 100000;
    const hashes: string[] = [];
    let landed = 0;
    for (let t = 0; t < 600; t++) {
      if (t % 90 === 0) sim.spawnSkeletonBall(skelly);
      sim.stepWithInputs([IDLE, IDLE], dt);
      landed += bursts(sim.drainEvents()).length;
      hashes.push(createHash('sha1').update(JSON.stringify(sim.getState())).digest('hex'));
    }
    return { hashes, landed };
  };
  const a = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 31 }));
  const b = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 31 }));
  const reused = new GameSimulation(['skelly_belly', 'cat'], { seed: 31 });
  runSeed(reused);
  const c = runSeed(reused);
  const other = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 32 }));
  assert.ok(a.landed >= 4, `The run knocks back and lands balls (${a.landed})`);
  assert.deepEqual(a.hashes, b.hashes, 'Same seed: bit-identical');
  assert.deepEqual(a.hashes, c.hashes, 'Same seed after a reset: bit-identical');
  assert.notDeepEqual(a.hashes, other.hashes, 'Another seed: other knock-backs');
  {
    const host = knockRig(33, 'cat');
    const { b: hb } = throwUntilStopped(host.sim, host.skelly, 'host');
    waitOutHitstop(host.sim);
    stepIdle(host.sim, 5);
    assert.ok(hb.airTimer > 0 && hb.airTimer < hb.airSec, 'Part-way through its flight');
    const snap = host.sim.exportSnapshot();
    assert.deepEqual(snap.skellyBounces, [hb], 'In the snapshot');
    assert.notEqual(snap.skellyBounces?.[0], hb, 'As a copy');
    const guest = new GameSimulation(['skelly_belly', 'cat'], { seed: 99 });
    guest.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    guest.applySnapshot(snap);
    const gb = guest.getState().skellyBounces[0];
    assert.deepEqual(guest.getState().skellyBounces, host.sim.getState().skellyBounces, 'Applied: the same flight');
    assert.notEqual(gb, snap.skellyBounces?.[0], 'Applied as a copy');
    const hostLand = flyKnockBack(host.sim, hb, 'host');
    const guestLand = flyKnockBack(guest, gb, 'guest');
    assert.equal(guestLand.flown, hostLand.flown, 'Lands on the same tick');
    assert.deepEqual(guestLand.landed, hostLand.landed, 'The same landing');
    assert.equal(guest.getState().rngState, host.sim.getState().rngState, 'The RNG in step');
  }
  {
    const { sim, skelly } = knockRig(34, 'cat');
    const { b: live } = throwUntilStopped(sim, skelly, 'copied');
    const copy = sim.getSnapshot();
    assert.deepEqual(copy.skellyBounces, [live], 'getSnapshot carries it');
    assert.notEqual(copy.skellyBounces[0], live, 'As a copy');
    copy.skellyBounces[0].x = 99;
    assert.notEqual(live.x, 99, 'Never aliasing the running match');
  }
  {
    const { sim, skelly } = knockRig(35, 'cat');
    throwUntilStopped(sim, skelly, 'older snapshot');
    const old = sim.exportSnapshot();
    delete old.skellyBounces;
    const guest = new GameSimulation(['skelly_belly', 'cat'], { seed: 35 });
    guest.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    guest.applySnapshot(old);
    assert.equal(guest.getState().skellyBounces.length, 0, 'An older snapshot: none in the air');
    assert.equal(bursts(stepIdle(guest, 120)).length, 0, 'Nothing lands');
  }
  report.push(`same seed bit-identical (fresh/reset/snapshot, ${a.landed} landed), other seed differs`);
  return report.join('; ');
}

/**
 * 26. W Bone Wall break/expiry spawns are regular 1st-life skeletons (`noSkull: false`, `revived: false`,
 *     not hunters): they drop a Skull Marker when killed (by a shot or a Mr. Eyeball's eyeball) or
 *     crumbling on their last hit (on a warrior, a Mr. Eyeball or an enemy Bone Wall), while still going
 *     to heaven on Divine Aegis or walking past the far baseline unlatched. Requiem spawner pops stay
 *     2nd-life hunters (`revived: true`, `noSkull: true`) that go to heaven however they end. Snapshots
 *     still carry `noSkull` (an older snapshot without it: unflagged).
 */
function verifyBoneWallSkeletonsHeaven(): string {
  const report: string[] = [];
  const dt = SIMULATION_STEP_SEC;
  /** A W skeleton as a Bone Wall break/expiry spawns it: regular 1st-life (`noSkull: false`) */
  const wSkel = (sim: Sim, x: number, z: number) => privates(sim).spawnSkeleton(0, x, z, 'w', false, 0, false);
  /** Gone to heaven where it was: one Heaven Ascension, no skeleton_death, no Skull Marker */
  const assertHeaven = (sim: Sim, skel: Skeleton, events: readonly SimEvent[], label: string) => {
    assert.equal(skel.active, false, `${label}: gone`);
    const gone = skeletonRemovals(events);
    assert.equal(gone.length, 1, `${label}: removed once`);
    assert.equal(gone[0].type, 'heaven_ascension', `${label}: to heaven`);
    assert.equal(teamSkulls(sim, 0).length, 0, `${label}: no Skull Marker`);
  };
  /** Normal 1st-life death: one skeleton_death, no heaven_ascension, 1 Skull Marker dropped */
  const assertSkullDrop = (sim: Sim, skel: Skeleton, events: readonly SimEvent[], label: string) => {
    assert.equal(skel.active, false, `${label}: gone`);
    const gone = skeletonRemovals(events);
    assert.equal(gone.length, 1, `${label}: removed once`);
    assert.equal(gone[0].type, 'skeleton_death', `${label}: dies normally`);
    assert.equal(teamSkulls(sim, 0).length, 1, `${label}: drops a Skull Marker`);
  };

  // 26a. His wall's break and its expiry spawn regular 1st-life W skeletons (`noSkull: false`, not
  //      hunters, full HP, no hits yet); a Requiem pop stays flagged `noSkull: true` & `revived: true`
  for (const how of ['break', 'expire'] as const) {
    const { sim, skelly } = skellyRig('cat');
    assert.equal(sim.summonBoneWall(skelly), true);
    const wall = teamWall(sim, 0);
    assert.ok(wall);
    sim.drainEvents();
    if (how === 'break') r3(sim).hitBoneWall(wall, 999, false);
    else wall.maxDuration = wall.age + dt / 2;
    const events = stepIdle(sim, 1);
    const brk = eventsOfType(events, 'bone_wall_break');
    assert.equal(brk.length, 1, `${how}: the wall comes down`);
    assert.equal(brk[0].expired, how === 'expire');
    const expectedCount = how === 'expire' ? BONE_WALL_EXPIRE_SPAWN_SKELETONS : BONE_WALL_BREAK_SPAWN_SKELETONS;
    assert.equal(
      sim.getState().skellyBounces.filter((b) => b.boneWall && b.team === 0).length,
      expectedCount,
      `${how}: launches ${expectedCount} airborne Skeleton(s) forward`,
    );
    stepIdle(sim, 40, () => sim.getState().skellyBounces.length === 0);
    const skels = liveSkeletons(sim, 0).filter((s) => s.sourceSlot === 'w');
    assert.equal(skels.length, expectedCount, `${how}: spawns ${expectedCount} Skeleton(s) after touchdown`);
    for (const s of skels) {
      assert.equal(s.noSkull, false, `${how}: drops skull when dead`);
      assert.equal(s.revived, false, `${how}: first life`);
      assert.equal(Boolean(s.hunter), false, `${how}: regular skeleton (not hunter)`);
      assert.equal(s.hp, SKELETON_HP, `${how}: full HP`);
      assert.equal(s.hitCount, 0, `${how}: no hits yet`);
    }
  }
  {
    const { sim, skelly } = skellyRig('cat');
    assert.equal(sim.summonBoneWall(skelly), true);
    const wall = teamWall(sim, 0);
    assert.ok(wall);
    wall.maxDuration = 999;
    skelly.ultCooldown = 0;
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, true, 'Requiem on');
    stepIdle(sim, Math.round(REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC / dt) + 5, (ev) => ev.some((e) => e.type === 'requiem_revive'));
    const pop = liveSkeletons(sim, 0).find((s) => s.sourceSlot === 'e');
    assert.ok(pop, 'A Requiem pop');
    assert.equal(pop.noSkull, true, 'Requiem pop: never a skull');
    assert.equal(pop.revived, true, 'Requiem pop: second life');
    // Requiem off (no more pops), and out from beside the bones before the shot meets it
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, false);
    stepIdle(sim, 15);
    assert.equal(pop.active, true);
    const shot = sim.spawnStandardAttack(sim.getFighterById(1));
    shot.x = pop.x;
    shot.z = pop.z - 1.2;
    shot.vx = 0;
    shot.homingPhase = undefined;
    const events = stepIdle(sim, 60, () => !pop.active);
    assertHeaven(sim, pop, events, 'Requiem pop shot');
  }
  report.push(`break / expiry -> W regular 1st-life (skull on death), Requiem pop noSkull hunter`);

  // 26b. W Bone Wall skeleton killed: by a shot, by a Mr. Eyeball's eyeball -> drops Skull Marker
  {
    const { sim, enemy } = skellyRig('cat');
    const skel = wSkel(sim, 0, 0);
    const shot = sim.spawnStandardAttack(enemy);
    shot.x = skel.x;
    shot.z = skel.z - 1.2;
    shot.vx = 0;
    shot.homingPhase = undefined;
    const events = stepIdle(sim, 60, () => !skel.active);
    assertSkullDrop(sim, skel, events, 'killed by a shot');
  }
  {
    const rig = skellyRig('witch');
    assert.equal(rig.sim.summonWinion(rig.enemy), true);
    const eye = rig.sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    assert.ok(eye);
    assert.ok(rig.sim.getState().projectiles.some((p) => p.ownerTeam === 1), 'It spat');
    const skel = wSkel(rig.sim, eye.x, eye.z + 3);
    const events = stepIdle(rig.sim, 120, () => !skel.active);
    assert.equal(skel.latched, false, 'Killed by the eyeball before it latched');
    assertSkullDrop(rig.sim, skel, events, "killed by Mr. Eyeball's eyeball");
    assert.equal(eye.active, true);
  }
  report.push('W shot / eyeball kill -> skull');

  // 26c. W Bone Wall skeleton crumbling on its last hit: on a warrior, a Mr. Eyeball, an enemy Bone Wall
  //      (a real one: his own wall broken, its skeleton marching onto the enemy's) -> drops Skull Marker
  const crumbleOut = (sim: Sim, skel: Skeleton, label: string) => {
    const events = stepIdle(sim, 600, () => !skel.active);
    assert.equal(skel.hitCount, SKELETON_MAX_HITS, `${label}: after its last hit`);
    assertSkullDrop(sim, skel, events, label);
  };
  {
    const { sim, enemy } = skellyRig('cat');
    enemy.maxHp = 100000;
    enemy.hp = 100000;
    const skel = wSkel(sim, 0, enemy.z + 3);
    stepIdle(sim, 120, () => skel.latched);
    assert.ok(skel.latched && skel.latchTargetId === 0, 'Latched on the warrior');
    crumbleOut(sim, skel, 'crumbled on a warrior');
  }
  {
    const rig = skellyRig('witch');
    assert.equal(rig.sim.summonWinion(rig.enemy), true);
    const eye = rig.sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    assert.ok(eye);
    eye.attackTimer = 999;
    eye.hp = 99;
    rig.sim.getState().projectiles.length = 0;
    const skel = wSkel(rig.sim, eye.x, eye.z + 3);
    stepIdle(rig.sim, 120, () => skel.latched);
    assert.equal(skel.latchTargetId, eye.id, 'Latched on the Mr. Eyeball');
    crumbleOut(rig.sim, skel, 'crumbled on a Mr. Eyeball');
    assert.equal(eye.active, true);
  }
  {
    const { sim, skelly, wall } = mirrorWallRig();
    wall.hitsLeft = 99;
    wall.maxHits = 99;
    assert.equal(sim.summonBoneWall(skelly), true);
    const own = teamWall(sim, 0);
    assert.ok(own);
    r3(sim).hitBoneWall(own, 999, false);
    stepIdle(sim, 40, () => sim.getState().skellyBounces.length === 0);
    const spawned = liveSkeletons(sim, 0).filter((s) => s.sourceSlot === 'w');
    const [skel] = spawned;
    for (const extra of spawned.slice(1)) extra.active = false;
    assert.ok(skel && !skel.noSkull && !skel.revived && !skel.hunter, "His broken wall's regular skeleton");
    skel.x = wall.x;
    skel.z = wall.z + 2.2;
    skel.dirX = 0;
    skel.dirZ = -1;
    stepIdle(sim, 240, () => skel.latched);
    assert.equal(skel.latchTargetId, wall.id, "Latched on the enemy's Bone Wall");
    crumbleOut(sim, skel, 'crumbled on a Bone Wall');
    assert.equal(wall.active, true);
  }
  report.push('W crumble on warrior / eye / wall -> skull');

  // 26d. A Divine Aegis; past the far baseline unlatched (as before, every skeleton goes to heaven)
  {
    const { sim, enemy: gk } = skellyRig('gods_knight');
    sim.spawnDivineAegis(gk);
    const skel = wSkel(sim, 0, gk.z + 2.6);
    const events = stepIdle(sim, 120, () => !skel.active);
    assertHeaven(sim, skel, events, 'Divine Aegis');
  }
  {
    const { sim, enemy } = skellyRig('cat');
    enemy.x = PLAYER_MAX_X;
    const skel = wSkel(sim, -PLAYER_MAX_X, 0);
    const events = stepIdle(sim, 600, () => !skel.active);
    assertHeaven(sim, skel, events, 'far baseline');
  }
  report.push('Aegis / far baseline -> heaven');

  // 26e. A W one is any regular first-life skeleton: it marches, latches and swings exactly as a Q one,
  //      takes a slot (a full pool recycles the oldest, no skull), and a Q one killed still leaves its skull
  {
    const trace = (slot: 'q' | 'w') => {
      const { sim, enemy } = skellyRig('cat');
      enemy.maxHp = 100000;
      enemy.hp = 100000;
      const skel = privates(sim).spawnSkeleton(0, 1, enemy.z + 4, slot, false, 0, false);
      const path: number[] = [];
      let dealt = 0;
      for (let i = 0; i < 600 && skel.active; i++) {
        const hp = enemy.hp;
        sim.stepWithInputs([IDLE, IDLE], dt);
        sim.drainEvents();
        dealt += hp - enemy.hp;
        path.push(skel.x, skel.z, skel.latched ? 1 : 0, skel.hitCount);
      }
      return { path, dealt };
    };
    const q = trace('q');
    const w = trace('w');
    assert.deepEqual(w.path, q.path, 'A W one marches, latches and swings as a Q one');
    assert.equal(w.dealt, q.dealt, 'For the same damage');
    assert.ok(q.dealt > 0, 'It swung');
  }
  {
    const { sim } = skellyRig('cat');
    const parked = Array.from({ length: SKELETON_MAX_PER_TEAM }, (_, k) => wSkel(sim, -4 + k * 0.9, 5));
    const ids = parked.map((s) => s.id);
    assert.equal(liveSkeletons(sim, 0).length, SKELETON_MAX_PER_TEAM, 'A full pool of W ones');
    const extra = wSkel(sim, 0, 4);
    const live = new Set(liveSkeletons(sim, 0).map((s) => s.id));
    assert.equal(live.size, SKELETON_MAX_PER_TEAM, 'The cap holds');
    assert.equal(live.has(ids[0]), false, 'The oldest made room');
    assert.equal(live.has(extra.id), true);
    assert.equal(teamSkulls(sim, 0).length, 0, 'Recycled: no skull');
    stepIdle(sim, 1);
    assert.equal(sim.getState().fightersHud[0].skeletonCount, SKELETON_MAX_PER_TEAM, 'The HUD counts them');
  }
  {
    const { sim, enemy } = skellyRig('cat');
    const skel = privates(sim).spawnSkeleton(0, 0, 0, 'q', false, 0);
    assert.equal(skel.noSkull, false, 'A Q one is not flagged');
    const shot = sim.spawnStandardAttack(enemy);
    shot.x = skel.x;
    shot.z = skel.z - 1.2;
    shot.vx = 0;
    shot.homingPhase = undefined;
    const events = stepIdle(sim, 60, () => !skel.active);
    assert.equal(eventsOfType(events, 'skeleton_death').length, 1, 'Q: dies');
    assert.equal(eventsOfType(events, 'heaven_ascension').length, 0, 'Q: not to heaven');
    assert.equal(teamSkulls(sim, 0).length, 1, 'Q: its Skull Marker');
  }
  report.push('W matches Q (path, swings, cap, skull), Q keeps its skull');

  // 26f. Snapshots carry the `noSkull` flag (used by Requiem spawner pops); an older snapshot without it: unflagged
  {
    const { sim } = skellyRig('cat');
    const skel = privates(sim).spawnSkeleton(0, 0, 3, 'e', true, 0, true);
    assert.equal(sim.getSnapshot().skeletons.find((s) => s.id === skel.id)?.noSkull, true, 'getSnapshot carries it');
    const snap = sim.exportSnapshot();
    const guest = new GameSimulation(['skelly_belly', 'cat']);
    guest.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    guest.applySnapshot(snap);
    assert.equal(guest.getState().skeletons.find((s) => s.active && s.id === skel.id)?.noSkull, true, 'A snapshot carries it');
    for (const s of snap.skeletons ?? []) delete (s as { noSkull?: boolean }).noSkull;
    guest.applySnapshot(snap);
    assert.equal(guest.getState().skeletons.find((s) => s.active && s.id === skel.id)?.noSkull, false, 'An older snapshot: unflagged');
  }
  report.push('snapshots carry noSkull');
  return report.join('; ');
}

/**
 * 26b. Skull cap hard invariant (`SKULL_MAX_PER_TEAM = 10`) & oldest-first Requiem revive order:
 *      Skelly Belly never has more than SKULL_MAX_PER_TEAM active Skull Markers on the ground — across
 *      direct spawns, mixed real combat drops (Q back-wall shatters, Q skeleton kills, W Bone Wall
 *      break/expiry skeleton kills & crumbles), and full 1v1 / 2v2 AI matches — and Requiem always
 *      revives the soonest-to-expire skull first even when a younger skull sits closer to him.
 */
function verifySkullCapMax6(): string {
  const dt = SIMULATION_STEP_SEC;
  const cap = SKULL_MAX_PER_TEAM;
  assert.equal(cap, 10, 'SKULL_MAX_PER_TEAM is 10');
  assert.ok(REQUIEM_ARMY_SKULLS <= cap, 'REQUIEM_ARMY_SKULLS does not exceed SKULL_MAX_PER_TEAM');

  // 0. Requiem revives the oldest / soonest-to-expire skull first, even if a younger skull is closer
  {
    const { sim, skelly } = skellyRig('cat');
    skelly.x = 0;
    const nearFresh = r3(sim).spawnSkullMarker(0, 0, 5.5); // right next to skelly (z = 6.2)
    const farOld = r3(sim).spawnSkullMarker(0, 3.5, -5.0); // far across the court
    assert.ok(nearFresh && farOld);
    stepIdle(sim, Math.round(SKULL_TRANSITION_SEC / dt) + 2);
    nearFresh.lifeTimer = 8.0;
    farOld.lifeTimer = 1.5;
    sim.drainEvents();
    assert.equal(r3(sim).reviveClosestSkull(skelly), true, 'First revive succeeds');
    const rev1 = eventsOfType(sim.drainEvents(), 'requiem_revive');
    assert.equal(rev1.length, 1);
    assert.equal(rev1[0].z, -5.0, 'Revived far oldest skull (lifeTimer=1.5) before closer younger skull (lifeTimer=8.0)');
    assert.equal(farOld.active, false);
    assert.equal(nearFresh.active, true);
    assert.equal(r3(sim).reviveClosestSkull(skelly), true, 'Second revive takes remaining skull');
    const rev2 = eventsOfType(sim.drainEvents(), 'requiem_revive');
    assert.equal(rev2[0].z, 5.5);
  }

  // 1. Direct spawning past cap: evicts oldest / soonest-expiring skulls first (even if they sit forward)
  {
    const { sim } = skellyRig('cat');
    const spawned: SkullMarker[] = [];
    for (let k = 0; k < cap; k++) {
      // Put skull #2 forward at z = -5 with the lowest remaining lifeTimer (closest to expiring)
      const sk = r3(sim).spawnSkullMarker(0, -3.5 + k * 0.75, k === 2 ? -5 : 4.5);
      assert.ok(sk);
      spawned.push(sk);
    }
    stepIdle(sim, Math.round(SKULL_TRANSITION_SEC / dt) + 2);
    for (let k = 0; k < cap; k++) spawned[k].lifeTimer = k === 2 ? 1.0 : 8.0 - k * 0.2;
    sim.drainEvents();
    // (cap + 1)th skull in the back (z = 5) still evicts skull #2 (forward at z = -5, closest to expiring!)
    const added = r3(sim).spawnSkullMarker(0, 0, 5);
    assert.ok(added, 'New skull always gets a slot');
    assert.equal(teamSkulls(sim, 0).length, cap, `Active count remains capped at ${cap}`);
    const up = eventsOfType(sim.drainEvents(), 'heaven_ascension');
    assert.equal(up.length, 1, 'Exactly one skull ascended');
    assert.equal(up[0].z, -5, 'Evicted the soonest-expiring skull even though it sat forward');

    // Spawning 4 more skulls keeps cap strictly at cap with 4 more ascensions
    let moreAsc = 0;
    for (let k = 0; k < 4; k++) {
      r3(sim).spawnSkullMarker(0, -2 + k, 3);
      assert.ok(teamSkulls(sim, 0).length <= cap, `Extra spawn #${k + 1}: active <= ${cap}`);
      moreAsc += eventsOfType(sim.drainEvents(), 'heaven_ascension').length;
    }
    assert.equal(teamSkulls(sim, 0).length, cap, `Still exactly ${cap} active skulls`);
    assert.equal(moreAsc, 4, `4 more oldest skulls ascended to maintain the ${cap}-skull cap`);
  }

  // 2. Mixed real combat drops (Q back-wall shatters + Q skeleton kills + W Bone Wall break/expiry kills):
  //    generate >cap skull drops without Requiem and assert active count & HUD count never exceed cap on any tick
  {
    const { sim, skelly, enemy } = skellyRig('cat');
    enemy.maxHp = 100000;
    enemy.hp = 100000;
    let maxActive = 0;
    let maxHud = 0;
    let totalDrops = 0;
    const checkCap = () => {
      const active = teamSkulls(sim, 0).length;
      const hud = sim.getState().fightersHud[0].skullCount;
      assert.ok(active <= cap, `Combat tick: active skulls ${active} <= ${cap}`);
      assert.ok(hud <= cap, `Combat tick: HUD skullCount ${hud} <= ${cap}`);
      if (active > maxActive) maxActive = active;
      if (hud > maxHud) maxHud = hud;
    };

    const stepAndCheck = () => {
      sim.stepWithInputs([IDLE, IDLE], dt);
      const evs = sim.drainEvents();
      totalDrops += eventsOfType(evs, 'skelly_ball_shatter').length;
      totalDrops += eventsOfType(evs, 'skeleton_death').length;
      checkCap();
    };

    // 6 Q back-wall shatters
    skelly.x = -3;
    enemy.x = 3;
    for (let i = 0; i < 6; i++) {
      skelly.qCooldown = 0;
      sim.spawnSkeletonBall(skelly);
      for (let t = 0; t < 10; t++) stepAndCheck();
    }
    // 5 W Bone Wall break/expiry spawns + 5 Q skeletons, all killed by enemy shots
    for (let wave = 0; wave < 5; wave++) {
      skelly.x = -2.4 + wave * 1.1;
      assert.equal(sim.summonBoneWall(skelly), true);
      const wall = teamWall(sim, 0);
      assert.ok(wall);
      if (wave % 2 === 0) r3(sim).hitBoneWall(wall, 999, false);
      else wall.maxDuration = wall.age + dt / 2;
      privates(sim).spawnSkeleton(0, skelly.x, 0, 'q', false, 0, false);
      for (let t = 0; t < 30 && sim.getState().skellyBounces.length > 0; t++) stepAndCheck();
      stepAndCheck();
      for (const s of liveSkeletons(sim, 0)) {
        const shot = sim.spawnStandardAttack(enemy);
        shot.x = s.x;
        shot.z = s.z - 0.8;
        shot.vx = 0;
        shot.homingPhase = undefined;
      }
      for (let t = 0; t < 25; t++) stepAndCheck();
    }
    // Let any airborne balls finish shattering
    for (let t = 0; t < 120; t++) stepAndCheck();
    assert.ok(totalDrops > cap, `Generated ${totalDrops} skull drops (> ${cap})`);
    assert.equal(maxActive, cap, `Reached cap of ${cap} skulls on ground and never exceeded it`);
    assert.equal(maxHud, cap, `HUD skullCount capped at ${cap}`);
  }

  // 3. Full AI vs AI matches (1v1 Auto, 1v1 Classic, 2v2 Auto): every fighter's active skulls <= cap every tick
  const matches: Array<{ lineup: [string, string] | [string, string, string, string]; mode: 'standard' | 'classic'; seed: number }> = [
    { lineup: ['skelly_belly', 'cat'], mode: 'standard', seed: 101 },
    { lineup: ['skelly_belly', 'skelly_belly'], mode: 'classic', seed: 102 },
    { lineup: ['skelly_belly', 'skelly_belly', 'witch', 'boar'], mode: 'standard', seed: 103 },
  ];
  let aiTicksChecked = 0;
  let aiMaxSeen = 0;
  for (const m of matches) {
    const sim = new GameSimulation(m.lineup, { seed: m.seed });
    sim.reset(m.lineup, 'playing', m.mode);
    for (let t = 0; t < 2400 && sim.getState().status === 'playing'; t++) {
      const state = sim.getState();
      const perOwner = new Array<number>(state.fighters.length).fill(0);
      for (const sk of state.skulls) {
        if (!sk.active) continue;
        const owner = sk.ownerSlot ?? sk.ownerTeam;
        perOwner[owner]++;
      }
      for (let slot = 0; slot < state.fighters.length; slot++) {
        assert.ok(perOwner[slot] <= cap, `${m.lineup.join(',')} (${m.mode}) t=${t} slot=${slot}: ${perOwner[slot]} <= ${cap}`);
        assert.ok(
          state.fightersHud[slot].skullCount <= cap,
          `${m.lineup.join(',')} (${m.mode}) t=${t} slot=${slot}: HUD ${state.fightersHud[slot].skullCount} <= ${cap}`,
        );
        if (perOwner[slot] > aiMaxSeen) aiMaxSeen = perOwner[slot];
      }
      const inputs = state.fighters.map((f) => computeSlotAiInput(state, f.id, dt, 'sweaty', computeHeuristicAiInput));
      sim.stepWithInputs(inputs, dt);
      sim.drainEvents();
      aiTicksChecked++;
    }
  }
  assert.ok(aiMaxSeen <= cap, `AI matches max skulls seen = ${aiMaxSeen} <= ${cap}`);
  return `SKULL_MAX_PER_TEAM=${cap} & oldest-first revive verified (14 direct -> ${cap}, >${cap} mixed Q+W combat drops -> max ${cap}, ${aiTicksChecked} AI ticks -> max ${aiMaxSeen})`;
}

// =====================================================================================
// Skelly Belly round 7: every Skull Marker drop bounces through one shared seeded helper (a first-life
// Q skeleton killed or crumbled, a back-wall shatter), scattered up to SKULL_BOUNCE_LATERAL_SPREAD to
// either side of its lane; the Skeleton Ball's own knock-back stays straight down its lane
// =====================================================================================

/** The engine's private seeded RNG and skull launch, reached on the sims these tests run */
interface SkellyRound7Privates {
  nextRandom(): number;
  state: { rngState: number };
  launchSkull(skull: SkullMarker, fromX: number, fromZ: number): void;
}
const r7 = (sim: Sim): SkellyRound7Privates => sim as unknown as SkellyRound7Privates;

/**
 * The next `n` numbers the match's seeded RNG gives from `rngState` (the engine's own nextRandom, run on
 * a twin sim set to that state), and the state it leaves
 */
function rngDraws(rngState: number, n: number): { draws: number[]; after: number } {
  const twin = r7(new GameSimulation(['skelly_belly', 'cat']));
  twin.state.rngState = rngState;
  const draws: number[] = [];
  for (let i = 0; i < n; i++) draws.push(twin.nextRandom());
  return { draws, after: twin.state.rngState };
}

/** A Skull Marker drop through the shared bounce, as a test sees it */
interface SkullDrop {
  /** The RNG state just before the step it dropped in: its two draws (distance along the court, then scatter) */
  rngBefore: number;
  /** Where it took off: the fallen skeleton, or the ball where it broke on a back or side wall */
  fromX: number;
  fromZ: number;
  /** The line its distance runs from: where the skeleton fell or the ball broke on a side wall, or the back wall itself */
  depthFromZ: number;
  /** The way it pops along the court: +1 toward +z (team 0's side) */
  homeward: 1 | -1;
  /**
   * A back-wall shatter's: its distance is SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX. Every other drop
   * (a first-life kill or crumble, a side-wall shatter) draws SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX.
   */
  backWall: boolean;
  /** The court's side walls (unset: the 1v1 court's ARENA_HALF_WIDTH; a 2v2's are wider) */
  courtHalfWidth?: number;
}

/** The range a drop's distance along the court is drawn from: the back-wall shatter's, or every other bounce's */
function skullDropRange(drop: Pick<SkullDrop, 'backWall'>): { min: number; max: number } {
  return drop.backWall
    ? { min: SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN, max: SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX }
    : { min: SKELLY_NON_BACKWALL_BOUNCE_MIN, max: SKELLY_NON_BACKWALL_BOUNCE_MAX };
}

/** The side limit a bounced skull lands inside (a body's width in from the side wall) */
const SKULL_LANE_LIMIT = ARENA_HALF_WIDTH - SKELETON_RADIUS;

/** The side-limit reflection, written out here on its own: an overshoot comes back in off the limit, then is held inside it */
function reflectIntoCourt(rawX: number, limit: number = SKULL_LANE_LIMIT): number {
  const L = limit;
  const x = rawX > L ? 2 * L - rawX : rawX < -L ? -2 * L - rawX : rawX;
  return clampN(x, -L, L);
}

/** Where a drop has to land, from its two seeded draws */
function predictSkullBounce(drop: SkullDrop): { depth: number; dx: number; x: number; z: number; rngAfter: number } {
  const { draws, after } = rngDraws(drop.rngBefore, 2);
  const { min, max } = skullDropRange(drop);
  const depth = min + (max - min) * draws[0];
  const dx = SKULL_BOUNCE_LATERAL_SPREAD * (2 * draws[1] - 1);
  return {
    depth,
    dx,
    x: reflectIntoCourt(drop.fromX + dx, (drop.courtHalfWidth ?? ARENA_HALF_WIDTH) - SKELETON_RADIUS),
    z: clampN(drop.depthFromZ + drop.homeward * depth, P2_BASELINE_Z, P1_BASELINE_Z),
    rngAfter: after,
  };
}

/**
 * A Skull Marker just dropped through the shared bounce: exactly where its two seeded draws put it, off
 * where it took off, flying there straight over the ground at SKELLY_BALL_SPEED (all of its flight still
 * ahead), not on the ground yet, the step's RNG moved on by exactly those two draws. Returns them.
 */
function assertSkullBounce(sk: SkullMarker, drop: SkullDrop, rngAfter: number, label: string): { depth: number; dx: number } {
  const p = predictSkullBounce(drop);
  assert.ok(
    Math.abs(sk.z - p.z) < 1e-9,
    `${label}: lands ${p.depth.toFixed(3)} along the court (z ${sk.z.toFixed(4)}; ${p.z.toFixed(4)} drawn)`,
  );
  assert.ok(
    Math.abs(sk.x - p.x) < 1e-9,
    `${label}: scattered ${p.dx.toFixed(3)} across (x ${sk.x.toFixed(4)}; ${p.x.toFixed(4)} drawn)`,
  );
  assert.ok(
    Math.abs(sk.launchX - drop.fromX) < 1e-9 && Math.abs(sk.launchZ - drop.fromZ) < 1e-9,
    `${label}: took off where it dropped`,
  );
  assert.ok(
    Math.abs(sk.airSec - Math.hypot(sk.x - drop.fromX, sk.z - drop.fromZ) / SKELLY_BALL_SPEED) < 1e-9,
    `${label}: straight over the ground at SKELLY_BALL_SPEED`,
  );
  assert.ok(sk.airSec > 0, `${label}: never dropped flat where it fell`);
  assert.equal(sk.airTimer, sk.airSec, `${label}: all of its flight ahead`);
  assert.equal(sk.state, 'transitioning', `${label}: not on the ground yet`);
  assert.equal(rngAfter, p.rngAfter, `${label}: exactly its two draws (distance, then scatter)`);
  return { depth: p.depth, dx: p.dx };
}

/**
 * Steps idle until `stop` says so (given that step's events), keeping the RNG state from just before that
 * last step and just after it
 */
function stepWatchingRng(
  sim: Sim,
  ticks: number,
  stop: (events: SimEvent[]) => boolean,
): { events: SimEvent[]; rngBefore: number; rngAfter: number } {
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const rngBefore = sim.getState().rngState;
    sim.stepWithInputs([IDLE, IDLE], SIMULATION_STEP_SEC);
    const tickEvents = sim.drainEvents();
    events.push(...tickEvents);
    if (stop(tickEvents)) return { events, rngBefore, rngAfter: sim.getState().rngState };
  }
  assert.fail(`Not within ${ticks} ticks`);
}

/** Steps until a new Skull Marker of `team` is down: it, the RNG around the step it dropped in, and every event so far */
function stepToSkullDrop(
  sim: Sim,
  team: 0 | 1,
  ticks: number,
): { skull: SkullMarker; events: SimEvent[]; rngBefore: number; rngAfter: number } {
  const known = new Set(teamSkulls(sim, team).map((s) => s.id));
  const fresh = () => teamSkulls(sim, team).filter((s) => !known.has(s.id));
  const run = stepWatchingRng(sim, ticks, () => fresh().length > 0);
  const dropped = fresh();
  assert.equal(dropped.length, 1, 'One skull dropped');
  return { ...run, skull: dropped[0] };
}

/** Skelly Belly (team 0, z = +6.2) vs `foe` (team 1, z = -6.2), seeded `seed`, Classic, both at x = 0 */
function seededRig(seed: number, foe = 'cat'): { sim: Sim; skelly: Fighter; enemy: Fighter } {
  const sim = new GameSimulation(['skelly_belly', foe], { seed });
  sim.reset(['skelly_belly', foe], 'playing', 'classic');
  const skelly = sim.getFighterById(0);
  const enemy = sim.getFighterById(1);
  skelly.x = 0;
  skelly.z = P1_BASELINE_Z;
  enemy.x = 0;
  enemy.z = P2_BASELINE_Z;
  sim.drainEvents();
  return { sim, skelly, enemy };
}

/** An enemy shot (team 1) coming straight up the court at a team-0 `skel`, just in front of it */
function shootSkeleton(sim: Sim, skel: Skeleton): Proj {
  const shot = sim.spawnStandardAttack(sim.getFighterById(1));
  shot.x = skel.x;
  shot.z = skel.z - 1.2;
  shot.vx = 0;
  shot.homingPhase = undefined;
  return shot;
}

/**
 * 27. Every Skull Marker drop bounces through one shared seeded helper: a first-life Q skeleton killed
 *     (by a ball, a Mr. Eyeball's eyeball, an attack such as a Tentacle Slap) or crumbling on its last
 *     hit pops its skull SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX back toward his side from where it fell (a
 *     side-wall shatter's the same hop, back the way the ball came, 0 Skeletons), and a back-wall
 *     shatter (the far wall, or his own after a reflect: still 0 Skeletons) pops one
 *     further, SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX inward from the wall, each scattered by a
 *     second, independent seeded draw uniform in
 *     -SKULL_BOUNCE_LATERAL_SPREAD..+SKULL_BOUNCE_LATERAL_SPREAD across its lane (a landing past the side
 *     limit reflected back in, never stacked flat on it; the distance along the court never depends on
 *     it). It flies straight there at SKELLY_BALL_SPEED and buries where it lands: unrevivable and
 *     unburnable all along, its lifespan after, the cap as always. Exact landings from the RNG state
 *     before each drop; same seed bit-identical (fresh, reset, snapshot: launchX travels, an older
 *     snapshot takes off from where it lands). Heaven exits (a Bone Wall's, a Requiem pop, second life,
 *     Aegis, far baseline) still drop nothing and draw nothing; the Skeleton Ball's knock-back stays
 *     straight down its lane on its one draw (SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX). The renderer's arc
 *     (skullArcPose) runs from take-off to landing, peaking in proportion to that ground (a kill's 2-3
 *     unit hop lower than a shatter's 4-5 unit ricochet), and never writes.
 */
function verifySkullBounceEverywhere(): string {
  const report: string[] = [];
  const dt = SIMULATION_STEP_SEC;
  /** A back-wall shatter's distance along the court... */
  const WALL_MIN = SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN;
  const WALL_MAX = SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX;
  /** ...and every other bounce's: a first-life kill or crumble, the Skeleton Ball's knock-back */
  const HOP_MIN = SKELLY_NON_BACKWALL_BOUNCE_MIN;
  const HOP_MAX = SKELLY_NON_BACKWALL_BOUNCE_MAX;
  const SPREAD = SKULL_BOUNCE_LATERAL_SPREAD;
  /** Its one first-life death (no heaven) */
  const deathOf = (events: readonly SimEvent[], label: string) => {
    const deaths = eventsOfType(events, 'skeleton_death');
    assert.equal(deaths.length, 1, `${label}: one skeleton_death (its first life)`);
    assert.equal(eventsOfType(events, 'heaven_ascension').length, 0, `${label}: no heaven`);
    return deaths[0];
  };
  /** A first-life end: off where it fell, its distance from there, back toward team 0's side */
  const fellAt = (rngBefore: number, death: { x: number; z: number }): SkullDrop => ({
    rngBefore,
    fromX: death.x,
    fromZ: death.z,
    depthFromZ: death.z,
    homeward: 1,
    backWall: false,
  });
  /** A back-wall shatter: off the ball where it broke, its distance inward from that wall */
  const offWall = (rngBefore: number, shatter: { x: number; z: number }): SkullDrop => ({
    rngBefore,
    fromX: shatter.x,
    fromZ: shatter.z,
    depthFromZ: Math.sign(shatter.z) * ARENA_HALF_LENGTH,
    homeward: shatter.z > 0 ? -1 : 1,
    backWall: true,
  });
  /** Skelly Belly (seeded) throwing straight down `lane` past a Cat well out of every lane thrown here */
  const throwRig = (seed: number, lane: number) => {
    const rig = seededRig(seed);
    rig.skelly.x = lane;
    rig.enemy.x = -2.6;
    return rig;
  };
  /** Throws one that misses and shatters on the far wall: its skull, exactly as drawn */
  const shatterDrop = (sim: Sim, skelly: Fighter, label: string) => {
    sim.spawnSkeletonBall(skelly);
    const { skull, rngBefore, rngAfter, events } = stepToSkullDrop(sim, 0, 300);
    const shatters = eventsOfType(events, 'skelly_ball_shatter');
    assert.equal(shatters.length, 1, `${label}: shattered`);
    assert.equal(liveSkeletons(sim, 0).length, 0, `${label}: 0 Skeletons`);
    const drawn = assertSkullBounce(skull, offWall(rngBefore, shatters[0]), rngAfter, label);
    return { skull, shatter: shatters[0], ...drawn };
  };

  // 27a. Every first-life end and all three shatters (far wall, own wall, side wall) go through the one
  //      bounce, landing exactly where its two draws say
  const drops: { label: string; backWall: boolean; depth: number; dx: number }[] = [];
  {
    // Killed by an enemy ball
    const { sim } = seededRig(41);
    const skel = privates(sim).spawnSkeleton(0, 1.5, -2, 'q', false, 0);
    shootSkeleton(sim, skel);
    const { skull, rngBefore, rngAfter, events } = stepToSkullDrop(sim, 0, 60);
    assert.equal(skel.active, false, 'ball: killed');
    drops.push({ label: 'ball', backWall: false, ...assertSkullBounce(skull, fellAt(rngBefore, deathOf(events, 'ball')), rngAfter, 'killed by a ball') });
  }
  {
    // Killed by a Mr. Eyeball's eyeball
    const { sim, enemy } = seededRig(42, 'witch');
    assert.equal(sim.summonWinion(enemy), true);
    const eye = sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
    assert.ok(eye);
    const skel = privates(sim).spawnSkeleton(0, eye.x, eye.z + 3, 'q', false, 0);
    const { skull, rngBefore, rngAfter, events } = stepToSkullDrop(sim, 0, 120);
    assert.equal(skel.active, false, 'eyeball: killed');
    assert.equal(skel.latched, false, 'eyeball: before it ever latched');
    assert.equal(eye.active, true, 'eyeball: Mr. Eyeball untouched');
    const drop = fellAt(rngBefore, deathOf(events, 'eyeball'));
    drops.push({ label: 'eyeball', backWall: false, ...assertSkullBounce(skull, drop, rngAfter, "killed by Mr. Eyeball's eyeball") });
  }
  {
    // Killed by an attack: a Tentacle Slap down its lane
    const { sim, enemy: hen } = seededRig(43, 'hentopius');
    const skel = privates(sim).spawnSkeleton(0, 0, hen.z + 2.5, 'q', false, 0);
    const slap = sim.spawnTentacleSlap(hen);
    const { skull, rngBefore, rngAfter, events } = stepToSkullDrop(sim, 0, 120);
    assert.equal(skel.active, false, 'slap: killed');
    assert.ok(slap.state === 'extending' || slap.state === 'sweeping', `slap: by the slap (${slap.state})`);
    drops.push({ label: 'slap', backWall: false, ...assertSkullBounce(skull, fellAt(rngBefore, deathOf(events, 'slap')), rngAfter, 'killed by a Tentacle Slap') });
  }
  {
    // Crumbling on its last sword hit (on a warrior)
    const { sim, enemy } = seededRig(44);
    enemy.maxHp = 100000;
    enemy.hp = 100000;
    const skel = privates(sim).spawnSkeleton(0, 0, enemy.z + 3, 'q', false, 0);
    const { skull, rngBefore, rngAfter, events } = stepToSkullDrop(sim, 0, 600);
    assert.equal(skel.active, false, 'crumble: gone');
    assert.equal(skel.hitCount, SKELETON_MAX_HITS, 'crumble: on its last hit');
    drops.push({ label: 'crumble', backWall: false, ...assertSkullBounce(skull, fellAt(rngBefore, deathOf(events, 'crumble')), rngAfter, 'crumbled') });
  }
  {
    // A back-wall shatter: off the far wall, inward from it, 0 Skeletons
    const { sim, skelly } = throwRig(45, -1.5);
    const { skull, shatter, depth, dx } = shatterDrop(sim, skelly, 'far-wall shatter');
    assert.ok(shatter.z < 0 && skull.ownerTeam === 0, 'far wall: his skull, off the far wall');
    drops.push({ label: 'far wall', backWall: true, depth, dx });
  }
  {
    // His own back wall, the ball reflected back at him by a Flick: still 0 Skeletons, 1 skull of his, inward
    const { sim, skelly, enemy: hen } = seededRig(46, 'hentopius');
    const ball = sim.spawnSkeletonBall(skelly);
    ball.z = hen.z + FLICK_TUNING.offsetDistance + FLICK_TUNING.curveHalfThickness + 0.6;
    sim.spawnFlick(hen);
    stepIdle(sim, 30, () => ball.ownerTeam === 1);
    assert.equal(ball.ownerTeam, 1, 'own wall: Flicked back');
    skelly.x = PLAYER_MAX_X;
    const { skull, rngBefore, rngAfter, events } = stepToSkullDrop(sim, 0, 240);
    const shatters = eventsOfType(events, 'skelly_ball_shatter');
    assert.equal(shatters.length, 1, 'own wall: shattered');
    assert.ok(shatters[0].z > 0 && shatters[0].team === 0, 'own wall: on his own (+z) back wall, for his side');
    assert.equal(liveSkeletons(sim, 0).length + liveSkeletons(sim, 1).length, 0, 'own wall: 0 Skeletons');
    assert.equal(teamSkulls(sim, 1).length, 0, 'own wall: none for Hentopius');
    assert.equal(skull.ownerTeam, 0, 'own wall: his skull');
    const drawn = assertSkullBounce(skull, offWall(rngBefore, shatters[0]), rngAfter, 'own-wall shatter (reflected)');
    assert.ok(skull.z > 0 && skull.z <= ARENA_HALF_LENGTH - WALL_MIN + 1e-9, 'own wall: inward from his wall');
    drops.push({ label: 'own wall', backWall: true, ...drawn });
  }
  {
    // A side-wall shatter: off the ball where it broke, a kill's shorter hop back the way it came, 0 Skeletons
    const { sim, skelly } = throwRig(47, 0);
    const ball = sim.spawnSkeletonBall(skelly);
    ball.vx = 9;
    ball.vz = -4;
    ball.z = 1;
    const { skull, rngBefore, rngAfter, events } = stepToSkullDrop(sim, 0, 120);
    const shatters = eventsOfType(events, 'skelly_ball_shatter');
    assert.equal(shatters.length, 1, 'side wall: shattered');
    assert.ok(shatters[0].x >= ARENA_HALF_WIDTH - SKELLY_BALL_RADIUS - 1e-9, 'side wall: on the side wall it rolled into');
    assert.equal(liveSkeletons(sim, 0).length, 0, 'side wall: 0 Skeletons');
    assert.equal(skull.ownerTeam, 0, 'side wall: his skull');
    const drop: SkullDrop = {
      rngBefore,
      fromX: shatters[0].x,
      fromZ: shatters[0].z,
      depthFromZ: shatters[0].z,
      homeward: 1,
      backWall: false,
    };
    drops.push({ label: 'side wall', backWall: false, ...assertSkullBounce(skull, drop, rngAfter, 'side-wall shatter') });
  }
  for (const d of drops) {
    // Strictly inside its own range: a kill, crumble or side-wall shatter never reaches a back-wall shatter's, nor that falls short into a hop's
    const { min, max } = skullDropRange(d);
    assert.ok(d.depth >= min - 1e-9 && d.depth <= max + 1e-9, `${d.label}: distance in ${min}..${max}`);
    if (d.backWall) assert.ok(d.depth >= WALL_MIN - 1e-9, `${d.label}: a back-wall shatter's (${WALL_MIN}..${WALL_MAX})`);
    else assert.ok(d.depth <= HOP_MAX + 1e-9, `${d.label}: never a back-wall shatter's (${HOP_MIN}..${HOP_MAX})`);
    assert.ok(Math.abs(d.dx) <= SPREAD + 1e-9, `${d.label}: scatter within ${SPREAD}`);
  }
  report.push(
    `one bounce, exact: ${drops.map((d) => `${d.label} ${d.depth.toFixed(2)}/${d.dx >= 0 ? '+' : ''}${d.dx.toFixed(2)}`).join(', ')}`,
  );

  // 27b. The distance along the court never depends on the lane or the scatter: the same draws thrown
  //      down five lanes all land on one line across the court, all scattered the same, the side lane's
  //      reflected back in off the side limit
  let farSeed = 0;
  for (let s = 1; s <= 400 && farSeed === 0; s++) {
    const probe = new GameSimulation(['skelly_belly', 'cat'], { seed: s });
    probe.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    const { draws } = rngDraws(probe.getState().rngState, 2);
    if (SPREAD * (2 * draws[1] - 1) > 1.2) farSeed = s;
  }
  assert.ok(farSeed > 0, 'A seed that scatters far');
  {
    const lanes = [-PLAYER_MAX_X, -1, 0, 2.5, PLAYER_MAX_X];
    const landed = lanes.map((lane) => {
      const { sim, skelly } = throwRig(farSeed, lane);
      const { skull, shatter, depth, dx } = shatterDrop(sim, skelly, `lane ${lane}`);
      assert.equal(shatter.x, lane, `lane ${lane}: broke in its lane`);
      return { lane, x: skull.x, z: skull.z, depth, dx };
    });
    for (const l of landed) {
      assert.equal(l.z, landed[0].z, `lane ${l.lane}: the same distance along the court`);
      assert.equal(l.dx, landed[0].dx, `lane ${l.lane}: the same scatter`);
    }
    const side = landed[landed.length - 1];
    const raw = PLAYER_MAX_X + side.dx;
    assert.ok(raw > SKULL_LANE_LIMIT, 'The side lane scattered past the side limit');
    assert.ok(Math.abs(side.x - (2 * SKULL_LANE_LIMIT - raw)) < 1e-9, 'Reflected back in off the side limit');
    assert.ok(SKULL_LANE_LIMIT - side.x > 1e-3, 'Not stacked flat on the limit');
    for (const l of landed.slice(0, -1)) assert.ok(Math.abs(l.x - (l.lane + l.dx)) < 1e-9, `lane ${l.lane}: its scatter untouched`);
    report.push(
      `seed ${farSeed}: 5 lanes land on z=${landed[0].z.toFixed(2)}, all ${landed[0].dx.toFixed(2)} across, the side one reflected to x=${side.x.toFixed(2)}`,
    );
  }

  // 27c. The side limit: an overshoot is reflected back in (2 * limit - raw), never clamped flat onto it;
  //      inside it the scatter is untouched; it never lands further across than its scatter, nor past
  //      either limit whatever it is given
  {
    const L = SKULL_LANE_LIMIT;
    assert.equal(skullBounceLandingX(1, 1.5), 2.5, 'Inside: untouched');
    assert.equal(skullBounceLandingX(-1, -1.5), -2.5, 'Inside: untouched (left)');
    assert.ok(Math.abs(skullBounceLandingX(PLAYER_MAX_X, 1.5) - (2 * L - (PLAYER_MAX_X + 1.5))) < 1e-12, 'Right overshoot reflected');
    assert.ok(Math.abs(skullBounceLandingX(-PLAYER_MAX_X, -1.5) + (2 * L - (PLAYER_MAX_X + 1.5))) < 1e-12, 'Left overshoot reflected');
    assert.ok(L - skullBounceLandingX(PLAYER_MAX_X, 1.5) > 0.5, 'Not clamped flat onto the limit');
    assert.ok(Math.abs(skullBounceLandingX(L, SPREAD) - (L - SPREAD)) < 1e-12, 'Off the limit itself: straight back in');
    assert.equal(skullBounceLandingX(L, 0), L, 'Right on the limit: stays');
    for (const x of [-20, -L - 3, L + 3, 20]) {
      assert.ok(Math.abs(skullBounceLandingX(x, 0)) <= L + 1e-12, `Held inside the limits from x=${x}`);
    }
    for (let i = 0; i <= 40; i++) {
      const from = -L + (2 * L * i) / 40;
      for (const dx of [-SPREAD, -1.3, -0.4, 0, 0.7, 1.9, SPREAD]) {
        const out = skullBounceLandingX(from, dx);
        assert.ok(Math.abs(out - reflectIntoCourt(from + dx)) < 1e-12, `from ${from.toFixed(2)} by ${dx}: reflected`);
        assert.ok(Math.abs(out - from) <= Math.abs(dx) + 1e-12, `from ${from.toFixed(2)} by ${dx}: never further across than its scatter`);
      }
    }
  }
  //      ...and in the sim, 40 seeds off the side lane: every landing exactly as drawn, overshoots reflected
  const scatters: number[] = [];
  const depths: number[] = [];
  let reflected = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { sim, skelly } = throwRig(seed, PLAYER_MAX_X);
    const { skull, depth, dx } = shatterDrop(sim, skelly, `side lane seed ${seed}`);
    if (PLAYER_MAX_X + dx > SKULL_LANE_LIMIT) {
      reflected++;
      assert.ok(SKULL_LANE_LIMIT - skull.x > 1e-6, `seed ${seed}: reflected, not flat on the limit`);
    }
    assert.ok(Math.abs(skull.x) <= SKULL_LANE_LIMIT + 1e-9, `seed ${seed}: inside the side limits`);
    scatters.push(dx);
    depths.push(depth);
  }
  assert.ok(reflected >= 6, `Overshoots reflected (${reflected} of 40)`);
  report.push(`side limit: ${reflected}/40 side-lane overshoots reflected back in, never flat`);

  // 27d. Across seeds the scatter covers the whole spread on its own draw, as a shatter's distance covers
  //      WALL_MIN..WALL_MAX (the back-wall range, untouched by the shorter hops)
  const sLo = Math.min(...scatters);
  const sHi = Math.max(...scatters);
  assert.ok(scatters.every((d) => Math.abs(d) <= SPREAD + 1e-9), `Scatter within +/-${SPREAD}`);
  assert.ok(sLo < -0.75 * SPREAD && sHi > 0.75 * SPREAD, `Scatter over the spread (${sLo.toFixed(2)}..${sHi.toFixed(2)})`);
  assert.ok(new Set(scatters.map((d) => d.toFixed(6))).size >= 35, 'Seeds scatter differently');
  const dLo = Math.min(...depths);
  const dHi = Math.max(...depths);
  assert.ok(depths.every((d) => d >= WALL_MIN - 1e-9 && d <= WALL_MAX + 1e-9), `Distance within ${WALL_MIN}..${WALL_MAX}`);
  assert.ok(dLo < WALL_MIN + 0.25 && dHi > WALL_MAX - 0.25, `Distance over the range (${dLo.toFixed(2)}..${dHi.toFixed(2)})`);
  report.push(`40 seeds: across ${sLo.toFixed(2)}..${sHi.toFixed(2)}, along ${dLo.toFixed(2)}..${dHi.toFixed(2)}`);

  // 27e. Same seed: bit-identical with kills, crumbles and shatters all bouncing (fresh, after a reset, a
  //      snapshot handed mid-flight to a differently seeded sim: launchX travels; an older snapshot
  //      without it takes off from where it lands); another seed: other landings
  const runSeed = (sim: Sim): { hashes: string[]; deaths: number; shatters: number } => {
    sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    const skelly = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    cat.maxHp = 100000;
    cat.hp = 100000;
    const hashes: string[] = [];
    let deaths = 0;
    let shatters = 0;
    for (let t = 0; t < 600; t++) {
      if (t % 90 === 0) privates(sim).spawnSkeleton(0, t % 180 === 0 ? -1.5 : 1.5, cat.z + 3, 'q', false, 0);
      if (t % 120 === 40) {
        skelly.x = t % 240 === 40 ? -3 : 3;
        sim.spawnSkeletonBall(skelly);
      }
      if (t % 150 === 75) {
        const target = liveSkeletons(sim, 0)[0];
        if (target) shootSkeleton(sim, target);
      }
      sim.stepWithInputs([IDLE, IDLE], dt);
      const events = sim.drainEvents();
      deaths += eventsOfType(events, 'skeleton_death').length;
      shatters += eventsOfType(events, 'skelly_ball_shatter').length;
      hashes.push(createHash('sha1').update(JSON.stringify(sim.getState())).digest('hex'));
    }
    return { hashes, deaths, shatters };
  };
  const a = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 51 }));
  const b = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 51 }));
  const reused = new GameSimulation(['skelly_belly', 'cat'], { seed: 51 });
  runSeed(reused);
  const c = runSeed(reused);
  const other = runSeed(new GameSimulation(['skelly_belly', 'cat'], { seed: 52 }));
  assert.ok(a.deaths >= 3 && a.shatters >= 2, `The run drops skulls (${a.deaths} deaths, ${a.shatters} shatters)`);
  assert.deepEqual(a.hashes, b.hashes, 'Same seed: bit-identical');
  assert.deepEqual(a.hashes, c.hashes, 'Same seed after a reset: bit-identical');
  assert.notDeepEqual(a.hashes, other.hashes, 'Another seed: other landings');
  {
    const { sim: host, skelly } = throwRig(farSeed, -1);
    host.spawnSkeletonBall(skelly);
    const { skull: hs } = stepToSkullDrop(host, 0, 300);
    stepIdle(host, 3);
    assert.ok(hs.airTimer > 0, 'Mid-flight');
    assert.ok(Math.abs(hs.launchX - hs.x) > 0.5, 'Scattered: it took off across from where it lands');
    const snap = host.exportSnapshot();
    const oldSnap = host.exportSnapshot();
    for (const s of oldSnap.skulls ?? []) delete (s as { launchX?: number }).launchX;
    const guest = new GameSimulation(['skelly_belly', 'cat'], { seed: 99 });
    guest.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    guest.applySnapshot(snap);
    const older = new GameSimulation(['skelly_belly', 'cat'], { seed: 98 });
    older.reset(['skelly_belly', 'cat'], 'playing', 'classic');
    older.applySnapshot(oldSnap);
    const gs = teamSkulls(guest, 0)[0];
    const os = teamSkulls(older, 0)[0];
    assert.ok(gs && os);
    assert.equal(guest.getState().rngState, host.getState().rngState, 'The RNG state travels in snapshots');
    assert.equal(gs.launchX, hs.launchX, 'launchX travels in snapshots');
    assert.equal(gs.launchZ, hs.launchZ, 'launchZ too');
    assert.equal(os.launchX, os.x, 'An older snapshot without launchX: it takes off from where it lands across');
    assert.equal(os.launchZ, hs.launchZ, 'An older snapshot: its launchZ as before');
    const view = (sk: SkullMarker) => [sk.x, sk.z, sk.airTimer, sk.airSec, sk.state, sk.transitionTimer, sk.lifeTimer];
    for (let i = 0; i < 90; i++) {
      for (const s of [host, guest, older]) {
        s.stepWithInputs([IDLE, IDLE], dt);
        s.drainEvents();
      }
      assert.deepEqual(view(gs), view(hs), 'Same flight and bury after the snapshot');
      assert.deepEqual(view(os), view(hs), 'An older snapshot: lands and buries the same');
    }
    assert.equal(hs.state, 'skull', 'Down and buried');
  }
  report.push(`same seed bit-identical (fresh/reset/snapshot, ${a.deaths} deaths + ${a.shatters} shatters), launchX in snapshots (older: x), other seed differs`);

  // 27f. A kill's skull: unrevivable and unburnable in the air and while it buries, its lifespan only
  //      starting after; the cap holds; with nowhere to fly it is on the ground at once, burying
  {
    const { sim, skelly } = seededRig(61);
    const skel = privates(sim).spawnSkeleton(0, 1, -3, 'q', false, 0);
    shootSkeleton(sim, skel);
    const { skull: sk } = stepToSkullDrop(sim, 0, 60);
    const dropTick = sim.getState().tick;
    const air = sk.airSec;
    hellfireColumn(sim, sk.x, sk.z, 0).damage = 0;
    let buriedTick = -1;
    for (let i = 0; i < 240 && buriedTick < 0; i++) {
      assert.equal(r3(sim).reviveClosestSkull(skelly), false, 'Not revivable in the air or burying');
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.drainEvents();
      if (sk.state === 'transitioning') {
        assert.equal(sk.burnTimer, 0, 'Not burned in the air or burying');
        assert.equal(sk.lifeTimer, SKULL_LIFESPAN_SEC, 'Lifespan not started');
      } else {
        buriedTick = sim.getState().tick;
      }
    }
    const expected = Math.ceil((air + SKULL_TRANSITION_SEC) / dt - 1e-6);
    assert.ok(Math.abs(buriedTick - dropTick - expected) <= 1, `Buried ${buriedTick - dropTick} ticks after the kill (${expected} expected)`);
    assert.ok(Math.abs(sk.lifeTimer - SKULL_LIFESPAN_SEC) <= dt + 1e-9, 'Full lifespan at the bury');
    stepIdle(sim, 3);
    assert.ok(sk.burnTimer > 0, 'Once buried the Hellfire over it burns it');
  }
  {
    const { sim, skelly } = seededRig(61);
    const skel = privates(sim).spawnSkeleton(0, 1, -3, 'q', false, 0);
    shootSkeleton(sim, skel);
    const { skull: sk } = stepToSkullDrop(sim, 0, 60);
    stepIdle(sim, 240, () => sk.state !== 'transitioning');
    assert.equal(r3(sim).reviveClosestSkull(skelly), true, 'Revivable once buried');
  }
  {
    const { sim } = seededRig(62);
    for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) r3(sim).spawnSkullMarker(0, -4 + k * 0.9, 5);
    sim.drainEvents();
    const skel = privates(sim).spawnSkeleton(0, 0, -3, 'q', false, 0);
    shootSkeleton(sim, skel);
    const events = stepIdle(sim, 60, () => !skel.active);
    assert.equal(skel.active, false, 'cap: killed');
    assert.equal(teamSkulls(sim, 0).length, SKULL_MAX_PER_TEAM, 'Still at the cap');
    const up = eventsOfType(events, 'heaven_ascension');
    assert.equal(up.length, 1, 'One oldest skull made room');
    assert.equal(up[0].x, -4, 'The oldest one');
    assert.ok(teamSkulls(sim, 0).some((s) => s.airTimer > 0 && s.z < 5), "The kill's skull is in, in the air");
  }
  {
    const { sim } = seededRig(63);
    const sk = r3(sim).spawnSkullMarker(0, 1, 2);
    assert.ok(sk);
    r7(sim).launchSkull(sk, sk.x, sk.z);
    assert.equal(sk.airSec, 0, 'Nowhere to fly: no flight');
    assert.equal(sk.airTimer, 0, 'Nowhere to fly: on the ground');
    stepIdle(sim, 1);
    assert.ok(sk.transitionTimer < SKULL_TRANSITION_SEC - 1e-9, 'Burying at once');
    stepIdle(sim, Math.round(SKULL_TRANSITION_SEC / dt) + 1);
    assert.equal(sk.state, 'skull', `Buried ${SKULL_TRANSITION_SEC}s later`);
  }
  report.push('kill skull: no revive/burn in the air or burying, lifespan after, cap; zero flight buries at once');

  // 27g. Heaven exits drop no skull and draw nothing: a Requiem pop or a second-life one shot, a
  //      Divine Aegis, the far baseline
  const heavenNoDraw = (sim: Sim, skel: Skeleton, ticks: number, label: string) => {
    const rng = sim.getState().rngState;
    const events = stepIdle(sim, ticks, () => !skel.active);
    assert.equal(skel.active, false, `${label}: gone`);
    const gone = skeletonRemovals(events);
    assert.equal(gone.length, 1, `${label}: removed once`);
    assert.equal(gone[0].type, 'heaven_ascension', `${label}: to heaven`);
    assert.equal(teamSkulls(sim, 0).length, 0, `${label}: no skull`);
    assert.equal(sim.getState().rngState, rng, `${label}: no bounce drawn`);
  };
  for (const [slot, revived, noSkull, label] of [
    ['e', true, true, 'a Requiem pop'],
    ['q', true, false, 'a second-life Q'],
  ] as const) {
    const { sim } = seededRig(64);
    const skel = privates(sim).spawnSkeleton(0, 0, -2, slot, revived, 0, noSkull);
    shootSkeleton(sim, skel);
    heavenNoDraw(sim, skel, 60, `${label} shot`);
  }
  {
    const { sim, enemy: gk } = seededRig(65, 'gods_knight');
    sim.spawnDivineAegis(gk);
    const skel = privates(sim).spawnSkeleton(0, 0, gk.z + 2.6, 'q', false, 0);
    heavenNoDraw(sim, skel, 120, 'Divine Aegis');
  }
  {
    const { sim, enemy } = seededRig(66);
    enemy.x = PLAYER_MAX_X;
    const skel = privates(sim).spawnSkeleton(0, -PLAYER_MAX_X, 0, 'q', false, 0);
    heavenNoDraw(sim, skel, 600, 'far baseline');
  }
  report.push('heaven (Requiem pop, second life, Aegis, far baseline): no skull, no draw');

  // 27h. The Skeleton Ball's knock-back stays straight down its lane on its one draw (no scatter, the
  //      shorter HOP_MIN..HOP_MAX), and its landing draws nothing more (a Skeleton, no skull)
  for (const lane of [-3, 0, 2]) {
    const { sim, skelly, enemy } = seededRig(70 + lane);
    skelly.x = lane;
    enemy.x = lane;
    const ball = sim.spawnSkeletonBall(skelly);
    const { rngBefore, rngAfter } = stepWatchingRng(sim, 240, () => !ballAlive(sim, ball));
    const b = bounceOfBall(sim, ball, `lane ${lane}`);
    const { draws, after } = rngDraws(rngBefore, 1);
    assert.equal(rngAfter, after, `lane ${lane}: exactly one draw (its distance)`);
    assert.ok(Math.abs(b.distance - (HOP_MIN + (HOP_MAX - HOP_MIN) * draws[0])) < 1e-12, `lane ${lane}: that draw is its distance`);
    const expectedX = skellyDirectHitHopX(lane, b.ballId, { minX: -ARENA_HALF_WIDTH, maxX: ARENA_HALF_WIDTH });
    assert.ok(Math.abs(b.x - expectedX) < 1e-9 && Math.abs(b.fromX - lane) < 1e-9, `lane ${lane}: direct-hit off-lane hop`);
    const rng = sim.getState().rngState;
    const { landed } = flyKnockBack(sim, b, `lane ${lane}`);
    assert.ok(Math.abs(landed.x - expectedX) < 1e-9, `lane ${lane}: lands at its off-lane hop`);
    assert.equal(sim.getState().rngState, rng, `lane ${lane}: its landing draws nothing`);
    assert.equal(teamSkulls(sim, 0).length, 0, `lane ${lane}: no skull`);
  }
  report.push('knock-back: straight down its lane on one draw, landing draws nothing');

  // 27i. The renderer's arc (skullArcPose): from where it took off (its scatter included) straight over the
  //      ground to where it lands, up on a parabola peaking at bounceArcPeak of that ground (a 4-5 unit
  //      back-wall ricochet about 1.2-1.5 up, a 2-3 unit kill hop about 0.6-0.9); it reads the skull and
  //      never writes it
  let shatterPeak = 0;
  {
    const { sim, skelly } = throwRig(farSeed, -1);
    sim.spawnSkeletonBall(skelly);
    const { skull: sk } = stepToSkullDrop(sim, 0, 300);
    assert.ok(Math.abs(sk.launchX - sk.x) > 0.5, 'A scattered one');
    const pose: SkullArcPose = { p: -1, dx: NaN, dz: NaN, lift: NaN };
    assert.equal(skullArcPose(Object.freeze({ ...sk }), pose), pose, 'Fills the pose it is given');
    assert.equal(pose.p, 0, 'Just took off');
    assert.ok(
      Math.abs(sk.x + pose.dx - sk.launchX) < 1e-12 && Math.abs(sk.z + pose.dz - sk.launchZ) < 1e-12,
      'Drawn where it took off',
    );
    assert.equal(pose.lift, 0, 'On the ground at take-off');
    const [ax, az, bx, bz] = [sk.launchX, sk.launchZ, sk.x, sk.z];
    const ground = Math.hypot(bx - ax, bz - az);
    assert.ok(ground >= WALL_MIN - 1e-9, `A back-wall ricochet: ${ground.toFixed(2)} over the ground`);
    let peak = 0;
    let prevP = 0;
    let frames = 0;
    while (sk.airTimer > 0) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.drainEvents();
      const before = JSON.stringify(sk);
      skullArcPose(sk, pose);
      assert.equal(JSON.stringify(sk), before, 'Never writes the skull');
      skullArcPose(Object.freeze({ ...sk }), pose);
      const wx = sk.x + pose.dx;
      const wz = sk.z + pose.dz;
      assert.ok(Math.abs((bx - ax) * (wz - az) - (bz - az) * (wx - ax)) < 1e-9, 'On the straight line from take-off to landing');
      assert.ok(pose.p >= prevP - 1e-12, 'Forward only');
      assert.ok(
        Math.abs(pose.lift - bounceArcPeak(ground) * 4 * pose.p * (1 - pose.p)) < 1e-12,
        'Up on its parabola, peaking in proportion to its ground',
      );
      prevP = pose.p;
      peak = Math.max(peak, pose.lift);
      frames++;
    }
    skullArcPose(Object.freeze({ ...sk }), pose);
    assert.equal(pose.p, 1, 'Down');
    assert.ok(pose.dx === 0 && pose.dz === 0 && pose.lift === 0, 'At its landing spot');
    assert.ok(
      peak > 0.95 * bounceArcPeak(ground) && peak >= 0.95 * BOUNCE_ARC_PEAK_PER_UNIT * WALL_MIN && peak <= BOUNCE_ARC_MAX_PEAK + 1e-12,
      `Up to the top of its arc (${peak.toFixed(2)}: about 1.2-1.5 for a ${ground.toFixed(2)} ricochet)`,
    );
    skullArcPose(Object.freeze({ x: 1, z: 2, launchX: 1, launchZ: 2, airTimer: 0, airSec: 0 }), pose);
    assert.ok(pose.p === 1 && pose.dx === 0 && pose.dz === 0 && pose.lift === 0, 'Never airborne: on its spot');
    shatterPeak = peak;
    report.push(`render arc: take-off -> landing over ${frames} frames, scatter included, peak ${peak.toFixed(2)} over ${ground.toFixed(2)}, read-only`);
  }
  //      ...a kill's 2-3 unit hop arcs lower, and one held short by its baseline lower still
  {
    const { sim } = seededRig(41);
    const skel = privates(sim).spawnSkeleton(0, 1.5, -2, 'q', false, 0);
    shootSkeleton(sim, skel);
    const { skull: sk } = stepToSkullDrop(sim, 0, 60);
    const ground = Math.hypot(sk.x - sk.launchX, sk.z - sk.launchZ);
    assert.ok(ground < WALL_MIN, `A kill's hop: ${ground.toFixed(2)} over the ground`);
    const pose: SkullArcPose = { p: -1, dx: NaN, dz: NaN, lift: NaN };
    let peak = 0;
    while (sk.airTimer > 0) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.drainEvents();
      skullArcPose(Object.freeze({ ...sk }), pose);
      assert.ok(Math.abs(pose.lift - bounceArcLift(pose.p, ground)) < 1e-12, 'kill hop: on its own proportional parabola');
      peak = Math.max(peak, pose.lift);
    }
    assert.ok(peak > 0.95 * bounceArcPeak(ground) && peak <= bounceArcPeak(ground) + 1e-12, `kill hop: peaks ${peak.toFixed(2)}`);
    assert.ok(peak < shatterPeak, `kill hop: lower (${peak.toFixed(2)}) than the back-wall ricochet (${shatterPeak.toFixed(2)})`);
    const held = skullArcPose(Object.freeze({ x: 0, z: P1_BASELINE_Z, launchX: 0, launchZ: P1_BASELINE_Z - 0.4, airTimer: 0.5, airSec: 1 }), pose);
    assert.ok(held.lift <= BOUNCE_ARC_MAX_RISE * 0.4 + 1e-12 && held.lift < BOUNCE_ARC_MIN_PEAK, `held by its baseline: barely leaves the turf (${held.lift.toFixed(2)})`);
    report.push(`kill hop peak ${peak.toFixed(2)} over ${ground.toFixed(2)} < ricochet ${shatterPeak.toFixed(2)}, a baseline-held 0.4 hop ${held.lift.toFixed(2)}`);
  }
  return report.join('; ');
}

// =====================================================================================
// A side wall shatters the Skeleton Ball as a back wall does, its Skull Marker the shorter hop
// =====================================================================================

/**
 * 10e. A Skeleton Ball rolling into a side wall shatters there as on a back wall: no knock-back, no
 *      Skeleton (then or later), nothing dealt, one 'skelly_ball_shatter' for his side where it broke,
 *      and one Skull Marker of his bouncing out of the bones through the shared seeded bounce on the
 *      non-back-wall range: SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX (never the back wall's
 *      SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX) along the court from where it broke, against the ball's
 *      travel, scattered up to SKULL_BOUNCE_LATERAL_SPREAD across (reflected back in off the side limit),
 *      held between the baselines, flying there at SKELLY_BALL_SPEED and burying like any other
 *      (assertSkullBounce: exactly its two draws). Both teams and both walls; a ball a Flick sent back
 *      (still his skull, against its new travel); one behind his baseline (held on it); the 2v2 court's
 *      wider walls (his slot's skull); spread over the range across seeds, a seed the same skull every
 *      time; drawn as a wall shatter.
 */
function verifySideWallShatter(): string {
  const report: string[] = [];
  const dt = SIMULATION_STEP_SEC;
  const HOP_MIN = SKELLY_NON_BACKWALL_BOUNCE_MIN;
  const HOP_MAX = SKELLY_NON_BACKWALL_BOUNCE_MAX;
  /**
   * Steps `ball`, rolling into a side wall, to its Skull Marker: the shatter checked against everything
   * a back wall's does, then the skull exactly where its two draws put it (from where the ball broke,
   * back against its travel). Returns the shatter, the skull and its drawn hop.
   */
  const sideShatter = (sim: Sim, ball: Proj, team: 0 | 1, label: string) => {
    const travel = Math.sign(ball.vz);
    const halfWidth = sim.getCourt().halfWidth;
    const hp = sim.getState().fighters.map((f) => f.hp);
    const { skull, events, rngBefore, rngAfter } = stepToSkullDrop(sim, team, 240);
    assert.equal(ballAlive(sim, ball), false, `${label}: the ball is gone`);
    const shatters = eventsOfType(events, 'skelly_ball_shatter');
    assert.equal(shatters.length, 1, `${label}: shattered`);
    const at = shatters[0];
    assert.equal(at.team, team, `${label}: for his side`);
    assert.ok(Math.abs(at.x) >= halfWidth - ball.radius - 1e-9, `${label}: on a side wall (x ${at.x.toFixed(2)})`);
    assert.ok(Math.abs(at.z) < ARENA_HALF_LENGTH - ball.radius, `${label}: short of a back wall`);
    assert.equal(bouncesOf(sim).length, 0, `${label}: no knock-back`);
    assert.equal(bursts(events).length, 0, `${label}: no burst`);
    assert.equal(sim.getState().skeletons.filter((s) => s.active).length, 0, `${label}: no Skeleton`);
    assert.deepEqual(sim.getState().fighters.map((f) => f.hp), hp, `${label}: nothing dealt`);
    assert.equal(skull.ownerTeam, team, `${label}: his skull`);
    const drop: SkullDrop = {
      rngBefore,
      fromX: at.x,
      fromZ: at.z,
      depthFromZ: at.z,
      homeward: travel > 0 ? -1 : 1,
      backWall: false,
      courtHalfWidth: halfWidth,
    };
    const { depth, dx } = assertSkullBounce(skull, drop, rngAfter, label);
    assert.ok(depth >= HOP_MIN - 1e-9 && depth <= HOP_MAX + 1e-9, `${label}: hop ${depth.toFixed(3)} in ${HOP_MIN}..${HOP_MAX}`);
    assert.ok(Math.abs(dx) <= SKULL_BOUNCE_LATERAL_SPREAD + 1e-9, `${label}: scatter within ${SKULL_BOUNCE_LATERAL_SPREAD}`);
    assert.ok(Math.abs(skull.x) <= halfWidth - SKELETON_RADIUS + 1e-9, `${label}: inside the side limit`);
    const later = stepIdle(sim, 120);
    assert.equal(bursts(later).length, 0, `${label}: nothing lands later`);
    assert.equal(sim.getState().skeletons.filter((s) => s.active).length, 0, `${label}: still no Skeleton`);
    return { at, skull, depth };
  };

  // a. Both teams, both side walls: rolling into it from mid-court, so its whole hop back fits the court
  const exact: string[] = [];
  for (const team of [0, 1] as const) {
    for (const side of [1, -1] as const) {
      const pair: [string, string] = team === 0 ? ['skelly_belly', 'cat'] : ['cat', 'skelly_belly'];
      const sim = new GameSimulation(pair, { seed: 80 + team * 2 + (side > 0 ? 0 : 1) });
      sim.reset(pair, 'playing', 'classic');
      const skelly = sim.getFighterById(team);
      const cat = sim.getFighterById(team === 0 ? 1 : 0);
      skelly.x = 0;
      cat.x = -side * 3;
      sim.drainEvents();
      const ball = sim.spawnSkeletonBall(skelly);
      const travel = Math.sign(ball.vz);
      ball.z = -travel;
      ball.vx = side * 9;
      ball.vz = travel * 4;
      const label = `team ${team} ${side > 0 ? '+x' : '-x'} wall`;
      const { at, skull, depth } = sideShatter(sim, ball, team, label);
      assert.equal(Math.sign(at.x), side, `${label}: the wall it rolled into`);
      assert.ok((skull.z - at.z) * travel < 0, `${label}: back the way it came`);
      assert.ok(Math.abs(Math.abs(skull.z - at.z) - depth) < 1e-9, `${label}: its whole hop, no baseline in the way`);
      exact.push(`${label} ${depth.toFixed(2)}`);
    }
  }
  report.push(`exact: ${exact.join(', ')}`);

  // b. A ball a Flick sent back: still his skull, its hop back against its new travel (away from him)
  {
    const { sim, skelly, enemy: hen } = seededRig(90, 'hentopius');
    const ball = sim.spawnSkeletonBall(skelly);
    ball.z = hen.z + FLICK_TUNING.offsetDistance + FLICK_TUNING.curveHalfThickness + 0.6;
    sim.spawnFlick(hen);
    stepIdle(sim, 30, () => ball.ownerTeam === 1);
    assert.equal(ball.ownerTeam, 1, 'reflected: Flicked back');
    assert.equal(ball.skeletonTeam, 0, 'reflected: its skull still his');
    // (rolled into the side wall from mid-court, wide of everyone)
    ball.z = -1;
    ball.vx = 9;
    ball.vz = 4;
    const { at, skull, depth } = sideShatter(sim, ball, 0, 'reflected');
    assert.ok(skull.z < at.z, 'reflected: back the way it came now, away from him');
    assert.equal(teamSkulls(sim, 1).length, 0, 'reflected: none for Hentopius');
    report.push(`reflected: his skull ${depth.toFixed(2)} back toward Hentopius`);
  }

  // c. Behind his baseline (the ball there by hand): its hop back is held on his baseline, never
  //    behind him, either side
  for (const team of [0, 1] as const) {
    const pair: [string, string] = team === 0 ? ['skelly_belly', 'cat'] : ['cat', 'skelly_belly'];
    const sim = new GameSimulation(pair, { seed: 9 });
    sim.reset(pair, 'playing', 'classic');
    const skelly = sim.getFighterById(team);
    const cat = sim.getFighterById(team === 0 ? 1 : 0);
    const hisBaseline = team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z;
    skelly.x = 0;
    skelly.z = hisBaseline;
    cat.x = -4;
    sim.drainEvents();
    const ball = sim.spawnSkeletonBall(skelly);
    const travel = Math.sign(ball.vz);
    ball.x = ARENA_HALF_WIDTH - ball.radius - 0.05;
    ball.z = hisBaseline - travel * 0.3;
    ball.vx = 9;
    const label = `team ${team} behind his baseline`;
    const { skull } = sideShatter(sim, ball, team, label);
    assert.equal(skull.z, hisBaseline, `${label}: held on his baseline, never behind him`);
  }
  report.push('held on his baseline, either side');

  // d. Across seeds: every hop on the non-back-wall range and spread over it; a seed, the same skull every time
  const hops: number[] = [];
  for (let seed = 1; seed <= 30; seed++) {
    const throwOnce = () => {
      const { sim, skelly } = seededRig(seed);
      const ball = sim.spawnSkeletonBall(skelly);
      ball.z = 1;
      ball.vx = 9;
      ball.vz = -4;
      const { skull, events } = stepToSkullDrop(sim, 0, 240);
      const shatters = eventsOfType(events, 'skelly_ball_shatter');
      assert.equal(shatters.length, 1, `seed ${seed}: shattered`);
      return { x: skull.x, z: skull.z, hop: skull.z - shatters[0].z };
    };
    const first = throwOnce();
    assert.deepEqual(throwOnce(), first, `seed ${seed}: the same skull every time`);
    assert.ok(first.hop >= HOP_MIN - 1e-9 && first.hop <= HOP_MAX + 1e-9, `seed ${seed}: hop ${first.hop.toFixed(3)} in ${HOP_MIN}..${HOP_MAX}`);
    hops.push(first.hop);
  }
  const lo = Math.min(...hops);
  const hi = Math.max(...hops);
  assert.ok(lo < HOP_MIN + 0.25 && hi > HOP_MAX - 0.25, `Spread over the range (${lo.toFixed(2)}..${hi.toFixed(2)})`);
  assert.ok(new Set(hops.map((h) => h.toFixed(6))).size >= 26, 'Seeds give different hops');
  report.push(`30 seeds: ${lo.toFixed(2)}..${hi.toFixed(2)}, repeatable`);

  // e. The 2v2 court: its own, wider side walls shatter it the same way, the skull his slot's
  {
    const lineup = ['boar', 'cat', 'skelly_belly', 'witch'] as const;
    const sim = new GameSimulation(lineup, { seed: 95 });
    sim.reset(lineup, 'playing', 'classic');
    sim.drainEvents();
    assert.ok(sim.getCourt().halfWidth > ARENA_HALF_WIDTH, '2v2: the wider court');
    const ball = sim.spawnSkeletonBall(sim.getFighterById(2));
    ball.z = 1;
    ball.vx = 9;
    ball.vz = -4;
    const { at, skull, depth } = sideShatter(sim, ball, 0, '2v2');
    assert.ok(at.x > ARENA_HALF_WIDTH, "2v2: on the team court's wall, past where a 1v1's stands");
    assert.equal(skull.ownerSlot, 2, "2v2: his slot's skull");
    report.push(`2v2: wall x=${at.x.toFixed(2)}, slot 2's skull ${depth.toFixed(2)} back`);
  }

  // f. Drawn as a back-wall shatter: its bones and its rider come apart (then the dissolve), never cracked open
  {
    const { sim, skelly } = seededRig(99);
    const ball = sim.spawnSkeletonBall(skelly);
    ball.z = 1;
    ball.vx = 9;
    ball.vz = -4;
    const tracker = new SkeletonBallVisualTracker();
    tracker.sync(frozenSource(sim.getState()), dt);
    for (let i = 0; i < 240 && tracker.get(ball.id)?.outcome === 'rolling'; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.drainEvents();
      tracker.sync(frozenSource(sim.getState()), dt);
    }
    const v = tracker.get(ball.id);
    assert.ok(v && v.outcome === 'shatter' && !v.cracked, 'drawn: shattered, never cracked open');
    assert.equal(skeletonBallExitFx(v), 'bones_rider', 'drawn: its bones and its rider come apart, as on a back wall');
    assert.equal(keepSkeletonBallDrawn(v), true, 'drawn: dissolving');
    report.push('drawn as a wall shatter');
  }
  return report.join('; ');
}

// =====================================================================================
// Round 9: a Soul Siphon cracks the Skeleton Ball open (its Skeleton popping out on the turf; the
// round's clash flight is disabled with projectile clashing), Sunray deals
// fixed damage, and every bounce arc peaks in proportion to the ground it covers
// =====================================================================================

/**
 * 28. A Skeleton Ball eaten by Demzo's Soul Siphon (its burst's cause 'siphon': unchanged in the sim, its
 *     Skeleton on the spot in front of Demzo, no knock-back) is drawn cracked open right where Demzo
 *     grabbed it (SkeletonBallLayer's crack over CLASH_CRACK_SEC: shards, shell halves, a team flare and
 *     flecks, plus a puff of dust), never an intact ball over its Skeleton: its Skeleton pops out on the
 *     turf (lift 0) with clashLandingFrame's squash-stretch into its run over CLASH_LAND_SEC, no
 *     RIDER_DROP_SEC drop off a ball top. A Solar Wind draws it shrinking and smouldering until it burns
 *     away, then cracks it open the same way right where it burned (charred), its full-size Skeleton
 *     popping out on the turf. Every other stop (a hit, a Bone Wall, a Mr. Eyeball) is the intact ball
 *     and its rider as before, and a back or side wall still dissolves it.
 *     A reset, a KO or the time running out leaves no cracked ball behind. All of it reads the sim and
 *     never writes it: AI matches with Siphons and Solar Winds in them play bit-identical with and
 *     without it.
 *     (It replaces the Round 9 clash visuals, kept commented below: projectile clashing is disabled.)
 */
function verifySkeletonBallSiphonVisuals(): string {
  const dt = SIMULATION_STEP_SEC;
  const report: string[] = [];
  /** One step, then the tracker synced off a deep-frozen copy (any write would throw): the state never changes under it */
  const watchStep = (sim: Sim, tracker: SkeletonBallVisualTracker): SimEvent[] => {
    sim.stepWithInputs([IDLE, IDLE], dt);
    const events = sim.drainEvents();
    const state = sim.getState();
    const json = JSON.stringify(state);
    tracker.sync(frozenSource(state), dt);
    assert.equal(JSON.stringify(state), json, 'The tracker never writes the sim');
    return events;
  };
  /** Watches `ballId` roll (intact, never cracked) until the sim knocks it back; returns its knock-back */
  const watchToBounce = (sim: Sim, tracker: SkeletonBallVisualTracker, ballId: number, label: string): SkeletonBallBounce => {
    tracker.sync(frozenSource(sim.getState()), dt);
    for (let i = 0; i < 300; i++) {
      const v = tracker.get(ballId);
      if (v && v.outcome === 'rolling') assert.equal(v.cracked, false, `${label}: never cracked while it rolls`);
      watchStep(sim, tracker);
      const b = bouncesOf(sim).find((e) => e.ballId === ballId);
      if (b) return b;
    }
    assert.fail(`${label}: never knocked back`);
  };
  /**
   * Follows a knocked-back ball's visual over its arc to its landing: intact all along (never cracked),
   * in `team`'s colors, on the sim's own arc, nothing thrown yet; landing, it is the sim's Skeleton.
   * Returns how the layers see it go: its exit effect, whether its slot is kept, how its Skeleton's
   * landing starts.
   */
  const followArc = (sim: Sim, tracker: SkeletonBallVisualTracker, b: SkeletonBallBounce, team: 0 | 1, label: string) => {
    const v = tracker.get(b.ballId);
    assert.ok(v, `${label}: tracked`);
    const ground = Math.hypot(b.x - b.fromX, b.z - b.fromZ);
    let frames = 0;
    let peak = 0;
    while (v.outcome === 'bouncing') {
      assert.ok(frames < 600, `${label}: lands`);
      assert.equal(v.cracked, false, `${label}: intact`);
      assert.equal(v.team, team, `${label}: in its own side's colors`);
      assert.ok(keepSkeletonBallDrawn(v) && skeletonBallExitFx(v) === 'none', `${label}: drawn, nothing thrown yet`);
      const p = b.airSec > 1e-9 ? Math.max(0, Math.min(1, 1 - b.airTimer / b.airSec)) : 1;
      assert.ok(
        Math.abs(v.x - (b.fromX + (b.x - b.fromX) * p)) < 1e-9 && Math.abs(v.z - (b.fromZ + (b.z - b.fromZ) * p)) < 1e-9,
        `${label}: over the ground on the sim's own arc`,
      );
      assert.ok(Math.abs(v.lift - bounceArcLift(p, ground)) < 1e-12, `${label}: up on its proportional arc`);
      peak = Math.max(peak, v.lift);
      watchStep(sim, tracker);
      frames += 1;
    }
    assert.equal(v.outcome, 'burst', `${label}: landed into its Skeleton`);
    const skel = liveSkeletons(sim, team).find((s) => s.sourceSlot === 'q' && s.sourceProjId === b.ballId);
    assert.ok(skel, `${label}: its Skeleton, the sim's`);
    return {
      v,
      peak,
      ground,
      exit: skeletonBallExitFx(v),
      keep: keepSkeletonBallDrawn(v),
      start: { ...skeletonLandingStart(v, createSkeletonLandingStart()) },
    };
  };
  /** Skelly Belly down the middle lane at a Demzo with his Soul Siphon armed, the ball just thrown */
  const siphonRig = (seed = 4) => {
    const sim = new GameSimulation(['skelly_belly', 'demzo'], { seed });
    sim.reset(['skelly_belly', 'demzo'], 'playing', 'classic');
    const skelly = sim.getFighterById(0);
    const demzo = sim.getFighterById(1);
    skelly.x = 0;
    skelly.z = P1_BASELINE_Z;
    demzo.x = 0;
    demzo.z = P2_BASELINE_Z;
    demzo.hp = 80;
    demzo.wCooldown = 0;
    sim.drainEvents();
    sim.stepWithInputs([IDLE, PRESS_W], dt);
    assert.equal(demzo.demzoSiphonArmed, true, 'Soul Siphon armed');
    sim.drainEvents();
    const ball = sim.spawnSkeletonBall(skelly);
    return { sim, skelly, demzo, ball };
  };
  /** Watches the ball roll (intact) until the Siphon eats it; returns the tick's events and its visual */
  const watchToSiphon = (rig: ReturnType<typeof siphonRig>, tracker: SkeletonBallVisualTracker) => {
    const { sim, ball } = rig;
    tracker.sync(frozenSource(sim.getState()), dt);
    for (let i = 0; i < 300; i++) {
      const cur = tracker.get(ball.id);
      if (cur && cur.outcome === 'rolling') {
        assert.equal(cur.cracked, false, 'Siphon: intact while it rolls');
        assert.ok(keepSkeletonBallDrawn(cur) && skeletonBallExitFx(cur) === 'none', 'Siphon: drawn rolling, nothing thrown yet');
      }
      const events = watchStep(sim, tracker);
      if (!ballAlive(sim, ball)) {
        const v = tracker.get(ball.id);
        assert.ok(v, 'Siphon: still tracked the frame it is eaten');
        return { events, v };
      }
    }
    assert.fail('Siphon: never eaten');
  };
  const riderTop = riderStandHeight(skeletonBallDrawRadius(SKELLY_BALL_RADIUS));

  // 28a. The Siphon eats it: the sim unchanged (a 'siphon' burst on the spot, no knock-back, its
  //      Skeleton in front of Demzo), and from that frame the ball is drawn cracked open at Demzo's grab
  //      (exit 'crack_open': the layer's crack and a puff of dust, no intact ball kept over its
  //      Skeleton), its Skeleton popping out on the turf: its landing starts at the grab, lift 0, over
  //      CLASH_LAND_SEC (not the rider's RIDER_DROP_SEC drop-off from riderTop up)
  {
    const rig = siphonRig();
    const { sim, demzo, ball } = rig;
    const tracker = new SkeletonBallVisualTracker();
    const { events, v } = watchToSiphon(rig, tracker);
    assert.ok(events.some((e) => e.type === 'soul_eat'), 'Soul Siphon: eaten');
    const lands = bursts(events);
    assert.equal(lands.length, 1, 'Soul Siphon: bursts the tick it is eaten (the sim unchanged)');
    assert.equal(lands[0].cause, 'siphon');
    assert.equal(bouncesOf(sim).length, 0, 'Soul Siphon: no knock-back');
    assert.ok(demzo.demzoGrabTimer > 0, "Demzo's grab still showing");
    const grabX = demzo.demzoGrabX;
    const grabZ = demzo.demzoGrabZ;
    const skel = liveSkeletons(sim, 0).find((s) => s.sourceSlot === 'q' && s.sourceProjId === ball.id);
    assert.ok(skel, "Its Skeleton, the sim's");
    assert.ok(Math.hypot(skel.x - grabX, skel.z - grabZ) <= SIPHON_GRAB_MATCH_DIST, 'Its Skeleton in front of Demzo, at his grab');
    assert.equal(v.outcome, 'burst', 'Burst open into its Skeleton');
    assert.equal(v.cracked, true, 'Cracked open');
    assert.ok(v.crackX === grabX && v.crackZ === grabZ, 'Cracked right where Demzo grabbed it (the Siphon point)');
    assert.equal(v.crackAge, 0, 'Its crack starts this frame');
    assert.equal(v.lift, 0, 'On the turf');
    assert.equal(skeletonBallExitFx(v), 'crack_open', "The layer's crack-open burst, not its bone shards");
    assert.equal(keepSkeletonBallDrawn(v), false, 'No intact ball kept over its Skeleton');
    const start = { ...skeletonLandingStart(v, createSkeletonLandingStart()) };
    assert.equal(start.clash, true, 'Its Skeleton pops out of the crack (clashLandingFrame), not a rider stepping off');
    assert.ok(start.x === grabX && start.z === grabZ, 'From the crack');
    assert.equal(start.lift, 0, `Straight on the turf (y = 0), not the ${riderTop.toFixed(2)}u ball top`);
    assert.ok(riderTop > 0.5, 'A real drop-off skipped');
    assert.equal(start.sec, CLASH_LAND_SEC, 'Over CLASH_LAND_SEC, not RIDER_DROP_SEC');
    assert.ok(CLASH_LAND_SEC < RIDER_DROP_SEC && CLASH_CRACK_SEC > CLASH_LAND_SEC, 'A snappy touchdown inside the crack');
    const lf = createClashLandingFrame();
    const s0 = { ...clashLandingFrame(0, start.lift, lf) };
    assert.ok(s0.lift === 0 && s0.offset === 1 && s0.squashY === 1 && s0.sword === 0 && !s0.done, 'Touching down from the crack');
    let minY = 1;
    for (let k = 1; k <= 36; k++) {
      const cur = clashLandingFrame((k / 36) * CLASH_LAND_SEC, start.lift, lf);
      minY = Math.min(minY, cur.squashY);
      assert.equal(cur.lift, 0, 'On the turf all along');
    }
    assert.ok(minY < 0.8, `Squashes on touchdown (y ${minY.toFixed(2)})`);
    const end = { ...clashLandingFrame(CLASH_LAND_SEC, start.lift, lf) };
    assert.ok(end.done && end.offset === 0 && Math.abs(end.squashY - 1) < 1e-9 && end.sword === 1, "Rebounds into the Skeleton's own pose");
    // The crack stays where it cracked and ages with the renderer's clock until the visual is let go
    let frames = 0;
    while (tracker.get(ball.id)) {
      const age: number = v.crackAge;
      watchStep(sim, tracker);
      frames += 1;
      assert.ok(frames < 300, 'Let go in the end');
      if (!tracker.get(ball.id)) break;
      assert.ok(v.cracked && v.crackX === grabX && v.crackZ === grabZ, 'The crack stays where it cracked');
      assert.ok(Math.abs(v.crackAge - age - dt) < 1e-12, "The crack ages with the renderer's clock");
      assert.equal(skeletonBallExitFx(v), 'crack_open');
    }
    assert.ok(Math.abs(frames * dt - DEPARTED_KEEP_SEC) <= 2 * dt, `Let go after DEPARTED_KEEP_SEC (${frames} frames)`);
    const state = sim.getState();
    const visualKeys = ['cracked', 'crackX', 'crackZ', 'crackAge', 'airP', 'arcDist', 'lift'];
    for (const entity of [...state.projectiles, ...state.skeletons, ...state.skellyBounces, ...state.fighters]) {
      const leaked = Object.keys(entity).filter((k) => visualKeys.includes(k));
      assert.deepEqual(leaked, [], 'No crack visual in the sim state');
    }
    report.push(
      `siphon: cracked at Demzo's grab (${grabX.toFixed(2)}, ${grabZ.toFixed(2)}), its Skeleton on the turf (0, not ${riderTop.toFixed(2)}) over ${CLASH_LAND_SEC}s, squash ${minY.toFixed(2)}`,
    );
  }

  // 28b. Every other stop is unchanged: the intact ball and its rider fly the (proportional) arc, burst
  //      open in bone shards where they land, and the rider steps off the ball top over RIDER_DROP_SEC; a
  //      back or side wall still shatters it and its rider, dissolving over BALL_DISSOLVE_SEC. A Solar Wind draws
  //      it rolling on intact, shrinking with its hitbox and smouldering hotter (skeletonBallHeat), until it
  //      burns away: then it cracks open right where it burned (marked burned: charred), its full-size
  //      Skeleton popping out on the turf over CLASH_LAND_SEC, as off a Siphon
  const intact: Array<{ cause: SkeletonBallBurstCause; rig: () => { sim: Sim; ball: Proj } }> = [
    {
      cause: 'hit',
      rig: () => {
        const { sim, skelly } = skellyRig('cat');
        return { sim, ball: sim.spawnSkeletonBall(skelly) };
      },
    },
    {
      cause: 'bone_wall',
      rig: () => {
        const { sim, skelly } = mirrorWallRig();
        return { sim, ball: sim.spawnSkeletonBall(skelly) };
      },
    },
    {
      cause: 'winion',
      rig: () => {
        const { sim, skelly, enemy } = skellyRig('witch');
        assert.equal(sim.summonWinion(enemy), true);
        const eye = sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
        assert.ok(eye);
        eye.attackTimer = 999;
        sim.getState().projectiles.length = 0;
        skelly.x = eye.x;
        return { sim, ball: sim.spawnSkeletonBall(skelly) };
      },
    },
  ];
  const intactPeaks: string[] = [];
  for (const { cause, rig } of intact) {
    const { sim, ball } = rig();
    const tracker = new SkeletonBallVisualTracker();
    const b = watchToBounce(sim, tracker, ball.id, cause);
    assert.equal(b.cause, cause, `${cause}: knocked back by it`);
    const f = followArc(sim, tracker, b, 0, cause);
    assert.equal(f.exit, 'bones', `${cause}: bursts open in bone shards where it lands`);
    assert.equal(f.keep, false, `${cause}: its rider is the Skeleton now`);
    assert.equal(f.start.clash, false, `${cause}: a rider stepping off its ball`);
    assert.ok(Math.abs(f.start.lift - riderTop) < 1e-12, `${cause}: off the ball top, ${riderTop.toFixed(2)} up`);
    assert.equal(f.start.sec, RIDER_DROP_SEC, `${cause}: over RIDER_DROP_SEC`);
    const drop = { ...dropOffFrame(0, f.start.lift, createDropOffFrame()) };
    assert.ok(Math.abs(drop.lift - riderTop) < 1e-12 && drop.ride === 1 && drop.offset === 1, `${cause}: its drop-off starting as the rider on top`);
    assert.ok(f.peak > 0.95 * bounceArcPeak(f.ground), `${cause}: the intact ball on the proportional arc`);
    intactPeaks.push(`${cause} ${f.peak.toFixed(2)}`);
  }
  {
    const sim = new GameSimulation(['skelly_belly', 'sun'], { seed: 3 });
    sim.reset(['skelly_belly', 'sun'], 'playing', 'classic');
    const skelly = sim.getFighterById(0);
    const sun = sim.getFighterById(1);
    skelly.x = 0;
    skelly.z = P1_BASELINE_Z;
    sun.x = 0;
    sun.z = P2_BASELINE_Z;
    sun.wCooldown = 0;
    sim.stepWithInputs([IDLE, PRESS_W], dt);
    assert.equal(sun.sunWindArmed, true, 'Solar Wind armed');
    sim.drainEvents();
    const ball = sim.spawnSkeletonBall(skelly);
    const tracker = new SkeletonBallVisualTracker();
    tracker.sync(frozenSource(sim.getState()), dt);
    let lastRadius = skeletonBallDrawRadius(SKELLY_BALL_RADIUS);
    let lastHeat = 0;
    let shrinks = 0;
    let windFrames = 0;
    let last = { x: ball.x, z: ball.z };
    let events: SimEvent[] = [];
    for (let i = 0; i < 600 && ballAlive(sim, ball); i++) {
      events = watchStep(sim, tracker);
      if (!ballAlive(sim, ball)) break;
      const cur = tracker.get(ball.id);
      assert.ok(cur && cur.outcome === 'rolling', 'Solar Wind: rolling while it burns');
      assert.equal(cur.cracked, false, 'Solar Wind: intact while it burns');
      assert.ok(keepSkeletonBallDrawn(cur) && skeletonBallExitFx(cur) === 'none', 'Solar Wind: drawn rolling, nothing thrown yet');
      assert.equal(cur.inWind, ball.windBaseSpeed !== undefined, 'Solar Wind: in the wind when the sim has it');
      assert.equal(cur.drawRadius, skeletonBallDrawRadius(ball.radius), 'Solar Wind: drawn at its shrunk hitbox');
      assert.equal(cur.heat, skeletonBallHeat(ball), 'Solar Wind: smouldering by how far it shrank');
      assert.ok(cur.heat >= lastHeat && cur.drawRadius <= lastRadius, 'Solar Wind: only ever smaller and hotter');
      if (cur.drawRadius < lastRadius - 1e-12) shrinks += 1;
      if (cur.inWind) windFrames += 1;
      lastRadius = cur.drawRadius;
      lastHeat = cur.heat;
      last = { x: cur.x, z: cur.z };
    }
    // (it is drawn through every shrink but the last, the one that burns it up)
    const drawnShrinks = Math.ceil(Math.log(SOLAR_WIND_BURN_SIZE / SKELLY_BALL_RADIUS) / Math.log(SOLAR_WIND_SHRINK_MULT)) - 1;
    const hottest = Math.min(1, (1 - SOLAR_WIND_SHRINK_MULT ** drawnShrinks) / BURN_HEAT_SPAN);
    assert.ok(windFrames > 0 && shrinks >= 1, 'Solar Wind: seen shrinking');
    assert.equal(shrinks, drawnShrinks, 'Solar Wind: every shrink before the one that burns it is drawn');
    assert.ok(Math.abs(lastHeat - hottest) < 1e-9, `Solar Wind: smouldering as hot as it shrank (heat ${lastHeat.toFixed(2)} vs ${hottest.toFixed(2)})`);
    assert.ok(events.some((e) => e.type === 'wind_burn'), 'Solar Wind: burned away');
    assert.equal(bursts(events)[0]?.cause, 'solar_wind', 'Solar Wind: its Skeleton popping out where it burned (the sim)');
    assert.equal(bouncesOf(sim).length, 0, 'Solar Wind: no knock-back');
    const skel = liveSkeletons(sim, 0).find((s) => s.sourceSlot === 'q' && s.sourceProjId === ball.id);
    assert.ok(skel, "Solar Wind: its Skeleton, the sim's");
    assert.ok(skel.radius === SKELETON_RADIUS && skel.sizeMult === 1, 'Solar Wind: its Skeleton at full size');
    const v = tracker.get(ball.id);
    assert.ok(v && v.outcome === 'burst', 'Solar Wind: burst open into its Skeleton');
    assert.equal(v.cracked, true, 'Solar Wind: cracked open, like a Siphon');
    assert.equal(v.burned, true, 'Solar Wind: burned open (charred), not eaten');
    assert.ok(v.crackX === last.x && v.crackZ === last.z, 'Solar Wind: cracked right where it was last drawn burning');
    assert.ok(Math.hypot(skel.x - v.crackX, skel.z - v.crackZ) < 1e-9, 'Solar Wind: its Skeleton right at the crack');
    assert.ok(WIND_BURN_MATCH_DIST < SKELLY_NON_BACKWALL_BOUNCE_MIN, "Solar Wind: a knock-back's landing never reads as a burn");
    assert.equal(v.crackAge, 0, 'Solar Wind: its crack starts this frame');
    assert.equal(v.lift, 0, 'Solar Wind: on the turf');
    assert.equal(skeletonBallExitFx(v), 'crack_open', "Solar Wind: the layer's crack-open burst, not its bone shards");
    assert.equal(keepSkeletonBallDrawn(v), false, 'Solar Wind: no intact ball kept over its Skeleton');
    const start = { ...skeletonLandingStart(v, createSkeletonLandingStart()) };
    assert.ok(start.clash && start.x === v.crackX && start.z === v.crackZ, 'Solar Wind: its Skeleton popping out of the crack');
    assert.ok(start.lift === 0 && start.sec === CLASH_LAND_SEC, 'Solar Wind: on the turf over CLASH_LAND_SEC, no drop-off');
    report.push(
      `solar wind: shrank ${shrinks}x to ${lastRadius.toFixed(2)} (heat ${lastHeat.toFixed(2)}), cracked where it burned, a full-size Skeleton on the turf`,
    );
  }
  {
    // (a hit's knock-back flown out between two drawn frames: still the bone burst and the drop-off)
    const { sim, skelly } = skellyRig('cat');
    const ball = sim.spawnSkeletonBall(skelly);
    const tracker = new SkeletonBallVisualTracker();
    tracker.sync(frozenSource(sim.getState()), dt);
    for (let i = 0; i < 300; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.drainEvents();
      if (!ballAlive(sim, ball)) break;
      tracker.sync(frozenSource(sim.getState()), dt);
    }
    for (let i = 0; i < 300 && bouncesOf(sim).length > 0; i++) {
      sim.stepWithInputs([IDLE, IDLE], dt);
      sim.drainEvents();
    }
    tracker.sync(frozenSource(sim.getState()), dt);
    const v = tracker.get(ball.id);
    assert.ok(v && v.outcome === 'burst', 'unseen hit: burst');
    assert.ok(!v.cracked && skeletonBallExitFx(v) === 'bones', 'unseen hit: never cracked, its bone burst');
    const start = skeletonLandingStart(v, createSkeletonLandingStart());
    assert.ok(!start.clash && start.sec === RIDER_DROP_SEC && start.lift > 0.5, 'unseen hit: its rider dropping off the ball top');
  }
  for (const wall of ['Back wall', 'Side wall'] as const) {
    const { sim, skelly, enemy } = skellyRig('cat');
    skelly.x = -2.5;
    enemy.x = 3;
    const ball = sim.spawnSkeletonBall(skelly);
    if (wall === 'Side wall') {
      // (rolled into the side wall from mid-court, past the Cat)
      ball.vx = 9;
      ball.vz = -4;
      ball.z = 1;
    }
    const tracker = new SkeletonBallVisualTracker();
    tracker.sync(frozenSource(sim.getState()), dt);
    const seen: SimEvent[] = [];
    for (let i = 0; i < 300; i++) {
      const cur = tracker.get(ball.id);
      if (!cur || cur.outcome !== 'rolling') break;
      seen.push(...watchStep(sim, tracker));
    }
    const shatter = eventsOfType(seen, 'skelly_ball_shatter');
    assert.equal(shatter.length, 1, `${wall}: shattered in the sim`);
    const onSide = Math.abs(shatter[0].x) >= ARENA_HALF_WIDTH - SKELLY_BALL_RADIUS - 1e-9;
    assert.equal(onSide, wall === 'Side wall', `${wall}: broke on that wall`);
    const v = tracker.get(ball.id);
    assert.ok(v);
    assert.equal(v.outcome, 'shatter', `${wall}: shattered`);
    assert.equal(v.cracked, false, `${wall}: never cracked`);
    assert.equal(skeletonBallExitFx(v), 'bones_rider', `${wall}: its bones and its rider come apart`);
    let kept = 0;
    while (tracker.get(ball.id) && keepSkeletonBallDrawn(v)) {
      watchStep(sim, tracker);
      kept += 1;
      assert.ok(kept < 300);
    }
    assert.ok(Math.abs(kept * dt - BALL_DISSOLVE_SEC) <= 2 * dt, `${wall}: dissolving over BALL_DISSOLVE_SEC (${kept} frames)`);
  }
  report.push(`intact (bones + ${riderTop.toFixed(2)}u drop-off): ${intactPeaks.join(', ')}, unseen hit; back and side walls dissolve`);

  // 28c. Nothing outlives the match or the round: a reset forgets the cracked ball (and bumps the
  //      tracker's epoch, which drops the layer's cracks); a KO or the time running out drops it at once
  /** A Siphon's cracked ball, still tracked */
  const crackedRig = () => {
    const rig = siphonRig();
    const tracker = new SkeletonBallVisualTracker();
    const { v } = watchToSiphon(rig, tracker);
    assert.ok(v.cracked, 'Cracked open');
    return { ...rig, tracker };
  };
  {
    const { sim, tracker } = crackedRig();
    const epoch = tracker.epoch;
    sim.reset(['skelly_belly', 'demzo'], 'playing', 'classic');
    tracker.sync(frozenSource(sim.getState()), dt);
    assert.equal(tracker.count, 0, 'A reset: no cracked ball left');
    assert.equal(tracker.epoch, epoch + 1, "The tracker's epoch moves on: the layer drops its cracks");
  }
  {
    const { sim, skelly, demzo, ball, tracker } = crackedRig();
    demzo.hp = 1;
    demzo.demzoSiphonArmed = false;
    const finisher = sim.spawnSkeletonBall(skelly);
    finisher.x = demzo.x;
    finisher.z = demzo.z + 0.9;
    let ko = false;
    for (let i = 0; i < 30 && !ko; i++) {
      assert.ok(tracker.get(ball.id)?.cracked, 'Still cracked before the KO');
      ko = watchStep(sim, tracker).some((e) => e.type === 'ko');
    }
    assert.ok(ko, 'KO');
    assert.equal(tracker.get(ball.id), undefined, 'Its crack gone at once on the KO');
    for (let i = 0; i < 90; i++) watchStep(sim, tracker);
    assert.equal(tracker.get(ball.id), undefined, 'Never back');
  }
  {
    const { sim, ball, tracker } = crackedRig();
    // (a test handle: the clock about to run out)
    (sim.getState() as { timeRemaining: number }).timeRemaining = dt / 2;
    assert.ok(tracker.get(ball.id)?.cracked, 'Still cracked as the clock runs out');
    watchStep(sim, tracker);
    assert.equal(sim.getState().status, 'timeup', 'Time up');
    assert.equal(tracker.get(ball.id), undefined, 'No cracked ball left hanging');
    for (let i = 0; i < 90; i++) watchStep(sim, tracker);
    assert.equal(tracker.get(ball.id), undefined, 'Never picked up again');
  }
  report.push('reset / KO / time-up: no cracked ball left (epoch bumped)');

  // 28d. AI matches with Siphons and Solar Winds in them play bit-identical with and without the tracker
  //      (synced on the live state and on a deep-frozen copy every frame): it only ever reads, and a ball
  //      is drawn cracked only on a Siphon's burst, or burned only on a Solar Wind's
  {
    let cracks = 0;
    let burns = 0;
    let frames = 0;
    for (const [pair, seed] of [
      [['skelly_belly', 'demzo'], 3],
      [['demzo', 'skelly_belly'], 4],
      [['skelly_belly', 'demzo'], 7],
      [['skelly_belly', 'skelly_belly'], 5],
      [['skelly_belly', 'sun'], 3],
      [['sun', 'skelly_belly'], 6],
    ] as Array<[[string, string], number]>) {
      const play = (watch: boolean) => {
        const sim = new GameSimulation(pair, { seed });
        sim.reset(pair, 'playing', 'standard');
        const live = new SkeletonBallVisualTracker();
        const frozen = new SkeletonBallVisualTracker();
        const cracked = new Set<number>();
        const burned = new Set<number>();
        const hashes: string[] = [];
        for (let t = 0; t < 3600; t++) {
          const pre = sim.getState();
          if (pre.status !== 'playing') break;
          sim.stepWithInputs([computeHeuristicAiInput(pre, 0, dt, 'sweaty'), computeHeuristicAiInput(pre, 1, dt, 'sweaty')], dt);
          const state = sim.getState();
          const json = JSON.stringify(state);
          const events = sim.drainEvents();
          if (watch) {
            live.sync(state, dt);
            frozen.sync(frozenSource(state), dt);
            assert.equal(JSON.stringify(state), json, `The tracker wrote to the sim (tick ${state.tick})`);
            assert.equal(frozen.count, live.count);
            for (let i = 0; i < live.count; i++) {
              const v = live.at(i);
              assert.deepEqual(frozen.get(v.id), v, `Same visuals off a frozen copy (ball ${v.id})`);
              if (v.cracked && !cracked.has(v.id)) {
                cracked.add(v.id);
                if (v.burned) burned.add(v.id);
                const cause = v.burned ? 'solar_wind' : 'siphon';
                assert.ok(
                  events.some((e) => e.type === 'skelly_ball_land' && e.cause === cause),
                  `Cracked only on a ${v.burned ? 'Solar Wind burn' : "Siphon's burst"} (ball ${v.id})`,
                );
              }
            }
          }
          hashes.push(createHash('sha1').update(json).update(JSON.stringify(events)).digest('hex'));
        }
        return { hashes, cracks: cracked.size - burned.size, burns: burned.size };
      };
      const plain = play(false);
      const watched = play(true);
      assert.deepEqual(watched.hashes, plain.hashes, `${pair.join(' vs ')}: bit-identical with the ball visuals on`);
      cracks += watched.cracks;
      burns += watched.burns;
      frames += plain.hashes.length;
    }
    assert.ok(cracks >= 1, `Siphon cracks in the AI matches (${cracks})`);
    report.push(`${frames} AI frames bit-identical with/without (${cracks} siphon cracks, ${burns} wind burns)`);
  }
  return report.join('; ');
}

// PROJECTILE CLASHING DISABLED (kept commented, not deleted, in case it returns): the Round 9 clash
// visuals (a clash's cracked ball and its mini skeleton's forward vault). Standard auto-fire intercepted
// Q for 0 hero damage while letting enemy shots pass unimpeded, so the clash is gone from the sim and
// its crack now plays on a Soul Siphon instead (verifySkeletonBallSiphonVisuals above).
// /**
//  * 28. A Skeleton Ball stopped by a clash (its bounce's cause 'clash') is drawn cracked open where it
//  *     was stopped (SkeletonBallLayer's crack: shards, shell halves, dust and team flecks fading in
//  *     place) and from that frame only its mini skeleton vaults its 0-1 unit pop FORWARD (no intact ball
//  *     and no rider on one), facing the way it pops, on the same proportional (low, snappy) arc, in its
//  *     own side's colors, posed in the air (popping out leaning forward, tucked over the top, leaning into
//  *     the landing; never thrown back) over the 0-7 frames that pop lasts. A 0 pop (or one landed
//  *     between two frames) still cracks open and touches down on the turf. It touches down straight on the turf as its Skeleton (a puff of dust
//  *     and a squash-stretch into its run: no RIDER_DROP_SEC drop off a ball top). Every other knock-back
//  *     (a hit, a Bone Wall, a Mr. Eyeball, a side wall) is the intact ball and its rider as before, and a
//  *     back wall still dissolves it. A ball-vs-ball clash cracks both, each flying its own arc in its own
//  *     colors; one met mid-flight (or stopped on its first tick) is a flying skeleton from its first
//  *     frame; a reset, a KO or the time running out leaves no clash visual behind. All of it reads the
//  *     sim and never writes it: AI matches with clashes play bit-identical with and without it.
//  */
// function verifySkeletonBallClashVisuals(): string {
//   const dt = SIMULATION_STEP_SEC;
//   const report: string[] = [];
//   /** One step, then the tracker synced off a deep-frozen copy (any write would throw): the state never changes under it */
//   const watchStep = (sim: Sim, tracker: SkeletonBallVisualTracker): SimEvent[] => {
//     sim.stepWithInputs([IDLE, IDLE], dt);
//     const events = sim.drainEvents();
//     const state = sim.getState();
//     const json = JSON.stringify(state);
//     tracker.sync(frozenSource(state), dt);
//     assert.equal(JSON.stringify(state), json, 'The tracker never writes the sim');
//     return events;
//   };
//   /** Watches `ballId` roll (the intact ball, never cracked) until the sim knocks it back; returns its knock-back */
//   const watchToBounce = (sim: Sim, tracker: SkeletonBallVisualTracker, ballId: number, label: string): SkeletonBallBounce => {
//     tracker.sync(frozenSource(sim.getState()), dt);
//     for (let i = 0; i < 300; i++) {
//       const v = tracker.get(ballId);
//       if (v && v.outcome === 'rolling') {
//         assert.equal(skeletonBallLook(v), 'ball', `${label}: the intact ball while it rolls`);
//         assert.equal(v.clash, false, `${label}: never cracked while it rolls`);
//       }
//       watchStep(sim, tracker);
//       const b = bouncesOf(sim).find((e) => e.ballId === ballId);
//       if (b) return b;
//     }
//     assert.fail(`${label}: never knocked back`);
//   };
//   /**
//    * Follows a knocked-back ball's visual from the frame it is first seen on its arc to its landing: drawn
//    * as `look` every frame, in `team`'s colors, on the sim's own arc (over the ground from where it was
//    * stopped, up on bounceArcLift of that arc's ground), nothing thrown yet; a clash's crack staying where
//    * it cracked and ageing with the renderer's clock. Landing, it is the sim's Skeleton. Returns how the
//    * layers see it go: its exit effect, whether its slot is kept, how its Skeleton's landing starts.
//    */
//   const followArc = (
//     sim: Sim,
//     tracker: SkeletonBallVisualTracker,
//     b: SkeletonBallBounce,
//     team: 0 | 1,
//     look: SkeletonBallLook,
//     label: string,
//   ) => {
//     const v = tracker.get(b.ballId);
//     assert.ok(v, `${label}: tracked`);
//     const ground = Math.hypot(b.x - b.fromX, b.z - b.fromZ);
//     const crackX = v.crackX;
//     const crackZ = v.crackZ;
//     let frames = 0;
//     let live = 0;
//     let peak = 0;
//     while (v.outcome === 'bouncing') {
//       assert.ok(frames < 600, `${label}: lands`);
//       assert.equal(skeletonBallLook(v), look, `${label}: drawn as '${look}' all along`);
//       assert.equal(v.clash, look === 'flying', `${label}: ${look === 'flying' ? 'cracked open' : 'intact'}`);
//       assert.equal(v.team, team, `${label}: in its own side's colors`);
//       assert.ok(keepSkeletonBallDrawn(v) && skeletonBallExitFx(v) === 'none', `${label}: drawn, nothing thrown yet`);
//       const p = b.airSec > 1e-9 ? Math.max(0, Math.min(1, 1 - b.airTimer / b.airSec)) : 1;
//       assert.ok(
//         Math.abs(v.x - (b.fromX + (b.x - b.fromX) * p)) < 1e-9 && Math.abs(v.z - (b.fromZ + (b.z - b.fromZ) * p)) < 1e-9,
//         `${label}: over the ground on the sim's own arc`,
//       );
//       assert.ok(
//         Math.abs(v.lift - bounceArcLift(p, ground)) < 1e-12 && Math.abs(v.arcDist - ground) < 1e-12 && Math.abs(v.airP - p) < 1e-12,
//         `${label}: up on its proportional arc`,
//       );
//       if (v.clash) assert.ok(v.crackX === crackX && v.crackZ === crackZ, `${label}: the crack stays where it cracked`);
//       peak = Math.max(peak, v.lift);
//       const age: number = v.crackAge;
//       const tick = sim.getState().tick;
//       watchStep(sim, tracker);
//       if (v.clash) assert.ok(Math.abs(v.crackAge - age - dt) < 1e-12, `${label}: the crack ages with the renderer's clock`);
//       if (sim.getState().tick > tick) live += 1;
//       frames += 1;
//     }
//     assert.equal(v.outcome, 'burst', `${label}: landed into its Skeleton`);
//     const skel = liveSkeletons(sim, team).find((s) => s.sourceSlot === 'q' && s.sourceProjId === b.ballId);
//     assert.ok(skel, `${label}: its Skeleton, the sim's`);
//     assert.ok(Math.hypot(v.x - b.x, v.z - b.z) <= SKELLY_BALL_SPEED * dt * 1.5, `${label}: drawn down where its arc came down`);
//     return {
//       v,
//       skel,
//       frames,
//       live,
//       peak,
//       ground,
//       exit: skeletonBallExitFx(v),
//       keep: keepSkeletonBallDrawn(v),
//       start: { ...skeletonLandingStart(v, createSkeletonLandingStart()) },
//     };
//   };
//   /**
//    * Skelly Belly's ball and a Cat shot meeting head-on down the middle lane: a clash. `draw` (a test
//    * handle on this throwaway match's RNG, whose only consumers are Skelly Belly's bounces) fixes every
//    * bounce draw: 0.999 for a full 1 unit pop, long enough to be met mid-flight
//    */
//   const clashRig = (draw?: number) => {
//     const { sim, skelly, enemy } = skellyRig('cat');
//     if (draw !== undefined) (sim as unknown as { nextRandom: () => number }).nextRandom = () => draw;
//     const ball = sim.spawnSkeletonBall(skelly);
//     const shot = sim.spawnStandardAttack(enemy);
//     shot.x = 0;
//     shot.vx = 0;
//     shot.homingPhase = undefined;
//     return { sim, skelly, enemy, ball, shot };
//   };
//   const riderTop = riderStandHeight(skeletonBallDrawRadius(SKELLY_BALL_RADIUS));
//   const popFrames = {
//     lo: Math.floor(SKELLY_BALL_CLASH_BOUNCE_MIN / SKELLY_BALL_SPEED / dt),
//     hi: Math.ceil(SKELLY_BALL_CLASH_BOUNCE_MAX / SKELLY_BALL_SPEED / dt),
//   };
//
//   // 28a. A clash: from the frame it is stopped the ball is cracked open where it was stopped and only its
//   //      mini skeleton vaults the arc forward (the same proportional arc, low for 0-1 units, Skelly
//   //      Belly's colors, facing the way it pops) over the 0-7 frames it lasts; it lands straight on the turf (a puff of dust, its
//   //      squash-stretch landing: no RIDER_DROP_SEC drop off a ball top), its Skeleton the sim's
//   {
//     const { sim, ball, shot } = clashRig();
//     const tracker = new SkeletonBallVisualTracker();
//     const b = watchToBounce(sim, tracker, ball.id, 'clash');
//     assert.equal(b.cause, 'clash', 'Stopped by the clash');
//     assert.equal(sim.getState().projectiles.includes(shot), true, "The enemy shot flies on (the sim's clash, untouched)");
//     const v = tracker.get(ball.id);
//     assert.ok(v);
//     assert.equal(v.outcome, 'bouncing');
//     assert.equal(skeletonBallLook(v), 'flying', 'Cracked open at once: only its mini skeleton is drawn, no intact ball');
//     assert.ok(v.clash && v.crackX === b.fromX && v.crackZ === b.fromZ, "Cracked where the clash stopped it (its knock-back's start)");
//     assert.equal(v.crackAge, Math.max(0, b.airSec - b.airTimer), 'Cracked just now');
//     assert.ok(b.z <= b.fromZ + 1e-12, 'Popping forward, on toward the enemy (team 0 throws to -z)');
//     if (b.z < b.fromZ - 1e-6) {
//       assert.ok(Math.cos(v.heading - Math.atan2(b.x - b.fromX, b.z - b.fromZ)) > 0.99, 'Facing the way it pops: a vault, never blown backward');
//     }
//     const f = followArc(sim, tracker, b, 0, 'flying', 'clash');
//     assert.ok(f.live >= popFrames.lo && f.live <= popFrames.hi + 1, `Flew ${f.live} live frames (${popFrames.lo}-${popFrames.hi} for a 0-1 unit pop)`);
//     assert.ok(
//       f.peak <= bounceArcPeak(f.ground) + 1e-12 && f.peak <= bounceArcPeak(SKELLY_BALL_CLASH_BOUNCE_MAX) + 1e-12,
//       `Its skeleton on the low proportional arc: up to ${f.peak.toFixed(2)} over ${f.ground.toFixed(2)}`,
//     );
//     assert.ok(bounceArcPeak(SKELLY_BALL_CLASH_BOUNCE_MAX) <= BOUNCE_ARC_MIN_PEAK + 1e-12, 'A low, snappy hop: never a tall pop-up');
//     assert.equal(f.exit, 'landing_dust', 'Touching down: a puff of dust, no bone burst (it cracked long before)');
//     assert.equal(f.keep, false, 'The layer lets it go at once: no dissolve, its Skeleton takes over');
//     assert.equal(f.start.clash, true, 'Its Skeleton lands out of the flight');
//     assert.equal(f.start.lift, 0, `Straight on the turf: no drop off a ball top (a rider's ${riderTop.toFixed(2)} up)`);
//     assert.ok(riderTop > 0.7, 'Which a rider steps off from');
//     assert.equal(f.start.sec, CLASH_LAND_SEC, 'Its squash-stretch touchdown, not the RIDER_DROP_SEC drop-off');
//     assert.equal(f.start.flyAge, f.v.crackAge, 'Its airborne pose carrying on from its flight');
//     assert.ok(Math.hypot(f.start.x - f.skel.x, f.start.z - f.skel.z) < 0.5, 'Touching down where its Skeleton stands');
//     const state = sim.getState();
//     for (const entity of [...state.projectiles, ...state.skeletons, ...state.skellyBounces]) {
//       const leaked = Object.keys(entity).filter((k) => ['clash', 'crackX', 'crackZ', 'crackAge', 'airP', 'arcDist', 'lift'].includes(k));
//       assert.deepEqual(leaked, [], 'No clash visual in the sim state');
//     }
//     report.push(
//       `clash: cracked at (${b.fromX.toFixed(2)}, ${b.fromZ.toFixed(2)}), only its skeleton flew ${f.live} frames up to ${f.peak.toFixed(2)} over ${f.ground.toFixed(2)}, touched down from 0 (not ${riderTop.toFixed(2)}) in ${CLASH_LAND_SEC}s`,
//     );
//   }
//
//   // 28b. Its pose in the air (flyingSkeletonPose): pops out of the cracked ball at once (a small overshoot
//   //      to full size within CLASH_POP_SEC) and vaults FORWARD off it: leaning forward on launch, tucked
//   //      over the top (its pitch peaking there), leaning into the landing, never thrown back; arms swung
//   //      out ahead and beating, legs trailing off the push then swung forward under it, a twist that
//   //      unwinds before it lands; read off how far through the flight it is, so a 0-7 frame pop shows
//   //      the whole vault. Less Animation keeps the vault, no beating or twist. Its touchdown
//   //      (clashLandingFrame) squashes and rebounds into its run over CLASH_LAND_SEC (quicker than a
//   //      rider's RIDER_DROP_SEC), ending exactly on the Skeleton's own pose.
//   {
//     const pose = createFlyingSkeletonPose();
//     const seed = 7 * 1.7;
//     flyingSkeletonPose(0, 0, seed, false, pose);
//     assert.ok(pose.pop > 0.5 && pose.pop < 0.6, `Pops out small (${pose.pop.toFixed(2)})`);
//     let popPeak = 0;
//     for (let k = 0; k <= 20; k++) popPeak = Math.max(popPeak, flyingSkeletonPose((k / 20) * CLASH_POP_SEC, 0.05, seed, false, pose).pop);
//     assert.ok(popPeak > 1 && popPeak < 1.06, `A small overshoot (${popPeak.toFixed(3)})`);
//     assert.equal(flyingSkeletonPose(CLASH_POP_SEC, 0.3, seed, false, pose).pop, 1, 'Full size by CLASH_POP_SEC');
//     const launch = { ...flyingSkeletonPose(0, 0, seed, false, pose) };
//     assert.equal(launch.pitch, FLYING_LAUNCH_PITCH, 'Leaning forward on launch');
//     assert.ok(FLYING_LAUNCH_PITCH > 0 && FLYING_LAND_PITCH > 0, 'Forward, then forward: never thrown back');
//     assert.ok(launch.armForwardL < -0.5 && launch.armForwardR < -0.5, 'Arms swung out ahead off the push');
//     assert.ok(launch.legL + launch.legR > 0.4, 'Legs trailing off the push');
//     assert.ok(Math.abs(flyingSkeletonPose(0.1, 1, seed, false, pose).pitch - FLYING_LAND_PITCH) < 1e-12, 'Leaning into the landing');
//     const top = flyingSkeletonPose(0.05, 0.5, seed, false, createFlyingSkeletonPose());
//     assert.ok(top.pitch > Math.max(FLYING_LAUNCH_PITCH, FLYING_LAND_PITCH) + 0.4, `Vaulting over tucked (${top.pitch.toFixed(2)} at the top)`);
//     assert.ok(top.legL + top.legR < -0.3, 'Legs swung forward under it at the top');
//     const spreads: number[] = [];
//     let scissor = 0;
//     for (let k = 0; k <= 18; k++) {
//       const p = k / 18;
//       // (a full 1 unit pop: about 0.11s)
//       flyingSkeletonPose(p * 0.11, p, seed, false, pose);
//       assert.ok(pose.pitch >= FLYING_LAUNCH_PITCH - 1e-12, 'Pitched forward all along: never blown backward');
//       assert.ok(pose.armSpreadL > 0.8 && pose.armSpreadR > 0.8, 'Arms out to its sides');
//       assert.ok(pose.armForwardL < 0 && pose.armForwardR < 0, 'Reaching ahead all along');
//       spreads.push(pose.armSpreadL);
//       if (Math.abs(pose.legL - pose.legR) > 0.3) scissor += 1;
//     }
//     assert.ok(Math.max(...spreads) - Math.min(...spreads) > 0.15, 'Arms beating');
//     assert.ok(scissor >= 2, 'A scissor kick off the push');
//     assert.ok(Math.abs(launch.spin) < 1e-9, 'No twist on launch...');
//     assert.ok(Math.abs(top.spin) > 0.2, '...twisting a hair at the top...');
//     assert.ok(Math.abs(flyingSkeletonPose(0.1, 1, seed, false, pose).spin) < 1e-9, '...unwound by the landing');
//     for (const p of [0, 0.5, 1]) {
//       const fast = flyingSkeletonPose(0.004, p, seed, false, createFlyingSkeletonPose());
//       for (const value of Object.values(fast)) assert.ok(Number.isFinite(value), 'No NaN, however short the flight');
//     }
//     const calm = [0.02, 0.09, 0.2].map((a) => ({ ...flyingSkeletonPose(a, 0.5, seed, true, createFlyingSkeletonPose()) }));
//     for (const c of calm) {
//       assert.ok(c.roll === 0 && c.spin === 0, 'Less Animation: no tumble or twist');
//       assert.equal(c.armSpreadL, calm[0].armSpreadL, 'Less Animation: a still pose');
//       assert.equal(c.pitch, calm[0].pitch, 'Less Animation: the same pitch at the same point of the arc');
//       assert.ok(c.pitch > FLYING_LAND_PITCH, 'Less Animation: still the forward vault');
//     }
//     const lf = createClashLandingFrame();
//     const s0 = { ...clashLandingFrame(0, 0, lf) };
//     assert.ok(s0.lift === 0 && s0.offset === 1 && s0.air === 1 && s0.squashY === 1 && s0.sword === 0 && !s0.done, 'Touching down out of its flight');
//     let minY = 1;
//     let maxY = 1;
//     let bulge = 1;
//     for (let k = 1; k <= 36; k++) {
//       const cur = clashLandingFrame((k / 36) * CLASH_LAND_SEC, 0, lf);
//       if (cur.squashY < minY) {
//         minY = cur.squashY;
//         bulge = cur.squashXZ;
//       }
//       maxY = Math.max(maxY, cur.squashY);
//       assert.equal(cur.lift, 0, 'On the turf all along');
//     }
//     assert.ok(minY < 0.8 && bulge > 1.1, `Squashes on touchdown (y ${minY.toFixed(2)}, x/z ${bulge.toFixed(2)})`);
//     assert.ok(maxY > 1 && maxY < 1.1, `Stretches back a hair (${maxY.toFixed(2)})`);
//     const end = { ...clashLandingFrame(CLASH_LAND_SEC, 0, lf) };
//     assert.ok(
//       end.done && end.lift === 0 && end.offset === 0 && end.air === 0 && Math.abs(end.squashY - 1) < 1e-9 && Math.abs(end.squashXZ - 1) < 1e-9 && end.sword === 1,
//       "Ends on the Skeleton's own pose",
//     );
//     assert.ok(CLASH_LAND_SEC < RIDER_DROP_SEC, 'Quicker than a rider stepping off');
//     const left = { ...clashLandingFrame(0.3 * CLASH_LAND_SEC, 0.4, lf) };
//     assert.equal(left.lift, 0, 'Whatever of its arc was left falls away at once');
//     report.push(`pose: pop ${popPeak.toFixed(2)} in ${CLASH_POP_SEC}s, forward vault pitch ${FLYING_LAUNCH_PITCH} -> ${top.pitch.toFixed(2)} -> ${FLYING_LAND_PITCH}; touchdown squash ${minY.toFixed(2)} over ${CLASH_LAND_SEC}s`);
//   }
//
//   // 28c. Every other knock-back is unchanged: the intact ball and its rider fly the (proportional) arc,
//   //      burst open in bone shards where they land, and the rider steps off the ball top over
//   //      RIDER_DROP_SEC; a back wall still shatters it and its rider, dissolving over BALL_DISSOLVE_SEC
//   const intact: Array<{ cause: SkeletonBallBurstCause; rig: () => { sim: Sim; ball: Proj } }> = [
//     {
//       cause: 'hit',
//       rig: () => {
//         const { sim, skelly } = skellyRig('cat');
//         return { sim, ball: sim.spawnSkeletonBall(skelly) };
//       },
//     },
//     {
//       cause: 'bone_wall',
//       rig: () => {
//         const { sim, skelly } = mirrorWallRig();
//         return { sim, ball: sim.spawnSkeletonBall(skelly) };
//       },
//     },
//     {
//       cause: 'winion',
//       rig: () => {
//         const { sim, skelly, enemy } = skellyRig('witch');
//         assert.equal(sim.summonWinion(enemy), true);
//         const eye = sim.getState().winions.find((w) => w.active && w.ownerTeam === 1);
//         assert.ok(eye);
//         eye.attackTimer = 999;
//         sim.getState().projectiles.length = 0;
//         skelly.x = eye.x;
//         return { sim, ball: sim.spawnSkeletonBall(skelly) };
//       },
//     },
//     {
//       cause: 'side_wall',
//       rig: () => {
//         const { sim, skelly } = skellyRig('cat');
//         const ball = sim.spawnSkeletonBall(skelly);
//         ball.vx = 9;
//         ball.vz = -4;
//         return { sim, ball };
//       },
//     },
//   ];
//   const intactPeaks: string[] = [];
//   for (const { cause, rig } of intact) {
//     const { sim, ball } = rig();
//     const tracker = new SkeletonBallVisualTracker();
//     const b = watchToBounce(sim, tracker, ball.id, cause);
//     assert.equal(b.cause, cause, `${cause}: knocked back by it`);
//     const f = followArc(sim, tracker, b, 0, 'ball', cause);
//     assert.equal(f.exit, 'bones', `${cause}: bursts open in bone shards where it lands`);
//     assert.equal(f.keep, false, `${cause}: its rider is the Skeleton now`);
//     assert.equal(f.start.clash, false, `${cause}: a rider stepping off its ball`);
//     assert.ok(Math.abs(f.start.lift - riderTop) < 1e-12, `${cause}: off the ball top, ${riderTop.toFixed(2)} up`);
//     assert.equal(f.start.sec, RIDER_DROP_SEC, `${cause}: over RIDER_DROP_SEC`);
//     const drop = { ...dropOffFrame(0, f.start.lift, createDropOffFrame()) };
//     assert.ok(Math.abs(drop.lift - riderTop) < 1e-12 && drop.ride === 1 && drop.offset === 1, `${cause}: its drop-off starting as the rider on top`);
//     assert.ok(f.peak > 0.95 * bounceArcPeak(f.ground), `${cause}: the intact ball on the proportional arc`);
//     intactPeaks.push(`${cause} ${f.peak.toFixed(2)}`);
//   }
//   {
//     const { sim, skelly, enemy } = skellyRig('cat');
//     skelly.x = -2.5;
//     enemy.x = 3;
//     const ball = sim.spawnSkeletonBall(skelly);
//     const tracker = new SkeletonBallVisualTracker();
//     tracker.sync(frozenSource(sim.getState()), dt);
//     for (let i = 0; i < 300; i++) {
//       const cur = tracker.get(ball.id);
//       if (!cur || cur.outcome !== 'rolling') break;
//       assert.equal(skeletonBallLook(cur), 'ball', 'Back wall: the intact ball while it rolls');
//       watchStep(sim, tracker);
//     }
//     const v = tracker.get(ball.id);
//     assert.ok(v);
//     assert.equal(v.outcome, 'shatter', 'Back wall: shattered');
//     assert.equal(skeletonBallExitFx(v), 'bones_rider', 'Its bones and its rider come apart');
//     assert.equal(skeletonBallLook(v), 'ball', 'The intact ball dissolving');
//     let kept = 0;
//     while (tracker.get(ball.id) && keepSkeletonBallDrawn(v)) {
//       watchStep(sim, tracker);
//       kept += 1;
//       assert.ok(kept < 300);
//     }
//     assert.ok(Math.abs(kept * dt - BALL_DISSOLVE_SEC) <= 2 * dt, `Dissolving over BALL_DISSOLVE_SEC (${kept} frames)`);
//   }
//   report.push(`intact (bones + ${riderTop.toFixed(2)}u drop-off): ${intactPeaks.join(', ')}; back wall dissolves`);
//
//   // 28d. Ball vs ball: both crack open at their own impact points and both mini skeletons vault their
//   //      own arcs forward (past each other) in their own colors, keyed by ball id (nothing crosses), each
//   //      touching down as its own side's Skeleton
//   {
//     const sim = new GameSimulation(['skelly_belly', 'skelly_belly'], { seed: 13 });
//     sim.reset(['skelly_belly', 'skelly_belly'], 'playing', 'classic');
//     const a = sim.getFighterById(0);
//     const c = sim.getFighterById(1);
//     a.x = 0;
//     c.x = 0;
//     sim.drainEvents();
//     const tracker = new SkeletonBallVisualTracker();
//     const ballA = sim.spawnSkeletonBall(a);
//     const ballC = sim.spawnSkeletonBall(c);
//     tracker.sync(frozenSource(sim.getState()), dt);
//     for (let i = 0; i < 300 && bouncesOf(sim).length < 2; i++) watchStep(sim, tracker);
//     const bA = bounceOfBall(sim, ballA, 'team 0');
//     const bC = bounceOfBall(sim, ballC, 'team 1');
//     assert.ok(bA.cause === 'clash' && bC.cause === 'clash', 'Both stopped by the clash');
//     const vA = tracker.get(ballA.id);
//     const vC = tracker.get(ballC.id);
//     assert.ok(vA && vC && vA !== vC, 'Two visuals, one per ball id');
//     const arcs = [
//       { v: vA, b: bA, team: 0 as const, ground: Math.hypot(bA.x - bA.fromX, bA.z - bA.fromZ) },
//       { v: vC, b: bC, team: 1 as const, ground: Math.hypot(bC.x - bC.fromX, bC.z - bC.fromZ) },
//     ];
//     for (const { v, b, team } of arcs) {
//       assert.equal(skeletonBallLook(v), 'flying', `team ${team}: cracked open, its skeleton flying`);
//       assert.ok(v.crackX === b.fromX && v.crackZ === b.fromZ, `team ${team}: cracked at its own impact point`);
//       assert.equal(v.team, team, `team ${team}: its own side's colors`);
//       // (team 0 throws to -z, team 1 to +z)
//       assert.ok((b.z - b.fromZ) * (team === 0 ? -1 : 1) >= -1e-12, `team ${team}: popping forward, its own way`);
//     }
//     assert.ok(Math.abs(vA.crackZ - vC.crackZ) > 0.1, 'Two cracks, apart');
//     const peaks = [0, 0];
//     for (let i = 0; i < 600 && arcs.some(({ v }) => v.outcome === 'bouncing'); i++) {
//       for (const { v, b, team, ground } of arcs) {
//         if (v.outcome !== 'bouncing') continue;
//         const p = b.airSec > 1e-9 ? Math.max(0, Math.min(1, 1 - b.airTimer / b.airSec)) : 1;
//         assert.ok(
//           Math.abs(v.x - (b.fromX + (b.x - b.fromX) * p)) < 1e-9 && Math.abs(v.z - (b.fromZ + (b.z - b.fromZ) * p)) < 1e-9,
//           `team ${team}: on its own arc`,
//         );
//         assert.ok(Math.abs(v.lift - bounceArcLift(p, ground)) < 1e-12, `team ${team}: up on its own proportional arc`);
//         assert.ok(v.team === team && skeletonBallLook(v) === 'flying', `team ${team}: its own colors, flying`);
//         peaks[team] = Math.max(peaks[team], v.lift);
//       }
//       watchStep(sim, tracker);
//     }
//     for (const { v, b, team } of arcs) {
//       assert.equal(v.outcome, 'burst', `team ${team}: touched down`);
//       assert.equal(skeletonBallExitFx(v), 'landing_dust', `team ${team}: a puff of dust`);
//       const start = skeletonLandingStart(v, createSkeletonLandingStart());
//       assert.ok(start.clash && start.lift === 0, `team ${team}: straight on the turf`);
//       const skel = liveSkeletons(sim, team).find((s) => s.sourceSlot === 'q' && s.sourceProjId === b.ballId);
//       assert.ok(skel, `team ${team}: its own side's Skeleton`);
//     }
//     report.push(`ball vs ball: 2 cracks (z ${vA.crackZ.toFixed(2)} / ${vC.crackZ.toFixed(2)}), 2 skeletons in their own colors up to ${peaks[0].toFixed(2)} / ${peaks[1].toFixed(2)}`);
//   }
//
//   // 28e. Met mid-flight (a late join, a snapshot): a flying skeleton from its first frame, its crack as old
//   //      as the flight already flown, already full size; stopped on its very first tick (no frame ever
//   //      saw it roll): the same, no intact ball flashed
//   {
//     // (a full 1 unit pop: about 6.7 live ticks in the air; met 5 in, past its CLASH_POP_SEC pop-in)
//     const { sim, ball } = clashRig(0.999);
//     stepIdle(sim, 240, () => !ballAlive(sim, ball));
//     const b = bounceOfBall(sim, ball, 'mid-flight');
//     assert.equal(b.cause, 'clash');
//     waitOutHitstop(sim);
//     stepIdle(sim, 5);
//     assert.ok(b.airTimer > 0 && b.airTimer < b.airSec, 'Part-way through its flight');
//     const tracker = new SkeletonBallVisualTracker();
//     tracker.sync(frozenSource(sim.getState()), dt);
//     const v = tracker.get(ball.id);
//     assert.ok(v);
//     assert.equal(v.outcome, 'bouncing', 'Picked up on its arc');
//     assert.equal(skeletonBallLook(v), 'flying', 'A flying skeleton from its very first frame (no intact ball flashed)');
//     assert.ok(v.clash && v.crackX === b.fromX && v.crackZ === b.fromZ, 'Its crack where it was stopped');
//     assert.ok(Math.abs(v.crackAge - (b.airSec - b.airTimer)) < 1e-12 && v.crackAge > 0, 'As old as the flight already flown');
//     assert.equal(flyingSkeletonPose(v.crackAge, v.airP, v.id * 1.7, false, createFlyingSkeletonPose()).pop, 1, 'Already full size (no pop-in mid-air)');
//     const f = followArc(sim, tracker, b, 0, 'flying', 'mid-flight');
//     assert.ok(f.exit === 'landing_dust' && f.start.clash && f.start.lift === 0, 'Touching down on the turf');
//   }
//   {
//     const { sim, skelly, enemy } = skellyRig('cat');
//     const ball = sim.spawnSkeletonBall(skelly);
//     const shot = sim.spawnStandardAttack(enemy);
//     shot.x = ball.x;
//     shot.z = ball.z - 0.5;
//     shot.vx = 0;
//     shot.homingPhase = undefined;
//     const tracker = new SkeletonBallVisualTracker();
//     watchStep(sim, tracker);
//     assert.equal(ballAlive(sim, ball), false, 'Stopped on its first tick');
//     const b = bounceOfBall(sim, ball, 'first tick');
//     assert.equal(b.cause, 'clash', 'By a clash');
//     const v = tracker.get(ball.id);
//     assert.ok(v);
//     assert.equal(v.outcome, 'bouncing');
//     assert.equal(skeletonBallLook(v), 'flying', 'Its first frame: already cracked, its skeleton flying');
//     assert.ok(v.clash && v.crackX === b.fromX && v.crackZ === b.fromZ && v.crackAge === Math.max(0, b.airSec - b.airTimer));
//     assert.equal(v.team, 0, "Skelly Belly's colors");
//     const f = followArc(sim, tracker, b, 0, 'flying', 'first tick');
//     assert.ok(f.exit === 'landing_dust' && f.start.lift === 0, 'Touching down on the turf');
//   }
//   report.push('mid-flight / first-tick clash: flying skeleton from the first frame');
//
//   // 28f. Nothing outlives the match or the round: a reset forgets every clash visual (and bumps the
//   //      tracker's epoch, which drops the layer's cracks); a KO clears the knock-back and the flying
//   //      skeleton goes at once (no dissolve, no landing); the time running out ends the round the same
//   //      way (the sim's own KO teardown), and no flying skeleton is drawn or picked up again
//   /** A clash's skeleton in the air, tracked from its roll */
//   const clashInAir = () => {
//     // (a full 1 unit pop, so it is still in the air a few ticks on)
//     const rig = clashRig(0.999);
//     const tracker = new SkeletonBallVisualTracker();
//     const b = watchToBounce(rig.sim, tracker, rig.ball.id, 'in the air');
//     assert.equal(b.cause, 'clash');
//     const v = tracker.get(rig.ball.id);
//     assert.ok(v && skeletonBallLook(v) === 'flying', 'Its skeleton flying');
//     return { ...rig, tracker, b };
//   };
//   {
//     const { sim, tracker } = clashInAir();
//     const epoch = tracker.epoch;
//     sim.reset(['skelly_belly', 'cat'], 'playing', 'classic');
//     tracker.sync(frozenSource(sim.getState()), dt);
//     assert.equal(tracker.count, 0, 'A reset: no clash visual left');
//     assert.equal(tracker.epoch, epoch + 1, "The tracker's epoch moves on: the layer drops its cracks");
//   }
//   {
//     const { sim, skelly, enemy, ball, tracker } = clashInAir();
//     enemy.hp = 1;
//     const finisher = sim.spawnSkeletonBall(skelly);
//     finisher.x = enemy.x;
//     finisher.z = enemy.z + 0.9;
//     let ko = false;
//     for (let i = 0; i < 30 && !ko; i++) {
//       if (!ko) assert.ok(bouncesOf(sim).some((e) => e.ballId === ball.id), 'Still in the air before the KO');
//       ko = watchStep(sim, tracker).some((e) => e.type === 'ko');
//     }
//     assert.ok(ko, 'KO');
//     assert.equal(bouncesOf(sim).length, 0, "The KO cleared the sim's knock-back");
//     assert.equal(tracker.get(ball.id), undefined, 'Its flying skeleton gone at once: no dissolve');
//     for (let i = 0; i < 90; i++) watchStep(sim, tracker);
//     assert.equal(tracker.get(ball.id), undefined, 'Never back');
//     assert.equal(liveSkeletons(sim, 0).length, 0, 'And it never landed');
//   }
//   {
//     const { sim, ball, tracker } = clashInAir();
//     // (a test handle: the clock about to run out)
//     (sim.getState() as { timeRemaining: number }).timeRemaining = dt / 2;
//     assert.ok(bouncesOf(sim).some((e) => e.ballId === ball.id), 'Still in the air as the clock runs out');
//     const events = watchStep(sim, tracker);
//     assert.equal(sim.getState().status, 'timeup', 'Time up');
//     assert.ok(events.some((e) => e.type === 'ko'), 'Time up ends the round like a KO...');
//     assert.equal(bouncesOf(sim).length, 0, "...clearing the sim's knock-back");
//     assert.equal(tracker.get(ball.id), undefined, 'No flying skeleton left hanging');
//     for (let i = 0; i < 90; i++) watchStep(sim, tracker);
//     assert.equal(tracker.get(ball.id), undefined, 'Never picked up again');
//     const late = new SkeletonBallVisualTracker();
//     late.sync(frozenSource(sim.getState()), dt);
//     assert.equal(late.get(ball.id), undefined, 'Not even by a tracker joining late');
//   }
//   report.push('reset / KO / time-up: no clash visual left (epoch bumped)');
//
//   // 28h. A 0 pop (a 0 draw, or held by a baseline): the clash cracks it open and its skeleton is down at
//   //      once. Synced every frame, it is a flying skeleton at the end of a 0-length arc (no lift, no
//   //      NaN) for at most a frame, then touches down on the turf. Landed between two frames (no frame saw
//   //      its bounce: its Skeleton, sparing the shot, is the only sign) it still cracks open where the
//   //      ball was last drawn and touches down from there, from the turf: never an intact ball's rider
//   //      dropping off its top over RIDER_DROP_SEC. An unseen hit's landing still is that drop-off.
//   {
//     const { sim, ball } = clashRig(0);
//     const tracker = new SkeletonBallVisualTracker();
//     const b = watchToBounce(sim, tracker, ball.id, 'zero pop');
//     assert.equal(b.cause, 'clash');
//     assert.ok(b.distance === 0 && b.airSec === 0 && b.airTimer === 0 && b.z === b.fromZ, 'A 0 pop: no flight');
//     const v = tracker.get(ball.id);
//     assert.ok(v && skeletonBallLook(v) === 'flying', 'Cracked open: its skeleton, no intact ball');
//     assert.ok(v.lift === 0 && v.airP === 1 && v.arcDist === 0, 'Already down: the end of a 0-length arc');
//     assert.ok([v.x, v.z, v.speed, v.lift, v.dirX, v.dirZ].every(Number.isFinite), 'No NaN');
//     assert.ok(v.crackX === b.fromX && v.crackZ === b.fromZ, 'Cracked where it was stopped');
//     assert.equal(bounceArcPeak(0), 0, 'A 0-length arc has no peak');
//     assert.equal(bounceArcLift(0.5, 0), 0, '...and no lift');
//     const f = followArc(sim, tracker, b, 0, 'flying', 'zero pop');
//     assert.ok(f.live <= 1, `Down on the next live tick (${f.live})`);
//     assert.ok(f.exit === 'landing_dust' && f.keep === false, 'A puff of dust, its Skeleton takes over');
//     assert.ok(f.start.clash && f.start.lift === 0 && f.start.sec === CLASH_LAND_SEC, 'Touching down from the turf: no rider drop-off');
//     assert.ok(Math.hypot(f.start.x - b.fromX, f.start.z - b.fromZ) < 1e-9, 'Right where it cracked');
//   }
//   for (const cause of ['clash', 'hit'] as const) {
//     // (a clash's 0 pop, or a hit's full knock-back, flown out between two drawn frames)
//     const rig = cause === 'clash' ? clashRig(0) : (() => {
//       const r = skellyRig('cat');
//       return { sim: r.sim, ball: r.sim.spawnSkeletonBall(r.skelly) };
//     })();
//     const { sim, ball } = rig;
//     const tracker = new SkeletonBallVisualTracker();
//     tracker.sync(frozenSource(sim.getState()), dt);
//     for (let i = 0; i < 300; i++) {
//       sim.stepWithInputs([IDLE, IDLE], dt);
//       sim.drainEvents();
//       if (!ballAlive(sim, ball)) break;
//       tracker.sync(frozenSource(sim.getState()), dt);
//     }
//     const v = tracker.get(ball.id);
//     assert.ok(v && v.outcome === 'rolling' && !v.clash, `unseen ${cause}: last drawn rolling, intact`);
//     const drawnX = v.x;
//     const drawnZ = v.z;
//     for (let i = 0; i < 300 && bouncesOf(sim).length > 0; i++) {
//       sim.stepWithInputs([IDLE, IDLE], dt);
//       sim.drainEvents();
//     }
//     const skel = liveSkeletons(sim, 0).find((sk) => sk.sourceSlot === 'q' && sk.sourceProjId === ball.id);
//     assert.ok(skel, `unseen ${cause}: landed into its Skeleton`);
//     assert.equal(skel.sparedProjId > 0, cause === 'clash', `unseen ${cause}: ${cause === 'clash' ? 'sparing its shot' : 'nothing spared'}`);
//     tracker.sync(frozenSource(sim.getState()), dt);
//     assert.equal(v.outcome, 'burst', `unseen ${cause}: burst`);
//     const start = skeletonLandingStart(v, createSkeletonLandingStart());
//     if (cause === 'clash') {
//       assert.ok(v.clash && skeletonBallExitFx(v) === 'landing_dust' && !keepSkeletonBallDrawn(v), 'unseen clash: cracked open, a puff of dust, no ball kept');
//       assert.ok(v.crackX === drawnX && v.crackZ === drawnZ, 'unseen clash: cracked where the ball was last drawn');
//       assert.ok(start.clash && start.lift === 0 && start.sec === CLASH_LAND_SEC, 'unseen clash: from the turf, not a rider drop-off');
//       assert.ok(start.x === drawnX && start.z === drawnZ, 'unseen clash: touching down from where it was drawn');
//     } else {
//       assert.ok(!v.clash && skeletonBallExitFx(v) === 'bones', 'unseen hit: still its bone burst');
//       assert.ok(!start.clash && start.sec === RIDER_DROP_SEC && start.lift > 0.7, 'unseen hit: still its rider dropping off the ball top');
//     }
//   }
//   report.push('0 pop: down at once (no lift, no NaN); landed unseen: cracked where drawn, touched down from the turf (a hit: still the drop-off)');
//
//   // 28g. AI matches with clashes in them play bit-identical with and without the tracker (synced on the
//   //      live state and on a deep-frozen copy every frame): it only ever reads
//   {
//     let clashes = 0;
//     let both = 0;
//     let frames = 0;
//     for (const [pair, seed] of [
//       [['skelly_belly', 'skelly_belly'], 3],
//       [['skelly_belly', 'cat'], 4],
//       [['gods_knight', 'skelly_belly'], 5],
//     ] as Array<[[string, string], number]>) {
//       const play = (watch: boolean) => {
//         const sim = new GameSimulation(pair, { seed });
//         sim.reset(pair, 'playing', 'standard');
//         const live = new SkeletonBallVisualTracker();
//         const frozen = new SkeletonBallVisualTracker();
//         const cracked = new Set<number>();
//         let pairs = 0;
//         const hashes: string[] = [];
//         for (let t = 0; t < 1800; t++) {
//           const pre = sim.getState();
//           if (pre.status !== 'playing') break;
//           sim.stepWithInputs([computeHeuristicAiInput(pre, 0, dt, 'sweaty'), computeHeuristicAiInput(pre, 1, dt, 'sweaty')], dt);
//           const state = sim.getState();
//           const json = JSON.stringify(state);
//           if (watch) {
//             live.sync(state, dt);
//             frozen.sync(frozenSource(state), dt);
//             assert.equal(JSON.stringify(state), json, `The tracker wrote to the sim (tick ${state.tick})`);
//             assert.equal(frozen.count, live.count);
//             const teams = new Set<number>();
//             for (let i = 0; i < live.count; i++) {
//               const v = live.at(i);
//               assert.deepEqual(frozen.get(v.id), v, `Same visuals off a frozen copy (ball ${v.id})`);
//               if (v.clash && v.outcome === 'bouncing') {
//                 cracked.add(v.id);
//                 assert.equal(skeletonBallLook(v), 'flying');
//                 teams.add(v.team);
//               }
//             }
//             if (teams.size === 2) pairs += 1;
//           }
//           hashes.push(createHash('sha1').update(json).update(JSON.stringify(sim.drainEvents())).digest('hex'));
//         }
//         return { hashes, clashes: cracked.size, pairs };
//       };
//       const plain = play(false);
//       const watched = play(true);
//       assert.deepEqual(watched.hashes, plain.hashes, `${pair.join(' vs ')}: bit-identical with the ball visuals on`);
//       clashes += watched.clashes;
//       both += watched.pairs > 0 ? 1 : 0;
//       frames += plain.hashes.length;
//     }
//     assert.ok(clashes >= 1, `Clashes cracked in the AI matches (${clashes})`);
//     report.push(`${frames} AI frames bit-identical with/without (${clashes} clash cracks${both > 0 ? ', both sides at once in a match' : ''})`);
//   }
//   return report.join('; ');
// }

/** 29. Flat beam damage, defensive cancels and landed-tick counts in snapshots. */
function verifySunrayTicksAndCooldown(): string {
  const dt = SIMULATION_STEP_SEC;
  const report: string[] = [];
  const TICKS = Math.round(SUNRAY_DURATION_SEC / SUNRAY_TICK_SEC);
  /** A target's stacks read fresh (never narrowed by an earlier assert) */
  const stacksOf = (target: { readonly sunrayStacks: number }): number => target.sunrayStacks;
  const flatTicks = (n: number) => Array<number>(n).fill(5);
  assert.equal(SUNRAY_TICK_DAMAGE_INCREMENT, 0);
  assert.deepEqual(Array.from({ length: TICKS }, (_, k) => sunrayTickDamage(k)), flatTicks(TICKS));
  /** Sun (team 0, on his baseline at x = sunX) vs `foe` (team 1, x = foeX), seeded, Classic (nothing thrown); the foe made tough */
  const sunRig = (foe: string, sunX = 0, foeX = 0, seed = 7) => {
    const sim = new GameSimulation(['sun', foe], { seed });
    sim.reset(['sun', foe], 'playing', 'classic');
    const sun = sim.getFighterById(0);
    const enemy = sim.getFighterById(1);
    sun.x = sunX;
    enemy.x = foeX;
    enemy.maxHp = 100000;
    enemy.hp = 100000;
    sun.ultCooldown = 0;
    sim.drainEvents();
    return { sim, sun, enemy };
  };
  /** E: Sunray, rooted straight down his own lane (it crosses her baseline at sunrayX, his x) */
  const fire = (sim: Sim, sun: Fighter) => {
    sim.stepWithInputs([CAST_E, IDLE], dt);
    sim.stepWithInputs([IDLE, IDLE], dt);
    sim.drainEvents();
    assert.ok(sun.sunrayTimer > 0, 'Sunray cast');
    assert.equal(sun.sunrayX, sun.x, 'Straight down his lane');
  };
  /** Points the (rooted) beam down another lane: a test handle, as if steered there */
  const aim = (sun: Fighter, lane: number) => {
    sun.x = lane;
    sun.sunrayX = lane;
  };
  interface TickLog {
    /** The enemy warrior's damage this tick (its lingering 'hit') */
    foe: number;
    /** Each watched wall's and Winion's HP lost this tick */
    walls: number[];
    winions: number[];
    /** The cast ended on this tick */
    ended: boolean;
    events: SimEvent[];
  }
  /** Steps until Sun's next Sunray tick has resolved (its tick timer wraps, or the cast ends on it) */
  const nextTick = (sim: Sim, sun: Fighter, walls: readonly BoneWall[] = [], winions: readonly Winion[] = []): TickLog => {
    const events: SimEvent[] = [];
    const wallHits = walls.map((w) => w.hitsLeft);
    const eyeHp = winions.map((w) => w.hp);
    for (let i = 0; i < 120; i++) {
      assert.ok(sun.sunrayTimer > 0, 'Sunray still on');
      const before = sun.sunrayTickTimer;
      sim.stepWithInputs([IDLE, IDLE], dt);
      events.push(...sim.drainEvents());
      const ended = sun.sunrayTimer <= 0;
      if (ended || sun.sunrayTickTimer > before + 1e-9) {
        const foe = events.reduce((sum, e) => (e.type === 'hit' && e.attacker === sun.team && e.damageType === 'lingering' ? sum + e.damage : sum), 0);
        return {
          foe,
          walls: walls.map((w, k) => wallHits[k] - w.hitsLeft),
          winions: winions.map((w, k) => eyeHp[k] - w.hp),
          ended,
          events,
        };
      }
    }
    assert.fail('No Sunray tick');
  };
  /** The rest of the cast: every tick's log until it ends */
  const toEnd = (sim: Sim, sun: Fighter, walls: readonly BoneWall[] = [], winions: readonly Winion[] = []): TickLog[] => {
    const logs: TickLog[] = [];
    for (let i = 0; i <= TICKS; i++) {
      const t = nextTick(sim, sun, walls, winions);
      logs.push(t);
      if (t.ended) return logs;
    }
    assert.fail('The cast never ended');
  };
  /** A Mr. Eyeball of hers standing in Sun's lane, made sturdy (a test handle: its base tick would kill it) to measure repeated ticks */
  const sturdyEye = (sim: Sim, witch: Fighter, x?: number): Winion => {
    assert.equal(sim.summonWinion(witch), true);
    const eyes = sim.getState().winions.filter((w) => w.active && w.ownerTeam === 1);
    const eye = eyes.reduce((newest, w) => (w.id > newest.id ? w : newest));
    if (x !== undefined) eye.x = x;
    eye.hp = 1000;
    eye.attackTimer = 999;
    sim.getState().projectiles.length = 0;
    return eye;
  };
  /** A Bone Wall of his in `lane`, made sturdy (test handle) so multi-tick interactions show */
  const wallIn = (sim: Sim, skelly: Fighter, lane: number): BoneWall => {
    const x = skelly.x;
    skelly.x = lane;
    assert.equal(sim.summonBoneWall(skelly), true);
    skelly.x = x;
    const wall = sim.getState().boneWalls.filter((w) => w.active && w.ownerTeam === 1).reduce((newest, w) => (w.id > newest.id ? w : newest));
    wall.hitsLeft = Math.max(4, wall.hitsLeft);
    wall.maxHits = Math.max(4, wall.maxHits);
    wall.maxDuration = 99;
    assert.equal(wall.sunrayStacks, 0, 'A fresh wall: no hits');
    sim.drainEvents();
    return wall;
  };

  // Compare the entire cooldown trace at 60 Hz, including the frames when the channel ends.
  const cycle = SUNRAY_DURATION_SEC + SUNRAY_COOLDOWN_SEC;
  const cycleFrames = Math.round(cycle / dt);
  const cancelFrame = Math.round(SUNRAY_CANCEL_DELAY_SEC / dt);
  for (const path of ['natural', 'cancel', 'interrupt', 'gulp']) {
    const { sim, sun, enemy } = sunRig(path === 'gulp' ? 'demzo' : 'cat');
    sim.stepWithInputs([CAST_E, IDLE], dt);
    assert.equal(sun.ultMaxCooldown, cycle);
    assert.equal(sun.ultCooldown, cycle);
    const hud = () => sim.getState().fightersHud[0];
    assert.ok(hud().ultActive && hud().sunrayActive && !hud().sunrayCanCancel && !hud().ultReady);
    if (path === 'gulp') sim.startSunrayGulp(enemy, sun, enemy.x, enemy.z);
    for (let frame = 1; frame <= cycleFrames; frame++) {
      const toggle = path === 'cancel' || path === 'gulp';
      if (frame === cancelFrame) {
        assert.equal(hud().sunrayCanCancel, path !== 'gulp', path);
        if (path === 'interrupt') sim.interruptChannelsAndStartupEntities(sun);
      }
      const press = toggle && (frame === 2 || frame === cancelFrame);
      sim.stepWithInputs([press ? CAST_E : IDLE, IDLE], dt);
      assert.ok(Math.abs(sun.ultCooldown - (cycle - frame * dt)) < 1e-6, path + ' cooldown at frame ' + frame);
      assert.equal(hud().ultCooldown, sun.ultCooldown);
      if (frame === 2) assert.ok(hud().ultActive && !hud().sunrayCanCancel, 'Early press ignored');
      if (frame === cancelFrame) assert.equal(hud().ultActive, path === 'natural' || path === 'gulp', path);
      if (frame < cycleFrames) assert.ok(sun.ultCooldown > 0 && !hud().ultReady);
    }
    assert.equal(sun.ultCooldown, 0);
    assert.ok(hud().ultReady && !hud().ultActive && !enemy.demzoGulpingSunray);
    sim.stepWithInputs([CAST_E, IDLE], dt);
    assert.equal(sun.ultCooldown, cycle, path + ' can recast');
  }
  report.push(cycle + 's from cast through finish, cancel, interrupt or gulp');

  // 29a. Four misses, then a steady series of hits.
  {
    const { sim, sun, enemy } = sunRig('cat', -3, 3.5);
    fire(sim, sun);
    for (let k = 1; k <= 4; k++) {
      const t = nextTick(sim, sun);
      assert.equal(t.foe, 0, `Empty tick ${k}: lands on nothing`);
      assert.equal(enemy.sunrayStacks, 0, `Empty tick ${k}: no hit`);
    }
    enemy.x = sun.sunrayX;
    const logs = toEnd(sim, sun);
    const dealt = logs.map((t) => t.foe);
    assert.deepEqual(dealt, flatTicks(TICKS - 4), 'Flat damage after four misses');
    assert.equal(enemy.sunrayStacks, 0, 'Cleared with the cast');
    report.push(`empty court: 4 misses, then ${dealt.join(',')}`);
  }

  // 29b. The same warrior from the first tick: flat damage throughout
  {
    const { sim, sun, enemy } = sunRig('cat');
    fire(sim, sun);
    const dealt: number[] = [];
    for (;;) {
      const t = nextTick(sim, sun);
      dealt.push(t.foe);
      if (t.ended) break;
      assert.equal(enemy.sunrayStacks, dealt.length, 'One stack a tick on her');
    }
    assert.deepEqual(dealt, flatTicks(TICKS), `${TICKS} ticks: ${flatTicks(TICKS).join(',')}`);
    assert.equal(dealt.reduce((sum, damage) => sum + damage, 0), TICKS * 5, 'Full beam damage');
    assert.equal(enemy.sunrayStacks, 0, 'Cleared with the cast');
    report.push(`same warrior: ${dealt.join(',')}`);
  }

  // 29c. A guard intercepts hits. Damage stays flat on both targets.
  {
    const { sim, sun, enemy: witch } = sunRig('witch');
    fire(sim, sun);
    const onHer = [0, 1, 2].map(() => nextTick(sim, sun).foe);
    assert.deepEqual(onHer, flatTicks(3), 'Her first three');
    const eye = sturdyEye(sim, witch);
    const onEye = [0, 1, 2].map(() => nextTick(sim, sun, [], [eye]));
    assert.deepEqual(onEye.map((t) => t.winions[0]), flatTicks(3), "The Mr. Eyeball's flat ticks");
    assert.ok(onEye.every((t) => t.foe === 0), 'Nothing reaches her behind it');
    assert.equal(witch.sunrayStacks, 3, 'Her hit count holds');
    assert.equal(eye.sunrayStacks, 3, 'Its own three');
    eye.hp = 1;
    const kill = nextTick(sim, sun, [], [eye]);
    assert.ok(!eye.active && kill.events.some((e) => e.type === 'winion_death'), 'Its next tick kills it');
    assert.equal(eye.sunrayStacks, 0, 'Its hit count gone with it');
    assert.equal(nextTick(sim, sun).foe, SUNRAY_TICK_DAMAGE, 'Same damage when the beam returns');
    assert.equal(sim.summonWinion(witch), true);
    const fresh = sim.getState().winions.filter((w) => w.active && w.ownerTeam === 1).reduce((n, w) => (w.id > n.id ? w : n));
    fresh.attackTimer = 999;
    sim.getState().projectiles.length = 0;
    const one = nextTick(sim, sun, [], [fresh]);
    assert.ok(!fresh.active && one.winions[0] > 0 && one.foe === 0, 'An ordinary Mr. Eyeball dies to its first, base tick');
    assert.equal(witch.sunrayStacks, 4, 'Hers untouched by it');
    report.push(`warrior ${onHer.join(',')} -> eye ${onEye.map((t) => t.winions[0]).join(',')} -> her ${SUNRAY_TICK_DAMAGE}`);
  }

  // 29d. Start on a guard, then hit the fighter behind it.
  {
    const { sim, sun, enemy: witch } = sunRig('witch');
    const eye = sturdyEye(sim, witch);
    fire(sim, sun);
    const onEye = [0, 1, 2, 3].map(() => nextTick(sim, sun, [], [eye]).winions[0]);
    assert.deepEqual(onEye, flatTicks(4), "Flat damage on Mr. Eyeball");
    assert.equal(witch.sunrayStacks, 0, 'None on her behind it');
    eye.hp = 1;
    nextTick(sim, sun, [], [eye]);
    assert.equal(eye.active, false);
    assert.equal(nextTick(sim, sun).foe, SUNRAY_TICK_DAMAGE, 'Her first: base');
    report.push(`eye ${onEye.join(',')} -> her ${SUNRAY_TICK_DAMAGE}`);
  }
  {
    const { sim, sun, enemy: skelly } = sunRig('skelly_belly');
    const wall = wallIn(sim, skelly, 0);
    wall.hitsLeft = 3;
    wall.maxHits = 3;
    fire(sim, sun);
    const onWall: number[] = [];
    for (let k = 0; k < TICKS && wall.active; k++) {
      const t = nextTick(sim, sun, [wall]);
      assert.equal(t.walls[0], 1, `Wall tick ${k + 1}: 1 hit per tick`);
      assert.equal(t.foe, 0, 'Nothing reaches him behind it');
      onWall.push(t.walls[0]);
    }
    assert.equal(onWall.length, 3, '3-hit wall took 3 ticks');
    assert.equal(wall.active, false, 'Broken (the normal break)');
    assert.equal(wall.sunrayStacks, 0, 'Its stacks cleared with its break');
    assert.equal(skelly.sunrayStacks, 0, 'None on him');
    assert.equal(nextTick(sim, sun).foe, SUNRAY_TICK_DAMAGE, 'His first: base');
    report.push(`wall ${onWall.length} hits (break) -> him ${SUNRAY_TICK_DAMAGE}`);
  }

  // 29e. Warrior first, then his Bone Wall raised in front: wall takes 1 hit/tick, his hit count holds
  {
    const { sim, sun, enemy: skelly } = sunRig('skelly_belly');
    fire(sim, sun);
    assert.deepEqual([0, 1, 2].map(() => nextTick(sim, sun).foe), flatTicks(3), 'His first three');
    const wall = wallIn(sim, skelly, 0);
    const onWall = [0, 1].map(() => nextTick(sim, sun, [wall]).walls[0]);
    assert.deepEqual(onWall, [1, 1], 'The wall takes 1 hit per tick');
    assert.equal(wall.sunrayStacks, 2, 'Two beam ticks on the wall');
    assert.equal(skelly.sunrayStacks, 3, 'His holds');
    report.push(`him ${flatTicks(3).join(',')} -> wall ${onWall.join(',')}`);
  }

  // 29f. Two Bone Walls, two Mr. Eyeballs: each tracks ticks on its own, picking up where it left off
  {
    const { sim, sun, enemy: skelly } = sunRig('skelly_belly', 0, PLAYER_MAX_X);
    const [laneA, laneB] = [-2.5, 2.0];
    const a = wallIn(sim, skelly, laneA);
    const b = wallIn(sim, skelly, laneB);
    aim(sun, laneA);
    fire(sim, sun);
    const seq: string[] = [];
    const tick = (lane: number, label: string) => {
      aim(sun, lane);
      const t = nextTick(sim, sun, [a, b]);
      seq.push(`${label}${t.walls[lane === laneA ? 0 : 1]}`);
      assert.equal(t.walls[lane === laneA ? 1 : 0], 0, `${label}: only the wall in the beam`);
      return t.walls[lane === laneA ? 0 : 1];
    };
    assert.deepEqual([tick(laneA, 'A'), tick(laneA, 'A')], [1, 1], 'Wall A: 2 hits');
    assert.deepEqual([tick(laneB, 'B'), tick(laneB, 'B'), tick(laneB, 'B')], [1, 1, 1], 'Wall B: 3 hits');
    assert.equal(tick(laneA, 'A'), 1, 'Wall A again: 1 more hit');
    assert.ok(a.sunrayStacks === 3 && b.sunrayStacks === 3, 'Three each');
    assert.equal(skelly.sunrayStacks, 0, 'None on him');
    report.push(`2 walls: ${seq.join(' ')}`);
  }
  {
    const { sim, sun, enemy: witch } = sunRig('witch', 0, PLAYER_MAX_X);
    const [laneA, laneB] = [-2.5, 2.0];
    const a = sturdyEye(sim, witch, laneA);
    const b = sturdyEye(sim, witch, laneB);
    const tick = (lane: number) => {
      aim(sun, lane);
      const t = nextTick(sim, sun, [], [a, b]);
      assert.equal(t.winions[lane === laneA ? 1 : 0], 0, 'Only the one in the beam');
      return t.winions[lane === laneA ? 0 : 1];
    };
    aim(sun, laneA);
    fire(sim, sun);
    assert.deepEqual([tick(laneA), tick(laneA)], flatTicks(2), 'Mr. Eyeball A: two flat hits');
    assert.deepEqual([tick(laneB), tick(laneB)], flatTicks(2), 'Mr. Eyeball B: two flat hits');
    assert.equal(tick(laneA), SUNRAY_TICK_DAMAGE, 'A again: on from its own two');
    report.push('2 eyes: apart');
  }

  // 29g. Ink on the warrior too: each Ink stack adds one damage to each tick
  {
    const { sim, sun, enemy } = sunRig('cat');
    enemy.inkStacks = 2;
    fire(sim, sun);
    const dealt = [0, 1, 2].map(() => nextTick(sim, sun).foe);
    assert.deepEqual(dealt, flatTicks(3).map((d) => d + 2), 'Flat tick plus 2 Ink');
  }

  // 29h. Clear landed tick counts when the cast ends or a target disappears.
  {
    const { sim, sun, enemy } = sunRig('cat');
    fire(sim, sun);
    while (SUNRAY_DURATION_SEC - sun.sunrayTimer < SUNRAY_CANCEL_DELAY_SEC + 1e-6) nextTick(sim, sun);
    assert.ok(enemy.sunrayStacks >= 2, 'At least two hits');
    sim.stepWithInputs([CAST_E, IDLE], dt);
    const end = sim.drainEvents().find((e) => e.type === 'sunray_end');
    assert.ok(end && end.type === 'sunray_end' && end.cancelled, 'Cancelled');
    assert.equal(enemy.sunrayStacks, 0, 'Cancel: her hit count cleared');
    sun.ultCooldown = 0;
    sim.stepWithInputs([IDLE, IDLE], dt);
    fire(sim, sun);
    assert.equal(nextTick(sim, sun).foe, SUNRAY_TICK_DAMAGE, 'The next cast: base again');
  }
  {
    const { sim, sun, enemy: skelly } = sunRig('skelly_belly');
    const wall = wallIn(sim, skelly, 0);
    fire(sim, sun);
    nextTick(sim, sun, [wall]);
    nextTick(sim, sun, [wall]);
    assert.equal(wall.sunrayStacks, 2);
    sim.interruptChannelsAndStartupEntities(sun);
    assert.equal(sun.sunrayTimer, 0, 'Interrupted');
    assert.equal(wall.sunrayStacks, 0, "Interrupt: the wall's hit count cleared");
  }
  {
    const { sim, sun, enemy: skelly } = sunRig('skelly_belly');
    const wall = wallIn(sim, skelly, 0);
    fire(sim, sun);
    nextTick(sim, sun, [wall]);
    assert.equal(wall.sunrayStacks, 1);
    wall.maxDuration = wall.age + dt / 2;
    const ev = stepIdle(sim, 2);
    assert.ok(!wall.active && ev.some((e) => e.type === 'bone_wall_break' && e.expired), 'The wall expired');
    assert.equal(wall.sunrayStacks, 0, 'Expiry: its hit count cleared');
  }
  {
    const { sim, sun, enemy: witch } = sunRig('witch');
    const eye = sturdyEye(sim, witch);
    fire(sim, sun);
    nextTick(sim, sun, [], [eye]);
    assert.equal(eye.sunrayStacks, 1);
    eye.age = WINION_LIFESPAN_SEC - dt / 2;
    const ev = stepIdle(sim, 2);
    assert.ok(!eye.active && ev.some((e) => e.type === 'winion_death' && e.expired), 'The Mr. Eyeball expired');
    assert.equal(eye.sunrayStacks, 0, 'Expiry: its hit count cleared');
  }
  {
    const { sim, sun, enemy: witch } = sunRig('witch', 0, 0);
    const eye = sturdyEye(sim, witch, 2.0);
    aim(sun, 2.0);
    fire(sim, sun);
    nextTick(sim, sun, [], [eye]);
    nextTick(sim, sun, [], [eye]);
    assert.equal(eye.sunrayStacks, 2);
    aim(sun, 0);
    nextTick(sim, sun);
    assert.equal(witch.sunrayStacks, 1);
    witch.hp = sunrayTickDamage(1);
    const t = nextTick(sim, sun);
    assert.ok(t.events.some((e) => e.type === 'ko'), 'Her 2nd tick KOs her');
    assert.ok(stacksOf(witch) === 0 && stacksOf(eye) === 0, "KO: every hit count cleared (hers and the Mr. Eyeball's)");
  }
  {
    const { sim, sun, enemy } = sunRig('cat');
    fire(sim, sun);
    nextTick(sim, sun);
    nextTick(sim, sun);
    assert.equal(enemy.sunrayStacks, 2);
    sim.reset(['sun', 'cat'], 'playing', 'classic');
    const s = sim.getState();
    assert.equal(s.fighters[0].ultCooldown, START_ULT_COOLDOWN_SEC);
    assert.ok(
      s.fighters.every((f) => f.sunrayStacks === 0) && s.winions.every((w) => w.sunrayStacks === 0) && s.boneWalls.every((w) => w.sunrayStacks === 0),
      'Reset: none anywhere',
    );
  }
  report.push('cleared: cast end / cancel / interrupt / death / break / expiry / KO / reset');

  // 29i. Snapshots carry hit counts. Older snapshots default to zero.
  assert.ok(NET_PROTOCOL_VERSION >= 8, 'NET_PROTOCOL_VERSION 8 or later (8: the snapshot gained sunrayStacks)');
  {
    const host = sunRig('witch', 0, 0, 81);
    const eye = sturdyEye(host.sim, host.enemy, 2.0);
    aim(host.sun, 2.0);
    fire(host.sim, host.sun);
    nextTick(host.sim, host.sun, [], [eye]);
    nextTick(host.sim, host.sun, [], [eye]);
    aim(host.sun, 0);
    nextTick(host.sim, host.sun);
    assert.ok(eye.sunrayStacks === 2 && host.enemy.sunrayStacks === 1, 'Hits on both');
    const snap = host.sim.exportSnapshot();
    assert.equal(snap.fighters[1].sunrayStacks, 1, "Her stacks in the snapshot");
    assert.equal(snap.winions.find((w) => w.id === eye.id)?.sunrayStacks, 2, "The Mr. Eyeball's too");
    const guest = new GameSimulation(['sun', 'witch'], { seed: 99 });
    guest.reset(['sun', 'witch'], 'playing', 'classic');
    guest.applySnapshot(snap);
    const gSun = guest.getFighterById(0);
    const gWitch = guest.getFighterById(1);
    const gEye = guest.getState().winions.find((w) => w.id === eye.id);
    assert.ok(gEye && gEye !== eye && gEye.sunrayStacks === 2 && gWitch.sunrayStacks === 1, 'Applied as copies');
    const hostRest = toEnd(host.sim, host.sun, [], [eye]).map((t) => [t.foe, t.winions[0]]);
    const guestRest = toEnd(guest, gSun, [], [gEye]).map((t) => [t.foe, t.winions[0]]);
    assert.deepEqual(guestRest, hostRest, "The guest's ticks are the host's");
    assert.deepEqual(hostRest.map((t) => t[0]), flatTicks(hostRest.length), 'Flat damage after snapshot restore');
    assert.equal(guest.getState().rngState, host.sim.getState().rngState, 'The RNG in step');
    // An older snapshot (before the field): no hit count anywhere, the next tick on her is base
    const old = sunRig('cat', 0, 0, 82);
    fire(old.sim, old.sun);
    nextTick(old.sim, old.sun);
    nextTick(old.sim, old.sun);
    const legacy = old.sim.exportSnapshot();
    for (const f of legacy.fighters) delete (f as { sunrayStacks?: number }).sunrayStacks;
    for (const w of legacy.winions) delete (w as { sunrayStacks?: number }).sunrayStacks;
    for (const w of legacy.boneWalls ?? []) delete (w as { sunrayStacks?: number }).sunrayStacks;
    const older = new GameSimulation(['sun', 'cat'], { seed: 83 });
    older.reset(['sun', 'cat'], 'playing', 'classic');
    older.applySnapshot(legacy);
    assert.equal(older.getFighterById(1).sunrayStacks, 0, 'An older snapshot: no hit count');
    assert.equal(nextTick(older, older.getFighterById(0)).foe, SUNRAY_TICK_DAMAGE, 'Its next tick on her: base');
  }
  report.push('snapshots carry it (older: none), protocol 8');

  // 29j. Same seed, bit-identical: AI matches with Sunrays hitting warriors, Mr. Eyeballs and Bone
  //      Walls, fresh and after a reset
  {
    const playAi = (sim: Sim, pair: [string, string]) => {
      sim.reset(pair, 'playing', 'standard');
      const hashes: string[] = [];
      let onFoe = 0;
      let onGuard = 0;
      for (let t = 0; t < 1800; t++) {
        const pre = sim.getState();
        if (pre.status !== 'playing') break;
        sim.stepWithInputs([computeHeuristicAiInput(pre, 0, dt, 'sweaty'), computeHeuristicAiInput(pre, 1, dt, 'sweaty')], dt);
        const s = sim.getState();
        onFoe = Math.max(onFoe, s.fighters[1].sunrayStacks);
        for (const w of s.winions) onGuard = Math.max(onGuard, w.sunrayStacks);
        for (const w of s.boneWalls) onGuard = Math.max(onGuard, w.sunrayStacks);
        hashes.push(createHash('sha1').update(JSON.stringify(s)).update(JSON.stringify(sim.drainEvents())).digest('hex'));
      }
      return { hashes, onFoe, onGuard };
    };
    let onFoe = 0;
    let onGuard = 0;
    let frames = 0;
    for (const foe of ['skelly_belly', 'witch', 'cat']) {
      const pair: [string, string] = ['sun', foe];
      const a = playAi(new GameSimulation(pair, { seed: 5 }), pair);
      const reused = new GameSimulation(pair, { seed: 5 });
      playAi(reused, pair);
      const c = playAi(reused, pair);
      assert.deepEqual(c.hashes, a.hashes, `sun vs ${foe}: same seed after a reset, bit-identical`);
      onFoe = Math.max(onFoe, a.onFoe);
      onGuard = Math.max(onGuard, a.onGuard);
      frames += a.hashes.length;
    }
    assert.ok(onFoe >= 2, `Sunray hit a warrior in the AI matches (up to ${onFoe} stacks)`);
    report.push(`${frames} AI frames bit-identical fresh/reset (hit counts up to ${onFoe} on a warrior, ${onGuard} on a guard)`);
  }

  // 29k. The AI's estimate of a wall breaking under the beam counts by hitsLeft (1 tick per hit)
  {
    const { sim, enemy: skelly } = sunRig('skelly_belly');
    const wall = wallIn(sim, skelly, 0);
    wall.hitsLeft = 4;
    wall.maxHits = 4;
    wall.maxDuration = wall.age + 0.9;
    const state = sim.getState();
    assert.ok(wall.hitsLeft * SUNRAY_TICK_SEC >= 0.9, `A ${wall.hitsLeft}-hit wall takes ${wall.hitsLeft} ticks`);
    assert.equal(sunrayBlockerWillExpireBeforeBreak(state, 0, 0), true, '4 hits left: it expires before the beam breaks it');
    wall.hitsLeft = 1;
    assert.equal(sunrayBlockerWillExpireBeforeBreak(state, 0, 0), false, '1 hit left: the beam breaks it first');
  }
  report.push('AI wall estimate by hitsLeft');
  return report.join('; ');
}

/**
 * 30. Every render-only bounce arc peaks in proportion to the ground it covers (bounceArcPeak: about
 *     BOUNCE_ARC_PEAK_PER_UNIT of it, within BOUNCE_ARC_MIN_PEAK..BOUNCE_ARC_MAX_PEAK, never above
 *     BOUNCE_ARC_MAX_RISE of a short hop): a 2-3 unit knock-back or kill/crumble skull hop about 0.6-0.9
 *     up, a 4-5 unit back-wall ricochet about 1.2-1.5, a baseline-held hop barely leaving the turf. One
 *     helper behind the intact ball and every Skull Marker (and once a clash's flying skeleton: disabled).
 *     The sim's draws behind them never cross: a knock-back or a kill / crumble skull
 *     SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX, a back-wall shatter SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN..MAX.
 */
function verifyProportionalBounceArcs(): string {
  const dt = SIMULATION_STEP_SEC;
  // 30a. The helper: proportional, clamped, never steep, rising with the ground
  let prev = 0;
  for (let i = 0; i <= 120; i++) {
    const d = i * 0.075;
    const peak = bounceArcPeak(d);
    const expected = Math.min(BOUNCE_ARC_MAX_PEAK, Math.max(BOUNCE_ARC_PEAK_PER_UNIT * d, Math.min(BOUNCE_ARC_MIN_PEAK, BOUNCE_ARC_MAX_RISE * d)));
    assert.ok(Math.abs(peak - expected) < 1e-12, `peak(${d.toFixed(3)})`);
    assert.ok(peak >= prev - 1e-12, 'Rises with the ground');
    assert.ok(peak <= BOUNCE_ARC_MAX_RISE * d + 1e-12, 'Never steeper than half its length');
    assert.ok(peak <= BOUNCE_ARC_MAX_PEAK + 1e-12, 'Never above the cap');
    prev = peak;
  }
  assert.equal(bounceArcPeak(0), 0, 'No ground: no arc');
  assert.equal(bounceArcPeak(-1), 0, 'Negative ground: none');
  assert.equal(bounceArcPeak(40), BOUNCE_ARC_MAX_PEAK, 'Held at the cap');
  const hopLo = bounceArcPeak(SKELLY_NON_BACKWALL_BOUNCE_MIN);
  const hopHi = bounceArcPeak(SKELLY_NON_BACKWALL_BOUNCE_MAX);
  const wallLo = bounceArcPeak(SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN);
  const wallHi = bounceArcPeak(SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX);
  assert.ok(Math.abs(hopLo - BOUNCE_ARC_PEAK_PER_UNIT * SKELLY_NON_BACKWALL_BOUNCE_MIN) < 1e-12, 'The shortest hop: its proportional peak');
  assert.ok(Math.abs(hopHi - BOUNCE_ARC_PEAK_PER_UNIT * SKELLY_NON_BACKWALL_BOUNCE_MAX) < 1e-12, 'The longest hop: its proportional peak');
  assert.ok(Math.abs(wallLo - Math.min(BOUNCE_ARC_MAX_PEAK, BOUNCE_ARC_PEAK_PER_UNIT * SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN)) < 1e-12, 'The shortest ricochet');
  assert.ok(wallHi <= BOUNCE_ARC_MAX_PEAK + 1e-12 && wallHi >= wallLo, 'The longest ricochet');
  assert.ok(hopHi < wallLo, `Every 2-3 hop (up to ${hopHi.toFixed(2)}) under every 4-5 ricochet (from ${wallLo.toFixed(2)})`);
  const held = bounceArcPeak(0.4);
  assert.ok(held < BOUNCE_ARC_MIN_PEAK && held <= 0.2 + 1e-12, `A 0.4 hop held by a baseline: ${held.toFixed(2)}`);
  for (const d of [0.4, 2, 2.5, 3, 4.5]) {
    assert.equal(bounceArcLift(0, d), 0, 'Down at take-off');
    assert.equal(bounceArcLift(1, d), 0, 'Down at landing');
    assert.equal(bounceArcLift(-0.5, d), 0, 'Held to take-off');
    assert.equal(bounceArcLift(1.5, d), 0, 'Held to landing');
    assert.ok(Math.abs(bounceArcLift(0.5, d) - bounceArcPeak(d)) < 1e-12, 'Its peak half-way');
    for (const p of [0.1, 0.27, 0.4]) assert.ok(Math.abs(bounceArcLift(p, d) - bounceArcLift(1 - p, d)) < 1e-12, 'Symmetric');
  }
  // 30b. One helper behind both: an intact knock-back and a Skull Marker covering the same ground the
  //      same way along are drawn at the same height (a clash's flying skeleton was a third: disabled)
  const fromZ = -1;
  for (const ground of [SKELLY_NON_BACKWALL_BOUNCE_MIN, 2.6, SKELLY_NON_BACKWALL_BOUNCE_MAX, SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX]) {
    const airSec = ground / SKELLY_BALL_SPEED;
    for (const p of [0.25, 0.5, 0.8]) {
      const lifts: number[] = [];
      // (projectile clashing disabled: was ['hit', 'clash'])
      for (const cause of ['hit'] as const) {
        const tracker = new SkeletonBallVisualTracker();
        const bounce: SkeletonBallBounce = {
          ballId: 9,
          team: 0,
          fromX: 1,
          fromZ,
          x: 1,
          z: fromZ + ground,
          distance: ground,
          airSec,
          airTimer: airSec * (1 - p),
          cause,
          sparedProjId: 0,
        };
        tracker.sync(Object.freeze({ tick: 1, projectiles: [], skeletons: [], skellyBounces: [Object.freeze(bounce)], status: 'playing' as const }), dt);
        const v = tracker.get(9);
        // assert.ok(v && v.clash === (cause === 'clash')); (projectile clashing disabled)
        assert.ok(v && !v.cracked);
        lifts.push(v.lift);
      }
      const skull = skullArcPose(
        Object.freeze({ x: 1, z: fromZ + ground, launchX: 1, launchZ: fromZ, airTimer: airSec * (1 - p), airSec }),
        { p: 0, dx: 0, dz: 0, lift: 0 },
      );
      lifts.push(skull.lift);
      const expected = bounceArcLift(p, ground);
      for (const lift of lifts) assert.ok(Math.abs(lift - expected) < 1e-12, `ground ${ground}, p ${p}: one arc for the ball and the skull`);
    }
  }
  // 30c. The sim's ranges never cross: the hops shorter than every back-wall ricochet
  assert.ok(
    SKELLY_NON_BACKWALL_BOUNCE_MIN > 0 && SKELLY_NON_BACKWALL_BOUNCE_MIN <= SKELLY_NON_BACKWALL_BOUNCE_MAX,
    'A real range for every bounce but the back wall\'s',
  );
  assert.ok(SKELLY_NON_BACKWALL_BOUNCE_MAX <= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN, 'Never as far as a back-wall shatter');
  return `peaks: ${SKELLY_NON_BACKWALL_BOUNCE_MIN}-${SKELLY_NON_BACKWALL_BOUNCE_MAX} hops ${hopLo.toFixed(2)}-${hopHi.toFixed(2)}, ${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN}-${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX} ricochets ${wallLo.toFixed(2)}-${wallHi.toFixed(2)}, a 0.4 baseline hop ${held.toFixed(2)}; one arc for ball / skull`;
}

// =====================================================================================
// Fastboy W Quick Step (replaced Vibrate, which replaced Fartboy and Homing Ball): an armed
// reactive lightning-blink dodge that answers with a free Volt Ball
// =====================================================================================

const QS_STEP = SIMULATION_STEP_SEC;
type QsProj = ReturnType<GameSimulation['spawnStandardAttack']>;
type HitEvent = Extract<SimEvent, { type: 'hit' }>;
type QuickStepEvent = Extract<SimEvent, { type: 'quick_step' }>;
const hitsOn = (events: readonly SimEvent[], target: 0 | 1): HitEvent[] =>
  events.filter((e): e is HitEvent => e.type === 'hit' && e.target === target);
const quickSteps = (events: readonly SimEvent[], team: 0 | 1): QuickStepEvent[] =>
  events.filter((e): e is QuickStepEvent => e.type === 'quick_step' && e.team === team);
const qsDodges = (events: readonly SimEvent[], team: 0 | 1) =>
  events.filter((e) => e.type === 'dodge' && e.team === team && e.by === 'quick_step');
const voltBalls = (sim: Sim, team: 0 | 1): QsProj[] =>
  sim.getState().projectiles.filter((p) => p.ownerTeam === team && p.visualType === 'fastboy_volt');

/** The sim's RNG (mulberry32 on state.rngState): the next draw from `state`, and the state after it */
function rngDraw(state: number): { value: number; next: number } {
  const a = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), a | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, next: a };
}

/** Fastboy (team 0, z = +6.2, facing -z) at `x` vs `foe` (team 1, z = -6.2) at x = 0, W ready */
function qsRig(foe: string, mode: GameplayMode = 'classic', x = 0): { sim: Sim; fastboy: Fighter; enemy: Fighter } {
  const sim = new GameSimulation(['fastboy', foe]);
  sim.reset(['fastboy', foe], 'playing', mode);
  const fastboy = sim.getFighterById(0);
  const enemy = sim.getFighterById(1);
  fastboy.x = x;
  fastboy.z = P1_BASELINE_Z;
  enemy.x = 0;
  enemy.z = P2_BASELINE_Z;
  fastboy.wCooldown = 0;
  sim.drainEvents();
  return { sim, fastboy, enemy };
}

/** One Classic tick of W: arms Quick Step */
function armQuickStep(sim: Sim, fastboy: Fighter): SimEvent[] {
  sim.stepWithInputs([PRESS_W, IDLE], QS_STEP);
  assert.equal(fastboy.quickStepArmed, true, 'W arms Quick Step');
  return sim.drainEvents();
}

/** A plain enemy ball flying straight down Fastboy's lane at him, `gap` in front of his body */
function ballAt(sim: Sim, enemy: Fighter, fastboy: Fighter, gap = 4): QsProj {
  const proj = sim.spawnStandardAttack(enemy);
  proj.x = fastboy.x;
  proj.z = fastboy.z - fastboy.radius - proj.radius - gap;
  proj.vx = 0;
  proj.vz = Math.abs(proj.vz);
  proj.homingPhase = undefined;
  assert.ok(proj.vz > 0, 'The ball flies at him');
  return proj;
}

/** Steps `inputs` until `pred` holds after a tick (or `max` ticks), returning every event */
function stepUntil(sim: Sim, max: number, pred: () => boolean, inputs: [PlayerInput, PlayerInput] = [IDLE, IDLE]): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < max; i++) {
    sim.stepWithInputs(inputs, QS_STEP);
    all.push(...sim.drainEvents());
    if (pred()) break;
  }
  return all;
}

/** The tick a Quick Step went off, and what that tick did */
interface Blink {
  tick: number;
  event: QuickStepEvent;
  events: SimEvent[];
  rngBefore: number;
  rngAfter: number;
  qBefore: number;
  idsBefore: ReadonlySet<number>;
}

/** Steps idle until Quick Step goes off (armed every tick before), returning that tick's details */
function stepToBlink(sim: Sim, fastboy: Fighter, max = 240, onTick?: () => void): Blink {
  const pre: SimEvent[] = [];
  for (let i = 0; i < max; i++) {
    const rngBefore = sim.getState().rngState;
    const qBefore = fastboy.qCooldown;
    const idsBefore = new Set(sim.getState().projectiles.map((p) => p.id));
    sim.stepWithInputs([IDLE, IDLE], QS_STEP);
    const events = sim.drainEvents();
    onTick?.();
    const steps = quickSteps(events, 0);
    if (steps.length > 0) {
      assert.equal(steps.length, 1, 'One blink');
      assert.equal(hitsOn(pre, 0).length, 0, 'Nothing landed on him while armed');
      return { tick: i, event: steps[0], events, rngBefore, rngAfter: sim.getState().rngState, qBefore, idsBefore };
    }
    pre.push(...events);
    assert.equal(fastboy.quickStepArmed, true, `Armed until it goes off (tick ${i})`);
  }
  throw new Error('Quick Step never went off');
}

/** Armed Quick Step, set off by a ball: returns once it has gone off (that ball still in flight) */
function setOffQuickStep(sim: Sim, fastboy: Fighter, enemy: Fighter): { ball: QsProj; blink: Blink } {
  armQuickStep(sim, fastboy);
  const ball = ballAt(sim, enemy, fastboy);
  const blink = stepToBlink(sim, fastboy);
  return { ball, blink };
}

/** What a dodged hit may not touch (the blink only moves him sideways): HP, depth, knock-back, statuses */
function untouchedBody(f: Fighter): string {
  return JSON.stringify([f.hp, f.z, f.vx, f.knockbackTimer, f.statuses, f.throwLockout]);
}

/**
 * The blink tick's checks: he moved exactly QUICK_STEP_DODGE_DIST sideways, inside the court, the
 * way the sim's own RNG said (one draw on state.rngState: left below 0.5, right otherwise; the other
 * way if that would leave the court); one Quick Step dodge, W's cooldown from now, disarmed, and the
 * Volt Ball fired the same tick from where he landed, angled in a straight line at the enemy's spot
 * at the throw. Returns the ball.
 */
function assertBlink(sim: Sim, fastboy: Fighter, blink: Blink, fromX: number): QsProj {
  const { event } = blink;
  assert.equal(event.fromX, fromX, 'Blinks from where he stood');
  assert.ok(Math.abs(Math.abs(event.toX - event.fromX) - QUICK_STEP_DODGE_DIST) < 1e-9, `A ${QUICK_STEP_DODGE_DIST}-unit blink`);
  assert.equal(fastboy.x, event.toX, 'He is where he blinked to');
  assert.ok(fastboy.x >= PLAYER_MIN_X - 1e-9 && fastboy.x <= PLAYER_MAX_X + 1e-9, 'Inside the court');
  const draw = rngDraw(blink.rngBefore);
  assert.equal(blink.rngAfter, draw.next, 'The coin flip is exactly one draw on state.rngState');
  const rolled = draw.value < 0.5 ? -1 : 1;
  const fits = (dir: number) => {
    const x = fromX + dir * QUICK_STEP_DODGE_DIST;
    return x >= PLAYER_MIN_X - 1e-9 && x <= PLAYER_MAX_X + 1e-9;
  };
  const expected = fits(rolled) ? rolled : -rolled;
  assert.equal(Math.sign(event.toX - event.fromX), expected, 'The way the RNG rolled (the other way at a side wall)');
  assert.equal(event.z, fastboy.z);
  assert.equal(fastboy.quickStepArmed, false, 'Disarmed by the blink');
  assert.equal(sim.getState().fightersHud[0].quickStepArmed, false, 'HUD: armed no more');
  assert.ok(Math.abs(fastboy.wCooldown - QUICK_STEP_COOLDOWN_SEC) < 1e-9, `${QUICK_STEP_COOLDOWN_SEC}s cooldown from the blink`);
  const dodges = qsDodges(blink.events, 0);
  assert.equal(dodges.length, 1, 'One Quick Step dodge');
  assert.equal((dodges[0] as Extract<SimEvent, { type: 'dodge' }>).x, fromX, 'The dodge shows where he was');
  assert.equal(hitsOn(blink.events, 0).length, 0, 'That attack missed him');
  // Q untouched: it only ticked down
  assert.ok(Math.abs(fastboy.qCooldown - Math.max(0, blink.qBefore - QS_STEP)) < 1e-9, 'Q cooldown untouched by the Volt Ball');
  // The Volt Ball: spawned this tick from his new spot, angled at the enemy
  const fresh = voltBalls(sim, 0).filter((p) => !blink.idsBefore.has(p.id));
  assert.equal(fresh.length, 1, 'One Volt Ball, the same tick');
  const volt = fresh[0];
  assert.equal(volt.skillSlot, 'w', "The Volt Ball is W's");
  assert.ok(volt.vz < 0, 'Toward the enemy');
  assert.ok(Math.abs(Math.abs(volt.vz) - VOLT_BALL_SPEED) < 1e-9, 'At VOLT_BALL_SPEED down the court');
  assert.equal(volt.damage, VOLT_BALL_DAMAGE);
  // Back along its line to its spawn (it may have flown one step already this tick)
  assert.ok(Math.abs(volt.x - volt.vx * volt.age - event.toX) < 1e-6, 'From where he landed');
  const foe = sim.getFighterById(fastboy.team === 0 ? 1 : 0);
  const reachSec = Math.abs(sim.skillTargetZ(foe) - volt.z) / Math.abs(volt.vz);
  assert.ok(Math.abs(volt.x + volt.vx * reachSec - foe.x) < 1e-6, "Its straight line ends on the enemy's spot");
  if (Math.abs(foe.x - event.toX) > 1e-9) assert.equal(Math.sign(volt.vx), Math.sign(foe.x - event.toX), 'Angled toward them');
  const throws = blink.events.filter((e) => e.type === 'throw' && e.team === 0);
  assert.equal(throws.length, 1, 'One throw (the Volt Ball)');
  assert.equal((throws[0] as Extract<SimEvent, { type: 'throw' }>).visualType, 'fastboy_volt', 'Thrown as a Volt Ball');
  return volt;
}

/**
 * The AI's timed Speed of Sound (Sweaty and Perfect): the charge is held to the cap, let go as an enemy Sunray
 * fires, and against one only starts when the next Sunray is close. The networks play it on the same plan there;
 * Chill and Normal keep their own press.
 */
function verifyTimedSpeedOfSound(): string {
  const levels = ['sweaty', 'perfect'] as const;
  for (const mode of ['standard', 'classic'] as const) {
    const { sim, fastboy, enemy: sun } = qsRig('sun', mode);
    stepIdle(sim, 60);
    sim.getState().projectiles.length = 0;
    fastboy.x = -3;
    sun.x = 3;
    fastboy.quickStepArmed = true;
    const presses = (setUp: () => void, expected: boolean, what: string) => {
      setUp();
      for (const level of levels) {
        const scripted = computeHeuristicAiInput(sim.getState(), 0, QS_STEP, level).ult;
        assert.equal(scripted, expected, `${mode} ${level}: ${what}`);
        assert.equal(computeAiInput(sim.getState(), 0, QS_STEP, level).ult, expected, `${mode} ${level}, network: ${what}`);
      }
    };
    const charging = (sec: number) => {
      fastboy.ultCooldown = 0;
      fastboy.sosChanneling = true;
      fastboy.sosCharge = sec;
      fastboy.ultWasDown = true;
    };
    const late = SOS_CHANNEL_MAX_SEC - 0.05;
    presses(() => { charging(late); sun.sunrayTimer = 0; sun.ultCooldown = 0.5; }, true, 'held to the cap with nothing coming');
    presses(() => { charging(SOS_MIN_CHANNEL_SEC); sun.sunrayTimer = SUNRAY_DURATION_SEC / 2; sun.sunrayX = 3; }, false, 'let go once a Sunray is on');
    const idle = () => {
      fastboy.sosChanneling = false;
      fastboy.sosCharge = 0;
      fastboy.ultWasDown = false;
      sun.sunrayTimer = 0;
    };
    presses(() => { idle(); sun.ultCooldown = 5; }, false, 'no charge with the next Sunray far off');
    presses(() => { idle(); sun.ultCooldown = 0.5; }, true, 'charges right before the next Sunray');
  }
  return 'held to the cap, let go as a Sunray fires, charged right before the next one; scripted = network at Sweaty & Perfect';
}

/**
 * Quick Step 1: its own numbers, and the arm. Every Quick Step / Volt Ball number is a literal in
 * fastboy_skills.ts (nothing borrowed, Vibrate's only in the Skill Bank); W arms it with no cooldown
 * spent and no lockout of any kind: he strafes, throws Dash Balls and charges / releases Speed of
 * Sound exactly as if he had not pressed it (the RNG untouched too); it waits armed (cooldown held at
 * 0) with no time limit, nothing set off by his own shots; a fresh press unarms it like every armed
 * W; Classic arms it mid-charge, Standard arms it the tick it is ready.
 */
function verifyQuickStepArm(): string {
  const constSrc = readFileSync(resolve(process.cwd(), 'src/engine/warriors/constants/fastboy_skills.ts'), 'utf8');
  const consts = new Map<string, string>();
  for (const m of constSrc.matchAll(/export const ((?:QUICK_STEP|VOLT_BALL)_\w+)\s*=\s*([^;]+);/g)) consts.set(m[1], m[2].trim());
  for (const name of ['QUICK_STEP_COOLDOWN_SEC', 'QUICK_STEP_DODGE_DIST', 'QUICK_STEP_AUTO_TRIGGER_LEAD_SEC', 'VOLT_BALL_SPEED', 'VOLT_BALL_DAMAGE']) {
    assert.ok(consts.has(name), `${name} lives in fastboy_skills.ts`);
    assert.match(consts.get(name)!, /^\d+(\.\d+)?$/, `${name} is its own literal, not another skill's constant`);
  }
  assert.match(consts.get('QUICK_STEP_SHOT_NAME') ?? '', /^'[^']+'$/, 'QUICK_STEP_SHOT_NAME is its own literal');
  assert.doesNotMatch(constSrc, /export const (VIBRATE|FARTBOY|HOMING|FASTBOY_HOMING)_/, "The retired Ws' numbers live in the Skill Bank only");
  assert.ok(QUICK_STEP_COOLDOWN_SEC > 0 && QUICK_STEP_DODGE_DIST > 0 && QUICK_STEP_AUTO_TRIGGER_LEAD_SEC >= 0);
  assert.ok(VOLT_BALL_SPEED > 0 && VOLT_BALL_DAMAGE > 0 && QUICK_STEP_SHOT_NAME.length > 0);
  assert.ok(QUICK_STEP_DODGE_DIST * 2 <= PLAYER_MAX_X - PLAYER_MIN_X, 'One way or the other always fits on the court');
  const def = getWarriorDefinition('fastboy');
  assert.equal(def.secondary?.name, 'Quick Step');
  assert.equal(def.secondary?.maxCooldown, QUICK_STEP_COOLDOWN_SEC);
  assert.equal(def.secondary?.cooldownOnEnd, true, 'No cooldown on arming (the blink starts it)');
  assert.equal(def.secondary?.instant, true, 'No throw lockout or queue');
  assert.equal(def.secondary?.castWhileChanneling, true, 'Armable mid Speed of Sound charge');
  assert.ok(def.secondary?.armed, 'An armed skill (arm toggle, disarmed by stuns / KO)');
  const text = def.secondary?.description ?? '';
  assert.ok(text.includes(QUICK_STEP_SHOT_NAME) && text.includes(`${QUICK_STEP_DODGE_DIST} units`) && text.includes(`${QUICK_STEP_COOLDOWN_SEC}s`), 'Tooltip reads its constants');
  assert.ok(def.extraProjectileVisuals?.includes('fastboy_volt'), 'The Volt Ball has its own pre-mounted visual');

  // Arm with no lockout: strafe, Dash Ball, Speed of Sound charge + release, all as if never pressed
  const HOLD_E = [20, 60] as const;
  const run = (cast: boolean) => {
    const { sim, fastboy } = qsRig('witch');
    fastboy.qCooldown = 0;
    fastboy.ultCooldown = 0;
    const trace: string[] = [];
    let armEvents = 0;
    for (let i = 0; i < 160; i++) {
      const input: PlayerInput = {
        moveX: i % 40 < 20 ? 1 : -1,
        ult: i >= HOLD_E[0] && i < HOLD_E[1],
        taunt: null,
        q: i === 5 || i === 100,
        w: cast && i === 0,
      };
      sim.stepWithInputs([input, IDLE], QS_STEP);
      const events = sim.drainEvents();
      armEvents += events.filter((e) => e.type === 'skill' && e.skillId === 'quick_step').length;
      assert.equal(quickSteps(events, 0).length, 0, 'Nothing sets it off (his own shots included)');
      if (cast && i === 0) {
        assert.equal(fastboy.wCooldown, 0, 'No cooldown spent on arming');
        assert.equal(sim.hasCastLock(0), false, 'No cast lock');
        assert.equal(sim.skillEntities.hasMoveLock(0), false, 'No move lock');
        assert.equal(fastboy.throwLockout, 0, 'No throw lockout');
      }
      if (cast) assert.equal(fastboy.quickStepArmed && fastboy.wCooldown === 0, true, `Still armed, cooldown held (tick ${i})`);
      const own = sim.getState().projectiles.filter((p) => p.ownerTeam === 0);
      trace.push(JSON.stringify([sim.getState().rngState, fastboy.x, fastboy.z, fastboy.qCooldown, fastboy.ultCooldown, fastboy.sosChanneling, fastboy.sosCharge, fastboy.speedOfSoundTimer, own.map((p) => [p.x, p.z, p.vx, p.vz])]));
    }
    return { trace, armEvents };
  };
  const control = run(false);
  const cast = run(true);
  assert.deepEqual(cast.trace, control.trace, 'Moving, Dash Balls, Speed of Sound (and the RNG) go exactly as if W had not been pressed');
  assert.ok(control.trace.some((t) => JSON.parse(t)[5] === true), 'Speed of Sound was charged in the run');
  assert.equal(cast.armEvents, 1, 'One arm cue');
  assert.equal(control.armEvents, 0);

  // Waits armed with no time limit; a fresh press after the toggle cooldown unarms it (no cooldown)
  {
    const { sim, fastboy } = qsRig('witch');
    armQuickStep(sim, fastboy);
    const waited = stepIdle(sim, 900);
    assert.equal(quickSteps(waited, 0).length, 0, 'Nothing sets it off with no attack coming');
    assert.equal(fastboy.quickStepArmed && fastboy.wCooldown === 0, true, 'Waits armed 15s, cooldown held');
    assert.equal(sim.getState().fightersHud[0].quickStepArmed, true, 'HUD shows it armed');
    sim.stepWithInputs([PRESS_W, IDLE], QS_STEP);
    assert.equal(fastboy.quickStepArmed, false, 'A fresh press unarms it');
    assert.equal(fastboy.wCooldown, 0, 'Unarming spends no cooldown');
  }

  // Classic: armed mid Speed of Sound charge, the charge carries on bit-identically
  const CAST_AT = 30;
  const charge = (cast: boolean) => {
    const { sim, fastboy } = qsRig('witch');
    fastboy.ultCooldown = 0;
    const trace: Array<[boolean, number, number]> = [];
    for (let i = 0; i < 90; i++) {
      sim.stepWithInputs([{ moveX: 1, ult: true, taunt: null, q: false, w: cast && i === CAST_AT }, IDLE], QS_STEP);
      if (i === CAST_AT) assert.equal(fastboy.sosChanneling, true, 'Mid-charge when W is pressed');
      trace.push([fastboy.sosChanneling, fastboy.sosCharge, fastboy.x]);
    }
    sim.stepWithInputs([IDLE, IDLE], QS_STEP);
    return { trace, armed: fastboy.quickStepArmed, sos: fastboy.speedOfSoundTimer };
  };
  const chargeControl = charge(false);
  const chargeCast = charge(true);
  assert.equal(chargeCast.armed, true, 'W mid-charge arms it');
  assert.deepEqual(chargeCast.trace, chargeControl.trace, 'The charge (and his strafing) carries on exactly as without');
  assert.ok(chargeCast.sos > 0 && chargeCast.sos === chargeControl.sos, 'Same Speed of Sound after release');

  // Standard: armed the tick it is ready (and never before)
  const { sim, fastboy } = qsRig('witch', 'standard');
  fastboy.wCooldown = 0.25;
  let armedTick = -1;
  for (let i = 0; i < 40 && armedTick < 0; i++) {
    sim.stepWithInputs([IDLE, IDLE], QS_STEP);
    if (fastboy.quickStepArmed) armedTick = i;
    else assert.ok(fastboy.wCooldown > 0 || i === 0, 'Standard: arms once it is ready');
  }
  const readyTick = Math.round(0.25 / QS_STEP) - 1;
  assert.ok(Math.abs(armedTick - readyTick) <= 1, `Standard: armed the tick it is ready (tick ${armedTick})`);
  return `own literals (cooldown ${QUICK_STEP_COOLDOWN_SEC}s, blink ${QUICK_STEP_DODGE_DIST}, lead ${QUICK_STEP_AUTO_TRIGGER_LEAD_SEC}s, ${QUICK_STEP_SHOT_NAME} ${VOLT_BALL_DAMAGE} dmg @ ${VOLT_BALL_SPEED}); 0 cooldown / lockout on arming (strafe, Dash Balls, Speed of Sound, RNG identical over 160 ticks); waits 15s; unarm toggle; mid-charge arm; Standard auto-arm at tick ${armedTick}`;
}

/**
 * Quick Step 2: the blink and the Volt Ball. An enemy ball sets it off just before it reaches his
 * body (at most QUICK_STEP_AUTO_TRIGGER_LEAD_SEC early): he blinks QUICK_STEP_DODGE_DIST left or
 * right on one draw of state.rngState (both ways come up across seeds; the other way at a side wall,
 * always inside the court), the ball misses (no damage, knock-back, slow or stun) and flies on past,
 * and the Volt Ball goes out the same tick from where he landed, angled at the enemy, and hits them
 * though they stand outside his new lane.
 * The cooldown starts on the blink; after it, attacks hit him again, and W re-arms once it is up. A
 * wide shot he cannot fully clear still misses him; a Sunray, a Skeleton and a Tentacle Slap set it
 * off on contact the same way.
 */
function verifyQuickStepBlinkAndVoltBall(): string {
  const leadTicks = Math.ceil(QUICK_STEP_AUTO_TRIGGER_LEAD_SEC / QS_STEP - 1e-9);
  const report: string[] = [];

  // 2a. A ball: the blink, the miss, the Volt Ball, the cooldown
  {
    // Control: when the ball would have hit an unarmed Fastboy
    const control = qsRig('witch');
    const controlBall = ballAt(control.sim, control.enemy, control.fastboy);
    let hitTick = -1;
    for (let i = 0; i < 240 && hitTick < 0; i++) {
      control.sim.stepWithInputs([IDLE, IDLE], QS_STEP);
      if (hitsOn(control.sim.drainEvents(), 0).length > 0) hitTick = i;
    }
    assert.ok(hitTick >= 0 && !control.sim.getState().projectiles.includes(controlBall), 'Unarmed, the ball hits him');

    const { sim, fastboy, enemy } = qsRig('witch');
    armQuickStep(sim, fastboy);
    const body = untouchedBody(fastboy);
    const dodgesBefore = fastboy.dodgesCount;
    const ball = ballAt(sim, enemy, fastboy);
    const blink = stepToBlink(sim, fastboy);
    // Both runs count from the tick after the ball's spawn
    assert.ok(blink.tick <= hitTick, 'Never after the ball would have hit him');
    assert.ok(hitTick - blink.tick <= leadTicks + 1, `At most the ${QUICK_STEP_AUTO_TRIGGER_LEAD_SEC}s lead before contact (${hitTick - blink.tick} ticks)`);
    const volt = assertBlink(sim, fastboy, blink, 0);
    assert.equal(fastboy.dodgesCount, dodgesBefore + 1, 'One dodge counted');
    assert.equal(untouchedBody(fastboy), body, 'No damage, knock-back, slow or stun');
    assert.equal(ball.dodgedBy, true, 'The ball is marked dodged');
    const enemyHp = enemy.hp;
    const flown = stepIdle(sim, 30);
    assert.equal(hitsOn(flown, 0).length, 0, 'The ball flew on past him');
    assert.ok(!sim.getState().projectiles.includes(ball) || ball.z > fastboy.z + fastboy.radius, 'Past him or off the court');
    assert.ok(!ball.quickStepped || !sim.getState().projectiles.includes(ball), 'Once past him it is a live ball again');
    assert.equal(fastboy.hp, fastboy.maxHp, 'Untouched');

    // The Volt Ball, angled at the enemy, hits them where they stood (outside his new lane)
    assert.ok(Math.abs(enemy.x - blink.event.toX) >= QUICK_STEP_DODGE_DIST - 1e-9, 'The enemy is not in his new lane');
    assert.notEqual(volt.vx, 0, 'So it flies angled');
    // (a fast one may have landed while the ball flew on)
    const voltEvents = [...flown, ...stepUntil(sim, 240, () => !sim.getState().projectiles.includes(volt))];
    assert.equal(hitsOn(voltEvents, 1).length, 1, 'The Volt Ball hits the enemy it was aimed at');
    assert.equal(enemyHp - enemy.hp, VOLT_BALL_DAMAGE, `${VOLT_BALL_DAMAGE} damage`);

    // After it: hit again, and W re-arms only once the cooldown is up
    sim.drainEvents();
    const after = ballAt(sim, enemy, fastboy, 1);
    const hpBefore = fastboy.hp;
    const afterEvents = stepUntil(sim, 120, () => !sim.getState().projectiles.includes(after));
    assert.equal(hitsOn(afterEvents, 0).length, 1, 'Disarmed, a ball hits him');
    assert.ok(fastboy.hp < hpBefore);
    assert.equal(quickSteps(afterEvents, 0).length, 0);
    sim.stepWithInputs([PRESS_W, IDLE], QS_STEP);
    assert.equal(fastboy.quickStepArmed, false, 'No arming on cooldown');
    stepUntil(sim, Math.ceil(QUICK_STEP_COOLDOWN_SEC / QS_STEP) + 5, () => fastboy.wCooldown <= 0);
    sim.stepWithInputs([IDLE, IDLE], QS_STEP);
    sim.stepWithInputs([PRESS_W, IDLE], QS_STEP);
    assert.equal(fastboy.quickStepArmed, true, 'Re-arms once the cooldown is up');
    report.push(`ball: blinked ${hitTick - blink.tick} ticks before contact, ${QUICK_STEP_SHOT_NAME} -${VOLT_BALL_DAMAGE}`);
  }

  // 2b. Left or right on the RNG: both come up across seeds; at a side wall always away from it
  {
    const ways = new Map<number, number>();
    let flipped = 0;
    const starts = [0, PLAYER_MAX_X - 0.5, PLAYER_MIN_X + 0.5, PLAYER_MAX_X, PLAYER_MIN_X, PLAYER_MAX_X - QUICK_STEP_DODGE_DIST + 0.01];
    for (const x0 of starts) {
      for (let seed = 1; seed <= 24; seed++) {
        const { sim, fastboy, enemy } = qsRig('witch', 'classic', x0);
        (sim.getState() as { rngState: number }).rngState = seed * 7919;
        armQuickStep(sim, fastboy);
        ballAt(sim, enemy, fastboy);
        const blink = stepToBlink(sim, fastboy);
        assertBlink(sim, fastboy, blink, x0);
        const dir = Math.sign(blink.event.toX - x0);
        if (x0 === 0) ways.set(dir, (ways.get(dir) ?? 0) + 1);
        if ((rngDraw(blink.rngBefore).value < 0.5 ? -1 : 1) !== dir) flipped += 1;
        if (x0 + QUICK_STEP_DODGE_DIST > PLAYER_MAX_X + 1e-9) assert.equal(dir, -1, `At x ${x0} he blinks away from the right wall`);
        if (x0 - QUICK_STEP_DODGE_DIST < PLAYER_MIN_X - 1e-9) assert.equal(dir, 1, `At x ${x0} he blinks away from the left wall`);
      }
    }
    assert.ok((ways.get(-1) ?? 0) > 0 && (ways.get(1) ?? 0) > 0, 'Both ways come up from mid-court');
    assert.ok(flipped > 0, 'A roll toward a side wall flipped the other way');
    report.push(`RNG: ${ways.get(-1)} left / ${ways.get(1)} right from mid-court, ${flipped} wall flips over ${starts.length * 24} blinks`);
  }

  // 2c. A shot wider than the blink: he cannot clear it, it still misses him all the way past
  {
    const { sim, fastboy, enemy } = qsRig('witch');
    armQuickStep(sim, fastboy);
    const wide = ballAt(sim, enemy, fastboy, 2);
    wide.halfWidth = QUICK_STEP_DODGE_DIST + 1;
    wide.damage = 40;
    const blink = stepToBlink(sim, fastboy);
    assertBlink(sim, fastboy, blink, 0);
    const events = stepUntil(sim, 120, () => !sim.getState().projectiles.includes(wide) || wide.z > fastboy.z + 2);
    assert.equal(hitsOn(events.concat(blink.events), 0).length, 0, 'The wide shot never lands');
    assert.equal(fastboy.hp, fastboy.maxHp);
    report.push('wide shot: missed');
  }

  // 2d. A Sunray (no projectile: its contact sets it off): that tick misses him
  {
    const { sim, fastboy, enemy: sun } = qsRig('sun');
    armQuickStep(sim, fastboy);
    sun.ultCooldown = 0;
    sim.stepWithInputs([IDLE, CAST_E], QS_STEP);
    assert.ok(sun.sunrayTimer > 0, 'Sunray cast');
    const blink = stepToBlink(sim, fastboy, Math.round((SUNRAY_DURATION_SEC + 0.5) / QS_STEP));
    assertBlink(sim, fastboy, blink, 0);
    assert.equal(fastboy.hp, fastboy.maxHp, 'No Sunray tick landed up to the blink');
    report.push(`Sunray: blinked at tick ${blink.tick}`);
  }

  // 2e. A Skeleton walking up to swing at him: reaching him sets it off before any swing lands (and
  // takes it to heaven: Quick Step 5)
  {
    const { sim, fastboy } = qsRig('skelly_belly');
    armQuickStep(sim, fastboy);
    const skel = privates(sim).spawnSkeleton(1, fastboy.x, fastboy.z - 2.5, 'q', false, 0);
    const blink = stepToBlink(sim, fastboy, 600);
    assertBlink(sim, fastboy, blink, 0);
    assert.equal(skel.active, false, 'The skeleton that set it off is gone');
    assert.equal(fastboy.hp, fastboy.maxHp, 'No swing landed');
    report.push(`Skeleton: blinked at tick ${blink.tick}`);
  }

  // 2f. A Tentacle Slap reaching him: blinks out of it, no slap damage
  {
    const { sim, fastboy, enemy: hen } = qsRig('hentopius');
    armQuickStep(sim, fastboy);
    hen.ultCooldown = 0;
    sim.stepWithInputs([IDLE, CAST_E], QS_STEP);
    assert.ok(sim.skillEntities.findActiveByOwnerAndSkill(1, 'tentacle_slap'), 'Hentopius slaps');
    const blink = stepToBlink(sim, fastboy, 240);
    assertBlink(sim, fastboy, blink, 0);
    assert.equal(fastboy.hp, fastboy.maxHp, 'The slap missed him');
    report.push(`Tentacle Slap: blinked at tick ${blink.tick}`);
  }
  return report.join('; ');
}

/**
 * Quick Step 3: unblockable attacks still hit. God's Hand lands on an armed Fastboy without setting
 * Quick Step off (no blink, no Volt Ball); a shot flagged `unblockableByShield` does the same, and
 * the look-ahead never reads it as a threat. Only on the very tick he blinks (something else set it off)
 * does God's Hand miss him, wherever he lands under it.
 */
function verifyQuickStepUnblockables(): string {
  const { sim, fastboy, enemy: gk } = qsRig('gods_knight');
  armQuickStep(sim, fastboy);
  gk.ultCooldown = 0;
  const hp = fastboy.hp;
  sim.stepWithInputs([IDLE, CAST_E], QS_STEP);
  assert.ok(sim.skillEntities.findActiveByOwnerAndSkill(1, 'gods_hand'), "GK casts God's Hand");
  const events = stepUntil(sim, Math.round((GODS_HAND_TELEGRAPH_SEC + 0.5) / QS_STEP), () => fastboy.hp < hp);
  assert.ok(fastboy.hp < hp, "God's Hand hits an armed Fastboy");
  assert.ok(hitsOn(events, 0).length >= 1);
  assert.equal(quickSteps(events, 0).length, 0, "God's Hand never sets Quick Step off");
  assert.equal(voltBalls(sim, 0).length, 0, 'No Volt Ball');
  const handDamage = hp - fastboy.hp;

  // A hand over the whole court, landing `late` ticks after a ball made him blink
  const handAfterBlink = (late: number) => {
    const rig = qsRig('gods_knight');
    armQuickStep(rig.sim, rig.fastboy);
    rig.enemy.ultCooldown = 0;
    rig.sim.stepWithInputs([IDLE, CAST_E], QS_STEP);
    const hand = rig.sim.skillEntities.findActiveByOwnerAndSkill(1, 'gods_hand')!;
    hand.hitbox = { kind: 'circle', radius: 20 };
    stepUntil(rig.sim, 600, () => hand.elapsed >= GODS_HAND_TELEGRAPH_SEC - (late + 1.5) * QS_STEP);
    rig.sim.drainEvents();
    ballAt(rig.sim, rig.enemy, rig.fastboy, 0.6);
    const before = rig.fastboy.hp;
    const blink = stepUntil(rig.sim, 1, () => true);
    assert.equal(quickSteps(blink, 0).length, 1, 'The ball makes him blink');
    assert.equal(blink.some((e) => e.type === 'gods_hand_impact'), late === 0, `The hand lands ${late} tick(s) later`);
    const events = [...blink, ...stepUntil(rig.sim, late, () => false)];
    const impact = events.find((e) => e.type === 'gods_hand_impact');
    assert.ok(impact, 'It landed');
    return { hit: impact.hit, lost: before - rig.fastboy.hp };
  };
  assert.deepEqual(handAfterBlink(0), { hit: false, lost: 0 }, "God's Hand landing on the tick he blinks misses him");
  assert.deepEqual(handAfterBlink(1), { hit: true, lost: handDamage }, 'A tick later the blink is done: hit');

  const shotRig = qsRig('witch');
  armQuickStep(shotRig.sim, shotRig.fastboy);
  const shot = ballAt(shotRig.sim, shotRig.enemy, shotRig.fastboy, 0.6);
  shot.unblockableByShield = true;
  assert.equal(shotRig.sim.quickStepThreatImminent(shotRig.fastboy), false, 'The look-ahead ignores an unblockable shot');
  const shotHp = shotRig.fastboy.hp;
  const shotEvents = stepUntil(shotRig.sim, 120, () => !shotRig.sim.getState().projectiles.includes(shot));
  assert.equal(hitsOn(shotEvents, 0).length, 1, 'An unblockable shot hits an armed Fastboy');
  assert.ok(shotRig.fastboy.hp < shotHp);
  assert.equal(quickSteps(shotEvents, 0).length, 0, 'It never sets Quick Step off');
  assert.equal(qsDodges(shotEvents, 0).length, 0, 'Not dodged');
  assert.equal(shotRig.fastboy.x, 0, 'No blink');
  assert.equal(voltBalls(shotRig.sim, 0).length, 0, 'No Volt Ball');
  assert.equal(shotRig.fastboy.quickStepArmed, true, 'Still armed after it');
  return `God's Hand hits armed (-${handDamage}), no blink; misses him only on the tick he blinks; unblockable shot hits armed, never read as a threat`;
}

/** Every number a Quick Step replay could drift on */
function qsDigest(sim: Sim, events: readonly SimEvent[]): string {
  const st = sim.getState();
  return JSON.stringify({
    tick: st.tick,
    rng: st.rngState,
    status: st.status,
    fighters: st.fighters.map((f) => [
      f.x, f.z, f.vx, f.hp, f.qCooldown, f.wCooldown, f.ultCooldown, f.quickStepArmed,
      f.knockbackTimer, f.statuses, f.sosChanneling, f.speedOfSoundTimer, f.dodgesCount,
    ]),
    projectiles: st.projectiles.map((p) => [p.id, p.visualType, p.x, p.z, p.vx, p.vz, p.damage, p.dodgedBy ?? false, p.quickStepped ?? false]),
    waves: st.quickStepWaves,
    hud: st.fightersHud.map((h) => h.quickStepArmed),
    events,
  });
}

/** An AI match (scripted, sweaty) as Quick Step digests, from a fresh reset */
function runQuickStepMatch(sim: Sim, warriors: [string, string], mode: GameplayMode, ticks: number): string[] {
  sim.reset(warriors, 'playing', mode);
  const frames: string[] = [];
  for (let t = 0; t < ticks; t++) {
    const pre = sim.getState();
    if (pre.status !== 'playing') break;
    const i0 = computeHeuristicAiInput(pre, 0, QS_STEP, 'sweaty');
    const i1 = computeHeuristicAiInput(pre, 1, QS_STEP, 'sweaty');
    sim.stepWithInputs([i0, i1], QS_STEP);
    frames.push(qsDigest(sim, sim.drainEvents()));
  }
  return frames;
}

/** Three enemy Q skeletons latched onto Fastboy (left / center / right) while W cooled down; W ready again */
function latchThreeSkeletons(sim: Sim, fastboy: Fighter): Skeleton[] {
  fastboy.wCooldown = 9;
  const skels = [-0.5, 0, 0.5].map((dx) => privates(sim).spawnSkeleton(1, fastboy.x + dx, fastboy.z - 1.2, 'q', false, 0));
  stepUntil(sim, 120, () => skels.every((s) => s.latched));
  assert.deepEqual(skels.map((s) => s.frontSlot).sort(), ['center', 'left', 'right'], 'All three latched on, one per front slot');
  assert.ok(skels.every((s) => s.latchTargetId === 0), 'On him, not on a guard');
  fastboy.wCooldown = 0;
  sim.drainEvents();
  return skels;
}

/** Steps until no latched skeleton's swing lands on the next tick (so W's own tick arms it cleanly) */
function clearOfSwings(sim: Sim, skels: readonly Skeleton[]): void {
  stepUntil(sim, 60, () => skels.every((s) => s.swingTimer > 2 * QS_STEP));
  sim.drainEvents();
}

const activeSkulls = (sim: Sim) => sim.getState().skulls.filter((s) => s.active);

/**
 * The blink tick took every one of `gone` to heaven where it stood: each inactive, one Heaven Ascension
 * at its spot (Skelly Belly's), no skeleton_death, and no Skull Marker left by any of them
 */
function assertTakenToHeaven(sim: Sim, blink: Blink, gone: readonly Skeleton[], skullsBefore: number, label: string): void {
  assert.ok(gone.every((s) => !s.active && !s.latched && s.frontSlot === null), `${label}: all gone and let go the blink tick`);
  const ups = eventsOfType(blink.events, 'heaven_ascension');
  assert.equal(ups.length, gone.length, `${label}: one Heaven Ascension each`);
  for (const s of gone) {
    assert.ok(
      ups.some((e) => e.team === 1 && Math.abs(e.x - s.x) < 1e-9 && Math.abs(e.z - s.z) < 1e-9),
      `${label}: skeleton ${s.id} ascends where it stood`,
    );
  }
  assert.equal(eventsOfType(blink.events, 'skeleton_death').length, 0, `${label}: no ordinary death`);
  assert.equal(activeSkulls(sim).length, skullsBefore, `${label}: no Skull Marker from them`);
}

/** Every number a skeleton-clearing replay could drift on */
function qsSkeletonDigest(sim: Sim, events: readonly SimEvent[]): string {
  const st = sim.getState();
  return JSON.stringify([
    qsDigest(sim, events),
    st.skeletons.map((s) => [s.id, s.active, s.x, s.z, s.latched, s.latchTargetId, s.frontSlot, s.queueLane, s.swingTimer, s.hitCount]),
    st.skulls.map((s) => [s.id, s.active, s.x, s.z]),
  ]);
}

/** Three latched on Fastboy, then he arms: digests from the arm on (the next swing sets it off), and its blinks */
function runQuickStepLatchWipe(sim: Sim, seed: number, ticks: number): { frames: string[]; blinks: number } {
  sim.reset(['fastboy', 'skelly_belly'], 'playing', 'classic');
  const fastboy = sim.getFighterById(0);
  const enemy = sim.getFighterById(1);
  fastboy.x = 0;
  fastboy.z = P1_BASELINE_Z;
  enemy.x = 0;
  enemy.z = P2_BASELINE_Z;
  (sim.getState() as { rngState: number }).rngState = seed;
  sim.drainEvents();
  const skels = latchThreeSkeletons(sim, fastboy);
  clearOfSwings(sim, skels);
  const frames: string[] = [];
  let blinks = 0;
  for (let t = 0; t < ticks; t++) {
    sim.stepWithInputs([t === 0 ? PRESS_W : IDLE, IDLE], QS_STEP);
    const events = sim.drainEvents();
    blinks += quickSteps(events, 0).length;
    frames.push(qsSkeletonDigest(sim, events));
  }
  return { frames, blinks };
}

/**
 * Quick Step 5: it clears every enemy skeleton on him. Three latched on (left / center / right) when he
 * arms: the next swing sets it off, he blinks QUICK_STEP_DODGE_DIST, and all three are taken to heaven
 * that tick (none left holding on beside where he lands, either way he blinks), with no Skull Marker
 * and no hit after (every seed). Whatever sets it off, a queued one goes too, while a skeleton not on
 * him walks on. A lone walking skeleton still sets it off and goes to heaven with it. A Skeleton Ball it
 * dodges still shatters on the back wall and leaves its Skull Marker. Bit-identical replays (fresh vs
 * reset, and a snapshot taken latched and armed).
 */
function verifyQuickStepClearsSkeletons(): string {
  const report: string[] = [];
  const swingTicks = Math.ceil(SKELETON_SWING_SEC / QS_STEP);

  // 5a. Control: unarmed, the three latched on hack at him
  {
    const { sim, fastboy } = qsRig('skelly_belly');
    latchThreeSkeletons(sim, fastboy);
    const hp = fastboy.hp;
    const events = stepIdle(sim, 180);
    assert.ok(hitsOn(events, 0).length >= 3, 'Unarmed, the latched skeletons hit him');
    assert.ok(fastboy.hp < hp);
    report.push(`unarmed control -${hp - fastboy.hp} in 3s`);
  }

  // 5b. Three latched, then armed: the next swing sets it off and all three go to heaven, every seed
  {
    const ways = new Set<number>();
    const seeds = 12;
    for (let seed = 1; seed <= seeds; seed++) {
      const { sim, fastboy } = qsRig('skelly_belly');
      (sim.getState() as { rngState: number }).rngState = seed * 7919;
      const skels = latchThreeSkeletons(sim, fastboy);
      clearOfSwings(sim, skels);
      const skullsBefore = activeSkulls(sim).length;
      const fromX = fastboy.x;
      armQuickStep(sim, fastboy);
      const hpArmed = fastboy.hp;
      const blink = stepToBlink(sim, fastboy, swingTicks + 2);
      assert.ok(blink.tick <= swingTicks, `seed ${seed}: the next swing sets it off (tick ${blink.tick})`);
      assertBlink(sim, fastboy, blink, fromX);
      assertTakenToHeaven(sim, blink, skels, skullsBefore, `seed ${seed}`);
      assert.equal(liveSkeletons(sim, 1).length, 0, `seed ${seed}: no skeleton left in reach where he landed`);
      assert.equal(fastboy.hp, hpArmed, `seed ${seed}: that swing missed`);
      const after = stepIdle(sim, 180);
      assert.equal(hitsOn(after, 0).length, 0, `seed ${seed}: no follow-up hit`);
      assert.equal(fastboy.hp, hpArmed, `seed ${seed}: 0 follow-up damage`);
      assert.equal(activeSkulls(sim).length, skullsBefore, `seed ${seed}: still no Skull Marker`);
      ways.add(Math.sign(blink.event.toX - blink.event.fromX));
    }
    assert.ok(ways.has(-1) && ways.has(1), 'Blinked both ways across the seeds');
    report.push(`3 latched: all 3 to heaven on the blink, 0 follow-up damage, 0 skulls (${seeds} seeds, both ways)`);
  }

  // 5c. Set off by a ball instead (no swing due): a queued fourth goes too; a skeleton not on him walks on
  {
    const { sim, fastboy, enemy } = qsRig('skelly_belly');
    fastboy.wCooldown = 9;
    const skels = [-0.5, 0, 0.5].map((dx) => privates(sim).spawnSkeleton(1, fastboy.x + dx, fastboy.z - 1.2, 'q', false, 0));
    skels.push(privates(sim).spawnSkeleton(1, fastboy.x, fastboy.z - 2.4, 'q', false, 0));
    stepUntil(sim, 120, () => skels.filter((s) => s.latched).length === 3 && skels.some((s) => s.frontSlot === 'queue'));
    assert.equal(skels.filter((s) => s.latched).length, 3, 'Three latched on');
    assert.equal(skels.filter((s) => s.frontSlot === 'queue').length, 1, 'A fourth queued for a slot');
    for (const s of skels) s.swingTimer = 5;
    fastboy.wCooldown = 0;
    sim.drainEvents();
    armQuickStep(sim, fastboy);
    const bystander = privates(sim).spawnSkeleton(1, fastboy.x, fastboy.z - 7, 'q', false, 0);
    const ball = ballAt(sim, enemy, fastboy, 1);
    const blink = stepToBlink(sim, fastboy, 60);
    assertBlink(sim, fastboy, blink, 0);
    assert.equal(ball.quickStepped, true, 'The ball set it off');
    assertTakenToHeaven(sim, blink, skels, 0, 'ball');
    assert.equal(bystander.active, true, 'A skeleton not on him is left alone');
    assert.equal(bystander.latched, false);
    report.push('ball-set: 3 latched + 1 queued to heaven, a far skeleton walks on');
  }

  // 5d. A lone walking skeleton still sets it off, and goes to heaven with the blink (no skull)
  {
    const { sim, fastboy } = qsRig('skelly_belly');
    armQuickStep(sim, fastboy);
    const skel = privates(sim).spawnSkeleton(1, fastboy.x, fastboy.z - 2.5, 'q', false, 0);
    const blink = stepToBlink(sim, fastboy, 600);
    assertBlink(sim, fastboy, blink, 0);
    assertTakenToHeaven(sim, blink, [skel], 0, 'walker');
    const after = stepIdle(sim, 120);
    assert.equal(hitsOn(after, 0).length, 0, 'Walker: never swung');
    assert.equal(fastboy.hp, fastboy.maxHp);
    report.push(`walker: set it off at tick ${blink.tick}, to heaven, no skull`);
  }

  // 5e. A Skeleton Ball it dodges still shatters on the back wall and leaves its Skull Marker
  {
    const { sim, fastboy, enemy: skelly } = qsRig('skelly_belly');
    armQuickStep(sim, fastboy);
    const ball = sim.spawnSkeletonBall(skelly);
    ball.x = fastboy.x;
    ball.vx = 0;
    const blink = stepToBlink(sim, fastboy);
    assertBlink(sim, fastboy, blink, 0);
    assert.equal(ball.quickStepped, true, 'The Skeleton Ball is dodged');
    const events = blink.events.concat(stepUntil(sim, 240, () => !sim.getState().projectiles.includes(ball)));
    assert.equal(hitsOn(events, 0).length, 0, 'It never lands');
    assert.equal(eventsOfType(events, 'skelly_ball_shatter').length, 1, 'It shatters on the back wall');
    const skulls = activeSkulls(sim);
    assert.equal(skulls.length, 1, 'Its Skull Marker drops');
    assert.equal(skulls[0].ownerTeam, 1, "Skelly Belly's");
    assert.equal(liveSkeletons(sim, 1).length, 0, 'No skeleton out of a shatter');
    assert.equal(fastboy.hp, fastboy.maxHp);
    report.push('Skeleton Ball dodged: back-wall shatter, 1 Skull Marker');
  }

  // 5f. Replays: fresh vs reset, and a snapshot taken latched and armed, through the blink
  {
    const shared = new GameSimulation(['cat', 'cat']);
    for (const seed of [7919, 15838]) {
      const a = runQuickStepLatchWipe(new GameSimulation(['fastboy', 'skelly_belly']), seed, 240);
      const b = runQuickStepLatchWipe(shared, seed, 240);
      assert.equal(a.frames.length, b.frames.length);
      for (let i = 0; i < a.frames.length; i++) assert.equal(a.frames[i], b.frames[i], `seed ${seed}: fresh vs reset drift at frame ${i}`);
      assert.equal(a.blinks, 1, `seed ${seed}: it went off once in the replay`);
    }
    const { sim: host, fastboy } = qsRig('skelly_belly');
    const skels = latchThreeSkeletons(host, fastboy);
    clearOfSwings(host, skels);
    armQuickStep(host, fastboy);
    const guest = new GameSimulation(['fastboy', 'skelly_belly']);
    guest.reset(['fastboy', 'skelly_belly'], 'playing', 'classic');
    guest.applySnapshot(host.exportSnapshot());
    assert.equal(guest.getFighterById(0).quickStepArmed, true, 'Armed state travels');
    let blinks = 0;
    for (let i = 0; i < 240; i++) {
      host.stepWithInputs([IDLE, IDLE], QS_STEP);
      guest.stepWithInputs([IDLE, IDLE], QS_STEP);
      const he = host.drainEvents();
      const ge = guest.drainEvents();
      blinks += quickSteps(he, 0).length;
      assert.equal(qsSkeletonDigest(guest, ge), qsSkeletonDigest(host, he), `Latched snapshot: guest drifted from host at step ${i}`);
    }
    assert.equal(blinks, 1, 'The snapshot replay blinked once');
    report.push('replays bit-identical (fresh vs reset, latched snapshot)');
  }
  return report.join('; ');
}

/** Ticks a landing shockwave takes to roll out to full size */
const QS_WAVE_TICKS = Math.ceil((QUICK_STEP_SHOCKWAVE_DURATION_SEC - 1e-6) / QS_STEP);
const wavesOf = (sim: Sim) => sim.getState().quickStepWaves;
const zapsOf = (events: readonly SimEvent[]) => eventsOfType(events, 'quick_step_zap');

/** Holds a skeleton at a spot: put back there before every step, it only ever walks one step off it */
interface Pinned {
  skel: Skeleton;
  x: number;
  z: number;
}

function pinSkeleton(sim: Sim, owner: 0 | 1, x: number, z: number): Pinned {
  return { skel: privates(sim).spawnSkeleton(owner, x, z, 'q', false, 0), x, z };
}

/** Takes his free Volt Ball off the court: on its way it would kill a skeleton ahead of him before the wave gets there */
function dropVoltBall(sim: Sim): void {
  const { projectiles } = sim.getState();
  for (const volt of voltBalls(sim, 0)) projectiles.splice(projectiles.indexOf(volt), 1);
}

/**
 * Follows the one live wave from its landing tick to the end, tick by tick: it stays where he landed,
 * grows by the same amount every tick, is exactly QUICK_STEP_SHOCKWAVE_RADIUS on its last one and gone the
 * tick after; no enemy skeleton is ever left standing inside it, every zap is at a skeleton it has just
 * reached, and it draws nothing from state.rngState. `pinned` skeletons are held in place. Returns
 * every event, and the tick (1 = the first after landing) each pinned skeleton died on (0: it lived).
 */
function followWave(
  sim: Sim,
  blink: Blink,
  pinned: readonly Pinned[] = [],
  inputs: PlayerInput[] = [IDLE, IDLE],
  onTick?: () => void,
): { events: SimEvent[]; diedAt: number[] } {
  const landed = wavesOf(sim);
  assert.equal(landed.length, 1, 'One wave, on the tick he lands');
  const { ownerTeam, x, z, landTick } = landed[0];
  assert.deepEqual([ownerTeam, x, z, landTick], [blink.event.team, blink.event.toX, blink.event.z, sim.getState().tick], 'Where and when he landed');
  assert.equal(landed[0].radius, 0, 'It starts at 0');
  assert.equal(zapsOf(blink.events).length, 0, 'It reaches nothing on the landing tick');
  const events: SimEvent[] = [];
  const diedAt = pinned.map(() => 0);
  const rng = sim.getState().rngState;
  let last = 0;
  for (let k = 1; k <= QS_WAVE_TICKS; k++) {
    for (const p of pinned) if (p.skel.active) [p.skel.x, p.skel.z] = [p.x, p.z];
    sim.stepWithInputs(inputs, QS_STEP);
    const now = sim.drainEvents();
    events.push(...now);
    const waves = wavesOf(sim);
    assert.equal(waves.length, 1, `Still the one wave at tick ${k}`);
    const [wave] = waves;
    assert.deepEqual([wave.ownerTeam, wave.x, wave.z, wave.landTick], [ownerTeam, x, z, landTick], 'Anchored where he landed');
    const expected = Math.min(QUICK_STEP_SHOCKWAVE_RADIUS, (QUICK_STEP_SHOCKWAVE_RADIUS * k * QS_STEP) / QUICK_STEP_SHOCKWAVE_DURATION_SEC);
    assert.ok(Math.abs(wave.radius - expected) < 1e-9, `Tick ${k}: radius ${wave.radius}, one steady speed (${expected})`);
    assert.ok(wave.radius > last, 'Growing');
    for (const e of zapsOf(now)) {
      assert.equal(e.team, ownerTeam, 'Credited to his side');
      assert.deepEqual([e.fromX, e.fromZ], [x, z]);
      const dist = Math.hypot(e.x - x, e.z - z);
      assert.ok(dist <= wave.radius, 'Zapped only once the wave is there');
      // (it may have walked a step into the wave)
      assert.ok(dist > last - SKELETON_SPEED * REQUIEM_SKELETON_SPEED_MULT * QS_STEP - 1e-9, 'and the moment it is');
      assert.ok(now.some((up) => up.type === 'heaven_ascension' && up.x === e.x && up.z === e.z && up.team !== ownerTeam), 'It goes to heaven there');
    }
    for (const s of sim.getState().skeletons) {
      if (s.active && s.ownerTeam !== ownerTeam) assert.ok(Math.hypot(s.x - x, s.z - z) > wave.radius, `Tick ${k}: no enemy skeleton stands inside the wave`);
    }
    pinned.forEach((p, i) => {
      if (!p.skel.active && diedAt[i] === 0) diedAt[i] = k;
    });
    last = wave.radius;
    onTick?.();
  }
  assert.equal(last, QUICK_STEP_SHOCKWAVE_RADIUS, 'Full size at the end');
  assert.equal(sim.getState().rngState, rng, 'It draws no random number, whatever it kills');
  for (const p of pinned) if (p.skel.active) [p.skel.x, p.skel.z] = [p.x, p.z];
  sim.stepWithInputs(inputs, QS_STEP);
  events.push(...sim.drainEvents());
  assert.equal(wavesOf(sim).length, 0, 'Gone the tick after');
  return { events, diedAt };
}

/**
 * Quick Step 6: the landing shockwave. Every Quick Step (set off by a ball, a Sunray or a Skeleton, with or
 * without a skeleton in the match, by whoever has it) rolls one lightning wave out from where he landed, 0
 * to QUICK_STEP_SHOCKWAVE_RADIUS over QUICK_STEP_SHOCKWAVE_DURATION_SEC, anchored there. It takes every enemy
 * skeleton to heaven as it reaches it (walking, or latched onto a teammate), none beyond it and none back
 * where he left; the ones latched onto him still die on the blink itself. Nothing else is touched: a twin
 * match without the wave stays bit-identical. No RNG; KO / time-up / reset clear it; snapshots carry it.
 */
function verifyQuickStepShockwave(): string {
  const report: string[] = [];
  assert.ok(QUICK_STEP_SHOCKWAVE_RADIUS > 0 && QUICK_STEP_SHOCKWAVE_DURATION_SEC > QS_STEP * 3, 'It rolls out: not a one-tick pop');
  const def = getWarriorDefinition('fastboy');
  assert.match(def.secondary?.description ?? '', /shockwave/, 'Its tooltip tells of the shockwave');
  assert.ok(def.secondary?.description?.includes(`${QUICK_STEP_SHOCKWAVE_RADIUS} units`), 'and its reach, from the constant');

  // 6a. Always there, no skeleton in the match: set off by a ball or a Sunray, it rolls out in full (he may walk off)
  for (const cause of ['ball', 'sunray'] as const) {
    const { sim, fastboy, enemy } = qsRig(cause === 'ball' ? 'witch' : 'sun');
    armQuickStep(sim, fastboy);
    if (cause === 'ball') ballAt(sim, enemy, fastboy);
    else {
      enemy.ultCooldown = 0;
      sim.stepWithInputs([IDLE, CAST_E], QS_STEP);
    }
    const blink = stepToBlink(sim, fastboy);
    assert.ok(sim.getState().skeletons.every((s) => !s.active), 'No skeleton anywhere');
    const { events } = followWave(sim, blink, [], [{ ...IDLE, moveX: -Math.sign(blink.event.toX - blink.event.fromX) }, IDLE]);
    assert.ok(Math.abs(fastboy.x - blink.event.toX) > 0.5, 'He walked off, the wave did not follow');
    assert.equal(zapsOf(events).length, 0, 'Nothing to zap');
  }
  report.push(`rolls out in full with no skeleton (ball, Sunray): 0 -> ${QUICK_STEP_SHOCKWAVE_RADIUS} in ${QS_WAVE_TICKS} ticks`);

  // 6b. Latched onto him: still dead on the blink itself, not by the wave
  {
    const { sim, fastboy } = qsRig('skelly_belly');
    const skels = latchThreeSkeletons(sim, fastboy);
    clearOfSwings(sim, skels);
    armQuickStep(sim, fastboy);
    const blink = stepToBlink(sim, fastboy, Math.ceil(SKELETON_SWING_SEC / QS_STEP) + 2);
    assertTakenToHeaven(sim, blink, skels, 0, 'latched');
    assert.equal(zapsOf(followWave(sim, blink).events).length, 0, 'None left for the wave');
    report.push('3 latched: dead on the blink');
  }

  // 6c. Walking skeletons near the landing spot die as the wave reaches them; one beyond it lives, whichever way he blinks
  {
    const ways = new Set<number>();
    for (let seed = 1; seed <= 6; seed++) {
      const { sim, fastboy, enemy } = qsRig('skelly_belly');
      (sim.getState() as { rngState: number }).rngState = seed * 7919;
      const { blink } = setOffQuickStep(sim, fastboy, enemy);
      dropVoltBall(sim);
      const { toX, fromX, z } = blink.event;
      ways.add(Math.sign(toX - fromX));
      const step = SKELETON_SPEED * QS_STEP;
      const near = pinSkeleton(sim, 1, toX, z - QUICK_STEP_SHOCKWAVE_RADIUS * 0.3);
      const edge = pinSkeleton(sim, 1, toX, z - (QUICK_STEP_SHOCKWAVE_RADIUS - 0.1));
      const beyond = pinSkeleton(sim, 1, toX, z - (QUICK_STEP_SHOCKWAVE_RADIUS + step + 0.1));
      const skulls = activeSkulls(sim).length;
      const { events, diedAt } = followWave(sim, blink, [near, edge, beyond]);
      assert.ok(diedAt[0] >= QS_WAVE_TICKS * 0.2 && diedAt[0] <= QS_WAVE_TICKS * 0.45, `seed ${seed}: the near one early (tick ${diedAt[0]})`);
      assert.ok(diedAt[1] >= QS_WAVE_TICKS * 0.8, `seed ${seed}: the far one only near the end (tick ${diedAt[1]} of ${QS_WAVE_TICKS})`);
      assert.equal(beyond.skel.active, true, `seed ${seed}: beyond its reach, it lives`);
      assert.equal(zapsOf(events).length, 2, 'One zap each');
      assert.equal(eventsOfType(events, 'skeleton_death').length, 0);
      assert.equal(activeSkulls(sim).length, skulls, 'No Skull Marker, as off the blink');
      if (seed === 1) report.push(`walkers at ${(QUICK_STEP_SHOCKWAVE_RADIUS * 0.3).toFixed(1)} / ${(QUICK_STEP_SHOCKWAVE_RADIUS - 0.1).toFixed(1)} die at ticks ${diedAt[0]} / ${diedAt[1]}, one beyond lives`);
    }
    assert.equal(ways.size, 2, 'Both ways');
  }

  // 6d. No takeoff wave: beside where he left (out of the blink's own reach), too far from where he landed
  {
    const { sim, fastboy, enemy } = qsRig('skelly_belly');
    armQuickStep(sim, fastboy);
    const depth = SKELETON_RADIUS + fastboy.radius + SKELETON_ENGAGE_RANGE + 0.4;
    assert.ok(Math.hypot(QUICK_STEP_DODGE_DIST, depth) > QUICK_STEP_SHOCKWAVE_RADIUS + 0.1, 'Out of the landing wave, either way he blinks');
    assert.ok(depth < QUICK_STEP_SHOCKWAVE_RADIUS, 'though a takeoff wave would reach it');
    const left = pinSkeleton(sim, 1, fastboy.x, fastboy.z - depth);
    ballAt(sim, enemy, fastboy, 2);
    const blink = stepToBlink(sim, fastboy, 240, () => ([left.skel.x, left.skel.z] = [left.x, left.z]));
    const { events } = followWave(sim, blink, [left]);
    assert.equal(left.skel.active, true, 'Beside the takeoff spot, it lives');
    assert.equal(zapsOf(events).length, 0);
    report.push('beside the takeoff spot: lives');
  }

  // 6e. Skeletons only: an enemy warrior, his ball, his Skeleton Ball and his Bone Wall, and Fastboy's own side's
  // skeleton, all standing in it: a twin match with the wave taken out stays bit-identical (the RNG too)
  {
    const twin = (withWave: boolean) => {
      const { sim, fastboy, enemy } = qsRig('skelly_belly');
      const { ball, blink } = setOffQuickStep(sim, fastboy, enemy);
      const { toX, z } = blink.event;
      const st = sim.getState();
      st.projectiles.splice(0, st.projectiles.length, ball);
      if (!withWave) st.quickStepWaves.length = 0;
      ball.quickStepped = false;
      const skeletonBall = sim.spawnSkeletonBall(enemy);
      for (const [p, dx] of [[ball, -1.2], [skeletonBall, 1.2]] as const) [p.x, p.z, p.vx, p.vz] = [toX + dx, z - 0.9, 0, 0];
      assert.equal(sim.summonBoneWall(enemy), true);
      const wall = st.boneWalls.find((w) => w.active)!;
      [wall.x, wall.z] = [toX, z - 1.7];
      [enemy.x, enemy.z] = [toX, z - 1.4];
      // (it walks down the middle, clear of the enemy's balls)
      const ally = privates(sim).spawnSkeleton(0, toX, z + 0.1, 'q', false, 0);
      const before = { hp: enemy.hp, wall: wall.hitsLeft, damage: [ball.damage, skeletonBall.damage] };
      let digests: string[] = [];
      const digest = () => {
        const { quickStepWaves: _waves, ...rest } = sim.exportSnapshot();
        digests = [...digests, JSON.stringify(rest)];
      };
      if (withWave) followWave(sim, blink, [], [IDLE, IDLE], digest);
      else
        for (let k = 0; k <= QS_WAVE_TICKS; k++) {
          sim.stepWithInputs([IDLE, IDLE], QS_STEP);
          sim.drainEvents();
          if (k < QS_WAVE_TICKS) digest();
        }
      return { sim, digests, enemy, wall, ally, balls: [ball, skeletonBall], before };
    };
    const a = twin(true);
    const b = twin(false);
    assert.equal(a.digests.length, QS_WAVE_TICKS);
    assert.deepEqual(a.digests, b.digests, 'The wave changes nothing but skeletons of the enemy side');
    assert.equal(a.ally.active, true, 'An allied skeleton walks through it');
    assert.ok(a.balls.every((p) => a.sim.getState().projectiles.includes(p)), 'The ball and the Skeleton Ball fly on');
    assert.deepEqual(a.balls.map((p) => p.damage), a.before.damage);
    assert.ok(a.wall.active, 'The Bone Wall stands');
    report.push('warrior, ball, Skeleton Ball, Bone Wall, allied skeleton: untouched (bit-identical twin)');
  }

  // 6f. 2v2: an enemy skeleton latched onto his teammate dies too
  {
    const lineup = ['fastboy', 'skelly_belly', 'cat', 'boar'] as const;
    const sim = new GameSimulation(lineup);
    sim.reset(lineup, 'playing', 'classic');
    const idle = [IDLE, IDLE, IDLE, IDLE];
    const [fastboy, skelly, cat] = [0, 1, 2].map((slot) => sim.getFighterById(slot));
    assert.equal(cat.team, fastboy.team, 'The Cat is his teammate');
    fastboy.x = -2.5;
    cat.x = 3;
    const skel = privates(sim).spawnSkeleton(skelly.id as 0 | 1, cat.x, cat.z - 1.2, 'q', false, 0);
    for (let i = 0; i < 120 && !skel.latched; i++) sim.stepWithInputs(idle, QS_STEP);
    assert.ok(skel.latched && skel.targetSlot === cat.id, 'Latched onto the Cat');
    skel.swingTimer = 5;
    fastboy.wCooldown = 0;
    sim.stepWithInputs([PRESS_W, IDLE, IDLE, IDLE], QS_STEP);
    sim.drainEvents();
    const ball = ballAt(sim, skelly, fastboy, 1);
    let blinked: SimEvent[] = [];
    for (let i = 0; i < 60 && quickSteps(blinked, 0).length === 0; i++) {
      sim.stepWithInputs(idle, QS_STEP);
      blinked = sim.drainEvents();
    }
    const [event] = quickSteps(blinked, 0);
    assert.ok(event && ball.quickStepped, 'He blinked');
    assert.equal(skel.active, true, "On his teammate, not on him: the blink itself leaves it");
    const dx = event.toX > 0 ? -0.9 : 0.9;
    [cat.x, skel.x] = [event.toX + dx, event.toX + dx];
    const hp = cat.hp;
    const { events } = followWave(sim, { tick: 0, event, events: blinked, rngBefore: 0, rngAfter: 0, qBefore: 0, idsBefore: new Set() }, [], idle);
    assert.equal(skel.active || skel.latched, false, 'Zapped off the Cat');
    assert.equal(zapsOf(events).length, 1);
    assert.equal(cat.hp, hp, 'His teammate is unhurt');
    report.push('2v2: zapped off his teammate');
  }

  // 6g. It belongs to the skill, not to Fastboy: a Cat holding Quick Step (as a draft would give it) gets the wave
  {
    const sim = new GameSimulation(['cat', 'skelly_belly']);
    sim.reset(['cat', 'skelly_belly'], 'playing', 'classic');
    const [cat, skelly] = [sim.getFighterById(0), sim.getFighterById(1)];
    cat.quickStepArmed = true;
    ballAt(sim, skelly, cat, 1);
    const blink = stepToBlink(sim, cat);
    dropVoltBall(sim);
    const walker = pinSkeleton(sim, 1, blink.event.toX, blink.event.z - QUICK_STEP_SHOCKWAVE_RADIUS * 0.6);
    const { diedAt } = followWave(sim, blink, [walker]);
    assert.ok(diedAt[0] > 0, "The Cat's wave zaps too");
    report.push('any warrior holding Quick Step');
  }

  // 6h. Taken half rolled out, a snapshot (through JSON) plays on bit-identically; one from before the wave has none
  {
    const { sim: host, fastboy, enemy } = qsRig('skelly_belly');
    const { blink } = setOffQuickStep(host, fastboy, enemy);
    dropVoltBall(host);
    privates(host).spawnSkeleton(1, blink.event.toX, blink.event.z - QUICK_STEP_SHOCKWAVE_RADIUS * 0.9, 'q', false, 0);
    stepIdle(host, Math.floor(QS_WAVE_TICKS / 3));
    const snapshot = host.exportSnapshot();
    assert.equal(snapshot.quickStepWaves?.length, 1, 'Mid-wave');
    const guest = new GameSimulation(['fastboy', 'skelly_belly']);
    guest.applySnapshot(JSON.parse(JSON.stringify(snapshot)) as typeof snapshot);
    let zaps = 0;
    for (let i = 0; i < 60; i++) {
      host.stepWithInputs([IDLE, IDLE], QS_STEP);
      guest.stepWithInputs([IDLE, IDLE], QS_STEP);
      const he = host.drainEvents();
      zaps += zapsOf(he).length;
      assert.equal(qsSkeletonDigest(guest, guest.drainEvents()), qsSkeletonDigest(host, he), `Mid-wave snapshot: guest drifted at step ${i}`);
    }
    assert.equal(zaps, 1, 'It zapped on both');
    delete snapshot.quickStepWaves;
    guest.applySnapshot(snapshot);
    assert.deepEqual(wavesOf(guest), [], 'An older snapshot: none');
    assert.ok(NET_PROTOCOL_VERSION >= 23, 'NET_PROTOCOL_VERSION 23 or later (23: the snapshot gained quickStepWaves)');
    report.push('mid-wave snapshot bit-identical');
  }

  // 6i. A KO, a time-up or a reset leaves none behind
  for (const end of ['ko', 'timeup', 'reset'] as const) {
    const { sim, fastboy, enemy } = qsRig('witch');
    setOffQuickStep(sim, fastboy, enemy);
    stepIdle(sim, 3);
    assert.equal(wavesOf(sim).length, 1, `${end}: mid-wave`);
    if (end === 'reset') sim.reset(['fastboy', 'witch'], 'playing', 'classic');
    else {
      if (end === 'timeup') (sim.getState() as { timeRemaining: number }).timeRemaining = QS_STEP;
      else {
        enemy.hp = 1;
        const shot = sim.spawnStandardAttack(fastboy);
        [shot.x, shot.z] = [enemy.x, enemy.z];
      }
      stepUntil(sim, 5, () => sim.getState().status !== 'playing');
      assert.equal(sim.getState().status, end);
    }
    assert.deepEqual(wavesOf(sim), [], `${end}: no wave left`);
  }
  report.push('KO / time-up / reset clean');

  // 6j. Drawn in lockstep: every tick the ring's outer edge is the wave's radius (with Less Animation too),
  // it fizzles out right after, the zap's arc shows, and drawing never writes the sim
  for (const calm of [false, true]) {
    const { sim, fastboy, enemy } = qsRig('witch');
    const fx = createQuickStepFx();
    stepQuickStepFx(fx, sim.getState(), QS_STEP, calm);
    assert.equal(fx.quads, 0, 'Nothing drawn before');
    const { blink } = setOffQuickStep(sim, fastboy, enemy);
    let drawn = 0;
    followWave(sim, blink, [], [IDLE, IDLE], () => {
      const state = sim.getState();
      const untouched = JSON.stringify(state);
      stepQuickStepFx(fx, state, QS_STEP, calm);
      assert.equal(JSON.stringify(state), untouched, 'Drawing only reads the sim');
      const [wave] = wavesOf(sim);
      let reach = 0;
      for (let v = 0; v < fx.quads * 4; v++) {
        reach = Math.max(reach, Math.hypot(fx.pos[v * 3] - wave.x, fx.pos[v * 3 + 2] - wave.z));
        assert.ok(fx.pos[v * 3 + 1] > 0 && fx.pos[v * 3 + 1] < 0.25, 'Low to the ground');
      }
      assert.ok(Math.abs(reach - wave.radius) < 0.05, `Drawn to ${reach.toFixed(3)}, the wave is at ${wave.radius.toFixed(3)}`);
      drawn += 1;
    });
    assert.equal(drawn, QS_WAVE_TICKS, 'Drawn on every tick of it, with no skeleton in the match');
    for (let t = 0; t < WAVE_FIZZLE_SEC + QS_STEP * 2; t += QS_STEP) stepQuickStepFx(fx, sim.getState(), QS_STEP, calm);
    assert.equal(fx.quads, 0, 'Fizzled out');
    addQuickStepZap(fx, { x: 1, z: 5, fromX: 0, fromZ: 6 });
    stepQuickStepFx(fx, sim.getState(), QS_STEP, calm);
    assert.ok(fx.quads > 0, 'A zap shows');
    for (let k = 0; k < ZAP_POOL * 3; k++) addQuickStepZap(fx, { x: 1, z: 5, fromX: 0, fromZ: 6 });
    stepQuickStepFx(fx, { tick: sim.getState().tick, quickStepWaves: Array.from({ length: WAVE_POOL * 2 }, (_, i) => ({ ownerTeam: 0 as const, x: i, z: 0, landTick: i, age: 0.1, radius: 1.5 })) }, QS_STEP, calm);
    assert.ok(fx.quads <= QUICK_STEP_FX_MAX_QUADS, 'Never past its buffers');
  }
  report.push('drawn edge = sim radius every tick');
  return report.join('; ');
}

/**
 * Quick Step 7: Fastboy SOS state matrix, channel persistence, entry CD clamp, shorter Active-SOS CD,
 * weaker Active-SOS Volt Ball (captured on spawn), Cramp lockout (underlying CD keeps ticking),
 * AI zero-NaN / no-stall after cramp, and 1v1 / 2v2 Active-SOS mirror stability (1.0x & 0.7x Deathmatch).
 */
function verifyQuickStepSosTransitionsAndCramp(): string {
  const report: string[] = [];
  assert.ok(QUICK_STEP_SOS_COOLDOWN_SEC > 0 && QUICK_STEP_SOS_COOLDOWN_SEC < QUICK_STEP_COOLDOWN_SEC, 'Quick Step comes back sooner during Active SOS');
  assert.ok(VOLT_BALL_SOS_DAMAGE > 0 && VOLT_BALL_SOS_DAMAGE < VOLT_BALL_DAMAGE, '...for a weaker Volt Ball');

  // 7a. Channel blink uses base tuning until active SOS clamps the remaining cooldown.
  {
    const { sim, fastboy, enemy } = qsRig('witch', 'classic', 0);
    fastboy.ultCooldown = 0;
    armQuickStep(sim, fastboy);
    for (let i = 0; i < 36; i++) {
      sim.stepWithInputs([CAST_E, IDLE], QS_STEP);
    }
    assert.equal(fastboy.sosChanneling, true, 'Channelling SOS');
    const chargeBeforeBall = fastboy.sosCharge;
    assert.ok(chargeBeforeBall >= 0.5, 'Channel progressed');

    const ball = ballAt(sim, enemy, fastboy, 1.2);
    let blinkTick = -1;
    let blinkEvents: SimEvent[] = [];
    for (let i = 0; i < 60; i++) {
      const chargePrev = fastboy.sosCharge;
      sim.stepWithInputs([CAST_E, IDLE], QS_STEP);
      const evs = sim.drainEvents();
      assert.equal(fastboy.sosChanneling, true, `SOS channel never cancelled (tick ${i})`);
      assert.ok(fastboy.sosCharge > chargePrev, `SOS channel timer kept advancing (tick ${i})`);
      if (quickSteps(evs, 0).length > 0) {
        blinkTick = i;
        blinkEvents = evs;
        break;
      }
    }
    assert.ok(blinkTick >= 0, 'Quick Step triggered while channelling SOS');
    assert.equal(quickSteps(blinkEvents, 0).length, 1);
    assert.equal(ball.quickStepped, true, 'Ball dodged during channel');
    assert.equal(sim.getState().quickStepWaves.length, 1, 'Landing shockwave spawned during channel');
    assert.ok(Math.abs(fastboy.wCooldown - QUICK_STEP_COOLDOWN_SEC) < 1e-9, 'Channel blink applies the configured base CD');
    const channelVolts = voltBalls(sim, 0);
    assert.equal(channelVolts.length, 1, 'Volt Ball spawned during channel');
    assert.equal(channelVolts[0].damage, VOLT_BALL_DAMAGE, 'Channel Volt Ball spawns with base 5 dmg');
    const channelVolt = channelVolts[0];

    let cooldownFrames = 0;
    for (let i = 0; i < 30; i++) {
      if (sim.getState().hitstopTimer <= 0) cooldownFrames++;
      sim.stepWithInputs([CAST_E, IDLE], QS_STEP);
    }
    assert.equal(fastboy.sosChanneling, true, 'Still channelling past min duration');
    assert.ok(fastboy.sosCharge >= SOS_MIN_CHANNEL_SEC, 'Past SOS_MIN_CHANNEL_SEC');
    const elapsed = QUICK_STEP_COOLDOWN_SEC - fastboy.wCooldown;
    assert.ok(Math.abs(elapsed - cooldownFrames * QS_STEP) < 1e-9, 'Channel blink counts down outside hitstop');

    sim.stepWithInputs([IDLE, IDLE], QS_STEP);
    assert.equal(fastboy.sosChanneling, false, 'Channel ended');
    assert.ok(fastboy.speedOfSoundTimer > 0, 'Active SOS started');
    assert.ok(Math.abs(fastboy.wCooldown - QUICK_STEP_SOS_COOLDOWN_SEC) < 1e-9, `Clamped to the active Speed of Sound cooldown (got ${fastboy.wCooldown})`);
    assert.equal(sim.getState().fightersHud[0].wMaxCooldown, QUICK_STEP_SOS_COOLDOWN_SEC, 'HUD wMaxCooldown reflects active SOS');
    assert.equal(channelVolt.damage, VOLT_BALL_DAMAGE, 'In-flight channel Volt Ball keeps 5 dmg');
    report.push('channel persistence + SOS cooldown clamp + in-flight damage kept');
  }

  // 7b. Entering active SOS leaves a shorter cooldown untouched.
  {
    for (const startCd of [0.4, 0]) {
      const { sim, fastboy } = qsRig('witch', 'classic', 0);
      fastboy.ultCooldown = 0;
      for (let i = 0; i < Math.ceil((SOS_MIN_CHANNEL_SEC + 0.1) / QS_STEP); i++) {
        sim.stepWithInputs([CAST_E, IDLE], QS_STEP);
      }
      assert.equal(fastboy.sosChanneling, true);
      fastboy.wCooldown = startCd;
      sim.stepWithInputs([IDLE, IDLE], QS_STEP);
      assert.ok(fastboy.speedOfSoundTimer > 0, 'Entered Active SOS');
      const expected = Math.max(0, startCd - QS_STEP);
      assert.ok(Math.abs(fastboy.wCooldown - expected) < 1e-6, `CD ${startCd}s left untouched (got ${fastboy.wCooldown}, expected ${expected})`);
    }
    report.push('shorter cooldowns untouched');
  }

  // 7c. Volt Ball retains its damage through SOS expiry. The next blink uses base tuning.
  {
    const { sim, fastboy, enemy } = qsRig('witch', 'classic', 0);
    fastboy.speedOfSoundTimer = 2.0;
    fastboy.wCooldown = 0;
    armQuickStep(sim, fastboy);
    ballAt(sim, enemy, fastboy, 1.0);
    const blink = stepToBlink(sim, fastboy, 60);
    assert.ok(Math.abs(fastboy.wCooldown - QUICK_STEP_SOS_COOLDOWN_SEC) < 1e-9, 'Active-SOS blink applies SOS cooldown');
    assert.equal(sim.getState().fightersHud[0].wMaxCooldown, QUICK_STEP_SOS_COOLDOWN_SEC, 'HUD shows SOS cooldown');
    const sosVolts = voltBalls(sim, 0).filter((p) => !blink.idsBefore.has(p.id));
    assert.equal(sosVolts.length, 1, 'One Volt Ball spawned during Active SOS');
    const sosVolt = sosVolts[0];
    assert.equal(sosVolt.damage, VOLT_BALL_SOS_DAMAGE, 'Active-SOS Volt Ball spawns at 2 dmg');

    fastboy.speedOfSoundTimer = QS_STEP * 0.5;
    const enemyHpBefore = enemy.hp;
    stepUntil(sim, 120, () => !sim.getState().projectiles.includes(sosVolt));
    assert.equal(fastboy.speedOfSoundTimer, 0, 'SOS ended while Volt Ball flew');
    assert.equal(enemyHpBefore - enemy.hp, VOLT_BALL_SOS_DAMAGE, 'In-flight Active-SOS Volt Ball still deals 2 dmg after SOS ends');

    stepUntil(sim, Math.ceil((SOS_CRAMP_SEC + 0.5) / QS_STEP), () => fastboy.sosCrampTimer <= 0);
    assert.equal(fastboy.sosCrampTimer, 0);
    assert.equal(fastboy.wCooldown, 0, 'Underlying cooldown finished during cramp');
    armQuickStep(sim, fastboy);
    ballAt(sim, enemy, fastboy, 1.0);
    const postBlink = stepToBlink(sim, fastboy, 60);
    assert.ok(Math.abs(fastboy.wCooldown - QUICK_STEP_COOLDOWN_SEC) < 1e-9, 'Post-cramp blink reverts to base cooldown');
    assert.equal(sim.getState().fightersHud[0].wMaxCooldown, QUICK_STEP_COOLDOWN_SEC, 'HUD reverts to base cooldown');
    const postVolts = voltBalls(sim, 0).filter((p) => !postBlink.idsBefore.has(p.id));
    assert.equal(postVolts.length, 1);
    assert.equal(postVolts[0].damage, VOLT_BALL_DAMAGE, 'Post-cramp Volt Ball reverts to base 5 dmg');
    report.push('SOS and post-cramp cooldowns and Volt Ball damage');
  }

  // 7d. Cramp lockout (Classic & Standard): blocks manual/auto arm & auto-dodge while underlying CD keeps ticking down
  {
    for (const mode of ['classic', 'standard'] as const) {
      const { sim, fastboy, enemy } = qsRig('witch', mode, 0);
      fastboy.speedOfSoundTimer = QS_STEP * 0.5;
      fastboy.quickStepArmed = true;
      sim.stepWithInputs([IDLE, IDLE], QS_STEP);
      assert.equal(fastboy.speedOfSoundTimer, 0);
      assert.ok(fastboy.sosCrampTimer > 0, `${mode}: entered cramp`);
      assert.equal(fastboy.quickStepArmed, false, `${mode}: entering cramp disarms Quick Step`);
      assert.ok(sim.getState().fightersHud[0].sosCrampLeft > 0, `${mode}: HUD exposes sosCrampLeft`);

      fastboy.wCooldown = 0.6;
      for (let i = 0; i < 30; i++) {
        sim.stepWithInputs([mode === 'classic' ? PRESS_W : IDLE, IDLE], QS_STEP);
        assert.equal(fastboy.quickStepArmed, false, `${mode}: cannot arm during cramp (tick ${i})`);
      }
      assert.ok(Math.abs(fastboy.wCooldown - 0.1) < 0.02, `${mode}: underlying CD ticked from 0.6s to ~0.1s during cramp (got ${fastboy.wCooldown})`);

      for (let i = 0; i < 12; i++) {
        sim.stepWithInputs([mode === 'classic' ? PRESS_W : IDLE, IDLE], QS_STEP);
      }
      assert.equal(fastboy.wCooldown, 0, `${mode}: underlying CD finished at 0 during cramp`);
      assert.ok(fastboy.sosCrampTimer > 0.5, `${mode}: still cramped`);
      assert.equal(fastboy.quickStepArmed, false, `${mode}: still blocked at 0 CD during cramp`);

      fastboy.quickStepArmed = true;
      const hpBefore = fastboy.hp;
      const b = ballAt(sim, enemy, fastboy, 1.0);
      const evs = stepUntil(sim, 30, () => !sim.getState().projectiles.includes(b));
      assert.equal(quickSteps(evs, 0).length, 0, `${mode}: Quick Step cannot trigger during cramp`);
      assert.ok(fastboy.hp < hpBefore, `${mode}: ball hits during cramp`);
      fastboy.quickStepArmed = false;

      stepUntil(sim, Math.ceil((SOS_CRAMP_SEC + 0.2) / QS_STEP), () => fastboy.sosCrampTimer <= 0);
      assert.equal(fastboy.sosCrampTimer, 0);
      assert.equal(fastboy.wCooldown, 0, `${mode}: CD ready immediately when cramp ends`);
      if (mode === 'classic') {
        sim.stepWithInputs([IDLE, IDLE], QS_STEP);
        sim.stepWithInputs([PRESS_W, IDLE], QS_STEP);
      } else {
        sim.stepWithInputs([IDLE, IDLE], QS_STEP);
      }
      assert.equal(fastboy.quickStepArmed, true, `${mode}: Quick Step arms immediately once cramp ends`);
    }

    const { sim, fastboy } = qsRig('witch', 'classic', 0);
    stepIdle(sim, 30);
    fastboy.sosCrampTimer = 0.5;
    fastboy.wCooldown = 0;
    fastboy.quickStepArmed = false;
    for (let i = 0; i < 40; i++) {
      const st = sim.getState();
      const world = captureWorld(st, 0, null);
      const obs = buildObservation(st, 0, world);
      for (let k = 0; k < obs.length; k++) assert.ok(Number.isFinite(obs[k]), `Finite obs[${k}] during/after cramp`);
      const hIn = computeHeuristicAiInput(st, 0, QS_STEP, 'sweaty');
      const pIn = computeAiInput(st, 0, QS_STEP, 'sweaty');
      if (fastboy.sosCrampTimer > 0) {
        assert.equal(hIn.w, false, 'Scripted AI does not hold W during cramp');
        assert.equal(pIn.w, false, 'Policy AI does not hold W during cramp');
      }
      sim.stepWithInputs([hIn, IDLE], QS_STEP);
    }
    assert.equal(fastboy.sosCrampTimer, 0, 'Cramp ended');
    assert.equal(fastboy.quickStepArmed, true, 'AI armed Quick Step cleanly after cramp without stalling');
    report.push('cramp lockout (Classic/Auto/AI, CD ticks through)');
  }

  // 7e. Mirror stability (1v1, 1.0x & 0.7x Deathmatch): Active-SOS Fastboy mirror has no runaway same-tick chains
  {
    for (const deathmatch of [false, true] as const) {
      const runMirror = (sim: Sim) => {
        sim.reset(['fastboy', 'fastboy'], 'playing', 'standard');
        if (deathmatch) {
          (sim.getState() as { timeRemaining: number }).timeRemaining = QS_STEP;
          stepIdle(sim, Math.ceil(2.0 / QS_STEP));
        }
        const f0 = sim.getFighterById(0);
        const f1 = sim.getFighterById(1);
        f0.speedOfSoundTimer = 3.0;
        f1.speedOfSoundTimer = 3.0;
        f0.wCooldown = 0;
        f1.wCooldown = 0;
        const bounds = getCourtBounds(sim.getState());
        const lastBlinkTick = [-999, -999];
        const minGapTicks = Math.floor(QUICK_STEP_SOS_COOLDOWN_SEC / QS_STEP) - 1;
        const frames: string[] = [];
        const blinks: [number, number] = [0, 0];
        for (let t = 0; t < 300; t++) {
          const st = sim.getState();
          if (st.status !== 'playing') break;
          // A ball too near to walk out of, now and then: however fast their own shots are, both get to blink
          if (t % 60 === 10) {
            ballAt(sim, f1, f0, 1.2);
            const back = ballAt(sim, f0, f1, 1.2);
            back.z = 2 * f1.z - back.z;
            back.vz = -back.vz;
          }
          const i0 = computeHeuristicAiInput(st, 0, QS_STEP, 'sweaty');
          const i1 = computeHeuristicAiInput(st, 1, QS_STEP, 'sweaty');
          sim.stepWithInputs([i0, i1], QS_STEP);
          const evs = sim.drainEvents();
          for (const team of [0, 1] as const) {
            const steps = quickSteps(evs, team);
            assert.ok(steps.length <= 1, `dm=${deathmatch} team ${team}: at most 1 blink per tick`);
            if (steps.length === 1) {
              assert.ok(t - lastBlinkTick[team] >= minGapTicks, `dm=${deathmatch} team ${team}: respected its CD (${t - lastBlinkTick[team]} ticks)`);
              lastBlinkTick[team] = t;
              blinks[team] += 1;
            }
            const f = sim.getFighterById(team);
            assert.ok(f.x >= bounds.playerMinX - 1e-9 && f.x <= bounds.playerMaxX + 1e-9, `dm=${deathmatch} team ${team}: stayed inside bounds`);
          }
          frames.push(qsDigest(sim, evs));
        }
        return { frames, blinks };
      };
      const a = runMirror(new GameSimulation(['fastboy', 'fastboy'], { deathmatch }));
      const b = runMirror(new GameSimulation(['fastboy', 'fastboy'], { deathmatch }));
      assert.deepEqual(a.frames, b.frames, `Mirror dm=${deathmatch}: deterministic replay`);
      assert.ok(a.blinks[0] > 0 && a.blinks[1] > 0, `Mirror dm=${deathmatch}: both Fastboys blinked (${a.blinks.join(' / ')})`);
    }
    report.push('1v1 mirror stable & deterministic (1.0x & 0.8x DM)');
  }

  return report.join('; ');
}

/**
 * Quick Step 4: determinism and cleanup. AI matches with Quick Step replay bit-identically fresh vs
 * reset (both modes, mirror too) with blinks both ways; snapshots taken armed (a ball inbound) and
 * just after a blink (the dodged ball and the Volt Ball in flight) replay bit-identically on a guest,
 * which blinks the same way; a KO, a time-up or a reset leave nothing armed.
 */
function verifyQuickStepDeterminismAndCleanup(): string {
  const pairs: Array<[string, string]> = [
    ['fastboy', 'skelly_belly'],
    ['witch', 'fastboy'],
    ['fastboy', 'gods_knight'],
    ['fastboy', 'fastboy'],
  ];
  const shared = new GameSimulation(['cat', 'cat']);
  let frames = 0;
  let blinks = 0;
  let volts = 0;
  const ways = new Set<number>();
  for (const mode of ['standard', 'classic'] as GameplayMode[]) {
    for (const pair of pairs) {
      const a = runQuickStepMatch(new GameSimulation(pair), pair, mode, 900);
      const b = runQuickStepMatch(shared, pair, mode, 900);
      assert.equal(a.length, b.length, `${pair.join(' vs ')} (${mode}): same length`);
      for (let i = 0; i < a.length; i++) assert.equal(a[i], b[i], `${pair.join(' vs ')} (${mode}): fresh vs reset drift at frame ${i}`);
      frames += a.length;
      for (const f of a) {
        const d = JSON.parse(f) as { events: SimEvent[] };
        for (const e of d.events) {
          if (e.type === 'quick_step') {
            blinks += 1;
            ways.add(Math.sign(e.toX - e.fromX));
          }
          if (e.type === 'throw' && e.visualType === 'fastboy_volt') volts += 1;
        }
      }
    }
  }
  assert.ok(blinks > 0 && volts === blinks, `Quick Step went off in the replays, a Volt Ball each time (${blinks} blinks, ${volts} Volt Balls)`);
  assert.ok(ways.has(-1) && ways.has(1), 'Blinks both ways in the replays');

  // Snapshots: armed with a ball inbound, and just after a blink -> the guest replays them bit-identically
  const replay = (host: Sim, label: string) => {
    const guest = new GameSimulation(['fastboy', 'witch']);
    guest.reset(['fastboy', 'witch'], 'playing', 'classic');
    guest.applySnapshot(host.exportSnapshot());
    const hf = host.getFighterById(0);
    const gf = guest.getFighterById(0);
    assert.equal(guest.getState().rngState, host.getState().rngState, `${label}: rng`);
    assert.equal(gf.quickStepArmed, hf.quickStepArmed, `${label}: armed state travels`);
    assert.deepEqual(
      guest.getState().projectiles.map((p) => [p.id, p.quickStepped ?? false, p.dodgedBy ?? false]),
      host.getState().projectiles.map((p) => [p.id, p.quickStepped ?? false, p.dodgedBy ?? false]),
      `${label}: dodged balls travel`,
    );
    host.drainEvents();
    guest.drainEvents();
    let steps = 0;
    for (let i = 0; i < 300; i++) {
      const input: [PlayerInput, PlayerInput] = [
        { ...IDLE, moveX: Math.floor(i / 7) % 2 === 0 ? 1 : -1, q: i % 50 === 10 },
        { ...IDLE, moveX: Math.floor(i / 11) % 2 === 0 ? -1 : 1, q: i % 40 === 5 },
      ];
      host.stepWithInputs(input, QS_STEP);
      guest.stepWithInputs(input, QS_STEP);
      const he = host.drainEvents();
      const ge = guest.drainEvents();
      steps += quickSteps(he, 0).length;
      assert.equal(qsDigest(guest, ge), qsDigest(host, he), `${label}: guest drifted from host at step ${i}`);
    }
    return steps;
  };
  const armedSnap = (() => {
    const { sim: host, fastboy, enemy } = qsRig('witch');
    armQuickStep(host, fastboy);
    ballAt(host, enemy, fastboy, 3);
    stepIdle(host, 3);
    assert.equal(fastboy.quickStepArmed, true, 'Snapshot taken armed, ball inbound');
    return replay(host, 'Armed snapshot');
  })();
  assert.ok(armedSnap >= 1, 'The inbound ball set it off on both, the same way');
  (() => {
    const { sim: host, fastboy, enemy } = qsRig('witch');
    const { ball } = setOffQuickStep(host, fastboy, enemy);
    assert.ok(ball.quickStepped && voltBalls(host, 0).length === 1, 'Snapshot taken just after a blink');
    replay(host, 'Post-blink snapshot');
  })();

  // KO, time-up and reset: nothing left armed (HUD included)
  const assertClean = (sim: Sim, label: string) => {
    for (const team of [0, 1] as const) {
      assert.equal(sim.getFighterById(team).quickStepArmed, false, `${label}: not armed`);
      assert.equal(sim.getState().fightersHud[team].quickStepArmed, false, `${label}: HUD armed off`);
    }
  };
  {
    const { sim, fastboy, enemy } = qsRig('witch');
    armQuickStep(sim, fastboy);
    fastboy.hp = 1;
    const shot = ballAt(sim, enemy, fastboy, 0.6);
    shot.unblockableByShield = true;
    stepUntil(sim, 120, () => sim.getState().status !== 'playing');
    assert.equal(sim.getState().status, 'ko', 'KO');
    assertClean(sim, 'KO while armed');
  }
  {
    const { sim, fastboy, enemy } = qsRig('fastboy');
    enemy.wCooldown = 0;
    armQuickStep(sim, fastboy);
    sim.stepWithInputs([IDLE, PRESS_W], QS_STEP);
    assert.equal(enemy.quickStepArmed, true, 'Both armed');
    (sim.getState() as { timeRemaining: number }).timeRemaining = QS_STEP * 2;
    stepUntil(sim, 10, () => sim.getState().status !== 'playing');
    assert.equal(sim.getState().status, 'timeup');
    assertClean(sim, 'Time-up while armed');
  }
  {
    const { sim, fastboy } = qsRig('witch');
    armQuickStep(sim, fastboy);
    sim.reset(['fastboy', 'witch'], 'playing', 'classic');
    assertClean(sim, 'Reset while armed');
    const again = qsRig('witch');
    setOffQuickStep(again.sim, again.fastboy, again.enemy);
    again.sim.reset(['fastboy', 'witch'], 'playing', 'classic');
    assertClean(again.sim, 'Reset after a blink');
    assert.equal(again.sim.getState().projectiles.length, 0, 'Reset: no Volt Ball or dodged ball left');
  }
  return `${pairs.length * 2} AI matchups (${frames} frames, ${blinks} blinks both ways, a Volt Ball each) bit-identical; armed & post-blink snapshots replayed 300 ticks; KO / time-up / reset clean`;
}

/** Retired skill versions keep their tuning and restoration notes outside the live game. */
function verifySkillBankArchive(): string {
  const srcRoot = resolve(process.cwd(), 'src');
  const importsBank = /(?:from\s*|import\s*\(\s*|require\s*\(\s*)['"][^'"]*skillBank(?:\.ts)?['"]/;
  const files = (readdirSync(srcRoot, { recursive: true }) as string[]).filter((f) => /\.(ts|tsx)$/.test(f));
  const importers = files.filter((f) => importsBank.test(readFileSync(resolve(srcRoot, f), 'utf8')));
  assert.deepEqual(importers, [], 'Nothing in src/ imports the Skill Bank');
  const bankSrc = readFileSync(resolve(srcRoot, 'engine/skillBank.ts'), 'utf8');
  assert.doesNotMatch(bankSrc, /^\s*import\s/m, 'The Skill Bank imports nothing: pure data');
  assert.deepEqual(SKILL_BANK, [HOMING_BALL, FARTBOY, VIBRATE, OLD_BONE_WALL, HOMING_MR_EYEBALL, SUMMON_RITUAL, RAMPING_SUNRAY]);
  assert.equal(new Set(SKILL_BANK.map((s) => s.skillId)).size, SKILL_BANK.length, 'Unique ids');
  for (const skill of SKILL_BANK) {
    const warrior = getWarriorDefinition(skill.warriorId);
    assert.equal(skill.slot, skill === SUMMON_RITUAL || skill === RAMPING_SUNRAY ? 'E' : 'W');
    const live = skill.slot === 'E' ? warrior.ultimate?.name : warrior.secondary?.name;
    assert.notEqual(skill.name, live, `${skill.name} is retired, not live`);
    assert.ok(Object.keys(skill.constants).length > 0, `${skill.name} keeps its numbers`);
    for (const [name, value] of Object.entries(skill.constants)) {
      assert.ok(typeof value === 'boolean' || Number.isFinite(value), `${skill.name}: ${name} is a real value`);
    }
    assert.ok(skill.description && skill.blurb && skill.mechanics.length > 0 && skill.restore.length > 0, `${skill.name} keeps its text and restore notes`);
  }
  assert.equal(RAMPING_SUNRAY.definition.cooldownOnEnd, true);
  assert.equal(RAMPING_SUNRAY.definition.toggle, true);
  assert.equal(RAMPING_SUNRAY.constants.SUNRAY_COOLDOWN_SEC, 7);
  assert.equal(RAMPING_SUNRAY.constants.SUNRAY_TICK_DAMAGE, 3);
  assert.equal(RAMPING_SUNRAY.constants.SUNRAY_TICK_DAMAGE_INCREMENT, 1);
  assert.equal(RAMPING_SUNRAY.constants.SUNRAY_TICK_RAMP_STEP, 2);
  assert.equal(OLD_BONE_WALL.name, 'Old Bone Wall');
  assert.equal(OLD_BONE_WALL.warriorId, 'skelly_belly');
  assert.equal(OLD_BONE_WALL.constants.BONE_WALL_MAX_HP, 15, 'Old Bone Wall keeps its last-shipped HP');
  assert.equal(OLD_BONE_WALL.constants.BONE_WALL_COOLDOWN_SEC, 7.0, 'Old Bone Wall keeps its last-shipped cooldown');
  assert.equal(OLD_BONE_WALL.constants.BONE_WALL_HP_BONUS, 3, 'Old Bone Wall keeps its 2v2 HP bonus');
  for (const name of ['FARTBOY_COOLDOWN_SEC', 'FARTBOY_START_HALF_WIDTH', 'FARTBOY_END_HALF_WIDTH', 'FARTBOY_ENEMY_SLOW_MULT', 'FARTBOY_DOT_DPS']) {
    assert.equal(typeof FARTBOY.constants[name], 'number', `Fartboy keeps ${name}`);
  }
  assert.ok(Number(FARTBOY.constants.FARTBOY_END_HALF_WIDTH) > Number(FARTBOY.constants.FARTBOY_START_HALF_WIDTH), 'Fartboy widened as it went');
  assert.equal(FARTBOY.definition.castWhileChanneling, true, 'Castable while channeling');
  assert.ok(FARTBOY.skillEntityTags?.includes('unblockable') && FARTBOY.skillEntityTags.includes('undodgeable'), 'Its bypass tags');
  assert.ok(FARTBOY.mechanics.some((m) => /summon/i.test(m)) && FARTBOY.mechanics.some((m) => /linger/i.test(m)), 'Summon wipe and no-linger rules kept');
  // Vibrate, untouched: its three numbers as it last shipped, its flags, its rules
  assert.deepEqual(
    VIBRATE.constants,
    { VIBRATE_COOLDOWN_SEC: 6.0, VIBRATE_DURATION_SEC: 2.0, VIBRATE_AUTO_TRIGGER_LEAD_SEC: 0.12 },
    'Vibrate keeps exactly its last-shipped numbers',
  );
  assert.equal(VIBRATE.name, 'Vibrate');
  assert.equal(VIBRATE.definition.cooldownOnEnd, true, 'Its cooldown waited for the vibration to end');
  assert.equal(VIBRATE.definition.castWhileChanneling, true, 'Armable while channeling');
  assert.ok(VIBRATE.mechanics.some((m) => /phas/i.test(m)) && VIBRATE.mechanics.some((m) => /God's Hand/.test(m)), 'Phasing and unblockable rules kept');
  assert.ok(VIBRATE.restore.some((r) => /45bfa4cb7440f8120525c1dab89776aad1436c7a/.test(r)), 'Points at its full code');
  return `${SKILL_BANK.map((s) => s.name).join(' & ')} archived (${SKILL_BANK.map((s) => Object.keys(s.constants).length).join(' / ')} constants); imported by none of ${files.length} src files`;
}

/**
 * God's Hand rework verification:
 *  1. E + Q combo across the raise, launch and slam/linger phases in both Classic & Auto, with full damage &
 *     stun landing on schedule, the cooldown running from the cast and E guarded against overlap.
 *  2. E + W reactive Divine Aegis parry immediately during God's Hand without interrupting or delaying the hand.
 *  3. Edge-punch throw (GODS_HAND_THROW_SEC) & linger (GODS_HAND_LINGER_SEC) independence when casting Q/W.
 *  4. True Stun (Auto & Classic): movement lockout (vx=0, directional input ignored), skill lockout (Q/W/E &
 *     Auto-fire Q suppressed), immediate recovery on expiry, and skill-sim CC S/G crediting.
 *  5. AI action masking & observations: GK Q/W unmasked during God's Hand (scripted + policyNet), stunned
 *     targets masked out (Q/W/E=false, moveX=0), and observations expose self & opponent stun state/duration.
 *  6. Deterministic replay & snapshot fidelity (fresh vs reset vs snapshot clone).
 */
function verifyGodsHandRework(): string {
  const DT = SIMULATION_STEP_SEC;
  const PRESS_Q: PlayerInput = { moveX: 0, ult: false, taunt: null, q: true, w: false };
  const PRESS_W_ONLY: PlayerInput = { moveX: 0, ult: false, taunt: null, q: false, w: true };
  const PRESS_E: PlayerInput = { moveX: 0, ult: true, taunt: null, q: false, w: false };
  const FULL_SPAM = (moveX: number): PlayerInput => ({ moveX, ult: true, taunt: null, q: true, w: true });

  const stepLive = (sim: GameSimulation, p0: PlayerInput, p1: PlayerInput): SimEvent[] => {
    const t0 = sim.getState().tick;
    const all: SimEvent[] = [];
    for (let i = 0; i < 12; i++) {
      sim.stepWithInputs([p0, p1], DT);
      all.push(...sim.drainEvents());
      if (sim.getState().tick > t0) break;
    }
    return all;
  };

  const countSwords = (sim: GameSimulation, team: 0 | 1) =>
    sim.getState().projectiles.filter((p) => p.ownerTeam === team && p.isSword).length;

  // ---- 1. E + Q Combo Test (Classic: raise, launch, slam/linger; plus double-E guard) ----
  {
    const phases = [
      { name: 'raise', delayTicks: 3, minAge: 0, maxAge: GODS_HAND_RAISE_SEC },
      { name: 'launch', delayTicks: Math.round(GODS_HAND_RAISE_SEC / DT) + 5, minAge: GODS_HAND_RAISE_SEC, maxAge: GODS_HAND_TELEGRAPH_SEC },
      { name: 'slam_linger', delayTicks: Math.round(GODS_HAND_TELEGRAPH_SEC / DT) + 3, minAge: GODS_HAND_TELEGRAPH_SEC, maxAge: GODS_HAND_TELEGRAPH_SEC + GODS_HAND_LINGER_SEC },
    ] as const;
    const goneTick = Math.round((GODS_HAND_TELEGRAPH_SEC + GODS_HAND_LINGER_SEC) / DT);
    for (const phase of phases) {
      const sim = new GameSimulation(['gods_knight', 'cat']);
      sim.reset(['gods_knight', 'cat'], 'playing', 'classic');
      sim.drainEvents();
      const gk = sim.getFighterById(0);
      const cat = sim.getFighterById(1);
      gk.x = 0;
      cat.x = 0;
      cat.hp = 100;
      gk.ultCooldown = 0;
      gk.qCooldown = 0;
      gk.throwLockout = 0;

      // Tick 1: Cast God's Hand (E)
      stepLive(sim, PRESS_E, IDLE);
      const hand = sim.skillEntities.findActiveByOwnerAndSkill(0, 'gods_hand', true);
      assert.ok(hand, `Classic ${phase.name}: God's Hand spawned`);
      assert.equal(sim.hasCastLock(0), false, `Classic ${phase.name}: no castLock on God's Hand`);
      assert.equal(sim.getState().fightersHud[0].ultActive, true, `Classic ${phase.name}: E marked active`);
      assert.equal(gk.ultCooldown, GODS_HAND_COOLDOWN_SEC, `Classic ${phase.name}: E cooldown starts on the cast`);

      // Tick 2: Verify pressing E again during startup does not overlap a second God's Hand
      const handsBeforeDoubleE = sim.skillEntities.getEntities().filter((e) => e.skillId === 'gods_hand').length;
      stepLive(sim, PRESS_E, IDLE);
      assert.equal(
        sim.skillEntities.getEntities().filter((e) => e.skillId === 'gods_hand').length,
        handsBeforeDoubleE,
        `Classic ${phase.name}: cannot overlap a second God's Hand`,
      );

      let landedAtTick = -1;
      let handDamageTick = -1;
      let swordFiredAge = -1;
      let hpBeforeImpact = cat.hp;
      for (let t = 3; t <= goneTick + 5; t++) {
        const fireQ = t === phase.delayTicks;
        if (fireQ) {
          gk.qCooldown = 0;
          gk.throwLockout = 0;
        }
        const swordsBefore = countSwords(sim, 0);
        const cdBefore: number = gk.ultCooldown;
        const evs = stepLive(sim, fireQ ? PRESS_Q : IDLE, IDLE);
        assert.ok(
          Math.abs(cdBefore - gk.ultCooldown - DT) <= 1e-9,
          `Classic ${phase.name}: cooldown runs on from the cast, never restarted as it lands or fades (tick ${t}: ${gk.ultCooldown.toFixed(3)})`,
        );
        if (fireQ) {
          assert.equal(countSwords(sim, 0), swordsBefore + 1, `Classic ${phase.name}: Q fired during ${phase.name}`);
          swordFiredAge = hand.elapsed;
          assert.ok(
            swordFiredAge >= phase.minAge && swordFiredAge < phase.maxAge,
            `Classic ${phase.name}: Q fired at age=${swordFiredAge.toFixed(3)} within [${phase.minAge}, ${phase.maxAge})`,
          );
        }
        if (evs.some((e) => e.type === 'gods_hand_impact' && e.team === 0)) {
          landedAtTick = t;
          handDamageTick = hpBeforeImpact - cat.hp;
          assert.ok(
            Math.abs(cat.statuses.stunned - GODS_HAND_STUN_SEC) < DT + 1e-5,
            `Classic ${phase.name}: full ${GODS_HAND_STUN_SEC}s stun applied on impact`,
          );
        }
        hpBeforeImpact = cat.hp;
      }
      const expectedLandTick = Math.round(GODS_HAND_TELEGRAPH_SEC / DT);
      assert.equal(landedAtTick, expectedLandTick, `Classic ${phase.name}: God's Hand landed on exact schedule tick ${expectedLandTick}`);
      assert.ok(handDamageTick >= GODS_HAND_DAMAGE, `Classic ${phase.name}: dealt full God's Hand damage (${handDamageTick})`);
      assert.ok(gk.ultCooldown > 0, `Classic ${phase.name}: E guarded by normal cooldown after cast`);
    }
  }

  // ---- 1b. E + Q Combo Test (Auto / Standard mode: auto-fire Q during raise, launch, slam/linger) ----
  {
    const autoOffsets = [
      { name: 'raise', attackTimer: 0.08, minAge: 0, maxAge: GODS_HAND_RAISE_SEC },
      { name: 'launch', attackTimer: GODS_HAND_RAISE_SEC + 0.1, minAge: GODS_HAND_RAISE_SEC, maxAge: GODS_HAND_TELEGRAPH_SEC },
      { name: 'slam_linger', attackTimer: GODS_HAND_TELEGRAPH_SEC + 0.12, minAge: GODS_HAND_TELEGRAPH_SEC, maxAge: GODS_HAND_TELEGRAPH_SEC + GODS_HAND_LINGER_SEC },
    ] as const;
    for (const c of autoOffsets) {
      const sim = new GameSimulation(['gods_knight', 'cat']);
      sim.reset(['gods_knight', 'cat'], 'playing', 'standard');
      sim.drainEvents();
      const gk = sim.getFighterById(0);
      const cat = sim.getFighterById(1);
      gk.x = 0;
      cat.x = 0;
      gk.ultCooldown = 0;
      gk.wCooldown = 99;
      cat.attackTimer = 99;
      cat.wCooldown = 99;
      gk.attackTimer = c.attackTimer;

      stepLive(sim, PRESS_E, IDLE);
      const hand = sim.skillEntities.findActiveByOwnerAndSkill(0, 'gods_hand', true);
      assert.ok(hand, `Auto ${c.name}: God's Hand spawned`);
      let autoSwordAge = -1;
      let landedTick = -1;
      for (let t = 2; t <= 75; t++) {
        const before = countSwords(sim, 0);
        const evs = stepLive(sim, IDLE, IDLE);
        if (autoSwordAge < 0 && countSwords(sim, 0) > before) autoSwordAge = hand.elapsed;
        if (evs.some((e) => e.type === 'gods_hand_impact' && e.team === 0)) {
          landedTick = t;
          assert.ok(Math.abs(cat.statuses.stunned - GODS_HAND_STUN_SEC) < DT + 1e-5, `Auto ${c.name}: full stun applied`);
        }
      }
      assert.ok(
        autoSwordAge >= c.minAge && autoSwordAge < c.maxAge,
        `Auto ${c.name}: Sacred Sword auto-fired during ${c.name} (age=${autoSwordAge.toFixed(3)})`,
      );
      assert.equal(landedTick, Math.round(GODS_HAND_TELEGRAPH_SEC / DT), `Auto ${c.name}: God's Hand landed on exact schedule`);
      assert.ok(cat.hp <= 100 - GODS_HAND_DAMAGE, `Auto ${c.name}: full damage dealt`);
    }
  }

  // ---- 2. E + W Parry Test (Classic & Auto): cast E then immediately raise Divine Aegis to parry incoming shot ----
  for (const mode of ['classic', 'standard'] as const) {
    const sim = new GameSimulation(['gods_knight', 'cat']);
    sim.reset(['gods_knight', 'cat'], 'playing', mode);
    sim.drainEvents();
    const gk = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    gk.x = 0;
    cat.x = 0;
    gk.ultCooldown = 0;
    gk.wCooldown = 0;
    gk.attackTimer = 99;
    cat.attackTimer = 99;
    cat.wCooldown = 99;

    // Incoming enemy projectile heading straight at GK
    const shot = sim.spawnStandardAttack(cat);
    shot.x = 0;
    shot.vx = 0;
    shot.z = gk.z - 2.6;

    // Cast God's Hand (E) on tick 1, then immediately raise Divine Aegis (W) on tick 2 (or auto-W in Standard)
    stepLive(sim, PRESS_E, IDLE);
    const hand = sim.skillEntities.findActiveByOwnerAndSkill(0, 'gods_hand', true);
    assert.ok(hand, `${mode} E+W: God's Hand spawned`);
    if (mode === 'classic') {
      stepLive(sim, PRESS_W_ONLY, IDLE);
    } else {
      stepLive(sim, IDLE, IDLE);
    }
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(0, 'divine_aegis');
    assert.ok(aegis, `${mode} E+W: Divine Aegis raised immediately while God's Hand is active`);

    let parried = false;
    let handLandedTick = -1;
    for (let t = 3; t <= 60; t++) {
      const evs = stepLive(sim, IDLE, IDLE);
      if (evs.some((e) => e.type === 'shield_deflect' && e.team === 0) && shot.ownerTeam === 0) parried = true;
      if (evs.some((e) => e.type === 'gods_hand_impact' && e.team === 0)) {
        handLandedTick = t;
      }
    }
    assert.equal(parried, true, `${mode} E+W: Divine Aegis parried incoming projectile during God's Hand`);
    assert.equal(handLandedTick, Math.round(GODS_HAND_TELEGRAPH_SEC / DT), `${mode} E+W: parry did not cancel or delay God's Hand`);
    assert.equal(gk.hp, gk.maxHp, `${mode} E+W: GK took 0 damage from parried shot`);
    assert.ok(cat.hp <= 100 - GODS_HAND_DAMAGE, `${mode} E+W: God's Hand still dealt full damage`);
    assert.ok(cat.statuses.stunned > 0, `${mode} E+W: God's Hand still applied true stun`);
  }

  // ---- 3. Edge-Punch & Linger Independence: cast Q & W during GODS_HAND_THROW_SEC and GODS_HAND_LINGER_SEC ----
  {
    const sim = new GameSimulation(['gods_knight', 'cat']);
    sim.reset(['gods_knight', 'cat'], 'playing', 'classic');
    sim.drainEvents();
    const gk = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    // (nowhere near that wall himself: the punch goes by where Cat stands)
    gk.x = -1;
    cat.x = GODS_HAND_PUNCH_X;
    gk.ultCooldown = 0;
    gk.qCooldown = 0;
    gk.wCooldown = 0;

    stepLive(sim, PRESS_E, IDLE);
    const hand = sim.skillEntities.findActiveByOwnerAndSkill(0, 'gods_hand', true);
    assert.ok(hand && Number(hand.data.edge) === 1, 'Edge-punch spawned on +X edge');

    let wallSlammed = false;
    let castDuringThrow = false;
    let aegisRaisedDuringThrow = false;
    let castDuringLinger = false;
    let throwPeakTimer = 0;
    for (let t = 2; t <= 100; t++) {
      let input0: PlayerInput = IDLE;
      if (cat.knockbackTimer > throwPeakTimer) throwPeakTimer = cat.knockbackTimer;
      if (cat.knockbackTimer > 0 && !castDuringThrow) {
        // Cast Q and W right in the middle of the edge-punch throw
        gk.qCooldown = 0;
        gk.throwLockout = 0;
        gk.wCooldown = 0;
        input0 = { moveX: 0, ult: false, taunt: null, q: true, w: true };
        castDuringThrow = true;
      } else if (hand.state === 'fading' && cat.knockbackTimer <= 0 && hand.elapsed < GODS_HAND_TELEGRAPH_SEC + GODS_HAND_LINGER_SEC - 0.05 && !castDuringLinger) {
        gk.qCooldown = 0;
        gk.throwLockout = 0;
        input0 = PRESS_Q;
        castDuringLinger = true;
      }
      const evs = stepLive(sim, input0, IDLE);
      if (castDuringThrow && !aegisRaisedDuringThrow && sim.skillEntities.findActiveByOwnerAndSkill(0, 'divine_aegis') !== undefined) {
        aegisRaisedDuringThrow = true;
      }
      if (evs.some((e) => e.type === 'wall_slam' && e.team === 1)) wallSlammed = true;
    }
    assert.ok(
      Math.abs(throwPeakTimer - GODS_HAND_THROW_SEC) <= DT + 1e-5,
      `Edge-punch throw timer matches GODS_HAND_THROW_SEC (${throwPeakTimer.toFixed(3)} vs ${GODS_HAND_THROW_SEC})`,
    );
    assert.equal(castDuringThrow, true, 'Cast Q+W during edge-punch throw');
    assert.equal(castDuringLinger, true, 'Cast Q during linger');
    assert.equal(wallSlammed, true, 'Wall slam resolved cleanly without being skipped');
    assert.ok(countSwords(sim, 0) >= 2 || gk.projectilesThrown >= 2, 'Both Q casts during throw & linger fired');
    assert.equal(aegisRaisedDuringThrow, true, 'W Divine Aegis raised during throw');
    assert.ok(
      cat.hp <= 100 - (GODS_HAND_DAMAGE + GODS_HAND_WALL_DAMAGE),
      `Enemy took at least ${GODS_HAND_DAMAGE + GODS_HAND_WALL_DAMAGE} (impact + wall slam), hp=${cat.hp}`,
    );
    assert.equal(
      sim.skillEntities.findActiveByOwnerAndSkill(0, 'gods_hand', true),
      undefined,
      'Gods Hand expired cleanly after linger',
    );
    assert.ok(cat.x < -GODS_HAND_EDGE_X, `Enemy was hurled to the opposite wall (x=${cat.x.toFixed(2)})`);
  }

  // ---- 4. True Stun Tests (Auto & Classic): movement lockout, Q/W/E lockout, immediate recovery, CC S/G ----
  for (const mode of ['classic', 'standard'] as const) {
    const sim = new GameSimulation(['gods_knight', 'cat']);
    sim.reset(['gods_knight', 'cat'], 'playing', mode);
    sim.drainEvents();
    const gk = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    gk.x = 0;
    cat.x = 0;
    gk.ultCooldown = 0;
    gk.attackTimer = 99;
    gk.wCooldown = 99;
    cat.qCooldown = 0;
    cat.wCooldown = 0;
    cat.ultCooldown = 0;
    cat.attackTimer = 0.01;

    // Land God's Hand on Cat
    stepLive(sim, PRESS_E, IDLE);
    let landed = false;
    for (let t = 0; t < Math.round(GODS_HAND_TELEGRAPH_SEC / DT) + 10 && !landed; t++) {
      const evs = stepLive(sim, IDLE, IDLE);
      if (evs.some((e) => e.type === 'gods_hand_impact' && e.team === 0)) landed = true;
    }
    assert.equal(landed, true, `${mode} stun: God's Hand landed`);
    assert.ok(Math.abs(cat.statuses.stunned - GODS_HAND_STUN_SEC) < 1e-6, `${mode} stun: exact ${GODS_HAND_STUN_SEC}s stun`);
    assert.equal(cat.statuses.slowed, 0, `${mode} stun: no super-slow debuff applied`);
    assert.equal(sim.getState().fightersHud[1].stunned, true, `${mode} stun: HUD stunned=true`);
    assert.equal(sim.getState().fightersHud[1].slowed, false, `${mode} stun: HUD slowed=false`);
    assert.equal(currentMoveSpeed(cat), 0, `${mode} stun: currentMoveSpeed === 0`);

    const stunnedX = cat.x;
    const projBefore = cat.projectilesThrown;
    const specialsBefore = cat.specialsUsed;
    const stunTicks = Math.round(GODS_HAND_STUN_SEC / DT);

    // For all ticks strictly inside the stun duration (1..stunTicks-1), hammer moveX + Q + W + E
    for (let t = 1; t < stunTicks; t++) {
      const dir = t < stunTicks / 2 ? 1 : -1;
      stepLive(sim, IDLE, FULL_SPAM(dir));
      assert.equal(cat.x, stunnedX, `${mode} stun tick ${t}: stunned enemy must not move`);
      assert.equal(cat.vx, 0, `${mode} stun tick ${t}: stunned enemy vx must be 0`);
      assert.equal(cat.projectilesThrown, projBefore, `${mode} stun tick ${t}: Q/W projectiles locked (Auto & Classic)`);
      assert.equal(cat.specialsUsed, specialsBefore, `${mode} stun tick ${t}: specials/E locked`);
      assert.equal(cat.jumpTimer, 0, `${mode} stun tick ${t}: E leap locked`);
      assert.ok(cat.statuses.stunned > 0, `${mode} stun tick ${t}: still stunned`);
    }

    // Exact expiry tick: stun clears and movement + skills immediately restore!
    stepLive(sim, IDLE, FULL_SPAM(1));
    assert.equal(cat.statuses.stunned, 0, `${mode} stun: stun expired cleanly at tick ${stunTicks}`);
    assert.equal(sim.getState().fightersHud[1].stunned, false, `${mode} stun: HUD stunned=false immediately on expiry`);
    assert.ok(cat.x > stunnedX + 0.05, `${mode} stun: movement restored immediately on expiry (x=${cat.x.toFixed(3)})`);
    assert.ok(Math.abs(cat.vx - FIGHTER_MOVE_SPEED) < 1e-6, `${mode} stun: full move speed restored immediately`);
    assert.ok(
      cat.projectilesThrown > projBefore && cat.jumpTimer > 0,
      `${mode} stun: Q and E casting restored immediately on expiry`,
    );
  }

  // ---- 4b. CC S/G Telemetry Check (mirrors scripts/skill-sim.ts resolveGodsHand -> stun hook) ----
  {
    const proto = GameSimulation.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
    const origResolve = proto.resolveGodsHand;
    const origStun = proto.stun;
    let inGodsHand = false;
    let creditedCc = 0;
    proto.resolveGodsHand = function (this: GameSimulation, ...args: unknown[]) {
      inGodsHand = true;
      try {
        return origResolve.apply(this, args);
      } finally {
        inGodsHand = false;
      }
    };
    proto.stun = function (this: GameSimulation, target: unknown, durationSec: unknown, ...rest: unknown[]) {
      if (inGodsHand) creditedCc += Number(durationSec);
      return origStun.call(this, target, durationSec, ...rest);
    };
    try {
      const sim = new GameSimulation(['gods_knight', 'cat']);
      sim.reset(['gods_knight', 'cat'], 'playing', 'standard');
      const gk = sim.getFighterById(0);
      const cat = sim.getFighterById(1);
      gk.x = 0;
      cat.x = 0;
      gk.ultCooldown = 0;
      stepLive(sim, PRESS_E, IDLE);
      for (let t = 0; t < Math.round(GODS_HAND_TELEGRAPH_SEC / DT) + 10; t++) stepLive(sim, IDLE, IDLE);
      assert.equal(creditedCc, GODS_HAND_STUN_SEC, `skill-sim CC telemetry credits ${GODS_HAND_STUN_SEC}s for God's Hand stun`);
    } finally {
      proto.resolveGodsHand = origResolve;
      proto.stun = origStun;
    }
  }

  // ---- 5. AI Action Masking & Observations Verification ----
  {
    const sim = new GameSimulation(['gods_knight', 'cat']);
    sim.reset(['gods_knight', 'cat'], 'playing', 'classic');
    sim.drainEvents();
    const gk = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    gk.x = 0;
    cat.x = 0;
    // Advance past opening tick > 24
    for (let t = 0; t < 30; t++) stepLive(sim, IDLE, IDLE);
    gk.ultCooldown = 0;
    gk.qCooldown = 0;
    gk.wCooldown = 0;
    gk.throwLockout = 0;

    // 5a. Observations before stun: all stun features 0
    const worldPre0 = captureWorld(sim.getState(), 0, null);
    const obsPre0 = buildObservation(sim.getState(), 0, worldPre0);
    const worldPre1 = captureWorld(sim.getState(), 1, null);
    const obsPre1 = buildObservation(sim.getState(), 1, worldPre1);
    assert.equal(obsPre0[OBS_SELF_STUNNED], 0, 'Pre-stun: GK self stunned obs = 0');
    assert.equal(obsPre0[OBS_ENEMY_STUNNED], 0, 'Pre-stun: GK enemy stunned obs = 0');
    assert.equal(obsPre1[OBS_SELF_STUNNED], 0, 'Pre-stun: Cat self stunned obs = 0');
    assert.equal(obsPre1[OBS_ENEMY_STUNNED], 0, 'Pre-stun: Cat enemy stunned obs = 0');

    // 5b. GK casts God's Hand; during startup (0.05s), Q and W must NOT be masked out for scripted AI or policyNet!
    stepLive(sim, PRESS_E, IDLE);
    stepLive(sim, IDLE, IDLE);
    assert.ok(sim.skillEntities.findActiveByOwnerAndSkill(0, 'gods_hand'), "GK has active God's Hand");
    assert.equal(sim.hasCastLock(0), false, 'GK has no castLock during God\'s Hand');

    // Incoming blockable shot (already in flight past sweaty's 0.05s noticeDelay) so scripted GK AI wants W,
    // and aligned enemy so it wants Q
    const incoming = sim.spawnStandardAttack(cat);
    incoming.x = 0;
    incoming.vx = 0;
    incoming.z = gk.z - 2.2;
    incoming.age = 0.25;
    const teacherInput = computeTeacherAiInput(sim.getState(), 0);
    const heuristicInput = computeHeuristicAiInput(sim.getState(), 0, DT, 'sweaty');
    assert.equal(teacherInput.q, true, "Teacher GK AI casts Q freely while God's Hand is active");
    assert.equal(teacherInput.w, true, "Teacher GK AI raises W (Divine Aegis) freely while God's Hand is active");
    assert.equal(heuristicInput.q, true, "Scripted GK AI casts Q freely while God's Hand is active");
    assert.equal(heuristicInput.w, true, "Scripted GK AI raises W freely while God's Hand is active");

    // Build a deterministic dummy PolicyNet whose biases always want move=+1, E=true, Q=true, W=true
    const flat = new Float32Array(policyParameterCount(OBS_SIZE, POLICY_HIDDEN, POLICY_OUTPUTS));
    const dummyNet = netFromFlat(flat, OBS_SIZE, POLICY_HIDDEN, POLICY_OUTPUTS, true);
    dummyNet.b2[MOVE_BINS.length - 1] = 10;
    dummyNet.b2[OUT_ULT] = 10;
    dummyNet.b2[OUT_Q] = 10;
    dummyNet.b2[OUT_W] = 10;

    const gkPolicyInput = runPolicy(sim.getState(), 0, dummyNet, null);
    assert.equal(gkPolicyInput.q, true, "PolicyNet GK Q is NOT masked out while God's Hand is active");
    assert.equal(gkPolicyInput.w, true, "PolicyNet GK W is NOT masked out while God's Hand is active");

    // 5c. Stunned target observations & full Q/W/E/moveX masking across Auto & Classic (scripted + policyNet)
    sim.stun(cat, GODS_HAND_STUN_SEC, cat.x, cat.z);
    for (const frac of [1, 0.5] as const) {
      cat.statuses.stunned = GODS_HAND_STUN_SEC * frac;
      const w0 = captureWorld(sim.getState(), 0, null);
      const o0 = buildObservation(sim.getState(), 0, w0);
      const w1 = captureWorld(sim.getState(), 1, null);
      const o1 = buildObservation(sim.getState(), 1, w1);
      assert.equal(o0[OBS_ENEMY_STUNNED], 1, `Stun frac=${frac}: GK observes enemy stunned=1`);
      assert.ok(Math.abs(o0[OBS_ENEMY_STUN_REM] - frac) < 1e-6, `Stun frac=${frac}: GK observes enemy stun rem=${frac}`);
      assert.equal(o1[OBS_SELF_STUNNED], 1, `Stun frac=${frac}: Cat observes self stunned=1`);
      assert.ok(Math.abs(o1[OBS_SELF_STUN_REM] - frac) < 1e-6, `Stun frac=${frac}: Cat observes self stun rem=${frac}`);
    }

    for (const mode of ['classic', 'standard'] as const) {
      const mSim = new GameSimulation(['gods_knight', 'cat']);
      mSim.reset(['gods_knight', 'cat'], 'playing', mode);
      const mCat = mSim.getFighterById(1);
      for (let t = 0; t < 30; t++) stepLive(mSim, IDLE, IDLE);
      mCat.qCooldown = 0;
      mCat.wCooldown = 0;
      mCat.ultCooldown = 0;
      mSim.stun(mCat, 1.5, mCat.x, mCat.z);

      for (const [label, inp] of [
        ['teacher', computeTeacherAiInput(mSim.getState(), 1)],
        ['heuristic', computeHeuristicAiInput(mSim.getState(), 1, DT, 'sweaty')],
        ['computeAiInput', computeAiInput(mSim.getState(), 1, DT, 'perfect')],
        ['policyNet', runPolicy(mSim.getState(), 1, dummyNet, null)],
      ] as const) {
        assert.equal(inp.moveX, 0, `${mode} ${label}: stunned target moveX masked to 0`);
        assert.equal(inp.ult, false, `${mode} ${label}: stunned target E masked out`);
        assert.equal(inp.q, false, `${mode} ${label}: stunned target Q masked out`);
        assert.equal(inp.w, false, `${mode} ${label}: stunned target W masked out`);
      }

      // Clear stun: policyNet immediately unmasks actions
      mCat.statuses.stunned = 0;
      const unmasked = runPolicy(mSim.getState(), 1, dummyNet, null);
      assert.equal(unmasked.ult, true, `${mode} policyNet: E unmasked immediately after stun`);
      if (mode === 'classic') {
        assert.equal(unmasked.q, true, 'classic policyNet: Q unmasked immediately after stun');
        assert.equal(unmasked.w, true, 'classic policyNet: W unmasked immediately after stun');
      }
      assert.ok(unmasked.moveX > 0, `${mode} policyNet: moveX unmasked immediately after stun`);
    }
  }

  // ---- 6. Deterministic Replay & Snapshot Fidelity ----
  {
    const runScript = (sim: GameSimulation, fromTick = 0, totalTicks = 240): { hash: string; rng: number } => {
      const h = createHash('sha1');
      for (let t = fromTick; t < totalTicks; t++) {
        const p0: PlayerInput = {
          moveX: t < 100 ? 0 : t < 160 ? 1 : -0.5,
          ult: t === 5 || t === 145,
          q: t === 8 || t === 25 || t === 165,
          w: t === 7 || t === 168,
          taunt: null,
        };
        const p1: PlayerInput = {
          moveX: t < 40 ? 0 : Math.sin(t / 20),
          ult: t === 60 || t === 180,
          q: t % 12 === 0,
          w: t % 25 === 0,
          taunt: null,
        };
        sim.stepWithInputs([p0, p1], DT);
        const evs = sim.drainEvents();
        h.update(JSON.stringify([sim.exportSnapshot(), evs]));
      }
      return { hash: h.digest('hex'), rng: sim.getState().rngState };
    };

    const fresh = new GameSimulation(['gods_knight', 'cat'], { seed: 42 });
    fresh.reset(['gods_knight', 'cat'], 'playing', 'classic');
    const rFresh = runScript(fresh);

    fresh.reset(['gods_knight', 'cat'], 'playing', 'classic');
    const rReset = runScript(fresh);
    assert.equal(rReset.hash, rFresh.hash, "God's Hand rework: fresh vs reset bit-identical");
    assert.equal(rReset.rng, rFresh.rng, "God's Hand rework: rngState bit-identical");

    // Snapshot clone mid-God's-Hand (after E+Q+W) replays identically
    const hostHand = new GameSimulation(['gods_knight', 'cat'], { seed: 42 });
    hostHand.reset(['gods_knight', 'cat'], 'playing', 'classic');
    runScript(hostHand, 0, 20);
    assert.ok(hostHand.skillEntities.findActiveByOwnerAndSkill(0, 'gods_hand', true), 'Snapshot #1 taken mid-God\'s-Hand');
    const guestHand = new GameSimulation(['gods_knight', 'cat'], { seed: 999 });
    guestHand.reset(['gods_knight', 'cat'], 'playing', 'classic');
    guestHand.applySnapshot(hostHand.exportSnapshot());
    assert.deepEqual(runScript(guestHand, 20, 240), runScript(hostHand, 20, 240), 'Mid-God\'s-Hand snapshot replay bit-identical');

    // Snapshot clone mid-stun replays identically
    const hostStun = new GameSimulation(['gods_knight', 'cat'], { seed: 42 });
    hostStun.reset(['gods_knight', 'cat'], 'playing', 'classic');
    runScript(hostStun, 0, 50);
    assert.ok(hostStun.getFighterById(1).statuses.stunned > 0, 'Snapshot #2 taken mid-stun');
    const guestStun = new GameSimulation(['gods_knight', 'cat'], { seed: 999 });
    guestStun.reset(['gods_knight', 'cat'], 'playing', 'classic');
    guestStun.applySnapshot(hostStun.exportSnapshot());
    assert.deepEqual(runScript(guestStun, 50, 240), runScript(hostStun, 50, 240), 'Mid-stun snapshot replay bit-identical');
  }

  return "E+Q (Auto & Classic, raise/launch/linger), E+W parry, edge-punch+linger, true stun (move+skill lock+recovery+CC), AI masking+obs, replays verified";
}

/**
 * God's Hand locks onto the enemy on the cast (1v1; a 2v2's closest one: scripts/verify-team-play.ts):
 *  1. For either side, in both modes and wherever God's Knight stands, it comes down where the enemy stands at t = 0
 *     (standing or on the move) and never moves again: not after him as he walks off, nor with God's Knight, who
 *     runs at full speed and casts Q / W meanwhile. Whoever stays is hit, whoever walked out from under it is not.
 *  2. The edge punch goes by the locked spot alone: from GODS_HAND_EDGE_X out it is the punch at that wall, to both
 *     sides, short of it the slam, whichever zone God's Knight stands in and wherever the enemy goes from there.
 *  3. It lands GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC after the cast and lingers GODS_HAND_LINGER_SEC; its
 *     cooldown runs from the cast, hit or miss, so E is back exactly GODS_HAND_COOLDOWN_SEC after it. So it does
 *     for a hand cut short as the other God's Knight's lands on its caster first. The old cast window is gone from
 *     the source, with its state.
 *  4. Same seed and inputs, same match; a snapshot taken mid-fall plays on the same.
 */
function verifyGodsHandCastLock(): string {
  const DT = SIMULATION_STEP_SEC;
  const E: PlayerInput = { ...IDLE, ult: true };
  const walk = (moveX: number, over: Partial<PlayerInput> = {}): PlayerInput => ({ ...IDLE, moveX, ...over });
  const landTick = Math.round((GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC) / DT);
  assert.equal(landTick, Math.round(GODS_HAND_TELEGRAPH_SEC / DT), 'The tell is the raise and the fall, nothing else');
  const lingerTicks = Math.round(GODS_HAND_LINGER_SEC / DT);
  const cooldownTicks = Math.round(GODS_HAND_COOLDOWN_SEC / DT);
  const handsOf = (sim: GameSimulation) => sim.getState().skillEntities.filter((e) => e.skillId === 'gods_hand');

  /** God's Knight (side `team`, at `gkX`) against a Cat at `foeX`, their own throws and shields quiet */
  const rig = (team: 0 | 1, mode: 'classic' | 'standard', gkX: number, foeX: number) => {
    const lineup: [string, string] = team === 0 ? ['gods_knight', 'cat'] : ['cat', 'gods_knight'];
    const sim = new GameSimulation(lineup, { seed: 7 });
    sim.reset(lineup, 'playing', mode);
    sim.drainEvents();
    const gk = sim.getFighterById(team);
    const foe = sim.getFighterById(team === 0 ? 1 : 0);
    gk.x = gkX;
    foe.x = foeX;
    gk.ultCooldown = 0;
    for (const f of [gk, foe]) f.attackTimer = f.wCooldown = 99;
    /** One live tick (a hit's freeze stepped through) */
    const live = (gkInput: PlayerInput, foeInput: PlayerInput): SimEvent[] => {
      const t0 = sim.getState().tick;
      const events: SimEvent[] = [];
      for (let k = 0; k < 40 && sim.getState().tick === t0; k++) {
        sim.stepWithInputs(team === 0 ? [gkInput, foeInput] : [foeInput, gkInput], DT);
        events.push(...sim.drainEvents());
      }
      return events;
    };
    return { sim, gk, foe, live };
  };

  /** One cast, followed until its fist is gone; tick 1 is the cast's own */
  const cast = (opts: {
    team?: 0 | 1;
    mode?: 'classic' | 'standard';
    gkX: number;
    foeX: number;
    foeInput?: (at: number) => PlayerInput;
    gkInput?: (at: number) => PlayerInput;
  }) => {
    const { sim, gk, foe, live } = rig(opts.team ?? 0, opts.mode ?? 'classic', opts.gkX, opts.foeX);
    const foeInput = opts.foeInput ?? (() => IDLE);
    live(E, foeInput(1));
    const hand = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'gods_hand', true);
    assert.ok(hand, "God's Hand cast");
    const lock = { x: hand.position.x, z: hand.position.z, edge: Number(hand.data.edge) };
    const stoodAt = { x: foe.x, z: foe.z };
    const cooldown = [gk.ultCooldown];
    const gkWay = [gk.x];
    let landAt = 0;
    let goneAt = 0;
    let hit = false;
    let foeAtLanding = foe.x;
    for (let at = 2; at <= landTick + lingerTicks + 10; at++) {
      const events = live(opts.gkInput?.(at) ?? IDLE, foeInput(at));
      cooldown.push(gk.ultCooldown);
      gkWay.push(gk.x);
      const impact = events.find((e) => e.type === 'gods_hand_impact');
      if (impact && impact.type === 'gods_hand_impact') {
        assert.equal(landAt, 0, 'It lands once');
        landAt = at;
        hit = impact.hit;
        foeAtLanding = foe.x;
      }
      if (sim.skillEntities.getEntities().some((e) => e.id === hand.id)) {
        assert.equal(hand.position.x, lock.x, `Never moves across (tick ${at})`);
        assert.equal(hand.position.z, lock.z, `Never moves in depth (tick ${at})`);
        assert.equal(Number(hand.data.edge), lock.edge, `Nor turns from a slam into a punch (tick ${at})`);
      } else if (goneAt === 0) goneAt = at;
      assert.equal(sim.hasCastLock(gk.id), false, 'No cast lock');
    }
    return { sim, gk, foe, hand, lock, stoodAt, cooldown, gkWay, landAt, goneAt, hit, foeAtLanding };
  };

  // ---- 1. Locked where he stands at t = 0, wherever God's Knight is, and never following ----
  let locks = 0;
  for (const team of [0, 1] as const) {
    for (const mode of ['classic', 'standard'] as const) {
      for (const [gkX, foeX] of [[0, 0], [-3.5, 1.3], [3.5, -0.9], [1, -2.6], [-2, 2.6]] as const) {
        const label = `${mode}, team ${team}, God's Knight at ${gkX}, enemy at ${foeX}`;
        const stays = cast({ team, mode, gkX, foeX });
        assert.deepEqual(stays.lock, { x: foeX, z: stays.stoodAt.z, edge: 0 }, `${label}: right on the enemy`);
        assert.equal(stays.hit, true, `${label}: he stayed, so it hits him`);
        assert.ok(stays.foe.hp <= stays.foe.maxHp - GODS_HAND_DAMAGE);

        // He walks off to the roomier side from the cast's own tick on, God's Knight running and casting Q / W
        const away = foeX > 0 ? -1 : 1;
        const leaves = cast({
          team,
          mode,
          gkX,
          foeX,
          foeInput: () => walk(away),
          gkInput: (at) => walk(gkX > 0 ? -1 : 1, { q: at === 6, w: at === 9 }),
        });
        assert.equal(leaves.lock.x, leaves.stoodAt.x, `${label}: on the move, it is still where he is on the cast`);
        assert.ok(Math.abs(leaves.lock.x - foeX) <= FIGHTER_MOVE_SPEED * DT + 1e-9, `${label}: at t = 0, not where he is heading`);
        assert.ok(Math.abs(leaves.foeAtLanding - leaves.lock.x) > GODS_HAND_RADIUS + leaves.foe.radius, `${label}: he is out from under it`);
        assert.equal(leaves.hit, false, `${label}: he walked out, so it misses him`);
        assert.equal(leaves.foe.statuses.stunned, 0, `${label}: no stun`);
        for (let k = 1; k < 10; k++) {
          const step = Math.abs(leaves.gkWay[k] - leaves.gkWay[k - 1]);
          assert.ok(Math.abs(step - FIGHTER_MOVE_SPEED * DT) < 1e-9, `${label}: God's Knight runs at full speed meanwhile (${step})`);
        }
        locks += 2;
      }
    }
  }

  // ---- 2. The edge punch: by the locked spot alone, on both sides ----
  for (const side of [-1, 1] as const) {
    for (const gkX of [-3.5, 0, 3.5]) {
      for (const [foeX, edge] of [
        [side * (GODS_HAND_EDGE_X - 0.01), 0],
        [side * GODS_HAND_EDGE_X, side],
        [side * 3.6, side],
      ] as const) {
        const label = `Enemy at ${foeX}, God's Knight at ${gkX}`;
        const play = cast({ gkX, foeX });
        assert.equal(play.lock.edge, edge, `${label}: ${edge === 0 ? 'the slam' : 'the punch at that wall'}`);
        assert.equal(play.lock.x, edge === 0 ? foeX : side * GODS_HAND_PUNCH_X, `${label}: where it strikes`);
        assert.equal(play.hit, true, `${label}: he stayed, hit`);
        const wall = edge === 0 ? 0 : GODS_HAND_WALL_DAMAGE;
        assert.equal(play.foe.maxHp - play.foe.hp, GODS_HAND_DAMAGE + wall, `${label}: ${edge === 0 ? 'no' : 'the'} wall slam`);
      }
    }
    // Off the wall in time: missed, however the punch was locked. Into the zone after the cast: still the slam
    const out = cast({ gkX: 0, foeX: side * 3.2, foeInput: () => walk(-side) });
    assert.equal(out.lock.edge, side);
    assert.ok(Math.abs(out.foeAtLanding - out.lock.x) > GODS_HAND_PUNCH_HALF_WIDTH + out.foe.radius);
    assert.equal(out.hit, false, 'Off the wall in time: the punch misses');
    const into = cast({ gkX: 0, foeX: side * 1.2, foeInput: (at) => walk(at < 20 ? side : 0) });
    assert.ok(Math.abs(into.foeAtLanding) >= GODS_HAND_EDGE_X, 'He walked into the edge zone after the cast');
    assert.equal(into.lock.edge, 0, 'It is still the slam he was locked with');
  }

  // ---- 3. Timing: the tell, the linger, and the cooldown from the cast ----
  for (const mode of ['classic', 'standard'] as const) {
    for (const stays of [true, false]) {
      const label = `${mode}, ${stays ? 'a hit' : 'a miss'}`;
      const foeInput = () => (stays ? IDLE : walk(1));
      const play = cast({ mode, gkX: -2, foeX: 0, foeInput });
      assert.equal(play.hit, stays, label);
      assert.equal(play.landAt, landTick, `${label}: lands GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC after the cast`);
      assert.equal(play.goneAt - play.landAt, lingerTicks, `${label}: the fist stays GODS_HAND_LINGER_SEC`);
      assert.equal(play.cooldown[0], GODS_HAND_COOLDOWN_SEC, `${label}: the cooldown starts with the cast`);
      for (let k = 1; k < play.cooldown.length; k++) {
        assert.ok(
          Math.abs(play.cooldown[k] - (GODS_HAND_COOLDOWN_SEC - k * DT)) < 1e-6,
          `${label}: and just runs down, through the landing and the linger (tick ${k + 1})`,
        );
      }
      // E held down all along casts again the moment the cooldown is over, never sooner (a tick of rounding
      // aside: every cooldown in the game counts down in steps of 1/60 s)
      const { sim, live } = rig(0, mode, -2, 0);
      live(E, foeInput());
      let again = 0;
      for (let at = 2; at <= cooldownTicks + 10 && again === 0; at++) {
        if (live(E, at < 60 ? foeInput() : IDLE).some((e) => e.type === 'gods_hand_start')) again = at;
      }
      assert.ok(again - 1 === cooldownTicks || again - 1 === cooldownTicks + 1, `${label}: E is back ${GODS_HAND_COOLDOWN_SEC}s after the cast (${again - 1} ticks)`);
      assert.equal(handsOf(sim).length, 1, `${label}: the first fist long gone`);
    }
    // Cut short: God's Knight against himself, the second hand cast while the first is still on its way
    const duel = new GameSimulation(['gods_knight', 'gods_knight'], { seed: 7 });
    duel.reset(['gods_knight', 'gods_knight'], 'playing', mode);
    const [first, second] = [duel.getFighterById(0), duel.getFighterById(1)];
    for (const f of [first, second]) {
      f.attackTimer = f.wCooldown = 99;
      f.ultCooldown = 0;
    }
    const later = Math.floor(landTick / 2);
    for (let at = 1; at < landTick; at++) duel.stepWithInputs([at === 1 ? E : IDLE, at === later ? E : IDLE], DT);
    assert.equal(handsOf(duel).length, 2, `${mode}: both on their way`);
    duel.stepWithInputs([IDLE, IDLE], DT);
    assert.ok(second.statuses.stunned > 0, `${mode}: the first one lands on the second one's caster`);
    assert.deepEqual(handsOf(duel).filter((e) => e.state !== 'expired').map((e) => e.ownerId), [0], `${mode}: his own hand is cut short`);
    assert.ok(
      Math.abs(second.ultCooldown - (GODS_HAND_COOLDOWN_SEC - (landTick - later) * DT)) < 1e-6,
      `${mode}: its cooldown still runs from its cast (${second.ultCooldown})`,
    );
    for (let k = 0; k < 2 * landTick; k++) duel.stepWithInputs([IDLE, IDLE], DT);
    assert.equal(first.hp, first.maxHp, `${mode}: and it never lands`);
  }
  // Nothing is left of the old cast window
  const root = resolve(process.cwd(), 'src');
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));
  assert.ok(files.length > 50, 'Sources found');
  for (const file of files) {
    assert.ok(!/\bGODS_HAND_CAST_SEC\b/.test(readFileSync(resolve(root, file), 'utf8')), `${file} still speaks of the old cast window`);
  }
  const skill = /export const GODS_HAND_SKILL[\s\S]*?\n\};/.exec(stripComments(readFileSync(resolve(root, 'engine/skills/pass1Skills.ts'), 'utf8')));
  assert.ok(skill, 'The skill found');
  assert.ok(!/cooldown/i.test(skill[0]), 'The fist knows nothing of the cooldown: the cast alone starts it');

  // ---- 4. Replays ----
  const script = (sim: GameSimulation, from: number, to: number): string => {
    const h = createHash('sha1');
    for (let t = from; t < to; t++) {
      const gkInput = walk(Math.sin(t / 17), { ult: t % 40 === 5, q: t % 30 === 8, w: t % 90 === 20 });
      sim.stepWithInputs([gkInput, walk(Math.cos(t / 23), { q: t % 14 === 0, w: t % 33 === 0, ult: t % 200 === 60 })], DT);
      h.update(JSON.stringify([sim.exportSnapshot(), sim.drainEvents()]));
    }
    return h.digest('hex');
  };
  const match = (seed: number) => {
    const sim = new GameSimulation(['gods_knight', 'cat'], { seed });
    sim.reset(['gods_knight', 'cat'], 'playing', 'classic');
    return sim;
  };
  const [a, b] = [match(11), match(11)];
  assert.equal(script(a, 0, 900), script(b, 0, 900), 'Same seed, same inputs, same match');
  assert.equal(a.getState().rngState, b.getState().rngState, 'and the same seeded draws');
  const host = match(11);
  script(host, 0, 30);
  assert.equal(handsOf(host).length, 1, 'Snapshot taken mid-fall');
  const guest = match(99);
  guest.applySnapshot(host.exportSnapshot());
  assert.equal(script(guest, 30, 900), script(host, 30, 900), 'A mid-fall snapshot plays on the same');

  return `${locks} casts locked on the spot at t = 0 and never moved (both sides and modes); edge punch by that spot alone; lands on tick ${landTick}, lingers ${lingerTicks}, E back ${cooldownTicks} ticks after the cast, hit, miss or cut short; replays`;
}

/**
 * The AI against a God's Hand that locks on where its target stands, and with it: the scripted teacher every
 * network learns from, and the trained networks at Perfect (`game`).
 *  1. Under one, every warrior reads it from the cast on and is out from under it as it lands, from anywhere on the
 *     court (the middle, the seam of its two zones, a wall), with nothing else in the way: the teacher always, the
 *     networks but for a few.
 *  2. With a ball coming down the way out on one side, the teacher takes the other, and neither hits him.
 *  3. God's Knight has nothing to line up: he casts at an enemy who can't get away (stunned) from anywhere on the
 *     court, never with a hand of his already coming down, and never into a raging Boar whose armor would soak it.
 */
function verifyGodsHandAi(): string {
  const DT = SIMULATION_STEP_SEC;
  const E: PlayerInput = { ...IDLE, ult: true };
  type Brain = 'teacher' | 'game';
  const think = (brain: Brain, sim: GameSimulation, team: 0 | 1): PlayerInput =>
    brain === 'teacher' ? computeTeacherAiInput(sim.getState(), team) : computeAiInput(sim.getState(), team, DT, 'perfect');
  const reachOf = (edge: number) => (edge === 0 ? GODS_HAND_RADIUS : GODS_HAND_PUNCH_HALF_WIDTH) + FIGHTER_RADIUS;

  /** God's Knight (idle after the cast) against `foeId` at `foeX`, the AI on the foe; `ball(sim)` runs right after the cast */
  const under = (brain: Brain, foeId: string, foeX: number, ball?: (sim: GameSimulation) => void) => {
    const lineup: [string, string] = ['gods_knight', foeId];
    const sim = new GameSimulation(lineup, { seed: 3 });
    sim.reset(lineup, 'playing', 'classic');
    const [gk, foe] = [sim.getFighterById(0), sim.getFighterById(1)];
    gk.x = -foeX * 0.3;
    foe.x = foeX;
    // Movement alone: no throws, guards or leaps of their own meanwhile
    gk.throwLockout = foe.throwLockout = 9;
    foe.qCooldown = foe.wCooldown = foe.ultCooldown = 9;
    gk.ultCooldown = 0;
    sim.drainEvents();
    sim.stepWithInputs([E, IDLE], DT);
    const hand = sim.skillEntities.findActiveByOwnerAndSkill(0, 'gods_hand', true);
    assert.ok(hand, 'Cast');
    ball?.(sim);
    let hit: boolean | null = null;
    for (let k = 0; k < 90 && hit === null; k++) {
      sim.stepWithInputs([IDLE, think(brain, sim, 1)], DT);
      for (const e of sim.drainEvents()) if (e.type === 'gods_hand_impact') hit = e.hit;
    }
    assert.notEqual(hit, null, 'It landed');
    return { hit, foe, side: Math.sign(foe.x - hand.position.x) };
  };

  // ---- 1. Out from under it, from anywhere ----
  const spots = [-PLAYER_MAX_X, -3.2, -GODS_HAND_EDGE_X, -2.4, -1.2, 0, 0.6, 1.8, 2.5, GODS_HAND_EDGE_X + 0.1, PLAYER_MAX_X];
  const dodged: Record<Brain, number> = { teacher: 0, game: 0 };
  const caught: string[] = [];
  let casts = 0;
  for (const foeId of PLAYABLE_WARRIOR_IDS) {
    for (const x of spots) {
      casts += 1;
      const teacher = under('teacher', foeId, x);
      assert.equal(teacher.hit, false, `Teacher ${foeId} at ${x}: out from under it in time`);
      dodged.teacher += 1;
      if (under('game', foeId, x).hit) caught.push(`${foeId} at ${x.toFixed(2)}`);
      else dodged.game += 1;
    }
  }
  assert.ok(dodged.game >= casts * GODS_HAND_NETWORK_DODGES, `The networks at Perfect get out too: ${dodged.game} of ${casts} (caught: ${caught.join(', ')})`);

  // ---- 2. A ball down one way out: he takes the other ----
  for (const side of [-1, 1] as const) {
    for (const x of [0, 0.4, -0.4]) {
      const out = under('teacher', 'cat', x, (sim) => {
        const p = sim.spawnStandardAttack(sim.getFighterById(0));
        // Coming down on the spot just clear of the fist on that side, there as he would be
        p.x = x + side * (reachOf(0) + 0.35);
        p.vx = 0;
        p.z = sim.getFighterById(1).z + Math.abs(p.vz) * 0.45;
      });
      assert.equal(out.hit, false, `Ball on side ${side}, from ${x}: clear of the fist`);
      assert.equal(out.side, -side, `Ball on side ${side}, from ${x}: out on the other side`);
      assert.equal(out.foe.hp, out.foe.maxHp, `Ball on side ${side}, from ${x}: and not hit by the ball`);
    }
  }

  // ---- 3. God's Knight's casts ----
  const wants = (sim: GameSimulation, team: 0 | 1): boolean => computeTeacherAiInput(sim.getState(), team).ult;
  for (const team of [0, 1] as const) {
    for (const mode of ['classic', 'standard'] as const) {
      for (const gkX of [-3.5, 0, 3.5]) {
        for (const foeX of [-3.5, 0, 3.5]) {
          const lineup: [string, string] = team === 0 ? ['gods_knight', 'cat'] : ['cat', 'gods_knight'];
          const sim = new GameSimulation(lineup, { seed: 4 });
          sim.reset(lineup, 'playing', mode);
          const [gk, foe] = [sim.getFighterById(team), sim.getFighterById(team === 0 ? 1 : 0)];
          gk.throwLockout = foe.throwLockout = 9;
          // (no AI casts in the first moments of a match)
          for (let k = 0; k < 45; k++) sim.stepWithInputs([IDLE, IDLE], DT);
          gk.x = gkX;
          foe.x = foeX;
          gk.ultCooldown = 0;
          sim.stun(foe, 1, foe.x, foe.z);
          sim.stepWithInputs([IDLE, IDLE], DT);
          const label = `Side ${team}, ${mode}, he at ${gkX}, the stunned Cat at ${foeX}`;
          assert.ok(foe.statuses.stunned > GODS_HAND_TELEGRAPH_SEC, `${label}: held past the landing`);
          assert.equal(wants(sim, team), true, `${label}: cast right away`);
          sim.stepWithInputs(team === 0 ? [E, IDLE] : [IDLE, E], DT);
          gk.ultCooldown = 0;
          assert.equal(wants(sim, team), false, `${label}: not with a hand already coming down`);
        }
      }
    }
  }
  {
    const sim = new GameSimulation(['gods_knight', 'boar'], { seed: 4 });
    sim.reset(['gods_knight', 'boar'], 'playing', 'classic');
    const [gk, boar] = [sim.getFighterById(0), sim.getFighterById(1)];
    boar.maxHp = boar.hp = 1000;
    boar.ultCooldown = 0;
    gk.throwLockout = 99;
    sim.stepWithInputs([IDLE, E], DT);
    let soaking = 0;
    let after = 0;
    for (let k = 0; k < 900 && after === 0; k++) {
      sim.stepWithInputs([IDLE, IDLE], DT);
      gk.ultCooldown = 0;
      const raging = sim.getState().fightersHud[1].boarRaging;
      if (raging) {
        assert.equal(wants(sim, 0), false, `Boar raging behind full armor (tick ${k}): not thrown away on it`);
        soaking += 1;
      } else if (soaking > 0 && wants(sim, 0)) after = k;
    }
    assert.ok(soaking > 60, 'He raged');
    assert.ok(after > 0, 'Cast once the Rage is over');
  }
  return `${casts} casts on 9 warriors from wall to wall: the teacher out of every one, the networks at Perfect of ${dodged.game}; the way out with no ball coming down it; God's Knight casts on a held enemy from anywhere, never over his own hand, never into a raging Boar's armor`;
}

/** Share of the casts of verifyGodsHandAi the trained networks get out from under at Perfect, at the least */
const GODS_HAND_NETWORK_DODGES = 0.9;

function verifyHentopiusInkVisuals(): string {
  // 1. Pure scaling curves grow strictly across 1..INK_MAX_STACKS
  assert.equal(INK_SLOW_CAP_STACKS, 3, 'Ink slow cap reached at 3 stacks');
  assert.equal(inkBlotchScale(0, 0).visible, false, '0 stacks hides blotches');
  assert.equal(inkGroundPuddleMetrics(0).visible, false, '0 stacks hides puddle');
  assert.equal(inkCoatShellMetrics(0).visible, false, '0 stacks hides coat shell');
  assert.equal(boneWallInkStainMetrics(0, 0).visible, false, '0 stacks hides Bone Wall stain');
  assert.equal(boneWallInkBaseMetrics(0).visible, false, '0 stacks hides Bone Wall puddle');

  let prevBlotchX = 0;
  let prevBlotchZ = 0;
  let prevPuddle = 0;
  let prevBurst = 0;
  let prevWallStain = 0;
  let prevWallBase = 0;
  let prevSheen = 0;
  for (let s = 1; s <= INK_MAX_STACKS; s++) {
    const b = inkBlotchScale(s, 0);
    assert.equal(b.visible, true);
    assert.ok(b.scaleX > prevBlotchX, `Blotch radius grows at stack ${s}`);
    assert.ok(b.scaleZ > prevBlotchZ, `Blotch thickness grows at stack ${s}`);
    prevBlotchX = b.scaleX;
    prevBlotchZ = b.scaleZ;

    const g = inkGroundPuddleMetrics(s, 1, false);
    assert.equal(g.visible, true);
    assert.ok(g.radiusScale > prevPuddle, `Ground puddle grows at stack ${s}`);
    assert.equal(g.ringVisible, s >= INK_SLOW_CAP_STACKS, `Slow-cap ring visibility at stack ${s}`);
    if (s === INK_SLOW_CAP_STACKS) {
      assert.ok(g.radiusScale - prevPuddle >= 0.25, 'Ground puddle expands noticeably at slow cap (3 stacks)');
    }
    prevPuddle = g.radiusScale;

    const burst = inkSplatterBurstMetrics(s, false);
    assert.ok(burst.ringEndScale > prevBurst, `Splatter ring scales up at stack ${s}`);
    prevBurst = burst.ringEndScale;

    const ws = boneWallInkStainMetrics(s, 0);
    assert.equal(ws.visible, true);
    assert.ok(ws.scaleX > prevWallStain, `Bone Wall stain grows at stack ${s}`);
    prevWallStain = ws.scaleX;

    const wb = boneWallInkBaseMetrics(s);
    assert.ok(wb.scaleX > prevWallBase, `Bone Wall base puddle grows at stack ${s}`);
    prevWallBase = wb.scaleX;

    const sh = inkBodySheen(s, 0.5, true);
    assert.ok(sh.emissiveIntensity > prevSheen, `Body sheen intensifies at stack ${s}`);
    if (s <= 5) {
      assert.equal(sh.vaporCount, 0, `No vapor below 6 stacks (stack ${s})`);
      assert.equal(sh.bubbleCount, 0, `No bubbles below 6 stacks (stack ${s})`);
    } else {
      assert.ok(sh.vaporCount >= 2, `Vapor active at high stack ${s}`);
      assert.ok(sh.bubbleCount >= 1, `Bubbles active at high stack ${s}`);
      assert.ok(sh.rimOpacity > 0, `Magenta rim active at high stack ${s}`);
    }
    prevSheen = sh.emissiveIntensity;
  }

  // Coat shell expands smoothly across 3..10
  assert.ok(inkCoatShellMetrics(10).opacity > inkCoatShellMetrics(6).opacity);
  assert.ok(inkCoatShellMetrics(6).opacity > inkCoatShellMetrics(3).opacity);

  // 2. Boar Rage pauses foot-smudge trail & hides slow-cap rim ring while keeping body blotches
  const boarSim = new GameSimulation(['hentopius', 'boar']);
  boarSim.reset(['hentopius', 'boar'], 'playing', 'classic');
  const boar = boarSim.getState().fighters[1];
  boar.inkStacks = 6;
  boar.y = 0;
  assert.equal(shouldEmitInkFootTrail(boar), true, 'Ink foot trail active normally');
  boar.boarRageTimer = 2;
  assert.equal(shouldEmitInkFootTrail(boar), false, 'Ink foot trail paused during Boar Rage');
  assert.equal(inkGroundPuddleMetrics(boar.inkStacks, 1, true).ringVisible, false, 'Slow ring hidden during Rage');
  assert.equal(inkBlotchScale(boar.inkStacks, 0).visible, true, 'Body blotches remain during Rage');
  boar.boarRageTimer = 0;
  boar.boarDashingMid = false;
  boar.boarDashingHome = false;
  assert.equal(shouldEmitInkFootTrail(boar), true, 'Ink foot trail resumes after Boar Rage');

  // 3. Flash bridge notify/consume/clear
  notifyInkHit(boarSim, 1);
  assert.equal(consumeInkHit(boarSim, 1), true);
  assert.equal(consumeInkHit(boarSim, 1), false);
  notifyInkHit(boarSim, 0);
  clearInkHits(boarSim);
  assert.equal(consumeInkHit(boarSim, 0), false);

  // 4. Simulation integration: 1v1 targetSlot + isInk impact + reflected self-hit + reset
  {
    const sim = new GameSimulation(['hentopius', 'demzo']);
    sim.reset(['hentopius', 'demzo'], 'playing', 'classic');
    const [hen, demzo] = sim.getState().fighters;
    hen.x = 0;
    demzo.x = 0;
    const glob = sim.spawnInkGlob(hen);
    let sawInkImpact = false;
    const events = stepIdle(sim, 180, () => {
      if (sim.getState().impacts.some((imp) => imp.isInk === true)) sawInkImpact = true;
      return !sim.getState().projectiles.includes(glob);
    });
    const stacks = eventsOfType(events, 'ink_stack');
    assert.equal(stacks.length, 1);
    assert.equal(stacks[0].targetSlot, 1);
    assert.equal(sawInkImpact, true, 'ImpactEffectState flagged with isInk');

    // Reflected glob hitting Hentopius himself
    const selfGlob = sim.spawnInkGlob(hen);
    selfGlob.ownerTeam = 1;
    selfGlob.ownerSlot = 1;
    selfGlob.z = hen.z - 1.2;
    selfGlob.vz = Math.abs(selfGlob.vz);
    selfGlob.vx = 0;
    const selfEvents = stepIdle(sim, 60, () => !sim.getState().projectiles.includes(selfGlob));
    const selfStacks = eventsOfType(selfEvents, 'ink_stack');
    assert.equal(selfStacks.length, 1);
    assert.equal(selfStacks[0].targetSlot, 0, 'Reflected ink reports Hentopius slot');
    assert.equal(hen.inkStacks, 1);

    sim.reset(['hentopius', 'demzo'], 'playing', 'classic');
    assert.equal(sim.getState().fighters[0].inkStacks, 0, 'Reset clears Hentopius ink');
    assert.equal(sim.getState().fighters[1].inkStacks, 0, 'Reset clears enemy ink');
  }

  // 5. 2v2 exact targetSlot & Bone Wall ink_splat (surviving + breaking)
  {
    const sim = new GameSimulation(['hentopius', 'skelly_belly', 'boar', 'demzo']);
    sim.reset(['hentopius', 'skelly_belly', 'boar', 'demzo'], 'playing', 'classic');
    const [hen, skelly, boar, demzo] = sim.getState().fighters;
    skelly.x = -5;
    boar.x = -5;
    hen.x = 2.5;
    demzo.x = 2.5;
    const glob = sim.spawnInkGlob(hen);
    const events: SimEvent[] = [];
    for (let i = 0; i < 220; i++) {
      sim.stepWithInputs([IDLE, IDLE, IDLE, IDLE], SIMULATION_STEP_SEC);
      events.push(...sim.drainEvents());
      if (!sim.getState().projectiles.includes(glob)) break;
    }
    const hitEvent = eventsOfType(events, 'ink_stack');
    assert.equal(hitEvent.length, 1);
    assert.equal(hitEvent[0].targetSlot, 3, '2v2 ink_stack reports exact teammate slot 3');

    // Bone Wall surviving + breaking ink_splat
    const wSim = new GameSimulation(['skelly_belly', 'hentopius']);
    wSim.reset(['skelly_belly', 'hentopius'], 'playing', 'classic');
    const [wSkelly, wHen] = wSim.getState().fighters;
    wSkelly.x = 0;
    wHen.x = 0;
    assert.equal(wSim.summonBoneWall(wSkelly), true);
    const wall = wSim.getState().boneWalls.find((w) => w.active && w.ownerTeam === 0);
    assert.ok(wall, 'Bone Wall spawned');
    wall.hitsLeft = 2;
    wall.maxHits = 2;
    const g1 = wSim.spawnInkGlob(wHen);
    const e1 = stepIdle(wSim, 240, () => !wSim.getState().projectiles.includes(g1));
    const s1 = eventsOfType(e1, 'ink_splat');
    assert.equal(s1.length, 1);
    assert.equal(s1[0].targetKind, 'wall');
    assert.equal(s1[0].stacks, 1);
    assert.equal(wall.inkStacks, 1);

    const g2 = wSim.spawnInkGlob(wHen);
    const e2 = stepIdle(wSim, 240, () => !wSim.getState().projectiles.includes(g2));
    const s2 = eventsOfType(e2, 'ink_splat');
    assert.equal(s2.length, 1);
    assert.equal(s2[0].targetKind, 'wall');
    assert.equal(s2[0].stacks, 2, 'Breaking hit still reports pre-reset stack count for splash size');
    assert.equal(wSkelly.inkStacks, 0);
  }

  return 'curves monotonic 1..10, slow-cap jump, Rage pauses trail, 1v1/2v2/reflect/wall events & reset verified';
}

export async function main(): Promise<number> {
  console.log('\n  DODGEBALL WARRIORS · SKILL ENTITY VERIFICATION SUITE\n');
  // The Requiem and God's Hand AI suites play the trained networks too
  await loadTrainedWeights();
  /** The back-wall shatter's seeded bounce along the court, and every other bounce's, as tuned (suite names) */
  const bounce = `${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN}-${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX}`;
  const hop = `${SKELLY_NON_BACKWALL_BOUNCE_MIN}-${SKELLY_NON_BACKWALL_BOUNCE_MAX}`;
  // const pop = `${SKELLY_BALL_CLASH_BOUNCE_MIN}-${SKELLY_BALL_CLASH_BOUNCE_MAX}`; (projectile clashing disabled)
  try {
    runTest('AI checkpoints use balanced matches and keep inconclusive candidates out', verifyCheckpoints);
    runTest('AI repairs require a lower teacher gap and fresh-seed confirmation', verifyRepairSelection);
    runTest('Zero warrior-name checks in SkillEntityManager & Pass 1 handlers', verifyZeroWarriorNameChecks);
    runTest('Core SkillEntity hitboxes, incremental IDs, immunities & TickHitGuard', verifyCoreModelAndHitGuards);
    runTest('Target-agnostic modifiers, locks, poses, movement & auto-teardown', verifyTargetAgnosticModifiersAndTeardown);
    runTest('Pass 1 lifecycles, hitTargetIds state reset, canceler & owner death', verifyPass1LifecyclesAndEdgeCases);
    runTest('Tentacle Slap rework: stop-and-sweep vs Aegis/Flick, Winion immunity, God\'s Hand cancel', verifyTentacleSlapRework);
    runTest("God's Hand rework: non-blocking Q/W (Auto & Classic, raise/launch/linger/edge-punch, E+W parry), true stun, CC telemetry, AI masking & obs, replays", verifyGodsHandRework);
    runTest("God's Hand cast lock: closest enemy's spot at t = 0, never following, edge punch by that spot, tell / linger / cooldown from the cast", verifyGodsHandCastLock);
    runTest("God's Hand AI: everyone reads it from the cast and gets out from under it (teacher and networks), on the side no ball comes down; God's Knight casts at a held enemy from anywhere, never into a raging Boar's armor", verifyGodsHandAi);
    runTest('Flick rework: armed trigger, 0.25s window, back-to-sender returns, no wall bounce, no re-reflection', verifyFlickRework);
    runTest('Armed W: Solar Wind waits for its trigger (the model Flick follows)', verifyArmedSolarWind);
    runTest('Skill Bank keeps retired versions as pure data outside the game', verifySkillBankArchive);
    runTest('Sunray flat damage, cast-start cooldown, cancel, guards, cleanup and snapshots', verifySunrayTicksAndCooldown);
    runTest('AI decisions track active skills and team state', verifyAiReads);
    runTest('Sunray AI only cancels defensively while E cools down', verifySunrayCancelAi);
    runTest('Arm toggle: 0.2s per-slot toggle cooldown, instant firing, armed Soul Siphon, clean resets', verifyArmToggle);
    runTest('AI: timed Speed of Sound at Sweaty & Perfect (Auto & Classic)', verifyTimedSpeedOfSound);
    runTest(
      'Quick Step: own literals; W arms it with no cooldown and no move / Q / E lockout (Speed of Sound charge untouched), waits armed, unarm toggle, Standard auto-arm',
      verifyQuickStepArm,
    );
    runTest(
      `Quick Step: a dodgeable attack (ball look-ahead, wide shot, Sunray / Skeleton / Tentacle Slap contact) sets off a ${QUICK_STEP_DODGE_DIST}-unit blink left or right on state.rngState (flipped at a side wall), no damage / knock-back / CC, a ${QUICK_STEP_SHOT_NAME} from the new spot angled at the enemy the same tick, cooldown from the blink`,
      verifyQuickStepBlinkAndVoltBall,
    );
    runTest("Quick Step: unblockables still hit (God's Hand, unblockable shots), never set it off", verifyQuickStepUnblockables);
    runTest('Quick Step: deterministic AI replays (fresh vs reset), armed & post-blink snapshots, KO / time-up / reset cleanup', verifyQuickStepDeterminismAndCleanup);
    runTest(
      'Quick Step: clears every enemy skeleton on him to heaven (3 latched on the next swing, any seed; a queued one; the walker that set it off), no Skull Markers, 0 follow-up damage; a dodged Skeleton Ball still shatters with its skull; bit-identical replays',
      verifyQuickStepClearsSkeletons,
    );
    runTest(
      `Quick Step landing shockwave: 0 to ${QUICK_STEP_SHOCKWAVE_RADIUS} units over ${QUICK_STEP_SHOCKWAVE_DURATION_SEC}s from where he landed (never where he left), every time, by whoever holds it; enemy skeletons only (a teammate's latched one too), as it reaches them; no RNG, snapshots, cleanup, drawn at the sim's radius`,
      verifyQuickStepShockwave,
    );
    runTest(
      `Quick Step SOS matrix & cramp: channel persistence, 3.5s->${QUICK_STEP_SOS_COOLDOWN_SEC}s clamp (a shorter one kept), Active-SOS ${QUICK_STEP_SOS_COOLDOWN_SEC}s CD & ${VOLT_BALL_SOS_DAMAGE}-dmg Volt Ball (captured on spawn), cramp lockout (CD ticks through, AI clean), mirror stability`,
      verifyQuickStepSosTransitionsAndCramp,
    );
    runTest(
      `2v2 Fastboy Active-SOS ally borrowed Quick Step: reactive-only ${QUICK_STEP_SOS_COOLDOWN_SEC}s CD (Classic W preserved), ${VOLT_BALL_SOS_DAMAGE}-dmg Volt Ball, interrupt guards, no shockwave/cramp, immediate cleanup on cramp/cancel/KO, 1.0x & 0.8x DM bounds, replays`,
      verifyTeamFastboySosAllySynergy,
    );
    runTest('2v2 court: 1.2x the 1v1 width (walls and lane), two evenly spaced spawns a side, 1v1 court untouched', verifyTeamCourt);
    runTest('2v2 teammates: no collision (stack and walk through each other), zero friendly fire (ball, Winion, Ink, Hellfire, Sunray)', verifyTeamPassThroughNoFriendlyFire);
    runTest('2v2 shared hitboxes: one Ink glob / Hellfire column / Sunray beam over both enemies hits each of them independently', verifyTeamSharedHitboxes);
    runTest('2v2 Witch Ritual: buffs her living teammate inside the circle (never an enemy), who pays the same drain on their own pausing clock, never below 1 HP', verifyTeamWitchRitual);
    runTest('2v2 shared buffs: every teammate-reaching engine site is tagged, each shared buff registered with what each side pays and a suite proving it', verifyTeamSharedBuffAudit);
    runTest('2v2 KO: one down plays on 1v2 (no controls / hitbox, summons gone, aim + AI turn), both down ends it; time-up by team HP', verifyTeamKnockouts);
    runTest('2v2 reactive Ws (Quick Step, Flick, Soul Siphon, Solar Wind, Divine Aegis) ignore shots strictly at a teammate', verifyTeamReactiveScoping);
    runTest("2v2 reactive Ws wait out a plain ball their teammate's Mr. Eyeball eats first (no cover / ultimate-class: still set off)", verifyTeamReactiveCover);
    runTest('2v2 controllers: presets, duplicate-free P1 / P2, per-slot input & AI routing, fresh / reset / snapshot replays bit-identical', verifyTeamControllers);
    runTest('Warrior Select controllers: 1v1 AI / P1 / P2 pills (mode, side, menu + online hand-offs), keys routed by side, picks kept by side, select view fixed Blue-left', verifyDuelControllersAndFixedSelect);
    runTest('1v1 untouched by team play: slot AI = 1v1 AI, no 2v2-only fields, a KO still ends the round', verifyDuelUntouchedByTeamPlay);
    runTest('2v2 team play: threat first, focus fire (Perfect) vs nearest (Chill), Ritual in / out by cooldowns and HP, spread, 1v2 lanes', verifyTeamTactics);
    runTest('2v2 networks never reach a 1v1: 1v1 court + network for a 1v1, 2v2 ones for a 2v2 view (1v1 fallback), lockstep 1v1s bit-identical', verifyTeamNetsIsolated);
    runTest('2v2 trainer: same seed = bit-identical networks (any chunking), another seed differs, every duo once a draw, eval replays the same', verifyTeamAiTraining);
    runTest('2v2 report: 630 lineups / 378 disjoint, seeded jobs, a match replays the same (credited = engine damage), per-slot switch-off, hooks undone', verifyTeamReport);
    runTest("2v2 Ink: +1/stack on every enemy hit (his teammate's, summons, hazards, each DoT tick), no time limit; never own side, self or HP costs; 1v1 unchanged", verifyTeamInkAmp);
    runTest('2v2 lineups: never one warrior twice on a team (engine, session, picks, Random, scripts); cross-team and mirror only where asked', verifyTeamLineupRules);
    runTest('ai-sim --2v2: every duo vs every other duo (shared warriors and mirrors only with --mirrors), never one warrior twice on a team, sides and teammates swap, -n 5, same games whatever else is picked', verifyTeamRoundRobinSim);
    runTest(
      `Requiem shot boost: his side's shots in flight x${REQUIEM_SKELETON_SPEED_MULT} (his Skeleton Ball; his teammate's ball and Hellfire in 2v2), never an enemy's, stripped at once by a parry or Flick, once however re-cast, off when it ends; cooldowns / attack cycle unchanged; the boost draws no rng; Hellfire grows by progress; a boosted shot's end pays 1 Skull Marker off a wall or 1 Skeleton (never on a ricochet, nor once parried away); parried balls ricochet as unboosted; 2v2 on his teammate's kit: a planted Sacred Sword or Tangled Yarn Patch pops a Skeleton every ${REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC}s while ON, an enemy shot his teammate's Aegis or Flick sends back is boosted at once and pays once, God's Hand falls x${REQUIEM_SKELETON_SPEED_MULT} (raise, linger and cooldown as ever) for 1 Skeleton on a hit or 1 Skull Marker on a whiff; every speed-up and beat read from its constant (audited, rerun by npm test with both overridden); bit-identical replays; teal glow rules and God's Hand's Requiem look`,
      verifyRequiemShotBoost,
    );
    runTest(
      `Universal Requiem 1-spawner rule: closest-to-base dynamic swap & hard cap of 1 across Bone Wall, Sacred Sword, Yarn Patch, Sunray tip, and Winion (${REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC}s preserved clock, deterministic ties, 0 rng)`,
      verifyRequiemUniversalSpawner,
    );
    runTest(
      `Sunray + Requiem synergy (steer x${REQUIEM_SKELETON_SPEED_MULT}, clamped beam-tip spawns, unchanged ticks/duration/CD), Requiem linger (${REQUIEM_QW_UNLOCK_SEC}s), and toggle-off fade-out across all instances`,
      verifyRequiemSunrayAndLingerFade,
    );
    runTest(
      `Tentacle Slap + Requiem visuals: spiraling teal-cyan wisps, drifting skulls, tip burst/spectral skeleton, linger & smooth fade-out`,
      verifyRequiemTentacleSlapRender,
    );
    runTest(
      `Divine Aegis vs Hellfire Firestorm true parry: ownership flip, GK_DEFLECT_SPEED_MULT & parry angle, GK_PARRY_MAX_HITS budget, Requiem strip/boost (x${REQUIEM_SKELETON_SPEED_MULT}) & per-column requiemSpawnUsed, deterministic replays`,
      verifyAegisParryHellfire,
    );
    runTest("Cat's Tangled Yarn lob, stopped as it lands: sent back as a Yarnball (Aegis angled, Flick at Cat), no patch, 2v2 owner", verifyYarnLobReturn);
    runTest(
      'Status-label & description audit: Boar never falsely shows regen, active regen/burning/yarnTangled/requiem/linger flags match simulation, descriptions match constants',
      verifyStatusLabelsAndDescriptions,
    );
    runTest(
      'Hellfire linger burn: one burn on leaving a column (first tick an interval later), stopped by going back in, fresh on the next exit, never stacked with the other columns, lit the same through any parry, Flick, dash or invulnerability but Cat\'s leap and a Quick Step that lands clear, a returned column credited to who parried it, label & cleanup, replays',
      verifyHellfireLingerBurn,
    );
    runTest(
      "Boar's Mud Puddle: only a raging Mud Throw leaves one, on an enemy, the back wall or its blocker, 0 damage, slowed inside, full speed on exit & expiry, no stacking, no rng, 2v2, snapshots & replays, drawn to its exact radius",
      verifyBoarMudPuddle,
    );
    runTest(
      "Boar's Rage & slows: the press ends the temporary ones and holds Ink off until he is home, none on the dashes, half speed in the middle (new ones work) and while swollen after",
      verifyBoarRageSlows,
    );
    runTest(
      'Cat Leap & slows: the press ends the temporary ones, none holds her in the air (base speed or boosted), and Ink & Poop are back on the landing tick',
      verifyCatLeapSlows,
    );
    runTest(
      "Boar's armor bonus: base Iron Hide & Rage in any 1v1 (Auto & Classic), base + bonus in any 2v2 (starting, re-raised, every Rage), HUD, replays",
      verifyBoarArmorBonus,
    );
    runTest(
      'Bone Wall HP bonus: base HP in any 1v1 (Auto & Classic), base + bonus in any 2v2 (both teams), HUD, soaked to the last point',
      verifyBoneWallHpBonus,
    );
    runTest(
      "Boar's Iron Hide step: one step forward while it is on, back when it is gone, no creep, a walk (no jump), center line, Rage line lock, slows & roots, replays",
      verifyIronHideStep,
    );
    runTest(
      "Boar's Iron Hide bodyblock (2v2): a ball over both is his, attacks aimed at the closest enemy follow the real distances, God's Hand / Hellfire / Sunray hit both",
      verifyIronHideBodyblock,
    );
    runTest(
      "God's Hand cast lock (2v2): the closest living enemy's spot, from either side and slot, never moving, hitting whoever stands there as it lands; a knocked-out one never picked; the wider court's edge punch; the AI's own read of it",
      verifyGodsHandTeamLock,
    );
    runTest(
      'Requiem hurries what moves, never a clock: every teammate kit\'s cooldowns, attack cycles, casts, channels and entities, and his own swings, skulls, wall and cooldowns, tick for tick the same ON and OFF',
      verifyRequiemClocks,
    );
    runTest(
      "Boar's Rage parry: every attack met charging in & home, no hit limit, ownership flip on Boar's own numbers, dash unchanged, Requiem strip / boost, replays",
      () => verifyBoarRageParry(),
    );
    runTest(
      `Skeleton Ball: straight throw, a hit knocked back ${hop} into its Skeleton, passing through enemy shots, back-wall shatter (skull bounce ${bounce}), side-wall shatter (skull hop ${hop}), Flick & Aegis returns`,
      verifySkeletonBallRework,
    );
    runTest(
      `Side-wall shatter: no knock-back, no Skeleton, nothing dealt; his one Skull Marker through the seeded bounce, ${hop} back against its travel (not the back wall's ${bounce}), up to ${SKULL_BOUNCE_LATERAL_SPREAD} across; both teams and walls, Flicked back, held on his baseline, 2v2 court, seeds and replays; drawn as a wall shatter`,
      verifySideWallShatter,
    );
    runTest(
      `Skull Markers: ${SKULL_LIFESPAN_SEC}s lifespan after the bury, ${SKULL_WARNING_SEC}s warning, Heaven Ascension, Hellfire race`,
      verifySkullLifespan,
    );
    runTest(
      'Skeleton latch break: Q / W let go and march on, re-latch with hits kept, Q skull (W heaven) if killed or on the last hit, heaven (no skull) past the far baseline',
      verifySkeletonLatchBreak,
    );
    runTest(
      'Skeleton Ball visuals: roll, rider, knock-back arc & drop-off are renderer-only (sim bit-identical with and without them)',
      verifySkeletonBallVisualSeparation,
    );
    runTest(
      `Back-wall skull bounce: seeded ${bounce} unit bounce, up to 2 across its lane, his side, no revive/burn in flight, lifespan after, cap, same-seed replays`,
      verifyBackWallSkullBounce,
    );
    runTest(
      'Bone Wall: one line 1.0 in front of his own side\'s Boar hold line (both teams, no Boar ally, clamped), Ink amplification, Hellfire burn after the pass (refresh, lethal, cleared)',
      verifyBoneWallLineInkBurn,
    );
    runTest(
      `Requiem Bone Wall pops: ${REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC}s strict left/right, second life & E credit, cap, OFF stops, anti-flick, resets`,
      verifyRequiemBoneWallPops,
    );
    runTest('Divine Aegis vs skeletons: contact sends Q / W / Requiem skeletons to heaven, slot freed', verifyAegisSkeletonAscension);
    runTest(
      'Skeletons vs Mr. Eyeball: survive, latch, swing for damage counted to max hits, let go & re-latch / chase; eyeballs still kill',
      verifySkeletonMrEyeballLatch,
    );
    runTest('Requiem AI: payoff only (3+ ready skulls or a wall in lane), never 1-2 expiring, off when empty', verifyRequiemAiPayoff);
    runTest(
      'Skeletons vs an enemy Bone Wall: survive, latch, swing for damage (Ink too), normal break, hits kept, wait at a full wall; eyeballs still kill',
      verifySkeletonBoneWallLatch,
    );
    runTest(
      'Skeleton target priority: warrior first on engage & re-latch; guards nearest, then lower id (pool order / kind ignored)',
      verifySkeletonTargetPriority,
    );
    runTest(
      "First-life Q & W crumble -> Skull Marker bounced back toward his side (warrior / Mr. Eyeball / Bone Wall); second life, Requiem pop, far baseline & Aegis -> heaven",
      verifyFirstLifeCrumbleSkull,
    );
    runTest(
      `Crumble skull bounce: seeded ${hop} units back toward his side, up to 2 across, clamped, no revive/burn in flight, lifespan after, cap, same-seed replays`,
      verifyCrumbleSkullBounce,
    );
    runTest(
      'Requiem AI off: kept while a skull / his wall pays (never his skeletons alone), off the first empty tick at every difficulty (trained & scripted)',
      verifyRequiemCancelAllDifficulties,
    );
    runTest(
      `Skeleton Ball knock-back: hit / Bone Wall / Mr. Eyeball land at once, ${hop} back (through each other ball vs ball; seeded, its lane, baselines, 0 flights on the spot), inert in the air, its Skeleton on landing; Solar Wind shrinks it until it burns, a full-size Skeleton popping out there; Siphon / Flick / Aegis / back wall unchanged; reset / KO; same-seed replays`,
      verifySkeletonBallKnockBack,
    );
    runTest(
      "Bone Wall W break / expiry skeletons are regular 1st-life (drop Skull Marker on death/crumble); Requiem pops stay noSkull hunters; snapshots",
      verifyBoneWallSkeletonsHeaven,
    );
    runTest(
      'Bone Wall forward launch (independent pop constants), airborne invulnerability across ALL popouts (GK Sword / Flick / Aegis / Hellfire / Requiem), launch animation & enemy AI tactics',
      verifyBoneWallLaunchAndPopoutInvulnerability,
    );
    runTest(
      `Skull cap hard invariant & oldest-first revive: never more than SKULL_MAX_PER_TEAM (${SKULL_MAX_PER_TEAM}) skulls on ground and Requiem revives soonest-expiring first`,
      verifySkullCapMax6,
    );
    runTest(
      `Every Skull Marker drop bounces: kill (ball / eyeball / slap), crumble, far, reflected own-wall & side-wall shatters through one seeded bounce, ${hop} back (back-wall shatters ${bounce} in), up to 2 across (reflected off the side limit, distance independent of it), no revive/burn in flight, lifespan after, cap, same-seed replays & snapshots; heaven exits draw nothing; knock-back straight; render arc proportional & read-only`,
      verifySkullBounceEverywhere,
    );
    runTest(
      'Skeleton Ball Siphon / Solar Wind visuals: cracked open at the Siphon point, or shrunk and smouldering until it burns open where it burned, its full-size Skeleton on the turf (clashLandingFrame, no rider drop); other stops intact (unseen hit too); reset / KO / time-up clean; read-only (AI replays bit-identical)',
      verifySkeletonBallSiphonVisuals,
    );
    runTest(
      'Sun orbiting counter-orbs: Auto & Classic Sunray charging (cap 4, CD preserved), non-blocking orbit, Solar Wind priority / direct damage triggers, 0.30s ICD, 0.15s peel-off -> 1.25x snap, 0.7x Deathmatch clamp, 2v2 fallback, cleanup & snapshots',
      verifySunCounterOrbs,
    );
    runTest(
      `Bounce arcs: one proportional peak (~${BOUNCE_ARC_PEAK_PER_UNIT} x ground) for knock-backs and skulls, ${hop} hops under ${bounce} ricochets, clamped short hops`,
      verifyProportionalBounceArcs,
    );
    runTest('Sub-mechanic ablations: each flag takes only its own effect out of its warrior\'s kit', verifySubSkillFlags);
    runTest('Sub-mechanic ablations: all on by default (whole matches bit-identical), per fighter, kept through a reset', verifySubSkillDefaults);
    runTest('Back-to-back deterministic replay consistency (fresh vs reset)', verifyDeterministicReplayConsistency);
    runTest('Tips Level (1 / 2 / 3) defaults, hydration, and pre-allocation filtering', verifyTipsLevelFiltering);
    runTest('Game Mode setting persistence, legacy migration, and mid-match safety', verifyGameModeSettingPersistenceAndSync);
    runTest('End-of-game Skelly Belly mass skull cleanup & determinism', verifySkellyEndOfGameMassCleanup);
    // (these wait on pretend clip loads, so they run before runTest records them)
    const importantSfx = await verifyImportantSfxAlwaysPlay();
    runTest('Important sound effects play however crowded it gets; voices stay thinned out', () => importantSfx);
    const firstUse = await verifyFirstUseIsHeard();
    runTest('Sound effects are heard on their very first use', () => firstUse);
    const skillClips = await verifySkillClips();
    runTest('SOS, Flick, ink, Mud Throw, Mud Puddle and Aegis parry play the right clips', () => skillClips);
    const pickIntros = await verifyPickIntros();
    runTest('Every click in the warrior pick says that warrior\'s intro', () => pickIntros);
    const tipsSound = await verifyTipsLevelNeverChangesSound();
    runTest('Tips Level never changes what is heard', () => tipsSound);
    runTest('Deathmatch 0.7x x 0.7x court bounds scaling (1v1 & 2v2) and 1.0x standard preservation', verifyDeathmatchBoundsScaling);
    runTest('Deathmatch spawns, sideline/baseline clamping, Boar standZOf & Quick Step wall flips (incl. Draft)', verifyDeathmatchSpawnsAndClamping);
    runTest("Deathmatch edge & skill boundary mechanics (God's Hand punch/slam, Sacred Sword, Skelly, Winions, Ritual, Yarn, Slap, Hellfire, Mud Puddle)", verifyDeathmatchEdgeAndSkillMechanics);
    runTest('Deathmatch shrink preserves & adjusts planted/wall-stuck Sacred Swords, Bone Walls, Yarn, Mud Puddles, Winions, Skulls, Ritual & Hellfire (1v1 & 2v2)', verifyDeathmatchShrinkPreservesAbilities);
    runTest('Sunray length follows the court (1v1 / 2v2, standard / Deathmatch): hit & miss at its reach, drawn = hitbox, locked per cast', verifySunrayCourtScaling);
    const dmAi = await verifyDeathmatchAiAndDeterminism();
    runTest('Deathmatch AI vs AI (1v1 & 2v2, all difficulties, Auto & Classic), deterministic replays, snapshot sync & session toggle', () => dmAi);
    runTest('AI standoffs, the rules: initiative, ways out, reloading, penned in, balls beside a Cat, ready ultimates, the clock, sword then fist, exact lanes', verifyStandoffRules);
    runTest('AI standoffs, the trained networks: Cat vs Cat, Sun vs Sun, Sun vs Demzo, Sun vs God\'s Knight', verifyNoAiStandoffs);
    runTest('Audit regressions, the engine: snapshots, the closing court, beams, flicked fire, knockouts, swords, borrowed Quick Step', verifySimRegressions);
    runTest('Audit regressions, the AI: 2v2 skeletons and yarn, Ink on a Bone Wall, overtime, a sweep under way', verifyAiRegressions);
    const wire = await verifyNetProtocol();
    runTest('Online wire format: deltas, cleared fields, lost / late / malformed frames, prediction in time order', () => wire);
    const taps = await verifyInputAndFlow();
    runTest('Input: taps, held keys, browser shortcuts, touch with keyboard; Back closes popovers; rematch reset', () => taps);
    const online = await verifyOnlineMatches();
    runTest('Online: two whole sessions over a link losing 30% of its messages (room, match, rematch, select, leaving)', () => online);
    runTest('Hentopius Ink VFX: per-stack growth 1..10, slow-cap ring, Rage trail pause, 1v1/2v2/reflect/wall ink events & reset', verifyHentopiusInkVisuals);

    console.log(`\n  ALL ${results.length}/${results.length} VERIFICATION SUITES PASSED.\n`);
    return 0;
  } catch (err) {
    console.error('\n  [FAIL] SkillEntity verification failed:', err);
    return 1;
  }
}
