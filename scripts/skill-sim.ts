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
 *
 * Under the tables, the DIAGNOSTICS blocks (DIAG_TABLES) break the multi-part skills down. They
 * only read the matches: nothing in them changes a match or a number of the main tables.
 *
 * With --subskills, the matches are played once more for each part of a multi-part skill (SUB_SKILLS)
 * with that part alone switched off, for its own POINTS. Those replays come after all the others and
 * feed the SUB-MECHANIC POINTS tables only.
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
import { isBoarRageDashing, isBoarRaging } from '../src/engine/warriors/boar';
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
  SkullMarker,
  SubSkillId,
  SunOrbOrigin,
  Team,
  Winion,
} from '../src/engine/types';
import { getWarriorDefinition, PLAYABLE_WARRIOR_IDS } from '../src/engine/warriors/registry';
import { sunShrapnelVisual } from '../src/engine/warriors/sun';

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
  /** Also replay their matches with each of their sub-mechanics switched off (SUB-MECHANIC POINTS); roster order */
  subSkills: string[];
  json: string | null;
}

const defaultThreads = () => Math.max(1, Math.min(16, availableParallelism() - 1));

export const helpText = (): string => `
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
      --subskills[=<list>]   also replay with each part of a multi-part skill switched off on its own
                             (SUB-MECHANIC POINTS; about twice as long): every warrior's
                             ${Object.keys(SUB_SKILLS).length} parts, or only the listed warriors' (--subskills=sun,skelly_belly)
      --json <file>          also write every skill's numbers to a JSON file
  -h, --help                 this help

What the columns mean (per game, from the matches where nothing is switched off):
  POINTS       win rate with every skill minus win rate with this one switched off
               (same matches replayed; a draw counts as half a win). ± = one standard
               error: about 2 reruns in 3 with another seed land within it. Gray = under
               twice its ±: it can be noise.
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

Below them, the DIAGNOSTICS tables break the multi-part skills down, one row per difficulty.
"·" = it never happened, "—" = not measured.
${diagnosticsHelp()}

Switching a skill off: Q never throws (in Auto that also stops the throws other skills ride
on: Speed of Sound bolts, raging boulders), W never casts (Boar starts without his Iron
Hide), E is never pressed. The AI still plays as if it had the skill.

${subSkillsHelp()}

Examples:
  npm run skills
  npm run skills -- --standard -d perfect
  npm run skills -- -w cat,boar,witch -n 20
  npm run skills -- --no-worth
  npm run skills -- --subskills=sun -d perfect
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
    // (parseArgs has no option with an optional value: --subskills on its own means every warrior's)
    args: argv.map((arg) => (arg === '--subskills' ? '--subskills=all' : arg)),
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
      subskills: { type: 'string' },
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

  // (`npm run skills --subskills` without the `--`: npm_config_subskills=true, or the list)
  const askedSubSkills = values.subskills ?? process.env.npm_config_subskills?.replace(/^true$/, 'all');
  const subSkillWarriors = askedSubSkills === undefined ? [] : parseList(askedSubSkills, PLAYABLE_WARRIOR_IDS, '--subskills warrior');
  const missing = subSkillWarriors.filter((id) => !warriors.includes(id));
  if (missing.length > 0 && subSkillWarriors.length < PLAYABLE_WARRIOR_IDS.length) {
    throw new Error(`--subskills: ${missing.join(', ')} not among the --warriors playing`);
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
    subSkills: warriors.filter((id) => subSkillWarriors.includes(id)),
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

/** One part of a multi-part skill, switched off on its own by --subskills */
interface SubSkill {
  warriorId: string;
  /** The skill it is part of */
  slot: Slot;
  name: string;
  /** What is left of the skill without it (its line in --help) */
  off: string;
}

/** Every sub-mechanic, by the engine's own switch for it (GameSimulationOptions.disabledSubSkills) */
export const SUB_SKILLS: Readonly<Record<SubSkillId, SubSkill>> = {
  sun_burnt_orbs: { warriorId: 'sun', slot: 'w', name: 'Burnt Counter Orbs', off: 'Solar Wind burns shots up but stores no Burnt Solar Orbs (so none ever fuses)' },
  sun_sunray_orbs: { warriorId: 'sun', slot: 'e', name: 'Sunray Counter Orbs', off: "Sunray stores no counter-orbs, so none ever fuses (Q's cooldown runs through it as usual)" },
  sun_fused_orbs: { warriorId: 'sun', slot: 'w', name: 'Fused Counter Orbs', off: 'Sunray and Burnt orbs never fuse: they orbit side by side, and a full ring takes no more of either (Q stays ready)' },
  sun_neutral_orb: { warriorId: 'sun', slot: 'q', name: 'Neutral Solar Orb', off: 'no hand-thrown Solar Orbs; every kind of counter-orb as usual' },
  sun_sunray_beam_dmg: { warriorId: 'sun', slot: 'e', name: 'Sunray Beam', off: 'the beam harms nothing (fighters, Mr. Eyeballs, Bone Walls, Skeletons); its orbs as usual' },
  skelly_ball_direct_dmg: { warriorId: 'skelly_belly', slot: 'q', name: 'Direct Ball Damage', off: 'a ball that hits the opponent deals 0; its Skeleton and skulls as usual' },
  skelly_q_skeletons: { warriorId: 'skelly_belly', slot: 'q', name: 'First-Life Skeletons', off: 'balls leave no Skeleton, whatever stops them (the opponent, a guard, a Solar Wind...)' },
  skelly_backwall_skulls: { warriorId: 'skelly_belly', slot: 'q', name: 'Back-Wall Skulls', off: 'balls shattering on a back wall drop no Skull Marker' },
  skelly_bone_wall_skeletons: { warriorId: 'skelly_belly', slot: 'w', name: 'Bone Wall Skeletons', off: 'Bone Walls leave no Skeletons, broken or timed out' },
  skelly_requiem_wall_pop: { warriorId: 'skelly_belly', slot: 'e', name: 'Bone Wall Pops', off: 'Requiem pops no Skeletons out of standing Bone Walls; it still revives and speeds up' },
  demzo_siphon_attack_scale: { warriorId: 'demzo', slot: 'w', name: 'Attack Size per Soul', off: 'stacks still grow him, not Ember Toss or Hellfire Firestorm' },
  demzo_siphon_heal: { warriorId: 'demzo', slot: 'w', name: 'Heal', off: 'eating a shot or gulping a Sunray heals 0 HP; stacks as usual' },
  demzo_firestorm_burn: { warriorId: 'demzo', slot: 'e', name: 'Lingering Burn', off: 'only the contact ticks: nothing keeps burning (fighters or Bone Walls)' },
  gk_aegis_reflect: { warriorId: 'gods_knight', slot: 'w', name: 'Reflect', off: 'blocked shots are destroyed' },
  gk_hand_cc: { warriorId: 'gods_knight', slot: 'e', name: 'Stun, Throw & Interrupt', off: "the damage alone (an edge punch's wall slam included)" },
  witch_ritual_q_amp: { warriorId: 'witch', slot: 'e', name: 'Hex Bolt Amp', off: 'Hex Bolt is not sped up or aimed; Summon Winion and Mr. Eyeball still are' },
  witch_eyeball_dmg: { warriorId: 'witch', slot: 'w', name: 'Mr. Eyeball Damage', off: "Mr. Eyeball's shots deal 0 to the opponent; it still absorbs shots" },
  boar_rage_heal: { warriorId: 'boar', slot: 'e', name: 'Damage Shield', off: 'no Rage shield, the HP Rage is worth (it heals nothing)' },
  boar_rage_cc: { warriorId: 'boar', slot: 'e', name: 'Mud Puddle Slow', off: "Mud Puddles slow nobody (Rage's only CC)" },
  cat_leap_stun: { warriorId: 'cat', slot: 'e', name: 'Yarn Patch Slow', off: "the Yarn Patch burns but doesn't slow (Cat Leap's only CC: it stuns nobody)" },
  cat_leap_utility: { warriorId: 'cat', slot: 'e', name: 'Dodge & Heal', off: 'attacks hit her in mid-leap as on the ground, and none heals her; the Yarn Patch as usual' },
  hentopius_flick_reflect: { warriorId: 'hentopius', slot: 'w', name: 'Reflect', off: 'flicked shots are destroyed' },
  fastboy_dash_ball_proj: { warriorId: 'fastboy', slot: 'q', name: 'Dash Ball Projectile', off: 'no Dash Balls, during Speed of Sound either (the throw has no dash of its own: as good as Q off)' },
  fastboy_quick_step_dmg: { warriorId: 'fastboy', slot: 'w', name: 'Volt Ball Damage', off: 'the Volt Ball deals 0 to the opponent; the blink and its shockwave as usual' },
};
const SUB_SKILL_IDS = Object.keys(SUB_SKILLS) as SubSkillId[];

/** The sub-mechanics' lines in --help */
function subSkillsHelp(): string {
  const label = (id: SubSkillId) => `${warriorName(SUB_SKILLS[id].warriorId)} (${SUB_SKILLS[id].slot.toUpperCase()}) ${SUB_SKILLS[id].name}`;
  const width = Math.max(...SUB_SKILL_IDS.map((id) => label(id).length));
  return (
    'With --subskills, SUB-MECHANIC POINTS: win rate with everything minus win rate with that one part\n' +
    'switched off (same matches replayed, the rest of the skill untouched). What each one leaves:\n' +
    SUB_SKILL_IDS.map((id) => `  ${label(id).padEnd(width)}  ${SUB_SKILLS[id].off}`).join('\n')
  );
}

// =====================================================================================
// The match list: every pair N times on each mode x difficulty, then (for POINTS) every
// one of those matches again with each skill of each fighter switched off, then (--subskills)
// with each sub-mechanic switched off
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
  /** The skill switched off (null: the unchanged match, or a sub-mechanic replay) */
  off: { team: Team; slot: Slot } | null;
  /** --subskills: the sub-mechanic switched off (these jobs are listed after all the others) */
  sub?: { team: Team; id: SubSkillId };
  /** The unchanged match this one replays (its own index when nothing is switched off) */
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
  const jobs = [...base];
  if (options.worth) {
    for (const job of base) {
      for (const team of [0, 1] as const) {
        for (const slot of SLOTS) {
          if (skillName(job.warriors[team], slot, job.mode) === null) continue;
          jobs.push({ ...job, index: jobs.length + 1, off: { team, slot }, baseIndex: job.index });
        }
      }
    }
  }
  for (const job of base) {
    for (const team of [0, 1] as const) {
      if (!options.subSkills.includes(job.warriors[team])) continue;
      for (const id of SUB_SKILL_IDS) {
        if (SUB_SKILLS[id].warriorId !== job.warriors[team]) continue;
        jobs.push({ ...job, index: jobs.length + 1, sub: { team, id }, baseIndex: job.index });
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
  /**
   * Sun diagnostic, on W only: Fused Orbs formed on the ring, launched, that hit, and their HP damage (their
   * shrapnel's included). Subsets of W's shots, shotsHit and damage, never also in W's counterOrb numbers above
   */
  fusedOrbsFormed: number;
  fusedOrbsFired: number;
  fusedOrbHits: number;
  fusedOrbDamage: number;
  /** Sun diagnostic: landed Sunray damage ticks on enemy fighters */
  sunrayHits: number;
}

export type TeamTallies = Record<Slot, SkillTally>;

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
  fusedOrbsFormed: 0,
  fusedOrbsFired: 0,
  fusedOrbHits: 0,
  fusedOrbDamage: 0,
  sunrayHits: 0,
});
const emptyTeam = (): TeamTallies => ({ q: emptyTally(), w: emptyTally(), e: emptyTally() });

/**
 * One fighter's sub-mechanics over one match, for the DIAGNOSTICS tables (DIAG_TABLES). Counted beside
 * the SkillTally numbers, never into them. Only plain totals: matches are added up key by key.
 */
export interface DiagTally {
  /** Skelly Belly: Skeleton Balls that hit the opponent themselves, and the damage of those hits */
  ballHits: number;
  ballDamage: number;
  /** ...the first-life Skeletons they burst into, those that struck the opponent, and their damage */
  ballSkeletons: number;
  ballSkeletonsHit: number;
  ballSkeletonDamage: number;
  /** ...those of them out of a ball that hit the opponent */
  onHitSkeletons: number;
  /** Skull Markers dropped, and those of them out of a ball shattering on a back wall */
  skulls: number;
  backWallSkulls: number;
  /** Skull Markers Requiem starts the match with (SKELLY_START_SKULLS): no drop, so never in the two above */
  startSkulls: number;
  /** Bone Walls broken by enemy hits / that ran out of time */
  wallsBroken: number;
  wallsExpired: number;
  /** Bone Wall Skeletons, those that struck the opponent, and their damage */
  wallSkeletons: number;
  wallSkeletonsHit: number;
  wallSkeletonDamage: number;
  /** Skulls Requiem revived, those Skeletons that struck the opponent, and their damage */
  revivedSkeletons: number;
  revivedSkeletonsHit: number;
  revivedSkeletonDamage: number;
  /** Skeletons Requiem made without a skull (out of a standing Bone Wall), and their damage */
  poppedSkeletons: number;
  poppedSkeletonsHit: number;
  poppedSkeletonDamage: number;
  /** Demzo: Q and E casts, his Soul Siphon stacks at each of them (summed), and at the match's end */
  stackCasts: number;
  castStacks: number;
  endStacks: number;
  /** Hellfire Firestorm's contact ticks on the opponent, and the casts that landed 2 or more */
  hellfireTicks: number;
  hellfireMultiCasts: number;
  /** HP the opponent took off this fighter */
  damageTaken: number;
  /** God's Knight: Sacred Sword hits and contact ticks on the opponent; walls, Winions and Skeletons it hit */
  swordTicks: number;
  swordObjects: number;
  /** Divine Aegis / Flick: shots sent back, and those that then hit the opponent */
  reflects: number;
  reflectHits: number;
  /** Witch: ticks played, those with her Ritual Circle up, damage of shots fired under it, HP it drained */
  liveTicks: number;
  ritualTicks: number;
  ritualHexDamage: number;
  ritualEyeballDamage: number;
  ritualHpPaid: number;
  /** Boar: Iron Hide armor put on, and enemy damage it soaked */
  hideGranted: number;
  hideAbsorbed: number;
  /** Rage: shots (and brawls) of it that hit the opponent, and damage that landed on him while raging */
  rageHits: number;
  rageTaken: number;
  /** Cat: Q / W damage on an opponent tangled in her Cat Leap's Yarn Patch */
  tangledDamage: number;
}

const emptyDiag = (): DiagTally => ({
  ballHits: 0,
  ballDamage: 0,
  ballSkeletons: 0,
  ballSkeletonsHit: 0,
  ballSkeletonDamage: 0,
  onHitSkeletons: 0,
  skulls: 0,
  backWallSkulls: 0,
  startSkulls: 0,
  wallsBroken: 0,
  wallsExpired: 0,
  wallSkeletons: 0,
  wallSkeletonsHit: 0,
  wallSkeletonDamage: 0,
  revivedSkeletons: 0,
  revivedSkeletonsHit: 0,
  revivedSkeletonDamage: 0,
  poppedSkeletons: 0,
  poppedSkeletonsHit: 0,
  poppedSkeletonDamage: 0,
  stackCasts: 0,
  castStacks: 0,
  endStacks: 0,
  hellfireTicks: 0,
  hellfireMultiCasts: 0,
  damageTaken: 0,
  swordTicks: 0,
  swordObjects: 0,
  reflects: 0,
  reflectHits: 0,
  liveTicks: 0,
  ritualTicks: 0,
  ritualHexDamage: 0,
  ritualEyeballDamage: 0,
  ritualHpPaid: 0,
  hideGranted: 0,
  hideAbsorbed: 0,
  rageHits: 0,
  rageTaken: 0,
  tangledDamage: 0,
});

/** Adds one tally's totals onto another, key by key */
function addTally<T extends { [K in keyof T]: number }>(total: T, tally: T): void {
  for (const key of Object.keys(total) as (keyof T)[]) total[key] = (total[key] + tally[key]) as T[keyof T];
}

/** Where a Skeleton came from: the DiagTally counters it adds to */
type SkeletonOrigin = 'ballSkeleton' | 'wallSkeleton' | 'revivedSkeleton' | 'poppedSkeleton';

/** Which fighter's which skill */
interface Credit {
  team: Team;
  slot: Slot;
}

/** The match being recorded (null while one that is not plays: see isRecorded) */
interface Recorder {
  tallies: [TeamTallies, TeamTallies];
  diag: [DiagTally, DiagTally];
  /** Every Skeleton by its id: where it came from, and whether it has struck the opponent */
  skeletons: Map<number, { origin: SkeletonOrigin; struck: boolean }>;
  /** The Hellfire Firestorm being cast (its columns appear just before its cast is noted) */
  firestorm: [{ ticks: number } | null, { ticks: number } | null];
  /** Each fighter's Iron Hide armor when the last step ended */
  hideArmor: [number, number];
  /** The match's tick when the last step ended (an impact freeze doesn't advance it) */
  tick: number;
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
/** Diagnostics: shots sent back that have hit since they last were */
const returnedHits = new WeakSet<Projectile>();
/** Burnt Solar Orb / Fused Orb shatter shrapnel -> its reflected parent orb (so a multi-chunk shatter counts as 1 reflectHit) */
const shatterParent = new WeakMap<Projectile, Projectile>();
/** Diagnostics: Hex Bolts and eyeballs fired while the Witch's Ritual Circle was up */
const ritualShots = new WeakSet<Projectile>();
/** Diagnostics: Hellfire column -> its cast */
const firestormOf = new WeakMap<Projectile, { ticks: number }>();
/** Diagnostics: Sacred Sword -> the last Bone Wall it hit */
const swordWall = new WeakMap<Projectile, number>();
/** Diagnostics: the wall a Skeleton Ball is shattering on right now */
let shatteringOn: 'back' | 'side' | null = null;

const flagRow = (): Record<Slot, boolean> => ({ q: false, w: false, e: false });

function newRecorder(): Recorder {
  return {
    tallies: [emptyTeam(), emptyTeam()],
    diag: [emptyDiag(), emptyDiag()],
    skeletons: new Map(),
    firestorm: [null, null],
    hideArmor: [0, 0],
    tick: 0,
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
const warriorIn = (sim: GameSimulation, team: Team): string => sim.getState().fighters[team].warriorId;
/** Everything enemy damage can take off a fighter: HP and Boar's armor layers */
const toughness = (f: FighterState): number => f.hp + f.hideArmor + f.boarRageShield;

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

/** A Fused Orb of Sun's, or a chunk of its shrapnel */
const isFusedShot = (proj: Projectile): boolean =>
  proj.counterOrbOrigin === 'fused' || (proj.isBurntShrapnel === true && proj.visualType === sunShrapnelVisual('fused'));

/** Sun's ring gained an orb (from `slot`'s skill), or one on it fused */
function noteStoredOrb(team: Team, slot: 'q' | 'w', stored: SunOrbOrigin | null): void {
  if (!rec || stored === null) return;
  if (stored === 'fused') rec.tallies[team].w.fusedOrbsFormed += 1;
  else rec.tallies[team][slot].counterOrbsCreated += 1;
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
      const stored = original.call(this, fighter, ...rest) as SunOrbOrigin | null;
      noteStoredOrb(fighter.team, 'q', stored);
      return stored;
    },
  );
  hook('grantSolarWindBurnOrb', (original) =>
    function (this: GameSimulation, fighter: FighterState, ...rest: unknown[]) {
      const stored = original.call(this, fighter, ...rest) as SunOrbOrigin | null;
      noteStoredOrb(fighter.team, 'w', stored);
      return stored;
    },
  );
  hook('spawnProjectile', (original) =>
    function (this: GameSimulation, fighter: FighterState, ...rest: unknown[]) {
      const proj = original.call(this, fighter, ...rest) as Projectile;
      if (rec) {
        const credit: Credit = { team: fighter.team, slot: slotOfShot(fighter, proj) };
        shotOf.set(proj, credit);
        if (!proj.isBurntShrapnel) rec.tallies[credit.team][credit.slot].shots += 1;
        if (proj.isCounterOrb) rec.tallies[credit.team][credit.slot][isFusedShot(proj) ? 'fusedOrbsFired' : 'counterOrbsFired'] += 1;
        if (fighter.witchRitualActive) ritualShots.add(proj);
        if (proj.visualType === 'demzo_ember') noteStacks(fighter);
        if (proj.visualType === 'demzo_hellfire') {
          // Its three columns are one cast
          const cast = (rec.firestorm[fighter.team] ??= { ticks: 0 });
          firestormOf.set(proj, cast);
        }
      }
      return proj;
    },
  );
  hook('shatterBurntSolarOrb', (original) =>
    function (this: GameSimulation, parent: Projectile, ...rest: unknown[]) {
      const spawned = original.call(this, parent, ...rest) as Projectile[];
      if (rec && spawned.length > 0) {
        const parentCredit = creditOfShot(parent);
        const parentReturned = returned.has(parent);
        for (const chunk of spawned) {
          if (parentCredit) shotOf.set(chunk, parentCredit);
          if (parentReturned) {
            returned.add(chunk);
            shatterParent.set(chunk, parent);
          }
        }
      }
      return spawned;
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
        if (this.getState().fighters[winion.ownerTeam].witchRitualActive) ritualShots.add(proj);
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
          shatterParent.delete(proj);
          rec.tallies[defender.team][slot].blocks += 1;
          returnedHits.delete(proj);
          if (slot === 'w') rec.diag[defender.team].reflects += 1;
        }
        return result;
      },
    );
  }
  hook('dealDamage', (original) =>
    function (this: GameSimulation, attacker: FighterState, target: FighterState, ...rest: unknown[]) {
      const raging = rec !== null && isBoarRaging(target);
      const before = raging ? toughness(target) : 0;
      const dealt = original.call(this, attacker, target, ...rest) as number;
      if (rec) {
        const taken = rec.diag[target.team];
        taken.damageTaken += dealt;
        if (raging) taken.rageTaken += before - toughness(target);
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
          noteShotHit(this, proj, target, credit, unclaimed);
          creditDamage(credit, unclaimed);
          if ((proj.isCounterOrb || proj.isBurntShrapnel) && !returned.has(proj)) {
            rec.tallies[credit.team][credit.slot][isFusedShot(proj) ? 'fusedOrbDamage' : 'counterOrbDamage'] += unclaimed;
          }
          if (!proj.isBurntShrapnel && !touched.has(proj) && !returned.has(proj)) {
            rec.tallies[credit.team][credit.slot].shotsHit += 1;
            if (proj.isCounterOrb) rec.tallies[credit.team][credit.slot][isFusedShot(proj) ? 'fusedOrbHits' : 'counterOrbHits'] += 1;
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
  // Hellfire's burn on a fighter: Demzo's E, or the skill that sent the column back (a Divine Aegis or a Flick: W)
  hook('hellfireBurnHit', (original) =>
    function (this: GameSimulation, owner: FighterState, ...rest: unknown[]) {
      const slot: Slot = owner.warriorId === 'gods_knight' || owner.warriorId === 'hentopius' ? 'w' : 'e';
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
          rec.diag[attacker.team].rageHits += 1;
          rec.diag[target.team].damageTaken += lost;
          rec.diag[target.team].rageTaken += lost;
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
      // (read first: its last hit crumbles it)
      const known = rec?.skeletons.get(skel.id);
      const damageBefore = rec ? rec.tallies[credit.team][credit.slot].damage : 0;
      const result = within(original, this, [owner, target, skel, ...rest], credit);
      if (rec && known) {
        const diag = rec.diag[owner.team];
        diag[`${known.origin}Damage`] += rec.tallies[credit.team][credit.slot].damage - damageBefore;
        if (!known.struck) diag[`${known.origin}sHit`] += 1;
        known.struck = true;
      }
      return result;
    },
  );
  // Diagnostics: every Skeleton is made here, for its skill and (E) from a skull or without one
  hook('spawnSkeleton', (original) =>
    function (this: GameSimulation, ownerSlot: number, ...rest: unknown[]) {
      const skel = original.call(this, ownerSlot, ...rest) as Skeleton;
      if (rec) {
        const diag = rec.diag[skel.ownerTeam];
        const origin: SkeletonOrigin =
          skel.sourceSlot === 'q'
            ? 'ballSkeleton'
            : skel.sourceSlot === 'w'
              ? 'wallSkeleton'
              : skel.revived && !skel.noSkull
                ? 'revivedSkeleton'
                : 'poppedSkeleton';
        rec.skeletons.set(skel.id, { origin, struck: false });
        diag[`${origin}s`] += 1;
        // Its ball is in the set already only if the ball itself hit (its Skeleton has yet to strike)
        if (origin === 'ballSkeleton' && skeletonBallHits.has(skel.sourceProjId)) diag.onHitSkeletons += 1;
      }
      return skel;
    },
  );
  hook('shatterSkeletonBall', (original) =>
    function (this: GameSimulation, proj: Projectile, wall: 'back' | 'side', ...rest: unknown[]) {
      shatteringOn = wall;
      try {
        return original.call(this, proj, wall, ...rest);
      } finally {
        shatteringOn = null;
      }
    },
  );
  // Every Skull Marker drop comes through here (null: the skull cap sent it straight to heaven)
  hook('bounceSkullMarker', (original) =>
    function (this: GameSimulation, ...args: unknown[]) {
      const skull = original.apply(this, args) as SkullMarker | null;
      if (rec && skull) {
        rec.diag[skull.ownerTeam].skulls += 1;
        if (shatteringOn === 'back') rec.diag[skull.ownerTeam].backWallSkulls += 1;
      }
      return skull;
    },
  );
  // A Sacred Sword kills each Winion and Skeleton it touches, so each touch is one of them hit
  hook('projectileTouches', (original) =>
    function (this: GameSimulation, proj: Projectile, ...rest: unknown[]) {
      const touches = original.call(this, proj, ...rest) as boolean;
      if (rec && touches && proj.isSword && !returned.has(proj)) rec.diag[proj.ownerTeam].swordObjects += 1;
      return touches;
    },
  );
  // Iron Hide going on: a fresh one is full, one taken off (Classic) goes back on with what it had left
  hook('notifyHide', (original) =>
    function (this: GameSimulation, fighter: FighterState, on: boolean, ...rest: unknown[]) {
      if (rec && on) {
        rec.diag[fighter.team].hideGranted += Math.max(0, fighter.hideArmor - rec.hideArmor[fighter.team]);
        rec.hideArmor[fighter.team] = fighter.hideArmor;
      }
      return original.call(this, fighter, on, ...rest);
    },
  );
  hook('noteSkillCast', (original) =>
    function (this: GameSimulation, fighter: FighterState, slot: 'w' | 'e', ...rest: unknown[]) {
      if (rec) {
        closeCast(fighter.team, slot);
        rec.tallies[fighter.team][slot].casts += 1;
        rec.open[fighter.team][slot] = true;
        if (slot === 'e' && fighter.warriorId === 'demzo') {
          noteStacks(fighter);
          rec.firestorm[fighter.team] = null;
        }
      }
      return original.call(this, fighter, slot, ...rest);
    },
  );
}

/** Diagnostics: a Q or E cast of Demzo's, at the Soul Siphon stacks he has right now */
function noteStacks(demzo: FighterState): void {
  if (!rec) return;
  rec.diag[demzo.team].stackCasts += 1;
  rec.diag[demzo.team].castStacks += demzo.siphonStacks;
}

/** Diagnostics: a shot of `credit`'s skill lands on the opponent for `damage` HP (before `touched` marks it) */
function noteShotHit(sim: GameSimulation, proj: Projectile, target: FighterState, credit: Credit, damage: number): void {
  if (!rec) return;
  const diag = rec.diag[credit.team];
  const warrior = warriorIn(sim, credit.team);
  if (returned.has(proj)) {
    const hitKey = shatterParent.get(proj) ?? proj;
    if (returnedHits.has(hitKey)) return;
    returnedHits.add(hitKey);
    // (an Aegis's or a Flick's, else a Rage dash's)
    if (credit.slot === 'w') diag.reflectHits += 1;
    else diag.rageHits += 1;
    return;
  }
  const first = !touched.has(proj);
  if (proj.isSkeletonBall) {
    if (first) diag.ballHits += 1;
    diag.ballDamage += damage;
  }
  if (proj.isSword) diag.swordTicks += 1;
  const cast = firestormOf.get(proj);
  if (cast) {
    cast.ticks += 1;
    diag.hellfireTicks += 1;
    if (cast.ticks === 2) diag.hellfireMultiCasts += 1;
  }
  if (ritualShots.has(proj)) {
    if (credit.slot === 'q') diag.ritualHexDamage += damage;
    else diag.ritualEyeballDamage += damage;
  }
  if (first && warrior === 'boar' && credit.slot === 'e') diag.rageHits += 1;
  if (warrior === 'cat' && credit.slot !== 'e' && target.yarnTangled) diag.tangledDamage += damage;
}

/** Soaks, heals, HP costs and the stops the engine only announces as events */
function recordEvent(event: SimEvent, warriors: readonly [string, string]): void {
  if (!rec) return;
  const t = rec.tallies;
  switch (event.type) {
    case 'hide_armor':
      t[event.team].w.hp += event.absorbed;
      rec.diag[event.team].hideAbsorbed += event.absorbed;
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
      if (event.label === 'RITUAL') rec.diag[event.team].ritualHpPaid += event.amount;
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
      rec.diag[event.team][event.expired ? 'wallsExpired' : 'wallsBroken'] += 1;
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
  /** Per team, per skill (recorded matches only: see isRecorded) */
  tallies: [TeamTallies, TeamTallies] | null;
  /** Per team, the sub-mechanics (recorded matches only) */
  diag: [DiagTally, DiagTally] | null;
  /** (unchanged matches only) */
  unattributed: number;
}

/**
 * The matches whose hits are counted: every unchanged one, and the replays of God's Knight without
 * God's Hand (SWD-EOFF% alone reads those; no main-table number does)
 */
function isRecorded(job: MatchJob): boolean {
  if (job.sub) return false;
  return job.off === null || (job.off.slot === 'e' && job.warriors[job.off.team] === 'gods_knight');
}

/** The numbers of a match being recorded: `afterStep` after each of its steps, `finish` once it is over */
export interface MatchRecording {
  afterStep(): void;
  finish(): { tallies: [TeamTallies, TeamTallies]; diag: [DiagTally, DiagTally]; unattributed: number };
}

/** Starts counting `sim`'s match from where it stands (one match at a time; it takes the match's events) */
export function startRecording(sim: GameSimulation): MatchRecording {
  installHooks();
  stopRecording();
  skeletonBallHits.clear();
  const recorder = newRecorder();
  rec = recorder;
  const start = sim.getState();
  const warriors: [string, string] = [start.fighters[0].warriorId, start.fighters[1].warriorId];
  recorder.tick = start.tick;
  // Held W skills (they go up and wait for a hit) are counted each time they go up (an armed Quick
  // Step that goes off is down again at once: one arm, one cast)
  const armed = (f: FighterState) =>
    f.gkShieldUp || f.tentacleFlickArmed || f.sunWindArmed || f.quickStepArmed || f.hideState === 'up';
  const wasArmed = start.fighters.map(armed);
  for (const team of [0, 1] as const) {
    const fighter = start.fighters[team];
    recorder.hideArmor[team] = fighter.hideArmor;
    // Iron Hide is on from the start
    if (fighter.hideState === 'up') recorder.diag[team].hideGranted += fighter.hideArmor;
  }
  // Requiem's head start lies on the court before anything is dropped
  for (const skull of start.skulls) if (skull.active) recorder.diag[skull.ownerTeam].startSkulls += 1;
  return {
    afterStep() {
      for (const event of sim.drainEvents()) recordEvent(event, warriors);
      recorder.unattributed += unclaimed;
      unclaimed = 0;
      const state = sim.getState();
      const live = state.tick > recorder.tick;
      recorder.tick = state.tick;
      for (const team of [0, 1] as const) {
        const fighter = state.fighters[team];
        const diag = recorder.diag[team];
        const up = armed(fighter);
        if (up && !wasArmed[team]) recorder.tallies[team].w.arms += 1;
        wasArmed[team] = up;
        recorder.hideArmor[team] = fighter.hideArmor;
        if (live) {
          diag.liveTicks += 1;
          if (fighter.witchRitualActive) diag.ritualTicks += 1;
        }
      }
      // Each Bone Wall a Sacred Sword hit: it sticks in it, or cuts on through
      for (const proj of state.projectiles) {
        if (!proj.isSword || returned.has(proj)) continue;
        const wallId = proj.stuckWallId ?? proj.boneWallPassedId;
        if (wallId === undefined || swordWall.get(proj) === wallId) continue;
        swordWall.set(proj, wallId);
        recorder.diag[proj.ownerTeam].swordObjects += 1;
      }
    },
    finish() {
      for (const team of [0, 1] as const) {
        for (const slot of SLOTS) closeCast(team, slot);
        recorder.diag[team].endStacks += sim.getState().fighters[team].siphonStacks;
      }
      stopRecording();
      return { tallies: recorder.tallies, diag: recorder.diag, unattributed: recorder.unattributed };
    },
  };
}

/** Nothing is being recorded any more (nor left half-credited by a match that threw) */
function stopRecording(): void {
  rec = null;
  inSunrayFighterTick = false;
  shatteringOn = null;
  source = null;
  unclaimed = 0;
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
  stopRecording();
  try {
    const { sub } = job;
    const sim = new GameSimulation(warriors, sub ? { disabledSubSkills: sub.team === 0 ? [[sub.id], []] : [[], [sub.id]] } : {});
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
    const recording = isRecorded(job) ? startRecording(sim) : null;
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
      if (recording) recording.afterStep();
      else sim.drainEvents();
    }
    const recorded = recording?.finish();
    return {
      index: job.index,
      winner: sim.getState().winner ?? 'draw',
      tallies: recorded?.tallies ?? null,
      diag: recorded?.diag ?? null,
      unattributed: off === null && recorded ? recorded.unattributed : 0,
    };
  } finally {
    undo();
    stopRecording();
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

/** One sub-mechanic in one mode (--subskills) */
interface SubSkillSummary {
  mode: GameplayMode;
  id: SubSkillId;
  /** Every chosen difficulty together */
  all: SubSkillNumbers;
  byDifficulty: Partial<Record<AiDifficulty, SubSkillNumbers>>;
}

interface SubSkillNumbers {
  /** Unchanged matches its warrior played, each replayed once without it */
  games: number;
  /** Its warrior's win rate in them (draw = half), 0..1: the main tables' ALL */
  winWith: number;
  /** POINTS (null: no matches) */
  worth: Worth | null;
}

function summarizeSubSkills(jobs: MatchJob[], results: MatchResult[], options: SkillOptions): SubSkillSummary[] {
  /** What its warrior scored in each match, with and without it */
  type Pairs = { base: number[]; without: number[] };
  const pairsOf = new Map<string, Pairs>();
  const pairsIn = (mode: GameplayMode, id: SubSkillId, row: AiDifficulty | 'all'): Pairs => {
    const key = `${mode}|${id}|${row}`;
    let pairs = pairsOf.get(key);
    if (!pairs) pairsOf.set(key, (pairs = { base: [], without: [] }));
    return pairs;
  };
  for (const job of jobs) {
    if (!job.sub) continue;
    const { team, id } = job.sub;
    for (const row of [job.difficulty, 'all'] as const) {
      const pairs = pairsIn(job.mode, id, row);
      pairs.base.push(score(results[job.baseIndex - 1].winner, team));
      pairs.without.push(score(results[job.index - 1].winner, team));
    }
  }
  const numbersFor = (mode: GameplayMode, id: SubSkillId, row: AiDifficulty | 'all'): SubSkillNumbers => {
    const { base, without } = pairsIn(mode, id, row);
    const games = base.length;
    return {
      games,
      winWith: games === 0 ? 0 : base.reduce((s, v) => s + v, 0) / games,
      worth: worthOf(base.map((v, i) => v - without[i]), without),
    };
  };
  return options.modes.flatMap((mode) =>
    SUB_SKILL_IDS.filter((id) => options.subSkills.includes(SUB_SKILLS[id].warriorId)).map((id) => ({
      mode,
      id,
      all: numbersFor(mode, id, 'all'),
      byDifficulty: Object.fromEntries(options.difficulties.map((d) => [d, numbersFor(mode, id, d)])),
    })),
  );
}

// =====================================================================================
// Diagnostics: the multi-part skills broken down
// =====================================================================================

/** One warrior's sub-mechanics in one mode, over one difficulty or all the chosen ones */
export interface DiagNumbers {
  /** Unchanged matches this warrior played */
  games: number;
  /** The main tables' numbers for its skills */
  slots: TeamTallies;
  diag: DiagTally;
  /** Its Q over the replays without its E (null: none were counted) */
  qWithoutE: SkillTally | null;
}

type DiagRow = AiDifficulty | 'all';
/** By mode, warrior and row (difficulty, or all of them) */
type DiagSummary = Map<string, DiagNumbers>;
export const diagKey = (mode: GameplayMode, warriorId: string, row: DiagRow) => `${mode}|${warriorId}|${row}`;

export const emptyDiagNumbers = (): DiagNumbers => ({ games: 0, slots: emptyTeam(), diag: emptyDiag(), qWithoutE: null });

/** Adds one recorded match of a warrior */
export function addDiagMatch(n: DiagNumbers, slots: TeamTallies, diag: DiagTally): void {
  n.games += 1;
  for (const slot of SLOTS) addTally(n.slots[slot], slots[slot]);
  addTally(n.diag, diag);
}

/** Adds one recorded replay of it with its E switched off */
export function addDiagReplayWithoutE(n: DiagNumbers, slots: TeamTallies): void {
  n.qWithoutE ??= emptyTally();
  addTally(n.qWithoutE, slots.q);
}

function summarizeDiagnostics(jobs: MatchJob[], results: MatchResult[]): DiagSummary {
  const summary: DiagSummary = new Map();
  const numbersOf = (mode: GameplayMode, warriorId: string, row: DiagRow): DiagNumbers => {
    const key = diagKey(mode, warriorId, row);
    let n = summary.get(key);
    if (!n) summary.set(key, (n = emptyDiagNumbers()));
    return n;
  };
  for (const job of jobs) {
    const { tallies, diag } = results[job.index - 1];
    if (!tallies || !diag) continue;
    for (const row of [job.difficulty, 'all'] as const) {
      if (job.off !== null) {
        const team = job.off.team;
        addDiagReplayWithoutE(numbersOf(job.mode, job.warriors[team], row), tallies[team]);
        continue;
      }
      for (const team of [0, 1] as const) addDiagMatch(numbersOf(job.mode, job.warriors[team], row), tallies[team], diag[team]);
    }
  }
  return summary;
}

/** One column of a DIAGNOSTICS table: `part` / `whole`, printed as `show` says */
interface DiagColumn {
  name: string;
  /** Its line in --help */
  help: string;
  warriorId: string;
  /** game: a total per game; percent: a share; average: to 0.1; rate: to 0.01 (as RAY H/C) */
  show: 'game' | 'percent' | 'average' | 'rate';
  part: (n: DiagNumbers) => number;
  /** null: not measured in this run */
  whole: (n: DiagNumbers) => number | null;
}

interface DiagTable {
  title: string;
  note: string;
  columns: DiagColumn[];
}

/** Column makers for one warrior's table */
function columnsFor(warriorId: string) {
  type Read = (n: DiagNumbers) => number;
  const column =
    (show: DiagColumn['show']) =>
    (name: string, help: string, part: Read, whole: DiagColumn['whole']): DiagColumn => ({ name, help, warriorId, show, part, whole });
  return {
    game: (name: string, help: string, total: Read) => column('game')(name, help, total, (n) => n.games),
    percent: column('percent'),
    average: column('average'),
    rate: column('rate'),
  };
}

const skelly = columnsFor('skelly_belly');
const demzo = columnsFor('demzo');
const godsKnight = columnsFor('gods_knight');
const witch = columnsFor('witch');
const boar = columnsFor('boar');
const hentopius = columnsFor('hentopius');
const cat = columnsFor('cat');

export const DIAG_TABLES: readonly DiagTable[] = [
  {
    title: 'SKELLY BELLY DIAGNOSTICS',
    note: 'Q ball vs its Skeletons, Bone Wall ends & its Skeletons, Requiem skulls → revives',
    columns: [
      skelly.percent('BALL-HIT%', 'Skeleton Balls that hit the opponent themselves (Q HIT% also counts one whose Skeleton struck)', (n) => n.diag.ballHits, (n) => n.slots.q.shots),
      skelly.game('BALL-DMG/G', "damage of those ball hits (+ QSK-DMG/G = Q's DMG/G)", (n) => n.diag.ballDamage),
      skelly.game('QSK-SPN/G', 'first-life Skeletons the balls burst into', (n) => n.diag.ballSkeletons),
      skelly.percent('QSK-HIT%', '...share of them that struck the opponent at least once', (n) => n.diag.ballSkeletonsHit, (n) => n.diag.ballSkeletons),
      skelly.game('QSK-DMG/G', '...their damage', (n) => n.diag.ballSkeletonDamage),
      skelly.game('BW-SKL/G', 'back-wall farming: Skull Markers from balls that shattered on a back wall (no Skeleton)', (n) => n.diag.backWallSkulls),
      skelly.game('OH-SKL/G', 'on-hit: Skeletons from balls that hit the opponent (the rest of QSK-SPN/G: stopped by a guard)', (n) => n.diag.onHitSkeletons),
      skelly.percent('BW-BRK%', 'Bone Walls broken by enemy hits, of those broken or timed out', (n) => n.diag.wallsBroken, (n) => n.diag.wallsBroken + n.diag.wallsExpired),
      skelly.game('WSK-SPN/G', 'Skeletons the Bone Walls left behind', (n) => n.diag.wallSkeletons),
      skelly.percent('WSK-HIT%', '...share of them that struck the opponent', (n) => n.diag.wallSkeletonsHit, (n) => n.diag.wallSkeletons),
      skelly.game('WSK-DMG/G', '...their damage', (n) => n.diag.wallSkeletonDamage),
      skelly.game('SKULL/G', 'every Skull Marker dropped (shattered balls and fallen Skeletons; not ST-SKL/G)', (n) => n.diag.skulls),
      skelly.game('ST-SKL/G', "Requiem's head start: Skull Markers buried on his Bone Wall's line as the match starts", (n) => n.diag.startSkulls),
      skelly.game('ESK-REV/G', 'skulls Requiem revived into Skeletons (dropped or ST-SKL/G ones)', (n) => n.diag.revivedSkeletons),
      skelly.percent('ESK-HIT%', '...share of them that struck the opponent', (n) => n.diag.revivedSkeletonsHit, (n) => n.diag.revivedSkeletons),
      skelly.game('ESK-DMG/G', '...their damage', (n) => n.diag.revivedSkeletonDamage),
      skelly.game('POP-SPN/G', 'Skeletons Requiem popped out of his standing Bone Wall (no skull used)', (n) => n.diag.poppedSkeletons),
      skelly.game('POP-DMG/G', "...their damage (+ ESK-DMG/G = Requiem's DMG/G)", (n) => n.diag.poppedSkeletonDamage),
    ],
  },
  {
    title: 'DEMZO DIAGNOSTICS',
    note: 'Soul Siphon stacks, Ember Toss, Firestorm ticks/cast & damage taken',
    columns: [
      demzo.average('AVG-STK', 'Soul Siphon stacks when he casts Q or E (mean over casts)', (n) => n.diag.castStacks, (n) => n.diag.stackCasts),
      demzo.average('END-STK', 'Soul Siphon stacks when the match ends', (n) => n.diag.endStacks, (n) => n.games),
      demzo.percent('Q-HIT%', 'Ember Tosses that hit the opponent', (n) => n.slots.q.shotsHit, (n) => n.slots.q.shots),
      demzo.game('Q-DMG/G', 'Ember Toss damage', (n) => n.slots.q.damage),
      demzo.rate('FS-H/C', 'Hellfire Firestorm contact ticks landed per cast (not the burn it leaves)', (n) => n.diag.hellfireTicks, (n) => n.slots.e.casts),
      demzo.percent('FS-MULT%', 'Firestorm casts that landed 2+ of those ticks', (n) => n.diag.hellfireMultiCasts, (n) => n.slots.e.casts),
      demzo.game('DMG-TKN/G', 'HP the opponent took off him', (n) => n.diag.damageTaken),
    ],
  },
  {
    title: "GOD'S KNIGHT DIAGNOSTICS",
    note: "Sacred Sword on fighters, with vs without God's Hand, & Divine Aegis reflects",
    columns: [
      godsKnight.percent('SWD-FHT%', 'Sacred Swords that hit the enemy warrior', (n) => n.slots.q.shotsHit, (n) => n.slots.q.shots),
      godsKnight.percent('SWD-EOFF%', "the same in the replays with God's Hand switched off (— with --no-worth)", (n) => n.qWithoutE?.shotsHit ?? 0, (n) => n.qWithoutE?.shots ?? null),
      godsKnight.rate('SWD-TKS/H', 'hits and contact ticks per sword that hit (1.00 = its first hit alone)', (n) => n.diag.swordTicks, (n) => n.slots.q.shotsHit),
      godsKnight.game('SWD-OBJ/G', 'Bone Walls, Mr. Eyeballs and Skeletons the swords hit (never in HIT%)', (n) => n.diag.swordObjects),
      godsKnight.game('AEG-REF/G', 'shots the Divine Aegis sent back', (n) => n.diag.reflects),
      godsKnight.percent('AEG-HIT%', '...share of them that then hit the enemy warrior', (n) => n.diag.reflectHits, (n) => n.diag.reflects),
      godsKnight.game('AEG-DMG/G', '...their damage, the burn of a returned Firestorm included', (n) => n.slots.w.damage),
    ],
  },
  {
    title: 'WITCH DIAGNOSTICS',
    note: 'Hex Bolt & Mr. Eyeball damage by when the shot was fired: outside vs during Ritual',
    columns: [
      witch.percent('RIT-UP%', 'match time with her Ritual Circle up', (n) => n.diag.ritualTicks, (n) => n.diag.liveTicks),
      witch.game('Q-NRM/G', 'damage of Hex Bolts fired outside Ritual', (n) => n.slots.q.damage - n.diag.ritualHexDamage),
      witch.game('Q-RIT/G', '...fired during Ritual', (n) => n.diag.ritualHexDamage),
      witch.game('W-NRM/G', 'damage of Mr. Eyeball shots fired outside Ritual', (n) => n.slots.w.damage - n.diag.ritualEyeballDamage),
      witch.game('W-RIT/G', '...fired during Ritual', (n) => n.diag.ritualEyeballDamage),
      witch.game('HP-COST/G', "HP Ritual drained from her (Ritual's HP/G, as a positive number)", (n) => n.diag.ritualHpPaid),
    ],
  },
  {
    title: 'BOAR DIAGNOSTICS',
    note: 'Iron Hide armor put on vs used, & what Rage deals vs takes',
    columns: [
      boar.game('IH-GRNT/G', 'Iron Hide armor put on (it never times out: only what is left at the end is unused)', (n) => n.diag.hideGranted),
      boar.game('IH-ABS/G', 'enemy damage it soaked', (n) => n.diag.hideAbsorbed),
      boar.percent('IH-EFF%', 'IH-ABS/G as a share of IH-GRNT/G', (n) => n.diag.hideAbsorbed, (n) => n.diag.hideGranted),
      boar.rate('RG-H/C', "Rage's shots that hit per cast (raging boulders and shots its dashes sent back)", (n) => n.diag.rageHits, (n) => n.slots.e.casts),
      boar.game('RG-DMG/G', "...their damage (Rage's DMG/G)", (n) => n.slots.e.damage),
      boar.game('RG-TKN/G', 'damage that landed on him while raging, soaked by his armor or not', (n) => n.diag.rageTaken),
    ],
  },
  {
    title: 'REFLECT & CC DIAGNOSTICS',
    note: "Hentopius · Flick (FLK), Cat · Cat Leap (CC); Divine Aegis is in God's Knight's table",
    columns: [
      hentopius.game('FLK-REF/G', 'shots Flick sent back', (n) => n.diag.reflects),
      hentopius.percent('FLK-HIT%', '...share of them that then hit the enemy warrior', (n) => n.diag.reflectHits, (n) => n.diag.reflects),
      hentopius.game('FLK-DMG/G', '...their damage', (n) => n.slots.w.damage),
      cat.game('CC-S/G', "seconds the opponent was tangled in Cat Leap's Yarn Patch", (n) => n.slots.e.cc),
      cat.game('CC-FLW-DMG/G', '...damage of her Q and W hits on them meanwhile', (n) => n.diag.tangledDamage),
    ],
  },
];

/** What a column says: null when it has nothing to show, undefined when it was not measured */
export function diagValue(column: DiagColumn, n: DiagNumbers | undefined): number | null | undefined {
  if (!n || n.games === 0) return null;
  const whole = column.whole(n);
  if (whole === null) return undefined;
  return whole > 0 ? (column.part(n) / whole) * (column.show === 'percent' ? 100 : 1) : null;
}

/** ...as it is printed, like the SUN DIAGNOSTICS cells */
export function diagCell(column: DiagColumn, n: DiagNumbers | undefined): string {
  const value = diagValue(column, n);
  if (value === undefined) return dim('—');
  if (value === null) return dim('·');
  if (column.show === 'percent') return `${Math.round(value)}%`;
  return column.show === 'rate' ? value.toFixed(2) : perGame(value, 1);
}

/** The columns' lines in --help */
function diagnosticsHelp(): string {
  const width = Math.max(...DIAG_TABLES.flatMap((t) => t.columns.map((c) => c.name.length)));
  return DIAG_TABLES.map(
    (t) => `\n${t.title}\n` + t.columns.map((c) => `  ${c.name.padEnd(width)}  ${c.help}`).join('\n'),
  ).join('\n');
}

function printDiagnostics(summary: DiagSummary, mode: GameplayMode, difficulties: readonly AiDifficulty[]): void {
  const rows: DiagRow[] = difficulties.length > 1 ? [...difficulties, 'all'] : [...difficulties];
  for (const table of DIAG_TABLES) {
    if (!table.columns.some((c) => summary.has(diagKey(mode, c.warriorId, 'all')))) continue;
    console.log();
    console.log(bold(`  ${table.title}`) + dim(`  (${table.note})`));
    printTable(
      ['DIFF', ...table.columns.map((c) => c.name)],
      rows.map((row) => [row.toUpperCase(), ...table.columns.map((c) => diagCell(c, summary.get(diagKey(mode, c.warriorId, row))))]),
    );
  }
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

/** Win-rate points, colored: maybe just noise, under twice its ± (gray), worth a lot (green), worth nothing or less (red) */
function points(worth: Worth | undefined | null): string {
  if (!worth) return dim('—');
  const text = `${worth.points >= 0 ? '+' : ''}${worth.points.toFixed(0)}`;
  if (Math.abs(worth.points) < 2 * worth.error) return dim(text);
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

/** A sub-mechanic's first three cells: WARRIOR, PARENT, SUB-MECHANIC */
function subSkillCells(s: SubSkillSummary): string[] {
  const { warriorId, slot, name } = SUB_SKILLS[s.id];
  return [warriorName(warriorId), `${skillName(warriorId, slot, s.mode)} ${dim(`(${slot.toUpperCase()})`)}`, name];
}

/** ±, and the win rate with everything → without it */
const errorCell = (worth: Worth | null) => (worth ? dim(worth.error.toFixed(0)) : dim('—'));
const winCell = (n: SubSkillNumbers) =>
  n.worth ? `${Math.round(n.winWith * 100)}% → ${Math.round(n.worth.winWithout * 100)}%` : dim('—');

const byPoints = (pick: (s: SubSkillSummary) => SubSkillNumbers | undefined) => (a: SubSkillSummary, b: SubSkillSummary) =>
  (pick(b)?.worth?.points ?? 0) - (pick(a)?.worth?.points ?? 0);

/** --subskills: one difficulty's SUB-MECHANIC POINTS, most valuable first */
function printSubSkills(inMode: readonly SubSkillSummary[], difficulty: AiDifficulty): void {
  const pick = (s: SubSkillSummary) => s.byDifficulty[difficulty];
  console.log();
  console.log(bold('  SUB-MECHANIC POINTS') + dim('  (one part of a skill switched off, the rest of it untouched)'));
  printTable(
    ['WARRIOR', 'PARENT', 'SUB-MECHANIC', 'POINTS', '±', 'WIN%  ALL → OFF'],
    [...inMode].sort(byPoints(pick)).flatMap((s) => {
      const n = pick(s);
      return n ? [[...subSkillCells(s), points(n.worth), errorCell(n.worth), winCell(n)]] : [];
    }),
    3,
  );
}

/** --subskills: every sub-mechanic of one mode over the difficulties */
function printSubSkillMatrix(inMode: readonly SubSkillSummary[], difficulties: readonly AiDifficulty[]): void {
  console.log();
  console.log(bold('  SUB-MECHANIC POINTS — ALL DIFFICULTIES') + dim(`  (${num(inMode[0].all.games)} games per warrior, most valuable first)`));
  printTable(
    ['WARRIOR', 'PARENT', 'SUB-MECHANIC', ...difficulties.map((d) => d.toUpperCase()), 'ALL', '±', 'ALL → OFF'],
    [...inMode]
      .sort(byPoints((s) => s.all))
      .map((s) => [
        ...subSkillCells(s),
        ...difficulties.map((d) => points(s.byDifficulty[d]?.worth)),
        points(s.all.worth),
        errorCell(s.all.worth),
        winCell(s.all),
      ]),
    3,
  );
}

function printReport(
  summaries: SkillSummary[],
  diagnostics: DiagSummary,
  subSkills: SubSkillSummary[],
  options: SkillOptions,
): void {
  const { difficulties } = options;
  for (const mode of options.modes) {
    const inMode = summaries.filter((s) => s.mode === mode);
    const subSkillsInMode = subSkills.filter((s) => s.mode === mode);
    // One set of tables per difficulty: every stat on that difficulty alone
    for (const difficulty of difficulties) {
      const gamesEach = inMode[0]?.byDifficulty[difficulty]?.games ?? 0;
      printSection(`${modeTitle(mode)} · ${difficulty.toUpperCase()} · SKILL REPORT`, `${num(gamesEach)} games per warrior`);
      printSlotTables(inMode, (s) => s.byDifficulty[difficulty], options.worth);
      if (subSkillsInMode.length > 0) printSubSkills(subSkillsInMode, difficulty);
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
          return [label, ...Array.from({ length: 16 }, () => dim('·'))];
        }
        const wc = wn.total.counterOrbsCreated;
        const wf = wn.total.counterOrbsFired;
        const wh = wn.total.counterOrbHits;
        const wd = wn.total.counterOrbDamage;
        const ff = wn.total.fusedOrbsFired;
        const fHitPct = ff > 0 ? `${Math.round((wn.total.fusedOrbHits / ff) * 100)}%` : dim('·');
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
          perGame(wn.total.fusedOrbsFormed, wn.games),
          perGame(ff, wn.games),
          fHitPct,
          perGame(wn.total.fusedOrbDamage, wn.games),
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
      console.log(
        dim("  F = Fused Orbs: CRT = a Sunray and a Burnt one turned into one. Part of W's USES and DMG above, not of W-FIR / W-DMG here"),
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
          'F-CRT/G',
          'F-FIR/G',
          'F-HIT%',
          'F-DMG/G',
          'NEUT Q/G',
          'N-HIT%',
          'RAY H/C',
          'RAY DMG',
        ],
        diagRows,
      );
    }
    printDiagnostics(diagnostics, mode, difficulties);
    // (one difficulty: its own table above already says it all)
    if (subSkillsInMode.length > 0 && difficulties.length > 1) printSubSkillMatrix(subSkillsInMode, difficulties);
  }
  console.log();
  if (options.worth || subSkills.length > 0) {
    console.log(
      dim(
        '  POINTS = win rate with every skill minus with this one switched off (same matches replayed).\n' +
          '  ± = one standard error: a gap smaller than about twice it (gray) can be noise (add games with -n).',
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

/** The numbers behind the report for these command-line options, all played on this thread (for the tests) */
export function measure(argv: string[]) {
  const options = parseOptions(argv);
  if (!options) throw new Error('--help measures nothing');
  installHooks();
  const jobs = buildJobs(options);
  const results = jobs.map(playMatch);
  const main = jobs.filter((job) => !job.sub);
  return {
    jobs,
    results,
    summaries: summarize(main, results, options),
    diagnostics: summarizeDiagnostics(main, results),
    subSkills: summarizeSubSkills(jobs, results, options),
  };
}

export async function main(argv: string[]): Promise<number> {
  await loadTrainedWeights();
  let options: SkillOptions | null;
  try {
    options = parseOptions(argv);
  } catch (error) {
    console.error(red(`Error: ${(error as Error).message}`));
    console.log(helpText());
    return 1;
  }
  if (!options) {
    console.log(helpText());
    return 0;
  }
  try {
    installHooks();
  } catch (error) {
    console.error(red(`Error: ${(error as Error).message}`));
    return 1;
  }

  const jobs = buildJobs(options);
  const mainJobs = jobs.filter((j) => !j.sub);
  const baseCount = mainJobs.filter((j) => j.off === null).length;
  const subCount = jobs.length - mainJobs.length;
  const threads = Math.min(options.threads, Math.ceil(jobs.length / CHUNK_SIZE));
  const trained = options.ai === 'trained' || (options.ai === 'game' && hasTrainedPolicyWeights());

  console.log();
  console.log(bold(cyan('  DODGEBALL WARRIORS · SKILL REPORT')));
  console.log(
    `  ${bold(`${num(options.games)} games per matchup`)} on ${options.modes.map(modeLabel).join(' + ')} × ` +
      `${options.difficulties.join(', ')} = ${num(baseCount)} matches` +
      (options.worth ? ` + ${num(mainJobs.length - baseCount)} replays with one skill switched off` : '') +
      (subCount > 0 ? ` + ${num(subCount)} with one sub-mechanic switched off` : ''),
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

  const summaries = summarize(mainJobs, results, options);
  const diagnostics = summarizeDiagnostics(mainJobs, results);
  const subSkills = summarizeSubSkills(jobs, results, options);
  printReport(summaries, diagnostics, subSkills, options);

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
    // ...and the DIAGNOSTICS tables, unrounded (null: nothing to show, or not measured)
    const diagnosticsJson = modes.flatMap((mode) =>
      DIAG_TABLES.map((table) => ({
        mode,
        table: table.title,
        rows: Object.fromEntries(
          [...difficulties, 'all' as const].map((row) => [
            row,
            Object.fromEntries(
              table.columns.map((c) => [c.name, diagValue(c, diagnostics.get(diagKey(mode, c.warriorId, row))) ?? null]),
            ),
          ]),
        ),
      })),
    );
    // ...and with --subskills, each sub-mechanic's POINTS
    const subSkillsJson = subSkills.map((s) => ({
      mode: s.mode,
      warrior: SUB_SKILLS[s.id].warriorId,
      slot: SUB_SKILLS[s.id].slot,
      parent: skillName(SUB_SKILLS[s.id].warriorId, SUB_SKILLS[s.id].slot, s.mode),
      id: s.id,
      name: SUB_SKILLS[s.id].name,
      ...s.all,
      byDifficulty: s.byDifficulty,
    }));
    const report = {
      generatedAt: new Date().toISOString(),
      options: { games, modes, difficulties, warriors, seed, ai, worth, ...(subSkills.length > 0 ? { subSkills: options.subSkills } : {}) },
      skills,
      diagnostics: diagnosticsJson,
      ...(subSkills.length > 0 ? { subSkills: subSkillsJson } : {}),
    };
    writeFileSync(options.json, JSON.stringify(report, null, 2) + '\n');
    console.log(dim(`  Wrote every skill's numbers to ${options.json}`));
  }
  console.log(dim(`  Simulated ${num(results.length)} matches in ${elapsed.toFixed(1)}s.`));
  console.log();
  return 0;
}
