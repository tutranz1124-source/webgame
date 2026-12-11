import test from 'node:test';
import assert from 'node:assert/strict';
import {createMutationGrowthReader} from './mutation-growth-reader.mjs';
const fixture=()=>{const rows=[];const sim={elapsed:0,mutationReceipts:n=>({latestId:rows.length,gap:false,receipts:rows.slice(n)})};return {sim,add:changes=>rows.push({id:rows.length+1,at:sim.elapsed,changes})};};
test('raw reader retains nonpilot and consumed deltas and empty windows',()=>{
 const r=createMutationGrowthReader(),{sim,add}=fixture();
 assert.deepEqual(r.read(sim),{latestId:0,gap:true,receipts:[]});
 add([{id:'spit',from:3,to:0},{id:'neural',from:0,to:1}]);
 assert.deepEqual(r.read(sim),sim.mutationReceipts(0));
 assert.deepEqual(r.read(sim),{latestId:1,gap:false,receipts:[]});
});
test('run change, reset, rewind and malformed input fail closed',()=>{
 const r=createMutationGrowthReader(),a=fixture(),b=fixture();r.read(a.sim);a.add([]);
 assert.equal(r.read(a.sim).receipts.length,1);
 b.add([]);assert.deepEqual(r.read(b.sim),{latestId:1,gap:true,receipts:[]});
 r.reset();assert.equal(r.read(b.sim).gap,true);
 b.sim.elapsed=2;r.read(b.sim);b.sim.elapsed=1;b.add([]);assert.equal(r.read(b.sim).gap,true);
 b.sim.mutationReceipts=()=>null;assert.deepEqual(r.read(b.sim),{latestId:0,gap:true,receipts:[]});
 assert.equal(r.read({}),undefined);
});
