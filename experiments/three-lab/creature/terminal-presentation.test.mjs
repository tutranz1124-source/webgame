import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const base={time:4,progression:{slobber:5,shock:2},cues:{slapReach:1,bubbleCharge:1},heading:0};
test('aftermath stays playable, settlement quiet but not victory',()=>{const a=samplePlayerPresentation(null,{...base,runPhase:'aftermath'}),b=samplePlayerPresentation(a.state,{...base,runPhase:'settlement'});assert.equal(a.arms[1].tension,1);assert.equal(b.arms[1].tension,0);assert.equal(b.terminal.active,false);assert.equal(b.death.active,false);});
test('confirmed victory moves the actual arm and attached gland',()=>{let p=samplePlayerPresentation(null,{...base,runPhase:'victory',runOutcome:'victory'});const first=p.arms[1].end[1];for(let i=0;i<6;i++)p=samplePlayerPresentation(p.state,{...base,runPhase:'victory',runOutcome:'victory',dt:.1});assert.ok(p.terminal.active&&p.arms[1].end[1]>first);assert.equal(p.attack.shockCharge,0);assert.equal(p.death.active,false);assert.deepEqual(p.glandPosition,[p.arms[1].end[0],p.arms[1].end[1]+p.arms[1].handRadius*.85,p.arms[1].end[2]]);});
test('defeat takes priority over inconsistent victory inputs',()=>{const p=samplePlayerPresentation(null,{...base,runPhase:'victory',runOutcome:'victory',defeated:true,reduced:true});assert.ok(p.death.done);assert.equal(p.terminal.active,false);assert.deepEqual(p.body.scale,p.death.bodyScale);});
test('abandoned is quiet but never death or celebration',()=>{const p=samplePlayerPresentation(null,{...base,runPhase:'abandoned',runOutcome:'abandoned'});assert.equal(p.death.active,false);assert.equal(p.terminal.active,false);assert.equal(p.arms[1].tension,0);});
test('restart clears completed victory',()=>{const p=samplePlayerPresentation(null,{...base,runPhase:'victory',runOutcome:'victory',reduced:true});assert.equal(samplePlayerPresentation(p.state,{...base,runPhase:'running',reset:true}).terminal.active,false);});

test('quiet settlement clears stale gait bounce and recoil',()=>{const p=samplePlayerPresentation(null,{...base,runPhase:'settlement',bounce:5,gaitRoll:.2,hitTilt:.3});assert.equal(p.body.y,0);assert.equal(p.body.roll,0);});
