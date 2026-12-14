// C render-only diagnostics: transformed rigid foot vertices, no gameplay or IK authority.
export function crawlerFootMetrics(THREE,root,bounds){
 if(!root?.visible||![bounds?.minX,bounds?.maxX,bounds?.minZ,bounds?.maxZ].every(Number.isFinite))throw RangeError('Invalid crawler foot metric input');
 const v=new THREE.Vector3(),feet=[];
 root.updateWorldMatrix(true,true);
 for(let i=0;i<4;i++){
  const m=root.getObjectByName('crawler-leg-'+i+'-end');if(!m?.isMesh||!m.visible)throw Error('Missing visible crawler sole');
  const pos=m.geometry.attributes.position;let minY=Infinity,maxY=-Infinity,overhang=0;
  for(let j=0;j<pos.count;j++){v.fromBufferAttribute(pos,j).applyMatrix4(m.matrixWorld);if(![v.x,v.y,v.z].every(Number.isFinite))throw Error('Nonfinite sole');
   minY=Math.min(minY,v.y);maxY=Math.max(maxY,v.y);overhang=Math.max(overhang,bounds.minX-v.x,v.x-bounds.maxX,v.z-bounds.maxZ,bounds.minZ-v.z);}
  feet.push({index:i,minY,maxY,overhang,vertices:pos.count});
 }
 return {feet,minY:Math.min(...feet.map(f=>f.minY)),overhang:Math.max(...feet.map(f=>f.overhang)),grounded:feet.filter(f=>Math.abs(f.minY)<1e-5).length};
}
