import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1 as R,BRIDGEBOUND_ANCHORS} from '../src/core/bridgebound.ts';
import {createFatalPresentation} from './fatal-presentation.mjs';
import {createWarriorPresentation} from './warrior-presentation.mjs';
import {createCrawlerIngressPresentation} from './crawler-ingress-presentation.mjs';
import {sampleBridgeboundIngress} from './owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs';
import {sampleBridgeboundCrawler} from './owner-pins/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions} from '../experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
import {createBridgeboundStoneBridge} from '../experiments/three-lab/world/bridgebound-stone-bridge.mjs';
test('natural fatal receipts preserve core parity, retain grounded models, freeze terminal, and dispose',()=>{
 const scene=new THREE.Scene(),stone=createBridgeboundStoneBridge(THREE,scene,R.bounds,BRIDGEBOUND_ANCHORS);
 const hero=createWarriorPresentation(THREE,scene,R),crawlers=createCrawlerIngressPresentation(THREE,scene,stone.layout,sampleBridgeboundIngress,{rules:R,activeSampler:sampleBridgeboundCrawler}),fatal=createFatalPresentation(THREE,scene);
 const run=new BridgeboundRun('actual-fatal',0),control=new BridgeboundRun('actual-fatal',0);
 let prior=run.snapshot(),rx=null,kills=0,defeat=0,peak=0,fadeFrames=0;
 hero.step(prior,null);crawlers.update(prior);
 try{
  for(let i=0;i<6000;i++){
   const events=run.step({autoEngage:false}),s=run.snapshot();assert.deepEqual(events,control.step({autoEngage:false}));assert.deepEqual(s,control.snapshot());
   const frames=[...hero.poseRows(),...crawlers.poseRows()];
   fatal.step(prior,s,events,frames);const d=fatal.diagnostics();
   fatal.step(prior,s,events,frames);assert.deepEqual(fatal.diagnostics(),d);
   kills+=events.filter(e=>e.kind==='kill').length;defeat+=events.filter(e=>e.kind==='defeat').length;
   assert.equal(d.captured,kills+defeat);assert.equal(d.heroCaptured,defeat);assert.ok(d.visible<=7);peak=Math.max(peak,d.visible);
   for(const row of d.rows){assert.ok(Math.abs(row.floor)<1e-5);if(row.actorId!==0){assert.ok(!s.creatures.some(a=>a.id===row.actorId));if(row.fade>0)fadeFrames++;}}
   assert.equal(scene.children.filter(o=>o.name.startsWith('bridgebound-fallen-')).length,d.visible);
   const n=advanceBridgeboundReactions(rx,s,events);rx=n.state;assert.equal(n.gap,false);hero.step(s,rx);crawlers.update(s,rx);
   prior=s;if(s.status==='defeat')break;
   assert.equal(fatal.advanceTerminal(.1),false);
  }
  assert.ok(kills>0&&defeat===1&&fadeFrames>0);const frozen=run.snapshot();
  assert.ok(fatal.needsTerminalFrame());assert.equal(fatal.advanceTerminal(99),true);assert.equal(fatal.diagnostics().terminalAge,6);
  for(let i=0;i<20&&fatal.needsTerminalFrame();i++){fatal.advanceTerminal(.1);assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),frozen);}
  const done=fatal.diagnostics();assert.equal(done.needsTerminalFrame,false);assert.equal(done.visible,1);assert.equal(done.rows[0].actorId,0);assert.ok(done.rows[0].finished);assert.ok(Math.abs(done.rows[0].floor)<1e-5);
  assert.equal(fatal.advanceTerminal(.1),false);
  console.log('G15_D13_FATAL',JSON.stringify({kills,defeat,peak,fadeFrames,...done}));
  fatal.reset('fresh');assert.equal(fatal.diagnostics().visible,0);assert.equal(fatal.diagnostics().captured,0);
 }finally{fatal.dispose();crawlers.dispose();hero.dispose();stone.dispose();}
 assert.equal(scene.children.length,0);
});
