import test from 'node:test';
import assert from 'node:assert/strict';
import {STAGES,stageEncounter,stageRules} from '../src/core/stages.ts';
import {encounterBand} from '../src/core/encounters.ts';
import {bossStatus} from '../src/core/boss-director.ts';
import {createRunDescriptor,encodeRunDescriptor,decodeRunDescriptor} from '../src/core/run-descriptor.ts';
test('laboratory preserves legacy pacing; containment is an explicit authored variant',()=>{for(const t of [0,89,90,164,165,239,240,480])assert.deepEqual(stageEncounter('laboratory',t),encounterBand(t));assert.ok(stageEncounter('containment',90).interval<stageEncounter('laboratory',90).interval);assert.equal(STAGES.containment.bossHp,540);assert.equal(bossStatus(420,false,false,false,STAGES.containment.bossAppearAt),'waiting');assert.throws(()=>stageRules('unknown'),RangeError);});
test('splitter and stage flags survive descriptor round trip',()=>{const d=createRunDescriptor('chaos',true,true,{stage:'containment',splitters:true,bossLanes:true,seed:17});assert.deepEqual(decodeRunDescriptor(encodeRunDescriptor(d)),d);assert.equal(decodeRunDescriptor('MM1.standard.classic.00000000.00').rules.stage,'laboratory');assert.equal(decodeRunDescriptor('MM1.standard.classic.00000000.80').rules.tactics,true);});
