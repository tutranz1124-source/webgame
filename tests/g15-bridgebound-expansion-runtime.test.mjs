import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../src/core/bridgebound-weapon-roster.ts';
import {WEAPON_SKILL_TRIAL as catalog,weaponSkillRules} from '../src/core/bridgebound-weapon-skills.ts';
const make=(id,profile='elementTrial',spec='none')=>new BridgeboundRun('r',0,'breach','riposte','viabilityTrial','momentumTrial','none',id,id==='warGauntlets'?'none':'skillTrial',id==='warGauntlets'?'baseline':'midgameTrial',spec,profile);
test('differentiation preserves opening and gives Resolve a real guard increment',()=>{
 for(const [id,nodes] of Object.entries(catalog)){
  const all=new Set(nodes.map(n=>n.id));
  assert.deepEqual(weaponSkillRules(id,new Set(),'midgameTrial'),weaponSkillRules(id,new Set(),'midgameTrial',null,true));
  const a=weaponSkillRules(id,all,'midgameTrial','assault',true),r=weaponSkillRules(id,all,'midgameTrial','resolve',true);
  assert.equal(a.guard,6);assert.equal(r.guard,7);assert.ok(a.damage>r.damage);
 }
 assert.throws(()=>make('warGauntlets','bad'),RangeError);
});
function simulate(id,el,controlled){
 const run=make(id),receipts=new Map(),attacks=new Map(),procAttacks=new Set(),chainTargets=new Map(),active=new Set(),hp=new Map(),killed=new Set();
 let xp=0,taken=0,serial=10000,selected=0,first=null,chill=0,chain=0,tempo=0,credits=0,lastCredit=null,lastProcTick=-120;
 if(controlled)run.nextSpawnTick=100000;
 for(let i=0;i<(controlled?20000:18000);i++){
  const p=run.snapshot();
  if(controlled&&p.creatures.length===0){
   // Actual core kills and XP, stationary test actors only. Two neighbors
   // ensure a real lightning opportunity without injecting damage or points.
   for(const [dx,dy] of [[25,0],[25,8],[25,-8]]){
    const actorId=serial++;
    run.actors.push({id:actorId,species:'abyssCrawler',hp:36,position:{x:p.player.position.x+dx,y:p.player.position.y+dy},state:'active',stageTick:0,queuedTick:0,anchor:null,attempts:1,attack:null,staggerUntil:100000,staggerUsed:false,burn:null,preferredAnchor:null,siegeOrderId:null,role:'pursuer',flankSign:1,readySince:null});
    active.add(actorId);hp.set(actorId,36);
   }
  }
  const cmd={runId:p.runId,element:el};
  const es=run.step({autoEngage:true,expansionAttune:cmd});
  const q=run.snapshot();
  for(const e of es){
   receipts.set(e.eventId,e);
   if(e.kind==='ingress'&&e.state==='active'){active.add(e.actorId);hp.set(e.actorId,q.creatures.find(a=>a.id===e.actorId)?.maxHp??p.creatures.find(a=>a.id===e.actorId)?.maxHp??36);}
   if(e.kind==='expansionSelected'){selected++;first=e.tick;assert.equal(e.element,el);assert.ok(xp>=360);}
   if(e.kind==='attackStarted'&&e.sourceId===0){attacks.set(e.attack.id,e.attack);if(e.attack.expansionTempo){credits++;assert.ok(lastCredit&&e.attack.startTick<lastCredit.expiresTick);assert.ok(e.attack.expansionTempo<=lastCredit.reduction);lastCredit=null;}}
   if(e.kind==='contact'&&e.sourceId===0&&e.result!=='miss'){const prior=hp.get(e.targetId);assert.ok(active.has(e.targetId)&&!killed.has(e.targetId));assert.equal(e.targetHp,prior-e.hpDamage);hp.set(e.targetId,e.targetHp);}
   if(e.kind==='contact'&&e.targetId===0)taken+=e.hpDamage;
   if(['expansionChill','expansionChain','expansionTempo'].includes(e.kind)){
    const origin=receipts.get(e.originEventId);assert.ok(origin?.kind==='contact'&&origin.sourceId===0&&origin.hpDamage>0&&origin.attackId===e.attackId);assert.equal(origin.tick,e.tick);
    if(!procAttacks.has(e.attackId)){assert.ok(e.tick-lastProcTick>=120);lastProcTick=e.tick;procAttacks.add(e.attackId);}else assert.equal(e.kind,'expansionChain');
    if(e.kind==='expansionChill'){chill++;assert.equal(el,'frost');assert.equal(e.actorId,origin.targetId);assert.ok([.75,.9].includes(e.speedScale));}
    if(e.kind==='expansionTempo'){tempo++;assert.equal(el,'wind');assert.ok(e.reduction>0&&e.reduction<=8);lastCredit=e;}
    if(e.kind==='expansionChain'){chain++;assert.equal(el,'lightning');assert.notEqual(e.actorId,origin.targetId);const ids=chainTargets.get(e.attackId)??new Set();assert.ok(!ids.has(e.actorId));ids.add(e.actorId);chainTargets.set(e.attackId,ids);assert.ok(ids.size<=2);assert.equal(e.hpDamage,Math.min(hp.get(e.actorId),6));hp.set(e.actorId,e.targetHp);}
   }
   if(e.kind==='kill'){assert.equal(hp.get(e.actorId),0);assert.ok(!killed.has(e.actorId));killed.add(e.actorId);assert.equal(receipts.get(e.causeEventId).result,'fatal');xp+=e.xp;}
   assert.ok(!['elementSelected','elementDamage','signatureDamage'].includes(e.kind));
  }
  assert.equal(q.xp,xp);assert.equal(q.kills,killed.size);assert.equal(q.player.hp,100-taken);assert.ok(selected<=1);
  if(q.status!=='running'){assert.equal(q.expansion.tempoCredit,null);run.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),q);break;}
  if(controlled&&selected&&xp>=600&&(el==='frost'?chill>0:el==='lightning'?chain>0:credits>0))break;
 }
 const q=run.snapshot();
 if(controlled){assert.equal(selected,1,id+'/'+el);assert.ok(el==='frost'?chill>0:el==='lightning'?chain>0:credits>0,id+'/'+el);const before=run.snapshot();run.setPaused(true);const paused=run.snapshot();assert.deepEqual(run.step({expansionAttune:{runId:'r',element:el==='wind'?'frost':'wind'}}),[]);assert.deepEqual(run.snapshot(),paused);run.setPaused(false);assert.deepEqual(run.snapshot(),before);}
 return {id,el,controlled,tick:q.tick,hp:q.player.hp,xp,selected,first,chill,chain,tempo,credits};
}
test('18 controlled real-XP arms exercise all new element and weapon pairs',()=>{
 const rows=[];for(const id of Object.keys(roster))for(const el of ['frost','lightning','wind'])rows.push(simulate(id,el,true));
 assert.equal(rows.length,18);console.log('G15_EXPANSION_FIXTURE',JSON.stringify(rows));
});
test('18 natural arms report attunement reachability independently of controlled coverage',()=>{
 const rows=[];for(const id of Object.keys(roster))for(const el of ['frost','lightning','wind'])rows.push(simulate(id,el,false));
 assert.equal(rows.length,18);console.log('G15_EXPANSION_NATURAL',JSON.stringify(rows));
});
