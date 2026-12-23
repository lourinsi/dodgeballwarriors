#!/usr/bin/env node
/**
 * Headless verification runner for the Pass 1 SkillEntity architecture refactor.
 * Bundles scripts/verify-skill-entity.ts + src/engine with Vite SSR and executes all assertions.
 */
import { rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'node_modules/.cache/verify-skill-entity', `run-${process.pid}`);

try {
  await build({
    root,
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    build: {
      ssr: resolve(root, 'scripts/verify-skill-entity.ts'),
      outDir,
      emptyOutDir: true,
      minify: false,
      sourcemap: false,
      copyPublicDir: false,
      reportCompressedSize: false,
    },
  });
  const { main } = await import(pathToFileURL(resolve(outDir, 'verify-skill-entity.js')).href);
  process.exitCode = await main();
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
