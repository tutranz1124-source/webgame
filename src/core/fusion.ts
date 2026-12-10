// Pure, unordered recipe resolution. No mutation of the caller's build.
export type FusionWeapon = 'bubble' | 'wiring' | 'shock' | 'spit' | 'slappy' | 'slobber' | 'acid' | 'handshake';
export type FusionRanks = Readonly<{spit:number;slappy:number;bubble:number;wiring:number;shock:number;slobber?:number;acid?:number;handshake?:number}>;
export type FusionPreview = Readonly<{
  recipe:'shock-bubbles'|'slobber-slapper'|'acid-pop'|'shocking-handshake';
  inputs:ReadonlyArray<Readonly<{id:'bubble'|'wiring'|'spit'|'slappy';rank:number}>>;
  result:Readonly<{id:'shock'|'slobber'|'acid'|'handshake';rank:number}>;
  slotsBefore:number;slotsAfter:number;
}>;
export const MAX_ACTIVE_WEAPONS = 4;
export function activeWeaponSlots(r:FusionRanks):number {
  return [r.spit,r.slappy,r.bubble,r.wiring,r.shock,r.slobber??0,r.acid??0,r.handshake??0].filter(n=>n>0).length;
}
export function transferFusionRank(a:number,b:number):number|null {
  if(![a,b].every(n=>Number.isInteger(n)&&n>=3&&n<=5))return null;
  return Math.min(3,1+Math.min(a,b)-3+Math.floor(Math.abs(a-b)/2));
}
export const FUSION_CATALOG=Object.freeze([
  Object.freeze({recipe:'shock-bubbles' as const,inputs:Object.freeze(['bubble','wiring'] as const),result:'shock' as const,name:'Shock Bubbles',experimental:false}),
  Object.freeze({recipe:'slobber-slapper' as const,inputs:Object.freeze(['spit','slappy'] as const),result:'slobber' as const,name:'Slobber Slapper',experimental:true}),
  Object.freeze({recipe:'acid-pop' as const,inputs:Object.freeze(['spit','bubble'] as const),result:'acid' as const,name:'Acid Pop',experimental:true}),
  Object.freeze({recipe:'shocking-handshake' as const,inputs:Object.freeze(['slappy','wiring'] as const),result:'handshake' as const,name:'Shocking Handshake',experimental:true})
]);
/** A source may belong to at most one currently owned fused weapon. */
export function sourceConsumed(r:FusionRanks,id:FusionPreview['inputs'][number]['id']):boolean {
  return FUSION_CATALOG.some(q=>(r[q.result]??0)>0&&q.inputs.some(input=>input===id));
}
export function validFusionRanks(r:FusionRanks):boolean {
  if(![r.spit,r.slappy,r.bubble,r.wiring,r.shock,r.slobber??0,r.acid??0,r.handshake??0].every(n=>Number.isInteger(n)&&n>=0&&n<=5)||activeWeaponSlots(r)>MAX_ACTIVE_WEAPONS)return false;
  const consumed=new Set<string>();
  for(const q of FUSION_CATALOG)if((r[q.result]??0)>0)for(const input of q.inputs){
    if(r[input]>0||consumed.has(input))return false;consumed.add(input);
  }
  return true;
}
export function resolveFusion(r:FusionRanks,a:FusionWeapon,b:FusionWeapon,experimental=false):FusionPreview|null {
  const recipe=FUSION_CATALOG.find(q=>(!q.experimental||experimental)&&((q.inputs[0]===a&&q.inputs[1]===b)||(q.inputs[0]===b&&q.inputs[1]===a)));
  if(!recipe||!validFusionRanks(r))return null;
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
    a.inputs.length===inputs.length&&a.result.id===candidate.result.id&&a.result.rank===candidate.result.rank&&a.slotsBefore===candidate.slotsBefore&&a.slotsAfter===candidate.slotsAfter;
}
