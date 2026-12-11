import test from 'node:test';
import assert from 'node:assert/strict';
import {createRunJournal,JOURNAL_KEY} from '../experiments/three-lab/engine/run-journal.mjs';
import {LEGACY_JOURNAL_KEY,readLegacyJournalEvidence,mergeUnlockEvidence} from '../src/core/legacy-unlock-evidence.mjs';
import {legacySkinEntitlements} from '../src/core/cosmetic-catalog.mjs';
const row=(kills=1,outcome='defeat')=>({outcome,elapsed:10.2,kills,level:2,goldCollected:2,goldSpent:0});
function fixture(){let raw=null,blocked=false,writes=0;const storage={getItem(k){assert.equal(k,JOURNAL_KEY);return raw},setItem(k,v){assert.equal(k,JOURNAL_KEY);if(blocked)throw Error('quota');raw=v;writes++}};
 return {storage,get raw(){return raw},get writes(){return writes},block(v){blocked=v}};}
test('actual legacy writer retains qualifying unlocks beyond pruning; abandoned kills excluded',()=>{
 const f=fixture(),j=createRunJournal({storage:f.storage,owns:()=>true});
 j.record(row(100,'victory'),[{recipe:'shock-bubbles'}]);j.record(row(999,'abandoned'));
 for(let i=0;i<35;i++)j.record(row());
 const r=readLegacyJournalEvidence(f.raw);assert.equal(LEGACY_JOURNAL_KEY,JOURNAL_KEY);assert.equal(r.status,'ok');
 assert.equal(r.evidence.bestKills,100);assert.equal(r.evidence.victories,1);
 assert.deepEqual(legacySkinEntitlements(r.evidence),['conductive','survivor','predator']);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.evidence)&&Object.isFrozen(r.evidence.discoveries));
});
test('actual failed-write journal, session-only and practice cannot grant durable evidence',()=>{
 const f=fixture(),j=createRunJournal({storage:f.storage,owns:()=>true});j.record(row(1));const before=f.raw,writes=f.writes;
 f.block(true);j.record(row(200,'victory'),[{recipe:'shock-bubbles'}]);assert.equal(j.status,'unavailable');assert.ok(j.cosmetics().includes('predator'));
 assert.equal(f.raw,before);assert.equal(f.writes,writes);assert.deepEqual(legacySkinEntitlements(readLegacyJournalEvidence(f.raw).evidence),[]);
 const p=createRunJournal({storage:f.storage,owns:()=>true,practice:true});p.record(row(200,'victory'));assert.equal(f.raw,before);
 const s=createRunJournal();s.record(row(200,'victory'));assert.deepEqual(readLegacyJournalEvidence(null),{status:'missing',evidence:null});
});
test('older retained-row-only journal derives non-abandoned best without inventing records',()=>{
 const r=readLegacyJournalEvidence(JSON.stringify({version:1,entries:[row(60),row(60),row(999,'abandoned')]}));
 assert.equal(r.status,'ok');assert.equal(r.evidence.bestKills,60);assert.deepEqual(legacySkinEntitlements(r.evidence),[]);
});
test('invalid raw, versions, counters, histories and discovery values fail closed',()=>{
 const data={version:1,entries:[row(2)],records:{totalRuns:1,victories:0,bestKills:2,bestTime:10.2}};
 for(const raw of ['{','null','x'.repeat(64001),JSON.stringify({...data,version:2}),JSON.stringify({...data,discoveries:['unknown']}),JSON.stringify({...data,entries:[row(-1)]}),
  ...[{bestKills:100},{bestKills:1},{victories:1},{totalRuns:0},{bestTime:11},{bestTime:0}].map(p=>JSON.stringify({...data,records:{...data.records,...p}})),
  JSON.stringify({version:1,entries:[],discoveries:['shock-bubbles']})])assert.deepEqual(readLegacyJournalEvidence(raw),{status:'invalid',evidence:null});
});
test('merge overlapping durable histories by max and union, never cumulative sums',()=>{
 const a={durable:true,practice:false,victories:2,bestKills:60,discoveries:['shock-bubbles']},b={durable:true,practice:false,victories:3,bestKills:70,discoveries:['shock-bubbles','chitinBlades']};
 const m=mergeUnlockEvidence(a,b);assert.deepEqual(m,{durable:true,practice:false,victories:3,bestKills:70,discoveries:['chitinBlades','shock-bubbles']});
 assert.deepEqual(legacySkinEntitlements(m),['conductive','survivor']);assert.deepEqual(mergeUnlockEvidence(a,null),a);assert.equal(mergeUnlockEvidence(null,null),null);
 assert.equal(mergeUnlockEvidence(a,{...b,practice:true}),null);assert.equal(mergeUnlockEvidence({...a,durable:false},b),null);
 assert.equal(mergeUnlockEvidence(a,undefined),null);b.discoveries.push('new');assert.equal(m.discoveries.includes('new'),false);
});
