import type { WireModel } from './geometry';
import { poseVertices } from './joints';
import { paintAssembly } from './panels';
import { paintExhausts, type ExhaustPlume } from './exhaust';
import { circle, easeOut, fract, glowStroke, planePoint, polyline, project, type Camera, type Projected, type Vec3 } from './projection';

export const HOLOGRAM_TURN_MS = 5200 * 2 * Math.PI;

function displayPoint([x,y,z]: Vec3, scale: number): Vec3 {
  return [x*scale,y*scale,z*scale];
}

/** Project an annotation or emitter at the same scale as its model. */
export function projectHologramPoint(point: Vec3, model: WireModel, camera: Camera, centerX: number, centerY: number) {
  const scale = model.displayScale ?? 1;
  if (scale === 1) return project(point,camera,centerX,centerY);
  const pixel = project(displayPoint(point,scale),camera,centerX,centerY);
  return { ...pixel, scale:pixel.scale*scale };
}

export type HologramOptions = {
  model: WireModel;
  color: string;
  /** Damaged edges flicker in this colour. */
  damageColor: string;
  /** 0 to 1. Below 1, a share of the hull breaks up. */
  integrity: number;
  /** Milliseconds since this model appeared, for the build-in scan. */
  age: number;
  /** Frame the hull, contain the projector base, or leave extra clearance for moving parts. */
  fit?: 'hull' | 'contain' | 'assembly';
  /** Fraction of an articulated mechanism's cycle, independent of the camera time. */
  progress?: number;
  /** Camera elevation in radians. */
  pitch?: number;
  /** Draw the projector base and scanning plane. Defaults to true. */
  projector?: boolean;
  /** Luminous exhaust volumes for a fully revealed assembly with the projector off. */
  exhausts?: readonly ExhaustPlume[];
};

/** Camera and origin for projecting model-space annotations into a hologram canvas. */
export function hologramView(width: number, height: number, time: number, fit: HologramOptions['fit'] = 'hull', pitch = .34) {
  const contained = fit === 'contain';
  const unit = fit === 'assembly' ? Math.min(width * .375, height * .475)
    : contained ? Math.min(width * .385, height * .50) : Math.min(width / 2.5, height / 1.5);
  const camera: Camera = { yaw: (time / HOLOGRAM_TURN_MS) * 2 * Math.PI + 0.7, pitch, distance: 4, focal: unit * 4 };
  return { camera, centerX: width / 2, centerY: height * (contained ? .41 : .47) };
}

function drawBase(context: CanvasRenderingContext2D, camera: Camera, centerX: number, centerY: number, time: number) {
  // Projector plinth, turning against the model.
  const plinth: Camera = { ...camera, yaw: -time / 7000 };
  for (const [radius, alpha] of [
    [0.78, 0.38],
    [1.04, 0.2],
  ] as const) {
    context.beginPath();
    polyline(context, circle(radius, -0.58, 64), plinth, centerX, centerY);
    context.globalAlpha = alpha;
    context.lineWidth = 1;
    context.stroke();
  }
  context.beginPath();
  for (let index = 0; index < 48; index += 1) {
    const angle = (index / 48) * 360;
    const from = project(planePoint(angle, 0.86, -0.58), plinth, centerX, centerY);
    const to = project(planePoint(angle, index % 4 === 0 ? 0.98 : 0.91, -0.58), plinth, centerX, centerY);
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
  }
  context.globalAlpha = 0.3;
  context.stroke();
}

export function drawHologram(context: CanvasRenderingContext2D, width: number, height: number, time: number, options: HologramOptions) {
  const { model, color, damageColor, integrity, age, projector = true } = options;
  context.clearRect(0, 0, width, height);
  context.globalCompositeOperation = 'lighter';
  context.lineCap = 'round';
  context.strokeStyle = color;
  const { camera, centerX, centerY } = hologramView(width, height, time, options.fit, options.pitch);
  const place = (point: Vec3) => project(point, camera, centerX, centerY);
  if (projector) drawBase(context, camera, centerX, centerY, time);

  const reveal = -1.1 + easeOut(age / 900) * 2.3;
  const scan = age < 900 ? reveal : Math.sin(time / 1500) * 1.02;
  const buckets: [number, number][][] = [[], [], [], []];
  const fine: [number, number][][] = [[], [], [], [], []];
  const detail = new Set(model.detailEdges);
  const posed = poseVertices(model, options.progress);
  const scale = model.displayScale ?? 1;
  const vertices = scale === 1 ? posed : posed.map(point=>displayPoint(point,scale));
  const projected = vertices.map(place);
  if (!projector && model.faces?.length && integrity >= 1 && age >= 900) {
    const surfaceDistance = paintAssembly(context, width, height, model, vertices, projected, camera, color);
    if (options.exhausts?.length) paintExhausts(context,width,height,vertices,scale,camera,centerX,centerY,
      options.exhausts,options.progress ?? 0,surfaceDistance);
    return;
  }
  const hot: [number, number][] = [];
  const damaged: [number, number][] = [];
  const crossings: Projected[] = [];
  const flicker = Math.floor(time / 90);

  for (let index = 0; index < model.edges.length; index += 1) {
    const [a, b] = model.edges[index]!;
    const from = vertices[a]!;
    const to = vertices[b]!;
    if (Math.max(from[2], to[2]) > reveal + 0.02 && age < 900) continue;
    const start = projected[a]!;
    const end = projected[b]!;
    const isFine = detail.has(index);
    if (projector && !isFine && (from[2] - scan) * (to[2] - scan) < 0) {
      const mix = (scan - from[2]) / (to[2] - from[2]);
      crossings.push(place([from[0] + (to[0] - from[0]) * mix, from[1] + (to[1] - from[1]) * mix, scan]));
    }
    const segment: [number, number][] = [
      [start.x, start.y],
      [end.x, end.y],
    ];
    const noise = fract(Math.sin(index * 91.7) * 4375.5);
    if (noise > integrity) {
      if (fract(Math.sin(index * 13.1 + flicker) * 917.3) > 0.45) damaged.push(...segment);
      continue;
    }
    const nearScan = projector ? Math.abs((from[2] + to[2]) / 2 - scan) : Infinity;
    const depthBand = Math.min(3, Math.max(0, Math.floor(((start.depth + end.depth) / 2 + 1.05) * 1.9)));
    if (isFine) fine[nearScan < 0.14 ? 4 : depthBand]!.push(...segment);
    else if (nearScan < 0.14) hot.push(...segment);
    else buckets[depthBand]!.push(...segment);
  }

  const strokeSegments = (segments: [number, number][]) => {
    context.beginPath();
    for (let index = 0; index < segments.length; index += 2) {
      context.moveTo(segments[index]![0], segments[index]![1]);
      context.lineTo(segments[index + 1]![0], segments[index + 1]![1]);
    }
  };

  context.strokeStyle = color;
  fine.forEach((segments, index) => {
    if (!segments.length) return;
    strokeSegments(segments);
    context.globalAlpha = [0.65, 0.48, 0.34, 0.22, 0.76][index]!;
    context.lineWidth = 0.85;
    context.stroke();
  });
  buckets.forEach((segments, index) => {
    strokeSegments(segments);
    glowStroke(context, [0.92, 0.66, 0.42, 0.24][index]!, 1);
  });
  strokeSegments(hot);
  glowStroke(context, 1, 1.25);

  context.strokeStyle = damageColor;
  strokeSegments(damaged);
  glowStroke(context, 0.9, 1);

  // The scan plane: a bright slice through the hull and the outline of its sweep.
  if (projector) {
    context.strokeStyle = color;
    context.fillStyle = color;
    context.globalAlpha = 1;
    for (const point of crossings) context.fillRect(point.x - 1, point.y - 1, 2, 2);
    context.beginPath();
    polyline(
      context,
      [[-1.02, -0.5, scan], [1.02, -0.5, scan], [1.02, 0.5, scan], [-1.02, 0.5, scan], [-1.02, -0.5, scan]],
      camera,
      centerX,
      centerY,
    );
    context.globalAlpha = 0.14;
    context.lineWidth = 1;
    context.stroke();
  }

  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
  if (!projector && !model.faces?.length && age >= 900 && integrity >= 1 && options.exhausts?.length) {
    paintExhausts(context,width,height,vertices,scale,camera,centerX,centerY,options.exhausts,options.progress ?? 0);
  }
}
