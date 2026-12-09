import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
test('Handshake sweep chains to outside targets once, without independent Wiring',()=>{const s=new VisualCombat(true,new GoldWallet(100),true);s.setPause('start',false);Object.assign(s.progression,{spit:0,slappy:3,wiring:3});assert.ok(s.openShop());assert.ok(s.buyShopUpgrade(s.shopOffers.find(q=>q.fusion?.recipe==='shocking-handshake'),true));s.closeShop();const a={id:100,x:660,y:600,hp:100},b={id:101,x:680,y:605,hp:100},c={id:102,x:740,y:600,hp:100},d={id:103,x:800,y:600,hp:100},e={id:104,x:860,y:600,hp:100};s.enemies.push(a,b,c,d,e);s.advance(1/60,{x:0,y:0});assert.ok(s.sweep);assert.ok(s.arc);assert.equal(a.hp,80);assert.equal(b.hp,92);assert.equal(c.hp,92);assert.equal(d.hp,92);assert.equal(e.hp,100);assert.equal(s.progression.wiring,0);assert.equal(s.shots.length,0);});
