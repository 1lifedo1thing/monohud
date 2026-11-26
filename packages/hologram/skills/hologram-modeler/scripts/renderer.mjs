import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// The standalone skill archive carries the exact ESM renderer from the package build.
export function resolveRenderer() {
  const bundled = new URL('../assets/renderer.mjs', import.meta.url);
  if (existsSync(bundled)) return bundled;
  for (const from of [import.meta.url, resolve('package.json')]) {
    try {
      return pathToFileURL(createRequire(from).resolve('@monohud/hologram'));
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
    }
  }
  throw new Error('Build or install @monohud/hologram, or use the standalone skill archive with its bundled renderer.');
}
