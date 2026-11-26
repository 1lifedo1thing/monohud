import { describe, expect, it } from 'vitest';
import { fineLines, merge, type WireModel } from './geometry';
import { assertWireModel } from './validate';

const plate: WireModel = {
  vertices: [[0,0,0], [1,0,0], [0,1,0]],
  edges: [[0,1], [1,2]],
};

describe('detail line indices', () => {
  it('preserves the line assignments through nested assembly and JSON export', () => {
    const detailed = fineLines(plate);
    const model = merge(plate, merge(detailed, plate), detailed);
    const loaded = JSON.parse(JSON.stringify(model));
    assertWireModel(loaded);
    expect(loaded.detailEdges).toEqual([2, 3, 6, 7]);
    expect(loaded.edges[6]).toEqual([9, 10]);
    expect(plate.detailEdges).toBeUndefined();
  });

  it('accepts plain wireframes and rejects a detail index past the last edge', () => {
    expect(() => assertWireModel(plate)).not.toThrow();
    expect(() => assertWireModel({ ...plate, detailEdges: [2] })).toThrow(/detailEdges/);
  });
});

describe('panel faces', () => {
  it('keeps finishes aligned across mixed bare and coated panels', () => {
    const bare = { ...plate, faces: [[0, 1, 2]] };
    const glass = { ...bare, faceReflectance: [.14] };
    const model = merge(bare, merge(glass, plate, bare));
    assertWireModel(model);
    expect(model.faceReflectance).toEqual([1, .14, 1]);
    for (const invalid of [[.14], [1, 1, 1.01]]) {
      expect(() => assertWireModel({ ...model, faceReflectance: invalid })).toThrow(/faceReflectance/);
    }
  });
  it('keeps each panel on its own vertices through nested merges and JSON export', () => {
    const panel = { ...plate, faces: [[2, 0, 1]] };
    const loaded = JSON.parse(JSON.stringify(merge(plate, merge(panel, panel))));
    assertWireModel(loaded);
    expect(loaded.faces).toEqual([[5, 3, 4], [8, 6, 7]]);
    expect(panel.faces).toEqual([[2, 0, 1]]);
  });

  it('rejects short faces, repeated corners and missing vertices', () => {
    for (const face of [[0, 1], [0, 1, 1], [0, 1, 3]]) {
      expect(() => assertWireModel({ ...plate, faces: [face] })).toThrow(/faces/);
    }
  });
});
