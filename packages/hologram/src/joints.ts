import type { WireModel } from './geometry';
import type { Vec3 } from './projection';

/** Key values are degrees for hinges and model-space distances for slides. */
export type JointSpec = {
  name: string;
  axis: Vec3;
  keys: ReadonlyArray<readonly [progress: number, value: number]>;
} & ({ type: 'hinge'; pivot: Vec3 } | { type: 'slide' });

export type WireJoint = JointSpec & { vertices: number[] };

/** Bind a joint after any existing ones so a carrier moves its already-posed children. */
export function withJoint(model: WireModel, spec: JointSpec, vertices = model.vertices.map((_, i) => i)): WireModel {
  return { ...model, joints: [...(model.joints ?? []), { ...spec, vertices }] };
}

export function jointValue({ keys }: JointSpec, progress: number): number {
  if (progress <= keys[0]![0]) return keys[0]![1];
  for (let i = 1; i < keys.length; i++) {
    const [end, to] = keys[i]!;
    if (progress <= end) {
      const [start, from] = keys[i - 1]!;
      return from + (to - from) * ((progress - start) / (end - start));
    }
  }
  return keys[keys.length - 1]![1];
}

/** Sample from the authored vertices on every call. Omitting progress displays the authored pose. */
export function poseVertices(model: WireModel, progress?: number): Vec3[] {
  if (!model.joints?.length || progress === undefined || !Number.isFinite(progress)) return model.vertices;
  const points = model.vertices.slice();
  for (const joint of model.joints) {
    const value = jointValue(joint, progress);
    if (value === 0) continue;
    const length = Math.hypot(...joint.axis);
    const ax = joint.axis[0] / length, ay = joint.axis[1] / length, az = joint.axis[2] / length;
    if (joint.type === 'slide') {
      for (const i of joint.vertices) {
        const [x, y, z] = points[i]!;
        points[i] = [x + ax * value, y + ay * value, z + az * value];
      }
      continue;
    }
    const [px, py, pz] = joint.pivot;
    const angle = value * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
    for (const i of joint.vertices) {
      const point = points[i]!;
      const x = point[0] - px, y = point[1] - py, z = point[2] - pz;
      const along = (ax * x + ay * y + az * z) * (1 - cos);
      points[i] = [
        px + x * cos + (ay * z - az * y) * sin + ax * along,
        py + y * cos + (az * x - ax * z) * sin + ay * along,
        pz + z * cos + (ax * y - ay * x) * sin + az * along,
      ];
    }
  }
  return points;
}
