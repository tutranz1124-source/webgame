import test from 'node:test';
import assert from 'node:assert/strict';
import {DIRECT_MUTATIONS,DIRECT_MUTATION_IDS,DIRECT_CAST_IDS,directCast,validDirectRank,validDirectRelease} from './animation/direct-mutations.mjs';
import {PLAYER_ATTACK_IDS,sampleAnimationDirector} from './animation/director.mjs';
import {COMBAT_STYLE_IDS,sampleCombatStyle} from './animation/combat-styles.mjs';
test('direct mutation registry is immutable and separates four cast channels from continuous contact',()=>{
 assert.deepEqual(DIRECT_MUTATION_IDS,['acidTrail','parasiteSeeds','chitinBlades','toxicGlands','bioelectricHorn']);
 assert.deepEqual(DIRECT_CAST_IDS,['acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn']);
 assert.ok(Object.isFrozen(DIRECT_MUTATIONS)&&Object.isFrozen(DIRECT_MUTATIONS.bioelectricHorn));
 assert.equal(directCast('chitinBlades'),null);assert.equal(directCast('toString'),null);
 for(const w of DIRECT_CAST_IDS){assert.ok(PLAYER_ATTACK_IDS.includes(w)&&COMBAT_STYLE_IDS.includes(w));assert.equal(validDirectRelease({weapon:w,releasedAt:1,heading:0}),true);}
 for(const rank of [0,1.5,6,NaN,Infinity,'1'])assert.equal(validDirectRank(rank),false);
 for(let rank=1;rank<=5;rank++)assert.equal(validDirectRank(rank),true);
});
test('all four direct cast channels coexist across legal ranks and accepted phases without duplicate channels',()=>{
 for(let rank=1;rank<=5;rank++)for(const phase of ['active','follow-through','recovery'])for(let i=0;i<=20;i++){
  const progression=Object.fromEntries(DIRECT_CAST_IDS.map(w=>[w,rank]));
  const attacks=DIRECT_CAST_IDS.map((weapon,j)=>({id:j+1,weapon,phase,progress:i/20,releasedAt:1,heading:j*Math.PI/2}));
  const frame={time:1.1,progression,attacks};
  const p=sampleAnimationDirector(null,frame).pose,style=sampleCombatStyle(p.attacks);
  assert.equal(p.attacks.length,4);
  const u=i/20,expected=phase==='active'?1:phase==='follow-through'?1-u*u*(3-2*u):0;
  for(const w of DIRECT_CAST_IDS)assert.ok(Math.abs(p.cues[w+'Release']-expected)<1e-9);
  assert.equal(p.cues.electricRelease,0);assert.equal(p.cues.bubbleRelease,0);assert.equal(p.cues.slapReach,0);
  assert.ok(Math.abs(style.body.pitch)<=.17&&Math.abs(style.body.roll)<=.16&&style.stance.brace<=1);
  assert.equal(style.gland,1);assert.equal(style.gut,1);assert.equal(style.jaw,1);
  const removed=sampleAnimationDirector(null,{...frame,progression:{...progression,bioelectricHorn:0}}).pose;
  assert.equal(removed.cues.bioelectricHornRelease,undefined);assert.equal(removed.attacks.length,3);
 }
});
