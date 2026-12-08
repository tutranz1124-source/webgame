import test from 'node:test';
import assert from 'node:assert/strict';
import { mutationLayers, previewRanks } from '../src/render/mutation-layers.ts';
test('base, upgraded and combined anatomy use deterministic layer order',()=>{
  assert.deepEqual(mutationLayers({spit:1,speed:0,health:0}).map(p=>p.key),['nib']);
  assert.deepEqual(mutationLayers({spit:2,speed:1,health:1}).map(p=>p.key),['legs','nib','skin','gland']);
  assert.ok(mutationLayers({spit:5,speed:3,health:3}).every(p=>p.scale<=1.12));
});
test('preview does not mutate actual ranks and recovery changes no layers',()=>{
  const p=Object.freeze({spit:1,speed:0,health:0});
  assert.deepEqual(previewRanks(p,'spit'),{spit:2,speed:0,health:0});
  assert.deepEqual(previewRanks(p,'recover'),p);
  assert.deepEqual(p,{spit:1,speed:0,health:0});
});
