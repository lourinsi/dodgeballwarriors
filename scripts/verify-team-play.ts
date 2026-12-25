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
import { computeAiInput } from '../src/engine/ai';
import { getTrainedNet, getTrainedTeamNet, netForState, setTrainedTeamWeights } from '../src/engine/ai/policyNet';
import { RITUAL_LEAVE_HP_FRAC, RITUAL_MIN_COOLDOWN_SEC, TEAM_SPREAD, teamTacticsInput } from '../src/engine/ai/teamTactics';
import { computeSlotAiInput, teamAiView } from '../src/engine/ai/teamView';
import {
  ARENA_HALF_LENGTH,
  ARENA_HALF_WIDTH,
  ARENA_WIDTH,
  FIGHTER_RADIUS,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
} from '../src/engine/constants';
import { aiCourtOf, COURT_1V1, COURT_2V2, spawnXForSlot } from '../src/engine/court';
import { GameSimulation } from '../src/engine/simulation';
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
  type SimEvent,
  type SkeletonBallBounce,
  type SkeletonBallBurstCause,
  type SkeletonSourceSlot,
  type SlotController,
  type Team,
} from '../src/engine/types';
import { BOAR_BRAWL_DAMAGE, BOAR_BRAWL_SEC } from '../src/engine/warriors/constants/boar_skills';
import { CAT_YARN_PATCH_DURATION_SEC, CAT_YARN_PATCH_HALF_WIDTH } from '../src/engine/warriors/constants/cat_skills';
import {
  HELLFIRE_END_HALF_WIDTH,
  HELLFIRE_END_SPACING,
  HELLFIRE_FLICKED_TICK_DAMAGE,
  HELLFIRE_GUARD_ABSORB,
  HELLFIRE_HALF_DEPTH,
  HELLFIRE_SPEED,
  HELLFIRE_START_HALF_WIDTH,
  HELLFIRE_START_SPACING,
  HELLFIRE_TICK_DAMAGE,
  SIPHON_HEAL,
  SIPHON_RANGE,
} from '../src/engine/warriors/constants/demzo_skills';
import { FLICK_MAX_BOUNCES, INK_BASE_DAMAGE, TENTACLE_DEFLECT_SPEED_MULT } from '../src/engine/warriors/constants/hentopius_skills';
import {
  SOLAR_WIND_BURN_SIZE,
  SOLAR_WIND_RADIUS,
  SOLAR_WIND_SHRINK_MULT,
  SOLAR_WIND_SPEED_MULT,
} from '../src/engine/warriors/constants/sun_skills';
import {
  WINION_RADIUS,
  WITCH_RITUAL_COOLDOWN_MULT,
  WITCH_RITUAL_DRAIN_HP,
  WITCH_RITUAL_DRAIN_SEC,
  WITCH_RITUAL_DURATION_SEC,
  witchRitualContains,
} from '../src/engine/warriors/constants/witch_skills';
import { QUICK_STEP_AUTO_TRIGGER_LEAD_SEC } from '../src/engine/warriors/constants/fastboy_skills';
import { GK_DEFLECT_SPEED_MULT } from '../src/engine/warriors/constants/gods_knight_skills';
import {
  BONE_WALL_HALF_DEPTH,
  REQUIEM_SKELETON_SPEED_MULT,
  SKELETON_MAX_PER_TEAM,
  SKELETON_RADIUS,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MAX,
  SKELLY_BALL_BACKWALL_SKULL_BOUNCE_MIN,
  SKELLY_BALL_RADIUS,
  SKELLY_BALL_SPEED,
  SKELLY_NON_BACKWALL_BOUNCE_MAX,
  SKELLY_NON_BACKWALL_BOUNCE_MIN,
  SKULL_BOUNCE_LATERAL_SPREAD,
  SKULL_MAX_PER_TEAM,
} from '../src/engine/warriors/constants/skelly_belly_skills';
import { fireVoltBall, quickStepThreats } from '../src/engine/warriors/fastboy';
import { DEFAULT_WARRIOR_ID, getWarriorDefinition, PLAYABLE_WARRIOR_IDS } from '../src/engine/warriors/registry';
import { sunrayTickDamage } from '../src/engine/warriors/sunray';
import { GameInputController, duelLocalTeamOf, duelModeOf, type DuelControllers } from '../src/game/input';
import { GameSession } from '../src/game/session';
import { turnAboutCourt, viewAzimuthFor } from '../src/scene/cameraView';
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
function digestOf(sim: Sim, events: readonly SimEvent[]): string {
  return createHash('sha1').update(JSON.stringify(sim.exportSnapshot())).update(JSON.stringify(events)).digest('hex');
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
    assert.equal(mate.sunrayStacks, 0, 'No ramp on him');
  }
  return `stacked teammates never pushed; crossing teammates walk as if alone (passed through at step ${crossTick}); ally ball / Winion / Ink / Hellfire (${burnedOver} steps over him) / Sunray: 0 friendly damage, enemy controls land`;
}

/**
 * Shared hitboxes: one wide hit over both living enemies hits each of them on its own (same tick,
 * full damage, own Ink stack / Sunray ramp): an Ink glob, the Hellfire Firestorm's center column and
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

  // Sunray: one beam over two enemies, each on its own ramp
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
      assert.equal(e.maxHp - e.hp, sunrayTickDamage(0), `${e.warriorId} takes the base tick (own ramp)`);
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
 * WITCH_RITUAL_DRAIN_SEC), on their own clock that pauses while they are out of the circle and never
 * takes them below 1 HP. Her own drain is her 1v1 rule. An enemy standing in it gets nothing and pays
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
  assert.ok(WITCH_RITUAL_DURATION_SEC > (150 + 2) * DT, 'The circle outlasts the timeline below');

  const { sim, f } = teamRig(['witch', 'cat', 'gods_knight', 'boar']);
  const [witch, cat, ally, boar] = f;
  witch.ultCooldown = 0;
  stepTicks(sim, 1, { 0: CAST_E });
  assert.equal(witch.witchRitualActive, true, 'E casts the Ritual Circle');
  assert.equal(witch.witchAllyDrainTimer, 0, "A new circle starts her teammate's drain clock over");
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
  const ticks = 89;
  const events = stepTicks(sim, ticks);
  const buffed = start - (ticks * DT) / WITCH_RITUAL_COOLDOWN_MULT;
  const normal = start - ticks * DT;
  close(ally.qCooldown, buffed, "Her teammate's Q cooldown runs at the Ritual's rate", 1e-6);
  close(ally.wCooldown, buffed, "and his W's", 1e-6);
  close(cat.qCooldown, normal, 'An enemy in her circle gets nothing (Q)', 1e-6);
  close(cat.wCooldown, normal, 'An enemy in her circle gets nothing (W)', 1e-6);
  close(boar.qCooldown, normal, 'Nor one outside it', 1e-6);
  // Both pay a drain each WITCH_RITUAL_DRAIN_SEC inside: hers counting the cast step, his from his first step in
  const drains = Math.floor(((ticks + 1) * DT + 1e-6) / WITCH_RITUAL_DRAIN_SEC);
  const allyDrains = Math.floor((ticks * DT + 1e-6) / allyPeriod);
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

  // Out of the circle: the normal rate, no drain, and his clock holds its progress
  const held = witch.witchAllyDrainTimer ?? 0;
  close(held, ticks * DT - allyDrains * allyPeriod, 'His clock keeps what is left toward the next drain', 1e-9);
  ally.x = cx + 3;
  assert.ok(!witchRitualContains(ally.x, ally.z, cx, cz));
  ally.qCooldown = start;
  const hpOut = ally.hp;
  stepTicks(sim, 30);
  close(ally.qCooldown, start - 30 * DT, 'Outside her circle: the normal rate', 1e-6);
  assert.equal(ally.hp, hpOut, 'and no drain');
  assert.equal(witch.witchAllyDrainTimer, held, 'His clock pauses outside');
  // Back in: the next drain comes once the clock completes its period, not a full period later
  ally.x = cx + 0.5;
  let clock = held;
  let expectTicks = 0;
  while (clock < allyPeriod - 1e-6) {
    clock += DT * share;
    expectTicks += 1;
  }
  let backIn = 0;
  const hpBackIn = ally.hp;
  stepUntil(sim, periodTicks + 5, () => {
    backIn += 1;
    return ally.hp < hpBackIn;
  });
  assert.equal(backIn, expectTicks, 'Back in, his drain picks up where it paused');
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
  return `teammate in her circle: Q / W x${(1 / WITCH_RITUAL_COOLDOWN_MULT).toFixed(1)} for -${WITCH_RITUAL_DRAIN_HP} HP / ${allyPeriod}s (share ${share}; enemy in it x1.0, -0); Witch -${drains * WITCH_RITUAL_DRAIN_HP} HP, teammate -${allyDrains * WITCH_RITUAL_DRAIN_HP} HP by ${(ticks * DT).toFixed(2)}s; his clock pauses outside; ${floor}; after her KO x1.0, -0`;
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
  return 'threat first (any difficulty), Perfect focus fire vs Chill nearest; Ritual in while cooldowns run, out when low; stacked teammates spread; 1v2 off the second lane; Chill untouched';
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
    assert.equal(hp[1] - witchB.hp, HELLFIRE_FLICKED_TICK_DAMAGE, 'A burn tick on the clean enemy');
    close(hp[0] - catB.hp, HELLFIRE_FLICKED_TICK_DAMAGE + catB.inkStacks, 'on the inked one: +1 per stack');
    burn(catB, henA);
    const hpOwn = catB.hp;
    stepTicks(s, 1);
    close(hpOwn - catB.hp, HELLFIRE_FLICKED_TICK_DAMAGE + catB.inkStacks, 'His own burn: the same');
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
    // His teammate's Sunray: one beam over two enemies, one of them on 5 stacks; each ramps on its own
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
      assert.equal(clean, sunrayTickDamage(i), `Sunray tick ${i + 1} on the clean enemy: its own ramp`);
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
  const ticks = 900;
  const snapAt = 450;
  let inkedInPlay = 0;
  try {
    const lineup: Lineup = ['hentopius', 'cat', 'fastboy', 'witch'];
    const controllers = controllersToSlots(TEAM_CONTROLLER_PRESETS.allAi);
    const fresh = playRouted(new GameSimulation(lineup), lineup, 'standard', controllers, ticks, snapAt);
    inkedInPlay = mateInked;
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
  // (so the replays above cover them: a retune that leaves none here wants another lineup)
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
    close(stepMoved(sim, ball), SKELLY_BALL_SPEED * DT, 'Back to base speed the step Requiem ends');
    close(speedOf(ball), SKELLY_BALL_SPEED, 'Its velocity restored');
    assert.equal(ball.requiemMult, undefined);
    stepUntil(sim, 120, () => skelly.ultCooldown <= 0);
    sim.toggleSkellyRequiem(skelly);
    assert.equal(skelly.skellyRequiem, true, 'ON again once its cooldown is over');
    close(stepMoved(sim, ball), SKELLY_BALL_SPEED * M * DT, `Switched on again: ${M}x, never ${M * M}x`);
    assert.equal(ball.requiemBoostedAt, ball.age, 'A new pop');
    assert.ok(alive(sim, ball), 'In flight throughout');
    report.push(`Skeleton Ball ${SKELLY_BALL_SPEED} -> ${SKELLY_BALL_SPEED * M}/s mid-flight (held, re-cast, on-off-on: never ${M * M}x)`);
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
    ball.windBaseSpeed = speedOf(ball);
    sim.toggleSkellyRequiem(skelly);
    stepTicks(sim, 1);
    close(speedOf(ball), SKELLY_BALL_SPEED, 'Requiem over: it hands back the base speed');
    report.push('Solar Wind hand-back keeps the boost in step');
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
      // Standard: his own Q / W would fire in the OFF twin only, so his hands stay busy in both and only
      // the boost differs (his cooldowns are then compared in Classic, where he never casts)
      if (mode === 'standard') skelly.skellyHandsLockTimer = 999;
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
      { ...IDLE, q: phase === 5, ult: phase === 20 || phase === 60, moveX: Math.floor(i / 45) % 2 === 0 ? 0.5 : -0.5 },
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
    const sg = requiemSkeletonGlow({ skellyRequiem: true, skellyRequiemTime: 0.05, hp: 40 });
    assert.ok(sg.boosted && sg.since === 0.05, 'His skeletons glow, popping as Requiem comes on');
    assert.equal(requiemSkeletonGlow({ skellyRequiem: false, skellyRequiemTime: 0, hp: 40 }).boosted, false);
    assert.equal(requiemSkeletonGlow({ skellyRequiem: true, skellyRequiemTime: 1, hp: 0 }).boosted, false, 'Not once he is down');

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
    // Requiem ending while the ball still rolls: its spectral look fades out quickly, the ball rolling on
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
    stepTicks(sim, 1);
    tracker.sync(sim.getState(), DT);
    const v = tracker.get(ball.id);
    assert.ok(v && !v.requiemBoosted && v.outcome === 'rolling', 'Requiem over: unboosted, still rolling');
    close(v.requiemLevel, 1 - DT / REQUIEM_FADE_OUT_SEC, 'fading out, not switched off');
    let frames = 1;
    while (v.requiemLevel > 0) {
      stepTicks(sim, 1);
      tracker.sync(sim.getState(), DT);
      frames += 1;
      assert.ok(frames * DT <= REQUIEM_FADE_OUT_SEC + DT + 1e-9, 'and gone within REQUIEM_FADE_OUT_SEC');
    }
    assert.equal(v.outcome, 'rolling', 'faded out while the ball rolled on');
    report.push('render glow, fade, spectral skeletons (1 a ball, 2-3 a column), calm column pop, Skeleton Ball tracker');
  }
  // 8-13. Hellfire's progress-driven growth, and Requiem's payout as a boosted shot of his side ends
  report.push(verifyRequiemHellfireGrowth());
  report.push(verifyRequiemHellfireEnds());
  report.push(verifyRequiemShotEnds());
  report.push(verifyRequiemMultiShotEnds());
  report.push(verifyRequiemPayoutReplay());
  report.push(verifyRequiemHopRender());
  report.push(verifyRequiemParryRicochets());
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
  const WIND_STEPS = 45;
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
    for (let step = 1; step < 1200 && cols.some((c) => alive(sim, c)); step++) {
      if (mode === 'toggle' && (step === TOGGLE_ON || step === TOGGLE_OFF)) sim.toggleSkellyRequiem(skelly);
      if (mode === 'wind' && caughtAt >= 0 && step === caughtAt + WIND_STEPS) scenarioPrivates(sim).endSolarWind(sun);
      stepTicks(sim, 1);
      cols.forEach((c, k) => {
        if (!alive(sim, c)) return;
        assert.deepEqual([c.spreadFromZ, c.spreadToZ], origin[k], `${mode}: its spread never restarts`);
        const s = sampleOf(c, step, `${mode} lane ${c.spreadLane} step ${step}`);
        const last = samples[k][samples[k].length - 1];
        assert.ok(s.t >= last.t, `${mode}: its progress never goes back (step ${step})`);
        samples[k].push(s);
      });
      if (mode === 'wind' && caughtAt < 0 && side.windBaseSpeed !== undefined) caughtAt = step;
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
    return { samples, fullAt, span, caughtAt };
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
  const saved = (TOGGLE_OFF - TOGGLE_ON) * (M - 1);
  assert.ok(R < T && T < N && Math.abs(T - (N - saved)) <= 1, `Toggled mid-flight: in between (${T}: ${N} - ${saved})`);
  // The toggle: the step it comes on creeps M steps' worth, the step it goes off one; never a jump
  {
    const center = toggled.samples[1];
    const dt = (step: number) => center[step].t - center[step - 1].t;
    close(dt(TOGGLE_ON), base * M, 'Requiem ON mid-flight: boosted from that step', 1e-9);
    close(dt(TOGGLE_OFF), base, 'Requiem OFF mid-flight: base speed from that step', 1e-9);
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
    assert.ok(inWind.length >= WIND_STEPS - 1, `In the wind for ${inWind.length} steps`);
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
    assert.ok(W > N + WIND_STEPS / 2, `Solar Wind: fully spread later (${W} vs ${N})`);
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
    right.spreadDriftVx = 1;
    const poolSize = sim.getState().skeletons.length;
    const skelIds = new Set(skeletonsOf(sim, 0).map((s) => s.id));
    const skullIds = new Set(skullsOf(sim, 0).map((s) => s.id));
    const payouts: Array<{ step: number; lanes: number[]; outcomes: string[] }> = [];
    const all: SimEvent[] = [];
    let witchTicks = 0;
    for (let step = 1; step < 900 && cols.some((c) => alive(sim, c)); step++) {
      const before = cols.filter((c) => alive(sim, c));
      const hp = witch.hp;
      const events = stepTicks(sim, 1);
      all.push(...events);
      const gone = before.filter((c) => !alive(sim, c));
      const paid = requiemEnds(events);
      assert.equal(paid.length, gone.length, `Step ${step}: only a column that ends pays, once (${paid.length} paid, ${gone.length} ended)`);
      if (witch.hp < hp) witchTicks += 1;
      if (paid.length > 0) {
        payouts.push({ step, lanes: gone.map((c) => c.spreadLane ?? 0), outcomes: paid.map((e) => e.outcome).sort() });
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
    stepUntil(sim, 120, () => sim.getState().skellyBounces.length === 0);
    const lands = ballLands(all.concat(sim.drainEvents())).filter((e) => e.requiem === true);
    const fresh = skeletonsOf(sim, 0).filter((s) => !skelIds.has(s.id));
    assert.equal(fresh.length, 2, '2 Skeletons for him');
    assert.ok(fresh.every((s) => s.sourceSlot === 'e' && !s.revived), 'credited to E, on their first life');
    assert.deepEqual(fresh.map((s) => s.sourceProjId).sort(), [left.id, center.id].sort(), "one per wall's column");
    assert.ok(lands.length <= 2, 'no more landings than that');
    const skulls = skullsOf(sim, 0).filter((s) => !skullIds.has(s.id));
    assert.equal(skulls.length, 1, '1 Skull Marker for him');
    close(Math.abs(skulls[0].launchX), COURT_2V2.halfWidth, 'flying in from the side wall');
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

  // His skull cap full: a wall payout's Skull Marker sends his deepest skull to heaven
  {
    const { sim, f } = requiemRig(['skelly_belly', 'cat', 'demzo', 'boar']);
    const [, cat, demzo, boar] = f;
    demzo.x = 2;
    cat.x = -2;
    boar.x = -4;
    const ball = ballAt(sim, demzo, 2, { z: -ARENA_HALF_LENGTH }, 2);
    // Deep in his own half (each still burying, so Requiem cannot raise one before the payout)
    for (let k = 0; k < SKULL_MAX_PER_TEAM; k++) scenarioPrivates(sim).spawnSkullMarker(0, -4 + k * 0.8, 5);
    assert.equal(skullsOf(sim, 0).length, SKULL_MAX_PER_TEAM, 'His skull cap is full');
    const end = followShot(sim, ball);
    assert.equal(end.ends.length, 1);
    assert.equal(end.ends[0].outcome, 'skull');
    assert.equal(skullsOf(sim, 0).length, SKULL_MAX_PER_TEAM, 'Never past the skull cap');
    assert.equal(end.events.filter((e) => e.type === 'heaven_ascension').length, 1, 'his deepest skull went to heaven');
    report.push(`skull cap full: a wall payout sends his deepest skull to heaven (${SKULL_MAX_PER_TEAM} kept)`);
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
  // A Hellfire column worn down on an enemy Divine Aegis (its last guard)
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
    col.winionsDestroyed = HELLFIRE_GUARD_ABSORB - 1;
    col.z = aegis.position.z + col.radius + 0.5;
    const end = followShot(sim, col);
    assertHopSkeleton(end, col, 'aegis', 'Worn down on a Divine Aegis');
    assert.equal(gk.hp, gk.maxHp, "God's Knight shielded");
  }
  report.push('hit / Bone Wall / Mr. Eyeball / Aegis-worn Hellfire -> 1 Skeleton knocked back 2-3 (1 draw)');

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
    const { sim, f, skelly } = requiemRig(duo);
    const [, cat, demzo, boar] = f;
    demzo.x = lane;
    cat.x = lane;
    boar.x = -lane;
    const ball = ballAt(sim, demzo, lane, cat, 6);
    stepTicks(sim, 5);
    assert.equal(ball.requiemMult, REQUIEM_SKELETON_SPEED_MULT, 'Boosted');
    sim.toggleSkellyRequiem(skelly);
    const end = followShot(sim, ball);
    assert.ok(cat.hp < cat.maxHp, 'It hit');
    assertNoPayout(end, 'Requiem over before it ended');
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
  report.push('nothing unboosted, after Requiem ended, once he is down, or once parried away');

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
 * and pays 1 Skeleton. An enemy ball our own God's Knight's Divine Aegis parries flies for his side now: boosted
 * from the first step it flies on (out of the parry's hitstop), it ricochets off a side wall exactly as it does
 * with Requiem OFF (no end: nothing paid, nothing drawn) and pays once where it finally ends.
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
      sim.spawnDivineAegis(gk);
      const ball = ballAt(sim, cat, gk.x, gk, 3);
      return { ball, gk, shot: followParried(sim, ball) };
    };
    const on = parriedByOurs(true);
    const off = parriedByOurs(false);
    const label = "Parried by his own God's Knight";
    for (const { gk, shot } of [on, off]) assert.equal(shot.team, gk.team, `${label}: his side's shot now`);
    assert.equal(on.shot.multAt, undefined, `${label}: unboosted as it was parried (an enemy shot until then)`);
    assert.ok(on.ball.requiemBoostedAt !== undefined, `${label}: boosted (and popped) once it flew for his side`);
    // (the parry's hitstop holds it still a few steps: boosted from the first step it flies on)
    const flying = on.shot.after.filter((s) => s.moved);
    assert.ok(flying.length > 0 && flying.every((s) => s.mult === REQUIEM_SKELETON_SPEED_MULT), `${label}: boosted every step it flies`);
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
  /** At the end of the step it changed sides on: its side, multiplier, speed and ricochets */
  team: Team;
  multAt: number | undefined;
  speedAt: number;
  bouncesAt: number;
  /** Its multiplier and speed at the end of every later step it was still in play, and whether it moved (no hitstop) */
  after: { mult: number | undefined; speed: number; moved: boolean }[];
  ricochets: Ricochet[];
}

type SentBack = Pick<ParriedShot, 'multBefore' | 'team' | 'multAt' | 'speedAt' | 'bouncesAt'>;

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
      { ...IDLE, ult: phase === 10 || phase === 260 },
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
