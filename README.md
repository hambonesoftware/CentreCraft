# CentreCraft
Unofficial photo-referenced voxel campus prototype, beginning with Old Centre at Centre College in Danville, Kentucky. This is not a surveyed or complete campus replica.

## Run
Serve this folder over HTTP, e.g. `python -m http.server 8000`, then open `http://localhost:8000`. Internet access is required for the pinned Three.js CDN dependency. Orbit by dragging, pinch to zoom, or choose Walk and use WASD/on-screen arrows and drag to look.

## GitHub Pages
In Settings > Pages, select Deploy from a branch > main > /(root) > Save. No build step is required.

## Reconstruction status
Old Centre's six-column front portico, four-column opposite portico, wings, brick, window trim, stepped roofs and chimneys were modeled manually from visual references. The 30 x 12 m envelope and surrounding grounds are illustrative estimates. Roofs and columns use 0.125 m steps, brick courses are 0.25 m, and landscape voxels are larger. No imagery is redistributed and no LiDAR, surveyed terrain, photogrammetric mesh or OSM data has yet been imported.

References:
- https://commons.wikimedia.org/wiki/File:Old_Centre,_Centre_College,_Walnut_Street,_Danville,_KY_-_51972947315.jpg
- https://commons.wikimedia.org/wiki/File:Old_Centre,_Centre_College,_Walnut_Street,_Danville,_KY_-_51972948160.jpg
- https://www.loc.gov/resource/hhh.ky0145.photos/?st=brief

Next: acquire and georeference campus footprints, terrain and roof elevations, validate facade proportions against photographs and architectural drawings, and add separate building assets with documented confidence levels.
