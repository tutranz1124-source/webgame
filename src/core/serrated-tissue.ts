// Run-local XP-only passive. Bleeding is target-bound, never a weapon slot.
export const SERRATED_RULES=Object.freeze({name:'Serrated Tissue',maxRank:3,cap:12,ticks:3,firstDelay:.1,interval:.5});
export type BleedExposure=Readonly<{id:number;targetId:number;nextTick:number;remaining:number;damage:number}>;
export const validSerratedRank=(rank:unknown):rank is number=>typeof rank==='number'&&Number.isSafeInteger(rank)&&rank>=0&&rank<=SERRATED_RULES.maxRank;
export const serratedDamage=(rank:number):number=>validSerratedRank(rank)&&rank>0?rank+1:0;
export function newBleedExposure(id:number,targetId:number,at:number,rank:number):BleedExposure{
 return Object.freeze({id,targetId,nextTick:at+SERRATED_RULES.firstDelay,remaining:SERRATED_RULES.ticks,damage:serratedDamage(rank)});
}
export function advanceBleedExposure(s:BleedExposure):BleedExposure|null{
 return s.remaining>1?Object.freeze({...s,nextTick:s.nextTick+SERRATED_RULES.interval,remaining:s.remaining-1}):null;
}
