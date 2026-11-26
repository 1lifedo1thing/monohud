// Run this file with Node to write a portable WireModel JSON document to stdout.
import { resolveRenderer } from '../scripts/renderer.mjs';
const { assertWireModel, box, fineLines, loft, merge, plate } = await import(resolveRenderer().href);

// The split bow keeps the sensor's forward field clear. Each boom narrows at its tip.
function boom(x) {
  return loft([
    [-0.95, 0.12, 0.09], [-0.72, 0.17, 0.12], [-0.28, 0.16, 0.10],
    [0.38, 0.10, 0.07], [0.90, 0.07, 0.045], [1.02, 0.018, 0.018],
  ], 6, [x, 0, 0]);
}

const cabin = loft([
  [-0.87, 0.16, 0.11], [-0.60, 0.23, 0.16], [-0.27, 0.18, 0.12], [-0.12, 0.10, 0.08],
], 6, [0, 0.02, 0]);
const crossbeam = box([0, -0.025, -0.55], [0.45, 0.035, 0.095]);
const braces = plate([[0.13, 0.02, -0.62], [0.45, 0.02, 0.18], [0.45, 0.02, -0.12]]);
const mast = box([0, 0.18, -0.33], [0.025, 0.12, 0.025]);
const receiver = loft([
  [-0.40, 0.045, 0.045], [-0.34, 0.11, 0.085], [-0.23, 0.23, 0.16],
], 10, [0, 0.30, 0]);

// The horn sits out in front of the aperture. Its three fine support wires land
// on actual rim vertices, so the dish and feed stay connected from every angle.
const horn = loft([[-.10,.028,.023],[-.062,.046,.036]],6,[0,.30,0]);
const rim = receiver.vertices.slice(-10);
const feedSupports = fineLines({
  vertices: [horn.vertices[0], rim[0], horn.vertices[2], rim[3], horn.vertices[4], rim[7]],
  edges: [[0,1],[2,3],[4,5]],
});
const surveyor = merge(boom(-0.45), boom(0.45), cabin, crossbeam, braces, mast, receiver, horn, feedSupports);
assertWireModel(surveyor);
console.log(JSON.stringify(surveyor));
