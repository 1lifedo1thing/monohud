import { hologramView, projectHologramPoint } from '@monohud/hologram';

// Work in CSS pixels at the display resolution. Resizing the buffer resets the transform.
export function surface(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return null;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const bufferWidth = Math.round(width * ratio);
  const bufferHeight = Math.round(height * ratio);
  if (canvas.width !== bufferWidth || canvas.height !== bufferHeight) {
    canvas.width = bufferWidth;
    canvas.height = bufferHeight;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,width,height);
  return {ctx,width,height};
}

export const orthoViews = [
  ([x,y]) => [-x,y],
  ([,y,z]) => [z,y],
  ([x,,z]) => [x,z],
];

export function sketchHull(canvas, model, view, selectedInk, bounds) {
  const target = surface(canvas);
  if (!target) return;
  const {ctx,width,height} = target;
  const points = model.vertices.map(view);
  let x0=Infinity, x1=-Infinity, y0=Infinity, y1=-Infinity;
  for (const [x,y] of bounds ?? points) {
    x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y);
  }
  const scale = Math.min(width*.80/Math.max(.01,x1-x0), height*.76/Math.max(.01,y1-y0));
  const pixel = ([x,y]) => [width/2+(x-(x0+x1)/2)*scale,height/2-(y-(y0+y1)/2)*scale];
  const pixels = points.map(pixel);
  const fine = new Set(model.detailEdges);
  ctx.lineWidth = selectedInk ? .78 : .68;
  ctx.strokeStyle = selectedInk ? '#f1f1f1' : '#b8b8b8';
  for (const detailed of [true,false]) {
    ctx.globalAlpha = detailed ? .22 : .68;
    ctx.beginPath();
    model.edges.forEach(([a,b],i) => {
      if (fine.has(i) !== detailed) return;
      ctx.moveTo(...pixels[a]); ctx.lineTo(...pixels[b]);
    });
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return {...target,place:point=>{const [x,y]=pixel(view(point));return {x,y};}};
}

export function drawBackdrop(canvas) {
  const target = surface(canvas);
  if (!target) return;
  const {ctx,width,height} = target;
  // Fixed sidereal field behind the instrument. It stays still while the camera turns.
  let seed = 91827;
  const random = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296;
  const stars = Math.round(width*height/1550);
  for(let i=0;i<stars;i++) {
    const x=random()*width, y=random()*height, luminance=random();
    ctx.fillStyle = 'rgba(218,218,218,'+(.12+luminance*.39)+')';
    const radius = luminance>.96 ? 1.0 : .38+luminance*.35;
    ctx.beginPath(); ctx.arc(x,y,radius,0,Math.PI*2); ctx.fill();
  }
  ctx.strokeStyle='rgba(200,200,200,.25)';
  ctx.lineWidth=1;
  ctx.beginPath();
  const ticks = Math.floor(height/24);
  for(let i=1;i<ticks;i++) {
    const y=Math.round(i*height/ticks)+.5, length=i%4===0 ? 7 : 3;
    ctx.moveTo(0,y); ctx.lineTo(length,y);
    ctx.moveTo(width,y); ctx.lineTo(width-length,y);
  }
  ctx.stroke();
}

export function annotate(canvas, ship, time) {
  const target = surface(canvas);
  if (!target) return;
  const {ctx, width, height} = target;
  const narrow = width < 520;
  const { camera, centerX, centerY } = hologramView(width, height, time, 'contain');
  const margin = narrow ? 17 : Math.max(24,width*.06);
  ctx.font = '12px "Geist Mono","PingFang SC","Microsoft YaHei",sans-serif';
  ctx.lineWidth = 1;
  ship.landmarks.forEach(([name, point], index) => {
    const anchor = projectHologramPoint(point,ship.model,camera,centerX,centerY);
    const right = index % 2 === 1;
    const rows = Math.ceil((ship.landmarks.length - (right ? 1 : 0)) / 2);
    const textWidth = Math.min(ctx.measureText(name).width, width * .38);
    const labelX = right ? width-margin-textWidth : margin;
    const singleRowY = right ? (narrow ? .86 : .69) : (narrow ? .12 : .21);
    const baseY = height * (rows === 1 ? singleRowY : .13 + .74 * Math.floor(index / 2) / (rows - 1));
    const end = right ? labelX-6 : labelX+textWidth+6;
    const elbow = end + (right ? -1 : 1) * (narrow ? 9 : 23);
    ctx.strokeStyle='rgba(200,200,200,.49)';
    ctx.beginPath();
    ctx.moveTo(anchor.x,anchor.y); ctx.lineTo(elbow,baseY); ctx.lineTo(end,baseY); ctx.stroke();
    ctx.fillStyle='#eeeeee';
    ctx.fillRect(anchor.x-2,anchor.y-2,4,4);
    ctx.fillStyle='#161616';
    ctx.fillRect(labelX-3,baseY-9,textWidth+6,18);
    ctx.fillStyle='#d8d8d8';
    ctx.textBaseline='middle';
    ctx.fillText(name,labelX,baseY,textWidth);
  });
}
