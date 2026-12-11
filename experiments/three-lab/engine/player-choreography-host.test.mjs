import test from 'node:test';
import assert from 'node:assert/strict';
import {playerChoreographyRequested as requested,playerChoreographyActive as active} from './player-choreography-host.mjs';
test('player choreography requires explicit practice, G08 and director',()=>{
 for(const [query,g,d,expect] of [['practice=1&playerChoreography=1',true,true,true],['playerChoreography=1',true,true,false],['practice=1&playerChoreography=1',false,true,false],['practice=1&playerChoreography=1',true,false,false],['practice=1',true,true,false]])assert.equal(requested(new URLSearchParams(query),g,d),expect);
});
test('only installed Chitin/Horn ranks activate pilot; no other direct cast or reduced motion',()=>{
 for(const rank of [1,3,5])for(const id of ['chitinBlades','bioelectricHorn'])assert.equal(active(true,{[id]:rank},false),true);
 assert.equal(active(true,{chitinBlades:1,bioelectricHorn:3},false),true);
 for(const p of [{},{chitinBlades:0},{bioelectricHorn:6},{chitinBlades:1,acidTrail:1},{bioelectricHorn:1,parasiteSeeds:1},{bioelectricHorn:1,toxicGlands:1}])assert.equal(active(true,p,false),false);
 assert.equal(active(false,{chitinBlades:1},false),false);assert.equal(active(true,{chitinBlades:1},true),false);
});
