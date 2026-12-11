import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleStarterMotion as sample} from './animation/starter-motion.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
const attack={id:1,weapon:'pistonFist',phase:'active',progress:0,heading:0,releasedAt:1};
const spine={...attack,id:2,weapon:'returningSpine',heading:Math.PI/2};
const base={enabled:true,time:1,heading:0,progression:{pistonFist:3,returningSpine:3},attacks:[attack]};
const close=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<1e-8);
test('starter release is explicit, rank-gated and rejects duplicate or speculative snapshots',()=>{
 assert.equal(sample(base).piston.id,1);assert.equal(sample(base).arms[0].weight,1);
 for(const patch of [{enabled:false},{neutral:true},{progression:{}},{attacks:[attack,attack]},{attacks:[attack,{...spine,id:1}]},{attacks:[{...attack,releasedAt:2}]},{attacks:[{...attack,phase:'anticipation'}]},{attacks:[{...attack,heading:NaN}]},{attacks:[{...attack,phase:'recovery'}]}])
  assert.equal(sample({...base,...patch}).piston,null);
 assert.equal(sample({...base,attacks:[spine]}).arms[0].weight,0);
 const both=sample({...base,attacks:[attack,spine]});
 assert.equal(both.piston.id,1);assert.equal(both.spine.id,2);assert.equal(both.arms[0].offset[2],18);assert.equal(both.arms[1].offset[0],12);
});
test('starter recovery follows normalized existing phases and ends exactly neutral',()=>{
 for(const a of [attack,spine])for(const heading of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI]){
  const input={...base,heading,attacks:[a]};
  const active=sample(input),first=sample({...input,attacks:[{...a,phase:'follow-through'}]});
  assert.deepEqual(active,first);
  let last=active.arms.map(x=>x.offset.map(v=>v*x.weight));
  for(let i=1;i<=100;i++){
   const next=sample({...input,time:1+i/100,attacks:[{...a,phase:'follow-through',progress:i/100}]}).arms.map(x=>x.offset.map(v=>v*x.weight));
   for(let j=0;j<2;j++)assert.ok(Math.hypot(...next[j].map((v,k)=>v-last[j][k]))<1);
   last=next;
  }
  assert.deepEqual(last,[[0,0,0],[0,0,0]]);
 }
});
test('actual humanoid mapper uses bounded independent starter hands without altering legacy input',()=>{
 const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
 const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:0,roll:0,scale:[1,1,1]}});
 const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]},combatStyle:{arms:[[0,0,0],[0,0,0]]}};
 const before=JSON.stringify(visual);
 assert.deepEqual(map({posture,visual}).handTargets,[null,null]);
 for(const attacks of [[attack],[spine],[attack,spine]])for(const heading of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI]){
  const m=map({posture,visual,starterInput:{...base,attacks:attacks.map(a=>({...a,heading}))}});
  const k=sampleHumanoidKinematics(null,{...posture,x:600,z:600,heading:0,time:1,world:1200,handTargets:m.handTargets});
  assert.equal(k.pose.unreachable,0);
  for(let i=0;i<2;i++)if(m.handTargets[i])close(k.pose.arms[i].end,m.handTargets[i]);
  assert.deepEqual(map({posture,visual,starterInput:base,reduced:true}).handTargets,[null,null]);
 }
 assert.equal(JSON.stringify(visual),before);
});
