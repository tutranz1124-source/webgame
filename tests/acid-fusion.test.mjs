import test from 'node:test';
import assert from 'node:assert/strict';
import {Progression,ACID_RULES} from '../src/core/progression.ts';
import {resolveFusion} from '../src/core/fusion.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {VisualCombat} from '../src/core/visual-combat.ts';
const build=()=>{const p=new Progression(true,true);p.spit=3;p.bubble=5;return p;};
test('Acid Pop is experimental, unordered, and consumes only its inputs',()=>{const p=build(),w=new GoldWallet(100);assert.equal(resolveFusion(p,'spit','bubble'),null);assert.equal(resolveFusion(p,'bubble','spit',true).result.rank,2);const q=p.shopQuotes().find(q=>q.id==='fusion');assert.equal(q.fusion.recipe,'acid-pop');assert.equal(p.purchaseGold(w,q),false);assert.equal(p.purchaseGold(w,q,true),true);assert.deepEqual([p.spit,p.bubble,p.acid,p.activeSlots],[0,0,2,1]);assert.equal(w.balance,40);assert.ok(p.shopQuotes().some(q=>q.id==='acid'));assert.ok(!p.shopQuotes().some(q=>q.id==='spit'||q.id==='bubble'));});
test('Acid Pop launches fast splash without independent spit or chain',()=>{const s=new VisualCombat(true,new GoldWallet(100),true);s.setPause('start',false);Object.assign(s.progression,{spit:3,bubble:3});s.openShop();assert.ok(s.buyShopUpgrade(s.shopOffers.find(q=>q.id==='fusion'),true));s.closeShop();s.enemies.push({id:100,x:770,y:600,hp:100});s.advance(1/60,{x:0,y:0});assert.equal(s.shots.length,0);assert.equal(s.bubbles.length,1);const b=s.bubbles[0];assert.ok(b.acid);assert.equal(b.charge,undefined);assert.equal(b.damage,ACID_RULES.damage);assert.equal(b.radius,ACID_RULES.radius);});
