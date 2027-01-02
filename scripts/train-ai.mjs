#!/usr/bin/env node
/**
 * Terminal launcher for the dual-mode headless AI trainer (npm run train -- --help).
 *
 * Bundles scripts/train-ai.ts and the pure TypeScript engine into a temporary SSR bundle
 * with Vite (under a second) so worker threads execute 60Hz headless matches natively.
 */
import { rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'node_modules/.cache/train-ai', `run-${process.pid}`);
const repair = process.argv[2] === '--repair';
const entry = repair ? 'repair-ai' : 'train-ai';

try {
  await build({
    root,
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    build: {
      ssr: resolve(root, `scripts/${entry}.ts`),
      outDir,
      emptyOutDir: true,
      minify: false,
      sourcemap: false,
      copyPublicDir: false,
      reportCompressedSize: false,
    },
  });
  const { main } = await import(pathToFileURL(resolve(outDir, `${entry}.js`)).href);
  process.exitCode = await main(process.argv.slice(repair ? 3 : 2));
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
