import {fitPlan,buildExterior,surveyGround} from './facade.mjs';
import * as THREE from 'three';
const C={grass:0x829d60,road:0x838b8d,path:0xc1a58b,parking:0x92989a,green:0x91ac70,stone:0xe1d8c2,glass:0x344e59,dark:0x39464a,roof:0x6b7779};
const palette=[0xa76b52,0x9a5e49,0xb47a5d,0xab7056,0x94604b,0xb58164];
const leaves=[0x466b3f,0x597e48,0x749450,0x3c613c,0x67854a];
const geo=new THREE.BoxGeometry(1,1,1), mats=new Map();
function mat(color){if(!mats.has(color))mats.set(color,new THREE.MeshStandardMaterial({color,roughness:.92}));return mats.get(color);}
function batch(){const items=new Map();return {box(x,y,z,w,h,d,c,a=0,roll=0){if(w<=0||h<=0||d<=0)return;if(!items.has(c))items.set(c,[]);items.get(c).push([x,y,z,w,h,d,a,roll]);},finish(g,shadow=false){const o=new THREE.Object3D();for(const [c,rows] of items){const m=new THREE.InstancedMesh(geo,mat(c),rows.length);rows.forEach(([x,y,z,w,h,d,a,roll],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,a,roll);o.updateMatrix();m.setMatrixAt(i,o.matrix);});m.instanceMatrix.needsUpdate=true;m.castShadow=shadow;m.receiveShadow=true;g.add(m);}return g;}};}
function rng(seed){let x=Number(seed)||1;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};}
function inside(p,x,z){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;}return hit;}
function number(v){const n=parseFloat(v);return Number.isFinite(n)&&n>0?n:null;}
function bounds(p){const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);return {minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};}
function segmentDistance(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);}
function dist(p,x,z){let d=Infinity;for(let i=1;i<p.length;i++)d=Math.min(d,segmentDistance(x,z,p[i-1],p[i]));return d;}
function rows(p,step,fn){const b=bounds(p);for(let z=Math.floor(b.minZ/step)*step+step/2;z<b.maxZ;z+=step){const cross=[];for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,u]=p[i],[c,v]=p[j];if((u>z)!==(v>z))cross.push(a+(z-u)*(c-a)/(v-u));}cross.sort((a,b)=>a-b);for(let i=0;i+1<cross.length;i+=2){const l=Math.ceil((cross[i]-step/2)/step)*step+step/2,r=Math.floor((cross[i+1]-step/2)/step)*step+step/2;if(r>=l)fn(l,r,z);}}}
function frame(p){let longest=0,a=0;for(let i=1;i<p.length;i++){const dx=p[i][0]-p[i-1][0],dz=p[i][1]-p[i-1][1],len=Math.hypot(dx,dz);if(len>longest){longest=len;a=Math.atan2(dz,dx);}}const co=Math.cos(a),si=Math.sin(a);const local=p.map(([x,z])=>[x*co+z*si,-x*si+z*co]);const b=bounds(local);const u=(b.minX+b.maxX)/2,v=(b.minZ+b.maxZ)/2;return {x:u*co-v*si,z:u*si+v*co,a,w:b.maxX-b.minX,d:b.maxZ-b.minZ};}
function tree(b,x,z,id,detail){const random=rng(id),h=5+random()*4; b.box(x,h*.27,z,.45,h*.54,.45,0x775c43);const v=detail?.5:1,r=h*.28;for(let y=-r;y<=r;y+=v)for(let zz=-r;zz<=r;zz+=v){let extent=Math.sqrt(Math.max(0,r*r-y*y*.8-zz*zz));if(extent<v*.3)continue;const count=Math.max(1,Math.floor(extent*2/v));for(let i=0;i<count;i++){const xx=(i-(count-1)/2)*v;if(Math.hypot(xx,zz,y*.9)>r*(.9+random()*.12))continue;b.box(x+xx,h*.75+y,z+zz,v,v,v,leaves[Math.floor(random()*leaves.length)]);}}}

// Photo-referenced landmark profiles. Dimensions are inferred from footprints and visual proportions,
// not measured drawings. Headings are camera bearings from geotagged Wikimedia photographs.
// Entrance anchors use mapped path junctions. The west end of LaMotte's north
// walk stops short, so project that junction onto the second visible porch.
// Merge the nearly collinear boundary fragments before spacing bays or roofs.
const housingPage='https://www.centre.edu/life/housing-dining/residence-halls';
const quadPhotograph='https://www.centre.edu/sites/default/files/styles/editor_full/public/2022-09/1200x800_quad.jpg?itok=JRDYM1tW';
const residences=[
 ['nevin','Nevin Hall','113',270,[[-87.44,80.54]],'balcony',11.53],
 ['cooper','Cooper-Ganfield Hall','110',180,[[-78.79,114.07],[-64.05,114.12]],'pediment',10.84],
 ['lamotte','LaMotte-Tyler Hall','111',180,[[-93.60,133.73],[-108.5,134.03],[-108.34,146.09],[-93.19,145.78]],'pediment',10.35],
 ['stevenson','Stevenson-Vinson Hall','112',270,[[-115.20,104.34],[-115.20,119.42]],'pediment',10.74],
 ['caldwell','Acheson-Caldwell Hall','949',0,[[87.94,-184.79],[108.44,-184]],'paired',10.76],
 ['cheek','Cheek-Evans Hall','948',0,[[125.51,-205.14],[151.67,-203.46]],'paired',11.18],
 ['yerkes','Yerkes Hall','947',90,[[168.88,-194.45],[168.10,-177.21]],'paired',10.25]
].map(([key,name,id,bearing,doors,style,height])=>({
 key,name,id:'843198'+id,bearing,doors,style,height,floors:3,roof:style==='paired'?'gable':'hip',
 roofColor:style==='paired'?0x626467:0x727a7c,photo:style==='pediment'?quadPhotograph:housingPage
}));

function residenceOutline(p){
 const ring=p.slice(0,-1);
 const corners=ring.filter(([x,z],i)=>segmentDistance(x,z,ring[(i+ring.length-1)%ring.length],ring[(i+1)%ring.length])>.12);
 if(corners.length<4)return p;
 return [...corners,corners[0]];
}

function residenceRoof(b,n,edges,audit){
 const h=n.height,color=n.profile.roofColor;
 const rise=n.evidence?n.evidence.peakElevationM-n.evidence.eaveElevationM:n.profile.style==='paired'?2.2:3.15;
 const pitch=Math.max(1.1,Math.min(5,rise)),steps=Math.ceil(pitch/.11);
 // Local roof planes meet at the elbow of Nevin's two perpendicular wings.
 const long=edges.reduce((a,e)=>a.L>e.L?a:e);
 const runs=n.profile.key==='nevin'?edges.filter(e=>e.L>26):[long];
 audit.roofRuns=runs.length;
 audit.roofSource=n.evidence?'LiDAR eave and peak with photo-interpreted planes':'estimated planes';
 for(const e of runs){
  const {a,L,nx,nz,ux,uz}=e,ang=-Math.atan2(uz,ux);
  const depth=runs.length>1?(Math.abs(nx)>.5?13.4:13.14):
    Math.max(...n.p.map(([x,z])=>(a[0]-x)*nx+(a[1]-z)*nz));
  const put=(u,y,v,w,hh,d,c)=>b.box(a[0]+ux*u-nx*v,y,a[1]+uz*u-nz*v,w,hh,d,c,ang);
  const gable=n.profile.roof==='gable';
  for(let j=0;j<steps;j++){
   const t=j/steps,dy=pitch/steps,y=h+(j+.5)*dy;
   const D=(depth+.68)*(1-t);
   if(gable){
    // Masonry in the gable ends and a thin shingled surface on each slope.
    put(L/2,y,depth/2,L,dy,Math.max(.07,D-.53),0xa66c50);
    const band=(depth+.68)/(2*steps);
    for(const s of [-1,1])put(L/2,y+.085,depth/2+s*(D-band)/2,L+.49,dy+.105,band+.05,color);
   }else{
    const w=L+.64-depth*t;
    put(L/2,y,depth/2,w,dy+.002,D,color);
   }
  }
  if(!gable){
   for(const s of [-1,1]){
    if(runs.length>1 && edges.some(o=>o!==e&&o.L>26&&segmentDistance(...(s<0?e.a:e.c),o.a,o.c)<.2))continue;
    const u=s<0 ? .87:L-.87;
    const top=h+pitch*.69;
    put(u,h+pitch*.345,depth/2,.78,pitch*.69,1.44,0x925846);
    put(u,top,depth/2,.95,.17,1.6,0xc0ae91);
    for(const k of [-1,1])put(u,top+.097,depth/2+k*.35,.43,.045,.43,0x413936);
    audit.stacks++;
   }
  }else{
   for(const t of [.29,.72])put(L*t,h+pitch*.88,depth*.49,.21,pitch*.56,.21,0x5a5652);
  }
 }
}

// Assemble each exterior wall in its own metric frame. All glazing sits behind
// cut brick courses. Acheson-Caldwell and its neighbors use spandrel panels.
function buildResidence(n){
 const b=batch(),p=residenceOutline(n.p),h=n.height,profile=n.profile,paired=profile.style==='paired',nevin=profile.key==='nevin';
 const stone=0xd4c4ad,white=0xeee9dc,iron=0x353739,glass=0x364e56;
 const colors=paired?[0xaa7153,0xb47b57,0xb07b5d,0xab7457]:[0x994e3e,0x9c5443,0xa45642,0x98513d,0xa25c46];
 const random=rng(n.id),edges=[];
 const audit={entrance:false,doors:[],porchColumns:0,gables:0,windowOpenings:0,brickVoxels:0,stacks:0,style:profile.style};
 for(let i=1;i<p.length;i++){
  const a=p[i-1],c=p[i],dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L;
  let nx=-uz,nz=ux;
  if(inside(p,a[0]+ux*L/2+nx*.1,a[1]+uz*L/2+nz*.1)){nx=-nx;nz=-nz;}
  edges.push({a,c,L,ux,uz,nx,nz});
 }
 for(const e of edges){
  const {a,c,L,ux,uz,nx,nz}=e,ang=-Math.atan2(uz,ux);
  const point=(u,out)=>[a[0]+ux*u+nx*out,a[1]+uz*u+nz*out];
  const box=(u,y,w,hh,d,col,out=0)=>b.box(a[0]+ux*u+nx*out,y,a[1]+uz*u+nz*out,w,hh,d,col,ang);
  const entries=profile.doors.filter(([x,z])=>segmentDistance(x,z,a,c)<.18).map(([x,z])=>(x-a[0])*ux+(z-a[1])*uz).sort((a,b)=>a-b);
  const openings=[],fh=(h-.74)/3,doorWidth=nevin?2.02:1.64;
  function bay(u,w,from=0){
   for(let j=from;j<3;j++){
    const wh=paired?fh*.62:fh*.56,base=.59+j*fh+(paired ? .21:.23)*fh;
    openings.push({u,w,y:base,hh:wh});
    if(paired&&j>from)box(u,base-(fh-wh)/2,w+.14,fh-wh-.07,.13,white,.006);
   }
   if(!from&&!paired&&L>16&&Math.floor(u/3.5)%2===0)openings.push({u,w:.81,y:.14,hh:.51,basement:true});
  }
  for(const u of entries){
   openings.push({u,w:doorWidth,y:.48,hh:nevin?2.87:2.56,door:true});
   bay(u,paired ? .87:1.04,1);
  }
  // Use independent runs on either side of every mapped entry.
  const dividers=[0,...entries,L];
  for(let i=1;i<dividers.length;i++){
   const left=dividers[i-1]+(i===1 ? .38:1.57),right=dividers[i]-(i===dividers.length-1 ? .38:1.57);
   const count=Math.max(1,Math.round((right-left)/(paired?4.39:3.34)));
   const spacing=(right-left)/count;
   if(spacing<1.52)continue;
   for(let j=0;j<count;j++)bay(left+spacing*(j+.5),Math.min(paired?1.95:1.17,spacing*.61));
  }
  audit.windowOpenings+=openings.filter(o=>!o.door).length;
  const courses=Math.ceil(h/.148),dy=h/courses;
  for(let j=0;j<courses;j++){
   const y=(j+.5)*dy;
   const gaps=openings.filter(o=>o.y<y+dy/2&&o.y+o.hh>y-dy/2).sort((a,b)=>a.u-b.u);
   let start=0;
   for(const o of [...gaps,{u:L,w:0}]){
    const end=o.u-o.w/2;
    for(let x=start;x<end-.012;){
     const stop=Math.min(end,x+((j%2&&x===start) ? .16:.32));
     if(stop-x>.012){
      box((x+stop)/2,y,stop-x,dy,.32,colors[Math.floor(random()*colors.length)],-.159);
      audit.brickVoxels++;
     }
     x=stop;
    }
    start=o.u+o.w/2;
   }
  }
  for(const o of openings){
   const {u,w,y,hh,door,basement}=o,mid=y+hh/2;
   box(u,mid,w+.026,hh+.09,.08,glass,-.215);
   for(const s of [-1,1])box(u+s*w/2,mid,.093,hh+.14,.24,white,-.077);
   for(const yy of [y,y+hh])box(u,yy,w+.18,.16,.24,white,-.065);
   box(u,y-.077,w+.26,.13,.38,stone,.006);
   if(door){
    box(u,y+1.09,1.02,2.16,.104,white,-.118);
    for(const s of [-1,1])box(u+s*.55,y+1.11,.066,2.23,.14,white,-.119);
    box(u,y+2.2,w,.084,.16,white,-.092);
    for(let k=-2;k<=2;k++)box(u+k*.275,y+(hh+2.2)/2,.029,hh-2.2,.07,white,-.13);
    if(paired)box(u,y+1.47,.67,.98,.055,glass,-.047);
    box(u+.36,y+1.02,.065,.28,.11,0xb89957,-.016);
    for(const s of [-1,1]){
     box(u+s*.234,y+.47,.37,.72,.048,0xd6d0be,-.051);
     if(!paired)box(u+s*.234,y+1.53,.37,1.01,.048,0xd6d0be,-.051);
    }
    if(nevin)for(let j=-12;j<=12;j++){
     const t=j/12,hh=.54*(1-Math.sqrt(1-t*t))+.056;
     box(u+t*.98,y+o.hh-hh/2,.089,hh,.113,white,-.034);
    }
   }else{
    box(u,mid,w,.059,.13,white,-.097);
    const panes=paired?(w>1.3?2:1):basement?2:3;
    for(let k=1;k<panes;k++)box(u-w/2+k*w/panes,mid,paired ? .09:.027,hh,.104,white,-.101);
    if(!paired&&!basement)for(const k of [.25,.75])box(u,y+hh*k,w,.028,.09,white,-.101);
   }
  }
  box(L/2,h-.14,L+.14,.24,.39,white,-.01);
  box(L/2,h+.016,L+.44,.126,.68,white,.022);
  box(L/2,h+.10,L+.52,.075,.76,iron,.035);
  box(.17,h/2,.09,h,.115,iron,.073);
  for(const u of entries){
   const w=nevin?4.44:paired?3.6:3.14,depth=nevin?2.06:1.66,y=nevin?3.91:3.46;
   const [gx,gz]=point(u,depth+1.15),grade=Math.min(.09,(n.groundHeight?.(gx,gz)??n.baseY)-n.baseY);
   const steps=Math.max(2,Math.ceil((.48-grade)/.166));
   audit.entrance=true;audit.doors.push(point(u,0));
   // Low foundation planting inferred from the residence photographs.
   for(const side of [-1,1]){
    const center=u+side*(w/2+1.55);
    if(center<1.46||center>L-1.46||entries.some(q=>q!==u&&Math.abs(q-center)<3.65))continue;
    for(let i=-6;i<=6;i++)for(let k=-2;k<=2;k++){
     const t=(i/6.8)**2+(k/2.8)**2;
     if(t>1)continue;
     const offset=1.08+k*.24,pos=center+i*.217,[x,z]=point(pos,offset);
     const bottom=(n.groundHeight?.(x,z)??n.baseY)-n.baseY-.1;
     const H=.55+.62*Math.sqrt(1-t)+Math.floor(random()*3)*.034;
     box(pos,bottom+H/2,.224,H,.248,[0x435f38,0x526f38,0x577535,0x4d6b34][Math.floor(random()*4)],offset);
    }
   }
   box(u,(grade-.09)/2,w,1.11-grade,depth+.25,colors[0],depth/2);
   box(u,.45,w+.13,.13,depth+.37,stone,depth/2);
   for(let j=0;j<steps;j++){
    const rise=(.48-grade)*(steps-j)/steps;
    box(u,grade+rise/2-.09,w*.67,rise+.18,.301,stone,depth+.33+j*.30);
   }
   for(const s of [-1,1]){
    box(u+s*(w/2-.27),y/2+.2,.24,y-.34,.18,white,.09);
    for(const d of nevin?[.28,.41]:[.395]){
     const x=u+s*w*d;
     for(let k=-3;k<=3;k++)box(x,(y+.48)/2,2*Math.sqrt(.158**2-(k*.046)**2),y-.48,.047,white,depth+k*.046);
     for(const yy of [.58,y-.12])box(x,yy,.43,.15,.43,white,depth);
     audit.porchColumns++;
    }
    if(paired){
     for(let j=0;j<10;j++)box(u+s*w*.405,.98,.029,.93,.035,iron,.1+j*.15);
     box(u+s*w*.405,1.44,.073,.08,depth,iron,depth/2);
    }
   }
   box(u,y,w,.32,depth+.47,white,depth/2);
   box(u,y+.21,w+.26,.14,depth+.62,stone,depth/2);
   if(nevin){
    for(let j=0;j<=24;j++)box(u-w/2+w*j/24,y+.74,.049,.94,.062,white,depth+.16);
    box(u,y+1.2,w+.17,.116,.15,white,depth+.16);
    for(const s of [-1,1]){
     box(u+s*w/2,y+1.2,.13,.116,depth+.24,white,depth/2);
     for(let k=0;k<=10;k++)box(u+s*w/2,y+.74,.06,.94,.06,white,k*depth/10);
    }
   }else{
    for(let j=0;j<12;j++){
     const span=(w+.3)*(1-j/12);
     box(u,y+.3+j*.075,span,.08,depth+.64,profile.roofColor,depth/2);
     box(u,y+.3+j*.075,span,.08,.125,white,depth+.362);
    }
    box(u,y+.289,w+.29,.083,.245,stone,depth+.42);
    for(let j=-3;j<=3;j++)box(u+j*.091,y,.054,.107,.063,stone,depth+.246);
    if(paired)for(let j=-2;j<=2;j++)box(u,y+.58+j*.056,.33-j*j*.041,.043,.053,iron,depth+.436);
    audit.gables++;
   }
  }
 }
 residenceRoof(b,n,edges,audit);
 n.expandedAudit=audit;
 return b.finish(new THREE.Group(),true);
}

const profiles=[
...residences,
{"key":"pearl","name":"Pearl Hall","id":"843198944","bearing":65.623367371171,"height":9.5,"floors":3,"roof":"hip","roofColor":6647914,"photo":"https://commons.wikimedia.org/wiki/File:Pearl_Hall,_Centre_College,_West_Main_Street,_Danville,_KY_-_51972960335.jpg"},
{"key":"northside","name":"Northside Hall","id":"862174542","bearing":0,"height":10.5,"floors":3,"roof":"hip","roofColor":8292993,"photo":"https://grace-design.com/our-work/centre-college-northside-residence-hall"},
{"key":"sutcliffe","name":"Sutcliffe Hall","id":"339750625","bearing":191.35073839662,"height":12,"floors":3,"roof":"hip","roofColor":9081483,"photo":"https://commons.wikimedia.org/wiki/File:Sutcliffe_Hall,_Centre_College,_Walnut_Street,_Danville,_KY.jpg"},

{"key":"bingham","name":"Bingham Hall","id":"843198953","bearing":270,"photo":"https://www.centre.edu/life/housing-dining/residence-halls","height":7.25,"roofColor":4278093,"roof":"hip","floors":2},
{"key":"young","name":"Young Hall","id":"843198108","bearing":168.33,"photo":"https://commons.wikimedia.org/wiki/File:Young_Hall,_Centre_College.jpg","height":9,"roofColor":7107958,"roof":"hip","floors":2},
{"key":"breck","name":"Breckinridge Hall","id":"843198114","bearing":209.32,"photo":"https://commons.wikimedia.org/wiki/File:Breckinridge_Hall,_Centre_College,_Walnut_Street,_Danville,_KY_-_51972670814.jpg","height":10.5,"roofColor":6450802,"roof":"hip","floors":3},
{"key":"carnegie","name":"Old Carnegie","id":"843198109","bearing":189.27,"photo":"https://commons.wikimedia.org/wiki/File:Old_Carnegie,_Centre_College,_Walnut_Street,_Danville,_KY_-_51972976985.jpg","height":8.5,"roofColor":10834752,"roof":"hip","floors":2},
{"key":"norton","name":"Norton Center for the Arts","id":"338924391","bearing":149.7,"photo":"https://commons.wikimedia.org/wiki/File:Norton_Center_For_The_Arts,_Centre_College,_Walnut_Street,_Danville,_KY_-_51972698049.jpg","height":12,"roofColor":12227448,"roof":"flat","floors":3},
 {key:'crounse',name:'Crounse Hall / Grace Doherty Library',id:'338925810',match:/crounse|grace doherty/i,bearing:189.08,photo:'https://commons.wikimedia.org/wiki/File:Crounse_Hall,_Centre_College,_Walnut_Street,_Danville,_KY.jpg',height:11.5,style:'classical',camera:[37.644789,-84.780319]},
 {key:'olin',name:'Franklin W. Olin Hall',id:'843198115',match:/\bolin\b/i,bearing:274.09,photo:'https://commons.wikimedia.org/wiki/File:Franklin_W._Olin_Hall,_Centre_College,_Walnut_Street,_Danville,_KY.jpg',height:8.5,roof:'hip',roofColor:0x777a78,floors:2,style:'science',camera:[37.644869,-84.780617]},
 {key:'roush',name:'Roush Campus Center',id:'338924410',match:/roush campus center|^campus cent(er|re)$/i,bearing:90.02,photo:'https://commons.wikimedia.org/wiki/File:Roush_Campus_Center,_Centre_College,_College_Street,_Danville,_KY.jpg',height:10,style:'rotunda',camera:[37.645639,-84.780839]}
];
function photoFront(p,profile){const bearing=profile.bearing*Math.PI/180;const desiredX=-Math.sin(bearing),desiredZ=Math.cos(bearing);let best=null;
for(let i=1;i<p.length;i++){const a=p[i-1],q=p[i],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);if(len<2)continue;const ux=dx/len,uz=dz/len;let nx=-uz,nz=ux;if(inside(p,(a[0]+q[0])/2+nx*.25,(a[1]+q[1])/2+nz*.25)){nx=-nx;nz=-nz;}const facing=nx*desiredX+nz*desiredZ;if(facing<.5)continue;const score=len*facing*facing;if(!best||score>best.score)best={i,a,ux,uz,nx,nz,len,score};}return best;}
function photoArchitecture(b,n,edge){const h=n.height,{a,ux,uz,nx,nz,len}=edge,ang=-Math.atan2(uz,ux),W=C.stone,G=0x47636e,shadow=0xd0c7b4;
const box=(u,y,w,hh,dep,col,out=0)=>b.box(a[0]+ux*u+nx*out,y,a[1]+uz*u+nz*out,w,hh,dep,col,ang);
const q=.125;function arch(u,bottom,w,height,out=.43){const radius=w/2,stem=Math.max(.5,height-radius);for(let j=0;j<Math.ceil(radius/q);j++){const y=j*q,half=Math.sqrt(Math.max(0,radius*radius-y*y));box(u,bottom+stem+y+q/2,2*half+.22,q,.22,W,out);box(u,bottom+stem+y+q/2,2*half,q,.11,G,out+.15);}box(u,bottom+stem/2,w+.24,stem,.23,W,out);box(u,bottom+stem/2,w,stem,.12,G,out+.16);for(let j=1;j<4;j++)box(u-w/2+w*j/4,bottom+stem/2,.065,stem,.1,W,out+.24);for(let j=1;j<4;j++)box(u,bottom+stem*j/4,w,.065,.09,W,out+.24);box(u,bottom+height/2,.09,height,.1,W,out+.25);}
function window(u,bottom,w,height,out=.37){box(u,bottom+height/2,w+.22,height+.22,.2,W,out);box(u,bottom+height/2,w,height,.12,G,out+.13);for(let i=1;i<4;i++)box(u-w/2+w*i/4,bottom+height/2,.065,height,.09,W,out+.22);for(let i=1;i<3;i++)box(u,bottom+height*i/3,w,.065,.09,W,out+.22);}
function column(u,out,height,r=.35){const levels=Math.ceil(height/q);for(let j=0;j<levels;j++){const radius=r*(1-.13*j/levels);for(let iz=-Math.ceil(radius/q);iz<=Math.ceil(radius/q);iz++){const zz=iz*q,extent=Math.sqrt(Math.max(0,radius*radius-zz*zz));if(extent<q*.2)continue;box(u,.28+(j+.5)*q,Math.max(q,Math.round(2*extent/q)*q),q,q,W,out+zz);}}box(u,.14,r*2.7,.28,r*2.7,shadow,out);box(u,height+.36,r*2.7,.22,r*2.7,W,out);}
function pediment(u,w,y,out,depth,rise){for(let k=0;k<Math.ceil(rise/q);k++){const t=k*q/rise;box(u,y+(k+.5)*q,w*(1-t),q,depth,C.roof,out);box(u,y+(k+.5)*q,w*(1-t),q,.2,W,out+depth/2);if(t<.86)box(u,y+(k+.5)*q,Math.max(.125,w*(1-t)-.5),q,.13,shadow,out+depth/2+.11);}}
box(len/2,.28,len,.56,.36,shadow,.16);box(len/2,h-.24,len+.2,.48,.6,W,.22);
if(n.profile.key==='crounse'){
const center=len/2,pw=Math.min(17,len*.36),ph=h*.81;arch(center,.6,pw*.43,h*.74,.48);
for(let k=0;k<4;k++)column(center-pw*.44+k*pw*.88/3,2.1,ph-.3,.40);
box(center,ph+.2,pw+.7,.75,4.5,W,.55);box(center,ph+.66,pw+1,.22,4.8,shadow,.55);pediment(center,pw+1,ph+.77,.5,4.6,Math.min(3,pw*.19));
for(const sign of [-1,1]){const wing=(len-pw)/2;if(wing<2)continue;const count=Math.max(1,Math.round(wing/4));for(let k=0;k<count;k++){const u=center+sign*(pw/2+(k+.5)*wing/count);arch(u,.55,Math.min(2.8,wing/count*.7),h*.57);window(u,h*.70,Math.min(1.2,wing/count*.55),h*.19);}box(center+sign*(pw/2+wing/2),h*.67,wing,.19,.38,W,.3);}
for(let j=0;j<4;j++)box(center,.08+j*.12,pw+1.6,.16,3.7-j*.48,shadow,2.4-j*.23);
}else if(n.profile.key==='olin'){
const center=len/2,pw=Math.min(16,len*.46),ph=h*.50;const wing=(len-pw)/2;
for(const sign of [-1,1]){const count=Math.max(1,Math.round(wing/4.3));for(let k=0;k<count;k++){const u=center+sign*(pw/2+(k+.5)*wing/count);const w=Math.min(3.25,wing/count*.77);box(u,h*.48,w+.3,h*.58,.22,0xc5b49a,.31);window(u,h*.15,w,h*.22,.43);window(u,h*.62,w,h*.18,.43);}}
box(center,h*.65,pw,h*.17,.19,G,.35);for(let k=0;k<5;k++)window(center-pw*.4+k*pw*.2,.5,pw*.17,ph-.7,.4);
for(let k=0;k<4;k++)column(center-pw*.44+k*pw*.88/3,2.1,ph-.4,.25);
box(center,ph+.06,pw+.9,.62,4.4,W,.56);box(center,ph+.47,pw+1.2,.2,4.6,shadow,.56);for(let j=0;j<5;j++)box(center,.08+j*.12,pw+1.8,.16,4.0-j*.48,shadow,2.5-j*.23);

}else if(n.profile.key==='young'){
const center=len/2,pw=Math.min(12,len*.54),ph=h*.77,rise=Math.min(2.6,pw*.22);
for(const sign of [-1,1]){const wing=(len-pw)/2,count=Math.max(1,Math.round(wing/2.6));if(wing<1)continue;for(let k=0;k<count;k++){const u=center+sign*(pw/2+(k+.5)*wing/count);window(u,.8,Math.min(1.25,wing/count*.6),h*.29);window(u,h*.53,Math.min(1.25,wing/count*.6),h*.27);}}
box(center,h*.30,pw*.52,h*.59,.20,0xb6a58e,.38);window(center,h*.51,pw*.44,h*.23,.47);
for(let i=0;i<3;i++){box(center+(i-1)*pw*.14,h*.155,pw*.13,h*.31,.2,0x526c75,.55);box(center+(i-1)*pw*.14,h*.155,.075,h*.31,.12,W,.72);}
for(const sign of [-1,1]){box(center+sign*pw*.46,ph/2,pw*.13,ph,2.8,0xa66c52,1.3);column(center+sign*pw*.25,2.8,ph-.2,.37);}
box(center,ph+.18,pw+.5,.64,4.6,W,1.1);box(center,ph+.60,pw+.9,.22,4.8,W,1.1);pediment(center,pw+.9,ph+.71,1.1,4.8,rise);
const cy=ph+.71+rise*.40,rr=Math.min(.55,rise*.22);for(let j=-Math.floor(rr/q);j<=Math.floor(rr/q);j++){const dy=j*q,ww=2*Math.sqrt(Math.max(0,rr*rr-dy*dy));box(center,cy+dy,ww+.18,q,.16,W,3.62);box(center,cy+dy,ww,q,.13,G,3.72);}
box(center,cy,.06,rr*2,.09,W,3.83);box(center,cy,rr*2,.06,.09,W,3.83);
for(let j=0;j<6;j++)box(center,.08+j*.125,pw+2,.16,4.8-j*.54,shadow,3.0-j*.23);
}else if(n.profile.key==='breck'){
const tower=Math.min(6.4,len*.23),center=len*.48,th=h+2.2;
const bay=Math.max(3,Math.round(len/2.6)),spacing=len/bay;
for(let k=0;k<bay;k++){const u=(k+.5)*spacing;if(Math.abs(u-center)<tower*.5)continue;for(let f=0;f<3;f++){window(u,.75+f*h/3,Math.min(1.18,spacing*.61),h*.19,.48);box(u,.66+f*h/3,Math.min(1.5,spacing*.75),.13,.32,shadow,.55);}}
box(center,th/2,tower,th,2.3,0x9e624d,1.0);
for(let j=0;j<Math.ceil(th/.25);j++)for(let k=0;k<Math.ceil(tower/.5);k++)box(center-tower/2+(k+.5)*tower/Math.ceil(tower/.5),(j+.5)*th/Math.ceil(th/.25),tower/Math.ceil(tower/.5)-.012,th/Math.ceil(th/.25)-.012,.12,palette[(j+k*3)%palette.length],2.23);
window(center,.45,Math.min(1.65,tower*.42),2.55,2.38);window(center,h*.39,1.3,1.8,2.38);window(center,h*.67,1.3,1.8,2.38);
const rr=.52;for(let j=-4;j<=4;j++){const dy=j*q,ww=2*Math.sqrt(Math.max(0,rr*rr-dy*dy));box(center,h+.85+dy,ww+.19,q,.2,W,2.38);box(center,h+.85+dy,ww,q,.1,G,2.55);}
box(center,th+.12,tower+.45,.35,2.9,W,1.1);
const bw=tower*.61,bh=2.2;box(center,th+bh/2,bw,bh,bw,0xe2d9c6,1.1);for(let k=0;k<5;k++)box(center+(k-2)*bw*.15,th+bh*.54,.12,bh*.56,.12,0x48545a,1.1+bw/2+.08);box(center,th+bh+.10,bw+.4,.2,bw+.4,W,1.1);
for(let j=0;j<16;j++)box(center,th+bh+.25+j*q,(bw+.48)*(1-j/16),q,(bw+.48)*(1-j/16),0x657176,1.1);
const gableU=len*.17,gw=Math.min(len*.27,8.2);pediment(gableU,gw,h-.1,.35,2.2,2.2);arch(gableU,h+.28,1.25,1.1,1.61);
for(let k=0;k<3;k++){const u=len*(.62+.12*k);if(u>len-1)continue;box(u,h+.65,1.45,1.3,1.8,0xa46b53,-.15);arch(u,h+.2,.8,.95,.82);}
}else if(n.profile.key==='carnegie'){
const center=len/2,central=Math.min(len*.58,12),bw=central/3;
for(let i=0;i<4;i++){const u=center-central/2+i*bw;box(u,h*.49,.44,h*.87,.33,W,.45);box(u,h*.92,.73,.31,.49,W,.51);box(u,.42,.68,.34,.52,shadow,.50);}
for(let k=0;k<3;k++){const u=center+(k-1)*bw;if(k!==1)window(u,h*.35,bw*.7,h*.50,.54);}
for(const sign of [-1,1]){const u=center+sign*(central/2+(len-central)/4);const wing=(len-central)/2;if(wing>1.25){window(u,.62,Math.min(1.35,wing*.53),h*.27);arch(u,h*.46,Math.min(1.45,wing*.56),h*.33);}
for(let j=0;j<Math.floor(h/.55);j++)box(center+sign*(len/2-.28),(j+.5)*.55,j%2?.43:.65,.32,.23,W,.40);}
const pw=Math.min(5,central*.68);box(center,1.55,1.65,3.1,.22,0x59656c,.60);box(center,3.3,pw*.66,.32,.45,W,.70);for(const sign of [-1,1])column(center+sign*pw*.39,1.65,3.35,.27);box(center,3.88,pw+.3,.65,2.45,W,.85);box(center,4.24,pw+.55,.18,2.7,W,.85);for(let j=0;j<5;j++)box(center,.08+j*q,pw+.8,.16,2.6-j*.32,shadow,2.0-j*.13);
for(let u=.3;u<len;u+=.65)box(u,h+.04,.13,.3,.55,shadow,.18);
}else if(n.profile.key==='norton'){
const tan=0xc39c82,bronze=0xb29b60,glass=0x335b65,center=len/2,pw=Math.min(len*.76,25),ph=h*.52;
for(let u=center-pw/2+.65;u<center+pw/2;u+=1.3){box(u,ph/2,1.25,ph,.20,glass,.64);box(u,ph/2,.09,ph,.13,bronze,.81);box(u,ph*.32,1.24,.09,.13,bronze,.81);}
for(let k=0;k<3;k++){const u=center+(k-1)*pw*.29;column(u,2.9,ph-.36,.43);}
for(let j=0;j<6;j++)box(center,ph+(j+.5)*q,pw+.7+j*.22,q,4.0+j*.14,tan,1.4);
const ribbonY=ph+1.75;for(let u=center-pw/2+.55;u<center+pw/2;u+=1.1){box(u,ribbonY,1.07,1.65,.18,glass,3.18);box(u,ribbonY,.07,1.65,.11,bronze,3.30);}
box(center,ph+.9,pw+1.7,1.1,5.3,tan,1.0);for(let j=0;j<9;j++)box(center,ribbonY+1+(j+.5)*q,pw+1.6+j*.36,q,5.0+j*.25,tan,1.3);box(center,.12,pw+3,.24,6.5,shadow,3.1);
}else{
const center=len/2,pw=Math.min(17,len*.38),wing=(len-pw)/2,ph=h*.87;const bump=u=>1.0+2.3*Math.sqrt(Math.max(0,1-((u-center)/(pw/2))**2));
for(let u=center-pw/2;u<center+pw/2;u+=.25){const out=bump(u);box(u+.125,ph/2,.26,ph,Math.max(.3,out),0x9d6953,out/2);box(u+.125,ph+.22,.28,.65,.7,W,out+.05);box(u+.125,ph+.69,.29,.23,.9,shadow,out+.05);box(u+.125,.2,.27,.4,.6,W,out);}
for(let k=0;k<5;k++){const u=center-pw*.4+k*pw*.2,out=bump(u);window(u,.55,pw*.13,h*.36,out+.12);window(u,h*.53,pw*.13,h*.28,out+.12);}
for(let k=0;k<4;k++){const u=center-pw*.30+k*pw*.2;column(u,bump(u)+.55,ph-.27,.34);}
for(const sign of [-1,1]){const count=Math.max(1,Math.round(wing/3.5));for(let k=0;k<count;k++){const u=center+sign*(pw/2+(k+.5)*wing/count);const w=Math.min(2.15,wing/count*.73);window(u,.6,w,h*.34);window(u,h*.53,w,h*.25);box(u,h*.47,w+.22,.54,.25,W,.36);}}
for(let j=0;j<4;j++)for(let u=center-pw/2;u<center+pw/2;u+=.5)box(u,.08+j*.125,.51,.15,1.1,shadow,bump(u)+1.1-j*.2);
}
}


/** Bingham: full perimeter masonry shell; no opaque core behind openings.
 * The footprint is mapped. Photo fixes the two visible levels, portico, sash
 * windows, charcoal roof and dormers. Remaining elevations are inferred.
 */
function buildBingham(n){
 const b=batch(),p=n.p,h=n.height,v=.125,random=rng(n.id);
 const brick=[0x9a5e40,0x9e6446,0xaa6d4d,0x936044,0xb07957,0xa16a4c,0x986447],cream=0xe9e4d6,stone=0xc8c4b5,glass=0x364b54,roof=0x41474d;
 const choose=()=>brick[Math.floor(random()*brick.length)];
 const q=(x)=>Math.round(x/v)*v;
 const front=n.photoEdge?.i;
 let rear=0,score=-Infinity;
 for(let i=1;i<p.length;i++){if(i===front)continue;const a=p[i-1],c=p[i],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);if(len<.1)continue;let nx=-dz/len,nz=dx/len;if(inside(p,(a[0]+c[0])/2+nx*.25,(a[1]+c[1])/2+nz*.25)){nx=-nx;nz=-nz;}const value=len*(-nx*(n.photoEdge?.nx||1)-nz*(n.photoEdge?.nz||0));if(value>score){score=value;rear=i;}}
 for(let i=1;i<p.length;i++){
  const a=p[i-1],c=p[i],dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);if(L<.125)continue;
  const ux=dx/L,uz=dz/L;let nx=-uz,nz=ux;if(inside(p,(a[0]+c[0])/2+nx*.25,(a[1]+c[1])/2+nz*.25)){nx=-nx;nz=-nz;}const ang=-Math.atan2(uz,ux);
  const box=(u,y,w,hh,dep,col,out=0)=>b.box(a[0]+ux*u+nx*out,y,a[1]+uz*u+nz*out,w,hh,dep,col,ang);
  const center=L/2, isFront=i===front,isRear=i===rear,portico=isFront&&L>8, pw=Math.min(9.25,L*.34);
  const count=Math.max(1,Math.round(L/3)),spacing=L/count,winW=q(Math.min(1.0,spacing*.58));
  const openings=[];
  for(let k=0;k<count;k++){const u=q((k+.5)*spacing);if(u<.75||u>L-.75)continue;for(let f=0;f<2;f++){if(portico&&Math.abs(u-center)<pw*.38&&f===0)continue;if(isRear&&Math.abs(u-center)<1.3&&f===0)continue;openings.push({u,w:winW,bottom:q(.85+f*h/2),top:q(.85+f*h/2+1.75),door:false});}}
  if(portico||isRear&&L>5)openings.push({u:center,w:1.625,bottom:.25,top:2.875,door:true});
  const cuts=(u,y)=>openings.some(o=>u>o.u-o.w/2-.075&&u<o.u+o.w/2+.075&&y>o.bottom-.04&&y<o.top+.04);
  // Every visible course is genuine masonry geometry, with alternating bonds.
  for(let j=0;j<Math.ceil(h/v);j++){const bottom=j*v,hh=Math.min(v,h-bottom),y=bottom+hh/2;
   for(let start=j%2?-.125:0;start<L;start+=.25){let left=Math.max(0,start),right=Math.min(L,start+.25);if(right-left<.03)continue;const u=(left+right)/2;if(cuts(u,y))continue;box(u,y,right-left-.009,hh-.008,.375,choose(),-.1875);}
  }
  box(center,.17,L,.34,.42,stone,-.15);box(center,h-.13,L+.2,.25,.48,cream,-.08);box(center,h+.06,L+.32,.125,.60,cream,-.05);
  for(const o of openings){const hh=o.top-o.bottom,cy=(o.bottom+o.top)/2,w=o.w;
   // Glazing is set into the actual opening, not pasted on the outside.
   box(o.u,cy,w,hh,.075,o.door?0x6b6557:glass,-.24);
   for(const sign of [-1,1])box(o.u+sign*(w/2+.045),cy,.09,hh+.12,.24,cream,-.10);
   for(const y of [o.bottom,o.top])box(o.u,y,w+.18,.095,.24,cream,-.10);
   box(o.u,o.bottom-.09,w+.26,.125,.48,stone,.025);
   if(!o.door){box(o.u,cy,.045,hh,.09,cream,-.15);for(let m=1;m<6;m++)box(o.u,o.bottom+hh*m/6,w,.035,.09,cream,-.15);for(const sign of [-1,1])box(o.u+sign*w/4,cy,.035,hh,.09,cream,-.15);}
   else{box(o.u,cy,.065,hh,.09,cream,-.14);box(o.u,2.35,w,.09,.09,cream,-.14);for(const sign of [-1,1])box(o.u+sign*.12,1.25,.065,.065,.09,0xb49962,-.13);}
  }
  if(portico){
   const ph=h-.60,out=2.60;
   for(let k=0;k<4;k++){const u=center-pw*.43+k*pw*.86/3,rad=.375;
    for(let j=0;j<Math.ceil((ph-.5)/v);j++){const rr=rad*(1-.12*j/Math.ceil(ph/v));for(let dz=-Math.floor(rr/v);dz<=Math.floor(rr/v);dz++){const width=2*Math.sqrt(Math.max(0,rr*rr-(dz*v)**2));if(width<v*.2)continue;box(u,.42+(j+.5)*v,Math.max(v,q(width)),v,v,cream,out+dz*v);}}
    box(u,.24,1.0,.25,1.0,stone,out);box(u,ph-.04,.95,.22,.95,cream,out);
   }
   box(center,ph+.23,pw+.40,.54,3.8,cream,1.18);box(center,ph+.57,pw+.68,.15,4.05,stone,1.18);
   for(let k=0;k<Math.ceil(1.75/v);k++){const w=(pw+.68)*(1-k*v/1.75);box(center,ph+.7+(k+.5)*v,w,v,4.02,roof,1.18);box(center,ph+.7+(k+.5)*v,w,v,.18,cream,3.20);if(w>.5)box(center,ph+.7+(k+.5)*v,w-.4,v,.08,stone,3.31);}
   for(let j=0;j<4;j++)box(center,.06+j*v,pw+1.2,.15,3.9-j*.44,stone,2.0-j*.20);
  }
  if(isRear&&L>5){box(center,.06,Math.min(L*.8,14),.16,4.5,stone,2.0);for(let j=0;j<3;j++)box(center,.07+j*v,3.5,.15,1.9-j*.35,cream,1.05-j*.18);}
  // Dormers along both long roof slopes. Their positions on the rear are inferred.
  if((isFront||isRear)&&L>10){const dcount=Math.max(2,Math.round(L/6));for(let k=0;k<dcount;k++){const u=(k+.5)*L/dcount;if(portico&&Math.abs(u-center)<pw*.55)continue;
   const yy=h+1.05,dw=1.18,dormerDepth=1.6;
   box(u,yy,dw,1.6,dormerDepth,cream,-1.05);box(u,yy,.79,1.12,.12,glass,-.20);box(u,yy,.045,1.12,.08,cream,-.12);box(u,yy,.79,.045,.08,cream,-.12);
   for(let t=0;t<6;t++){box(u,yy+.8+(t+.5)*v,dw+.22-t*.18,v,dormerDepth+.2,roof,-1.05);box(u,yy+.8+(t+.5)*v,dw+.20-t*.18,v,.12,cream,-.17);}
  }}
 }
 // Roof is a stepped skin, not a solid prism: each horizontal strip follows
 // the mapped perimeter. Equal-height runs are merged to keep mobile GPU cost bounded.
 const rise=Math.min(3.2,n.roofRise+0.6),step=.25;
 rows(p,step,(l,r,z)=>{let start=l,last=-1;for(let x=l;x<=r+.001;x+=step){const y=Math.min(rise,Math.floor(dist(p,x,z)*.65/v)*v);if(last<0){start=x;last=y;}if(y!==last){b.box((start+x-step)/2,h+last+.08,z,x-start,.30,step,roof);start=x;last=y;}}b.box((start+r)/2,h+last+.08,z,r-start+step,.30,step,roof);});
 return b.finish(new THREE.Group(),true);
}


// Elevation records: observations and inference are separated; all distances in metres.
const elevationSpecs={
 ...Object.fromEntries(residences.map(r=>[r.key,{
   coverage:'Mapped footprint and entrances. Roof planes, porch details and window spacing interpreted.',
   refs:[['Centre residence halls',housingPage],['Overhead reference','./reference-images/'+r.id+'.jpg'],['Residence geometry','./residence-audit.json']]
 }])),

pearl:{"coverage":"Multiple front/oblique photographs; H-shaped footprint and tower confirmed; other elevations and dimensions estimated","refs":[["West Main Street oblique · geotagged Wikimedia","https://commons.wikimedia.org/wiki/File:Pearl_Hall,_Centre_College,_West_Main_Street,_Danville,_KY_-_51972960335.jpg"],["Second exterior angle","https://commons.wikimedia.org/wiki/File:Pearl_Hall,_Centre_College,_West_Main_Street,_Danville,_KY_-_51972395901.jpg"],["Tower and porch detail","https://commons.wikimedia.org/wiki/File:Pearl_Hall,_Centre_College,_West_Main_Street,_Danville,_KY_-_51972395731.jpg"],["College residence photographs","https://www.centre.edu/life/housing-dining/residence-halls"]]},
northside:{"coverage":"Architect's aerial and college exterior photographs; south approach inferred from campus map; rear details estimated","refs":[["Architect project gallery","https://grace-design.com/our-work/centre-college-northside-residence-hall"],["College residence information","https://www.centre.edu/life/housing-dining/residence-halls/northside-hall"],["Official campus map","https://www.centre.edu/documents/campus-map-accessibility-locations-2024"]]},
nevin:{"coverage":"College front photograph and historical exterior; entrance bearing inferred from campus map; rear details estimated","refs":[["College residence photographs","https://www.centre.edu/life/housing-dining/residence-halls"],["Historical exterior photograph","https://centre.omeka.net/items/show/1061"],["Official campus map","https://www.centre.edu/documents/campus-map-accessibility-locations-2024"]]},
sutcliffe:{"coverage":"Geotagged north elevation, architectural project description and athletic aerial; remaining elevations estimated","refs":[["Geotagged north elevation","https://commons.wikimedia.org/wiki/File:Sutcliffe_Hall,_Centre_College,_Walnut_Street,_Danville,_KY.jpg"],["College exterior photograph","https://sc.centre.edu/ency/s/sutcliffe.html"],["Athletics aerial","https://centrecolonels.com/facilities"],["Renovation architecture","https://schooldesigns.com/Projects/centre-college-the-college-centre/"]]},

  olin:{"refs":[["2021 contractor gallery · front, side and entrance","https://wehrconstructors.com/projects/centre-college-olin-hall/"],["Official Olin Hall exterior and north pendulum description","https://www.centre.edu/life/campus-and-community/academic-facilities/olin-hall"],["2022 geotagged front · Warren LeMay","https://commons.wikimedia.org/wiki/File:Franklin_W._Olin_Hall,_Centre_College,_Walnut_Street,_Danville,_KY.jpg"],["2023 twilight view · Centre College","https://www.centre.edu/news/centre-college-2026-accreditation-reaffirmation-sacscoc"],["Pendulum dedication · Centre College","https://www.centre.edu/news/centre-holds-dedication-ceremony-foucault-pendulum-olin-hall"],["Official video tour","https://www.youtube.com/watch?v=QnqVkHgbgdQ"]],"coverage":"Modern east façade and southwest oblique photo-referenced; north pendulum entrance documented, west and remaining dimensions inferred","floors":2,"wall":8.5,"spacing":{"front":5,"rear":4,"left":4,"right":4},"roofPitch":0.32,"roofRise":3.1,"brick":[11102801,11827808,9987149,11960677,11367256],"trim":15855075,"roof":7830136},
  "bingham": {
    "refs": [
      [
        "Front oblique · Centre College",
        "https://www.centre.edu/life/housing-dining/residence-halls"
      ],
      [
        "Mapped outline",
        "https://www.openstreetmap.org/way/843198953"
      ]
    ],
    "coverage": "Front oblique confirmed; remaining elevations inferred",
    "floors": 2,
    "wall": 7.25,
    "spacing": {
      "front": 2.85,
      "rear": 3.05,
      "left": 2.8,
      "right": 2.8
    },
    "roofPitch": 0.57,
    "roofRise": 3,
    "brick": [
      9986116,
      10840136,
      11366734,
      9788736,
      11565142
    ],
    "trim": 15328470,
    "roof": 4278093
  },
  "young": {
    "refs": [
      [
        "Official front and wing view",
        "https://www.centre.edu/life/campus-and-community/academic-facilities/young-hall"
      ],
      [
        "Autumn oblique · Centre College",
        "https://www.centre.edu/news/centre-test-optional-policy-college-admission"
      ],
      [
        "2022 exterior · PCN02WPS",
        "https://commons.wikimedia.org/wiki/File:Centre_College_Young_hall,_2022.jpg"
      ],
      [
        "2022 side view · PCN02WPS",
        "https://commons.wikimedia.org/wiki/File:Centre_College_Young_hall,_side_view_2022.jpg"
      ],
      [
        "Amphitheatre · PCN02WPS",
        "https://commons.wikimedia.org/wiki/File:Young_Hall_outdoor_amphitheatre,_Centre_College.jpg"
      ],
      [
        "2026 exterior · PCN02WPS",
        "https://commons.wikimedia.org/wiki/File:Young_Hall,_Centre_College.jpg"
      ]
    ],
    "coverage": "Multiple front/side views; rear and measurements inferred",
    "floors": 2,
    "wall": 9,
    "spacing": {
      "front": 2.9,
      "rear": 3.1,
      "left": 3.2,
      "right": 3.2
    },
    "roofPitch": 0.48,
    "roofRise": 3.1,
    "brick": [
      10906196,
      10444874,
      11893345,
      11103058
    ],
    "trim": 15657178,
    "roof": 6845300
  },
  "breck": {
    "refs": [
      [
        "2021 wide exterior · Warren LeMay",
        "https://commons.wikimedia.org/wiki/File:Breckinridge_Hall,_Centre_College,_Walnut_Street,_Danville,_KY.jpg"
      ],
      [
        "2021 tower detail · Warren LeMay",
        "https://commons.wikimedia.org/wiki/File:Breckinridge_Hall,_Centre_College,_Walnut_Street,_Danville,_KY_-_51972670814.jpg"
      ],
      [
        "2022 oblique · PCN02WPS",
        "https://commons.wikimedia.org/wiki/File:Breckinridge_Hall_exterior,_Centre_College,_May_2022.jpg"
      ],
      [
        "2026 exterior · PCN02WPS",
        "https://commons.wikimedia.org/wiki/File:Breckinridge_Hall,_Centre_College.jpg"
      ]
    ],
    "coverage": "Several modern obliques; rear and measurements inferred",
    "floors": 3,
    "wall": 10.5,
    "spacing": {
      "front": 2.75,
      "rear": 2.9,
      "left": 2.8,
      "right": 2.8
    },
    "roofPitch": 0.65,
    "roofRise": 3.4,
    "brick": [
      9591621,
      10314315,
      10775121,
      11235414
    ],
    "trim": 14735300,
    "roof": 6121579
  }
};
function buildSurveyShell(n){
 const spec=elevationSpecs[n.profile.key],b=batch(),p=n.p,v=.125,h=n.height,random=rng(n.id),cream=spec.trim,stone=0xc6bdab,glass=0x344b55;
 const quant=x=>Math.round(x/v)*v, brick=()=>spec.brick[Math.floor(random()*spec.brick.length)],front=n.photoEdge;
 const edges=[];
 for(let i=1;i<p.length;i++){const a=p[i-1],c=p[i],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);if(len<.125)continue;const ux=dx/len,uz=dz/len;let nx=-uz,nz=ux;if(inside(p,(a[0]+c[0])/2+nx*.25,(a[1]+c[1])/2+nz*.25)){nx=-nx;nz=-nz;}const dot=nx*(front?.nx??0)+nz*(front?.nz??1),cross=nx*(front?.nz??1)-nz*(front?.nx??0);const role=dot>.6?'front':dot<-.6?'rear':cross>0?'right':'left';edges.push({i,a,len,ux,uz,nx,nz,role});}
 const main=edges.find(e=>e.i===front?.i)||edges.reduce((a,c)=>a.len>c.len?a:c);
 const rear=edges.filter(e=>e.role==='rear').sort((a,c)=>c.len-a.len)[0];
 const key=n.profile.key,fh=h/spec.floors;
 for(const e of edges){const {a,len:L,ux,uz,nx,nz,role}=e,angle=-Math.atan2(uz,ux),mid=L/2,isMain=e===main,isRear=e===rear;
  const box=(u,y,w,hh,d,col,out=0)=>b.box(a[0]+ux*u+nx*out,y,a[1]+uz*u+nz*out,w,hh,d,col,angle);
  const portico=isMain&&key!=='breck'&&L>6, porchW=Math.min(key==='young'?12:9.25,L*(key==='young'?.65:.36)), tower=isMain&&key==='breck'&&L>7,towerW=Math.min(5.75,L*.24), towerU=L*.54;
  const count=Math.max(1,Math.round(L/spec.spacing[role])),spacing=L/count,open=[];
  function opening(u,bottom,w,hh,kind='sash'){u=quant(u);bottom=quant(bottom);w=Math.max(v,quant(w));hh=Math.max(v,quant(hh));if(u-w/2<.2||u+w/2>L-.2||bottom+hh>h-.12)return;open.push({u,bottom,w,hh,kind});}
  for(let k=0;k<count;k++){const u=(k+.5)*spacing;for(let f=0;f<spec.floors;f++){if(tower&&Math.abs(u-towerU)<towerW*.55)continue;if(portico&&Math.abs(u-mid)<porchW*.30)continue;if(isRear&&f===0&&Math.abs(u-mid)<1.35)continue;opening(u,.65+f*fh,Math.min(key==='young'?1.25:1.0,spacing*.55),Math.min(key==='breck'?1.85:1.75,fh*.56));}}
  if(portico){if(key==='young'){opening(mid,.20,Math.min(3.2,porchW*.40),2.55,'entry');opening(mid,fh+.35,Math.min(3.4,porchW*.44),2.1,'wide');for(const side of [-1,1])for(let f=0;f<2;f++)opening(mid+side*porchW*.31,.65+f*fh,1.0,1.8);}
    else{opening(mid,.25,1.75,2.65,'entry');for(const side of [-1,1])for(let f=0;f<2;f++)opening(mid+side*porchW*.30,.72+f*fh,1.0,1.75);opening(mid,fh+.7,1.0,1.75);}}
  if(isRear&&L>5)opening(mid,.20,1.65,2.6,'entry');
  // A full-thickness masonry shell is built in half-brick offsets, with real apertures.
  for(let j=0;j<Math.ceil(h/v);j++){const bottom=j*v,hh=Math.min(v,h-bottom),cy=bottom+hh/2;for(let start=j%2?-v:0;start<L;start+=2*v){const l=Math.max(0,start),r=Math.min(L,start+2*v);if(r-l<.035)continue;let segments=[[l,r]];for(const o of open){if(cy<=o.bottom||cy>=o.bottom+o.hh)continue;const lo=o.u-o.w/2,hi=o.u+o.w/2;segments=segments.flatMap(([aa,bb])=>bb<=lo||aa>=hi?[[aa,bb]]:[[aa,Math.min(bb,lo)],[Math.max(aa,hi),bb]].filter(([c,d])=>d-c>.025));}for(const [aa,bb] of segments)box((aa+bb)/2,cy,Math.max(.015,bb-aa-.008),hh-.006,.375,brick(),-.1875);}}
  box(mid,.18,L,.36,.42,key==='breck'?0xa9a69a:stone,-.14);box(mid,h-.13,L+.14,.25,.48,cream,-.04);box(mid,h+.06,L+.32,.125,.60,cream,-.04);
  if(key==='young')box(mid,fh+.12,L,.125,.30,stone,.02);
  for(const o of open){const cy=o.bottom+o.hh/2,entry=o.kind==='entry',wide=o.kind==='wide';
   box(o.u,cy,o.w,o.hh,.07,entry?(key==='young'?glass:0x82786a):glass,-.25);
   for(const sign of [-1,1])box(o.u+sign*(o.w/2+.045),cy,.09,o.hh+.12,.22,cream,-.10);
   for(const y of [o.bottom,o.bottom+o.hh])box(o.u,y,o.w+.16,.095,.23,cream,-.10);
   box(o.u,o.bottom-.07,o.w+.26,.125,.44,stone,.025);
   box(o.u,cy,.045,o.hh,.09,cream,-.14);
   if(entry){box(o.u,o.bottom+o.hh*.77,o.w,.065,.09,cream,-.14);for(const sign of [-1,1])box(o.u+sign*.14,o.bottom+1.0,.055,.12,.08,0xbca169,-.13);}
   else{for(let j=1;j<6;j++)box(o.u,o.bottom+j*o.hh/6,o.w,.035,.09,cream,-.14);for(const sign of [-1,1])box(o.u+sign*o.w/4,cy,.035,o.hh,.09,cream,-.14);if(wide)box(o.u,cy,.10,o.hh,.10,cream,-.13);}
   if(key==='breck')box(o.u,o.bottom+o.hh+.075,o.w+.34,.17,.44,stone,.03);
  }
  function column(u,out,top,r){for(let j=0;j<Math.ceil((top-.5)/v);j++){const radius=r*(1-.10*j/Math.ceil(top/v));for(let dz=-Math.floor(radius/v);dz<=Math.floor(radius/v);dz++){const width=2*Math.sqrt(Math.max(0,radius*radius-(dz*v)**2));if(width<v*.22)continue;box(u,.35+(j+.5)*v,Math.max(v,quant(width)),v,v,cream,out+dz*v);}}box(u,.22,r*2.7,.28,r*2.7,stone,out);box(u,top-.02,r*2.55,.24,r*2.55,cream,out);}
  function pediment(u,w,y,out,depth,rise,oculus=false){for(let j=0;j<Math.ceil(rise/v);j++){const yy=(j+.5)*v,ww=w*(1-j*v/rise);box(u,y+yy,ww,v,depth,spec.roof,out);box(u,y+yy,ww,v,.17,cream,out+depth/2);if(oculus){const dy=yy-rise*.42,r=.45;if(Math.abs(dy)<r){const span=2*Math.sqrt(r*r-dy*dy);box(u,y+yy,span+.16,v,.10,stone,out+depth/2+.11);box(u,y+yy,span,v,.07,glass,out+depth/2+.19);}}}}
  if(portico){const young=key==='young',ph=h-.65,depth=young?4.2:3.4,cols=young?2:4;
   for(let k=0;k<cols;k++)column(mid-porchW*(young?.24:.43)+k*porchW*(young?.48:.86)/(cols-1),depth*.82,ph-.2,young?.43:.36);
   if(young)for(const sign of [-1,1]){const u=mid+sign*porchW*.46;for(let j=0;j<Math.ceil(ph/v);j++)for(let k=0;k<Math.ceil(1.05/(2*v));k++)box(u-.5+(k+.5)*1.0/4,(j+.5)*v,.24,v-.008,depth*.87,brick(),depth*.39);box(u,.20,1.18,.40,depth*.90,stone,depth*.39);}
   box(mid,ph+.18,porchW+.50,.65,depth+.50,cream,depth*.40);box(mid,ph+.57,porchW+.85,.18,depth+.80,stone,depth*.40);pediment(mid,porchW+.85,ph+.68,depth*.40,depth+.80,young?2.5:1.75,young);
   for(let j=0;j<(young?6:4);j++)box(mid,.07+j*v,porchW+(young?2.5:1.2),.15,depth+.65-j*.46,stone,depth*.60-j*.16);
  }
  if(tower){const th=h+2.1,out=1.2;for(let j=0;j<Math.ceil(th/v);j++){for(let k=0;k<Math.ceil(towerW/(2*v));k++){const u=towerU-towerW/2+(k+.5)*towerW/Math.ceil(towerW/(2*v));const y=(j+.5)*v;const clear=Math.abs(u-towerU)<.7&&((y>.4&&y<2.85)||(y>fh+.65&&y<fh+2.4)||(y>2*fh+.65&&y<2*fh+2.4));if(!clear)box(u,y,towerW/Math.ceil(towerW/(2*v))-.009,v-.008,.36,brick(),out+1.0);}for(const sign of [-1,1])box(towerU+sign*towerW/2,(j+.5)*v,.32,v-.008,2.35,brick(),out);}
   for(const y of [1.63,fh+1.52,fh*2+1.52]){box(towerU,y,1.55,2.0,.18,cream,out+.96);box(towerU,y,1.33,1.78,.08,glass,out+1.08);box(towerU,y,.055,1.78,.07,cream,out+1.14);for(let k=1;k<6;k++)box(towerU,y-.89+k*1.78/6,1.33,.035,.07,cream,out+1.14);}
   const oy=h+.85;for(let j=-4;j<=4;j++){const dy=j*v,w=2*Math.sqrt(Math.max(0,.55**2-dy**2));box(towerU,oy+dy,w+.18,v,.20,cream,out+1.18);box(towerU,oy+dy,w,v,.09,glass,out+1.31);}
   box(towerU,th+.12,towerW+.5,.32,2.8,cream,out);const bw=towerW*.64;box(towerU,th+1.18,bw,2.12,bw,cream,out);for(let k=0;k<5;k++)box(towerU+(k-2)*bw*.16,th+1.2,.09,1.42,.12,0x566065,out+bw/2+.06);box(towerU,th+2.32,bw+.46,.22,bw+.46,cream,out);for(let j=0;j<16;j++){const w=(bw+.45)*(1-j/16);box(towerU,th+2.48+j*v,w,v,w,spec.roof,out);}
   const gu=L*.15,gw=Math.min(7.5,L*.28);pediment(gu,gw,h-.1,0,2.5,2.0,true);
  }
  if(key!=='young'&&(role==='front'||role==='rear')&&L>9){const dc=Math.max(1,Math.round(L/5.8));for(let k=0;k<dc;k++){const u=(k+.5)*L/dc;if(portico&&Math.abs(u-mid)<porchW*.55||tower&&Math.abs(u-towerU)<towerW*.7)continue;const yy=h+1.05,dw=1.15;box(u,yy,dw,1.55,1.7,cream,-1.04);box(u,yy,.75,1.10,.10,glass,-.14);box(u,yy,.04,1.10,.09,cream,-.08);box(u,yy,.75,.04,.09,cream,-.08);for(let j=0;j<6;j++){const w=key==='breck'?2*Math.sqrt(Math.max(.02,.72**2-(j*v*.9)**2)):dw+.25-j*.19;box(u,yy+.77+j*v,w,v,1.86,spec.roof,-1.04);box(u,yy+.77+j*v,w,v,.15,cream,-.12);}}}
  if(key==='young'&&role==='front'&&!isMain&&L>12)pediment(mid,Math.min(9,L*.5),h-.03,0,2.8,1.7,true);
  if(isRear&&L>5&&key==='bingham')box(mid,.05,Math.min(L*.78,13),.15,4.3,stone,2.0);
 }
 // Roof is fitted to the footprint, with quantized slopes and an actual exterior skin.
 const step=.25;if(!measuredRoof(b,n))rows(p,step,(l,r,z)=>{let start=l,last=-1;for(let x=l;x<=r+.001;x+=step){const y=Math.min(spec.roofRise,Math.floor(dist(p,x,z)*spec.roofPitch/v)*v);if(last<0){start=x;last=y;}if(y!==last){b.box((start+x-step)/2,h+last+.09,z,x-start,.30,step,spec.roof);start=x;last=y;}}b.box((start+r)/2,h+last+.09,z,r-start+step,.30,step,spec.roof);});
 return b.finish(new THREE.Group(),true);
}


// A measured first-return roof is a height-field proxy, not a facade survey.
// Render its quantized raster as contiguous voxel strips. Keep curated geometry
// intact until the discrepancy with the survey has been explicitly reviewed.
function roofElevation(model,x,z){
 const dx=x-model.center[0],dz=z-model.center[1],ax=model.axis[0],az=model.axis[1],hu=model.halfExtents[0],hv=model.halfExtents[1];
 const u=dx*ax+dz*az,v=-dx*az+dz*ax;
 let f=0;
 switch(model.family){
 case 'gable-long':f=Math.max(0,hv-Math.abs(v));break;
 case 'gable-short':f=Math.max(0,hu-Math.abs(u));break;
 case 'hip':f=Math.max(0,Math.min(hu-Math.abs(u),hv-Math.abs(v)));break;
 case 'shed-long':f=Math.max(0,Math.min(hu*2,u+hu));break;
 case 'shed-short':f=Math.max(0,Math.min(hv*2,v+hv));break;
 }
 return model.interceptElevationM+model.slope*f-model.datum;
}
function measuredRoof(b,n,solid=false){
 const g=n.evidence?.roofGrid;
 if(!g||!Array.isArray(g.runs)||!g.runs.length)return false;
 const color=n.profile?.roofColor||n.roofColor||C.roof,base=n.baseY||0;
 let built=0;
 const strip=(x,z,w,d,top,angle=0)=>{
  if(!Number.isFinite(top)||top<1.5||top>48||w<=0||d<=0)return;
  const bottom=Math.max(0,Math.min(n.height-.18,top-.18));
  if(solid&&bottom>0)b.box(x,bottom/2,z,w,bottom,d,0xa16a55,angle);
  b.box(x,(bottom+top)/2,z,w,top-bottom,d,color,angle);built++;
 };
 const model=n.evidence.roofModel;
 if(model&&n.p?.length>=4){
  // Build in the roof's own axes, rather than a stair-stepped north/east grid.
  // Detail uses 25 cm horizontal cells and 12.5 cm vertical terraces; no claim
  // that the native LiDAR has this resolution.
  const [ax,az]=model.axis,[cx,cz]=model.center,[hu,hv]=model.halfExtents;
  const step=solid?.75:.25,quant=solid?.25:.125,ang=-Math.atan2(az,ax);
  const nu=Math.ceil(2*hu/step),nv=Math.ceil(2*hv/step),du=2*hu/nu,dv=2*hv/nv;
  if(nu*nv<=220000){
   for(let j=0;j<nv;j++){
    const v=-hv+(j+.5)*dv;
    let first=-1,last=null;
    const flush=i=>{if(first<0)return;const u=-hu+(first+i)*du/2,x=cx+ax*u-az*v,z=cz+az*u+ax*v;strip(x,z,(i-first)*du,dv,last,ang);first=-1;last=null;};
    for(let i=0;i<nu;i++){
     const u=-hu+(i+.5)*du,x=cx+ax*u-az*v,z=cz+az*u+ax*v;
     if(!inside(n.p,x,z)){flush(i);continue;}
     const h=Math.round((roofElevation(model,x,z)-base)/quant)*quant;
     if(first<0){first=i;last=h;}else if(h!==last){flush(i);first=i;last=h;}
    }
    flush(nu);
   }
   if(built)return true;
  }
 }
 // Complex roofs retain the measured raster. At detail distance subdivide
 // its cells and interpolate only between observed, adjacent roof samples.
 if(!solid&&n.p?.length>=4){
  const samples=new Map();for(const [j,i,len,zq] of g.runs)for(let k=0;k<len;k++)samples.set(j+':'+(i+k),zq/4-base);
  if(samples.size<=25000){
   const step=g.step/2;
   for(const [key,h] of samples){
    const [j,i]=key.split(':').map(Number);
    for(const dz of [-.25,.25])for(const dx of [-.25,.25]){
     const x=g.x0+(i+dx)*g.step,z=g.z0+(j+dz)*g.step;if(!inside(n.p,x,z))continue;
     const x1=samples.get(j+':'+(i+Math.sign(dx)))??h,z1=samples.get((j+Math.sign(dz))+':'+i)??h,c=samples.get((j+Math.sign(dz))+':'+(i+Math.sign(dx)))??h;
     const interp=h*.5625+(x1+z1)*.1875+c*.0625;
     strip(x,z,step,step,Math.round(interp*8)/8);
    }
   }
   if(built)return true;
  }
 }
 for(const [j,i,len,zq] of g.runs)strip(g.x0+(i+(len-1)/2)*g.step,g.z0+j*g.step,len*g.step,g.step,zq/4-base);
 return built>0;
}
// Only accept a measured parametric roof for an existing photo-referenced
// landmark when its type and dimensions agree with the curated architecture.
// Towers, chimneys, pediments and dormers are still independent voxel assets.
function compatibleLandmarkRoof(profile,record,baseY,datum){
 if(!profile||!record?.roofGrid||!Number.isFinite(datum))return false;const m=record.roofModel;
 if(expandedKeys.has(profile.key)){const e=record.eaveElevationM-datum-baseY,r=record.peakElevationM-record.eaveElevationM;return record.interiorCoverage>=.80&&e>=4.5&&e<=20&&r>=0&&r<=9;}
 if(!m){const eave=record.eaveElevationM-datum-baseY,rise=record.peakElevationM-record.eaveElevationM;return ['young','breck','carnegie','crounse','olin','norton','roush'].includes(profile.key)&&record.interiorCoverage>=.85&&Math.abs(eave-profile.height)<=2.0&&rise>=0&&rise<=8;}
 const accepted={bingham:['hip'],young:['hip','flat','gable-long','gable-short'],breck:['hip','gable-long','gable-short'],carnegie:['hip'],norton:['flat'],crounse:['hip'],olin:['flat','hip','gable-long'],roush:['flat','hip']};
 const eave=m.eaveElevationM-datum-baseY,rise=m.ridgeElevationM-m.eaveElevationM;
 return (accepted[profile.key]||[]).includes(m.family)&&Math.abs(eave-profile.height)<=1.25&&rise<=5.5&&m.validationMedianM<=.30&&m.validationP90M<=.75;
}


// Olin Hall, modern 2021 renovation. Full masonry perimeter, photograph-derived
// east elevation layout, mapped outline, and measured roof where supported.
// Other elevations are explicitly estimates; north display location is documented.
function buildOlinHall(n){
 const b=batch(),p=n.p,h=n.height,random=rng(n.id),spec=elevationSpecs.olin,v=.125,
 trim=0xf0ede5,stone=0xc2ad94,glass=0x344f51,glassLight=0x9bbebc,rail=0x54443d,bronze=0x987e59;
 const facing=n.photoEdge||photoFront(p,n.profile);
 if(!facing)return buildSurveyShell(n);
 const fx=facing.nx,fz=facing.nz,rx=fz,rz=-fx;
 const project=([x,z])=>[x*rx+z*rz,x*fx+z*fz];
 const pp=p.map(project),u0=Math.min(...pp.map(q=>q[0])),u1=Math.max(...pp.map(q=>q[0])),fmax=Math.max(...pp.map(q=>q[1])),W=u1-u0,mid=(u0+u1)/2;
 const centerW=W*.36,half=centerW/2,wingW=(W-centerW)/2,base=Math.min(1.15,h*.13),lowerY=base+.20,lowerH=h*.25,upperY=h*.64,upperH=h*.19;
 const canopyY=h*.49,canopyDepth=2.6;
 const edges=[];
 for(let i=1;i<p.length;i++){
  const a=p[i-1],c=p[i],dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);if(L<.13)continue;
  const ux=dx/L,uz=dz/L;let nx=-uz,nz=ux;if(inside(p,(a[0]+c[0])/2+nx*.25,(a[1]+c[1])/2+nz*.25)){nx=-nx;nz=-nz;}
  const [ua,fa]=project(a),[uc,fc]=project(c),east=nx*fx+nz*fz>.75&&(fa+fc)/2>fmax-6;
  edges.push({i,a,c,L,ux,uz,nx,nz,ua,uc,fa,fc,east});
 }
 // East face spans all parallel, stepped footprint edges, not simply one edge.
 const central=edges.filter(e=>e.east&&Math.min(e.ua,e.uc)<=mid&&Math.max(e.ua,e.uc)>=mid).sort((a,b)=>b.L-a.L)[0]||edges.filter(e=>e.east).sort((a,b)=>b.L-a.L)[0];
 const north=edges.filter(e=>e.nz<-.75&&e.L>3).sort((a,b)=>b.L-a.L)[0];
 const frontAngle=-Math.atan2(rz,rx);
 const facade=(u,y,f,w,hh,d,c)=>b.box(rx*u+fx*f,y,rz*u+fz*f,w,hh,d,c,frontAngle);
 const panels=[];
 for(const side of [-1,1])for(let k=0;k<2;k++)panels.push(mid+side*(half+wingW*(k+.5)/2));
 const audit={eastColumns:0,wingWindowBays:0,northDisplay:false,brickVoxels:0,roofSource:n.evidence?'LiDAR-derived surface':'photo-inspired hip'};
 for(const e of edges){
  const {a,L,ux,uz,nx,nz,ua,uc,east}=e,ang=-Math.atan2(uz,ux),center=L/2;
  const box=(u,y,w,hh,d,c,out=0)=>b.box(a[0]+ux*u+nx*out,y,a[1]+uz*u+nz*out,w,hh,d,c,ang);
  const openings=[],cladding=[];
  const opening=(u,bottom,w,hh,kind='wing')=>{const l=Math.max(.08,u-w/2),r=Math.min(L-.08,u+w/2);if(r-l>.20&&bottom+hh<h-.25)openings.push({u:(l+r)/2,w:r-l,bottom,hh,kind});};
  const fromGlobal=(u,bottom,w,hh,kind)=>{if(Math.abs(uc-ua)<.1)return;opening((u-ua)/(uc-ua)*L,bottom,w*L/Math.abs(uc-ua),hh,kind);};
  if(east){
   fromGlobal(mid,base,centerW*.96,canopyY-base-.15,'atrium');
   fromGlobal(mid,h*.60,centerW*.96,h*.15,'ribbon');
   for(const u of panels){
    const w=Math.min(wingW*.36,5.8);
    if(u+w/2<Math.min(ua,uc)||u-w/2>Math.max(ua,uc))continue;
    fromGlobal(u,lowerY,w,lowerH,'wing');
    fromGlobal(u,upperY,w,upperH,'wing');
    const l=Math.max(0,Math.min((u-w/2-ua)/(uc-ua)*L,(u+w/2-ua)/(uc-ua)*L)),r=Math.min(L,Math.max((u-w/2-ua)/(uc-ua)*L,(u+w/2-ua)/(uc-ua)*L));
    if(r-l>.2){cladding.push({l,r,lo:lowerY+lowerH,hi:upperY});audit.wingWindowBays++;}
   }
  }else if(e===north){
   const w=Math.min(L*.57,8),hh=h*.74;
   opening(center,base*.55,w,hh,'pendulum');
   audit.northDisplay=true;
   for(const side of [-1,1]){const u=center+side*(w/2+(L-w)/4);for(const y of [lowerY,upperY])opening(u,y,Math.min((L-w)*.32,3),y===lowerY?lowerH:upperH);}
  }else{
   const count=Math.max(1,Math.round(L/4.6));
   for(let k=0;k<count;k++){const u=(k+.5)*L/count;for(const y of [lowerY,upperY])opening(u,y,Math.min(3.35,L/count*.67),y===lowerY?lowerH:upperH);}
  }
  // Concrete plinth is modeled as individual courses; the masonry has actual cutouts.
  for(let j=0;j<Math.ceil(h/v);j++){
   const y=j*v,hh=Math.min(v,h-y),cy=y+hh/2;if(hh<=.007)continue;
   for(let start=j%2?-v:0;start<L;start+=2*v){
    const l=Math.max(0,start),r=Math.min(L,start+2*v);if(r-l<.018)continue;
    let seg=[[l,r]];
    for(const o of openings){if(cy<=o.bottom||cy>=o.bottom+o.hh)continue;const lo=o.u-o.w/2,hi=o.u+o.w/2;seg=seg.flatMap(([a,b])=>b<=lo||a>=hi?[[a,b]]:[[a,Math.min(b,lo)],[Math.max(a,hi),b]].filter(([x,z])=>z-x>.016));}
    for(const [a,b] of seg){const u=(a+b)/2,panel=cladding.some(c=>u>=c.l&&u<=c.r&&cy>=c.lo&&cy<=c.hi),c=cy<base||panel?stone:spec.brick[Math.floor(random()*spec.brick.length)];box(u,cy,Math.max(.008,b-a-.006),hh-.006,.375,c,-.185);audit.brickVoxels++;}
   }
  }
  // Projecting limestone panels between the two wide windows on each wing.
  for(const c of cladding){const w=c.r-c.l,hh=c.hi-c.lo;if(hh>.1){box((c.l+c.r)/2,(c.lo+c.hi)/2,w,hh,.14,stone,.025);for(let k=1;k<3;k++)box(c.l+w*k/3,(c.lo+c.hi)/2,.025,hh,.025,0xb49d84,.11);}}
  for(let j=.35;j<base;j+=.36)box(center,j,L,.018,.025,0xad987f,.008);
  for(const [y,hh,d] of [[h-.30,.40,.33],[h-.07,.14,.48],[h+.04,.10,.62],[h+.14,.10,.76]])box(center,y,L+d*.25,hh,d,trim,.05);
  for(const o of openings){
   const cy=o.bottom+o.hh/2,w=o.w,hh=o.hh,large=o.kind!=='wing',pend=o.kind==='pendulum';
   box(o.u,cy,w,hh,.10,large?glass:glassLight,pend?-1.4:-.29);
   for(const sign of [-1,1])box(o.u+sign*(w/2+.055),cy,.11,hh+.19,.30,large?trim:stone,-.08);
   for(const y of [o.bottom,o.bottom+hh])box(o.u,y,w+.22,.11,.30,large?trim:stone,-.08);
   const cols=Math.max(2,Math.round(w/(large?1.2:.70)));
   for(let k=1;k<cols;k++)box(o.u-w/2+k*w/cols,cy,.055,hh,.09,trim,-.14);
   for(let k=1;k<(large?3:4);k++)box(o.u,o.bottom+k*hh/(large?3:4),w,.05,.09,trim,-.14);
   if(o.kind==='atrium'&&w>3){const dw=Math.min(1.8,w*.23),dh=Math.min(2.25,hh*.85),bottom=o.bottom;
    box(o.u,bottom+dh/2,dw+.17,dh+.12,.13,trim,-.05);for(const sign of [-1,1]){box(o.u+sign*dw/4,bottom+dh/2,dw*.44,dh-.15,.12,glass,.04);box(o.u+sign*.12,bottom+dh*.52,.04,.25,.07,bronze,.13);}box(o.u,bottom+dh/2,.065,dh,.07,trim,.12);
   }
   if(pend&&w>2){ // A small recessed interpretive display, not an interior reconstruction.
    box(o.u,o.bottom+.22,w*.67,.20,1.0,0xc1b9a5,-.65);
    box(o.u,o.bottom+hh*.56,.026,hh*.80,.026,bronze,-.70);
    const radius=.23,q=.055,by=o.bottom+hh*.17;
    for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)for(let k=-4;k<=4;k++)if(Math.hypot(i*q,j*q,k*q)<radius)box(o.u+i*q,by+j*q,q,q,q,0xc9a45e,-.7+k*q);
    for(let i=-8;i<=8;i++)for(let k=-8;k<=8;k++)if(Math.abs(Math.hypot(i*.075,k*.075)-.60)<.055)box(o.u+i*.075,o.bottom+.34,.075,.035,.075,bronze,-.70+k*.075);
   }
  }
 }
 if(central){
  const f=(central.fa+central.fc)/2,porchW=centerW+W*.035,front=f+canopyDepth,top=canopyY+.43;
  // Six columns as counted in the complete contractor photograph.
  for(let i=0;i<6;i++){
   const u=mid-porchW*.45+i*porchW*.90/5,r=.22;
   const bottom=base,shaft=Math.max(1.6,canopyY-base-.22),levels=Math.ceil(shaft/v);
   for(let j=0;j<levels;j++){const rr=r*(1-.08*j/levels);for(let k=-2;k<=2;k++){const zz=k*.095,ww=2*Math.sqrt(Math.max(0,rr*rr-zz*zz));if(ww>.035)facade(u,bottom+.14+(j+.5)*shaft/levels,front,ww,shaft/levels,.095,trim);}}
   facade(u,base+.075,front,.55,.15,.55,trim);facade(u,canopyY-.06,front,.57,.16,.57,trim);audit.eastColumns++;
  }
  for(const [y,hh,w,d] of [[canopyY+.13,.35,porchW,canopyDepth+.50],[canopyY+.38,.17,porchW+.25,canopyDepth+.72],[canopyY+.51,.12,porchW+.42,canopyDepth+.9]])facade(mid,y,f+canopyDepth/2,w,hh,d,trim);
  const steps=6,run=2.1,stepW=porchW*.84;
  // Foundation elevation differs from plaza: connect steps to local grade.
  const world=(u,f)=>[rx*u+fx*f,rz*u+fz*f];
  const grade=(u,f)=>{const [x,z]=world(u,f);return n.groundHeight?n.groundHeight(x,z)-(n.baseY||0):0;};
  const plaza=grade(mid,front+run),rise=Math.max(.4,base-plaza);
  facade(mid,(base+plaza)/2,f+canopyDepth/2,porchW,Math.max(.12,rise),canopyDepth,stone);
  for(let j=0;j<steps;j++){const yy=plaza+(j+1)*rise/steps,depth=run*(steps-j)/steps;facade(mid,(plaza+yy)/2,front+depth/2,stepW,Math.max(.08,yy-plaza),depth,0xd0c7b9);}
  // Four dark handrails, voxel stairs and accessible ramp on photo-left.
  for(const fraction of [-.46,-.15,.15,.46]){
   const u=mid+stepW*fraction;
   for(let j=0;j<=steps;j++){const ff=front+run-j*run/steps,yy=plaza+j*rise/steps;facade(u,yy+.45,ff,.045,.90,.045,rail);if(j<steps){for(let k=0;k<5;k++)facade(u,yy+.90+(k+.5)*rise/steps/5,ff-(k+.5)*run/steps/5,.052,.055,run/steps/5+.015,rail);}}
  }
  const rampLength=Math.min(wingW*.9,Math.max(5,rise*12)),rampU=mid-porchW/2-rampLength/2,rf=f+canopyDepth*.7;
  for(let j=0;j<Math.ceil(rampLength/.25);j++){
   const d=rampLength/Math.ceil(rampLength/.25),u=rampU-rampLength/2+(j+.5)*d,low=grade(u,rf),t=(j+.5)/Math.ceil(rampLength/.25),yy=low+(base-low)*t;
   facade(u,yy-.10,rf,d+.01,.20,1.55,stone);
   for(const side of [-1,1]){const f2=rf+side*.75;facade(u,yy+.9,f2,d+.01,.055,.055,rail);if(j%4===0)facade(u,yy+.45,f2,.045,.9,.045,rail);}
  }
  // Raised voxel inscription, using a compact 5x7 letter grid.
  const glyph={F:[31,16,16,30,16,16,16],R:[30,17,17,30,20,18,17],A:[14,17,17,31,17,17,17],N:[17,25,25,21,19,19,17],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],I:[31,4,4,4,4,4,31],W:[17,17,17,21,21,27,17],O:[14,17,17,17,17,17,14],H:[17,17,17,31,17,17,17],'.':[0,0,0,0,0,0,4]};
  const label='FRANKLIN W. OLIN HALL',q=Math.min(.045,porchW*.72/(label.length*6)),start=mid-label.length*6*q/2;
  for(let i=0;i<label.length;i++){const g=glyph[label[i]];if(!g)continue;for(let j=0;j<7;j++)for(let k=0;k<5;k++)if(g[j]&(1<<(4-k)))facade(start+(i*6+k+.5)*q,canopyY+.16+(6-j)*q,front+.28,q*.94,q*.94,.035,bronze);}
 }
 if(!measuredRoof(b,n)){rows(p,.25,(l,r,z)=>{let start=l,last=-1;for(let x=l;x<=r+.001;x+=.25){const y=Math.min(3.1,Math.floor(dist(p,x,z)*.32/v)*v);if(last<0){last=y;start=x;}if(y!==last){b.box((start+x-.25)/2,h+last+.1,z,x-start,.35,.25,spec.roof);start=x;last=y;}}b.box((start+r)/2,h+last+.1,z,r-start+.25,.35,.25,spec.roof);});}
 n.olinAudit=audit;return b.finish(new THREE.Group(),true);
}


const expandedKeys=new Set(['pearl','northside','sutcliffe',...residences.map(r=>r.key)]);
// Reconstruct the individual building families from a mapped perimeter.
// Front features follow photographs; window distribution on unobserved sides
// remains a declared inference, not an architectural survey.
function buildExpandedLandmark(n){
 if(n.profile.doors)return buildResidence(n);
 const key=n.profile.key,b=batch(),p=n.p,h=n.height,random=rng(n.id),v=.125;
 const trim=0xe9e7de,limestone=0xd5cabb,glass=0x435d65,dark=0x34474c;
 const colors=key==='northside'?[0xb16b52,0xa95e46,0xb97659,0xa7644f]:key==='sutcliffe'?[0x93634d,0x9c6a52,0xa47458,0x8d5d48]:[0xa86550,0xb47760,0xa1644e,0xad7056,0xb16d53];
 const floors=n.profile.floors||3,fh=h/floors;
 const front=n.photoEdge||photoFront(p,n.profile);
 const edges=[];
 for(let i=1;i<p.length;i++){const a=p[i-1],c=p[i],dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);if(L<.25)continue;const ux=dx/L,uz=dz/L;let nx=-uz,nz=ux;if(inside(p,(a[0]+c[0])/2+nx*.25,(a[1]+c[1])/2+nz*.25)){nx=-nx;nz=-nz;}edges.push({i,a,c,L,ux,uz,nx,nz});}
 // In an H-shaped footprint, the entrance is usually the recessed central edge,
 // not the longest side of a projecting wing.
 const face=edges.filter(e=>front&&e.nx*front.nx+e.nz*front.nz>.75);
 const candidates=face.length?face:edges,fr=frame(p);
 const main=[...candidates].sort((a,b)=>{const score=e=>Math.hypot((e.a[0]+e.c[0])/2-fr.x,(e.a[1]+e.c[1])/2-fr.z)+ (e.L<3?100:0)-(key==='sutcliffe'?e.L*.18:0);return score(a)-score(b);})[0];
 const audit={entrance:false,tower:false,oculus:false,porchColumns:0,gables:0,windowOpenings:0,brickVoxels:0,roofSource:n.evidence?'LiDAR-derived roof':'inferred roof'};
 for(const e of edges){
  const {a,L,ux,uz,nx,nz}=e,ang=-Math.atan2(uz,ux),mid=L/2,isMain=e===main;
  const box=(u,y,w,hh,d,c,out=0)=>b.box(a[0]+ux*u+nx*out,y,a[1]+uz*u+nz*out,w,hh,d,c,ang);
  const open=[];
  function aperture(u,y,w,hh,kind='window'){const l=Math.max(.12,u-w/2),r=Math.min(L-.12,u+w/2);if(r-l>.20&&y>=0&&y+hh<h-.14){open.push({u:(l+r)/2,y,w:r-l,hh,kind});audit.windowOpenings++;}}
  const tall=key==='sutcliffe',tower=key==='northside'||key==='pearl';
  const entryW=isMain?Math.min(key==='sutcliffe'?8.3:key==='pearl'?5.2:4.2,L*.8):0;
  const bayCount=Math.max(1,Math.round(L/(tall?4.25:key==='pearl'?3.15:2.7))),spacing=L/bayCount;
  for(let k=0;k<bayCount;k++){
   const u=(k+.5)*spacing;
   if(isMain&&Math.abs(u-mid)<entryW*.53)continue;
   if(tall){
    aperture(u,.53,Math.min(spacing*.62,2.6),Math.min(2*fh-1,5.4),'tall');
    aperture(u,h*.75,Math.min(spacing*.47,1.65),h*.16);
   }else for(let f=0;f<floors;f++){
    const w=Math.min(spacing*(key==='pearl'?.63:.47),key==='pearl'?2.35:1.5);
    aperture(u,f*fh+fh*.18,w,fh*.56,key==='pearl'&&k%3===1?'wide':'window');
   }
  }
  if(isMain){
   audit.entrance=true;
   if(key==='sutcliffe'){aperture(mid,.12,entryW*.74,Math.min(2.7,fh*.8),'door');aperture(mid,fh*.92,entryW*.72,fh*.73,'tall');}
   else{aperture(mid,.12,Math.min(2.4,entryW*.58),Math.min(2.6,fh*.82),'door');if(tower)aperture(mid,fh*1.06,entryW*.53,fh*1.50,'tower');else aperture(mid,fh*1.23,1.25,fh*.55);}
  }
  // Quarter-metre running bond with genuine window apertures.
  for(let j=0;j<Math.ceil(h/v);j++){const yy=j*v,hh=Math.min(v,h-yy),cy=yy+hh/2;if(hh<=.006)continue;for(let k=j%2?-v:0;k<L;k+=2*v){const l=Math.max(0,k),r=Math.min(L,k+2*v);if(r-l<.025)continue;let parts=[[l,r]];for(const o of open){if(cy<=o.y||cy>=o.y+o.hh)continue;const lo=o.u-o.w/2,hi=o.u+o.w/2;parts=parts.flatMap(([a,b])=>b<=lo||a>=hi?[[a,b]]:[[a,Math.min(b,lo)],[Math.max(a,hi),b]].filter(([x,z])=>z-x>.016));}for(const [a,b] of parts){box((a+b)/2,cy,b-a-.008,hh-.006,.375,cy<.38?limestone:colors[Math.floor(random()*colors.length)],-.185);audit.brickVoxels++;}}}
  box(mid,.23,L,.42,.43,limestone,-.10);
  for(const [y,hh,d] of [[h-.25,.31,.42],[h-.04,.12,.60],[h+.10,.12,.76]])box(mid,y,L+.12,hh,d,trim,.03);
  if(key==='northside'||key==='sutcliffe'||key==='pearl'){
   const band=key==='northside'?h*.69:key==='sutcliffe'?h*.67:fh;
   box(mid,band,L,.18,.44,limestone,.01);
  }
  if(tall){for(let k=0;k<=bayCount;k++){const u=Math.min(L-.07,Math.max(.07,k*spacing));box(u,h*.47,.12,h*.90,.17,limestone,.045);}}
  for(const o of open){
   const cy=o.y+o.hh/2,w=o.w,hh=o.hh,door=o.kind==='door',wide=['wide','tower','tall'].includes(o.kind);
   box(o.u,cy,w,hh,.085,door?0x45565a:glass,-.26);
   for(const sign of [-1,1])box(o.u+sign*(w/2+.05),cy,.10,hh+.18,.27,trim,-.10);
   for(const y of [o.y,o.y+hh])box(o.u,y,w+.20,.11,.28,trim,-.10);
   box(o.u,o.y-.07,w+.26,.125,.39,limestone,.035);
   const cols=door?2:wide?Math.max(2,Math.round(w/.60)):2;
   for(let k=1;k<cols;k++)box(o.u-w/2+k*w/cols,cy,.045,hh,.09,trim,-.14);
   const r=wide?Math.max(3,Math.round(hh/.75)):3;
   for(let j=1;j<r;j++)box(o.u,o.y+j*hh/r,w,.045,.09,trim,-.14);
   if(door)for(const sign of [-1,1])box(o.u+sign*.14,o.y+Math.min(1.05,hh*.5),.055,.20,.08,0xb09c79,-.09);
  }
  function roundWindow(u,y,r,out){for(let j=-Math.ceil(r/v);j<=Math.ceil(r/v);j++){const dy=j*v,ww=2*Math.sqrt(Math.max(0,r*r-dy*dy));if(ww<.02)continue;box(u,y+dy,ww+.20,v,.18,limestone,out);box(u,y+dy,ww,v,.09,glass,out+.11);}box(u,y,.045,r*2,.08,trim,out+.16);box(u,y,r*2,.045,.08,trim,out+.16);audit.oculus=true;}
  function column(u,out,y0,y1,r=.23){const q=.0625,levels=Math.ceil((y1-y0)/q);for(let j=0;j<levels;j++){const rr=r*(1-.09*j/levels);for(let k=-Math.floor(rr/q);k<=Math.floor(rr/q);k++){const ww=2*Math.sqrt(Math.max(0,rr*rr-(k*q)**2));if(ww>.02)box(u,y0+(j+.5)*(y1-y0)/levels,ww,(y1-y0)/levels,q,trim,out+k*q);}}box(u,y0+.06,r*2.7,.14,r*2.7,limestone,out);box(u,y1-.06,r*2.8,.14,r*2.8,trim,out);audit.porchColumns++;}
  function gable(u,w,y,rise,out,depth){for(let j=0;j<Math.ceil(rise/v);j++){const ww=w*(1-j*v/rise);if(ww<=0)continue;box(u,y+(j+.5)*v,ww,v,depth,n.profile.roofColor,out);box(u,y+(j+.5)*v,ww,v,.14,trim,out+depth/2);if(ww>.35)box(u,y+(j+.5)*v,ww-.22,v,.12,limestone,out+depth/2+.09);}audit.gables++;}
  if(key==='sutcliffe'){
   for(let u=.35;u<L;u+=.85)box(u,h-.05,.15,.22,.62,trim,.33);
   if(isMain){const w=entryW,py=fh*.92;box(mid,h*.36,w,h*.68,.28,limestone,.17);
    // Re-expose glazed entrance and upper transom over the limestone cladding.
    box(mid,1.38,w*.77,2.52,.14,glass,.35);for(let k=-2;k<=2;k++)box(mid+k*w*.135,1.38,.075,2.52,.13,trim,.44);
    box(mid,fh*1.28,w*.73,fh*.70,.14,glass,.35);for(let k=1;k<5;k++)box(mid-w*.365+k*w*.146,fh*1.28,.07,fh*.70,.10,trim,.44);
    box(mid,py,w+.50,.22,2.35,0x383e40,1.02);box(mid,py-.16,w+.30,.10,2.15,dark,.99);
    roundWindow(mid,h*.84,.63,.33);
   }
  }
  if(isMain&&(key==='pearl'||key==='northside')){
   const w=entryW,depth=1.0;
   // A recessed/tower entry with glazed upper lantern and roof measured
   // independently; a small architectural cap remains photo-inspired.
   const top=h+(key==='pearl'?1.55:1.15);
   for(let j=Math.floor(h/v);j<Math.ceil(top/v);j++){const yy=(j+.5)*v;for(const sign of [-1,1])box(mid+sign*w*.43,yy,.42,v-.008,depth+.35,colors[j%colors.length],depth*.42);}
   const lanternH=key==='pearl'?1.4:1.0;box(mid,top-lanternH/2,w*.80,lanternH,.10,glass,depth);
   for(let k=0;k<=6;k++)box(mid-w*.40+k*w*.80/6,top-lanternH/2,.07,lanternH,.13,trim,depth+.07);
   box(mid,top+.06,w+.30,.18,depth+1.1,trim,depth*.35);
   for(let j=0;j<10;j++){const t=j/10;box(mid,top+.19+j*v,(w+.50)*(1-.78*t),v,(depth+1.5)*(1-.80*t),n.profile.roofColor,depth*.36);}
   if(key==='pearl')roundWindow(mid,h*.66,.60,.38);
   else{const r=Math.min(.95,w*.23),yy=fh*.76;for(let j=0;j<=Math.floor(r/v);j++){const ww=2*Math.sqrt(Math.max(0,r*r-(j*v)**2));if(ww>.03){box(mid,yy+j*v,ww+.18,v,.18,limestone,.24);box(mid,yy+j*v,ww,v,.09,glass,.36);}}}
   audit.tower=true;
   if(key==='pearl'){for(const side of [-1,1]){const u=mid+side*w*.40;column(u,1.45,.12,fh*.84,.21);}box(mid,fh*.88,w+.65,.30,1.85,trim,.85);}
  }
  if((key==='pearl'||key==='northside')&&front&&e.nx*front.nx+e.nz*front.nz>.7&&L>7&&!isMain){gable(mid,Math.min(L*.78,8.5),h+.12,Math.min(2.1,L*.20),-.45,1.5);}
  if(isMain){const w=Math.min(L*.85,entryW+1.6),out=key==='pearl'?1.5:.9;const [gx,gz]=[a[0]+ux*mid+nx*(out+1.3),a[1]+uz*mid+nz*(out+1.3)];const grade=n.groundHeight?n.groundHeight(gx,gz)-(n.baseY||0):0;const rise=Math.max(.18,.12-grade);const steps=Math.max(1,Math.min(9,Math.ceil(rise/.17)));for(let j=0;j<steps;j++){const y=grade+(j+1)*rise/steps,d=(steps-j)*.30;box(mid,(grade+y)/2,w,Math.max(.10,y-grade),d,limestone,out+d/2);}}
 }
 if(!measuredRoof(b,n)){rows(p,.5,(l,r,z)=>{let last=-1,start=l;for(let x=l;x<=r+.001;x+=.5){const y=Math.min(3.5,Math.floor(dist(p,x,z)*.43/v)*v);if(last<0){last=y;start=x;}if(y!==last){b.box((start+x-.5)/2,h+last+.10,z,x-start,.38,.5,n.profile.roofColor);start=x;last=y;}}b.box((start+r)/2,h+last+.10,z,r-start+.5,.38,.5,n.profile.roofColor);});}
 n.expandedAudit=audit;return b.finish(new THREE.Group(),true);
}

function makeDetail(n){if(expandedKeys.has(n.profile?.key))return buildExpandedLandmark(n);if(n.profile?.key==='olin')return buildOlinHall(n);if(elevationSpecs[n.profile?.key])return buildSurveyShell(n);const b=batch(),p=n.p,h=n.height,random=rng(n.id),pick=()=>palette[Math.floor(random()*palette.length)];
const floors=n.profile?.floors||Math.max(1,Math.min(8,Math.round(h/3.4))),fh=h/floors;
const step=.5; // Detailed building walls are perimeter masonry, not filled footprints.
const pitched=n.pitched;if(!measuredRoof(b,n))rows(p,step,(l,r,z)=>{let last=-1,start=l;for(let x=l;x<=r+step*.1;x+=step){let roof= pitched?Math.min(n.roofRise,Math.floor(dist(p,x,z)*.48/.125)*.125):0; if(last<0){last=roof;start=x;}if(roof!==last){b.box((start+x-step)/2,h+last+.10,z,x-start,.40,step,n.profile?.roofColor||n.roofColor||C.roof);start=x;last=roof;}}b.box((start+r)/2,h+last+.10,z,r-start+step,.40,step,n.profile?.roofColor||n.roofColor||C.roof);});
if(!n.profile){
 n.exteriorAudit=buildExterior(b,n);
 return b.finish(new THREE.Group(),true);
}
for(let i=1;i<p.length;i++){const a=p[i-1],q=p[i],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);if(len<.55)continue;const ux=dx/len,uz=dz/len;let nx=-uz,nz=ux;if(inside(p,(a[0]+q[0])/2+nx*.2,(a[1]+q[1])/2+nz*.2)){nx=-nx;nz=-nz;}const angle=-Math.atan2(uz,ux);
const add=(u,y,w,hh,dep,col,out=0)=>b.box(a[0]+ux*u+nx*out,y,a[1]+uz*u+nz*out,w,hh,dep,col,angle);
add(len/2,.22,len,.44,.28,C.stone,.07);add(len/2,h-.12,len+.12,.24,.4,C.stone,.12);
const custom=n.profile&&n.photoEdge?.i===i;
const bay=Math.max(1,Math.round(len/2.65));const spacing=len/bay;const winW=Math.min(1.25,spacing*.56);
const brickRows=Math.ceil(h/.25),cols=Math.ceil(len/.5);
for(let j=0;j<brickRows;j++){const y=(j+.5)*h/brickRows,fi=Math.min(floors-1,Math.floor(y/fh)),local=y-fi*fh;for(let k=0;k<cols;k++){const u=(k+.5)*len/cols;const nearest=(Math.floor(u/spacing)+.5)*spacing;const nearestBay=Math.min(bay-1,Math.floor(u/spacing));const door=fi===0&&i===n.entryEdge&&nearestBay===Math.floor(bay/2)&&len>5;const wh=door?Math.min(2.5,fh*.8):Math.min(1.9,fh*.56),ww=door?Math.min(1.5,spacing*.7):winW,cy=door?wh/2:fh*.53;const windowGap=len>2.2&&Math.abs(u-nearest)<(ww+.16)/2&&Math.abs(local-cy)<(wh+.12)/2;if(windowGap&&!custom)continue;add(u,y,len/cols-.012,h/brickRows-.013,.375,pick(),-.16);}}
if(custom){photoArchitecture(b,n,n.photoEdge);continue;}
for(let f=0;f<floors;f++){const y=f*fh+fh*.53,wh=Math.min(1.9,fh*.56);if(f>0)add(len/2,f*fh,len,.125,.27,0xc59c78,.15);if(len<2.2)continue;for(let k=0;k<bay;k++){const u=(k+.5)*spacing;const door=f===0&&i===n.entryEdge&&k===Math.floor(bay/2)&&len>5;const hh=door?Math.min(2.5,fh*.8):wh,cy=door?hh/2:y,w=door?Math.min(1.5,spacing*.7):winW;for(const sign of [-1,1])add(u+sign*(w/2+.055),cy,.11,hh+.22,.26,C.stone,-.08);for(const sign of [-1,1])add(u,cy+sign*(hh/2+.055),w+.22,.11,.26,C.stone,-.08);add(u,cy,w,hh,.10,door?0x665b48:C.glass,-.21);add(u,cy,w,.075,.09,C.stone,-.13);add(u,cy,.065,hh,.09,C.stone,-.13);add(u,cy-hh/2-.09,w+.36,.125,.35,C.stone,.28);if(door){add(u,.08,w+.8,.16,.7,C.stone,.45);add(u,hh+.2,w+.48,.22,.4,C.stone,.34);}}}}
return b.finish(new THREE.Group(),true);}

async function groundModel(group){
 let d=null;try{const res=await fetch('./terrain.json');if(!res.ok)throw Error('no terrain grid');const a=await res.json();if(a.nx<2||a.nz<2||a.offsetCm.length!==a.nx*a.nz||!a.offsetCm.every(Number.isFinite))throw Error('invalid elevation grid');d=a;}catch(e){console.warn('Terrain unavailable; explicit flat fallback',e);}
 const {y,foundation}=surveyGround(d);
 // Combine field paint and venue paving by material, including indexed ribbons.
 let paint=null;
 function paintedSurfaces(generate){
   paint=new Map();
   const result=generate(),layers=paint;
   paint=null;
   for(const [color,vertices] of layers)mesh(vertices,null,color);
   return result;
 }
 function mesh(vertices,indices,color){
   if(paint){
     if(!paint.has(color))paint.set(color,[]);
     const target=paint.get(color);
     if(indices)for(const i of indices)target.push(vertices[3*i],vertices[3*i+1],vertices[3*i+2]);
     else for(const v of vertices)target.push(v);
     return;
   }
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));if(indices)g.setIndex(indices);g.computeVertexNormals();const m=new THREE.Mesh(g,mat(color));m.receiveShadow=true;m.material.side=THREE.DoubleSide;group.add(m);return m;}
 if(d){const tile=64;for(let z0=0;z0<d.nz-1;z0+=tile)for(let x0=0;x0<d.nx-1;x0+=tile){const w=Math.min(tile,d.nx-1-x0)+1,h=Math.min(tile,d.nz-1-z0)+1,vertices=new Float32Array(w*h*3),idx=new Uint16Array((w-1)*(h-1)*6);let v=0,k=0;for(let j=0;j<h;j++)for(let i=0;i<w;i++){vertices[v++]=d.x0+(x0+i)*d.dx;vertices[v++]=d.offsetCm[(z0+j)*d.nx+x0+i]/100-.045;vertices[v++]=d.z0+(z0+j)*d.dz;}for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){const a=j*w+i;idx[k++]=a;idx[k++]=a+w;idx[k++]=a+1;idx[k++]=a+1;idx[k++]=a+w;idx[k++]=a+w+1;}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(vertices,3));g.setIndex(new THREE.BufferAttribute(idx,1));g.computeVertexNormals();g.computeBoundingSphere();const m=new THREE.Mesh(g,mat(C.grass));m.receiveShadow=true;group.add(m);}}
 else {const m=new THREE.Mesh(new THREE.BoxGeometry(1120,1.2,1480),mat(C.grass));m.position.y=-.65;m.receiveShadow=true;group.add(m);}
 function surface(p,offset,color){const coords=p.map(([x,z])=>new THREE.Vector2(x,z));if(coords.length>2&&coords[0].equals(coords.at(-1)))coords.pop();if(coords.length<3)return;const triangles=THREE.ShapeUtils.triangulateShape(coords,[]),verts=[];function subdiv(a,b,c,depth=0){const ab=a.distanceTo(b),bc=b.distanceTo(c),ca=c.distanceTo(a);if(Math.max(ab,bc,ca)>5&&depth<13){if(ab>=bc&&ab>=ca){const m=a.clone().add(b).multiplyScalar(.5);subdiv(a,m,c,depth+1);subdiv(m,b,c,depth+1);}else if(bc>=ca){const m=b.clone().add(c).multiplyScalar(.5);subdiv(a,b,m,depth+1);subdiv(a,m,c,depth+1);}else{const m=c.clone().add(a).multiplyScalar(.5);subdiv(a,b,m,depth+1);subdiv(m,b,c,depth+1);}return;}for(const q of [a,b,c])verts.push(q.x,y(q.x,q.y)+offset,q.y);}for(const t of triangles)subdiv(...t.map(i=>coords[i]));if(verts.length)mesh(verts,null,color);}
 function ribbon(p,width,offset,color){if(p.length<2)return;const points=[];for(let i=1;i<p.length;i++){const [x,z]=p[i-1],[a,b]=p[i],len=Math.hypot(a-x,b-z);if(len<.01)continue;const n=Math.ceil(len/1.5);for(let j=0;j<n;j++)points.push([x+(a-x)*j/n,z+(b-z)*j/n]);}points.push(p.at(-1));if(points.length<2)return;const v=[],idx=[];for(let i=0;i<points.length;i++){const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;for(const sign of [-1,1]){const x=points[i][0]-dz/l*width/2*sign,z=points[i][1]+dx/l*width/2*sign;v.push(x,y(x,z)+offset,z);}if(i){const k=i*2;idx.push(k-2,k-1,k,k,k-1,k+1);}}mesh(v,idx,color);}

 function skirt(p,top){if(!d)return;const v=[];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));for(let j=0;j<n;j++){const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n,u=a[0]+(b[0]-a[0])*(j+1)/n,w=a[1]+(b[1]-a[1])*(j+1)/n;const ya=y(x,z)-.12,yb=y(u,w)-.12;v.push(x,ya,z,u,yb,w,u,top,w,x,ya,z,u,top,w,x,top,z);}}if(v.length)mesh(v,null,0xaaa18e);}
 return {y,paintedSurfaces,surface,ribbon,foundation,skirt,data:d};
}
function mappedWidth(t,kind){const raw=t.width||t.est_width||'',m=String(raw).match(/^\s*(\d+(?:\.\d+)?)\s*(m|ft|feet|')?\s*$/i);if(m){const w=Number(m[1])*((m[2]&&m[2]!=='m')?.3048:1);if(w>=.4&&w<=30)return w;}if(kind==='path')return t.highway==='steps'?1.7:t.highway==='cycleway'?2.5:t.highway==='pedestrian'?3:1.8;const lanes=Number(t.lanes);if(lanes>=1&&lanes<=8)return lanes*3.1;return {trunk:10,primary:9,secondary:8,tertiary:7,residential:6,service:3.5,track:3}[t.highway]||5;}
function pathColor(t){if(t.surface==='brick'||t.surface==='paving_stones'||t.surface==='sett')return 0xb49176;if(t.surface==='asphalt')return 0x8a9091;if(t.surface==='concrete'||t.footway==='sidewalk')return 0xc4c2b7;if(['grass','dirt','ground','gravel'].includes(t.surface))return 0xb2a080;return C.path;}


/** Historic east entrance. Photo bearing 273.57° (looking west), Warren LeMay,
 * 2021; see Wikimedia Old Centre, Centre College, Walnut Street, Danville, KY.jpg.
 * Exact seal center is not surveyed: snap a photo-informed estimate to nearby mapped paving.
 */

// Persistent, terrain-aware landscape primitives. Surveyed positions and
// inherited photo-inspired placements are kept distinct in the audit.
function voxelHedge(b,ground,points,width,height,seed,angle=0){
 const random=rng(seed),colors=[0x3b623c,0x4a713f,0x557b45,0x42673c,0x638348],v=.20;
 let cells=0;
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],[u,w]=points[i],dx=u-x,dz=w-z,len=Math.hypot(dx,dz);if(len<.02)continue;
  const n=Math.max(1,Math.ceil(len/.25)),a=-Math.atan2(dz,dx),nx=-dz/len,nz=dx/len;
  for(let j=0;j<n;j++){
   const t=(j+.5)/n,cx=x+dx*t,cz=z+dz*t;
   const rows=Math.max(2,Math.round(width/v)),layers=Math.max(3,Math.round(height/v));
   for(let k=0;k<rows;k++)for(let l=0;l<layers;l++){
    const off=(k-(rows-1)/2)*v,px=cx+nx*off,pz=cz+nz*off;
    if(l===layers-1&&(k===0||k===rows-1)&&random()<.72)continue;
    if(l===0&&(k===0||k===rows-1)&&random()<.34)continue;
    const h=height/layers;
    b.box(px,ground.y(px,pz)+(l+.5)*h,pz,len/n+.015,h+.012,v+.012,colors[Math.floor(random()*colors.length)],a);
    cells++;
   }
  }
 }
 return cells;
}
function matureLandscapeTree(b,ground,x,z,h,seed){
 const random=rng(seed),g=ground.y(x,z),v=.60,r=h*.27;
 b.box(x,g+h*.32,z,.58,h*.64,.58,0x796148);
 let cells=1;
 for(let i=-Math.ceil(r/v);i<=Math.ceil(r/v);i++)for(let k=-Math.ceil(r/v);k<=Math.ceil(r/v);k++)for(let j=-Math.ceil(r/v*.7);j<=Math.ceil(r/v*.85);j++){
  const d=Math.hypot(i*v,k*v,j*v*1.35);
  if(d<r*(.88+random()*.16)){
   b.box(x+i*v,g+h*.76+j*v,z+k*v,v+.015,v+.015,v+.015,leaves[Math.floor(random()*leaves.length)]);cells++;
  }
 }
 return cells;
}
function restoreOldCentreLandscape(group,ground,site,building,paths=[],buildings=[],roads=[],mappedTrees=[],mappedHedges=[]){
 const angle=site.angle,fx=Math.sin(angle),fz=Math.cos(angle),rx=Math.cos(angle),rz=-Math.sin(angle);
 const sx=building.scale.x||1,sz=building.scale.z||1;
 const local=(u,v)=>[site.x+rx*u*sx+fx*v*sz,site.z+rz*u*sx+fz*v*sz];
 const b=batch(),hedges=[],trees=[],skipped=[];
 // Original prototype layout, transformed by the same rotation and scale as
 // Old Centre. Exact hedge dimensions and tree locations remain inferred.
 const occupied=(x,z)=>buildings.some(f=>f.points?.length>=4&&inside(f.points,x,z));
 const onRoad=(x,z)=>roads.some(f=>dist(f.points,x,z)<mappedWidth(f.tags||{},'road')/2+.5);
 const onPath=(x,z)=>paths.some(f=>f.tags?.area==='yes'?inside(f.points,x,z):dist(f.points,x,z)<mappedWidth(f.tags||{},'path')/2+.3);
 for(const [u0,u1] of [[-15,-2.6],[2.6,15],[-20.8,-17],[17,20.8]]){
  // Preserve the original two flanking hedges but break them wherever a
  // mapped pedestrian route, building, or mapped hedge occupies the site.
  let run=[];
  const flush=()=>{if(run.length>1){const cells=voxelHedge(b,ground,run,.82*sz,.95,862174546+hedges.length);hedges.push({points:run,source:'original photo-inspired landscape',voxelCount:cells});}run=[];};
  for(let u=u0;u<=u1+.001;u+=.25){
   const p=local(Math.min(u,u1),11.98),[x,z]=p;
   const duplicate=mappedHedges.some(f=>dist(f.points,x,z)<.8);
   if(occupied(x,z)||onRoad(x,z)||onPath(x,z)||duplicate){flush();continue;}
   run.push(p);
  }
  flush();
 }
 for(const [i,[u,v,h]] of [[-22,19,10],[23,19,11],[-29,38,12],[30,42,10],[-26,-15,9],[26,-17,10],[-40,4,11],[43,4,9]].entries()){
  const [x,z]=local(u,v);
  if(occupied(x,z)||onRoad(x,z)||onPath(x,z)){skipped.push({kind:'tree',x,z,reason:'conflicts with mapped feature'});continue;}
  if(mappedTrees.some(f=>Math.hypot(f.points[0][0]-x,f.points[0][1]-z)<3)){skipped.push({kind:'tree',x,z,reason:'mapped tree already present'});continue;}
  trees.push({x,z,height:h,source:'original photo-inspired landscape',voxelCount:matureLandscapeTree(b,ground,x,z,h,862174546+i)});
 }
 b.finish(group,true);
 site.landscape={hedges,trees,skipped,source:'original prototype transformed to mapped Old Centre and terrain; positions not independently surveyed'};
 return site.landscape;
}

function oldCentreGrounds(group,ground,site,paths,building,buildings=[],roads=[]){
 const a=site.angle,fx=Math.sin(a),fz=Math.cos(a),rx=Math.cos(a),rz=-Math.sin(a);
 const scaleZ=building.scale.z||1,front=11.12*scaleZ;
 const local=(u,v)=>[site.x+rx*u+fx*v,site.z+rz*u+fz*v];
 const target=local(0,front+5.5);
 let best=null;
 for(const f of paths){if(f.tags?.area==='yes'||f.tags?.highway==='steps')continue;for(let i=1;i<f.points.length;i++){const p=f.points[i-1],q=f.points[i],dx=q[0]-p[0],dz=q[1]-p[1],l=dx*dx+dz*dz;if(l<.01)continue;const t=Math.max(0,Math.min(1,((target[0]-p[0])*dx+(target[1]-p[1])*dz)/l)),x=p[0]+dx*t,z=p[1]+dz*t,u=(x-site.x)*rx+(z-site.z)*rz,v=(x-site.x)*fx+(z-site.z)*fz;if(v<front+1||v>front+13||Math.abs(u)>2.5)continue;const score=Math.hypot(x-target[0],z-target[1]);if(!best||score<best.score)best={x,z,u,v,score,id:f.id};}}
 const seal=best&&best.score<6?best:{x:target[0],z:target[1],u:0,v:front+5.5,id:null};
 site.seal={x:seal.x,z:seal.z,estimated:true,pathId:seal.id};
 const brick=batch(),colors=[0xaa735b,0xb68168,0x9c6955,0xbb896f,0xa8725b],random=rng(862174546);
 // Brick apron at the front portico and the short link to the seal; leave
 // farther lawn/paths to the geographic layer.
 const rect=(u0,u1,v0,v1,check=false)=>{for(let v=v0;v<v1;v+=.24)for(let u=u0;u<u1;u+=.25){const [x,z]=local(u+.125,v+.12);if(Math.hypot(x-seal.x,z-seal.z)<.51)continue;if(check&&(buildings.some(f=>f.points?.length>=4&&inside(f.points,x,z))||roads.some(f=>dist(f.points,x,z)<mappedWidth(f.tags||{},'road')/2+.15)))continue;brick.box(x,ground.y(x,z)+.085,z,.242,.045,.232,colors[Math.floor(random()*colors.length)],a);}};
 const width=42*building.scale.x;
 // Place transverse paving beyond the hedge line, matching the original layout.
 const transverse=12.65*scaleZ;
 rect(-2.4*building.scale.x,2.4*building.scale.x,front-.15,transverse);
 for(const sign of [-1,1]){
   const mid=sign*15.77*building.scale.x;
   rect(mid-1,mid+1,9*scaleZ,transverse,true);
 }
 rect(-width/2,width/2,transverse,transverse+2.1*scaleZ,true);
 rect(Math.min(-1.1,seal.u-1.1),Math.max(1.1,seal.u+1.1),transverse+2.1*scaleZ,Math.max(seal.v+1.05,50*scaleZ),true);
 // Flush brass medallion with weathered patina, three columns and sun rays.
 // Pattern is a voxel interpretation, not a copied seal texture.
 const radius=.49,v=.025,patina=0x658e84,metal=0x94815b,shadow=0x456961;
 for(let j=-19;j<=19;j++)for(let i=-19;i<=19;i++){const u=i*v,w=j*v,r=Math.hypot(u,w);if(r>radius)continue;let c=patina;const ring=r>.45||r>.34&&r<.365;if(ring)c=metal;else if(Math.abs(w-.17)<.016&&Math.abs(u)<.25)c=shadow;else if(w>-.16&&w<.17&&[-.19,0,.19].some(k=>Math.abs(u-k)<.023))c=metal;else if((Math.abs(w-.15)<.02||Math.abs(w+.15)<.02)&&[-.19,0,.19].some(k=>Math.abs(u-k)<.046))c=metal;else if(w<-.18&&w>-.33&&Math.abs(Math.atan2(u,-w)*8-Math.round(Math.atan2(u,-w)*8))<.10)c=metal;const x=seal.x+rx*u+fx*w,z=seal.z+rz*u+fz*w;brick.box(x,ground.y(x,z)+.116,z,v,.025,v,c,a);}
 brick.finish(group);
 const profile=[];for(const distance of [0,5,10,20,30,40,60]){const [x,z]=local(0,front+distance);profile.push({distance,relativeY:Math.round(ground.y(x,z)*100)/100});}
 site.lawnProfile=profile;console.info('Old Centre east lawn elevation profile:',profile,'estimated seal:',site.seal);
}

// A projecting portico splits the long elevation. Project the whole outline onto
// the photographed east normal instead of assuming its longest edge is the facade.
function oldCentreFrame(p,plan){
 const east=photoFront(p,{bearing:273.5675});
 if(!east)throw Error('Old Centre east elevation missing');
 const fit=fitPlan(p,east.nx,east.nz);
 return {...fit,sx:fit.width/plan.width,sz:fit.depth/plan.depth};
}
function assembleOldCentre(site,model,ground,record){
 const {x,z,angle,baseY}=site;
 const drop=v=>Math.max(.15,baseY-ground.y(x+Math.sin(angle)*v,z+Math.cos(angle)*v)-.1);
 const options={frontDrop:drop(12.2*model.scale.z),rearDrop:drop(-11.6*model.scale.z)};
 if(record?.roofGrid&&ground.data){
   const datum=ground.data.referenceElevation+baseY;
   const eave=record.eaveElevationM-datum,peak=record.peakElevationM-datum;
   if(eave>7.7&&eave<9.8&&peak-eave>2&&peak-eave<5.5){
     Object.assign(options,{eave,peak});
     site.roofSource='LiDAR eave and upper-surface estimates';
   }
 }
 model.position.set(x,baseY,z);
 model.rotation.y=angle;
 model.userData.rebuild(options);
 site.height=model.userData.audit.peak;
}
// Running bond in metres. Fade fine mortar joints as their projected size falls
// below a pixel. One material covers all the wall pieces of each brick colour.
function masonryFinish(group){
 const brick=new Set([0x944e3c,0xa65942,0x995642,0xae6149,0x915041,0x95533e]);
 for(const m of group.children){
   if(!brick.has(m.material.color.getHex()))continue;
   m.material=m.material.clone();m.userData.localFinish=true;
   m.material.onBeforeCompile=shader=>{
     shader.vertexShader='varying vec3 campusPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       campusPosition=(instanceMatrix*vec4(transformed,1.)).xyz;`);
     shader.fragmentShader='varying vec3 campusPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
       vec2 courses=vec2((campusPosition.x+campusPosition.z)/.325,campusPosition.y/.119);
       vec2 footprint=max(fwidth(courses),vec2(.001));
       courses.x+=.5*mod(floor(courses.y),2.);
       vec2 edge=abs(fract(courses)-.5);
       vec2 seam=smoothstep(vec2(.48,.445)-.48*footprint,vec2(.48,.445)+.48*footprint,edge);
       vec2 cell=mod(floor(courses),137.);
       float shade=fract(sin(dot(cell,vec2(12.9898,78.233)))*4313.41);
       float coverage=1.-smoothstep(.19,1.3,max(footprint.x,footprint.y));
       vec3 brickColor=diffuseColor.rgb*(.82+.36*shade);
       vec3 joint=mix(brickColor,vec3(.41,.32,.26),.53*max(seam.x,seam.y));
       diffuseColor.rgb=mix(diffuseColor.rgb,joint,coverage);`);
   };
 }
}

function prepareBuilding(f,ground,profile,evidence,imagery,spec){
const p=f.points,t=f.tags||{},baseY=ground.foundation(p),fr=frame(p),{x,z}=fr;
const photoEdge=profile?photoFront(p,profile):null;
const tagHeight=number(t.height),levels=number(t['building:levels']);const house=['house','residential','detached','apartments'].includes(t.building);const record=evidence?.buildings?.[String(f.id)],roofRecord=(record?.roofGrid&&(!profile||compatibleLandmarkRoof(profile,record,baseY,ground.data?.referenceElevation)))?record:null;const measuredHeight=roofRecord&&ground.data?roofRecord.eaveElevationM-ground.data.referenceElevation-baseY:null;const height=Math.min(40,Math.max(2.5,profile?(roofRecord&&Number.isFinite(measuredHeight)?measuredHeight:profile.height):(Number.isFinite(measuredHeight)&&measuredHeight>2.2?measuredHeight:tagHeight||(levels?levels*3.3:house?6.5:9))));const colorSample=imagery?.buildings?.[String(f.id)]?.roofColorSample;const roofColor=!profile&&/^#[0-9a-f]{6}$/i.test(colorSample||'')?parseInt(colorSample.slice(1),16):null;
const pitched=profile?.roof==='flat'?false:!['flat','skillion'].includes(t['roof:shape'])&&(!!profile||house||Math.min(fr.w,fr.d)<22||!!t['roof:shape']);const roofRise=Math.min(4,Math.max(1.2,number(t['roof:height'])||Math.min(fr.w,fr.d)*.18));
let entryEdge=1,best=0;for(let i=1;i<p.length;i++){const d=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(d>best){entryEdge=i;best=d;}}
if(spec?.front?.i)entryEdge=spec.front.i;
return {recipe:spec?.recipe,id:f.id,p,x,z,baseY,groundHeight:ground.y,height,pitched,roofRise,entryEdge,evidence:roofRecord,roofColor,estimated:!roofRecord&&!tagHeight,name:profile?.name||t.name||'',profile,photoEdge,angle:photoEdge?Math.atan2(photoEdge.nx,photoEdge.nz):0,detail:null};
}
export async function loadCampus(scene,camera,controls,ui,oldBuilding,grounds){
const response=await fetch('./campus-data.json');if(!response.ok)throw Error('Campus map unavailable');const data=await response.json();if(!data.features?.length)throw Error('Campus map empty');
const group=new THREE.Group();scene.add(group);const ground=await groundModel(group);const base=batch(),trees=batch();let evidence=null,imagery=null;try{const r=await fetch('./building-evidence.json');if(r.ok)evidence=await r.json();}catch(e){console.warn('Building evidence unavailable',e);}try{const r=await fetch('./imagery-survey.json');if(r.ok)imagery=await r.json();}catch(e){console.warn('Aerial colors unavailable',e);}
function polygon(p,y,color){ground.surface(p,y,color);}
function road(p,width,y,c){ground.ribbon(p,width,y,c);}
const pathWays=data.features.filter(f=>f.kind==='path'&&f.points.length>1);
 // Inferred final metres between LaMotte's northwest steps and the mapped junction.
 road([[-108.5,134.03],[-108.46,129.94]],1.76,.06,C.path);
function isSeparateSidewalk(x,z){return pathWays.some(f=>f.tags?.footway==='sidewalk'&&dist(f.points,x,z)<2.5);}
function offsetPath(p,offset){return p.map(([x,z],i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1;return [x-dz/len*offset,z+dx/len*offset];});}
function inferredSidewalk(p,w,side){const shifted=offsetPath(p,side*(w/2+1.1));for(let i=1;i<shifted.length;i++){const a=shifted[i-1],b=shifted[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(len/5));for(let j=0;j<n;j++){const u=[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n],v=[a[0]+(b[0]-a[0])*(j+1)/n,a[1]+(b[1]-a[1])*(j+1)/n];if(!isSeparateSidewalk((u[0]+v[0])/2,(u[1]+v[1])/2))road([u,v],1.6,.07,0xc4c2b7);}}}
const buildings=data.features.filter(f=>f.kind==='building'&&f.points.length>=4);
const [lat,lon]=data.origin;const hx=(-84.781667-lon)*111320*Math.cos(lat*Math.PI/180),hz=(lat-37.645556)*111132;
let old=buildings.find(f=>/^old centre( hall)?$/i.test(f.tags?.name||''));
if(!old){old=buildings.map(f=>({f,c:frame(f.points)})).filter(o=>o.c.w>=18&&o.c.d>=8&&o.c.w<55&&o.c.d<40).sort((a,b)=>Math.hypot(a.c.x-hx,a.c.z-hz)-Math.hypot(b.c.x-hx,b.c.z-hz))[0]?.f;if(old){const q=frame(old.points);if(Math.hypot(q.x-hx,q.z-hz)>65)old=null;}}
const nodes=[],named=[];let oldSite=null;
let catalog=new Map();
try{
 const response=await fetch('./building-catalog.json');
 if(response.ok)catalog=new Map((await response.json()).buildings.map(b=>[b.id,b]));
}catch(error){console.warn('Building catalog unavailable',error);}
const newBlocks=batch(),district=new THREE.Group();
district.name='Residences, campus facilities and athletics';
const additions=ground.paintedSurfaces(()=>grounds.buildCampus({
 data,ground,b:newBlocks,evidence,frame,inside,photoFront,residenceOutline,dist,catalog
}));
const planting=grounds.plantCanopy({data,evidence,ground,b:newBlocks,...additions,inside,dist,rng,mappedWidth});
console.info('Estimated canopy after clearance checks:',planting.length);
newBlocks.finish(district,true);masonryFinish(district);group.add(district);
named.push(...additions.sites);
console.info('Campus expansion', additions.built.length, 'mapped buildings,', additions.sites.length, 'viewpoints');
const assigned=new Map();
for(const profile of profiles){const exact=buildings.find(f=>f!==old&&String(f.id)===String(profile.id));const namedCandidates=exact?[exact]:buildings.filter(f=>f!==old&&profile.match?.test(f.tags?.name||''));if(namedCandidates.length){namedCandidates.sort((a,b)=>{const x=frame(a.points),y=frame(b.points);return y.w*y.d-x.w*x.d;});assigned.set(namedCandidates[0],profile);}}
console.info('Photo-reference matches',Array.from(assigned.entries()).map(([f,p])=>[f.id,p.name]));
for(const f of data.features){const p=f.points,t=f.tags||{};if(!p?.length||additions.skipIds.has(String(f.id)))continue;
if(f.kind==='road'||f.kind==='path'){if(t.tunnel==='yes'||Number(t.layer)<0||t.highway==='corridor')continue;const w=mappedWidth(t,f.kind);if(t.area==='yes'&&p.length>3){polygon(p,.055,pathColor(t));continue;}if(f.kind==='path'){road(p,w,.065,pathColor(t));if(t.footway==='crossing'&&t.crossing!=='unmarked'){for(let j=1;j<p.length;j++){const a=p[j-1],b=p[j],len=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let u=.15;u<len;u+=.65){const v=Math.min(len,u+.25);road([[a[0]+(b[0]-a[0])*u/len,a[1]+(b[1]-a[1])*u/len],[a[0]+(b[0]-a[0])*v/len,a[1]+(b[1]-a[1])*v/len]],w,.09,0xf0eee4);}}}}else{road(p,w,.025,C.road);const sw=t.sidewalk||'';if(['both','left'].includes(sw)||t['sidewalk:left']==='yes')inferredSidewalk(p,w,-1);if(['both','right'].includes(sw)||t['sidewalk:right']==='yes')inferredSidewalk(p,w,1);}continue;}
if(f.kind==='crossing'){continue;}
if(f.kind==='hedge'){voxelHedge(trees,ground,p,Math.min(3,number(t.width)||.85),Math.min(4,number(t.height)||1),f.id);continue;}
if(f.kind==='green'||f.kind==='parking'){polygon(p,.012,f.kind==='green'?C.green:C.parking);continue;}
if(f.kind==='tree'){const [x,z]=p[0],g=ground.y(x,z);tree({box:(a,b,c,w,h,d,col,ang)=>trees.box(a,b+g,c,w,h,d,col,ang)},x,z,f.id,false);continue;}
if(f.kind!=='building'||p.length<4)continue;
const fr=frame(p),{x,z}=fr;if(fr.w<1||fr.d<1)continue;const baseY=ground.foundation(p);
if(f===old&&oldBuilding){
  const fit=oldCentreFrame(p,oldBuilding.userData.plan);
  oldSite={...fit,baseY,p,name:'Old Centre',estimated:true,match:t.name?'OSM name':'nearest historic coordinate'};
  oldBuilding.scale.set(fit.sx,1,fit.sz);
  assembleOldCentre(oldSite,oldBuilding,ground,evidence?.buildings?.[String(f.id)]);
  group.add(oldBuilding);named.push(oldSite);continue;
}
// Old Centre has its own solid stepped plinth instead of an open polygon skirt.
ground.skirt(p,baseY);
const profile=assigned.get(f),photoEdge=profile?photoFront(p,profile):null;
const n=prepareBuilding(f,ground,profile,evidence,imagery,catalog.get(String(f.id)));
const {height,pitched,roofRise,roofColor}=n;
const low=batch();if(!measuredRoof(low,n,true))rows(p,1,(l,r,z)=>{low.box((l+r)/2,height/2,z,r-l+1,height,1,0xa16a55);let start=l,last=-1;for(let x=l;x<=r+.01;x++){const y=pitched?Math.min(roofRise,Math.floor(dist(p,x,z)*.48/.5)*.5):0;if(last<0){start=x;last=y;}if(y!==last){low.box((start+x-1)/2,height+last/2+.15,z,x-start,last+.3,1,profile?.roofColor||roofColor||C.roof);start=x;last=y;}}low.box((start+r)/2,height+last/2+.15,z,r-start+1,last+.3,1,profile?.roofColor||roofColor||C.roof);});
for(let i=1;i<p.length;i++){const [a,b]=p[i-1],[c,d]=p[i];const len=Math.hypot(c-a,d-b);if(len<1)continue;const angle=-Math.atan2(d-b,c-a);let nx=-(d-b)/len,nz=(c-a)/len;if(inside(p,(a+c)/2+nx*.3,(b+d)/2+nz*.3)){nx=-nx;nz=-nz;}const floors=Math.max(1,Math.min(8,Math.round(height/3.4))),bays=Math.max(1,Math.round(len/3.2));for(let j=0;j<floors;j++)for(let k=0;k<bays;k++){if(len<2)continue;const t=(k+.5)/bays;low.box(a+(c-a)*t+nx*.54,(j+.55)*height/floors,b+(d-b)*t+nz*.54,Math.min(1.1,len/bays*.5),Math.min(1.55,height/floors*.5),.18,C.glass,angle);}low.box((a+c)/2,height-.15,(b+d)/2,len,.27,.32,C.stone,angle);}
n.low=low.finish(new THREE.Group());n.low.position.y=baseY;group.add(n.low);if(n.profile&&n.photoEdge&&!expandedKeys.has(n.profile.key)){n.detail=makeDetail(n);n.detail.position.y=n.baseY||0;group.add(n.detail);n.low.visible=false;}nodes.push(n);if(n.name)named.push(n);
}
base.finish(group);trees.finish(group);
if(!oldSite&&oldBuilding){oldSite={x:hx,z:hz,baseY:ground.y(hx,hz),angle:Math.PI/2,height:9,name:'Old Centre (approximate position)',estimated:true,match:'historic coordinate only',p:[]};oldSite.baseY+=.48;assembleOldCentre(oldSite,oldBuilding,ground,null);group.add(oldBuilding);named.push(oldSite);}
if(oldSite&&oldBuilding){
 const landscape=new THREE.Group();landscape.name='Old Centre permanent landscaping';group.add(landscape);
 const roads=data.features.filter(f=>f.kind==='road'),mappedTrees=data.features.filter(f=>f.kind==='tree'),mappedHedges=data.features.filter(f=>f.kind==='hedge');
 oldCentreGrounds(landscape,ground,oldSite,pathWays,oldBuilding,buildings,roads);
 restoreOldCentreLandscape(landscape,ground,oldSite,oldBuilding,pathWays,buildings,roads,mappedTrees,mappedHedges);
 console.info('Restored Old Centre landscape:',oldSite.landscape.hedges.length,'hedge runs;',oldSite.landscape.trees.length,'mature trees;',oldSite.landscape.skipped.length,'conflicts or duplicates');
}
named.sort((a,b)=>a.name.localeCompare(b.name));ui.select.replaceChildren(new Option('Choose mapped landmark',''));named.forEach((n,i)=>ui.select.add(new Option((n.profile?'★ ':'')+n.name,String(i))));
let walkPoint=null,inspection=null;
function inspectBuilding(id){
 const item=catalog.get(id);
 if(!item)return false;
 const n=nodes.find(n=>String(n.id)===id);
 inspection=n;
 if(n&&!n.detail){n.detail=makeDetail(n);n.detail.position.y=n.baseY;group.add(n.detail);n.low.visible=false;}
 const {center:[x,z],front:{nx,nz},height:h,dimensions:{width:w,depth:d}}=item;
 const range=Math.max(w*1.4/camera.aspect,d*.65+1.5*h,21);
 controls.target.set(x,item.baseY+h*.39,z);
 camera.position.set(x+range*(nx+nz*.37),item.baseY+h+range*.51,z+range*(nz-nx*.37));
 controls.update();walkPoint=item.walk;
 ui.status.textContent=item.name+' · '+item.front.method;
 return true;
}
function focus(n,side=1,straight=false){if(!n)return;inspection=null;walkPoint=null;scene.fog.near=950;scene.fog.far=2120;
if(n.extra){
 const k=Math.min(2.2,Math.max(1,1.1/camera.aspect));
 controls.target.set(n.x,n.baseY+n.height,n.z);
 camera.position.set(n.x+Math.sin(n.angle)*n.range*k,n.baseY+n.lift*k,n.z+Math.cos(n.angle)*n.range*k);
 controls.update();
 walkPoint={...n.walk};
 if(blocked(walkPoint.x,walkPoint.z)){
   for(let d=1;d<32;d++){
     const x=n.walk.x+d*Math.sin(n.walk.yaw),z=n.walk.z+d*Math.cos(n.walk.yaw);
     if(!blocked(x,z)){walkPoint.x=x;walkPoint.z=z;break;}
   }
 }
 document.querySelector('#elevationRefs').replaceChildren();
 const ref=document.querySelector('#selectedPhoto');ref.hidden=!n.url;
 if(n.url){ref.href=n.url;ref.textContent=n.name+' · reference';}
 ui.status.textContent=n.name+' · '+n.source;
 return;
}
const a=n.angle||0;if(n.profile&&!n.detail){n.detail=makeDetail(n);n.detail.position.y=n.baseY||0;group.add(n.detail);n.low.visible=false;}controls.target.set(n.x,(n.baseY||0)+4,n.z);const range=n===oldSite?Math.max(46,56/camera.aspect):42;
 const offset=straight?0:12;
 camera.position.set(n.x+Math.sin(a)*range*side+Math.cos(a)*offset,(n.baseY||0)+(straight?5.5:n===oldSite?13:19),n.z+Math.cos(a)*range*side-Math.sin(a)*offset);if(n.profile?.doors){
   const cut=photoFront(residenceOutline(n.p),n.profile);
   const x=cut.a[0]+cut.ux*cut.len/2,z=cut.a[1]+cut.uz*cut.len/2;
   const door=n.profile.doors.find(([u,v])=>segmentDistance(u,v,cut.a,[cut.a[0]+cut.ux*cut.len,cut.a[1]+cut.uz*cut.len])<.2);
   if(door)for(const d of [12,10,8,6]){
     const px=door[0]+d*cut.nx,pz=door[1]+d*cut.nz;
     if(!blocked(px,pz)){walkPoint={x:px,z:pz,yaw:Math.atan2(cut.nx,cut.nz)};break;}
   }
   const distance=Math.max(27,cut.len*1.24/camera.aspect);
   controls.target.set(x,n.baseY+5.4,z);
   camera.position.set(x+distance*cut.nx+cut.ux*3.2,n.baseY+Math.max(13,distance*.58),z+distance*cut.nz+cut.uz*3.2);
 }
 controls.update();ui.status.textContent=n.name+' · '+(n===oldSite?'photo-referenced exterior · '+(n.roofSource||'estimated roof heights'):n.profile?.doors?'photo-referenced exterior · entrance and window details estimated':elevationSpecs[n.profile?.key]?'full voxel masonry shell · '+elevationSpecs[n.profile.key].coverage:n.profile?'photo-referenced front · '+(n.evidence?'LiDAR roof geometry':'inferred roof')+' · inferred side details':n.evidence?(n.evidence.roofModel?'Fitted '+n.evidence.roofModel.family+' roof · façade inferred':'LiDAR-derived complex roof · façade inferred'):'procedural façade; dimensions provisional');const ref=document.querySelector('#selectedPhoto');if(ref){ref.hidden=!n.profile;if(n.profile){ref.href=n.profile.photo;ref.textContent='Reference photograph: '+n.name;}const list=document.querySelector('#elevationRefs');if(list){list.replaceChildren();const record=elevationSpecs[n.profile?.key];if(record){const note=document.createElement('small');note.textContent=record.coverage;list.append(note);for(const [label,url] of record.refs){const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener';link.textContent=label;list.append(link);}}}}}
const menu=document.createElement('optgroup');menu.label='More campus buildings';
const explore=document.querySelector('#explore');
for(const n of named){
 const key=n.profile?.key||n.key;
 if(key&&![...explore.options].some(o=>o.value===key))menu.append(new Option(n.name,key));
}
explore.append(menu);
ui.select.onchange=()=>{if(ui.select.value!=='')focus(named[Number(ui.select.value)]);};
let tick=0;function update(pos){if(++tick%15!==0)return;const anchor=pos||camera.position;
 const nearQuad=Math.hypot(anchor.x+94,anchor.z-108)<5&&camera.position.distanceTo(anchor)<300;
 const ranked=nodes.map(n=>({n,d:Math.hypot(n.x-anchor.x,n.z-anchor.z)})).filter(o=>o.d<95&&camera.position.y-ground.y(camera.position.x,camera.position.z)<95&&camera.position.distanceTo(new THREE.Vector3(anchor.x,ground.y(anchor.x,anchor.z),anchor.z))<160).sort((a,b)=>(a.d-(a.n.profile?22:0))-(b.d-(b.n.profile?22:0))).slice(0,6);const wanted=new Set(ranked.map(o=>o.n));if(inspection)wanted.add(inspection);
 if(nearQuad)for(const n of nodes)if(['nevin','cooper','lamotte','stevenson'].includes(n.profile?.key))wanted.add(n);
 let built=0;for(const n of nodes){if(n.profile&&n.detail&&!expandedKeys.has(n.profile.key)){n.low.visible=false;continue;}if(wanted.has(n)){if(!n.detail&&built<1){n.detail=makeDetail(n);n.detail.position.y=n.baseY||0;group.add(n.detail);built++;}if(n.detail){n.detail.visible=true;n.low.visible=false;}}else{n.low.visible=true;if(n.detail){n.detail.traverse(o=>{if(o.isInstancedMesh)o.dispose();});group.remove(n.detail);n.detail=null;}}}}
function oldQuad(){
 inspection=null;
 walkPoint={x:-99,z:109,yaw:1.57};
 const halls=nodes.filter(n=>['nevin','cooper','lamotte','stevenson'].includes(n.profile?.key));
 if(halls.length!==4)return;
 for(const n of halls){
   if(!n.detail){n.detail=makeDetail(n);n.detail.position.y=n.baseY;group.add(n.detail);}
   n.low.visible=false;
 }
 const x=-94,z=108,y=ground.y(x,z),k=Math.max(1,1.04/camera.aspect);
 controls.target.set(x,y+4,z);camera.position.set(x+40*k,y+90*k,z+73*k);
 controls.update();ui.select.value='';
 document.querySelector('#selectedPhoto').hidden=true;
 document.querySelector('#elevationRefs').replaceChildren();
 ui.status.textContent='Old Quad · Nevin, Cooper-Ganfield, LaMotte-Tyler and Stevenson-Vinson';
}
function blocked(x,z){return additions.obstacles.some(p=>inside(p,x,z))||nodes.some(n=>Math.abs(x-n.x)<100&&Math.abs(z-n.z)<100&&inside(n.p,x,z))||(oldSite?.p?.length&&inside(oldSite.p,x,z));}
console.info('CentreCraft Old Centre placement:',oldSite?.match,oldSite?.x,oldSite?.z,'mapped buildings:',nodes.length);return {group,oldSite,oldQuad,inspectBuilding,walkStart:()=>walkPoint,groundHeight:ground.y,terrain:ground.data,evidence,hasLandmark(key){return named.some(n=>(n.profile?.key||n.key)===key);},focusLandmark(key){const n=named.find(n=>(n.profile?.key||n.key)===key);if(n){ui.select.value=String(named.indexOf(n));focus(n);}},buildingCount:nodes.length+additions.built.length+(oldSite?1:0),update,blocked,focusOld(side=1,straight=false){focus(oldSite,side,straight);},show(){walkPoint=null;inspection=null;controls.maxDistance=1700;camera.far=3000;camera.updateProjectionMatrix();scene.fog.near=1650;scene.fog.far=2900;const scale=Math.min(1.63,Math.max(1,1.08/camera.aspect));
 const portrait=camera.aspect<.86;
 camera.position.set(portrait?14:638,portrait?1020*scale:711,portrait?795:343);
 controls.target.set(0,0,portrait?110:142);
 ui.select.value='';document.querySelector('#selectedPhoto').hidden=true;
 document.querySelector('#elevationRefs').replaceChildren();
 controls.update();ui.status.textContent=ground.data?'Measured terrain · mapped streets and paths':'Flat fallback · elevation data unavailable';}};
}

// Build a single subject with the same generators and local grade used on campus.
// The workshop translates its origin only after construction in site coordinates.
export function isolate(record,{data,ground,evidence,imagery,grounds,buildOldCentre,oldPlan}){
 const {id}=record,feature=data.features.find(f=>f.kind==='building'&&String(f.id)===id);
 const batchForSubject=batch();
 if(id==='862174546'){
   const fit=oldCentreFrame(feature.points,oldPlan);
   const model=new THREE.Group();
   model.scale.set(fit.sx,1,fit.sz);
   model.userData.rebuild=opts=>{
     const box=(x,y,z,w,h,d,color,roll=0)=>batchForSubject.box(x,y,z,w,h,d,color,0,roll);
     model.userData.audit=buildOldCentre(box,opts);
     batchForSubject.finish(model,true);
   };
   assembleOldCentre({...fit,baseY:ground.foundation(feature.points)},model,ground,evidence.buildings[id]);
   return model;
 }
 if(record.kind==='Family'||record.kind==='Athletics'){
   grounds.buildCampus({data,ground,b:batchForSubject,evidence,frame,inside,photoFront,residenceOutline,dist,
      only:id,catalog:new Map([[id,record]])});
   const model=batchForSubject.finish(new THREE.Group(),true);
   masonryFinish(model);
   return model;
 }
 const profile=profiles.find(p=>p.id===id);
 const n=prepareBuilding(feature,ground,profile,evidence,imagery,record);
 const model=makeDetail(n);
 model.position.y=n.baseY;
 return model;
}
