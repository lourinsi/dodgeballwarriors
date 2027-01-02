/**
 * The trained AI: one small neural network per warrior, plus a human model that is the same
 * for every warrior. Pure TypeScript, no DOM / Node.
 *
 * - **Networks** (`trainedWeights.json`, written by `npm run train`): each warrior's network
 *   learned to copy the scripted AI at perfect execution (`computeTeacherAiInput` in ai.ts)
 *   for that warrior. Same size, same data budget for every warrior. Input: the observation
 *   from observation.ts. Output: 5 stick positions + hold-or-not for E, Q and W.
 * - **Human model** (`HUMAN_MODELS`): what makes a difficulty easier. Applied the same way to
 *   every warrior and every skill, so no kit gets its own handicap: the world is seen late
 *   (reaction time) and misread a little, ready skills get hesitated on, and the stick is less
 *   precise. Every difficulty moves at full speed and never presses a skill at random. One
 *   exception, by design: Skelly Belly's Bone Wall and Requiem are a plan, not a reaction, and
 *   are never hesitated on (see skellyPlannedPress); his Requiem also goes off on that plan, read
 *   off the live state, the same at every difficulty (skellyRequiemUlt).
 */
import {
  createEmptyPlayerInput,
  type AiDifficulty,
  type GameState,
  type PlayerInput,
  type Projectile,
  type Team,
} from '../types';
import { SIMULATION_STEP_SEC } from '../constants';
import { aiCourtOf } from '../court';
import { PLAYABLE_WARRIOR_IDS } from '../warriors/registry';
import {
  buildObservation,
  captureWorld,
  OBS_SIZE,
  WORLD_SIZE,
  type ObservationReads,
  type Perception,
} from './observation';
import { currentMoveSpeed } from '../movement';
import {
  abilityLockTime,
  approachingPlantedSword,
  blockerCoversSunray,
  easeStick,
  eyeballFollowed,
  findActiveBlockerEntity,
  findActiveCancelerThreat,
  huntersOut,
  loadoutOf,
  ownBoneWall,
  plantedSwordExitDir,
  plantedSwordReach,
  playTimeLeft,
  requiemArmyAt,
  requiemWorthKeeping,
  requiemWorthStarting,
  revivableSkulls,
  soonestSkullExpiry,
  STEALTH_SENSE,
  SWORD_LANE_PAD,
  tentacleWallDecision,
  type StealthSense,
} from './tactics';
import { beamGulper } from './tactics';
import { fighterSunrayBeam, sunrayHitsBody } from '../warriors/sunray';

// =====================================================================================
// Network
// =====================================================================================

/** Stick positions the network picks from (moveX) */
export const MOVE_BINS: readonly number[] = [-1, -0.5, 0, 0.5, 1];
/** Logits: one per stick position, then E (ult), Q and W (held or not) */
export const POLICY_OUTPUTS = MOVE_BINS.length + 3;
export const OUT_ULT = MOVE_BINS.length;
export const OUT_Q = OUT_ULT + 1;
export const OUT_W = OUT_ULT + 2;
export const POLICY_HIDDEN = 64;

export interface PolicyNet {
  readonly inputSize: number;
  readonly hidden: number;
  readonly outputs: number;
  /** [hidden x inputSize], row-major */
  readonly w1: Float32Array;
  readonly b1: Float32Array;
  /** [outputs x hidden], row-major */
  readonly w2: Float32Array;
  readonly b2: Float32Array;
  /**
   * Its stick is where it wants to go, eased there as the teacher's is (tactics.easeStick). False: an
   * older network, which learned the eased stick itself and is played as it is
   */
  readonly steersByWant: boolean;
}

export function policyParameterCount(inputSize = OBS_SIZE, hidden = POLICY_HIDDEN, outputs = POLICY_OUTPUTS): number {
  return hidden * inputSize + hidden + outputs * hidden + outputs;
}

/** Views a flat parameter vector (w1, b1, w2, b2) as a network (no copy) */
export function netFromFlat(
  flat: Float32Array,
  inputSize = OBS_SIZE,
  hidden = POLICY_HIDDEN,
  outputs = POLICY_OUTPUTS,
  steersByWant = true,
): PolicyNet {
  if (flat.length !== policyParameterCount(inputSize, hidden, outputs)) {
    throw new Error(`Expected ${policyParameterCount(inputSize, hidden, outputs)} parameters, got ${flat.length}`);
  }
  let o = 0;
  const take = (n: number) => flat.subarray(o, (o += n));
  return { inputSize, hidden, outputs, w1: take(hidden * inputSize), b1: take(hidden), w2: take(outputs * hidden), b2: take(outputs), steersByWant };
}

/** Forward pass: inputSize -> hidden (tanh) -> logits. Fills `hiddenOut` too (for training). */
export function forwardNet(net: PolicyNet, obs: Float32Array, logits: Float32Array, hiddenOut: Float32Array): Float32Array {
  const { inputSize, hidden, outputs, w1, b1, w2, b2 } = net;
  for (let h = 0; h < hidden; h++) {
    let sum = b1[h];
    const row = h * inputSize;
    for (let j = 0; j < inputSize; j++) sum += w1[row + j] * obs[j];
    hiddenOut[h] = Math.tanh(sum);
  }
  for (let k = 0; k < outputs; k++) {
    let sum = b2[k];
    const row = k * hidden;
    for (let h = 0; h < hidden; h++) sum += w2[row + h] * hiddenOut[h];
    logits[k] = sum;
  }
  return logits;
}

// =====================================================================================
// Weights file (version 2: one network per warrior, float16 as base64)
// =====================================================================================

export interface TrainedWeightsFile {
  version: 2;
  trainedAt: string | null;
  /** What the networks copied */
  teacher: string;
  inputSize: number;
  hidden: number;
  outputs: number;
  /** 'want': the networks' stick is where they want to go (PolicyNet.steersByWant); unset in older files */
  steer?: 'want';
  /** warriorId -> base64 of the flat float16 parameters (little-endian) */
  warriors: Record<string, string>;
}

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);

function toHalf(value: number): number {
  f32[0] = value;
  const x = u32[0];
  const sign = (x >>> 16) & 0x8000;
  const exp = ((x >>> 23) & 0xff) - 127 + 15;
  const mant = x & 0x7fffff;
  if (exp <= 0) {
    if (exp < -10) return sign;
    const m = (mant | 0x800000) >>> (1 - exp);
    return sign | ((m + 0x1000) >>> 13);
  }
  if (exp >= 31) return sign | 0x7bff; // clamp to the largest finite half
  const half = sign | (exp << 10) | (mant >>> 13);
  return (mant & 0x1000) !== 0 ? half + 1 : half; // round half up (carries into the exponent fine)
}

function fromHalf(h: number): number {
  const sign = h & 0x8000 ? -1 : 1;
  const exp = (h >>> 10) & 0x1f;
  const mant = h & 0x3ff;
  if (exp === 0) return sign * mant * 2 ** -24;
  if (exp === 31) return sign * 65504;
  return sign * (1 + mant / 1024) * 2 ** (exp - 15);
}

export function encodeNet(flat: Float32Array): string {
  const bytes = new Uint8Array(flat.length * 2);
  for (let i = 0; i < flat.length; i++) {
    const h = toHalf(flat[i]);
    bytes[i * 2] = h & 0xff;
    bytes[i * 2 + 1] = h >>> 8;
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function decodeNet(
  base64: string,
  inputSize: number,
  hidden: number,
  outputs: number,
  steersByWant = true,
): PolicyNet | null {
  const bin = atob(base64);
  const count = policyParameterCount(inputSize, hidden, outputs);
  if (bin.length !== count * 2) return null;
  const flat = new Float32Array(count);
  for (let i = 0; i < count; i++) flat[i] = fromHalf(bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8));
  return netFromFlat(flat, inputSize, hidden, outputs, steersByWant);
}

let bundledWeights: unknown = null;
let weightsOverride: TrainedWeightsFile | null = null;
let weightsLoading: Promise<void> | null = null;
let loadedNets: Map<string, PolicyNet> | null = null;
/** The stale-weights notes are printed once per run */
let warnedStale = false;
let warnedMissing = false;
/**
 * The 2v2 networks (trainedWeights2v2.json, `npm run train:2v2`): a warrior's network for a 2v2 view,
 * trained on 2v2 matches from its 1v1 network. A warrior without one plays its 1v1 network in a 2v2
 * too; a 1v1 never reads them.
 */
let bundledTeamWeights: unknown = null;
let teamWeightsOverride: TrainedWeightsFile | null = null;
let loadedTeamNets: Map<string, PolicyNet> | null = null;
let warnedTeamStale = false;

/**
 * Loads trainedWeights.json. It is its own chunk (a few hundred KB), so it does not weigh on
 * the first page load: the game starts this at launch, long before a match. Until it is in,
 * the scripted AI plays. Scripts await it before their first match.
 */
export function loadTrainedWeights(): Promise<void> {
  weightsLoading ??= Promise.all([
    import('./trainedWeights.json').then(
      (mod) => {
        bundledWeights = mod.default;
        loadedNets = null;
      },
      () => {
        // No usable file: the scripted AI keeps playing
      },
    ),
    // ...and the 2v2 networks, their own chunk (empty until `npm run train:2v2`: every warrior then plays its 1v1 network)
    import('./trainedWeights2v2.json').then(
      (mod) => {
        bundledTeamWeights = mod.default;
        loadedTeamNets = null;
      },
      () => {},
    ),
  ]).then(() => undefined);
  return weightsLoading;
}

/** Skips the stale-weights notes (worker threads of the headless scripts: the main thread prints them) */
export function quietTrainedWeightsNotes(): void {
  warnedStale = true;
  warnedMissing = true;
  warnedTeamStale = true;
}

/** Swaps the weights in use (benchmarks, experiments); null = back to trainedWeights.json */
export function setTrainedWeights(source: TrainedWeightsFile | null): void {
  weightsOverride = source;
  loadedNets = null;
}

/** Swaps the 2v2 networks in use (the 2v2 trainer, tests); null = back to trainedWeights2v2.json */
export function setTrainedTeamWeights(source: TrainedWeightsFile | null): void {
  teamWeightsOverride = source;
  loadedTeamNets = null;
}

function nets(): Map<string, PolicyNet> {
  if (loadedNets) return loadedNets;
  loadedNets = new Map();
  const file = (weightsOverride ?? bundledWeights) as Partial<TrainedWeightsFile> | null;
  // An older file (or one for a different observation) is ignored: the scripted AI plays then
  if (!file || file.version !== 2 || file.inputSize !== OBS_SIZE || file.outputs !== POLICY_OUTPUTS || !file.warriors) {
    if (file && !warnedStale) {
      warnedStale = true;
      console.warn(
        `[AI] trainedWeights.json was trained for a different observation (input size ${String(file.inputSize)}, ` +
          `this build needs ${OBS_SIZE}: the roster or the AI's inputs changed since). The scripted AI plays every ` +
          'warrior until the networks are retrained: npm run train (scripts/train-ai.ts).',
      );
    }
    return loadedNets;
  }
  for (const [id, blob] of Object.entries(file.warriors)) {
    const net = typeof blob === 'string' ? decodeNet(blob, OBS_SIZE, file.hidden ?? POLICY_HIDDEN, POLICY_OUTPUTS, file.steer === 'want') : null;
    if (net) loadedNets.set(id, net);
  }
  const missing = PLAYABLE_WARRIOR_IDS.filter((id) => !loadedNets?.has(id));
  if (missing.length > 0 && !warnedMissing) {
    warnedMissing = true;
    console.warn(
      `[AI] trainedWeights.json has no network for ${missing.join(', ')}: the scripted AI plays ` +
        `${missing.length === 1 ? 'it' : 'them'}. Retrain to cover the whole roster: npm run train (scripts/train-ai.ts).`,
    );
  }
  return loadedNets;
}

/** The trained network for a warrior, or null (the scripted AI plays it) */
export function getTrainedNet(warriorId: string): PolicyNet | null {
  return nets().get(warriorId) ?? null;
}

/** The 2v2 networks decoded from each weights file (a trainer switching files back and forth decodes each once) */
const decodedTeamNets = new WeakMap<object, Map<string, PolicyNet>>();

function teamNets(): Map<string, PolicyNet> {
  if (loadedTeamNets) return loadedTeamNets;
  const file = (teamWeightsOverride ?? bundledTeamWeights) as Partial<TrainedWeightsFile> | null;
  const decoded = file ? decodedTeamNets.get(file) : undefined;
  if (decoded) return (loadedTeamNets = decoded);
  loadedTeamNets = new Map();
  if (file) decodedTeamNets.set(file, loadedTeamNets);
  if (!file || !file.warriors || Object.keys(file.warriors).length === 0) return loadedTeamNets;
  if (file.version !== 2 || file.inputSize !== OBS_SIZE || file.outputs !== POLICY_OUTPUTS) {
    if (!warnedTeamStale && !warnedStale) {
      warnedTeamStale = true;
      console.warn(
        `[AI] trainedWeights2v2.json was trained for a different observation (input size ${String(file.inputSize)}, ` +
          `this build needs ${OBS_SIZE}). 2v2 plays the 1v1 networks until it is retrained: npm run train:2v2.`,
      );
    }
    return loadedTeamNets;
  }
  for (const [id, blob] of Object.entries(file.warriors)) {
    const net = typeof blob === 'string' ? decodeNet(blob, OBS_SIZE, file.hidden ?? POLICY_HIDDEN, POLICY_OUTPUTS, file.steer === 'want') : null;
    if (net) loadedTeamNets.set(id, net);
  }
  return loadedTeamNets;
}

/** A warrior's 2v2 network (trainedWeights2v2.json), or null: it plays its 1v1 network in a 2v2 */
export function getTrainedTeamNet(warriorId: string): PolicyNet | null {
  return teamNets().get(warriorId) ?? null;
}

/**
 * The network that plays `warriorId` on `state`: its 2v2 one on a 2v2 view (ai/teamView.ts, which
 * carries the 2v2 court) when it has one, else its 1v1 one. A 1v1 state always gets the 1v1 network.
 */
export function netForState(state: Readonly<GameState>, warriorId: string): PolicyNet | null {
  if (aiCourtOf(state).format === '2v2') return getTrainedTeamNet(warriorId) ?? getTrainedNet(warriorId);
  return getTrainedNet(warriorId);
}

/** True when both fighters of `state` have a trained network */
export function hasTrainedNets(state: Readonly<GameState>): boolean {
  return getTrainedNet(state.fighters[0].warriorId) !== null && getTrainedNet(state.fighters[1].warriorId) !== null;
}

/** True when the weights file has trained networks (one per warrior covers both modes) */
export function hasTrainedPolicyWeights(): boolean {
  return nets().size > 0;
}

// =====================================================================================
// Human model (difficulty): identical for every warrior
// =====================================================================================

export interface HumanModel {
  /** The world is seen this many AI ticks late (reaction time; 60 ticks = 1s) */
  reactionTicks: number;
  /** Up to this far off (court units) on where the opponent, its beam, slap and fist are; re-rolled every glance (~1/3s) */
  aimError: number;
  /** Up to this far off on where each ball will land (fixed per ball) */
  landError: number;
  /**
   * Chance a ball is never noticed (a wide Hellfire wall always is; a Mr. Eyeball that was not
   * followed through its hidden stretch 2.5x as often, a big glowing Sacred Sword half as often:
   * missMult)
   */
  missChance: number;
  /**
   * Enemy stealth eyeballs (tactics.STEALTH_SENSE, shared with the scripted AI): followed while
   * hidden or not, overwhelmed by a swarm, surprised when one pops back
   */
  stealth: StealthSense;
  /**
   * Chance (per ~0.5s) an enemy Speed of Sound is read as a barrage to keep running from
   * (unread, it is just balls: dodged one by one, and the next one is aimed at the spot)
   */
  barrageRead: number;
  /**
   * Chance (per ~0.5s) the enemy Mr. Eyeballs' rhythm is followed: when each spits next (a
   * beat doubled while Witch or the guard is in her circle). Unread, an eyeball is a surprise each time
   */
  beatRead: number;
  /** Chance (per ~4s) to play the clock: ahead, sit on a ready God's Hand that keeps a Sun out of his Sunray */
  clockSense: number;
  /**
   * Chance (per ~4s) our own Ritual Circle's drain clock is minded: stay in it to dodge, and don't step back in for
   * less than the burn is worth. Unminded, she wanders out and in, and every step in burns
   */
  ritualSense: number;
  /**
   * Chance an enemy God's Hand tell (arms up, then the fist, GODS_HAND_TELEGRAPH_SEC before it
   * lands) is noticed at all (once per cast). Unnoticed, the fist is a surprise
   */
  handRead: number;
  /** ...and how far into the tell it is noticed, on top of the reaction time (s) */
  handLateSec: number;
  /**
   * How long a Speed of Sound bolt flies before it is noticed, on top of the reaction time (s):
   * a supersonic ball is picked up late (it crosses the court in ~0.4s)
   */
  boltLateSec: number;
  /**
   * Chance an enemy Burnt Solar Orb's on-impact shrapnel splash is anticipated before shatter
   * (once per Burnt Orb). Higher levels expect the splash; lower levels don't expect shrapnel.
   */
  splashRead: number;
  /**
   * Chance an enemy planted Sacred Sword is noticed and avoided as a ground hazard (Chill 0.15 -> struggles
   * and steps on them often; Normal 0.60; Sweaty 0.92; Perfect 1.00).
   */
  swordRead: number;
  // Homing Ball retired (archived in skillBank.ts) (kept commented, not deleted, so it can be restored):
  // /**
  //  * Chance an enemy Homing Ball is read as one to keep running from (fixed per ball): it bends
  //  * after a sidestep. Unread, it is dodged like any ball, with a step, and mostly lands
  //  */
  // homingRead: number;
  /**
   * Chance (once per enemy Bone Wall) to hold Tentacle Slap and break the wall with Ink instead of
   * slapping into it (Chill 0.20 · Normal 0.60 · Sweaty 0.92 · Perfect 1.00). At >= 0.9 also reads
   * rare optimal wall-breaks (Requiem spawner / 2v2 ally ult blocked while Ink is on cooldown).
   */
  wallDiscipline: number;
  /** Stick noise: 0 = always the network's best guess (buttons get none: no random skill presses) */
  temperature: number;
  /** Chance a skill (E / W) gets pressed in a given ~0.5s window once the network wants it */
  pressRate: number;
}

/**
 * Same numbers for every warrior. Reaction times follow human ranges (a sharp player ~130ms,
 * an average one ~200ms, a casual one ~300ms); misreads, missed balls and hesitation reuse the
 * scripted AI's difficulty values. Every difficulty moves at full speed: a casual player holds
 * the key down as far as a sharp one, they just react later and misjudge more. (A slower stick
 * is no human limit, and it skewed the balance: it cost God's Knight and Demzo far more than
 * the others.)
 */
export const HUMAN_MODELS: Readonly<Record<AiDifficulty, HumanModel | null>> = {
  /** No human model: the network plays as it was trained (the teacher's level) */
  perfect: null,
  sweaty: {
    reactionTicks: 8,
    aimError: 0.06,
    landError: 0.06,
    missChance: 0.02,
    stealth: STEALTH_SENSE.sweaty,
    barrageRead: 0.7,
    beatRead: 0.7,
    clockSense: 0.65,
    ritualSense: 0.85,
    handRead: 0.95,
    handLateSec: 0.04,
    boltLateSec: 0.2,
    splashRead: 0.85,
    swordRead: 0.92,
    wallDiscipline: 0.92,
    // homingRead: 0.7, (Homing Ball retired (archived in skillBank.ts))
    temperature: 0.1,
    pressRate: 1,
  },
  normal: {
    reactionTicks: 12,
    aimError: 0.35,
    landError: 0.35,
    missChance: 0.12,
    stealth: STEALTH_SENSE.normal,
    barrageRead: 0.35,
    beatRead: 0.35,
    clockSense: 0,
    ritualSense: 0.35,
    handRead: 0.68,
    handLateSec: 0.04,
    boltLateSec: 0.25,
    splashRead: 0.2,
    swordRead: 0.6,
    wallDiscipline: 0.6,
    // homingRead: 0.4, (Homing Ball retired (archived in skillBank.ts))
    temperature: 0.35,
    pressRate: 0.75,
  },
  /** Sloppy on purpose: misreads where you stand by more than a body width (lined-up shots
   *  and skills miss), reacts late and loses track of balls */
  chill: {
    reactionTicks: 20,
    aimError: 1.2,
    landError: 0.8,
    missChance: 0.3,
    stealth: STEALTH_SENSE.chill,
    barrageRead: 0.1,
    beatRead: 0.1,
    clockSense: 0,
    ritualSense: 0,
    handRead: 0.2,
    handLateSec: 0.15,
    boltLateSec: 0.3,
    splashRead: 0,
    swordRead: 0.15,
    wallDiscipline: 0.2,
    // homingRead: 0.15, (Homing Ball retired (archived in skillBank.ts))
    temperature: 0.8,
    pressRate: 0.35,
  },
};

const MAX_REACTION_TICKS = 24;

/**
 * Skelly Belly plays his Bone Wall and Requiem as a plan at every difficulty, as Sweaty does
 * (stated design): the wall goes up whenever it is ready (what Auto does by itself), the army
 * is called the moment the fresh wall it waited for rises, and the crawl ends the moment nothing
 * is left for it (skellyRequiemUlt). Hesitating on those is no human limit, just a lost plan: a wall guards a Requiem only
 * through its first moments (tactics.REQUIEM_COVER_SEC), so a hesitant Chill call missed it and
 * sat on a full army until the next wall, or crawled on with nothing left to raise. Dropping the
 * crawl early to step out of a ball is a reaction and keeps the difficulty's hesitation, and so
 * does everything else he does (seeing late, misreading, the stick).
 *
 * `slot`: which button. True = press it as soon as the network wants it.
 */
function skellyPlannedPress(state: Readonly<GameState>, team: Team, slot: 'w' | 'e'): boolean {
  const me = state.fighters[team];
  if (me.warriorId !== 'skelly_belly') return false;
  if (slot === 'w') return true;
  const hud = state.fightersHud[team];
  const skulls = hud.skullCount;
  const wall = ownBoneWall(state, team, me.x);
  if (me.skellyRequiem) return !requiemWorthKeeping(skulls, wall !== null || me.skellyRequiemSpawner !== null);
  return requiemWorthStarting(
    skulls,
    huntersOut(state, team),
    playTimeLeft(state),
    wall,
    requiemArmyAt(me.hp),
    soonestSkullExpiry(state, team),
    me.x,
    revivableSkulls(state, team),
  );
}

/**
 * Skelly Belly's E while his Requiem plays, on the plan (stated design), the same at every
 * difficulty: read off the live state, so no difficulty sees it late, and whatever the network's
 * E says. The first tick nothing is left that it pays for (no skull to raise, flying or burying
 * ones included; no Bone Wall of his standing; his skeletons alone never keep it on) it goes
 * off, a fresh press (the toggle flips once per press: holding never flips it back, and its
 * REQUIEM_COOLDOWN_SEC keeps it from flicking straight back on). Before that it is never
 * cancelled, except to drop the crawl for a hit or a fist (`drop`): that is a reaction, so it keeps
 * the difficulty's late look and hesitation (the network's own press). While it is not playing, the
 * network's press as it is, but never with no skull ready to raise (tactics.wallPaysRequiem: a wall alone
 * never pays), which a late look can miss. Other warriors: the network's press as it is.
 */
function skellyRequiemUlt(state: Readonly<GameState>, team: Team, ult: boolean, drop: boolean): boolean {
  const me = state.fighters[team];
  if (me.warriorId !== 'skelly_belly') return ult;
  if (!me.skellyRequiem) return ult && revivableSkulls(state, team) > 0;
  const hud = state.fightersHud[team];
  if (!requiemWorthKeeping(hud.skullCount, ownBoneWall(state, team, me.x) !== null || me.skellyRequiemSpawner !== null)) {
    return !me.ultWasDown;
  }
  return ult && drop;
}

/**
 * How much more (or less) often than missChance a ball is never noticed, by what it looks like
 * (a stealth eyeball that was followed while hidden is no surprise)
 */
function missMult(proj: Readonly<Projectile>, followed: boolean): number {
  if (proj.isStealthEyeball === true && !followed) return 2.5;
  if (proj.isSword) return 0.5;
  return 1;
}

/** Deterministic 0..1 hash (replays and the simulator stay reproducible) */
function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Per fighter, per match: recent world frames (for the reaction delay) and scratch space */
class AgentMemory {
  readonly frames: Float32Array[] = Array.from({ length: MAX_REACTION_TICKS + 1 }, () => new Float32Array(WORLD_SIZE));
  readonly obs = new Float32Array(OBS_SIZE);
  readonly reads: ObservationReads = {
    requiemDrop: false,
    sunrayCancel: false,
    urgent: false,
    handWant: null,
    sunrayWeaveWant: null,
    sunrayLeap: false,
    swordExit: 0,
  };
  readonly logits = new Float32Array(POLICY_OUTPUTS);
  hiddenOut = new Float32Array(POLICY_HIDDEN);
  head = 0;
  count = 0;
  lastTime = Infinity;
  lastTick = -1;
  warriorId = '';
  qHeld = false;
}

const memoryByMatch = new WeakMap<object, [AgentMemory, AgentMemory]>();

function memoryFor(state: Readonly<GameState>, team: Team): AgentMemory {
  // The Winion pool lives as long as its match: a fresh match gets fresh memories
  let pair = memoryByMatch.get(state.winions);
  if (!pair) {
    pair = [new AgentMemory(), new AgentMemory()];
    memoryByMatch.set(state.winions, pair);
  }
  const mem = pair[team];
  const warriorId = state.fighters[team].warriorId;
  if (state.timeRemaining > mem.lastTime + 1e-6 || mem.warriorId !== warriorId) {
    mem.count = 0;
    mem.lastTime = Infinity;
    mem.lastTick = -1;
    mem.qHeld = false;
    mem.warriorId = warriorId;
  }
  return mem;
}

function perceptionFor(state: Readonly<GameState>, team: Team, model: HumanModel): Perception {
  // Noise is keyed to the fighter slot (its team in a 1v1): 2v2 teammates never misread in step
  const salt = state.fighters[team].id;
  const glance = Math.floor(state.tick / 20);
  const foeTeam: Team = team === 0 ? 1 : 0;
  const foeCanceler = findActiveCancelerThreat(state, foeTeam, true);
  const foeHandAge = foeCanceler ? foeCanceler.age : 0;
  const spawnKey = (id: number) => {
    const proj = state.projectiles.find((p) => p.id === id);
    return proj ? Math.round(state.tick - proj.age / SIMULATION_STEP_SEC) : 0;
  };
  return {
    aimError: (hash01(glance, salt, 131) - 0.5) * 2 * model.aimError,
    landError: (id) => (hash01(id, spawnKey(id), 89 + salt) - 0.5) * 2 * model.landError,
    missed: (proj, followed = false) =>
      hash01(proj.id, spawnKey(proj.id), 71 + salt) < Math.min(0.9, model.missChance * missMult(proj, followed)),
    stealth: model.stealth,
    // Settled as it vanishes (tactics.eyeballFollowed): the busier we are then, the likelier it is lost
    followsEyeball: (proj) =>
      eyeballFollowed(state, team, proj, model.stealth, hash01(proj.id, spawnKey(proj.id), 233 + salt)),
    barrageRead: hash01(state.tick >> 5, salt, 201) < model.barrageRead,
    beatRead: hash01(state.tick >> 5, salt, 211) < model.beatRead,
    playsClock: hash01(state.tick >> 8, salt, 259) < model.clockSense,
    readsRitual: hash01(state.tick >> 8, salt, 263) < model.ritualSense,
    // Once per cast (keyed to the tick it started): noticed or not, and from how far into the tell
    handSeen:
      foeHandAge >= model.handLateSec &&
      hash01(state.tick - Math.round(foeHandAge / SIMULATION_STEP_SEC), salt, 223) < model.handRead,
    boltLateSec: model.boltLateSec,
    expectsSplash: (parentId) => hash01(parentId, spawnKey(parentId), 241 + salt) < model.splashRead,
    seesSword: (proj) => hash01(proj.id, spawnKey(proj.id), 271 + salt) < model.swordRead,
    // (Homing Ball retired (archived in skillBank.ts)) homingRead: (proj) => hash01(proj.id, spawnKey(proj.id), 227 + team) < model.homingRead,
  };
}

/**
 * One AI tick of `net` for `team`: perceive (human model), think (network), act (stick + buttons).
 * `model` = null: perfect perception and decisions (the trainer's fidelity checks).
 */
export function runPolicy(
  state: Readonly<GameState>,
  team: Team,
  net: PolicyNet,
  model: HumanModel | null,
  taunt: number | null = null,
): PlayerInput {
  const me = state.fighters[team];
  if (state.phase !== 'playing' || state.status !== 'playing') return createEmptyPlayerInput();
  const mem = memoryFor(state, team);
  if (mem.hiddenOut.length !== net.hidden) mem.hiddenOut = new Float32Array(net.hidden);

  // Perceive: record this tick's world frame, then read the one from `reactionTicks` ago
  let world: Float32Array;
  if (model === null || model.reactionTicks <= 0) {
    world = captureWorld(state, team, model ? perceptionFor(state, team, model) : null, mem.frames[0]);
  } else {
    if (state.timeRemaining !== mem.lastTime || mem.count === 0) {
      captureWorld(state, team, perceptionFor(state, team, model), mem.frames[mem.head]);
      mem.head = (mem.head + 1) % mem.frames.length;
      mem.count = Math.min(mem.frames.length, mem.count + 1);
    }
    const delay = Math.min(model.reactionTicks, MAX_REACTION_TICKS, mem.count - 1);
    world = mem.frames[(mem.head - 1 - delay + mem.frames.length * 2) % mem.frames.length];
  }
  mem.lastTime = state.timeRemaining;

  // Gulping a Sunray: locked in place until it ends (he kept watching: the frames above stay fresh for after it)
  if (me.demzoGulpingSunray) {
    mem.qHeld = false;
    return createEmptyPlayerInput();
  }

  // True stun: mask all movement and Q/W/E actions (perception frames above stay fresh for wake-up)
  if (abilityLockTime(me) > 0) {
    mem.qHeld = false;
    return { moveX: 0, ult: false, taunt, q: false, w: false };
  }

  // Think
  const wallDiscipline = model ? model.wallDiscipline : 1;
  const readsWallBreak = model === null || model.wallDiscipline >= 0.9;
  buildObservation(state, team, world, mem.obs, mem.reads, wallDiscipline, readsWallBreak);
  const logits = forwardNet(net, mem.obs, mem.logits, mem.hiddenOut);

  // Act. Noise is coherent over short windows (no 60Hz flicker) and keyed to the tick, so a
  // match replays the same; it is the same for every warrior.
  const temp = model?.temperature ?? 0;
  const moveWindow = Math.floor(state.tick / 8);
  let pick = 0;
  if (temp <= 0.02) {
    for (let k = 1; k < MOVE_BINS.length; k++) if (logits[k] > logits[pick]) pick = k;
  } else {
    let max = -Infinity;
    for (let k = 0; k < MOVE_BINS.length; k++) max = Math.max(max, logits[k] / temp);
    let total = 0;
    for (let k = 0; k < MOVE_BINS.length; k++) total += Math.exp(logits[k] / temp - max);
    let r = hash01(moveWindow, me.id, 11) * total;
    for (pick = 0; pick < MOVE_BINS.length - 1; pick++) {
      r -= Math.exp(logits[pick] / temp - max);
      if (r <= 0) break;
    }
  }
  // Smooth stick: the network's own odds around the picked position (it learned a continuous stick as two neighbors)
  let num = 0;
  let den = 0;
  const top = Math.max(logits[0], logits[1], logits[2], logits[3], logits[4]);
  for (let k = Math.max(0, pick - 1); k <= Math.min(MOVE_BINS.length - 1, pick + 1); k++) {
    const p = Math.exp(logits[k] - top);
    num += p * MOVE_BINS[k];
    den += p;
  }
  let moveX = den > 0 ? num / den : MOVE_BINS[pick];
  let perfectSunrayLeap = false;
  // Perfect precision overrides (model === null ONLY; Sweaty/Normal/Chill stay purely network + HumanModel)
  if (model === null && me.sunrayTimer <= 0 && !me.demzoGulpingSunray && abilityLockTime(me) <= 0) {
    const court = aiCourtOf(state);
    const enemy = state.fighters[team === 0 ? 1 : 0];
    const inLiveBeam =
      enemy.sunrayTimer > 0 &&
      !blockerCoversSunray(findActiveBlockerEntity(state, team), enemy.sunrayTimer) &&
      !(me.warriorId === 'demzo' && me.wCooldown <= 0 && me.demzoDigestTimer <= 0) &&
      sunrayHitsBody(fighterSunrayBeam(enemy, beamGulper(state, enemy), court.halfWidth, court), me.x, me.z, me.radius, 0.48);
    const urgentBall = state.projectiles.some((p) => {
      if (p.ownerTeam === team || p.isStuckSword || p.vz === 0 || p.isBurntShrapnel) return false;
      const tta = (me.z - p.z) / p.vz;
      return tta > -0.05 && tta < 0.45 && Math.abs(p.x + p.vx * Math.max(0, tta) - me.x) < me.radius + (p.halfWidth ?? p.radius) + 0.3;
    });
    if (mem.reads.handWant !== null) {
      moveX = mem.reads.handWant;
      mem.reads.urgent = true;
    } else if (mem.reads.sunrayWeaveWant !== null) {
      moveX = mem.reads.sunrayWeaveWant;
      mem.reads.urgent = true;
    }
    if (mem.reads.handWant === null && mem.reads.sunrayLeap) perfectSunrayLeap = true;
    if (mem.reads.handWant === null) {
      const liveSwords: Array<{ x: number; half: number }> = [];
      for (const p of state.projectiles) {
        if (!p.isStuckSword || p.ownerTeam === team) continue;
        const half = plantedSwordReach(p, me);
        if (half > 0) liveSwords.push({ x: p.x, half });
      }
      if (liveSwords.length > 0 && !inLiveBeam) {
        const exit = plantedSwordExitDir(me.x, liveSwords, court.playerMinX, court.playerMaxX);
        if (exit !== 0 && !urgentBall) {
          moveX = exit;
          mem.reads.urgent = true;
        } else if (exit === 0 && !urgentBall) {
          const checkDir = Math.abs(moveX) > 0.05 ? Math.sign(moveX) : Math.abs(me.vx) > 0.5 ? Math.sign(me.vx) : 0;
          if (checkDir !== 0) {
            const dangerAhead = liveSwords.find(
              (s) =>
                Math.abs(me.x - s.x) >= s.half + 0.04 &&
                Math.sign(s.x - me.x) === checkDir &&
                Math.abs(s.x - me.x) < s.half + SWORD_LANE_PAD + 0.25 + Math.abs(me.vx) * 0.14,
            );
            if (dangerAhead !== undefined) {
              mem.reads.urgent = true;
              const gap = Math.abs(dangerAhead.x - me.x);
              if (Math.abs(me.vx) > 2.0 && Math.sign(me.vx) === checkDir && gap < dangerAhead.half + SWORD_LANE_PAD + 0.18) {
                moveX = -checkDir;
              } else {
                moveX = 0;
              }
            }
          }
          if (approachingPlantedSword(me.x, me.vx, liveSwords)) mem.reads.urgent = true;
        }
      }
    }
  }
  // (Sun's own Sunray is steered straight: he is rooted, the stick moves the beam)
  if (net.steersByWant && me.sunrayTimer <= 0) moveX = easeStick(moveX, me.vx, currentMoveSpeed(me, state.fighterHooks?.[team]), mem.reads.urgent);
  else if (Math.abs(moveX) < 0.05) moveX = 0;

  // Difficulty adds hesitation to E and W after perception delay, except for
  // Skelly Belly's planned Bone Wall and Requiem presses.
  const skillWindow = Math.floor(state.tick / 30);
  const press = (out: number, held: boolean, salt: number, skill: boolean): boolean => {
    // Older networks learned to press E during Sunray with zero cooldown.
    // Use the defensive cancel read during the beam and keep the same hesitation.
    const wanted = out === OUT_ULT && me.sunrayTimer > 0 ? mem.reads.sunrayCancel : logits[out] > 0;
    if (!wanted) return false;
    if (held || !skill || !model || model.pressRate >= 1) return true;
    return hash01(skillWindow, me.id, salt) < model.pressRate;
  };
  const rawUlt =
    perfectSunrayLeap ||
    skellyRequiemUlt(
      state,
      team,
      press(OUT_ULT, me.ultWasDown, 37, !skellyPlannedPress(state, team, 'e')),
      mem.reads.requiemDrop,
    );
  // Hentopius Bone Wall decision scaled across difficulty (Chill 20% · Normal 60% · Sweaty 92% · Perfect 100%):
  // holds Tentacle Slap against standing Bone Walls so he breaks them with Ink instead, while Sweaty/Perfect
  // still allow rare optimal wall-breaks (Requiem spawner or 2v2 teammate's blocked Sunray/Hellfire when Ink is down).
  const foe = state.fighters[team === 0 ? 1 : 0];
  const wallAtMe =
    loadoutOf(me).E === 'tentacle_slap'
      ? tentacleWallDecision(state, me, me.x, foe.z, wallDiscipline, readsWallBreak)
      : null;
  const wallAtLead =
    loadoutOf(me).E === 'tentacle_slap'
      ? tentacleWallDecision(state, me, foe.x + foe.vx * 0.22, foe.z, wallDiscipline, readsWallBreak)
      : null;
  const ult = rawUlt && ((wallAtMe?.blocked ?? false) || (wallAtLead?.blocked ?? false)) ? false : rawUlt;
  if (state.gameplayMode !== 'classic') {
    return { moveX, ult, taunt, q: false, w: false };
  }
  // Skelly Belly's Requiem keeps his hands busy (and a moment after): Q / W would only get his "can't" line
  const handsBusy = me.skellyRequiem || me.skellyHandsLockTimer > 0;
  const q = !handsBusy && press(OUT_Q, mem.qHeld, 53, false);
  const w = !handsBusy && press(OUT_W, me.wWasDown, 71, !skellyPlannedPress(state, team, 'w'));
  mem.qHeld = q;
  return { moveX, ult, taunt, q, w };
}

/**
 * The trained AI's input for `team` at `difficulty`, or null when that warrior has no trained
 * network (the caller falls back to the scripted AI).
 */
export function computePolicyPlayerInput(
  state: Readonly<GameState>,
  team: Team,
  difficulty: AiDifficulty = 'normal',
  taunt: number | null = null,
): PlayerInput | null {
  const net = netForState(state, state.fighters[team].warriorId);
  if (!net) return null;
  return runPolicy(state, team, net, HUMAN_MODELS[difficulty], taunt);
}
