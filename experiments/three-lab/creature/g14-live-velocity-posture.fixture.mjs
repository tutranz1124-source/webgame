import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {STEP} from '../../../src/core/feasibility.ts';
import {sampleVelocityPosture as velocity} from './animation/velocity-posture.mjs';
import {sampleHumanoidPosture as posture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics as solve} from './animation/humanoid-kinematics.mjs';
const zero={x:0,y:0};
const start=()=>{const s=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,starterWeapon:'pistonFist',cosmeticOnlyGold:true,pauseOnLevelUp:false},false,true,false);s.spawnTimer=1000;s.setPause('start',false);return s;};
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const base={joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:0,roll:0,scale:[1,1,1]}};
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const sample=(old,snapshot,heading=0,patch={})=>velocity(old,{enabled:true,runId:'diagnostic',actorId:snapshot.actorId,time:snapshot.sampledAt,heading,snapshot,...patch});
function rig(old,snapshot,heading,accent){
 const p=posture({...base,moving:snapshot.speed>1e-5,velocityPostureEnabled:!!accent,velocityPosture:accent});
 return solve(old,{...p,x:snapshot.x,z:snapshot.y,heading,scale:4,time:snapshot.sampledAt,world:1200,speed:Math.min(5,snapshot.speed/60)});
}
test('actual compact player acceleration, turn and stop preserve matched foot scheduling',()=>{
 const s=start();let f=null,a=null,b=null,prior=null,frames=0,maxSocketShift=0,planted=0;
 const step=(heading)=>{
  const m=s.playerMotionSnapshot;f=sample(f?.state,m,heading);
  a=rig(a?.state,m,heading,f.pose);b=rig(b?.state,m,heading,null);
  assert.deepEqual(a.state.feet,b.state.feet);
  for(const limb of [...a.pose.arms,...a.pose.legs])assert.ok([...limb.root,...limb.joint,...limb.end].every(Number.isFinite));
  assert.equal(a.pose.unreachable,0);assert.equal(b.pose.unreachable,0);
  for(let i=0;i<2;i++){
   assert.ok(gap(a.pose.legs[i].end,b.pose.legs[i].end)<1e-7);
   assert.ok(a.pose.legs[i].end[1]>=2.4-1e-7);
   maxSocketShift=Math.max(maxSocketShift,gap(a.pose.arms[i].root,b.pose.arms[i].root));
   const foot=a.state.feet.feet[i],old=prior?.feet[i];
   if(old&&!old.step&&!foot.step){assert.equal(foot.x,old.x);assert.equal(foot.z,old.z);planted++;}
  }
  prior=a.state.feet;frames++;
 };
 step(0);
 for(let i=0;i<12;i++){s.advance(STEP,{x:1,y:0});step(0);}
 assert.ok(f.pose.roll<0&&f.pose.moving);
 for(let i=0;i<12;i++){s.advance(STEP,{x:0,y:1});step(0);}
 assert.ok(f.pose.pitch>0&&f.pose.moving);
 s.advance(STEP,zero);step(0);assert.equal(f.pose.moving,false);assert.ok(f.pose.settling);
 for(let i=0;i<90;i++){s.advance(STEP,zero);step(0);}
 assert.equal(f.pose.settling,false);assert.deepEqual(a.pose,b.pose);
 assert.ok(maxSocketShift>.1&&maxSocketShift<5);assert.ok(planted>0);
 console.log('G14_B25_ACTUAL_LOCOMOTION '+JSON.stringify({frames,planted,maxSocketShift}));
});
test('actual wall-clamped movement settles despite sustained input and pause holds the sampled accent',()=>{
 const s=start();let f=sample(null,s.playerMotionSnapshot);
 for(let i=0;i<180;i++){
  s.advance(STEP,{x:1,y:0});f=sample(f.state,s.playerMotionSnapshot);
  if(i===5){const before=f;s.setPause('test',true);s.advance(.1,zero);
   assert.deepEqual(sample(f.state,s.playerMotionSnapshot,0,{paused:true}),before);s.setPause('test',false);}
 }
 assert.equal(s.position.x,768);assert.equal(s.playerMotionSnapshot.speed,0);
 assert.equal(f.pose.moving,false);assert.equal(f.pose.settling,false);assert.equal(f.pose.roll,0);
});
test('actual enemy velocity is independently keyed and cannot leak into a new player or run',()=>{
 const s=start();s.enemies=[{id:900,x:740,y:600,hp:10000}];
 let f=null;
 for(let i=0;i<8;i++){
  s.advance(STEP,zero);const m=s.enemyMotionSnapshots.find(q=>q.actorId===900);assert.ok(m);
  f=sample(f?.state,m);assert.equal(f.state.actorId,900);
 }
 assert.ok(f.pose.moving&&Math.abs(f.pose.roll)>0);
 const p=sample(f.state,s.playerMotionSnapshot);assert.equal(p.state.actorId,-1);assert.equal(p.pose.roll,0);
 const reset=sample(f.state,s.enemyMotionSnapshots[0],0,{runId:'new'});assert.equal(reset.pose.roll,0);
 assert.equal(sample(f.state,s.enemyMotionSnapshots[0],0,{reduced:true}).pose.roll,0);
});
