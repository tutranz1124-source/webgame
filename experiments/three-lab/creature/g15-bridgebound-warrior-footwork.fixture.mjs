import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample} from './animation/bridgebound-gauntlet-frame.mjs';
import {WARRIOR_FOOT_STEP as cap} from './animation/bridgebound-warrior-footwork.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
test('matched natural footwork reduces abrupt foot displacement without changing contact or root',()=>{
 const stats={frames:0,contacts:0,baseMax:0,newMax:0,baseJumps:0,newJumps:0,baseClamps:0,newClamps:0,maxStretch:1,swing:0,reset:0,alignments:0};
 for(const [profile,element] of [['baseline','fire'],['masteryTrial','earth']]){
  const id='footwork-'+profile,run=new BridgeboundRun(id,0,profile),control=new BridgeboundRun(id,0,profile);
  let prior=null,base=null,red=null,redBase=null;
  for(let i=0;i<18000;i++){
   const b=run.snapshot(),skill=b.skills.find(k=>k.available);
   const input={movement:i<120?{x:0,y:i<60?-1:1}:undefined,purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:id,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const args={snapshot:s,rules,joints,anchors,weightedChoreography:true,observedLocomotion:true};
   const x=sample(base,args),y=sample(prior,{...args,boundedFootwork:true}),r=sample(red,{...args,boundedFootwork:true,reduced:true}),rb=sample(redBase,{...args,reduced:true});
   if(s.status==='defeat'){assert.equal(y,null);break;}
   assert.ok(x&&y&&r&&rb);stats.frames++;
   assert.equal(y.frame.heading,x.frame.heading);assert.deepEqual(y.frame.body,x.frame.body);assert.deepEqual(y.frame.arms,x.frame.arms);
   assert.equal(y.frame.attackId,x.frame.attackId);assert.equal(y.frame.windowId,x.frame.windowId);assert.equal(y.frame.poseProgress,x.frame.poseProgress);
   assert.deepEqual(r.frame,rb.frame);assert.deepEqual(r.state.kinematics,rb.state.kinematics);
   const feet=y.state.kinematics.feet;assert.equal(feet.x,s.player.position.x);assert.equal(feet.z,s.player.position.y);
   assert.ok(feet.feet.filter(f=>f.step).length<=1);
   if(feet.resetReason)stats.reset++;stats.alignments+=Number(y.frame.locomotion.attackAlignment);
   for(const f of feet.feet)if(f.y>0)stats.swing++;
   for(const l of x.frame.legs)stats.baseClamps+=Number(l.clamped);
   for(const l of y.frame.legs){assert.ok(l.end.every(Number.isFinite));stats.newClamps+=Number(l.clamped);stats.maxStretch=Math.max(stats.maxStretch,l.stretch);}
   if(prior){
    const a=prior.kinematics.feet.feet,old=base.kinematics.feet.feet,now=x.state.kinematics.feet.feet;
    for(let k=0;k<2;k++){const d=distance(a[k],feet.feet[k]),db=distance(old[k],now[k]);stats.newMax=Math.max(stats.newMax,d);stats.baseMax=Math.max(stats.baseMax,db);
     if(!a[k].step&&!feet.feet[k].step&&d>1e-8)stats.newJumps++;if(!old[k].step&&!now[k].step&&db>1e-8)stats.baseJumps++;
     if(!feet.resetReason){assert.ok(d<=cap+1e-8);if(d>1e-8)assert.ok(feet.feet[k].step);}
    }
   }
   for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0)){assert.equal(y.frame.attackId,e.attackId);assert.equal(y.frame.windowId,e.windowId);assert.equal(y.frame.poseProgress,1);stats.contacts++;}
   if(i===0){assert.equal(sample(y.state,args),null);assert.deepEqual(sample(y.state,{...args,boundedFootwork:true}).frame,y.frame);}
   prior=y.state;base=x.state;red=r.state;redBase=rb.state;
  }
 }
 console.log('G15_B_FOOTWORK '+JSON.stringify(stats));
 assert.ok(stats.frames>0&&stats.contacts>0&&stats.swing>0&&stats.baseJumps>0);
 assert.ok(stats.newMax<stats.baseMax);assert.equal(stats.newJumps,0);
 assert.equal(stats.newClamps,stats.baseClamps,'no additional leg clamps');
});
