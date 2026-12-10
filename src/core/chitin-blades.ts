// G08A7.3: physical orbit contacts, not a radial burst or a renderer-owned hitbox.
export const CHITIN_RULES=Object.freeze({name:'Chitin Blades',maxRank:5,orbitRadius:106,rankRadius:3,contactRadius:27,damage:12,rankDamage:4,angularSpeed:Math.PI,contactCooldown:.65});
type Point=Readonly<{x:number;y:number}>;
export type ChitinBlade=Readonly<Point&{id:number;angle:number;radius:number;contactRadius:number}>;
export function chitinStats(level:number){
 const r=Number.isInteger(level)&&level>=1&&level<=CHITIN_RULES.maxRank?level:0;
 return Object.freeze({count:r?2+Math.floor((r-1)/2):0,radius:r?CHITIN_RULES.orbitRadius+(r-1)*CHITIN_RULES.rankRadius:0,damage:r?CHITIN_RULES.damage+(r-1)*CHITIN_RULES.rankDamage:0});
}
export function chitinPhase(phase:number,dt:number,attackFactor:number):number{
 if(![phase,dt,attackFactor].every(Number.isFinite)||dt<0||attackFactor<=0)return 0;
 const turn=2*Math.PI;return ((phase+CHITIN_RULES.angularSpeed*Math.min(dt,.1)*Math.min(attackFactor,3))%turn+turn)%turn;
}
export function chitinBlades(origin:Point,level:number,phase:number):readonly ChitinBlade[]{
 const s=chitinStats(level);if(![origin.x,origin.y,phase].every(Number.isFinite))return Object.freeze([]);
 return Object.freeze(Array.from({length:s.count},(_,i)=>{const angle=phase+i*2*Math.PI/s.count;return Object.freeze({id:i+1,angle,x:origin.x+Math.cos(angle)*s.radius,y:origin.y+Math.sin(angle)*s.radius,radius:s.radius,contactRadius:CHITIN_RULES.contactRadius});}));
}
export function chitinContact(blades:readonly ChitinBlade[],target:Point):ChitinBlade|undefined {
 let best:ChitinBlade|undefined,distance=Infinity;
 for(const b of blades){const d=Math.hypot(target.x-b.x,target.y-b.y);if(d<=b.contactRadius&&(d<distance||d===distance&&b.id<(best?.id??Infinity))){best=b;distance=d;}}
 return best;
}
