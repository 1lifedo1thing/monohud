import type { WireModel } from './geometry';
import { PanelDepth, visibleSpans } from './panel-depth';
import type { Camera, Projected, Vec3 } from './projection';

// Use a tight, supersampled buffer for opaque surfaces. Canvas antialiases the visible wires.
const samples = 2;
type FaceBuffer = {
  surface: OffscreenCanvas | HTMLCanvasElement;
  context: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
  image: ImageData;
  pixels: Uint32Array;
  depth: PanelDepth;
  ink?: string;
  palette: Uint32Array;
};
const buffers = new WeakMap<CanvasRenderingContext2D, FaceBuffer>();

function faceBuffer(ctx: CanvasRenderingContext2D, width: number, height: number, ink: string) {
  let buffer = buffers.get(ctx);
  if (!buffer || buffer.image.width < width || buffer.image.height < height) {
    const w = Math.ceil(Math.max(width, buffer?.image.width ?? 256) / 64) * 64;
    const h = Math.ceil(Math.max(height, buffer?.image.height ?? 0) / 64) * 64;
    const surface = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : ctx.canvas.ownerDocument.createElement('canvas');
    surface.width = w;
    surface.height = h;
    const context = surface.getContext('2d')!;
    const image = context.createImageData(w, h);
    buffer = { surface, context, image, pixels:new Uint32Array(image.data.buffer), depth:new PanelDepth(w,h), palette:new Uint32Array(256) };
    buffers.set(ctx, buffer);
  }
  if (buffer.ink !== ink) {
    const { context } = buffer;
    context.fillStyle = '#080808';
    context.fillRect(0, 0, 256, 1);
    context.fillStyle = ink;
    for (let i = 0; i < 256; i++) {
      context.globalAlpha = i / 255;
      context.fillRect(i, 0, 1, 1);
    }
    context.globalAlpha = 1;
    buffer.palette.set(new Uint32Array(context.getImageData(0, 0, 256, 1).data.buffer));
    buffer.ink = ink;
  }
  buffer.pixels.fill(0);
  buffer.depth.clear();
  return buffer;
}

export function paintAssembly(ctx: CanvasRenderingContext2D, width: number, height: number, model: WireModel, vertices: Vec3[], screen: Projected[], camera: Camera, ink: string) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  let minX = width, minY = height, maxX = 0, maxY = 0;
  for (const { x, y } of screen) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const left = Math.max(0, Math.floor(minX - 1)), top = Math.max(0, Math.floor(minY - 1));
  const w = Math.ceil((Math.min(width, Math.ceil(maxX + 1)) - left) * samples);
  const h = Math.ceil((Math.min(height, Math.ceil(maxY + 1)) - top) * samples);
  if (!(w > 0 && h > 0)) return;
  const buffer = faceBuffer(ctx, w, h, ink);
  const points = screen.map(p => ({ x:(p.x-left)*samples, y:(p.y-top)*samples, q:1/(camera.distance+p.depth) }));
  const cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw);
  const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
  for (const [i, face] of model.faces!.entries()) {
    const a = vertices[face[0]!]!, b = vertices[face[1]!]!, c = vertices[face[2]!]!;
    const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
    const vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
    const length=Math.hypot(nx,ny,nz) || 1;
    const rx=(nx*cy+nz*sy)/length, rz=(-nx*sy+nz*cy)/length;
    const ry=ny/length*cp+rz*sp, normalZ=rz*cp-ny/length*sp;
    const diffuse=Math.abs(-.46*rx+.78*ry-.42*normalZ);
    const gloss=Math.pow(Math.min(1,Math.abs(-.28*rx+.46*ry-.84*normalZ)),14);
    const intensity=(model.faceReflectance?.[i] ?? 1)*Math.min(.92,.035+.30*diffuse+.63*gloss);
    buffer.depth.paint(points, face, buffer.pixels, buffer.palette[Math.round(255*intensity)]!);
  }
  buffer.context.putImageData(buffer.image, 0, 0, 0, 0, w, h);
  ctx.drawImage(buffer.surface, 0, 0, w, h, left, top, w/samples, h/samples);

  const fine = new Set(model.detailEdges);
  ctx.strokeStyle = ink;
  for (const [i, [ia,ib]] of model.edges.entries()) {
    const a = screen[ia]!, b = screen[ib]!;
    const dx = b.x-a.x, dy = b.y-a.y;
    ctx.beginPath();
    let hasInk = false;
    visibleSpans(buffer.depth, points[ia]!, points[ib]!, (start,end) => {
      ctx.moveTo(a.x + dx*start, a.y + dy*start);
      ctx.lineTo(a.x + dx*end, a.y + dy*end);
      hasInk = true;
    });
    if (!hasInk) continue;
    const detail = fine.has(i);
    ctx.globalAlpha = (detail ? .44 : .93) * Math.max(.29, Math.min(1,.72-(a.depth+b.depth)*.215));
    ctx.lineWidth = detail ? .65 : 1.05;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return (x: number, y: number) => {
    const q = buffer.depth.inverseDepthAt((x-left)*samples, (y-top)*samples);
    return q > 0 ? 1/q : Infinity;
  };
}
