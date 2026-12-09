import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureFixture,fixtureFrames,FIXTURE_NAMES} from './visual-fixture.mjs';
import {creatureMorphology} from './morphology.mjs';
test('all named fixtures are deterministic, valid render snapshots',()=>{
 assert.equal(FIXTURE_NAMES.length,20);
 for(const name of FIXTURE_NAMES){
  const p=new URLSearchParams('fixture='+name),f=creatureFixture(p),a=fixtureFrames(f);
  assert.deepEqual(a,fixtureFrames(creatureFixture(p)));assert.ok(a.length<=41);
  for(const s of a){creatureMorphology(s.progression);assert.ok(s.dt>=0&&s.dt<=.05+1e-9);}
 }
});
test('fixture time and angle are bounded, unknown cases rejected, absent mode disabled',()=>{
 assert.equal(creatureFixture(new URLSearchParams()),null);
 assert.throws(()=>creatureFixture(new URLSearchParams('fixture=unknown')),RangeError);
 const f=creatureFixture(new URLSearchParams('fixture=dual&fixtureTime=100&fixtureAngle=-999'));
 assert.equal(f.time,2);assert.equal(f.angle,-Math.PI);
 assert.equal(fixtureFrames(f).at(-1).time,2);
});
test('fusion sequence preserves source then accepted target and supports exact final time',()=>{
 const f=creatureFixture(new URLSearchParams('fixture=dual-morph&fixtureTime=.333&fixturePose=charge')),a=fixtureFrames(f);
 assert.equal(a[0].progression.spit,5);assert.equal(a[1].progression.slobber,5);assert.equal(a[1].progression.shock,5);
 assert.equal(a.at(-1).time,.333);assert.equal(a.at(-1).cues.slapReach,1);
});

test('single weapon and passive fixtures cover configurable ranks without invalid snapshots',()=>{
 for(const name of ['spit','slappy','bubble','wiring'])for(let rank=1;rank<=5;rank++){
  const f=creatureFixture(new URLSearchParams('fixture='+name+'&fixtureRank='+rank));assert.deepEqual(f.progression,{[name]:rank});
 }
 const p=creatureFixture(new URLSearchParams('fixture=passives&fixtureRank=5'));assert.deepEqual(p.progression,{health:3,speed:3,attack:3});
});
