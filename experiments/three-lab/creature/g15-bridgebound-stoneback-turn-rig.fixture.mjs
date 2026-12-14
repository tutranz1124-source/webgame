import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {replayStonebackLifecycle} from './bridgebound-stoneback-lifecycle-replay.mjs';
import {createBridgeboundStoneback} from './bridgebound-stoneback-model.mjs';
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const vec=new THREE.Vector3(),box=new THREE.Box3();
test('C actual bounded turn rig: mesh feet, floor, reaction, death and contact parity',()=>{
 const stats={frames:0,turns:0,contacts:0,locks:0,lockDrift:0,vertices:0,baseFoot:0,turnFoot:0,baseYaw:0,turnYaw:0,deaths:0};
 for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const reduced of [false,true]){
  const baseline=new Map(),prior=new Map(),a=createBridgeboundStoneback(THREE),b=createBridgeboundStoneback(THREE);
  try{
   replayStonebackLifecycle(seed,element,reduced,({snapshot:s,out})=>{
    if(out.active.length||out.captured.length||out.deaths.length)baseline.set(s.tick,{active:out.active,accepted:out.accepted,captured:out.captured.map(x=>x.terminalEventId),deaths:out.deaths.map(x=>x.terminalEventId)});
   });
   replayStonebackLifecycle(seed,element,reduced,({snapshot:s,out})=>{
    const raw=baseline.get(s.tick);
    if(!raw){assert.equal(out.active.length+out.captured.length+out.deaths.length,0);prior.clear();return;}
    assert.deepEqual(out.accepted,raw.accepted);assert.deepEqual(out.captured.map(x=>x.terminalEventId),raw.captured);assert.deepEqual(out.deaths.map(x=>x.terminalEventId),raw.deaths);
    const present=new Set();
    for(const row of out.active){
     const old=raw.active.find(x=>x.actorId===row.actorId);assert.ok(old);present.add(row.actorId);
     assert.deepEqual(row.pose.root,old.pose.root);assert.equal(row.pose.attackId,old.pose.attackId);assert.equal(row.pose.phase,old.pose.phase);
     assert.ok(a.updateReaction(old.pose,old.stance,old.reaction));assert.ok(b.updateReaction(row.pose,row.stance,row.reaction));
     a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true);
     assert.equal(b.root.rotation.y,row.pose.yaw);assert.equal(row.stance.yaw,row.pose.yaw);assert.ok(!row.turn.deadlineCorrection);
     assert.ok(box.setFromObject(b.root,true).min.y>=-1e-5);
     b.root.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){vec.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);assert.ok(vec.toArray().every(Number.isFinite)&&vec.y>=-1e-5);stats.vertices++;}});
     const sample=(m,r)=>r.stance.feet.map(f=>{const x=m.root.getObjectByName('stoneback-leg-'+f.side+'-foot').getWorldPosition(vec).toArray();assert.ok(distance(x,f.world)<1e-6);if(f.locked)assert.ok(distance(x,f.anchor)<1e-6);return {point:x,locked:f.locked};});
     const af=sample(a,old),bf=sample(b,row),prev=prior.get(row.actorId);
     if(prev&&prev.tick+1===s.tick){
      stats.baseYaw=Math.max(stats.baseYaw,Math.abs(angle(old.pose.yaw-prev.ay)));stats.turnYaw=Math.max(stats.turnYaw,Math.abs(angle(row.pose.yaw-prev.by)));
      for(let k=0;k<2;k++){stats.baseFoot=Math.max(stats.baseFoot,distance(af[k].point,prev.af[k].point));stats.turnFoot=Math.max(stats.turnFoot,distance(bf[k].point,prev.bf[k].point));if(bf[k].locked&&prev.bf[k].locked){const d=distance(bf[k].point,prev.bf[k].point);stats.lockDrift=Math.max(stats.lockDrift,d);assert.ok(d<1e-6);stats.locks++;}}
     }
     prior.set(row.actorId,{tick:s.tick,af,bf,ay:old.pose.yaw,by:row.pose.yaw});
     stats.frames++;stats.turns+=Number(row.turn.turning);
     if(row.pose.phase==='contact'){const actor=s.creatures.find(x=>x.id===row.actorId);assert.ok(actor.attack);assert.ok(Math.abs(angle(row.pose.yaw-Math.atan2(actor.attack.heading.x,actor.attack.heading.y)))<1e-9);stats.contacts++;}
    }
    for(const d of out.deaths){assert.ok(b.updateDeath(d));assert.ok(Math.abs(box.setFromObject(b.root,true).min.y)<1e-5);stats.deaths++;}
    for(const id of prior.keys())if(!present.has(id))prior.delete(id);
   },{turnSmoothing:true});
  }finally{a.dispose();b.dispose();}
 }
 for(const key of ['frames','turns','contacts','locks','vertices','deaths'])assert.ok(stats[key]>0,key);
 assert.ok(stats.turnYaw<=.12+1e-9);assert.ok(stats.turnFoot<stats.baseFoot);
 console.log('G15_C_ACTUAL_TURN '+JSON.stringify(stats));
});
