import {XP_WEAPON_IDS,XP_WEAPON_CATALOG,isXpWeaponId,type XpWeaponRanks} from './xp-weapon-registry.ts';
import {EVOLUTION_WEAPONS,validEvolutionRanks,type EvolutionRanks} from './evolution.ts';
// Single fusion registry. All mutations are run-local; passive sources do not occupy weapon slots.
export const WEAPON_IDS=['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress',...EVOLUTION_WEAPONS,...XP_WEAPON_IDS] as const;
export type FusionWeapon=typeof WEAPON_IDS[number];
export type FusionInput='spit'|'slappy'|'bubble'|'wiring'|'speed'|'health';
export type FusionResult='shock'|'slobber'|'acid'|'handshake'|'neural'|'kinetic'|'fortress';
export type FusionRanks=Readonly<{spit:number;slappy:number;bubble:number;wiring:number;shock:number;slobber?:number;acid?:number;handshake?:number;neural?:number;kinetic?:number;fortress?:number;speed?:number;health?:number}>&EvolutionRanks&XpWeaponRanks;
export const FUSION_CATALOG=Object.freeze([
 Object.freeze({recipe:'shock-bubbles' as const,inputs:Object.freeze(['bubble','wiring'] as const),result:'shock' as const,name:'Shock Bubbles',experimental:false,g08:false,description:'Charged bubbles burst then chain.'}),
 Object.freeze({recipe:'slobber-slapper' as const,inputs:Object.freeze(['spit','slappy'] as const),result:'slobber' as const,name:'Slobber Slapper',experimental:true,g08:false,description:'Sweeping limb ejects a three-shot goo fan.'}),
 Object.freeze({recipe:'acid-pop' as const,inputs:Object.freeze(['spit','bubble'] as const),result:'acid' as const,name:'Acid Pop',experimental:true,g08:false,description:'Fast acid glob bursts in an area.'}),
 Object.freeze({recipe:'shocking-handshake' as const,inputs:Object.freeze(['slappy','wiring'] as const),result:'handshake' as const,name:'Shocking Handshake',experimental:true,g08:false,description:'Sweeping strike chains to up to three other targets.'}),
 Object.freeze({recipe:'neural-venom' as const,inputs:Object.freeze(['spit','wiring'] as const),result:'neural' as const,name:'Neural Venom',experimental:true,g08:true,description:'Projectile chains on actual contact.'}),
 Object.freeze({recipe:'kinetic-slam' as const,inputs:Object.freeze(['slappy','speed'] as const),result:'kinetic' as const,name:'Kinetic Slam',experimental:true,g08:true,description:'Sweeps even while stationary; movement builds a bounded bonus. Can break one incoming projectile per sweep. Retains Spring Legs rank 3.'}),
 Object.freeze({recipe:'living-fortress' as const,inputs:Object.freeze(['bubble','health'] as const),result:'fortress' as const,name:'Living Fortress',experimental:true,g08:true,description:'Regenerating shield; slow autonomous pulse and stronger radial burst on shield break. Retains Thick Skin rank 3.'})
]);
export type FusionPreview=Readonly<{recipe:typeof FUSION_CATALOG[number]['recipe'];inputs:ReadonlyArray<Readonly<{id:FusionInput;rank:number}>>;result:Readonly<{id:FusionResult;rank:number}>;slotsBefore:number;slotsAfter:number}>;
export const MAX_ACTIVE_WEAPONS=4;
export const fusionInputKind=(id:FusionInput):'weapon'|'passive'=>id==='speed'||id==='health'?'passive':'weapon';
export const fusionRankCap=(id:FusionInput|FusionWeapon):number=>id==='speed'||id==='health'?3:isXpWeaponId(id)?XP_WEAPON_CATALOG[id].maxRank:5;
export function activeWeaponSlots(r:FusionRanks):number{return WEAPON_IDS.filter(id=>(r[id]??0)>0).length;}
export function transferFusionRank(a:number,b:number):number|null {
 if(![a,b].every(n=>Number.isInteger(n)&&n>=3&&n<=5))return null;
 return Math.min(3,1+Math.min(a,b)-3+Math.floor(Math.abs(a-b)/2));
}
export function sourceConsumed(r:FusionRanks,id:FusionInput):boolean {
 return FUSION_CATALOG.some(q=>(r[q.result]??0)>0&&(q.inputs as readonly FusionInput[]).includes(id));
}
export function validFusionRanks(r:FusionRanks):boolean {
 if(!validEvolutionRanks(r)||![r.spit,r.slappy,r.bubble,r.wiring,r.shock].every(n=>Number.isInteger(n)&&n>=0&&n<=5))return false;
 if(![...WEAPON_IDS,'speed','health'] .every(id=>{const k=id as FusionWeapon|FusionInput,n=r[k]??0;return Number.isInteger(n)&&n>=0&&n<=fusionRankCap(k);})||activeWeaponSlots(r)>MAX_ACTIVE_WEAPONS)return false;
 const consumed=new Set<FusionInput>();
 for(const q of FUSION_CATALOG)if((r[q.result]??0)>0)for(const input of q.inputs){
  if((r[input]??0)>0||consumed.has(input))return false;consumed.add(input);
 }
 return true;
}
export function resolveFusion(r:FusionRanks,a:FusionWeapon|FusionInput,b:FusionWeapon|FusionInput,experimental=false,g08=false):FusionPreview|null {
 const recipe=FUSION_CATALOG.find(q=>(!q.experimental||experimental)&&(!q.g08||g08)&&((q.inputs[0]===a&&q.inputs[1]===b)||(q.inputs[0]===b&&q.inputs[1]===a)));
 if(!recipe||!validFusionRanks(r)||(r[recipe.result]??0)!==0)return null;
 const [first,second]=recipe.inputs,firstRank=r[first]??0,secondRank=r[second]??0,rank=transferFusionRank(firstRank,secondRank),slotsBefore=activeWeaponSlots(r);
 if(rank===null)return null;
 const consumedWeapons=recipe.inputs.filter(id=>fusionInputKind(id)==='weapon').length;
 return Object.freeze({recipe:recipe.recipe,inputs:Object.freeze([Object.freeze({id:first,rank:firstRank}),Object.freeze({id:second,rank:secondRank})]),result:Object.freeze({id:recipe.result,rank}),slotsBefore,slotsAfter:slotsBefore-consumedWeapons+1});
}
export function sameFusion(a:FusionPreview,b:unknown):boolean {
 if(!b||typeof b!=='object')return false;
 const candidate=b as Partial<FusionPreview>,inputs=candidate.inputs;
 if(!Array.isArray(inputs)||!candidate.result)return false;
 return a.recipe===candidate.recipe&&a.inputs.every((input,i)=>input.id===inputs[i]?.id&&input.rank===inputs[i]?.rank)&&a.inputs.length===inputs.length&&a.result.id===candidate.result.id&&a.result.rank===candidate.result.rank&&a.slotsBefore===candidate.slotsBefore&&a.slotsAfter===candidate.slotsAfter;
}
