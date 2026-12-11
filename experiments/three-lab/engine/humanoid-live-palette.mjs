// G14D12: preview-only palette; never a persisted or purchasable skin ID.
import {HUMANOID_PALETTES} from '../creature/hero-palette-study.mjs';
const gates=['humanoidBiped','humanoidCombatReview','humanoidLiveArms','humanoidLiveHead','humanoidTalons'];
export function selectLiveHumanoidPalette(params,liveTorso,jointReview){
 const id=params.get('humanoidPalette');
 if(liveTorso!==true||jointReview!==true||gates.some(k=>params.get(k)!=='1')||typeof id!=='string'||!Object.hasOwn(HUMANOID_PALETTES,id))return null;
 return {id,colors:HUMANOID_PALETTES[id]};
}
export function pigmentSignature(geometry){
 const p=geometry?.attributes?.color;
 if(!p||p.count===0)return null;
 return [0,Math.floor(p.count/3),Math.floor(p.count*2/3),p.count-1].map(i=>[p.getX(i),p.getY(i),p.getZ(i)]);
}
