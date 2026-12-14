import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {WEAPON_SKILL_TRIAL as catalog,weaponSkillRules,WEAPON_SPECIALIZATIONS,WEAPON_RESOLVE_GUARD} from '../src/core/bridgebound-weapon-skills.ts';
function simulate(id,seed,choice){
 const run=new BridgeboundRun('skill-'+seed,seed,'breach','riposte','viabilityTrial','momentumTrial','none',id,'skillTrial','starterTrial',choice?'specializationTrial':'none');
 const opening='starterTrial',order=[0,1,2],enabled=true,nodes=catalog[id],owned=new Set(),attacks=new Map(),receipts=new Map(),windows=new Map(),active=new Set(),dead=new Set(),hp=new Map(),bleeds=new Map();
 let selected=null,specializedTick=null;let firstPoint=null,firstBuy=null,fullBuild=null,empty=0,starts=0;let xp=0,taken=0,cursor=0,guard=0,followups=0,bleedDamage=0,multi=0,spent=0;
 for(let i=0;i<54000;i++){
  const p=run.snapshot(),next=order.map(j=>nodes[j]).find(n=>!owned.has(n.id)),available=enabled&&p.weaponSkills.find(n=>n.id===next?.id)?.available;
  const es=run.step({autoEngage:true,...(choice&&p.weaponSpecialization?.available?{specialize:{runId:p.runId,specialization:choice}}:{}),weaponPurchase:{runId:p.runId,skillId:available?next.id:'doubleStrike'},purchase:{runId:p.runId,skillId:'ironGuard'},attune:{runId:p.runId,element:'fire'}});
  const q=run.snapshot();
  for(const e of es){
   assert.equal(e.eventId,++cursor);receipts.set(e.eventId,e);
   if(e.kind==='weaponSkillPurchased'){assert.ok(enabled&&available&&e.skillId===next.id&&!owned.has(e.skillId));owned.add(e.skillId);spent+=e.cost;if(firstBuy===null)firstBuy=e.tick;if(owned.size===3)fullBuild=e.tick;}
   if(e.kind==='ingress'&&e.state==='active'){active.add(e.actorId);hp.set(e.actorId,q.creatures.find(a=>a.id===e.actorId)?.maxHp??p.creatures.find(a=>a.id===e.actorId)?.maxHp??36);}
   if(e.kind==='weaponSpecialized'){assert.equal(selected,null);assert.equal(e.specialization,choice);assert.equal(owned.size,3);assert.ok(p.availableSkillPoints>=1);selected=choice;specializedTick=e.tick;spent+=1;}
   if(e.kind==='attackStarted'&&e.sourceId===0){attacks.set(e.attack.id,e.attack);starts++;assert.deepEqual(e.attack.weaponSkills,weaponSkillRules(id,owned,opening,selected));}
   if(e.kind==='contact'&&e.sourceId===0){
    const a=attacks.get(e.attackId),w=a.windows.find(w=>w.windowId===e.windowId);assert.equal(e.tick,w.tick);
    const key=e.attackId+'/'+e.windowId,group=windows.get(key)??new Set();assert.ok(!group.has(e.targetId));group.add(e.targetId);windows.set(key,group);assert.ok(group.size<=(a.weaponSkills?.maxTargets??weaponSkillRules(id,new Set(),opening).maxTargets));if(group.size===2)multi++;
    if(e.result!=='miss'){assert.ok(active.has(e.targetId)&&!dead.has(e.targetId));const prior=hp.get(e.targetId);assert.equal(e.hpDamage,Math.min(prior,w.damage+e.recoveryBonus));hp.set(e.targetId,prior-e.hpDamage);assert.equal(e.targetHp,hp.get(e.targetId));if(e.windowId===1)followups++;}
   }
   if(e.kind==='contact'&&e.targetId===0){taken+=e.hpDamage;guard+=e.guardMitigation;assert.ok(e.guardMitigation<=7);}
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
 const q=run.snapshot();return {id,seed,choice,selected,specializedTick,firstPoint,firstBuy,fullBuild,starts,emptyFraction:empty/q.tick,tick:q.tick,hp:q.player.hp,xp,owned:[...owned],guard,followups,bleedDamage,multi};
}


test('specialization is earned, mutually exclusive, bounded and unavailable on incomplete builds',()=>{
 for(const [id,nodes] of Object.entries(catalog)){
  const all=new Set(nodes.map(n=>n.id)),base=weaponSkillRules(id,all,'starterTrial');
  const a=weaponSkillRules(id,all,'starterTrial','assault'),d=weaponSkillRules(id,all,'starterTrial','resolve');
  assert.ok(a.damage>base.damage);assert.equal(a.guard,base.guard);assert.equal(d.damage,base.damage);assert.equal(d.guard,WEAPON_RESOLVE_GUARD[id]);assert.ok(d.guard>base.guard);
  assert.equal(d.duration,base.duration);assert.equal(a.reach,base.reach);assert.equal(a.maxTargets,base.maxTargets);
  assert.throws(()=>weaponSkillRules(id,new Set(),'starterTrial','assault'),RangeError);
  assert.throws(()=>weaponSkillRules(id,all,'baseline','resolve'),RangeError);
 }
 assert.throws(()=>new BridgeboundRun('bad',0,'breach','riposte','viabilityTrial','momentumTrial','none','spear','skillTrial','baseline','specializationTrial'),RangeError);
 assert.equal(Object.keys(WEAPON_SPECIALIZATIONS).length,2);
});
test('45 natural full-run arms measure specialization reachability without asserting artificial success',()=>{
 const rows=[];for(const id of Object.keys(catalog))for(const seed of [0,1,2])for(const choice of [null,'assault','resolve'])rows.push(simulate(id,seed,choice));
 assert.equal(rows.length,45);
 for(const row of rows){if(row.selected){assert.ok(row.xp>=480&&row.fullBuild!==null&&row.specializedTick>=row.fullBuild);}}
 console.log('G15_SPECIALIZATION_TRIAL',JSON.stringify(rows));
});
test('controlled real-kill XP fixture exercises both exclusive choices for all five weapons',()=>{
 for(const id of Object.keys(catalog))for(const choice of ['assault','resolve']){
  const run=new BridgeboundRun('fixture',0,'breach','riposte','viabilityTrial','momentumTrial','none',id,'skillTrial','starterTrial','specializationTrial');
  run.nextSpawnTick=100000;let serial=1,xp=0,spent=0,selected=0,committed=false;
  for(let i=0;i<24000;i++){
   const p=run.snapshot();
   if(p.creatures.length===0){const actorId=serial++;run.actors.push({id:actorId,species:'abyssCrawler',hp:36,position:{x:p.player.position.x+30,y:p.player.position.y},state:'active',stageTick:0,queuedTick:0,anchor:null,attempts:1,attack:null,staggerUntil:100000,staggerUsed:false,burn:null,preferredAnchor:null,siegeOrderId:null,role:'pursuer',flankSign:1,readySince:null});}
   const n=p.weaponSkills.find(s=>s.available);
   const es=run.step({autoEngage:true,...(n?{weaponPurchase:{runId:p.runId,skillId:n.id}}:{}),specialize:{runId:p.runId,specialization:p.weaponSpecialization.selected?(choice==='assault'?'resolve':'assault'):choice}});
   const q=run.snapshot();
   for(const e of es){
    if(e.kind==='kill')xp+=e.xp;
    if(e.kind==='weaponSkillPurchased')spent+=e.cost;
    if(e.kind==='weaponSpecialized'){selected++;spent+=e.cost;assert.equal(e.specialization,choice);assert.ok(xp>=480);}
    if(e.kind==='attackStarted'&&e.sourceId===0&&q.weaponSpecialization.selected===choice){
     assert.deepEqual(e.attack.weaponSkills,weaponSkillRules(id,new Set(catalog[id].map(n=>n.id)),'starterTrial',choice));committed=true;
    }
   }
   assert.equal(q.xp,xp);assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
   if(committed&&xp>=600)break;
  }
  assert.equal(selected,1,id+'/'+choice);assert.ok(committed&&xp>=600,id+'/'+choice);assert.equal(run.snapshot().weaponSpecialization.selected,choice);
 }
});
