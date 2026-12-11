import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands} from './animation/humanoid-combat-hands.mjs';
import {remapHumanoidAttachment as remap} from './animation/humanoid-attachment.mjs';
import {sampleMutationAttachments} from './mutation-attachment.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const joints={bodyLift:16,legUpper:15,legLower:16},body={y:0,pitch:0,roll:0,scale:[1,1,1]};
const args={x:600,z:600,heading:0,time:1,world:1200},sockets={bodySocket:[10,21,5],rootSocket:[6,22,2]};
const arms=[-1,1].map(s=>({start:[s*9,25,1],middle:[s*23,18,3],end:[s*16,15,4],handRadius:s===1?7.6:4,tension:0}));
const fused={gland:{visible:true,attachment:'dominant-hand',scale:[4.65,4.1,4.7]},gut:{visible:false},antenna:{visible:false,spread:9,height:45},shockCharge:0};
const fusion={center:[0,20,0],fused:false};
const close=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<1e-8,JSON.stringify({a,b}));
const frame=(progress,posture=sampleHumanoidPosture({joints,anchors,body}))=>{
 const old=sampleMutationAttachments(null,{time:0,attack:{...fused,gland:{...fused.gland,attachment:'body'}},arms,fusion,slobberRank:0});
 const start=sampleMutationAttachments(old.state,{time:1,attack:fused,arms,fusion,slobberRank:3});
 const attachment=sampleMutationAttachments(start.state,{time:1+.68*progress,attack:fused,arms,fusion,slobberRank:3});
 return {visual:{attack:fused,arms,attachment},posture,kinematics:sampleHumanoidKinematics(null,{...args,...posture}).pose,...sockets};
};
test('upright gland reuses migration progress and scale without changing IK wrists or source state',()=>{
 for(let i=0;i<=68;i++){
  const input=frame(i/68),before=JSON.stringify(input),out=remap(input);
  assert.equal(out.status,'clear');assert.equal(JSON.stringify(input),before);
  assert.equal(out.attachment.state,input.visual.attachment.state);
  assert.equal(out.attachment.progress,input.visual.attachment.progress);
  assert.deepEqual(out.attachment.glandScale,input.visual.attachment.glandScale);
  close(out.attachment.tethers.gland.points[2],out.attachment.glandPosition);
  close(out.arms[1].end,input.posture.restHands[0].map((v,j)=>j===1?v-16:v));
  if(i===0){close(out.attachment.glandPosition,sockets.bodySocket);close(out.attachment.tethers.gland.points[0],sockets.rootSocket);}
  if(i===68){close(out.attachment.glandPosition,out.evidence.handSocket);close(out.attachment.tethers.gland.points[0],out.arms[1].end);}
  assert.ok(out.evidence.glandBottom>=0&&out.evidence.tetherCenterlineBottom>=0);
 }
});
test('blocked floor and unreachable poses never move solved endpoints; legacy attachment stays untouched',()=>{
 const a=frame(1),k={...a.kinematics,arms:a.kinematics.arms.map((v,i)=>i===0?{...v,end:[15,1,4],clamped:true}:v)};
 const out=remap({...a,kinematics:k});
 assert.equal(out.status,'blocked');assert.ok(out.reasons.includes('arm-unreachable')&&out.reasons.includes('hand-floor'));
 close(out.arms[1].end,[15,-15,4]);
 const legacy={...a.visual,attack:{...fused,gland:{...fused.gland,attachment:'body'}}};
 assert.equal(remap({visual:legacy}).attachment,legacy.attachment);
 assert.throws(()=>remap({...a,rootSocket:null}),RangeError);
});
test('actual director Spit-to-Slobber migration and rank growth use solved upright wrist under attack',()=>{
 let state=null,feet=null,intermediate=0;
 for(let i=0;i<=90;i++){
  const time=i/60,f=i>=12,rank=i<50?1:3,progression=f?{slobber:rank}:{spit:3};
  const attacks=f&&i>=24&&i<=48?[{id:1,weapon:'slobber',phase:i===24?'active':'follow-through',progress:(i-24)/24,releasedAt:24/60,heading:Math.PI/2}]:[];
  const visual=samplePlayerPresentation(state,{time,dt:1/60,heading:0,progression,animation:{attacks,heroCounterpose:true,heroWeightTransfer:true}});state=visual.state;
  const posture=sampleHumanoidPosture({joints,anchors,body:visual.body}),m=mapHumanoidCombatHands({posture,visual});
  const k=sampleHumanoidKinematics(feet,{...args,...posture,time,handTargets:m.handTargets});feet=k.state;
  const out=remap({visual,posture,kinematics:k.pose,...sockets});
  if(!f){assert.equal(out.status,'not-required');continue;}
  assert.equal(out.status,'clear');assert.equal(out.attachment.progress,visual.attachment.progress);assert.deepEqual(out.attachment.glandScale,visual.attachment.glandScale);
  if(out.attachment.progress>0&&out.attachment.progress<1)intermediate++;
  if(out.attachment.progress===1){close(out.attachment.glandPosition,out.evidence.handSocket);close(out.attachment.tethers.gland.points[0],out.arms[1].end);}
 }
 assert.ok(intermediate>0);
});
