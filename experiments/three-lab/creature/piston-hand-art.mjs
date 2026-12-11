// G14C18 reusable Piston art bank and reversible right-hand mesh override.
// C owns visual resources only. D owns practice gate, pose, floor/clearance and lifecycle.
// Call prepare BEFORE the host's talon/mutation prepare, apply AFTER normal hand selection.
import {createStarterArtGeometry} from './starter-weapon-art.mjs';
const rankOK=r=>Number.isInteger(r)&&r>=1&&r<=5;
export function pistonArtRank(progression,enabled){
 return enabled===true&&rankOK(progression?.pistonFist)?progression.pistonFist:0;
}
export function createPistonHandArt({THREE,hand,pistonStyle='baseline'}){
 if(!THREE||!hand?.geometry||!hand?.material)throw RangeError('Expected existing right hand mesh');
 if(!['baseline','forged','siege'].includes(pistonStyle))throw RangeError('Invalid Piston art style');
 const bank=new Map();let material=null,saved=null,disposed=false;
 function restore(){
  if(!saved)return;
  // Never undo a higher-priority mutation or unrelated material write.
  if(hand.geometry===saved.owned){
   hand.geometry=saved.geometry;
   if(hand.material===material)hand.material=saved.material;
  }else if(hand.material===material){
   // A caller replaced geometry only; remove our owned material, not its geometry.
   hand.material=saved.material;
  }
  saved=null;
 }
 function get(rank){
  if(bank.has(rank))return bank.get(rank);
  const g=createStarterArtGeometry(THREE,'pistonFist',rank,{pistonStyle});
  try{
   g.computeBoundingBox();
   if(!material)material=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.48,metalness:.12});
   bank.set(rank,g);return g;
  }catch(error){g.dispose();throw error;}
 }
 return {prepare:restore,
  apply({enabled=false,progression,ordinaryGeometries=[],acceptGeometry}={}){
   if(disposed)throw Error('Piston art disposed');
   restore();
   const rank=pistonArtRank(progression,enabled);
   if(!rank)return {mode:'disabled',rank:0};
   if(!Array.isArray(ordinaryGeometries)||!ordinaryGeometries.includes(hand.geometry))return {mode:'mutation-priority',rank};
   // Host must positively accept this actual bounding box and pose before override.
   if(typeof acceptGeometry!=='function')return {mode:'clearance-unavailable',rank};
   const geometry=get(rank);
   if(acceptGeometry({geometry,hand,rank})!==true)return {mode:'clearance-rejected',rank};
   saved={geometry:hand.geometry,material:hand.material,owned:geometry};
   hand.geometry=geometry;hand.material=material;
   return {mode:'piston',rank,vertices:geometry.attributes.position.count,triangles:geometry.index.count/3};
  },
  reset:restore,
  dispose(){if(disposed)return;restore();disposed=true;for(const g of bank.values())g.dispose();bank.clear();material?.dispose();material=null;}
 };
}
