import test from 'node:test';
import assert from 'node:assert/strict';
import {CombatContributions,CONTRIBUTION_IDS} from '../src/core/combat-contributions.ts';
test('actual accepted HP loss, hits and kills conserve across independent sources',()=>{
 const l=new CombatContributions();l.record('chitinBlades',12,false);l.record('bioelectricHorn',5,true);l.record('environment',10,true);l.record('serratedTissue',.5,false);
 l.record('chitinBlades',0,true);l.record('spit',NaN,true);l.record('spit',-1,false);
 const s=l.snapshot();assert.deepEqual(s.total,{hpDamage:27.5,hits:4,kills:2});
 assert.deepEqual(s.bySource.chitinBlades,{hpDamage:12,hits:1,kills:0});assert.equal(s.bySource.spit,undefined);
 assert.equal(Object.values(s.bySource).reduce((n,x)=>n+x.kills,0),s.total.kills);
 assert.ok(Object.isFrozen(s)&&Object.isFrozen(s.total)&&Object.isFrozen(s.bySource)&&Object.isFrozen(s.bySource.chitinBlades));
 l.record('chitinBlades',8,true);assert.equal(s.total.hpDamage,27.5);assert.equal(l.snapshot().bySource.chitinBlades.hpDamage,20);
});
test('bounded canonical source catalog and explicit unattributed bucket',()=>{
 const l=new CombatContributions();for(let i=0;i<1000;i++)l.record('unknown-'+i,1,false);
 assert.deepEqual(l.snapshot().bySource,{unattributed:{hpDamage:1000,hits:1000,kills:0}});
 assert.equal(new Set(CONTRIBUTION_IDS).size,CONTRIBUTION_IDS.length);
 for(const id of CONTRIBUTION_IDS)l.record(id,1,true);
 assert.equal(Object.keys(l.snapshot().bySource).length,CONTRIBUTION_IDS.length);
});
