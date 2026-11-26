---
name: hologram-modeler
description: Build procedural 3D wireframe holograms, articulated mechanisms and offline Monohud galleries. Use for spacecraft, stations, probes, deployable assemblies, crane transfers, synchronized design comparisons and model detail. Also matches 全息飞船、3D 线框模型、机构开合、吊装 and 飞船演示页.
---

# Hologram Modeler

Deliver editable geometry that reads clearly while it turns. Match the requested output:

| Request | Output and workflow |
| --- | --- |
| Model or integration | Export a `WireModel` JSON or builder module. Validate the serialized model. For React, pass a stable model object and an accessible label to `Hologram` from `@monohud/hologram/react`. |
| Higher detail | Save a before view, refine the identifying subsystem, then compare the same angle, scale and color. Keep existing filenames and hull identity unless the brief changes them. |
| Moving mechanism or design revision | Bind geometry to hinges or slides, then sample the action at a fixed camera angle. Compare revisions with a shared progress control. Follow the [mechanism authoring guide](references/mechanisms.md). |
| Several ship types | Give each ship a different planform, major opening or mass distribution, and a working assembly specific to its role. Compare the silhouettes together before adding fine lines. |
| Finished spacecraft demo or fleet gallery | Use the bundled [gallery workflow](references/gallery.md). It takes one or more models and builds an offline inspector with rotation, technical views and model downloads. |

## Build from silhouette to mechanism

1. Pick the view where the role should read. A survey ship can frame an exposed receiver between two booms. A cargo tug can hang loads off a narrow spine. Sketch the broad masses and leave a distinctive opening that survives at thumbnail size.
2. Work with +X lateral, +Y up and +Z toward the bow. Center the ship near the origin and scale all axes together. The stock scan travels roughly from Z = −1 to +1 and the projector base sits at Y = −0.58. Inspect tall antennas and broad wings through a full rotation.
3. Match propulsion to the setting. For a vacuum craft, show a reaction thruster with a recessed nozzle and a visible exhaust axis. Give a capital ship scale with repeating deck apertures and a bridge above the armored hull. Follow one working assembly from its attachment to its working end. Give a capture jaw a pivot, a link and a gap to close into. Route a tank valve through a header to a receiving fitting. Take endpoints from the adjoining geometry so they stay connected when the dimensions change.
4. Give each material a characteristic shape. Curve seams along a tensioned membrane, align hoops to pressure-vessel sections, seat a support on the sensor rim. Place the structural outline on normal edges. Apply `fineLines(part)` to secondary pipes, panel seams or glazing before `merge`. The transparent renderer accumulates light across overlapping edges. Deduplicate spatially coincident edges that share identical joint membership after merging (keeping structural outlines over fine lines) without altering vertex indices, so shared seams never bloom into bright hot spots or inflate occlusion work.
5. For a fleet, pause every ship at the same yaw and inspect thumbnails with captions covered. If two read alike, change their outline or distribution of mass. If zooming in adds little information, resolve one real connection on the signature subsystem.

## Author and validate

Use `@monohud/hologram` for the builders. `loft` joins sections of `[z, halfWidth, halfHeight, lift?]`, `box` takes center and half-extents, and `plate` mirrors a closed contour by default. End a pointed loft with a small positive section or one shared apex. Preserve `detailEdges` when moving vertices and let `merge` remap edge indices. When a model carries closed `faces`, assign `faceReflectance` to every plated sub-assembly—including canopies, intakes, nozzles and solar arrays—because `merge` defaults omitted faces to `1.0`. Offset thin surface inset panels by at least `0.005` units along the surface normal (or share a cut opening perimeter) to avoid z-fighting in the software depth buffer. The [runnable surveyor](references/surveyor.mjs) shows a receiver and feed wires joined at actual rim vertices.

When writing a new builder, resolve imports from the builder's own location. In a project with the npm package, use `import { loft, merge } from '@monohud/hologram'`. When `my-fleet/` and the extracted `hologram-modeler/` are sibling directories, `my-fleet/models.mjs` can use `import { loft, merge } from '../hologram-modeler/assets/renderer.mjs'` directly.

Run from the output project. Set `skill_dir` to the directory containing this file (the example uses Codex's default). The portable ZIP includes the renderer. A source checkout uses the built package, and a separately copied skill can resolve the library from the current project.

```sh
skill_dir="$HOME/.codex/skills/hologram-modeler"
node "$skill_dir/references/surveyor.mjs" > surveyor.json
node "$skill_dir/scripts/preview.mjs" surveyor.json
node "$skill_dir/scripts/preview.mjs" surveyor.json surveyor.html
```

Open the HTML and scrub through a full turn. Inspect the bow and broadside at target size, then enlarge a three-quarter view and follow the featured assembly from both sides. A fitting that becomes a bright patch calls for fewer overlapping outlines or a quieter line weight. A gap that vanishes calls for a change in spacing. Check the final serialized JSON again after editing.
