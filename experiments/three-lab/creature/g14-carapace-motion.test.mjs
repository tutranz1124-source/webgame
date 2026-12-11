import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleStarterMotion as sample} from './animation/starter-motion.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
const attack={id:7,weapon:'reactiveCarapace',phase:'active',progress:0,releasedAt:1,heading:0};
const cue={id:2,attackId:7,rank:2,born:1,x:600,y:600,angle:Math.PI/2,incomingImpactId:10,incomingHpDamage:8,target:{id:4,x:600,y:615,hpDamage:43,impactId:11}};
const base={enabled:true,time:1,heading:0,progression:{reactiveCarapace:2,pistonFist:3,returningSpine:3,sporeMortar:3},attacks:[attack],carapaceCue:cue};
const effective=p=>p.arms.map(a=>a.offset.map(v=>v*a.weight));
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
test('Carapace requires exact accepted retaliation and preserves shield-only contact',()=>{
 const p=sample(base);assert.equal(p.carapace.id,7);assert.deepEqual(effective(p),[[-5,9,1],[5,9,1]]);
 assert.equal(sample({...base,carapaceCue:{...cue,target:{...cue.target,hpDamage:0,impactId:null}}}).carapace.id,7);
 assert.equal(sample({...base,carapaceCue:{...cue,incomingImpactId:null}}).carapace.id,7);
 for(const patch of [{enabled:false},{neutral:true},{carapaceCue:null},{progression:{}},{time:1.28},{attacks:[]},{attacks:[attack,attack]},{attacks:[{...attack,phase:'recovery'}]},{attacks:[{...attack,phase:'interrupted'}]},...[
 {attackId:8},{rank:6},{born:1.01},{incomingHpDamage:0},{incomingHpDamage:NaN},{angle:0},{incomingImpactId:-1},{target:null},{target:{...cue.target,hpDamage:-1}}].map(c=>({carapaceCue:{...cue,...c}}))]){
  const q=sample({...base,...patch});assert.equal(q.carapace,undefined);assert.deepEqual(effective(q),[[0,0,0],[0,0,0]]);
 }
});
test('Carapace directional recovery, legacy priority and bounded snapshot count',()=>{
 for(const heading of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI]){
  const a={...attack,heading},c={...cue,angle:Math.PI/2-heading};
  const input={...base,attacks:[a],carapaceCue:c};let prev=effective(sample(input));
  for(let i=0;i<=200;i++){
   const next=effective(sample({...input,time:1+.279*i/200,attacks:[{...a,phase:'follow-through',progress:i/200}]}));
   for(let j=0;j<2;j++)assert.ok(gap(prev[j],next[j])<.2);
   prev=next;
  }
  assert.deepEqual(prev,[[0,0,0],[0,0,0]]);
 }
 const extra=['pistonFist','returningSpine','sporeMortar'].map((weapon,i)=>({...attack,weapon,id:20+i}));
 for(const a of extra){
  const old=sample({...base,attacks:[a]});const mixed=sample({...base,attacks:[a,attack]});
  for(let i=0;i<2;i++)if(old.arms[i].weight===1)assert.deepEqual(mixed.arms[i],old.arms[i]);
  assert.deepEqual(sample({...base,attacks:[a,attack],carapaceCue:null}),old);
 }
 const filler=Array.from({length:20},(_,i)=>({id:100+i,weapon:'unrelated'+i}));
 assert.equal(sample({...base,attacks:[attack,...filler]}).carapace.id,7);
 assert.equal(sample({...base,attacks:[attack,...filler,{id:200,weapon:'extra'}]}).carapace,undefined);
});
test('Carapace receipt pose maps to reachable humanoid wrists and moving recovery',()=>{
 const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
 const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:.04,roll:.02,scale:[1,1,1]}});
 const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
 const gait={moving:true,swing:.8},combatLoad=.4,gaitBlend={enabled:true,gait,combatLoad};
 const solve=input=>{
  const m=map({posture,visual,gaitBlend,starterInput:input});
  const k=sampleHumanoidKinematics(null,{...posture,x:600,z:600,heading:0,time:1,world:1800,gait,combatLoad,handTargets:m.handTargets});
  assert.equal(k.pose.unreachable,0);
  for(let i=0;i<2;i++)if(m.handTargets[i])assert.ok(gap(k.pose.arms[i].end,m.handTargets[i])<1e-8);
  return k.pose;
 };
 for(const heading of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI])solve({...base,attacks:[{...attack,heading}],carapaceCue:{...cue,angle:Math.PI/2-heading}});
 const before=solve({...base,time:1.279,attacks:[{...attack,phase:'follow-through',progress:.9999}]}),after=solve({...base,time:1.279,attacks:[{...attack,phase:'follow-through',progress:1}]});
 for(let i=0;i<2;i++)assert.ok(gap(before.arms[i].end,after.arms[i].end)<.0001);
});
