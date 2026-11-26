import { merge, withJoint } from '@monohud/hologram';
import { lerp, shell, skin, strut } from '../geometry.mjs';

const pivotX=.410, pivotZ=-.126;
const sides=[-1,1];

// Build panels by index so an opening, its lining and the adjacent outer skin share the rim.
function panelMesh() {
  const model={vertices:[],edges:[],faces:[],faceReflectance:[],detailEdges:[]};
  const vertex=p=>model.vertices.push(p)-1;
  function face(ids,tone) {
    if (ids.length===4) {
      model.faces.push([ids[0],ids[1],ids[2]],[ids[0],ids[2],ids[3]]);
      model.faceReflectance.push(tone,tone);
    } else {
      model.faces.push(ids);
      model.faceReflectance.push(tone);
    }
  }
  function edge(a,b,fine=false) {
    if(fine) model.detailEdges.push(model.edges.length);
    model.edges.push([a,b]);
  }
  return {model,vertex,face,edge};
}

const loop=(indices,edge,fine=false)=>indices.forEach((a,i)=>edge(a,indices[(i+1)%indices.length],fine));
function joinLoops(from,to,face,tone) {
  from.forEach((a,i)=>{ const j=(i+1)%from.length; face([a,from[j],to[j],to[i]],tone); });
}

function closeSections(mesh,sides) {
  const result=shell(mesh,sides);
  result.faces.at(-2).reverse(); // The first cap faces away from the next section.
  return result;
}

function inlet(mesh,rim,side,face) {
  const {vertex,edge,model}=mesh;
  const mouth=rim.map(i=>model.vertices[i]);
  const center=mouth[0].map((_,axis)=>mouth.reduce((sum,p)=>sum+p[axis],0)/4);
  const lip=mouth.map(p=>vertex(lerp(center,p,.83)));
  const throat=mouth.map(p=>{
    const [x,y,z]=lerp(center,p,.62);
    return vertex([x-side*.012,y-.007,z-.126]);
  });
  joinLoops(rim,lip,face,.82);
  joinLoops(lip,throat,face,.24);
  face(throat,.07);
  loop(rim,edge); loop(lip,edge);
  for(const t of [.32,.68]) {
    const p=i=>model.vertices[throat[i]];
    const vane=(a,b)=>{const [x,y,z]=lerp(a,b,t);return vertex([x,y,z+.001]);};
    edge(vane(p(0),p(3)),vane(p(1),p(2)),true);
  }
}

function coolingGrille(mesh,rim,face) {
  const {vertex,edge,model}=mesh;
  const corners=rim.map(id=>model.vertices[id]);
  const sample=(u,v,drop)=>{
    const a=lerp(corners[0],corners[1],u), b=lerp(corners[3],corners[2],u);
    const [x,y,z]=lerp(a,b,v);
    return vertex([x,y-drop,z]);
  };
  const opening=[[.09,.10],[.91,.10],[.91,.87],[.09,.87]];
  const lip=opening.map(([u,v])=>sample(u,v,0));
  joinLoops(rim,lip,face,.77);
  loop(lip,edge,true);
  const profile=[[.10,.025,.22]];
  for(const v of [.18,.34,.50,.66]) profile.push([v,.025,.08],[v+.073,.005,.68],[v+.08,.025,.16]);
  profile.push([.87,.025,.09]);
  const rows=profile.map(([v,drop])=>[sample(.09,v,drop),sample(.91,v,drop)]);
  face([lip[0],lip[1],rows[0][1],rows[0][0]],.25);
  for(let i=1;i<rows.length;i++){
    const [a,b]=rows[i-1], [c,d]=rows[i];
    face([a,b,d,c],profile[i][2]);
    if(profile[i][1]===.005) edge(c,d,true);
  }
  face([lip[2],lip[3],...rows.at(-1)],.25);
  face([lip[1],lip[2],...rows.map(row=>row[1]).reverse()],.21);
  face([lip[3],lip[0],...rows.map(row=>row[0])],.21);
}

function bearingShoe(mesh,a,b,side,face) {
  const {vertex,edge,model}=mesh;
  const at=(x,y,z)=>vertex([side*x,y,z]);
  const outline=[[.39,.040],[.485,-.018],[.537,pivotZ],[.482,-.235],[.386,-.281]];
  const top=[a[5],...outline.map(([x,z])=>at(x,.029,z)),b[5]];
  const bottom=[a[6],...outline.map(([x,z])=>at(x,-.029,z)),b[6]];
  const angles=top.map(i=>{
    const [x,,z]=model.vertices[i];
    return Math.atan2(z-pivotZ,side*x-pivotX);
  });
  const bore=y=>angles.flatMap((angle,i)=>{
    let next=angles[(i+1)%angles.length];
    if(next>angle) next-=2*Math.PI;
    return [angle,(angle+next)/2].map(v=>at(pivotX+.049*Math.cos(v),y,pivotZ+.049*Math.sin(v)));
  });
  const upper=bore(.032),lower=bore(-.036);
  function flange(outside,inside,reverse,tone) {
    outside.forEach((a,i)=>{
      const j=(i+1)%outside.length,b=outside[j],mid=inside[2*i+1];
      for(const triangle of [[a,b,mid],[b,inside[2*j],mid],[a,mid,inside[2*i]]])
        face(reverse?triangle.reverse():triangle,tone);
    });
  }
  flange(top,upper,false,.54);
  joinLoops(upper,lower,face,.23);
  flange(bottom,lower,true,.35);
  for(let i=0;i<top.length-1;i++) face([top[i+1],top[i],bottom[i],bottom[i+1]],.58);
  loop(top,edge);loop(bottom,edge);loop(upper,edge,true);
}

// The centerline crown and keel are shared by the port and starboard half-sections.
export function shrikeFuselage() {
  const mesh=panelMesh();
  const {model,vertex,face,edge}=mesh;
  // Longitudinal position, beam, sill width, deck/crown/shoulder heights and belly depth.
  const stations=[
    [1.02,.042,.014,.022,.028,.012,.026], [.79,.083,.031,.052,.063,.029,.049],
    [.61,.114,.059,.074,.098,.040,.065], [.46,.140,.078,.094,.173,.049,.081],
    [.37,.158,.085,.101,.198,.063,.091], [.205,.312,.089,.102,.201,.095,.117],
    [.035,.311,.090,.096,.158,.111,.118], [-.285,.311,.086,.083,.117,.116,.116],
    [-.493,.311,.078,.072,.084,.126,.115], [-.681,.299,.070,.055,.061,.123,.111],
    [-.818,.285,.062,.045,.043,.108,.107],
  ];
  const tip=vertex([0,-.010,1.206]);
  const crown=stations.map(([z,,,,y])=>vertex([0,y,z]));
  const keel=stations.map(([z,,,,,,d])=>vertex([0,-d,z]));
  const engines=[];
  for (const side of sides) {
    const panel=(ids,tone)=>face(side===1?ids:[...ids].reverse(),tone);
    const rows=stations.map(([z,w,sill,deck,roof,shoulder,d],i)=>{
      const at=(x,y)=>vertex([side*x,y,z]);
      return [crown[i],at(sill*.67,roof*.92),at(sill,deck),at(w*.61,shoulder),
        at(w*.88,shoulder*.76),at(w,shoulder*.39),at(w,-d*.47),at(w*.81,-d*.86),
        at(sill*.74,-d*.96),keel[i]];
    });
    const tone=[.76,.66,.68,.86,.59,.44,.39,.41,.37];
    for(let j=0;j<tone.length;j++) panel([tip,rows[0][j+1],rows[0][j]],tone[j]);
    for(const j of [3,5]) edge(tip,rows[0][j]);
    for(let i=0;i<rows.length-1;i++) {
      const a=rows[i],b=rows[i+1];
      for(let j=0;j<tone.length;j++) {
        const ids=[a[j],a[j+1],b[j+1],b[j]];
        if(i===4 && j===5) {inlet(mesh,ids,side,panel);continue;}
        if(i===6 && j===5) {bearingShoe(mesh,a,b,side,panel);continue;}
        if(i===7 && j===3) {coolingGrille(mesh,ids,panel);continue;}
        const glass=i>=2 && i<6 && j<2;
        panel(ids,glass?(j===0?.24:.13):tone[j]);
        if(j===3 || j===5 || (i>=2 && [1,2,4,6,7].includes(j))) edge(a[j],b[j],j===4);
        if((glass && [2,4].includes(i)) || (i===6 && j<2) || ([8,9].includes(i) && j>=2 && j<5))
          edge(a[j],a[j+1]);
      }
    }
    // The open rear of each engine fairing becomes the nozzle collar and its recessed throat.
    const tail=rows.at(-1);
    const angles=[161,134,108,78,46,16,-23,-61,-101,-143];
    const ring=(z,r)=>angles.map(deg=>{
      const angle=deg*Math.PI/180;
      return vertex([side*(.174+r*Math.cos(angle)),-.001+r*Math.sin(angle),z]);
    });
    let outer=tail;
    for(const [z,r,tone] of [[-.831,.103,.37],[-.866,.108,.64],[-.937,.095,.59],[-.945,.082,.79],[-.895,.059,.21]]) {
      const inner=ring(z,r);
      joinLoops(outer,inner,panel,tone);
      loop(inner,edge,z===-.895);
      if(z===-.937) inner.forEach((v,i)=>edge(outer[i],v));
      outer=inner;
    }
    panel(outer,.13);
    const anchor=[side*.174,-.001,-.927];
    const id=vertex(anchor);
    edge(id,outer[0],true);
    engines.push(anchor);
  }
  return {model,engines};
}

function sweepWing(side) {
  const mesh=panelMesh(), {model,vertex,face,edge}=mesh;
  const at=(x,y,z)=>vertex([side*x,y,z]);
  const pivot=[side*pivotX,.069,pivotZ];
  const panel=(ids,tone)=>face(side===1?[...ids].reverse():ids,tone);
  const angles=[0,45,67.5,90,112.5,135,157.5,180,202.5,225,247.5,270,292.5,315];
  const rim=(y,r)=>angles.map(deg=>at(pivotX+r*Math.cos(deg*Math.PI/180),y,pivotZ+r*Math.sin(deg*Math.PI/180)));
  const upper=rim(.082,.103),lower=rim(.055,.103),upperBore=rim(.082,.045),lowerBore=rim(.055,.045);
  joinLoops(upper,upperBore,panel,.55);joinLoops(upperBore,lowerBore,panel,.24);
  joinLoops(lowerBore,lower,panel,.41);
  for(let i=1;i<angles.length-1;i++) panel([upper[i+1],upper[i],lower[i],lower[i+1]],.49);
  loop(upper,edge);loop(upperBore,edge);
  for(const i of [3,5,7,9,11]) edge(upper[i],upperBore[i],true);

  // The wing grows out of two open facets of the rotor. The same six vertices bound both pieces.
  const last=angles.length-1;
  const rows=[[upper[1],upper[0],upper[last],lower[last],lower[0],lower[1]]];
  const sections=[[.562,.078,.066,-.340,.040],[.672,.084,.022,-.272,.040],
    [.976,.096,-.137,-.353,.023],[1.134,.109,-.245,-.407,.012],[1.177,.120,-.286,-.363,.007]];
  for(const [x,y,front,rear,t] of sections) rows.push([
    at(x,y,front),at(x,y+t,front*.62+rear*.38),at(x,y,rear),
    at(x,y-.004,rear),at(x,y-t*.54,front*.53+rear*.47),at(x,y-.004,front),
  ]);
  for(let i=0;i<rows.length-1;i++) {
    const a=rows[i], b=rows[i+1];
    for(let j=0;j<6;j++) {
      const k=(j+1)%6;
      panel([a[j],a[k],b[k],b[j]],[.81,.62,.47,.31,.37,.56][j]);
      if(j===0 || j===1 || j===2 || j===4) edge(a[j],b[j],j===4);
    }
    if(i===1 || i===3 || i===4) {edge(b[0],b[1],true);edge(b[1],b[2],true);}
  }
  panel(rows.at(-1),.50);
  const tip=model.vertices[rows.at(-1)[0]];
  const pins=[2,3].map(i=>model.vertices[rows[i][2]]);
  const flapSections=pins.map(([x,y,z],i)=>[[x,y,z],[x,y+.002,z-.017],
    [x,y-.006,z-(i===0?.093:.071)],[x,y-.009,z-.016]]);
  const flap=closeSections(skin(flapSections),4);
  flap.faceReflectance=flap.faces.map((_,i)=>i===1?.37:.53);
  const flapAxis=pins[1].map((v,i)=>side*(v-pins[0][i]));
  const flaperon=withJoint(flap,{name:'Flaperon',type:'hinge',pivot:pins[0],axis:flapAxis,
    keys:[[0,0],[.16,-10],[.28,-27],[.40,-27],[.54,0],[1,0]]});
  const swept=withJoint(merge(model,flaperon),{name:'Sweep bearing',type:'hinge',pivot,axis:[0,side,0],
    keys:[[0,31],[.28,0],[.40,0],[.58,21],[.82,51],[1,31]]});
  const axle=(r,y0,y1)=>closeSections(strut([pivot[0],y0,pivotZ],[pivot[0],y1,pivotZ],r,r,12),12);
  const collar=axle(.070,.033,.054), pin=axle(.041,-.041,.090);
  return {model:merge(collar,pin,swept),tip};
}

export function shrikeAirframe() {
  const body=shrikeFuselage();
  const port=sweepWing(-1),starboard=sweepWing(1);
  return {model:merge(body.model,port.model,starboard.model),tip:starboard.tip,engines:body.engines};
}
