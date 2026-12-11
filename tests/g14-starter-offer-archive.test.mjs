import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {STARTER_OFFER_EXPERIMENT} from '../src/core/run-report.ts';
import {ARCHIVE_KEY,openRunArchive,summarizeRun} from '../src/core/run-archive.ts';

const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const report=(starterOffer)=>{
 const sim=new VisualCombat(true,new GoldWallet(0),true,false,{starterOffer,cosmeticOnlyGold:true,pauseOnLevelUp:false},true,true,true);
 sim.setPause('start',false);sim.abandonRun();
 assert.ok(sim.runReport);return sim.runReport;
};
test('experimental terminal reports are identified before the first offer and cannot enter durable archive',()=>{
 const r=report(true);assert.equal(r.experiment,STARTER_OFFER_EXPERIMENT);assert.ok(Object.isFrozen(r));
 const s=storage(),a=openRunArchive(s).session,id=a.beginRun().id,raw=s.getItem(ARCHIVE_KEY);
 assert.equal(summarizeRun(id,r),null);
 assert.equal(a.stageRun(id,r),'invalid');assert.equal(a.recordRun(id,r),'invalid');
 assert.equal(s.getItem(ARCHIVE_KEY),raw);assert.equal(a.snapshot.totalRuns,0);assert.equal(a.snapshot.pending,null);
 assert.equal(a.snapshot.victories,0);assert.deepEqual(a.snapshot.achievements,[]);
 assert.deepEqual(a.readUnlockEvidence(false).evidence.discoveries,[]);
 assert.equal(a.discardInterruptedRun(),'ok');
});
test('ordinary reports preserve old shape and durable archive path; unknown markers rejected',()=>{
 const r=report(false),legacy=report(undefined);assert.ok(!Object.hasOwn(r,'experiment'));assert.deepEqual(r,legacy);
 const s=storage(),a=openRunArchive(s).session,id=a.beginRun().id;
 for(const experiment of ['unknown',null,false])assert.equal(a.recordRun(id,{...r,experiment}),'invalid');
 assert.equal(a.stageRun(id,r),'ok');assert.equal(a.commitStaged(),'ok');
 const b=openRunArchive(s).session;assert.equal(b.snapshot.totalRuns,1);assert.equal(b.snapshot.entries[0].id,id);assert.ok(!Object.hasOwn(b.snapshot.entries[0],'experiment'));
});
