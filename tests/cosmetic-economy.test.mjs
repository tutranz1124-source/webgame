import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeGoldIncome} from '../src/core/cosmetic-economy.mjs';
import {PROVISIONAL_COSMETIC_PRICES,createPaidCosmeticCatalog,PAID_SKIN_DESIGNS} from '../src/core/cosmetic-catalog.mjs';

const sample=(elapsed,goldCollected,goldPending,kills=0,level=1)=>({elapsed,goldCollected,goldPending,kills,level,wallet:goldCollected,goldSpent:0,autoGoldSpent:0});
const scenario=(reason='defeat')=>{const initial={...sample(0,0,0),build:{spit:1,slappy:0}};return {id:'fixture',fixture:{fresh:true,liveEconomy:true,gold:0,idle:true},reason,initial,checkpoints:[initial,sample(60,40,10,20,3)],final:sample(90,60,20,30,4)};};
test('actual collected Gold separate from uncollected loot and generated totals',()=>{
 const r=summarizeGoldIncome(scenario());assert.equal(r.collected,60);assert.equal(r.pending,20);assert.equal(r.generated,80);
 assert.equal(r.collectionFraction,.75);assert.equal(r.collectedPerMinute,40);assert.equal(r.movement,'idle');assert.equal(r.terminal,true);
 assert.equal(r.checkpoints[1].collected,40);assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.checkpoints)&&Object.isFrozen(r.checkpoints[1]));
});
test('victory settlement counts final credit without double counting previous pending',()=>{
 const s=scenario('victory');s.final=sample(90,80,0,30,4);const r=summarizeGoldIncome(s);
 assert.equal(r.generated,80);assert.equal(r.collectionFraction,1);
 s.final.goldPending=1;assert.throws(()=>summarizeGoldIncome(s),TypeError);
});
test('sample-limit remains nonterminal and zero denominators are explicit',()=>{
 const s=scenario('sample-limit');s.checkpoints=[s.initial];s.final=sample(0,0,0);
 const r=summarizeGoldIncome(s);assert.equal(r.terminal,false);assert.equal(r.collectedPerMinute,null);assert.equal(r.collectionFraction,null);
});
test('reject seeded, prebuilt, nonlive, spent, malformed or regressive evidence',()=>{
 for(const change of [s=>s.fixture.gold=1,s=>s.fixture.fresh=false,s=>s.fixture.liveEconomy=false,s=>s.fixture.build={spit:3},s=>s.initial.build.slappy=2,s=>s.final.wallet=999,s=>s.final.goldSpent=1,s=>s.final.autoGoldSpent=1,s=>s.final.goldPending=-1,s=>s.final.elapsed=30,s=>s.final.goldCollected=0,s=>s.final.goldPending=Number.MAX_SAFE_INTEGER]){
  const s=scenario();change(s);assert.throws(()=>summarizeGoldIncome(s),TypeError);
 }
});
test('review prices are explicit opt-in configuration and never override art support',()=>{
 assert.ok(Object.isFrozen(PROVISIONAL_COSMETIC_PRICES));assert.equal(Object.values(PROVISIONAL_COSMETIC_PRICES).reduce((a,b)=>a+b,0),3050);
 assert.deepEqual(createPaidCosmeticCatalog({},PAID_SKIN_DESIGNS.map(x=>x.visualKey)),[]);
 const items=createPaidCosmeticCatalog(PROVISIONAL_COSMETIC_PRICES,['amber-chitin']);
 assert.equal(items.length,1);assert.equal(items[0].price,250);
});
