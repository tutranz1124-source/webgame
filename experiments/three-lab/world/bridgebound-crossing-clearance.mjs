// G16 C diagnostic: triangle surface area strictly inside art-only axis-aligned solids.
// Not collision, closed-volume containment, union area, or swept clearance.
const finite3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
function clip(poly,axis,bound,sign){
 if(!poly.length)return poly;
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],da=sign*(a[axis]-bound),db=sign*(b[axis]-bound);
  if(da>=0)out.push(a);
  if((da>=0)!==(db>=0))out.push(lerp(a,b,da/(da-db)));
 }
 return out;
}
function triArea(a,b,c){
 const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
 return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;
}
export function triangleInteriorArea(triangle,min,max,epsilon=1e-5){
 if(!Array.isArray(triangle)||triangle.length!==3||!triangle.every(finite3)||!finite3(min)||!finite3(max)||!Number.isFinite(epsilon)||epsilon<=0||min.some((v,i)=>v>=max[i]))throw RangeError('Invalid triangle or solid');
 let p=triangle;
 for(let i=0;i<3;i++){
  if(min[i]+epsilon>=max[i]-epsilon)return 0;
  p=clip(p,i,min[i]+epsilon,1);p=clip(p,i,max[i]-epsilon,-1);
  if(p.length<3)return 0;
 }
 let area=0;for(let i=1;i<p.length-1;i++)area+=triArea(p[0],p[i],p[i+1]);return area;
}
export function crossingArtSolids(layout){
 if(!layout?.groups)throw RangeError('Expected crossing layout');
 return Object.freeze(Object.entries(layout.groups).flatMap(([group,rows])=>rows.map((r,index)=>{
  const c=[r.x,r.y,r.z],s=[r.sx,r.sy,r.sz];
  if(!finite3(c)||!finite3(s)||s.some(v=>v<=0))throw RangeError('Invalid solid dimensions');
  return Object.freeze({group,index,min:Object.freeze(c.map((v,i)=>v-s[i]/2)),max:Object.freeze(c.map((v,i)=>v+s[i]/2))});
 })));
}
export function measureCrossingSurfaceIntrusions(THREE,root,solids,{epsilon=1e-5}={}){
 if(!Array.isArray(solids)||!Number.isFinite(epsilon)||epsilon<=0)throw RangeError('Invalid solids');
 root.updateWorldMatrix(true,true);
 const hits=new Map(),v=new THREE.Vector3();let triangles=0,meshCount=0;
 root.traverseVisible(mesh=>{
  if(!mesh.isMesh)return;
  if(mesh.isInstancedMesh||mesh.isSkinnedMesh||mesh.morphTargetInfluences?.some(x=>x!==0))throw RangeError('Only rigid noninstanced meshes supported');
  const p=mesh.geometry?.attributes?.position,idx=mesh.geometry?.index;
  if(!p||p.itemSize!==3)throw RangeError('Missing mesh positions');
  const count=idx?idx.count:p.count;
  if(count%3)throw RangeError('Expected triangular mesh');
  meshCount++;
  for(let i=0;i<count;i+=3){
   const t=[0,1,2].map(j=>v.fromBufferAttribute(p,idx?idx.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld).toArray());
   if(!t.every(finite3))throw RangeError('Invalid transformed triangle');
   triangles++;
   const lo=[0,1,2].map(k=>Math.min(...t.map(x=>x[k]))),hi=[0,1,2].map(k=>Math.max(...t.map(x=>x[k])));
   for(const s of solids){
    if(lo.some((x,k)=>x>=s.max[k]-epsilon||hi[k]<=s.min[k]+epsilon))continue;
    const area=triangleInteriorArea(t,s.min,s.max,epsilon);
    if(area<=epsilon*epsilon)continue;
    const key=s.group+':'+s.index,record=hits.get(key)??{group:s.group,index:s.index,trianglePairs:0,area:0};
    record.trianglePairs++;record.area+=area;hits.set(key,record);
   }
  }
 });
 return {meshCount,triangles,solidHits:[...hits.values()]};
}
