import {sculptPoint,heroFormSampler,minimalEnemyPoint,MINIMAL_ENEMY_KINDS} from '../anatomy.mjs';
import {livingSkinTint} from './living-skin.mjs';
import {createSpeciesTeeth,createFaceGeometryBank,FACE_PARTS} from './species-face.mjs';
export const STATIC_PREVIEW_KINDS=Object.freeze(['enemy','biter','intern','reject']);
// Preserve the original torso geometry. Player morphs and deforming limbs
// remain actor-owned, never borrowed from this bank.
export function createPreviewCoreGeometry(THREE,kind,pattern=null,{heroDetail=false,heroForm='classic',enemyMinimal=false}={}){
 const hero=heroDetail===true&&kind==='player';
 const sculpt=hero?heroFormSampler(heroForm):enemyMinimal===true?minimalEnemyPoint:sculptPoint;
 const geometry=new THREE.SphereGeometry(1,hero?48:28,hero?32:20);
 try{
  const attr=geometry.attributes.position,colors=new Float32Array(attr.count*3);
  for(let i=0;i<attr.count;i++){
   const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i);
   colors.set(livingSkinTint(x,y,z,kind,0,pattern),i*3);attr.setXYZ(i,...sculpt(x,y,z,kind));
  }
  attr.needsUpdate=true;geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.computeVertexNormals();geometry.computeBoundingSphere();return geometry;
 }catch(e){geometry.dispose();throw e;}
}
// Preview owns one bank; actors borrow immutable geometry only.
export function createPreviewStaticGeometryBank(THREE,mergeGeometries){
 const cache=new Map(),faces=createFaceGeometryBank(THREE);let disposed=false;
 return Object.freeze({
  get(kind,part,{enemyMinimal=false}={}){
   if(disposed)throw Error('Static preview geometry bank disposed');
   if(!STATIC_PREVIEW_KINDS.includes(kind))throw new RangeError('Unsupported shared preview kind');
   if(FACE_PARTS.includes(part))return faces.get(kind,part);
   const minimal=enemyMinimal===true&&part==='core'&&MINIMAL_ENEMY_KINDS.includes(kind);
   const key=part==='ball'||part==='rod'?part:kind+':'+part+(minimal?':minimal':'');
   if(!['ball','rod','core','teeth'].includes(part))throw new RangeError('Unknown static preview part');
   if(!cache.has(key)){
    const geometry=part==='ball'?new THREE.SphereGeometry(1,16,12):part==='rod'?new THREE.CylinderGeometry(1,1,1,6):part==='core'?createPreviewCoreGeometry(THREE,kind,null,{enemyMinimal:minimal}):createSpeciesTeeth(THREE,mergeGeometries,kind);
    cache.set(key,geometry);
   }return cache.get(key);
  },
  get size(){return cache.size+faces.size;},
  dispose(){if(disposed)return;disposed=true;for(const g of cache.values())g.dispose();cache.clear();faces.dispose();}
 });
}
