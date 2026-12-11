import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleHumanoidKinematics as sample,HUMANOID_STUDY} from './animation/humanoid-kinematics.mjs';
import {stepFeet} from '../ik.mjs';
const base={x:600,z:600,heading:0,time:0,scale:1,world:1200,hips:[[5.5,26,0],[-5.5,26,0]],shoulders:[[10,44,0],[-10,44,0]]};
const close=(a,b,eps=1e-8)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<=eps,JSON.stringify({a,b}));
test('upright study has two legs, forward knees, hanging arms and reachable targets',()=>{
 const a=sample(null,base);assert.equal(a.pose.legs.length,2);assert.equal(a.pose.arms.length,2);assert.equal(a.pose.unreachable,0);
 for(const leg of a.pose.legs){close(leg.end,leg.target);assert.ok(leg.joint[2]>leg.root[2]);assert.equal(leg.target[1],0);}
 for(const arm of a.pose.arms){close(arm.end,arm.target);assert.ok(arm.joint[2]<arm.root[2]);assert.ok(arm.end[1]<arm.root[1]);}
 assert.equal(a.state.feet.feet[0].x,607);assert.equal(a.state.feet.feet[1].x,593);
});
test('two-leg walking keeps stance contacts fixed, alternates steps and preserves attack hand',()=>{
 let state=null,x=600,steps=new Set(),maxSwing=0;
 const target=[16,36,15];
 for(let i=0;i<=180;i++){
  const time=i/60;if(i>=10&&i<150)x+=.42;
  const p=sample(state,{...base,time,x,speed:1,gait:{moving:i>=10&&i<150,swing:Math.sin(i*.2)},handTargets:[target,null],combatLoad:.8,stance:{brace:.5,weightShift:.1}});
  assert.equal(p.pose.unreachable,0);close(p.pose.arms[0].end,target);
  const feet=p.state.feet.feet;assert.ok(feet.filter(f=>f.step).length<=1);
  for(let j=0;j<2;j++){
   if(feet[j].step)steps.add(j);
   if(state&&!state.feet.feet[j].step&&!feet[j].step)assert.deepEqual(feet[j],state.feet.feet[j]);
   assert.ok(feet[j].y>=0);maxSwing=Math.max(maxSwing,feet[j].y);
   close(p.pose.legs[j].end,p.pose.legs[j].target);
  }
  state=p.state;
 }
 assert.equal(steps.size,2);assert.ok(maxSwing>0);
});
test('pause, reduced motion, terminal and unreachable targets are explicit',()=>{
 let a=sample(null,base);
 a=sample(a.state,{...base,time:.1,x:608,gait:{moving:true,swing:.6}});
 const paused=sample(a.state,{...base,time:.1,x:608,paused:true,gait:{moving:true,swing:.6}});
 assert.equal(paused.state.feet,a.state.feet);
 const red=sample(a.state,{...base,time:.1,x:608,reduced:true,gait:{moving:true,swing:1}});
 assert.ok(red.state.feet.feet.every(f=>!f.step&&f.y===0));
 const dead=sample(a.state,{...base,time:.1,x:608,terminal:true});
 assert.ok(dead.state.feet.feet.every(f=>!f.step&&f.y===0));
 const far=sample(null,{...base,handTargets:[[100,44,0],null]});
 assert.equal(far.pose.unreachable,1);assert.equal(far.pose.arms[0].clamped,true);assert.deepEqual(far.pose.arms[0].target,[100,44,0]);
 assert.throws(()=>sample(null,{...base,profile:{...HUMANOID_STUDY,halfWidth:0}}),RangeError);
 assert.throws(()=>sample(null,{...base,hips:[[0,0,0]]}),RangeError);
});
test('legacy four-leg footprint is untouched by optional biped mode',()=>{
 const args={x:600,z:600,heading:0,scale:1,t:0,count:4,speed:0,world:1200};
 const a=stepFeet(null,args);assert.deepEqual(a.feet.map(f=>[f.x,f.z]),[[616,605],[584,605],[616,597],[584,597]]);
 assert.equal(Object.hasOwn(a,'bipedKey'),false);
 assert.throws(()=>stepFeet(null,{...args,biped:{halfWidth:7,forward:1}}),RangeError);
});
