# CentreCraft

[Explore the campus](https://hambonesoftware.github.io/CentreCraft/) · [Old Centre geometry report](https://hambonesoftware.github.io/CentreCraft/old-centre-audit.json)

Unofficial voxel reconstruction of Centre College in Danville, Kentucky. The campus combines OpenStreetMap geometry, measured terrain, roof surface estimates, photo-referenced landmarks and inferred architecture. Each release rebuilds geographic inputs. Buildings and landscape details have different levels of evidence.

## Explore

Drag to orbit, pinch or scroll to zoom, or choose Walk and use WASD or the on-screen arrows. Old Centre opens an oblique inspection view. Front and Rear face each portico straight on. Open Info for the campus inventory and references.

## Old Centre exterior

The local +Z axis points toward the east lawn. The model projects the mapped boundary of [way 862174546](https://www.openstreetmap.org/way/862174546) onto axes parallel and perpendicular to that facade. The outline spans approximately 43.1 by 22.2 metres including the two porticoes. A projecting portico breaks up the long elevation, so the longest uninterrupted segment alone gives the wrong width.

The model uses the existing roof evidence relative to the terrain foundation for the eave and ridge estimates. Those values describe a simplified roof envelope. The lower hip roofs, low rear additions, paired central chimney positions, end-wall returns and window sizes are photo interpretations. The opposite return is inferred by symmetry. The stair and hedge positions and seal placement are approximate. The interior is unmodeled.

The generator in old-centre.mjs builds the wall courses around real window and door openings. It includes recessed glazing, five grouped east windows, a fanlight, sidelights, a six-column east portico and four-column west portico. The stepped forms keep the campus voxel style. No photographs are embedded in the model.

### Visual references

- [East elevation](https://commons.wikimedia.org/wiki/File:Old_Centre,_Centre_College,_Walnut_Street,_Danville,_KY_-_51972946860.jpg)
- [East portico and wing detail](https://commons.wikimedia.org/wiki/File:Old_Centre,_Centre_College,_Walnut_Street,_Danville,_KY_-_51972947315.jpg)
- [West elevation](https://commons.wikimedia.org/wiki/File:Old_Centre,_Centre_College,_Walnut_Street,_Danville,_KY_-_51972948160.jpg)
- [West addition and gable](https://commons.wikimedia.org/wiki/File:Old_Centre,_Centre_College,_Walnut_Street,_Danville,_KY_-_51971381717.jpg)
- [Historic American Buildings Survey](https://www.loc.gov/resource/hhh.ky0145.photos/?st=brief)

## Local preview and validation

Use Node 22 and Python 3. The viewer loads Three.js from jsDelivr. To preview with the published geographic snapshot, run the following in PowerShell at the repository root.

~~~powershell
New-Item -ItemType Directory -Force _site | Out-Null
Copy-Item index.html,campus.js,old-centre.mjs,evidence.html,survey.html _site/
foreach ($file in 'campus-data.json','terrain.json','building-evidence.json','imagery-survey.json') {
    Invoke-WebRequest "https://hambonesoftware.github.io/CentreCraft/$file" -OutFile "_site/$file"
}
node scripts/test-geometry.mjs _site/campus-data.json
python -m http.server 8000 --bind 127.0.0.1 --directory _site
~~~

Visit http://127.0.0.1:8000/ for the model. Serving the source directory without geographic assets loads the standalone Old Centre fallback. For a full data refresh and the separate imagery surveys, follow .github/workflows/pages.yml. A push to main runs the geometry checks and deploys the generated _site directory through GitHub Actions.

The tests check the orientation and extents of Old Centre, support for the roof estimates, column counts on each facade, finite positive geometry, opening clearance, glass setback, the east lawn and other landmarks. Inspect the exterior from both sides after changing the geometry. The checks cannot validate every detail against the real building.
