import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleHumanoidPosture,humanoidRootToBody,humanoidBodyVector} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map,humanoidArmsToBody} from './animation/humanoid-combat-hands.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const p=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:0,roll:0,scale:[1,1,1]}});
const args={x:600,z:600,heading:0,time:1,world:1200};
const close=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<1e-8,JSON.stringify({a,b}));
const mock=(dx=0,dz=0,t=0)=>({animation:{},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16+dx,15+6*t,4+dz],tension:t}]},combatStyle:{arms:[[0,0,0],[0,0,0]]}});
test('upright wrist mapping preserves side and direction and gates idle/terminal/legacy paths',()=>{
 assert.deepEqual(map({posture:p,visual:mock()}).handTargets,[null,null]);
 for(const angle of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI]){
  const d=[Math.sin(angle)*22,Math.cos(angle)*22],v=mock(...d,1),m=map({posture:p,visual:v});
  assert.ok(m.handTargets[0][1]>p.restHands[0][1]);assert.equal(m.handTargets[1],null);
  const k=sampleHumanoidKinematics(null,{...args,...p,handTargets:m.handTargets});
  assert.equal(k.pose.unreachable,0);close(k.pose.arms[0].end,m.handTargets[0]);
  if(Math.abs(d[0])>1)assert.ok(Math.sign(m.desired[0][0]-p.restHands[0][0])===Math.sign(d[0]));
  for(const gate of [{reduced:true},{quiet:true},{defeated:true}])assert.deepEqual(map({posture:p,visual:v,...gate}).handTargets,[null,null]);
 }
 assert.deepEqual(map({posture:p,visual:{...mock(20,0,1),animation:null}}).handTargets,[null,null]);
});
test('support counterpose, explicit visual reach limit and attachment blocker are separate',()=>{
 const v=mock(100,0,1);v.heroCounterpose={end:[-2,1,-1]};v.attack.gland={visible:true,attachment:'dominant-hand'};
 const before=JSON.stringify(v),m=map({posture:p,visual:v});
 assert.equal(m.requiresAttachmentRemap,true);assert.equal(m.limited[0],true);assert.ok(m.handTargets[1][0]<p.restHands[1][0]);assert.equal(JSON.stringify(v),before);
 const k=sampleHumanoidKinematics(null,{...args,...p,handTargets:m.handTargets});
 assert.equal(k.pose.unreachable,0);close(k.pose.arms[0].end,m.handTargets[0]);
 assert.equal(map({posture:p,visual:v,reduced:true}).requiresAttachmentRemap,true);
});
test('root-local arms convert exactly once to body space and legacy LEFT/RIGHT order',()=>{
 const body={y:18,pitch:.19,roll:-.08,scale:[1.1,.92,1.04]};
 const q=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{...body,y:2}});
 const k=sampleHumanoidKinematics(null,{...args,...q});
 const arms=humanoidArmsToBody(k.pose.arms,q.body);
 for(let i=0;i<2;i++)for(const [a,b] of [['start','root'],['middle','joint'],['end','end']]){
  const v=humanoidBodyVector(arms[i][a],q.body);v[1]+=q.body.y;
  close(v,k.pose.arms[1-i][b]);close(humanoidRootToBody(v,q.body),arms[i][a]);
 }
 assert.ok(arms[0].start[0]<0&&arms[1].start[0]>0);
});
test('actual director accepted melee and Horn snapshots produce reachable upright wrists and neutral recovery',()=>{
 for(const weapon of ['slappy','bioelectricHorn'])for(const heading of [-Math.PI/2,0,Math.PI/2]){
  const progression={[weapon]:3};let state=null,feet=null,changed=false;
  for(let i=0;i<=60;i++){
   const time=1+i/60,progress=i/60;
   const visual=samplePlayerPresentation(state,{time,dt:1/60,heading:0,progression,animation:{attacks:[{id:1,weapon,phase:i===0?'active':'follow-through',progress,releasedAt:1,heading}],heroCounterpose:true,heroWeightTransfer:true,directChoreography:true}});state=visual.state;
   const q=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:visual.body});
   const m=map({posture:q,visual}),k=sampleHumanoidKinematics(feet,{...args,...q,time,handTargets:m.handTargets});feet=k.state;
   assert.equal(k.pose.unreachable,0);
   changed||=m.handTargets.some(Boolean);
   for(let j=0;j<2;j++)if(m.handTargets[j])close(k.pose.arms[j].end,m.handTargets[j]);
   if(i===60)assert.deepEqual(m.handTargets,[null,null]);
  }
  assert.ok(changed);
 }
});
