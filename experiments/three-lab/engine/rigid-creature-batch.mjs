// Opt-in opaque rigid leaf batching. Shared geometry/material ownership stays with renderer.
export function rigidBatchEnabled(params){return params.get('practice')==='1'&&params.get('rigidBatch')==='1';}
export function rigidTransform(matrix){
 const e=matrix.elements;
 if(!e.every(Number.isFinite))return false;
 const a=Math.hypot(e[0],e[1],e[2]),b=Math.hypot(e[4],e[5],e[6]),c=Math.hypot(e[8],e[9],e[10]);
 if(Math.min(a,b,c)<1e-6||matrix.determinant()<=0)return false;
 const dot=(i,j)=>e[i]*e[j]+e[i+1]*e[j+1]+e[i+2]*e[j+2];
 // Three's instanced normal transform assumes orthogonal basis columns.
 return Math.abs(dot(0,4))<=1e-6*a*b&&Math.abs(dot(0,8))<=1e-6*a*c&&Math.abs(dot(4,8))<=1e-6*b*c;
}
export function createRigidCreatureBatch({THREE,scene,geometry,materials,capacity=256}){
 if(!Number.isSafeInteger(capacity)||capacity<1||capacity>1024)throw RangeError('Invalid rigid batch capacity');
 const allowed=new Set(materials),buckets=new Map(),hidden=[],projection=new THREE.Matrix4(),frustum=new THREE.Frustum(),sphere=new THREE.Sphere();
 if(!geometry.boundingSphere)geometry.computeBoundingSphere();
 let disposed=false,prepared=false;
 function restore(){for(const node of hidden)node.visible=true;hidden.length=0;prepared=false;}
 function clear(){restore();for(const mesh of buckets.values()){mesh.count=0;mesh.visible=false;}}
 function bucket(material){
  let mesh=buckets.get(material);
  if(!mesh){mesh=new THREE.InstancedMesh(geometry,material,capacity);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;scene.add(mesh);buckets.set(material,mesh);}
  return mesh;
 }
 function eligible(node,root){
  if(!node?.isMesh||node.isInstancedMesh||node.geometry!==geometry||node.children.length||!allowed.has(node.material)||node.material.transparent||node.material.opacity!==1||node.material.depthWrite===false||node.renderOrder!==0||node.layers.mask!==1||node.castShadow||node.receiveShadow)return false;
  for(let p=node;p;p=p.parent){if(!p.visible)return false;if(p===root)return true;}
  return false;
 }
 return {prepare(actors,camera){
  if(disposed)return {parts:0,draws:0};
  clear();prepared=true;
  try{
   camera.updateMatrixWorld();projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(projection);
   for(const actor of actors){
    if(!actor.root.visible||actor.kind==='player'||actor.visualKind==='professor'||!actor.rigidParts?.length)continue;
    actor.root.updateMatrixWorld(true);
    for(const node of actor.rigidParts){
     if(!eligible(node,actor.root)||!rigidTransform(node.matrixWorld))continue;
     if(node.frustumCulled&&!frustum.intersectsSphere(sphere.copy(geometry.boundingSphere).applyMatrix4(node.matrixWorld)))continue;
     const mesh=bucket(node.material);if(mesh.count>=capacity)continue;
     mesh.setMatrixAt(mesh.count++,node.matrixWorld);node.visible=false;hidden.push(node);
    }
   }
   let draws=0;for(const mesh of buckets.values()){mesh.visible=mesh.count>0;if(mesh.count){mesh.instanceMatrix.needsUpdate=true;draws++;}}
   return {parts:hidden.length,draws};
  }catch(error){clear();throw error;}
 },finish(){if(prepared)clear();},clear,dispose(){if(disposed)return;clear();disposed=true;for(const mesh of buckets.values()){scene.remove(mesh);mesh.dispose();}buckets.clear();}};
}
