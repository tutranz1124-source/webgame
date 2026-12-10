// G08A7.5: one straight directional discharge, no chain or radial damage.
export const HORN_RULES=Object.freeze({name:'Bioelectric Horn',maxRank:5,length:250,rankLength:10,halfWidth:22,damage:22,rankDamage:6,interval:1.6,maxTargets:3});
type Point=Readonly<{x:number;y:number}>;
type Target=Point&Readonly<{id:number;hp:number;emergesAt?:number}>;
export function hornStats(level:number){
 const r=Number.isInteger(level)&&level>=1&&level<=HORN_RULES.maxRank?level:0;
 return Object.freeze({length:r?HORN_RULES.length+(r-1)*HORN_RULES.rankLength:0,damage:r?HORN_RULES.damage+(r-1)*HORN_RULES.rankDamage:0,halfWidth:HORN_RULES.halfWidth});
}
export function selectHornDischarge<T extends Target>(origin:Point,targets:readonly T[],at:number,level:number){
 const stats=hornStats(level);
 if(!stats.damage||![origin.x,origin.y,at].every(Number.isFinite))return undefined;
 const active=targets.filter(e=>e.hp>0&&(e.emergesAt??0)<=at&&Number.isFinite(e.x)&&Number.isFinite(e.y));
 const nearest=active.filter(e=>Math.hypot(e.x-origin.x,e.y-origin.y)<=stats.length)
 .sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y)||a.id-b.id)[0];
 if(!nearest)return undefined;
 const angle=Math.atan2(nearest.y-origin.y,nearest.x-origin.x),dx=Math.cos(angle),dy=Math.sin(angle);
 const seen=new Set<number>();
 const hits=active.map(e=>({e,along:(e.x-origin.x)*dx+(e.y-origin.y)*dy,across:Math.abs((e.x-origin.x)*dy-(e.y-origin.y)*dx)}))
 .filter(h=>h.along>=-1e-9&&h.along<=stats.length+1e-9&&h.across<=stats.halfWidth+1e-9)
 .sort((a,b)=>a.along-b.along||a.across-b.across||a.e.id-b.e.id)
 .filter(h=>{if(seen.has(h.e.id))return false;seen.add(h.e.id);return true;}).slice(0,HORN_RULES.maxTargets).map(h=>h.e);
 return {angle,...stats,targets:hits};
}
