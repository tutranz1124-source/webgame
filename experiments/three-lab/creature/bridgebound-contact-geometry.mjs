// G16 C: rendered vertex/triangle projection diagnostics, never hit detection.
// Inputs are actual rendered meshes and authoritative receipt positions.
const finite=Number.isFinite;
const cross=(ax,az,bx,bz)=>ax*bz-az*bx;
function segmentDistance2(px,pz,ax,az,bx,bz){
 const dx=bx-ax,dz=bz-az,n=dx*dx+dz*dz,t=n>0?Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/n)):0;
 return (px-ax-t*dx)**2+(pz-az-t*dz)**2;
}
export function projectedTriangleDistance2(p,a,b,c){
 const [px,pz]=p,[ax,az]=a,[bx,bz]=b,[cx,cz]=c;
 if(![px,pz,ax,az,bx,bz,cx,cz].every(finite))throw RangeError('Nonfinite projected triangle');
 const area=cross(bx-ax,bz-az,cx-ax,cz-az);
 const u=cross(bx-ax,bz-az,px-ax,pz-az),v=cross(cx-bx,cz-bz,px-bx,pz-bz),w=cross(ax-cx,az-cz,px-cx,pz-cz);
 if(Math.abs(area)>1e-12&&((u>=0&&v>=0&&w>=0)||(u<=0&&v<=0&&w<=0)))return 0;
 return Math.min(segmentDistance2(px,pz,ax,az,bx,bz),segmentDistance2(px,pz,bx,bz,cx,cz),segmentDistance2(px,pz,cx,cz,ax,az));
}
export function renderedWeaponProjection(THREE,rig,{source,target,heading,targetRadius,hand=null,meshFilter=null}){
 if(!rig?.root?.visible||![source?.x,source?.y,target?.x,target?.y,heading,targetRadius].every(finite)||targetRadius<0)throw RangeError('Invalid projection input');
 const meshes=[];
 if(rig.attachment)rig.attachment.root.traverse(o=>{if(o.isMesh&&o.visible)meshes.push(o);});
 else if(hand==='right'||hand==='left')meshes.push(rig.hands[hand]);
 else meshes.push(...Object.values(rig.hands));
 let closest=Infinity,forward=-Infinity,backward=Infinity,triangles=0,minY=Infinity;
 const v=new THREE.Vector3(),dir=[Math.sin(heading),Math.cos(heading)];
 for(const m of meshes){
  if(meshFilter&&!meshFilter(m))continue;
  if(!m?.isMesh)throw TypeError('Weapon mesh required');
  m.updateWorldMatrix(true,false);const g=m.geometry,p=g.attributes.position,index=g.index,points=[];
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);const f=(v.x-source.x)*dir[0]+(v.z-source.y)*dir[1];forward=Math.max(forward,f);backward=Math.min(backward,f);minY=Math.min(minY,v.y);points.push([v.x,v.z]);}
  const count=index?.count??p.count;if(count%3!==0)throw RangeError('Triangle mesh required');
  for(let i=0;i<count;i+=3){const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;closest=Math.min(closest,projectedTriangleDistance2([target.x,target.y],points[a],points[b],points[c]));triangles++;}
 }
 if(!triangles||![closest,forward,backward,minY].every(finite))throw RangeError('Empty projection');
 const distance=Math.sqrt(closest);
 return {distance,diskGap:Math.max(0,distance-targetRadius),forward,backward,minY,triangles,centerDistance:Math.hypot(target.x-source.x,target.y-source.y)};
}
export function renderedBootMetrics(THREE,root,bounds){
 if(!root?.visible||![bounds?.minX,bounds?.maxX,bounds?.minZ,bounds?.maxZ].every(finite))throw RangeError('Invalid boot input');
 let minY=Infinity,overhang=0,vertices=0,boots=0;const v=new THREE.Vector3();
 root.traverse(o=>{if(!o.isMesh||o.name!=='g15-boot'||!o.visible)return;boots++;o.updateWorldMatrix(true,false);const p=o.geometry.attributes.position;
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);if(![v.x,v.y,v.z].every(finite))throw RangeError('Nonfinite boot vertex');minY=Math.min(minY,v.y);overhang=Math.max(overhang,bounds.minX-v.x,v.x-bounds.maxX,bounds.minZ-v.z,v.z-bounds.maxZ);vertices++;}
 });
 if(boots!==2||!vertices)throw Error('Expected two rendered boots');
 return {minY,overhang,vertices};
}
