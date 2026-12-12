// Original art inspection fixtures only. Never a playable build or combat event.
import {ART_SPECIALIZATIONS} from './specialization-art.mjs';
import {HERO_FORM_STUDIES} from '../anatomy.mjs';
export const GALLERY_WEAPONS=Object.freeze(['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone']);
export const GALLERY_RANKS=Object.freeze([1,3,5]);
export function evolutionGalleryFixtures(){
 const rows=[{id:'g08-base',kind:'player',progression:{},mode:'idle',art:true}];
 for(const weapon of GALLERY_WEAPONS)for(const rank of GALLERY_RANKS)rows.push({id:'g08-'+weapon+'-'+rank,kind:'player',progression:{[weapon]:rank},mode:'art-evolution',art:true});
 for(const passive of ['membrane','regeneration'])for(const rank of [1,2,3])rows.push({id:'g08-'+passive+'-'+rank,kind:'player',progression:{[passive]:rank},mode:'idle',art:true});
 for(const [id,choices] of Object.entries(ART_SPECIALIZATIONS))for(const choice of choices)rows.push({id:'g08-specialization-'+choice,kind:'player',progression:{[id]:3,specializations:{[id]:choice}},mode:'idle',art:true});
 for(const cue of ['pulse','break'])rows.push({id:'g08-fortress-'+cue,kind:'player',progression:{fortress:3},mode:'idle',art:true,fortressCue:cue});
 rows.push({id:'g08-a2-dual-defense',kind:'player',progression:{fortress:3,membrane:3,regeneration:3},mode:'idle',art:true});
 rows.push({id:'g08-retained-passives',kind:'player',progression:{kinetic:3,fortress:3},mode:'art-evolution',art:true});
 return rows;
}
// A7.1 authoritative ID; synthetic visual poses only, no core pool simulation.
export function secretionGalleryFixtures(){
 return [1,3,5].map(rank=>({id:'g10-acidTrail-'+rank,kind:'player',progression:{acidTrail:rank},mode:'art-evolution',art:true,secretionArt:true})).concat([{id:'g10-acidTrail-mixed',kind:'player',progression:{acidTrail:5,acid:5,wiring:3,bone:3},mode:'art-evolution',art:true,secretionArt:true}]);
}
// A7.2 accepted registry ID, art-only pose inputs (not infection simulation).
export function seedGalleryFixtures(){
 return [1,3,5].map(rank=>({id:'g10-parasiteSeeds-'+rank,kind:'player',progression:{parasiteSeeds:rank},mode:'art-evolution',art:true,seedArt:true})).concat([{id:'g10-parasiteSeeds-mixed',kind:'player',progression:{parasiteSeeds:5,acidTrail:5,wiring:3,bone:3},mode:'art-evolution',art:true,seedArt:true,secretionArt:true}]);
}
// A7.3 orbit review uses explicit synthetic blade rows, never combat.
export function chitinGalleryFixtures(){
 return [1,3,5].map(rank=>({id:'g10-chitinBlades-'+rank,kind:'player',progression:{chitinBlades:rank},mode:'idle',art:true,chitinArt:true})).concat([{id:'g10-chitinBlades-mixed',kind:'player',progression:{chitinBlades:5,parasiteSeeds:3,acidTrail:3,bone:3},mode:'idle',art:true,chitinArt:true}]);
}
// A7.4 visual reference only, no exposure or cloud simulation.
export function toxicGalleryFixtures(){
 return [1,3,5].map(rank=>({id:'g10-toxicGlands-'+rank,kind:'player',progression:{toxicGlands:rank},mode:'art-evolution',art:true,toxicArt:true})).concat([{id:'g10-toxicGlands-mixed',kind:'player',progression:{toxicGlands:5,acidTrail:5,parasiteSeeds:3,chitinBlades:3},mode:'art-evolution',art:true,toxicArt:true,seedArt:true,secretionArt:true,chitinArt:true}]);
}
// A7.5 art-only horn rank reference; no simulated discharge.
export function hornGalleryFixtures(){
 return [1,3,5].map(rank=>({id:'g10-bioelectricHorn-'+rank,kind:'player',progression:{bioelectricHorn:rank},mode:'art-evolution',art:true,hornArt:true})).concat([{id:'g10-bioelectricHorn-mixed',kind:'player',progression:{bioelectricHorn:5,toxicGlands:5,parasiteSeeds:3,acidTrail:3},mode:'art-evolution',art:true,hornArt:true,toxicArt:true,seedArt:true,secretionArt:true}]);
}
// Frozen list of the A7.6 five direct art families; not a gameplay registry.
export const DIRECT_ART_IDS=Object.freeze(['acidTrail','parasiteSeeds','chitinBlades','toxicGlands','bioelectricHorn']);
const directFlags=Object.freeze({acidTrail:'secretionArt',parasiteSeeds:'seedArt',chitinBlades:'chitinArt',toxicGlands:'toxicArt',bioelectricHorn:'hornArt'});
export function directMixedGalleryFixtures(){
 return DIRECT_ART_IDS.map(omitted=>{
  const ids=DIRECT_ART_IDS.filter(id=>id!==omitted);
  return {id:'g10-direct-mix-without-'+omitted,kind:'player',progression:Object.fromEntries(ids.map(id=>[id,5])),mode:'idle',art:true,directRankStudy:true,...Object.fromEntries(ids.map(id=>[directFlags[id],true]))};
 });
}
// Explicit art-only timeline. All four installed weapons grow together,
// so rank changes are repeatable; the actual game never uses this schedule.
export function directStudyProgression(progression,time){
 const rank=time<.6?1:time<1.4?3:5;
 return Object.fromEntries(Object.keys(progression).map(id=>[id,rank]));
}
// A7.7 passive rank study. Melee weapon present as required for acquisition;
 // no synthetic bleed, extra attack or currency.
export function serratedGalleryFixtures(){
 return [1,2,3].map(rank=>({id:'g10-serratedTissue-'+rank,kind:'player',progression:{slappy:3,serratedTissue:rank},mode:'idle',art:true})).concat([{id:'g10-serratedTissue-mixed',kind:'player',progression:{chitinBlades:5,acidTrail:3,parasiteSeeds:3,toxicGlands:3,serratedTissue:3},mode:'idle',art:true,chitinArt:true,secretionArt:true,seedArt:true,toxicArt:true}]);
}
// A7.8 static installed membrane panels. No simulated incoming damage.
export function adaptiveGalleryFixtures(){
 return [1,2,3].map(rank=>({id:'g11-adaptiveMembrane-'+rank,kind:'player',progression:{adaptiveMembrane:rank},mode:'idle',art:true})).concat([{id:'g11-adaptiveMembrane-mixed',kind:'player',progression:{fortress:3,acidTrail:3,bioelectricHorn:3,chitinBlades:3,adaptiveMembrane:3,membrane:3,regeneration:3,serratedTissue:3},mode:'idle',art:true,chitinArt:true,secretionArt:true,hornArt:true}]);
}
// Art-only descriptors are deliberately separate from the canonical rank map.
export function appendageGalleryFixtures(){
 const rows=[];
 for(const form of ['tendril','spines'])for(const rank of GALLERY_RANKS)
  rows.push({id:'art-'+form+'-'+rank,kind:'player',progression:{},mode:'idle',art:true,appendage:{form,rank}});
 return rows;
}
export function galleryArtCues(time,reduced=false,fortressCue){
 const q=reduced?0:(1+Math.sin((Number.isFinite(time)?time:0)*5))/2,r=reduced?0:1-q;
 if(fortressCue==='pulse'||fortressCue==='break')return {fortressCharge:0,fortressRelease:fortressCue==='break'?r:0,fortressPulse:fortressCue==='pulse'?r:0};
 return {spitCharge:q,spitRelease:r,slapCharge:q,slapReach:r,bubbleCharge:q,bubbleRelease:r,electricCharge:q,electricRelease:r,fortressCharge:q,fortressRelease:r};
}

// Matched, static installed ranks for the G13 art gallery. These are not
// real acquisition receipts, attacks or accepted gameplay snapshots.
export function heroFormGalleryFixtures(){
 return ['classic',...HERO_FORM_STUDIES].flatMap(form=>[0,...GALLERY_RANKS].map(rank=>({
  id:'g13-hero-'+form+'-'+(rank===0?'base':rank),kind:'player',mode:'idle',art:true,
  heroStudy:true,heroDetail:true,heroForm:form,heroMaterials:true,
  progression:rank===0?{}:{chitinBlades:rank,bioelectricHorn:rank},
  ...(rank?{chitinArt:true}:{}),
 })));
}
// Matched Athletic baseline rows already exist; these four rows change only face presentation.
export function heroFaceGalleryFixtures(){
 return heroFormGalleryFixtures().filter(f=>f.heroForm==='athletic').map(f=>({...f,id:f.id.replace('g13-hero-athletic-','g13-hero-athletic-face-'),heroFaceStudy:'integrated'}));
}
// Same Athletic face and installed ranks; only limb sculpture differs.
export function heroLimbGalleryFixtures(){
 return heroFaceGalleryFixtures().map(f=>({...f,id:f.id.replace('-face-','-limbs-'),heroLimbStudy:'sculpted'}));
}
// G14 upright art-only pose. No gameplay skeleton or saved skin ID.
export function humanoidGalleryFixtures(){
 return heroLimbGalleryFixtures().map(f=>({...f,id:f.id.replace('g13-hero-athletic-limbs-','g14-hero-humanoid-'),heroHumanoidStudy:'upright'}));
}
// Matched G14 C1 vs sculpted carapace study, unchanged joints and palette.
export function humanoidRefinedGalleryFixtures(){
 return humanoidGalleryFixtures().map(f=>({...f,id:f.id.replace('g14-hero-humanoid-','g14-hero-carapace-'),heroHumanoidRefinement:'carapace'}));
}
export function humanoidTorsoGalleryFixtures(){
 return humanoidRefinedGalleryFixtures().map(f=>({...f,id:f.id.replace('g14-hero-carapace-','g14-hero-integrated-'),heroHumanoidTorso:'integrated'}));
}
// G14C4: matched simultaneous direct organ study; installed ranks are synthetic.
export function humanoidMixedOrganGalleryFixtures(){
 return [...humanoidRefinedGalleryFixtures(),...humanoidTorsoGalleryFixtures()].filter(f=>f.progression.bioelectricHorn).map(f=>{
  const rank=f.progression.bioelectricHorn;
  return {...f,id:f.id.replace('-'+rank,'-mixed-'+rank),progression:{...f.progression,acidTrail:rank,parasiteSeeds:rank,toxicGlands:rank}};
 });
}
export function humanoidExtremityGalleryFixtures(){
 return humanoidTorsoGalleryFixtures().map(f=>({...f,id:f.id.replace('g14-hero-integrated-','g14-hero-talons-'),heroHumanoidExtremities:'talons'}));
}
// Weapon concept rows deliberately do not invent accepted core progression or attacks.
export function humanoidStarterArtGalleryFixtures(){
 const base=humanoidExtremityGalleryFixtures()[0];
 return ['pistonFist','returningSpine'].flatMap(weapon=>[1,3,5].map(rank=>({...base,id:'g14-art-'+weapon+'-'+rank,starterWeaponArt:{weapon,rank}})));
}
export function humanoidMaskGalleryFixtures(){
 return humanoidExtremityGalleryFixtures().map(f=>({...f,id:f.id.replace('g14-hero-talons-','g14-hero-mask-'),heroHumanoidMask:'predator'}));
}
export function humanoidPaletteGalleryFixtures(){
 return ['infernal','venom','chitin'].flatMap(palette=>humanoidMaskGalleryFixtures().map(f=>({...f,id:f.id.replace('g14-hero-mask-','g14-hero-'+palette+'-'),heroHumanoidPalette:palette})));
}
export function humanoidMortarArtGalleryFixtures(){
 const base=humanoidMaskGalleryFixtures()[0];
 return [1,3,5].map(rank=>({...base,id:'g14-art-sporeMortar-'+rank,starterWeaponArt:{weapon:'sporeMortar',rank}}));
}
export function humanoidCarapaceArtGalleryFixtures(){
 const base=humanoidMaskGalleryFixtures()[0];
 return [1,3,5].map(rank=>({...base,id:'g14-art-reactiveCarapace-'+rank,starterWeaponArt:{weapon:'reactiveCarapace',rank}}));
}
// Matched coherent armor review: same pose, palette, rank and camera, art only.
export function humanoidCoherentArmorGalleryFixtures(){
 const base=humanoidMaskGalleryFixtures()[0];
 return ['infernal','bioelectric'].flatMap(palette=>[1,5].flatMap(rank=>['baseline','coherent'].map(variant=>({...base,id:'g14-coherent-'+palette+'-r'+rank+'-'+variant,heroHumanoidPalette:palette,heroCoherentArmor:variant==='coherent',starterWeaponArt:{weapon:'pistonFist',rank}}))));
}
// G14C28: matched coherent armor, forged versus siege gauntlet only.
export function humanoidSiegePistonGalleryFixtures(){
 return humanoidCoherentArmorGalleryFixtures().filter(f=>f.heroCoherentArmor).flatMap(f=>['forged','siege'].map(variant=>({...f,id:f.id.replace('g14-coherent-','g14-siege-').replace('-coherent','-'+variant),heroSiegePiston:variant==='siege'})));
}
// G15 equipment-only gallery. No earned tier or playable weapon is asserted.
export function bridgeboundWarriorGalleryFixtures(){
 const base=humanoidTorsoGalleryFixtures()[0];
 return ['initiate','adept','master'].map(tier=>({...base,id:'g15-warrior-'+tier,progression:{},heroHumanoidPalette:'infernal',bridgeboundArtTier:tier}));
}
// Only the explicit art fixtures enable the pilot. Legacy gallery rows and
// all gameplay callers retain their existing rendering options.
export function heroStudyRigOptions(fixture){
 return fixture?.kind==='player'&&fixture.heroStudy===true
  ?{heroDetail:true,heroForm:fixture.heroForm,heroMaterials:true,...(fixture.heroForm==='athletic'&&fixture.heroFaceStudy==='integrated'?{heroFaceStudy:'integrated'}:{}),...(fixture.heroForm==='athletic'&&fixture.heroLimbStudy==='sculpted'?{heroLimbStudy:'sculpted'}:{}),...(fixture.heroForm==='athletic'&&fixture.heroHumanoidStudy==='upright'?{heroHumanoidStudy:'upright'}:{}),...(fixture.heroHumanoidRefinement==='carapace'?{heroHumanoidRefinement:'carapace'}:{}),...(fixture.heroHumanoidTorso==='integrated'?{heroHumanoidTorso:'integrated'}:{}),...(fixture.heroHumanoidExtremities==='talons'?{heroHumanoidExtremities:'talons'}:{}),...(fixture.starterWeaponArt?{starterWeaponArt:fixture.starterWeaponArt}:{}),...(fixture.heroHumanoidMask==='predator'?{heroHumanoidMask:'predator'}:{}),...(fixture.heroHumanoidPalette?{heroHumanoidPalette:fixture.heroHumanoidPalette}:{}),...(fixture.bridgeboundArtTier?{bridgeboundArtTier:fixture.bridgeboundArtTier}:{}),...(fixture.heroCoherentArmor===true?{heroCoherentArmor:true}:{}),...(fixture.heroCoherentArmor===true&&fixture.heroSiegePiston===true?{heroSiegePiston:true}:{})}:{};
}
