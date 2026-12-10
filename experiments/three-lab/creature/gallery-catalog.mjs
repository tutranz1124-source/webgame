// Original art inspection fixtures only. Never a playable build or combat event.
import {ART_SPECIALIZATIONS} from './specialization-art.mjs';
export const GALLERY_WEAPONS=Object.freeze(['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone']);
export const GALLERY_RANKS=Object.freeze([1,3,5]);
export function evolutionGalleryFixtures(){
 const rows=[{id:'g08-base',kind:'player',progression:{},mode:'idle',art:true}];
 for(const weapon of GALLERY_WEAPONS)for(const rank of GALLERY_RANKS)rows.push({id:'g08-'+weapon+'-'+rank,kind:'player',progression:{[weapon]:rank},mode:'art-evolution',art:true});
 for(const passive of ['membrane','regeneration'])for(const rank of [1,2,3])rows.push({id:'g08-'+passive+'-'+rank,kind:'player',progression:{[passive]:rank},mode:'idle',art:true});
 for(const [id,choices] of Object.entries(ART_SPECIALIZATIONS))for(const choice of choices)rows.push({id:'g08-specialization-'+choice,kind:'player',progression:{[id]:3,specializations:{[id]:choice}},mode:'idle',art:true});
 rows.push({id:'g08-a2-dual-defense',kind:'player',progression:{fortress:3,membrane:3,regeneration:3},mode:'idle',art:true});
 rows.push({id:'g08-retained-passives',kind:'player',progression:{kinetic:3,fortress:3},mode:'art-evolution',art:true});
 return rows;
}
// Art-only descriptors are deliberately separate from the canonical rank map.
export function appendageGalleryFixtures(){
 const rows=[];
 for(const form of ['tendril','spines'])for(const rank of GALLERY_RANKS)
  rows.push({id:'art-'+form+'-'+rank,kind:'player',progression:{},mode:'idle',art:true,appendage:{form,rank}});
 return rows;
}
export function galleryArtCues(time,reduced=false){
 const q=reduced?0:(1+Math.sin((Number.isFinite(time)?time:0)*5))/2,r=reduced?0:1-q;
 return {spitCharge:q,spitRelease:r,slapCharge:q,slapReach:r,bubbleCharge:q,bubbleRelease:r,electricCharge:q,electricRelease:r,fortressCharge:q,fortressRelease:r};
}
