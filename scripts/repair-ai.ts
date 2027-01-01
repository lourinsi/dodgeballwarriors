/** Repair weak 1v1 imitation results without changing the teacher or its scoring thresholds. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { decodeNet, encodeNet, POLICY_OUTPUTS, type TrainedWeightsFile } from '../src/engine/ai/policyNet';
import { OBS_SIZE } from '../src/engine/ai/observation';
import { PLAYABLE_WARRIOR_IDS } from '../src/engine/warriors/registry';
import type { GameplayMode } from '../src/engine/types';
import {
  Pool, chunked, defaultThreads, fidelityJobs, hashString, mergeSamples, parseWhole,
  type CollectJob, type FlatNets,
} from './train-ai.ts';

const HELP = `
npm run train:repair -- [options]
  --warriors <ids>       comma-separated 1v1 warriors (default all)
  --check-games <n>      matches per opponent per mode (default 10)
  --seed <n>             match the training report's seed (default 1)
  --history <n>          recent committed weights to try (default 5, 0 disables Git)
  --candidate <file>     also try an archived weights file before Git history
  --attempts <n>         fine-tuning rounds for remaining deficits (default 2)
  --out <file>           current 1v1 file to check and update
  --threads <n>          worker count
  --dry-run              save the report and selection without installing
`;
const weightsPath = 'src/engine/ai/trainedWeights.json';
const modes = ['standard', 'classic'] as const;
type Scores = Record<GameplayMode, number>;
type Assessment = { teacher: Scores; student: Scores };
const empty = (): Scores => ({ standard: 0, classic: 0 });
const pct = (x: number) => (100 * x).toFixed(2) + '%';
const show = (s: Scores) => modes.map(m => pct(s[m])).join(' / ');
const deficit = (s: Assessment) => Math.max(...modes.map(m => s.teacher[m] - s.student[m]));
const flagged = (s: Assessment) => deficit(s) > 0.1 + 1e-9;

function unpack(file: TrainedWeightsFile, ids: string[]): FlatNets {
  if (file.version !== 2 || file.inputSize !== OBS_SIZE || file.outputs !== POLICY_OUTPUTS || file.steer !== 'want') {
    throw new Error('Incompatible observation or network format');
  }
  const nets: FlatNets = {};
  for (const id of ids) {
    const net = decodeNet(file.warriors[id], OBS_SIZE, file.hidden, POLICY_OUTPUTS);
    if (!net) throw new Error('Invalid network for ' + id);
    const flat = new Float32Array([...net.w1, ...net.b1, ...net.w2, ...net.b2]);
    if (!flat.every(Number.isFinite)) throw new Error('Non-finite network for ' + id);
    nets[id] = flat;
  }
  return nets;
}

async function measure(pool: Pool, threads: number, ids: string[], nets: FlatNets, seed: number, games: number, teacher: boolean) {
  const jobs = fidelityJobs(ids, seed, games, teacher);
  const scores = Object.fromEntries(ids.map(id => [id, { teacher: empty(), student: empty() }]));
  const results = await pool.run(chunked(jobs, threads).map(jobs => ({ kind: 'check', jobs, nets })));
  for (const batch of results) {
    if (batch.kind !== 'check') throw new Error('Unexpected worker response');
    for (const r of batch.results) scores[r.warriorId][r.student ? 'student' : 'teacher'][r.mode] += r.score;
  }
  for (const id of ids) for (const m of modes) {
    scores[id].teacher[m] /= games * (PLAYABLE_WARRIOR_IDS.length - 1);
    scores[id].student[m] /= games * (PLAYABLE_WARRIOR_IDS.length - 1);
  }
  return scores;
}

// Gather the states the struggling network actually visits. Keep some games in its stronger mode.
async function refine(pool: Pool, threads: number, ids: string[], file: TrainedWeightsFile,
  scores: Record<string, Assessment>, seed: number) {
  const nets = unpack(file, ids);
  const jobs: CollectJob[] = [];
  for (const id of ids) for (const mode of modes) {
    const count = scores[id].teacher[mode] - scores[id].student[mode] > 0.1 ? 6 : 2;
    for (const foe of PLAYABLE_WARRIOR_IDS) {
      if (foe === id) continue;
      for (let g = 0; g < count; g++) {
        const focus = g % 2 === 0 ? 0 : 1;
        const actors: CollectJob['actors'] = [{ kind: 'teacher' }, { kind: 'teacher' }];
        actors[focus] = { kind: 'student', model: 'perfect' };
        jobs.push({ mode, focus, actors, warriors: focus ? [foe, id] : [id, foe],
          noiseShift: 1 + hashString(`repair|${seed}|${id}|${foe}|${mode}|${g}`) % 1_000_000 });
      }
    }
  }
  const data = await pool.run(chunked(jobs, threads).map(jobs => ({ kind: 'collect', jobs, nets, stride: 5 })));
  const trained = await pool.run(ids.map(id => ({
    kind: 'train', job: {
      warriorId: id, hidden: file.hidden, init: nets[id], seed: hashString(seed + id), epochs: 4, learningRate: 0.0003,
      data: mergeSamples(data.flatMap(r => r.kind === 'collect' && r.samples[id] ? [r.samples[id]] : [])),
    },
  })));
  const result = { ...file, warriors: { ...file.warriors } };
  for (const r of trained) if (r.kind === 'train') result.warriors[r.warriorId] = encodeNet(r.flat);
  return result;
}

export function improvesFidelity(before: Assessment, after: Assessment): boolean {
  return deficit(after) < deficit(before) - 1e-9 &&
    modes.every(m => after.student[m] >= before.student[m] - 0.05 - 1e-9) &&
    after.student.standard + after.student.classic > before.student.standard + before.student.classic;
}

export function confirmsRepair(before: Scores, after: Scores): boolean {
  return modes.every(m => after[m] >= before[m] - 0.05 - 1e-9) &&
    after.standard + after.classic > before.standard + before.classic;
}

export async function main(argv: string[]): Promise<number> {
  const { values } = parseArgs({ args: argv, options: {
    warriors: { type: 'string', short: 'w' }, threads: { type: 'string', short: 't' },
    seed: { type: 'string', short: 's' }, 'check-games': { type: 'string', short: 'c' },
    history: { type: 'string' }, candidate: { type: 'string' }, attempts: { type: 'string' },
    out: { type: 'string' }, 'dry-run': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
  } });
  if (values.help) { console.log(HELP); return 0; }
  const ids = values.warriors ? [...new Set(values.warriors.split(',').map(s => s.trim()))] : [...PLAYABLE_WARRIOR_IDS];
  for (const id of ids) if (!PLAYABLE_WARRIOR_IDS.includes(id)) throw new Error('Unknown warrior ' + id);
  const seed = parseWhole(values.seed, 1, '--seed', 0);
  const games = parseWhole(values['check-games'], 10, '--check-games', 2);
  const threads = parseWhole(values.threads, defaultThreads(), '--threads', 1);
  const history = parseWhole(values.history, 5, '--history', 0);
  const attempts = parseWhole(values.attempts, 2, '--attempts', 0);
  const out = resolve(values.out ?? weightsPath);
  const original = readFileSync(out, 'utf8');
  const current: TrainedWeightsFile = JSON.parse(original);
  const active = unpack(current, ids);
  const pool = new Pool(threads);
  try {
    console.log('Checking active networks against the teacher (Standard / Classic)...');
    const start = await measure(pool, threads, ids, active, seed, games, true);
    const best = { ...start };
    const chosen = { ...current, warriors: { ...current.warriors } };
    const sources: Record<string, string> = {};
    const targets = ids.filter(id => flagged(start[id]));
    for (const id of ids) console.log(id, 'teacher', show(start[id].teacher), 'active', show(start[id].student));
    if (!targets.length) { console.log('No deficits above 10 points.'); return 0; }

    const root = resolve('.ai-checkpoints/repair');
    mkdirSync(root, { recursive: true });
    const dir = mkdtempSync(resolve(root, new Date().toISOString().replaceAll(':', '-') + '-'));
    const save = (name: string, data: unknown) => writeFileSync(resolve(dir, name + '.json'), JSON.stringify(data, null, 2) + '\n');
    writeFileSync(resolve(dir, 'previous.json'), original);
    console.log('Repair archive', dir);
    const trials: { source: string; scores: Record<string, Assessment> }[] = [];
    const seen = new Map(ids.map(id => [id, new Set([current.warriors[id]])]));
    const consider = async (file: TrainedWeightsFile, source: string) => {
      const focus = targets.filter(id => file.warriors[id] && !seen.get(id)!.has(file.warriors[id]));
      if (!focus.length || file.hidden !== current.hidden) return;
      const nets = unpack(file, focus);
      console.log('Testing', source, focus.join(', '));
      const scores = await measure(pool, threads, focus, nets, seed, games, false);
      for (const id of focus) {
        seen.get(id)!.add(file.warriors[id]);
        scores[id].teacher = start[id].teacher;
        const better = improvesFidelity(best[id], scores[id]) && improvesFidelity(start[id], scores[id]);
        console.log(id, show(scores[id].student), better ? 'shortlisted' : 'skip');
        if (better) {
          best[id] = scores[id];
          chosen.warriors[id] = file.warriors[id];
          sources[id] = source;
        }
      }
      trials.push({ source, scores });
      save('candidate', chosen);
      save('screening', { seed, games, start, trials, sources });
    };
    if (values.candidate) await consider(JSON.parse(readFileSync(values.candidate, 'utf8')), values.candidate);
    if (history) {
      let refs: string[] = [];
      try {
        refs = execFileSync('git', ['log', '-n', String(history), '--format=%H', '--', weightsPath],
          { encoding: 'utf8' }).trim().split(/\s+/).filter(Boolean);
      } catch { console.warn('Git history unavailable. Continuing with fine-tuning.'); }
      for (const ref of refs) {
        const file = JSON.parse(execFileSync('git', ['show', ref + ':' + weightsPath],
          { encoding: 'utf8', maxBuffer: 8_000_000 }));
        if (file.version === 2 && file.inputSize === OBS_SIZE && file.outputs === POLICY_OUTPUTS && file.steer === 'want') {
          await consider(file, ref);
        }
      }
    }
    for (let round = 0; round < attempts; round++) {
      console.log('Fine-tuning', targets.join(', '));
      await consider(await refine(pool, threads, targets, chosen, best, seed + round), 'fine-tune ' + (round + 1));
    }
    const finalists = Object.keys(sources);
    const holdout = hashString('validation|' + seed);
    console.log('Verifying on fresh games with seed', holdout);
    const before = await measure(pool, threads, finalists, active, holdout, games, false);
    const after = await measure(pool, threads, finalists, unpack(chosen, finalists), holdout, games, false);
    const selected = { ...current, warriors: { ...current.warriors } };
    const promoted = finalists.filter(id => confirmsRepair(before[id].student, after[id].student));
    for (const id of finalists) {
      console.log(id, show(before[id].student), '->', show(after[id].student), promoted.includes(id) ? 'PROMOTE' : 'KEEP');
      if (promoted.includes(id)) selected.warriors[id] = chosen.warriors[id];
    }
    if (promoted.length) {
      selected.trainedAt = new Date().toISOString();
      selected.teacher = 'Teacher fidelity repair from ' + current.trainedAt + ' for ' + promoted.join(', ');
    }
    save('report', { seed, games, start, trials, sources, holdout, before, after, promoted, dryRun: !!values['dry-run'] });
    save('selected', selected);
    const unresolved = ids.filter(id => flagged(promoted.includes(id) ? best[id] : start[id]));
    console.log('Remaining deficits above 10 points:', unresolved.join(', ') || 'none');
    if (!promoted.length || values['dry-run']) { console.log('Active weights unchanged.'); return 0; }
    if (readFileSync(out, 'utf8') !== original) throw new Error('Active weights changed. Selection archived only.');
    const tmp = out + '.' + process.pid + '.tmp';
    writeFileSync(tmp, JSON.stringify(selected, null, 2) + '\n', { flag: 'wx' });
    try { renameSync(tmp, out); } finally { rmSync(tmp, { force: true }); }
    console.log('Saved', out);
    return 0;
  } finally { await pool.close(); }
}
