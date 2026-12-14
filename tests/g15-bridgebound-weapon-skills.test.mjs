import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {WEAPON_SKILL_TRIAL as catalog,weaponSkillRules} from '../src/core/bridgebound-weapon-skills.ts';
test('fifteen earned trial nodes have independent bounded effects and prerequisites',()=>{
 let count=0;
 for(const [id,nodes] of Object.entries(catalog)){
  count+=nodes.length;const all=new Set(nodes.map(n=>n.id)),base=weaponSkillRules(id,new Set()),up=weaponSkillRules(id,all);
  assert.ok(Object.isFrozen(up));assert.notDeepEqual(up,base);assert.ok(up.maxTargets<=3&&up.duration>0);
  if(up.secondDamage)assert.ok(up.secondContact<up.duration);
  assert.throws(()=>weaponSkillRules(id,new Set([nodes[2].id])),RangeError);
  assert.throws(()=>weaponSkillRules(id,new Set(['doubleStrike'])),RangeError);
 }
 assert.equal(count,15);
 assert.throws(()=>new BridgeboundRun('bad',0,'steady','classic','baseline','baseline','none','warGauntlets','skillTrial'),RangeError);
});
function simulate(id,seed,enabled,order){
 const run=new BridgeboundRun('skill-'+seed,seed,'breach','riposte','viabilityTrial','momentumTrial','none',id,enabled?'skillTrial':'none');
 const nodes=catalog[id],owned=new Set(),attacks=new Map(),receipts=new Map(),windows=new Map(),active=new Set(),dead=new Set(),hp=new Map(),bleeds=new Map();
 let xp=0,taken=0,cursor=0,guard=0,followups=0,bleedDamage=0,multi=0,spent=0;
 for(let i=0;i<24000;i++){
  const p=run.snapshot(),next=order.map(j=>nodes[j]).find(n=>!owned.has(n.id)),available=enabled&&p.weaponSkills.find(n=>n.id===next?.id)?.available;
  const es=run.step({autoEngage:true,weaponPurchase:{runId:p.runId,skillId:available?next.id:'doubleStrike'},purchase:{runId:p.runId,skillId:'ironGuard'},attune:{runId:p.runId,element:'fire'}});
  const q=run.snapshot();
  for(const e of es){
   assert.equal(e.eventId,++cursor);receipts.set(e.eventId,e);
   if(e.kind==='weaponSkillPurchased'){assert.ok(enabled&&available&&e.skillId===next.id&&!owned.has(e.skillId));owned.add(e.skillId);spent+=e.cost;}
   if(e.kind==='ingress'&&e.state==='active'){active.add(e.actorId);hp.set(e.actorId,q.creatures.find(a=>a.id===e.actorId)?.maxHp??p.creatures.find(a=>a.id===e.actorId)?.maxHp??36);}
   if(e.kind==='attackStarted'&&e.sourceId===0){attacks.set(e.attack.id,e.attack);if(enabled)assert.deepEqual(e.attack.weaponSkills,weaponSkillRules(id,owned));}
   if(e.kind==='contact'&&e.sourceId===0){
    const a=attacks.get(e.attackId),w=a.windows.find(w=>w.windowId===e.windowId);assert.equal(e.tick,w.tick);
    const key=e.attackId+'/'+e.windowId,group=windows.get(key)??new Set();assert.ok(!group.has(e.targetId));group.add(e.targetId);windows.set(key,group);assert.ok(group.size<=(a.weaponSkills?.maxTargets??weaponSkillRules(id,new Set()).maxTargets));if(group.size===2)multi++;
    if(e.result!=='miss'){assert.ok(active.has(e.targetId)&&!dead.has(e.targetId));const prior=hp.get(e.targetId);assert.equal(e.hpDamage,Math.min(prior,w.damage+e.recoveryBonus));hp.set(e.targetId,prior-e.hpDamage);assert.equal(e.targetHp,hp.get(e.targetId));if(e.windowId===1)followups++;}
   }
   if(e.kind==='contact'&&e.targetId===0){taken+=e.hpDamage;guard+=e.guardMitigation;assert.ok(e.guardMitigation<=6);}
   if(e.kind==='bleedApplied'){const a=attacks.get(e.attackId);assert.ok(a.weaponSkills.bleed);assert.equal(receipts.get(e.originEventId).result,'hit');bleeds.set(e.actorId,{...e,count:0});}
   if(e.kind==='bleedDamage'){const b=bleeds.get(e.actorId);assert.ok(b&&b.originEventId===e.originEventId&&b.count<3);assert.equal(e.tick,b.nextTick+12*b.count++);const prior=hp.get(e.actorId);assert.equal(e.hpDamage,Math.min(prior,3));hp.set(e.actorId,prior-e.hpDamage);assert.equal(e.targetHp,hp.get(e.actorId));bleedDamage+=e.hpDamage;}
   if(e.kind==='kill'){assert.ok(active.has(e.actorId)&&!dead.has(e.actorId));assert.equal(hp.get(e.actorId),0);assert.equal(receipts.get(e.causeEventId).result,'fatal');dead.add(e.actorId);xp+=e.xp;}
   assert.ok(!['skillPurchased','elementSelected','elementDamage','signatureDamage'].includes(e.kind));
  }
  assert.equal(q.xp,xp);assert.equal(q.kills,dead.size);assert.equal(q.player.hp,100-taken);assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);assert.ok(q.availableSkillPoints>=0);
  if(q.status!=='running'){run.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),q);break;}
 }
 const q=run.snapshot();return {id,seed,enabled,order,tick:q.tick,hp:q.player.hp,xp,owned:[...owned],guard,followups,bleedDamage,multi};
}
test('paired natural weapon progression exercises earned points and receipt accounting',()=>{
 const rows=[];for(const id of Object.keys(catalog))for(const seed of [0,1,2]){rows.push(simulate(id,seed,false,[0,1,2]));rows.push(simulate(id,seed,true,[0,1,2]));rows.push(simulate(id,seed,true,[1,2,0]));}
 assert.equal(rows.length,45);
 // Natural arms measure reachability, not guaranteed success. Focused fixture below validates effects separately.
 console.log('G15_WEAPON_SKILL_TRIAL',JSON.stringify(rows));
});

test('controlled earned-XP fixture reaches all fifteen nodes without granting points directly',()=>{
 for(const [id,nodes] of Object.entries(catalog)){
  const run=new BridgeboundRun('fixture',0,'breach','riposte','viabilityTrial','momentumTrial','none',id,'skillTrial');
  // White-box encounter fixture: hold ingress and introduce one stationary,
  // staggered ordinary target at a time. XP still comes only from real fatal contacts.
  run.nextSpawnTick=100000;
  let serial=1,earned=0,spent=0,followups=0,bleed=0,guard=0,committed=new Map(),purchased=new Set();
  for(let i=0;i<18000;i++){
   const p=run.snapshot();
   if(p.creatures.length===0){
    const actorId=serial++;
    run.actors.push({id:actorId,species:'abyssCrawler',hp:36,position:{x:p.player.position.x+30,y:p.player.position.y},state:'active',stageTick:0,queuedTick:0,anchor:null,attempts:1,attack:null,staggerUntil:100000,staggerUsed:false,burn:null,preferredAnchor:null,siegeOrderId:null,role:'pursuer',flankSign:1,readySince:null});
   }
   const n=p.weaponSkills.find(s=>s.available);
   const events=run.step({autoEngage:true,...(n?{weaponPurchase:{runId:p.runId,skillId:n.id}}:{})});
   const q=run.snapshot();
   for(const e of events){
    if(e.kind==='kill')earned+=e.xp;
    if(e.kind==='weaponSkillPurchased'){assert.ok(!purchased.has(e.skillId));purchased.add(e.skillId);spent+=e.cost;}
    if(e.kind==='attackStarted'&&e.sourceId===0)committed.set(e.attack.id,e.attack);
    if(e.kind==='contact'&&e.sourceId===0&&e.result!=='miss'&&e.windowId===1)followups++;
    if(e.kind==='bleedDamage')bleed+=e.hpDamage;
   }
   assert.equal(q.xp,earned);assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
   if(purchased.size===3&&q.weaponRules.guard&&q.player.guardUntil>q.tick)guard++;
   if(purchased.size===3&&earned>=480){
    assert.ok([...committed.values()].some(a=>JSON.stringify(a.weaponSkills)===JSON.stringify(weaponSkillRules(id,purchased))));
    break;
   }
  }
  assert.equal(purchased.size,3,id);assert.ok(earned>=480,id);
  if(id==='claws'||id==='spear')assert.ok(followups>0,id);
  // Spear can one-combo kill the fixture; bleed has independent provenance checks in natural arms.
  if(id==='claws')assert.ok(bleed>0,id);
  if(id==='warhammer'||id==='spear')assert.ok(guard>0,id);
 }
});
