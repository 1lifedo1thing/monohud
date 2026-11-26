import { box, fineLines, loft, merge, plate, withJoint } from '@monohud/hologram';
import { dedupeEdges, foil, lerp, line, pair, paintFaces, shell, skin, strut, tau } from '../geometry.mjs';

const loop = points => plate(points, false);
const radial = (angle, radius, z) => [radius * Math.cos(angle), radius * Math.sin(angle), z];
const difference = (end, start) => end.map((value, i) => value - start[i]);
function nearestVertex(model, point) {
  let best=0, distance=Infinity;
  model.vertices.forEach((p,i)=>{
    const d=Math.hypot(...difference(p,point));
    if (d<distance) { best=i; distance=d; }
  });
  return best;
}

function mirrorHead() {
  const tiles = [];
  const size=.034;
  for (let q=-2;q<=2;q++) for (let r=-2;r<=2;r++) {
    if (Math.abs(q+r)>2) continue;
    const ring=Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
    const cx=Math.sqrt(3)*size*(q+r/2), cy=1.5*size*r;
    const points=Array.from({length:6},(_,i)=>{
      const a=tau*(i+.5)/6, x=cx+.945*size*Math.cos(a), y=cy+.945*size*Math.sin(a);
      return [x,y,.548+1.2*(cx*x+cy*y)-.6*(cx*cx+cy*cy)];
    });
    tiles.push(paintFaces(foil(points),ring===0?.98:ring===1?.92:.85));
  }
  const secondary=paintFaces(shell(loft([[.665,.038,.038],[.69,.027,.027]],8),8),.82);
  const stalks=[0,tau/3,2*tau/3].map(a=>strut(radial(a,.166,.549),radial(a,.032,.668),.007,.005));
  const barrel=paintFaces(shell(loft([[.455,.147,.147],[.52,.161,.161],[.546,.172,.172]],18),18),
    (_,i)=>i<36?.38:.14);
  return withJoint(merge(barrel,...tiles,secondary,...stalks),{name:'Focus carriage',type:'slide',
    axis:[0,0,1],keys:[[0,-.093],[.76,-.093],[1,0]]});
}

function solarWing(sign) {
  const folds = 5, span = .098, xRoot = .212, xStart = .248, zCenter = -.56;
  const rows = [-.74, -.615, -.49];
  // Fixed trunnions on the aft telescope rings carry the root deployment yoke.
  const mounts = [-.70, -.42].map(z => strut([sign*.196,0,z],[sign*xRoot,0,z],.013,.010,5));
  const yoke = merge(
    strut([sign*xRoot,0,-.70],[sign*xStart,0,-.67],.010,.008,4),
    strut([sign*xRoot,0,-.42],[sign*xStart,0,-.45],.010,.008,4),
    strut([sign*xRoot,0,zCenter],[sign*xStart,0,zCenter],.012,.009,5),
    line([sign*xStart,0,-.75],[sign*xStart,0,-.37]),
  );

  let chain = null;
  for (let col = folds - 1; col >= 0; col--) {
    const x0 = xStart + col * span, x1 = x0 + span;
    const frame = loop([[sign*x0,0,-.75],[sign*x1,0,-.75],[sign*x1,0,-.37],[sign*x0,0,-.37]]);
    const cells = [], busbars = [];
    rows.forEach((z0, row) => {
      const a = [sign*(x0+.006),0,z0], b = [sign*(x1-.006),0,z0];
      const c = [sign*(x1-.006),0,z0+.114], d = [sign*(x0+.006),0,z0+.114];
      cells.push(paintFaces(foil([a,b,c,d]), (col+row)%2 ? .15 : .20));
      busbars.push(line([sign*(x0+span*.5),0,z0+.004],[sign*(x0+span*.5),0,z0+.110]));
    });
    const knuckles = [-.71, -.41].map(z => strut([sign*x0,0,z-.016],[sign*x0,0,z+.016],.008,.008,6));
    const endCap = col === folds - 1 ? [strut([sign*(x1+.005),0,-.75],[sign*(x1+.005),0,-.37],.007,.007,5)] : [];
    const bay = merge(frame, ...knuckles, ...endCap, ...cells, fineLines(merge(...busbars)));
    const combined = chain ? merge(bay, chain) : bay;
    const foldedAngle = col === 0 ? sign * 136 : sign * (col % 2 ? -164 : 164);
    const start = .06 + col * .02, end = .44 + col * .02;
    chain = withJoint(combined, {
      name: 'Accordion panel ' + (col + 1),
      type: 'hinge',
      pivot: [sign*x0, 0, zCenter],
      axis: [0, 0, 1],
      keys: [[0, foldedAngle], [start, foldedAngle], [end, 0], [1, 0]],
    });
  }

  const deployed = withJoint(merge(yoke, chain), {
    name: 'Array yoke',
    type: 'hinge',
    pivot: [sign*xRoot, 0, zCenter],
    axis: [0, 0, 1],
    keys: [[0, -sign*54], [.05, -sign*54], [.42, 0], [1, 0]],
  });
  return merge(...mounts, deployed);
}

function telescope() {
  const tubeTones=[.52,.64,.70,.70,.64,.52,.38,.30,.26,.26,.30,.38];
  const tube = paintFaces(shell(loft([[-.88,.135,.135],[-.75,.198,.198],[-.50,.205,.205],[-.24,.16,.16],[-.15,.139,.139]],12),12),
    (_,i)=>i<48?tubeTones[i%12]:(i===48?.34:.12));
  const collar = loft([[-.20,.165,.165],[-.15,.164,.164]],12);
  const supports = [0, tau/3, 2*tau/3].map(a => strut(radial(a,.152,-.17),radial(a,.215,.49),.025,.013,5));
  const rings = [[.17,.44],[.24,.50],[.19,.532]].map(([radius,z]) =>
    Array.from({ length:48 }, (_,i) => radial(tau*i/48,radius,z)));
  const hub = merge(fineLines(loop(rings[0])),loop(rings[1]),fineLines(loop(rings[2])), ...rings[0].flatMap((p,i) =>
    i % 4 === 0 ? [fineLines(line(p,rings[1][i],rings[2][i]))] : []));
  const straps=[-.73,-.55,-.36].map(z=>loft([[z,.203,.203],[z+.018,.203,.203]],12));
  return { model:merge(tube,collar,...supports,solarWing(-1),solarWing(1),hub,
    fineLines(merge(...straps)),mirrorHead()), lens:collar.vertices.at(-1) };
}

/** Both revisions use this builder. Angular spacing changes only the blades and their hinge pins. */
export function buildIris(petals = 12) {
  if (!Number.isInteger(petals) || petals < 3 || petals > 24) throw new RangeError('Use 3–24 petals.');
  const { model: body, lens } = telescope();
  const parts = [body];
  // Choose an even bank cycle so every petal revision unfolds with rotational symmetry.
  const banks = petals % 3 === 0 ? 3 : petals % 2 === 0 ? 2 : 1;
  let trackedTip;
  for (let i = 0; i < petals; i++) {
    const a = tau*i/petals, half = Math.PI/petals;
    const left = radial(a-half,.24,.50), right = radial(a+half,.24,.50);
    const tip = radial(a,.85,.58);
    const heel = lerp(left,right,.5);
    const rootRadius = Math.hypot(heel[0],heel[1]), fold = 72*Math.PI/180;
    // Size each station inside its wedge at maximum fold, the narrowest projected radius.
    const station = (radius,z,width) => {
      const foldedRadius = rootRadius+(radius-rootRadius)*Math.cos(fold)-(z-.5)*Math.sin(fold);
      const tangent = width*foldedRadius*Math.tan(half);
      return [radius*Math.cos(a)-tangent*Math.sin(a),radius*Math.sin(a)+tangent*Math.cos(a),z];
    };
    const shoulders = [-1,1].map(sign => [station(.40,.516,sign*.92),station(.55,.54,sign*.90),station(.69,.566,sign*.53)]);
    const [l,r] = shoulders;
    const spine = [heel,radial(a,.40,.542),radial(a,.55,.568),radial(a,.69,.589),tip];
    const ribs = l.map((point,n) => line(point,spine[n+1],r[n]));
    const panels=[];
    for (const flank of [[left,...l,tip],[right,...r,tip]]) {
      for(let j=0;j<3;j++) panels.push(paintFaces(foil([flank[j],flank[j+1],spine[j+1],spine[j]]),.22+j*.03));
      panels.push(paintFaces(foil([flank[3],tip,spine[3]]),.32));
    }
    const blade = merge(fineLines(merge(...panels)),loop([left,...l,tip,...r.toReversed(),right]),line(...spine),fineLines(merge(...ribs)));
    const begin=.04+.18*(i%banks)/Math.max(1,banks-1);
    const joint = { name:'Petal ' + (i+1), type:'hinge', pivot:heel, axis:difference(right,left),
      keys:[[0,-72],[begin,-72],[begin+.37,-15],[begin+.56,0],[1,0]] };
    parts.push(strut(left,right,.012,.012,6), withJoint(blade,joint));
    // A second tier fans out behind the leading petals, in the gaps between them.
    const mid=a+half, pin=radial(mid,.27,.405);
    const leaf=(offset,radius,z)=>radial(mid+half*offset,radius,z);
    const L=leaf(-.48,.27,.405), R=leaf(.48,.27,.405), end=leaf(.12,.61,.34);
    const shoulderL=leaf(-.50,.47,.37), shoulderR=leaf(.47,.47,.37), crest=leaf(0,.46,.414);
    const inner=paintFaces(merge(foil([L,R,crest]),foil([L,crest,shoulderL]),foil([R,shoulderR,crest]),
      foil([shoulderL,crest,end]),foil([crest,shoulderR,end])),.15);
    parts.push(line(radial(mid,.205,.46),pin),strut(L,R,.009,.009),
      withJoint(inner,{name:'Backing vane '+(i+1),type:'hinge',axis:difference(R,L),pivot:lerp(L,R,.5),
        keys:[[0,67],[.42,67],[.88,0],[1,0]]}));
    if (i === Math.round(petals/6)) trackedTip = tip;
  }
  const model = dedupeEdges(merge(...parts));
  return { model, trace:['Petal tip',model.vertices.indexOf(trackedTip)], landmarks:[['Starshade petal',trackedTip],['Lens collar',lens]] };
}

export function iris() {
  const reference = buildIris(12), revision = buildIris(8);
  return {
    id:'IRIS', name:'Iris', role:'Solar coronagraph',
    feature:'Twelve hinged petals form a starshade. Three struts hold it clear of the telescope.',
    build:() => reference.model, landmarks:reference.landmarks,
    study:{
      title:'Starshade deployment', control:'Deployment', initial:1,
      description:'Three banks of foil petals unfurl above a second crown. Twin accordion solar wings unfold aft as a segmented mirror advances into focus.',
      stops:[[0,'Stowed'],[.28,'First light'],[.5,'Half-open'],[.78,'Crown open'],[1,'In focus']],
      views:[
        { label:'12-petal reference', angle:148, trace:reference.trace, lights:[
          { vertex:nearestVertex(reference.model,[0,0,.69]), keys:[[0,.07],[.65,.12],[.9,.48],[1,1]] },
        ] },
        { label:'8-petal revision', angle:0, elevation:90, projection:'top', trace:revision.trace, id:'IRIS-8', model:revision.model },
      ],
    },
  };
}

function cargoPod(z, latchY) {
  const top = latchY-.03, bottom = top-.19;
  const rim = (y,scale) => [[-.14,-.14],[.14,-.14],[.19,-.09],[.19,.09],[.14,.14],[-.14,.14],[-.19,.09],[-.19,-.09]]
    .map(([x,dz]) => [x*scale,y,z+dz*scale]);
  const cage = skin([rim(bottom,.88),rim(bottom+.025,1),rim(top-.027,1),rim(top,.90)]);
  const shoes = [], seams = [];
  for (const x of [-.145,.145]) for (const dz of [-.077,.077]) {
    shoes.push(box([x,top+.015,z+dz],[.022,.015,.018]));
  }
  for (const side of [-1,1]) for (const f of [-.5,0,.5]) {
    seams.push(line([f*.23,bottom+.029,z+side*.14],[f*.23,top-.031,z+side*.14]));
  }
  const pressureCells=[-.089,.089].map(x=>skin([[-.117,.038],[-.096,.070],[.081,.070],[.109,.045]].map(([dz,r]) =>
    Array.from({length:10},(_,i)=>[x+r*Math.cos(i*tau/10),top-.103+r*Math.sin(i*tau/10),z+dz]))));
  return merge(cage,...shoes,fineLines(merge(...seams)),...pressureCells.map(cell=>paintFaces(shell(cell,10),(_,i)=>i<30?.78:.56)));
}

function dockHardware() {
  const parts=[];
  for (const sign of [-1,1]) {
    const tower=(y,z)=>[sign*(.49+(y+.21)*.10),y,z];
    const railEnds=[-.62,-.43,-.21,0,.21,.43,.62];
    // Open lattice above each keel with the cargo corridor clear between them.
    for (const y of [.06,.235]) parts.push(strut(tower(y,-.62),tower(y,.62),.02,.02,5));
    for(let i=0;i<railEnds.length;i++) {
      const z=railEnds[i];
      parts.push(line(tower(.06,z),tower(.235,z)));
      if(i) parts.push(strut(tower(i%2?.06:.235,railEnds[i-1]),tower(i%2?.235:.06,z),.011,.011));
    }
    for (const z of [-.54,.51]) parts.push(strut([sign*.43,-.19,z],tower(.235,z),.033,.017,6));
    const nacelle=loft([[-.99,.092,.080],[-.93,.14,.114],[-.79,.153,.139],[-.58,.109,.104]],10,[sign*.445,-.21,0]);
    parts.push(paintFaces(shell(nacelle,10),(_,i)=>i<30?.62:(i===30?.14:.48)));
    parts.push(loft([[-1.015,.081,.070],[-.982,.085,.075]],12,[sign*.445,-.21,0]));
    const throat=[sign*.445,-.21,-1.015];
    for(let i=0;i<6;i++) parts.push(fineLines(line(throat,[throat[0]+.081*Math.cos(i*tau/6),throat[1]+.07*Math.sin(i*tau/6),-.999])));
    for (let i=0;i<4;i++) {
      const z=-.73+i*.148, root=sign*.48;
      const p=[[root,-.17,z],[root,-.17,z+.105],[sign*.705,-.04,z+.006],[sign*.67,-.055,z-.071]];
      parts.push(paintFaces(foil(p),.36),fineLines(line(lerp(p[0],p[1],.52),lerp(p[3],p[2],.52))));
    }
    // Armoured bow shoulders taper away from the cradle.
    parts.push(paintFaces(shell(loft([[.30,.105,.093],[.48,.156,.133],[.72,.14,.105],[.92,.048,.06]],6,[sign*.42,-.18,0]),6),.74));
  }
  return merge(...parts);
}

function winch(z, dropKeys) {
  const center=[0,.284,z], radius=.044;
  const along=x=>[x,center[1],z];
  const barrel=paintFaces(shell(strut(along(-.208),along(.208),radius,radius,10),10),.46);
  const helix=Array.from({length:65},(_,i)=>{
    const t=i/64, a=t*tau*7;
    return [-.196+.392*t,center[1]+(radius+.003)*Math.cos(a),z+(radius+.003)*Math.sin(a)];
  });
  const collars=[-.204,.204].map(x=>strut(along(x-.009),along(x+.009),.061,.061,8));
  return withJoint(merge(barrel,...collars,strut(along(-.255),along(.255),.016,.016),fineLines(line(...helix))),{name:'Cable drum',type:'hinge',axis:[1,0,0],pivot:center,
    keys:dropKeys.map(([t,d])=>[t,d/radius*180/Math.PI])});
}

function loadClaw(side, z, y) {
  const pivot=[side*.209,y,z];
  const section=dz=>[[.201,0],[.222,0],[.222,-.059],[.164,-.059],[.164,-.045],[.201,-.043]]
    .map(([x,dy])=>[side*x,y+dy,z+dz]);
  const jaw=skin([section(-.015),section(.015)]);
  // Leave the inside of the hook open, including its concave end profile.
  jaw.faces=Array.from({length:6},(_,i)=>[i,(i+1)%6,(i+1)%6+6,i+6]);
  return withJoint(paintFaces(jaw,.84),{name:'Load claw',type:'hinge',axis:[0,0,1],pivot,
    keys:[[0,side*58],[.30,side*58],[.36,0],[.90,0],[.95,side*58],[1,side*58]]});
}

export function gantry() {
  const home = -.38, pickup = .38, travel = pickup-home, drop = .31, beamY = .155;
  const keel = loft([[-.91,.085,.063],[-.78,.14,.105],[-.49,.14,.10],[.54,.116,.083],[.83,.089,.067],[.93,.038,.050]],6,[.42,-.22,0]);
  const arch = z => {
    const frame = skin([-.048,.048].map(depth => [
      [-.492,-.19,z+depth],[-.492,.19,z+depth],[-.31,.38,z+depth],[.31,.38,z+depth],
      [.492,.19,z+depth],[.492,-.19,z+depth],[.423,-.19,z+depth],[.423,.16,z+depth],
      [.285,.309,z+depth],[-.285,.309,z+depth],[-.423,.16,z+depth],[-.423,-.19,z+depth],
    ]));
    frame.faces = Array.from({length:12},(_,i)=>[i,(i+1)%12,(i+1)%12+12,i+12]);
    return paintFaces(frame,(_,i)=>i===2?.82:i>=7&&i<=9?.32:.58);
  };
  const rails = pair(strut([.26,.335,-.62],[.26,.335,.62],.027,.027));
  const cabin = paintFaces(shell(loft([[-.77,.08,.07],[-.68,.105,.10],[-.41,.12,.103],[-.31,.077,.070]],6,[-.42,.001,0]),6),
    (_,i)=>i>=12&&i<15?.18:.68);
  const braces = [-.42,-.14,.14].map(z => line([.51,-.18,z],[.50,-.263,z+.20]));
  const dropKeys=[[0,0],[.20,0],[.30,drop],[.36,drop],[.52,0],[.76,0],[.90,drop],[.95,drop],[1,0]];
  const trolley = pair(box([.259,.303,home],[.038,.031,.131]));
  const drums=[-.075,.075].map(dz=>winch(home+dz,dropKeys));
  const beam = box([0,beamY,home],[.218,.032,.108]);
  const cables = [];
  for (const x of [-.18,.18]) for (const dz of [-.076,.076]) {
    cables.push(line([x,.245,home+dz],[x,beamY+.032,home+dz]));
  }
  const rope = fineLines(merge(...cables));
  // The upper ends stay on the trolley. Only the lower rope ends follow the spreader.
  const gripper=merge(beam,...[-1,1].flatMap(side=>[-.077,.077].map(dz=>loadClaw(side,home+dz,beamY-.020))));
  const rig = merge(gripper,rope);
  const lifted = [...gripper.vertices.keys(), ...cables.map((_,i) => gripper.vertices.length+2*i+1)];
  const hoist = withJoint(rig,{name:'Spreader',type:'slide',axis:[0,-1,0],keys:dropKeys},lifted);
  const carriage = withJoint(merge(trolley,...drums,hoist),{name:'Trolley',type:'slide',axis:[0,0,1],
    keys:[[0,0],[.20,travel],[.52,travel],[.76,0],[1,0]]});
  const latchY = beamY-.032-drop;
  const pod = cargoPod(pickup,latchY);
  const load = withJoint(withJoint(pod,{name:'Cargo lift',type:'slide',axis:[0,1,0],
    keys:[[0,0],[.36,0],[.52,drop],[.76,drop],[.90,0],[1,0]]}),
    {name:'Cargo transfer',type:'slide',axis:[0,0,-1],keys:[[0,0],[.52,0],[.76,travel],[1,travel]]});
  const cradles = [home,pickup].map(z => {
    const y = latchY-.22;
    const ledge = box([.245,y-.019,z],[.137,.019,.105]);
    return pair(merge(ledge,strut([.409,-.25,z],[.29,y-.018,z],.032,.022)));
  });
  const keelTones=[.64,.76,.64,.42,.32,.42];
  const shadedKeel = paintFaces(shell(keel,6),(_,i)=>i<30?keelTones[i%6]:.48);
  const model = dedupeEdges(merge(pair(shadedKeel),arch(.53),arch(-.56),rails,cabin,dockHardware(),
    fineLines(pair(merge(...braces))),...cradles,carriage,load));
  return {
    id:'GANTRY', name:'Gantry', role:'Orbital cargo barge',
    feature:'Four cables suspend a lifting beam from the trolley. A cargo pod rests between the twin keels.',
    build:() => model, landmarks:[['Hoist trolley',trolley.vertices[7]],['Lifting beam',beam.vertices[0]]],
    study:{
      title:'Cargo transfer', control:'Transfer cycle', initial:0,
      description:'Twin drums pay out four cables. The claws lock around a pressure pod and carry it through the truss bay.',
      stops:[[0,'Parked'],[.36,'Latched'],[.52,'Lifted'],[.76,'Transferred'],[1,'Released']],
      views:[
        { label:'Transfer bay', angle:128, trace:['Spreader',model.vertices.indexOf(beam.vertices[7])],
          lights:[-1,1].map(sign=>({vertex:nearestVertex(model,[sign*.445,-.21,-1.015]),tail:[0,0,-.31],
            keys:[[0,.3],[.12,.65],[.2,.2],[.52,.2],[.57,1],[.72,.9],[.76,.3],[1,.18]]})) },
        { label:'Broadside', angle:90, trace:['Cargo pod',model.vertices.indexOf(pod.vertices[19])] },
      ],
    },
  };
}
