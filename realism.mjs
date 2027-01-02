// The realistic finish. Building generators keep describing exteriors as boxes in
// metres; this module turns those boxes into textured walls, sloped roofs, round
// columns and leafy planting, and lights them. Nothing here changes a dimension.
//
// 1. Builder    collects boxes, fuses courses of brick into walls and turns any
//               stack of small steps (gables, hips, arches) into one smooth slope.
// 2. Roofs      fits crisp planes to the measured roof samples.
// 3. Planting   trees, hedges and shrubs made from twig cards (textures/foliage.webp).
// 4. Shaders    one surface material for everything built, one for leaves, one for grass.
// 5. Ground     terrain in three levels of detail, and the land beyond the survey.
// 6. Stage      sky, sun, haze, shadows, and quality that adapts to the computer.
import * as THREE from 'three';
import {SUN} from './sun.mjs';
import {flatWalls,panels,blended} from './facade.mjs';

const KIND={brick:0,stone:1,shingle:2,concrete:3,asphalt:4,lawn:5,paver:6,bark:7,hedge:8,glass:9,metal:10,lamp:11};
const LAYERS=10,TILE=512,CELL=64;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t;
const random=seed=>{let x=Number(seed)||1;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};};

// ---------------------------------------------------------------- colour ----
// The generators choose colours for plain boxes. Read each one as a material and
// move it from a pastel to what that material measures in daylight.
const shades=new Map(),named=new Map([[0x658e84,KIND.metal],[0x94815b,KIND.metal],[0x456961,KIND.metal],[0x9f7952,KIND.metal],[0x70512f,KIND.metal],[0xcda159,KIND.metal],[0xb89957,KIND.metal],[0x856434,KIND.metal],[0x668a7f,KIND.stone],[0x799b8c,KIND.stone]]);
function shade(hex){
 let s=shades.get(hex);if(s)return s;
 const R=hex>>16&255,G=hex>>8&255,B=hex&255,hi=Math.max(R,G,B),lo=Math.min(R,G,B),l=(hi+lo)/510;
 let k=KIND.stone,c=[R,G,B];
 if(named.has(hex))k=named.get(hex);
 else if(hex===0xffefc9||hex===0xf0dbc1||hex===0xdecb9f)k=KIND.lamp;
 else if(G>=R*1.03&&G>B*1.18){k=KIND.hedge;c=[74,82,62];}
 else if(B>R*1.2&&B>=G*.985&&l>.229&&l<.56){k=KIND.glass;c=[104,118,128];}
 else if(R>G*1.17&&R>B*1.38&&l<.66){k=KIND.brick;const g=R*.30+G*.52+B*.18;c=[lerp(R,g,.13)*.88,lerp(G,g,.13)*.89,lerp(B,g,.13)*.92];}
 else if(hi-lo<30&&l>.2&&l<.66){k=KIND.shingle;c=c.map(v=>v*.93);}
 else if(l>.66)c=[R*.965,G*.955,B*.93];
 else if(l<.24&&hi-lo<40)k=KIND.metal;
 s={k,c:[...c.map(v=>clamp(Math.round(v),0,255)),k]};shades.set(hex,s);return s;
}
const leafy=hex=>shade(hex).k===KIND.hedge;

// -------------------------------------------------------------- geometry ----
// Triangles that are not boxes: slopes, columns, trunks. One normal per corner.
class Shell{
 constructor(){this.p=[];this.n=[];this.t=[];}
 get count(){return this.p.length/3;}
 tri(a,b,c,tint,na,nb=na,nc=na){
  if(!na){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
   const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z);if(l<1e-9)return;na=nb=nc=[x/l,y/l,z/l];}
  this.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);this.n.push(...na,...nb,...nc);this.t.push(...tint,...tint,...tint);
 }
 quad(a,b,c,d,tint,na,nb=na,nc=na,nd=na){this.tri(a,b,c,tint,na,nb,nc);this.tri(a,c,d,tint,na,nc,nd);}
 // A solid of revolution. Profile runs from the bottom up as [radius, height].
 lathe(x,z,profile,tint,sides=20){
  const at=(r,y,i)=>{const a=i/sides*Math.PI*2;return [x+r*Math.cos(a),y,z+r*Math.sin(a)];};
  for(let j=1;j<profile.length;j++){
   const [r,y]=profile[j-1],[s,v]=profile[j],l=Math.hypot(s-r,v-y)||1,up=(r-s)/l,out=(v-y)/l;
   for(let i=0;i<sides;i++){
    const A=i/sides*Math.PI*2,B=(i+1)/sides*Math.PI*2,na=[Math.cos(A)*out,up,Math.sin(A)*out],nb=[Math.cos(B)*out,up,Math.sin(B)*out];
    this.quad(at(r,y,i),at(s,v,i),at(s,v,i+1),at(r,y,i+1),tint,na,na,nb,nb);
   }
  }
 }
 tube(a,b,ra,rb,tint,sides=6){
  const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),u=new THREE.Vector3(d.y,d.z,-d.x).cross(d).normalize(),v=u.clone().cross(d);
  const ring=(o,r,i)=>{const t=i/sides*Math.PI*2,c=Math.cos(t),s=Math.sin(t),n=[u.x*c+v.x*s,u.y*c+v.y*s,u.z*c+v.z*s];return [[o[0]+n[0]*r,o[1]+n[1]*r,o[2]+n[2]*r],n];};
  for(let i=0;i<sides;i++){const [p,n]=ring(a,ra,i),[q]=ring(b,rb,i),[r,m]=ring(a,ra,i+1),[s]=ring(b,rb,i+1);this.quad(p,r,s,q,tint,n,m,m,n);}
 }
}

// Box rows share one layout: centre, size, colour, yaw, roll.
export class Builder{
 constructor(look){this.look=look;this.rows=[];this.last=null;this.shell=new Shell();this.cards=new Cards();this.greens=[];this.mix=new Map();}
 box(x,y,z,w,h,d,c,a=0,roll=0){
  if(!(w>0&&h>0&&d>0))return;
  if(typeof c==='string')c=parseInt(c.slice(1),16);
  const L=this.last;
  // Lay a course: extend the previous brick when this one continues it.
  if(L&&!roll&&!L.roll&&a===L.a&&Math.abs(y-L.y)<1e-6&&Math.abs(h-L.h)<1e-6&&(Math.abs(d-L.d)<1e-6||Math.abs(w-L.w)<1e-6)&&(c===L.c||shade(c).k===KIND.brick&&shade(L.c).k===KIND.brick)){
   const dx=x-L.x,dz=z-L.z,along=dx*L.ca-dz*L.sa,off=dx*L.sa+dz*L.ca,gap=Math.abs(along)-(w+L.w)/2;
   if(Math.abs(d-L.d)<1e-6&&Math.abs(off)<1e-3&&gap>-.004&&gap<.02){
    const s=Math.sign(along),far=along+s*w/2,near=-s*L.w/2,mid=(far+near)/2;
    L.x+=mid*L.ca;L.z-=mid*L.sa;L.w=Math.abs(far-near);
    if(c!==L.c)this.blend(L.c,c,w*h);return;
   }
   if(Math.abs(along)<1e-3&&Math.abs(w-L.w)<1e-6&&Math.abs(off)-(d+L.d)/2>-.004&&Math.abs(off)-(d+L.d)/2<.02){
    const s=Math.sign(off),far=off+s*d/2,near=-s*L.d/2,mid=(far+near)/2;
    L.x+=mid*L.sa;L.z+=mid*L.ca;L.d=Math.abs(far-near);
    if(c!==L.c)this.blend(L.c,c,d*h);return;
   }
  }
  const row={x,y,z,w,h,d,c,a,roll,ca:Math.cos(a),sa:Math.sin(a),cell:w===h&&d<h};
  if(!roll&&leafy(c)&&h>.12&&w<5&&d<5){this.greens.push(row);return;}
  this.rows.push(row);this.last=row;
 }
 // Bricks laid side by side in several colours belong to one wall. Remember the
 // family so that the whole wall takes its average instead of a patchwork.
 blend(a,b,area){
  const find=c=>{let n=this.mix.get(c);if(!n){const s=shade(c).c;this.mix.set(c,n={up:null,sum:[0,0,0,0],c:s});}while(n.up)n=n.up;return n;};
  const A=find(a),B=find(b),s=shade(b).c;
  if(A!==B){B.up=A;for(let i=0;i<4;i++)A.sum[i]+=B.sum[i];}
  for(let i=0;i<3;i++)A.sum[i]+=s[i]*area;A.sum[3]+=area;
 }
 tint(c){
  let n=this.mix.get(c);const s=shade(c);if(!n||s.k!==KIND.brick)return s.c;
  while(n.up)n=n.up;return n.sum[3]?[...n.sum.slice(0,3).map(v=>Math.round(v/n.sum[3])),KIND.brick]:s.c;
 }
 root(c){let n=this.mix.get(c);if(!n)return c;while(n.up)n=n.up;return n;}
 column(x,z,y0,y1,r,c,sides=22){
  const t=shade(c).c,len=y1-y0,shaft=[];
  for(let i=0;i<=8;i++){const u=i/8;shaft.push([r*(1-.16*u*u),lerp(y0+.30,y1-.36,u)]);}
  this.shell.lathe(x,z,[[0,y0+.16],[r*1.30,y0+.16],[r*1.34,y0+.20],[r*1.30,y0+.245],[r*1.10,y0+.26],[r*1.08,y0+.29],...shaft,
   [r*.97,y1-.345],[r*.97,y1-.31],[r*.88,y1-.30],[r*.90,y1-.22],[r*1.12,y1-.135],[r*1.24,y1-.105],[0,y1-.105]],t,sides);
  this.rows.push(...[[y0+.08,r*2.8,.16],[y1-.052,r*2.62,.106]].map(([y,w,h])=>({x,y,z,w,h,d:w,c,a:0,roll:0,ca:1,sa:0})));
 }
 tree(x,y,z,h,seed){plantTree(this,x,y,z,h,seed);return 1;}
 hedge(points,width,height,ground,seed){return plantHedge(this,points,width,height,ground,seed);}
 roof(n,color){return layRoof(this,n,color);}
 sweep(hall){return sweepRoof(this,hall);}
 // A plain box function for generators that do not know about this class.
 plain(){const f=(x,y,z,w,h,d,c,roll=0)=>this.box(x,y,z,w,h,d,c,0,roll);f.column=(x,z,y0,y1,r,c)=>this.column(x,z,y0,y1,r,typeof c==='string'?parseInt(c.slice(1),16):c);return f;}
 // Brickwork between openings, as panels. Openings are [left, right, bottom, top].
 courses(openings,left,right,bottom,top,colors,put){
  let i=0;const c=blended(()=>colors[i++%colors.length]);
  panels(openings.map(([l,r,y,t])=>({l,r,y,t})),left,right,bottom,top,(u,y,w,h)=>put(u,y,w,h,c));
 }
 // The distant version of a building: its exact outline, windows and roof.
 mass(n,color){
  const p=open(n.p),sign=Math.sign(area2(p)),h=n.height,brick=wallTint(n),s=this.shell;
  for(let i=0;i<p.length;i++){
   const [x,z]=p[i],[u,w]=p[(i+1)%p.length],len=Math.hypot(u-x,w-z);if(len<.02)continue;
   const a=[x,-.3,z],b=[u,-.3,w],c=[u,h,w],d=[x,h,z];if(sign>0)s.quad(a,d,c,b,brick);else s.quad(a,b,c,d,brick);
   if(len<1)continue;
   const angle=-Math.atan2(w-z,u-x),nx=(w-z)/len*sign,nz=-(u-x)/len*sign,put=(t,y,out,W,H,D,c)=>this.box(x+(u-x)*t+nx*out,y,z+(w-z)*t+nz*out,W,H,D,c,angle);
   const floors=Math.max(1,Math.min(8,Math.round(h/3.4))),bays=Math.max(1,Math.round(len/3.2)),W=Math.min(1.16,len/bays*.5),H=Math.min(1.75,h/floors*.52);
   if(len>=2)for(let j=0;j<floors;j++)for(let k=0;k<bays;k++){const t=(k+.5)/bays,y=(j+.56)*h/floors;put(t,y,.01,W+.22,H+.24,.10,0xe8e3d6);put(t,y,.05,W,H,.05,0x344e59);}
   put(.5,h-.16,.02,len,.26,.22,0xe1d8c2);
  }
  return layRoof(this,n,color,true);
 }
 finish(group){return this.look.place(this,group);}

 // Settle everything into render-ready lists.
 settle(){
  const boxes=[],bands=new Map();
  for(const r of this.rows){
   if(r.roll){this.slab(r);continue;}
   const key=this.root(r.c);
   if(!bands.has(key))bands.set(key,new Map());
   const m=bands.get(key),a=Math.round(r.a*2000);
   if(!m.has(a))m.set(a,[]);m.get(a).push(r);
  }
  for(const m of bands.values())for(const rows of m.values())this.stack(rows,boxes);
  this.foliate(boxes);
  return {boxes,shell:this.shell,cards:this.cards};
 }
 slab(r){ // a rolled box, such as a raking cornice
  const c=Math.cos(r.roll),s=Math.sin(r.roll),t=this.tint(r.c);
  const at=(i,j,k)=>{const u=i*r.w/2,v=j*r.h/2,w=k*r.d/2,X=u*c-v*s,Y=u*s+v*c;return [r.x+X*r.ca+w*r.sa,r.y+Y,r.z-X*r.sa+w*r.ca];};
  this.solid([at(-1,-1,-1),at(1,-1,-1),at(1,-1,1),at(-1,-1,1)],[at(-1,1,-1),at(1,1,-1),at(1,1,1),at(-1,1,1)],t,true,true);
 }
 solid(b,t,tint,bottom,top){
  const s=this.shell;
  for(let i=0;i<4;i++){const j=(i+1)%4;s.quad(b[i],t[i],t[j],b[j],tint);}
  if(top)s.quad(t[0],t[3],t[2],t[1],tint);
  if(bottom)s.quad(b[0],b[1],b[2],b[3],tint);
 }
 // Find boxes of one colour standing exactly on one another. Equal outlines fuse
 // into a taller box. A steady drift in the outline is a slope drawn in steps.
 stack(rows,out){
  const n=rows.length,buckets=new Map(),q=100;
  const key=(y,u,v)=>(Math.imul(y,73856093)^Math.imul(u,19349663)^Math.imul(v,83492791))|0;
  for(const r of rows){
   const U=r.x*r.ca-r.z*r.sa,V=r.x*r.sa+r.z*r.ca;
   r.l=U-r.w/2;r.r=U+r.w/2;r.f=V-r.d/2;r.b=V+r.d/2;r.y0=r.y-r.h/2;r.y1=r.y+r.h/2;r.U=Math.floor(U/3);r.V=Math.floor(V/3);r.up=r.down=null;r.cost=Infinity;
   const k=key(Math.round(r.y0*q),r.U,r.V);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(r);
  }
  if(n>1)for(const r of rows){
   const Y=Math.round(r.y1*q);let best=null,cost=Infinity;
   for(let y=Y-1;y<=Y+2;y++)for(let u=r.U-1;u<=r.U+1;u++)for(let v=r.V-1;v<=r.V+1;v++){
    const list=buckets.get(key(y,u,v));if(!list)continue;
    for(const o of list){
     if(o===r||o.y0-r.y1>.0125||o.y0-r.y1<-.012||o.y<=r.y)continue;
     const a=Math.abs(o.l-r.l),b=Math.abs(o.r-r.r),c=Math.abs(o.f-r.f),d=Math.abs(o.b-r.b),sum=a+b+c+d;
     if(sum>=cost)continue;
     if(sum>.02){
      const most=Math.max(a,b,c,d);
      if(r.h>.36||Math.abs(o.h-r.h)>.008||most>Math.max(.06,30*r.h)||o.l>r.r+.02||o.r<r.l-.02||o.f>r.b+.02||o.b<r.f-.02)continue;
     }
     best=o;cost=sum;
    }
   }
   if(best&&cost<best.cost){if(best.down)best.down.up=null;best.down=r;best.cost=cost;r.up=best;}
  }
  for(const r of rows){
   if(r.down)continue;
   const run=[];for(let o=r;o;o=o.up)run.push(o);
   if(run.length===1){out.push(r);continue;}
   // Split where the outline jumps: that is a new part, not a slope.
   const move=run.map((o,i)=>i?Math.max(Math.abs(o.l-run[i-1].l),Math.abs(o.r-run[i-1].r),Math.abs(o.f-run[i-1].f),Math.abs(o.b-run[i-1].b)):0);
   let part=[run[0]];
   const close=()=>{this.raise(part,out);};
   for(let i=1;i<run.length;i++){
    const before=i>1&&part.length>1?move[i-1]:move[i+1]??move[i],after=move[i+1]??move[i];
    if(move[i]>3*Math.max(before,after)+.05){close();part=[];}
    part.push(run[i]);
   }
   close();
  }
 }
 raise(run,out){
  const first=run[0],last=run.at(-1);
  const steps=run.filter((o,i)=>i&&Math.abs(o.l-run[i-1].l)+Math.abs(o.r-run[i-1].r)+Math.abs(o.f-run[i-1].f)+Math.abs(o.b-run[i-1].b)>.012).length;
  const drift=Math.max(...run.map(o=>Math.abs(o.l-first.l)+Math.abs(o.r-first.r)+Math.abs(o.f-first.f)+Math.abs(o.b-first.b)));
  if(!steps||drift<.03){const y0=first.y0,y1=last.y1;out.push({...first,y:(y0+y1)/2,h:y1-y0});return;}
  if(steps<3||run.some(o=>o.cell)){out.push(...run);return;}
  const K=['l','r','f','b'],n=run.length,nodes=[];
  for(let i=0;i<=n;i++){
   const a=run[i-1],b=run[i],o={y:b?b.y0:a.y1};
   for(const k of K)o[k]=a&&b?(a[k]+b[k])/2:b?b[k]-(run[i+1][k]-b[k])/2:a[k]+(a[k]-run[i-2][k])/2;
   if(o.l>o.r)o.l=o.r=(o.l+o.r)/2;if(o.f>o.b)o.f=o.b=(o.f+o.b)/2;
   nodes.push(o);
  }
  // A thin member that follows a curve, such as an arch ring, keeps its
  // thickness square to the curve instead of thinning where the curve is flat.
  for(const [lo,hi] of [['l','r'],['f','b']]){
   const wide=first[hi]-first[lo];if(wide>.62)continue;
   for(let i=0;i<=n;i++){
    const p=nodes[Math.max(0,i-1)],q=nodes[Math.min(n,i+1)],dl=q[lo]-p[lo],dr=q[hi]-p[hi],dy=q.y-p.y,go=Math.abs(dl+dr)/2;
    if(go<dy*.5||Math.abs(dl-dr)>.3*go)continue;
    const grow=wide*(Math.min(4,Math.max(1,.62*Math.hypot(go,dy)/dy))-1)/2;
    nodes[i]['_'+lo]=nodes[i][lo]-grow;nodes[i]['_'+hi]=nodes[i][hi]+grow;
   }
   for(const o of nodes)for(const k of [lo,hi])if(o['_'+k]!==undefined)o[k]=o['_'+k];
  }
  // Drop sections that lie on the line between their neighbours.
  const keep=[0];
  for(let i=0;i<n;){
   let j=i+1;
   while(j<n){
    const e=j+1,A=nodes[i],B=nodes[e];let ok=true;
    for(let m=i+1;m<e&&ok;m++){const t=(nodes[m].y-A.y)/(B.y-A.y);ok=K.every(k=>Math.abs(lerp(A[k],B[k],t)-nodes[m][k])<.012);}
    if(!ok)break;j=e;
   }
   keep.push(j);i=j;
  }
  const {ca,sa}=first,at=(u,y,v)=>[u*ca+v*sa,y,-u*sa+v*ca],ring=o=>[at(o.l,o.y,o.f),at(o.r,o.y,o.f),at(o.r,o.y,o.b),at(o.l,o.y,o.b)];
  const tint=this.tint(first.c);
  for(let i=1;i<keep.length;i++)this.solid(ring(nodes[keep[i-1]]),ring(nodes[keep[i]]),tint,i===1,i===keep.length-1);
 }
 // Green boxes are clipped shrubs. Cover only the outside of each clump.
 foliate(out){
  if(!this.greens.length)return;
  const grid=new Map(),cell=.7,key=(x,y,z)=>x*73856093^y*19349663^z*83492791;
  for(const g of this.greens){const s=Math.hypot(g.w,g.d)/2;
   for(let i=Math.floor((g.x-s)/cell);i<=Math.floor((g.x+s)/cell);i++)for(let k=Math.floor((g.z-s)/cell);k<=Math.floor((g.z+s)/cell);k++)for(let j=Math.floor((g.y-g.h/2)/cell);j<=Math.floor((g.y+g.h/2)/cell);j++){const q=key(i,j,k);if(!grid.has(q))grid.set(q,[]);grid.get(q).push(g);}}
  const covered=(x,y,z,self)=>(grid.get(key(Math.floor(x/cell),Math.floor(y/cell),Math.floor(z/cell)))||[]).some(g=>{
   if(g===self||Math.abs(y-g.y)>g.h/2-.01)return false;const dx=x-g.x,dz=z-g.z;
   return Math.abs(dx*g.ca-dz*g.sa)<g.w/2-.01&&Math.abs(dx*g.sa+dz*g.ca)<g.d/2-.01;});
  const rnd=random(Math.round(this.greens[0].x*977+this.greens[0].z*3571));
  for(const g of this.greens){
   out.push({...g,w:Math.max(.08,g.w-.1),h:Math.max(.08,g.h-.05),d:Math.max(.08,g.d-.1),y:g.y-.03});
   leafSkin(this.cards,g,rnd,52,.20,covered);
  }
 }
}

// -------------------------------------------------------------- planting ----
// A card is a twig of leaves: centre, size, facing, atlas tile and tint.
const LEAF=11;
class Cards{
 constructor(room=64){this.a=new Float32Array(room*LEAF);this.length=0;}
 push(...v){const o=this.length++*LEAF;if(o+LEAF>this.a.length){const a=new Float32Array(this.a.length*2);a.set(this.a);this.a=a;}this.a.set(v,o);return o;}
 take(from,i,lift=0){const o=this.length++*LEAF;if(o+LEAF>this.a.length){const a=new Float32Array(this.a.length*2);a.set(this.a);this.a=a;}for(let k=0;k<LEAF;k++)this.a[o+k]=from.a[i*LEAF+k];this.a[o+1]+=lift;return o;}
 // Any leading share of a shuffled list still describes the whole plant.
 shuffled(rnd){const n=this.length,order=new Uint32Array(n);for(let i=0;i<n;i++)order[i]=i;for(let i=n-1;i>0;i--){const j=Math.floor(rnd()*(i+1)),t=order[i];order[i]=order[j];order[j]=t;}const out=new Cards(n||1);for(let i=0;i<n;i++)out.take(this,order[i]);return out;}
}
const card=(list,...v)=>list.push(...v);
function leafSkin(cards,g,rnd,density,size,covered){
 const top=g.w*g.d,side=g.w*g.h*2,end=g.d*g.h*2,area=top+side+end,n=Math.min(2200,Math.ceil(area*density));
 for(let i=0;i<n;i++){
  const f=rnd()*area;let u=(rnd()-.5)*g.w,v=(rnd()-.5)*g.h,w=(rnd()-.5)*g.d,nx=0,ny=.35,nz=0;
  if(f<top){v=g.h/2;ny=1;}
  else if(f<top+side){const s=rnd()<.5?-1:1;w=s*g.d/2;nx=g.sa*s;nz=g.ca*s;}
  else{const s=rnd()<.5?-1:1;u=s*g.w/2;nx=g.ca*s;nz=-g.sa*s;}
  const x=g.x+u*g.ca+w*g.sa,y=g.y+v,z=g.z-u*g.sa+w*g.ca;
  if(covered?.(x,y,z,g))continue;
  const low=clamp((v/g.h+.5)*1.1),k=.52+.42*low+rnd()*.16;
  const sprig=rnd()<.3?0:3;card(cards,x-nx*.03,y-.02,z-nz*.03,size*(sprig?.75+rnd()*.5:1.25),nx+u/g.w*.8*g.ca+(rnd()-.5)*.35,ny+v/g.h*.5+.25,nz-u/g.w*.8*g.sa+(rnd()-.5)*.35,sprig,k*.80,k*.92,k*.72);
 }
}
function plantHedge(b,points,width,height,ground,seed){
 const rnd=random(seed);let made=0;
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],[u,w]=points[i],len=Math.hypot(u-x,w-z);if(len<.02)continue;
  const n=Math.max(1,Math.round(len/1.1)),a=-Math.atan2(w-z,u-x),ca=Math.cos(a),sa=Math.sin(a);
  for(let j=0;j<n;j++){
   const t=(j+.5)/n,X=lerp(x,u,t),Z=lerp(z,w,t),y=ground.y(X,Z)-.06,H=height+.06,g={x:X,y:y+H/2,z:Z,w:len/n+.02,h:H,d:width,a,ca,sa,roll:0,c:0x3b623c};
   b.rows.push({...g,w:g.w+.02,h:H-.06,d:Math.max(.1,width-.12),y:g.y-.03});
   leafSkin(b.cards,{...g,w:len/n},rnd,46,.21);made++;
  }
 }
 b.last=null;return made;
}
// A broadleaf tree, one metre tall: a trunk that forks, limbs that reach into the
// lumps of the crown, and twig cards over each lump, darker inside and underneath.
const crowns=[],FORMS=12;
function crown(form){
 if(crowns[form])return crowns[form];
 const rnd=random(7001+form*977);for(let i=0;i<5;i++)rnd();
 const tall=form%4===3,wide=form%4===0,R=tall?.20:wide?.36:.29,fork=tall?.17:.21+rnd()*.05,shell=new Shell(),bark=[255,255,255,KIND.bark],r0=.0165;
 const fx=(rnd()-.5)*.05,fz=(rnd()-.5)*.05,mid=(fork+1)/2+.01,half=(1-fork)*.55,lumps=[],n=tall?17:22;
 shell.tube([0,-.03,0],[0,.035,0],r0*1.75,r0*1.12,bark,8);shell.tube([0,.035,0],[fx,fork,fz],r0*1.12,r0*.85,bark,8);
 for(let i=0;i<n;i++){
  const t=(i+.5)/n,lat=1-1.78*t,a=i*2.39996+rnd()*.8,ring=Math.sqrt(Math.max(0,1-lat*lat*.92))*(.62+rnd()*.14),size=R*(.30+rnd()*.16);
  lumps.push([fx+Math.cos(a)*ring*R,mid+lat*half*.72,fz+Math.sin(a)*ring*R,size]);
 }
 for(let i=0;i<5;i++)lumps.push([fx+(rnd()-.5)*R*.7,mid+(rnd()-.4)*half*.8,fz+(rnd()-.5)*R*.7,R*.46]);
 lumps.forEach(([u,v,w],i)=>{
  if(i%2)return;const k=.45+rnd()*.25,y0=lerp(fork*.9,mid,clamp((v-fork)/(1-fork))*.75),e=[lerp(fx,u,k),lerp(y0,v,k*.75),lerp(fz,w,k)];
  shell.tube([fx,y0,fz],e,r0*.42,r0*.24,bark,5);shell.tube(e,[u,v,w],r0*.24,r0*.07,bark,4);
 });
 shell.tube([fx,fork,fz],[fx,mid+half*.55,fz],r0*.8,r0*.15,bark,6);
 const list=new Cards(1100),area=lumps.reduce((q,l)=>q+l[3]*l[3],0),total=1050;
 for(const [u,v,w,q] of lumps){
  const count=Math.round(total*q*q/area),own=.88+rnd()*.24;
  for(let i=0;i<count;i++){
   const c=1-2*rnd(),t=rnd()*6.2832,f=Math.sqrt(1-c*c),depth=Math.cbrt(.32+.68*rnd()),nx=f*Math.cos(t),ny=c,nz=f*Math.sin(t);
   if(ny<-.5&&rnd()<.5)continue;
   const X=u+nx*q*depth*1.12,Y=v+ny*q*depth*.9,Z=w+nz*q*depth*1.12;
   // Distance from the heart of the crown stands in for how much sky a twig sees.
   const ox=(X-fx)/R,oy=(Y-mid)/half,oz=(Z-fz)/R,out=clamp(Math.hypot(ox,oy*.9,oz)),ao=clamp(.32+.50*out*out+.20*oy+.16*ny)*own*(.90+rnd()*.20),l=Math.hypot(ox,oy+.25,oz)||1;
   list.push(X,Y,Z,.066*(.75+rnd()*.5),nx*.50+ox/l*.75+(rnd()-.5)*.3,ny*.42+(oy+.25)/l*.75+.16,nz*.50+oz/l*.75+(rnd()-.5)*.3,0,ao,ao,ao);
  }
 }
 return crowns[form]={cards:list.shuffled(rnd),shell};
}
function plantTree(b,x,y,z,h,seed,few=false){
 const rnd=random((Math.round(x*131)*7919^Math.round(z*977)*104729^Number(seed)|0)>>>0||7);for(let i=0;i<4;i++)rnd();
 const {cards,shell}=crown(Math.floor(rnd()*FORMS)),species=Math.floor(rnd()*3),yaw=rnd()*6.2832,ca=Math.cos(yaw),sa=Math.sin(yaw),wide=h*(.92+rnd()*.20);
 const light=.94+rnd()*.20,r=light*(.90+rnd()*.28),g=light,u=light*(.70+rnd()*.24),T=b.shell,bark=.86+rnd()*.24,tint=[Math.round(150*bark),Math.round(140*bark),Math.round(126*bark),KIND.bark];
 const limit=few?48*9:shell.p.length; // a distant tree keeps only its trunk
 for(let i=0;i<Math.min(limit,shell.p.length);i+=3){
  const X=shell.p[i],Z=shell.p[i+2],nx=shell.n[i],nz=shell.n[i+2],thick=h<9?1.15:1;
  T.p.push(x+(X*ca+Z*sa)*wide*thick,y+shell.p[i+1]*h,z+(Z*ca-X*sa)*wide*thick);T.n.push(nx*ca+nz*sa,shell.n[i+1],nz*ca-nx*sa);T.t.push(...tint);
 }
 const n=few?36:cards.length,grow=few?4.4:1,A=cards.a;
 for(let i=0;i<n;i++){
  const o=i*LEAF,X=A[o],Z=A[o+2],nx=A[o+4],nz=A[o+6];
  b.cards.push(x+(X*ca+Z*sa)*wide,y+A[o+1]*h,z+(Z*ca-X*sa)*wide,A[o+3]*h*grow,nx*ca+nz*sa,A[o+5],nz*ca-nx*sa,species,A[o+8]*r,A[o+9]*g,A[o+10]*u);
 }
}
const shadeOf=(r,g,b,k)=>[Math.round(r),Math.round(g),Math.round(b),k];

// ----------------------------------------------------------------- roofs ----
function open(p){const q=p.map(a=>[a[0],a[1]]);if(q.length>1&&Math.hypot(q[0][0]-q.at(-1)[0],q[0][1]-q.at(-1)[1])<.01)q.pop();return q;}
const area2=p=>p.reduce((s,[x,z],i)=>{const [u,w]=p[(i+1)%p.length];return s+x*w-u*z;},0);
function grow(p,by){ // move every edge outward, with limited mitres
 const sign=Math.sign(area2(p)),n=p.length;
 return p.map(([x,z],i)=>{
  const a=p[(i+n-1)%n],b=p[(i+1)%n],ul=Math.hypot(x-a[0],z-a[1])||1,vl=Math.hypot(b[0]-x,b[1]-z)||1;
  const ux=(z-a[1])/ul*sign,uz=-(x-a[0])/ul*sign,vx=(b[1]-z)/vl*sign,vz=-(b[0]-x)/vl*sign,k=1/Math.max(.45,1+ux*vx+uz*vz);
  return [x+(ux+vx)*k*by,z+(uz+vz)*k*by];
 });
}
// Keep the part of a footprint where one plane is the lowest of them all.
function clip(poly,a,b,c){
 const out=[],f=p=>a*p[0]+b*p[1]+c;
 for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],u=f(p),v=f(q);
  if(u>=-1e-7)out.push(p);if((u>1e-7&&v<-1e-7)||(u<-1e-7&&v>1e-7)){const t=u/(u-v);out.push([lerp(p[0],q[0],t),lerp(p[1],q[1],t)]);}}
 return out;
}
const planeY=(P,x,z)=>P[0]*x+P[1]*z+P[2];
function triangulate(ring){
 const c=ring.map(([x,z])=>new THREE.Vector2(x,z));if(c.length<3)return [];
 return THREE.ShapeUtils.triangulateShape(c,[]).map(t=>t.map(i=>ring[i]));
}
function upright(shell,a,b,c,tint){ // wind a roof triangle so that it faces the sky
 const y=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
 if(y>0)shell.tri(a,b,c,tint);else shell.tri(a,c,b,tint);
}
// Lay a surface over a ring. `at` returns [height, plane id]. Each plane stays in
// large triangles, and an edge that crosses a ridge or valley is cut exactly there.
function drape(shell,ring,at,tint,fine=.3,slack=.03,coarse=9){
 const memo=new Map(),P=(x,z)=>{const k=Math.round(x*500)*4194304+Math.round(z*500);let v=memo.get(k);if(!v){const [y,id]=at(x,z);memo.set(k,v=[x,y,z,id]);}return v;};
 const plane=at.plane||(()=>null);
 const go=(a,b,c,level)=>{
  const e=[[a,b,c],[b,c,a],[c,a,b]].map(t=>[Math.hypot(t[0][0]-t[1][0],t[0][2]-t[1][2]),t]).sort((p,q)=>q[0]-p[0]),long=e[0][0];
  let split=long>coarse;
  if(!split&&long>fine&&level<22){
   const mid=(s,t)=>Math.abs(P((s[0]+t[0])/2,(s[2]+t[2])/2)[1]-(s[1]+t[1])/2);
   split=mid(a,b)>slack||mid(b,c)>slack||mid(c,a)>slack||Math.abs(P((a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3)[1]-(a[1]+b[1]+c[1])/3)>slack;
  }
  if(split&&level<22){
   let [p,q,r]=e[0][1],t=.5;
   for(const [len,[u,v,w]] of e){
    if(u[3]===v[3]||len<.2)continue;const A=plane(u[3]),B=plane(v[3]);if(!A||!B)continue;
    const du=planeY(A,u[0],u[2])-planeY(B,u[0],u[2]),dv=planeY(A,v[0],v[2])-planeY(B,v[0],v[2]),k=du/(du-dv);
    if(du*dv<0&&k>.03&&k<.97&&Math.abs(P(lerp(u[0],v[0],k),lerp(u[2],v[2],k))[1]-planeY(A,lerp(u[0],v[0],k),lerp(u[2],v[2],k)))<.04){[p,q,r]=[u,v,w];t=k;break;}
   }
   const m=P(lerp(p[0],q[0],t),lerp(p[2],q[2],t));go(p,m,r,level+1);go(m,q,r,level+1);return;
  }
  upright(shell,a,b,c,tint);
 };
 for(const t of triangulate(ring))go(...t.map(p=>P(...p)),0);
}
// Fascia, soffit and the wall that fills a gable up to the underside of the roof.
function trimRoof(b,wall,edge,at,eave,trim,brick,deep=.17){
 const s=b.shell,sign=Math.sign(area2(wall));
 for(let i=0;i<wall.length;i++){
  const j=(i+1)%wall.length,A=wall[i],B=wall[j],C=edge[i],D=edge[j],len=Math.hypot(B[0]-A[0],B[1]-A[1]),n=Math.max(1,Math.ceil(len/.7));
  for(let k=0;k<n;k++){
   const t=k/n,u=(k+1)/n,p=[lerp(A[0],B[0],t),lerp(A[1],B[1],t)],q=[lerp(A[0],B[0],u),lerp(A[1],B[1],u)],o=[lerp(C[0],D[0],t),lerp(C[1],D[1],t)],r=[lerp(C[0],D[0],u),lerp(C[1],D[1],u)];
   const hp=at(...p)[0],hq=at(...q)[0],ho=at(...o)[0],hr=at(...r)[0],face=(a,b,c,d,tint)=>sign>0?s.quad(a,d,c,b,tint):s.quad(a,b,c,d,tint);
   face([o[0],ho-deep,o[1]],[r[0],hr-deep,r[1]],[r[0],hr+.012,r[1]],[o[0],ho+.012,o[1]],trim);
   face([p[0],hp-deep-.02,p[1]],[q[0],hq-deep-.02,q[1]],[r[0],hr-deep,r[1]],[o[0],ho-deep,o[1]],trim);
   if(Math.max(hp,hq)>eave+.03)face([p[0],eave-.1,p[1]],[q[0],eave-.1,q[1]],[q[0],Math.max(eave-.1,hq-.03),q[1]],[p[0],Math.max(eave-.1,hp-.03),p[1]],brick);
  }
 }
}
// Quarter-metre roof samples on a metre grid become a few clean planes.
function planesFrom(grid,base){
 const S=new Map(),W=4096,step=grid.step;
 for(const [j,i,len,zq] of grid.runs)for(let k=0;k<len;k++)S.set(j*W+i+k,{i:i+k,j,h:zq/4-base,id:-1});
 const X=s=>grid.x0+s.i*step,Z=s=>grid.z0+s.j*step;
 const fit=list=>{ // least squares h = ax + bz + c, centred for accuracy
  let n=list.length,mx=0,mz=0,mh=0;for(const s of list){mx+=X(s);mz+=Z(s);mh+=s.h;}mx/=n;mz/=n;mh/=n;
  let xx=0,zz=0,xz=0,xh=0,zh=0;for(const s of list){const a=X(s)-mx,c=Z(s)-mz,h=s.h-mh;xx+=a*a;zz+=c*c;xz+=a*c;xh+=a*h;zh+=c*h;}
  const d=xx*zz-xz*xz;if(d<1e-6)return null;const a=(xh*zz-zh*xz)/d,c=(zh*xx-xh*xz)/d,p=[a,c,mh-a*mx-c*mz];
  let e=0;for(const s of list)e+=Math.abs(planeY(p,X(s),Z(s))-s.h);p.error=e/n;return p;};
 const near=(s,r)=>{const o=[];for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const q=S.get((s.j+j)*W+s.i+i);if(q)o.push(q);}return o;};
 const all=[...S.values()];
 for(const s of all){const list=near(s,2);s.p=list.length>8?fit(list):null;const q=near(s,1);s.s=q.reduce((t,o)=>t+o.h,0)/q.length;}
 const planes=[];
 for(const seed of all.filter(s=>s.p).sort((a,b)=>a.p.error-b.p.error)){
  if(seed.id>=0)continue;
  let plane=seed.p,list=[seed],next=8;const id=planes.length,front=[seed];seed.id=id;
  while(front.length){
   const s=front.pop();
   for(const q of near(s,1)){
    if(q.id>=0||!q.p||Math.abs(planeY(plane,X(q),Z(q))-q.h)>.34||Math.hypot(q.p[0]-plane[0],q.p[1]-plane[1])>.34)continue;
    q.id=id;list.push(q);front.push(q);
    if(list.length===next){plane=fit(list)||plane;next=Math.ceil(next*1.8);}
   }
  }
  if(list.length<8){for(const s of list)s.id=-1;continue;}
  plane=fit(list)||plane;
  if(Math.hypot(plane[0],plane[1])<.045){plane=[0,0,list.reduce((t,s)=>t+s.h,0)/list.length];}
  planes.push(plane);
 }
 if(!planes.length)planes.push([0,0,all.reduce((t,s)=>t+s.h,0)/all.length]);
 // Vents, trees over the eave and ridge samples join the neighbouring plane they fit best.
 for(let left=all.filter(s=>s.id<0),round=0;left.length&&round<40;round++){
  const next=[];
  for(const s of left){let best=-1,miss=Infinity;for(const q of near(s,1))if(q.id>=0){const e=Math.abs(planeY(planes[q.id],X(s),Z(s))-s.h);if(e<miss){miss=e;best=q.id;}}if(best>=0)next.push([s,best]);}
  if(!next.length)break;for(const [s,id] of next)s.id=id;left=left.filter(s=>s.id<0);
 }
 for(const s of all)if(s.id<0)s.id=0;
 // Join patches of one slope that noise had separated.
 const up=planes.map((_,i)=>i),find=i=>{while(up[i]!==i)i=up[i];return i;},touch=new Map();
 for(const s of all)for(const [u,v] of [[1,0],[0,1]]){const q=S.get((s.j+v)*W+s.i+u);if(!q||q.id===s.id)continue;const k=Math.min(s.id,q.id)*4096+Math.max(s.id,q.id),o=touch.get(k)||[0,0];o[0]+=Math.abs(planeY(planes[s.id],X(s),Z(s))-planeY(planes[q.id],X(s),Z(s)));o[1]++;touch.set(k,o);}
 for(const [k,[gap,count]] of touch){const a=Math.floor(k/4096),c=k%4096;if(gap/count<.26&&Math.hypot(planes[a][0]-planes[c][0],planes[a][1]-planes[c][1])<.15)up[find(c)]=find(a);}
 const groups=new Map();for(const s of all){s.id=find(s.id);if(!groups.has(s.id))groups.set(s.id,[]);groups.get(s.id).push(s);}
 for(const [id,list] of groups)if(list.length>20){const q=fit(list);if(q)planes[id]=Math.hypot(q[0],q[1])<.05?[0,0,list.reduce((t,s)=>t+s.h,0)/list.length]:q;}
 // Straighten the ragged edges between patches: each sample follows its neighbours.
 for(let round=0;round<3;round++){
  const next=all.map(s=>{const n=new Map();for(const q of near(s,round<2?2:1))n.set(q.id,(n.get(q.id)||0)+1);let best=s.id,c=(n.get(s.id)||0)+1;for(const [id,k] of n)if(k>c&&Math.abs(planeY(planes[id],X(s),Z(s))-s.s)<Math.abs(planeY(planes[s.id],X(s),Z(s))-s.s)+.9){c=k;best=id;}return best;});
  all.forEach((s,i)=>{s.id=next[i];});
 }
 const at=(x,z)=>{
  const i=Math.round((x-grid.x0)/step),j=Math.round((z-grid.z0)/step);let home=null,far=Infinity;
  for(let r=0;r<=5&&!home;r++)for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++){if(Math.max(Math.abs(u),Math.abs(v))<r)continue;const s=S.get((j+v)*W+i+u);if(!s)continue;const d=Math.hypot(X(s)-x,Z(s)-z);if(d<far){far=d;home=s;}}
  if(!home)return [planeY(planes[0],x,z),0];
  let id=home.id,y=planeY(planes[id],x,z);
  // Neighbouring planes meet in a ridge (take the lower) or a valley (the higher).
  // Planes that do not cross between the two samples are a step, and stay apart.
  for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){
   const q=S.get((home.j+v)*W+home.i+u);if(!q||q.id===id||q.id===home.id)continue;
   const A=planes[home.id],B=planes[q.id],here=planeY(A,X(home),Z(home))-planeY(B,X(home),Z(home)),there=planeY(A,X(q),Z(q))-planeY(B,X(q),Z(q)),t=planeY(B,x,z);
   if(here<=.02&&there>=-.02&&t<y||here>=-.02&&there<=.02&&t>y){if(Math.abs(t-y)<1.2){id=q.id;y=t;}}
  }
  return [y,id];
 };
 at.plane=i=>planes[i];return {planes,at};
}
const bricks={red:shade(0xa4614a).c,buff:shade(0xbd9a79).c,brown:shade(0x965b45).c};
function wallTint(n){return bricks[n.recipe?.brick]||bricks.red;}
function layRoof(b,n,color,far=false,slope=.48){
 const wall=open(n.p),record=n.evidence,model=record?.roofModel,eave=n.height,base=n.baseY||0;if(wall.length<3)return true;
 const tint=[...shade(color).c.slice(0,3),KIND.shingle],brick=wallTint(n);
 let planes=null,at=null,flat=false;
 if(model){
  const [cx,cz]=model.center,[ax,az]=model.axis,[hu,hv]=model.halfExtents,m=model.slope,k=model.interceptElevationM-model.datum-base;
  // u = (x-cx)ax+(z-cz)az along the ridge, v = -(x-cx)az+(z-cz)ax across it.
  const U=s=>[m*s*ax,m*s*az,k+m*(hu-s*(cx*ax+cz*az))],V=s=>[-m*s*az,m*s*ax,k+m*(hv-s*(-cx*az+cz*ax))];
  planes={'gable-long':()=>[V(1),V(-1)],'gable-short':()=>[U(1),U(-1)],hip:()=>[U(1),U(-1),V(1),V(-1)],'shed-long':()=>[U(1)],'shed-short':()=>[V(1)],flat:()=>[[0,0,k]]}[model.family]?.();
 }
 if(!planes&&record?.roofGrid?.runs?.length){const r=planesFrom(record.roofGrid,base);at=r.at;flat=r.planes.length>0&&r.planes.every(p=>Math.hypot(p[0],p[1])<.06);}
 if(!planes&&!at){
  if(!n.pitched)planes=[[0,0,eave+.12]];
  else{ // no measurements: a hip or gable of the estimated rise over the plan
   const sign=Math.sign(area2(wall)),lines=wall.map((p,i)=>{const q=wall[(i+1)%wall.length],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,nx=-(q[1]-p[1])/l*sign,nz=(q[0]-p[0])/l*sign;return {p,q,l,plane:[nx*slope,nz*slope,eave-slope*(nx*p[0]+nz*p[1])]};});
   at=(x,z)=>{let best=0,far=Infinity;lines.forEach((o,i)=>{const dx=o.q[0]-o.p[0],dz=o.q[1]-o.p[1],t=clamp(((x-o.p[0])*dx+(z-o.p[1])*dz)/(o.l*o.l)),d=Math.hypot(x-o.p[0]-t*dx,z-o.p[1]-t*dz);if(d<far-1e-4){far=d;best=i;}});
    const y=planeY(lines[best].plane,x,z),cap=eave+n.roofRise;return y>cap?[cap,99]:[y,best];};
   at.plane=id=>id===99?[0,0,eave+n.roofRise]:lines[id]?.plane;
  }
 }
 if(planes){flat=planes.every(p=>Math.hypot(p[0],p[1])<.06);at=(x,z)=>{let y=Infinity,id=0;planes.forEach((p,i)=>{const h=planeY(p,x,z);if(h<y){y=h;id=i;}});return [y,id];};}
 cover(b,wall,planes,at,eave,tint,brick,flat,far);
 return true;
}
function cover(b,wall,planes,at,eave,tint,brick,flat,far=false){
 const reach=flat?.10:.36,edge=grow(wall,reach),raw=at;
 // Never let the covering dip under the top of the walls that carry it.
 at=(x,z)=>{const [y,id]=raw(x,z);return y<eave-.22?[eave-.22,98]:[y,id];};
 at.plane=id=>id===98?[0,0,eave-.22]:raw.plane?.(id);
 if(planes&&!flat){
  planes.forEach((p,i)=>{
   let ring=edge;
   planes.forEach((q,j)=>{if(j!==i&&ring.length>2)ring=clip(ring,q[0]-p[0],q[1]-p[1],q[2]-p[2]+(j<i?-1e-9:0));});
   for(const t of triangulate(ring))upright(b.shell,...t.map(([x,z])=>[x,Math.max(eave-.22,planeY(p,x,z)),z]),tint);
  });
 }else drape(b.shell,edge,at,tint,far?.75:.3,far?.07:.03);
 trimRoof(b,wall,edge,at,eave,shade(0xe9e4d8).c,brick,flat?.30:.17);
}
// Halls whose roof is swept over the plan: gables, hips and courtyard returns.
// The frame puts u along the building and v across it.
function sweepRoof(b,{p,frame:r,base,h,rise,gable,rectangular,ridge=0,span=r.d,low=0,color,wall:brick}){
 const wall=open(p),ca=Math.cos(r.a),sa=Math.sin(r.a),eave=base+h,half=span/2,run=gable?half:Math.min(r.d/2,7.25),m=rise/run;
 const across=(s,k)=>[-sa*s,ca*s,k-s*(-sa*r.x+ca*r.z)],along=(s,k)=>[ca*s,sa*s,k-s*(ca*r.x+sa*r.z)],scale=P=>[P[0]*m,P[1]*m,P[2]*m+eave];
 let planes=null,at=null;
 if(gable&&!low)planes=[1,-1].map(s=>scale(across(s,half-s*ridge)));
 else if(!gable&&rectangular){planes=[1,-1].flatMap(s=>[scale(across(s,r.d/2)),scale(along(s,r.w/2))]);planes.push([0,0,eave+rise]);}
 if(planes)at=(x,z)=>{let y=Infinity,id=0;planes.forEach((q,i)=>{const t=planeY(q,x,z);if(t<y){y=t;id=i;}});return [y,id];};
 else if(gable)at=(x,z)=>{const v=-(x-r.x)*sa+(z-r.z)*ca-ridge,y=(half-Math.abs(v))*m;return y<low?[eave+low,2]:[eave+y,v<0?0:1];};
 else{
  const sign=Math.sign(area2(wall)),lines=wall.map((a,i)=>{const q=wall[(i+1)%wall.length],l=Math.hypot(q[0]-a[0],q[1]-a[1])||1,nx=-(q[1]-a[1])/l*sign,nz=(q[0]-a[0])/l*sign;return {a,q,l,plane:[nx*m,nz*m,eave-m*(nx*a[0]+nz*a[1])]};});
  at=(x,z)=>{let best=0,far=Infinity;lines.forEach((o,i)=>{const dx=o.q[0]-o.a[0],dz=o.q[1]-o.a[1],t=clamp(((x-o.a[0])*dx+(z-o.a[1])*dz)/(o.l*o.l)),d=Math.hypot(x-o.a[0]-t*dx,z-o.a[1]-t*dz);if(d<far-1e-4){far=d;best=i;}});
   const y=planeY(lines[best].plane,x,z);return y>eave+rise?[eave+rise,99]:[y,best];};
  at.plane=id=>id===99?[0,0,eave+rise]:lines[id]?.plane;
 }
 cover(b,wall,planes,at,eave,[...shade(color).c.slice(0,3),KIND.shingle],shade(brick).c,false);
 return true;
}

// --------------------------------------------------------------- shaders ----
const SURFACE_HEAD=`
uniform highp sampler2DArray uSurf,uRelief;uniform vec4 uFlat;
flat varying vec4 vTint;varying vec3 vWP,vWN;
float hash2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec3 lin(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
// tile in metres, relief, roughness, weathering
const vec4 PAR[12]=vec4[12](vec4(1.24,1.,.86,.55),vec4(2.2,.55,.62,.42),vec4(1.9,1.1,.88,.75),vec4(2.6,.8,.88,.85),
 vec4(1.7,.9,.93,.7),vec4(1.55,1.1,.96,1.),vec4(1.9,1.,.86,.6),vec4(.9,1.1,.95,.4),vec4(.8,1.,.78,.3),vec4(1.,0.,.05,.1),vec4(2.2,.3,.48,.3),vec4(1.,0.,.6,.1));
`;
const SURFACE_COLOR=`
#ifdef FLAT_TINT
 vec4 skin=uFlat;
#else
 vec4 skin=vTint;
#endif
 int K=int(skin.a*255.+.5),L=K;
 vec3 wN=normalize(vWN)*(gl_FrontFacing?1.:-1.);
 bool level=abs(wN.y)>.985;
 if(K==2){if(level)L=3;else if(wN.y<.1)L=1;}
 if(K==9&&wN.y>.3)L=2;
 vec3 wT=level?vec3(1.,0.,0.):normalize(vec3(wN.z,0.,-wN.x)),wB=level?vec3(0.,0.,-1.):cross(wN,wT);
 vec2 P=vec2(dot(vWP,wT),dot(vWP,wB)),q=P/PAR[L].x;
 vec3 tx=texture(uSurf,vec3(q,float(min(L,8)))).rgb,rl=texture(uRelief,vec3(q,float(min(L,8)))).rgb;
 vec3 nz=texture(uSurf,vec3(P*(K==5?.017:.115),9.)).rgb;
 if(L>8){tx=vec3(.5);rl=vec3(.5,.5,1.);}
 vec3 own=lin(skin.rgb),ink=own*tx*2.;
 if(K==0)ink=mix(vec3(.40,.365,.315),own,rl.b)*tx*2.;
 float worn=(nz.r*.6+nz.g*.4-.5)*1.15+(level?0.:(nz.b-.5)*.55);
 ink*=1.+PAR[L].w*worn;
 if(K==5){ink*=mix(vec3(.80,.90,.84),vec3(1.26,1.10,.82),nz.g);
  #ifdef FLAT_TINT
  // Past the campus the grass breaks into fields, each cut or planted differently.
  float out1=smoothstep(40.,110.,max(abs(vWP.x)-560.,max(-590.-vWP.z,vWP.z-740.)));
  if(out1>0.){vec2 f=vWP.xz+14.*sin(vWP.zx*.008);f=mat2(.94,.34,-.34,.94)*f/vec2(260.,170.);f.x+=.5*floor(f.y);float h=hash2(floor(f)+3.);vec2 e=min(fract(f),1.-fract(f));
   vec3 crop=h<.5?vec3(1.):h<.70?vec3(1.10,1.02,.88):h<.90?vec3(.82,.90,.84):vec3(1.22,1.05,.84);ink*=mix(vec3(1.),crop*(.72+.28*smoothstep(0.,.05,min(e.x,e.y))),out1);}
  #endif
 }
 if(K==9&&L==9)ink=own*(.55+.55*hash2(floor(P/vec2(.52,.70))));
 diffuseColor.rgb=ink;`;
const SURFACE_NORMAL=`
 vec2 tilt=(rl.xy*2.-1.)*PAR[L].y;
 if(L==9){vec2 pane=floor(P/vec2(.52,.70));tilt=(vec2(hash2(pane),hash2(pane+7.))-.5)*.030+vec2(sin(P.y*5.+P.x),cos(P.x*4.))*.0022;}
 vec3 bent=normalize(wT*tilt.x+wB*tilt.y+wN*sqrt(max(.05,1.-dot(tilt,tilt))));
 normal=normalize((viewMatrix*vec4(bent,0.)).xyz);`;
const HAZE_HEAD=`uniform sampler2D uRim;uniform vec4 uHaze;varying vec3 vFar;`;
// Distant things take the colour of the sky behind them, read from the panorama.
const HAZE=`{vec3 ray=vFar;float reach=length(ray);ray/=max(reach,1e-3);
 float fog=1.-exp(-pow(reach*uHaze.x,1.35));
 vec3 sky=texture2D(uRim,vec2(atan(ray.z,ray.x)*.15915494+.5,.5)).rgb;
 gl_FragColor.rgb=mix(gl_FragColor.rgb,sky,fog*uHaze.y);}`;
const BOX_HEAD=`attribute vec4 aAt;attribute vec3 aBy;`;
const BOX_TURN=`float bc=cos(aAt.w),bs=sin(aAt.w);`;
const LEAF_HEAD=`attribute vec4 iAt;attribute vec4 iFace;attribute vec4 iTint;attribute vec4 iTurn;uniform vec4 uEye;`;
const LEAF_PLACE=`
 vec2 heart=(floor(iAt.xz/${CELL}.)+.5)*${CELL}.;
 float share=clamp(pow(uEye.w/max(distance(vec3(heart.x,iAt.y,heart.y),uEye.xyz),uEye.w),1.2),.07,1.);
 vec3 axis=normalize(iTurn.xyz*2.-1.+vec3(.001));float turn=iTurn.w*6.2831853,tc=cos(turn),ts=sin(turn);
 float span=iAt.w*pow(share,-.46);
 // A spray right at the eye would only block the view, and costs the most to draw.
 span*=smoothstep(2.6,5.2,distance(iAt.xyz,uEye.xyz)/iAt.w);if(uEye.w>1e8)span=iAt.w;
 vec3 leafAt=vec3(position.xy*span,0.);
 leafAt=leafAt*tc+cross(axis,leafAt)*ts+axis*dot(axis,leafAt)*(1.-tc);`;
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
 `vec3 CustomToneMapping(vec3 color){vec3 c=pow(clamp(AgXToneMapping(color),0.,1.),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.62);
  float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.22)*mix(vec3(.96,.985,1.03),vec3(1.02,1.,.95),l);return pow(max(c,0.),vec3(2.2));}`);

const swap=(src,pairs)=>pairs.reduce((s,[a,b])=>{if(!s.includes(a))throw Error('Shader chunk missing: '+a);return s.replace(a,b);},src);
function materials(u){
 const unit=new THREE.BoxGeometry(1,1,1);
 function surface({boxes=false,flat=null,side=THREE.FrontSide}={}){
  const m=new THREE.MeshStandardMaterial({side,fog:false}),own=flat?{uFlat:{value:flat}}:{uFlat:{value:new THREE.Vector4()}};
  if(flat)m.defines={...m.defines,FLAT_TINT:''};
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,u,own);
   s.vertexShader=swap(s.vertexShader,[
    ['#include <common>','#include <common>\nflat varying vec4 vTint;varying vec3 vWP,vWN,vFar;\n#ifndef FLAT_TINT\nattribute vec4 aTint;\n#endif\n'+(boxes?BOX_HEAD:'')],
    ['#include <beginnormal_vertex>',boxes?BOX_TURN+'vec3 objectNormal=vec3(bc*normal.x+bs*normal.z,normal.y,-bs*normal.x+bc*normal.z);':'#include <beginnormal_vertex>'],
    ['#include <begin_vertex>',boxes?'vec3 bq=position*aBy;vec3 transformed=aAt.xyz+vec3(bc*bq.x+bs*bq.z,bq.y,-bs*bq.x+bc*bq.z);':'#include <begin_vertex>'],
    ['#include <project_vertex>',`#include <project_vertex>
     vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=mat3(modelMatrix)*objectNormal;vFar=vWP-cameraPosition;
     #ifndef FLAT_TINT
     vTint=aTint;
     #else
     vTint=vec4(0.);
     #endif`]]);
   s.fragmentShader=swap(s.fragmentShader,[
    ['#include <common>','#include <common>\n'+SURFACE_HEAD+HAZE_HEAD],['#include <map_fragment>',SURFACE_COLOR],['#include <normal_fragment_maps>',SURFACE_NORMAL],
    ['#include <roughnessmap_fragment>','float roughnessFactor=PAR[L].z;'],['#include <metalnessmap_fragment>','float metalnessFactor=L==9?.60:K==10?.55:0.;'],
    ['#include <emissivemap_fragment>','if(K==11)totalEmissiveRadiance+=own*1.4;'],['#include <fog_fragment>',HAZE]]);
  };
  m.customProgramCacheKey=()=>'surface'+boxes+!!flat;return m;
 }
 const grounds=new Map();
 return {unit,
  boxes:surface({boxes:true}),shell:surface({side:THREE.DoubleSide}),
  ground(hex){
   if(grounds.has(hex))return grounds.get(hex);
   const R=hex>>16&255,G=hex>>8&255,B=hex&255,l=(Math.max(R,G,B)+Math.min(R,G,B))/510;let k=KIND.concrete,c=[R*.86,G*.78,B*.69];
   if(hex===0x829d60||hex===0x91ac70||hex===0xb2a080){k=KIND.lawn;c=hex===0x829d60?[79,98,66]:[85,104,70];}
   else if(G>=R*1.03&&G>B*1.18){k=KIND.lawn;c=[R*1.02,G*.84,B*.92];}
   else if(hex===0x838b8d||hex===0x8a9091||hex===0x92989a){k=KIND.asphalt;c=hex===0x92989a?[108,106,101]:[96,94,89];}
   else if(hex===0xb49176||hex===0xc5a58c||hex===0xb69880||hex===0xc8b099){k=KIND.paver;c=[R*.82,G*.70,B*.62];}
   else if(R>G*1.3&&l<.62){k=KIND.concrete;c=[R*.9,G*.82,B*.8];}
   else if(l>.86)c=[R*.95,G*.95,B*.93];
   const m=surface({side:THREE.DoubleSide,flat:new THREE.Vector4(clamp(c[0]/255),clamp(c[1]/255),clamp(c[2]/255),k/255)});
   m.userData.ground=k;m.userData.lawn=hex===0x829d60||hex===0x91ac70;grounds.set(hex,m);return m;
  },
  boxShadow:(()=>{const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
   m.onBeforeCompile=s=>{s.vertexShader=swap(s.vertexShader,[['#include <common>','#include <common>\n'+BOX_HEAD],['#include <begin_vertex>',BOX_TURN+'vec3 bq=position*aBy;vec3 transformed=aAt.xyz+vec3(bc*bq.x+bs*bq.z,bq.y,-bs*bq.x+bc*bq.z);']]);};return m;})(),
  leaf:(()=>{const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.72,alphaTest:.4,fog:false});
   m.defines={...m.defines,USE_LEAF:''};
   m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
    s.vertexShader=swap(s.vertexShader,[['#include <common>','#include <common>\nvarying vec2 vLeaf;varying vec3 vInk,vFar;\n'+LEAF_HEAD],
     ['#include <beginnormal_vertex>','vec3 objectNormal=normalize(iFace.xyz);'],['#include <begin_vertex>',LEAF_PLACE+'vec3 transformed=iAt.xyz+leafAt;'],
     ['#include <project_vertex>',`#include <project_vertex>
      vFar=(modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;vInk=iTint.rgb*2.;
      float tile=floor(iFace.w*127.+.5);vLeaf=(position.xy+.5)*.5+vec2(mod(tile,2.)*.5,tile<2.?0.:.5);`]]);
    s.fragmentShader=swap(s.fragmentShader,[['#include <common>','#include <common>\nuniform sampler2D uLeaf;varying vec2 vLeaf;varying vec3 vInk;\n'+HAZE_HEAD],
     ['#include <map_fragment>',`vec4 leaf=texture2D(uLeaf,vLeaf);vec2 wide=fwidth(vLeaf)*1024.;
      leaf.a*=1.+.13*max(0.,.5*log2(max(dot(wide,wide),1e-6)));diffuseColor=vec4(leaf.rgb*vInk*.86,leaf.a);`],
     ['#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'],
     // Sunlight through the leaf, seen when looking toward the sun.
     ['#include <emissivemap_fragment>','float through=pow(max(dot(normalize(vFar),uSun),0.),3.);'],
     ['#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.directDiffuse*=1.+1.5*through;reflectedLight.indirectDiffuse*=min(1.,.35+.75*dot(vInk,vec3(.33)));`],
     ['#include <fog_fragment>',HAZE]]);
    s.fragmentShader=s.fragmentShader.replace('uniform sampler2D uLeaf;','uniform sampler2D uLeaf;uniform vec3 uSun;');};
   // Soft leaf edges must not leave see-through holes in the page's canvas.
   m.alphaToCoverage=true;Object.assign(m,{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});return m;})(),
  leafShadow:(()=>{const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
   m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
    s.vertexShader=swap(s.vertexShader,[['#include <common>','#include <common>\nvarying vec2 vLeaf;\n'+LEAF_HEAD],['#include <begin_vertex>',LEAF_PLACE+`vec3 transformed=iAt.xyz+leafAt;
      float tile=floor(iFace.w*127.+.5);vLeaf=(position.xy+.5)*.5+vec2(mod(tile,2.)*.5,tile<2.?0.:.5);`]]);
    s.fragmentShader=swap(s.fragmentShader,[['#include <common>','#include <common>\nuniform sampler2D uLeaf;varying vec2 vLeaf;'],['#include <map_fragment>','if(texture2D(uLeaf,vLeaf).a<.4)discard;']]);};return m;})()
 };
}

// ---------------------------------------------------------------- meshes ----
function bound(g,min,max){g.boundingBox=new THREE.Box3(new THREE.Vector3(...min),new THREE.Vector3(...max));g.boundingSphere=g.boundingBox.getBoundingSphere(new THREE.Sphere());}
function spread(points,pad){const a=[Infinity,Infinity,Infinity],b=[-Infinity,-Infinity,-Infinity];points((x,y,z,r=0)=>{const p=[x,y,z];for(let i=0;i<3;i++){a[i]=Math.min(a[i],p[i]-r);b[i]=Math.max(b[i],p[i]+r);}});return [a.map(v=>v-pad),b.map(v=>v+pad)];}
function boxMesh(list,M){ // list of [row, tint, lift]
 // Largest first, so a distant group can stop before the parts too small to see.
 const size=r=>{const s=[r.w,r.h,r.d].sort((a,b)=>a-b);return s[1];};
 const rows=list.map(o=>[size(o[0]),o]).sort((a,b)=>b[0]-a[0]),n=rows.length,at=new Float32Array(n*4),by=new Float32Array(n*3),tint=new Uint8Array(n*4),mids=new Float32Array(n);
 rows.forEach(([s,[r,t,lift]],i)=>{at.set([r.x,r.y+lift,r.z,r.a],i*4);by.set([r.w,r.h,r.d],i*3);tint.set(t,i*4);mids[i]=s;});
 const g=new THREE.InstancedBufferGeometry();g.index=M.unit.index;g.setAttribute('position',M.unit.attributes.position);g.setAttribute('normal',M.unit.attributes.normal);
 g.setAttribute('aAt',new THREE.InstancedBufferAttribute(at,4));g.setAttribute('aBy',new THREE.InstancedBufferAttribute(by,3));g.setAttribute('aTint',new THREE.InstancedBufferAttribute(tint,4,true));g.instanceCount=n;
 bound(g,...spread(f=>rows.forEach(([,[r,,lift]])=>{const x=(Math.abs(r.w*r.ca)+Math.abs(r.d*r.sa))/2,z=(Math.abs(r.w*r.sa)+Math.abs(r.d*r.ca))/2;f(r.x-x,r.y+lift-r.h/2,r.z-z);f(r.x+x,r.y+lift+r.h/2,r.z+z);}),0));
 const m=new THREE.Mesh(g,M.boxes);m.customDepthMaterial=M.boxShadow;m.castShadow=m.receiveShadow=true;m.userData.mids=mids;m.userData.owners=rows.map(([,o])=>o[3]);return m;
}
function shellMesh(p,n,t,M){
 const g=new THREE.BufferGeometry(),N=new Int8Array(n.length/3*4);for(let i=0;i<n.length/3;i++)for(let k=0;k<3;k++)N[i*4+k]=Math.round(n[i*3+k]*127);
 g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setAttribute('normal',new THREE.BufferAttribute(N,4,true));g.setAttribute('aTint',new THREE.BufferAttribute(new Uint8Array(t),4,true));
 g.computeBoundingBox();g.computeBoundingSphere();const m=new THREE.Mesh(g,M.shell);m.castShadow=m.receiveShadow=true;return m;
}
function leafMesh(cards,M,quad){
 const n=cards.length,A=cards.a,at=new Float32Array(n*4),face=new Int8Array(n*4),tint=new Uint8Array(n*4),turn=new Uint8Array(n*4),rnd=random(Math.round(A[0]*771+A[2]*13));
 for(let i=0;i<n;i++){
  const o=i*LEAF,j=i*4,l=Math.hypot(A[o+4],A[o+5],A[o+6])||1;
  for(let k=0;k<4;k++){at[j+k]=A[o+k];turn[j+k]=rnd()*255;}
  for(let k=0;k<3;k++){face[j+k]=A[o+4+k]/l*127;tint[j+k]=clamp(A[o+8+k]*127.5,0,255);}face[j+3]=A[o+7];
 }
 const g=new THREE.InstancedBufferGeometry();g.index=quad.index;g.setAttribute('position',quad.attributes.position);g.setAttribute('normal',quad.attributes.normal);
 g.setAttribute('iAt',new THREE.InstancedBufferAttribute(at,4));g.setAttribute('iFace',new THREE.InstancedBufferAttribute(face,4,true));g.setAttribute('iTint',new THREE.InstancedBufferAttribute(tint,4,true));g.setAttribute('iTurn',new THREE.InstancedBufferAttribute(turn,4,true));g.instanceCount=n;
 bound(g,...spread(f=>{for(let o=0;o<n*LEAF;o+=LEAF)f(A[o],A[o+1],A[o+2],A[o+3]);},0));
 const m=new THREE.Mesh(g,M.leaf);m.customDepthMaterial=M.leafShadow;m.castShadow=m.receiveShadow=true;m.userData.leaves=n;return m;
}

// --------------------------------------------------------------- terrain ----
function smooth(d,r=2){
 const {nx,nz}=d,n=2*r+1,a=new Float32Array(nx*nz),b=new Float32Array(nx*nz);
 for(let j=0;j<nz;j++){let s=0;const o=j*nx;for(let i=-r;i<=r;i++)s+=d.offsetCm[o+clamp(i,0,nx-1)];for(let i=0;i<nx;i++){a[o+i]=s/n/100;s+=d.offsetCm[o+Math.min(nx-1,i+r+1)]-d.offsetCm[o+Math.max(0,i-r)];}}
 for(let i=0;i<nx;i++){let s=0;for(let j=-r;j<=r;j++)s+=a[clamp(j,0,nz-1)*nx+i];for(let j=0;j<nz;j++){b[j*nx+i]=s/n;s+=a[Math.min(nz-1,j+r+1)*nx+i]-a[Math.max(0,j-r)*nx+i];}}
 return b;
}
function makeTerrain(d,M,root){
 const SIZE=80,steps=[1,4,16],tiles=[],mat=M.ground(0x829d60),sink=[.045,.11,.10];
 const H=(i,j)=>d.offsetCm[clamp(j,0,d.nz-1)*d.nx+clamp(i,0,d.nx-1)]/100;
 // Heights come in whole centimetres, which would draw contour lines in the light.
 const soft=smooth(d),S=(i,j)=>soft[clamp(j,0,d.nz-1)*d.nx+clamp(i,0,d.nx-1)];
 const mean=(i,j,r)=>{if(!r)return H(i,j);let s=0,n=0;for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){s+=H(i+a,j+b);n++;}return s/n;};
 const lowest=(i,j)=>{let y=Infinity;for(let b=-16;b<=16;b+=4)for(let a=-16;a<=16;a+=4)y=Math.min(y,H(i+a,j+b));return y;};
 function build(ti,tj,level){
  const step=steps[level],I=ti*SIZE,J=tj*SIZE,w=Math.min(SIZE,d.nx-1-I),h=Math.min(SIZE,d.nz-1-J),nu=Math.ceil(w/step),nv=Math.ceil(h/step),p=[],n=[],idx=[],R=[0,1,4][level];
  const put=(a,b,drop)=>{const i=I+Math.min(w,a*step),j=J+Math.min(h,b*step),y=(level>1?lowest(i,j):mean(i,j,R))-sink[level],k=Math.max(1,step);p.push(d.x0+i*d.dx,y-drop,d.z0+j*d.dz);
   const gx=(S(i+k,j)-S(i-k,j))/(2*k*d.dx),gz=(S(i,j+k)-S(i,j-k))/(2*k*d.dz),l=Math.hypot(gx,1,gz);n.push(-gx/l,1/l,-gz/l);};
  for(let b=0;b<=nv;b++)for(let a=0;a<=nu;a++)put(a,b,0);
  const at=(a,b)=>b*(nu+1)+a;
  for(let b=0;b<nv;b++)for(let a=0;a<nu;a++)idx.push(at(a,b),at(a,b+1),at(a+1,b),at(a+1,b),at(a,b+1),at(a+1,b+1));
  const rim=[];for(let a=0;a<=nu;a++)rim.push([a,0]);for(let b=1;b<=nv;b++)rim.push([nu,b]);for(let a=nu-1;a>=0;a--)rim.push([a,nv]);for(let b=nv-1;b>=0;b--)rim.push([0,b]);
  let last=-1;for(const [a,b] of rim){const top=at(a,b),low=p.length/3;put(a,b,.9);if(last>=0)idx.push(last-0,last2,top,last,top,low);last=low;var last2=top;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setIndex(idx);g.computeBoundingSphere();
  const m=new THREE.Mesh(g,mat);m.receiveShadow=true;m.userData.terrain=level;root.add(m);return m;
 }
 for(let j=0;j*SIZE<d.nz-1;j++)for(let i=0;i*SIZE<d.nx-1;i++){
  const x=d.x0+(i+.5)*SIZE*d.dx,z=d.z0+(j+.5)*SIZE*d.dz;tiles.push({i,j,x,z,y:H((i+.5)*SIZE|0,(j+.5)*SIZE|0),mesh:[],level:-1});
 }
 const use=(t,level)=>{if(t.level===level)return;if(t.level>=0)t.mesh[t.level].visible=false;if(level===1||level===2)t.mesh[level]||=build(t.i,t.j,level);
  if(level===0)t.mesh[0]=build(t.i,t.j,0);if(t.level===0){const m=t.mesh[0];root.remove(m);m.geometry.dispose();t.mesh[0]=null;}t.mesh[level].visible=true;t.level=level;};
 for(const t of tiles)use(t,2);
 return {update(eye){
  let built=0,left=false;
  const order=tiles.map(t=>[Math.max(0,Math.hypot(Math.max(0,Math.abs(eye.x-t.x)-SIZE/2),Math.max(0,Math.abs(eye.z-t.z)-SIZE/2),Math.max(0,eye.y-t.y)*.8)),t]).sort((a,b)=>a[0]-b[0]);
  for(const [q,t] of order){
   const slack=t.level===0?1.25:1,want=q<58*slack?0:q<430?1:2;
   if(want===t.level)continue;if(built>=(want===0?2:12)){left=true;continue;}use(t,want);built++;
  }
  return built>0||left;
 }};
}
// Blades of grass around the walker. One patch follows the camera and wraps, so
// the same tufts stay where they are as the walker passes. A survey-height texture
// seats them, and a plan of every path and road keeps them off the paving.
function makeGrass(d,u,renderer,scene){
 const W=(d.nx-1)*d.dx,D=(d.nz-1)*d.dz,AREA=24,count=17000,rnd=random(77);
 const tall=new Uint16Array(d.nx*d.nz);for(let i=0;i<tall.length;i++)tall[i]=THREE.DataUtils.toHalfFloat(d.offsetCm[i]/100);
 const land=new THREE.DataTexture(tall,d.nx,d.nz,THREE.RedFormat,THREE.HalfFloatType);land.magFilter=land.minFilter=THREE.LinearFilter;land.needsUpdate=true;
 const plan=new THREE.WebGLRenderTarget(Math.round(W*2),Math.round(D*2),{format:THREE.RedFormat,type:THREE.UnsignedByteType,generateMipmaps:false});
 const eye=new THREE.OrthographicCamera(-W/2,W/2,D/2,-D/2,1,900);eye.position.set(d.x0+W/2,500,d.z0+D/2);eye.up.set(0,0,-1);eye.lookAt(d.x0+W/2,0,d.z0+D/2);eye.layers.set(9);
 const ink=[0x000000,0xffffff].map(color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,fog:false,toneMapped:false})),held=[];
 function survey(){
  scene.traverse(m=>{if(m.isMesh&&m.userData.terrain===undefined&&m.material.userData?.ground!==undefined){held.push([m,m.material]);m.layers.enable(9);m.material=ink[+m.material.userData.lawn];}});
  const back=scene.background,due=renderer.shadowMap.needsUpdate,was=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha();
  scene.background=null;renderer.shadowMap.needsUpdate=false;renderer.setClearColor(0xffffff,1);renderer.setRenderTarget(plan);renderer.clear();renderer.render(scene,eye);renderer.setRenderTarget(null);
  renderer.setClearColor(was,alpha);renderer.shadowMap.needsUpdate=due;scene.background=back;for(const [m,mat] of held){m.material=mat;m.layers.disable(9);}held.length=0;
 }
 const p=[],at=new Float32Array(count*4);
 for(let b=0;b<4;b++){const a=b*1.9+.4,r=.016+b*.006,c=Math.cos(a),q=Math.sin(a),lean=.35+b*.16,w=.0052,h=1-b*.13;
  p.push(c*r-q*w,0,q*r+c*w, c*r+q*w,0,q*r-c*w, c*(r+.05*lean),h,q*(r+.05*lean));}
 for(let i=0;i<count;i++)at.set([rnd(),rnd(),rnd(),rnd()],i*4);
 const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(p.map((_,i)=>i%3===1?1:0),3));g.setAttribute('aTuft',new THREE.InstancedBufferAttribute(at,4));g.instanceCount=count;
 const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.85,fog:false});
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u,{uLand:{value:land},uPlan:{value:plan.texture},uSpan:{value:new THREE.Vector4(d.x0,d.z0,W,D)}});
  s.vertexShader=swap(s.vertexShader,[['#include <common>','#include <common>\nattribute vec4 aTuft;uniform vec4 uEye,uSpan;uniform sampler2D uLand,uPlan;varying vec3 vFar,vBlade;varying vec2 vRoot;'],
   ['#include <beginnormal_vertex>','vec3 objectNormal=normalize(vec3((aTuft.z-.5)*.5,1.,(aTuft.w-.5)*.5));'],
   ['#include <begin_vertex>',`vec2 root=(aTuft.xy+floor(uEye.xz/${AREA}.-aTuft.xy+.5))*${AREA}.,uvw=(root-uSpan.xy)/uSpan.zw;
    float lawn=smoothstep(.55,.95,texture(uPlan,vec2(uvw.x,1.-uvw.y)).r)*step(.0,uvw.x)*step(uvw.x,1.)*step(.0,uvw.y)*step(uvw.y,1.);
    vec2 grid=vec2(textureSize(uLand,0));float y=texture(uLand,(uvw*(grid-1.)+.5)/grid).r-.055,away=distance(root,uEye.xz);
    float high=(.045+.06*aTuft.z*aTuft.z)*lawn*(1.-smoothstep(${AREA}.*.30,${AREA}.*.49,away)),tc=cos(aTuft.w*6.283),ts=sin(aTuft.w*6.283),wide=1.+away*.16;
    vec3 transformed=vec3(root.x+(position.x*tc+position.z*ts)*wide,y+position.y*high,root.y+(position.z*tc-position.x*ts)*wide);if(high<.012)transformed=vec3(0.,-900.,0.);
    vBlade=vec3(position.y,aTuft.z,aTuft.w);vRoot=root;`],
   ['#include <project_vertex>','#include <project_vertex>\nvFar=transformed-cameraPosition;']]);
  s.fragmentShader=swap(s.fragmentShader,[['#include <common>','#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray uSurf;varying vec3 vBlade;varying vec2 vRoot;\n'+HAZE_HEAD],
   ['#include <map_fragment>',`float patchy=texture(uSurf,vec3(vRoot*vec2(1.,-1.)*.017,9.)).g;
    diffuseColor.rgb=vec3(.085,.124,.056)*mix(vec3(.80,.90,.84),vec3(1.26,1.10,.82),patchy)*(.50+.95*vBlade.x)*(.82+.36*vBlade.y)*mix(vec3(1.),vec3(1.25,1.08,.72),step(.86,vBlade.z));`],
   ['#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'],['#include <fog_fragment>',HAZE]]);
 };
 const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.visible=false;mesh.name='Grass';scene.add(mesh);survey();
 return {mesh,survey};
}
// Rolling bluegrass country past the edge of the survey, so there is a horizon.
export function countryside(d,M,root,b){
 const x0=d.x0,z0=d.z0,x1=x0+(d.nx-1)*d.dx,z1=z0+(d.nz-1)*d.dz,cx=(x0+x1)/2,cz=(z0+z1)/2;
 const H=(x,z)=>d.offsetCm[clamp(Math.round((z-z0)/d.dz),0,d.nz-1)*d.nx+clamp(Math.round((x-x0)/d.dx),0,d.nx-1)]/100;
 let mean=0,count=0;const rim=[];
 for(let x=x0;x<x1;x+=40)rim.push([x,z0]);for(let z=z0;z<z1;z+=40)rim.push([x1,z]);for(let x=x1;x>x0;x-=40)rim.push([x,z1]);for(let z=z1;z>z0;z-=40)rim.push([x0,z]);
 for(const p of rim){mean+=H(...p);count++;}mean/=count;
 const roll=(x,z)=>8*Math.sin(x*.0021+1.3)*Math.cos(z*.0017)+5*Math.sin(x*.0047+z*.0036)+2.5*Math.sin(z*.0091-x*.006);
 const at=(p,t)=>{const k=1+t*6.2,x=cx+(p[0]-cx)*k,z=cz+(p[1]-cz)*k,e=clamp(t*3.4);return [x,lerp(H(...p)-.2,mean-2+roll(x,z)+t*t*26,e*e*(3-2*e)),z];};
 const rings=[0,.03,.075,.14,.24,.4,.65,1],pos=[],idx=[],n=rim.length;
 for(const t of rings)for(const p of rim)pos.push(...at(p,t));
 for(let r=1;r<rings.length;r++)for(let i=0;i<n;i++){const j=(i+1)%n,a=(r-1)*n+i,c=(r-1)*n+j,e=r*n+i,f=r*n+j;idx.push(a,c,e,c,f,e);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.Mesh(g,M.ground(0x829d60));m.userData.terrain=3;m.frustumCulled=false;root.add(m);
 // Woodlots and fence rows. Invented; the survey stops at the campus edge.
 const rnd=random(1819);
 for(let i=0;i<150;i++){
  const a=rnd()*Math.PI*2,far=1.03+Math.pow(rnd(),1.7)*2.3,row=rnd()<.55,turn=Math.round(rnd()*4)*.785+.2,size=row?14+rnd()*16:10+rnd()*26,wide=40+rnd()*70;
  const X=cx+Math.cos(a)*(x1-x0)*.72*far,Z=cz+Math.sin(a)*(z1-z0)*.72*far;
  for(let k=0;k<size;k++){
   const u=row?X+Math.cos(turn)*(k-size/2)*9:X+(rnd()+rnd()-1)*wide,w=row?Z+Math.sin(turn)*(k-size/2)*9:Z+(rnd()+rnd()-1)*wide;
   const q=Math.max(Math.abs(u-cx)/((x1-x0)/2),Math.abs(w-cz)/((z1-z0)/2));if(q<1.012||q>4)continue;
   plantTree(b,u+rnd()*3,at([cx+(u-cx)/q,cz+(w-cz)/q],(q-1)/6.2)[1]-.5,w+rnd()*3,9+rnd()*8,i*100+k,true);
  }
 }
}

// ----------------------------------------------------------------- stage ----
const picture=async(url,pick)=>{const r=await fetch(url);if(!r.ok)throw Error('Missing '+url);return pick(await createImageBitmap(await r.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'}));};
function pixels(image,w=image.width,h=image.height){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(image,0,0,w,h);return x.getImageData(0,0,w,h).data;}

export async function createLook(renderer,{folder='./textures/',stage=true}={}){
 flatWalls(true);
 const gl=renderer.getContext(),small=Math.min(screen.width,screen.height)<600||navigator.maxTouchPoints>1&&Math.min(innerWidth,innerHeight)<600;
 const [surf,relief,leaf,...skies]=await Promise.all([
  picture(folder+'surfaces.jpg',pixels),picture(folder+'relief.jpg',pixels),picture(folder+'foliage.webp',i=>i),
  ...(stage?Object.keys(SUN):['day']).map(k=>picture(folder+'sky-'+k+'.jpg',i=>i))]);
 const stack=data=>{const t=new THREE.DataArrayTexture(data,TILE,TILE,LAYERS);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(small?4:8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t;};
 const leafTex=new THREE.Texture(leaf);leafTex.colorSpace=THREE.SRGBColorSpace;leafTex.flipY=false;leafTex.premultiplyAlpha=false;leafTex.anisotropy=4;leafTex.needsUpdate=true;
 const u={uSurf:{value:stack(new Uint8Array(surf.buffer))},uRelief:{value:stack(new Uint8Array(relief.buffer))},uLeaf:{value:leafTex},uRim:{value:null},uHaze:{value:new THREE.Vector4(.0008,.9,0,0)},uSun:{value:new THREE.Vector3(0,1,0)},uEye:{value:new THREE.Vector4(0,0,0,46)}};
 const M=materials(u),quad=new THREE.PlaneGeometry(1,1),modes={};
 // Each sky gives the backdrop, the light on everything, and the colour of haze.
 Object.keys(SUN).forEach((key,i)=>{
  if(!skies[i])return;
  const W=small?2048:4096,c=document.createElement('canvas');c.width=W;c.height=W/2;c.getContext('2d').drawImage(skies[i],0,0,W,W/2);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.mapping=THREE.EquirectangularReflectionMapping;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;
  const band=pixels(skies[i],128,256),row=new Uint8Array(128*4);
  for(let x=0;x<128;x++){const s=[0,0,0];let n=0;for(let y=118;y<126;y++)for(let k=-5;k<=5;k++){const o=(y*128+(x+k+128)%128)*4;for(let q=0;q<3;q++)s[q]+=band[o+q];n++;}row.set([s[0]/n,s[1]/n,s[2]/n,255],x*4);}
  const rim=new THREE.DataTexture(row,128,1);rim.wrapS=THREE.RepeatWrapping;rim.magFilter=rim.minFilter=THREE.LinearFilter;rim.needsUpdate=true;
  modes[key]={...SUN[key],sky:t,rim,env:null,vec:new THREE.Vector3(...SUN[key].dir)};
 });
 function lightFrom(mode){ // what windows reflect: sky above, a tree line, dark ground below
  const s=new THREE.Scene(),n=64;s.background=mode.sky;
  const p=[],c=[],rnd=random(5);let h=0;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;h=i===n?p[4]:70+rnd()*60+40*Math.sin(a*5)*Math.sin(a*3);p.push(700*Math.cos(a),-400,700*Math.sin(a),700*Math.cos(a),h,700*Math.sin(a));const g=.05+rnd()*.05;c.push(g*.7,g,g*.45,g*.9,g*1.25,g*.5);}
  const idx=[];for(let i=0;i<n;i++)idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
  const ring=new THREE.BufferGeometry();ring.setAttribute('position',new THREE.Float32BufferAttribute(p,3));ring.setAttribute('color',new THREE.Float32BufferAttribute(c,3));ring.setIndex(idx);
  s.add(new THREE.Mesh(ring,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})));
  const floor=new THREE.Mesh(new THREE.CircleGeometry(690,40).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x5b6044}));floor.position.y=-60;s.add(floor);
  const was=renderer.toneMapping;renderer.toneMapping=THREE.NoToneMapping;const gen=new THREE.PMREMGenerator(renderer),out=gen.fromScene(s,0,.1,2000);gen.dispose();renderer.toneMapping=was;
  ring.dispose();floor.geometry.dispose();
  return out;
 }
 const look={modes,M,u,small,batch:()=>new Builder(look),ground:hex=>M.ground(hex),loading:stage,tier:small?1:2,stats:{}};
 const waiting=[],tracked=[];let terrain=null,survey=null;
 look.terrain=(d,group)=>{survey=d;terrain=makeTerrain(d,M,group);look.land=terrain;};
 // While the campus loads, hold each finished model; seal() then bakes them into
 // tiles. Later models, and everything in the workshop, are built on the spot.
 look.place=(builder,group)=>{
  const data=builder.settle(),item={data,tint:c=>builder.tint(c),group};
  if(look.loading){waiting.push(item);group.userData.held=true;return group;}
  const made=assemble([{item,lift:0}],group);look.stale=look.dirty=true;group.addEventListener('removed',()=>made.forEach(m=>{m.geometry.dispose();const i=tracked.indexOf(m);if(i>=0)tracked.splice(i,1);}));return group;
 };
 function assemble(parts,group){
  const boxes=[],p=[],n=[],t=[],cards=new Cards(),out=[];
  for(const {item:{data,tint},lift} of parts){
   for(const r of data.boxes)boxes.push([r,tint(r.c),lift]);
   const s=data.shell;for(let i=0;i<s.p.length;i+=3)p.push(s.p[i],s.p[i+1]+lift,s.p[i+2]);for(const v of s.n)n.push(v);for(const v of s.t)t.push(v);
   for(let i=0;i<data.cards.length;i++)cards.take(data.cards,i);
  }
  if(boxes.length)out.push(boxMesh(boxes,M));if(p.length)out.push(shellMesh(p,n,t,M));if(cards.length)out.push(leafMesh(cards,M,quad));
  for(const m of out){group.add(m);tracked.push(m);m.dispose=()=>m.geometry.dispose();}
  return out;
 }
 // Forget a model that is about to be built again.
 look.clear=group=>{for(let i=waiting.length-1;i>=0;i--)if(waiting[i].group===group)waiting.splice(i,1);for(const m of [...group.children]){group.remove(m);m.geometry.dispose();const i=tracked.indexOf(m);if(i>=0)tracked.splice(i,1);}};
 look.seal=root=>{
  const edge=look.batch();if(survey)countryside(survey,M,root,edge);
  root.updateMatrixWorld(true);const cells=new Map(),cell=(x,z)=>{const k=Math.floor(x/CELL)+':'+Math.floor(z/CELL);let c=cells.get(k);if(!c)cells.set(k,c={boxes:[],p:[],n:[],t:[],cards:new Cards()});return c;};
  waiting.push({data:edge.settle(),tint:c=>edge.tint(c),group:root});
  const total={boxes:0,triangles:0,cards:0,models:waiting.length};
  const distant=new Map();
  for(const item of waiting){
   const e=item.group.matrixWorld.elements,plain=Math.abs(e[0]-1)<1e-6&&Math.abs(e[10]-1)<1e-6&&Math.abs(e[12])<1e-6&&Math.abs(e[14])<1e-6,{boxes,shell,cards}=item.data;
   total.boxes+=boxes.length;total.triangles+=shell.count/3;total.cards+=cards.length;
   if(!plain){assemble([{item,lift:0}],item.group);continue;}
   const lift=e[13];
   if(item.group.userData.far&&boxes.length){const k=Math.floor(boxes[0].x/160)+':'+Math.floor(boxes[0].z/160);if(!distant.has(k))distant.set(k,[]);distant.get(k).push({item,lift});continue;}
   for(const r of boxes)cell(r.x,r.z).boxes.push([r,item.tint(r.c),lift]);
   for(let i=0;i<shell.p.length;i+=9){const c=cell(shell.p[i],shell.p[i+2]);for(let k=0;k<9;k++){c.p.push(shell.p[i+k]+(k%3===1?lift:0));c.n.push(shell.n[i+k]);}for(let k=0;k<12;k++)c.t.push(shell.t[i/3*4+k]);}
   for(let i=0;i<cards.length;i++)cell(cards.a[i*LEAF],cards.a[i*LEAF+2]).cards.take(cards,i,lift);
  }
  waiting.length=0;
  const group=new THREE.Group();group.name='Realistic campus tiles';root.add(group);const rnd=random(3);
  for(const c of cells.values()){
   c.cards=c.cards.shuffled(rnd);
   for(const m of [c.boxes.length&&boxMesh(c.boxes,M),c.p.length&&shellMesh(c.p,c.n,c.t,M),c.cards.length&&leafMesh(c.cards,M,quad)])if(m){group.add(m);tracked.push(m);}
  }
  for(const list of distant.values())crowd(list,group);
  pave(root);if(survey&&stage&&!small)try{look.grass=makeGrass(survey,u,renderer,root);}catch(e){console.warn('No grass blades',e);}look.loading=false;look.stats=total;look.dirty=true;return total;
 };
 // Distant versions of neighbouring buildings share two meshes. Each building can
 // still be switched off on its own, when its detailed version takes over.
 function crowd(list,group){
  const boxes=[],p=[],n=[],t=[],ranges=[];
  list.forEach(({item:{data,tint},lift},owner)=>{
   for(const r of data.boxes)boxes.push([r,tint(r.c),lift,owner]);
   const s=data.shell,start=p.length;for(let i=0;i<s.p.length;i+=3)p.push(s.p[i],s.p[i+1]+lift,s.p[i+2]);for(const v of s.n)n.push(v);for(const v of s.t)t.push(v);ranges.push([start,p.length]);
  });
  const near=boxMesh(boxes,M),body=shellMesh(p,n,t,M),by=near.geometry.attributes.aBy,full=by.array.slice(),pos=body.geometry.attributes.position,whole=pos.array.slice(),owners=near.userData.owners;
  group.add(near,body);tracked.push(near,body);
  list.forEach(({item},owner)=>{
   const g=item.group,[from,to]=ranges[owner];let on=g.visible;
   const apply=v=>{
    for(let i=0;i<owners.length;i++)if(owners[i]===owner)for(let k=i*3;k<i*3+3;k++)by.array[k]=v?full[k]:0;
    if(v)pos.array.set(whole.subarray(from,to),from);else pos.array.fill(0,from,to);
    by.needsUpdate=true;pos.addUpdateRange(from,to-from);pos.needsUpdate=true;look.dirty=true;
   };
   Object.defineProperty(g,'visible',{configurable:true,get:()=>on,set(v){if(v!==on){on=v;apply(v);}}});
   if(!on)apply(false);
  });
 }
 // Hundreds of separate paths and roads become one mesh per material and tile.
 function pave(root){
  const sets=new Map(),gone=[];
  root.traverse(m=>{if(!m.isMesh||m.userData.terrain!==undefined||m.material.userData.ground===undefined)return;
   const s=m.geometry.boundingSphere||(m.geometry.computeBoundingSphere(),m.geometry.boundingSphere),k=m.material.uuid+Math.floor(s.center.x/256)+':'+Math.floor(s.center.z/256);
   if(!sets.has(k))sets.set(k,{mat:m.material,list:[]});sets.get(k).list.push(m);gone.push(m);});
  for(const {mat,list} of sets.values()){
   let v=0,i=0;for(const m of list){v+=m.geometry.attributes.position.count;i+=(m.geometry.index||m.geometry.attributes.position).count;}
   const p=new Float32Array(v*3),n=new Float32Array(v*3),idx=new Uint32Array(i);let a=0,b=0;
   for(const m of list){const g=m.geometry,q=g.attributes.position;p.set(q.array,a*3);n.set(g.attributes.normal.array,a*3);if(g.index)for(const k of g.index.array)idx[b++]=k+a;else for(let k=0;k<q.count;k++)idx[b++]=k+a;a+=q.count;}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setIndex(new THREE.BufferAttribute(idx,1));g.computeBoundingSphere();
   const m=new THREE.Mesh(g,mat);m.receiveShadow=true;root.add(m);
  }
  for(const m of gone){m.parent.remove(m);m.geometry.dispose();}
 }
 // Light a scene for one time of day.
 look.light=(key,scene,sun,hemi)=>{
  const m=modes[key];m.env||=lightFrom(m);look.mode=m;
  scene.background=m.sky;scene.backgroundIntensity=1;scene.environment=m.env.texture;scene.environmentIntensity=m.ambient;
  u.uRim.value=m.rim;u.uSun.value.copy(m.vec);sun.color.set(m.color);sun.intensity=m.power;hemi.intensity=0;
  renderer.toneMapping=THREE.CustomToneMapping;renderer.toneMappingExposure=m.exposure;look.dirty=look.stale=true;look.lost=()=>look.light(key,scene,sun,hemi);
 };
 // The workshop shows one building under a lamp that follows the viewer.
 look.bench=(scene,sun,hemi)=>{const back=scene.background;look.light('day',scene,sun,hemi);scene.background=back;u.uHaze.value.x=0;u.uEye.value.w=1e9;};
 // Choose how much of each tile to draw from here, and refresh shadows only when
 // the view has moved far enough to need it.
 const centre=new THREE.Vector3(),held={x:1e9,z:0,y:0,r:0},axis={a:new THREE.Vector3(),b:new THREE.Vector3()};
 look.frame=(camera,target,sun,walking)=>{
  const tall=renderer.domElement.height||720,pix=2*Math.tan(camera.fov*Math.PI/360)/tall*.62*(walking?1:1);let changed=false;
  u.uEye.value.set(camera.position.x,camera.position.y,camera.position.z,[30,48,72][look.tier]);
  for(const m of tracked){
   if(!m.parent)continue;const g=m.geometry,s=g.boundingSphere;
   if(m.userData.mids){
    centre.copy(s.center);if(m.parent.matrixWorld)centre.applyMatrix4(m.matrixWorld);
    const d=Math.max(0,centre.distanceTo(camera.position)-s.radius),min=d*pix,a=m.userData.mids;let lo=0,hi=a.length;while(lo<hi){const k=lo+hi>>1;if(a[k]>=min)lo=k+1;else hi=k;}
    if(Math.abs(g.instanceCount-lo)>a.length*.02||lo===a.length)g.instanceCount=lo;
   }else if(m.userData.leaves){
    const cx=(Math.floor(s.center.x/CELL)+.5)*CELL,cz=(Math.floor(s.center.z/CELL)+.5)*CELL,near=u.uEye.value.w,d=Math.hypot(cx-camera.position.x,s.center.y-camera.position.y,cz-camera.position.z);
    g.instanceCount=Math.ceil(m.userData.leaves*clamp(Math.pow(near/Math.max(d,near),1.2),.07,1));
   }
  }
  if(terrain&&terrain.update(camera.position))changed=true;
  if(look.grass)look.grass.mesh.visible=walking&&look.tier>0;
  const away=camera.position.distanceTo(target);u.uHaze.value.x=walking?.00085:Math.min(.00085,.17/Math.max(away,1));
  const near=walking?.12:clamp(away*.035,.12,30);if(Math.abs(camera.near-near)>near*.12){camera.near=near;camera.updateProjectionMatrix();}
  // Fit the shadow to what is on screen.
  const r=walking?52:clamp(away*.95,44,640),dx=target.x-held.x,dz=target.z-held.z;
  if(look.dirty||Math.hypot(dx,dz)>held.r*.14||r>held.r*1.12||r<held.r*.72){
   const v=look.mode.vec,size=sun.shadow.mapSize.x,texel=2*r/size;
   axis.a.set(v.z,0,-v.x).normalize();axis.b.copy(v).cross(axis.a);centre.copy(target);if(walking){const f=camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();centre.addScaledVector(f,18);}
   const a=centre.dot(axis.a),b=centre.dot(axis.b);centre.addScaledVector(axis.a,Math.round(a/texel)*texel-a).addScaledVector(axis.b,Math.round(b/texel)*texel-b);
   sun.target.position.copy(centre);sun.position.copy(centre).addScaledVector(v,r*1.7+60);
   Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:1,far:r*3.6+130});sun.shadow.camera.updateProjectionMatrix();
   sun.shadow.bias=-.00018;sun.shadow.normalBias=.012+texel*.75;
   sun.target.updateMatrixWorld();sun.updateMatrixWorld();Object.assign(held,{x:target.x,z:target.z,r});renderer.shadowMap.needsUpdate=true;look.dirty=false;changed=true;
  }
  return changed;
 };
 // Draw only when something changed. While the view moves, trade sharpness for
 // speed until the motion is smooth, then redraw the still picture in full.
 const full=renderer.getPixelRatio(),last=new THREE.Matrix4(),lens=new THREE.Matrix4();
 let quick=small?.8:1,mean=0,then=0,moving=false,still=0,fence=null;
 // A slow graphics chip must not fall behind: queued frames add up until the
 // driver gives up and the page goes blank. Send a frame only once the last is done.
 const send=(scene,camera)=>{renderer.render(scene,camera);fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();};
 look.draw=(scene,camera,target,sun,walking,now)=>{
  if(fence){if(!gl.isContextLost()&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return;gl.deleteSync(fence);fence=null;}
  camera.updateMatrixWorld();
  const shift=look.frame(camera,target,sun,walking),live=shift||look.stale||!last.equals(camera.matrixWorld)||!lens.equals(camera.projectionMatrix);
  if(!live){
   if(moving&&now-still>240){moving=false;renderer.setPixelRatio(full);send(scene,camera);}
   return;
  }
  last.copy(camera.matrixWorld);lens.copy(camera.projectionMatrix);look.stale=false;still=now;
  if(moving){
   const ms=Math.min(400,now-then);mean=mean?mean*.8+ms*.2:ms;
   if(mean>48&&quick>.45){quick=Math.max(.45,quick*.82);mean=0;}
   else if(mean>70&&look.tier>0){look.tier--;mean=0;}
   else if(mean&&mean<21&&quick<1){quick=Math.min(1,quick*1.12);mean=0;}
  }
  moving=true;then=now;
  if(Math.abs(renderer.getPixelRatio()-full*quick)>.001)renderer.setPixelRatio(full*quick);
  send(scene,camera);
 };
 renderer.domElement.addEventListener('webglcontextrestored',()=>{look.stale=look.dirty=true;for(const m of Object.values(modes))m.env=null;look.lost?.();look.grass?.survey();});
 renderer.shadowMap.autoUpdate=false;
 return look;
}
