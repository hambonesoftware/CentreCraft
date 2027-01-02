// Exercise the same landmark geometry generator against real mapped footprints.
// Renderer stubs validate geometry transforms without needing a GPU.
import fs from 'node:fs';
import {buildAcademic} from '../academic.mjs';
import {surveyGround} from '../facade.mjs';
import {oldPlan,buildOldCentre} from '../old-centre.mjs';
import assert from 'node:assert/strict';
let count=0;
class Group{constructor(){this.children=[];}add(x){this.children.push(x);}}
class Object3D{constructor(){this.position={set:(...a)=>this.pos=a};this.scale={set:(...a)=>this.scl=a};this.rotation={set:(...a)=>this.rot=a};}updateMatrix(){this.matrix=[...this.pos,...this.scl,...this.rot];}}
class InstancedMesh{constructor(geo,mat,n){this.instanceMatrix={};this.n=n;}setMatrixAt(i,m){assert(m.every(Number.isFinite),'nonfinite transform');assert(m.slice(3,6).every(x=>x>0),'invalid scale');count++;}}
const mock={BoxGeometry:class{},MeshStandardMaterial:class{},Group,Object3D,InstancedMesh};
let source=fs.readFileSync('campus.js','utf8').replace('./facade.mjs',new URL('../facade.mjs',import.meta.url).href)
 .replace('./academic.mjs',new URL('../academic.mjs',import.meta.url).href).replace("import * as THREE from 'three';","const THREE=globalThis.__mockThree;");
source+='\nexport {buildingBase,profiles,elevationSpecs,photoFront,buildAcademicHall,buildResidence,frame,oldCentreGrounds,measuredRoof,roofElevation,compatibleLandmarkRoof,restoreOldCentreLandscape,voxelHedge,oldCentreFrame,assembleOldCentre};';
globalThis.__mockThree=mock;
const {buildingBase,profiles,elevationSpecs,photoFront,buildAcademicHall,buildResidence,frame,oldCentreGrounds,measuredRoof,roofElevation,compatibleLandmarkRoof,restoreOldCentreLandscape,voxelHedge,oldCentreFrame,assembleOldCentre}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const data=JSON.parse(fs.readFileSync(process.argv[2]||'_site/campus-data.json','utf8'));
const dem=JSON.parse(fs.readFileSync('_site/terrain.json','utf8'));
const height=(x,z)=>{const u=Math.max(0,Math.min(dem.nx-1,(x-dem.x0)/dem.dx)),v=Math.max(0,Math.min(dem.nz-1,(z-dem.z0)/dem.dz));const i=Math.min(dem.nx-2,Math.floor(u)),j=Math.min(dem.nz-2,Math.floor(v)),a=u-i,b=v-j,k=j*dem.nx+i,g=dem.offsetCm;return ((g[k]*(1-a)+g[k+1]*a)*(1-b)+(g[k+dem.nx]*(1-a)+g[k+dem.nx+1]*a)*b)/100;};
const historic=data.features.find(f=>String(f.id)==='862174546');assert(historic);
const site=oldCentreFrame(historic.points,oldPlan);
assert(Math.sin(site.angle)>.97,'Old Centre must face east');
assert(Math.abs(site.width-43.08)<.4&&Math.abs(site.depth-22.24)<.4,'Check changes to the Old Centre footprint');
const model={position:{set(){}},rotation:{},scale:{x:site.sx,z:site.sz},userData:{}};
const pieces=[];
model.userData.rebuild=options=>{
  model.userData.audit=buildOldCentre((x,y,z,w,h,d,c,roll=0)=>{
    assert([x,y,z,w,h,d,roll].every(Number.isFinite)&&Math.min(w,h,d)>0,'invalid Old Centre geometry');
    pieces.push({x,y,z,w,h,d,c});
  },options);
};
site.baseY=Math.max(...historic.points.map(([x,z])=>height(x,z)))+.06;
const survey=JSON.parse(fs.readFileSync('_site/building-evidence.json','utf8')).buildings[historic.id];
assembleOldCentre(site,model,{data:dem,y:height},survey);
const old=model.userData.audit;
assert.equal(old.columns.filter(([,z])=>z>0).length,6);
assert.equal(old.columns.filter(([,z])=>z<0).length,4);
assert.equal(old.chimneys.length,6);
assert.equal(old.openings.length,38);
assert(old.eave<old.wingPeak&&old.wingPeak<old.peak);
assert(Math.abs(old.peak+site.baseY+dem.referenceElevation-survey.peakElevationM)<.001);
assert(Math.abs(old.eave+site.baseY+dem.referenceElevation-survey.eaveElevationM)<.001);
assert(pieces.length>12000&&pieces.length<45000);
const masonry=pieces.filter(b=>b.c==='#885d4b'||b.d===.07||b.w===.07);
for(const o of old.openings){
  const center=o.y+o.h*.42;
  const through=(b)=>Math.abs((o.end?b.z:b.x)-o.x)<(o.end?b.d:b.w)/2&&Math.abs(b.y-center)<b.h/2;
  const depth=b=>((o.end?b.x:b.z)-o.z)*o.side;
  assert(!masonry.some(b=>through(b)&&Math.abs(depth(b))<.25),'blocked opening at '+o.x+','+o.z);
  if(['sash','triple'].includes(o.kind))assert(pieces.some(b=>through(b)&&b.c==='#354851'&&depth(b)<-.14&&depth(b)>-.2),'missing recessed sash');
}
console.log('Validated Old Centre',site.width,site.depth,old.eave,old.peak,old.openings.length,pieces.length);
oldCentreGrounds(new Group(),{y:height},site,data.features.filter(f=>f.kind==='path'&&f.points.length>1),model);
const features=kind=>data.features.filter(f=>f.kind===kind);
count=0;
const restored=restoreOldCentreLandscape(new Group(),{y:height},site,model,features('path'),features('building'),features('road'),features('tree'),features('hedge'));
assert(restored.hedges.length>0||features('hedge').length>0,'No hedge geometry restored');
assert(restored.hedges.every(h=>h.voxelCount>0),'empty hedge run');
assert(restored.trees.every(t=>t.voxelCount>1),'empty tree canopy');
assert(count>0,'empty permanent landscape');
const synthetic=restoreOldCentreLandscape(new Group(),{y:(x,z)=>z*.05},{x:0,z:0,angle:0},{scale:{x:1,z:1}});
assert.equal(synthetic.hedges.length,4);
assert.equal(synthetic.trees.length,8);
console.log('Validated permanent landscaping:',restored.hedges.length,'hedge runs;',restored.trees.length,'mature trees;',restored.skipped.length,'conflicts or duplicates; mapped hedge ways:',features('hedge').length);
const academicGround=surveyGround(dem);
const roofEvidence=JSON.parse(fs.readFileSync('_site/building-evidence.json','utf8')).buildings;
for(const [key,pathId,span] of [['pearl','1363888869',27.48],['northside','1363914399',7],['bingham','1363914416',27.38],['olin','1363914396',44.73],['crounse','1363881584',15.1],['young','1363881605',16.08],['carnegie','1363881583',29.12],['breck','1363881602',20.60],['norton','1363909967',37.34],['roush','1363881589',72.4],['sutcliffe','1363914418',13.71]]){
 const profile=profiles.find(p=>p.key===key);
 const f=features('building').find(f=>String(f.id)===profile.id);
 assert(f,key+' footprint missing');
 const edge=photoFront(f.points,profile);
 assert(edge&&(['pearl','northside'].includes(key)?edge.nz>.97:key==='norton'?edge.nx<-.77&&edge.nz<-.57:['carnegie','roush'].includes(key)?edge.nx<-.97:['olin','breck','bingham'].includes(key)?edge.nx>.97:edge.nz<-.97),key+' entrance faces the wrong direction');
 assert(Math.abs(edge.len-span)<.4,key+' front split at path node');
 const baseY=buildingBase(academicGround,f.points,profile),rec=roofEvidence[profile.id];
 const accepted=compatibleLandmarkRoof(profile,rec,baseY,dem.referenceElevation);
 const n={id:profile.id,p:f.points,profile,photoEdge:edge,baseY,groundHeight:academicGround.y,
   evidence:accepted?rec:null,height:accepted?Math.max(2.5,rec.eaveElevationM-dem.referenceElevation-baseY):profile.height};
 count=0;buildAcademicHall(n);
 const a=n.academicAudit,[x,z]=a.entrance;
 const path=features('path').find(f=>String(f.id)===pathId);
 assert(path&&[path.points[0],path.points.at(-1)].some(([u,v])=>Math.hypot(x-u,z-v)<1.5),key+' entrance disconnected from path');
 assert(count>1000&&count<500000&&a.brickVoxels>1000,key+' voxel budget');
 assert(a.stairs>0&&(a.vents>0||a.dormers>0||a.towers>0)&&a.peak>n.height,key+' missing stairs or roof details');
 if(['pearl','northside','bingham'].includes(key)){
   assert(accepted&&a.windowOpenings>60&&a.doors>=2,key+' survey or fenestration');
   if(a.dormers){
     // Sample the emitted mesh in the site's horizontal coordinates. A sill
     // must overlap the actual hip below it, including on the setback wing.
     const sills=[],plates=[],color=key==='bingham'?0x3e4048:0x606465;
     buildAcademic(n,{box(x,y,z,w,h,d,c,angle){
       const u=x*Math.cos(angle)-z*Math.sin(angle),v=x*Math.sin(angle)+z*Math.cos(angle);
       if(c===0xf2ebdc&&h===.24&&[1.38,1.87].includes(Math.min(w,d)))sills.push({u,v,y,w,d});
       if(c===color&&w>2&&d>2)plates.push({u,v,y,w,h,d});
     }});
     assert.equal(sills.length,a.dormers);
     for(const sill of sills){
       const along=sill.d>sill.w;
       const supported=(u,v)=>plates.some(p=>Math.abs(p.u-u)<p.w/2&&Math.abs(p.v-v)<p.d/2&&Math.abs(p.y-sill.y)<.12+p.h/2);
       const seated=[-.5,.5].every(t=>supported(sill.u+(along?0:t*(sill.w-.06)),sill.v+(along?t*(sill.d-.06):0)));
       assert(seated,key+' unsupported dormer at '+JSON.stringify(sill));
     }
   }
   if(key==='bingham'){
     assert.equal(a.columns,4);
     assert.equal(a.dormers,14);
     assert.equal(a.frontDormers,6);
     assert(Math.abs(a.entryOffset+7.68)<.2);
   }else{
     assert.equal(a.towers,1);
     assert.equal(a.arches,1);
     assert(a.towerPeak>a.mainPeak);
     if(key==='pearl'){
       assert(a.oculus&&a.columns===6&&a.dormers===14);
       assert(a.westSteps>a.eastSteps&&a.eastSteps>0,'Check Pearl side door grades');
       assert(n.extraFootprint?.length>=4);
     }else assert(a.gables===4&&a.stairLights===2);
   }
 }else if(key==='norton'){
   assert.equal(a.piers,7);
   assert.equal(a.skylights,4);
   assert(a.doors>=4&&a.canopies===2);
 }else if(key==='roush'){
   assert(a.gables===2&&a.columns===4&&a.skylights===1);
   assert(n.extraFootprint?.length>10,'Roush bay needs a collision outline');
   const [u,v]=a.secondaryEntrance;
   assert(features('path').some(f=>String(f.id)==='1363881587'&&f.points.some(([x,z])=>Math.hypot(u-x,v-z)<.2)));
 }else if(key==='sutcliffe'){
   assert(a.oculus&&a.canopies===1&&a.windowOpenings>90);
   assert(a.stairs<=3,'Check north entrance grade');
 }else if(key==='olin'){
   assert.equal(a.eastColumns,6);
   assert.equal(a.wingWindowBays,4);
   assert(a.northDisplay&&a.doors===3,'Olin north display or entrance missing');
   assert.equal(a.roofWell,'U-shaped');
 }else if(key==='carnegie'){
   assert.equal(a.pilasters,4);
   assert.equal(a.arches,8);
   assert.equal(a.columns,2);
 }else if(key==='young'){
   assert.equal(a.columns,2);
   assert(a.oculus&&a.gables===1&&a.doors===3);
 }else if(key==='breck'){
   assert.equal(a.towers,1);
   assert.equal(a.dormers,8);
   assert.equal(a.arches,1);
 }else{
   assert.equal(a.columns,4);
   assert.equal(a.arches,5);
   assert.equal(a.gables,3);
   assert(a.frontEave>a.stackEave+3&&a.peak>a.frontEave,'Crounse roof hierarchy');
   assert.equal(a.roofWell,'Central');
 }
 const report={...a,instances:count,wallHeightM:n.height,roofAccepted:accepted,eaveM:rec?.eaveM,peakM:rec?.peakM};
 fs.writeFileSync('_site/'+key+'-audit.json',JSON.stringify(report,null,2));
 console.log(profile.name+' reconstruction audit',JSON.stringify(report));
}
const expandedAudit=[];
for(const key of ['nevin','cooper','lamotte','stevenson','caldwell','cheek','yerkes']){
 const profile=profiles.find(p=>p.key===key),f=data.features.find(f=>String(f.id)===profile.id&&f.kind==='building');assert(f,key+' footprint missing');
 const edge=photoFront(f.points,profile);assert(edge,key+' facade missing');
 const baseY=buildingBase(academicGround,f.points,profile);
 const rec=JSON.parse(fs.readFileSync('_site/building-evidence.json','utf8')).buildings[profile.id];
 const accepted=compatibleLandmarkRoof(profile,rec,baseY,dem.referenceElevation);
 const n={id:profile.id,p:f.points,profile,photoEdge:edge,baseY,groundHeight:height,evidence:accepted?rec:null,height:accepted?Math.max(2.5,rec.eaveElevationM-dem.referenceElevation-baseY):profile.height};
 count=0;
 if(edge.end)buildAcademicHall(n);
 else buildResidence(n);
 assert(count>1000&&count<500000,key+' voxel budget '+count);
 assert(n.expandedAudit.entrance&&n.expandedAudit.windowOpenings>0&&n.expandedAudit.brickVoxels>1000,key+' masonry/entrance missing');
 if(key==='nevin')assert.equal(n.expandedAudit.porchColumns,4);
 if(profile.doors){
   const a=n.expandedAudit;
   assert(accepted&&a.roofRuns===(key==='nevin'?2:1),key+' missing measured roof');
   assert.equal(a.doors.length,profile.doors.length,key+' entrance count');
   if(edge.end){
     const q=n.academicAudit;
     const expected={nevin:[30.15,1,0],caldwell:[37.57,2,2],cheek:[45.05,2,2],yerkes:[40.49,2,2]}[key];
     assert(Math.abs(edge.len-expected[0])<.2,key+' divided front');
     assert(q.footing<0&&f.points.every(([x,z])=>q.footing<height(x,z)-baseY),key+' exposed footing');
     assert.equal(q.porches,expected[1]);
     assert.equal(n.porches.length,q.porches);
     assert.equal(q.rearExits.length,expected[2]);
     assert.equal(q.doors,q.porches+q.rearExits.length);
     assert(q.landings.every(l=>l.count>0&&l.rise>0&&l.rise<=.17),key+' step rise');
     assert.equal(q.landings.length,q.doors);
     assert(q.roofRuns===a.roofRuns&&q.peak>n.height);
     if(key==='nevin'){
       assert(q.arches===1&&q.balusters>12&&q.stacks===2&&q.basement>5&&q.columns===4);
     }else{
       assert(q.panels>16&&q.dormers===2&&q.columns===4&&q.gables===2);
       for(const [x,z] of q.rearExits)assert(features('path').some(f=>f.points.some(([u,v])=>Math.hypot(x-u,z-v)<.2)),key+' rear access');
     }
     fs.writeFileSync('_site/'+key+'-audit.json',JSON.stringify({...q,instances:count,roofAccepted:accepted,wallHeightM:n.height},null,2));
     console.log(profile.name+' reconstruction audit',JSON.stringify(q));
   }
   for(const [x,z] of a.doors){
     assert(profile.doors.some(([u,v])=>Math.hypot(x-u,z-v)<.2),key+' door position');
     const distance=Math.min(...features('path').flatMap(f=>f.points.map(([u,v])=>Math.hypot(x-u,z-v))));
     const shortWalk=key==='lamotte'&&x<-105&&z<140;
     assert(distance<(shortWalk?4.6:.7),key+' disconnected path');
   }
   assert.equal(a.porchColumns,key==='nevin'?4:a.doors.length*2);
   assert.equal(a.gables,key==='nevin'?0:a.doors.length);
   assert(a.windowOpenings>=40&&a.windowOpenings<185);
 }
 expandedAudit.push({name:profile.name,...n.expandedAudit,instances:count,heightM:n.height,roofAccepted:accepted});
}
fs.writeFileSync('_site/expanded-landmarks-audit.json',JSON.stringify(expandedAudit,null,2));
fs.writeFileSync('_site/residence-audit.json',JSON.stringify(expandedAudit.filter(r=>r.doors),null,2));
console.log('Expanded landmark audit:',JSON.stringify(expandedAudit));
const elevation=site.lawnProfile.map(p=>({distanceM:p.distance,elevationM:Math.round((p.relativeY+dem.referenceElevation)*100)/100}));
const audit={model:{widthM:site.width,depthM:site.depth,estimatedEaveM:old.eave,estimatedRidgeM:old.peak,
  heightDatum:'above the modeled foundation',roofSource:site.roofSource,openings:old.openings.length,
  columnCentersLocalXZ:old.columns,chimneysLocalXZTop:old.chimneys,instances:pieces.length,
  caveat:'Footprint and roof heights are estimates. Bay dimensions, paired chimney positions, mirrored side windows, ornament and landscaping are interpreted.'},
  orientationDegrees:site.angle*180/Math.PI,seal:site.seal,elevation,drop60m:Math.round((elevation[0].elevationM-elevation.at(-1).elevationM)*100)/100,source:dem.source,landscape:{hedgeRuns:restored.hedges.length,matureTrees:restored.trees.length,skippedTrees:restored.skipped.length,mappedHedges:features('hedge').length,source:restored.source}};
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
