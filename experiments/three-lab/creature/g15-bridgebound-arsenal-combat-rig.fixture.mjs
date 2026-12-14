import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {ARSENAL_ART_IDS} from './bridgebound-arsenal-art.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {replayArsenalCombat} from './bridgebound-arsenal-combat-replay.mjs';
test('six actual rank-one weapon rigs consume solved poses and report bounded clearance candidates',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),rows=[];
 try{for(const id of ARSENAL_ART_IDS){
  const rig=createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank}),scene=new THREE.Scene();scene.add(rig.root);
  const stats={id,frames:0,contacts:0,positive:0,samples:0,torsoFrames:0,armFrames:0,torsoAABB:0,torsoSAT:0,armAABB:0,armSAT:0,maxDepth:0,maxSocketError:0,maxGripError:0,maxCorrection:0};
  try{for(const reduced of [false,true])replayArsenalCombat({id,reduced},({snapshot:s,events,frame:f})=>{
   const result=rig.update(f);assert.equal(result.ok,true,JSON.stringify({id,tick:s.tick,result}));stats.frames++;
   assert.deepEqual(rig.root.position.toArray(),f.root);
   for(const [i,hand] of ['right','left'].entries()){const p=rig.hands[hand].getWorldPosition(new THREE.Vector3()),target=rig.root.localToWorld(new THREE.Vector3(...f.arms[i].end)),err=p.distanceTo(target);assert.ok(err<1e-5);stats.maxSocketError=Math.max(stats.maxSocketError,err);}
   if(rig.attachment){for(const g of rig.attachment.grips){const part=rig.attachment.parts.length===2?rig.attachment.parts[g.hand==='left'?0:1]:rig.attachment.parts[0];const p=part.localToWorld(new THREE.Vector3(...g.point)),q=rig.root.localToWorld(new THREE.Vector3(...f.sockets[g.hand].position)),err=p.distanceTo(q);assert.ok(err<1e-5);stats.maxGripError=Math.max(stats.maxGripError,err);}
    stats.maxCorrection=Math.max(stats.maxCorrection,f.gripCorrection);
   }
   const contact=events.filter(e=>e.kind==='contact'&&e.sourceId===0);
   if(contact.length){stats.contacts++;for(const e of contact){assert.equal(f.attackId,e.attackId);assert.equal(f.windowId,e.windowId);stats.positive+=Number(e.hpDamage>0);}}
   if(!reduced&&(s.tick%8===0||contact.length)){const c=rig.clearance();assert.ok(c.torsoSAT<=c.torsoAABB&&c.armSAT<=c.armAABB);stats.samples++;stats.torsoFrames+=Number(c.torsoSAT>0);stats.armFrames+=Number(c.armSAT>0);for(const k of ['torsoAABB','torsoSAT','armAABB','armSAT'])stats[k]+=c[k];stats.maxDepth=Math.max(stats.maxDepth,c.maxDepth);}
  });
  assert.ok(stats.frames&&stats.contacts&&stats.positive&&stats.samples);assert.equal(rig.update(null).ok,false);assert.equal(rig.root.visible,false);assert.equal(rig.clearance(),null);rows.push(stats);
  }finally{rig.dispose();rig.dispose();assert.equal(scene.children.length,0);}
 }}finally{bank.dispose();}
 console.log('G15_C_ARSENAL_COMBAT_RIG '+JSON.stringify(rows));
});
