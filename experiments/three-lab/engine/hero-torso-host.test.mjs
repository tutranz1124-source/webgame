import test from 'node:test';
import assert from 'node:assert/strict';
import {createHeroTorsoHost} from './hero-torso-host.mjs';
test('hero torso allocates one separate template only in explicit practice review',()=>{
 const unit={};let allocations=0,disposals=0;
 const THREE={SphereGeometry:class{constructor(...args){assert.deepEqual(args,[1,48,32]);allocations++;}dispose(){disposals++;}}};
 for(const [query,g08,expected] of [['heroTorso=1',true,'off'],['practice=1&heroTorso=1',false,'off'],['practice=1&heroTorso=2',true,'off'],['practice=1&heroTorso=0',true,'baseline'],['practice=1&heroTorso=1',true,'premium']]){
  const h=createHeroTorsoHost({params:new URLSearchParams(query),g08,THREE,unitGeometry:unit});
  assert.equal(h.heroDetail,expected==='premium');assert.equal(h.unitGeometry===unit,expected!=='premium');
  assert.deepEqual(h.snapshot({attributes:{position:{count:1617}},index:{count:8928}}),{mode:expected,vertices:1617,triangles:2976});
  h.dispose();h.dispose();
 }
 assert.equal(allocations,1);assert.equal(disposals,1);
});
