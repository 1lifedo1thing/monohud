import type { Vec3 } from './projection';
import type { WireJoint } from './joints';

export type WireModel = {
  vertices: Vec3[];
  edges: (readonly [number, number])[];
  /** Uniform scale for the hologram viewport. Geometry and joint travel remain in model units. */
  displayScale?: number;
  /** Ordered corners of a planar panel. Surfaces and wires share the same posed vertices. */
  faces?: number[][];
  /** Optional per-face reflectance from 0 (absorbing) to 1 (bare alloy). */
  faceReflectance?: number[];
  /** Indices into edges for thinner, lower-contrast linework such as glazing bars or seams. */
  detailEdges?: number[];
  /** Ordered child-to-carrier transforms. Vertices may belong to more than one joint. */
  joints?: WireJoint[];
};

export function fineLines(model: WireModel): WireModel {
  return { ...model, detailEdges: model.edges.map((_, index) => index) };
}

const empty = (): WireModel => ({ vertices: [], edges: [] });

export function merge(...models: WireModel[]): WireModel {
  const result = empty();
  const hasReflectance = models.some(model => model.faceReflectance !== undefined);
  for (const model of models) {
    const base = result.vertices.length;
    if (model.faces?.length) {
      (result.faces ??= []).push(...model.faces.map(face => face.map(i => i + base)));
      if (hasReflectance) (result.faceReflectance ??= []).push(...(model.faceReflectance ?? model.faces.map(() => 1)));
    }
    if (model.joints?.length) {
      (result.joints ??= []).push(...model.joints.map(joint => ({
        ...joint, vertices: joint.vertices.map(index => index + base),
      })));
    }
    if (model.detailEdges?.length) {
      const edgeBase = result.edges.length;
      (result.detailEdges ??= []).push(...model.detailEdges.map(index => index + edgeBase));
    }
    result.vertices.push(...model.vertices);
    result.edges.push(...model.edges.map(([a, b]) => [a + base, b + base] as const));
  }
  return result;
}

export type Section = readonly [z: number, halfWidth: number, halfHeight: number, lift?: number];

/** Skins elliptical sections along the z axis. */
export function loft(sections: Section[], sides = 8, offset: Vec3 = [0, 0, 0]): WireModel {
  const model = empty();
  sections.forEach(([z, width, height, lift = 0], ring) => {
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2 + Math.PI / sides;
      model.vertices.push([Math.cos(angle) * width + offset[0], Math.sin(angle) * height + lift + offset[1], z + offset[2]]);
      const current = ring * sides + side;
      model.edges.push([current, ring * sides + ((side + 1) % sides)]);
      if (ring > 0) model.edges.push([current, current - sides]);
    }
  });
  return model;
}

export function box([x, y, z]: Vec3, [width, height, length]: Vec3): WireModel {
  const vertices: Vec3[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) vertices.push([x + sx * width, y + sy * height, z + sz * length]);
  const edges: (readonly [number, number])[] = [
    [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  return { vertices, edges };
}

/** A closed flat outline, mirrored across the centreline when `mirror` is set. */
export function plate(points: Vec3[], mirror = true): WireModel {
  const single: WireModel = { vertices: [...points], edges: points.map((_, index) => [index, (index + 1) % points.length] as const) };
  if (!mirror) return single;
  return merge(single, { vertices: points.map(([x, y, z]) => [-x, y, z] as const), edges: single.edges });
}

export function ring(z: number, radius: number, sides = 20): WireModel {
  return loft(
    [
      [z - 0.03, radius, radius],
      [z + 0.03, radius, radius],
    ],
    sides,
  );
}
