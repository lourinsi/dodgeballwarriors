import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SIMULATION_STEP_SEC as DT, COUNTDOWN_SEC, MATCH_DURATION_SEC } from '../src/engine/constants';
import { GameSimulation, type MatchWarriorIds } from '../src/engine/simulation';
import { createEmptyPlayerInput, type GameplayMode } from '../src/engine/types';
import { PLAYABLE_WARRIOR_IDS } from '../src/engine/warriors/registry';
import { OBS_SIZE } from '../src/engine/ai/observation';
import {
  decodeNet, netForState, POLICY_OUTPUTS, setTrainedTeamWeights, setTrainedWeights,
  type TrainedWeightsFile,
} from '../src/engine/ai/policyNet';
import { computeSlotAiInput } from '../src/engine/ai/teamView';
import { serveTasks, TaskPool } from './worker-pool';

export const checkpointFlags = {
  best: { type: 'boolean' },
  'eval-games': { type: 'string' },
  'dry-run': { type: 'boolean' },
  candidate: { type: 'string' },
} as const;

export const checkpointHelp = `
      --best              compare each new network with the existing --out, keep proven improvements
      --eval-games <n>    even number of paired trials per opponent per mode (default 8)
      --dry-run           evaluate and archive without replacing --out (requires --best)
      --candidate <file>  evaluate an existing candidate instead of training (requires --best)`;

export function checkpointOptions(values: {
  best?: boolean; 'eval-games'?: string; 'dry-run'?: boolean; candidate?: string;
}) {
  const games = Number(values['eval-games'] ?? 8);
  if (!Number.isSafeInteger(games) || games < 2 || games % 2) throw new Error('--eval-games must be a positive even number');
  if (!values.best && (values['dry-run'] || values.candidate !== undefined || values['eval-games'] !== undefined)) {
    throw new Error('Use --best for checkpoint options');
  }
  return { best: values.best, games, dryRun: values['dry-run'], candidate: values.candidate };
}

export type CheckpointOptions = ReturnType<typeof checkpointOptions>;
type Options = { out: string; seed: number; threads: number; checkpoint: CheckpointOptions };
type Trial = { mode: GameplayMode; lineup: MatchWarriorIds; seed: number; focus: number };
type Result = Trial & { previous: number; candidate: number };
type Task = { dir: string; id: string; trials: Trial[] };
const modes = ['standard', 'classic'] as const;
const flag = 'checkpointWorker';

function validate(file: TrainedWeightsFile, ids: readonly string[]) {
  if (file.version !== 2 || file.inputSize !== OBS_SIZE || file.outputs !== POLICY_OUTPUTS ||
      file.steer !== 'want' || !Number.isSafeInteger(file.hidden) || file.hidden <= 0) {
    throw new Error('Checkpoint architecture is incompatible with the current engine');
  }
  for (const id of ids) {
    const blob = file.warriors[id];
    const net = typeof blob === 'string' && decodeNet(blob, OBS_SIZE, file.hidden, POLICY_OUTPUTS);
    if (!net || ![net.w1, net.w2, net.b1, net.b2].every((a) => a.every(Number.isFinite))) {
      throw new Error(`Missing or invalid trained network for ${id}`);
    }
  }
}

export function checkpointTrials(id: string, team: boolean, games: number, seed: number): Trial[] {
  const others = PLAYABLE_WARRIOR_IDS.filter((w) => w !== id);
  const trials: Trial[] = [];
  for (const mode of modes) {
    for (const [index, foe] of others.entries()) {
      for (let game = 0; game < games; game++) {
        // Rotate partners and second opponents. The subject appears exactly once.
        const pick = (offset: number) => others[(index + offset) % others.length];
        const rotation = Math.floor(game / 2) % (others.length - 1);
        const lineup: string[] = team
          ? [id, foe, pick(1 + rotation), pick(1 + (rotation + 1) % (others.length - 1))]
          : [id, foe];
        if (team && game % 4 >= 2) [lineup[0], lineup[2]] = [lineup[2], lineup[0]];
        if (game % 2) lineup.push(lineup.shift()!);
        let key = 2166136261;
        for (const c of `checkpoint|${seed}|${mode}|${id}|${foe}|${game}|${team}`) {
          key = Math.imul(key ^ c.charCodeAt(0), 16777619);
        }
        trials.push({ mode, lineup: lineup as unknown as MatchWarriorIds, seed: key >>> 0, focus: lineup.indexOf(id) });
      }
    }
  }
  return trials;
}

function play({ lineup, mode, seed, focus }: Trial): number {
  const sim = new GameSimulation(lineup, { seed });
  sim.reset(lineup, 'countdown', mode);
  const state = sim.getState();
  for (const id of lineup) if (!netForState(state, id)) throw new Error(`No trained policy for ${id}`);
  const side = state.fighters[focus].team;
  const limit = Math.ceil(4 * (COUNTDOWN_SEC + MATCH_DURATION_SEC) / DT);
  for (let step = 0; step < limit; step++) {
    const live = sim.getState();
    if (live.status !== 'playing') return live.winner === 'draw' ? 0.5 : Number(live.winner === side);
    const view = live.tick < 60 ? live : { ...live, tick: live.tick + 1 + seed % 1_000_000 };
    const inputs = live.fighters.map((_, slot) => live.hitstopTimer > 0 || live.phase !== 'playing'
      ? createEmptyPlayerInput() : computeSlotAiInput(view, slot, DT, 'perfect'));
    sim.stepWithInputs(inputs, DT);
    sim.drainEvents();
  }
  throw new Error(`Checkpoint match timed out: ${lineup.join(', ')} seed ${seed}`);
}

const read = (path: string): TrainedWeightsFile => JSON.parse(readFileSync(path, 'utf8'));
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';
let frozen: TrainedWeightsFile | undefined;
let challenger: TrainedWeightsFile | undefined;
serveTasks<Task, Result[]>(flag, ({ dir, id, trials }) => {
  // Each worker belongs to a single evaluation. Always start from the frozen roster.
  const previous = frozen ??= read(resolve(dir, 'previous.json'));
  const next = challenger ??= read(resolve(dir, 'candidate.json'));
  const install = trials[0].lineup.length === 4 ? setTrainedTeamWeights : setTrainedWeights;
  install(previous);
  const scores = trials.map(play);
  install({ ...previous, warriors: { ...previous.warriors, [id]: next.warriors[id] } });
  return trials.map((trial, i) => ({ ...trial, previous: scores[i], candidate: play(trial) }));
});

// Exact one-sided sign test on changed outcomes. Tied outcomes carry no evidence.
export function checkpointDecision(rows: Pick<Result, 'mode' | 'previous' | 'candidate'>[]) {
  const improved = rows.filter(r => r.candidate > r.previous).length;
  const worse = rows.filter(r => r.candidate < r.previous).length;
  const n = improved + worse;
  let p = 1;
  if (improved > 0) {
    // Sum the binomial tail in log space so large evaluation runs do not underflow at the first term.
    let log = -n * Math.LN2;
    p = 0;
    const upper = Math.min(worse, improved - 1);
    for (let k = 0; k <= upper; k++) {
      p += Math.exp(log);
      log += Math.log((n - k) / (k + 1));
    }
    if (upper !== worse) p = 1 - p;
  }
  const score = (subset: typeof rows) => {
    const previous = subset.reduce((sum, r) => sum + r.previous, 0);
    const candidate = subset.reduce((sum, r) => sum + r.candidate, 0);
    return { games: subset.length, previous, candidate, gain: (candidate - previous) / subset.length };
  };
  const overall = score(rows);
  const [standard, classic] = modes.map(mode => score(rows.filter(r => r.mode === mode)));
  const promote = p <= 0.05 && overall.gain >= 0.02 && standard.gain >= -0.05 && classic.gain >= -0.05;
  return { promote, overall, standard, classic, improved, worse, p };
}

export function prepareCheckpoint(opts: Options, team: boolean, ids: readonly string[]) {
  const config = opts.checkpoint;
  const original = readFileSync(opts.out, 'utf8');
  const previous: TrainedWeightsFile = JSON.parse(original);
  validate(previous, PLAYABLE_WARRIOR_IDS);
  return async (candidate: TrainedWeightsFile) => {
    validate(candidate, ids);
    if (candidate.hidden !== previous.hidden) throw new Error('Cannot mix networks with different hidden sizes');
    const root = resolve('.ai-checkpoints', team ? '2v2' : '1v1');
    mkdirSync(root, { recursive: true });
    const dir = mkdtempSync(resolve(root, new Date().toISOString().replaceAll(':', '-') + '-'));
    writeFileSync(resolve(dir, 'previous.json'), original);
    writeFileSync(resolve(dir, 'candidate.json'), json(candidate));
    console.log(`  Perfect checkpoint evaluation in ${dir}`);
    const tasks: Task[] = [];
    for (const id of ids) {
      if (previous.warriors[id] === candidate.warriors[id]) continue;
      const trials = checkpointTrials(id, team, config.games, opts.seed);
      for (let i = 0; i < trials.length; i += 4) tasks.push({ dir, id, trials: trials.slice(i, i + 4) });
    }
    const pool = new TaskPool<Task, Result[]>(Math.min(opts.threads, tasks.length), new URL(import.meta.url), flag);
    let results: Result[][];
    try {
      results = await pool.run(tasks, (done, total) => {
        if (done % 10 === 0 || done === total) console.log(`  Evaluated ${done}/${total} batches`);
      });
    } finally {
      await pool.close();
    }
    const selected = { ...previous, warriors: { ...previous.warriors } };
    const promoted: string[] = [];
    const report = ids.map(id => {
      const rows = results.flatMap((batch, i) => tasks[i].id === id ? batch : []);
      if (!rows.length) return { id, unchanged: true };
      const decision = checkpointDecision(rows);
      const { overall, promote } = decision;
      console.log(`  ${id}  ${overall.previous} -> ${overall.candidate} / ${overall.games}  ${promote ? 'PROMOTE' : 'KEEP'}`);
      if (promote) {
        selected.warriors[id] = candidate.warriors[id];
        promoted.push(id);
      }
      return { id, ...decision, rows };
    });
    if (promoted.length) {
      selected.trainedAt = candidate.trainedAt;
      selected.teacher = `Per-warrior selection from ${previous.trainedAt} and ${candidate.trainedAt}. Promoted: ${promoted.join(', ')}`;
    }
    writeFileSync(resolve(dir, 'report.json'), json({ seed: opts.seed, out: opts.out, ...config, promoted, report }));
    writeFileSync(resolve(dir, 'selected.json'), json(selected));
    if (config.dryRun || !promoted.length) {
      console.log(config.dryRun ? '  Dry run. Active weights unchanged.' : '  No promotions. Active weights unchanged.');
      return;
    }
    if (readFileSync(opts.out, 'utf8') !== original) throw new Error('Active weights changed during evaluation. Selection archived only.');
    const temp = opts.out + '.' + process.pid + '.tmp';
    writeFileSync(temp, json(selected), { flag: 'wx' });
    try {
      renameSync(temp, opts.out);
    } finally {
      rmSync(temp, { force: true });
    }
    console.log(`  Saved ${opts.out}`);
  };
}

export async function evaluateExisting(select: ReturnType<typeof prepareCheckpoint>, path: string) {
  await select(read(path));
  return 0;
}
