// Renderer-only attachment contract. Inputs are explicit ROOT-LOCAL socket
// transforms from a future B solver. No time, target, gameplay or IK authority.
// Pair sockets use the artwork's local axes; gauntlet +Y is the cuff.
// Two-handed weapons have fixed spacing, never stretch or move solved hands.
import {createArsenalArt} from './bridgebound-arsenal-art.mjs';
export const CHAIN_LINK_COUNT=12,CHAIN_PITCH=3.1,CHAIN_BASE=5.65;
export const SECONDARY_GRIP_TOLERANCE=.1;
const tuple=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
export function createArsenalAttachment(THREE,mergeGeometries,id,options={}){
 const art=createArsenalArt(THREE,mergeGeometries,id,options),{root,parts,grips}=art;
 const up=new THREE.Vector3(0,1,0);let disposed=false;
 root.visible=false;
 const vector=v=>new THREE.Vector3(...v);
 function socket(s){if(!s||!tuple(s.position,3)||!tuple(s.quaternion,4))return null;
  const q=new THREE.Quaternion(...s.quaternion),length=q.length();
  if(!Number.isFinite(length)||Math.abs(length-1)>1e-5)return null;
  return {p:vector(s.position),q:q.normalize()};}
 function update(frame){
  if(disposed)throw Error('Arsenal attachment disposed');
  const fail=reason=>{root.visible=false;return Object.freeze({ok:false,reason});};
  if(!frame||frame.weaponId!==id)return fail('weapon-mismatch');
  const sockets={};for(const g of grips){const s=socket(frame.sockets?.[g.hand]);if(!s)return fail('invalid-socket');sockets[g.hand]=s;}
  const transforms=[];let secondaryError=0;
  if(parts.length===2){for(const hand of ['left','right'])transforms.push(sockets[hand]);}
  else{
   const {p,q}=sockets.right;
   if(grips.length===2){
    const offset=vector(grips[1].point).sub(vector(grips[0].point)).applyQuaternion(q);
    secondaryError=p.clone().add(offset).distanceTo(sockets.left.p);
    if(!Number.isFinite(secondaryError)||secondaryError>SECONDARY_GRIP_TOLERANCE)return fail('secondary-grip-mismatch');
   }
   transforms.push({p,q});
  }
  let chain=null;
  if(id==='chainWhip'){
   const rows=frame.chainPoints;
   if(!Array.isArray(rows)||rows.length!==CHAIN_LINK_COUNT+1||!rows.every(v=>tuple(v,3)))return fail('invalid-chain');
   const pts=rows.map(vector);
   if(pts[0].distanceTo(new THREE.Vector3(0,CHAIN_BASE,0))>1e-5)return fail('chain-root-mismatch');
   chain=[];
   for(let i=0;i<CHAIN_LINK_COUNT;i++){
    const d=pts[i+1].clone().sub(pts[i]),len=d.length();
    if(!Number.isFinite(len)||Math.abs(len-CHAIN_PITCH)>1e-5)return fail('chain-length-mismatch');
    const q=new THREE.Quaternion().setFromUnitVectors(up,d.multiplyScalar(1/len));
    q.multiply(new THREE.Quaternion().setFromAxisAngle(up,i%2?Math.PI/2:0));
    chain.push({p:pts[i].clone().lerp(pts[i+1],.5),q});
   }
   chain.push({p:pts.at(-1),q:new THREE.Quaternion().setFromUnitVectors(up,pts.at(-1).clone().sub(pts.at(-2)).normalize())});
  }
  for(let i=0;i<parts.length;i++){parts[i].position.copy(transforms[i].p);parts[i].quaternion.copy(transforms[i].q);}
  if(chain){for(let i=0;i<CHAIN_LINK_COUNT;i++){art.chain.links[i].position.copy(chain[i].p);art.chain.links[i].quaternion.copy(chain[i].q);}art.chain.tip.position.copy(chain.at(-1).p);art.chain.tip.quaternion.copy(chain.at(-1).q);}
  root.visible=true;return Object.freeze({ok:true,secondaryError});
 }
 // World-space AABB diagnostic only; includes handle/hand contact and false
 // positives. Never used to change animation, hit, damage, or visibility.
 function clearance(obstacles){
  if(disposed)throw Error('Arsenal attachment disposed');
  if(!root.visible)return null;
  if(!Array.isArray(obstacles)||!obstacles.every(b=>b?.isBox3&&!b.isEmpty()&&[...b.min.toArray(),...b.max.toArray()].every(Number.isFinite)))throw RangeError('Invalid clearance obstacles');
  root.updateWorldMatrix(true,true);let meshes=0,overlaps=0;
  root.traverse(o=>{if(!o.isMesh)return;meshes++;const b=new THREE.Box3().setFromObject(o,true);for(const obstacle of obstacles)if(b.intersectsBox(obstacle))overlaps++;});
  return Object.freeze({meshes,overlaps});
 }
 function dispose(){if(disposed)return;disposed=true;art.dispose();}
 return Object.freeze({id,root,parts,grips,update,clearance,dispose});
}
