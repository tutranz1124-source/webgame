// C-only render adapter for the approved A29/B fixed-length socket contract.
// No IK, timing, damage, target selection or wrist-roll authority.
import {createBridgeboundWarrior} from './bridgebound-warrior-model.mjs';
import {createArsenalAttachment} from './bridgebound-arsenal-attachment.mjs';
import {ARSENAL_ART_IDS} from './bridgebound-arsenal-art.mjs';
import {meshEnvelope,envelopeOverlap} from './bridgebound-oriented-clearance.mjs';
export function createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank=null,bootProfile='compact',hammerProfile='classic',feelFirstArt=false}={}){
 if(!ARSENAL_ART_IDS.includes(id))throw new RangeError('Unknown weapon');
 if(typeof feelFirstArt!=='boolean'||feelFirstArt&&!['warGauntlets','dualBlades','claws'].includes(id))throw new RangeError('Feel First art requires a reference starter');
 const silhouette=feelFirstArt?{warGauntlets:'boxer',dualBlades:'bladed',claws:'rake'}[id]:'classic';
 const warrior=createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank,bootProfile,silhouette}),root=warrior.root;
 let attachment=null,disposed=false;
 const hands={},obstacles=[];
 root.traverse(o=>{if(!o.isMesh)return;if(o.name==='g15-gauntlet-left')hands.left=o;else if(o.name==='g15-gauntlet-right')hands.right=o;else if(['g15-chest','g15-helmet','g15-pelvis','g15-upper-arm','g15-forearm','g15-vambrace'].includes(o.name))obstacles.push(o);});
 try{if(id!=='warGauntlets'){attachment=createArsenalAttachment(THREE,mergeGeometries,id,{hammerProfile});root.add(attachment.root);}}
 catch(e){warrior.dispose();throw e;}
 function update(frame){
  if(disposed)throw Error('Arsenal combat rig disposed');
  const fail=reason=>{root.visible=false;if(attachment)attachment.root.visible=false;return {ok:false,reason};};
  if(!frame||frame.weaponId!==id||!Array.isArray(frame.root)||frame.root.length!==3||!frame.root.every(Number.isFinite)||!Number.isFinite(frame.heading))return fail('invalid-frame');
  if(attachment){
   const r=attachment.update(frame);if(!r.ok)return fail(r.reason);
   for(const [i,hand] of ['right','left'].entries()){const p=frame.sockets?.[hand]?.position,a=frame.arms?.[i]?.end;if(!Array.isArray(p)||!Array.isArray(a)||Math.hypot(...p.map((v,k)=>v-a[k]))>1e-5)return fail('socket-not-solved-wrist');}
  }
  root.position.set(...frame.root);root.rotation.y=frame.heading;
  if(!warrior.update(frame))return fail('invalid-humanoid');
  // Claw shells replace the visible fist armor. Other held weapons retain
  // the existing cuff mesh; the requested weapon basis is not anatomical roll.
  for(const h of Object.values(hands))h.visible=id!=='claws';
  root.updateWorldMatrix(true,true);
  return {ok:true};
 }
 function clearance(){
  if(disposed)throw Error('Arsenal combat rig disposed');
  if(!root.visible)return null;
  const weapons=[];if(attachment)attachment.root.traverse(o=>{if(o.isMesh)weapons.push(o);});else weapons.push(...Object.values(hands));
  const box=o=>new THREE.Box3().setFromObject(o,true),obs=obstacles.map(o=>({o,box:box(o),env:meshEnvelope(THREE,o)}));
  const stats={torsoAABB:0,torsoSAT:0,armAABB:0,armSAT:0,maxDepth:0};
  for(const w of weapons){const wb=box(w),we=meshEnvelope(THREE,w);for(const b of obs){if(!wb.intersectsBox(b.box))continue;const key=['g15-chest','g15-helmet','g15-pelvis'].includes(b.o.name)?'torso':'arm';stats[key+'AABB']++;const r=envelopeOverlap(THREE,we,b.env);if(r.overlap){stats[key+'SAT']++;stats.maxDepth=Math.max(stats.maxDepth,r.minDepth);}}}
  return stats;
 }
 function dispose(){if(disposed)return;disposed=true;attachment?.dispose();warrior.dispose();}
 return Object.freeze({id,root,hands:Object.freeze(hands),attachment,update,clearance,dispose});
}
