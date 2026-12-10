import test from 'node:test';
import assert from 'node:assert/strict';
import {createNeck,poseNeck} from './growth.mjs';
import {neckUVTopology,copyNeckAttribute} from './neck-uv.mjs';
test('wall and cap charts preserve original closed topology, triangle order and coordinates',()=>{
 for(const rings of [2,7,32])for(const sides of [3,10,32]){
  const neck=createNeck(rings,sides),uv=neckUVTopology(neck);assert.equal(uv.indices.length,neck.indices.length);
  assert.ok(uv.uv.every(v=>v>=0&&v<=1));
  for(let i=0;i<uv.indices.length;i++)assert.equal(uv.source[uv.indices[i]],neck.indices[i]);
  for(let i=0;i<rings;i++){const a=i*(sides+1),b=a+sides;assert.equal(uv.source[a],uv.source[b]);assert.equal(uv.uv[a*2],0);assert.equal(uv.uv[b*2],1);}
  const wall=rings*(sides+1);for(const center of [wall+sides,wall+2*sides+1]){assert.equal(uv.uv[center*2],.5);assert.equal(uv.uv[center*2+1],.5);}
 }
});
test('fixed charts follow growth, flex and external tethers without changing source buffers',()=>{
 const neck=createNeck(),uv=neckUVTopology(neck),before=uv.uv.slice(),out=new Float32Array(uv.source.length*3);
 for(const type of ['gland','gut','antenna','arm'])for(const growth of [0,.3,1])for(const straightLength of [undefined,0,12]){
  poseNeck(neck,type,{growth,flex:.8,straightLength});
  assert.equal(copyNeckAttribute(uv,neck.positions,out),out);assert.ok(out.every(Number.isFinite));assert.deepEqual(uv.uv,before);
  for(let i=0;i<uv.source.length;i++)for(let j=0;j<3;j++)assert.equal(out[i*3+j],neck.positions[uv.source[i]*3+j]);
 }
});
