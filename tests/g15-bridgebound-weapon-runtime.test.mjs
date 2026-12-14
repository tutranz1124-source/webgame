import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_GUARDIAN} from '../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster,previewWeaponTargets} from '../src/core/bridgebound-weapon-roster.ts';
function run(id,seed,limit=18000){
 const sim=new BridgeboundRun('weapon-'+seed,seed,'breach','riposte','viabilityTrial','momentumTrial','none',id);
 const w=roster[id],attacks=new Map(),windows=new Map(),active=new Set(),hp=new Map(),dead=new Set(),receipts=new Map();
 let xp=0,taken=0,contact=0,multi=0,starts=0,empty=0,cursor=0,interrupts=0;
 for(let i=0;i<limit;i++){
  const p=sim.snapshot();
  const es=sim.step({autoEngage:true,...(id==='warGauntlets'?{}:{purchase:{runId:p.runId,skillId:'doubleStrike'},attune:{runId:p.runId,element:'fire'}})});
  const q=sim.snapshot();
  assert.equal(q.weaponId,id);assert.equal(q.tick,p.tick+1);
  if(id!=='warGauntlets'){assert.equal(q.skills.length,0);assert.equal(q.elements.length,0);assert.equal(q.element,null);assert.equal(q.availableSkillPoints,q.earnedSkillPoints);}
  const before=new Map(p.creatures.map(a=>[a.id,a]));
  for(const e of es){
   assert.equal(e.eventId,++cursor);assert.equal(e.tick,q.tick);receipts.set(e.eventId,e);
   if(e.kind==='ingress'&&e.state==='active'){
    const a=q.creatures.find(a=>a.id===e.actorId);active.add(e.actorId);hp.set(e.actorId,a?.maxHp??before.get(e.actorId)?.maxHp??36);
   }
   if(e.kind==='attackStarted'&&e.sourceId===0){
    const a=e.attack;attacks.set(a.id,a);starts++;assert.equal(a.definitionId,w.attackId);assert.equal(a.contactTick-a.startTick,w.windup);assert.equal(a.endTick-a.startTick,w.duration);
    if(id!=='warGauntlets'){assert.equal(a.weaponId,id);assert.equal(a.hand,null);assert.equal(a.windows.length,1);}
   }
   if(e.kind==='contact'&&e.sourceId===0){
    const a=attacks.get(e.attackId);assert.ok(a);assert.equal(e.tick,a.contactTick);assert.equal(e.definitionId,w.attackId);
    const key=e.attackId+'/'+e.windowId;const group=windows.get(key)??new Set();assert.ok(!group.has(e.targetId));group.add(e.targetId);windows.set(key,group);assert.ok(group.size<=w.maxTargets);
    if(group.size===2)multi++;
    if(e.result!=='miss'){
     assert.ok(active.has(e.targetId)&&!dead.has(e.targetId));const prior=hp.get(e.targetId);assert.ok(prior>0);
     assert.equal(e.hpDamage,Math.min(prior,w.damage+e.recoveryBonus));assert.equal(e.targetHp,prior-e.hpDamage);hp.set(e.targetId,e.targetHp);contact++;
     const dx=e.targetPosition.x-e.sourcePosition.x,dy=e.targetPosition.y-e.sourcePosition.y,d=Math.hypot(dx,dy);
     assert.ok(d<=w.reach+1e-9);assert.ok(d===0||(dx/d)*a.heading.x+(dy/d)*a.heading.y>=w.arcCos-1e-9);
    }else assert.equal(e.hpDamage,0);
   }
   if(e.kind==='contact'&&e.targetId===0)taken+=e.hpDamage;
   if(e.kind==='attackInterrupted'){interrupts++;assert.ok(id==='warGauntlets'||id==='warhammer');}
   if(e.kind==='kill'){assert.ok(active.has(e.actorId)&&!dead.has(e.actorId));assert.equal(hp.get(e.actorId),0);assert.equal(receipts.get(e.causeEventId)?.result,'fatal');dead.add(e.actorId);xp+=e.xp;}
   assert.ok(!['skillPurchased','elementSelected','signatureDamage','elementDamage'].includes(e.kind));
  }
  assert.equal(q.xp,xp);assert.equal(q.kills,dead.size);assert.equal(q.player.hp,100-taken);assert.ok(q.creatures.length<=8);
  if(q.creatures.length===0)empty++;
  if(q.status!=='running'){sim.setPaused(true);assert.deepEqual(sim.step(),[]);assert.deepEqual(sim.snapshot(),q);break;}
 }
 const q=sim.snapshot();return {id,seed,tick:q.tick,hp:q.player.hp,xp,contact,multi,starts,interrupts,emptyFraction:empty/q.tick,status:q.status};
}
test('default and explicit gauntlets preserve same deterministic run and fail closed on invalid weapons',()=>{
 const a=new BridgeboundRun('same',0,'breach','riposte','viabilityTrial','momentumTrial'),b=new BridgeboundRun('same',0,'breach','riposte','viabilityTrial','momentumTrial','none','warGauntlets');
 assert.deepEqual(a.snapshot(),b.snapshot());
 for(let i=0;i<12000;i++){assert.deepEqual(a.step(),b.step());assert.deepEqual(a.snapshot(),b.snapshot());}
 for(const id of ['constructor','__proto__','spit',null])assert.throws(()=>new BridgeboundRun('bad',0,'steady','classic','baseline','baseline','none',id),RangeError);
});
test('six native rank-one weapons produce authoritative receipts, real XP and bounded targets',()=>{
 const rows=[];for(const id of Object.keys(roster))for(const seed of [0,1,2])rows.push(run(id,seed));
 assert.equal(rows.length,18);for(const id of Object.keys(roster))assert.ok(rows.filter(r=>r.id===id).every(r=>r.starts>0&&r.contact>0&&r.xp>0));
 assert.ok(rows.some(r=>r.multi>0),'at least one real cleave window should hit multiple actors');
 console.log('G15_WEAPON_RUNTIME',JSON.stringify(rows));
});
