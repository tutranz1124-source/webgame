import test from 'node:test';import assert from 'node:assert/strict';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {progressionGuidance} from './progression-guidance.mjs';
test('no run and pause guidance are read-only',()=>{
 assert.equal(progressionGuidance(null).stage,'intro');
 const run=new BridgeboundRun('guidance',0);run.setPaused(true);const s=run.snapshot(),before=JSON.stringify(s);
 assert.equal(progressionGuidance(s).stage,'paused');assert.equal(JSON.stringify(s),before);
});
for(const element of ['fire','earth'])test('actual earned '+element+' guidance, alternative choice and control parity',()=>{
 const run=new BridgeboundRun('guide-'+element,0),control=new BridgeboundRun('guide-'+element,0);
 const stages=new Set();let purchases=0;
 for(let i=0;i<18000;i++){
  const s=run.snapshot(),before=JSON.stringify(s),g=progressionGuidance(s);stages.add(g.stage);
  assert.equal(JSON.stringify(s),before);
  if(g.skillId)assert.ok(s.skills.find(k=>k.id===g.skillId)?.available);
  if(g.stage==='attune')assert.ok(s.attunementAvailable);
  if(g.stage==='ready')assert.ok(s.signature?.unlocked&&s.signature.charge===s.signature.chargeRequired);
  if(g.stage==='charge')assert.ok(s.signature?.unlocked&&s.signature.charge<s.signature.chargeRequired);
  const skill=s.skills.find(k=>k.available&&['doubleStrike','ironGuard','resonantImpact'].includes(k.id));
  const input={purchase:skill?{runId:s.runId,skillId:skill.id}:undefined,attune:s.attunementAvailable?{runId:s.runId,element}:undefined};
  if(skill)assert.equal(progressionGuidance(s,{pendingSkill:skill.id}).stage,'pending');
  if(input.attune)assert.equal(progressionGuidance(s,{pendingElement:element}).stage,'pending');
  const events=run.step(input);assert.deepEqual(events,control.step(input));assert.deepEqual(run.snapshot(),control.snapshot());
  purchases+=events.filter(e=>e.kind==='skillPurchased').length;
  if(run.snapshot().status==='defeat')break;
 }
 for(const stage of ['earn','double','guard','approach','attune','save','mastery','charge','ready'])assert.ok(stages.has(stage),'Missing actual '+stage);
 assert.equal(purchases,3);
 console.log('G15_D19_GUIDANCE',element,[...stages],purchases);
});
test('saving points remains a real choice, guidance does not purchase',()=>{
 const run=new BridgeboundRun('bank',0);let offered=false;
 for(let i=0;i<18000;i++){
  const s=run.snapshot(),g=progressionGuidance(s);
  if(g.stage==='double'){offered=true;assert.ok(s.skills.find(k=>k.id==='ironGuard').available);}
  if(s.status==='defeat'){assert.equal(g.stage,'ended');break;}
  run.step();
 }
 assert.ok(offered);assert.ok(run.snapshot().skills.every(k=>!k.owned));assert.equal(run.snapshot().status,'defeat');
});
