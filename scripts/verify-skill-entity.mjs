#!/usr/bin/env node
/**
 * Headless verification runner for the Pass 1 SkillEntity architecture refactor.
 * Bundles scripts/verify-skill-entity.ts + src/engine with Vite SSR and executes all assertions.
 * Then it rebuilds the Requiem and Boar parry suites with their constants overridden (runConstantOverrides),
 * and runs the arenas, Requiem's head start and the skill report's diagnostics (npm run skills) in bundles of their own.
 */
import { rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = resolve(root, 'node_modules/.cache/verify-skill-entity');
const outDir = resolve(cacheDir, `run-${process.pid}`);

/**
 * Requiem reads its numbers from its constants, so its scaling and pop-beat suites
 * (scripts/verify-team-play.ts) run again in builds where skelly_belly_skills.ts sets other values. Each
 * suite is told the value it should find. A speed-up or beat written out as a number fails here.
 * Boar's Rage parry and the Divine Aegis's have a set of numbers each: with either set changed alone,
 * both suites still pass (each suite reads its own), so tuning one never moves the other.
 */
const knightBoarInputs = [];
const CONSTANT_OVERRIDES = [
  {
    file: 'engine/warriors/constants/witch_skills.ts',
    constants: { WITCH_RITUAL_COOLDOWN_MULT: 0.75, WITCH_RITUAL_DRAIN_HP: 2 },
    suites: [['verifyAiReads']],
  },
  {
    file: 'engine/warriors/constants/hentopius_skills.ts',
    constants: { INK_GLOB_SPEED: 19, INK_BURST_DELAY_SEC: 0.2 },
    suites: [['verifyAiReads']],
  },
  {
    file: 'engine/warriors/constants/demzo_skills.ts',
    constants: { HELLFIRE_LINGER_TICK_DAMAGE: 4, HELLFIRE_TICK_SEC: 0.2, SIPHON_ATTACK_SIZE_PER_STACK: 0.02 },
    suites: [['verifyAiReads']],
  },
  {
    file: 'engine/warriors/constants/boar_skills.ts',
    constants: { BOAR_IRON_HIDE_ARMOR_BONUS: 8, BOAR_RAGE_ARMOR_BONUS: 5 },
    suites: [['verifyAiReads']],
  },
  ...[
    { duration: 3, cancel: 0.5, damage: 5, tick: 0.25, dps: 20 },
    { duration: 4.25, cancel: 0.8, damage: 7, tick: 0.2, dps: 35 },
  ].map(({ duration, cancel, damage, tick, dps }) => ({
    file: 'engine/warriors/constants/sun_skills.ts',
    constants: { SUNRAY_DURATION_SEC: duration, SUNRAY_CANCEL_DELAY_SEC: cancel, SUNRAY_TICK_DAMAGE: damage, SUNRAY_TICK_SEC: tick },
    suites: [['verifyAiTuning', { duration, cancel, dps, baseline: knightBoarInputs }]],
  })),
  // (a step longer than his half: he stops at the center line, and still at the Rage line while raging)
  { file: 'engine/warriors/constants/boar_skills.ts', constants: { BOAR_IRON_HIDE_STEP_FORWARD: 9 }, suites: [['verifyIronHideStep']] },
  {
    file: 'engine/warriors/constants/boar_skills.ts',
    constants: {
      BOAR_RAGE_DEFLECT_SPEED_MULT: 1.5,
      BOAR_RAGE_PARRY_BASE_DEG: 10,
      BOAR_RAGE_PARRY_EDGE_DEG: 12,
      BOAR_RAGE_PARRY_OFFSET_DEG: 3,
      BOAR_RAGE_PARRY_WALL_BOUNCES: 2,
    },
    suites: [['verifyBoarRageParry', 1.5], ['verifyAegisParryHellfire']],
  },
  {
    file: 'engine/warriors/constants/gods_knight_skills.ts',
    constants: { GK_DEFLECT_SPEED_MULT: 1.5, GK_PARRY_BASE_DEG: 30, GK_PARRY_EDGE_DEG: 20, GK_PARRY_OFFSET_DEG: 12 },
    suites: [['verifyBoarRageParry'], ['verifyAegisParryHellfire']],
  },
  {
    file: 'engine/warriors/constants/skelly_belly_skills.ts',
    constants: { REQUIEM_SKELETON_SPEED_MULT: 1.25, REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC: 0.75 },
    suites: [
      ['verifyRequiemMultScaling', 1.25],
      ['verifyRequiemPopInterval', 0.75],
    ],
  },
  { file: 'engine/warriors/constants/skelly_belly_skills.ts', constants: { REQUIEM_SKELETON_SPEED_MULT: 2 }, suites: [['verifyRequiemMultScaling', 2]] },
];

/**
 * The engine suites press E on a match's first tick and count the skulls that fall on an empty court, so their
 * builds start with every ultimate ready and without Requiem's head start (scripts/start-skulls.test.ts checks that)
 */
const bareStart = () => [
  overrideConstants('engine/constants.ts', { START_ULT_COOLDOWN_SEC: 0 }),
  overrideConstants('engine/warriors/constants/skelly_belly_skills.ts', { SKELLY_START_SKULLS: 0 }),
];

/** For one build, rewrites `export const NAME = <number>;` in one `file` under src (it fails if a name is not there) */
function overrideConstants(file, constants) {
  return {
    name: `constant-overrides:${file}`,
    enforce: 'pre',
    transform(code, id) {
      if (!id.split('?')[0].replace(/\\/g, '/').endsWith(`/src/${file}`)) return null;
      let out = code;
      for (const [name, value] of Object.entries(constants)) {
        const definition = new RegExp(`export const ${name} = [0-9.]+;`);
        if (!definition.test(out)) throw new Error(`${name} is not defined as a plain number in ${file}`);
        out = out.replace(definition, `export const ${name} = ${value};`);
      }
      return { code: out, map: null };
    },
  };
}

function ssrBuild(entry, dir, plugins = []) {
  return build({
    root,
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    plugins,
    build: {
      ssr: resolve(root, entry),
      outDir: dir,
      emptyOutDir: true,
      minify: false,
      sourcemap: false,
      copyPublicDir: false,
      reportCompressedSize: false,
    },
  });
}

/** Each override build in turn. Returns 0 if every suite in them passed */
async function runConstantOverrides() {
  console.log('\n  CONSTANT OVERRIDES (scripts/verify-team-play.ts)\n');
  let failed = 0;
  for (const [k, { file, constants, suites }] of CONSTANT_OVERRIDES.entries()) {
    const dir = resolve(cacheDir, `override-${process.pid}-${k}`);
    const set = Object.entries(constants)
      .map(([name, value]) => `${name} = ${value}`)
      .join(', ');
    try {
      await ssrBuild('scripts/verify-team-play.ts', dir, [...bareStart(), overrideConstants(file, constants)]);
      const suite = await import(pathToFileURL(resolve(dir, 'verify-team-play.js')).href);
      for (const [name, expected] of suites) {
        try {
          console.log(`  [PASS] ${set}: ${name} (${suite[name](expected)})`);
        } catch (err) {
          failed += 1;
          console.error(`  [FAIL] ${set}: ${name}:`, err);
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  console.log(failed === 0 ? '\n  CONSTANT OVERRIDES PASSED.\n' : `\n  [FAIL] ${failed} constant override suite(s) failed.\n`);
  return failed === 0 ? 0 : 1;
}

/** The arenas (scripts/verify-maps.ts), in a bundle of their own: they bring three.js in. Returns 0 if every suite passed */
async function runMapSuites() {
  const dir = resolve(cacheDir, `maps-${process.pid}`);
  try {
    await ssrBuild('scripts/verify-maps.ts', dir);
    const { main } = await import(pathToFileURL(resolve(dir, 'verify-maps.js')).href);
    return main();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Requiem's head start (scripts/start-skulls.test.ts), on the real numbers. Returns 0 if every suite passed */
async function runHeadStartSuites() {
  const dir = resolve(cacheDir, `start-skulls-${process.pid}`);
  try {
    await ssrBuild('scripts/start-skulls.test.ts', dir);
    const { main } = await import(pathToFileURL(resolve(dir, 'start-skulls.test.js')).href);
    return main();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The DIAGNOSTICS tables of npm run skills (scripts/skill-diagnostics.test.ts), in a bundle of their own: the
 * report hooks the engine's methods, which no other suite should play on. Returns 0 if every suite passed
 */
async function runSkillReportSuites() {
  const dir = resolve(cacheDir, `skill-report-${process.pid}`);
  try {
    await ssrBuild('scripts/skill-diagnostics.test.ts', dir);
    const { main } = await import(pathToFileURL(resolve(dir, 'skill-diagnostics.test.js')).href);
    return main();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

try {
  await ssrBuild('scripts/verify-skill-entity.ts', outDir, bareStart());
  const { main } = await import(pathToFileURL(resolve(outDir, 'verify-skill-entity.js')).href);
  process.exitCode = await main();
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
// (these run even when a suite above failed, so these constants are checked either way)
if ((await runConstantOverrides()) !== 0) process.exitCode = 1;
if ((await runMapSuites()) !== 0) process.exitCode = 1;
if ((await runHeadStartSuites()) !== 0) process.exitCode = 1;
if ((await runSkillReportSuites()) !== 0) process.exitCode = 1;
