import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundImpactPairs as advance,sampleBridgeboundImpactPairs as sample} from './animation/bridgebound-impact-pairs.mjs';
test('actual A05 contact pairs, defense and secondary exclusions preserve control parity',()=>{
 const counts={punch:0,followup:0,bite:0,guard:0,ward:0,guardWard:0,terminal:0,stagger:0,secondary:0,miss:0};
 for(const mode of ['fire','earth','stationary']){
  const seed=mode==='earth'?1:0,run=new BridgeboundRun('pairs-'+mode,seed),control=new BridgeboundRun('pairs-'+mode,seed);
  let state=null;
  for(let i=0;i<18000;i++){
   const before=run.snapshot(),skill=before.skills.find(k=>k.available&&(mode!=='stationary'||k.id==='ironGuard'));
   const input={autoEngage:mode!=='stationary',purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:mode!=='stationary'&&before.attunementAvailable?{runId:before.runId,element:mode}:undefined};
   const es=run.step(input),s=run.snapshot();assert.deepEqual(es,control.step(input));assert.deepEqual(s,control.snapshot());
   const r=advance(state,s,es);assert.ok(r);assert.equal(r.gap,false);state=r.state;
   const contacts=es.filter(e=>e.kind==='contact'&&e.hpDamage>0);
   assert.deepEqual(r.accepted.map(q=>q.eventId),contacts.map(e=>e.eventId));
   for(const q of r.accepted){
    const e=contacts.find(e=>e.eventId===q.eventId);
    const actor=e.sourceId===0?before.player:before.creatures.find(a=>a.id===e.sourceId);
    assert.equal(actor.attack.id,e.attackId);assert.equal(actor.attack.windows.find(w=>w.windowId===e.windowId).tick,e.tick);
    assert.equal(q.hpDamage,e.hpDamage);assert.deepEqual(q.direction,e.direction);assert.deepEqual(q.targetPosition,e.targetPosition);
    assert.equal(q.guardMitigation,e.guardMitigation);assert.equal(q.earthMitigation,e.earthMitigation);
    counts[q.style]++;if(q.victimMode==='terminal')counts.terminal++;if(q.victimMode==='stagger')counts.stagger++;
   }
   counts.secondary+=es.filter(e=>['elementDamage','signatureDamage'].includes(e.kind)).length;
   counts.miss+=es.filter(e=>e.kind==='contact'&&e.result==='miss').length;
   const q=sample(state,{runId:s.runId,tick:s.tick});assert.ok(q.length<=16);
   for(const a of q){assert.ok(a.sourceWeight>=0&&a.sourceWeight<=1&&a.victimWeight>=0&&a.victimWeight<=1);
    if(a.victimMode==='terminal'||!a.targetLive)assert.equal(a.victimWeight,0);}
   assert.equal(advance(state,s,es).accepted.length,0);
   if(s.status==='defeat'){assert.deepEqual(q,[]);break;}
  }
 }
 for(const k of ['punch','followup','bite','terminal','stagger','secondary'])assert.ok(counts[k]>0,k);
 assert.ok(counts.guard+counts.guardWard>0);assert.ok(counts.ward+counts.guardWard>0);
 console.log('G15_B14_PAIRS '+JSON.stringify(counts));
});
