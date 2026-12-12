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
