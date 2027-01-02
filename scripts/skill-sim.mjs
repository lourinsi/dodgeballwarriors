#!/usr/bin/env node
/**
 * Terminal launcher for the skill report (npm run skills -- --help).
 *
 * Like scripts/ai-sim.mjs: the engine uses bundler-style (extensionless) TypeScript imports
 * that plain Node can't load, so this first bundles scripts/skill-sim.ts and the engine into
 * one JavaScript file with Vite, then runs it. The worker threads load that same file.
 */
import { rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// One folder per run, so two runs at once never overwrite each other's bundle
const outDir = resolve(root, 'node_modules/.cache/skill-sim', `run-${process.pid}`);

try {
  await build({
    root,
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    build: {
      ssr: resolve(root, 'scripts/skill-sim.ts'),
      outDir,
      emptyOutDir: true,
      // Not minified: the report hooks the engine's methods by name
      minify: false,
      sourcemap: false,
      copyPublicDir: false,
      reportCompressedSize: false,
    },
  });
  const { main } = await import(pathToFileURL(resolve(outDir, 'skill-sim.js')).href);
  process.exitCode = await main(process.argv.slice(2));
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
