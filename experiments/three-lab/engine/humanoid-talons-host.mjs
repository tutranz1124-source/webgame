// G14D11: opt-in C5 extremities, after C's mutation fist override.
// Existing meshes and IK endpoints are retained, no new scene nodes.
import {createHumanoidExtremityGeometry} from '../creature/hero-extremity-study.mjs';
export function humanoidTalonsEnabled(params,head){return !!head&&params.get('humanoidTalons')==='1';}
// Minimum root-local Y of all vertices under the actual affine body matrix.
// The unit geometry is static; the AABB support is a conservative lower bound.
export function extremityFloorBottom(box,center,scale,matrix){
 const e=matrix.elements,base=e[1]*center[0]+e[5]*center[1]+e[9]*center[2]+e[13];
 return base+[e[1],e[5],e[9]].reduce((sum,k,i)=>{const axis=['x','y','z'][i],a=k*scale[i];return sum+a*(a>=0?box.min[axis]:box.max[axis]);},0);
}
export function createHumanoidTalonsHost({THREE,mergeGeometries,actor,unit,palette}){
 const owned=[],hands=actor.arms.map(a=>a[3]);let disposed=false,latest=null,handGeos,footGeo,material;
 const own=g=>(owned.push(g),g);
 try{
  handGeos=[-1,1].map(side=>own(createHumanoidExtremityGeometry(THREE,mergeGeometries,'hand',side,palette)));
  footGeo=own(createHumanoidExtremityGeometry(THREE,mergeGeometries,'foot',1,palette));
  for(const g of [...handGeos,footGeo])g.computeBoundingBox();
  material=own(new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.55}));
 }catch(e){for(const g of owned)g.dispose();throw e;}
 const radiusFactors=handGeos.map(g=>{const p=g.attributes.position;let max=1;for(let i=0;i<p.count;i++)max=Math.max(max,Math.hypot(p.getX(i),p.getY(i),p.getZ(i)));return max;});
 const restore=()=>{for(let i=0;i<2;i++)if(hands[i].geometry===handGeos[i]){hands[i].geometry=unit;if(hands[i].material===material)hands[i].material=originalMaterials[i];}};
 const originalMaterials=hands.map(h=>h.material);
 return {prepare:restore,
  handRadiusFactor(i,allowed){return allowed?radiusFactors[i]:1;},
  footArt(ankle,scaleY){const bottom=ankle[1]+footGeo.boundingBox.min.y*scaleY;return {geometry:footGeo,material,bottom,clear:Number.isFinite(bottom)&&bottom>=-1e-6};},
  applyHands({allowed,time}){
   if(disposed)throw Error('Talons disposed');
   const rows=hands.map((h,i)=>{
    if(h.geometry!==unit)return {mode:'mutation',bottom:null,vertices:h.geometry.attributes.position.count};
    if(!allowed)return {mode:'legacy',bottom:null,vertices:h.geometry.attributes.position.count};
    // Hand meshes have identity local rotation in the existing host.
    if(h.rotation.x!==0||h.rotation.y!==0||h.rotation.z!==0)return {mode:'legacy',reason:'rotation',bottom:null,vertices:h.geometry.attributes.position.count};
    const bottom=extremityFloorBottom(handGeos[i].boundingBox,h.position.toArray(),h.scale.toArray(),actor.body.matrix);
    if(!Number.isFinite(bottom)||bottom< -1e-6)return {mode:'legacy',reason:'floor',bottom,vertices:h.geometry.attributes.position.count};
    h.geometry=handGeos[i];h.material=material;return {mode:'talon',bottom,vertices:h.geometry.attributes.position.count};
   });
   latest={time,hands:rows};return latest;
  },paletteEvidence(){const sig=g=>{const c=g.attributes.color,i=c.count-1;return [c.getX(i),c.getY(i),c.getZ(i)];};return {hands:handGeos.map(sig),foot:sig(footGeo)};},snapshot(){return latest;},reset(){restore();latest=null;},
  dispose(){if(disposed)return;disposed=true;restore();for(const g of owned)g.dispose();latest=null;}};
}
