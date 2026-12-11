// Fixed ground target, one delayed detonation. No contact trigger or lingering pool.
import type {Vec} from './feasibility.ts';
export const MORTAR_RULES=Object.freeze({name:'Spore Mortar',maxRank:5,damage:24,rankDamage:7,range:210,rankRange:8,radius:48,rankRadius:3,delay:.65,interval:2,maxTargets:4,visualWindow:.30});
type Target=Readonly<Vec&{id:number;hp:number;emergesAt?:number}>;
export type MortarFlight=Readonly<Vec&{id:number;attackId:number;rank:number;born:number;impactAt:number;origin:Readonly<Vec>;angle:number;damage:number;radius:number}>;
export function mortarStats(rank:number){
 const r=Number.isInteger(rank)&&rank>=1&&rank<=MORTAR_RULES.maxRank?rank:0;
 return Object.freeze({damage:r?MORTAR_RULES.damage+(r-1)*MORTAR_RULES.rankDamage:0,range:r?MORTAR_RULES.range+(r-1)*MORTAR_RULES.rankRange:0,radius:r?MORTAR_RULES.radius+(r-1)*MORTAR_RULES.rankRadius:0});
}
function ordered<T extends Target>(center:Readonly<Vec>,rows:readonly T[],at:number,radius:number){
 if(![center.x,center.y,at,radius].every(Number.isFinite)||radius<=0)return [];
 return rows.filter(e=>e.hp>0&&(e.emergesAt??0)<=at&&Math.hypot(e.x-center.x,e.y-center.y)<=radius)
 .sort((a,b)=>Math.hypot(a.x-center.x,a.y-center.y)-Math.hypot(b.x-center.x,b.y-center.y)||a.id-b.id);
}
export function selectMortarTarget<T extends Target>(origin:Readonly<Vec>,rows:readonly T[],at:number,rank:number):T|undefined{
 return ordered(origin,rows,at,mortarStats(rank).range)[0];
}
export function mortarContacts<T extends Target>(flight:MortarFlight,rows:readonly T[],at:number):T[]{
 if(at+1e-9<flight.impactAt)return [];
 const seen=new Set<number>(),out:T[]=[];
 for(const e of ordered(flight,rows,at,flight.radius)){
  if(seen.has(e.id))continue;
  seen.add(e.id);out.push(e);if(out.length>=MORTAR_RULES.maxTargets)break;
 }
 return out;
}
export function launchMortar(id:number,attackId:number,rank:number,at:number,origin:Readonly<Vec>,target:Readonly<Vec>):MortarFlight{
 const s=mortarStats(rank);
 return Object.freeze({id,attackId,rank,born:at,impactAt:at+MORTAR_RULES.delay,origin:Object.freeze({x:origin.x,y:origin.y}),x:target.x,y:target.y,angle:Math.atan2(target.y-origin.y,target.x-origin.x),damage:s.damage,radius:s.radius});
}
