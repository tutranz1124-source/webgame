// G08A7.1: bounded, stationary-compatible persistent weapon. All times are simulation seconds.
export const ACID_TRAIL_RULES=Object.freeze({name:'Acid Trail',maxRank:5,radius:112,rankRadius:8,damage:5,rankDamage:2,depositInterval:1.2,tickInterval:.6,lifetime:3.6,cap:4});
type Point=Readonly<{x:number;y:number}>;
export type AcidPool=Readonly<Point & {id:number;born:number;expiresAt:number;radius:number;damage:number}>;
export function acidTrailStats(level:number){
 const r=Number.isInteger(level)&&level>=1&&level<=ACID_TRAIL_RULES.maxRank?level:0;
 return Object.freeze({radius:r?ACID_TRAIL_RULES.radius+(r-1)*ACID_TRAIL_RULES.rankRadius:0,damage:r?ACID_TRAIL_RULES.damage+(r-1)*ACID_TRAIL_RULES.rankDamage:0});
}
export function activeAcidPools(pools:readonly AcidPool[],elapsed:number):readonly AcidPool[]{
 return pools.filter(p=>p.born<=elapsed&&p.expiresAt>elapsed);
}
export function depositAcidPool(pools:readonly AcidPool[],id:number,position:Point,elapsed:number,level:number):readonly AcidPool[]{
 const stats=acidTrailStats(level),active=activeAcidPools(pools,elapsed);
 if(!stats.damage||!Number.isSafeInteger(id)||id<=0||!Number.isFinite(position.x)||!Number.isFinite(position.y)||!Number.isFinite(elapsed))return active;
 return [...active,Object.freeze({id,x:position.x,y:position.y,born:elapsed,expiresAt:elapsed+ACID_TRAIL_RULES.lifetime,...stats})].slice(-ACID_TRAIL_RULES.cap);
}
/** One strongest eligible pool per target per tick; oldest ID breaks equal-damage ties. */
export function acidPoolAt(pools:readonly AcidPool[],target:Point,elapsed:number):AcidPool|undefined {
 let best:AcidPool|undefined;
 for(const p of pools)if(p.born<=elapsed&&p.expiresAt>elapsed&&Math.hypot(target.x-p.x,target.y-p.y)<=p.radius&&(!best||p.damage>best.damage||p.damage===best.damage&&p.id<best.id))best=p;
 return best;
}
