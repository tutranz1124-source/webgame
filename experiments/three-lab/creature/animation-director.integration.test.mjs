import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const base={time:1,dt:1/60,heading:0,progression:{spit:1},gait:{moving:false},cues:{spitRelease:1}};
test('legacy presentation remains unchanged when authoritative animation is absent',()=>{const p=samplePlayerPresentation(null,base);assert.equal(p.animation,undefined);assert.equal(p.state.director,undefined);assert.ok(p.attack.jaw[1]>1);});
test('authoritative animation overrides legacy attack cues rather than doubling them',()=>{const idle=samplePlayerPresentation(null,{...base,animation:{attacks:[]}});assert.equal(idle.animation.primary,'idle');assert.equal(idle.attack.jaw[1],1);const active=samplePlayerPresentation(idle.state,{...base,time:1.05,animation:{attacks:[{id:1,weapon:'spit',phase:'active',progress:0}]}});assert.equal(active.animation.primary,'active');assert.ok(active.attack.jaw[1]>1);assert.equal(active.animation.attacks[0].id,1);});
test('opt-in terminal path suppresses attack cues and keeps existing death ownership',()=>{const p=samplePlayerPresentation(null,{...base,defeated:true,runPhase:'defeat',animation:{attacks:[{id:1,weapon:'spit',phase:'active',progress:0}]}});assert.equal(p.animation.primary,'defeat');assert.equal(p.animation.cues.spitRelease,0);assert.equal(p.death.active,true);});
