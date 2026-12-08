import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveFusion, transferFusionRank } from '../src/core/fusion.ts';
import { Progression } from '../src/core/progression.ts';
import { VisualCombat } from '../src/core/visual-combat.ts';
const ranks={spit:1,slappy:1,bubble:3,wiring:3,shock:0};
const ready=(enabled=true)=>{const p=new Progression(enabled);Object.assign(p,ranks);p.addXp(1000);return p;};
test('all six rank transfers are symmetric and invalid ranks rejected',()=>{
  for(const [a,b,want] of [[3,3,1],[3,4,1],[3,5,2],[4,4,2],[4,5,2],[5,5,3]]){assert.equal(transferFusionRank(a,b),want);assert.equal(transferFusionRank(b,a),want);}
  for(const n of [0,2,6,3.5,NaN,Infinity])assert.equal(transferFusionRank(n,3),null);
});
test('unordered recipe is immutable and does not alter input build',()=>{
  const r=Object.freeze({...ranks});const a=resolveFusion(r,'bubble','wiring');assert.deepEqual(a,resolveFusion(r,'wiring','bubble'));assert.equal(a.slotsBefore,4);assert.equal(a.slotsAfter,3);assert.ok(Object.isFrozen(a.inputs)&&Object.isFrozen(a.inputs[0])&&Object.isFrozen(a.result));assert.deepEqual(r,ranks);
  assert.equal(resolveFusion(r,'bubble','bubble'),null);assert.equal(resolveFusion(r,'shock','wiring'),null);assert.equal(resolveFusion({...r,shock:1},'bubble','wiring'),null);assert.equal(resolveFusion({...r,bubble:2},'bubble','wiring'),null);
});
test('unconfirmed and stale fusion cannot spend XP or change ranks',()=>{
  const p=ready(),o=p.offer,before=JSON.stringify(p);assert.ok(o.choices.some(c=>c.id==='fusion'));assert.equal(p.accept(o.id,'fusion'),false);assert.equal(p.accept(o.id+1,'fusion',true),false);assert.equal(JSON.stringify(p),before);
  p.bubble=4;const edited=JSON.stringify(p);assert.equal(p.accept(o.id,'fusion',true),false);assert.equal(JSON.stringify(p),edited);
});
test('confirmed fusion replaces two inputs, records ranks, frees slot and preserves other state',()=>{
  const p=new Progression(true);Object.assign(p,{...ranks,bubble:5,wiring:3,attack:2,speed:1,health:2});p.addXp(1000);const o=p.offer;assert.ok(p.accept(o.id,'fusion',true));assert.equal(p.bubble,0);assert.equal(p.wiring,0);assert.equal(p.shock,2);assert.equal(p.activeSlots,3);assert.equal(p.level,2);assert.equal(p.xp,996);assert.deepEqual([p.spit,p.slappy,p.attack,p.speed,p.health],[1,1,2,1,2]);assert.equal(p.fusionHistory.length,1);assert.deepEqual(p.fusionHistory[0].inputs.map(i=>i.rank),[5,3]);assert.equal(p.accept(o.id,'fusion',true),false);
  let n=0;while(p.offer&&p.offer.choices[0].id!=='recover'){assert.ok(++n<30);assert.ok(p.offer.choices.every(c=>!['bubble','wiring','fusion'].includes(c.id)));assert.ok(p.accept(p.offer.id,p.offer.choices[0].id));}assert.equal(p.shock,5);assert.equal(p.activeSlots,3);
});
test('ordinary alternative declines fusion without losing eligibility',()=>{
  const p=ready(),o=p.offer;assert.ok(p.accept(o.id,o.choices.find(c=>c.id!=='fusion').id));assert.deepEqual([p.bubble,p.wiring,p.shock],[3,3,0]);assert.ok(p.offer.choices.some(c=>c.id==='fusion'));assert.equal(p.fusionHistory.length,0);
});
test('default progression and live combat do not expose unfinished weapon',()=>{
  const p=ready(false);assert.ok(p.offer.choices.every(c=>c.id!=='fusion'));assert.equal(p.accept(p.offer.id,'fusion',true),false);const sim=new VisualCombat(false);Object.assign(sim.progression,ranks);sim.progression.addXp(1000);assert.ok(sim.progression.offer.choices.every(c=>c.id!=='fusion'));assert.equal(sim.choose(sim.progression.offer.id,'fusion'),false);
});
