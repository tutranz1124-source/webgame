import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createEnemyAttackReader} from './enemy-attack-host.mjs';
const params=new URLSearchParams('practice=1&enemyDirector=1');
class Core{get enemyAttackSnapshots(){this.reads=(this.reads??0)+1;return this.attacks??[];}}
const index=list=>new Map(list.map(s=>[s.actorId,s]));
test('enemy snapshot host requires reviewed core and B index plus explicit practice opt-in',()=>{
 for(const reader of [createEnemyAttackReader(params,false,Core,index),createEnemyAttackReader(params,true,{},index),createEnemyAttackReader(params,true,Core,null),createEnemyAttackReader(new URLSearchParams('enemyDirector=1'),true,Core,index),createEnemyAttackReader(new URLSearchParams('practice=1'),true,Core,index)]){
  const sim=new Core();assert.equal(reader.enabled,false);assert.equal(reader.read(sim).size,0);assert.equal(sim.reads,undefined);
 }
});
test('one accepted read per frame, preserves snapshot identity and never holds stale actors',()=>{
 const reader=createEnemyAttackReader(params,true,Core,index),sim=new Core(),attack=Object.freeze({actorId:7,id:10,phase:'anticipation',progress:.4});
 sim.attacks=[attack];assert.equal(reader.enabled,true);assert.equal(reader.read(sim).get(7),attack);assert.equal(sim.reads,1);
 sim.paused=true;assert.equal(reader.read(sim).get(7),attack);assert.equal(sim.reads,2);
 sim.attacks=[];assert.equal(reader.read(sim).size,0);assert.equal(sim.reads,3);
 sim.attacks=[attack];sim.runResult={outcome:'victory'};assert.equal(reader.read(sim).size,0);assert.equal(sim.reads,3);
 sim.runResult=null;sim.defeated=true;assert.equal(reader.read(sim).size,0);assert.equal(sim.reads,3);
 const next=new Core();assert.equal(reader.read(next).size,0);assert.equal(next.reads,1);
});
