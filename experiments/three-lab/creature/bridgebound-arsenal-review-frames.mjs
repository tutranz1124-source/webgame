// Synthetic equipment review samples only. These are not attack clips, earned
// states or a substitute for B's weapon-specific solved hand/chain frames.
import {CHAIN_LINK_COUNT,CHAIN_PITCH,CHAIN_BASE} from './bridgebound-arsenal-attachment.mjs';
import {ARSENAL_ART_GRIPS} from './bridgebound-arsenal-art.mjs';
export function arsenalReviewFrame(THREE,id,index){
 if(![0,1,2].includes(index)||!Object.hasOwn(ARSENAL_ART_GRIPS,id))throw RangeError('Unknown review sample');
 const q=new THREE.Quaternion().setFromEuler(new THREE.Euler([.2,-.65,.8][index],[.1,.45,-.3][index],[.2,-.35,.55][index]));
 const p=new THREE.Vector3(12,34,14),right={position:p.toArray(),quaternion:q.toArray()};
 const left={position:[-12,34,14],quaternion:new THREE.Quaternion().setFromEuler(new THREE.Euler(.2,-.35,-.25)).toArray()};
 if(['warhammer','spear'].includes(id))left.position=p.clone().add(new THREE.Vector3(...ARSENAL_ART_GRIPS[id][1].point).applyQuaternion(q)).toArray();
 const frame={weaponId:id,sockets:{right,left}};
 if(id==='chainWhip'){
  const points=[[0,CHAIN_BASE,0]];
  for(let i=0;i<CHAIN_LINK_COUNT;i++){
   const a=[0,.14,-.22][index]*i,prev=points.at(-1);
   points.push([prev[0]+Math.sin(a)*CHAIN_PITCH,prev[1]+Math.cos(a)*CHAIN_PITCH,prev[2]]);
  }frame.chainPoints=points;
 }
 return frame;
}
