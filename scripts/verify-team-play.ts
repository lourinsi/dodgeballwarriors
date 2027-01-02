/**
 * 2v2 team play suites, run by `npm test` (registered in scripts/verify-skill-entity.ts's main()):
 * the 20% wider court, pass-through allies with zero friendly fire, one hitbox over both enemies
 * hitting each of them, the Witch's Ritual on her teammate (who pays their share of its HP; the
 * shared-buff audit holds every teammate-reaching engine site to that rule), KOs that play on 1v2,
 * reactive Ws scoped to their own caster, the controller grid and its routing (with bit-identical
 * fresh / reset / snapshot replays), Ink in a 2v2 (+1 per stack from every enemy hit, his teammate's
 * and their summons' and hazards' too, never an HP cost), one warrior a team (engine, session and
 * scripts), and the 1v1 left untouched. Every skill number is read from its own constants.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { computeAiInput, computeTeacherAiInput } from '../src/engine/ai';
import { getTrainedNet, getTrainedTeamNet, netForState, setTrainedTeamWeights } from '../src/engine/ai/policyNet';
import {
  buildObservation, captureWorld, OBS_HIDE_ARMOR, OBS_RAGE_SHIELD, OBS_RAGE_WINDOW, OBS_SIPHON_WANT, OBS_SUNRAY_CANCELABLE,
} from '../src/engine/ai/observation';
import {
  anticipatedSiphonMeal, findActiveCancelerThreat, hellfireAim, hellfireCovers, isPinned, primaryShotSpeed,
  rageBreakSec, SUNRAY_RAGE_MELT_DPS, rageWindowOpen, ritualStillPays, rootPunishHorizon, wallShotDelay, type CancelerThreatRead,
} from '../src/engine/ai/tactics';
import { clusterSpotX, RITUAL_LEAVE_HP_FRAC, RITUAL_MIN_COOLDOWN_SEC, TEAM_SPREAD, teamTacticsInput } from '../src/engine/ai/teamTactics';
import { computeSlotAiInput, duelView, teamAiView } from '../src/engine/ai/teamView';
import {
  ARENA_HALF_LENGTH,
  CLASSIC_THROW_LOCKOUT,
  MIN_MOVE_SPEED_MULT,
  ARENA_HALF_WIDTH,
  ARENA_WIDTH,
  FIGHTER_MOVE_SPEED,
  FIGHTER_RADIUS,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_SPEED,
  SLOW_SPEED_MULT,
} from '../src/engine/constants';
import { aiCourtOf, COURT_1V1, COURT_2V2, courtLandmarkX, spawnXForSlot } from '../src/engine/court';
import { GameSimulation } from '../src/engine/simulation';
import { godsHandImpactIn, godsHandLead, godsHandProgressAge } from '../src/engine/skills/godsHandTiming';
import { FLICK_TUNING } from '../src/engine/skills/pass1Skills';
import { SHARED_TEAM_BUFFS, ritualAllyCostShare, ritualCooldownGainPerSec } from '../src/engine/teamBuffs';
import {
  TEAM_CONTROLLER_PRESETS,
  TEAM_SLOTS,
  assignSlotController,
  controllersToSlots,
  isDuoMirror,
  lineupToSlots,
  localPlayersTeamOf,
  normalizeSlotControllers,
  ownerSlotOf,
  repairTeamLineup,
  rollTeamSlotWarrior,
  routeSlotInputs,
  shotStrictlyAtTeammate,
  teammateSlotOf,
  teamOfSlot,
  validateSlotControllers,
  validateTeamLineup,
  type TeamControllerPreset,
} from '../src/engine/teams';
import {
  createEmptyPlayerInput,
  TAUNT_CYCLE,
  type FighterState,
  type GameStateSnapshot,
  type GameplayMode,
  type PlayerInput,
  type Projectile,
  type RequiemSpawnerKind,
  type SimEvent,
  type Skeleton,
  type SkeletonBallBounce,
  type SkeletonBallBurstCause,
  type SkeletonSourceSlot,
  type SkullMarker,
  type SlotController,
  type Team,
} from '../src/engine/types';
import {
  BOAR_BRAWL_DAMAGE,
  BOAR_BRAWL_SEC,
  BOAR_IRON_HIDE_ARMOR_BONUS,
  BOAR_IRON_HIDE_STEP_FORWARD,
  BOAR_IRON_HIDE_STEP_SPEED,
  BOAR_MUD_PUDDLE_DURATION_SEC,
  BOAR_MUD_PUDDLE_RADIUS,
  BOAR_MUD_PUDDLE_SLOW_MULT,
  BOAR_RAGE_ARMOR_BONUS,
  BOAR_RAGE_DEFLECT_SPEED_MULT,
  BOAR_RAGE_HOLD_Z,
  BOAR_RAGE_PARRY_BASE_DEG,
  BOAR_RAGE_PARRY_EDGE_DEG,
  BOAR_RAGE_PARRY_OFFSET_DEG,
  BOAR_RAGE_PARRY_WALL_BOUNCES,
  BOAR_RAGE_MOVE_SPEED_MULT,
  BOAR_RAGE_SHIELD,
  BOAR_RAGE_SWELL_AFTER_SEC,
  BOAR_RAGE_SWELL_MOVE_SPEED_MULT,
  IRON_HIDE_ARMOR,
} from '../src/engine/warriors/constants/boar_skills';
import {
  CAT_YARN_PATCH_DURATION_SEC,
  CAT_YARN_PATCH_HALF_WIDTH,
  CAT_YARN_PATCH_LOB_DURATION_SEC,
  CAT_YARN_PATCH_SLOW_MULT,
} from '../src/engine/warriors/constants/cat_skills';
import {
  HELLFIRE_END_HALF_WIDTH,
  HELLFIRE_END_SPACING,
  HELLFIRE_HALF_DEPTH,
  HELLFIRE_LINGER_BURN_SEC,
  HELLFIRE_LINGER_TICK_DAMAGE,
  HELLFIRE_LINGER_TICK_SEC,
  HELLFIRE_SPEED,
  HELLFIRE_START_HALF_WIDTH,
  HELLFIRE_START_SPACING,
  HELLFIRE_TICK_DAMAGE,
  HELLFIRE_TICK_SEC,
  SIPHON_HEAL,
  SIPHON_MAX_STACKS,
  SIPHON_RANGE,
} from '../src/engine/warriors/constants/demzo_skills';
import { INK_BURST_COUNT, INK_BURST_DELAY_SEC, INK_GLOB_SPEED, FLICK_MAX_BOUNCES, INK_BASE_DAMAGE, INK_MAX_SLOW, INK_SLOW_PER_STACK, TENTACLE_DEFLECT_SPEED_MULT } from '../src/engine/warriors/constants/hentopius_skills';
import {
  SOLAR_WIND_BURN_SIZE,
  SOLAR_WIND_RADIUS,
  SOLAR_WIND_SHRINK_MULT,
  SOLAR_WIND_SHRINK_SEC,
  SOLAR_WIND_SPEED_MULT,
  SUNRAY_COOLDOWN_SEC,
  SUNRAY_DURATION_SEC,
  SUNRAY_HALF_WIDTH,
  SUNRAY_STEER_SPEED,
} from '../src/engine/warriors/constants/sun_skills';
import {
  WINION_RADIUS,
  WITCH_RITUAL_COOLDOWN_MULT,
  WITCH_RITUAL_DRAIN_HP,
  WITCH_RITUAL_DRAIN_SEC,
  WITCH_RITUAL_DURATION_SEC,
  WITCH_RITUAL_FIRST_TICK_SEC,
  witchRitualEntryClock,
  witchRitualContains,
} from '../src/engine/warriors/constants/witch_skills';
import { currentMoveSpeed } from '../src/engine/movement';
import { QUICK_STEP_AUTO_TRIGGER_LEAD_SEC, QUICK_STEP_COOLDOWN_SEC, QUICK_STEP_DODGE_DIST, QUICK_STEP_SOS_COOLDOWN_SEC, SOS_CHANNEL_MAX_SEC, SOS_CRAMP_SEC, SOS_MIN_CHANNEL_SEC, VOLT_BALL_DAMAGE, VOLT_BALL_SOS_DAMAGE } from '../src/engine/warriors/constants/fastboy_skills';
import { getCourtBounds } from '../src/engine/deathmatch';
import {
  GK_DEFLECT_SPEED_MULT,
  GK_PARRY_BASE_DEG,
  GK_PARRY_EDGE_DEG,
  GK_PARRY_MAX_HITS,
  GK_PARRY_OFFSET_DEG,
  GK_SWORD_GROUND_SEC,
  GK_SWORD_SPEED,
  GK_SWORD_STICK_Z,
  GODS_HAND_COOLDOWN_SEC,
  GODS_HAND_DAMAGE,
  GODS_HAND_EDGE_X,
  GODS_HAND_LAUNCH_SEC,
  GODS_HAND_LINGER_SEC,
  GODS_HAND_PUNCH_HALF_WIDTH,
  GODS_HAND_PUNCH_X,
  GODS_HAND_RADIUS,
  GODS_HAND_RAISE_SEC,
  GODS_HAND_TELEGRAPH_SEC,
} from '../src/engine/warriors/constants/gods_knight_skills';
import {
  BONE_WALL_HALF_DEPTH,
  BONE_WALL_HALF_WIDTH,
  BONE_WALL_HITS_BONUS,
  BONE_WALL_MAX_HITS,
  REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC,
  REQUIEM_QW_UNLOCK_SEC,
  REQUIEM_REVIVE_INTERVAL_SEC,
  REQUIEM_SKELETON_SPEED_MULT,
  SKELETON_MAX_PER_TEAM,
  SKELETON_RADIUS,
  SKELETON_SPEED,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN,
  SKELLY_BALL_RADIUS,
  SKELLY_BALL_SPEED,
  SKELLY_NON_BACKWALL_BOUNCE_MAX,
  SKELLY_NON_BACKWALL_BOUNCE_MIN,
  SKULL_BOUNCE_LATERAL_SPREAD,
  SKULL_BURN_SEC,
  SKULL_MAX_PER_TEAM,
  SKULL_TRANSITION_SEC,
} from '../src/engine/warriors/constants/skelly_belly_skills';
import { fireVoltBall, quickStepThreats } from '../src/engine/warriors/fastboy';
import { DEFAULT_WARRIOR_ID, getWarriorDefinition, PLAYABLE_WARRIOR_IDS } from '../src/engine/warriors/registry';
import { requiemInEffect } from '../src/engine/warriors/skellyBelly';
import { canCancelSunray, fighterSunrayBeam, sunrayTickDamage } from '../src/engine/warriors/sunray';
import { GameInputController, duelLocalTeamOf, duelModeOf, type DuelControllers } from '../src/game/input';
import { GameSession } from '../src/game/session';
import { shouldShowCombatEvent, shouldShowOverheadTip } from '../src/game/tipsLevel';
import { turnAboutCourt, viewAzimuthFor } from '../src/scene/cameraView';
import {
  GODS_HAND_BEAM_HEIGHT,
  GODS_HAND_REQUIEM_MIST_REACH,
  GODS_HAND_REQUIEM_RIDERS,
  GODS_HAND_REQUIEM_RIM_SKULLS,
  GODS_HAND_REQUIEM_RING_REACH,
  GODS_HAND_REQUIEM_RING_SEC,
  GODS_HAND_REQUIEM_SKULLS,
  GODS_HAND_REQUIEM_SWIRL_IN,
  GODS_HAND_REQUIEM_SWIRL_OUT,
  GODS_HAND_REQUIEM_WISPS,
  godsHandRequiemBoosted,
  godsHandRequiemRimSkull,
  godsHandRequiemRings,
  godsHandRequiemSkull,
  godsHandRequiemWisp,
  type GodsHandRequiemFrame,
} from '../src/scene/godsHandRequiemVisuals';
import {
  MUD_BLOBS,
  MUD_BREAK_SEC,
  MUD_CLODS,
  MUD_DROPS,
  mudBurstZ,
  mudClodFrame,
  mudDropFrame,
  mudPuddleFrame,
  mudSurface,
  type MudBit,
} from '../src/scene/mudPuddleVisuals';
import { stagePedestal, stagePose } from '../src/scene/turntable';
import {
  REQUIEM_BOOST_POP_SEC,
  REQUIEM_FADE_IN_SEC,
  REQUIEM_FADE_OUT_SEC,
  REQUIEM_HOP_FADE_SHARE,
  REQUIEM_HOP_FLASH_SHARE,
  REQUIEM_HOP_HEIGHT,
  REQUIEM_POP_RING_GROW,
  RequiemFadeBook,
  requiemBoostPop,
  requiemHaloReach,
  requiemHopFizzle,
  requiemHopFrame,
  requiemPopRing,
  requiemPusherCount,
  requiemPusherLayout,
  requiemPusherPose,
  requiemShotGlow,
  requiemSkeletonGlow,
  stepRequiemFade,
  type RequiemPusherSpot,
} from '../src/scene/requiemBoostVisuals';
import {
  createRequiemSpawnerView,
  requiemSpawnerGhost,
  requiemSpawnerMark,
  stepRequiemSpawnerView,
} from '../src/scene/requiemSpawnerVisuals';
import {
  SUNRAY_REQUIEM_SKULLS,
  SUNRAY_REQUIEM_TIP_SKULLS,
  SUNRAY_REQUIEM_WISPS,
  sunrayRequiemBeat,
  sunrayRequiemBoosted,
  sunrayRequiemFlare,
  sunrayRequiemSkull,
  sunrayRequiemTipSkull,
  sunrayRequiemWisp,
  type SunrayRequiemFrame,
} from '../src/scene/sunrayRequiemVisuals';
import {
  TENTACLE_REQUIEM_SKULLS,
  TENTACLE_REQUIEM_TIP_SKULLS,
  TENTACLE_REQUIEM_WISPS,
  tentacleRequiemBoosted,
  tentacleRequiemSkull,
  tentacleRequiemTipFx,
  tentacleRequiemTipPose,
  tentacleRequiemTipSkull,
  tentacleRequiemWisp,
  type TentacleRequiemFrame,
} from '../src/scene/tentacleRequiemVisuals';
import { skeletonBallTracker } from '../src/scene/skeletonBallVisuals';
import {
  buildJobs as buildSimJobs,
  DEFAULT_2V2_GAMES,
  DEFAULT_GAMES as DEFAULT_SIM_GAMES,
  listDuos,
  listTeamMatchups,
  parseLineup,
  parseOptions as parseSimOptions,
  type MatchJob as SimJob,
} from './ai-sim.ts';
import {
  buildReportJobs,
  installReportHooks,
  listLineups,
  parseReportOptions,
  playReportMatch,
  switchSkillOff,
  uninstallReportHooks,
} from './report-2v2.ts';
import {
  checkTeamNets,
  flatOf,
  rosterDuos as trainerDuos,
  teamCheckJobs,
  teamRoundJobs,
  teamWeightsFile,
  trainTeamNetworksInline,
  type TeamTrainOptions,
} from './train-ai-2v2.ts';
import { mulberry32 } from './train-ai.ts';

type Sim = GameSimulation;
/** A 2v2 roster in slot order [A0, B0, A1, B1] */
type Lineup = readonly [string, string, string, string];
type InputsBySlot = Readonly<Record<number, PlayerInput>>;
type DownEvent = Extract<SimEvent, { type: 'fighter_down' }>;
type CostEvent = Extract<SimEvent, { type: 'hp_cost' }>;
type HitEvent = Extract<SimEvent, { type: 'hit' }>;

const DT = SIMULATION_STEP_SEC;
const SKILL_SLOTS = ['q', 'w', 'e'] as const;
const IDLE: PlayerInput = createEmptyPlayerInput();
const PRESS_W: PlayerInput = { ...IDLE, w: true };
const CAST_E: PlayerInput = { ...IDLE, ult: true };
/** How far off a shot's line a body's center may be and still be reached (a plain ball on a fighter) */
const BALL_REACH = FIGHTER_RADIUS + STANDARD_ATTACK_RADIUS;
/** The optional fields only a 2v2 writes (a 1v1 state never carries them) */
const TEAM_ONLY_KEYS = [
  'ownerSlot',
  'skeletonSlot',
  'targetSlot',
  'quickSteppedBy',
  'quickSteppedBy2',
  'sosAllyQuickStepCooldown',
  'boarBrawlWith',
  'demzoGulpSunSlot',
  'knockbackBySlot',
  'witchAllyDrainTimer',
] as const;

function close(actual: number, expected: number, label: string, eps = 1e-9): void {
  assert.ok(Math.abs(actual - expected) <= eps, `${label}: ${actual} vs ${expected}`);
}

/** A 2v2 on the playing phase, Classic unless asked (nothing fires by itself) */
function teamRig(lineup: Lineup, mode: GameplayMode = 'classic'): { sim: Sim; f: FighterState[] } {
  const sim = new GameSimulation(lineup);
  sim.reset(lineup, 'playing', mode);
  sim.drainEvents();
  return { sim, f: [0, 1, 2, 3].map((slot) => sim.getFighterById(slot)) };
}

/** One input per slot: `inputs` where given, idle elsewhere */
function slotInputs(count: number, inputs: InputsBySlot = {}): PlayerInput[] {
  return Array.from({ length: count }, (_, slot) => inputs[slot] ?? IDLE);
}

/** Steps `ticks` fixed steps, returning every event */
function stepTicks(sim: Sim, ticks: number, inputs: InputsBySlot = {}): SimEvent[] {
  const all: SimEvent[] = [];
  const count = sim.getState().fighters.length;
  for (let i = 0; i < ticks; i++) {
    sim.stepWithInputs(slotInputs(count, inputs), DT);
    all.push(...sim.drainEvents());
  }
  return all;
}

/** Steps until `done` holds after a step (at most `max` steps), returning every event */
function stepUntil(sim: Sim, max: number, done: () => boolean, inputs: InputsBySlot = {}): SimEvent[] {
  const all: SimEvent[] = [];
  const count = sim.getState().fighters.length;
  for (let i = 0; i < max; i++) {
    sim.stepWithInputs(slotInputs(count, inputs), DT);
    all.push(...sim.drainEvents());
    if (done()) break;
  }
  return all;
}

/** Steps through any hitstop freeze, so the next step moves time again */
function clearHitstop(sim: Sim): void {
  stepUntil(sim, 60, () => sim.getState().hitstopTimer <= 0);
  assert.equal(sim.getState().hitstopTimer, 0);
}

/** A plain ball of `thrower`'s flying straight down x = `laneX` at `target`'s side, `gap` short of `target`'s z */
function ballAt(
  sim: Sim,
  thrower: FighterState,
  laneX: number,
  target: { readonly z: number },
  gap: number,
  speed = 8,
): Projectile {
  const proj = sim.spawnStandardAttack(thrower);
  const dir = Math.sign(target.z - thrower.z) || 1;
  proj.x = laneX;
  proj.z = target.z - dir * gap;
  proj.vx = 0;
  proj.vz = dir * speed;
  proj.homingPhase = undefined;
  proj.spreadLane = undefined;
  return proj;
}

function alive(sim: Sim, proj: Projectile): boolean {
  return sim.getState().projectiles.includes(proj);
}

/** A shot's hitbox covers a fighter's body right now (the sim's own overlap test) */
function covers(proj: Projectile, f: FighterState): boolean {
  const dx = proj.x - f.x;
  const dz = proj.z - f.z;
  const r = proj.radius + f.radius;
  return proj.halfWidth !== undefined
    ? Math.abs(dx) <= proj.halfWidth + f.radius && Math.abs(dz) <= r
    : dx * dx + dz * dz <= r * r;
}

/**
 * Knocks `victim` out (from 1 HP) with one of `thrower`'s balls, set beside them level with their
 * body (clear of anything standing in front of them), returning the steps' events
 */
function knockOut(sim: Sim, victim: FighterState, thrower: FighterState): SimEvent[] {
  victim.hp = 1;
  const proj = ballAt(sim, thrower, victim.x + 0.8, victim, 0);
  assert.ok(covers(proj, victim), 'The finishing ball is on them');
  const events = stepUntil(sim, 60, () => victim.hp <= 0);
  assert.equal(victim.hp, 0, `${victim.warriorId} (slot ${victim.id}) is knocked out`);
  return events;
}

const downs = (events: readonly SimEvent[]): DownEvent[] =>
  events.filter((e): e is DownEvent => e.type === 'fighter_down');

/** Everything a replay must reproduce: the full network snapshot plus the step's events */
/** Keys in name order: a field set again after a snapshot moves to the end of its object, which is no difference in play */
function sortedKeys(_key: string, value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

function digestOf(sim: Sim, events: readonly SimEvent[]): string {
  return createHash('sha1').update(JSON.stringify(sim.exportSnapshot(), sortedKeys)).update(JSON.stringify(events)).digest('hex');
}

function assertSameRun(a: readonly string[], b: readonly string[], label: string): void {
  assert.equal(a.length, b.length, `${label}: same length`);
  const drift = a.findIndex((d, i) => d !== b[i]);
  assert.equal(drift, -1, `${label}: drifted at step ${drift}`);
}

/**
 * 2v2 court: the 1v1 court is built from the untouched constants; a 2v2 court is 1.2x as wide (side
 * walls and the lane fighters walk scale together), with two evenly spaced spawns a side on their own
 * baseline; resets switch between the two courts both ways.
 */
export function verifyTeamCourt(): string {
  assert.deepEqual(
    [COURT_1V1.width, COURT_1V1.halfWidth, COURT_1V1.playerMinX, COURT_1V1.playerMaxX],
    [ARENA_WIDTH, ARENA_HALF_WIDTH, PLAYER_MIN_X, PLAYER_MAX_X],
    'The 1v1 court is the constants themselves',
  );
  const duel = new GameSimulation(['cat', 'boar']);
  duel.reset(['cat', 'boar'], 'playing', 'classic');
  assert.equal(duel.getCourt(), COURT_1V1, 'A 1v1 plays the 1v1 court');
  assert.equal(duel.isTeamMatch(), false);
  assert.deepEqual(
    duel.getState().fighters.map((f) => [f.x, f.z]),
    [
      [0, P1_BASELINE_Z],
      [0, P2_BASELINE_Z],
    ],
    '1v1 spawns unchanged',
  );

  const lineup: Lineup = ['cat', 'boar', 'witch', 'demzo'];
  const { sim, f } = teamRig(lineup);
  const court = sim.getCourt();
  assert.equal(court, COURT_2V2, 'A 2v2 plays the team court');
  assert.equal(sim.isTeamMatch(), true);
  close(court.width / COURT_1V1.width, 1.2, 'The 2v2 court is 1.2x as wide (+20%)');
  close(court.width, ARENA_WIDTH * 1.2, '2v2 width');
  close(court.halfWidth, ARENA_HALF_WIDTH * 1.2, 'Its side walls');
  close(court.playerMinX, PLAYER_MIN_X * 1.2, 'Its lane (left)');
  close(court.playerMaxX, PLAYER_MAX_X * 1.2, 'Its lane (right)');

  for (const team of [0, 1] as const) {
    const [first, second] = TEAM_SLOTS[team].map((slot) => f[slot]);
    for (const g of [first, second]) {
      assert.equal(g.team, team, `Slot ${g.id} is on Team ${team}`);
      assert.equal(teamOfSlot(g.id), team);
      assert.equal(g.z, team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z, `Slot ${g.id} starts on its own baseline`);
      assert.equal(g.x, spawnXForSlot(g.id, court));
      close(Math.abs(g.x), court.halfWidth / 2, `Slot ${g.id} starts mid-way across its half`);
    }
    assert.equal(first.x, -second.x, `Team ${team}'s two spawns mirror each other`);
    // Each team's first warrior on its own left (Team A faces -z: -x; Team B faces +z: +x)
    assert.equal(Math.sign(first.x), team === 0 ? -1 : 1, `Team ${team}'s first warrior on its own left`);
  }

  // Walking: out past the 1v1 lane, stopped at the 2v2 one (both ends)
  stepTicks(sim, 240, { 0: { ...IDLE, moveX: 1 }, 1: { ...IDLE, moveX: -1 } });
  close(f[0].x, court.playerMaxX, 'Walks out to the 2v2 lane end');
  assert.ok(f[0].x > PLAYER_MAX_X, 'Beyond the 1v1 lane');
  close(f[1].x, court.playerMinX, 'And to the other end');
  stepTicks(duel, 240, { 0: { ...IDLE, moveX: 1 } });
  assert.equal(duel.getFighterById(0).x, PLAYER_MAX_X, 'The 1v1 lane end is where it was');

  // Resets switch courts (and per-fighter bookkeeping) both ways
  sim.reset(['cat', 'boar'], 'playing', 'classic');
  assert.equal(sim.getCourt(), COURT_1V1, 'Reset to a 1v1: the 1v1 court');
  assert.deepEqual(
    sim.getState().fighters.map((g) => g.x),
    [0, 0],
  );
  assert.equal(sim.getLastInputs().length, 2);
  sim.reset(lineup, 'playing', 'classic');
  assert.equal(sim.getCourt(), COURT_2V2, 'Reset to a 2v2: the team court');
  assert.equal(sim.getState().fighters.length, 4);
  assert.equal(sim.getLastInputs().length, 4);
  return `1v1 ${COURT_1V1.width} wide (the constants) / 2v2 ${court.width.toFixed(1)} (x${(court.width / COURT_1V1.width).toFixed(2)}), lane +/-${court.playerMaxX.toFixed(2)} (1v1 +/-${PLAYER_MAX_X}), spawns +/-${(court.halfWidth / 2).toFixed(1)} a side; resets switch courts`;
}

/**
 * Teammates: no unit collision (stacked teammates stay stacked, crossing teammates walk exactly as if
 * alone) and zero friendly fire: an ally's ball, Ink glob, Hellfire Firestorm and Sunray pass through a
 * teammate (and a teammate's Winion) harmlessly, while the same shots from an enemy land.
 */
export function verifyTeamPassThroughNoFriendlyFire(): string {
  const lineup: Lineup = ['gods_knight', 'cat', 'fastboy', 'witch'];
  // Stacked: never pushed apart
  {
    const { sim, f } = teamRig(lineup);
    f[0].x = 0.5;
    f[2].x = 0.5;
    stepTicks(sim, 30);
    assert.deepEqual([f[0].x, f[0].z, f[2].x, f[2].z], [0.5, P1_BASELINE_Z, 0.5, P1_BASELINE_Z], 'Stacked teammates are never pushed apart');
  }
  // Crossing: each walks through the other exactly as with nobody in the way
  let crossTick = -1;
  {
    const walk = (x0: number, x2: number): Array<[number, number]> => {
      const { sim, f } = teamRig(lineup);
      f[0].x = x0;
      f[2].x = x2;
      const path: Array<[number, number]> = [];
      for (let i = 0; i < 40; i++) {
        stepTicks(sim, 1, { 0: { ...IDLE, moveX: 1 }, 2: { ...IDLE, moveX: -1 } });
        path.push([f[0].x, f[2].x]);
      }
      return path;
    };
    const crossing = walk(-2, 2);
    // Controls: the other teammate held against the wall behind the walker
    const aloneA0 = walk(-2, COURT_2V2.playerMinX);
    const aloneA1 = walk(COURT_2V2.playerMaxX, 2);
    for (let i = 0; i < crossing.length; i++) {
      assert.equal(crossing[i][0], aloneA0[i][0], `A1 walks through as if alone (step ${i})`);
      assert.equal(crossing[i][1], aloneA1[i][1], `A2 walks through as if alone (step ${i})`);
    }
    crossTick = crossing.findIndex(([a, b]) => a > b);
    assert.ok(crossTick > 0, 'They passed straight through each other');
  }
  // An ally's ball through a teammate, and through a teammate's Winion
  {
    const { sim, f } = teamRig(['cat', 'gods_knight', 'witch', 'fastboy']);
    const [cat, foe, witch] = f;
    assert.ok(sim.summonWinion(witch), 'Her Winion stands in front of her');
    const winion = sim.getState().winions.find((w) => w.active && (w.ownerSlot ?? w.ownerTeam) === witch.id)!;
    sim.drainEvents();
    // (her Winion's eyeball out of the way)
    for (const p of [...sim.getState().projectiles]) sim.removeProjectile(p);
    const throughMate = sim.spawnStandardAttack(cat);
    throughMate.x = witch.x + 0.3;
    throughMate.z = witch.z + 0.2;
    throughMate.vx = 0;
    throughMate.homingPhase = undefined;
    assert.ok(throughMate.vz < 0 && covers(throughMate, witch), "The ally's ball starts on her");
    const events = stepUntil(sim, 90, () => throughMate.z < winion.z - 2);
    assert.equal(witch.hp, witch.maxHp, "An ally's ball through a teammate deals nothing");
    assert.ok(winion.active && winion.hp > 0, "nor to the teammate's Winion");
    assert.ok(alive(sim, throughMate), 'It flies on');
    assert.equal(events.filter((e) => e.type === 'hit' || e.type === 'winion_death').length, 0, 'No hit at all');
    // Control: the same from an enemy lands on both
    const atWinion = ballAt(sim, foe, winion.x, winion, 0.2);
    stepUntil(sim, 30, () => !alive(sim, atWinion));
    assert.equal(winion.active, false, "An enemy ball kills the Winion");
    clearHitstop(sim);
    const atWitch = ballAt(sim, foe, witch.x + 0.8, witch, 0);
    stepUntil(sim, 30, () => !alive(sim, atWitch));
    assert.ok(witch.hp < witch.maxHp, 'An enemy ball hits her');
  }
  // An ally's Ink glob
  {
    const { sim, f } = teamRig(['hentopius', 'witch', 'gods_knight', 'fastboy']);
    const [hen, , mate] = f;
    const glob = sim.spawnInkGlob(hen);
    glob.x = mate.x;
    glob.z = mate.z + 0.2;
    glob.vx = 0;
    glob.homingPhase = undefined;
    assert.ok(covers(glob, mate), 'The glob starts on his teammate');
    stepUntil(sim, 60, () => glob.z < mate.z - 3);
    assert.equal(mate.hp, mate.maxHp, "An ally's Ink deals nothing");
    assert.equal(mate.inkStacks, 0, 'and inks nobody on its own side');
    assert.ok(alive(sim, glob), 'It flies on');
  }
  // An ally's Hellfire Firestorm creeping over a teammate in front of him
  let burnedOver = 0;
  {
    const { sim, f } = teamRig(['demzo', 'witch', 'gods_knight', 'fastboy']);
    const [demzo, , mate] = f;
    demzo.x = 0;
    mate.x = 0;
    mate.z = demzo.z - 1.5;
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 0: CAST_E });
    const columns = sim.getState().projectiles.filter((p) => p.visualType === 'demzo_hellfire');
    assert.equal(columns.length, 3, 'E casts the Firestorm');
    stepUntil(sim, 600, () => {
      if (columns.some((c) => alive(sim, c) && covers(c, mate))) burnedOver += 1;
      return columns.every((c) => !alive(sim, c) || c.z < mate.z - 4);
    });
    assert.ok(burnedOver > 30, `The columns crept right over him (${burnedOver} steps)`);
    assert.equal(mate.hp, mate.maxHp, "An ally's Hellfire never burns a teammate");
    assert.equal(mate.hellfireBurnTimer, 0, 'nor sets him burning');
  }
  // An ally's Sunray through a teammate standing in the beam (the enemy behind him burns)
  {
    const { sim, f } = teamRig(['sun', 'witch', 'gods_knight', 'fastboy']);
    const [sun, foe, mate, other] = f;
    sun.x = 0;
    mate.x = 0;
    mate.z = sun.z - 2;
    foe.x = 0;
    other.x = COURT_2V2.playerMinX;
    sun.ultCooldown = 0;
    stepTicks(sim, 1, { 0: CAST_E });
    assert.ok(sun.sunrayTimer > 0, 'E casts the Sunray');
    stepTicks(sim, 90);
    assert.ok(foe.hp < foe.maxHp, 'The enemy in the beam burns');
    assert.equal(mate.hp, mate.maxHp, 'The teammate in the same beam does not');
    assert.equal(mate.sunrayStacks, 0, 'No beam hits on him');
  }
  return `stacked teammates never pushed; crossing teammates walk as if alone (passed through at step ${crossTick}); ally ball / Winion / Ink / Hellfire (${burnedOver} steps over him) / Sunray: 0 friendly damage, enemy controls land`;
}

/**
 * Shared hitboxes: one wide hit over both living enemies hits each of them on its own (same tick,
 * full damage, individual Ink stacks and Sunray hits): an Ink glob, the Hellfire Firestorm's center column and
 * a Sunray beam.
 */
export function verifyTeamSharedHitboxes(): string {
  /** Steps until both `targets` took damage, returning the tick each was first hurt on */
  const firstHurt = (sim: Sim, targets: readonly FighterState[], max: number, onHurt?: () => void): number[] => {
    const at = targets.map(() => -1);
    stepUntil(sim, max, () => {
      targets.forEach((t, i) => {
        if (at[i] < 0 && t.hp < t.maxHp) {
          at[i] = sim.getState().tick;
          onHurt?.();
        }
      });
      return at.every((tick) => tick >= 0);
    });
    assert.ok(at.every((tick) => tick >= 0), 'Both enemies hit');
    return at;
  };

  // Ink glob (a wide U-shaped splash) over both
  let inkReport = '';
  {
    const { sim, f } = teamRig(['hentopius', 'cat', 'gods_knight', 'witch']);
    const [hen, e1, mate, e2] = f;
    hen.x = 0;
    mate.x = COURT_2V2.playerMaxX;
    e1.x = -0.7;
    e2.x = 0.7;
    const glob = sim.spawnInkGlob(hen);
    glob.x = 0;
    glob.z = e1.z + 2;
    glob.vx = 0;
    glob.homingPhase = undefined;
    assert.ok(glob.vz < 0, 'Flying at Team B');
    for (const e of [e1, e2]) assert.ok(Math.abs(e.x - glob.x) <= (glob.halfWidth ?? 0) + e.radius, 'Its width covers both lanes');
    const [t1, t2] = firstHurt(sim, [e1, e2], 60);
    assert.equal(t1, t2, 'The same glob hits both on the same tick');
    for (const e of [e1, e2]) {
      assert.equal(e.maxHp - e.hp, INK_BASE_DAMAGE, `${e.warriorId} takes the glob's full damage`);
      assert.equal(e.inkStacks, 1, `${e.warriorId} takes its own Ink stack`);
    }
    assert.equal(alive(sim, glob), false, 'Spent after landing');
    inkReport = `Ink -${INK_BASE_DAMAGE} each @tick ${t1}`;
  }

  // Hellfire Firestorm: its center column reaches both, side by side on their baseline
  let fireReport = '';
  {
    const { sim, f } = teamRig(['demzo', 'cat', 'gods_knight', 'witch']);
    const [demzo, e1, mate, e2] = f;
    demzo.x = 0;
    mate.x = COURT_2V2.playerMaxX;
    e1.x = -0.3;
    e2.x = 0.3;
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 0: CAST_E });
    const columns = sim.getState().projectiles.filter((p) => p.visualType === 'demzo_hellfire');
    assert.equal(columns.length, 3, 'E casts the Firestorm');
    const center = columns.find((c) => c.spreadLane === 0);
    assert.ok(center, 'Its center column');
    let coveredBy: string[] = [];
    const [t1, t2] = firstHurt(sim, [e1, e2], 900, () => {
      coveredBy = [e1, e2].map((e) =>
        columns
          .filter((c) => alive(sim, c) && covers(c, e))
          .map((c) => String(c.spreadLane))
          .join(','),
      );
    });
    assert.equal(t1, t2, 'The center column burns both on the same tick');
    assert.deepEqual(coveredBy, ['0', '0'], 'Only the center column is on them: one hitbox, two hits');
    for (const e of [e1, e2]) assert.equal(e.maxHp - e.hp, HELLFIRE_TICK_DAMAGE, `${e.warriorId} takes a full Hellfire tick`);
    fireReport = `Hellfire center column -${HELLFIRE_TICK_DAMAGE} each @tick ${t1}`;
  }

  // Sunray: one beam over two enemies, both taking flat damage
  let rayReport = '';
  {
    const { sim, f } = teamRig(['sun', 'cat', 'gods_knight', 'witch']);
    const [sun, e1, mate, e2] = f;
    sun.x = 0;
    mate.x = COURT_2V2.playerMaxX;
    e1.x = 0;
    e2.x = 0.3;
    sun.ultCooldown = 0;
    stepTicks(sim, 1, { 0: CAST_E });
    assert.ok(sun.sunrayTimer > 0, 'E casts the Sunray');
    const [t1, t2] = firstHurt(sim, [e1, e2], 120);
    assert.equal(t1, t2, 'The beam ticks on both on the same tick');
    for (const e of [e1, e2]) {
      assert.equal(e.maxHp - e.hp, sunrayTickDamage(0), `${e.warriorId} takes the flat tick`);
      assert.equal(e.sunrayStacks, 1, `${e.warriorId} gains its own stack`);
    }
    rayReport = `Sunray -${sunrayTickDamage(0)} each @tick ${t1}`;
  }
  return `${inkReport}; ${fireReport}; ${rayReport}`;
}

/**
 * Witch · Ritual in a 2v2, shared benefit = shared cost: her living teammate inside her circle gets the
 * Ritual's faster Q / W cooldowns and pays for them the way she does, their share of her HP trade
 * (ritualAllyCostShare: the same speed-up, so the same WITCH_RITUAL_DRAIN_HP every
 * WITCH_RITUAL_DRAIN_SEC, the first one WITCH_RITUAL_FIRST_TICK_SEC after each step in), on their own
 * clock that pauses while they are out of the circle and never takes them below 1 HP. Her own drain is her 1v1 rule. An enemy standing in it gets nothing and pays
 * nothing; once she is down (the circle ends with her) her teammate is back to the normal rate and
 * pays nothing.
 */
export function verifyTeamWitchRitual(): string {
  const share = ritualAllyCostShare(WITCH_RITUAL_COOLDOWN_MULT);
  assert.equal(share, 1, 'Her teammate gets her speed-up, so pays her share of the HP');
  close(
    share,
    ritualCooldownGainPerSec(WITCH_RITUAL_COOLDOWN_MULT) / ritualCooldownGainPerSec(WITCH_RITUAL_COOLDOWN_MULT),
    'The share is their cooldown gain over hers',
  );
  close(ritualAllyCostShare(1), 0, 'No speed-up, no cost');
  const allyPeriod = WITCH_RITUAL_DRAIN_SEC / share;
  const periodTicks = Math.ceil((allyPeriod - 1e-6) / DT);
  const drainTicks = Math.ceil((WITCH_RITUAL_DRAIN_SEC - 1e-6) / DT);
  assert.ok(
    WITCH_RITUAL_DURATION_SEC > (Math.max(periodTicks, drainTicks) + 10 + 30 + periodTicks + 5) * DT,
    'The circle outlasts the timeline below',
  );

  const { sim, f } = teamRig(['witch', 'cat', 'gods_knight', 'boar']);
  const [witch, cat, ally, boar] = f;
  witch.ultCooldown = 0;
  stepTicks(sim, 1, { 0: CAST_E });
  assert.equal(witch.witchRitualActive, true, 'E casts the Ritual Circle');
  assert.equal(witch.witchAllyDrainTimer, witchRitualEntryClock(), "A new circle starts her teammate's drain clock over");
  const cx = witch.witchRitualX;
  const cz = witch.witchRitualZ;
  ally.x = cx + 0.5;
  ally.z = cz;
  cat.x = cx - 0.5;
  cat.z = cz;
  assert.ok(witchRitualContains(witch.x, witch.z, cx, cz), 'She stands in it');
  assert.ok(witchRitualContains(ally.x, ally.z, cx, cz), 'Her teammate stands in it');
  assert.ok(witchRitualContains(cat.x, cat.z, cx, cz), 'An enemy stands in it too');
  assert.ok(!witchRitualContains(boar.x, boar.z, cx, cz), 'The other enemy is far outside');

  const start = 4;
  for (const g of [ally, cat, boar]) g.qCooldown = start;
  ally.wCooldown = start;
  cat.wCooldown = start;
  const hp = { witch: witch.hp, ally: ally.hp, cat: cat.hp, boar: boar.hp };
  // Long enough for a drain each, and a little of his next one
  const ticks = Math.ceil(Math.max(allyPeriod, WITCH_RITUAL_DRAIN_SEC) / DT) + 10;
  assert.ok((ticks * DT) / WITCH_RITUAL_COOLDOWN_MULT < start, 'No cooldown runs out meanwhile');
  const events = stepTicks(sim, ticks);
  const buffed = start - (ticks * DT) / WITCH_RITUAL_COOLDOWN_MULT;
  const normal = start - ticks * DT;
  close(ally.qCooldown, buffed, "Her teammate's Q cooldown runs at the Ritual's rate", 1e-6);
  close(ally.wCooldown, buffed, "and his W's", 1e-6);
  close(cat.qCooldown, normal, 'An enemy in her circle gets nothing (Q)', 1e-6);
  close(cat.wCooldown, normal, 'An enemy in her circle gets nothing (W)', 1e-6);
  close(boar.qCooldown, normal, 'Nor one outside it', 1e-6);
  // Both pay the first ritual tick, then a drain each WITCH_RITUAL_DRAIN_SEC inside
  const drains = Math.floor((witchRitualEntryClock() + ticks * DT + 1e-6) / WITCH_RITUAL_DRAIN_SEC);
  const allyDrains = Math.floor((witchRitualEntryClock() + ticks * DT * share + 1e-6) / WITCH_RITUAL_DRAIN_SEC);
  assert.ok(drains >= 1 && allyDrains >= 1, 'At least one drain went by for each');
  assert.equal(witch.hp, hp.witch - drains * WITCH_RITUAL_DRAIN_HP, 'The Witch pays the Ritual HP (her 1v1 rule)');
  assert.equal(ally.hp, hp.ally - allyDrains * WITCH_RITUAL_DRAIN_HP, 'Her teammate in it pays the same drain');
  assert.equal(cat.hp, hp.cat, 'The enemy in it pays nothing');
  assert.equal(boar.hp, hp.boar, 'Nor does the one outside');
  const costs = events.filter((e): e is CostEvent => e.type === 'hp_cost');
  const allyCosts = costs.filter((e) => e.slot === ally.id);
  const witchCosts = costs.filter((e) => e.slot === witch.id);
  assert.equal(allyCosts.length, allyDrains, "One hp_cost per drain of his");
  assert.equal(witchCosts.length, drains, 'One hp_cost per drain of hers');
  assert.equal(costs.length, allyDrains + drains, 'Nobody else pays');
  for (const e of allyCosts) {
    assert.equal(e.team, ally.team);
    assert.equal(e.sourceSlot, witch.id, "His drain names her circle");
    assert.equal(e.label, 'RITUAL');
    assert.equal(e.amount, WITCH_RITUAL_DRAIN_HP);
  }
  for (const e of witchCosts) assert.equal(e.sourceSlot, witch.id, 'Hers names her own circle');

  // Out of the circle: the normal rate, no drain, and his clock waits at the first ritual tick, or closer
  const clockIn = witch.witchAllyDrainTimer ?? 0;
  close(clockIn, witchRitualEntryClock() + ticks * DT * share - allyDrains * WITCH_RITUAL_DRAIN_SEC, 'His clock runs on from the last drain', 1e-9);
  const held = witchRitualEntryClock(clockIn);
  ally.x = cx + 3;
  assert.ok(!witchRitualContains(ally.x, ally.z, cx, cz));
  assert.ok(witchRitualContains(witch.x, witch.z, cx, cz));
  ally.qCooldown = start;
  ally.wCooldown = start;
  const hpOut = ally.hp;
  stepTicks(sim, 30);
  close(ally.qCooldown, start - 30 * DT, 'Outside her circle: the normal rate', 1e-6);
  close(ally.wCooldown, start - 30 * DT, 'Witch inside cannot speed up a teammate outside', 1e-6);
  assert.equal(ally.hp, hpOut, 'and no drain');
  assert.equal(witch.witchAllyDrainTimer, held, 'His clock pauses outside');
  // Back in: the next drain is the first ritual tick, at most WITCH_RITUAL_FIRST_TICK_SEC away
  ally.x = cx + 0.5;
  witch.x = cx + 3;
  assert.ok(!witchRitualContains(witch.x, witch.z, cx, cz));
  ally.qCooldown = ally.wCooldown = start;
  let clock = held;
  let expectTicks = 0;
  while (clock < WITCH_RITUAL_DRAIN_SEC - 1e-6) {
    clock += DT * share;
    expectTicks += 1;
  }
  let backIn = 0;
  const hpBackIn = ally.hp;
  stepUntil(sim, periodTicks + 5, () => {
    backIn += 1;
    return ally.hp < hpBackIn;
  });
  assert.equal(backIn, expectTicks, 'Back in, he burns on the first ritual tick');
  const reentryCooldown = start - backIn * DT / WITCH_RITUAL_COOLDOWN_MULT;
  close(ally.qCooldown, reentryCooldown, 'Teammate inside keeps Q acceleration after Witch leaves', 1e-6);
  close(ally.wCooldown, reentryCooldown, 'Teammate inside keeps W acceleration after Witch leaves', 1e-6);
  assert.ok(backIn * DT <= WITCH_RITUAL_FIRST_TICK_SEC / share + 1e-6, 'Never later than that');
  assert.equal(ally.hp, hpBackIn - WITCH_RITUAL_DRAIN_HP);

  // She goes down: the circle goes with her; back inside it buffs nobody and drains nobody
  cat.x = PLAYER_MIN_X;
  cat.z = P2_BASELINE_Z;
  knockOut(sim, witch, boar);
  assert.equal(witch.witchRitualActive, false, 'Her circle ends with her');
  clearHitstop(sim);
  ally.x = cx + 0.5;
  ally.qCooldown = start;
  const hpAfter = ally.hp;
  const after = stepTicks(sim, 30);
  close(ally.qCooldown, start - 30 * DT, 'Once she is down, her old spot buffs nobody', 1e-6);
  stepTicks(sim, periodTicks + 2);
  assert.equal(ally.hp, hpAfter, 'and drains nobody');
  assert.ok(!after.some((e) => e.type === 'hp_cost'));
  const floor = verifyRitualShareFloor();
  return `teammate in her circle: Q / W x${(1 / WITCH_RITUAL_COOLDOWN_MULT).toFixed(1)} for -${WITCH_RITUAL_DRAIN_HP} HP / ${allyPeriod}s (share ${share}; enemy in it x1.0, -0); Witch -${drains * WITCH_RITUAL_DRAIN_HP} HP, teammate -${allyDrains * WITCH_RITUAL_DRAIN_HP} HP by ${(ticks * DT).toFixed(2)}s; burned ${(backIn * DT).toFixed(2)}s after stepping back in; ${floor}; after her KO x1.0, -0`;
}

/** The Ritual's share never knocks anyone out: at 1 HP her teammate keeps the speed-up for free, as she does */
function verifyRitualShareFloor(): string {
  const { sim, f } = teamRig(['witch', 'cat', 'gods_knight', 'boar']);
  const [witch, , ally] = f;
  witch.ultCooldown = 0;
  stepTicks(sim, 1, { 0: CAST_E });
  ally.x = witch.witchRitualX + 0.5;
  ally.z = witch.witchRitualZ;
  ally.hp = 1;
  witch.hp = 1;
  const start = 4;
  ally.qCooldown = start;
  const ticks = Math.ceil((2 * WITCH_RITUAL_DRAIN_SEC) / DT) + 1;
  assert.ok(ticks * DT < WITCH_RITUAL_DURATION_SEC, 'Inside the circle the whole time');
  const events = stepTicks(sim, ticks);
  assert.equal(ally.hp, 1, 'Her teammate never drops below 1 HP');
  assert.equal(witch.hp, 1, 'Nor does she (her 1v1 rule)');
  assert.ok(!events.some((e) => e.type === 'hp_cost'), 'Nothing paid at 1 HP');
  close(ally.qCooldown, Math.max(0, start - (ticks * DT) / WITCH_RITUAL_COOLDOWN_MULT), 'and the speed-up still applies', 1e-6);
  return 'never below 1 HP';
}

/**
 * Shared benefit = shared cost, held for future skills too: every engine site that reaches a teammate
 * (teammateOf, shotStrictlyAtTeammate, a scoped modifier) carries a `team-aware:` tag: the accessor,
 * scoping (it only picks who a skill acts on), or a registered shared buff (SHARED_TEAM_BUFFS). Each
 * registered buff is applied at a tagged site and has a 2v2 suite proving the teammate pays its share.
 */
export function verifyTeamSharedBuffAudit(): string {
  const suites: Record<string, () => string> = { witch_ritual: verifyTeamWitchRitual };
  const registered = new Set(SHARED_TEAM_BUFFS.map((b) => b.id));
  assert.equal(registered.size, SHARED_TEAM_BUFFS.length, 'Unique shared-buff ids');
  const root = resolve(process.cwd(), 'src/engine');
  const files = (readdirSync(root, { recursive: true }) as string[])
    .map((file) => file.replace(/\\/g, '/'))
    .filter((file) => /\.tsx?$/.test(file) && !file.startsWith('ai/') && file !== 'teams.ts');
  assert.ok(files.includes('simulation.ts') && files.includes('skills/pass1Skills.ts'), 'Scanning the engine');
  const reach = /\b(?:teammateOf|shotStrictlyAtTeammate|addModifier)\(/;
  const definition = /\b(?:function|public|private|protected)\s+(?:teammateOf|shotStrictlyAtTeammate|addModifier)\(/;
  const kinds: Record<string, number> = { accessor: 0, scoping: 0, 'shared-buff': 0 };
  const applied = new Set<string>();
  for (const file of files) {
    const lines = readFileSync(resolve(root, file), 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '');
      const trimmed = code.trim();
      if (trimmed.startsWith('*') || trimmed.startsWith('/*') || !reach.test(code) || definition.test(code)) return;
      const where = `src/engine/${file}:${i + 1}`;
      const tag = /team-aware:\s*(accessor|scoping|shared-buff:([a-z0-9_]+))/.exec(lines.slice(Math.max(0, i - 3), i + 1).join('\n'));
      assert.ok(tag, `${where} reaches a teammate with no team-aware: tag (accessor / scoping / shared-buff:<id>)`);
      const buffId = tag[2];
      if (buffId === undefined) {
        kinds[tag[1]] += 1;
        return;
      }
      assert.ok(registered.has(buffId), `${where}: shared-buff:${buffId} is not in SHARED_TEAM_BUFFS`);
      kinds['shared-buff'] += 1;
      applied.add(buffId);
    });
  }
  for (const buff of SHARED_TEAM_BUFFS) {
    assert.ok(applied.has(buff.id), `${buff.id} is registered but no engine site applies it`);
    assert.ok(buff.sourceCost && buff.allyCost, `${buff.id} names what each side pays`);
    assert.ok(suites[buff.id], `${buff.id} has a 2v2 suite proving its teammate pays`);
  }
  return `${files.length} engine files: ${kinds['shared-buff']} shared-buff site(s) (${[...applied].join(', ')}, teammate pays), ${kinds.scoping} scoping, ${kinds.accessor} accessor; no untagged teammate reach`;
}

/**
 * KO in a 2v2: the first warrior down is out (fighter_down; no controls, no hitbox, no AI input, their
 * summons gone) while the match plays on 1v2, aim and the AI turning to the enemy still standing; the
 * second one on the same team ends it (KO, the other team wins). At time-up, team HP decides.
 */
export function verifyTeamKnockouts(): string {
  const { sim, f } = teamRig(['witch', 'cat', 'gods_knight', 'boar']);
  const [witch, cat, mate, boar] = f;
  // Boar (B2, x -3) faces the Witch (A1, x -3) straight across: she is his nearest enemy
  assert.equal(sim.getOpponent(boar), witch, 'The nearest living enemy');
  assert.equal(teamAiView(sim.getState(), boar.id).fighters[0], witch, "The Boar AI is on her");
  assert.ok(sim.summonWinion(witch), 'Her Winion stands in front of her');
  const hers = () => sim.getState().winions.filter((w) => w.active && (w.ownerSlot ?? w.ownerTeam) === witch.id);
  assert.equal(hers().length, 1);

  const events = knockOut(sim, witch, cat);
  const down = downs(events);
  assert.equal(down.length, 1, 'One fighter_down');
  assert.deepEqual([down[0].team, down[0].slot, down[0].warriorId, down[0].by], [0, witch.id, 'witch', 1]);
  assert.equal(events.filter((e) => e.type === 'ko').length, 0, 'No KO yet');
  assert.equal(sim.getState().status, 'playing', 'The match plays on 1v2');
  assert.equal(sim.getState().winner, null);
  assert.ok(sim.isOut(witch), 'She is out');
  assert.deepEqual(sim.enemiesOf(1).map((g) => g.id), [mate.id], 'Team B faces her teammate alone');
  assert.equal(hers().length, 0, 'Her Winions leave with her');
  assert.equal(sim.getOpponent(boar), mate, 'Aim turns to the enemy still standing');
  assert.equal(teamAiView(sim.getState(), boar.id).fighters[0], mate, 'and so does the AI');
  assert.deepEqual(computeSlotAiInput(sim.getState(), witch.id, DT, 'sweaty'), createEmptyPlayerInput(), 'The AI leaves her slot idle');

  // No controls
  clearHitstop(sim);
  const x0 = witch.x;
  const thrown = witch.projectilesThrown;
  stepTicks(sim, 60, { 0: { moveX: 1, ult: true, q: true, w: true, taunt: null } });
  assert.equal(witch.x, x0, 'Her slot takes no input: she never moves');
  assert.equal(witch.projectilesThrown, thrown, 'nor throws');
  assert.equal(witch.witchRitualActive, false, 'nor casts');
  assert.deepEqual({ ...sim.getLastInputs()[witch.id] }, createEmptyPlayerInput(), 'Her slot played an idle input');
  // No hitbox: an enemy ball flies straight through where she lies
  const through = ballAt(sim, cat, witch.x, witch, 0.3);
  const passEvents = stepUntil(sim, 60, () => !alive(sim, through) || through.z > witch.z + witch.radius + through.radius);
  assert.ok(alive(sim, through), 'Nothing stopped the ball on her');
  assert.equal(passEvents.filter((e) => e.type === 'hit').length, 0, 'No hit on a fallen warrior');
  assert.equal(witch.hp, 0);

  // A warrior who goes down mid-taunt or mid-leap still settles: the bubble fades and the leap lands
  // (a downed Cat throws no Tangled Yarn from its top); one knocked out mid-brawl ends the brawl
  const settleReport = verifyDownedFightersSettle();

  // Angled shots aim at the nearest living enemy, then at the one left standing
  let aimReport = '';
  {
    const { sim: s2, f: g } = teamRig(['fastboy', 'witch', 'gods_knight', 'cat']);
    const [fastboy, far, gk, near] = g;
    const first = fireVoltBall(fastboy, s2);
    assert.ok(Math.abs(first.vx) < 1e-9, 'Volt Ball: straight across at the nearest enemy');
    s2.removeProjectile(first);
    knockOut(s2, near, gk);
    clearHitstop(s2);
    const second = fireVoltBall(fastboy, s2);
    assert.ok(second.vx > 0, '1v2: angled at the enemy still standing');
    close(second.x + (second.vx * Math.abs(far.z - second.z)) / Math.abs(second.vz), far.x, 'It arrives on their spot', 1e-6);
    aimReport = `Volt Ball vx 0 -> ${second.vx.toFixed(2)}`;
  }

  // The second warrior down on Team A ends it
  clearHitstop(sim);
  const final = knockOut(sim, mate, boar);
  assert.deepEqual(downs(final).map((d) => d.slot), [mate.id], 'Her teammate goes down');
  const ko = final.find((e): e is Extract<SimEvent, { type: 'ko' }> => e.type === 'ko');
  assert.ok(ko, 'KO');
  assert.equal(ko.winner, 1, 'Team A is all down: Team B wins');
  assert.equal(ko.loserWarriorId, mate.warriorId, 'The last one down');
  assert.equal(sim.getState().status, 'ko');
  assert.equal(sim.getState().winner, 1);
  assert.equal(sim.getState().phase, 'ended');

  // Time-up: the team with more HP left between its two warriors wins
  const timeUp = (hp: readonly [number, number, number, number]): Team | 'draw' | null => {
    const { sim: s3, f: h } = teamRig(['witch', 'cat', 'gods_knight', 'demzo']);
    h.forEach((g, slot) => {
      assert.ok(g.maxHp >= hp[slot]);
      g.hp = hp[slot];
    });
    (s3.getState() as { timeRemaining: number }).timeRemaining = DT;
    stepTicks(s3, 1);
    assert.equal(s3.getState().status, 'timeup');
    return s3.getState().winner;
  };
  // Slot order [A1, B1, A2, B2]
  assert.equal(timeUp([100, 60, 10, 60]), 1, 'Team HP 110 vs 120: Team B (though Team A has the healthiest warrior)');
  assert.equal(timeUp([100, 60, 30, 60]), 0, 'Team HP 130 vs 120: Team A');
  assert.equal(timeUp([70, 60, 50, 60]), 'draw', 'Team HP 120 vs 120: a draw');
  return `1st down: fighter_down, plays on 1v2 (no controls / hitbox / AI input, Winions gone, aim + AI turn); ${settleReport}; 2nd down: KO, Team B wins; ${aimReport}; time-up by team HP (B / A / draw)`;
}

/**
 * Fallen warriors settle instead of freezing: a taunt bubble fades out on its own clock, a Cat
 * burned down mid-leap falls back to the ground without throwing her Tangled Yarn, and a Boar
 * knocked out by the other enemy mid-brawl ends the brawl at once (the Boar still standing takes
 * no brawl damage from him, and he never goes down twice).
 */
function verifyDownedFightersSettle(): string {
  const { sim, f } = teamRig(['cat', 'demzo', 'gods_knight', 'witch']);
  const [cat, demzo, gk, witch] = f;

  // Down mid-taunt: the bubble still fades on its own clock
  stepTicks(sim, 1, { [witch.id]: { ...IDLE, taunt: TAUNT_CYCLE } });
  assert.ok(witch.tauntText !== null && witch.tauntTimer > 0, 'The Witch is taunting');
  knockOut(sim, witch, gk);
  assert.ok(sim.isOut(witch) && witch.tauntText !== null, 'She went down mid-taunt');
  const tauntLeft = witch.tauntTimer;
  stepUntil(sim, Math.ceil(tauntLeft / DT) + 30, () => witch.tauntText === null);
  assert.equal(witch.tauntText, null, 'The bubble faded after she went down');
  assert.equal(witch.tauntTimer, 0);

  // Down mid-leap (a burn ticks through the leap): she falls back down and throws nothing
  clearHitstop(sim);
  stepTicks(sim, 1, { [cat.id]: CAST_E });
  stepTicks(sim, 1);
  assert.ok(cat.jumpTimer > 0 && cat.y > 0, 'The Cat leapt');
  const climbed = 1 - cat.jumpTimer / cat.jumpDuration;
  assert.ok(climbed < 0.5, 'still short of the top, where the Tangled Yarn is thrown');
  cat.hp = 1;
  cat.hellfireBurnOwnerTeam = demzo.id;
  cat.hellfireBurnTimer = 1;
  cat.hellfireBurnTickTimer = DT / 2;
  const leapEvents = stepTicks(sim, 1);
  assert.ok(sim.isOut(cat) && cat.y > 0, 'She went down in the air');
  assert.equal(sim.getState().status, 'playing', 'Team A plays on');
  leapEvents.push(...stepUntil(sim, Math.ceil(cat.jumpDuration / DT) + 30, () => cat.jumpDuration === 0));
  assert.equal(cat.y, 0, 'She came back down');
  assert.equal(cat.jumpTimer, 0);
  assert.equal(leapEvents.filter((e) => e.type === 'jump_land' && e.team === cat.team).length, 1, 'and landed once');
  assert.equal(leapEvents.filter((e) => e.type === 'yarn_lob').length, 0, 'A downed Cat throws no Tangled Yarn');
  assert.equal(cat.yarnLobTimer, 0);

  // Down mid-brawl: the brawl ends at once, without its damage
  const { sim: b, f: g } = teamRig(['boar', 'boar', 'gods_knight', 'cat']);
  const [boarA, boarB, gkA] = g;
  stepTicks(b, 1, { [boarA.id]: CAST_E, [boarB.id]: CAST_E });
  stepUntil(b, 600, () => boarA.boarBrawlTimer > 0);
  stepTicks(b, Math.round(BOAR_BRAWL_SEC / 3 / DT));
  assert.ok(boarA.boarBrawlTimer > 0 && boarA.boarBrawlWith === boarB.id && boarB.boarBrawlWith === boarA.id, 'The two Boars brawl');
  clearHitstop(b);
  const hpA = boarA.hp;
  // His Iron Hide and Rage shield already broken, the other enemy's ball finishes him
  boarB.hideState = 'off';
  boarB.hideArmor = 0;
  boarB.boarRageShield = 0;
  const brawlEvents = knockOut(b, boarB, gkA);
  assert.equal(downs(brawlEvents).length, 1);
  assert.ok(b.isOut(boarB), 'The enemy Boar went down mid-brawl');
  assert.equal(boarA.boarBrawlTimer, 0, 'The brawl ends at once');
  assert.equal(boarA.boarBrawlWith, undefined);
  assert.equal(boarB.boarBrawlWith, undefined);
  clearHitstop(b);
  // The Boar still standing is free at once (a brawl roots both): he strafes along his Rage line
  const xLocked = boarA.x;
  const after = stepTicks(b, 5, { [boarA.id]: { ...IDLE, moveX: 1 } });
  assert.ok(boarA.x > xLocked, `free to strafe at once (${xLocked} -> ${boarA.x})`);
  after.push(...stepTicks(b, Math.ceil(BOAR_BRAWL_SEC / DT) + 30));
  assert.equal(after.filter((e) => e.type === 'hit' && e.target === boarA.team).length, 0, 'No brawl damage from the fallen Boar');
  assert.equal(boarA.hp, hpA);
  assert.equal(downs(after).length, 0, 'He never goes down twice');
  assert.equal(b.getState().status, 'playing');
  return 'downed mid-taunt / mid-leap / mid-brawl settle (bubble fades, lands with no Yarn, brawl ends without damage)';
}

/**
 * Reactive W scoping: an armed Quick Step, Flick, Soul Siphon, Solar Wind and Divine Aegis keep their
 * 1v1 triggers, but never on an enemy shot flying strictly at the caster's teammate (it hits the
 * teammate instead); the same shot past the caster with the teammate elsewhere (as in a 1v1) still
 * sets them off.
 */
export function verifyTeamReactiveScoping(): string {
  const report: string[] = [];
  const reactiveLineup = (caster: string): Lineup => [caster, 'witch', caster === 'gods_knight' ? 'fastboy' : 'gods_knight', 'cat'];

  // The filter itself
  {
    const { sim, f } = teamRig(reactiveLineup('fastboy'));
    const [caster, foe, ally] = f;
    caster.x = 0;
    ally.x = 2;
    const fighters = sim.getState().fighters;
    const atAlly = ballAt(sim, foe, ally.x, caster, 4);
    const atCaster = ballAt(sim, foe, caster.x, caster, 4);
    const between = ballAt(sim, foe, (caster.x + ally.x) / 2, caster, 4);
    assert.ok(Math.abs(between.x - caster.x) > BALL_REACH && Math.abs(between.x - ally.x) > BALL_REACH, 'The middle shot reaches neither');
    assert.equal(shotStrictlyAtTeammate(atAlly, caster, fighters), true, 'At his teammate only');
    assert.equal(shotStrictlyAtTeammate(atCaster, caster, fighters), false, 'At him');
    assert.equal(shotStrictlyAtTeammate(between, caster, fighters), false, 'At neither');
    const threats = sim.reactiveThreatsFor(caster);
    assert.ok(!threats.includes(atAlly) && threats.includes(atCaster) && threats.includes(between), "The caster's threats");
    const allyThreats = sim.reactiveThreatsFor(ally);
    assert.ok(allyThreats.includes(atAlly) && !allyThreats.includes(atCaster), "His teammate's threats");
    const own = sim.spawnStandardAttack(ally);
    assert.equal(shotStrictlyAtTeammate(own, caster, fighters), false, 'Own side shots are never threats to scope');
    ally.hp = 0;
    assert.ok(sim.reactiveThreatsFor(caster).includes(atAlly), 'A teammate who is down shields nobody');
    ally.hp = ally.maxHp;
    const duel = new GameSimulation(['fastboy', 'witch']);
    duel.reset(['fastboy', 'witch'], 'playing', 'classic');
    ballAt(duel, duel.getFighterById(1), 2, duel.getFighterById(0), 4);
    assert.equal(duel.reactiveThreatsFor(duel.getFighterById(0)), duel.getState().projectiles, '1v1: every shot, as before');
  }

  // Quick Step: a ball at his teammate never sets it off
  {
    const run = (laneX: number) => {
      const { sim, f } = teamRig(reactiveLineup('fastboy'));
      const [fastboy, foe, ally] = f;
      fastboy.x = 0;
      ally.x = 1.5;
      fastboy.wCooldown = 0;
      stepTicks(sim, 1, { 0: PRESS_W });
      assert.equal(fastboy.quickStepArmed, true, 'W arms Quick Step');
      const ball = ballAt(sim, foe, laneX, fastboy, 4);
      const events = stepUntil(sim, 120, () => !alive(sim, ball));
      return { fastboy, ally, blinks: events.filter((e) => e.type === 'quick_step' && e.team === 0).length };
    };
    const atMate = run(1.5);
    assert.equal(atMate.blinks, 0, 'A ball strictly at his teammate never sets off his Quick Step');
    assert.equal(atMate.fastboy.quickStepArmed, true, 'Still armed');
    assert.ok(atMate.ally.hp < atMate.ally.maxHp, 'The ball hits his teammate');
    const atHim = run(0);
    assert.equal(atHim.blinks, 1, 'A ball at him sets it off');
    assert.equal(atHim.fastboy.hp, atHim.fastboy.maxHp);
    report.push('Quick Step');
  }

  // Flick: a ball past him at his teammate never casts the C; the same ball with nobody there does
  {
    const lane = BALL_REACH + 0.06;
    const run = (allyX: number) => {
      const { sim, f } = teamRig(reactiveLineup('hentopius'));
      const [hen, foe, ally] = f;
      hen.x = 0;
      ally.x = allyX;
      hen.wCooldown = 0;
      stepTicks(sim, 1, { 0: PRESS_W });
      assert.ok(sim.skillEntities.findActiveByOwnerAndSkill(hen.id, 'flick_armed'), 'W arms Flick');
      const ball = ballAt(sim, foe, lane, hen, FLICK_TUNING.offsetDistance + 1.5, 6);
      let cast = false;
      stepUntil(sim, 120, () => {
        if (sim.skillEntities.findActiveByOwnerAndSkill(hen.id, 'flick')) cast = true;
        return !alive(sim, ball) || ball.ownerTeam === hen.team;
      });
      return { hen, ally, ball, cast, armed: sim.skillEntities.findActiveByOwnerAndSkill(hen.id, 'flick_armed') !== undefined };
    };
    const atMate = run(lane);
    assert.equal(atMate.cast, false, 'A ball strictly at his teammate never casts his Flick');
    assert.equal(atMate.armed, true, 'Still armed');
    assert.ok(atMate.ally.hp < atMate.ally.maxHp, 'The ball hits his teammate');
    assert.equal(atMate.hen.hp, atMate.hen.maxHp);
    const control = run(COURT_2V2.playerMinX);
    assert.equal(control.cast, true, 'The same ball past him, teammate elsewhere: Flick goes off as in a 1v1');
    report.push('Flick');
  }

  // Soul Siphon: a ball in reach but at his teammate is not his to eat
  {
    const lane = (SIPHON_RANGE + BALL_REACH) / 2;
    const run = (allyX: number | null) => {
      const ids = allyX === null ? (['demzo', 'witch'] as const) : reactiveLineup('demzo');
      const sim = new GameSimulation(ids);
      sim.reset(ids, 'playing', 'classic');
      sim.drainEvents();
      const demzo = sim.getFighterById(0);
      const foe = sim.getFighterById(1);
      const ally = allyX === null ? null : sim.getFighterById(2);
      if (ally && allyX !== null) ally.x = allyX;
      demzo.x = 0;
      demzo.hp = demzo.maxHp - 20;
      demzo.wCooldown = 0;
      stepTicks(sim, 1, { 0: PRESS_W });
      assert.equal(demzo.demzoSiphonArmed, true, 'W arms Soul Siphon');
      const ball = ballAt(sim, foe, lane, demzo, SIPHON_RANGE + 2, 6);
      const events = stepUntil(sim, 150, () => !alive(sim, ball));
      return { demzo, ally, ate: events.some((e) => e.type === 'soul_eat') };
    };
    const atMate = run(lane);
    assert.equal(atMate.ate, false, 'A ball strictly at his teammate is never eaten');
    assert.equal(atMate.demzo.demzoSiphonArmed, true, 'Still armed');
    assert.equal(atMate.demzo.hp, atMate.demzo.maxHp - 20);
    assert.ok(atMate.ally && atMate.ally.hp < atMate.ally.maxHp, 'The ball hits his teammate');
    const control = run(COURT_2V2.playerMinX);
    assert.equal(control.ate, true, 'The same ball in reach, teammate elsewhere: eaten');
    assert.equal(control.demzo.hp, control.demzo.maxHp - 20 + SIPHON_HEAL);
    const duel = run(null);
    assert.equal(duel.ate, true, '1v1: eaten, as before');
    report.push('Soul Siphon');
  }

  // Solar Wind: a ball through his field but at his teammate never sets it off
  {
    const lane = (SOLAR_WIND_RADIUS + BALL_REACH) / 2;
    const run = (allyX: number) => {
      const { sim, f } = teamRig(reactiveLineup('sun'));
      const [sun, foe, ally] = f;
      sun.x = 0;
      ally.x = allyX;
      sun.wCooldown = 0;
      stepTicks(sim, 1, { 0: PRESS_W });
      assert.equal(sun.sunWindArmed, true, 'W arms Solar Wind');
      const ball = ballAt(sim, foe, lane, sun, SOLAR_WIND_RADIUS + 2, 6);
      const events = stepUntil(sim, 150, () => !alive(sim, ball) || ball.windBaseSpeed !== undefined);
      return { sun, ally, blew: events.some((e) => e.type === 'solar_wind'), caught: ball.windBaseSpeed !== undefined };
    };
    const atMate = run(lane);
    assert.equal(atMate.blew, false, 'A ball strictly at his teammate never sets off his Solar Wind');
    assert.equal(atMate.caught, false, 'nor is caught in it');
    assert.ok(atMate.sun.sunWindArmed && atMate.sun.sunWindTimer === 0, 'Still armed, not blowing');
    assert.ok(atMate.ally.hp < atMate.ally.maxHp, 'The ball hits his teammate');
    const control = run(COURT_2V2.playerMinX);
    assert.ok(control.blew && control.caught, 'The same ball, teammate elsewhere: it blows');
    report.push('Solar Wind');
  }

  // Divine Aegis: a ball at his teammate never touches his shield
  {
    const run = (laneX: number) => {
      const { sim, f } = teamRig(reactiveLineup('gods_knight'));
      const [gk, foe, ally] = f;
      gk.x = 0;
      ally.x = 1.5;
      gk.wCooldown = 0;
      stepTicks(sim, 1, { 0: PRESS_W });
      assert.ok(sim.isSlotArmed(gk, 'w'), 'W raises the Divine Aegis');
      const shield = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis');
      assert.ok(shield);
      const ball = ballAt(sim, foe, laneX, gk, 4);
      const events = stepUntil(sim, 120, () => !alive(sim, ball) || ball.ownerTeam === gk.team);
      return {
        gk,
        ally,
        deflects: events.filter((e) => e.type === 'shield_deflect' && e.team === gk.team).length,
        parries: Number(shield.data.parryHits ?? 0),
      };
    };
    const atMate = run(1.5);
    assert.equal(atMate.deflects + atMate.parries, 0, 'A ball at his teammate never touches his shield');
    assert.ok(atMate.ally.hp < atMate.ally.maxHp, 'The ball hits his teammate');
    const atHim = run(0);
    assert.ok(atHim.deflects >= 1, 'A ball at him is parried');
    assert.equal(atHim.gk.hp, atHim.gk.maxHp);
    report.push('Divine Aegis');
  }
  return `filter: strictly-at-teammate only (own side, downed teammate, 1v1 unfiltered); ${report.join(' / ')} ignore balls at the teammate, still fire on their own`;
}

/** A scripted local player: walks back and forth, throws, presses W, casts E and taunts on fixed beats */
function scriptedPlayer(player: 1 | 2, tick: number): PlayerInput {
  const beat = player === 1 ? 23 : 29;
  return {
    moveX: Math.floor(tick / beat) % 2 === 0 ? 1 : -1,
    q: tick % (player === 1 ? 41 : 37) < 3,
    w: tick % (player === 1 ? 97 : 89) < 2,
    ult: tick % (player === 1 ? 311 : 263) < 2,
    taunt: tick % 401 === (player === 1 ? 150 : 300) ? TAUNT_CYCLE : null,
  };
}

interface RoutedRun {
  digests: string[];
  /** The inputs each step was given (what a replay feeds back) */
  inputs: PlayerInput[][];
  snapshot: string | null;
  aiAsks: number;
}

/**
 * Plays a 2v2 the way the game's runner does: idle inputs through hitstop and off the playing phase,
 * else one input per slot from its controller (scripted P1 / P2, and the AI on its own slots only),
 * checking the routing on every step. Optionally exports a snapshot before step `snapAt`.
 */
function playRouted(
  sim: Sim,
  lineup: Lineup,
  mode: GameplayMode,
  controllers: readonly SlotController[],
  ticks: number,
  snapAt = -1,
): RoutedRun {
  sim.reset(lineup, 'playing', mode);
  sim.drainEvents();
  const aiSlots = controllers.flatMap((c, slot) => (c === 'ai' ? [slot] : []));
  const run: RoutedRun = { digests: [], inputs: [], snapshot: null, aiAsks: 0 };
  for (let t = 0; t < ticks; t++) {
    if (t === snapAt) run.snapshot = JSON.stringify(sim.exportSnapshot());
    const live = sim.getState();
    let inputs: PlayerInput[];
    if (live.hitstopTimer > 0 || live.phase !== 'playing' || live.status !== 'playing') {
      inputs = slotInputs(4);
    } else {
      const humans = { p1: scriptedPlayer(1, live.tick), p2: scriptedPlayer(2, live.tick) };
      const asked: number[] = [];
      inputs = routeSlotInputs(controllers, humans, (slot) => {
        asked.push(slot);
        return computeSlotAiInput(live, slot, DT, 'sweaty');
      });
      assert.deepEqual(asked, aiSlots, 'The AI is asked for its own slots only, in slot order');
      controllers.forEach((c, slot) => {
        if (c === 'p1') assert.equal(inputs[slot], humans.p1, `P1's input goes to slot ${slot}`);
        if (c === 'p2') assert.equal(inputs[slot], humans.p2, `P2's input goes to slot ${slot}`);
      });
      run.aiAsks += asked.length;
    }
    run.inputs.push(inputs.map((input) => ({ ...input })));
    const tick = live.tick;
    const outBefore = live.fighters.map((g) => sim.isOut(g));
    sim.stepWithInputs(inputs, DT);
    if (sim.getState().tick !== tick) {
      // Each slot played its own controller's input (taunts are not replayed; a fallen slot idles)
      const last = sim.getLastInputs();
      for (let slot = 0; slot < 4; slot++) {
        const expected = outBefore[slot] ? createEmptyPlayerInput() : { ...inputs[slot], taunt: null };
        assert.deepEqual({ ...last[slot] }, expected, `Slot ${slot} played its own controller's input (tick ${tick + 1})`);
      }
    }
    run.digests.push(digestOf(sim, sim.drainEvents()));
  }
  return run;
}

/**
 * Reactive Ws and their own team's cover: an armed Quick Step or Soul Siphon is not spent on a plain
 * enemy ball that their teammate's Mr. Eyeball, standing in front of them, eats first (the same ball
 * would have set it off: it is inside the trigger window while the Mr. Eyeball still stands). A shot
 * the Mr. Eyeball can't stop (ultimate-class) still sets it off, and so does the plain ball with no
 * cover in the way. A 1v1 is untouched (no teammate, no cover of theirs).
 */
export function verifyTeamReactiveCover(): string {
  const report: string[] = [];
  /** Caster at x = 0 in slot 0, its teammate Witch (slot 2) summons a Mr. Eyeball right in front of it */
  const rig = (caster: string, cover: boolean) => {
    const { sim, f } = teamRig([caster, 'cat', 'witch', 'boar']);
    const [me, foe, witch] = f;
    me.x = 0;
    witch.x = 0;
    if (cover) {
      witch.wCooldown = 0;
      stepTicks(sim, 1, { 2: PRESS_W });
      clearHitstop(sim);
    }
    witch.x = COURT_2V2.playerMinX;
    const guards = sim.getState().winions.filter((w) => w.active && w.ownerTeam === me.team);
    assert.equal(guards.length, cover ? 1 : 0, cover ? 'Her Mr. Eyeball stands in front of him' : 'No cover');
    if (cover) assert.ok(Math.abs(guards[0].x - me.x) < 0.05 && (guards[0].z - me.z) * me.facingZ > 0, 'in his lane, in front');
    return { sim, me, foe, guard: guards[0] ?? null };
  };

  // Quick Step
  {
    const run = (cover: boolean, tough: boolean) => {
      const { sim, me, foe, guard } = rig('fastboy', cover);
      me.wCooldown = 0;
      stepTicks(sim, 1, { 0: PRESS_W });
      assert.equal(me.quickStepArmed, true, 'W arms Quick Step');
      const ball = ballAt(sim, foe, me.x, me, 5, STANDARD_ATTACK_SPEED);
      if (tough) ball.isUltimate = true;
      let inWindowWhileCovered = false;
      const events = stepUntil(sim, 120, () => {
        if (guard?.active && quickStepThreats(me, sim.getState().projectiles, QUICK_STEP_AUTO_TRIGGER_LEAD_SEC).includes(ball)) {
          inWindowWhileCovered = true;
        }
        return !alive(sim, ball);
      });
      return {
        me,
        inWindowWhileCovered,
        blinks: events.filter((e) => e.type === 'quick_step' && e.team === me.team).length,
        eaten: events.some((e) => e.type === 'winion_death'),
      };
    };
    const covered = run(true, false);
    assert.ok(covered.inWindowWhileCovered, 'The ball came inside his trigger window while the Mr. Eyeball still stood');
    assert.equal(covered.blinks, 0, 'Her Mr. Eyeball eats it: his Quick Step stays armed');
    assert.ok(covered.eaten && covered.me.quickStepArmed && covered.me.hp === covered.me.maxHp, 'eaten, still armed, unhurt');
    const open = run(false, false);
    assert.equal(open.blinks, 1, 'No cover: the same ball sets it off');
    const tough = run(true, true);
    assert.equal(tough.blinks, 1, 'An ultimate-class shot gets through a Mr. Eyeball: it still sets it off');
    report.push('Quick Step');
  }

  // Soul Siphon
  {
    const run = (cover: boolean) => {
      const { sim, me, foe } = rig('demzo', cover);
      me.hp = me.maxHp - 20;
      me.wCooldown = 0;
      stepTicks(sim, 1, { 0: PRESS_W });
      assert.equal(me.demzoSiphonArmed, true, 'W arms Soul Siphon');
      const ball = ballAt(sim, foe, me.x, me, SIPHON_RANGE + 2, STANDARD_ATTACK_SPEED);
      const events = stepUntil(sim, 150, () => !alive(sim, ball));
      return { me, ate: events.some((e) => e.type === 'soul_eat'), eaten: events.some((e) => e.type === 'winion_death') };
    };
    const covered = run(true);
    assert.ok(!covered.ate && covered.eaten && covered.me.demzoSiphonArmed, 'Her Mr. Eyeball eats it: his Siphon stays armed');
    assert.ok(run(false).ate, 'No cover: Siphon eats it');
    report.push('Soul Siphon');
  }

  // 1v1: every shot is a reactive threat, as before
  const duel = new GameSimulation(['fastboy', 'witch']);
  duel.reset(['fastboy', 'witch'], 'playing', 'classic');
  ballAt(duel, duel.getFighterById(1), 0, duel.getFighterById(0), 4);
  assert.equal(duel.reactiveThreatsFor(duel.getFighterById(0)), duel.getState().projectiles, '1v1 untouched');
  return `${report.join(' / ')} wait out a plain ball their teammate's Mr. Eyeball eats first (inside the trigger window); no cover or an ultimate-class shot still sets them off; 1v1 untouched`;
}

/**
 * The controller grid: presets (2v2 vs AI, P1+P2 vs AI, P1+AI vs P2+AI, AI x4), duplicate-free
 * assignment (a player moved leaves their slot to the AI, onto the other player swaps; the AI may fill
 * any number of slots), and routing in play: every slot gets its own controller's input and the AI is
 * asked for its own slots only, while fresh, reset (from a 1v1) and snapshot replays stay bit-identical.
 */
export function verifyTeamControllers(): string {
  const presetSlots = (preset: TeamControllerPreset) => controllersToSlots(TEAM_CONTROLLER_PRESETS[preset]);
  assert.deepEqual(presetSlots('vsAi'), ['p1', 'ai', 'ai', 'ai'], '2v2 vs AI: P1 + AI vs AI + AI');
  assert.deepEqual(presetSlots('coop'), ['p1', 'ai', 'p2', 'ai'], 'P1 + P2 vs AI + AI');
  assert.deepEqual(presetSlots('versus'), ['p1', 'p2', 'ai', 'ai'], 'P1 + AI vs P2 + AI');
  assert.deepEqual(presetSlots('allAi'), ['ai', 'ai', 'ai', 'ai'], 'AI x4');
  assert.deepEqual(
    (['vsAi', 'coop', 'versus', 'allAi'] as const).map((p) => localPlayersTeamOf(presetSlots(p))),
    [0, 0, null, null],
    "Whose result it is: the players' team, none when they are split or absent",
  );
  assert.equal(localPlayersTeamOf(['ai', 'p1', 'ai', 'p2']), 1);

  assert.deepEqual(assignSlotController(['p1', 'ai', 'ai', 'ai'], 2, 'p1'), ['ai', 'ai', 'p1', 'ai'], 'P1 moves: the old slot goes to the AI');
  assert.deepEqual(assignSlotController(['p1', 'p2', 'ai', 'ai'], 1, 'p1'), ['p2', 'p1', 'ai', 'ai'], 'P1 onto P2: they swap');
  assert.deepEqual(assignSlotController(['p1', 'p2', 'ai', 'ai'], 0, 'p2'), ['p2', 'p1', 'ai', 'ai'], 'P2 onto P1: they swap');
  assert.deepEqual(assignSlotController(['p1', 'ai', 'ai', 'ai'], 0, 'ai'), ['ai', 'ai', 'ai', 'ai'], 'AI anywhere');
  assert.deepEqual(normalizeSlotControllers(['p1', 'p1', 'p2', 'p2']), ['p1', 'ai', 'p2', 'ai'], 'Duplicates fall back to the AI');
  assert.equal(validateSlotControllers(['p1', 'p1', 'ai', 'p2']).length, 1, 'P1 twice is flagged');
  assert.deepEqual(validateSlotControllers(['ai', 'ai', 'ai', 'ai']), []);
  // Any two assignments from any preset: never a duplicate player
  const choices: SlotController[] = ['ai', 'p1', 'p2'];
  let grids = 0;
  for (const preset of ['vsAi', 'coop', 'versus', 'allAi'] as const) {
    for (let s1 = 0; s1 < 4; s1++) {
      for (const c1 of choices) {
        const once = assignSlotController(presetSlots(preset), s1, c1);
        assert.equal(once[s1], c1, 'The slot takes what was put there');
        for (let s2 = 0; s2 < 4; s2++) {
          for (const c2 of choices) {
            const twice = assignSlotController(once, s2, c2);
            assert.deepEqual(validateSlotControllers(twice), [], `${preset} +${s1}:${c1} +${s2}:${c2}`);
            grids += 1;
          }
        }
      }
    }
  }

  // Routing in play, and replays: fresh vs fresh, fresh vs reset (from a 1v1), and a mid-match snapshot
  const ticks = 600;
  const snapAt = 240;
  const plans: Array<{ preset: TeamControllerPreset; lineup: Lineup; mode: GameplayMode }> = [
    { preset: 'vsAi', lineup: ['boar', 'witch', 'gods_knight', 'hentopius'], mode: 'standard' },
    { preset: 'coop', lineup: ['fastboy', 'skelly_belly', 'witch', 'boar'], mode: 'classic' },
    { preset: 'versus', lineup: ['hentopius', 'gods_knight', 'skelly_belly', 'fastboy'], mode: 'standard' },
    { preset: 'allAi', lineup: ['witch', 'boar', 'gods_knight', 'skelly_belly'], mode: 'classic' },
  ];
  const shared = new GameSimulation(['cat', 'cat']);
  let frames = 0;
  let asks = 0;
  for (const { preset, lineup, mode } of plans) {
    const label = `${preset} (${lineup.join(', ')}, ${mode})`;
    const controllers = presetSlots(preset);
    const fresh = playRouted(new GameSimulation(lineup), lineup, mode, controllers, ticks, snapAt);
    const again = playRouted(new GameSimulation(lineup), lineup, mode, controllers, ticks);
    const reused = playRouted(shared, lineup, mode, controllers, ticks);
    assertSameRun(fresh.digests, again.digests, `${label}: fresh vs fresh`);
    assertSameRun(fresh.digests, reused.digests, `${label}: fresh vs reset`);
    const aiSlotCount = controllers.filter((c) => c === 'ai').length;
    assert.ok(fresh.aiAsks > 0 && fresh.aiAsks % aiSlotCount === 0, `${label}: the AI played its ${aiSlotCount} slots`);
    // A guest given the snapshot replays the rest bit-identically
    assert.ok(fresh.snapshot);
    const guest = new GameSimulation(lineup);
    guest.reset(lineup, 'playing', mode);
    guest.applySnapshot(JSON.parse(fresh.snapshot));
    guest.drainEvents();
    for (let t = snapAt; t < ticks; t++) {
      guest.stepWithInputs(fresh.inputs[t], DT);
      assert.equal(digestOf(guest, guest.drainEvents()), fresh.digests[t], `${label}: snapshot replay drifted at step ${t}`);
    }
    frames += ticks * 3 + (ticks - snapAt);
    asks += fresh.aiAsks;
  }
  // Cat, Sun and Demzo on the court (sim-side leap / beam / gulp bookkeeping): fresh vs reset
  for (const mode of ['standard', 'classic'] as const) {
    const lineup: Lineup = ['cat', 'sun', 'demzo', 'witch'];
    const controllers = presetSlots('allAi');
    const fresh = playRouted(new GameSimulation(lineup), lineup, mode, controllers, ticks);
    const reused = playRouted(shared, lineup, mode, controllers, ticks);
    assertSameRun(fresh.digests, reused.digests, `allAi (${lineup.join(', ')}, ${mode}): fresh vs reset`);
    frames += ticks * 2;
  }
  return `presets + ${grids} two-step assignments duplicate-free; ${plans.length} presets routed slot by slot (${asks} AI asks) with fresh / reset / snapshot replays bit-identical (${frames} frames)`;
}

/** Runs `fn` with a fake keyboard-PC browser window (in-memory localStorage), restoring the real one after */
function withFakeWindow<T>(fn: () => T): T {
  const store = new Map<string, string>();
  const host = globalThis as { window?: unknown };
  const hadWindow = 'window' in host;
  const oldWindow = host.window;
  host.window = {
    innerWidth: 1280,
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, String(value)),
      removeItem: (key: string) => void store.delete(key),
    },
  };
  try {
    return fn();
  } finally {
    if (hadWindow) host.window = oldWindow;
    else delete host.window;
  }
}

/**
 * One input sample with `codes` held (pressed, sampled, released; latches consumed), and which
 * side's Ultimate button the held keys light (ultPressedByTeam)
 */
function sampleWithKeys(
  input: GameInputController,
  state: GameStateSnapshot,
  codes: readonly string[],
): { inputs: PlayerInput[]; ultLit: readonly boolean[] } {
  const keys = input as unknown as { handleKeyDown(e: unknown): void; handleKeyUp(e: unknown): void };
  for (const code of codes) keys.handleKeyDown({ code, repeat: false, target: null, preventDefault: () => {} });
  const ultLit = [...input.getConfig().ultPressedByTeam];
  const inputs = input.sampleInputs(state);
  for (const code of codes) keys.handleKeyUp({ code });
  input.sampleInputs(state);
  return { inputs, ultLit };
}

/**
 * Warrior Select controller pills and the fixed select view:
 * - the 1v1 pair (AI / P1 / P2 on Blue and Red) sets the offline mode and local team, P1 / P2 drive
 *   one side each (moving one leaves the AI, onto the other they swap), the menu and online keep it;
 * - each side takes its own player's keys, either way round, and a lone P2 plays P2's keys;
 * - picks stay with their side when a player moves (Random stays Random, the AI keeps its warrior);
 * - the select stage never turns: Blue left, Red right in either format, the camera behind Blue,
 *   only the match turns to the local team.
 */
export function verifyDuelControllersAndFixedSelect(): string {
  const all: DuelControllers[] = [
    ['ai', 'ai'],
    ['p1', 'ai'],
    ['ai', 'p1'],
    ['p2', 'ai'],
    ['ai', 'p2'],
    ['p1', 'p2'],
    ['p2', 'p1'],
  ];
  const expected = [
    ['aivai', 0],
    ['solo', 0],
    ['solo', 1],
    ['solo', 0],
    ['solo', 1],
    ['local2p', 0],
    ['local2p', 0],
  ] as const;
  all.forEach((pair, i) => {
    assert.deepEqual([duelModeOf(pair), duelLocalTeamOf(pair)], [...expected[i]], `${pair.join(' vs ')}: mode + local team`);
  });

  let steps = 0;
  let routed = 0;
  withFakeWindow(() => {
    const input = new GameInputController(0);
    const cfg = () => input.getConfig();
    const view = () => [cfg().duelControllers.join('/'), cfg().matchMode, cfg().localTeam].join(' ');
    assert.equal(view(), 'p1/ai solo 0', 'Starts as P1 (Blue) vs the AI');
    input.setDuelController(1, 'p1');
    assert.equal(view(), 'ai/p1 solo 1', 'P1 moves to Red: Blue goes to the AI, the match camera follows P1');
    input.setDuelController(0, 'p2');
    assert.equal(view(), 'p2/p1 local2p 0', 'P2 on Blue: local 2P, either way round');
    input.setDuelController(0, 'p1');
    assert.equal(view(), 'p1/p2 local2p 0', 'P1 onto P2: they swap');
    input.setDuelController(0, 'ai');
    assert.equal(view(), 'ai/p2 solo 1', 'P2 alone (on Red) against the AI');
    input.setDuelController(1, 'ai');
    assert.equal(view(), 'ai/ai aivai 0', 'Nobody: AI vs AI');

    /** Sets the pair from AI vs AI, one side at a time */
    const play = (pair: DuelControllers) => {
      input.setDuelController(0, 'ai');
      input.setDuelController(1, 'ai');
      input.setDuelController(0, pair[0]);
      input.setDuelController(1, pair[1]);
      assert.deepEqual(cfg().duelControllers, pair);
    };

    // Every two-step pick from every pair: never a player twice, mode + side always follow the pair
    for (const start of all) {
      for (const t1 of [0, 1] as const) {
        for (const c1 of ['ai', 'p1', 'p2'] as const) {
          for (const t2 of [0, 1] as const) {
            for (const c2 of ['ai', 'p1', 'p2'] as const) {
              play(start);
              input.setDuelController(t1, c1);
              assert.equal(cfg().duelControllers[t1], c1, 'The side takes what was put there');
              input.setDuelController(t2, c2);
              const pair = cfg().duelControllers;
              assert.deepEqual(validateSlotControllers(pair), [], `${start.join('/')} +${t1}:${c1} +${t2}:${c2}`);
              assert.equal(cfg().matchMode, duelModeOf(pair));
              assert.equal(cfg().localTeam, duelLocalTeamOf(pair));
              steps += 1;
            }
          }
        }
      }
    }

    // The menu: a fitting pair stays (P1 keeps Red), any other starts from the mode's default
    input.setMatchMode('aivai');
    input.setMatchMode('solo');
    assert.equal(view(), 'p1/ai solo 0', 'Menu Solo from AI vs AI: P1 on Blue');
    input.setDuelController(1, 'p1');
    input.setMatchMode('local2p');
    assert.equal(view(), 'p1/p2 local2p 0', 'Menu Local: P1 Blue, P2 Red');
    input.setDuelController(1, 'ai');
    input.setDuelController(0, 'p2');
    assert.equal(view(), 'p2/ai solo 0', 'P2 alone');
    input.setMatchMode('solo');
    assert.equal(view(), 'p1/ai solo 0', 'Menu Solo with P2 alone: P1 takes over');

    // Online leaves the pair aside and hands it back
    input.setDuelController(1, 'p1');
    input.setMatchMode('online');
    input.setLocalTeam(0);
    assert.equal(view(), 'ai/p1 online 0', 'Online host: Blue, the offline pair untouched');
    input.setDuelController(0, 'p1');
    assert.equal(cfg().duelControllers.join('/'), 'ai/p1', 'No controller picks online');
    input.setMatchMode('solo');
    assert.equal(view(), 'ai/p1 solo 1', 'Back offline: P1 on Red again');

    // A 2v2's match camera follows its players; the 1v1 side comes back with the 1v1
    input.setMatchFormat('2v2', false);
    input.applyControllerPreset('vsAi');
    input.setSlotController(1, 'p1');
    assert.equal(cfg().localTeam, 1, '2v2 with P1 on B1: the match camera sits behind Red');
    input.setMatchFormat('1v1', false);
    assert.equal(view(), 'ai/p1 solo 1', '1v1 again: as it was');

    // Routing: each side its own player's keys, either way round
    const sim = new GameSimulation(['cat', 'boar']);
    sim.reset(['cat', 'boar'], 'playing', 'standard');
    const state = sim.getState();
    type Probe = { keys: string[]; team: Team; moveX?: number; ult?: boolean; q?: boolean; other?: number };
    const check = (label: string, probes: readonly Probe[]) => {
      for (const p of probes) {
        const { inputs, ultLit } = sampleWithKeys(input, state, p.keys);
        const mine = inputs[p.team];
        const theirs = inputs[p.team === 0 ? 1 : 0];
        // Movement compares with === (an idle, mirrored side reads -0, as it always has)
        if (p.moveX !== undefined) assert.ok(mine.moveX === p.moveX, `${label}: ${p.keys} moves side ${p.team} (${mine.moveX})`);
        if (p.ult !== undefined) {
          assert.equal(mine.ult, p.ult, `${label}: ${p.keys} ult on side ${p.team}`);
          assert.equal(ultLit[p.team], p.ult, `${label}: ${p.keys} lights side ${p.team}'s ult button`);
        }
        if (p.q !== undefined) assert.equal(mine.q, p.q, `${label}: ${p.keys} Q on side ${p.team}`);
        if (p.other !== undefined && cfg().matchMode === 'local2p') assert.ok(theirs.moveX === p.other, `${label}: ${p.keys} leaves the other side (${theirs.moveX})`);
        routed += 1;
      }
    };
    play(['p1', 'p2']);
    check('P1 Blue / P2 Red', [
      { keys: ['KeyD'], team: 0, moveX: 1, other: 0 },
      { keys: ['ArrowLeft'], team: 1, moveX: -1, other: 0 },
      { keys: ['KeyE'], team: 0, ult: true },
      { keys: ['KeyP'], team: 1, ult: true },
      { keys: ['KeyP'], team: 0, ult: false },
    ]);
    play(['p2', 'p1']);
    check('P2 Blue / P1 Red', [
      { keys: ['KeyD'], team: 1, moveX: 1, other: 0 },
      { keys: ['ArrowLeft'], team: 0, moveX: -1, other: 0 },
      { keys: ['KeyE'], team: 1, ult: true },
      { keys: ['KeyE'], team: 0, ult: false },
      { keys: ['KeyP'], team: 0, ult: true },
    ]);
    input.setGameplayMode('classic', false);
    check('P2 Blue / P1 Red, Classic', [
      { keys: ['KeyI'], team: 0, q: true },
      { keys: ['KeyQ'], team: 1, q: true },
      { keys: ['KeyQ'], team: 0, q: false },
    ]);
    input.setGameplayMode('standard', false);
    // Alone on Red the camera sits behind Red: screen-right is world -X
    play(['ai', 'p2']);
    check('P2 alone on Red', [
      { keys: ['ArrowRight'], team: 1, moveX: -1 },
      { keys: ['KeyD'], team: 1, moveX: 0 },
      { keys: ['KeyP'], team: 1, ult: true },
      { keys: ['Space'], team: 1, ult: false },
    ]);
    play(['ai', 'p1']);
    check('P1 alone on Red', [
      { keys: ['ArrowRight'], team: 1, moveX: -1 },
      { keys: ['KeyD'], team: 1, moveX: -1 },
      { keys: ['Space'], team: 1, ult: true },
    ]);
    play(['p1', 'ai']);
    check('P1 alone on Blue', [
      { keys: ['KeyA'], team: 0, moveX: -1 },
      { keys: ['Space'], team: 0, ult: true },
    ]);
  });

  // Picks stay with their side: Random stays Random, the AI keeps the warrior shown there
  let matches = 0;
  withFakeWindow(() => {
    const realRandom = Math.random;
    Math.random = mulberry32(11);
    try {
      const s = new GameSession();
      s.choosePlayerWarrior('witch');
      s.chooseOpponentWarrior('boar');
      assert.deepEqual([...s.getRoster()], ['witch', 'boar']);
      s.rollRandomOpponent();
      assert.deepEqual(s.getDuelRandom(), [false, true], 'Red (the AI) is Random');
      const blue = s.getRoster()[0];
      s.setDuelController(1, 'p1');
      assert.equal(s.input.getConfig().localTeam, 1, 'P1 now plays Red');
      assert.deepEqual(s.getDuelRandom(), [false, true], 'Red stays Random (now as P1)');
      assert.equal(s.getOpponentChoice(), blue, 'and the AI keeps the warrior on Blue');
      for (let m = 0; m < 40; m++) {
        s.startMatch();
        assert.equal(s.getRoster()[0], blue, `Match ${m}: Blue keeps ${blue}`);
        matches += 1;
      }
      s.setDuelController(1, 'ai');
      assert.equal(s.input.getConfig().matchMode, 'aivai');
      assert.deepEqual(s.getDuelRandom(), [false, true], 'AI vs AI: Red still Random');
    } finally {
      Math.random = realRandom;
    }
  });

  // The select stage never turns: Blue left (-X), Red right (+X), A1 A2 | B1 B2 left to right
  for (const count of [2, 4]) {
    const slots = count === 2 ? [0, 1] : [0, 2, 1, 3];
    const xs = slots.map((slot) => stagePose(slot, count).x);
    assert.ok(xs.every((x, i) => i === 0 || x > xs[i - 1]), `${count} fighters: left to right ${slots.join(', ')} (${xs.map((x) => x.toFixed(2)).join(', ')})`);
    for (const slot of slots) assert.equal(Math.sign(stagePose(slot, count).x), teamOfSlot(slot) === 0 ? -1 : 1, `slot ${slot}'s side`);
    assert.ok(stagePedestal(0, count).x < 0 && stagePedestal(1, count).x > 0, `${count} fighters: Blue's pedestal left, Red's right`);
  }
  assert.equal(stagePose.length, 2, 'A stage pose takes no local team');
  for (const localTeam of [0, 1] as const) {
    assert.equal(viewAzimuthFor('select', localTeam), 0, `Warrior Select, local team ${localTeam}: behind Blue`);
    assert.equal(viewAzimuthFor('countdown', localTeam), localTeam === 0 ? 0 : Math.PI, `The match: behind local team ${localTeam}`);
  }
  const [tx, tz] = turnAboutCourt(3, 5, Math.PI);
  assert.ok(Math.abs(tx + 3) < 1e-9 && Math.abs(tz + 5) < 1e-9, 'Turning half round mirrors the court');
  return `${all.length} pairs, ${steps} two-step picks duplicate-free, menu / online / 2v2 hand-offs; ${routed} key probes routed by side (swapped, lone P2, Classic); picks kept by side over ${matches} matches; stage + camera fixed on Blue`;
}

/**
 * 1v1 untouched: the slot AI is the 1v1 AI (lockstep twins bit-identical), no 1v1 state ever carries
 * a 2v2-only field, a 1v1 KO still ends the round on the spot (never a fighter_down), and nobody is
 * "out" in a 1v1.
 */
export function verifyDuelUntouchedByTeamPlay(): string {
  const pairs: Array<[string, string, GameplayMode]> = [
    ['witch', 'boar', 'standard'],
    ['fastboy', 'sun', 'classic'],
    ['skelly_belly', 'gods_knight', 'standard'],
    ['hentopius', 'demzo', 'classic'],
    ['cat', 'skelly_belly', 'classic'],
  ];
  let frames = 0;
  for (const [a, b, mode] of pairs) {
    const label = `${a} vs ${b} (${mode})`;
    const viaDuel = new GameSimulation([a, b]);
    const viaSlot = new GameSimulation([a, b]);
    viaDuel.reset([a, b], 'playing', mode);
    viaSlot.reset([a, b], 'playing', mode);
    for (let t = 0; t < 600; t++) {
      const sd = viaDuel.getState();
      const ss = viaSlot.getState();
      const frozen = sd.hitstopTimer > 0 || sd.phase !== 'playing' || sd.status !== 'playing';
      const duelIn = frozen ? [IDLE, IDLE] : [computeAiInput(sd, 0, DT, 'sweaty'), computeAiInput(sd, 1, DT, 'sweaty')];
      const slotIn = frozen ? [IDLE, IDLE] : [computeSlotAiInput(ss, 0, DT, 'sweaty'), computeSlotAiInput(ss, 1, DT, 'sweaty')];
      assert.deepEqual(slotIn, duelIn, `${label}: slot AI = 1v1 AI (step ${t})`);
      viaDuel.stepWithInputs(duelIn, DT);
      viaSlot.stepWithInputs(slotIn, DT);
      const ed = viaDuel.drainEvents();
      const es = viaSlot.drainEvents();
      const jd = JSON.stringify(viaDuel.exportSnapshot());
      assert.equal(JSON.stringify(viaSlot.exportSnapshot()), jd, `${label}: twins drifted at step ${t}`);
      assert.deepEqual(es, ed);
      for (const e of ed) {
        if (e.type === 'hp_cost') assert.ok(e.slot === undefined && e.sourceSlot === undefined, `${label}: a 1v1 hp_cost names no slot`);
      }
      for (const key of TEAM_ONLY_KEYS) assert.ok(!jd.includes(`"${key}"`), `${label}: no ${key} in a 1v1 (step ${t})`);
      assert.ok(!ed.some((e) => e.type === 'fighter_down'), `${label}: no fighter_down in a 1v1`);
      frames += 1;
    }
  }
  const sim = new GameSimulation(['witch', 'cat']);
  sim.reset(['witch', 'cat'], 'playing', 'classic');
  const witch = sim.getFighterById(0);
  const events = knockOut(sim, witch, sim.getFighterById(1));
  assert.equal(sim.getState().status, 'ko', 'A 1v1 KO ends the round on the spot');
  assert.equal(sim.getState().winner, 1);
  assert.equal(downs(events).length, 0, 'never a fighter_down');
  assert.equal(sim.isOut(witch), false, 'Nobody is "out" in a 1v1');
  assert.equal(sim.getState().fighters.length, 2);
  return `${pairs.length} lockstep twin AI matches (${frames} frames) bit-identical, no 2v2-only field or fighter_down; 1v1 KO ends the round`;
}

/** A network's parameters as one byte digest (Float32 bits, so any change shows) */
function netsDigest(nets: Readonly<Record<string, Float32Array>>): string {
  const hash = createHash('sha1');
  for (const id of Object.keys(nets).sort()) {
    const flat = nets[id];
    hash.update(id).update(new Uint8Array(flat.buffer, flat.byteOffset, flat.byteLength));
  }
  return hash.digest('hex');
}

/**
 * The 2v2 trainer (npm run train:2v2) is deterministic: the same seed trains bit-identical networks
 * (whatever the chunking a thread count gives), another seed other ones; every network starts from
 * its warrior's 1v1 one and moves off it; each draw pairs every duo exactly once; and the check (eval)
 * matches replay the same. Tiny settings (short matches, one epoch): the code path, not the quality.
 */
export function verifyTeamAiTraining(): string {
  const roster = ['cat', 'boar', 'witch'];
  const options: TeamTrainOptions = {
    rounds: 1,
    games: 1,
    epochs: 1,
    stride: 12,
    checkGames: 0,
    threads: 1,
    seed: 7,
    warriors: roster,
    init: '1v1',
    from: '',
    out: resolve(process.cwd(), 'node_modules/.tmp/verify-no-2v2-weights.json'),
    maxTicks: 240,
  };
  for (const id of roster) assert.ok(getTrainedNet(id), `${id} has a 1v1 network to start from`);
  const a = trainTeamNetworksInline(options, null);
  const again = trainTeamNetworksInline(options, null);
  const chunked = trainTeamNetworksInline({ ...options, threads: 4 }, null);
  const reseeded = trainTeamNetworksInline({ ...options, seed: 8 }, null);
  assert.deepEqual(Object.keys(a.nets).sort(), [...roster].sort(), 'One 2v2 network per roster warrior');
  assert.equal(netsDigest(a.nets), netsDigest(again.nets), 'Same seed: bit-identical networks');
  assert.equal(netsDigest(a.nets), netsDigest(chunked.nets), 'The thread count (how the matches are chunked) changes nothing');
  assert.notEqual(netsDigest(a.nets), netsDigest(reseeded.nets), 'Another seed: other networks');
  for (const id of roster) {
    const start = flatOf(getTrainedNet(id)!);
    assert.equal(a.nets[id].length, start.length, `${id}: the 1v1 network's size`);
    assert.ok(a.nets[id].some((v, i) => v !== start[i]), `${id}: trained off its 1v1 network`);
    assert.ok((a.metrics.get(id)?.frames ?? 0) > 0, `${id}: labeled 2v2 frames`);
  }

  // Each draw pairs every duo once, in both modes; the same options draw the same matches
  const four: TeamTrainOptions = { ...options, warriors: ['cat', 'boar', 'witch', 'demzo'], games: 2 };
  const jobs = teamRoundJobs(1, four, true);
  assert.deepEqual(teamRoundJobs(1, four, true), jobs, 'Round jobs are deterministic');
  const duos = trainerDuos(four.warriors).map((d) => d.join('+'));
  const perDraw = duos.length / 2;
  assert.equal(jobs.length, perDraw * four.games * 2, 'Three matches a draw, two draws, two modes');
  const teamKey = (w: readonly string[], team: number) =>
    four.warriors.filter((id) => id === w[team] || id === w[team + 2]).join('+');
  for (let d = 0; d < jobs.length; d += perDraw) {
    const met = jobs.slice(d, d + perDraw).flatMap((j) => [teamKey(j.warriors, 0), teamKey(j.warriors, 1)]);
    assert.deepEqual([...met].sort(), [...duos].sort(), `Draw ${d / perDraw + 1}: every duo exactly once`);
  }
  assert.ok(
    jobs.every((j) => j.actors.length === 4 && j.noiseShift > 0),
    'Four seated actors and a seeded noise shift per match',
  );

  // The check (eval) matches replay the same: the teacher's match scores both teams, the rest one team
  const teamFile = teamWeightsFile(a.nets, a.hidden, 'verify');
  const checks = teamCheckJobs({ ...options, checkGames: 1 }).slice(0, 5);
  try {
    const first = checkTeamNets(checks, teamFile);
    assert.deepEqual(checkTeamNets(checks, teamFile), first, 'Eval matches replay the same');
    const teacher = first.find((c) => c.variant === 'teacher');
    assert.ok(teacher && teacher.teams.length === 2, "The teacher's match scores both teams");
    assert.equal(teacher.teams[0].score + teacher.teams[1].score, 1, 'One win (or two halves) a match');
  } finally {
    setTrainedTeamWeights(null);
  }
  return `same seed bit-identical (1 or 4 chunks), another seed differs; ${roster.length} networks trained off their 1v1 ones; ${jobs.length} round jobs, every duo once a draw; eval replays the same`;
}

/**
 * The 2v2 networks never reach a 1v1: a 1v1 state reads the 1v1 court and the 1v1 network, while a
 * slot's 2v2 view reads the 2v2 court and that warrior's 2v2 network (its 1v1 one when the 2v2 file
 * has none: the shipped file before npm run train:2v2 has none at all). Lockstep 1v1 AI matches with
 * another 2v2 file installed and with the shipped one stay bit-identical, while the 2v2 networks do
 * play a 2v2.
 */
export function verifyTeamNetsIsolated(): string {
  const ids = ['witch', 'boar', 'fastboy', 'sun', 'hentopius', 'demzo'];
  const hidden = getTrainedNet('witch')!.hidden;
  // Networks plainly not the 1v1 ones: every 1v1 weight negated
  const negated: Record<string, Float32Array> = {};
  for (const id of ids) negated[id] = flatOf(getTrainedNet(id)!).map((v) => -v);
  const file = teamWeightsFile(negated, hidden, 'verify: negated 1v1 networks');

  const duel = new GameSimulation(['witch', 'boar']);
  duel.reset(['witch', 'boar'], 'playing', 'classic');
  const { sim } = teamRig(['witch', 'cat', 'sun', 'fastboy'], 'classic');
  const view = teamAiView(sim.getState(), 0, 'perfect');
  assert.equal(aiCourtOf(duel.getState()), COURT_1V1, 'A 1v1 state: the 1v1 court');
  assert.equal(aiCourtOf(view), COURT_2V2, "A slot's 2v2 view (two fighters): the 2v2 court");
  // The shipped file, trained (npm run train:2v2) or not yet
  const shipped = getTrainedTeamNet('witch');
  assert.equal(netForState(view, 'witch'), shipped ?? getTrainedNet('witch'), "The shipped 2v2 file: her 2v2 network if it has one, else her 1v1 one");

  let frames = 0;
  let differs = 0;
  try {
    setTrainedTeamWeights(file);
    assert.equal(netForState(duel.getState(), 'witch'), getTrainedNet('witch'), 'A 1v1 always gets the 1v1 network');
    assert.ok(getTrainedTeamNet('witch') && getTrainedTeamNet('witch') !== getTrainedNet('witch'), 'The 2v2 file has its own');
    assert.equal(netForState(view, 'witch'), getTrainedTeamNet('witch'), 'A 2v2 view gets the 2v2 network');
    assert.equal(getTrainedTeamNet('cat'), null);
    assert.equal(netForState(view, 'cat'), getTrainedNet('cat'), 'A warrior the 2v2 file lacks plays its 1v1 network');

    // Lockstep 1v1s: the same AI inputs, every frame, with or without the 2v2 file
    const pairs: Array<[string, string, GameplayMode]> = [
      ['witch', 'boar', 'standard'],
      ['fastboy', 'sun', 'classic'],
      ['hentopius', 'demzo', 'classic'],
    ];
    for (const [x, y, mode] of pairs) {
      const withNets = new GameSimulation([x, y]);
      const without = new GameSimulation([x, y]);
      withNets.reset([x, y], 'playing', mode);
      without.reset([x, y], 'playing', mode);
      for (let t = 0; t < 400; t++) {
        const sw = withNets.getState();
        const so = without.getState();
        const frozen = sw.hitstopTimer > 0 || sw.phase !== 'playing' || sw.status !== 'playing';
        setTrainedTeamWeights(file);
        const a = frozen ? [IDLE, IDLE] : [computeAiInput(sw, 0, DT, 'sweaty'), computeAiInput(sw, 1, DT, 'sweaty')];
        setTrainedTeamWeights(null);
        const b = frozen ? [IDLE, IDLE] : [computeAiInput(so, 0, DT, 'sweaty'), computeAiInput(so, 1, DT, 'sweaty')];
        assert.deepEqual(a, b, `${x} vs ${y} (${mode}): 1v1 AI with a 2v2 file = without (step ${t})`);
        withNets.stepWithInputs(a, DT);
        without.stepWithInputs(b, DT);
        withNets.drainEvents();
        without.drainEvents();
        assert.equal(JSON.stringify(withNets.exportSnapshot()), JSON.stringify(without.exportSnapshot()), `${x} vs ${y}: twins drifted at step ${t}`);
        frames += 1;
      }
    }

    // ...while in a 2v2 the 2v2 networks do play (Perfect: no human model, so asking twice a tick is harmless)
    for (let t = 0; t < 240; t++) {
      const live = sim.getState();
      if (live.hitstopTimer > 0 || live.phase !== 'playing' || live.status !== 'playing') {
        sim.stepWithInputs(slotInputs(4), DT);
        sim.drainEvents();
        continue;
      }
      setTrainedTeamWeights(file);
      const teamInput = computeSlotAiInput(live, 0, DT, 'perfect');
      setTrainedTeamWeights(null);
      // (the shipped file: its own 2v2 networks, or the 1v1 ones before npm run train:2v2)
      const shippedInput = computeSlotAiInput(live, 0, DT, 'perfect');
      if (JSON.stringify(teamInput) !== JSON.stringify(shippedInput)) differs += 1;
      sim.stepWithInputs(slotInputs(4, { 0: shippedInput }), DT);
      sim.drainEvents();
    }
    assert.ok(differs > 0, 'In a 2v2, an installed 2v2 network changes what that slot does');
  } finally {
    setTrainedTeamWeights(null);
  }
  return `1v1 state -> 1v1 court + 1v1 network, 2v2 view -> 2v2 court + 2v2 network (1v1 fallback); ${frames} lockstep 1v1 frames bit-identical with a 2v2 file installed; it does change 2v2 play (${differs} frames)`;
}

/**
 * Team play (ai/teamTactics.ts): an enemy whose own attack is aimed at us is the one we play, at any
 * difficulty; focus fire turns Perfect onto a nearly KO'd enemy where Chill plays the nearest; with
 * cooldowns running and HP to pay, a teammate walks into the Witch's Ritual Circle and walks out of it
 * once low (it drains them too); stacked teammates spread; alone against two, out of the second
 * enemy's lane; Chill leaves the 1v1 AI's move alone.
 */
export function verifyTeamTactics(): string {
  // Threat first: a raging Boar's mud goes at the enemy nearest him (the Witch), so she plays him
  const threatPick = (raging: boolean) => {
    const { sim, f } = teamRig(['cat', 'boar', 'witch', 'sun']);
    const [cat, boar, witch, sun] = f;
    cat.x = -4;
    witch.x = 0;
    sun.x = 0.5;
    boar.x = 4;
    if (raging) boar.boarRageTimer = 1;
    return teamAiView(sim.getState(), witch.id, 'chill').fighters[1].id;
  };
  assert.equal(threatPick(false), 3, 'Calm: the nearest enemy (the Sun)');
  assert.equal(threatPick(true), 1, 'A raging Boar aimed at her: she plays him, even at Chill');

  // Focus fire: Perfect turns onto a nearly KO'd enemy a step further away; Chill plays the nearest
  const focusPick = (difficulty: 'chill' | 'perfect') => {
    const { sim, f } = teamRig(['cat', 'fastboy', 'witch', 'sun']);
    const [cat, fastboy, witch, sun] = f;
    cat.x = 0;
    fastboy.x = 1;
    sun.x = -2;
    witch.x = -4;
    sun.hp = Math.round(sun.maxHp * 0.1);
    return teamAiView(sim.getState(), cat.id, difficulty).fighters[1].id;
  };
  assert.equal(focusPick('chill'), 1, 'Chill: the nearest enemy');
  assert.equal(focusPick('perfect'), 3, "Perfect: the nearly KO'd one");

  // The Witch's Ritual Circle, on her teammate's calm footing (Classic: nothing flies by itself)
  const { sim, f } = teamRig(['boar', 'cat', 'witch', 'sun']);
  const [boar, cat, witch, sun] = f;
  witch.x = 0;
  cat.x = -3;
  sun.x = 3;
  boar.x = 2.6;
  witch.ultCooldown = 0;
  stepTicks(sim, 1, { 2: CAST_E });
  clearHitstop(sim);
  assert.ok(witch.witchRitualActive, 'Her circle is up');
  witch.x = witch.witchRitualX;
  boar.x = witch.witchRitualX + 2.6;
  boar.qCooldown = 0;
  boar.wCooldown = RITUAL_MIN_COOLDOWN_SEC + 2;
  const move = (difficulty: 'chill' | 'normal' | 'perfect', self: FighterState = boar) => {
    const state = sim.getState();
    const view = teamAiView(state, self.id, difficulty);
    return teamTacticsInput(state, view, self, view.fighters[self.team === 0 ? 1 : 0], IDLE, difficulty);
  };
  assert.ok(move('normal').moveX < 0, 'Cooldowns running, HP to pay: into her circle');
  assert.equal(move('chill'), IDLE, "Chill leaves the 1v1 AI's move alone");
  boar.x = witch.witchRitualX + 0.4;
  assert.ok(witchRitualContains(boar.x, boar.z, witch.witchRitualX, witch.witchRitualZ), 'He stands in it');
  assert.equal(move('normal').moveX, 0, 'Inside with HP to pay: he stays');
  boar.hp = Math.floor(boar.maxHp * RITUAL_LEAVE_HP_FRAC) - 1;
  assert.ok(move('normal').moveX > 0, 'Low on HP inside: out of it (its drain is his too)');

  witch.witchRitualActive = false;
  assert.ok(sim.summonWinion(witch));
  const guard = sim.getState().winions.find((w) => w.active)!;
  guard.x = witch.x + 2;
  boar.x = witch.x + 1.5;
  assert.equal(move('normal').moveX, 0, 'Classic keeps its firing lane');
  const standard = { ...sim.getState(), gameplayMode: 'standard' as const };
  const coverMove = (difficulty: 'normal' | 'chill') =>
    teamTacticsInput(standard, teamAiView(standard, boar.id, difficulty), boar, cat, IDLE, difficulty);
  assert.ok(coverMove('normal').moveX > 0, 'Between Rituals, take nearby cover when idle');
  assert.equal(coverMove('chill'), IDLE);
  guard.z = boar.z - boar.facingZ;
  assert.equal(coverMove('normal').moveX, 0, 'A guard behind the warrior cannot block for him');

  // Stacked teammates spread apart (one beam or glob can't catch both)
  {
    const { sim: s, f: g } = teamRig(['cat', 'fastboy', 'witch', 'sun']);
    const [c, , w] = g;
    c.x = 0;
    w.x = 0;
    const state = s.getState();
    const vc = teamAiView(state, c.id, 'normal');
    const vw = teamAiView(state, w.id, 'normal');
    assert.ok(teamTacticsInput(state, vc, c, vc.fighters[1], IDLE, 'normal').moveX < 0, 'Stacked: one steps left');
    assert.ok(teamTacticsInput(state, vw, w, vw.fighters[1], IDLE, 'normal').moveX > 0, '...the other right');
    w.x = TEAM_SPREAD + 0.5;
    assert.equal(teamTacticsInput(state, vc, c, vc.fighters[1], IDLE, 'normal'), IDLE, 'Spread out already: left alone');
  }

  // ...but behind a teammate who stands a step ahead (Boar's Iron Hide) nobody walks off: he is their cover
  {
    const { sim: s, f: g } = teamRig(['boar', 'fastboy', 'witch', 'sun']);
    const [b, , w] = g;
    b.x = w.x = 0;
    const idle = (self: FighterState) => {
      const view = teamAiView(s.getState(), self.id, 'normal');
      return teamTacticsInput(s.getState(), view, self, view.fighters[1], IDLE, 'normal') === IDLE;
    };
    b.z = hideDepth(b);
    assert.ok(idle(b) && idle(w), 'He stands ahead of her: both stay');
    b.z = w.z;
    assert.ok(!idle(b) && !idle(w), 'Side by side again: apart');
  }

  // Alone against two: out of the second enemy's lane, toward the one we play
  {
    const { sim: s, f: g } = teamRig(['cat', 'fastboy', 'witch', 'sun']);
    const [c, fb, w, sn] = g;
    w.hp = 0;
    c.x = 0;
    fb.x = 3;
    sn.x = 0.3;
    const state = s.getState();
    const view = teamAiView(state, c.id, 'normal');
    assert.ok(teamTacticsInput(state, view, c, fb, IDLE, 'normal').moveX > 0, "1v2: off the Sun's lane, toward the Fastboy she plays");
  }
  return 'threat first (any difficulty), Perfect focus fire vs Chill nearest; Ritual in while cooldowns run, out when low; stacked teammates spread, but not from behind one a step ahead; 1v2 off the second lane; Chill untouched';
}

/**
 * The 2v2 report (npm run skills:2v2): 630 lineups for 9 warriors (C(36,2)), 378 disjoint, + 36
 * mirrors, one duo's against the rest; seeded jobs (same options, same matches; another seed, other
 * noise); a match replays the same, its credited damage adding up to the engine's own count; one
 * fighter's Auto skill switched off leaves the same warrior on the other team untouched; the hooks
 * come off again.
 */
export function verifyTeamReport(): string {
  const all = parseReportOptions(['--no-ablation'])!;
  const n = all.warriors.length;
  const duos = (n * (n - 1)) / 2;
  assert.equal(listLineups(all).length, (duos * (duos - 1)) / 2, 'Every pair of duos once');
  assert.equal(listLineups({ ...all, disjoint: true }).length, (duos * (((n - 2) * (n - 3)) / 2)) / 2, '--disjoint: no shared warrior');
  assert.equal(listLineups({ ...all, mirrors: true }).length, (duos * (duos - 1)) / 2 + duos, '--mirrors: each duo against itself too');
  assert.equal(listLineups({ ...all, duo: ['cat', 'boar'] }).length, duos - 1, '--duo: that duo against every other');
  if (n === 9) assert.equal(listLineups(all).length, 630);

  const opts = parseReportOptions(['-n', '1', '--mode', 'auto', '--diff', 'perfect', '--no-ablation', '--warriors', 'cat,boar,witch,demzo', '-t', '1'])!;
  const jobs = buildReportJobs(opts);
  assert.equal(jobs.length, 15, '6 duos: 15 lineups');
  assert.deepEqual(buildReportJobs(opts), jobs, 'Same options: same matches');
  const reseeded = buildReportJobs({ ...opts, seed: 2 });
  assert.ok(reseeded.every((j, i) => j.warriors.join() === jobs[i].warriors.join()) && reseeded.some((j, i) => j.noiseShift !== jobs[i].noiseShift), 'Another seed: same lineups, other noise');
  const ablated = buildReportJobs({ ...opts, ablation: true });
  assert.ok(ablated.length > jobs.length && ablated.filter((j) => j.off).every((j) => j.baseIndex <= jobs.length), 'Ablation replays point at their base match');

  try {
    const first = playReportMatch(jobs[0]);
    const second = playReportMatch(jobs[0]);
    assert.deepEqual(second, first, 'A report match replays the same');
    assert.ok(first.tallies && first.fighters);
    first.fighters.forEach((fighter, slot) => {
      const credited = SKILL_SLOTS.reduce((s, skill) => s + first.tallies![slot][skill].damage, 0);
      close(credited, fighter.damageDealt, `Slot ${slot}: credited damage = the engine's own count`, 1e-6);
    });
  } finally {
    uninstallReportHooks();
  }

  // One fighter's Auto Q off: the same warrior on the other team keeps throwing
  const off = { off: { slot: 0, skill: 'q' as const }, mode: 'standard' as const, warriors: ['cat', 'cat', 'boar', 'witch'] as [string, string, string, string] };
  const cycle = getWarriorDefinition('cat').onAutoAttackCycle;
  const undo = switchSkillOff(off);
  const thrown = [0, 0];
  try {
    const s = new GameSimulation(off.warriors);
    s.reset(off.warriors, 'playing', 'standard');
    for (let t = 0; t < 300; t++) {
      s.stepWithInputs(slotInputs(4), DT);
      s.drainEvents();
      for (const p of s.getState().projectiles) {
        if (p.visualType === 'cat_hairball' && (ownerSlotOf(p) === 0 || ownerSlotOf(p) === 1)) thrown[ownerSlotOf(p)] += 1;
      }
    }
  } finally {
    undo();
  }
  assert.equal(thrown[0], 0, 'Slot 0 (Q off) throws no Hairball');
  assert.ok(thrown[1] > 0, 'The Cat on the other team still does');
  assert.equal(getWarriorDefinition('cat').onAutoAttackCycle, cycle, 'Undone after the match');

  const proto = GameSimulation.prototype as unknown as Record<string, unknown>;
  const own = proto.dealDamage;
  installReportHooks();
  assert.notEqual(proto.dealDamage, own, 'Hooked');
  uninstallReportHooks();
  assert.equal(proto.dealDamage, own, "The engine's own methods are back");
  return `${listLineups(all).length} lineups (${listLineups({ ...all, disjoint: true }).length} disjoint), seeded jobs, a match replays the same with credited damage = engine damage, per-slot switch-off, hooks undone`;
}

// =====================================================================================
// Ink in a 2v2, and one warrior a team
// =====================================================================================

/** GameSimulation's own Ink rule for one hit (private: read here to pin the rule itself down) */
type InkedHitDamage = (this: GameSimulation, attacker: Readonly<FighterState>, target: FighterState, damage: number) => number;

/** Steps through a hitstop freeze, if any (frozen steps only: no fighter timer moves in one) */
function unfreeze(sim: Sim): void {
  const count = sim.getState().fighters.length;
  for (let i = 0; i < 120 && sim.getState().hitstopTimer > 0; i++) {
    sim.stepWithInputs(slotInputs(count), DT);
    sim.drainEvents();
  }
  assert.equal(sim.getState().hitstopTimer, 0, 'Hitstop over');
}

/**
 * One of `hen`'s Ink globs flying straight at `targets` (from 2 short of the first, down x = `x`),
 * stepped until spent: each target takes a stack
 */
function inkWith(sim: Sim, hen: FighterState, targets: readonly FighterState[], x = targets[0].x): void {
  unfreeze(sim);
  const stacks = targets.map((t) => t.inkStacks);
  const glob = sim.spawnInkGlob(hen);
  const dir = Math.sign(targets[0].z - hen.z) || 1;
  glob.x = x;
  glob.z = targets[0].z - dir * 2;
  glob.vx = 0;
  glob.homingPhase = undefined;
  assert.equal(Math.sign(glob.vz), dir, 'The glob flies at them');
  stepUntil(sim, 60, () => !alive(sim, glob));
  targets.forEach((t, i) => assert.equal(t.inkStacks, stacks[i] + 1, `${t.warriorId} takes a stack`));
}

/**
 * One of `thrower`'s plain balls set on `target`'s body, landing on the next step: the HP it took,
 * the ball's own damage and the damage its hit shows
 */
function ballHit(sim: Sim, thrower: FighterState, target: FighterState): { lost: number; base: number; shown: number } {
  unfreeze(sim);
  const hp = target.hp;
  const proj = ballAt(sim, thrower, target.x + 0.8, target, 0);
  assert.ok(covers(proj, target), `${thrower.warriorId}'s ball is on ${target.warriorId}`);
  const events = stepTicks(sim, 1);
  assert.equal(alive(sim, proj), false, 'It lands on the next step');
  const hits = events.filter((e): e is HitEvent => e.type === 'hit' && e.target === target.team && e.targetWarriorId === target.warriorId);
  assert.equal(hits.length, 1, `${thrower.warriorId}'s ball hits ${target.warriorId}`);
  return { lost: hp - target.hp, base: proj.damage, shown: hits[0].damage };
}

/**
 * Steps until `count` steps have hurt both `inked` and `clean` (at most `max` steps): what each lost
 * on each of those steps. Side by side under one hazard, they take every tick together.
 */
function pairedTicks(sim: Sim, inked: FighterState, clean: FighterState, count: number, max: number): [number, number][] {
  const ticks: [number, number][] = [];
  for (let i = 0; i < max && ticks.length < count; i++) {
    const before = [inked.hp, clean.hp];
    stepTicks(sim, 1);
    const lost: [number, number] = [before[0] - inked.hp, before[1] - clean.hp];
    if (lost[0] === 0 && lost[1] === 0) continue;
    assert.ok(lost[0] > 0 && lost[1] > 0, `Both take each tick (step ${sim.getState().tick}: ${lost.join(' / ')})`);
    ticks.push(lost);
  }
  assert.equal(ticks.length, count, `${count} ticks on both`);
  return ticks;
}

/**
 * Ink in a 2v2 works as in a 1v1: every hit an enemy lands on an inked warrior deals +1 per stack,
 * each hit and each tick, with no time limit. That covers Hentopius's, his teammate's, their summons'
 * and hazards' (Winion eyeballs, Tangled Yarn, Hellfire Firestorm and burns, Sunray) and a Boar
 * Brawl; one glob over both enemies inks each. Nothing from a warrior's own side or itself, and no HP
 * cost (the Ritual drain), is amplified; a 1v1 is unchanged; AI replays stay bit-identical.
 */
export function verifyTeamInkAmp(): string {
  const { sim, f } = teamRig(['hentopius', 'cat', 'gods_knight', 'witch']);
  const [hen, cat, gk, witch] = f;
  // One glob over both enemies: each takes the glob and its own stack (one hitbox, two hits)
  hen.x = 0;
  gk.x = COURT_2V2.playerMaxX;
  cat.x = -0.7;
  witch.x = 0.7;
  inkWith(sim, hen, [cat, witch], 0);
  for (const e of [cat, witch]) assert.equal(e.maxHp - e.hp, INK_BASE_DAMAGE, `${e.warriorId} takes the glob's full damage`);
  // Apart, so each ball and glob below reaches one of them
  cat.x = -2.5;
  witch.x = 2.5;
  const mate = ballHit(sim, gk, cat);
  close(mate.lost, mate.base + cat.inkStacks, "His teammate's ball on an inked enemy: +1 per stack");
  close(mate.shown, mate.lost, 'as its hit shows');
  const own = ballHit(sim, hen, witch);
  close(own.lost, own.base + witch.inkStacks, 'His own ball: +1 per stack');

  // More globs: every enemy hit grows with the stacks, his teammate's as much as his own
  for (let i = 0; i < 2; i++) {
    const before = cat.inkStacks;
    const hp = cat.hp;
    inkWith(sim, hen, [cat]);
    close(hp - cat.hp, INK_BASE_DAMAGE + before, 'A glob deals +1 per stack already on');
  }
  assert.equal(witch.inkStacks, 1, 'Those globs were for her teammate alone');
  const stacks = cat.inkStacks;
  assert.equal(stacks, 3);
  const stacked = ballHit(sim, gk, cat);
  close(stacked.lost, stacked.base + stacks, `${stacks} stacks: his teammate's ball deals +${stacks}`);
  const ownStacked = ballHit(sim, hen, cat);
  close(ownStacked.lost, ownStacked.base + stacks, 'and his own the same');

  // No time limit: long after the last glob every stack is still on, and every enemy hit still gets them
  unfreeze(sim);
  const quiet = Math.round(10 / DT);
  stepTicks(sim, quiet);
  assert.equal(cat.inkStacks, stacks, 'Stacks never wear off');
  const later = ballHit(sim, gk, cat);
  close(later.lost, later.base + stacks, `${quiet} steps (10 s) on, his teammate's ball: still +1 per stack`);

  // The rule itself: every enemy hit; never one from the target's own side or from the target itself
  const inkRule = (GameSimulation.prototype as unknown as { inkedHitDamage: InkedHitDamage }).inkedHitDamage;
  const d = 10;
  assert.equal(inkRule.call(sim, gk, witch, d), d + witch.inkStacks, "His teammate's hit");
  assert.equal(inkRule.call(sim, hen, witch, d), d + witch.inkStacks, 'His own');
  assert.equal(inkRule.call(sim, cat, witch, d), d, "Her own teammate's: nothing");
  assert.equal(inkRule.call(sim, witch, witch, d), d, 'Her own on herself: nothing');
  assert.equal(inkRule.call(sim, cat, gk, d), d, 'A warrior never inked: nothing');
  assert.equal(inkRule.call(sim, gk, witch, 0), 0, 'No damage: nothing to amplify');

  // Summons and hazards land as their owner's: +1 per stack on an inked enemy, beside a clean one,
  // each hit and each tick
  const sources: string[] = [];
  {
    // His teammate's Winions: one eyeball at an inked enemy, one at a clean one
    const { sim: s, f: g } = teamRig(['witch', 'cat', 'hentopius', 'gods_knight']);
    const [witchA, catB, henA, gkB] = g;
    catB.x = -2.5;
    gkB.x = 2.5;
    inkWith(s, henA, [catB]);
    unfreeze(s);
    for (const p of [...s.getState().projectiles]) s.removeProjectile(p);
    assert.ok(s.summonWinion(witchA) && s.summonWinion(witchA), 'Two Winions in front of her');
    const eyes = s.getState().projectiles.filter((p) => p.visualType === 'winion_eyeball');
    assert.equal(eyes.length, 2, 'Each spits an eyeball');
    const targets = [catB, gkB];
    const hp = targets.map((t) => t.hp);
    eyes.forEach((eye, i) => {
      const t = targets[i];
      const speed = Math.hypot(eye.vx, eye.vz);
      eye.x = t.x + 0.3;
      eye.z = t.z;
      eye.vx = 0;
      eye.vz = Math.sign(t.z - witchA.z) * speed;
      assert.ok(covers(eye, t), `An eyeball on ${t.warriorId}`);
    });
    stepUntil(s, 30, () => eyes.every((eye) => !alive(s, eye)));
    assert.equal(hp[1] - gkB.hp, eyes[1].damage, 'The clean enemy: the eyeball as it is');
    close(hp[0] - catB.hp, eyes[0].damage + catB.inkStacks, "The inked one: +1 per stack (her Winion's eyeball lands as hers)");
    sources.push('Winion eyeball');
  }
  {
    // His teammate's Tangled Yarn: both enemies side by side in one patch, one of them inked
    const { sim: s, f: g } = teamRig(['cat', 'witch', 'hentopius', 'gods_knight']);
    const [catA, witchB, henA, gkB] = g;
    witchB.x = -2.5;
    gkB.x = 2.5;
    inkWith(s, henA, [witchB]);
    unfreeze(s);
    witchB.x = -0.4;
    gkB.x = 0.4;
    catA.yarnLobTimer = 0;
    catA.yarnPatchTimer = CAT_YARN_PATCH_DURATION_SEC;
    catA.yarnPatchBurnTimer = DT / 2;
    catA.yarnPatchX = 0;
    catA.yarnPatchZ = witchB.z;
    for (const e of [witchB, gkB]) {
      assert.ok(Math.abs(e.x - catA.yarnPatchX) <= CAT_YARN_PATCH_HALF_WIDTH && e.z === catA.yarnPatchZ, `${e.warriorId} stands in the patch`);
    }
    const hp = [witchB.hp, gkB.hp];
    stepTicks(s, 1);
    const clean = hp[1] - gkB.hp;
    assert.ok(clean > 0, 'One tick of the patch on the clean enemy');
    close(hp[0] - witchB.hp, clean + witchB.inkStacks, 'The same tick on the inked one: +1 per stack');
    sources.push('Tangled Yarn');
  }
  {
    // His teammate's Hellfire burn on an inked enemy and a clean one; a burn of his own the same
    const { sim: s, f: g } = teamRig(['demzo', 'cat', 'hentopius', 'witch']);
    const [demzoA, catB, henA, witchB] = g;
    catB.x = -2.5;
    witchB.x = 2.5;
    inkWith(s, henA, [catB]);
    unfreeze(s);
    const burn = (e: FighterState, owner: FighterState) => {
      e.hellfireBurnOwnerTeam = owner.id;
      e.hellfireBurnTimer = 1;
      e.hellfireBurnTickTimer = DT / 2;
    };
    burn(catB, demzoA);
    burn(witchB, demzoA);
    const hp = [catB.hp, witchB.hp];
    stepTicks(s, 1);
    assert.equal(hp[1] - witchB.hp, HELLFIRE_LINGER_TICK_DAMAGE, 'A burn tick on the clean enemy');
    close(hp[0] - catB.hp, HELLFIRE_LINGER_TICK_DAMAGE + catB.inkStacks, 'on the inked one: +1 per stack');
    burn(catB, henA);
    const hpOwn = catB.hp;
    stepTicks(s, 1);
    close(hpOwn - catB.hp, HELLFIRE_LINGER_TICK_DAMAGE + catB.inkStacks, 'His own burn: the same');
    sources.push('Hellfire burn');
  }
  const deep = 5;
  {
    // His teammate's Hellfire Firestorm: its center column over two enemies side by side, one of them on
    // 5 stacks, which takes +5 on every tick
    const { sim: s, f: g } = teamRig(['demzo', 'cat', 'hentopius', 'witch']);
    const [demzoA, catB, henA, witchB] = g;
    demzoA.x = 0;
    henA.x = COURT_2V2.playerMaxX;
    catB.x = -0.3;
    witchB.x = 0.3;
    catB.inkStacks = deep;
    demzoA.ultCooldown = 0;
    stepTicks(s, 1, { [demzoA.id]: CAST_E });
    assert.equal(s.getState().projectiles.filter((p) => p.visualType === 'demzo_hellfire').length, 3, 'E casts the Firestorm');
    const ticks = pairedTicks(s, catB, witchB, 3, 1200);
    assert.equal(ticks[0][1], HELLFIRE_TICK_DAMAGE, 'The clean enemy: a full Hellfire tick');
    for (const [inked, clean] of ticks) assert.equal(inked, clean + deep, `A tick of ${clean}: +${deep} on the ${deep}-stack enemy`);
    sources.push(`Firestorm (${ticks.length} ticks, +${deep} each on ${deep} stacks)`);
  }
  {
    // His teammate's Sunray: one beam over two enemies, one of them on 5 Ink stacks
    const { sim: s, f: g } = teamRig(['sun', 'cat', 'hentopius', 'witch']);
    const [sunA, catB, henA, witchB] = g;
    sunA.x = 0;
    henA.x = COURT_2V2.playerMaxX;
    catB.x = 0;
    witchB.x = 0.3;
    catB.inkStacks = deep;
    sunA.ultCooldown = 0;
    stepTicks(s, 1, { [sunA.id]: CAST_E });
    assert.ok(sunA.sunrayTimer > 0, 'E casts the Sunray');
    const ticks = pairedTicks(s, catB, witchB, 3, 240);
    ticks.forEach(([inked, clean], i) => {
      assert.equal(clean, sunrayTickDamage(i), `Sunray tick ${i + 1} on the clean enemy stays flat`);
      assert.equal(inked, clean + deep, `and +${deep} on the ${deep}-stack one`);
    });
    sources.push(`Sunray (${ticks.length} ticks, +${deep} each)`);
  }
  {
    // His teammate's Boar Brawl on an inked Boar
    const { sim: s, f: g } = teamRig(['boar', 'boar', 'hentopius', 'cat']);
    const [boarA, boarB] = g;
    stepTicks(s, 1, { [boarA.id]: CAST_E, [boarB.id]: CAST_E });
    stepUntil(s, 600, () => boarA.boarBrawlTimer > 0);
    assert.ok(boarA.boarBrawlTimer > 0 && boarA.boarBrawlWith === boarB.id, 'The two Boars brawl');
    boarB.inkStacks = 2;
    const events = stepUntil(s, Math.ceil(BOAR_BRAWL_SEC / DT) + 120, () => boarA.boarBrawlTimer <= 0);
    const hits = events.filter((e): e is HitEvent => e.type === 'hit' && e.targetWarriorId === 'boar');
    assert.equal(hits.length, 2, 'The brawl lands both its hits');
    assert.equal(hits.find((e) => e.target === boarA.team)?.damage, BOAR_BRAWL_DAMAGE, "Hentopius's teammate takes the brawl as it is");
    assert.equal(hits.find((e) => e.target === boarB.team)?.damage, BOAR_BRAWL_DAMAGE + 2, 'The inked Boar: +1 per stack');
    sources.push('Boar Brawl');
  }

  // HP costs are never amplified: the Ritual drain on an inked Witch, and on her inked teammate in it
  let drains = 0;
  {
    const { sim: s, f: g } = teamRig(['witch', 'hentopius', 'gods_knight', 'boar']);
    const [witchA, henB, gkA, boarB] = g;
    henB.x = 0;
    boarB.x = COURT_2V2.playerMinX;
    witchA.x = -0.7;
    gkA.x = 0.7;
    inkWith(s, henB, [witchA, gkA], 0);
    unfreeze(s);
    witchA.ultCooldown = 0;
    stepTicks(s, 1, { [witchA.id]: CAST_E });
    assert.equal(witchA.witchRitualActive, true, 'E casts the Ritual Circle');
    gkA.x = witchA.witchRitualX + 0.5;
    gkA.z = witchA.witchRitualZ;
    for (const e of [witchA, gkA]) {
      assert.ok(witchRitualContains(e.x, e.z, witchA.witchRitualX, witchA.witchRitualZ), `${e.warriorId} stands in it`);
    }
    const hp = [witchA.hp, gkA.hp];
    const ticks = Math.ceil((2 * WITCH_RITUAL_DRAIN_SEC) / DT) + 2;
    assert.ok(ticks * DT < WITCH_RITUAL_DURATION_SEC, 'Inside the circle the whole time');
    const costs = stepTicks(s, ticks).filter((e): e is CostEvent => e.type === 'hp_cost');
    [witchA, gkA].forEach((e, i) => {
      assert.ok(e.inkStacks > 0, `${e.warriorId} is inked`);
      const paid = costs.filter((c) => c.slot === e.id);
      assert.ok(paid.length >= 1, `${e.warriorId} pays the Ritual`);
      for (const c of paid) assert.equal(c.amount, WITCH_RITUAL_DRAIN_HP, `${e.warriorId}: each drain is the Ritual's HP, never amplified`);
      assert.equal(hp[i] - e.hp, paid.length * WITCH_RITUAL_DRAIN_HP, `${e.warriorId}: and nothing more`);
      drains += paid.length;
    });
  }

  // A 1v1 is unchanged: +1 per stack on every enemy hit, both ways
  {
    const s = new GameSimulation(['hentopius', 'gods_knight']);
    s.reset(['hentopius', 'gods_knight'], 'playing', 'classic');
    s.drainEvents();
    const [hen1, gk1] = [s.getFighterById(0), s.getFighterById(1)];
    inkWith(s, hen1, [gk1]);
    const own1 = ballHit(s, hen1, gk1);
    close(own1.lost, own1.base + gk1.inkStacks, '1v1: his ball +1 per stack');
    hen1.inkStacks = 2;
    const back = ballHit(s, gk1, hen1);
    close(back.lost, back.base + 2, "1v1: the God's Knight's ball on an inked Hentopius +1 per stack too");
    assert.equal(inkRule.call(s, gk1, gk1, d), d, '1v1: never on a hit of its own either');
  }

  // Replays: four AIs where his teammate's hits on inked enemies come into play (his teammate's Quick
  // Step draws on the match RNG too), fresh / reset / snapshot bit-identical
  const proto = GameSimulation.prototype as unknown as { inkedHitDamage: InkedHitDamage };
  const ownRule = proto.inkedHitDamage;
  let mateInked = 0;
  proto.inkedHitDamage = function (attacker, target, damage) {
    const out = ownRule.call(this, attacker, target, damage);
    if (attacker.warriorId !== 'hentopius' && out !== damage) mateInked += 1;
    return out;
  };
  const ticks = 1500;
  const snapAt = 750;
  let inkedInPlay = 0;
  try {
    const controllers = controllersToSlots(TEAM_CONTROLLER_PRESETS.allAi);
    // (the first enemies it happens against: how the AIs' match goes changes with every retrain and retune)
    const enemies = [['boar', 'demzo'], ['cat', 'demzo'], ['witch', 'boar'], ['sun', 'gods_knight'], ['skelly_belly', 'cat']] as const;
    let lineup: Lineup = ['hentopius', 'boar', 'fastboy', 'demzo'];
    let fresh: RoutedRun | null = null;
    for (const [first, second] of enemies) {
      lineup = ['hentopius', first, 'fastboy', second];
      mateInked = 0;
      fresh = playRouted(new GameSimulation(lineup), lineup, 'standard', controllers, ticks, snapAt);
      inkedInPlay = mateInked;
      if (inkedInPlay > 0) break;
    }
    assert.ok(fresh);
    const again = playRouted(new GameSimulation(lineup), lineup, 'standard', controllers, ticks);
    const reused = playRouted(new GameSimulation(['cat', 'cat']), lineup, 'standard', controllers, ticks);
    assertSameRun(fresh.digests, again.digests, 'Ink in play: fresh vs fresh');
    assertSameRun(fresh.digests, reused.digests, 'Ink in play: fresh vs reset');
    assert.ok(fresh.snapshot);
    const guest = new GameSimulation(lineup);
    guest.reset(lineup, 'playing', 'standard');
    guest.applySnapshot(JSON.parse(fresh.snapshot));
    guest.drainEvents();
    for (let t = snapAt; t < ticks; t++) {
      guest.stepWithInputs(fresh.inputs[t], DT);
      assert.equal(digestOf(guest, guest.drainEvents()), fresh.digests[t], `Ink in play: snapshot replay drifted at step ${t}`);
    }
  } finally {
    proto.inkedHitDamage = ownRule;
  }
  // (so the replays above cover them)
  assert.ok(inkedInPlay > 0, "His teammate's hits on inked enemies came into play in the AI match");
  return `+1/stack on every enemy hit: his teammate's ball, ${sources.join(' / ')}, his own; no time limit (+${stacks} after ${quiet} steps); one glob inks both; own side, self and Ritual drains (${drains}) never amped; 1v1 unchanged; ${inkedInPlay} teammate hits on inked enemies in an AI 2v2, fresh / reset / snapshot replays bit-identical`;
}

/**
 * One warrior a team: validateTeamLineup flags a team fielding one twice, GameSimulation refuses it
 * (new or reset, the match left as it was), the session never holds one (default and saved lineups,
 * picks, Random rolls) and the sim / report / trainer scripts refuse or never draw one. One warrior on
 * both teams, and the same duo on both sides, stay allowed where asked for by name.
 */
export function verifyTeamLineupRules(): string {
  const pool = PLAYABLE_WARRIOR_IDS;
  assert.ok(pool.length >= 4, 'Enough warriors for two duos that share nobody');

  // The rule
  assert.deepEqual(validateTeamLineup(['cat', 'boar', 'witch', 'demzo']), []);
  assert.deepEqual(validateTeamLineup(['cat', 'cat', 'boar', 'witch']), [], 'One warrior on both teams is fine');
  assert.deepEqual(validateTeamLineup(['cat', 'boar', 'boar', 'cat']), [], 'and so is the same duo on both sides');
  assert.deepEqual(validateTeamLineup(['cat', 'cat']), [], 'A 1v1 mirror is no team');
  const onA = validateTeamLineup(['cat', 'boar', 'cat', 'witch']);
  assert.equal(onA.length, 1);
  assert.match(onA[0], /Team A has cat twice/);
  const onB = validateTeamLineup(['cat', 'boar', 'witch', 'boar']);
  assert.equal(onB.length, 1);
  assert.match(onB[0], /Team B has boar twice/);
  assert.equal(validateTeamLineup(['cat', 'cat', 'cat', 'cat']).length, 2, 'Each team flagged');
  assert.deepEqual([0, 1, 2, 3].map((slot) => teammateSlotOf(slot)), [2, 3, 0, 1], 'Teammates: slots 0 + 2 (A), 1 + 3 (B)');
  for (const [first, second] of TEAM_SLOTS) assert.equal(teammateSlotOf(first), second);
  assert.equal(isDuoMirror(['cat', 'boar', 'boar', 'cat']), true, '{cat, boar} vs {boar, cat}: one duo');
  assert.equal(isDuoMirror(['cat', 'cat', 'boar', 'boar']), true);
  assert.equal(isDuoMirror(['cat', 'cat', 'boar', 'witch']), false, 'One shared warrior is no mirror');
  assert.equal(isDuoMirror(['cat', 'cat']), false);

  // Repair: every lineup of the roster comes back valid (each team keeps its first warrior, and never
  // a mirror once repaired); a valid one comes back as it was
  let repaired = 0;
  for (const a0 of pool) {
    for (const b0 of pool) {
      for (const a1 of pool) {
        for (const b1 of pool) {
          const ids = [a0, b0, a1, b1];
          const fixed = repairTeamLineup(ids, pool);
          const label = ids.join(', ');
          assert.deepEqual(validateTeamLineup(fixed), [], `${label}: repaired`);
          if (validateTeamLineup(ids).length === 0) {
            assert.deepEqual(fixed, ids, `${label}: valid, kept as it was`);
            continue;
          }
          repaired += 1;
          assert.ok(fixed.every((id, s) => id === ids[s] || (s >= 2 && ids[s] === ids[s - 2])), `${label}: only a duplicate's second slot changes`);
          assert.ok(!isDuoMirror(fixed), `${label}: repaired into no mirror`);
        }
      }
    }
  }
  const byDefault = repairTeamLineup([DEFAULT_WARRIOR_ID, DEFAULT_WARRIOR_ID, DEFAULT_WARRIOR_ID, DEFAULT_WARRIOR_ID], pool);
  assert.ok(byDefault[0] === DEFAULT_WARRIOR_ID && byDefault[1] === DEFAULT_WARRIOR_ID, 'The default warrior leads each team');

  // Random rolls: never the teammate's warrior, never a mirror while another pick avoids it, a re-roll
  // always another warrior, and every allowed pick comes up
  const random = mulberry32(20261224);
  const starts = [
    ['cat', 'boar', 'witch', 'demzo'],
    ['cat', 'cat', 'boar', 'witch'],
    ['cat', 'boar', 'boar', 'cat'],
  ];
  let rolls = 0;
  for (const ids of starts) {
    for (let slot = 0; slot < 4; slot++) {
      const withPick = (id: string) => ids.map((other, s) => (s === slot ? id : other));
      for (const avoidCurrent of [false, true]) {
        const seen = new Set<string>();
        for (let i = 0; i < 400; i++) {
          const pick = rollTeamSlotWarrior(ids, slot, pool, random, avoidCurrent);
          assert.notEqual(pick, ids[teammateSlotOf(slot)], `${ids.join(', ')} slot ${slot}: never the teammate's warrior`);
          assert.ok(!isDuoMirror(withPick(pick)), `${ids.join(', ')} slot ${slot}: never a mirror`);
          if (avoidCurrent) assert.notEqual(pick, ids[slot], 'A re-roll changes the warrior');
          seen.add(pick);
          rolls += 1;
        }
        const allowed = pool.filter((id) => id !== ids[teammateSlotOf(slot)] && (!avoidCurrent || id !== ids[slot]) && !isDuoMirror(withPick(id)));
        assert.deepEqual([...seen].sort(), [...allowed].sort(), `${ids.join(', ')} slot ${slot}: every allowed pick comes up`);
      }
    }
  }
  assert.equal(rollTeamSlotWarrior(['cat', 'boar', 'witch', 'cat'], 2, ['cat', 'boar'], random), 'boar', 'The only allowed pick, even into a mirror');
  assert.equal(rollTeamSlotWarrior(['cat', 'boar', 'witch', 'demzo'], 2, ['cat'], random), 'witch', "Only the teammate's warrior to draw: the slot keeps its own");
  assert.equal(rollTeamSlotWarrior(['cat', 'boar', 'witch', 'demzo'], 2, ['cat', 'witch'], random, true), 'witch', 'A re-roll with nothing else allowed keeps it');

  // The engine refuses one, new or reset (the match left as it was); everything else plays
  assert.throws(() => new GameSimulation(['cat', 'boar', 'cat', 'witch']), /Team A has cat twice/);
  assert.throws(() => new GameSimulation(['cat', 'boar', 'witch', 'boar']), /Team B has boar twice/);
  const lineup: Lineup = ['witch', 'cat', 'gods_knight', 'boar'];
  const sim = new GameSimulation(lineup);
  const twin = new GameSimulation(lineup);
  for (const s of [sim, twin]) {
    s.reset(lineup, 'playing', 'standard');
    stepTicks(s, 30);
  }
  const before = JSON.stringify(sim.exportSnapshot());
  assert.throws(() => sim.reset(['witch', 'cat', 'witch', 'boar'], 'playing', 'classic'), /Team A has witch twice/);
  assert.throws(() => sim.reset(['witch', 'cat', 'gods_knight', 'cat']), /Team B has cat twice/);
  assert.equal(JSON.stringify(sim.exportSnapshot()), before, 'A refused reset changes nothing');
  stepTicks(sim, 60);
  stepTicks(twin, 60);
  assert.equal(JSON.stringify(sim.exportSnapshot()), JSON.stringify(twin.exportSnapshot()), 'and the match plays on as if never asked');
  const allowedLineups = [
    ['cat', 'cat'],
    ['cat', 'cat', 'boar', 'witch'],
    ['cat', 'cat', 'boar', 'boar'],
    ['boar', 'witch', 'witch', 'boar'],
  ] as const;
  for (const ids of allowedLineups) {
    const s = new GameSimulation(ids);
    s.reset(ids, 'playing', 'standard');
    stepTicks(s, 30);
    assert.deepEqual(s.getState().fighters.map((g) => g.warriorId), [...ids], `${ids.join(', ')} plays`);
  }

  // The session never holds one: default and saved lineups, picks, Random rolls, every match it starts
  const store = new Map<string, string>();
  const host = globalThis as { window?: unknown };
  const hadWindow = 'window' in host;
  const oldWindow = host.window;
  const realRandom = Math.random;
  host.window = {
    innerWidth: 1280,
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, String(value)),
      removeItem: (key: string) => void store.delete(key),
    },
  };
  Math.random = mulberry32(7);
  const lineupKey = 'dodgeball-warriors:team-lineup:v1';
  let matches = 0;
  try {
    const first = new GameSession();
    first.setMatchFormat('2v2');
    const defaults = lineupToSlots(first.getLineup());
    assert.deepEqual(validateTeamLineup(defaults), [], `The default 2v2 lineup (${defaults.join(', ')})`);
    assert.ok(!isDuoMirror(defaults));
    assert.deepEqual(first.simulation.getState().fighters.map((g) => g.warriorId), defaults, 'and the match it sets up');

    // A lineup saved before the rule comes back repaired
    store.set(lineupKey, JSON.stringify({ slots: ['witch', 'boar', 'witch', 'boar'], random: [false, false, false, false] }));
    const s = new GameSession();
    const loaded = lineupToSlots(s.getLineup());
    assert.ok(loaded[0] === 'witch' && loaded[1] === 'boar', `The saved lineup was read (${loaded.join(', ')})`);
    assert.deepEqual(validateTeamLineup(loaded), [], 'and repaired');
    assert.deepEqual(s.simulation.getState().fighters.map((g) => g.warriorId), loaded, 'The match it sets up');

    // The teammate's own pick is refused; an enemy's warrior is fine
    s.setSlotWarrior(0, loaded[2]);
    s.setSlotWarrior(3, loaded[1]);
    assert.deepEqual(lineupToSlots(s.getLineup()), loaded, "No slot takes its teammate's warrior");
    s.setSlotWarrior(0, loaded[1]);
    assert.equal(lineupToSlots(s.getLineup())[0], loaded[1], "One warrior on both teams, picked by hand, is fine");

    // A Random teammate holding the warrior picked rolls another
    s.rollRandomSlot(2);
    assert.equal(s.getLineupRandom()[2], true);
    const rolled = lineupToSlots(s.getLineup())[2];
    s.setSlotWarrior(0, rolled);
    const after = lineupToSlots(s.getLineup());
    assert.equal(after[0], rolled, 'A0 takes the warrior its Random teammate had rolled');
    assert.notEqual(after[2], rolled, 'and the teammate rolls another');
    assert.equal(s.getLineupRandom()[2], true, 'still Random');
    assert.deepEqual(validateTeamLineup(after), []);

    // Every slot Random: no match fields one warrior twice on a team, nor a mirror
    for (let slot = 0; slot < 4; slot++) s.rollRandomSlot(slot);
    assert.ok(s.getLineupRandom().every(Boolean), 'All four Random');
    for (let m = 0; m < 300; m++) {
      s.startMatch();
      const roster = [...s.getMatchRoster()];
      assert.deepEqual(validateTeamLineup(roster), [], `Match ${m}: ${roster.join(', ')}`);
      assert.ok(!isDuoMirror(roster), `Match ${m}: no mirror (${roster.join(', ')})`);
      assert.deepEqual(s.simulation.getState().fighters.map((g) => g.warriorId), roster);
      matches += 1;
    }
    const saved = JSON.parse(store.get(lineupKey) ?? 'null') as { slots: string[] };
    assert.deepEqual(validateTeamLineup(saved.slots), [], 'What it saves is valid too');
  } finally {
    Math.random = realRandom;
    if (hadWindow) host.window = oldWindow;
    else delete host.window;
  }

  // The scripts: a lineup named with one warrior twice on a team is refused; generated ones never have one
  assert.throws(() => parseLineup('cat,cat', 'boar,witch'), /--team-a has cat twice/);
  assert.throws(() => parseLineup('cat,boar', 'witch,witch'), /--team-b has witch twice/);
  assert.deepEqual(parseLineup('cat,boar', 'boar,cat'), { teamA: ['cat', 'boar'], teamB: ['boar', 'cat'] }, 'A mirror named on purpose plays');
  assert.deepEqual(parseLineup('cat,boar', 'cat,witch'), { teamA: ['cat', 'boar'], teamB: ['cat', 'witch'] }, 'and one warrior on both teams');
  assert.throws(() => parseReportOptions(['--duo', 'cat,cat']), /two different warriors/);
  const reportAll = parseReportOptions(['--no-ablation'])!;
  const duos = trainerDuos(reportAll.warriors).length;
  const asSlots = ([a, b]: readonly [readonly [string, string], readonly [string, string]]) => lineupToSlots({ teamA: a, teamB: b });
  const reportLineups = listLineups({ ...reportAll, mirrors: true });
  for (const l of reportLineups) assert.deepEqual(validateTeamLineup(asSlots(l)), [], `report lineup ${l.join(' vs ')}`);
  assert.equal(reportLineups.filter((l) => isDuoMirror(asSlots(l))).length, duos, '--mirrors: each duo against itself');
  assert.equal(listLineups(reportAll).filter((l) => isDuoMirror(asSlots(l))).length, 0, 'and none without it');
  const reportJobs = buildReportJobs(parseReportOptions(['-n', '4', '--mirrors', '--no-ablation', '--warriors', 'cat,boar,witch,demzo', '-t', '1'])!);
  for (const j of reportJobs) assert.deepEqual(validateTeamLineup(j.warriors), [], `report match ${j.index}`);
  const train: TeamTrainOptions = {
    rounds: 1,
    games: 2,
    epochs: 1,
    stride: 12,
    checkGames: 2,
    threads: 1,
    seed: 7,
    warriors: [...pool],
    init: '1v1',
    from: '',
    out: resolve(process.cwd(), 'node_modules/.tmp/verify-no-2v2-weights.json'),
    maxTicks: 240,
  };
  const trainJobs = [...teamRoundJobs(1, train, true), ...teamRoundJobs(2, train, false), ...teamCheckJobs(train)];
  for (const j of trainJobs) {
    assert.deepEqual(validateTeamLineup(j.warriors), [], `trainer match ${j.warriors.join(', ')}`);
    assert.ok(!isDuoMirror(j.warriors), `trainer match ${j.warriors.join(', ')}: never a mirror`);
  }
  assert.throws(() => teamRoundJobs(1, { ...train, warriors: ['cat', 'cat', 'boar'] }, true), /Team [AB] has cat twice/);
  return `rule + mirror check; ${pool.length ** 4} roster lineups repaired (${repaired} fixed, never into a mirror); ${rolls} seeded rolls never the teammate's or a mirror; engine refuses (new / reset, match untouched), 1v1 / cross-team / mirror lineups play; session: default, saved, picks, Random (${matches} matches) all valid; ai-sim --team-a/-b, report (${reportLineups.length} lineups, ${reportJobs.length} jobs) and trainer (${trainJobs.length} jobs) clean`;
}

/**
 * ai-sim --2v2: a round robin of every duo (two different warriors) against every other duo with no
 * warrior in common, once per mode x difficulty; --mirrors adds the duos that share a warrior and
 * each duo against itself, still never one warrior twice on a team. Sides swap every game, teammates
 * every other pair; -n defaults to DEFAULT_2V2_GAMES; refused with --team-a / -b or too few warriors;
 * `npm run sim --2v2` (no --) works; a game's noise shift comes from the seed and the game alone.
 */
export function verifyTeamRoundRobinSim(): string {
  const pool = PLAYABLE_WARRIOR_IDS;
  const choose = (n: number, k: number): number => (k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k);
  const duoCount = choose(pool.length, 2);
  const duos = listDuos(pool);
  assert.equal(duos.length, duoCount, 'Every duo of two different warriors');
  for (const [a, b] of duos) assert.notEqual(a, b, 'never one warrior twice');
  const duoId = (duo: readonly string[]) => [...duo].sort().join('+');
  const pairId = (x: readonly string[], y: readonly string[]) => [duoId(x), duoId(y)].sort().join(' vs ');
  assert.equal(new Set(duos.map(duoId)).size, duoCount, 'each duo once, whatever its order');

  const plain = listTeamMatchups(pool, false);
  assert.equal(plain.length, choose(pool.length, 4) * 3, 'Four different warriors a matchup: C(n, 4) x the 3 ways to split them');
  for (const [x, y] of plain) assert.equal(new Set([...x, ...y]).size, 4, `${x} vs ${y}: no warrior shared`);
  assert.equal(new Set(plain.map(([x, y]) => pairId(x, y))).size, plain.length, 'each matchup once');
  const mirrored = listTeamMatchups(pool, true);
  assert.equal(mirrored.length, (duoCount * (duoCount + 1)) / 2, '--mirrors: every pair of duos, and each duo against itself');
  assert.equal(new Set(mirrored.map(([x, y]) => pairId(x, y))).size, mirrored.length, 'each once');
  assert.equal(mirrored.filter(([x, y]) => duoId(x) === duoId(y)).length, duoCount, 'one mirror a duo');

  // An `npm run sim --x` flag (no --) arrives as npm_config_x: none may leak in from the shell running this
  const envKeys = ['npm_config_2v2', 'npm_config_standard', 'npm_config_auto', 'npm_config_classic'];
  const savedEnv = envKeys.map((key) => [key, process.env[key]] as const);
  for (const key of envKeys) delete process.env[key];
  const options = (args: string[]) => parseSimOptions(['-t', '1', ...args])!;
  try {
    const all = options(['--2v2']);
    assert.equal(all.roundRobin, true);
    assert.equal(all.games, DEFAULT_2V2_GAMES, '--2v2: -n defaults to DEFAULT_2V2_GAMES');
    assert.equal(all.lineup, null);
    assert.deepEqual(all.warriors, [...pool], 'every warrior');
    assert.equal(options(['--2v2', '-n', '10']).games, 10, '-n still sets it');
    const duel = options([]);
    assert.equal(duel.roundRobin, false, 'no --2v2: 1v1');
    assert.equal(duel.games, DEFAULT_SIM_GAMES, 'with its own default');
    assert.deepEqual(options(['--standard', '--2v2', '-d', 'normal']).modes, ['standard']);
    assert.throws(() => options(['--2v2', '--team-a', 'cat,boar', '--team-b', 'witch,demzo']), /pick one of the two/);
    assert.throws(() => options(['--2v2', '--team-b', 'witch,demzo']), /pick one of the two/);
    assert.throws(() => options(['--2v2', '-w', 'cat,boar,witch']), /at least 4 warriors/);
    assert.equal(options(['--2v2', '--mirrors', '-w', 'boar,cat']).warriors.length, 2, '--mirrors: one duo will do');
    assert.throws(() => options(['--2v2', '--mirrors', '-w', 'cat']), /at least 2 warriors/);
    process.env.npm_config_2v2 = 'true';
    const viaNpm = options(['-d', 'normal']);
    assert.equal(viaNpm.roundRobin, true, '`npm run sim --2v2` (no --) is npm_config_2v2');
    assert.equal(viaNpm.games, DEFAULT_2V2_GAMES);
    assert.throws(() => options(['--team-a', 'cat,boar', '--team-b', 'witch,demzo']), /pick one of the two/, 'and is refused with a lineup too');
    delete process.env.npm_config_2v2;

    // Every matchup -n times per mode x difficulty: four AIs, four different warriors, a valid lineup
    const games = 4;
    const jobs = buildSimJobs(options(['--2v2', '-n', String(games)]));
    assert.equal(jobs.length, plain.length * games * all.modes.length * all.difficulties.length);
    jobs.forEach((job, i) => {
      assert.equal(job.index, i + 1);
      assert.equal(job.warriors.length, 4);
      assert.deepEqual(validateTeamLineup(job.warriors), [], `match ${job.index}`);
      assert.equal(new Set(job.warriors).size, 4, `match ${job.index}: no warrior shared`);
      assert.deepEqual(job.controllers, ['ai', 'ai', 'ai', 'ai']);
      assert.equal(job.lineupASide, undefined, 'no --team-a lineup');
    });
    // A matchup's games: its first duo on side 0 in even games; each teammate first in half of them
    const onSide0 = (job: SimJob, duo: readonly string[]) => TEAM_SLOTS[0].every((slot) => duo.includes(job.warriors[slot]));
    for (let start = 0; start < jobs.length; start += games) {
      const block = jobs.slice(start, start + games);
      const [a, b] = plain[(start / games) % plain.length];
      block.forEach((job, game) => {
        assert.equal(onSide0(job, a), game % 2 === 0, `match ${job.index}: ${a} on side ${game % 2}`);
        assert.equal(onSide0(job, b), game % 2 === 1);
      });
      for (const id of [...a, ...b]) {
        const first = block.filter((job) => TEAM_SLOTS.some(([slot]) => job.warriors[slot] === id)).length;
        assert.equal(first, games / 2, `${id} takes its team's first slot in half of ${a} vs ${b}'s games`);
      }
    }

    // A game's noise: from the seed and the game alone (not -w, -m, -d, -t), different game to game
    const gameId = (job: SimJob) => `${job.mode}|${job.difficulty}|${job.warriors.join(',')}|${job.noiseShift}`;
    const full = new Set(jobs.map(gameId));
    assert.ok(new Set(jobs.map((job) => job.noiseShift)).size > jobs.length * 0.95, 'each game its own noise shift');
    const subset = buildSimJobs(
      options(['--2v2', '-n', String(games), '--standard', '-d', 'perfect,normal', '-w', 'demzo,cat,witch,boar,sun', '-t', '3']),
    );
    assert.equal(subset.length, choose(5, 4) * 3 * games * 2);
    for (const job of subset) assert.ok(full.has(gameId(job)), `match ${job.index} plays as it does in the full round robin`);
    assert.deepEqual(buildSimJobs(options(['--2v2', '-n', String(games)])), jobs, 'the same options: the same games');
    const reseeded = buildSimJobs(options(['--2v2', '-n', String(games), '-s', '2']));
    assert.ok(reseeded.filter((job, i) => job.noiseShift !== jobs[i].noiseShift).length > jobs.length * 0.95, 'another seed: other games');
    assert.ok(buildSimJobs(options(['--2v2', '--exact', '-w', 'cat,boar,witch,demzo'])).every((job) => job.noiseShift === 0), '--exact');

    // --mirrors: duos that share a warrior and each duo against itself, still never one warrior twice on a team
    const mirrorJobs = buildSimJobs(options(['--2v2', '--mirrors', '-n', '2', '-w', 'witch,cat,boar', '-m', 'classic', '-d', 'chill']));
    assert.equal(mirrorJobs.length, ((3 * 4) / 2) * 2, '3 duos: 3 pairs + 3 mirrors, 2 games each');
    for (const job of mirrorJobs) assert.deepEqual(validateTeamLineup(job.warriors), [], `mirror match ${job.index}`);
    assert.equal(mirrorJobs.filter((job) => isDuoMirror(job.warriors)).length, 3 * 2, 'each duo against itself');

    // The other two modes build what they did: 1v1 pairs, and the one --team-a / -b lineup
    const duelJobs = buildSimJobs(options(['-w', 'cat,boar,witch']));
    assert.equal(duelJobs.length, 3 * DEFAULT_SIM_GAMES * all.modes.length * all.difficulties.length);
    assert.ok(duelJobs.every((job) => job.warriors.length === 2 && job.controllers === undefined), '1v1 jobs');
    const lineupJobs = buildSimJobs(options(['--team-a', 'cat,boar', '--team-b', 'witch,demzo', '-n', '2', '-m', 'auto', '-d', 'normal']));
    assert.deepEqual(
      lineupJobs.map((job) => [job.warriors, job.lineupASide]),
      [
        [lineupToSlots({ teamA: ['cat', 'boar'], teamB: ['witch', 'demzo'] }), 0],
        [lineupToSlots({ teamA: ['witch', 'demzo'], teamB: ['cat', 'boar'] }), 1],
      ],
      '--team-a / -b: one lineup, sides swapping',
    );
    return `${duoCount} duos: ${plain.length} matchups with no warrior shared (${mirrored.length} with --mirrors); options (-n ${DEFAULT_2V2_GAMES} default, -n, npm_config_2v2, refusals); ${jobs.length} jobs valid, sides and teammates swap, noise independent of -w / -m / -d / -t; 1v1 and --team-a/-b jobs unchanged`;
  } finally {
    for (const [key, value] of savedEnv) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

/** How many steps a scripted Requiem toggle is held for */
const REQUIEM_PRESS_STEPS = 10;
/**
 * A scripted press of Skelly Belly's E at script phase `phase`, held from each phase in `at` for
 * REQUIEM_PRESS_STEPS steps. Requiem is a stance: it flips once on a fresh press, however long the key is
 * held. Holding it means a press that lands in a hit's hitstop, when no input is read, still flips it on
 * the next live step. A faster boost makes hits land sooner, so that happens more often.
 */
const requiemPressed = (phase: number, ...at: number[]): boolean => at.some((a) => phase >= a && phase < a + REQUIEM_PRESS_STEPS);

/**
 * Skelly Belly's Requiem speeds up the shots of his side in flight. It changes travel speed only.
 * - His Skeleton Ball, thrown before Requiem and still flying, goes REQUIEM_SKELETON_SPEED_MULT times
 *   as fast from the step Requiem comes on, and is marked for the renderer's pop. The boost is applied
 *   once: holding Requiem, re-casting it in the same tick, or switching it off and on again gives the
 *   same multiplier, never its square. It is back to base speed the step Requiem ends.
 * - A Solar Wind handing a shot's speed back hands back the speed the boost leaves it.
 * - An enemy's shots are never boosted, nor his own ball once a Divine Aegis parries it or a Flick sends
 *   it back to the other side: either strips the boost at once, before the return speed is read.
 * - 2v2: his teammate's ball and Hellfire columns (an ability) in flight are boosted too. A ball thrown
 *   while Requiem plays is boosted from its first step, with no pop. The enemy's ball is untouched. Once
 *   he is knocked out, the boost is gone.
 * - Cast rate is unchanged. Per live tick, his teammate's cooldowns, attack cycle and throws are the same
 *   with Requiem ON and OFF: Classic holding Q, and Standard auto-fire. So are his own Q / W cooldowns,
 *   which keep ticking while his hands are busy.
 * - The boost itself draws no random number. Fresh and reset replays, and a guest from a mid-boost
 *   snapshot, stay bit-identical.
 * - Render: requiemShotGlow / requiemSkeletonGlow / requiemBoostPop, the pop a blink (at most 0.15 s).
 *   The spectral look fades in and out quickly (stepRequiemFade, RequiemFadeBook by projectile id,
 *   forgetting shots no longer drawn). Exactly one spectral skeleton shoves anything ball-sized (his
 *   Skeleton Ball, a standard ball), two or three a Hellfire column, from behind and along its flanks;
 *   Less Animation holds them still. A column's pop ring travels less far and is fainter than a ball's.
 *   The Skeleton Ball tracker glows while the ball rolls boosted, fades out once Requiem ends, and is
 *   unlit at once on its knock-back arc (a hit).
 * - Hellfire grows by its travel progress, never by time: START to END exactly, Requiem sooner, a Solar
 *   Wind later, no jump on a mid-flight toggle (8).
 * - As a boosted shot of his side ends, Requiem pays out once. Out through a back or side wall it leaves a
 *   Skull Marker, and any other way 1 Skeleton (9-11): per Hellfire column, never on a tick it flies on
 *   after, nor for his Skeleton Ball. The payouts are seeded like the Skeleton Ball's and replay
 *   bit-identical (12), and they are drawn as the shot's spectral skeleton breaking free (13).
 * - A shot a Divine Aegis parries or a Flick sends back away from his side ricochets and returns exactly
 *   as it would unboosted, paying nothing on a ricochet or at its end. His parried Skeleton Ball
 *   ricochets off a side wall as God's Knight's ball, then ends by its own rules for him (14).
 * - 2v2, his teammate's kit: a planted Sacred Sword and a Tangled Yarn Patch pop Skeletons as his Bone
 *   Walls do, every REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC while Requiem is ON (15, 16, 21); an enemy ball
 *   his teammate's Flick or Divine Aegis sends back is boosted at once and pays out once at its end (11,
 *   17); God's Hand's fall alone is hurried, paying 1 Skeleton off a hit or 1 Skull Marker off a whiff
 *   (18). All of it replays bit-identical (19).
 * - Every speed-up and beat reads its constant: ON / OFF twins of everything Requiem hurries (20) and the
 *   pop beat (21), run again by `npm test` in builds with both constants overridden, and an audit for the
 *   speed-up written out as a number (22). God's Hand's Requiem look, on the hand's own clock (23).
 */
export function verifyRequiemShotBoost(): string {
  const M = REQUIEM_SKELETON_SPEED_MULT;
  const report: string[] = [];
  const speedOf = (p: Projectile) => Math.hypot(p.vx, p.vz);
  /** Steps once (no hitstop in the way) and returns how far `p` moved over the ground */
  const stepMoved = (sim: Sim, p: Projectile, inputs: InputsBySlot = {}): number => {
    const x0 = p.x;
    const z0 = p.z;
    stepTicks(sim, 1, inputs);
    assert.equal(sim.getState().hitstopTimer, 0, 'No hitstop in the way');
    return Math.hypot(p.x - x0, p.z - z0);
  };
  /** A 1v1 in Classic: Skelly Belly (team 0) in the left lane, `foe` in the right one */
  const duel = (foe: string) => {
    const pair: [string, string] = ['skelly_belly', foe];
    const sim = new GameSimulation(pair);
    sim.reset(pair, 'playing', 'classic');
    sim.drainEvents();
    const skelly = sim.getFighterById(0);
    const enemy = sim.getFighterById(1);
    skelly.x = PLAYER_MIN_X;
    enemy.x = PLAYER_MAX_X;
    return { sim, skelly, enemy };
  };

  // 1. His mid-flight Skeleton Ball: boosted once, however Requiem is held, re-cast or switched
  {
    const { sim, skelly } = duel('cat');
    const ball = sim.spawnSkeletonBall(skelly);
    for (let i = 0; i < 3; i++) close(stepMoved(sim, ball), SKELLY_BALL_SPEED * DT, 'Base speed before Requiem');
    assert.equal(ball.requiemMult, undefined, 'Never boosted yet');
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, true, 'Requiem ON');
    close(stepMoved(sim, ball), SKELLY_BALL_SPEED * M * DT, 'The ball in flight: boosted the step Requiem comes on');
    close(speedOf(ball), SKELLY_BALL_SPEED * M, 'Its velocity scaled');
    assert.equal(ball.requiemMult, M);
    assert.equal(ball.requiemBoostedAt, ball.age, 'Marked for the pop: the boost reached it already flying');
    const poppedAt = ball.requiemBoostedAt;
    for (let i = 0; i < 20; i++) close(stepMoved(sim, ball), SKELLY_BALL_SPEED * M * DT, `Held ON: never compounding (step ${i})`);
    // Re-cast within one tick: off, then straight back on
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, false);
    skelly.ultCooldown = 0;
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, true);
    close(stepMoved(sim, ball), SKELLY_BALL_SPEED * M * DT, `Re-cast: ${M}x, never ${M * M}x`);
    assert.equal(ball.requiemBoostedAt, poppedAt, 'No new pop: it never lost the boost');
    sim.toggleSkellyRequiem(skelly);
    // Requiem Linger: still boosted while his arms come down (REQUIEM_QW_UNLOCK_SEC), never compounding
    // (held mid-court, so it is still in flight when the linger ends, however long that is)
    const linger = lingerSteps();
    const holdZ = ball.z;
    for (let i = 0; i < linger; i++) {
      ball.z = holdZ;
      close(stepMoved(sim, ball), SKELLY_BALL_SPEED * M * DT, `Its linger: still ${M}x as his arms come down (step ${i + 1} of ${linger})`);
    }
    assert.equal(ball.requiemBoostedAt, poppedAt, 'No new pop through its linger');
    close(stepMoved(sim, ball), SKELLY_BALL_SPEED * DT, 'Back to base speed the step its linger runs out');
    close(speedOf(ball), SKELLY_BALL_SPEED, 'Its velocity restored');
    assert.equal(ball.requiemMult, undefined);
    stepUntil(sim, 120, () => skelly.ultCooldown <= 0);
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, true, 'ON again once its cooldown is over');
    close(stepMoved(sim, ball), SKELLY_BALL_SPEED * M * DT, `Switched on again: ${M}x, never ${M * M}x`);
    assert.equal(ball.requiemBoostedAt, ball.age, 'A new pop');
    assert.ok(alive(sim, ball), 'In flight throughout');
    report.push(
      `Skeleton Ball ${SKELLY_BALL_SPEED} -> ${SKELLY_BALL_SPEED * M}/s mid-flight (held, re-cast, on-off-on: never ${M * M}x; ${lingerSteps()}-step linger once off)`,
    );
  }

  // 2. A Solar Wind handing a shot's speed back hands back the speed the boost leaves it
  {
    const { sim, skelly } = duel('cat');
    const ball = sim.spawnSkeletonBall(skelly);
    stepTicks(sim, 2);
    // As if a Solar Wind held it and lets go this step (no Sun blows on it, so it lets go at once)
    ball.windBaseSpeed = speedOf(ball);
    sim.toggleSkellyRequiem(skelly);
    stepTicks(sim, 1);
    assert.equal(ball.windBaseSpeed, undefined, 'The wind let go');
    close(speedOf(ball), SKELLY_BALL_SPEED * M, 'It handed back the boosted speed');
    sim.toggleSkellyRequiem(skelly);
    // Through its linger the boost holds; the wind letting go the step it runs out hands back the base speed
    // (the ball held mid-court, so it is still in flight then)
    const holdZ = ball.z;
    for (let i = 0; i < lingerSteps() - 1; i++) {
      ball.z = holdZ;
      stepTicks(sim, 1);
    }
    ball.windBaseSpeed = speedOf(ball);
    stepTicks(sim, 1);
    close(speedOf(ball), SKELLY_BALL_SPEED * M, 'Requiem lingering: it hands back the boosted speed');
    ball.windBaseSpeed = speedOf(ball);
    stepTicks(sim, 1);
    close(speedOf(ball), SKELLY_BALL_SPEED, 'Requiem over (its linger run out): it hands back the base speed');
    report.push('Solar Wind hand-back keeps the boost in step (through its linger)');
  }

  // 3. Never an enemy's shot, nor his own once parried to the other side
  {
    const { sim, skelly, enemy } = duel('cat');
    const foeBall = sim.spawnStandardAttack(enemy);
    sim.toggleSkellyRequiem(skelly);
    for (let i = 0; i < 5; i++) close(stepMoved(sim, foeBall), STANDARD_ATTACK_SPEED * DT, "An enemy's ball: untouched");
    assert.equal(foeBall.requiemMult, undefined);
    assert.equal(foeBall.requiemBoostedAt, undefined);
  }
  {
    const { sim, skelly, enemy: gk } = duel('gods_knight');
    const ball = sim.spawnSkeletonBall(skelly);
    sim.toggleSkellyRequiem(skelly);
    stepTicks(sim, 2);
    close(speedOf(ball), SKELLY_BALL_SPEED * M, 'Boosted');
    ball.x = 0;
    (sim as unknown as { aegisParryProjectile(p: Projectile, by: FighterState): void }).aegisParryProjectile(ball, gk);
    assert.equal(ball.ownerTeam, gk.team, "Parried: it flies for God's Knight now");
    // Stripped by the parry itself, before its return speed was read: never sent back boosted
    assert.equal(ball.requiemMult, undefined, 'The parry clears Requiem at once');
    close(speedOf(ball), SKELLY_BALL_SPEED * GK_DEFLECT_SPEED_MULT, 'Sent back at its unboosted speed, there and then');
    stepTicks(sim, 1);
    close(speedOf(ball), SKELLY_BALL_SPEED * GK_DEFLECT_SPEED_MULT, 'Unboosted the step it changed sides');
    assert.equal(ball.requiemMult, undefined);
  }
  {
    // Flicked back by an enemy Hentopius: his now, and unboosted the step it flies for him
    const { sim, skelly, enemy: hen } = duel('hentopius');
    const ball = sim.spawnSkeletonBall(skelly);
    sim.toggleSkellyRequiem(skelly);
    stepTicks(sim, 2);
    close(speedOf(ball), SKELLY_BALL_SPEED * M, 'Boosted');
    ball.x = 0;
    (sim as unknown as { flickProjectile(p: Projectile, by: FighterState): void }).flickProjectile(ball, hen);
    assert.equal(ball.ownerTeam, hen.team, 'Flicked: it flies for Hentopius now');
    assert.equal(ball.requiemMult, undefined, 'The Flick clears Requiem at once');
    close(speedOf(ball), SKELLY_BALL_SPEED * TENTACLE_DEFLECT_SPEED_MULT, 'Sent back at its unboosted speed, there and then');
    stepTicks(sim, 1);
    assert.ok(alive(sim, ball), 'Still in flight');
    close(speedOf(ball), SKELLY_BALL_SPEED * TENTACLE_DEFLECT_SPEED_MULT, 'Unboosted the step it changed sides');
    assert.equal(ball.requiemMult, undefined);
    report.push('enemy shots never boosted; a parried or Flicked ball unboosted at once');
  }

  // 4. 2v2: his teammate's ball and Hellfire columns in flight, never the enemy's; gone once he is down
  {
    const { sim, f } = teamRig(['skelly_belly', 'cat', 'demzo', 'boar']);
    const [skelly, cat, demzo, boar] = f;
    skelly.x = COURT_2V2.playerMinX;
    demzo.x = COURT_2V2.playerMaxX;
    cat.x = 0;
    boar.x = 0;
    const mateBall = sim.spawnStandardAttack(demzo);
    const foeBall = sim.spawnStandardAttack(cat);
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 2: CAST_E });
    const columns = sim.getState().projectiles.filter((p) => p.visualType === 'demzo_hellfire' && p.ownerTeam === demzo.team);
    assert.equal(columns.length, 3, "His teammate's Firestorm is out");
    const vz0 = columns.map((c) => c.vz);
    stepTicks(sim, 1);
    columns.forEach((c, k) => close(c.vz, vz0[k], 'A column creeps at a steady speed'));
    close(speedOf(mateBall), STANDARD_ATTACK_SPEED, "His teammate's ball at base speed before Requiem");
    sim.toggleSkellyRequiem(skelly);
    const z0 = columns.map((c) => c.z);
    close(stepMoved(sim, mateBall), STANDARD_ATTACK_SPEED * M * DT, "His teammate's ball in flight: boosted");
    assert.equal(mateBall.requiemMult, M);
    assert.equal(mateBall.requiemBoostedAt, mateBall.age, 'and popped');
    columns.forEach((c, k) => {
      assert.ok(alive(sim, c), 'The column is still out');
      close(c.vz, vz0[k] * M, "His teammate's Hellfire column (an ability in flight): boosted");
      close(c.z - z0[k], vz0[k] * M * DT, 'It creeps that much further');
      assert.equal(c.requiemMult, M);
    });
    close(speedOf(foeBall), STANDARD_ATTACK_SPEED, "The enemy's ball: untouched");
    assert.equal(foeBall.requiemMult, undefined);
    const lateBall = sim.spawnStandardAttack(demzo);
    close(stepMoved(sim, lateBall), STANDARD_ATTACK_SPEED * M * DT, 'Thrown while Requiem plays: boosted from its first step');
    assert.equal(lateBall.requiemBoostedAt, undefined, 'No pop: it was never slower');
    knockOut(sim, skelly, cat);
    clearHitstop(sim);
    assert.ok(alive(sim, lateBall), "His teammate's ball is still flying");
    close(stepMoved(sim, lateBall), STANDARD_ATTACK_SPEED * DT, "He is down: his teammate's ball is back to base speed");
    assert.equal(lateBall.requiemMult, undefined);
    report.push(`2v2: teammate's ball and 3 Hellfire columns x${M}, enemy's untouched, gone on his KO`);
  }

  // 5. Cast rate unchanged: twins with Requiem ON and OFF, compared live tick by live tick
  for (const mode of ['classic', 'standard'] as const) {
    const cadence = (requiem: boolean) => {
      const { sim, f } = teamRig(['skelly_belly', 'cat', 'sun', 'gods_knight'], mode);
      const [skelly, cat, sun, gk] = f;
      skelly.x = COURT_2V2.playerMinX;
      sun.x = COURT_2V2.playerMaxX;
      cat.x = 0;
      gk.x = 0.6;
      skelly.qCooldown = 1;
      skelly.wCooldown = 3;
      // Standard: his own Q / W would fire in the OFF twin only, so they stay on a long cooldown in both and
      // only the boost differs (his cooldowns are then compared in Classic, where he never casts). Never his
      // hands' lock: that is Requiem's linger, the boost itself
      if (mode === 'standard') {
        skelly.qCooldown = 999;
        skelly.wCooldown = 999;
      }
      if (requiem) sim.toggleSkellyRequiem(skelly);
      const hold: InputsBySlot = mode === 'classic' ? { 2: { ...IDLE, q: true } } : {};
      const trace: string[] = [];
      let boosted = 0;
      let throws = 0;
      for (let i = 0; i < 2000 && sim.getState().tick < 420; i++) {
        const tick = sim.getState().tick;
        const events = stepTicks(sim, 1, hold);
        for (const p of sim.getState().projectiles) if (ownerSlotOf(p) === sun.id && (p.requiemMult ?? 1) > 1) boosted += 1;
        if (sim.getState().tick === tick) continue;
        const thrown = events.filter((e) => e.type === 'throw' && e.warriorId === 'sun').length;
        throws += thrown;
        const own = mode === 'classic' ? `|${skelly.qCooldown}|${skelly.wCooldown}` : '';
        trace.push(
          `${sim.getState().tick}|${sun.qCooldown}|${sun.wCooldown}|${sun.ultCooldown}|${sun.attackTimer}|${sun.throwLockout}|${thrown}${own}`,
        );
      }
      assert.equal(skelly.skellyRequiem, requiem, `${mode}: Requiem stayed ${requiem ? 'ON' : 'OFF'}`);
      return { trace, boosted, throws };
    };
    const on = cadence(true);
    const off = cadence(false);
    assert.ok(on.throws >= 3, `${mode}: his teammate kept throwing (${on.throws})`);
    assert.ok(on.boosted > 0 && off.boosted === 0, `${mode}: only the ON twin's shots were boosted`);
    assertSameRun(on.trace, off.trace, `${mode}: teammate's cooldowns, attack cycle and throws (and his own Q / W in Classic)`);
    report.push(`${mode}: ${on.throws} teammate throws in ${on.trace.length} live ticks, cadence identical ON / OFF`);
  }

  // 6. Deterministic: no random draw, fresh = reset, and a guest from a mid-boost snapshot
  {
    const twin = (requiem: boolean) => {
      const { sim, skelly } = duel('cat');
      const ball = sim.spawnSkeletonBall(skelly);
      if (requiem) sim.toggleSkellyRequiem(skelly);
      stepTicks(sim, 30);
      return { rng: sim.getState().rngState, z: ball.z };
    };
    const on = twin(true);
    const off = twin(false);
    assert.equal(on.rng, off.rng, 'The boost draws nothing from state.rngState');
    assert.ok(on.z < off.z - 0.5, 'while the boosted ball flew further');
  }
  const pair: [string, string] = ['skelly_belly', 'cat'];
  /** Throws, switches Requiem on with the ball in flight, then off again: every 120 steps */
  const scriptInput = (i: number): PlayerInput[] => {
    const phase = i % 120;
    return [
      { ...IDLE, q: phase === 5, ult: requiemPressed(phase, 20, 60), moveX: Math.floor(i / 45) % 2 === 0 ? 0.5 : -0.5 },
      { ...IDLE, q: i % 37 === 3, moveX: Math.floor(i / 29) % 2 === 0 ? -1 : 1 },
    ];
  };
  const scripted = (sim: Sim, steps: number) => {
    sim.reset(pair, 'playing', 'classic');
    sim.drainEvents();
    const run: string[] = [];
    let boostedFrames = 0;
    let pops = 0;
    for (let i = 0; i < steps; i++) {
      sim.stepWithInputs(scriptInput(i), DT);
      run.push(digestOf(sim, sim.drainEvents()));
      const ps = sim.getState().projectiles;
      if (ps.some((p) => (p.requiemMult ?? 1) > 1)) boostedFrames += 1;
      if (ps.some((p) => p.requiemBoostedAt !== undefined && p.requiemBoostedAt === p.age)) pops += 1;
    }
    return { run, boostedFrames, pops };
  };
  const fresh = scripted(new GameSimulation(pair), 720);
  const reused = new GameSimulation(['boar', 'witch']);
  reused.reset(['boar', 'witch'], 'playing', 'standard');
  stepTicks(reused, 300);
  const again = scripted(reused, 720);
  assert.ok(fresh.boostedFrames > 60 && fresh.pops >= 3, `The script boosts balls in flight (${fresh.boostedFrames} frames, ${fresh.pops} pops)`);
  assertSameRun(fresh.run, again.run, 'Requiem boost replay: fresh vs reset');
  {
    const host = new GameSimulation(pair);
    host.reset(pair, 'playing', 'classic');
    let i = 0;
    for (; i < 720; i++) {
      host.stepWithInputs(scriptInput(i), DT);
      if (host.getState().projectiles.some((p) => p.requiemBoostedAt !== undefined && (p.requiemMult ?? 1) > 1)) break;
    }
    assert.ok(i < 720, 'Snapshot taken with a boosted ball in flight');
    host.drainEvents();
    const guest = new GameSimulation(pair);
    guest.reset(pair, 'playing', 'classic');
    guest.applySnapshot(host.exportSnapshot());
    assert.equal(guest.getState().rngState, host.getState().rngState, 'Snapshot: rng');
    const boostOf = (s: Sim) => s.getState().projectiles.map((p) => [p.id, p.vx, p.vz, p.requiemMult ?? 1, p.requiemBoostedAt ?? -1]);
    assert.deepEqual(boostOf(guest), boostOf(host), 'Snapshot: the boost and its pop travel');
    const hostRun: string[] = [];
    const guestRun: string[] = [];
    for (let k = 1; k <= 240; k++) {
      host.stepWithInputs(scriptInput(i + k), DT);
      guest.stepWithInputs(scriptInput(i + k), DT);
      hostRun.push(digestOf(host, host.drainEvents()));
      guestRun.push(digestOf(guest, guest.drainEvents()));
    }
    assertSameRun(guestRun, hostRun, 'Requiem boost: guest from a mid-boost snapshot');
  }
  report.push(`the boost draws no rng; ${fresh.run.length}-step replays (${fresh.boostedFrames} boosted frames, ${fresh.pops} pops) fresh = reset = snapshot guest`);

  // 7. Render: the shared glow's rules, the spectral look's fade and skeletons, and the Skeleton Ball tracker
  {
    const POP = REQUIEM_BOOST_POP_SEC;
    assert.ok(POP > 0 && POP <= 0.15 + 1e-9, `The pop is a blink (${POP}s, at most 0.15s)`);
    assert.equal(requiemBoostPop(0), 1, 'The pop is full at once');
    close(requiemBoostPop(POP / 4), 0.75, 'and fades');
    assert.equal(requiemBoostPop(POP), 0);
    assert.equal(requiemBoostPop(Infinity), 0);
    assert.equal(requiemBoostPop(Number.NaN), 0);
    const shot = { requiemMult: M, requiemBoostedAt: 1, age: 1.1 };
    const g = requiemShotGlow(shot);
    assert.equal(g.boosted, true, 'A boosted shot glows');
    close(g.since, 0.1, 'Its pop clock');
    assert.deepEqual(requiemShotGlow({ age: 1 }), { boosted: false, since: Infinity }, 'Unboosted: no glow');
    assert.equal(requiemShotGlow({ requiemMult: M, age: 1 }).since, Infinity, 'Boosted from its first step: no pop');
    assert.equal(requiemShotGlow({ ...shot, isStuckSword: true }).boosted, false, 'Never a planted sword');
    assert.equal(requiemShotGlow({ ...shot, stuckWallId: 9 }).boosted, false, 'Never a sword stuck in a Bone Wall');
    assert.equal(requiemShotGlow({ ...shot, isInvisible: true }).boosted, false, 'Never a hidden stealth eyeball');
    const sg = requiemSkeletonGlow({ skellyRequiem: true, skellyRequiemTime: 0.05, skellyHandsLockTimer: 0, hp: 40 });
    assert.ok(sg.boosted && sg.since === 0.05, 'His skeletons glow, popping as Requiem comes on');
    assert.equal(requiemSkeletonGlow({ skellyRequiem: false, skellyRequiemTime: 0, skellyHandsLockTimer: 0, hp: 40 }).boosted, false);
    assert.equal(
      requiemSkeletonGlow({ skellyRequiem: true, skellyRequiemTime: 1, skellyHandsLockTimer: 0, hp: 0 }).boosted,
      false,
      'Not once he is down',
    );
    // Requiem Linger: switched off, his arms still coming down (REQUIEM_QW_UNLOCK_SEC), they glow on, no new pop
    const lg = requiemSkeletonGlow({ skellyRequiem: false, skellyRequiemTime: 0, skellyHandsLockTimer: REQUIEM_QW_UNLOCK_SEC / 2, hp: 40 });
    assert.ok(lg.boosted && lg.since === Infinity, 'Through its linger they glow on, with no pop');
    assert.equal(
      requiemSkeletonGlow({ skellyRequiem: false, skellyRequiemTime: 0, skellyHandsLockTimer: REQUIEM_QW_UNLOCK_SEC / 2, hp: 0 }).boosted,
      false,
      'Never lingering once he is down',
    );

    // The spectral look fades in and out quickly, never switching (a shot that hits is simply gone)
    let lit = 0;
    let inSteps = 0;
    while (lit < 1) {
      const next = stepRequiemFade(lit, true, DT);
      assert.ok(next > lit, 'Fading in');
      lit = next;
      inSteps += 1;
    }
    assert.ok(
      inSteps * DT >= REQUIEM_FADE_IN_SEC - 1e-9 && inSteps * DT <= REQUIEM_FADE_IN_SEC + DT + 1e-9,
      'Fully in after REQUIEM_FADE_IN_SEC',
    );
    let outSteps = 0;
    while (lit > 0) {
      const next = stepRequiemFade(lit, false, DT);
      assert.ok(next < lit, 'Fading out');
      lit = next;
      outSteps += 1;
    }
    assert.ok(outSteps * DT <= REQUIEM_FADE_OUT_SEC + DT + 1e-9, 'Gone within REQUIEM_FADE_OUT_SEC');
    assert.ok(REQUIEM_FADE_OUT_SEC <= 0.25, 'No lingering: the fade-out is quick');
    assert.equal(stepRequiemFade(1, false, Infinity), 0, 'Unlit at once when asked (a hit)');
    const book = new RequiemFadeBook();
    book.begin();
    assert.equal(book.level(7, true, 0), 0, 'A shot first met starts unlit');
    book.level(8, true, DT);
    book.end();
    assert.equal(book.size, 2);
    book.begin();
    close(book.level(7, true, DT), DT / REQUIEM_FADE_IN_SEC, 'Its fade carries over by id');
    book.end();
    assert.equal(book.size, 1, 'A shot no longer drawn is forgotten');

    // Spectral skeletons: exactly one on anything ball-sized, two or three on a Hellfire column
    assert.equal(requiemPusherCount({ radius: SKELLY_BALL_RADIUS }), 1, 'One on his Skeleton Ball');
    assert.equal(requiemPusherCount({ radius: STANDARD_ATTACK_RADIUS }), 1, 'One on a standard ball');
    for (const halfWidth of [HELLFIRE_START_HALF_WIDTH, HELLFIRE_END_HALF_WIDTH]) {
      const crew = requiemPusherCount({ radius: HELLFIRE_HALF_DEPTH, halfWidth });
      assert.ok(crew >= 2 && crew <= 3, `A small crew on a Hellfire column (${crew})`);
    }
    const spots: RequiemPusherSpot[] = [];
    requiemPusherLayout(1, STANDARD_ATTACK_RADIUS, STANDARD_ATTACK_RADIUS, 0, spots);
    assert.ok(spots[0].role === 'push' && spots[0].side === 0, 'A ball: pushed from straight behind');
    assert.ok(spots[0].back > STANDARD_ATTACK_RADIUS, 'from behind its back');
    const colCrew = requiemPusherCount({ radius: HELLFIRE_HALF_DEPTH, halfWidth: HELLFIRE_END_HALF_WIDTH });
    requiemPusherLayout(colCrew, HELLFIRE_END_HALF_WIDTH, HELLFIRE_HALF_DEPTH, 0, spots);
    assert.ok(spots[0].back > HELLFIRE_HALF_DEPTH, 'A column: one shoving from behind it');
    for (let k = 1; k < colCrew; k++) {
      assert.ok(Math.abs(spots[k].side) > HELLFIRE_END_HALF_WIDTH, 'the others clinging to its flanks');
      assert.ok(Math.abs(spots[k].back) < HELLFIRE_HALF_DEPTH, 'alongside it');
    }
    if (colCrew === 3) assert.ok(spots[1].side * spots[2].side < 0, 'one on each flank');
    const stillA = { ...requiemPusherPose('push', 0.3, 1, true) };
    const stillB = { ...requiemPusherPose('push', 1.7, 1, true) };
    assert.deepEqual(stillA, stillB, 'Less Animation holds them still');
    const movingB = { ...requiemPusherPose('push', 1.7, 1, false) };
    assert.notDeepEqual({ ...requiemPusherPose('push', 0.3, 1, false) }, movingB, 'and otherwise they heave');

    // The pop ring: small on a ball, smaller and fainter on a Hellfire column (the floor stays readable)
    const ballRing = { ...requiemPopRing(1, STANDARD_ATTACK_RADIUS, STANDARD_ATTACK_RADIUS) };
    const colRing = { ...requiemPopRing(1, HELLFIRE_END_HALF_WIDTH, HELLFIRE_HALF_DEPTH) };
    assert.ok(colRing.opacity < ballRing.opacity * 0.5, `A column's pop is faint (${colRing.opacity.toFixed(2)} vs ${ballRing.opacity.toFixed(2)})`);
    const colEdge = HELLFIRE_HALF_DEPTH * requiemHaloReach(HELLFIRE_END_HALF_WIDTH, HELLFIRE_HALF_DEPTH);
    const colFar = requiemPopRing(1e-6, HELLFIRE_END_HALF_WIDTH, HELLFIRE_HALF_DEPTH).rz - colEdge;
    const ballEdge = STANDARD_ATTACK_RADIUS * requiemHaloReach(STANDARD_ATTACK_RADIUS, STANDARD_ATTACK_RADIUS);
    const ballFar = requiemPopRing(1e-6, STANDARD_ATTACK_RADIUS, STANDARD_ATTACK_RADIUS).rz - ballEdge;
    assert.ok(ballFar <= REQUIEM_POP_RING_GROW + 1e-9 && colFar < ballFar, "and travels less far than a ball's");
    assert.equal(requiemPopRing(0, STANDARD_ATTACK_RADIUS, STANDARD_ATTACK_RADIUS).opacity, 0, 'No pop, no ring');

    const { sim, skelly, enemy } = duel('cat');
    enemy.x = skelly.x;
    const tracker = skeletonBallTracker(sim);
    const ball = sim.spawnSkeletonBall(skelly);
    stepTicks(sim, 3);
    tracker.sync(sim.getState(), DT);
    assert.equal(tracker.get(ball.id)?.requiemBoosted, false, 'Unboosted ball: no glow');
    sim.toggleSkellyRequiem(skelly);
    stepTicks(sim, 1);
    tracker.sync(sim.getState(), DT);
    const v = tracker.get(ball.id);
    assert.ok(v && v.requiemBoosted && v.outcome === 'rolling', 'The rolling ball glows once Requiem boosts it');
    assert.equal(requiemBoostPop(v.requiemSince), 1, 'and pops');
    close(v.requiemLevel, DT / REQUIEM_FADE_IN_SEC, 'its spectral look fading in');
    let rollingLevel = v.requiemLevel;
    stepUntil(sim, 240, () => {
      tracker.sync(sim.getState(), DT);
      const rv = tracker.get(ball.id);
      if (rv?.outcome === 'rolling') rollingLevel = rv.requiemLevel;
      return sim.getState().skellyBounces.some((b) => b.ballId === ball.id);
    });
    assert.equal(rollingLevel, 1, 'Fully lit while it rolled on boosted');
    tracker.sync(sim.getState(), DT);
    const knocked = tracker.get(ball.id);
    assert.ok(knocked && knocked.outcome === 'bouncing', 'It hit him and was knocked back');
    assert.equal(knocked.requiemBoosted, false, 'No glow on its knock-back arc: the boost never touches it');
    assert.equal(knocked.requiemLevel, 0, 'Its spectral look gone at once: a hit leaves nothing lingering');
  }
  {
    // Requiem ending while the ball still rolls: lit through its linger, then its spectral look fades out
    // quickly, the ball rolling on
    const { sim, skelly } = duel('cat');
    const tracker = skeletonBallTracker(sim);
    const ball = sim.spawnSkeletonBall(skelly);
    sim.toggleSkellyRequiem(skelly);
    for (let i = 0; i < 10; i++) {
      stepTicks(sim, 1);
      tracker.sync(sim.getState(), DT);
    }
    assert.equal(tracker.get(ball.id)?.requiemLevel, 1, 'Lit');
    sim.toggleSkellyRequiem(skelly);
    // (held mid-court through its linger, so it has room left to roll on as it fades)
    const holdZ = ball.z;
    for (let i = 0; i < lingerSteps(); i++) {
      ball.z = holdZ;
      stepTicks(sim, 1);
      tracker.sync(sim.getState(), DT);
      const lv = tracker.get(ball.id);
      assert.ok(lv && lv.requiemBoosted && lv.requiemLevel === 1, `Its linger: still boosted and lit (step ${i + 1})`);
    }
    stepTicks(sim, 1);
    tracker.sync(sim.getState(), DT);
    const v = tracker.get(ball.id);
    assert.ok(v && !v.requiemBoosted && v.outcome === 'rolling', 'Requiem over (its linger run out): unboosted, still rolling');
    close(v.requiemLevel, 1 - DT / REQUIEM_FADE_OUT_SEC, 'fading out, not switched off');
    let frames = 1;
    while (v.requiemLevel > 0) {
      stepTicks(sim, 1);
      tracker.sync(sim.getState(), DT);
      frames += 1;
      assert.ok(frames * DT <= REQUIEM_FADE_OUT_SEC + DT + 1e-9, 'and gone within REQUIEM_FADE_OUT_SEC');
    }
    assert.equal(v.outcome, 'rolling', 'faded out while the ball rolled on');
    report.push('render glow (lit through its linger), fade, spectral skeletons (1 a ball, 2-3 a column), calm column pop, Skeleton Ball tracker');
  }
  // 8-13. Hellfire's progress-driven growth, and Requiem's payout as a boosted shot of his side ends
  report.push(verifyRequiemHellfireGrowth());
  report.push(verifyRequiemHellfireEnds());
  report.push(verifyRequiemShotEnds());
  report.push(verifyRequiemMultiShotEnds());
  report.push(verifyRequiemPayoutReplay());
  report.push(verifyRequiemHopRender());
  report.push(verifyRequiemParryRicochets());
  // 15-23. Requiem on his teammate's kit (2v2): planted attacks, allied Flick, God's Hand, replays, the
  // speed-up and pop beat read from their constants (npm test overrides both), God's Hand's look
  report.push(verifyRequiemPopInterval());
  report.push(verifyRequiemAlliedFlick());
  report.push(verifyRequiemGodsHand());
  report.push(verifyRequiemTeammateReplay());
  report.push(verifyRequiemMultScaling());
  report.push(verifyRequiemMultAudit());
  report.push(verifyGodsHandRequiemRender());
  return report.join('; ');
}

// ---- Requiem's payout: a boosted shot of his side that ends breaks its spectral skeleton free ----

type RequiemEndEvent = Extract<SimEvent, { type: 'requiem_shot_end' }>;
type BallLandEvent = Extract<SimEvent, { type: 'skelly_ball_land' }>;

const requiemEnds = (events: readonly SimEvent[]): RequiemEndEvent[] =>
  events.filter((e): e is RequiemEndEvent => e.type === 'requiem_shot_end');
const ballLands = (events: readonly SimEvent[]): BallLandEvent[] =>
  events.filter((e): e is BallLandEvent => e.type === 'skelly_ball_land');
type ShatterEvent = Extract<SimEvent, { type: 'skelly_ball_shatter' }>;
const shattersOf = (events: readonly SimEvent[]): ShatterEvent[] =>
  events.filter((e): e is ShatterEvent => e.type === 'skelly_ball_shatter');
const requiemHops = (sim: Sim): SkeletonBallBounce[] => sim.getState().skellyBounces.filter((b) => b.requiem === true);
const skeletonsOf = (sim: Sim, slot: number) => sim.getState().skeletons.filter((s) => s.active && ownerSlotOf(s) === slot);
const skullsOf = (sim: Sim, slot: number) => sim.getState().skulls.filter((s) => s.active && ownerSlotOf(s) === slot);
/** `team`'s Hellfire columns in flight, lane -1 first */
const hellfireOf = (sim: Sim, team: Team): Projectile[] =>
  sim
    .getState()
    .projectiles.filter((p) => p.visualType === 'demzo_hellfire' && p.ownerTeam === team)
    .sort((a, b) => (a.spreadLane ?? 0) - (b.spreadLane ?? 0));

/** The seeded draws that took state.rngState from `before` to `after` (each adds 0x6d2b79f5: nextRandom), or -1 */
function drawsBetween(before: number, after: number): number {
  for (let k = 0; k <= 64; k++) if (((before + k * 0x6d2b79f5) >>> 0) === after) return k;
  return -1;
}

/** The sim's own private helpers a scenario is set up with */
interface RequiemScenarioPrivates {
  spawnSkeleton(owner: number, x: number, z: number, source: SkeletonSourceSlot, revived: boolean, sourceProjId: number): unknown;
  spawnSkullMarker(owner: number, x: number, z: number): unknown;
  endSolarWind(sun: FighterState): void;
  /** Cat's Tangled Yarn lob, thrown at her nearest enemy right now (as from the top of her leap) */
  throwCatYarnLob(cat: FighterState): void;
}
const scenarioPrivates = (sim: Sim): RequiemScenarioPrivates => sim as unknown as RequiemScenarioPrivates;

/** A 2v2 with Skelly Belly in slot 0 (Team A), out of the way in his own left lane, Requiem ON unless asked */
function requiemRig(lineup: Lineup, requiem = true): { sim: Sim; f: FighterState[]; skelly: FighterState } {
  const { sim, f } = teamRig(lineup);
  const skelly = f[0];
  assert.equal(skelly.warriorId, 'skelly_belly', 'Skelly Belly in slot 0');
  skelly.x = COURT_2V2.playerMinX;
  if (requiem) {
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, true, 'Requiem ON');
  }
  return { sim, f, skelly };
}

/** What one shot's end paid Requiem (followShot) */
interface ShotEnd {
  /** Every event, from the first step on */
  events: SimEvent[];
  /** The events of the step it left play on */
  endStep: SimEvent[];
  /** Requiem's payouts on that step */
  ends: RequiemEndEvent[];
  /** The knock-back hop that step started for his Skeleton (copied as it took off), if any */
  hop: SkeletonBallBounce | undefined;
  /** The seeded draws on that step */
  draws: number;
  /** Requiem Skeletons landing, from that step on */
  lands: BallLandEvent[];
  /** His (slot 0's) new Skeletons and Skull Markers once every hop is down */
  skeletons: ReturnType<typeof skeletonsOf>;
  skulls: ReturnType<typeof skullsOf>;
}

/**
 * Steps until `proj` leaves play (at most `max` steps), checking that nothing pays out while it is still in
 * play (a hit it flies on after, a guard tick, a wall bounce), then until every knock-back hop has landed.
 * `watch` sees each of its steps (the end step too) with the seeded draws made on it.
 */
function followShot(
  sim: Sim,
  proj: Projectile,
  max = 600,
  inputs: InputsBySlot = {},
  watch?: (step: readonly SimEvent[], draws: number) => void,
): ShotEnd {
  const skelIds = new Set(skeletonsOf(sim, 0).map((s) => s.id));
  const skullIds = new Set(skullsOf(sim, 0).map((s) => s.id));
  const events: SimEvent[] = [];
  let endStep: SimEvent[] | null = null;
  let hop: SkeletonBallBounce | undefined;
  let draws = -1;
  for (let i = 0; i < max && endStep === null; i++) {
    const rng = sim.getState().rngState;
    const step = stepTicks(sim, 1, inputs);
    events.push(...step);
    watch?.(step, drawsBetween(rng, sim.getState().rngState));
    if (alive(sim, proj)) {
      assert.equal(requiemEnds(step).length, 0, `Nothing pays while the shot is still in play (step ${i})`);
      continue;
    }
    endStep = step;
    draws = drawsBetween(rng, sim.getState().rngState);
    const took = sim.getState().skellyBounces.find((b) => b.requiem === true && b.ballId === proj.id);
    hop = took ? { ...took } : undefined;
  }
  assert.ok(endStep !== null, 'The shot left play');
  const from = events.length - endStep.length;
  events.push(...stepUntil(sim, 120, () => sim.getState().skellyBounces.length === 0, inputs));
  assert.equal(sim.getState().skellyBounces.length, 0, 'Every hop landed');
  return {
    events,
    endStep,
    ends: requiemEnds(endStep),
    hop,
    draws,
    lands: ballLands(events.slice(from)).filter((e) => e.requiem === true),
    skeletons: skeletonsOf(sim, 0).filter((s) => !skelIds.has(s.id)),
    skulls: skullsOf(sim, 0).filter((s) => !skullIds.has(s.id)),
  };
}

/**
 * The shot's end popped out exactly 1 Skeleton for him, knocked back like a Skeleton Ball off `cause`
 * (one seeded draw, 2-3 against its travel: Team A's shots fly -z), credited to E on its first life
 */
function assertHopSkeleton(end: ShotEnd, proj: Projectile, cause: SkeletonBallBurstCause, label: string): void {
  assert.equal(end.ends.length, 1, `${label}: one payout`);
  const paid = end.ends[0];
  assert.equal(paid.outcome, 'skeleton', `${label}: a Skeleton`);
  assert.equal(paid.team, 0, `${label}: his`);
  const hop = end.hop;
  assert.ok(hop, `${label}: knocked back off it, as a Skeleton Ball would be`);
  assert.equal(hop.cause, cause, `${label}: its cause`);
  assert.equal(hop.ownerSlot, 0, `${label}: his pool`);
  assert.equal(hop.team, 0);
  close(hop.fromX, paid.x, `${label}: from where it ended (x)`);
  close(hop.fromZ, Math.min(P1_BASELINE_Z, Math.max(P2_BASELINE_Z, paid.z)), `${label}: from where it ended (z)`);
  assert.ok(
    hop.distance >= SKELLY_NON_BACKWALL_BOUNCE_MIN && hop.distance <= SKELLY_NON_BACKWALL_BOUNCE_MAX,
    `${label}: a ${SKELLY_NON_BACKWALL_BOUNCE_MIN}-${SKELLY_NON_BACKWALL_BOUNCE_MAX} hop (${hop.distance.toFixed(2)})`,
  );
  close(hop.z, Math.min(P1_BASELINE_Z, hop.fromZ + hop.distance), `${label}: back against its travel`);
  assert.equal(end.draws, 1, `${label}: one seeded draw (its distance), as a Skeleton Ball's knock-back`);
  assert.equal(end.lands.length, 1, `${label}: one Skeleton lands`);
  const land = end.lands[0];
  assert.equal(land.cause, cause);
  close(land.x, hop.x, `${label}: where the hop came down (x)`);
  close(land.z, hop.z, `${label}: where the hop came down (z)`);
  assertRequiemSkeleton(end, proj, label);
}

/** It popped out exactly 1 Skeleton right where it ended (a Solar Wind burn, a Soul Siphon): no hop, no draw */
function assertSpotSkeleton(end: ShotEnd, proj: Projectile, cause: SkeletonBallBurstCause, label: string): void {
  assert.equal(end.ends.length, 1, `${label}: one payout`);
  const paid = end.ends[0];
  assert.equal(paid.outcome, 'skeleton', `${label}: a Skeleton`);
  assert.equal(end.hop, undefined, `${label}: no knock-back`);
  assert.equal(end.draws, 0, `${label}: no draw`);
  const lands = ballLands(end.endStep).filter((e) => e.requiem === true);
  assert.equal(lands.length, 1, `${label}: it pops out on the spot, that same step`);
  assert.equal(lands[0].cause, cause);
  close(lands[0].x, paid.x, `${label}: right where it ended (x)`);
  close(lands[0].z, paid.z, `${label}: right where it ended (z)`);
  assertRequiemSkeleton(end, proj, label);
}

function assertRequiemSkeleton(end: ShotEnd, proj: Projectile, label: string): void {
  assert.equal(end.skeletons.length, 1, `${label}: exactly one Skeleton for him`);
  const skel = end.skeletons[0];
  assert.equal(skel.sourceSlot, 'e', `${label}: credited to E (Requiem)`);
  assert.equal(skel.revived, false, `${label}: on its first life (it leaves a skull), as a Skeleton Ball's`);
  assert.equal(skel.noSkull, false);
  assert.equal(skel.sourceProjId, proj.id, `${label}: its shot's`);
  assert.equal(end.skulls.length, 0, `${label}: no Skull Marker`);
}

/** The shot went out through a back or side wall: exactly 1 Skull Marker for him, a Skeleton Ball's wall skull */
function assertWallSkull(end: ShotEnd, wall: 'back' | 'side', label: string): void {
  assert.equal(end.ends.length, 1, `${label}: one payout`);
  const paid = end.ends[0];
  assert.equal(paid.outcome, 'skull', `${label}: a Skull Marker`);
  assert.equal(end.hop, undefined, `${label}: no hop`);
  assert.equal(end.lands.length, 0, `${label}: no Skeleton`);
  assert.equal(end.skeletons.length, 0);
  assert.equal(end.skulls.length, 1, `${label}: exactly one Skull Marker`);
  assert.equal(end.draws, 2, `${label}: two seeded draws (its depth, then across), as a shattering Skeleton Ball's`);
  const skull = end.skulls[0];
  close(skull.launchX, paid.x, `${label}: it flies from where the shot met the wall (x)`);
  close(skull.launchZ, paid.z, `${label}: it flies from where the shot met the wall (z)`);
  assert.ok(skull.airSec > 0, `${label}: in the air first`);
  assert.ok(
    Math.abs(skull.x - paid.x) <= SKULL_BOUNCE_LATERAL_SPREAD + 2 * SKELETON_RADIUS + 1e-9 &&
      Math.abs(skull.x) <= COURT_2V2.halfWidth,
    `${label}: scattered across, inside the court`,
  );
  if (wall === 'back') {
    assert.equal(paid.z, -ARENA_HALF_LENGTH, `${label}: met the far back wall`);
    const depth = skull.z - paid.z;
    assert.ok(
      depth >= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN - 1e-9 && depth <= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX + 1e-9,
      `${label}: ${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN}-${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX} in from the back wall (${depth.toFixed(2)})`,
    );
  } else {
    assert.equal(Math.abs(paid.x), COURT_2V2.halfWidth, `${label}: met a side wall`);
    const depth = skull.z - paid.z;
    assert.ok(
      depth >= SKELLY_NON_BACKWALL_BOUNCE_MIN - 1e-9 && depth <= SKELLY_NON_BACKWALL_BOUNCE_MAX + 1e-9,
      `${label}: ${SKELLY_NON_BACKWALL_BOUNCE_MIN}-${SKELLY_NON_BACKWALL_BOUNCE_MAX} back against its travel (${depth.toFixed(2)})`,
    );
  }
}

/** The shot paid nothing */
function assertNoPayout(end: ShotEnd, label: string): void {
  assert.equal(requiemEnds(end.events).length, 0, `${label}: no payout`);
  assert.equal(end.hop, undefined, `${label}: no hop`);
  assert.equal(end.lands.length, 0, `${label}: no Skeleton landing`);
  assert.equal(end.skeletons.length, 0, `${label}: no Skeleton`);
  assert.equal(end.skulls.length, 0, `${label}: no Skull Marker`);
}

/**
 * 8. Hellfire's growth follows its travel progress t = (distance crept down the court) / (its spread span),
 * clamped to 0..1, never time: lane spacing and width run from HELLFIRE_START_* (t = 0) to HELLFIRE_END_*
 * (t = 1) and hold there. Skelly Belly's teammate Demzo casts it four ways in a 2v2: Normal, with Requiem ON
 * from the cast, through a Solar Wind that catches its side column mid-court for a while, and with Requiem
 * switched on and then off mid-flight. Every step, every column's shape is that of its progress, which
 * never goes back nor restarts. Each starts at START (t = 0 exactly, as startHellfireSpread makes it for the
 * cast) and ends at END exactly, never past it (a Solar Wind's shrink scales the width on top: hw / sizeMult
 * is END). Requiem has it fully spread in 1/REQUIEM_SKELETON_SPEED_MULT of the steps, the wind later (its
 * fan still spreading, slowly, while it crawls through), the mid-flight toggle in between with no jump.
 */
function verifyRequiemHellfireGrowth(): string {
  const M = REQUIEM_SKELETON_SPEED_MULT;
  const GROW_SP = HELLFIRE_END_SPACING - HELLFIRE_START_SPACING;
  const GROW_HW = HELLFIRE_END_HALF_WIDTH - HELLFIRE_START_HALF_WIDTH;
  const TOGGLE_ON = 60;
  const TOGGLE_OFF = 150;
  type Mode = 'normal' | 'requiem' | 'wind' | 'toggle';
  interface Sample {
    step: number;
    t: number;
    off: number;
    hw: number;
    size: number;
    inWind: boolean;
  }
  const progressOf = (c: Projectile): number => {
    const from = c.spreadFromZ ?? c.z;
    return Math.min(1, Math.max(0, (c.z - from) / ((c.spreadToZ ?? c.z) - from)));
  };
  /** A column's shape now: checked to be that of its progress */
  const sampleOf = (c: Projectile, step: number, label: string): Sample => {
    const lane = c.spreadLane;
    assert.ok(lane !== undefined, `${label}: still fanning out`);
    const t = progressOf(c);
    const size = c.sizeMult ?? 1;
    const off = c.x - (c.spreadCenterX ?? c.x);
    const hw = c.halfWidth ?? 0;
    close(off, lane * (HELLFIRE_START_SPACING + GROW_SP * t), `${label}: its lane spacing at t = ${t.toFixed(4)}`);
    close(hw, Math.min(HELLFIRE_END_HALF_WIDTH, (HELLFIRE_START_HALF_WIDTH + GROW_HW * t) * size), `${label}: its width at t = ${t.toFixed(4)}`);
    assert.ok(hw <= HELLFIRE_END_HALF_WIDTH, `${label}: never wider than HELLFIRE_END_HALF_WIDTH`);
    return { step, t, off, hw, size, inWind: c.windBaseSpeed !== undefined };
  };
  const run = (mode: Mode) => {
    const { sim, f } = teamRig(['skelly_belly', 'sun', 'demzo', 'cat']);
    const [skelly, sun, demzo, cat] = f;
    skelly.x = COURT_2V2.playerMinX;
    demzo.x = 0;
    // The enemies wait between the lanes, clear of every column (Sun mid-court on his side for the wind)
    sun.x = 1.7;
    cat.x = -1.7;
    if (mode === 'wind') {
      sun.x = 3;
      sun.z = -0.5;
      sun.sunWindArmed = true;
    }
    if (mode === 'requiem') sim.toggleSkellyRequiem(skelly);
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 2: CAST_E });
    const cols = hellfireOf(sim, 0);
    assert.equal(cols.length, 3, `${mode}: the Firestorm is out`);
    const origin = cols.map((c) => [c.spreadFromZ, c.spreadToZ]);
    const samples = cols.map((c) => [sampleOf(c, 0, `${mode} lane ${c.spreadLane} (cast)`)]);
    const side = cols[2];
    let caughtAt = -1;
    // How long the wind holds it: up to 45 steps, but over just before the shrink that would burn it up
    let windSteps = 45;
    for (let step = 1; step < 1200 && cols.some((c) => alive(sim, c)); step++) {
      if (mode === 'toggle' && (step === TOGGLE_ON || step === TOGGLE_OFF)) sim.toggleSkellyRequiem(skelly);
      if (mode === 'wind' && caughtAt >= 0 && step === caughtAt + windSteps) scenarioPrivates(sim).endSolarWind(sun);
      stepTicks(sim, 1);
      cols.forEach((c, k) => {
        if (!alive(sim, c)) return;
        assert.deepEqual([c.spreadFromZ, c.spreadToZ], origin[k], `${mode}: its spread never restarts`);
        const s = sampleOf(c, step, `${mode} lane ${c.spreadLane} step ${step}`);
        const last = samples[k][samples[k].length - 1];
        assert.ok(s.t >= last.t, `${mode}: its progress never goes back (step ${step})`);
        samples[k].push(s);
      });
      if (mode === 'wind' && caughtAt < 0 && side.windBaseSpeed !== undefined) {
        caughtAt = step;
        const burnsAt = Math.ceil(Math.log(SOLAR_WIND_BURN_SIZE / (side.halfWidth ?? 0)) / Math.log(SOLAR_WIND_SHRINK_MULT));
        assert.ok(burnsAt >= 2, `The side column is wide enough to outlast one shrink (it burns at shrink ${burnsAt})`);
        windSteps = Math.min(windSteps, Math.round((burnsAt * SOLAR_WIND_SHRINK_SEC) / DT) - 2);
      }
    }
    assert.ok(cols.every((c) => !alive(sim, c)), `${mode}: every column flew out`);
    if (mode === 'wind') assert.ok(caughtAt > 0, 'The Solar Wind caught the side column');
    if (mode === 'toggle') assert.equal(skelly.skellyRequiem, false, 'Requiem switched off again');
    const span = Math.abs((origin[0][1] ?? 0) - (origin[0][0] ?? 0));
    const fullAt = samples.map((list) => list.find((s) => s.t === 1)?.step ?? -1);
    cols.forEach((c, k) => {
      const lane = c.spreadLane ?? 0;
      const ended = samples[k].filter((s) => s.t === 1);
      assert.ok(ended.length > 0, `${mode} lane ${lane}: fully spread before it flew out`);
      for (const s of ended) {
        close(s.off, lane * HELLFIRE_END_SPACING, `${mode} lane ${lane}: exactly HELLFIRE_END_SPACING at t = 1`);
        close(s.hw / s.size, HELLFIRE_END_HALF_WIDTH, `${mode} lane ${lane}: exactly HELLFIRE_END_HALF_WIDTH at t = 1 (its shrink aside)`);
      }
    });
    return { samples, fullAt, span, windSteps };
  };

  const normal = run('normal');
  const boosted = run('requiem');
  const toggled = run('toggle');
  const windy = run('wind');
  /** One Normal step's progress */
  const base = (HELLFIRE_SPEED * DT) / normal.span;
  // From t = 0: the cast step creeps one step's worth (boosted from the first under Requiem)
  for (const [label, r, mult] of [
    ['Normal', normal, 1],
    ['Requiem', boosted, M],
    ['toggle', toggled, 1],
    ['Solar Wind', windy, 1],
  ] as const) {
    for (const list of r.samples) close(list[0].t, base * mult, `${label}: one step's creep from t = 0 on its cast step`);
  }
  {
    // t = 0 itself: the cast's startHellfireSpread gives exactly the START shape
    const { sim, f } = teamRig(['skelly_belly', 'sun', 'demzo', 'cat']);
    const demzo = f[2];
    demzo.x = 0;
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 2: CAST_E });
    for (const c of hellfireOf(sim, 0)) {
      const lane = c.spreadLane ?? 0;
      sim.startHellfireSpread(c, lane, c.spreadCenterX ?? 0);
      assert.equal(progressOf(c), 0, 't = 0');
      close(c.x - (c.spreadCenterX ?? 0), lane * HELLFIRE_START_SPACING, `lane ${lane}: exactly HELLFIRE_START_SPACING at t = 0`, 1e-12);
      assert.equal(c.halfWidth, HELLFIRE_START_HALF_WIDTH, `lane ${lane}: exactly HELLFIRE_START_HALF_WIDTH at t = 0`);
    }
  }
  const N = normal.fullAt[0];
  assert.ok(N > 0 && normal.fullAt.every((s) => s === N), `Normal: every column fully spread on the same step (${normal.fullAt})`);
  const R = boosted.fullAt[0];
  assert.ok(boosted.fullAt.every((s) => s === R));
  assert.ok(Math.abs(R - N / M) <= 1, `Requiem: fully spread in 1/${M} the steps (${R} vs ${N})`);
  const T = toggled.fullAt[0];
  // Switched off at TOGGLE_OFF, Requiem lingers on while his arms come down (REQUIEM_QW_UNLOCK_SEC)
  const BOOST_ENDS = TOGGLE_OFF + lingerSteps();
  const saved = (BOOST_ENDS - TOGGLE_ON) * (M - 1);
  assert.ok(T > BOOST_ENDS, `Toggled: still spreading when its linger ran out (${T} vs ${BOOST_ENDS})`);
  assert.ok(R < T && T < N && Math.abs(T - (N - saved)) <= 1, `Toggled mid-flight: in between (${T}: ${N} - ${saved})`);
  // The toggle: the step it comes on creeps M steps' worth, its linger's last step too, the step after one;
  // never a jump
  {
    const center = toggled.samples[1];
    const dt = (step: number) => center[step].t - center[step - 1].t;
    close(dt(TOGGLE_ON), base * M, 'Requiem ON mid-flight: boosted from that step', 1e-9);
    close(dt(TOGGLE_OFF), base * M, 'Requiem OFF mid-flight: still boosted as its linger starts', 1e-9);
    close(dt(BOOST_ENDS - 1), base * M, "and through its linger's last step", 1e-9);
    close(dt(BOOST_ENDS), base, 'Base speed from the step its linger runs out', 1e-9);
    for (const list of toggled.samples) {
      for (let k = 1; k < list.length; k++) {
        const lane = Math.abs(list[k].off) > 1e-9 ? 1 : 0;
        assert.ok(Math.abs(list[k].off - list[k - 1].off) <= lane * GROW_SP * base * M + 1e-9, 'Its spacing never jumps');
        assert.ok(Math.abs(list[k].hw - list[k - 1].hw) <= GROW_HW * base * M + 1e-9, 'Its width never jumps');
      }
    }
  }
  // The Solar Wind: the side column crawls through it, its fan spreading on, slowly, and shrinking
  const W = windy.fullAt[2];
  {
    const sideCol = windy.samples[2];
    const inWind = sideCol.filter((s) => s.inWind);
    assert.ok(inWind.length >= windy.windSteps - 1, `In the wind for ${inWind.length} steps`);
    const t0 = inWind[0].t;
    assert.ok(t0 > 0.2 && t0 < 0.6, `Caught mid-court (t = ${t0.toFixed(3)})`);
    for (let k = 1; k < inWind.length; k++) {
      const dt = inWind[k].t - inWind[k - 1].t;
      assert.ok(dt > 0, 'Still progressing in the wind: never frozen');
      assert.ok(dt <= base * SOLAR_WIND_SPEED_MULT + 1e-12, `Progressing at the wind's crawl (${(dt / base).toFixed(3)} of a step)`);
    }
    const first = inWind[0];
    const lastIn = inWind[inWind.length - 1];
    assert.ok(lastIn.off > first.off, `Its fan still spreads in the wind (${first.off.toFixed(3)} -> ${lastIn.off.toFixed(3)})`);
    assert.ok(lastIn.size < 1, 'and the wind shrank it');
    assert.ok(W > N + windy.windSteps / 2, `Solar Wind: fully spread later (${W} vs ${N})`);
  }
  return `Hellfire spreads by progress: fully spread at step ${N} Normal, ${R} Requiem (/${M}), ${T} toggled mid-flight (no jump), ${W} through a Solar Wind (its fan still spreading); exactly START at t = 0 and END at t = 1, never past`;
}

/**
 * 9. A Requiem-boosted Hellfire Firestorm pays per column, only as each one ends, so 3 at most. Here two flame
 * out on an enemy Skelly Belly's Bone Walls, each after two burn ticks on its wall that paid nothing, and the
 * third (its line bent out toward the right side wall, as a Solar Wind might) burns an enemy Witch on its way,
 * her ticks paying nothing, then clips the wall: 1 Skull Marker and 2 Skeletons. His skeleton pool never
 * grows: full, each payout's Skeleton recycles his oldest (several in the air at once), and his skull cap
 * holds the same way.
 */
function verifyRequiemHellfireEnds(): string {
  const report: string[] = [];
  {
    const { sim, f } = requiemRig(['skelly_belly', 'skelly_belly', 'demzo', 'witch']);
    const [, foe, demzo, witch] = f;
    demzo.x = 0;
    witch.x = 4.9;
    witch.z = -1.5;
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 2: CAST_E });
    const cols = hellfireOf(sim, 0);
    assert.equal(cols.length, 3, 'The Firestorm is out');
    for (const c of cols) assert.equal(c.requiemMult, REQUIEM_SKELETON_SPEED_MULT, 'boosted');
    const [left, center, right] = cols;
    // The enemy Skelly Belly's two Bone Walls, one across lane -1's path and one across lane 0's
    assert.ok(sim.summonBoneWall(foe) && sim.summonBoneWall(foe), 'Two enemy Bone Walls');
    const walls = sim.getState().boneWalls.filter((w) => w.active && ownerSlotOf(w) === foe.id);
    assert.equal(walls.length, 2);
    walls[0].x = -2.5;
    walls[1].x = 0;
    // Test handle: give each wall enough hits to outlast all HELLFIRE_GUARD_ABSORB ticks so the columns flame out on them
    for (const w of walls) {
      w.hitsLeft = 99;
      w.maxHits = 99;
    }
    right.spreadDriftVx = 1;
    const poolSize = sim.getState().skeletons.length;
    const skelIds = new Set(skeletonsOf(sim, 0).map((s) => s.id));
    const skullIds = new Set(skullsOf(sim, 0).map((s) => s.id));
    const colIds = new Set(cols.map((c) => c.id));
    // Each payout's Skeleton as it pops up, and the Skull Marker as it is paid. A Skeleton that has since
    // fought and gone (sooner the faster Requiem makes it) still counts once.
    const raised = new Map<number, Skeleton>();
    const dropped: SkullMarker[] = [];
    const noteRaised = (): void => {
      for (const s of skeletonsOf(sim, 0)) if (!skelIds.has(s.id) && colIds.has(s.sourceProjId) && !raised.has(s.id)) raised.set(s.id, { ...s });
    };
    const payouts: Array<{ step: number; lanes: number[]; outcomes: string[] }> = [];
    const all: SimEvent[] = [];
    let witchTicks = 0;
    for (let step = 1; step < 900 && cols.some((c) => alive(sim, c)); step++) {
      const before = cols.filter((c) => alive(sim, c));
      const skullsBefore = new Set(skullsOf(sim, 0).map((s) => s.id));
      const hp = witch.hp;
      const events = stepTicks(sim, 1);
      all.push(...events);
      noteRaised();
      const gone = before.filter((c) => !alive(sim, c));
      const paid = requiemEnds(events);
      assert.equal(paid.length, gone.length, `Step ${step}: only a column that ends pays, once (${paid.length} paid, ${gone.length} ended)`);
      if (witch.hp < hp) witchTicks += 1;
      if (paid.length > 0) {
        payouts.push({ step, lanes: gone.map((c) => c.spreadLane ?? 0), outcomes: paid.map((e) => e.outcome).sort() });
      }
      if (paid.some((e) => e.outcome === 'skull')) {
        dropped.push(...skullsOf(sim, 0).filter((s) => !skullIds.has(s.id) && !skullsBefore.has(s.id)).map((s) => ({ ...s })));
      }
      assert.equal(sim.getState().skeletons.length, poolSize, 'His pool never grows');
    }
    const wallTicks = all.filter((e) => e.type === 'bone_wall_hit').length;
    assert.ok(witchTicks >= 2, `The side column burned the Witch on its way (${witchTicks} ticks), paying nothing`);
    assert.ok(wallTicks >= 2 * walls.length, `Each wall took its burn ticks first (${wallTicks}), paying nothing`);
    assert.equal(payouts.length, 2, `Two payout steps (${JSON.stringify(payouts)})`);
    assert.deepEqual(payouts[0].lanes.sort(), [-1, 0], 'Lanes -1 and 0 flamed out on their walls together');
    assert.deepEqual(payouts[0].outcomes, ['skeleton', 'skeleton'], 'a Skeleton each');
    assert.deepEqual(payouts[1].lanes, [1], 'Lane +1 later');
    assert.deepEqual(payouts[1].outcomes, ['skull'], 'out through the side wall: a Skull Marker');
    assert.ok(payouts[1].step > payouts[0].step);
    for (const c of cols) assert.equal(c.requiemSpawnUsed, true, `Lane ${c.spreadLane}: paid once`);
    all.push(
      ...stepUntil(sim, 120, () => {
        noteRaised();
        return sim.getState().skellyBounces.length === 0;
      }),
    );
    const lands = ballLands(all).filter((e) => e.requiem === true);
    const fresh = [...raised.values()];
    assert.equal(fresh.length, 2, '2 Skeletons for him');
    assert.ok(fresh.every((s) => s.sourceSlot === 'e' && !s.revived), 'credited to E, on their first life');
    assert.deepEqual(fresh.map((s) => s.sourceProjId).sort(), [left.id, center.id].sort(), "one per wall's column");
    assert.ok(lands.length <= 2, 'no more landings than that');
    assert.equal(dropped.length, 1, '1 Skull Marker for him');
    close(Math.abs(dropped[0].launchX), COURT_2V2.halfWidth, 'flying in from the side wall');
    report.push(
      `boosted Firestorm: 2 Bone Wall flame-outs + 1 side-wall clip -> 2 Skeletons + 1 Skull Marker (0 paid on ${wallTicks} wall and ${witchTicks} Witch ticks)`,
    );
  }

  // His pool full: each payout's Skeleton recycles his oldest, the pool never past SKELETON_MAX_PER_TEAM
  {
    const { sim, f } = requiemRig(['skelly_belly', 'cat', 'demzo', 'boar']);
    const [, cat, demzo, boar] = f;
    demzo.x = 2;
    cat.x = 2;
    boar.x = -4;
    const poolSize = sim.getState().skeletons.length;
    const balls = [3, 4.5, 6].map((gap) => ballAt(sim, demzo, 2, cat, gap));
    const fillers: number[] = [];
    let paid = 0;
    let airborne = 0;
    for (let i = 0; i < 300 && (balls.some((b) => alive(sim, b)) || sim.getState().skellyBounces.length > 0); i++) {
      if (paid === 0 && fillers.length === 0 && balls.every((b) => alive(sim, b)) && Math.abs(balls[0].z - cat.z) < 1.5) {
        // Just before the first lands: his pool filled to the cap, standing on his baseline
        const ids = new Set(skeletonsOf(sim, 0).map((s) => s.id));
        for (let k = skeletonsOf(sim, 0).length; k < SKELETON_MAX_PER_TEAM; k++) {
          scenarioPrivates(sim).spawnSkeleton(0, -4 + k * 0.8, P1_BASELINE_Z, 'q', false, 0);
        }
        fillers.push(...skeletonsOf(sim, 0).filter((s) => !ids.has(s.id)).map((s) => s.id));
        assert.equal(skeletonsOf(sim, 0).length, SKELETON_MAX_PER_TEAM, 'His pool is full');
      }
      const events = stepTicks(sim, 1);
      paid += requiemEnds(events).length;
      airborne = Math.max(airborne, requiemHops(sim).length);
      if (fillers.length > 0) {
        assert.equal(skeletonsOf(sim, 0).length, SKELETON_MAX_PER_TEAM, 'Never past the cap');
      }
      assert.equal(sim.getState().skeletons.length, poolSize, 'His pool never grows');
    }
    assert.equal(fillers.length, SKELETON_MAX_PER_TEAM, 'Filled before the first landed');
    assert.equal(paid, 3, 'Three payouts');
    assert.ok(airborne >= 2, `Several hops in the air at once (${airborne})`);
    const live = skeletonsOf(sim, 0);
    const ids = new Set(live.map((s) => s.id));
    assert.equal(live.filter((s) => s.sourceSlot === 'e').length, 3, 'All three Requiem Skeletons standing');
    assert.deepEqual(
      fillers.map((id) => ids.has(id)),
      fillers.map((_, k) => k >= 3),
      'each recycling his oldest',
    );
    report.push(`pool full: 3 staggered payouts recycle his 3 oldest (never past ${SKELETON_MAX_PER_TEAM}, the pool never grows)`);
  }

  // His skull cap full: a wall payout's Skull Marker sends his oldest skull to heaven
  {
    const { sim, f } = requiemRig(['skelly_belly', 'cat', 'demzo', 'boar']);
    const [, cat, demzo, boar] = f;
    demzo.x = 2;
    cat.x = -2;
    boar.x = -4;
    const ball = ballAt(sim, demzo, 2, { z: -ARENA_HALF_LENGTH }, 2);
    // Still burying, so Requiem cannot raise one before the payout
    for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) scenarioPrivates(sim).spawnSkullMarker(0, -4 + k * 0.8, 5);
    assert.equal(skullsOf(sim, 0).length, SKULL_MAX_PER_TEAM, 'His skull cap is full');
    const end = followShot(sim, ball);
    assert.equal(end.ends.length, 1);
    assert.equal(end.ends[0].outcome, 'skull');
    assert.equal(skullsOf(sim, 0).length, SKULL_MAX_PER_TEAM, 'Never past the skull cap');
    assert.equal(end.events.filter((e) => e.type === 'heaven_ascension').length, 1, 'his oldest skull went to heaven');
    report.push(`skull cap full: a wall payout sends his oldest skull to heaven (${SKULL_MAX_PER_TEAM} kept)`);
  }
  return report.join('; ');
}

/**
 * 10. Requiem's payout for one boosted shot of his side (his teammate's, in a 2v2), per way it ends. Spent
 * on an enemy fighter, eaten by an enemy Bone Wall or Mr. Eyeball, or (a Hellfire column, the one shot a
 * Divine Aegis wears down rather than parries) worn down on an Aegis: 1 Skeleton for him, knocked back 2-3
 * like a Skeleton Ball off it. Burned up in a Solar Wind or eaten by a Soul Siphon: 1 Skeleton right there.
 * Out through the back wall or a side wall: 1 Skull Marker, a shattering Skeleton Ball's. Never for a shot
 * not boosted, nor once Requiem has ended or he is down before it ends, nor once an enemy Divine Aegis has
 * parried it away; and never for his Skeleton Ball, whose own rules stand (exactly one Skeleton or skull).
 */
function verifyRequiemShotEnds(): string {
  const lane = 2;
  const report: string[] = [];
  const duo = ['skelly_belly', 'cat', 'demzo', 'boar'] as const;

  // Spent on an enemy fighter
  {
    const { sim, f } = requiemRig(duo);
    const [, cat, demzo, boar] = f;
    demzo.x = lane;
    cat.x = lane;
    boar.x = -lane;
    const ball = ballAt(sim, demzo, lane, cat, 3);
    const end = followShot(sim, ball);
    assert.ok(cat.hp < cat.maxHp, 'It hit the Cat');
    assertHopSkeleton(end, ball, 'hit', 'Spent on a hit');
  }
  // Eaten by an enemy Bone Wall
  {
    const { sim, f } = requiemRig(['skelly_belly', 'skelly_belly', 'demzo', 'witch']);
    const [, foe, demzo, witch] = f;
    foe.x = lane;
    demzo.x = lane;
    witch.x = -lane;
    assert.ok(sim.summonBoneWall(foe), 'An enemy Bone Wall');
    const wall = sim.getState().boneWalls.find((w) => w.active && ownerSlotOf(w) === foe.id);
    assert.ok(wall);
    const ball = ballAt(sim, demzo, wall.x, wall, 3);
    const end = followShot(sim, ball);
    assertHopSkeleton(end, ball, 'bone_wall', 'Absorbed by a Bone Wall');
    close(end.ends[0].z, wall.z + BONE_WALL_HALF_DEPTH + SKELETON_RADIUS, 'knocked back off its face');
  }
  // Eaten by an enemy Mr. Eyeball
  {
    const { sim, f } = requiemRig(['skelly_belly', 'witch', 'demzo', 'cat']);
    const [, witch, demzo, cat] = f;
    witch.x = lane;
    demzo.x = lane;
    cat.x = -lane;
    assert.ok(sim.summonWinion(witch), 'A Mr. Eyeball');
    const eye = sim.getState().winions.find((w) => w.active && w.ownerTeam === witch.team);
    assert.ok(eye);
    eye.attackTimer = 999;
    sim.getState().projectiles.length = 0;
    const ball = ballAt(sim, demzo, eye.x, eye, 3);
    const end = followShot(sim, ball);
    assert.equal(eye.active, false, 'It ate the ball');
    assert.equal(witch.hp, witch.maxHp, 'the Witch behind it untouched');
    assertHopSkeleton(end, ball, 'winion', 'Absorbed by a Mr. Eyeball');
    close(end.ends[0].z, eye.z + WINION_RADIUS + SKELETON_RADIUS, 'knocked back off its front');
  }
  // A Hellfire column meeting an enemy Divine Aegis is parried (enemy Requiem stripped -> 0 payout for enemy Skelly)
  {
    const { sim, f } = requiemRig(['skelly_belly', 'gods_knight', 'demzo', 'cat']);
    const [, gk, demzo, cat] = f;
    gk.x = 0;
    demzo.x = 0;
    cat.x = -4;
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 2: CAST_E });
    const cols = hellfireOf(sim, 0);
    const col = cols[1];
    for (const c of cols) if (c !== col) sim.removeProjectile(c);
    sim.spawnDivineAegis(gk);
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis');
    assert.ok(aegis, 'His Aegis is up');
    col.z = aegis.position.z + col.radius + 0.5;
    const end = followShot(sim, col);
    assert.equal(col.ownerTeam, gk.team, 'Divine Aegis parried the Hellfire column to its own team');
    assert.equal(col.requiemMult, undefined, 'Enemy Requiem boost stripped on parry');
    assertNoPayout(end, 'Parried Hellfire column pays nothing for enemy Skelly Belly');
    const wholeBurn = Math.floor(HELLFIRE_LINGER_BURN_SEC / HELLFIRE_LINGER_TICK_SEC + 1e-6) * HELLFIRE_LINGER_TICK_DAMAGE;
    assert.ok(gk.maxHp - gk.hp <= wholeBurn, "God's Knight shielded from the column's ticks: only the burn of touching it gets through");
    assert.equal(gk.hellfireBurnOwnerTeam, demzo.id, "which is Demzo's");
  }
  report.push('hit / Bone Wall / Mr. Eyeball -> 1 Skeleton knocked back 2-3 (1 draw); Aegis parries Hellfire (strips Requiem)');

  // Out through the back wall, and through a side wall
  {
    const { sim, f } = requiemRig(duo);
    const [, cat, demzo, boar] = f;
    demzo.x = lane;
    cat.x = -lane;
    boar.x = -2 * lane;
    const ball = ballAt(sim, demzo, lane, { z: P2_BASELINE_Z }, 3);
    assertWallSkull(followShot(sim, ball), 'back', 'Out through the back wall');
  }
  {
    const { sim, f } = requiemRig(duo);
    const [, cat, demzo, boar] = f;
    demzo.x = lane;
    cat.x = -lane;
    boar.x = -2 * lane;
    // From mid-way down his own half, angled out to the right
    const ball = ballAt(sim, demzo, 3, { z: 0 }, 2);
    ball.vx = 8;
    ball.vz = -2;
    assertWallSkull(followShot(sim, ball), 'side', 'Out through a side wall');
  }
  report.push('back / side wall -> 1 Skull Marker (2 draws)');

  // Burned up in an enemy Solar Wind, and eaten by an enemy Soul Siphon: right where it ended
  {
    const { sim, f } = requiemRig(['skelly_belly', 'sun', 'demzo', 'cat']);
    const [, sun, demzo, cat] = f;
    sun.x = 1;
    demzo.x = 2.5;
    cat.x = -4;
    sun.sunWindArmed = true;
    const ball = ballAt(sim, demzo, 2.5, sun, 5);
    // Shrunk nearly to burning already: the wind's first shrink burns it up
    ball.radius = (SOLAR_WIND_BURN_SIZE / SOLAR_WIND_SHRINK_MULT) * 0.99;
    const end = followShot(sim, ball);
    assert.ok(end.endStep.some((e) => e.type === 'wind_burn'), 'It burned up in the wind');
    assertSpotSkeleton(end, ball, 'solar_wind', 'Burned up in a Solar Wind');
  }
  {
    const { sim, f } = requiemRig(['skelly_belly', 'demzo', 'cat', 'boar']);
    const [, foeDemzo, cat, boar] = f;
    foeDemzo.x = 0;
    cat.x = 2;
    boar.x = -4;
    foeDemzo.hp = foeDemzo.maxHp - 20;
    foeDemzo.wCooldown = 0;
    stepTicks(sim, 1, { 1: PRESS_W });
    assert.equal(foeDemzo.demzoSiphonArmed, true, 'The enemy Demzo arms Soul Siphon');
    const ball = ballAt(sim, cat, (SIPHON_RANGE + BALL_REACH) / 2, foeDemzo, SIPHON_RANGE + 2, 6);
    const end = followShot(sim, ball);
    assert.ok(end.endStep.some((e) => e.type === 'soul_eat'), 'He ate it');
    assertSpotSkeleton(end, ball, 'siphon', 'Eaten by a Soul Siphon');
  }
  report.push('Solar Wind burn / Soul Siphon -> 1 Skeleton on the spot (no draw)');

  // Never: not boosted; Requiem over before it ends; Skelly Belly down before it ends; parried away
  {
    const { sim, f } = requiemRig(duo, false);
    const [, cat, demzo, boar] = f;
    demzo.x = lane;
    cat.x = lane;
    boar.x = -lane;
    const ball = ballAt(sim, demzo, lane, cat, 3);
    const end = followShot(sim, ball);
    assert.ok(cat.hp < cat.maxHp, 'It hit');
    assertNoPayout(end, 'Never boosted (Requiem OFF)');
  }
  {
    // Far enough out to outlast Requiem's linger (REQUIEM_QW_UNLOCK_SEC) boosted, then a few steps unboosted
    const { sim, f, skelly } = requiemRig(duo);
    const [, cat, demzo, boar] = f;
    demzo.x = lane;
    cat.x = lane;
    boar.x = -lane;
    // (a slow ball, so its run fits the court over a long linger too)
    const BALL_SPEED = 4;
    const gap = (5 + lingerSteps()) * BALL_SPEED * REQUIEM_SKELETON_SPEED_MULT * DT + 6 * BALL_SPEED * DT + BALL_REACH;
    assert.ok(gap < P1_BASELINE_Z - P2_BASELINE_Z - 1, `Its run fits the court (${gap.toFixed(2)})`);
    const ball = ballAt(sim, demzo, lane, cat, gap, BALL_SPEED);
    stepTicks(sim, 5);
    assert.equal(ball.requiemMult, REQUIEM_SKELETON_SPEED_MULT, 'Boosted');
    sim.toggleSkellyRequiem(skelly);
    stepTicks(sim, lingerSteps());
    assert.ok(alive(sim, ball) && ball.requiemMult === REQUIEM_SKELETON_SPEED_MULT, 'Still boosted through his linger');
    stepTicks(sim, 1);
    assert.ok(alive(sim, ball) && ball.requiemMult === undefined, 'Unboosted once it runs out, still flying');
    const end = followShot(sim, ball);
    assert.ok(cat.hp < cat.maxHp, 'It hit');
    assertNoPayout(end, 'Requiem over (its linger run out) before it ended');
  }
  {
    // Switched off a step before it ends: it ends inside his linger, still boosted, and pays as ever (its hop
    // landing inside the linger too)
    const { sim, f, skelly } = requiemRig(duo);
    const [, cat, demzo, boar] = f;
    demzo.x = lane;
    cat.x = lane;
    boar.x = -lane;
    const ball = ballAt(sim, demzo, lane, cat, BALL_REACH + 2.5 * 8 * REQUIEM_SKELETON_SPEED_MULT * DT);
    stepTicks(sim, 1);
    assert.ok(alive(sim, ball) && ball.requiemMult === REQUIEM_SKELETON_SPEED_MULT, 'Boosted, about to hit');
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, false, 'Requiem switched off');
    const end = followShot(sim, ball);
    assert.ok(cat.hp < cat.maxHp, 'It hit');
    assert.ok(skelly.skellyHandsLockTimer > 0, 'Its hop came down inside his linger');
    assertHopSkeleton(end, ball, 'hit', 'Ended inside his linger');
  }
  {
    const { sim, f, skelly } = requiemRig(duo);
    const [, cat, demzo, boar] = f;
    demzo.x = lane;
    cat.x = lane;
    boar.x = -lane;
    const ball = ballAt(sim, demzo, lane, cat, 10);
    stepTicks(sim, 2);
    knockOut(sim, skelly, boar);
    clearHitstop(sim);
    assert.ok(alive(sim, ball), 'His teammate\'s ball still flies');
    const end = followShot(sim, ball);
    assert.ok(cat.hp < cat.maxHp, 'It hit');
    assertNoPayout(end, 'Skelly Belly down before it ended');
  }
  {
    const { sim, f } = requiemRig(['skelly_belly', 'gods_knight', 'demzo', 'cat']);
    const [, gk, demzo, cat] = f;
    gk.x = lane;
    demzo.x = lane;
    cat.x = -lane;
    sim.spawnDivineAegis(gk);
    const ball = ballAt(sim, demzo, lane, gk, 3);
    const end = followShot(sim, ball, 900);
    assert.equal(ball.ownerTeam, gk.team, "Parried: God's Knight's shot now");
    assertNoPayout(end, "Parried away by an enemy Divine Aegis");
  }
  report.push('nothing unboosted, after Requiem (and its linger) ended, once he is down, or once parried away; inside its linger it pays');

  // His Skeleton Ball keeps its own rules: one Skeleton off a hit, one skull off a wall, never the payout
  {
    const { sim, f, skelly } = requiemRig(duo, false);
    const [, cat, , boar] = f;
    cat.x = skelly.x;
    boar.x = 0;
    const ball = sim.spawnSkeletonBall(skelly);
    sim.toggleSkellyRequiem(skelly);
    const end = followShot(sim, ball);
    assert.equal(requiemEnds(end.events).length, 0, 'Skeleton Ball hit: never through Requiem\'s payout');
    const lands = ballLands(end.events);
    assert.equal(lands.length, 1, 'its own one Skeleton');
    assert.equal(lands[0].requiem, undefined);
    assert.equal(lands[0].cause, 'hit');
    assert.deepEqual(end.skeletons.map((s) => s.sourceSlot), ['q'], 'credited to Q');
    assert.equal(end.skulls.length, 0);
  }
  {
    const { sim, f, skelly } = requiemRig(duo, false);
    const [, cat, , boar] = f;
    cat.x = 0;
    boar.x = 2;
    const ball = sim.spawnSkeletonBall(skelly);
    sim.toggleSkellyRequiem(skelly);
    const end = followShot(sim, ball);
    assert.equal(requiemEnds(end.events).length, 0, 'Skeleton Ball shatter: never through Requiem\'s payout');
    assert.equal(end.events.filter((e) => e.type === 'skelly_ball_shatter').length, 1, 'it shattered on the wall');
    assert.equal(end.skulls.length, 1, 'its own one skull');
    assert.equal(end.skeletons.length, 0);
  }
  report.push('Skeleton Ball: its own one Skeleton / skull, never paid twice');
  return report.join('; ');
}

/**
 * 11. Multi-hit and bouncing shots pay once, at their end. A 2v2 Ink glob over both enemies hits each of them
 * and pays 1 Skeleton. An enemy ball our own God's Knight's Divine Aegis parries flies for his side now: unboosted
 * up to the parry (an enemy shot until then), the parry itself sets it off REQUIEM_SKELETON_SPEED_MULT times as
 * fast as its return would be, along the same line, boosted every step it flies (out of the parry's hitstop on);
 * it ricochets off a side wall exactly as it does with Requiem OFF (no end: nothing paid, nothing drawn) and
 * pays once where it finally ends.
 */
function verifyRequiemMultiShotEnds(): string {
  const report: string[] = [];
  {
    const { sim, f } = requiemRig(['skelly_belly', 'cat', 'hentopius', 'witch']);
    const [, e1, hen, e2] = f;
    hen.x = 0;
    e1.x = -0.7;
    e2.x = 0.7;
    const glob = sim.spawnInkGlob(hen);
    glob.x = 0;
    glob.z = e1.z + 2;
    glob.vx = 0;
    glob.homingPhase = undefined;
    const end = followShot(sim, glob);
    for (const e of [e1, e2]) assert.ok(e.hp < e.maxHp && e.inkStacks === 1, `${e.warriorId} hit by it`);
    assertHopSkeleton(end, glob, 'hit', 'An Ink glob over both enemies');
    report.push('Ink glob over both enemies: 2 hits, 1 payout');
  }
  {
    // The same parry with Requiem ON and OFF: the boost speeds it up, never bends or adds a ricochet
    const parriedByOurs = (requiem: boolean) => {
      const { sim, f } = requiemRig(['skelly_belly', 'cat', 'gods_knight', 'boar'], requiem);
      const [, cat, gk, boar] = f;
      gk.x = 2;
      cat.x = 2;
      boar.x = -4;
      // (on his baseline: a step ahead, with Iron Hide on, he would stand in the ricochet's way)
      boar.hideState = 'off';
      stepUntil(sim, 60, () => boar.z === P2_BASELINE_Z);
      sim.spawnDivineAegis(gk);
      const ball = ballAt(sim, cat, gk.x, gk, 3);
      return { ball, gk, shot: followParried(sim, ball) };
    };
    const on = parriedByOurs(true);
    const off = parriedByOurs(false);
    const M = REQUIEM_SKELETON_SPEED_MULT;
    const label = "Parried by his own God's Knight";
    for (const { gk, shot } of [on, off]) assert.equal(shot.team, gk.team, `${label}: his side's shot now`);
    assert.equal(on.shot.multBefore, undefined, `${label}: unboosted up to the parry (an enemy shot until then)`);
    assert.equal(on.shot.multAt, M, `${label}: boosted by the parry itself, there and then`);
    assert.equal(off.shot.multAt, undefined, `${label}, Requiem OFF: unboosted`);
    close(on.shot.speedAt, off.shot.speedAt * M, `${label}: sent off ${M}x as fast as its return would be`);
    close(on.shot.dirAt, off.shot.dirAt, `${label}: along the same line as with Requiem OFF`);
    assert.ok(on.ball.requiemBoostedAt !== undefined, `${label}: popped (the boost reached it in flight)`);
    // (the parry's hitstop holds it still a few steps: boosted every step it then flies)
    const flying = on.shot.after.filter((s) => s.moved);
    assert.ok(flying.length > 0 && flying.every((s) => s.mult === M), `${label}: boosted every step it flies`);
    for (const s of on.shot.after) close(s.speed, on.shot.speedAt, `${label}: at that boosted speed all the way`);
    assertCleanRicochets(on.shot, on.ball, `${label}, Requiem ON`);
    assertSameRicochets(on.shot, off.shot, label);
    assert.equal(requiemEnds(on.shot.end.events).length, 1, `${label}: exactly one payout, at its end`);
    assert.equal(requiemEnds(off.shot.end.events).length, 0, `${label}, Requiem OFF: none`);
    const n = on.shot.ricochets.length;
    report.push(`parried by his own God's Knight: ${n} ricochet(s) as with Requiem OFF (none paid), then 1 ${on.shot.end.ends[0].outcome} at its end`);
  }
  return report.join('; ');
}

/** One ricochet off a side wall, as followParried saw it */
interface Ricochet {
  x: number;
  z: number;
  /** Its velocity at the end of the step before, and at the end of the ricochet's step */
  before: { vx: number; vz: number };
  after: { vx: number; vz: number };
  /** Ricochets it had left before, and after */
  leftBefore: number;
  leftAfter: number;
  /** Still in play after it; that step's seeded draws, Requiem payouts and Skeleton Ball shatters */
  inPlay: boolean;
  draws: number;
  paid: number;
  shattered: number;
}

/** A shot followed (followShot) from before a Divine Aegis parry or a Flick sends it back to where it ends */
interface ParriedShot {
  end: ShotEnd;
  /** Its Requiem multiplier on the step before it changed sides */
  multBefore: number | undefined;
  /** At the end of the step it changed sides on: its side, multiplier, speed, heading (atan2 of vx, vz) and ricochets */
  team: Team;
  multAt: number | undefined;
  speedAt: number;
  dirAt: number;
  bouncesAt: number;
  /** Its multiplier and speed at the end of every later step it was still in play, and whether it moved (no hitstop) */
  after: { mult: number | undefined; speed: number; moved: boolean }[];
  ricochets: Ricochet[];
}

type SentBack = Pick<ParriedShot, 'multBefore' | 'team' | 'multAt' | 'speedAt' | 'dirAt' | 'bouncesAt'>;

/** Follows `proj` until it ends, through the step it is sent back on (then `onSentBack`) and its ricochets */
function followParried(sim: Sim, proj: Projectile, onSentBack?: () => void): ParriedShot {
  const fromTeam = proj.ownerTeam;
  const now = () => ({ x: proj.x, z: proj.z, vx: proj.vx, vz: proj.vz, mult: proj.requiemMult, left: proj.flickBounces ?? 0 });
  let prev = now();
  const seen: { at: SentBack | null } = { at: null };
  const after: ParriedShot['after'] = [];
  const ricochets: Ricochet[] = [];
  const end = followShot(sim, proj, 900, {}, (step, draws) => {
    const inPlay = alive(sim, proj);
    if (seen.at === null && proj.ownerTeam !== fromTeam) {
      seen.at = {
        multBefore: prev.mult,
        team: proj.ownerTeam,
        multAt: proj.requiemMult,
        speedAt: Math.hypot(proj.vx, proj.vz),
        dirAt: Math.atan2(proj.vx, proj.vz),
        bouncesAt: proj.flickBounces ?? 0,
      };
      onSentBack?.();
    } else if (seen.at !== null && inPlay) {
      after.push({ mult: proj.requiemMult, speed: Math.hypot(proj.vx, proj.vz), moved: proj.x !== prev.x || proj.z !== prev.z });
    }
    for (const e of step) {
      if (e.type !== 'wall_bounce') continue;
      ricochets.push({
        x: e.x,
        z: e.z,
        before: { vx: prev.vx, vz: prev.vz },
        after: { vx: proj.vx, vz: proj.vz },
        leftBefore: prev.left,
        leftAfter: proj.flickBounces ?? 0,
        inPlay,
        draws,
        paid: requiemEnds(step).length,
        shattered: shattersOf(step).length,
      });
    }
    prev = now();
  });
  const at = seen.at;
  assert.ok(at !== null, 'It was sent back');
  return { end, ...at, after, ricochets };
}

/**
 * It ricocheted off a side wall at least once, each time as a parried ball does with nothing else to it:
 * on the wall, still in play, its x speed turned round and its z speed kept, one ricochet spent, no draw,
 * nothing paid, no shatter
 */
function assertCleanRicochets(shot: ParriedShot, proj: Projectile, label: string): void {
  assert.ok(shot.ricochets.length >= 1, `${label}: it ricocheted off a side wall`);
  for (const [k, r] of shot.ricochets.entries()) {
    const tag = `${label}: ricochet ${k + 1}`;
    close(Math.abs(r.x), COURT_2V2.halfWidth - (proj.halfWidth ?? proj.radius), `${tag}: on the side wall`);
    assert.ok(r.inPlay, `${tag}: still in play (no end)`);
    assert.equal(r.shattered, 0, `${tag}: no shatter`);
    assert.equal(r.paid, 0, `${tag}: nothing paid`);
    assert.equal(r.draws, 0, `${tag}: nothing spawned (no draw)`);
    assert.equal(r.leftAfter, r.leftBefore - 1, `${tag}: one ricochet spent`);
    assert.equal(r.after.vx, -r.before.vx, `${tag}: its x speed turned round`);
    assert.equal(r.after.vz, r.before.vz, `${tag}: its z speed kept`);
  }
}

/**
 * Requiem ON and OFF ricocheted the same: as many times, off the same walls, along the same line (each a
 * step's travel apart at most: the boost only changes how far it gets each step)
 */
function assertSameRicochets(on: ParriedShot, off: ParriedShot, label: string): void {
  assert.equal(on.ricochets.length, off.ricochets.length, `${label}: as many ricochets as with Requiem OFF`);
  const fastest = Math.max(...[on, off].flatMap((s) => [s.speedAt, ...s.after.map((a) => a.speed)]));
  for (const [k, r] of on.ricochets.entries()) {
    const o = off.ricochets[k];
    const tag = `${label}: ricochet ${k + 1}`;
    assert.equal(r.x, o.x, `${tag}: off the same wall as with Requiem OFF`);
    close(r.z, o.z, `${tag}: where it was with Requiem OFF`, 2 * fastest * DT);
    close(Math.atan2(r.after.vx, r.after.vz), Math.atan2(o.after.vx, o.after.vz), `${tag}: along the same line`);
  }
}

/**
 * 14. A Divine Aegis parry or a Flick sending a boosted shot back away from his side strips Requiem there and
 * then: from that step it flies for the other side, unboosted (its return speed read without the boost), never
 * boosted again, and it ricochets off the side walls exactly as it does with Requiem OFF (assertCleanRicochets,
 * assertSameRicochets), paying nothing on a ricochet or at its end. His own boosted Skeleton Ball, parried, is
 * God's Knight's ball now but its Skeleton is still his: it ricochets off a side wall rather than shattering on
 * it, then ends by its own rules for him, never through Requiem's payout: shattered on his back wall into 1
 * Skull Marker of his, or knocked back off a hit on his teammate into 1 Skeleton of his (Q's); with its
 * ricochets spent, a side wall shatters it as ever. A Flicked shot goes straight back, no ricochet, and pays
 * nothing. The parried Skeleton Ball's run replays bit-identical (state.rngState included).
 */
function verifyRequiemParryRicochets(): string {
  const M = REQUIEM_SKELETON_SPEED_MULT;
  const lane = 2;
  const speed = 8;
  const report: string[] = [];

  // His teammate's boosted ball, parried by an enemy God's Knight
  {
    const run = (requiem: boolean) => {
      const { sim, f, skelly } = requiemRig(['skelly_belly', 'gods_knight', 'demzo', 'cat'], requiem);
      const [, gk, demzo, cat] = f;
      // (him out of the way: its ricochet comes back across his lane)
      skelly.x = 2 * lane;
      gk.x = lane;
      demzo.x = lane;
      cat.x = -lane;
      sim.spawnDivineAegis(gk);
      const ball = ballAt(sim, demzo, lane, gk, 3, speed);
      return { ball, gk, shot: followParried(sim, ball) };
    };
    const on = run(true);
    const off = run(false);
    const label = "His teammate's boosted ball, parried by an enemy God's Knight";
    assert.equal(on.shot.multBefore, M, `${label}: boosted up to the parry`);
    assert.equal(on.shot.team, on.gk.team, `${label}: God's Knight's shot now`);
    assert.equal(on.shot.multAt, undefined, `${label}: Requiem cleared at once`);
    close(on.shot.speedAt, speed * GK_DEFLECT_SPEED_MULT, `${label}: sent back at its unboosted speed`);
    assert.equal(on.shot.bouncesAt, FLICK_MAX_BOUNCES, `${label}: its ricochets as ever`);
    for (const s of on.shot.after) {
      assert.equal(s.mult, undefined, `${label}: never boosted again`);
      close(s.speed, speed * GK_DEFLECT_SPEED_MULT, `${label}: at its unboosted speed all the way`);
    }
    assertCleanRicochets(on.shot, on.ball, label);
    assertSameRicochets(on.shot, off.shot, label);
    assertNoPayout(on.shot.end, label);
    report.push(`teammate's ball parried away: unboosted at once, ${on.shot.ricochets.length} ricochet(s) as with Requiem OFF, nothing paid`);
  }

  // His own boosted Skeleton Ball, parried by an enemy God's Knight standing in his lane by the side wall (so
  // it is sent back steeply across the court), Requiem switched on once it rolls
  const skeletonBallAtAegis = (requiem: boolean, teammateX = -lane) => {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'gods_knight', 'cat', 'boar'], false);
    const [, gk, cat, boar] = f;
    gk.x = skelly.x;
    cat.x = teammateX;
    boar.x = lane;
    sim.spawnDivineAegis(gk);
    const ball = sim.spawnSkeletonBall(skelly);
    if (requiem) sim.toggleSkellyRequiem(skelly);
    return { sim, skelly, gk, cat, ball };
  };
  const ballLabel = "His boosted Skeleton Ball, parried by an enemy God's Knight";
  const assertSentBackBall = (shot: ParriedShot, ball: Projectile, gk: FighterState, skelly: FighterState, label: string) => {
    assert.equal(shot.multBefore, M, `${label}: boosted up to the parry`);
    assert.equal(shot.team, gk.team, `${label}: God's Knight's ball now`);
    assert.equal(ball.skeletonTeam, skelly.team, `${label}: its Skeleton still his`);
    assert.equal(shot.multAt, undefined, `${label}: Requiem cleared at once`);
    close(shot.speedAt, SKELLY_BALL_SPEED * GK_DEFLECT_SPEED_MULT, `${label}: sent back at its unboosted speed`);
    assert.ok(shot.after.every((s) => s.mult === undefined), `${label}: never boosted again`);
    assert.equal(requiemEnds(shot.end.events).length, 0, `${label}: never through Requiem's payout`);
  };
  const onBall = skeletonBallAtAegis(true);
  const onShot = followParried(onBall.sim, onBall.ball);
  {
    const offBall = skeletonBallAtAegis(false);
    const offShot = followParried(offBall.sim, offBall.ball);
    assertSentBackBall(onShot, onBall.ball, onBall.gk, onBall.skelly, ballLabel);
    assertCleanRicochets(onShot, onBall.ball, ballLabel);
    assertSameRicochets(onShot, offShot, ballLabel);
    // Its end, by its own rules: shattered on his own back wall into 1 Skull Marker of his
    for (const [shot, tag] of [[onShot, ballLabel], [offShot, `${ballLabel} (Requiem OFF)`]] as const) {
      const shatters = shattersOf(shot.end.endStep);
      assert.equal(shatters.length, 1, `${tag}: it shattered`);
      assert.ok(shatters[0].z >= ARENA_HALF_LENGTH - SKELLY_BALL_RADIUS - 1e-9, `${tag}: on his own back wall (${shatters[0].z.toFixed(2)})`);
      assert.equal(shot.end.skeletons.length, 0, `${tag}: no Skeleton`);
      assert.equal(shot.end.skulls.length, 1, `${tag}: its one Skull Marker, his`);
      assert.equal(shot.end.draws, 2, `${tag}: two seeded draws, a wall skull's`);
      const depth = ARENA_HALF_LENGTH - shot.end.skulls[0].z;
      assert.ok(
        depth >= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN - 1e-9 && depth <= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX + 1e-9,
        `${tag}: ${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN}-${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX} in from the back wall (${depth.toFixed(2)})`,
      );
    }
    report.push(`his Skeleton Ball parried: unboosted at once, ${onShot.ricochets.length} ricochet(s) as his ball (no shatter), then his own 1 skull off his back wall`);
  }
  // The same ball, his teammate standing where its ricochet crosses their line: knocked back into 1 Skeleton of his
  {
    const r = onShot.ricochets[onShot.ricochets.length - 1];
    const teammateX = r.x + ((onBall.cat.z - r.z) * r.after.vx) / r.after.vz;
    assert.ok(Math.abs(teammateX) <= COURT_2V2.playerMaxX, 'His teammate can stand in its way');
    const hit = skeletonBallAtAegis(true, teammateX);
    const shot = followParried(hit.sim, hit.ball);
    const label = `${ballLabel}, then hitting his teammate`;
    assertSentBackBall(shot, hit.ball, hit.gk, hit.skelly, label);
    assertCleanRicochets(shot, hit.ball, label);
    assert.ok(hit.cat.hp < hit.cat.maxHp, `${label}: it hit them (God's Knight's ball)`);
    const lands = ballLands(shot.end.events);
    assert.equal(lands.length, 1, `${label}: its own one Skeleton`);
    assert.equal(lands[0].cause, 'hit', `${label}: knocked back off the hit`);
    assert.equal(lands[0].requiem, undefined, `${label}: no Requiem hop`);
    assert.equal(lands[0].team, hit.skelly.team, `${label}: his`);
    assert.deepEqual(shot.end.skeletons.map((s) => s.sourceSlot), ['q'], `${label}: his, credited to Q`);
    assert.equal(shot.end.skulls.length, 0, `${label}: no Skull Marker`);
    assert.equal(shot.end.draws, 1, `${label}: one seeded draw, its knock-back's`);
    report.push('then on his teammate: his own 1 Skeleton (Q)');
  }
  // Its ricochets spent, the side wall it reaches shatters it as ever: his own 1 skull, hopping 2-3 back
  {
    const spent = skeletonBallAtAegis(true);
    const shot = followParried(spent.sim, spent.ball, () => {
      spent.ball.flickBounces = 0;
    });
    const label = `${ballLabel}, its ricochets spent`;
    assertSentBackBall(shot, spent.ball, spent.gk, spent.skelly, label);
    assert.equal(shot.ricochets.length, 0, `${label}: no ricochet`);
    const shatters = shattersOf(shot.end.endStep);
    assert.equal(shatters.length, 1, `${label}: it shattered`);
    assert.ok(Math.abs(shatters[0].x) >= COURT_2V2.halfWidth - SKELLY_BALL_RADIUS - 1e-9, `${label}: on the side wall`);
    assert.equal(shot.end.skeletons.length, 0, `${label}: no Skeleton`);
    assert.equal(shot.end.skulls.length, 1, `${label}: its one Skull Marker, his`);
    assert.equal(shot.end.draws, 2, `${label}: two seeded draws, a wall skull's`);
    // (God's Knight's ball flies +z: its skull hops back -z)
    const hop = shatters[0].z - shot.end.skulls[0].z;
    assert.ok(
      hop >= SKELLY_NON_BACKWALL_BOUNCE_MIN - 1e-9 && hop <= SKELLY_NON_BACKWALL_BOUNCE_MAX + 1e-9,
      `${label}: its skull ${SKELLY_NON_BACKWALL_BOUNCE_MIN}-${SKELLY_NON_BACKWALL_BOUNCE_MAX} back against its travel (${hop.toFixed(2)})`,
    );
    report.push('ricochets spent: a side wall shatters it, his 1 skull');
  }

  // His teammate's boosted ball, Flicked back by an enemy Hentopius: straight back to its thrower, no ricochet
  {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'hentopius', 'demzo', 'cat']);
    const [, hen, demzo, cat] = f;
    skelly.x = 2 * lane;
    hen.x = lane;
    demzo.x = lane;
    cat.x = -lane;
    // (Team B faces +z: the C sits offsetDistance in front of Hentopius)
    const ball = ballAt(sim, demzo, lane, hen, FLICK_TUNING.offsetDistance + FLICK_TUNING.curveHalfThickness + 1.5, speed);
    stepTicks(sim, 1);
    sim.spawnFlick(hen);
    const shot = followParried(sim, ball);
    const label = "His teammate's boosted ball, Flicked by an enemy Hentopius";
    assert.equal(shot.multBefore, M, `${label}: boosted up to the Flick`);
    assert.equal(shot.team, hen.team, `${label}: Hentopius's shot now`);
    assert.equal(shot.multAt, undefined, `${label}: Requiem cleared at once`);
    close(shot.speedAt, speed * TENTACLE_DEFLECT_SPEED_MULT, `${label}: sent back at its unboosted speed`);
    assert.ok(shot.after.every((s) => s.mult === undefined), `${label}: never boosted again`);
    assert.equal(shot.ricochets.length, 0, `${label}: no ricochet`);
    assert.ok(demzo.hp < demzo.maxHp, `${label}: back to its thrower`);
    assertNoPayout(shot.end, label);
    report.push('Flicked away: unboosted at once, straight back, nothing paid');
  }

  // The parried Skeleton Ball's run, ricochet and skull, replays bit-identical
  {
    const play = () => {
      const { sim } = skeletonBallAtAegis(true);
      const rng = sim.getState().rngState;
      const run: string[] = [];
      for (let i = 0; i < 300; i++) run.push(digestOf(sim, stepTicks(sim, 1)));
      return { run, rng: sim.getState().rngState, draws: drawsBetween(rng, sim.getState().rngState) };
    };
    const first = play();
    const second = play();
    assertSameRun(first.run, second.run, 'A parried Skeleton Ball, replayed');
    assert.equal(second.rng, first.rng, 'the same rngState');
    assert.equal(first.draws, 2, 'its skull the only draws (the parry and the ricochet draw none)');
    report.push('replayed bit-identical (2 draws, the skull)');
  }
  return report.join('; ');
}

/**
 * 12. Requiem's payouts are seeded like the Skeleton Ball's (its knock-back hop draws 1, its wall skull 2,
 * from state.rngState): a scripted 2v2 (his teammate throwing, Requiem switched on and off, both kinds of
 * payout) replays bit-identical fresh and after a reset, and a guest from a snapshot taken with a Requiem hop
 * in the air stays bit-identical with its host.
 */
function verifyRequiemPayoutReplay(): string {
  const lineup: Lineup = ['skelly_belly', 'cat', 'demzo', 'boar'];
  const script = (i: number): PlayerInput[] => {
    const phase = i % 300;
    return [
      { ...IDLE, ult: requiemPressed(phase, 10, 260) },
      { ...IDLE, moveX: Math.floor(i / 40) % 2 === 0 ? 1 : -1 },
      { ...IDLE, q: i % 31 === 5, moveX: Math.floor(i / 70) % 2 === 0 ? 0.6 : -0.6 },
      { ...IDLE, moveX: Math.floor(i / 55) % 2 === 0 ? -1 : 1 },
    ];
  };
  const play = (sim: Sim, steps: number) => {
    sim.reset(lineup, 'playing', 'classic');
    sim.drainEvents();
    const run: string[] = [];
    const paid = { skull: 0, skeleton: 0 };
    let hopFrames = 0;
    for (let i = 0; i < steps; i++) {
      sim.stepWithInputs(script(i), DT);
      const events = sim.drainEvents();
      for (const e of requiemEnds(events)) paid[e.outcome] += 1;
      if (requiemHops(sim).length > 0) hopFrames += 1;
      run.push(digestOf(sim, events));
    }
    return { run, paid, hopFrames };
  };
  const STEPS = 900;
  const fresh = play(new GameSimulation(lineup), STEPS);
  const reused = new GameSimulation(['boar', 'witch']);
  reused.reset(['boar', 'witch'], 'playing', 'standard');
  stepTicks(reused, 300);
  const again = play(reused, STEPS);
  assert.ok(fresh.paid.skeleton > 0 && fresh.paid.skull > 0, `Both kinds of payout (${JSON.stringify(fresh.paid)})`);
  assert.ok(fresh.hopFrames > 0, 'Requiem hops in the air');
  assertSameRun(fresh.run, again.run, 'Requiem payouts: fresh vs reset');
  {
    const host = new GameSimulation(lineup);
    host.reset(lineup, 'playing', 'classic');
    let i = 0;
    for (; i < STEPS; i++) {
      host.stepWithInputs(script(i), DT);
      if (requiemHops(host).length > 0) break;
    }
    assert.ok(i < STEPS, 'Snapshot taken with a Requiem hop in the air');
    host.drainEvents();
    const guest = new GameSimulation(lineup);
    guest.reset(lineup, 'playing', 'classic');
    guest.applySnapshot(host.exportSnapshot());
    assert.equal(guest.getState().rngState, host.getState().rngState, 'Snapshot: rng');
    assert.deepEqual(guest.getState().skellyBounces, host.getState().skellyBounces, 'Snapshot: the hop travels');
    const marks = (s: Sim) => s.getState().projectiles.map((p) => [p.id, p.requiemSpawnUsed ?? false, p.spreadDriftVx ?? 0]);
    assert.deepEqual(marks(guest), marks(host), 'Snapshot: the shots and their payout marks travel');
    const hostRun: string[] = [];
    const guestRun: string[] = [];
    for (let k = 1; k <= 300; k++) {
      host.stepWithInputs(script(i + k), DT);
      guest.stepWithInputs(script(i + k), DT);
      hostRun.push(digestOf(host, host.drainEvents()));
      guestRun.push(digestOf(guest, guest.drainEvents()));
    }
    assertSameRun(guestRun, hostRun, 'Requiem payouts: guest from a mid-hop snapshot');
  }
  return `payouts seeded: ${STEPS}-step 2v2 replay (${fresh.paid.skeleton} Skeletons, ${fresh.paid.skull} Skull Markers) fresh = reset = mid-hop snapshot guest`;
}

/**
 * 13. Render: a Requiem hop is drawn as its shot's spectral skeleton leaping off it (requiemHopFrame): from
 * where the shot ended to where its Skeleton lands, on the sim's own flight clock, standing on the turf at
 * both ends with REQUIEM_HOP_HEIGHT at its apex, flashing as it breaks free and fading into the Skeleton as
 * it lands; a 0 flight draws nothing. The Skeleton Ball tracker leaves Requiem hops alone.
 */
function verifyRequiemHopRender(): string {
  const hop = { fromX: 1, fromZ: -2, x: 1.6, z: 0.4, airSec: 0.36, airTimer: 0.36 };
  const at = (airTimer: number) => ({ ...requiemHopFrame({ ...hop, airTimer }) });
  const start = at(hop.airSec);
  close(start.x, hop.fromX, 'It breaks free where the shot ended (x)');
  close(start.z, hop.fromZ, 'It breaks free where the shot ended (z)');
  assert.equal(start.level, 1, 'fully there');
  assert.equal(start.pop, 1, 'flashing as it breaks free');
  close(start.heading, Math.atan2(hop.x - hop.fromX, hop.z - hop.fromZ), 'facing its leap');
  const apex = at(hop.airSec / 2);
  close(apex.y - start.y, REQUIEM_HOP_HEIGHT, 'Its arc peaks REQUIEM_HOP_HEIGHT up');
  assert.equal(apex.pop, 0, 'its flash long over');
  close(at(hop.airSec * (1 - REQUIEM_HOP_FLASH_SHARE / 2)).pop, 0.5, 'the flash over its first REQUIEM_HOP_FLASH_SHARE');
  close(at((hop.airSec * REQUIEM_HOP_FADE_SHARE) / 2).level, 0.5, 'fading over its last REQUIEM_HOP_FADE_SHARE');
  const land = at(0);
  close(land.x, hop.x, 'It lands where its Skeleton pops up (x)');
  close(land.z, hop.z, 'It lands where its Skeleton pops up (z)');
  close(land.y, start.y, 'on the turf at both ends');
  assert.equal(land.level, 0, 'gone into the Skeleton');
  assert.equal(requiemHopFrame({ ...hop, airSec: 0, airTimer: 0 }).level, 0, 'A 0 flight draws nothing');

  const { sim, f } = requiemRig(['skelly_belly', 'cat', 'demzo', 'boar']);
  const [, cat, demzo, boar] = f;
  demzo.x = 2;
  cat.x = 2;
  boar.x = -2;
  const tracker = skeletonBallTracker(sim);
  const ball = ballAt(sim, demzo, 2, cat, 3);
  stepUntil(sim, 120, () => requiemHops(sim).length > 0);
  assert.equal(requiemHops(sim).length, 1, 'A Requiem hop in the air');
  tracker.sync(sim.getState(), DT);
  assert.equal(tracker.get(ball.id), undefined, 'The Skeleton Ball tracker leaves it alone');
  return 'render: the spectral hop off a shot (turf to turf, apex, flash, fade), untracked as a Skeleton Ball';
}

// ---- Requiem on his teammate's kit (2v2): planted attacks pop as Bone Walls, allied parries, God's Hand ----

type ReviveEvent = Extract<SimEvent, { type: 'requiem_revive' }>;
type HandImpactEvent = Extract<SimEvent, { type: 'gods_hand_impact' }>;
const revivesOf = (events: readonly SimEvent[]): ReviveEvent[] =>
  events.filter((e): e is ReviveEvent => e.type === 'requiem_revive');

/** Out of a long scenario's way: nobody here goes down to what lands on them */
function toughen(...fighters: FighterState[]): void {
  for (const f of fighters) {
    f.maxHp = 100000;
    f.hp = 100000;
  }
}

/**
 * The live tick (counted from 1) on which Skelly Belly's one Requiem pop clock, started full with his left
 * next and its spawner bound all along with Requiem in effect, pops for the k-th time (k from 1): on the beat
 * REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC, whatever it is set to
 */
const popDue = (k: number): number => Math.ceil((k * REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC - 1e-6) / DT);

/** How many times a pop clock started full pops in `live` live ticks */
function popsWithin(live: number): number {
  let k = 0;
  while (popDue(k + 1) <= live) k += 1;
  return k;
}

/** ...and how many it pops in the `live` live ticks after it has already run `head` from full */
const beatPopsIn = (head: number, live: number): number => popsWithin(head + live) - popsWithin(head);

/** His pop clock `head` running live ticks on from full: the time left to his next pop (each pop adds a beat) */
const clockAfter = (head: number): number => REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC * (popsWithin(head) + 1) - head * DT;

/** ...and the side that next pop comes on (-1 his left, 1 his right: strictly alternating from his left) */
const sideAfter = (head: number): number => (popsWithin(head) % 2 === 0 ? -1 : 1);

/** Live ticks from a clock `head` running ticks on from full to its next pop */
const nextPopIn = (head: number): number => popDue(popsWithin(head) + 1) - head;

/** His one Requiem pop clock stands `head` running live ticks on from full: its time left, and his side next */
function assertPopClock(skelly: FighterState, head: number, label: string): void {
  close(skelly.skellyRequiemPopTimer, clockAfter(head), `${label}: his pop clock ${head} running live ticks on from full`);
  assert.equal(skelly.skellyRequiemPopSide, sideAfter(head), `${label}: his ${sideAfter(head) === -1 ? 'left' : 'right'} next`);
}

/**
 * The live steps a Requiem switched off between steps stays in effect (requiemInEffect, its linger): his
 * arms' REQUIEM_QW_UNLOCK_SEC, decayed a step at a time as the sim does (updateFighterTimersAndJump)
 */
function lingerSteps(): number {
  let left = REQUIEM_QW_UNLOCK_SEC;
  let steps = 0;
  for (;;) {
    left = Math.max(0, left - DT);
    if (!(left > 0)) return steps;
    steps += 1;
  }
}

/** What a spawner pops its Skeletons round: centered on x, `halfWidth` either side, at depth z */
interface PopSpot {
  x: number;
  z: number;
  halfWidth: number;
}

/** One Requiem spawner pop (requiem_revive with its spawner) as it came */
interface RequiemPop {
  /** The live tick it came on, counted from 1 where the count started */
  at: number;
  x: number;
  z: number;
  /** The spawner it came out of */
  spawner: RequiemSpawnerKind | undefined;
  spawnerId: number | undefined;
  /** That step's seeded draws */
  draws: number;
  /** The Skeleton it raised for him (a copy, at the end of its step) and its place in the skeleton pool */
  skel: Skeleton;
  pool: number;
}

/**
 * Steps live ticks (a hitstop step is no tick: no clock runs on it and nothing pops) until `done(at)` holds
 * after one (at most `max` live ticks), recording each spawner pop for `skelly`'s side (a skull revive is
 * none): at most one a step, each raising exactly one Requiem pop Skeleton for him (credited to E, on its
 * second life, with no skull; a broken Bone Wall's own are W's). `watch` sees each live step's events.
 */
function popsUntil(
  sim: Sim,
  skelly: FighterState,
  max: number,
  done: (at: number) => boolean = () => false,
  watch?: (step: readonly SimEvent[], at: number) => void,
): { pops: RequiemPop[]; live: number } {
  const pops: RequiemPop[] = [];
  let at = 0;
  for (let guard = 0; at < max && guard < 4 * max + 600; guard++) {
    const tick = sim.getState().tick;
    const rng = sim.getState().rngState;
    const before = new Set(skeletonsOf(sim, skelly.id).map((s) => s.id));
    const step = stepTicks(sim, 1);
    const popped = revivesOf(step).filter((e) => e.team === skelly.team && e.spawner !== undefined);
    if (sim.getState().tick === tick) {
      assert.equal(popped.length, 0, 'Nothing pops on a hitstop step');
      continue;
    }
    at += 1;
    assert.ok(popped.length <= 1, `At most one pop a step for his side (live tick ${at})`);
    if (popped.length === 1) {
      const raised = skeletonsOf(sim, skelly.id).filter(
        (s) => !before.has(s.id) && s.sourceSlot === 'e' && s.revived && s.noSkull,
      );
      assert.equal(raised.length, 1, `Live tick ${at}: the pop raised exactly one Skeleton for him`);
      pops.push({
        at,
        x: popped[0].x,
        z: popped[0].z,
        spawner: popped[0].spawner,
        spawnerId: popped[0].spawnerId,
        draws: drawsBetween(rng, sim.getState().rngState),
        skel: { ...raised[0] },
        pool: sim.getState().skeletons.indexOf(raised[0]),
      });
    }
    watch?.(step, at);
    if (done(at)) break;
  }
  return { pops, live: at };
}

/** popsUntil for exactly `live` live ticks */
function popsOver(sim: Sim, skelly: FighterState, live: number): RequiemPop[] {
  const run = popsUntil(sim, skelly, live);
  assert.equal(run.live, live, `${live} live ticks ran`);
  return run.pops;
}

/**
 * A pop's Skeleton, as a Bone Wall's under Requiem: his, from his own pool, credited to E (Requiem), on its
 * second life with no Skull Marker however it ends, out of no shot, and no seeded draw for it
 */
function assertPopSkeleton(pop: RequiemPop, skelly: FighterState, label: string): void {
  const s = pop.skel;
  assert.equal(ownerSlotOf(s), skelly.id, `${label}: his`);
  const base = skelly.id * SKELETON_MAX_PER_TEAM;
  assert.ok(pop.pool >= base && pop.pool < base + SKELETON_MAX_PER_TEAM, `${label}: from his skeleton pool (${pop.pool})`);
  assert.equal(s.sourceSlot, 'e', `${label}: credited to E (Requiem)`);
  assert.equal(s.revived, true, `${label}: on its second life, as a Bone Wall's pop`);
  assert.equal(s.noSkull, true, `${label}: no Skull Marker however it ends`);
  assert.equal(s.sourceProjId, 0, `${label}: out of no shot`);
  // (it has taken its first stride by the end of the step it popped on)
  const stride = SKELETON_SPEED * REQUIEM_SKELETON_SPEED_MULT * DT;
  assert.ok(Math.hypot(s.x - pop.x, s.z - pop.z) <= stride + 1e-9, `${label}: it rose where it popped`);
  assert.equal(pop.draws, 0, `${label}: no seeded draw`);
}

const clampTo = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/**
 * Pops on the bone-wall beat from his pop clock `head` running live ticks on from full (his left next when
 * full), the spawner at `spot` bound all along: the j-th of them (from 0) is the clock's (first + j + 1)-th
 * pop (first = popsWithin(head)), on live tick popDue(first + j + 1) - head, just outside the spot's edge on
 * his own left for an even pop (his right for odd: -x is his left on Team A, +x on Team B). The spot itself
 * stands inside the court (side walls and baselines: a sword planted past the far baseline stands on it), the
 * pop inside the side walls, at the spot's depth, each a pop Skeleton.
 */
function assertPopBeat(pops: readonly RequiemPop[], spot: PopSpot, skelly: FighterState, label: string, head = 0): void {
  const limit = COURT_2V2.halfWidth - SKELETON_RADIUS;
  const sx = clampTo(spot.x, -COURT_2V2.halfWidth, COURT_2V2.halfWidth);
  const sz = clampTo(spot.z, P2_BASELINE_Z, P1_BASELINE_Z);
  const first = popsWithin(head);
  assert.ok(pops.length > 0, `${label}: it popped`);
  pops.forEach((p, j) => {
    const k = first + j;
    const tag = `${label}, pop ${j + 1}`;
    assert.equal(p.at, popDue(k + 1) - head, `${tag}: on the ${REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC}s beat`);
    const left = k % 2 === 0;
    const sign = (left ? 1 : -1) * skelly.facingZ;
    const x = clampTo(sx + sign * (spot.halfWidth + SKELETON_RADIUS), -limit, limit);
    close(p.x, x, `${tag}: just outside its edge on his ${left ? 'left' : 'right'}, inside the side walls`);
    close(p.z, sz, `${tag}: at its depth, inside the baselines`);
    assertPopSkeleton(p, skelly, tag);
  });
}

/** Every pop came out of the one spawner `kind` `id` */
function assertPopsFrom(pops: readonly RequiemPop[], kind: RequiemSpawnerKind, id: number, label: string): void {
  pops.forEach((p, j) => {
    assert.equal(p.spawner, kind, `${label}, pop ${j + 1}: out of the ${kind}`);
    assert.equal(p.spawnerId, id, `${label}, pop ${j + 1}: that very ${kind} (${id})`);
  });
}

/** God's Knight's Q thrown now (his own onPrimary): the Sacred Sword it put in flight */
function throwSacredSword(sim: Sim, gk: FighterState): Projectile {
  const before = new Set(sim.getState().projectiles);
  getWarriorDefinition('gods_knight').onPrimary?.(gk, sim);
  const sword = sim.getState().projectiles.find((p) => !before.has(p) && p.isSword === true);
  assert.ok(sword, "God's Knight threw a Sacred Sword");
  return sword;
}

/** A Sacred Sword's flight, as flySword saw it */
interface SwordFlight {
  /** How far it went along the court each live tick it flew, up to (not with) the one it planted on */
  travel: number[];
  /** The live tick it planted on (counted from 1), that step's events and seeded draws */
  plantAt: number;
  plantStep: SimEvent[];
  plantDraws: number;
  /** His Requiem hops in the air, and his new Skeletons and Skull Markers, at the end of that step */
  plantHops: number;
  plantSkeletons: number;
  plantSkulls: number;
}

/** Steps live ticks until `sword` plants (at most `max`), `before(at)` running ahead of each (once a live tick) */
function flySword(sim: Sim, sword: Projectile, skelly: FighterState, before?: (at: number) => void, max = 240): SwordFlight {
  const travel: number[] = [];
  let at = 0;
  for (let guard = 0; at < max && guard < 4 * max; guard++) {
    if (sim.getState().hitstopTimer <= 0) before?.(at + 1);
    const z = sword.z;
    const tick = sim.getState().tick;
    const rng = sim.getState().rngState;
    const skeletons = skeletonsOf(sim, skelly.id).length;
    const skulls = skullsOf(sim, skelly.id).length;
    const step = stepTicks(sim, 1);
    if (sim.getState().tick === tick) continue;
    at += 1;
    assert.ok(alive(sim, sword), `The sword is still in play (live tick ${at})`);
    if (sword.isStuckSword) {
      return {
        travel,
        plantAt: at,
        plantStep: step,
        plantDraws: drawsBetween(rng, sim.getState().rngState),
        plantHops: requiemHops(sim).length,
        plantSkeletons: skeletonsOf(sim, skelly.id).length - skeletons,
        plantSkulls: skullsOf(sim, skelly.id).length - skulls,
      };
    }
    travel.push(Math.abs(sword.z - z));
  }
  assert.fail('The sword planted');
}

/**
 * 15. Requiem on his God's Knight teammate's Sacred Sword (2v2). In flight it is a shot of his side:
 * REQUIEM_SKELETON_SPEED_MULT times as fast while Requiem is in effect (ON, or lingering REQUIEM_QW_UNLOCK_SEC
 * after it ends while his arms come down), never twice over however it is re-cast, back to its own speed the
 * step its linger runs out. Planted past the far baseline it is one of his side's Requiem spawners, as his
 * Bone Walls are (the only one here, so bound while it lies there): 1 Skeleton for him every
 * REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC just outside its blade, its spot standing on the far baseline (his own
 * left first, then strictly alternating, kept inside the side walls), on its second life with no skull,
 * credited to E, from his pool. Every pop runs on his one pop clock: full at the start of the round (never
 * ready), running only while a spawner is bound and Requiem is in effect (through its linger, then holding),
 * its progress carried from one sword to the next. The plant pays nothing (no Requiem payout, hop or draw),
 * nor does the expiry (GK_SWORD_GROUND_SEC). Team B pops on its own left (+x). An enemy God's Knight's sword is
 * never boosted nor pops for him.
 */
function verifyRequiemPlantedSword(): string {
  const M = REQUIEM_SKELETON_SPEED_MULT;
  const I = REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC;
  const LINGER = lingerSteps();
  const report: string[] = [];
  /** His God's Knight teammate at gkX, the Cat and the Boar clear of his sword's lane; Requiem ON unless asked */
  const rig = (gkX: number, requiem = true) => {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'cat', 'gods_knight', 'boar'], requiem);
    const [, cat, gk, boar] = f;
    const sign = Math.sign(gkX) || 1;
    gk.x = gkX;
    cat.x = gkX - sign * 4;
    boar.x = gkX - sign * 2.4;
    toughen(cat, boar);
    return { sim, skelly, gk };
  };
  const spotOf = (sword: Projectile): PopSpot => ({ x: sword.x, z: sword.z, halfWidth: sword.halfWidth ?? sword.radius });
  /** The plant itself: past the far baseline, nothing paid, popped or drawn; his pop clock `head` on from full */
  const assertCleanPlant = (fl: SwordFlight, sword: Projectile, skelly: FighterState, head: number, label: string) => {
    assert.equal(Math.abs(sword.z), GK_SWORD_STICK_Z, `${label}: planted at GK_SWORD_STICK_Z`);
    assert.equal(requiemEnds(fl.plantStep).length, 0, `${label}: the plant is no end (no Requiem payout)`);
    assert.equal(fl.plantHops, 0, `${label}: no Requiem hop`);
    assert.equal(revivesOf(fl.plantStep).length, 0, `${label}: nothing pops as it plants`);
    assert.equal(fl.plantDraws, 0, `${label}: no seeded draw`);
    assert.equal(fl.plantSkeletons, 0, `${label}: no Skeleton`);
    assert.equal(fl.plantSkulls, 0, `${label}: no Skull Marker`);
    assertPopClock(skelly, head, `${label}: as it plants (never ready)`);
  };

  // Its natural life: boosted in flight, a clean plant, pops on the beat while it lies there, gone at
  // GK_SWORD_GROUND_SEC with nothing paid; the next sword carries his clock on from where this one left it
  {
    const { sim, skelly, gk } = rig(1.25);
    const sword = throwSacredSword(sim, gk);
    const fl = flySword(sim, sword, skelly);
    const label = 'A planted Sacred Sword';
    assert.ok(fl.travel.length > 0, `${label}: it flew`);
    fl.travel.forEach((d, k) => close(d, GK_SWORD_SPEED * M * DT, `${label}: ${M}x as fast in flight (live tick ${k + 1})`));
    assertCleanPlant(fl, sword, skelly, 0, label);
    const spot = spotOf(sword);
    const seen: SimEvent[] = [];
    let bound = 0;
    const run = popsUntil(
      sim,
      skelly,
      900,
      () => !alive(sim, sword),
      (step) => {
        seen.push(...step);
        if (skelly.skellyRequiemSpawner === 'sword' && skelly.skellyRequiemSpawnerId === sword.id) bound += 1;
      },
    );
    assert.ok(!alive(sim, sword), `${label}: it expired`);
    close(run.live * DT, GK_SWORD_GROUND_SEC, `${label}: gone GK_SWORD_GROUND_SEC after it planted`, DT + 1e-9);
    assert.equal(bound, run.live, `${label}: his spawner every live tick it lay there`);
    const want = popsWithin(run.live);
    assert.ok(want >= 1, `${label}: it lies there long enough to pop`);
    assert.equal(run.pops.length, want, `${label}: ${want} pop(s) in its ${run.live} live ticks`);
    assertPopBeat(run.pops, spot, skelly, label);
    assertPopsFrom(run.pops, 'sword', sword.id, label);
    assert.equal(requiemEnds(seen).length, 0, `${label}: nothing paid as it lies there or expires`);
    assert.equal(skullsOf(sim, skelly.id).length, 0, `${label}: no Skull Marker`);
    const held = run.live;
    assert.equal(popsOver(sim, skelly, popDue(1) + 5).length, 0, `${label}: gone, no more pops`);
    assert.equal(skelly.skellyRequiemSpawner, null, `${label}: gone, nothing bound`);
    assertPopClock(skelly, held, `${label}: gone, his clock holding its progress`);
    const next = throwSacredSword(sim, gk);
    assertCleanPlant(flySword(sim, next, skelly), next, skelly, held, `${label}, the next one`);
    const carried = popsOver(sim, skelly, nextPopIn(held));
    assert.equal(carried.length, 1, `${label}, the next one: one pop, on the beat his clock carried (never a fresh one)`);
    assertPopBeat(carried, spotOf(next), skelly, `${label}, the next one`, held);
    assertPopsFrom(carried, 'sword', next.id, `${label}, the next one`);
    report.push(
      `planted sword: ${want} pop(s) on the ${I}s beat in its ${GK_SWORD_GROUND_SEC}s (L first), clean plant and expiry, the next sword on the beat carried, ${M}x in flight`,
    );
  }

  // In flight: Requiem switched off (still boosted through its linger, then its own speed)...
  {
    const { sim, skelly, gk } = rig(1.25);
    const sword = throwSacredSword(sim, gk);
    const OFF_AT = 3;
    const LAPSE = OFF_AT + LINGER;
    // (held where it was thrown until the linger is over, so it never plants first, however long that is)
    const holdZ = sword.z;
    const fl = flySword(sim, sword, skelly, (at) => {
      if (at <= LAPSE) sword.z = holdZ;
      if (at === OFF_AT) sim.toggleSkellyRequiem(skelly);
    }, 240 + LAPSE);
    const label = 'A Sacred Sword in flight, Requiem switched OFF';
    assert.equal(skelly.skellyRequiem, false, `${label}: OFF`);
    assert.ok(fl.travel.length >= LAPSE + 2, `${label}: it flies on past its linger (${fl.travel.length} live ticks)`);
    fl.travel.forEach((d, k) => {
      const at = k + 1;
      const on = at < LAPSE;
      const how = on ? `${M}x as fast${at >= OFF_AT ? ' (its linger)' : ''}` : 'its own speed (the linger over)';
      close(d, GK_SWORD_SPEED * (on ? M : 1) * DT, `${label}: ${how} on live tick ${at}`);
    });
    assertCleanPlant(fl, sword, skelly, 0, label);
  }
  // ...and switched on mid-flight, then re-cast in one tick (boosted once, never twice over)
  {
    const { sim, skelly, gk } = rig(1.25, false);
    const sword = throwSacredSword(sim, gk);
    const ON_AT = 4;
    const RECAST_AT = 10;
    const fl = flySword(sim, sword, skelly, (at) => {
      if (at === RECAST_AT) sim.toggleSkellyRequiem(skelly);
      if (at === ON_AT || at === RECAST_AT) {
        skelly.ultCooldown = 0;
        sim.toggleSkellyRequiem(skelly);
      }
    });
    const label = 'A Sacred Sword in flight, Requiem switched ON';
    assert.ok(fl.travel.length > RECAST_AT + 2, `${label}: it flies on past the toggles`);
    assert.equal(skelly.skellyRequiem, true, `${label}: ON`);
    fl.travel.forEach((d, k) => {
      const at = k + 1;
      const on = at >= ON_AT;
      close(d, GK_SWORD_SPEED * (on ? M : 1) * DT, `${label}: ${on ? `${M}x as fast` : 'its own speed'} on live tick ${at}`);
    });
    assertCleanPlant(fl, sword, skelly, 0, label);
    report.push(
      `in flight: ${M}x from the step Requiem comes on (never twice over re-cast), through its ${LINGER}-tick linger once it ends, then its own speed`,
    );
  }

  // By the side wall, given a longer life: his right pops kept inside the wall, the beat kept
  {
    const { sim, skelly, gk } = rig(COURT_2V2.playerMaxX);
    const sword = throwSacredSword(sim, gk);
    sword.groundTimer = 4 * I + DT / 2;
    const label = 'A sword planted by the side wall';
    assertCleanPlant(flySword(sim, sword, skelly), sword, skelly, 0, label);
    const run = popsUntil(sim, skelly, 900, () => !alive(sim, sword));
    assert.equal(run.pops.length, 4, `${label}: 4 pops in its 4-beat life`);
    assertPopBeat(run.pops, spotOf(sword), skelly, label);
    const limit = COURT_2V2.halfWidth - SKELETON_RADIUS;
    assert.ok(
      run.pops.filter((_, k) => k % 2 === 1).every((p) => p.x === limit),
      `${label}: his right ones clamped inside the side wall`,
    );
  }

  // Requiem OFF a while: his clock runs on through its linger, then holds (no pop however long), then runs
  // on from where it was, never ready
  {
    const { sim, skelly, gk } = rig(1.25);
    const sword = throwSacredSword(sim, gk);
    sword.groundTimer = 999;
    flySword(sim, sword, skelly);
    const part = Math.max(1, Math.floor(popDue(1) / 3));
    const label = 'Requiem OFF a while';
    assert.equal(popsOver(sim, skelly, part).length, 0, `${label}: not due yet`);
    assertPopClock(skelly, part, `${label}: part of its beat run`);
    sim.toggleSkellyRequiem(skelly);
    const lingering = popsOver(sim, skelly, LINGER);
    assert.equal(lingering.length, beatPopsIn(part, LINGER), `${label}: on the beat through its linger`);
    if (lingering.length > 0) assertPopBeat(lingering, spotOf(sword), skelly, `${label}, its linger`, part);
    const head = part + LINGER;
    assertPopClock(skelly, head, `${label}: its linger run on the clock`);
    assert.equal(popsOver(sim, skelly, popDue(2)).length, 0, `${label}: no pops once its linger is over`);
    assert.equal(skelly.skellyRequiemSpawner, null, `${label}: nothing bound once it is over`);
    assertPopClock(skelly, head, `${label}: his clock held where it was`);
    skelly.ultCooldown = 0;
    sim.toggleSkellyRequiem(skelly);
    assertPopClock(skelly, head, `${label}: ON again, kept (neither reset nor ready)`);
    const pops = popsOver(sim, skelly, popDue(popsWithin(head) + 2) - head);
    assert.equal(pops.length, 2, `${label}: then on the beat it had left`);
    assertPopBeat(pops, spotOf(sword), skelly, label, head);
  }

  // Planted with Requiem OFF, then switched ON: a full beat first
  {
    const { sim, skelly, gk } = rig(1.25, false);
    const sword = throwSacredSword(sim, gk);
    sword.groundTimer = 999;
    const fl = flySword(sim, sword, skelly);
    const label = 'Planted with Requiem OFF';
    fl.travel.forEach((d) => close(d, GK_SWORD_SPEED * DT, `${label}: its own speed in flight`));
    assertCleanPlant(fl, sword, skelly, 0, label);
    assert.equal(popsOver(sim, skelly, popDue(1) + 5).length, 0, `${label}: no pops`);
    assert.equal(skelly.skellyRequiemSpawner, null, `${label}: nothing bound while Requiem is off`);
    assertPopClock(skelly, 0, `${label}: his clock untouched`);
    sim.toggleSkellyRequiem(skelly);
    const pops = popsOver(sim, skelly, popDue(1));
    assert.equal(pops.length, 1, `${label}, then ON: one pop`);
    assertPopBeat(pops, spotOf(sword), skelly, `${label}, then ON`);
  }
  report.push(`pops only while in effect (its ${LINGER}-tick linger, then held across toggles, never ready), clamped by the side wall`);

  // Team B: his left is +x
  {
    const { sim, f } = teamRig(['cat', 'skelly_belly', 'boar', 'gods_knight']);
    const [cat, skelly, boar, gk] = f;
    skelly.x = COURT_2V2.playerMaxX;
    gk.x = -1;
    cat.x = 3;
    boar.x = 1.4;
    toughen(cat, boar);
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, true, 'Requiem ON');
    const sword = throwSacredSword(sim, gk);
    sword.groundTimer = 999;
    assertCleanPlant(flySword(sim, sword, skelly), sword, skelly, 0, 'Team B');
    assert.equal(sword.z, GK_SWORD_STICK_Z, "Team B: planted past Team A's baseline");
    const pops = popsOver(sim, skelly, popDue(2));
    assert.equal(pops.length, 2, 'Team B: two pops');
    assertPopBeat(pops, spotOf(sword), skelly, 'Team B');
    assert.ok(pops[0].x > sword.x, 'Team B: his left first, +x');
  }

  // An enemy God's Knight's sword: no shot of his side, never boosted nor popping for him
  {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'gods_knight', 'cat', 'boar']);
    const [, gk, cat, boar] = f;
    gk.x = 1.25;
    cat.x = -2;
    boar.x = 4;
    toughen(skelly, cat);
    const sword = throwSacredSword(sim, gk);
    sword.groundTimer = 999;
    const fl = flySword(sim, sword, skelly);
    const label = "An enemy God's Knight's sword";
    fl.travel.forEach((d) => close(d, GK_SWORD_SPEED * DT, `${label}: its own speed`));
    assert.equal(sword.requiemMult, undefined, `${label}: never boosted`);
    assert.equal(popsOver(sim, skelly, popDue(2)).length, 0, `${label}: never pops for him`);
    assert.equal(skelly.skellyRequiemSpawner, null, `${label}: never his spawner`);
    assertPopClock(skelly, 0, `${label}: his clock never runs for it`);
  }
  report.push("Team B pops +x first; an enemy's sword never pops for him");
  return report.join('; ');
}

/**
 * 16. Requiem on his Cat teammate's Tangled Yarn Patch (2v2): lying on the floor it is one of his side's
 * Requiem spawners (as a planted Sacred Sword, 15): 1 Skeleton for him every REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC
 * while Requiem is in effect, just outside its edges (his left first, strictly alternating, inside the side
 * walls), on its second life with no skull, credited to E, from his pool; nothing while its lob is in the
 * air. It runs on his one pop clock: full at the start of the round (never ready), running only while it lies
 * there and Requiem is in effect (through its linger, then holding), its progress carried to the next lob's
 * patch (a new lob mid-beat starts nothing over); nothing is paid as it lands or runs out. An enemy Cat's
 * patch never pops for him.
 */
function verifyRequiemYarnPatch(): string {
  const I = REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC;
  const LINGER = lingerSteps();
  const report: string[] = [];
  /** His Cat teammate lobbing at the Boar at targetX (the Witch far off the other way); Requiem ON unless asked */
  const rig = (targetX: number, requiem = true) => {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'cat', 'witch'], requiem);
    const [, boar, cat, witch] = f;
    const sign = Math.sign(targetX) || 1;
    boar.x = targetX;
    cat.x = targetX / 2;
    witch.x = -sign * 4.5;
    toughen(boar, witch);
    return { sim, skelly, cat, boar, sign };
  };
  /**
   * Lobs the yarn at the Boar (who steps off the patch once it is thrown) through to the live tick it lands,
   * nothing popping while it is in the air and his pop clock holding there (`head` running ticks on from full)
   */
  const land = (r: ReturnType<typeof rig>, label: string, head = 0): PopSpot => {
    const { sim, skelly, cat, boar, sign } = r;
    scenarioPrivates(sim).throwCatYarnLob(cat);
    assert.ok(cat.yarnLobTimer > 0, `${label}: in the air`);
    const spot: PopSpot = { x: cat.yarnPatchX, z: cat.yarnPatchZ, halfWidth: CAT_YARN_PATCH_HALF_WIDTH };
    boar.x = spot.x - sign * (CAT_YARN_PATCH_HALF_WIDTH + 1);
    const flight = popsUntil(sim, skelly, 120, () => cat.yarnPatchTimer > 0);
    assert.ok(cat.yarnPatchTimer > 0, `${label}: it landed`);
    assert.equal(flight.pops.length, 0, `${label}: nothing pops while it is in the air`);
    close(flight.live * DT, CAT_YARN_PATCH_LOB_DURATION_SEC, `${label}: landing CAT_YARN_PATCH_LOB_DURATION_SEC after the throw`, DT + 1e-9);
    assertPopClock(skelly, head, `${label}: landed, his clock held while it flew`);
    return spot;
  };

  // Its natural life: pops on the beat while it lies there, nothing paid, his clock holding once it runs out
  {
    const r = rig(0);
    const label = 'A Tangled Yarn Patch';
    const spot = land(r, label);
    const seen: SimEvent[] = [];
    const run = popsUntil(r.sim, r.skelly, 900, () => r.cat.yarnPatchTimer <= 0, (step) => seen.push(...step));
    assert.ok(r.cat.yarnPatchTimer <= 0, `${label}: it ran out`);
    close(run.live * DT, CAT_YARN_PATCH_DURATION_SEC, `${label}: lying there CAT_YARN_PATCH_DURATION_SEC`, DT + 1e-9);
    const want = popsWithin(run.live);
    assert.ok(want >= 1, `${label}: it lies there long enough to pop`);
    assert.equal(run.pops.length, want, `${label}: ${want} pop(s) in its ${run.live} live ticks`);
    assertPopBeat(run.pops, spot, r.skelly, label);
    assertPopsFrom(run.pops, 'yarn_patch', r.cat.id, label);
    assert.equal(requiemEnds(seen).length, 0, `${label}: nothing paid as it lands or runs out`);
    assert.equal(skullsOf(r.sim, r.skelly.id).length, 0, `${label}: no Skull Marker`);
    assert.equal(popsOver(r.sim, r.skelly, popDue(1) + 5).length, 0, `${label}: gone, no more pops`);
    assert.equal(r.skelly.skellyRequiemSpawner, null, `${label}: gone, nothing bound`);
    assertPopClock(r.skelly, run.live, `${label}: run out, his clock holding its progress`);
    report.push(`yarn patch: ${want} pop(s) on the ${I}s beat in its ${CAT_YARN_PATCH_DURATION_SEC}s (L first), none in the air, his clock held after`);
  }

  // By the side wall, given a 2-beat life: his right pop kept inside the wall
  {
    const r = rig(COURT_2V2.playerMaxX);
    const label = 'A patch by the side wall';
    const spot = land(r, label);
    close(spot.x, COURT_2V2.halfWidth - CAT_YARN_PATCH_HALF_WIDTH, `${label}: the patch kept inside the court`);
    r.cat.yarnPatchTimer = 2 * I + DT / 2;
    const run = popsUntil(r.sim, r.skelly, 900, () => r.cat.yarnPatchTimer <= 0);
    assert.equal(run.pops.length, 2, `${label}: 2 pops in its 2-beat life`);
    assertPopBeat(run.pops, spot, r.skelly, label);
    assert.equal(run.pops[1].x, COURT_2V2.halfWidth - SKELETON_RADIUS, `${label}: his right one clamped inside the side wall`);
  }

  // Requiem OFF a while: his clock runs on through its linger, then holds, then runs on from where it was
  {
    const r = rig(0);
    const label = 'A patch, Requiem OFF a while';
    const spot = land(r, label);
    r.cat.yarnPatchTimer = 999;
    const part = Math.max(1, Math.floor(popDue(1) / 3));
    assert.equal(popsOver(r.sim, r.skelly, part).length, 0, `${label}: not due yet`);
    assertPopClock(r.skelly, part, `${label}: part of its beat run`);
    r.sim.toggleSkellyRequiem(r.skelly);
    const lingering = popsOver(r.sim, r.skelly, LINGER);
    assert.equal(lingering.length, beatPopsIn(part, LINGER), `${label}: on the beat through its linger`);
    if (lingering.length > 0) assertPopBeat(lingering, spot, r.skelly, `${label}, its linger`, part);
    const head = part + LINGER;
    assert.equal(popsOver(r.sim, r.skelly, popDue(2)).length, 0, `${label}: no pops once its linger is over`);
    assertPopClock(r.skelly, head, `${label}: his clock held where its linger left it`);
    r.skelly.ultCooldown = 0;
    r.sim.toggleSkellyRequiem(r.skelly);
    assertPopClock(r.skelly, head, `${label}: ON again, kept (neither reset nor ready)`);
    const pops = popsOver(r.sim, r.skelly, popDue(popsWithin(head) + 2) - head);
    assert.equal(pops.length, 2, `${label}: then on the beat it had left`);
    assertPopBeat(pops, spot, r.skelly, label, head);
  }

  // Landed with Requiem OFF, then switched ON: a full beat first
  {
    const r = rig(0, false);
    const label = 'A patch landed with Requiem OFF';
    const spot = land(r, label);
    r.cat.yarnPatchTimer = 999;
    assert.equal(popsOver(r.sim, r.skelly, popDue(1) + 5).length, 0, `${label}: no pops`);
    assertPopClock(r.skelly, 0, `${label}: his clock untouched`);
    r.sim.toggleSkellyRequiem(r.skelly);
    const pops = popsOver(r.sim, r.skelly, popDue(1));
    assert.equal(pops.length, 1, `${label}, then ON: one pop`);
    assertPopBeat(pops, spot, r.skelly, `${label}, then ON`);
  }

  // A new lob mid-beat: a new patch, on the beat his clock carried (nothing starts over)
  {
    const r = rig(0);
    land(r, 'A first patch');
    r.cat.yarnPatchTimer = 999;
    const part = Math.max(1, Math.floor(popDue(1) / 2));
    assert.equal(popsOver(r.sim, r.skelly, part).length, 0, 'A first patch: not due yet');
    assertPopClock(r.skelly, part, 'A first patch: part of its beat run');
    r.boar.x = 2;
    const label = 'A new lob mid-beat';
    const spot = land(r, label, part);
    close(spot.x, 2, `${label}: a new patch where the Boar stood`);
    const pops = popsOver(r.sim, r.skelly, nextPopIn(part));
    assert.equal(pops.length, 1, `${label}: one pop, on the beat his clock carried`);
    assertPopBeat(pops, spot, r.skelly, label, part);
  }
  report.push(`only while in effect (its ${LINGER}-tick linger, then held across toggles and lobs, never ready), clamped by the side wall`);

  // An enemy Cat's patch never pops for him
  {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'cat', 'boar', 'witch']);
    const [, cat, boar, witch] = f;
    boar.x = 0;
    cat.x = 0;
    witch.x = 4;
    toughen(skelly, boar);
    scenarioPrivates(sim).throwCatYarnLob(cat);
    popsUntil(sim, skelly, 120, () => cat.yarnPatchTimer > 0);
    assert.ok(cat.yarnPatchTimer > 0, "An enemy Cat's patch landed");
    assert.equal(popsOver(sim, skelly, popDue(2)).length, 0, "An enemy Cat's patch never pops for him");
    assert.equal(skelly.skellyRequiemSpawner, null, 'never his spawner');
    assertPopClock(skelly, 0, 'his clock never runs for it');
  }
  report.push("an enemy Cat's patch never pops for him");
  return report.join('; ');
}

/**
 * 17. An enemy shot his Hentopius teammate's Flick sends back (2v2) flies for his side from that step: the
 * Flick itself sets it off REQUIEM_SKELETON_SPEED_MULT times as fast as its return would be, along the same
 * line, boosted every step it flies, straight back with no ricochet, and it pays out once where it ends: 1
 * Skeleton for him knocked back off the hit on its thrower. With Requiem OFF it pays nothing.
 */
function verifyRequiemAlliedFlick(): string {
  const M = REQUIEM_SKELETON_SPEED_MULT;
  const speed = 8;
  const lane = 2;
  const run = (requiem: boolean) => {
    const { sim, f } = requiemRig(['skelly_belly', 'cat', 'hentopius', 'witch'], requiem);
    const [, cat, hen, witch] = f;
    hen.x = lane;
    cat.x = lane;
    witch.x = -lane;
    toughen(cat, witch);
    // (Team A faces -z: the C sits offsetDistance in front of Hentopius)
    const ball = ballAt(sim, cat, lane, hen, FLICK_TUNING.offsetDistance + FLICK_TUNING.curveHalfThickness + 1.5, speed);
    stepTicks(sim, 1);
    sim.spawnFlick(hen);
    return { ball, hen, cat, shot: followParried(sim, ball) };
  };
  const on = run(true);
  const off = run(false);
  const label = 'An enemy ball Flicked back by his own Hentopius';
  for (const { hen, shot } of [on, off]) assert.equal(shot.team, hen.team, `${label}: his side's shot now`);
  assert.equal(on.shot.multBefore, undefined, `${label}: unboosted up to the Flick (an enemy shot until then)`);
  assert.equal(on.shot.multAt, M, `${label}: boosted by the Flick itself, there and then`);
  assert.equal(off.shot.multAt, undefined, `${label}, Requiem OFF: unboosted`);
  close(off.shot.speedAt, speed * TENTACLE_DEFLECT_SPEED_MULT, `${label}, Requiem OFF: its return speed`);
  close(on.shot.speedAt, off.shot.speedAt * M, `${label}: sent off ${M}x as fast as its return would be`);
  close(on.shot.dirAt, off.shot.dirAt, `${label}: along the same line as with Requiem OFF`);
  assert.ok(on.ball.requiemBoostedAt !== undefined, `${label}: popped (the boost reached it in flight)`);
  const flying = on.shot.after.filter((s) => s.moved);
  assert.ok(flying.length > 0 && flying.every((s) => s.mult === M), `${label}: boosted every step it flies`);
  for (const s of on.shot.after) close(s.speed, on.shot.speedAt, `${label}: at that boosted speed all the way`);
  for (const { shot } of [on, off]) assert.equal(shot.ricochets.length, 0, `${label}: straight back, no ricochet`);
  for (const { cat } of [on, off]) assert.ok(cat.hp < cat.maxHp, `${label}: back into its thrower`);
  assertHopSkeleton(on.shot.end, on.ball, 'hit', label);
  assertNoPayout(off.shot.end, `${label}, Requiem OFF`);
  return `allied Flick: an enemy ball sent back ${M}x as fast at once, boosted all the way, 1 Skeleton off the hit on its thrower (none with Requiem OFF)`;
}

/** One live tick of a God's Hand, as playGodsHand saw it at the end of the tick */
interface HandTick {
  /** The live tick, from the cast's own (1) */
  at: number;
  state: string;
  elapsed: number;
  /** Its progress age (godsHandProgressAge) and when it would land at its fall's pace right now (godsHandImpactIn) */
  age: number;
  impactIn: number;
  /** Its fall's pace recorded (ever hurried), and whether the renderer gives it Requiem's look */
  clocked: boolean;
  boosted: boolean;
  /** An enemy AI's read of it (findActiveCancelerThreat through the Cat's 2v2 view): null once it has landed */
  read: CancelerThreatRead | null;
  /** That step's seeded draws */
  draws: number;
}

/** One cast of God's Hand by his teammate, as playGodsHand followed it */
interface HandPlay {
  sim: Sim;
  skelly: FighterState;
  gk: FighterState;
  /** Every live tick it was there (fading included) */
  ticks: HandTick[];
  /** Whether his E is active, and his ult cooldown, at the end of every live tick, from the cast's on */
  trace: [boolean, number][];
  /** The live tick it landed on, that tick, and where it struck (its gods_hand_impact) */
  landAt: number;
  land: HandTick;
  x: number;
  z: number;
  /** The first live tick it was gone after */
  goneAt: number;
  /** Requiem's payouts over the cast; the Requiem hop and his new Skull Markers as it landed */
  ends: RequiemEndEvent[];
  hop: SkeletonBallBounce | undefined;
  skulls: SkullMarker[];
  /** Requiem Skeletons landing, and his new Skeletons once every hop is down */
  lands: BallLandEvent[];
  skeletons: Skeleton[];
  /** How many enemies it hurt */
  crushed: number;
}

/**
 * His God's Knight teammate (slot 2, at x 0) casts God's Hand: it locks onto the Cat, the enemy closest to him,
 * at x 0 (the slam). She stays under it alone (`one`), with the Witch beside her (`both`), or walks out from
 * under it from the next tick on (`nobody`), Requiem ON or OFF from the start; `setup(sim, skelly)` runs once
 * ahead of the cast (it may step the sim), and `before(sim, skelly, at)` ahead of every live tick `at` (the
 * cast's own is 1). Followed until it is gone and every hop has landed.
 */
function playGodsHand(opts: {
  requiem: boolean;
  under: 'one' | 'both' | 'nobody';
  setup?: (sim: Sim, skelly: FighterState) => void;
  before?: (sim: Sim, skelly: FighterState, at: number) => void;
}): HandPlay {
  const { sim, f, skelly } = requiemRig(['skelly_belly', 'cat', 'gods_knight', 'witch'], opts.requiem);
  const [, cat, gk, witch] = f;
  gk.x = 0;
  const [catX, witchX] = opts.under === 'both' ? [-0.6, 0.6] : [0, 4];
  cat.x = catX;
  witch.x = witchX;
  toughen(cat, witch);
  opts.setup?.(sim, skelly);
  gk.ultCooldown = 0;
  const enemies = [cat, witch];
  const hpBefore = enemies.map((e) => e.hp);
  const skelIds = new Set(skeletonsOf(sim, skelly.id).map((s) => s.id));
  const skullIds = new Set(skullsOf(sim, skelly.id).map((s) => s.id));
  const ticks: HandTick[] = [];
  const trace: [boolean, number][] = [];
  const events: SimEvent[] = [];
  let at = 0;
  let land: HandTick | undefined;
  let impact: HandImpactEvent | undefined;
  let hop: SkeletonBallBounce | undefined;
  let skulls: SkullMarker[] = [];
  let goneAt = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (goneAt > 0 && !sim.getState().fightersHud[gk.id].ultActive && sim.getState().skellyBounces.length === 0) break;
    if (sim.getState().hitstopTimer <= 0) opts.before?.(sim, skelly, at + 1);
    const tick = sim.getState().tick;
    const rng = sim.getState().rngState;
    const walkOut: InputsBySlot = opts.under === 'nobody' ? { 1: { ...IDLE, moveX: -1 } } : {};
    const step = stepTicks(sim, 1, at === 0 ? { 2: CAST_E } : walkOut);
    events.push(...step);
    if (sim.getState().tick === tick) continue;
    at += 1;
    const draws = drawsBetween(rng, sim.getState().rngState);
    assert.equal(sim.hasCastLock(gk.id), false, "God's Hand never applies a castLock");
    trace.push([sim.getState().fightersHud[gk.id].ultActive, gk.ultCooldown]);
    const landing = step.find((e): e is HandImpactEvent => e.type === 'gods_hand_impact' && e.team === gk.team);
    const hand = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'gods_hand', true);
    if (at === 1) assert.ok(hand, "God's Knight cast God's Hand");
    if (hand) {
      const t: HandTick = {
        at,
        state: hand.state,
        elapsed: hand.elapsed,
        age: godsHandProgressAge(hand.elapsed, hand.data),
        impactIn: godsHandImpactIn(hand.elapsed, hand.data),
        clocked: hand.data.pace !== undefined,
        boosted: godsHandRequiemBoosted(hand),
        read: findActiveCancelerThreat(teamAiView(sim.getState(), cat.id), gk.team),
        draws,
      };
      ticks.push(t);
      if (landing) land = t;
    } else if (land && goneAt === 0) {
      goneAt = at;
    }
    if (landing) {
      assert.equal(impact, undefined, 'It lands once');
      impact = landing;
      const took = sim.getState().skellyBounces.find((b) => b.requiem === true && b.ballId === 0);
      hop = took ? { ...took } : undefined;
      skulls = skullsOf(sim, skelly.id)
        .filter((s) => !skullIds.has(s.id))
        .map((s) => ({ ...s }));
    }
  }
  assert.ok(impact && land, 'It landed');
  assert.ok(goneAt > 0, 'and was gone after');
  return {
    sim,
    skelly,
    gk,
    ticks,
    trace,
    landAt: land.at,
    land,
    x: impact.x,
    z: impact.z,
    goneAt,
    ends: requiemEnds(events),
    hop,
    skulls,
    lands: ballLands(events).filter((e) => e.requiem === true),
    skeletons: skeletonsOf(sim, skelly.id)
      .filter((s) => !skelIds.has(s.id))
      .map((s) => ({ ...s })),
    crushed: enemies.filter((e, k) => e.hp < hpBefore[k]).length,
  };
}

/** It landed on the first tick its progress reached its impact, the renderer's fall share reaching 1 right then */
function assertHandLanding(play: HandPlay, label: string): void {
  const prev = play.ticks.find((t) => t.at === play.landAt - 1);
  assert.ok(prev, `${label}: it was there the tick before it landed`);
  const impactAt = GODS_HAND_TELEGRAPH_SEC - 1e-6;
  assert.ok(play.land.age >= impactAt && prev.age < impactAt, `${label}: landing on the first tick its progress reaches its impact`);
  // (GodsHandLayer draws the fist's fall at (progress age - GODS_HAND_RAISE_SEC) / GODS_HAND_LAUNCH_SEC)
  const share = (age: number) => Math.min(1, Math.max(0, (age - GODS_HAND_RAISE_SEC) / GODS_HAND_LAUNCH_SEC));
  close(share(play.land.age), 1, `${label}: the fist drawn down on the impact tick`, 1e-5);
  assert.ok(share(prev.age) < 1, `${label}: still falling the tick before`);
}

/**
 * Its clock: unhurried while its arms rise, then its fall's progress at `pace` (its progress age), landing on
 * the first tick that reaches its impact (assertHandLanding), lingering GODS_HAND_LINGER_SEC
 */
function assertHandClock(play: HandPlay, pace: number, label: string): void {
  const RAISE = GODS_HAND_RAISE_SEC;
  for (const t of play.ticks.filter((t) => t.at <= play.landAt)) {
    const rising = t.elapsed <= RAISE;
    const want = rising ? t.elapsed : Math.min(GODS_HAND_TELEGRAPH_SEC, RAISE + (t.elapsed - RAISE) * pace);
    close(t.age, want, `${label}: its progress ${rising ? 'as its arms rise (unhurried)' : `in its fall (x${pace})`} at live tick ${t.at}`);
    assert.equal(t.state, t.at < play.landAt ? 'startup' : 'fading', `${label}: its state at live tick ${t.at}`);
    assert.equal(t.clocked, pace !== 1, `${label}: its fall's pace ${pace !== 1 ? 'recorded from the cast on' : 'never touched'}`);
  }
  assertHandLanding(play, label);
  close((play.goneAt - play.landAt) * DT, GODS_HAND_LINGER_SEC, `${label}: it lingers GODS_HAND_LINGER_SEC once it has landed`);
}

/** Its progress grows by DT a tick, up to `pace` DT in its fall (its landing tick: no more than it takes to land) */
function assertHandSteps(play: HandPlay, pace: number, label: string): void {
  const tell = play.ticks.filter((t) => t.at <= play.landAt);
  for (let k = 1; k < tell.length; k++) {
    const d = tell[k].age - tell[k - 1].age;
    const landing = tell[k].at === play.landAt;
    assert.ok(
      d <= pace * DT + 1e-9 && (landing ? d > 0 : d >= DT - 1e-9),
      `${label}: its progress grows ${d / DT} DT on live tick ${tell[k].at} (1 to ${pace})`,
    );
  }
}

/** An enemy AI reads it (through the Cat's 2v2 view) as landing when it really does, to the tick */
function assertHandRead(play: HandPlay, label: string): void {
  for (const t of play.ticks) {
    if (t.at >= play.landAt) {
      assert.equal(t.read, null, `${label}: landed, no threat to read (live tick ${t.at})`);
      continue;
    }
    const read = t.read;
    assert.ok(read, `${label}: the enemy AI sees it coming (live tick ${t.at})`);
    assert.equal(read.age, t.elapsed, `${label}: its age since the cast`);
    close(GODS_HAND_TELEGRAPH_SEC - read.impactAge, t.impactIn, `${label}: the AI reads when it lands at its pace`);
    const late = (play.landAt - t.at) * DT - t.impactIn;
    assert.ok(late >= -1e-6 && late < DT, `${label}: and it lands then, to the tick (live tick ${t.at}: ${late})`);
  }
}

/**
 * God's Knight's cooldown runs from the cast, GODS_HAND_COOLDOWN_SEC of it, tick for tick as with Requiem OFF and
 * whatever the hand does meanwhile; his E is active until the hand lands, sooner under Requiem
 */
function assertCooldownFromCast(on: HandPlay, off: HandPlay, label: string): void {
  const n = Math.min(on.trace.length, off.trace.length);
  assert.ok(n >= off.landAt + 5, `${label}: followed past the landing`);
  const cooldowns = (play: HandPlay) => play.trace.slice(0, n).map(([, cooldown]) => cooldown);
  assert.deepEqual(cooldowns(on), cooldowns(off), `${label}: his cooldown tick for tick as with Requiem OFF`);
  assert.equal(off.trace[0][1], GODS_HAND_COOLDOWN_SEC, `${label}: it starts on the cast`);
  for (let k = 1; k < n; k++) close(off.trace[k][1], GODS_HAND_COOLDOWN_SEC - k * DT, `${label}: and only ever runs down`, 1e-6);
  for (const play of [on, off]) {
    play.trace.forEach(([active], k) => assert.equal(active, k + 1 < play.landAt, `${label}: his E is active until it lands (live tick ${k + 1})`));
  }
}

/**
 * It paid out once, 1 Skeleton for him off the hit as a Skeleton Ball's knock-back: from where it struck, out
 * of no shot, SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX back toward God's Knight's side (Team A: +z), one seeded draw,
 * landing into a first-life Skeleton credited to E; no Skull Marker
 */
function assertHandHitSkeleton(play: HandPlay, label: string): void {
  assert.equal(play.ends.length, 1, `${label}: one payout`);
  const paid = play.ends[0];
  assert.equal(paid.outcome, 'skeleton', `${label}: a Skeleton`);
  assert.equal(paid.team, play.skelly.team, `${label}: his`);
  close(paid.x, play.x, `${label}: from where it struck (x)`);
  close(paid.z, play.z, `${label}: from where it struck (z)`);
  const hop = play.hop;
  assert.ok(hop, `${label}: knocked back off the hit, as a Skeleton Ball's`);
  assert.equal(hop.ballId, 0, `${label}: out of no shot`);
  assert.equal(hop.cause, 'hit', `${label}: off a hit`);
  assert.equal(hop.ownerSlot, play.skelly.id, `${label}: his pool`);
  close(hop.fromX, paid.x, `${label}: hopping from where it struck (x)`);
  close(hop.fromZ, Math.min(P1_BASELINE_Z, Math.max(P2_BASELINE_Z, paid.z)), `${label}: hopping from where it struck (z)`);
  assert.ok(
    hop.distance >= SKELLY_NON_BACKWALL_BOUNCE_MIN && hop.distance <= SKELLY_NON_BACKWALL_BOUNCE_MAX,
    `${label}: a ${SKELLY_NON_BACKWALL_BOUNCE_MIN}-${SKELLY_NON_BACKWALL_BOUNCE_MAX} hop (${hop.distance.toFixed(2)})`,
  );
  close(hop.z, Math.min(P1_BASELINE_Z, hop.fromZ + hop.distance), `${label}: back toward God's Knight's side`);
  assert.equal(play.land.draws, 1, `${label}: one seeded draw (its distance), as a Skeleton Ball's knock-back`);
  assert.equal(play.lands.length, 1, `${label}: one Skeleton lands`);
  close(play.lands[0].x, hop.x, `${label}: where the hop came down (x)`);
  close(play.lands[0].z, hop.z, `${label}: where the hop came down (z)`);
  assert.equal(play.skeletons.length, 1, `${label}: exactly one Skeleton for him`);
  const skel = play.skeletons[0];
  assert.equal(skel.sourceSlot, 'e', `${label}: credited to E (Requiem)`);
  assert.equal(skel.revived, false, `${label}: on its first life, as a Skeleton Ball's`);
  assert.equal(skel.noSkull, false);
  assert.equal(skel.sourceProjId, 0, `${label}: out of no shot`);
  assert.equal(play.skulls.length, 0, `${label}: no Skull Marker`);
}

function assertNoHandPayout(play: HandPlay, label: string): void {
  assert.equal(play.ends.length, 0, `${label}: no payout`);
  assert.equal(play.hop, undefined, `${label}: no hop`);
  assert.equal(play.lands.length, 0, `${label}: no Skeleton landing`);
  assert.equal(play.skeletons.length, 0, `${label}: no Skeleton`);
  assert.equal(play.skulls.length, 0, `${label}: no Skull Marker`);
  assert.equal(play.land.draws, 0, `${label}: no seeded draw as it lands`);
}

/**
 * 18. Requiem on his God's Knight teammate's God's Hand (2v2). Only its fall is hurried: its arms rise for
 * GODS_HAND_RAISE_SEC as ever, then its progress runs REQUIEM_SKELETON_SPEED_MULT times as fast, so it lands
 * GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC / REQUIEM_SKELETON_SPEED_MULT after the cast, on the first tick
 * its progress reaches its impact, the renderer's fall share reaching 1 on that very tick; it still lingers
 * GODS_HAND_LINGER_SEC, and God's Knight's cooldown (GODS_HAND_COOLDOWN_SEC, from the cast) runs tick for tick
 * as with Requiem OFF. An enemy AI reads it landing when it really does. Landing under
 * Requiem it pays out once a cast: on an enemy (one or both) 1 Skeleton for him knocked back off the hit as a
 * Skeleton Ball's (one draw), on nobody 1 Skull Marker off the enemy's back wall as a shattering Skeleton
 * Ball's (two draws); nothing with Requiem OFF, nor once Requiem (and its REQUIEM_QW_UNLOCK_SEC linger) has
 * ended before it lands, nor once he is down. Switched OFF as it falls, the linger hurries the rest and pays.
 * Switched ON mid-fall, it hurries the rest and pays. Its Requiem look follows the sim's record of it.
 */
function verifyRequiemGodsHand(): string {
  const M = REQUIEM_SKELETON_SPEED_MULT;
  const report: string[] = [];
  const on = playGodsHand({ requiem: true, under: 'one' });
  const off = playGodsHand({ requiem: false, under: 'one' });
  {
    const label = "God's Hand under Requiem";
    assertHandClock(on, M, label);
    assertHandClock(off, 1, "God's Hand, Requiem OFF");
    close(on.land.elapsed, GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC / M, `${label}: it lands GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC / ${M} after the cast`, DT);
    close(off.land.elapsed, GODS_HAND_TELEGRAPH_SEC, "God's Hand, Requiem OFF: it lands GODS_HAND_TELEGRAPH_SEC after the cast");
    assertHandRead(on, label);
    assertHandRead(off, "God's Hand, Requiem OFF");
    for (const t of off.ticks.filter((t) => t.read)) {
      assert.ok(t.read && t.read.impactAge === t.read.age && t.read.age === t.elapsed, 'Requiem OFF: the AI reads its age, exactly as ever');
    }
    assertCooldownFromCast(on, off, label);
    assert.ok(on.ticks.every((t) => t.boosted), `${label}: Requiem's look on it all along, through its linger`);
    assert.ok(off.ticks.every((t) => !t.boosted), "God's Hand, Requiem OFF: never Requiem's look");
    report.push(
      `God's Hand: lands ${on.landAt} vs ${off.landAt} ticks after the cast (raise as ever, fall x${M}), linger and cooldown (from the cast) unchanged, AI reads it to the tick`,
    );
  }

  // Under Requiem, landing on an enemy (or both): 1 Skeleton for him; whiffing: 1 Skull Marker
  {
    assert.equal(on.crushed, 1, "Under Requiem it crushed the Cat");
    assertHandHitSkeleton(on, "God's Hand landing on an enemy under Requiem");
    assert.equal(off.crushed, 1, 'Requiem OFF: it crushed the Cat too');
    assertNoHandPayout(off, "God's Hand, Requiem OFF");
    const both = playGodsHand({ requiem: true, under: 'both' });
    assert.equal(both.crushed, 2, 'Both enemies under it: both crushed');
    assertHandHitSkeleton(both, "God's Hand crushing both enemies under Requiem");
  }
  {
    const miss = playGodsHand({ requiem: true, under: 'nobody' });
    const label = "God's Hand whiffing under Requiem";
    assert.equal(miss.crushed, 0, `${label}: nobody under it`);
    assertHandClock(miss, M, label);
    assert.equal(miss.ends.length, 1, `${label}: one payout`);
    const paid = miss.ends[0];
    assert.equal(paid.outcome, 'skull', `${label}: a Skull Marker`);
    assert.equal(paid.team, miss.skelly.team, `${label}: his`);
    close(paid.x, miss.x, `${label}: where it struck (x)`);
    close(paid.z, miss.z, `${label}: where it struck (z)`);
    assert.equal(miss.hop, undefined, `${label}: no hop`);
    assert.equal(miss.lands.length, 0, `${label}: no Skeleton`);
    assert.equal(miss.skeletons.length, 0);
    assert.equal(miss.skulls.length, 1, `${label}: exactly one Skull Marker`);
    assert.equal(miss.land.draws, 2, `${label}: two seeded draws (its depth, then across), a back-wall shatter's`);
    const skull = miss.skulls[0];
    close(skull.launchX, paid.x, `${label}: it flies from where it struck (x)`);
    close(skull.launchZ, paid.z, `${label}: it flies from where it struck (z)`);
    assert.ok(skull.airSec > 0, `${label}: in the air first`);
    const depth = skull.z + ARENA_HALF_LENGTH;
    assert.ok(
      depth >= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN - 1e-9 && depth <= SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX + 1e-9,
      `${label}: ${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN}-${SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX} in from the enemy's back wall (${depth.toFixed(2)})`,
    );
    assert.ok(
      Math.abs(skull.x - paid.x) <= SKULL_BOUNCE_LATERAL_SPREAD + 2 * SKELETON_RADIUS + 1e-9 && Math.abs(skull.x) <= COURT_2V2.halfWidth,
      `${label}: scattered across, inside the court`,
    );
    assertNoHandPayout(playGodsHand({ requiem: false, under: 'nobody' }), "God's Hand whiffing, Requiem OFF");
    report.push(`under Requiem: 1 Skeleton off a hit (one or both crushed, 1 draw), 1 Skull Marker off a whiff (2 draws); none OFF`);
  }

  // Requiem switched off as it falls (its linger carrying it), its linger running out mid-fall, switched on
  // mid-fall, and Skelly Belly down mid-fall
  const mid = Math.round((GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC / (2 * M)) / DT);
  const linger = lingerSteps();
  const toggleAt = (sim: Sim, skelly: FighterState, at: number) => {
    if (at === mid) sim.toggleSkellyRequiem(skelly);
  };
  {
    // Switched off the tick before it lands: his linger (REQUIEM_QW_UNLOCK_SEC) hurries the rest, pays, and
    // outlasts its payout's hop
    const label = 'Requiem switched OFF as it falls (its linger)';
    const offAt = on.landAt - 1;
    const hopTicks = Math.ceil(SKELLY_NON_BACKWALL_BOUNCE_MAX / SKELLY_BALL_SPEED / DT);
    const play = playGodsHand({
      requiem: true,
      under: 'one',
      before: (sim, skelly, at) => {
        if (at === offAt) sim.toggleSkellyRequiem(skelly);
      },
    });
    assert.equal(play.skelly.skellyRequiem, false, `${label}: OFF`);
    assert.equal(play.landAt, on.landAt, `${label}: hurried all the way, his linger carrying it`);
    assertHandLanding(play, label);
    assertHandSteps(play, M, label);
    if (offAt + linger - 1 >= on.landAt + hopTicks) {
      assertHandHitSkeleton(play, label);
    } else {
      // A linger shorter than its hop: it pays, and the Skeleton fizzles in the air as the linger runs out
      assert.equal(play.ends.length, 1, `${label}: one payout`);
      assert.equal(play.skeletons.length, 0, `${label}: its hop fizzled as his linger ran out`);
    }
    assert.ok(play.ticks.every((t) => t.boosted), `${label}: Requiem's look on it all along`);
  }
  {
    // His linger running out at live tick `mid`: switched off LINGER ticks before (ahead of the cast if need be)
    const label = 'Requiem lingering out mid-fall';
    const offAt = mid - linger;
    const play = playGodsHand({
      requiem: true,
      under: 'one',
      setup: (sim, skelly) => {
        if (offAt >= 1) return;
        sim.toggleSkellyRequiem(skelly);
        stepTicks(sim, 1 - offAt);
      },
      before: (sim, skelly, at) => {
        if (offAt >= 1 && at === offAt) sim.toggleSkellyRequiem(skelly);
      },
    });
    assert.equal(play.skelly.skellyRequiem, false, `${label}: OFF`);
    assert.equal(play.skelly.skellyHandsLockTimer, 0, `${label}: his linger over`);
    assert.ok(play.landAt > on.landAt && play.landAt < off.landAt, `${label}: hurried up to then only (live tick ${play.landAt})`);
    assertHandLanding(play, label);
    assertHandSteps(play, M, label);
    assertNoHandPayout(play, label);
    assert.ok(play.ticks.every((t) => t.boosted === t.at < mid), `${label}: its Requiem look gone as the linger runs out`);
  }
  {
    const label = 'Requiem switched ON mid-fall';
    const play = playGodsHand({ requiem: false, under: 'one', before: toggleAt });
    assert.equal(play.skelly.skellyRequiem, true, `${label}: ON`);
    assert.ok(play.landAt > on.landAt && play.landAt < off.landAt, `${label}: the rest of its fall hurried (live tick ${play.landAt})`);
    assertHandLanding(play, label);
    assertHandSteps(play, M, label);
    assertHandHitSkeleton(play, label);
    assert.ok(play.ticks.every((t) => t.boosted === t.at >= mid), `${label}: its Requiem look from then on, through its linger`);
  }
  {
    const label = 'Skelly Belly knocked out mid-fall';
    const play = playGodsHand({
      requiem: true,
      under: 'one',
      before: (sim, skelly, at) => {
        if (at !== mid) return;
        skelly.hp = 1;
        ballAt(sim, sim.getFighterById(1), skelly.x + 0.8, skelly, 0);
      },
    });
    assert.ok(play.skelly.hp <= 0 && play.sim.isOut(play.skelly), `${label}: he is down`);
    assert.ok(play.landAt > on.landAt && play.landAt < off.landAt, `${label}: hurried while he stood (live tick ${play.landAt})`);
    assertHandLanding(play, label);
    assertNoHandPayout(play, label);
    assert.ok(play.ticks.filter((t) => t.at > mid).every((t) => !t.boosted), `${label}: its Requiem look gone with him`);
  }
  report.push(
    `switched OFF as it falls: its ${linger}-tick linger hurries the rest and pays; the linger running out or him down mid-fall: unhurried from then, nothing paid; switched ON mid-fall: the rest hurried, paid`,
  );
  return report.join('; ');
}

/**
 * 19. Requiem on his teammate's kit is seeded like the rest (a God's Hand payout draws as a Skeleton Ball's
 * does; a pop, a pop clock or a hurried fall draws nothing): two scripted 2v2s, his God's Knight teammate
 * throwing Sacred Swords and casting God's Hand, and his Cat teammate leaping (her Tangled Yarn), Requiem
 * switched on and off, replay bit-identical fresh and after a reset; a guest from a snapshot taken with a
 * hurried God's Hand mid-fall, a planted sword's pop clock part-run or a yarn patch's part-run stays
 * bit-identical with its host, state.rngState included.
 */
function verifyRequiemTeammateReplay(): string {
  const I = REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC;
  const STEPS = 900;
  const sway = (i: number, period: number, amp = 1): number => (Math.floor(i / period) % 2 === 0 ? amp : -amp);
  const report: string[] = [];
  for (const mate of ['gods_knight', 'cat'] as const) {
    const lineup: Lineup = ['skelly_belly', 'boar', mate, 'witch'];
    const label = mate === 'gods_knight' ? "Requiem on his God's Knight teammate" : 'Requiem on his Cat teammate';
    const script = (i: number): PlayerInput[] => [
      // (Skelly Belly switches Requiem on, then off again, every 420 steps)
      { ...IDLE, ult: requiemPressed(i % 420, 10, 380) },
      { ...IDLE, moveX: sway(i, 40) },
      mate === 'gods_knight'
        ? { ...IDLE, q: i % 37 === 3, ult: i % 113 === 40, moveX: sway(i, 70, 0.6) }
        : { ...IDLE, ult: i % 300 === 30, moveX: sway(i, 70, 0.6) },
      { ...IDLE, moveX: sway(i, 55, -1) },
    ];
    /** From the start of a match, the enemies toughened (nobody goes down to what lands on them) */
    const start = (sim: Sim): void => {
      sim.reset(lineup, 'playing', 'classic');
      sim.drainEvents();
      toughen(sim.getFighterById(1), sim.getFighterById(3));
    };
    const play = (sim: Sim) => {
      start(sim);
      const teammate = sim.getFighterById(2);
      const run: string[] = [];
      const seen = { swordPops: 0, patchPops: 0, hurried: 0, paid: 0 };
      for (let i = 0; i < STEPS; i++) {
        sim.stepWithInputs(script(i), DT);
        const events = sim.drainEvents();
        run.push(digestOf(sim, events));
        seen.paid += requiemEnds(events).length;
        for (const e of revivesOf(events)) {
          if (e.team !== 0) continue;
          if (e.spawner === 'sword') seen.swordPops += 1;
          if (e.spawner === 'yarn_patch') seen.patchPops += 1;
        }
        if (events.some((e) => e.type === 'gods_hand_impact' && e.team === 0)) {
          const hand = sim.skillEntities.findActiveByOwnerAndSkill(teammate.id, 'gods_hand', true);
          if (hand && godsHandLead(hand.data) > 0) seen.hurried += 1;
        }
      }
      return { run, seen, rng: sim.getState().rngState };
    };
    const fresh = play(new GameSimulation(lineup));
    const reused = new GameSimulation(['boar', 'witch']);
    reused.reset(['boar', 'witch'], 'playing', 'standard');
    stepTicks(reused, 300);
    const again = play(reused);
    if (mate === 'gods_knight') {
      assert.ok(fresh.seen.swordPops > 0, `${label}: planted swords popped Skeletons (${fresh.seen.swordPops})`);
      assert.ok(fresh.seen.hurried > 0, `${label}: hurried God's Hands landed (${fresh.seen.hurried})`);
      assert.ok(fresh.seen.paid > 0, `${label}: Requiem paid out (${fresh.seen.paid})`);
    } else {
      assert.ok(fresh.seen.patchPops > 0, `${label}: yarn patches popped Skeletons (${fresh.seen.patchPops})`);
    }
    assertSameRun(fresh.run, again.run, `${label}: fresh vs reset`);
    assert.equal(again.rng, fresh.rng, `${label}: the same rngState`);

    /** His one Requiem pop clock and the spawner it is bound to: all of it travels in a snapshot */
    const popClockOf = (sim: Sim) => {
      const skelly = sim.getFighterById(0);
      return [
        skelly.skellyRequiemPopTimer,
        skelly.skellyRequiemPopSide,
        skelly.skellyRequiemSpawner,
        skelly.skellyRequiemSpawnerId,
        skelly.skellyRequiemSpawnerX,
        skelly.skellyRequiemSpawnerZ,
        skelly.skellyRequiemSpawnerHalfWidth,
        skelly.skellyHandsLockTimer,
      ];
    };
    /** His pop clock part-run, bound to `kind` */
    const clockPartRun = (sim: Sim, kind: RequiemSpawnerKind): boolean => {
      const skelly = sim.getFighterById(0);
      return skelly.skellyRequiemSpawner === kind && skelly.skellyRequiemPopTimer < I - 1e-9;
    };
    /** A guest from a snapshot its host takes once `ready` holds, `clock` travelling with it, then 300 lockstep steps */
    const guestFrom = (what: string, ready: (sim: Sim) => boolean, clock: (sim: Sim) => unknown): void => {
      const host = new GameSimulation(lineup);
      start(host);
      let i = 0;
      for (; i < STEPS; i++) {
        host.stepWithInputs(script(i), DT);
        if (ready(host)) break;
      }
      assert.ok(i < STEPS, `${label}: snapshot taken with ${what}`);
      host.drainEvents();
      const guest = new GameSimulation(lineup);
      guest.reset(lineup, 'playing', 'classic');
      guest.applySnapshot(host.exportSnapshot());
      assert.equal(guest.getState().rngState, host.getState().rngState, `${label}, ${what}: rng travels`);
      assert.deepEqual(clock(guest), clock(host), `${label}, ${what}: its clock travels`);
      const hostRun: string[] = [];
      const guestRun: string[] = [];
      for (let k = 1; k <= 300; k++) {
        host.stepWithInputs(script(i + k), DT);
        guest.stepWithInputs(script(i + k), DT);
        hostRun.push(digestOf(host, host.drainEvents()));
        guestRun.push(digestOf(guest, guest.drainEvents()));
      }
      assertSameRun(guestRun, hostRun, `${label}: guest from a snapshot with ${what}`);
      assert.equal(guest.getState().rngState, host.getState().rngState, `${label}, ${what}: the same rngState after`);
    };
    if (mate === 'gods_knight') {
      const handOf = (sim: Sim) => sim.skillEntities.findActiveByOwnerAndSkill(2, 'gods_hand', true);
      guestFrom(
        "a hurried God's Hand mid-fall",
        (sim) => {
          const hand = handOf(sim);
          return hand?.state === 'startup' && godsHandLead(hand.data) > 0;
        },
        (sim) => {
          const hand = handOf(sim);
          return hand ? [hand.id, hand.state, hand.elapsed, hand.duration, { ...hand.data }] : null;
        },
      );
      guestFrom(
        "a planted sword's pop clock part-run",
        (sim) => clockPartRun(sim, 'sword'),
        (sim) => [
          popClockOf(sim),
          sim.getState().projectiles.map((p) => [p.id, p.isStuckSword ?? false, p.groundTimer ?? -1]),
        ],
      );
    } else {
      guestFrom(
        "a yarn patch's pop clock part-run",
        (sim) => {
          const cat = sim.getFighterById(2);
          // (not mid-leap: the latch on her apex throw is no part of a snapshot)
          return cat.jumpTimer <= 0 && clockPartRun(sim, 'yarn_patch');
        },
        (sim) => {
          const cat = sim.getFighterById(2);
          return [popClockOf(sim), cat.yarnPatchTimer, cat.yarnPatchX, cat.yarnPatchZ];
        },
      );
    }
    report.push(
      mate === 'gods_knight'
        ? `God's Knight teammate: ${STEPS}-step replay (${fresh.seen.swordPops} sword pops, ${fresh.seen.hurried} hurried hands, ${fresh.seen.paid} payouts) fresh = reset = mid-fall and planted-clock snapshot guests`
        : `Cat teammate: ${STEPS}-step replay (${fresh.seen.patchPops} patch pops) fresh = reset = part-run patch snapshot guest`,
    );
  }
  return report.join('; ');
}

/**
 * 20. Every Requiem speed-up reads REQUIEM_SKELETON_SPEED_MULT, whatever it is set to (`npm test` builds this
 * suite again with it overridden, scripts/verify-skill-entity.mjs, passing the value it set as `expected`):
 * his side's multiplier (GameSimulation.requiemShotMult, 1 for the other side and with Requiem OFF), his kit's
 * text, and Requiem ON / OFF twins of everything it hurries, each ON exactly REQUIEM_SKELETON_SPEED_MULT times
 * its OFF twin: a Skeleton's stride, his Skeleton Ball, his teammate's ball, Hellfire columns and Sacred Sword
 * in flight, and an enemy ball his teammate's Divine Aegis or Flick sends back; and God's Hand's fall, landing
 * GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC / REQUIEM_SKELETON_SPEED_MULT after the cast, its raise, linger
 * and cooldown as ever.
 */
export function verifyRequiemMultScaling(expected = REQUIEM_SKELETON_SPEED_MULT): string {
  const M = REQUIEM_SKELETON_SPEED_MULT;
  assert.equal(M, expected, `REQUIEM_SKELETON_SPEED_MULT is ${expected} in this build`);
  assert.ok(M > 1, `Requiem speeds things up (x${M})`);
  const speed = 8;
  const speedOf = (p: Projectile) => Math.hypot(p.vx, p.vz);

  // His side's multiplier, as every boost reads it (stays active during REQUIEM_QW_UNLOCK_SEC linger, then 1)
  {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'cat', 'demzo', 'boar']);
    assert.equal(sim.requiemShotMult(skelly.team), M, 'Requiem ON: his side REQUIEM_SKELETON_SPEED_MULT times as fast');
    assert.equal(sim.requiemShotMult(f[1].team), 1, 'never the other side');
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, false, 'Requiem toggled OFF');
    assert.equal(sim.requiemShotMult(skelly.team), M, 'Requiem Linger: still REQUIEM_SKELETON_SPEED_MULT while arms come down');
    stepTicks(sim, lingerSteps());
    assert.equal(sim.requiemShotMult(skelly.team), M, 'Requiem Linger: still active through final linger tick');
    stepTicks(sim, 1);
    assert.equal(sim.requiemShotMult(skelly.team), 1, 'Requiem OFF after linger: back to 1');
  }
  // His kit says it as it is
  const said = [...getWarriorDefinition('skelly_belly').ultimate.description.matchAll(/(\d+(?:\.\d+)?)x as fast/g)].map((m) => Number(m[1]));
  assert.ok(said.length >= 2, `His kit gives the speed-up for his skeletons and shots, and for God's Hand (${said.length})`);
  for (const v of said) assert.equal(v, Math.round(M * 100) / 100, `His kit says ${Math.round(M * 100) / 100}x as fast`);

  /** One thing Requiem hurries, measured in a twin with Requiem ON and one with it OFF (`own`: its own speed) */
  const twins = (label: string, measure: (requiem: boolean) => number[], own?: number): string => {
    const on = measure(true);
    const off = measure(false);
    assert.ok(off.length > 0 && on.length === off.length, `${label}: measured in both twins`);
    off.forEach((v, k) => {
      assert.ok(Math.abs(v) > 0, `${label}, Requiem OFF: it moves`);
      if (own !== undefined) close(Math.abs(v), own, `${label}, Requiem OFF: its own speed`);
      close(on[k], v * M, `${label}: ${M}x as fast with Requiem ON`);
    });
    return label;
  };
  /** Steps until `proj` flies for the other side (a parry or a Flick sent it back): its speed then */
  const sentBackSpeed = (sim: Sim, proj: Projectile): number => {
    const from = proj.ownerTeam;
    stepUntil(sim, 240, () => proj.ownerTeam !== from);
    assert.notEqual(proj.ownerTeam, from, 'It was sent back');
    return speedOf(proj);
  };
  const hurried = [
    twins(
      "a Skeleton's stride",
      (requiem) => {
        const { sim, f, skelly } = requiemRig(['skelly_belly', 'cat', 'demzo', 'boar'], requiem);
        toughen(f[1], f[3]);
        const had = new Set(skeletonsOf(sim, skelly.id).map((s) => s.id));
        scenarioPrivates(sim).spawnSkeleton(skelly.id, 0, 0, 'q', false, 0);
        const skel = skeletonsOf(sim, skelly.id).find((s) => !had.has(s.id));
        assert.ok(skel, 'A Skeleton of his on the court');
        stepTicks(sim, 2);
        const x0 = skel.x;
        const z0 = skel.z;
        stepTicks(sim, 1);
        assert.equal(sim.getState().hitstopTimer, 0, 'No hitstop in the way');
        return [Math.hypot(skel.x - x0, skel.z - z0)];
      },
      SKELETON_SPEED * DT,
    ),
    twins(
      'his Skeleton Ball',
      (requiem) => {
        const { sim, skelly } = requiemRig(['skelly_belly', 'cat', 'demzo', 'boar'], requiem);
        const ball = sim.spawnSkeletonBall(skelly);
        stepTicks(sim, 1);
        return [speedOf(ball)];
      },
      SKELLY_BALL_SPEED,
    ),
    twins(
      "his teammate's ball",
      (requiem) => {
        const { sim, f } = requiemRig(['skelly_belly', 'cat', 'demzo', 'boar'], requiem);
        const ball = sim.spawnStandardAttack(f[2]);
        stepTicks(sim, 1);
        return [speedOf(ball)];
      },
      STANDARD_ATTACK_SPEED,
    ),
    twins("his teammate's Hellfire columns", (requiem) => {
      const { sim, f } = requiemRig(['skelly_belly', 'boar', 'demzo', 'cat'], requiem);
      const demzo = f[2];
      demzo.ultCooldown = 0;
      stepTicks(sim, 1, { 2: CAST_E });
      const columns = hellfireOf(sim, demzo.team);
      assert.equal(columns.length, 3, "His teammate's Firestorm is out");
      stepTicks(sim, 1);
      return columns.map((c) => c.vz);
    }),
    twins(
      "his teammate's Sacred Sword",
      (requiem) => {
        const { sim, f } = requiemRig(['skelly_belly', 'cat', 'gods_knight', 'boar'], requiem);
        const [, cat, gk, boar] = f;
        gk.x = 1.25;
        cat.x = -3;
        boar.x = 3;
        const sword = throwSacredSword(sim, gk);
        stepTicks(sim, 1);
        return [sword.vz];
      },
      GK_SWORD_SPEED,
    ),
    twins(
      "an enemy ball his teammate's Divine Aegis parries",
      (requiem) => {
        const { sim, f } = requiemRig(['skelly_belly', 'cat', 'gods_knight', 'boar'], requiem);
        const [, cat, gk, boar] = f;
        gk.x = 2;
        cat.x = 2;
        boar.x = -4;
        sim.spawnDivineAegis(gk);
        return [sentBackSpeed(sim, ballAt(sim, cat, gk.x, gk, 3, speed))];
      },
      speed * GK_DEFLECT_SPEED_MULT,
    ),
    twins(
      "an enemy ball his teammate's Flick sends back",
      (requiem) => {
        const { sim, f } = requiemRig(['skelly_belly', 'cat', 'hentopius', 'witch'], requiem);
        const [, cat, hen, witch] = f;
        hen.x = 2;
        cat.x = 2;
        witch.x = -2;
        toughen(cat, witch);
        const ball = ballAt(sim, cat, 2, hen, FLICK_TUNING.offsetDistance + FLICK_TUNING.curveHalfThickness + 1.5, speed);
        stepTicks(sim, 1);
        sim.spawnFlick(hen);
        return [sentBackSpeed(sim, ball)];
      },
      speed * TENTACLE_DEFLECT_SPEED_MULT,
    ),
    twins(
      "his Sun teammate's Sunray steering",
      (requiem) => {
        const { sim, f } = requiemRig(['skelly_belly', 'cat', 'sun', 'boar'], requiem);
        const sun = f[2];
        sun.x = 0;
        sun.ultCooldown = 0;
        stepTicks(sim, 1, { 2: CAST_E });
        assert.ok(sun.sunrayTimer > 0, 'Sunray firing');
        const beforeX = sun.sunrayX;
        stepTicks(sim, 1, { 2: { ...IDLE, moveX: 1 } });
        return [sun.sunrayX - beforeX];
      },
      SUNRAY_STEER_SPEED * DT,
    ),
    twins(
      "an enemy Hellfire column his teammate's Divine Aegis parries",
      (requiem) => {
        const { sim, f } = requiemRig(['skelly_belly', 'demzo', 'gods_knight', 'cat'], requiem);
        const [, demzo, gk, cat] = f;
        gk.x = 0;
        demzo.x = 0;
        cat.x = -4;
        demzo.ultCooldown = 0;
        stepTicks(sim, 1, { 1: CAST_E });
        const cols = hellfireOf(sim, demzo.team);
        const col = cols[1];
        for (const c of cols) if (c !== col) sim.removeProjectile(c);
        sim.spawnDivineAegis(gk);
        const aegis = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis');
        assert.ok(aegis, 'Aegis raised');
        col.z = aegis.position.z - col.radius - 0.3;
        return [sentBackSpeed(sim, col)];
      },
      HELLFIRE_SPEED * GK_DEFLECT_SPEED_MULT,
    ),
  ];

  // God's Hand: its fall alone, landing GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC / REQUIEM_SKELETON_SPEED_MULT in
  const on = playGodsHand({ requiem: true, under: 'nobody' });
  const off = playGodsHand({ requiem: false, under: 'nobody' });
  const label = "God's Hand";
  assertHandClock(on, M, label);
  assertHandClock(off, 1, `${label}, Requiem OFF`);
  close(on.land.elapsed, GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC / M, `${label}: landing GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC / ${M} after the cast`, DT);
  close(off.land.elapsed, GODS_HAND_TELEGRAPH_SEC, `${label}, Requiem OFF: landing GODS_HAND_TELEGRAPH_SEC after the cast`);
  assertCooldownFromCast(on, off, label);
  return `x${M} (this build's REQUIEM_SKELETON_SPEED_MULT): his side only, his kit says so (${said.length}x); ON = ${M} x OFF for ${hurried.join(', ')}; God's Hand lands ${on.landAt} vs ${off.landAt} ticks after the cast (its raise, linger and cooldown as ever)`;
}

/**
 * 21. Every Requiem pop beat reads REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC, whatever it is set to (`npm test` builds
 * this suite again with it overridden, passing the value it set as `expected`): his side's planted attacks, a
 * Sacred Sword (15) and a Tangled Yarn Patch (16), pop on that beat, and his kit says so.
 */
export function verifyRequiemPopInterval(expected = REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC): string {
  const I = REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC;
  assert.equal(I, expected, `REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC is ${expected} in this build`);
  assert.ok(I > 0, 'A beat');
  const beat = `popping out a Skeleton every ${Math.round(I * 100) / 100}s while they lie there`;
  assert.ok(getWarriorDefinition('skelly_belly').ultimate.description.includes(beat), `His kit says "${beat}"`);
  return [verifyRequiemPlantedSword(), verifyRequiemYarnPatch(), verifyRequiemUniversalSpawner(), `his kit: "${beat}"`].join('; ');
}

/** `source` with its comments blanked out, line breaks kept (strings and template literals untouched) */
function blankComments(source: string): string {
  let out = '';
  let quote = '';
  for (let i = 0; i < source.length; ) {
    const c = source[i];
    if (quote) {
      const step = c === '\\' ? 2 : 1;
      out += source.slice(i, i + step);
      if (c === quote) quote = '';
      i += step;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      quote = c;
      out += c;
      i += 1;
      continue;
    }
    const next = source[i + 1];
    if (c === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      const to = end < 0 ? source.length : end + 2;
      out += source.slice(i, to).replace(/[^\n]/g, ' ');
      i = to;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/**
 * 22. No Requiem speed-up is written out as a number. REQUIEM_SKELETON_SPEED_MULT is set in one place, as a plain
 * number, in skelly_belly_skills.ts; in the engine (comments aside) no line about Requiem or God's Hand, no line
 * of a function named after either and nothing in God's Hand's clock (skills/godsHandTiming.ts) writes out its
 * value, nor the one it was first tuned to, as a literal (an integer one only as a factor: `* n`, `n *`, `/ n`).
 * A named tunable of something else may equal it, as may a Requiem duration (_SEC), but no other Requiem-named
 * constant. God's Hand's fall runs on his side's multiplier in the sim, and the renderer draws it on the sim's
 * own clock (godsHandProgressAge); no Requiem line of the suites writes the speed-up out either.
 */
function verifyRequiemMultAudit(): string {
  const root = process.cwd();
  const read = (file: string): string[] => blankComments(readFileSync(resolve(root, file), 'utf8')).split(/\r?\n/);
  const engine = (readdirSync(resolve(root, 'src/engine'), { recursive: true }) as string[])
    .map((file) => file.replace(/\\/g, '/'))
    .filter((file) => /\.tsx?$/.test(file));
  const CLOCK = 'skills/godsHandTiming.ts';
  const HOME = 'warriors/constants/skelly_belly_skills.ts';
  assert.ok(engine.includes('simulation.ts') && engine.includes(CLOCK) && engine.includes(HOME), 'Scanning the engine');
  const sources = new Map(engine.map((file) => [file, read(`src/engine/${file}`)]));
  const setAt = [...sources].flatMap(([file, lines]) =>
    lines.flatMap((line, i) => (/\bREQUIEM_SKELETON_SPEED_MULT\s*=(?!=)/.test(line) ? [{ file, i }] : [])),
  );
  assert.equal(setAt.length, 1, `REQUIEM_SKELETON_SPEED_MULT is set in one place (${setAt.map((s) => `${s.file}:${s.i + 1}`).join(', ')})`);
  assert.equal(setAt[0].file, HOME, 'in his own constants');
  const definition = /^\s*export const REQUIEM_SKELETON_SPEED_MULT = (\d+(?:\.\d+)?);\s*$/.exec(sources.get(HOME)?.[setAt[0].i] ?? '');
  assert.ok(definition, 'as a plain number');
  // (read off the file, not this build: npm test also runs builds with it overridden)
  const value = Number(definition[1]);
  const FIRST_TUNING = 3 / 2;
  const banned = [...new Set([value, FIRST_TUNING])];
  const literal = /(?<![\w.$])(?:\d+\.\d*|\.\d+|\d+)(?:e[+-]?\d+)?(?![\w.])/gi;
  /** The literals on a line that write out a banned speed-up (an integer one only as a factor) */
  const hardCoded = (line: string): string[] =>
    [...line.matchAll(literal)].flatMap((m) => {
      const v = Number(m[0]);
      if (!banned.includes(v)) return [];
      if (!Number.isInteger(v)) return [m[0]];
      const at = m.index ?? 0;
      const before = line.slice(0, at).trimEnd();
      const after = line.slice(at + m[0].length).trimStart();
      const factor = (/[*/]$/.test(before) && !before.endsWith('**')) || (after.startsWith('*') && !after.startsWith('**'));
      return factor ? [m[0]] : [];
    });
  const about = /requiem|gods_?hand/i;
  const declared = /^(\s*)(?:(?:export|default|public|private|protected|static|async|override|function)\s+)*(\w*(?:requiem|godshand)\w*)\s*(?:<[^>]*>)?\s*\(/i;
  const constant = /^\s*(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*=\s*-?[\d.]+(?:e[+-]?\d+)?\s*;\s*$/;
  /** His own definition, a tunable of something else, or a Requiem duration */
  const allowed = (line: string): boolean => {
    const name = constant.exec(line)?.[1];
    return name !== undefined && (name === 'REQUIEM_SKELETON_SPEED_MULT' || !name.includes('REQUIEM') || name.endsWith('_SEC'));
  };
  /** The lines in scope: about Requiem or God's Hand, in a function named after either, or God's Hand's clock */
  const scoped = (file: string, lines: readonly string[]): number[] => {
    const keep = new Set<number>();
    lines.forEach((line, i) => {
      if (file === CLOCK || about.test(line)) keep.add(i);
      const decl = declared.exec(line);
      if (!decl) return;
      // Its body: from the line its block opens on (none if its declaration ends first) to its own closing brace
      let open = -1;
      for (let k = i; k < Math.min(lines.length, i + 12); k++) {
        const code = lines[k].trim();
        if (code.endsWith('{')) {
          open = k;
          break;
        }
        if (code.endsWith(';') || code.endsWith('}')) break;
      }
      if (open < 0) return;
      for (let k = i; k < lines.length; k++) {
        keep.add(k);
        if (k > open && lines[k].startsWith(`${decl[1]}}`)) break;
      }
    });
    return [...keep].sort((a, b) => a - b);
  };
  let engineLines = 0;
  const found: string[] = [];
  for (const [file, lines] of sources) {
    for (const i of scoped(file, lines)) {
      engineLines += 1;
      if (allowed(lines[i])) continue;
      for (const lit of hardCoded(lines[i])) found.push(`src/engine/${file}:${i + 1}: ${lit} in "${lines[i].trim()}"`);
    }
  }
  assert.deepEqual(found, [], `A Requiem speed-up written out as a number in the engine:\n${found.join('\n')}`);

  // God's Hand's fall: hurried by his side's multiplier in the sim, drawn on the sim's own clock
  const pass1 = read('src/engine/skills/pass1Skills.ts').join('\n');
  assert.ok(/\badvanceGodsHandFall\([^;]*\brequiemShotMult\(/.test(pass1), "God's Hand's fall runs on his side's multiplier (pass1Skills.ts)");
  for (const file of ['src/scene/GodsHandLayer.tsx', 'src/scene/warriors/GodsKnightRig.tsx']) {
    const src = read(file).join('\n');
    assert.ok(
      /import\s*\{[^}]*\bgodsHandProgressAge\b[^}]*\}\s*from\s*'(?:\.\.\/)+engine\/skills\/godsHandTiming'/.test(src) &&
        /\bgodsHandProgressAge\(/.test(src),
      `${file} draws God's Hand on the sim's own clock (godsHandProgressAge)`,
    );
  }

  // Nor in the suites
  let suiteLines = 0;
  const inSuites: string[] = [];
  for (const file of ['scripts/verify-team-play.ts', 'scripts/verify-skill-entity.ts']) {
    read(file).forEach((line, i) => {
      if (!/requiem/i.test(line)) return;
      suiteLines += 1;
      for (const lit of hardCoded(line)) inSuites.push(`${file}:${i + 1}: ${lit} in "${line.trim()}"`);
    });
  }
  assert.deepEqual(inSuites, [], `A Requiem speed-up written out as a number in a suite:\n${inSuites.join('\n')}`);
  return `REQUIEM_SKELETON_SPEED_MULT set once (= ${value}); no literal ${banned.join(' / ')} speed-up in ${engineLines} Requiem / God's Hand engine lines of ${engine.length} files, nor on ${suiteLines} Requiem lines of the suites; the fall on his side's multiplier, drawn on godsHandProgressAge`;
}

/**
 * 23. Render: God's Hand under Requiem (godsHandRequiemVisuals.ts) wears the look on the sim's own record of it
 * (its fall's pace while it falls, its payout once it has landed) and on the hand's own clock, the shares
 * GodsHandLayer draws the fist with. Ghost skulls ride the fist down (round it and above it, streaming up off it
 * longer the faster it falls) and swirl in and around the beam (GODS_HAND_REQUIEM_SWIRL_IN..OUT of its radius,
 * within its height), all moving on the render clock; wisps trail the fist; a mist ring stands round the rune
 * (GODS_HAND_REQUIEM_MIST_REACH) with tiny skulls circling on it. As it lands an impact ring rolls out from the
 * rune to GODS_HAND_REQUIEM_RING_REACH times its reach over GODS_HAND_REQUIEM_RING_SEC, fading, the tiny skulls
 * carried out on it, the swirl bursting outward and the riders flung up; all of it is gone at the end of the
 * linger, and nothing shows at level 0. Less Animation holds it still with no wisps; an edge punch has no beam
 * column, its skulls streaming back the way it came. On a real hurried hand, no impact ring shows before it lands.
 */
function verifyGodsHandRequiemRender(): string {
  const M = REQUIEM_SKELETON_SPEED_MULT;
  const R = GODS_HAND_RADIUS;
  const H = GODS_HAND_BEAM_HEIGHT;
  const RIDERS = GODS_HAND_REQUIEM_RIDERS;
  const RING = GODS_HAND_REQUIEM_RING_SEC;
  const LINGER = GODS_HAND_LINGER_SEC;
  const report: string[] = [];

  // Its look follows the sim's record of it
  const reads = (state: string, data: Record<string, number | boolean>) => godsHandRequiemBoosted({ state, data });
  assert.equal(reads('startup', {}), false, 'A hand nothing ever hurried: no look');
  assert.equal(reads('startup', { pace: M, lead: DT }), true, 'Falling under Requiem: the look');
  assert.equal(reads('startup', { pace: 1, lead: DT }), false, 'Requiem ended mid-fall (its pace back to 1): the look dissolves');
  assert.equal(reads('fading', { pace: M, lead: DT, requiemPaid: true }), true, 'Landed under Requiem (paid out): kept through its linger');
  assert.equal(reads('fading', { pace: M, lead: DT }), false, 'Landed with nothing paid: gone');

  /** A slam's frame at progress age `age`, its shares as GodsHandLayer takes them (the fist from near the beam's top) */
  const top = H - 0.5;
  const frame = (age: number, over: Partial<GodsHandRequiemFrame> = {}): GodsHandRequiemFrame => {
    const launch = Math.max(0, Math.min(1, (age - GODS_HAND_RAISE_SEC) / GODS_HAND_LAUNCH_SEC));
    const after = Math.max(0, age - GODS_HAND_TELEGRAPH_SEC);
    return {
      level: 1,
      slam: true,
      raise: Math.min(1, age / GODS_HAND_RAISE_SEC),
      launch,
      after,
      fade: 1 - Math.min(1, after / LINGER),
      fistX: 0,
      fistY: after > 0 ? 0.6 : top - (top - 0.6) * launch ** 3,
      reach: R,
      edge: 0,
      t: 0.8,
      phase: 1.7,
      lessAnim: false,
      ...over,
    };
  };
  /** `after` seconds into its linger */
  const landed = (after: number, over: Partial<GodsHandRequiemFrame> = {}): GodsHandRequiemFrame =>
    frame(GODS_HAND_TELEGRAPH_SEC, { after, fade: 1 - Math.min(1, after / LINGER), ...over });
  const skulls = (f: GodsHandRequiemFrame) => Array.from({ length: GODS_HAND_REQUIEM_SKULLS }, (_, k) => godsHandRequiemSkull(k, f));
  const wisps = (f: GodsHandRequiemFrame) => Array.from({ length: GODS_HAND_REQUIEM_WISPS }, (_, w) => godsHandRequiemWisp(w, f));
  const rims = (f: GodsHandRequiemFrame) => {
    const rings = godsHandRequiemRings(f);
    return Array.from({ length: GODS_HAND_REQUIEM_RIM_SKULLS }, (_, j) => godsHandRequiemRimSkull(j, f, rings));
  };
  const across = (s: { x: number; z: number }) => Math.hypot(s.x, s.z);
  const shown = (sprites: readonly { opacity: number }[]) => sprites.filter((s) => s.opacity > 0).length;
  type At = { x: number; y: number; z: number };
  const moved = (a: At, b: At) => a.x !== b.x || a.y !== b.y || a.z !== b.z;

  // Level 0 draws nothing
  const fallAge = GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC / 2;
  for (const f of [frame(fallAge, { level: 0 }), landed(RING / 2, { level: 0 })]) {
    assert.equal(shown([...skulls(f), ...wisps(f), ...rims(f)]), 0, 'Level 0: no ghost skull, wisp or tiny skull');
    const rings = godsHandRequiemRings(f);
    assert.ok(rings.mistOpacity === 0 && rings.shockOpacity === 0 && rings.column === 0, 'Level 0: no ring, no mist');
  }

  // Mid-fall: riders round the fist and above it, the swirl in and around the beam, all moving on the render clock
  const mid = frame(fallAge);
  {
    const all = skulls(mid);
    all.slice(0, RIDERS).forEach((s, k) => {
      assert.ok(s.opacity > 0, `Rider ${k}: shown`);
      assert.ok(s.y > mid.fistY, `Rider ${k}: streaming up off the fist`);
      const r = Math.hypot(s.x - mid.fistX, s.z);
      assert.ok(r >= 0.5 && r <= 1.5, `Rider ${k}: swirling round it (${r.toFixed(2)} out)`);
    });
    const swirl = all.slice(RIDERS);
    swirl.forEach((s, k) => {
      const share = across(s) / R;
      assert.ok(
        share >= GODS_HAND_REQUIEM_SWIRL_IN - 1e-9 && share <= GODS_HAND_REQUIEM_SWIRL_OUT + 1e-9,
        `Swirl skull ${k}: in and around the beam (${share.toFixed(2)} of its radius)`,
      );
      assert.ok(s.y >= -0.1 && s.y <= H + 0.1, `Swirl skull ${k}: within the beam's height (${s.y.toFixed(2)})`);
    });
    assert.ok(shown(swirl) >= swirl.length / 2, `Most of the swirl shows (${shown(swirl)}/${swirl.length})`);
    const trail = wisps(mid);
    trail.forEach((s, w) => assert.ok(s.opacity > 0 && s.y > mid.fistY, `Wisp ${w}: trailing up off the fist`));
    const later = frame(fallAge, { t: mid.t + 0.1 });
    skulls(later).forEach((s, k) => assert.ok(moved(s, all[k]), `Skull ${k}: moving on the render clock`));
    wisps(later).forEach((s, w) => assert.ok(moved(s, trail[w]), `Wisp ${w}: moving on the render clock`));
    // Streaming longer the faster it falls
    const early = frame(GODS_HAND_RAISE_SEC + 0.2 * GODS_HAND_LAUNCH_SEC);
    const late = frame(GODS_HAND_RAISE_SEC + 0.9 * GODS_HAND_LAUNCH_SEC);
    for (let k = 0; k < RIDERS; k++) {
      const lag = (f: GodsHandRequiemFrame) => godsHandRequiemSkull(k, f).y - f.fistY;
      assert.ok(lag(late) > lag(early), `Rider ${k}: streaming further up off it late in the fall`);
    }
    for (let w = 0; w < GODS_HAND_REQUIEM_WISPS; w++) {
      assert.ok(godsHandRequiemWisp(w, late).h > godsHandRequiemWisp(w, early).h, `Wisp ${w}: trailing longer late in the fall`);
    }
    report.push(`mid-fall: ${RIDERS} riders round and above the fist, ${shown(swirl)}/${swirl.length} swirl skulls in the beam, ${trail.length} wisps, all moving, trailing longer as it speeds up`);
  }

  // The mist ring round the rune and its tiny skulls; the impact ring once it lands
  {
    const rings = godsHandRequiemRings(mid);
    assert.ok(
      Math.abs(rings.mistRadius - GODS_HAND_REQUIEM_MIST_REACH * R) <= 0.05 * R,
      `The mist ring round the rune (${(rings.mistRadius / R).toFixed(2)} of its reach)`,
    );
    assert.ok(rings.mistOpacity > 0 && rings.column > 0, 'The mist ring shows, teal mist in the beam');
    assert.equal(rings.shockOpacity, 0, 'No impact ring before it lands');
    rims(mid).forEach((s, j) => {
      close(across(s), rings.mistRadius, `Tiny skull ${j}: circling on the mist ring`);
      assert.ok(s.opacity > 0, `Tiny skull ${j}: glowing`);
    });
    const ring = (after: number) => godsHandRequiemRings(landed(after));
    const first = ring(1e-4);
    assert.ok(first.shockOpacity > 0, 'As it lands an impact ring rolls out');
    close(first.shockRadius, R, 'from the rune', 0.01 * R);
    const half = ring(RING / 2);
    assert.ok(half.shockRadius > first.shockRadius && half.shockOpacity < first.shockOpacity, 'growing as it fades');
    const out = landed(RING / 2);
    const outRings = godsHandRequiemRings(out);
    rims(out).forEach((s, j) => {
      close(across(s), outRings.shockRadius, `Tiny skull ${j}: carried out on the impact ring`);
      close(s.opacity, outRings.shockOpacity, `Tiny skull ${j}: fading with it`);
    });
    const done = ring(RING);
    close(done.shockRadius, GODS_HAND_REQUIEM_RING_REACH * R, 'out to GODS_HAND_REQUIEM_RING_REACH times its reach by GODS_HAND_REQUIEM_RING_SEC');
    close(done.shockOpacity, 0, 'and faded out');
    assert.ok(RING <= LINGER, 'within the linger');
    report.push(`mist ring with ${GODS_HAND_REQUIEM_RIM_SKULLS} tiny skulls; the impact ring rolling ${GODS_HAND_REQUIEM_RING_REACH}x out over ${RING}s, fading, carrying them`);
  }

  // Landing: the swirl bursts outward, the riders flung up, the wisps unfurled; all of it gone at the end of the linger
  {
    const meanOut = (f: GodsHandRequiemFrame) => skulls(f).slice(RIDERS).reduce((sum, s) => sum + across(s), 0) / (GODS_HAND_REQUIEM_SKULLS - RIDERS);
    const burst = landed(LINGER / 2);
    assert.ok(meanOut(burst) > meanOut(mid), 'The swirl bursts outward as it lands');
    for (let k = 0; k < RIDERS; k++) {
      assert.ok(godsHandRequiemSkull(k, burst).y > godsHandRequiemSkull(k, landed(0)).y, `Rider ${k}: flung up as it lands`);
    }
    wisps(burst).forEach((s, w) => assert.ok(s.opacity > 0 && across(s) > R, `Wisp ${w}: unfurled over the turf round the rune`));
    const end = landed(LINGER);
    assert.equal(shown([...skulls(end), ...wisps(end), ...rims(end)]), 0, 'Gone at the end of the linger: no skull, wisp or tiny skull');
    const endRings = godsHandRequiemRings(end);
    assert.ok(endRings.mistOpacity === 0 && endRings.shockOpacity === 0 && endRings.column === 0, 'nor any ring or mist');
  }

  // Less Animation holds it still, with no wisps (the riders still ride the fist down); an edge punch has no column
  {
    const still = (t: number) => frame(fallAge, { lessAnim: true, t });
    assert.deepEqual(skulls(still(0.3)), skulls(still(1.9)), 'Less Animation: the ghost skulls hold still on the render clock');
    assert.deepEqual(rims(still(0.3)), rims(still(1.9)), 'and the tiny skulls');
    assert.deepEqual(godsHandRequiemRings(still(0.3)), godsHandRequiemRings(still(1.9)), 'and the rings');
    assert.equal(shown(wisps(still(0.3))), 0, 'no wisps');
    skulls(still(0.3))
      .slice(0, RIDERS)
      .forEach((s, k) => assert.ok(s.opacity > 0 && s.y > mid.fistY, `Rider ${k}: still riding the fist down`));
    for (const edge of [-1, 1] as const) {
      const punch = frame(fallAge, { slam: false, edge, reach: GODS_HAND_PUNCH_HALF_WIDTH, fistX: -edge * 2, fistY: 0.95 });
      assert.equal(godsHandRequiemRings(punch).column, 0, 'An edge punch has no beam column');
      for (let k = 0; k < RIDERS; k++) {
        const s = godsHandRequiemSkull(k, punch);
        assert.ok(s.opacity > 0 && (s.x - punch.fistX) * edge > 0, `Punch rider ${k}: streaming back the way it came`);
      }
    }
  }

  // On a real hurried hand, the sim's own clock: no impact ring while it falls, rolling out once it has landed
  {
    const play = playGodsHand({ requiem: true, under: 'nobody' });
    for (const t of play.ticks.filter((t) => t.at < play.landAt)) {
      assert.equal(godsHandRequiemRings(frame(t.age)).shockOpacity, 0, `No impact ring while it falls (live tick ${t.at})`);
    }
    close(frame(play.land.age).launch, 1, 'The fist drawn down on the impact tick', 1e-5);
    const next = play.ticks.find((t) => t.at === play.landAt + 1);
    assert.ok(next && godsHandRequiemRings(frame(next.age)).shockOpacity > 0, 'The impact ring rolling out once it has landed');
    assert.ok(play.ticks.every((t) => t.boosted), 'Wearing the look from the cast through its linger');
    report.push(`on the sim's clock: landing on live tick ${play.landAt}, no ring before`);
  }
  return `God's Hand's Requiem look: ${report.join('; ')}`;
}

/**
 * 24. Universal Requiem 1-Spawner Rule (dynamic closest-to-base swapping + hard cap of 1):
 * eligible allied spawners on the court (Bone Wall, planted Sacred Sword, Tangled Yarn Patch, active
 * Sunray beam tip, and Winion) share one countdown (skellyRequiemPopTimer) and one alternating left/right
 * parity (skellyRequiemPopSide). Only the spawner closest to the enemy's baseline actively ticks and
 * spawns 1 Skeleton per REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC. Moving/adding a closer spawner or expiring
 * the closest one immediately swaps the active spawn point while preserving accumulated timer progress
 * (never resetting to 0 or double-spawning, no Skull Marker on expiry, deterministic tie-breaking, and
 * zero rngState draws).
 */
export function verifyRequiemUniversalSpawner(): string {
  const I = REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC;
  const report: string[] = [];

  // (a) Allied Winion alone is an eligible Requiem spawner (even Winions!)
  {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'witch', 'cat']);
    const [, boar, witch, cat] = f;
    witch.x = 1.5;
    boar.x = -3.5;
    cat.x = -4.2;
    toughen(boar, cat);
    assert.ok(sim.summonWinion(witch), 'Witch summons a Winion');
    const w = sim.getState().winions.find((x) => x.active && ownerSlotOf(x) === witch.id)!;
    w.attackTimer = 999;
    sim.getState().projectiles.length = 0;
    const rngBefore = sim.getState().rngState;
    const pops = popsOver(sim, skelly, popDue(2));
    assert.equal(pops.length, 2, 'Winion pops 2 Skeletons over 2 intervals');
    assertPopBeat(pops, { x: w.x, z: w.z, halfWidth: w.radius }, skelly, 'Allied Winion spawner');
    assertPopsFrom(pops, 'winion', w.id, 'Allied Winion spawner');
    assert.equal(sim.getState().rngState, rngBefore, 'Winion spawner pops draw 0 rng');
    // Killing the Winion stops spawns cleanly with no Skull Marker
    const skullsBefore = skullsOf(sim, skelly.id).length;
    w.active = false;
    w.hp = 0;
    assert.equal(popsOver(sim, skelly, popDue(1) + 5).length, 0, 'Dead Winion stops spawning');
    assert.equal(skelly.skellyRequiemSpawner, null, 'Spawner unbound after Winion dies');
    assert.equal(skullsOf(sim, skelly.id).length, skullsBefore, 'No Skull Marker when Winion expires/dies');
    report.push(`Winion spawner: 2 pops on ${I}s beat, 0 rng, clean stop`);
  }

  // (b) Dynamic closest-to-base swap + timer preservation + fallback on expiry (Bone Wall <-> Winion <-> Sunray)
  {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'witch', 'cat']);
    const [, boar, witch, cat] = f;
    skelly.x = -2.0;
    witch.x = 2.0;
    boar.x = -4.5;
    cat.x = 4.5;
    toughen(boar, cat);
    // Step 1: Bone Wall stands at z = +1 (Team A enemy baseline is P2_BASELINE_Z = -6.2)
    sim.toggleSkellyRequiem(skelly); // OFF briefly to summon Bone Wall
    skelly.skellyHandsLockTimer = 0;
    skelly.ultCooldown = 0;
    assert.ok(sim.summonBoneWall(skelly), 'Bone Wall raised');
    const wall = sim.getState().boneWalls.find((bw) => bw.active && ownerSlotOf(bw) === skelly.id)!;
    wall.maxDuration = 999;
    sim.toggleSkellyRequiem(skelly); // Back ON
    const rngStart = sim.getState().rngState;
    const part = Math.max(2, Math.floor(popDue(1) / 2));
    assert.equal(popsOver(sim, skelly, part).length, 0, 'Partway through first beat: no pop yet');
    assert.equal(skelly.skellyRequiemSpawner, 'bone_wall', 'Bone Wall bound initially');
    assertPopClock(skelly, part, 'Bone Wall accumulated timer progress');

    // Step 2: Closer Winion appears ahead of Bone Wall (z = -2.5 vs wall z = +1) -> swaps immediately!
    assert.ok(sim.summonWinion(witch), 'Witch summons closer Winion');
    const winion = sim.getState().winions.find((w) => w.active && ownerSlotOf(w) === witch.id)!;
    winion.z = -2.5;
    winion.x = 1.2;
    winion.attackTimer = 999;
    sim.getState().projectiles.length = 0;
    // Exactly remaining ticks finish the beat at the Winion's position (no timer reset, no double-spawn)
    const swapPop = popsOver(sim, skelly, nextPopIn(part));
    assert.equal(skelly.skellyRequiemSpawner, 'winion', 'Swapped immediately to closer Winion');
    assert.equal(skelly.skellyRequiemSpawnerId, winion.id, 'Bound to the closer Winion id');
    assert.equal(swapPop.length, 1, 'Exactly 1 pop on carried beat (no double-spawn on swap)');
    assertPopBeat(swapPop, { x: winion.x, z: winion.z, halfWidth: winion.radius }, skelly, 'Swapped Winion', part);
    assertPopsFrom(swapPop, 'winion', winion.id, 'Swapped Winion');

    // Step 3: Run partway into second beat, then expire the closer Winion -> immediate fallback to Bone Wall!
    const head1 = popDue(1);
    const part2 = Math.max(2, Math.floor(popDue(1) / 3));
    assert.equal(popsOver(sim, skelly, part2).length, 0, 'Partway into second beat on Winion');
    const skullsBeforeDrop = skullsOf(sim, skelly.id).length;
    winion.active = false;
    winion.hp = 0;
    const fallbackPop = popsOver(sim, skelly, nextPopIn(head1 + part2));
    assert.equal(skelly.skellyRequiemSpawner, 'bone_wall', 'Fell back immediately to Bone Wall');
    assert.equal(skelly.skellyRequiemSpawnerId, wall.id, 'Bound back to Bone Wall id');
    assert.equal(fallbackPop.length, 1, 'Exactly 1 pop on carried beat after fallback');
    assertPopBeat(fallbackPop, { x: wall.x, z: wall.z, halfWidth: wall.halfWidth }, skelly, 'Fallback Bone Wall', head1 + part2);
    assertPopsFrom(fallbackPop, 'bone_wall', wall.id, 'Fallback Bone Wall');
    assert.equal(skullsOf(sim, skelly.id).length, skullsBeforeDrop, 'Expiring spawner leaves no Skull Marker');
    assert.equal(sim.getState().rngState, rngStart, 'Dynamic swap & fallback draw 0 rng');
    report.push('dynamic swap Bone Wall -> closer Winion -> fallback Bone Wall preserves timer & parity');
  }

  // (c) Hard cap of 1 active spawner across Bone Wall + planted Sacred Sword, Yarn Patch, and Sunray tip + deterministic tie-break
  {
    // Bone Wall (z = +1) vs planted Sacred Sword (z = -6.5 -> clamped to -6.2) -> only Sacred Sword pops (1 per interval!)
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'gods_knight', 'cat']);
    const [, boar, gk, cat] = f;
    skelly.x = -2.0;
    gk.x = 1.5;
    boar.x = -4.5;
    cat.x = -3.0;
    toughen(boar, cat);
    sim.toggleSkellyRequiem(skelly);
    skelly.skellyHandsLockTimer = 0;
    skelly.ultCooldown = 0;
    assert.ok(sim.summonBoneWall(skelly), 'Bone Wall raised');
    const wall = sim.getState().boneWalls.find((bw) => bw.active && ownerSlotOf(bw) === skelly.id)!;
    wall.maxDuration = 999;
    const sword = throwSacredSword(sim, gk);
    sword.groundTimer = 999;
    flySword(sim, sword, skelly);
    sim.toggleSkellyRequiem(skelly);
    const pops = popsOver(sim, skelly, popDue(2));
    assert.equal(pops.length, 2, 'Universal 1-spawner cap: only 2 pops across 2 intervals with Bone Wall + Sacred Sword both up');
    assertPopsFrom(pops, 'sword', sword.id, 'Closest spawner (planted Sacred Sword) wins over Bone Wall');
    // A pop can leave the simulation in hitstop. Requiem rebinds on the next live tick.
    wall.z = sim.getCourt().p2BaselineZ;
    liveTick(sim);
    assert.equal(skelly.skellyRequiemSpawner, 'bone_wall', 'Deterministic tie-break: equal distance picks bone_wall over sword');
    assert.equal(skelly.skellyRequiemSpawnerId, wall.id);
    // Give the second wall the lower id so keeping the previous binding would fail.
    const wall2 = sim.getState().boneWalls.find((bw) => !bw.active && bw.ownerTeam === skelly.team)!;
    wall2.active = true;
    wall2.wallBroken = false;
    wall2.id = wall.id + 1;
    wall.id = wall2.id + 1;
    wall2.ownerSlot = skelly.id;
    wall2.x = 2.0;
    wall2.z = wall.z;
    wall2.halfWidth = BONE_WALL_HALF_WIDTH;
    wall2.halfDepth = BONE_WALL_HALF_DEPTH;
    wall2.hitsLeft = BONE_WALL_MAX_HITS;
    wall2.maxHits = BONE_WALL_MAX_HITS;
    wall2.maxDuration = 999;
    liveTick(sim);
    assert.equal(skelly.skellyRequiemSpawner, 'bone_wall');
    assert.equal(skelly.skellyRequiemSpawnerId, wall2.id, 'Deterministic tie-break: equal kind & z picks lowest entity id');
    report.push('1-spawner cap across Bone Wall + Sword + deterministic tie-break');
  }

  // (d) Bone Wall + Cat Yarn Patch + Sunray tip: closest wins, hard cap of 1
  {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'cat', 'witch']);
    const [, boar, cat, witch] = f;
    skelly.x = -2.5;
    boar.x = 1.5;
    cat.x = 1.5;
    witch.x = -4.5;
    toughen(boar, witch);
    sim.toggleSkellyRequiem(skelly);
    skelly.skellyHandsLockTimer = 0;
    skelly.ultCooldown = 0;
    assert.ok(sim.summonBoneWall(skelly), 'Bone Wall raised');
    const wall = sim.getState().boneWalls.find((bw) => bw.active && ownerSlotOf(bw) === skelly.id)!;
    wall.maxDuration = 999;
    scenarioPrivates(sim).throwCatYarnLob(cat);
    stepUntil(sim, 60, () => cat.yarnPatchTimer > 0);
    cat.yarnPatchTimer = 999;
    boar.x = -4.5;
    sim.toggleSkellyRequiem(skelly);
    const pops = popsOver(sim, skelly, popDue(2));
    assert.equal(pops.length, 2, 'Universal 1-spawner cap: only 2 pops across 2 intervals with Bone Wall + Yarn Patch');
    assertPopsFrom(pops, 'yarn_patch', cat.id, 'Closer Yarn Patch wins over Bone Wall');
  }
  {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'sun', 'witch']);
    const [, boar, sun, witch] = f;
    skelly.x = -3.0;
    sun.x = 2.0;
    boar.x = -4.5;
    witch.x = -4.0;
    toughen(boar, witch);
    sim.toggleSkellyRequiem(skelly);
    skelly.skellyHandsLockTimer = 0;
    skelly.ultCooldown = 0;
    assert.ok(sim.summonBoneWall(skelly), 'Bone Wall raised');
    const wall = sim.getState().boneWalls.find((bw) => bw.active && ownerSlotOf(bw) === skelly.id)!;
    wall.maxDuration = 999;
    sun.ultCooldown = 0;
    stepTicks(sim, 1, { 2: CAST_E });
    sim.toggleSkellyRequiem(skelly);
    const pops = popsOver(sim, skelly, popDue(2));
    assert.equal(pops.length, 2, 'Universal 1-spawner cap: only 2 pops across 2 intervals with Bone Wall + Sunray tip');
    assertPopsFrom(pops, 'sunray', sun.id, 'Closer Sunray beam tip wins over Bone Wall');
    report.push('1-spawner cap across Bone Wall + Yarn Patch + Sunray tip');
  }

  return `Universal 1-spawner: ${report.join('; ')}`;
}

/**
 * 25. Sunray + Requiem synergy (gameplay + visuals), Requiem Linger (REQUIEM_QW_UNLOCK_SEC),
 * and smooth toggle-off fade-out across all Requiem instances (skeletons, spawner marker/ghost,
 * Sunray spectral overlay, and fizzled Requiem payout hops).
 */
export function verifyRequiemSunrayAndLingerFade(): string {
  const M = REQUIEM_SKELETON_SPEED_MULT;
  const LINGER = lingerSteps();
  const report: string[] = [];

  // (a) Sunray + Requiem gameplay: steering scales dynamically by REQUIEM_SKELETON_SPEED_MULT;
  // damage per tick, channel duration, and cooldown are unchanged; beam tip spawns clamped skeletons
  {
    const runSunray = (requiem: boolean) => {
      const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'sun', 'cat'], requiem);
      const [, boar, sun, cat] = f;
      skelly.x = -4.0;
      sun.x = 0;
      boar.x = 0;
      boar.hideState = 'off';
      boar.hideArmor = 0;
      cat.x = -4.5;
      toughen(boar, cat);
      sun.ultCooldown = 0;
      stepTicks(sim, 1, { 2: CAST_E });
      assert.ok(sun.sunrayTimer > 0, 'Sunray started');
      // Steer right for 1 tick (check steering delta), then return to boar to measure Sunray damage ticks & full duration
      const xBefore = sun.sunrayX;
      stepTicks(sim, 1, { 2: { ...IDLE, moveX: 1 } });
      const steerDelta = sun.sunrayX - xBefore;
      sun.sunrayX = boar.x;
      let fireTicks = 2;
      const sunrayDmgs: number[] = [];
      const pops: RequiemPop[] = [];
      for (let guard = 0; guard < 400 && sun.sunrayTimer > 0; guard++) {
        const tick = sim.getState().tick;
        const step = stepTicks(sim, 1);
        if (sim.getState().tick === tick) continue;
        fireTicks += 1;
        for (const e of step) {
          if (e.type === 'hit' && e.damageType === 'lingering' && e.target === boar.team) {
            sunrayDmgs.push(e.damage);
          }
        }
        for (const e of revivesOf(step)) {
          if (e.spawner === 'sunray') {
            const skel = skeletonsOf(sim, skelly.id)[0];
            pops.push({ at: fireTicks, x: e.x, z: e.z, spawner: e.spawner, spawnerId: e.spawnerId, draws: 0, skel, pool: 0 });
          }
        }
      }
      assert.equal(sun.sunrayTimer, 0, 'Sunray finished');
      return { steerDelta, fireTicks, sunrayDmgs, cooldown: sun.ultCooldown, pops };
    };
    const on = runSunray(true);
    const off = runSunray(false);
    close(off.steerDelta, SUNRAY_STEER_SPEED * DT, 'Sunray OFF: base steering speed');
    close(on.steerDelta, off.steerDelta * M, `Sunray ON: steering speed scales dynamically by ${M}x`);
    assert.equal(on.fireTicks, off.fireTicks, 'Sunray channel duration unchanged under Requiem');
    close(on.fireTicks * DT, SUNRAY_DURATION_SEC, 'Sunray duration equals SUNRAY_DURATION_SEC', DT + 1e-9);
    close(on.cooldown, SUNRAY_COOLDOWN_SEC, 'Sunray cooldown equals SUNRAY_COOLDOWN_SEC', DT + 1e-9);
    close(off.cooldown, SUNRAY_COOLDOWN_SEC, 'Sunray OFF cooldown equals SUNRAY_COOLDOWN_SEC', DT + 1e-9);
    assert.deepEqual(on.sunrayDmgs, off.sunrayDmgs, 'Sunray damage per tick & tick count unchanged under Requiem');
    assert.ok(on.sunrayDmgs.length > 0 && on.sunrayDmgs[0] === sunrayTickDamage(0), 'Sunray ticks match sunrayTickDamage');
    assert.ok(on.pops.length >= Math.floor(SUNRAY_DURATION_SEC / REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC) - 1, `Sunray tip popped skeletons (${on.pops.length})`);
    assert.equal(off.pops.length, 0, 'Sunray OFF: 0 beam-tip spawns');

    // Beam tip steered to side wall: spawns clamped inside court walls & baselines; KO stops spawns immediately
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'sun', 'cat']);
    const [, boar, sun, cat] = f;
    skelly.x = -4.0;
    sun.x = COURT_2V2.playerMaxX;
    boar.x = -4.5;
    cat.x = -3.5;
    toughen(boar, cat);
    sun.ultCooldown = 0;
    stepTicks(sim, 1, { 2: CAST_E });
    sun.sunrayX = COURT_2V2.playerMaxX;
    const beam = fighterSunrayBeam(sun, undefined, COURT_2V2.halfWidth);
    const tipX = beam.startX + beam.dirX * beam.length;
    const tipZ = beam.startZ + beam.dirZ * beam.length;
    const clampedPops = popsOver(sim, skelly, popDue(2));
    assert.equal(clampedPops.length, 2, 'Clamped Sunray beam tip pops 2 skeletons');
    for (const p of clampedPops) {
      assert.ok(Math.abs(p.x) <= COURT_2V2.halfWidth - SKELETON_RADIUS + 1e-9, 'Beam tip spawn clamped inside side walls');
      assert.ok(p.z >= P2_BASELINE_Z - 1e-9 && p.z <= P1_BASELINE_Z + 1e-9, 'Beam tip spawn clamped inside baselines');
      assert.equal(p.spawner, 'sunray');
      assert.equal(p.spawnerId, sun.id);
    }
    assertPopBeat(clampedPops, { x: tipX, z: tipZ, halfWidth: SUNRAY_HALF_WIDTH }, skelly, 'Clamped Sunray tip', 1);
    // KO Skelly Belly -> beam-tip spawns stop immediately
    skelly.hp = 1;
    ballAt(sim, boar, skelly.x, skelly, 0.2);
    stepUntil(sim, 30, () => skelly.hp <= 0);
    assert.equal(skelly.hp, 0, 'Skelly Belly KO');
    assert.equal(skelly.skellyRequiemSpawner, null, 'KO unbinds spawner at once');
    assert.equal(popsOver(sim, skelly, popDue(1) + 5).length, 0, 'KO Skelly Belly: 0 beam-tip spawns');
    report.push(`Sunray+Requiem: steer x${M}, duration/CD/ticks unchanged, clamped beam-tip spawns, KO stops`);
  }

  // (b) Requiem Linger (REQUIEM_QW_UNLOCK_SEC): ALL effects persist during linger and stop cleanly after
  {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'sun', 'cat']);
    const [, boar, sun, cat] = f;
    skelly.x = -3.5;
    sun.x = 1.5;
    boar.x = -4.5;
    cat.x = -3.0;
    toughen(boar, cat);
    // Setup: 1 ready skull, 1 skeleton, 1 active Sunray, 1 allied shot in flight
    const skull = sim.getState().skulls.find((s) => !s.active && s.ownerTeam === skelly.team)!;
    skull.active = true;
    skull.id = 9001;
    skull.ownerSlot = skelly.id;
    skull.x = 0;
    skull.z = 2.0;
    skull.state = 'skull';
    skull.transitionTimer = 0;
    skull.airTimer = 0;
    skull.airSec = 0;
    skull.lifeTimer = 10;
    // Put revive timer & spawner timer so BOTH trigger mid-linger!
    skelly.skellyReviveTimer = Math.min(REQUIEM_REVIVE_INTERVAL_SEC, REQUIEM_QW_UNLOCK_SEC * 0.5);
    skelly.skellyRequiemPopTimer = Math.min(REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC, REQUIEM_QW_UNLOCK_SEC * 0.6);
    scenarioPrivates(sim).spawnSkeleton(skelly.id, 0, 2.5, 'q', false, 0);
    const runner = skeletonsOf(sim, skelly.id)[0];
    sun.ultCooldown = 0;
    stepTicks(sim, 1, { 2: CAST_E });
    const orb = sim.spawnStandardAttack(sun);
    // Toggle Requiem OFF -> enters REQUIEM_QW_UNLOCK_SEC linger!
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, false, 'Requiem toggled OFF');
    close(skelly.skellyHandsLockTimer, REQUIEM_QW_UNLOCK_SEC, 'Linger matches REQUIEM_QW_UNLOCK_SEC');
    assert.equal(requiemInEffect(skelly), true, 'requiemInEffect true during linger');

    // Measure first linger tick: skeleton speed, shot speed, Sunray steer all boosted!
    const skelX0 = runner.x;
    const skelZ0 = runner.z;
    const sunX0 = sun.sunrayX;
    const orbZ0 = orb.z;
    stepTicks(sim, 1, { 2: { ...IDLE, moveX: 1 } });
    close(Math.hypot(runner.x - skelX0, runner.z - skelZ0), SKELETON_SPEED * M * DT, 'Linger: skeleton speed stays boosted');
    close(Math.abs(orb.z - orbZ0), STANDARD_ATTACK_SPEED * M * DT, 'Linger: shot speed stays boosted');
    close(sun.sunrayX - sunX0, SUNRAY_STEER_SPEED * M * DT, 'Linger: Sunray steering stays boosted');

    // Finish remaining live linger ticks (ignoring any hitstop freeze from orb2's impact):
    // both skull revive AND spawner pop happen during linger, plus termination payout!
    const orb2 = ballAt(sim, sun, boar.x, boar, 0.5, STANDARD_ATTACK_SPEED);
    let revivedInLinger = 0;
    let poppedInLinger = 0;
    let paidInLinger = 0;
    let liveLingerTicks = 1; // 1st linger tick stepped above
    // The first orb is kept in flight: over a long linger it would reach the back wall and pay its own end too
    const orbHoldZ = orb.z;
    for (let guard = 0; guard < LINGER + 30 && liveLingerTicks < LINGER; guard++) {
      orb.z = orbHoldZ;
      const tickBefore = sim.getState().tick;
      const step = stepTicks(sim, 1);
      if (sim.getState().tick !== tickBefore) liveLingerTicks += 1;
      for (const e of revivesOf(step)) {
        if (e.team === skelly.team) {
          if (e.spawner) poppedInLinger += 1;
          else revivedInLinger += 1;
        }
      }
      paidInLinger += requiemEnds(step).filter((e) => e.team === skelly.team).length;
    }
    assert.equal(liveLingerTicks, LINGER, 'Stepped all live linger ticks');
    assert.ok(skelly.skellyHandsLockTimer > 0, 'Still lingering on last live linger tick');
    assert.equal(revivedInLinger, 1, 'Linger: Skull Marker revived during linger');
    assert.equal(poppedInLinger, 1, 'Linger: spawner popped Skeleton during linger');
    assert.equal(paidInLinger, 1, 'Linger: termination payout triggered during linger');
    assert.equal(orb2.requiemSpawnUsed, true, 'Linger: requiemSpawnUsed respected (single trigger)');

    // One tick after linger ends: everything stops cleanly!
    const skelX1 = runner.x;
    const skelZ1 = runner.z;
    const sunX1 = sun.sunrayX;
    stepTicks(sim, 1, { 2: { ...IDLE, moveX: 1 } });
    assert.equal(skelly.skellyHandsLockTimer, 0, 'Linger expired');
    assert.equal(requiemInEffect(skelly), false, 'requiemInEffect false after linger');
    assert.equal(skelly.skellyRequiemSpawner, null, 'Spawner unbound after linger');
    close(Math.hypot(runner.x - skelX1, runner.z - skelZ1), SKELETON_SPEED * DT, 'After linger: skeleton back to base speed');
    close(sun.sunrayX - sunX1, SUNRAY_STEER_SPEED * DT, 'After linger: Sunray back to base steering');
    const orb3 = sim.spawnStandardAttack(sun);
    assert.equal(orb3.requiemMult, undefined, 'After linger: new shots unboosted');
    assert.equal(popsOver(sim, skelly, popDue(1) + 5).length, 0, 'After linger: 0 further spawns');
    report.push(`Requiem linger (${LINGER} ticks = ${REQUIEM_QW_UNLOCK_SEC}s): speed, steer, revive, pop, payout all persist then stop cleanly`);
  }

  // (c) Toggle-off fade-out across all Requiem visual/skeleton instances + fizzled Requiem hops
  {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'sun', 'cat']);
    const [, boar, sun, cat] = f;
    skelly.x = -3.5;
    sun.x = 1.0;
    boar.x = 1.0;
    cat.x = -4.5;
    toughen(boar, cat);
    sun.ultCooldown = 0;
    stepTicks(sim, 1, { 2: CAST_E });
    // Create an in-flight Requiem payout hop by hitting boar with a boosted Solar Orb
    const orb = ballAt(sim, sun, boar.x, boar, 0.3);
    stepUntil(sim, 30, () => requiemHops(sim).length === 1);
    const hop = requiemHops(sim)[0];
    assert.ok(hop && hop.airTimer > DT * 2, 'Requiem payout hop airborne');

    // Step spawner view & Sunray fade & skeleton glow fade up to full visibility while ON
    const spawnerView = createRequiemSpawnerView();
    let sunrayFade = 0;
    let skelFade = 0;
    for (let i = 0; i < 12; i++) {
      stepRequiemSpawnerView(spawnerView, skelly, COURT_2V2.halfWidth, DT);
      sunrayFade = stepRequiemFade(sunrayFade, sunrayRequiemBoosted(sim.getState().fighters, sun), DT);
      skelFade = stepRequiemFade(skelFade, requiemSkeletonGlow(skelly).boosted, DT);
    }
    assert.equal(spawnerView.level, 1, 'Spawner marker/ghost fully visible while ON');
    assert.equal(sunrayFade, 1, 'Sunray Requiem overlay fully visible while ON');
    assert.equal(skelFade, 1, 'Skeleton Requiem glow fully visible while ON');
    const sunFrame: SunrayRequiemFrame = {
      level: sunrayFade,
      strength: 1,
      beat: sunrayRequiemBeat(sim.getState().fighters, sun),
      t: 0.7,
      phase: 1.7,
      lessAnim: false,
    };
    assert.ok(sunFrame.beat >= 0, 'Sunray beat active while bound as spawner');
    assert.ok(
      Array.from({ length: SUNRAY_REQUIEM_WISPS }, (_, w) => sunrayRequiemWisp(w, sunFrame).opacity).some((o) => o > 0),
      'Sunray wisps visible',
    );
    assert.ok(
      Array.from({ length: SUNRAY_REQUIEM_SKULLS }, (_, k) => sunrayRequiemSkull(k, sunFrame).opacity).some((o) => o > 0),
      'Sunray shaft skulls visible',
    );
    assert.ok(sunrayRequiemFlare(sunFrame).glowOpacity > 0, 'Sunray tip flare visible');
    assert.ok(
      Array.from({ length: SUNRAY_REQUIEM_TIP_SKULLS }, (_, j) => sunrayRequiemTipSkull(j, sunFrame).opacity).every((o) => o > 0),
      'Sunray tip skulls visible',
    );

    // Toggle OFF and expire linger -> hop fizzles (cannot spawn skeleton or hit) and ALL visual layers fade smoothly!
    sim.toggleSkellyRequiem(skelly);
    skelly.skellyHandsLockTimer = 0; // exit linger immediately while hop is still airborne
    const skelsBeforeFizzle = skeletonsOf(sim, skelly.id).length;
    const rngBeforeFizzle = sim.getState().rngState;
    const tickBeforeFizzle = sim.getState().tick;
    stepUntil(sim, 10, () => sim.getState().tick > tickBeforeFizzle);
    assert.ok(hop.fizzledAt !== undefined, 'Airborne Requiem hop fizzled after linger ended');
    assert.ok(requiemHopFizzle(hop) < 1 && requiemHopFizzle(hop) >= 0, 'Fizzled hop fades smoothly');
    const stepFadeSpawner = stepRequiemSpawnerView(spawnerView, skelly, COURT_2V2.halfWidth, DT);
    assert.ok(stepFadeSpawner.level > 0 && stepFadeSpawner.level < 1, 'Spawner view fades smoothly instead of popping');
    sunrayFade = stepRequiemFade(sunrayFade, sunrayRequiemBoosted(sim.getState().fighters, sun), DT);
    skelFade = stepRequiemFade(skelFade, requiemSkeletonGlow(skelly).boosted, DT);
    assert.ok(sunrayFade > 0 && sunrayFade < 1, 'Sunray overlay fades smoothly instead of popping');
    assert.ok(skelFade > 0 && skelFade < 1, 'Skeleton Requiem glow fades smoothly instead of popping');

    // Run until fade completes -> everything reaches 0 cleanly and fizzled hop lands as nothing!
    for (let i = 0; i < 30; i++) {
      stepRequiemSpawnerView(spawnerView, skelly, COURT_2V2.halfWidth, DT);
      sunrayFade = stepRequiemFade(sunrayFade, sunrayRequiemBoosted(sim.getState().fighters, sun), DT);
      skelFade = stepRequiemFade(skelFade, requiemSkeletonGlow(skelly).boosted, DT);
    }
    assert.equal(spawnerView.level, 0, 'Spawner fade reaches 0');
    assert.equal(spawnerView.seen, false, 'Spawner cleaned up once opacity reaches 0');
    assert.equal(requiemSpawnerMark(spawnerView, 1, false).opacity, 0, 'Spawner mark hidden at 0');
    assert.equal(requiemSpawnerGhost(spawnerView, 1, false).opacity, 0, 'Spawner ghost hidden at 0');
    assert.equal(sunrayFade, 0, 'Sunray overlay reaches 0');
    assert.equal(skelFade, 0, 'Skeleton glow reaches 0');
    assert.equal(sunrayRequiemWisp(0, { ...sunFrame, level: 0 }).opacity, 0, 'Sunray wisps hidden at level 0');
    assert.equal(sunrayRequiemFlare({ ...sunFrame, level: 0 }).glowOpacity, 0, 'Sunray flare hidden at level 0');
    // Finish fizzled hop flight: spawns 0 skeletons and draws 0 rng
    stepUntil(sim, 60, () => requiemHops(sim).length === 0);
    assert.equal(skeletonsOf(sim, skelly.id).length, skelsBeforeFizzle, 'Fizzled Requiem hop lands as nothing (0 skeletons)');
    assert.equal(sim.getState().rngState, rngBeforeFizzle, 'Fizzled hop draws 0 rng');
    assert.equal(orb.requiemSpawnUsed, true, 'Original orb already paid once');
    report.push('fade-out: spawner, Sunray, skeleton glow & fizzled hop all fade smoothly to 0 with 0 extra spawns');
  }

  return report.join('; ');
}

/**
 * 26. Render: Requiem + Tentacle Slap spectral visuals (tentacleRequiemVisuals.ts):
 * boosted while an allied Skelly Belly has Requiem ON or lingering through REQUIEM_QW_UNLOCK_SEC;
 * spiraling teal-cyan wisps, alternating drifting cartoon ghost skulls along the tentacle spine,
 * tip spectral burst + rising spectral skeleton on hit/apex, Less Animation support, and smooth
 * fade-out to 0 via RequiemFadeBook when Requiem exits linger or Skelly Belly goes down.
 */
export function verifyRequiemTentacleSlapRender(): string {
  const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'hentopius', 'cat']);
  const [, boar, hen] = f;
  assert.equal(tentacleRequiemBoosted(sim.getState().fighters, hen.team), true, 'Allied Tentacle Slap boosted while Requiem ON');
  assert.equal(tentacleRequiemBoosted(sim.getState().fighters, boar.team), false, 'Enemy Tentacle Slap never boosted');

  // Stays boosted during REQUIEM_QW_UNLOCK_SEC linger, stops after linger expires or KO
  sim.toggleSkellyRequiem(skelly);
  assert.equal(tentacleRequiemBoosted(sim.getState().fighters, hen.team), true, 'Still boosted during Requiem linger');
  stepTicks(sim, lingerSteps() + 1);
  assert.equal(tentacleRequiemBoosted(sim.getState().fighters, hen.team), false, 'Unboosted once Requiem linger ends');
  skelly.ultCooldown = 0;
  sim.toggleSkellyRequiem(skelly);
  assert.equal(tentacleRequiemBoosted(sim.getState().fighters, hen.team), true, 'Boosted again on re-cast');
  skelly.hp = 0;
  assert.equal(tentacleRequiemBoosted(sim.getState().fighters, hen.team), false, 'Unboosted immediately on KO');

  // Wisps, skulls, tip burst, emerging spectral skeleton & fade book
  const frame: TentacleRequiemFrame = {
    level: 1,
    reach: 1,
    sizeMult: 1,
    tipBurst: 0.9,
    hit: true,
    t: 0.75,
    phase: 1.7,
    lessAnim: false,
  };
  const wisps = Array.from({ length: TENTACLE_REQUIEM_WISPS }, (_, w) => tentacleRequiemWisp(w, frame));
  const skulls = Array.from({ length: TENTACLE_REQUIEM_SKULLS }, (_, k) => tentacleRequiemSkull(k, frame));
  assert.ok(wisps.filter((s) => s.opacity > 0).length >= TENTACLE_REQUIEM_WISPS - 4, 'Spiraling wisps active along tentacle');
  assert.ok(skulls.filter((s) => s.opacity > 0).length >= TENTACLE_REQUIEM_SKULLS - 2, 'Floating skulls active along tentacle');
  assert.ok(skulls.some((s) => s.across < 0) && skulls.some((s) => s.across > 0), 'Floating skulls drift on both sides');

  const hitTip = tentacleRequiemTipFx(frame);
  const idleTip = tentacleRequiemTipFx({ ...frame, hit: false });
  assert.ok(hitTip.glowOpacity > idleTip.glowOpacity && hitTip.skelLevel > idleTip.skelLevel, 'Hit boosts tip burst & emerging skeleton');
  const tipSkulls = Array.from({ length: TENTACLE_REQUIEM_TIP_SKULLS }, (_, j) => tentacleRequiemTipSkull(j, frame));
  assert.ok(tipSkulls.every((s) => s.opacity > 0 && s.y > 0), 'Tip skulls rise around impact');
  const pose = tentacleRequiemTipPose(0.5, 1.7, false);
  assert.ok(pose.armL < -2 && pose.armR < -2, 'Emerging spectral skeleton raises arms');

  // Level 0 or zero reach hides every overlay cleanly
  assert.equal(tentacleRequiemWisp(0, { ...frame, level: 0 }).opacity, 0, 'Wisps hidden at level 0');
  assert.equal(tentacleRequiemSkull(0, { ...frame, level: 0 }).opacity, 0, 'Skulls hidden at level 0');
  assert.equal(tentacleRequiemTipFx({ ...frame, level: 0 }).skelLevel, 0, 'Tip skeleton hidden at level 0');
  assert.equal(tentacleRequiemTipSkull(0, { ...frame, tipBurst: 0 }).opacity, 0, 'Tip skulls hidden when tipBurst is 0');

  // Less Animation holds positions steady on render clock
  assert.deepEqual(
    tentacleRequiemSkull(2, { ...frame, lessAnim: true, t: 0.2 }),
    tentacleRequiemSkull(2, { ...frame, lessAnim: true, t: 2.5 }),
    'Less Animation holds tentacle skulls still',
  );

  // RequiemFadeBook smoothly fades tentacle overlay to 0 over REQUIEM_FADE_OUT_SEC
  const fades = new RequiemFadeBook();
  let lv = 0;
  for (let i = 0; i < 12; i++) {
    fades.begin();
    lv = fades.level(42, true, DT);
    fades.end();
  }
  assert.equal(lv, 1, 'Tentacle Requiem overlay reaches full opacity');
  fades.begin();
  lv = fades.level(42, false, DT);
  fades.end();
  close(lv, 1 - DT / REQUIEM_FADE_OUT_SEC, 'Tentacle overlay fades smoothly instead of popping off');
  for (let i = 0; i < 20; i++) {
    fades.begin();
    lv = fades.level(42, false, DT);
    fades.end();
  }
  assert.equal(lv, 0, 'Tentacle overlay fades cleanly to 0');
  return `Tentacle Slap Requiem VFX: ${TENTACLE_REQUIEM_WISPS} wisps, ${TENTACLE_REQUIEM_SKULLS} shaft skulls, ${TENTACLE_REQUIEM_TIP_SKULLS} tip skulls + spectral skeleton, linger & smooth fade-out`;
}

/**
 * 27. God's Knight Divine Aegis (W) vs Demzo Hellfire Firestorm (E) true parry:
 * - Flips ownership to God's Knight's team (ownerTeam & ownerSlot in 2v2).
 * - Applies GK_DEFLECT_SPEED_MULT and standard parry angle logic (no side-only nudge shortcut, no
 *   damage/size wear-down, spreads cleared, FLICK_MAX_BOUNCES side-wall ricochets).
 * - Consumes parry hit budget (GK_PARRY_MAX_HITS) normally (3 columns break the Aegis on the 3rd parry).
 * - Parried Hellfire column deals burn damage back to enemies on return.
 * - Strips enemy Requiem on parry (unboosted return speed, 0 payout for enemy Skelly Belly).
 * - Applies allied Requiem dynamically by REQUIEM_SKELETON_SPEED_MULT (ON & linger), paying out once per
 *   column on termination and never on ricochet; preserves `requiemSpawnUsed` across re-parries.
 * - Deterministic (`state.rngState` bit-identical across fresh/reset/snapshot replays).
 */
export function verifyAegisParryHellfire(): string {
  const M = REQUIEM_SKELETON_SPEED_MULT;
  const report: string[] = [];

  // (a) 1v1 true parry: ownership flip, GK_DEFLECT_SPEED_MULT & exact parry angle, no nudge/wear shortcut, hits Demzo back
  {
    const sim = new GameSimulation(['gods_knight', 'demzo']);
    sim.reset(['gods_knight', 'demzo'], 'playing', 'classic');
    sim.drainEvents();
    const gk = sim.getFighterById(0);
    const demzo = sim.getFighterById(1);
    gk.x = 1.2;
    demzo.x = 1.2;
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 1: CAST_E });
    const cols = hellfireOf(sim, demzo.team);
    assert.equal(cols.length, 3, 'Demzo spawns 3 Hellfire columns');
    const col = cols[1]; // center column
    for (const c of cols) if (c !== col) sim.removeProjectile(c);
    sim.spawnDivineAegis(gk);
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis')!;
    assert.ok(aegis, 'Divine Aegis raised');
    col.x = gk.x;
    col.z = aegis.position.z - col.radius - 0.15;
    const speedBefore = Math.hypot(col.vx, col.vz);
    const dmgBefore = col.damage;
    const rngBefore = sim.getState().rngState;
    let parried = false;
    let shieldEvent = false;
    for (let i = 0; i < 30; i++) {
      const evs = stepTicks(sim, 1);
      if (evs.some((e) => e.type === 'shield_deflect' && e.team === gk.team)) shieldEvent = true;
      if (col.ownerTeam === gk.team) {
        parried = true;
        break;
      }
    }
    assert.ok(parried && shieldEvent, 'Hellfire column parried by Divine Aegis');
    assert.equal(col.ownerTeam, gk.team, 'Ownership flipped to God\'s Knight');
    assert.equal(col.spreadLane, undefined, 'Hellfire spread cleared on parry');
    assert.equal(col.winionsDestroyed, undefined, 'No guard-wear shortcut (winionsDestroyed untouched)');
    assert.equal(col.damage, dmgBefore, 'No damage halving shortcut');
    close(col.halfWidth ?? 0, HELLFIRE_END_HALF_WIDTH, 'No size shrink shortcut (full Hellfire width kept on parry)');
    assert.equal(col.flickBounces, FLICK_MAX_BOUNCES, 'Normal parried ricochet budget granted');
    assert.equal(Number(aegis.data.parryHits ?? 0), 1, 'Consumed 1 parry hit from GK_PARRY_MAX_HITS');
    // Verify exact parry speed & angle formula
    const edgeness = Math.min(1, Math.abs(aegis.position.x) / COURT_1V1.playerMaxX);
    const offset = Math.max(-1, Math.min(1, col.x - aegis.position.x));
    const expectedAngle =
      ((GK_PARRY_BASE_DEG + GK_PARRY_EDGE_DEG * edgeness + Math.abs(offset) * GK_PARRY_OFFSET_DEG) * Math.PI) / 180;
    const expectedSide = aegis.position.x > 0.6 ? -1 : aegis.position.x < -0.6 ? 1 : offset >= 0 ? -1 : 1;
    const expectedSpeed = speedBefore * GK_DEFLECT_SPEED_MULT;
    close(Math.hypot(col.vx, col.vz), expectedSpeed, 'Parried speed matches GK_DEFLECT_SPEED_MULT');
    close(col.vz, -expectedSpeed * Math.cos(expectedAngle), 'Parried vz matches standard parry angle', 0.08);
    close(col.vx, expectedSide * expectedSpeed * Math.sin(expectedAngle), 'Parried vx matches standard parry angle', 0.08);
    assert.equal(sim.getState().rngState, rngBefore, 'Parry draws 0 rng');
    // Steering Demzo into the returned column proves it deals real burn damage back to him
    const demzoHpBefore = demzo.hp;
    let bounced = false;
    for (let i = 0; i < 600 && alive(sim, col); i++) {
      demzo.x = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, col.x));
      const evs = stepTicks(sim, 1);
      if (evs.some((e) => e.type === 'wall_bounce')) bounced = true;
    }
    assert.ok(bounced, 'Parried Hellfire column ricochets off side walls');
    assert.ok(demzo.hp < demzoHpBefore, 'Parried Hellfire column burns Demzo on return');
    report.push('1v1 true parry (ownership flip, GK_DEFLECT_SPEED_MULT & angle, ricochets, burns Demzo)');
  }

  // (b) Parry hit budget: parrying GK_PARRY_MAX_HITS (3) Hellfire columns breaks Divine Aegis on the 3rd hit
  {
    const sim = new GameSimulation(['gods_knight', 'demzo']);
    sim.reset(['gods_knight', 'demzo'], 'playing', 'classic');
    sim.drainEvents();
    const gk = sim.getFighterById(0);
    const demzo = sim.getFighterById(1);
    gk.x = 0;
    demzo.x = 0;
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 1: CAST_E });
    const cols = hellfireOf(sim, demzo.team);
    assert.equal(cols.length, GK_PARRY_MAX_HITS, '3 Hellfire columns match GK_PARRY_MAX_HITS');
    sim.spawnDivineAegis(gk);
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis')!;
    // Bring all 3 columns onto the shield one by one
    for (let k = 0; k < cols.length; k++) {
      cols[k].spreadLane = undefined;
      cols[k].x = gk.x;
      cols[k].z = aegis.position.z - cols[k].radius - 0.05 - k * 0.6;
    }
    stepUntil(sim, 90, () => cols.every((c) => c.ownerTeam === gk.team));
    assert.ok(cols.every((c) => c.ownerTeam === gk.team), 'All 3 columns parried to God\'s Knight');
    assert.equal(
      sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis'),
      undefined,
      'Divine Aegis drops once GK_PARRY_MAX_HITS (3) Hellfire columns are parried',
    );
    assert.ok(gk.wCooldown > 0, 'Divine Aegis cooldown started on break');
    report.push(`consumes GK_PARRY_MAX_HITS (${GK_PARRY_MAX_HITS} columns break Aegis)`);
  }

  // (c) 2v2 Requiem strip (enemy) & dynamic boost + per-column requiemSpawnUsed (allied ON & linger)
  {
    // Enemy Requiem stripped on parry: column returns at unboosted speed and pays nothing for enemy Skelly
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'gods_knight', 'demzo', 'cat']);
    const [, gk, demzo, cat] = f;
    gk.x = 0;
    demzo.x = 0;
    cat.x = -4.5;
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 2: CAST_E });
    const cols = hellfireOf(sim, demzo.team);
    const col = cols[1];
    for (const c of cols) if (c !== col) sim.removeProjectile(c);
    stepTicks(sim, 1);
    assert.equal(col.requiemMult, M, 'Enemy Hellfire column boosted by Requiem before parry');
    sim.spawnDivineAegis(gk);
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis')!;
    col.z = aegis.position.z + col.radius + 0.2;
    stepUntil(sim, 30, () => col.ownerTeam === gk.team);
    assert.equal(col.ownerTeam, gk.team, 'Parried to GK team');
    assert.equal(col.requiemMult, undefined, 'Enemy Requiem stripped on parry');
    close(Math.hypot(col.vx, col.vz), HELLFIRE_SPEED * GK_DEFLECT_SPEED_MULT, 'Returned at unboosted speed');
    const end = followShot(sim, col);
    assertNoPayout(end, 'Stripped column pays nothing for enemy Skelly Belly');
    assert.equal(skullsOf(sim, skelly.id).length, 0, 'Enemy Skelly gets 0 skulls');
  }
  {
    // Allied Requiem ON (and during linger): GK parries enemy Demzo's Hellfire -> boosted dynamically by M,
    // no payout on ricochets, pays 1 Skull Marker on wall termination, requiemSpawnUsed prevents double-trigger!
    const { sim, f } = requiemRig(['skelly_belly', 'demzo', 'gods_knight', 'cat']);
    const [, demzo, gk, cat] = f;
    gk.x = 1.0;
    demzo.x = 1.0;
    cat.x = -4.5;
    toughen(demzo, cat);
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 1: CAST_E });
    const cols = hellfireOf(sim, demzo.team);
    const [leftCol, centerCol, rightCol] = cols;
    sim.removeProjectile(leftCol);
    // Keep centerCol & rightCol to test per-column independence + requiemSpawnUsed preservation
    sim.spawnDivineAegis(gk);
    const aegis = sim.skillEntities.findActiveByOwnerAndSkill(gk.id, 'divine_aegis')!;
    centerCol.spreadLane = undefined;
    centerCol.x = gk.x;
    centerCol.z = aegis.position.z - centerCol.radius - 0.1;
    // Mark rightCol as already having spent its payout (to verify parry preserves requiemSpawnUsed!)
    rightCol.spreadLane = undefined;
    rightCol.x = gk.x;
    rightCol.z = aegis.position.z - rightCol.radius - 0.5;
    rightCol.requiemSpawnUsed = true;
    stepUntil(sim, 40, () => centerCol.ownerTeam === gk.team && rightCol.ownerTeam === gk.team);
    assert.equal(ownerSlotOf(centerCol), gk.id, '2v2 ownerSlot flipped to God\'s Knight');
    assert.equal(centerCol.requiemMult, M, 'Allied Requiem dynamically boosts parried Hellfire column');
    close(Math.hypot(centerCol.vx, centerCol.vz), HELLFIRE_SPEED * GK_DEFLECT_SPEED_MULT * M, `Parried column flies ${M}x faster`);
    assert.equal(rightCol.requiemSpawnUsed, true, 'Parry preserves per-column requiemSpawnUsed flag');
    // Move enemies out of the way so both columns ricochet and exit via walls
    demzo.x = -4.5;
    cat.x = -4.0;
    let ricochets = 0;
    const allEvents: SimEvent[] = [];
    for (let i = 0; i < 900 && (alive(sim, centerCol) || alive(sim, rightCol)); i++) {
      const step = stepTicks(sim, 1);
      allEvents.push(...step);
      ricochets += step.filter((e) => e.type === 'wall_bounce').length;
      // Zero payouts while both columns are still in play (ricochets never pay!)
      if (alive(sim, centerCol) && alive(sim, rightCol)) {
        assert.equal(requiemEnds(step).length, 0, 'Ricochet never triggers Requiem payout');
      }
    }
    assert.ok(!alive(sim, centerCol) && !alive(sim, rightCol), 'Both parried Hellfire columns finished');
    assert.ok(ricochets > 0, 'Parried columns ricocheted off side walls');
    const payouts = requiemEnds(allEvents);
    assert.equal(payouts.length, 1, 'Only centerCol paid out once (rightCol preserved requiemSpawnUsed -> 0 double-trigger)');
    assert.equal(payouts[0].outcome, 'skull', 'Wall exit paid 1 Skull Marker');
    assert.equal(centerCol.requiemSpawnUsed, true, 'centerCol marked requiemSpawnUsed');
    report.push(`Requiem strip/boost (x${M}), ricochets pay 0, per-column requiemSpawnUsed preserved`);
  }

  // (d) Determinism: fresh vs reset vs snapshot replay bit-identical (state.rngState intact)
  {
    const lineup: Lineup = ['skelly_belly', 'demzo', 'gods_knight', 'cat'];
    const run = (sim: Sim, snapAt = -1) => {
      sim.reset(lineup, 'playing', 'classic');
      sim.drainEvents();
      const [skelly, demzo, gk, cat] = [0, 1, 2, 3].map((id) => sim.getFighterById(id));
      gk.x = 0.8;
      demzo.x = 0.8;
      skelly.x = -4.0;
      cat.x = -4.0;
      toughen(skelly, demzo, gk, cat);
      const digests: string[] = [];
      let snap: string | null = null;
      for (let t = 0; t < 360; t++) {
        const inputs: PlayerInput[] = [
          t === 1 ? CAST_E : IDLE,
          t === 2 ? CAST_E : IDLE,
          t === 40 ? { ...IDLE, w: true } : IDLE,
          IDLE,
        ];
        sim.stepWithInputs(inputs, DT);
        digests.push(digestOf(sim, sim.drainEvents()));
        if (t === snapAt) snap = JSON.stringify(sim.exportSnapshot());
      }
      return { digests, rng: sim.getState().rngState, snap };
    };
    const fresh = run(new GameSimulation(lineup), 120);
    const reused = new GameSimulation(['boar', 'witch']);
    reused.reset(['boar', 'witch'], 'playing', 'standard');
    stepTicks(reused, 100);
    const again = run(reused);
    assertSameRun(fresh.digests, again.digests, 'Aegis parry Hellfire: fresh vs reset');
    assert.equal(again.rng, fresh.rng, 'Aegis parry Hellfire: identical rngState');
    assert.ok(fresh.snap);
    const guest = new GameSimulation(lineup);
    guest.reset(lineup, 'playing', 'classic');
    guest.applySnapshot(JSON.parse(fresh.snap));
    guest.drainEvents();
    const guestDigests: string[] = [];
    for (let t = 121; t < 360; t++) {
      guest.stepWithInputs([IDLE, IDLE, IDLE, IDLE], DT);
      guestDigests.push(digestOf(guest, guest.drainEvents()));
    }
    assertSameRun(guestDigests, fresh.digests.slice(121), 'Aegis parry Hellfire: snapshot guest replay');
    assert.equal(guest.getState().rngState, fresh.rng, 'Aegis parry Hellfire: snapshot rngState intact');
    report.push('deterministic fresh/reset/snapshot replays');
  }

  return `Divine Aegis vs Hellfire true parry: ${report.join('; ')}`;
}

/**
 * 28. Status-label & description accuracy audit:
 * - Boar NEVER reports `regenerating` (even below maxHp with Iron Hide up, off, or broken).
 * - Demzo reports `regenerating` ONLY while below maxHp and actively gulping Sunray.
 * - `burning`, `hellfireBurning`, and `yarnTangled` accurately match live simulation flags (Flicked
 *   Hellfire burn, active enemy Hellfire column overlap vs airborne, and Cat's Tangled Yarn Patch).
 * - `skellyRequiem`, `skellyRequiemLingering`, `requiemBuffed`, and `requiemLingering` accurately reflect
 *   Requiem ON, Requiem Linger (`REQUIEM_QW_UNLOCK_SEC`), expired, and KO states on Skelly Belly and teammates.
 * - Warrior descriptions match current constants without stale numbers or outdated Aegis/Boar/Witch text.
 * - Determinism (`state.rngState`) remains intact.
 */
export function verifyStatusLabelsAndDescriptions(): string {
  const report: string[] = [];

  // (a) Boar never reports regenerating when not actually regenerating
  {
    const sim = new GameSimulation(['boar', 'cat']);
    sim.reset(['boar', 'cat'], 'playing', 'classic');
    sim.drainEvents();
    const rng0 = sim.getState().rngState;
    const boar = sim.getFighterById(0);
    boar.hp = 60;
    for (const hideState of ['up', 'off', 'broken'] as const) {
      boar.hideState = hideState;
      stepTicks(sim, 1);
      const hud = sim.getState().fightersHud[0];
      assert.equal(hud.regenerating, false, `Boar with hideState=${hideState} at 60/100 HP must NOT report regenerating`);
    }
    assert.equal(sim.getState().rngState, rng0, 'Boar status check preserves rngState');
    report.push('Boar regenerating=false in up/off/broken');
  }

  // (b) Active regenerating: Demzo gulping Sunray below maxHp -> true; at full HP or after gulp -> false
  {
    const sim = new GameSimulation(['demzo', 'sun']);
    sim.reset(['demzo', 'sun'], 'playing', 'classic');
    sim.drainEvents();
    const demzo = sim.getFighterById(0);
    const sun = sim.getFighterById(1);
    demzo.x = 0;
    sun.x = 0;
    demzo.wCooldown = 0;
    sun.ultCooldown = 0;
    stepTicks(sim, 1, { 1: CAST_E });
    assert.ok(sun.sunrayTimer > 0, 'Sun casts Sunray');
    demzo.hp = 60;
    stepTicks(sim, 1, { 0: { ...IDLE, w: true } });
    stepUntil(sim, 15, () => demzo.demzoGulpingSunray);
    assert.equal(demzo.demzoGulpingSunray, true, 'Demzo gulping Sunray');
    assert.equal(sim.getState().fightersHud[0].regenerating, true, 'Demzo below maxHp while gulping Sunray reports regenerating=true');
    demzo.hp = demzo.maxHp;
    stepTicks(sim, 1);
    assert.equal(sim.getState().fightersHud[0].regenerating, false, 'Demzo at full HP while gulping reports regenerating=false');
    sun.sunrayTimer = 0;
    stepTicks(sim, 2);
    assert.equal(sim.getState().fightersHud[0].regenerating, false, 'Demzo after gulp ends reports regenerating=false');
    report.push('Demzo gulp regenerating accurate');
  }

  // (c) Burning & yarnTangled match simulation flags (Flicked Hellfire burn, active Hellfire column, Tangled Yarn Patch)
  {
    // Flicked Hellfire burn -> hellfireBurning && burning
    const sim = new GameSimulation(['hentopius', 'demzo']);
    sim.reset(['hentopius', 'demzo'], 'playing', 'classic');
    sim.drainEvents();
    const hen = sim.getFighterById(0);
    const demzo = sim.getFighterById(1);
    hen.x = 0;
    demzo.x = 0;
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { 1: CAST_E });
    const cols = hellfireOf(sim, demzo.team);
    const col = cols[1];
    for (const c of cols) if (c !== col) sim.removeProjectile(c);
    // Standing in active enemy Hellfire column (not flicked) -> burning=true, hellfireBurning=false
    const stepLive = (s: Sim) => {
      const t0 = s.getState().tick;
      stepUntil(s, 10, () => s.getState().tick > t0);
    };
    col.spreadLane = undefined;
    col.x = hen.x;
    col.z = hen.z - 0.25;
    stepLive(sim);
    assert.equal(sim.getState().fightersHud[0].burning, true, 'Standing in enemy Hellfire column reports burning=true');
    assert.equal(sim.getState().fightersHud[0].hellfireBurning, false, 'Not flick-ignited yet: hellfireBurning=false');
    // Move away -> the linger burn: hellfireBurning && burning until it is out
    hen.x = 4.0;
    stepLive(sim);
    assert.equal(sim.getState().fightersHud[0].hellfireBurning, true, 'Just out of the column: still burning from it');
    assert.equal(sim.getState().fightersHud[0].burning, true, 'and labeled so');
    hen.hellfireBurnTimer = 0;
    stepLive(sim);
    assert.equal(sim.getState().fightersHud[0].burning, false, 'Burned out and clear of the column reports burning=false');
    // Flick Hellfire -> hellfireBurnTimer > 0 -> both hellfireBurning and burning true, then false once expired
    hen.x = 0;
    col.x = 0;
    col.z = hen.z - FLICK_TUNING.offsetDistance - 0.1;
    sim.spawnFlick(hen);
    stepUntil(sim, 15, () => hen.hellfireBurnTimer > 0);
    assert.ok(hen.hellfireBurnTimer > 0, 'Hentopius ignited by Flicking Hellfire');
    assert.equal(sim.getState().fightersHud[0].hellfireBurning, true, 'hellfireBurning=true while hellfireBurnTimer > 0');
    assert.equal(sim.getState().fightersHud[0].burning, true, 'burning=true while hellfireBurnTimer > 0');
    hen.hellfireBurnTimer = 0;
    stepLive(sim);
    assert.equal(sim.getState().fightersHud[0].hellfireBurning, false, 'hellfireBurning=false once burn ends');
    assert.equal(sim.getState().fightersHud[0].burning, false, 'burning=false once burn ends');
  }
  {
    // Cat's Tangled Yarn Patch -> yarnTangled && slowed && burning
    const sim = new GameSimulation(['boar', 'cat']);
    sim.reset(['boar', 'cat'], 'playing', 'classic');
    sim.drainEvents();
    const boar = sim.getFighterById(0);
    const cat = sim.getFighterById(1);
    boar.x = 0;
    cat.x = 0;
    scenarioPrivates(sim).throwCatYarnLob(cat);
    stepUntil(sim, 60, () => cat.yarnPatchTimer > 0);
    stepTicks(sim, 1);
    assert.equal(boar.yarnTangled, true, 'Boar tangled in enemy Yarn Patch');
    assert.equal(sim.getState().fightersHud[0].yarnTangled, true, 'HUD yarnTangled=true');
    assert.equal(sim.getState().fightersHud[0].burning, true, 'HUD burning=true while taking Yarn Patch burn');
    assert.equal(sim.getState().fightersHud[0].slowed, true, 'HUD slowed=true while tangled');
    boar.x = 4.0;
    stepTicks(sim, 1);
    assert.equal(sim.getState().fightersHud[0].yarnTangled, false, 'HUD yarnTangled=false outside patch');
    assert.equal(sim.getState().fightersHud[0].burning, false, 'HUD burning=false outside patch');
    report.push('burning/hellfireBurning/yarnTangled match sim flags');
  }

  // (d) Requiem & Linger status labels on Skelly Belly and 2v2 teammate
  {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'boar', 'witch', 'cat'], false);
    const [, boar, witch] = f;
    stepTicks(sim, 1);
    assert.equal(sim.getState().fightersHud[skelly.id].skellyRequiem, false, 'OFF: skellyRequiem=false');
    assert.equal(sim.getState().fightersHud[skelly.id].skellyRequiemLingering, false, 'OFF: skellyRequiemLingering=false');
    assert.equal(sim.getState().fightersHud[witch.id].requiemBuffed, false, 'OFF: teammate requiemBuffed=false');
    assert.equal(sim.getState().fightersHud[boar.id].requiemBuffed, false, 'OFF: enemy requiemBuffed=false');

    // Summon allied Winion & toggle Requiem ON -> teammate buffed, skellyRequiemState='reviving' (spawner active!)
    assert.ok(sim.summonWinion(witch), 'Witch summons Winion');
    sim.toggleSkellyRequiem(skelly);
    stepTicks(sim, 1);
    const hudOn = sim.getState().fightersHud;
    assert.equal(hudOn[skelly.id].skellyRequiem, true, 'ON: skellyRequiem=true');
    assert.equal(hudOn[skelly.id].skellyRequiemLingering, false, 'ON: skellyRequiemLingering=false');
    assert.equal(hudOn[skelly.id].requiemBuffed, true, 'ON: skelly requiemBuffed=true');
    assert.equal(hudOn[skelly.id].requiemLingering, false, 'ON: skelly requiemLingering=false');
    assert.equal(hudOn[skelly.id].skellyRequiemState, 'reviving', 'ON with allied spawner: skellyRequiemState=reviving');
    assert.equal(hudOn[witch.id].requiemBuffed, true, 'ON: teammate requiemBuffed=true');
    assert.equal(hudOn[witch.id].requiemLingering, false, 'ON: teammate requiemLingering=false');
    assert.equal(hudOn[boar.id].requiemBuffed, false, 'ON: enemy never requiemBuffed');

    // Toggle OFF -> Linger window!
    sim.toggleSkellyRequiem(skelly);
    stepTicks(sim, 1);
    const hudLinger = sim.getState().fightersHud;
    assert.equal(hudLinger[skelly.id].skellyRequiem, false, 'Linger: skellyRequiem=false');
    assert.equal(hudLinger[skelly.id].skellyRequiemLingering, true, 'Linger: skellyRequiemLingering=true');
    assert.ok(hudLinger[skelly.id].skellyHandsLockLeft > 0, 'Linger: skellyHandsLockLeft > 0');
    assert.equal(hudLinger[skelly.id].requiemBuffed, true, 'Linger: skelly requiemBuffed=true');
    assert.equal(hudLinger[skelly.id].requiemLingering, true, 'Linger: skelly requiemLingering=true');
    assert.equal(hudLinger[witch.id].requiemBuffed, true, 'Linger: teammate requiemBuffed=true');
    assert.equal(hudLinger[witch.id].requiemLingering, true, 'Linger: teammate requiemLingering=true');

    // Finish linger -> all cleared
    stepTicks(sim, lingerSteps());
    const hudDone = sim.getState().fightersHud;
    assert.equal(hudDone[skelly.id].skellyRequiemLingering, false, 'Post-linger: skellyRequiemLingering=false');
    assert.equal(hudDone[skelly.id].requiemBuffed, false, 'Post-linger: skelly requiemBuffed=false');
    assert.equal(hudDone[witch.id].requiemBuffed, false, 'Post-linger: teammate requiemBuffed=false');
    assert.equal(hudDone[witch.id].requiemLingering, false, 'Post-linger: teammate requiemLingering=false');
    report.push('Requiem & linger HUD statuses accurate for Skelly Belly & teammate');
  }

  // (e) Description audit: warrior descriptions match live constants & mechanics
  {
    const boarDef = getWarriorDefinition('boar');
    assert.ok(!boarDef.secondary!.description.includes('0% slow for 0s'), 'Boar Iron Hide description omits disabled stagger');
    assert.ok(!boarDef.secondary!.description.includes('0% slower'), 'Boar Iron Hide description omits disabled heavy slow');
    const gkDef = getWarriorDefinition('gods_knight');
    assert.ok(!gkDef.secondary!.description.includes('Hellfire is not returned'), 'Divine Aegis description reflects Hellfire true parry');
    assert.ok(gkDef.secondary!.description.includes('Hellfire'), 'Divine Aegis description mentions parrying Hellfire');
    const demzoDef = getWarriorDefinition('demzo');
    assert.ok(demzoDef.ultimate.description.includes(`${SKULL_BURN_SEC}s`), 'Demzo Hellfire description matches SKULL_BURN_SEC');
    assert.ok(demzoDef.ultimate.description.includes('Divine Aegis parries'), 'Demzo Hellfire description reflects Aegis parry');
    const skellyDef = getWarriorDefinition('skelly_belly');
    assert.ok(!skellyDef.ultimate.description.includes('with no cooldown'), 'Skelly Belly Requiem description reflects cooldown');
    const witchDef = getWarriorDefinition('witch');
    assert.ok(!witchDef.innate.description.includes('heals Witch for 0 HP'), 'Witch innate omits 0 HP heal');
    const fastDef = getWarriorDefinition('fastboy');
    assert.ok(!fastDef.primary!.description.includes('0.22s'), 'Fastboy Dash Ball description matches SOS_Q_INTERVAL_SEC');
    assert.ok(!fastDef.ultimate.description.includes('no Q cooldown'), 'Fastboy Speed of Sound description matches SOS_Q_INTERVAL_SEC');
    assert.ok(SKULL_TRANSITION_SEC > 0 && SKULL_BURN_SEC > 0, 'Skull constants positive');
    report.push('warrior descriptions aligned with live constants');
  }

  return `Status labels & descriptions: ${report.join('; ')}`;
}

const PRESS_Q: PlayerInput = { ...IDLE, q: true };

/** A 1v1 on the playing phase, Classic unless asked (nothing fires by itself) */
function duelRig(lineup: readonly [string, string], mode: GameplayMode = 'classic'): { sim: Sim; f: FighterState[] } {
  const sim = new GameSimulation(lineup);
  sim.reset(lineup, 'playing', mode);
  sim.drainEvents();
  return { sim, f: [sim.getFighterById(0), sim.getFighterById(1)] };
}

const puddlesOf = (sim: Sim) => sim.getState().mudPuddles;
const puddleEvents = (events: readonly SimEvent[]) => events.filter((e) => e.type === 'mud_puddle');

/** `boar` hurls a raging boulder from where he stands (raging for the throw alone: no dash, no hold) */
function throwRageMud(sim: Sim, boar: FighterState): Projectile {
  clearHitstop(sim);
  boar.qCooldown = boar.throwLockout = 0;
  boar.boarRageTimer = 1;
  const before = new Set(sim.getState().projectiles);
  stepTicks(sim, 1, { [boar.id]: PRESS_Q });
  boar.boarRageTimer = 0;
  const boulder = sim.getState().projectiles.find((p) => ownerSlotOf(p) === boar.id && !before.has(p));
  assert.ok(boulder?.rageMud && boulder.leavesMud, 'A raging boulder, with mud to leave');
  return boulder;
}

/** Steps past any freeze until one live tick has run */
function liveTick(sim: Sim, inputs: InputsBySlot = {}): SimEvent[] {
  const t0 = sim.getState().tick;
  return stepUntil(sim, 30, () => sim.getState().tick > t0, inputs);
}

/** digestOf by value: a snapshot's round trip through JSON may list a shot's optional fields in another order */
function valueDigestOf(sim: Sim, events: readonly SimEvent[]): string {
  const byKey = (_key: string, value: unknown) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value;
  return createHash('sha1').update(JSON.stringify([sim.exportSnapshot(), events], byKey)).digest('hex');
}

/**
 * One scripted match three ways (fresh, on a reused simulation, and a guest taking over from a JSON
 * snapshot at `snapAt`): every step's snapshot and events, and the seeded RNG, must hold the same values.
 */
function assertReplays(lineup: readonly string[], mode: GameplayMode, ticks: number, snapAt: number, script: (t: number) => InputsBySlot, label: string): GameStateSnapshot {
  const play = (sim: Sim, from: number, onStep?: (t: number) => void) => {
    const digests: string[] = [];
    for (let t = from; t < ticks; t++) {
      sim.stepWithInputs(slotInputs(lineup.length, script(t)), DT);
      digests.push(valueDigestOf(sim, sim.drainEvents()));
      onStep?.(t);
    }
    return digests;
  };
  const start = (sim: Sim) => {
    sim.reset(lineup as Lineup, 'playing', mode);
    sim.drainEvents();
    return sim;
  };
  let snap = '';
  const first = start(new GameSimulation(lineup as Lineup));
  const fresh = play(first, 0, (t) => {
    if (t === snapAt) snap = JSON.stringify(first.exportSnapshot());
  });
  const used = new GameSimulation(['boar', 'witch']);
  used.reset(['boar', 'witch'], 'playing', 'standard');
  stepTicks(used, 150);
  const again = start(used);
  assertSameRun(fresh, play(again, 0), `${label}: fresh vs reset`);
  assert.equal(again.getState().rngState, first.getState().rngState, `${label}: same rngState`);
  const guest = start(new GameSimulation(lineup as Lineup));
  guest.applySnapshot(JSON.parse(snap));
  guest.drainEvents();
  assertSameRun(play(guest, snapAt + 1), fresh.slice(snapAt + 1), `${label}: snapshot guest`);
  assert.equal(guest.getState().rngState, first.getState().rngState, `${label}: guest rngState`);
  return JSON.parse(snap) as GameStateSnapshot;
}

/**
 * 29. Boar's Mud Throw (Q), thrown while raging and only then, leaves a Mud Puddle where it hits an enemy
 * warrior or the back wall (inside the side walls, no deeper than the baselines) or where a Mr. Eyeball or a
 * Bone Wall stops it (one it smashes through does not). It deals no damage and slows enemies inside
 * to BOAR_MUD_PUDDLE_SLOW_MULT (never stacking; not his side, an airborne Cat or a dashing Boar) until they
 * step out or it dries up after BOAR_MUD_PUDDLE_DURATION_SEC. It draws no random number, travels in
 * snapshots, and is drawn over exactly that radius for exactly that long.
 */
export function verifyBoarMudPuddle(): string {
  const R = BOAR_MUD_PUDDLE_RADIUS;
  const lifeTicks = Math.ceil((BOAR_MUD_PUDDLE_DURATION_SEC - 1e-6) / DT);
  const foeBaseline = (team: Team) => (team === 0 ? P2_BASELINE_Z : P1_BASELINE_Z);

  for (const team of [0, 1] as const) {
    const lineup = team === 0 ? (['boar', 'cat'] as const) : (['cat', 'boar'] as const);
    const foeId = team === 0 ? 1 : 0;
    const label = `team ${team}`;

    // (a) An enemy hit: one puddle at the impact, then 0 damage over its whole life, slowed inside
    {
      const { sim, f } = duelRig(lineup);
      const [boar, cat] = [f[team], f[foeId]];
      const rng = sim.getState().rngState;
      const run: InputsBySlot = { [foeId]: { ...IDLE, moveX: 1 } };
      liveTick(sim, run);
      const fullSpeed = cat.vx;
      assert.ok(fullSpeed > 0, `${label}: the Cat walks`);
      cat.x = boar.x = 0;
      throwRageMud(sim, boar);
      const events = stepUntil(sim, 120, () => puddlesOf(sim).length > 0);
      const hit = events.find((e): e is HitEvent => e.type === 'hit');
      assert.ok(hit, `${label}: the boulder hit`);
      const splash = puddleEvents(events);
      assert.equal(splash.length, 1, `${label}: one puddle from the hit`);
      const [puddle] = puddlesOf(sim);
      assert.deepEqual([puddle.x, puddle.z, puddle.ownerTeam], [hit.x, hit.z, team], `${label}: at the impact, for Boar's side`);
      assert.equal(puddle.ownerSlot, undefined, '1v1: no 2v2 slot');
      clearHitstop(sim);
      const hp = cat.hp;
      let live = 0;
      while (puddlesOf(sim).includes(puddle) && live < lifeTicks + 10) {
        cat.x = puddle.x;
        const step = liveTick(sim, run);
        live += 1;
        assert.equal(step.filter((e) => e.type === 'hit').length, 0, `${label}: the puddle never hits`);
        if (live > 1 && puddlesOf(sim).includes(puddle)) {
          close(cat.vx, fullSpeed * BOAR_MUD_PUDDLE_SLOW_MULT, `${label}: slower inside`);
          assert.equal(sim.getState().fightersHud[foeId].inMudPuddle, true, 'HUD: in a puddle');
          assert.equal(sim.getState().fightersHud[foeId].slowed, true, 'HUD: slowed');
        }
      }
      assert.equal(cat.hp, hp, `${label}: 0 damage over its whole life`);
      assert.equal(live, lifeTicks, `${label}: gone after BOAR_MUD_PUDDLE_DURATION_SEC`);
      assert.equal(puddlesOf(sim).length, 0, `${label}: nothing left behind`);
      cat.x = puddle.x;
      liveTick(sim, run);
      close(cat.vx, fullSpeed, `${label}: full speed once it dried up`);
      assert.equal(sim.getState().fightersHud[foeId].slowed, false, 'HUD: no longer slowed');
      assert.equal(sim.getState().rngState, rng, `${label}: no random draw`);
    }

    // (b) The back wall: across the enemy's line, the whole puddle inside the side walls; walking out of it
    for (const x of [0, PLAYER_MAX_X, PLAYER_MIN_X]) {
      const { sim, f } = duelRig(lineup);
      const [boar, cat] = [f[team], f[foeId]];
      boar.x = x;
      // (aimed at her spot as he throws; then she is gone from it)
      cat.x = x;
      throwRageMud(sim, boar);
      cat.x = x > 0 ? PLAYER_MIN_X : PLAYER_MAX_X;
      const events = stepUntil(sim, 240, () => puddlesOf(sim).length > 0);
      assert.equal(events.filter((e) => e.type === 'hit').length, 0, `${label}: it missed`);
      assert.equal(puddleEvents(events).length, 1, `${label}: one puddle off the back wall`);
      const [puddle] = puddlesOf(sim);
      assert.equal(puddle.z, foeBaseline(team), `${label}: on the enemy's baseline`);
      assert.ok(Math.abs(puddle.x) + R <= COURT_1V1.halfWidth + 1e-9, `${label}: inside the side walls`);
      assert.ok(Math.abs(puddle.x - x) <= 0.5 + R, `${label}: where it went out`);
      // In, then a step past its edge
      cat.x = puddle.x;
      liveTick(sim);
      assert.equal(cat.inMudPuddle, true, `${label}: standing in it`);
      const out = puddle.x > 0 ? -1 : 1;
      cat.x = puddle.x + out * (R - 1e-6);
      liveTick(sim);
      assert.equal(cat.inMudPuddle, true, `${label}: up to its very edge`);
      cat.x = puddle.x + out * (R + 1e-6);
      liveTick(sim);
      assert.equal(cat.inMudPuddle, false, `${label}: not past it`);
      liveTick(sim, { [foeId]: { ...IDLE, moveX: out } });
      close(Math.abs(cat.vx), FIGHTER_MOVE_SPEED, `${label}: full speed at once outside`);
      assert.equal(puddlesOf(sim).length, 1, `${label}: still there`);
    }
  }

  // (c) Overlapping puddles never stack; his own side, an airborne Cat and a Boar on his Rage dashes are not slowed
  {
    const { sim, f } = duelRig(['boar', 'cat']);
    const [boar, cat] = f;
    for (let i = 0; i < 2; i++) {
      cat.x = 0;
      throwRageMud(sim, boar);
      cat.x = PLAYER_MIN_X;
      stepTicks(sim, 10);
    }
    stepUntil(sim, 240, () => puddlesOf(sim).length >= 2);
    assert.equal(puddlesOf(sim).length, 2, 'Two throws, two puddles');
    cat.x = puddlesOf(sim)[0].x;
    liveTick(sim);
    liveTick(sim, { 1: { ...IDLE, moveX: 1 } });
    close(cat.vx, FIGHTER_MOVE_SPEED * BOAR_MUD_PUDDLE_SLOW_MULT, 'Two under her: no slower than one');
    boar.z = puddlesOf(sim)[0].z;
    boar.x = puddlesOf(sim)[0].x;
    liveTick(sim);
    assert.equal(boar.inMudPuddle, false, 'Never his own side');
    cat.x = puddlesOf(sim)[0].x;
    sim.startJump(cat, 1);
    liveTick(sim);
    assert.equal(cat.inMudPuddle, false, 'Not while she is in the air');
    sim.reset(['boar', 'cat'], 'playing', 'classic');
    assert.equal(puddlesOf(sim).length, 0, 'A reset clears them');
  }
  {
    const { sim, f } = duelRig(['boar', 'boar']);
    throwRageMud(sim, f[0]);
    f[1].x = PLAYER_MIN_X;
    stepUntil(sim, 240, () => puddlesOf(sim).length > 0);
    f[1].x = puddlesOf(sim)[0].x;
    liveTick(sim);
    assert.equal(f[1].inMudPuddle, true, 'A calm Boar in it');
    f[1].ultCooldown = 0;
    stepTicks(sim, 1, { 1: CAST_E });
    liveTick(sim, { 1: { ...IDLE, moveX: 1 } });
    assert.equal(f[1].inMudPuddle, false, 'Charging out of it');
    close(f[1].vx, FIGHTER_MOVE_SPEED, 'The mud has no hold on a Rage dash');
  }

  // (d) Blocked, it splashes where it was stopped; smashing through, only where it ends
  {
    // Two Mr. Eyeballs in its way: through the first, stopped by the second
    const { sim, f } = duelRig(['boar', 'witch']);
    assert.ok(sim.summonWinion(f[1]) && sim.summonWinion(f[1]), 'Two Mr. Eyeballs');
    const guards = sim.getState().winions.filter((w) => w.active);
    const boulder = throwRageMud(sim, f[0]);
    const whole = boulder.damage;
    f[1].x = PLAYER_MAX_X;
    const at = () => {
      const w = guards.find((g) => g.active);
      if (w) [w.x, w.z] = [boulder.x, -3];
      for (const g of guards) if (g !== w && g.active) g.x = PLAYER_MIN_X;
    };
    const events: SimEvent[] = [];
    for (let i = 0; i < 240 && alive(sim, boulder); i++) {
      at();
      events.push(...stepTicks(sim, 1));
      if (guards.filter((g) => g.active).length === 1) close(boulder.damage, whole / 2, 'Halved by the first');
    }
    assert.equal(events.filter((e) => e.type === 'winion_death').length, 2, 'It took both');
    assert.equal(puddlesOf(sim).length, 1, 'One puddle: none off the one it smashed through');
    close(puddlesOf(sim)[0].z, -3, 'Where the second stopped it');
  }
  for (const share of [0.5, 1]) {
    // A 1-hit Bone Wall breaks on contact and the boulder flies on, whatever its damage: no puddle there. One worn
    // down by a guard before it is stopped at its face, leaving the Mud Puddle there.
    const { sim, f } = duelRig(['boar', 'skelly_belly']);
    assert.ok(sim.summonBoneWall(f[1]), 'His Bone Wall');
    const wall = sim.getState().boneWalls.find((w) => w.active)!;
    f[0].x = f[1].x = wall.x;
    const boulder = throwRageMud(sim, f[0]);
    f[1].x = wall.x > 0 ? PLAYER_MIN_X : PLAYER_MAX_X;
    boulder.damage *= share;
    if (share < 1) boulder.winionsDestroyed = 1;
    const stops = wall.hitsLeft > 2 || share < 1;
    const holds = wall.hitsLeft > 2;
    const face = wall.z + wall.halfDepth;
    stepUntil(sim, 240, () => !alive(sim, boulder));
    assert.equal(wall.active, holds, holds ? 'The bones held' : 'Smashed');
    assert.equal(puddlesOf(sim).length, 1, 'One puddle either way');
    if (stops) close(puddlesOf(sim)[0].z, face, 'On the face that stopped it');
    else assert.ok(puddlesOf(sim)[0].z < wall.z - 1, 'Past the bones, where it ended');
  }

  // Never from a boulder thrown calm, on an enemy or the back wall, nor from any other warrior's ball
  {
    for (const foeX of [0, PLAYER_MAX_X]) {
      const { sim, f } = duelRig(['boar', 'cat']);
      f[0].x = 0;
      f[1].x = foeX;
      stepTicks(sim, 1, { 0: PRESS_Q });
      const boulder = sim.getState().projectiles.find((p) => p.ownerTeam === 0)!;
      const events = stepUntil(sim, 240, () => !alive(sim, boulder));
      assert.equal(events.some((e) => e.type === 'hit'), foeX === 0, 'It hit, or went out the back');
      assert.equal(puddleEvents(events).length, 0, 'A calm boulder leaves no puddle');
    }
    const { sim: plain, f: g } = duelRig(['cat', 'boar']);
    ballAt(plain, g[0], g[1].x, g[1], 2);
    assert.equal(puddleEvents(stepTicks(plain, 60)).length, 0, "Another warrior's ball leaves none");
  }

  // (e) 2v2: one boulder over both enemies leaves one puddle, slowing each of them, tagged with his slot
  {
    const { sim, f } = teamRig(['cat', 'boar', 'witch', 'cat']);
    const [a, boar, b] = f;
    a.x = -0.3;
    b.x = 0.3;
    boar.x = 0;
    const boulder = throwRageMud(sim, boar);
    boulder.x = 0;
    boulder.vx = 0;
    const events = stepUntil(sim, 240, () => puddlesOf(sim).length > 0);
    assert.equal(events.filter((e) => e.type === 'hit').length, 2, 'It hit both');
    assert.equal(puddlesOf(sim).length, 1, 'One puddle');
    assert.equal(ownerSlotOf(puddlesOf(sim)[0]), boar.id, 'His');
    clearHitstop(sim);
    liveTick(sim);
    assert.deepEqual([a.inMudPuddle, b.inMudPuddle, boar.inMudPuddle], [true, true, false], 'Both enemies in it');
  }

  // (f) Replays, with puddles live in the snapshot the guest takes over from
  const snap = assertReplays(
    ['boar', 'cat'],
    'standard',
    600,
    200,
    (t) => ({ 0: { ...IDLE, moveX: Math.sin(t / 25), ult: t === 60 }, 1: { ...IDLE, moveX: Math.cos(t / 40), ult: t % 240 === 100 } }),
    'Mud Puddles',
  );
  assert.ok((snap.mudPuddles ?? []).length > 0, 'Puddles were live in the snapshot');

  // (g) Drawn: over exactly the radius that slows, from landing to its last tick
  {
    const { positions } = mudSurface();
    let reach = 0;
    for (let i = 0; i < positions.length; i += 3) reach = Math.max(reach, Math.hypot(positions[i], positions[i + 2]));
    assert.ok(reach <= R + 1e-9 && reach > R * 0.97, `The mud reaches its radius, never past it (${reach} of ${R})`);
    assert.equal(mudPuddleFrame(BOAR_MUD_PUDDLE_DURATION_SEC).opacity, 1, 'Plainly there as it lands');
    for (let age = 0; age < BOAR_MUD_PUDDLE_DURATION_SEC; age += DT) {
      const { height, spread } = mudPuddleFrame(BOAR_MUD_PUDDLE_DURATION_SEC - age);
      assert.ok(height > 0 && spread > 0 && spread <= 1, 'Gushing out, never past its radius');
      if (age > 0.5) assert.ok(spread > 0.99, 'All the way out within half a second');
    }
    assert.ok(mudPuddleFrame(DT).opacity > 0.25, 'Still there on its last tick');
    assert.equal(mudPuddleFrame(0).opacity, 0, 'Gone once it is out');
    for (const blob of MUD_BLOBS) assert.ok(Math.hypot(blob.x, blob.z) + blob.size <= R + 1e-9, 'Its drips and drops too');
    // The breaking boulder: whole as it lands, every clod flung out at once and bouncing on the turf, all gone in MUD_BREAK_SEC
    const bit: MudBit = { x: 0, y: 0, z: 0, size: 0, spin: 0, vx: 0, vy: 0, vz: 0 };
    assert.equal(mudBurstZ(0), 0, 'Broken on an enemy: over the middle');
    for (const z of [P1_BASELINE_Z, P2_BASELINE_Z]) assert.ok(mudBurstZ(z) * z > 0, 'Off a back wall: at that wall');
    for (const burstZ of [0, mudBurstZ(P2_BASELINE_Z)]) {
      for (let i = 0; i < MUD_CLODS; i++) {
        assert.ok(mudClodFrame(7, i, 0, burstZ, false, bit).size > 0, 'The whole boulder breaks as it lands');
        const start = Math.hypot(bit.x, bit.z - burstZ);
        let low = Infinity;
        let bounced = false;
        for (let age = 0; age < MUD_BREAK_SEC; age += DT) {
          mudClodFrame(7, i, age, burstZ, false, bit);
          assert.ok(Number.isFinite(bit.x + bit.z) && bit.y > 0 && bit.size > 0, 'A clod over the turf');
          if (age > 0) assert.ok(Math.hypot(bit.x, bit.z - burstZ) > start, 'Flying out from the first frame');
          const fell = bit.y - bit.size * 0.6;
          if (low < 0.12 && fell > low + 0.02) bounced = true;
          low = Math.min(low, fell);
        }
        assert.ok(bounced, 'It bounces off the turf');
        assert.equal(mudClodFrame(7, i, MUD_BREAK_SEC, burstZ, false, bit).size, 0, 'Gone');
      }
      for (let i = 0; i < MUD_DROPS; i++) {
        assert.ok(mudDropFrame(7, i, 0.1, burstZ, false, bit).size > 0, 'Spatter');
        assert.equal(mudDropFrame(7, i, MUD_BREAK_SEC, burstZ, false, bit).size, 0, 'Gone too');
      }
    }
  }
  return `raging throws only: enemy hit, back wall & where a Mr. Eyeball or Bone Wall stops one, both sides; ${R} radius, ${BOAR_MUD_PUDDLE_DURATION_SEC}s (${lifeTicks} ticks), 0 damage, x${BOAR_MUD_PUDDLE_SLOW_MULT} speed inside, full on exit / expiry, no stacking; 2v2, snapshots & replays; drawn to scale`;
}

/**
 * 31. Boar's Rage and slows: the press lifts every slow on him (Ink keeps its damage), the temporary ones for
 * good, and none touches him while
 * he dashes; holding the midline he strafes at BOAR_RAGE_MOVE_SPEED_MULT, and a slow landing there works on
 * him, on top of it. Home again, only the permanent ones come back, all his Ink included;
 * and for as long as he is still swollen he moves at BOAR_RAGE_SWELL_MOVE_SPEED_MULT.
 */
export function verifyBoarRageSlows(): string {
  const HOLD = FIGHTER_MOVE_SPEED * BOAR_RAGE_MOVE_SPEED_MULT;
  const WALK: PlayerInput = { ...IDLE, moveX: 1 };
  assert.ok(BOAR_RAGE_MOVE_SPEED_MULT > 0 && BOAR_RAGE_MOVE_SPEED_MULT < 1, 'Slowed in the middle');
  const speedOf = (sim: Sim, boar: FighterState) => {
    boar.x = 0;
    liveTick(sim, { [boar.id]: WALK });
    return boar.vx;
  };
  const toMiddle = (sim: Sim, boar: FighterState) => {
    stepUntil(sim, 120, () => !boar.boarDashingMid);
    assert.ok(boar.boarRageTimer > 1 && !boar.boarDashingHome, 'Holding the midline');
  };

  // (an old slow that would still be running as he gets home)
  const oldSlow = 9;
  for (const boarId of [0, 1] as const) {
    const { sim, f } = duelRig(boarId === 0 ? ['boar', 'hentopius'] : ['hentopius', 'boar']);
    const [boar, hen] = [f[boarId], f[1 - boarId]];
    hen.x = PLAYER_MIN_X;
    close(speedOf(sim, boar), FIGHTER_MOVE_SPEED, 'Calm and clean: full speed');
    sim.applyStatus(boar, 'slowed', oldSlow);
    boar.inkStacks = 3;
    const inkOf = (stacks: number) => 1 - Math.min(INK_MAX_SLOW, INK_SLOW_PER_STACK * stacks);
    close(speedOf(sim, boar), FIGHTER_MOVE_SPEED * SLOW_SPEED_MULT * inkOf(3), 'A slow and Ink on him');

    // The press lifts them all
    boar.ultCooldown = 0;
    stepTicks(sim, 1, { [boarId]: CAST_E });
    assert.equal(boar.boarDashingMid, true, 'Charging in');
    assert.equal(boar.statuses.slowed, 0, 'Lifted');
    assert.equal(boar.inkStacks, 3, 'His Ink stacks (their damage) stay');
    assert.equal(sim.getState().fightersHud[boarId].slowed, false, 'HUD: not slowed');
    close(speedOf(sim, boar), FIGHTER_MOVE_SPEED, 'Nothing slows him on the dash');
    sim.stun(boar, 2, boar.x, boar.z);
    assert.equal(boar.statuses.stunned, 0, 'Nor can a stun land then');
    assert.equal(boar.statuses.slowed, 0, 'Nor can a slow land then');

    // In the middle: his own bulk, slows, and true stuns again
    toMiddle(sim, boar);
    close(speedOf(sim, boar), HOLD, 'Half speed holding the line');
    assert.equal(sim.getState().fightersHud[boarId].slowed, false, 'His bulk is no debuff');
    sim.applyStatus(boar, 'slowed', 0.2);
    assert.ok(boar.statuses.slowed > 0, 'A slow lands on him there');
    close(speedOf(sim, boar), HOLD * SLOW_SPEED_MULT, '...and works, on top');
    assert.equal(sim.getState().fightersHud[boarId].slowed, true, 'HUD: slowed');
    stepTicks(sim, 15);
    close(speedOf(sim, boar), HOLD, 'It runs out there too');
    sim.stun(boar, 0.2, boar.x, boar.z);
    assert.ok(boar.statuses.stunned > 0 && boar.statuses.slowed === 0, 'A true stun lands on him there without slowed');
    close(speedOf(sim, boar), 0, 'True stun immobilizes him on the midline');
    assert.equal(sim.getState().fightersHud[boarId].stunned, true, 'HUD: stunned');
    stepTicks(sim, 15);
    close(speedOf(sim, boar), HOLD, 'Full midline speed returns when stun ends');
    const puddle = { id: 999, ownerTeam: hen.team, x: 0, z: boar.z, timer: 1 };
    puddlesOf(sim).push(puddle);
    liveTick(sim);
    close(speedOf(sim, boar), HOLD * BOAR_MUD_PUDDLE_SLOW_MULT, 'Mud under him slows him');
    puddlesOf(sim).length = 0;
    liveTick(sim);

    // New Ink slows him by the new stack alone
    const glob = sim.spawnInkGlob(hen);
    glob.x = boar.x;
    glob.z = boar.z + Math.sign(hen.z - boar.z) * (boar.radius + 0.5);
    glob.vx = 0;
    stepUntil(sim, 30, () => boar.inkStacks > 3);
    assert.equal(boar.inkStacks, 4, 'A fourth stack');
    clearHitstop(sim);
    liveTick(sim);
    close(speedOf(sim, boar), HOLD * inkOf(1), 'Only the new one slows him there');

    // Home: the old slow is gone for good, every Ink stack's is back
    boar.boarRageTimer = DT / 2;
    stepUntil(sim, 120, () => boar.boarSwellTimer > 0);
    assert.equal(boar.statuses.slowed, 0, 'The old slow never comes back');
    liveTick(sim);
    const home = FIGHTER_MOVE_SPEED * inkOf(4);
    let swollen = 0;
    while (boar.boarSwellTimer > DT + 1e-6) {
      close(speedOf(sim, boar), home * BOAR_RAGE_SWELL_MOVE_SPEED_MULT, 'Home: slowed by all his Ink again, on top of his swell');
      swollen += 1;
    }
    assert.ok(Math.abs(swollen * DT - BOAR_RAGE_SWELL_AFTER_SEC) <= 4 * DT, 'As long as he is swollen');
    liveTick(sim);
    liveTick(sim);
    assert.ok(Math.abs(boar.radius - f[1 - boarId].radius) < 1e-9, 'His own size again');
    close(speedOf(sim, boar), home, '...and his own speed, but for the Ink');
    assert.equal(boar.inkSlowHeld, 0, 'Nothing held off any more');
  }

  // Cat's Tangled Yarn on the line he holds
  {
    const { sim, f } = duelRig(['boar', 'cat']);
    f[1].x = PLAYER_MIN_X;
    f[0].ultCooldown = 0;
    stepTicks(sim, 1, { 0: CAST_E });
    toMiddle(sim, f[0]);
    [f[1].yarnPatchX, f[1].yarnPatchZ, f[1].yarnPatchTimer] = [0, f[0].z, 2];
    speedOf(sim, f[0]);
    close(speedOf(sim, f[0]), HOLD * CAT_YARN_PATCH_SLOW_MULT, 'Tangled in the middle');
  }

  assertReplays(
    ['boar', 'hentopius'],
    'standard',
    600,
    120,
    (t) => ({ 0: { ...IDLE, moveX: Math.sin(t / 25), ult: t === 90 }, 1: { ...IDLE, moveX: Math.cos(t / 40) } }),
    'Rage slows',
  );
  return `the press ends every temporary slow and holds Ink's off (it keeps its damage) until he is home; none on the dashes; x${BOAR_RAGE_MOVE_SPEED_MULT} holding the midline and x${BOAR_RAGE_SWELL_MOVE_SPEED_MULT} while swollen after it; there a stun's slow, mud, yarn and new Ink all work on top; both sides, replays`;
}

/** Boar's depth with Iron Hide on: a step ahead of his baseline, his body never past the center line */
const hideDepth = (boar: Readonly<FighterState>): number =>
  Math.min(P1_BASELINE_Z, Math.max(boar.radius, P1_BASELINE_Z - BOAR_IRON_HIDE_STEP_FORWARD));

/**
 * 35. Boar's Iron Hide step: he walks BOAR_IRON_HIDE_STEP_FORWARD toward the opponents' half as it goes on, stands
 * there while it is on and walks back once it shatters or comes off, so raising it again and again never adds up.
 * A walk, never a jump, seeded RNG untouched, held by whatever roots him. Never past the center line, and on his
 * Rage line no hide moves him. (npm test runs this one again with a step far too long for his half.)
 */
export function verifyIronHideStep(): string {
  const WALK: PlayerInput = { ...IDLE, moveX: 1 };
  let slowest = 0;
  for (const format of ['1v1', '2v2'] as const) {
    for (const mode of ['standard', 'classic'] as const) {
      for (const team of [0, 1] as const) {
        const label = `${format} ${mode}, team ${team}`;
        const lineup =
          format === '2v2'
            ? team === 0 ? ['boar', 'cat', 'witch', 'demzo'] : ['cat', 'boar', 'demzo', 'witch']
            : team === 0 ? ['boar', 'cat'] : ['cat', 'boar'];
        const sim = new GameSimulation(lineup as unknown as Lineup);
        sim.reset(lineup as unknown as Lineup, 'playing', mode);
        sim.drainEvents();
        const boar = sim.getFighterById(team);
        const side = team === 0 ? 1 : -1;
        const depth = () => boar.z * side;
        const front = hideDepth(boar);
        const quiet = () => {
          for (const o of sim.getState().fighters) {
            o.throwLockout = o.qCooldown = o.ultCooldown = o.attackTimer = 99;
            if (o !== boar) o.wCooldown = 99;
          }
        };
        /** Lets him walk to `to`, checking every tick of it: always that way, never faster than his step */
        const walks = (to: number, what: string) => {
          const from = depth();
          const rng = sim.getState().rngState;
          let ticks = 0;
          while (depth() !== to) {
            const z = depth();
            quiet();
            liveTick(sim);
            const moved = (z - depth()) * Math.sign(from - to);
            assert.ok(moved > 0 && moved <= BOAR_IRON_HIDE_STEP_SPEED * DT + 1e-9, `${label}, ${what}: a walk, no jump (${moved})`);
            assert.ok(depth() >= boar.radius - 1e-9, `${label}, ${what}: his body on his own half`);
            assert.ok((ticks += 1) < 200, `${label}, ${what}: he gets there`);
          }
          assert.equal(sim.getState().rngState, rng, `${label}, ${what}: no randomness`);
          slowest = Math.max(slowest, ticks);
          quiet();
          stepTicks(sim, 20);
          assert.equal(depth(), to, `${label}, ${what}: and stays`);
        };
        assert.equal(depth(), P1_BASELINE_Z, `${label}: he starts on his baseline`);
        walks(front, 'the hide he starts with');
        // Three times over: always the same one step
        for (let n = 1; n <= 3; n++) {
          if (mode === 'classic') {
            boar.wCooldown = 0;
            liveTick(sim, { [team]: PRESS_W });
            assert.equal(boar.hideState, 'off');
          } else {
            boar.hideState = 'broken';
            boar.hideArmor = 0;
            boar.wCooldown = 99;
          }
          walks(P1_BASELINE_Z, `off (${n})`);
          boar.wCooldown = 0;
          const x = boar.x;
          liveTick(sim, mode === 'classic' ? { [team]: PRESS_W } : {});
          assert.equal(boar.hideState, 'up', `${label}: Iron Hide on`);
          walks(front, `on (${n})`);
          assert.equal(boar.x, x, `${label}: straight ahead`);
        }

        // Rage line lock: raised or raised again there, and on the way in, it never moves him off the line
        boar.ultCooldown = 0;
        liveTick(sim, { [team]: CAST_E });
        assert.ok(boar.boarDashingMid, `${label}: raging`);
        let flips = 0;
        for (let t = 0; boar.boarRageTimer > DT * 3; t++) {
          assert.ok(depth() >= BOAR_RAGE_HOLD_Z - 1e-9 || BOAR_RAGE_HOLD_Z > front, `${label}: never past the Rage line (${depth()})`);
          if (!boar.boarDashingMid) assert.equal(depth(), BOAR_RAGE_HOLD_Z, `${label}: held on it`);
          quiet();
          boar.wCooldown = 0;
          if (mode === 'standard' && t % 6 === 0) boar.hideState = 'off';
          const before = boar.hideState;
          if (mode === 'classic') {
            // (a fresh press every other tick: off, on, off, on...)
            liveTick(sim, { [team]: t % 2 === 0 ? PRESS_W : IDLE });
          } else {
            liveTick(sim);
          }
          if (before !== 'up' && boar.hideState === 'up') flips += 1;
        }
        assert.ok(flips > 10, `${label}: raised again and again on the line (${flips})`);
        // Home again he goes where the hide, on or off, has him stand, with no jump at the end of the charge
        const up = boar.hideState === 'up';
        stepUntil(sim, 200, () => boar.boarDashingHome);
        stepUntil(sim, 200, () => !boar.boarDashingHome);
        if (up && boar.hideState === 'up') close(depth(), Math.max(front, Math.min(P1_BASELINE_Z, hideDepth(boar))), `${label}: home, a step ahead`);
      }
    }
  }

  // Raised right by the center line (as if something had put him there): never over it, and back to his spot
  for (const team of [0, 1] as const) {
    const { sim, f } = duelRig(team === 0 ? ['boar', 'cat'] : ['cat', 'boar']);
    const boar = f[team];
    const side = team === 0 ? 1 : -1;
    boar.hideState = 'off';
    boar.z = side * boar.radius;
    boar.wCooldown = 0;
    liveTick(sim, { [team]: PRESS_W });
    assert.equal(boar.hideState, 'up');
    for (let t = 0; t < 120; t++) {
      assert.ok(boar.z * side >= boar.radius - 1e-9, 'His body never crosses the center line');
      liveTick(sim, { [team]: WALK });
      assert.ok(boar.x <= PLAYER_MAX_X, 'nor leaves the court');
    }
    assert.equal(boar.z * side, hideDepth(boar));
    assert.equal(boar.x, PLAYER_MAX_X, 'Against the side wall');
  }

  // Slows and roots: a slowed Boar steps slower, a rooted one waits
  {
    const { sim, f } = duelRig(['boar', 'cat']);
    f[0].statuses.slowed = 9;
    liveTick(sim);
    close(P1_BASELINE_Z - f[0].z, BOAR_IRON_HIDE_STEP_SPEED * SLOW_SPEED_MULT * DT, 'Slowed: a slower step');
    const z = f[0].z;
    f[0].knockbackFromX = f[0].knockbackTargetX = f[0].x;
    f[0].knockbackTimer = 5;
    stepTicks(sim, 5);
    assert.equal(f[0].z, z, 'Knocked about: no step');
  }

  assertReplays(
    ['boar', 'cat', 'witch', 'gods_knight'],
    'classic',
    420,
    64,
    (t) => ({ 0: { ...IDLE, moveX: Math.sin(t / 25), w: t % 60 === 0, ult: t === 150 }, 1: { ...IDLE, q: t % 40 === 5 }, 3: { ...IDLE, q: t % 50 === 9 } }),
    'Iron Hide step',
  );
  return `${BOAR_IRON_HIDE_STEP_FORWARD} asked, ${(P1_BASELINE_Z - hideDepth({ radius: FIGHTER_RADIUS } as FighterState)).toFixed(2)} taken in at most ${slowest} ticks, 3 times over with no creep; both formats, modes and teams; on the Rage line none; center line, walls, slows, roots; replays`;
}

/**
 * 36. What Boar's Iron Hide step does in a 2v2: a ball that would hit his teammate beside him meets him first, and
 * everything that aims at the closest enemy finds him once the step makes him the closest one, and his teammate
 * still when they are closer all the same. God's Hand, Hellfire and a Sunray hit both as ever.
 */
export function verifyIronHideBodyblock(): string {
  const report: string[] = [];
  const LINEUP: Lineup = ['boar', 'cat', 'demzo', 'witch'];
  /** Boar and Demzo on their baseline, his hide off, everyone's own skills quiet; `on` raises it and lets him step */
  const rig = (on: boolean, boarX: number, allyX: number, lineup: Lineup = LINEUP) => {
    const { sim, f } = teamRig(lineup);
    const [boar, foe, ally, foe2] = f;
    foe2.x = COURT_2V2.playerMaxX;
    foe.x = 0;
    boar.hideState = 'off';
    boar.x = boarX;
    ally.x = allyX;
    liveTick(sim);
    assert.equal(boar.z, ally.z, 'Aligned on the baseline');
    if (on) {
      boar.wCooldown = 0;
      liveTick(sim, { 0: PRESS_W });
      stepUntil(sim, 60, () => boar.z === hideDepth(boar));
      close(ally.z - boar.z, BOAR_IRON_HIDE_STEP_FORWARD, 'A step ahead of his teammate');
    }
    return { sim, boar, foe, ally, foe2 };
  };

  // A ball in both their lanes, his teammate's a little more: theirs with no step, his with it
  for (const on of [false, true]) {
    const { sim, boar, foe, ally } = rig(on, 0.35, -0.2);
    const ball = ballAt(sim, foe, 0, ally, 4);
    const hp = [boar.hp, ally.hp];
    const armor = boar.hideArmor;
    stepUntil(sim, 120, () => !alive(sim, ball));
    clearHitstop(sim);
    if (on) {
      assert.equal(ally.hp, hp[1], 'Hide on: his teammate is unhit');
      assert.equal(boar.hp + boar.hideArmor, hp[0] + armor - Math.min(ball.damage, armor), 'he took it, on his armor');
      assert.ok(boar.hideArmor < armor);
    } else {
      assert.equal(ally.hp, hp[1] - ball.damage, 'Hide off: the ball is his teammate\'s');
      assert.equal(boar.hp, hp[0]);
    }
  }
  report.push('a ball over both is his');

  // Closest target: [where Boar and his teammate stand, who is the closest once he has stepped forward]
  const FAR = COURT_2V2.playerMaxX;
  const cases = [
    { name: 'even', boarX: 1.6, allyX: -1.5, foeX: 0, first: 'demzo', then: 'boar' },
    { name: 'his teammate closer all the same', boarX: FAR, allyX: -1.5, foeX: -1.5, first: 'demzo', then: 'demzo' },
  ] as const;
  for (const c of cases) {
    for (const on of [false, true]) {
      const want = on ? c.then : c.first;
      const label = `${c.name}, hide ${on ? 'on' : 'off'}`;
      const setUp = (lineup: Lineup) => {
        const r = rig(on, c.boarX, c.allyX, lineup);
        r.foe.x = c.foeX;
        return { ...r, aimed: want === 'boar' ? r.boar : r.ally };
      };
      const near = (a: FighterState, b: FighterState) => Math.hypot(a.x - b.x, a.z - b.z);
      {
        const { sim, foe, boar, ally, aimed } = setUp(LINEUP);
        assert.equal(near(foe, boar) < near(foe, ally), want === 'boar', `${label}: who is really closest`);
        assert.equal(sim.getOpponent(foe), aimed, `${label}: the enemy picked`);
        // Cat's Tangled Yarn, lobbed from the top of her leap
        foe.ultCooldown = 0;
        liveTick(sim, { 1: CAST_E });
        stepUntil(sim, 90, () => foe.yarnLobTimer > 0);
        close(foe.yarnPatchX, aimed.x, `${label}: Cat's yarn`, 0.05);
        close(foe.yarnPatchZ, aimed.z, `${label}: Cat's yarn, at their depth`);
      }
      {
        // God's Hand comes down right on whoever it picked, at their depth
        const { sim, foe, aimed } = setUp(['boar', 'gods_knight', 'demzo', 'witch']);
        foe.ultCooldown = 0;
        liveTick(sim, { 1: CAST_E });
        const hand = sim.getState().skillEntities.find((e) => e.skillId === 'gods_hand');
        assert.ok(hand, 'God\'s Hand cast');
        close(hand.position.x, aimed.x, `${label}: God's Hand`);
        close(hand.position.z, aimed.z, `${label}: God's Hand, at their depth`);
      }
      {
        // A Hex Bolt from the Ritual Circle, angled at its target
        const { sim, foe, aimed } = setUp(['boar', 'witch', 'demzo', 'cat']);
        foe.ultCooldown = 0;
        liveTick(sim, { 1: CAST_E });
        foe.qCooldown = foe.throwLockout = 0;
        clearHitstop(sim);
        liveTick(sim, { 1: PRESS_Q });
        const hex = sim.getState().projectiles.find((p) => p.visualType === 'witch_hex');
        assert.ok(hex, 'Hex Bolt thrown');
        close(hex.x + (hex.vx / hex.vz) * (aimed.z - hex.z), aimed.x, `${label}: Hex Bolt`, 0.02);
      }
    }
  }
  report.push('Cat yarn, God\'s Hand and Hex Bolt pick the closest: him after the step when even, his teammate when still closer');

  // Hits on an area, or that pierce: both of them, at both depths
  for (const kind of ['gods_hand', 'hellfire_firestorm', 'sunray'] as const) {
    const caster = kind === 'gods_hand' ? 'gods_knight' : kind === 'sunray' ? 'sun' : 'demzo';
    const { sim, boar, foe, ally } = rig(true, 0.3, -0.3, ['boar', caster, 'hentopius', 'witch']);
    toughen(ally);
    foe.ultCooldown = 0;
    const start = [boar.hideArmor + boar.hp, ally.hp];
    const hurt = () => boar.hp + boar.hideArmor < start[0] && ally.hp < start[1];
    stepUntil(sim, 1, () => false, { 1: CAST_E });
    stepUntil(sim, 400, hurt);
    assert.ok(hurt(), `${kind}: both hit (Boar ${boar.hp} + ${boar.hideArmor}, his teammate ${ally.hp})`);
  }
  report.push("God's Hand, Hellfire and Sunray hit both");
  return report.join('; ');
}

/**
 * 37. God's Hand in a 2v2 locks onto the closest living enemy on the cast (1v1: scripts/verify-skill-entity.ts),
 * from either side, whichever slot he is in and however far the other one stands, and stays right there: neither he
 * walking off nor the other enemy walking up moves it. Whoever is in its zone as it lands is hit, the one it locked
 * onto or not, and nobody else. A knocked-out enemy is never picked, however close he lay; with him or its caster
 * knocked out while it falls, it still lands there. The edge zone and the punch keep their place by the wider
 * court's walls. The AI's own view names that same enemy (handLock), whoever the
 * AI is playing, with a Skelly Belly teammate's Requiem as its fall's pace; nobody without the skill has one.
 */
export function verifyGodsHandTeamLock(): string {
  const report: string[] = [];
  const REACH = GODS_HAND_RADIUS + FIGHTER_RADIUS;
  const edgeX = courtLandmarkX(GODS_HAND_EDGE_X, COURT_2V2);
  const punchX = courtLandmarkX(GODS_HAND_PUNCH_X, COURT_2V2);
  assert.ok(edgeX > GODS_HAND_EDGE_X && punchX > GODS_HAND_PUNCH_X, 'The wider court stretches both');
  const landTick = Math.round(GODS_HAND_TELEGRAPH_SEC / DT);

  /** God's Knight in `slot` at `gkX`, the two enemies (slot order) at `foeX`, everyone's HP out of the way */
  const rig = (slot: 1 | 2, gkX: number, foeX: readonly [number, number]) => {
    const lineup: Lineup = slot === 2 ? ['demzo', 'cat', 'gods_knight', 'witch'] : ['cat', 'gods_knight', 'witch', 'demzo'];
    const { sim, f } = teamRig(lineup);
    const gk = f[slot];
    const foes = f.filter((x) => x.team !== gk.team);
    toughen(...f);
    gk.x = gkX;
    foes.forEach((x, k) => (x.x = foeX[k]));
    gk.ultCooldown = 0;
    return { sim, gk, foes };
  };
  const handOf = (sim: Sim) => sim.getState().skillEntities.find((e) => e.skillId === 'gods_hand');

  let casts = 0;
  for (const slot of [2, 1] as const) {
    // [God's Knight, the near enemy, the far one]
    for (const [gkX, nearX, farX] of [[0, 1, -3], [-3, -1.2, 2.5], [2.5, 2.9, -0.4], [4.2, 0.5, -2]]) {
      // The nearer one in either slot
      for (const near of [0, 1] as const) {
        const label = `Slot ${slot} at ${gkX}, enemies ${nearX} / ${farX} away (the nearer in their slot ${near + 1})`;
        const { sim, gk, foes } = rig(slot, gkX, near === 0 ? [nearX, farX] : [farX, nearX]);
        const target = foes[near];
        const other = foes[1 - near];
        assert.ok(Math.abs(target.x - gk.x) < Math.abs(other.x - gk.x), `${label}: who is closer`);
        const view = teamAiView(sim.getState(), slot);
        assert.equal(view.handLock?.foe.id, target.id, `${label}: the AI knows whom it would lock onto`);
        liveTick(sim, { [slot]: CAST_E });
        const hand = handOf(sim);
        assert.ok(hand, `${label}: cast`);
        assert.deepEqual([hand.position.x, hand.position.z], [target.x, target.z], `${label}: on the closest enemy`);
        assert.equal(hand.data.edge, 0);
        // He walks off, and the other one walks up to God's Knight, now the closer of the two
        const away = nearX - farX > 0 === nearX < COURT_2V2.playerMaxX - REACH - 0.6 ? Math.sign(nearX - farX) : Math.sign(farX - nearX);
        const lock = { ...hand.position };
        const hp = foes.map((x) => x.hp);
        let hit: boolean | undefined;
        let under: boolean[] = [];
        for (let at = 2; at <= landTick + 5; at++) {
          // (where they stand as it lands: they walk before it strikes)
          const events = liveTick(sim, { [target.id]: { ...IDLE, moveX: away }, [other.id]: { ...IDLE, moveX: Math.sign(gk.x - other.x) } });
          const live = handOf(sim);
          if (live) assert.deepEqual({ ...live.position }, lock, `${label}: it never moves (tick ${at})`);
          const impact = events.find((e): e is HandImpactEvent => e.type === 'gods_hand_impact');
          if (impact) {
            assert.equal(at, landTick, `${label}: on time`);
            hit = impact.hit;
            under = foes.map((x, k) => (x.hp < hp[k] ? true : Math.abs(x.x - lock.x) < REACH - 0.01));
          }
        }
        assert.notEqual(hit, undefined, `${label}: it landed`);
        assert.equal(target.hp, target.maxHp, `${label}: he walked out from under it`);
        assert.equal(hit, under.some(Boolean), `${label}: whoever stands there as it lands is hit, nobody else`);
        assert.equal(other.hp, under[1 - near] ? other.maxHp - GODS_HAND_DAMAGE : other.maxHp, `${label}: the other enemy`);
        casts += 1;
      }
    }
  }
  report.push(`${casts} casts on the closest enemy, never moving, hitting whoever stands there as it lands`);

  // The closest one knocked out: the one still up, however far
  for (const near of [0, 1] as const) {
    const { sim, gk, foes } = rig(2, 0, near === 0 ? [0.8, -3.6] : [-3.6, 0.8]);
    knockOut(sim, foes[near], gk);
    clearHitstop(sim);
    foes[1 - near].x = -2.9;
    assert.equal(teamAiView(sim.getState(), 2).handLock?.foe.id, foes[1 - near].id, 'The AI knows it too');
    liveTick(sim, { 2: CAST_E });
    const hand = handOf(sim);
    assert.ok(hand);
    assert.equal(hand.position.x, foes[1 - near].x, 'A knocked-out enemy is never picked');
  }
  report.push('a knocked-out one never picked');

  // Either of the two knocked out while it falls: it still lands where it was aimed, on whoever stands there by then
  for (const fallen of ['The enemy it locked onto', "God's Knight"] as const) {
    const { sim, gk, foes } = rig(2, 0, [1, 3.2]);
    const [target, other] = foes;
    const from = sim.getState().tick;
    liveTick(sim, { 2: CAST_E });
    const hand = handOf(sim);
    assert.ok(hand);
    const lock = { ...hand.position };
    if (fallen === "God's Knight") knockOut(sim, gk, other);
    else knockOut(sim, target, gk);
    let impact: HandImpactEvent | undefined;
    while (impact === undefined && sim.getState().tick - from < landTick + 5) {
      const under = Math.abs(other.x - lock.x) < 0.1;
      const events = liveTick(sim, under ? {} : { [other.id]: { ...IDLE, moveX: Math.sign(lock.x - other.x) } });
      impact = events.find((e): e is HandImpactEvent => e.type === 'gods_hand_impact');
    }
    assert.ok(impact, `${fallen} knocked out while it falls: it still lands`);
    assert.equal(sim.getState().tick - from, landTick, `${fallen} knocked out while it falls: on time`);
    assert.deepEqual([impact.x, impact.z, impact.hit], [lock.x, lock.z, true], `${fallen} knocked out while it falls: where it was aimed`);
    assert.equal(other.hp, other.maxHp - GODS_HAND_DAMAGE, `${fallen} knocked out while it falls: on the other enemy, who walked under it`);
  }
  report.push('landing where it was aimed with either of the two knocked out meanwhile');

  // The edge punch, at the wider court's own landmarks
  for (const side of [-1, 1] as const) {
    for (const [x, edge] of [[side * (edgeX - 0.01), 0], [side * edgeX, side], [side * COURT_2V2.playerMaxX, side]] as const) {
      const { sim, foes } = rig(2, side * 2, [x, -side * 4]);
      liveTick(sim, { 2: CAST_E });
      const hand = handOf(sim);
      assert.ok(hand);
      assert.equal(hand.data.edge, edge, `Closest enemy at ${x}: ${edge === 0 ? 'the slam' : 'the punch at that wall'}`);
      close(hand.position.x, edge === 0 ? x : side * punchX, `Closest enemy at ${x}: where it strikes`);
      stepUntil(sim, landTick + 60, () => foes[0].hp < foes[0].maxHp);
      assert.ok(foes[0].hp < foes[0].maxHp, 'He stayed: hit');
      assert.equal(foes[1].hp, foes[1].maxHp, 'His teammate across the court is not');
    }
  }
  report.push(`edge punch from ${edgeX.toFixed(2)} out, landing at ${punchX.toFixed(2)}`);

  // The AI's view: the pace of its fall, and nobody else carries the read
  {
    const { sim, skelly } = requiemRig(['skelly_belly', 'cat', 'gods_knight', 'witch']);
    assert.equal(teamAiView(sim.getState(), 2).handLock?.pace, REQUIEM_SKELETON_SPEED_MULT, "A teammate's Requiem: its pace");
    for (const slot of [0, 1, 3] as const) assert.equal(teamAiView(sim.getState(), slot).handLock, undefined, "Not his skill: no read");
    sim.toggleSkellyRequiem(skelly);
    stepTicks(sim, lingerSteps() + 1);
    assert.equal(teamAiView(sim.getState(), 2).handLock?.pace, 1, 'Requiem over: unhurried');
  }

  // His AI judges the enemy it would lock onto, not the one the AI is on
  {
    /** Whether the teacher casts while it is on the far enemy, the Witch */
    const casts = (near: 'held' | 'raging' | 'down', far: 'held' | 'free'): boolean => {
      const { sim, f } = teamRig(['demzo', near === 'raging' ? 'boar' : 'cat', 'gods_knight', 'witch']);
      const [demzo, close1, gk, witch] = f;
      toughen(...f);
      for (const x of f) x.throwLockout = x.attackTimer = x.wCooldown = 99;
      demzo.ultCooldown = witch.ultCooldown = 99;
      gk.x = 0;
      close1.x = 0.8;
      witch.x = -3.6;
      if (near === 'down') knockOut(sim, close1, gk);
      // (no AI casts in the first moments of a match)
      stepTicks(sim, 50);
      if (near === 'raging') {
        close1.ultCooldown = 0;
        stepTicks(sim, 30, { 1: CAST_E });
        assert.ok(sim.getState().fightersHud[1].boarRaging, 'He rages');
      } else if (near === 'held') sim.stun(close1, 1, close1.x, close1.z);
      if (far === 'held') sim.stun(witch, 1, witch.x, witch.z);
      gk.ultCooldown = 0;
      clearHitstop(sim);
      liveTick(sim);
      const view = duelView(sim.getState(), gk, witch, []);
      assert.equal(view.handLock?.foe.id, near === 'down' ? witch.id : close1.id, 'Whom it would lock onto');
      return computeTeacherAiInput(view, gk.team).ult;
    };
    assert.equal(casts('held', 'free'), true, 'The closest enemy held, the AI on the other: cast');
    assert.equal(casts('raging', 'held'), false, 'The closest a raging Boar behind full armor: not cast, whoever else is held');
    assert.equal(casts('down', 'held'), true, 'The closest knocked out: the other one held, cast');
    report.push("his AI casts by the enemy it locks onto, not the one it is on");
  }
  return report.join('; ');
}

/** Every clock on a fighter: cooldowns, cast, channel and stance timers (never where anything is) */
const FIGHTER_CLOCK = /(Timer|Cooldown|Lockout|Time|Charge)$/;

/**
 * 38. Requiem speeds up what moves, never a clock. Matches with it ON and OFF, on the same inputs, stay tick for
 * tick the same on every one of these:
 *  - each warrior as Skelly Belly's teammate, throwing and casting Q / W / E all the while, Auto and Classic: all of
 *    their cooldowns, attack cycles, cast and channel timers (Hellfire's wind-up, the Speed of Sound charge, Sunray,
 *    Rage, a Cat Leap and its yarn...), how old each of their skill entities is and how long it lasts (God's Hand
 *    apart, whose fall it does speed up: 18), and their Winions' beat and age;
 *  - an enemy's, all the more;
 *  - his own Q / W cooldowns, a Skeleton's swings once latched on, a Skull Marker's flight, burying and lifespan, and
 *    how long his Bone Wall stands.
 */
export function verifyRequiemClocks(): string {
  const clocksOf = (f: FighterState): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const [key, value] of Object.entries(f)) {
      // (his own Requiem's countdowns are what it is made of; a flash on whoever is hit is drawn, not a clock)
      if (typeof value === 'number' && FIGHTER_CLOCK.test(key) && !/^skelly|^hitFlash/.test(key)) out[key] = value;
    }
    return out;
  };
  const TICKS = 480;
  const tally = new Set<string>();
  let compared = 0;

  for (const mode of ['classic', 'standard'] as const) {
    for (const ally of PLAYABLE_WARRIOR_IDS) {
      if (ally === 'skelly_belly') continue;
      const label = `${mode === 'classic' ? 'Classic' : 'Auto'}, ${ally}`;
      const run = (requiem: boolean): string[] => {
        const { sim, f } = teamRig(['skelly_belly', 'boar', ally, 'cat'], mode);
        const [skelly, foe, mate, foe2] = f;
        toughen(...f);
        // The enemies in one far corner with nothing of their own to throw, Skelly Belly in the other
        skelly.x = COURT_2V2.playerMinX;
        mate.x = -1.5;
        foe.x = foe2.x = COURT_2V2.playerMaxX;
        const quiet = () => {
          for (const x of [skelly, foe, foe2]) x.attackTimer = x.wCooldown = 9;
        };
        quiet();
        if (requiem) sim.toggleSkellyRequiem(skelly);
        const seen: string[] = [];
        for (let at = 1; at <= TICKS; at++) {
          quiet();
          liveTick(sim, { 2: { ...IDLE, q: at % 9 === 0, w: at % 50 === 10, ult: at >= 30 && at < 100 ? true : at % 60 === 0 } });
          const clocks = clocksOf(mate);
          for (const [key, value] of Object.entries(clocks)) if (value > 0) tally.add(key);
          seen.push(
            JSON.stringify({
              mate: clocks,
              // (a hop back starts as the shot or the fist lands: sooner, as it should)
              foe: { ...clocksOf(foe), attackTimer: 0, wCooldown: 0, knockbackTimer: 0 },
              entities: sim
                .getState()
                .skillEntities.filter((e) => e.ownerId === mate.id && e.skillId !== 'gods_hand')
                .map((e) => [e.skillId, e.state, e.elapsed, e.duration]),
              winions: sim
                .getState()
                .winions.filter((w) => w.active && ownerSlotOf(w) === mate.id)
                .map((w) => [w.age, w.attackTimer, w.spitTimer]),
            }),
          );
        }
        assert.equal(skelly.skellyRequiem, requiem, `${label}: Requiem ${requiem ? 'ON' : 'OFF'} throughout`);
        return seen;
      };
      const on = run(true);
      const off = run(false);
      const drift = on.findIndex((x, k) => x !== off[k]);
      if (drift >= 0) assert.deepEqual(JSON.parse(on[drift]), JSON.parse(off[drift]), `${label}: a clock Requiem moved (live tick ${drift + 1})`);
      compared += 1;
    }
  }
  for (const key of ['qCooldown', 'wCooldown', 'ultCooldown', 'attackTimer', 'sosCharge', 'demzoHellfireCastTimer', 'sunrayTimer', 'yarnLobTimer', 'yarnPatchTimer', 'boarRageTimer', 'witchRitualTime', 'speedOfSoundTimer']) {
    assert.ok(tally.has(key), `${key} ran in these matches`);
  }

  // His own: hands' cooldowns, latched swings, a skull's life, his wall's
  const own = (requiem: boolean) => {
    const { sim, f, skelly } = requiemRig(['skelly_belly', 'cat', 'hentopius', 'witch'], false);
    const [, cat, , witch] = f;
    toughen(...f);
    cat.x = 2;
    witch.x = 4;
    skelly.wCooldown = skelly.qCooldown = 0;
    assert.ok(sim.summonBoneWall(skelly), 'Bone Wall up');
    const wall = sim.getState().boneWalls.find((w) => w.active);
    // One Skeleton already on the Cat; nearer skulls for the Requiem to raise, the watched one far off
    scenarioPrivates(sim).spawnSkeleton(skelly.id, cat.x, cat.z + cat.radius + SKELETON_RADIUS + 0.1, 'q', false, 0);
    const skel = skeletonsOf(sim, skelly.id)[0];
    for (let k = 0; k < 6; k++) scenarioPrivates(sim).spawnSkullMarker(skelly.id, skelly.x + 0.3 * k, skelly.z - 1);
    scenarioPrivates(sim).spawnSkullMarker(skelly.id, 3.5, cat.z + 2);
    const skull = skullsOf(sim, skelly.id).find((s) => s.x === 3.5);
    assert.ok(wall && skel && skull, 'All there');
    // (on foot it does hurry: Requiem starts once it is on her)
    const skelId = skel.id;
    for (let k = 0; k < 60 && !skel.latched; k++) liveTick(sim);
    assert.ok(skel.latched, 'Latched onto the Cat');
    if (requiem) sim.toggleSkellyRequiem(skelly);
    const seen: unknown[] = [];
    let swings = 0;
    for (let at = 1; at <= 150; at++) {
      liveTick(sim);
      const alive = skel.active && skel.id === skelId;
      if (alive) swings = Math.max(swings, skel.hitCount);
      seen.push({
        cooldowns: [skelly.qCooldown, skelly.wCooldown],
        swing: alive ? [skel.latched, skel.swingTimer, skel.hitCount] : 'gone',
        skull: [skull.active, skull.state, skull.airTimer, skull.transitionTimer, skull.lifeTimer],
        wall: [wall.active, wall.age, wall.maxDuration],
      });
    }
    assert.ok(swings > 0, 'It swung');
    assert.ok(skull.active && skull.state === 'skull' && skull.lifeTimer > 0, 'The far skull lies buried, its lifespan running');
    return { seen, raised: skeletonsOf(sim, skelly.id).filter((s) => s.revived).length };
  };
  const on = own(true);
  const off = own(false);
  assert.ok(on.raised > 0 && off.raised === 0, 'Requiem did its work meanwhile');
  assert.deepEqual(on.seen, off.seen, 'His cooldowns, a latched swing, a far skull and his wall: tick for tick the same');
  return `${compared} teammate kits (Auto and Classic, ${TICKS} live ticks, ${tally.size} clocks run) and his own swings, skulls, wall and cooldowns: tick for tick the same with Requiem ON and OFF`;
}

/**
 * 34. Boar's armor bonus: Iron Hide and Rage hold their base armor in any 1v1, Auto or Classic, and base + bonus
 * in any 2v2 (the same in both modes). The same for the hide he starts with, one raised
 * again after a shatter and every Rage, for every Boar in the match, and for what each really soaks.
 */
export function verifyBoarArmorBonus(): string {
  const report: string[] = [];
  for (const format of ['1v1', '2v2'] as const) {
    for (const mode of ['standard', 'classic'] as const) {
      const label = `${format} ${mode === 'classic' ? 'Classic' : 'Auto'}`;
      const bonus = format === '2v2' ? 1 : 0;
      const hide = IRON_HIDE_ARMOR + bonus * BOAR_IRON_HIDE_ARMOR_BONUS;
      const rage = BOAR_RAGE_SHIELD + bonus * BOAR_RAGE_ARMOR_BONUS;
      const lineup = format === '2v2' ? (['boar', 'cat', 'hentopius', 'boar'] as const) : (['boar', 'cat'] as const);
      for (const slot of format === '2v2' ? [0, 3] : [0]) {
        const sim = new GameSimulation(['cat', 'cat']);
        sim.reset(lineup as unknown as Lineup, 'playing', mode);
        sim.drainEvents();
        const boar = sim.getFighterById(slot);
        const foe = sim.getFighterById(slot === 0 ? 1 : 0);
        const others = lineup.map((_, s) => sim.getFighterById(s)).filter((o) => o.id !== slot);
        // Nothing but what the test throws: nobody else's skills or auto-attacks
        const quiet = () => {
          for (const o of others) o.throwLockout = o.qCooldown = o.wCooldown = o.ultCooldown = 99;
          boar.throwLockout = boar.qCooldown = 99;
        };
        /** One ball of `damage` into him */
        const hit = (damage: number) => {
          clearHitstop(sim);
          quiet();
          const ball = ballAt(sim, foe, boar.x, boar, 0);
          ball.damage = damage;
          stepUntil(sim, 5, () => !alive(sim, ball));
          assert.ok(!alive(sim, ball), `${label}: the ball landed`);
        };
        quiet();
        const hud = () => sim.getState().fightersHud[slot];
        assert.equal(boar.hideState, 'up');
        assert.equal(boar.hideArmor, hide, `${label}: the Iron Hide he starts with`);
        liveTick(sim);
        assert.deepEqual([hud().hideArmorMax, hud().rageShieldMax], [hide, rage], `${label}: full HUD bars`);

        // It soaks exactly that much: one short leaves 1, one more shatters it, and his HP is untouched
        hit(hide - 1);
        assert.deepEqual([boar.hideArmor, boar.hideState, boar.hp], [1, 'up', boar.maxHp], `${label}: 1 armor left`);
        hit(1);
        assert.equal(boar.hideArmor, 0);
        assert.notEqual(boar.hideState, 'up', `${label}: shattered`);
        assert.equal(boar.hp, boar.maxHp);

        // Raised again (by itself in Auto, on a press in Classic): full, bonus in
        clearHitstop(sim);
        quiet();
        boar.wCooldown = 0;
        stepUntil(sim, 10, () => boar.hideState === 'up', { [slot]: mode === 'classic' ? PRESS_W : IDLE });
        assert.equal(boar.hideArmor, hide, `${label}: a fresh Iron Hide`);

        // Rage, twice, holding the line with the hide gone: the shield alone, to its last point
        for (const nth of ['first', 'second']) {
          clearHitstop(sim);
          stepTicks(sim, 2);
          quiet();
          boar.ultCooldown = 0;
          liveTick(sim, { [slot]: CAST_E });
          assert.ok(boar.boarDashingMid, `${label}: raging`);
          assert.equal(boar.boarRageShield, rage, `${label}: the ${nth} Rage`);
          stepUntil(sim, 120, () => !boar.boarDashingMid);
          boar.hideState = 'broken';
          boar.hideArmor = 0;
          boar.wCooldown = 99;
          hit(rage - 1);
          assert.deepEqual([boar.boarRageShield, boar.hp], [1, boar.maxHp], `${label}: 1 Rage armor left`);
          hit(1);
          assert.equal(boar.boarRageShield, 0);
          assert.equal(boar.hp, boar.maxHp);
          stepUntil(sim, 30, () => boar.boarDashingHome);
          assert.ok(boar.boarDashingHome && boar.boarRageTimer <= 0, `${label}: its end ends the Rage`);
          stepUntil(sim, 120, () => !boar.boarDashingHome);
        }
        for (const o of others) assert.equal(o.boarArmorBonus, o.warriorId === 'boar' && bonus ? true : undefined, `${label}: Boars only`);
      }

      // Replays: fresh, on a reused simulation (left in the other format or mode), and from a snapshot mid-Rage
      const snap = assertReplays(
        lineup,
        mode,
        420,
        110,
        (t) => ({ 0: { ...IDLE, moveX: Math.sin(t / 25), ult: t === 90, w: t === 200 }, 1: { ...IDLE, q: t % 40 === 5 } }),
        `Boar's armor, ${label}`,
      );
      assert.ok(snap.fighters[0].boarRageShield > 0, 'The snapshot was taken mid-Rage');
      report.push(`${label} ${hide} / ${rage}`);
    }
  }
  const boar = getWarriorDefinition('boar');
  assert.ok(boar.secondary!.description.includes(`${IRON_HIDE_ARMOR + BOAR_IRON_HIDE_ARMOR_BONUS} in 2v2)`), 'His kit says it');
  assert.ok(boar.ultimate.description.includes(`${BOAR_RAGE_SHIELD + BOAR_RAGE_ARMOR_BONUS} in 2v2)`), 'for Rage too');
  return `Iron Hide / Rage: ${report.join(', ')}; soaked to the last point, raised again full, replays`;
}

/**
 * 35. A Bone Wall rises with its base hit count in any 1v1, Auto or Classic, and base + bonus in any 2v2 (both modes,
 * both teams): the wall itself, its HUD, and what it really absorbs, hit by hit regardless of damage.
 */
export function verifyBoneWallHpBonus(): string {
  const report: string[] = [];
  for (const format of ['1v1', '2v2'] as const) {
    for (const mode of ['standard', 'classic'] as const) {
      const label = `${format} ${mode === 'classic' ? 'Classic' : 'Auto'}`;
      const full = BONE_WALL_MAX_HITS + (format === '2v2' ? BONE_WALL_HITS_BONUS : 0);
      const lineup = format === '2v2' ? (['skelly_belly', 'cat', 'hentopius', 'skelly_belly'] as const) : (['skelly_belly', 'cat'] as const);
      for (const slot of format === '2v2' ? [0, 3] : [0]) {
        // One reused simulation, left in the other format first: the hit count goes by the match being played
        const sim = new GameSimulation(['cat', 'cat']);
        if (format === '1v1') sim.reset(['skelly_belly', 'cat', 'hentopius', 'boar'] as unknown as Lineup, 'playing', mode);
        sim.reset(lineup as unknown as Lineup, 'playing', mode);
        sim.drainEvents();
        const skelly = sim.getFighterById(slot);
        const foe = sim.getFighterById(slot === 0 ? 1 : 0);
        const quiet = () => {
          for (let s = 0; s < lineup.length; s++) {
            const o = sim.getFighterById(s);
            o.throwLockout = o.qCooldown = o.wCooldown = o.ultCooldown = 99;
          }
        };
        const raise = () => {
          assert.ok(sim.summonBoneWall(skelly), `${label}: raised`);
          const up = sim.getState().boneWalls.find((w) => w.active && ownerSlotOf(w) === slot)!;
          up.maxDuration = 999;
          return up;
        };
        /** One ball of `damage` into the wall */
        const hit = (wall: { x: number; z: number }, damage: number) => {
          clearHitstop(sim);
          quiet();
          const ball = ballAt(sim, foe, wall.x, skelly, 0);
          ball.z = wall.z - Math.sign(ball.vz) * 1.5;
          ball.damage = damage;
          stepUntil(sim, 120, () => !alive(sim, ball));
          assert.ok(!alive(sim, ball), `${label}: the wall stopped the ball`);
        };
        quiet();
        const wall = raise();
        assert.deepEqual([wall.hitsLeft, wall.maxHits], [full, full], `${label}: a fresh wall`);
        liveTick(sim);
        const hud = sim.getState().fightersHud[slot];
        assert.deepEqual([hud.boneWallHits, hud.boneWallMaxHits], [full, full], `${label}: its HUD`);
        for (let k = full; k > 1; k--) {
          hit(wall, 18);
          assert.deepEqual([wall.active, wall.hitsLeft, wall.maxHits], [true, k - 1, full], `${label}: ${k - 1} hit(s) left`);
        }
        // Final hit (even a high-damage 18-dmg shot) breaks the wall and is completely absorbed
        hit(wall, 18);
        assert.equal(wall.active, false, `${label}: broken on its last hit`);
        assert.equal(skelly.hp, skelly.maxHp, `${label}: nothing got through`);
        assert.equal(raise().hitsLeft, full, `${label}: the next one is full too`);
      }
      report.push(`${label} ${full}`);
    }
  }
  const desc = getWarriorDefinition('skelly_belly').secondary!.description;
  assert.ok(
    BONE_WALL_HITS_BONUS > 0
      ? desc.includes(`${BONE_WALL_MAX_HITS}-hit (${BONE_WALL_MAX_HITS + BONE_WALL_HITS_BONUS} in 2v2)`)
      : desc.includes(`${BONE_WALL_MAX_HITS}-hit`),
    'His kit says it',
  );
  return `${report.join(', ')} hit(s); absorbed to the last hit`;
}

/**
 * 33. Cat Leap and slows: the press ends every temporary one for good (a stun's, a cramp) and none has any hold
 * on her in the air, so she strafes at her base speed, or a boosted one. From the tick she lands, or is knocked
 * down, only the permanent ones (Ink, Poop) slow her again.
 */
export function verifyCatLeapSlows(): string {
  const WALK: PlayerInput = { ...IDLE, moveX: 1 };
  const inkMult = 1 - Math.min(INK_MAX_SLOW, INK_SLOW_PER_STACK * 3);
  for (const catId of [0, 1] as const) {
    const { sim, f } = duelRig(catId === 0 ? ['cat', 'hentopius'] : ['hentopius', 'cat']);
    const [cat, hen] = [f[catId], f[1 - catId]];
    hen.x = PLAYER_MIN_X;
    const speed = () => {
      cat.x = 0;
      liveTick(sim, { [catId]: WALK });
      return cat.vx;
    };
    const hud = () => sim.getState().fightersHud[catId];
    close(speed(), FIGHTER_MOVE_SPEED, 'Clean: full speed');
    cat.poopStacks = 1;
    speed();
    const poopMult = speed() / FIGHTER_MOVE_SPEED;
    assert.ok(poopMult < 1, 'Poop slows her on the ground');
    cat.inkStacks = 3;
    cat.statuses.slowed = 9;
    const stacks = FIGHTER_MOVE_SPEED * poopMult * inkMult;
    close(speed(), stacks * SLOW_SPEED_MULT, 'Every slow on the ground');
    assert.equal(hud().slowed, true, 'HUD: slowed');

    cat.ultCooldown = 0;
    cat.sosCrampTimer = 9;
    stepTicks(sim, 1, { [catId]: CAST_E });
    assert.ok(cat.jumpTimer > 0, 'Leaping');
    assert.deepEqual([cat.statuses.slowed, cat.sosCrampTimer], [0, 0], 'The temporary ones end with the press');
    let air = 0;
    for (;;) {
      const vx = speed();
      if (cat.jumpTimer <= 0) {
        close(vx, stacks, 'Ink and Poop alone slow her again, on the very tick she lands');
        assert.equal(hud().slowed, false, 'HUD: no temporary slow left');
        assert.equal(hud().inkSlowHeld, 0, 'HUD: her Ink slows her again');
        break;
      }
      air += 1;
      close(vx, FIGHTER_MOVE_SPEED, 'Base speed all through the leap');
      assert.equal(hud().slowed, false, 'HUD: not slowed in the air');
      assert.equal(hud().inkSlowHeld, 3, 'HUD: her Ink held off');
    }
    assert.ok(air > 30, 'A whole leap');
    assert.deepEqual([cat.inkStacks, cat.poopStacks], [3, 1], 'Her stacks stay');
  }

  // Boosts still work up there, a slow landing there has no hold in the air, and a God's Hand stun that
  // knocks her down slows her from there
  {
    const { sim, f } = duelRig(['cat', 'hentopius']);
    const cat = f[0];
    sim.startJump(cat, 1);
    liveTick(sim);
    cat.statuses.slowed = 5;
    cat.sosCrampTimer = 5;
    const hooks = { ...sim.skillEntities.buildFighterHookSummary(0), speedMultiplier: 1.5 };
    close(currentMoveSpeed(cat, hooks), FIGHTER_MOVE_SPEED * 1.5, 'Faster if boosted');
    close(currentMoveSpeed(cat, { ...hooks, speedMultiplier: 0.5 }), FIGHTER_MOVE_SPEED, 'A slowing field: nothing');
    assert.equal(currentMoveSpeed(cat, { ...hooks, moveLock: true }), 0, 'A root is no slow');
    assert.ok(sim.interruptAirborneLeap(cat), 'Knocked down');
    assert.ok(currentMoveSpeed(cat) < FIGHTER_MOVE_SPEED * SLOW_SPEED_MULT + 1e-9, 'Slowed from there');
  }

  assertReplays(
    ['cat', 'hentopius'],
    'standard',
    600,
    // (mid-leap, before the lob at its top)
    115,
    (t) => ({ 0: { ...IDLE, moveX: Math.sin(t / 25), ult: t % 240 === 100 }, 1: { ...IDLE, moveX: Math.cos(t / 40) } }),
    'Leap slows',
  );
  return 'the press ends a stun slow & cramp; base speed (or boosted) in the air; only Ink & Poop back, on the landing tick; HUD, both sides, replays';
}

/** Cat's Tangled Yarn lob, stopped by an Aegis or a Flick as it lands, comes back at her side as a Yarnball and leaves no patch */
export function verifyYarnLobReturn(): string {
  const yarnOf = (sim: Sim, team: Team) => sim.getState().projectiles.filter((p) => p.visualType === 'cat_yarn' && p.ownerTeam === team);
  /** Cat (slot 1) lobs at the defender in slot 0, whose defense is up as it lands */
  const land = (lineup: readonly [string, string] | Lineup, defenderX: number, catX: number) => {
    const sim = new GameSimulation(lineup as readonly [string, string]);
    sim.reset(lineup as readonly [string, string], 'playing', 'classic');
    sim.drainEvents();
    const f = sim.getState().fighters.map((_, slot) => sim.getFighterById(slot as 0 | 1 | 2 | 3));
    const cat = f.find((x) => x.warriorId === 'cat')!;
    const by = f[0];
    by.x = defenderX;
    cat.x = catX;
    if (f.length > 2) for (const x of f) if (x !== by && x !== cat) x.x = -Math.sign(defenderX || 1) * 4.5;
    by.wCooldown = by.throwLockout = 0;
    stepTicks(sim, 1, { 0: PRESS_W });
    scenarioPrivates(sim).throwCatYarnLob(cat);
    cat.yarnPatchX = clampX(by.x);
    const events: SimEvent[] = [];
    for (let i = 0; i < 90 && yarnOf(sim, by.team).length === 0 && cat.yarnPatchTimer <= 0; i++) events.push(...stepTicks(sim, 1));
    return { sim, by, cat, events, back: yarnOf(sim, by.team) };
  };
  const clampX = (x: number) => Math.max(-ARENA_HALF_WIDTH + CAT_YARN_PATCH_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH - CAT_YARN_PATCH_HALF_WIDTH, x));
  const assertReturned = (r: ReturnType<typeof land>, label: string) => {
    assert.equal(r.back.length, 1, `${label}: one Yarnball comes back`);
    assert.equal(r.events.filter((e) => e.type === 'yarn_patch').length, 0, `${label}: no patch lands`);
    assert.equal(r.cat.yarnPatchTimer, 0, `${label}: no patch left`);
    assert.equal(r.by.yarnTangled, false, `${label}: not tangled`);
    assert.equal(ownerSlotOf(r.back[0]), r.by.id, `${label}: the defender's own shot now`);
    assert.equal(r.back[0].damage, STANDARD_ATTACK_DAMAGE, `${label}: a standard Yarnball`);
    assert.ok(Math.sign(r.back[0].vz) === Math.sign(r.cat.z - r.by.z), `${label}: toward Cat's side`);
  };

  // Divine Aegis, center and both sides: angled as its parry of any other ball, one parry hit used
  for (const x of [0, 2.5, -2.5]) {
    const r = land(['gods_knight', 'cat'], x, x);
    const label = `Aegis at x ${x}`;
    assertReturned(r, label);
    const ball = r.back[0];
    close(Math.hypot(ball.vx, ball.vz), STANDARD_ATTACK_SPEED * GK_DEFLECT_SPEED_MULT, `${label}: a parry's speed`);
    const deg = (Math.atan2(Math.abs(ball.vx), Math.abs(ball.vz)) * 180) / Math.PI;
    assert.ok(deg >= GK_PARRY_BASE_DEG - 1e-6, `${label}: a parry's angle (${deg.toFixed(1)})`);
    if (x !== 0) assert.equal(Math.sign(ball.vx), -Math.sign(x), `${label}: away from the side he stands on`);
    const aegis = r.sim.skillEntities.findActiveByOwnerAndSkill(0, 'divine_aegis');
    assert.equal(aegis?.data.parryHits, 1, `${label}: one parry hit`);
  }

  // Flick: back at Cat, wherever she stands, and it hits her
  {
    const r = land(['hentopius', 'cat'], 1, -1.5);
    assertReturned(r, 'Flick');
    assert.ok(r.back[0].vx < 0, 'Flick: at Cat');
    const hp = r.cat.hp;
    stepUntil(r.sim, 120, () => r.cat.hp < hp);
    assert.ok(r.cat.hp < hp, 'Flick: it hits her');
  }

  // 2v2: owned by the defender's slot, so it can hit either enemy
  assertReturned(land(['gods_knight', 'cat', 'boar', 'witch'], 1, 1), '2v2 Aegis');

  // With no defense up the patch lands as ever
  {
    const { sim, f } = duelRig(['gods_knight', 'cat']);
    scenarioPrivates(sim).throwCatYarnLob(f[1]);
    stepUntil(sim, 90, () => f[1].yarnPatchTimer > 0);
    assert.ok(f[1].yarnPatchTimer > 0 && yarnOf(sim, 0).length === 0, 'Undefended: a patch, nothing sent back');
  }
  return "Aegis angled at center & both sides (1 parry hit), Flick back at Cat (hits her), 2v2 owner slot, undefended patch unchanged";
}

/**
 * 30. Boar's Rage (E) parries every enemy attack he runs into, charging in and charging home (not holding
 * the line), with no limit on how many: shots flip to his side at BOAR_RAGE_DEFLECT_SPEED_MULT on the
 * BOAR_RAGE_PARRY_* angle, an enemy Requiem's boost stripped and his own side's applied; a Sunray, a
 * Tentacle Slap and a landing Yarn lob are stopped as on a Divine Aegis. The dash itself is unchanged.
 * `npm test` runs it again with Boar's numbers, then God's Knight's, overridden: neither moves the other.
 */
export function verifyBoarRageParry(expectedSpeedMult: number = BOAR_RAGE_DEFLECT_SPEED_MULT): string {
  assert.equal(BOAR_RAGE_DEFLECT_SPEED_MULT, expectedSpeedMult, 'The speed multiplier this build should have');
  // More than any Aegis takes
  const SHOTS = GK_PARRY_MAX_HITS * 4;
  const M = REQUIEM_SKELETON_SPEED_MULT;
  const parries = (events: readonly SimEvent[]) => events.filter((e) => e.type === 'shield_deflect' && e.by === 'boar_rage');
  const homeZ = (f: FighterState) => (f.team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z);

  /** Puts `boar` on the given leg of his Rage, a tick into the dash */
  const startLeg = (sim: Sim, boar: FighterState, leg: 'in' | 'home') => {
    boar.ultCooldown = 0;
    stepTicks(sim, 1, { [boar.id]: CAST_E });
    assert.equal(boar.boarDashingMid, true, 'Charging in');
    if (leg === 'in') return;
    stepUntil(sim, 60, () => !boar.boarDashingMid);
    boar.boarRageTimer = DT / 2;
    stepTicks(sim, 1);
    assert.equal(boar.boarDashingHome, true, 'Charging home');
  };
  const dashing = (boar: FighterState) => boar.boarDashingMid || boar.boarDashingHome;
  /** Runs the leg out, returning its events and his z on every live tick */
  const runLeg = (sim: Sim, boar: FighterState, onStep?: () => void) => {
    const events: SimEvent[] = [];
    const path: number[] = [];
    for (let i = 0; i < 400 && dashing(boar); i++) {
      const t0 = sim.getState().tick;
      events.push(...stepTicks(sim, 1));
      if (sim.getState().tick > t0) path.push(boar.z);
      onStep?.();
    }
    assert.equal(dashing(boar), false, 'The dash ended');
    return { events, path };
  };

  for (const team of [0, 1] as const) {
    const lineup = team === 0 ? (['boar', 'cat'] as const) : (['cat', 'boar'] as const);
    for (const leg of ['in', 'home'] as const) {
      for (const boarX of [0, 2.4, -3]) {
        const label = `team ${team}, ${leg}, x ${boarX}`;
        // The dash with nothing in its way
        const alone = duelRig(lineup);
        alone.f[team].x = boarX;
        startLeg(alone.sim, alone.f[team], leg);
        const clean = runLeg(alone.sim, alone.f[team]);
        assert.equal(parries(clean.events).length, 0, `${label}: nothing to parry`);

        // ...and through a wall of balls strung along it
        const { sim, f } = duelRig(lineup);
        const [boar, cat] = [f[team], f[1 - team]];
        boar.x = boarX;
        startLeg(sim, boar, leg);
        const rng = sim.getState().rngState;
        const [hp, armor, shield] = [boar.hp, boar.hideArmor, boar.boarRageShield];
        const toZ = leg === 'in' ? Math.sign(homeZ(boar)) * BOAR_RAGE_HOLD_Z : homeZ(boar);
        const fromZ = boar.z;
        const shots = Array.from({ length: SHOTS }, (_, k) => {
          const shot = ballAt(sim, cat, boarX + ((k % 5) - 2) * 0.3, boar, 0, 1.5);
          shot.z = fromZ + (toZ - fromZ) * ((k + 0.5) / SHOTS);
          shot.rageMud = true;
          return shot;
        });
        const seen = new Set<Projectile>();
        const check = () => {
          for (const shot of shots) {
            if (seen.has(shot) || shot.ownerTeam !== team) continue;
            seen.add(shot);
            const speed = 1.5 * BOAR_RAGE_DEFLECT_SPEED_MULT;
            const edgeness = Math.min(1, Math.abs(boar.x) / COURT_1V1.playerMaxX);
            const offset = Math.max(-1, Math.min(1, shot.x - boar.x));
            const angle =
              ((BOAR_RAGE_PARRY_BASE_DEG + BOAR_RAGE_PARRY_EDGE_DEG * edgeness + Math.abs(offset) * BOAR_RAGE_PARRY_OFFSET_DEG) *
                Math.PI) /
              180;
            const side = boar.x > 0.6 ? -1 : boar.x < -0.6 ? 1 : offset >= 0 ? -1 : 1;
            close(shot.vx, side * speed * Math.sin(angle), `${label}: sideways, on Boar's own numbers`);
            close(shot.vz, (team === 0 ? -1 : 1) * speed * Math.cos(angle), `${label}: back at the enemy, on Boar's own numbers`);
            assert.equal(shot.flickBounces, BOAR_RAGE_PARRY_WALL_BOUNCES, `${label}: its ricochets`);
            assert.equal(shot.rageMud, undefined, `${label}: no longer the thrower's raging mud`);
          }
        };
        const { events, path } = runLeg(sim, boar, check);
        assert.equal(seen.size, SHOTS, `${label}: every one of ${SHOTS} parried`);
        assert.equal(parries(events).length, SHOTS, `${label}: one parry each`);
        assert.deepEqual([boar.hp, boar.hideArmor], [hp, armor], `${label}: nothing got through`);
        if (leg === 'in') assert.equal(boar.boarRageShield, shield, `${label}: nor to his Rage shield`);
        assert.deepEqual(path, clean.path, `${label}: the same dash, step for step`);
        assert.equal(sim.getState().rngState, rng, `${label}: no random draw`);
      }
    }

    // Holding the line, and home again: no parry
    const { sim, f } = duelRig(lineup);
    const [boar, cat] = [f[team], f[1 - team]];
    boar.hideState = 'off';
    startLeg(sim, boar, 'in');
    runLeg(sim, boar);
    const held = ballAt(sim, cat, boar.x, boar, 2.2);
    const heldEvents = stepUntil(sim, 60, () => !alive(sim, held));
    assert.equal(parries(heldEvents).length, 0, 'Holding the line he parries nothing');
    assert.ok(heldEvents.some((e) => e.type === 'rage_shield'), 'His Rage shield takes it');
    boar.boarRageTimer = DT / 2;
    stepTicks(sim, 1);
    runLeg(sim, boar);
    const hp = boar.hp;
    const late = ballAt(sim, cat, boar.x, boar, 2.2);
    stepUntil(sim, 60, () => !alive(sim, late));
    assert.ok(boar.hp < hp, 'Home and swollen, he is hit as ever');
  }

  // Returned shots land on the enemy; an unblockable one only misses him, as with an Aegis
  {
    const { sim, f } = duelRig(['boar', 'cat']);
    const [boar, cat] = f;
    startLeg(sim, boar, 'in');
    const ball = ballAt(sim, cat, 0, boar, 1.5);
    const sure = ballAt(sim, cat, 0, boar, 1.5);
    sure.unblockableByShield = true;
    stepUntil(sim, 30, () => ball.ownerTeam === 0);
    assert.equal(ball.ownerTeam, 0);
    const before = cat.hp;
    for (let i = 0; i < 600 && alive(sim, ball); i++) {
      cat.x = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, ball.x));
      stepTicks(sim, 1);
    }
    assert.ok(cat.hp < before, 'The returned ball hits its thrower');
    assert.equal(sure.ownerTeam, 1, 'An unblockable shot is never parried');
  }

  // Hellfire, a Sacred Sword and a Skeleton Ball come back too
  {
    const { sim, f } = duelRig(['boar', 'demzo']);
    f[1].ultCooldown = 0;
    stepTicks(sim, 1, { 1: CAST_E });
    startLeg(sim, f[0], 'in');
    const cols = hellfireOf(sim, 1);
    assert.equal(cols.length, 3, 'Three columns');
    for (const col of cols) {
      col.spreadLane = undefined;
      col.x = f[0].x;
      col.z = f[0].z - 2.2;
    }
    runLeg(sim, f[0]);
    assert.ok(cols.every((c) => c.ownerTeam === 0), 'All three Hellfire columns parried');
  }
  for (const id of ['gods_knight', 'skelly_belly'] as const) {
    const { sim, f } = duelRig(['boar', id]);
    startLeg(sim, f[0], 'in');
    stepTicks(sim, 1, { 1: PRESS_Q });
    const shot = sim.getState().projectiles.find((p) => p.ownerTeam === 1)!;
    shot.x = f[0].x;
    shot.z = f[0].z - 2.2;
    runLeg(sim, f[0]);
    assert.equal(shot.ownerTeam, 0, `${id}: its Q parried`);
    if (id === 'skelly_belly') assert.equal(shot.skeletonTeam, 1, "Its Skeleton stays Skelly Belly's");
  }

  // Attacks that are no shot, stopped as on an Aegis: a Sunray, a Tentacle Slap, a landing Yarn lob
  {
    const { sim, f } = duelRig(['boar', 'sun']);
    f[1].ultCooldown = 0;
    startLeg(sim, f[0], 'in');
    // (the beam is on him, and off again, the tick it fires)
    const events = stepTicks(sim, 1, { 1: CAST_E });
    assert.ok(f[1].sunrayTimer > 0, 'Sunray on');
    const at = f[1].sunrayX;
    events.push(...runLeg(sim, f[0]).events);
    assert.ok(parries(events).some((e) => e.type === 'shield_deflect' && e.kind === 'sunray'), 'The beam is knocked off him');
    stepTicks(sim, 10);
    assert.ok(Math.abs(f[1].sunrayX - at) > 0.5, 'Aside');
  }
  // (charging in he meets the thrust, cast ahead of the dash; charging home, the sweep along his baseline)
  {
    const { sim, f } = duelRig(['boar', 'hentopius']);
    sim.spawnTentacleSlap(f[1]);
    // (early enough that he is past the tip before it sweeps: that would be a second touch)
    stepTicks(sim, 21);
    startLeg(sim, f[0], 'in');
    const [hp, armor] = [f[0].hp, f[0].hideArmor];
    const { events } = runLeg(sim, f[0]);
    assert.equal(parries(events).length, 1, 'The whip halts on him, once');
    assert.deepEqual([f[0].hp, f[0].hideArmor], [hp, armor], 'It never lands on him');
  }
  {
    const { sim, f } = duelRig(['boar', 'hentopius']);
    f[0].x = 2.4;
    const slap = sim.spawnTentacleSlap(f[1]);
    stepUntil(sim, 40, () => slap.elapsed > 0.4);
    f[0].ultCooldown = 0;
    stepTicks(sim, 1, { 0: CAST_E });
    stepUntil(sim, 120, () => slap.state === 'sweeping');
    assert.equal(slap.state, 'sweeping', 'The sweep is on');
    assert.ok(f[0].boarRageTimer > DT && !dashing(f[0]), 'He holds the midline');
    f[0].boarRageTimer = DT / 2;
    stepTicks(sim, 1);
    assert.equal(f[0].boarDashingHome, true, 'Charging home');
    const [hp, armor] = [f[0].hp, f[0].hideArmor];
    const { events } = runLeg(sim, f[0]);
    assert.equal(parries(events).length, 1, 'He bats the sweep aside, once');
    assert.equal(events.filter((e) => e.type === 'tentacle_slap').length, 0, 'It never lands');
    assert.deepEqual([f[0].hp, f[0].hideArmor], [hp, armor], 'Unhurt');
  }
  {
    const { sim, f } = duelRig(['boar', 'cat']);
    scenarioPrivates(sim).throwCatYarnLob(f[1]);
    f[1].yarnLobTimer = 3 * DT;
    startLeg(sim, f[0], 'in');
    const { events } = runLeg(sim, f[0]);
    assert.equal(parries(events).length, 1, 'The lob is batted off');
    assert.equal(events.filter((e) => e.type === 'yarn_patch').length, 0, 'No patch lands');
    assert.equal(f[1].yarnPatchTimer, 0);
    const back = sim.getState().projectiles.filter((p) => p.visualType === 'cat_yarn' && p.ownerTeam === 0);
    assert.equal(back.length, 1, 'Sent back as one Yarnball of his');
    assert.ok(back[0].vz < 0 && Math.abs(back[0].vx) > 0.1, 'At an angle, toward Cat');
  }

  // 2v2 Requiem: an enemy's boost stripped, his own side's applied, his slot on the return
  {
    const speed = 6;
    const meet = (lineup: Lineup, boarSlot: number, throwerSlot: number) => {
      const { sim, f } = requiemRig(lineup);
      const [boar, thrower] = [f[boarSlot], f[throwerSlot]];
      boar.x = 0;
      startLeg(sim, boar, 'in');
      const ball = ballAt(sim, thrower, 0, boar, 2.6, speed);
      stepTicks(sim, 1);
      const boosted = ball.requiemMult;
      stepUntil(sim, 60, () => ball.ownerTeam === boar.team);
      assert.equal(ownerSlotOf(ball), boar.id, "Boar's own shot now");
      return { ball, boosted };
    };
    const foe = meet(['skelly_belly', 'boar', 'cat', 'witch'], 1, 2);
    assert.equal(foe.boosted, M, "An enemy Requiem's boost on it");
    assert.equal(foe.ball.requiemMult, undefined, 'Stripped');
    close(Math.hypot(foe.ball.vx, foe.ball.vz), speed * BOAR_RAGE_DEFLECT_SPEED_MULT, 'Back at its unboosted speed');
    const ally = meet(['skelly_belly', 'cat', 'boar', 'witch'], 2, 1);
    assert.equal(ally.boosted, undefined, 'An enemy ball, unboosted');
    assert.equal(ally.ball.requiemMult, M, "Boosted by his own side's Requiem at once");
    close(Math.hypot(ally.ball.vx, ally.ball.vz), speed * BOAR_RAGE_DEFLECT_SPEED_MULT * M, 'Back at its boosted speed');
  }

  // A boulder he bats back muddies its thrower's side
  {
    const { sim, f } = duelRig(['boar', 'boar']);
    f[1].x = 0.4;
    startLeg(sim, f[0], 'in');
    const boulder = throwRageMud(sim, f[1]);
    boulder.x = f[0].x;
    boulder.z = f[0].z - 2.6;
    runLeg(sim, f[0]);
    assert.equal(boulder.ownerTeam, 0, 'Parried');
    stepUntil(sim, 600, () => puddlesOf(sim).length > 0);
    assert.equal(puddlesOf(sim)[0]?.ownerTeam, 0, "Its puddle is the parrying Boar's side's");
  }

  // Every number is a literal of Boar's own
  {
    const source = readFileSync(resolve(process.cwd(), 'src/engine/warriors/constants/boar_skills.ts'), 'utf8');
    for (const name of [
      'BOAR_RAGE_DEFLECT_SPEED_MULT',
      'BOAR_RAGE_PARRY_BASE_DEG',
      'BOAR_RAGE_PARRY_EDGE_DEG',
      'BOAR_RAGE_PARRY_OFFSET_DEG',
      'BOAR_RAGE_PARRY_WALL_BOUNCES',
    ]) {
      assert.match(source, new RegExp(`export const ${name} = [0-9.]+;`), `${name}: a plain number`);
    }
    assert.ok(!/\bGK_|gods_knight/.test(source), "Nothing of God's Knight's in Boar's constants");
  }

  assertReplays(
    ['boar', 'fastboy', 'skelly_belly', 'cat'],
    'standard',
    600,
    90,
    (t) => ({
      0: { ...IDLE, moveX: Math.sin(t / 30), ult: t % 300 === 70 },
      1: { ...IDLE, moveX: Math.cos(t / 35) },
      2: { ...IDLE, ult: t >= 60 && t < 70 },
      3: { ...IDLE, moveX: -Math.sin(t / 30), ult: t % 200 === 60 },
    }),
    'Rage parry',
  );
  return `charging in and home, both sides: ${SHOTS} of ${SHOTS} shots parried (Aegis stops at ${GK_PARRY_MAX_HITS}), x${BOAR_RAGE_DEFLECT_SPEED_MULT} speed on Boar's own angle, dash path unchanged; none while holding; Hellfire, sword, Skeleton Ball, Sunray, Tentacle Slap & Yarn lob; Requiem stripped / applied; replays`;
}

/**
 * 32. Demzo's Hellfire Firestorm (E) lingers: a fighter who gets out of an enemy column (walks out, or it
 * creeps past or is gone) burns for HELLFIRE_LINGER_TICK_DAMAGE every HELLFIRE_LINGER_TICK_SEC for
 * HELLFIRE_LINGER_BURN_SEC, the first tick one interval after leaving. In the fire only the column's own
 * ticks land; leaving again starts a full new burn. One burn at a time over the 3 columns, credited to the column's current owner (a parry's included), gone on a KO, a reset or the
 * round's end. Sending a column back (Divine Aegis, a Rage dash, a Flick) stops its ticks but not the burn: only
 * a Cat's leap and a Quick Step do, unless the blink lands him in a column. `burning` follows it on every step; it draws no random number and replays the same.
 */
export function verifyHellfireLingerBurn(): string {
  const TICKS = Math.floor(HELLFIRE_LINGER_BURN_SEC / HELLFIRE_LINGER_TICK_SEC + 1e-6);
  const beat = Math.round(HELLFIRE_LINGER_TICK_SEC / DT);
  const burnSteps = Math.round(HELLFIRE_LINGER_BURN_SEC / DT);
  const lingerBeats = Array.from({ length: TICKS }, (_, k) => [(k + 1) * beat, HELLFIRE_LINGER_TICK_DAMAGE]);
  const report: string[] = [];

  /** One live step: the 'burn' hits on `f`, with the label checked against the simulation's own flags */
  const step = (sim: Sim, f: FighterState, inputs: InputsBySlot = {}): number[] => {
    const hits = liveTick(sim, inputs).filter((e): e is HitEvent => e.type === 'hit' && e.damageType === 'burn' && e.target === f.team);
    const hud = sim.getState().fightersHud[f.id];
    assert.equal(hud.hellfireBurning, f.hp > 0 && f.hellfireBurnTimer > 0, 'hellfireBurning = the live burn');
    assert.equal(hud.burning, f.hp > 0 && (f.inHellfire || f.hellfireBurnTimer > 0), 'burning = in the fire, or still burning from it');
    assert.ok(!(f.inHellfire && f.hellfireBurnTimer > 0), 'Never a burn running inside the fire');
    return hits.map((e) => e.damage);
  };
  /** The burn hits of the next `steps` live steps, as [steps from now, damage] */
  const record = (sim: Sim, f: FighterState, steps: number): number[][] => {
    const out: number[][] = [];
    for (let i = 1; i <= steps; i++) for (const damage of step(sim, f)) out.push([i, damage]);
    return out;
  };
  /** Demzo's three columns, cast for real, then parked out of play until a test sets one down */
  const castColumns = (sim: Sim, demzo: FighterState): Projectile[] => {
    demzo.ultCooldown = 0;
    stepTicks(sim, 1, { [demzo.id]: CAST_E });
    const cols = hellfireOf(sim, demzo.team);
    assert.equal(cols.length, 3, 'E casts the Firestorm');
    for (const col of cols) {
      col.spreadLane = undefined;
      col.vx = 0;
      col.vz = 0;
      park(col);
    }
    return cols;
  };
  const park = (col: Projectile) => {
    col.x = 0;
    col.z = 0;
  };
  const setOn = (col: Projectile, f: FighterState) => {
    col.x = f.x;
    col.z = f.z;
  };
  /** A clean run of the linger burn from the step `f` left the fire: every tick on its beat, then out */
  const assertFullLinger = (sim: Sim, f: FighterState, label: string) => {
    assert.equal(f.inHellfire, false, `${label}: out of the fire`);
    assert.equal(f.hellfireBurnTimer, HELLFIRE_LINGER_BURN_SEC, `${label}: a full burn`);
    const hp = f.hp;
    assert.deepEqual(record(sim, f, burnSteps - 1), lingerBeats.filter(([at]) => at < burnSteps), `${label}: on its beats`);
    assert.equal(sim.getState().fightersHud[f.id].burning, true, `${label}: labeled to its last step`);
    assert.deepEqual(record(sim, f, 1), lingerBeats.filter(([at]) => at === burnSteps).map(([, dmg]) => [1, dmg]));
    assert.equal(hp - f.hp, TICKS * HELLFIRE_LINGER_TICK_DAMAGE, `${label}: its whole damage`);
    assert.equal(sim.getState().fightersHud[f.id].burning, false, `${label}: burned out, label gone`);
    assert.deepEqual(record(sim, f, beat * 2), [], `${label}: nothing after`);
  };

  // (a) Every way out: walking, the column creeping past, the column gone. No tick on the way out
  for (const team of [0, 1] as const) {
    for (const exit of ['walk', 'passes', 'gone'] as const) {
      const label = `team ${team}, ${exit}`;
      const { sim, f } = duelRig(team === 0 ? ['cat', 'demzo'] : ['demzo', 'cat']);
      const [cat, demzo] = [f[team], f[1 - team]];
      const [col] = castColumns(sim, demzo);
      const rng = sim.getState().rngState;
      setOn(col, cat);
      const inside: number[] = [];
      for (let i = 0; i < 40; i++) inside.push(...step(sim, cat));
      assert.equal(inside.length, Math.ceil(40 / Math.round(HELLFIRE_TICK_SEC / DT)), `${label}: the column's own ticks`);
      assert.ok(inside.every((d) => d === HELLFIRE_TICK_DAMAGE), `${label}: at full damage`);
      if (exit === 'gone') sim.removeProjectile(col);
      if (exit === 'passes') col.vz = Math.sign(cat.z) * HELLFIRE_SPEED * 3;
      const walk: InputsBySlot = exit === 'walk' ? { [cat.id]: { ...IDLE, moveX: 1 } } : {};
      let last: number[] = [];
      for (let i = 0; i < 200 && cat.inHellfire; i++) last = step(sim, cat, walk);
      assert.deepEqual(last, [], `${label}: no tick on the step they leave`);
      assertFullLinger(sim, cat, label);
      assert.equal(sim.getState().rngState, rng, `${label}: no random number drawn`);
    }
  }
  report.push(`leaving (walk, pass, gone): ${TICKS} x ${HELLFIRE_LINGER_TICK_DAMAGE} HP on the ${HELLFIRE_LINGER_TICK_SEC}s beat, none on exit`);

  // (b) Back in on the very step a linger tick is due: only the column's tick lands. Out again: a new burn
  {
    const { sim, f } = duelRig(['cat', 'demzo']);
    const [cat, demzo] = f;
    const [col] = castColumns(sim, demzo);
    setOn(col, cat);
    step(sim, cat);
    park(col);
    step(sim, cat);
    assert.deepEqual(record(sim, cat, 2 * beat - 1), lingerBeats.slice(0, 1), 'One tick in, the second a step away');
    setOn(col, cat);
    assert.deepEqual(step(sim, cat), [HELLFIRE_TICK_DAMAGE], 'Back in: the column tick alone');
    assert.equal(cat.hellfireBurnTimer, 0, 'The burn stopped');
    const back = record(sim, cat, beat);
    assert.ok(back.length > 0 && back.every(([, d]) => d === HELLFIRE_TICK_DAMAGE), 'Column ticks only while inside');
    park(col);
    step(sim, cat);
    assertFullLinger(sim, cat, 'second exit');
    report.push('re-entry stops it, the next exit starts it over');
  }

  // (c) Three columns at once, left one by one: one burn. A Flicked one lights the very same burn
  {
    const { sim, f } = duelRig(['cat', 'demzo']);
    const [cat, demzo] = f;
    const cols = castColumns(sim, demzo);
    for (const col of cols) setOn(col, cat);
    const inside = record(sim, cat, 30);
    assert.equal(inside.length, 2, 'Three columns tick as one');
    for (const col of cols) {
      assert.equal(cat.inHellfire, true, 'A column still on them: still in the fire');
      park(col);
      step(sim, cat);
    }
    assertFullLinger(sim, cat, 'three columns');
  }
  {
    const { sim, f } = duelRig(['hentopius', 'demzo']);
    const [hen, demzo] = f;
    const cols = castColumns(sim, demzo);
    const flick = (col: Projectile) => {
      col.x = hen.x;
      col.z = hen.z - FLICK_TUNING.offsetDistance - col.radius;
      col.vz = HELLFIRE_SPEED;
      sim.spawnFlick(hen);
      stepUntil(sim, 15, () => col.ownerTeam === hen.team);
      assert.equal(col.ownerTeam, hen.team, 'Flicked');
      assert.equal(hen.hellfireBurnOwnerTeam, demzo.id, 'Burning for Demzo, who cast it');
      sim.removeProjectile(col);
    };
    const dealt = demzo.damageDealt;
    flick(cols[0]);
    // A second one Flicked mid-burn starts it over, as a second parried one would
    record(sim, hen, 10);
    flick(cols[1]);
    assertFullLinger(sim, hen, 'Flicked twice');
    assert.equal(demzo.damageDealt - dealt, TICKS * HELLFIRE_LINGER_TICK_DAMAGE, 'credited to Demzo');
    // Burning from a Flick, then through the fire: stopped inside, a full new one on the way out
    sim.removeProjectile(cols[2]);
    const [again, fire] = castColumns(sim, demzo);
    flick(again);
    record(sim, hen, 10);
    setOn(fire, hen);
    fire.vz = 0;
    assert.deepEqual(step(sim, hen), [HELLFIRE_TICK_DAMAGE]);
    assert.equal(hen.hellfireBurnTimer, 0, "Flick's burn stops in the fire too");
    park(fire);
    step(sim, hen);
    // ...then a Flick mid-linger: started over
    record(sim, hen, 10);
    flick(fire);
    assertFullLinger(sim, hen, 'Flicked mid-linger');
    report.push('3 columns / Flick: the same one burn');
  }

  // (d) Parried: the touch alone sets the parrying warrior burning, for Demzo; then the returned column is
  //     theirs (their own slot in a 2v2), and burns Demzo for them
  for (const parrier of ['gods_knight', 'boar'] as const) {
    const { sim, f } = teamRig(['cat', 'demzo', parrier, 'witch']);
    const [cat, demzo, by, witch] = f;
    cat.x = COURT_2V2.playerMinX;
    witch.x = COURT_2V2.playerMinX;
    by.x = 1;
    demzo.x = 1;
    // (the other two gone: a dash would run into them, and be lit again)
    const [col, ...others] = castColumns(sim, demzo);
    for (const other of others) sim.removeProjectile(other);
    col.x = by.x;
    if (parrier === 'boar') {
      by.ultCooldown = 0;
      stepTicks(sim, 1, { [by.id]: CAST_E });
      assert.equal(by.boarDashingMid, true, 'Charging in');
      col.z = by.z - 1;
    } else {
      sim.spawnDivineAegis(by);
      col.z = by.z - col.radius - by.radius;
      col.vz = HELLFIRE_SPEED;
    }
    stepUntil(sim, 60, () => col.ownerTeam === by.team);
    assert.equal(ownerSlotOf(col), by.id, `${parrier} parried it`);
    assert.equal(by.hp, by.maxHp, 'taking none of its own ticks');
    assert.equal(by.hellfireBurnOwnerTeam, demzo.id, 'but burning, for Demzo');
    col.vx = 0;
    col.vz = 0;
    park(col);
    const demzoDealt = demzo.damageDealt;
    const [hide, armor, shield] = [by.hideState, by.hideArmor, by.boarRageShield];
    if (parrier === 'boar') {
      assert.ok(hide === 'up' && armor > 0 && shield > 0, 'Boar in both his armors');
      // (held raging the whole burn, so his shield is up for every tick)
      by.boarRageTimer = HELLFIRE_LINGER_BURN_SEC + 2 * HELLFIRE_LINGER_TICK_SEC + 1;
    }
    assertFullLinger(sim, by, `${parrier}, for parrying`);
    assert.deepEqual([by.hideState, by.hideArmor, by.boarRageShield], [hide, armor, shield], 'straight to HP, no armor touched');
    assert.equal(demzo.damageDealt - demzoDealt, TICKS * HELLFIRE_LINGER_TICK_DAMAGE, 'credited to Demzo');
    setOn(col, demzo);
    step(sim, demzo);
    assert.equal(demzo.inHellfire, true, 'Demzo in his own fire, turned');
    sim.removeProjectile(col);
    step(sim, demzo);
    assert.equal(demzo.hellfireBurnOwnerTeam, by.id, `Burning for ${parrier}`);
    const dealt = f.map((x) => x.damageDealt);
    assertFullLinger(sim, demzo, `parried by ${parrier}`);
    assert.deepEqual(
      f.map((x, k) => x.damageDealt - dealt[k]),
      f.map((x) => (x === by ? TICKS * HELLFIRE_LINGER_TICK_DAMAGE : 0)),
      `All of it credited to ${parrier}`,
    );
  }
  // The columns' own ticks are still soaked by Iron Hide; the burn after them is not
  {
    const { sim, f } = duelRig(['boar', 'demzo']);
    const [boar, demzo] = f;
    const [col] = castColumns(sim, demzo);
    const armor = boar.hideArmor;
    assert.ok(boar.hideState === 'up' && armor > HELLFIRE_TICK_DAMAGE, 'Iron Hide on');
    setOn(col, boar);
    step(sim, boar);
    assert.equal(boar.hp, boar.maxHp, 'The column tick soaked');
    assert.equal(boar.hideArmor, armor - HELLFIRE_TICK_DAMAGE);
    park(col);
    step(sim, boar);
    assertFullLinger(sim, boar, 'Iron Hide');
    assert.equal(boar.hideArmor, armor - HELLFIRE_TICK_DAMAGE, 'The burn left it alone');
  }
  // It can knock a Boar out mid-Rage, shield and all: a 2v2 plays on
  {
    const { sim, f } = teamRig(['boar', 'demzo', 'witch', 'cat']);
    const [boar, demzo] = f;
    boar.ultCooldown = 0;
    stepTicks(sim, 1, { [boar.id]: CAST_E });
    boar.hp = 1;
    boar.hellfireBurnOwnerTeam = demzo.id;
    boar.hellfireBurnTimer = HELLFIRE_LINGER_BURN_SEC;
    boar.hellfireBurnTickTimer = DT / 2;
    assert.ok(boar.boarDashingMid && boar.boarRageShield > 0, 'Dashing, shield up');
    step(sim, boar);
    assert.ok(sim.isOut(boar), 'Out');
    stepTicks(sim, 300);
    assert.equal(sim.getState().status, 'playing', 'His Witch plays on');
  }
  // Invulnerable inside a column: none of its ticks, in the fire all the same
  {
    const { sim, f } = duelRig(['cat', 'demzo']);
    const [cat, demzo] = f;
    const [col] = castColumns(sim, demzo);
    cat.statuses.invulnerable = 0.5;
    setOn(col, cat);
    assert.deepEqual(record(sim, cat, 10), [], 'Invulnerable: no column ticks');
    assert.equal(cat.inHellfire, true, 'but in the fire');
    park(col);
    step(sim, cat);
    assertFullLinger(sim, cat, 'invulnerable');
  }
  // Quick Step blinks out of a column's way, clear of its burn; into the columns beside it, or not clear of
  // the one he dodged (as wide as his blink), he is in the fire
  for (const lands of ['clear', 'beside', 'same'] as const) {
    const { sim, f } = duelRig(['fastboy', 'demzo']);
    const [fastboy, demzo] = f;
    const [col, left, right] = castColumns(sim, demzo);
    if (lands === 'same') col.halfWidth = QUICK_STEP_DODGE_DIST;
    if (lands === 'beside') {
      [left.x, left.z] = [fastboy.x - QUICK_STEP_DODGE_DIST, fastboy.z];
      [right.x, right.z] = [fastboy.x + QUICK_STEP_DODGE_DIST, fastboy.z];
      for (const c of [left, right]) assert.ok(!covers(c, fastboy), 'Beside him, not on him');
    }
    fastboy.quickStepArmed = true;
    col.x = fastboy.x;
    col.z = fastboy.z - col.radius - fastboy.radius - 0.5;
    col.vz = HELLFIRE_SPEED;
    stepUntil(sim, 60, () => !fastboy.quickStepArmed);
    assert.equal(fastboy.quickStepArmed, false, 'He blinked');
    assert.equal(fastboy.hp, fastboy.maxHp, 'Untouchable during the blink, even landing in a column');
    col.vz = 0;
    if (lands === 'clear') {
      park(col);
      assert.equal(fastboy.inHellfire, false, 'Clear of the fire');
      assert.deepEqual(record(sim, fastboy, burnSteps), [], 'Not singed');
      assert.equal(fastboy.hp, fastboy.maxHp);
      continue;
    }
    if (lands === 'same') setOn(col, fastboy);
    assert.deepEqual(step(sim, fastboy), [HELLFIRE_TICK_DAMAGE], `${lands}: the blink done, the column ticks him`);
    assert.equal(fastboy.inHellfire, true, `${lands}: he landed in the fire`);
    for (const c of [col, left, right]) park(c);
    step(sim, fastboy);
    assertFullLinger(sim, fastboy, `Quick Step, ${lands}`);
  }
  report.push("straight to HP through Boar's armors");
  report.push('Aegis / Rage parry: the parrying warrior burns, and the return is credited to them; invulnerable burns too; Quick Step clear unless it lands in fire');

  // (e) Leaping over the fire lights nothing; leaping out of it does
  {
    const { sim, f } = duelRig(['cat', 'demzo']);
    const [cat, demzo] = f;
    const [col] = castColumns(sim, demzo);
    cat.ultCooldown = 0;
    stepTicks(sim, 1, { 0: CAST_E });
    assert.ok(cat.jumpTimer > 0, 'Leaping');
    setOn(col, cat);
    step(sim, cat);
    assert.equal(cat.inHellfire, false, 'Over the fire');
    park(col);
    step(sim, cat);
    assert.equal(cat.hellfireBurnTimer, 0, 'Never touched it: no burn');
    stepUntil(sim, 200, () => cat.jumpDuration === 0);
    setOn(col, cat);
    step(sim, cat);
    cat.ultCooldown = 0;
    stepTicks(sim, 1, { 0: CAST_E });
    assert.ok(cat.jumpTimer > 0 && !cat.inHellfire, 'Leapt out');
    assert.equal(cat.hellfireBurnTimer, HELLFIRE_LINGER_BURN_SEC, 'Burning from the leap on');
  }

  // (f) Gone on a KO (by the burn itself, by anything else), at the round's end and on a reset
  {
    const { sim, f } = teamRig(['cat', 'demzo', 'witch', 'boar']);
    const [cat, demzo, witch] = f;
    witch.x = COURT_2V2.playerMinX;
    cat.x = 1;
    const [col] = castColumns(sim, demzo);
    const leave = (x: FighterState) => {
      setOn(col, x);
      step(sim, x);
      park(col);
      step(sim, x);
      assert.ok(x.hellfireBurnTimer > 0, 'Burning');
    };
    leave(cat);
    cat.hp = HELLFIRE_LINGER_TICK_DAMAGE;
    record(sim, cat, beat);
    assert.ok(sim.isOut(cat), 'The burn knocked her out');
    assert.equal(cat.hellfireBurnTimer, 0, 'and went out with her');
    assert.equal(sim.getState().status, 'playing');
    leave(witch);
    witch.hp = HELLFIRE_LINGER_TICK_DAMAGE;
    record(sim, witch, beat);
    assert.equal(sim.getState().status, 'ko', 'The whole team down');
    assert.equal(sim.getState().winner, demzo.team);
    assert.ok(sim.getState().fightersHud.every((h) => !h.burning), 'Nobody burning');
  }
  {
    const { sim, f } = duelRig(['cat', 'demzo']);
    const [cat, demzo] = f;
    const [col] = castColumns(sim, demzo);
    const leave = () => {
      setOn(col, cat);
      step(sim, cat);
      park(col);
      step(sim, cat);
      assert.ok(cat.hellfireBurnTimer > 0, 'Burning');
    };
    leave();
    knockOut(sim, demzo, cat);
    assert.equal(sim.getState().status, 'ko');
    assert.equal(cat.hellfireBurnTimer, 0, "The round's end puts the winner out");
    sim.reset(['cat', 'demzo'], 'playing', 'classic');
    const again = sim.getFighterById(0);
    const [other] = castColumns(sim, sim.getFighterById(1));
    setOn(other, again);
    step(sim, again);
    assert.equal(again.inHellfire, true);
    sim.reset(['cat', 'demzo'], 'playing', 'classic');
    assert.deepEqual(record(sim, sim.getFighterById(0), burnSteps), [], 'A reset: neither the fire nor its burn');
    report.push('cleared on KO, round end & reset');
  }

  // (g) Its numbers are Demzo's own literals, the only burn numbers there are, and his kit says them
  {
    const source = readFileSync(resolve(process.cwd(), 'src/engine/warriors/constants/demzo_skills.ts'), 'utf8');
    for (const name of ['HELLFIRE_LINGER_TICK_DAMAGE', 'HELLFIRE_LINGER_TICK_SEC', 'HELLFIRE_LINGER_BURN_SEC']) {
      assert.match(source, new RegExp(`export const ${name} = [0-9.]+;`), `${name}: a plain number`);
    }
    assert.ok(!source.includes('HELLFIRE_FLICKED'), 'No burn of its own for a Flick');
    const text = getWarriorDefinition('demzo').ultimate.description;
    assert.ok(text.includes(`${HELLFIRE_LINGER_TICK_DAMAGE} dmg every ${HELLFIRE_LINGER_TICK_SEC}s for ${HELLFIRE_LINGER_BURN_SEC}s (never stacked`), 'His kit describes it');
    assert.ok(text.includes("only Cat's leap and Fastboy's Quick Step escape"), 'and what escapes it');
    for (const [id, slot] of [['gods_knight', 'secondary'], ['boar', 'ultimate'], ['hentopius', 'secondary']] as const) {
      assert.match(getWarriorDefinition(id)[slot]!.description, /Hellfire still sets you burning/, `${id} says it burns through`);
    }
  }

  // (h) The whole match replays: fresh, on a reused simulation, and from a snapshot taken mid-burn
  const snap = assertReplays(
    ['cat', 'demzo'],
    'classic',
    700,
    480,
    (t) => ({ 0: { ...IDLE, moveX: t >= 380 && t < 420 ? 1 : 0 }, 1: t === 1 ? CAST_E : IDLE }),
    'Hellfire linger',
  );
  assert.ok(snap.fighters[0].hellfireBurnTimer > 0, 'The snapshot was taken mid-burn');
  report.push('replays');
  return report.join('; ');
}

/**
 * 2v2 Fastboy Active-SOS ally borrowed Quick Step:
 * - Inactive outside Active SOS (normal, SOS channel-up, and cramp); active immediately when Active SOS starts.
 * - Automatic reactive-only dodge on its own 1.0s cooldown tracker; never hijacks Classic W or touches wCooldown.
 * - Safe interrupt guards skip dead, stunned, knocked-back, Cat Leap, God's Hand startup, Sunray, Hellfire, and Tentacle Slap.
 * - Pure mobility copy: no Volt Ball, no landing shockwave, no skeleton wipe, and no cramp applied to the ally.
 * - Cleared immediately when Fastboy enters cramp, cancels SOS, or is KO'd; symmetric across slots 0 and 2.
 * - Clamps/flips against active court bounds on both 1.0x and 0.8x Deathmatch courts; deterministic replays & AI.
 */
export function verifyTeamFastboySosAllySynergy(): string {
  const report: string[] = [];
  const quickStepsOn = (events: readonly SimEvent[], team: Team) =>
    events.filter((e): e is Extract<SimEvent, { type: 'quick_step' }> => e.type === 'quick_step' && e.team === team);
  const voltBallsOf = (sim: Sim, team: Team) =>
    sim.getState().projectiles.filter((p) => p.ownerTeam === team && p.visualType === 'fastboy_volt');

  // 1. Not active during normal or SOS channel-up; activates on Active SOS entry (starts ready at 0s CD),
  //    triggers reactively with 1.0s CD, leaves Classic W untouched, spawns no Volt Ball / shockwave, applies no cramp.
  {
    const { sim, f } = teamRig(['fastboy', 'witch', 'cat', 'boar'], 'classic');
    const [fastboy, foe, ally] = f;
    fastboy.x = -3.0;
    ally.x = 2.0;
    ally.wCooldown = 0;

    // Normal state: incoming ball hits ally (no borrowed Quick Step)
    assert.equal(sim.getState().fightersHud[ally.id].sosAllyQuickStepActive, false, 'Inactive in normal state');
    const normalBall = ballAt(sim, foe, ally.x, ally, 1.5, 16);
    const normalEvs = stepUntil(sim, 40, () => !alive(sim, normalBall));
    assert.equal(quickStepsOn(normalEvs, 0).length, 0, 'No borrowed blink outside SOS');
    assert.ok(ally.hp < ally.maxHp, 'Hit normally outside SOS');
    ally.hp = ally.maxHp;

    // Channelling SOS: still no borrowed Quick Step
    fastboy.ultCooldown = 0;
    stepTicks(sim, Math.ceil((SOS_MIN_CHANNEL_SEC + 0.25) / DT), { 0: CAST_E });
    assert.equal(fastboy.sosChanneling, true, 'Fastboy is channelling SOS');
    assert.equal(sim.getState().fightersHud[ally.id].sosAllyQuickStepActive, false, 'Inactive during SOS channel');
    const chanBall = ballAt(sim, foe, ally.x, ally, 1.2, 18);
    const chanEvs = stepUntil(sim, 30, () => !alive(sim, chanBall), { 0: CAST_E });
    assert.equal(quickStepsOn(chanEvs, 0).length, 0, 'No borrowed blink during SOS channel');
    assert.ok(ally.hp < ally.maxHp, 'Hit normally during SOS channel');
    ally.hp = ally.maxHp;

    // Release E -> Active SOS begins (step past hitstop from chanBall hit); ally immediately starts ready (0s CD) and emits buff callout
    clearHitstop(sim);
    const startEvs = stepUntil(sim, 5, () => fastboy.speedOfSoundTimer > 0);
    assert.ok(fastboy.speedOfSoundTimer > 0, 'Active SOS started');
    const buffEvents = startEvs.filter((e): e is Extract<SimEvent, { type: 'sos_ally_quick_step' }> => e.type === 'sos_ally_quick_step');
    assert.equal(buffEvents.length, 1, '2v2 emits sos_ally_quick_step callout event on Active SOS entry');
    assert.equal(buffEvents[0].slot, ally.id, 'Callout targets the living ally');
    assert.equal(shouldShowCombatEvent(buffEvents[0], 1), false, 'Tips Level 1 hides buff callout');
    assert.equal(shouldShowCombatEvent(buffEvents[0], 2), true, 'Tips Level 2 shows buff callout');
    assert.equal(shouldShowCombatEvent(buffEvents[0], 3), true, 'Tips Level 3 shows buff callout');
    assert.equal(shouldShowOverheadTip('ally_buff_helper', 1), false, 'Tips Level 1 hides ally overhead helper');
    assert.equal(shouldShowOverheadTip('ally_buff_helper', 2), true, 'Tips Level 2 shows ally overhead helper');
    assert.equal(shouldShowOverheadTip('ally_buff_helper', 3), true, 'Tips Level 3 shows ally overhead helper');
    assert.equal(ally.sosAllyQuickStepCooldown, 0, 'Borrowed Quick Step starts ready on Active SOS entry');
    assert.equal(sim.getState().fightersHud[ally.id].sosAllyQuickStepActive, true, 'HUD shows borrowed Quick Step active');
    assert.equal(sim.getState().fightersHud[ally.id].sosAllyQuickStepCooldown, 0, 'HUD shows borrowed Quick Step ready');

    // Classic W still works as Cat's own Yarnball (not hijacked)
    stepTicks(sim, 1, { 2: PRESS_W });
    const allyYarn = sim.getState().projectiles.filter((p) => p.ownerTeam === 0 && (p.ownerSlot ?? 0) === ally.id);
    assert.ok(allyYarn.length >= 1, 'Ally keeps own Classic W (Yarnball)');
    assert.ok(ally.wCooldown > 0, 'Ally W entered its own cooldown');
    const allyOwnWCdBefore = ally.wCooldown;
    for (const p of allyYarn) sim.removeProjectile(p);

    // Borrowed Quick Step triggers reactively on incoming ball and releases a 2-dmg Volt Ball
    const allyX0 = ally.x;
    const sosBall1 = ballAt(sim, foe, ally.x, ally, 1.5, 18);
    const evs1 = stepUntil(sim, 40, () => ally.x !== allyX0);
    const steps1 = quickStepsOn(evs1, 0);
    assert.equal(steps1.length, 1, 'Ally performed one borrowed Quick Step blink');
    close(Math.abs(ally.x - allyX0), QUICK_STEP_DODGE_DIST, 'Borrowed blink distance = 2.0', 1e-6);
    assert.equal(ally.hp, ally.maxHp, 'Dodged cleanly (0 damage)');
    assert.equal(ally.quickStepArmed, false, 'Did not touch quickStepArmed');
    assert.ok(Math.abs((ally.sosAllyQuickStepCooldown ?? 0) - QUICK_STEP_SOS_COOLDOWN_SEC) <= DT + 1e-6, '1.0s borrowed CD started');
    assert.ok(ally.wCooldown < allyOwnWCdBefore, 'Ally own W cooldown ticked independently (untouched by borrowed blink)');
    const allyVolts1 = voltBallsOf(sim, 0);
    assert.equal(allyVolts1.length, 1, 'Ally borrowed Quick Step fires 1 Volt Ball');
    assert.equal(allyVolts1[0].ownerSlot, ally.id, 'Volt Ball belongs to the ally');
    assert.equal(allyVolts1[0].damage, VOLT_BALL_SOS_DAMAGE, 'Ally Volt Ball deals 2 dmg');
    assert.equal(sim.getState().quickStepWaves.length, 0, 'Ally borrowed Quick Step spawns NO landing shockwave');
    assert.equal(sosBall1.quickStepped, true, 'Ball marked dodged');
    // Remove the ally Volt Ball before the next sub-check (or let the second blink's Volt Ball impact an enemy below)
    sim.removeProjectile(allyVolts1[0]);

    // Second threat inside the 1.0s cooldown does NOT blink
    const hpBefore2 = ally.hp;
    const sosBall2 = ballAt(sim, foe, ally.x, ally, 1.0, 20);
    const evs2 = stepUntil(sim, 25, () => !alive(sim, sosBall2));
    assert.equal(quickStepsOn(evs2, 0).length, 0, 'No second borrowed blink while on 1.0s CD');
    assert.ok(ally.hp < hpBefore2, 'Hit while borrowed Quick Step is on cooldown');
    ally.hp = ally.maxHp;

    // Wait out the remaining 1.0s CD while Active SOS is still running -> blinks again and fires a 2-dmg Volt Ball!
    fastboy.speedOfSoundTimer = 2.0;
    stepUntil(sim, Math.ceil(QUICK_STEP_SOS_COOLDOWN_SEC / DT) + 5, () => (ally.sosAllyQuickStepCooldown ?? 0) <= 0);
    assert.equal(ally.sosAllyQuickStepCooldown, 0, 'Borrowed CD ready again during Active SOS');
    const allyX1 = ally.x;
    ballAt(sim, foe, ally.x, ally, 1.5, 18);
    const evs3 = stepUntil(sim, 40, () => ally.x !== allyX1);
    assert.equal(quickStepsOn(evs3, 0).length, 1, 'Second borrowed blink fires once 1.0s CD is up');
    const allyVolts2 = voltBallsOf(sim, 0);
    assert.equal(allyVolts2.length, 1, 'Second borrowed blink also fires 1 Volt Ball');
    assert.equal(allyVolts2[0].damage, VOLT_BALL_SOS_DAMAGE, 'Second ally Volt Ball spawns with 2 dmg');
    assert.equal(sim.getState().quickStepWaves.length, 0, 'Still no shockwave');

    // Fastboy SOS ends -> enters cramp: in-flight 2-dmg Volt Ball still deals 2 dmg, ally buff cleared immediately, NO cramp on ally
    const voltInFlight = allyVolts2[0];
    const enemyEffectiveHpBefore = f[1].hp + f[3].hp + f[3].hideArmor;
    fastboy.speedOfSoundTimer = DT * 0.5;
    stepTicks(sim, 1);
    assert.equal(fastboy.speedOfSoundTimer, 0, 'Fastboy left Active SOS');
    assert.ok(fastboy.sosCrampTimer > 0, 'Fastboy entered cramp');
    assert.equal(ally.sosCrampTimer, 0, 'Ally receives NO cramp when SOS ends');
    assert.equal(ally.sosAllyQuickStepCooldown, undefined, 'Borrowed cooldown cleared immediately on cramp entry');
    assert.equal(sim.getState().fightersHud[ally.id].sosAllyQuickStepActive, false, 'HUD cleared immediately');
    // Confirm the in-flight ally Volt Ball deals exactly 2 dmg on impact even after SOS ended
    stepUntil(sim, 90, () => !alive(sim, voltInFlight));
    assert.equal(enemyEffectiveHpBefore - (f[1].hp + f[3].hp + f[3].hideArmor), VOLT_BALL_SOS_DAMAGE, 'Ally Volt Ball deals 2 dmg on impact');
    const afterX = ally.x;
    const postBall = ballAt(sim, foe, ally.x, ally, 1.0, 20);
    const postEvs = stepUntil(sim, 25, () => !alive(sim, postBall));
    assert.equal(quickStepsOn(postEvs, 0).length, 0, 'No borrowed blink during Fastboy cramp');
    assert.equal(ally.x, afterX, 'Ally did not blink during cramp');
    report.push('lifecycle, 1.0s CD, Classic W preserved, 2-dmg Volt Ball, no shockwave/cramp');
  }

  // 2. Pure mobility copy: does NOT wipe/ascend enemy skeletons around ally
  {
    const { sim, f } = teamRig(['fastboy', 'skelly_belly', 'witch', 'boar'], 'classic');
    const [fastboy, skelly, ally] = f;
    fastboy.x = -4.0;
    fastboy.speedOfSoundTimer = 2.0;
    ally.x = 2.0;
    ally.sosAllyQuickStepCooldown = 0;
    // Spawn a walking skeleton near ally and a ball to trigger the borrowed blink
    const ball = sim.spawnSkeletonBall(skelly);
    ball.x = ally.x + 1.1;
    ball.z = ally.z - 2.0;
    ball.vx = 0;
    const skel = (sim as unknown as { spawnSkeleton: (owner: number, x: number, z: number, source: 'q', raised: boolean, slot: number) => Skeleton }).spawnSkeleton(
      skelly.id,
      ally.x + 0.4,
      ally.z - 0.8,
      'q',
      false,
      0,
    );
    sim.removeProjectile(ball);
    const triggerBall = ballAt(sim, skelly, ally.x, ally, 1.2, 20);
    const allyX0 = ally.x;
    const evs = stepUntil(sim, 30, () => ally.x !== allyX0);
    assert.equal(quickStepsOn(evs, 0).length, 1, 'Ally blinked away from ball');
    assert.equal(triggerBall.quickStepped, true);
    assert.equal(skel.active, true, 'Borrowed Quick Step does NOT wipe nearby enemy skeletons');
    assert.equal(evs.filter((e) => e.type === 'heaven_ascension' || e.type === 'quick_step_zap').length, 0, 'No skeleton ascension or zap');
    assert.equal(sim.getState().quickStepWaves.length, 0, 'No shockwave');
    report.push('no skeleton wipe/wave');
  }

  // 3. Safe interrupt guards: skips dead, stunned, knockback, Cat Leap, God's Hand startup, Sunray, Hellfire, Tentacle Slap
  {
    const assertSkipped = (label: string, lineup: Lineup, setup: (sim: Sim, f: FighterState[]) => void) => {
      const { sim, f } = teamRig(lineup, 'classic');
      const [fastboy, foe, ally] = f;
      fastboy.x = -4.0;
      fastboy.speedOfSoundTimer = 2.5;
      ally.x = 2.0;
      ally.sosAllyQuickStepCooldown = 0;
      setup(sim, f);
      const startX = ally.x;
      ballAt(sim, foe, ally.x, ally, 0.9, 20);
      const evs = stepTicks(sim, 8);
      assert.equal(quickStepsOn(evs, 0).length, 0, `${label}: borrowed blink skipped`);
      assert.equal(ally.sosAllyQuickStepCooldown ?? 0, 0, `${label}: borrowed CD not spent`);
      if (ally.knockbackTimer <= 0) assert.equal(ally.x, startX, `${label}: position not blinked`);
    };

    assertSkipped('dead', ['fastboy', 'witch', 'cat', 'boar'], (_sim, f) => {
      f[2].hp = 0;
    });
    assertSkipped('stunned', ['fastboy', 'witch', 'cat', 'boar'], (sim, f) => {
      sim.stun(f[2], 1.0, f[2].x, f[2].z);
    });
    assertSkipped('knockback', ['fastboy', 'witch', 'cat', 'boar'], (_sim, f) => {
      f[2].knockbackTimer = 0.4;
      f[2].knockbackFromX = f[2].x;
      f[2].knockbackTargetX = f[2].x + 2;
    });
    assertSkipped('Cat Leap', ['fastboy', 'witch', 'cat', 'boar'], (sim, f) => {
      f[2].ultCooldown = 0;
      stepTicks(sim, 1, { 2: CAST_E });
      assert.ok(f[2].jumpTimer > 0, 'Cat is leaping');
    });
    assertSkipped("God's Hand startup", ['fastboy', 'witch', 'gods_knight', 'boar'], (sim, f) => {
      f[2].ultCooldown = 0;
      stepTicks(sim, 1, { 2: CAST_E });
      const hand = sim.skillEntities.findActiveByOwnerAndSkill(f[2].id, 'gods_hand', true);
      assert.ok(hand && hand.state === 'startup', "God's Hand in startup");
    });
    assertSkipped('Sunray channel', ['fastboy', 'witch', 'sun', 'boar'], (sim, f) => {
      f[2].ultCooldown = 0;
      stepTicks(sim, 1, { 2: CAST_E });
      assert.ok(f[2].sunrayTimer > 0, 'Sun is channelling Sunray');
    });
    assertSkipped('Hellfire cast', ['fastboy', 'witch', 'demzo', 'boar'], (sim, f) => {
      f[2].ultCooldown = 0;
      stepTicks(sim, 1, { 2: CAST_E });
      assert.ok(f[2].demzoHellfireCastTimer > 0, 'Demzo is casting Hellfire');
    });
    assertSkipped('Tentacle Slap extending', ['fastboy', 'witch', 'hentopius', 'boar'], (sim, f) => {
      f[2].ultCooldown = 0;
      stepTicks(sim, 1, { 2: CAST_E });
      const slap = sim.skillEntities.findActiveByOwnerAndSkill(f[2].id, 'tentacle_slap', true);
      assert.ok(slap && slap.state === 'extending', 'Hentopius Tentacle Slap extending');
    });
    report.push('8 interrupt guards verified');
  }

  // 4. Immediate cleanup on Fastboy KO & cancel, plus slot-order symmetry (Fastboy in slot 0 vs slot 2)
  {
    // KO cleanup
    const { sim, f } = teamRig(['fastboy', 'witch', 'cat', 'boar'], 'classic');
    const [fastboy, foe, ally] = f;
    fastboy.speedOfSoundTimer = 2.0;
    ally.sosAllyQuickStepCooldown = 0;
    knockOut(sim, fastboy, foe);
    assert.equal(fastboy.speedOfSoundTimer, 0, 'KO clears Fastboy speedOfSoundTimer');
    assert.equal(ally.sosAllyQuickStepCooldown, undefined, 'KO immediately clears ally borrowed Quick Step');
    assert.equal(sim.getState().fightersHud[ally.id].sosAllyQuickStepActive, false, 'HUD cleared on Fastboy KO');
    const ball = ballAt(sim, foe, ally.x, ally, 1.0, 20);
    const evs = stepUntil(sim, 25, () => !alive(sim, ball));
    assert.equal(quickStepsOn(evs, 0).length, 0, 'No borrowed blink after Fastboy KO');

    // Cancel cleanup (speedOfSoundTimer cleared externally)
    const cancelRig = teamRig(['fastboy', 'witch', 'cat', 'boar'], 'classic');
    cancelRig.f[0].speedOfSoundTimer = 2.0;
    cancelRig.f[2].sosAllyQuickStepCooldown = 0;
    cancelRig.f[0].speedOfSoundTimer = 0;
    stepTicks(cancelRig.sim, 1);
    assert.equal(cancelRig.f[2].sosAllyQuickStepCooldown, undefined, 'Cancel immediately clears ally tracker');
    assert.equal(cancelRig.sim.getState().fightersHud[2].sosAllyQuickStepActive, false, 'HUD cleared on cancel');

    // Slot-order symmetry: Fastboy in slot 2 expiring on this exact tick still blocks slot 0 ally on that same tick
    const symRig = teamRig(['cat', 'witch', 'fastboy', 'boar'], 'classic');
    const [catSlot0, foeB, fastboySlot2] = symRig.f;
    fastboySlot2.x = -4.0;
    fastboySlot2.speedOfSoundTimer = DT * 0.5;
    catSlot0.x = 2.0;
    catSlot0.sosAllyQuickStepCooldown = 0;
    ballAt(symRig.sim, foeB, catSlot0.x, catSlot0, 0.5, 20);
    const symEvs = stepTicks(symRig.sim, 1);
    assert.equal(fastboySlot2.speedOfSoundTimer, 0, 'Fastboy slot 2 expired on this tick');
    assert.equal(catSlot0.sosAllyQuickStepCooldown, undefined, 'Slot 0 ally cleared on same tick');
    assert.equal(quickStepsOn(symEvs, 0).length, 0, 'Slot 0 ally did not blink on expiry tick');
    report.push('KO/cancel/slot-order cleanup');
  }

  // 5. Dynamic bounds safety: 1.0x and 0.7x Deathmatch 2v2 wall flips for BOTH Fastboy and ally
  {
    for (const deathmatch of [false, true] as const) {
      for (const side of [-1, 1] as const) {
        for (let seed = 1; seed <= 8; seed++) {
          const sim = new GameSimulation(['fastboy', 'witch', 'cat', 'boar'], { seed: seed * 101, deathmatch });
          sim.reset(['fastboy', 'witch', 'cat', 'boar'], 'playing', 'classic');
          if (deathmatch) {
            (sim.getState() as { timeRemaining: number }).timeRemaining = DT;
            stepTicks(sim, Math.ceil(2.0 / DT));
          }
          const bounds = getCourtBounds(sim.getState());
          if (deathmatch) assert.ok(bounds.isDeathmatch && Math.abs(bounds.widthScale - 0.7) < 1e-6, '0.7x Deathmatch bounds active');
          const [fastboy, foe, ally] = [0, 1, 2].map((s) => sim.getFighterById(s));
          fastboy.x = side > 0 ? bounds.playerMaxX - 0.2 : bounds.playerMinX + 0.2;
          ally.x = 0;
          fastboy.speedOfSoundTimer = 2.0;
          fastboy.quickStepArmed = true;
          ally.sosAllyQuickStepCooldown = 0;
          // Test Fastboy near wall first
          const fbFrom = fastboy.x;
          ballAt(sim, foe, fastboy.x, fastboy, 1.0, 20);
          stepUntil(sim, 20, () => fastboy.x !== fbFrom);
          assert.ok(fastboy.x >= bounds.playerMinX - 1e-9 && fastboy.x <= bounds.playerMaxX + 1e-9, `Fastboy inside bounds (dm=${deathmatch})`);
          assert.equal(Math.sign(fastboy.x - fbFrom), -side, `Fastboy flipped away from wall (dm=${deathmatch})`);
          close(Math.abs(fastboy.x - fbFrom), QUICK_STEP_DODGE_DIST, 'Fastboy full blink distance', 1e-6);

          // Test Ally near wall (clear of Fastboy's lane)
          fastboy.x = 0;
          ally.x = side > 0 ? bounds.playerMaxX - 0.15 : bounds.playerMinX + 0.15;
          ally.sosAllyQuickStepCooldown = 0;
          const allyFrom = ally.x;
          ballAt(sim, foe, ally.x, ally, 1.0, 20);
          stepUntil(sim, 20, () => ally.x !== allyFrom);
          assert.ok(ally.x >= bounds.playerMinX - 1e-9 && ally.x <= bounds.playerMaxX + 1e-9, `Ally inside bounds (dm=${deathmatch})`);
          assert.equal(Math.sign(ally.x - allyFrom), -side, `Ally flipped away from wall (dm=${deathmatch})`);
          close(Math.abs(ally.x - allyFrom), QUICK_STEP_DODGE_DIST, 'Ally full blink distance', 1e-6);
        }
      }
    }
    report.push('1.0x & 0.7x Deathmatch wall flips');
  }

  // 6. 2v2 AI + deterministic snapshot replay with Active SOS ally synergy
  {
    const run = (sim: Sim) => {
      sim.reset(['fastboy', 'fastboy', 'cat', 'gods_knight'], 'playing', 'classic');
      sim.getFighterById(0).ultCooldown = 0;
      sim.getFighterById(1).ultCooldown = 0;
      const digests: string[] = [];
      for (let t = 0; t < 360; t++) {
        const st = sim.getState();
        if (st.status !== 'playing') break;
        const inputs = [0, 1, 2, 3].map((slot) => computeSlotAiInput(st, slot, DT, 'sweaty'));
        for (const inp of inputs) {
          assert.ok(Number.isFinite(inp.moveX), `Finite AI moveX at tick ${t}`);
        }
        sim.stepWithInputs(inputs, DT);
        const evs = sim.drainEvents();
        for (const f of sim.getState().fighters) {
          assert.ok(Number.isFinite(f.x) && Number.isFinite(f.wCooldown), `Finite fighter state at tick ${t}`);
          if (f.sosAllyQuickStepCooldown !== undefined) {
            assert.ok(Number.isFinite(f.sosAllyQuickStepCooldown), `Finite ally CD at tick ${t}`);
          }
        }
        digests.push(digestOf(sim, evs));
      }
      return digests;
    };
    const shared = new GameSimulation(['cat', 'boar', 'witch', 'sun']);
    const d1 = run(new GameSimulation(['fastboy', 'fastboy', 'cat', 'gods_knight']));
    const d2 = run(shared);
    assertSameRun(d1, d2, '2v2 Fastboy mirror fresh vs reset');

    // Mid-Active-SOS snapshot round-trip
    const host = teamRig(['fastboy', 'witch', 'cat', 'boar'], 'classic');
    host.f[0].speedOfSoundTimer = 2.0;
    host.f[2].sosAllyQuickStepCooldown = 0.6;
    const snap = JSON.parse(JSON.stringify(host.sim.exportSnapshot())) as ReturnType<Sim['exportSnapshot']>;
    const guest = new GameSimulation(['fastboy', 'witch', 'cat', 'boar']);
    guest.applySnapshot(snap);
    close(guest.getFighterById(2).sosAllyQuickStepCooldown ?? -1, 0.6, 'Snapshot preserves sosAllyQuickStepCooldown', 1e-6);
    assert.equal(guest.getState().fightersHud[2].sosAllyQuickStepActive, true, 'Snapshot HUD preserves sosAllyQuickStepActive');
    report.push('2v2 AI & snapshot replays bit-identical');
  }

  void QUICK_STEP_COOLDOWN_SEC;
  void SOS_CHANNEL_MAX_SEC;
  void SOS_CRAMP_SEC;
  void VOLT_BALL_DAMAGE;
  void VOLT_BALL_SOS_DAMAGE;
  return report.join('; ');
}

/** Exercise the actual teacher and observation slots, also in the alternate-constants builds. */
export function verifyAiReads(): string {
  const observe = (state: Parameters<typeof captureWorld>[0]) => {
    const obs = buildObservation(state, 0, captureWorld(state, 0, null));
    assert.equal(obs.length, 430);
    assert.ok(obs.every(Number.isFinite));
    return obs;
  };
  {
    const { sim, f: [boar, fast] } = teamRig(['boar', 'fastboy', 'cat', 'witch']);
    const view = duelView(sim.getState(), boar, fast, []);
    boar.hideArmor = IRON_HIDE_ARMOR + BOAR_IRON_HIDE_ARMOR_BONUS;
    boar.boarRageShield = BOAR_RAGE_SHIELD + BOAR_RAGE_ARMOR_BONUS;
    const full = observe(view);
    const demzo = new GameSimulation(['demzo', 'boar']).getFighterById(0);
    boar.hideState = 'up';
    boar.hideArmor = 1;
    boar.boarRageShield = HELLFIRE_TICK_DAMAGE + 1;
    close(rageBreakSec(demzo, boar), 3 * HELLFIRE_TICK_SEC / 0.6, 'Hide overkill and afterburn cannot break Rage');
    boar.inkStacks = 1;
    close(rageBreakSec(demzo, boar), 2 * HELLFIRE_TICK_SEC / 0.6, 'Ink adds damage per hit');
    boar.hideState = 'off';
    close(rageBreakSec(demzo, boar), HELLFIRE_TICK_SEC / 0.6, 'Stowed Hide absorbs nothing');
    assert.equal(full[OBS_HIDE_ARMOR], 1, 'Full 2v2 Iron Hide');
    assert.equal(full[OBS_RAGE_SHIELD], 1, 'Full 2v2 Rage shield');
    assert.ok(rageWindowOpen(view, fast));
    fast.speedOfSoundTimer = SOS_CHANNEL_MAX_SEC;
    assert.ok(!rageWindowOpen(view, fast), 'Do not Rage into Speed of Sound');
    const barrage = observe(view);
    assert.equal(full[OBS_RAGE_WINDOW], 1);
    assert.equal(barrage[OBS_RAGE_WINDOW], 0, 'The observation also closes the window');
  }
  {
    const { sim, f: [sun, cat, , demzo] } = teamRig(['sun', 'cat', 'witch', 'demzo']);
    sun.sunrayTimer = SUNRAY_DURATION_SEC / 2;
    sun.hp = 1;
    sun.x = cat.x = 0;
    demzo.x = 4;
    demzo.demzoGulpingSunray = true;
    demzo.demzoGulpSunSlot = sun.id;
    ballAt(sim, cat, sun.x, sun, 2);
    const view = duelView(sim.getState(), sun, cat, []);
    assert.equal(observe(view)[OBS_SUNRAY_CANCELABLE], 0, 'Off-target Demzo has this beam');
    assert.equal(computeTeacherAiInput(view, 0).ult, false);
    assert.equal(sim.getSnapshot().fightersHud[sun.id].sunrayCanCancel, false);
    demzo.demzoGulpingSunray = false;
    assert.equal(observe(view)[OBS_SUNRAY_CANCELABLE], 1);
    assert.equal(computeTeacherAiInput(view, 0).ult, true);
    sun.hp = sun.maxHp;
    sun.qCooldown = 0.1;
    const first = view.projectiles[0];
    first.damage = 1;
    const next = ballAt(sim, cat, sun.x, sun, 3);
    next.damage = sun.hp;
    const volley = duelView(sim.getState(), sun, cat, []);
    const reads = { requiemDrop: false, sunrayCancel: false, urgent: false };
    buildObservation(volley, 0, captureWorld(volley, 0, null), undefined, reads);
    assert.ok(reads.sunrayCancel && computeTeacherAiInput(volley, 0).ult, 'First light hit cannot hide a lethal follow-up');
    assert.ok(!canCancelSunray(sun, sim.getState().fighters, true), 'Cancel lock');
  }
  {
    const { sim, f: [ink, cat, skelly] } = teamRig(['hentopius', 'cat', 'skelly_belly', 'witch']);
    ink.qCooldown = ink.throwLockout = 0;
    assert.equal(primaryShotSpeed(ink, sim.getState()), INK_GLOB_SPEED);
    skelly.skellyRequiem = true;
    assert.equal(primaryShotSpeed(ink, sim.getState()), INK_GLOB_SPEED * REQUIEM_SKELETON_SPEED_MULT);
    assert.equal(primaryShotSpeed(cat, sim.getState()), STANDARD_ATTACK_SPEED, 'No enemy boost');
    assert.equal(wallShotDelay(ink, true, INK_BURST_COUNT + 1), ink.attackInterval);
    ink.inkBurstRemaining = 1;
    ink.inkBurstTimer = INK_BURST_DELAY_SEC / 2;
    ink.qCooldown = ink.attackInterval;
    assert.equal(wallShotDelay(ink, true, 1), ink.inkBurstTimer);
    assert.equal(wallShotDelay(ink, true, 2), ink.qCooldown, 'Last glob cannot pay for another shot');
    cat.attackTimer = cat.qCooldown = cat.wCooldown = cat.throwLockout = 0;
    assert.equal(wallShotDelay(cat, true, 2), CLASSIC_THROW_LOCKOUT);
    assert.equal(wallShotDelay(cat, false, 2), 0);
  }
  {
    const { sim, f: [demzo, a, , b] } = teamRig(['demzo', 'cat', 'witch', 'sun']);
    const halfWidth = sim.getCourt().halfWidth;
    demzo.ultCooldown = 0;
    demzo.siphonStacks = SIPHON_MAX_STACKS;
    demzo.x = sim.getCourt().playerMaxX;
    const aim = hellfireAim(demzo.x, demzo.siphonStacks, halfWidth);
    a.x = aim.center;
    b.x = aim.center + HELLFIRE_END_SPACING;
    assert.ok(hellfireCovers(aim, b.x, b.radius));
    const spot = clusterSpotX(sim.getState(), demzo);
    assert.ok(spot !== null && spot <= aim.center, 'Cluster aim must fit inside court');
    stepTicks(sim, 1, { 0: CAST_E });
    const column = sim.getState().projectiles.find(p => p.spreadLane === 0);
    assert.ok(column);
    close(column.x, aim.center, 'Predicted center matches the fired column');
  }
  {
    const { sim, f: [cat, , , witch] } = teamRig(['cat', 'boar', 'fastboy', 'witch']);
    const full = sim.getState();
    full.fighterHooks[witch.id] = { ...full.fighterHooks[witch.id], moveLock: true };
    const view = duelView(full, cat, witch, []);
    for (const state of [full, view]) {
      assert.ok(isPinned(state, witch), 'Read the lock on slot 3 in either view');
      assert.ok(!isPinned(state, witch, true), 'An unseen lock must not leak through movement speed');
    }
    witch.witchRitualX = witch.x;
    witch.witchRitualZ = witch.z;
    witch.witchRitualTime = 1.5;
    const due = WITCH_RITUAL_DRAIN_SEC;
    const gained = witch.witchRitualTime * ritualCooldownGainPerSec(WITCH_RITUAL_COOLDOWN_MULT);
    assert.equal(ritualStillPays(witch, witch, due), gained >= WITCH_RITUAL_DRAIN_HP, 'Compare cooldown gain to actual drain');
  }
  {
    const sim = new GameSimulation(['demzo', 'demzo']);
    sim.reset(['demzo', 'demzo'], 'playing', 'classic');
    stepTicks(sim, 30);
    const me = sim.getFighterById(0);
    const foe = sim.getFighterById(1);
    me.wCooldown = 0;
    const ball = ballAt(sim, foe, me.x, me, 0.5);
    assert.equal(anticipatedSiphonMeal(sim.getState(), me), null, 'No ordinary meal at full HP');
    const column = ballAt(sim, foe, me.x, me, 1, HELLFIRE_SPEED);
    column.isSpecial = column.burnShared = true;
    column.halfWidth = HELLFIRE_END_HALF_WIDTH;
    column.radius = HELLFIRE_HALF_DEPTH;
    column.damage = HELLFIRE_TICK_DAMAGE;
    me.inHellfire = true;
    assert.equal(anticipatedSiphonMeal(sim.getState(), me)?.proj, column);
    const fire = sim.getSnapshot(); // Recompute the HUD gate after injecting the column.
    assert.equal(computeTeacherAiInput(fire, 0).w, true);
    assert.equal(observe(fire)[OBS_SIPHON_WANT], 1, 'Siphon wants the column even at full HP');
    me.hp -= SIPHON_HEAL;
    assert.equal(anticipatedSiphonMeal(sim.getState(), me)?.proj, column, 'Already inside the column');
    column.z -= HELLFIRE_HALF_DEPTH;
    assert.equal(anticipatedSiphonMeal(sim.getState(), me)?.proj, ball);
  }
  {
    const sim = new GameSimulation(['fastboy', 'witch']);
    const fast = sim.getFighterById(0);
    const hooks = { ...sim.getState().fighterHooks[0], speedMultiplier: 0.5 };
    close(currentMoveSpeed(fast, hooks, 1), fast.moveSpeed * 0.5, 'Release keeps the external slow');
    close(currentMoveSpeed(fast, hooks, 0), fast.moveSpeed * MIN_MOVE_SPEED_MULT, 'Apply the speed floor once');
    assert.equal(currentMoveSpeed(fast, { ...hooks, moveLock: true }, 1), 0);
  }
  return 'armor, Rage windows, beam ownership, projectile timing, Hellfire, Siphon, Ritual and movement';
}

/** Run against two different beam tunings. Compare every input in both directions of the unrelated duel. */
export function verifyAiTuning(expected: { duration: number; cancel: number; dps: number; baseline: number[][] }) {
  const sim = new GameSimulation(['gods_knight', 'boar'], { seed: 1 });
  sim.reset(['gods_knight', 'boar'], 'playing', 'classic');
  const knight = sim.getFighterById(0);
  const boar = sim.getFighterById(1);
  knight.ultCooldown = 0.65;
  boar.ultCooldown = 3.25;
  assert.equal(rootPunishHorizon(knight, boar), 3);
  assert.equal(rootPunishHorizon(boar, knight), 0.5);
  const state = sim.getState();
  const inputs = ([0, 1] as const).map(team => {
    const vector = buildObservation(state, team, captureWorld(state, team, null));
    assert.equal(vector.length, 430);
    assert.ok(vector.every(Number.isFinite));
    return Array.from(vector);
  });
  if (expected.baseline.length) assert.deepEqual(inputs, expected.baseline);
  else expected.baseline.push(...inputs);

  const sun = new GameSimulation(['sun', 'boar']).getFighterById(0);
  assert.equal(rootPunishHorizon(sun, boar), expected.duration);
  assert.equal(rootPunishHorizon(sun, knight), expected.cancel);
  assert.equal(SUNRAY_RAGE_MELT_DPS, expected.dps);
  return 'Sun follows tuning, Knight and Boar inputs unchanged';
}
