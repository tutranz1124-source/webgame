import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundSignatures as advance,sampleBridgeboundSignatures as sample} from './animation/bridgebound-signatures.mjs';
import {captureBridgeboundDeaths as capture} from './animation/bridgebound-death.mjs';
import {sampleBridgeboundCrawler as crawler} from './animation/bridgebound-crawler-frame.mjs';
test('actual A05 earned signature receipts, cues and secondary fatal provenance',()=>{
 for(const element of ['fire','earth']){
  const seed=element==='fire'?0:1,run=new BridgeboundRun('sig-'+element,seed),control=new BridgeboundRun('sig-'+element,seed);
  let state=null,frames=[],states=new Map(),charges=0,releases=0,targets=0,signatureFatal=0,activeSamples=0;
  for(let i=0;i<18000;i++){
   const before=run.snapshot(),skill=before.skills.find(k=>k.available);
   const input={purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));
   const r=advance(state,s,events);assert.ok(r);assert.equal(r.gap,false);state=r.state;
   assert.equal(r.charged.length,events.filter(e=>e.kind==='signatureCharged').length);
   assert.equal(r.released.length,events.filter(e=>e.kind==='signatureReleased').length);
   charges+=r.charged.length;releases+=r.released.length;
   for(const q of r.released){
    const actual=events.find(e=>e.eventId===q.eventId);assert.deepEqual(q.center,actual.center);assert.deepEqual(q.targets.map(t=>t.actorId),actual.targetIds);targets+=q.targets.length;
   }
   const death=capture(before,s,events,frames);
   for(const e of events.filter(e=>e.kind==='signatureDamage'&&e.result==='fatal')){
    const d=death.find(d=>d.eventId===e.eventId);assert.ok(d);assert.equal(d.cause,'signatureDamage');assert.equal(d.direction,null);signatureFatal++;
   }
   const q=sample(state,{runId:s.runId,tick:s.tick});assert.ok(q.releases.length<=8);
   activeSamples+=q.releases.length;
   assert.equal(advance(state,s,events).released.length,0);
   assert.deepEqual(s,control.snapshot());
   frames=[];const next=new Map();
   for(const a of s.creatures){const c=crawler(states.get(a.id),{snapshot:s,actorId:a.id,rules});if(c){frames.push({actorId:a.id,frame:c.frame});next.set(a.id,c.state);}}
   states=next;if(s.status==='defeat')break;
  }
  assert.ok(charges>0&&releases>0&&targets>0&&activeSamples>0);
  if(element==='earth')assert.ok(signatureFatal>0);
  console.log('G15_B11_SIGNATURE '+JSON.stringify({element,charges,releases,targets,signatureFatal,activeSamples}));
 }
});
