import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {elementalContactCue,createBridgeboundElementalImpacts} from './bridgebound-elemental-impacts.mjs';
const snap=(tick,runId='one',status='running')=>({mode:'bridgebound',version:1,tick,runId,status});
const hit=(eventId,tick=1,runId='one',element='fire')=>({kind:'contact',runId,eventId,tick,attackId:eventId,windowId:0,sourceId:0,targetId:1,definitionId:'gauntletStraight',hpDamage:20,result:'hit',element,targetPosition:{x:600,y:544},direction:{x:0,y:-1}});
test('G15 elemental cues distinguish direct damage and consumed ward, never fabricate secondary contacts',()=>{
 const e=hit(1);assert.equal(elementalContactCue(e).kind,'fire');
 assert.equal(elementalContactCue({...e,element:'earth'}).kind,'earth');
 for(const bad of [{result:'miss'},{hpDamage:0},{kind:'elementDamage'},{kind:'burnApplied'},{element:null},{targetPosition:null},{direction:{x:0,y:0}},{targetId:0}])assert.equal(elementalContactCue({...e,...bad}),null);
 const ward={...e,sourceId:1,targetId:0,definitionId:'crawlerBite',element:null,earthMitigation:3,hpDamage:5};
 assert.equal(elementalContactCue(ward).kind,'ward');assert.equal(elementalContactCue({...ward,earthMitigation:0}),null);
});
test('G15 elemental batches have bounded lifetime, replay protection, reduced motion and independent cleanup',()=>{
 const scene=new THREE.Scene(),other=new THREE.Group();scene.add(other);
 const fx=createBridgeboundElementalImpacts(THREE,scene);const resources=new Set();
 for(const m of fx.root.children){resources.add(m);resources.add(m.geometry);resources.add(m.material);}
 let disposals=0;for(const r of resources)r.addEventListener('dispose',()=>disposals++);
 try{
  assert.equal(fx.update(snap(0)).instances,0);
  const es=Array.from({length:12},(_,i)=>hit(i+1));
  const s=fx.update(snap(1),es);assert.equal(s.active,8);assert.equal(s.instances,48);assert.equal(s.cursor,12);
  assert.deepEqual(fx.update(snap(1),es),s);
  assert.equal(fx.update(snap(1),[],{reduced:true}).instances,24);
  const m=fx.root.getObjectByName('elemental-impact-fire'),matrix=new THREE.Matrix4(),v=new THREE.Vector3();
  for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);v.setFromMatrixPosition(matrix);assert.ok(Math.abs(v.x-600)<8&&Math.abs(v.z-544)<8);}
  assert.equal(fx.update(snap(13),[hit(13,1),hit(14,13,'foreign')]).instances,0);
  assert.throws(()=>fx.update(snap(12)),RangeError);
  assert.equal(fx.update(snap(14),[hit(13,14,'one','earth')]).instances,6);
  assert.equal(fx.update(snap(15,'one','defeat')).instances,0);
  assert.equal(fx.update(snap(0,'two')).cursor,0);
  assert.equal(fx.update(snap(1,'two'),[hit(1,1,'two')]).instances,6);
 }finally{fx.dispose();fx.dispose();}
 assert.equal(disposals,9);assert.deepEqual(scene.children,[other]);assert.throws(()=>fx.update(snap(2)),/disposed/);
});
