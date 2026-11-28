import * as THREE from 'three';
export async function loadCampus(scene,camera,controls,ui){
  const response=await fetch('./campus-data.json');
  if(!response.ok)throw Error('Campus map not published yet');
  const data=await response.json();
  if(!Array.isArray(data.features)||!data.features.length)throw Error('Campus map empty');
  const group=new THREE.Group();group.visible=false;scene.add(group);
  const colors={building:0xa86c55,roof:0x64777c,road:0x92999a,path:0xc7b7a2,parking:0xa0a5a5,green:0x85a663,tree:0x4c7442};
  const mat=new Map();function material(color){if(!mat.has(color))mat.set(color,new THREE.MeshStandardMaterial({color,roughness:.95}));return mat.get(color);}
  const boxes=new Map();function box(x,y,z,w,h,d,color){if(!boxes.has(color))boxes.set(color,[]);boxes.get(color).push([x,y,z,w,h,d]);}
  function polygon(points,y,color){const shape=new THREE.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),material(color));mesh.rotation.x=-Math.PI/2;mesh.position.y=y;mesh.receiveShadow=true;group.add(mesh);}
  function line(points,width,y,color){const verts=[];for(let i=1;i<points.length;i++){const [x,z]=points[i-1],[a,b]=points[i];const len=Math.hypot(a-x,b-z);if(len<.01)continue;const dx=-(b-z)*width/2/len,dz=(a-x)*width/2/len;verts.push(x+dx,y,z+dz,a+dx,y,b+dz,x-dx,y,z-dz,a+dx,y,b+dz,a-dx,y,b-dz,x-dx,y,z-dz);}if(!verts.length)return;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.computeVertexNormals();const m=new THREE.Mesh(geo,material(color));m.material.side=THREE.DoubleSide;m.receiveShadow=true;group.add(m);}
  function number(v){const n=parseFloat(v);return Number.isFinite(n)&&n>0?n:null;}
  const named=[];let buildingCount=0;
  box(0,-.65,0,1120,1.2,1180,0x90ad70);
  for(const f of data.features){const p=f.points,t=f.tags||{};if(!p?.length)continue;
    if(f.kind==='road'||f.kind==='path'){line(p,f.kind==='path'?2:({primary:9,secondary:8,tertiary:7,residential:6,service:3.5}[t.highway]||5),f.kind==='path'?.045:.025,colors[f.kind]);continue;}
    if(f.kind==='green'||f.kind==='parking'){polygon(p,.012,colors[f.kind]);continue;}
    if(f.kind==='tree'){const [x,z]=p[0];box(x,1.5,z,.45,3,.45,0x79634c);box(x,4,z,3.4,3.4,3.4,colors.tree);box(x,6,z,2,1.5,2,colors.tree);continue;}
    if(f.kind!=='building')continue;
    const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
    if(maxX-minX<.8||maxZ-minZ<.8)continue;
    const levels=number(t['building:levels']),tagHeight=number(t.height),height=Math.min(65,Math.max(2,tagHeight||(levels?levels*3.5:(t.building==='house'||t.building==='residential'?6.5:9))));
    const step=Math.max(1,Math.ceil(Math.max(maxX-minX,maxZ-minZ)/220));
    let rows=0;
    for(let z=Math.floor(minZ/step)*step+step/2;z<maxZ;z+=step){
      const crossings=[];for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>z)!==(d>z))crossings.push(a+(z-b)*(c-a)/(d-b));}
      crossings.sort((a,b)=>a-b);
      for(let i=0;i+1<crossings.length;i+=2){const l=Math.ceil((crossings[i]-step/2)/step)*step+step/2,r=Math.floor((crossings[i+1]-step/2)/step)*step+step/2;if(r<l)continue;const w=r-l+step,x=(l+r)/2;box(x,height/2,z,w,height,step,colors.building);box(x,height+.22,z,w,.44,step,colors.roof);rows++;}
    }
    if(!rows)box(cx,height/2,cz,Math.max(1,maxX-minX),height,Math.max(1,maxZ-minZ),colors.building);
    buildingCount++;if(t.name)named.push({name:t.name,x:cx,z:cz,height,estimated:!tagHeight});
  }
  const geo=new THREE.BoxGeometry(1,1,1),dummy=new THREE.Object3D();for(const [color,items] of boxes){const mesh=new THREE.InstancedMesh(geo,material(color),items.length);items.forEach(([x,y,z,w,h,d],i)=>{dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});mesh.instanceMatrix.needsUpdate=true;mesh.receiveShadow=true;group.add(mesh);}
  named.sort((a,b)=>a.name.localeCompare(b.name));const select=ui.select;select.replaceChildren(new Option('Choose mapped landmark',''));named.forEach((n,i)=>select.add(new Option(n.name,String(i))));
  select.onchange=()=>{if(select.value==='')return;const n=named[Number(select.value)];controls.target.set(n.x,Math.min(n.height/2,15),n.z);camera.position.set(n.x+65,55,n.z+75);controls.update();ui.status.textContent=n.name+' · '+(n.estimated?'estimated height':'mapped height');};
  return {group,buildingCount,show(){group.visible=true;controls.enabled=true;controls.maxDistance=1700;camera.far=3000;camera.updateProjectionMatrix();scene.fog.near=1000;scene.fog.far=2200;camera.position.set(380,470,510);controls.target.set(0,0,0);controls.update();ui.status.textContent=buildingCount+' mapped footprints · flat terrain · provisional heights';},hide(){group.visible=false;controls.maxDistance=125;camera.far=300;camera.updateProjectionMatrix();scene.fog.near=110;scene.fog.far=240;}};
}
