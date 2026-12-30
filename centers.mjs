import {cutWall,glazing} from './facade.mjs';

const stone=0xdacdb5,ivory=0xf0eada,steel=0x393939,glass=0x455763,
  gray=0x62686a,zinc=0xb7b6ae,copper=0x9f7952,concrete=0xbdab95;
const between=(a,b,n)=>Array.from({length:n},(_,i)=>a+(i+.5)*(b-a)/n);

// Trace the measured perimeter in clockwise order in the local (u,v) plane.
// Each face supplies local metres along the wall and out from it. This lets
// mullions, cuts and lintels follow skew walls and tangent arcs together.
function toolsFor({n,box,brick,audit}){
 const isNorton=n.profile.key==='norton',isRoush=n.profile.key==='roush';
 const colors=isNorton?[0x843e2d,0x884331,0x8e4734,0x85402e]:
   isRoush?[0xb67c59,0xbd835f,0xaf7555,0xc08463]:[0x894838,0x92503c,0x995541,0x8e4938];
 function masonry(){return colors[brick()%4];}
 function segment([x,z],[x1,z1]){
   const dx=x1-x,dz=z1-z,l=Math.hypot(dx,dz);
   if(l<.01)throw Error('Zero length wall at '+[x,z]);
   const c=dx/l,s=dz/l,a=Math.atan2(dz,dx);
   const point=(u,out=0)=>[x+u*c+out*s,z+u*s-out*c];
   const put=(u,y,out,w,h,d,col)=>{
     const [px,pz]=point(u,out);
     box(px,y,pz,w,h,d,col,a);
   };
   return {put,l,point};
 }
 function wall(f,h,holes=[],trim=stone){
   const {put,l}=f;
   const cuts=cutWall(put,0,l,0,h,holes,masonry,isNorton?0x783e30:0x916559);
   for(const o of cuts){
     if(o.l<-.001||o.r>l+.001||o.y<0||o.t>h+.001||
       cuts.some(t=>o!==t&&o.l<t.r-.001&&o.r>t.l+.001&&o.y<t.t-.001&&o.t>t.y+.001))
       throw Error(n.profile.key+' invalid opening '+[o.x,o.y,o.w,o.h,l,h]);
     audit.windowOpenings++;
     if(o.kind==='custom')continue;
     if(o.kind==='door'){doors(put,o.x,o.y,o.w,2,trim);continue;}
     glazing(put,trim,glass)(o.x,o.y,o.w,o.h,o.w>2.8?4:2,o.h>2.1?3:2);
     put(o.x,o.y-.056,.003,o.w+.23,.124,.29,trim);
     put(o.x,o.t+.061,.003,o.w+.23,.13,.26,trim);
     for(const s of [-1,1])put(o.x+s*o.w/2,o.y+o.h/2,.012,.094,o.h,.25,trim);
   }
   put(l/2,h-.1,0,l+.16,.21,.48,trim);
   return put;
 }
 function doors(put,u,y,w,count,color=ivory,h=2.46){
   audit.doors++;
   const d=w/count;
   put(u,y+h/2,-.105,w,h,.147,color);
   for(let i=0;i<count;i++){
     const x=u+(i-(count-1)/2)*d;
     put(x,y+h*.54,-.011,d-.15,h-.38,.075,glass);
     put(x+(i%2?-1:1)*(d/2-.133),y+1.1,.079,.036,.49,.092,steel);
     put(x,y+1.03,.048,d-.16,.048,.061,color);
   }
   put(u,y+.018,.014,w+.2,.056,.45,stone);
 }
 // Slabs retain concave returns. A half-open scan convention prevents
 // duplicated intersections at vertices of the polygon.
 function slab(p,y,t,color,step=.19){
   const z=p.map(q=>q[1]),lo=Math.min(...z),hi=Math.max(...z),n=Math.ceil((hi-lo)/step),d=(hi-lo)/n;
   for(let j=0;j<n;j++){
     const v=lo+(j+.5)*d,spans=[];
     for(let i=0;i<p.length;i++){
       const [x,a]=p[i],[u,b]=p[(i+1)%p.length];
       if((a>v)!==(b>v))spans.push(x+(u-x)*(v-a)/(b-a));
     }
     spans.sort((a,b)=>a-b);
     for(let i=0;i<spans.length;i+=2){
       const w=spans[i+1]-spans[i];
       if(w>.002)box(spans[i]+w/2,y,v,w,t,d+.001,color);
     }
   }
 }
 return {segment,wall,doors,slab};
}

export function buildCenter(kit){
 const create=({norton:nortonCenter,roush:roushCenter,sutcliffe:sutcliffeHall})[kit.n.profile.key];
 create({...kit,...toolsFor(kit)});
}

// Norton. The forecourt intersects the long skew face at the second pair of
// lobby doors, not the centre of the theatre's nearly blank northwest wall.
function nortonCenter({n,plan:p,box,segment,wall,slab,doors,world,audit,inscription,equipment,stair}){
 const h=n.evidence?n.height:10.68,top=n.evidence?h+n.evidence.peakElevationM-n.evidence.eaveElevationM:14.03;
 const sand=0xc59978,shade=0xb38263,gold=0xb39968,teal=0x354b51;
 const left=p[5][0],corner=p[7][0],axis=p[6][0],limit=axis-7.18;
 const side=segment(p[7],p[8]),start=side.point(7.6),base=.105;
 function pier(x,z){
   audit.piers++;
   for(let i=-9;i<=9;i++)box(x,3.17,z+i*.047,2*Math.sqrt(.45**2-(i*.047)**2),6.34,.049,0xe3d5b8);
 }
 function ribbon(f){
   const {l,put}=f;
   const course=h-1.86;
   put(l/2,course+.67,1.07,l+.18,1.48,.112,0x627881);
   const panels=Math.ceil(l/.97);
   for(let j=0;j<=panels;j++)put(l*j/panels,course+.66,1.18,.066,1.6,.13,gold);
   for(let j=0;j<9;j++)put(l/2,6.37+(j+.5)*(course-6.37)/9,.37+j*.027,l+.29+j*.019,(course-6.37)/9+.004,1.55+j*.042,sand);
   put(l/2,6.29,.21,l+.24,.19,1.75,shade);
 }
 function soffit({l,put},width){
   for(let i=0;i<6;i++)put(l/2,h-.34+i*.104,width/2-.1+i*.055,l+.2+i*.11,.11,width+.2+i*.11,sand);
   for(const u of between(0,l,Math.ceil(l/.37)))put(u,h+.16,width+.51,.074,.2,.12,0xd5b398);
 }
 function lobby(f,main){
   const {put,l,point}=f;
   audit.windowOpenings++;
   put(l/2,3.16,-.178,l,6.32,.083,teal);
   const count=main?9:5;
   for(let j=0;j<=count;j++)put(l*j/count,3.15,-.034,.094,6.32,.135,gold);
   for(const y of [base,2.57,3.79,6.22])put(l/2,y,.018,l,.098,.17,gold);
   if(main){
     for(const u of [l*.38,l*.735]){pier(...point(u,.64));}
     for(const u of [l*.225,l*.572,l*.89])doors(put,u,base,2.02,2,gold);
   }else{
     pier(...point(l*.62,.67));
     doors(put,l*.29,base,2.12,2,gold);
   }
   ribbon(f);
   soffit(f,3.8);
 }
 audit.piers=0;
 const front=segment([limit,0],p[7]);
 wall(segment(p[5],[limit,0]),h,[],sand);
 lobby(front,true);
 lobby(segment(p[7],start),false);
 // Mitres and end panels close the exposed flanks of the projecting balcony.
 slab([[limit,-1.62],[corner+.95,-1.62],side.point(2,1.63),[corner,1],[limit,1]],7.44,2.14,sand);
 slab([[limit,-4.33],[corner+2.72,-4.33],side.point(8,4.31),[corner,2],[limit,1]],h-.05,.51,sand);
 // Window fins and recessed soffit lighting on the plaza edge.
 for(const u of between(limit,corner,6)){
   box(u,h-1.26,-1.28,.077,2.07,.26,gold);
   box(u,6.17,-.78,.19,.055,.19,0xffedc7);
 }
 box(limit,8.34,-.82,.19,3.98,1.86,shade);
 const joint=side.point(7.6,.79);
 box(joint[0],8.33,joint[1],.21,4.07,1.9,shade,Math.atan2(p[8][1],p[8][0]-corner));
 inscription('NORTON CENTER FOR THE ARTS',7.49,-1.793,.069,(corner+limit)/2,0x433328);
 // Recessed glass bays along the lawn elevation, separated by brick masses.
 for(const [i,j,open] of [[7.6,20,false],[20,36,true],[36,52,false],[52,66,true],[66,side.l,false]]){
   const f=segment(side.point(i),side.point(j)),{l,put}=f;
   if(open){
     audit.windowOpenings++;
     glazing(put,gold,teal)(l/2,.14,l,6.18,10,3);
     for(const u of [l*.23,l*.78])pier(...f.point(u,.36));
     ribbon(f);
   }else wall(f,h,[],sand);
   soffit(f,1.98);
 }
 // Low backstage and studio facades. Keep the two performance halls blind.
 for(const i of [8,9,0,1,2,3,4]){
   const f=segment(p[i],p[i+1]),{put,l}=f,holes=[];
   if(i===1||i===0||i===3)holes.push([l*.5,.08,2.24,2.46,'door']);
   if(i===1)for(const u of between(3,l-3,10))holes.push([u,6.81,3.16,1.61,'glass']);
   wall(f,h,holes,sand);
   if(i===0||i===3)put(l*.5,2.87,.95,4.3,.29,2.65,shade);
   put(l/2,h-.27,.04,l+.13,.51,.5,sand);
 }
 slab(p.slice(0,-1),h-.095,.22,0xd9d3c5);
 // The raised upper roof is inset from the eave around the auditorium.
 const crown=[[-15.4,5.55],[15.4,5.55],[45.5,65.23],[39.24,73.22],[31.73,69.35],[23.37,56.9],[-20.34,30.96],[-23.42,18.53]];
 slab(crown,top-.09,.23,0xe2ddd0);
 for(let i=0;i<crown.length;i++){
   const f=segment(crown[i],crown[(i+1)%crown.length]);
   for(let j=0;j<24;j++){
     const d=(top-h)/24;
     f.put(f.l/2,h+(j+.5)*d,1.82*(1-j/24),f.l+.29+2.64*(1-j/24),d+.004,.34,sand);
   }
   f.put(f.l/2,top,.02,f.l+.28,.27,.38,concrete);
 }
 const spine=segment(p[2],p[1]);
 spine.put(spine.l/2,h+.08,5.79,spine.l-2,.21,10.89,gray);
 for(const u of [5.9,12.5,19.1,25.7,38,44.8,51.6]){
   const [x,z]=spine.point(u,6.6);
   equipment(x,z,h+.18,2.56,2.71);
 }
 for(let j=0;j<4;j++){
   const [x,z]=side.point(41.7+j*4.32,-10.63);
   box(x,top+.51,z,2.73,1.05,4.91,zinc,1.1);
   box(x,top+1.09,z,2.92,.19,5.14,ivory,1.1);
 }
 box((corner+limit)/2,-.14,-.82,corner-limit,.49,1.91,stone);
 stair(axis,-1.76,13.84,base,false);
 audit.entrance=world(axis,0);
 Object.assign(audit,{peak:top+1.185,canopies:2,skylights:4});
}

// Roush. Five glazed bays form a shallow circular arc between the flanking
// dining rooms. The paths terminate at separate gabled entries to either side.
function roushCenter({n,plan:p,box,wall,segment,slab,column,doors,hip,equipment,stair,world,inscription,audit}){
 const low=n.evidence?n.height:5.54;
 const ridge=n.evidence?low+n.evidence.peakElevationM-n.evidence.eaveElevationM:10.35;
 const h=ridge-2.41,base=.46,slate=0x51575a;
 const left=p[6][0],right=p[9][0],half=8.42,sag=2.75,radius=(half*half+sag*sag)/(2*sag);
 const turn=Math.asin(half/radius);
 const arc=(a,d=0)=>[(radius+d)*Math.sin(a),radius-sag-(radius+d)*Math.cos(a)];
 n.extraFootprint=Array.from({length:31},(_,i)=>world(...arc(turn*(i/15-1),1.26)));
 const rim=Array.from({length:51},(_,i)=>arc(turn*(i/25-1),1.38));
 slab([...rim,[half,1],[-half,1]],base-.335,.67,stone,.072);
 slab([...rim,[half,2],[-half,2]],h+.64,.34,ivory,.078);
 for(let j=0;j<5;j++){
   const theta=i=>turn*(i/2.5-1);
   const {put,l}=segment(arc(theta(j)),arc(theta(j+1)));
   put(l/2,h/2,-.19,l+.08,h,.19,0x3d494a);
   for(const [y,t] of [[.83,3.03],[4.82,2.77]]){
     glazing(put,ivory,0x37494e)(l/2,y,l-.32,t,4,3);
     put(l/2,y+t*.72,.011,l-.23,.073,.21,ivory);
     audit.windowOpenings++;
   }
   put(l/2,.42,0,l+.12,.84,.41,stone);
   put(l/2,4.32,0,l+.1,.94,.31,ivory);
   put(l/2,7.81,0,l+.13,.39,.4,ivory);
   for(const u of [.08,l-.08])put(u,h/2,.05,.28,h,.31,ivory);
   if(j>0){
     const [x,z]=arc(theta(j),.75);
     box(x,base+.39,z,1.09,.84,1.18,stone,theta(j));
     column(x,z,base+.78,h,.351);
   }
 }
 // Raised lettering follows the curvature one character at a time.
 const label='ROUSH CAMPUS CENTER';
 for(let i=0;i<50;i++){
   const {put,l}=segment(rim[i],rim[i+1]);
   put(l/2,h+.48,-.73,l+.066,1.12,1.65,ivory);
   put(l/2,h+1.11,-.68,l+.085,.19,2.16,stone);
   put(l/2,h+1.26,-.68,l+.09,.15,2.4,ivory);
 }
 for(let i=0;i<label.length;i++){
   const [u,v]=arc((i-9)*.042,1.564);
   inscription(label[i],h+.49,v,.089,u,0x775739);
 }
 // Straight returns below the curved entablature.
 for(const s of [-1,1])box(s*8.86,h+.54,.12,1.19,1.17,2.85,ivory);
 for(let i=0;i<4;i++){
   const q=Array.from({length:45},(_,j)=>arc(turn*(j/22-1),1.65+.37*i));
   const top=base-.157*(i+1);
   slab([...q,[half,1],[-half,1]],(top-.69)/2,top+.69,concrete,.085);
 }
 audit.stairs=4;
 function dining(l,r){
   const span=r-l,mid=span/2,holes=[];
   for(const s of [-1,1]){
     const u=mid+s*(span/2-2.14);
     holes.push([u,.63,1.94,2.61,'glass'],[u,5.18,1.51,1.69,'glass']);
   }
   const width=span-8.04;
   holes.push([mid,.5,width,6.88,'custom']);
   const put=wall(segment([l,0],[r,0]),h,holes);
   for(const y of [.19,4.14,h-.35])put(span/2,y,0,span,.31,.51,stone);
   for(const [y,hh] of [[.5,3.31],[4.64,2.74]])glazing(put,ivory,glass)(mid,y,width,hh,10,3);
   put(mid,4.22,.04,width,.81,.25,ivory);
   for(const s of [-1,1]){
     for(const dx of [.282,.51])put(mid+s*width*dx,3.93,.054,.44,7.37,.32,ivory);
     const u=mid+s*(span/2-2.14);
     for(const dx of [-.91,.91])put(u+dx,6.03,.039,.23,2.17,.31,stone);
     for(const y of [5.04,7.01])put(u,y,.04,2.04,.21,.38,stone);
     put(u,3.41,.101,.38,.52,.29,ivory);
   }
 }
 // At both ends, a half-round fanlight sits above a recessed set of doors.
 function entry(x,l,r){
   const a=segment([l,0],[r,0]),mid=x-l,w=5.22;
   const put=wall(a,h,[[mid,.15,w,6.79,'custom']]);
   doors(put,mid,.15,4.33,4);
   put(mid,1.81,-.29,w,3.56,.13,glass);
   for(const s of [-1,1]){
     put(mid+s*2.44,1.75,.27,.44,3.52,.93,ivory);
     put(mid+s*2.78,1.75,.19,.31,3.52,.62,stone);
     put(mid+s*4.22,4.15,.09,2.58,.27,.38,stone);
   }
   put(mid,3.42,.59,6.35,.39,1.91,ivory);
   for(let j=-8;j<=8;j++)put(mid+j*.36,3.99,1.46,.069,.85,.069,ivory);
   put(mid,4.35,1.46,6.02,.105,.16,ivory);
   for(let j=0;j<36;j++){
     const y=(j+.5)*2.61/36,r=Math.sqrt(2.61**2-y*y);
     put(mid,4.33+y,-.19,r*2,.076,.13,glass);
     for(const s of [-1,1]){
       put(mid+s*(r+2.61)/2,4.33+y,-.13,2.61-r,.076,.25,0xaf7859);
       put(mid+s*r,4.33+y,.036,.29,.086,.37,stone);
     }
   }
   put(mid,3.94,-.15,w,.82,.12,glass);
   put(mid,5.58,-.013,.146,2.71,.22,ivory);
   put(mid,4.34,-.024,w,.093,.2,ivory);
   put(mid,6.89,.112,.44,.66,.35,stone);
   for(let j=0;j<33;j++){
     const width=(r-l+.88)*(1-j/33),y=h+j*.093;
     box((l+r)/2,y,3.19,width,.097,7.24,0xad7350);
     for(const s of [-1,1]){
       box((l+r)/2+s*width/2,y,3.14,.49,.151,8.09,slate);
       box((l+r)/2+s*width/2,y,-.96,.44,.177,.39,ivory);
     }
   }
   stair(x,-.19,6.23,.17,false);
   audit.gables++;
 }
 entry(p[7][0],left,-24.16);
 entry(p[8][0],25.51,right);
 dining(-24.16,-half);
 dining(half,25.51);
 // Rear service and dining wings vary in height. End returns preserve
 // the notches around the delivery court and the lower kitchen roof.
 for(let i=9;i<20;i++){
   const j=i%14;
   const f=segment(p[j],p[j+1]),l=f.l,short=j===0||j===13;
   const high=short?low:h,open=[];
   if(l>5){
     const count=Math.max(1,Math.floor(l/3.72));
     for(const u of between(0,l,count)){
       if((j===1||j===13||j===4)&&Math.abs(u-l/2)<1.72)open.push([u,.09,2.26,2.46,'door']);
       else if(j===0||j===13)open.push([u,2.82,2.12,1.37,'glass']);
       else open.push([u,.71,1.83,2.47,'glass'],[u,4.62,1.83,2.36,'glass']);
     }
   }
   wall(f,high,open);
   f.put(l/2,.25,0,l,.51,.36,stone);
   if(!short)f.put(l/2,4.12,.04,l,.18,.39,stone);
 }
 slab(p.slice(0,-1),low-.09,.19,gray);
 const upper=[[left,0],[right,0],...p.slice(10,14),[26.94,26.62],[-4.72,26.62],[-4.72,43.31],...p.slice(1,6)];
 slab(upper,h-.09,.21,0x505255);
 box(26.92,(h+low)/2,21.27,.43,h-low,10.71,0xa66d53);
 box(26.95,h-.12,21.27,.59,.28,10.89,stone);
 const rise=ridge-h;
 hip(left-.46,right+.46,-.51,8.19,h,rise,slate);
 hip(left-.42,left+7.89,-.46,17.19,h,rise,slate);
 hip(left-.42,-21.33,10.38,17.18,h,rise,slate);
 hip(-29.51,-21.29,10.38,27.36,h,rise,slate);
 hip(-29.51,-12.13,20.31,27.32,h,rise,slate);
 hip(-18.98,-12.03,20.47,43.68,h,rise,slate);
 hip(-18.98,-4.32,36.71,43.68,h,rise,slate);
 hip(-10.89,-4.32,21.03,43.68,h,rise,slate);
 hip(-10.89,27.34,20.2,27.06,h,rise,slate);
 hip(20.99,27.34,10.24,26.96,h,rise,slate);
 hip(21.03,right+.32,9.71,16.27,h,rise,slate);
 hip(27.29,right+.37,-.46,16.17,h,rise,slate);
 // Fascia on the changes of level, and the central pyramidal skylight.
 box(11.09,(h+low)/2,26.58,31.73,h-low,.48,0x986345);
 box(-11.7,(h+low)/2,43.27,13.98,h-low,.31,0x986345);
 box(-4.78,(h+low)/2,34.94,.49,h-low,16.76,0x986345);
 for(let j=0;j<16;j++){
   const t=1-j/16;
   box(0,h+.12+j*.102,15.1,7.05*t,.105,4.94*t,0x72858b);
   for(const s of [-1,1])box(3.5*t*s,h+.18+j*.102,15.1,.107,.13,4.95*t,ivory);
   for(let k=-2;k<=2;k++)box(1.13*k*t,h+.18+j*.102,15.1,.072,.096,4.95*t,zinc);
 }
 for(const x of [3.3,9.95,16.6,23.25])for(const z of [32.36,39.13])equipment(x,z,low+.04,1.67,1.76);
 equipment(-13.4,29.65,h+.03,2.91,3.03);
 audit.entrance=world(p[7][0],0);
 Object.assign(audit,{secondaryEntrance:world(p[8][0],0),peak:h+3.06,skylights:1});
}

// Sutcliffe's multi-level north wing sits in front of lower gym roofs.
// The entrance and both groups of tall bays align to the projecting block.
function sutcliffeHall({n,plan:p,world,grade,wall,box,hip,slab,segment,doors,stair,audit,inscription,equipment}){
 const deck=n.evidence?n.height:9.66;
 const ridge=n.evidence?deck+n.evidence.peakElevationM-n.evidence.eaveElevationM:14.55;
 const h=ridge-2.81,head=h+.84,half=6.85;
 const cream=0xddd9cb,blue=0x4b7186,cap=0x62686a;
 function trim({l,put},top,brackets=true){
   put(l/2,.25,0,l+.05,.51,.33,stone);
   put(l/2,top-.72,.04,l+.09,.33,.35,cream);
   if(!brackets)return;
   put(l/2,top+.032,.38,l+.47,.19,1.45,cream);
   put(l/2,top+.16,.91,l+.66,.148,.53,ivory);
   for(const u of between(0,l,Math.ceil(l/1.42))){
     put(u,top-.14,.47,.16,.32,1.14,stone);
     put(u,top-.27,.26,.17,.21,.62,cream);
   }
 }
 function wings(f,count){
   const {l,put}=f,positions=between(.85,l-.85,count);
   const cuts=positions.flatMap(u=>[[u,.48,2.04,6.09,'custom'],[u,8.44,1.45,2.17,'glass']]);
   wall(f,h,cuts,cream);trim(f,h);
   put(l/2,7.91,.043,l,.47,.38,cream);
   for(const u of positions){
     for(const [y,t] of [[.48,2.55],[4.14,2.43]]){
       glazing(put,ivory,blue)(u,y,2.04,t,2,1);
       put(u,y+t*.71,-.031,2.1,.069,.124,cream);
     }
     put(u,3.58,.001,2.12,1.12,.27,cream);
     put(u,3.58,.15,.056,1.13,.043,stone);
     for(const s of [-1,1]){
       put(u+s*1.13,3.53,.003,.28,6.38,.37,cream);
       put(u+s*.79,9.54,.018,.17,2.43,.32,stone);
     }
     put(u,6.91,.008,2.54,.71,.42,cream);
   }
   for(let i=0;i<positions.length;i+=3){
     const u=Math.max(.31,positions[i]-l/count*.47);
     put(u,h*.5,.235,.132,h,.164,ivory);
   }
 }
 wings(segment(p[6],p[5]),11);
 wings(segment(p[1],p[0]),3);
 wings(segment(p[7],p[6]),7);
 wings(segment(p[0],p[22]),7);
 for(const [i,j] of [[5,4],[2,1]]){
   const f=segment(p[i],p[j]);
   wall(f,head);trim(f,head);
 }
 const front=segment([-half,0],[half,0]),{put}=front;
 wall(front,head,[[half,.13,5.37,6.57,'custom'],[half,8.24,2.18,2.18,'custom']]);
 trim(front,head);
 for(const s of [-1,1]){
   put(half+s*4.75,3.92,.05,4.14,7.79,.31,stone);
   put(half+s*6.78,head/2,.088,.13,head,.21,cream);
   for(const u of [3.39,5.13])put(half+s*u,3.93,.218,.027,7.7,.025,concrete);
   for(let j=1;j<=6;j++)put(half+s*4.73,j*1.12,.21,4.06,.034,.044,concrete);
   put(half+s*3.06,2.45,.279,.27,1.04,.23,steel);
   for(let j=-1;j<=1;j++)put(half+s*3.06,2.45+j*.304,.403,.16,.233,.049,0xffdfa6);
 }
 doors(put,half,.137,5.34,5,ivory,2.44);
 glazing(put,ivory,glass)(half,2.57,5.37,1.25,5,2);
 glazing(put,ivory,blue)(half,4.13,5.37,2.57,5,3);
 put(half,3.98,.118,5.48,.34,.35,cream);
 put(half,7.26,.052,5.45,1.12,.31,stone);
 inscription('SUTCLIFFE HALL',7.21,-.235,.066,0,0xf4ead1);
 // Infill the square corners of an actual circular opening before the
 // projecting stone rim and the two crossing bars.
 for(let i=-18;i<=18;i++){
   const y=i*2.18/37,w=Math.sqrt(1.09**2-y*y);
   put(half,9.33+y,-.18,w*2,.061,.066,blue);
   for(const s of [-1,1]){
     if(i!==0)put(half+s*(w+1.09)/2,9.33+y,-.139,1.09-w,.061,.29,0x90513b);
     put(half+s*w,9.33+y,.05,.212,.063,.33,stone);
   }
 }
 for(const s of [-1,1]){
   put(half+s*1.13,9.33,.11,.31,.26,.37,stone);
   put(half,9.33+s*1.07,.11,.257,.23,.37,stone);
 }
 put(half,9.33,-.02,.068,2.18,.14,ivory);
 put(half,9.33,-.02,2.18,.069,.14,ivory);
 box(0,3.81,-1.41,9.16,.288,3.31,steel);
 box(0,3.98,-1.44,9.31,.118,3.42,0x55555a);
 for(const s of [-1,1]){
   box(4.31*s,5.33,-.29,.19,.27,.27,steel);
   for(let i=0;i<38;i++)box(4.31*s,5.33-.036*i,-.29-i*.067,.061,.077,.105,steel);
 }
 stair(0,-.15,7.66,.149,false);
 // The two courts are separated from the office wing by a service strip.
 for(let i=22;i>7;i--){
   const f=segment(p[i],p[i-1]),l=f.l;
   const holes=[];
   if(l>7){
     const count=Math.max(1,Math.floor(l/4.51));
     for(const u of between(0,l,count))holes.push([u,6.34,2.51,1.64,'glass']);
     if([18,21,13,9].includes(i)){
       const sill=Math.max(.12,grade(...f.point(l/2))+.09);
       holes.push([l/2,sill,2.3,2.46,'door']);
     }
   }
   wall(f,deck,holes,cream);trim(f,deck,false);
   f.put(l/2,5.66,.034,l,.21,.45,stone);
 }
 box(-16.4,(deck+h)/2,38.12,77.38,h-deck,.41,0x915440);
 hip(-56.27,23.51,2.53,38.92,h+.12,ridge-h,cap);
 hip(-7.88,7.88,-1.16,18.24,head+.15,ridge-head,cap);
 slab([p[7],...p.slice(8,22),p[22]],deck-.1,.24,0xa49f95);
 // Shallow twin slopes and standing seams distinguish the gym roofs.
 function court(l,r,f,b,rise){
   const center=(l+r)/2;
   for(let j=0;j<32;j++){
     const t=j/32,y=deck+.08+(j+.5)*rise/32;
     box(center,y,(b+f)/2,(r-l)*(1-t),rise/32+.01,b-f,j%4?zinc:0xacaea8);
     for(const sign of [-1,1])box(center+sign*(r-l)*(.5-t/2),y+.104,(b+f)/2,.075,.137,b-f,0x92958e);
   }
   for(const u of [l,r])box(u,deck+.31,(b+f)/2,.37,.55,b-f+.41,cream);
 }
 court(-30.03,11.68,45.41,88.81,3.33);
 court(-48.12,-30.04,51.42,82.06,1.31);
 for(const u of [-36.23,-30.64,-25.05,-19.46,-13.87,2.9])equipment(u,42,deck+.016,2.68,2.63);
 box(-6.33,deck+.85,42.24,11.63,1.64,3.05,zinc);
 box(-6.33,deck+1.72,42.24,11.86,.18,3.36,cream);
 Object.assign(audit,{oculus:true,peak:ridge+.15,canopies:1});
}
