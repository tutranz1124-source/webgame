// G14 camera calibration for real art-review meshes. Not a live camera or hitbox.
const finite=Number.isFinite;
export function visibleMeshEnvelope(THREE,root,origin=[0,0,0]){
 if(!root||!Array.isArray(origin)||origin.length!==3||!origin.every(finite))return null;
 root.updateWorldMatrix(true,true);const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],v=new THREE.Vector3();let vertices=0,invalid=false;
 root.traverseVisible(o=>{if(!o.isMesh)return;const a=o.geometry?.attributes?.position;if(!a)return;
  for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);const q=[v.x-origin[0],v.y-origin[1],v.z-origin[2]];if(!q.every(finite)){invalid=true;continue;}vertices++;for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q[k]);hi[k]=Math.max(hi[k],q[k]);}}
 });
 return invalid||!vertices?null:{min:lo,max:hi,vertices};
}
// Conservative AABB-corner fit with a fixed gameplay camera direction and
// FOV. Never zoom closer than the current threat/crowd target. Report a
// bounded failure instead of promising that arbitrary geometry can fit.
export function fitReviewCamera(THREE,base,envelope,width,height,{margin=.08,maxDistance=1.6}={}){
 if(!base||![base.distance,base.fov,base.targetY,width,height,margin,maxDistance].every(finite)||base.distance<=0||base.fov<=0||base.fov>=180||width<=0||height<=0||margin<0||margin>=.5||maxDistance<base.distance||!envelope||![envelope.min,envelope.max].every(a=>Array.isArray(a)&&a.length===3&&a.every(finite))||envelope.min.some((x,i)=>x>envelope.max[i]))return null;
 const camera=new THREE.PerspectiveCamera(base.fov,width/height,.1,5000),corners=[];
 for(const x of [envelope.min[0],envelope.max[0]])for(const y of [envelope.min[1],envelope.max[1]])for(const z of [envelope.min[2],envelope.max[2]])corners.push(new THREE.Vector3(x,y,z));
 const limit=1-2*margin;
 function fits(distance){camera.position.set(0,410*distance,385*distance);camera.lookAt(0,base.targetY,0);camera.updateMatrixWorld(true);return corners.every(p=>{const q=p.clone().project(camera);return [q.x,q.y,q.z].every(finite)&&Math.abs(q.x)<=limit&&Math.abs(q.y)<=limit&&q.z>=-1&&q.z<=1;});}
 // Discrete bounded search avoids assuming perspective fit is monotonic
 // across arbitrary off-axis envelopes. This is diagnostic, not per-frame.
 const steps=48;for(let i=0;i<=steps;i++){const distance=base.distance+(maxDistance-base.distance)*i/steps;if(fits(distance))return {distance,fit:true,margin,targetY:base.targetY,fov:base.fov};}
 return {distance:maxDistance,fit:false,margin,targetY:base.targetY,fov:base.fov};
}
