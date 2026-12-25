#!/usr/bin/env node
/**
 * Headless verification runner for the Pass 1 SkillEntity architecture refactor.
 * Bundles scripts/verify-skill-entity.ts + src/engine with Vite SSR and executes all assertions.
 * Then it rebuilds the Requiem suites with their constants overridden (runRequiemOverrides).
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
 */
const REQUIEM_OVERRIDES = [
  {
    constants: { REQUIEM_SKELETON_SPEED_MULT: 1.25, REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC: 0.75 },
    suites: [
      ['verifyRequiemMultScaling', 1.25],
      ['verifyRequiemPopInterval', 0.75],
    ],
  },
  { constants: { REQUIEM_SKELETON_SPEED_MULT: 2 }, suites: [['verifyRequiemMultScaling', 2]] },
];

/** For one build, rewrites `export const NAME = <number>;` in skelly_belly_skills.ts (it fails if a name is not there) */
function overrideSkellyConstants(constants) {
  return {
    name: 'requiem-constant-overrides',
    enforce: 'pre',
    transform(code, id) {
      if (!id.split('?')[0].replace(/\\/g, '/').endsWith('/src/engine/warriors/constants/skelly_belly_skills.ts')) return null;
      let out = code;
      for (const [name, value] of Object.entries(constants)) {
        const definition = new RegExp(`export const ${name} = [0-9.]+;`);
        if (!definition.test(out)) throw new Error(`${name} is not defined as a plain number in skelly_belly_skills.ts`);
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
async function runRequiemOverrides() {
  console.log('\n  REQUIEM CONSTANT OVERRIDES (scripts/verify-team-play.ts)\n');
  let failed = 0;
  for (const [k, { constants, suites }] of REQUIEM_OVERRIDES.entries()) {
    const dir = resolve(cacheDir, `requiem-${process.pid}-${k}`);
    const set = Object.entries(constants)
      .map(([name, value]) => `${name} = ${value}`)
      .join(', ');
    try {
      await ssrBuild('scripts/verify-team-play.ts', dir, [overrideSkellyConstants(constants)]);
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
  console.log(failed === 0 ? '\n  REQUIEM OVERRIDES PASSED.\n' : `\n  [FAIL] ${failed} Requiem override suite(s) failed.\n`);
  return failed === 0 ? 0 : 1;
}

try {
  await ssrBuild('scripts/verify-skill-entity.ts', outDir);
  const { main } = await import(pathToFileURL(resolve(outDir, 'verify-skill-entity.js')).href);
  process.exitCode = await main();
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
// (these run even when a suite above failed, so the Requiem constants are checked either way)
if ((await runRequiemOverrides()) !== 0) process.exitCode = 1;
