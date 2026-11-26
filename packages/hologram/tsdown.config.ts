import { readFileSync } from 'node:fs';
import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts', 'src/react.tsx'],
  format: 'esm',
  dts: true,
  fixedExtension: false,
  // The renderer also travels as an embedded module inside standalone HTML.
  banner: { js: '/*!\n' + readFileSync(new URL('./LICENSE', import.meta.url), 'utf8') + '*/' },
  // The preview embeds the core entry as one offline browser module.
  external: ['@monohud/hologram', 'react', 'react/jsx-runtime'],
});
