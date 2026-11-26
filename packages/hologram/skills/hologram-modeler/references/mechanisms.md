# Author an articulated mechanism

Choose an action the viewer can verify with the camera stopped. Write down what stays fixed, what moves and exactly where the two pieces meet. For a revision, share the builder for the fixed structure and parameterize the part that changes.

## Bind the geometry

Use `withJoint(part, spec, vertices?)` before merging components. Put a hinge pivot on its real bearing and take the axis from two points along the pin. A slide follows its axis in model units. Axis vectors are normalized by the renderer. Each key is a pair of normalized progress and displacement. Hinges use signed degrees. Provide strictly increasing keys starting at 0 and ending at 1. Equal values at successive keys hold a part still.

```js
const leaf = plate([[0,0,0], [.32,0,0], [.32,0,.64], [0,0,.64]], false);
const deployed = withJoint(leaf, {
  name: 'Solar panel', type: 'hinge', pivot: [0,0,0], axis: [1,0,0],
  keys: [[0,-72], [1,0]],
});
const model = merge(bus, deployed);
assertWireModel(JSON.parse(JSON.stringify(model)));
```

The authored vertices in this example describe the open panel. With progress omitted, a conventional turntable shows that original geometry. To see the stowed, intermediate and open poses, call `poseVertices(model, progress)` at 0, 0.5 and 1. Every sample starts from the same authored vertices. Use `progress` on either React Hologram or in `drawHologram`. Hold the camera `time` fixed during the comparison.

Bind a child before adding a joint for its carrier. A crane beam and its lower cable endpoints share the hoist slide. The trolley slide then carries the beam, both cable ends and the trolley. Pick up a load by giving it matching displacement only between latch and release. The serialized joints travel with the downloaded JSON. For an accordion (Z-fold) array or multi-link boom, bind from tip to root—merging each bay with its already-bound outboard chain before calling `withJoint`—and alternate signed relative fold angles (for example `+136°`, `-164°`, `+164°`) so stacked panels stay clear of the hull and each other across the full cycle.

## Compare two versions

Add a `study` to a normal gallery manifest entry. The first view uses the entry's model. The second may name a separate JSON file or use the same model at a different angle. Keep both cameras at the same angle for a design comparison. Select a real moving vertex for the optional path. Each stop is a clickable pose on the shared timeline.

```json
{
  "title": "Starshade deployment",
  "control": "Deployment",
  "initial": 1,
  "stops": [[0,"Stowed"],[0.5,"Half-open"],[1,"Deployed"]],
  "views": [
    { "label": "12-petal reference", "angle": 148 },
    { "label": "8-petal revision", "angle": 148, "id": "IRIS-8", "model": "models/IRIS-8.json" }
  ]
}
```

To draw a path, add `trace: ['Petal tip', index]` to a view. Capture the index from the final merged model while constructing it. Pass `{ initialStudy: 'IRIS' }` to `renderGallery` to open that study immediately. A single articulated JSON also gets a working timeline from the ordinary `hologram-preview model.json preview.html` command.

## Stage a fighter study

Draw the top silhouette first. Choose one shape and one motion that distinguish each concept. Shrike’s shoulder intake replaces a panel in the fuselage. Its duct walls and lip share that panel’s perimeter. The moving wing starts on the rim of a visible sweep bearing. Bind the trailing flap to its local hinge before applying sweep to the whole wing, then check both tip paths against the tailplanes. For a blended wing, shape the forebody, canopy sill and stationary wing roots from shared cross-section vertices. Carry the shoulder creases back into the hinge, and inspect the nose in a grazing three-quarter view. Spectre pairs a faceted diamond nose and caret intakes with dorsal and ventral outer wing blades on a shared shaft, opening into a low-slung X-profile (~42°/34°) that reshapes both the frontal silhouette and overhead span. Bind each stay’s foot to the frame and its moving end to the blade. Vector steers with two pivoting rocket pods. The orbital view reveals nozzle pitch while the fixed top view shows the lateral spacing. Place a cockpit, intake or engine lip where its silhouette also reads from the side.

Use optional `faces` on the mesh for closed panels. Each face lists at least three distinct vertex indices around its perimeter. Reuse the moving part's vertices so its panels and seams move together. Pair a three-quarter camera with an overhead wireframe for sweep and yaw, or a side wireframe for pitch and tilt. Each view accepts an `elevation` in degrees. For a light on a moving fitting, set `lights` to an array of objects containing the final `vertex` index and intensity `keys` between 0 and 1. A fixed engine can use a model-space `tail` vector. For a gimballed engine, supply `tail: { from: inletVertexIndex, length: .5 }` and put both the inlet and exit on the same moving part. Set `aperture: [halfWidth, halfHeight]` in model units to fit the opening. Narrow slots produce flattened exhaust. The volume follows the posed nozzle axis and its emission stops at the first opaque hull surface along each viewing ray. Check the broadest pose and the foreshortened pose at the same scale.

## Check the movement

For a capital ship, check its silhouette from the bow quarter, then from near deck level. Citadel carries a single tapered prow into a dark spine and a low aft bridge. Use optional `faceReflectance` values between 0 and 1, one per face, to separate glazing, recessed decks and exposed armor in a monochrome palette. For a transformation, cut the actual bay opening and stage the shutters, lift and emerging shell on successive beats. For a whole-ship study, let both views inherit the ship model. Use a vertex index from the assembled hull to track the moving component in the overhead view. Use `projection: 'top'` on the right view for a fixed orthographic X–Z drawing, with +Z up. The frame covers the deployment cycle and stays steady when the left camera orbits. A light with an `arcTo` vertex draws a filament between two moving anchors. Give the whole model a positive `displayScale` to frame it while preserving authored dimensions and joint travel. Check that a receding exhaust disappears behind the hull when rotating toward the bow. Assign `faceReflectance` across every plated sub-assembly (including nozzles, canopies and solar panels) so `merge` never leaves stray parts at `1.0`, keep surface inset offsets at least `0.005` units to prevent edge shimmer, and deduplicate coincident edges that share the same joint membership without shifting vertex indices.

- Scrub in both directions. A pivot stays on its bearing and the fixed structure stays in place. An absent progress value preserves the authored pose.
- Compare endpoints and intermediate positions at the same scale. For radial arrays, check that each blade stays within its angular sector through the fold. Pick bank-stagger counts that divide the petal count evenly (such as 3 banks for 12 petals and 2 banks for 8) so alternate revisions unfold symmetrically. Include any intermediate extrema and changes of direction.
- At pickup and release, compare both mating surfaces. Check cable length, cargo contact and the exact frame at which the load starts moving.
- Open the exported HTML offline and operate the slider with the keyboard. Drag the orbital view in both directions. The near side follows the pointer and the overhead plan stays fixed. Turn slowly past a sloped panel to check that its seams remain visible and that it hides wires running behind it. Try the exported model in the single-model preview.
