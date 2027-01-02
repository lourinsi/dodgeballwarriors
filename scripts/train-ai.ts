/**
 * Trains the AI networks (npm run train). Launched by scripts/train-ai.mjs, which bundles
 * this file first; worker threads load that same bundle.
 *
 * Every warrior gets its own network (same size, same data budget) that learns to copy the
 * scripted AI at perfect execution (`computeTeacherAiInput` in src/engine/ai.ts): one teacher
 * for all nine. Difficulty is not trained in. The game adds the same human model (reaction
 * time, misreads, hesitation) to every warrior at play time (HUMAN_MODELS in
 * src/engine/ai/policyNet.ts), so no warrior gets its own handicap or boost.
 *
 * How (DAgger: imitation learning that also learns to recover from its own mistakes):
 *   round 1   the teacher and the scripted AI (all difficulties) play every matchup in both
 *             modes; every visited moment is labeled with what the teacher would do there
 *   round 2+  mostly the networks play (perfect, and with each difficulty's human model); the
 *             moments THEY get into are labeled by the teacher too. Each round retrains every
 *             network on all frames so far.
 *   check     each network plays the teacher's own games against the teacher (same matchups,
 *             same seeds). Its win rate should match the teacher's, warrior by warrior: a big
 *             gap means that warrior was copied worse than the others.
 *
 *   npm run train                 default settings (a few minutes)
 *   npm run train -- --help       every option
 */
import { checkpointFlags, checkpointHelp, checkpointOptions, prepareCheckpoint, evaluateExisting, type CheckpointOptions } from './checkpoint';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { computeHeuristicAiInput, computeTeacherAiInput, computeTeacherLabel, type SteerTrace } from '../src/engine/ai';
import { buildObservation, captureWorld, OBS_SIZE, WORLD_SIZE } from '../src/engine/ai/observation';
import {
  encodeNet,
  forwardNet,
  HUMAN_MODELS,
  MOVE_BINS,
  netFromFlat,
  OUT_Q,
  OUT_ULT,
  OUT_W,
  POLICY_HIDDEN,
  POLICY_OUTPUTS,
  policyParameterCount,
  runPolicy,
  type PolicyNet,
  type TrainedWeightsFile,
} from '../src/engine/ai/policyNet';
import { COUNTDOWN_SEC, MATCH_DURATION_SEC, SIMULATION_STEP_SEC } from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import { createEmptyPlayerInput } from '../src/engine/types';
import type { AiDifficulty, GameplayMode, GameState, PlayerInput, Team } from '../src/engine/types';
import { getWarriorDefinition, PLAYABLE_WARRIOR_IDS } from '../src/engine/warriors/registry';

const MODES: readonly GameplayMode[] = ['standard', 'classic'];
const DIFFICULTIES: readonly AiDifficulty[] = ['chill', 'normal', 'sweaty'];
/** As in the simulator: the AI sees a per-match shifted tick from this tick on (fresh rhythm, fresh noise) */
export const NOISE_SHIFT_FROM_TICK = 60;
/** Observations are stored as int16: value * OBS_QUANT (court values stay well inside +-7) */
const OBS_QUANT = 4096;

// =====================================================================================
// Options
// =====================================================================================

interface TrainOptions {
  hidden: number;
  rounds: number;
  games: number;
  epochs: number;
  stride: number;
  checkGames: number;
  threads: number;
  seed: number;
  out: string;
}

export const defaultThreads = () => Math.max(1, Math.min(16, availableParallelism() - 1));

const HELP = `
Trains the AI networks: one per warrior, each copying the scripted AI at perfect execution.
Difficulty is added at play time by a human model that is the same for every warrior.

Usage: npm run train -- [options]

      --hidden <n>        hidden units per network (default ${POLICY_HIDDEN})
  -r, --rounds <n>        data rounds (default 6): round 1 = teacher / scripted AI play,
                          later rounds = the networks play and the teacher corrects them
  -g, --games <n>         games per matchup (mirrors included), per mode, per round (default 3)
  -e, --epochs <n>        training passes over all frames after the last round (default 14)
      --stride <n>        keep 1 in n ordinary frames (button presses are always kept) (default 12)
  -c, --check-games <n>   fidelity check games per matchup and mode (default 10; 0 = skip)
  -s, --seed <n>          same seed = same training (default 1)
  -t, --threads <n>       CPU threads (default: cores - 1, here ${defaultThreads()})
${checkpointHelp}
      --out <file>        where to write the weights (default src/engine/ai/trainedWeights.json)
  -h, --help              this help

Then benchmark the result: npm run sim
`;

export function parseWhole(raw: string | undefined, fallback: number, label: string, min: number): number {
  const value = raw === undefined ? fallback : Number(raw);
  if (!Number.isInteger(value) || value < min) throw new Error(`${label} must be a whole number >= ${min}`);
  return value;
}

function parseOptions(argv: string[]): (TrainOptions & { checkpoint: CheckpointOptions }) | null {
  const { values } = parseArgs({
    args: argv,
    options: {
      ...checkpointFlags,
      hidden: { type: 'string' },
      rounds: { type: 'string', short: 'r' },
      games: { type: 'string', short: 'g' },
      epochs: { type: 'string', short: 'e' },
      stride: { type: 'string' },
      'check-games': { type: 'string', short: 'c' },
      seed: { type: 'string', short: 's' },
      threads: { type: 'string', short: 't' },
      out: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
    strict: true,
  });
  if (values.help) return null;
  return {
    hidden: parseWhole(values.hidden, POLICY_HIDDEN, '--hidden', 4),
    rounds: parseWhole(values.rounds, 6, '--rounds', 1),
    games: parseWhole(values.games, 3, '--games', 1),
    epochs: parseWhole(values.epochs, 14, '--epochs', 1),
    stride: parseWhole(values.stride, 12, '--stride', 1),
    checkGames: parseWhole(values['check-games'], 10, '--check-games', 0),
    seed: parseWhole(values.seed, 1, '--seed', 0),
    threads: parseWhole(values.threads, defaultThreads(), '--threads', 1),
    checkpoint: checkpointOptions(values),
    out: resolve(process.cwd(), values.out ?? 'src/engine/ai/trainedWeights.json'),
  };
}

// =====================================================================================
// Shared helpers
// =====================================================================================

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Who plays a side: the teacher, the scripted AI at a difficulty, or a network (perfect, or with a human model) */
type Actor =
  | { kind: 'teacher' }
  | { kind: 'scripted'; difficulty: AiDifficulty }
  | { kind: 'student'; model: AiDifficulty };

/** Networks as flat parameter vectors (they cross thread boundaries as plain typed arrays) */
export type FlatNets = Record<string, Float32Array>;

/** The hidden size of a flat parameter vector (input and output sizes are fixed) */
export const hiddenOf = (flat: Float32Array) => (flat.length - POLICY_OUTPUTS) / (OBS_SIZE + 1 + POLICY_OUTPUTS);

export function toNets(flat: FlatNets | null): Map<string, PolicyNet> {
  const map = new Map<string, PolicyNet>();
  if (flat) for (const [id, params] of Object.entries(flat)) map.set(id, netFromFlat(params, OBS_SIZE, hiddenOf(params)));
  return map;
}

function actorInput(
  actor: Actor,
  view: Readonly<GameState>,
  team: Team,
  teacher: PlayerInput,
  nets: Map<string, PolicyNet>,
): PlayerInput {
  if (actor.kind === 'teacher') return teacher;
  if (actor.kind === 'scripted') return computeHeuristicAiInput(view, team, SIMULATION_STEP_SEC, actor.difficulty);
  const net = nets.get(view.fighters[team].warriorId);
  if (!net) return teacher;
  return runPolicy(view, team, net, HUMAN_MODELS[actor.model]);
}

/** Steps one match like the game does (idle inputs in the countdown and hitstop); `onTick` picks the inputs */
function playMatch(
  warriors: [string, string],
  mode: GameplayMode,
  noiseShift: number,
  onTick: (view: Readonly<GameState>) => [PlayerInput, PlayerInput],
): Readonly<GameState> {
  const sim = new GameSimulation(warriors);
  sim.reset(warriors, 'countdown', mode);
  const maxSteps = Math.ceil(((COUNTDOWN_SEC + MATCH_DURATION_SEC) / SIMULATION_STEP_SEC) * 4);
  let steps = 0;
  while (sim.getState().status === 'playing') {
    if (++steps > maxSteps) throw new Error(`Match ${warriors.join(' vs ')} (${mode}, noise ${noiseShift}) never ended`);
    const live = sim.getState();
    const inputs: [PlayerInput, PlayerInput] =
      live.hitstopTimer > 0 || live.phase !== 'playing'
        ? [createEmptyPlayerInput(), createEmptyPlayerInput()]
        : onTick(live.tick >= NOISE_SHIFT_FROM_TICK ? { ...live, tick: live.tick + noiseShift } : live);
    sim.stepWithInputs(inputs, SIMULATION_STEP_SEC);
    sim.drainEvents();
  }
  return sim.getState();
}

// =====================================================================================
// Data collection (worker side)
// =====================================================================================

export interface CollectJob {
  /** Repair runs only need labels for the student slot. */
  focus?: Team;
  warriors: [string, string];
  mode: GameplayMode;
  actors: [Actor, Actor];
  noiseShift: number;
}

/** Labeled frames for one warrior */
export interface Samples {
  count: number;
  /** count x OBS_SIZE, value * OBS_QUANT */
  obs: Int16Array;
  /** Where the teacher's stick wants to go (-1..1; the easing there is no network's job: tactics.easeStick) */
  move: Float32Array;
  /** Teacher held E / Q / W (bits 0 / 1 / 2); bit 3 = Classic */
  buttons: Uint8Array;
  /** 1 / chance the frame was kept (frames are thinned unequally, this undoes it in the loss) */
  weight: Float32Array;
  /** The match the frame comes from (its noise shift): the metrics hold whole matches out (HOLDOUT_EVERY) */
  match: Uint32Array;
}

export class SampleBuilder {
  count = 0;
  obs = new Int16Array(4096 * OBS_SIZE);
  move = new Float32Array(4096);
  buttons = new Uint8Array(4096);
  weight = new Float32Array(4096);
  match = new Uint32Array(4096);

  push(obs: Float32Array, move: number, buttons: number, weight: number, match: number): void {
    if (this.count === this.move.length) {
      const size = this.move.length * 2;
      const obs16 = new Int16Array(size * OBS_SIZE);
      obs16.set(this.obs);
      this.obs = obs16;
      const move = new Float32Array(size);
      move.set(this.move);
      this.move = move;
      const btn = new Uint8Array(size);
      btn.set(this.buttons);
      this.buttons = btn;
      const wt = new Float32Array(size);
      wt.set(this.weight);
      this.weight = wt;
      const from = new Uint32Array(size);
      from.set(this.match);
      this.match = from;
    }
    const base = this.count * OBS_SIZE;
    for (let j = 0; j < OBS_SIZE; j++) {
      const v = obs[j];
      this.obs[base + j] = Math.round((v > 7.99 ? 7.99 : v < -7.99 ? -7.99 : v) * OBS_QUANT);
    }
    this.move[this.count] = move;
    this.buttons[this.count] = buttons;
    this.weight[this.count] = weight;
    this.match[this.count] = match;
    this.count += 1;
  }

  finish(): Samples {
    return {
      count: this.count,
      obs: this.obs.slice(0, this.count * OBS_SIZE),
      move: this.move.slice(0, this.count),
      buttons: this.buttons.slice(0, this.count),
      weight: this.weight.slice(0, this.count),
      match: this.match.slice(0, this.count),
    };
  }
}

/** Chance a frame is kept while the teacher holds a button down (presses and releases are always kept) */
export const HELD_KEEP = 0.25;
/**
 * Extra weight on the frame where the teacher starts pressing a button. A press often opens
 * a window only a few frames wide (a combo follow-up, the first frame a skill lines up), and a
 * network that averages around it presses late. Same for every warrior and button.
 */
export const ONSET_WEIGHT = 4;

function collect(jobs: CollectJob[], flatNets: FlatNets | null, stride: number): Record<string, Samples> {
  const nets = toNets(flatNets);
  const builders = new Map<string, SampleBuilder>();
  const world = new Float32Array(WORLD_SIZE);
  const obs = new Float32Array(OBS_SIZE);
  const trace: SteerTrace = { want: 0 };
  for (const job of jobs) {
    const classic = job.mode === 'classic';
    const rng = mulberry32(job.noiseShift ^ 0x5bd1e995);
    const lastButtons = [0, 0];
    playMatch(job.warriors, job.mode, job.noiseShift, (view) => {
      const out: PlayerInput[] = [];
      for (const team of [0, 1] as Team[]) {
        const teacher = computeTeacherLabel(view, team, trace);
        const buttons = (teacher.ult ? 1 : 0) | (classic && teacher.q ? 2 : 0) | (classic && teacher.w ? 4 : 0);
        const changed = buttons !== lastButtons[team];
        const onset = (buttons & ~lastButtons[team]) !== 0;
        lastButtons[team] = buttons;
        const keep = changed ? 1 : buttons !== 0 ? HELD_KEEP : 1 / stride;
        const me = view.fighters[team];
        if ((job.focus === undefined || job.focus === team) && !me.demzoGulpingSunray && (keep >= 1 || rng() < keep)) {
          captureWorld(view, team, null, world);
          buildObservation(view, team, world, obs);
          let builder = builders.get(me.warriorId);
          if (!builder) builders.set(me.warriorId, (builder = new SampleBuilder()));
          builder.push(obs, trace.want, buttons | (classic ? 8 : 0), (onset ? ONSET_WEIGHT : 1) / keep, job.noiseShift);
        }
        out.push(actorInput(job.actors[team], view, team, teacher, nets));
      }
      return [out[0], out[1]];
    });
  }
  const result: Record<string, Samples> = {};
  for (const [id, builder] of builders) result[id] = builder.finish();
  return result;
}

// =====================================================================================
// Training (worker side): one warrior's network, Adam on its labeled frames
// =====================================================================================

export interface TrainJob {
  learningRate?: number;
  warriorId: string;
  hidden: number;
  data: Samples;
  init: Float32Array | null;
  epochs: number;
  seed: number;
}

/**
 * One in this many of a warrior's matches is held out of its training, for the metrics below. Always whole
 * matches: neighboring frames are nearly the same, so holding out single frames would test a network on
 * what it trained on. And the same ones in every round (a round's frames come after the earlier ones, so
 * a match keeps its place), because each round goes on from the last one's networks.
 */
const HOLDOUT_EVERY = 20;

/** (NaN where the held-out matches have no such frame: a tiny run) */
export interface TrainMetrics {
  frames: number;
  loss: number;
  /** Held-out frames: the network's stick within one notch of the teacher's */
  stick: number;
  /** Held-out frames where the teacher held E / Q / W: share where the network did too */
  ult: number;
  q: number;
  w: number;
  /** Held-out frames where the teacher held nothing: share where the network held nothing */
  idle: number;
}

function initialParams(seed: number, hidden: number): Float32Array {
  const rng = mulberry32(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());
  const flat = new Float32Array(policyParameterCount(OBS_SIZE, hidden));
  const net = netFromFlat(flat, OBS_SIZE, hidden);
  const s1 = Math.sqrt(2 / (OBS_SIZE + hidden));
  const s2 = Math.sqrt(2 / (hidden + POLICY_OUTPUTS)) * 0.5;
  for (let i = 0; i < net.w1.length; i++) net.w1[i] = gauss() * s1;
  for (let i = 0; i < net.w2.length; i++) net.w2[i] = gauss() * s2;
  return flat;
}

/** Soft target over the stick notches: a stick value between two notches is split between them */
function stickTarget(v: number, out: Float32Array): void {
  out.fill(0);
  const last = MOVE_BINS.length - 1;
  const f = Math.max(0, Math.min(last, ((v + 1) / 2) * last));
  const lo = Math.floor(f);
  const hi = Math.min(last, lo + 1);
  out[lo] += 1 - (f - lo);
  out[hi] += f - lo;
}

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

export function train(job: TrainJob): { flat: Float32Array; metrics: TrainMetrics } {
  const { data } = job;
  const rng = mulberry32(job.seed);
  const H = job.hidden;
  const flat = job.init ? new Float32Array(job.init) : initialParams(job.seed, H);
  const net = netFromFlat(flat, OBS_SIZE, H);
  const grads = new Float32Array(flat.length);
  const g = netFromFlat(grads, OBS_SIZE, H);
  const m = new Float32Array(flat.length);
  const v = new Float32Array(flat.length);
  const x = new Float32Array(OBS_SIZE);
  const hidden = new Float32Array(H);
  const logits = new Float32Array(POLICY_OUTPUTS);
  const dLogits = new Float32Array(POLICY_OUTPUTS);
  const dHidden = new Float32Array(H);
  const target = new Float32Array(MOVE_BINS.length);
  const load = (i: number) => {
    const base = i * OBS_SIZE;
    for (let j = 0; j < OBS_SIZE; j++) x[j] = data.obs[base + j] / OBS_QUANT;
  };
  const bins = MOVE_BINS.length;

  const order: number[] = [];
  const holdout: number[] = [];
  let match = 0;
  for (let i = 0; i < data.count; i++) {
    if (i > 0 && data.match[i] !== data.match[i - 1]) match += 1;
    (match % HOLDOUT_EVERY === HOLDOUT_EVERY / 2 ? holdout : order).push(i);
  }
  const shuffle = () => {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  };

  const batch = 256;
  const beta1 = 0.9;
  const beta2 = 0.999;
  let step = 0;
  let lastLoss = 0;
  for (let epoch = 0; epoch < job.epochs; epoch++) {
    shuffle();
    // Cosine decay from 2e-3 to 2e-4
    const lr = (job.learningRate ?? 2e-3) * (0.1 + 0.9 * 0.5 * (1 + Math.cos((Math.PI * epoch) / job.epochs)));
    let epochLoss = 0;
    let epochWeight = 0;
    for (let start = 0; start < order.length; start += batch) {
      const end = Math.min(order.length, start + batch);
      grads.fill(0);
      let batchWeight = 0;
      for (let b = start; b < end; b++) {
        const idx = order[b];
        load(idx);
        const w = data.weight[idx];
        const buttons = data.buttons[idx];
        forwardNet(net, x, logits, hidden);
        dLogits.fill(0);
        // Stick: softmax cross-entropy against the soft target
        stickTarget(data.move[idx], target);
        let max = -Infinity;
        for (let k = 0; k < bins; k++) max = Math.max(max, logits[k]);
        let sum = 0;
        for (let k = 0; k < bins; k++) sum += Math.exp(logits[k] - max);
        for (let k = 0; k < bins; k++) {
          const p = Math.exp(logits[k] - max) / sum;
          dLogits[k] = w * (p - target[k]);
          if (target[k] > 0) epochLoss -= w * target[k] * Math.log(Math.max(1e-9, p));
        }
        // Buttons: sigmoid cross-entropy (Q and W only exist in Classic)
        const bce = (out: number, y: number) => {
          const p = sigmoid(logits[out]);
          dLogits[out] = w * (p - y);
          epochLoss -= w * Math.log(Math.max(1e-9, y ? p : 1 - p));
        };
        bce(OUT_ULT, buttons & 1);
        if (buttons & 8) {
          bce(OUT_Q, (buttons >> 1) & 1);
          bce(OUT_W, (buttons >> 2) & 1);
        }
        batchWeight += w;
        // Backprop
        dHidden.fill(0);
        for (let k = 0; k < POLICY_OUTPUTS; k++) {
          const d = dLogits[k];
          if (d === 0) continue;
          g.b2[k] += d;
          const row = k * H;
          for (let h = 0; h < H; h++) {
            g.w2[row + h] += d * hidden[h];
            dHidden[h] += net.w2[row + h] * d;
          }
        }
        for (let h = 0; h < H; h++) {
          const du = dHidden[h] * (1 - hidden[h] * hidden[h]);
          if (du === 0) continue;
          g.b1[h] += du;
          const row = h * OBS_SIZE;
          for (let j = 0; j < OBS_SIZE; j++) {
            const xj = x[j];
            if (xj !== 0) g.w1[row + j] += du * xj;
          }
        }
      }
      epochWeight += batchWeight;
      // Adam step on the weighted mean gradient (clipped), light L2
      step += 1;
      const inv = 1 / Math.max(1e-9, batchWeight);
      let norm = 0;
      for (let p = 0; p < grads.length; p++) {
        grads[p] *= inv;
        norm += grads[p] * grads[p];
      }
      norm = Math.sqrt(norm);
      const clip = norm > 5 ? 5 / norm : 1;
      const c1 = 1 - beta1 ** step;
      const c2 = 1 - beta2 ** step;
      for (let p = 0; p < flat.length; p++) {
        const gp = grads[p] * clip + 1e-5 * flat[p];
        m[p] = beta1 * m[p] + (1 - beta1) * gp;
        v[p] = beta2 * v[p] + (1 - beta2) * gp * gp;
        flat[p] -= (lr * (m[p] / c1)) / (Math.sqrt(v[p] / c2) + 1e-8);
      }
    }
    lastLoss = epochLoss / Math.max(1e-9, epochWeight);
  }

  // Held-out metrics
  let stickOk = 0;
  let stickAll = 0;
  const held = [0, 0, 0];
  const heldOk = [0, 0, 0];
  let idle = 0;
  let idleOk = 0;
  for (const idx of holdout) {
    const w = data.weight[idx];
    const buttons = data.buttons[idx];
    load(idx);
    forwardNet(net, x, logits, hidden);
    let best = 0;
    for (let k = 1; k < bins; k++) if (logits[k] > logits[best]) best = k;
    const want = ((data.move[idx] + 1) / 2) * (bins - 1);
    if (Math.abs(best - want) <= 1) stickOk += w;
    stickAll += w;
    const outs = buttons & 8 ? [OUT_ULT, OUT_Q, OUT_W] : [OUT_ULT];
    outs.forEach((out, b) => {
      if ((buttons >> b) & 1) {
        held[b] += 1;
        if (logits[out] > 0) heldOk[b] += 1;
      }
    });
    if ((buttons & 7) === 0) {
      idle += 1;
      if (outs.every((out) => logits[out] <= 0)) idleOk += 1;
    }
  }
  return {
    flat,
    metrics: {
      frames: data.count,
      loss: lastLoss,
      stick: stickAll ? stickOk / stickAll : NaN,
      ult: held[0] ? heldOk[0] / held[0] : NaN,
      q: held[1] ? heldOk[1] / held[1] : NaN,
      w: held[2] ? heldOk[2] / held[2] : NaN,
      idle: idle ? idleOk / idle : NaN,
    },
  };
}

// =====================================================================================
// Fidelity check (worker side)
// =====================================================================================

export interface CheckJob {
  warriors: [string, string];
  mode: GameplayMode;
  /** The side whose warrior is being checked */
  focus: Team;
  /** true: that side is played by its network (perfect perception), false: by the teacher */
  student: boolean;
  noiseShift: number;
}

/** Shared by training and repair so a reported deficit can be reproduced. */
export function fidelityJobs(warriors: readonly string[], seed: number, games: number, includeTeacher = true): CheckJob[] {
  const jobs: CheckJob[] = [];
  for (const mode of MODES) {
    for (const a of warriors) {
      for (const b of PLAYABLE_WARRIOR_IDS) {
        if (a === b) continue;
        for (let game = 0; game < games; game++) {
          const noiseShift = 1 + (hashString(`${seed}|check|${mode}|${a}|${b}|${game}`) % 1_000_000);
          const focus: Team = game % 2 === 0 ? 0 : 1;
          const pair: [string, string] = focus === 0 ? [a, b] : [b, a];
          if (includeTeacher) jobs.push({ warriors: pair, mode, focus, student: false, noiseShift });
          jobs.push({ warriors: pair, mode, focus, student: true, noiseShift });
        }
      }
    }
  }
  return jobs;
}

interface CheckResult {
  warriorId: string;
  mode: GameplayMode;
  student: boolean;
  /** 1 win, 0.5 draw, 0 loss, for the focus side */
  score: number;
}

function check(jobs: CheckJob[], flatNets: FlatNets): CheckResult[] {
  const nets = toNets(flatNets);
  return jobs.map((job) => {
    const end = playMatch(job.warriors, job.mode, job.noiseShift, (view) => {
      const out: PlayerInput[] = [];
      for (const team of [0, 1] as Team[]) {
        const net = job.student && team === job.focus ? nets.get(view.fighters[team].warriorId) : undefined;
        out.push(net ? runPolicy(view, team, net, null) : computeTeacherAiInput(view, team));
      }
      return [out[0], out[1]];
    });
    const winner = end.winner;
    return {
      warriorId: job.warriors[job.focus],
      mode: job.mode,
      student: job.student,
      score: winner === job.focus ? 1 : winner === 0 || winner === 1 ? 0 : 0.5,
    };
  });
}

// =====================================================================================
// Worker threads
// =====================================================================================

type Task =
  | { kind: 'collect'; jobs: CollectJob[]; nets: FlatNets | null; stride: number }
  | { kind: 'train'; job: TrainJob }
  | { kind: 'check'; jobs: CheckJob[]; nets: FlatNets };

type TaskResult =
  | { kind: 'collect'; samples: Record<string, Samples> }
  | { kind: 'train'; warriorId: string; flat: Float32Array; metrics: TrainMetrics }
  | { kind: 'check'; results: CheckResult[] };

export function samplesBuffers(s: Samples): ArrayBuffer[] {
  return [s.obs.buffer, s.move.buffer, s.buttons.buffer, s.weight.buffer, s.match.buffer] as ArrayBuffer[];
}

function runTask(task: Task): TaskResult {
  if (task.kind === 'collect') return { kind: 'collect', samples: collect(task.jobs, task.nets, task.stride) };
  if (task.kind === 'train') {
    const { flat, metrics } = train(task.job);
    return { kind: 'train', warriorId: task.job.warriorId, flat, metrics };
  }
  return { kind: 'check', results: check(task.jobs, task.nets) };
}

/** Big buffers move between threads instead of being copied */
function resultTransfer(result: TaskResult): ArrayBuffer[] {
  if (result.kind === 'train') return [result.flat.buffer as ArrayBuffer];
  if (result.kind === 'collect') return Object.values(result.samples).flatMap(samplesBuffers);
  return [];
}

function taskTransfer(task: Task): ArrayBuffer[] {
  return task.kind === 'train' ? samplesBuffers(task.job.data) : [];
}

if (!isMainThread && (workerData as { trainAiWorker?: boolean } | null)?.trainAiWorker && parentPort) {
  const port = parentPort;
  port.on('message', (task: Task) => {
    const result = runTask(task);
    port.postMessage(result, resultTransfer(result));
  });
}

export class Pool {
  private readonly workers: Worker[] = [];

  constructor(threads: number) {
    for (let i = 0; i < threads; i++) {
      this.workers.push(new Worker(new URL(import.meta.url), { workerData: { trainAiWorker: true } }));
    }
  }

  /** Runs every task over the threads; results come back in task order */
  run(tasks: Task[], onDone?: (done: number, total: number) => void): Promise<TaskResult[]> {
    return new Promise((resolveAll, rejectAll) => {
      const results = new Array<TaskResult>(tasks.length);
      let next = 0;
      let done = 0;
      let failed = false;
      if (tasks.length === 0) {
        resolveAll(results);
        return;
      }
      const feed = (worker: Worker) => {
        if (failed || next >= tasks.length) return;
        const slot = next++;
        const onError = (err: Error) => {
          failed = true;
          rejectAll(err);
        };
        worker.once('error', onError);
        worker.once('message', (result: TaskResult) => {
          worker.off('error', onError);
          results[slot] = result;
          done += 1;
          onDone?.(done, tasks.length);
          if (done === tasks.length) resolveAll(results);
          else feed(worker);
        });
        worker.postMessage(tasks[slot], taskTransfer(tasks[slot]));
      };
      for (const worker of this.workers) feed(worker);
    });
  }

  async close(): Promise<void> {
    await Promise.all(this.workers.map((w) => w.terminate()));
  }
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
const visibleLength =(text: string) => text.replace(/\x1b\[[0-9;]*m/g, '').length;

/** Who plays a side of a round's match: round 1 = teacher / scripted AI, later = mostly the networks */
function pickActor(round: number, rng: () => number): Actor {
  const r = rng();
  const scripted = (): Actor => ({ kind: 'scripted', difficulty: DIFFICULTIES[Math.floor(rng() * DIFFICULTIES.length)] });
  if (round === 0) return r < 0.4 ? { kind: 'teacher' } : scripted();
  if (r < 0.15) return { kind: 'teacher' };
  if (r < 0.25) return scripted();
  // Perfect play twice as often: it is what the networks must copy most closely
  const models: readonly AiDifficulty[] = ['perfect', 'perfect', 'sweaty', 'normal', 'chill'];
  return { kind: 'student', model: models[Math.floor(rng() * models.length)] };
}

function roundJobs(round: number, options: TrainOptions): CollectJob[] {
  const jobs: CollectJob[] = [];
  for (const mode of MODES) {
    // Keep the full ordered product: a === b is the mirror-match training case (Cat vs Cat, etc.).
    for (const a of PLAYABLE_WARRIOR_IDS) {
      for (const b of PLAYABLE_WARRIOR_IDS) {
        for (let game = 0; game < options.games; game++) {
          const rng = mulberry32(hashString(`${options.seed}|train|${round}|${mode}|${a}|${b}|${game}`));
          const noiseShift = 1 + Math.floor(rng() * 1_000_000);
          jobs.push({ warriors: [a, b], mode, actors: [pickActor(round, rng), pickActor(round, rng)], noiseShift });
        }
      }
    }
  }
  return jobs;
}

export function mergeSamples(parts: readonly Samples[]): Samples {
  const count = parts.reduce((n, p) => n + p.count, 0);
  const out: Samples = {
    count,
    obs: new Int16Array(count * OBS_SIZE),
    move: new Float32Array(count),
    buttons: new Uint8Array(count),
    weight: new Float32Array(count),
    match: new Uint32Array(count),
  };
  let at = 0;
  for (const p of parts) {
    out.obs.set(p.obs, at * OBS_SIZE);
    out.move.set(p.move, at);
    out.buttons.set(p.buttons, at);
    out.weight.set(p.weight, at);
    out.match.set(p.match, at);
    at += p.count;
  }
  return out;
}

/** Splits jobs into chunks (a few per thread, so fast threads pick up the slack) */
export function chunked<T>(jobs: T[], threads: number): T[][] {
  const size = Math.max(1, Math.ceil(jobs.length / (threads * 4)));
  const chunks: T[][] = [];
  for (let i = 0; i < jobs.length; i += size) chunks.push(jobs.slice(i, i + size));
  return chunks;
}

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

const seconds = (since: number) => `${((performance.now() - since) / 1000).toFixed(1)}s`;

/** The networks' average STICK, for a round's line */
export function averageStick(metrics: ReadonlyMap<string, TrainMetrics>): string {
  const sticks = [...metrics.values()].map((mt) => mt.stick).filter((v) => !Number.isNaN(v));
  if (sticks.length === 0) return '-';
  return `${((100 * sticks.reduce((n, v) => n + v, 0)) / sticks.length).toFixed(1)}%`;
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
  const select = opts.checkpoint.best ? prepareCheckpoint(opts, false, PLAYABLE_WARRIOR_IDS) : null;
  if (select && opts.checkpoint.candidate) return evaluateExisting(select, opts.checkpoint.candidate);
  const warriors = [...PLAYABLE_WARRIOR_IDS];

  console.log();
  console.log(bold(cyan('  DODGEBALL WARRIORS · AI TRAINER')));
  console.log(
    `  ${warriors.length} networks, one per warrior: ${OBS_SIZE} inputs → ${opts.hidden} → ${POLICY_OUTPUTS} ` +
      dim(`(${policyParameterCount(OBS_SIZE, opts.hidden).toLocaleString('en-US')} parameters each)`),
  );
  console.log(
    dim(
      `  Teacher: the scripted AI at perfect execution · ${opts.rounds} rounds × ${opts.games} games per matchup per mode · ` +
        `${opts.epochs} epochs · seed ${opts.seed} · ${opts.threads} threads`,
    ),
  );
  console.log();

  let candidate: TrainedWeightsFile;
  const pool = new Pool(opts.threads);
  const started = performance.now();
  try {
    const data = new Map<string, Samples[]>(warriors.map((id) => [id, []]));
    let flatNets: FlatNets | null = null;
    let metrics = new Map<string, TrainMetrics>();

    for (let round = 0; round < opts.rounds; round++) {
      const roundStart = performance.now();
      const lastRound = round === opts.rounds - 1;

      const jobs = roundJobs(round, opts);
      const collectTasks: Task[] = chunked(jobs, opts.threads).map((chunk) => ({
        kind: 'collect',
        jobs: chunk,
        nets: flatNets,
        stride: opts.stride,
      }));
      const collected = await pool.run(collectTasks, progress(`round ${round + 1}: playing ${jobs.length} matches`));
      for (const r of collected) {
        if (r.kind !== 'collect') continue;
        for (const [id, s] of Object.entries(r.samples)) data.get(id)?.push(s);
      }

      // Every warrior's network trains on all of its frames so far (one thread each)
      const epochs = lastRound ? opts.epochs : Math.max(3, Math.round(opts.epochs / 2));
      const trainTasks: Task[] = warriors.map((id) => ({
        kind: 'train',
        job: {
          warriorId: id,
          hidden: opts.hidden,
          data: mergeSamples(data.get(id) ?? []),
          init: flatNets?.[id] ? new Float32Array(flatNets[id]) : null,
          epochs,
          seed: hashString(`${opts.seed}|net|${round}|${id}`),
        },
      }));
      const trained = await pool.run(trainTasks, progress(`round ${round + 1}: training ${warriors.length} networks`));
      const nextNets: FlatNets = {};
      metrics = new Map();
      for (const r of trained) {
        if (r.kind !== 'train') continue;
        nextNets[r.warriorId] = r.flat;
        metrics.set(r.warriorId, r.metrics);
      }
      flatNets = nextNets;

      const frames = [...metrics.values()].reduce((n, mt) => n + mt.frames, 0);
      console.log(
        `  Round ${round + 1}/${opts.rounds}  ${jobs.length} matches · ${frames.toLocaleString('en-US')} frames so far · ` +
          `stick ${averageStick(metrics)} like the teacher ${dim(`(${seconds(roundStart)})`)}`,
      );
    }
    if (!flatNets) throw new Error('No networks were trained');
    const finalNets: FlatNets = flatNets;

    const file: TrainedWeightsFile = {
      version: 2,
      trainedAt: new Date().toISOString(),
      teacher: 'scripted AI at perfect execution (computeTeacherAiInput)',
      inputSize: OBS_SIZE,
      hidden: opts.hidden,
      outputs: POLICY_OUTPUTS,
      steer: 'want',
      warriors: Object.fromEntries(warriors.map((id) => [id, encodeNet(finalNets[id])])),
    };
    if (!select) {
      writeFileSync(opts.out, `${JSON.stringify(file, null, 2)}\n`, 'utf8');
      console.log(`  ${green('✓')} Saved ${bold(opts.out)}`);
    }

    // Fidelity check: each network against the teacher, in the teacher's own games
    const fidelity = new Map<string, { teacher: number; student: number; games: number }>();
    if (opts.checkGames > 0) {
      const checkStart = performance.now();
      const jobs = fidelityJobs(warriors, opts.seed, opts.checkGames);
      const checkTasks: Task[] = chunked(jobs, opts.threads).map((chunk) => ({ kind: 'check', jobs: chunk, nets: finalNets }));
      const results = await pool.run(checkTasks, progress(`fidelity check: ${jobs.length} matches`));
      for (const r of results) {
        if (r.kind !== 'check') continue;
        for (const c of r.results) {
          const key = `${c.warriorId}|${c.mode}`;
          const f = fidelity.get(key) ?? { teacher: 0, student: 0, games: 0 };
          if (c.student) f.student += c.score;
          else {
            f.teacher += c.score;
            f.games += 1;
          }
          fidelity.set(key, f);
        }
      }
      console.log(`  ${green('✓')} Fidelity check: ${jobs.length} matches ${dim(`(${seconds(checkStart)})`)}`);
    }

    // Report
    const pct = (value: number) => (Number.isNaN(value) ? '-' : `${Math.round(value * 100)}%`);
    const fid = (id: string, mode: GameplayMode) => {
      const f = fidelity.get(`${id}|${mode}`);
      if (!f || f.games === 0) return '-';
      const t = f.teacher / f.games;
      const s = f.student / f.games;
      const text = `${pct(t)} → ${pct(s)}`;
      const gap = Math.abs(s - t);
      return gap <= 0.1 ? text : gap <= 0.2 ? yellow(text) : red(text);
    };
    const head = ['WARRIOR', 'FRAMES', 'STICK', 'E', 'Q', 'W', 'IDLE', 'AUTO', 'CLASSIC'];
    const rows = warriors.map((id) => {
      const mt = metrics.get(id);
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
      ];
    });
    const widths = head.map((h, c) => Math.max(h.length, ...rows.map((r) => visibleLength(r[c]))));
    const line = (cells: string[]) =>
      cells
        .map((cell, c) => {
          const pad = ' '.repeat(widths[c] - visibleLength(cell));
          return c === 0 ? cell + pad : pad + cell;
        })
        .join('   ');
    console.log();
    console.log(`  ${bold('HOW CLOSELY EACH NETWORK COPIES THE TEACHER')}`);
    console.log('  ' + bold(line(head)));
    for (const r of rows) console.log('  ' + line(r));
    console.log(
      dim(
        '  STICK / E / Q / W / IDLE: frames where the network moves within one notch of the teacher, holds the same\n' +
          '  button, or holds nothing when the teacher holds nothing, in the 1 in 20 matches it never trained on.\n' +
          '  AUTO / CLASSIC: win rate against the teacher, as the teacher → as the network (same games). Close = copied\n' +
          '  well; ' +
          `${yellow('yellow')} > 10 points off, ${red('red')} > 20.`,
      ),
    );
    console.log(dim(`  Done in ${seconds(started)}. Benchmark it: npm run sim`));
    console.log();
    candidate = file;
  } finally {
    await pool.close();
  }
  if (select) await select(candidate);
  return 0;
}
