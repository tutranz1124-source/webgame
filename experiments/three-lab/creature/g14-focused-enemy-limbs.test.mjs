import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FOCUSED_ENEMY_LIMB_VERTEX_COUNT as V,FOCUSED_ENEMY_LIMB_TRIANGLE_COUNT as T,focusedEnemyLimbIndices,writeFocusedEnemyLimbs,createFocusedEnemyLimbVisual} from './focused-enemy-limbs.mjs';
function frame(q=0){
 return {legs:Array.from({length:4},(_,j)=>{const x=j%2?-6:6,z=j<2?5:-3;return [[x,17,z],[x*1.5,8,z+q],[x*2,0,z-q]]}),arms:[-1,1].map(x=>[[x*9,25,1],[x*15,18,3+q],[x*16,15,4+q*2]])};
}
const near=(a,b)=>assert.ok(Math.hypot(...a.map((x,i)=>x-b[i]))<2e-6,JSON.stringify({a,b}));
test('focused limbs use only supplied joint anchors and bounded fixed topology',()=>{
 const out=new Float32Array(V*3),index=focusedEnemyLimbIndices();
 assert.equal(V,144);assert.equal(T,144);assert.equal(index.length,T*3);assert.ok(index.every(x=>x<V));
 for(let i=0;i<100;i++){
  const x=frame(Math.sin(i*.1)*3),copy=JSON.stringify(x);
  assert.equal(writeFocusedEnemyLimbs(x,out),true);assert.equal(JSON.stringify(x),copy);assert.ok(out.every(Number.isFinite));
  const rows=[...x.legs,...x.arms];
  for(let s=0;s<12;s++)for(let ring=0;ring<2;ring++){
   const center=[0,0,0],target=rows[Math.floor(s/2)][s%2+ring];
   for(let j=0;j<6;j++){const k=(s*12+ring*6+j)*3;for(let a=0;a<3;a++)center[a]+=out[k+a]/6;if(s<8)assert.ok(out[k+1]>=0);}
   if(target[1]>0||s>=8)near(center,target);
   else{near([center[0],0,center[2]],target);assert.ok(center[1]>=0&&center[1]<=.65);}
  }
 }
 const before=out.slice();
 for(const invalid of [null,{...frame(),legs:[]},{...frame(),arms:[frame().arms[0],[[0,0,0],[0,0,0],[0,1,0]]]},{...frame(),legs:[[[0,0,0],[0,-1,0],[0,1,0]],...frame().legs.slice(1)]}]){
  assert.equal(writeFocusedEnemyLimbs(invalid,out),false);assert.deepEqual(out,before);
 }
});
test('native articulated visual reuses one owned mesh and preserves borrowed material through fallback and disposal',()=>{
 const material=new THREE.MeshStandardMaterial({color:0x737b72,flatShading:true}),v=createFocusedEnemyLimbVisual({THREE,material}),root=new THREE.Group();root.add(v.mesh);
 const g=v.mesh.geometry,p=g.attributes.position,index=g.index;let geoDisposed=0,matDisposed=0;
 g.addEventListener('dispose',()=>geoDisposed++);material.addEventListener('dispose',()=>matDisposed++);
 try{
  assert.equal(v.update(frame()).mode,'legacy');assert.equal(v.mesh.visible,false);
  let prior=null,normal=null;
  for(const q of [0,3,-3,1,0]){
   const row=v.update(frame(q),{enabled:true});assert.deepEqual(row,{mode:'articulated',vertices:144,triangles:144});
   assert.equal(v.mesh.visible,true);assert.equal(v.mesh.geometry,g);assert.equal(g.attributes.position,p);assert.equal(g.index,index);assert.equal(v.mesh.material,material);
   if(!normal)normal=g.attributes.normal;assert.equal(g.attributes.normal,normal);
   assert.ok(normal.array.every(Number.isFinite));assert.ok(g.boundingSphere.radius>0);assert.ok(g.boundingBox.min.y>=0);
   if(prior)assert.notDeepEqual(p.array,prior);prior=p.array.slice();
  }
  assert.equal(v.update(null,{enabled:true}).mode,'legacy');assert.equal(v.mesh.visible,false);
  assert.equal(v.update(frame(),{enabled:true}).mode,'articulated');v.reset();assert.equal(v.mesh.visible,false);
  v.dispose();v.dispose();assert.equal(root.children.length,0);assert.equal(geoDisposed,1);assert.equal(matDisposed,0);
  assert.throws(()=>v.update(frame(),{enabled:true}),/disposed/);
 }finally{v.dispose();material.dispose();}
});
