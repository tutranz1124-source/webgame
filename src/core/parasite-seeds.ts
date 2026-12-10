// G08A7.2: target-bound infection, delayed damage and one bounded propagation generation.
export const PARASITE_RULES=Object.freeze({name:'Parasite Seeds',maxRank:5,range:220,damage:20,rankDamage:6,interval:1.4,delay:.75,spreadRadius:85,spreadFactor:.6,cap:4});
type Point=Readonly<{x:number;y:number}>;
type Target=Point&Readonly<{id:number;hp:number;emergesAt?:number}>;
export type ParasiteInfection=Readonly<{id:number;targetId:number;born:number;detonatesAt:number;damage:number;generation:0|1}>;
export function parasiteDamage(level:number):number{return Number.isInteger(level)&&level>=1&&level<=PARASITE_RULES.maxRank?PARASITE_RULES.damage+(level-1)*PARASITE_RULES.rankDamage:0;}
export function selectParasiteTarget<T extends Target>(origin:Point,targets:readonly T[],elapsed:number,infected:ReadonlySet<number>,radius:number,exclude?:number):T|undefined{
 if(![origin.x,origin.y,elapsed,radius].every(Number.isFinite)||radius<0)return undefined;
 return targets.filter(t=>t.hp>0&&(t.emergesAt??0)<=elapsed&&t.id!==exclude&&!infected.has(t.id)&&Math.hypot(t.x-origin.x,t.y-origin.y)<=radius)
 .sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y)||a.id-b.id)[0];
}
export function newParasiteInfection(id:number,targetId:number,elapsed:number,damage:number,generation:0|1):ParasiteInfection{
 return Object.freeze({id,targetId,born:elapsed,detonatesAt:elapsed+PARASITE_RULES.delay,damage,generation});
}
