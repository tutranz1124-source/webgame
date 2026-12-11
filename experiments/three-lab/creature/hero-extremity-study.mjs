import {humanoidTorsoEnabled,HUMANOID_PALETTE} from './hero-humanoid-study.mjs';
// Preview-only anatomical extremities; centers/IK targets remain host-owned.
export function humanoidExtremitiesEnabled(options={}){
 return humanoidTorsoEnabled(options)&&options.heroHumanoidExtremities==='talons';
}
// Each closed lobe has an overlapping root; this is a single render mesh
// assembled from intersecting shells, not a welded/manifold hand.
export function extremityParts(part,side=1,palette=HUMANOID_PALETTE){
 if(![-1,1].includes(side))throw RangeError('Invalid extremity side');
 if(part==='hand')return [
  {id:'palm',center:[0,.16,0],scale:[.61,.68,.52],color:palette.skin},
  ...[-1,0,1].map(i=>({id:'talon'+i,center:[i*.38,-.50,.14],scale:[.21,.55-Math.abs(i)*.07,.29],curve:.15,color:palette.claw})),
  {id:'thumb',center:[-side*.55,-.06,.26],scale:[.24,.47,.28],tilt:-side*.48,curve:.08,color:palette.claw}
 ];
 if(part==='foot')return [
  {id:'sole',center:[0,-.12,-.13],scale:[.88,.88,.79],color:palette.shadow},
  ...[-1,0,1].map(i=>({id:'toe'+i,center:[i*.55,-.36,.60],scale:[.27,.53,.43-Math.abs(i)*.07],color:palette.armor}))
 ];
 throw RangeError('Unknown extremity part');
}
export function extremityPoint(row,x,y,z){
 const [sx,sy,sz]=row.scale,a=row.tilt??0,c=Math.cos(a),s=Math.sin(a),px=x*sx,py=y*sy;
 return [row.center[0]+px*c-py*s,row.center[1]+px*s+py*c,row.center[2]+z*sz+(row.curve??0)*Math.max(0,-y)**2];
}
export function createHumanoidExtremityGeometry(THREE,mergeGeometries,part,side=1,palette=HUMANOID_PALETTE){
 const parts=[];
 try{
  for(const row of extremityParts(part,side,palette)){
   const g=new THREE.SphereGeometry(1,12,8);parts.push(g);
   const p=g.attributes.position,colors=new Float32Array(p.count*3),color=new THREE.Color(row.color);
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=extremityPoint(row,x,y,z);
    p.setXYZ(i,...q);const shade=.82+.18*Math.max(0,z);colors.set([color.r*shade,color.g*shade,color.b*shade],i*3);
   }
   p.needsUpdate=true;g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();
  }
  const result=mergeGeometries(parts,false);if(!result)throw Error('Extremity geometry merge failed');
  try{result.computeBoundingSphere();return result;}catch(e){result.dispose();throw e;}
 }finally{for(const g of parts)g.dispose();}
}
