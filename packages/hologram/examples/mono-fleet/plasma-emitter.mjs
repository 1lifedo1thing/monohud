// A purely visual foredeck transformation. All moving shapes share the gallery's pose timeline.
import { fineLines, loft, merge, withJoint } from '@monohud/hologram';
import { foil, line, paintFaces, shell, skin, tau } from '../geometry.mjs';

export const bayStations = [.32,.68,1.06,1.44];
const signs = [-1,1];
const hinge = (mesh,name,pivot,axis,keys) => withJoint(mesh,{name,type:'hinge',pivot,axis,keys});
const slide = (mesh,name,axis,keys) => withJoint(mesh,{name,type:'slide',axis,keys});
const polar = (a,r,z) => [Math.cos(a)*r,.005+Math.sin(a)*r,z];

// Preserve the actual joint axes when recentering either the whole ship or its component view.
export function centerAssembly(mesh, origin, displayScale) {
  const center = p => p.map((v,i)=>v-origin[i]);
  return {...mesh,displayScale,vertices:mesh.vertices.map(center),
    joints:mesh.joints.map(j=>j.type==='hinge'?{...j,pivot:center(j.pivot)}:j)};
}

function deckBay(top) {
  const parts=[], doors=[];
  let shutter;
  for (const side of signs) {
    const rows=bayStations.map(z=>[0,.35,.74].map(u=>top(side,u,z,.009)));
    if(side===-1) shutter=rows[1][0];
    const door=[];
    for(let i=0;i<rows.length-1;i++) for(let j=0;j<2;j++) {
      const points=[rows[i][j],rows[i+1][j],rows[i+1][j+1],rows[i][j+1]];
      const skin=foil(points);
      skin.faceReflectance=[j===0?.27:.66];
      door.push(skin);
    }
    const rail=rows.map(row=>row[2]), pivot=rail[0], end=rail.at(-1);
    const axis=end.map((v,i)=>v-pivot[i]);
    const stops=[[0,0],[.05,0],[.27,-side*104],[.45,-side*112],[.79,-side*112],[1,-side*125]];
    doors.push(hinge(merge(...door,line(...rail)),'Deck shutter',pivot,axis,stops));
    const wall=rail.map(p=>[p[0],-.117,p[2]]);
    for(let i=0;i<wall.length-1;i++) {
      const sidewall=foil([rail[i],rail[i+1],wall[i+1],wall[i]]);
      sidewall.faceReflectance=[.18];
      parts.push(sidewall);
    }
  }
  const floor=foil([[-.292,-.118,.32],[.292,-.118,.32],[.192,-.118,1.44],[-.192,-.118,1.44]]);
  floor.faceReflectance=[.12];
  parts.push(floor,...doors);
  return {model:merge(...parts),shutter};
}

// Three broken rings expose the core between their segments; each ring has its own phase.
function arcBand(start, end, radius, z) {
  const rows=Array.from({length:6},(_,i)=>{
    const a=start+(end-start)*i/5;
    return [polar(a,radius,z-.017),polar(a,radius,z+.017),
      polar(a,radius-.021,z+.017),polar(a,radius-.021,z-.017)];
  });
  return paintFaces(shell(skin(rows),4),(_,i)=>i<20?[.86,.62,.32,.62][i%4]:.52);
}

function shroudPetal(a) {
  const rows=[[.60,.083,.55],[.72,.11,.48],[.96,.115,.34],[1.13,.108,.20]].map(([z,r,w])=>[
    polar(a-w,r-.01,z),polar(a,r+.017,z),polar(a+w,r-.01,z),polar(a,r-.016,z),
  ]);
  const skinMesh=paintFaces(shell(skin(rows),4),(_,i)=>i<12?[.78,.78,.26,.26][i%4]:.48);
  const pivot=polar(a,.085,.60);
  return hinge(skinMesh,'Split shroud',pivot,[-Math.sin(a),Math.cos(a),0],
    [[0,0],[.44,0],[.68,23],[.82,23],[1,16]]);
}

export function plasmaEmitter(top) {
  const bay=deckBay(top);
  const back=paintFaces(shell(loft([[.39,.079,.067],[.47,.129,.111],[.69,.123,.105],[.77,.094,.080]],8,[0,.005,0]),8),.46);
  const petals=Array.from({length:4},(_,i)=>shroudPetal(tau*(i+.5)/4));
  const moving=[back,...petals], glow=[], rings=[];
  let rim;
  for(let i=0;i<3;i++) {
    const z=.79+i*.108, radius=[.130,.108,.134][i], arcs=[], contacts=[];
    const extension=[[0,0],[.42,0],[.75,.25+i*.22],[1,.25+i*.22]];
    for(let k=0;k<3;k++){
      const a=(k+i*.20)*tau/3;
      const segment=arcBand(a+.10,a+tau/3-.10,radius,z);
      arcs.push(segment);
      contacts.push(segment.vertices[9]);
      if(i===2) {
        const point=segment.vertices[9];
        if(k===0) rim=point;
        glow.push(point);
      }
    }
    rings.push(contacts);
    const bank=hinge(merge(...arcs),'Aperture alignment',[0,.005,z],[0,0,1],
      [[0,0],[.57,0],[.86,(i%2?-1:1)*(42+i*19)],[1,(i%2?-1:1)*(60+i*27)]]);
    const ribs=signs.map(side=>{
      const x=side*(.088-i*.012), y=-.048-i*.013;
      const sections=[[-.395,.015],[-.32,.023],[-.03,.020],[.027,.012]].map(([dz,w])=>[
        [x-w,y,z+dz],[x,y+.028,z+dz],[x+w,y,z+dz],[x,y-.016,z+dz],
      ]);
      return paintFaces(shell(skin(sections),4),.42);
    });
    moving.push(slide(merge(bank,...ribs),'Ring extension',[0,0,1],extension));
  }
  // A faceted light and curved filaments stay inside the outermost ring.
  const core=paintFaces(shell(loft([[.922,.019,.020],[.970,.055,.055],[1.015,.018,.019]],8,[0,.005,0]),8),.95);
  const streaks=[];
  for(let k=0;k<3;k++) {
    streaks.push(line(...Array.from({length:12},(_,i)=>{
      const t=i/11;return polar(k*tau/3+t*2.5,.042+.022*Math.sin(Math.PI*t),.72+t*.26);
    })));
  }
  const kernel=slide(merge(core,fineLines(merge(...streaks))),'Core travel',[0,0,1],
    [[0,0],[.52,0],[.82,.58],[1,.61]]);
  moving.push(kernel);
  const carriage=slide(merge(...moving),'Cradle lift',[0,1,0],
    [[0,0],[.24,0],[.48,.365],[1,.365]]);
  const columns=[];
  for(const x of [-.07,.07]) {
    const rows=[-.11,.02].map(y=>[[x-.023,y,.49],[x+.023,y,.49],[x+.023,y,.61],[x-.023,y,.61]]);
    const shoe=paintFaces(shell(skin(rows),4),.34);
    const stem=paintFaces(shell(skin([rows[1],rows[1].map(([x,y,z])=>[x,y+.01,z])]),4),.72);
    columns.push(shoe,withJoint(stem,{name:'Lift pedestal',type:'slide',axis:[0,1,0],
      keys:[[0,0],[.24,0],[.48,.32],[1,.32]]},[4,5,6,7]));
  }
  const model=merge(bay.model,carriage,...columns);
  const links=rings.slice(1).flatMap((row,i)=>row.map((point,k)=>[rings[i][k],point]));
  return {model,rim,glow:[...glow,core.vertices[11]],links,shutter:bay.shutter};
}
