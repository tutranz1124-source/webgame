// Pure, unordered recipe resolution. No mutation of the caller's build.
export type FusionWeapon = 'bubble' | 'wiring' | 'shock';
export type FusionRanks = Readonly<{spit:number;slappy:number;bubble:number;wiring:number;shock:number}>;
export type FusionPreview = Readonly<{
  recipe:'shock-bubbles';
  inputs:ReadonlyArray<Readonly<{id:'bubble'|'wiring';rank:number}>>;
  result:Readonly<{id:'shock';rank:number}>;
  slotsBefore:number;slotsAfter:number;
}>;
export const MAX_ACTIVE_WEAPONS = 4;
export function activeWeaponSlots(r:FusionRanks):number {
  return [r.spit,r.slappy,r.bubble,r.wiring,r.shock].filter(n=>n>0).length;
}
export function transferFusionRank(a:number,b:number):number|null {
  if(![a,b].every(n=>Number.isInteger(n)&&n>=3&&n<=5))return null;
  return Math.min(3,1+Math.min(a,b)-3+Math.floor(Math.abs(a-b)/2));
}
export function resolveFusion(r:FusionRanks,a:FusionWeapon,b:FusionWeapon):FusionPreview|null {
  if(!((a==='bubble'&&b==='wiring')||(a==='wiring'&&b==='bubble')))return null;
  if(![r.spit,r.slappy,r.bubble,r.wiring,r.shock].every(n=>Number.isInteger(n)&&n>=0&&n<=5)||r.shock!==0)return null;
  const rank=transferFusionRank(r.bubble,r.wiring),slotsBefore=activeWeaponSlots(r);
  if(rank===null||slotsBefore>MAX_ACTIVE_WEAPONS)return null;
  return Object.freeze({recipe:'shock-bubbles',inputs:Object.freeze([
    Object.freeze({id:'bubble' as const,rank:r.bubble}),Object.freeze({id:'wiring' as const,rank:r.wiring})
  ]),result:Object.freeze({id:'shock' as const,rank}),slotsBefore,slotsAfter:slotsBefore-1});
}
export function sameFusion(a:FusionPreview,b:FusionPreview):boolean {
  return a.recipe===b.recipe&&a.inputs.every((input,i)=>input.id===b.inputs[i]?.id&&input.rank===b.inputs[i]?.rank)&&
    a.inputs.length===b.inputs.length&&a.result.id===b.result.id&&a.result.rank===b.result.rank&&a.slotsBefore===b.slotsBefore&&a.slotsAfter===b.slotsAfter;
}
