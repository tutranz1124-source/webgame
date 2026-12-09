import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {CombatTraceRecorder} from '../src/core/combat-trace.ts';
import {createCombatReplay} from '../src/core/combat-replay.ts';
test('isolated replay reproduces terminal report of real combat with shop action',()=>{
 const sim=new VisualCombat(true,new GoldWallet(100)),rec=new CombatTraceRecorder('MM1.standard.classic.00000000.00',100);
 sim.setPause('start',false);assert.ok(sim.openShop());const quote=sim.shopOffers.find(q=>q.id==='spit');assert.ok(sim.buyShopUpgrade(quote));assert.ok(sim.closeShop());
 const input={x:1,y:0},delta=1/60;rec.append({delta,...input,actions:[{kind:'start'},{kind:'shop-open'},{kind:'shop',id:quote.id,cost:quote.cost,toRank:quote.toRank},{kind:'shop-close'}]});sim.advance(delta,input);
 for(let i=0;i<120;i++){rec.append({delta,...input,actions:[]});sim.advance(delta,input);}
 assert.ok(sim.abandonRun());rec.append({delta:0,x:0,y:0,actions:[{kind:'abandon'}]});
 const r=createCombatReplay(rec.snapshot());assert.ok(r);const out=r.step(600);assert.equal(out.status,'complete');assert.deepEqual(out.report,sim.runReport);assert.deepEqual(out.position,sim.position);
});
