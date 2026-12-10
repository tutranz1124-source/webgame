/** Experimental Panic Button: stationary, non-retargeting explosion. */
export const EXPLODER=Object.freeze({hp:24,speed:68,triggerRange:58,radius:78,windup:1.15,damage:18,cap:2,appearAt:165});
export type ExploderState={phase:'approach'|'windup';remaining:number};
export function newExploder():ExploderState{return {phase:'approach',remaining:0};}
export const SYNERGY_RULES=Object.freeze({conductiveDuration:2.5,wiringMultiplier:1.25});
/** Only independent wiring benefits from surviving ordinary bubble targets. */
export function wiringHitDamage(base:number,until:number|undefined,elapsed:number,enabled:boolean):number {
 return enabled&&until!==undefined&&until>elapsed?Math.round(base*SYNERGY_RULES.wiringMultiplier):base;
}

/** Splitter parents reserve one additional actor slot for two non-recursive children. */
export const SPLITTER=Object.freeze({hp:42,childHp:12,children:2,cap:2,appearAt:240,threat:3,offset:18});
export type SplitterKind='parent'|'child';
export function reservedActorCount(actors:readonly Readonly<{hp:number;splitter?:SplitterKind}>[]):number {
 return actors.reduce((n,e)=>n+(e.hp>0?(e.splitter==='parent'?SPLITTER.children:1):0),0);
}
export function splitPositions(x:number,y:number,id:number,world:number,radius:number):readonly Readonly<{x:number;y:number}>[]{
 const angle=(id%8)*Math.PI/4,clamp=(n:number)=>Math.max(radius,Math.min(world-radius,n));
 return Object.freeze([-1,1].map(side=>Object.freeze({x:clamp(x+side*Math.cos(angle)*SPLITTER.offset),y:clamp(y+side*Math.sin(angle)*SPLITTER.offset)})));
}

/** G08A6: Tendril wounds prime Bone Spikes; no extra hit or recursive proc. */
export const FRACTURE_RULES=Object.freeze({minimumRank:2,duration:2,damageFactor:1.25});
export function fractureReady(enabled:boolean,tendril:number,bone:number):boolean {
 return enabled===true&&Number.isInteger(tendril)&&Number.isInteger(bone)&&tendril>=FRACTURE_RULES.minimumRank&&tendril<=5&&bone>=FRACTURE_RULES.minimumRank&&bone<=5;
}
export function fractureActive(until:number|undefined,elapsed:number):boolean {
 return typeof until==='number'&&Number.isFinite(until)&&Number.isFinite(elapsed)&&until>elapsed;
}
