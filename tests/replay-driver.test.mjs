import test from 'node:test';
import assert from 'node:assert/strict';
import {CombatTraceRecorder} from '../src/core/combat-trace.ts';
import {openReplay} from '../src/core/replay-driver.ts';
const code='MM1.standard.classic.00000000.00';
const f=(actions=[],delta=1/60)=>({x:1,y:0,delta,actions});
const policy={xp:true,gold:true,style:'balanced',reserveGold:0,maxGoldPerRun:100};
function fake(d,gold){
 const events=[],s={position:{x:0,y:0},runStats:{walletBalance:gold,elapsed:0},runResult:null,runReport:null,runPhase:'running',shopOffers:[],paused:true,events,
 setPause(reason,active){events.push([reason,active]);this.paused=active;},
 advance(delta,input){if(!this.paused&&!this.runResult){this.position.x+=input.x;this.runStats.elapsed+=delta;}},
 choose(){return true;},openShop(){this.shopOffers=[{id:'spit',cost:20,toRank:2}];return true;},
 closeShop(){this.shopOffers=[];return true;},
 buyShopUpgrade(q){if(!this.shopOffers.includes(q))return false;this.runStats.walletBalance-=q.cost;return true;},
 openMachine(){return true;},chooseUnstable(id){events.push(id);return true;},
 autoUpgrade(p){events.push(p);return {kind:'idle'};},settleVictory(){return false;},
 abandonRun(){this.runResult={outcome:'abandoned'};this.runPhase='abandoned';return true;}};
 return s;
}
test('replay preserves exact command order and executes bounded batches',()=>{const t=new CombatTraceRecorder(code,100);t.append(f([{kind:'start'},{kind:'shop-open'},{kind:'shop',id:'spit',cost:20,toRank:2},{kind:'shop-close'}]));for(let i=0;i<10;i++)t.append(f());t.append(f([{kind:'auto',policy,expected:{kind:'idle'}},{kind:'machine-open'},{kind:'machine-close'}]));t.append(f([{kind:'pause',paused:true}]));t.append(f([{kind:'pause',paused:false}]));t.append(f([{kind:'abandon'}]));let sim;const r=openReplay(t.snapshot(),(d,g)=>sim=fake(d,g));assert.equal(r.step(2).processed,2);assert.equal(r.snapshot.status,'running');const out=r.step(600);assert.equal(out.status,'complete');assert.equal(out.processed,15);assert.equal(out.stats.walletBalance,80);assert.equal(out.phase,'abandoned');assert.ok(sim.events.includes('decline'));assert.equal(r.step().processed,15);assert.throws(()=>r.step(601),RangeError);});
test('replay stops at stale quote and does not execute later commands',()=>{const t=new CombatTraceRecorder(code,100);t.append(f([{kind:'start'},{kind:'shop-open'},{kind:'shop',id:'spit',cost:21,toRank:2},{kind:'abandon'}]));const r=openReplay(t.snapshot(),fake);const o=r.step();assert.equal(o.status,'diverged');assert.match(o.error,/shop/);assert.equal(o.stats.walletBalance,100);assert.equal(o.phase,'running');});
test('automatic upgrade mismatch is divergence, not silently converted to manual purchase',()=>{const t=new CombatTraceRecorder(code,100);t.append(f([{kind:'start'},{kind:'auto',policy,expected:{kind:'gold',id:'spit',cost:20}}]));const r=openReplay(t.snapshot(),fake);assert.equal(r.step().status,'diverged');});
test('invalid trace cannot call factory; truncated trace stays a prefix',()=>{let called=false;assert.equal(openReplay({},()=>{called=true;}),null);assert.equal(called,false);const t=new CombatTraceRecorder(code,0);t.append(f([{kind:'start'}]));const r=openReplay({...t.snapshot(),truncated:true},fake);assert.equal(r.step().status,'prefix');});
test('automatic trace rejects malformed result and policy',()=>{const t=new CombatTraceRecorder(code,0);assert.equal(t.append(f([{kind:'auto',policy,expected:{kind:'gold',id:'fusion',cost:60}}])),false);assert.equal(t.append(f([{kind:'auto',policy:{...policy,reserveGold:-1},expected:{kind:'idle'}}])),false);assert.equal(t.append(f([{kind:'auto',policy,expected:{kind:'idle',id:'spit'}}])),false);assert.ok(t.append(f([{kind:'auto',policy,expected:{kind:'idle'}}])));});
