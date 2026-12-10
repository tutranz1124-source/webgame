import test from 'node:test';
import assert from 'node:assert/strict';
import {Progression} from '../src/core/progression.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
const build=()=>{const p=new Progression(true,true);p.bubble=3;p.wiring=3;return p;};
test('fusion requires literal true for XP and Gold, not truthy untyped UI input',()=>{const a=build();a.addXp(4);const o=a.offer;for(const bad of [1,'true',{},[]])assert.equal(a.accept(o.id,'fusion',bad),false);assert.equal(a.xp,4);assert.equal(a.accept(o.id,'fusion',true),true);const b=build(),w=new GoldWallet(100),q=b.shopQuotes().find(x=>x.id==='fusion');for(const bad of [1,'true',{},[]])assert.equal(b.purchaseGold(w,q,bad),false);assert.equal(w.balance,100);assert.equal(b.purchaseGold(w,q,true),true);assert.equal(w.balance,40);});
