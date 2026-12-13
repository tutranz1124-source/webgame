import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleGauntletPose as pose} from './animation/bridgebound-gauntlet-pose.mjs';
test('followup uses distinct timing within original path and preserves every phase endpoint',()=>{
 for(const hand of ['right','left'])for(const reduced of [false,true]){
  for(const phase of ['guard','windup','contact','follow-through','recovery']){
   for(const progress of [0,1])assert.deepEqual(pose({phase,progress,hand,reduced,variant:'followup'}),pose({phase,progress,hand,reduced}));
   for(let i=0;i<=100;i++){
    const progress=i/100,p=phase==='windup'?progress**.8:phase==='contact'?progress**1.65:phase==='follow-through'?progress**.72:progress;
    const got=pose({phase,progress,hand,reduced,variant:'followup'}),expected=pose({phase,progress:p,hand,reduced});
    assert.deepEqual(got,expected);
    for(const wrist of got.wrists)assert.ok(Math.hypot(...wrist)<=1);
   }
  }
  for(const phase of ['windup','contact','follow-through'])assert.notDeepEqual(pose({phase,progress:.5,hand,reduced,variant:'followup'}),pose({phase,progress:.5,hand,reduced}));
 }
 assert.throws(()=>pose({variant:'unsupported'}),RangeError);
});
