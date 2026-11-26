# @monohud/hologram

A standalone Canvas 2D renderer for rotating, scannable 3D wireframes. The core includes the four original Monohud models, procedural geometry builders and model validation. React is an optional peer for the component entry point.

## Try it from this checkout

From the workspace root, build the package and generate a portable preview. The HTML opens directly in a browser and supports pausing and scrubbing the turntable.

```sh
pnpm --filter @monohud/hologram build
node packages/hologram/skills/hologram-modeler/references/surveyor.mjs > surveyor.json
node packages/hologram/skills/hologram-modeler/scripts/preview.mjs surveyor.json surveyor.html
```

To use the current local version in another project, run `pnpm pack` inside this package after building, then install the resulting tarball in that project. The installed package exposes the same CLI as `hologram-preview model.json preview.html`.

## Render a model

```tsx
import { Hologram } from '@monohud/hologram/react';

export function Target() {
  return <Hologram model="frigate" label="Frigate scan" integrity={0.8} />;
}
```

Use `style` to size the canvas and `color` and `damageColor` to set the ink. The component respects reduced motion. Set `animate={false}` for a static view.

A custom model contains an array of XYZ vertices and an array of edges indexing those vertices. Model space uses +Y up and +Z forward. The following vanilla JavaScript draws a fully revealed frame at a chosen time in milliseconds.

```js
import { assertWireModel, drawHologram, loft, merge, plate } from '@monohud/hologram';

const hull = loft([[-1, 0.12, 0.09], [-0.4, 0.24, 0.15], [1, 0.02, 0.02]]);
const wings = plate([[0.16, 0, 0.12], [0.75, -0.04, -0.7], [0.18, 0, -0.55]]);
const model = merge(hull, wings);
assertWireModel(model);
const canvas = document.querySelector('canvas');
drawHologram(canvas.getContext('2d'), canvas.width, canvas.height, 1200, {
  model, color: '#ededed', damageColor: '#ff695b', integrity: 1, age: 1200,
});
```

For animation, call the same function from your frame loop. Pass elapsed milliseconds since the model appeared as `age` to play its reveal. Pass a model object to either React component, or select a built-in with `wireModel('corvette' | 'frigate' | 'freighter' | 'swarm')`.

For detailed models, wrap seams or piping in `fineLines(part)` before calling `merge`. The optional `detailEdges` array stores their indices into `edges`. The renderer gives these lines a thinner, dimmer stroke so the hull stays legible at small sizes.

## Operate a mechanism

Build the eight-ship demo from the workspace root after building the library, then open the generated `packages/hologram/examples/mono-fleet/index.html` to fly through five interactive studies:

```sh
pnpm --filter @monohud/hologram build
node packages/hologram/examples/mono-fleet/build.mjs
```

Shrike spreads its wings and lowers its flaperons before sweeping back, Spectre splits its outer wings into four hinged blades, and Vector pivots two rocket pods to steer their exhaust. Scrub the flight sequence to compare a shaded three-quarter view with a synchronized overhead wireframe. Citadel opens its foredeck to unfold a fictional plasma cannon. Its overhead view keeps the entire hull in frame and tracks the moving aperture ring. All five right-hand views use a fixed orthographic projection with the bow up. Iris compares two folding starshades. Each study includes downloadable model JSON.

Use `withJoint` to bind a mesh to a hinge or slide before merging. Both React components accept `progress` between 0 and 1 and a camera `time` in milliseconds. For example, `<Hologram model={iris} label="Iris starshade" time={9000} progress={0.5} fit="assembly" projector={false} />` shows the half-open rig with a fixed camera. The [mechanism guide](skills/hologram-modeler/references/mechanisms.md) gives the JSON format and a two-version gallery example.

## Agent skill

The packaged [Hologram Modeler skill](skills/hologram-modeler/SKILL.md) covers model authoring, detail refinement and offline spacecraft galleries. Link its directory into your agent's skills directory, or build a portable ZIP with `python3 scripts/pack_skill.py hologram-modeler.zip` from this package after building the library. Extract the ZIP into a skills directory to use the bundled renderer with Node.

For a finished demo, run `hologram-preview --gallery fleet.json index.html`. The [gallery guide](skills/hologram-modeler/references/gallery.md) includes a runnable one-ship manifest. The offline gallery embeds the Monohud React UI and its stylesheet at build time. Multiple entries enable a synchronized fleet overview. The Node entry point `@monohud/hologram/gallery` also exports `renderGallery(entries, { baseDir })` for programmatic builds.
