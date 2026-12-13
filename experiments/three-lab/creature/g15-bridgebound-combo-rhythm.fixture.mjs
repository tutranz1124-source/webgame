import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleGauntletWindow} from './animation/bridgebound-gauntlet-frame.mjs';
import {sampleGauntletPose as pose} from './animation/bridgebound-gauntlet-pose.mjs';
test('natural earned combo retains contact endpoints and distinct followup motion',()=>{
 let first=0,second=0,changed=0,misses=0;
 for(const element of ['fire','earth']){
  const run=new BridgeboundRun('rhythm-'+element,element==='fire'?0:1),control=new BridgeboundRun('rhythm-'+element,element==='fire'?0:1);
  for(let i=0;i<18000;i++){
   const before=run.snapshot(),skill=before.skills.find(k=>k.available);
   const input={purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const a=s.player.attack;
   if(a&&s.status==='running'){
    const w=sampleGauntletWindow(a,s.tick,rules.weapon,s.elements.find(e=>e.id==='earth').extraRecovery);
    assert.ok(w);
    const variant=a.doubleStrike&&w.windowId===1?'followup':'standard';
    const normal=pose(w),candidate=pose({...w,variant});
    if(variant==='followup'&&JSON.stringify(normal)!==JSON.stringify(candidate))changed++;
    if(a.phase==='contact')assert.deepEqual(candidate,normal);
   }
   for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0)){
    if(e.result==='miss'){misses++;continue;}
    const q=before.player.attack;assert.equal(q.id,e.attackId);assert.equal(q.windows.find(w=>w.windowId===e.windowId).tick,e.tick);
    if(e.windowId===1){assert.ok(q.doubleStrike);second++;}else first++;
   }
   if(s.status==='defeat')break;
  }
 }
 assert.ok(first>0&&second>0&&changed>0);
 console.log('G15_B13_RHYTHM '+JSON.stringify({first,second,changed,misses}));
});
