import test from 'node:test';
import assert from 'node:assert/strict';
import {createArchiveRunHost} from './archive-run-host.mjs';
function fixture({practice=false,activeId=null,pending=null,opened=true}={}){
  const profile={ok:true,active:true,session:{status:'ready'}};
  const snapshot={activeId,pending,entries:[],nextId:activeId===null?1:activeId+1};
  const calls=[],faults={};
  const session={snapshot,
    beginRun(){calls.push('begin');if(faults.begin)return {status:faults.begin};const id=snapshot.nextId++;snapshot.activeId=id;return {status:'ok',id};},
    stageRun(id,report){calls.push('stage');if(faults.stage)return faults.stage;if(snapshot.activeId!==id)return 'duplicate-or-stale';if(snapshot.pending&&snapshot.pending.report!==report)return 'invalid';snapshot.pending={id,report};faults.afterStage?.();return 'ok';},
    commitStaged(){calls.push('commit');if(faults.commit)return faults.commit;if(!snapshot.pending)return 'duplicate-or-stale';snapshot.entries.push(snapshot.pending);snapshot.pending=null;snapshot.activeId=null;return 'ok';},
    discardInterruptedRun(){calls.push('discard');if(snapshot.pending)return 'invalid';snapshot.activeId=null;return 'ok';}};
  const host=createArchiveRunHost({profile,opened:opened?{ok:true,session}:{ok:false},practice});
  const sim={runResult:null,runReport:null,runPhase:'running'};
  function finish(outcome='victory'){sim.runResult=Object.freeze({outcome});sim.runReport=Object.freeze({result:sim.runResult});sim.runPhase=outcome;}
  return {host,profile,snapshot,calls,faults,sim,finish};
}
test('ordinary terminal outcomes are staged and committed exactly once',()=>{
  for(const outcome of ['victory','defeat','abandoned']){
    const f=fixture();assert.equal(f.host.begin(f.sim),'ok');assert.equal(f.host.activeRunId,1);assert.equal(f.host.observe(),'running');
    f.finish(outcome);assert.equal(f.host.observe(),'ok');assert.equal(f.host.observe(),'idle');assert.equal(f.host.retry(),'idle');
    assert.deepEqual(f.calls,['begin','stage','commit']);assert.equal(f.snapshot.entries[0].report,f.sim.runReport);assert.equal(f.host.state,'idle');
  }
});
test('practice never allocates IDs or writes even with available session',()=>{
  const f=fixture({practice:true,activeId:9,pending:{id:9}});f.finish();
  assert.equal(f.host.begin(f.sim),'practice');assert.equal(f.host.observe(),'practice');assert.equal(f.host.recover('commit-staged'),'practice');assert.deepEqual(f.calls,[]);
});
test('reject terminal begin and concurrent binding without allocating IDs',()=>{
  const f=fixture();f.finish();assert.equal(f.host.begin(f.sim),'invalid');assert.deepEqual(f.calls,[]);
  const sim={runResult:null,runPhase:'running'};assert.equal(f.host.begin(sim),'ok');assert.equal(f.host.begin(sim),'recovery-required');assert.deepEqual(f.calls,['begin']);
});
test('terminal report must be immutable and identity-matched, missing report requires explicit retry',()=>{
  const f=fixture();f.host.begin(f.sim);f.finish();const report=f.sim.runReport;
  f.sim.runReport=Object.freeze({result:Object.freeze({outcome:'victory'})});assert.equal(f.host.observe(),'report-unavailable');
  f.sim.runReport=report;assert.equal(f.host.observe(),'report-unavailable');assert.deepEqual(f.calls,['begin']);
  assert.equal(f.host.retry(),'ok');assert.equal(f.snapshot.entries[0].report,report);
});
test('stage failure retries explicitly, never replays a frame or wallet operation',()=>{
  const f=fixture();f.host.begin(f.sim);f.finish();f.faults.stage='write-failed';assert.equal(f.host.observe(),'write-failed');
  f.host.observe();assert.deepEqual(f.calls,['begin','stage']);delete f.faults.stage;assert.equal(f.host.retry(),'ok');assert.deepEqual(f.calls,['begin','stage','stage','commit']);
});
test('commit failure retains staged original receipt and explicit retry uses same identity',()=>{
  const f=fixture();f.host.begin(f.sim);f.finish();const original=f.sim.runReport;f.faults.commit='write-failed';assert.equal(f.host.observe(),'write-failed');
  f.sim.runReport=Object.freeze({result:f.sim.runResult,changed:true});f.host.observe();assert.deepEqual(f.calls,['begin','stage','commit']);
  delete f.faults.commit;assert.equal(f.host.retry(),'ok');assert.equal(f.snapshot.entries[0].report,original);
});
test('ownership lost after stage never commits, recovery can finish staged receipt',()=>{
  const f=fixture();f.host.begin(f.sim);f.finish();f.faults.afterStage=()=>{f.profile.active=false;};assert.equal(f.host.observe(),'save-blocked');
  assert.equal(f.host.retry(),'save-blocked');assert.deepEqual(f.calls,['begin','stage']);assert.ok(f.snapshot.pending);
  const g=fixture({activeId:f.snapshot.activeId,pending:f.snapshot.pending});assert.equal(g.host.state,'staged-recovery');assert.equal(g.host.recover('discard-interrupted'),'invalid');assert.equal(g.host.recover('commit-staged'),'ok');assert.deepEqual(g.calls,['commit']);
});
test('interrupted ID requires explicit discard and cannot fabricate a terminal receipt',()=>{
  const f=fixture({activeId:8});assert.equal(f.host.state,'interrupted-recovery');assert.equal(f.host.begin(f.sim),'recovery-required');
  assert.equal(f.host.recover('commit-staged'),'invalid');assert.equal(f.host.recover('discard-interrupted'),'ok');assert.equal(f.snapshot.entries.length,0);assert.equal(f.host.begin(f.sim),'ok');assert.equal(f.host.activeRunId,9);
});
test('unavailable archive or blocked profile prevents begin and recovery',()=>{
  const f=fixture({opened:false});assert.equal(f.host.begin(f.sim),'archive-unavailable');
  const g=fixture({activeId:8});g.profile.session.status='conflict';assert.equal(g.host.recover('discard-interrupted'),'save-blocked');assert.deepEqual(g.calls,[]);
});
test('conflict remains sticky; no blind retry or discard of bound run',()=>{
  const f=fixture();f.host.begin(f.sim);f.finish();f.faults.stage='conflict';assert.equal(f.host.observe(),'conflict');assert.equal(f.host.retry(),'conflict');assert.equal(f.host.recover('discard-interrupted'),'invalid');assert.deepEqual(f.calls,['begin','stage']);
});
test('reentrant observation, recovery and begin during staging cannot write',()=>{
  const f=fixture();f.host.begin(f.sim);f.finish();f.faults.afterStage=()=>{assert.equal(f.host.observe(),'busy');assert.equal(f.host.retry(),'busy');assert.equal(f.host.recover('commit-staged'),'busy');assert.equal(f.host.begin(f.sim),'busy');};assert.equal(f.host.observe(),'ok');assert.deepEqual(f.calls,['begin','stage','commit']);
});
