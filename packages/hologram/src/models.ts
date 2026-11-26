import { box, loft, merge, plate, ring, type WireModel } from './geometry';
import type { Vec3 } from './projection';

const MODELS = {
  corvette: () =>
    merge(
      loft([[-0.96, 0.1, 0.06], [-0.74, 0.21, 0.11, 0.02], [-0.28, 0.27, 0.14, 0.04], [0.2, 0.19, 0.11, 0.02], [0.66, 0.09, 0.05], [1, 0.012, 0.01, -0.02]]),
      loft([[-0.5, 0.06, 0.05, 0.13], [-0.22, 0.09, 0.07, 0.15], [0.06, 0.03, 0.03, 0.12]], 6),
      loft([[-1.04, 0.075, 0.075], [-0.7, 0.085, 0.085], [-0.22, 0.05, 0.05]], 8, [0.36, -0.03, 0]),
      loft([[-1.04, 0.075, 0.075], [-0.7, 0.085, 0.085], [-0.22, 0.05, 0.05]], 8, [-0.36, -0.03, 0]),
      plate([[0.24, -0.02, 0.22], [0.86, -0.1, -0.5], [0.86, -0.1, -0.74], [0.24, -0.02, -0.56]]),
      plate([[0.4, -0.02, -0.06], [0.68, -0.07, -0.4], [0.5, -0.05, -0.56]]),
      plate([[0.05, 0.14, -0.42], [0.04, 0.38, -0.82], [0.04, 0.38, -0.94], [0.05, 0.12, -0.8]]),
    ),
  frigate: () =>
    merge(
      loft([[-0.92, 0.05, 0.05], [0.92, 0.05, 0.05]], 6),
      loft([[0.5, 0.1, 0.08], [0.72, 0.17, 0.12], [0.94, 0.09, 0.07], [1.02, 0.02, 0.02]]),
      box([0, 0.13, 0.62], [0.08, 0.05, 0.14]),
      ring(0.05, 0.42, 28),
      ring(0.16, 0.42, 28),
      loft([[-1, 0.12, 0.12], [-0.82, 0.17, 0.17], [-0.5, 0.13, 0.13]], 10),
      box([0.28, 0, 0.1], [0.14, 0.02, 0.02]),
      box([-0.28, 0, 0.1], [0.14, 0.02, 0.02]),
      box([0, 0.28, 0.1], [0.02, 0.14, 0.02]),
      box([0, -0.28, 0.1], [0.02, 0.14, 0.02]),
      loft([[-0.98, 0.06, 0.06], [-0.46, 0.07, 0.07], [-0.3, 0.03, 0.03]], 6, [0.27, 0.16, 0]),
      loft([[-0.98, 0.06, 0.06], [-0.46, 0.07, 0.07], [-0.3, 0.03, 0.03]], 6, [-0.27, 0.16, 0]),
    ),
  freighter: () => {
    const parts: WireModel[] = [
      loft([[-1, 0.09, 0.09], [1, 0.05, 0.05]], 6),
      loft([[0.72, 0.16, 0.13, 0.08], [0.9, 0.17, 0.14, 0.08], [1.04, 0.07, 0.07, 0.05]], 8),
      loft([[-1.04, 0.14, 0.14], [-0.84, 0.2, 0.2], [-0.72, 0.13, 0.13]], 10),
    ];
    for (let row = 0; row < 5; row += 1) {
      const z = 0.5 - row * 0.28;
      for (const x of [-0.2, 0.2]) for (const y of [-0.12, 0.13]) parts.push(box([x, y, z], [0.13, 0.08, 0.11]));
    }
    return merge(...parts);
  },
  swarm: () => {
    const parts: WireModel[] = [];
    // Fixed golden-angle spiral, so the formation stays stable between renders.
    for (let index = 0; index < 14; index += 1) {
      const angle = index * 2.399963;
      const radius = 0.2 + Math.sqrt(index / 14) * 0.72;
      const center: Vec3 = [Math.cos(angle) * radius, Math.sin(index * 1.7) * 0.32, Math.sin(angle) * radius];
      const size = 0.11;
      const [x, y, z] = center;
      parts.push({
        vertices: [[x, y, z + size * 1.5], [x - size, y - size * 0.4, z - size], [x + size, y - size * 0.4, z - size], [x, y + size * 0.6, z - size * 0.8]],
        edges: [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [3, 1]],
      });
    }
    return merge(...parts);
  },
} satisfies Record<string, () => WireModel>;

export type ModelName = keyof typeof MODELS;

const cache = new Map<ModelName, WireModel>();

export function wireModel(name: ModelName): WireModel {
  let model = cache.get(name);
  if (!model) {
    model = MODELS[name]();
    cache.set(name, model);
  }
  return model;
}
