// Bundle the gallery UI at authoring time so offline consumers only need Node to generate HTML.
import { build } from 'esbuild';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path => resolve(root, path);
const result = await build({
  absWorkingDir:root,
  entryPoints:['skills/hologram-modeler/assets/gallery/gallery.jsx'],
  outfile:'dist/gallery-ui.js',
  alias:{
    '@monohud/react':source('../react/src/index.ts'),
    '@monohud/css':source('../css/src/index.css'),
    '@monohud/fx':source('../fx/src/index.ts'),
    '@monohud/hologram':source('src/index.ts'),
  },
  bundle:true, format:'iife', platform:'browser', target:'es2022', jsx:'automatic',
  define:{'process.env.NODE_ENV':'"production"'},
  minify:true, legalComments:'inline', metafile:true,
});

// Include the notices of the packages actually shipped in the self-contained browser bundle.
const dependencies = new Set();
for (const input of Object.keys(result.metafile.inputs)) {
  const parts = source(input).split(sep);
  const index = parts.lastIndexOf('node_modules');
  if (index === -1) continue;
  const count = parts[index+1].startsWith('@') ? 3 : 2;
  dependencies.add(parts.slice(0,index+count).join(sep));
}
const notices = [await readFile(source('LICENSE'),'utf8')];
for (const dir of [...dependencies].sort()) {
  const license = (await readdir(dir)).find(name => /^licen[cs]e(?:\.(?:md|txt))?$/i.test(name));
  if (license) notices.push(await readFile(join(dir,license),'utf8'));
}
const bundle = source('dist/gallery-ui.js');
const notice = [...new Set(notices)].join('\n\n').replaceAll('*/','* /');
await writeFile(bundle, '/*!\n' + notice + '\n*/\n' + await readFile(bundle, 'utf8'));
