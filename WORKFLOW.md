# CentreCraft building workflow

Use one building ID throughout the work. The workshop, editable record, camera set, map placement and build report use the same ID. Work through a single building at a time when judging likeness. Run the whole inventory for regressions.

## 1. Choose a building

Open the [workshop](https://hambonesoftware.github.io/CentreCraft/workshop.html) from **Explore campus**. Search by name or ID, or filter for **Needs photographs**, **Inferred entrance** or **Check roof**. Start with a building where a reference can resolve a visible discrepancy.

For a local build, run the following from the repository root with Node 22 and Python 3.

~~~powershell
node scripts/build-local.mjs
python -m http.server 4183 --bind 127.0.0.1 --directory _site
~~~

Open [localhost](http://127.0.0.1:4183/workshop.html). Keep the server running while iterating. Use a second terminal for builds. The initial build downloads the published geographic files. Later builds reuse them, so comparisons share the same terrain. The page uses Three.js from jsDelivr. The production workflow acquires fresh geography on each deployment.

## 2. Collect evidence by view

Save the building record from the workshop for a snapshot of the geometry, plan, view comparisons and outstanding questions. For a new editable record, run the following with its key or ID.

~~~powershell
node scripts/buildings.mjs init nevin
~~~

This creates a new file under `buildings/` and refuses to overwrite an existing one. Edit the source JSON, never the generated catalog. Old Centre, Boles, Wiseman, Jones and the police building have example files.

* Link a front, side or rear photograph where available. Keep the source and a note on what it shows. Use the aerial view to check the footprint, wings, roof junctions and dormer positions.
* Count openings, storeys, columns, steps, chimneys and roof breaks. Compare spacing and relative heights before adding trim.
* Record visible facts under `observed`. Put plausible dimensions, unseen elevations, date conflicts or obscured details under `assumptions`. A roof sample, nearby photograph or matched name alone cannot establish a façade.
* The catalog lists existing reference links from the generators. For a view comparison, include that particular source in the editable record's `references` array as a label and HTTPS URL. Use its zero-based position in `comparisons`. See [Old Centre](buildings/862174546.json). Only add a comparison after actually inspecting that render beside the source. Record remaining differences. Revisit or remove affected comparisons after model changes.

## 3. Align and model

The site uses metres, east along +X, south along +Z, and height along +Y. The gold line on the plan identifies the orientation edge. The front span and depth include projections of the **whole** plan. They can exceed the width of the selected wall. A path endpoint can suggest an approach. The indicated front remains provisional unless supported by evidence.

The workshop uses the same generators as the walkable campus. Choose the appropriate source for the profile type.

| Type | Source and controls |
| --- | --- |
| Landmark | Old Centre uses `old-centre.mjs`. Olin, Crounse, Old Carnegie, Breckinridge and Young use `academic.mjs`. Norton, Roush and Sutcliffe use `centers.mjs`. Pearl, Northside and Bingham use `halls.mjs`. Nevin, Acheson-Caldwell, Cheek-Evans and Yerkes use `quad.mjs`. Other authored landmarks use `profiles`, `elevationSpecs`, residence anchors and custom builders in `campus.js`. Keep distinctive roof junctions and entrance geometry in the relevant builder. |
| Family | `grounds.mjs` places related buildings along their own footprints. A JSON `recipe` can override `heading`, `floors`, odd front `bays` and `dormers` for applicable designs. Heading is the outward direction in degrees, with south at 0 and east at 90. The older landmark photo bearing has the opposite sign. |
| Procedural | `facade.mjs` builds individual courses and recessed windows when approached or inspected. Override the inferred entrance, storeys, wall openings, brick palette and porch in JSON. See below. |
| Athletics | `sports.mjs` contains separate surveyed or interpreted site shapes. A stadium replacement retains the former map ID. Added structures use stable names such as `champions`. Update the generator dimensions and its registration together. |

For a procedural building, `frontEdge` is the one-based edge index from the saved record. Edge 1 joins points 0 and 1. Look from outside the building. Zero is at the wall midpoint, horizontal offsets increase to the right, and vertical coordinates start at the foundation. To specify exact bays on an example six-metre wall, set a recipe like this.

~~~json
{
  "frontEdge": 1,
  "floors": 1,
  "brick": "red",
  "walls": {
    "1": {
      "columns": 2,
      "panes": 3,
      "openings": [
        [-2.0, 0.85, 1.1, 1.65, "sash"],
        [0, 0, 1.5, 2.35, "door"],
        [2.0, 0.85, 1.1, 1.65, "sash"]
      ]
    }
  }
}
~~~

Each opening contains horizontal centre, sill height, width, height and kind. An empty openings array makes a blank wall. For regularly spaced windows, use `bays` and an optional zero-based `doorBay` instead of `openings`. The brick choices are red, buff and brown. Porch supports can number 0, 2, 4 or 6. Unspecified walls keep inferred spacing. A bespoke façade can use the same `cutWall`, `glazing` and `fitPlan` functions as Old Centre.

## 4. Check the model

Rebuild with `node scripts/build-local.mjs` and reload the workshop. An optional `expect` object freezes known dimensions or numeric audit counts. Width and depth allow 0.4 m for map revisions. Counts must agree exactly. When a check fails, compare the changed geometry and evidence before changing the expectation.

The build tests the original landmark geometry, grounds, openings, glass depth, both polygon windings and deterministic generation. It assembles every building, checks recorded expectations and selects unobstructed walking starts using the collision polygons. Five approaches in the 3.6 catalog needed another side because of obstructions or the terrain boundary. No algorithm here verifies likeness or a safe real-world route.

Inspect **Orbit**, **Front**, **Right**, **Rear**, **Left** and **Roof** in the workshop. Check wall intersections, ground contact, roof continuity and symmetry. Use **Walk here** to check the actual grade, entrances and adjacent structures. Isolated views omit terrain, surrounding objects and most planting. Look for changes in the mobile layout too.

At each of the five buildings in `academic.mjs` a path splits the front wall into two mapped segments. `academicFront` combines them before locating the columns, entry and cameras. After a map revision check the path junction, vertex order and wall returns together. The geometry tests check the facade span, direction, path alignment, roof hierarchy and entrance details. Run `node scripts/capture.mjs olin crounse carnegie breck young` to review all five. Record only the views that have matching evidence.

For `centers.mjs`, run `node scripts/capture.mjs norton roush sutcliffe`. Review both walls of the Norton lobby and the ends of the Roush colonnade in orbit. Check the Roush collision outline at the projecting glass bays. Sutcliffe uses the north path to set the entrance level separately from the roof elevation. After terrain changes, use **Walk here** to check the landing and risers against the path.

For `halls.mjs`, run `node scripts/capture.mjs pearl northside bingham`. Use the path node to locate the entrance within the combined wall. At Bingham that node is about 7.7 metres left of the midpoint. Check the roof and end views for unsupported dormers. The geometry test samples both ends of each sill against the generated hip sections. At Pearl inspect the west steps at ground level after terrain changes. The tower caps at Pearl and Northside use photo estimates above the principal roof heights.

For `quad.mjs`, use `node scripts/capture.mjs nevin caldwell cheek yerkes`. Check the entrance positions against the path junctions and the rear exits against the opposite wall. The editable `layouts` table controls the names, rear path indices and window groups between porches. Check door clearances, risers, basement reveals and the balcony at walking height. The workshop exposes the brick courses down to a common footing below the lowest ground at each building. Individual audit files count all doors. The shared residence report lists front anchors under `doors` and inferred service doors under `rearExits`.

### Optional batch capture

Install Playwright for development and run these commands with the preview server active. The model itself has no Playwright dependency.

~~~powershell
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node scripts/capture.mjs --check
node scripts/capture.mjs old wiseman 338823243
~~~

The `--check` pass selects every record in WebGL and checks the renderer for errors without saving images. The final command writes six 2560 × 1440 PNGs and the source record for each subject under `qa/captures/ID/`. Use `--all` instead of keys for the complete inventory. Allow time and storage for six images per building. `CENTRECRAFT_URL` can point at a deployed preview with a trailing slash. `BROWSER_CHANNEL` can select an installed browser such as msedge. Captures do not update comparison notes automatically.

## Surfaces, sky and planting

Generators keep calling `box(x, y, z, width, height, depth, colour)`. The colour decides the material, so pick from the existing palette: `shade()` in `realism.mjs` shows how each one is read. The checks in Node and the plain fallback use the boxes as they are.

The files in `textures/` are generated, with no outside images. Rebuild them only after changing a script:

~~~powershell
python scripts/bake-materials.py
node scripts/bake-sky.mjs
blender -b --python scripts/bake-foliage.py
~~~

`sun.mjs` holds both sun positions. The skies are painted for exactly those directions, so run the sky script again after moving the sun.

## 5. Publish and verify

Commit source profiles, generator changes and tests. The ignored `_site/` and `qa/` folders hold generated data and local captures. A push to main runs the Pages workflow and publishes the catalog alongside the model if the checks pass. Verify the correct record on the live site, open a fixed elevation and test the walk link. Example links are [Old Centre front](https://hambonesoftware.github.io/CentreCraft/workshop.html?id=862174546&view=front) and [Wiseman in context](https://hambonesoftware.github.io/CentreCraft/?building=843198951&view=walk).
