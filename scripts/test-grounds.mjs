import { readFileSync,writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { buildCampus, inventory, plantCanopy } from '../grounds.mjs';

const dir=process.argv[2]||'_site';
const read=file=>JSON.parse(readFileSync(dir+'/'+file+'.json','utf8'));
const data=read('campus-data'),evidence=read('building-evidence'),d=read('terrain');
const source=readFileSync('campus.js','utf8').replace('./facade.mjs',new URL('../facade.mjs',import.meta.url).href)
 .replace('./academic.mjs',new URL('../academic.mjs',import.meta.url).href)
 .replace("import * as THREE from 'three';","const THREE={BoxGeometry:class {}};")
 +'\nexport {frame,inside,photoFront,residenceOutline,dist,rng,mappedWidth};';
const helpers=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const {inside}=helpers;
let instances=0,surfaces=0;
const sample=(i,j)=>d.offsetCm[j*d.nx+i]/100;
function y(x,z){
 const u=(x-d.x0)/d.dx,v=(z-d.z0)/d.dz,i=Math.floor(u),j=Math.floor(v);
 assert(i>=0&&i<d.nx-1&&j>=0&&j<d.nz-1,'outside DEM '+x+', '+z);
 const a=u-i,b=v-j;
 return (sample(i,j)*(1-a)+sample(i+1,j)*a)*(1-b)+(sample(i,j+1)*(1-a)+sample(i+1,j+1)*a)*b;
}
function checkPoints(p){
 assert(p.length>=2);
 for(const [x,z] of p)assert(Number.isFinite(y(x,z)));
 surfaces++;
}
const ground={data:d,y,surface:checkPoints,ribbon:checkPoints,skirt:checkPoints,
 foundation(p){
   let max=-Infinity;
   for(let k=1;k<p.length;k++){
     const [x,z]=p[k-1],[u,v]=p[k],count=Math.ceil(Math.hypot(x-u,z-v)/2);
     for(let i=0;i<=count;i++)max=Math.max(max,y(x+(u-x)*i/count,z+(v-z)*i/count));
   }
   return max+.06;
 }};
const b={box(...q){
 assert(q.every(Number.isFinite),'nonfinite transform '+q);
 assert(q.slice(3,6).every(n=>n>0),'invalid dimension '+q);
 assert(Math.abs(q[1]-y(q[0],q[2]))<34,'implausible height '+q);
 instances++;
}};
const env={data,evidence,ground,b,...helpers};
const result=buildCampus(env);
const {sites,obstacles,skipIds,built}=result;
const trees=plantCanopy({...env,...result});
const solids=[...obstacles,...data.features.filter(f=>f.kind==='building'&&!skipIds.has(String(f.id))).map(f=>f.points)];
const blocked=(x,z)=>solids.some(p=>inside(p,x,z));
assert.deepEqual(built.map(r=>r.id),inventory.map(r=>r[0]),'missing mapped facade');
assert.equal(new Set(sites.map(n=>n.key)).size,sites.length);
for(const key of ['champions','bell','jones','greek','brockman','stadium','fishman','seabury','wiseman','higgins','amend','tennis']){
 const n=sites.find(n=>n.key===key);
 assert(n,'missing '+key);
}
assert.equal(built.filter(n=>n.type==='commons').length,4);
assert.equal(built.filter(n=>n.type==='greek').length,11);
for(const [x,z] of trees)assert(!blocked(x,z),'tree in building');
for(const n of sites){
 assert([n.x,n.z,n.range,n.lift,n.height,n.angle,n.baseY,n.walk.x,n.walk.z,n.walk.yaw].every(Number.isFinite));
 assert(n.range>10&&n.lift>n.height);
 assert(!blocked(n.walk.x,n.walk.z),'walk start needs clearance '+n.key);
}
assert(!blocked(39.5,159.5),'passage through Bell Tower');
assert(!blocked(103,261),'field should be open');
assert(blocked(-11,199)&&blocked(-19,276),'athletic buildings missing');
assert(blocked(48,260)&&!blocked(65,260),'stands or track misplaced');
assert(!blocked(184,615),'home plate should be open');
const report={instances,surfaces,estimatedTrees:trees.length,mappedBuildings:built.length,
 viewpoints:sites.length,buildings:built,stops:sites.map(({key,name,source,walk})=>({key,name,source,walk})),
 limitations:'Outdoor model. Inferred entrances, bays, roof shapes, trees, field markings and seating. Campus map and aerials guide the placement of new facilities.'};
writeFileSync(dir+'/grounds-audit.json',JSON.stringify(report,null,2)+'\n');
console.log('Campus expansion validated',built.length,'buildings,',sites.length,'stops,',trees.length,'canopy estimates,',instances,'instances');
