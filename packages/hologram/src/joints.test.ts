import { describe, expect, it } from 'vitest';
import { merge, type WireModel } from './geometry';
import { poseVertices, withJoint, type JointSpec } from './joints';
import { assertWireModel } from './validate';

const arm: WireModel = { vertices:[[1,0,0],[2,0,0]], edges:[[0,1]] };
const hinge: JointSpec = { name:'Arm', type:'hinge', axis:[0,0,3], pivot:[1,0,0], keys:[[0,0],[1,90]] };
const rail: JointSpec = { name:'Carriage', type:'slide', axis:[2,0,0], keys:[[0,0],[.5,2],[1,2]] };

describe('wireframe articulation', () => {
  it('applies local joints before their carrier, with no drift when scrubbing backwards', () => {
    const model = merge(arm, withJoint(withJoint(arm,hinge),rail));
    const loaded = JSON.parse(JSON.stringify(model));
    assertWireModel(loaded);
    const end = poseVertices(loaded,1);
    expect(end.slice(0,2)).toEqual(arm.vertices);
    expect(end[2]).toEqual([3,0,0]);
    expect(end[3]![0]).toBeCloseTo(3);
    expect(end[3]![1]).toBeCloseTo(1);
    const midpoint = poseVertices(loaded,.5)[3]!;
    expect(midpoint[0]).toBeCloseTo(3 + Math.SQRT1_2);
    expect(midpoint[1]).toBeCloseTo(Math.SQRT1_2);
    expect(poseVertices(loaded,-1)).toEqual(loaded.vertices);
    expect(poseVertices(loaded,2)).toEqual(end);
    expect(poseVertices(loaded)).toBe(loaded.vertices);
    expect(poseVertices(arm,.5)).toBe(arm.vertices);
  });

  it('lets opposite ends of a cable follow different bodies', () => {
    const rope = withJoint(withJoint(arm,rail,[1]),{ ...rail, axis:[0,1,0] });
    expect(poseVertices(rope,.25)).toEqual([[1,1,0],[3,1,0]]);
    expect(arm.vertices).toEqual([[1,0,0],[2,0,0]]);
  });

  it.each([
    { type:'spring' }, { pivot:undefined }, { axis:[0,0,0] }, { axis:[NaN,0,1] },
    { vertices:[0,0] }, { vertices:[2] }, { keys:[[0,0],[.5,40],[.5,60],[1,90]] },
    { keys:[[.1,0],[1,90]] }, { keys:[[0,0],[1,NaN]] },
  ])('rejects unusable joint metadata %o', invalid => {
    expect(() => assertWireModel({ ...arm, joints:[{ ...hinge, vertices:[0,1], ...invalid }] })).toThrow(/joints/);
  });
});
