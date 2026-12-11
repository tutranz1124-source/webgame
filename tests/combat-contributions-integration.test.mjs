import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
const start=()=>{const s=new VisualCombat(true,new GoldWallet(),true,false,{chitinBlades:true,bioelectricHorn:true},true,true);s.setPause('start',false);s.progression.spit=0;s.spawnTimer=1000;return s;};
test('actual pilot damage is attributed once, shielded contact contributes zero, lethal damage is capped',()=>{
 const s=start();s.progression.chitinBlades=1;s.progression.bioelectricHorn=1;
 const a={id:100,x:706,y:600,hp:5},b={id:101,x:494,y:600,hp:100,shield:{sourceId:999,hp:100,expiresAt:10}};
 s.enemies.push(a,b);s.updateChitinBlades(0);s.enemies=[{id:102,x:650,y:600,hp:100}];s.updateBioelectricHorn();
 const x=s.combatContributions;assert.deepEqual(x.bySource.chitinBlades,{hpDamage:5,hits:1,kills:1});
 assert.deepEqual(x.bySource.bioelectricHorn,{hpDamage:22,hits:1,kills:0});assert.equal(x.total.hpDamage,27);
 assert.equal(s.drainImpacts().reduce((n,i)=>n+i.amount,0),27);assert.deepEqual(s.combatContributions,x);
 s.abandonRun();assert.deepEqual(s.combatContributions,x);assert.equal(s.runResult.kills,x.total.kills);
});
test('projectile attribution uses launch identity after fusion or rank removal',()=>{
 const s=start();s.progression.spit=1;s.enemies.push({id:100,x:700,y:600,hp:100});s.advance(1/60,{x:0,y:0});assert.ok(s.shots.length);
 s.progression.spit=0;
 for(let i=0;i<30;i++)s.advance(1/60,{x:0,y:0});
 assert.ok(s.combatContributions.bySource.spit.hpDamage>0);assert.equal(s.combatContributions.bySource.neural,undefined);
});
test('self-destruction and unlabelled fixture hits are separate from mutations',()=>{
 const s=start(),a={id:100,x:900,y:600,hp:3},b={id:101,x:900,y:600,hp:4};
 s.hit(a,3,a,'blast','environment');s.hit(b,10,b,'contact');
 assert.deepEqual(s.combatContributions.bySource.environment,{hpDamage:3,hits:1,kills:1});
 assert.deepEqual(s.combatContributions.bySource.unattributed,{hpDamage:4,hits:1,kills:1});
 assert.equal(s.combatContributions.total.kills,s.kills);
});
