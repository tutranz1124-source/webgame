import test from 'node:test';
import assert from 'node:assert/strict';
import {SERRATED_RULES,serratedDamage,newBleedExposure,advanceBleedExposure,validSerratedRank} from '../src/core/serrated-tissue.ts';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {makeRunReport} from '../src/core/run-report.ts';
import {openRunArchive} from '../src/core/run-archive.ts';
const sim=(enabled=true,evolution=true)=>new VisualCombat(true,new GoldWallet(),true,false,{serratedTissue:enabled},true,evolution);
const actor=(id,hp=100)=>({id,x:650,y:600,hp});
test('Serrated rank rules and immutable three-tick schedule',()=>{assert.deepEqual([0,1,2,3,4,-1,1.5,NaN].map(serratedDamage),[0,2,3,4,0,0,0,0]);assert.equal(validSerratedRank('1'),false);const a=newBleedExposure(1,2,10,3),b=advanceBleedExposure(a),c=advanceBleedExposure(b);assert.ok(Object.isFrozen(a)&&Object.isFrozen(b));assert.deepEqual([a.nextTick,b.nextTick,c.nextTick].map(t=>Math.round(t*100)/100),[10.1,10.6,11.1]);assert.equal(SERRATED_RULES.firstDelay,.1);assert.equal(SERRATED_RULES.interval,.5);assert.equal(advanceBleedExposure(c),null);assert.equal(SERRATED_RULES.cap,12);});
test('Serrated requires installed melee, XP and no additional slot',()=>{const p=sim().progression;assert.ok(!p.eligibleChoices().some(q=>q.id==='serratedTissue'));p.slappy=1;p.bubble=1;p.wiring=1;assert.equal(p.activeSlots,4);assert.ok(p.eligibleChoices().some(q=>q.id==='serratedTissue'));assert.ok(!p.shopQuotes().some(q=>q.id==='serratedTissue'));p.level=3;p.addXp(p.threshold);const o=p.offer;assert.ok(o.choices.some(q=>q.id==='serratedTissue'));assert.ok(p.accept(o.id,'serratedTissue'));assert.equal(p.serratedTissue,1);assert.equal(p.activeSlots,4);p.serratedTissue=3;assert.ok(!p.eligibleChoices().some(q=>q.id==='serratedTissue'));assert.equal(sim(true,false).progression.serratedTissueEnabled,false);});
test('Only surviving melee HP hits attach; no stacking, refresh, ranged or recursive proc',()=>{const s=sim(),e=actor(100),r=actor(101),k=actor(102,1);s.progression.serratedTissue=2;s.enemies.push(e,r,k);s.hit(e,5,s.position,'slap');s.hit(r,5,s.position,'electric');s.hit(k,5,s.position,'slap');const first=s.bleedExposureSnapshots[0];assert.equal(first.targetId,e.id);assert.equal(s.bleedExposureSnapshots.length,1);s.progression.serratedTissue=3;s.hit(e,5,s.position,'slap');assert.deepEqual(s.bleedExposureSnapshots[0],first);s.elapsed=.099;s.updateBleeds();assert.equal(e.hp,90);for(const t of [.1,.6,1.1]){s.elapsed=t;s.updateBleeds();}assert.equal(e.hp,81);assert.deepEqual(s.serratedTissueStats,{exposures:1,ticks:3,hits:3});assert.equal(s.bleedExposureSnapshots.length,0);assert.deepEqual(s.drainBleedCues().map(c=>c.hpDamage),[3,3,3]);assert.deepEqual(s.drainBleedCues(),[]);});
test('Cap, dead-target cleanup, disabled gate and terminal snapshot',()=>{const s=sim();s.progression.serratedTissue=1;s.enemies.push(...Array.from({length:14},(_,i)=>actor(100+i)));for(const e of s.enemies)s.hit(e,1,s.position,'slap');assert.equal(s.bleedExposureSnapshots.length,12);s.enemies[0].hp=0;s.hit(s.enemies[12],1,s.position,'slap');assert.equal(s.bleedExposureSnapshots.length,12);assert.equal(s.serratedTissueStats.exposures,13);s.abandonRun();assert.equal(s.bleedExposureSnapshots.length,0);const off=sim(false),e=actor(100);off.progression.serratedTissue=1;off.enemies.push(e);off.hit(e,1,off.position,'slap');assert.equal(off.bleedExposureSnapshots.length,0);});
test('Optional rank and discovery survive archive reopen, default report omits rank',()=>{const s=sim();s.progression.serratedTissue=2;s.abandonRun();const report=makeRunReport(s.runResult,'standard',false,s.progression,s.hp,{}, {normal:0,special:0,elite:0,boss:0},0);const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};const a=openRunArchive(storage).session,id=a.beginRun().id;assert.equal(a.recordRun(id,report),'ok');const saved=openRunArchive(storage).session.snapshot.entries[0];assert.equal(saved.build.serratedTissue,2);assert.ok(saved.discoveries.includes('serratedTissue'));const off=sim(false);off.abandonRun();assert.equal(makeRunReport(off.runResult,'standard',false,off.progression,off.hp,{}, {normal:0,special:0,elite:0,boss:0},0).build.serratedTissue,undefined);});

test('Bleed diagnostics distinguish death before tick, removal, completion and lethal tick',()=>{
 const s=sim(),a=actor(100),b=actor(101),c=actor(102,4),d=actor(103);s.progression.serratedTissue=2;s.enemies.push(a,b,c,d);
 for(const e of s.enemies)s.hit(e,1,s.position,'slap');
 s.hit(a,200,s.position,'spit');s.enemies=s.enemies.filter(e=>e!==b);
 s.elapsed=.1;s.updateBleeds();assert.equal(c.hp,0);
 s.elapsed=.6;s.updateBleeds();s.elapsed=1.1;s.updateBleeds();
 assert.deepEqual(s.serratedTissueDiagnostics,{damage:12,kills:1,completed:2,killedBeforeTick:1,killedAfterTick:0,removed:1,interrupted:0,active:0});
 assert.equal(s.serratedTissueStats.exposures,4);s.drainBleedCues();assert.equal(s.serratedTissueDiagnostics.damage,12);
});
test('Bleed diagnostic lifecycle counts interrupted and externally killed after first tick exactly once',()=>{
 const s=sim(),a=actor(100),b=actor(101);s.progression.serratedTissue=1;s.enemies.push(a,b);s.hit(a,1,s.position,'slap');s.hit(b,1,s.position,'slap');s.elapsed=.5;s.updateBleeds();s.hit(a,200,s.position,'spit');s.elapsed=.6;s.updateBleeds();s.updateBleeds();assert.equal(s.serratedTissueDiagnostics.killedAfterTick,1);assert.equal(s.serratedTissueDiagnostics.active,1);s.abandonRun();const d=s.serratedTissueDiagnostics;assert.equal(d.interrupted,1);assert.equal(d.active,0);assert.equal(d.completed+d.killedBeforeTick+d.killedAfterTick+d.removed+d.interrupted+d.active,s.serratedTissueStats.exposures);
});
test('Matched short-lived targets expose delayed-bleed tradeoff without changing attack damage',()=>{
 const run=(lifetime,enabled)=>{const s=sim(enabled),e=actor(100,20);s.progression.serratedTissue=1;s.enemies.push(e);s.hit(e,12,s.position,'slap');s.elapsed=lifetime;s.updateBleeds();const hpBeforeFollowup=e.hp;s.hit(e,20,s.position,'spit');s.updateBleeds();return {hpBeforeFollowup,stats:s.serratedTissueDiagnostics};};
 const early=run(.099,true),short=run(.25,true),late=run(.5,true),control=run(.25,false);
 assert.equal(early.hpBeforeFollowup,8);assert.equal(early.stats.killedBeforeTick,1);
 assert.equal(short.hpBeforeFollowup,6);assert.equal(short.stats.damage,2);
 assert.equal(late.hpBeforeFollowup,6);assert.equal(late.stats.damage,2);assert.equal(control.hpBeforeFollowup,8);
});

test('Earlier initial bleed preserves rank budget and does not apply on the attachment frame',()=>{
 for(const rank of [1,2,3]){const s=sim(),e=actor(100);s.progression.serratedTissue=rank;s.enemies.push(e);s.hit(e,1,s.position,'slap');s.updateBleeds();assert.equal(e.hp,99);assert.equal(s.drainBleedCues().length,0);
 for(const t of [.099,.1,.599,.6,1.099,1.1,1.6]){s.elapsed=t;s.updateBleeds();}
 assert.equal(e.hp,99-3*serratedDamage(rank));assert.equal(s.serratedTissueStats.ticks,3);assert.equal(s.serratedTissueDiagnostics.damage,3*serratedDamage(rank));assert.equal(s.bleedExposureSnapshots.length,0);}
});
