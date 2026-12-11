import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleHumanoidPosture as posture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics as sample} from './animation/humanoid-kinematics.mjs';
// Exact coordinate fixture from C1 d3175a9 hero-humanoid-study.mjs.
// Deliberate snapshot: no unapproved C production files copied.
const joints={bodyLift:16,legUpper:15,legLower:16};
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const body={y:0,pitch:0,roll:0,scale:[1,1,1]},base={joints,anchors,body};
const args={x:600,z:600,heading:0,scale:1,world:1200,time:0};
const close=(a,b,eps=1e-8)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<=eps,JSON.stringify({a,b}));
test('C1 rest joints use the exact lifted body, foot height and neutral wrist positions',()=>{
 const p=posture(base),k=sample(null,{...args,...p});
 assert.equal(p.body.y,16);assert.equal(p.profile.footHeight,2.4);
 assert.deepEqual(p.hips,[[5.5,24,0],[-5.5,24,0]]);
 assert.deepEqual(p.shoulders,[[10.5,48,0],[-10.5,48,0]]);
 assert.deepEqual(p.restHands,[[15,27,4],[-15,27,4]]);
 assert.equal(k.pose.unreachable,0);
 for(let i=0;i<2;i++){close(k.pose.legs[i].end,anchors[i].foot);close(k.pose.arms[i].end,p.restHands[i]);close(k.pose.arms[i].joint,[anchors[i].arm.middle[0],anchors[i].arm.middle[1]+16,anchors[i].arm.middle[2]]);}
});
test('upright body transform uses scaled local anchors once and optional mirrored balance',()=>{
 const p=posture({...base,body:{y:1,pitch:Math.PI/2,roll:0,scale:[2,1,1]},hipDeltas:[[2,0,0],[0,0,0]]});
 close(p.hips[0],[12.4,17,8]);
 const a=posture({...base,balance:true,stance:{weightShift:.65}}),b=posture({...base,balance:true,stance:{weightShift:-.65}});
 assert.ok(Math.abs(a.body.roll+b.body.roll)<1e-12);assert.ok(Math.abs(a.body.roll)<=.03);
 assert.deepEqual(posture({...base,balance:true,neutral:true,stance:{weightShift:.65}}),posture(base));
 assert.deepEqual(posture({...base,balance:true,terminal:true,stance:{weightShift:.65}}),posture(base));
 assert.throws(()=>posture({...base,anchors:anchors.slice(0,1)}),RangeError);
});
test('upright C1 joint path keeps elevated foot centers and explicit combat wrist through walking and body lean',()=>{
 let state=null,x=600,max=0;
 for(let i=0;i<=180;i++){
  const time=i/60;if(i>=10&&i<150)x+=.35;
  const p=posture({...base,body:{...body,y:.4*Math.sin(time*3),pitch:.05*Math.sin(time*4),roll:.03*Math.sin(time*2)},balance:true,moving:i>=10&&i<150,stance:{weightShift:.3}});
  const target=[16,39,11],k=sample(state,{...args,...p,time,x,speed:1,gait:{moving:i>=10&&i<150,swing:Math.sin(time*6)},handTargets:[target,null],combatLoad:.6});
  assert.equal(k.pose.unreachable,0);close(k.pose.arms[0].end,target);
  for(let j=0;j<2;j++){
   const f=k.state.feet.feet[j];assert.ok(k.pose.legs[j].target[1]>=2.4-1e-8);close(k.pose.legs[j].end,k.pose.legs[j].target);
   if(state&&!state.feet.feet[j].step&&!f.step)assert.deepEqual(f,state.feet.feet[j]);
   max=Math.max(max,f.y);
  }
  state=k.state;
 }
 assert.ok(max>0);
});
