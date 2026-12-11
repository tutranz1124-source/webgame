import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectHumanoidArmClearance as inspect} from './animation/humanoid-arm-clearance.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
const row=(root,joint,end,clamped=false)=>({root,joint,end,target:end,stretch:1,clamped});
const radii=[{upper:1,forearm:1,hand:2},{upper:1,forearm:1,hand:2}];
const clear=[row([6,20,0],[6,15,0],[6,10,0]),row([-6,20,0],[-6,15,0],[-6,10,0])];
test('capsule floor, interior crossing and sphere contacts are distinct diagnostics',()=>{
 assert.equal(inspect({arms:clear,radii}).status,'proxy-clear');
 const crossing=[row([6,20,0],[6,15,0],[-6,10,0]),row([-6,20,0],[-6,15,0],[6,10,0])];
 const x=inspect({arms:crossing,radii});assert.equal(x.status,'proxy-blocked');
 assert.ok(x.unexpected.some(q=>q.a==='right:forearm'&&q.b==='left:forearm'&&Math.abs(q.gap+2)<1e-10));
 const o={id:'gland',center:[6,13,0],radius:.5};
 const y=inspect({arms:clear,radii,organs:[o]});assert.ok(y.unexpected.some(q=>q.kind==='organ'&&q.a==='right:forearm'));
 const z=inspect({arms:clear,radii,organs:[{...o,intentionalContacts:['right:forearm']}]});
 assert.ok(z.intentional.some(q=>q.a==='right:forearm'));assert.equal(z.status,'proxy-clear');
 const floor=inspect({arms:clear,radii,floor:9});assert.ok(floor.unexpected.some(q=>q.kind==='floor'&&q.a==='right:hand'));
 assert.equal(inspect({arms:[{...clear[0],clamped:true},clear[1]],radii}).status,'proxy-blocked');
});
test('zero-length and parallel segments, tangent contacts, malformed data and ownership',()=>{
 const a=row([0,10,0],[0,10,0],[0,10,0]),b=row([4,10,0],[4,10,0],[4,10,0]);
 const input={arms:[a,b],radii};const before=JSON.stringify(input),x=inspect(input);
 assert.equal(x.status,'proxy-clear');assert.equal(x.minGap,0);assert.ok(Object.isFrozen(x.checks));assert.equal(JSON.stringify(input),before);
 assert.equal(inspect({arms:clear,radii,organs:[{id:'parallel',center:[8,17,0],radius:1}]}).status,'proxy-clear');
 for(const patch of [{arms:[]},{radii:[{},{}]},{floor:Infinity},{tolerance:1},{organs:[{id:'bad',center:[0,0,NaN],radius:1}]},{organs:[{id:'a',center:[0,0,0],radius:1,intentionalContacts:['all']}]},{organs:Array.from({length:33},(_,i)=>({id:String(i),center:[0,0,0],radius:1}))}]){
  assert.throws(()=>inspect({...input,...patch}),RangeError);
 }
});
test('actual B solver mixed starter poses produce deterministic proxy evidence without altering wrist targets',()=>{
 const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
 const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:.04,roll:.02,scale:[1,1,1]}});
 const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
 const gait={moving:true,swing:.8},combatLoad=.4,gaitBlend={enabled:true,gait,combatLoad};
 const progression={pistonFist:3,returningSpine:3,sporeMortar:3,reactiveCarapace:3};
 const weapons=Object.keys(progression);
 // Synthetic study radii/centers, NOT actual live geometry dimensions.
 const organs=[{id:'head-study',center:[0,49,1],radius:7},{id:'torso-study',center:[0,34,0],radius:8}];
 let frames=0,blocked=0,minGap=Infinity;
 for(const heading of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI])for(let j=0;j<=40;j++){
  const u=j/40,time=1+.279*u,attacks=weapons.map((weapon,i)=>({id:i+1,weapon,phase:'follow-through',progress:u,releasedAt:1,heading}));
  const cue={id:1,attackId:4,rank:3,born:1,x:600,y:600,angle:Math.PI/2-heading,incomingHpDamage:8,incomingImpactId:1,target:{id:7,x:600,y:615,hpDamage:52,impactId:2}};
  const m=map({posture,visual,gaitBlend,starterInput:{enabled:true,time,heading:0,progression,attacks,carapaceCue:cue}});
  const k=sampleHumanoidKinematics(null,{...posture,x:600,z:600,heading:0,time,world:1800,gait,combatLoad,handTargets:m.handTargets});
  assert.equal(k.pose.unreachable,0);
  const input={arms:k.pose.arms,radii,organs},before=JSON.stringify(input),x=inspect(input);
  assert.deepEqual(inspect(input),x);assert.equal(JSON.stringify(input),before);assert.equal(x.checks.length,27);
  for(let i=0;i<2;i++)if(m.handTargets[i])assert.ok(Math.hypot(...k.pose.arms[i].end.map((v,n)=>v-m.handTargets[i][n]))<1e-8);
  frames++;blocked+=Number(x.status==='proxy-blocked');minGap=Math.min(minGap,x.minGap);
 }
 assert.equal(frames,205);assert.ok(Number.isFinite(minGap));
 console.log('G14_B13_PROXY '+JSON.stringify({frames,blocked,minGap}));
});
