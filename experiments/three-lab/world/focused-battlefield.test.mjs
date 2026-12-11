import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {focusedFieldLayout,createFocusedBattlefield} from './focused-battlefield.mjs';
const bounds=[{minX:400,maxX:1000,minZ:700,maxZ:880},{minX:-90,maxX:90,minZ:-300,maxZ:300},{minX:60,maxX:380,minZ:60,maxZ:380}];
function outside(p,b){return p.x+p.sx/2<=b.minX||p.x-p.sx/2>=b.maxX||p.z+p.sz/2<=b.minZ||p.z-p.sz/2>=b.maxZ;}
test('focused bridge and platform use authoritative bounds, low contrast dressing and bounded batches',()=>{
 for(const b of bounds)for(const quality of ['low','high'])for(const theme of ['containment','biolab']){
  const a=focusedFieldLayout(b,{quality,theme});assert.deepEqual(a,focusedFieldLayout(b,{quality,theme}));assert.equal(a.drawBudget,3);assert.equal(a.instanceCount,quality==='low'?15:21);
  const p=a.groups.deck[0];assert.equal(p.y+p.sy/2,0);assert.equal(p.x-p.sx/2,b.minX);assert.equal(p.x+p.sx/2,b.maxX);assert.equal(p.z-p.sz/2,b.minZ);assert.equal(p.z+p.sz/2,b.maxZ);
  for(const r of [...a.groups.frame,...a.groups.trim]){assert.ok(outside(r,b));assert.ok(r.y+r.sy/2<=.36);assert.ok(Object.values(r).every(Number.isFinite));}
  assert.equal(a.axis,p.sx>=p.sz?'x':'z');assert.ok(Object.isFrozen(a.groups.frame));
 }
 assert.equal(focusedFieldLayout(bounds[0],{theme:'constructor'}).theme,'containment');
 for(const b of [null,{...bounds[0],maxX:NaN},{...bounds[0],maxX:410},{...bounds[0],maxZ:1000000}])assert.throws(()=>focusedFieldLayout(b));
 assert.throws(()=>focusedFieldLayout(bounds[0],{quality:'unknown'}));
});
test('native focused battlefield batches match actual mesh footprints and clean up exactly once',()=>{
 const scene=new THREE.Scene(),borrowed=new THREE.Group();scene.add(borrowed);
 for(const b of bounds){
  const art=createFocusedBattlefield(THREE,scene,b),owned=new Set(),matrix=new THREE.Matrix4(),box=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));let disposed=0;
  try{
   assert.equal(art.group.children.length,3);for(const mesh of art.group.children){owned.add(mesh);owned.add(mesh.geometry);owned.add(mesh.material);const key=mesh.name.replace('focused-field-','');assert.equal(mesh.count,art.layout.groups[key].length);assert.ok(mesh.boundingSphere.radius>0);
    for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);const q=box.clone().applyMatrix4(matrix),p=art.layout.groups[key][i];assert.ok(Math.abs(q.min.x-(p.x-p.sx/2))<1e-4);assert.ok(Math.abs(q.max.y-(p.y+p.sy/2))<1e-4);assert.ok(Math.abs(q.max.z-(p.z+p.sz/2))<1e-4);}
   }
   assert.equal(owned.size,7);for(const o of owned)o.addEventListener('dispose',()=>disposed++);
   art.dispose();art.dispose();assert.equal(disposed,owned.size);assert.deepEqual(scene.children,[borrowed]);
  }finally{art.dispose();}
 }
});
