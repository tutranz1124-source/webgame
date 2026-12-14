import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createBridgeboundWarrior} from './bridgebound-warrior-model.mjs';
import {createBridgeboundGauntletAttunement} from './bridgebound-gauntlet-attunement.mjs';
import {replayWeightedArt} from './bridgebound-warrior-weighted-replay.mjs';
const vec=new THREE.Vector3(),quat=new THREE.Quaternion(),box=new THREE.Box3();
test('C weighted choreography on actual A20 warrior rigs preserves authoritative contacts, cuff alignment and grounded boots',()=>{
 const stats={frames:0,changed:0,contacts:0,second:0,reactions:0,fire:0,earth:0,baseClamped:0,weightedClamped:0,maxWristDelta:0,maxWristError:0,maxCuffError:0,minBootFloor:Infinity};
 for(const [profile,policy] of [['baseline','technique'],['masteryTrial','technique'],['masteryTrial','mastery']])for(const element of ['fire','earth'])for(const reduced of [false,true]){
  // Test both art banks independently; motion comparisons share the same art.
  const artProfile=reduced?'classic':'abyssForged',bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:artProfile});
  const models=[0,1].map(()=>createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank:bank}));
  const fx=models.map(m=>createBridgeboundGauntletAttunement(THREE,mergeGeometries,m.root));
  try{replayWeightedArt({element,profile,policy,reduced},({base:b,weighted:w,events,root})=>{
   const frames=[b,w];
   for(const key of ['heading','attackId','windowId','phase','posePhase','poseProgress','element','reactionEventId','defenseWeight'])assert.equal(w[key],b[key]);
   stats.baseClamped+=b.unreachable;stats.weightedClamped+=w.unreachable;
   if(JSON.stringify(b.arms)!==JSON.stringify(w.arms)){stats.changed++;if(w.element)stats[w.element]++;}
   for(let i=0;i<2;i++){
    const m=models[i],f=frames[i];m.root.position.set(...root);m.root.rotation.y=f.heading;
    assert.ok(m.update(f));fx[i].setElement(f.element??null);m.root.updateMatrixWorld(true);
    for(const [k,n] of ['right','left'].entries()){
     const hand=m.root.getObjectByName('g15-gauntlet-'+n),target=m.root.localToWorld(new THREE.Vector3(...f.arms[k].end));
     const error=hand.getWorldPosition(vec).distanceTo(target);stats.maxWristError=Math.max(stats.maxWristError,error);assert.ok(error<1e-5);
     const elbow=m.root.localToWorld(new THREE.Vector3(...f.arms[k].joint)),cuff=vec.set(0,1,0).applyQuaternion(hand.getWorldQuaternion(quat)).normalize();
     const e=cuff.distanceTo(elbow.sub(target).normalize());stats.maxCuffError=Math.max(stats.maxCuffError,e);assert.ok(e<1e-5);
     assert.equal(f.arms[k].stretch,1);
    }
    m.root.traverse(o=>{if(o.name==='g15-boot'){const y=box.setFromObject(o,true).min.y;stats.minBootFloor=Math.min(stats.minBootFloor,y);assert.ok(y>=-1e-5);}});
   }
   for(let k=0;k<2;k++)stats.maxWristDelta=Math.max(stats.maxWristDelta,Math.hypot(...w.arms[k].end.map((v,j)=>v-b.arms[k].end[j])));
   for(const e of events)if(e.kind==='contact'&&e.sourceId===0){
    assert.equal(w.attackId,e.attackId);assert.equal(w.windowId,e.windowId);assert.deepEqual(w.arms,b.arms);stats.contacts++;if(e.windowId===1)stats.second++;
   }
   if(w.reactionEventId!==null)stats.reactions++;
   stats.frames++;
  });}finally{for(const x of fx)x.dispose();for(const x of models)x.dispose();bank.dispose();}
 }
 for(const k of ['frames','changed','contacts','second','reactions','fire','earth'])assert.ok(stats[k]>0,k);
 assert.ok(stats.weightedClamped<=stats.baseClamped);console.log('G15_C_WEIGHTED_RIG '+JSON.stringify(stats));
});
