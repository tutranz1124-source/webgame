import test from 'node:test';
import assert from 'node:assert/strict';
import {pilotLinksEnabled,capturePilotBatches} from './pilot-links-host.mjs';
import {createChitinReader,chitinContract} from './chitin-blades-host.mjs';
import {createHornReader,hornContract} from './bioelectric-horn-host.mjs';
test('pilot receipt routing requires explicit practice and director',()=>{
 const p=new URLSearchParams('practice=1&pilotImpactLinks=1');
 assert.equal(pilotLinksEnabled(p,true,true),true);assert.equal(pilotLinksEnabled(p,true,false),false);assert.equal(pilotLinksEnabled(p,false,true),false);assert.equal(pilotLinksEnabled(new URLSearchParams('pilotImpactLinks=1'),true,true),false);
});
test('capture returns original arrays with exactly one enabled drain; off performs none',()=>{
 const calls=[],impacts=[{id:1}],chitin=[{id:2}],horn=[{id:3}],sim={drainImpacts(){calls.push('i');return impacts},drainChitinCues(){calls.push('c');return chitin},drainHornCues(){calls.push('h');return horn}};
 assert.equal(capturePilotBatches(sim),undefined);assert.deepEqual(calls,[]);
 const b=capturePilotBatches(sim,{enabled:true,chitin:true,horn:true});assert.equal(b.impacts,impacts);assert.equal(b.chitin,chitin);assert.equal(b.horn,horn);assert.deepEqual(calls,['i','c','h']);
 calls.length=0;assert.deepEqual(capturePilotBatches(sim,{enabled:true}),{impacts,chitin:[],horn:[]});assert.deepEqual(calls,['i']);
});
test('explicit empty and supplied batches never trigger a second reader drain; undefined preserves legacy',()=>{
 const cr=createChitinReader(chitinContract(r=>({count:2+Math.floor((r-1)/2),radius:106+3*(r-1)}),{contactRadius:27}));
 const hr=createHornReader(hornContract(()=>({length:250,halfWidth:22}),{maxTargets:3}));
 let c=0,h=0;
 const sim={elapsed:1,progression:{chitinBlades:1},chitinBladeSnapshots:[{id:1,x:106,y:0,angle:0,radius:106,contactRadius:27},{id:2,x:-106,y:0,angle:Math.PI,radius:106,contactRadius:27}],drainChitinCues(){c++;return []},drainHornCues(){h++;return []}};
 const contact={id:1,bladeId:1,targetId:2,born:1,x:106,y:0,hpDamage:4,rank:1,impactId:8};
 const cast={id:1,born:1,x:0,y:0,angle:0,length:250,halfWidth:22,targets:[{id:2,x:106,y:0,hpDamage:3,impactId:9}],rank:1,attackId:4};
 cr.sample(sim,[]);hr.sample(sim,[]);cr.sample(sim,[contact]);hr.sample(sim,[cast]);assert.deepEqual([c,h],[0,0]);assert.equal(cr.snapshot().contacts[0].id,1);assert.equal(hr.snapshot()[0].id,1);assert.equal(contact.impactId,8);assert.equal(cast.targets[0].impactId,9);
 cr.sample(sim);hr.sample(sim);assert.deepEqual([c,h],[1,1]);sim.defeated=true;cr.sample(sim,[]);hr.sample(sim,[]);assert.deepEqual(cr.snapshot().contacts,[]);assert.deepEqual(hr.snapshot(),[]);assert.deepEqual([c,h],[1,1]);
});
