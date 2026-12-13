import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1 as R,BRIDGEBOUND_ANCHORS} from '../src/core/bridgebound.ts';
import {createRunHost} from './run-host.mjs';
import {createWarriorPresentation} from './warrior-presentation.mjs';
import {createCrawlerIngressPresentation} from './crawler-ingress-presentation.mjs';
import {sampleBridgeboundIngress} from './owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs';
import {sampleBridgeboundCrawler} from './owner-pins/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions} from '../experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
import {createBridgeboundStoneBridge} from '../experiments/three-lab/world/bridgebound-stone-bridge.mjs';
import {createBridgeboundElementalImpacts,elementalContactCue} from '../experiments/three-lab/creature/bridgebound-elemental-impacts.mjs';
for(const element of ['fire','earth'])test('D12 earned '+element+' actual host, mesh, pose and impact composition',()=>{
 const scene=new THREE.Scene(),stone=createBridgeboundStoneBridge(THREE,scene,R.bounds,BRIDGEBOUND_ANCHORS),hero=createWarriorPresentation(THREE,scene,R);
 const crawlers=createCrawlerIngressPresentation(THREE,scene,stone.layout,sampleBridgeboundIngress,{rules:R,activeSampler:sampleBridgeboundCrawler});
 const impacts=createBridgeboundElementalImpacts(THREE,scene);
 let rx=null,control=null,input={},selected=0,secondary=0,ward=0,extended=0,cues=0,peak=0,locked=0;
 const host=createRunHost({onStep(s,events){
  assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
  const n=advanceBridgeboundReactions(rx,s,events);assert.equal(n.gap,false);rx=n.state;
  hero.step(s,rx);crawlers.update(s,rx);const stats=impacts.update(s,events);
  assert.equal(stats.cursor,host.diagnostics().cursor);assert.ok(stats.instances<=48);
  assert.deepEqual(impacts.update(s,events),stats);peak=Math.max(peak,stats.instances);
  const attack=s.player.attack;
  if(s.status==='running'){
    assert.equal(hero.diagnostics().element,attack?attack.element:s.element);
    if(attack&&attack.element===element)locked++;
    if(attack?.element==='earth'&&s.tick>=attack.endTick-11)extended++;
  }
  for(const e of events){
   if(e.kind==='elementSelected')selected++;
   if(e.kind==='elementDamage'){secondary+=e.hpDamage;assert.equal(elementalContactCue(e),null);assert.ok(!n.accepted.some(h=>h.eventId===e.eventId));}
   if(e.kind==='contact'&&e.earthMitigation>0)ward++;
   if(elementalContactCue(e))cues++;
  }
 },onError:e=>{throw e;}});
 try{
  const seed=element==='fire'?0:1,first=host.start(seed,{scheduleFrames:false});control=new BridgeboundRun(first.runId,seed);
  assert.equal(host.requestAttunement(first.runId,element),false);
  for(let i=0;i<18000&&host.snapshot().status==='running';i++){
   const b=host.snapshot(),skill=b.skills.find(k=>k.available);input={};
   if(skill){assert.equal(host.requestPurchase(b.runId,skill.id),true);input.purchase={runId:b.runId,skillId:skill.id};}
   if(b.attunementAvailable){
    assert.equal(host.requestAttunement('stale',element),false);
    assert.equal(host.requestAttunement(b.runId,'invalid'),false);
    assert.equal(host.requestAttunement(b.runId,element),true);
    assert.equal(host.requestAttunement(b.runId,element==='fire'?'earth':'fire'),false);
    // Pause clears both intents; no tick or XP is granted.
    host.setPause('manual',true);assert.equal(host.diagnostics().pendingElement,null);assert.equal(host.advance(R.tickSeconds),0);
    host.setPause('manual',false);
    if(input.purchase)assert.equal(host.requestPurchase(b.runId,input.purchase.skillId),true);
    assert.equal(host.requestAttunement(b.runId,element),true);input.attune={runId:b.runId,element};
   }
   assert.equal(host.advance(R.tickSeconds),1);
  }
  assert.equal(selected,1);assert.ok(locked>0&&cues>0&&peak>0);
  assert.ok(crawlers.diagnostics().jawFrames>0);
  if(element==='fire')assert.ok(secondary>0);else assert.ok(ward>0&&extended>0);
  assert.equal(host.requestAttunement(first.runId,element),false);
  console.log('G15_D12_ACTUAL',JSON.stringify({element,selected,secondary,ward,extended,cues,peak,locked,jawFrames:crawlers.diagnostics().jawFrames}));
  host.end();const fresh=host.start(seed,{scheduleFrames:false});assert.equal(fresh.element,null);assert.equal(host.diagnostics().pendingElement,null);
  hero.step(fresh,null);assert.equal(hero.diagnostics().element,null);assert.equal(impacts.update(fresh,[]).instances,0);
 }finally{host.dispose();impacts.dispose();crawlers.dispose();hero.dispose();stone.dispose();}
 assert.equal(scene.children.length,0);
});
