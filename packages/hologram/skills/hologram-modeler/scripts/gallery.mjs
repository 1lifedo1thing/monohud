import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { resolveRenderer } from './renderer.mjs';

const asset = name => new URL('../assets/gallery/' + name, import.meta.url);
const safeId = id => typeof id === 'string' && /^[\p{L}\p{N}][\p{L}\p{N}._-]*$/u.test(id);
const hasText = value => typeof value === 'string' && value.trim().length > 0;
const fraction = number => Number.isFinite(number) && number >= 0 && number <= 1;

function validTail(tail, exit, vertices) {
  if (tail === undefined) return true;
  if (Array.isArray(tail)) return tail.length === 3 && tail.every(Number.isFinite);
  return tail && Number.isInteger(tail.from) && tail.from >= 0 && tail.from < vertices.length &&
    Number.isFinite(tail.length) && tail.length > 0 &&
    vertices[exit].some((value, i) => value !== vertices[tail.from][i]);
}

async function readStudy(study, model, loadModel) {
  if (study === undefined) return undefined;
  if (!study || !hasText(study.title) || !hasText(study.control)) throw new Error('A study needs a title and control label.');
  const { title, control, description = '', stops, initial = 0 } = study;
  if (!fraction(initial) || typeof description !== 'string') throw new Error('Invalid study initial progress or description.');
  if (!Array.isArray(stops) || stops.length < 2 || stops[0]?.[0] !== 0 || stops.at(-1)?.[0] !== 1 ||
      !stops.every((s,i) => Array.isArray(s) && fraction(s[0]) && hasText(s[1]) && (!i || s[0] > stops[i-1][0]))) {
    throw new Error('Expected named, increasing study stops from 0 to 1.');
  }
  if (!Array.isArray(study.views) || !study.views.length || study.views.length > 2) throw new Error('A study needs one or two views.');
  const views = [];
  for (const view of study.views) {
    if (!view || !hasText(view.label) || !Number.isFinite(view.angle)) throw new Error('Each view needs a label and camera angle in degrees.');
    if (view.projection !== undefined && view.projection !== 'top') throw new Error('Unknown study projection.');
    if (view.elevation !== undefined && (!Number.isFinite(view.elevation) || Math.abs(view.elevation)>90)) throw new Error('View elevation must be between -90 and 90 degrees.');
    const alternate = view.model === undefined ? undefined : await loadModel(view.model);
    const wire = alternate ?? model;
    if (!wire.joints?.length) throw new Error('A study view needs an articulated model.');
    if (alternate && !safeId(view.id)) throw new Error('An alternate model needs a filename-safe id.');
    if (view.trace !== undefined && (!Array.isArray(view.trace) || !hasText(view.trace[0]) ||
        !Number.isInteger(view.trace[1]) || view.trace[1] < 0 || view.trace[1] >= wire.vertices.length)) {
      throw new Error('A motion path needs a label and an existing vertex index.');
    }
    if (view.lights !== undefined) {
      if (!Array.isArray(view.lights)) throw new Error('View lights must be an array.');
      for (const light of view.lights) {
        if (!light || !Number.isInteger(light.vertex) || light.vertex < 0 || light.vertex >= wire.vertices.length ||
            (light.aperture !== undefined && (light.tail === undefined || !Array.isArray(light.aperture) ||
              light.aperture.length !== 2 || !light.aperture.every(v => Number.isFinite(v) && v > 0))) ||
            (light.arcTo !== undefined && (!Number.isInteger(light.arcTo) || light.arcTo < 0 || light.arcTo >= wire.vertices.length || light.arcTo === light.vertex || light.tail !== undefined)) ||
            !validTail(light.tail, light.vertex, wire.vertices) ||
            !Array.isArray(light.keys) || light.keys.length < 2 || light.keys[0]?.[0] !== 0 || light.keys.at(-1)?.[0] !== 1 ||
            !light.keys.every((k,i) => Array.isArray(k) && k.length === 2 && fraction(k[0]) && fraction(k[1]) &&
              (i === 0 || k[0] > light.keys[i-1][0]))) throw new Error('Invalid light anchor, tail or intensity track.');
      }
    }
    views.push({ label:view.label, angle:view.angle, elevation:view.elevation, projection:view.projection, trace:view.trace, lights:view.lights, id:view.id, model:alternate });
  }
  return { title, control, description, initial, stops, views };
}

function landmarksFor(value = []) {
  if (!Array.isArray(value)) throw new Error('landmarks must be an array.');
  for (const item of value) {
    if (!Array.isArray(item) || item.length !== 2) throw new Error('Expected [label, [x, y, z]] in landmarks.');
    const [label, point] = item;
    if (typeof label !== 'string' || !label.trim() || !Array.isArray(point) || point.length !== 3 ||
        ![...point].every(Number.isFinite)) throw new Error('Each landmark needs a label and three finite coordinates.');
  }
  return value;
}

/** Render a JSON fleet manifest as a self-contained HTML document. Relative model paths use baseDir. */
export async function renderGallery(entries, { baseDir = process.cwd(), overviewFirst = false, initialStudy = '' } = {}) {
  if (!Array.isArray(entries) || !entries.length) throw new Error('Expected a nonempty array of gallery entries.');
  const renderer = resolveRenderer();
  const { assertWireModel } = await import(renderer.href);
  const loadModel = async source => {
    const model = typeof source === 'string' ? JSON.parse(await readFile(resolve(baseDir, source), 'utf8')) : source;
    assertWireModel(model);
    return model;
  };
  const ships = [];
  const ids = new Set();
  for (const [index, entry] of entries.entries()) {
    try {
      if (!entry || typeof entry !== 'object') throw new Error('Expected an object.');
      const { id, name, role = '', feature = '' } = entry;
      if (!safeId(id)) {
        throw new Error('Use a filename-safe id starting with a letter or digit.');
      }
      if (ids.has(id)) throw new Error('Duplicate id: ' + id);
      ids.add(id);
      if (typeof name !== 'string' || !name.trim()) throw new Error('A display name is required.');
      if (typeof role !== 'string' || typeof feature !== 'string') throw new Error('role and feature must be text.');
      const model = await loadModel(entry.model);
      const study = await readStudy(entry.study, model, loadModel);
      ships.push({ id, name, role, feature, landmarks: landmarksFor(entry.landmarks), model, study });
    } catch (error) {
      throw new Error(`Entry ${index + 1} (${entry?.id ?? 'unnamed'}): ${error.message}`, { cause: error });
    }
  }
  if (initialStudy && !ships.some(ship => ship.id === initialStudy && ship.study)) throw new Error('Unknown initial study: ' + initialStudy);
  const [template, styles, components, script, font, license] = await Promise.all([
    readFile(asset('gallery.html.in'), 'utf8'), readFile(asset('gallery.css'), 'utf8'),
    readFile(new URL('gallery-ui.css', renderer), 'utf8'), readFile(new URL('gallery-ui.js', renderer), 'utf8'),
    readFile(asset('assets/geist-mono.woff2')), readFile(asset('assets/Geist-LICENSE.txt'), 'utf8'),
  ]);
  const contents = {
    INITIAL_VIEW: initialStudy ? 'mechanisms' : overviewFirst && ships.length > 1 ? 'overview' : 'inspector',
    INITIAL_STUDY: initialStudy,
    GALLERY_CSS: components + '\n' + styles.replace('GEIST_FONT', font.toString('base64')).replace('GEIST_LICENSE', () => license),
    GALLERY_MODULE: script.replace(/<\/script/gi, '<\\/script'),
    FLEET_JSON: JSON.stringify(ships).replaceAll('<', '\\u003c'),
  };
  return template.replace(/INITIAL_VIEW|INITIAL_STUDY|GALLERY_CSS|GALLERY_MODULE|FLEET_JSON/g, key => contents[key]);
}
