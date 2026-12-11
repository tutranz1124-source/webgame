import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {difficultyRules,difficultyPressureAt,HARD_RAMP,isDifficultyId} from '../src/core/difficulty.ts';
import {BOSS_RULES} from '../src/core/boss-director.ts';
import {openRunArchive,prepareLegacyArchiveRollback,ARCHIVE_KEY,ARCHIVE_LIMIT} from '../src/core/run-archive.ts';
import {recordKey,RECORD_KEYS} from '../src/core/record-ledger.ts';
const start=(options={})=>{const s=new VisualCombat(true,new GoldWallet(),true,false,options,true,true);s.setPause('start',false);return s;};
test('standard is exact legacy; hard is strictly intermediate and malformed options fail closed',()=>{
 const a=start(),b=start({difficulty:'standard',seed:0});
 for(let i=0;i<1200;i++){a.advance(1/60,{x:0,y:0});b.advance(1/60,{x:0,y:0});}
 assert.deepEqual(a.enemies,b.enemies);assert.deepEqual(a.runStats,b.runStats);assert.deepEqual(a.pickups,b.pickups);
 const st=difficultyRules('standard'),h=difficultyRules('hard'),c=difficultyRules('chaos');
 for(const k of ['enemyHp','bossHp','threat'])assert.ok(st[k]<h[k]&&h[k]<c[k]);
 assert.ok(st.spawnInterval>h.spawnInterval&&h.spawnInterval>c.spawnInterval);
 assert.equal(isDifficultyId('toString'),false);
 assert.throws(()=>start({difficulty:'unknown'}),RangeError);
 assert.throws(()=>start({seed:-1}),RangeError);
});
test('seeded spawn, HP and cadence are authoritative, repeatable and preserve warnings',()=>{
 const out=(difficulty,seed,at=310)=>{const s=start({difficulty,seed});s.elapsed=at;s.spawnTimer=0;s.advance(1/60,{x:0,y:0});const e=s.enemies[0];return {x:e.x,y:e.y,hp:e.hp,emergesAt:e.emergesAt,interval:s.spawnTimer};};
 const a=out('standard',0),h=out('hard',0),c=out('chaos',0);
 // The mature band can spawn a special enemy first; compare the matched role.
 assert.equal(h.hp,a.hp*1.25);assert.equal(c.hp,a.hp*1.5);
 const opening=out('standard',0,0);assert.equal(opening.hp,20);assert.deepEqual(out('hard',0,0),opening);assert.equal(out('chaos',0,0).hp,30);
 assert.ok(a.interval>h.interval&&h.interval>c.interval);
 assert.equal(a.emergesAt,h.emergesAt);assert.equal(h.emergesAt,c.emergesAt);
 assert.deepEqual(out('hard',17),out('hard',17));
 assert.notDeepEqual([out('hard',17).x,out('hard',17).y],[h.x,h.y]);
});
test('scaled boss tiers use original health fractions; report and archive preserve selected difficulty and seed',()=>{
 const s=start({difficulty:'hard',seed:17,advancedBoss:true,cosmeticOnlyGold:true});
 s.elapsed=BOSS_RULES.appearAt;s.spawn();
 const boss=s.enemies.find(e=>e.boss);assert.ok(boss);
 assert.equal(boss.hp,BOSS_RULES.hp*1.4);assert.equal(s.bossEncounter.maxHp,boss.hp);
 assert.equal(s.bossEncounter.tier,1);boss.hp=s.bossEncounter.maxHp*.69;assert.equal(s.bossEncounter.tier,2);
 boss.hp=s.bossEncounter.maxHp*.34;assert.equal(s.bossEncounter.tier,3);
 s.abandonRun();assert.equal(s.runReport.difficulty,'hard');assert.equal(s.runReport.rules.seed,17);
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const archive=openRunArchive(storage).session,id=archive.beginRun().id;
 assert.equal(archive.recordRun(id,s.runReport),'ok');const saved=openRunArchive(storage).session.snapshot.entries[0];
 assert.equal(saved.difficulty,'hard');assert.equal(saved.seed,17);assert.equal(saved.goldSpent,0);
 const reopened=openRunArchive(storage);assert.equal(reopened.ok,true);
 assert.deepEqual(reopened.session.snapshot.recordLedger.buckets[recordKey('laboratory','hard','classic')],{runs:1,wins:0,mostKills:0,bestVictorySeconds:null});
});
test('difficulty never creates spawn backlog or breaches the existing actor cap',()=>{
 for(const difficulty of ['standard','hard','chaos']){
  const s=start({difficulty,seed:2027,encounterWaves:true,cosmeticOnlyGold:true});
  s.progression.spit=0;s.hp=100000;
  for(let i=0;i<3600;i++){s.advance(1/60,{x:0,y:0});assert.ok(s.enemies.length<=36);}
  assert.equal(s.gold,0);assert.equal(s.kills,0);assert.equal(s.progression.level,1);
 }
});
test('pressure snapshot describes effective cadence and threat; relief window remains unchanged',()=>{
 const a=start({encounterWaves:true}),b=start({encounterWaves:true,difficulty:'hard'});
 a.elapsed=310;b.elapsed=310;
 assert.equal(b.encounterWave.interval,a.encounterWave.interval*.82);
 assert.equal(b.encounterWave.threat,Math.floor(a.encounterWave.threat*1.15));
 a.elapsed=350;b.elapsed=350;assert.deepEqual(a.encounterWave,b.encounterWave);
});
test('Hard records survive archive pruning and rollback refuses incompatible history without touching bytes',()=>{
 const data=new Map();let writes=0;const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{writes++;data.set(k,v);}};
 const archive=openRunArchive(storage).session;
 const record=difficulty=>{const s=start({difficulty,cosmeticOnlyGold:true});s.abandonRun();assert.equal(archive.recordRun(archive.beginRun().id,s.runReport),'ok');};
 record('hard');const original=storage.getItem(ARCHIVE_KEY),before=writes;
 assert.deepEqual(prepareLegacyArchiveRollback(storage),{ok:false,reason:'unsupported-difficulty'});
 assert.equal(storage.getItem(ARCHIVE_KEY),original);assert.equal(writes,before);
 for(let i=0;i<ARCHIVE_LIMIT;i++)record('standard');
 const opened=openRunArchive(storage);assert.equal(opened.ok,true);
 assert.equal(opened.session.snapshot.entries.length,ARCHIVE_LIMIT);
 assert.ok(opened.session.snapshot.entries.every(e=>e.difficulty==='standard'));
 assert.equal(opened.session.snapshot.recordLedger.buckets[recordKey('laboratory','hard','classic')].runs,1);
 assert.equal(opened.session.snapshot.recordLedger.buckets[recordKey('laboratory','standard','classic')].runs,ARCHIVE_LIMIT);
 assert.equal(opened.session.snapshot.recordLedger.complete,true);
 const latest=storage.getItem(ARCHIVE_KEY),count=writes;
 assert.deepEqual(prepareLegacyArchiveRollback(storage),{ok:false,reason:'unsupported-difficulty'});
 assert.equal(storage.getItem(ARCHIVE_KEY),latest);assert.equal(writes,count);
 assert.equal(RECORD_KEYS.length,24);assert.equal(new Set(RECORD_KEYS).size,24);
});

test('Hard opening preserves Standard pressure; pacing ramps separately from spawn HP',()=>{
 const h=t=>difficultyPressureAt('hard',t),s=difficultyRules('standard'),c=difficultyRules('chaos');
 assert.deepEqual(h(0),{enemyHp:1,spawnInterval:1,threat:1});
 assert.deepEqual(h(HARD_RAMP.pressureStart),h(0));
 assert.equal(h(120).enemyHp,1);assert.ok(Math.abs(h(120).spawnInterval-.91)<1e-9);assert.ok(Math.abs(h(120).threat-1.075)<1e-9);
 assert.equal(h(180).enemyHp,1);assert.equal(h(180).spawnInterval,.82);
 assert.equal(h(240).enemyHp,1.125);assert.equal(h(300).enemyHp,1.25);assert.equal(h(1000).enemyHp,1.25);
 assert.equal(difficultyPressureAt('standard',300),s);assert.equal(difficultyPressureAt('chaos',0),c);
});
test('Hard and Standard run identically for the first minute with matched seed and live XP',()=>{
 for(const starterWeapon of ['spit','pistonFist','returningSpine']){
  const options={seed:17,starterWeapon,pistonFist:true,returningSpine:true,encounterWaves:true,pauseOnLevelUp:false,cosmeticOnlyGold:true};
  const a=start({...options,difficulty:'standard'}),b=start({...options,difficulty:'hard'});
  for(let i=0;i<3600;i++){
   a.advance(1/60,{x:0,y:0});b.advance(1/60,{x:0,y:0});
   assert.equal(a.elapsed,b.elapsed);assert.equal(a.hp,b.hp);
   assert.equal(a.runStats.kills,b.runStats.kills);
  }
  assert.deepEqual(a.enemies,b.enemies);assert.deepEqual(a.pickups,b.pickups);assert.deepEqual(a.combatContributions,b.combatContributions);
  assert.deepEqual(a.progression.offer,b.progression.offer);
 }
});
test('Hard spawn HP is sampled per new actor; no rescale of previously spawned enemies',()=>{
 const s=start({difficulty:'hard'});s.elapsed=60;s.spawn();
 const original=s.enemies[0];assert.equal(original.hp,20);
 s.elapsed=240;s.spawn();assert.equal(s.enemies.length,2);assert.equal(s.enemies[1].hp,22.5);assert.equal(original.hp,20);
});
