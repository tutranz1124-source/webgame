import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {newBoss,BOSS_RULES} from '../src/core/boss-director.ts';
import {newElite,newCharger} from '../src/core/encounters.ts';
import {summarizeRun,openRunArchive} from '../src/core/run-archive.ts';

const start=(wallet=new GoldWallet(),options={})=>{
  const s=new VisualCombat(true,wallet,false,false,options);
  s.setPause('start',false);return s;
};
const actor=(s,id,extra={})=>({id,x:s.position.x+140,y:s.position.y,hp:1,...extra});
const tick=s=>s.advance(1/60,{x:0,y:0});
test('terminal abandon report captures accepted HP damage, kills and immutable build',()=>{
  const s=start(new GoldWallet(20),{exploders:true,splitters:true,tactics:true,synergies:true,advancedBoss:true});
  assert.equal(s.runReport,null);
  s.hurtPlayer(7,s.position,'contact','contact');
  s.hurtPlayer(80,s.position,'hostile','shooter'); // rejected by invulnerability
  s.hurtTimer=0;s.hurtPlayer(9,s.position,'hostile','shooter');
  const e=actor(s,1);s.hit(e,999);s.hit(e,999);
  s.hit(actor(s,2,{charger:newCharger()}),2);
  s.hit(actor(s,3,{splitter:'child'}),2);
  s.hit(actor(s,4,{elite:newElite()}),2);
  s.drainImpacts();
  assert.equal(s.abandonRun(),true);
  const r=s.runReport;
  assert.equal(r.result,s.runResult);assert.equal(r.result.outcome,'abandoned');
  assert.equal(r.damageTaken,16);assert.equal(r.damageTaken,s.damageReport.total.hp);
  assert.deepEqual(r.damageByKind,{contact:7,hostile:9});
  assert.deepEqual(r.killsByType,{normal:1,special:2,elite:1,boss:0});
  assert.deepEqual(r.speciesKills,{normal:1,charger:1,elite:1,'splitter-child':1});
  assert.equal(r.result.kills,4);assert.equal(r.finalHp,84);assert.equal(r.result.walletBalance,20);
  assert.equal(r.difficulty,'standard');assert.equal(r.advancedBoss,true);
  assert.deepEqual(r.rules,{challenge:'classic',seed:0,stage:'laboratory',synergies:true,exploders:true,splitters:true,tactics:true,bossLanes:false});
  for(const x of [r,r.result,r.build,r.damageByKind,r.killsByType,r.rules,r.speciesKills])assert.equal(Object.isFrozen(x),true);
  s.progression.spit=3;s.hit(actor(s,5),2);s.hurtPlayer(5);
  assert.equal(s.runReport,r);assert.equal(r.build.spit,1);assert.equal(s.kills,4);assert.equal(s.hp,84);
  assert.equal(s.abandonRun(),false);assert.equal(s.settleVictory(),false);
});
test('defeat reports capped fatal HP damage and excludes overkill',()=>{
  const s=start();s.hp=3;s.hurtPlayer(999,s.position,'blast','boss');
  const r=s.runReport;assert.equal(r.result,s.runResult);assert.equal(r.result.outcome,'defeat');
  assert.equal(r.finalHp,0);assert.equal(r.damageTaken,3);assert.deepEqual(r.damageByKind,{blast:3});
  assert.equal(s.damageReport.total.hp,3);assert.equal(s.damageReport.total.overkill,996);
  assert.equal(s.abandonRun(),false);assert.equal(s.runReport,r);assert.equal(s.gold,0);
});
test('victory report exists only after successful settlement and counts actual boss',()=>{
  let allow=false;const s=start(new GoldWallet(0,()=>allow));
  const e=actor(s,100,{elite:newElite(),boss:newBoss()});
  s.enemies.push(e);s.shots.push({id:101,x:e.x,y:e.y,vx:0,vy:0,life:1,damage:2});
  tick(s);assert.equal(s.runPhase,'settlement');assert.equal(s.runReport,null);
  assert.equal(s.settleVictory(),false);assert.equal(s.runReport,null);
  allow=true;assert.equal(s.settleVictory(),true);const r=s.runReport;
  assert.equal(r.result,s.runResult);assert.equal(r.result.outcome,'victory');
  assert.equal(r.result.goldCollected,BOSS_RULES.gold);assert.equal(r.killsByType.boss,1);
  assert.deepEqual(r.speciesKills,{blunder:1});assert.equal(s.settleVictory(),false);assert.equal(s.runReport,r);
});
test('boss windup starts counted once and not inferred from presentation cues',()=>{
  const s=start(),e=actor(s,3,{x:s.position.x+10,hp:BOSS_RULES.hp,elite:newElite(),boss:newBoss()});
  s.enemies.push(e);s.updateElite(e,e.elite,1/60,[]);assert.equal(e.elite.phase,'windup');
  s.updateElite(e,e.elite,1/60,[]);s.abandonRun();assert.equal(s.runReport.bossAttackStarts,1);
});
test('unregistered legacy variant omits species receipt but retains kill count',()=>{
  const s=start();s.hit(actor(s,1,{variant:'toxic'}),2);s.hit(actor(s,2),2);s.abandonRun();
  assert.equal(s.runReport.result.kills,2);assert.equal(s.runReport.killsByType.normal,2);
  assert.equal(Object.hasOwn(s.runReport,'speciesKills'),false);
  assert.ok(summarizeRun(1,s.runReport));
});
test('live terminal report accepted by canonical archive without wallet mutation',()=>{
  const s=start(new GoldWallet(42));s.hit(actor(s,1),2);s.abandonRun();
  const values=new Map();const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  const opened=openRunArchive(storage);assert.equal(opened.ok,true);
  const a=opened.session,begun=a.beginRun();assert.equal(begun.status,'ok');
  assert.equal(a.stageRun(begun.id,s.runReport),'ok');assert.equal(a.commitStaged(),'ok');
  assert.equal(a.snapshot.entries.length,1);assert.equal(a.snapshot.entries[0].kills,1);
  assert.equal(a.snapshot.entries[0].seed,0);assert.equal(a.snapshot.entries[0].difficulty,'standard');
  assert.equal(s.gold,42);assert.equal(s.runReport.result.goldPending,2);
});
