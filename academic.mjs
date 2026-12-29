import {cutWall,glazing} from './facade.mjs';

// A path node divides both front elevations. Read the two adjacent segments as
// one face. The western library wing is longer than either portico segment.
const entrances={
 olin:{point:[-36.91,19.67],width:44.73,normal:[1,0]},
 crounse:{point:[51.95,60.79],width:15.1,normal:[0,-1]}
};
export function academicFront(p,key){
 const rule=entrances[key];
 if(!rule)return null;
 const [x,z]=rule.point,i=p.findIndex(([u,v])=>Math.hypot(x-u,z-v)<.45);
 if(i<1||i>=p.length-1)throw Error(key+' entrance junction moved. Review the approach.');
 const a=p[i-1],c=p[i+1],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);
 const ux=dx/len,uz=dz/len;
 let nx=-uz,nz=ux;
 if(nx*rule.normal[0]+nz*rule.normal[1]<0){nx=-nx;nz=-nz;}
 if(Math.abs(len-rule.width)>.55||Math.abs((x-a[0])*nx+(z-a[1])*nz)>.28)throw Error(key+' front geometry changed');
 return {a,i,end:i+1,ux,uz,nx,nz,len,x:(a[0]+c[0])/2,z:(a[1]+c[1])/2};
}

const ivory=0xeee9db,limestone=0xdacbb3,concrete=0xc2ae94,metal=0x4a4440,
 glass=0x445c6c,sky=0x65808e,slate=0x64676b,bronze=0x70512f;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const letters={
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],D:[30,17,17,17,17,17,30],
 E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[15,16,16,23,17,17,14],H:[17,17,17,31,17,17,17],
 I:[31,4,4,4,4,4,31],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],N:[17,25,25,21,19,19,17],
 O:[14,17,17,17,17,17,14],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],
 U:[17,17,17,17,17,17,14],W:[17,17,17,21,21,21,10],Y:[17,17,10,4,4,4,4],'.':[0,0,0,0,0,0,4]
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
 const colors=olin?[0xb97756,0xad674e,0xa86750,0xa05d46,0xb36b4e]:[0x925239,0x98533c,0xa45c46,0x95513d,0x8c4839];
 let seed=Number(n.id);
 const brick=()=>{audit.brickVoxels++;return colors[((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>11)%colors.length];};
 const box=(u,y,v,w,h,d,c)=>{
   const [px,pz]=world(u,v);
   if(Math.min(w,h,d)<=0)throw Error('Invalid academic solid at '+[u,y,v,w,h,d]);
   b.box(px,y,pz,w,h,d,c,angle);
 };
 const face=(side,at)=>(u,y,out,w,h,d,c)=>{
   if(side==='front'||side==='back')box(u,y,at+(side==='front'?-out:out),w,h,d,c);
   else box(at+(side==='left'?-out:out),y,u,d,h,w,c);
 };
 function inscription(label,y,v,q){
   for(let i=0;i<label.length;i++)letters[label[i]]?.forEach((bits,row)=>{
     for(let col=0;col<5;col++)if(bits&(16>>col))box((6*i+col+1-3*label.length)*q,y+(3-row)*q,v,q*1.01,q*1.01,.041,bronze);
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
 function wall(side,at,l,r,top,holes=[],modern=false){
   const put=face(side,at),mid=(l+r)/2,width=r-l;
   const spans=cutWall(put,l,r,0,top,holes,brick,0x865941);
   for(const o of spans){
     if(o.l<l||o.r>r||o.t>top||o.y<0||spans.some(t=>o!==t&&o.l<t.r-.001&&o.r>t.l+.001&&o.y<t.t-.001&&o.t>t.y+.001))throw Error('Check openings on '+side+' at '+[at,o.x]);
     const {x:u,y,w,h,kind}=o;
     audit.windowOpenings++;
     if(kind==='arch'||kind==='portal'){arch(put,u,y,w,h,kind==='portal');continue;}
     if(kind==='entry'){door(put,u,y,w,h);continue;}
     if(kind==='display'||kind==='lobby')continue;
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
 if(olin){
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
