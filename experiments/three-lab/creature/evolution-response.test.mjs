import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleEvolutionResponse as sample,applyEvolutionBody} from './animation/evolution-response.mjs';
const base={time:2,heading:0,progression:{tendril:1,bone:1,membrane:1},shield:6,maxShield:12};
const target={id:90,x:630,y:600,hpDamage:0};
const receipt=(id,weapon,extra={})=>({id,born:2,x:600,y:600,weapon,phase:'release',angle:0,radius:weapon==='bone'?96:128,halfAngle:weapon==='bone'?Math.PI:Math.PI/6,targets:[target],...extra});
const t=receipt(1,'tendril'),b=receipt(2,'bone'),m=receipt(3,'membrane',{phase:'absorb',absorbed:6});
const run=(old,extra={})=>sample(old,{...base,...extra});
test('independent release and absorb cues preserve actual angle and geometry, including shielded targets',()=>{const a=run(null,{receipts:[m,b,t]});assert.equal(a.pose.cues.tendrilRelease,1);assert.equal(a.pose.cues.boneRelease,1);assert.equal(a.pose.cues.membraneAbsorb,1);assert.equal(a.pose.cues.tendrilWorldHeading,Math.PI/2);assert.deepEqual(a.pose.tendrilGeometry,{radius:128,halfAngle:Math.PI/6,angle:0});assert.equal(a.pose.boneGeometry.radius,96);assert.equal(a.pose.membraneRatio,.5);assert.ok(Object.isFrozen(a.state.recent.tendril));});
test('invalid receipts never animate: duplicates, unknown, wrong sector, duplicate targets, no target, future, stale, unowned',()=>{for(const receipts of [[t,t],[{...t,weapon:'future'}],[{...t,halfAngle:Math.PI}],[{...t,targets:[target,target]}],[{...t,targets:[]}],[{...t,born:3}],[{...t,born:1}],[{...t,targets:[{...target,hpDamage:-1}]}]])assert.equal(run(null,{receipts}).pose.cues.tendrilRelease,0);assert.equal(run(null,{receipts:[t],progression:{}}).pose.cues.tendrilRelease,0);});
test('same sim time is stable, duplicates do not extend decay, terminal/reset clear and reduced keeps meter',()=>{const a=run(null,{receipts:[t,b,m]});assert.deepEqual(run(a.state,{receipts:[t,b,m]}).pose,a.pose);assert.equal(run(a.state,{time:2.4,receipts:[t,b,m]}).pose.cues.boneRelease,0);assert.equal(run(a.state,{reduced:true}).pose.cues.membraneCharge,0);assert.equal(run(a.state,{reduced:true}).pose.membraneRatio,.5);assert.equal(run(a.state,{runPhase:'victory'}).pose.tendrilGeometry,null);assert.equal(run(a.state,{reset:true}).pose.cues.tendrilRelease,0);assert.equal(run(a.state,{progression:{bone:1}}).pose.cues.tendrilRelease,0);});
test('held membrane does not imply a release, composed torso is bounded without modifying scale or source',()=>{const a=run(null);assert.equal(a.pose.cues.membraneCharge,.5);assert.equal(a.pose.cues.membraneAbsorb,0);assert.equal(a.pose.cues.tendrilRelease,0);const body={y:6.8,pitch:.4,roll:.3,scale:[1,1,1]},before=JSON.stringify(body);const r=applyEvolutionBody(body,run(null,{receipts:[b]}).pose);assert.equal(r.y,7);assert.equal(JSON.stringify(body),before);assert.deepEqual(r.scale,body.scale);});

test('Tendril receipt counterlean mirrors actor heading without changing release geometry',()=>{
 const initial=run(null,{receipts:[t]}),right=run(initial.state,{time:2.14}),left=run(initial.state,{time:2.14,heading:Math.PI});
 assert.ok(initial.pose.body.roll>0&&right.pose.body.roll<0&&left.pose.body.roll>0);
 assert.ok(Math.abs(right.pose.body.roll+left.pose.body.roll)<1e-9);
 assert.ok(right.pose.body.pitch<0);
 assert.equal(right.pose.cues.tendrilRelease,left.pose.cues.tendrilRelease);
 assert.deepEqual(right.pose.tendrilGeometry,initial.pose.tendrilGeometry);
});
test('Bone compression and capstone accents are distinct without changing the original cue envelope',()=>{
 const progression={...base.progression,tendril:5,bone:5};
 const ring={...b,capstone:'spike-ring',innerRadius:30};
 const wide={...t,capstone:'wide-lash',halfAngle:Math.PI/4};
 for(const [plain,special,kind,time] of [[b,ring,'bone',2.19],[t,wide,'tendril',2.14]]){
  const a=run(null,{progression,receipts:[plain],time}),q=run(null,{progression,receipts:[special],time});
  assert.equal(a.pose.cues[kind+'Release'],q.pose.cues[kind+'Release']);
  assert.notDeepEqual(a.pose.body,q.pose.body);
  assert.equal(q.pose[kind+'Geometry'].capstone,special.capstone);
  if(kind==='bone')assert.ok(q.pose.body.y<a.pose.body.y&&a.pose.body.y<0);
 }
});
test('combined receipt counter-motion is continuous and bounded, freezes at equal time and clears safely',()=>{
 const a=run(null,{receipts:[t,b,m]});
 let prev=a.pose.body;
 for(let i=0;i<=380;i++){
  const q=run(a.state,{time:2+i/1000});
  for(const k of ['y','pitch','roll'])assert.ok(Number.isFinite(q.pose.body[k])&&Math.abs(q.pose.body[k]-prev[k])<.04);
  assert.ok(Math.abs(q.pose.body.y)<=1.5&&Math.abs(q.pose.body.pitch)<=.18&&Math.abs(q.pose.body.roll)<=.1);
  assert.deepEqual(run(q.state,{time:2+i/1000,receipts:[t,b,m]}).pose,q.pose);
  prev=q.pose.body;
 }
 const zero={y:0,pitch:0,roll:0};
 for(const extra of [{reduced:true},{defeated:true},{reset:true},{progression:{}}])assert.deepEqual(run(a.state,{time:2.14,...extra}).pose.body,zero);
 assert.deepEqual(run(a.state,{time:2.4}).pose.body,zero);
});

const marked={...target,synergy:'fracture-burst'};
const markedBone={...b,targets:[marked]};
const dual={...base.progression,tendril:2,bone:2};
test('Fracture feedback uses actual accepted Bone target markers, including shield absorption',()=>{
 const p=run(null,{progression:dual,receipts:[markedBone]}).pose,q=run(null,{progression:dual,receipts:[b]}).pose;
 assert.deepEqual(p.cues,q.cues);assert.deepEqual(p.boneGeometry,q.boneGeometry);
 assert.ok(p.body.y>q.body.y&&p.body.pitch<q.body.pitch);
 assert.deepEqual(p.fractureBurst,{id:2,born:2,weight:1,targets:[target]});
 assert.ok(Object.isFrozen(p.fractureBurst)&&Object.isFrozen(p.fractureBurst.targets)&&Object.isFrozen(p.fractureBurst.targets[0]));
 assert.equal(p.fractureBurst.targets[0].hpDamage,0);
});
test('no inferred Fracture from dual ranks, Tendril tag, unknown synergy, invalid or intercepted-only receipts',()=>{
 for(const receipts of [[t,b],[{...t,targets:[marked]}],[{...b,targets:[{...target,synergy:'future'}]}],[markedBone,markedBone],[{...markedBone,targets:[marked,marked]}],[{...b,targets:[],intercepted:{projectileId:12,x:601,y:602}}]]){
  const p=run(null,{progression:dual,receipts}).pose;assert.equal(p.fractureBurst,undefined);
 }
 const q=run(null,{progression:dual,receipts:[{...b,targets:[{...target,synergy:'future'}]}]}).pose;assert.equal(q.cues.boneRelease,1);
});
test('Fracture copies only marked targets, is bounded per receipt and does not stack torso recoil with target count',()=>{
 const many=Array.from({length:36},(_,i)=>({...target,id:100+i,x:600+i,hpDamage:i,synergy:i%2?'fracture-burst':undefined}));
 const p=run(null,{progression:dual,receipts:[{...b,targets:many}]}).pose,q=run(null,{progression:dual,receipts:[markedBone]}).pose;
 assert.equal(p.fractureBurst.targets.length,18);assert.equal(p.fractureBurst.targets[0].id,101);
 assert.deepEqual(p.body,q.body);many[1].x=0;assert.equal(p.fractureBurst.targets[0].x,601);
});
test('Fracture follows existing release decay and clears on replacement, expiry, terminal, reset or unowned weapon',()=>{
 const a=run(null,{progression:dual,receipts:[markedBone]});
 for(let i=0;i<380;i++){
  const p=run(a.state,{progression:dual,time:2+i/1000,receipts:[markedBone]});
  assert.equal(p.pose.fractureBurst.weight,p.pose.cues.boneRelease);
  assert.deepEqual(run(p.state,{progression:dual,time:2+i/1000,receipts:[markedBone]}).pose,p.pose);
  assert.ok(Math.abs(p.pose.body.y)<=1.5&&Math.abs(p.pose.body.pitch)<=.18);
 }
 for(const extra of [{time:2.4},{reduced:true},{defeated:true},{runPhase:'victory'},{reset:true},{progression:{tendril:2}},{time:2.1,receipts:[{...b,id:3,born:2.1}]}]){
  assert.equal(run(a.state,{progression:dual,...extra}).pose.fractureBurst,undefined);
 }
});
test('Fracture supports accepted Spike Ring geometry without altering inner radius or base envelope',()=>{
 const progression={...dual,bone:5};
 const ring={...markedBone,capstone:'spike-ring',innerRadius:30};
 const p=run(null,{progression,receipts:[ring]}).pose,q=run(null,{progression,receipts:[{...ring,targets:[target]}]}).pose;
 assert.deepEqual(p.boneGeometry,q.boneGeometry);assert.equal(p.boneGeometry.innerRadius,30);
 assert.deepEqual(p.cues,q.cues);assert.equal(p.fractureBurst.weight,1);
});

const home=(old,time,total,lastStep,extra={})=>run(old,{time,progression:{membrane:2,regeneration:2},homeostasisRecovery:{total,lastStep},...extra});
test('Homeostasis follows only new cumulative restoration, never held shield or initial snapshot',()=>{
 const a=home(null,2,10,.02),b=home(a.state,2.02,10.02,.02),c=home(b.state,2.04,10.02,0);
 assert.equal(a.pose.homeostasisRecovery,undefined);assert.ok(b.pose.homeostasisRecovery.weight>0);
 assert.ok(Math.abs(b.pose.homeostasisRecovery.restored-.02)<1e-9);
 assert.equal(b.pose.cues.membraneAbsorb,0);assert.equal(b.pose.cues.boneRelease,0);
 assert.ok(b.pose.body.y>0);assert.equal(c.pose.homeostasisRecovery,undefined);
 assert.deepEqual(c.pose.body,a.pose.body);assert.equal(b.pose.membraneRatio,a.pose.membraneRatio);
});
test('Homeostasis render repeats and batched core steps preserve a single actual delta',()=>{
 const a=home(null,2,0,0),b=home(a.state,2.04,.04,0);
 assert.equal(b.pose.homeostasisRecovery.restored,.04);
 assert.deepEqual(home(b.state,2.04,.04,0).pose,b.pose);
 const inconsistent=home(b.state,2.04,.05,.01);
 assert.equal(inconsistent.pose.homeostasisRecovery,undefined);
 assert.equal(home(inconsistent.state,2.06,.05,0).pose.homeostasisRecovery,undefined);
 assert.ok(Object.isFrozen(b.pose.homeostasisRecovery)&&Object.isFrozen(b.state.homeostasis));
});
test('Homeostasis suppresses pause, resume catchup, reduced motion, terminal, rewind, reset and long gaps',()=>{
 const a=home(null,2,0,0),b=home(a.state,2.02,.02,.02);
 for(const extra of [{paused:true},{reduced:true},{defeated:true},{runPhase:'victory'},{progression:{membrane:1,regeneration:2}}]){
  const q=home(b.state,2.04,.04,.02,extra);assert.equal(q.pose.homeostasisRecovery,undefined);
  assert.equal(home(q.state,2.06,.06,.02).pose.homeostasisRecovery,undefined);
 }
 const reset=home(b.state,2.04,.04,.02,{reset:true});
 assert.equal(reset.pose.homeostasisRecovery,undefined);
 assert.ok(home(reset.state,2.06,.06,.02).pose.homeostasisRecovery.weight>0);
 for(const [time,total] of [[2.5,1],[1,0],[2.04,.01]])assert.equal(home(b.state,time,total,0).pose.homeostasisRecovery,undefined);
});
test('Homeostasis invalid telemetry and missing ranks fail safe without affecting ordinary membrane cues',()=>{
 const a=home(null,2,1,0);
 for(const extra of [{homeostasisRecovery:{total:NaN,lastStep:0}},{homeostasisRecovery:{total:2,lastStep:3}},{homeostasisRecovery:null},{shield:-1},{maxShield:0},{progression:{membrane:2,regeneration:1}},{progression:{membrane:2,regeneration:2.5}}]){
  assert.equal(home(a.state,2.02,2,.02,extra).pose.homeostasisRecovery,undefined);
 }
 const p=home(a.state,2.02,1.02,.02,{receipts:[{...m,born:2.02}]});
 assert.equal(p.pose.cues.membraneAbsorb,1);assert.ok(p.pose.homeostasisRecovery.weight>0);
 assert.ok(p.pose.body.y>=-1.5&&Math.abs(p.pose.body.pitch)<=.18);
});
test('Homeostasis intensity is bounded and independent of frame subdivision at steady recovery rate',()=>{
 const a=home(null,2,0,0),b=home(a.state,2.02,.02,.02),c=home(a.state,2.04,.04,.02);
 assert.ok(Math.abs(b.pose.homeostasisRecovery.weight-c.pose.homeostasisRecovery.weight)<1e-9);
 assert.equal(home(a.state,2.02,10,.02).pose.homeostasisRecovery.weight,1);
});
