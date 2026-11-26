# Build a spacecraft gallery

Build a self-contained Spacecraft Atlas HTML gallery from any manifest to compare fighter concepts in motion, unfold articulated assemblies, or inspect a fleet offline.

Use the supplied template for a finished demo. Use the Monohud mono palette for the full plate, including Canvas strokes, scan, callouts and controls. Distinguish fine structure by line weight and brightness. The English interface includes a rotatable projection, labeled structure, three orthographic drawings and the original downloadable model. With multiple ships it adds a thumbnail directory and a synchronized fleet view. The HTML embeds the Monohud React components, their stylesheet, the renderer, the geometry and the font. The inspector uses the same controlled Hologram as the fleet panels so a paused angle carries across views.

## Make the first inspector

In the output directory, set `skill_dir` to the installed or extracted skill directory and run `node "$skill_dir/references/surveyor.mjs" > surveyor.json`. Beside that model, save the following as `fleet.json`:

```json
[
  {
    "id": "surveyor",
    "name": "Surveyor",
    "role": "Twin-boom survey ship",
    "feature": "Three struts hold the feed in front of the receiver between the twin booms.",
    "landmarks": [
      ["Receiver rim", [0, 0.46, -0.23]],
      ["Feed tip", [0, 0.30, -0.062]]
    ],
    "model": "surveyor.json"
  }
]
```

```sh
node "$skill_dir/scripts/preview.mjs" --gallery fleet.json index.html
```

Open `index.html` directly in a browser. With the library installed in a project, the equivalent CLI is `hologram-preview --gallery fleet.json index.html`.

## Populate a fleet

Add one entry per model in display order. Each needs a unique filename-safe `id`, a display `name` and a `model` containing either wireframe JSON or a JSON path relative to the manifest. The ID supplies the large designation and the downloaded filename. Use a short ID that can be read at phone size. The role, feature and landmarks are optional.

Write names, roles, features and landmark labels in English for the English gallery. Write the feature as one observable detail a viewer can find. Use one or two short landmark labels for that detail. Store each anchor in the final model's XYZ space. When building procedurally, take the point from a specific transformed part, for example `receiver.vertices.at(-8)`, before merging. Apply any later recentering and scaling to the anchor too. Rotate half a turn and check that each leader stays on its fitting. Omit labels if no reliable anchors are available.

For generated or in-memory models in Node, import `renderGallery` from `@monohud/hologram/gallery`. In the portable sibling layout described in the skill, import it from `../hologram-modeler/scripts/gallery.mjs`. Write the HTML returned by `await renderGallery(entries, { baseDir })`. Set `baseDir` to the manifest's directory when entries refer to model files.

## Check the delivered page

For a collection meant to be compared on opening, pass `overviewFirst: true` to `renderGallery`. Selecting a card opens its single-ship inspector.

- Open the final HTML offline. Inspect a single ship close up. Pause, drag and scrub the model, toggle the labels and download its JSON. Compare the downloaded geometry to the selected source model.
- For a fleet, switch to the overview and compare all silhouettes at the same yaw. Select a different hull and verify its name, technical views, counts and download all change together.
- At phone width, inspect the first and last ship, scrub the angle and reach the download control. With reduced motion enabled, check that the initial view is stationary and manual rotation still works.
