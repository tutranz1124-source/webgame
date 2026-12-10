import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
const start=()=>{const s=new VisualCombat(true,new GoldWallet(100),true);s.setPause('start',false);Object.assign(s.progression,{spit:3,slappy:3});s.openShop();assert.equal(s.buyShopUpgrade(s.shopOffers.find(q=>q.id==='fusion'),true),true);s.closeShop();return s;};
test('fused sweep launches bounded three-shot fan instead of independent spit',()=>{const s=start();s.enemies.push({id:100,x:660,y:600,hp:1000});s.advance(1/60,{x:0,y:0});assert.ok(s.sweep);assert.equal(s.shots.length,3);assert.ok(s.shots.every(q=>q.damage===5));assert.equal(s.progression.spit,0);assert.equal(s.progression.slappy,0);assert.ok(s.enemies[0].hp<=982);});
test('fused weapon has no ranged-only independent attack',()=>{const s=start();s.enemies.push({id:100,x:780,y:600,hp:1000});s.advance(1/60,{x:0,y:0});assert.equal(s.shots.length,0);assert.equal(s.sweep,null);});
test('fan respects shared projectile cap',()=>{const s=start();s.enemies.push({id:100,x:660,y:600,hp:1000});for(let i=0;i<23;i++)s.shots.push({id:200+i,x:200,y:200,vx:0,vy:0,life:1,damage:1});s.advance(1/60,{x:0,y:0});assert.equal(s.shots.length,24);});
