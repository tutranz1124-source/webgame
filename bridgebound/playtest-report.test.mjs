import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1} from '../src/core/bridgebound.ts';
import {createPlaytestReport} from './playtest-report.mjs';
test('real A18 reports actual earned milestones, receipt totals, detached read and retry',()=>{
 for(const element of ['fire','earth']){
  const run=new BridgeboundRun('report-'+element,0),r=createPlaytestReport(BRIDGEBOUND_V1.tickSeconds);
  r.reset(run.snapshot());assert.equal(r.read().tick,0);
  const first={},totals={direct:0,element:0,signature:0,taken:0};let cursor=0,empty=0;
  for(let i=0;i<36000;i++){
   const b=run.snapshot(),skill=b.skills.find(x=>x.available);
   const events=run.step({purchase:skill?{runId:b.runId,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:b.runId,element}:undefined});
   const s=run.snapshot();assert.ok(r.consume(s,events));if(!s.creatures.length)empty++;
   if(s.availableSkillPoints>0)first.firstPoint??=s.tick;
   if(s.attunementAvailable)first.elementAvailable??=s.tick;
   for(const e of events){
    cursor=e.eventId;
    if(e.kind==='ingress'&&e.state==='climb')first.climb??=s.tick;
    if(e.kind==='ingress'&&e.state==='active')first.admission??=s.tick;
    if(e.kind==='kill')first.firstKill??=s.tick;
    if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0){totals.direct+=e.hpDamage;first.firstHit??=s.tick;}
    if(e.kind==='contact'&&e.targetId===0&&e.hpDamage>0){totals.taken+=e.hpDamage;first.firstDamageTaken??=s.tick;}
    if(e.kind==='elementDamage'&&e.sourceId===0)totals.element+=e.hpDamage;
    if(e.kind==='signatureDamage'&&e.sourceId===0)totals.signature+=e.hpDamage;
    if(e.kind==='elementSelected')first.elementSelected??=s.tick;
    if(e.kind==='signatureReleased')first.firstSignature??=s.tick;
    if(e.kind==='defeat')first.defeat??=s.tick;
   }
   if(s.status==='defeat')break;
  }
  const s=run.snapshot(),a=r.read();
  for(const k of Object.keys(a.milestones))assert.equal(a.milestones[k]?.tick??null,first[k]??null,k);
  assert.ok(a.milestones.climb&&a.milestones.firstHit&&a.milestones.firstKill&&a.milestones.firstPoint);
  assert.deepEqual(a.damage,{...totals,total:totals.direct+totals.element+totals.signature});
  assert.equal(a.cursor,cursor);assert.equal(a.tick,s.tick);assert.equal(a.noCreatureTicks,empty);assert.equal(a.xp,s.xp);
  a.damage.direct=-1;a.purchases.length=0;assert.equal(r.read().damage.direct,totals.direct);assert.deepEqual(run.snapshot(),s);
  r.reset(new BridgeboundRun('retry',0).snapshot());assert.equal(r.read().milestones.firstHit,null);assert.equal(r.read().damage.total,0);
 }
});
test('missing tick invalidates report only; reset restores it',()=>{
 const run=new BridgeboundRun('gap',0),r=createPlaytestReport(1/60);r.reset(run.snapshot());
 run.step({});const ev=run.step({});assert.equal(r.consume(run.snapshot(),ev),false);assert.equal(r.read(),null);
 r.reset(new BridgeboundRun('fresh',0).snapshot());assert.equal(r.read().tick,0);
});
