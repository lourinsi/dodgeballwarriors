/**
 * 2v2 team play suites, run by `npm test` (registered in scripts/verify-skill-entity.ts's main()):
 * the 20% wider court, pass-through allies with zero friendly fire, one hitbox over both enemies
 * hitting each of them, the Witch's Ritual on her teammate, KOs that play on 1v2, reactive Ws scoped
 * to their own caster, the controller grid and its routing (with bit-identical fresh / reset /
 * snapshot replays), and the 1v1 left untouched. Every skill number is read from its own constants.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { computeAiInput } from '../src/engine/ai';
import { computeSlotAiInput, teamAiView } from '../src/engine/ai/teamView';
import {
  ARENA_HALF_WIDTH,
  ARENA_WIDTH,
  FIGHTER_RADIUS,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_RADIUS,
} from '../src/engine/constants';
import { COURT_1V1, COURT_2V2, spawnXForSlot } from '../src/engine/court';
import { GameSimulation } from '../src/engine/simulation';
import { FLICK_TUNING } from '../src/engine/skills/pass1Skills';
import {
  TEAM_CONTROLLER_PRESETS,
  TEAM_SLOTS,
  assignSlotController,
  controllersToSlots,
  localPlayersTeamOf,
  normalizeSlotControllers,
  routeSlotInputs,
  shotStrictlyAtTeammate,
  teamOfSlot,
  validateSlotControllers,
  type TeamControllerPreset,
} from '../src/engine/teams';
import {
  createEmptyPlayerInput,
  TAUNT_CYCLE,
  type FighterState,
  type GameplayMode,
  type PlayerInput,
  type Projectile,
  type SimEvent,
  type SlotController,
  type Team,
} from '../src/engine/types';
import { BOAR_BRAWL_SEC } from '../src/engine/warriors/constants/boar_skills';
import { HELLFIRE_TICK_DAMAGE, SIPHON_HEAL, SIPHON_RANGE } from '../src/engine/warriors/constants/demzo_skills';
import { INK_BASE_DAMAGE } from '../src/engine/warriors/constants/hentopius_skills';
import { SOLAR_WIND_RADIUS } from '../src/engine/warriors/constants/sun_skills';
import {
  WITCH_RITUAL_COOLDOWN_MULT,
  WITCH_RITUAL_DRAIN_HP,
  WITCH_RITUAL_DRAIN_SEC,
  witchRitualContains,
} from '../src/engine/warriors/constants/witch_skills';
import { fireVoltBall } from '../src/engine/warriors/fastboy';
import { sunrayTickDamage } from '../src/engine/warriors/sunray';

type Sim = GameSimulation;
/** A 2v2 roster in slot order [A0, B0, A1, B1] */
type Lineup = readonly [string, string, string, string];
type InputsBySlot = Readonly<Record<number, PlayerInput>>;
type DownEvent = Extract<SimEvent, { type: 'fighter_down' }>;

const DT = SIMULATION_STEP_SEC;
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
 * Witch · Ritual in a 2v2: her living teammate inside her circle gets the Ritual's faster Q / W
 * cooldowns too; an enemy standing in it gets nothing; only the Witch pays its HP; out of the circle,
 * or once she is down (the circle ends with her), the teammate is back to the normal rate.
 */
export function verifyTeamWitchRitual(): string {
  const { sim, f } = teamRig(['witch', 'cat', 'gods_knight', 'boar']);
  const [witch, cat, ally, boar] = f;
  witch.ultCooldown = 0;
  stepTicks(sim, 1, { 0: CAST_E });
  assert.equal(witch.witchRitualActive, true, 'E casts the Ritual Circle');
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
  const hp = { witch: witch.hp, ally: ally.hp, cat: cat.hp };
  const ticks = 89;
  stepTicks(sim, ticks);
  const buffed = start - (ticks * DT) / WITCH_RITUAL_COOLDOWN_MULT;
  const normal = start - ticks * DT;
  close(ally.qCooldown, buffed, "Her teammate's Q cooldown runs at the Ritual's rate", 1e-6);
  close(ally.wCooldown, buffed, "and his W's", 1e-6);
  close(cat.qCooldown, normal, 'An enemy in her circle gets nothing (Q)', 1e-6);
  close(cat.wCooldown, normal, 'An enemy in her circle gets nothing (W)', 1e-6);
  close(boar.qCooldown, normal, 'Nor one outside it', 1e-6);
  // Only she pays: a drain each WITCH_RITUAL_DRAIN_SEC inside (counting the cast step)
  const drains = Math.floor(((ticks + 1) * DT + 1e-6) / WITCH_RITUAL_DRAIN_SEC);
  assert.ok(drains >= 1, 'At least one drain went by');
  assert.equal(witch.hp, hp.witch - drains * WITCH_RITUAL_DRAIN_HP, 'The Witch pays the Ritual HP');
  assert.equal(ally.hp, hp.ally, 'Her teammate pays nothing');
  assert.equal(cat.hp, hp.cat, 'Nor does the enemy in it');

  // Out of the circle: the normal rate
  ally.x = cx + 3;
  assert.ok(!witchRitualContains(ally.x, ally.z, cx, cz));
  ally.qCooldown = start;
  stepTicks(sim, 30);
  close(ally.qCooldown, start - 30 * DT, 'Outside her circle: the normal rate', 1e-6);

  // She goes down: the circle goes with her, and back inside it buffs nobody
  cat.x = PLAYER_MIN_X;
  cat.z = P2_BASELINE_Z;
  knockOut(sim, witch, boar);
  assert.equal(witch.witchRitualActive, false, 'Her circle ends with her');
  clearHitstop(sim);
  ally.x = cx + 0.5;
  ally.qCooldown = start;
  stepTicks(sim, 30);
  close(ally.qCooldown, start - 30 * DT, 'Once she is down, her old spot buffs nobody', 1e-6);
  return `teammate in her circle: Q / W x${(1 / WITCH_RITUAL_COOLDOWN_MULT).toFixed(1)} (enemy in it x1.0); Witch -${drains * WITCH_RITUAL_DRAIN_HP} HP, teammate -0; outside / after her KO back to x1.0`;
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
