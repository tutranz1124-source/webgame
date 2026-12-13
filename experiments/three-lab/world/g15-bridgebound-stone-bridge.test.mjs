import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {bridgeboundStoneLayout,createBridgeboundStoneBridge} from './bridgebound-stone-bridge.mjs';
// Exact A01 approved contract values (not a new authority).
const bounds={minX:370,maxX:830,minZ:530,maxZ:670};
const anchors=[485,600,715,485,600,715].map((x,index)=>({index,side:index<3?'north':'south',landing:{x,y:index<3?544:656},edgeZ:index<3?530:670}));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-4);
test('G15 stone deck follows supplied bounds and six exact ingress anchors without enlarging walkable top',()=>{
 const before=JSON.stringify({bounds,anchors});
 for(const quality of ['high','low']){
  const l=bridgeboundStoneLayout(bounds,anchors,{quality});assert.deepEqual(l.bounds,bounds);assert.equal(l.entries.length,6);
  assert.equal(l.drawBudget,5);assert.ok(l.instanceCount<240);
  const main=l.groups.deck[0];assert.equal(main.sx,460);assert.equal(main.sz,140);
  for(const [part,rows] of Object.entries(l.groups))for(const r of rows){
   assert.ok(Object.values(r).every(Number.isFinite));assert.ok(r.sx>0&&r.sy>0&&r.sz>0);
   assert.ok(r.y+r.sy/2<=0);
   if(part==='deck'||part==='paving'){
    assert.ok(r.x-r.sx/2>=bounds.minX-1e-8&&r.x+r.sx/2<=bounds.maxX+1e-8);
    assert.ok(r.z-r.sz/2>=bounds.minZ-1e-8&&r.z+r.sz/2<=bounds.maxZ+1e-8);
   }
  }
  for(const e of l.entries){
   const a=anchors[e.index];assert.equal(e.x,a.landing.x);assert.equal(e.edgeZ,a.edgeZ);assert.deepEqual(e.landing,a.landing);
   for(const grip of e.grips){
    assert.ok(l.groups.ledge.some(r=>r.x===grip[0]&&r.y+r.sy/2===grip[1]&&r.z===grip[2]));
   }
   assert.ok(l.groups.ledge.some(r=>r.x===e.x&&r.y+r.sy/2===e.lip[1]&&Math.abs(r.z-e.edgeZ)===1.5));
  }
 }
 assert.equal(JSON.stringify({bounds,anchors}),before);
 assert.throws(()=>bridgeboundStoneLayout(bounds,[{...anchors[0],edgeZ:531}]),RangeError);
 assert.throws(()=>bridgeboundStoneLayout(bounds,[anchors[0],anchors[0]]),RangeError);
 assert.throws(()=>bridgeboundStoneLayout(bounds,[{...anchors[0],landing:{x:485,y:529}}]),RangeError);
 assert.throws(()=>bridgeboundStoneLayout(bounds,[]),RangeError);
});
test('G15 actual instanced stone geometry matches visual layout, disposes without touching other scene children',()=>{
 const scene=new THREE.Scene(),other=new THREE.Group();scene.add(other);
 const bridge=createBridgeboundStoneBridge(THREE,scene,bounds,anchors);
 let disposed=0;const resources=new Set();const matrix=new THREE.Matrix4(),box=new THREE.Box3(),unit=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));
 try{
  assert.equal(bridge.group.children.length,5);
  for(const mesh of bridge.group.children){
   resources.add(mesh);resources.add(mesh.geometry);resources.add(mesh.material);
   const key=mesh.name.slice('bridgebound-'.length),rows=bridge.layout.groups[key];assert.equal(mesh.count,rows.length);
   for(let i=0;i<rows.length;i++){
    mesh.getMatrixAt(i,matrix);box.copy(unit).applyMatrix4(matrix);const r=rows[i];
    near(box.min.x,r.x-r.sx/2);near(box.max.x,r.x+r.sx/2);near(box.max.y,r.y+r.sy/2);near(box.min.z,r.z-r.sz/2);near(box.max.z,r.z+r.sz/2);
   }
  }
  for(const r of resources)r.addEventListener('dispose',()=>disposed++);
  assert.equal(resources.size,11);
 }finally{bridge.dispose();bridge.dispose();}
 assert.equal(disposed,11);assert.deepEqual(scene.children,[other]);
});

test('C experimental split Stoneback ledges preserve default layout, heights and deck',()=>{
 const classic=bridgeboundStoneLayout(bounds,anchors);
 for(const quality of ['high','low']){
  const a=bridgeboundStoneLayout(bounds,anchors,{quality}),b=bridgeboundStoneLayout(bounds,anchors,{quality,holdProfile:'stonebackSplit'});
  for(const part of ['deck','paving','wall','support'])assert.deepEqual(b.groups[part],a.groups[part]);
  assert.deepEqual(b.entries,a.entries);assert.equal(b.drawBudget,a.drawBudget);
  assert.equal(b.groups.ledge.length,a.groups.ledge.length*2);
  for(const e of b.entries)for(const y of [-11,-24,-37,-2])for(const s of [-1,1])
   assert.ok(b.groups.ledge.some(r=>r.x===e.x+s*12&&r.y+r.sy/2===y&&r.sz===3));
 }
 assert.deepEqual(bridgeboundStoneLayout(bounds,anchors),classic);
 assert.throws(()=>bridgeboundStoneLayout(bounds,anchors,{holdProfile:'bad'}),RangeError);
});
