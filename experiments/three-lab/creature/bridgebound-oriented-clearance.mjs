// C diagnostic: exact SAT for affine-transformed local bounding boxes,
// not mesh triangles, swept motion, collision, or gameplay authority.
// Positive-volume overlap only; touching within epsilon is not overlap.
export function meshEnvelope(THREE,mesh){
 if(!mesh?.isMesh||!mesh.geometry)throw new TypeError('Mesh required');
 mesh.updateWorldMatrix(true,false);
 const g=mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();
 const b=g.boundingBox,e=mesh.matrixWorld.elements;
 if(!b||b.isEmpty()||!e.every(Number.isFinite))throw new RangeError('Invalid mesh envelope');
 const center=b.getCenter(new THREE.Vector3()).applyMatrix4(mesh.matrixWorld),half=b.getSize(new THREE.Vector3()).multiplyScalar(.5);
 const edges=[new THREE.Vector3(e[0],e[1],e[2]).multiplyScalar(half.x),new THREE.Vector3(e[4],e[5],e[6]).multiplyScalar(half.y),new THREE.Vector3(e[8],e[9],e[10]).multiplyScalar(half.z)];
 const volume=Math.abs(edges[0].dot(edges[1].clone().cross(edges[2])));
 if(!Number.isFinite(volume)||volume<=1e-12)throw new RangeError('Degenerate mesh envelope');
 return {center,edges};
}
export function envelopeOverlap(THREE,a,b,{epsilon=1e-8}={}){
 if(!Number.isFinite(epsilon)||epsilon<0)throw new RangeError('Invalid epsilon');
 const delta=b.center.clone().sub(a.center),axis=new THREE.Vector3(),axes=[];
 for(const e of [a.edges,b.edges])for(let i=0;i<3;i++)axes.push([e[i],e[(i+1)%3]]);
 for(const x of a.edges)for(const y of b.edges)axes.push([x,y]);
 let minDepth=Infinity;
 for(const [x,y] of axes){
  axis.crossVectors(x,y);const len=axis.length(),scale=x.length()*y.length();
  if(len<=scale*1e-12)continue;
  axis.multiplyScalar(1/len);
  const ra=a.edges.reduce((s,v)=>s+Math.abs(axis.dot(v)),0),rb=b.edges.reduce((s,v)=>s+Math.abs(axis.dot(v)),0);
  const depth=ra+rb-Math.abs(axis.dot(delta));
  if(depth<=epsilon)return {overlap:false,minDepth:0};
  minDepth=Math.min(minDepth,depth);
 }
 if(!Number.isFinite(minDepth))throw new RangeError('Invalid SAT axes');
 return {overlap:true,minDepth};
}
