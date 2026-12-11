import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectHumanoidArmClearance as inspect} from './animation/humanoid-arm-clearance.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
import {sampleStarterMotion as sample} from './animation/starter-motion.mjs';
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:.04,roll:.02,scale:[1,1,1]}});
const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
const gait={moving:true,swing:.8},combatLoad=.4,gaitBlend={enabled:true,gait,combatLoad};
const progression={pistonFist:3,returningSpine:3,sporeMortar:3,reactiveCarapace:3},weapons=Object.keys(progression);
const radii=[{upper:1,forearm:1,hand:2},{upper:1,forearm:1,hand:2}],organs=[{id:'head-study',center:[0,49,1],radius:7},{id:'torso-study',center:[0,34,0],radius:8}];
// A9 visual windows mirrored only for this diagnostic fixture. No simulated damage.
const windows=[.32,.30,.30,.28],STEP=1/60;
function frame(mask,pattern,h,j){
 const time=1+j*.01,attacks=weapons.flatMap((weapon,i)=>{
  if(!(mask&(1<<i)))return [];
  const releasedAt=1+[0,.07,.13,.19][(i+pattern)%4],age=time-releasedAt;
  if(age<0)return [];
  const heading=(h+(pattern%2?i:0))*Math.PI/2;
  const phase=age<STEP-1e-8?'active':age<windows[i]?'follow-through':'recovery';
  const progress=phase==='active'?Math.max(0,age/STEP):phase==='follow-through'?Math.max(0,(age-STEP)/(windows[i]-STEP)):0;
  return [{id:i+1,weapon,releasedAt,heading,phase,progress}];
 });
 const a=attacks.find(v=>v.weapon==='reactiveCarapace');
 const carapaceCue=a?{id:1,attackId:4,rank:3,born:a.releasedAt,x:600,y:600,angle:Math.PI/2-a.heading,incomingHpDamage:8,incomingImpactId:1,target:{id:7,x:600,y:615,hpDamage:52,impactId:2}}:null;
 return {enabled:true,time,heading:0,progression,attacks,carapaceCue};
}
const clips=m=>({piston:m.piston,spine:m.spine,mortar:m.mortar,carapace:m.carapace});
function solve(input,guard){
 const m=map({posture,visual,gaitBlend,clearanceStudy:true,starterInput:{...input,carapaceGuardStudy:guard}});
 const k=sampleHumanoidKinematics(null,{...posture,x:600,z:600,heading:0,time:input.time,world:1800,gait,combatLoad,handTargets:m.handTargets});
 return {m,k,x:inspect({arms:k.pose.arms,radii,organs})};
}
test('guard study changes only accepted Carapace residual arm offsets',()=>{
 for(let mask=1;mask<16;mask++)for(let j=0;j<=60;j++){
  const input=frame(mask,0,1,j),before=JSON.stringify(input);
  const a=sample(input),b=sample({...input,carapaceGuardStudy:true});
  assert.deepEqual(a,sample({...input,carapaceGuardStudy:false}));
  assert.deepEqual(clips(a),clips(b));assert.equal(JSON.stringify(input),before);
  if(!a.carapace)assert.deepEqual(a,b);
  for(let i=0;i<2;i++){
   assert.equal(a.arms[i].weight,b.arms[i].weight);
   assert.ok(Math.hypot(...a.arms[i].offset.map((v,n)=>v-b.arms[i].offset[n]))<=Math.sqrt(10)+1e-8);
  }
  if(a.piston?.weight===1)assert.deepEqual(a.arms[0],b.arms[0]);
  if(a.spine?.weight===1)assert.deepEqual(a.arms[1],b.arms[1]);
  assert.deepEqual(sample({...input,carapaceCue:null}),sample({...input,carapaceCue:null,carapaceGuardStudy:true}));
  assert.deepEqual(sample({...input,neutral:true}),sample({...input,neutral:true,carapaceGuardStudy:true}));
 }
});
test('staggered directional release proxy sweep compares both versions at identical times',()=>{
 let frames=0,total=[0,0],worst=[Infinity,Infinity];const per=[];
 for(let mask=1;mask<16;mask++){
  const counts=[0,0];
  for(let pattern=0;pattern<4;pattern++)for(let h=0;h<4;h++)for(let j=0;j<=60;j++){
   const input=frame(mask,pattern,h,j),a=solve(input,false),b=solve(input,true);
   for(const [i,v] of [a,b].entries()){
    assert.equal(v.k.pose.unreachable,0);
    for(let n=0;n<2;n++)if(v.m.handTargets[n])assert.ok(Math.hypot(...v.k.pose.arms[n].end.map((x,k)=>x-v.m.handTargets[n][k]))<1e-8);
    counts[i]+=Number(v.x.status==='proxy-blocked');worst[i]=Math.min(worst[i],v.x.minGap);
   }
   assert.deepEqual(clips(a.m.starterMotion),clips(b.m.starterMotion));
   if(j===60)assert.deepEqual(a.k.pose,b.k.pose);
   frames++;
  }
  assert.ok(counts[1]<=counts[0]);per.push(counts);total=total.map((n,i)=>n+counts[i]);
 }
 assert.equal(frames,14640);assert.deepEqual(total,[125,0]);assert.ok(worst[1]>0);
 console.log('G14_B15_STAGGERED '+JSON.stringify({frames,total,worst,per}));
});
