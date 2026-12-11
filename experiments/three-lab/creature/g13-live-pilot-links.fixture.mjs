import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const start=()=>{const s=new VisualCombat(true,new GoldWallet(),true,false,{chitinBlades:true,bioelectricHorn:true},true,true);s.setPause('start',false);s.progression.spit=0;s.spawnTimer=1000;return s;};
const enemy=(id,x,hp=100)=>({id,x,y:600,hp});
const frame=(s,events,extra={})=>({time:s.elapsed,dt:1/60,heading:0,progression:s.progression,
 animation:{attacks:s.playerAttackSnapshots,pilotImpactLinks:events,heroWeightTransfer:true,directChoreography:true,...extra},
 chitinResponse:{receipts:events.chitin}});
const drain=s=>({chitin:s.drainChitinCues(),horn:s.drainHornCues(),impacts:s.drainImpacts()});
test('actual core Chitin and Horn receipts match exact B presentation geometry and accepted HP impacts',()=>{
 const s=start();s.progression.chitinBlades=3;s.progression.bioelectricHorn=3;
 const blade=s.chitinBladeSnapshots[0];s.enemies.push(enemy(100,blade.x+2,5));
 s.updateChitinBlades(0);
 s.enemies.push(enemy(101,650,10),enemy(102,700),enemy(103,750));
 s.updateBioelectricHorn();
 const events=drain(s);
 assert.ok(events.chitin.length>0&&events.horn.length>0&&events.impacts.length>0);
 assert.deepEqual(drain(s),{chitin:[],horn:[],impacts:[]});
 const original=JSON.stringify(events),hp=s.enemies.map(e=>e.hp),kills=s.kills;
 // The historical rank must remain distinct from an accepted current rank edit.
 s.progression.chitinBlades=5;s.progression.bioelectricHorn=5;
 const input=frame(s,events),p=samplePlayerPresentation(null,input);
 assert.equal(p.pilotImpactLinks.contacts.length,events.chitin.length);
 assert.equal(p.pilotImpactLinks.casts.length,events.horn.length);
 for(const c of p.pilotImpactLinks.contacts){
  const raw=events.chitin.find(x=>x.id===c.id);
  assert.equal(c.rank,raw.rank);assert.equal(c.bladeX,raw.bladeX);assert.equal(c.bladeY,raw.bladeY);assert.equal(c.bladeAngle,raw.bladeAngle);
  assert.equal(c.target.status,raw.hpDamage>0?'matched':'no-hp-loss');
  assert.equal(c.target.hpDamage,raw.hpDamage);
 }
 for(const c of p.pilotImpactLinks.casts){
  const raw=events.horn.find(x=>x.id===c.id);
  assert.equal(c.rank,raw.rank);assert.equal(c.attackId,raw.attackId);
  assert.equal(c.attackStatus,'matched');assert.equal(c.angle,raw.angle);assert.equal(c.length,raw.length);assert.equal(c.halfWidth,raw.halfWidth);
  assert.deepEqual(c.targets.map(t=>t.status),raw.targets.map(t=>t.hpDamage>0?'matched':'no-hp-loss'));
 }
 assert.equal(p.heroWeightTransfer.load,1);
 const repeat=samplePlayerPresentation(p.state,input);
 assert.deepEqual(repeat.pilotImpactLinks,{contacts:[],casts:[]});
 assert.equal(JSON.stringify(events),original);assert.deepEqual(s.enemies.map(e=>e.hp),hp);assert.equal(s.kills,kills);
});
test('actual shield-only contact is acknowledged without inventing a health impact or replay',()=>{
 for(const weapon of ['chitinBlades','bioelectricHorn']){
  const s=start();s.progression[weapon]=1;
  s.enemies.push({...enemy(100,706),shield:{sourceId:999,hp:100,expiresAt:10}});
  if(weapon==='chitinBlades')s.updateChitinBlades(0);else s.updateBioelectricHorn();
  const events=drain(s);assert.deepEqual(events.impacts,[]);
  const input=frame(s,events),p=samplePlayerPresentation(null,input);
  const target=weapon==='chitinBlades'?p.pilotImpactLinks.contacts[0].target:p.pilotImpactLinks.casts[0].targets[0];
  assert.equal(target.status,'no-hp-loss');assert.equal(target.hpDamage,0);assert.equal(target.impactId,null);
  const quiet=samplePlayerPresentation(null,{...input,reduced:true});
  assert.deepEqual(quiet.pilotImpactLinks,{contacts:[],casts:[]});
  assert.deepEqual(samplePlayerPresentation(quiet.state,input).pilotImpactLinks,{contacts:[],casts:[]});
 }
});
test('actual bounded impact queue eviction preserves historical Chitin receipt without fabricating a match',()=>{
 const s=start();s.progression.chitinBlades=1;
 const blade=s.chitinBladeSnapshots[0],victim=enemy(100,blade.x+2);
 s.enemies.push(victim);s.updateChitinBlades(0);
 // Real nonlethal core hits fill the separate bounded impact queue.
 for(let i=0;i<128;i++){
  const e=enemy(1000+i,800);s.enemies.push(e);
  s.hit(e,1,s.position,'slap');
 }
 const events=drain(s);
 assert.equal(events.chitin.length,1);
 assert.equal(events.horn.length,0);
 assert.equal(events.impacts.length,128);
 const receipt=events.chitin[0];
 assert.ok(receipt.hpDamage>0&&Number.isSafeInteger(receipt.impactId));
 assert.ok(events.impacts.every(e=>e.id!==receipt.impactId));
 assert.ok(events.impacts.every(e=>e.kind==='slap'&&e.amount===1));
 const original=JSON.stringify(events),hp=s.enemies.map(e=>e.hp),kills=s.kills;
 const input=frame(s,events),p=samplePlayerPresentation(null,input);
 assert.equal(p.pilotImpactLinks.contacts.length,1);
 const contact=p.pilotImpactLinks.contacts[0];
 assert.equal(contact.id,receipt.id);
 assert.equal(contact.target.targetId,receipt.targetId);
 assert.equal(contact.target.impactId,receipt.impactId);
 assert.equal(contact.target.hpDamage,receipt.hpDamage);
 assert.equal(contact.target.status,'missing');
 assert.deepEqual(samplePlayerPresentation(p.state,input).pilotImpactLinks,{contacts:[],casts:[]});
 assert.deepEqual(drain(s),{chitin:[],horn:[],impacts:[]});
 assert.equal(JSON.stringify(events),original);
 assert.deepEqual(s.enemies.map(e=>e.hp),hp);assert.equal(s.kills,kills);
});
