/**
 * 2v2 balance & skill report (npm run skills:2v2): every duo against every other duo on the real
 * engine with the game's own 2v2 AI (each slot's 1v1 AI on its own view, plus team play; the 2v2
 * networks where trainedWeights2v2.json has them), no rendering. Launched by scripts/report-2v2.mjs,
 * which bundles this file first. It is the 2v2 counterpart of npm run skills (scripts/skill-sim.ts),
 * whose 1v1 report it leaves untouched.
 *
 *   npm run skills:2v2                 2 games per lineup, both modes, every difficulty, with POINTS
 *   npm run skills:2v2 -- --help       every option
 *
 * Lineups: every duo (two different warriors) against every other duo, once per pair of duos
 * ({A,B} vs {C,D} is the same lineup as {C,D} vs {A,B}: sides swap from game to game). 9 warriors:
 * 36 duos and C(36,2) = 630 lineups, a warrior on both teams included; --disjoint keeps the 378
 * whose duos share no warrior, --mirrors adds each duo against itself.
 *
 * Measured per fighter slot (a warrior on both teams counts once per side):
 *  - Duos: win rate (a draw is half a win), team HP left, match length, and SYNERGY: the duo's win
 *    rate minus the mean of its two warriors' own 2v2 win rates.
 *  - Warriors: win rate, damage, enemy KOs (the last enemy hit before a fighter goes down), survival.
 *  - Skills: what each Q / W / E does, credited the way npm run skills credits it (every hit, stun,
 *    block, soak and heal to the skill behind it), plus DBL HITS (one shot or cast damaging both
 *    enemies), ALLY BUFF (cooldown seconds a shared buff gave the teammate: the Witch's Ritual) and
 *    ALLY COST (HP the teammate paid for it); with --ablation also POINTS: every match replayed with
 *    one skill of one fighter switched off (same sides, seeds and noise), win rate with minus without.
 *
 * Every match is seeded (its AI noise shift and its RNG, state.rngState) from --seed and the match
 * alone, and results merge in match order: the same options print the same report on any thread count.
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { performance } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import { computeAiInput, computeHeuristicAiInput } from '../src/engine/ai';
import { getTrainedTeamNet, hasTrainedPolicyWeights, loadTrainedWeights, quietTrainedWeightsNotes } from '../src/engine/ai/policyNet';
import { computeSlotAiInput } from '../src/engine/ai/teamView';
import { COUNTDOWN_SEC, MATCH_DURATION_SEC, SIMULATION_STEP_SEC } from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import { lineupToSlots, opponentOf, ownerSlotOf, teamOfSlot, validateTeamLineup } from '../src/engine/teams';
import { createEmptyPlayerInput } from '../src/engine/types';
import type {
  AiDifficulty,
  FighterId,
  FighterState,
  GameplayMode,
  GameState,
  PlayerInput,
  Projectile,
  SimEvent,
  Skeleton,
  Team,
  Winion,
} from '../src/engine/types';
import { isBoarRageDashing } from '../src/engine/warriors/boar';
import { getWarriorDefinition, PLAYABLE_WARRIOR_IDS } from '../src/engine/warriors/registry';
import { serveTasks, TaskPool } from './worker-pool';

const ALL_MODES: readonly GameplayMode[] = ['standard', 'classic'];
const ALL_DIFFICULTIES: readonly AiDifficulty[] = ['chill', 'normal', 'sweaty', 'perfect'];
type SimAi = 'game' | 'scripted';
const DEFAULT_GAMES = 2;
const DEFAULT_SEED = 1;
/** Matches handed to a worker thread at a time */
const CHUNK_SIZE = 8;
/** As in npm run sim: each match shows the AI its own seeded tick shift (from this tick on) */
const NOISE_SHIFT_FROM_TICK = 60;
const MAX_NOISE_SHIFT = 1_000_000;
const WORKER_FLAG = 'report2v2Worker';

type Slot = 'q' | 'w' | 'e';
const SLOTS: readonly Slot[] = ['q', 'w', 'e'];
const SLOT_TITLES: Record<Slot, string> = {
  q: 'BASIC ATTACKS (Q)',
  w: 'DEFENSES & UTILITY (W)',
  e: 'ULTIMATES (E)',
};

// =====================================================================================
// Options
// =====================================================================================

export interface ReportOptions {
  /** Games per lineup, for EACH difficulty of EACH mode */
  games: number;
  modes: GameplayMode[];
  difficulties: AiDifficulty[];
  /** The roster the duos come from, in roster order */
  warriors: string[];
  /** Only lineups with this duo on one side (roster order) */
  duo: [string, string] | null;
  /** Duo leaderboard rows (0: every duo) */
  top: number;
  threads: number;
  seed: number;
  /** Replay every match with each skill of each fighter switched off (POINTS) */
  ablation: boolean;
  /** Also each duo against itself */
  mirrors: boolean;
  /** Only lineups whose two duos share no warrior */
  disjoint: boolean;
  ai: SimAi;
  json: string | null;
}

const defaultThreads = () => Math.max(1, Math.min(16, availableParallelism() - 1));

const HELP = `
2v2 balance & skill report: every duo against every other duo on the real engine with the game's
2v2 AI (no rendering), with what every skill does in a 2v2 and how many points of win rate it is
worth. The 2v2 counterpart of npm run skills.

Usage: npm run skills:2v2 -- [options]

  -n, --games <n>        games per lineup, for EACH difficulty of EACH mode (default ${DEFAULT_GAMES});
                         sides swap every game, teammates swap places every other pair of games
      --mode <which>     auto | classic | both (default both; "standard" also means auto)
      --diff <list>      ${ALL_DIFFICULTIES.join(',')} (default: all)
  -w, --warriors <list>  the roster the duos come from (default: all ${PLAYABLE_WARRIOR_IDS.length})
                         ${PLAYABLE_WARRIOR_IDS.join(',')}
      --duo <a,b>        only that duo's lineups (it against every other duo)
      --top <k>          show the best k duos of each leaderboard (default: all)
      --mirrors          also each duo against itself
      --disjoint         only lineups whose duos share no warrior (9 warriors: 378 of the 630)
  -s, --seed <n>         same seed = same matches (default ${DEFAULT_SEED})
  -t, --threads <n>      CPU threads (default: cores - 1, here ${defaultThreads()})
      --ai <which>       game (default: what the game runs) | scripted
      --ablation         replay every match with one skill of one fighter switched off (POINTS; default)
      --no-ablation      skip the replays (no POINTS; ~12x faster)
      --json <file>      also write every number to a JSON file
  -h, --help             this help

Tables, per mode and difficulty, then (with more than one difficulty) all of them together:
  DUOS       WIN% (a draw is half a win) ± one standard error, games, team HP left at the end
             (share of the duo's max HP), match length, SYNERGY = the duo's WIN% minus the mean of
             its two warriors' own WIN% (above 0: the pair does better together than apart)
  WARRIORS   WIN%, damage per game, enemy KOs per game (the last enemy hit before a fighter goes
             down), share of games still standing at the end
  SKILLS     as in npm run skills (POINTS, USES, DMG, HIT%, CC, BLKS, HP), plus DBL = shots or casts
             that damaged both enemies, ALLY BUFF = cooldown seconds a shared buff gave the teammate
             (the Witch's Ritual Circle), ALLY COST = HP the teammate paid for it
  ...and DUO WIN% / POINTS / BLKS/G BY DIFFICULTY.

Examples:
  npm run skills:2v2 -- -n 1 --mode auto --diff perfect --no-ablation --warriors cat,boar,witch,demzo
  npm run skills:2v2 -- --duo witch,boar --diff sweaty,perfect
  npm run skills:2v2 -- --disjoint --no-ablation --json 2v2.json
`;

function parseList<T extends string>(raw: string | undefined, allowed: readonly T[], label: string): T[] {
  if (raw === undefined || raw.trim() === '' || raw.trim() === 'all') return [...allowed];
  const picked = raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  for (const item of picked) {
    if (!allowed.includes(item as T)) throw new Error(`Unknown ${label} "${item}". Pick from: ${allowed.join(', ')}`);
  }
  return [...new Set(picked)] as T[];
}

function parseWholeNumber(raw: string | undefined, fallback: number, label: string, min: number): number {
  const value = raw === undefined ? fallback : Number(raw);
  if (!Number.isInteger(value) || value < min) throw new Error(`${label} must be a whole number >= ${min}`);
  return value;
}

export function parseReportOptions(argv: string[]): ReportOptions | null {
  const { values } = parseArgs({
    args: argv,
    options: {
      games: { type: 'string', short: 'n' },
      mode: { type: 'string' },
      diff: { type: 'string' },
      warriors: { type: 'string', short: 'w' },
      duo: { type: 'string' },
      top: { type: 'string' },
      mirrors: { type: 'boolean' },
      disjoint: { type: 'boolean' },
      seed: { type: 'string', short: 's' },
      threads: { type: 'string', short: 't' },
      ai: { type: 'string' },
      ablation: { type: 'boolean' },
      'no-ablation': { type: 'boolean' },
      json: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
    strict: true,
  });
  if (values.help) return null;
  // `npm run skills:2v2 --no-ablation` without the `--` reaches us as npm_config_ablation=false
  const npmFlag = (name: string) => process.env[`npm_config_${name}`];

  const picked = parseList(values.warriors, PLAYABLE_WARRIOR_IDS, 'warrior');
  const warriors = PLAYABLE_WARRIOR_IDS.filter((id) => picked.includes(id));
  if (warriors.length < 3) throw new Error('Pick at least 3 warriors (two duos that are not the same pair)');

  const modeRaw = (values.mode ?? 'both').trim().toLowerCase();
  const modes: GameplayMode[] =
    modeRaw === 'both' || modeRaw === 'all'
      ? [...ALL_MODES]
      : modeRaw === 'auto' || modeRaw === 'standard'
        ? ['standard']
        : modeRaw === 'classic'
          ? ['classic']
          : (() => {
              throw new Error('--mode must be auto, classic or both');
            })();

  let duo: [string, string] | null = null;
  if (values.duo !== undefined) {
    const pair = parseList(values.duo, PLAYABLE_WARRIOR_IDS, 'warrior');
    if (pair.length !== 2) throw new Error('--duo takes two different warriors: --duo witch,boar');
    for (const id of pair) if (!warriors.includes(id)) throw new Error(`--duo: ${id} is not in --warriors`);
    duo = warriors.filter((id) => pair.includes(id)) as [string, string];
  }

  const aiRaw = (values.ai ?? 'game').trim().toLowerCase();
  if (aiRaw !== 'game' && aiRaw !== 'scripted') throw new Error('--ai must be game or scripted');
  if (values.ablation && values['no-ablation']) throw new Error('--ablation and --no-ablation together');
  const ablation = values['no-ablation'] ? false : values.ablation ? true : !(npmFlag('ablation') === 'false' || npmFlag('no_ablation') === 'true');

  return {
    games: parseWholeNumber(values.games, DEFAULT_GAMES, '--games', 1),
    modes,
    difficulties: ALL_DIFFICULTIES.filter((d) => parseList(values.diff, ALL_DIFFICULTIES, 'difficulty').includes(d)),
    warriors,
    duo,
    top: parseWholeNumber(values.top, 0, '--top', 0),
    threads: parseWholeNumber(values.threads, defaultThreads(), '--threads', 1),
    seed: parseWholeNumber(values.seed, DEFAULT_SEED, '--seed', Number.MIN_SAFE_INTEGER),
    ablation,
    mirrors: values.mirrors ?? false,
    disjoint: values.disjoint ?? false,
    ai: aiRaw,
    json: values.json ?? null,
  };
}

// =====================================================================================
// Skills and duos
// =====================================================================================

/** The skill in `slot` for this warrior in this mode, or null when the slot is unavailable (as npm run skills) */
function skillName(warriorId: string, slot: Slot, mode: GameplayMode): string | null {
  const def = getWarriorDefinition(warriorId);
  if (slot === 'q') return def.primary?.name ?? 'Throw';
  if (slot === 'e') return def.ultimate.name;
  if (def.secondary) return def.secondary.name;
  return mode === 'classic' ? (def.classicSecondary?.name ?? 'Throw') : null;
}

type Duo = readonly [string, string];
const duoKey = (duo: Duo) => `${duo[0]}+${duo[1]}`;
const sharesWarrior = (a: Duo, b: Duo) => a.some((id) => b.includes(id));

/** Every pair of two different roster warriors, in roster order */
export function rosterDuos(roster: readonly string[]): [string, string][] {
  const duos: [string, string][] = [];
  roster.forEach((a, i) => roster.slice(i + 1).forEach((b) => duos.push([a, b])));
  return duos;
}

/** A lineup in slot order [A0, B0, A1, B1]; like the engine, it refuses a team with one warrior twice */
function lineupSlots(teamA: Duo, teamB: Duo): [string, string, string, string] {
  const slots = lineupToSlots({ teamA, teamB });
  const problems = validateTeamLineup(slots);
  if (problems.length > 0) throw new Error(`2v2 report: ${problems.join('; ')}`);
  return slots;
}

/**
 * Every pair of duos once (in roster order), filtered by --mirrors / --disjoint / --duo. A duo is two
 * different warriors (a team never fields one twice); the same duo on both sides only with --mirrors.
 */
export function listLineups(options: Pick<ReportOptions, 'warriors' | 'mirrors' | 'disjoint' | 'duo'>): [Duo, Duo][] {
  const duos = rosterDuos(options.warriors);
  const focus = options.duo ? duoKey(options.duo) : null;
  const lineups: [Duo, Duo][] = [];
  duos.forEach((a, i) => {
    duos.forEach((b, j) => {
      if (j < i || (j === i && !options.mirrors)) return;
      if (options.disjoint && j !== i && sharesWarrior(a, b)) return;
      if (focus !== null && duoKey(a) !== focus && duoKey(b) !== focus) return;
      lineups.push([a, b]);
    });
  });
  return lineups;
}

// =====================================================================================
// The match list: every lineup N times on each mode x difficulty, then (for POINTS) every one of
// those matches again with each skill of each fighter switched off
// =====================================================================================

export interface ReportJob {
  /** 1-based, in list order */
  index: number;
  mode: GameplayMode;
  difficulty: AiDifficulty;
  /** Slot order [A0, B0, A1, B1] */
  warriors: [string, string, string, string];
  /** Team 0's and team 1's duo (duoKey: roster order) */
  duos: [string, string];
  noiseShift: number;
  /** The match RNG's seed (state.rngState) */
  simSeed: number;
  ai: SimAi;
  /** The skill switched off, and whose (null: the unchanged match) */
  off: { slot: FighterId; skill: Slot } | null;
  /** The unchanged match this one replays (its own index when `off` is null) */
  baseIndex: number;
}

export function buildReportJobs(options: ReportOptions): ReportJob[] {
  const base: ReportJob[] = [];
  const lineups = listLineups(options);
  for (const mode of options.modes) {
    for (const difficulty of options.difficulties) {
      for (const [a, b] of lineups) {
        for (let game = 0; game < options.games; game++) {
          // Seeded from the match alone: the same games whatever else is picked
          const rng = mulberry32(hashString(`${options.seed}|2v2|${mode}|${difficulty}|${duoKey(a)}|${duoKey(b)}|${game}`));
          const noiseShift = 1 + Math.floor(rng() * MAX_NOISE_SHIFT);
          const simSeed = Math.floor(rng() * 4294967296);
          // Sides swap every game; teammates swap places every other pair of games
          const [t0, t1] = game % 2 === 0 ? [a, b] : [b, a];
          const order = (duo: Duo): [string, string] => (Math.floor(game / 2) % 2 === 0 ? [duo[0], duo[1]] : [duo[1], duo[0]]);
          const index = base.length + 1;
          base.push({
            index,
            mode,
            difficulty,
            warriors: lineupSlots(order(t0), order(t1)),
            duos: [duoKey(t0), duoKey(t1)],
            noiseShift,
            simSeed,
            ai: options.ai,
            off: null,
            baseIndex: index,
          });
        }
      }
    }
  }
  if (!options.ablation) return base;
  const jobs = [...base];
  for (const job of base) {
    for (let slot = 0; slot < 4; slot++) {
      for (const skill of SLOTS) {
        if (skillName(job.warriors[slot], skill, job.mode) === null) continue;
        jobs.push({ ...job, index: jobs.length + 1, off: { slot, skill }, baseIndex: job.index });
      }
    }
  }
  return jobs;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// =====================================================================================
// Crediting each skill, per fighter slot: hooks on the engine's own methods (names checked at
// start-up), the same crediting as scripts/skill-sim.ts keyed by slot instead of team
// =====================================================================================

/** One fighter's one skill over one match */
export interface SkillTally {
  /** W / E casts that went off (a toggle counts each flip) */
  casts: number;
  /** ...that went on to deal damage before the next cast */
  castsHit: number;
  /** Times a held W went up (Aegis raised, Flick / Solar Wind / Quick Step armed, Iron Hide put on) */
  arms: number;
  /** Projectiles it put on the court */
  shots: number;
  /** ...that touched an enemy */
  shotsHit: number;
  /** HP taken off the enemies */
  damage: number;
  /** Seconds of stun / slow put on the enemies */
  cc: number;
  /** Enemy shots / beams it stopped (parried, flicked, burned up, eaten, absorbed, leapt over) */
  blocks: number;
  /** HP kept its own warrior: soak + healing - HP paid */
  hp: number;
  /** Shots or casts that damaged both enemies */
  dbl: number;
  /** Cooldown seconds it gave the teammate (a shared buff) */
  allyBuff: number;
  /** HP the teammate paid for it */
  allyCost: number;
}

type FighterTallies = Record<Slot, SkillTally>;

const emptyTally = (): SkillTally => ({
  casts: 0,
  castsHit: 0,
  arms: 0,
  shots: 0,
  shotsHit: 0,
  damage: 0,
  cc: 0,
  blocks: 0,
  hp: 0,
  dbl: 0,
  allyBuff: 0,
  allyCost: 0,
});
const emptyFighter = (): FighterTallies => ({ q: emptyTally(), w: emptyTally(), e: emptyTally() });
const flagRow = (): Record<Slot, boolean> => ({ q: false, w: false, e: false });

/** Which fighter slot's which skill */
interface Credit {
  slot: FighterId;
  skill: Slot;
}

/** The unchanged match being recorded (null while a replay with a skill off plays) */
interface Recorder {
  /** Slot order */
  warriors: readonly string[];
  tallies: FighterTallies[];
  /** The current cast of each skill has dealt damage */
  landed: Record<Slot, boolean>[];
  /** A cast of each skill is open (counted into castsHit when the next one starts) */
  open: Record<Slot, boolean>[];
  /** Casts so far of each skill (each cast is its own instance for DBL HITS) */
  castCount: Record<Slot, number>[];
  /** The enemy slot that last took HP off each fighter */
  lastHitBy: (FighterId | null)[];
  /** Enemy fighters each slot finished */
  kos: number[];
  down: boolean[];
  /** Damage the hooks could not credit to a skill (should stay ~0) */
  unattributed: number;
}

let rec: Recorder | null = null;
/** Projectile -> the skill it belongs to (a parried ball moves to the parrying skill) */
const shotOf = new WeakMap<Projectile, Credit>();
/** Projectiles sent back by an Aegis / Flick (not shots of the skill that returned them) */
const returned = new WeakSet<Projectile>();
/** Projectiles that already touched an enemy once */
const touched = new WeakSet<Projectile>();
/** The skill whose own engine code runs right now (beams, slaps, God's Hand...), and its instance */
let source: Credit | null = null;
let sourceKey: unknown = null;
/** A projectile hit's damage, waiting for applyProjectileEffects to name the ball */
let unclaimed = 0;
/** Classic: the slot of the throw being made (a warrior without a W skill throws plainly from W) */
let throwSlot: 'q' | 'w' | null = null;
/** Skeleton Balls whose skeleton has struck an enemy: a hit for that shot */
const skeletonBallHits = new Set<number>();
/** Each shot / cast instance -> the enemy slots it damaged (DBL HITS when it reaches two) */
const hitSets = new Map<unknown, Set<FighterId>>();

function newRecorder(warriors: readonly string[]): Recorder {
  return {
    warriors,
    tallies: warriors.map(emptyFighter),
    landed: warriors.map(flagRow),
    open: warriors.map(flagRow),
    castCount: warriors.map(() => ({ q: 0, w: 0, e: 0 })),
    lastHitBy: warriors.map(() => null),
    kos: warriors.map(() => 0),
    down: warriors.map(() => false),
    unattributed: 0,
  };
}

/** The current cast of a skill, as a DBL HITS instance */
const castKey = (c: Credit): string => (rec ? `${c.slot}|${c.skill}|${rec.castCount[c.slot][c.skill]}` : '');

function creditDamage(c: Credit, damage: number): void {
  if (!rec) return;
  rec.tallies[c.slot][c.skill].damage += damage;
  if (damage > 0) rec.landed[c.slot][c.skill] = true;
}

/** `key` (a shot or a cast) damaged `target`: the second enemy it damages makes it a double hit */
function noteHit(c: Credit, key: unknown, target: Readonly<FighterState>, damage: number): void {
  if (!rec || damage <= 0 || teamOfSlot(c.slot) === target.team) return;
  let set = hitSets.get(key);
  if (!set) hitSets.set(key, (set = new Set()));
  if (set.has(target.id)) return;
  set.add(target.id);
  if (set.size === 2) rec.tallies[c.slot][c.skill].dbl += 1;
}

function closeCast(slot: FighterId, skill: Slot): void {
  if (!rec) return;
  if (rec.open[slot][skill] && rec.landed[slot][skill]) rec.tallies[slot][skill].castsHit += 1;
  rec.open[slot][skill] = false;
  rec.landed[slot][skill] = false;
}

/** The skill a fresh projectile belongs to (as npm run skills) */
function slotOfShot(fighter: FighterState, proj: Projectile): Slot {
  if (proj.skillSlot) return proj.skillSlot;
  if (proj.visualType === 'demzo_hellfire') return 'e';
  if (proj.rageMud) return 'e';
  if (proj.visualType === 'fastboy_bolt' && fighter.speedOfSoundTimer > 0) return 'e';
  if (throwSlot === 'w') return 'w';
  return 'q';
}

/** The slot of `team`'s `warriorId` in the match being recorded (duos are two different warriors) */
function slotOf(team: Team, warriorId: string): FighterId | null {
  if (!rec) return null;
  for (const slot of [team, team + 2]) if (rec.warriors[slot] === warriorId) return slot;
  return null;
}

const otherTeam = (team: Team): Team => (team === 0 ? 1 : 0);

// oxlint-disable-next-line typescript/no-explicit-any -- wraps the engine's own (private) methods
type Method = (this: GameSimulation, ...args: any[]) => any;
let installed: [string, Method][] | null = null;

/**
 * Wraps the engine methods that deal damage, stun, parry, cast, spawn and tick cooldowns. They are
 * private to the engine, so they are found by name: a renamed one stops the report at start-up
 * instead of quietly crediting the wrong skill. Undone by uninstallReportHooks.
 */
export function installReportHooks(): void {
  if (installed) return;
  const proto = GameSimulation.prototype as unknown as Record<string, Method>;
  const originals: [string, Method][] = [];
  const read = (name: string): Method => {
    const method = proto[name];
    if (typeof method !== 'function') {
      throw new Error(`GameSimulation.${name} no longer exists: update the hooks in scripts/report-2v2.ts`);
    }
    return method;
  };
  const ritualBuffFrom = read('ritualBuffFrom');
  const cooldownSpeedMult = read('effectiveCooldownSpeedMult');
  const hook = (name: string, wrap: (original: Method) => Method) => {
    const original = read(name);
    originals.push([name, original]);
    proto[name] = wrap(original);
  };
  // Runs `original` with `credit` (and its instance `key`) as the skill behind any damage / stun it deals
  const within = (original: Method, self: GameSimulation, args: unknown[], credit: Credit | null, key: unknown): unknown => {
    const outer = source;
    const outerKey = sourceKey;
    source = credit;
    sourceKey = key;
    try {
      return original.apply(self, args);
    } finally {
      source = outer;
      sourceKey = outerKey;
    }
  };
  const castWithin = (original: Method, self: GameSimulation, args: unknown[], credit: Credit) =>
    within(original, self, args, credit, castKey(credit));

  hook('spawnProjectile', (original) =>
    function (this: GameSimulation, fighter: FighterState, ...rest: unknown[]) {
      const proj = original.call(this, fighter, ...rest) as Projectile;
      if (rec) {
        const credit: Credit = { slot: fighter.id, skill: slotOfShot(fighter, proj) };
        shotOf.set(proj, credit);
        if (!proj.isBurntShrapnel) rec.tallies[credit.slot][credit.skill].shots += 1;
      }
      return proj;
    },
  );
  // Mr. Eyeballs are pushed straight onto the court (not through spawnProjectile)
  hook('spitEyeball', (original) =>
    function (this: GameSimulation, winion: Winion, ...rest: unknown[]) {
      const result = original.call(this, winion, ...rest);
      const projectiles = this.getState().projectiles;
      const proj = projectiles[projectiles.length - 1];
      if (rec && proj?.visualType === 'winion_eyeball') {
        const slot = ownerSlotOf(winion);
        shotOf.set(proj, { slot, skill: 'w' });
        rec.tallies[slot].w.shots += 1;
      }
      return result;
    },
  );
  hook('tryManualThrow', (original) =>
    function (this: GameSimulation, fighter: FighterState, slot: 'q' | 'w', ...rest: unknown[]) {
      throwSlot = slot;
      try {
        return original.call(this, fighter, slot, ...rest);
      } finally {
        throwSlot = null;
      }
    },
  );
  // A parried / flicked ball now belongs to the skill that sent it back
  for (const [name, skill] of [
    ['aegisParryProjectile', 'w'],
    ['flickProjectile', 'w'],
    ['rageParryProjectile', 'e'],
  ] as const) {
    hook(name, (original) =>
      function (this: GameSimulation, proj: Projectile, defender: FighterState, ...rest: unknown[]) {
        const result = original.call(this, proj, defender, ...rest);
        if (rec) {
          shotOf.set(proj, { slot: defender.id, skill });
          returned.add(proj);
          rec.tallies[defender.id][skill].blocks += 1;
        }
        return result;
      },
    );
  }
  hook('dealDamage', (original) =>
    function (this: GameSimulation, attacker: FighterState, target: FighterState, ...rest: unknown[]) {
      const dealt = original.call(this, attacker, target, ...rest) as number;
      if (rec) {
        if (dealt > 0 && attacker.team !== target.team) rec.lastHitBy[target.id] = attacker.id;
        if (source && source.slot === attacker.id) {
          creditDamage(source, dealt);
          noteHit(source, sourceKey, target, dealt);
        }
        // A projectile hit: applyProjectileEffects names the ball right after
        else if (source === null) unclaimed += dealt;
        else rec.unattributed += dealt;
      }
      return dealt;
    },
  );
  hook('applyProjectileEffects', (original) =>
    function (this: GameSimulation, proj: Projectile, target: FighterState, ...rest: unknown[]) {
      const credit = rec ? (shotOf.get(proj) ?? null) : null;
      if (rec) {
        if (credit) {
          creditDamage(credit, unclaimed);
          noteHit(credit, proj, target, unclaimed);
          if (!proj.isBurntShrapnel && !touched.has(proj) && !returned.has(proj)) {
            rec.tallies[credit.slot][credit.skill].shotsHit += 1;
            // A Skeleton Ball that hit already counts: the Skeleton it bursts into striking later is the same shot
            if (proj.isSkeletonBall) skeletonBallHits.add(proj.id);
          }
          touched.add(proj);
        } else rec.unattributed += unclaimed;
        unclaimed = 0;
      }
      return within(original, this, [proj, target, ...rest], credit, proj);
    },
  );
  hook('stun', (original) =>
    function (this: GameSimulation, target: FighterState, durationSec: number, ...rest: unknown[]) {
      const dashing = target.boarDashingMid || target.boarDashingHome;
      if (rec && source && teamOfSlot(source.slot) !== target.team && !dashing) {
        rec.tallies[source.slot][source.skill].cc += durationSec;
      }
      return original.call(this, target, durationSec, ...rest);
    },
  );
  hook('yarnPatchTangle', (original) =>
    function (this: GameSimulation, cat: FighterState, target: FighterState, dt: number, ...rest: unknown[]) {
      if (rec && !isBoarRageDashing(target)) rec.tallies[cat.id].e.cc += dt;
      return castWithin(original, this, [cat, target, dt, ...rest], { slot: cat.id, skill: 'e' });
    },
  );
  hook('mudPuddleSlow', (original) =>
    function (this: GameSimulation, boar: FighterState, target: FighterState, dt: number, ...rest: unknown[]) {
      if (rec && !isBoarRageDashing(target)) rec.tallies[boar.id].e.cc += dt;
      return original.call(this, boar, target, dt, ...rest);
    },
  );
  // Skills whose own code deals the damage (no projectile)
  for (const name of ['landTentacle', 'sunrayTick', 'resolveGodsHand']) {
    hook(name, (original) =>
      function (this: GameSimulation, caster: FighterState, ...rest: unknown[]) {
        return castWithin(original, this, [caster, ...rest], { slot: caster.id, skill: 'e' });
      },
    );
  }
  // Hellfire's burn on a fighter: Demzo's E, or the skill that sent the column back (a Divine Aegis or a Flick: W)
  hook('hellfireBurnHit', (original) =>
    function (this: GameSimulation, owner: FighterState, ...rest: unknown[]) {
      const skill: Slot = owner.warriorId === 'gods_knight' || owner.warriorId === 'hentopius' ? 'w' : 'e';
      return castWithin(original, this, [owner, ...rest], { slot: owner.id, skill });
    },
  );
  // God's Hand's wall slam lands when the throw ends: the God's Knight who threw him (as the engine credits it)
  hook('updateKnockback', (original) =>
    function (this: GameSimulation, fighter: FighterState, ...rest: unknown[]) {
      const thrower = fighter.knockbackBySlot ?? opponentOf(this.getState().fighters, fighter).id;
      return castWithin(original, this, [fighter, ...rest], { slot: thrower, skill: 'e' });
    },
  );
  // Rage brawl: both lose HP at once, without dealDamage
  hook('resolveBoarBrawl', (original) =>
    function (this: GameSimulation, a: FighterState, b: FighterState, ...rest: unknown[]) {
      const before = [a.hp, b.hp];
      const result = original.call(this, a, b, ...rest);
      if (rec) {
        for (const [target, attacker, hp] of [
          [a, b, before[0]],
          [b, a, before[1]],
        ] as const) {
          const lost = hp - target.hp;
          if (lost > 0) rec.lastHitBy[target.id] = attacker.id;
          if (attacker.warriorId === 'boar') creditDamage({ slot: attacker.id, skill: 'e' }, lost);
          else rec.unattributed += lost;
        }
      }
      return result;
    },
  );
  // Skelly Belly's skeletons swing in melee: credited to the skill that made each one
  hook('skeletonSwingHit', (original) =>
    function (this: GameSimulation, owner: FighterState, target: FighterState, skel: Skeleton, ...rest: unknown[]) {
      const credit: Credit = { slot: owner.id, skill: skel.sourceSlot };
      if (rec && skel.sourceSlot === 'q' && skel.sourceProjId > 0 && !skeletonBallHits.has(skel.sourceProjId)) {
        skeletonBallHits.add(skel.sourceProjId);
        rec.tallies[owner.id].q.shotsHit += 1;
      }
      const key = skel.sourceProjId > 0 ? `ball|${owner.id}|${skel.sourceProjId}` : skel;
      return within(original, this, [owner, target, skel, ...rest], credit, key);
    },
  );
  hook('noteSkillCast', (original) =>
    function (this: GameSimulation, fighter: FighterState, slot: 'w' | 'e', ...rest: unknown[]) {
      if (rec) {
        closeCast(fighter.id, slot);
        rec.tallies[fighter.id][slot].casts += 1;
        rec.open[fighter.id][slot] = true;
        rec.castCount[fighter.id][slot] += 1;
      }
      return original.call(this, fighter, slot, ...rest);
    },
  );
  // ALLY BUFF: the cooldown seconds a teammate's Ritual Circle took off this fighter's Q / W this tick
  hook('updateFighterTimersAndJump', (original) =>
    function (this: GameSimulation, fighter: FighterState, dt: number, ...rest: unknown[]) {
      const buffer = rec ? (ritualBuffFrom.call(this, fighter) as FighterState | null) : null;
      if (!rec || !buffer || buffer === fighter) return original.call(this, fighter, dt, ...rest);
      const q = fighter.qCooldown;
      const w = fighter.wCooldown;
      const result = original.call(this, fighter, dt, ...rest);
      // Beyond the plain dt it would have ticked anyway (a cooldown that was reset is no gain)
      const gained = (before: number, after: number) => (after <= before ? Math.max(0, before - after - Math.min(before, dt)) : 0);
      rec.tallies[buffer.id].e.allyBuff += gained(q, fighter.qCooldown) + gained(w, fighter.wCooldown);
      return result;
    },
  );
  // ...and the Auto mode attack timer (its Q), sped up the same way
  hook('tickAutoAttack', (original) =>
    function (this: GameSimulation, fighter: FighterState, dt: number, ...rest: unknown[]) {
      if (rec && fighter.attackTimer > 0) {
        const buffer = ritualBuffFrom.call(this, fighter) as FighterState | null;
        if (buffer && buffer !== fighter) {
          const mult = cooldownSpeedMult.call(this, fighter) as number;
          rec.tallies[buffer.id].e.allyBuff += Math.min(fighter.attackTimer, dt * mult) - Math.min(fighter.attackTimer, dt);
        }
      }
      return original.call(this, fighter, dt, ...rest);
    },
  );
  installed = originals;
}

/** Puts the engine's own methods back */
export function uninstallReportHooks(): void {
  if (!installed) return;
  const proto = GameSimulation.prototype as unknown as Record<string, Method>;
  for (const [name, original] of installed) proto[name] = original;
  installed = null;
}

/** Soaks, heals, HP costs and the stops the engine only announces as events (as npm run skills, per slot) */
function recordEvent(event: SimEvent): void {
  if (!rec) return;
  const t = rec.tallies;
  const at = (team: Team, warriorId: string, skill: Slot): SkillTally | null => {
    const slot = slotOf(team, warriorId);
    return slot === null ? null : t[slot][skill];
  };
  switch (event.type) {
    case 'hide_armor': {
      const tally = at(event.team, 'boar', 'w');
      if (tally) tally.hp += event.absorbed;
      break;
    }
    case 'rage_shield': {
      const tally = at(event.team, 'boar', 'e');
      if (tally) tally.hp += event.absorbed;
      break;
    }
    case 'soul_eat': {
      const tally = at(event.team, 'demzo', 'w');
      if (tally) {
        tally.hp += event.hpGained;
        tally.blocks += 1;
      }
      break;
    }
    case 'sunray_gulp_tick': {
      const tally = at(event.team, 'demzo', 'w');
      if (tally) tally.hp += event.hpGained;
      break;
    }
    case 'sunray_gulp_start': {
      const tally = at(event.team, 'demzo', 'w');
      if (tally) tally.blocks += 1;
      break;
    }
    case 'witch_heal': {
      const tally = at(event.team, 'witch', event.label === 'WINION' ? 'w' : 'e');
      if (tally) tally.hp += event.amount;
      break;
    }
    case 'cat_leap_heal': {
      const tally = at(event.team, 'cat', 'e');
      if (tally) tally.hp += event.amount;
      break;
    }
    case 'hp_cost': {
      // The Ritual Circle's drain: on the Witch who cast it, or (2v2) on the teammate inside it,
      // which is that Witch's ALLY COST
      const payer = event.slot ?? slotOf(event.team, 'witch');
      const caster = event.sourceSlot ?? payer;
      if (payer === null || caster === null) break;
      const skill: Slot = event.label === 'RITUAL' ? 'e' : 'w';
      if (payer === caster) t[payer][skill].hp -= event.amount;
      else t[caster][skill].allyCost += event.amount;
      break;
    }
    case 'wind_burn': {
      // `team` owns what burned up: the Sun is on the other side
      const tally = at(otherTeam(event.team), 'sun', 'w');
      if (tally) tally.blocks += 1;
      break;
    }
    case 'winion_death': {
      const tally = at(event.team, 'witch', 'w');
      if (tally && !event.expired) tally.blocks += 1;
      break;
    }
    case 'bone_wall_hit': {
      const tally = at(event.team, 'skelly_belly', 'w');
      if (tally) tally.blocks += 1;
      break;
    }
    case 'bone_wall_break': {
      const tally = at(event.team, 'skelly_belly', 'w');
      if (tally && !event.expired) tally.blocks += 1;
      break;
    }
    case 'skull_cremated': {
      const tally = at(otherTeam(event.team), 'demzo', 'e');
      if (tally) tally.blocks += 1;
      break;
    }
    case 'dodge': {
      // A hit Fastboy blinks out of is his W (Quick Step)'s; the rest are balls passing under an
      // airborne / dashing fighter: Cat Leap, Boar's Rage dash
      const tally = at(event.team, event.warriorId, event.by === 'quick_step' ? 'w' : 'e');
      if (tally) tally.blocks += 1;
      break;
    }
    case 'shield_deflect': {
      const tally =
        event.kind !== 'sunray'
          ? null
          : event.by === 'boar_rage'
            ? at(event.team, 'boar', 'e')
            : at(event.team, 'gods_knight', 'w');
      if (tally) tally.blocks += 1;
      break;
    }
    case 'tentacle_deflect': {
      const tally = event.kind === 'sunray' ? at(event.team, 'hentopius', 'w') : null;
      if (tally) tally.blocks += 1;
      break;
    }
    default:
      break;
  }
}

// =====================================================================================
// One match
// =====================================================================================

export interface FighterEnd {
  hp: number;
  maxHp: number;
  damageDealt: number;
}

export interface ReportResult {
  index: number;
  winner: Team | 'draw';
  durationSec: number;
  /** Per slot (unchanged matches only) */
  fighters: FighterEnd[] | null;
  tallies: FighterTallies[] | null;
  kos: number[] | null;
  unattributed: number;
}

function aiView(state: Readonly<GameState>, noiseShift: number): Readonly<GameState> {
  if (noiseShift === 0 || state.tick < NOISE_SHIFT_FROM_TICK) return state;
  return { ...state, tick: state.tick + noiseShift };
}

/**
 * Switches one fighter's skill off for the whole match. Classic and every E: its button is held up
 * (playReportMatch). Auto Q / W (cast by the game itself): the kit's own cast skips that fighter
 * slot alone, so the same warrior on the other team keeps it. Returns the undo.
 */
export function switchSkillOff(job: Pick<ReportJob, 'off' | 'mode' | 'warriors'>): () => void {
  const off = job.off;
  if (!off || off.skill === 'e' || job.mode === 'classic') return () => {};
  const def = getWarriorDefinition(job.warriors[off.slot]);
  if (off.skill === 'q') {
    const cycle = def.onAutoAttackCycle;
    def.onAutoAttackCycle = function (this: unknown, fighter: FighterState, sim: GameSimulation) {
      if (fighter.id !== off.slot) cycle.call(this, fighter, sim);
    };
    return () => {
      def.onAutoAttackCycle = cycle;
    };
  }
  const secondary = def.secondary;
  if (!secondary) return () => {};
  const onUse = secondary.onUse;
  secondary.onUse = function (this: unknown, fighter: FighterState, sim: GameSimulation) {
    return fighter.id === off.slot ? false : onUse.call(this, fighter, sim);
  };
  return () => {
    secondary.onUse = onUse;
  };
}

export function playReportMatch(job: ReportJob): ReportResult {
  installReportHooks();
  const { warriors, mode, difficulty, noiseShift, off } = job;
  const policy = job.ai === 'scripted' ? computeHeuristicAiInput : computeAiInput;
  const undo = switchSkillOff(job);
  rec = off === null ? newRecorder(warriors) : null;
  unclaimed = 0;
  source = null;
  sourceKey = null;
  throwSlot = null;
  skeletonBallHits.clear();
  hitSets.clear();
  try {
    const sim = new GameSimulation(warriors, { seed: job.simSeed });
    sim.reset(warriors, 'countdown', mode);
    if (off?.skill === 'w') {
      // Iron Hide is on from the start: without W, that Boar never has it
      const fighter = sim.getState().fighters[off.slot];
      if (fighter.hideState === 'up') {
        fighter.hideState = 'off';
        fighter.hideArmor = 0;
      }
    }
    const maxSteps = Math.ceil(((COUNTDOWN_SEC + MATCH_DURATION_SEC) / SIMULATION_STEP_SEC) * 4);
    let steps = 0;
    // Held W skills are counted each time they go up (as npm run skills)
    const armed = (f: FighterState) =>
      f.gkShieldUp || f.tentacleFlickArmed || f.sunWindArmed || f.quickStepArmed || f.hideState === 'up';
    const wasArmed = sim.getState().fighters.map(armed);
    while (sim.getState().status === 'playing') {
      if (++steps > maxSteps) throw new Error(`Match #${job.index} (${warriors.join(', ')}, ${mode}/${difficulty}) never ended`);
      const live = sim.getState();
      let inputs: PlayerInput[];
      if (live.hitstopTimer > 0 || live.phase !== 'playing') {
        inputs = live.fighters.map(() => createEmptyPlayerInput());
      } else {
        const view = aiView(live, noiseShift);
        inputs = live.fighters.map((_, slot) => computeSlotAiInput(view, slot, SIMULATION_STEP_SEC, difficulty, policy));
        if (off) {
          const held = { ...inputs[off.slot] };
          if (off.skill === 'e') held.ult = false;
          else if (mode === 'classic') held[off.skill] = false;
          inputs[off.slot] = held;
        }
      }
      sim.stepWithInputs(inputs, SIMULATION_STEP_SEC);
      const events = sim.drainEvents();
      if (rec) {
        const r = rec;
        for (const event of events) recordEvent(event);
        r.unattributed += unclaimed;
        unclaimed = 0;
        const fighters = sim.getState().fighters;
        fighters.forEach((f, slot) => {
          const up = armed(f);
          if (up && !wasArmed[slot]) r.tallies[slot].w.arms += 1;
          wasArmed[slot] = up;
          if (!r.down[slot] && f.hp <= 0) {
            r.down[slot] = true;
            const by = r.lastHitBy[slot];
            if (by !== null) r.kos[by] += 1;
          }
        });
      }
    }
    const end = sim.getState();
    if (rec) for (let slot = 0; slot < warriors.length; slot++) for (const skill of SLOTS) closeCast(slot, skill);
    return {
      index: job.index,
      winner: end.winner ?? 'draw',
      durationSec: MATCH_DURATION_SEC - end.timeRemaining,
      fighters: rec ? end.fighters.map((f) => ({ hp: Math.max(0, f.hp), maxHp: f.maxHp, damageDealt: f.damageDealt })) : null,
      tallies: rec ? rec.tallies : null,
      kos: rec ? rec.kos : null,
      unattributed: rec ? rec.unattributed : 0,
    };
  } finally {
    undo();
    rec = null;
    source = null;
    sourceKey = null;
    unclaimed = 0;
    hitSets.clear();
  }
}

// Worker thread: play every chunk the main thread sends and send the results back
let workerWeights: Promise<void> | null = null;
if (
  serveTasks<ReportJob[], ReportResult[]>(WORKER_FLAG, async (chunk) => {
    await (workerWeights ??= loadTrainedWeights());
    return chunk.map(playReportMatch);
  })
) {
  // A stale weights file is reported once, by the main thread
  quietTrainedWeightsNotes();
}

// =====================================================================================
// Numbers per duo, warrior and skill
// =====================================================================================

const score = (winner: Team | 'draw', team: Team) => (winner === 'draw' ? 0.5 : winner === team ? 1 : 0);

interface Worth {
  /** Win rate with every skill minus without this one, in win-rate points */
  points: number;
  /** One standard error of `points` */
  error: number;
  /** Win rate without it, 0..1 */
  winWithout: number;
  pairs: number;
}

function worthOf(diffs: number[], without: number[]): Worth | null {
  const n = diffs.length;
  if (n === 0) return null;
  const mean = diffs.reduce((s, d) => s + d, 0) / n;
  const variance = n > 1 ? diffs.reduce((s, d) => s + (d - mean) ** 2, 0) / (n - 1) : 0;
  return { points: mean * 100, error: Math.sqrt(variance / n) * 100, winWithout: without.reduce((s, v) => s + v, 0) / n, pairs: n };
}

interface DuoNumbers {
  duo: string;
  games: number;
  wins: number;
  /** Sum over games of the team's HP left / its max HP */
  hpShare: number;
  seconds: number;
}

interface WarriorNumbers {
  warriorId: string;
  games: number;
  wins: number;
  damage: number;
  kos: number;
  survived: number;
}

interface SkillNumbers {
  warriorId: string;
  slot: Slot;
  skill: string;
  /** Fighter-games of this warrior (unchanged matches) */
  games: number;
  wins: number;
  total: SkillTally;
  worth: Worth | null;
}

/** Every number of one mode, over one difficulty or all the chosen ones */
export interface ReportSection {
  mode: GameplayMode;
  /** null: every chosen difficulty together */
  difficulty: AiDifficulty | null;
  matches: number;
  duos: DuoNumbers[];
  warriors: WarriorNumbers[];
  skills: SkillNumbers[];
  unattributed: number;
}

export function summarizeSection(
  jobs: readonly ReportJob[],
  results: readonly ReportResult[],
  options: Pick<ReportOptions, 'warriors'>,
  mode: GameplayMode,
  difficulty: AiDifficulty | null,
): ReportSection {
  const duos = new Map<string, DuoNumbers>();
  const warriors = new Map<string, WarriorNumbers>(
    options.warriors.map((id) => [id, { warriorId: id, games: 0, wins: 0, damage: 0, kos: 0, survived: 0 }]),
  );
  const skills = new Map<string, SkillNumbers & { diffs: number[]; without: number[] }>();
  const skillOf = (warriorId: string, slot: Slot) => {
    const key = `${warriorId}|${slot}`;
    let s = skills.get(key);
    if (!s) {
      const skill = skillName(warriorId, slot, mode);
      if (skill === null) return null;
      skills.set(key, (s = { warriorId, slot, skill, games: 0, wins: 0, total: emptyTally(), worth: null, diffs: [], without: [] }));
    }
    return s;
  };
  // Every available skill gets a row, even one that never did anything
  for (const id of options.warriors) for (const slot of SLOTS) skillOf(id, slot);
  let matches = 0;
  let unattributed = 0;
  for (const job of jobs) {
    if (job.mode !== mode || (difficulty !== null && job.difficulty !== difficulty)) continue;
    const result = results[job.index - 1];
    if (job.off !== null) {
      const base = results[job.baseIndex - 1];
      const team = teamOfSlot(job.off.slot);
      const s = skillOf(job.warriors[job.off.slot], job.off.skill);
      if (s) {
        s.diffs.push(score(base.winner, team) - score(result.winner, team));
        s.without.push(score(result.winner, team));
      }
      continue;
    }
    if (!result.fighters || !result.tallies || !result.kos) continue;
    matches += 1;
    unattributed += result.unattributed;
    for (const team of [0, 1] as Team[]) {
      const key = job.duos[team];
      const d = duos.get(key) ?? { duo: key, games: 0, wins: 0, hpShare: 0, seconds: 0 };
      const mates = [result.fighters[team], result.fighters[team + 2]];
      d.games += 1;
      d.wins += score(result.winner, team);
      d.hpShare += mates.reduce((s, f) => s + f.hp, 0) / Math.max(1, mates.reduce((s, f) => s + f.maxHp, 0));
      d.seconds += result.durationSec;
      duos.set(key, d);
    }
    for (let slot = 0; slot < 4; slot++) {
      const id = job.warriors[slot];
      const team = teamOfSlot(slot);
      const won = score(result.winner, team);
      const w = warriors.get(id);
      if (w) {
        w.games += 1;
        w.wins += won;
        w.damage += result.fighters[slot].damageDealt;
        w.kos += result.kos[slot];
        w.survived += result.fighters[slot].hp > 0 ? 1 : 0;
      }
      for (const skillSlot of SLOTS) {
        const s = skillOf(id, skillSlot);
        if (!s) continue;
        s.games += 1;
        s.wins += won;
        const tally = result.tallies[slot][skillSlot];
        for (const key of Object.keys(s.total) as (keyof SkillTally)[]) s.total[key] += tally[key];
      }
    }
  }
  return {
    mode,
    difficulty,
    matches,
    duos: [...duos.values()],
    warriors: [...warriors.values()],
    skills: [...skills.values()].map(({ diffs, without, ...s }) => ({ ...s, worth: worthOf(diffs, without) })),
    unattributed,
  };
}

// =====================================================================================
// Printing
// =====================================================================================

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code: string) => (text: string) => (useColor ? `\x1b[${code}m${text}\x1b[0m` : text);
const bold = paint('1');
const dim = paint('2');
const green = paint('32');
const red = paint('31');
const cyan = paint('36');

// oxlint-disable-next-line no-control-regex -- strips the ANSI color codes added above
const visibleLength = (text: string) => text.replace(/\x1b\[[0-9;]*m/g, '').length;

/** Plain-text table: the first `left` columns left-aligned, the rest right-aligned */
function printTable(headers: string[], rows: string[][], left = 1): void {
  const widths = headers.map((h, c) => Math.max(visibleLength(h), ...rows.map((r) => visibleLength(r[c]))));
  const line = (cells: string[]) =>
    cells
      .map((cell, c) => {
        const pad = ' '.repeat(widths[c] - visibleLength(cell));
        return c < left ? cell + pad : pad + cell;
      })
      .join('  ');
  console.log('  ' + bold(line(headers)));
  console.log('  ' + dim(widths.map((w) => '─'.repeat(w)).join('  ')));
  for (const row of rows) console.log('  ' + line(row));
}

const num = (n: number) => n.toLocaleString('en-US');
const warriorName = (id: string) => getWarriorDefinition(id).name;
const duoName = (key: string) => key.split('+').map(warriorName).join(' + ');
const modeLabel = (mode: GameplayMode) => (mode === 'standard' ? 'Auto' : 'Classic');
const modeTitle = (mode: GameplayMode) => (mode === 'standard' ? 'AUTO' : 'CLASSIC');
const rate = (wins: number, games: number) => (games === 0 ? 0 : wins / games);
const pctText = (value: number) => `${Math.round(value * 100)}%`;
/** One standard error of a win rate, in points */
const rateError = (wins: number, games: number) => {
  if (games <= 1) return dim('—');
  const p = wins / games;
  return dim((Math.sqrt((p * (1 - p)) / games) * 100).toFixed(0));
};

/** Per-game value, or a dot when it never happens */
function perGame(total: number, games: number, digits = 1): string {
  if (games === 0 || Math.abs(total) < 1e-9) return dim('·');
  const value = total / games;
  const shown = value.toFixed(digits);
  return Number(shown) === 0 ? dim(`<${(10 ** -digits).toFixed(digits)}`) : shown;
}

/** Win-rate points, colored: worth a lot (green), worth nothing or less (red) */
function points(worth: Worth | undefined | null): string {
  if (!worth) return dim('—');
  const text = `${worth.points >= 0 ? '+' : ''}${worth.points.toFixed(0)}`;
  if (worth.points >= 15) return green(text);
  if (worth.points <= 0) return red(text);
  return text;
}

function signed(points: number): string {
  const text = `${points >= 0 ? '+' : ''}${points.toFixed(0)}`;
  return points >= 5 ? green(text) : points <= -5 ? red(text) : text;
}

function usesOf(slot: Slot, n: SkillNumbers): number {
  const t = n.total;
  if (slot === 'q') return t.shots;
  return t.casts > 0 ? t.casts : t.arms > 0 ? t.arms : t.shots;
}

function hitRate(n: SkillNumbers): string {
  const t = n.total;
  if (t.damage <= 0) return dim('·');
  if (t.shots > 0) return `${Math.round((t.shotsHit / t.shots) * 100)}%`;
  if (t.casts > 0) return `${Math.round((t.castsHit / t.casts) * 100)}%`;
  return dim('·');
}

function printSection(title: string, subtitle: string): void {
  console.log();
  console.log(bold(cyan(`  ${'═'.repeat(76)}`)));
  console.log(bold(cyan(`  ${title}`)) + (subtitle ? dim(`  ${subtitle}`) : ''));
  console.log(bold(cyan(`  ${'═'.repeat(76)}`)));
}

/** Each warrior's own 2v2 win rate in a section (for SYNERGY) */
const warriorRates = (section: ReportSection) =>
  new Map(section.warriors.map((w) => [w.warriorId, rate(w.wins, w.games)]));

function synergyOf(duo: DuoNumbers, rates: Map<string, number>): number {
  const [a, b] = duo.duo.split('+');
  return (rate(duo.wins, duo.games) - ((rates.get(a) ?? 0) + (rates.get(b) ?? 0)) / 2) * 100;
}

function printDuos(section: ReportSection, top: number): void {
  const rates = warriorRates(section);
  const ranked = [...section.duos].sort((a, b) => rate(b.wins, b.games) - rate(a.wins, a.games) || a.duo.localeCompare(b.duo));
  const shown = top > 0 ? ranked.slice(0, top) : ranked;
  console.log();
  console.log(bold('  DUOS') + dim(top > 0 && ranked.length > top ? `  (best ${top} of ${ranked.length})` : `  (${ranked.length})`));
  printTable(
    ['DUO', 'WIN%', '±', 'GAMES', 'HP LEFT', 'TIME', 'SYNERGY'],
    shown.map((d) => [
      duoName(d.duo),
      pctText(rate(d.wins, d.games)),
      rateError(d.wins, d.games),
      num(d.games),
      pctText(d.games === 0 ? 0 : d.hpShare / d.games),
      `${(d.games === 0 ? 0 : d.seconds / d.games).toFixed(0)}s`,
      signed(synergyOf(d, rates)),
    ]),
  );
}

function printWarriors(section: ReportSection): void {
  const ranked = [...section.warriors].filter((w) => w.games > 0).sort((a, b) => rate(b.wins, b.games) - rate(a.wins, a.games));
  console.log();
  console.log(bold('  WARRIORS') + dim('  (every duo a warrior played in, each side it played)'));
  printTable(
    ['WARRIOR', 'WIN%', '±', 'DMG/G', 'KO/G', 'SURVIVE%', 'GAMES'],
    ranked.map((w) => [
      warriorName(w.warriorId),
      pctText(rate(w.wins, w.games)),
      rateError(w.wins, w.games),
      perGame(w.damage, w.games),
      perGame(w.kos, w.games, 2),
      pctText(rate(w.survived, w.games)),
      num(w.games),
    ]),
  );
}

function printSkillTables(section: ReportSection, ablation: boolean): void {
  for (const slot of SLOTS) {
    const rows = section.skills.filter((s) => s.slot === slot && s.games > 0);
    if (rows.length === 0) continue;
    const dmgPerGame = (n: SkillNumbers) => (n.games === 0 ? 0 : n.total.damage / n.games);
    rows.sort((a, b) => (ablation ? (b.worth?.points ?? 0) - (a.worth?.points ?? 0) : dmgPerGame(b) - dmgPerGame(a)));
    console.log();
    console.log(bold(`  ${SLOT_TITLES[slot]}`));
    const headers = ['WARRIOR', 'SKILL'];
    if (ablation) headers.push('POINTS', '±', 'WIN%  ALL → OFF');
    headers.push('USES/G', 'DMG/G', 'DMG/USE', 'HIT%', 'CC S/G', 'BLKS/G', 'HP/G', 'DBL/G', 'ALLY BUFF/G', 'ALLY COST/G');
    printTable(
      headers,
      rows.map((n) => {
        const uses = usesOf(slot, n);
        const row = [warriorName(n.warriorId), n.skill];
        if (ablation) {
          row.push(
            points(n.worth),
            n.worth ? dim(n.worth.error.toFixed(0)) : dim('—'),
            n.worth ? `${pctText(rate(n.wins, n.games))} → ${pctText(n.worth.winWithout)}` : dim('—'),
          );
        }
        row.push(
          perGame(uses, n.games),
          perGame(n.total.damage, n.games),
          uses > 0 && n.total.damage > 0 ? (n.total.damage / uses).toFixed(1) : dim('·'),
          hitRate(n),
          perGame(n.total.cc, n.games),
          perGame(n.total.blocks, n.games),
          perGame(n.total.hp, n.games),
          perGame(n.total.dbl, n.games, 2),
          perGame(n.total.allyBuff, n.games),
          perGame(n.total.allyCost, n.games),
        );
        return row;
      }),
      2,
    );
  }
}

const skillLabel = (s: SkillNumbers) => `${warriorName(s.warriorId)} · ${s.skill} ${dim(`(${s.slot.toUpperCase()})`)}`;

function printReport(
  sections: Map<string, ReportSection>,
  options: ReportOptions,
): void {
  const { difficulties } = options;
  const sectionOf = (mode: GameplayMode, difficulty: AiDifficulty | null) => sections.get(`${mode}|${difficulty ?? 'all'}`);
  for (const mode of options.modes) {
    for (const difficulty of difficulties) {
      const section = sectionOf(mode, difficulty);
      if (!section) continue;
      printSection(`${modeTitle(mode)} · ${difficulty.toUpperCase()} · 2v2 REPORT`, `${num(section.matches)} matches`);
      printDuos(section, options.top);
      printWarriors(section);
      printSkillTables(section, options.ablation);
    }
    if (difficulties.length <= 1) continue;
    const all = sectionOf(mode, null);
    if (!all) continue;
    printSection(`${modeTitle(mode)} · ALL DIFFICULTIES · 2v2 REPORT`, `${difficulties.join(', ')} · ${num(all.matches)} matches`);
    printDuos(all, options.top);
    printWarriors(all);
    printSkillTables(all, options.ablation);

    // Overviews by difficulty
    const ranked = [...all.duos].sort((a, b) => rate(b.wins, b.games) - rate(a.wins, a.games) || a.duo.localeCompare(b.duo));
    const shown = options.top > 0 ? ranked.slice(0, options.top) : ranked;
    console.log();
    console.log(bold('  DUO WIN% BY DIFFICULTY') + dim('  (best overall first)'));
    printTable(
      ['DUO', ...difficulties.map((d) => d.toUpperCase()), 'ALL'],
      shown.map((d) => [
        duoName(d.duo),
        ...difficulties.map((diff) => {
          const at = sectionOf(mode, diff)?.duos.find((x) => x.duo === d.duo);
          return at && at.games > 0 ? pctText(rate(at.wins, at.games)) : dim('—');
        }),
        pctText(rate(d.wins, d.games)),
      ]),
    );
    const skillAt = (diff: AiDifficulty, s: SkillNumbers) =>
      sectionOf(mode, diff)?.skills.find((x) => x.warriorId === s.warriorId && x.slot === s.slot);
    if (options.ablation) {
      console.log();
      console.log(bold('  POINTS BY DIFFICULTY') + dim('  (every skill, most valuable first)'));
      const bySkill = [...all.skills].filter((s) => s.games > 0).sort((a, b) => (b.worth?.points ?? 0) - (a.worth?.points ?? 0));
      printTable(
        ['SKILL', ...difficulties.map((d) => d.toUpperCase()), 'ALL'],
        bySkill.map((s) => [skillLabel(s), ...difficulties.map((d) => points(skillAt(d, s)?.worth)), points(s.worth)]),
      );
    }
    const blocksPerGame = (n: SkillNumbers | undefined) => (n && n.games > 0 ? n.total.blocks / n.games : 0);
    const blockers = all.skills.filter((s) => s.total.blocks > 0).sort((a, b) => blocksPerGame(b) - blocksPerGame(a));
    if (blockers.length > 0) {
      console.log();
      console.log(bold('  BLKS/G BY DIFFICULTY') + dim('  (enemy shots or beams stopped per game, most first)'));
      printTable(
        ['SKILL', ...difficulties.map((d) => d.toUpperCase()), 'ALL'],
        blockers.map((s) => [
          skillLabel(s),
          ...difficulties.map((d) => {
            const at = skillAt(d, s);
            return perGame(at?.total.blocks ?? 0, at?.games ?? 0);
          }),
          perGame(s.total.blocks, s.games),
        ]),
      );
    }
  }
  console.log();
  if (options.ablation) {
    console.log(
      dim(
        '  POINTS = win rate with every skill minus with this one switched off (that fighter only; same matches replayed).\n' +
          '  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).',
      ),
    );
  }
  console.log(
    dim(
      '  Per game (/G) numbers come from the unchanged matches. SYNERGY = duo WIN% minus the mean of its two warriors\' WIN%.\n' +
        '  npm run skills:2v2 -- --help explains each column.',
    ),
  );
}

function progressBar(done: number, total: number, width = 30): string {
  const filled = Math.round((done / total) * width);
  return '█'.repeat(filled) + dim('░'.repeat(width - filled));
}

// =====================================================================================
// Main
// =====================================================================================

/** Plays the jobs (inline on one thread, else on worker threads), results in job order */
async function runJobs(jobs: ReportJob[], threads: number, onProgress: (done: number) => void): Promise<ReportResult[]> {
  const chunks: ReportJob[][] = [];
  for (let i = 0; i < jobs.length; i += CHUNK_SIZE) chunks.push(jobs.slice(i, i + CHUNK_SIZE));
  if (threads <= 1) {
    const results: ReportResult[] = [];
    for (const chunk of chunks) {
      results.push(...chunk.map(playReportMatch));
      onProgress(results.length);
    }
    return results;
  }
  const pool = new TaskPool<ReportJob[], ReportResult[]>(threads, new URL(import.meta.url), WORKER_FLAG);
  try {
    let done = 0;
    const out = await pool.run(chunks, (finished) => {
      done = Math.min(jobs.length, finished * CHUNK_SIZE);
      onProgress(done);
    });
    return out.flat();
  } finally {
    await pool.close();
  }
}

export async function main(argv: string[]): Promise<number> {
  await loadTrainedWeights();
  let options: ReportOptions | null;
  try {
    options = parseReportOptions(argv);
  } catch (error) {
    console.error(red(`Error: ${(error as Error).message}`));
    console.log(HELP);
    return 1;
  }
  if (!options) {
    console.log(HELP);
    return 0;
  }
  const opts = options;
  try {
    installReportHooks();
  } catch (error) {
    console.error(red(`Error: ${(error as Error).message}`));
    return 1;
  }

  const lineups = listLineups(opts);
  if (lineups.length === 0) {
    console.error(red('Error: no lineups for these options'));
    return 1;
  }
  const jobs = buildReportJobs(opts);
  const baseCount = jobs.filter((j) => j.off === null).length;
  const threads = Math.max(1, Math.min(opts.threads, Math.ceil(jobs.length / CHUNK_SIZE)));
  const trained = opts.ai === 'game' && hasTrainedPolicyWeights();
  const teamNets = opts.warriors.filter((id) => getTrainedTeamNet(id) !== null).length;

  console.log();
  console.log(bold(cyan('  DODGEBALL WARRIORS · 2v2 BALANCE & SKILL REPORT')));
  console.log(
    `  ${bold(`${num(rosterDuos(opts.warriors).length)} duos, ${num(lineups.length)} lineups`)}` +
      (opts.duo ? ` (${duoName(duoKey(opts.duo))} against the rest)` : '') +
      ` × ${num(opts.games)} game${opts.games === 1 ? '' : 's'} on ${opts.modes.map(modeLabel).join(' + ')} × ` +
      `${opts.difficulties.join(', ')} = ${num(baseCount)} matches` +
      (opts.ablation ? ` + ${num(jobs.length - baseCount)} replays with one skill switched off` : ''),
  );
  console.log(
    dim(
      `  ${opts.warriors.length} warriors${opts.disjoint ? ' · disjoint duos only' : ''}${opts.mirrors ? ' · mirrors' : ''} · ` +
        `${trained ? `trained network AI (2v2 networks: ${teamNets ? `${teamNets} of ${opts.warriors.length}` : 'none yet, the 1v1 ones play'})` : 'scripted AI'} + team play · ` +
        `seed ${opts.seed} · ${threads} thread${threads === 1 ? '' : 's'}`,
    ),
  );
  console.log();

  const started = performance.now();
  let lastDraw = 0;
  const showProgress = (done: number) => {
    if (!process.stdout.isTTY) return;
    const now = performance.now();
    if (done < jobs.length && now - lastDraw < 100) return;
    lastDraw = now;
    const secs = ((now - started) / 1000).toFixed(0);
    process.stdout.write(`\r  Simulating ${progressBar(done, jobs.length)} ${num(done)} / ${num(jobs.length)}  ${dim(`${secs}s`)}`);
  };

  let results: ReportResult[];
  try {
    results = await runJobs(jobs, threads, showProgress);
  } catch (error) {
    if (process.stdout.isTTY) process.stdout.write('\r\x1b[2K');
    console.error(red(`  Simulation failed: ${(error as Error).message}`));
    return 1;
  }
  const elapsed = (performance.now() - started) / 1000;
  if (process.stdout.isTTY) process.stdout.write('\r\x1b[2K');
  console.log(`  ${green('✓')} ${num(results.length)} matches ${dim(`in ${elapsed.toFixed(1)}s on ${threads} thread${threads === 1 ? '' : 's'}`)}`);

  const sections = new Map<string, ReportSection>();
  for (const mode of opts.modes) {
    for (const difficulty of opts.difficulties) sections.set(`${mode}|${difficulty}`, summarizeSection(jobs, results, opts, mode, difficulty));
    if (opts.difficulties.length > 1) sections.set(`${mode}|all`, summarizeSection(jobs, results, opts, mode, null));
  }
  printReport(sections, opts);

  // Damage the hooks could not tie to a skill: a sign the engine changed under them
  const unattributed = results.reduce((s, r) => s + r.unattributed, 0);
  const dealt = [...sections.values()]
    .filter((s) => s.difficulty !== null || opts.difficulties.length === 1)
    .reduce((s, x) => s + x.skills.reduce((t, k) => t + k.total.damage, 0), 0);
  if (unattributed > dealt * 0.005) {
    console.log(red(`  ${num(Math.round(unattributed))} damage could not be credited to a skill: check the hooks in scripts/report-2v2.ts`));
  }

  if (opts.json) {
    const perGameOf = (total: SkillTally, games: number) =>
      Object.fromEntries((Object.keys(total) as (keyof SkillTally)[]).map((key) => [key, games === 0 ? 0 : total[key] / games]));
    const sectionJson = (s: ReportSection) => {
      const rates = warriorRates(s);
      return {
        mode: s.mode,
        difficulty: s.difficulty ?? 'all',
        matches: s.matches,
        duos: s.duos.map((d) => ({
          duo: d.duo.split('+'),
          games: d.games,
          winRate: rate(d.wins, d.games),
          hpLeft: d.games === 0 ? 0 : d.hpShare / d.games,
          seconds: d.games === 0 ? 0 : d.seconds / d.games,
          synergy: synergyOf(d, rates) / 100,
        })),
        warriors: s.warriors.map((w) => ({
          warrior: w.warriorId,
          games: w.games,
          winRate: rate(w.wins, w.games),
          damagePerGame: w.games === 0 ? 0 : w.damage / w.games,
          kosPerGame: w.games === 0 ? 0 : w.kos / w.games,
          survival: rate(w.survived, w.games),
        })),
        skills: s.skills.map((k) => ({
          warrior: k.warriorId,
          slot: k.slot,
          skill: k.skill,
          games: k.games,
          winWith: rate(k.wins, k.games),
          worth: k.worth,
          perGame: perGameOf(k.total, k.games),
        })),
      };
    };
    const { games, modes, difficulties, warriors, duo, seed, ai, ablation, mirrors, disjoint } = opts;
    writeFileSync(
      opts.json,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          options: { games, modes, difficulties, warriors, duo, seed, ai, ablation, mirrors, disjoint },
          sections: [...sections.values()].map(sectionJson),
        },
        null,
        2,
      ) + '\n',
    );
    console.log(dim(`  Wrote every number to ${opts.json}`));
  }
  console.log(dim(`  Simulated ${num(results.length)} matches in ${elapsed.toFixed(1)}s.`));
  console.log();
  return 0;
}
