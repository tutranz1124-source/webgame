import test from 'node:test';
import assert from 'node:assert/strict';
import {stepWarriorFeet as step,WARRIOR_FOOT_STEP as cap} from './animation/bridgebound-warrior-footwork.mjs';
import {stepFeet as legacy} from '../ik.mjs';
const input=(tick,x,z,heading=0,extra={})=>({t:tick/60,x,z,heading,scale:1,count:2,speed:5,biped:{halfWidth:8,forward:2.5},...extra});
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
test('abrupt attack alignment recovers one foot at a time within planar budget',()=>{
 let p=step(null,input(0,600,600));let moved=0,planted=0;
 for(let i=1;i<=20;i++){
  const args=input(i,600,600,Math.PI,{speed:0,stance:{brace:.7,weightShift:0}});
  const q=step(p,args);assert.equal(q.resetReason,null);assert.deepEqual(step(q,args),q);
  assert.ok(q.feet.filter(f=>f.step).length<=1);
  for(let k=0;k<2;k++){const d=gap(q.feet[k],p.feet[k]);assert.ok(d<=cap+1e-8);if(d>1e-8){assert.ok(q.feet[k].step);moved++;}else if(!q.feet[k].step)planted++;}
  p=q;
 }
 assert.ok(moved>0&&planted>0);assert.equal(p.group,null);assert.ok(p.feet[0].x<600&&p.feet[1].x>600);
 const q=step(p,input(21,800,600));assert.equal(q.resetReason,'discontinuity');assert.ok(q.feet.every(f=>f.step===null));
});
test('reduced remains legacy; continuous moving roots preserve single swing and bounded displacement',()=>{
 let p=step(null,input(0,600,600));let lifted=0;
 for(let i=1;i<=120;i++){
  const q=step(p,input(i,600+2.5*i,600,Math.PI/2));
  assert.equal(q.resetReason,null);assert.ok(q.feet.filter(f=>f.step).length<=1);
  for(let k=0;k<2;k++){assert.ok(gap(q.feet[k],p.feet[k])<=cap+1e-8);assert.ok(q.feet[k].y>=0);if(q.feet[k].y>0)lifted++;}
  p=q;
 }
 assert.ok(lifted>0);const args=input(121,902.5,600,Math.PI/2,{reduced:true});
 assert.deepEqual(step(p,args),legacy(p,args));
});
