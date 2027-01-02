import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {isolate,useLook} from './campus.js';
import {surveyGround} from './facade.mjs';
import {oldPlan,buildOldCentre} from './old-centre.mjs';
import * as grounds from './grounds.mjs';

const el=id=>document.getElementById(id);
const stage=el('stage'),canvas=stage.querySelector('canvas');
const text=(id,value)=>el(id).textContent=value;
const value=n=>n.toFixed(2)+' m';
const views={Orbit:[.55,.38],Front:[0,0],Right:[Math.PI/2,0],Rear:[Math.PI,0],Left:[-Math.PI/2,0],Roof:[0,Math.PI/2-.00001]};
const params=new URLSearchParams(location.search);
const access=async file=>{
 const r=await fetch('./'+file+'.json');
 if(!r.ok)throw Error('Missing '+file+'.json');
 return r.json();
};
function link(url,name){
 const a=document.createElement('a');a.href=url;a.textContent=name+' ↗';a.target='_blank';a.rel='noopener';
 el('evidence').append(a);
}
function plan(r){
 const svg=el('map'),[x,z]=r.center;
 svg.replaceChildren();
 const extent=Math.max(...r.points.map(([a,b])=>Math.max(Math.abs(a-x)/111,Math.abs(b-z)/56)));
 const project=([a,b])=>[128+(a-x)/extent,75+(b-z)/extent];
 function add(tag,attrs,label){
   const item=document.createElementNS(svg.namespaceURI,tag);
   for(const [k,v] of Object.entries(attrs))item.setAttribute(k,v);
   if(label)item.textContent=label;
   svg.append(item);
 }
 const pts=r.points.map(project);
 add('polygon',{points:pts.join(' ')});
 const [x1,y1]=pts[r.front.i-1],[x2,y2]=pts[r.front.end??r.front.i];
 add('line',{x1,y1,x2,y2});
 add('text',{x:244,y:19,'font-size':11,fill:'#214a40'},'N');
 add('path',{d:'M248 23L244 34L248 32L252 34Z',fill:'#214a40'});
 const bearing=(Math.atan2(r.front.nx,-r.front.nz)*180/Math.PI+360)%360;
 text('maptext','Gold edge '+r.front.i+(r.front.end?'–'+r.front.end:'')+' · Front faces '+['N','NE','E','SE','S','SW','W','NW'][Math.round(bearing/45)%8]+' · '+Math.round(bearing)+'°');
}
function summary(r,imagery){
 document.title=r.name+' · CentreCraft workshop';
 text('kind',r.kind+' / '+r.id);text('name',r.name);
 el('walk').hidden=!r.walk;el('walk').href='./?building='+r.id+'&view=walk';
 plan(r);
 text('orientation',r.source+' · '+r.front.method+'.'+(r.walk?.alternate?' Walk opens on an alternate side.':''));
 const {width,depth}=r.dimensions;
 const measures=[['Front span',value(width)],['Depth',value(depth)],['Height estimate',value(r.height)],['3D pieces',r.audit.instances.toLocaleString('en-US')]];
 el('measure').replaceChildren();
 for(const [label,n] of measures){
   const dl=document.createElement('div'),dt=document.createElement('span'),dd=document.createElement('strong');
   dt.textContent=label;dd.textContent=n;dl.append(dt,dd);el('measure').append(dl);
 }
 text('dimensions',r.roof?'LiDAR estimate · '+value(r.roof.eave)+' at the eave, '+value(r.roof.peak)+' at the upper surface. '+(r.usedRoof?'':'The model uses a separate height estimate.'):'Roof height requires confirmation.');
 el('evidence').replaceChildren();
 for(const [label,url] of r.references)link(url,label);
 if(!r.references.length)text('evidence','No exterior reference linked.');
 if(/^\d+$/.test(r.id))link('https://www.openstreetmap.org/way/'+r.id,'Mapped footprint');
 if(imagery?.buildings?.[r.id]?.image){
   const crop=imagery.buildings[r.id].image;
   const local=location.hostname==='localhost'||location.hostname==='127.0.0.1';
   link(local?new URL(crop,'https://hambonesoftware.github.io/CentreCraft/').href:crop,'Kentucky overhead image');
 }
 text('observation',r.observed);
 el('comparisons').replaceChildren();
 const missing=[];
 for(const face of ['front','right','rear','left','roof']){
   const comparison=r.comparisons?.[face];
   if(!comparison){missing.push(face);continue;}
   const p=document.createElement('p'),a=document.createElement('a');
   a.href=r.references[comparison.reference][1];a.target='_blank';a.rel='noopener';
   a.textContent=face[0].toUpperCase()+face.slice(1)+' reference ↗';
   p.append(a,comparison.note);el('comparisons').append(p);
 }
 if(missing.length){
   const note=document.createElement('p');
   note.textContent='Still to compare · '+missing.join(', ');
   el('comparisons').append(note);
 }
 text('assumptions',r.assumptions);
 el('checklist').replaceChildren();
 for(const item of r.warnings){
   const li=document.createElement('li');li.textContent=item;el('checklist').append(li);
 }
 const detail=Object.entries(r.audit).filter(([key])=>!['instances','heading'].includes(key)).map(([key,n])=>n+' '+key);
 text('generator',[r.origin,...detail].join(' · '));
}
async function workshop(){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const look=await import('./realism.mjs').then(m=>m.createLook(renderer,{stage:false})).catch(e=>{console.warn('Realistic finish unavailable, using plain boxes',e);return null;});
 if(look)useLook(look);
 const [catalog,data,terrain,evidence,imagery]=await Promise.all([
   access('building-catalog'),access('campus-data'),access('terrain'),access('building-evidence'),access('imagery-survey').catch(()=>null)
 ]);
 const env={data,ground:{...surveyGround(terrain),surface(){},ribbon(){},skirt(){}},evidence,imagery,grounds,oldPlan,buildOldCentre};
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,2000);
 scene.background=new THREE.Color(0xe6ebe7);
 const controls=new OrbitControls(camera,canvas);
 controls.enablePan=false;controls.minZoom=.48;controls.maxZoom=9;controls.maxPolarAngle=Math.PI*.5;
 const sun=new THREE.DirectionalLight(0xfff2dc,2.42);
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.017;
 const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.ShadowMaterial({opacity:.19}));
 shadow.rotation.x=-Math.PI/2;shadow.receiveShadow=true;
 const hemi=new THREE.HemisphereLight(0xe9f6ff,0xf4e5ce,1.8);scene.add(hemi,sun,shadow);
 look?.bench(scene,sun,hemi);
 const records=catalog.buildings.sort((a,b)=>Number(a.name.startsWith('Building ·'))-Number(b.name.startsWith('Building ·'))||a.name.localeCompare(b.name));
 const requested=params.get('id')||'old';
 let record=records.find(r=>r.id===requested||r.key===requested)||records[0];
 let matches,subject,box,view=Object.keys(views).find(v=>v.toLowerCase()===params.get('view'))||'Orbit';
 const render=()=>renderer.render(scene,camera);
 controls.addEventListener('change',render);
 controls.addEventListener('start',()=>{for(const b of el('views').children)b.setAttribute('aria-pressed','false');text('figure','Free orbit');});
 function pose(next){
   if(!subject)return;
   view=next;
   const [yaw,pitch]=views[view];
   const angle=Math.atan2(record.front.nx,record.front.nz)+yaw;
   const radius=box.getSize(new THREE.Vector3()).length();
   const w=stage.clientWidth,h=stage.clientHeight;
   renderer.setSize(w,h,false);
   camera.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(radius*2);
   camera.zoom=1;controls.target.set(0,0,0);camera.lookAt(0,0,0);camera.updateMatrixWorld();
   // Fit actual generated extents rather than nominal footprint dimensions.
   const projected=box.clone().applyMatrix4(camera.matrixWorldInverse);
   const size=projected.getSize(new THREE.Vector3());
   const half=.61*Math.max(size.y,size.x*h/w);
   Object.assign(camera,{left:-half*w/h,right:half*w/h,top:half,bottom:-half});
   camera.updateProjectionMatrix();
   sun.position.set(Math.sin(angle-.62),1.28,Math.cos(angle-.62)).multiplyScalar(radius);
   Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,far:radius*5});
   sun.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;
   controls.update();render();
   for(const b of el('views').children)b.setAttribute('aria-pressed',String(b.textContent===view));
   text('figure',view==='Orbit'?'Oblique view':view==='Roof'?'Roof plan':view+' elevation');
   history.replaceState(null,'','?id='+record.id+'&view='+view.toLowerCase());
   stage.dataset.ready=record.id+':'+view;
 }
 for(const v of Object.keys(views)){
   const button=document.createElement('button');button.textContent=v;button.onclick=()=>pose(v);el('views').append(button);
 }
 function select(r){
   stage.dataset.ready='';
   const index=matches.indexOf(r);
   el('prev').disabled=index<=0;el('next').disabled=index<0||index===matches.length-1;
   text('position',(index+1)+' / '+matches.length);
   el('empty').hidden=!!r;
   el('layout').hidden=!r;
   if(!r)return;
   el('choice').value=r.id;
   record=r;
   if(subject){
     scene.remove(subject);
     if(look)look.clear(subject);
     subject.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(look&&o.isMesh)o.geometry.dispose();if(o.userData.localFinish)o.material.dispose();});
   }
   subject=isolate(r,env);
   box=new THREE.Box3().setFromObject(subject);
   if(box.isEmpty())throw Error('Empty model for '+record.id);
   const center=box.getCenter(new THREE.Vector3());
   subject.position.sub(center);box.translate(center.negate());
   shadow.position.y=box.min.y-.015;scene.add(subject);
   summary(r,imagery);pose(view);
   el('note').hidden=true;
 }
 function filter(){
   const q=el('search').value.trim().toLowerCase(),f=el('filter').value;
   matches=records.filter(r=>(r.name+' '+r.id+' '+(r.key||'')).toLowerCase().includes(q)&&
     (!f||f===r.kind||f==='refs'&&r.references.length||f==='missing'&&!r.references.length||
       f==='compared'&&Object.keys(r.comparisons).length||f==='pending'&&!Object.keys(r.comparisons).length||
       f==='inferred'&&r.front.method.startsWith('Inferred')||f==='roof'&&!r.usedRoof));
   el('choice').replaceChildren(...matches.map(r=>new Option(r.name,r.id)));
   select(matches.includes(record)?record:matches[0]);
 }
 el('search').oninput=filter;el('filter').onchange=filter;
 el('choice').onchange=e=>select(matches.find(r=>r.id===e.target.value));
 for(const [id,d] of [['prev',-1],['next',1]])el(id).onclick=()=>select(matches[matches.indexOf(record)+d]);
 el('download').onclick=()=>{
   const link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));
   link.download='CentreCraft-'+record.id+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),500);
 };
 new ResizeObserver(()=>{if(stage.clientWidth)pose(view);}).observe(stage);
 filter();
}
workshop().catch(e=>{text('note','Unable to open the model. '+e.message);console.error(e);});
