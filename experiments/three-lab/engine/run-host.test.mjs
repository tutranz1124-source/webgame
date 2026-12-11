import test from 'node:test';
import assert from 'node:assert/strict';
import {createRunHost} from './run-host.mjs';
import {createArchiveRunHost} from './archive-run-host.mjs';
function fixture(){
  const wallet={}, session={wallet,status:'ready'}, profile={ok:true,active:true,session}, runs=[];
  const createSimulation=w=>{
    assert.equal(w,wallet);
    const sim={runPhase:'running',runResult:null,runStats:{goldPending:9},advances:0,autos:0,settles:0,abandons:0,pauses:[],
      setPause(...args){this.pauses.push(args);},
      advance(){this.advances++;},autoUpgrade(){this.autos++;return {kind:'idle'};},
      settleVictory(){this.settles++;if(session.status!=='ready')return false;this.runPhase='victory';this.runResult={outcome:'victory'};return true;},
      abandonRun(){this.abandons++;this.runPhase='abandoned';this.runResult={outcome:'abandoned'};return true;}};
    runs.push(sim);return sim;
  };
  const host=createRunHost({profile,createSimulation});return {host,profile,session,runs};
}
const tick=h=>h.tick(.016,{x:0,y:0},{xp:true,gold:true});
test('normal tick advances once and calls authoritative auto upgrade once',()=>{
  const {host,runs}=fixture();assert.equal(tick(host).kind,'idle');assert.equal(runs[0].advances,1);assert.equal(runs[0].autos,1);
});
test('save failure during advance blocks auto upgrade and subsequent advances',()=>{
  const {host,session,runs}=fixture(),s=runs[0];s.advance=()=>{s.advances++;session.status='write-failed';};
  tick(host);tick(host);assert.equal(s.advances,1);assert.equal(s.autos,0);assert.deepEqual(s.pauses,[['host-save',true]]);
  assert.equal(host.restart({confirmed:true}).reason,'save-blocked');
});
test('settlement automatically attempts once, explicit retry can recover write failure',()=>{
  const {host,session,runs}=fixture(),s=runs[0];s.runPhase='settlement';
  s.settleVictory=()=>{s.settles++;if(s.settles===1){session.status='write-failed';return false;}session.status='ready';s.runPhase='victory';s.runResult={outcome:'victory'};return true;};
  tick(host);tick(host);assert.equal(s.settles,1);assert.equal(s.advances,0);assert.equal(s.autos,0);
  assert.equal(host.retrySettlement(),true);assert.equal(s.settles,2);assert.equal(host.retrySettlement(),false);assert.equal(host.saveBlocked,false);
});
test('unsuccessful ready settlement does not retry per frame',()=>{
  const {host,runs}=fixture(),s=runs[0];s.runPhase='settlement';s.settleVictory=()=>{s.settles++;return false;};tick(host);tick(host);assert.equal(s.settles,1);assert.equal(host.retrySettlement(),false);assert.equal(s.settles,2);
});
test('ownership loss and conflict block all actions including settlement retry',()=>{
  for(const lose of [f=>{f.profile.active=false;},f=>{f.session.status='conflict';}]){const f=fixture(),s=f.runs[0];s.runPhase='settlement';lose(f);tick(f.host);assert.equal(f.host.retrySettlement(),false);assert.equal(f.host.restart({confirmed:true}).reason,'save-blocked');assert.equal(s.settles,0);}
});
test('restart requires explicit abandon confirmation and shares wallet',()=>{
  const {host,runs}=fixture();assert.deepEqual(host.restart(),{ok:false,reason:'confirmation-required',goldPending:9});assert.equal(runs[0].abandons,0);
  assert.deepEqual(host.restart({confirmed:true}),{ok:true});assert.equal(runs[0].abandons,1);assert.equal(host.simulation,runs[1]);tick(host);assert.equal(runs[0].advances,0);assert.equal(runs[1].advances,1);
});
test('terminal run never advances and can restart without abandon',()=>{
  const {host,runs}=fixture();runs[0].runResult={outcome:'defeat'};tick(host);assert.equal(runs[0].advances,0);assert.equal(host.restart().ok,true);assert.equal(runs[0].abandons,0);
});
test('settlement entered during advance skips automation and records receipt through core',()=>{
  const {host,runs}=fixture(),s=runs[0];s.advance=()=>{s.advances++;s.runPhase='settlement';};assert.equal(tick(host).kind,'settlement');assert.equal(s.settles,1);assert.equal(s.autos,0);assert.equal(s.runResult.outcome,'victory');
});

function archived({activeId=null,pending=null,beginFault=null}={}){
 const wallet={},session={wallet,status:'ready'},profile={ok:true,active:true,session},runs=[],calls=[],faults={begin:beginFault};
 const snap={activeId,pending,nextId:activeId===null?1:activeId+1,entries:[]};
 const archive={snapshot:snap,beginRun(){calls.push('begin');if(faults.begin)return {status:faults.begin};if(snap.activeId!==null)return {status:'duplicate-or-stale'};const id=snap.nextId++;snap.activeId=id;return {status:'ok',id};},
 stageRun(id,report){calls.push('stage');if(faults.stage)return faults.stage;if(id!==snap.activeId)return 'duplicate-or-stale';snap.pending={id,report};return 'ok';},
 commitStaged(){calls.push('commit');if(faults.commit)return faults.commit;snap.entries.push(snap.pending);snap.pending=null;snap.activeId=null;return 'ok';},
 discardInterruptedRun(){calls.push('discard');snap.activeId=null;return 'ok';}};
 const createSimulation=w=>{assert.equal(w,wallet);const s={runPhase:'running',runResult:null,runReport:null,runStats:{goldPending:0},pauses:[],advances:0,settles:0,abandons:0,
 setPause(...args){this.pauses.push(args);},advance(){this.advances++;},autoUpgrade(){return {kind:'idle'};},
 finish(outcome){this.runPhase=outcome;this.runResult=Object.freeze({outcome});this.runReport=Object.freeze({result:this.runResult});},
 settleVictory(){this.settles++;this.finish('victory');return true;},abandonRun(){this.abandons++;this.finish('abandoned');return true;}};
 runs.push(s);return s;};
 const archiveHost=createArchiveRunHost({profile,opened:{ok:true,session:archive}});
 const host=createRunHost({profile,createSimulation,archiveHost});return {host,profile,session,snap,calls,faults,runs};
}
test('archive allocates before first tick and records defeat once',()=>{
 const f=archived(),s=f.runs[0];assert.deepEqual(f.calls,['begin']);assert.equal(f.host.archiveStatus,'bound');
 s.advance=()=>s.finish('defeat');tick(f.host);tick(f.host);assert.deepEqual(f.calls,['begin','stage','commit']);assert.equal(f.snap.entries[0].report,s.runReport);assert.equal(f.host.retryArchive(),'idle');
});
test('victory settlement records report once without replaying wallet settlement',()=>{
 const f=archived(),s=f.runs[0];s.runPhase='settlement';f.faults.commit='write-failed';tick(f.host);tick(f.host);
 assert.equal(s.settles,1);assert.equal(f.host.saveBlocked,true);assert.equal(f.host.restart().reason,'save-blocked');
 delete f.faults.commit;assert.equal(f.host.retryArchive(),'ok');assert.equal(s.settles,1);assert.equal(f.host.saveBlocked,false);
 assert.equal(f.host.restart().ok,true);assert.deepEqual(f.calls,['begin','stage','commit','stage','commit','begin']);
});
test('abandon confirmation archives old run before allocating replacement',()=>{
 const f=archived(),s=f.runs[0];assert.equal(f.host.restart().reason,'confirmation-required');assert.equal(s.abandons,0);
 assert.equal(f.host.restart({confirmed:true}).ok,true);assert.equal(s.abandons,1);assert.deepEqual(f.calls,['begin','stage','commit','begin']);assert.equal(f.host.simulation,f.runs[1]);
});
test('failed next allocation preserves old terminal without duplicate archive',()=>{
 const f=archived(),s=f.runs[0];s.finish('defeat');tick(f.host);f.faults.begin='write-failed';
 assert.equal(f.host.restart().reason,'archive-start-write-failed');assert.equal(f.host.simulation,s);tick(f.host);
 delete f.faults.begin;assert.equal(f.host.restart().ok,true);assert.equal(f.snap.entries.length,1);assert.deepEqual(f.calls,['begin','stage','commit','begin','begin']);
});
test('startup allocation failure blocks simulation until explicit retry',()=>{
 const f=archived({beginFault:'write-failed'}),s=f.runs[0];tick(f.host);assert.equal(s.advances,0);assert.equal(f.host.saveBlocked,true);
 delete f.faults.begin;assert.equal(f.host.retryArchive(),'ok');tick(f.host);assert.equal(s.advances,1);assert.deepEqual(s.pauses,[['host-save',true],['host-save',false]]);
});
test('startup interruption requires explicit discard or staged recovery before run allocation',()=>{
 for(const pending of [null,{id:8,report:{}}]){
  const f=archived({activeId:8,pending}),s=f.runs[0];tick(f.host);assert.equal(s.advances,0);assert.equal(f.host.retryArchive(),'recovery-required');
  assert.equal(f.host.recoverArchive(pending?'discard-interrupted':'commit-staged'),'invalid');
  assert.equal(f.host.recoverArchive(pending?'commit-staged':'discard-interrupted'),'ok');assert.equal(f.snap.activeId,9);tick(f.host);assert.equal(s.advances,1);
  assert.equal(f.snap.entries.length,pending?1:0);
 }
});
test('lost wallet ownership never writes terminal archive and blocks restart',()=>{
 const f=archived(),s=f.runs[0];s.finish('defeat');f.profile.active=false;tick(f.host);assert.equal(f.host.retryArchive(),'save-blocked');assert.equal(f.host.restart().reason,'save-blocked');assert.deepEqual(f.calls,['begin']);
});
test('missing authoritative terminal report contract prevents archive allocation',()=>{
 const calls=[];const profile={ok:true,active:true,session:{status:'ready',wallet:{}}};const sim={runResult:null,setPause(){},advance(){throw Error('unexpected advance');}};
 const host=createRunHost({profile,createSimulation:()=>sim,archiveHost:{begin(){calls.push('begin');return 'ok';}}});
 assert.equal(host.archiveStatus,'report-unavailable');assert.equal(host.saveBlocked,true);assert.equal(tick(host).kind,'blocked');assert.deepEqual(calls,[]);
});
