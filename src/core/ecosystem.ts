/** Experimental Panic Button: stationary, non-retargeting explosion. */
export const EXPLODER=Object.freeze({hp:24,speed:68,triggerRange:58,radius:78,windup:1.15,damage:18,cap:2,appearAt:165});
export type ExploderState={phase:'approach'|'windup';remaining:number};
export function newExploder():ExploderState{return {phase:'approach',remaining:0};}
export const SYNERGY_RULES=Object.freeze({conductiveDuration:2.5,wiringMultiplier:1.25});
/** Only independent wiring benefits from surviving ordinary bubble targets. */
export function wiringHitDamage(base:number,until:number|undefined,elapsed:number,enabled:boolean):number {
 return enabled&&until!==undefined&&until>elapsed?Math.round(base*SYNERGY_RULES.wiringMultiplier):base;
}
