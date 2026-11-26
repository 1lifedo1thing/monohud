// Inverse camera distance is linear in screen space, including along a projected edge.
export type DepthPoint = { x: number; y: number; q: number };

export class PanelDepth {
  private readonly depth: Float32Array;
  private readonly slopeX: Float32Array;
  private readonly slopeY: Float32Array;

  constructor(readonly width: number, readonly height: number) {
    this.depth = new Float32Array(width * height);
    this.slopeX = new Float32Array(this.depth.length);
    this.slopeY = new Float32Array(this.depth.length);
  }

  clear() {
    this.depth.fill(0);
  }

  /** Fill ordered, two-sided polygons using the even-odd rule (including concave panels). */
  paint(points: DepthPoint[], face: readonly number[], pixels: Uint32Array, color: number) {
    const edges = [];
    let top = this.height, bottom = 0;
    for (let i = 0; i < face.length; i++) {
      let a = points[face[i]!]!, b = points[face[(i + 1) % face.length]!]!;
      if (a.y === b.y) continue;
      if (a.y > b.y) [a, b] = [b, a];
      const start = Math.max(0, Math.ceil(a.y - .5));
      const end = Math.min(this.height, Math.ceil(b.y - .5));
      if (end <= start) continue;
      const dx = (b.x - a.x) / (b.y - a.y), dq = (b.q - a.q) / (b.y - a.y);
      edges.push({ start, end, dx, dq, x:a.x + (start + .5 - a.y) * dx, q:a.q + (start + .5 - a.y) * dq });
      top = Math.min(top, start);
      bottom = Math.max(bottom, end);
    }
    const active: typeof edges = [];
    for (let y = top; y < bottom; y++) {
      active.length = 0;
      for (const edge of edges) if (y >= edge.start && y < edge.end) active.push(edge);
      active.sort((a, b) => a.x - b.x);
      for (let i = 0; i + 1 < active.length; i += 2) {
        const left = active[i]!, right = active[i + 1]!;
        const x0 = Math.max(0, Math.ceil(left.x - .5)), x1 = Math.min(this.width, Math.ceil(right.x - .5));
        if (x1 <= x0) continue;
        const slope = (right.q - left.q) / (right.x - left.x);
        const leftSlopeY = left.dq - slope * left.dx;
        const rightSlopeY = right.dq - slope * right.dx;
        const slopeYStep = (rightSlopeY - leftSlopeY) / (right.x - left.x);
        let slopeY = leftSlopeY + (x0 + .5 - left.x) * slopeYStep;
        let q = left.q + (x0 + .5 - left.x) * slope;
        let offset = y * this.width + x0;
        for (let x = x0; x < x1; x++, offset++, q += slope, slopeY += slopeYStep) {
          if (q <= this.depth[offset]! + 1e-7) continue;
          this.depth[offset] = q;
          this.slopeX[offset] = slope;
          this.slopeY[offset] = slopeY;
          pixels[offset] = color;
        }
      }
      for (const edge of active) { edge.x += edge.dx; edge.q += edge.dq; }
    }
  }

  inverseDepthAt(x: number, y: number) {
    const col = Math.floor(x), row = Math.floor(y);
    if (col < 0 || row < 0 || col >= this.width || row >= this.height) return 0;
    const index = row * this.width + col;
    const surface = this.depth[index]!;
    if (!surface) return 0;
    return surface + this.slopeX[index]! * (x - col - .5) + this.slopeY[index]! * (y - row - .5);
  }

  visible(x: number, y: number, q: number) {
    return q >= this.inverseDepthAt(x,y) - 1e-6;
  }
}

/** Emit only visible portions of an edge. A subpixel boundary tracks the occluder as it moves. */
export function visibleSpans(buffer: PanelDepth, a: DepthPoint, b: DepthPoint, emit: (start: number, end: number) => void) {
  const dx = b.x - a.x, dy = b.y - a.y, dq = b.q - a.q;
  let first = 0, last = 1;
  for (const [origin, delta, extent] of [[a.x, dx, buffer.width], [a.y, dy, buffer.height]] as const) {
    if (!delta) {
      if (origin < -2 || origin > extent + 2) return;
      continue;
    }
    const t0 = (-2 - origin) / delta, t1 = (extent + 2 - origin) / delta;
    first = Math.max(first, Math.min(t0,t1));
    last = Math.min(last, Math.max(t0,t1));
  }
  if (!(first < last)) return;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * (last - first)));
  const step = (last - first) / steps;
  const visible = (t: number) => buffer.visible(a.x + dx * t, a.y + dy * t, a.q + dq * t);
  let previous = visible(first), start = first;
  for (let i = 1; i <= steps; i++) {
    const t = first + i * step, current = visible(t);
    if (current === previous) continue;
    let low = t - step, high = t;
    for (let j = 0; j < 3; j++) {
      const mid = (low + high) * .5;
      if (visible(mid) === previous) low = mid;
      else high = mid;
    }
    const boundary = (low + high) * .5;
    if (previous) emit(start, boundary);
    else start = boundary;
    previous = current;
  }
  if (previous) emit(start, last);
}
