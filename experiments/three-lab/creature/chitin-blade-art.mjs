// Original chitin crescent, local X tangent, Y up, Z radial.
// Entire blade is contained within its caller's contact radius; no mesh hit test.
// All snapshot position, rotation, count, timing and damage belong to gameplay.
export function chitinBladePoint(x,y,z){
 const taper=.65+.35*(1-x*x),curve=.23*(x*x-.35);
 return [.88*x,.16*y*taper,.32*z*taper+curve];
}
export function chitinBladeTint(x,y,z){
 const ridge=Math.pow(Math.max(0,1-Math.abs(z)*2),3),edge=Math.abs(x)**3;
 const groove=.5+.5*Math.cos(22*x+5*z);
 const shade=.77+.18*ridge+.04*edge-.045*groove*(1-ridge);
 return [shade,shade*.98,shade*.91];
}
// One bank per renderer/preview. Consumers borrow geometry/material only.
// Optional existing PBR bank outlives this bank; it is never disposed here.
export function createChitinBladeArt(THREE,skinTextures=null){
 const geometry=new THREE.SphereGeometry(1,24,12);let material=null,disposed=false;
 try{
  const p=geometry.attributes.position,colors=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);colors.set(chitinBladeTint(x,y,z),i*3);p.setXYZ(i,...chitinBladePoint(x,y,z));}
  p.needsUpdate=true;geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.computeVertexNormals();geometry.computeBoundingSphere();
  material=new THREE.MeshStandardMaterial({color:0xe4e2bd,vertexColors:true,roughness:.49,metalness:0,...(skinTextures?{...skinTextures.materialParams(),normalScale:new THREE.Vector2(.42,.42)}:{})});
  return Object.freeze({geometry,material,dispose(){if(disposed)return;disposed=true;material.dispose();geometry.dispose();}});
 }catch(e){material?.dispose();geometry.dispose();throw e;}
}
// Preview reference only: use the exact A7.3 published trial dimensions.
// Runtime must NEVER call this; it consumes real chitinBladeSnapshots instead.
export function chitinReviewRows(rank,time,reduced=false){
 if(!Number.isInteger(rank)||rank<1||rank>5||!Number.isFinite(time)||time<0)return [];
 const count=2+Math.floor((rank-1)/2),radius=106+3*(rank-1),phase=reduced?0:(time%2)*Math.PI;
 return Array.from({length:count},(_,i)=>{const angle=phase+i*2*Math.PI/count;return {id:i+1,angle,x:Math.cos(angle)*radius,y:Math.sin(angle)*radius,radius,contactRadius:27};});
}
export function chitinBladeTransform(row){
 if(!row||![row.angle,row.x,row.y,row.contactRadius].every(Number.isFinite)||row.contactRadius<=0)throw new RangeError('Invalid blade art snapshot');
 // Local X lies along the tangent of the actual orbit. Fixed visual height,
 // not a hitbox change; use contactRadius as a conservative scale envelope.
 return {position:[row.x,9,row.y],yaw:-row.angle-Math.PI/2,scale:row.contactRadius};
}
