import test from 'node:test';
import assert from 'node:assert/strict';
import {openRunArchive,ARCHIVE_KEY,ARCHIVE_LIMIT} from '../src/core/run-archive.ts';
import {resolveRunRules} from '../src/core/challenges.ts';
const report=(kills=10,outcome='defeat',fusion=false)=>({
 result:{outcome,elapsed:120,kills,goldCollected:0,goldSpent:0,level:2},difficulty:'standard',rules:resolveRunRules(),
 build:{spit:2,slappy:0,bubble:0,wiring:0,shock:fusion?1:0,slobber:0,acid:0,attack:0,speed:0,health:0,unstableId:null,fusionHistory:fusion?[{recipe:'shock-bubbles',inputs:[{id:'bubble',rank:3},{id:'wiring',rank:3}]}]:[]},
 damageTaken:5,killsByType:{normal:kills,special:0,elite:0,boss:0}
});
function store(){let raw=null,reads=0,writes=0,fail=false,readFail=false,hook=null;
 return {get raw(){return raw},set raw(v){raw=v},get reads(){return reads},get writes(){return writes},fail(v){fail=v},readFail(v){readFail=v},hook(v){hook=v},
 getItem(k){assert.equal(k,ARCHIVE_KEY);reads++;if(readFail)throw Error('read');return raw},
 setItem(k,v){assert.equal(k,ARCHIVE_KEY);if(hook)hook();if(fail)throw Error('quota');raw=v;writes++}};}
const open=s=>{const r=openRunArchive(s);assert.equal(r.ok,true);return r.session;};
const complete=(a,r)=>assert.equal(a.recordRun(a.beginRun().id,r),'ok');
test('cumulative and abandoned kills do not qualify for single-run legacy Predator evidence',()=>{
 const s=store(),a=open(s);complete(a,report(60));complete(a,report(60));complete(a,report(500,'abandoned',true));
 const e=a.readUnlockEvidence(false).evidence;
 assert.equal(a.snapshot.totalKills,620);assert.ok(a.snapshot.achievements.includes('hundred-kills'));
 assert.equal(e.bestKills,60);assert.equal(e.victories,0);assert.ok(e.discoveries.includes('shock-bubbles'));
 complete(a,report(100,'victory'));const next=a.readUnlockEvidence(false).evidence;
 assert.equal(next.bestKills,100);assert.equal(next.victories,1);assert.equal(e.bestKills,60);
 assert.ok(Object.isFrozen(next)&&Object.isFrozen(next.discoveries));
});
test('staging and failed completion do not grant new durable unlock evidence',()=>{
 const s=store(),a=open(s),id=a.beginRun().id;assert.equal(a.stageRun(id,report(100,'victory',true)),'ok');
 const before=a.readUnlockEvidence(false).evidence;assert.equal(before.bestKills,0);assert.equal(before.victories,0);assert.deepEqual(before.discoveries,[]);
 s.fail(true);assert.equal(a.commitStaged(),'write-failed');assert.deepEqual(a.readUnlockEvidence(false).evidence,before);
 s.fail(false);assert.equal(a.commitStaged(),'ok');assert.equal(a.commitStaged(),'duplicate-or-stale');
 const e=open(s).readUnlockEvidence(false).evidence;assert.equal(e.bestKills,100);assert.equal(e.victories,1);assert.ok(e.discoveries.includes('shock-bubbles'));
});
test('practice denied before storage access, stale and failed reads cannot issue evidence',()=>{
 const s=store(),a=open(s);complete(a,report(100));const reads=s.reads,writes=s.writes;
 assert.deepEqual(a.readUnlockEvidence(true),{status:'practice',evidence:null});
 assert.deepEqual(a.readUnlockEvidence(undefined),{status:'practice',evidence:null});assert.equal(s.reads,reads);
 s.readFail(true);assert.deepEqual(a.readUnlockEvidence(false),{status:'write-failed',evidence:null});
 s.readFail(false);assert.equal(a.readUnlockEvidence(false).status,'ok');assert.equal(s.writes,writes);
 const b=open(s);complete(b,report(10));assert.deepEqual(a.readUnlockEvidence(false),{status:'conflict',evidence:null});
 assert.deepEqual(a.readUnlockEvidence(false),{status:'conflict',evidence:null});
});
test('old pruned archive derives conservative best and new qualifying record survives pruning',()=>{
 const s=store(),a=open(s);complete(a,report(150));
 for(let i=0;i<ARCHIVE_LIMIT;i++)complete(a,report(2));
 assert.equal(open(s).readUnlockEvidence(false).evidence.bestKills,150);
 const old=JSON.parse(s.raw);delete old.bestNonAbandonedKills;s.raw=JSON.stringify(old);
 const b=open(s),writes=s.writes;assert.equal(b.readUnlockEvidence(false).evidence.bestKills,2);assert.equal(s.writes,writes);
 complete(b,report(101));assert.equal(open(s).readUnlockEvidence(false).evidence.bestKills,101);
});
test('contradictory best record rejected with original raw preserved and reentrant reads denied',()=>{
 const s=store(),a=open(s);complete(a,report(100));
 const original=s.raw;
 for(const best of [99,101,-1,1.5,null]){s.raw=JSON.stringify({...JSON.parse(original),bestNonAbandonedKills:best});const r=openRunArchive(s);assert.equal(r.ok,false);assert.equal(r.raw,s.raw);}
 s.raw=original;const b=open(s);s.hook(()=>assert.deepEqual(b.readUnlockEvidence(false),{status:'invalid',evidence:null}));
 complete(b,report(101));s.hook(null);assert.equal(b.readUnlockEvidence(false).evidence.bestKills,101);
});
