import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createGauntletAttunementGeometry,createBridgeboundGauntletAttunement} from './bridgebound-gauntlet-attunement.mjs';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createBridgeboundWarrior} from './bridgebound-warrior-model.mjs';
import {WAR_GAUNTLET_ART} from './bridgebound-warrior-art.mjs';
import {replayWeightedArt} from './bridgebound-warrior-weighted-replay.mjs';
test('C optional elemental forged accents keep wrist envelope, resources and triangle budgets',()=>{
 const metrics=[];
 for(const element of ['fire','earth']){
  const a=createGauntletAttunementGeometry(THREE,mergeGeometries,element),b=createGauntletAttunementGeometry(THREE,mergeGeometries,element,{profile:'abyssForged'});
  try{
   assert.ok(b.attributes.position.count<=a.attributes.position.count);
   assert.notDeepEqual(a.attributes.color.array,b.attributes.color.array);
   for(const k of ['position','normal','color','uv'])assert.ok(b.attributes[k].array.every(Number.isFinite));
   const p=b.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))<=WAR_GAUNTLET_ART.maxRadius+1e-6);
   metrics.push({element,classic:a.attributes.position.count/3,forged:b.attributes.position.count/3});
  }finally{a.dispose();b.dispose();}
 }
 assert.throws(()=>createGauntletAttunementGeometry(THREE,mergeGeometries,'fire',{profile:'unknown'}),RangeError);
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),m=createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank:bank}),fx=createBridgeboundGauntletAttunement(THREE,mergeGeometries,m.root,{profile:'abyssForged'});
 const hands=['left','right'].map(n=>m.root.getObjectByName('g15-gauntlet-'+n)),borrowed=hands.map(h=>h.geometry),overlays=hands.map(h=>h.getObjectByName('g15-attunement'));
 const seen=new Map();let disposals=0;
 try{
  for(const element of ['fire','earth'])replayWeightedArt({element,profile:'masteryTrial',horizon:9000},({weighted:f,root})=>{
   m.root.position.set(...root);m.root.rotation.y=f.heading;assert.ok(m.update(f));fx.setElement(f.element);m.root.updateMatrixWorld(true);
   for(let k=0;k<2;k++){
    assert.equal(hands[k].geometry,borrowed[k]);assert.equal(overlays[k].visible,f.element!==null);
    assert.deepEqual(overlays[k].matrixWorld.toArray(),hands[k].matrixWorld.toArray());
   }
   if(f.element===element){if(!seen.has(element)){seen.set(element,overlays[0].geometry);overlays[0].geometry.addEventListener('dispose',()=>disposals++);}assert.equal(overlays[0].geometry,seen.get(element));assert.equal(overlays[1].geometry,seen.get(element));return false;}
  });
  assert.equal(seen.size,2);fx.setElement(null);assert.ok(overlays.every(o=>!o.visible));fx.dispose();fx.dispose();assert.equal(disposals,2);assert.ok(overlays.every(o=>o.parent===null));assert.deepEqual(hands.map(h=>h.geometry),borrowed);
 }finally{fx.dispose();m.dispose();bank.dispose();}
 console.log('G15_C_ELEMENTAL_ART '+JSON.stringify(metrics));
});
