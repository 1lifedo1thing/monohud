import { fineLines, merge, withJoint } from '@monohud/hologram';
import { dedupeEdges, driveBell, foil, lerp, line, shell, skin, strut } from '../geometry.mjs';
import { bayStations, centerAssembly, plasmaEmitter } from './plasma-emitter.mjs';

// Bow to stern, the keel deepens much faster than the dorsal ridge rises.
// Each station gives longitudinal position, half-beam, crown, chine and keel height.
const frames = [
  [-1.00,.236,.095,-.016,-.164],[-.86,.408,.182,-.025,-.225],
  [-.62,.458,.232,-.029,-.270],[-.34,.470,.216,-.028,-.263],
  [-.04,.414,.166,-.021,-.214],[.32,.397,.155,-.020,-.199],
  [.68,.363,.140,-.017,-.177],[1.06,.318,.122,-.011,-.151],
  [1.44,.260,.103,-.004,-.123],[1.80,.204,.083,.002,-.093],
  [2.10,.141,.061,.007,-.062],[2.31,.084,.045,.012,-.035],
  [2.45,.037,.034,.015,-.015],
];
const sides = [-1,1];
const finish = (mesh, value) => ({...mesh,faceReflectance:mesh.faces.map(()=>value)});

function section(z) {
  const i=frames.findIndex(frame=>frame[0]>=z);
  if(i===0) return frames[0];
  if(i<0) return frames.at(-1);
  const a=frames[i-1], b=frames[i];
  return lerp(a,b,(z-a[0])/(b[0]-a[0]));
}

// A patch can be drawn across multiple transverse frames without hand-guessing its height.
function top(side, u, z, offset=0) {
  const [,w,crown,chine]=section(z);
  const rails=[[0,crown],[.35,crown-.009],[.74,crown*.65+chine*.35],[1,chine]];
  let upper=1;
  while(upper<rails.length-1 && rails[upper][0]<u) upper++;
  const [ua,ya]=rails[upper-1], [ub,yb]=rails[upper];
  return [side*w*u,ya+(yb-ya)*(u-ua)/(ub-ua)+offset,z];
}

function hull() {
  const rows=frames.map(([z,w,,chine,keel])=>{
    const half=[0,.35,.74,1].map(u=>top(1,u,z));
    return [...half,[w*.986,chine-.044,z],[w*.68,keel*.83,z],[0,keel,z],
      [-w*.68,keel*.83,z],[-w*.986,chine-.044,z],...half.slice(1).reverse().map(([x,y,d])=>[-x,y,d])];
  });
  const size=rows[0].length, mesh=shell(skin(rows),size);
  const bands=[.20,.76,.93,.13,.42,.28,.31,.44,.16,.93,.76,.20];
  const inBay=z=>z>bayStations[0] && z<bayStations.at(-1);
  const inside=id=>[0,1,11].includes(id%size);
  const crossesOpening=ids=>ids.some(inside) && inBay(ids.reduce((sum,id)=>sum+mesh.vertices[id][2],0)/ids.length);
  const finishes=mesh.faces.map((_,i)=>i<(rows.length-1)*size?bands[i%size]:.31);
  mesh.faceReflectance=finishes.filter((_,i)=>!crossesOpening(mesh.faces[i]));
  mesh.faces=mesh.faces.filter(face=>!crossesOpening(face));
  mesh.edges=mesh.edges.filter(edge=>!crossesOpening(edge));
  return fineLines(mesh);
}

function patch(side, corners, albedo, offset=.010) {
  return finish(foil(corners.map(([u,z])=>top(side,u,z,offset))),albedo);
}

function armor(side) {
  const parts=[];
  const cuts=[[-.89,-.8],[-.65,-.54],[-.39,-.29],[-.12,-.02],[.14,.24],
    [.39,.49],[.67,.77],[.96,1.06],[1.25,1.35],[1.53,1.63],
    [1.80,1.89],[2.04,2.12],[2.25,2.30],[2.40,2.426]];
  for(let i=0;i<cuts.length-1;i++){
    const [inner,outer]=cuts[i],[nextInner,nextOuter]=cuts[i+1];
    const reach=i%3===1?.925:.956;
    const besideBay=nextOuter>bayStations[0] && inner<bayStations.at(-1);
    const start=besideBay?.748:.404, fold=besideBay?.85:.735;
    parts.push(patch(side,[[start,inner+.008],[fold,(inner+outer)/2+.008],[reach,outer+.011],
      [reach-.013,nextOuter-.009],[fold,(nextInner+nextOuter)/2-.011],[start,nextInner-.009]],i%3===0?.77:1));
  }
  const ridge=frames.map(([z])=>top(side,.35,z,.007));
  const belt=frames.map(([z])=>top(side,1,z,.002));
  parts.push(line(...ridge.filter(p=>p[2]<=bayStations[0])),line(...ridge.filter(p=>p[2]>=bayStations.at(-1))),line(...belt));
  // Thin repeated lights above a deep armored belt give the flanks a readable deck scale.
  for(let i=0;i<32;i++) {
    const z=-.79+i*.089;
    const at=(d,h)=>{const [,w,,chine]=section(d);return [side*(w+.001),chine+h,d];};
    parts.push(fineLines(line(at(z,-.015),at(z+.042,-.015))));
    if (i%4===0) parts.push(line(at(z,-.035),at(z+.074,-.035)));
  }
  for(const z of [1.48,1.56,1.64,1.72]) {
    parts.push(patch(side,[[.53,z],[.70,z+.038],[.70,z+.059],[.53,z+.021]],.09,.016));
  }
  // A chevron rim and relieved service panels break up the otherwise dark center deck.
  for(const z of [.08,1.53,2.02]){
    parts.push(fineLines(line(top(side,.062,z,.014),top(side,.28,z+.015,.014),
      top(side,.291,z+.052,.014))));
  }
  for(const z of [-.08,.22,1.52,2.07]) {
    const hatch=[[.53,z-.023],[.57,z-.038],[.67,z-.034],[.71,z-.012],
      [.69,z+.028],[.63,z+.042],[.54,z+.031]];
    parts.push(patch(side,hatch,.13,.020));
    parts.push(fineLines(line(top(side,.565,z,.024),top(side,.67,z+.003,.024))));
  }
  const stripe=[[.813,-.04],[.849,-.012],[.83,.265],[.81,.241]];
  parts.push(patch(side,stripe,.20,.016));
  return merge(...parts);
}

// A narrow center ridge flows into a low bridge brow. The front wall is glazed in five panes.
function commandBridge() {
  const rings=[
    [-.835,.093,.172,.236],[-.67,.148,.199,.309],[-.48,.159,.211,.335],
    [-.346,.128,.208,.321],[-.225,.101,.200,.251],[-.105,.060,.183,.197],
  ].map(([z,w,y,h])=>[[-w,y,z],[-w*.86,h-.021,z],[-w*.60,h,z],[w*.60,h,z],
    [w*.86,h-.021,z],[w,y,z]]);
  const mesh=shell(skin(rings),6);
  mesh.faceReflectance=mesh.faces.map((_,i)=>i>=3*6&&i<4*6?.09:(i%6===2?.43:.77));
  const parts=[mesh];
  for(let j=0;j<=5;j++) {
    const t=j/5;
    parts.push(line(lerp(rings[3][2],rings[3][3],t),lerp(rings[4][2],rings[4][3],t)));
  }
  const pad=shell(strut([0,.321,-.53],[0,.349,-.53],.041,.030,8),8);
  const receiver=finish(foil([[-.079,.359,-.533],[-.055,.373,-.554],[.063,.373,-.552],
    [.079,.359,-.533],[.056,.351,-.517],[-.064,.351,-.518]]),.64);
  const socket=shell(strut([0,.344,-.53],[0,.36,-.53],.014,.011,6),6);
  parts.push(pad,withJoint(merge(socket,receiver),{name:'Command relay',type:'hinge',axis:[0,1,0],
    pivot:[0,.345,-.53],keys:[[0,-38],[.24,-38],[.62,32],[.84,68],[1,68]]}));
  return {model:merge(...parts),relay:receiver.vertices[0],brow:rings[3][3]};
}

function sideDrive(side) {
  // A raised shoulder runs into the stern collar, with a gap between it and the bridge.
  const stations=[[-1.035,.323,.052,.12,.119],[-.865,.343,.103,.145,.139],
    [-.63,.338,.133,.128,.152],[-.43,.327,.146,.109,.123],
    [-.22,.312,.120,.084,.084],[-.035,.278,.094,.052,.039],[.09,.244,.086,.017,.012]];
  const rows=stations.map(([z,x,y,w,h])=>[[-.90,-.4],[-1,.16],[-.52,.82],[.43,1],[1,.18],[.90,-.55]]
    .map(([a,b])=>[side*(x+a*w),y+b*h,z]));
  const housing=shell(skin(rows),6);
  housing.faceReflectance=housing.faces.map((_,i)=>[.23,.72,.88,.63,.29,.17][i%6]);
  const parts=[housing];
  const fin=[
    [side*.38,.195,-.989],[side*.395,.326,-.962],[side*.373,.295,-.757],
    [side*.318,.245,-.525],[side*.312,.216,-.503],
  ];
  parts.push(finish(shell(skin([fin,fin.map(([x,y,z])=>[x-side*.019,y-.006,z])]),5),.73));
  const brow=(z,u)=>{
    const i=stations.findIndex(station=>station[0]>=z);
    const t=(z-stations[i-1][0])/(stations[i][0]-stations[i-1][0]);
    const point=lerp(lerp(rows[i-1][2],rows[i-1][3],u),lerp(rows[i][2],rows[i][3],u),t);
    return [point[0],point[1]+.005,point[2]];
  };
  // Louvers rise from the same sloping shoulder as their recessed sockets.
  for(let i=0;i<4;i++){
    const z=-.822+i*.088;
    const a=brow(z,.08),b=brow(z+.012,.92);
    const c=brow(z+.078,.92),d=brow(z+.066,.08);
    const socket=[a,b,c,d].map(([x,y,z])=>[x,y-.012,z]);
    const blade=finish(shell(skin([[a,b,c,d],socket]),4),.48);
    const begin=.17+i*.058;
    parts.push(withJoint(blade,{name:'Radiator louver',type:'hinge',pivot:a,axis:b.map((v,j)=>v-a[j]),
      keys:[[0,0],[begin,0],[begin+.28,-side*58],[.8,-side*58],[1,-side*8]]}));
  }
  const drive=driveBell(side*.321,.058,-1.091,.112);
  const auxiliary=driveBell(side*.18,-.076,-.994,.063);
  parts.push(drive.model,auxiliary.model);
  return merge(...parts);
}

export function citadel() {
  const bridge=commandBridge(), cannon=plasmaEmitter(top);
  const parts=[hull(),bridge.model,cannon.model];
  for(const side of sides){
    parts.push(armor(side),sideDrive(side));
    parts.push(patch(side,[[.48,2.376],[.77,2.385],[.74,2.406],[.49,2.400]],.94,.015));
  }
  parts.push(driveBell(0,-.080,-1.057,.122).model);
  const assembly=dedupeEdges(merge(...parts));
  const index=point=>assembly.vertices.indexOf(point);
  const depths=assembly.vertices.map(point=>point[2]);
  const midship=(Math.min(...depths)+Math.max(...depths))/2;
  const model=centerAssembly(assembly,[0,0,midship],.63);
  const description='The foredeck splits open to reveal the plasma cannon. Its cradle rises, four armored petals unfold and three separated rings rotate around a suspended core.';
  const lights=mesh=>[...cannon.glow.map((point,i)=>({
    vertex:mesh.vertices.indexOf(point),keys:[[0,0],[.70,0],[.83,.16],[.90,i===3?.55:.26],
      [.94,i===3?.33:.21],[1,i===3?.96:.48]],
  })),...cannon.links.map(([a,b],i)=>({vertex:mesh.vertices.indexOf(a),arcTo:mesh.vertices.indexOf(b),
    keys:[[0,0],[.72+i*.014,0],[.9,.42],[1,.82]]}))];
  return {id:'CITADEL',name:'Citadel',role:'Fleet command dreadnought',feature:description,build:()=>model,
    landmarks:[['Bridge glazing',model.vertices[index(bridge.brow)]],['Cannon bay',model.vertices[index(cannon.shutter)]]],
    study:{title:'Citadel',description,control:'Cannon deployment',initial:1,
      stops:[[0,'Sealed'],[.27,'Open shutters'],[.48,'Raise cradle'],[.75,'Extend shroud'],[1,'Plasma ready']],
      views:[
        {label:'Fleet camera',angle:243,elevation:23,trace:['Deck shutter',index(cannon.shutter)],lights:lights(assembly)},
        {label:'Dorsal projection',angle:0,elevation:90,projection:'top',
          trace:['Aperture ring',index(cannon.rim)]},
      ]}};
}
