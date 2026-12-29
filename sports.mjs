// Grounded outdoor venues and the athletics complex. Local dimensions in metres.
const pi=Math.PI,white=0xeeeade,stone=0xc8bfad,brick=0x95533e,steel=0x465257,
      silver=0xadb7b9,black=0x253236,gold=0xe4b642,turf=0x47754b,clay=0xb26450;
const arc=(u,v,r,start=0,end=2*pi,n=48)=>Array.from({length:n+1},(_,j)=>{
 const a=start+(end-start)*j/n;
 return [u+r*Math.cos(a),v+r*Math.sin(a)];
});
const glyphs={
 C:[15,16,16,16,16,16,15],E:[31,16,16,30,16,16,31],N:[17,25,25,21,19,19,17],
 T:[31,4,4,4,4,4,4],R:[30,17,17,30,20,18,17],H:[17,17,17,31,17,17,17],
 A:[14,17,17,31,17,17,17],M:[17,27,21,21,17,17,17],P:[30,17,17,30,16,16,16],
 I:[31,4,4,4,4,4,31],O:[14,17,17,17,17,17,14],S:[15,16,16,14,1,1,30],
 L:[16,16,16,16,16,16,31]
};
function letters(text,pixel,fn){
 [...text].forEach((c,i)=>glyphs[c]?.forEach((bits,row)=>{
   for(let j=0;j<5;j++)if(bits&(16>>j))fn((i*6+j-text.length*3+1)*pixel,(3-row)*pixel);
 }));
}

export function buildAthletics({data,place,ground,stop,obstacles,skipIds,structures}){
 // Retire former stadium/press box blocks and plain pitch polygons.
 for(const id of [862174552,862174553,862174555,862174556,224615002,224615007,862174549,862174587,862174588,862174589,1363914411])skipIds.add(String(id));
 const angle=-.095;
 function pad(x,z,a,w,d,id,name,height,front=a){
   const ring=place(x,z,a).rect(0,0,w,d),y=ground.foundation(ring);
   obstacles.push(ring);ground.skirt(ring,y);
   structures.push({id,name,height,front,p:ring});
   return place(x,z,a,y,id);
 }
 function kiosk(x,z,w,d,h,a,id,name,club=false){
   const {box}=pad(x,z,a,w,d,id,name,h);
   box(0,h/2,0,w,h,d,brick);
   box(0,h+.08,0,w+.45,.24,d+.45,white);
   box(0,h+.48,0,2.6,.6,2.25,silver);
   for(let i=-2;i<=2;i++)box(i*.43,h+.79,0,.26,.08,1.82,steel);
   for(let i=-1;i<=1;i++){
     box(i*2,1.48,d/2,1.61,2.92,.21,black);
     box(i*2,1.65,d/2+.1,1.45,2.25,.09,0x557282);
     box(i*2,1.6,d/2+.17,.08,2.91,.08,silver);
   }
   box(0,3.24,d/2+.86,7.7,.22,2.21,silver);
   for(const sign of [-1,1]){
     for(let j=-2;j<=2;j++){
       box(sign*w/2,h*.56,j*d*.165,.19,1.54,1.34,club?0x4f6870:steel);
       box(sign*w/2,h*.56-.85,j*d*.165,.37,.15,1.62,stone);
     }
   }
 }
 function mast(x,z,a,h=22){
   const {box}=place(x,z,a);
   box(0,h/2,0,.24,h,.24,silver);box(0,1,0,.61,2,.61,stone);
   for(let j=0;j<2;j++){
     box(0,h-j*.78,0,4.32,.18,.29,steel);
     for(let i=-2;i<=2;i++){
       box(i*.86,h-j*.78,.33,.79,.69,.51,steel);
       box(i*.86,h-j*.78,.61,.71,.58,.09,white);
     }
   }
 }
 const url='https://centrecolonels.com/facilities/champions-hall/20';
 const photo='Photo and aerial reference · estimated dimensions';
 // East-facing glazed lobby, natatorium, service walls and the raised four roof banks.
 const hall=pad(-11,199,pi/2+angle,54,74,'champions','Champions Hall',15.3),box=hall.box;
 box(0,5.93,-16,54,11.86,42,brick);
 for(const s of [-1,1]){
   box(s*26.79,5.93,20.9,.42,11.86,32.2,brick);
   for(let j=0;j<15;j++){
     const v=-33+j*3.36;
     if(j%4!==3){
       box(s*27,5.35,v,.26,5.78,1.23,steel);
       box(s*27,2.35,v,.54,.24,1.55,stone);
       box(s*27.16,7.16,v,.11,.13,1.21,silver);
     }
   }
   for(let j=0;j<9;j++)box(s*26.96,5.5,20+j*1.89,.12,10.7,1.76,0x536e78);
 }
 box(0,.14,20.8,54,.28,32.4,stone);
 box(0,11.94,0,54.7,.55,74.4,white);
 box(0,10.56,3,54.32,2.58,68,silver);
 for(let i=-31;i<=31;i++)for(const s of [-1,1])box(s*27.2,10.6,3+i,.085,2.6,.09,steel);
 for(const s of [-1,1])for(const t of [-1,1]){
   const u=s*10.2,v=t*14.33-2;
   box(u,13.58,v,18.3,2.89,26.6,stone);
   box(u,15,v,18.5,.33,26.8,white);
   for(let i=-4;i<=4;i++)for(let j=-6;j<=6;j++)box(u+i*1.94,15.22,v+j*1.95,1.86,.13,1.86,(i+j)%2?0x394e5a:0x405768);
 }
 // Curtain wall with doors recessed behind the front piers. Mullions return up under the soffit.
 box(0,5.73,35.41,53,11.46,.21,black);
 for(let i=-14;i<=14;i++){
   const u=i*1.8;
   for(let j=0;j<4;j++){
     box(u,1.51+j*2.48,36.32,1.736,2.415,.125,[0x466674,0x5b7883,0x71909c,0x496677][(i+15+j*3)%4]);
     box(u,.29+j*2.48,36.47,1.8,.095,.13,silver);
   }
   box(u-.9,5.35,36.48,.098,10.5,.24,silver);
   if(i%5===0)box(u,5.4,35.99,.38,10.8,.65,stone);
 }
 for(const u of [-25.95,-16,16,25.95])box(u,5.73,36.43,1.4,11.46,1.42,brick);
 for(let j=-2;j<=2;j++){
   box(j*1.5,1.68,36.64,1.49,2.82,.2,silver);
   box(j*1.5,1.69,36.78,1.33,2.5,.12,0x2c434c);
   box(j*1.5,1.27,36.9,1.3,.095,.13,gold);
 }
 box(0,9.38,36.8,30.81,1.63,.34,steel);
 letters('CHAMPIONS HALL',.145,(x,y)=>box(x,9.34+y,37.04,.143,.143,.14,white));
 box(0,10.69,39.4,39,.54,9.4,white);
 box(0,11.07,39.4,39.2,.29,9.53,silver);
 box(0,10.34,39.4,38.4,.22,9.28,0x94704b);
 for(let i=-6;i<=6;i++)box(i*2.8,10.2,40,.23,.09,4.2,0xffefb4);
 for(const u of [-18,-10,-5,5,10,18]){
   box(u,5.14,42,.45,10.34,.45,white);box(u,.54,42,.68,1.12,.68,silver);
 }
 hall.floor(0,43.2,53,14.8,stone);
 const delta=hall.y+.28-ground.y(...hall.pos(0,40)),steps=Math.max(2,Math.ceil(delta/.165));
 for(let j=0;j<steps;j++){
   const v=37.25+j*.38,t=.28-(j+.3)*delta/steps;
   box(0,t-.56,v,9.23,1.12,.39,stone);
 }
 for(const u of [-7.4,7.4]){
   box(u,.35,40.5,2.02,.82,1.22,0x63584a);
   box(u,.95,40.5,1.91,.49,1.06,0x567040);
 }
 // Clear-span fieldhouse, aligned to the natatorium. The stepped roof ridge runs north/south.
 const [fx,fz]=hall.pos(-75.5,0),house=pad(fx,fz,angle,74,97,'fieldhouse','Champions Hall · fieldhouse',18.6);
 const hb=house.box;
 hb(0,6.22,0,74,12.44,97,0xb5b5ac);hb(0,1.44,0,74.23,2.88,97.2,brick);
 for(let i=0;i<40;i++){
   hb(0,12.55+i*.149,0,75.3-1.86*i,.165,97.9,i%4?0x9a9e9b:0xa4a9a6);
   for(const s of [-1,1])hb(0,12.53+i*.149,s*48.98,74-1.86*i,.18,.19,0xb9b9ae);
 }
 for(const s of [-1,1]){
   for(let j=-22;j<=22;j++)hb(s*37.05,7.69,j*2.15,.17,9.62,.14,0x858984);
   for(let j=-17;j<=17;j++)hb(j*2.1,7.68,s*48.55,.18,9.6,.19,0x858984);
   for(const u of [-30,30]){
     hb(u,2.34,s*48.7,5.3,4.68,.21,steel);
     for(let j=0;j<10;j++)hb(u,.24+j*.43,s*48.85,4.7,.39,.19,silver);
   }
 }
 for(let j=0;j<4;j++)hb(-37.9,3.28,-32+j*20,2.1,6.56,8.8,brick);
 stop('champions','Champions Hall',25,201,49,2.19,15,5.8,[43.5,199],photo,url);
 stop('fieldhouse','Champions Hall · fieldhouse',fx,fz,116,-.73,60,7,[-20,342],photo,url);
 // Bell Tower. The centre remains passable between the four masonry legs.
 const bell=place(39.5,159.5,angle,undefined,'bell'),tb=bell.box;
 structures.push({id:'bell',name:'Bell Tower',height:19.7,front:angle+pi/2,p:bell.rect(0,0,5.6,5.6)});
 ground.surface(arc(39.5,159.5,19.8),.087,0xb79f8b);
 for(const r of [5,13,19])bell.line(arc(0,0,r),.51,.132,white);
 for(let i=0;i<8;i++){
   const a=i*pi/4;
   bell.line([[4*Math.sin(a),4*Math.cos(a)],[19*Math.sin(a),19*Math.cos(a)]],.54,.129,white);
 }
 ground.ribbon([[39,159],[40,178],[34,191],[33,204]],5.95,.094,stone);
 for(const i of [-1,1])for(const j of [-1,1]){
   const u=i*2.03,v=j*2.03;
   obstacles.push(bell.rect(u,v,1.13,1.13));
   tb(u,5.14,v,1.09,10.46,1.09,brick);
   for(const y of [.64,5.69,9.73])tb(u,y,v,1.29,.74,1.29,stone);
 }
 for(const y of [5.98,10.01,15.24])tb(0,y,0,5.69,.51,5.69,white);
 tb(0,12.56,0,4.93,5.23,4.93,0xe3dece);
 for(let j=0;j<19;j++)tb(0,15.59+j*.162,0,5.65-j*.294,.176,5.65-j*.294,steel);
 tb(0,19.03,0,.13,1.31,.13,gold);
 for(let side=0;side<4;side++){
   const a=angle+side*pi/2;
   const clock=place(39.5,159.5,a,undefined,'bell').box;
   for(let j=-13;j<=13;j++){
     const w=Math.sqrt(1.45**2-(j*.106)**2)*2;
     clock(0,12.56+j*.106,2.49,w,.112,.14,steel);
     clock(0,12.56+j*.106,2.565,w-.28,.109,.06,white);
   }
   for(let j=0;j<12;j++)clock(1.12*Math.sin(j*pi/6),12.56+1.12*Math.cos(j*pi/6),2.627,.123,.14,.075,black);
   for(let j=0;j<10;j++){
     clock(j*.08,12.56+j*.054,2.67,.108,.114,.08,black);
     clock(-j*.061,12.56+j*.041,2.67,.11,.115,.08,black);
   }
 }
 tb(0,9.24,0,.21,1.28,.21,steel);
 for(let j=0;j<8;j++)tb(0,8.67-j*.14,0,.83+j*j*.021,.16,.83+j*j*.021,0x6e5935);
 for(const [x,z] of [[20,156],[56,154],[37,142],[34,176],[38,220],[33,255],[30,295]]){
   const {box}=place(x,z);
   box(0,2.24,0,.14,4.52,.14,black);
   box(0,.51,0,.31,1.12,.31,steel);
   box(0,4.52,0,.51,.65,.51,0xffefb4);
   for(const h of [4.18,4.86])box(0,h,0,.65,.1,.65,black);
   box(0,4.99,0,.34,.19,.34,steel);
 }
 const stageBox=place(39.5,159.5,angle).box;
 for(let j=0;j<3;j++){
   const rad=15+j*1.55;
   for(let i=0;i<16;i++){
     const a=.28+.056*i;
     const x=rad*Math.sin(a),z=rad*Math.cos(a);
     const h=ground.y(...bell.pos(x,z))-bell.y;
     stageBox(x,h+.31,z,rad*.056,.6,1.15,stone,a);
     stageBox(x,h+.62,z,rad*.056,.09,1.19,white,a);
   }
 }
 stop('bell','Bell Tower & outdoor stage',39.5,159.5,33,1.05,15,8,[70,158],photo,url);
 stadium({pad,place,ground,stop,kiosk,mast,angle});
 fields({data,place,ground,stop,kiosk,mast});
}

function stadium({pad,place,ground,stop,kiosk,mast,angle}){
 const f=place(103,261,angle);
 const oval=r=>{
   const p=[...arc(0,-52,r,pi,2*pi,44),...arc(0,52,r,0,pi,44)];
   return [...p,p[0]];
 };
 const fill=(points,color,offset)=>ground.surface(points.map(p=>f.pos(...p)),offset,color);
 fill(oval(40.4),clay,.092);fill(oval(30.5),turf,.128);
 for(let j=0;j<=8;j++)f.line(oval(30.5+j*1.22),.084,.168,white);
 for(const s of [-1,1]){
   f.line([[30.5*s,44],[40.4*s,44]],.15,.18);
   for(let j=0;j<6;j++)f.line([[30.5*s,-51+j*1.6],[31.6*s,-51+j*1.6]],.16,.181);
 }
 // The 100 yards between goal lines are separate from the two 10-yard end zones.
 const yard=.9144,end=60*yard,half=80*yard/3;
 f.floor(0,0,2*half+1,2*end+1,white,.155);
 f.floor(0,0,2*half,2*end,0x386845,.185);
 for(let j=-5;j<5;j++)f.floor(0,(10*j+2.5)*yard,half*2,5*yard,0x40744e,.21);
 for(let i=-10;i<=10;i++)f.line([[-half,i*5*yard],[half,i*5*yard]],.145,.25);
 for(let i=-49;i<50;i++)if(i%5)for(const u of [-23.6,-6.1,6.1,23.6]){
   const [x,z]=f.pos(u,i*yard);
   f.box(u,ground.y(x,z)-f.y+.26,i*yard,.68,.044,.108,white);
 }
 for(const s of [-1,1]){
   f.floor(0,s*55*yard,2*half,10*yard,black,.223);
   const [ex,ez]=f.pos(0,s*55*yard);
   const endZone=place(ex,ez,angle+(s>0?pi:0));
   letters('CENTRE',.71,(u,v)=>{
     const y=ground.y(...endZone.pos(u,-v));
     endZone.box(u,y-endZone.y+.282,-v,.725,.057,.716,white);
   });
   const post=place(...f.pos(0,s*(end+1.85)),angle);
   post.box(0,1.75,0,.21,3.5,.21,gold);post.box(0,1,0,.5,2,.5,black);
   post.box(0,3.32,-s*.98,.18,.18,2,gold);
   post.box(0,3.32,-s*1.92,5.86,.14,.14,gold);
   for(const i of [-1,1])post.box(2.82*i,6.56,-s*1.92,.13,6.56,.13,gold);
   for(const z of [-50,50])mast(...f.pos(s<0?-42.4:44,z),angle-s*pi/2);
 }
 const mark=arc(0,0,5.6,.65,2*pi-.65);
 f.line(mark,3.1,.284,black);f.line(mark,2.47,.31,gold);f.line(mark,1.63,.34,white);
 // Lower concourse, risers, aluminum benches, aisles and railing uprights.
 const [gx,gz]=f.pos(-54,0),stand=pad(gx,gz,angle,18.6,87,'862174553','Andy Frye Stadium stands',9.8,pi/2+angle);
 for(let row=0;row<23;row++){
   const u=8.93-.8*row,h=.61+row*.397;
   stand.box(u,h/2,0,.81,h,87,stone);
   for(let j=-3;j<=3;j++){
     const v=j*12.32;
     stand.box(u,h+.13,v,.11,.32,10.88,steel);
     stand.box(u,h+.34,v,.54,.125,10.88,j===0&&row>1&&row<21?gold:silver);
     if(row%6===0)stand.box(u,h+.32,v+5.94,.065,.86,.08,steel);
   }
 }
 for(const s of [-1,1]){
   for(let i=0;i<23;i++)stand.box(8.93-i*.8,1.4+i*.397,s*43.42,.81,.85,.11,silver);
   kiosk(...f.pos(-54,s*58.3),21,27.8,5.05,angle,s<0?'north-pavilion':'south-pavilion',s<0?'North stadium pavilion':'South stadium pavilion',true);
 }
 const booth=pad(...f.pos(-67.2,0),angle,7.2,44,'862174552','Herb McGuire Press Box',13.54,pi/2+angle);
 booth.box(0,6.03,0,7.2,12.06,44,brick);
 booth.box(0,12.15,0,9.18,.5,46,white);
 for(let j=-10;j<=10;j++){
   booth.box(3.66,10.7,j*2,.28,2.23,1.89,0x354955);
   booth.box(3.86,10.7,j*2+.98,.14,2.4,.11,silver);
 }
 for(const v of [-12,12])booth.box(0,12.93,v,4.23,1.21,4.62,silver);
 stop('stadium','Andy Frye Stadium · Joe McDaniel Field',94,261,137,1.16,98,3,[127,265],'Aerial layout · reconstructed stands and track');
 stop('athletics','Athletics district',70,361,328,.47,330,0,[106,358],'Outdoor venues · approximate boundaries');
}

function fields({data,place,ground,stop,kiosk,mast}){
 function soccer(x,z,a,w,d,name,key){
   const f=place(x,z,a),u=w/2,v=d/2;
   f.floor(0,0,w+5,d+6,turf);
   for(let i=0;i<6;i++)f.floor(0,-v+(2*i+.5)*d/12,w,d/12,0x508052,.134);
   f.line([[-u,-v],[u,-v],[u,v],[-u,v],[-u,-v]]);
   f.line([[-u,0],[u,0]]);f.line(arc(0,0,9.15));
   for(const sign of [-1,1]){
     const end=sign*v;
     for(const [l,g] of [[16.5,20.16],[5.5,9.16]])f.line([[-g,end],[-g,end-sign*l],[g,end-sign*l],[g,end]]);
     f.line(arc(0,end-11*sign,9.15,sign*.65+pi,sign*(pi-.65)+pi));
     const {box}=place(...f.pos(0,end),a);
     box(0,2.61,0,7.41,.114,.114,white);
     for(const i of [-1,1]){
       box(i*3.66,1.38,0,.12,2.56,.12,white);
       box(i*3.66,.29,sign*1.12,.094,.094,2.24,white);
       box(i*3.66,1.4,sign*2.22,.065,2.26,.065,silver);
       box(i*3.66,2.53,sign*1.1,.067,.067,2.21,silver);
     }
     for(let j=-8;j<=8;j++)box(j*.45,1.38,sign*2.22,.024,2.4,.024,white);
     for(let j=0;j<=5;j++)box(0,.32+j*.44,sign*2.22,7.32,.024,.024,white);
   }
   stop(key,name,x,z,110,a+.61,75,0,f.pos(0,v-20),'Aerial layout · inferred pitch markings');
 }
 soccer(159,458,-.008,68,106,'Andrew P. Amend Field','amend');
 soccer(-48,430,.029,63,99,'South Campus Field','south');
 soccer(286,172,pi/2-.045,49,97,'College Street Field','college');
 for(const s of [-1,1])for(const i of [-1,0,1])mast(159+s*41,458+i*51,-s*pi/2,18);
 kiosk(104,458,12,6,5.2,pi/2,'862174555','Henry W. Sanders Press Box',true);
 for(let i=0;i<7;i++){
   const f=place(115-i*.94,458,0,undefined,'862174556');
   f.box(0,.29+i*.19,0,.96,.58+i*.38,29,stone);
   for(const z of [-9.7,0,9.7])f.box(0,.72+i*.38,z,.69,.22,8.92,silver);
 }
 const courts=place(-98,280,.077);
 courts.floor(0,0,51,73,0x416c60);
 for(const u of [-16.5,0,16.5])for(const v of [-18,18]){
   const f=place(...courts.pos(u,v),.077);
   f.floor(0,0,11,23.78,0x42668a,.146);
   f.line([[-5.49,-11.89],[5.49,-11.89],[5.49,11.89],[-5.49,11.89],[-5.49,-11.89]],.095);
   for(const s of [-1,1]){
     f.line([[s*4.115,-11.89],[s*4.115,11.89]],.085);
     f.line([[-4.115,s*6.4],[4.115,s*6.4]],.083);
     f.box(s*6.38,.64,0,.11,1.22,.11,steel);
   }
   f.line([[0,-6.4],[0,6.4]],.085);
   f.box(0,1.16,0,12.8,.07,.068,white);
   for(let i=0;i<5;i++)f.box(0,.33+i*.17,0,12.79,.034,.035,black);
   for(let i=-21;i<=21;i++)f.box(.3*i,.71,0,.023,.92,.027,black);
 }
 for(const s of [-1,1]){
   for(const z of [-35,0,35])mast(...courts.pos(26*s,z),.077-s*pi/2,10);
   for(let i=-6;i<=6;i++)place(...courts.pos(4.14*i,s*36),.077).box(0,1.92,0,.081,3.84,.08,steel);
   courts.box(0,3.81,s*36,49.85,.077,.074,steel);
 }
 stop('tennis','Outdoor tennis courts',-98,280,76,.64,56,1,[-98,280],'Six courts · inferred fencing');
 function diamond(x,z,a,r,d,key,title){
   const f=place(x,z,a);
   const pitch=data.features.find(f=>String(f.id)==='1363914411');
   const perimeter=d>22&&pitch?.points.map(([u,v])=>[
     (u-x)*Math.cos(a)-(v-z)*Math.sin(a),(u-x)*Math.sin(a)+(v-z)*Math.cos(a)]);
   const outer=perimeter?perimeter.slice(0,5):arc(0,0,r,-pi/2,0,30);
   const fill=(pts,offset,c)=>ground.surface(pts.map(p=>f.pos(...p)),offset,c);
   fill(perimeter||[[-4,4],[-4,-r],...outer,[r,4]],.1,turf);
   if(perimeter){
     f.line(perimeter,3.4,.142,0x636052);
     for(const [u,v,ang] of [[-9,-14,pi/2],[16,10,0]]){
       const stands=place(...f.pos(u,v),a+ang);
       for(let i=0;i<6;i++){
         const h=.5+i*.33;
         stands.box(0,h/2,i*.83,18.8,h,.84,stone);
         stands.box(0,h+.24,i*.83,18.5,.18,.49,silver);
       }
     }
   }
   const dirt=d>22?0x735849:0xb07550;
   fill([[-3,3],[-3,-d-4],...arc(d*.54,-d*.54,d*.94,-pi*.71,pi*.21),[d+4,3]],.14,dirt);
   if(d>22)f.floor(d/2,-d/2,d-4,d-4,turf,.183);
   fill(arc(d/2,-d/2,2.88),.22,dirt);
   f.line([[0,-(perimeter?95:r)],[0,0],[perimeter?98:r,0]],.16,.23);
   for(const i of [0,d])for(const j of [0,-d]){
     const y=ground.y(...f.pos(i,j))-f.y;
     f.box(i,y+.27,j,.57,.096,.57,white,pi/4);
   }
   for(let i=1;i<outer.length;i++){
     const [p,q]=outer[i-1],[u,v]=outer[i];
     const wall=place(...f.pos((p+u)/2,(q+v)/2),a-Math.atan2(v-q,u-p));
     const w=Math.hypot(u-p,v-q);
     wall.box(0,1.04,0,w+.03,2.5,.17,0x25473e);
     wall.box(0,2.32,0,w+.04,.11,.22,gold);
   }
   for(const [u,v,ang] of [[d*.85,6,0],[-6,-d*.85,pi/2]]){
     const {box}=place(...f.pos(u,v),a+ang);
     box(0,2.94,0,13,.28,3.53,steel);
     box(0,1.42,1.48,12.7,2.96,.27,brick);
     for(const s of [-1,1])box(s*6.22,1.42,-1.38,.19,2.83,.19,steel);
     box(0,.61,.76,11.86,.29,.41,silver);
   }
   const [cx,cz]=f.pos(r*.39,-r*.39);
   stop(key,title,cx,cz,r*1.34,a-.72,r*.91,0,f.pos(-2,2),'Aerial layout · estimated fences and dugouts');
 }
 diamond(0,514,0,65,18.29,'softball','Softball Field');
 diamond(184,615,-.285,102,27.43,'fishman','Fishman Park · Gary Wright Field');
 stop('parsons','Parsons Center · Sutcliffe annex',157,143,41,1.26,16,4,[170,142],'Sutcliffe annex · entrance location estimated','https://centre.edu/about/offices/student-health');
 kiosk(-30,504,18,15,4.3,pi/2,'softball-development','Softball Player Development Center');
 kiosk(-99,445,16,11,4.15,pi/2,'athletics-grounds','Athletics Grounds Building');
 const cage=place(-98,463);
 cage.line(arc(0,0,1.24),.22,.18);
 for(let i=0;i<=12;i++){
   const a=.92+i*.37;
   cage.box(4*Math.cos(a),3.5,4*Math.sin(a),.11,7,.11,steel);
 }
}
