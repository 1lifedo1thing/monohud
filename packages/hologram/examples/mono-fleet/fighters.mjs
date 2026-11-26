import { fineLines, loft, merge, withJoint } from '@monohud/hologram';
import { dedupeEdges, driveBell, foil, lerp, line, paintFaces, shell, skin, strut } from '../geometry.mjs';
import { shrikeAirframe } from './shrike-airframe.mjs';
import { spectreAirframe } from './spectre-airframe.mjs';

const sides=[-1,1];
const platedLoft=(sections,n=8,offset=[0,0,0],tone)=> {
  const mesh=shell(loft(sections,n,offset),n);
  return tone===undefined ? mesh : paintFaces(mesh,tone);
};
const reflected=(s,p)=>[s*p[0],p[1],p[2]];

// A diamond section gives the leading edge, top spar and thin trailing edge distinct highlights.
function airfoil(sign, sections) {
  const rows=sections.map(([x,y,lead,trail,h])=>[
    [x,y,lead],[x,y+h,lead*.64+trail*.36],[x,y-.006,trail],[x,y-h*.45,(lead+trail)/2],
  ].map(p=>reflected(sign,p)));
  const sideCount=(rows.length-1)*4;
  const wing=paintFaces(shell(skin(rows),4),(_,i)=>i<sideCount?[.84,.68,.38,.46][i%4]:.52);
  const etching=[];
  for (let i=1;i<rows.length;i++) {
    const a=rows[i-1],b=rows[i];
    for(const f of [.27,.78]) etching.push(line(lerp(a[1],b[1],f),lerp(a[2],b[2],f)));
    etching.push(line(lerp(a[1],a[2],.67),lerp(b[1],b[2],.67)));
  }
  return merge(wing,fineLines(merge(...etching)));
}

function fin(s, root, top, rake, chord) {
  const [x,y,z]=root;
  const row=(offset)=>[[x+offset,y,z],[x+offset,y,z-chord],
    [x+top*.48+offset,y+top,z-rake-chord*.29],[x+top*.48+offset,y+top,z-rake]].map(p=>reflected(s,p));
  const a=row(-.009), b=row(.009);
  const body=paintFaces(shell(skin([a,b]),4),(_,i)=>i<4?[.48,.74,.82,.42][i]:.64);
  const seams=merge(
    line(lerp(b[0],b[1],.72),lerp(b[3],b[2],.64)),
    line(lerp(b[0],b[3],.42),lerp(b[1],b[2],.42)),
  );
  return merge(body,fineLines(seams));
}

function canopy(z,y,width,length) {
  const rings=[[-1,.49,.23],[-.64,.91,.78],[-.08,1,1],[.58,.67,.77],[1,.12,.14]];
  const sections=rings.map(([f,w,h])=>[
    [-w*width,y,z+f*length],[-w*width*.63,y+h*width*.82,z+f*length],
    [0,y+h*width,z+f*length],[w*width*.63,y+h*width*.82,z+f*length],[w*width,y,z+f*length],
    [0,y-.012,z+f*length],
  ]);
  const sideCount=(sections.length-1)*6;
  const glass=paintFaces(shell(skin(sections),6),(_,i)=> {
    if (i>=sideCount) return .34;
    return [.15,.24,.24,.15,.46,.46][i%6];
  });
  glass.detailEdges=glass.edges.flatMap(([a,b],idx)=> {
    const sameRing=Math.floor(a/6)===Math.floor(b/6);
    const ring=Math.floor(a/6);
    if (!sameRing && (a%6===1 || a%6===3)) return [idx];
    if (sameRing && (ring===1 || ring===3)) return [idx];
    return [];
  });
  return glass;
}

const thrust=[[0,.24],[.26,.42],[.58,.9],[.78,1],[1,.74]];
function flight(name,role,description,rawModel,trace,engines,stops,angle,elevation,length,aperture) {
  const model=dedupeEdges(rawModel);
  const anchor=model.vertices.indexOf(trace[1]);
  const lights=engines.map(core=>({vertex:model.vertices.indexOf(core),tail:[0,0,-length],aperture,keys:thrust}));
  return {
    id:name.toUpperCase(),name,role,feature:description,build:()=>model,landmarks:[trace,['Engine core',engines[0]]],
    study:{title:name,description,control:'Flight sequence',initial:.58,stops,
      views:[{label:'Flight camera',angle,elevation,trace:[trace[0],anchor],lights},
        {label:'Dorsal projection',angle:0,elevation:90,projection:'top',trace:[trace[0],anchor]}]},
  };
}

export function shrike() {
  const {model,tip,engines}=shrikeAirframe();
  const parts=[model];
  for(const side of sides) {
    const tail=airfoil(side,[[.265,-.044,-.505,-.842,.018],[.442,-.038,-.706,-.979,.019],
      [.566,-.027,-.887,-.958,.008]]);
    parts.push(withJoint(tail,{name:'Tailplane',type:'hinge',axis:[1,0,0],pivot:[side*.27,-.044,-.724],
      keys:[[0,0],[.28,10],[.58,-9],[1,0]]}));
    parts.push(fin(side,[.202,.091,-.443],.285,.239,.327));
  }
  const ship=flight('Shrike','Variable-sweep interceptor','Twin recessed intakes flank the tandem canopy. The flaperons drop as the wings spread, then fold flush before the wings sweep back around their exposed bearings.',
    merge(...parts),['Starboard wingtip',tip],engines,[[0,'Cruise'],[.28,'Wings spread'],[.58,'Accelerate'],[.82,'Full sweep'],[1,'Trimmed']],139,26,.77,[.074,.074]);
  ship.study.control='Wing sweep';
  ship.study.initial=.28;
  return ship;
}

export function spectre() {
  const {model,tip,engines}=spectreAirframe();
  const ship=flight('Spectre','Tailless night fighter','The outer wings unlatch and split into four blades. The upper pair rises first, exposing the hinge shafts and stays before the lower pair folds down.',
    model,['Starboard upper tip',tip],engines,
    [[0,'Glide'],[.32,'Upper wings'],[.58,'Split brake'],[.80,'Bank trim'],[1,'Resealed']],148,22,.68,[.082,.022]);
  ship.study.control='Wing deployment';
  return ship;
}

function vectorPod(side) {
  const x = side * .54, pivot = [x,0,-.17];
  const podTones = [.54,.72,.84,.84,.72,.54,.38,.28,.28,.38];
  const housing = platedLoft([[-.40,.113,.111],[-.31,.15,.146],[-.14,.162,.146],
    [.10,.135,.11],[.22,.079,.077],[.27,.027,.025]], 10, [x,0,0],
    (_,i)=>i<50?podTones[i%10]:.44);
  const bell = driveBell(x,0,-.54,.142);
  const collars = [-.37,-.295].map(z => platedLoft([[z,.146,.14],[z+.023,.151,.143]],10,[x,0,0],.86));
  const ribs = [], seams = [];
  for (const sign of sides) {
    const rail = [[x+sign*.087,.084,.16],[x+sign*.11,.102,-.11],
      [x+sign*.103,.103,-.25],[x+sign*.051,.135,-.19],[x+sign*.043,.127,.05]];
    ribs.push(paintFaces(foil(rail),.64));
    seams.push(line([x+sign*.138,.024,.09],[x+sign*.148,.026,-.28]));
  }
  // Inboard pitch-link lug moves with the gimbal housing around the cross-shaft.
  const lug = paintFaces(shell(strut([x-side*.125,.058,-.09],[x-side*.125,.058,-.24],.018,.014,6),6),.72);
  const steering = [[0,0],[.22,0],[.50,side*37],[.76,-24],[1,0]];
  return {
    ...bell,
    model:withJoint(merge(housing,...collars,...ribs,lug,fineLines(merge(...seams)),bell.model), {
      name:'Drive gimbal',type:'hinge',axis:[1,0,0],pivot,keys:steering,
    }),
  };
}

function vectorIntake(side) {
  const mouth = [[side*.145,.095,.34],[side*.235,.058,.29],[side*.230,-.018,.28],[side*.142,-.012,.33]];
  const throat = [[side*.155,.074,.14],[side*.205,.046,.13],[side*.202,-.008,.13],[side*.152,-.006,.14]];
  const shroud = paintFaces(shell(skin([mouth,throat]),4),(_,i)=>i<4?[.80,.58,.34,.46][i]:.10);
  shroud.faces.splice(4,1);
  shroud.faceReflectance.splice(4,1);
  const vanes = [.34,.66].map(t=>line(lerp(mouth[0],mouth[3],t),lerp(mouth[1],mouth[2],t)));
  return merge(shroud,fineLines(merge(...vanes)));
}

export function vector() {
  const hullTones = [.58,.80,.88,.80,.58,.36,.28,.36];
  const body = platedLoft([[-.83,.107,.135],[-.64,.18,.152],[-.20,.22,.146],[.09,.19,.126],
    [.35,.156,.12],[.68,.09,.073],[.96,.016,.021]],8,[0,0,0],
    (_,i)=>i<48?hullTones[i%8]:.38);
  const dorsalLouvers = [-.56,-.48,-.40,-.32].map(z=>line([-.058,.154,z],[.058,.154,z]));
  const spineSeams = sides.map(s=>line([s*.082,.132,-.62],[s*.095,.142,-.18],[s*.074,.118,.34]));
  const parts = [body,canopy(.275,.087,.133,.287),fineLines(merge(...dorsalLouvers,...spineSeams))];
  const aft = driveBell(0,0,-.895,.108);
  parts.push(aft.model);
  const pods = sides.map(side => {
    const pod = vectorPod(side);
    const arm = airfoil(side,[[.12,-.016,.085,-.33,.074],[.30,.003,-.056,-.25,.06],
      [.45,.003,-.105,-.228,.044]]);
    const bearing = paintFaces(shell(strut([side*.34,0,-.17],[side*.555,0,-.17],.068,.065,10),10),.42);
    const cap = paintFaces(shell(strut([side*.68,0,-.17],[side*.716,0,-.17],.080,.064,10),10),.74);
    const actuator = fineLines(merge(
      line([side*.28,.048,-.04],[side*.415,.058,-.11]),
      line([side*.28,-.042,-.28],[side*.415,-.038,-.22]),
    ));
    parts.push(pod.model,arm,bearing,cap,actuator,vectorIntake(side));
    parts.push(airfoil(side,[[.09,.019,.42,.14,.024],[.36,.03,.49,.37,.018],[.43,.052,.52,.49,.008]]));
    parts.push(airfoil(side,[[.09,.01,-.46,-.77,.032],[.32,.043,-.64,-.88,.025],[.40,.066,-.79,-.87,.012]]));
    parts.push(fin(side,[.128,.083,-.49],.242,.21,.27));
    return pod;
  });
  const model = merge(...parts);
  const trace = ['Starboard nozzle',pods[1].exit];
  const description = 'The two outboard rocket pods tilt in opposite directions for a roll, then align with the center engine for a sustained burn.';
  const stops = [[0,'Coast'],[.22,'Ignition'],[.50,'Roll impulse'],[.76,'Pitch impulse'],[1,'Axial burn']];
  const ship = flight('Vector','Thrust-vector spacefighter',description,model,trace,[aft.exit],stops,54,36,.72,[.080,.080]);
  const [camera] = ship.study.views;
  camera.lights[0].keys = [[0,0],[.22,.3],[.50,.35],[.76,.46],[1,1]];
  camera.lights.push(...pods.map(pod => ({
    vertex:model.vertices.indexOf(pod.exit),
    tail:{from:model.vertices.indexOf(pod.inlet),length:.86},aperture:[.110,.110],
    keys:[[0,0],[.22,.65],[.50,1],[.76,.95],[1,.85]],
  })));
  ship.study.initial = .50;
  return ship;
}
