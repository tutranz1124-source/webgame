import test from 'node:test';
import assert from 'node:assert/strict';
import {solveArsenalGrips as solve} from './animation/bridgebound-arsenal-kinematics.mjs';
const posture={profile:{upperArm:12,forearm:12},shoulders:[[10,48,0],[-10,48,0]],elbowPoles:[[1,-1,-1],[-1,-1,-1]]};
const q=[0,0,Math.SQRT1_2,Math.SQRT1_2],distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
test('rigid grip projection preserves both fixed arm lengths and weapon axis',()=>{
 for(const [id,gap] of [['warhammer',9],['spear',14]]){
  const intent={weaponId:id,targetSockets:{right:{position:[gap/2,15,40],quaternion:q},left:{position:[-gap/2,15,40],quaternion:q}}};
  const a=solve(intent,posture);assert.ok(a);assert.ok(a.correction>0);assert.ok(Math.abs(distance(a.sockets.right.position,a.sockets.left.position)-gap)<1e-8);
  for(const arm of a.arms){assert.equal(arm.clamped,false);assert.equal(arm.stretch,1);assert.ok(Math.abs(distance(arm.root,arm.joint)-12)<1e-8);assert.ok(Math.abs(distance(arm.joint,arm.end)-12)<1e-8);}
  assert.deepEqual(a,solve(intent,posture));
  assert.equal(solve(intent,{...posture,shoulders:[[100,48,0],[-100,48,0]]}),null);
  assert.equal(solve({...intent,targetSockets:{...intent.targetSockets,left:{position:[-gap,15,40],quaternion:q}}},posture),null);
 }
});
