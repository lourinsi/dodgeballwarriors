/**
 * Trains the 2v2 AI networks (npm run train:2v2). Launched by scripts/train-ai-2v2.mjs, which bundles
 * this file first; worker threads load that same bundle.
 *
 * In a 2v2 every AI slot plays the 1v1 AI on its own 1v1 view of the match (src/engine/ai/teamView.ts:
 * itself, the enemy it is on, every enemy shot, its teammate's Winions and Bone Walls as cover, the
 * 20% wider court), with team play on top (src/engine/ai/teamTactics.ts: whom to shoot, where to stand
 * while it is calm). The 1v1 networks never saw such views. This trainer gives every warrior a 2v2
 * network: its 1v1 network (trainedWeights.json) fine-tuned on 2v2 matches with the 1v1 trainer's
 * DAgger (the same teacher, labels, loss, network size and code: scripts/train-ai.ts), written to
 * src/engine/ai/trainedWeights2v2.json. The game plays them only in a 2v2 (policyNet.ts netForState):
 * a 1v1 never reads that file, so 1v1 play cannot change.
 *
 *   rounds   every duo of the roster plays: per draw, the duos are shuffled and paired into
 *            duo-vs-duo lineups (each duo once), in both modes. Each slot is the game's own 2v2 AI
 *            with the networks so far (Perfect half the time, the other human models the rest), or
 *            the teacher, or the scripted AI. Every moment each slot gets into is labeled with what
 *            the teacher would do on that slot's view. Each round retrains every network on all its
 *            frames so far, from where it left off (round 1 starts from its 1v1 network).
 *   check    each team played by its 2v2 networks at Perfect against the teacher's team, next to the
 *            teacher's own result in the same games (fidelity), and against a team played by the 1v1
 *            networks at Perfect (VS 1V1: above 50% = the 2v2 networks play a 2v2 better).
 *
 * Every match is seeded from --seed and the match alone and results merge in job order, so the same
 * seed trains the same networks whatever the thread count.
 *
 *   npm run train:2v2                 default settings
 *   npm run train:2v2 -- --help       every option
 */
import { checkpointFlags, checkpointHelp, checkpointOptions, prepareCheckpoint, evaluateExisting, type CheckpointOptions } from './checkpoint';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import {
  computeAiInput,
  computeHeuristicAiInput,
  computeTeacherAiInput,
  computeTeacherLabel,
  type SteerTrace,
} from '../src/engine/ai';
import { buildObservation, captureWorld, OBS_SIZE, WORLD_SIZE } from '../src/engine/ai/observation';
import {
  decodeNet,
  encodeNet,
  getTrainedNet,
  POLICY_HIDDEN,
  POLICY_OUTPUTS,
  policyParameterCount,
  quietTrainedWeightsNotes,
  setTrainedTeamWeights,
  setTrainedWeights,
  type PolicyNet,
  type TrainedWeightsFile,
} from '../src/engine/ai/policyNet';
import { teamTacticsInput } from '../src/engine/ai/teamTactics';
import { computeSlotAiInput, teamAiView } from '../src/engine/ai/teamView';
import { COUNTDOWN_SEC, MATCH_DURATION_SEC, SIMULATION_STEP_SEC } from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import { lineupToSlots, validateTeamLineup } from '../src/engine/teams';
import { createEmptyPlayerInput } from '../src/engine/types';
import type { AiDifficulty, GameplayMode, GameState, PlayerInput, Team } from '../src/engine/types';
import { getWarriorDefinition, PLAYABLE_WARRIOR_IDS } from '../src/engine/warriors/registry';
import {
  averageStick,
  chunked,
  defaultThreads,
  hashString,
  HELD_KEEP,
  mergeSamples,
  mulberry32,
  NOISE_SHIFT_FROM_TICK,
  ONSET_WEIGHT,
  parseWhole,
  SampleBuilder,
  samplesBuffers,
  train,
  type FlatNets,
  type Samples,
  type TrainJob,
  type TrainMetrics,
} from './train-ai.ts';
import { serveTasks, TaskPool } from './worker-pool';

const MODES: readonly GameplayMode[] = ['standard', 'classic'];
const SCRIPTED_LEVELS: readonly AiDifficulty[] = ['chill', 'normal', 'sweaty'];
/**
 * The human model a student slot plays with: Perfect half the time (the level this training is
 * for: the networks' own play), the other three the rest, the same for every warrior
 */
const STUDENT_MODELS: readonly AiDifficulty[] = ['perfect', 'perfect', 'perfect', 'sweaty', 'normal', 'chill'];
const WORKER_FLAG = 'trainAi2v2Worker';
const DEFAULT_FROM = 'src/engine/ai/trainedWeights.json';
const DEFAULT_OUT = 'src/engine/ai/trainedWeights2v2.json';

// =====================================================================================
// Options
// =====================================================================================

export interface TeamTrainOptions {
  rounds: number;
  /** Draws per mode per round: each draw pairs every duo with another once */
  games: number;
  epochs: number;
  stride: number;
  /** Fidelity draws per mode (0 = no check) */
  checkGames: number;
  threads: number;
  seed: number;
  /** The roster the duos come from, in roster order */
  warriors: string[];
  /** Where each network starts: its 1v1 network, its current 2v2 one (else its 1v1 one), or fresh */
  init: '1v1' | '2v2' | 'random';
  /** The 1v1 weights (trainedWeights.json) */
  from: string;
  out: string;
  /** Stops every match after this many steps (0 = played out): quick experiments, the tests */
  maxTicks: number;
}

const HELP = `
Trains the 2v2 AI networks: every warrior's 1v1 network fine-tuned on 2v2 matches (each slot's
own view of the match, the 2v2 court, a teammate's cover), copying the same teacher as npm run
train. Writes src/engine/ai/trainedWeights2v2.json, which only 2v2 matches read.

Usage: npm run train:2v2 -- [options]

  -r, --rounds <n>        data rounds (default 4): the networks so far play, the teacher labels
  -g, --games <n>         draws per mode per round (default 4); a draw pairs every duo with
                          another once (9 warriors: 36 duos, 18 matches a draw)
  -e, --epochs <n>        training passes after the last round (default 12; earlier rounds half)
      --stride <n>        keep 1 in n ordinary frames (button presses are always kept) (default 12)
  -c, --check-games <n>   check draws per mode (default 2; 0 = skip): vs the teacher, vs the 1v1 networks
  -w, --warriors <list>   the roster the duos come from (default: all ${PLAYABLE_WARRIOR_IDS.length})
                          ${PLAYABLE_WARRIOR_IDS.join(',')}
                          (only these warriors' networks are retrained; --out keeps the others)
      --init <from>       1v1 (default): start from trainedWeights.json; 2v2: carry on from --out
                          (a warrior without one there starts from its 1v1 network); random: fresh
      --from <file>       the 1v1 weights (default ${DEFAULT_FROM})
      --max-ticks <n>     stop every match after n steps (default 0 = play them out; for quick tries)
  -s, --seed <n>          same seed = same training (default 1)
  -t, --threads <n>       CPU threads (default: cores - 1, here ${defaultThreads()})
${checkpointHelp}
      --out <file>        where to write the weights (default ${DEFAULT_OUT})
  -h, --help              this help

Then compare the teams: npm run skills:2v2
`;

function parseRoster(raw: string | undefined): string[] {
  if (raw === undefined || raw.trim() === '' || raw.trim() === 'all') return [...PLAYABLE_WARRIOR_IDS];
  const picked = raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  for (const id of picked) {
    if (!PLAYABLE_WARRIOR_IDS.includes(id)) throw new Error(`Unknown warrior "${id}". Pick from: ${PLAYABLE_WARRIOR_IDS.join(', ')}`);
  }
  const roster = PLAYABLE_WARRIOR_IDS.filter((id) => picked.includes(id));
  if (roster.length < 3) throw new Error('Pick at least 3 warriors (two duos that are not the same pair)');
  return roster;
}

function parseOptions(argv: string[]): (TeamTrainOptions & { checkpoint: CheckpointOptions }) | null {
  const { values } = parseArgs({
    args: argv,
    options: {
      ...checkpointFlags,
      rounds: { type: 'string', short: 'r' },
      games: { type: 'string', short: 'g' },
      epochs: { type: 'string', short: 'e' },
      stride: { type: 'string' },
      'check-games': { type: 'string', short: 'c' },
      warriors: { type: 'string', short: 'w' },
      init: { type: 'string' },
      from: { type: 'string' },
      'max-ticks': { type: 'string' },
      seed: { type: 'string', short: 's' },
      threads: { type: 'string', short: 't' },
      out: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
    strict: true,
  });
  if (values.help) return null;
  const init = values.init ?? '1v1';
  if (init !== '1v1' && init !== '2v2' && init !== 'random') throw new Error('--init must be 1v1, 2v2 or random');
  return {
    rounds: parseWhole(values.rounds, 4, '--rounds', 1),
    games: parseWhole(values.games, 4, '--games', 1),
    epochs: parseWhole(values.epochs, 12, '--epochs', 1),
    stride: parseWhole(values.stride, 12, '--stride', 1),
    checkGames: parseWhole(values['check-games'], 2, '--check-games', 0),
    threads: parseWhole(values.threads, defaultThreads(), '--threads', 1),
    seed: parseWhole(values.seed, 1, '--seed', 0),
    warriors: parseRoster(values.warriors),
    init,
    from: resolve(process.cwd(), values.from ?? DEFAULT_FROM),
    checkpoint: checkpointOptions(values),
    out: resolve(process.cwd(), values.out ?? DEFAULT_OUT),
    maxTicks: parseWhole(values['max-ticks'], 0, '--max-ticks', 0),
  };
}

// =====================================================================================
// Matches
// =====================================================================================

/** Who plays a slot: the teacher, the scripted AI at a difficulty, or the game's AI (the networks) at one */
export type TeamActor =
  | { kind: 'teacher' }
  | { kind: 'scripted'; difficulty: AiDifficulty }
  | { kind: 'student'; model: AiDifficulty };

/** One 2v2 match, seeded from the run's seed and the match alone */
export interface TeamMatchSetup {
  /** Slot order [A0, B0, A1, B1] */
  warriors: [string, string, string, string];
  mode: GameplayMode;
  /** The AI sees the tick shifted by this from NOISE_SHIFT_FROM_TICK on (fresh noise, as in npm run sim) */
  noiseShift: number;
  /** The match RNG's seed (bounces, splits: state.rngState) */
  simSeed: number;
  /** Stop after this many steps (0 = play the match out) */
  maxTicks: number;
}

export interface TeamCollectJob extends TeamMatchSetup {
  actors: [TeamActor, TeamActor, TeamActor, TeamActor];
}

/** A slot's level for team play and the human model: the teacher plays Perfect */
function actorLevel(actor: TeamActor): AiDifficulty {
  return actor.kind === 'teacher' ? 'perfect' : actor.kind === 'scripted' ? actor.difficulty : actor.model;
}

/** The 1v1 AI of a slot on its view (team play goes over it after) */
function actorInput(actor: TeamActor, view: Readonly<GameState>, team: Team): PlayerInput {
  if (actor.kind === 'teacher') return computeTeacherAiInput(view, team);
  if (actor.kind === 'scripted') return computeHeuristicAiInput(view, team, SIMULATION_STEP_SEC, actor.difficulty);
  return computeAiInput(view, team, SIMULATION_STEP_SEC, actor.model);
}

/** Steps one 2v2 like the game does (idle inputs in the countdown and hitstop); `onTick` picks the four inputs */
export function playTeamMatch(
  setup: TeamMatchSetup,
  onTick: (state: Readonly<GameState>) => PlayerInput[],
): Readonly<GameState> {
  const sim = new GameSimulation(setup.warriors, { seed: setup.simSeed });
  sim.reset(setup.warriors, 'countdown', setup.mode);
  const maxSteps = Math.ceil(((COUNTDOWN_SEC + MATCH_DURATION_SEC) / SIMULATION_STEP_SEC) * 4);
  let steps = 0;
  while (sim.getState().status === 'playing') {
    if (setup.maxTicks > 0 && steps >= setup.maxTicks) break;
    if (++steps > maxSteps) {
      throw new Error(`2v2 ${setup.warriors.join(', ')} (${setup.mode}, noise ${setup.noiseShift}) never ended`);
    }
    const live = sim.getState();
    const inputs =
      live.hitstopTimer > 0 || live.phase !== 'playing'
        ? live.fighters.map(() => createEmptyPlayerInput())
        : onTick(live.tick >= NOISE_SHIFT_FROM_TICK ? { ...live, tick: live.tick + setup.noiseShift } : live);
    sim.stepWithInputs(inputs, SIMULATION_STEP_SEC);
    sim.drainEvents();
  }
  return sim.getState();
}

// =====================================================================================
// Data collection: every living slot, labeled by the teacher on that slot's view
// =====================================================================================

/**
 * Plays the jobs and labels every slot's moments (thinned like npm run train: presses and releases
 * always kept, held buttons and plain frames sampled). The 2v2 networks the students play with are
 * the ones installed (setTrainedTeamWeights); frames come back per warrior, in job order.
 */
export function collectTeamSamples(jobs: readonly TeamCollectJob[], stride: number): Record<string, Samples> {
  const builders = new Map<string, SampleBuilder>();
  const world = new Float32Array(WORLD_SIZE);
  const obs = new Float32Array(OBS_SIZE);
  for (const job of jobs) {
    const classic = job.mode === 'classic';
    const rng = mulberry32(job.noiseShift ^ 0x5bd1e995);
    const lastButtons = [0, 0, 0, 0];
    const trace: SteerTrace = { want: 0 };
    playTeamMatch(job, (state) =>
      state.fighters.map((self, slot) => {
        if (self.hp <= 0) return createEmptyPlayerInput();
        const actor = job.actors[slot];
        const level = actorLevel(actor);
        const team = self.team;
        // Exactly the game's 2v2 slot AI (computeSlotAiInput), keeping the view for the label
        const view = teamAiView(state, slot, level);
        const raw = actorInput(actor, view, team);
        const input = teamTacticsInput(state, view, self, view.fighters[team === 0 ? 1 : 0], raw, level);
        // The label: the teacher on the same view (team play goes over a network the same way)
        // (its stick is where it wants to go, before the easing: tactics.easeStick)
        const teacher = computeTeacherLabel(view, team, trace);
        const buttons = (teacher.ult ? 1 : 0) | (classic && teacher.q ? 2 : 0) | (classic && teacher.w ? 4 : 0);
        const changed = buttons !== lastButtons[slot];
        const onset = (buttons & ~lastButtons[slot]) !== 0;
        lastButtons[slot] = buttons;
        const keep = changed ? 1 : buttons !== 0 ? HELD_KEEP : 1 / stride;
        if (!self.demzoGulpingSunray && (keep >= 1 || rng() < keep)) {
          captureWorld(view, team, null, world);
          buildObservation(view, team, world, obs);
          let builder = builders.get(self.warriorId);
          if (!builder) builders.set(self.warriorId, (builder = new SampleBuilder()));
          builder.push(obs, trace.want, buttons | (classic ? 8 : 0), (onset ? ONSET_WEIGHT : 1) / keep, job.noiseShift);
        }
        return input;
      }),
    );
  }
  const result: Record<string, Samples> = {};
  for (const [id, builder] of builders) result[id] = builder.finish();
  return result;
}

// =====================================================================================
// Check: the 2v2 networks against the teacher, and against the 1v1 networks
// =====================================================================================

/**
 * teacher: the teacher plays all four (scored for both teams). student: `focus` team = the 2v2
 * networks at Perfect, the other the teacher. versus: `focus` = the 2v2 networks at Perfect, the other
 * the 1v1 networks at Perfect.
 */
export interface TeamCheckJob extends TeamMatchSetup {
  variant: 'teacher' | 'student' | 'versus';
  focus: Team;
}

export interface TeamCheckResult {
  variant: TeamCheckJob['variant'];
  mode: GameplayMode;
  /** Per team: its two warriors and its score (1 win, 0.5 draw, 0 loss); only `focus` for student / versus */
  teams: { team: Team; warriors: [string, string]; score: number }[];
}

/** A 2v2 file with no networks: every warrior plays its 1v1 network */
const NO_TEAM_NETS: TrainedWeightsFile = {
  version: 2,
  trainedAt: null,
  teacher: 'none',
  inputSize: OBS_SIZE,
  hidden: POLICY_HIDDEN,
  outputs: POLICY_OUTPUTS,
  warriors: {},
};

const teacherPolicy = (view: Readonly<GameState>, team: Team): PlayerInput => computeTeacherAiInput(view, team);

const scoreOf = (winner: GameState['winner'], team: Team) => (winner === team ? 1 : winner === 0 || winner === 1 ? 0 : 0.5);

export function checkTeamNets(jobs: readonly TeamCheckJob[], teamFile: TrainedWeightsFile): TeamCheckResult[] {
  return jobs.map((job) => {
    const end = playTeamMatch(job, (state) =>
      state.fighters.map((self, slot) => {
        if (self.hp <= 0) return createEmptyPlayerInput();
        const onFocus = self.team === job.focus;
        const plays = job.variant === 'teacher' || (!onFocus && job.variant === 'student') ? 'teacher' : onFocus ? '2v2' : '1v1';
        if (plays === 'teacher') return computeSlotAiInput(state, slot, SIMULATION_STEP_SEC, 'perfect', teacherPolicy);
        setTrainedTeamWeights(plays === '2v2' ? teamFile : NO_TEAM_NETS);
        return computeSlotAiInput(state, slot, SIMULATION_STEP_SEC, 'perfect');
      }),
    );
    const teamOf = (team: Team) => ({
      team,
      warriors: [job.warriors[team], job.warriors[team + 2]] as [string, string],
      score: scoreOf(end.winner, team),
    });
    return {
      variant: job.variant,
      mode: job.mode,
      teams: job.variant === 'teacher' ? [teamOf(0), teamOf(1)] : [teamOf(job.focus)],
    };
  });
}

// =====================================================================================
// Tasks (the same code inline or in a worker thread)
// =====================================================================================

export type TeamTask =
  | { kind: 'collect'; jobs: TeamCollectJob[]; team: TrainedWeightsFile | null; stride: number; from: string | null }
  | { kind: 'train'; job: TrainJob }
  | { kind: 'check'; jobs: TeamCheckJob[]; team: TrainedWeightsFile; from: string | null };

export type TeamTaskResult =
  | { kind: 'collect'; samples: Record<string, Samples> }
  | { kind: 'train'; warriorId: string; flat: Float32Array; metrics: TrainMetrics }
  | { kind: 'check'; results: TeamCheckResult[] };

let loadedFrom: string | null = null;

/** The 1v1 weights the students fall back to (and the VS 1V1 team plays), read from disk once per thread */
function installBaseWeights(from: string | null): void {
  if (from === null || from === loadedFrom) return;
  setTrainedWeights(existsSync(from) ? (JSON.parse(readFileSync(from, 'utf8')) as TrainedWeightsFile) : null);
  loadedFrom = from;
}

export function runTeamTask(task: TeamTask): TeamTaskResult {
  if (task.kind === 'train') {
    const { flat, metrics } = train(task.job);
    return { kind: 'train', warriorId: task.job.warriorId, flat, metrics };
  }
  installBaseWeights(task.from);
  try {
    if (task.kind === 'collect') {
      setTrainedTeamWeights(task.team ?? NO_TEAM_NETS);
      return { kind: 'collect', samples: collectTeamSamples(task.jobs, task.stride) };
    }
    return { kind: 'check', results: checkTeamNets(task.jobs, task.team) };
  } finally {
    setTrainedTeamWeights(null);
  }
}

function resultTransfer(result: TeamTaskResult): ArrayBuffer[] {
  if (result.kind === 'train') return [result.flat.buffer as ArrayBuffer];
  if (result.kind === 'collect') return Object.values(result.samples).flatMap(samplesBuffers);
  return [];
}

const taskTransfer = (task: TeamTask): ArrayBuffer[] => (task.kind === 'train' ? samplesBuffers(task.job.data) : []);

if (serveTasks<TeamTask, TeamTaskResult>(WORKER_FLAG, runTeamTask, resultTransfer)) {
  // The main thread prints the stale-weights notes
  quietTrainedWeightsNotes();
}

// =====================================================================================
// The training loop
// =====================================================================================

/** Every pair of two different roster warriors, in roster order */
export function rosterDuos(roster: readonly string[]): [string, string][] {
  const duos: [string, string][] = [];
  roster.forEach((a, i) => roster.slice(i + 1).forEach((b) => duos.push([a, b])));
  return duos;
}

/** One draw: the duos shuffled and paired (each once; an odd one out meets a random other) */
function drawLineups(roster: readonly string[], rng: () => number): [[string, string], [string, string]][] {
  const duos = rosterDuos(roster);
  for (let i = duos.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [duos[i], duos[j]] = [duos[j], duos[i]];
  }
  const lineups: [[string, string], [string, string]][] = [];
  for (let i = 0; i + 1 < duos.length; i += 2) lineups.push([duos[i], duos[i + 1]]);
  if (duos.length % 2 === 1 && duos.length > 1) {
    const last = duos[duos.length - 1];
    lineups.push([last, duos[Math.floor(rng() * (duos.length - 1))]]);
  }
  return lineups;
}

/** A lineup's match: sides, first / second warrior of each team, noise and RNG seed from `rng` */
function setupOf(
  lineup: [[string, string], [string, string]],
  mode: GameplayMode,
  rng: () => number,
  maxTicks: number,
): TeamMatchSetup {
  const [first, second] = rng() < 0.5 ? [lineup[0], lineup[1]] : [lineup[1], lineup[0]];
  const order = (duo: [string, string]): [string, string] => (rng() < 0.5 ? [duo[0], duo[1]] : [duo[1], duo[0]]);
  const warriors = lineupToSlots({ teamA: order(first), teamB: order(second) });
  // Duos are two different warriors, and draws never pair a duo with itself; the engine would refuse it too
  const problems = validateTeamLineup(warriors);
  if (problems.length > 0) throw new Error(`2v2 trainer: ${problems.join('; ')}`);
  return {
    warriors,
    mode,
    noiseShift: 1 + Math.floor(rng() * 1_000_000),
    simSeed: Math.floor(rng() * 4294967296),
    maxTicks,
  };
}

/** Who plays a slot: mostly the networks so far (no networks yet: the teacher and the scripted AI) */
function pickActor(hasNets: boolean, rng: () => number): TeamActor {
  const r = rng();
  const scripted = (): TeamActor => ({ kind: 'scripted', difficulty: SCRIPTED_LEVELS[Math.floor(rng() * SCRIPTED_LEVELS.length)] });
  if (!hasNets) return r < 0.4 ? { kind: 'teacher' } : scripted();
  if (r < 0.15) return { kind: 'teacher' };
  if (r < 0.25) return scripted();
  return { kind: 'student', model: STUDENT_MODELS[Math.floor(rng() * STUDENT_MODELS.length)] };
}

const lineupKey = (lineup: [[string, string], [string, string]]) => `${lineup[0].join('+')}|${lineup[1].join('+')}`;

export function teamRoundJobs(round: number, options: TeamTrainOptions, hasNets: boolean): TeamCollectJob[] {
  const jobs: TeamCollectJob[] = [];
  for (const mode of MODES) {
    for (let game = 0; game < options.games; game++) {
      const draw = drawLineups(options.warriors, mulberry32(hashString(`${options.seed}|2v2|draw|${round}|${mode}|${game}`)));
      for (const lineup of draw) {
        const rng = mulberry32(hashString(`${options.seed}|2v2|train|${round}|${mode}|${game}|${lineupKey(lineup)}`));
        const setup = setupOf(lineup, mode, rng, options.maxTicks);
        const actors: TeamCollectJob['actors'] = [pickActor(hasNets, rng), pickActor(hasNets, rng), pickActor(hasNets, rng), pickActor(hasNets, rng)];
        jobs.push({ ...setup, actors });
      }
    }
  }
  return jobs;
}

export function teamCheckJobs(options: TeamTrainOptions): TeamCheckJob[] {
  const jobs: TeamCheckJob[] = [];
  for (const mode of MODES) {
    for (let game = 0; game < options.checkGames; game++) {
      const draw = drawLineups(options.warriors, mulberry32(hashString(`${options.seed}|2v2|check-draw|${mode}|${game}`)));
      for (const lineup of draw) {
        const setup = setupOf(lineup, mode, mulberry32(hashString(`${options.seed}|2v2|check|${mode}|${game}|${lineupKey(lineup)}`)), options.maxTicks);
        jobs.push({ ...setup, variant: 'teacher', focus: 0 });
        for (const focus of [0, 1] as Team[]) {
          jobs.push({ ...setup, variant: 'student', focus });
          jobs.push({ ...setup, variant: 'versus', focus });
        }
      }
    }
  }
  return jobs;
}

/** A network's flat parameters (w1, b1, w2, b2) */
export function flatOf(net: PolicyNet): Float32Array {
  const flat = new Float32Array(policyParameterCount(net.inputSize, net.hidden, net.outputs));
  let at = 0;
  for (const part of [net.w1, net.b1, net.w2, net.b2]) {
    flat.set(part, at);
    at += part.length;
  }
  return flat;
}

/** A weights file's networks (null: none, or older ones whose stick means something else: npm run train again) */
function readWeights(file: string): TrainedWeightsFile | null {
  if (!existsSync(file)) return null;
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as Partial<TrainedWeightsFile>;
  if (parsed.version !== 2 || parsed.inputSize !== OBS_SIZE || parsed.outputs !== POLICY_OUTPUTS || !parsed.warriors) return null;
  if (parsed.steer !== 'want') return null;
  return parsed as TrainedWeightsFile;
}

/** Networks from a weights file (those of `ids` it has) */
function netsFromFile(file: TrainedWeightsFile | null, ids: readonly string[]): FlatNets {
  const nets: FlatNets = {};
  if (!file) return nets;
  for (const id of ids) {
    const blob = file.warriors[id];
    const net = typeof blob === 'string' ? decodeNet(blob, OBS_SIZE, file.hidden, POLICY_OUTPUTS) : null;
    if (net) nets[id] = flatOf(net);
  }
  return nets;
}

const TEACHER_NOTE = "scripted AI at perfect execution (computeTeacherAiInput) on each slot's 2v2 view (teamAiView)";

export function teamWeightsFile(nets: FlatNets, hidden: number, note: string): TrainedWeightsFile {
  return {
    version: 2,
    trainedAt: new Date().toISOString(),
    teacher: `${TEACHER_NOTE}; ${note}`,
    inputSize: OBS_SIZE,
    hidden,
    outputs: POLICY_OUTPUTS,
    steer: 'want',
    warriors: Object.fromEntries(Object.entries(nets).map(([id, flat]) => [id, encodeNet(flat)])),
  };
}

export interface TeamFidelity {
  /** Teacher-team score, 2v2-network-team score (same games) and games, per warrior per mode */
  teacher: number;
  student: number;
  games: number;
  /** The 2v2-network team's score against the 1v1-network team, and games */
  versus: number;
  versusGames: number;
}

export interface TeamTrainResult {
  nets: FlatNets;
  hidden: number;
  metrics: Map<string, TrainMetrics>;
  /** `${warriorId}|${mode}` */
  fidelity: Map<string, TeamFidelity>;
  matches: number;
}

export type TeamRunner = (tasks: TeamTask[], label: string) => Promise<TeamTaskResult[]>;

/** One batch of tasks the training loop hands out (results come back in task order) */
interface TeamBatch {
  tasks: TeamTask[];
  label: string;
}

/** The 1v1 networks already loaded in this thread (getTrainedNet), for runs with no weights file */
function netsFromRegistry(ids: readonly string[]): { nets: FlatNets; hidden: number | null } {
  const nets: FlatNets = {};
  let hidden: number | null = null;
  for (const id of ids) {
    const net = getTrainedNet(id);
    if (!net || (hidden !== null && net.hidden !== hidden)) continue;
    hidden = net.hidden;
    nets[id] = flatOf(net);
  }
  return { nets, hidden };
}

/**
 * The whole training as a coroutine: it yields each batch of tasks (rounds of play, retraining, the
 * check) and takes their results back, so the same loop runs over worker threads (trainTeamNetworks)
 * or on this thread (trainTeamNetworksInline). Deterministic for the same options, whatever the
 * thread count. `from`: the 1v1 weights file every thread reads (null: the 1v1 networks already
 * loaded in this thread, for inline runs: the tests).
 */
function* teamTraining(
  options: TeamTrainOptions,
  from: string | null,
  log: (line: string) => void,
): Generator<TeamBatch, TeamTrainResult, TeamTaskResult[]> {
  const roster = options.warriors;
  const base = from === null ? null : readWeights(from);
  const loaded = from === null ? netsFromRegistry(roster) : { nets: netsFromFile(base, roster), hidden: base?.hidden ?? null };
  const hidden = loaded.hidden ?? POLICY_HIDDEN;
  const start: FlatNets =
    options.init === 'random'
      ? {}
      : options.init === '2v2'
        ? { ...loaded.nets, ...netsFromFile(readWeights(options.out), roster) }
        : loaded.nets;
  for (const [id, flat] of Object.entries(start)) {
    if (flat.length !== policyParameterCount(OBS_SIZE, hidden)) delete start[id];
  }
  let nets: FlatNets = start;
  let metrics = new Map<string, TrainMetrics>();
  const data = new Map<string, Samples[]>(roster.map((id) => [id, []]));
  let matches = 0;

  for (let round = 0; round < options.rounds; round++) {
    const roundStart = performance.now();
    const lastRound = round === options.rounds - 1;
    const hasNets = Object.keys(nets).length > 0;
    const jobs = teamRoundJobs(round, options, hasNets);
    matches += jobs.length;
    const team = hasNets ? teamWeightsFile(nets, hidden, `round ${round}`) : null;
    const collected = yield {
      tasks: chunked(jobs, options.threads).map((chunk) => ({ kind: 'collect', jobs: chunk, team, stride: options.stride, from })),
      label: `round ${round + 1}: playing ${jobs.length} matches`,
    };
    for (const r of collected) {
      if (r.kind !== 'collect') continue;
      for (const [id, s] of Object.entries(r.samples)) data.get(id)?.push(s);
    }

    const epochs = lastRound ? options.epochs : Math.max(3, Math.round(options.epochs / 2));
    const trained = yield {
      tasks: roster.map((id) => ({
        kind: 'train',
        job: {
          warriorId: id,
          hidden,
          data: mergeSamples(data.get(id) ?? []),
          init: nets[id] ? new Float32Array(nets[id]) : null,
          epochs,
          seed: hashString(`${options.seed}|2v2|net|${round}|${id}`),
        },
      })),
      label: `round ${round + 1}: training ${roster.length} networks`,
    };
    const next: FlatNets = {};
    metrics = new Map();
    for (const r of trained) {
      if (r.kind !== 'train') continue;
      next[r.warriorId] = r.flat;
      metrics.set(r.warriorId, r.metrics);
    }
    nets = next;
    const frames = [...metrics.values()].reduce((n, mt) => n + mt.frames, 0);
    log(
      `  Round ${round + 1}/${options.rounds}  ${jobs.length} matches · ${frames.toLocaleString('en-US')} frames so far · ` +
        `stick ${averageStick(metrics)} like the teacher (${((performance.now() - roundStart) / 1000).toFixed(1)}s)`,
    );
  }

  const fidelity = new Map<string, TeamFidelity>();
  if (options.checkGames > 0) {
    const jobs = teamCheckJobs(options);
    matches += jobs.length;
    const team = teamWeightsFile(nets, hidden, 'check');
    const results = yield {
      tasks: chunked(jobs, options.threads).map((chunk) => ({ kind: 'check', jobs: chunk, team, from })),
      label: `check: ${jobs.length} matches`,
    };
    for (const r of results) {
      if (r.kind !== 'check') continue;
      for (const c of r.results) {
        for (const t of c.teams) {
          for (const id of t.warriors) {
            const key = `${id}|${c.mode}`;
            const f = fidelity.get(key) ?? { teacher: 0, student: 0, games: 0, versus: 0, versusGames: 0 };
            if (c.variant === 'teacher') {
              f.teacher += t.score;
              f.games += 1;
            } else if (c.variant === 'student') f.student += t.score;
            else {
              f.versus += t.score;
              f.versusGames += 1;
            }
            fidelity.set(key, f);
          }
        }
      }
    }
  }
  return { nets, hidden, metrics, fidelity, matches };
}

/** The training over `run` (worker threads: npm run train:2v2) */
export async function trainTeamNetworks(
  options: TeamTrainOptions,
  run: TeamRunner,
  from: string | null,
  log: (line: string) => void = () => {},
): Promise<TeamTrainResult> {
  const steps = teamTraining(options, from, log);
  let step = steps.next();
  while (!step.done) step = steps.next(await run(step.value.tasks, step.value.label));
  return step.value;
}

/** The same training on this thread, start to finish (the tests; `threads` still sets the chunking) */
export function trainTeamNetworksInline(
  options: TeamTrainOptions,
  from: string | null,
  log: (line: string) => void = () => {},
): TeamTrainResult {
  const steps = teamTraining(options, from, log);
  let step = steps.next();
  while (!step.done) step = steps.next(step.value.tasks.map(runTeamTask));
  return step.value;
}

// =====================================================================================
// Main
// =====================================================================================

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code: string) => (text: string) => (useColor ? `\x1b[${code}m${text}\x1b[0m` : text);
const bold = paint('1');
const dim = paint('2');
const cyan = paint('36');
const green = paint('32');
const yellow = paint('33');
const red = paint('31');
// oxlint-disable-next-line no-control-regex -- strips the ANSI color codes added above
const visibleLength = (text: string) => text.replace(/\x1b\[[0-9;]*m/g, '').length;

function progress(label: string): (done: number, total: number) => void {
  let last = 0;
  return (done, total) => {
    if (!process.stdout.isTTY) return;
    const now = performance.now();
    if (done < total && now - last < 150) return;
    last = now;
    process.stdout.write(done < total ? `\r    ${dim(`${label} ${done}/${total}`)}   ` : '\r\x1b[K');
  };
}

export async function main(argv: string[]): Promise<number> {
  let options: ReturnType<typeof parseOptions>;
  try {
    options = parseOptions(argv);
  } catch (err) {
    console.error(red(`Error: ${(err as Error).message}`));
    console.log(HELP);
    return 1;
  }
  if (!options) {
    console.log(HELP);
    return 0;
  }
  const opts = options;
  const select = opts.checkpoint.best ? prepareCheckpoint(opts, true, opts.warriors) : null;
  if (select && opts.checkpoint.candidate) return evaluateExisting(select, opts.checkpoint.candidate);
  const base = readWeights(opts.from);
  if (!base && opts.init !== 'random') {
    console.error(red(`Error: ${opts.from} has no usable 1v1 networks, or older ones (npm run train first, or --init random)`));
    return 1;
  }
  const duos = rosterDuos(opts.warriors).length;
  const perDraw = Math.ceil(duos / 2);

  console.log();
  console.log(bold(cyan('  DODGEBALL WARRIORS · 2v2 AI TRAINER')));
  console.log(
    `  ${opts.warriors.length} networks (${duos} duos, ${perDraw} matches a draw) from ` +
      `${opts.init === 'random' ? 'fresh weights' : opts.init === '2v2' ? 'the current 2v2 networks' : 'the 1v1 networks'} · ` +
      `${OBS_SIZE} inputs → ${base?.hidden ?? POLICY_HIDDEN} → ${POLICY_OUTPUTS}`,
  );
  console.log(
    dim(
      `  Teacher: the scripted AI at perfect execution on each slot's view · ${opts.rounds} rounds × ${opts.games} draws per mode · ` +
        `${opts.epochs} epochs · seed ${opts.seed} · ${opts.threads} threads` +
        (opts.maxTicks > 0 ? ` · matches cut at ${opts.maxTicks} steps` : ''),
    ),
  );
  console.log();

  let candidate: TrainedWeightsFile;
  const pool = opts.threads > 1 ? new TaskPool<TeamTask, TeamTaskResult>(opts.threads, new URL(import.meta.url), WORKER_FLAG, taskTransfer) : null;
  const started = performance.now();
  try {
    const log = (line: string) => console.log(line);
    const result = pool
      ? await trainTeamNetworks(opts, (tasks, label) => pool.run(tasks, progress(label)), opts.from, log)
      : trainTeamNetworksInline(opts, opts.from, log);

    // A run on part of the roster keeps the other warriors' 2v2 networks already in --out
    const kept = readWeights(opts.out);
    const file = teamWeightsFile(result.nets, result.hidden, `seed ${opts.seed}, from ${opts.init}`);
    if (kept && kept.hidden === result.hidden) {
      for (const [id, blob] of Object.entries(kept.warriors)) if (!(id in file.warriors)) file.warriors[id] = blob;
    }
    if (!select) {
      writeFileSync(opts.out, `${JSON.stringify(file, null, 2)}\n`, 'utf8');
      console.log(`  ${green('✓')} Saved ${bold(opts.out)}`);
    }

    const pct = (value: number) => (Number.isNaN(value) ? '-' : `${Math.round(value * 100)}%`);
    const fid = (id: string, mode: GameplayMode) => {
      const f = result.fidelity.get(`${id}|${mode}`);
      if (!f || f.games === 0) return '-';
      const t = f.teacher / f.games;
      const s = f.student / f.games;
      const gap = Math.abs(s - t);
      const text = `${pct(t)} → ${pct(s)}`;
      return gap <= 0.1 ? text : gap <= 0.2 ? yellow(text) : red(text);
    };
    const versus = (id: string, mode: GameplayMode) => {
      const f = result.fidelity.get(`${id}|${mode}`);
      if (!f || f.versusGames === 0) return '-';
      const v = f.versus / f.versusGames;
      return v >= 0.55 ? green(pct(v)) : v < 0.45 ? red(pct(v)) : pct(v);
    };
    const head = ['WARRIOR', 'FRAMES', 'STICK', 'E', 'Q', 'W', 'IDLE', 'AUTO', 'CLASSIC', 'VS 1V1 AUTO', 'VS 1V1 CLASSIC'];
    const rows = opts.warriors.map((id) => {
      const mt = result.metrics.get(id);
      return [
        getWarriorDefinition(id).name,
        (mt?.frames ?? 0).toLocaleString('en-US'),
        pct(mt?.stick ?? NaN),
        pct(mt?.ult ?? NaN),
        pct(mt?.q ?? NaN),
        pct(mt?.w ?? NaN),
        pct(mt?.idle ?? NaN),
        fid(id, 'standard'),
        fid(id, 'classic'),
        versus(id, 'standard'),
        versus(id, 'classic'),
      ];
    });
    const widths = head.map((h, c) => Math.max(h.length, ...rows.map((r) => visibleLength(r[c]))));
    const line = (cells: string[]) =>
      cells.map((cell, c) => (c === 0 ? cell + ' '.repeat(widths[c] - visibleLength(cell)) : ' '.repeat(widths[c] - visibleLength(cell)) + cell)).join('   ');
    console.log();
    console.log(`  ${bold('HOW CLOSELY EACH 2v2 NETWORK COPIES THE TEACHER')}`);
    console.log('  ' + bold(line(head)));
    for (const r of rows) console.log('  ' + line(r));
    console.log(
      dim(
        '  STICK / E / Q / W / IDLE: 2v2 frames where the network moves within one notch of the teacher, holds the same\n' +
          '  button, or holds nothing when the teacher holds nothing, in the 1 in 20 matches it never trained on.\n' +
          '  AUTO / CLASSIC: its teams\' win rate against the teacher\'s team, as the teacher → as the 2v2 networks (same\n' +
          '  games). VS 1V1: its teams played by the 2v2 networks against teams played by the 1v1 networks (all at\n' +
          '  Perfect, both sides): above 50% = better in a 2v2.\n' +
          `  ${yellow('yellow')} > 10 points off the teacher, ${red('red')} > 20.`,
      ),
    );
    console.log(dim(`  ${result.matches.toLocaleString('en-US')} matches in ${((performance.now() - started) / 1000).toFixed(1)}s. Compare the teams: npm run skills:2v2`));
    console.log();
    candidate = file;
  } finally {
    await pool?.close();
  }
  if (select) await select(candidate);
  return 0;
}
