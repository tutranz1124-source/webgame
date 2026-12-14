import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_GUARDIAN,BRIDGEBOUND_GUARDIAN_PATTERNS} from '../src/core/bridgebound.ts';
function simulate(seed,profile){
 const run=new BridgeboundRun('guardian-'+seed,seed,'breach','riposte','viabilityTrial','momentumTrial',profile);
 const attacks=new Map(),patterns=new Set();let cursor=0,xp=0,damage=0,guardian=null,guardianHp=0,active=false,victory=0,defeat=0,admissions=0,kills=0;
 const history=new Map();
 for(let i=0;i<(profile==='guardianPatternPractice'?12000:60000);i++){
  const p=run.snapshot(),skill=['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>p.skills.some(s=>s.id===id&&s.available));
  const es=run.step({autoEngage:true,...(skill?{purchase:{runId:p.runId,skillId:skill}}:p.attunementAvailable?{attune:{runId:p.runId,element:'fire'}}:{})});
  const q=run.snapshot();
  for(const e of es){
   assert.equal(e.eventId,++cursor);assert.equal(e.tick,q.tick);history.set(e.eventId,e);
   if(e.kind==='guardianBreach'){assert.equal(guardian,null);guardian=e.actorId;guardianHp=BRIDGEBOUND_GUARDIAN.hp;assert.ok(e.tick>=p.finale.eligibleTick);assert.equal(p.creatures.length,0);}
   if(e.kind==='ingress'&&e.actorId===guardian){if(e.state==='active'){active=true;admissions++;}if(e.state==='aborted'){guardian=null;active=false;}}
   if(e.kind==='attackStarted'&&e.sourceId===guardian){
    const a=e.attack,pattern=guardianHp*2>BRIDGEBOUND_GUARDIAN.hp?'heavy':'quick',rules=BRIDGEBOUND_GUARDIAN_PATTERNS[pattern];
    assert.equal(a.guardianPattern,pattern);assert.equal(a.contactTick-a.startTick,rules.windup);assert.equal(a.endTick-a.startTick,rules.duration);assert.equal(a.windows[0].damage,rules.damage);
    attacks.set(a.id,a);patterns.add(pattern);
   }
   if(e.kind==='contact'&&e.sourceId===guardian){const a=attacks.get(e.attackId);assert.ok(a);assert.equal(e.tick,a.contactTick);assert.ok(e.hpDamage+e.mitigatedDamage<=a.windows[0].damage);}
   if(e.kind==='contact'&&e.targetId===0)damage+=e.hpDamage;
   if((e.kind==='contact'&&e.targetId===guardian)||(e.kind==='elementDamage'&&e.actorId===guardian)||(e.kind==='signatureDamage'&&e.actorId===guardian)){assert.ok(active);guardianHp-=e.hpDamage;assert.equal(e.targetHp,guardianHp);}
   if(e.kind==='kill'){xp+=e.xp;kills++;if(e.actorId===guardian){assert.equal(guardianHp,0);assert.equal(e.xp,BRIDGEBOUND_GUARDIAN.xp);}}
   if(e.kind==='victory'){victory++;assert.equal(e.actorId,guardian);assert.equal(guardianHp,0);assert.equal(history.get(e.eventId-1)?.kind,'kill');assert.equal(history.get(e.causeEventId)?.result,'fatal');assert.equal(es.at(-1),e);}
   if(e.kind==='defeat')defeat++;
  }
  for(const actor of q.creatures)if(actor.guardian&&actor.attack){const a=attacks.get(actor.attack.id);assert.ok(a);assert.equal(actor.attack.guardianPattern,a.guardianPattern);assert.equal(actor.attack.contactTick,a.contactTick);assert.equal(actor.attack.endTick,a.endTick);}
  assert.equal(q.xp,xp);assert.equal(q.kills,kills);assert.equal(q.player.hp,100-damage);assert.ok(q.creatures.length<=8);
  if(q.status!=='running'){assert.equal(victory,q.status==='victory'?1:0);assert.equal(defeat,q.status==='defeat'?1:0);run.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),q);break;}
 }
 const q=run.snapshot();return {seed,profile,tick:q.tick,status:q.status,hp:q.player.hp,guardianHp,admissions,victory,xp,patterns:[...patterns]};
}
test('guardian heavy and quick patterns lock timing at commitment and preserve receipt-backed terminal state',()=>{
 const rows=[];for(const profile of ['guardianPatternPractice','guardianPatternTrial'])for(const seed of [0,1,2])rows.push(simulate(seed,profile));
 assert.ok(rows.filter(r=>r.profile==='guardianPatternPractice').every(r=>r.admissions===1&&r.status!=='running'));
 assert.ok(rows.some(r=>r.patterns.includes('heavy')));assert.ok(rows.some(r=>r.patterns.includes('quick')));
 console.log('G15_GUARDIAN_PATTERNS',JSON.stringify(rows));
});
