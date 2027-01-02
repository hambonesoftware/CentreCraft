import {cutWall,glazing} from './facade.mjs';

const trim=0xf1ecdf,stone=0xd3c7b4,sash=0xe1e1d9,glass=0x384955,iron=0x343435,
      roof=0x656567,bronze=0xb99052;
const layouts={
 caldwell:{names:['ACHESON HOUSE','CALDWELL HOUSE'],rear:[2,1],bays:[1,4,2]},
 cheek:{names:['CHEEK HOUSE','EVANS HOUSE'],rear:[3,2],bays:[2,5,2]},
 yerkes:{names:['YERKES HOUSE','YERKES HOUSE'],rear:[6,5],bays:[2,3,2]}
};
const row=(a,b,n)=>Array.from({length:n},(_,i)=>a+(i+.5)*(b-a)/n);

// Wall coordinates increase to the right seen from the main walk.
// The map splits each long front wherever a path reaches a doorway.
export function buildQuad(kit){
 const {n,plan,face,brick,edge,world,audit:a,peak,grade}=kit;
 const nevin=n.profile.key==='nevin',h=n.height,rise=peak||(nevin?2.9:2.45);
 const left=-edge.len/2,right=-left,X=i=>plan[i][0],Z=i=>plan[i][1];
 const entries=plan.slice(edge.i,edge.end).map(p=>p[0]);
 const sill=nevin?.215:.43;
 // Sample the wall runs, including the low point between surveyed
 // corners. Set a common footing below the lowest sampled grade.
 let lowest=0;
 for(let i=1;i<plan.length;i++){
   const [x,z]=plan[i-1],[u,v]=plan[i],samples=Math.ceil(Math.hypot(u-x,v-z));
   for(let j=0;j<=samples;j++)lowest=Math.min(lowest,grade(x+(u-x)*j/samples,z+(v-z)*j/samples));
 }
 const courses=Math.ceil((.24-lowest)/.138),footing=-courses*.138;
 Object.assign(a,{entrance:world(entries[0],0),porches:0,panels:0,basement:0,balusters:0,
   footing,roofRuns:nevin?2:1,peak:h+rise+.1,dormers:0,stacks:0,rearExits:[],landings:[]});
 n.porches=[];
 // Reveal edges, backing leaf and glass all use the same rectangles.
 function shell(side,at,l,r,holes){
   const put=face(side,at),mid=(l+r)/2;
   // Continue masonry down to the terrain rather than leaving a tall
   // concrete band visible on the lower stretches of the lawn.
   put(mid,footing/2,-.069,r-l,-footing,.24,0x79564a);
   for(let k=0;k<courses;k++){
     const count=Math.ceil((r-l)/.33),w=(r-l)/count;
     const shift=(k%2)*w*.5;
     for(let j=0;j<=count;j++){
       const lo=Math.max(l,l+j*w-shift),hi=Math.min(r,l+(j+1)*w-shift);
       if(hi-lo>.01)put((hi+lo)/2,-(k+.5)*.138,.065,hi-lo-.008,.13,.065,brick());
     }
   }
   const cuts=cutWall(put,l,r,0,h,holes,brick,nevin?0x815041:0x916451);
   for(const o of cuts){
     if(o.l<l||o.r>r||o.y<0||o.t>h||cuts.some(q=>q!==o&&o.r>q.l+.001&&o.l<q.r-.001&&o.t>q.y+.001&&o.y<q.t-.001))
       throw Error(n.profile.key+' overlapping or out-of-range bay at '+[side,at,o.x,o.y]);
     const {x,y,w,h:height,kind}=o;
     if(kind==='entry'||kind==='exit'){
       doorway(put,x,y,w,height,kind==='entry'&&nevin,a);
       continue;
     }
     a.windowOpenings++;
     const low=kind==='basement',paired=kind==='pair';
     if(low)a.basement++;
     glazing(put,sash,glass)(x,y,w,height,low||paired?2:nevin?3:1,low?1:nevin?6:2);
     if(paired||low)put(x,y+height/2,-.044,.115,height,.142,sash);
     for(const s of [-1,1])put(x+s*w/2,y+height/2,-.047,.104,height+.14,.235,trim);
     put(x,y-.056,.016,w+.22,.128,.285,nevin?stone:trim);
     put(x,y+height+.033,-.028,w+.16,.091,.238,trim);
   }
   for(const [dy,t,d,c] of [[-.235,.215,.35,trim],[-.115,.106,.48,trim],[.025,.149,.72,sash],[.134,.073,.84,iron]])
     put(mid,h+dy,.027,r-l+d-.24,t,d,c);
   for(const u of [l+.195,r-.195]){
     put(u,h/2-.086,.083,.095,h-.18,.109,nevin?iron:stone);
     put(u,h-.14,.196,.124,.17,.285,iron);
     for(const y of [.57,3.58,6.59,9.11])put(u,y,.105,.117,.067,.121,iron);
   }
   return put;
 }
 function steps(put,x,z,level,depth,width,back=false){
   const sign=back?1:-1,run=back?.253:.319;
   let count=2,drop;
   for(let i=0;i<5;i++){
     drop=Math.max(.105,level-grade(x,z+sign*(depth+count*run))-.073);
     count=Math.ceil(drop/.162);
   }
   const rise=drop/count;
   a.landings.push({x,back,count,rise});
   function tread(offset,d,top,w,base){
     const bottom=Math.min(footing,top-.154);
     put(x,(bottom+top)/2,offset,w,top-bottom,d+.004,base);
     put(x,top-.058,offset,w+.085,.12,d+.051,stone);
   }
   tread(depth/2,depth,level,width,nevin?0x854537:0xb0a497);
   const clear=back?width:nevin?2.57:width-.24;
   for(let i=0;i<count;i++)tread(depth+(i+.5)*run,run,level-i*rise,clear,0xb6a693);
   if(!nevin&&(!back||count>3)){
     for(const s of [-1,1]){
       const u=x+s*(width/2-.09);
       for(let j=0;j<(back?5:14);j++)put(u,level+.445,.085+j*(depth-.17)/(back?4:13),.033,.895,.04,iron);
       for(const y of [.109,.893])put(u,level+y,depth/2,.072,.075,depth,iron);
       for(let j=0;j<=count;j++){
         const t=depth+j*run,top=level-j*rise;
         if(j===0||j===count)put(u,top+.437,t,.073,.93,.073,iron);
         if(j<count)for(let k=0;k<7;k++)put(u,top+.89-k*rise/7,t+k*run/7,.073,.076,.062,iron);
       }
     }
   }
 }
 const tools={...kit,a,h,rise,entries,left,right,sill,shell,steps,X,Z};
 if(nevin)nevinHall(tools);
 else pairedHouses(tools,layouts[n.profile.key]);
 n.expandedAudit={...a,entrance:true,doors:entries.map(x=>world(x,0)),porchColumns:a.columns,style:n.profile.style};
}

function doorway(put,x,y,w,h,arch,a){
 a.doors++;
 const r=w/2,transom=arch?.47:.324,top=y+h-transom;
 put(x,y+(h-transom)/2,-.17,w,h-transom,.093,glass);
 for(const dx of [-r,-.563,.563,r])put(x+dx,(y+top)/2,-.031,.126,top-y,.233,trim);
 for(const s of [-1,1]){
   put(x+s*(r+.56)/2,y+.468,-.047,r-.55,.932,.174,trim);
   if(r>.8)put(x+s*(r+.56)/2,y+.49,.05,r-.727,.645,.056,sash);
 }
 put(x,y+.48,-.022,1.05,.966,.163,trim);
 for(const dx of [-.255,.255]){
   put(x+dx,y+.476,.073,.357,.694,.037,stone);
   put(x+dx,y+.475,.096,.312,.639,.025,trim);
 }
 if(arch){
   a.arches++;
   put(x,top-.76,-.045,1.07,1.52,.192,trim);
   for(const dx of [-.259,.259])for(const dy of [.39,1.12]){
     put(x+dx,top-dy,.06,.368,.56,.042,stone);
     put(x+dx,top-dy,.091,.307,.504,.028,trim);
   }
   for(let i=0;i<22;i++){
     const f=(i+.5)/22,half=r*Math.sqrt(1-f*f),yy=top+transom*f;
     put(x,yy,-.152,2*half,transom/22+.002,.082,0x302e29);
     for(const s of [-1,1])put(x+s*(r+half)/2,yy,-.04,r-half,transom/22+.003,.223,trim);
   }
 }else glazing(put,trim,glass)(x,top,w,transom,4,1);
 for(const yy of [y+.048,y+.96,top,y+h])put(x,yy,-.003,w+.15,.102,.241,trim);
 put(x-.458,y+1.055,.101,.088,.387,.089,bronze);
 put(x-.458,y+1.017,.173,.069,.115,.091,iron);
}

function porch({n,world,face,box,column,inscription,steps,sill,a},x,name,nevin=false){
 const put=face('front',0),w=nevin?4.66:3.46,d=nevin?2.48:2.09;
 const y=nevin?3.73:3.32;
 a.porches++;
 n.porches.push([[x-w/2,0],[x+w/2,0],[x+w/2,-d],[x-w/2,-d]].map(p=>world(...p)));
 steps(put,x,0,sill,d,w);
 for(const s of [-1,1]){
   const u=x+s*(w/2-.316);
   put(u,(y+sill)/2,.116,.36,y-sill,.285,trim);
   for(const offset of nevin?[.303,.875]:[.38]){
     const cx=x+s*(w/2-offset),radius=nevin?.163:.208;
     column(cx,-d+.305,sill,y,radius);
     if(!nevin)for(let j=-3;j<=3;j++){
       const angle=j*.355;
       put(cx+Math.sin(angle)*radius*.93,(sill+y)/2,d-.305+Math.cos(angle)*radius*.945,.022,y-sill-.45,.024,stone);
     }
   }
 }
 for(const [dy,t,extra,color] of [[0,.121,.08,sash],[.201,.318,.015,trim],[.383,.083,.169,stone],[.477,.139,.283,trim]]){
   put(x,y+dy,d/2,w+extra,t,d+extra,color);
 }
 inscription(name,y+.197,-d-.036,nevin?.027:.024,x,iron);
 put(x,y-.088,d*.56,.36,.059,.246,0xf6e8b5);
 if(nevin){
   put(x,y+.592,d/2,w+.48,.109,d+.48,iron);
   const level=y+.65;
   for(const s of [-1,1]){
     put(x+s*(w/2-.34),level+.493,d-.17,.691,.986,.396,trim);
     put(x+s*(w/2-.34),level+.994,d-.17,.773,.107,.487,trim);
     for(const v of row(.11,d-.38,10)){
       put(x+s*(w/2-.17),level+.464,v,.073,.903,.074,trim);
       put(x+s*(w/2-.17),level+.357,v,.107,.357,.102,sash);
       a.balusters++;
     }
     for(const t of [.08,.93])put(x+s*(w/2-.17),level+t,d/2,.146,.129,d,trim);
   }
   for(const u of row(x-w/2+.69,x+w/2-.69,16)){
     put(u,level+.451,d-.17,.079,.894,.095,trim);
     put(u,level+.396,d-.17,.12,.29,.119,sash);
     a.balusters++;
   }
   for(const t of [.072,.918])put(x,level+t,d-.17,w-.84,.119,.158,trim);
 }else{
   a.gables++;
   const top=y+.558;
   for(let i=0;i<18;i++){
     const r=(w+.34)*(1-i/18)/2,yy=top+i*.055;
     put(x,yy,d/2,2*r,.056,d+.32,trim);
     for(const s of [-1,1]){
       put(x+s*r,yy,d/2,.224,.057,d+.56,roof);
       put(x+s*(r-.083),yy,d+.231,.217,.057,.187,sash);
     }
   }
   for(let i=-8;i<=8;i++){
     const chord=Math.sqrt(1-(i/8.5)**2);
     put(x,top+.39+i*.022,d+.188,.569*chord,.023,.081,stone);
     if(Math.abs(i)<7)put(x,top+.39+i*.022,d+.239,.421*chord,.023,.039,i%3===0?0x686664:iron);
   }
 }
}

// The east window grid is offset from the paired porch columns. The
// south return has a longer basement run visible in the 1968 photograph.
function nevinHall(kit){
 const {left:l,right:r,X,Z,h,rise,entries:[door],shell,hip,a,box}=kit;
 const inner=X(0),depth=Z(1),cross=Z(6),fh=(h-1.13)/3;
 function elevation(side,z,lo,hi,centers,front=false){
   const holes=[];
   for(const [i,x] of centers.entries()){
     for(let j=0;j<3;j++){
       if(front&&j===0&&Math.abs(x-door)<2.43)continue;
       const u=front&&j===0&&i===0?door-3.42:x;
       holes.push([u,1.13+(j+.184)*fh,1.21,fh*.59,'sash']);
     }
     if((i%2===0||side==='left')&&(!front||Math.abs(x-door)>4.62))holes.push([x,.098,1.151,.782,'basement']);
   }
   if(front)holes.push([door,.215,2.103,2.96,'entry']);
   const put=shell(side,z,lo,hi,holes);
   for(const [from,to] of front?[[lo,door-1.29],[door+1.29,hi]]:[[lo,hi]]){
     put((from+to)/2,1.063,.032,to-from,.101,.294,0x834436);
   }
   if(front)for(const s of [-1,1]){
     put(door+s*1.191,1.697,.073,.26,2.98,.355,trim);
     put(door+s*1.191,.387,.184,.342,.34,.361,sash);
     put(door+s*1.191,3.116,.154,.371,.199,.411,trim);
   }
 }
 elevation('front',0,l,r,row(l+.62,r-.62,9),true);
 elevation('left',l,0,depth,row(.37,depth-.37,11));
 elevation('back',depth,l,inner,row(l,inner,4));
 elevation('right',inner,cross,depth,row(cross+.18,depth-.2,6));
 elevation('back',cross,inner,r,row(inner+.08,r-.13,5));
 elevation('right',r,0,cross,row(0,cross,4));
 porch(kit,door,'NEVIN HALL',true);
 // Hip intersections share the same measured ridge elevation.
 hip(l-.438,r+.438,-.43,cross+.43,h+.09,rise,0x747679);
 hip(l-.438,inner+.438,-.43,depth+.44,h+.105,rise-.015,0x747679);
 for(const [x,z] of [[l+1.11,depth-11.21],[inner-1.27,depth-1.23]]){
   const top=h+rise*.78;
   box(x,(h+top)/2,z,.88,top-h,1.14,0x90503c);
   box(x,top-.134,z,.98,.19,1.27,0xb0704f);
   box(x,top,z,1.06,.13,1.31,stone);
   for(const s of [-1,1])box(x,top+.101,z+s*.28,.337,.103,.368,iron);
   a.stacks++;
 }
 for(const x of [l+8.8,r-11.8,r-7.4]){
   const v=cross*.704;
   box(x,h+rise*.561,v,.207,1.146,.207,iron);
   box(x,h+rise*.561+.593,v,.31,.086,.31,stone);
   a.vents++;
 }
}

function pairedHouses(kit,spec){
 const {n,h,peak,box,left:l,right:r,a,entries,shell,X,Z,steps,world}=kit;
 const depth=Math.max(...n.p.map((_,i)=>Z(i)));
 const exits=spec.rear.map(X),floor=(h-.415)/3;
 const color=n.profile.key==='yerkes'?0x626567:0x666765;
 function run(side,z,left,right,doors,counts){
   const holes=[],frames=[],back=side==='back';
   const limits=[left,...doors,right];
   function light(x,w,start=0){
     const bottom=.514+.154*floor,height=floor*.624;
     for(let j=start;j<3;j++){
       const y=bottom+j*floor;
       const clip=start&&!back&&j===1?Math.max(0,4.99-y):0;
       holes.push([x,y+clip,w,height-clip,w>1.4?'pair':'single']);
       if(j>start)frames.push([x,y-floor+height,y,w]);
     }
     if(!start)frames.push([x,.145,bottom,w]);
   }
   for(let i=0;i<counts.length;i++){
     const lo=limits[i]+(i?1.89:.395),hi=limits[i+1]-(i<doors.length?1.89:.395);
     const span=(hi-lo)/counts[i];
     for(const x of row(lo,hi,counts[i]))light(x,Math.min(2.196,span*.648));
   }
   for(const u of doors){
     const y=back?.134:kit.sill;
     holes.push([u,y,back?1.4:1.872,2.542,back?'exit':'entry']);
     light(u,1.098,1);
     if(back)a.rearExits.push(world(u,z));
   }
   const put=shell(side,z,left,right,holes);
   for(const [u,y,t,w] of frames){
     const high=t-y;
     put(u,(y+t)/2,.012,w+.124,high,.127,sash);
     put(u,(y+t)/2,.079,w-.218,high-.223,.04,trim);
     for(const side of [-1,1]){
       put(u+side*(w/2-.077),(y+t)/2,.099,.069,high-.171,.07,trim);
       put(u,(y+t)/2+side*(high/2-.093),.099,w-.092,.081,.076,trim);
     }
     a.panels++;
   }
   if(back)for(const u of doors){
     put(u,2.902,.296,2.27,.165,1.36,stone);
     put(u,3.019,.296,2.33,.091,1.399,iron);
     steps(put,u,z,.134,.64,1.957,true);
   }
 }
 run('front',0,l,r,entries,spec.bays);
 run('back',depth,l,r,exits,spec.bays);
 for(const [side,x] of [['left',l],['right',r]]){
   const holes=[];
   for(const u of [depth*.248,depth*.753])for(let j=0;j<3;j++)holes.push([u,.51+(.154+j)*floor,1.098,.624*floor,'single']);
   shell(side,x,0,depth,holes);
 }
 entries.forEach((x,i)=>porch(kit,x,spec.names[i]));
 // The gable walls continue up to the rake. Both roof skins and dormers
 // use the same slope so their intersections follow the survey heights.
 const rise=peak||2.32,runToRidge=depth/2+.413,slope=rise/runToRidge;
 const count=Math.ceil(rise/.076),t=rise/count,d=runToRidge/count;
 for(let i=0;i<count;i++){
   const y=h+.093+(i+.5)*t,span=runToRidge-(i+.5)*d;
   for(const side of [-1,1]){
     box(0,y,depth/2+side*span,r-l+.742,t+.059,d+.023,color);
     box(side*(r-.085),y,depth/2,.256,t+.002,span*2,0xa85b40);
     for(const s of [-1,1])box(side*(r+.27),y-.096,depth/2+s*span,.17,t+.148,d+.034,sash);
   }
 }
 box(0,h+.092+rise,depth/2,r-l+.79,.147,.281,0x87878a);
 a.peak=h+rise+.166;
 // Narrow projecting fronts, paired with broad shed returns at the rear.
 for(const x of entries){
   const half=.976,top=rise*.625;
   for(let j=0;j<18;j++){
     const f=j/18,halfWidth=half*(1-f),len=top*(j+1)/18/slope+.21,y=h+.099+(j+.5)*top/18;
     box(x,y,-.322,halfWidth*2,top/18+.002,.146,trim);
     for(const s of [-1,1])box(x+s*halfWidth,y,len/2-.432,.187,top/18+.042,len,color);
   }
   for(let j=0;j<6;j++)box(x,h+.346+j*.093,-.417,.81-j*.082,.062,.083,iron);
   a.dormers++;
 }
 for(const x of exits){
   const width=7.39,projection=.668,run=runToRidge*.59;
   // Fascia and triangular cheeks close the small shed over the stairs.
   box(x,h-.016,depth+projection-.069,width,.29,.145,stone);
   for(let i=0;i<26;i++){
     const f=(i+.5)/26,y=h+.15+rise*.59*f;
     const v=depth+projection-(run+projection)*f;
     box(x,y,v,width,rise*.59/26+.034,(run+projection)/26+.049,color);
     const base=h-.04+slope*Math.max(0,depth+.413-v);
     for(const s of [-1,1])box(x+s*(width/2-.082),(y+base)/2,v,.139,y-base,(run+projection)/26+.005,stone);
   }
   const z=depth-run*.74,base=h+rise*.26;
   box(x,base+.56,z,.27,1.17,.29,iron);
   box(x,base+1.16,z,.398,.132,.427,stone);
   a.vents++;
 }
}
