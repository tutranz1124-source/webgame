import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';

test('C14 explicit fatal fade is bounded, reversible and isolated per actor',()=>{
 const a=createBridgeboundCrawler(THREE,mergeGeometries),b=createBridgeboundCrawler(THREE,mergeGeometries);
 const scene=new THREE.Scene();scene.add(a.root,b.root);
 const row=x=>({root:[x,16,600],joint:[x+8,8,605],end:[x,0,610]});
 const frame={root:[600,0,600],yaw:.6,pitch:.15,scale:.65,phase:'move',arms:[row(605),row(595)],legs:[row(607),row(593),row(604),row(596)]};
 const materials=m=>{const out=new Set();m.root.traverse(o=>{if(o.isMesh)out.add(o.material);});return [...out];};
 const assertFade=(ms,fade)=>{for(const m of ms){assert.equal(m.opacity,1-fade);assert.equal(m.alphaHash,fade>0);assert.equal(m.transparent,false);assert.equal(m.depthWrite,true);}};
 try{
  assert.ok(a.update(frame));assert.ok(b.update(frame));scene.updateMatrixWorld(true);
  const am=materials(a),bm=materials(b);assert.equal(am.length,5);assert.equal(bm.length,5);
  assert.ok(am.every(m=>!bm.includes(m)));assertFade(am,0);assertFade(bm,0);
  const endpoint=a.root.getObjectByName('crawler-leg-0-end').getWorldPosition(new THREE.Vector3());
  const before=JSON.stringify(frame);
  for(const fade of [.25,.75,1]){
   assert.ok(a.update({...frame,deathFade:fade,jawOpen:.5}));scene.updateMatrixWorld(true);
   assertFade(am,fade);assertFade(bm,0);
   assert.ok(a.root.getObjectByName('crawler-leg-0-end').getWorldPosition(new THREE.Vector3()).distanceTo(endpoint)<1e-8);
   assert.equal(a.root.visible,true);assert.equal(JSON.stringify(frame),before);
  }
  const versions=am.map(m=>m.version);
  assert.ok(a.update({...frame,deathFade:1}));assert.deepEqual(am.map(m=>m.version),versions);
  for(const value of [undefined,0,-1,2,NaN,Infinity,'1']){
   assert.ok(a.update({...frame,deathFade:value}));assertFade(am,0);assertFade(bm,0);
  }
  assert.ok(a.update({...frame,deathFade:.4}));assert.equal(a.update(null),false);assert.equal(a.root.visible,false);
  assert.ok(a.update(frame));assertFade(am,0);assert.equal(a.root.visible,true);
  let disposed=0;for(const m of am)m.addEventListener('dispose',()=>disposed++);
  a.dispose();a.dispose();assert.equal(disposed,5);assertFade(bm,0);
 }finally{a.dispose();b.dispose();}
 assert.equal(scene.children.length,0);
});
