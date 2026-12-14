import test from 'node:test';import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from '../src/core/bridgebound.ts';
import {planBridgeboundInvestment} from '../src/core/bridgebound-investment.ts';
import {createRunHost} from './run-host.mjs';
import {progressionGuidance} from './progression-guidance.mjs';
test('actual host parity across explicit run scoped baseline and mastery policies',()=>{
 for(const seed of [0,1,2])for(const [balanceProfile,plan,element] of [['baseline',null,null],['baseline','technique',null],['baseline','technique','fire'],['baseline','technique','earth'],['masteryTrial','mastery','fire'],['masteryTrial','mastery','earth']]){
  let direct,policy,steps=0;
  const h=createRunHost({onStep(s,e){assert.deepEqual(e,direct.step(planBridgeboundInvestment(direct.snapshot(),policy,{movement:{x:0,y:0},autoEngage:true})));assert.deepEqual(s,direct.snapshot());steps++;}});
  const first=h.start(seed,{scheduleFrames:false,balanceProfile,investment:plan?{plan,element}:null});
  direct=new BridgeboundRun(first.runId,seed,balanceProfile);policy=plan?{runId:first.runId,plan,element}:null;
  while(h.snapshot().tick<18000&&h.snapshot().status==='running'){
   h.advance(.1);
   const s=h.snapshot();if(plan==='mastery')assert.notEqual(progressionGuidance(s,{investment:h.diagnostics().investment}).skillId,'doubleStrike');
   if(steps===600){h.setPause('hidden',true);assert.equal(h.advance(1),0);h.setPause('hidden',false);}
  }
  if(plan){assert.equal(h.snapshot().status,'running');assert.equal(h.snapshot().tick,18000);assert.ok(h.snapshot().skills.find(k=>k.id==='ironGuard').owned);if(element)assert.equal(h.snapshot().element,element);}
  else assert.equal(h.snapshot().status,'defeat');
  if(plan==='mastery')assert.equal(h.snapshot().skills.find(k=>k.id==='doubleStrike').owned,false);
  h.end();const fresh=h.start(seed,{scheduleFrames:false});assert.equal(h.diagnostics().investment,null);assert.notEqual(fresh.runId,first.runId);h.dispose();
 }
});
test('manual priority and explicit stop are run scoped, no hidden persistence',()=>{
 const receipts=[];const h=createRunHost({onStep:(s,e)=>receipts.push(...e)});
 assert.throws(()=>h.start(0,{scheduleFrames:false,investment:{plan:'mastery',element:null}}),RangeError);
 const s=h.start(0,{scheduleFrames:false,investment:{plan:'technique',element:'fire'}});
 // Advance one tick at a time to queue a manual choice before the planner consumes the first point.
 while(h.snapshot().availableSkillPoints===0&&h.snapshot().status==='running')h.advance(R.tickSeconds);
 assert.ok(h.requestPurchase(s.runId,'ironGuard'));h.advance(R.tickSeconds);
 assert.equal(receipts.filter(e=>e.kind==='skillPurchased')[0].skillId,'ironGuard');
 assert.equal(h.stopInvestment('stale'),false);assert.equal(h.stopInvestment(s.runId),true);
 const count=receipts.filter(e=>e.kind==='skillPurchased').length;
 for(let i=0;i<120;i++)h.advance(.1);
 assert.equal(receipts.filter(e=>e.kind==='skillPurchased').length,count);h.dispose();
});
