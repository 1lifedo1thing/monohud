import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { assertWireModel } from '@monohud/hologram';
import { renderGallery } from '@monohud/hologram/gallery';

const roundPoint = point => point.map(value => Number(value.toFixed(6)));

export async function writeFleet(fleet, directory, options = {}) {
  const here = path => new URL(path, directory);
  await mkdir(here('models/'), { recursive: true });
  const names = new Set();
  async function saveModel(id, wire) {
    if (typeof id !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N}._-]*$/u.test(id) || names.has(id)) {
      throw new Error('Each model file needs a unique, filename-safe id.');
    }
    names.add(id);
    const model = { ...wire, vertices:wire.vertices.map(roundPoint) };
    assertWireModel(model);
    const path = 'models/' + id + '.json';
    await writeFile(here(path), JSON.stringify(model) + '\n');
    return path;
  }
  const entries = [];
  for (const { build, study, ...spec } of fleet) {
    const path = await saveModel(spec.id, build());
    const landmarks = spec.landmarks.map(([label, point]) => [label, roundPoint(point)]);
    const entry = { ...spec, landmarks, model:path };
    if (study) {
      const views = [];
      for (const view of study.views) {
        views.push(view.model ? { ...view, model:await saveModel(view.id, view.model) } : view);
      }
      entry.study = { ...study, views };
    }
    entries.push(entry);
  }
  const html = await renderGallery(entries, { ...options, baseDir: fileURLToPath(here('.')) });
  await writeFile(here('fleet.json'), JSON.stringify(entries, null, 2) + '\n');
  await writeFile(here('index.html'), html);
  console.log('Built ' + entries.length + ' ships and their offline gallery.');
}
