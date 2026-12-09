import test from 'node:test';
import assert from 'node:assert/strict';
import {Progression,NEURAL_RULES} from '../src/core/progression.ts';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {STEP} from '../src/core/feasibility.ts';
const prepare=(enabled)=>{const p=new Progression(true,false,enabled);Object.assign(p,{spit:3,wiring:3});return p;};
test('Neural is gated independently and accepts only confirmed exact fusion',()=>{assert.equal(prepare(false).shopQuotes().some(q=>q.id==='fusion'),false);const p=prepare(true),w=new GoldWallet(100),q=p.shopQuotes().find(q=>q.fusion?.recipe==='neural-venom');assert.ok(q);assert.equal(p.purchaseGold(w,q,false),false);assert.equal(w.balance,100);assert.equal(p.purchaseGold(w,q,true),true);assert.equal(w.balance,40);assert.deepEqual([p.spit,p.wiring,p.neural,p.activeSlots],[0,0,1,1]);assert.ok(p.shopQuotes().every(q=>!['spit','wiring','fusion'].includes(q.id)));});
test('Neural projectile carries rank snapshot and chains without re-hitting initial target',()=>{const sim=new VisualCombat(true,new GoldWallet(),false,false,true);sim.setPause('start',false);sim.spawnTimer=1000;Object.assign(sim.progression,{spit:0,wiring:0,neural:1});const p=sim.position,a={id:100,x:p.x+50,y:p.y,hp:100},b={id:101,x:p.x+100,y:p.y,hp:100};sim.enemies.push(a,b);sim.advance(STEP,{x:0,y:0});assert.equal(sim.shots[0].neural.damage,NEURAL_RULES.chainDamage);sim.progression.neural=3;for(let i=0;i<15;i++)sim.advance(STEP,{x:0,y:0});assert.equal(a.hp,100-NEURAL_RULES.damage);assert.equal(b.hp,100-NEURAL_RULES.chainDamage);assert.equal(sim.shots.length,0);});
