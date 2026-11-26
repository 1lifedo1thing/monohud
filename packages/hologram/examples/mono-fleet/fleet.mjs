import { shrike, spectre, vector } from './fighters.mjs';
import { citadel } from './citadel.mjs';
import { iris } from './mechanisms.mjs';
import { box, fineLines, loft, merge, plate } from '@monohud/hologram';
import { dedupeEdges, lerp, line, pair, rotateY, samples, skin, strut, tau, transform } from '../geometry.mjs';

const loop = points => plate(points, false);
const turn = (part, angle) => transform(part, p => rotateY(p, angle));
const outline = (count, fn) => Array.from({ length: count }, (_, i) => fn(tau * i / count));
const upright = part => transform(part, ([x,y,z]) => [x,z,-y]);

function vessel(id, name, role, feature, parts, landmarks) {
  return { id, name, role, feature, landmarks, build: () => dedupeEdges(merge(...parts)) };
}

// Deep, swept inner wing transitioning into a thin, upswept outer panel.
function manta() {
  const stations = [
    [0,.98,-.77,.16,.01], [.21,.78,-.88,.145,.015], [.42,.32,-.67,.074,.015],
    [.65,-.02,-.55,.04,.047], [.95,-.39,-.57,.019,.16], [1.02,-.51,-.56,.011,.22],
  ];
  const section = ([x, nose, tail, thickness, rise]) => [
    [x,rise,nose], [x,rise+thickness,nose*.57+tail*.43], [x,rise+.018,tail],
    [x,rise-thickness*.55,nose*.40+tail*.60],
  ];
  const foil = skin(stations.map(section));
  // The centre plane is shared by both half wings. Keep the top and bottom ridges once.
  const half = { ...foil, edges:foil.edges.filter(([a,b]) => a>=4 || b>=4) };
  const canopy = loft([[-.10,.115,.065,.14],[.14,.15,.088,.15],[.42,.10,.062,.12],[.58,.027,.021,.073]],8);
  const scoop = skin([
    [[.19,.139,.28],[.36,.102,.20],[.35,.045,.16],[.19,.077,.21]],
    [[.21,.125,-.11],[.36,.087,-.20],[.33,.033,-.21],[.20,.055,-.14]],
  ]);
  const exhaust = loft([[-.91,.070,.034],[-.84,.100,.051],[-.42,.093,.057]],8,[.20,.017,0]);
  const vane = loop([[.47,.068,-.46],[.83,.131,-.49],[.88,.150,-.53],[.57,.063,-.54]]);
  const louvers = [.02,.26,.50,.74].map(t => line(
    lerp(scoop.vertices[0],scoop.vertices[4],t), lerp(scoop.vertices[1],scoop.vertices[5],t)));
  const intake = merge(scoop, fineLines(merge(...louvers)));
  const probe = strut([0,.002,.89],[0,.007,1.09],.023,.011,6);
  return vessel('MANTA','Manta','Atmospheric sampler','A probe extends beyond the nose. Twin intakes sit at the roots of the upswept wings.',[
    pair(half), loop(section(stations[0])), canopy, pair(intake), pair(exhaust), fineLines(pair(vane)), probe,
  ],[['Wing root intake',scoop.vertices[1]],['Sampling probe',probe.vertices.at(-1)]]);
}

// Three longitudinal rails put the interferometer's tip mirror on a clear optical axis.
function needle() {
  const truss = z => [[-.085,-.070,z],[.085,-.070,z],[0,.087,z]];
  const body = loft([[-.97,.10,.10],[-.80,.22,.19],[-.49,.23,.20],[-.30,.145,.128]],8);
  const nozzle = loft([[-1.05,.076,.076],[-.97,.096,.096],[-.92,.062,.062]],10);
  const lattice = skin([-.37,-.12,.14,.40,.66,.92].map(truss));
  const braces=[];
  for(const [i,z] of [-.37,-.12,.14,.40,.66].entries()){
    const end=[-.12,.14,.40,.66,.92][i];
    for(let side=0;side<3;side++) braces.push(line(truss(z)[side],truss(end)[(side+(i%2?2:1))%3]));
  }
  const mirror=loft([[.90,.09,.089],[.95,.146,.14],[.98,.116,.11]],10);
  const dish=loop(outline(10,a=>[.095*Math.cos(a),.092*Math.sin(a),.935]));
  const secondary=loop(outline(8,a=>[.026*Math.cos(a),.026*Math.sin(a),1.03]));
  const spider=[0,tau/3,2*tau/3].map(a=>line(
    [.116*Math.cos(a+Math.PI/2),.110*Math.sin(a+Math.PI/2),.98],
    [.026*Math.cos(a+Math.PI/2),.026*Math.sin(a+Math.PI/2),1.03],
  ));
  // Three laser metrology paths align the tip mirror with the aft combiner bay.
  const metrology=[0,tau/3,2*tau/3].map(a=>line(
    [.022*Math.cos(a),.022*Math.sin(a),.935],
    [.028*Math.cos(a),.028*Math.sin(a),-.32],
  ));
  const shoe=loft([[-.365,.18,.15],[-.325,.155,.133]],8);
  // The three fins splay from the aft bus and leave the precision boom in free space.
  const panel=skin([
    [[.12,.04,-.49],[.13,.04,-.79],[.14,-.003,-.81],[.12,-.006,-.50]],
    [[.48,.22,-.59],[.53,.23,-.91],[.52,.19,-.92],[.48,.18,-.61]],
  ]);
  const cheeks=[];
  for(const angle of [0,2.0944,4.1888]){
    const roll = p => transform(p, ([x,y,z]) => [x*Math.cos(angle)-y*Math.sin(angle),y*Math.cos(angle)+x*Math.sin(angle),z]);
    const cells=[.24,.48,.72,.88].map(t=>line(lerp(panel.vertices[0],panel.vertices[4],t),lerp(panel.vertices[1],panel.vertices[5],t)));
    const stringer=line(lerp(panel.vertices[0],panel.vertices[1],.5),lerp(panel.vertices[4],panel.vertices[5],.5));
    const rcs=strut([.21,0,-.86],[.245,0,-.86],.016,.011,4);
    cheeks.push(roll(merge(panel,rcs,fineLines(merge(...cells,stringer)))));
  }
  const detector=box([0,.182,-.56],[.071,.042,.09]);
  const louvers=[-.62,-.58,-.54,-.50].map(z=>line([-.054,.225,z],[.054,.225,z]));
  return vessel('NEEDLE','Needle','Long-baseline surveyor','A triangular truss holds the return mirror in line with the detector in the aft bay.',[
    body,nozzle,shoe,lattice,mirror,secondary,...spider,detector,...cheeks,
    fineLines(merge(...braces,dish,...metrology,...louvers)),
  ],[['Mirror mount',mirror.vertices[16]],['Detector bay',detector.vertices[7]]]);
}

// A blunt return vehicle. Replace alternate longitudes with fine thermal-tile joints.
function bell() {
  const sections=[[-.31,.63,.63],[-.24,.62,.62],[-.09,.55,.55],[.14,.39,.39],[.33,.24,.24],[.38,.17,.17]];
  const shell=upright(loft(sections,16));
  shell.detailEdges=[];
  shell.edges.forEach(([a,b],i)=>{
    const ring=Math.floor(a/16);
    if((Math.floor(b/16)!==ring && a%2) || (Math.floor(b/16)===ring && ring===2)) shell.detailEdges.push(i);
  });
  const shield=upright(loft([[-.40,.43,.43],[-.366,.59,.59],[-.315,.65,.65],[-.282,.63,.63]],20));
  const docking=upright(loft([[.375,.14,.14],[.413,.18,.18],[.447,.16,.16]],12));
  const windows=[];
  // Recessed trapezoidal windows hug three exposed faces of the tapered upper cabin.
  const glass=loop([[-.115,.13,.377],[.115,.13,.377],[.079,.267,.278],[-.079,.267,.278]]);
  const glazing=loop(glass.vertices.map(([x,y,z])=>[x*.78,.20+(y-.20)*.77,z+.004]));
  for(const angle of [0, tau/3,2*tau/3]) windows.push(turn(merge(glass,fineLines(glazing)),angle));
  const skid = skin([
    [[-.038,-.125,.52],[.038,-.125,.52],[.032,-.19,.50],[-.032,-.19,.50]],
    [[-.043,-.437,.724],[.043,-.437,.724],[.040,-.451,.67],[-.040,-.451,.67]],
  ]);
  const foot=box([0,-.465,.717],[.095,.018,.087]);
  const stays=fineLines(merge(strut([-.095,-.25,.54],[0,-.39,.67],.018),strut([.095,-.25,.54],[0,-.39,.67],.018)));
  const legs=[0,tau/3,2*tau/3].map(a=>turn(merge(skid,foot,stays),a));
  const hatch=loop([[-.092,.20,.325],[.092,.20,.325],[.076,.293,.255],[-.076,.293,.255]]);
  return vessel('BELL','Bell','Crew return capsule','Three splayed legs cradle a broad heat shield. A docking port crowns the bell-shaped cabin.',[
    shell,shield,docking,...windows,...legs,turn(hatch,Math.PI),
  ],[['Docking port',docking.vertices[30]],['Heat shield rim',shield.vertices[48]]]);
}

// Five separate heat exchangers swing from individual hinges on a common manifold.
function comb() {
  const bus=loft([[-.92,.118,.101],[-.80,.21,.15],[-.31,.21,.17],[.30,.142,.128],[.72,.13,.11],[.91,.061,.060]],8,[-.29,-.02,0]);
  const manifold=strut([-.14,.105,-.73],[-.14,.105,.72],.042,.039,8);
  const panels=[], hinges=[];
  for(let i=0;i<5;i++){
    const z=-.62+i*.29, reach=[.57,.80,.95,.89,.71][i], lift=[-.16,-.24,-.31,-.30,-.22][i];
    const sweep=(i-2)*.093;
    const a=[-.085,.106,z-.064], b=[-.085,.106,z+.066], c=[reach,lift,z+sweep+.102], d=[reach-.06,lift-.014,z+sweep-.102];
    const sheet=skin([[a,b,c,d],[a,b,c,d].map(([x,y,z])=>[x,y-.016,z])]);
    // One perimeter is load bearing. The return face, transverse bonds and paired pipes are quieter.
    sheet.detailEdges=sheet.edges.flatMap(([a,b],n)=>a>=4&&b>=4?[n]:[]);
    const tracks=[.22,.44,.66,.87].map(t=>line(lerp(a,d,t),lerp(b,c,t)));
    const feed=line(lerp(a,b,.27),lerp(d,c,.27),lerp(d,c,.70),lerp(a,b,.70));
    panels.push(merge(sheet,fineLines(merge(...tracks,feed))));
    hinges.push(strut([-.16,.105,z],[.023,.112,z+.009],.043,.033,8));
  }
  const tank=loft([[-.66,.041,.048],[-.57,.112,.105],[.14,.112,.105],[.25,.058,.051]],10,[-.56,-.036,0]);
  const straps=[-.40,.02].map(z=>box([-.46,-.04,z],[.106,.042,.048]));
  const pipe=line([-.56,.053,.17],[-.56,.14,.18],[-.29,.14,.31],[-.14,.105,.31]);
  return vessel('COMB','Comb','Orbital heat exchanger','Five radiators fan out from one side. Coolant returns through their hinges to a shared manifold.',[
    bus,manifold,tank,...straps,...panels,...hinges,fineLines(pipe),
  ],[['Radiator tip',panels[2].vertices[2]],['Manifold hinge',hinges[1].vertices[3]]]);
}

// Two pressurised drums counterbalance one another about a central docking hub.
function yoke() {
  const drum=loft([[-.47,.106,.11],[-.41,.19,.201],[-.30,.214,.227],[.20,.214,.227],[.34,.185,.195],[.43,.11,.10]],10,[.74,.026,0]);
  const skirt=loft([[-.38,.204,.215],[-.35,.205,.216]],10,[.74,.026,0]);
  const bumper=loft([[.26,.222,.235],[.29,.222,.235]],10,[.74,.026,0]);
  const windows=[], capRibs=[];
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    const at=(theta,z)=>[.74+.215*Math.cos(theta),.026+.228*Math.sin(theta),z];
    windows.push(loop([at(a-.15,-.18),at(a+.15,-.18),at(a+.15,.13),at(a-.15,.13)]));
    capRibs.push(line([.74+.10*Math.cos(a),.026+.10*Math.sin(a),.43],[.74+.19*Math.cos(a),.026+.19*Math.sin(a),.34]));
  }
  const hub=loft([[-.32,.102,.11],[-.18,.167,.16],[.19,.156,.145],[.32,.124,.12],[.365,.135,.135]],10);
  const dockingCollar=loft([[.365,.11,.11],[.415,.122,.122],[.43,.098,.098]],10);
  const petals=[0,1,2,3].map(i=>{
    const a=tau*(i+.5)/4;
    const p=(r,da,z)=>[r*Math.cos(a+da),r*Math.sin(a+da),z];
    return loop([p(.11,-.18,.42),p(.11,.18,.42),p(.142,.12,.455),p(.142,-.12,.455)]);
  });
  const tunnel=strut([.14,0,0],[.54,0,0],.052,.056,8);
  const chords=[];
  for(const z of [-.10,.10]){
    chords.push(strut([.09,.072,z],[.57,.10,z],.025,.036,4),strut([.09,-.078,z],[.57,-.10,z],.022,.034,4));
    for(const x of [.16,.32,.48]) chords.push(fineLines(line([x,-.08,z],[x+.085,.086,z],[x+.16,-.09,z])));
  }
  for(const x of [.22,.38]) {
    chords.push(fineLines(loop([[x,.084,-.10],[x,.084,.10],[x,-.086,.10],[x,-.086,-.10]])));
  }
  const bearing=strut([.49,0,0],[.57,0,0],.125,.127,10);
  const antenna=strut([0,.135,-.04],[0,.31,-.09],.017,.011,5);
  const receiver=box([0,.315,-.09],[.102,.018,.025]);
  const aftRing=loop(outline(10,a=>[.135*Math.cos(a),.135*Math.sin(a),-.34]));
  return vessel('YOKE','Yoke','Rotating habitat','Two pressure drums balance on truss arms. The docking port sits on the common spin axis.',[
    pair(drum),pair(skirt),pair(bumper),fineLines(pair(merge(...windows,...capRibs))),
    hub,dockingCollar,...petals,fineLines(aftRing),pair(tunnel),pair(merge(...chords)),pair(bearing),antenna,receiver,
  ],[['Habitat end cap',drum.vertices[56]],['Hub bearing',bearing.vertices[6]]]);
}

// A rounded rectangular mouth narrows into a sealed collector, leaving a clear open intake.
function creel() {
  const corners=[[.74,.13],[.53,.39],[-.53,.39],[-.74,.13],[-.74,-.10],[-.48,-.28],[.48,-.28],[.74,-.10]];
  const band=(scale,z,lift=0)=>corners.map(([x,y])=>[x*scale,y*scale+lift,z]);
  const mouth=band(1,.69), lip=band(.975,.625), throat=band(.25,-.45,-.03);
  const hoops=[.34,.68].map(u=>loop(lip.map((p,i)=>lerp(p,throat[i],u))));
  const parts=[skin([mouth,lip]),loop(throat),...hoops];
  for(let i=0;i<8;i++) {
    const j=(i+1)%8;
    parts.push(strut(lip[i],throat[i],.013,.009,4));
    const point=(u,v)=>lerp(lerp(lip[i],lip[j],v),lerp(throat[i],throat[j],v),u);
    const sieve=[];
    for(const u of [.20,.47,.76]) sieve.push(line(point(u,0),point(u,.5),point(u,1)));
    for(const v of [.27,.73]) sieve.push(line(point(0,v),point(1,v)));
    parts.push(fineLines(merge(...sieve)));
  }
  const hopper=loft([[-.88,.13,.12],[-.77,.22,.18],[-.52,.21,.17],[-.39,.135,.105]],8,[0,-.035,0]);
  const thruster=loft([[-.99,.092,.088],[-.93,.068,.065],[-.88,.092,.088]],10,[0,-.035,0]);
  const thrusterVanes=[0,1,2,3].map(k=>{
    const a=tau*k/4;
    return fineLines(line([0,-.035,-.92],[.086*Math.cos(a),-.035+.082*Math.sin(a),-.985]));
  });
  const can=loft([[-.94,.045,.05],[-.87,.098,.102],[-.61,.096,.102],[-.55,.062,.060]],8,[.27,-.04,0]);
  const canBands=[-.82,-.66].map(z=>loft([[z,.102,.106],[z+.016,.102,.106]],8,[.27,-.04,0]));
  const elbow=strut([.12,-.037,-.68],[.26,-.034,-.66],.032,.037,6);
  const feedLine=fineLines(line([.11,.045,-.56],[.21,.068,-.56],[.263,.059,-.61]));
  const latch=box([.263,.059,-.65],[.048,.025,.06]);
  return vessel('CREEL','Creel','Cosmic dust collector','An eight-sided mesh intake tapers to an aft hopper that feeds two removable sample canisters.',[
    ...parts,hopper,thruster,...thrusterVanes,pair(can),fineLines(pair(merge(...canBands))),pair(elbow),pair(feedLine),pair(latch),
  ],[['Intake rim',mouth[1]],['Canister latch',latch.vertices[7]]]);
}

// Earlier atlas builders remain available for custom lineups.
export { manta, comb, bell };
export const fleet = [shrike(), spectre(), vector(), citadel(), iris(), needle(), yoke(), creel()];
