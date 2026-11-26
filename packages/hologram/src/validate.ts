import type { WireModel } from './geometry';

const vector = (value: unknown): value is [number, number, number] =>
  Array.isArray(value) && value.length === 3 && [value[0], value[1], value[2]].every(Number.isFinite);

function validateJoints(joints: unknown, vertexCount: number) {
  if (!Array.isArray(joints)) throw new TypeError('joints must be an array.');
  for (const [i, joint] of joints.entries()) {
    const path = 'joints[' + i + ']';
    if (!joint || typeof joint.name !== 'string' || !joint.name.trim() ||
        !['hinge', 'slide'].includes(joint.type)) throw new TypeError(path + ' needs a name and hinge or slide type.');
    if (!vector(joint.axis) || !Number.isFinite(Math.hypot(...joint.axis)) || Math.hypot(...joint.axis) === 0) {
      throw new TypeError(path + ' needs a finite, nonzero axis.');
    }
    if (joint.type === 'hinge' && !vector(joint.pivot)) throw new TypeError(path + ' needs a finite pivot.');
    if (!Array.isArray(joint.vertices) || !joint.vertices.length ||
        new Set(joint.vertices).size !== joint.vertices.length ||
        !joint.vertices.every((v: number) => Number.isInteger(v) && v >= 0 && v < vertexCount)) {
      throw new TypeError(path + ' must reference distinct, existing vertices.');
    }
    const keys = joint.keys;
    if (!Array.isArray(keys) || keys.length < 2 || keys[0]?.[0] !== 0 || keys.at(-1)?.[0] !== 1) {
      throw new TypeError(path + ' needs keys from progress 0 to 1.');
    }
    let previous = -1;
    for (const key of keys) {
      if (!Array.isArray(key) || key.length !== 2 || !Number.isFinite(key[0]) ||
          !Number.isFinite(key[1]) || key[0] <= previous) throw new TypeError(path + ' needs strictly ordered finite keys.');
      previous = key[0];
    }
  }
}

/** Check a deserialized model once when loading it, outside the draw loop. */
export function assertWireModel(value: unknown): asserts value is WireModel {
  if (!value || typeof value !== 'object' || !('vertices' in value) || !('edges' in value)) {
    throw new TypeError('Expected a model with vertices and edges.');
  }
  const { vertices, edges } = value;
  if ('displayScale' in value && value.displayScale !== undefined &&
      (typeof value.displayScale !== 'number' || !Number.isFinite(value.displayScale) || value.displayScale <= 0)) {
    throw new TypeError('displayScale must be a positive finite number.');
  }
  if (!Array.isArray(vertices) || !vertices.length || !Array.isArray(edges) || !edges.length) {
    throw new TypeError('vertices and edges must both be nonempty arrays.');
  }
  for (const [index, point] of vertices.entries()) {
    if (!vector(point)) {
      throw new TypeError(`vertices[${index}] must contain three finite coordinates.`);
    }
  }
  for (const [index, edge] of edges.entries()) {
    if (!Array.isArray(edge) || edge.length !== 2 ||
        ![edge[0], edge[1]].every(i => Number.isInteger(i) && i >= 0 && i < vertices.length)) {
      throw new TypeError(`edges[${index}] must reference two existing vertices by index.`);
    }
    const [a, b] = edge;
    if (vertices[a].every((coord: number, axis: number) => coord === vertices[b][axis])) {
      throw new TypeError(`edges[${index}] has zero length.`);
    }
  }
  if ('detailEdges' in value && value.detailEdges !== undefined) {
    const indices = value.detailEdges;
    if (!Array.isArray(indices)) throw new TypeError('detailEdges must be an array of edge indices.');
    for (const index of indices) {
      if (!Number.isInteger(index) || index < 0 || index >= edges.length) {
        throw new TypeError('detailEdges must reference existing edges by index.');
      }
    }
  }
  if ('faces' in value && value.faces !== undefined) {
    if (!Array.isArray(value.faces) || !value.faces.every(face => Array.isArray(face) && face.length >= 3 &&
        new Set(face).size === face.length && face.every(i => Number.isInteger(i) && i >= 0 && i < vertices.length))) {
      throw new TypeError('faces must contain polygons with distinct, existing vertex indices.');
    }
  }
  if ('faceReflectance' in value && value.faceReflectance !== undefined) {
    if (!('faces' in value) || !Array.isArray(value.faces) || !Array.isArray(value.faceReflectance) ||
        value.faceReflectance.length !== value.faces.length ||
        !value.faceReflectance.every(v => Number.isFinite(v) && v >= 0 && v <= 1)) {
      throw new TypeError('faceReflectance needs one number from 0 to 1 for each face.');
    }
  }
  if ('joints' in value && value.joints !== undefined) validateJoints(value.joints, vertices.length);
}
