import test from 'node:test';import assert from 'node:assert/strict';
import {createRunHost} from './run-host.mjs';
import {createRunResult} from './run-result.mjs';
import {BRIDGEBOUND_V1 as R,BRIDGEBOUND_SKILLS as S} from '../src/core/bridgebound.ts';
test('actual run result only follows defeat, sums ordered contact receipts once and resets on retry',()=>{
 const nodes=new Map(),doc={getElementById(id){if(!nodes.has(id))nodes.set(id,{textContent:'',hidden:false});return nodes.get(id);}};
 const result=createRunResult(doc,R,S),receipts=[];
 const host=createRunHost({onStep(s,e){receipts.push(...e);result.consume(s,e);result.consume(s,e);},onState:s=>result.render(s)});
 result.render(null);assert.equal(nodes.get('run-result').hidden,true);
 const first=host.start(0,{scheduleFrames:false});host.setAutoEngage(false);
 for(let i=0;i<1800&&host.snapshot().status==='running';i++){
   host.advance(.1);
   if(host.snapshot().status==='running'){assert.equal(result.diagnostics(),null);assert.equal(nodes.get('run-result').hidden,true);}
 }
 const s=host.snapshot(),r=result.diagnostics();assert.equal(s.status,'defeat');assert.ok(r);
 assert.equal(nodes.get('run-result').hidden,false);assert.equal(r.runId,first.runId);
 assert.equal(r.tick,s.tick);assert.equal(r.cursor,host.diagnostics().cursor);assert.equal(r.kills,s.kills);assert.equal(r.xp,s.xp);assert.equal(r.level,s.level);
 const contacts=receipts.filter(e=>e.kind==='contact');
 assert.equal(r.dealt,contacts.filter(e=>e.sourceId===0&&e.targetId!==0).reduce((n,e)=>n+e.hpDamage,0));
 assert.equal(r.taken,contacts.filter(e=>e.targetId===0).reduce((n,e)=>n+e.hpDamage,0));
 assert.equal(r.blocked,contacts.filter(e=>e.targetId===0).reduce((n,e)=>n+e.mitigatedDamage,0));
 assert.ok(r.taken>0);assert.ok(Object.isFrozen(r));assert.ok(Object.isFrozen(r.skills));
 assert.equal(host.advance(.1),0);assert.equal(result.diagnostics(),r);
 host.end();assert.equal(result.diagnostics(),null);assert.equal(nodes.get('run-result').hidden,true);
 const fresh=host.start(0,{scheduleFrames:false});assert.notEqual(fresh.runId,first.runId);assert.equal(result.diagnostics(),null);
 assert.equal(nodes.get('run-result').hidden,true);host.dispose();
});

for(const [seed,element] of [[1,'fire'],[0,'earth']])test('actual '+element+' upgraded defeat, exact contribution totals and stale retry intents',()=>{
 const nodes=new Map(),doc={getElementById(id){if(!nodes.has(id))nodes.set(id,{textContent:'',hidden:false});return nodes.get(id);}};
 const result=createRunResult(doc,R,S),receipts=[];
 const h=createRunHost({onStep(s,e){receipts.push(...e);result.consume(s,e);result.consume(s,e);},onState:s=>result.render(s)});
 try{
 const first=h.start(seed,{scheduleFrames:false});
 for(let i=0;i<36000&&h.snapshot().status==='running';i++){
   const s=h.snapshot(),skill=s.skills.find(k=>k.available&&['doubleStrike','ironGuard','resonantImpact'].includes(k.id));
   h.setAutoEngage(s.tick<10800);
   if(skill)assert.equal(h.requestPurchase(s.runId,skill.id),true);
   if(s.attunementAvailable)assert.equal(h.requestAttunement(s.runId,element),true);
   assert.equal(h.advance(R.tickSeconds),1);
   if(h.snapshot().status==='running')assert.equal(result.diagnostics(),null);
 }
 const terminal=h.snapshot(),r=result.diagnostics();
 assert.equal(terminal.status,'defeat');assert.ok(r);assert.equal(r.element,element);
 assert.equal(r.runId,first.runId);assert.equal(r.cursor,h.diagnostics().cursor);
 assert.equal(r.tick,terminal.tick);assert.equal(r.kills,terminal.kills);assert.equal(r.xp,terminal.xp);
 assert.equal(r.skills.length,3);assert.equal(terminal.signature.charge,0);
 const sum=(predicate,key)=>receipts.filter(predicate).reduce((n,e)=>n+e[key],0);
 const incoming=e=>e.kind==='contact'&&e.targetId===0;
 assert.equal(r.dealt,sum(e=>e.kind==='contact'&&e.sourceId===0&&e.targetId!==0,'hpDamage'));
 assert.equal(r.secondary,sum(e=>e.kind==='elementDamage'&&e.sourceId===0,'hpDamage'));
 assert.equal(r.signatureDamage,sum(e=>e.kind==='signatureDamage'&&e.sourceId===0,'hpDamage'));
 assert.equal(r.signatureReleases,receipts.filter(e=>e.kind==='signatureReleased').length);
 assert.ok(r.signatureDamage>0&&r.signatureReleases>0);
 assert.equal(r.taken,sum(incoming,'hpDamage'));assert.equal(r.taken,R.player.hp);
 assert.equal(r.blocked,sum(incoming,'mitigatedDamage'));
 assert.equal(r.guard,sum(incoming,'guardMitigation'));assert.equal(r.ward,sum(incoming,'earthMitigation'));
 assert.equal(r.blocked,r.guard+r.ward);assert.equal(r.totalDamage,r.dealt+r.secondary+r.signatureDamage);
 if(element==='fire'){assert.ok(r.secondary>0);assert.equal(r.ward,0);}
 else {assert.equal(r.secondary,0);assert.ok(r.ward>0);}
 for(const key of ['totalDamage','guard','ward','secondary','signatureDamage','signatureReleases'])assert.equal(nodes.get('result-'+key).textContent,String(r[key]));
 assert.equal(receipts.filter(e=>e.kind==='defeat').length,1);
 const fatal=receipts.find(e=>e.kind==='contact'&&e.targetId===0&&e.result==='fatal');assert.ok(fatal);
 assert.ok(!receipts.some(e=>e.kind==='signatureCharged'&&e.originEventId===fatal.eventId));
 for(const reason of ['blur','hidden','manual']){
   h.setPause(reason,true);assert.deepEqual(h.snapshot(),terminal);assert.equal(result.diagnostics(),r);
   assert.equal(h.advance(R.tickSeconds),0);h.setPause(reason,false);assert.deepEqual(h.snapshot(),terminal);
 }
 for(let i=0;i<300;i++)assert.equal(h.advance(R.tickSeconds),0);
 assert.equal(result.diagnostics(),r);assert.deepEqual(h.snapshot(),terminal);
 h.end();const fresh=h.start(seed,{scheduleFrames:false});
 assert.notEqual(fresh.runId,first.runId);assert.equal(result.diagnostics(),null);assert.equal(nodes.get('run-result').hidden,true);
 assert.equal(fresh.signature,null);assert.equal(fresh.element,null);assert.equal(h.diagnostics().cursor,0);
 let checkedSkill=false,checkedElement=false;
 for(let i=0;i<7200&&h.snapshot().status==='running';i++){
   const s=h.snapshot(),skill=s.skills.find(k=>k.available&&k.id!=='resonantImpact');
   if(skill){assert.equal(h.requestPurchase(first.runId,skill.id),false);checkedSkill=true;assert.equal(h.requestPurchase(s.runId,skill.id),true);}
   if(s.attunementAvailable){assert.equal(h.requestAttunement(first.runId,element),false);assert.equal(h.requestAttunement(s.runId,element),true);h.advance(R.tickSeconds);checkedElement=true;break;}
   h.advance(R.tickSeconds);
 }
 assert.ok(checkedSkill&&checkedElement);assert.equal(h.snapshot().element,element);assert.equal(result.diagnostics(),null);
 console.log('G15_D20_RESULT',JSON.stringify(r));
 }finally{h.dispose();}
});
