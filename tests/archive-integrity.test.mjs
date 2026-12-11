import test from 'node:test';
import assert from 'node:assert/strict';
import {openRunArchive,ARCHIVE_KEY,ARCHIVE_LIMIT,prepareLegacyArchiveRollback} from '../src/core/run-archive.ts';
import {resolveRunRules} from '../src/core/challenges.ts';

const report=(kills=10,outcome='victory',elapsed=120)=>({
  result:{outcome,elapsed,kills,goldCollected:20,goldSpent:0,level:2},
  difficulty:'standard',rules:resolveRunRules(),
  build:{spit:2,slappy:0,bubble:0,wiring:0,shock:0,slobber:0,acid:0,attack:0,speed:0,health:0,unstableId:null,fusionHistory:[]},
  damageTaken:5,killsByType:{normal:kills,special:0,elite:0,boss:0}
});
function storage(raw=null){
  let writes=0,reads=0,failRead=false,hook=null;
  return {raw,get writes(){return writes;},get reads(){return reads;},
    getItem(k){assert.equal(k,ARCHIVE_KEY);reads++;if(failRead)throw Error('read');return this.raw;},
    setItem(k,value){assert.equal(k,ARCHIVE_KEY);if(hook)hook();this.raw=value;writes++;},
    failRead(v){failRead=v;},hook(fn){hook=fn;}};
}
const open=s=>{const r=openRunArchive(s);assert.equal(r.ok,true);return r.session;};
test('identical staged retry verifies durable receipt without writing or advancing revision',()=>{
  const s=storage(),a=open(s),r=report(),id=a.beginRun().id;
  assert.equal(a.stageRun(id,r),'ok');const writes=s.writes,reads=s.reads,revision=a.snapshot.revision;
  assert.equal(a.stageRun(id,r),'ok');assert.equal(s.writes,writes);assert.equal(s.reads,reads+1);assert.equal(a.snapshot.revision,revision);
  s.failRead(true);assert.equal(a.stageRun(id,r),'write-failed');assert.equal(s.writes,writes);
  s.failRead(false);assert.equal(a.stageRun(id,r),'ok');
});
test('stale staged acknowledgement detects external completion and stays conflicted',()=>{
  const s=storage(),a=open(s),id=a.beginRun().id,r=report();assert.equal(a.stageRun(id,r),'ok');
  const b=open(s);assert.equal(b.commitStaged(),'ok');const raw=s.raw,writes=s.writes;
  assert.equal(a.stageRun(id,r),'conflict');assert.equal(a.commitStaged(),'conflict');
  assert.equal(a.recordRun(id,r),'conflict');assert.equal(a.discardInterruptedRun(),'conflict');
  assert.equal(a.beginRun().status,'conflict');assert.equal(s.writes,writes);assert.equal(s.raw,raw);
  assert.equal(open(s).snapshot.totalRuns,1);
});
test('storage callback cannot acknowledge or recursively mutate an in-flight archive',()=>{
  const s=storage(),a=open(s),r=report(),id=a.beginRun().id;
  assert.equal(a.stageRun(id,r),'ok');
  s.hook(()=>{assert.equal(a.stageRun(id,r),'invalid');assert.equal(a.commitStaged(),'invalid');
    assert.equal(a.recordRun(id,r),'invalid');assert.equal(a.discardInterruptedRun(),'invalid');assert.equal(a.beginRun().status,'invalid');});
  assert.equal(a.commitStaged(),'ok');s.hook(null);
  assert.equal(a.snapshot.totalRuns,1);assert.equal(a.snapshot.totalKills,10);
});
test('stage rejects terminal counter overflow before creating an unrecoverable pending record',()=>{
  const s=storage(),a=open(s);
  assert.equal(a.recordRun(a.beginRun().id,report(Number.MAX_SAFE_INTEGER,'defeat')),'ok');
  const id=a.beginRun().id,writes=s.writes,raw=s.raw;
  assert.equal(a.stageRun(id,report(1)),'exhausted');assert.equal(a.recordRun(id,report(1)),'exhausted');
  assert.equal(a.snapshot.pending,null);assert.equal(s.writes,writes);assert.equal(s.raw,raw);
  assert.equal(a.discardInterruptedRun(),'ok');
});
test('reserve revision capacity for finalization and do not strand a staged receipt',()=>{
  const s=storage(),a=open(s);a.beginRun();let raw=JSON.parse(s.raw);
  raw.revision=Number.MAX_SAFE_INTEGER-1;s.raw=JSON.stringify(raw);
  const b=open(s),id=b.snapshot.activeId,writes=s.writes;
  assert.equal(b.stageRun(id,report()),'exhausted');assert.equal(s.writes,writes);
  assert.equal(b.recordRun(id,report()),'ok');assert.equal(b.snapshot.revision,Number.MAX_SAFE_INTEGER);
  assert.equal(b.beginRun().status,'exhausted');
  raw=JSON.parse(s.raw);raw.revision=Number.MAX_SAFE_INTEGER-1;s.raw=JSON.stringify(raw);
  assert.equal(open(s).beginRun().status,'exhausted');
  raw.revision=Number.MAX_SAFE_INTEGER-2;s.raw=JSON.stringify(raw);
  assert.equal(open(s).beginRun().status,'exhausted');
  raw.revision=Number.MAX_SAFE_INTEGER-3;s.raw=JSON.stringify(raw);
  const c=open(s),next=c.beginRun();assert.equal(next.status,'ok');assert.equal(c.stageRun(next.id,report()),'ok');assert.equal(c.commitStaged(),'ok');assert.equal(c.snapshot.revision,Number.MAX_SAFE_INTEGER);
});
test('contradictory durable lifetime counters fail closed with original bytes',()=>{
  const s=storage(),a=open(s);assert.equal(a.recordRun(a.beginRun().id,report()),'ok');
  const original=s.raw;
  for(const change of [
    x=>{x.totalKills=9;},x=>{x.totalKills=11;},x=>{x.victories=0;x.bestVictorySeconds=null;delete x.recordLedger;},
    x=>{x.bestVictorySeconds=121;},x=>{x.bestVictorySeconds=119;},x=>{x.bestVictorySeconds=null;},
    x=>{x.nextId=1;}
  ]){
    const x=JSON.parse(original);change(x);s.raw=JSON.stringify(x);const raw=s.raw,writes=s.writes;
    const result=openRunArchive(s);assert.equal(result.ok,false);assert.equal(result.reason,'corrupt');assert.equal(result.raw,raw);
    assert.equal(prepareLegacyArchiveRollback(s).ok,false);assert.equal(s.raw,raw);assert.equal(s.writes,writes);
  }
});
test('pruned history keeps truthful lifetime lower bounds and pending excluded',()=>{
  const s=storage(),a=open(s);
  for(let i=0;i<ARCHIVE_LIMIT+1;i++)assert.equal(a.recordRun(a.beginRun().id,report(10,'victory',120+i)),'ok');
  const id=a.beginRun().id;assert.equal(a.stageRun(id,report(20,'victory',100)),'ok');
  const b=open(s);assert.equal(b.snapshot.entries.length,ARCHIVE_LIMIT);assert.equal(b.snapshot.totalRuns,ARCHIVE_LIMIT+1);
  assert.equal(b.snapshot.bestVictorySeconds,120);assert.equal(b.snapshot.totalKills,10*(ARCHIVE_LIMIT+1));
  assert.equal(b.commitStaged(),'ok');assert.equal(b.snapshot.bestVictorySeconds,100);
  assert.equal(b.snapshot.totalKills,10*(ARCHIVE_LIMIT+1)+20);
});
