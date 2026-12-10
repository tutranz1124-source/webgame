// G03.B2 — continuous cosmetic skin from authoritative presentation anchors.
// Geometry is allocated once per limb; callers own lifecycle and shared material.
export function limbTopology(pointCount,sides=8){
 if(!Number.isInteger(pointCount)||pointCount<2||pointCount>8||!Number.isInteger(sides)||sides<6||sides>16)throw new RangeError('Invalid limb resolution');
 const rings=pointCount===2?4:2+3*(pointCount-2),indices=new Uint16Array((rings-1)*sides*6);
 let k=0;
 for(let i=0;i<rings-1;i++)for(let j=0;j<sides;j++){
  const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;
  indices[k++]=a;indices[k++]=b;indices[k++]=c;indices[k++]=b;indices[k++]=d;indices[k++]=c;
 }
 const cosines=new Float64Array(sides),sines=new Float64Array(sides);
 for(let j=0;j<sides;j++){const theta=j*2*Math.PI/sides;cosines[j]=Math.cos(theta);sines[j]=Math.sin(theta);}
 return {rings,sides,pointCount,indices,cosines,sines};
}

// Optional art-only radius profile. Default retains the original limb output.
export function limbRadiusProfile(profile,u,base){
 const t=Math.max(0,Math.min(1,u));
 if(profile==='tendril')return base*(.30+.82*(1-t)**1.55);
 if(profile==='muscle')return base*(1+.24*Math.sin(Math.PI*t)**2);
 return base;
}
export function sampleOrganicLimb(topology,points,options={},positions=new Float32Array(topology.rings*topology.sides*3),normals=new Float32Array(positions.length)){
 const {rings,sides,pointCount}=topology;
 const cosines=topology.cosines??Array.from({length:sides},(_,j)=>Math.cos(j*2*Math.PI/sides));
 const sines=topology.sines??Array.from({length:sides},(_,j)=>Math.sin(j*2*Math.PI/sides));
 if(points.length!==pointCount||points.some(p=>p.length!==3||!p.every(Number.isFinite)))throw new TypeError('Expected finite 3D limb anchors');
 if(positions.length!==rings*sides*3||normals.length!==positions.length)throw new RangeError('Invalid limb buffer size');
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const finite=(v,f)=>Number.isFinite(v)?v:f;
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=(v,f)=>{const n=Math.hypot(...v);return n>1e-8?v.map(x=>x/n):f.slice();};
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const leg=options.type==='leg',reduced=!!options.reduced;
 const kindScale=options.kind==='reject'?1.22:options.kind==='biter'?1.12:options.kind==='intern'?.84:1;
 const radiusScale=clamp(finite(options.radiusScale,1),.1,2);
 const stretch=clamp(finite(options.stretch,1),1,1.3),tension=reduced?0:clamp(finite(options.tension,0),0,1);
 const floor=leg&&Number.isFinite(options.floor)?options.floor:null;
 const centers=[points[0]];
 for(let i=1;i<points.length-1;i++){
  const p=points[i],a=mix(p,points[i-1],.23),b=mix(p,points[i+1],.23);
  centers.push(a,mix(mix(a,p,.5),mix(p,b,.5),.5),b);
 }
 if(pointCount===2)centers.push(mix(points[0],points[1],1/3),mix(points[0],points[1],2/3));
 centers.push(points[points.length-1]);
 let n=null,lastT=[0,1,0],length=0;
 const lengths=[0];
 for(let i=1;i<rings;i++){length+=Math.hypot(...sub(centers[i],centers[i-1]));lengths.push(length);}
 for(let i=0;i<rings;i++){
  const c=centers[i],t=unit(sub(centers[Math.min(i+1,rings-1)],centers[Math.max(0,i-1)]),lastT);
  const axis=Math.abs(t[0])<.75?[1,0,0]:[0,0,1];
  const fallback=unit(sub(axis,t.map(v=>v*dot(axis,t))),[0,0,1]);
  n=n?unit(sub(n,t.map(v=>v*dot(n,t))),fallback):fallback;
  // b = t x n; this orientation matches the outward index winding.
  const b=unit(cross(t,n),[0,0,1]);lastT=t;
  const u=length>1e-8?lengths[i]/length:i/(rings-1);
  const base=limbRadiusProfile(options.profile,u,leg?2.35-1.05*u:3.05-.95*u);
  const joint=i%3===2?1.14:1;
  const radius=(i===0||i===rings-1)?0:base*kindScale*radiusScale*joint*(1+.14*tension*Math.sin(Math.PI*u))/Math.sqrt(stretch);
  for(let j=0;j<sides;j++){
   const cos=cosines[j],sin=sines[j],idx=(i*sides+j)*3;
   for(let k=0;k<3;k++){const radial=n[k]*cos+b[k]*sin;positions[idx+k]=c[k]+radius*radial;normals[idx+k]=radial;}
   if(floor!==null&&positions[idx+1]<floor){positions[idx+1]=floor;normals[idx]=0;normals[idx+1]=-1;normals[idx+2]=0;}
   if(i===0||i===rings-1){const sign=i===0?-1:1;for(let k=0;k<3;k++)normals[idx+k]=sign*t[k];}
  }
 }
 return {positions,normals};
}

export function createOrganicLimb(THREE,parent,material,pointCount,sides=8){
 const topology=limbTopology(pointCount,sides),geometry=new THREE.BufferGeometry();
 const positions=new Float32Array(topology.rings*sides*3),normals=new Float32Array(positions.length);
 const position=new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage);
 const normal=new THREE.BufferAttribute(normals,3).setUsage(THREE.DynamicDrawUsage);
 geometry.setAttribute('position',position);geometry.setAttribute('normal',normal);
 geometry.setIndex(new THREE.BufferAttribute(topology.indices,1));
 const mesh=new THREE.Mesh(geometry,material);mesh.visible=false;parent.add(mesh);
 let disposed=false,previous=null;
 const signature=(points,options={})=>[points.length,...points.flatMap(p=>[p.length,...p]),options.type,options.kind,options.reduced,options.radiusScale,options.stretch,options.tension,options.floor,options.profile];
 return {mesh,update(points,options){
  if(disposed)throw new Error('Organic limb disposed');
  const next=signature(points,options);
  if(previous&&previous.length===next.length&&previous.every((v,i)=>Object.is(v,next[i]))){mesh.visible=true;return;}
  sampleOrganicLimb(topology,points,options,positions,normals);
  previous=next;position.needsUpdate=normal.needsUpdate=true;
  geometry.computeBoundingSphere();mesh.visible=true;
 },dispose(){if(disposed)return;disposed=true;parent.remove(mesh);geometry.dispose();}};
}
