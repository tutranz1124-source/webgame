import test from 'node:test';
import assert from 'node:assert/strict';
import {difficultyPressureAt,encounterPressureAt,LATE_HARD_PRESSURE_ID} from '../src/core/difficulty.ts';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {summarizeRun,openRunArchive} from '../src/core/run-archive.ts';
const start=(difficulty,lateHardPressure,extra={})=>{
 const s=new VisualCombat(true,new GoldWallet(0),true,false,{difficulty,lateHardPressure,cosmeticOnlyGold:true,pauseOnLevelUp:false,...extra},true,true,true);
 s.setPause('start',false);return s;
};
test('late Hard pressure preserves opening and other difficulties and ramps monotonically',()=>{
 for(const d of ['standard','hard','chaos'])for(let t=0;t<=600;t++){
  assert.deepEqual(encounterPressureAt(d,t,false),difficultyPressureAt(d,t));
  if(d!=='hard'||t<=300)assert.deepEqual(encounterPressureAt(d,t,true),difficultyPressureAt(d,t));
 }
 for(const t of [NaN,Infinity,-Infinity,-1])assert.deepEqual(encounterPressureAt('hard',t,true),difficultyPressureAt('hard',t));
 let last=encounterPressureAt('hard',300,true);
 for(let t=301;t<=600;t++){
  const p=encounterPressureAt('hard',t,true);
  assert.ok(p.enemyHp>=last.enemyHp&&p.enemyHp<=1.4);
  assert.ok(p.spawnInterval<=last.spawnInterval&&p.spawnInterval>=.72);
  assert.ok(p.threat>=last.threat&&p.threat<=1.3);last=p;
 }
 assert.deepEqual(last,{enemyHp:1.4,spawnInterval:.72,threat:1.3});
});
test('actual core keeps earlier ticks, boss HP and existing actor HP unchanged',()=>{
 const a=start('hard',false),b=start('hard',true);
 for(let i=0;i<120;i++){a.advance(1/60,{x:0,y:0});b.advance(1/60,{x:0,y:0});}
 assert.deepEqual(a.runStats,b.runStats);assert.deepEqual(a.enemies,b.enemies);
 assert.deepEqual(a.bossEncounter,b.bossEncounter);
 for(const s of [a,b]){s.elapsed=450;s.enemies=[{id:100,x:700,y:700,hp:17}];}
 assert.equal(b.encounterPressure.enemyHp,1.4);assert.equal(a.encounterPressure.enemyHp,1.25);
 assert.equal(b.enemies[0].hp,17);assert.deepEqual(a.bossEncounter,b.bossEncounter);
});
test('late pressure report is identified and ordinary durable archive rejects it',()=>{
 const s=start('hard',true,{starterOffer:true});s.abandonRun();
 assert.equal(s.runReport.difficultyExperiment,LATE_HARD_PRESSURE_ID);assert.ok(s.runReport.experiment);
 assert.equal(summarizeRun(1,s.runReport),null);
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},archive=openRunArchive(storage).session;
 const id=archive.beginRun().id,before=JSON.stringify([...data]);
 assert.equal(archive.recordRun(id,s.runReport),'invalid');assert.equal(archive.stageRun(id,s.runReport),'invalid');assert.equal(JSON.stringify([...data]),before);
 for(const [d,gate] of [['hard',false],['standard',true],['chaos',true]]){
  const a=start(d,gate);a.abandonRun();assert.ok(!Object.hasOwn(a.runReport,'difficultyExperiment'));assert.ok(summarizeRun(1,a.runReport));
 }
});
