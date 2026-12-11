import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {FOCUSED_ENEMY_KINDS,focusedEnemyParts,createFocusedEnemyGeometry,createFocusedEnemyBank} from './focused-enemy-art.mjs';
test('focused enemy geometry has eight distinct role silhouettes and bounded native mesh budget',()=>{
 const signatures=new Set();
 for(const kind of FOCUSED_ENEMY_KINDS){
  const rows=focusedEnemyParts(kind),g=createFocusedEnemyGeometry(THREE,mergeGeometries,kind);
  try{
   assert.ok(Object.isFrozen(rows));assert.ok(rows.length<=4);
   const p=g.attributes.position,c=g.attributes.color,b=g.boundingBox;
   assert.equal(g.index,null);assert.ok(p.count%3===0&&p.count/3<=200);assert.equal(c.count,p.count);
   assert.ok(Array.from(p.array).every(Number.isFinite));assert.ok(Array.from(c.array).every(v=>Number.isFinite(v)&&v>=0&&v<=1));
   assert.ok(b.min.y>=-1e-5&&b.min.y<=3);assert.ok(b.max.y<=36);assert.ok(g.boundingSphere.radius>0);
   signatures.add([b.min.toArray(),b.max.toArray(),p.count].flat().map(x=>x.toFixed(3)).join(':'));
  }finally{g.dispose();}
 }
 assert.equal(signatures.size,8);for(const k of ['player','professor','constructor','unknown'])assert.equal(createFocusedEnemyGeometry(THREE,mergeGeometries,k),null);
});
test('focused enemy bank shares one material, caches geometry and disposes owned resources once',()=>{
 const bank=createFocusedEnemyBank({THREE,mergeGeometries}),owned=new Set();let count=0;
 try{
  assert.equal(bank.get('professor'),null);const a=bank.get('biter');assert.equal(bank.get('biter').geometry,a.geometry);
  for(const kind of FOCUSED_ENEMY_KINDS){const q=bank.get(kind);assert.equal(q.material,a.material);assert.ok(q.triangles<=200);owned.add(q.geometry);owned.add(q.material);}
  assert.equal(owned.size,9);for(const r of owned)r.addEventListener('dispose',()=>count++);
  bank.dispose();bank.dispose();assert.equal(count,9);assert.throws(()=>bank.get('biter'));
 }finally{bank.dispose();}
});
