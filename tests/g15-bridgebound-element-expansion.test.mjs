import test from 'node:test';
import assert from 'node:assert/strict';
import {initialExpansionBudget,planExpansionProc} from '../src/core/bridgebound-element-expansion.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../src/core/bridgebound-weapon-roster.ts';
const actor=(id,x,hp=36,active=true,boss=false)=>({id,position:{x,y:0},hp,active,boss});
const impact=(weaponId='warGauntlets',extra={})=>({runId:'r',eventId:1,attackId:1,tick:100,targetId:1,weaponId,kind:'direct',hpDamage:10,result:'hit',position:{x:0,y:0},...extra});
test('lightning chains only two deterministic living secondary targets, without recursion',()=>{
 const a=[actor(1,0),actor(4,10),actor(2,10,3),actor(3,15),actor(5,5,0),actor(6,5,36,false),actor(7,60)];
 const b=initialExpansionBudget('r'),x=planExpansionProc('lightning',b,impact(),a);
 assert.deepEqual(x.plan,{kind:'chain',targets:[{id:2,damage:3},{id:4,damage:6}]});
 assert.deepEqual(planExpansionProc('lightning',b,impact(),[...a].reverse()),x);
 for(const extra of [{kind:'secondary',eventId:2,attackId:2,tick:300},{eventId:2,attackId:1,tick:300},{eventId:2,attackId:2,tick:110},{runId:'other',eventId:2,attackId:2,tick:300},{hpDamage:0,result:'miss',eventId:2,attackId:2,tick:300}])assert.equal(planExpansionProc('lightning',x.budget,impact('warGauntlets',extra),a).plan.kind,'none');
 const isolated=planExpansionProc('lightning',b,impact(),[actor(1,0)]);
 assert.equal(isolated.plan.kind,'none');assert.equal(isolated.budget.lastAttackId,1);assert.equal(isolated.budget.nextEligibleTick,0);
 assert.equal(planExpansionProc('lightning',isolated.budget,impact('warGauntlets',{eventId:2}),a).plan.kind,'none');
});
test('frost chills living targets only, with shorter and weaker boss chill',()=>{
 const b=initialExpansionBudget('r');
 assert.deepEqual(planExpansionProc('frost',b,impact(),[actor(1,0)]).plan,{kind:'chill',targetId:1,untilTick:190,speedScale:.75});
 assert.deepEqual(planExpansionProc('frost',b,impact(),[actor(1,0,120,true,true)]).plan,{kind:'chill',targetId:1,untilTick:145,speedScale:.9});
 assert.equal(planExpansionProc('frost',b,impact('warGauntlets',{result:'fatal'}),[actor(1,0,0)]).plan.kind,'none');
});
test('all six weapon timing anchors bound wind credit and all three proc budgets',()=>{
 for(const id of Object.keys(roster))for(const el of ['frost','lightning','wind']){
  const b=initialExpansionBudget('r'),x=planExpansionProc(el,b,impact(id),[actor(1,0),actor(2,15)]);
  assert.notEqual(x.plan.kind,'none');assert.ok(x.budget.nextEligibleTick>=220);
  if(el==='wind'){assert.ok(x.plan.recoveryReduction<=8);const w=roster[id];assert.ok(w.duration-w.windup-w.followThrough-x.plan.recoveryReduction>=12);}
  assert.equal(planExpansionProc(el,x.budget,impact(id,{eventId:2,attackId:2,tick:219}),[actor(1,0),actor(2,15)]).plan.kind,'none');
  assert.ok(Object.isFrozen(x.budget));assert.ok(Object.isFrozen(x.plan));
 }
 assert.throws(()=>planExpansionProc('lightning',initialExpansionBudget('r'),impact(),[actor(1,0),actor(1,10)]),RangeError);
});
