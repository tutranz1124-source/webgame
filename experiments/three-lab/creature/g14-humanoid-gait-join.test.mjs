import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:.04,roll:.02,scale:[1,1,1]}});
const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
const solve=(mapping,gait,combatLoad)=>sampleHumanoidKinematics(null,{...posture,x:600,z:600,heading:0,time:1,world:1800,gait,combatLoad,handTargets:mapping.handTargets}).pose;
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const snapshot=(weapon,progress,heading=0)=>({enabled:true,time:1,heading:0,progression:{[weapon]:3},attacks:[{id:1,weapon,phase:'follow-through',progress,heading,releasedAt:1}]});
test('gait-aware recovery eliminates the explicit-to-null wrist discontinuity for both new weapons',()=>{
 let maxOld=0,maxNew=0,frames=0;
 for(const weapon of ['pistonFist','returningSpine'])for(const swing of [-1,-.5,.5,1])for(const combatLoad of [0,.5,1])for(const heading of [-Math.PI/2,0,Math.PI/2]){
  const gait={moving:true,swing},gaitBlend={enabled:true,gait,combatLoad};
  const before=snapshot(weapon,.9999,heading),after=snapshot(weapon,1,heading);
  const a=solve(map({posture,visual,starterInput:before}),gait,combatLoad);
  const b=solve(map({posture,visual,starterInput:after}),gait,combatLoad);
  const c=solve(map({posture,visual,starterInput:before,gaitBlend}),gait,combatLoad);
  const d=solve(map({posture,visual,starterInput:after,gaitBlend}),gait,combatLoad);
  assert.equal(c.unreachable,0);assert.equal(d.unreachable,0);
  for(const i of weapon==='pistonFist'?[0,1]:[1]){
   maxOld=Math.max(maxOld,gap(a.arms[i].end,b.arms[i].end));
   const e=gap(c.arms[i].end,d.arms[i].end);maxNew=Math.max(maxNew,e);assert.ok(e<.0001);
  }
  frames++;
 }
 assert.ok(maxOld>3);console.log('G14 gait join',JSON.stringify({frames,maxOld,maxNew}));
});
test('legacy directional style and catch recovery join relaxed gait without changing disabled mapping',()=>{
 const gait={moving:true,swing:1},combatLoad=.3,gaitBlend={enabled:true,gait,combatLoad};
 const neutral=solve(map({posture,visual,gaitBlend}),gait,combatLoad);
 const near={...visual,combatStyle:{arms:[[0,0,.000001],[0,0,.000001]]}};
 const a=solve(map({posture,visual:near,gaitBlend}),gait,combatLoad);
 for(let i=0;i<2;i++)assert.ok(gap(a.arms[i].end,neutral.arms[i].end)<.00001);
 const catchInput={enabled:true,time:1,heading:0,progression:{returningSpine:3},attacks:[],spineCatch:{id:1,attackId:1,weight:1e-8,offset:[3,9,2]}};
 const c=solve(map({posture,visual,starterInput:catchInput,gaitBlend}),gait,combatLoad);
 assert.ok(gap(c.arms[1].end,neutral.arms[1].end)<.00001);
 const base=map({posture,visual:near,starterInput:snapshot('pistonFist',.2)});
 assert.deepEqual(map({posture,visual:near,starterInput:snapshot('pistonFist',.2),gaitBlend:{enabled:false,gait,combatLoad}}),base);
 assert.deepEqual(map({posture,visual:near,starterInput:snapshot('pistonFist',.2),gaitBlend:{enabled:true,gait:{moving:false},combatLoad}}),base);
 assert.deepEqual(map({posture,visual:near,gaitBlend,reduced:true}).handTargets,[null,null]);
});
