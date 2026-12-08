import test from 'node:test';
import assert from 'node:assert/strict';
import { VisualCombat } from '../src/core/visual-combat.ts';
import { STEP } from '../src/core/feasibility.ts';
const start=()=>{const s=new VisualCombat();s.setPause('start',false);return s;};
const ticks=(s,n)=>{for(let i=0;i<n;i++)s.advance(STEP,{x:0,y:0});};
test('safe first spawn and pause freeze',()=>{const s=start();ticks(s,32);assert.equal(s.enemies.length,1);assert.ok(Math.hypot(s.enemies[0].x-s.position.x,s.enemies[0].y-s.position.y)>230);s.setPause('user',true);const before=JSON.stringify(s.enemies);ticks(s,120);assert.equal(JSON.stringify(s.enemies),before);});
test('contact damage has grace interval and defeat pauses',()=>{const s=start();s.enemies.push({id:999,x:s.position.x,y:s.position.y,hp:100});ticks(s,1);assert.equal(s.hp,92);ticks(s,12);assert.equal(s.hp,92);s.hp=8;s.enemies[0].hp=100;ticks(s,60);assert.equal(s.hp,0);assert.equal(s.paused,true);});
test('auto attack kills once and stays bounded',()=>{const s=start();s.enemies.push({id:999,x:s.position.x+50,y:s.position.y,hp:10});ticks(s,25);assert.equal(s.kills,1);assert.ok(!s.enemies.some(e=>e.id===999));ticks(s,600);assert.ok(s.enemies.length<=36);assert.ok(s.shots.length<=24);});
