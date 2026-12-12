// B06 review-only composition, not owner-approved runtime activation.
import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1 as R,BRIDGEBOUND_ANCHORS} from '../src/core/bridgebound.ts';
import {createBridgeboundStoneBridge} from '../experiments/three-lab/world/bridgebound-stone-bridge.mjs';
import {sampleBridgeboundIngress} from './owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs';
import {sampleBridgeboundCrawler} from './owner-pins/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions} from '../experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
import {createCrawlerIngressPresentation} from './crawler-ingress-presentation.mjs';
test('review only: same actual crawler mesh from physical ingress through active reciprocal combat',()=>{
 const scene=new THREE.Scene(),stone=createBridgeboundStoneBridge(THREE,scene,R.bounds,BRIDGEBOUND_ANCHORS);
 const view=createCrawlerIngressPresentation(THREE,scene,stone.layout,sampleBridgeboundIngress,{rules:R,activeSampler:sampleBridgeboundCrawler});
 const run=new BridgeboundRun('active-review',0),control=new BridgeboundRun('active-review',0);
 let reactions=null,firstModel=null,firstAdmitted=false,out=0,incoming=0,removed=0;
 try{
  for(let i=0;i<3600;i++){
   const events=run.step(),s=run.snapshot();assert.deepEqual(events,control.step());assert.deepEqual(s,control.snapshot());
   const next=advanceBridgeboundReactions(reactions,s,events);assert.equal(next.gap,false);reactions=next.state;
   const ids=view.update(s,reactions),diag=view.diagnostics();
   assert.deepEqual(view.update(s,reactions),ids);assert.deepEqual(view.diagnostics(),diag);
   assert.equal(diag.created-diag.removed,diag.visible);assert.ok(diag.visible<=R.ingress.maxCommitted);
   if(i===0){firstModel=scene.children.find(o=>o.name==='bridgebound-crawler');assert.ok(firstModel);}
   for(const e of events){
    if(e.kind==='ingress'&&e.actorId===1&&e.state==='active'){assert.ok(scene.children.includes(firstModel));firstAdmitted=true;}
    if(e.kind==='contact'&&e.hpDamage>0){if(e.sourceId===0)out++;if(e.targetId===0)incoming++;}
    if(e.kind==='kill'){assert.equal(ids.has(e.actorId),false);removed++;}
   }
   if(s.status==='defeat'){assert.equal(ids.size,0);break;}
   for(const a of s.creatures)assert.equal(ids.has(a.id),a.state!=='queued');
  }
  const diag=view.diagnostics();assert.ok(firstAdmitted&&out>0&&incoming>0&&removed>0&&diag.activeFrames>0&&diag.contactFrames>0&&diag.reactionFrames>0);
  console.log('G15_D08_ACTIVE_REVIEW',JSON.stringify({out,incoming,removed,...diag}));
  view.update(null);assert.equal(view.diagnostics().visible,0);
 }finally{view.dispose();stone.dispose();}
 assert.equal(scene.children.length,0);
});
