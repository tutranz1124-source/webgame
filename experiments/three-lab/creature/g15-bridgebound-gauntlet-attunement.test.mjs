import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundWarrior} from './bridgebound-warrior-model.mjs';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createGauntletAttunementGeometry,createBridgeboundGauntletAttunement} from './bridgebound-gauntlet-attunement.mjs';
test('G15 Fire and Earth have distinct finite geometry within the existing gauntlet envelope',()=>{
 const gs=['fire','earth'].map(e=>createGauntletAttunementGeometry(THREE,mergeGeometries,e));
 try{
  for(const g of gs){const p=g.attributes.position,c=g.attributes.color;assert.equal(c.count,p.count);assert.ok(p.count<3000);
   for(let i=0;i<p.count;i++){assert.ok(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))<=1.600001);for(const n of [c.getX(i),c.getY(i),c.getZ(i)])assert.ok(Number.isFinite(n)&&n>=0&&n<=1);}
  }
  assert.notEqual(gs[0].attributes.position.count,gs[1].attributes.position.count);
  assert.throws(()=>createGauntletAttunementGeometry(THREE,mergeGeometries,'wind'),RangeError);
 }finally{for(const g of gs)g.dispose();}
});
test('G15 optional elemental overlays preserve borrowed equipment, wrist pose, and other actors',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries),a=createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank:bank}),b=createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank:bank});
 const hands=['left','right'].map(n=>a.root.getObjectByName('g15-gauntlet-'+n));
 const original=hands.map(h=>({geometry:h.geometry,material:h.material,matrix:h.matrix.clone()}));
 const layer=createBridgeboundGauntletAttunement(THREE,mergeGeometries,a.root);
 let disposed=0,borrowed=0;
 for(const h of hands)h.geometry.addEventListener('dispose',()=>borrowed++);
 try{
  assert.equal(layer.element,null);assert.equal(layer.setElement(null),false);
  assert.equal(layer.setElement('fire'),true);
  const accents=hands.map(h=>h.getObjectByName('g15-attunement')),fire=accents[0].geometry;
  assert.equal(accents[1].geometry,fire);assert.ok(accents.every(m=>m.visible));
  fire.addEventListener('dispose',()=>disposed++);
  assert.equal(layer.setElement('fire'),false);assert.equal(layer.setElement('earth'),true);
  const earth=accents[0].geometry;assert.notEqual(earth,fire);earth.addEventListener('dispose',()=>disposed++);
  assert.equal(layer.setElement('fire'),true);assert.equal(accents[0].geometry,fire);
  assert.throws(()=>layer.setElement('unknown'),RangeError);assert.equal(layer.element,'fire');
  assert.equal(layer.setElement(null),true);assert.ok(accents.every(m=>!m.visible));
  for(let i=0;i<2;i++){assert.equal(hands[i].geometry,original[i].geometry);assert.equal(hands[i].material,original[i].material);assert.ok(hands[i].matrix.equals(original[i].matrix));}
  assert.equal(b.root.getObjectByName('g15-attunement'),undefined);
  assert.throws(()=>createBridgeboundGauntletAttunement(THREE,mergeGeometries,a.root),RangeError);
  layer.dispose();layer.dispose();assert.equal(disposed,2);assert.equal(borrowed,0);assert.equal(a.root.getObjectByName('g15-attunement'),undefined);
 }finally{layer.dispose();a.dispose();b.dispose();bank.dispose();}
});
