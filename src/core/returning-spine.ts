// G14: one bounded returning projectile per run. Locked rank and one shared hit budget.
import {battlefieldBounds,battlefieldRay,clampBattlefield,type BattlefieldBounds,type Vec} from './feasibility.ts';
export const SPINE_RULES=Object.freeze({name:'Returning Spine',maxRank:5,damage:18,rankDamage:6,range:240,rankRange:12,outSpeed:320,returnSpeed:420,interval:1.55,hitRadius:16,maxTargets:3,maxLife:3,visualWindow:.30});
type Target=Readonly<Vec&{id:number;hp:number;emergesAt?:number}>;
export type SpinePhase='outbound'|'returning';
export type SpineFlight=Vec&{id:number;attackId:number;rank:number;born:number;angle:number;damage:number;remaining:number;phase:SpinePhase;hitIds:Set<number>};
export function spineStats(rank:number){
 const r=Number.isInteger(rank)&&rank>=1&&rank<=SPINE_RULES.maxRank?rank:0;
 return Object.freeze({damage:r?SPINE_RULES.damage+(r-1)*SPINE_RULES.rankDamage:0,range:r?SPINE_RULES.range+(r-1)*SPINE_RULES.rankRange:0});
}
export function selectSpineTarget<T extends Target>(origin:Readonly<Vec>,targets:readonly T[],at:number,rank:number):T|undefined{
 const {range}=spineStats(rank);
 if(!range||![origin.x,origin.y,at].every(Number.isFinite))return undefined;
 return targets.filter(e=>e.hp>0&&(e.emergesAt??0)<=at&&Math.hypot(e.x-origin.x,e.y-origin.y)<=range)
 .sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y)||a.id-b.id)[0];
}
export function launchSpine(id:number,attackId:number,rank:number,at:number,origin:Readonly<Vec>,angle:number,bounds:BattlefieldBounds=battlefieldBounds()):SpineFlight{
 const stats=spineStats(rank);
 return {id,attackId,rank,born:at,angle,damage:stats.damage,...origin,remaining:battlefieldRay(origin,Math.cos(angle),Math.sin(angle),bounds,stats.range),phase:'outbound',hitIds:new Set()};
}
/** Movement segment is bounded by the arena or current catch point. No damage here. */
export function spineSegment(f:Readonly<SpineFlight>,player:Readonly<Vec>,dt:number,bounds:BattlefieldBounds=battlefieldBounds()){
 const outbound=f.phase==='outbound',dx=outbound?Math.cos(f.angle):player.x-f.x,dy=outbound?Math.sin(f.angle):player.y-f.y;
 const distance=outbound?f.remaining:Math.hypot(dx,dy),length=Math.min(distance,dt*(outbound?SPINE_RULES.outSpeed:SPINE_RULES.returnSpeed)),norm=Math.hypot(dx,dy);
 return {...clampBattlefield({x:f.x+(norm?dx/norm*length:0),y:f.y+(norm?dy/norm*length:0)},bounds),length,arrived:length>=distance-1e-9};
}
/** Earliest circle entry along the actual travelled segment, then stable actor ID. */
export function spineContacts<T extends Target>(from:Readonly<Vec>,to:Readonly<Vec>,targets:readonly T[],at:number,hitIds:ReadonlySet<number>):T[]{
 const dx=to.x-from.x,dy=to.y-from.y,a=dx*dx+dy*dy,r=SPINE_RULES.hitRadius,seen=new Set(hitIds);
 const rows=targets.flatMap(e=>{
  if(e.hp<=0||(e.emergesAt??0)>at||seen.has(e.id))return [];
  const x=from.x-e.x,y=from.y-e.y,c=x*x+y*y-r*r,b=x*dx+y*dy,disc=b*b-a*c;
  const entry=c<=0?0:a>0&&disc>=0?(-b-Math.sqrt(disc))/a:Infinity;
  return Number.isFinite(entry)&&entry>=0&&entry<=1?[{e,entry}]:[];
 }).sort((a,b)=>a.entry-b.entry||a.e.id-b.e.id);
 const out:T[]=[];
 for(const {e} of rows){if(seen.size>=SPINE_RULES.maxTargets)break;if(seen.has(e.id))continue;seen.add(e.id);out.push(e);}
 return out;
}
