import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {STEP} from '../src/core/feasibility.ts';
import {VARIANT_RULES} from '../src/core/experimental-encounters.mjs';
function fixture(enabled=false){const s=new VisualCombat(true,new GoldWallet(),false,enabled);s.setPause('start',false);s.spawnTimer=10000;s.progression.spit=0;return s;}
const step=(s,n=1)=>{for(let i=0;i<n;i++)s.advance(STEP,{x:0,y:0});};
test('normal constructor does not spawn experimental roles; opt-in retains threat budget',()=>{for(const enabled of [false,true]){const s=fixture(enabled);s.elapsed=60;s.spawned=1;s.spawn();assert.equal(s.enemies.length,1);assert.equal(s.enemies[0].variant,enabled?'swarm':undefined);assert.equal(s.enemies[0].hp,enabled?VARIANT_RULES.swarm.hp:20);assert.equal(s.threat,1);}});
test('toxic attack waits for full tell and damages at most once before recovery',()=>{const s=fixture(true),e={id:100,x:s.position.x+50,y:s.position.y,hp:32,variant:'toxic'};s.enemies.push(e);step(s);assert.equal(e.variantState.phase,'windup');assert.equal(s.hp,100);step(s,60);assert.equal(s.hp,100);step(s,12);assert.equal(s.hp,90);assert.equal(e.variantState.phase,'recovery');step(s,30);assert.equal(s.hp,90);});
test('toxic pulse misses a player outside the authoritative radius',()=>{const s=fixture(true),e={id:100,x:s.position.x+50,y:s.position.y,hp:32,variant:'toxic'};s.enemies.push(e);step(s);s.position.x=e.x+VARIANT_RULES.toxic.radius+5;step(s,72);assert.equal(s.hp,100);assert.equal(e.variantState.phase,'recovery');});
test('support heals only to max HP, cooldown prevents immediate repeat and grants no Gold',()=>{const s=fixture(true),healer={id:100,x:s.position.x+150,y:s.position.y,hp:28,variant:'support',variantState:{phase:'recovery',remaining:0}},ally={id:101,x:healer.x+20,y:healer.y,hp:63,variant:'armored'};s.enemies.push(healer,ally);step(s);assert.equal(ally.hp,64);ally.hp=40;step(s);assert.equal(ally.hp,40);assert.equal(s.gold,0);assert.equal(s.threat,6);});
