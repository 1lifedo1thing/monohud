import { box, fineLines, loft, merge, plate } from '@monohud/hologram';

import { tau, line, transform, pair, lerp, samples, rotateY, skin, strut } from '../geometry.mjs';

function courier() {
  const spine = loft([[-0.84,.16,.085],[-.54,.23,.12],[-.08,.18,.11],[.52,.096,.077],[1.04,.012,.015]], 6);
  // The leading and trailing edges have different sweep. The wing tip turns upward.
  const foil = skin([
    [[.10,.055,.58],[.10,.085,-.40],[.10,.015,-.78],[.10,-.052,-.37]],
    [[.45,.018,.02],[.45,.040,-.44],[.45,-.010,-.62],[.45,-.048,-.39]],
    [[.91,.12,-.49],[.95,.15,-.59],[.94,.12,-.68],[.91,.09,-.58]],
  ]);
  const canopy = loft([[-.26,.08,.035,.10],[.02,.10,.062,.12],[.36,.035,.024,.091]],6);
  const exhaust = loft([[-.98,.085,.071],[-.86,.12,.09],[-.44,.095,.067]],6,[.19,0,0]);
  const tail = skin([
    [[.23,.045,-.38],[.28,.045,-.60],[.29,.035,-.80],[.23,.035,-.73]],
    [[.37,.31,-.73],[.40,.32,-.79],[.39,.28,-.87],[.36,.27,-.83]],
  ]);
  const inlet = skin([
    [[.16,.055,.15],[.275,.015,.078],[.26,-.052,.06],[.16,-.030,.11]],
    [[.17,.074,-.16],[.34,.018,-.26],[.30,-.068,-.25],[.17,-.047,-.18]],
    [[.16,.064,-.48],[.26,.044,-.55],[.25,-.047,-.56],[.16,-.050,-.48]],
  ]);
  const vents = [-.19,-.26,-.33].map((z,i) =>
    line([.194,.058,z],[.259,.047-i*.002,z-.039],[.299-i*.013,.027,z-.041]));
  const controlSurface = plate([[.32,.047,-.47],[.80,.101,-.57],[.83,.093,-.61],[.42,.010,-.576]],false);
  const canopyBow = line([-.081,.128,.08],[-.046,.165,.083],[.046,.165,.083],[.081,.128,.08]);
  const exhaustThroat = loft([[-.985,.057,.047],[-.94,.040,.034]],8,[.19,0,0]);
  const turbojet = merge(exhaust, exhaustThroat, fineLines(plate([[.252,.085,-.54],[.374,.290,-.78],[.375,.266,-.81]],false)));
  return transform(merge(spine, pair(foil), canopy, pair(tail), pair(inlet), pair(turbojet),
    fineLines(merge(pair(controlSurface),pair(merge(...vents)),canopyBow))), point => point.map(v => v*.97));
}

function tanker() {
  const parts = [box([0,-.16,-.01],[.075,.066,.85])];
  for (const z of [-.55,0,.55]) {
    const radius = .266;
    const sections = [-78,-56,-29,0,29,56,78].map(deg => {
      const a = deg * Math.PI / 180;
      return [z + radius*Math.sin(a), radius*Math.cos(a), radius*Math.cos(a)];
    });
    const sides = 14;
    const tank = loft(sections,sides,[0,.025,0]);
    tank.detailEdges = [];
    tank.edges.forEach(([a,b],index) => {
      const band = Math.floor(a/sides);
      const latitude = band === Math.floor(b/sides);
      if (latitude ? ![0,3,6].includes(band) : a % sides % 2 === 1) tank.detailEdges.push(index);
    });
    parts.push(tank);
    // A top valve connects each tank to a common vapor header. Saddles carry the load below.
    parts.push(strut([0,.266,z],[0,.343,z],.052,.040,6),
      strut([0,.34,z],[.126,.34,z],.023),
      fineLines(pair(line([.255,.018,z-.055],[.235,-.11,z-.055],[.16,-.22,z-.055],
        [.16,-.22,z+.055],[.235,-.11,z+.055],[.255,.018,z+.055]))));
  }
  parts.push(strut([.126,.34,-.62],[.126,.34,.70],.023),
    strut([.126,.34,.70],[.095,.10,.85],.023));
  // Side loading station with an outward-facing connector and a protected service platform.
  parts.push(box([-.30,-.09,-.015],[.093,.034,.25]),
    strut([-.17,-.035,0],[-.402,-.035,0],.050,.052,8),
    strut([-.39,-.035,0],[-.43,-.035,0],.086,.086,10));
  const rail = line([-.38,-.06,-.24],[-.38,.071,-.24],[-.38,.071,-.085]);
  parts.push(fineLines(merge(rail,transform(rail,([x,y,z])=>[x,y,-z]),
    line([-.29,-.052,-.22],[-.29,-.052,.22]))));
  // Continuous transfer pipes run outside the spherical tanks.
  parts.push(pair(strut([.23,-.108,-.78],[.23,-.108,.81],.025)));
  parts.push(box([0,-.105,.82],[.24,.046,.056]), box([0,-.105,-.78],[.24,.046,.056]));
  parts.push(loft([[.79,.12,.074],[.89,.19,.12],[1.0,.13,.10]],6,[0,.04,0]));
  parts.push(loft([[-1.02,.148,.12],[-.94,.176,.14],[-.81,.11,.09]],8));
  return merge(...parts);
}

function sailer() {
  const parts = [];
  const hub = [0,-.11,0], head = [0,.43,0];
  for (let i = 0; i < 4; i++) {
    const turn = point => rotateY(point, i * Math.PI / 2);
    // The membrane is cut into gores. The perimeter bows between corner fittings;
    // the inner seams all lie on the same tensioned surface.
    const clews = [[.99,.13,.12],[.68,.19,.75],[.12,.13,.99]];
    function sheet(u, v) {
      const half = v < .5 ? 0 : 1;
      const s = 2 * v - half;
      const rim = lerp(clews[half],clews[half+1],s);
      const scallop = Math.sin(s*Math.PI);
      const point = lerp([.095,-.12,.095],rim,u);
      point[1] -= .118 * Math.sin(u*Math.PI) + .115 * u * scallop;
      return point;
    }
    const radial = v => line(...samples(6,u=>sheet(u,v)));
    const hem = u => line(...samples(12,v=>sheet(u,v)));
    const cloth = merge(radial(0),radial(.5),radial(1),hem(1),
      fineLines(merge(radial(.20),radial(.35),radial(.67),radial(.84),hem(.55),hem(.83))));
    const tip = [1.02,.11,.025];
    const spar = strut(hub,tip,.026,.012);
    const stays = merge(line(head,tip),line(tip,clews[0]),line(tip,[.99,.13,-.12]),
      line(hub,sheet(0,0)),fineLines(line([0,.23,0],[.59,.02,.015])));
    parts.push(transform(merge(cloth,spar,stays),turn));
  }
  parts.push(strut([0,-.29,0],head,.032,.012,6),
    loft([[-.34,.07,.068],[-.18,.14,.12],[.10,.13,.11],[.28,.07,.065]],6,[0,-.22,0]),
    pair(strut([.10,-.23,-.13],[.10,-.23,.12],.063,.063,8)));
  return merge(...parts);
}

function liner() {
  const parts = [];
  // The habitat ring turns about X. Its two rails frame a large open wheel in side view.
  const rim = (angle, x, inset = 0) => [x,.035+(.49-inset)*Math.sin(angle),(.78-inset)*Math.cos(angle)];
  const count = 24;
  for (const x of [-.105,.105]) {
    for (const inset of [0,.078]) {
      parts.push(plate(Array.from({length:count},(_,i)=>rim(tau*i/count,x,inset)),false));
    }
  }
  for (let i=0;i<count;i+=2) {
    const a = tau*i/count;
    parts.push(line(rim(a,-.105),rim(a,.105)),line(rim(a,.105),rim(a,.105,.078)));
  }
  // The passenger bays sit on the outer deck. Their end walls stand proud of the
  // continuous pressure ring, leaving visible gaps between neighboring modules.
  for (let i=0; i<8; i++) {
    const center = tau*(i+.5)/8;
    const bayEnd = a => [rim(a,-.118,.025),rim(a,-.135,-.025),
      rim(a,-.070,-.055),rim(a,.083,-.055),rim(a,.132,-.024),rim(a,.112,.025)];
    const bay = skin([bayEnd(center-.21),bayEnd(center+.21)]);
    parts.push(bay);
    for (const x of [-.136,.133]) {
      const window = (a, depth) => rim(a,x,depth);
      const strip = plate([window(center-.15,-.015),window(center+.15,-.015),
        window(center+.135,.012),window(center-.135,.012)],false);
      parts.push(fineLines(merge(strip,line(window(center,-.015),window(center,.012)))));
    }
  }
  for (let i=0; i<5; i++) {
    const a = tau*(i+.22)/5;
    parts.push(strut([.03,.035,0],rim(a,.03,.078),.045,.025));
  }
  parts.push(strut([-.31,.035,0],[.31,.035,0],.112,.112,8));
  parts.push(strut([-.31,.035,0],[-.407,.035,0],.10,.128,10),
    strut([-.407,.035,0],[-.44,.035,0],.14,.14,10),
    fineLines(strut([-.442,.035,0],[-.405,.035,0],.088,.079,10)));
  // An external promenade carries the bridge and engines outside the rotating envelope.
  parts.push(box([.255,.035,-.02],[.057,.062,.67]),
    loft([[.59,.10,.09],[.77,.145,.11],[.95,.066,.075]],6,[.255,.035,0]),
    loft([[-.91,.116,.098],[-.77,.14,.12],[-.61,.09,.078]],8,[.255,.035,0]));
  return merge(...parts);
}

function salvager() {
  const body = loft([[-.94,.23,.12],[-.72,.34,.18],[-.33,.30,.16],[-.12,.24,.11]],6);
  const cab = loft([[-.68,.10,.069],[-.57,.15,.12],[-.38,.135,.11],[-.31,.085,.055]],6,[.095,.19,0]);
  function arm(a,b,c) {
    const pin = (center,radius) => strut([center[0],center[1]-.080,center[2]],
      [center[0],center[1]+.080,center[2]],radius,radius,10);
    const lug = (p,y) => [p[0],p[1]+y,p[2]];
    const heel = lug(lerp(a,b,.43),.071);
    const lever = lug(lerp(b,c,.29),.069);
    const gland = lerp(heel,lever,.59);
    return merge(strut(a,b,.103,.073),strut(b,c,.076,.052),pin(b,.112),pin(c,.068),
      strut(heel,gland,.039,.039,6),strut(gland,lever,.019,.019,6),
      fineLines(merge(line(lug(a,.062),lug(b,.12),lug(lerp(b,c,.48),.077),lug(c,.061)),
        line(lug(heel,.016),lug(gland,.016)))));
  }
  const leftWrist = [-.54,.065,.52], rightWrist = [.47,-.055,.48];
  const left = arm([-.22,.02,-.33],[-.60,.04,-.047],leftWrist);
  const right = arm([.22,-.015,-.33],[.59,-.09,.01],rightWrist);
  // One wrist has a hooked thumb and an opposing jaw; the other carries a flat clamp.
  const jaws = merge(
    strut(leftWrist,[-.66,.065,.80],.049,.033),strut([-.66,.065,.80],[-.48,.065,.96],.034,.012),
    strut(leftWrist,[-.38,.066,.70],.041,.030),strut([-.38,.066,.70],[-.405,.066,.86],.030,.012));
  const clampBed = loft([[.64,.095,.046],[.70,.154,.065],[.77,.145,.049]],6,[.32,-.043,0]);
  function clampJaw(side) {
    const tip = loft([[.72,.038,.056],[.785,.052,.065],[.89,.041,.058],[.926,.028,.039]],4);
    return transform(tip,([x,y,z])=>[.32+side*(.113+x),y-.043,z]);
  }
  const clamp = merge(strut(rightWrist,[.33,-.047,.68],.065,.07),clampBed,clampJaw(-1),clampJaw(1),
    fineLines(strut([.166,-.043,.74],[.475,-.043,.74],.023,.023,8)));
  const thruster = loft([[-1.03,.093,.082],[-.92,.12,.102],[-.74,.09,.073]],8,[.21,-.01,0]);
  const drum = strut([-.245,.14,-.72],[-.04,.14,-.72],.074,.074,10);
  const cheeks = [-.25,-.04].map(x=>strut([x-.014,.14,-.72],[x+.014,.14,-.72],.11,.11,10));
  const winchLine = line([-.17,.20,-.72],[-.22,.17,-.43],[-.20,.099,-.15]);
  const cabGlazing = plate([[-.013,.247,-.383],[.184,.247,-.383],[.157,.218,-.332],[.021,.218,-.332]],false);
  return merge(body,cab,left,right,jaws,clamp,pair(thruster),drum,...cheeks,
    fineLines(merge(winchLine,cabGlazing)));
}

function relay() {
  // A tilted paraboloid opens toward the feed, with the stays rooted on its outer rim.
  const axisY = .72, axisZ = Math.sqrt(1 - axisY ** 2);
  const dishPoint = (r, a, depth=.19*(r/.64)**2) => {
    const vertical = r*Math.sin(a);
    return [r*Math.cos(a), .052 + axisY*depth + axisZ*vertical, .16 + axisZ*depth - axisY*vertical];
  };
  const parts = [];
  const hoop = (radius, depthOffset = 0) => plate(Array.from({length:36},(_,i)=>
    dishPoint(radius,tau*i/36,.19*(radius/.64)**2+depthOffset)),false);
  for (const r of [.27,.48,.64]) {
    parts.push(r === .64 ? hoop(r) : fineLines(hoop(r)));
  }
  parts.push(hoop(.62,-.046));
  for (let i=0;i<9;i++) {
    const a = tau*i/9;
    const back = dishPoint(.31,a,-.040);
    parts.push(line(dishPoint(0,a),dishPoint(.27,a),dishPoint(.48,a),dishPoint(.64,a)),
      line(dishPoint(0,a,-.090),back,dishPoint(.62,a,.132)),
      fineLines(line(dishPoint(.27,a),back,dishPoint(.48,a))));
  }
  const feed = dishPoint(0,0,.45);
  for (let i=0;i<3;i++) parts.push(line(dishPoint(.64,tau*i/3),feed));
  parts.push(strut(feed,dishPoint(0,0,.52),.044,.031,6),
    strut([0,-.11,-.28],dishPoint(0,0),.11,.073),
    box([0,-.13,-.46],[.155,.128,.23]),
    loft([[-.91,.11,.10],[-.74,.16,.14],[-.61,.09,.08]],6,[0,-.13,0]));
  parts.push(strut(dishPoint(0,0,.51),dishPoint(0,0,.59),.030,.071,8));
  const leaves = [];
  for (const x of [.36,.65]) {
    leaves.push(box([x,-.096,-.54],[.132,.016,.157]));
    for (const dx of [-.067,0,.067]) leaves.push(fineLines(line([x+dx,-.079,-.685],[x+dx,-.079,-.395])));
    leaves.push(fineLines(line([x-.123,-.079,-.54],[x+.123,-.079,-.54])));
  }
  const panel = merge(...leaves,strut([.13,-.096,-.54],[.24,-.096,-.54],.028),
    strut([.485,-.096,-.54],[.528,-.096,-.54],.039,.039,6));
  parts.push(pair(panel));
  return merge(...parts);
}

function lander() {
  // A vertical pressure shell above a separate descent stage and four splayed footpads.
  const vertical = (sections,sides) => transform(loft(sections,sides),([x,y,z])=>[x,z,-y]);
  const parts = [
    vertical([[-.20,.31,.30],[-.12,.43,.41],[.04,.42,.40],[.16,.31,.30]],8),
    vertical([[.12,.30,.27],[.30,.31,.28],[.49,.155,.14],[.53,.13,.12]],8),
    vertical([[-.35,.13,.13],[-.24,.085,.085],[-.16,.12,.12]],8),
  ];
  // The entrance projects from the forward facet. Its pressure seal is recessed
  // inside a chamfered sill directly above the ladder.
  const door = (z,w,h) => [[-w*.68,.09+h,z], [w*.68,.09+h,z],[w,.09+h*.74,z],
    [w,.09-h*.72,z],[w*.67,.09-h,z],[-w*.67,.09-h,z],[-w,.09-h*.72,z],[-w,.09+h*.74,z]];
  parts.push(skin([door(.292,.133,.119),door(.403,.147,.124)]),
    fineLines(plate(door(.406,.112,.095),false)),
    box([0,-.045,.42],[.165,.021,.077]));
  const viewport = plate([[.025,.345,.238],[.145,.322,.22],[.146,.245,.265],[.029,.263,.272]],false);
  parts.push(pair(viewport),fineLines(line([-.058,.099,.408],[.035,.099,.408],[.049,.120,.408])));
  const ladderPoint = (x,t) => lerp([x,-.03,.47],[x,-.46,.64],t);
  for (const x of [-.080,.080]) {
    parts.push(strut(ladderPoint(x,0),ladderPoint(x,1),.015),
      line(ladderPoint(x,.18),[x,.065,.465],[x,.083,.405]));
  }
  for (const t of [.18,.41,.64,.87]) parts.push(line(ladderPoint(-.080,t),ladderPoint(.080,t)));
  for (let i=0;i<4;i++) {
    const turn = p => rotateY(p,Math.PI*(.25+i*.5));
    const knee = [.62,-.20,0], ankle = [.76,-.465,0];
    const gland = lerp(knee,ankle,.48);
    const pad = transform(vertical([[-.514,.125,.10],[-.489,.137,.109],[-.458,.060,.048]],8),
      ([x,y,z])=>[x+.76,y,z]);
    const landingGear = merge(strut([.32,.04,0],knee,.062,.036),strut(knee,gland,.053,.052,6),
      strut(gland,ankle,.027,.025,6),strut([.30,-.15,.12],ankle,.027,.022),pad,
      fineLines(line([.31,.013,.038],[.54,-.10,.042],[.63,-.18,.035],[.65,-.28,.029])));
    parts.push(transform(landingGear,turn));
  }
  // Leave projector clearance below the near-side feet throughout the turn.
  return transform(merge(...parts), ([x,y,z]) => [x*.88,y*.88+.045,z*.88]);
}

function corer() {
  const parts = [loft([[-.91,.18,.16],[-.77,.32,.28],[-.40,.32,.28],[-.24,.21,.19]],8),
    loft([[-.28,.19,.18],[-.13,.25,.23],[.02,.23,.21],[.11,.15,.14]],10),
    loft([[.02,.082,.082],[.69,.073,.073],[1.02,.012,.012]],8)];
  // Two helical flutes share a shaft. Sparse web lines show their depth as it turns.
  for (let start=0;start<2;start++) {
    const inner = [], outer = [], lip = [];
    for (let i=0;i<=28;i++) {
      const u = i/28, z = .075+.91*u, a = tau*1.68*u + Math.PI*start;
      const r = .24*(1-u)+.022;
      outer.push([r*Math.cos(a),r*Math.sin(a),z]);
      // The root lies on the shaft all the way to the narrow tip.
      const root = z < .69 ? .080-.010*u : .073-(z-.69)/.33*.061;
      inner.push([root*Math.cos(a),root*Math.sin(a),z-.025]);
      lip.push([r*.965*Math.cos(a),r*.965*Math.sin(a),z-.042+.020*u]);
      if (i%4===0) parts.push(line(inner[i],outer[i],lip[i]));
    }
    parts.push(line(...inner),line(...outer),fineLines(line(...lip)));
  }
  for (let i=0;i<3;i++) {
    const a = tau*i/3;
    const p = (r,z) => [r*Math.cos(a),r*Math.sin(a),z];
    parts.push(strut(p(.23,-.65),p(.47,-.44),.052,.041),
      strut(p(.47,-.44),p(.47,.04),.043,.034),strut(p(.47,.04),p(.42,.16),.038,.017));
  }
  // A cartridge magazine on the dorsal deck feeds a removable core sleeve.
  const tray = box([0,.271,-.51],[.194,.022,.275]);
  parts.push(tray);
  for (const x of [-.128,0,.128]) {
    parts.push(loft([[-.77,.031,.031],[-.735,.050,.050],[-.327,.050,.050],
      [-.297,.038,.038]],8,[x,.319,0]));
  }
  parts.push(fineLines(merge(...[-.67,-.397].map(z=>line([-.188,.274,z],[-.188,.365,z],
    [.188,.365,z],[.188,.274,z])))));
  // Spaced jaw inserts around the rotary chuck leave the flute starts exposed.
  for (let i=0;i<6;i++) {
    const a = tau*i/6;
    const jaw = loft([[-.07,.041,.034],[.055,.053,.034],[.127,.033,.025]],4,[0,.218,0]);
    parts.push(transform(jaw,([x,y,z])=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z]));
  }
  return merge(...parts);
}

export const fleet = [
  { id:'swift', name:'Swift', role:'High-speed courier', feature:'Twin fins cant outward above the engine pods. Each wing root channels air into an intake.',
    landmarks:[['Canted tail fin',[.359,.30,-.71]], ['Wing root intake',[.255,.028,.075]]], build:courier },
  { id:'caravan', name:'Caravan', role:'Cryogenic tanker', feature:'Valves on three spherical tanks feed a common header. The transfer coupling sits on the port side.',
    landmarks:[['Vapor header',[.126,.34,0]], ['Transfer coupling',[-.43,-.035,0]]], build:tanker },
  { id:'helianthe', name:'Helianthe', role:'Solar sailer', feature:'Stays run from the masthead to four spars. Curved seams trace the sag of each sail panel.',
    landmarks:[['Masthead',[0,.43,0]], ['Spar joint',[1.02,.11,.025]]], build:sailer },
  { id:'meridian', name:'Meridian', role:'Orbital passenger liner', feature:'Eight observation bays circle the rim. A docking port projects from the central axle.',
    landmarks:[['Observation bay',[.085,.53,.16]], ['Axial docking port',[-.44,.035,0]]], build:liner },
  { id:'grapple', name:'Grapple', role:'Orbital salvage tug', feature:'Hydraulic cylinders span the elbow joints and drive a curved hook on one side and a flat jaw on the other.',
    landmarks:[['Elbow pivot',[-.60,.10,-.047]], ['Flat jaw',[.433,-.043,.89]]], build:salvager },
  { id:'echo', name:'Echo', role:'Deep-space relay', feature:'Ribs support the back of the dish. Two hinged solar panels unfold on each side.',
    landmarks:[['Feed horn',[0,.477,.57]], ['Solar panel hinge',[.507,-.096,-.54]]], build:relay },
  { id:'cairn', name:'Cairn', role:'Vertical lander', feature:'A ladder reaches the forward hatch. Four telescopic legs end in octagonal footpads.',
    landmarks:[['Forward hatch',[0,.124,.355]], ['Landing footpad',[.473,-.383,-.473]]], build:lander },
  { id:'auger', name:'Auger', role:'Ice coring vessel', feature:'A bow chuck holds the twin-helix coring bit. A rack on the hull carries three sample tubes.',
    landmarks:[['Sample tube',[.128,.319,-.51]], ['Rotary chuck',[0,.218,.055]]], build:corer },
];
