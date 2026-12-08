export type UnstableId = 'absolute_unit' | 'badly_overcharged';
export const UNSTABLE_OPTIONS = Object.freeze({
  absolute_unit:Object.freeze({name:'Absolute Unit',gain:'+100% maximum health',cost:'−30% movement speed',health:2,move:.7,attack:1}),
  badly_overcharged:Object.freeze({name:'Badly Overcharged',gain:'+60% attack frequency',cost:'−25% maximum health',health:.75,move:1,attack:1.6}),
});
export const MACHINE_RULES=Object.freeze({appearAt:240,interactRange:90,playerClearance:150,enemyClearance:100});
export function isUnstableId(id:unknown):id is UnstableId {return id==='absolute_unit'||id==='badly_overcharged';}
export function unstableFactors(id:UnstableId|null){return id===null?{health:1,move:1,attack:1}:UNSTABLE_OPTIONS[id];}
export function preserveHealthFraction(hp:number,oldMax:number,newMax:number):number {
  return hp<=0?0:Math.min(newMax,Math.max(1,Math.round(hp/oldMax*newMax)));
}
