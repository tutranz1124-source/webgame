import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BridgeboundRun} from '../../../src/core/bridgebound.ts';
import {elementalContactCue,createBridgeboundElementalImpacts} from './bridgebound-elemental-impacts.mjs';
test('G15 actual earned Fire and Earth receipts drive bounded native impact art without changing simulation',()=>{
 const scene=new THREE.Scene(),fx=createBridgeboundElementalImpacts(THREE,scene);
 const counts={fire:0,earth:0,ward:0,secondary:0,maxInstances:0};
 try{
  for(const element of ['fire','earth']){
   const run=new BridgeboundRun('c10-'+element,element==='fire'?0:1),control=new BridgeboundRun('c10-'+element,element==='fire'?0:1);
   for(let i=0;i<18000;i++){
    const before=run.snapshot(),skill=before.skills.find(k=>k.available);
    const input={purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined};
    const es=run.step(input),expected=control.step(input),s=run.snapshot();
    assert.deepEqual(es,expected);assert.deepEqual(s,control.snapshot());
    const cues=es.map(elementalContactCue).filter(Boolean);
    for(const c of cues){counts[c.kind]++;assert.equal(s.element,element);assert.equal(c.tick,s.tick);}
    for(const e of es.filter(e=>e.kind==='elementDamage')){counts.secondary++;assert.equal(elementalContactCue(e),null);}
    const f=fx.update(s,es);counts.maxInstances=Math.max(counts.maxInstances,f.instances);
    assert.ok(f.active<=8&&f.instances<=48&&f.drawBudget===3);
    if(cues.length)assert.deepEqual(fx.update(s,es),f);
    if(s.status==='defeat')break;
   }
  }
  assert.ok(counts.fire>0&&counts.earth>0&&counts.ward>0&&counts.secondary>0);
  console.log('G15_C10_NATURAL_IMPACTS '+JSON.stringify(counts));
 }finally{fx.dispose();}
 assert.equal(scene.children.length,0);
});
