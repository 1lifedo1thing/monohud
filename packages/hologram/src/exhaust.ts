import type { Camera, Vec3 } from './projection';

export type ExhaustPlume = {
  vertex: number;
  tail: Vec3 | { from: number; length: number };
  intensity: number;
  /** Nozzle half-width and half-height in model units. */
  aperture?: readonly [number, number];
};

const dot = (a: Vec3, b: Vec3) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const scaleBy = (v: Vec3, s: number): Vec3 => [v[0]*s, v[1]*s, v[2]*s];
const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const clamp = (x: number) => Math.max(0, Math.min(1, x));

type Tile = {
  canvas: OffscreenCanvas | HTMLCanvasElement;
  ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
  image: ImageData;
};
const tiles = new WeakMap<CanvasRenderingContext2D, Tile>();

function plumeTile(target: CanvasRenderingContext2D, width: number, height: number) {
  let tile = tiles.get(target);
  if (!tile || width > tile.image.width || height > tile.image.height) {
    const w = Math.ceil(Math.max(width,tile?.image.width ?? 0)/32)*32;
    const h = Math.ceil(Math.max(height,tile?.image.height ?? 0)/32)*32;
    const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w,h) : target.canvas.ownerDocument.createElement('canvas');
    canvas.width=w; canvas.height=h;
    const ctx=canvas.getContext('2d')!;
    const image=ctx.createImageData(w,h);
    image.data.fill(255);
    tile={canvas,ctx,image};
    tiles.set(target,tile);
  }
  return tile;
}

// Axial sections describe the luminous core, pinched bands and two curling strands.
// Their coordinates belong to the nozzle, so orbiting a paused model never changes the pattern.
function plumeSections(phase: number) {
  return Array.from({length:128}, (_,i) => {
    const t=i/127, fade=(1-t)**.75;
    const cell=t*3.8+.045*Math.sin(phase+t*8);
    const pinch=Math.abs(2*(cell-Math.floor(cell+.5)));
    const spread=.94-.66*t+.09*Math.sin(2*Math.PI*cell);
    const core=(.35+.25*pinch)*(1-.76*t);
    const shell=(.14+.57*pinch)*(.98-.66*t);
    const twist=t*12-phase;
    return {fade, spread, invCore:1/(core*core), shell,
      shellWidth:.12+.15*t, glow:.85+.75*(1-pinch)**2,
      x:.27*spread*Math.cos(twist), y:.27*spread*Math.sin(twist),
      driftX:t*.15*Math.sin(t*14-phase*.6), driftY:t*.18*Math.sin(t*9+phase*.8),
      strand:1/(.065+.07*t)**2};
  });
}

function cameraFrame(camera: Camera) {
  const cy=Math.cos(camera.yaw), sy=Math.sin(camera.yaw), cp=Math.cos(camera.pitch), sp=Math.sin(camera.pitch);
  return ([x,y,z]: Vec3): Vec3 => {
    const rz=-x*sy+z*cy;
    return [x*cy+z*sy, y*cp+rz*sp, rz*cp-y*sp];
  };
}

export function paintExhausts(ctx: CanvasRenderingContext2D, width: number, height: number,
  vertices: Vec3[], scale: number, camera: Camera, centerX: number, centerY: number,
  plumes: readonly ExhaustPlume[], progress: number, surfaceDistance?: (x: number, y: number) => number) {
  const cameraSpace=cameraFrame(camera);
  const dpr=Math.max(1, Math.min(2, ctx.getTransform().a));
  ctx.save();
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation='screen';
  for (const plume of plumes) {
    const gain=clamp(plume.intensity), origin=vertices[plume.vertex];
    if (!gain || !origin) continue;
    let direction: Vec3, fullLength: number;
    if ('from' in plume.tail) {
      const inlet=vertices[plume.tail.from];
      if (!inlet) continue;
      direction=subtract(origin,inlet);
      fullLength=plume.tail.length*scale;
    } else {
      direction=plume.tail;
      fullLength=Math.hypot(...direction)*scale;
    }
    const magnitude=Math.hypot(...direction);
    if (!(magnitude>0 && fullLength>0)) continue;
    const axis=scaleBy(direction,1/magnitude);
    const across=cross(Math.abs(axis[1])>.98 ? [0,0,1] : [0,1,0],axis);
    const u=cameraSpace(scaleBy(across,1/Math.hypot(...across)));
    const z=cameraSpace(axis), v=cross(z,u);
    const center=cameraSpace(origin);
    const eyeToNozzle: Vec3=[center[0],center[1],center[2]+camera.distance];
    const radiusX=(plume.aperture?.[0] ?? .065)*scale*(.68+.32*gain);
    const radiusY=(plume.aperture?.[1] ?? .065)*scale*(.68+.32*gain);
    const length=fullLength*(.30+.70*gain);
    if (!(radiusX>0 && radiusY>0)) continue;

    let left=width, right=0, top=height, bottom=0;
    // Bound the entire 3D volume, including end-on and heavily foreshortened views.
    for (const i of [-1.22,1.22]) for (const j of [-1.22,1.22]) for (const k of [0,length]) {
      const w=eyeToNozzle[2]+i*radiusX*u[2]+j*radiusY*v[2]+k*z[2];
      if (w <= 0) {left=0;top=0;right=width;bottom=height;continue;}
      const x=centerX+camera.focal*(center[0]+i*radiusX*u[0]+j*radiusY*v[0]+k*z[0])/w;
      const y=centerY-camera.focal*(center[1]+i*radiusX*u[1]+j*radiusY*v[1]+k*z[1])/w;
      left=Math.min(left,x); right=Math.max(right,x); top=Math.min(top,y); bottom=Math.max(bottom,y);
    }
    left=Math.max(0,Math.floor(left)); top=Math.max(0,Math.floor(top));
    const w=Math.ceil((Math.min(width,Math.ceil(right))-left)*dpr);
    const h=Math.ceil((Math.min(height,Math.ceil(bottom))-top)*dpr);
    if (!(w>0 && h>0)) continue;

    const tile=plumeTile(ctx,w,h), sections=plumeSections(plume.vertex*.37+progress*14);
    const U=scaleBy(u,1/radiusX), V=scaleBy(v,1/radiusY), Z=scaleBy(z,1/length);
    const u0=-dot(eyeToNozzle,U), v0=-dot(eyeToNozzle,V), t0=-dot(eyeToNozzle,Z);
    const intensity=gain*1.55/Math.sqrt(radiusX*radiusY);
    for (let row=0;row<h;row++) {
      const y=top+(row+.5)/dpr, ry=(centerY-y)/camera.focal;
      let offset=4*row*tile.image.width+3;
      for (let col=0;col<w;col++,offset+=4) {
        tile.image.data[offset]=0;
        const x=left+(col+.5)/dpr, rx=(x-centerX)/camera.focal;
        const du=rx*U[0]+ry*U[1]+U[2], dv=rx*V[0]+ry*V[1]+V[2], dt=rx*Z[0]+ry*Z[1]+Z[2];
        const iu=1/(du || 1e-15), iv=1/(dv || 1e-15), it=1/(dt || 1e-15);
        const ua=(-1.22-u0)*iu, ub=(1.22-u0)*iu, va=(-1.22-v0)*iv, vb=(1.22-v0)*iv;
        const ta=-t0*it, tb=(1-t0)*it;
        const near=Math.max(0,Math.min(ua,ub),Math.min(va,vb),Math.min(ta,tb));
        const far=Math.min(Math.max(ua,ub),Math.max(va,vb),Math.max(ta,tb),surfaceDistance?.(x,y) ?? Infinity);
        if (far<=near) continue;
        const distance=far-near;
        const count=Math.min(80,Math.max(3,Math.ceil(distance*Math.max(Math.abs(du)*8,Math.abs(dv)*8,Math.abs(dt)*70))));
        const step=distance/count;
        let energy=0;
        for (let n=0;n<count;n++) {
          const at=near+(n+.5)*step;
          const t=clamp(t0+dt*at), section=sections[Math.round(t*127)]!;
          const px=u0+du*at-section.driftX, py=v0+dv*at-section.driftY;
          const rr=px*px+py*py, envelope=1-rr/(section.spread*section.spread);
          if (envelope<=0) continue;
          const core=Math.max(0,1-rr*section.invCore);
          const band=Math.max(0,1-Math.abs(Math.sqrt(rr)-section.shell)/section.shellWidth);
          const ribbon=Math.max(0,1-Math.min((px-section.x)**2+(py-section.y)**2,
            (px+section.x)**2+(py+section.y)**2)*section.strand);
          energy+=section.fade*(.20*envelope**2+3.2*core**2*section.glow+
            .78*band**2*envelope+.75*ribbon**2);
        }
        tile.image.data[offset]=255*(1-Math.exp(-energy*step*intensity));
      }
    }
    tile.ctx.putImageData(tile.image,0,0,0,0,w,h);
    ctx.drawImage(tile.canvas,0,0,w,h,left,top,w/dpr,h/dpr);
  }
  ctx.restore();
}
