import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Frame, Hologram, MonohudProvider, Panel, Readout, Slider, Switch } from '@monohud/react';
import '@monohud/css';
import { annotate, drawBackdrop, orthoViews, sketchHull } from './drawings.mjs';
import { Drawing, ModelDownload } from './instruments.jsx';
import { Mechanisms } from './mechanisms.jsx';
import { initialAngle, isPlaying, readAngle, readTime, scrub, subscribe, togglePlayback } from './turntable.mjs';

const fleet = JSON.parse(document.getElementById('fleet-data').textContent);
const firstStudy = document.body.dataset.initialStudy;
const studies = fleet.filter(ship => ship.study).sort((a,b) => Number(b.id === firstStudy)-Number(a.id === firstStudy));
const requestedStudy = new URLSearchParams(location.search).get('study');
const linkedShip = studies.find(ship => ship.id === requestedStudy);
const single = fleet.length === 1;
const count = fleet.length + (single ? ' ship' : ' ships');
const oblique = ([x,y,z]) => [.76*x+.65*z, y*.91+(-.65*x+.76*z)*.41];
const degreesFormat = { style:'unit', unit:'degree', unitDisplay:'narrow' };

function ShipView({ ship, hero = false, labels = false }) {
  const time = useSyncExternalStore(subscribe, readTime);
  return <>
    <Hologram id={hero ? 'scene' : undefined} model={ship.model} time={time} fit="contain"
      label={[`Hologram of ${ship.name}`, ship.role, ship.feature].filter(Boolean).join('. ')} />
    {labels && <Drawing className="annotations" paint={canvas => annotate(canvas, ship, time)} />}
  </>;
}

function Transport() {
  const playing = useSyncExternalStore(subscribe, isPlaying);
  const angle = useSyncExternalStore(subscribe, readAngle);
  return <div className="transport">
    <Button id="play" size="sm" onClick={togglePlayback} aria-label={playing ? 'Pause rotation' : 'Rotate model'}>
      {playing ? 'Pause' : 'Rotate'}
    </Button>
    <Slider id="angle" min={0} max={360} step={1} value={angle} onValueChange={scrub}
      format={degreesFormat} label="Angle" thumbLabel="Rotation angle" hideScale />
    <Button id="reset" size="sm" variant="ghost" onClick={() => scrub(initialAngle)}>Reset</Button>
  </div>;
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 28 28" width="28" height="28" fill="none" aria-hidden="true" focusable="false">
      <path
        className="brand-mark__plate"
        d="M7.5 2.5H25.5V20.5L20.5 25.5H2.5V7.5Z"
      />
      <path
        className="brand-mark__etch"
        d="M20.5 5H23V7.5M5 20.5V23H7.5"
      />
      <path
        className="brand-mark__glyph"
        d="M8 19.5V9.25H9.5L14 13.75L18.5 9.25H20V19.5"
      />
      <path
        className="brand-mark__core"
        d="M14 16.8L15.4 18.2L14 19.6L12.6 18.2Z"
      />
    </svg>
  );
}

function Mast({ view, setView }) {
  const modes = [
    ...(studies.length ? [['mechanisms','Mechanisms','mechanisms-mode']] : []),
    ['inspector','Inspector','inspect-mode'],
    ...(!single ? [['overview','Fleet','all-mode']] : []),
  ];
  return <header className="mast"><div className="mast-inner">
    <div className="brand"><BrandMark /><b className="brand-wordmark">MONOHUD</b><h1>Spacecraft Atlas</h1></div>
    {modes.length > 1 && <nav aria-label="Gallery views">{modes.map(([mode,label,id]) =>
      <Button key={mode} id={id} size="sm" variant={view === mode ? 'primary' : 'ghost'}
        aria-pressed={view === mode} onClick={() => setView(mode)}>{label}</Button>
    )}</nav>}
  </div></header>;
}

function Overview({ inspect }) {
  return <section id="overview" aria-label="Fleet overview">
    <header className="overview-head">
      <div className="section-title"><h2>Fleet overview</h2><span className="count">{count}</span></div>
      <div id="overview-tools"><Transport /></div>
    </header>
    <div id="grid">{fleet.map((ship, index) =>
      <Panel key={ship.id} className="ship-card" title={ship.name} enter={false}>
        <div className="card-stage"><ShipView ship={ship} /></div>
        {ship.role && <p className="card-role">{ship.role}</p>}
        {ship.feature && <p className="card-feature">{ship.feature}</p>}
        <button className="overview-card" type="button" aria-label={'Inspect ' + ship.name} onClick={() => inspect(index)} />
      </Panel>
    )}</div>
  </section>;
}

function Projection({ ship, index, select, labels, setLabels }) {
  const drag = useRef(null);
  const start = event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id:event.pointerId, x:event.clientX, angle:readAngle() };
  };
  const move = event => {
    const origin = drag.current;
    if (origin?.id !== event.pointerId) return;
    const pixels = event.clientX - origin.x;
    if (Math.abs(pixels) > 2) scrub(((origin.angle - pixels * 240 / event.currentTarget.clientWidth) % 360 + 360) % 360);
  };
  return <section className="plot" aria-label="Hologram">
    <div className="plot-head">
      <h3>Hologram</h3>
      {ship.landmarks.length > 0 && <Switch id="labels" checked={labels} onCheckedChange={setLabels}>Labels</Switch>}
      {!single && <div className="stepper">
        <Button className="prev" variant="ghost" size="sm" aria-label="Previous ship" onClick={() => select((index+fleet.length-1)%fleet.length)}>‹</Button>
        <span id="position">{String(index+1).padStart(2,'0')} / {String(fleet.length).padStart(2,'0')}</span>
        <Button className="next" variant="ghost" size="sm" aria-label="Next ship" onClick={() => select((index+1)%fleet.length)}>›</Button>
      </div>}
    </div>
    <div className="projection" id="projection" title="Drag left or right to rotate" onPointerDown={start} onPointerMove={move}
      onLostPointerCapture={() => { drag.current = null; }}>
      <Drawing id="stars" paint={drawBackdrop} />
      <ShipView ship={ship} hero labels={labels && ship.landmarks.length > 0} />
    </div>
    <div id="inspect-tools"><Transport /></div>
  </section>;
}

function Specifications({ ship }) {
  return <div className="specs">
    <div className="orthos" aria-label="Orthographic views">
      {['Front','Side','Top'].map((view,i) => <figure key={view}>
        <Drawing paint={canvas => sketchHull(canvas, ship.model, orthoViews[i], true)} />
        <figcaption>{view}</figcaption>
      </figure>)}
    </div>
    <div className="geometry">
      <Readout label="Vertices" value={<span id="vertices">{ship.model.vertices.length}</span>} />
      <Readout label="Edges" value={<span id="edges">{ship.model.edges.length}</span>} />
      <Readout label="Fine edges" value={<span id="fine">{ship.model.detailEdges?.length ?? 0}</span>} />
    </div>
    <ModelDownload model={ship.model} filename={ship.id} label={ship.name} />
  </div>;
}

function Directory({ index, select }) {
  const rail = useRef(null);
  useLayoutEffect(() => {
    const strip = rail.current;
    const thumb = strip.children[index];
    if (strip.scrollWidth > strip.clientWidth) {
      strip.scrollLeft += thumb.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth-thumb.clientWidth)/2;
    }
  }, [index]);
  return <section className="collection" aria-labelledby="directory">
    <div className="section-title"><h2 id="directory">Ship directory</h2><span className="rule" /><span className="count">{count}</span></div>
    <div id="rail" ref={rail}>{fleet.map((ship, i) =>
      <Button key={ship.id} className="thumb" variant="secondary" aria-pressed={i===index}
        aria-label={'Inspect ' + ship.name} onClick={() => select(i)}>
        <span className="thumb-content">
          <Drawing paint={canvas => sketchHull(canvas, ship.model, oblique, i===index)} />
          <strong>{ship.name}</strong>{ship.role && <small>{ship.role}</small>}
        </span>
      </Button>
    )}</div>
  </section>;
}

function Atlas() {
  const [view, setView] = useState(linkedShip ? 'mechanisms' : document.body.dataset.initialView || 'inspector');
  const [studyId, setStudyId] = useState(linkedShip?.id || firstStudy || studies[0]?.id);
  const [index, select] = useState(linkedShip ? fleet.indexOf(linkedShip) : 0);
  const [labels, setLabels] = useState(true);
  const focusAfterSwitch = useRef(null);
  const ship = fleet[index];

  useEffect(() => {
    const escape = event => {
      if (event.key !== 'Escape' || view !== 'inspector' || single) return;
      focusAfterSwitch.current = 'card';
      setView('overview');
    };
    document.addEventListener('keydown',escape);
    return () => document.removeEventListener('keydown',escape);
  }, [view]);

  useLayoutEffect(() => {
    const target = focusAfterSwitch.current;
    if (!target) return;
    focusAfterSwitch.current = null;
    if (target === 'card') document.querySelectorAll('.overview-card')[index]?.focus();
    else {
      document.getElementById('inspect-mode')?.focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  }, [index, view]);

  function inspect(i) {
    focusAfterSwitch.current = 'inspector';
    select(i);
    setView('inspector');
  }

  return <MonohudProvider theme="mono" distortion={0} className="atlas" style={{'--fleet-count':fleet.length}}>
    <Mast view={view} setView={setView} />
    <main>{view === 'mechanisms' ? <Mechanisms studies={studies} selected={studyId} select={setStudyId} />
      : view === 'overview' ? <Overview inspect={inspect} /> : <section id="inspector" aria-label="Ship inspector">
      <Frame enter={false} className="inspector-frame">
        <div className="instrument">
          <div className="identity">
            <h2 id="designation" style={{'--title-fit':Math.min(28,157/ship.id.length)+'cqi'}}>{ship.id}</h2>
            <div className="ship-title">{ship.name.toLowerCase() !== ship.id.toLowerCase() && <strong>{ship.name}</strong>}
              {ship.role && <span id="role">{ship.role}</span>}</div>
            {ship.feature && <p id="feature">{ship.feature}</p>}
          </div>
          <Projection ship={ship} index={index} select={select} labels={labels} setLabels={setLabels} />
          <Specifications ship={ship} />
        </div>
      </Frame>
      {!single && <Directory index={index} select={select} />}
    </section>}</main>
  </MonohudProvider>;
}

createRoot(document.getElementById('atlas')).render(<Atlas />);
