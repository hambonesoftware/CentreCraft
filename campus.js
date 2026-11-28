import * as THREE from 'three';
const C={grass:0x829d60,road:0x838b8d,path:0xc1a58b,parking:0x92989a,green:0x91ac70,stone:0xe1d8c2,glass:0x344e59,dark:0x39464a,roof:0x6b7779};
const palette=[0xa76b52,0x9a5e49,0xb47a5d,0xab7056,0x94604b,0xb58164];
const leaves=[0x466b3f,0x597e48,0x749450,0x3c613c,0x67854a];
const geo=new THREE.BoxGeometry(1,1,1), mats=new Map();
function mat(color){if(!mats.has(color))mats.set(color,new THREE.MeshStandardMaterial({color,roughness:.92}));return mats.get(color);}
function batch(){const items=new Map();return {box(x,y,z,w,h,d,c,a=0){if(w<=0||h<=0||d<=0)return;if(!items.has(c))items.set(c,[]);items.get(c).push([x,y,z,w,h,d,a]);},finish(g,shadow=false){const o=new THREE.Object3D();for(const [c,rows] of items){const m=new THREE.InstancedMesh(geo,mat(c),rows.length);rows.forEach(([x,y,z,w,h,d,a],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,a,0);o.updateMatrix();m.setMatrixAt(i,o.matrix);});m.instanceMatrix.needsUpdate=true;m.castShadow=shadow;m.receiveShadow=true;g.add(m);}return g;}};}
function rng(seed){let x=Number(seed)||1;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};}
function inside(p,x,z){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;}return hit;}
function number(v){const n=parseFloat(v);return Number.isFinite(n)&&n>0?n:null;}
function bounds(p){const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);return {minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};}
function segmentDistance(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);}
function dist(p,x,z){let d=Infinity;for(let i=1;i<p.length;i++)d=Math.min(d,segmentDistance(x,z,p[i-1],p[i]));return d;}
function rows(p,step,fn){const b=bounds(p);for(let z=Math.floor(b.minZ/step)*step+step/2;z<b.maxZ;z+=step){const cross=[];for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,u]=p[i],[c,v]=p[j];if((u>z)!==(v>z))cross.push(a+(z-u)*(c-a)/(v-u));}cross.sort((a,b)=>a-b);for(let i=0;i+1<cross.length;i+=2){const l=Math.ceil((cross[i]-step/2)/step)*step+step/2,r=Math.floor((cross[i+1]-step/2)/step)*step+step/2;if(r>=l)fn(l,r,z);}}}
function frame(p){let longest=0,a=0;for(let i=1;i<p.length;i++){const dx=p[i][0]-p[i-1][0],dz=p[i][1]-p[i-1][1],len=Math.hypot(dx,dz);if(len>longest){longest=len;a=Math.atan2(dz,dx);}}const co=Math.cos(a),si=Math.sin(a);const local=p.map(([x,z])=>[x*co+z*si,-x*si+z*co]);const b=bounds(local);const u=(b.minX+b.maxX)/2,v=(b.minZ+b.maxZ)/2;return {x:u*co-v*si,z:u*si+v*co,a,w:b.maxX-b.minX,d:b.maxZ-b.minZ};}
function tree(b,x,z,id,detail){const random=rng(id),h=5+random()*4; b.box(x,h*.27,z,.45,h*.54,.45,0x775c43);const v=detail?.5:1,r=h*.28;for(let y=-r;y<=r;y+=v)for(let zz=-r;zz<=r;zz+=v){let extent=Math.sqrt(Math.max(0,r*r-y*y*.8-zz*zz));if(extent<v*.3)continue;const count=Math.max(1,Math.floor(extent*2/v));for(let i=0;i<count;i++){const xx=(i-(count-1)/2)*v;if(Math.hypot(xx,zz,y*.9)>r*(.9+random()*.12))continue;b.box(x+xx,h*.75+y,z+zz,v,v,v,leaves[Math.floor(random()*leaves.length)]);}}}
function makeDetail(n){const b=batch(),p=n.p,h=n.height,random=rng(n.id),pick=()=>palette[Math.floor(random()*palette.length)];
const floors=Math.max(1,Math.min(8,Math.round(h/3.4))),fh=h/floors;
const step=.5;rows(p,step,(l,r,z)=>b.box((l+r)/2,h/2,z,r-l+step,h,step,0x9b6550));
const pitched=n.pitched;rows(p,step,(l,r,z)=>{let last=-1,start=l;for(let x=l;x<=r+step*.1;x+=step){let roof= pitched?Math.min(n.roofRise,Math.floor(dist(p,x,z)*.48/.125)*.125):0; if(last<0){last=roof;start=x;}if(roof!==last){b.box((start+x-step)/2,h+last/2+.12,z,x-start,last+.24,step,C.roof);start=x;last=roof;}}b.box((start+r)/2,h+last/2+.12,z,r-start+step,last+.24,step,C.roof);});
for(let i=1;i<p.length;i++){const a=p[i-1],q=p[i],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);if(len<.55)continue;const ux=dx/len,uz=dz/len;let nx=-uz,nz=ux;if(inside(p,(a[0]+q[0])/2+nx*.2,(a[1]+q[1])/2+nz*.2)){nx=-nx;nz=-nz;}const angle=-Math.atan2(uz,ux);
const add=(u,y,w,hh,dep,col,out=0)=>b.box(a[0]+ux*u+nx*out,y,a[1]+uz*u+nz*out,w,hh,dep,col,angle);
add(len/2,.22,len,.44,.28,C.stone,.07);add(len/2,h-.12,len+.12,.24,.4,C.stone,.12);
const bay=Math.max(1,Math.round(len/2.65));const spacing=len/bay;const winW=Math.min(1.25,spacing*.56);
const brickRows=Math.ceil(h/.25),cols=Math.ceil(len/.5);
for(let j=0;j<brickRows;j++){const y=(j+.5)*h/brickRows,fi=Math.min(floors-1,Math.floor(y/fh)),local=y-fi*fh;for(let k=0;k<cols;k++){const u=(k+.5)*len/cols;const nearest=(Math.floor(u/spacing)+.5)*spacing;const windowGap=len>2.2&&Math.abs(u-nearest)<winW*.55&&local>fh*.24&&local<fh*.8;if(windowGap)continue;add(u,y,len/cols-.012,h/brickRows-.013,.19,pick(),.13);}}
for(let f=0;f<floors;f++){const y=f*fh+fh*.53,wh=Math.min(1.9,fh*.56);if(f>0)add(len/2,f*fh,len,.125,.27,0xc59c78,.15);if(len<2.2)continue;for(let k=0;k<bay;k++){const u=(k+.5)*spacing;const door=f===0&&i===n.entryEdge&&k===Math.floor(bay/2)&&len>5;const hh=door?Math.min(2.5,fh*.8):wh,cy=door?hh/2:y,w=door?Math.min(1.5,spacing*.7):winW;add(u,cy,w+.25,hh+.25,.18,C.stone,.22);add(u,cy,w,hh,.15,door?0x665b48:C.glass,.34);add(u,cy,w,.075,.09,C.stone,.43);add(u,cy,.065,hh,.09,C.stone,.43);add(u,cy-hh/2-.09,w+.36,.125,.35,C.stone,.28);if(door){add(u,.08,w+.8,.16,.7,C.stone,.45);add(u,hh+.2,w+.48,.22,.4,C.stone,.34);}}}}
return b.finish(new THREE.Group(),true);}
export async function loadCampus(scene,camera,controls,ui,oldBuilding){
const response=await fetch('./campus-data.json');if(!response.ok)throw Error('Campus map unavailable');const data=await response.json();if(!data.features?.length)throw Error('Campus map empty');
const group=new THREE.Group();scene.add(group);const base=batch(),trees=batch();base.box(0,-.65,0,1120,1.2,1180,C.grass);
function polygon(p,y,color){const s=new THREE.Shape();p.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();const m=new THREE.Mesh(new THREE.ShapeGeometry(s),mat(color));m.rotation.x=-Math.PI/2;m.position.y=y;m.receiveShadow=true;group.add(m);}
function road(p,width,y,c){for(let i=1;i<p.length;i++){const [x,z]=p[i-1],[a,b]=p[i];const len=Math.hypot(a-x,b-z);if(len<.05)continue;const angle=-Math.atan2(b-z,a-x);base.box((x+a)/2,y,(z+b)/2,len+.16,.04,width,c,angle);}}
const buildings=data.features.filter(f=>f.kind==='building'&&f.points.length>=4);
const [lat,lon]=data.origin;const hx=(-84.781667-lon)*111320*Math.cos(lat*Math.PI/180),hz=(lat-37.645556)*111132;
let old=buildings.find(f=>/^old centre( hall)?$/i.test(f.tags?.name||''));
if(!old){old=buildings.map(f=>({f,c:frame(f.points)})).filter(o=>o.c.w>=18&&o.c.d>=8&&o.c.w<55&&o.c.d<40).sort((a,b)=>Math.hypot(a.c.x-hx,a.c.z-hz)-Math.hypot(b.c.x-hx,b.c.z-hz))[0]?.f;if(old){const q=frame(old.points);if(Math.hypot(q.x-hx,q.z-hz)>65)old=null;}}
const nodes=[],named=[];let oldSite=null;
for(const f of data.features){const p=f.points,t=f.tags||{};if(!p?.length)continue;
if(f.kind==='road'||f.kind==='path'){road(p,f.kind==='path'?1.8:({primary:9,secondary:8,tertiary:7,residential:6,service:3.5}[t.highway]||5),f.kind==='path'?.05:.025,f.kind==='path'?C.path:C.road);continue;}
if(f.kind==='green'||f.kind==='parking'){polygon(p,.012,f.kind==='green'?C.green:C.parking);continue;}
if(f.kind==='tree'){tree(trees,p[0][0],p[0][1],f.id,false);continue;}
if(f.kind!=='building'||p.length<4)continue;
const fr=frame(p),{x,z}=fr;if(fr.w<1||fr.d<1)continue;
if(f===old&&oldBuilding){oldSite={x,z,angle:-fr.a,height:9,p,name:'Old Centre',estimated:true,match:t.name?'OSM name':'nearest historic coordinate'};let a=-fr.a;if(Math.sin(a)<0)a+=Math.PI;oldSite.angle=a;oldBuilding.position.set(x,0,z);oldBuilding.rotation.y=a;oldBuilding.scale.set(Math.max(.65,Math.min(1.6,fr.w/30)),1,Math.max(.65,Math.min(1.6,fr.d/17)));group.add(oldBuilding);named.push(oldSite);continue;}
const tagHeight=number(t.height),levels=number(t['building:levels']);const house=['house','residential','detached','apartments'].includes(t.building);const height=Math.min(40,Math.max(2.5,tagHeight||(levels?levels*3.3:house?6.5:9)));
const pitched=!['flat','skillion'].includes(t['roof:shape'])&&(house||Math.min(fr.w,fr.d)<22||!!t['roof:shape']);const roofRise=Math.min(4,Math.max(1.2,number(t['roof:height'])||Math.min(fr.w,fr.d)*.18));
let entryEdge=1,best=0;for(let i=1;i<p.length;i++){const d=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(d>best){entryEdge=i;best=d;}}
const n={id:f.id,p,x,z,height,pitched,roofRise,entryEdge,estimated:!tagHeight,name:t.name||'',detail:null};
const low=batch();rows(p,1,(l,r,z)=>{low.box((l+r)/2,height/2,z,r-l+1,height,1,0xa16a55);let start=l,last=-1;for(let x=l;x<=r+.01;x++){const y=pitched?Math.min(roofRise,Math.floor(dist(p,x,z)*.48/.5)*.5):0;if(last<0){start=x;last=y;}if(y!==last){low.box((start+x-1)/2,height+last/2+.15,z,x-start,last+.3,1,C.roof);start=x;last=y;}}low.box((start+r)/2,height+last/2+.15,z,r-start+1,last+.3,1,C.roof);});
for(let i=1;i<p.length;i++){const [a,b]=p[i-1],[c,d]=p[i];const len=Math.hypot(c-a,d-b);if(len<1)continue;const angle=-Math.atan2(d-b,c-a);let nx=-(d-b)/len,nz=(c-a)/len;if(inside(p,(a+c)/2+nx*.3,(b+d)/2+nz*.3)){nx=-nx;nz=-nz;}const floors=Math.max(1,Math.min(8,Math.round(height/3.4))),bays=Math.max(1,Math.round(len/3.2));for(let j=0;j<floors;j++)for(let k=0;k<bays;k++){if(len<2)continue;const t=(k+.5)/bays;low.box(a+(c-a)*t+nx*.54,(j+.55)*height/floors,b+(d-b)*t+nz*.54,Math.min(1.1,len/bays*.5),Math.min(1.55,height/floors*.5),.18,C.glass,angle);}low.box((a+c)/2,height-.15,(b+d)/2,len,.27,.32,C.stone,angle);}
n.low=low.finish(new THREE.Group());group.add(n.low);nodes.push(n);if(n.name)named.push(n);
}
base.finish(group);trees.finish(group);
if(!oldSite&&oldBuilding){oldSite={x:hx,z:hz,angle:Math.PI/2,height:9,name:'Old Centre (approximate position)',estimated:true,match:'historic coordinate only',p:[]};oldBuilding.position.set(hx,0,hz);oldBuilding.rotation.y=oldSite.angle;group.add(oldBuilding);named.push(oldSite);}
named.sort((a,b)=>a.name.localeCompare(b.name));ui.select.replaceChildren(new Option('Choose mapped landmark',''));named.forEach((n,i)=>ui.select.add(new Option(n.name,String(i))));
function focus(n,side=1){if(!n)return;const a=n.angle||0;controls.target.set(n.x,4,n.z);camera.position.set(n.x+Math.sin(a)*42*side+Math.cos(a)*12,19,n.z+Math.cos(a)*42*side-Math.sin(a)*12);controls.update();ui.status.textContent=n.name+' · '+(n===oldSite?'photo-referenced, placement '+n.match:'procedural façade; dimensions provisional');}
ui.select.onchange=()=>{if(ui.select.value!=='')focus(named[Number(ui.select.value)]);};
let tick=0;function update(pos){if(++tick%15!==0)return;const anchor=pos||camera.position;const ranked=nodes.map(n=>({n,d:Math.hypot(n.x-anchor.x,n.z-anchor.z)})).filter(o=>o.d<95&&camera.position.y<95&&camera.position.distanceTo(new THREE.Vector3(anchor.x,0,anchor.z))<160).sort((a,b)=>a.d-b.d).slice(0,6);const wanted=new Set(ranked.map(o=>o.n));let built=0;for(const n of nodes){if(wanted.has(n)){if(!n.detail&&built<1){n.detail=makeDetail(n);group.add(n.detail);built++;}if(n.detail){n.detail.visible=true;n.low.visible=false;}}else{n.low.visible=true;if(n.detail){n.detail.traverse(o=>{if(o.isInstancedMesh)o.dispose();});group.remove(n.detail);n.detail=null;}}}}
function blocked(x,z){return nodes.some(n=>Math.abs(x-n.x)<100&&Math.abs(z-n.z)<100&&inside(n.p,x,z))||(oldSite?.p?.length&&inside(oldSite.p,x,z));}
console.info('CentreCraft Old Centre placement:',oldSite?.match,oldSite?.x,oldSite?.z,'mapped buildings:',nodes.length);return {group,oldSite,buildingCount:nodes.length+(oldSite?1:0),update,blocked,focusOld(side=1){focus(oldSite,side);},show(){controls.maxDistance=1700;camera.far=3000;camera.updateProjectionMatrix();scene.fog.near=750;scene.fog.far=1800;camera.position.set((oldSite?.x||0)+100,105,(oldSite?.z||0)+130);controls.target.set(oldSite?.x||0,0,oldSite?.z||0);controls.update();ui.status.textContent='Mapped campus · zoom in for detailed voxel façades';}};
}
