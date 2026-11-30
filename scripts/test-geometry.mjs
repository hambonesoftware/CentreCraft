// Exercise the same landmark geometry generator against real mapped footprints.
// Renderer stubs validate geometry transforms without needing a GPU.
import fs from 'node:fs';
import assert from 'node:assert/strict';
let count=0;
class Group{constructor(){this.children=[];}add(x){this.children.push(x);}}
class Object3D{constructor(){this.position={set:(...a)=>this.pos=a};this.scale={set:(...a)=>this.scl=a};this.rotation={set:(...a)=>this.rot=a};}updateMatrix(){this.matrix=[...this.pos,...this.scl,...this.rot];}}
class InstancedMesh{constructor(geo,mat,n){this.instanceMatrix={};this.n=n;}setMatrixAt(i,m){assert(m.every(Number.isFinite),'nonfinite transform');assert(m.slice(3,6).every(x=>x>0),'invalid scale');count++;}}
const mock={BoxGeometry:class{},MeshStandardMaterial:class{},Group,Object3D,InstancedMesh};
let source=fs.readFileSync('campus.js','utf8').replace("import * as THREE from 'three';","const THREE=globalThis.__mockThree;");
source+='\nexport {profiles,elevationSpecs,photoFront,buildSurveyShell,buildOlinHall,buildExpandedLandmark,frame,oldCentreGrounds,measuredRoof,roofElevation,compatibleLandmarkRoof,restoreOldCentreLandscape,voxelHedge};';
globalThis.__mockThree=mock;
const {profiles,elevationSpecs,photoFront,buildSurveyShell,buildOlinHall,buildExpandedLandmark,frame,oldCentreGrounds,measuredRoof,roofElevation,compatibleLandmarkRoof,restoreOldCentreLandscape,voxelHedge}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const data=JSON.parse(fs.readFileSync(process.argv[2]||'_site/campus-data.json','utf8'));
for(const key of ['bingham','young','breck']){
 const profile=profiles.find(p=>p.key===key);
 const f=data.features.find(f=>String(f.id)===profile.id&&f.kind==='building');
 assert(f,key+' footprint missing');
 const edge=photoFront(f.points,profile);assert(edge,key+' facade missing');
 count=0;
 const n={id:f.id,p:f.points,height:profile.height,profile,photoEdge:edge};
 buildSurveyShell(n);
 assert(count>1000&&count<500000,key+' unexpected geometry count: '+count);
 console.log('Validated voxel geometry:',key,count,'instances; references:',elevationSpecs[key].refs.length);
}

const dem=JSON.parse(fs.readFileSync('_site/terrain.json','utf8'));
const height=(x,z)=>{const u=Math.max(0,Math.min(dem.nx-1,(x-dem.x0)/dem.dx)),v=Math.max(0,Math.min(dem.nz-1,(z-dem.z0)/dem.dz));const i=Math.min(dem.nx-2,Math.floor(u)),j=Math.min(dem.nz-2,Math.floor(v)),a=u-i,b=v-j,k=j*dem.nx+i,g=dem.offsetCm;return ((g[k]*(1-a)+g[k+1]*a)*(1-b)+(g[k+dem.nx]*(1-a)+g[k+dem.nx+1]*a)*b)/100;};
const historic=data.features.find(f=>String(f.id)==='862174546');assert(historic);
const fr=frame(historic.points),east=photoFront(historic.points,{bearing:273.5675});assert(east&&east.nx>.5,'Old Centre facade must face east');
const site={x:fr.x,z:fr.z,angle:Math.atan2(east.nx,east.nz)};
oldCentreGrounds(new Group(),{y:height},site,data.features.filter(f=>f.kind==='path'&&f.points.length>1),{scale:{x:Math.max(.65,Math.min(1.6,fr.w/30)),z:Math.max(.65,Math.min(1.6,fr.d/17))}});
const model={scale:{x:Math.max(.65,Math.min(1.6,fr.w/30)),z:Math.max(.65,Math.min(1.6,fr.d/17))}};
const features=kind=>data.features.filter(f=>f.kind===kind);
count=0;
const restored=restoreOldCentreLandscape(new Group(),{y:height},site,model,features('path'),features('building'),features('road'),features('tree'),features('hedge'));
assert(restored.hedges.length>0||features('hedge').length>0,'No hedge geometry restored');
assert(restored.hedges.every(h=>h.voxelCount>0),'empty hedge run');
assert(restored.trees.every(t=>t.voxelCount>1),'empty tree canopy');
assert(count>0,'empty permanent landscape');
const synthetic=restoreOldCentreLandscape(new Group(),{y:(x,z)=>z*.05},{x:0,z:0,angle:0},{scale:{x:1,z:1}});
assert.equal(synthetic.hedges.length,2);
assert.equal(synthetic.trees.length,8);
console.log('Validated permanent landscaping:',restored.hedges.length,'hedge runs;',restored.trees.length,'mature trees;',restored.skipped.length,'conflicts or duplicates; mapped hedge ways:',features('hedge').length);
const olinProfile=profiles.find(p=>p.key==='olin'),olinFootprint=data.features.find(f=>String(f.id)===olinProfile.id&&f.kind==='building');
assert(olinFootprint,'Olin footprint missing');
const olinEdge=photoFront(olinFootprint.points,olinProfile);assert(olinEdge&&olinEdge.nx>.5,'Olin east face missing');
const olinBase=Math.max(...olinFootprint.points.map(([x,z])=>height(x,z)))+.06;
const olinEvidence=JSON.parse(fs.readFileSync('_site/building-evidence.json','utf8')).buildings[olinProfile.id];
const olinAccepted=compatibleLandmarkRoof(olinProfile,olinEvidence,olinBase,dem.referenceElevation);
const olin={id:olinProfile.id,p:olinFootprint.points,profile:olinProfile,photoEdge:olinEdge,baseY:olinBase,groundHeight:height,evidence:olinAccepted?olinEvidence:null,height:olinAccepted?Math.max(2.5,olinEvidence.eaveElevationM-dem.referenceElevation-olinBase):olinProfile.height};
count=0;buildOlinHall(olin);
assert(count>1000&&count<500000,'Olin voxel budget');
assert.equal(olin.olinAudit.eastColumns,6,'Olin entrance columns');
assert(olin.olinAudit.wingWindowBays>=4,'Olin east wing bays missing');
assert(olin.olinAudit.northDisplay,'Olin north display missing');
assert(olin.olinAudit.brickVoxels>1000,'Olin masonry missing');
const olinAudit={...olin.olinAudit,instances:count,wallHeightM:olin.height,roofAccepted:olinAccepted,eaveM:olinEvidence?.eaveM,peakM:olinEvidence?.peakM};
fs.writeFileSync('_site/olin-audit.json',JSON.stringify(olinAudit,null,2));
console.log('Olin Hall reconstruction audit:',JSON.stringify(olinAudit));
const expandedAudit=[];
for(const key of ['pearl','northside','nevin','sutcliffe']){
 const profile=profiles.find(p=>p.key===key),f=data.features.find(f=>String(f.id)===profile.id&&f.kind==='building');assert(f,key+' footprint missing');
 const edge=photoFront(f.points,profile);assert(edge,key+' facade missing');
 const baseY=Math.max(...f.points.map(([x,z])=>height(x,z)))+.06;
 const rec=JSON.parse(fs.readFileSync('_site/building-evidence.json','utf8')).buildings[profile.id];
 const accepted=compatibleLandmarkRoof(profile,rec,baseY,dem.referenceElevation);
 const n={id:profile.id,p:f.points,profile,photoEdge:edge,baseY,groundHeight:height,evidence:accepted?rec:null,height:accepted?Math.max(2.5,rec.eaveElevationM-dem.referenceElevation-baseY):profile.height};
 count=0;buildExpandedLandmark(n);
 assert(count>1000&&count<500000,key+' voxel budget '+count);
 assert(n.expandedAudit.entrance&&n.expandedAudit.windowOpenings>0&&n.expandedAudit.brickVoxels>1000,key+' masonry/entrance missing');
 if(key==='pearl'||key==='northside')assert(n.expandedAudit.tower,key+' tower missing');
 if(key==='pearl'||key==='sutcliffe')assert(n.expandedAudit.oculus,key+' circular window missing');
 if(key==='nevin')assert.equal(n.expandedAudit.porchColumns,4);
 expandedAudit.push({name:profile.name,...n.expandedAudit,instances:count,heightM:n.height,roofAccepted:accepted});
}
fs.writeFileSync('_site/expanded-landmarks-audit.json',JSON.stringify(expandedAudit,null,2));
console.log('Expanded landmark audit:',JSON.stringify(expandedAudit));
const elevation=site.lawnProfile.map(p=>({distanceM:p.distance,elevationM:Math.round((p.relativeY+dem.referenceElevation)*100)/100}));
const audit={orientationDegrees:site.angle*180/Math.PI,seal:site.seal,elevation,drop60m:Math.round((elevation[0].elevationM-elevation.at(-1).elevationM)*100)/100,source:dem.source,landscape:{hedgeRuns:restored.hedges.length,matureTrees:restored.trees.length,skippedTrees:restored.skipped.length,mappedHedges:features('hedge').length,source:restored.source}};
fs.writeFileSync('_site/old-centre-audit.json',JSON.stringify(audit,null,2));
console.log('Old Centre audit:',JSON.stringify(audit));

const inventory=JSON.parse(fs.readFileSync('_site/building-evidence.json','utf8'));
assert.equal(inventory.buildingCount,data.features.filter(f=>f.kind==='building').length);
let tested=0,fitted=0;const landmarkRoofs=[];
for(const [id,rec] of Object.entries(inventory.buildings)){
 if(!rec.roofGrid)continue;
 const grid=rec.roofGrid;
 assert(grid.runs.length>0&&grid.step>0&&grid.runs.every(r=>r.length===4&&r.every(Number.isFinite)&&r[2]>0),'invalid roof strips '+id);
 assert(rec.eaveM>=2.2&&rec.peakM>=rec.eaveM,'invalid height estimates '+id);
 const f=data.features.find(f=>String(f.id)===id&&f.kind==='building');assert(f);
 const baseY=Math.max(...f.points.map(([x,z])=>height(x,z)))+.06;
 const n={baseY,p:f.points,height:Math.max(2.5,rec.eaveElevationM-dem.referenceElevation-baseY),evidence:rec};
 let roofCount=0;
 const collector={box(...args){assert(args.slice(0,6).every(Number.isFinite));assert(args.slice(3,6).every(x=>x>0));roofCount++;}};
 assert(measuredRoof(collector,n,true)&&roofCount>0,'empty measured roof '+id);
 const roofModel=rec.roofModel;if(roofModel){assert(roofModel.validationMedianM<=.36&&roofModel.validationP90M<=.90);assert(roofModel.holdoutSamples>=4);assert(Math.abs(Math.hypot(...roofModel.axis)-1)<.001);assert(Number.isFinite(roofElevation(roofModel,...roofModel.center)));fitted++;}
 if(profiles.some(p=>p.id===id)){const profile=profiles.find(p=>p.id===id);const accepted=compatibleLandmarkRoof(profile,rec,baseY,dem.referenceElevation);let detailCount=0;const detail={box(...args){assert(args.slice(0,6).every(Number.isFinite));assert(args.slice(3,6).every(x=>x>0));detailCount++;}};assert(measuredRoof(detail,n,false)&&detailCount>0);landmarkRoofs.push({name:profile.name,accepted,model:roofModel?.family||'complex',detailCount});}
 tested++;
}
assert.equal(tested,inventory.lidarRoofCount);
assert.equal(fitted,inventory.fittedRoofCount);
console.log('Validated roof models:',fitted,'landmark roof decisions:',JSON.stringify(landmarkRoofs));
fs.writeFileSync('_site/roof-audit.json',JSON.stringify({fitted,complex:tested-fitted,unmeasured:inventory.buildingCount-tested,landmarks:landmarkRoofs},null,2));
console.log('Validated campus-wide evidence:',inventory.buildingCount,'footprints;',tested,'LiDAR-derived roof grids');
