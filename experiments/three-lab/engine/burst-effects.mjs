// World-space attack feedback, using only core-provided burst radius and time.
export function createBurstEffects({THREE,scene}){
 const geometry=new THREE.RingGeometry(.88,1,32);geometry.rotateX(-Math.PI/2);
 const materials=[0x92cfab,0xa5efff,0xc8d7a1].map((color,i)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity:i===2?.32:.65,depthWrite:false,side:THREE.DoubleSide}));
 const batches=materials.map(material=>{const mesh=new THREE.InstancedMesh(geometry,material,24);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;scene.add(mesh);return mesh;});
 const matrix=new THREE.Matrix4();let disposed=false;
 return {
  sync(bursts,elapsed,reduced=false){
   if(disposed)return {pulse:0,ordinary:0,charged:0};
   const counts=[0,0,0];
   if(!reduced)for(const b of bursts){
    if(!Number.isFinite(b.radius)||b.radius<=0||!Number.isFinite(b.x)||!Number.isFinite(b.y)||!Number.isFinite(b.born))continue;
    const age=elapsed-b.born;if(age<0||age>=.24)continue;
    const index=b.pulse===true?2:b.chain?1:0;
    if(index===1?counts[1]>=24:counts[0]+counts[2]>=24)continue; // shared ordinary/pulse budget
    matrix.makeScale(b.radius,1,b.radius);matrix.setPosition(b.x,.8,b.y);batches[index].setMatrixAt(counts[index]++,matrix);
   }
   for(let i=0;i<batches.length;i++){const mesh=batches[i];mesh.count=counts[i];mesh.visible=counts[i]>0;if(counts[i])mesh.instanceMatrix.needsUpdate=true;}
   return {ordinary:counts[0],charged:counts[1],pulse:counts[2]};
  },
  clear(){for(const mesh of batches){mesh.count=0;mesh.visible=false;}},
  dispose(){if(disposed)return;disposed=true;for(const mesh of batches){scene.remove(mesh);mesh.dispose();}geometry.dispose();for(const material of materials)material.dispose();}
 };
}
