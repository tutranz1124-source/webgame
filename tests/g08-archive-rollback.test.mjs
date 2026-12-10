import test from 'node:test';
import assert from 'node:assert/strict';
import {openRunArchive,prepareLegacyArchiveRollback,LEGACY_DISCOVERY_IDS,ARCHIVE_KEY} from '../src/core/run-archive.ts';
import {openRunArchive as openLegacyArchive,DISCOVERY_IDS as OLD_DISCOVERY_IDS} from './fixtures/legacy-run-archive-eecb1bd.ts';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {makeRunReport} from '../src/core/run-report.ts';
const storage=()=>{const data=new Map();let writes=0;return {getItem:k=>data.get(k)??null,setItem:(k,v)=>{writes++;data.set(k,v);},get writes(){return writes;}};};
const report=(expanded=true)=>{const s=new VisualCombat(true,new GoldWallet(),true,false,{acidTrail:expanded,serratedTissue:expanded,adaptiveMembrane:expanded},true,true);if(expanded)Object.assign(s.progression,{acidTrail:2,serratedTissue:1,adaptiveMembrane:3});s.abandonRun();return makeRunReport(s.runResult,'standard',false,s.progression,s.hp,{}, {normal:0,special:0,elite:0,boss:0},0);};
test('Legacy projection is read-only and keeps full original bytes, totals and records',()=>{
 const st=storage(),a=openRunArchive(st).session;
 for(const expanded of [false,true]){const id=a.beginRun().id;assert.equal(a.recordRun(id,report(expanded)),'ok');}
 const original=st.getItem(ARCHIVE_KEY),writes=st.writes,r=prepareLegacyArchiveRollback(st);
 assert.equal(r.ok,true);assert.equal(st.writes,writes);assert.equal(st.getItem(ARCHIVE_KEY),original);assert.equal(r.originalRaw,original);assert.equal(r.affectedEntries,1);assert.deepEqual(r.omittedDiscoveries,['acidTrail','serratedTissue','adaptiveMembrane']);
 const old=JSON.parse(r.legacyRaw),full=JSON.parse(original);assert.equal(old.totalRuns,full.totalRuns);assert.equal(old.revision,full.revision);assert.equal(old.nextId,full.nextId);assert.deepEqual(old.recordLedger,full.recordLedger);assert.deepEqual(old.achievements,full.achievements);assert.equal(old.entries.length,2);
 assert.ok(old.discoveries.every(id=>LEGACY_DISCOVERY_IDS.includes(id)));for(const e of old.entries){assert.ok(e.discoveries.every(id=>LEGACY_DISCOVERY_IDS.includes(id)));for(const id of ['acidTrail','serratedTissue','adaptiveMembrane'])assert.equal(Object.hasOwn(e.build,id),false);}
 assert.equal(full.entries[1].build.adaptiveMembrane,3);assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.omittedDiscoveries));
 const projectionStorage=storage();projectionStorage.setItem(ARCHIVE_KEY,r.legacyRaw);const reopened=openRunArchive(projectionStorage);assert.equal(reopened.ok,true);assert.equal(reopened.session.snapshot.totalRuns,2);
});
test('Unexpanded history has zero omissions and preserves all run counts',()=>{const st=storage(),a=openRunArchive(st).session;assert.equal(a.recordRun(a.beginRun().id,report(false)),'ok');const r=prepareLegacyArchiveRollback(st);assert.equal(r.ok,true);assert.equal(r.affectedEntries,0);assert.deepEqual(r.omittedDiscoveries,[]);assert.equal(JSON.parse(r.legacyRaw).totalRuns,1);});
test('Active and staged runs are not eligible; original storage never changes',()=>{const st=storage(),a=openRunArchive(st).session,id=a.beginRun().id;let writes=st.writes;assert.deepEqual(prepareLegacyArchiveRollback(st),{ok:false,reason:'active-run'});assert.equal(st.writes,writes);assert.equal(a.stageRun(id,report()),'ok');writes=st.writes;assert.deepEqual(prepareLegacyArchiveRollback(st),{ok:false,reason:'active-run'});assert.equal(st.writes,writes);assert.equal(a.commitStaged(),'ok');assert.equal(prepareLegacyArchiveRollback(st).ok,true);});
test('Missing, malformed, unsupported and inaccessible archives fail closed',()=>{const st=storage();assert.deepEqual(prepareLegacyArchiveRollback(st),{ok:false,reason:'missing'});for(const [raw,reason] of [['{','corrupt'],['{"version":2}','unsupported-version'],['{"version":1}','corrupt']]){st.setItem(ARCHIVE_KEY,raw);const writes=st.writes;assert.deepEqual(prepareLegacyArchiveRollback(st),{ok:false,reason});assert.equal(st.writes,writes);}assert.deepEqual(prepareLegacyArchiveRollback({getItem(){throw Error('denied');},setItem(){throw Error('unexpected write');}}),{ok:false,reason:'unavailable'});});

test('Pinned pre-expansion reader rejects original expanded archive and accepts its projection',()=>{
 assert.deepEqual(LEGACY_DISCOVERY_IDS,OLD_DISCOVERY_IDS);
 const st=storage(),a=openRunArchive(st).session;
 assert.equal(a.recordRun(a.beginRun().id,report(false)),'ok');
 assert.equal(a.recordRun(a.beginRun().id,report(true)),'ok');
 const original=st.getItem(ARCHIVE_KEY),writes=st.writes;
 const rejected=openLegacyArchive(st);assert.equal(rejected.ok,false);assert.equal(rejected.reason,'corrupt');assert.equal(rejected.raw,original);assert.equal(st.writes,writes);
 const exported=prepareLegacyArchiveRollback(st);assert.equal(exported.ok,true);
 const copy=storage();copy.setItem(ARCHIVE_KEY,exported.legacyRaw);
 const legacy=openLegacyArchive(copy);assert.equal(legacy.ok,true);
 assert.equal(legacy.session.snapshot.totalRuns,a.snapshot.totalRuns);assert.deepEqual(legacy.session.snapshot.recordLedger,a.snapshot.recordLedger);
 assert.deepEqual(legacy.session.snapshot.entries.map(e=>e.id),a.snapshot.entries.map(e=>e.id));
 assert.equal(st.getItem(ARCHIVE_KEY),original);
});
test('Pinned old reader can append a legacy run after downgrade without touching original backup',()=>{
 const st=storage(),a=openRunArchive(st).session;assert.equal(a.recordRun(a.beginRun().id,report(true)),'ok');
 const exportResult=prepareLegacyArchiveRollback(st);assert.equal(exportResult.ok,true);
 const copy=storage();copy.setItem(ARCHIVE_KEY,exportResult.legacyRaw);
 const old=openLegacyArchive(copy);assert.equal(old.ok,true);const next=old.session.beginRun();assert.equal(next.status,'ok');assert.equal(next.id,2);
 assert.equal(old.session.recordRun(next.id,report(false)),'ok');
 const upgraded=openRunArchive(copy);assert.equal(upgraded.ok,true);assert.equal(upgraded.session.snapshot.totalRuns,2);assert.equal(upgraded.session.snapshot.nextId,3);assert.equal(upgraded.session.snapshot.revision,a.snapshot.revision+2);
 assert.equal(st.getItem(ARCHIVE_KEY),exportResult.originalRaw);assert.equal(openRunArchive(st).session.snapshot.entries[0].build.adaptiveMembrane,3);
 // The projection is deliberately lossy, and does not merge the new run into the backup.
 assert.equal(upgraded.session.snapshot.entries[0].build.adaptiveMembrane,undefined);assert.equal(openRunArchive(st).session.snapshot.totalRuns,1);
});
