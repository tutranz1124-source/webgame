import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectHumanoidArmClearance as inspect} from './animation/humanoid-arm-clearance.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:.04,roll:.02,scale:[1,1,1]}});
const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
const gait={moving:true,swing:.8},combatLoad=.4,gaitBlend={enabled:true,gait,combatLoad};
const progression={pistonFist:3,returningSpine:3,sporeMortar:3,reactiveCarapace:3},weapons=Object.keys(progression);
const radii=[{upper:1,forearm:1,hand:2},{upper:1,forearm:1,hand:2}];
const organs=[{id:'head-study',center:[0,49,1],radius:7},{id:'torso-study',center:[0,34,0],radius:8}];
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function frame(mask,heading,u){
 const time=1+.279*u,attacks=weapons.flatMap((weapon,i)=>mask&(1<<i)?[{id:i+1,weapon,phase:'follow-through',progress:u,releasedAt:1,heading}]:[]);
 const carapaceCue={id:1,attackId:4,rank:3,born:1,x:600,y:600,angle:Math.PI/2-heading,incomingHpDamage:8,incomingImpactId:1,target:{id:7,x:600,y:615,hpDamage:52,impactId:2}};
 return {posture,visual,gaitBlend,starterInput:{enabled:true,time,heading:0,progression,attacks,carapaceCue}};
}
function solve(input,enabled){
 const m=map({...input,clearanceStudy:enabled}),k=sampleHumanoidKinematics(null,{...posture,x:600,z:600,heading:0,time:input.starterInput.time,world:1800,gait,combatLoad,handTargets:m.handTargets});
 return {m,k,x:inspect({arms:k.pose.arms,radii,organs})};
}
test('opt-in cross-body routing preserves default, accepted attack identities and neutral gates',()=>{
 for(let mask=0;mask<16;mask++){
  const input=frame(mask,-Math.PI/2,.25),before=JSON.stringify(input);
  assert.deepEqual(map(input),map({...input,clearanceStudy:false}));
  assert.deepEqual(map({...input,clearanceStudy:true}).starterMotion,map(input).starterMotion);
  for(const flag of ['reduced','quiet','defeated'])assert.deepEqual(map({...input,[flag]:true,clearanceStudy:true}).handTargets,[null,null]);
  assert.equal(JSON.stringify(input),before);
 }
 for(const heading of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI])
  assert.deepEqual(map(frame(4,heading,.25)),map({...frame(4,heading,.25),clearanceStudy:true}));
});
test('matched synthetic proxy sweep improves cross-body poses without unreachable wrists',()=>{
 const per=[],worst=[Infinity,Infinity];let total=[0,0],frames=0;
 for(let mask=1;mask<16;mask++){
  const counts=[0,0];
  for(const heading of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI]){
   let previous=null;
   for(let j=0;j<=40;j++){
    const u=j/40,input=frame(mask,heading,u);
    const a=solve(input,false),b=solve(input,true);
    for(const [i,v] of [a,b].entries()){
     assert.equal(v.k.pose.unreachable,0);
     for(let n=0;n<2;n++)if(v.m.handTargets[n])assert.ok(gap(v.k.pose.arms[n].end,v.m.handTargets[n])<1e-8);
     counts[i]+=Number(v.x.status==='proxy-blocked');worst[i]=Math.min(worst[i],v.x.minGap);
    }
    if(previous)for(let i=0;i<2;i++)assert.ok(gap(previous[i].end,b.k.pose.arms[i].end)<2);
    previous=b.k.pose.arms;
    assert.deepEqual(a.m.starterMotion,b.m.starterMotion);
    if(j===40)assert.deepEqual(a.k.pose,b.k.pose);
    frames++;
   }
  }
  assert.ok(counts[1]<=counts[0]);per.push(counts);total=total.map((n,i)=>n+counts[i]);
 }
 assert.equal(frames,3075);assert.deepEqual(total,[347,16]);assert.ok(worst[1]>worst[0]);
 console.log('G14_B14_MATCHED '+JSON.stringify({frames,total,worst,per}));
});
