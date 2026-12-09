import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveRunRules,spawnAnchor} from '../src/core/challenges.ts';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
test('seeded anchor permutation is bounded, complete, repeatable and seed zero is legacy',()=>{for(const seed of [0,1,2,42,0xffffffff]){const seq=Array.from({length:16},(_,i)=>spawnAnchor(i,seed));assert.equal(new Set(seq).size,16);assert.ok(seq.every(x=>x>=0&&x<16));assert.deepEqual(seq,Array.from({length:16},(_,i)=>spawnAnchor(i,seed)));}assert.deepEqual(Array.from({length:16},(_,i)=>spawnAnchor(i,0)),Array.from({length:16},(_,i)=>i));});
test('invalid options fail closed and default rules are frozen',()=>{for(const options of [{challenge:'bad'},{seed:-1},{seed:1.5},{synergies:1}])assert.throws(()=>resolveRunRules(options),RangeError);assert.ok(Object.isFrozen(resolveRunRules()));});
test('pure challenge blocks shop and machine while preserving wallet and recording rules',()=>{const s=new VisualCombat(true,new GoldWallet(100),false,'standard',false,{challenge:'pure',seed:42});s.setPause('start',false);assert.equal(s.openShop(),false);assert.equal(s.gold,100);s.elapsed=240;s.advance(1/60,{x:0,y:0});assert.equal(s.machinePosition,null);assert.equal(s.openMachine(),false);assert.ok(s.abandonRun());assert.deepEqual(s.runReport.rules,resolveRunRules({challenge:'pure',seed:42}));});
