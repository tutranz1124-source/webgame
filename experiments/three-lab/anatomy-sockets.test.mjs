import test from 'node:test';
import assert from 'node:assert/strict';
import { anatomyProfile } from './anatomy.mjs';
import { SOCKET_NAMES, socketFrame } from './creature/sockets.mjs';

const kinds=['player','enemy','biter','intern','reject'];
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('all 17 sockets on all five profiles are finite, outward and right handed',()=>{
  for(const kind of kinds) for(const socket of SOCKET_NAMES) {
    const f=socketFrame(kind,socket);
    for(const a of [f.position,f.surfacePosition,f.x,f.y,f.z]) assert.ok(a.every(Number.isFinite));
    for(const a of [f.x,f.y,f.z]) near(dot(a,a),1);
    near(dot(f.x,f.y),0); near(dot(f.y,f.z),0); near(dot(f.x,f.z),0);
    near(dot(cross(f.x,f.y),f.z),1);
    assert.ok(dot(sub(f.surfacePosition,[0,24,0]),f.y)>0);
  }
});
test('posed scale follows the sculpted surface under squash, stretch and bulk',()=>{
  for(const kind of kinds) for(const socket of SOCKET_NAMES) {
    const base=anatomyProfile(kind).core;
    const a=socketFrame(kind,socket,base,{center:[0,0,0],inset:0});
    const factors=[1.4,.6,1.2];
    const b=socketFrame(kind,socket,base.map((x,i)=>x*factors[i]),{center:[0,0,0],inset:0});
    for(let i=0;i<3;i++) near(b.position[i],a.position[i]*factors[i]);
  }
});
test('inset follows the deformed normal, not the undeformed radial direction',()=>{
  for(const socket of SOCKET_NAMES) {
    const f=socketFrame('player',socket,[18,9,13],{inset:1.5});
    const delta=sub(f.surfacePosition,f.position);
    near(Math.hypot(...delta),1.5);near(dot(delta,f.y),1.5);
  }
});
test('center shifts only position and surface position; results are independent',()=>{
  const a=socketFrame('player','gland',[12,15,10],{center:[0,0,0]});
  const b=socketFrame('player','gland',[12,15,10],{center:[2,4,6]});
  assert.deepEqual(a.y,b.y);
  for(let i=0;i<3;i++) near(b.position[i]-a.position[i],[2,4,6][i]);
  a.position[0]=999;
  assert.notEqual(socketFrame('player','gland',[12,15,10],{center:[0,0,0]}).position[0],999);
});
test('invalid sockets and transforms fail explicitly',()=>{
  for(const name of ['missing','constructor','__proto__']) assert.throws(()=>socketFrame('player',name),RangeError);
  for(const scale of [[0,1,1],[-1,2,3],[1,NaN,3],[1,2],null]) assert.throws(()=>socketFrame('player','gut',scale),RangeError);
  assert.throws(()=>socketFrame('player','gut',[1,2,3],{inset:-1}),RangeError);
});
