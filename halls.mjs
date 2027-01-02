import {glazing} from './facade.mjs';

const ivory=0xf2ebdc,stone=0xd9c9b0,glass=0x425761,iron=0x403a33;
const row=(a,b,n)=>Array.from({length:n},(_,i)=>a+(i+.5)*(b-a)/n);

// x runs to the viewer's right. Positive z runs away from the entrance.
export function buildHall(kit){
 const {n,plan,wall,audit,world,peak}=kit;
 const key=n.profile.key,pearl=key==='pearl',north=key==='northside';
 const h=n.height,rise=peak||(pearl?4:north?4.25:3.05);
 const roof=pearl?0x606465:north?0x9d8268:0x3e4048;
 const X=i=>plan[i][0],Z=i=>plan[i][1];
 const entry=X(pearl?15:north?13:6);
 Object.assign(audit,{entrance:world(entry,0),entryOffset:entry,dormers:0,
   towers:0,peak:h+rise,mainPeak:h+rise});
 function downpipe(put,x){
   put(x,h/2,.15,.105,h,.15,ivory);
   for(const y of [.54,h*.51,h-.49])put(x,y,.159,.14,.079,.19,stone);
   put(x,h-.28,.27,.152,.29,.34,ivory);
 }
 // Infer the secondary elevations. Northside's polygon winds the other way.
 function returns(indices){
   for(const i of indices){
     const j=i+1,dx=X(j)-X(i),dz=Z(j)-Z(i);
     const across=Math.abs(dx)>Math.abs(dz);
     const lo=across?Math.min(X(i),X(j)):Math.min(Z(i),Z(j));
     const hi=lo+Math.abs(across?dx:dz);
     const at=across?(Z(i)+Z(j))/2:(X(i)+X(j))/2;
     const side=across?((dx>0)!==north?'front':'back'):((dz>0)!==north?'right':'left');
     const count=hi-lo<2.55?0:Math.max(1,Math.round((hi-lo)/(north?4.15:3.36)));
     const holes=[],floors=north?3:2;
     for(const x of row(lo,hi,count)){
       for(let f=0;f<floors;f++)holes.push([x,h*(f+.21)/floors,north?1.86:1.14,h*.5/floors,north?'pair':'sash']);
     }
     const put=wall(side,at,lo,hi,h,holes);
     if(hi-lo>5)downpipe(put,hi-.31);
     put((hi+lo)/2,.23,.04,hi-lo,.46,.31,stone);
     if(north)put((hi+lo)/2,h*.686,.04,hi-lo,.155,.25,stone);
   }
 }
 function gable(put,x,y,w,r,depth,out=0){
   audit.gables++;
   const steps=Math.ceil(r/.07),dy=r/steps;
   put(x,y,out,w+.32,.22,.62,ivory);
   for(let i=0;i<steps;i++){
     const half=w*(1-i/steps)/2,Y=y+.09+(i+.5)*dy;
     put(x,Y,out-depth/2,2*half,dy+.003,depth,ivory);
     for(const s of [-1,1]){
       put(x+s*half,Y,out-depth/2+.14,.32,dy+.005,depth+.48,roof);
       put(x+s*(half-.1),Y,out+.31,.29,dy+.006,.22,ivory);
     }
   }
 }
 // The front sill intersects the host plane. The two cheeks extend up
 // the slope until they disappear into the roof at the ridge of the cap.
 function dormer(put,x,run,curved=false){
   const slope=rise/run,out=-.93,w=curved?1.87:1.38,t=curved?1.67:1.18;
   const seat=h+(Math.abs(out)+.45)*slope,base=seat-.18;
   const depth=(t+.42)/slope;
   audit.dormers++;
   put(x,base+.12,out-depth/2,w,.24,depth,ivory);
   for(const s of [-1,1])put(x+s*(w/2-.085),base+t/2,out-depth/2,.17,t,depth,ivory);
   glazing((u,y,d,...args)=>put(u,y,d+out,...args),ivory,glass)(x,base+.2,w-.33,t-.2,3,4);
   put(x,base+t,out,w,.13,.25,ivory);
   for(let i=0;i<10;i++){
     const f=i/10,b=(curved?Math.sqrt(1-f*f):1-f)*w;
     const skin=(t+.52*f-.16)/slope;
     put(x,base+t+i*.052,out-depth/2,b,.054,depth,ivory);
     for(const s of [-1,1])put(x+s*b/2,base+t+i*.052,out-skin/2+.06,.21,.056,skin+.21,roof);
   }
   // A curved top is still wide open here, so a flat crown closes it.
   if(curved)put(x,base+t+.512,out-((t+.36)/slope)/2+.06,.44*w+.21,.07,(t+.36)/slope+.21,roof);
 }
 function portal(put,x,width,spring){
   const r=width/2;
   audit.arches++;audit.doors++;
   for(const s of [-1,1]){
     put(x+s*(r+.155),spring/2,.053,.32,spring,.41,stone);
     put(x+s*(r+.54),1.62,.23,.138,.79,.178,iron);
     put(x+s*(r+.54),1.62,.318,.102,.57,.048,ivory);
   }
   put(x,spring/2,-.17,width,spring,.105,glass);
   for(const dx of [-r,-1.03,0,1.03,r]){
     const high=Math.sqrt(Math.max(0,r*r-dx*dx));
     put(x+dx,(spring+high)/2,-.018,.135,spring+high,.17,ivory);
   }
   for(const y of [.18,2.39,spring])put(x,y,-.02,width,.19,.17,ivory);
   for(const s of [-1,1])put(x+s*.16,1.13,.083,.05,.43,.13,stone);
   for(let i=0;i<32;i++){
     const dy=r/32,t=(i+.5)*dy,half=Math.sqrt(r*r-t*t);
     put(x,spring+t,-.172,2*half,dy+.005,.1,glass);
     for(const s of [-1,1]){
       put(x+s*(r+half)/2,spring+t,-.095,r-half,dy+.005,.2,pearl?stone:0xa95939);
       put(x+s*half,spring+t,.021,.21,dy+.006,.34,stone);
     }
   }
   put(x,spring+r,.086,.42,.32,.36,ivory);
 }
 const tools={...kit,h,rise,roof,X,Z,entry,downpipe,returns,gable,dormer,portal};
 if(pearl)pearlHall(tools);
 else if(north)northsideHall(tools);
 else binghamHall(tools);
}

// The path node is well left of the long wall's midpoint. Preserve that
// offset when setting the window rhythm under the four-column portico.
function binghamHall({n,world,X,Z,entry:x,box,wall,face,column,stair,returns,downpipe,gable,dormer,h,rise,roof,audit}){
 const l=X(3),r=X(7),end=Z(0),step=X(5),inset=Z(3);
 const porch=9.7,depth=3.3;
 function bays(side,z,a,b,centers,door){
   const holes=[];
   for(const u of centers)for(const y of [.8,h*.596])holes.push([u,y,1.04,1.87,'sash']);
   if(door!==undefined)holes.push([door,.105,1.71,2.42,'display']);
   if(side==='front'&&z===0)for(const s of [-1,1])holes.push([x+s*.78,h*.596,1.05,1.87,'sash']);
   const put=wall(side,z,a,b,h,holes);
   if(door!==undefined){
     audit.doors++;
     put(door,1.31,-.082,1.74,2.43,.15,ivory);
     for(const s of [-1,1]){
       put(door+s*.945,1.35,.072,.215,2.66,.32,ivory);
       for(const y of [.74,1.86])put(door+s*.427,y,.003,.63,.84,.071,stone);
       put(door+s*.091,1.15,.075,.049,.28,.11,iron);
       put(door+s*1.22,1.97,.133,.14,.47,.235,iron);
       put(door+s*1.22,1.98,.245,.1,.28,.05,stone);
     }
     gable(put,door,2.57,2.22,.37,.47,.23);
   }
   for(const u of [a+.21,b-.21])downpipe(put,u);
   return put;
 }
 bays('front',inset,l,step,row(l,step,5));
 const front=bays('front',0,step,r,[x-4.6,x-2.39,x+2.39,x+4.6,...row(x+6.34,r,5)],x);
 const back=bays('back',end,l,r,[...row(l,x-1.62,6),...row(x+1.62,r,6)],x);
 returns([4,7]);
 bays('left',l,inset,end,[3.95,6.88,12.84],Z(2));
 box(x,-.19,-depth/2,porch+.28,.61,depth+.26,stone);
 for(const dx of [-4.28,-2.02,2.02,4.28])column(x+dx,-depth+.39,.11,h-.78,.354);
 box(x,h-.53,-depth/2,porch,.56,depth+.09,ivory);
 box(x,h-.25,-depth/2,porch+.21,.17,depth+.17,stone);
 gable(front,x,h-.16,porch+.45,2.18,9.29,depth+.19);
 stair(x,-depth-.12,porch+.24,.115,false);
 n.extraFootprint=[[x-4.87,0],[x-4.87,-depth],[x+4.87,-depth],[x+4.87,0]].map(p=>world(...p));
 // Shrinking sections retain the jog at the left eave until the planes merge.
 for(let i=0;i<42;i++){
   const d=(end/2+.45)*i/42,lo=l-.45+d,hi=r+.45-d,front=-.45+d,rear=end+.45-d;
   const split=step-.45+d,y=h+(i+.5)*rise/42;
   box((hi+split)/2,y,(front+rear)/2,hi-split,rise/42+.003,rear-front,roof);
   const f=front+inset*(1-i/42);
   box((lo+split)/2,y,(f+rear)/2,split-lo,rise/42+.003,rear-f,roof);
 }
 for(const u of row(l+3.67,step-.83,3))dormer(face('front',inset),u,end/2+.45-inset);
 for(const u of row(x+5.87,r-4.02,3))dormer(front,u,end/2+.45);
 audit.frontDormers=audit.dormers;
 for(const u of row(l+4.18,r-4.18,6))dormer(back,u,end/2+.45);
 for(const [side,at] of [['left',l],['right',r]])dormer(face(side,at),end/2,end/2+.45);
}

// Three-storey wings meet at a taller stair tower. The pale upper
// cladding stops at the paired gables and follows the actual reveals.
function northsideHall({X,Z,entry,box,wall,face,hip,stair,returns,downpipe,gable,portal,h,rise,roof,audit}){
 const l=X(0),r=X(10),f=Z(0),b=Z(10),a=X(14),c=X(12),floor=h/3;
 function range(z,left,right,axis,outer){
   const bays=[[axis-4.14,1.16],[axis,3.17],[axis+4.14,1.16],...outer];
   bays.sort((a,b)=>a[0]-b[0]);
   const holes=[];
   for(const [x,w] of bays)for(let j=0;j<3;j++){
     holes.push([x,floor*(j+.19),w,floor*.521,w>3?'triplet':w>1.6?'pair':'sash']);
   }
   const put=wall('front',z,left,right,h,holes);
   const trim=floor*2.065;
   put((left+right)/2,.22,.01,right-left,.44,.3,stone);
   put((left+right)/2,trim,.051,right-left,.2,.22,stone);
   for(const [lo,hi] of [[left,axis-6.74],[axis+6.74,right]]){
     let next=lo;
     const bottom=2.19*floor,top=bottom+.521*floor;
     for(const [x,w] of bays.filter(([x])=>x>lo&&x<hi)){
       const width=x-w/2-next;
       if(width>0)put(next+width/2,(top+bottom)/2,.024,width,top-bottom,.09,ivory);
       next=x+w/2;
     }
     put((hi+next)/2,(top+bottom)/2,.024,hi-next,top-bottom,.09,ivory);
     put((hi+lo)/2,(trim+bottom)/2,.024,hi-lo,bottom-trim,.09,ivory);
     put((hi+lo)/2,(h+top)/2,.024,hi-lo,h-top,.09,ivory);
   }
   for(const u of [axis-6.74,axis+6.74,left+.22,right-.22])downpipe(put,u);
   for(let j=1;j<3;j++){
     put(axis,floor*(j-.05),.075,3.29,floor*.47,.155,ivory);
     for(const dx of [-.54,.54])put(axis+dx,floor*(j-.05),.18,.069,floor*.47,.087,stone);
   }
   gable(put,axis,h,13.75,rise-.21,11.49,.39);
   for(let i=-9;i<=9;i++){
     const w=.16*(10-Math.abs(i));
     put(axis,h+1.64+i*.081,.49,w,.086,.18,stone);
     if(w>.44)put(axis,h+1.64+i*.081,.61,w-.43,.087,.08,0x726a60);
   }
 }
 range(f,l,a,-21.67,[[-35.74,1.13],[-32.1,1.94],[-29.52,1.95],[-13.14,1.95],[-9.38,1.95],[-5.6,1.95]]);
 range(b,c,r,21.95,[[5.83,1.95],[10.1,1.95],[14.09,1.95],[30.54,1.95],[35.12,1.95],[40.21,1.15]]);
 const crown=h+rise-.74,top=crown+1.95,mid=(a+c)/2;
 const put=wall('front',0,a,c,crown,[[entry,.08,3.61,4.475,'display'],
   [mid,6.97,2.97,2.67,'display'],[mid,10.04,2.97,3.87,'display']]);
 portal(put,entry,3.61,2.75);
 for(const [y,len] of [[6.97,2.67],[10.04,3.87]]){
   glazing(put,stone,glass)(mid,y,2.97,len,3,Math.round(len/1.04));
   put(mid,y-.064,.085,3.26,.134,.36,stone);
   put(mid,y+len+.044,.07,3.26,.104,.32,stone);
 }
 for(const u of row(mid-1.48,mid+1.48,17))put(u,7.59,.105,.034,1.16,.061,iron);
 put(mid,8.17,.107,3.1,.073,.082,stone);
 audit.stairLights=2;
 wall('left',a,f,0,h);
 wall('right',c,0,b,h);
 for(const [side,x] of [['left',a],['right',c]]){
   face(side,x)(3.13,(crown+h)/2,0,6.26,crown-h,.32,0x9e5238);
 }
 box(mid,(crown+h)/2,6.13,c-a,crown-h,.34,0xa55139);
 box(mid,crown-.15,3.13,c-a+.52,.52,6.93,ivory);
 hip(a-.55,c+.55,-.52,6.76,crown,top-crown,0x635b56);
 audit.towers=1;audit.towerPeak=audit.peak=top;
 stair(entry,0,4.9,.105,false);
 // Keep the notch between the two rear wings open.
 returns([0,1,2,4,5,6,8]);
 for(const [lo,hi,z] of [[X(3),X(4),Z(3)],[X(7),X(8),Z(7)]]){
   const holes=[];
   for(const u of row(lo,hi,10))for(let j=0;j<3;j++)holes.push([u,(j+.19)*floor,1.94,.52*floor,'pair']);
   const back=wall('back',z,lo,hi,h,holes);
   gable(back,(lo+hi)/2,h,13.31,rise-.26,11.53,.32);
 }
 const end=wall('right',r,b,Z(9),h,[[Z(9)-1.48,.11,2.31,2.49,'entry'],
   ...[0,1,2].flatMap(j=>[3.4,7.34,10.67].map(u=>[u,(j+.19)*floor,1.81,.52*floor,'pair']))]);
 downpipe(end,b+.32);
 hip(l-.45,a+.35,f-.45,Z(3)+.45,h,rise,roof);
 hip(X(3)-.45,-4.15,Z(1)-.43,Z(3)+.46,h+.014,rise*.55,roof);
 hip(c-.39,r+.45,b-.45,Z(8)+.45,h+.019,rise-.019,roof);
 hip(X(7)-.45,18.89,Z(5)-.45,Z(8)+.45,h+.04,rise*.38,roof);
 hip(a-8.03,c+8.53,-.25,Z(5)+.39,h+.031,rise*.79,roof);
}

// Pearl has two full-height window rows below the dormers. The lantern
// over the entry rises above the hips of both residential wings.
function pearlHall({n,grade,world,X,Z,entry:x,box,face,wall,hip,column,inscription,stair,returns,downpipe,gable,dormer,portal,h,rise,roof,audit}){
 const half=2.82,front=-2.85,back=2.72,neck=h+2.18,cap=neck+2.48;
 const shaft=wall('front',front,x-half,x+half,neck,[
   [x,.08,3.55,4.255,'display'],[x,5.19,1.86,1.86,'display']]);
 for(const s of [-1,1]){
   const side=s<0?'left':'right';
   wall(side,x+s*half,front,back,neck);
   shaft(x+s*(half-.046),neck/2,.06,.115,neck,.15,ivory);
   shaft(x+s*(half+1.775)/2,1.98,.022,half-1.775,3.96,.18,stone);
   face(side,x+s*half)(front/2,1.98,.025,-front,3.96,.18,stone);
 }
 wall('back',back,x-half,x+half,neck);
 portal(shaft,x,3.55,2.56);
 // Stepped limestone ring, recessed round light, muntins and four keys.
 const r=.93,cy=6.12;
 for(let j=-16;j<=16;j++){
   const dy=r*j/16.5,w=Math.sqrt(r*r-dy*dy);
   shaft(x,cy+dy,-.134,2*w,.059,.074,glass);
   for(const s of [-1,1]){
     if(j)shaft(x+s*(r+w)/2,cy+dy,-.065,r-w,.059,.14,0xa9593e);
     shaft(x+s*w,cy+dy,.05,.129,.061,.19,stone);
   }
 }
 for(let i=-1;i<=1;i++){
   const d=i*.47,w=Math.sqrt(r*r-d*d);
   shaft(x+d,cy,-.049,.045,2*w,.088,ivory);
   shaft(x,cy+d,-.049,2*w,.045,.089,ivory);
 }
 for(const s of [-1,1]){
   shaft(x+s*1.072,cy,.044,.33,.28,.23,stone);
   shaft(x,cy+s*1.026,.054,.28,.37,.24,stone);
 }
 shaft(x,neck-1.77,.073,4.21,1.03,.22,stone);
 inscription('PEARL HALL',neck-1.77,front-.208,.061,x,0x83582f);
 for(const [side,at,mid] of [['front',front,x],['back',back,x],['left',x-half,0],['right',x+half,0]]){
   const put=face(side,at);
   glazing(put,ivory,0x809397)(mid,neck,5.58,cap-neck,5,1);
   for(let i=0;i<=5;i++)put(mid+(i-2.5)*1.115,(neck+cap)/2,.046,.115,cap-neck,.22,ivory);
 }
 for(const [y,w] of [[neck,6.07],[cap-.11,6.29],[cap+.09,6.55]])box(x,y,-.065,w,.24,w,ivory);
 hip(x-3.28,x+3.28,-3.345,3.215,cap+.19,1.58,roof);
 Object.assign(audit,{oculus:true,towers:1,peak:cap+1.77,towerPeak:cap+1.77});
 n.extraFootprint=[[x-half,0],[x-half,front],[x+half,front],[x+half,0]].map(p=>world(...p));
 stair(x,front,4.68,.106,false);
 for(const [a,b] of [[X(14),x-half],[x+half,X(16)]]){
   const width=b-a,mid=(b+a)/2;
   const put=wall('front',0,a,b,h,row(a,b,5).flatMap(u=>[[u,.74,1.13,2.32,'sash'],[u,h-2.98,1.13,2.35,'sash']]));
   box(mid,-.265,-1.33,width,.74,2.69,stone);
   for(const u of row(a,b,3))column(u,-2.27,.096,3.19,.239);
   box(mid,3.28,-1.32,width,.28,2.97,ivory);
   for(let i=0;i<14;i++)box(mid,3.446+i*.073,-2.71+.204*i,width,.093,.254,roof);
   for(const u of row(a+.22,b-.22,2))dormer(put,u,8.53,true);
 }
 // Glazed end bays flank the porches. The outermost bay has a door
 // below a small square light, mirrored on the opposite wing.
 function wing(l,r,z,s){
   const mid=(l+r)/2,end=mid+s*4.69,large=mid-s*3.36;
   const put=wall('front',z,l,r,h,[[end,.21,1.27,2.54,'entry'],[end,h-2.33,1.25,1.49,'sash'],
     ...[.55,h-3.48].flatMap(y=>[[mid,y,2.67,2.81,'wide'],[large,y,3.6,2.81,'wide']])]);
   for(const [u,w] of [[large,3.61],[mid,2.68]]){
     put(u,h/2-.04,.02,w,h-6.84,.176,ivory);
     for(const d of [-1,1])put(u+d*w/2,h/2,.092,.15,h-.27,.27,ivory);
   }
   put(mid,h/2,.02,r-l,.135,.26,stone);
   downpipe(put,l+.21);downpipe(put,r-.21);
   gable(put,mid,h,r-l+.38,rise-.19,8.34,.32);
   for(let i=-9;i<=9;i++)put(mid,h+1.49+i*.072,.485,1.26*Math.sqrt(1-(i/9.6)**2),.076,.12,glass);
   put(mid,h+1.49,.56,1.18,.055,.051,ivory);
   put(mid,h+1.49,.56,.055,1.18,.051,ivory);
   // The west wing sits well above the path. Keep a level landing
   // outside the door and size the flight to the local grade.
   const run=.335,landing=1.19;
   let steps=1,drop;
   for(let i=0;i<5;i++){
     drop=Math.max(.1,.21-grade(end,z-landing-steps*run)-.085);
     steps=Math.ceil(drop/.162);
   }
   const riser=drop/steps;
   const flight=(offset,d,high)=>{
     const low=Math.min(high-.15,grade(end,z-offset)-.18);
     put(end,(high+low)/2,offset,2.46,high-low,d+.007,stone);
     put(end,high-.048,offset,2.53,.102,d+.065,ivory);
   };
   flight(landing/2,landing,.21);
   for(let i=0;i<steps;i++)flight(landing+(i+.5)*run,run,.21-(i+1)*riser);
   if(steps>3)for(const dx of [-1.13,1.13]){
     for(let i=0;i<=steps;i++){
       const offset=landing+i*run,y=.21-i*riser;
       if(i%3===0||i===steps)put(end+dx,y+.435,offset,.055,.91,.055,iron);
       if(i<steps)for(let j=0;j<7;j++)put(end+dx,y+.9-j*riser/7,offset+j*run/7,.063,.069,.071,iron);
     }
     put(end+dx,1.11,landing/2,.063,.073,landing,iron);
     put(end+dx,.66,.09,.058,.91,.058,iron);
   }
   audit[s===-1?'westSteps':'eastSteps']=steps;
 }
 wing(X(10),X(11),Z(10),-1);
 wing(X(17),X(18),Z(17),1);
 returns([0,1,2,3,5,6,7,8,9,11,12,13,16,18]);
 const rear=wall('back',Z(4),X(5),X(4),h,[[x,.11,2.24,2.54,'entry'],
   ...row(X(5),X(4),11).flatMap(u=>[.86,h-2.94].filter(y=>y>3||Math.abs(u-x)>2).map(y=>[u,y,1.13,2.1,'sash']))]);
 for(const u of [-9.3,-5.65,5.43,9.08])dormer(rear,u,8.53,true);
 hip(X(10)-.45,X(11)+.45,Z(10)-.45,Z(9)+.45,h,rise,roof);
 hip(X(10)-.44,X(8)+.45,Z(7)-.45,Z(9)+.45,h+.013,rise-.013,roof);
 hip(X(17)-.45,X(18)+.45,Z(17)-.45,Z(0)+.45,h,rise,roof);
 hip(X(1)-.45,X(0)+.45,Z(2)-.45,Z(0)+.45,h+.017,rise-.017,roof);
 hip(X(10)-.45,X(18)+.45,-.45,Z(4)+.45,h+.024,rise-.024,roof);
 hip(X(11)-.45,X(13)+.45,Z(13)-.45,5,h+.031,rise*.57,roof);
 hip(X(5)-.45,X(7)+.45,Z(4)-1,Z(7)+.45,h+.025,rise*.57,roof);
 // Small cross-hip where the rear roof meets the courtyard.
 hip(-4.43,4.43,8.77,Z(4)+.47,h+.02,rise*.55,roof);
 // Group the curved dormers on either side of the cross gables.
 for(const [side,at,run,bays,gables] of [
   ['left',X(10),7.21,[-4.35,-.63,20.51],[12.9,31.42]],
   ['right',X(18),7.73,[6.69,24.72,28.62],[15.51,38.91]]
 ]){
   const put=face(side,at);
   for(const u of bays)dormer(put,u,run,true);
   for(const u of gables)gable(put,u,h,7.61,2.13,run*.79,.27);
 }
}
