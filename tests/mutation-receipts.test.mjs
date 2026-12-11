import test from 'node:test';
import assert from 'node:assert/strict';
import {MutationReceiptJournal,MUTATION_RANK_IDS,MUTATION_RECEIPT_LIMIT,snapshotMutationRanks} from '../src/core/mutation-receipts.ts';
const state=(r={})=>snapshotMutationRanks({...Object.fromEntries(MUTATION_RANK_IDS.map(k=>[k,0])),spit:1,...r});
test('receipt captures exact changed ranks, same-time order and independent readers',()=>{
 const j=new MutationReceiptJournal(),a=state(),b=state({chitinBlades:1}),c=state({chitinBlades:2});
 j.record(5,8,2,'chitinBlades',a,b);j.record(5,9,3,'chitinBlades',b,c);
 const w=j.read();assert.deepEqual(w.receipts.map(x=>[x.id,x.at,x.offerId,x.level,x.choice,x.changes]),[[1,5,8,2,'chitinBlades',[{id:'chitinBlades',from:0,to:1}]],[2,5,9,3,'chitinBlades',[{id:'chitinBlades',from:1,to:2}]]]);
 assert.deepEqual(j.read(1).receipts,[w.receipts[1]]);assert.deepEqual(j.read(),w);
 assert.ok(Object.isFrozen(w)&&Object.isFrozen(w.receipts)&&Object.isFrozen(w.receipts[0])&&Object.isFrozen(w.receipts[0].changes[0]));
});
test('fusion records consumed sources and result atomically; recover and no-op do not emit',()=>{
 const j=new MutationReceiptJournal(),a=state({spit:3,wiring:3}),b=state({spit:0,wiring:0,neural:1});
 j.record(9,1,2,'fusion',a,b,'neural-venom');j.record(9,2,3,'recover',b,b);j.record(9,3,4,'spit',b,b);
 const w=j.read();assert.equal(w.latestId,1);assert.equal(w.receipts[0].recipe,'neural-venom');
 assert.deepEqual(w.receipts[0].changes,[{id:'spit',from:3,to:0},{id:'wiring',from:3,to:0},{id:'neural',from:0,to:1}]);
});
test('bounded cursor gap requires resync, never replay truncated history',()=>{
 const j=new MutationReceiptJournal(),a=state(),b=state({bioelectricHorn:1});
 for(let i=0;i<MUTATION_RECEIPT_LIMIT+2;i++)j.record(i,i+1,i+2,'bioelectricHorn',a,b);
 for(const cursor of [0,1,-1,NaN,Infinity,999])assert.deepEqual(j.read(cursor),{latestId:34,gap:true,receipts:[]});
 assert.equal(j.read(2).receipts.length,32);assert.equal(j.read(2).receipts[0].id,3);
 assert.deepEqual(j.read(34),{latestId:34,gap:false,receipts:[]});
 assert.deepEqual(new MutationReceiptJournal().read(34),{latestId:0,gap:true,receipts:[]});
});
test('specialization is attached to accepted rank delta without affecting snapshot',()=>{
 const j=new MutationReceiptJournal(),a=state({bone:2}),b=state({bone:3});
 j.record(10,3,4,'bone',a,b,undefined,'dense-spikes');assert.equal(j.read().receipts[0].specialization,'dense-spikes');
 assert.equal(a.bone,2);assert.equal(b.bone,3);assert.ok(Object.isFrozen(a));
});
