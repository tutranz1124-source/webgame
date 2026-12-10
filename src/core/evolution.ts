import {specializedWeapon,specializedMembrane,specializedRegeneration,type SpecializationId} from './specialization.ts';
// G08A2: run-local mutation rules, geometry and defensive resource math.
export const EVOLUTION_CATALOG=Object.freeze({
 tendril:Object.freeze({name:'Tendril Lash',kind:'weapon',maxRank:5,price:24,tags:Object.freeze(['direct','sector']),damage:14,rankDamage:4,radius:128,halfAngle:Math.PI/6,interval:1.45,targets:3}),
 bone:Object.freeze({name:'Bone Spikes',kind:'weapon',maxRank:5,price:28,tags:Object.freeze(['area','radial']),damage:16,rankDamage:5,radius:96,interval:2.6}),
 membrane:Object.freeze({name:'Reinforced Membrane',kind:'passive',maxRank:3,price:24,tags:Object.freeze(['defense','shield']),capacity:8,rankCapacity:4,rechargeDelay:5,rechargeRate:3}),
 regeneration:Object.freeze({name:'Regeneration',kind:'passive',maxRank:3,price:22,tags:Object.freeze(['defense','healing']),rate:.5,rechargeDelay:4})
} as const);
export type EvolutionId=keyof typeof EVOLUTION_CATALOG;
export type EvolutionWeapon='tendril'|'bone';
export const EVOLUTION_IDS=Object.freeze(['tendril','bone','membrane','regeneration'] as const);
export const EVOLUTION_WEAPONS=Object.freeze(['tendril','bone'] as const);
export const EVOLUTION_PASSIVES=Object.freeze(['membrane','regeneration'] as const);
export type EvolutionRanks=Readonly<Partial<Record<EvolutionId,number>>>;
export type Point=Readonly<{x:number;y:number}>;
export type Target=Point&Readonly<{id:number;hp:number;emergesAt?:number}>;
export type MembraneState=Readonly<{value:number;delay:number}>;
const bounded=(n:number,max:number)=>Number.isFinite(n)?Math.min(max,Math.max(0,n)):0;
const rank=(n:number,max:number)=>Number.isInteger(n)&&n>=1&&n<=max?n:0;
export function validEvolutionRanks(r:EvolutionRanks):boolean{return EVOLUTION_IDS.every(id=>{const n=r[id]===undefined?0:r[id]!;return Number.isInteger(n)&&n>=0&&n<=EVOLUTION_CATALOG[id].maxRank;});}
export function evolutionDamage(id:EvolutionWeapon,level:number,choice?:SpecializationId):number{const r=rank(level,5),rule=EVOLUTION_CATALOG[id];return r?(rule.damage+(r-1)*rule.rankDamage)*specializedWeapon(id,choice).damageFactor:0;}
export type EvolutionCapstone='wide-lash'|'spike-ring';
export const CAPSTONE_RULES=Object.freeze({tendrilHalfAngle:Math.PI/4,tendrilExtraTargets:1,boneRadiusFactor:1.35,boneOuterDamageFactor:.5});
/** One authoritative footprint for targeting, receipts and upgrade descriptions. */
export function evolutionFootprint(id:EvolutionWeapon,level:number,choice?:SpecializationId,capstones=false){
 const rule=specializedWeapon(id,choice),enabled=capstones===true&&level===5;
 const capstone:EvolutionCapstone|undefined=enabled?(id==='tendril'?'wide-lash':'spike-ring'):undefined;
 return Object.freeze({radius:capstone==='spike-ring'?rule.radius*CAPSTONE_RULES.boneRadiusFactor:rule.radius,innerRadius:rule.radius,halfAngle:id==='bone'?Math.PI:capstone==='wide-lash'?CAPSTONE_RULES.tendrilHalfAngle:EVOLUTION_CATALOG.tendril.halfAngle,targets:rule.targets+(capstone==='wide-lash'?CAPSTONE_RULES.tendrilExtraTargets:0),capstone});
}
export function evolutionTargetDamage(damage:number,footprint:ReturnType<typeof evolutionFootprint>,distance:number):number{
 if(!Number.isFinite(damage)||damage<=0||!Number.isFinite(distance)||distance<0||distance>footprint.radius)return 0;
 return footprint.capstone==='spike-ring'&&distance>footprint.innerRadius?damage*CAPSTONE_RULES.boneOuterDamageFactor:damage;
}
/** Targeting is deterministic; one hit attempt per target, no pull, no recursive proc. */
export function selectEvolutionAttack<T extends Target>(id:EvolutionWeapon,origin:Point,enemies:readonly T[],elapsed:number,choice?:SpecializationId,level=0,capstones=false){
 const rule=evolutionFootprint(id,level,choice,capstones);
 if(![origin.x,origin.y,elapsed].every(Number.isFinite))return null;
 const eligible=enemies.filter(e=>e.hp>0&&(e.emergesAt??0)<=elapsed&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&Math.hypot(e.x-origin.x,e.y-origin.y)<=rule.radius)
  .map(e=>({enemy:e,distance:Math.hypot(e.x-origin.x,e.y-origin.y)})).sort((a,b)=>a.distance-b.distance||a.enemy.id-b.enemy.id);
 if(!eligible.length)return null;
 const angle=Math.atan2(eligible[0].enemy.y-origin.y,eligible[0].enemy.x-origin.x);
 const candidates=id==='bone'?eligible:eligible.filter(({enemy,distance})=>distance===0||((enemy.x-origin.x)*Math.cos(angle)+(enemy.y-origin.y)*Math.sin(angle))>=distance*Math.cos(rule.halfAngle)-1e-9);
 const seen=new Set<number>(),targets:T[]=[];
 for(const {enemy} of candidates){if(seen.has(enemy.id))continue;seen.add(enemy.id);targets.push(enemy);if(id==='tendril'&&targets.length>=rule.targets)break;}
 return {angle:id==='bone'?0:angle,radius:rule.radius,halfAngle:rule.halfAngle,targets};
}
export function membraneCapacity(level:number,choice?:SpecializationId):number{const r=rank(level,3),m=EVOLUTION_CATALOG.membrane;return r?m.capacity+(r-1)*m.rankCapacity+specializedMembrane(choice).capacityBonus:0;}
export function membraneStep(state:MembraneState,level:number,dt:number,choice?:SpecializationId):MembraneState{
 const m=EVOLUTION_CATALOG.membrane,cap=membraneCapacity(level,choice),delta=bounded(dt,.1),delay=bounded(state.delay,m.rechargeDelay);
 return {value:bounded(bounded(state.value,cap)+Math.max(0,delta-delay)*specializedMembrane(choice).rechargeRate,cap),delay:Math.max(0,delay-delta)};
}
export function membraneHit(state:MembraneState,level:number,damage:number,choice?:SpecializationId){
 const cap=membraneCapacity(level,choice),incoming=Number.isFinite(damage)?Math.max(0,damage):0,value=bounded(state.value,cap),absorbed=Math.min(value,incoming);
 return {state:{value:value-absorbed,delay:incoming>0&&cap>0?EVOLUTION_CATALOG.membrane.rechargeDelay:state.delay},damage:incoming-absorbed,absorbed};
}
export function regenerationStep(hp:number,maxHp:number,level:number,quietSeconds:number,dt:number,choice?:SpecializationId):number{
 const r=rank(level,3),rule=EVOLUTION_CATALOG.regeneration;
 if(!r||!Number.isFinite(hp)||!Number.isFinite(maxHp)||hp<=0||hp>=maxHp||!Number.isFinite(quietSeconds))return hp;
 const delta=bounded(dt,.1),modifier=specializedRegeneration(choice),active=bounded(quietSeconds-modifier.delay,delta);
 return Math.min(maxHp,hp+active*r*rule.rate*modifier.rateFactor);
}

/** G08A6.2: unused regeneration at full HP can reinforce a recharging membrane. */
export const HOMEOSTASIS_RULES=Object.freeze({minimumRank:2,conversion:.5});
export function homeostasisStep(state:MembraneState,membraneRank:number,regenRank:number,hp:number,maxHp:number,quietSeconds:number,dt:number,membraneChoice?:SpecializationId,regenChoice?:SpecializationId,enabled=false){
 const none=()=>({state,restored:0});
 const mr=rank(membraneRank,3),rr=rank(regenRank,3);
 if(enabled!==true||mr<HOMEOSTASIS_RULES.minimumRank||rr<HOMEOSTASIS_RULES.minimumRank||!Number.isFinite(hp)||!Number.isFinite(maxHp)||maxHp<=0||hp!==maxHp||!Number.isFinite(quietSeconds)||state.delay!==0||!Number.isFinite(state.value)||state.value<0)return none();
 const cap=membraneCapacity(mr,membraneChoice),modifier=specializedRegeneration(regenChoice),delta=bounded(dt,.1),active=bounded(quietSeconds-modifier.delay,delta);
 if(state.value>=cap)return none();
 const value=Math.min(cap,state.value+active*rr*EVOLUTION_CATALOG.regeneration.rate*modifier.rateFactor*HOMEOSTASIS_RULES.conversion),restored=value-state.value;
 return restored>0?{state:{value,delay:state.delay},restored}:none();
}
