import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePlayerPresentation,handFloorClearance} from './creature-presentation.mjs';
const input={time:1,dt:1/60,heading:0,progression:{slappy:3},gait:{moving:false},cues:{}};
test('style output is opt-in and melee offsets preserve anchored arm roots',()=>{const legacy=samplePlayerPresentation(null,input);assert.equal(legacy.combatStyle,undefined);const active=samplePlayerPresentation(null,{...input,animation:{attacks:[{id:1,weapon:'slappy',phase:'active',progress:1,heading:0}]}});assert.ok(active.combatStyle.stance.brace>0);assert.deepEqual(active.arms.map(a=>a.start),legacy.arms.map(a=>a.start));for(const arm of active.arms)assert.ok(handFloorClearance(arm,active.body).bottom>=-1e-8);});
test('reduced and terminal paths never contribute new style offsets',()=>{for(const extra of [{reduced:true},{defeated:true,runPhase:'defeat'}]){const p=samplePlayerPresentation(null,{...input,...extra,animation:{attacks:[{id:1,weapon:'slappy',phase:'active',progress:1}]}});assert.equal(p.combatStyle.stance.brace,0);assert.deepEqual(p.combatStyle.body,{y:0,pitch:0,roll:0});}});
