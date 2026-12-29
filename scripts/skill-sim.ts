/**
 * Skill report: what every skill does in a match, and how many points of win rate it is
 * worth, measured on the real engine with the real AI (no rendering), like npm run sim.
 * Launched by scripts/skill-sim.mjs, which bundles this file first:
 *
 *   npm run skills                    10 games per matchup, every mode x difficulty
 *   npm run skills -- --help          every option
 *
 * Two measurements from the same seeded matches:
 *  - What it does: every hit, stun, block, soak and heal in the unchanged matches is credited
 *    to the skill behind it (a parried or flicked ball to the Aegis / Flick that sent it back,
 *    a raging boulder to Rage, a Speed of Sound bolt to Speed of Sound).
 *  - What it is worth (POINTS): every match is played again with one skill of one fighter
 *    switched off (same sides, same AI noise). POINTS = the warrior's win rate with all its
 *    skills minus its win rate without that one.
 * Witch's Winion lifesteal is credited to W; Cursed Ritual's self-drain is credited to E.
 *
 * Every warrior fights every other warrior; both fighters use the same difficulty. Every
 * number is reported per mode and per difficulty, then for all chosen difficulties together.
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { performance } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { computeAiInput, computeHeuristicAiInput } from '../src/engine/ai';
import { hasTrainedPolicyWeights, loadTrainedWeights, quietTrainedWeightsNotes } from '../src/engine/ai/policyNet';
import { COUNTDOWN_SEC, MATCH_DURATION_SEC, SIMULATION_STEP_SEC } from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import { isBoarRageDashing } from '../src/engine/warriors/boar';
import { createEmptyPlayerInput } from '../src/engine/types';
import type {
  AiDifficulty,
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
import { getWarriorDefinition, PLAYABLE_WARRIOR_IDS } from '../src/engine/warriors/registry';

const ALL_MODES: readonly GameplayMode[] = ['standard', 'classic'];
const ALL_DIFFICULTIES: readonly AiDifficulty[] = ['chill', 'normal', 'sweaty', 'perfect'];
/** Which AI plays: as in npm run sim (game = the trained networks when there are weights) */
type SimAi = 'game' | 'scripted' | 'trained';
const ALL_AIS: readonly SimAi[] = ['game', 'scripted', 'trained'];
const DEFAULT_GAMES = 10;
const DEFAULT_SEED = 1;
/** Matches handed to a worker thread at a time */
const CHUNK_SIZE = 40;
/** As in npm run sim: each match shows the AI its own seeded tick shift (from this tick on) */
const NOISE_SHIFT_FROM_TICK = 60;
const MAX_NOISE_SHIFT = 1_000_000;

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

interface SkillOptions {
  /** Games each pair of warriors plays, per difficulty of each mode */
  games: number;
  modes: GameplayMode[];
  difficulties: AiDifficulty[];
  /** In roster order */
  warriors: string[];
  seed: number;
  threads: number;
  ai: SimAi;
  /** Also replay every match with each skill switched off (POINTS) */
  worth: boolean;
  json: string | null;
}

const defaultThreads = () => Math.max(1, Math.min(16, availableParallelism() - 1));

const HELP = `
Skill report: what every skill does in a match, and how many points of win rate it is
worth. Full matches on the real engine + AI, no rendering (like npm run sim).

Usage: npm run skills -- [options]

  -n, --games <n>            games per matchup, for EACH difficulty of EACH mode (default ${DEFAULT_GAMES})
      --standard, --auto     only the Auto (Standard) mode
      --classic              only the Classic mode
  -m, --modes <list>         auto,classic (default: all; "standard" also means auto)
  -d, --difficulties <list>  ${ALL_DIFFICULTIES.join(',')} (default: all)
  -w, --warriors <list>      warrior pool (default: all ${PLAYABLE_WARRIOR_IDS.length})
                             ${PLAYABLE_WARRIOR_IDS.join(',')}
  -s, --seed <n>             same seed = same matches (default ${DEFAULT_SEED})
  -t, --threads <n>          CPU threads to use (default: cores - 1, here ${defaultThreads()})
      --ai <which>           game (default: what the game runs) | scripted | trained
      --no-worth             skip the replays with a skill switched off (no POINTS; ~6x faster)
      --json <file>          also write every skill's numbers to a JSON file
  -h, --help                 this help

What the columns mean (per game, from the matches where nothing is switched off):
  POINTS       win rate with every skill minus win rate with this one switched off
               (same matches replayed; a draw counts as half a win). ± = one standard
               error: about 2 reruns in 3 with another seed land within it.
  WIN%         the warrior's win rate with every skill → with this one switched off
  USES         shots thrown (Q) or casts (W / E; a toggle counts each flip; a held skill
               like the Aegis, Flick, Solar Wind or Iron Hide counts each time it goes up)
  DMG          HP taken off the opponent, and per use
  HIT%         share of its shots that touched the opponent; for a skill without shots,
               share of casts that went on to deal damage
  CC           seconds of stun / slow put on the opponent
  BLKS         blocks: enemy shots or beams it stopped (parried, flicked, burned up, eaten,
               absorbed by a Winion or a Bone Wall, leapt over)
  HP           HP it kept its own warrior: armor / shield soak + healing - HP paid to cast

Every mode gets one set of tables per difficulty (each stat, POINTS included, for that
difficulty alone), then, with more than one difficulty, the same tables for all of them
together, POINTS by difficulty and BLKS/G by difficulty.

Switching a skill off: Q never throws (in Auto that also stops the throws other skills ride
on: Speed of Sound bolts, raging boulders), W never casts (Boar starts without his Iron
Hide), E is never pressed. The AI still plays as if it had the skill.

Examples:
  npm run skills
  npm run skills -- --standard -d perfect
  npm run skills -- -w cat,boar,witch -n 20
  npm run skills -- --no-worth
  npm run skills -- --json skills.json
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

function parseOptions(argv: string[]): SkillOptions | null {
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
      ai: { type: 'string' },
      'no-worth': { type: 'boolean' },
      json: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
    strict: true,
  });
  if (values.help) return null;

  const picked = parseList(values.warriors, PLAYABLE_WARRIOR_IDS, 'warrior');
  const warriors = PLAYABLE_WARRIOR_IDS.filter((id) => picked.includes(id));
  if (warriors.length < 2) throw new Error('Pick at least 2 warriors');

  let modes = parseList(values.modes?.replace(/\bauto\b/gi, 'standard'), ALL_MODES, 'mode');
  // `npm run skills --classic` without the `--` reaches us as npm_config_classic=true
  const npmFlag = (name: string) => process.env[`npm_config_${name}`] === 'true';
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
    games: parseWholeNumber(values.games, DEFAULT_GAMES, '--games', 1),
    modes,
    difficulties: parseList(values.difficulties, ALL_DIFFICULTIES, 'difficulty'),
    warriors,
    seed: parseWholeNumber(values.seed, DEFAULT_SEED, '--seed', Number.MIN_SAFE_INTEGER),
    threads: parseWholeNumber(values.threads, defaultThreads(), '--threads', 1),
    ai: values.ai === undefined ? 'game' : ai,
    worth: !(values['no-worth'] ?? npmFlag('no_worth')),
    json: values.json ?? null,
  };
}

// =====================================================================================
// Skills
// =====================================================================================

/** The skill in `slot` for this warrior in this mode, or null when the slot is unavailable */
function skillName(warriorId: string, slot: Slot, mode: GameplayMode): string | null {
  const def = getWarriorDefinition(warriorId);
  if (slot === 'q') return def.primary?.name ?? 'Throw';
  if (slot === 'e') return def.ultimate.name;
  if (def.secondary) return def.secondary.name;
  return mode === 'classic' ? (def.classicSecondary?.name ?? 'Throw') : null;
}

// =====================================================================================
// The match list: every pair N times on each mode x difficulty, then (for POINTS) every
// one of those matches again with each skill of each fighter switched off
// =====================================================================================

interface MatchJob {
  /** 1-based, in list order */
  index: number;
  mode: GameplayMode;
  difficulty: AiDifficulty;
  /** [team 0 (bottom), team 1 (top)] */
  warriors: [string, string];
  noiseShift: number;
  ai: SimAi;
  /** The skill switched off (null: the unchanged match) */
  off: { team: Team; slot: Slot } | null;
  /** The unchanged match this one replays (its own index when `off` is null) */
  baseIndex: number;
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

function buildJobs(options: SkillOptions): MatchJob[] {
  const base: MatchJob[] = [];
  const { warriors } = options;
  for (const mode of options.modes) {
    for (const difficulty of options.difficulties) {
      warriors.forEach((a, i) => {
        for (const b of warriors.slice(i + 1)) {
          for (let game = 0; game < options.games; game++) {
            // Seeded from the match alone (the same games as npm run sim with the same seed)
            const noiseShift =
              1 + Math.floor(mulberry32(hashString(`${options.seed}|${mode}|${difficulty}|${a}|${b}|${game}`))() * MAX_NOISE_SHIFT);
            const index = base.length + 1;
            base.push({
              index,
              mode,
              difficulty,
              warriors: game % 2 === 0 ? [a, b] : [b, a],
              noiseShift,
              ai: options.ai,
              off: null,
              baseIndex: index,
            });
          }
        }
      });
    }
  }
  if (!options.worth) return base;
  const jobs = [...base];
  for (const job of base) {
    for (const team of [0, 1] as const) {
      for (const slot of SLOTS) {
        if (skillName(job.warriors[team], slot, job.mode) === null) continue;
        jobs.push({ ...job, index: jobs.length + 1, off: { team, slot }, baseIndex: job.index });
      }
    }
  }
  return jobs;
}

// =====================================================================================
// Crediting each skill: hooks on the engine's own methods (names checked at start-up)
// =====================================================================================

/** One fighter's one skill over one match */
interface SkillTally {
  /** W / E casts that went off (a toggle counts each flip) */
  casts: number;
  /** ...that went on to deal damage before the next cast */
  castsHit: number;
  /** Times a held W went up (Aegis raised, Flick / Solar Wind armed, Iron Hide put on) */
  arms: number;
  /** Projectiles it put on the court */
  shots: number;
  /** ...that touched the opponent */
  shotsHit: number;
  /** HP taken off the opponent */
  damage: number;
  /** Seconds of stun / slow put on the opponent */
  cc: number;
  /** Enemy shots / beams it blocked (BLKS: parried, flicked, burned up, eaten, absorbed, leapt over) */
  blocks: number;
  /** HP kept: soak + healing - HP paid */
  hp: number;
  /** Sun diagnostic: counter-orbs created (on Q = Sunray cooldowns, on W = Solar Wind projectile burns) */
  counterOrbsCreated: number;
  /** Sun diagnostic: launched 1.25x counter-orbs (subset of Q or W shots by origin) */
  counterOrbsFired: number;
  /** Sun diagnostic: launched counter-orbs that hit the opponent (subset of Q or W shotsHit) */
  counterOrbHits: number;
  /** Sun diagnostic: HP damage dealt by launched counter-orbs (subset of Q or W damage) */
  counterOrbDamage: number;
  /** Sun diagnostic: landed Sunray damage ticks on enemy fighters */
  sunrayHits: number;
}

type TeamTallies = Record<Slot, SkillTally>;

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
  counterOrbsCreated: 0,
  counterOrbsFired: 0,
  counterOrbHits: 0,
  counterOrbDamage: 0,
  sunrayHits: 0,
});
const emptyTeam = (): TeamTallies => ({ q: emptyTally(), w: emptyTally(), e: emptyTally() });

/** Which fighter's which skill */
interface Credit {
  team: Team;
  slot: Slot;
}

/** The unchanged match being recorded (null while a replay with a skill off plays) */
interface Recorder {
  tallies: [TeamTallies, TeamTallies];
  /** The current cast of each skill has dealt damage */
  landed: [Record<Slot, boolean>, Record<Slot, boolean>];
  /** A cast of each skill is open (counted into castsHit when the next one starts) */
  open: [Record<Slot, boolean>, Record<Slot, boolean>];
  /** Damage the hooks could not credit to a skill (should stay 0) */
  unattributed: number;
}

let rec: Recorder | null = null;
/** Projectile -> the skill it belongs to (a parried ball moves to the parrying skill) */
const shotOf = new WeakMap<Projectile, Credit>();
/** Projectiles sent back by an Aegis / Flick (not shots of the skill that returned them) */
const returned = new WeakSet<Projectile>();
/** Projectiles that already touched the opponent once */
const touched = new WeakSet<Projectile>();
/** The skill whose own engine code runs right now (beams, slaps, God's Hand...) */
let source: Credit | null = null;
/** A projectile hit's damage, waiting for applyProjectileEffects to name the ball */
let unclaimed = 0;
/** Classic: the slot of the throw being made (a warrior without a W skill throws plainly from W) */
let throwSlot: 'q' | 'w' | null = null;
/** True while inside GameSimulation.sunrayTickFighter so dealDamage can count landed Sunray hits */
let inSunrayFighterTick = false;
/** Skeleton Balls (Skelly Belly Q) whose skeleton has struck the opponent: a hit for that shot */
const skeletonBallHits = new Set<number>();

const flagRow = (): Record<Slot, boolean> => ({ q: false, w: false, e: false });

function newRecorder(): Recorder {
  return {
    tallies: [emptyTeam(), emptyTeam()],
    landed: [flagRow(), flagRow()],
    open: [flagRow(), flagRow()],
    unattributed: 0,
  };
}

function creditDamage(c: Credit, damage: number): void {
  if (!rec) return;
  rec.tallies[c.team][c.slot].damage += damage;
  if (damage > 0) rec.landed[c.team][c.slot] = true;
}

function closeCast(team: Team, slot: Slot): void {
  if (!rec) return;
  if (rec.open[team][slot] && rec.landed[team][slot]) rec.tallies[team][slot].castsHit += 1;
  rec.open[team][slot] = false;
  rec.landed[team][slot] = false;
}

const otherTeam = (team: Team): Team => (team === 0 ? 1 : 0);

/** The skill a fresh projectile belongs to */
function slotOfShot(fighter: FighterState, proj: Projectile): Slot {
  if (proj.skillSlot) return proj.skillSlot;
  // if (proj.visualType === 'fastboy_homing') return 'w'; (Homing Ball retired: archived in src/engine/skillBank.ts)
  if (proj.visualType === 'demzo_hellfire') return 'e';
  if (proj.rageMud) return 'e';
  if (proj.visualType === 'fastboy_bolt' && fighter.speedOfSoundTimer > 0) return 'e';
  if (throwSlot === 'w') return 'w';
  return 'q';
}

function creditOfShot(proj: Projectile): Credit | null {
  return shotOf.get(proj) ?? null;
}

// oxlint-disable-next-line typescript/no-explicit-any -- wraps the engine's own (private) methods
type Method = (this: GameSimulation, ...args: any[]) => any;
let hooked = false;

/**
 * Wraps the engine methods that deal damage, stun, parry, cast and spawn. They are private
 * to the engine, so they are found by name: a renamed one stops the report at start-up
 * instead of quietly crediting the wrong skill.
 */
function installHooks(): void {
  if (hooked) return;
  hooked = true;
  const proto = GameSimulation.prototype as unknown as Record<string, Method>;
  const hook = (name: string, wrap: (original: Method) => Method) => {
    const original = proto[name];
    if (typeof original !== 'function') {
      throw new Error(`GameSimulation.${name} no longer exists: update the hooks in scripts/skill-sim.ts`);
    }
    proto[name] = wrap(original);
  };
  // Runs `original` with `credit` as the skill behind any damage / stun it deals
  const within = (original: Method, self: GameSimulation, args: unknown[], credit: Credit | null): unknown => {
    const outer = source;
    source = credit;
    try {
      return original.apply(self, args);
    } finally {
      source = outer;
    }
  };

  hook('chargeSunOrb', (original) =>
    function (this: GameSimulation, fighter: FighterState, ...rest: unknown[]) {
      const created = original.call(this, fighter, ...rest) as boolean;
      if (rec && created) rec.tallies[fighter.team].q.counterOrbsCreated += 1;
      return created;
    },
  );
  hook('grantSolarWindBurnOrb', (original) =>
    function (this: GameSimulation, fighter: FighterState, ...rest: unknown[]) {
      const created = original.call(this, fighter, ...rest) as boolean;
      if (rec && created) rec.tallies[fighter.team].w.counterOrbsCreated += 1;
      return created;
    },
  );
  hook('spawnProjectile', (original) =>
    function (this: GameSimulation, fighter: FighterState, ...rest: unknown[]) {
      const proj = original.call(this, fighter, ...rest) as Projectile;
      if (rec) {
        const credit: Credit = { team: fighter.team, slot: slotOfShot(fighter, proj) };
        shotOf.set(proj, credit);
        rec.tallies[credit.team][credit.slot].shots += 1;
        if (proj.isCounterOrb) rec.tallies[credit.team][credit.slot].counterOrbsFired += 1;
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
        shotOf.set(proj, { team: winion.ownerTeam, slot: 'w' });
        rec.tallies[winion.ownerTeam].w.shots += 1;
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
  for (const [name, slot] of [
    ['aegisParryProjectile', 'w'],
    ['flickProjectile', 'w'],
    ['rageParryProjectile', 'e'],
  ] as const) {
    hook(name, (original) =>
      function (this: GameSimulation, proj: Projectile, defender: FighterState, ...rest: unknown[]) {
        const result = original.call(this, proj, defender, ...rest);
        if (rec) {
          shotOf.set(proj, { team: defender.team, slot });
          returned.add(proj);
          rec.tallies[defender.team][slot].blocks += 1;
        }
        return result;
      },
    );
  }
  hook('dealDamage', (original) =>
    function (this: GameSimulation, attacker: FighterState, ...rest: unknown[]) {
      const dealt = original.call(this, attacker, ...rest) as number;
      if (rec) {
        if (source && source.team === attacker.team) {
          creditDamage(source, dealt);
          if (inSunrayFighterTick && source.slot === 'e') {
            rec.tallies[source.team].e.sunrayHits += 1;
          }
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
      const credit = rec ? creditOfShot(proj) : null;
      if (rec) {
        if (credit) {
          creditDamage(credit, unclaimed);
          if (proj.isCounterOrb && !returned.has(proj)) {
            rec.tallies[credit.team][credit.slot].counterOrbDamage += unclaimed;
          }
          if (!touched.has(proj) && !returned.has(proj)) {
            rec.tallies[credit.team][credit.slot].shotsHit += 1;
            if (proj.isCounterOrb) rec.tallies[credit.team][credit.slot].counterOrbHits += 1;
            // A Skeleton Ball that hit already counts: the Skeleton it bursts into striking later is the same shot
            if (proj.isSkeletonBall) skeletonBallHits.add(proj.id);
          }
          touched.add(proj);
        } else rec.unattributed += unclaimed;
        unclaimed = 0;
      }
      return within(original, this, [proj, target, ...rest], credit);
    },
  );
  hook('stun', (original) =>
    function (this: GameSimulation, target: FighterState, durationSec: number, ...rest: unknown[]) {
      const dashing = target.boarDashingMid || target.boarDashingHome;
      if (rec && source && source.team !== target.team && !dashing) {
        rec.tallies[source.team][source.slot].cc += durationSec;
      }
      return original.call(this, target, durationSec, ...rest);
    },
  );
  hook('yarnPatchTangle', (original) =>
    function (this: GameSimulation, cat: FighterState, target: FighterState, dt: number, ...rest: unknown[]) {
      if (rec && !isBoarRageDashing(target)) rec.tallies[cat.team].e.cc += dt;
      return within(original, this, [cat, target, dt, ...rest], { team: cat.team, slot: 'e' });
    },
  );
  hook('mudPuddleSlow', (original) =>
    function (this: GameSimulation, boar: FighterState, target: FighterState, dt: number, ...rest: unknown[]) {
      if (rec && !isBoarRageDashing(target)) rec.tallies[boar.team].e.cc += dt;
      return original.call(this, boar, target, dt, ...rest);
    },
  );
  // Skills whose own code deals the damage (no projectile)
  hook('landTentacle', (original) =>
    function (this: GameSimulation, hen: FighterState, ...rest: unknown[]) {
      return within(original, this, [hen, ...rest], { team: hen.team, slot: 'e' });
    },
  );
  hook('sunrayTick', (original) =>
    function (this: GameSimulation, sun: FighterState, ...rest: unknown[]) {
      return within(original, this, [sun, ...rest], { team: sun.team, slot: 'e' });
    },
  );
  hook('sunrayTickFighter', (original) =>
    function (this: GameSimulation, sun: FighterState, ...rest: unknown[]) {
      const prev = inSunrayFighterTick;
      inSunrayFighterTick = true;
      try {
        return original.call(this, sun, ...rest);
      } finally {
        inSunrayFighterTick = prev;
      }
    },
  );
  hook('resolveGodsHand', (original) =>
    function (this: GameSimulation, gk: FighterState, ...rest: unknown[]) {
      return within(original, this, [gk, ...rest], { team: gk.team, slot: 'e' });
    },
  );
  // Hellfire's burn on a fighter: Demzo's E, or the skill that parried the column back
  hook('hellfireBurnHit', (original) =>
    function (this: GameSimulation, owner: FighterState, ...rest: unknown[]) {
      const slot: Slot = owner.warriorId === 'gods_knight' ? 'w' : 'e';
      return within(original, this, [owner, ...rest], { team: owner.team, slot });
    },
  );
  // God's Hand's wall slam lands when the throw ends
  hook('updateKnockback', (original) =>
    function (this: GameSimulation, fighter: FighterState, ...rest: unknown[]) {
      return within(original, this, [fighter, ...rest], { team: otherTeam(fighter.team), slot: 'e' });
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
          if (attacker.warriorId === 'boar') creditDamage({ team: attacker.team, slot: 'e' }, lost);
          else rec.unattributed += lost;
        }
      }
      return result;
    },
  );
  // Skelly Belly's skeletons swing in melee: credited to the skill that made each one (Q ball,
  // W wall crumbling, E revive); a Q ball counts as a hit once its skeleton strikes
  hook('skeletonSwingHit', (original) =>
    function (this: GameSimulation, owner: FighterState, target: FighterState, skel: Skeleton, ...rest: unknown[]) {
      const credit: Credit = { team: owner.team, slot: skel.sourceSlot };
      if (rec && skel.sourceSlot === 'q' && skel.sourceProjId > 0 && !skeletonBallHits.has(skel.sourceProjId)) {
        skeletonBallHits.add(skel.sourceProjId);
        rec.tallies[owner.team].q.shotsHit += 1;
      }
      return within(original, this, [owner, target, skel, ...rest], credit);
    },
  );
  hook('noteSkillCast', (original) =>
    function (this: GameSimulation, fighter: FighterState, slot: 'w' | 'e', ...rest: unknown[]) {
      if (rec) {
        closeCast(fighter.team, slot);
        rec.tallies[fighter.team][slot].casts += 1;
        rec.open[fighter.team][slot] = true;
      }
      return original.call(this, fighter, slot, ...rest);
    },
  );
}

/** Soaks, heals, HP costs and the stops the engine only announces as events */
function recordEvent(event: SimEvent, warriors: readonly [string, string]): void {
  if (!rec) return;
  const t = rec.tallies;
  switch (event.type) {
    case 'hide_armor':
      t[event.team].w.hp += event.absorbed;
      break;
    case 'rage_shield':
      t[event.team].e.hp += event.absorbed;
      break;
    case 'soul_eat':
      t[event.team].w.hp += event.hpGained;
      t[event.team].w.blocks += 1;
      break;
    case 'sunray_gulp_tick':
      t[event.team].w.hp += event.hpGained;
      break;
    case 'sunray_gulp_start':
      t[event.team].w.blocks += 1;
      break;
    case 'witch_heal':
      t[event.team][event.label === 'WINION' ? 'w' : 'e'].hp += event.amount;
      break;
    case 'cat_leap_heal':
      t[event.team].e.hp += event.amount;
      break;
    case 'hp_cost':
      t[event.team][event.label === 'RITUAL' ? 'e' : 'w'].hp -= event.amount;
      break;
    case 'wind_burn': {
      // `team` owns what burned up: the Sun is the other side. A Skeleton Ball the wind burns away
      // counts here once (its Skeleton popping out after, 'skelly_ball_land' cause 'solar_wind', is no
      // second block)
      const sun = otherTeam(event.team);
      if (warriors[sun] === 'sun') t[sun].w.blocks += 1;
      break;
    }
    case 'winion_death':
      if (!event.expired) t[event.team].w.blocks += 1;
      break;
    case 'bone_wall_hit':
      t[event.team].w.blocks += 1;
      break;
    case 'bone_wall_break':
      // The hit that broke it (a wall that just ran out of time stopped nothing more)
      if (!event.expired) t[event.team].w.blocks += 1;
      break;
    // (A Skeleton Ball's 'skelly_ball_land' counts no block: a Solar Wind's burn counts on its
    // 'wind_burn', a Bone Wall, a Mr. Eyeball and a Soul Siphon on their own events, and a Divine Aegis
    // sends it back through the counted parry hook)
    case 'skull_cremated': {
      const demzo = otherTeam(event.team);
      if (warriors[demzo] === 'demzo') t[demzo].e.blocks += 1;
      break;
    }
    case 'dodge':
      // A hit Fastboy blinks out of is his W (Quick Step)'s; the rest are balls passing under an
      // airborne / dashing fighter: Cat Leap, Boar's Rage dash
      if (event.by === 'quick_step') t[event.team].w.blocks += 1;
      else t[event.team].e.blocks += 1;
      break;
    case 'shield_deflect':
    case 'tentacle_deflect':
      // Balls are counted by the parry hooks; a knocked-aside Sunray only shows here
      if (event.kind === 'sunray') {
        t[event.team][event.type === 'shield_deflect' && event.by === 'boar_rage' ? 'e' : 'w'].blocks += 1;
      }
      break;
    default:
      break;
  }
}

// =====================================================================================
// One match
// =====================================================================================

interface MatchResult {
  index: number;
  winner: Team | 'draw';
  /** Per team, per skill (unchanged matches only) */
  tallies: [TeamTallies, TeamTallies] | null;
  unattributed: number;
}

function aiView(state: Readonly<GameState>, noiseShift: number): Readonly<GameState> {
  if (noiseShift === 0 || state.tick < NOISE_SHIFT_FROM_TICK) return state;
  return { ...state, tick: state.tick + noiseShift };
}

/**
 * Switches a skill off for the whole match: Classic and every E by holding its button up;
 * Auto Q / W (cast by the game itself) by emptying the kit's own cast for this match.
 * Returns the undo.
 */
function switchOff(job: MatchJob): () => void {
  const off = job.off;
  if (!off) return () => {};
  const def = getWarriorDefinition(job.warriors[off.team]);
  if (off.slot === 'e') {
    const enabled = def.ultimate.enabled;
    def.ultimate.enabled = false;
    return () => {
      def.ultimate.enabled = enabled;
    };
  }
  if (job.mode === 'classic') return () => {};
  if (off.slot === 'q') {
    const cycle = def.onAutoAttackCycle;
    def.onAutoAttackCycle = () => {};
    return () => {
      def.onAutoAttackCycle = cycle;
    };
  }
  const secondary = def.secondary;
  if (!secondary) return () => {};
  const onUse = secondary.onUse;
  secondary.onUse = () => false;
  return () => {
    secondary.onUse = onUse;
  };
}

function playMatch(job: MatchJob): MatchResult {
  installHooks();
  const { warriors, mode, difficulty, noiseShift, off } = job;
  const aiInput = job.ai === 'scripted' ? computeHeuristicAiInput : computeAiInput;
  const undo = switchOff(job);
  rec = off === null ? newRecorder() : null;
  unclaimed = 0;
  source = null;
  inSunrayFighterTick = false;
  skeletonBallHits.clear();
  try {
    const sim = new GameSimulation(warriors);
    sim.reset(warriors, 'countdown', mode);
    if (off) {
      sim.setSkillEnabled(off.team, off.slot, false);
    }
    if (off?.slot === 'w') {
      // Iron Hide is on from the start: without W, Boar never has it
      const fighter = sim.getState().fighters[off.team];
      if (fighter.hideState === 'up') {
        fighter.hideState = 'off';
        fighter.hideArmor = 0;
      }
    }
    const maxSteps = Math.ceil(((COUNTDOWN_SEC + MATCH_DURATION_SEC) / SIMULATION_STEP_SEC) * 4);
    let steps = 0;
    // Held W skills (they go up and wait for a hit) are counted each time they go up (an armed Quick
    // Step that goes off is down again at once: one arm, one cast)
    const armed = (f: FighterState) =>
      f.gkShieldUp || f.tentacleFlickArmed || f.sunWindArmed || f.quickStepArmed || f.hideState === 'up';
    const wasArmed = sim.getState().fighters.map(armed);
    while (sim.getState().status === 'playing') {
      if (++steps > maxSteps) throw new Error(`Match #${job.index} (${warriors.join(' vs ')}, ${mode}/${difficulty}) never ended`);
      const live = sim.getState();
      let inputs: [PlayerInput, PlayerInput];
      if (live.hitstopTimer > 0 || live.phase !== 'playing') {
        inputs = [createEmptyPlayerInput(), createEmptyPlayerInput()];
      } else {
        const view = aiView(live, noiseShift);
        inputs = [aiInput(view, 0, SIMULATION_STEP_SEC, difficulty), aiInput(view, 1, SIMULATION_STEP_SEC, difficulty)];
        if (off) {
          const held = { ...inputs[off.team] };
          if (off.slot === 'e') held.ult = false;
          else if (mode === 'classic') held[off.slot] = false;
          inputs[off.team] = held;
        }
      }
      sim.stepWithInputs(inputs, SIMULATION_STEP_SEC);
      const events = sim.drainEvents();
      if (rec) {
        for (const event of events) recordEvent(event, warriors);
        rec.unattributed += unclaimed;
        unclaimed = 0;
        for (const team of [0, 1] as const) {
          const up = armed(sim.getState().fighters[team]);
          if (up && !wasArmed[team]) rec.tallies[team].w.arms += 1;
          wasArmed[team] = up;
        }
      }
    }
    const end = sim.getState();
    if (rec) for (const team of [0, 1] as const) for (const slot of SLOTS) closeCast(team, slot);
    return {
      index: job.index,
      winner: end.winner ?? 'draw',
      tallies: rec ? rec.tallies : null,
      unattributed: rec ? rec.unattributed : 0,
    };
  } finally {
    undo();
    rec = null;
    inSunrayFighterTick = false;
    source = null;
    unclaimed = 0;
  }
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

function runInWorkers(jobs: MatchJob[], threads: number, onProgress: (done: number) => void): Promise<MatchResult[]> {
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
      const chunk = jobs.slice(next, next + CHUNK_SIZE);
      next += chunk.length;
      worker.postMessage(chunk);
    };
    const fail = (error: unknown) => {
      if (failed) return;
      failed = true;
      for (const w of workers) void w.terminate();
      reject(error instanceof Error ? error : new Error(String(error)));
    };
    const count = Math.min(threads, Math.ceil(jobs.length / CHUNK_SIZE));
    for (let i = 0; i < count; i++) {
      const worker = new Worker(new URL(import.meta.url), { workerData: { skillSimWorker: true } });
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
if (!isMainThread && (workerData as { skillSimWorker?: boolean } | null)?.skillSimWorker && parentPort) {
  const port = parentPort;
  // A stale trainedWeights.json is reported once, by the main thread
  quietTrainedWeightsNotes();
  const weights = loadTrainedWeights();
  port.on('message', (chunk: MatchJob[]) => {
    void weights.then(() => port.postMessage(chunk.map(playMatch)));
  });
}

// =====================================================================================
// Numbers per skill
// =====================================================================================

/** One warrior's one skill in one mode, over one difficulty or all the chosen ones */
interface SkillNumbers {
  /** Unchanged matches this warrior played */
  games: number;
  total: SkillTally;
  /** Win rate (draw = half) with every skill, in 0..1 */
  winWith: number;
  /** POINTS (null: no replays) */
  worth: Worth | null;
}

/** One warrior's one skill in one mode */
interface SkillSummary {
  mode: GameplayMode;
  warriorId: string;
  slot: Slot;
  skill: string;
  /** Every chosen difficulty together */
  all: SkillNumbers;
  /** Each chosen difficulty on its own */
  byDifficulty: Partial<Record<AiDifficulty, SkillNumbers>>;
}

interface Worth {
  /** Win rate with every skill minus without this one, in win-rate points */
  points: number;
  /** One standard error of `points` */
  error: number;
  /** Win rate without it, 0..1 */
  winWithout: number;
  pairs: number;
}

const score = (winner: Team | 'draw', team: Team) => (winner === 'draw' ? 0.5 : winner === team ? 1 : 0);

function worthOf(diffs: number[], without: number[]): Worth | null {
  const n = diffs.length;
  if (n === 0) return null;
  const mean = diffs.reduce((s, d) => s + d, 0) / n;
  const variance = n > 1 ? diffs.reduce((s, d) => s + (d - mean) ** 2, 0) / (n - 1) : 0;
  return {
    points: mean * 100,
    error: Math.sqrt(variance / n) * 100,
    winWithout: without.reduce((s, v) => s + v, 0) / n,
    pairs: n,
  };
}

function summarize(jobs: MatchJob[], results: MatchResult[], options: SkillOptions): SkillSummary[] {
  const summaries: SkillSummary[] = [];
  for (const mode of options.modes) {
    for (const warriorId of options.warriors) {
      for (const slot of SLOTS) {
        const skill = skillName(warriorId, slot, mode);
        if (skill === null) continue;
        // Every number of this skill over the matches of one difficulty (null: all of them)
        const numbersFor = (difficulty: AiDifficulty | null): SkillNumbers => {
          const total = emptyTally();
          let games = 0;
          let wins = 0;
          const diffs: number[] = [];
          const without: number[] = [];
          for (const job of jobs) {
            if (job.mode !== mode || (difficulty !== null && job.difficulty !== difficulty)) continue;
            const result = results[job.index - 1];
            if (job.off === null) {
              const team = job.warriors[0] === warriorId ? 0 : job.warriors[1] === warriorId ? 1 : null;
              if (team === null || !result.tallies) continue;
              games += 1;
              wins += score(result.winner, team);
              const tally = result.tallies[team][slot];
              for (const key of Object.keys(total) as (keyof SkillTally)[]) total[key] += tally[key];
            } else if (job.off.slot === slot && job.warriors[job.off.team] === warriorId) {
              const base = results[job.baseIndex - 1];
              const team = job.off.team;
              diffs.push(score(base.winner, team) - score(result.winner, team));
              without.push(score(result.winner, team));
            }
          }
          return { games, total, winWith: games === 0 ? 0 : wins / games, worth: worthOf(diffs, without) };
        };
        const byDifficulty: Partial<Record<AiDifficulty, SkillNumbers>> = {};
        for (const difficulty of options.difficulties) byDifficulty[difficulty] = numbersFor(difficulty);
        summaries.push({ mode, warriorId, slot, skill, all: numbersFor(null), byDifficulty });
      }
    }
  }
  return summaries;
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
const modeLabel = (mode: GameplayMode) => (mode === 'standard' ? 'Auto' : 'Classic');
const modeTitle = (mode: GameplayMode) => (mode === 'standard' ? 'AUTO (STANDARD)' : 'CLASSIC');

/** Per-game value, or a dot when the skill never does it */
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

/** The Q, W and E tables of one mode, with each skill's numbers from `pick` (one difficulty, or all) */
function printSlotTables(
  inMode: readonly SkillSummary[],
  pick: (s: SkillSummary) => SkillNumbers | undefined,
  worth: boolean,
): void {
  for (const slot of SLOTS) {
    const rows = inMode
      .filter((s) => s.slot === slot)
      .flatMap((s) => {
        const n = pick(s);
        return n ? [{ s, n }] : [];
      });
    if (rows.length === 0) continue;
    const dmgPerGame = (n: SkillNumbers) => (n.games === 0 ? 0 : n.total.damage / n.games);
    rows.sort((a, b) => (worth ? (b.n.worth?.points ?? 0) - (a.n.worth?.points ?? 0) : dmgPerGame(b.n) - dmgPerGame(a.n)));
    console.log();
    console.log(bold(`  ${SLOT_TITLES[slot]}`));
    const headers = ['WARRIOR', 'SKILL'];
    if (worth) headers.push('POINTS', '±', 'WIN%  ALL → OFF');
    headers.push('USES/G', 'DMG/G', 'DMG/USE', 'HIT%', 'CC S/G', 'BLKS/G', 'HP/G');
    printTable(
      headers,
      rows.map(({ s, n }) => {
        const uses = usesOf(slot, n);
        const row = [warriorName(s.warriorId), s.skill];
        if (worth) {
          row.push(
            points(n.worth),
            n.worth ? dim(n.worth.error.toFixed(0)) : dim('—'),
            n.worth ? `${Math.round(n.winWith * 100)}% → ${Math.round(n.worth.winWithout * 100)}%` : dim('—'),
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
        );
        return row;
      }),
      2,
    );
  }
}

function printReport(summaries: SkillSummary[], options: SkillOptions): void {
  const { difficulties } = options;
  for (const mode of options.modes) {
    const inMode = summaries.filter((s) => s.mode === mode);
    // One set of tables per difficulty: every stat on that difficulty alone
    for (const difficulty of difficulties) {
      const gamesEach = inMode[0]?.byDifficulty[difficulty]?.games ?? 0;
      printSection(`${modeTitle(mode)} · ${difficulty.toUpperCase()} · SKILL REPORT`, `${num(gamesEach)} games per warrior`);
      printSlotTables(inMode, (s) => s.byDifficulty[difficulty], options.worth);
    }
    if (difficulties.length > 1) {
      // ...then every difficulty together, and the overviews by difficulty
      printSection(
        `${modeTitle(mode)} · ALL DIFFICULTIES · SKILL REPORT`,
        `${difficulties.join(', ')} · ${num(inMode[0]?.all.games ?? 0)} games per warrior`,
      );
      printSlotTables(inMode, (s) => s.all, options.worth);
      if (options.worth) {
        console.log();
        console.log(bold('  POINTS BY DIFFICULTY') + dim('  (every skill, most valuable first)'));
        const ranked = [...inMode].sort((a, b) => (b.all.worth?.points ?? 0) - (a.all.worth?.points ?? 0));
        printTable(
          ['SKILL', ...difficulties.map((d) => d.toUpperCase()), 'ALL'],
          ranked.map((s) => [
            `${warriorName(s.warriorId)} · ${s.skill} ${dim(`(${s.slot.toUpperCase()})`)}`,
            ...difficulties.map((d) => points(s.byDifficulty[d]?.worth)),
            points(s.all.worth),
          ]),
        );
      }
      // Blocks by difficulty: every skill that stopped anything, most blocks first
      const blocksPerGame = (n: SkillNumbers | undefined) => (n && n.games > 0 ? n.total.blocks / n.games : 0);
      const blockers = inMode.filter((s) => s.all.total.blocks > 0).sort((a, b) => blocksPerGame(b.all) - blocksPerGame(a.all));
      if (blockers.length > 0) {
        console.log();
        console.log(bold('  BLKS/G BY DIFFICULTY') + dim('  (enemy shots or beams stopped per game, most first)'));
        printTable(
          ['SKILL', ...difficulties.map((d) => d.toUpperCase()), 'ALL'],
          blockers.map((s) => [
            `${warriorName(s.warriorId)} · ${s.skill} ${dim(`(${s.slot.toUpperCase()})`)}`,
            ...difficulties.map((d) => perGame(s.byDifficulty[d]?.total.blocks ?? 0, s.byDifficulty[d]?.games ?? 0)),
            perGame(s.all.total.blocks, s.all.games),
          ]),
        );
      }
    }
    const sunQ = inMode.find((s) => s.warriorId === 'sun' && s.slot === 'q');
    const sunW = inMode.find((s) => s.warriorId === 'sun' && s.slot === 'w');
    const sunE = inMode.find((s) => s.warriorId === 'sun' && s.slot === 'e');
    if (sunQ && sunW && sunE) {
      const diagRow = (
        label: string,
        qn: SkillNumbers | undefined,
        wn: SkillNumbers | undefined,
        en: SkillNumbers | undefined,
      ): string[] => {
        if (!qn || !wn || !en || qn.games === 0) {
          return [label, ...Array.from({ length: 12 }, () => dim('·'))];
        }
        const wc = wn.total.counterOrbsCreated;
        const wf = wn.total.counterOrbsFired;
        const wh = wn.total.counterOrbHits;
        const wd = wn.total.counterOrbDamage;
        const qc = qn.total.counterOrbsCreated;
        const qf = qn.total.counterOrbsFired;
        const qh = qn.total.counterOrbHits;
        const qd = qn.total.counterOrbDamage;
        const nf = Math.max(0, qn.total.shots - qf);
        const nh = Math.max(0, qn.total.shotsHit - qh);
        const wHitPct = wf > 0 ? `${Math.round((wh / wf) * 100)}%` : dim('·');
        const qHitPct = qf > 0 ? `${Math.round((qh / qf) * 100)}%` : dim('·');
        const nHitPct = nf > 0 ? `${Math.round((nh / nf) * 100)}%` : dim('·');
        const avgRayHits = en.total.casts > 0 ? (en.total.sunrayHits / en.total.casts).toFixed(2) : dim('·');
        return [
          label,
          perGame(wc, wn.games),
          perGame(wf, wn.games),
          wHitPct,
          perGame(wd, wn.games),
          perGame(qc, qn.games),
          perGame(qf, qn.games),
          qHitPct,
          perGame(qd, qn.games),
          perGame(nf, qn.games),
          nHitPct,
          avgRayHits,
          perGame(en.total.damage, en.games),
        ];
      };
      console.log();
      console.log(
        bold('  SUN DIAGNOSTICS') +
          dim('  (W-born Solar Wind burns vs Q-born Sunray cooldown orbs, neutral Q & Sunray hits/cast)'),
      );
      const diagRows = difficulties.map((d) =>
        diagRow(d.toUpperCase(), sunQ.byDifficulty[d], sunW.byDifficulty[d], sunE.byDifficulty[d]),
      );
      if (difficulties.length > 1) diagRows.push(diagRow('ALL', sunQ.all, sunW.all, sunE.all));
      printTable(
        [
          'DIFF',
          'W-CRT/G',
          'W-FIR/G',
          'W-HIT%',
          'W-DMG/G',
          'Q-CRT/G',
          'Q-FIR/G',
          'Q-HIT%',
          'Q-DMG/G',
          'NEUT Q/G',
          'N-HIT%',
          'RAY H/C',
          'RAY DMG',
        ],
        diagRows,
      );
    }
  }
  console.log();
  if (options.worth) {
    console.log(
      dim(
        '  POINTS = win rate with every skill minus with this one switched off (same matches replayed).\n' +
          '  ± = one standard error: a gap smaller than about twice it can be noise (add games with -n).',
      ),
    );
  }
  console.log(
    dim('  Per game (/G) numbers come from the unchanged matches; BLKS = enemy shots or beams it stopped. npm run skills -- --help explains each column.'),
  );
}

function progressBar(done: number, total: number, width = 30): string {
  const filled = Math.round((done / total) * width);
  return '█'.repeat(filled) + dim('░'.repeat(width - filled));
}

// =====================================================================================
// Main
// =====================================================================================

export async function main(argv: string[]): Promise<number> {
  await loadTrainedWeights();
  let options: SkillOptions | null;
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
  try {
    installHooks();
  } catch (error) {
    console.error(red(`Error: ${(error as Error).message}`));
    return 1;
  }

  const jobs = buildJobs(options);
  const baseCount = jobs.filter((j) => j.off === null).length;
  const threads = Math.min(options.threads, Math.ceil(jobs.length / CHUNK_SIZE));
  const trained = options.ai === 'trained' || (options.ai === 'game' && hasTrainedPolicyWeights());

  console.log();
  console.log(bold(cyan('  DODGEBALL WARRIORS · SKILL REPORT')));
  console.log(
    `  ${bold(`${num(options.games)} games per matchup`)} on ${options.modes.map(modeLabel).join(' + ')} × ` +
      `${options.difficulties.join(', ')} = ${num(baseCount)} matches` +
      (options.worth ? ` + ${num(jobs.length - baseCount)} replays with one skill switched off` : ''),
  );
  console.log(
    dim(
      `  ${options.warriors.length} warriors · ${trained ? 'trained network AI' : 'scripted AI'} · seed ${options.seed} · ` +
        `${threads} thread${threads === 1 ? '' : 's'}`,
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
    results = threads <= 1 ? runInline(jobs, showProgress) : await runInWorkers(jobs, threads, showProgress);
  } catch (error) {
    if (process.stdout.isTTY) process.stdout.write('\r\x1b[2K');
    console.error(red(`  Simulation failed: ${(error as Error).message}`));
    return 1;
  }
  const elapsed = (performance.now() - started) / 1000;
  if (process.stdout.isTTY) process.stdout.write('\r\x1b[2K');
  console.log(`  ${green('✓')} ${num(results.length)} matches ${dim(`in ${elapsed.toFixed(1)}s on ${threads} thread${threads === 1 ? '' : 's'}`)}`);

  const summaries = summarize(jobs, results, options);
  printReport(summaries, options);

  // Damage the hooks could not tie to a skill: a sign the engine changed under them
  const unattributed = results.reduce((s, r) => s + r.unattributed, 0);
  const dealt = summaries.reduce((s, x) => s + x.all.total.damage, 0);
  if (unattributed > dealt * 0.005) {
    console.log(red(`  ${num(Math.round(unattributed))} damage could not be credited to a skill: check the hooks in scripts/skill-sim.ts`));
  }

  if (options.json) {
    // Each skill's numbers over all chosen difficulties, and the same numbers per difficulty
    const numbersJson = (n: SkillNumbers) => ({
      games: n.games,
      winWith: n.winWith,
      worth: n.worth,
      perGame: Object.fromEntries(
        (Object.keys(n.total) as (keyof SkillTally)[]).map((key) => [key, n.games === 0 ? 0 : n.total[key] / n.games]),
      ),
    });
    const skills = summaries.map((s) => ({
      mode: s.mode,
      warrior: s.warriorId,
      slot: s.slot,
      skill: s.skill,
      ...numbersJson(s.all),
      byDifficulty: Object.fromEntries(
        Object.entries(s.byDifficulty).map(([difficulty, n]) => [difficulty, numbersJson(n)]),
      ),
    }));
    const { games, modes, difficulties, warriors, seed, ai, worth } = options;
    writeFileSync(
      options.json,
      JSON.stringify({ generatedAt: new Date().toISOString(), options: { games, modes, difficulties, warriors, seed, ai, worth }, skills }, null, 2) + '\n',
    );
    console.log(dim(`  Wrote every skill's numbers to ${options.json}`));
  }
  console.log(dim(`  Simulated ${num(results.length)} matches in ${elapsed.toFixed(1)}s.`));
  console.log();
  return 0;
}
