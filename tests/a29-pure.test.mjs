import test from 'node:test';
import assert from 'node:assert/strict';
import {SPLITTER,reservedActorCount,splitPositions} from '../src/core/ecosystem.ts';
import {resolveFusion,sameFusion} from '../src/core/fusion.ts';
import {recentChallengeRecords} from '../src/core/codex-records.ts';
test('splitter reservation and bounded placement are deterministic',()=>{assert.equal(reservedActorCount([{hp:10},{hp:1,splitter:'parent'},{hp:0,splitter:'parent'},{hp:1,splitter:'child'}]),4);for(const x of [12,600,1788])for(const y of [12,600,1788])for(let id=0;id<8;id++){const p=splitPositions(x,y,id,1800,12);assert.equal(p.length,SPLITTER.children);assert.ok(p.every(q=>q.x>=12&&q.y>=12&&q.x<=1788&&q.y<=1788&&Object.isFrozen(q)));assert.deepEqual(p,splitPositions(x,y,id,1800,12));}});
test('malformed fusion preview never passes or throws',()=>{const f=resolveFusion({spit:3,bubble:3,slappy:0,wiring:0,shock:0},'spit','bubble',true);for(const other of [null,{},0,[],{recipe:f.recipe,inputs:null},{recipe:f.recipe,inputs:[null,null],result:{}}])assert.equal(sameFusion(f,other),false);assert.ok(sameFusion(f,JSON.parse(JSON.stringify(f))));});
test('stage-specific records exclude runs from other stages',()=>{const e={id:1,difficulty:'standard',challenge:'classic',outcome:'victory',elapsed:500,kills:20};const a={entries:[e,{...e,id:2,stage:'containment',elapsed:420,kills:40}]};assert.equal(recentChallengeRecords(a,'laboratory')[0].bestVictorySeconds,500);assert.equal(recentChallengeRecords(a,'containment')[0].bestVictorySeconds,420);});
