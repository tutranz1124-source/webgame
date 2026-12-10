import test from 'node:test';
import assert from 'node:assert/strict';
import {limbTopology,limbUVTopology,expandLimbUV,sampleOrganicLimb,createOrganicLimb} from './organic-limb.mjs';
test('UV seam duplication preserves every legacy triangle and exact per-ring positions/normals',()=>{
 for(let count=2;count<=8;count++)for(let sides=6;sides<=16;sides++){
  const t=limbTopology(count,sides),u=limbUVTopology(t),points=Array.from({length:count},(_,i)=>[Math.sin(i)*4,20-i*3,Math.cos(i)*2]);
  const pose=sampleOrganicLimb(t,points,{type:'leg',floor:0}),p=expandLimbUV(u,pose.positions,new Float32Array(u.rings*u.stride*3)),n=expandLimbUV(u,pose.normals,new Float32Array(p.length));
  assert.equal(u.indices.length,t.indices.length);
  const legacyIndex=i=>Math.floor(i/u.stride)*sides+i%u.stride%sides;
  for(let i=0;i<t.indices.length;i++)assert.equal(legacyIndex(u.indices[i]),t.indices[i]);
  for(let i=0;i<u.rings;i++){
   assert.equal(u.uv[i*u.stride*2],0);assert.equal(u.uv[(i*u.stride+sides)*2],1);
   for(let j=0;j<=sides;j++){const k=i*u.stride+j,old=legacyIndex(k);assert.equal(u.uv[k*2+1],Math.fround(i/(u.rings-1)));for(let a=0;a<3;a++){assert.equal(p[k*3+a],pose.positions[old*3+a]);assert.equal(n[k*3+a],pose.normals[old*3+a]);}}
  }
 }
});
test('mapped mesh reuses buffers and fixed UV across motion, collapsed anchors and disposal',()=>{
 class Attribute{constructor(array,itemSize){Object.assign(this,{array,itemSize});}setUsage(){return this;}}
 class Geometry{constructor(){this.attributes={};this.disposals=0;this.bounds=0;}setAttribute(k,v){this.attributes[k]=v;}setIndex(v){this.index=v;}computeBoundingSphere(){this.bounds++;}dispose(){this.disposals++;}}
 class Mesh{constructor(geometry,material){Object.assign(this,{geometry,material});}}
 const THREE={BufferAttribute:Attribute,BufferGeometry:Geometry,Mesh,DynamicDrawUsage:1},parent={add(){},remove(){}},mat={};
 const a=createOrganicLimb(THREE,parent,mat,3,8,{uv:true}),b=createOrganicLimb(THREE,parent,mat,3,8);
 const g=a.mesh.geometry,uv=g.attributes.uv.array,copy=uv.slice(),p=g.attributes.position.array,n=g.attributes.normal.array;
 for(const points of [[[0,10,0],[2,5,0],[4,0,0]],[[0,10,0],[-4,6,2],[0,0,0]],[[1,1,1],[1,1,1],[1,1,1]]]){
  a.update(points,{type:'leg',floor:0});b.update(points,{type:'leg',floor:0});
  assert.equal(g.attributes.position.array,p);assert.equal(g.attributes.normal.array,n);assert.equal(g.attributes.uv.array,uv);
  assert.deepEqual(uv,copy);assert.ok(p.every(Number.isFinite));assert.ok(n.every(Number.isFinite));
  const old=b.mesh.geometry.attributes.position.array;for(let i=0;i<5;i++)for(let j=0;j<8;j++)for(let k=0;k<3;k++)assert.equal(p[(i*9+j)*3+k],old[(i*8+j)*3+k]);
 }
 assert.equal(g.index.array.length,b.mesh.geometry.index.array.length);assert.equal(b.mesh.geometry.attributes.uv,undefined);
 a.dispose();a.dispose();b.dispose();assert.equal(g.disposals,1);assert.equal(a.mesh.material,mat);
});
