import test from 'node:test';
import assert from 'node:assert/strict';
import {selectLiveHumanoidPalette,pigmentSignature} from './humanoid-live-palette.mjs';
import {HUMANOID_PALETTES} from '../creature/hero-palette-study.mjs';
const flags='humanoidBiped=1&humanoidCombatReview=1&humanoidLiveArms=1&humanoidLiveHead=1&humanoidTalons=1';
test('explicit complete rig palette gate, no persisted skin identifiers',()=>{
 for(const id of Object.keys(HUMANOID_PALETTES)){const p=new URLSearchParams(flags+'&humanoidPalette='+id);const q=selectLiveHumanoidPalette(p,true,true);assert.equal(q.id,id);assert.equal(q.colors,HUMANOID_PALETTES[id]);assert.equal(selectLiveHumanoidPalette(p,false,true),null);assert.equal(selectLiveHumanoidPalette(p,true,false),null);for(const k of flags.split('&').map(s=>s.split('=')[0])){const missing=new URLSearchParams(p);missing.delete(k);assert.equal(selectLiveHumanoidPalette(missing,true,true),null);}}
 for(const id of ['base','predator','__proto__','constructor',''])assert.equal(selectLiveHumanoidPalette(new URLSearchParams(flags+'&humanoidPalette='+id),true,true),null);
 assert.equal(selectLiveHumanoidPalette(new URLSearchParams(flags),true,true),null);
});
test('bounded pigment signature reads actual selected vertex values',()=>{
 const p={count:4,getX:i=>i,getY:i=>i+.1,getZ:i=>i+.2};assert.deepEqual(pigmentSignature({attributes:{color:p}}),[[0,.1,.2],[1,1.1,1.2],[2,2.1,2.2],[3,3.1,3.2]]);assert.equal(pigmentSignature({attributes:{}}),null);
});
