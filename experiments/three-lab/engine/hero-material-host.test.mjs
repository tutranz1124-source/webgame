import test from 'node:test';
import assert from 'node:assert/strict';
import {heroMaterialsEnabled,createHeroMaterialEvidence} from './hero-material-host.mjs';
test('premium material mode requires explicit practice and G08',()=>{
 assert.equal(heroMaterialsEnabled(new URLSearchParams('practice=1&heroMaterials=1'),true),true);
 for(const [q,g] of [['heroMaterials=1',true],['practice=1&heroMaterials=1',false],['practice=1&heroMaterials=0',true]])assert.equal(heroMaterialsEnabled(new URLSearchParams(q),g),false);
});
test('material ownership persists across resets while observed pigment peak resets',()=>{
 const e=createHeroMaterialEvidence(),m={};assert.equal(e.track(m,{detailRevealStep:2}),m);assert.equal(e.owns(m),true);assert.equal(e.snapshot().minStep,2);
 e.track({}, {detailRevealStep:0,hit:1});e.track({}, {detailRevealStep:0,reduced:true});assert.equal(e.snapshot().minStep,2);
 e.reset();assert.equal(e.snapshot().minStep,4);assert.equal(e.owns(m),true);assert.equal(e.owns({}),false);
});
