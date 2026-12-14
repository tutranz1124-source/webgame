import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from '../src/core/bridgebound.ts';
import {createSignaturePresentation} from './signature-presentation.mjs';
for(const element of ['fire','earth'])test('natural earned '+element+' signature presentation and exact receipt parity',()=>{
 const scene=new THREE.Scene(),view=createSignaturePresentation(THREE,scene),root=scene.getObjectByName('bridgebound-signatures');
 assert.equal(root.visible,false);
 const seed=element==='fire'?0:1,run=new BridgeboundRun('signature-'+element,seed),control=new BridgeboundRun('signature-'+element,seed);
 let releases=0,charges=0,targets=0,fatal=0,active=0,ready=0,peak=0;
 try{
  view.update(run.snapshot(),[]);
  for(let i=0;i<18000;i++){
   const before=run.snapshot(),skill=before.skills.find(k=>k.available);
   const input={purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   view.update(s,events);const d=view.diagnostics();assert.equal(root.visible,d.active>0);
   view.update(s,events);assert.deepEqual(view.diagnostics(),d);
   charges+=events.filter(e=>e.kind==='signatureCharged').length;
   releases+=events.filter(e=>e.kind==='signatureReleased').length;
   targets+=events.filter(e=>e.kind==='signatureDamage').length;
   fatal+=events.filter(e=>e.kind==='signatureDamage'&&e.result==='fatal').length;
   assert.equal(d.charges,charges);assert.equal(d.releases,releases);assert.equal(d.targets,targets);assert.ok(d.instances<=32);
   if(d.readiness){assert.equal(d.readiness.charge,s.signature.charge);assert.equal(d.readiness.required,s.signature.chargeRequired);if(d.readiness.primed)ready++;}
   if(d.active)active++;peak=Math.max(peak,d.instances);
   if(s.status==='defeat')break;
  }
  assert.ok(charges>0&&releases>0&&targets>0&&active>0&&ready>0);if(element==='earth')assert.ok(fatal>0);
  console.log('G15_D14_SIGNATURE',JSON.stringify({element,releases,charges,targets,fatal,active,ready,peak}));
  view.update(new BridgeboundRun('fresh',seed).snapshot());assert.equal(root.visible,false);assert.deepEqual(view.diagnostics(),{cursor:0,readiness:null,releases:0,charges:0,targets:0,active:0,instances:0});
 }finally{view.dispose();}
 assert.equal(scene.children.length,0);
});
