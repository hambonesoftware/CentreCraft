// Metres, east +X and south +Z. Preserve upstream IDs across map rebuilds.
import { buildAthletics } from './sports.mjs';

// OSM way, visit key, public label, facade family, outward bearing from south, storeys.
// A blank label groups related houses under a shared stop without guessing tenants.
export const inventory = [
  ["224614950", "baird", "Kitty Baird Center", "club", 0, 1],
  ["843197289", "baseball", "Fishman Park · baseball offices", "shed", 90, 1],
  ["843198107", "natatorium", "Boles Natatorium footprint", "pool", 0, 1],
  ["843198116", "jones", "Jones Visual Arts Center", "arts", 90, 1],
  ["843198117", "post", "Centre Post Office & Document Service", "service", 180, 1],
  ["843198129", "seabury", "Seabury Family Tennis Center", "shed", 0, 1],
  ["843198950", "higgins", "Higgins Hall", "hall", 0, 3],
  ["843198951", "wiseman", "Wiseman Hall", "twin", 0, 2],
  ["843198952", "boles", "Boles Hall", "twin", 180, 2],
  ["843207373", "combs", "Combs Center", "mill", 90, 3],
  ["843207374", "", "", "cottage", 0, 1],
  ["843207375", "", "", "house", 0, 2],
  ["843207376", "facilities", "Facilities Management", "shed", 90, 1],
  ["862174543", "cheek-emeritus", "Cheek Emeritus House", "house", 90, 2],
  ["862174544", "chenault", "Chenault Alumni House", "house", 90, 2],
  ["862174545", "horky", "Horky House", "house", 90, 2],
  ["862174554", "dabney", "S. Gordon Dabney Center", "club", 90, 1],
  ["843198945", "", "", "house", 0, 2],
  ["843198946", "", "", "house", 0, 2],
  ["843200831", "fifth", "North Fifth Street Apartments", "hall", -90, 2],
  ["1156616547", "", "", "house", 180, 2],
  ["1156616527", "", "", "cottage", 90, 2],
  ["1156616520", "", "", "cottage", -90, 1],
  ["1156616521", "", "", "house", -90, 2],
  ["1156616522", "", "", "cottage", -90, 2],
  ["1156616523", "", "", "house", -90, 2],
  ["1156616524", "", "", "cottage", -90, 2],
  ["1156616525", "", "", "house", -90, 1],
  ["1156616528", "", "", "cottage", 90, 2],
  ["1156616529", "", "", "house", 90, 2],
  ["1156602066", "", "", "house", 90, 2],
  ["1156602067", "", "", "house", 90, 2],
  ["1156602068", "", "", "house", 90, 2],
  ["1156617071", "", "", "greek", 180, 2],
  ["1156617072", "", "", "greek", 180, 2],
  ["1156617073", "", "", "greek", 180, 2],
  ["1156617074", "", "", "greek", 180, 2],
  ["1156617075", "", "", "greek", 180, 2],
  ["1156617076", "", "", "greek", 180, 2],
  ["1156617077", "", "", "greek", 0, 2],
  ["1156617078", "", "", "greek", 0, 2],
  ["1156617079", "", "", "greek", 0, 2],
  ["1156617080", "", "", "greek", 0, 2],
  ["1156617081", "", "", "greek", 0, 2],
  ["1156617082", "", "", "commons", 180, 2],
  ["1156617083", "", "", "commons", 90, 2],
  ["1156617084", "", "", "commons", -90, 2],
  ["1156617085", "", "", "commons", 0, 2],
];

const pi=Math.PI, trim=0xeee6d3, stone=0xc6bba4, slate=0x4e565e, sash=0x34434a;
const brick=[0x944e3c,0xa65942,0x995642,0xae6149,0x915041];
const panes=[0x3e5660,0x526c77,0x445c62,0x304953,0x8c8268];
const sage=0x86a29a;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function buildCampus({data,ground,b,evidence,frame,inside,photoFront,residenceOutline,dist,catalog,only}){
 const sites=[],structures=[],obstacles=[],skipIds=new Set(),built=[];
 const features=new Map(data.features.filter(f=>f.kind==='building').map(f=>[String(f.id),f]));
 function place(x,z,a=0,y=ground.y(x,z),owner){
   const c=Math.cos(a),s=Math.sin(a);
   const pos=(u,v)=>[x+c*u+s*v,z-s*u+c*v];
   const box=(u,h,v,w,t,d,color,rot=0)=>{
     if(only&&only!==owner)return;
     const [px,pz]=pos(u,v);
     b.box(px,y+h,pz,w,t,d,color,a+rot);
   };
   const rect=(u,v,w,d)=>[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([i,j])=>pos(u+i*w/2,v+j*d/2));
   const line=(pts,width=.13,offset=.2,color=trim)=>ground.ribbon(pts.map(p=>pos(...p)),width,offset,color);
   const floor=(u,v,w,d,color,offset=.11)=>ground.surface(rect(u,v,w,d),offset,color);
   return {pos,box,line,floor,rect,y,a};
 }
 function stop(key,name,x,z,range,angle,lift,height,walk,source='Mapped footprint · estimated exterior',url){
   const [wx,wz]=walk;
   sites.push({extra:true,key,name,x,z,range,angle,lift,height,baseY:ground.y(x,z),
     walk:{x:wx,z:wz,yaw:Math.atan2(wx-x,wz-z)},source,url});
 }
 for(const [id,key,name,type,defaultHeading,defaultFloors] of inventory){
   if(only&&id!==only)continue;
   const recipe=catalog?.get(id)?.recipe||{};
   const heading=recipe.heading??defaultHeading,floors=recipe.floors??defaultFloors;
   const feature=features.get(id);
   if(!feature)continue;
   const p=residenceOutline(feature.points),r=frame(p),base=ground.foundation(p);
   const front=photoFront(p,{bearing:-heading});
   if(!front)continue;
   skipIds.add(id);obstacles.push(p);
   ground.skirt(p,base);
   const roof=evidence?.buildings?.[id];
   const industrial=['pool','shed','arts','service'].includes(type);
   const twin=type==='twin',commons=type==='commons',greek=type==='greek',mill=type==='mill';
   const gable=industrial||mill||greek||commons;
   const yref=base+(ground.data?.referenceElevation||0);
   const eave=roof?.eaveElevationM-yref||roof?.eaveM||floors*3.55;
   const h=type==='arts'?4.9:key==='seabury'?8:clamp(eave,floors*3.16+.35,industrial?9:floors*4.25);
   const rise=type==='service'?.18:clamp((roof?.peakElevationM-yref||roof?.peakM||h+3)-h,industrial?1.45:2,5.1);
   const level=(h-.36)/floors,seed=Number(id);
   const wall=type==='cottage'?[0xd3ccae,0xd7d0bb,0xb1bfaf][seed%3]:type==='arts'?sage:brick[seed%brick.length];
   const cap=type==='arts'?0x59787b:type==='pool'?0x956d52:industrial?0x8b9494:commons?0x697078:slate;
   const axis=place(r.x,r.z,-r.a,base,id);
   const ring=p.map(([x,z])=>[(x-r.x)*Math.cos(r.a)+(z-r.z)*Math.sin(r.a),-(x-r.x)*Math.sin(r.a)+(z-r.z)*Math.cos(r.a)]);
   // Sweep the actual plan, including courtyard returns. A stepped distance field
   // makes valleys where the roof ridges intersect on L-shaped halls.
   const n=Math.ceil(r.d/.39),step=r.d/n;
   const rectangular=ring.length<=5;
   const mainV=((front.a[0]+front.ux*front.len/2-r.x)*-Math.sin(r.a)
             +(front.a[1]+front.uz*front.len/2-r.z)*Math.cos(r.a));
   if(b.sweep){if(!only||only===id)b.sweep({p,frame:r,base,h,rise,gable,rectangular,color:cap,wall,...(type==='arts'?{ridge:mainV,span:front.len,low:rise*.18}:{})});}
   else for(let j=0;j<n;j++){
     const v=(j+.5)*step-r.d/2,xs=[];
     for(let i=1;i<ring.length;i++){
       const [x,z]=ring[i-1],[u,w]=ring[i];
       if((w>v)!==(z>v))xs.push(x+(v-z)*(u-x)/(w-z));
     }
     xs.sort((a,b)=>a-b);
     for(let k=1;k<xs.length;k+=2){
       const l=xs[k-1],right=xs[k],count=Math.ceil((right-l)/.46);
       let start=l,last=-1;
       for(let m=0;m<=count;m++){
         const u=l+(right-l)*m/count;
         let inwards=r.d/2-Math.abs(v);
         if(type==='arts')inwards=(Math.abs(v-mainV)>front.len/2?.18:1-Math.abs(v-mainV)/(front.len*.5))*r.d/2;
         if(!gable)inwards=rectangular?Math.min(inwards,right-u,u-l+.23):dist(ring,u+.23,v);
         const t=m===count?-1:Math.max(1,Math.ceil(rise*clamp(inwards/Math.min(r.d/2,gable?50:7.25),0,1)/.22));
         if(t!==last){
           if(last>0){
             const high=last*.22;
             axis.box((start+u)/2,h+high/2-.035,v,u-start+.025,high+.07,step+.01,cap);
           }
           start=u;last=t;
         }
       }
     }
   }
   if(twin||mill)for(const sign of [-1,1]){
     const u=sign*r.w*.37;
     axis.box(u,h+rise*.58,0,1.06,rise+1.62,.87,wall);
     axis.box(u,h+rise*1.08+.82,0,1.24,.19,1,stone);
   }
   if(type==='pool'){
     for(let i=-5;i<=5;i++)axis.box(i*2.25,h+rise+.22,0,2.12,.46,2.3,panes[1]);
   }
   if(type==='service'){
     for(const u of [-4,4]){
       axis.box(u,h+.63,1,2.8,.84,1.6,stone);
       for(let i=-3;i<=3;i++)axis.box(u+i*.34,h+1.07,1,.18,.05,1.35,slate);
     }
   }
   for(let i=1;i<p.length;i++){
     const [x,z]=p[i-1],[u,v]=p[i],len=Math.hypot(u-x,v-z);
     if(len<.05)continue;
     const mx=(x+u)/2,mz=(z+v)/2;
     let angle=-Math.atan2(v-z,u-x);
     if(inside(p,mx+.12*Math.sin(angle),mz+.12*Math.cos(angle)))angle+=pi;
     const f=place(mx,mz,angle,base,id),box=f.box,main=i===front.i;
     const entry=main||(commons&&len>26&&Math.cos(angle-heading*pi/180)>.8);
     const bays=(main&&recipe.bays)||Math.max(1,Math.round((len/(industrial?4.7:3.14)-1)/2)*2+1),pitch=len/bays;
     const trimColor=industrial?sash:trim;
     box(0,.19,0,len+.08,.38,.52,stone);
     if(!(type==='arts'&&main)){
       box(0,h-.09,0,len+.42,.24,.8,industrial?cap:trim);
       box(0,h-.31,0,len+.15,.17,.59,industrial?slate:stone);
     }
     if(type==='arts'&&main){
       artsEntry(f,len,h,rise,ground);
       continue;
     }
     for(let k=0;k<bays;k++){
       const at=(k+.5)*pitch-len/2;
       const door=entry&&pitch>2.1&&(k===(bays-1)/2||(commons&&bays>=9&&Math.abs(at)>10&&Math.abs(at)<13));
       for(let levelNo=0;levelNo<floors;levelNo++){
         const y=.36+levelNo*level,isDoor=door&&levelNo===0;
         const opening=isDoor?Math.min(1.95,pitch*.76):industrial?1.66:mill?1.65:commons?1.58:1.25;
         if(pitch<opening+.38||(!entry&&type==='shed'&&k%3!==0)){
           box(at,y+level/2,0,pitch+.02,level,.42,wall);continue;
         }
         const sill=isDoor?0:industrial?1.15:.73,high=isDoor?2.55:Math.min(level-sill-.56,mill?2.25:1.89);
         const mid=y+sill+high/2,jamb=(pitch-opening)/2;
         for(const s of [-1,1]){
           box(at+s*(pitch-jamb)/2,y+level/2,0,jamb+.014,level,.42,wall);
           box(at+s*(opening/2-.044),mid,.075,.088,high,.15,trimColor);
         }
         if(sill)box(at,y+sill/2,0,opening,sill,.42,commons&&levelNo===0?stone:wall);
         box(at,y+(level+sill+high)/2,0,opening,level-sill-high,.42,wall);
         box(at,mid,-.065,opening,high,.13,isDoor?sash:panes[(seed+k+levelNo+i)%panes.length]);
         box(at,mid,.054,.055,high,.09,trimColor);
         box(at,mid+(isDoor?.74:0),.056,opening,.068,.085,trimColor);
         box(at,y+sill+high,.19,opening+.21,.165,.24,industrial?cap:trim);
         box(at,y+sill,.195,opening+.25,.135,.34,trim);
         if(isDoor){
           for(const s of [-1,1]){
             box(at+s*.37,y+.4,.056,.63,.65,.1,0x574235);
             box(at+s*.11,y+1.1,.15,.054,.37,.13,0xe4b85d);
           }
           porch(f,at,Math.min(len-.24,commons?5.7:greek?6.65:4.7),level,industrial,ground);
         }
       }
     }
     if((twin||commons||greek)&&len>9&&Math.abs(Math.cos(angle+r.a))>.94){
       const num=recipe.dormers??Math.max(1,Math.round(len/5.3));
       for(let d=0;d<num;d++){
         const at=(d+.5)*len/num-len/2;
         box(at,h+.74,-1.74,1.69,1.6,2.54,trim);
         box(at,h+.81,-.448,1.04,1.13,.09,sash);
         box(at,h+.81,-.39,.064,1.15,.07,trim);
         box(at,h+.81,-.39,1.1,.064,.07,trim);
         for(let j=0;j<5;j++)box(at,h+1.59+j*.12,-1.72,2.02-j*.38,.15,2.94,cap);
       }
     }
   }
   built.push({id,key,type,h,rise,floors,heading,front:front.i});
   if(key){
     const {a,ux,uz,nx,nz,len}=front,x=a[0]+ux*len/2,z=a[1]+uz*len/2;
     const range=Math.max(23,Math.min(len*1.45,54),h*2.6);
     stop(key,name,x,z,range,Math.atan2(nx,nz)+(mill?-.76:.29),range*(mill?.65:.37),h*.52,[x+nx*12,z+nz*12],
       type==='arts'?'Photo-referenced entry · inferred wings':'Mapped footprint · estimated bays and roofline',
       type==='arts'?'https://www.centre.edu/life/campus-and-community/academic-facilities':null);
   }
 }
 if(!only)gardens({place,ground,stop});
 if(!only||!built.length)buildAthletics({data,place,ground,stop,obstacles,skipIds,structures});
 return {sites,skipIds,obstacles,built,structures};
}

function porch(f,x,width,level,industrial,ground){
 const top=Math.min(level+.14,3.8),box=f.box;
 const depth=industrial?1.35:2.48;
 const delta=Math.max(.25,f.y+.36-ground.y(...f.pos(x,depth+.4)));
 box(x,.36-delta/2,depth/2,width,delta,depth,stone);
 const steps=Math.ceil(delta/.175);
 for(let j=0;j<steps;j++){
   const z=depth+j*.31+.155;
   const toe=ground.y(...f.pos(x,z))-f.y-.18,high=.36-(j+1)*delta/steps;
   if(high>toe)box(x,(high+toe)/2,z,Math.min(3,width),high-toe,.32,stone);
 }
 box(x,top,depth/2,width+.44,.28,depth+.6,trim);
 if(!industrial){
   for(const sign of [-1,1]){
     const u=x+sign*(width/2-.27);
     box(u,top/2+.16,depth-.26,.31,top-.36,.31,trim);
     for(const y of [.52,top-.22])box(u,y,depth-.26,.49,.24,.49,trim);
   }
   for(let j=0;j<9;j++)box(x,top+.22+j*.114,depth/2,(width+.45)*(1-j/9),.13,depth+.55,slate);
   for(let j=0;j<8;j++)box(x,top+.21+j*.11,depth+.294,(width-.13)*(1-j/8),.12,.12,trim);
   box(x,top+.52,depth+.365,.32,.3,.06,sash);
 }
}

function artsEntry(f,w,h,rise,ground){
 const box=f.box;
 // Alternating cladding terminates along a semicircular reveal, above the double doors.
 for(let j=0;j<(h+rise-.35)*10;j++){
   const y=.4+j/10,edge=w/2*clamp(1-(y-h)/rise,0,1);
   const gap=Math.min(edge,y<3.13?2:Math.sqrt(Math.max(0,4-(y-3.13)**2)));
   for(const sign of [-1,1]){
     if(edge>gap)box(sign*(gap+edge)/2,y,0,edge-gap,.104,.48,Math.floor(j/10)%2?trim:sage);
     if(gap)box(sign*gap,y,.15,.13,.12,.3,sash);
   }
   if(gap)box(0,y,-.25,gap*2,.103,.12,panes[2]);
 }
 for(let i=-2;i<=2;i++)box(i*.77,2.5,-.08,.085,4.3,.17,stone);
 for(const s of [-1,1]){
   box(s*.55,1.54,.013,1.034,2.28,.16,0x496471);
   box(s*1.12,1.55,.1,.097,2.35,.18,stone);
   box(s*.11,1.42,.15,.05,.46,.17,trim);
 }
 box(0,1.55,.1,.087,2.35,.18,stone);
 for(const y of [2.67,3.41])box(0,y,-.05,4,.12,.17,sash);
 const depth=f.y-ground.y(...f.pos(0,1.32))+.2;
 box(0,(.42-depth)/2,1.32,4.6,.42+depth,2.65,stone);
 for(let j=0;j<6;j++){
   const v=2.83+j*.34,bottom=ground.y(...f.pos(0,v))-f.y-.28,top=.4+(bottom+.34-.4)*j/6;
   box(0,(top+bottom)/2,v,4,top-bottom,.35,stone);
 }
 for(const s of [-1,1])for(let i=0;i<7;i++){
   const x=s*(2.3+.96*i),base=ground.y(...f.pos(x,1.4))-f.y;
   const y=.4+Math.min(0,base-.36)*i/6;
   box(x,(y+base)/2-.12,1.4,1,y-base+.24,2.4,stone);
   for(const z of [.4,2.4]){
     box(x,y+.45,z,.055,.94,.055,sash);box(x,y+.92,z,1.01,.068,.07,sash);
   }
 }
}

function gardens({place,ground,stop}){
 const path=0xc8b099,leaf=0x536f3a;
 function circle(x,z,r,n=40){return Array.from({length:n+1},(_,i)=>[x+r*Math.sin(2*pi*i/n),z+r*Math.cos(2*pi*i/n)]);}
 function bench(x,z,a){
   const {box}=place(x,z,a);
   for(const s of [-1,1])box(.73*s,.23,0,.12,.56,.52,sash);
   for(let j=0;j<4;j++)box(0,.52,.19-j*.13,1.95,.09,.11,0x936545);
   for(const s of [-1,1])box(s*.73,.7,-.26,.07,.55,.075,sash);
   for(let j=0;j<2;j++)box(0,.76+.16*j,-.26,1.95,.13,.086,0x936545);
 }
 function bush(x,z){
   const {box}=place(x,z);
   box(0,.32,0,1.38,.68,1.05,leaf);
   box(.06,.72,-.05,.99,.26,.73,0x6c8842);
 }
 function court(x,z,r,fire){
   ground.surface(circle(x,z,r),.105,path);
   ground.ribbon(circle(x,z,r-.18),.35,.14,stone);
   const {box}=place(x,z);
   for(let i=0;i<32;i++){
     const a=2*pi*i/32,s=Math.sin(a),c=Math.cos(a);
     for(const rad of [1.27,3.47]){
       if(rad>2&&(!fire||Math.abs(s)<.43))continue;
       box(s*rad,.265,c*rad,rad*.2,.47,.41,brick[0],a);
       box(s*rad,.53,c*rad,rad*.215,.1,.54,stone,a);
     }
     box(.57*s,.35,.57*c,.14,.32,1.17,fire?sash:0x4c7f84,a);
     if(!fire)box(.29*s,1.12,.29*c,.098,1.61,.23,trim,a);
   }
   for(const s of [-1,1]){
     bench(x+s*(r+.45),z,-s*pi/2);
     for(const sign of [-1,1])bush(x+s*(r+.5),z+sign*1.75);
   }
 }
 court(-192,110,4.35,true);
 for(const s of [-1,1]){
   ground.ribbon([[-192+s*2,110],[-192+s*7,109]],1.53,.091,path);
   for(let j=-6;j<=6;j++)if(Math.abs(j)>1)bush(-192+j*.55+s*5.7,110+j*4);
 }
 court(-82.4,-80.7,4,false);
 for(const [x,z] of [[-192,110],[-82.4,-80.7]]){
   const k=x<-100?.13:-.06,d=x<-100?28:14;
   ground.ribbon([[x-d*k,z-d],[x+d*k,z+d]],1.77,.089,path);
 }
 // The curved court north of Crounse is paved, with pale cross bands.
 // Follow the grade and leave a clear route on axis with the portico.
 const courtFront=place(53.78,54.16,-.08);
 const at=courtFront.pos;
 const arc=u=>-10.85*Math.sqrt(Math.max(0,1-(u/18.4)**2));
 const border=Array.from({length:49},(_,i)=>{const u=(i-24)*18.4/24;return at(u,arc(u));});
 ground.surface([...border,at(12,6.57),at(-12,6.57),border[0]],.104,0xb69880,1);
 const band=(u,v,x,z,w=.52)=>ground.ribbon([at(u,v),at(x,z)],w,.135,0xe0d4bc);
 ground.ribbon(border,.55,.14,0xe0d4bc);
 band(-18.4,0,18.4,0,1.16);
 band(-13.6,4.46,13.6,4.46);
 for(const u of [-12,-6,0,6,12])band(u,arc(u),u,6.57);
 for(const s of [-1,1]){
   // Low brick edging with coping, planting and lamps on the return.
   for(let i=0;i<17;i++){
     const u=s*(3.6+i*.76),v=arc(u)-.44;
     const a=-Math.atan((arc(u+.3)-arc(u-.3))/.6);
     const f=place(...at(u,v),a-.08),w=.77/Math.cos(a);
     f.box(0,.21,0,w,.56,.48,0x904d36);
     f.box(0,.53,0,w+.012,.097,.56,stone);
     if(i%2===0)bush(...at(u,v+.95));
   }
   const {box}=place(...at(s*10.48,1.74));
   box(0,.38,0,.38,.64,.38,sash);
   box(0,2.71,0,.125,4.34,.125,sash);
   box(0,4.83,0,.53,.14,.53,sash);
   box(0,5.2,0,.38,.61,.38,0xffefc9);
   box(0,5.55,0,.57,.13,.57,sash);
   box(0,5.68,0,.28,.18,.28,sash);
 }
 // Pearl's end doors connect to the existing fork through the lawn.
 const pearl=place(245.48,-163.50,-.0707).pos;
 const north=place(194.13,-348.84,-.0986).pos;
 const bing=place(-146.26,-75.01,1.51685).pos;
 for(const s of [-1,1]){
   for(const u of [3.09,4.2,7.13,8.26,11.6])bush(...pearl(s*u,3.67));
   for(const u of [5.14,6.18,12.85,13.94])bush(...north(s*u,s===1?.37:3.65));
   for(const u of [3.33,4.54,6.43,7.56])bush(...bing(s*u,4.17));
 }
 ground.ribbon([pearl(-30.09,17.72),pearl(-30.09,19.71)],1.72,.106,path);
 ground.ribbon([pearl(24.99,10.02),pearl(24.99,14.56),pearl(8.82,14.56)],1.72,.106,path);
 // The three approach courts follow their respective facade axes.
 const roush=place(128.26,-70.865,-1.65017).pos;
 const fan=Array.from({length:51},(_,i)=>{
   const a=(i-25)*.036;
   return roush(18.63*Math.sin(a),18.63*Math.cos(a)-6.32);
 });
 ground.surface([...fan,roush(14.5,-.1),roush(-14.5,-.1),fan[0]],.109,0xc5a58c,.85);
 ground.ribbon(fan,.54,.142,0xdfcfb7);
 for(let i=-3;i<=3;i++){
   const a=i*.25;
   ground.ribbon([roush(10.4*Math.sin(a),10.4*Math.cos(a)-6.32),
     roush(18.63*Math.sin(a),18.63*Math.cos(a)-6.32)],.39,.147,0xe3d3b9);
 }
 for(const side of [-1,1]){
   const door=side<0?-30.06:30.95;
   ground.surface([[door-3.86,0],[door+3.86,0],[door+3.86,4.72],[door-3.86,4.72],[door-3.86,0]].map(p=>roush(...p)),.102,path,1);
   for(let j=0;j<10;j++)bush(...roush(side*(14.79+1.08*j),1.07));
   for(const u of [11.62,18.83])bench(...roush(side*u,3.99),-1.65);
 }
 const sut=place(113.985,79.665,3.03706).pos;
 ground.surface([[-5.36,0],[5.36,0],[5.36,3.4],[2,5.8],[-2.73,5.8],[-5.36,3.4],[-5.36,0]].map(p=>sut(...p)),.106,0xcebdab,.81);
 ground.ribbon([sut(-.31,3),sut(-1.41,9),sut(-1.23,19.64)],2.85,.12,0xcbbba5);
 for(const s of [-1,1])for(let i=0;i<3;i++)bush(...sut(s*(4.12+1.11*i),1.09));
 const nt=place(228.925,38.98,-2.20851).pos;
 ground.surface([[-1.4,0],[18.5,0],[22.78,-6.2],[25,-5.66],[20.39,5.7],[12.23,8.14],
  [1.12,8.14],[-1.4,5.61],[-1.4,0]].map(p=>nt(...p)),.108,0xcfbda2,.83);
 for(const u of [1.48,5.62,9.76,13.9,18.04])ground.ribbon([nt(u,2.3),nt(u,6.3)],.047,.128,0xaa9886);
 for(const u of [-7.78,-3.45])bench(...nt(u,4.83),-2.20851);
 for(let j=0;j<5;j++){
   const {box}=place(...nt(-2.86-j*2.35,1.38));
   for(let i=0;i<7;i++)box(0,.46+i*.28,0,1.48-i*.18,.34,1.48-i*.18,i%2?leaf:0x587743);
   box(0,.21,0,.26,.54,.26,0x705332);
 }
 // Paving between Young and Olin and the smaller west court at Carnegie.
 // Local offsets follow the entrance normals and the mapped path junctions.
 const young=place(-33.52,55.07,3.072).pos;
 ground.surface([[-8.21,0],[8.21,0],[8.21,3.15],[6.52,6.38],[4.41,8.38],[-4.41,8.38],
   [-8.21,4.14],[-8.21,0]].map(p=>young(...p)),.104,0xc9b69d,1);
 for(const d of [-4,-2,0,2,4])ground.ribbon([young(d,2.94),young(d,8.35)],.045,.133,0x9e9283);
 for(const d of [4.63,6.36])ground.ribbon([young(-6.1,d),young(6.46,d)],.045,.138,0x9e9283);
 const carnegie=place(143.585,61.805,-1.671).pos;
 ground.surface([[-4,0],[4,0],[4,3.72],[2.45,5.46],[-2.52,5.46],[-4,3.72],[-4,0]].map(p=>carnegie(...p)),.095,0xc9b89d,1);
 ground.ribbon([carnegie(0,4.69),carnegie(-1.13,9.52)],2.73,.104,0xc9b89d);
 for(const s of [-1,1]){
   for(let j=0;j<8;j++)bush(...carnegie(s*(4.91+1.12*j),1.29));
   const {box}=place(...carnegie(4.48*s,2.96));
   box(0,.33,0,.27,.51,.27,sash);
   box(0,1.75,0,.085,2.85,.085,sash);
   box(0,3.32,0,.27,.39,.27,0xf0dbc1);
   for(const y of [3.1,3.55])box(0,y,0,.41,.13,.41,sash);
 }
 // The flared landing meets the full width of the Olin steps.
 const landing=place(-36.825,18.76,1.48).pos;
 ground.surface([[-19,2.63],[-19,5.4],[-7,7.18],[-4,11.5],[4,11.5],[8,7.14],
   [19,6.4],[19,2.63],[-19,2.63]].map(p=>landing(...p)),.097,0xcfc5b1,1);
 for(const [x,z,a] of [[207,112,1.7]]){
   const f=place(x,z,a);
   for(let j=0;j<4;j++){
     const r=4+j*1.29;
     for(let i=-9;i<=9;i++){
       if(Math.abs(i)===5)continue;
       const rot=.14*i,u=r*Math.sin(rot),v=-r*Math.cos(rot);
       const y=ground.y(...f.pos(u,v))-f.y;
       f.box(u,y+.15,v,r*.14,.48,.75,stone,-rot);
       f.box(u,y+.42,v,r*.141,.115,.83,trim,-rot);
     }
   }
 }
 stop('brockman','Brockman Commons',-192,110,48,.26,37,3,[-192,121],'Photo-referenced porches and courtyard · estimated detail','https://www.centre.edu/life/housing-dining/residence-halls');
 stop('greek','Greek Park',-244,-3,83,.69,62,3,[-241,-3]);
 stop('mildreds','St. Mildred’s Court',34,-215,75,-.25,54,3,[31,-200]);
 stop('ruby','Ruby Cheek House & neighboring offices',309,-168,51,.4,21,4,[311,-147]);
 stop('powell','Powell Memorial outdoor classroom',207,112,24,1.2,13,1,[214,106],'Approximate outdoor seating and location');
 stop('classroom','Crounse entrance plaza',53.78,54.16,26,-2.85,15,1,[55,39],'Paving from aerial imagery · estimated planting and lights');
}

// A first return is not a tree inventory. Reject candidates on developed land,
// protect door approaches and avoid duplicating existing mapped or authored trees.
export function plantCanopy({data,evidence,ground,b,obstacles,sites,inside,dist,rng,mappedWidth}){
 const exclusions=[];
 function exclude(p,buffer,area=true){
   const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);
   exclusions.push({p,area,buffer,x1:Math.min(...xs)-buffer,x2:Math.max(...xs)+buffer,
     z1:Math.min(...zs)-buffer,z2:Math.max(...zs)+buffer});
 }
 for(const f of data.features){
   const p=f.points;
   if(!p?.length)continue;
   if(f.kind==='building')exclude(p,4.7);
   if(f.kind==='tree')exclude([p[0],p[0]],6,false);
   if(f.kind==='parking'||f.tags?.leisure==='pitch')exclude(p,1.6);
   if(['road','path'].includes(f.kind))exclude(p,mappedWidth(f.tags||{},f.kind)/2+1.25,f.tags?.area==='yes');
 }
 for(const p of obstacles)exclude(p,4.6);
 for(const n of sites)exclude([[n.x,n.z],[n.walk.x,n.walk.z]],3.3,false);
 const trees=[];
 const peaks=[...(evidence?.canopyPeaks||[])].sort((a,b)=>b[2]-a[2]);
 for(const [x,z,measure] of peaks){
   if(Math.hypot(x+39,z+75)<38||Math.hypot(x-39.5,z-159.5)<22)continue;
   if(x>44&&x<157&&z>167&&z<357||x>-129&&x<-68&&z>239&&z<322)continue;
   if(exclusions.some(o=>x>o.x1&&x<o.x2&&z>o.z1&&z<o.z2&&
       (o.area&&inside(o.p,x,z)||dist(o.p,x,z)<o.buffer)))continue;
   if(trees.some(p=>(x-p[0])**2+(z-p[1])**2<86))continue;
   const h=clamp(measure*.82,5.4,14.5),y=ground.y(x,z),random=rng(9145*x+z);
   const shades=[0x45623d,0x5b7942,0x708645,0x466d45,0x7e934e],r=h*.262;
   if(b.tree){b.tree(x,y,z,h,9145*x+z);trees.push([x,z,h]);continue;}
   b.box(x,y+.31*h,z,.44,h*.65,.44,0x705238);
   const tint=Math.floor(random()*4);
   for(let j=0;j<5;j++){
     const theta=j*2.4,scale=j===4?.91:.73;
     const u=x+(j===4?0:Math.sin(theta)*r*.54),v=z+(j===4?0:Math.cos(theta)*r*.54);
     const top=y+h*(j===4?.84:.57+random()*.16);
     for(let layer=-1;layer<=1;layer++){
       const w=(layer===0?1.58:1.11)*scale*r;
       b.box(u,top+layer*.47*r,v,w,.52*r,w*.91,shades[(tint+Number(random()>.61))%5],0);
     }
   }
   trees.push([x,z,h]);
 }
 return trees;
}
