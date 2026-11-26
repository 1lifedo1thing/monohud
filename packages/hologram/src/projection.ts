export type Vec3 = readonly [number, number, number];

export type Camera = {
  /** Radians around the vertical axis. */
  yaw: number;
  /** Radians. 0 looks along the plane, π/2 looks straight down. */
  pitch: number;
  distance: number;
  /** Pixels per unit at the origin, multiplied by `distance`. */
  focal: number;
};

export type Projected = { x: number; y: number; depth: number; scale: number };

export function project([x, y, z]: Vec3, camera: Camera, centerX: number, centerY: number): Projected {
  const cosYaw = Math.cos(camera.yaw);
  const sinYaw = Math.sin(camera.yaw);
  const cosPitch = Math.cos(camera.pitch);
  const sinPitch = Math.sin(camera.pitch);
  const rx = x * cosYaw + z * sinYaw;
  const rz = -x * sinYaw + z * cosYaw;
  const ry = y * cosPitch + rz * sinPitch;
  const depth = -y * sinPitch + rz * cosPitch;
  const scale = camera.focal / (camera.distance + depth);
  return { x: centerX + rx * scale, y: centerY - ry * scale, depth, scale };
}

/** Plane position for a bearing in degrees clockwise from north, at `range` from the centre. */
export function planePoint(bearing: number, range: number, height = 0): Vec3 {
  const angle = (bearing * Math.PI) / 180;
  return [Math.sin(angle) * range, height, Math.cos(angle) * range];
}

export const circle = (radius: number, height: number, steps = 96): Vec3[] =>
  Array.from({ length: steps + 1 }, (_, index) => {
    const angle = (index / steps) * Math.PI * 2;
    return [Math.sin(angle) * radius, height, Math.cos(angle) * radius] as const;
  });

export function polyline(context: CanvasRenderingContext2D, points: Vec3[], camera: Camera, centerX: number, centerY: number) {
  points.forEach((point, index) => {
    const { x, y } = project(point, camera, centerX, centerY);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
}

export const fract = (value: number) => value - Math.floor(value);
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const easeOut = (value: number) => 1 - (1 - clamp01(value)) ** 3;

/** Lines drawn twice, wide and faint under thin and bright, read as phosphor without a blur pass. */
export function glowStroke(context: CanvasRenderingContext2D, alpha: number, width: number) {
  context.globalAlpha = alpha * 0.16;
  context.lineWidth = width * 4;
  context.stroke();
  context.globalAlpha = alpha;
  context.lineWidth = width;
  context.stroke();
}
