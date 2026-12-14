// G15C03: renderer-neutral resource bank for the approved C02 art.
// Owns only immutable shared equipment geometry/materials, not actors or poses.
// A host acquires a tier before attaching meshes, detaches all borrowers before
// release, and disposes the bank after every lease has been released.
import {createWarGauntletGeometry,createWarriorArmorGeometry,createBridgeboundEquipmentMaterial,BRIDGEBOUND_ART_VERSION,BRIDGEBOUND_ART_PROFILES} from './bridgebound-warrior-art.mjs';
const TIERS=Object.freeze(['initiate','adept','master']);
const PARTS=Object.freeze(['helmet','chest','pauldron','boot','greave','vambrace','cuisses']);
export function createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile='classic'}={}){
 if(!BRIDGEBOUND_ART_PROFILES.includes(profile))throw new RangeError('Invalid visual art profile');
 if(BRIDGEBOUND_ART_VERSION!==2||typeof mergeGeometries!=='function')throw new RangeError('Expected C02 equipment art');
 const cache=new Map();let material=null,lining=null,disposed=false,leases=0;
 function build(tier){
  const geometries={};
  try{
   for(const part of PARTS)geometries[part]=createWarriorArmorGeometry(THREE,mergeGeometries,part,{tier,profile});
   geometries.leftGauntlet=createWarGauntletGeometry(THREE,mergeGeometries,{side:-1,tier,profile});
   geometries.rightGauntlet=createWarGauntletGeometry(THREE,mergeGeometries,{side:1,tier,profile});
   if(!material)material=createBridgeboundEquipmentMaterial(THREE,{profile});
   if(!lining)lining=new THREE.MeshStandardMaterial({color:profile==='classic'?0x34383e:profile==='feelForged'?0x59616b:0x403039,roughness:.8});
   return Object.freeze({tier,geometries:Object.freeze(geometries),material,lining});
  }catch(e){for(const g of Object.values(geometries))g.dispose();throw e;}
 }
 return {
  acquire(tier='initiate'){
   if(disposed)throw Error('Equipment bank disposed');
   if(!TIERS.includes(tier))throw new RangeError('Unknown equipment tier');
   if(!cache.has(tier))cache.set(tier,build(tier));
   leases++;let active=true;
   const bundle=cache.get(tier);
   return Object.freeze({bundle,release(){if(active){active=false;leases--;}}});
  },
  stats(){return {tiers:cache.size,geometries:cache.size*9,materials:Number(!!material)+Number(!!lining),leases,disposed};},
  dispose(){
   if(disposed)return;
   if(leases!==0)throw Error('Detach and release all equipment leases before disposal');
   disposed=true;
   for(const bundle of cache.values())for(const g of Object.values(bundle.geometries))g.dispose();
   cache.clear();material?.dispose();lining?.dispose();material=null;lining=null;
  }
 };
}
