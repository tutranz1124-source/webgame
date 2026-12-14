import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1 as R,BRIDGEBOUND_ANCHORS} from '../src/core/bridgebound.ts';
import {advanceBridgeboundReactions} from '../experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
import {createBridgeboundStoneBridge} from '../experiments/three-lab/world/bridgebound-stone-bridge.mjs';
import {createWarriorPresentation} from './warrior-presentation.mjs';
test('D host composes exact A02 B04 C05 live warrior and C04 stone bridge',()=>{
  const scene=new THREE.Scene(),stone=createBridgeboundStoneBridge(THREE,scene,R.bounds,BRIDGEBOUND_ANCHORS);
  const hero=createWarriorPresentation(THREE,scene,R),run=new BridgeboundRun('actual',0);
  let reaction=null,out=0,incoming=0,bought=false,seconds=0;
  try{
    hero.step(run.snapshot(),null);
    for(let i=0;i<3600;i++){
      const before=run.snapshot();
      const purchase=!bought&&before.availableSkillPoints>0?{runId:before.runId,skillId:'doubleStrike'}:undefined;
      const events=run.step({purchase}),s=run.snapshot();
      if(events.some(e=>e.kind==='skillPurchased'))bought=true;
      const next=advanceBridgeboundReactions(reaction,s,events);assert.equal(next.gap,false);reaction=next.state;
      hero.step(s,reaction);
      const diag=hero.diagnostics();hero.step(s,reaction);assert.deepEqual(hero.diagnostics(),diag);
      assert.deepEqual(hero.root.position.toArray(),[s.player.position.x,0,s.player.position.y]);
      if(s.status==='defeat'){assert.equal(hero.root.visible,false);break;}
      assert.equal(hero.root.visible,true);
      for(const e of events)if(e.kind==='contact'&&e.hpDamage>0){
        if(e.sourceId===0){out++;assert.equal(diag.attackId,e.attackId);assert.equal(diag.windowId,e.windowId);if(e.windowId===1)seconds++;}
        if(e.targetId===0){incoming++;assert.equal(diag.reactionEventId,e.eventId);}
      }
    }
    assert.ok(out>0&&incoming>0&&bought&&seconds>0);
    const diag=hero.diagnostics();assert.ok(diag.contactFrames>=out&&diag.reactionFrames>=incoming);
    assert.equal(stone.layout.instanceCount,173);
    assert.deepEqual(stone.layout.bounds,R.bounds);
    hero.step(new BridgeboundRun('fresh',0).snapshot(),null);
    assert.equal(hero.diagnostics().contactFrames,0);assert.equal(hero.diagnostics().frames,1);
    console.log('G15_D06_ACTUAL',JSON.stringify({out,incoming,...diag}));
  }finally{hero.dispose();stone.dispose();}
  assert.equal(scene.children.length,0);
});

test('D opt-in forged art preserves actual B13 transforms and receipts with distinct geometry',()=>{
 const scene=new THREE.Scene(),a=createWarriorPresentation(THREE,scene,R),b=createWarriorPresentation(THREE,scene,R,{artProfile:'abyssForged'});
 const run=new BridgeboundRun('forged-pair',0);let reaction=null,contacts=0,changed=0;
 function geometry(hero){let n=0;hero.root.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});return n;}
 try{
  a.step(run.snapshot(),null);b.step(run.snapshot(),null);
  assert.equal(a.diagnostics().artProfile,'classic');assert.equal(b.diagnostics().artProfile,'abyssForged');
  const classic=geometry(a),forged=geometry(b);assert.ok(forged>classic&&forged<=classic*1.35);
  for(let i=0;i<3600;i++){
   const before=run.snapshot(),skill=before.skills.find(x=>x.available);
   const events=run.step({purchase:skill?{runId:before.runId,skillId:skill.id}:undefined}),s=run.snapshot();
   const n=advanceBridgeboundReactions(reaction,s,events);assert.ok(n&&!n.gap);reaction=n.state;
   a.step(s,reaction);b.step(s,reaction);
   assert.deepEqual(a.poseRows(),b.poseRows());assert.deepEqual(a.root.position.toArray(),b.root.position.toArray());
   assert.deepEqual(a.root.quaternion.toArray(),b.root.quaternion.toArray());
   const da=a.diagnostics(),db=b.diagnostics();assert.deepEqual({...da,artProfile:null},{...db,artProfile:null});
   contacts+=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0).length;
   if(a.root.visible)changed++;
   if(s.status==='defeat')break;
  }
  assert.ok(contacts>0&&changed>0);console.log('G15_D_FORGED_HOST '+JSON.stringify({classic,forged,contacts,frames:changed}));
 }finally{a.dispose();b.dispose();}
 assert.equal(scene.children.length,0);
});
