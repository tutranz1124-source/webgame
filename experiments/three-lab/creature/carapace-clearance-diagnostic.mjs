// G14C14 diagnostic only: strict transverse triangle crossings, not solid-volume collision.
// Intentionally ignores coplanar overlap and endpoint-only contact. Coordinates are caller-owned.
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const box=t=>[0,1,2].flatMap(i=>[Math.min(...t.map(p=>p[i])),Math.max(...t.map(p=>p[i]))]);
const overlap=(a,b,e)=>a[0]<=b[1]+e&&b[0]<=a[1]+e&&a[2]<=b[3]+e&&b[2]<=a[3]+e&&a[4]<=b[5]+e&&b[4]<=a[5]+e;
function triangle(v){
 if(!Array.isArray(v)||v.length!==3||!v.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw RangeError('Invalid triangle');
 const a=sub(v[1],v[0]),b=sub(v[2],v[0]),n=cross(a,b),len=Math.hypot(...n);
 return {v,box:box(v),a,b,n:len>1e-12?n.map(x=>x/len):null,aa:dot(a,a),ab:dot(a,b),bb:dot(b,b)};
}
function edgeCross(p,q,t,e){
 if(!t.n)return false;
 const p0=sub(p,t.v[0]),q0=sub(q,t.v[0]),d=dot(p0,t.n),f=dot(q0,t.n);
 if(!((d>e&&f<-e)||(d<-e&&f>e)))return false;
 const k=d/(d-f),v=p0.map((x,i)=>x+k*(q0[i]-x)),av=dot(t.a,v),bv=dot(t.b,v),det=t.aa*t.bb-t.ab*t.ab;
 if(det<=1e-24)return false;
 const u=(t.bb*av-t.ab*bv)/det,w=(t.aa*bv-t.ab*av)/det;
 return u>1e-8&&w>1e-8&&u+w<1-1e-8;
}
function crossing(a,b,e){
 if(!a.n||!b.n||!overlap(a.box,b.box,e))return false;
 for(let i=0;i<3;i++)if(edgeCross(a.v[i],a.v[(i+1)%3],b,e)||edgeCross(b.v[i],b.v[(i+1)%3],a,e))return true;
 return false;
}
export function inspectTriangleCrossings(shell,other,{epsilon=1e-5,includeIndices=false}={}){
 if(!Array.isArray(shell)||!Array.isArray(other)||shell.length>4096||other.length>100000||!Number.isFinite(epsilon)||epsilon<=0)throw RangeError('Invalid crossing input');
 const a=shell.map(triangle),b=other.map(triangle);
 if(!a.length||!b.length)return {shellTriangles:a.length,otherTriangles:b.length,candidatePairs:0,crossingPairs:0,shellCrossingTriangles:0,first:null,...(includeIndices?{shellIndices:[]}: {})};
 const bounds=[0,1,2,3,4,5].map(i=>a.reduce((v,t)=>i%2?Math.max(v,t.box[i]):Math.min(v,t.box[i]),i%2?-Infinity:Infinity));
 const candidates=b.map((t,i)=>({t,i})).filter(x=>overlap(bounds,x.t.box,epsilon)),hit=new Set();let pairs=0,candidatePairs=0,first=null;
 for(let i=0;i<a.length;i++)for(const {t,i:otherIndex} of candidates){if(!overlap(a[i].box,t.box,epsilon))continue;candidatePairs++;if(crossing(a[i],t,epsilon)){pairs++;hit.add(i);if(!first)first={shell:i,other:otherIndex};}}
 return {shellTriangles:a.length,otherTriangles:b.length,candidatePairs,crossingPairs:pairs,shellCrossingTriangles:hit.size,first,...(includeIndices?{shellIndices:[...hit]}:{})};
}
// Read actual visible geometry, including bounded instanced spine meshes.
export function readPosedTriangles(THREE,mesh,rootInverse){
 const g=mesh.geometry,p=g?.attributes.position,index=g?.index;
 if(!p||p.itemSize!==3||mesh.isSkinnedMesh)throw RangeError('Unsupported diagnostic mesh');
 const n=index?.count??p.count,count=mesh.isInstancedMesh?mesh.count:1;
 if(n%3||!Number.isInteger(count)||count<0||count>64||n*count>300000)throw RangeError('Invalid triangle topology');
 const base=new THREE.Matrix4().multiplyMatrices(rootInverse,mesh.matrixWorld),instance=new THREE.Matrix4(),matrix=new THREE.Matrix4(),v=new THREE.Vector3(),triangles=[];
 for(let j=0;j<count;j++){
  matrix.copy(base);if(mesh.isInstancedMesh){mesh.getMatrixAt(j,instance);matrix.multiply(instance);}
  const points=Array.from({length:p.count},(_,i)=>v.fromBufferAttribute(p,i).applyMatrix4(matrix).toArray());
  for(let i=0;i<n;i+=3)triangles.push([0,1,2].map(k=>points[index?index.getX(i+k):i+k]));
 }
 return triangles;
}
