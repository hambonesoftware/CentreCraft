// Build a single, repeatable inspection record for every mapped and authored
// structure. The renderer reads the same effective recipes this command checks.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildCampus,inventory} from '../grounds.mjs';
import {oldPlan,buildOldCentre} from '../old-centre.mjs';
import {fitPlan,chooseFront,elevations,surveyGround} from '../facade.mjs';

const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const site='_site/', destination=site+'building-catalog.json';
const [cmd='build',id]=process.argv.slice(2);
if(cmd==='init'){
 const record=read(destination).buildings.find(b=>b.id===id||b.key===id);
 assert(record,'Use a building ID or visit key from the catalog');
 const {id:way,kind,front,dimensions}=record;
 const start={id:way,references:[],observed:'',assumptions:record.assumptions,
   expect:{width:dimensions.width,depth:dimensions.depth}};
 if(kind==='Procedural')start.recipe={frontEdge:front.i,floors:record.audit.floors,brick:'red',walls:{[front.i]:{panes:3}}};
 if(kind==='Family')start.recipe={heading:record.audit.heading,floors:record.audit.floors};
 fs.writeFileSync('buildings/'+way+'.json',JSON.stringify(start,null,2)+'\n',{flag:'wx'});
 console.log('Created buildings/'+way+'.json. Confirm orientation and record sources before editing.');
 process.exit(0);
}
assert.equal(cmd,'build','Use build or init ID');
const data=read(site+'campus-data.json'),evidence=read(site+'building-evidence.json');
const ground={...surveyGround(read(site+'terrain.json')),surface(){},ribbon(){},skirt(){}};
const imagery=fs.existsSync(site+'imagery-survey.json')?read(site+'imagery-survey.json'):null;
const extensions=new Map();
for(const file of fs.readdirSync('buildings').filter(n=>n.endsWith('.json'))){
 const item=read('buildings/'+file);
 assert.equal(item.id+'.json',file,'ID must match filename');
 for(const [label,url] of item.references||[])assert(label&&new URL(url).protocol==='https:','Use labeled HTTPS references');
 extensions.set(item.id,item);
}
// Use the browser's builders and height acceptance rules with lightweight mesh
// sinks. No WebGL context is needed for this stage of the check.
let instances=0;
class Object3D{
 constructor(){
   this.position={set:(...v)=>this.p=v};this.scale={set:(...v)=>this.s=v};this.rotation={set:(...v)=>this.r=v};
 }
 updateMatrix(){this.matrix=[...this.p,...this.s,...this.r];}
}
class InstancedMesh{
 constructor(){this.instanceMatrix={};}
 setMatrixAt(_,matrix){assert(matrix.every(Number.isFinite)&&matrix.slice(3,6).every(v=>v>0));instances++;}
}
globalThis.meshAudit={BoxGeometry:class{},MeshStandardMaterial:class{},Group:class{add(){}},Object3D,InstancedMesh};
const source=fs.readFileSync('campus.js','utf8').replace('./facade.mjs',new URL('../facade.mjs',import.meta.url).href)
 .replace('./academic.mjs',new URL('../academic.mjs',import.meta.url).href)
 .replace("import * as THREE from 'three';","const THREE=globalThis.meshAudit;")
 +'\nexport {buildingBase,profiles,elevationSpecs,photoFront,makeDetail,frame,dist,inside,residenceOutline,prepareBuilding,oldCentreFrame,assembleOldCentre,measuredRoof};';
const kit=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const b={box(...values){
 assert(values.every(v=>typeof v==='string'||Number.isFinite(v))&&values.slice(3,6).every(v=>v>0),'Invalid solid '+values);
 instances++;
}};
const additions=buildCampus({data,ground,evidence,b,...kit,catalog:extensions});
const buildings=data.features.filter(f=>f.kind==='building');
const all=new Map(buildings.map(f=>[String(f.id),f]));
assert.equal(all.size,buildings.length,'Duplicate mapped way');
const manual=new Map(additions.structures.map(s=>[s.id,s]));
for(const [id,s] of manual)if(!all.has(id))all.set(id,{id,points:s.p,tags:{}});
const paths=data.features.filter(f=>f.kind==='path'&&f.points.length>1)
 .flatMap(f=>[f.points[0],f.points.at(-1)]);
const solids=[...buildings.filter(f=>!additions.skipIds.has(String(f.id))).map(f=>f.points),...additions.obstacles];
const blockers=solids.map(p=>({p,box:kit.frame(p)}));
const blocked=(x,z)=>blockers.some(({p,box})=>Math.abs(x-box.x)+Math.abs(z-box.z)<box.w+box.d+2&&kit.inside(p,x,z));
const rows=[],round=x=>Math.round(x*100)/100;
const ids=new Set();
const namedGroups={commons:'Brockman Commons',greek:'Greek Park'};
const counts={};
function keys(obj,names){
 for(const key of Object.keys(obj))assert(names.includes(key),'Unknown setting '+key);
}
function settings(kind,o,p,front){
 keys(o,['id','references','observed','assumptions','expect','recipe','comparisons']);
 for(const [view,check] of Object.entries(o.comparisons||{})){
   assert(['front','right','rear','left','roof'].includes(view),'Unknown inspection view');
   assert(Number.isInteger(check.reference)&&o.references?.[check.reference]&&check.note?.trim(),'A comparison needs a reference and a finding');
 }
 const r=o.recipe||{};
 if(kind==='Family')keys(r,['heading','floors','bays','dormers']);
 else if(kind==='Procedural')keys(r,['frontEdge','floors','brick','walls']);
 else keys(r,[]);
 if(r.heading!=null)assert(Number.isFinite(r.heading)&&Math.abs(r.heading)<=360);
 if(r.brick)assert(['red','brown','buff'].includes(r.brick));
 for(const [k,max] of [['floors',10],['bays',49],['dormers',24]])if(r[k]!=null)
   assert(Number.isInteger(r[k])&&r[k]>=(k==='dormers'?0:1)&&r[k]<=max,'Invalid '+k);
 if(r.bays)assert(r.bays%2===1&&front.len/r.bays>2.1,'Check front bay spacing');
 for(const [key,wall] of Object.entries(r.walls||{})){
   assert(elevations(p).some(w=>String(w.i)===key),'Unknown edge '+key);
   keys(wall,['openings','bays','doorBay','columns','panes']);
   if(wall.openings)assert(wall.bays==null&&wall.doorBay==null,'Specify openings or automatic bays');
   if(wall.bays!=null)assert(Number.isInteger(wall.bays)&&wall.bays>=0&&wall.bays<80);
   if(wall.panes!=null)assert(Number.isInteger(wall.panes)&&wall.panes>=1&&wall.panes<=8);
   if(wall.columns!=null)assert([0,2,4,6].includes(wall.columns));
   if(wall.doorBay!=null)assert(Number.isInteger(wall.doorBay)&&wall.doorBay>=0&&wall.doorBay<wall.bays);
 }
}
function walkPosition(front,anchor,distance=12){
 const {nx,nz}=front;
 const [x,z]=anchor;
 for(const lateral of [0,1.5,-1.5,3,-3])for(const d of [distance,12,10,8,6,4,3,2]){
   const u=x+d*nx+lateral*nz,v=z+d*nz-lateral*nx;
   if(Math.abs(u)>558||v< -588||v>721||blocked(u,v))continue;
   // Avoid looking through an intervening structure.
   let clear=true;
   for(let j=1;j<d;j+=.75)if(blocked(x+(u-x)*j/d,z+(v-z)*j/d)){clear=false;break;}
   if(clear)return {x:round(u),z:round(v),yaw:Math.atan2(u-x,v-z)};
 }
 return null;
}
function describe(id,f){
 const extra=extensions.get(id)||{},profile=kit.profiles.find(q=>q.id===id);
 const family=inventory.find(q=>q[0]===id),group=additions.built.find(q=>q.id===id);
 const custom=manual.get(id),old=id==='862174546',replacement=id==='862174556';
 const kind=old||profile?'Landmark':family?'Family':custom||replacement?'Athletics':'Procedural';
 const name=custom?.name||profile?.name||family?.[2]||f.tags.name||
   (replacement?'Amend Field stands':namedGroups[group?.type]||'Building')+' · '+id;
 const p=custom?.p||(group?kit.residenceOutline(f.points):f.points);
 const baseY=kit.buildingBase(ground,p,profile),rec=evidence.buildings[id];
 const roof=rec?.roofGrid&&ground.data?{eave:round(rec.eaveElevationM-ground.data.referenceElevation-baseY),
   peak:round(rec.peakElevationM-ground.data.referenceElevation-baseY),shape:rec.roofModel?.family||'complex'}:null;
 const walls=elevations(p);
 let method='Design orientation',edge;
 if(profile||old)edge=kit.photoFront(p,profile||{bearing:273.5675});
 else if(group)edge=kit.photoFront(p,{bearing:-group.heading});
 else if(custom||replacement)edge=kit.photoFront(p,{bearing:-(custom?.front??Math.PI/2)*180/Math.PI});
 else{edge=chooseFront(p,paths,extra.recipe);method=edge.method;}
 const front=edge?.end?edge:walls.find(w=>w.i===edge?.i);
 if(edge?.end)method='Entrance aligned to path';
 assert(front,'No front elevation');
 settings(kind,extra,p,front);
 const fit=fitPlan(p,front.nx,front.nz);
 const dimensions={width:round(fit.width),depth:round(fit.depth)};
 const key=old?'old':profile?.key||family?.[1]||custom?.id||null;
 const refs=[...(extra.references||[])];
 if(profile?.photo)refs.push(['Exterior reference',profile.photo]);
 for(const [label,url] of kit.elevationSpecs[key]?.refs||[])if(url.startsWith('https://'))refs.push([label,url]);
 if(group?.type==='commons')refs.push(['Courtyard and residences','https://www.centre.edu/life/housing-dining/residence-halls']);
 const link=additions.sites.find(s=>s.key===key)?.url;
 if(link)refs.push(['Facility reference',link]);
 const references=refs.filter(([,url],i)=>refs.findIndex(r=>r[1]===url)===i);
 let height,anchor,audit={},usedRoof=false;
 instances=0;
 if(old){
   const fit=kit.oldCentreFrame(p,oldPlan);
   const model={scale:{x:fit.sx,z:fit.sz},rotation:{},position:{set(){}},userData:{
     rebuild(opt){this.audit=buildOldCentre(b.box,opt);}
   }};
   const a={...fit,baseY};kit.assembleOldCentre(a,model,ground,rec);
   height=a.height;usedRoof=!!a.roofSource;
   const g=model.userData.audit;
   audit={openings:g.openings.length,columns:g.columns.length,chimneys:g.chimneys.length,instances};
   anchor=[fit.x+front.nx*fit.depth/2,fit.z+front.nz*fit.depth/2];
 }else if(group){
   height=group.h+group.rise;usedRoof=!!roof;
   audit={family:group.type,floors:group.floors,heading:group.heading};
 }else if(custom||replacement){
   height=custom?.height||3.2;
 }else{
   const n=kit.prepareBuilding(f,ground,profile,evidence,imagery,{front,recipe:extra.recipe});
   usedRoof=!!n.evidence;
   height=Math.max(n.height,usedRoof?roof.peak:n.height+(n.pitched?n.roofRise:0));
   if(profile){
     kit.makeDetail(n);
     const g=n.academicAudit||n.expandedAudit||{};
     audit={instances,windows:g.windowOpenings,columns:g.porchColumns??g.eastColumns};
     if(n.academicAudit){
       height=g.peak;
       audit={instances,windows:g.windowOpenings,columns:g.columns,arches:g.arches,doors:g.doors,gables:g.gables,vents:g.vents,dormers:g.dormers,towers:g.towers,piers:g.piers,skylights:g.skylights,canopies:g.canopies,stacks:g.stacks,panels:g.panels,porches:g.porches,roofRuns:g.roofRuns};
     }
     anchor=n.academicAudit?.entrance||profile.doors?.find(([x,z])=>Math.abs((x-front.x)*front.nx+(z-front.z)*front.nz)<.28);
   }else{
     kit.makeDetail(n);
     const g=n.exteriorAudit;
     assert(g.masonry>0&&g.walls.length===walls.length);
     const door=g.doors.find(d=>d.edge===front.i);
     assert(door||front.len<2.25,'No door on entrance edge');
     if(door)anchor=[door.x,door.z];
     audit={instances,floors:g.floors,openings:g.sashes+g.doors.length,doors:g.doors.length,columns:g.columns};
     if(usedRoof)assert(kit.measuredRoof(b,n),'Roof could not be built');
   }
   assert(instances>0,'No geometry');
 }
 assert([fit.x,fit.z,dimensions.width,dimensions.depth,baseY,height].every(Number.isFinite)&&height>0);
 let walk=walkPosition(front,key==='roush'?[front.x,front.z]:anchor||[front.x,front.z],({nevin:15,caldwell:14,cheek:14,yerkes:14,pearl:19,northside:31,bingham:18,norton:22,roush:31,sutcliffe:19,crounse:22,olin:17,young:19,breck:15,carnegie:18})[key]??12);
 if(walk&&edge?.end)walk.pitch=({nevin:.21,caldwell:.205,cheek:.21,yerkes:.185,pearl:.23,northside:.16,bingham:.18,norton:.16,roush:.09,sutcliffe:.225,crounse:.245,young:.25,breck:.252,carnegie:.17})[key]??.2;
 if(!walk){
   for(const other of [...walls].sort((a,b)=>b.len-a.len)){
     walk=walkPosition(other,[other.x,other.z]);
     if(walk){walk.alternate=true;break;}
   }
 }
 if(walk)assert(!blocked(walk.x,walk.z),'Blocked inspection point');
 if(custom||group||replacement){
   instances=0;
   buildCampus({only:id,data,ground,evidence,b,...kit,catalog:extensions});
   assert(instances>0,'Empty standalone model');
   audit.instances=instances;
 }
 for(const [k,v] of Object.entries(extra.expect||{})){
   const actual=dimensions[k]??audit[k];
   assert(Number.isFinite(actual)&&Number.isFinite(v)&&Math.abs(actual-v)<=(k in dimensions ? .4 : 0),
     'Review '+k+' ('+actual+' vs '+v+')');
 }
 const warnings=[];
 if(p.some(([x,z])=>Math.abs(x)>560||z< -590||z>740))warnings.push('Footprint extends beyond the terrain grid');
 const comparisons=extra.comparisons||{};
 if(!references.length)warnings.push('Find an exterior photograph');
 if(method.startsWith('Inferred')||method==='Specified edge'&&!comparisons.front)warnings.push('Confirm the entrance wall');
 if(!usedRoof)warnings.push('Check roof height and shape');
 if(!walk||walk.alternate)warnings.push('Check the obstructed front approach');
 const inferred=extra.assumptions||kit.elevationSpecs[key]?.coverage||
   (custom||replacement?'Facility layout and visible details are estimates.':'Opening sizes, bay spacing and unseen elevations are estimated.');
 const origin=edge?.end&&profile?.doors?'quad.mjs':['pearl','northside','bingham'].includes(key)?'halls.mjs':['roush','norton','sutcliffe'].includes(key)?'centers.mjs':edge?.end?'academic.mjs':custom||replacement?'sports.mjs':old?'old-centre.mjs':group?'grounds.mjs':profile?'campus.js':'facade.mjs';
 return {id,name,key,kind,origin,source:custom||replacement?'Reconstructed venue':'OpenStreetMap',
   comparisons,observed:extra.observed||'',assumptions:inferred,recipe:extra.recipe,references,warnings,
   front:{...front,method},walk,dimensions,baseY:round(baseY),height:round(height),roof,usedRoof,
   center:[round(fit.x),round(fit.z)],points:p,audit};
}
for(const [id,f] of all){
 try{
   const record=describe(id,f);
   rows.push(record);ids.add(id);
   counts[record.kind]=(counts[record.kind]||0)+1;
 }catch(e){throw Error('Building '+id+' '+(f.tags.name||'')+' · '+e.message);}
}
for(const id of extensions.keys())assert(ids.has(id),'Missing footprint for profile '+id);
for(const p of kit.profiles)assert(ids.has(p.id),'Missing landmark '+p.name);
const stats={total:rows.length,mapped:buildings.length,byKind:counts,
  compared:rows.filter(r=>Object.keys(r.comparisons).length).length,references:rows.filter(r=>r.references.length).length,walk:rows.filter(r=>r.walk).length,alternate:rows.filter(r=>r.walk?.alternate).length};
fs.writeFileSync(destination,JSON.stringify({stats,buildings:rows})+'\n');
console.log('Building catalog',stats);
