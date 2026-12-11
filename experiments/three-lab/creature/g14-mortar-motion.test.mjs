import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleStarterMotion as sample} from './animation/starter-motion.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
const mortar={id:3,weapon:'sporeMortar',phase:'active',progress:0,releasedAt:1,heading:0};
const piston={...mortar,id:1,weapon:'pistonFist'},spine={...mortar,id:2,weapon:'returningSpine'};
const base={enabled:true,time:1,heading:0,progression:{pistonFist:3,returningSpine:3,sporeMortar:3},attacks:[mortar]};
const effective=p=>p.arms.map(a=>a.offset.map(v=>v*a.weight));
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
test('Spore Mortar accepted launch produces a raised bilateral cast and never an inferred detonation',()=>{
 const a=sample(base);assert.equal(a.mortar.id,3);assert.equal(a.arms[0].weight,1);assert.equal(a.arms[1].weight,1);
 assert.ok(a.arms.every(r=>r.offset[1]===19&&r.offset[2]===7));
 for(const patch of [{enabled:false},{neutral:true},{progression:{}},{progression:{sporeMortar:6}},{attacks:[mortar,mortar]},{attacks:[{...mortar,releasedAt:2}]},{attacks:[{...mortar,heading:NaN}]},{attacks:[{...mortar,phase:'anticipation'}]},{attacks:[{...mortar,phase:'recovery'}]},{attacks:[{...mortar,phase:'interrupted'}]},{attacks:[],time:1.65}]){
  const p=sample({...base,...patch});assert.equal(p.mortar,undefined);assert.deepEqual(effective(p),[[0,0,0],[0,0,0]]);
 }
 assert.ok(sample({...base,attacks:[{...mortar,heading:Math.PI/2}]}).arms[0].offset[0]>a.arms[0].offset[0]);
});
test('Mortar recovery is continuous and existing full-strength weapon channels retain priority',()=>{
 for(const heading of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI]){
  const input={...base,heading};let last=effective(sample(input));
  for(let i=0;i<=200;i++){
   const p=sample({...input,time:1+i/200,attacks:[{...mortar,phase:'follow-through',progress:i/200}]});
   const next=effective(p);for(let j=0;j<2;j++)assert.ok(gap(last[j],next[j])<.4);
   last=next;
  }
  assert.deepEqual(last,[[0,0,0],[0,0,0]]);
 }
 for(const attacks of [[piston],[spine],[piston,spine]]){
  const a=sample({...base,attacks}),b=sample({...base,attacks:[...attacks,mortar]});
  for(let i=0;i<2;i++)if(a.arms[i].weight===1)assert.deepEqual(b.arms[i],a.arms[i]);
 }
 const old=sample({...base,attacks:[piston,spine]});
 assert.deepEqual(sample({...base,attacks:[piston,spine,{...mortar,phase:'recovery'}]}),old);
});
test('Mortar and mixed starter poses solve bounded humanoid wrists and join moving recovery',()=>{
 const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
 const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:.04,roll:.02,scale:[1,1,1]}});
 const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
 const gait={moving:true,swing:.8},combatLoad=.4,gaitBlend={enabled:true,gait,combatLoad};
 const solve=attacks=>{
  const m=map({posture,visual,gaitBlend,starterInput:{...base,attacks}});
  const k=sampleHumanoidKinematics(null,{...posture,x:600,z:600,heading:0,time:1,world:1800,gait,combatLoad,handTargets:m.handTargets});
  assert.equal(k.pose.unreachable,0);
  for(let i=0;i<2;i++)if(m.handTargets[i])assert.ok(gap(k.pose.arms[i].end,m.handTargets[i])<1e-8);
  return k.pose;
 };
 for(const heading of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI])for(const extra of [[],[piston],[spine],[piston,spine]])solve([{...mortar,heading},...extra]);
 const before=solve([{...mortar,phase:'follow-through',progress:.9999}]),after=solve([{...mortar,phase:'follow-through',progress:1}]);
 for(let i=0;i<2;i++)assert.ok(gap(before.arms[i].end,after.arms[i].end)<.0001);
});
