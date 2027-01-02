import {buildQuad} from './quad.mjs';
import {buildHall} from './halls.mjs';
import {buildCenter} from './centers.mjs';
import {cutWall,glazing} from './facade.mjs';

// Path nodes divide the front elevations. Read adjacent segments as
// one face. The western library wing is longer than either portico segment.
const entrances={
 nevin:{point:[-87.44,80.54],width:30.15,normal:[1,0]},
 caldwell:{point:[87.94,-184.79],width:37.57,normal:[0,1],segments:3},
 cheek:{point:[125.51,-205.14],width:45.05,normal:[0,1],segments:3},
 yerkes:{point:[168.88,-194.45],width:40.49,normal:[-1,0],segments:3},
 pearl:{point:[245.48,-163.50],width:27.48,normal:[0,1]},
 northside:{point:[194.13,-348.84],width:7.00,normal:[0,1]},
 bingham:{point:[-146.26,-75.01],width:27.38,normal:[1,0]},
 norton:{point:[223.6,46.18],width:37.34,normal:[-.8,-.6]},
 roush:{point:[130.65,-100.83],width:72.40,normal:[-1,0],segments:3},
 sutcliffe:{point:[115.3,79.8],width:13.71,normal:[0,-1]},
 young:{point:[-33.69,55.05],width:16.08,normal:[0,-1]},
 breck:{point:[-87.6,37.88],width:20.60,normal:[1,0]},
 carnegie:{point:[143.73,60.46],width:29.12,normal:[-1,0]},
 olin:{point:[-36.91,19.67],width:44.73,normal:[1,0]},
 crounse:{point:[51.95,60.79],width:15.1,normal:[0,-1]}
};
export function academicFront(p,key){
 const rule=Object.hasOwn(entrances,key)&&entrances[key];
 if(!rule)return null;
 const [x,z]=rule.point,i=p.findIndex(([u,v])=>Math.hypot(x-u,z-v)<.45);
 const end=i-1+(rule.segments??2);
 if(i<1||end>=p.length)throw Error(key+' entrance junction moved. Review the approach.');
 const a=p[i-1],c=p[end],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);
 const ux=dx/len,uz=dz/len;
 let nx=-uz,nz=ux;
 if(nx*rule.normal[0]+nz*rule.normal[1]<0){nx=-nx;nz=-nz;}
 if(Math.abs(len-rule.width)>.55||Math.abs((x-a[0])*nx+(z-a[1])*nz)>.28)throw Error(key+' front geometry changed');
 return {a,i,end,ux,uz,nx,nz,len,x:(a[0]+c[0])/2,z:(a[1]+c[1])/2};
}

const ivory=0xeee9db,limestone=0xdacbb3,concrete=0xc2ae94,metal=0x4a4440,
 glass=0x445c6c,sky=0x65808e,slate=0x64676b,bronze=0x70512f;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const letters={
 P:[30,17,17,30,16,16,16],M:[17,27,21,21,17,17,17],
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],D:[30,17,17,17,17,17,30],
 E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[15,16,16,23,17,17,14],H:[17,17,17,31,17,17,17],
 I:[31,4,4,4,4,4,31],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],N:[17,25,25,21,19,19,17],
 O:[14,17,17,17,17,17,14],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],
 V:[17,17,17,17,17,10,4],U:[17,17,17,17,17,17,14],W:[17,17,17,21,21,21,10],Y:[17,17,10,4,4,4,4],'.':[0,0,0,0,0,0,4]
};

// u increases to the right of the photograph, v extends into the building.
// Every wall, roof and stair uses one metric frame relative to the main porch.
export function buildAcademic(n,b){
 const olin=n.profile.key==='olin',edge=academicFront(n.p,n.profile.key);
 const {x,z,nx,nz}=edge,angle=Math.atan2(nx,nz);
 const world=(u,v)=>[x+nz*u-nx*v,z-nx*u-nz*v];
 const grade=(u,v)=>(n.groundHeight?.(...world(u,v))??n.baseY)-n.baseY;
 const plan=n.p.map(([a,c])=>[(a-x)*nz-(c-z)*nx,-(a-x)*nx-(c-z)*nz]);
 const X=i=>plan[i][0],Z=i=>plan[i][1];
 const audit={windowOpenings:0,brickVoxels:0,arches:0,columns:0,gables:0,doors:0,vents:0,
    entrance:[x,z],frontSpan:edge.len,roofSource:n.evidence?'LiDAR heights and aerial planes':'Estimated planes'};
 const colors=n.profile.key==='nevin'?[0x964b3a,0x9f513f,0x964a3a,0xa45441]:
   n.profile.style==='paired'?[0xad6947,0xb57750,0xb9704b,0xad6a48,0xb3724e]:
   n.profile.key==='northside'?[0x9f4f35,0xa65639,0xa85436,0xad5b38]:
   n.profile.key==='pearl'?[0xa5573b,0xab5f41,0xb46542,0xa95738]:
   n.profile.key==='bingham'?[0x885036,0x925939,0x965737,0x8a4d38]:olin?[0xb97756,0xad674e,0xa86750,0xa05d46,0xb36b4e]:[0x925239,0x98533c,0xa45c46,0x95513d,0x8c4839];
 let seed=Number(n.id);
 const brick=()=>{audit.brickVoxels++;return colors[((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>11)%colors.length];};
 const box=(u,y,v,w,h,d,c,yaw=0)=>{
   const [px,pz]=world(u,v);
   if(Math.min(w,h,d)<=0)throw Error('Invalid academic solid at '+[u,y,v,w,h,d]);
   b.box(px,y,pz,w,h,d,c,angle+yaw);
 };
 const face=(side,at)=>(u,y,out,w,h,d,c)=>{
   if(side==='front'||side==='back')box(u,y,at+(side==='front'?-out:out),w,h,d,c);
   else box(at+(side==='left'?-out:out),y,u,d,h,w,c);
 };
 function inscription(label,y,v,q,offset=0,color=bronze){
   for(let i=0;i<label.length;i++)letters[label[i]]?.forEach((bits,row)=>{
     for(let col=0;col<5;col++)if(bits&(16>>col))box(offset+(6*i+col+1-3*label.length)*q,y+(3-row)*q,v,q*1.01,q*1.01,.041,color);
   });
 }
 function door(put,u,y,width,height){
   audit.doors++;
   put(u,y+height/2,-.105,width,height,.14,ivory);
   for(const s of [-1,1]){
     const c=u+s*width/4;
     put(c,y+height*.53,-.026,width*.5-.155,height*.84,.078,glass);
     put(c,y+1.04,.046,width*.5-.135,.064,.076,metal);
     put(u+s*.12,y+1.08,.097,.049,.36,.09,bronze);
   }
 }
 function arch(put,u,y,w,h,entrance){
   audit.arches++;
   const r=w/2,stem=h-r,cy=y+stem;
   // The arch cuts through the masonry. Glazing follows the clear opening
   // behind a stepped stone ring. The two shoulders close the square reveal.
   const steps=Math.ceil(r/.0625),dy=r/steps;
   for(let j=0;j<steps;j++){
     const t=(j+.5)*dy,half=Math.sqrt(r*r-t*t);
     put(u,cy+t,-.18,half*2,dy+.002,.09,sky);
     for(const s of [-1,1]){
       put(u+s*(r+half)/2,cy+t,-.11,r-half,dy+.002,.24,colors[2]);
       put(u+s*half,cy+t,.01,.19,dy+.008,.29,limestone);
     }
   }
   for(let i=-2;i<=2;i++){
     const xx=i*w/6,high=Math.sqrt(r*r-xx*xx);
     put(u+xx,cy+high/2,-.089,i%2===0?.044:.12,high,.095,ivory);
   }
   for(let j=1;j<=2;j++)put(u,cy+r*j/3,-.09,2*r*Math.sqrt(1-(j/3)**2),.041,.085,ivory);
   put(u,y+h,.09,.38,.36,.35,ivory);
   const bottom=entrance?y+2.55:y;
   glazing(put,ivory,sky)(u,bottom,w,cy-bottom,6,7);
   for(const s of [-1,1]){
     put(u+s*w/6,(cy+bottom)/2,-.017,.16,cy-bottom,.2,ivory);
     put(u+s*r,y+stem/2,.015,.19,stem,.26,limestone);
   }
   put(u,(bottom+cy)/2,-.01,w,.19,.24,ivory);
   if(entrance){
     glazing(put,ivory,glass)(u,y,w,2.55,5,2);
     door(put,u,y,2.35,2.51);
     put(u,bottom+.17,.25,w+1.48,.52,.91,ivory);
     for(const s of [-1,1])put(u+s*(r+.38),y+1.29,.46,.26,2.58,.24,ivory);
     put(u,cy-1.26,-.035,w-.17,.91,.12,ivory);
     for(let i=-1;i<=1;i++)put(u+i*w*.299,cy-1.26,.04,w*.27,.68,.065,limestone);
   }
 }
 // A voussoir ring closes the upper corners of the rectangular masonry cut.
 function fanlight(put,u,y,w,h,entry){
   audit.arches++;
   const r=w/2,cy=y+h-r;
   if(entry)door(put,u,y,w,h-r);
   else{
     glazing(put,ivory,glass)(u,y,w,h-r,3,1);
     put(u,y+.34,.017,w,.69,.2,ivory);
     put(u,y-.06,.08,w+.44,.15,.36,limestone);
   }
   for(let j=0;j<23;j++){
     const t=(j+.5)/23,a=r*Math.sqrt(1-t*t),yy=cy+t*r;
     put(u,yy,-.17,a*2,r/23+.003,.06,glass);
     for(const s of [-1,1]){
       put(u+s*(a+r)/2,yy,-.12,r-a,r/23+.003,.25,entry?limestone:colors[2]);
       put(u+s*a,yy,.039,.19,r/23+.009,.29,ivory);
     }
   }
   for(const s of [-1,1]){
     put(u+s*r,(cy+y)/2,.05,.17,cy-y,.31,ivory);
     put(u+s*r,cy,.085,.44,.17,.36,limestone);
   }
   if(entry){
     for(let i=1;i<6;i++)for(let j=1;j<19;j++)
       put(u+r*j/18*Math.cos(i*Math.PI/6),cy+r*j/18*Math.sin(i*Math.PI/6),-.055,.048,.048,.071,ivory);
   }else for(const i of [-1,1])put(u+i*w/6,cy+r*.455,-.052,.076,r*.91,.094,ivory);
   put(u,cy,-.002,w,.11,.21,ivory);
   put(u,cy+r,.115,.29,.33,.32,limestone);
 }
 function wall(side,at,l,r,top,holes=[],modern=false){
   const put=face(side,at),mid=(l+r)/2,width=r-l;
   const spans=cutWall(put,l,r,0,top,holes,brick,0x865941);
   for(const o of spans){
     if(o.l<l||o.r>r||o.t>top||o.y<0||spans.some(t=>o!==t&&o.l<t.r-.001&&o.r>t.l+.001&&o.y<t.t-.001&&o.t>t.y+.001))throw Error('Check openings on '+side+' at '+[at,o.x]);
     const {x:u,y,w,h,kind}=o;
     audit.windowOpenings++;
     if(kind==='fan'||kind==='round'){
       fanlight(put,u,y,w,h,kind==='fan');
       continue;
     }
     if(kind==='arch'||kind==='portal'){arch(put,u,y,w,h,kind==='portal');continue;}
     if(kind==='entry'){door(put,u,y,w,h);continue;}
     if(kind==='display'||kind==='lobby')continue;
     if(kind==='triplet'||kind==='pair'){
       const triple=kind==='triplet',bar=triple ? .24 : 0;
       put(u,y+h/2,-.174,w,h,.061,glass);
       for(const s of (triple?[-1,1]:[0]))put(u+s*w*bar,y+h/2,.006,.136,h,.22,ivory);
       put(u,y+h*.74,.01,w,.112,.21,ivory);
       for(const s of [-1,1])put(u+s*w/2,y+h/2,.016,.135,h,.26,ivory);
       put(u,y-.09,.045,w+.42,.19,.43,limestone);
       put(u,y+h+.064,.02,w+.28,.14,.31,limestone);
       continue;
     }
     const narrow=kind==='strip',large=kind==='wide',ribbon=kind==='ribbon';
     const color=narrow?metal:ivory;
     glazing(put,color,narrow?0x303d47:large?0x698384:glass)(u,y,w,h,narrow?1:ribbon?13:large?4:3,narrow?2:ribbon?1:large?3:4);
     for(const s of [-1,1])put(u+s*w/2,y+h/2,-.029,.096,h+.19,.245,limestone);
     put(u,y-.044,.015,w+.21,.104,.29,limestone);
     put(u,y+h+.049,.016,w+.23,.105,.235,limestone);
   }
   put(mid,top-.19,.019,width+.13,.38,.46,modern?concrete:ivory);
   for(const [dy,depth] of [[-.33,.36],[-.075,.58],[.075,.72]])put(mid,top+dy,.034,width+.27,.114,depth,ivory);
   return put;
 }
 function column(u,v,bottom,top,radius){
   const len=top-bottom;
   audit.columns++;
   if(b.column){b.column(...world(u,v),bottom,top,radius,ivory);return;}
   for(let j=0;j<14;j++){
     const rr=radius*(1-.095*j/14),count=11,d=2*rr/count;
     for(let i=-5;i<=5;i++)box(u,bottom+.21+(j+.5)*(len-.46)/14,v+i*d,2*Math.sqrt(rr*rr-i*i*d*d),(len-.46)/14+.001,d+.001,ivory);
   }
   for(const [y,r,h] of [[bottom+.09,1.32,.18],[bottom+.21,1.13,.11],[top-.26,1.06,.15],[top-.15,1.21,.15],[top-.046,1.33,.106]])
     box(u,y,v,2*r*radius,h,2*r*radius,ivory);
 }
 // A plane pair or hip is formed from horizontal sections. The canopy and
 // roof trim sit on the same endpoints as their supporting walls.
 function hip(l,r,f,a,y,rise,c,shrinkX=1,shrinkZ=1){
   const count=Math.ceil(rise/.105),dz=rise/count;
   const half=Math.min(r-l,a-f)/2;
   for(let i=0;i<count;i++){
     const t=i/count;
     box((l+r)/2,y+(i+.5)*dz,(f+a)/2,r-l-2*half*t*shrinkX,dz+.002,a-f-2*half*t*shrinkZ,c);
   }
 }
 function pediment(u,v,y,w,rise,depth){
   audit.gables++;
   box(u,y,v+depth/2,w,.19,depth,ivory);
   const levels=Math.ceil(rise/.067),dy=rise/levels;
   for(let j=0;j<levels;j++){
     const width=w*(1-j/levels),yy=y+.1+(j+.5)*dy;
     box(u,yy,v+depth/2,width,dy+.002,depth,limestone);
     for(const s of [-1,1]){
       box(u+s*width/2,yy,v+depth/2-.022,.29,dy+.003,depth+.27,slate);
       box(u+s*(width/2-.18),yy,v-.183,.34,dy+.004,.32,ivory);
     }
   }
   box(u,y+.17,v-.113,w-.14,.18,.43,ivory);
 }
 function equipment(u,v,y,w,d){
   audit.vents++;
   box(u,y+.46,v,w,.92,d,0xadaba3);
   box(u,y+.95,v,w+.13,.095,d+.13,ivory);
   const r=Math.min(w,d)*.37;
   for(let j=-5;j<=5;j++){
     const k=j/5.6;
     box(u,y+1.01,v+k*r,2*r*Math.sqrt(1-k*k),.056,r*.15,0x51595b);
   }
   for(const s of [-1,1])for(let j=0;j<4;j++)box(u,y+.27+j*.14,v+s*d/2,w*.8,.067,.044,slate);
 }
 function stair(u,v,width,top,rails){
   const drop=Math.max(.25,top-grade(u,v-2.1)),count=Math.max(3,Math.ceil(drop/.166)),run=.34;
   audit.stairs=count;
   for(let i=0;i<count;i++){
     const ff=v-(i+.5)*run,low=grade(u,ff)-.22,high=top-i*drop/count;
     if(high>low)box(u,(low+high)/2,ff,width,high-low,run+.005,limestone);
     if(rails)for(const s of [-.485,-.16,.16,.485]){
       box(u+s*width,high+.46,ff,.046,.94,.046,metal);
       for(let j=0;j<5;j++)box(u+s*width,high+.94-j*drop/count/5,ff-j*run/5,.053,.07,.08,metal);
     }
   }
 }
 const datum=n.evidence,peak=datum?datum.peakElevationM-datum.eaveElevationM:0;
 if(n.profile.doors){
   buildQuad({n,plan,world,box,grade,face,brick,column,hip,inscription,audit,peak,edge});
 }else if(['pearl','northside','bingham'].includes(n.profile.key)){
   buildHall({n,plan,world,box,grade,face,wall,column,hip,inscription,stair,audit,peak});
 }else if(['norton','roush','sutcliffe'].includes(n.profile.key)){
   buildCenter({n,plan,world,box,grade,face,brick,column,hip,equipment,inscription,stair,audit,roundel});
 }else if(['young','carnegie','breck'].includes(n.profile.key)){
   const kit={wall,box,face,column,stair,hip,pediment,equipment,inscription,grade,audit,edge,peak,n,colors,X,Z};
   if(n.profile.key==='young')youngHall(kit);
   if(n.profile.key==='carnegie')oldCarnegie(kit);
   if(n.profile.key==='breck')breckinridge(kit);
 }else if(olin){
   const h=n.height,left=X(3),right=X(5),L=X(1),R=X(7),north=X(9),back=Z(10),a=Z(2),c=Z(6),returnZ=Z(9);
   const base=.42,canopy=4.29,span=9.34;
   const wingBase=base+.22,wingHead=h-1.32;
   const windowPair=(u,w)=>[[u,wingBase,w,2.29,'wide'],[u,wingHead-1.93,w,1.93,'wide']];
   const panels=(put,u,w)=>{
     const bottom=wingBase+2.29,top=wingHead-1.93;
     put(u,(bottom+top)/2,.031,w+.28,top-bottom,.122,concrete);
     for(let j=-1;j<=1;j++)put(u+j*w/3,(bottom+top)/2,.097,w*.315,top-bottom-.24,.06,limestone);
     put(u,wingHead+.18,.033,w+.32,.35,.14,limestone);
   };
   const wings=[-18.72,-12.81,12.81,18.72];
   const front=wall('front',0,left,right,h,[
     [0,base,17.62,canopy-base,'lobby'],[0,5.28,17.54,1.39,'ribbon'],
     ...wings.flatMap(u=>windowPair(u,4.02))
   ]);
   for(const u of wings)panels(front,u,4.02);
   for(const u of [-9.27,9.27]){
     front(u,h/2,.078,.47,h-.16,.35,colors[2]);
     front(u,h-.28,.154,.68,.5,.53,ivory);
   }
   for(const s of [-1,1]){
     front(s*15.78,4.56,.13,.19,.74,.28,metal);
     front(s*15.78,4.56,.22,.126,.54,.19,0xfddd9f);
     front(s*15.85,.29,.062,12.83,.58,.29,concrete);
   }
   front(0,6.93,.03,17.91,.43,.26,limestone);
   glazing(front,ivory,0x344e53)(0,base,17.62,canopy-base,12,2);
   door(front,0,base,2.36,2.55);
   front(0,base+2.66,-.013,2.71,.18,.28,ivory);
   // The six columns, beam and double doors share the same axis across
   // both map segments. The broad steps descend directly to the footpath.
   const depth=2.69,plinth=grade(0,-depth)-.22;
   box(0,(base+plinth)/2,-depth/2,span*2,base-plinth,depth+.28,concrete);
   for(let i=0;i<6;i++)column((i-2.5)*3.47,-depth+.19,base,canopy,.237);
   box(0,canopy+.284,-1.48,2*span,.595,3.19,ivory);
   box(0,canopy+.63,-1.47,2*span+.22,.16,3.43,limestone);
   box(0,canopy+.77,-1.47,2*span+.36,.15,3.59,ivory);
   inscription('FRANKLIN W. OLIN HALL',canopy+.276,-3.094,.056);
   stair(0,-depth-.14,11.95,base,true);
   for(const s of [-1,1]){
     const y=grade(s*7.76,-3.32);
     box(s*7.76,(y+base)/2,-3.39,3.27,base-y+.16,1.36,concrete);
     box(s*7.76,base+.12,-3.39,3.14,.28,1.28,0x567342);
     for(let j=0;j<15;j++)box(s*7.76+(j-7)*.197,base+.275,-3.48,.18,.12,.32,j%2?0xad4964:0xc15780);
   }
   const ramp=-span-left-.44,sections=Math.ceil(ramp/.21);
   for(let j=0;j<sections;j++){
     const u=left+.44+ramp*(j+.5)/sections,y0=grade(u,-1.43),y=y0+(base-y0)*(j+.5)/sections;
     box(u,(y+y0)/2-.11,-1.43,ramp/sections+.006,y-y0+.22,1.73,concrete);
     for(const v of [-.64,-2.23]){
       box(u,y+.92,v,ramp/sections+.01,.056,.058,metal);
       box(u,y+.455,v,.035,.91,.035,metal);
     }
   }
   // Pale stone pairs on the end of the east block. The older classroom
   // wing has much narrower dark glazing and a continuous spandrel.
   for(const [side,u,d] of [['left',left,a],['right',right,c]]){
     const bays=[d*.253,d*.75],put=wall(side,u,0,d,h,bays.flatMap(v=>windowPair(v,2.34)));
     for(const v of bays)panels(put,v,2.34);
     put(d/2,.28,.02,d,.56,.23,limestone);
   }
   wall('back',a,left,L,h,windowPair((left+L)/2,2.61));
   wall('back',c,R,right,h,[]);
   function strips(side,at,start,end,count){
     const w=(end-start)/count,holes=[];
     for(let i=0;i<count;i++)for(const y of [.36,4.48])holes.push([start+(i+.5)*w,y,.89,y<1?2.79:2.28,'strip']);
     const put=wall(side,at,start,end,h,holes,true);
     for(const [y,t] of [[3.82,1.16],[h-.83,1.08]])put((start+end)/2,y,.046,end-start,t,.19,concrete);
   }
   strips('left',L,a,back,7);
   strips('back',back,L,18.75,10);
   const rearDoor=wall('back',back,18.75,north,h,[[22.46,.035,1.98,2.58,'entry'],[22.46,4.86,2.19,2.01,'wide']]);
   rearDoor(22.46,2.76,.02,2.24,.31,.33,limestone);
   for(const s of [-1,1])rearDoor(22.46+s*1.055,1.33,.015,.13,2.66,.26,limestone);
   const sill=grade(22.46,back+.63)-.18;
   box(22.46,(.035+sill)/2,back+.63,2.44,.035-sill,1.32,concrete);
   const notch=wall('right',R,c,returnZ,h,windowPair((c+returnZ)/2,2.84));
   panels(notch,(c+returnZ)/2,2.84);
   wall('front',returnZ,R,north,h,[]);
   const pv=(returnZ+back)/2,pw=7.54,ph=h-1.33;
   const display=wall('right',north,returnZ,back,h,[[pv,.03,pw,ph,'display']]);
   display(pv,ph/2+.03,-1.49,pw,ph,.12,0x384d51);
   for(const s of [-1,1]){
     display(pv+s*pw/2,ph/2,-.68,.14,ph,1.58,concrete);
     display(pv,ph/2+s*ph/2,-.68,pw,.14,1.58,limestone);
   }
   for(let i=-2;i<=2;i++)display(pv+i*pw/4,ph/2,.012,.093,ph,.095,ivory);
   for(let j=0;j<=4;j++)display(pv,ph*j/4,.012,pw,.095,.101,ivory);
   door(display,pv+pw*.363,.05,1.93,2.42);
   const bob=pv-.91;
   display(bob,.29,-.81,2.74,.44,1.46,concrete);
   display(bob,(ph+1.13)/2,-.76,.03,ph-1.13,.03,bronze);
   for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
     const rad=.30**2-(i*.047)**2-(j*.047)**2;
     if(rad>0)display(bob+i*.047,1.11+j*.047,-.76,.048,.048,2*Math.sqrt(rad),0xc99a48);
   }
   // The contemporary ortho shows a hip on the east block, a U-shaped
   // screening roof and a white membrane well with vents on the west.
   const rise=clamp(peak||3.1,2.5,3.75);
   const roof=0x717779;
   hip(left-.46,right+.46,-.45,a+.11,h+.05,rise,roof);
   box((L+R)/2,h+.04,(a+back)/2,R-L+.22,.23,back-a+.18,0xe2dfd4);
   box((R+right)/2,h+.04,(c+a)/2,right-R,.23,a-c+.11,roof);
   hip(R-.2,north+.29,returnZ-.24,back+.34,h+.04,2.03,roof);
   for(let i=0;i<17;i++){
     const w=3.65*(1-i/17),y=h+.16+i*.118;
     box((L+R)/2,y,back+.27-w/2,R-L+.74,.123,w,roof);
     for(const s of [-1,1]){
       const u=s<0?L-.29+w/2:R+.29-w/2;
       box(u,y,a+(back-a)/2,w,.122,back-a+.53,roof);
     }
   }
   for(const u of [L+3.4,R-3.4])box(u,h+1.03,(a+back)/2,.23,1.96,back-a-.18,metal);
   box((L+R)/2,h+1.04,back-3.39,R-L-6.58,1.98,.22,metal);
   for(let k=0;k<19;k++)for(const v of [a+2.04,back-4.68])box(L+4.86+k*1.32,h+.23,v,1.22,.14,1.55,0x63747c);
   for(const u of [-2,1.67,5.36])for(const v of [21,24.67])equipment(u,v,h+.18,2.7,2.7);
   box(10.6,h+1,23,3.75,1.81,8.76,0xcbc9bc);
   box(10.6,h+2,23,4.13,.23,9.09,ivory);
   Object.assign(audit,{eastColumns:audit.columns,wingWindowBays:wings.length,northDisplay:true,peak:h+rise+.05,roofWell:'U-shaped'});
   n.olinAudit=audit;
 }else{
   // Crounse's 2005 entrance block and the original library have different
   // eaves. The low LiDAR edge estimate belongs to the reading-room block.
   const low=clamp(datum?n.height:7.9,7.4,8.6);
   const ridge=clamp(datum?low+peak:15.58,15.12,16.6);
   const h=ridge-3.82,plinth=.15,half=edge.len/2,entry=5.63;
   const L=X(18),R=X(8),outerL=X(0),outerR=X(6),rearL=X(15),rearR=X(13);
   const fL=Z(18),fR=Z(7),inL=Z(1),inR=Z(6),join=Z(12),end=Z(14);
   function cornice(put,l,r){
     put((l+r)/2,h-.51,.078,r-l+.07,.37,.36,ivory);
     put((l+r)/2,h-.74,.105,r-l+.16,.14,.44,limestone);
     put((l+r)/2,8.29,.066,r-l,.28,.19,limestone);
     put((l+r)/2,8.48,.074,r-l+.08,.098,.31,ivory);
   }
   // Narrow paired arches flanking the taller glazed entrance.
   for(const [l,r,v,vl,vr] of [[outerL,-half,inL,fL,entry],[half,outerR,inR,entry,fR]]){
     const w=r-l;
     const holes=[.25,.75].map(t=>[l+t*w,.56,Math.min(w*.41,3.73),6.17,'arch']);
     for(let j=0;j<4;j++)holes.push([l+w*(j+.5)/4,8.7,1.15,1.94,'sash']);
     cornice(wall('front',v,l,r,h,holes),l,r);
     if(Math.abs(v-vl)>.02)wall(v>vl?'right':'left',l,Math.min(v,vl),Math.max(v,vl),h);
     if(Math.abs(v-vr)>.02)wall(v>vr?'left':'right',r,Math.min(v,vr),Math.max(v,vr),h);
   }
   for(const [l,r,v] of [[L,outerL,fL],[outerR,R,fR]]){
     const u=(l+r)/2,width=r-l,holes=[];
     for(const dx of [-1.52,0,1.52])for(const [y,t] of [[.68,2.43],[4.57,2.34],[8.7,1.95]])
       holes.push([u+dx,y,1.32,t,'sash']);
     const put=wall('front',v,l,r,h,holes);
     cornice(put,l,r);
     put(u,3.86,.031,4.73,1.36,.19,limestone);
     put(u,7.13,.016,4.81,.27,.19,limestone);
     for(const s of [-1,1])put(u+s*2.34,3.79,.018,.16,6.73,.21,limestone);
     pediment(u,v-.23,h+.03,width+.54,2.58,9.4);
   }
   const central=[[0,plinth,4.76,10.64,'portal']];
   for(const sign of [-1,1])for(let i=0;i<3;i++)central.push([4.98*sign,3.64+i*1.42,1.14,1.27,'sash']);
   const entrance=wall('front',entry,-half,half,h+.44,central);
   for(const sign of [-1,1]){
     const u=sign*4.98;
     entrance(u,2.04,.046,1.55,2.9,.21,limestone);
     for(let k=-10;k<=10;k++){
       const w=1.52*Math.sqrt(1-(k/10.65)**2);
       entrance(u,9.62+k*.071,.016,w,.077,.32,limestone);
     }
     entrance(u,9.62,.19,.095,1.46,.085,ivory);
     entrance(u,9.62,.19,1.46,.095,.085,ivory);
     for(const offset of [3.94,6.56])column(sign*offset,.71,plinth,12.03,.576);
     for(const y of [3.36,8.26])entrance(sign*5.09,y,.045,4.8,.21,.26,ivory);
     for(const col of [3.98,6.52])entrance(sign*col,5.96,.062,.76,11.66,.39,colors[2]);
   }
   const foundation=grade(0,-.69)-.31;
   box(0,(plinth+foundation)/2,entry/2-.02,half*2+.33,plinth-foundation,entry+.17,limestone);
   stair(0,-.099,half*2+.33,plinth,false);
   box(0,12.53,entry/2,2*half+.42,1.04,entry+.32,ivory);
   box(0,13.14,entry/2,2*half+.77,.22,entry+.61,limestone);
   box(0,13.32,entry/2,2*half+1.02,.21,entry+.83,ivory);
   // Continue the side returns under the projecting gable until the
   // transverse roof rises above the entablature.
   box(0,(h+13.4)/2,entry+2.98,2*half+.12,13.4-h,6.06,ivory);
   pediment(0,-.38,13.44,2*half+1.02,4.21,13.84);
   inscription('CROUNSE HALL',12.56,-.175,.079);
   inscription('GRACE DOHERTY LIBRARY',plinth+2.72,entry-.722,.039);
   // End walls and their stepped returns follow the measured outline.
   function endWall(side,u,l,r){
     const count=Math.max(1,Math.round((r-l)/4.5)),windows=[];
     for(let j=0;j<count;j++)for(const y of [.76,4.43,8.7])
       windows.push([l+(j+.5)*(r-l)/count,y,1.42,y>8?1.89:2.25,'sash']);
     cornice(wall(side,u,l,r,h,windows),l,r);
   }
   endWall('left',L,fL,Z(17));
   endWall('right',R,fR,Z(9));
   wall('front',Z(9),R,X(10),h);
   endWall('right',X(10),Z(9),join);
   wall('back',join,L,X(10),h);
   // Principal ridge and three cross-gables. Short triangular vents face
   // the south roof slope, visible in the Kentucky orthophoto.
   hip(L-.41,X(10)+.3,5.94,join+.36,h+.06,ridge-h,0x717679);
   for(const [l,r,v] of [[L,outerL,fL],[outerR,R,fR]]){
     box((l+r)/2,h+.015,(v+7.15)/2,r-l+.31,.23,7.15-v,slate);
   }
   for(const [l,r,v] of [[outerL,-half,inL],[half,outerR,inR]]){
     box((l+r)/2,h+.042,(v+7.01)/2,r-l,.17,7.01-v+.15,slate);
   }
   hip(-half-.39,half+.39,6.21,15.15,13.18,2.41,slate,.68,.35);
   for(const u of [-11.5,11.5])hip(u-1.41,u+1.41,16.7,19.72,h+2.08,1.41,concrete);
   box(0,h+1.08,20.08,4.04,2.16,3.47,slate);
   for(let i=0;i<7;i++)box(0,h+.52+i*.21,21.86,3.74,.099,.21,ivory);
   // Recessed 1960s stacks block with narrow reveals and a deep concrete cap.
   function stacks(side,at,l,r,num){
     const openings=[];
     for(let j=0;j<num;j++){
       const u=l+(j+.5)*(r-l)/num;
       for(const y of [.55,3.97])openings.push([u,y,.84,2.96,'strip']);
     }
     const put=wall(side,at,l,r,low,openings,true);
     put((l+r)/2,low-.59,.071,r-l+.24,.91,.64,concrete);
     put((l+r)/2,.19,.037,r-l,.39,.33,limestone);
     for(let k=1;k<num;k++)put(l+k*(r-l)/num,low*.445,.025,.29,low*.89,.31,colors[1]);
   }
   stacks('left',rearL,Z(16),end,10);
   stacks('right',rearR,join,end,10);
   stacks('back',end,rearL,rearR,12);
   const mid=(rearL+rearR)/2,depth=end-join;
   box(mid,low+.08,(end+join)/2,rearR-rearL+.49,.27,depth+.47,0xe7e5dc);
   const peakY=low+5.1,cz=join+depth*.444;
   // Four intersecting hipped roof planes enclose the recessed mechanical court.
   // Each level is a continuous ring with its own inside and outside slopes.
   const terraces=43;
   for(let k=0;k<terraces;k++){
     const t=k/terraces,y=low+.24+(k+.5)*(peakY-low-.24)/terraces;
     const w=18.2-4.18*t,d=12.93-4.18*t,innerW=8.48+4.16*t,innerD=3.92+3.9*t;
     for(const s of [-1,1]){
       box(mid,y,cz+s*(innerD+d)/2,w*2,.116,d-innerD,slate);
       box(mid+s*(innerW+w)/2,y,cz,w-innerW,.116,innerD*2,slate);
     }
   }
   for(const sign of [-1,1])for(let j=-2;j<=2;j++)equipment(mid+j*2.77,cz+sign*1.48,low+.22,2.14,2.12);
   for(let k=0;k<12;k++){
     const u=mid-18.57+k*3.37;
     box(u,low+.29,end-2.55,2.32,.17,2.18,0xd8d2c5);
   }
   Object.assign(audit,{peak:17.75,frontEave:h,stackEave:low,roofWell:'Central'});
   n.crounseAudit=audit;
 }
 n.academicAudit=audit;
 return audit;
}

// Projecting trim and downpipes follow the local wall plane.
function cornice(put,l,r,h){
 const m=(l+r)/2;
 for(const [y,t,d] of [[.28,.56,.34],[.61,.11,.48],[h-.54,.17,.4],[h-.32,.23,.55],[h+.13,.12,.84]])
   put(m,y,.05,r-l+.16,t,d,y<1?limestone:ivory);
 for(const x of [l+.41,r-.41])put(x,h/2,.154,.096,h-.41,.127,metal);
}
function roundel(put,u,y,r,trim=ivory){
 for(let i=-16;i<=16;i++){
   const dy=r*i/16.5,w=Math.sqrt(r*r-dy*dy);
   put(u,y+dy,.24,w*2+.2,r/16+.003,.25,trim);
   put(u,y+dy,.39,w*2,r/16+.002,.08,glass);
 }
 for(let i=-2;i<=2;i++){
   const d=i*r*.36,w=Math.sqrt(r*r-d*d);
   put(u+d,y,.45,.037,w*2,.06,trim);
   put(u,y+d,.45,2*w,.037,.06,trim);
 }
}

// Carnegie's triplets, four brick pilasters and one arched bay at either
// end are symmetric about the entrance, independent of the split path node.
function oldCarnegie({n,wall,box,face,column,stair,inscription,audit,grade,X,Z,peak}){
 const l=X(3),r=X(5),h=n.evidence?clamp(n.height,7.32,7.72):7.43;
 const tile=0xad5334,ridge=h+(peak||3.62),entry=.53;
 const pair=u=>[[u,.79,1.82,2.19,'pair'],[u,3.93,1.85,2.57,'round']];
 const front=wall('front',0,l,r,h,[...pair(-11.34),...pair(11.34),[0,entry,2.47,2.34,'entry'],
   ...[-5,0,5].flatMap(u=>[[u,4.01,3.47,2.46,'triplet'],...(u?[[u,.79,3.45,2.22,'triplet']]:[])])]);
 function trim(put,l,r){
   cornice(put,l,r,h);
   for(let j=0;j<Math.floor((r-l)/.48);j++)put(l+.26+j*.48,h-.19,.35,.155,.207,.61,ivory);
   for(const x of [l+.36,r-.36])for(let j=0;j<19;j++)put(x,.8+j*.325,.065,j%2?.56:.77,.285,.18,0x9a5942);
 }
 trim(front,l,r);
 for(const u of [-7.5,-2.5,2.5,7.5]){
   front(u,3.56,.112,1.08,5.97,.32,0x86452f);
   for(let j=0;j<42;j++)front(u,.76+j*.135,.268,1.09,.126,.056,j%3?0x99523c:0x904b36);
   for(const [y,t,w] of [[.74,.34,1.33],[6.43,.17,1.29],[6.69,.39,1.51],[6.96,.13,1.72]])
     front(u,y,.18,w,t,.46,limestone);
   for(let i=-3;i<=3;i++)front(u+i*.19,6.7,.422,.117,.27,.175,ivory);
 }
 for(const u of [-11.34,-5,5,11.34]){
   for(const s of [-1,1])front(u+s*(Math.abs(u)>7?.84:1.57),3.22,.06,.31,.4,.26,limestone);
   front(u,3.22,.08,.41,.47,.27,limestone);
 }
 for(const s of [-1,1]){
   column(s*1.54,-.78,entry,3.15,.183);
   front(s*1.29,1.71,.05,.13,2.45,.26,ivory);
   front(s*2.14,1.83,.36,.071,2.95,.087,metal);
   front(s*2.14,3.29,.36,.25,.45,.25,bronze);
 }
 front(0,3.38,.54,3.84,.52,1.55,ivory);
 front(0,3.69,.56,4.13,.14,1.67,limestone);
 inscription('OLD CARNEGIE',3.39,-1.331,.036);
 box(0,.155,-.65,4.07,.75,1.41,limestone);
 stair(0,-1.36,4.07,entry,false);
 for(const [side,u,end] of [['left',l,Z(2)],['right',r,Z(6)]]){
   const bays=[.19,.5,.81].flatMap(f=>pair(f*end));
   trim(wall(side,u,0,end,h,bays),0,end);
 }
 const a=X(1),b=X(8),end=Z(0);
 for(const [side,u,v] of [['left',a,Z(1)],['right',b,Z(7)]]){
   const holes=[.26,.74].flatMap(f=>[[v+f*(end-v),1,1.05,2,'sash'],[v+f*(end-v),4.32,1.41,2.05,'pair']]);
   cornice(wall(side,u,v,end,h,holes),v,end,h);
 }
 wall('back',Z(2),l,a,h,[[(l+a)/2,.085,1.24,2.32,'entry']]);
 wall('back',Z(6),b,r,h);
 const rear=wall('back',end,a,b,h,[-5.97,-2.93,.18,3.35,6.32].flatMap(u=>
   [[u,.89,1.36,2.03,'sash'],[u,4.4,1.76,2,'pair']]));
 cornice(rear,a,b,h);
 // Stepped tile courses on the intersecting hips leave a recess for the
 // glazed roof lantern and services behind the front ridge.
 const z=13.25;
 for(let j=0;j<34;j++){
   const t=j/34,dy=(ridge-h-.14)/34,y=h+.14+dy*(j+.5);
   const c=[tile,0xb8603c,0xa54e33,0xb35937][j%4];
   const f=-.71+8.9*t,back=z-3.65*t;
   box(0,y,(f+back)/2,r-l+1.38-12.22*t,dy+.004,back-f,c);
   const width=b-a+.9-9.62*t,tail=end+.54-4.41*t,mid=(a+b)/2;
   for(const s of [-1,1])box(mid+s*(width/4+1.41),y,(tail+back)/2,width/2-2.82,dy+.004,tail-back+.09,c);
   box(mid,y,(tail+16.25)/2,5.72,dy+.004,tail-16.25,c);
 }
 box(.25,h+.12,13.3,6.05,.31,7.04,metal);
 box(.25,h+.47,14.54,5.41,.81,2.87,sky);
 for(let i=-5;i<=5;i++)box(.25+i*.52,h+.91,14.54,.072,.095,2.9,ivory);
 for(const x of [-1.4,.19,1.6]){
   box(x,h+.72,11.51,1.06,.97,.92,slate);
   box(x,h+1.26,11.51,1.17,.15,1.08,ivory);audit.vents++;
 }
 for(const x of [-6.03,5.35]){
   box(x,h+1.93,end-1.14,.85,3.92,.91,0x914633);
   box(x,h+3.94,end-1.14,1.01,.18,1.04,limestone);
 }
 Object.assign(audit,{peak:Math.max(h+4.03,ridge),pilasters:4,roofWell:'Lantern'});
}

// The original long dormitory and wider east block meet below the bell tower.
function breckinridge({n,wall,box,face,hip,stair,audit,peak,X,Z}){
 const h=n.evidence?clamp(n.height,11.14,12.06):11.75,rise=peak||3.88;
 const l=X(5),r=X(7),end=Z(1),a=X(3),b=X(9),v=Z(3);
 const entry=.375,cap=0x515355;
 const stack=(x,skip=false)=>[.93,4.63,8.34].flatMap((y,i)=>skip&&!i?[]:[[x,y,1.22,2.18,'sash']]);
 function leaf(side,at,left,right,holes){
   const put=wall(side,at,left,right,h,holes);
   cornice(put,left,right,h);
   for(const [u,y,w,t,type] of holes)if(type==='sash')put(u,y+t+.11,.041,w+.49,.22,.32,limestone);
   return put;
 }
 const holes=[-8.15,-5.49,-3.13,0,3.13,5.49,8.15].flatMap(u=>stack(u,Math.abs(u)<.1));
 const front=leaf('front',0,l,r,[...holes,[0,entry,2.14,3.25,'fan']]);
 // Shallow stone surround with radiating joints and a broken pediment.
 for(const s of [-1,1]){
   for(let j=0;j<8;j++)front(s*1.64,.56+j*.434,.24,1.02,.417,.59,limestone);
   for(let j=0;j<20;j++){
     const t=j/20;
     front(s*(2.27-1.72*t),3.96+.87*t,.36,.132,.165,1.04,ivory);
     front(s*(2.27-1.72*t),4.08+.87*t,.41,.14,.11,1.15,cap);
   }
   front(s*1.66,3.85,.36,1.32,.19,1.04,ivory);
   front(s*1.74,.33,.27,1.13,.38,.76,0xb4a48f);
 }
 front(0,3.96,.43,.19,.62,.29,metal);
 front(0,3.85,.63,.24,.39,.21,bronze);
 box(0,.055,-.48,4.72,.64,1.07,concrete);
 stair(0,-1.01,4.72,entry,false);
 for(const [side,x,z] of [['left',l,v],['right',r,Z(8)]]){
   leaf(side,x,0,z,[.15,.37,.63,.85].flatMap(t=>stack(t*z)));
 }
 wall('back',v,l,a,h);
 wall('back',Z(8),b,r,h);
 // The projecting tower closes the short north return.
 leaf('left',a,v,end,Array.from({length:13},(_,i)=>stack(v+1.66+i*2.91)).flat());
 leaf('right',b,18.31,end,Array.from({length:11},(_,i)=>stack(19.96+i*3)).flat());
 leaf('back',end,a,b,[...[-5.68,-2.93,0,2.93,5.68].flatMap(u=>stack(u,u===0)),[0,.15,1.96,2.61,'entry']]);
 hip(l-.48,r+.48,-.54,v+.43,h+.11,rise,cap);
 hip(a-.46,b+.43,5.24,end+.46,h+.12,rise,cap);
 // Segmental dormer heads rise out of the actual slopes. A return under
 // each cap runs back into the roof to close the cheeks.
 audit.dormers=0;
 function dormer(side,at,u){
   const put=face(side,at),y=h+.57;
   put(u,y+.79,-1.72,1.77,1.69,3.42,ivory);
   glazing((x,h,d,...q)=>put(x,h,d+.28,...q),ivory,glass)(u,y+.06,1.27,1.53,4,5);
   put(u,y-.016,.044,1.94,.12,.38,ivory);
   for(let j=-11;j<=11;j++){
     const t=j/11,yy=.29*(1-t*t);
     put(u+t*.081,y+1.62+yy/2,-1.64,.084,.09+yy,3.66,ivory);
     put(u+t*.081,y+1.72+yy,-1.64,.085,.16,3.91,0x808884);
   }
   audit.dormers++;
 }
 for(const u of [-5.64,0,5.64])dormer('front',.81,u);
 for(const z of [22.6,28.42,34.24,40.06])dormer('right',b-.84,z);
 dormer('back',end-.82,0);
 // North return of the masonry tower, with stone oculus and louvred belfry.
 const x=b-2.38,z=15.47,top=h+4.22;
 // Close all returns of the tower above the adjacent hip.
 const tower=wall('right',x+2.78,z-2.84,z+2.84,top,stack(z));
 for(const s of [-1,1])wall(s<0?'front':'back',z+s*2.84,x-2.78,x+2.78,top);
 wall('left',x-2.78,z-2.84,z+2.84,top);
 roundel(tower,z,h+1.79,.839,limestone);
 for(const s of [-1,1]){
   tower(z+s*1.05,h+1.79,.29,.35,.22,.26,limestone);
   tower(z,h+1.79+s*1.05,.29,.22,.35,.26,limestone);
 }
 for(const [dy,t,w] of [[0,.39,6.11],[.29,.22,6.43],[.57,.47,5.61],[4.16,.32,5.38],[4.47,.3,5.91]])
   box(x,top+dy,z,w,t,w,ivory);
 box(x,top+2.33,z,4.88,3.58,4.88,ivory);
 for(const s of [-1,1])for(let j=0;j<19;j++){
   const y=top+1.01+j*.15,c=j%2?0xa8a79a:0xc8c3b5;
   box(x,y,z+s*2.47,3.11,.139,.18,c);
   box(x+s*2.47,y,z,.18,.139,3.11,c);
 }
 for(let j=0;j<41;j++){
   const w=5.76*(1-j/41)**1.69+.13;
   box(x,top+4.67+j*.102,z,w,.112,w,j%4?0x668a7f:0x799b8c);
 }
 box(x,top+8.95,z,.087,.95,.087,bronze);
 box(x,top+9.34,z,.204,.21,.204,bronze);
 box(-1.53,h+2.41,7.42,1.31,5.2,1.35,0x884433);
 box(-1.53,h+5.06,7.42,1.52,.2,1.54,limestone);
 Object.assign(audit,{peak:top+9.425,towers:1,roofWell:'Cross hip'});
}

// Young has a two-storey projecting entrance on the north end of a much
// larger laboratory block. The mechanical roof sits below the street hips.
function youngHall({n,wall,box,face,column,pediment,stair,inscription,hip,equipment,audit,peak,X,Z}){
 const l=X(3),r=X(11),end=Z(1),a=X(4),f=Z(6),w=Z(3);
 const low=n.evidence?clamp(n.height,7.31,7.96):7.55;
 const ridge=low+(peak||5.79),h=9.02,roof=0x545859,base=.69;
 function bay(u,width=1.68){return [[u,1.05,width,2.62,'sash'],[u,5.31,width,2.44,'sash']];}
 function lab(side,at,left,right,centers,entrance){
   const holes=centers.flatMap(u=>bay(u));
   if(entrance!=null)holes.push([entrance,.095,2.69,2.76,'entry'],[entrance,4.25,2.71,3.26,'triplet']);
   const put=wall(side,at,left,right,h,holes);
   cornice(put,left,right,h);
   put((left+right)/2,4.46,.036,right-left,.152,.26,limestone);
   for(const u of centers){
     put(u,4.48,.081,1.93,1.49,.156,concrete);
     put(u,4.48,.17,1.52,1.18,.057,limestone);
     put(u,7.98,.08,2.01,.33,.27,limestone);
     for(const dx of [-.91,.91])put(u+dx,4.46,.077,.11,6.94,.21,ivory);
   }
   return put;
 }
 const series=(l,r,n)=>Array.from({length:n},(_,i)=>l+(i+.5)*(r-l)/n);
 lab('front',w,l,a,series(l,a,9));
 lab('left',a,f,w,series(f,w,4));
 lab('front',f,a,-8.03,[-10.77]);
 lab('front',Z(10),8.04,r,[10.15]);
 lab('left',l,w,end,[...series(w,69.71,13),...series(74.56,end,3)],Z(2));
 lab('right',r,Z(10),end,[...series(Z(10),72.86,17),...series(77.41,end,2)],Z(12));
 const rearH=low-.12;
 const rear=wall('back',end,l,r,rearH,series(l,r,15).flatMap(u=>[[u,.78,1.52,2.48,'sash'],[u,4.17,1.52,2.31,'sash']]));
 cornice(rear,l,r,rearH);
 const inset=3.47;
 // Four leaves across the middle. The upper transom and the flanking
 // panels are cut into the wall behind the two freestanding columns.
 const front=wall('front',inset,-8.04,8.04,h,[
   ...bay(-4.11,1.82),...bay(4.11,1.82),[0,base,5.26,2.95,'lobby'],[0,5.21,5.25,2.62,'triplet']]);
 for(const s of [-1,1]){
   const side=s===1?'right':'left';
   lab(side,8.04*s,inset,s===1?Z(10):f,[6.37]);
   wall(side,8.04*s,0,inset,h);
   wall(s===1?'left':'right',5.81*s,0,inset,h);
   wall('front',0,s*6.925-1.115,s*6.925+1.115,h);
   column(s*2.82,.76,base,h,.435);
   box(6.925*s,.73,.71,2.42,1.46,1.91,limestone);
   box(6.925*s,1.47,.71,2.52,.14,1.98,ivory);
   box(6.93*s,7.64,-.39,.139,.14,.91,metal);
   box(6.93*s,7.86,-.77,.36,.67,.36,bronze);
   box(6.93*s,7.86,-.82,.28,.48,.37,0xfbe6b3);
   box(6.93*s,8.25,-.77,.51,.14,.51,metal);
   front(s*4.11,4.48,.09,1.97,1.47,.24,limestone);
 }
 for(const u of [-1.955,-.652,.652,1.955]){
   front(u,base+1.21,-.062,1.304,2.42,.16,ivory);
   front(u,base+1.32,.037,1.031,1.96,.075,glass);
   front(u-Math.sign(u)*.46,base+1.055,.13,.059,.41,.11,bronze);
 }
 audit.doors++;
 glazing(front,ivory,glass)(0,base+2.42,5.26,.53,8,1);
 front(0,4.42,.059,5.53,1.48,.23,limestone);
 for(let j=-2;j<=2;j++)front(j*1.07,4.42,.186,1.02,1.22,.067,concrete);
 box(0,.204,1.55,16.28,.975,4.03,limestone);
 stair(0,-.475,12.06,base,true);
 for(const s of [-1,1]){
   box(s*7.11,.22,-1.58,2.06,2.39,2.31,concrete);
   box(s*7.11,1.43,-1.58,2.22,.19,2.51,limestone);
   box(s*7.11,1.59,-1.58,1.84,.23,1.95,0x5a6b43);
 }
 box(0,h+.69,6.15,16.87,1.42,13.21,ivory);
 box(0,h+1.45,6.11,17.32,.22,13.52,limestone);
 box(0,h+.18,3.87,17.02,.16,8.96,limestone);
 inscription('YOUNG HALL',h+.81,-.473,.079);
 pediment(0,-.64,h+1.64,17.59,4.05,13.54);
 roundel(face('front',-.65),0,h+3.09,.72);
 // The air-handling equipment, skylights and raised parapets sit on the
 // low membrane enclosed by the two high arms of the L-shaped ridge.
 hip(a-.42,r+.46,8.45,37.96,h+.1,ridge-h,roof);
 hip(l-.42,-.25,w-.39,39.41,h+.08,ridge-h-.24,roof);
 hip(-3.05,r+.46,26.21,end+.39,h+.08,ridge-h+.19,roof);
 box(-3.1,(low+h)/2,60.96,.35,h-low+.25,49.62,slate);
 box((l-2.11)/2,low-.09,(end+37.9)/2,-2.11-l,.31,end-37.9,0xe4e2da);
 box((l-2.11)/2,(low+h)/2,39.03,-2.11-l,h-low+.11,.39,slate);
 box(l+.12,(h+low)/2,(end+38)/2,.48,h-low+.23,end-38,slate);
 box(4.53,(h+low)/2,end-.15,15.17,h-low+.12,.37,slate);
 // Coping and expansion joints along the service wing.
 box(l+.11,h+.07,(end+38)/2,.65,.18,end-38,ivory);
 for(let j=0;j<8;j++)box(-42.56+j*5.21,low+.079,62.59,.093,.047,45.01,0xc0bdb7);
 box((l+r)/2,low+.15,end-.2,r-l,.26,.35,limestone);
 for(let j=0;j<18;j++)box(-8.31-j*1.87,low+.25,40.32,1.73,.19,2.52,0x5e7078);
 for(let i=0;i<6;i++)for(let j=0;j<4;j++){
   const u=-28.33+1.46*i,v=49.02+1.47*j;
   box(u,low+.37,v,1.49,.62,1.49,slate);
   box(u,low+.77,v,1.31,.21,1.31,0xadc4cd);
 }
 for(const u of [-36.44,-31.5,-26.56,-21.62,-16.68])for(const v of [64,71])equipment(u,v,low+.08,3.91,4.55);
 for(const [u,v,d] of [[-38.9,66,16.9],[-12.89,68,20.3],[-28.87,76,4.09]]){
   box(u,low+1.52,v,2.28,2.92,d,0xa19f95);
   box(u,low+3.06,v,2.43,.2,d+.17,ivory);
 }
 for(const v of [60.68,74.22])box(-25.61,low+1.25,v,25.4,1.7,1.59,slate);
 box(3.65,12.34,14.63,2.78,3.61,1.54,0x964d38);
 box(3.65,14.21,14.63,3.04,.2,1.79,limestone);
 Object.assign(audit,{peak:h+5.79,roofWell:'Lab court',oculus:true});
}
