// Pure, unordered recipe resolution. No mutation of the caller's build.
export type FusionWeapon = 'bubble' | 'wiring' | 'shock' | 'spit' | 'slappy' | 'slobber' | 'acid';
export type FusionRanks = Readonly<{spit:number;slappy:number;bubble:number;wiring:number;shock:number;slobber?:number;acid?:number}>;
export type FusionPreview = Readonly<{
  recipe:'shock-bubbles'|'slobber-slapper'|'acid-pop';
  inputs:ReadonlyArray<Readonly<{id:'bubble'|'wiring'|'spit'|'slappy';rank:number}>>;
  result:Readonly<{id:'shock'|'slobber'|'acid';rank:number}>;
  slotsBefore:number;slotsAfter:number;
}>;
export const MAX_ACTIVE_WEAPONS = 4;
export function activeWeaponSlots(r:FusionRanks):number {
  return [r.spit,r.slappy,r.bubble,r.wiring,r.shock,r.slobber??0,r.acid??0].filter(n=>n>0).length;
}
export function transferFusionRank(a:number,b:number):number|null {
  if(![a,b].every(n=>Number.isInteger(n)&&n>=3&&n<=5))return null;
  return Math.min(3,1+Math.min(a,b)-3+Math.floor(Math.abs(a-b)/2));
}
export const FUSION_CATALOG=Object.freeze([
  Object.freeze({recipe:'shock-bubbles' as const,inputs:Object.freeze(['bubble','wiring'] as const),result:'shock' as const,name:'Shock Bubbles',experimental:false}),
  Object.freeze({recipe:'slobber-slapper' as const,inputs:Object.freeze(['spit','slappy'] as const),result:'slobber' as const,name:'Slobber Slapper',experimental:true}),
  Object.freeze({recipe:'acid-pop' as const,inputs:Object.freeze(['spit','bubble'] as const),result:'acid' as const,name:'Acid Pop',experimental:true})
]);
export function resolveFusion(r:FusionRanks,a:FusionWeapon,b:FusionWeapon,experimental=false):FusionPreview|null {
  const recipe=FUSION_CATALOG.find(q=>(!q.experimental||experimental)&&((q.inputs[0]===a&&q.inputs[1]===b)||(q.inputs[0]===b&&q.inputs[1]===a)));
  if(!recipe||![r.spit,r.slappy,r.bubble,r.wiring,r.shock,r.slobber??0,r.acid??0].every(n=>Number.isInteger(n)&&n>=0&&n<=5))return null;
  if((r.shock>0&&(r.bubble>0||r.wiring>0))||((r.slobber??0)>0&&(r.spit>0||r.slappy>0))||((r.acid??0)>0&&(r.spit>0||r.bubble>0||r.shock>0||(r.slobber??0)>0)))return null;
  if((r[recipe.result]??0)!==0)return null;
  const [first,second]=recipe.inputs,rank=transferFusionRank(r[first],r[second]),slotsBefore=activeWeaponSlots(r);
  if(rank===null||slotsBefore>MAX_ACTIVE_WEAPONS)return null;
  return Object.freeze({recipe:recipe.recipe,inputs:Object.freeze([
    Object.freeze({id:first,rank:r[first]}),Object.freeze({id:second,rank:r[second]})
  ]),result:Object.freeze({id:recipe.result,rank}),slotsBefore,slotsAfter:slotsBefore-1});
}
export function sameFusion(a:FusionPreview,b:unknown):boolean {
  if(!b||typeof b!=='object')return false;
  const candidate=b as Partial<FusionPreview>;
  const inputs=candidate.inputs;
  if(!Array.isArray(inputs)||!candidate.result)return false;
  return a.recipe===candidate.recipe&&a.inputs.every((input,i)=>input.id===inputs[i]?.id&&input.rank===inputs[i]?.rank)&&
    a.inputs.length===candidate.inputs.length&&a.result.id===candidate.result.id&&a.result.rank===candidate.result.rank&&a.slotsBefore===candidate.slotsBefore&&a.slotsAfter===candidate.slotsAfter;
}
