import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {createPairedImpactPresentation} from './paired-impact-presentation.mjs';
import {createSignaturePresentation} from './signature-presentation.mjs';
import {elementalContactCue} from '../experiments/three-lab/creature/bridgebound-elemental-impacts.mjs';
for(const mode of ['fire','earth','stationary'])test('actual '+mode+' paired combat cues preserve receipts and priority',()=>{
 const scene=new THREE.Scene(),paired=createPairedImpactPresentation(THREE,scene,{reduced:mode==='stationary'}),signature=createSignaturePresentation(THREE,scene);
 const seed=mode==='earth'?1:0,run=new BridgeboundRun('paired-'+mode,seed),control=new BridgeboundRun('paired-'+mode,seed);
 let accepted=0,suppressed=0,elemental=0,sourceFrames=0,targetFrames=0,bothFrames=0,peak=0;
 const counts={},receipts=new Map(),origins=new Set();
 try{
  paired.update(run.snapshot());signature.update(run.snapshot());
  for(let i=0;i<18000;i++){
   const before=run.snapshot(),skill=mode==='stationary'?before.skills.find(k=>k.id==='ironGuard'&&k.available):before.skills.find(k=>k.available);
   const input={autoEngage:mode!=='stationary',purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:mode!=='stationary'&&before.attunementAvailable?{runId:before.runId,element:mode}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const releaseOrigins=new Set(events.filter(e=>e.kind==='signatureReleased').map(e=>e.originEventId));
   for(const e of events){
    if(e.kind!=='contact'||e.hpDamage<=0)continue;
    accepted++;receipts.set(e.eventId,e);
    const style=e.sourceId===0?(e.windowId===1?'followup':'punch'):e.earthMitigation>0?(e.guardMitigation>0?'guardWard':'ward'):e.guardMitigation>0?'guard':'bite';
    counts[style]=(counts[style]??0)+1;
    if(releaseOrigins.has(e.eventId)){origins.add(e.eventId);suppressed++;}
    else if(elementalContactCue(e))elemental++;
   }
   const releases=signature.update(s,events);paired.update(s,events,releases);
   const d=paired.diagnostics();assert.equal(d.cursor,signature.diagnostics().cursor);
   assert.equal(d.accepted,accepted);assert.deepEqual(d.counts,counts);assert.equal(d.signatureSuppressed,suppressed);assert.equal(d.elementalTargets,elemental);
   assert.ok(d.active<=16&&d.instances<=32);peak=Math.max(peak,d.instances);
   assert.equal(new Set(d.rows.map(r=>r.eventId)).size,d.rows.length);
   for(const r of d.rows){
    const e=receipts.get(r.eventId);assert.ok(e);assert.equal(r.sourceId,e.sourceId);assert.equal(r.targetId,e.targetId);
    assert.ok(!origins.has(r.eventId));if(elementalContactCue(e))assert.equal(r.target,false);
    if(r.victimMode==='terminal')assert.equal(r.target,false);
    if(r.target)assert.ok(r.targetId===0?s.player.hp>0:s.creatures.some(a=>a.id===r.targetId&&a.state==='active'&&a.hp>0));
    if(r.source)sourceFrames++;if(r.target)targetFrames++;if(r.source&&r.target)bothFrames++;
   }
   const root=scene.getObjectByName('bridgebound-paired-impacts');assert.equal(root.children.filter(m=>m.visible).length,d.instances);
   paired.update(s,events,signature.update(s,events));assert.deepEqual(paired.diagnostics(),d);
   if(s.status==='defeat'){assert.equal(d.instances,0);break;}
  }
  assert.ok(accepted>0&&sourceFrames>0&&targetFrames>0&&bothFrames>0);
  if(mode!=='stationary')assert.ok(suppressed>0&&elemental>0&&counts.followup>0);
  else assert.ok(counts.bite>0&&counts.guard>0);
  console.log('G15_D18_PAIRS',JSON.stringify({mode,accepted,suppressed,elemental,sourceFrames,targetFrames,bothFrames,peak,counts}));
  paired.update(new BridgeboundRun('fresh',0).snapshot());assert.equal(paired.diagnostics().accepted,0);assert.equal(paired.diagnostics().instances,0);
 }finally{paired.dispose();signature.dispose();}
 assert.equal(scene.children.length,0);
});
