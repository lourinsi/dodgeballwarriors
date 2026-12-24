#!/usr/bin/env node
/**
 * Terminal launcher for the 2v2 AI trainer (npm run train:2v2 -- --help).
 *
 * Bundles scripts/train-ai-2v2.ts and the pure TypeScript engine into a temporary SSR bundle
 * with Vite (under a second) so worker threads execute 60Hz headless matches natively.
 */
import { rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'node_modules/.cache/train-ai-2v2', `run-${process.pid}`);

try {
  await build({
    root,
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    build: {
      ssr: resolve(root, 'scripts/train-ai-2v2.ts'),
      outDir,
      emptyOutDir: true,
      minify: false,
      sourcemap: false,
      copyPublicDir: false,
      reportCompressedSize: false,
    },
  });
  const { main } = await import(pathToFileURL(resolve(outDir, 'train-ai-2v2.js')).href);
  process.exitCode = await main(process.argv.slice(2));
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
