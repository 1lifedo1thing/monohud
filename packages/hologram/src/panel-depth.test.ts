import { describe, expect, it } from 'vitest';
import { PanelDepth, visibleSpans, type DepthPoint } from './panel-depth';

const point = (x: number, y: number, q: number): DepthPoint => ({x, y, q});
const panel = [point(2,2,.2), point(22,2,.4), point(22,14,.4), point(2,14,.2)];
const face = [0,1,2,3];
const spans = (buffer: PanelDepth, a: DepthPoint, b: DepthPoint) => {
  const result: number[][] = [];
  visibleSpans(buffer,a,b,(from,to) => result.push([from,to]));
  return result;
};

describe('opaque panels and their wire overlays', () => {
  it('clips a crossing wire at the local depth and leaves a seam on a slope continuous', () => {
    const buffer = new PanelDepth(24,16);
    buffer.paint(panel,face,new Uint32Array(24*16),1);
    const wire = spans(buffer,point(3,6,.3),point(21,6,.3));
    expect(wire).toHaveLength(1);
    expect(wire[0]![0]).toBe(0);
    expect(wire[0]![1]).toBeCloseTo(.5,2);
    for (const offset of [.01,.17,.51,.86,.99]) {
      const a = point(3+offset,6,.21+offset*.01), b = point(21+offset,10,.39+offset*.01);
      expect(spans(buffer,a,b)).toEqual([[0,1]]);
      expect(spans(buffer,{...a,q:a.q-.0001},{...b,q:b.q-.0001})).toEqual([]);
    }
  });

  it('keeps the nearest surface on either side of intersecting panels regardless of order', () => {
    const flat = panel.map(p => ({...p,q:.3}));
    for (const reverse of [true,false]) {
      const buffer = new PanelDepth(24,16);
      const pixels = new Uint32Array(24*16);
      const draw = (slope: boolean) => buffer.paint(slope ? panel : flat,face,pixels,slope ? 1 : 2);
      draw(reverse); draw(!reverse);
      expect(pixels[8*24+7]).toBe(2);
      expect(pixels[8*24+18]).toBe(1);
      buffer.clear();
      expect(buffer.visible(7,8,.1)).toBe(true);
    }
  });

  it('leaves the notch of a concave panel open in either winding', () => {
    const outline = [[2,2],[14,2],[14,14],[10,14],[10,6],[6,6],[6,14],[2,14]].map(([x,y]) => point(x!,y!,.3));
    for (const order of [[0,1,2,3,4,5,6,7], [7,6,5,4,3,2,1,0]]) {
      const buffer = new PanelDepth(16,16);
      buffer.paint(outline,order,new Uint32Array(256),1);
      expect(buffer.visible(8,10,.2)).toBe(true);
      expect(buffer.visible(4,10,.2)).toBe(false);
    }
  });
});
