import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleGauntletWindowForSnapshot as window} from './animation/bridgebound-gauntlet-frame.mjs';
import {sampleWarriorLocomotion as turn,WARRIOR_RIPOSTE_TURN_STEP as cap} from './animation/bridgebound-warrior-locomotion.mjs';
const w={attackId:'gauntletStraight',windup:18,followThrough:12,duration:60};
test('A22 Earth mastery and riposte compose instead of overwriting durations',()=>{
 for(const profile of ['baseline','masteryTrial'])for(const combo of [false,true]){
  const extra=combo||profile==='baseline'?11:0;
  const a={definitionId:'gauntletStraight',id:1,startTick:0,endTick:(combo?84:60)+extra-6,heading:{x:0,y:1},doubleStrike:combo,element:'earth',windows:[{windowId:0,tick:12,hand:'right'},...(combo?[{windowId:1,tick:36,hand:'left'}]:[])],windowId:0,hand:'right',contactTick:12,phase:'contact',phaseStartTick:12,counterLeadTicks:6,counterOriginEventId:7};
  const s={tick:12,balanceProfile:profile,counter:{style:'riposte'},elements:[{id:'earth',extraRecovery:11,singleExtraRecovery:0}],skills:[{id:'doubleStrike',duration:84,secondContact:42}],player:{attack:a}};
  assert.equal(window(s,w).progress,1);
  assert.equal(window({...s,counter:{style:'classic'}},w),null);
  assert.equal(window({...s,player:{attack:{...a,counterOriginEventId:null}}},w),null);
  assert.equal(window({...s,player:{attack:{...a,endTick:a.endTick+6}}},w),null);
  if(combo){const q={...a,windowId:1,hand:'left',contactTick:36,phaseStartTick:36};assert.equal(window({...s,tick:36,player:{attack:q}},w).progress,1);}
 }
});
test('full reversal fits 12-tick riposte windup without a late contact correction',()=>{
 const args={runId:'r',x:600,z:600,smoothAttackTurn:true};
 let p=turn(null,{...args,tick:0,heading:0});
 for(let i=1;i<=13;i++){
  const q=turn(p.state,{...args,tick:i,heading:Math.PI,attack:{id:1,phase:i===13?'contact':'windup',contactTick:13,windowId:0,counterLeadTicks:6}});
  assert.ok(q);assert.equal(q.frame.turnBudget,cap);assert.equal(q.frame.deadlineCorrection,false);
  assert.ok(Math.abs(q.frame.angularStep)<=cap+1e-9);p=q;
 }
 assert.equal(p.frame.heading,Math.PI);
});
