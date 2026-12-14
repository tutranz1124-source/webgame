import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_GUARDIAN} from '../src/core/bridgebound.ts';
test('finale is explicit and does not change default snapshots',()=>{
 const a=new BridgeboundRun('same',0,'breach','riposte','viabilityTrial','momentumTrial');
 const b=new BridgeboundRun('same',0,'breach','riposte','viabilityTrial','momentumTrial','none');
 assert.deepEqual(a.snapshot(),b.snapshot());
 for(let i=0;i<3600;i++){assert.deepEqual(a.step(),b.step());assert.deepEqual(a.snapshot(),b.snapshot());}
 for(const invalid of ['bad','constructor',null])assert.throws(()=>new BridgeboundRun('bad',0,'breach','riposte','viabilityTrial','momentumTrial',invalid),RangeError);
 assert.throws(()=>new BridgeboundRun('bad',0,'steady','classic','baseline','baseline','guardianPractice'),RangeError);
});
function simulate(seed,profile){
 const run=new BridgeboundRun('guardian-'+seed,seed,'breach','riposte','viabilityTrial','momentumTrial',profile);
 let cursor=0,xp=0,damage=0,guardian=null,guardianHp=0,active=false,victory=0,defeat=0,admissions=0,kills=0;
 const history=new Map();
 for(let i=0;i<(profile==='guardianPractice'?12000:60000);i++){
  const p=run.snapshot(),skill=['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>p.skills.some(s=>s.id===id&&s.available));
  const es=run.step({autoEngage:true,...(skill?{purchase:{runId:p.runId,skillId:skill}}:p.attunementAvailable?{attune:{runId:p.runId,element:'fire'}}:{})});
  const q=run.snapshot();
  for(const e of es){
   assert.equal(e.eventId,++cursor);assert.equal(e.tick,q.tick);history.set(e.eventId,e);
   if(e.kind==='guardianBreach'){assert.equal(guardian,null);guardian=e.actorId;guardianHp=BRIDGEBOUND_GUARDIAN.hp;assert.ok(e.tick>=p.finale.eligibleTick);assert.equal(p.creatures.length,0);}
   if(e.kind==='ingress'&&e.actorId===guardian){if(e.state==='active'){active=true;admissions++;}if(e.state==='aborted'){guardian=null;active=false;}}
   if(e.kind==='contact'&&e.targetId===0)damage+=e.hpDamage;
   if((e.kind==='contact'&&e.targetId===guardian)||(e.kind==='elementDamage'&&e.actorId===guardian)||(e.kind==='signatureDamage'&&e.actorId===guardian)){assert.ok(active);guardianHp-=e.hpDamage;assert.equal(e.targetHp,guardianHp);}
   if(e.kind==='kill'){xp+=e.xp;kills++;if(e.actorId===guardian){assert.equal(guardianHp,0);assert.equal(e.xp,BRIDGEBOUND_GUARDIAN.xp);}}
   if(e.kind==='victory'){victory++;assert.equal(e.actorId,guardian);assert.equal(guardianHp,0);assert.equal(history.get(e.eventId-1)?.kind,'kill');assert.equal(history.get(e.causeEventId)?.result,'fatal');assert.equal(es.at(-1),e);}
   if(e.kind==='defeat')defeat++;
  }
  assert.equal(q.xp,xp);assert.equal(q.kills,kills);assert.equal(q.player.hp,100-damage);assert.ok(q.creatures.length<=8);
  if(q.status!=='running'){assert.equal(victory,q.status==='victory'?1:0);assert.equal(defeat,q.status==='defeat'?1:0);run.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),q);break;}
 }
 const q=run.snapshot();return {seed,profile,tick:q.tick,status:q.status,hp:q.player.hp,guardianHp,admissions,victory,xp};
}
test('practice and earned late-run finale use actual ingress, receipts and terminal outcomes',()=>{
 const rows=[];for(const profile of ['guardianPractice','guardianTrial'])for(const seed of [0,1,2])rows.push(simulate(seed,profile));
 assert.ok(rows.filter(r=>r.profile==='guardianPractice').every(r=>r.admissions===1&&r.status!=='running'));
 assert.ok(rows.some(r=>r.victory===1));
 console.log('G15_GUARDIAN_TRIAL',JSON.stringify(rows));
});
