#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { renderGallery } from './gallery.mjs';
import { resolveRenderer } from './renderer.mjs';

const usage = 'Usage:\n  hologram-preview model.json [preview.html]\n  hologram-preview --gallery fleet.json index.html';

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage);
    return;
  }
  const gallery = args[0] === '--gallery';
  const [input, output, ...extra] = gallery ? args.slice(1) : args;
  if (!input || input.startsWith('-') || extra.length || (gallery && !output) ||
      (output && !output.toLowerCase().endsWith('.html'))) {
    throw new Error(usage);
  }
  const data = JSON.parse(await readFile(input, 'utf8'));
  if (gallery) {
    const html = await renderGallery(data, { baseDir: dirname(resolve(input)) });
    await writeFile(output, html);
    console.log(resolve(output));
    return;
  }
  const entry = resolveRenderer();
  const { assertWireModel } = await import(entry.href);
  assertWireModel(data);
  console.log(`${data.vertices.length} vertices, ${data.edges.length} edges`);
  if (!output) return;

  if (data.joints?.length) {
    const name = basename(input, '.json');
    const study = { title:name, control:'Mechanism travel', stops:[[0,'Start'],[.5,'Midpoint'],[1,'End']],
      views:[{ label:name, angle:145 }] };
    const html = await renderGallery([{ id:'model', name, model:data, study }], { initialStudy:'model' });
    await writeFile(output, html);
    console.log(resolve(output));
    return;
  }
  const template = await readFile(new URL('./preview.html', import.meta.url), 'utf8');
  const core = (await readFile(entry)).toString('base64');
  const geometry = JSON.stringify({ vertices: data.vertices, edges: data.edges, detailEdges: data.detailEdges, faces: data.faces, faceReflectance: data.faceReflectance, displayScale: data.displayScale })
    .replaceAll('<', '\\u003c');
  const html = template.replace('CORE_MODULE_BASE64', core).replace('MODEL_JSON', () => geometry);
  await writeFile(output, html);
  console.log(resolve(output));
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
