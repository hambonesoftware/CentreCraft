// With a textured finish the courses come from the surface, so each stretch of
// wall is one panel in the average brick colour instead of thousands of bricks.
let whole=false;
export function flatWalls(on){whole=on;}
export function blended(brick){
  const seen=new Set();for(let i=0;i<40;i++)seen.add(brick());
  const rgb=[...seen].map(c=>typeof c==='string'?parseInt(c.slice(1),16):c);
  const mean=s=>Math.round(rgb.reduce((t,c)=>t+(c>>s&255),0)/rgb.length);
  return mean(16)<<16|mean(8)<<8|mean(0);
}
// The solid parts of a wall, as bands between the edges of its openings.
export function panels(spans,left,right,bottom,top,lay){
  const cuts=[...new Set([bottom,top,...spans.flatMap(o=>[o.y,o.t])])].sort((a,b)=>a-b);
  for(let j=1;j<cuts.length;j++){
    const lo=cuts[j-1],hi=cuts[j];
    const gaps=spans.filter(o=>o.y<hi&&o.t>lo).sort((a,b)=>a.l-b.l);
    let start=left;
    for(const gap of [...gaps,{l:right}]){
      if(gap.l-start>.001)lay((gap.l+start)/2,(hi+lo)/2,gap.l-start,hi-lo);
      start=gap.r;
    }
  }
}

// Distances in metres. Each wall uses horizontal station, elevation and
// outward offset. The masonry and glass share the same opening rectangles.
export function cutWall(put,left,right,bottom,top,holes,brick,mortar){
    const spans=holes.map(([x,y,w,h,kind])=>({x,y,w,h,kind,l:x-w/2,r:x+w/2,t:y+h}));
    if(whole){
      const color=blended(brick);
      panels(spans,left,right,bottom,top,(u,y,w,h)=>put(u,y,-.1635,w,h,.337,color));
      return spans;
    }
    panels(spans,left,right,bottom,top,(u,y,w,h)=>put(u,y,-.197,w,h,.27,mortar));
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
    return spans;
}

export function glazing(put,white,glass){
  return function sash(x,y,w,h,cols,rows){
      put(x,y+h/2,-.172,w,h,.055,glass);
      for(let i=0;i<=cols;i++)put(x-w/2+w*i/cols,y+h/2,-.108,i&&i<cols ? .027 : .083,h,.09,white);
      for(let i=0;i<=rows;i++)put(x,y+h*i/rows,-.096,w,i===0||i===rows||i===Math.ceil(rows/2) ? .078 : .029,.085,white);
    }
}

// Fit the whole plan to the selected facade, including porticoes and returns.
export function fitPlan(points,nx,nz){
 const angle=Math.atan2(nx,nz),c=Math.cos(angle),s=Math.sin(angle);
 const u=points.map(([x,z])=>c*x-s*z),v=points.map(([x,z])=>s*x+c*z);
 const a=(Math.min(...u)+Math.max(...u))/2,b=(Math.min(...v)+Math.max(...v))/2;
 return {x:c*a+s*b,z:-s*a+c*b,angle,width:Math.max(...u)-Math.min(...u),depth:Math.max(...v)-Math.min(...v)};
}

// Orient every wall left to right as viewed from outside. Winding gives a
// reliable normal even on short returns and in the recess of a U-shaped plan.
export function elevations(p){
 const sign=Math.sign(p.slice(1).reduce((s,[x,z],i)=>s+p[i][0]*z-x*p[i][1],0));
 if(!sign)throw Error('Degenerate footprint');
 const walls=[];
 for(let i=1;i<p.length;i++){
   const [x,z]=p[i-1],[u,v]=p[i],len=Math.hypot(u-x,v-z);
   if(len<.001)continue;
   walls.push({i,len,x:(x+u)/2,z:(z+v)/2,nx:sign*(v-z)/len,nz:sign*(x-u)/len});
 }
 return walls;
}

export function chooseFront(p,paths,recipe={}){
 const all=elevations(p);
 if(recipe.frontEdge!=null){
   const wall=all.find(w=>w.i===recipe.frontEdge);
   if(!wall)throw Error('Missing specified entrance edge '+recipe.frontEdge);
   return {...wall,method:'Specified edge'};
 }
 // Path endpoints are stronger entrance cues than roads parallel to the wall.
 const candidates=all.filter(w=>w.len>=2.25);
 for(const wall of candidates){
   const {x,z,nx,nz,len}=wall;
   let nearest=Infinity;
   for(const [u,v] of paths){
     const normal=(u-x)*nx+(v-z)*nz,across=(u-x)*nz-(v-z)*nx;
     if(normal<-.4||normal>12||Math.abs(across)>len/2+.3)continue;
     nearest=Math.min(nearest,Math.hypot(normal,across*.42));
   }
   wall.score=Math.min(len,40)/10+(nearest<10?10-nearest:0);
   wall.method=nearest<10?'Inferred from path':'Inferred from span';
 }
 return candidates.sort((a,b)=>b.score-a.score)[0]||{...all.sort((a,b)=>b.len-a.len)[0],method:'Inferred from span'};
}

function layout(wall,entry,floors,height,design){
 const pitch=height/floors,len=wall.len;
 const bays=design.bays??(len<2.25?0:Math.max(1,Math.round(len/3.05)));
 const holes=[];
 if(design.openings)return design.openings;
 for(let j=0;j<floors;j++)for(let k=0;k<bays;k++){
   const spacing=len/bays,u=(k+.5)*spacing-len/2;
   const door=entry&&j===0&&k===(design.doorBay??Math.floor(bays/2));
   const h=door?Math.min(2.58,pitch-.31):Math.min(1.95,pitch*.55);
   const w=door?Math.min(1.62,spacing-.43):Math.min(1.32,spacing*.52);
   holes.push([u,door?0:j*pitch+(pitch-h)*.57,w,h,door?'door':'sash']);
 }
 return holes;
}

export function validateOpenings(holes,len,h){
 for(const [i,a] of holes.entries()){
   const [x,y,w,t,kind]=a;
   if(![x,y,w,t].every(Number.isFinite)||w<.42||t<.48||y<0||y+t>h-.17||
      Math.abs(x)+w/2>len/2-.115||!['sash','door'].includes(kind)||
      (kind==='door'&&(w<.8||t<1.85||y!==0)))throw Error('Invalid or out-of-bounds opening '+JSON.stringify(a));
   for(const [u,v,d,e] of holes.slice(0,i)){
     if(Math.abs(u-x)<(w+d)/2+.12&&y<v+e+.12&&v<y+t+.12)
       throw Error('Overlapping openings at '+x+', '+y);
   }
 }
}

// Generate the close-up shell only when the building is being inspected or
// approached. One detailed brick course pattern serves Old Centre and this shell.
export function buildExterior(b,n){
 const recipe=n.recipe||{},h=n.height;
 const floors=recipe.floors??Math.max(1,Math.min(8,Math.round(h/3.45)));
 const stone=0xd0bda5,paint=0xece6d7,iron=0x334041;
 const palettes={red:[0xa5624a,0x964f3f,0xa25943,0xb2694c],buff:[0xb59574,0xbe9d77,0xc3a685,0xb69873],
   brown:[0x8f5242,0xa15f4a,0x945640,0x995544]};
 const palette=palettes[recipe.brick||'red'];
 let seed=Number(n.id);
 const brick=()=>palette[((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>12)%palette.length];
 const audit={floors,doors:[],sashes:0,walls:[],masonry:0,columns:0};
 for(const wall of elevations(n.p)){
   const {x,z,nx,nz,i,len}=wall,angle=Math.atan2(nx,nz);
   const put=(u,y,d,w,t,depth,color)=>b.box(x+nz*u+nx*d,y,z-nx*u+nz*d,w,t,depth,color,angle);
   const design=recipe.walls?.[i]||{};
   const holes=layout(wall,i===n.entryEdge,floors,h,design);
   validateOpenings(holes,len,h);
   const spans=cutWall(put,-len/2,len/2,0,h,holes,()=>{audit.masonry++;return brick();},0x805d4b);
   const sash=glazing(put,paint,0x405b65);
   const columns=design.columns||0;
   put(0,h-.076,-.02,len+.17,.15,.52,stone);
   put(0,h-.188,-.03,len+.09,.082,.4,paint);
   let start=-len/2;
   for(const o of [...spans.filter(o=>o.kind==='door').sort((a,b)=>a.l-b.l),{l:len/2}]){
     if(o.l>start)put((o.l+start)/2,.135,-.04,o.l-start,.27,.38,stone);
     start=o.r;
   }
   for(const o of spans){
     const {x:u,w,h:t,y}=o;
     put(u,y+t+.061,.025,w+.21,.12,.26,stone);
     if(o.kind==='sash'){
       sash(u,y,w,t,design.panes??3,t>1.45?5:3);
       put(u,y-.056,.028,w+.24,.11,.34,stone);
       audit.sashes++;
       continue;
     }
     const px=x+u*nz,pz=z-u*nx;
     audit.doors.push({edge:i,x:px,z:pz});
     put(u,t/2,-.16,w,t,.092,iron);
     for(const sign of [-1,1]){
       put(u+sign*(w/2-.045),t/2,-.048,.09,t,.2,paint);
       put(u+sign*w*.228,t*.59,-.099,w*.37,t*.65,.035,0x49616a);
       put(u+sign*.09,t*.44,-.035,.036,.29,.092,0xcda159);
     }
     const depth=columns?1.95:.48,width=Math.min(len-2*Math.abs(u)-.06,w+(columns?1.35:.34));
     const drop=d=>n.baseY-n.groundHeight(px+d*nx,pz+d*nz);
     const steps=Math.max(1,Math.ceil(drop(depth)/.165));
     for(let j=0;j<steps;j++){
       const d=j?depth+(j-.5)*.32:depth/2,top=-Math.max(0,drop(d))*j/steps;
       const bottom=-Math.max(0,drop(d))-.22;
       put(u,(top+bottom)/2,d,width,top-bottom,j?.33:depth+.04,stone);
     }
     if(columns){
       if(width<2.04||t+.28>h)throw Error('Porch lacks clearance');
       put(u,t+.18,depth/2,width+.22,.19,depth+.32,paint);
       for(let k=0;k<columns;k++){
         const at=u+(k/(columns-1)-.5)*(width-.35);
         put(at,t/2+.05,depth-.17,.19,t+.1,.19,paint);
         for(const v of [.12,t-.04])put(at,v,depth-.17,.28,.21,.28,stone);
         audit.columns++;
       }
     }
   }
   audit.walls.push({edge:i,openings:holes.length});
 }
 return audit;
}

export function surveyGround(d){
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 function y(x,z){if(!d)return 0;const u=clamp((x-d.x0)/d.dx,0,d.nx-1),v=clamp((z-d.z0)/d.dz,0,d.nz-1);const i=Math.min(d.nx-2,Math.floor(u)),j=Math.min(d.nz-2,Math.floor(v)),a=u-i,b=v-j,k=j*d.nx+i,arr=d.offsetCm;return ((arr[k]*(1-a)+arr[k+1]*a)*(1-b)+(arr[k+d.nx]*(1-a)+arr[k+d.nx+1]*a)*b)/100;}
 function foundation(p){if(!d)return 0;const heights=[];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));for(let j=0;j<=n;j++)heights.push(y(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n));}return Math.max(...heights)+.06;}
 return {y,foundation,data:d};
}
