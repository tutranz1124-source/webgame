import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleArsenalFrame as step} from './animation/arsenal-frame.mjs';
import {sampleStarterMotion as sample} from './animation/starter-motion.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
const attack={id:7,weapon:'reactiveCarapace',phase:'active',progress:0,releasedAt:1,heading:0};
const cue={id:2,attackId:7,rank:2,born:1,x:600,y:600,angle:Math.PI/2,incomingImpactId:10,incomingHpDamage:8,target:{id:4,x:600,y:615,hpDamage:43,impactId:11}};
const spine=(id,phase,leg,born=1)=>({id,phase,leg,born,projectileId:1,attackId:3,rank:2,x:600,y:600,angle:-Math.PI/2});
const launch=spine(1,'launch','outbound'),turn=spine(2,'turn','returning'),caught=spine(3,'catch','returning');
const base={runId:'run-a',enabled:true,time:1,heading:0,progression:{reactiveCarapace:2,pistonFist:3,returningSpine:2,sporeMortar:3},attacks:[attack],carapaceReceipts:[cue],spineReceipts:[launch,turn,caught],carapaceGuardStudy:true};
const frame=(time,patch={})=>({...base,time,attacks:[{...attack,phase:'follow-through',progress:.4}],carapaceReceipts:[],spineReceipts:[],...patch});
test('one immutable host input joins independent receipt streams and existing hand mapper',()=>{
 const input=structuredClone(base),a=step(null,input);
 assert.equal(a.motion.carapace.id,7);assert.equal(a.starterInput.spineCatch.id,3);
 assert.deepEqual(a.motion,sample(a.starterInput));
 assert.ok(Object.isFrozen(a.starterInput.attacks[0]));assert.ok(Object.isFrozen(a.starterInput.progression));
 input.attacks[0].heading=1;input.progression.reactiveCarapace=5;input.carapaceReceipts[0].target.hpDamage=99;
 assert.equal(a.starterInput.attacks[0].heading,0);assert.equal(a.starterInput.progression.reactiveCarapace,2);assert.equal(a.starterInput.carapaceCue.target.hpDamage,43);
 const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
 const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:0,roll:0,scale:[1,1,1]}});
 const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
 assert.deepEqual(map({posture,visual,starterInput:a.starterInput}).starterMotion,a.motion);
 const b=step(a.state,frame(1.1));assert.equal(b.motion.carapace.id,7);assert.ok(b.starterInput.spineCatch.weight<1);
 assert.deepEqual(step(b.state,frame(1.1,{carapaceReceipts:[cue],spineReceipts:[launch,turn,caught]})),b);
 const c=step(b.state,frame(1.3));assert.equal(c.starterInput.spineCatch,null);assert.equal(c.motion.carapace,undefined);
});
test('both channels obey one run token, terminal latch and rollback quarantine',()=>{
 const a=step(null,base);
 for(const bad of [{time:.9},{terminal:true}]){
  const b=step(a.state,{...base,...bad});assert.equal(b.motion.carapace,undefined);assert.equal(b.starterInput.spineCatch,null);
  const c=step(b.state,base);assert.equal(c.motion.carapace,undefined);assert.equal(c.starterInput.spineCatch,null);
  const d=step(c.state,{...base,runId:'run-b',carapaceReceipts:[],spineReceipts:[]});assert.equal(d.motion.carapace,undefined);assert.equal(d.starterInput.spineCatch,null);
  const e=step(d.state,{...base,runId:'run-b'});assert.equal(e.motion.carapace.id,7);assert.equal(e.starterInput.spineCatch.id,3);
 }
 for(const bad of [{runId:null},{time:NaN}]){
  const b=step(a.state,{...base,...bad,attacks:[{...attack,weapon:'pistonFist'}]});assert.equal(b.state,a.state);assert.equal(b.motion.piston,null);
 }
});
test('paused, disabled, quiet and reduced deliveries cannot create a deferred catch or retaliation',()=>{
 const a=step(null,base),held=step(a.state,{...base,paused:true,carapaceReceipts:[],spineReceipts:[]});
 assert.deepEqual(held.motion,a.motion);
 for(const bad of [{paused:true},{enabled:false},{quiet:true},{reduced:true},{heading:NaN},{attacks:Array(22).fill(attack)}]){
  const b=step(null,{...base,...bad});assert.equal(b.starterInput.spineCatch,null);assert.equal(b.motion.carapace,undefined);
  const c=step(b.state,base);assert.equal(c.starterInput.spineCatch,null);assert.equal(c.motion.carapace,undefined);
 }
 const advancing=step(a.state,frame(1.1,{paused:true}));assert.equal(advancing.motion.carapace,undefined);assert.equal(advancing.starterInput.spineCatch,null);
 const resumed=step(advancing.state,frame(1.1));assert.equal(resumed.motion.carapace,undefined);assert.equal(resumed.starterInput.spineCatch,null);
});
