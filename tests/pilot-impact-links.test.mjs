import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {AttackPresentation} from '../src/core/attack-presentation.ts';
const start=()=>{const s=new VisualCombat(true,new GoldWallet(),true,false,{chitinBlades:true,bioelectricHorn:true},true,true);s.setPause('start',false);s.progression.spit=0;s.spawnTimer=1000;return s;};
const enemy=(id,x,hp=100)=>({id,x,y:600,hp});
test('release returns existing attack namespace identity even with intervening enemy start',()=>{
 const a=new AttackPresentation();assert.equal(a.release('spit',0,1,.24),1);a.begin(9,'charger',0,1,{x:0,y:0});
 const id=a.release('bioelectricHorn',0,1,.24,Math.PI/2);assert.equal(id,3);
 assert.equal(a.players(0,{spit:1,bioelectricHorn:1},()=>1).find(q=>q.weapon==='bioelectricHorn').id,id);
});
test('Chitin cue captures actual blade geometry, rank and capped lethal HP impact',()=>{
 const s=start();s.progression.chitinBlades=3;const blade=s.chitinBladeSnapshots[0],e=enemy(100,blade.x+2,5);s.enemies.push(e);
 s.updateChitinBlades(0);const [cue]=s.drainChitinCues(),[hit]=s.drainImpacts();
 assert.equal(cue.rank,3);assert.equal(cue.bladeId,blade.id);assert.equal(cue.bladeX,blade.x);assert.equal(cue.bladeY,blade.y);assert.equal(cue.bladeAngle,blade.angle);
 assert.equal(cue.impactId,hit.id);assert.equal(cue.targetId,hit.target);assert.equal(cue.hpDamage,5);assert.equal(hit.amount,5);assert.equal(hit.dead,true);
 assert.equal(s.kills,1);assert.ok(Object.isFrozen(cue));s.progression.chitinBlades=5;assert.equal(cue.rank,3);
});
test('Horn cast links exact accepted attack and each actual target impact, independent of cue sequence',()=>{
 const s=start();s.progression.bioelectricHorn=3;s.playerRelease('spit',1,.24,0);
 const targets=[enemy(100,650,10),enemy(101,700),enemy(102,750),enemy(103,800)];s.enemies.push(...targets);
 s.updateBioelectricHorn();const [cue]=s.drainHornCues(),hits=s.drainImpacts(),attack=s.playerAttackSnapshots.find(q=>q.weapon==='bioelectricHorn');
 assert.equal(cue.id,1);assert.equal(cue.attackId,attack.id);assert.notEqual(cue.id,cue.attackId);assert.equal(cue.rank,3);
 assert.equal(cue.born,attack.releasedAt);assert.deepEqual(cue.targets.map(q=>q.impactId),hits.map(q=>q.id));
 assert.deepEqual(cue.targets.map(q=>q.hpDamage),[10,34,34]);assert.deepEqual(hits.map(q=>q.amount),[10,34,34]);assert.equal(targets[3].hp,100);
 assert.ok(Object.isFrozen(cue.targets)&&cue.targets.every(Object.isFrozen));s.updateBioelectricHorn();assert.deepEqual(s.drainHornCues(),[]);
});
test('shield-only contacts and discharges remain real cues but never invent HP impact',()=>{
 for(const weapon of ['chitinBlades','bioelectricHorn']){
  const s=start();s.progression[weapon]=1;const e={...enemy(100,706),shield:{sourceId:999,hp:100,expiresAt:10}};s.enemies.push(e);
  if(weapon==='chitinBlades')s.updateChitinBlades(0);else s.updateBioelectricHorn();
  const cue=weapon==='chitinBlades'?s.drainChitinCues()[0]:s.drainHornCues()[0].targets[0];
  assert.equal(e.hp,100);assert.equal(cue.hpDamage,0);assert.equal(cue.impactId,null);assert.deepEqual(s.drainImpacts(),[]);
 }
});
