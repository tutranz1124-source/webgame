// A33 pure planning primitives for the three remaining elements.
// No authoritative damage, movement or state writes; runtime activation is a separate gate.
import {weaponSpec,type WeaponId} from './bridgebound-weapon-roster.ts';
export type ExpansionElement='frost'|'lightning'|'wind';
export const ELEMENT_EXPANSION=Object.freeze({
 frost:Object.freeze({id:'frost',name:'Frost',cooldown:120,chillTicks:90,bossChillTicks:45,speedScale:0.75,bossSpeedScale:0.9}),
 lightning:Object.freeze({id:'lightning',name:'Lightning',cooldown:120,radius:48,maxTargets:2,damage:6}),
 wind:Object.freeze({id:'wind',name:'Wind',cooldown:120,recoveryReduction:8,minRecovery:12})
} as const);
type Point=Readonly<{x:number;y:number}>;
type Actor=Readonly<{id:number;position:Point;hp:number;active:boolean;boss:boolean}>;
type Impact=Readonly<{runId:string;eventId:number;attackId:number;tick:number;targetId:number;weaponId:WeaponId;kind:'direct'|'secondary';hpDamage:number;result:'miss'|'hit'|'fatal';position:Point}>;
export type ExpansionBudget=Readonly<{runId:string;lastAttackId:number;lastEventId:number;nextEligibleTick:number}>;
const finite=(p:Point)=>Number.isFinite(p.x)&&Number.isFinite(p.y);
const positive=(n:number)=>Number.isSafeInteger(n)&&n>0;
export function initialExpansionBudget(runId:string):ExpansionBudget{
 if(typeof runId!=='string'||!runId.trim())throw new RangeError('Invalid run');
 return Object.freeze({runId,lastAttackId:0,lastEventId:0,nextEligibleTick:0});
}
export type ExpansionPlan=Readonly<{kind:'none'}|{kind:'chill';targetId:number;untilTick:number;speedScale:number}|{kind:'chain';targets:readonly Readonly<{id:number;damage:number}>[]}|{kind:'tempo';recoveryReduction:number}>;
const NONE:ExpansionPlan=Object.freeze({kind:'none'});
// The caller must supply an actual accepted core receipt. This pure planner
// rejects invalid identities and secondary damage; it is not a receipt authenticator.
export function planExpansionProc(element:ExpansionElement,budget:ExpansionBudget,impact:Impact,actors:readonly Actor[]):Readonly<{budget:ExpansionBudget;plan:ExpansionPlan}>{
 if(!Object.hasOwn(ELEMENT_EXPANSION,element))throw new RangeError('Invalid expansion element');
 if(!positive(impact.eventId)||!positive(impact.attackId)||!positive(impact.targetId)||!Number.isSafeInteger(impact.tick)||impact.tick<0||impact.tick>Number.MAX_SAFE_INTEGER-120||!finite(impact.position)||!Number.isSafeInteger(impact.hpDamage)||impact.hpDamage<0)throw new RangeError('Invalid impact');
 const spec=weaponSpec(impact.weaponId);
 const none=()=>Object.freeze({budget,plan:NONE});
 if(impact.runId!==budget.runId||impact.eventId<=budget.lastEventId||impact.attackId<=budget.lastAttackId||impact.tick<budget.nextEligibleTick||impact.kind!=='direct'||impact.hpDamage<=0||impact.result!=='hit'&&impact.result!=='fatal')return none();
 const ids=new Set<number>();
 for(const actor of actors){if(!positive(actor.id)||ids.has(actor.id)||!finite(actor.position)||!Number.isFinite(actor.hp)||actor.hp<0)throw new RangeError('Invalid actor snapshot');ids.add(actor.id);}
 let plan:ExpansionPlan=NONE;
 if(element==='frost'){
  const a=actors.find(a=>a.id===impact.targetId&&a.active&&a.hp>0);
  if(a&&impact.result==='hit')plan=Object.freeze({kind:'chill',targetId:a.id,untilTick:impact.tick+(a.boss?ELEMENT_EXPANSION.frost.bossChillTicks:ELEMENT_EXPANSION.frost.chillTicks),speedScale:a.boss?ELEMENT_EXPANSION.frost.bossSpeedScale:ELEMENT_EXPANSION.frost.speedScale});
 }else if(element==='lightning'){
  const targets=actors.filter(a=>a.active&&a.hp>0&&a.id!==impact.targetId).map(a=>({a,d:Math.hypot(a.position.x-impact.position.x,a.position.y-impact.position.y)})).filter(x=>x.d<=ELEMENT_EXPANSION.lightning.radius).sort((a,b)=>a.d-b.d||a.a.id-b.a.id).slice(0,ELEMENT_EXPANSION.lightning.maxTargets).map(({a})=>Object.freeze({id:a.id,damage:Math.min(a.hp,ELEMENT_EXPANSION.lightning.damage)}));
  if(targets.length)plan=Object.freeze({kind:'chain',targets:Object.freeze(targets)});
 }else{
  // A wind proc may credit the next commitment only; never retime the current attack.
  const reduction=Math.max(0,Math.min(ELEMENT_EXPANSION.wind.recoveryReduction,spec.duration-spec.windup-spec.followThrough-ELEMENT_EXPANSION.wind.minRecovery));
  if(reduction)plan=Object.freeze({kind:'tempo',recoveryReduction:reduction});
 }
 // A no-op does not consume the cooldown, but consumes this eligible attack
 // so a later cleave window cannot retry for free.
 return Object.freeze({budget:Object.freeze({runId:budget.runId,lastAttackId:impact.attackId,lastEventId:impact.eventId,nextEligibleTick:plan.kind==='none'?budget.nextEligibleTick:impact.tick+Math.max(ELEMENT_EXPANSION[element].cooldown,spec.duration)}),plan});
}
