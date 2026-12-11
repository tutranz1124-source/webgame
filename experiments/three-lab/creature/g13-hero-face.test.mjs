import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FACE_PARTS,facePartPoint,createFaceGeometryBank} from './species-face.mjs';

const enemies=['enemy','biter','intern','reject','professor','swarm','armored','toxic','support'];
test('hero detail is bounded, retains the rear seam and leaves every enemy exactly unchanged',()=>{
 let delta=0;
 for(const part of FACE_PARTS)for(let i=0;i<=64;i++)for(let j=0;j<96;j++){
  const y=i/32-1,r=Math.sqrt(Math.max(0,1-y*y)),a=j*Math.PI/48,p=[r*Math.cos(a),y,r*Math.sin(a)];
  const q=facePartPoint(part,...p,'player',{heroDetail:true}),base=facePartPoint(part,...p,'player');
  assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<1.22);
  if(p[2]<=0)assert.deepEqual(q,p);
  delta=Math.max(delta,Math.hypot(...q.map((v,k)=>v-base[k])));
  for(const kind of enemies)assert.deepEqual(facePartPoint(part,...p,kind,{heroDetail:true}),facePartPoint(part,...p,kind));
 }
 assert.ok(delta>.04);
});
test('opt-in hero bank isolates four high-density meshes, preserves all enemy buffers and disposes once',()=>{
 const plain=createFaceGeometryBank(THREE),hero=createFaceGeometryBank(THREE,{heroDetail:true}),owned=new Map();
 try{
  for(const part of FACE_PARTS){
   const base=plain.get('player',part),g=hero.get('player',part);
   assert.equal(g,hero.get('player',part));
   assert.notEqual(g,hero.get('enemy',part));
   assert.equal(base.attributes.position.count,221);
   assert.equal(g.attributes.position.count,825);
   assert.equal(g.index.count/3,1472);
   assert.ok(g.attributes.position.array.every(Number.isFinite));
   assert.ok(g.attributes.normal.array.every(Number.isFinite));
   assert.ok(g.attributes.uv.array.every(Number.isFinite));
   assert.ok(g.boundingSphere.radius<1.22);
   for(const kind of enemies){
    const h=hero.get(kind,part),b=plain.get(kind,part);
    for(const name of ['position','normal','uv'])assert.deepEqual(h.attributes[name].array,b.attributes[name].array);
    assert.deepEqual(h.index.array,b.index.array);
    if(!owned.has(h)){owned.set(h,0);h.addEventListener('dispose',()=>owned.set(h,owned.get(h)+1));}
   }
   owned.set(g,0);g.addEventListener('dispose',()=>owned.set(g,owned.get(g)+1));
  }
  assert.equal(plain.size,16);assert.equal(hero.size,20);
 }finally{plain.dispose();hero.dispose();hero.dispose();}
 assert.ok([...owned.values()].every(n=>n===1));
 assert.equal(hero.size,0);
 assert.throws(()=>hero.get('player','eye'));
});
