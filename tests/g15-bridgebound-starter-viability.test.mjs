import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {WEAPON_SKILL_TRIAL as catalog,weaponSkillRules,WEAPON_STARTER_TRIAL} from '../src/core/bridgebound-weapon-skills.ts';
function simulate(id,seed,opening,order){
 const run=new BridgeboundRun('skill-'+seed,seed,'breach','riposte','viabilityTrial','momentumTrial','none',id,'skillTrial',opening);
 const enabled=true,nodes=catalog[id],owned=new Set(),attacks=new Map(),receipts=new Map(),windows=new Map(),active=new Set(),dead=new Set(),hp=new Map(),bleeds=new Map();
 let firstPoint=null,firstBuy=null,fullBuild=null,empty=0,starts=0;let xp=0,taken=0,cursor=0,guard=0,followups=0,bleedDamage=0,multi=0,spent=0;
 for(let i=0;i<24000;i++){
  const p=run.snapshot(),next=order.map(j=>nodes[j]).find(n=>!owned.has(n.id)),available=enabled&&p.weaponSkills.find(n=>n.id===next?.id)?.available;
  const es=run.step({autoEngage:true,weaponPurchase:{runId:p.runId,skillId:available?next.id:'doubleStrike'},purchase:{runId:p.runId,skillId:'ironGuard'},attune:{runId:p.runId,element:'fire'}});
  const q=run.snapshot();
  for(const e of es){
   assert.equal(e.eventId,++cursor);receipts.set(e.eventId,e);
   if(e.kind==='weaponSkillPurchased'){assert.ok(enabled&&available&&e.skillId===next.id&&!owned.has(e.skillId));owned.add(e.skillId);spent+=e.cost;if(firstBuy===null)firstBuy=e.tick;if(owned.size===3)fullBuild=e.tick;}
   if(e.kind==='ingress'&&e.state==='active'){active.add(e.actorId);hp.set(e.actorId,q.creatures.find(a=>a.id===e.actorId)?.maxHp??p.creatures.find(a=>a.id===e.actorId)?.maxHp??36);}
   if(e.kind==='attackStarted'&&e.sourceId===0){attacks.set(e.attack.id,e.attack);starts++;assert.deepEqual(e.attack.weaponSkills,weaponSkillRules(id,owned,opening));}
   if(e.kind==='contact'&&e.sourceId===0){
    const a=attacks.get(e.attackId),w=a.windows.find(w=>w.windowId===e.windowId);assert.equal(e.tick,w.tick);
    const key=e.attackId+'/'+e.windowId,group=windows.get(key)??new Set();assert.ok(!group.has(e.targetId));group.add(e.targetId);windows.set(key,group);assert.ok(group.size<=(a.weaponSkills?.maxTargets??weaponSkillRules(id,new Set(),opening).maxTargets));if(group.size===2)multi++;
    if(e.result!=='miss'){assert.ok(active.has(e.targetId)&&!dead.has(e.targetId));const prior=hp.get(e.targetId);assert.equal(e.hpDamage,Math.min(prior,w.damage+e.recoveryBonus));hp.set(e.targetId,prior-e.hpDamage);assert.equal(e.targetHp,hp.get(e.targetId));if(e.windowId===1)followups++;}
   }
   if(e.kind==='contact'&&e.targetId===0){taken+=e.hpDamage;guard+=e.guardMitigation;assert.ok(e.guardMitigation<=6);}
   if(e.kind==='bleedApplied'){const a=attacks.get(e.attackId);assert.ok(a.weaponSkills.bleed);assert.equal(receipts.get(e.originEventId).result,'hit');bleeds.set(e.actorId,{...e,count:0});}
   if(e.kind==='bleedDamage'){const b=bleeds.get(e.actorId);assert.ok(b&&b.originEventId===e.originEventId&&b.count<3);assert.equal(e.tick,b.nextTick+12*b.count++);const prior=hp.get(e.actorId);assert.equal(e.hpDamage,Math.min(prior,3));hp.set(e.actorId,prior-e.hpDamage);assert.equal(e.targetHp,hp.get(e.actorId));bleedDamage+=e.hpDamage;}
   if(e.kind==='kill'){assert.ok(active.has(e.actorId)&&!dead.has(e.actorId));assert.equal(hp.get(e.actorId),0);assert.equal(receipts.get(e.causeEventId).result,'fatal');dead.add(e.actorId);xp+=e.xp;}
   assert.ok(!['skillPurchased','elementSelected','elementDamage','signatureDamage'].includes(e.kind));
  }
  if(q.earnedSkillPoints>0&&firstPoint===null)firstPoint=q.tick;
  if(q.creatures.length===0)empty++;
  assert.equal(q.xp,xp);assert.equal(q.kills,dead.size);assert.equal(q.player.hp,100-taken);assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);assert.ok(q.availableSkillPoints>=0);
  if(q.status!=='running'){run.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),q);break;}
 }
 const q=run.snapshot();return {id,seed,opening,order,firstPoint,firstBuy,fullBuild,starts,emptyFraction:empty/q.tick,tick:q.tick,hp:q.player.hp,xp,owned:[...owned],guard,followups,bleedDamage,multi};
}

test('starter profile is independent and strictly opt-in; upgrades stay meaningful',()=>{
 for(const [id,nodes] of Object.entries(catalog)){
  const base=weaponSkillRules(id,new Set()),starter=weaponSkillRules(id,new Set(),'starterTrial'),full=weaponSkillRules(id,new Set(nodes.map(n=>n.id)),'starterTrial');
  assert.ok(starter.damage>base.damage);assert.equal(starter.guard,3);assert.equal(starter.duration,base.duration);assert.equal(starter.reach,base.reach);assert.equal(starter.maxTargets,base.maxTargets);
  assert.equal(starter.damage,WEAPON_STARTER_TRIAL[id].damage);
  if(id==='warhammer'||id==='spear')assert.ok(full.guard>starter.guard);
  assert.throws(()=>weaponSkillRules(id,new Set(),'invalid'),RangeError);
 }
 assert.throws(()=>new BridgeboundRun('bad',0,'breach','riposte','viabilityTrial','momentumTrial','none','warGauntlets','none','starterTrial'),RangeError);
 assert.throws(()=>new BridgeboundRun('bad',0,'breach','riposte','viabilityTrial','momentumTrial','none','spear','none','starterTrial'),RangeError);
 const a=new BridgeboundRun('same',0,'breach','riposte','viabilityTrial','momentumTrial','none','spear','skillTrial');
 const b=new BridgeboundRun('same',0,'breach','riposte','viabilityTrial','momentumTrial','none','spear','skillTrial','baseline');
 for(let i=0;i<2000;i++){assert.deepEqual(a.step(),b.step());assert.deepEqual(a.snapshot(),b.snapshot());}
});
test('paired natural opening trial measures earned first point, purchase and build reachability',()=>{
 const rows=[];for(const id of Object.keys(catalog))for(const seed of [0,1,2])for(const order of [[0,1,2],[1,2,0]])for(const opening of ['baseline','starterTrial'])rows.push(simulate(id,seed,opening,order));
 assert.equal(rows.length,60);
 for(const row of rows){
  if(row.firstBuy!==null){assert.ok(row.firstPoint!==null&&row.firstBuy>row.firstPoint);assert.ok(row.xp>=120);}
  if(row.fullBuild!==null){assert.ok(row.xp>=360);assert.equal(row.owned.length,3);}
 }
 // Reachability is reported, not fabricated or a forced gameplay pass.
 console.log('G15_STARTER_VIABILITY',JSON.stringify(rows));
});
