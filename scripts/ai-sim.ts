/**
 * Headless AI vs AI simulator: plays full matches on the real engine with the real AI
 * (no rendering, no audio) and prints balance stats. Every warrior fights every other
 * warrior N times (default 10) on each difficulty of each game mode, spread over worker
 * threads. Launched by scripts/ai-sim.mjs, which bundles this file first:
 *
 *   npm run sim                       10 games per matchup, every mode x difficulty
 *   npm run sim -- --help             every option
 *   npm run sim -- --team-a cat,boar --team-b witch,demzo     a 2v2 lineup (four AIs)
 *   npm run sim -- --2v2              2v2 round robin: every duo vs every other duo, 5 games each
 *
 * Every fighter uses the same difficulty, as in the in-game AI vs AI mode.
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { performance } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { computeAiInput, computeHeuristicAiInput } from '../src/engine/ai';
import { hasTrainedPolicyWeights, loadTrainedWeights, quietTrainedWeightsNotes } from '../src/engine/ai/policyNet';
import { computeSlotAiInput } from '../src/engine/ai/teamView';
import { COUNTDOWN_SEC, MATCH_DURATION_SEC, SIMULATION_STEP_SEC } from '../src/engine/constants';
import { GameSimulation, type MatchWarriorIds } from '../src/engine/simulation';
import { TEAM_SLOTS, lineupToSlots, routeSlotInputs, teamOfSlot, validateTeamLineup, type TeamLineup } from '../src/engine/teams';
import { createEmptyPlayerInput } from '../src/engine/types';
import type { AiDifficulty, GameplayMode, GameState, PlayerInput, SlotController, Team } from '../src/engine/types';
import { getWarriorDefinition, PLAYABLE_WARRIOR_IDS } from '../src/engine/warriors/registry';

const ALL_MODES: readonly GameplayMode[] = ['standard', 'classic'];
const ALL_DIFFICULTIES: readonly AiDifficulty[] = ['chill', 'normal', 'sweaty', 'perfect'];
export const DIFFICULTY_WEIGHTS: Record<AiDifficulty, number> = {
  chill: 0.75,
  normal: 0.95,
  sweaty: 1.05,
  perfect: 1.25,
};
/**
 * Which AI plays: 'game' = exactly what the game runs (each warrior's trained network when
 * trainedWeights.json has one, else the scripted AI); 'scripted' = always the hand-written
 * AI; 'trained' = always the networks (an error if there are no weights).
 */
type SimAi = 'game' | 'scripted' | 'trained';
const ALL_AIS: readonly SimAi[] = ['game', 'scripted', 'trained'];
export const DEFAULT_GAMES = 10;
/** --2v2: games per matchup when -n is not given (a round robin has far more matchups) */
export const DEFAULT_2V2_GAMES = 5;
const DEFAULT_SEED = 1;
/** Matches handed to a worker thread at a time */
const CHUNK_SIZE = 40;
/** --2v2: a four-AI match takes over ten times as long as a 1v1, so smaller chunks keep every thread busy */
const ROUND_ROBIN_CHUNK_SIZE = 4;

/**
 * The engine and AI are deterministic: the AI's "randomness" all comes from the tick
 * counter, so a pairing would replay the same match every time. Each match shows the AI a
 * tick counter shifted by its own seeded amount (not before this tick, so the opening
 * "not in the first N ticks" guards keep their real timing). The simulation itself is
 * untouched. --exact turns the shift off.
 */
const NOISE_SHIFT_FROM_TICK = 60;
const MAX_NOISE_SHIFT = 1_000_000;

// =====================================================================================
// Options
// =====================================================================================

export interface SimOptions {
  /** Games each pair of warriors plays, per difficulty of each mode */
  games: number;
  modes: GameplayMode[];
  difficulties: AiDifficulty[];
  /** In roster order */
  warriors: string[];
  seed: number;
  mirrors: boolean;
  exact: boolean;
  log: boolean;
  json: string | null;
  threads: number;
  ai: SimAi;
  /** 2v2 (--team-a / --team-b): the one lineup every game plays, sides swapping each game; null = 1v1 */
  lineup: TeamLineup | null;
  /** --2v2: every duo against every other duo (listTeamMatchups); never with `lineup` */
  roundRobin: boolean;
}

const defaultThreads = () => Math.max(1, Math.min(16, availableParallelism() - 1));

const HELP = `
AI vs AI simulator: full matches on the real engine + AI, no rendering.
Every warrior fights every other warrior N times on each difficulty of each mode.

Usage: npm run sim -- [options]

  -n, --games <n>            games per matchup, for EACH difficulty of EACH mode
                             (default ${DEFAULT_GAMES}: Cat vs Sun ${DEFAULT_GAMES}x on chill, ${DEFAULT_GAMES}x on normal,
                             ${DEFAULT_GAMES}x on sweaty, ${DEFAULT_GAMES}x on perfect, in Auto and again in
                             Classic; same for every pair. With --2v2: default ${DEFAULT_2V2_GAMES})
      --standard, --auto     only the Auto (Standard) mode results (same as -m standard)
      --classic              only the Classic mode results (same as -m classic)
  -m, --modes <list>         auto,classic (default: all; "standard" also means auto)
  -d, --difficulties <list>  ${ALL_DIFFICULTIES.join(',')} (default: all)
  -w, --warriors <list>      warrior pool (default: all ${PLAYABLE_WARRIOR_IDS.length})
                             ${PLAYABLE_WARRIOR_IDS.join(',')}
  -s, --seed <n>             same seed = same matches (default ${DEFAULT_SEED})
  -t, --threads <n>          CPU threads to use (default: cores - 1, here ${defaultThreads()})
      --mirrors              also play mirror matches (cat vs cat...); with --2v2, also
                             duos that share a warrior and each duo against itself
      --ai <which>           game (default: what the game runs, the trained networks if
                             there are weights) | scripted (the hand-written AI with its
                             own difficulty settings) | trained (always the networks)
      --exact                no AI noise shift: each pairing plays exactly as the in-game
                             AI vs AI does (so a repeated pairing repeats its result)
      --log                  print every match result
      --json <file>          also write every match to a JSON file
      --2v2                  2v2 round robin, four AIs: every duo (two different warriors)
                             against every other duo with no warrior in common, -n games
                             (default ${DEFAULT_2V2_GAMES}) on each difficulty of each mode. Sides swap
                             every game, teammates every other pair of games. -w needs at
                             least 4 warriors (2 with --mirrors). All ${PLAYABLE_WARRIOR_IDS.length} warriors: ${listDuos(PLAYABLE_WARRIOR_IDS).length} duos,
                             ${listTeamMatchups(PLAYABLE_WARRIOR_IDS, false).length} matchups (${listTeamMatchups(PLAYABLE_WARRIOR_IDS, true).length} with --mirrors). Not with --team-a / -b
      --team-a <w1,w2>       2v2: Team A's two warriors, never one twice (needs --team-b).
                             Every game of each mode x difficulty plays this lineup, four
                             AIs, sides swapping each game; -w and --mirrors do not apply
      --team-b <w3,w4>       2v2: Team B's two warriors (either may also be on Team A)
  -h, --help                 this help

Examples:
  npm run sim
  npm run sim --classic                (the -- can be left out for --standard / --classic / --2v2)
  npm run sim -- --standard -n 300
  npm run sim -- --classic -d sweaty
  npm run sim -- -w cat,boar,witch
  npm run sim -- --json sim-results.json
  npm run sim -- --2v2                 every duo vs every other duo, ${DEFAULT_2V2_GAMES} games each
  npm run sim -- --standard --2v2 -w cat,boar,witch,demzo
  npm run sim -- --2v2 -n 10
`;

function parseList<T extends string>(raw: string | undefined, allowed: readonly T[], label: string): T[] {
  if (raw === undefined || raw.trim() === '' || raw.trim() === 'all') return [...allowed];
  const picked = raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  for (const item of picked) {
    if (!allowed.includes(item as T)) {
      throw new Error(`Unknown ${label} "${item}". Pick from: ${allowed.join(', ')}`);
    }
  }
  return [...new Set(picked)] as T[];
}

function parseWholeNumber(raw: string | undefined, fallback: number, label: string, min: number): number {
  const value = raw === undefined ? fallback : Number(raw);
  if (!Number.isInteger(value) || value < min) throw new Error(`${label} must be a whole number >= ${min}`);
  return value;
}

export function parseOptions(argv: string[]): SimOptions | null {
  const { values } = parseArgs({
    args: argv,
    options: {
      games: { type: 'string', short: 'n' },
      modes: { type: 'string', short: 'm' },
      standard: { type: 'boolean' },
      auto: { type: 'boolean' },
      classic: { type: 'boolean' },
      difficulties: { type: 'string', short: 'd' },
      warriors: { type: 'string', short: 'w' },
      seed: { type: 'string', short: 's' },
      threads: { type: 'string', short: 't' },
      mirrors: { type: 'boolean' },
      exact: { type: 'boolean' },
      ai: { type: 'string' },
      log: { type: 'boolean' },
      json: { type: 'string' },
      'team-a': { type: 'string' },
      'team-b': { type: 'string' },
      '2v2': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
    strict: true,
  });
  if (values.help) return null;

  // `npm run sim --classic` without the `--` reaches us as npm_config_classic=true, not as an
  // argument (the same for --standard / --auto / --2v2)
  const npmFlag = (name: string) => process.env[`npm_config_${name}`] === 'true';
  const roundRobin = (values['2v2'] ?? false) || npmFlag('2v2');
  if (roundRobin && (values['team-a'] !== undefined || values['team-b'] !== undefined)) {
    throw new Error('--2v2 plays every duo against every other duo, --team-a / --team-b one lineup: pick one of the two');
  }

  const games = parseWholeNumber(values.games, roundRobin ? DEFAULT_2V2_GAMES : DEFAULT_GAMES, '--games', 1);
  const seed = parseWholeNumber(values.seed, DEFAULT_SEED, '--seed', Number.MIN_SAFE_INTEGER);
  const threads = parseWholeNumber(values.threads, defaultThreads(), '--threads', 1);

  const lineup = parseLineup(values['team-a'], values['team-b']);
  // Roster order, whatever order -w lists them in, so a matchup always plays the same games
  const picked = lineup ? [...new Set([...lineup.teamA, ...lineup.teamB])] : parseList(values.warriors, PLAYABLE_WARRIOR_IDS, 'warrior');
  const warriors = PLAYABLE_WARRIOR_IDS.filter((id) => picked.includes(id));
  const mirrors = values.mirrors ?? false;
  if (roundRobin) {
    // Two duos that share no warrior need four; --mirrors lets duos share, so one duo (two) will do
    if (warriors.length < (mirrors ? 2 : 4)) {
      throw new Error(
        mirrors
          ? '--2v2 needs at least 2 warriors (one duo)'
          : '--2v2 needs at least 4 warriors (two duos with no warrior in common), or add --mirrors to let duos share warriors',
      );
    }
  } else if (!lineup && warriors.length < 2 && !mirrors) throw new Error('Pick at least 2 warriors (or add --mirrors)');

  // The menus call 'standard' "Auto": accept either name
  let modes = parseList(values.modes?.replace(/\bauto\b/gi, 'standard'), ALL_MODES, 'mode');
  // --standard / --auto / --classic: only those modes (added to any -m list)
  const onlyStandard = values.standard || values.auto || npmFlag('standard') || npmFlag('auto');
  const onlyClassic = values.classic || npmFlag('classic');
  if (onlyStandard || onlyClassic) {
    const pickedModes = new Set<GameplayMode>(values.modes === undefined ? [] : modes);
    if (onlyStandard) pickedModes.add('standard');
    if (onlyClassic) pickedModes.add('classic');
    modes = ALL_MODES.filter((mode) => pickedModes.has(mode));
  }

  const [ai] = parseList(values.ai, ALL_AIS, 'AI');
  if (values.ai !== undefined && values.ai.includes(',')) throw new Error('--ai takes one value');
  if (ai === 'trained' && !hasTrainedPolicyWeights()) {
    throw new Error('--ai trained: no trained weights (run npm run train)');
  }

  return {
    games,
    modes,
    difficulties: parseList(values.difficulties, ALL_DIFFICULTIES, 'difficulty'),
    warriors,
    seed,
    mirrors,
    exact: values.exact ?? false,
    log: values.log ?? false,
    json: values.json ?? null,
    threads,
    ai: values.ai === undefined ? 'game' : ai,
    lineup,
    roundRobin,
  };
}

/**
 * --team-a / --team-b: two different warriors each (a warrior may appear on both teams, and both
 * teams may field the same duo), or null for a 1v1 sim
 */
export function parseLineup(rawA: string | undefined, rawB: string | undefined): TeamLineup | null {
  if (rawA === undefined && rawB === undefined) return null;
  if (rawA === undefined || rawB === undefined) throw new Error('2v2 needs both --team-a and --team-b');
  const team = (raw: string, label: string): [string, string] => {
    const ids = raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (ids.length !== 2) throw new Error(`${label} takes exactly two warriors (got "${raw}")`);
    for (const id of ids) {
      if (!PLAYABLE_WARRIOR_IDS.includes(id)) {
        throw new Error(`Unknown warrior "${id}" in ${label}. Pick from: ${PLAYABLE_WARRIOR_IDS.join(', ')}`);
      }
    }
    if (ids[0] === ids[1]) throw new Error(`${label} has ${ids[0]} twice: a team's two warriors must differ`);
    return [ids[0], ids[1]];
  };
  return { teamA: team(rawA, '--team-a'), teamB: team(rawB, '--team-b') };
}

// =====================================================================================
// The match list: every matchup N times on each mode x difficulty
// =====================================================================================

export interface MatchJob {
  /** 1-based, in list order */
  index: number;
  mode: GameplayMode;
  difficulty: AiDifficulty;
  /** [team 0 (bottom), team 1 (top)], or a 2v2's four by fighter slot [A0, B0, A1, B1] */
  warriors: [string, string] | [string, string, string, string];
  noiseShift: number;
  ai: SimAi;
  /** 2v2: who drives each slot (always four AIs here, routed like the game routes them) */
  controllers?: SlotController[];
  /** 2v2: the side (team) the --team-a lineup plays this game */
  lineupASide?: Team;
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

/** Every pair of warriors once (in roster order), plus each warrior vs itself with --mirrors */
function listMatchups(warriors: string[], mirrors: boolean): [string, string][] {
  const pairs: [string, string][] = [];
  warriors.forEach((a, i) => {
    warriors.forEach((b, j) => {
      if (j > i || (mirrors && j === i)) pairs.push([a, b]);
    });
  });
  return pairs;
}

/**
 * Each pair plays `games` times per mode x difficulty, swapping sides every game (half the
 * games each on the bottom side). A game's noise shift comes only from the seed and the
 * game itself (mode, difficulty, pair, game number), so a matchup plays the same games
 * whatever else is selected and however many threads run them.
 */
export function buildJobs(options: SimOptions): MatchJob[] {
  if (options.lineup) return buildTeamJobs(options, options.lineup);
  if (options.roundRobin) return buildRoundRobinJobs(options);
  const jobs: MatchJob[] = [];
  const matchups = listMatchups(options.warriors, options.mirrors);
  for (const mode of options.modes) {
    for (const difficulty of options.difficulties) {
      for (const [a, b] of matchups) {
        for (let game = 0; game < options.games; game++) {
          const noiseShift = options.exact
            ? 0
            : 1 + Math.floor(mulberry32(hashString(`${options.seed}|${mode}|${difficulty}|${a}|${b}|${game}`))() * MAX_NOISE_SHIFT);
          jobs.push({
            index: jobs.length + 1,
            mode,
            difficulty,
            warriors: game % 2 === 0 ? [a, b] : [b, a],
            noiseShift,
            ai: options.ai,
          });
        }
      }
    }
  }
  return jobs;
}

/** 2v2: the lineup plays `games` times per mode x difficulty, --team-a on side 0 in even games and side 1 in odd ones */
function buildTeamJobs(options: SimOptions, lineup: TeamLineup): MatchJob[] {
  const jobs: MatchJob[] = [];
  const key = `${lineup.teamA.join('+')}|${lineup.teamB.join('+')}`;
  for (const mode of options.modes) {
    for (const difficulty of options.difficulties) {
      for (let game = 0; game < options.games; game++) {
        const noiseShift = options.exact
          ? 0
          : 1 + Math.floor(mulberry32(hashString(`${options.seed}|2v2|${mode}|${difficulty}|${key}|${game}`))() * MAX_NOISE_SHIFT);
        const lineupASide: Team = game % 2 === 0 ? 0 : 1;
        const sides: TeamLineup = lineupASide === 0 ? lineup : { teamA: lineup.teamB, teamB: lineup.teamA };
        jobs.push({
          index: jobs.length + 1,
          mode,
          difficulty,
          warriors: lineupToSlots(sides),
          noiseShift,
          ai: options.ai,
          controllers: ['ai', 'ai', 'ai', 'ai'],
          lineupASide,
        });
      }
    }
  }
  return jobs;
}

/** Every duo of two different warriors, in roster order (9 warriors: 36) */
export function listDuos(warriors: readonly string[]): [string, string][] {
  const duos: [string, string][] = [];
  warriors.forEach((a, i) => warriors.slice(i + 1).forEach((b) => duos.push([a, b])));
  return duos;
}

/** A duo's name in the results: its warriors in roster order, "cat+boar" */
const duoKey = (duo: readonly string[]) => duo.join('+');

/**
 * --2v2: every pair of duos once, in roster order. Without --mirrors only duos with no warrior in
 * common, four different warriors on the court (9 warriors: 378); --mirrors adds the pairs that share
 * a warrior and each duo against itself (666). A team never fields one warrior twice either way.
 */
export function listTeamMatchups(warriors: readonly string[], mirrors: boolean): [[string, string], [string, string]][] {
  const duos = listDuos(warriors);
  const matchups: [[string, string], [string, string]][] = [];
  duos.forEach((a, i) => {
    for (const b of duos.slice(mirrors ? i : i + 1)) {
      if (!mirrors && a.some((id) => b.includes(id))) continue;
      matchups.push([a, b]);
    }
  });
  return matchups;
}

/**
 * --2v2: every matchup plays `games` times per mode x difficulty. Sides swap every game (its first
 * duo on side 0 in even games), and teammates swap places every other pair of games, so -n 4 plays
 * both duos on both sides in both teammate orders. A game's noise shift comes only from the seed and
 * the game itself (mode, difficulty, duos, game number), so a matchup plays the same games whatever
 * else is picked and however many threads run them.
 */
function buildRoundRobinJobs(options: SimOptions): MatchJob[] {
  const jobs: MatchJob[] = [];
  const matchups = listTeamMatchups(options.warriors, options.mirrors);
  for (const mode of options.modes) {
    for (const difficulty of options.difficulties) {
      for (const [a, b] of matchups) {
        for (let game = 0; game < options.games; game++) {
          const noiseShift = options.exact
            ? 0
            : 1 + Math.floor(mulberry32(hashString(`${options.seed}|2v2rr|${mode}|${difficulty}|${duoKey(a)}|${duoKey(b)}|${game}`))() * MAX_NOISE_SHIFT);
          const [side0, side1] = game % 2 === 0 ? [a, b] : [b, a];
          const order = (duo: [string, string]): [string, string] => (Math.floor(game / 2) % 2 === 0 ? duo : [duo[1], duo[0]]);
          const warriors = lineupToSlots({ teamA: order(side0), teamB: order(side1) });
          // Never one warrior twice on a team (the engine refuses such a match too)
          const problems = validateTeamLineup(warriors);
          if (problems.length > 0) throw new Error(`--2v2: ${problems.join('; ')}`);
          jobs.push({
            index: jobs.length + 1,
            mode,
            difficulty,
            warriors,
            noiseShift,
            ai: options.ai,
            controllers: ['ai', 'ai', 'ai', 'ai'],
          });
        }
      }
    }
  }
  return jobs;
}

// =====================================================================================
// One match
// =====================================================================================

interface FighterResult {
  warriorId: string;
  hp: number;
  maxHp: number;
  damageDealt: number;
  hitsLanded: number;
  dodges: number;
  projectilesThrown: number;
  specialsUsed: number;
}

interface MatchResult {
  index: number;
  mode: GameplayMode;
  difficulty: AiDifficulty;
  noiseShift: number;
  winner: Team | 'draw';
  end: 'ko' | 'timeup';
  durationSec: number;
  /** By fighter slot: [team 0, team 1], or a 2v2's [A0, B0, A1, B1] */
  fighters: FighterResult[];
  /** 2v2: the side the --team-a lineup played */
  lineupASide?: Team;
}

function aiView(state: Readonly<GameState>, noiseShift: number): Readonly<GameState> {
  if (noiseShift === 0 || state.tick < NOISE_SHIFT_FROM_TICK) return state;
  return { ...state, tick: state.tick + noiseShift };
}

/** Steps a match exactly like the live session does: idle inputs during countdown / hitstop, AI inputs otherwise */
function playMatch(job: MatchJob): MatchResult {
  const { warriors, mode, difficulty, noiseShift, index } = job;
  const aiInput =
    job.ai === 'scripted'
      ? computeHeuristicAiInput
      : job.ai === 'trained' && !hasTrainedPolicyWeights()
        ? () => {
            throw new Error('--ai trained: no trained weights (run npm run train)');
          }
        : computeAiInput;
  const ids: MatchWarriorIds = warriors;
  const sim = new GameSimulation(ids);
  sim.reset(ids, 'countdown', mode);
  const idle = createEmptyPlayerInput();
  // Generous cap: countdown + full clock, with room for every hitstop frame
  const maxSteps = Math.ceil(((COUNTDOWN_SEC + MATCH_DURATION_SEC) / SIMULATION_STEP_SEC) * 4);
  let steps = 0;

  while (sim.getState().status === 'playing') {
    if (++steps > maxSteps) {
      throw new Error(`Match #${index} (${warriors.join(' vs ')}, ${mode}/${difficulty}, noise ${noiseShift}) never ended`);
    }
    const live = sim.getState();
    let inputs: PlayerInput[];
    if (live.hitstopTimer > 0 || live.phase !== 'playing') {
      inputs = live.fighters.map(() => createEmptyPlayerInput());
    } else if (live.fighters.length > 2) {
      // 2v2: every slot from its controller, exactly as the game routes them (no players here)
      const view = aiView(live, noiseShift);
      inputs = routeSlotInputs(job.controllers ?? ['ai', 'ai', 'ai', 'ai'], { p1: idle, p2: idle }, (slot) =>
        computeSlotAiInput(view, slot, SIMULATION_STEP_SEC, difficulty, aiInput),
      );
    } else {
      const view = aiView(live, noiseShift);
      inputs = [
        aiInput(view, 0, SIMULATION_STEP_SEC, difficulty),
        aiInput(view, 1, SIMULATION_STEP_SEC, difficulty),
      ];
    }
    sim.stepWithInputs(inputs, SIMULATION_STEP_SEC);
    sim.drainEvents();
  }

  const end = sim.getState();
  const fighter = (slot: number): FighterResult => {
    const f = end.fighters[slot];
    return {
      warriorId: f.warriorId,
      hp: f.hp,
      maxHp: f.maxHp,
      damageDealt: f.damageDealt,
      hitsLanded: f.hitsLanded,
      dodges: f.dodgesCount,
      projectilesThrown: f.projectilesThrown,
      specialsUsed: f.specialsUsed,
    };
  };
  return {
    index,
    mode,
    difficulty,
    noiseShift,
    winner: end.winner ?? 'draw',
    end: end.status === 'ko' ? 'ko' : 'timeup',
    // Rounded: summed frame times drift (9.016666666666154)
    durationSec: Math.round((MATCH_DURATION_SEC - end.timeRemaining) * 1000) / 1000,
    fighters: end.fighters.map((_, slot) => fighter(slot)),
    ...(job.lineupASide === undefined ? {} : { lineupASide: job.lineupASide }),
  };
}

// =====================================================================================
// Running the list: worker threads (this same bundled file), or inline with -t 1
// =====================================================================================

function runInline(jobs: MatchJob[], onProgress: (done: number) => void): MatchResult[] {
  const results: MatchResult[] = [];
  for (const job of jobs) {
    results.push(playMatch(job));
    if (results.length % 10 === 0) onProgress(results.length);
  }
  onProgress(results.length);
  return results;
}

function runInWorkers(jobs: MatchJob[], threads: number, chunkSize: number, onProgress: (done: number) => void): Promise<MatchResult[]> {
  return new Promise((resolve, reject) => {
    const results: MatchResult[] = new Array(jobs.length);
    const workers: Worker[] = [];
    let next = 0;
    let done = 0;
    let failed = false;

    const feed = (worker: Worker) => {
      if (next >= jobs.length) {
        void worker.terminate();
        return;
      }
      const chunk = jobs.slice(next, next + chunkSize);
      next += chunk.length;
      worker.postMessage(chunk);
    };
    const fail = (error: unknown) => {
      if (failed) return;
      failed = true;
      for (const w of workers) void w.terminate();
      reject(error instanceof Error ? error : new Error(String(error)));
    };

    const count = Math.min(threads, Math.ceil(jobs.length / chunkSize));
    for (let i = 0; i < count; i++) {
      const worker = new Worker(new URL(import.meta.url), { workerData: { aiSimWorker: true } });
      workers.push(worker);
      worker.on('message', (chunk: MatchResult[]) => {
        for (const result of chunk) results[result.index - 1] = result;
        done += chunk.length;
        onProgress(done);
        if (done === jobs.length) resolve(results);
        feed(worker);
      });
      worker.on('error', fail);
      feed(worker);
    }
  });
}

// Worker thread: play every chunk the main thread sends and send the results back
if (!isMainThread && (workerData as { aiSimWorker?: boolean } | null)?.aiSimWorker && parentPort) {
  const port = parentPort;
  // A stale trainedWeights.json is reported once, by the main thread
  quietTrainedWeightsNotes();
  // Every match waits for the trained weights (the game would have them loaded too)
  const weights = loadTrainedWeights();
  port.on('message', (chunk: MatchJob[]) => {
    void weights.then(() => port.postMessage(chunk.map(playMatch)));
  });
}

// =====================================================================================
// Stats
// =====================================================================================

interface WarriorTally {
  games: number;
  wins: number;
  losses: number;
  draws: number;
  koWins: number;
  damage: number;
  hits: number;
  dodges: number;
  throws: number;
  specials: number;
  hpLeftOnWins: number;
}

function emptyTally(): WarriorTally {
  return { games: 0, wins: 0, losses: 0, draws: 0, koWins: 0, damage: 0, hits: 0, dodges: 0, throws: 0, specials: 0, hpLeftOnWins: 0 };
}

function tallyFighter(t: WarriorTally, match: MatchResult, team: Team): void {
  const f = match.fighters[team];
  t.games += 1;
  t.damage += f.damageDealt;
  t.hits += f.hitsLanded;
  t.dodges += f.dodges;
  t.throws += f.projectilesThrown;
  t.specials += f.specialsUsed;
  if (match.winner === 'draw') t.draws += 1;
  else if (match.winner === team) {
    t.wins += 1;
    t.hpLeftOnWins += f.hp / f.maxHp;
    if (match.end === 'ko') t.koWins += 1;
  } else t.losses += 1;
}

// =====================================================================================
// Terminal output
// =====================================================================================

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code: string) => (text: string) => (useColor ? `\x1b[${code}m${text}\x1b[0m` : text);
const bold = paint('1');
const dim = paint('2');
const green = paint('32');
const red = paint('31');
const cyan = paint('36');
const yellow = paint('33');

// oxlint-disable-next-line no-control-regex -- strips the ANSI color codes added above
const visibleLength = (text: string) => text.replace(/\x1b\[[0-9;]*m/g, '').length;

/** Plain-text table: first column left-aligned, the rest right-aligned */
function printTable(headers: string[], rows: string[][]): void {
  const widths = headers.map((h, c) => Math.max(visibleLength(h), ...rows.map((r) => visibleLength(r[c]))));
  const line = (cells: string[]) =>
    cells
      .map((cell, c) => {
        const pad = ' '.repeat(widths[c] - visibleLength(cell));
        return c === 0 ? cell + pad : pad + cell;
      })
      .join('  ');
  console.log('  ' + bold(line(headers)));
  console.log('  ' + dim(widths.map((w) => '─'.repeat(w)).join('  ')));
  for (const row of rows) console.log('  ' + line(row));
}

function pct(part: number, whole: number): string {
  return whole === 0 ? '—' : `${Math.round((part / whole) * 100)}%`;
}

/** Win rate, colored by how far it strays from an even 50% */
function formatWinRate(rate: number | null): string {
  if (rate === null) return dim('—');
  const text = `${Math.round(rate * 100)}%`;
  if (rate >= 0.55) return green(text);
  if (rate <= 0.45) return red(text);
  return text;
}

function winRate(wins: number, games: number): string {
  return formatWinRate(games === 0 ? null : wins / games);
}

function formatWeights(difficulties: readonly AiDifficulty[]): string {
  return difficulties.map((d) => `${d} ${DIFFICULTY_WEIGHTS[d].toFixed(2)}×`).join(', ');
}

function computeWeightedWinRate(
  talliesByDifficulty: Map<AiDifficulty, Map<string, WarriorTally>>,
  warriorId: string,
  difficulties: readonly AiDifficulty[],
): number | null {
  let weightedSum = 0;
  let weightTotal = 0;
  for (const difficulty of difficulties) {
    const t = talliesByDifficulty.get(difficulty)?.get(warriorId);
    if (!t || t.games === 0) continue;
    const weight = DIFFICULTY_WEIGHTS[difficulty];
    weightedSum += weight * (t.wins / t.games);
    weightTotal += weight;
  }
  return weightTotal === 0 ? null : weightedSum / weightTotal;
}

const num = (n: number) => n.toLocaleString('en-US');
const per = (total: number, games: number, digits = 1) => (games === 0 ? '—' : (total / games).toFixed(digits));
const warriorName = (id: string) => getWarriorDefinition(id).name;
/** The menus call the engine's 'standard' mode "Auto" */
const modeLabel = (mode: GameplayMode) => (mode === 'standard' ? 'Auto' : 'Classic');

function progressBar(done: number, total: number, width = 30): string {
  const filled = Math.round((done / total) * width);
  return '█'.repeat(filled) + dim('░'.repeat(width - filled));
}

function describeMatch(m: MatchResult): string {
  if (m.fighters.length > 2) return describeTeamMatch(m);
  const [a, b] = m.fighters;
  const names = `${warriorName(a.warriorId)} vs ${warriorName(b.warriorId)}`;
  const result =
    m.winner === 'draw'
      ? yellow('draw')
      : `${bold(warriorName(m.fighters[m.winner].warriorId))} wins by ${m.end === 'ko' ? 'KO' : 'time-up'}`;
  const hp = `${Math.max(0, Math.round(a.hp))}-${Math.max(0, Math.round(b.hp))} hp`;
  const bucket = `${modeLabel(m.mode)} · ${m.difficulty}`;
  return `  ${dim(`#${String(m.index).padStart(5)}`)}  ${bucket.padEnd(17)} ${names.padEnd(28)} ${result}  ${dim(`${m.durationSec.toFixed(1)}s, ${hp}`)}`;
}

/** A 2v2 match line: "Cat + Boar vs Witch + Demzo  Blue wins by KO" */
function describeTeamMatch(m: MatchResult): string {
  const side = (team: Team) => TEAM_SLOTS[team].map((slot) => warriorName(m.fighters[slot].warriorId)).join(' + ');
  const hp = (team: Team) => TEAM_SLOTS[team].map((slot) => Math.max(0, Math.round(m.fighters[slot].hp))).join('/');
  const names = `${side(0)} vs ${side(1)}`;
  const result =
    m.winner === 'draw' ? yellow('draw') : `${bold(side(m.winner))} win by ${m.end === 'ko' ? 'KO' : 'time-up'}`;
  const bucket = `${modeLabel(m.mode)} · ${m.difficulty}`;
  return `  ${dim(`#${String(m.index).padStart(5)}`)}  ${bucket.padEnd(17)} ${names.padEnd(44)} ${result}  ${dim(`${m.durationSec.toFixed(1)}s, ${hp(0)} vs ${hp(1)} hp`)}`;
}

// =====================================================================================
// Main
// =====================================================================================

export async function main(argv: string[]): Promise<number> {
  await loadTrainedWeights();
  let options: SimOptions | null;
  try {
    options = parseOptions(argv);
  } catch (error) {
    console.error(red(`Error: ${(error as Error).message}`));
    console.log(HELP);
    return 1;
  }
  if (!options) {
    console.log(HELP);
    return 0;
  }

  const { games, modes, difficulties, warriors, seed, lineup } = options;
  const jobs = buildJobs(options);
  const matchups = lineup
    ? 1
    : options.roundRobin
      ? listTeamMatchups(warriors, options.mirrors).length
      : listMatchups(warriors, options.mirrors).length;
  const perDifficulty = matchups * games;
  const chunkSize = options.roundRobin ? ROUND_ROBIN_CHUNK_SIZE : CHUNK_SIZE;
  const threads = Math.min(options.threads, Math.ceil(jobs.length / chunkSize));

  console.log();
  console.log(bold(cyan('  DODGEBALL WARRIORS · AI vs AI SIMULATOR')));
  if (lineup) {
    console.log(
      `  ${bold(`2v2 · ${lineupName(lineup.teamA)} vs ${lineupName(lineup.teamB)}`)}: ${num(games)} games per difficulty ` +
        dim('(four AIs, sides swap every game)'),
    );
  } else if (options.roundRobin) {
    const gamesText = `${num(games)} game${games === 1 ? '' : 's'}`;
    console.log(
      `  ${bold(`2v2 round robin · ${gamesText} per matchup`)}: ` +
        (options.mirrors
          ? `every duo plays every duo ${num(games)}x, itself included `
          : `every duo plays every other duo with no warrior in common ${num(games)}x `) +
        dim(
          `(${listDuos(warriors).length} duos, ${num(matchups)} matchups${options.mirrors ? ' incl. shared warriors and mirrors' : ''} ` +
            `× ${num(games)} = ${num(perDifficulty)} matches per difficulty · four AIs, sides swap every game)`,
        ),
    );
  } else {
    console.log(
      `  ${bold(`${num(games)} games per matchup`)}: every warrior fights every other warrior ${num(games)}x ` +
        dim(`(${matchups} matchups${options.mirrors ? ' incl. mirrors' : ''} × ${num(games)} = ${num(perDifficulty)} matches per difficulty)`),
    );
  }
  for (const mode of modes) {
    const parts = difficulties.map((difficulty) => `${num(perDifficulty)} ${difficulty}`).join(' + ');
    const trained = options.ai === 'trained' || (options.ai === 'game' && hasTrainedPolicyWeights());
    console.log(
      `  ${bold(modeLabel(mode).padEnd(8))} ${parts} = ${num(perDifficulty * difficulties.length)} matches ` +
        dim(`· ${trained ? 'trained network AI' : 'scripted AI'}`),
    );
  }
  console.log(
    dim(
      `  Total ${num(jobs.length)} matches · ${warriors.length} warriors · seed ${seed} · ${threads} thread${threads === 1 ? '' : 's'}` +
        (options.exact ? ' · exact (no noise shift)' : ''),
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

  let results: MatchResult[];
  try {
    results = threads <= 1 ? runInline(jobs, showProgress) : await runInWorkers(jobs, threads, chunkSize, showProgress);
  } catch (error) {
    if (process.stdout.isTTY) process.stdout.write('\r\x1b[2K');
    console.error(red(`  Simulation failed: ${(error as Error).message}`));
    return 1;
  }
  const elapsed = (performance.now() - started) / 1000;
  if (process.stdout.isTTY) process.stdout.write('\r\x1b[2K');
  console.log(`  ${green('✓')} ${num(results.length)} matches ${dim(`in ${elapsed.toFixed(1)}s on ${threads} thread${threads === 1 ? '' : 's'}`)}`);

  if (options.log) {
    console.log();
    for (const result of results) console.log(describeMatch(result));
  }

  if (lineup) printTeamReport(results, options, lineup);
  else if (options.roundRobin) printRoundRobinReport(results, options);
  else printReport(results, options);
  console.log();
  console.log(dim(`  Simulated ${num(results.length)} matches in ${elapsed.toFixed(1)}s.`));

  if (options.json) {
    // One match per line: readable, and far smaller than fully indented JSON
    const header = {
      generatedAt: new Date().toISOString(),
      options: {
        games,
        modes,
        difficulties,
        warriors,
        seed,
        mirrors: options.mirrors,
        exact: options.exact,
        ...(lineup ? { teamA: lineup.teamA, teamB: lineup.teamB } : {}),
        ...(options.roundRobin ? { '2v2': true } : {}),
      },
      difficultyWeights: Object.fromEntries(difficulties.map((d) => [d, DIFFICULTY_WEIGHTS[d]])),
      weightedWinRates: Object.fromEntries(
        warriors.map((id) => [
          id,
          (() => {
            const byDiff = new Map(difficulties.map((d) => [d, tallyWarriors(results.filter((m) => m.difficulty === d), warriors)]));
            return computeWeightedWinRate(byDiff, id, difficulties);
          })(),
        ]),
      ),
    };
    const body = results.map((m) => '    ' + JSON.stringify(m)).join(',\n');
    const head = JSON.stringify(header, null, 2).replace(/\n}$/, '');
    writeFileSync(options.json, `${head},\n  "matches": [\n${body}\n  ]\n}\n`);
    console.log(dim(`  Wrote every match to ${options.json}`));
  }
  console.log();
  return 0;
}

// =====================================================================================
// Report: one section per mode (each difficulty + the mode's total), then all modes
// =====================================================================================

/** A slice of the results: one mode x difficulty, one mode's total, or everything */
interface Slice {
  /** Row label in the overview */
  row: string;
  /** Column header in the win rate table */
  column: string;
  /** Matchup grid title */
  title: string;
  matches: MatchResult[];
}

function printReport(results: MatchResult[], options: SimOptions): void {
  const { modes, difficulties, warriors } = options;
  // Labels name what was actually played: "all difficulties" only when -d left them all in
  const allDifficulties = difficulties.length === ALL_DIFFICULTIES.length;
  const difficultyScope = allDifficulties ? 'all difficulties' : difficulties.join(' + ');

  for (const mode of modes) {
    const modeMatches = results.filter((m) => m.mode === mode);
    const perDifficulty: Slice[] = difficulties.map((difficulty) => ({
      row: difficulty,
      column: difficulty.toUpperCase(),
      title: `${modeLabel(mode)} · ${difficulty}`,
      matches: modeMatches.filter((m) => m.difficulty === difficulty),
    }));
    const total: Slice =
      perDifficulty.length === 1
        ? perDifficulty[0]
        : {
            row: `TOTAL (${difficultyScope})`,
            column: 'TOTAL',
            title: `${modeLabel(mode)} · TOTAL (${difficultyScope})`,
            matches: modeMatches,
          };
    printSection(`${modeTitle(mode)} RESULTS`, `${num(modeMatches.length)} matches · ${difficulties.join(', ')}`);
    printScope('DIFFICULTY', perDifficulty, total, warriors, true, difficulties);
  }

  if (modes.length > 1) {
    const perMode: Slice[] = modes.map((mode) => ({
      row: `${modeLabel(mode)} (${difficultyScope})`,
      column: modeLabel(mode).toUpperCase(),
      title: `${modeLabel(mode)} · TOTAL`,
      matches: results.filter((m) => m.mode === mode),
    }));
    const total: Slice = {
      row: 'TOTAL (all modes)',
      column: 'TOTAL',
      title: allDifficulties ? 'TOTAL (all modes & difficulties)' : `TOTAL (all modes · ${difficultyScope})`,
      matches: results,
    };
    printSection('ALL MODES RESULTS (TOTAL)', `${num(results.length)} matches · ${modes.map(modeLabel).join(' + ')} · ${difficultyScope}`);
    // Each mode's own grid is already in its section: only the grand total here
    printScope('MODE', perMode, total, warriors, false, difficulties);
  }

  printAnomalyAudit(results, options);
}

/**
 * Automatic AI health & consistency check across every simulated (mode, difficulty, warrior) cell:
 * flags ability droughts (<0.5 specials/game, or <2.0 throws/game in Classic), damage droughts
 * (<20 dmg/game), extreme difficulty win-rate collapses/spikes (<15% or >85% over >=20 games),
 * and large Auto-vs-Classic mode swings (>=22 pts on the same difficulty over >=20 games).
 */
function printAnomalyAudit(results: MatchResult[], options: SimOptions): void {
  const { modes, difficulties, warriors } = options;
  const findings: Array<[string, string, string]> = [];
  const byCell = new Map<string, WarriorTally>();
  for (const mode of modes) {
    for (const difficulty of difficulties) {
      const slice = results.filter((m) => m.mode === mode && m.difficulty === difficulty);
      const tallies = tallyWarriors(slice, warriors);
      for (const id of warriors) {
        const t = tallies.get(id)!;
        if (t.games === 0) continue;
        byCell.set(`${mode}:${difficulty}:${id}`, t);
        const label = `${modeLabel(mode)} · ${difficulty}`;
        const specialsPerG = t.specials / t.games;
        const throwsPerG = t.throws / t.games;
        const damagePerG = t.damage / t.games;
        const rate = t.wins / t.games;
        if (specialsPerG < 0.5) {
          findings.push([warriorName(id), label, yellow(`Low ability usage: ${specialsPerG.toFixed(2)} specials/game`)]);
        }
        if (mode === 'classic' && id !== 'skelly_belly' && throwsPerG < 2.0) {
          findings.push([warriorName(id), label, yellow(`Low throw volume: ${throwsPerG.toFixed(1)} throws/game`)]);
        }
        if (damagePerG < 20) {
          findings.push([warriorName(id), label, yellow(`Low damage output: ${damagePerG.toFixed(1)} dmg/game`)]);
        }
        if (t.games >= 20 && (rate < 0.15 || rate > 0.85)) {
          const tag = rate < 0.15 ? red(`Win-rate collapse: ${Math.round(rate * 100)}%`) : yellow(`Win-rate spike: ${Math.round(rate * 100)}%`);
          findings.push([warriorName(id), label, `${tag} (${t.wins}-${t.losses}-${t.draws})`]);
        }
      }
    }
  }
  if (modes.includes('standard') && modes.includes('classic')) {
    for (const difficulty of difficulties) {
      for (const id of warriors) {
        const autoT = byCell.get(`standard:${difficulty}:${id}`);
        const classicT = byCell.get(`classic:${difficulty}:${id}`);
        if (!autoT || !classicT || autoT.games < 20 || classicT.games < 20) continue;
        const autoRate = autoT.wins / autoT.games;
        const classicRate = classicT.wins / classicT.games;
        const gap = Math.round((classicRate - autoRate) * 100);
        if (Math.abs(gap) >= 22) {
          findings.push([
            warriorName(id),
            `Mode parity · ${difficulty}`,
            yellow(`Auto ${Math.round(autoRate * 100)}% vs Classic ${Math.round(classicRate * 100)}% (${gap > 0 ? `+${gap}` : gap} pts)`),
          ]);
        }
      }
    }
  }

  printSection('AI HEALTH & ANOMALY AUDIT', `${num(warriors.length)} warriors · ${modes.map(modeLabel).join(' + ')} · ${difficulties.join(', ')}`);
  if (findings.length === 0) {
    console.log();
    console.log(`  ${green('✓')} No ability droughts, throw-accuracy collapses, or extreme mode/difficulty outliers detected.`);
  } else {
    printTable(['WARRIOR', 'SLICE', 'FINDING'], findings);
  }
}

const modeTitle = (mode: GameplayMode) => (mode === 'standard' ? 'AUTO (STANDARD)' : 'CLASSIC');

const lineupName = (ids: readonly string[]) => ids.map(warriorName).join(' + ');

/** 2v2 report: each lineup's win rate per mode x difficulty, then every warrior's per-game numbers */
function printTeamReport(results: MatchResult[], options: SimOptions, lineup: TeamLineup): void {
  const nameA = lineupName(lineup.teamA);
  const nameB = lineupName(lineup.teamB);
  const slices: Slice[] = [];
  for (const mode of options.modes) {
    for (const difficulty of options.difficulties) {
      slices.push({
        row: `${modeLabel(mode)} · ${difficulty}`,
        column: '',
        title: '',
        matches: results.filter((m) => m.mode === mode && m.difficulty === difficulty),
      });
    }
  }
  if (slices.length > 1) slices.push({ row: 'TOTAL', column: '', title: '', matches: results });

  printSection('2v2 RESULTS', `${nameA} vs ${nameB} · ${num(results.length)} matches`);
  printHeading('OVERVIEW', '(lineup win rates over decided games; sides swap every game)');
  printTable(
    ['MODE · DIFFICULTY', 'MATCHES', 'KO', 'TIME-UP', 'DRAWS', 'AVG LENGTH', `A: ${nameA}`, `B: ${nameB}`],
    slices.map((slice) => {
      const ms = slice.matches;
      const kos = ms.filter((m) => m.end === 'ko').length;
      const draws = ms.filter((m) => m.winner === 'draw').length;
      const aWins = ms.filter((m) => m.winner !== 'draw' && m.winner === m.lineupASide).length;
      const decided = ms.length - draws;
      const avgLen = ms.length === 0 ? 0 : ms.reduce((sum, m) => sum + m.durationSec, 0) / ms.length;
      const row = [
        slice.row,
        num(ms.length),
        pct(kos, ms.length),
        pct(ms.length - kos, ms.length),
        num(draws),
        `${avgLen.toFixed(1)}s`,
        winRate(aWins, decided),
        winRate(decided - aWins, decided),
      ];
      return slice.row === 'TOTAL' ? row.map(bold) : row;
    }),
  );

  // Every lineup member by its place in the lineup (a warrior can be on both teams)
  const members: { label: string; lineupSide: 'A' | 'B'; index: 0 | 1 }[] = [
    { label: `A1 ${warriorName(lineup.teamA[0])}`, lineupSide: 'A', index: 0 },
    { label: `A2 ${warriorName(lineup.teamA[1])}`, lineupSide: 'A', index: 1 },
    { label: `B1 ${warriorName(lineup.teamB[0])}`, lineupSide: 'B', index: 0 },
    { label: `B2 ${warriorName(lineup.teamB[1])}`, lineupSide: 'B', index: 1 },
  ];
  const slotOf = (m: MatchResult, side: 'A' | 'B', index: 0 | 1) => {
    const team: Team = side === 'A' ? (m.lineupASide ?? 0) : m.lineupASide === 1 ? 0 : 1;
    return TEAM_SLOTS[team][index];
  };
  printHeading('PER-GAME AVERAGES · all 2v2 games');
  printTable(
    ['WARRIOR', 'GAMES', 'DAMAGE', 'HITS', 'THROWS', 'SPECIALS', 'DODGES', 'STILL UP AT THE END'],
    members.map(({ label, lineupSide, index }) => {
      const fs = results.map((m) => m.fighters[slotOf(m, lineupSide, index)]);
      const sum = (pick: (f: FighterResult) => number) => fs.reduce((total, f) => total + pick(f), 0);
      return [
        label,
        num(fs.length),
        per(sum((f) => f.damageDealt), fs.length),
        per(sum((f) => f.hitsLanded), fs.length),
        per(sum((f) => f.projectilesThrown), fs.length),
        per(sum((f) => f.specialsUsed), fs.length),
        per(sum((f) => f.dodges), fs.length),
        pct(fs.filter((f) => f.hp > 0).length, fs.length),
      ];
    }),
  );
}

// =====================================================================================
// --2v2 report: one section per mode (each difficulty + the mode's total), then all modes
// =====================================================================================

/** A duo's results, whichever side and teammate order it played */
interface DuoTally {
  games: number;
  wins: number;
  losses: number;
  draws: number;
  /** Summed over its wins: the duo's HP left / its max HP (a KO'd teammate keeps 0) */
  hpLeftOnWins: number;
}

/** A warrior's 2v2 results: every duo it played in, each side it played */
interface TeamWarriorTally {
  games: number;
  wins: number;
  losses: number;
  draws: number;
  damage: number;
  hits: number;
  specials: number;
  /** Games it was still standing at the end */
  stillUp: number;
}

const rosterIndex = (id: string) => PLAYABLE_WARRIOR_IDS.indexOf(id);

/** The duo a team fielded, named as listDuos names it (roster order, whichever slot each teammate had) */
function teamDuoKey(m: MatchResult, team: Team): string {
  return duoKey(TEAM_SLOTS[team].map((slot) => m.fighters[slot].warriorId).sort((a, b) => rosterIndex(a) - rosterIndex(b)));
}

const duoName = (key: string) => lineupName(key.split('+'));
const rateOf = (t: { wins: number; games: number }) => (t.games === 0 ? 0 : t.wins / t.games);

function tallyDuos(matches: readonly MatchResult[], duoKeys: readonly string[]): Map<string, DuoTally> {
  const empty = (): DuoTally => ({ games: 0, wins: 0, losses: 0, draws: 0, hpLeftOnWins: 0 });
  const tallies = new Map(duoKeys.map((key) => [key, empty()]));
  for (const m of matches) {
    for (const team of [0, 1] as const) {
      const key = teamDuoKey(m, team);
      let t = tallies.get(key);
      if (!t) tallies.set(key, (t = empty()));
      t.games += 1;
      if (m.winner === 'draw') t.draws += 1;
      else if (m.winner === team) {
        t.wins += 1;
        const duo = TEAM_SLOTS[team].map((slot) => m.fighters[slot]);
        t.hpLeftOnWins += duo.reduce((sum, f) => sum + Math.max(0, f.hp), 0) / duo.reduce((sum, f) => sum + f.maxHp, 0);
      } else t.losses += 1;
    }
  }
  return tallies;
}

function tallyTeamWarriors(matches: readonly MatchResult[], warriors: readonly string[]): Map<string, TeamWarriorTally> {
  const empty = (): TeamWarriorTally => ({ games: 0, wins: 0, losses: 0, draws: 0, damage: 0, hits: 0, specials: 0, stillUp: 0 });
  const tallies = new Map(warriors.map((id) => [id, empty()]));
  for (const m of matches) {
    m.fighters.forEach((f, slot) => {
      let t = tallies.get(f.warriorId);
      if (!t) tallies.set(f.warriorId, (t = empty()));
      t.games += 1;
      t.damage += f.damageDealt;
      t.hits += f.hitsLanded;
      t.specials += f.specialsUsed;
      if (f.hp > 0) t.stillUp += 1;
      if (m.winner === 'draw') t.draws += 1;
      else if (m.winner === teamOfSlot(slot)) t.wins += 1;
      else t.losses += 1;
    });
  }
  return tallies;
}

/** Percentage points, signed, colored past ±5 */
function signedPoints(points: number): string {
  const rounded = Math.round(points);
  const text = rounded > 0 ? `+${rounded}` : `${rounded}`;
  return rounded >= 5 ? green(text) : rounded <= -5 ? red(text) : text;
}

/** --2v2 round robin: per mode the overview, duo and warrior win rates for each difficulty + the mode's total, then all modes */
function printRoundRobinReport(results: MatchResult[], options: SimOptions): void {
  const { modes, difficulties } = options;
  const difficultyScope = difficulties.length === ALL_DIFFICULTIES.length ? 'all difficulties' : difficulties.join(' + ');

  for (const mode of modes) {
    const modeMatches = results.filter((m) => m.mode === mode);
    const perDifficulty: Slice[] = difficulties.map((difficulty) => ({
      row: difficulty,
      column: difficulty.toUpperCase(),
      title: `${modeLabel(mode)} · ${difficulty}`,
      matches: modeMatches.filter((m) => m.difficulty === difficulty),
    }));
    const total: Slice =
      perDifficulty.length === 1
        ? perDifficulty[0]
        : {
            row: `TOTAL (${difficultyScope})`,
            column: 'TOTAL',
            title: `${modeLabel(mode)} · TOTAL (${difficultyScope})`,
            matches: modeMatches,
          };
    printSection(`${modeTitle(mode)} · 2v2 ROUND ROBIN`, `${num(modeMatches.length)} matches · ${difficulties.join(', ')}`);
    printTeamScope('DIFFICULTY', perDifficulty, total, options);
  }

  if (modes.length > 1) {
    const perMode: Slice[] = modes.map((mode) => ({
      row: `${modeLabel(mode)} (${difficultyScope})`,
      column: modeLabel(mode).toUpperCase(),
      title: `${modeLabel(mode)} · TOTAL`,
      matches: results.filter((m) => m.mode === mode),
    }));
    const total: Slice = {
      row: 'TOTAL (all modes)',
      column: 'TOTAL',
      title: difficulties.length === ALL_DIFFICULTIES.length ? 'TOTAL (all modes & difficulties)' : `TOTAL (all modes · ${difficultyScope})`,
      matches: results,
    };
    printSection(
      'ALL MODES · 2v2 ROUND ROBIN (TOTAL)',
      `${num(results.length)} matches · ${modes.map(modeLabel).join(' + ')} · ${difficultyScope}`,
    );
    printTeamScope('MODE', perMode, total, options);
  }
}

/**
 * Overview, DUO WIN RATE and WARRIOR WIN RATE (in 2v2) for the parts + their total. Each row's
 * win rates go part by part; the rest of the row (from W-L-D on) is the total's.
 */
function printTeamScope(partHeader: string, parts: Slice[], total: Slice, options: SimOptions): void {
  // With a single part, the total is the same numbers again
  const withTotal = parts.length > 1;
  const columns = withTotal ? [...parts, total] : parts;
  const isTotal = (slice: Slice) => withTotal && slice === total;
  const rateCells = (tallies: Map<string, { wins: number; games: number }>[], key: string) =>
    columns.map((slice, c) => {
      const t = tallies[c].get(key)!;
      const rate = winRate(t.wins, t.games);
      return isTotal(slice) ? bold(rate) : rate;
    });
  const totalNote = withTotal ? `; from W-L-D on: ${total.title}` : '';

  printHeading('OVERVIEW', '(sides swap every game)');
  printTable(
    [partHeader, 'MATCHES', 'KO', 'TIME-UP', 'DRAWS', 'AVG LENGTH', 'SIDE 0 WINS'],
    columns.map((slice) => overviewRow(slice, isTotal(slice))),
  );

  // The total is the last column (or the only one)
  const warriorTallies = columns.map((slice) => tallyTeamWarriors(slice.matches, options.warriors));
  const warriorTotals = warriorTallies[columns.length - 1];
  const duoKeys = listDuos(options.warriors).map(duoKey);
  const duoTallies = columns.map((slice) => tallyDuos(slice.matches, duoKeys));
  const duoTotals = duoTallies[columns.length - 1];

  printHeading('DUO WIN RATE', `(ranked; wins / games, a draw is not a win${totalNote})`);
  const rankedDuos = [...duoKeys].sort((a, b) => rateOf(duoTotals.get(b)!) - rateOf(duoTotals.get(a)!));
  printTable(
    ['DUO', ...columns.map((slice) => slice.column), 'W-L-D', 'GAMES', 'HP LEFT ON WIN', 'SYNERGY'],
    rankedDuos.map((key) => {
      const t = duoTotals.get(key)!;
      const [a, b] = key.split('+');
      const members = (rateOf(warriorTotals.get(a)!) + rateOf(warriorTotals.get(b)!)) / 2;
      return [
        duoName(key),
        ...rateCells(duoTallies, key),
        dim(`${num(t.wins)}-${num(t.losses)}-${num(t.draws)}`),
        num(t.games),
        pct(t.hpLeftOnWins, t.wins),
        t.games === 0 ? dim('—') : signedPoints((rateOf(t) - members) * 100),
      ];
    }),
  );
  console.log(
    dim(
      "  HP LEFT ON WIN: the duo's HP left, as a share of its max HP, on its wins. SYNERGY: the duo's win rate\n" +
        "  minus the mean of its two warriors' (WARRIOR WIN RATE below), in points.",
    ),
  );

  printHeading('WARRIOR WIN RATE (in 2v2)', `(every duo a warrior played in, each side; a draw is not a win${totalNote})`);
  const rankedWarriors = [...options.warriors].sort((a, b) => rateOf(warriorTotals.get(b)!) - rateOf(warriorTotals.get(a)!));
  printTable(
    ['WARRIOR', ...columns.map((slice) => slice.column), 'W-L-D', 'DAMAGE/G', 'HITS/G', 'SPECIALS/G', 'STILL UP%'],
    rankedWarriors.map((id) => {
      const t = warriorTotals.get(id)!;
      return [
        warriorName(id),
        ...rateCells(warriorTallies, id),
        dim(`${num(t.wins)}-${num(t.losses)}-${num(t.draws)}`),
        per(t.damage, t.games),
        per(t.hits, t.games),
        per(t.specials, t.games),
        pct(t.stillUp, t.games),
      ];
    }),
  );
  if (options.games < DEFAULT_2V2_GAMES) {
    console.log(dim(`  Only ${num(options.games)} game${options.games === 1 ? '' : 's'} per matchup here: raise -n for steadier numbers.`));
  }
}

function printSection(title: string, subtitle: string): void {
  const rule = '═'.repeat(76);
  console.log();
  console.log();
  console.log(cyan(`  ${rule}`));
  console.log(`  ${bold(cyan(title))}  ${dim(subtitle)}`);
  console.log(cyan(`  ${rule}`));
}

function printHeading(title: string, note = ''): void {
  console.log();
  console.log(note ? `  ${bold(title)}  ${dim(note)}` : `  ${bold(title)}`);
}

/**
 * Overview, win rates and averages for the parts + their total, then the matchup grids.
 */
function printScope(
  partHeader: string,
  parts: Slice[],
  total: Slice,
  warriors: string[],
  partGrids: boolean,
  difficulties: readonly AiDifficulty[] = ALL_DIFFICULTIES,
): void {
  // With a single part, the total is the same numbers again
  const withTotal = parts.length > 1;
  const withWeighted = difficulties.length > 1;
  const columns = withTotal ? [...parts, total] : parts;
  const totals = tallyWarriors(total.matches, warriors);
  const byDifficulty = new Map<AiDifficulty, Map<string, WarriorTally>>(
    difficulties.map((d) => [d, tallyWarriors(total.matches.filter((m) => m.difficulty === d), warriors)]),
  );
  const weightedRates = new Map<string, number | null>(
    warriors.map((id) => [id, computeWeightedWinRate(byDifficulty, id, difficulties)]),
  );
  const totalRateOf = (id: string) => {
    const t = totals.get(id)!;
    return t.wins / Math.max(1, t.games);
  };
  const ranked = withWeighted
    ? [...warriors].sort((a, b) => {
        const wa = weightedRates.get(a) ?? -1;
        const wb = weightedRates.get(b) ?? -1;
        if (wb !== wa) return wb - wa;
        return totalRateOf(b) - totalRateOf(a);
      })
    : rankByWinRate(warriors, totals);

  printHeading('OVERVIEW');
  printTable(
    [partHeader, 'MATCHES', 'KO', 'TIME-UP', 'DRAWS', 'AVG LENGTH', 'P1 SIDE WINS'],
    columns.map((slice) => overviewRow(slice, withTotal && slice === total)),
  );

  printHeading(
    'WARRIOR WIN RATE',
    withWeighted
      ? `(wins / games; a draw is not a win · weights: ${formatWeights(difficulties)})`
      : '(wins / games; a draw is not a win)',
  );
  const rateHeaders = [
    ...columns.map((slice) => slice.column),
    ...(withWeighted ? ['WEIGHTED'] : []),
  ];
  const tallies = columns.map((slice) => (slice === total ? totals : tallyWarriors(slice.matches, warriors)));
  printTable(
    ['WARRIOR', ...rateHeaders, 'W-L-D'],
    ranked.map((id) => {
      const t = totals.get(id)!;
      const rateCells = columns.map((slice, c) => {
        const st = tallies[c].get(id)!;
        const rate = winRate(st.wins, st.games);
        return withTotal && slice === total ? bold(rate) : rate;
      });
      if (withWeighted) rateCells.push(bold(formatWinRate(weightedRates.get(id) ?? null)));
      return [warriorName(id), ...rateCells, dim(`${num(t.wins)}-${num(t.losses)}-${num(t.draws)}`)];
    }),
  );

  printHeading(`PER-GAME AVERAGES · ${total.title}`);
  printTable(
    ['WARRIOR', 'GAMES', 'DAMAGE', 'HITS', 'THROWS', 'SPECIALS', 'DODGES', 'WINS BY KO', 'HP LEFT ON WIN'],
    ranked.map((id) => {
      const t = totals.get(id)!;
      return [
        warriorName(id),
        num(t.games),
        per(t.damage, t.games),
        per(t.hits, t.games),
        per(t.throws, t.games),
        per(t.specials, t.games),
        per(t.dodges, t.games),
        pct(t.koWins, t.wins),
        pct(t.hpLeftOnWins, t.wins),
      ];
    }),
  );

  if (warriors.length < 2) return;
  if (partGrids) for (const part of parts) printMatchups(part, ranked);
  if (withTotal || !partGrids) printMatchups(total, ranked);
}

function overviewRow(slice: Slice, isTotal: boolean): string[] {
  const ms = slice.matches;
  const kos = ms.filter((m) => m.end === 'ko').length;
  const draws = ms.filter((m) => m.winner === 'draw').length;
  const p1 = ms.filter((m) => m.winner === 0).length;
  const avgLen = ms.length === 0 ? 0 : ms.reduce((sum, m) => sum + m.durationSec, 0) / ms.length;
  const row = [
    slice.row,
    num(ms.length),
    pct(kos, ms.length),
    pct(ms.length - kos, ms.length),
    num(draws),
    `${avgLen.toFixed(1)}s`,
    winRate(p1, ms.length - draws),
  ];
  return isTotal ? row.map(bold) : row;
}

function tallyWarriors(matches: MatchResult[], warriors: string[]): Map<string, WarriorTally> {
  const tallies = new Map<string, WarriorTally>(warriors.map((w) => [w, emptyTally()]));
  for (const m of matches) {
    for (const team of [0, 1] as const) tallyFighter(tallies.get(m.fighters[team].warriorId)!, m, team);
  }
  return tallies;
}

function rankByWinRate(warriors: string[], tallies: Map<string, WarriorTally>): string[] {
  const rate = (id: string) => {
    const t = tallies.get(id)!;
    return t.wins / Math.max(1, t.games);
  };
  return [...warriors].sort((a, b) => rate(b) - rate(a));
}

/** Column headers: "God's Knight" -> "GK", "Hentopius" -> "Hentop." */
function shortName(id: string): string {
  const name = warriorName(id);
  if (name.includes(' ')) return name.split(' ').map((word) => word[0].toUpperCase()).join('');
  return name.length <= 7 ? name : `${name.slice(0, 6)}.`;
}

/**
 * Row warrior's win rate vs each column warrior. When every pair played the same number of
 * games it goes in the heading; otherwise each cell shows its own count in brackets.
 */
function printMatchups(slice: Slice, ranked: string[]): void {
  const wins = new Map<string, number>();
  const games = new Map<string, number>();
  const key = (a: string, b: string) => `${a}>${b}`;
  const bump = (map: Map<string, number>, k: string) => map.set(k, (map.get(k) ?? 0) + 1);
  for (const m of slice.matches) {
    const [a, b] = [m.fighters[0].warriorId, m.fighters[1].warriorId];
    if (a === b) continue;
    bump(games, key(a, b));
    bump(games, key(b, a));
    if (m.winner === 0) bump(wins, key(a, b));
    if (m.winner === 1) bump(wins, key(b, a));
  }
  const counts = ranked.flatMap((a) => ranked.filter((b) => b !== a).map((b) => games.get(key(a, b)) ?? 0));
  const fewest = Math.min(...counts);
  const uniform = fewest === Math.max(...counts);

  printHeading(
    `MATCHUPS · ${slice.title}`,
    uniform
      ? `(row warrior's win rate vs column warrior, ${num(fewest)} games each)`
      : "(row warrior's win rate vs column warrior, games in brackets)",
  );
  printTable(
    ['VS →', ...ranked.map(shortName)],
    ranked.map((a) => [
      warriorName(a),
      ...ranked.map((b) => {
        if (a === b) return dim('·');
        const g = games.get(key(a, b)) ?? 0;
        if (g === 0) return dim('—');
        const rate = winRate(wins.get(key(a, b)) ?? 0, g);
        return uniform ? rate : `${rate} ${dim(`(${num(g)})`)}`;
      }),
    ]),
  );
  if (fewest < DEFAULT_GAMES) console.log(dim(`  Only ${num(fewest)} games per matchup here: raise -n for steadier numbers.`));
}
