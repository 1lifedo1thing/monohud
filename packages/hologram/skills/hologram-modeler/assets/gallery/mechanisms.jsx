import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Frame, Hologram, Slider, Switch } from '@monohud/react';
import { hologramView, jointValue, poseVertices, project, projectHologramPoint } from '@monohud/hologram';
import { Drawing, ModelDownload } from './instruments.jsx';
import { orthoViews, sketchHull, surface } from './drawings.mjs';
import { frameFor } from './turntable.mjs';
import { orbitalBackdrop, drawSignals } from './orbit.mjs';

const percent = { style:'percent', maximumFractionDigits:0 };
const wrap = degrees => ((degrees % 360) + 360) % 360;

function useCycle(initial, duration, startOnOpen) {
  const [playing, setPlaying] = useState(() => startOnOpen && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [progress, setProgress] = useState(playing ? 0 : initial);
  const position = useRef(progress);
  const move = useCallback(value => {
    position.current = value;
    setProgress(value);
  }, []);
  const seek = useCallback(value => { setPlaying(false); move(value); }, [move]);
  useEffect(() => {
    if (!playing) return;
    const origin = performance.now(), start = position.current;
    let frame;
    const tick = now => {
      const next = Math.min(1,start + (now-origin) / duration);
      move(next);
      if (next < 1) frame = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    frame = requestAnimationFrame(tick);
    const hidden = () => { if (document.hidden) setPlaying(false); };
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const stop = () => { if (preference.matches) setPlaying(false); };
    document.addEventListener('visibilitychange',hidden);
    preference.addEventListener('change',stop);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange',hidden);
      preference.removeEventListener('change',stop);
    };
  }, [playing,duration,move]);
  function toggle() {
    if (!playing && position.current === 1) move(0);
    setPlaying(!playing);
  }
  return { progress, playing, seek, toggle };
}

function axisTriad(ctx, camera, height) {
  const origin = { x:34, y:height-30 };
  ctx.font = '9px "Geist Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [i,label] of ['X','Y','Z'].entries()) {
    const unit = [0,0,0];
    unit[i] = .45;
    const tip = project(unit,{ ...camera, focal:185 },origin.x,origin.y);
    ctx.strokeStyle = '#777';
    ctx.beginPath(); ctx.moveTo(origin.x,origin.y); ctx.lineTo(tip.x,tip.y); ctx.stroke();
    ctx.fillStyle = '#aaa';
    ctx.fillText(label,origin.x + (tip.x-origin.x)*1.33,origin.y + (tip.y-origin.y)*1.33);
  }
  ctx.textAlign = 'left';
}

function traceDrawing(canvas, { model, trace, path, time, progress, visible, lights, pitch }) {
  const target = surface(canvas);
  if (!target) return;
  const { ctx, width, height } = target;
  const { camera, centerX, centerY } = hologramView(width,height,time,'assembly',pitch);
  const place = point => projectHologramPoint(point,model,camera,centerX,centerY);
  const posed = (lights?.length || (visible && trace)) ? poseVertices(model,progress) : null;
  if (lights?.length) drawSignals(ctx,lights,posed,place,light=>jointValue(light,progress),progress);
  axisTriad(ctx,camera,height);
  if (!visible || !trace) return;
  markPath(ctx,width,height,trace,path,posed,place);
}

function markPath(ctx,width,height,trace,path,posed,place) {
  ctx.strokeStyle = '#aaa'; ctx.lineWidth = 1;
  ctx.setLineDash([3,4]); ctx.beginPath();
  path.forEach((point,i) => {
    const { x,y } = place(point);
    if (i === 0) ctx.moveTo(x,y);
    else ctx.lineTo(x,y);
  });
  ctx.stroke(); ctx.setLineDash([]);
  const marker = place(posed[trace[1]]);
  const endX = width-20, endY = Math.max(32, height*.12);
  ctx.font = '11px "Geist Mono", monospace';
  const textWidth = ctx.measureText(trace[0]).width;
  const elbow = endX-textWidth-24;
  ctx.beginPath(); ctx.moveTo(marker.x,marker.y); ctx.lineTo(elbow,endY); ctx.lineTo(elbow+17,endY); ctx.stroke();
  ctx.fillStyle = '#101010'; ctx.strokeStyle = '#fff';
  ctx.beginPath(); ctx.arc(marker.x,marker.y,3.5,0,Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ddd';
  ctx.fillText(trace[0],endX,endY);
}

function profile(canvas, joint, progress) {
  const target = surface(canvas);
  if (!target) return;
  const { ctx, width, height } = target;
  const values = joint.keys.map(key => key[1]), low = Math.min(...values), high = Math.max(...values);
  const x = at => 3+at*(width-6), y = value => height-3-(value-low)/(high-low || 1)*(height-6);
  ctx.strokeStyle = '#505050';
  ctx.beginPath(); ctx.moveTo(0,height-1); ctx.lineTo(width,height-1); ctx.stroke();
  ctx.strokeStyle = '#bbb';
  ctx.beginPath();
  joint.keys.forEach(([at,value],i) => i ? ctx.lineTo(x(at),y(value)) : ctx.moveTo(x(at),y(value)));
  ctx.stroke();
  const marker = x(progress);
  ctx.strokeStyle = '#696969'; ctx.beginPath(); ctx.moveTo(marker,0); ctx.lineTo(marker,height); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillRect(marker-2,y(jointValue(joint,progress))-2,4,4);
}

function Stage({ ship, view, progress, paths, orbit, setOrbit, orbital }) {
  const model = view.model ?? ship.model;
  const topView = view.projection === 'top';
  const signals = useMemo(() => view.lights?.filter(light=>!light.tail), [view.lights]);
  const exhausts = orbital ? view.lights?.filter(light=>light.tail).map(light=>({
    vertex:light.vertex, tail:light.tail, aperture:light.aperture, intensity:jointValue(light,progress),
  })) : undefined;
  const wire = useMemo(() => ({...model, faces:undefined}), [model]);
  const time = frameFor(view.angle + orbit);
  const pitch = view.elevation === undefined ? undefined : view.elevation*Math.PI/180;
  const drag = useRef(null);
  const {path,bounds} = useMemo(() => {
    const path=[];
    let x0=Infinity, x1=-Infinity, z0=Infinity, z1=-Infinity;
    // Include every key so a trolley changing direction leaves a precise corner.
    const samples = new Set(Array.from({ length:33 }, (_,i) => i/32));
    for (const joint of model.joints) for (const [at] of joint.keys) samples.add(at);
    if (topView || view.trace) for (const at of [...samples].sort((a,b)=>a-b)) {
      const points=poseVertices(model,at);
      if (view.trace) path.push(points[view.trace[1]]);
      if (topView) for (const [x,,z] of points) {
        x0=Math.min(x0,x); x1=Math.max(x1,x); z0=Math.min(z0,z); z1=Math.max(z1,z);
      }
    }
    return {path,bounds:[[x0,z0],[x1,z1]]};
  }, [model,view,topView]);
  const joint = model.joints.find(part => part.vertices.includes(view.trace?.[1])) ?? model.joints[0];
  const hinge = joint.type === 'hinge';
  const measure = jointValue(joint,progress);
  const start = event => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id:event.pointerId, x:event.clientX, orbit };
  };
  const move = event => {
    if (drag.current?.id !== event.pointerId) return;
    setOrbit(wrap(drag.current.orbit - (event.clientX-drag.current.x)*220/event.currentTarget.clientWidth));
  };
  const keyboard = event => {
    if (!['ArrowLeft','ArrowRight','Home'].includes(event.key)) return;
    event.preventDefault();
    setOrbit(event.key === 'Home' ? 0 : wrap(orbit + (event.key === 'ArrowLeft' ? 5 : -5)));
  };
  return <section className="study-stage" aria-label={view.label}>
    <header className="stage-head"><h3>{view.label}</h3><ModelDownload compact model={model}
      filename={view.id ?? ship.id} label={ship.name + ' ' + view.label} /></header>
    {topView ? <div className="study-volume plan-view" data-projection="top">
      <Drawing className="mh-hologram" role="img" aria-hidden={false} aria-label={ship.name+', '+view.label+', orthographic top view'} paint={canvas=>{
        const vertices=poseVertices(model,progress);
        const plot=sketchHull(canvas,{...model,vertices},orthoViews[2],true,bounds);
        if (plot && paths && view.trace) markPath(plot.ctx,plot.width,plot.height,view.trace,path,vertices,plot.place);
      }} />
      <span className="projection-mode">Top view · Wireframe</span>
      <span className="view-bearing" aria-hidden="true">+Z ↑</span>
    </div> : <div className="study-volume" tabIndex={0} role="group" aria-label={view.label + ' camera. Drag or use arrow keys to orbit. Home resets the view.'}
      onKeyDown={keyboard} onPointerDown={start} onPointerMove={move} onLostPointerCapture={() => { drag.current = null; }}>
      {orbital && <Drawing paint={orbitalBackdrop} />}
      <Hologram model={orbital ? model : wire} time={time} pitch={pitch} progress={progress} exhausts={exhausts} projector={false} fit="assembly" label={ship.name + ', ' + view.label} />
      <Drawing paint={canvas => traceDrawing(canvas,{ model, trace:view.trace, path, time, pitch, progress, visible:paths,
        lights:orbital ? signals : undefined })} />
      <span className="projection-mode">{orbital ? 'Orbital camera' : 'Wireframe'}</span>
      <span className="view-bearing" aria-hidden="true">{Math.round(wrap(view.angle+orbit))}°</span>
    </div>}
    <div className="joint-strip"><span>{hinge ? 'Hinge angle' : joint.name + ' travel'}</span>
      <strong>{hinge ? Math.round(measure)+'°' : measure.toFixed(2)+' units'}</strong>
      <Drawing paint={canvas => profile(canvas,joint,progress)} /></div>
  </section>;
}

const PoseStrip = memo(function PoseStrip({ model, study, active, seek }) {
  const { stops } = study;
  const { drawings, bounds, projectPoint } = useMemo(() => {
    const { camera } = hologramView(2.5,1.5,frameFor(study.views[0].angle),'hull',
      study.views[0].elevation === undefined ? undefined : study.views[0].elevation*Math.PI/180);
    const projectPoint = point => {
      const p = projectHologramPoint(point,model,camera,0,0);
      return [p.x,-p.y];
    };
    const drawings = stops.map(([at]) => ({ ...model, vertices:poseVertices(model,at) }));
    return { drawings, bounds:drawings.flatMap(m => m.vertices.map(projectPoint)), projectPoint };
  }, [model,study,stops]);
  return <section className="pose-strip" aria-label="Key poses"><div className="section-title">
    <h3>Key poses</h3><span className="rule" /></div>
    <div className="pose-grid" style={{ '--stops':stops.length }}>{stops.map(([at,label],i) =>
      <Button key={at} className="pose-stop" variant="secondary" aria-pressed={active === i} onClick={() => seek(at)}>
        <span className="pose-preview"><Drawing paint={canvas => sketchHull(canvas,drawings[i],projectPoint,true,bounds)} /></span>
        <span className="pose-caption"><strong>{label}</strong><small>{Math.round(at*100)}%</small></span>
      </Button>
    )}</div>
  </section>;
});

function Workbench({ ship }) {
  const study = ship.study;
  const hasPanels=(study.views[0].model ?? ship.model).faces?.length > 0;
  const { progress, playing, seek, toggle } = useCycle(study.initial,study.stops.length > 3 ? 8800 : 5500,hasPanels);
  const [orbitalView,setOrbitalView]=useState(hasPanels);
  const [paths, setPaths] = useState(true);
  const [orbit, setOrbit] = useState(0);
  const selected = study.stops.findIndex(([at]) => Math.abs(at-progress) < .00001);
  return <>
    <Frame className="study-frame" cut={[14,0,14,0]} enter={false}>
      <div className="study-views" data-orbital={hasPanels && study.views.length === 2} style={{ '--views':study.views.length }}>{study.views.map((view,i) =>
        <Stage key={i} orbital={i===0 && orbitalView} {...{ ship, view, progress, paths, orbit, setOrbit }} />
      )}</div>
      <div className="study-transport">
        <Button variant="primary" onClick={toggle}><span className="play-icon" aria-hidden="true">{playing ? 'Ⅱ' : '▶'}</span>
          {playing ? 'Pause' : 'Play cycle'}</Button>
        <Slider min={0} max={1} step={.01} value={progress} format={percent} label={study.control}
          thumbLabel={study.control} hideScale onValueChange={seek} />
        <div className="view-tools">
          {hasPanels && <Switch checked={orbitalView} onCheckedChange={setOrbitalView}>Orbital view</Switch>}
          {study.views.some(view => view.trace) && <Switch checked={paths} onCheckedChange={setPaths}>Motion paths</Switch>}
          <Button variant="ghost" size="sm" onClick={() => setOrbit(0)} disabled={orbit === 0}>Reset view</Button>
        </div>
      </div>
    </Frame>
    <PoseStrip model={study.views[0].model ?? ship.model} study={study} active={selected} seek={seek} />
  </>;
}

export function Mechanisms({ studies, selected, select }) {
  const ship = studies.find(item => item.id === selected) ?? studies[0];
  return <section id="mechanisms" aria-labelledby="study-title">
    <header className="study-heading"><div>
      <p className="study-subject">{ship.study.title === ship.name ? ship.role : [ship.name,ship.role].filter(Boolean).join(' / ')}</p>
      <h2 id="study-title">{ship.study.title}</h2>
      {ship.study.description && <p className="study-description">{ship.study.description}</p>}
    </div>
    {studies.length > 1 && <div className="study-picker" role="group" aria-label="Choose a mechanism">
      {studies.map(item => <Button key={item.id} variant={ship === item ? 'primary' : 'secondary'}
        aria-pressed={ship === item} onClick={() => select(item.id)}>{item.name}</Button>)}
    </div>}</header>
    <Workbench key={ship.id} ship={ship} />
  </section>;
}
