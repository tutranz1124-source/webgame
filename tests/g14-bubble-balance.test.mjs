import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {BUBBLE_RULES,BUBBLE_BALANCE} from '../src/core/progression.ts';
const start=(enabled,starterWeapon='bubble')=>{const s=new VisualCombat(true,new GoldWallet(17),true,false,{bubbleBalance:enabled,starterWeapon,pauseOnLevelUp:false,cosmeticOnlyGold:true});s.setPause('start',false);return s;};
test('opt-in Bubble base damage meets 20 HP threshold, legacy and rank increments preserved',()=>{
 const a=start(false),b=start(true);
 assert.equal(BUBBLE_RULES.damage,18);assert.equal(BUBBLE_BALANCE.damage,20);
 for(let r=1;r<=5;r++){a.progression.bubble=r;b.progression.bubble=r;assert.equal(a.progression.bubbleDamage,18+5*(r-1));assert.equal(b.progression.bubbleDamage,20+5*(r-1));}
 assert.equal(a.progression.bubbleBalanceEnabled,false);assert.equal(b.progression.bubbleBalanceEnabled,true);
});
test('real Bubble launch snapshots damage, kills basic enemy and keeps XP/Gold/impact attribution',()=>{
 for(const enabled of [false,true]){
  const s=start(enabled),e={id:100,x:s.position.x+15,y:s.position.y,hp:20};
  s.enemies=[e];s.updateBubbles(1/60);
  assert.equal(e.hp,enabled?0:2);assert.equal(s.kills,enabled?1:0);assert.equal(s.xpEconomy.earned,enabled?1:0);
  assert.deepEqual(s.combatContributions.bySource.bubble,{hpDamage:enabled?20:18,hits:1,kills:enabled?1:0});
  assert.equal(s.drainImpacts()[0].amount,enabled?20:18);assert.equal(s.gold,17);
  assert.equal(s.bubbleTimer,BUBBLE_RULES.interval);assert.equal(s.bursts[0].radius,BUBBLE_RULES.radius);
 }
});
test('offer text matches actual base and next rank, fused projectiles are unaffected',()=>{
 for(const enabled of [false,true]){
  const s=start(enabled,'spit'),p=s.progression,d=enabled?20:18;
  assert.match(p.eligibleChoices().find(q=>q.id==='bubble').description,new RegExp(d+' damage'));
  p.bubble=1;assert.match(p.eligibleChoices().find(q=>q.id==='bubble').description,new RegExp(d+' → '+(d+5)));
  p.spit=0;p.bubble=0;p.shock=1;
  s.enemies=[{id:101,x:s.position.x+100,y:s.position.y,hp:100}];s.updateBubbles(1/60);
  assert.equal(s.bubbles[0].damage,p.shockDamage);
  assert.equal(p.activeSlots,1);
 }
});
