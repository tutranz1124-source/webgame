import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules,BRIDGEBOUND_SKILLS,BRIDGEBOUND_RIPOSTE} from '../../../src/core/bridgebound.ts';
import {sampleGauntletWindow as window,sampleBridgeboundGauntletFrame as frame} from './animation/bridgebound-gauntlet-frame.mjs';
import {sampleGauntletPose as pose} from './animation/bridgebound-gauntlet-pose.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
test('actual earned A13 riposte windows, solved contact and classic compatibility',()=>{
 const counts={accelerated:0,frames:0,first:0,second:0,miss:0,classic:0};
 for(const element of ['fire','earth'])for(const style of ['classic','riposte']){
  const seed=element==='fire'?0:1,run=new BridgeboundRun('tempo-'+element+'-'+style,seed,'breach',style),control=new BridgeboundRun('tempo-'+element+'-'+style,seed,'breach',style);
  let previous=null;
  for(let i=0;i<18000;i++){
   const b=run.snapshot(),skill=b.skills.find(k=>k.available&&k.id==='doubleStrike')??b.skills.find(k=>k.available&&k.id==='ironGuard')??b.skills.find(k=>k.available&&k.id==='counterPunch');
   const input={purchase:skill?{runId:b.runId,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:b.runId,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const q=frame(previous,{snapshot:s,rules,joints,anchors});if(s.status==='running'){assert.ok(q);previous=q.state;}
   const a=s.player.attack;
   if(a&&s.status==='running'){
    const extra=s.elements.find(k=>k.id==='earth').extraRecovery,w=window(a,s.tick,rules.weapon,extra);assert.ok(w);
    assert.equal(q.frame.counterLeadTicks,a.counterLeadTicks);assert.equal(q.frame.windowId,a.windowId);
    if(a.counterLeadTicks){
     counts.frames++;assert.equal(style,'riposte');assert.equal(a.counterLeadTicks,BRIDGEBOUND_RIPOSTE.leadTicks);
     assert.equal(a.windows[0].tick,a.startTick+rules.weapon.windup-a.counterLeadTicks);
     if(a.doubleStrike)assert.equal(a.windows[1].tick,a.startTick+BRIDGEBOUND_SKILLS.doubleStrike.secondContact-a.counterLeadTicks);
     assert.equal(a.endTick,a.startTick+(a.doubleStrike?BRIDGEBOUND_SKILLS.doubleStrike.duration:rules.weapon.duration)+(a.element==='earth'?extra:0)-a.counterLeadTicks);
     const unshifted={...a,counterLeadTicks:0,contactTick:a.contactTick+a.counterLeadTicks,endTick:a.endTick+a.counterLeadTicks,phaseStartTick:a.phaseStartTick+(a.windowId===0&&a.phase==='windup'?0:a.counterLeadTicks),windows:a.windows.map(k=>({...k,tick:k.tick+a.counterLeadTicks}))};
     if(a.phase==='contact'){
      const classic=window(unshifted,s.tick+a.counterLeadTicks,rules.weapon,extra);assert.ok(classic);assert.deepEqual(w,classic);
      assert.equal(q.frame.poseProgress,1);
      assert.deepEqual(pose({...w,variant:a.windowId===1?'followup':'standard'}),pose({...classic,variant:a.windowId===1?'followup':'standard'}));
     }
     assert.equal(window({...a,counterOriginEventId:null},s.tick,rules.weapon,extra),null);
     assert.equal(window({...a,counterLeadTicks:rules.weapon.windup},s.tick,rules.weapon,extra),null);
    }else counts.classic++;
   }
   for(const e of events){
    if(e.kind==='attackStarted'&&e.sourceId===0&&e.attack.counterLeadTicks>0)counts.accelerated++;
    if(e.kind==='contact'&&e.sourceId===0&&b.player.attack?.counterLeadTicks>0){
     assert.equal(e.tick,b.player.attack.windows.find(w=>w.windowId===e.windowId).tick);
     if(e.result==='miss')counts.miss++;else if(e.windowId===0)counts.first++;else counts.second++;
    }
   }
   if(s.status==='defeat')break;
  }
 }
 assert.ok(counts.accelerated>0&&counts.frames>0&&counts.first>0&&counts.classic>0);
 console.log('G15_B16_RIPOSTE '+JSON.stringify(counts));
});
