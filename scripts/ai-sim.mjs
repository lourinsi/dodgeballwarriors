#!/usr/bin/env node
/**
 * Terminal launcher for the headless AI vs AI simulator (npm run sim -- --help).
 *
 * The engine uses bundler-style (extensionless) TypeScript imports that plain Node can't
 * load, so this first bundles scripts/ai-sim.ts and the engine into one JavaScript file
 * with Vite (well under a second), then runs it. The simulator's worker threads load that
 * same file.
 */
import { rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// One folder per run, so two runs at once never overwrite each other's bundle
const outDir = resolve(root, 'node_modules/.cache/ai-sim', `run-${process.pid}`);

try {
  await build({
    root,
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    build: {
      ssr: resolve(root, 'scripts/ai-sim.ts'),
      outDir,
      emptyOutDir: true,
      minify: false,
      sourcemap: false,
      copyPublicDir: false,
      reportCompressedSize: false,
    },
  });
  const { main } = await import(pathToFileURL(resolve(outDir, 'ai-sim.js')).href);
  process.exitCode = await main(process.argv.slice(2));
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
