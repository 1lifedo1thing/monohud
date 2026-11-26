import { circle, easeOut, fract, glowStroke, planePoint, polyline, project, type Camera, type Vec3 } from '@monohud/hologram';
export { drawHologram, planePoint, project, wireModel } from '@monohud/hologram';
export type { Camera, HologramOptions, ModelName, Projected, Vec3, WireModel } from '@monohud/hologram';

export type TacticalContact = {
  id: string;
  bearing: number;
  /** 0 at the centre, 1 at the rim. */
  range: number;
  /** -1 below the plane to 1 above it. */
  elevation?: number;
  color: string;
};

export type TacticalOptions = {
  contacts: TacticalContact[];
  /** Id of the contact the lead line runs to. */
  selected?: string;
  color: string;
  faint: string;
  font: string;
  yaw: number;
  pitch: number;
  /** Milliseconds since mount, for the rings' power-on. */
  age: number;
  /** Scope radius in caller units, for labels. */
  range?: number;
  /** 0 to 1 while a weapon beam is on screen. */
  beam: number;
  period: number;
  beamColor: string;
};

export type TacticalPoint = { x: number; y: number; echo: number; depth: number };

const STALK_HEIGHT = 0.46;

/** Radius in pixels of a scope that fits the box, bezel included, at this camera pitch. */
export const tacticalRadius = (width: number, height: number, pitch = Math.PI / 2) =>
  Math.min(width * (width < 520 ? 0.39 : 0.45), height / (2.3 * Math.sin(pitch)));

export function drawTactical(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  options: TacticalOptions,
): Map<string, TacticalPoint> {
  const { contacts, selected, color, faint, font, yaw, pitch, age, range, beam, period, beamColor } = options;
  context.clearRect(0, 0, width, height);
  context.lineCap = 'round';
  const radius = tacticalRadius(width, height, pitch);
  const camera: Camera = { yaw, pitch, distance: 3.4, focal: radius * 3.4 };
  const centerX = width / 2;
  // Lifts the near rim into view when tilted, and centres the disc when face-on.
  const centerY = height * 0.5 + radius * 0.115 * Math.cos(pitch);
  const stroke = (points: Vec3[]) => polyline(context, points, camera, centerX, centerY);
  const place = (point: Vec3) => project(point, camera, centerX, centerY);

  const power = easeOut(age / 1500);
  const rings = [0.25, 0.5, 0.75, 1];
  context.globalCompositeOperation = 'lighter';

  // Faint decks above and below give the plane a volume to sit in.
  context.strokeStyle = faint;
  context.lineWidth = 1;
  for (const deck of [-STALK_HEIGHT, STALK_HEIGHT]) {
    context.beginPath();
    stroke(circle(power * 0.82, deck, 72));
    context.globalAlpha = 0.16;
    context.stroke();
  }

  // Disc tint, sweep and rings, far to near.
  const sweepAngle = fract(time / period) * 360;
  const trail = 64;
  const slices = 28;
  for (let index = 0; index < slices; index += 1) {
    const from = sweepAngle - (index * trail) / slices;
    const to = sweepAngle - ((index + 1) * trail) / slices;
    context.beginPath();
    const middle = place([0, 0, 0]);
    context.moveTo(middle.x, middle.y);
    for (let step = 0; step <= 4; step += 1) {
      const point = place(planePoint(from + ((to - from) * step) / 4, power, 0));
      context.lineTo(point.x, point.y);
    }
    context.closePath();
    context.fillStyle = color;
    context.globalAlpha = 0.14 * (1 - index / slices) ** 2;
    context.fill();
  }
  const edge = place(planePoint(sweepAngle, power, 0));
  const hub = place([0, 0, 0]);
  context.beginPath();
  context.moveTo(hub.x, hub.y);
  context.lineTo(edge.x, edge.y);
  context.strokeStyle = color;
  glowStroke(context, 0.9, 1);

  context.strokeStyle = color;
  rings.forEach((ratio, index) => {
    context.beginPath();
    stroke(circle(ratio * power, 0));
    glowStroke(context, index === 3 ? 0.8 : 0.32, 1);
  });

  context.beginPath();
  for (let degrees = 0; degrees < 360; degrees += 30) {
    const from = place(planePoint(degrees, 0.06, 0));
    const to = place(planePoint(degrees, power, 0));
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
  }
  context.globalAlpha = degreesAlpha(power);
  context.lineWidth = 1;
  context.setLineDash([2, 6]);
  context.stroke();
  context.setLineDash([]);

  context.beginPath();
  for (let degrees = 0; degrees < 360; degrees += 2) {
    const major = degrees % 30 === 0;
    const minor = degrees % 10 === 0;
    const from = place(planePoint(degrees, power * 1.008, 0));
    const to = place(planePoint(degrees, power * (major ? 1.05 : minor ? 1.032 : 1.018), 0));
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
  }
  context.globalAlpha = 0.72;
  context.stroke();

  // Bezel labels foreshorten with the plane, which is what sells the volume.
  context.globalCompositeOperation = 'source-over';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = color;
  for (let degrees = 0; degrees < 360; degrees += 30) {
    const at = place(planePoint(degrees, power * 1.095, 0));
    const scale = at.scale / camera.focal * camera.distance;
    context.font = `${Math.round(11 * Math.max(0.82, scale))}px ${font}`;
    context.globalAlpha = 0.78 * Math.min(1, scale) * power;
    context.fillText(String(degrees).padStart(3, '0'), at.x, at.y);
  }
  if (range != null) {
    context.font = `11px ${font}`;
    context.globalAlpha = 0.6 * power;
    for (const ratio of rings.slice(1)) {
      const at = place(planePoint(0, ratio * power, 0));
      context.fillText(String(Math.round(range * ratio)), at.x + 18, at.y + 8);
    }
  }
  context.globalCompositeOperation = 'lighter';

  // Own ship.
  const nose = place(planePoint(0, 0.055, 0));
  const left = place(planePoint(142, 0.05, 0));
  const right = place(planePoint(218, 0.05, 0));
  context.beginPath();
  context.moveTo(nose.x, nose.y);
  context.lineTo(left.x, left.y);
  context.lineTo(hub.x, hub.y);
  context.lineTo(right.x, right.y);
  context.closePath();
  context.fillStyle = color;
  context.globalAlpha = 0.95;
  context.fill();

  const points = new Map<string, TacticalPoint>();
  for (const contact of contacts) {
    const elevation = (contact.elevation ?? 0) * STALK_HEIGHT;
    const base = place(planePoint(contact.bearing, contact.range * power, 0));
    const top = place(planePoint(contact.bearing, contact.range * power, elevation));
    const behind = fract((sweepAngle - contact.bearing) / 360);
    points.set(contact.id, { x: top.x, y: top.y, depth: top.depth, echo: Math.max(0, 1 - behind * 1.25) });

    context.strokeStyle = contact.color;
    context.beginPath();
    context.moveTo(base.x, base.y);
    context.lineTo(top.x, top.y);
    glowStroke(context, 0.82, 1);
    context.beginPath();
    stroke(circle(0.018, 0).map(([x, , z]) => {
      const [px, , pz] = planePoint(contact.bearing, contact.range * power, 0);
      return [px + x, 0, pz + z] as const;
    }));
    context.globalAlpha = 0.85;
    context.lineWidth = 1;
    context.stroke();

    // Sonar ping on the plane as the sweep passes.
    if (behind < 0.14) {
      const ping = behind / 0.14;
      context.beginPath();
      stroke(circle(0.018 + ping * 0.1, 0, 32).map(([x, , z]) => {
        const [px, , pz] = planePoint(contact.bearing, contact.range * power, 0);
        return [px + x, 0, pz + z] as const;
      }));
      context.globalAlpha = (1 - ping) * 0.7;
      context.stroke();
    }

    if (contact.id === selected) {
      context.beginPath();
      context.moveTo(hub.x, hub.y);
      context.lineTo(base.x, base.y);
      context.setLineDash([6, 5]);
      context.lineDashOffset = -time / 40;
      context.globalAlpha = 0.72;
      context.stroke();
      context.setLineDash([]);
      context.lineDashOffset = 0;

      if (beam > 0) {
        context.strokeStyle = beamColor;
        context.beginPath();
        context.moveTo(hub.x, hub.y);
        context.lineTo(top.x, top.y);
        glowStroke(context, beam, 2.5);
      }
    }
  }

  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
  return points;
}

const degreesAlpha = (power: number) => 0.28 * power;
