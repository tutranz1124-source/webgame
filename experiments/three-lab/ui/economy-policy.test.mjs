import test from 'node:test';
import assert from 'node:assert/strict';
import {cosmeticOnlyGoldPolicy,restrictGoldPolicy,stationaryPolicy} from './economy-policy.mjs';
test('ordinary and non-G08 practice never enable mutation purchases from URL',()=>{
 const legacy=new Map([['legacyGold','1']]),empty=new Map();
 for(const [practice,g08] of [[false,false],[false,true],[true,false]])assert.equal(cosmeticOnlyGoldPolicy(legacy,practice,g08),true);
 assert.equal(cosmeticOnlyGoldPolicy(empty,true,true),true);assert.equal(cosmeticOnlyGoldPolicy(legacy,true,true),false);
});
test('cosmetic-only policy overrides manipulated auto Gold settings without changing XP strategy',()=>{
 const original={xp:true,gold:true,style:'survival',reserveGold:50,maxGoldPerRun:100};
 assert.deepEqual(restrictGoldPolicy(original,true),{xp:true,gold:false,style:'survival',reserveGold:0,maxGoldPerRun:0});
 assert.equal(original.gold,true);assert.equal(restrictGoldPolicy(original,false),original);
});

test('stationary preference is opt-in, supported XP balanced/survival only, independent of movement and Gold',()=>{const p=Object.freeze({xp:true,gold:false,style:'balanced',reserveGold:0,maxGoldPerRun:0});assert.deepEqual(stationaryPolicy(p,true,true),{...p,stationaryAware:true});assert.equal(stationaryPolicy(p,false,true),p);assert.equal(stationaryPolicy(p,true,false),p);for(const overrides of [{xp:false},{style:'fusion-prep'},{style:'slobber-prep'}]){const v={...p,...overrides};assert.equal(stationaryPolicy(v,true,true),v);}assert.equal(stationaryPolicy({...p,style:'survival'},true,true).stationaryAware,true);assert.equal(p.stationaryAware,undefined);});
