// Local axes in metres. +Z faces the east lawn, +X points along the facade.
// Nominal extents come from OSM 862174546 projected into the facade frame.
// Bay spacing, mouldings and concealed roof junctions are photo estimates.
export const oldPlan = {width:43.08, depth:22.24, front:7.77, back:-8.02, wingBack:-6.84,
  eastColumns:[-9.73,-5.88,-2.04,2.04,5.88,9.73], westColumns:[-4.42,-2.87,2.87,4.42]};

export function buildOldCentre(box,{eave=8.3,peak=12.1,frontDrop=.62,rearDrop=.19}={}){
  const {front,back,wingBack,eastColumns,westColumns}=oldPlan;
  const stone='#d9d0bc',white='#f6f2e6',roof='#626e72',edge='#41474a',glass='#354851',iron='#332e28';
  const clay=['#a36b56','#a97159','#ae745d','#b4785e','#9e6955','#a97259'];
  let seed=1870;
  const brick=()=>clay[((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>12)%clay.length];
  const audit={openings:[],columns:[],chimneys:[],eave,peak,wingPeak:eave+.55*(peak-eave)};
  const ledge=(x,y,z,w,h,d,c=white)=>box(x,y,z,w,h,d,c);
  // Split each course at the actual reveals. No wall or backing plane behind a sash.
  function face(z,side,left,right,top,holes=[],bottom=0,end=false){
    const put=(x,y,offset,w,h,d,c)=>end?box(z+side*offset,y,x,d,h,w,c):box(x,y,z+side*offset,w,h,d,c);
    const spans=holes.map(([x,y,w,h,kind])=>({x,y,w,h,kind,l:x-w/2,r:x+w/2,t:y+h}));
    for(const o of spans) audit.openings.push({...o,z,side,end});
    const cuts=[...new Set([bottom,top,...spans.flatMap(o=>[o.y,o.t])])].sort((a,b)=>a-b);
    for(let j=1;j<cuts.length;j++){
      const lo=cuts[j-1],hi=cuts[j];
      const gaps=spans.filter(o=>o.y<hi&&o.t>lo).sort((a,b)=>a.l-b.l);
      let start=left;
      for(const gap of [...gaps,{l:right}]){
        if(gap.l-start>.001)put((gap.l+start)/2,(hi+lo)/2,-.197,gap.l-start,hi-lo,.27,'#885d4b');
        start=gap.r;
      }
    }
    const n=Math.ceil((top-bottom)/.135),dy=(top-bottom)/n;
    for(let j=0;j<n;j++){
      const low=bottom+j*dy,high=low+dy;
      const gaps=spans.filter(o=>o.y<high-.001&&o.t>low+.001).sort((a,b)=>a.l-b.l);
      let a=left;
      for(const gap of [...gaps,{l:right}]){
        for(let u=a;u<gap.l-.005;){
          const b=Math.min(gap.l,u+((u===left&&j%2) ? .16 : .32));
          if(b-u>.012)put((u+b)/2,(low+high)/2,-.03,b-u-.008,dy-.008,.07,brick());
          u=b;
        }
        a=gap.r;
      }
    }
    function sash(x,y,w,h,cols,rows){
      put(x,y+h/2,-.172,w,h,.055,glass);
      for(let i=0;i<=cols;i++)put(x-w/2+w*i/cols,y+h/2,-.108,i&&i<cols ? .027 : .083,h,.09,white);
      for(let i=0;i<=rows;i++)put(x,y+h*i/rows,-.096,w,i===0||i===rows||i===Math.ceil(rows/2) ? .078 : .029,.085,white);
    }
    function fan(x,y,w,h){
      // Elliptical transom with radial muntins, assembled from short rotated strips.
      const rx=w/2,ry=h;
      for(let i=0;i<40;i++){
        const u=(i+.5)/20-1,H=ry*Math.sqrt(1-u*u);
        put(x+u*rx,y+H/2,-.17,w/40+.001,H,.06,glass);
        put(x+u*rx,y+(H+h)/2,-.14,w/40+.001,h-H,.09,white);
      }
      for(let i=0;i<=30;i++){
        const a=Math.PI*i/30,dx=rx*Math.cos(a),dy=ry*Math.sin(a);
        box(x+dx,y+dy,z+side*.015,Math.hypot(rx*Math.sin(a),ry*Math.cos(a))*.114,.106,.16,white,Math.atan2(ry*Math.cos(a),-rx*Math.sin(a)));
        if(i%3===0)box(x+dx/2,y+dy/2,z-side*.092,Math.hypot(dx,dy),.033,.055,white,a===0?0:Math.atan2(dy,dx));
      }
    }
    for(const {x,y,w,h,kind} of spans){
      const door=kind==='entry'||kind==='wingDoor'||kind==='westDoor';
      const arch=kind==='entry'||kind==='westFan';
      const head=arch ? .76 : 0;
      for(const s of [-1,1])put(x+s*(w/2-.035),y+h/2,-.067,.1,h,.245,white);
      if(!arch)put(x,y+h,-.03,w+.11,.096,.19,white);
      if(!door)put(x,y-.055,.01,w+.2,.115,.34,stone);
      if(arch)fan(x,y+h-head,w,head);
      if(door){
        const dw=kind==='wingDoor'?w-.12:1.52;
        const dh=kind==='entry'?2.52:h;
        put(x,y+dh/2,-.188,dw,dh,.13,stone);
        for(const s of [-1,1]){
          put(x+s*dw*.25,y+dh/2,-.104,dw*.5-.035,dh-.036,.052,white);
          for(const k of [.25,.74])put(x+s*dw*.25,y+dh*k,-.071,dw*.5-.19,dh*.4,.027,'#e9e3d5');
          put(x+s*.072,y+1.04,-.02,.052,.16,.07,'#856434');
        }
        if(w>dw+.2)for(const s of [-1,1])sash(x+s*(w+dw)/4,y,(w-dw)/2,h-head,2,7);
        if(arch)sash(x,y+dh,dw,h-head-dh,6,2);
        else {
          for(const s of [-1,1])put(x+s*(w/2+.115),y+h/2,.08,.22,h,.23,white);
          put(x,y+h+.18,.1,w+.5,.35,.32,white);
          put(x,y+h+.398,.13,w+.73,.1,.48,stone);
        }
      }else if(kind==='triple'||arch){
        for(const s of [-1,1])sash(x+s*w*.371,y,w*.25,h-head,2,5);
        sash(x,y,w*.495,h-head,4,5);
      }else sash(x,y,w,h,4,h>2?7:5);
    }
  }
  function endWall(x,z1,z2,y1,y2){
    const n=Math.ceil((y2-y1)/.14),dy=(y2-y1)/n;
    box(x,(y1+y2)/2,(z1+z2)/2,.23,y2-y1,z2-z1,'#885d4b');
    for(let j=0;j<n;j++)for(let z=z1;z<z2-.01;){
      const b=Math.min(z2,z+(j%2&&z===z1 ? .16 : .32));
      box(x+Math.sign(x)*.107,y1+(j+.5)*dy,(b+z)/2,.054,dy-.009,b-z-.008,brick());z=b;
    }
  }
  const east=[],west=[];
  for(const s of [-1,1]){
    for(const u of [12.45,15.77,19.12]){
      east.push([s*u,4.96,1.24,1.73,'sash'],u===15.77?[s*u,0,1.45,2.62,'wingDoor']:[s*u,1.06,1.24,2.25,'sash']);
      if(u===15.77)for(let j=0;j<4;j++){
        const h=1.12-j*.15;
        ledge(s*u,h/2-1.12,front+.18+j*.285,1.97,h,.3,stone);
      }
    }
    for(const u of [10.36,14.12,17.47,21.05]){
      const stop=eave-1.13;
      for(let k=0;k<51;k++)for(let j=0;j<2;j++){
        const cut=k%2 ? .43 : .27,w=j ? .7-cut : cut;
        ledge(s*u-.35+(j?cut:0)+w/2,stop*(k+.5)/51,front+.061,w-.008,stop/51-.006,.19,brick());
      }
      ledge(s*u,stop+.044,front+.095,.87,.16,.33);
    }
    for(const y of [1.05,5.09]){
      east.push([s*6.08,y>4?4.63:y,2.85,y>4?2.08:2.3,'triple']);
      west.push([s*6.65,y,2.92,2.22,'triple']);
    }
    const upper=[],lower=[];
    for(const u of [12.6,16,19.4]){
      upper.push([s*u,4.96,1.22,1.66,'sash']);
      lower.push([s*u,1.04,1.22,2.18,'sash']);
    }
    const l=s<0?-21.54:10.28,r=s<0?-10.28:21.54;
    face(wingBack,-1,l,r,3.84,lower);
    face(-1.5,-1,l,r,eave-.4,upper,3.84);
    // Sash on the return of the low addition. The opposite side is inferred.
    face(s*21.54,s,wingBack,front,3.84,[[-4.36,1.04,1.15,2.18,'sash']],0,true);
    ledge(s*21.54,3.71,(wingBack-1.5)/2,.31,.24,5.35);
    ledge(s*21.54,eave-.24,(front-1.5)/2,.39,.4,9.65);
    for(const v of [front-.18,wingBack+.16]){
      const h=v>0?eave-.39:3.75;
      ledge(s*21.59,h/2,v,.104,h,.106,edge);
    }
    endWall(s*21.42,-1.5,front,3.84,eave-.21);
    endWall(s*10.16,back,-1.5,0,eave);
    ledge(s*15.91,3.86,-4.21,11.32,.27,5.66,roof);
    ledge(s*15.91,3.71,wingBack-.07,11.33,.23,.27);
    ledge(s*15.91,eave-.29,-1.5,11.45,.51,.43);
  }
  east.push([0,0,2.9,3.95,'entry'],[0,4.63,2.85,2.08,'triple']);
  west.push([0,0,2.54,2.86,'westDoor'],[0,4.12,2.96,2.95,'westFan']);
  face(front,1,-21.54,21.54,eave-.26,east);
  face(back,-1,-10.28,10.28,eave-.22,west);
  // Continuous plinth ties the modeled outline to the descending terrain.
  for(const [w,z,d] of [[43.06,.46,14.59],[20.55,-7.41,1.21]])
    ledge(0,-.69,z,w,1.38,d,'#988573');
  ledge(0,-.04,front,43.05,.08,.28,stone);
  function frieze(w,z,y,count,side){
    ledge(0,y-.52,z,w,1.04,.45,'#e3dece');
    ledge(0,y-.78,z+side*.09,w+.1,.075,.47,stone);
    ledge(0,y-.12,z,w+.35,.21,.77);
    ledge(0,y+.016,z,w+.38,.07,.79,edge);
    for(let i=0;i<count;i++){
      const x=(i/(count-1)-.5)*(w-.58);
      for(let k=-1;k<=1;k++)ledge(x+k*.126,y-.463,z+side*.249,.084,.45,.092);
      for(let k=-2;k<=2;k++)ledge(x+k*.081,y-.863,z+side*.242,.047,.075,.095);
    }
  }
  frieze(43.34,front,eave,35,1);
  ledge(0,eave-.14,front+.18,43.52,.138,.48,stone);
  ledge(0,eave-.19,back,20.77,.33,.52);
  // The long centre ridge and two lower, hip-ended wing roofs are distinct.
  function pitched(x,w,z1,z2,base,ridge,hip=0){
    const n=Math.ceil((ridge-base)/.084),dy=(ridge-base)/n;
    for(let i=0;i<n;i++){
      const t=i/n;
      ledge(x-hip*t*2.23,base+dy*(i+.5),(z1+z2)/2,w-Math.abs(hip)*4.46*t,dy+.001,(z2-z1)*(1-t),roof);
    }
    ledge(x-hip*2.23,ridge,(z1+z2)/2,w-Math.abs(hip)*4.46,.1,.22,edge);
  }
  pitched(0,20.81,back-.38,front+.42,eave,peak);
  for(const s of [-1,1]){
    pitched(s*16,11.75,-1.94,front+.39,eave-.054,audit.wingPeak,s);
    // Exposed brick gables, with a louver at each attic end.
    const rise=peak-eave,depth=front-back,mid=(front+back)/2;
    for(let j=0;j<36;j++){
      const height=rise/36;
      ledge(s*10.42,eave+(j+.5)*height,mid,.16,height+.002,depth*(1-j/36),brick());
    }
    for(let j=-5;j<=5;j++){
      const w=.98*Math.sqrt(1-(j/5.5)**2);
      ledge(s*10.55,peak-1.43+j*.074,mid,.107,.059,w,white);
    }
    for(const [u,z,top] of [[9.92,3.44,peak+.68],[9.92,-3.52,peak+.68],[20.68,2.9,audit.wingPeak+.87]]){
      const x=s*u;
      audit.chimneys.push([x,z,top]);
      box(x,(top+eave-1)/2,z,.8,top-eave+1,1.02,'#905c47');
      for(let j=0;j<16;j++)box(x,top-.064-j*.125,z,.825,.116,1.045,brick());
      box(x,top+.041,z,.915,.095,1.12,'#80513e');
    }
  }
  function portico(side,columns,w,start,drop){
    const z=side*10.62,faceZ=side*11.12,y=eave+(side===1 ? .47 : -.32),rise=side===1?2.72:2.15;
    const depth=Math.abs(faceZ-start);
    ledge(0,-.61,(faceZ+start)/2,w,1.22,depth,stone);
    const stairs=Math.max(1,Math.round(drop/.158));
    for(let j=0;j<stairs;j++){
      const h=1.15-drop*j/stairs;
      ledge(0,h/2-1.15,faceZ+side*(.155+j*.31),side===1?4.55:5.3,h,.311,stone);
    }
    for(const x of columns){
      audit.columns.push([x,z]);
      // Merge contiguous voxels across the shaft, preserving the stepped taper.
      const shaft=y-1.33;
      for(let j=0;j<14;j++){
        const r=.515-.077*j/13;
        for(let k=-6;k<=6;k++){
          const d=k*.075;
          if(Math.abs(d)>=r)continue;
          const width=Math.round(Math.sqrt(r*r-d*d)*28)/14;
          if(width>0)ledge(x,shaft*(j+.5)/14,z+d,width,shaft/14+.001,.075,white);
        }
      }
      for(const [offset,width,h] of [[.035,.95,.07],[.133,1.055,.13],[.24,1.17,.115]])
        ledge(x,shaft+offset,z,width,h,width,white);
    }
    ledge(0,y-.55,(start+faceZ)/2,w,1.02,depth);
    frieze(w,faceZ,y,side>0?16:9,side);
    const span=w+.64;
    // Stepped roof with projecting white raking cornices and a solid tympanum.
    for(let k=0;k<42;k++){
      const width=span*(1-k/42),h=rise/42;
      ledge(0,y+(k+.5)*h,start/2,width,h+.001,Math.abs(start)+.1,roof);
      ledge(0,y+(k+.5)*h,(start+faceZ)/2,width,h+.001,depth,roof);
      ledge(0,y+(k+.5)*h,faceZ+side*.08,width,h+.001,.19,white);
    }
    for(const s of [-1,1])for(const [off,c,h] of [[0,white,.19],[.12,edge,.059],[-.19,stone,.075]]){
      box(s*span/4,y+rise/2+off,faceZ+side*.239,Math.hypot(span/2,rise),h,.38,c,-s*Math.atan2(rise,span/2));
    }
    // Hanging lantern centered on the arch.
    const lz=(start+faceZ)/2;
    ledge(0,y-1.69,lz,.044,1.29,.044,iron);
    ledge(0,y-2.31,lz,.5,.125,.5,iron);
    ledge(0,y-2.67,lz,.39,.62,.39,'#decb9f');
    for(const x of [-.196,.196])for(const v of [-.196,.196])ledge(x,y-2.67,lz+v,.032,.64,.032,iron);
    ledge(0,y-3,lz,.44,.085,.44,iron);
  }
  portico(1,eastColumns,20.6,front,frontDrop);
  portico(-1,westColumns,9.94,back,rearDrop);
  return audit;
}
