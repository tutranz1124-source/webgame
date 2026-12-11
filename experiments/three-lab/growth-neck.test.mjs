import test from 'node:test';
import assert from 'node:assert/strict';
import {createNeck,poseNeck,growthProgress,GROWTH_TYPES} from './creature/growth.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);
const v=(a,i)=>Array.from(a.slice(i*3,i*3+3));
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);

test('growth is bounded, deterministic, paused by sim time and reduced-motion aware',()=>{
  assert.equal(growthProgress(0,1,2,true),0);
  assert.equal(growthProgress(1,1,2,true),1);
  assert.equal(growthProgress(1,1,0),1);
  assert.equal(growthProgress(2,1,2),.5);
  assert.equal(growthProgress(4,1,2),1);
  assert.ok(growthProgress(1.5,1,2)<growthProgress(2.5,1,2));
  assert.throws(()=>growthProgress(1,0,-1),RangeError);
});
test('closed topology has exactly two faces per edge and valid indices',()=>{
  const n=createNeck(), edges=new Map(), total=n.positions.length/3;
  for(let i=0;i<n.indices.length;i+=3) {
    const tri=Array.from(n.indices.slice(i,i+3));
    assert.equal(new Set(tri).size,3);
    assert.ok(tri.every(x=>x<total));
    for(let j=0;j<3;j++) { const key=[tri[j],tri[(j+1)%3]].sort((a,b)=>a-b).join(':');edges.set(key,(edges.get(key)||0)+1); }
  }
  assert.ok([...edges.values()].every(n=>n===2));
});
test('all profiles produce finite geometry and outward winding at full growth',()=>{
  for(const type of GROWTH_TYPES) {
    const n=poseNeck(createNeck(),type),{positions,indices,sides,rings}=n;
    assert.ok(positions.every(Number.isFinite));
    const a=v(positions,indices[0]),b=v(positions,indices[1]),c=v(positions,indices[2]);
    assert.ok(dot(cross(sub(b,a),sub(c,a)),a)>0);
    const rootCap=(rings-1)*sides*6;
    const q=v(positions,indices[rootCap]),r=v(positions,indices[rootCap+1]),s=v(positions,indices[rootCap+2]);
    assert.ok(cross(sub(r,q),sub(s,q))[1]<0);
  }
});
test('growth retains origin, expands neck and updates the same buffers',()=>{
  for(const type of GROWTH_TYPES) {
    const n=createNeck(),p=n.positions,idx=n.indices;
    poseNeck(n,type,{growth:0});assert.equal(n.visible,false);assert.ok(p.every(x=>x===0));
    poseNeck(n,type,{growth:.25});const partial=n.tip[1],radius=p[0];
    poseNeck(n,type,{growth:1});assert.equal(n.visible,true);near(n.tip[1],partial*4);near(p[0],radius*2);
    assert.equal(n.positions,p);assert.equal(n.indices,idx);
    assert.deepEqual(v(p,n.rings*n.sides),[0,0,0]);
    assert.deepEqual(v(p,n.rings*n.sides+1),Array.from(n.tip));
  }
});
test('flex moves the distal tip without moving the root ring; pose is reversible',()=>{
  const n=poseNeck(createNeck(),'antenna'), original=n.positions.slice(),root=original.slice(0,n.sides*3),x=n.tip[0];
  poseNeck(n,'antenna',{flex:1});assert.ok(n.tip[0]>x);assert.deepEqual(n.positions.slice(0,n.sides*3),root);
  poseNeck(n,'antenna');assert.deepEqual(n.positions,original);
});
test('invalid inputs fail explicitly and supported bounds remain finite',()=>{
  assert.throws(()=>createNeck(1,10),RangeError);assert.throws(()=>createNeck(7,100),RangeError);
  const n=createNeck(32,32);assert.throws(()=>poseNeck(n,'unknown'),RangeError);assert.throws(()=>poseNeck(n,'gut',{size:NaN}),RangeError);assert.throws(()=>poseNeck(n,'gut',{size:4}),RangeError);
  for(const type of GROWTH_TYPES) for(const growth of [0,.01,.5,1]) for(const flex of [-1,0,1]) for(const size of [.25,3]) {
    poseNeck(n,type,{growth,flex,size});assert.ok(n.positions.every(Number.isFinite));
  }
});
