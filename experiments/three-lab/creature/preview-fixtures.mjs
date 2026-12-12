import {bridgeboundWarriorGalleryFixtures,evolutionGalleryFixtures,appendageGalleryFixtures,secretionGalleryFixtures,seedGalleryFixtures,chitinGalleryFixtures,toxicGalleryFixtures,hornGalleryFixtures,directMixedGalleryFixtures,directStudyProgression,serratedGalleryFixtures,adaptiveGalleryFixtures,heroFormGalleryFixtures,heroFaceGalleryFixtures,heroLimbGalleryFixtures,humanoidGalleryFixtures,humanoidRefinedGalleryFixtures,humanoidTorsoGalleryFixtures,humanoidMixedOrganGalleryFixtures,humanoidExtremityGalleryFixtures,humanoidStarterArtGalleryFixtures,humanoidMaskGalleryFixtures,humanoidPaletteGalleryFixtures,humanoidMortarArtGalleryFixtures,humanoidCarapaceArtGalleryFixtures,humanoidCoherentArmorGalleryFixtures,humanoidSiegePistonGalleryFixtures,galleryArtCues} from './gallery-catalog.mjs';
import {chitinReviewRows} from './chitin-blade-art.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
import {sampleEnemyTransition} from './combat-transition.mjs';
import {sampleBossMetamorph} from './boss-metamorph.mjs';
import {sampleBossDetails} from './run-combat-details.mjs';
import {enemyAct} from '../motion.mjs';
import {anatomyProfile} from '../anatomy.mjs';
import {sampleCreatureDetails} from './creature-details.mjs';
import {sampleDetailGrowth,silhouetteScale,fusionSynergy} from './visual-polish.mjs';
// G03.B28: deterministic art fixtures. No simulation, wallet, storage or live gameplay.
const kinds=['enemy','biter','intern','reject','professor','swarm','armored','toxic','support'];
const weapons=['spit','slappy','bubble','wiring','shock','slobber','acid'];
// Matched art-only rows consume the existing B transition sampler, not receipts.
export function focusedEnemyLimbGalleryFixtures(){
 // Ordinary enemies have no authored anticipatory phase. Keep an ordinary
 // neutral control; use the existing charger personality for actual phase contrast.
 return [['enemy','idle'],...['idle','windup','charge','recovery'].map(mode=>['biter',mode])].flatMap(([kind,mode])=>['legacy','focused'].map(variant=>({id:'g14-enemy-limbs-'+kind+'-'+mode+'-'+variant,kind,mode,progression:{},focusedEnemyLimbStudy:variant==='focused'})));
}
export function previewFixtures(){
 const out=[{id:'player-base',kind:'player',progression:{},mode:'idle'}];
 for(const weapon of weapons)for(let rank=1;rank<=5;rank++)out.push({id:weapon+'-'+rank,kind:'player',progression:{[weapon]:rank},mode:'attack'});
 out.push({id:'dual-fusion',kind:'player',progression:{shock:5,slobber:5},mode:'attack'},
 {id:'fusion-morph',kind:'player',progression:{shock:3,slobber:3},mode:'fusion'},
 {id:'rank-growth',kind:'player',progression:{shock:5,slobber:5},mode:'growth'},
 {id:'defeat',kind:'player',progression:{shock:5,slobber:5},mode:'defeat'},
 {id:'victory',kind:'player',progression:{shock:5,slobber:5},mode:'victory'});
 for(const kind of kinds)for(const mode of ['idle','windup','recovery',...(kind==='biter'?['charge']:[])])out.push({id:kind+'-'+mode,kind,mode,progression:{}});
 for(const tier of [2,3])out.push({id:'professor-tier-'+tier,kind:'professor',mode:'windup',tier,progression:{}});
 out.push({id:'professor-reactor',kind:'professor',mode:'reactor',tier:3,progression:{}},
 {id:'professor-inspection',kind:'professor',mode:'inspection',tier:3,progression:{}},
 {id:'panic-button-windup',kind:'enemy',mode:'exploder',progression:{}},
 {id:'acid-wiring-slappy',kind:'player',mode:'attack',progression:{acid:5,wiring:3,slappy:3}},
 {id:'acid-morph',kind:'player',mode:'acid-fusion',progression:{acid:3,wiring:3}});
 for(const tier of [1,2,3])out.push({id:'g08-professor-form-'+tier,kind:'professor',mode:'idle',tier,progression:{},bossArt:true});
 out.push({id:'g08-professor-metamorph',kind:'professor',mode:'idle',progression:{},bossArt:true,metamorph:true});
 return [...out,...evolutionGalleryFixtures(),...appendageGalleryFixtures(),...secretionGalleryFixtures(),...seedGalleryFixtures(),...chitinGalleryFixtures(),...toxicGalleryFixtures(),...hornGalleryFixtures(),...directMixedGalleryFixtures(),...serratedGalleryFixtures(),...adaptiveGalleryFixtures(),...heroFormGalleryFixtures(),...heroFaceGalleryFixtures(),...heroLimbGalleryFixtures(),...humanoidGalleryFixtures(),...humanoidRefinedGalleryFixtures(),...humanoidTorsoGalleryFixtures(),...humanoidMixedOrganGalleryFixtures(),...humanoidExtremityGalleryFixtures(),...humanoidStarterArtGalleryFixtures(),...humanoidMaskGalleryFixtures(),...humanoidPaletteGalleryFixtures(),...humanoidMortarArtGalleryFixtures(),...humanoidCarapaceArtGalleryFixtures(),...humanoidCoherentArmorGalleryFixtures(),...humanoidSiegePistonGalleryFixtures(),...focusedEnemyLimbGalleryFixtures(),...bridgeboundWarriorGalleryFixtures()];
}
export function sampleFixture(previous,fixture,time,reduced=false){
 const t=Number.isFinite(time)?Math.max(0,time):0;
 const old=previous?.id===fixture.id&&t>=previous.time?previous:null;
 const dt=old?Math.min(.1,t-old.time):0;
 const q=(1+Math.sin(t*5))/2;
 if(fixture.kind==='player'){
  let progression=fixture.directRankStudy?directStudyProgression(fixture.progression,t):{...fixture.progression};
  if(fixture.mode==='fusion'&&t<.5)progression={spit:3,slappy:3,bubble:3,wiring:3};
  if(fixture.mode==='acid-fusion'&&t<.5)progression={spit:3,bubble:3,wiring:3};
  if(fixture.mode==='growth'&&t<.5)progression={slobber:2,shock:2};
  const attack=fixture.mode!=='idle'&&fixture.mode!=='growth';
  const defeated=fixture.mode==='defeat'&&t>=.6,won=fixture.mode==='victory'&&t>=.6;
  const p=samplePlayerPresentation(old?.visual?.state,{progression,time:(defeated||won)? .6:t,dt,heading:0,reduced,defeated,runPhase:won?'victory':defeated?'defeat':'running',runOutcome:won?'victory':defeated?'defeat':undefined,cues:attack?{spitCharge:q,spitRelease:1-q,slapCharge:q,slapReach:1-q,slapWorldHeading:.8,bubbleCharge:q,bubbleRelease:1-q,electricCharge:q,electricRelease:1-q}:{},fatalImpact:defeated?{target:-1,dead:true,dx:1,dy:0}:null});
  const coreScale=anatomyProfile('player').core.map((v,i)=>v*p.attack.core[i]);
  const growth=sampleDetailGrowth(old?.growth?.state,sampleCreatureDetails({kind:'player',id:7,coreScale,progression,visual:p,hp:defeated?0:100,maxHp:100}),t,reduced);
  return {id:fixture.id,time:t,kind:fixture.kind,progression,visual:p,coreScale,growth,artCues:fixture.art&&!fixture.heroStudy?{...galleryArtCues(t,reduced,fixture.fortressCue),...(fixture.secretionArt?{acidTrailRelease:reduced?0:1-q}:{}),...(fixture.seedArt?{parasiteSeedsRelease:reduced?0:q}:{}),...(fixture.toxicArt?{toxicGlandsRelease:reduced?0:1-q}:{}),...(fixture.hornArt?{bioelectricHornRelease:reduced?0:q}:{})}:null,synergy:fusionSynergy(p,progression,reduced),...(fixture.chitinArt?{chitinBladeReview:chitinReviewRows(progression.chitinBlades,t,reduced)}:{})};
 }
 const kind=fixture.mode==='exploder'?'exploder':fixture.kind==='professor'?'reject':fixture.kind;
 const phase=fixture.mode==='idle'?'approach':['reactor','inspection','exploder'].includes(fixture.mode)?'windup':fixture.mode;
 const act={phase,wind:phase==='windup'?q:0,recovery:phase==='recovery'?1-q:0};
 const visual=sampleEnemyTransition(old?.visual?.state,{kind,act,time:t,reduced});
 // Synthetic tier sequence is exclusive to the preview; gameplay supplies actual tier.
 const tier=fixture.metamorph?(t<.8?1:t<1.8?2:3):fixture.tier||1;
 const bossDetail=fixture.kind==='professor'?sampleBossDetails({tier,attackTier:tier},act,reduced):null;
 const bossMorph=fixture.bossArt?sampleBossMetamorph(old?.bossMorph,{tier,time:t,reduced}):null;
 const variation=silhouetteScale(fixture.kind,7);
 const coreScale=anatomyProfile(fixture.kind).core.map((v,i)=>v*visual.pose.core[i]*variation[i]*(i===1?(bossDetail?.cranialScale??1):1));
 const growth=sampleDetailGrowth(old?.growth?.state,sampleCreatureDetails({kind:fixture.kind,id:7,coreScale,bossDetail,hp:100,maxHp:100}),t,reduced);
 // Synthetic preview-only snapshot models the real A14 warning contract, not a live attack.
 let warning=fixture.mode==='reactor'?enemyAct({id:7,x:0,y:0,elite:{phase:'windup',remaining:1.3*(1-q)},boss:{reactorTarget:{x:76,y:30}}},t,{elite:{windup:1.3,recovery:1.8,radius:84}},900,{id:7,kind:'reactor',x:76,y:30,radius:62,progress:q}).warning:null;
 if(fixture.mode==='inspection')warning=enemyAct({id:7,x:0,y:0,elite:{phase:'windup',remaining:1.3*(1-q)},boss:{laneEnd:{x:125,y:50}}},t,{elite:{windup:1.3,recovery:1.8,radius:84}},900,{id:7,kind:'inspection',x:0,y:0,endX:125,endY:50,radius:24,progress:q}).warning;
 if(fixture.mode==='exploder')warning=enemyAct({id:7,x:0,y:0,exploder:{phase:'windup',remaining:1.15*(1-q)}},t,{exploder:{windup:1.15}},900,null,{id:7,x:0,y:0,radius:78,progress:q}).warning;
 return {id:fixture.id,time:t,kind:fixture.kind,progression:{},visual,bossDetail,bossMorph,coreScale,growth,warning};
}
export function seekFixture(fixture,time,reduced=false){
 // Reconstruct transitions instead of jumping into their settled first-sample pose.
 const target=Number.isFinite(time)?Math.max(0,Math.min(12,time)):0;
 let p=null;const steps=Math.floor(target*60);
 for(let i=0;i<=steps;i++)p=sampleFixture(p,fixture,i/60,reduced);
 if(steps/60<target)p=sampleFixture(p,fixture,target,reduced);
 return p;
}
