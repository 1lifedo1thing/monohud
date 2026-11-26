import { fineLines, loft, merge, withJoint } from '@monohud/hologram';
import { dedupeEdges, foil, lerp, line, paintFaces, shell, skin, strut } from '../geometry.mjs';

// Opposed stealth wing blades share a fore-aft hinge shaft and unfold into an aggressive X-profile.
function spectreWing(side) {
  const at = (x, y, z) => [side * x, y, z];
  const pivot = at(.396, 0, -.18), axis = [0, 0, side];
  const parts = [], pins = [-.35, -.08];
  const tube = (a, b, r, end = r, n = 8) => paintFaces(shell(strut(a, b, r, end, n), n), .48);

  // Main hinge torsion shaft and armored bearing collars.
  parts.push(tube(at(.396, 0, -.50), at(.396, 0, .14), .021));
  for (const z of [-.46, -.26, -.02, .09]) {
    parts.push(paintFaces(shell(strut(at(.396, 0, z), at(.396, 0, z + .055), .036, .036, 8), 8), .72));
  }
  for (const z of pins) {
    parts.push(tube(at(.355, 0, z), at(.485, 0, z), .016, .012, 6));
    const latch = paintFaces(shell(strut(at(.345, .034, z), at(.445, .034, z), .014, .010, 6), 6), .80);
    parts.push(withJoint(latch, {
      name: 'Wing latch', type: 'slide', axis: [-side, 0, 0],
      keys: [[0, 0], [.12, .062], [.88, .062], [1, 0]],
    }));
  }

  let tip;
  for (const dir of [1, -1]) {
    const upper = dir === 1;
    // Clean cranked-arrow stealth planform with a single crisp trailing sawtooth.
    const stations = [
      [.402,  .155, -.515, .034],
      [.565,  .012, -.485, .032],
      [.780, -.178, -.435, .024],
      [.985, -.365, -.540, .015],
      [1.140, -.505, -.585, .007],
    ];
    const rows = stations.map(([span, front, rear, rise], i) => {
      const f = i / (stations.length - 1);
      const x = span - (upper ? 0 : .055 * f);
      const lead = front - (upper ? 0 : .068 * f);
      const trail = rear - (upper ? 0 : .042 * f);
      const y = dir * (.007 + .003 * f);
      return [
        at(x, y, lead),
        at(x, y + dir * rise, lead * .62 + trail * .38),
        at(x, y, trail),
        at(x, y + dir * .002, (lead + trail) * .5),
      ];
    });

    const sideCount = (rows.length - 1) * 4;
    const skinMesh = paintFaces(shell(skin(rows), 4), (_, i) => {
      if (i >= sideCount) return .46;
      return (upper ? [.86, .58, .26, .22] : [.76, .48, .24, .20])[i % 4];
    });
    const shellParts = [skinMesh];

    // Stealth diamond access panels on the outer face and structural ribs inside the split cavity.
    for (let i = 0; i < rows.length - 1; i++) {
      const a = rows[i], b = rows[i + 1];
      const surface = (u, v) => lerp(lerp(a[1], b[1], u), lerp(a[2], b[2], u), v);
      const inset = foil([[.14, .16], [.82, .22], [.88, .66], [.20, .72]].map(([u, v]) => {
        const [px, py, pz] = surface(u, v);
        return [px, py + dir * .005, pz];
      }));
      inset.faceReflectance = [i % 2 === 0 ? .32 : .48];
      shellParts.push(fineLines(inset));

      for (const f of [.32, .74]) {
        const from = lerp(a[0], b[0], f), to = lerp(a[2], b[2], f);
        shellParts.push(fineLines(line(from, lerp(a[3], b[3], f * .88), to)));
      }
    }

    if (side === 1 && upper) tip = rows.at(-1)[2];

    // Low-slung X-wing split angles keep a sleek silhouette rather than vertical rabbit ears.
    const max = upper ? 42 : 34;
    const bank = upper ? (side === 1 ? 34 : 18) : (side === 1 ? 14 : 28);
    const hinge = {
      name: upper ? 'Dorsal wing' : 'Ventral wing',
      type: 'hinge', axis, pivot,
      keys: [[0, 0], [.12, 0], [.32, upper ? 26 : -5], [.58, dir * max], [.67, dir * max], [.80, dir * bank], [.90, 0], [1, 0]],
    };
    parts.push(withJoint(merge(...shellParts), hinge));

    for (const z of pins) {
      const start = at(.475, dir * .006, z), end = at(.675, dir * .009, z - .045);
      const stay = paintFaces(shell(strut(start, end, .012, .007, 6), 6), .64);
      // Only the outboard collar moves with the blade; both ends stay anchored through the split.
      parts.push(withJoint(stay, hinge, [6, 7, 8, 9, 10, 11]));
    }
  }
  return { model: merge(...parts), tip };
}

// Forward-swept caret stealth intakes tucked beneath the chine strakes.
function caretIntake(side) {
  const at = (x, y, z) => [side * x, y, z];
  const mouth = [at(.135, .048, .44), at(.268, .012, .31), at(.255, -.058, .28), at(.130, -.052, .40)];
  const throat = [at(.142, .044, .18), at(.242, .008, .12), at(.232, -.054, .12), at(.138, -.048, .18)];
  const duct = paintFaces(shell(skin([mouth, throat]), 4), (_, i) => (i < 4 ? [.78, .54, .30, .44][i] : .08));
  duct.faces.splice(4, 1);
  duct.faceReflectance.splice(4, 1);
  const splitter = fineLines(line(lerp(mouth[0], mouth[3], .5), lerp(mouth[1], mouth[2], .5)));
  return merge(duct, splitter);
}

// Faceted stealth blended-wing centerbody tapering cleanly from a razor diamond nose to a tail sting.
export function spectreCenterbody() {
  // z, span, chine, canopy sill, deck height, crown height, belly depth
  const stations = [
    [ .96, .042, .028, .014, .004, .012, .010],
    [ .76, .112, .072, .036, .020, .038, .028],
    [ .58, .182, .116, .062, .046, .072, .048],
    [ .39, .262, .162, .086, .068, .138, .070],
    [ .18, .368, .206, .094, .074, .156, .086],
    [ .02, .385, .218, .092, .068, .134, .090],
    [-.16, .385, .222, .088, .064, .094, .090],
    [-.34, .385, .212, .084, .058, .078, .080],
    [-.51, .385, .196, .076, .048, .064, .062],
    [-.63, .232, .164, .062, .034, .046, .042],
    [-.77, .048, .034, .020, .012, .018, .014],
  ];
  const tip = [0, -.004, 1.12];
  const vertices = [tip], faces = [], edges = [], faceReflectance = [], detailEdges = [];
  const addFace = (indices, tone) => { faces.push(indices); faceReflectance.push(tone); };
  const addEdge = (a, b, fine = false) => {
    if (fine) detailEdges.push(edges.length);
    edges.push([a, b]);
  };
  const sectionSize = 14;
  const index = (i, j) => 1 + i * sectionSize + j;

  for (const [z, w, chine, sill, deck, crown, belly] of stations) {
    // Subtle twin-engine dorsal humps rise over the aft chine while the center spine stays low.
    const aftHump = z < .04 && z > -.66 ? .018 * Math.sin(Math.min(1, Math.max(0, (.04 - z) / .70)) * Math.PI) : 0;
    const wingY = deck * .06;
    const shoulder = deck * .64 + aftHump;
    const lip = Math.min(.012, w * .052);
    const crownWidth = sill * .48;
    vertices.push(
      [-w, wingY, z], [-chine, shoulder, z], [-sill, deck, z], [-crownWidth, crown, z],
      [crownWidth, crown, z], [sill, deck, z], [chine, shoulder, z], [w, wingY, z],
      [w, wingY - lip, z], [chine, -belly * .56, z], [sill * .58, -belly, z], [-sill * .58, -belly, z],
      [-chine, -belly * .56, z], [-w, wingY - lip, z],
    );
  }

  const tone = [.82, .64, .58, .74, .58, .64, .82, .46, .38, .32, .32, .32, .38, .46];
  for (let j = 0; j < sectionSize; j++) {
    const next = (j + 1) % sectionSize;
    addFace([0, index(0, next), index(0, j)], tone[j]);
    if (j === 0 || j === 7 || j === 3 || j === 4) addEdge(0, index(0, j), j === 3 || j === 4);
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const glazed = i >= 2 && i < 6;
    for (let j = 0; j < sectionSize; j++) {
      const next = (j + 1) % sectionSize;
      const a = index(i, j), b = index(i, next), c = index(i + 1, next), d = index(i + 1, j);
      const glass = glazed && j >= 2 && j <= 4;
      const finish = glass ? (j === 3 ? .22 : .13) : tone[j];
      addFace([a, b, c], finish);
      addFace([a, c, d], finish);

      const outline = j === 0 || j === 7;
      const chine = i >= 1 && (j === 1 || j === 6);
      const deckOrBelly = i >= 2 && [2, 5, 8, 10, 11, 13].includes(j);
      if (outline || chine || deckOrBelly || (glazed && (j === 3 || j === 4))) {
        addEdge(a, d, !outline && !chine && !(glazed && (j === 2 || j === 5)));
      }
      if (((i === 2 || i === 4 || i === 6) && j >= 2 && j <= 4) ||
          ((i === 7 || i === 8) && (j === 0 || j === 6 || j === 9 || j === 11))) {
        addEdge(a, b, i >= 7);
      }
    }
  }

  const aft = stations.length - 1;
  const tailCap = Array.from({ length: sectionSize }, (_, j) => index(aft, j));
  addFace(tailCap, .26);
  for (let j = 0; j < sectionSize; j++) addEdge(index(aft, j), index(aft, (j + 1) % sectionSize));
  return { vertices, edges, faces, faceReflectance, detailEdges };
}

export function spectreAirframe() {
  const parts = [spectreCenterbody()], engines = [];
  let tip;
  for (const side of [-1, 1]) {
    const outer = spectreWing(side);
    parts.push(outer.model, caretIntake(side));
    if (side === 1) tip = outer.tip;

    // Twin recessed 2D stealth exhaust troughs flank the central tail sting.
    const x = side * .168, y = .008;
    const duct = shell(loft([[-.695, .078, .022], [-.640, .096, .028], [-.565, .096, .034]], 8, [x, y, 0]), 8);
    duct.faces = duct.faces.slice(0, -2);
    const shadedDuct = paintFaces(duct, (_, i) => (i < 8 ? .74 : .44));
    const core = [x, y, -.685];
    parts.push(shadedDuct, fineLines(line(core, [x + side * .055, y, -.685])));
    engines.push(core);
  }
  return { model: dedupeEdges(merge(...parts)), tip, engines };
}
