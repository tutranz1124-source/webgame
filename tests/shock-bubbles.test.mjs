import test from 'node:test';
import assert from 'node:assert/strict';
import { VisualCombat } from '../src/core/visual-combat.ts';
import { mutationLayers, previewRanks } from '../src/render/mutation-layers.ts';
import { STEP } from '../src/core/feasibility.ts';
const start=()=>{const s=new VisualCombat();s.setPause('start',false);return s;};
const tick=s=>s.advance(STEP,{x:0,y:0});
const orb=(extra={})=>({id:888,x:800,y:600,vx:0,vy:0,life:STEP,damage:22,radius:66,...extra});
test('actual fusion requires confirmation and replaces both attack sources, preserving old bubbles',()=>{
  const s=start();Object.assign(s.progression,{bubble:3,wiring:3,slappy:1});s.bubbles.push(orb({damage:18,radius:62,life:2}));s.pickups.push({id:999,...s.position,value:4});tick(s);const offer=s.progression.offer;assert.ok(s.paused);assert.equal(s.choose(offer.id,'fusion'),false);assert.ok(s.choose(offer.id,'fusion',true));assert.equal(s.progression.activeSlots,3);assert.equal(s.progression.bubble,0);assert.equal(s.progression.wiring,0);assert.equal(s.progression.shock,1);assert.equal(s.bubbles[0].charge,undefined);
  s.enemies.push({id:900,x:830,y:600,hp:1000});tick(s);assert.equal(s.arc,null);assert.equal(s.bubbles.length,2);assert.equal(s.bubbles[1].damage,22);assert.deepEqual(s.bubbles[1].charge,{damage:10,targets:3});assert.equal(s.bubbles[0].damage,18);
});
test('charged burst separates splash and unique bounded chain targets',()=>{
  const s=start();s.bubbles.push(orb({charge:{damage:10,targets:3}}));s.enemies.push(...[820,875,940,1010,1080].map((x,i)=>({id:900+i,x,y:600,hp:100})));tick(s);assert.deepEqual(s.enemies.map(e=>e.hp),[78,90,90,90,100]);assert.equal(s.bursts[0].chain.length,4);assert.equal(s.bubbles.length,0);tick(s);assert.deepEqual(s.enemies.map(e=>e.hp),[78,90,90,90,100]);
});
test('old ordinary bubble never gains chain after fusion; charged payload snapshots survive rank changes',()=>{
  const s=start();s.progression.shock=5;s.bubbles.push(orb({damage:18,radius:62}));s.enemies.push({id:900,x:820,y:600,hp:100},{id:901,x:875,y:600,hp:100});tick(s);assert.equal(s.bursts[0].chain,undefined);assert.deepEqual(s.enemies.map(e=>e.hp),[82,100]);s.bubbles.push(orb({id:889,charge:{damage:10,targets:3}}));tick(s);assert.deepEqual(s.enemies.map(e=>e.hp),[60,90]);
});
test('charged splash and chain share guarded kills and XP, pause freezes projectiles',()=>{
  const s=start();s.bubbles.push(orb({charge:{damage:10,targets:3}}));s.enemies.push({id:900,x:820,y:600,hp:22},{id:901,x:875,y:600,hp:10});s.setPause('user',true);tick(s);assert.equal(s.bubbles.length,1);assert.equal(s.kills,0);s.setPause('user',false);tick(s);assert.equal(s.kills,2);assert.equal(s.pickups.reduce((sum,p)=>sum+p.value,0),2);tick(s);assert.equal(s.kills,2);
});
test('fusion anatomy preview replaces both ingredient layers without changing live ranks',()=>{
  const p=Object.freeze({spit:2,speed:1,health:1,bubble:3,wiring:5,shock:0});const next=previewRanks(p,'fusion');assert.equal(next.shock,2);assert.deepEqual(mutationLayers(next).map(l=>l.key),['legs','nib','skin','gland','shockbody']);assert.equal(p.bubble,3);assert.equal(p.wiring,5);
});
