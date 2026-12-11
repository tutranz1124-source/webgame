import test from 'node:test';
import assert from 'node:assert/strict';
import {humanoidLiveTorsoEnabled} from './humanoid-live-torso.mjs';
test('live torso is practice-only, explicit, premium and Athletic; no ordinary activation',()=>{
 const p=new URLSearchParams('practice=1&humanoidLiveTorso=1'),a={heroDetail:true,heroForm:'athletic'};
 assert.equal(humanoidLiveTorsoEnabled(p,true,a),true);
 assert.equal(humanoidLiveTorsoEnabled(new URLSearchParams('humanoidLiveTorso=1'),true,a),false);
 assert.equal(humanoidLiveTorsoEnabled(new URLSearchParams('practice=1'),true,a),false);
 assert.equal(humanoidLiveTorsoEnabled(p,false,a),false);
 assert.equal(humanoidLiveTorsoEnabled(p,true,{...a,heroDetail:false}),false);
 assert.equal(humanoidLiveTorsoEnabled(p,true,{...a,heroForm:'classic'}),false);
});
