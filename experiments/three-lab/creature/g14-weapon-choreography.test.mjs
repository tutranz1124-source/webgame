import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleWeaponChoreography as sample} from './animation/weapon-choreography.mjs';
import {sampleHumanoidPosture as posture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics as solve} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
const weapons=['pistonFist','returningSpine','sporeMortar','reactiveCarapace'];
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const base={joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:.04,roll:.02,scale:[1,1,1]}};
const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
const input=(weapon,rank=3,heading=0,u=0)=>({enabled:true,time:1+.279*u,heading:0,progression:{[weapon]:rank},
 attacks:[{id:1,weapon,phase:u===0?'active':u===1?'recovery':'follow-through',progress:u,heading,releasedAt:1}],
 ...(weapon==='reactiveCarapace'?{carapaceCue:{id:2,attackId:1,rank,born:1,x:600,y:600,angle:Math.PI/2-heading,incomingImpactId:10,incomingHpDamage:8,target:{id:4,x:600,y:615,hpDamage:20,impactId:11}}}:{})});
const get=(starterInput,patch={})=>sample({enabled:true,starterInput,...patch});
const neutral={pitch:0,roll:0,bodyY:0,clips:[]};
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
test('four distinct release silhouettes, moving attenuation and no fabricated windup or catch',()=>{
 const poses=weapons.map(w=>get(input(w)));
 assert.equal(new Set(poses.map(p=>JSON.stringify([p.pitch,p.roll,p.bodyY]))).size,4);
 assert.ok(poses[0].pitch>0&&poses[1].pitch<0&&poses[2].pitch<0&&poses[3].bodyY<poses[0].bodyY);
 for(const w of weapons){
  const i=input(w),a=get(i),b=get(i,{moving:true});
  for(const k of ['pitch','roll','bodyY'])assert.ok(Math.abs(b[k]-a[k]*.6)<1e-12);
  assert.deepEqual(get(i,{enabled:false}),neutral);assert.deepEqual(get(i,{neutral:true}),neutral);
  assert.deepEqual(get(i,{terminal:true}),neutral);assert.deepEqual(get({...i,attacks:[{...i.attacks[0],phase:'anticipation'}]}),neutral);
  assert.deepEqual(get({...i,attacks:[{...i.attacks[0],phase:'interrupted'}]}),neutral);
 }
 assert.deepEqual(get({...input('reactiveCarapace'),carapaceCue:null}),neutral);
 assert.deepEqual(get({...input('returningSpine'),attacks:[],spineCatch:{id:1,attackId:1,weight:1,offset:[0,1,0]}}),neutral);
});
test('priority blend remains bounded and replaces the old Piston torso instead of stacking it',()=>{
 const i=input('pistonFist'),plain=posture(base),one=posture({...base,starterInput:i,weaponChoreography:true});
 assert.notDeepEqual(one.body,plain.body);
 assert.deepEqual(posture({...base,starterInput:i,weaponChoreography:true,groundedCombat:true}),one);
 assert.deepEqual(posture({...base,starterInput:i}),plain);
 const multi={...i,progression:Object.fromEntries(weapons.map(w=>[w,3])),attacks:weapons.map((w,j)=>({...i.attacks[0],weapon:w,id:j+1})),carapaceCue:{...input('reactiveCarapace').carapaceCue,attackId:4}};
 const a=get(multi);assert.deepEqual(a.clips,[{weapon:'pistonFist',attackId:1,weight:1}]);
 const b=get({...multi,attacks:multi.attacks.map((a,j)=>({...a,phase:'follow-through',progress:j===0?.5:0}))});
 assert.equal(b.clips.length,2);assert.ok(Math.abs(b.clips.reduce((s,c)=>s+c.weight,0)-1)<1e-12);
 assert.ok(Math.abs(b.pitch)<=.11&&Math.abs(b.roll)<=.10&&b.bodyY>=-1);
});
test('all four weapons and five ranks keep planted targets and reachable articulated wrists during release and recovery',()=>{
 const plain=posture(base);let frames=0,maxShoulder=0;
 for(const w of weapons)for(let rank=1;rank<=5;rank++)for(let h=0;h<8;h++){
  let old=null;
  for(let j=0;j<=20;j++){
   const i=input(w,rank,h*Math.PI/4,j/20),p=posture({...base,starterInput:i,weaponChoreography:true});
   const hands=map({posture:p,visual,starterInput:i,clearanceStudy:true});
   const k=solve(old,{...p,x:600,z:600,heading:0,time:i.time,world:1800,handTargets:hands.handTargets});
   old=k.state;assert.equal(k.pose.unreachable,0);
   for(let n=0;n<2;n++){assert.equal(k.pose.legs[n].target[1],2.4);if(hands.handTargets[n])assert.ok(gap(k.pose.arms[n].end,hands.handTargets[n])<1e-8);
    maxShoulder=Math.max(maxShoulder,gap(p.shoulders[n],plain.shoulders[n]));}
   if(j===20)assert.deepEqual(p,plain);
   frames++;
  }
 }
 assert.equal(frames,3360);assert.ok(maxShoulder>1&&maxShoulder<7);
 console.log('G14_B29_WEAPON_CHOREOGRAPHY '+JSON.stringify({frames,maxShoulder}));
});
