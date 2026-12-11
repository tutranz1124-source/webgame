import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {chitinArtTier,heroChitinPoint,heroChitinTint,chitinSurfaceStep,createHeroChitinBank,chitinReviewRows,chitinBladeTransform} from './chitin-blade-art.mjs';
test('three shell silhouettes stay bounded and distinct at dense samples',()=>{
 const extents=[];
 for(const rank of [1,3,5]){
  let maxX=0,maxY=0,maxZ=0;
  for(let i=0;i<=80;i++)for(let j=0;j<=160;j++){
   const t=i*Math.PI/80,a=j*Math.PI/80,p=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)];
   const q=heroChitinPoint(...p,rank),c=heroChitinTint(...p,rank);
   assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<=1);
   assert.ok(c.every(v=>v>=0&&v<=1));
   if(i>0&&i<80){const r=heroChitinPoint(Math.sin(t)*Math.cos(a+.001),Math.cos(t),Math.sin(t)*Math.sin(a+.001),rank);assert.ok(Math.hypot(...r.map((v,k)=>v-q[k]))>1e-6);}
   maxX=Math.max(maxX,Math.abs(q[0]));maxY=Math.max(maxY,Math.abs(q[1]));maxZ=Math.max(maxZ,Math.abs(q[2]));
  }
  extents.push([maxX,maxY,maxZ]);
 }
 assert.ok(extents[1][1]>extents[0][1]*1.5);
 assert.ok(extents[2][0]>extents[1][0]);
 assert.notDeepEqual(extents[1],extents[2]);
 assert.deepEqual([0,1,2,3,4,5,6,NaN,'3'].map(chitinArtTier),[0,1,1,3,3,5,0,0,0]);
});
test('accepted surface acknowledgment is rank matched, bounded and quiet-safe',()=>{
 for(let rank=1;rank<=5;rank++)for(let i=0;i<=100;i++){
  const cue={rank,surface:i/100,scale:[1,1,1]},step=Math.round(i/25);
  assert.equal(chitinSurfaceStep(rank,cue),step);
  assert.equal(chitinSurfaceStep(rank,cue,{reduced:true}),0);
  assert.equal(chitinSurfaceStep(rank,cue,{quiet:true}),0);
  assert.equal(chitinSurfaceStep(rank,{...cue,rank:0}),0);
  assert.equal(chitinSurfaceStep(rank,{...cue,scale:[1,1,1.01]}),0);
 }
 for(const surface of [-1,1.1,Infinity,NaN,undefined])assert.equal(chitinSurfaceStep(3,{rank:3,surface,scale:[1,1,1]}),0);
 assert.equal(chitinSurfaceStep(3,null),0);
});
test('native hero bank shares bounded geometry and cue materials without changing authoritative transforms',()=>{
 const bank=createHeroChitinBank(THREE),geometries=new Map(),materials=new Map();
 try{
  for(let rank=1;rank<=5;rank++)for(let step=0;step<=4;step++){
   const cue={rank,surface:step/4,scale:[1,1,1]},a=bank.get(rank,cue),again=bank.get(rank,cue);
   assert.equal(a,again);assert.equal(a.geometry,bank.get(rank).geometry);
   assert.equal(a.geometry.attributes.position.count,861);assert.equal(a.geometry.index.count/3,1520);
   for(const name of ['position','normal','uv','color'])assert.ok(a.geometry.attributes[name].array.every(Number.isFinite));
   assert.ok(a.geometry.boundingSphere.radius<=1);
   assert.equal(a.material.emissiveIntensity,step*.035);
   if(!geometries.has(a.geometry)){geometries.set(a.geometry,0);a.geometry.addEventListener('dispose',()=>geometries.set(a.geometry,geometries.get(a.geometry)+1));}
   if(!materials.has(a.material)){materials.set(a.material,0);a.material.addEventListener('dispose',()=>materials.set(a.material,materials.get(a.material)+1));}
   for(const row of chitinReviewRows(rank,.25)){
    const pose=chitinBladeTransform(row);assert.deepEqual(pose.position,[row.x,9,row.y]);assert.equal(pose.scale,row.contactRadius);
   }
  }
  assert.equal(bank.geometryCount,3);assert.equal(bank.materialCount,15);assert.throws(()=>bank.get(0));
 }finally{bank.dispose();bank.dispose();}
 assert.ok([...geometries.values(),...materials.values()].every(n=>n===1));
 assert.equal(bank.geometryCount,0);assert.equal(bank.materialCount,0);assert.throws(()=>bank.get(1));
});
