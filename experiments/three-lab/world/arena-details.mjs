// Non-collidable arena dressing. All objects are render-only; simulation WORLD remains authoritative.
export function createArenaDetails(THREE,scene,world){
 const group=new THREE.Group();scene.add(group);
 const geometry=new THREE.BoxGeometry(1,1,1),material=new THREE.MeshStandardMaterial({color:0x5b7468,roughness:.88});
 const edgeMaterial=new THREE.MeshBasicMaterial({color:0x8d9b75});
 const rails=new THREE.InstancedMesh(geometry,material,4),markers=new THREE.InstancedMesh(geometry,edgeMaterial,48),transform=new THREE.Object3D();
 const set=(mesh,i,x,y,z,sx,sy,sz)=>{transform.position.set(x,y,z);transform.scale.set(sx,sy,sz);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);};
 set(rails,0,world/2,2,-5,world+18,4,8);set(rails,1,world/2,2,world+5,world+18,4,8);
 set(rails,2,-5,2,world/2,8,4,world);set(rails,3,world+5,2,world/2,8,4,world);
 for(let i=0;i<12;i++){const p=(i+.5)*world/12;set(markers,i,p,.24,12,24,.12,3);set(markers,12+i,p,.24,world-12,24,.12,3);set(markers,24+i,12,.24,p,3,.12,24);set(markers,36+i,world-12,.24,p,3,.12,24);}
 rails.instanceMatrix.needsUpdate=markers.instanceMatrix.needsUpdate=true;group.add(rails,markers);
 let disposed=false;
 return {dispose(){if(disposed)return;disposed=true;scene.remove(group);rails.dispose();markers.dispose();geometry.dispose();material.dispose();edgeMaterial.dispose();}};
}
