import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample} from './animation/bridgebound-gauntlet-frame.mjs';
import {WARRIOR_TURN_STEP as cap} from './animation/bridgebound-warrior-locomotion.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
test('natural warrior locomotion preserves root, receipts and locked attack direction',()=>{
 const stats={frames:0,moving:0,settled:0,freeTurns:0,alignments:0,contacts:0,plantedPairs:0,stationaryAnchorChanges:0,maxStationaryAnchorJump:0,maxFootStep:0,legClamps:0,maxLegStretch:1};
 for(const [profile,element] of [['baseline','fire'],['masteryTrial','earth']]){
  const id='locomotion-'+profile,run=new BridgeboundRun(id,0,profile),control=new BridgeboundRun(id,0,profile);
  let prev=null,red=null,base=null;
  for(let i=0;i<18000;i++){
   const b=run.snapshot(),skill=b.skills.find(k=>k.available);
   const movement=i<120?{x:0,y:i<60?-1:1}:undefined;
   const input={movement,purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:id,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const args={snapshot:s,rules,joints,anchors,weightedChoreography:true};
   const n=sample(prev,argsWithMotion(args)),r=sample(red,{...argsWithMotion(args),reduced:true}),q=sample(base,args);
   if(s.status==='defeat'){assert.equal(n,null);break;}
   assert.ok(n&&r&&q);const m=n.frame.locomotion;
   assert.equal(n.frame.heading,r.frame.heading);assert.equal(m.speed,r.frame.locomotion.speed);
   assert.equal(n.state.kinematics.feet.x,s.player.position.x);assert.equal(n.state.kinematics.feet.z,s.player.position.y);
   assert.equal(n.frame.attackId,q.frame.attackId);assert.equal(n.frame.windowId,q.frame.windowId);assert.equal(n.frame.poseProgress,q.frame.poseProgress);
   if(s.player.attack){assert.equal(n.frame.heading,q.frame.heading);assert.deepEqual(n.frame.arms,q.frame.arms);}
   else if(prev){assert.ok(Math.abs(m.angularStep)<=cap+1e-9);if(Math.abs(m.angularStep)>1e-8)stats.freeTurns++;}
   stats.frames++;stats.moving+=Number(m.moving);stats.settled+=Number(!m.moving&&m.motionWeight<1e-9);stats.alignments+=Number(m.attackAlignment);
   for(const leg of n.frame.legs){assert.ok(leg.end.every(Number.isFinite));stats.maxLegStretch=Math.max(stats.maxLegStretch,leg.stretch);stats.legClamps+=Number(leg.clamped);}
   if(prev){
    const old=prev.kinematics.feet,now=n.state.kinematics.feet;
    // Distinguish unchanged anchors from discontinuous replants; do not claim all are locks.
    for(let k=0;k<2;k++){const a=old.feet[k],b=now.feet[k],d=Math.hypot(a.x-b.x,a.z-b.z);stats.maxFootStep=Math.max(stats.maxFootStep,d);if(!a.step&&!b.step){if(d<1e-9)stats.plantedPairs++;else{stats.stationaryAnchorChanges++;stats.maxStationaryAnchorJump=Math.max(stats.maxStationaryAnchorJump,d);}}}
   }
   for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0)){assert.equal(n.frame.attackId,e.attackId);assert.equal(n.frame.windowId,e.windowId);assert.equal(n.frame.poseProgress,1);stats.contacts++;}
   if(i===0)assert.equal(sample(n.state,args),null);
   prev=n.state;red=r.state;base=q.state;
  }
 }
 console.log('G15_B_WARRIOR_LOCOMOTION '+JSON.stringify(stats));
 for(const k of ['frames','moving','settled','freeTurns','contacts','plantedPairs'])assert.ok(stats[k]>0,k);
});
function argsWithMotion(args){return {...args,observedLocomotion:true};}
