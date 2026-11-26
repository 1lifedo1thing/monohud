import { fineLines, merge, plate } from '@monohud/hologram';

export const tau = 2 * Math.PI;
export const line = (...points) => ({ vertices: points, edges: points.slice(1).map((_, i) => [i, i + 1]) });
export const transform = (model, fn) => ({ ...model, vertices: model.vertices.map(fn) });
export const pair = part => merge(part, transform(part, ([x, y, z]) => [-x, y, z]));
export const lerp = (from, to, t) => from.map((v, i) => v + (to[i] - v) * t);
export const samples = (count, fn) => Array.from({ length: count + 1 }, (_, i) => fn(i / count));
export const rotateY = ([x, y, z], angle) => [x * Math.cos(angle) + z * Math.sin(angle), y, z * Math.cos(angle) - x * Math.sin(angle)];

export function paintFaces(mesh, tone) {
  if (!mesh.faces?.length) return mesh;
  const faceReflectance = typeof tone === 'function' ? mesh.faces.map(tone) : mesh.faces.map(() => tone);
  return { ...mesh, faceReflectance };
}

// Remove spatially coincident edges sharing identical joint transforms while keeping vertex indices intact.
export function dedupeEdges(model) {
  const memberships = Array.from({ length: model.vertices.length }, () => []);
  model.joints?.forEach((joint, jointIndex) => {
    for (const vertexIndex of joint.vertices) memberships[vertexIndex].push(jointIndex);
  });
  const keys = model.vertices.map(([x, y, z], index) => {
    const coords = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
    return `${coords}@${memberships[index].join(',')}`;
  });
  const detail = new Set(model.detailEdges);
  const seen = new Map();
  const edges = [];
  const fineFlags = [];
  model.edges.forEach(([a, b], index) => {
    const ka = keys[a], kb = keys[b];
    if (ka === kb) return;
    const edgeKey = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    const isFine = detail.has(index);
    const existing = seen.get(edgeKey);
    if (existing === undefined) {
      seen.set(edgeKey, edges.length);
      edges.push([a, b]);
      fineFlags.push(isFine);
    } else if (!isFine && fineFlags[existing]) {
      // Structural silhouette edges take priority over coincident detail seams.
      fineFlags[existing] = false;
    }
  });
  const detailEdges = fineFlags.flatMap((fine, index) => (fine ? [index] : []));
  const cleaned = { ...model, edges };
  if (detailEdges.length) cleaned.detailEdges = detailEdges;
  else delete cleaned.detailEdges;
  return cleaned;
}

// Connect corresponding corners of successive cross-sections, preserving hard creases.
export function skin(sections) {
  const sides = sections[0].length;
  const edges = [];
  sections.forEach((_, ring) => {
    for (let i = 0; i < sides; i++) {
      const index = ring * sides + i;
      edges.push([index, ring * sides + (i + 1) % sides]);
      if (ring) edges.push([index - sides, index]);
    }
  });
  return { vertices: sections.flat(), edges };
}

// A tapered structural member oriented between two model-space attachment points.
export function strut(start, end, startRadius, endRadius = startRadius, sides = 4) {
  const diff = end.map((v, i) => v - start[i]);
  const unit = vector => vector.map(v => v / Math.hypot(...vector));
  const cross = ([a,b,c], [x,y,z]) => [b*z-c*y, c*x-a*z, a*y-b*x];
  const axis = unit(diff);
  const across = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1,0,0] : [0,1,0]));
  const up = cross(across, axis);
  const section = (center, radius) => Array.from({ length: sides }, (_, i) => {
    const angle = tau * (i + 0.5) / sides;
    return center.map((v, j) => v + radius * (across[j] * Math.cos(angle) + up[j] * Math.sin(angle)));
  });
  return skin([section(start, startRadius), section(end, endRadius)]);
}

// Skin only the opaque pieces. Trusses, cable runs and the clear optical path remain open.
export function shell(mesh, sides) {
  const faces = [];
  const end = mesh.vertices.length-sides;
  for (let start=0; start<end; start+=sides) {
    for (let i=0; i<sides; i++) {
      const a=start+i, b=start+(i+1)%sides;
      faces.push([a,b,b+sides,a+sides]);
    }
  }
  const cap = Array.from({length:sides},(_,i)=>i);
  faces.push(cap,cap.map(i=>end+i));
  return { ...mesh, faces };
}

export function foil(points) {
  return { ...plate(points,false), faces:[points.map((_,i)=>i)] };
}


// A recessed emitter, a flared lip and a fixed centerline inside the engine housing.
export function driveBell(x, y, z, radius) {
  const sides = 12;
  const rings = [[.70,1.20], [.75,.72], [1.00,0], [.88,-.06], [.56,.52]];
  const rows = rings.map(([r, depth]) => Array.from({length:sides}, (_, i) => {
    const angle = tau * (i + .5) / sides;
    return [x + radius*r*Math.cos(angle), y + radius*r*Math.sin(angle), z + radius*depth];
  }));
  const outer = shell(skin(rows), sides);
  outer.faces = outer.faces.slice(0,-2);
  const bandTones = [.60, .76, .88, .18];
  const shadedOuter = paintFaces(outer, (_, i) => bandTones[Math.floor(i / sides)] ?? .50);
  const exit = [x,y,z], inlet = [x,y,z+radius*1.2];
  const emitter = paintFaces(foil(rows[4]), .10);
  const core = paintFaces(shell(strut(inlet,exit,radius*.17,radius*.07,8),8), .42);
  return { model:merge(shadedOuter,emitter,core,fineLines(line(inlet,exit))), exit, inlet };
}
