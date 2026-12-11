import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePilotImpactLinks as sample} from './animation/pilot-impact-links.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const c={id:1,bladeId:2,targetId:100,born:1,x:23,y:24,hpDamage:5,rank:3,bladeX:20,bladeY:21,bladeAngle:.4,impactId:7};
const hit={id:7,born:1,target:100,x:23,y:24,amount:5,kind:'slap',creature:'enemy'};
const h={id:1,attackId:15,rank:5,born:1,x:0,y:0,angle:0,length:290,halfWidth:22,targets:[{id:101,x:50,y:0,hpDamage:8,impactId:8},{id:102,x:80,y:0,hpDamage:0,impactId:null}]};
const electric={id:8,born:1,target:101,x:50,y:0,amount:8,kind:'electric',creature:'enemy'};
const attack={id:15,weapon:'bioelectricHorn',releasedAt:1,heading:Math.PI/2,phase:'active',progress:0};
const run=(old,extra={})=>sample(old,{time:1.01,enabled:true,chitin:[c],horn:[h],impacts:[hit,electric],attacks:[attack],...extra});
test('exact namespaces, historical blade geometry and accepted target matches remain distinct',()=>{
 const a=run(null),[contact]=a.links.contacts,[cast]=a.links.casts;
 assert.equal(contact.id,1);assert.equal(cast.id,1);assert.equal(cast.attackId,15);
 assert.equal(contact.rank,3);assert.equal(contact.bladeAngle,.4);assert.equal(contact.bladeX,20);
 assert.equal(contact.target.status,'matched');assert.equal(cast.attackStatus,'matched');
 assert.deepEqual(cast.targets.map(t=>t.status),['matched','no-hp-loss']);
 assert.ok(Object.isFrozen(cast.targets)&&Object.isFrozen(contact.target));
 assert.deepEqual(run(a.state).links,{contacts:[],casts:[]});
});
test('missing evicted impacts or snapshots remain missing; no reconstruction from same target',()=>{
 const a=run(null,{impacts:[{...hit,id:99},electric],attacks:[{...attack,id:16}]});
 assert.equal(a.links.contacts[0].target.status,'missing');
 assert.equal(a.links.casts[0].attackStatus,'missing');
 assert.equal(a.links.casts[0].targets[0].status,'matched');
});
test('wrong damage, kind, target, time, coordinates, or player impact never matches',()=>{
 for(const patch of [{amount:6},{kind:'electric'},{target:101},{born:.99},{x:25},{creature:'player'}]){
  const a=run(null,{impacts:[{...hit,...patch},electric]});
  assert.equal(a.links.contacts[0].target.status,'mismatch');
 }
 assert.equal(run(null,{attacks:[{...attack,heading:0}]}).links.casts[0].attackStatus,'mismatch');
 assert.equal(run(null,{attacks:[{...attack,weapon:'spit'}]}).links.casts[0].attackStatus,'mismatch');
});
test('duplicate IDs and cross-weapon claims fail closed independently of queue order',()=>{
 assert.equal(run(null,{chitin:[c,c]}).links.contacts.length,0);
 assert.equal(run(null,{impacts:[hit,hit,electric]}).links.contacts[0].target.status,'mismatch');
 const cast={...h,targets:[{...h.targets[0],impactId:7}]};
 const a=run(null,{horn:[cast]});
 assert.equal(a.links.contacts[0].target.status,'mismatch');assert.equal(a.links.casts[0].targets[0].status,'mismatch');
 assert.equal(run(null,{horn:[{...h,targets:[h.targets[0],h.targets[0]]}]}).links.casts.length,0);
});
test('rank, geometry, timestamps and lifecycle gates fail safely with no delayed replay',()=>{
 for(const patch of [{rank:6},{bladeId:5},{bladeX:NaN},{born:2},{hpDamage:-1}]){
  assert.equal(run(null,{chitin:[{...c,...patch}]}).links.contacts.length,0);
 }
 for(const gate of [{reduced:true},{quiet:true},{paused:true},{reset:true}]){
  const a=run(null,gate);assert.deepEqual(a.links,{contacts:[],casts:[]});
  assert.deepEqual(run(a.state).links,{contacts:[],casts:[]});
 }
 assert.deepEqual(run(null,{time:1.25}).links,{contacts:[],casts:[]});
 assert.equal(run(null,{enabled:false}).state,null);
 const a=run(null),b=run(a.state,{time:1.4,chitin:[{...c,id:2,born:1.39}],horn:[]});
 assert.deepEqual(b.links,{contacts:[],casts:[]});
});
test('rewind preserves consumed IDs, duplicate attack claims and unknown actor classes never match',()=>{
 const a=run(null),b=run(a.state,{time:.95,chitin:[],horn:[]});
 assert.deepEqual(b.links,{contacts:[],casts:[]});assert.deepEqual(run(b.state).links,{contacts:[],casts:[]});
 const other={...h,id:2,targets:[{id:103,x:90,y:0,hpDamage:0,impactId:null}]};
 assert.deepEqual(run(null,{horn:[h,other]}).links.casts.map(c=>c.attackStatus),['mismatch','mismatch']);
 assert.equal(run(null,{impacts:[{...hit,creature:undefined},electric]}).links.contacts[0].target.status,'mismatch');
});
test('pilot correlation is optional metadata, never a second pose or damage response',()=>{
 const frame={time:1.01,dt:1/60,heading:0,progression:{chitinBlades:3,bioelectricHorn:5},animation:{attacks:[attack]},chitinResponse:{receipts:[c]}};
 const legacy=samplePlayerPresentation(null,frame);
 const pilot=samplePlayerPresentation(null,{...frame,animation:{...frame.animation,pilotImpactLinks:{chitin:[c],horn:[h],impacts:[hit,electric]}}});
 assert.equal(legacy.pilotImpactLinks,undefined);assert.equal(pilot.pilotImpactLinks.contacts[0].target.status,'matched');
 for(const key of ['body','arms','attack','animation','combatStyle','chitinResponse','organMotion'])assert.deepEqual(pilot[key],legacy[key]);
});
