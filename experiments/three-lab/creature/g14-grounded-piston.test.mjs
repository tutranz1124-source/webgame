import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleHumanoidPosture as posture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics as solve} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
import {sampleStarterMotion as motion} from './animation/starter-motion.mjs';
// C18 joint dimensions, neutral art fixture; actual host matrix/mesh not used.
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const base={joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:.04,roll:.02,scale:[1,1,1]}};
const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
const input=(rank,heading,u)=>({enabled:true,time:1+.32*u,heading:0,progression:{pistonFist:rank},attacks:[{id:1,weapon:'pistonFist',phase:u===0?'active':u===1?'recovery':'follow-through',progress:u,heading,releasedAt:1}]});
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function sample(p,starterInput,old=null){
 const m=map({posture:p,visual,starterInput,clearanceStudy:true});
 const k=solve(old,{...p,x:600,z:600,heading:0,time:starterInput.time,world:1800,handTargets:m.handTargets});
 assert.equal(k.pose.unreachable,0);
 for(let i=0;i<2;i++)if(m.handTargets[i])assert.ok(gap(k.pose.arms[i].end,m.handTargets[i])<1e-8);
 assert.deepEqual(m.starterMotion,motion(starterInput));
 return k;
}
test('grounded Piston is opt-in, accepted-only and suppressed when moving or muted',()=>{
 const i=input(5,Math.PI/2,0),before=JSON.stringify({base,i});
 assert.deepEqual(posture({...base,starterInput:i}),posture(base));
 const changed=posture({...base,starterInput:i,groundedCombat:true});
 assert.ok(changed.body.roll<base.body.roll);assert.ok(changed.body.y<16);
 for(const patch of [{moving:true},{neutral:true},{terminal:true},{groundedCombat:false}]){
  assert.deepEqual(posture({...base,starterInput:i,groundedCombat:true,...patch}),posture({...base,...patch}));
 }
 for(const starterInput of [null,{...i,enabled:false},{...i,neutral:true},{...i,attacks:[]},{...i,attacks:[{...i.attacks[0],phase:'interrupted'}]},input(5,0,1)]){
  assert.deepEqual(posture({...base,starterInput,groundedCombat:true}),posture(base));
 }
 assert.equal(JSON.stringify({base,i}),before);
});
test('five ranks and eight directions preserve planted feet and reachable limb targets throughout recovery',()=>{
 let frames=0,maxShoulder=0,maxStep=0,maxLegStep=0;
 for(let rank=1;rank<=5;rank++)for(let h=0;h<8;h++){
  let old=null,prior=null;
  for(let j=0;j<=40;j++){
   const i=input(rank,h*Math.PI/4,j/40),plain=posture(base),p=posture({...base,starterInput:i,groundedCombat:true});
   const k=sample(p,i,old),b=sample(plain,i);old=k.state;
   for(let n=0;n<2;n++){
    assert.ok(gap(k.pose.legs[n].end,b.pose.legs[n].end)<1e-8);
    assert.equal(k.pose.legs[n].target[1],2.4);
    maxShoulder=Math.max(maxShoulder,gap(p.shoulders[n],plain.shoulders[n]));
    if(prior){maxStep=Math.max(maxStep,gap(k.pose.arms[n].end,prior.arms[n].end));maxLegStep=Math.max(maxLegStep,gap(k.pose.legs[n].joint,prior.legs[n].joint));}
   }
   if(j===40){assert.deepEqual(p,plain);assert.deepEqual(k.pose,b.pose);}
   prior=k.pose;frames++;
  }
 }
 assert.equal(frames,1640);assert.ok(maxShoulder>2&&maxShoulder<7);
 assert.ok(maxStep<2);assert.ok(maxLegStep<1);
 console.log('G14_B21_GROUNDED '+JSON.stringify({frames,maxShoulder,maxStep,maxLegStep}));
});
