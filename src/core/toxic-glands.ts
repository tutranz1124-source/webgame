// G08A7.4: one exposure per target; poison stays attached, never stacks or propagates.
export const TOXIC_GLAND_RULES=Object.freeze({name:'Toxic Glands',maxRank:5,radius:150,rankRadius:8,damage:4,rankDamage:2,interval:2.8,tickInterval:.6,ticks:3,cap:12});
type Point=Readonly<{x:number;y:number}>;
type Target=Point&Readonly<{id:number;hp:number;emergesAt?:number}>;
export type PoisonExposure=Readonly<{id:number;targetId:number;born:number;nextTick:number;ticksLeft:number;damage:number}>;
export function toxicStats(level:number){
 const r=Number.isInteger(level)&&level>=1&&level<=TOXIC_GLAND_RULES.maxRank?level:0;
 return Object.freeze({radius:r?TOXIC_GLAND_RULES.radius+(r-1)*TOXIC_GLAND_RULES.rankRadius:0,damage:r?TOXIC_GLAND_RULES.damage+(r-1)*TOXIC_GLAND_RULES.rankDamage:0});
}
export function toxicTargets<T extends Target>(origin:Point,targets:readonly T[],at:number,radius:number,excluded:ReadonlySet<number>,limit:number):T[]{
 if(![origin.x,origin.y,at,radius,limit].every(Number.isFinite)||radius<0||limit<=0)return [];
 const seen=new Set<number>(excluded);
 return targets.filter(t=>t.hp>0&&(t.emergesAt??0)<=at&&Math.hypot(t.x-origin.x,t.y-origin.y)<=radius)
 .sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y)||a.id-b.id)
 .filter(t=>{if(seen.has(t.id))return false;seen.add(t.id);return true;}).slice(0,Math.min(TOXIC_GLAND_RULES.cap,Math.floor(limit)));
}
export function newPoisonExposure(id:number,targetId:number,at:number,damage:number):PoisonExposure{
 return Object.freeze({id,targetId,born:at,nextTick:at+TOXIC_GLAND_RULES.tickInterval,ticksLeft:TOXIC_GLAND_RULES.ticks,damage});
}
export function advancePoisonExposure(exposure:PoisonExposure):PoisonExposure|null{
 return exposure.ticksLeft>1?Object.freeze({...exposure,nextTick:exposure.nextTick+TOXIC_GLAND_RULES.tickInterval,ticksLeft:exposure.ticksLeft-1}):null;
}
