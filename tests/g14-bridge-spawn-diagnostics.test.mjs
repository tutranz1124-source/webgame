import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {STEP,bridgeSpawnAnchor} from '../src/core/feasibility.ts';
const zero={x:0,y:0};
const start=()=>{const s=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',seed:17,pistonFist:true,starterWeapon:'pistonFist',cosmeticOnlyGold:true,pauseOnLevelUp:false,bridgeOpeningPacing:true,encounterWaves:true},false,true,false);s.setPause('start',false);return s;};
const check=s=>{const q=s.spawnDiagnostics;assert.equal(q.attempts,q.spawned+q.cleared+q.threatLimited+q.anchorLimited);assert.ok(Object.isFrozen(q));return q;};
test('real fixed-step spawn diagnostic is conserved, monotonic and independent of read frequency',()=>{
 const a=start(),b=start();for(let i=0;i<600;i++){a.advance(STEP,zero);b.advance(STEP,zero);check(a);}
 assert.deepEqual(check(a),check(b));assert.ok(a.spawnDiagnostics.spawned>0);
 assert.equal(a.spawnDiagnostics.spawned,a.spawned);assert.deepEqual(a.enemies,b.enemies);assert.equal(a.hp,b.hp);assert.deepEqual(a.xpEconomy,b.xpEconomy);assert.equal(a.gold,b.gold);
 const frozen=a.spawnDiagnostics;a.setPause('test',true);a.advance(.1,zero);assert.deepEqual(a.spawnDiagnostics,frozen);
 assert.deepEqual(check(start()),{attempts:0,spawned:0,cleared:0,threatLimited:0,anchorLimited:0,playerRejectedAnchors:0,enemyRejectedAnchors:0});
});
test('controlled exact anchor and threat rejection paths are counted separately',()=>{
 const s=start();s.enemies=Array.from({length:8},(_,i)=>({id:1000+i,...bridgeSpawnAnchor(i,'compact'),hp:100}));
 s.spawn();const q=check(s);assert.equal(q.attempts,1);assert.equal(q.anchorLimited,1);assert.equal(q.spawned,0);
 assert.equal(q.playerRejectedAnchors+q.enemyRejectedAnchors,16);assert.equal(s.enemies.length,8);
 s.enemies=Array.from({length:36},(_,i)=>({id:2000+i,x:600,y:600,hp:100}));s.spawn();
 const b=check(s);assert.equal(b.threatLimited,1);assert.equal(b.anchorLimited,1);assert.equal(b.enemyRejectedAnchors,q.enemyRejectedAnchors);
 s.enemies=[];s.spawn();assert.equal(check(s).spawned,1);
});
