import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createBridgeboundWarrior,WARRIOR_BOOT_PROFILES} from './bridgebound-warrior-model.mjs';
import {createBridgeboundGauntletAttunement} from './bridgebound-gauntlet-attunement.mjs';
import {createBootOverlapProbe} from './bridgebound-boot-overlap.mjs';
import {replayFootwork} from './bridgebound-warrior-footwork-replay.mjs';
const angle=x=>Math.abs(Math.atan2(Math.sin(x),Math.cos(x))),box=new THREE.Box3(),v=new THREE.Vector3();
test('actual A20 attack turning plus convex boot clearance, matched compact art candidate',()=>{
 const stats={normal:0,reduced:0,contacts:0,windup:0,deadline:0,baseYaw:0,smoothYaw:0,baseOverlap:0,smoothOverlap:0,compactOverlap:0,basePairs:0,smoothPairs:0,compactPairs:0,baseDepth:0,smoothDepth:0,compactDepth:0,baseClamps:0,smoothClamps:0,minFloor:Infinity,maxSocketError:0};
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'});
 const models=['classic','classic','compact'].map(bootProfile=>createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank:bank,bootProfile}));
 const fx=models.map(m=>createBridgeboundGauntletAttunement(THREE,mergeGeometries,m.root,{profile:'abyssForged'}));
 const boots=models.map(m=>{const b=[];m.root.traverse(o=>{if(o.name==='g15-boot')b.push(o);});assert.equal(b.length,2);return b;});
 const probes=boots.map((b,i)=>createBootOverlapProbe(b[0].geometry,WARRIOR_BOOT_PROFILES[i===2?'compact':'classic']));
 try{
  for(const p of probes){assert.ok(p([0,0,0]).overlap);assert.ok(!p([100,0,0]).overlap);assert.ok(!p([0,100,0]).overlap);}
  assert.throws(()=>createBridgeboundWarrior(THREE,mergeGeometries,{bootProfile:'unknown'}),RangeError);
  for(const [profile,element] of [['baseline','fire'],['masteryTrial','earth']])for(const reduced of [false,true]){
   let prior=null;
   replayFootwork({profile,element,reduced,compare:'attackTurn'},x=>{
    const frames=[x.base,x.bounded,x.bounded],a=x.snapshot.player.attack,s=x.bounded;
    for(const key of ['attackId','windowId','phase','poseProgress','element'])assert.equal(x.base[key],s[key]);
    assert.deepEqual(x.base.arms,s.arms);assert.deepEqual(x.base.body,s.body);
    if(a&&a.phase!=='windup')assert.equal(s.heading,Math.atan2(a.heading.x,a.heading.y));
    if(prior!==null&&!reduced){stats.baseYaw=Math.max(stats.baseYaw,angle(x.base.heading-prior[0]));stats.smoothYaw=Math.max(stats.smoothYaw,angle(s.heading-prior[1]));assert.ok(angle(s.heading-prior[1])<=.18+1e-9||s.locomotion.deadlineCorrection);}
    prior=[x.base.heading,s.heading];
    if(!reduced){stats.windup+=Number(s.locomotion.turningWindup);stats.deadline+=Number(s.locomotion.deadlineCorrection);stats.baseClamps+=x.base.legs.filter(l=>l.clamped).length;stats.smoothClamps+=s.legs.filter(l=>l.clamped).length;}
    for(let i=0;i<3;i++){
     const m=models[i],f=frames[i],b=boots[i],prefix=['base','smooth','compact'][i];
     m.root.position.set(...x.root);m.root.rotation.y=f.heading;assert.ok(m.update(f));fx[i].setElement(f.element);m.root.updateMatrixWorld(true);
     for(let k=0;k<2;k++){
      const l=f.legs[k],target=m.root.localToWorld(new THREE.Vector3(l.end[0],l.end[1],l.end[2]+1.4));
      const err=b[k].getWorldPosition(v).distanceTo(target);assert.ok(err<1e-5);stats.maxSocketError=Math.max(stats.maxSocketError,err);
      const floor=box.setFromObject(b[k],true).min.y;assert.ok(floor>=-1e-5);stats.minFloor=Math.min(stats.minFloor,floor);
      assert.equal(b[k].rotation.y,0);assert.deepEqual(b[k].scale.toArray(),WARRIOR_BOOT_PROFILES[i===2?'compact':'classic']);
     }
     if(!reduced){
      const delta=b[1].position.clone().sub(b[0].position).toArray(),hit=probes[i](delta);
      stats[prefix+'Overlap']+=Number(hit.overlap);stats[prefix+'Pairs']+=hit.panelPairs;stats[prefix+'Depth']=Math.max(stats[prefix+'Depth'],hit.minDepth);
     }
    }
    assert.deepEqual(boots[1].map(b=>b.position.toArray()),boots[2].map(b=>b.position.toArray()));
    for(const e of x.events)if(e.kind==='contact'&&e.sourceId===0){assert.equal(s.attackId,e.attackId);assert.equal(s.windowId,e.windowId);assert.equal(s.heading,x.base.heading);stats.contacts++;}
    stats[reduced?'reduced':'normal']++;
   });
  }
  assert.ok(stats.normal&&stats.reduced&&stats.contacts&&stats.windup);assert.ok(stats.smoothYaw<stats.baseYaw);assert.equal(stats.deadline,0);assert.ok(stats.smoothClamps<=stats.baseClamps);
  // Compact is an optional art experiment. Nested convex envelopes must
  // never add overlap frames in matched actual poses; do not promise zero.
  assert.ok(stats.compactOverlap<=stats.smoothOverlap);
  console.log('G15_C_ATTACK_BOOT_RIG '+JSON.stringify(stats));
 }finally{for(const f of fx)f.dispose();for(const m of models)m.dispose();bank.dispose();}
});
