import { surface } from './drawings.mjs';

function hash(x,y) {
  let n=Math.imul(x,1597334677)^Math.imul(y,3812015801);
  n=Math.imul(n^(n>>>16),2246822507);
  return ((n^(n>>>13))>>>0)/4294967296;
}

function terrain(x,y) {
  const ix=Math.floor(x), iy=Math.floor(y);
  let u=x-ix, v=y-iy;
  u=u*u*(3-2*u); v=v*v*(3-2*v);
  const upper=hash(ix,iy)*(1-u)+hash(ix+1,iy)*u;
  const lower=hash(ix,iy+1)*(1-u)+hash(ix+1,iy+1)*u;
  return upper*(1-v)+lower*v;
}

// Rasterize the horizon only on resize. Surface coordinates compress naturally at the limb.
export function orbitalBackdrop(canvas) {
  const target=surface(canvas);
  if (!target) return;
  const {width,height,ctx}=target;
  const bitmap=document.createElement('canvas');
  bitmap.width=Math.min(Math.ceil(width),960);
  bitmap.height=Math.max(1,Math.round(bitmap.width*height/width));
  const raster=bitmap.getContext('2d');
  const pixels=raster.createImageData(bitmap.width,bitmap.height);
  const scale=width/bitmap.width, radius=Math.max(width*.99,height*1.4);
  const cx=width*-.20, cy=height*.46+radius;
  for(let row=0;row<bitmap.height;row++) for(let col=0;col<bitmap.width;col++) {
    const x=col*scale, y=row*scale, nx=(x-cx)/radius, ny=(y-cy)/radius;
    const radial=Math.hypot(nx,ny), altitude=(radial-1)*radius;
    let light=6+8*(1-row/bitmap.height);
    const sun=Math.exp(-((x/width-.08)**2)/.11);
    if (altitude < 0) {
      const nz=Math.sqrt(Math.max(0,1-radial*radial));
      const u=Math.atan2(nx,nz)*13, v=Math.asin(ny)*16;
      const warp=terrain(u*.7,v*.7)*3;
      const field=terrain(u+warp,v)*.52+terrain(3*u,3*v+warp)*.27+terrain(9*u,9*v)*.15+terrain(30*u,30*v)*.06;
      const clouds=Math.max(0,1-6*Math.abs(field-.56));
      const sunlight=Math.max(0,-.52*nx-.83*ny-.65*nz);
      light=5+sunlight*(13+44*field+30*clouds)+sun*48*Math.exp(altitude/8);
    } else {
      light+=sun*(76*Math.exp(-altitude/3.5)+23*Math.exp(-altitude/23));
    }
    const index=4*(row*bitmap.width+col);
    const grain=(hash(col,row)-.5)*4;
    pixels.data[index]=pixels.data[index+1]=pixels.data[index+2]=light+grain;
    pixels.data[index+3]=255;
  }
  raster.putImageData(pixels,0,0);
  ctx.drawImage(bitmap,0,0,width,height);
  for(let i=0;i<width*height/630;i++) {
    const x=hash(i,5)*width, y=hash(i,17)*height, bright=hash(i,23);
    if (Math.hypot(x-cx,y-cy)<radius+2) continue;
    ctx.fillStyle='rgba(250,250,250,'+(.12+bright**3*.64)+')';
    ctx.beginPath(); ctx.arc(x,y,bright>.985?1.2:.32+bright*.43,0,Math.PI*2); ctx.fill();
    if(bright>.992) { ctx.fillRect(x-3,y-.35,6,.7); ctx.fillRect(x-.35,y-2,.7,4); }
  }
}

export function drawSignals(ctx, lights, vertices, place, sample, progress=0) {
  ctx.save(); ctx.globalCompositeOperation='screen';
  for(const light of lights) {
    const gain=sample(light);
    if (gain<=0) continue;
    const origin=vertices[light.vertex], p=place(origin);
    if (light.arcTo !== undefined) {
      const end=vertices[light.arcTo];
      const length=Math.hypot(...end.map((v,i)=>v-origin[i]));
      const phase=progress*19+light.vertex*.41;
      ctx.beginPath();
      ctx.moveTo(p.x,p.y);
      for(let step=1;step<=18;step++) {
        const t=step/18, spread=length*.085*Math.sin(Math.PI*t);
        const point=origin.map((v,i)=>v+(end[i]-v)*t+
          spread*(Math.sin(t*16+phase+i*2)+.35*Math.sin(t*43-phase+i)));
        const q=place(point);
        ctx.lineTo(q.x,q.y);
      }
      ctx.strokeStyle='#fff'; ctx.lineJoin='round';
      for (const [width,alpha] of [[5,.09],[2.4,.24],[.85,.94]]) {
        ctx.lineWidth=width; ctx.globalAlpha=gain*alpha; ctx.stroke();
      }
      ctx.globalAlpha=1;
      continue;
    }
    const radius=Math.max(3,p.scale*.093*(.45+gain));
    const bloom=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius);
    bloom.addColorStop(0,'rgba(255,255,255,'+gain+')');
    bloom.addColorStop(.22,'rgba(255,255,255,'+gain*.48+')');
    bloom.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=bloom; ctx.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);
    const flare=ctx.createLinearGradient(p.x-radius*2,p.y,p.x+radius*2,p.y);
    flare.addColorStop(0,'transparent');flare.addColorStop(.5,'rgba(255,255,255,'+gain+')');flare.addColorStop(1,'transparent');
    ctx.fillStyle=flare;ctx.fillRect(p.x-radius*2,p.y-.65,radius*4,1.3);
  }
  ctx.restore();
}
