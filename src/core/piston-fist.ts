// G14: independent heavy single-target melee. No sweep, chain, movement or extra reward.
export const PISTON_RULES=Object.freeze({name:'Piston Fist',maxRank:5,damage:32,rankDamage:10,range:90,rankRange:3,interval:1.65,visualWindow:.32});
type Target=Readonly<{id:number;x:number;y:number;hp:number;emergesAt?:number}>;
type Point=Readonly<{x:number;y:number}>;
export function pistonStats(rank:number){
 const r=Number.isInteger(rank)&&rank>=1&&rank<=PISTON_RULES.maxRank?rank:0;
 return Object.freeze({damage:r?PISTON_RULES.damage+(r-1)*PISTON_RULES.rankDamage:0,range:r?PISTON_RULES.range+(r-1)*PISTON_RULES.rankRange:0});
}
export function selectPistonTarget<T extends Target>(origin:Point,targets:readonly T[],at:number,rank:number):T|undefined{
 const {damage,range}=pistonStats(rank);
 if(!damage||![origin.x,origin.y,at].every(Number.isFinite))return undefined;
 return targets.filter(e=>e.hp>0&&(e.emergesAt??0)<=at&&Math.hypot(e.x-origin.x,e.y-origin.y)<=range)
 .sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y)||a.id-b.id)[0];
}
