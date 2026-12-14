// Rigid surface crossing diagnostic. Detect strict segment/triangle crossings;
// coplanar/tangent and fully enclosed geometry are deliberately not classified.
const eps=1e-7;
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function segmentCrossesTriangle(p,q,a,b,c){
 const d=sub(q,p),e=sub(b,a),f=sub(c,a),n=cross(e,f),scale=Math.hypot(...n);
 if(scale<eps)return false;
 const u=dot(sub(p,a),n)/scale,v=dot(sub(q,a),n)/scale;
 if(!(u>eps&&v< -eps||u< -eps&&v>eps))return false;
 const t=u/(u-v),x=p.map((k,i)=>k+t*d[i]),w=sub(x,a);
 const ee=dot(e,e),ef=dot(e,f),ff=dot(f,f),we=dot(w,e),wf=dot(w,f),det=ee*ff-ef*ef;
 if(det<=eps*eps)return false;
 const s=(ff*we-ef*wf)/det,h=(ee*wf-ef*we)/det;
 return s>=-eps&&h>=-eps&&s+h<=1+eps;
}
export function trianglesCross(a,b){
 for(let i=0;i<3;i++)if(segmentCrossesTriangle(a[i],a[(i+1)%3],...b)||segmentCrossesTriangle(b[i],b[(i+1)%3],...a))return true;
 return false;
}
const box=pts=>({min:[0,1,2].map(i=>Math.min(...pts.map(p=>p[i]))),max:[0,1,2].map(i=>Math.max(...pts.map(p=>p[i])))});
const overlaps=(a,b)=>a.min.every((v,i)=>v<=b.max[i]+eps&&a.max[i]>=b.min[i]-eps);
function triangles(THREE,m){
 m.updateWorldMatrix(true,false);const p=m.geometry.attributes.position,idx=m.geometry.index,v=new THREE.Vector3(),pts=[];
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);const row=v.toArray();if(!row.every(Number.isFinite))throw Error('Nonfinite mesh vertex');pts.push(row);}
 const n=idx?.count??p.count;if(n%3)throw Error('Invalid triangles');const out=[];
 for(let i=0;i<n;i+=3){const t=[0,1,2].map(j=>pts[idx?idx.getX(i+j):i+j]);out.push({t,box:box(t)});}
 return out;
}
export function weaponTorsoSurfaceCrossings(THREE,rig){
 if(!rig?.root?.visible||!rig.attachment)throw RangeError('Visible attached rig required');
 const weapons=[],torso=[];rig.attachment.root.traverse(m=>{if(m.isMesh&&m.visible)weapons.push(m);});
 rig.root.traverse(m=>{if(m.isMesh&&m.visible&&['g15-chest','g15-helmet','g15-pelvis'].includes(m.name))torso.push(m);});
 const boxes=new Map([...weapons,...torso].map(m=>[m,new THREE.Box3().setFromObject(m,true)])),cache=new Map(),get=m=>{if(!cache.has(m))cache.set(m,triangles(THREE,m));return cache.get(m);};
 let crossingMeshPairs=0,crossingTrianglePairs=0;const pairs=[];
 for(const w of weapons)for(const t of torso){if(!boxes.get(w).intersectsBox(boxes.get(t)))continue;let count=0;for(const a of get(w))for(const b of get(t))if(overlaps(a.box,b.box)&&trianglesCross(a.t,b.t))count++;if(count){crossingMeshPairs++;crossingTrianglePairs+=count;pairs.push({weapon:w.name||w.geometry.type,body:t.name,trianglePairs:count});}}
 return {crossingMeshPairs,crossingTrianglePairs,pairs};
}

// Named rigid surface diagnostics for all visible upper-body parts. Preserve
// the legacy torso API and its pair counts for the B offline contact search.
// Traversal ordinal distinguishes the two identically named arm meshes; this
// is a stable per-rig identifier, not an inferred anatomical side.
export function weaponUpperBodySurfaceCrossings(THREE,rig){
 if(!rig?.root?.visible||!rig.attachment)throw RangeError('Visible attached rig required');
 const groups={torso:new Set(['g15-chest','g15-helmet','g15-pelvis']),arm:new Set(['g15-upper-arm','g15-forearm','g15-vambrace','g15-elbow','g15-pauldron']),grip:new Set(['g15-gauntlet-left','g15-gauntlet-right']),neck:new Set(['g15-neck'])};
 const weapons=[],body=[],ord=new Map();
 const label=(prefix,m)=>{const name=m.name||m.geometry.type,key=prefix+':'+name,i=ord.get(key)??0;ord.set(key,i+1);return name+'#'+i;};
 rig.attachment.root.traverse(m=>{if(m.isMesh&&m.visible)weapons.push({m,key:label('weapon',m)});});
 rig.root.traverse(m=>{if(!m.isMesh||!m.visible)return;const region=Object.keys(groups).find(k=>groups[k].has(m.name));if(region)body.push({m,region,key:label('body',m)});});
 if(!weapons.length||!body.some(x=>x.region==='arm')||!body.some(x=>x.region==='torso'))throw Error('Missing upper-body meshes');
 const boxes=new Map([...weapons,...body].map(({m})=>[m,new THREE.Box3().setFromObject(m,true)])),cache=new Map(),get=m=>{if(!cache.has(m))cache.set(m,triangles(THREE,m));return cache.get(m);};
 const result={torso:[],arm:[],grip:[],neck:[]};
 for(const w of weapons)for(const t of body){
  if(!boxes.get(w.m).intersectsBox(boxes.get(t.m)))continue;
  let count=0;for(const a of get(w.m))for(const b of get(t.m))if(overlaps(a.box,b.box)&&trianglesCross(a.t,b.t))count++;
  if(count)result[t.region].push({weapon:w.key,body:t.key,trianglePairs:count});
 }
 return result;
}
