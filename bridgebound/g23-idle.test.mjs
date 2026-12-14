import {test} from 'node:test';
import assert from 'node:assert/strict';
import {IdleProgression,idleLevel,IDLE_SKILLS} from './g16-pins/a/src/core/bridgebound-idle.ts';
import {createG16Run} from './g16-diagnostic.mjs';
import {earnedStarterIntent} from './g16-three-starter.mjs';
const noop=()=>{},heal=n=>n;
test('level thresholds, sparse points and level-up healing are deterministic',()=>{
 assert.equal(idleLevel(29).level,1);assert.equal(idleLevel(30).level,2);assert.equal(idleLevel(72).level,3);
 const p=new IdleProgression(100),events=[];
 p.onKill(1,1,1,false,72,heal,e=>events.push(e));
 assert.equal(p.playerLevel(),3);assert.equal(p.maxHp(),110);assert.equal(p.earnedPoints(),1);
 assert.deepEqual(events.filter(e=>e.kind==='idleLevelUp').map(e=>[e.level,e.maxHp,e.actualHeal,e.skillPoints]),[[2,105,26,0],[3,110,27,1]]);
});
test('workshop spends earned gold, increases prices, and skill costs enforce prerequisites',()=>{
 const p=new IdleProgression(100);for(let i=0;i<4;i++)p.onKill(i+1,i+1,1,false,10,heal,noop);
 p.command({runId:'r',preset:'manual'},0,noop);
 const price=p.cost('attack');assert.ok(p.buy('attack',noop));assert.ok(p.cost('attack')>price);
 assert.ok(p.snapshot(5,0).gold>=0);assert.equal(p.buy('invalid',noop),false);
 p.onKill(6,9,p.currentStage(),false,10000,heal,noop);
 assert.equal(p.skillAvailable('precision',99),false);
 p.command({runId:'r',skill:'power'},99,noop);assert.equal(p.skillRank('power'),1);assert.equal(p.spentPoints(),1);
 p.command({runId:'r',skill:'precision'},1,noop);assert.equal(p.skillRank('precision'),0);
 p.command({runId:'r',skill:'precision'},99,noop);assert.equal(p.skillRank('precision'),1);assert.equal(p.spentPoints(),3);
 assert.equal(Object.keys(IDLE_SKILLS).length,36);
});
test('stage quota, boss gate and failed attempts preserve farming resources',()=>{
 const p=new IdleProgression(100),ev=[];let id=0,t=0;
 const kill=(boss=false)=>p.onKill(++t,++id,p.currentStage(),boss,0,heal,e=>ev.push(e));
 while(p.currentStage()<5)kill();
 assert.equal(p.currentStage(),5);for(let i=0;i<p.quota();i++)kill();
 assert.ok(p.bossDue(t));p.retreat(t,heal,e=>ev.push(e));
 assert.equal(p.bossDue(t),false);const before=p.snapshot(t,0).gold;
 kill();assert.ok(p.snapshot(t,0).gold>before);assert.equal(p.currentStage(),5);
 t+=1201;for(let i=0;i<p.quota();i++)kill();assert.ok(p.bossDue(t));kill(true);assert.equal(p.currentStage(),6);
});
test('idle core opt-in, live combat, stage rewards, healing and shared points',()=>{
 const opts={runId:'idle',seed:0,profile:'g17OpenCrossing',weaponId:'warGauntlets',playtestFeel:true,combatEvolution:true,contentProgression:true,expeditionContent:true};
 const legacy=createG16Run(opts);assert.equal(legacy.snapshot().idle,undefined);
 assert.throws(()=>createG16Run({...opts,expeditionContent:false,idleProgression:true}),/requires G22/);
 for(const weaponId of ['warGauntlets','dualBlades','claws']){
  const run=createG16Run({...opts,weaponId,idleProgression:true});let levels=0,coins=0,stage=0,bought=0,cursor=0;
  for(let i=0;i<15000;i++){
   const s=run.snapshot();if(s.status!=='running')break;
   const cmd=earnedStarterIntent(s);
   for(const e of run.step({autoEngage:true,...cmd})){
    assert.equal(e.eventId,++cursor);
    if(e.kind==='idleLevelUp'){levels++;assert.ok(e.actualHeal<=e.requestedHeal);}
    if(e.kind==='idleGold')coins++;
    if(e.kind==='idleStage')stage++;
    if(e.kind==='idleWorkshop')bought++;
   }
   const n=run.snapshot();assert.ok(n.player.hp>0&&n.player.hp<=n.player.maxHp);assert.ok(n.availableSkillPoints>=0);assert.ok(n.idle.gold>=0);
   if(levels>=2&&stage>=1&&bought>=1)break;
  }
  assert.ok(levels>=2,weaponId+' levels');assert.ok(coins>0&&stage>0&&bought>0,weaponId+' progression');
 }
});
