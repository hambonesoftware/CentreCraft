import assert from 'node:assert/strict';
import {buildExterior,chooseFront,cutWall,elevations,fitPlan,glazing,validateOpenings} from '../facade.mjs';

const plan=[[-8,-4],[8,-4],[8,4],[-8,4],[-8,-4]];
for(const sign of [1,-1]){
 const p=sign>0?plan:[...plan].reverse();
 const front=chooseFront(p,[[8.1,0]]);
 assert(front.nx>.99&&front.len===8,'The path is on the short east wall');
 const fit=fitPlan(p,front.nx,front.nz);
 assert(Math.abs(fit.width-8)<1e-9);assert(Math.abs(fit.depth-16)<1e-9);
 const recipe={floors:2,brick:'buff',walls:{[front.i]:{columns:2,panes:4,
    openings:[[0,0,1.6,2.46,'door'],[-2.55,.8,1.25,1.8,'sash'],[0,4,1.45,1.68,'sash']]}}};
 const build=()=>{
   const solids=[],sink={box(...q){assert(q.every(Number.isFinite));assert(q.slice(3,6).every(n=>n>0));solids.push(q);}};
   const n={id:'12',p,height:7.3,groundHeight:(x,z)=>x*.025,baseY:.7,entryEdge:front.i,recipe};
   const audit=buildExterior(sink,n);
   assert.equal(audit.columns,2);assert.equal(audit.doors.length,1);
   assert.equal(audit.doors[0].x,8);
   assert(audit.masonry>2000);
   return solids;
 };
 assert.deepEqual(build(),build(),'Model must be reproducible');
}
// Every brick and the continuous inner leaf must clear both apertures.
const holes=[[0,0,1.8,2.5,'door'],[2.5,.93,1.28,1.87,'sash']];
validateOpenings(holes,10,4);
const spans=cutWall((u,y,d,w,h)=>{
 for(const [x,v,width,t] of holes)assert(Math.abs(u-x)>=(w+width)/2-1e-6||y+h/2<=v+1e-6||y-h/2>=v+t-1e-6);
},-5,5,0,4,holes,()=>1,2);
assert.equal(spans.length,2);
const pieces=[];
glazing((...q)=>pieces.push(q),1,2)(2.5,.93,1.28,1.87,3,5);
assert.equal(pieces.length,11);
assert(pieces[0][2]+pieces[0][5]/2<-.12,'Glazing should be recessed');
assert.throws(()=>validateOpenings([...holes,[2.8,.94,1,1,'sash']],10,4),/Overlapping/);
assert.throws(()=>validateOpenings([[4.85,1,1,1,'sash']],10,4),/out-of-bounds/);
assert.throws(()=>chooseFront(plan,[],{frontEdge:8}),/Missing/);
assert.throws(()=>elevations([[1,1],[2,2],[1,1]]),/Degenerate/);
console.log('Validated facade frames, cut masonry, glass depth, entrances, profile overrides and repeatability.');
