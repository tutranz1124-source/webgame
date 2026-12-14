import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ELITE} from '../src/core/bridgebound.ts';
import {stonebackWarnings,warningPolygon,createStonebackTelegraph} from './stoneback-telegraph.mjs';
test('actual A19 windup warnings mirror attack timing, heading and deck-clipped reach',()=>{
 const stats={frames:0,contacts:0,interruptions:0};const b=BRIDGEBOUND_V1.bounds;
 for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const run=new BridgeboundRun('warning-'+seed+element,seed,'breach'),scene=new THREE.Scene(),view=createStonebackTelegraph(THREE,scene,{reduced:element==='earth'});let prev=[];
  try{
   for(let i=0;i<24000;i++){
    const before=run.snapshot(),skill=before.skills.find(k=>k.available),events=run.step({purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined});
    const s=run.snapshot();view.update(s);const d=view.diagnostics();assert.deepEqual(d.rows,stonebackWarnings(s));assert.equal(d.meshes,d.rows.length);
    for(const w of d.rows){
     const a=s.creatures.find(x=>x.id===w.actorId);assert.equal(w.attackId,a.attack.id);assert.equal(w.remaining,a.attack.contactTick-s.tick);assert.equal(w.reach,BRIDGEBOUND_ELITE.reach);assert.equal(w.halfAngle,Math.acos(BRIDGEBOUND_V1.weapon.arcCos));assert.equal(w.heading,Math.atan2(a.attack.heading.x,a.attack.heading.y));
     for(const [x,z] of warningPolygon(w)){assert.ok(x>=b.minX-1e-6&&x<=b.maxX+1e-6&&z>=b.minZ-1e-6&&z<=b.maxZ+1e-6);assert.ok(Math.hypot(x-w.x,z-w.z)<=w.reach+1e-6);}
     stats.frames++;
    }
    for(const e of events){
     if(e.kind==='contact'&&e.definitionId==='stonebackSlam'){assert.ok(prev.some(w=>w.attackId===e.attackId&&w.contactTick===s.tick));assert.ok(!d.rows.some(w=>w.attackId===e.attackId));stats.contacts++;}
     if(e.kind==='attackInterrupted'&&prev.some(w=>w.actorId===e.actorId&&w.attackId===e.attackId)){assert.ok(!d.rows.some(w=>w.attackId===e.attackId));stats.interruptions++;}
    }
    const frozen=run.snapshot();view.update(s);assert.deepEqual(view.diagnostics(),d);assert.deepEqual(run.snapshot(),frozen);
    prev=d.rows;if(s.status==='defeat')break;
   }
   view.reset();assert.equal(view.diagnostics().meshes,0);
  }finally{view.dispose();view.dispose();}
  assert.equal(scene.children.length,0);
 }
 assert.ok(stats.frames>0&&stats.contacts>0);console.log('G15_D_STONEBACK_WARNINGS '+JSON.stringify(stats));
});
