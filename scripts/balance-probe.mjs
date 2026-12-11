// Deterministic headless balance probe. No browser, storage, wall-clock rewards or production writes.
import assert from 'node:assert/strict';
import { VisualCombat } from '../src/core/visual-combat.ts';
import { GoldWallet } from '../src/core/gold-economy.ts';
import { autoPilot } from '../src/core/auto-pilot.ts';
import { DEFAULT_AUTO_UPGRADE,xpUpgradeScore } from '../src/core/auto-upgrade.ts';
import {validFusionRanks} from '../src/core/fusion.ts';
import { STEP } from '../src/core/feasibility.ts';
import { availableStarterWeapons } from '../src/core/xp-weapon-registry.ts';
import { DIFFICULTY_TUNING_ID } from '../src/core/difficulty.ts';
import { BOSS_RULES } from '../src/core/boss-director.ts';

const cases=[
  {id:'ranged-xp-only',gold:0,style:'balanced',autoGold:false},
  {id:'balanced-shop',gold:100,style:'balanced',autoGold:true},
  {id:'survival-shop',gold:100,style:'survival',autoGold:true},
  {id:'fusion-prep',gold:100,style:'fusion-prep',autoGold:true,confirmFusion:true},
  {id:'absolute-unit',gold:0,style:'survival',autoGold:false,unstable:'absolute_unit'},
  {id:'experimental-melee',gold:100,style:'balanced',autoGold:false,melee:true},
  {id:'experimental-ecosystem',gold:100,style:'balanced',autoGold:true,ecosystem:true},
];
const g08Cases=[
 {id:'g08-neural-auto',gold:0,style:'balanced',autoGold:false,g08:true,build:{spit:0,neural:3}},
 {id:'g08-kinetic-idle',gold:0,style:'balanced',autoGold:false,g08:true,idle:true,build:{spit:0,kinetic:3}},
 {id:'g08-fortress-auto',gold:0,style:'survival',autoGold:false,g08:true,build:{spit:0,fortress:3}},
 {id:'g08-tendril-idle',gold:0,style:'balanced',autoGold:false,g08:true,evolution:true,idle:true,build:{spit:0,tendril:3}},
 {id:'g08-bone-idle',gold:0,style:'balanced',autoGold:false,g08:true,evolution:true,idle:true,build:{spit:0,bone:3}},
 {id:'g08-specialist-idle',gold:300,style:'balanced',autoGold:false,g08:true,evolution:true,specialization:true,idle:true,build:{spit:0,tendril:2,bone:2,membrane:2,regeneration:2}},
 {id:'g08-dual-defense-auto',gold:100,style:'survival',autoGold:true,g08:true,evolution:true,build:{spit:0,tendril:3,bone:3,membrane:2,regeneration:2}}
];
// Matched pairs preserve every starting field other than movement and ID.
const matchedCases=g08Cases.flatMap(c=>{const {id,idle,...fixture}=c;const name=id.replace(/-(idle|auto)$/,'');return [false,true].map(idle=>({...fixture,id:name+(idle?'-matched-idle':'-matched-auto'),pair:name,idle}));});
const survivalCases=matchedCases.filter(c=>c.idle).map(c=>({...c,id:c.pair+'-survival-idle',style:'survival'}));
const bossCases=matchedCases.map(c=>({...c,id:c.id.replace('-matched-','-boss-'),advancedBoss:true}));
const waveCases=bossCases.map(c=>({...c,id:c.id.replace('-boss-','-wave-'),encounterWaves:true}));
const buildAwareCases=waveCases.filter(c=>c.evolution).map(c=>({...c,id:c.id.replace('-wave-','-build-aware-'),buildAware:true}));
// True fresh starts: no rank injection, seeded wallet credit or purchased specializations.
const freshCases=[false,true].flatMap(autoGold=>[false,true].flatMap(buildAware=>[false,true].map(idle=>({
 id:'g08-fresh-'+(autoGold?'earned-shop':'xp-only')+'-'+(buildAware?'aware':'standard')+'-'+(idle?'idle':'auto'),
 gold:0,style:'balanced',autoGold,buildAware,idle,g08:true,evolution:true,specialization:true,advancedBoss:true,encounterWaves:true,fresh:true
}))));
const focusCases=freshCases.filter(c=>c.buildAware).flatMap(c=>['tendril','bone'].map(mutationFocus=>({...c,id:c.id.replace('-aware-','-'+mutationFocus+'-focus-'),mutationFocus})));
const capstoneCases=focusCases.map(c=>({...c,id:c.id.replace('-focus-','-capstone-'),capstones:true}));
// Isolate branch preferences against the failing XP-only Bone focus; no mutation rank injection.
const branchCases=focusCases.filter(c=>c.mutationFocus==='bone'&&!c.autoGold).flatMap(c=>[
 {label:'expanding',preferences:{bone:'expanding-spikes'}},
 {label:'quick',preferences:{membrane:'quick-membrane'}},
 {label:'fast',preferences:{regeneration:'fast-recovery'}},
 {label:'coverage',preferences:{bone:'expanding-spikes',membrane:'quick-membrane',regeneration:'fast-recovery'}}
].map(({label,preferences})=>({...c,id:c.id.replace('-focus-','-branch-'+label+'-'),preferences})));
const relayCases=waveCases.filter(c=>c.pair==='g08-neural').map(c=>({...c,id:c.id.replace('-wave-','-relay-'),fusionCapstones:true}));
const momentumCases=waveCases.filter(c=>c.pair==='g08-kinetic').map(c=>({...c,id:c.id.replace('-wave-','-momentum-'),fusionCapstones:true,momentumProbe:true}));
const bastionCases=waveCases.filter(c=>c.pair==='g08-fortress').map(c=>({...c,id:c.id.replace('-wave-','-bastion-'),fusionCapstones:true,bastionProbe:true}));
const defenseFirstCases=focusCases.filter(c=>!c.autoGold).map(c=>({...c,id:c.id.replace('-focus-','-defense-first-'),defenseFirst:true}));
const fractureCases=waveCases.filter(c=>c.pair==='g08-dual-defense').map(c=>({...c,id:c.id.replace('-wave-','-fracture-'),mutationSynergies:true}));
const homeostasisCases=defenseFirstCases.map(c=>({...c,id:c.id.replace('-defense-first-','-homeostasis-'),defensiveSynergies:true}));
const acidTrailCases=freshCases.filter(c=>!c.autoGold&&c.buildAware).map(c=>({...c,id:c.id.replace('-aware-','-acid-trail-'),acidTrail:true,mutationFocus:'acidTrail'}));
const parasiteCases=freshCases.filter(c=>!c.autoGold&&c.buildAware).map(c=>({...c,id:c.id.replace('-aware-','-parasite-'),parasiteSeeds:true,mutationFocus:'parasiteSeeds'}));
const chitinCases=freshCases.filter(c=>!c.autoGold&&c.buildAware).map(c=>({...c,id:c.id.replace('-aware-','-chitin-'),chitinBlades:true,mutationFocus:'chitinBlades'}));
const toxicCases=freshCases.filter(c=>!c.autoGold&&c.buildAware).map(c=>({...c,id:c.id.replace('-aware-','-toxic-glands-'),toxicGlands:true,mutationFocus:'toxicGlands'}));
const hornCases=freshCases.filter(c=>!c.autoGold&&c.buildAware).map(c=>({...c,id:c.id.replace('-aware-','-horn-'),bioelectricHorn:true,mutationFocus:'bioelectricHorn'}));
const fullCatalog={acidTrail:true,parasiteSeeds:true,chitinBlades:true,toxicGlands:true,bioelectricHorn:true};
const mixedFreshCases=freshCases.filter(c=>!c.autoGold&&c.buildAware).map(c=>({...c,...fullCatalog,id:c.id.replace('-aware-','-mixed-catalog-')}));
const mixedPrebuiltCases=waveCases.filter(c=>c.pair==='g08-dual-defense').flatMap(c=>[
 {label:'orbit-poison',build:{spit:0,acidTrail:3,chitinBlades:3,toxicGlands:3,parasiteSeeds:3,membrane:2,regeneration:2}},
 {label:'horn-tendril',build:{spit:0,bioelectricHorn:3,tendril:3,parasiteSeeds:3,chitinBlades:3,membrane:2,regeneration:2}}
].map(({label,build})=>({...c,...fullCatalog,id:'g08-mixed-'+label+(c.idle?'-idle':'-auto'),gold:0,autoGold:false,build})));
const serratedCases=freshCases.filter(c=>!c.autoGold&&c.buildAware).map(c=>({...c,id:c.id.replace('-aware-','-serrated-'),serratedTissue:true,mutationFocus:'serratedTissue'}));
const adaptiveCases=freshCases.filter(c=>!c.autoGold&&c.buildAware).map(c=>({...c,id:c.id.replace('-aware-','-adaptive-'),adaptiveMembrane:true,mutationFocus:'adaptiveMembrane'}));
// Same earned-only fixtures, seeds, movement and focus; vary only the explicit XP policy.
const stationaryCases=[...acidTrailCases,...parasiteCases,...chitinCases,...toxicCases,...serratedCases,...adaptiveCases,...mixedFreshCases,...focusCases.filter(c=>!c.autoGold&&c.mutationFocus==='bone')].filter(c=>c.idle).map(c=>({...c,id:c.id+'-stationary-policy',stationaryAware:true}));
// Exercise the actual intended live/cosmetic economy with a bounded human-response delay.
const liveCases=[...mixedFreshCases,...stationaryCases.filter(c=>c.serratedTissue||c.adaptiveMembrane)].map(c=>({...c,id:c.id+'-live-economy',liveEconomy:true}));
// G14 matched difficulty samples: fresh rank-one Spit, earned XP, no Gold power.
const difficultyCases=[0,17,2027].flatMap(seed=>['standard','hard','chaos'].flatMap(difficulty=>[false,true].flatMap(idle=>['chitinBlades','bioelectricHorn'].map(mutationFocus=>({
 id:'g14-'+difficulty+'-'+seed+'-'+(idle?'idle':'auto')+'-'+mutationFocus,seed,difficulty,idle,mutationFocus,gold:0,style:'balanced',autoGold:false,liveEconomy:true,buildAware:true,fresh:true,g08:true,evolution:true,specialization:true,advancedBoss:true,encounterWaves:true,...fullCatalog
})))));
// Each matched group varies only the initial rank-one weapon. All six have the
// same catalog, deterministic XP policy, economy, encounter flags and seed.
const starterCases=[0,17,2027].flatMap(seed=>['standard','hard'].flatMap(difficulty=>[false,true].flatMap(idle=>availableStarterWeapons({pistonFistEnabled:true,returningSpineEnabled:true}).map(starterWeapon=>({
 id:'g14-starter-'+difficulty+'-'+seed+'-'+(idle?'idle':'auto')+'-'+starterWeapon,
 seed,difficulty,idle,starterWeapon,pistonFist:true,returningSpine:true,gold:0,style:'balanced',autoGold:false,liveEconomy:true,buildAware:true,fresh:true,g08:true,evolution:true,specialization:true,advancedBoss:true,encounterWaves:true,...fullCatalog
})))));
// Matched experiment: same 72 scenario IDs, only base Bubble damage gate changes.
const bubbleBalanceCases=starterCases.map(c=>({...c,bubbleBalance:true}));
// All eight starters share identical enabled catalog, Bubble candidate, seed,
// difficulty and movement. Preserve historical six-starter selectors unchanged.
const expandedStarterIds=availableStarterWeapons({pistonFistEnabled:true,returningSpineEnabled:true,sporeMortarEnabled:true,reactiveCarapaceEnabled:true});
assert.equal(expandedStarterIds.length,8);
const expandedStarterCases=bubbleBalanceCases.filter(c=>c.starterWeapon==='spit').flatMap(c=>expandedStarterIds.map(starterWeapon=>({
 ...c,id:c.id.replace('g14-starter-','g14-arsenal-').replace(/-spit$/,'-'+starterWeapon),
 starterWeapon,sporeMortar:true,reactiveCarapace:true
})));
const lateHardControl=expandedStarterCases.filter(c=>c.difficulty==='hard'&&!c.idle&&c.starterWeapon!=='reactiveCarapace');
const lateHardTreatment=lateHardControl.map(c=>({...c,id:c.id.replace('g14-arsenal-','g14-late-pressure-'),lateHardPressure:true,comparisonId:c.id}));
const bossCadenceTreatment=lateHardControl.map(c=>({...c,id:c.id.replace('g14-arsenal-','g14-boss-cadence-'),bossCadence:true,comparisonId:c.id}));
// Same normal Hard settings as the A10/A17/A18 control. Only the
// diagnostic movement input sampling changes, after scheduled boss time.
const bossInputControl=lateHardControl.map(c=>({...c,id:c.id.replace('g14-arsenal-','g14-boss-input-control-'),bossObservation:true}));
const bossInputTreatment=bossInputControl.map(c=>({...c,id:c.id.replace('g14-boss-input-control-','g14-boss-input-hold-'),bossInputHoldSteps:15,comparisonId:c.id}));
const bossArmorTreatment=bossInputControl.map(c=>({...c,id:c.id.replace('g14-boss-input-control-','g14-boss-armor-'),bossPhaseArmor:true,comparisonId:c.id}));
assert.equal(bossArmorTreatment.length,21);
assert.equal(new Set(bossArmorTreatment.map(c=>c.comparisonId)).size,21);
assert.equal(bossInputControl.length,21);assert.equal(bossInputTreatment.length,21);
for(let i=0;i<21;i++){
 const {id,comparisonId,bossInputHoldSteps,...rest}=bossInputTreatment[i];
 const {id:controlId,...control}=bossInputControl[i];
 assert.equal(comparisonId,controlId);assert.equal(bossInputHoldSteps,15);assert.deepEqual(rest,control);
}
assert.equal(bossCadenceTreatment.length,21);
assert.equal(new Set(bossCadenceTreatment.map(c=>c.comparisonId)).size,21);
assert.equal(lateHardControl.length,21);assert.equal(lateHardTreatment.length,21);
for(let i=0;i<21;i++){
 const {id,comparisonId,lateHardPressure,...rest}=lateHardTreatment[i];
 const {id:controlId,...control}=lateHardControl[i];
 assert.equal(comparisonId,controlId);assert.equal(lateHardPressure,true);assert.deepEqual(rest,control);
}
assert.equal(expandedStarterCases.length,96);
assert.equal(new Set(expandedStarterCases.map(c=>c.id)).size,96);
// Isolate the existing opt-in stationary XP policy, not weapon or enemy tuning.
const arsenalIdleControl=expandedStarterCases.filter(c=>c.idle);
const arsenalIdlePolicy=arsenalIdleControl.map(c=>({...c,id:c.id.replace('g14-arsenal-','g14-stationary-'),stationaryAware:true,baselineId:c.id}));
const arsenalFirstOffer=expandedStarterCases.map(c=>({...c,id:c.id.replace('g14-arsenal-','g14-first-offer-'),starterOffer:true,baselineId:c.id}));
const arsenalDiverseOffer=arsenalFirstOffer.map(c=>({...c,id:c.id.replace('g14-first-offer-','g14-diverse-offer-'),starterOfferDiverse:true,comparisonId:c.id}));
assert.equal(arsenalDiverseOffer.length,96);
assert.equal(new Set(arsenalDiverseOffer.map(c=>c.comparisonId)).size,96);
assert.equal(arsenalFirstOffer.length,96);
assert.equal(new Set(arsenalFirstOffer.map(c=>c.baselineId)).size,96);
// Hold v1 offer composition and stationary scoring constant in both arms.
const arsenalIdentityControl=arsenalFirstOffer.filter(c=>c.idle&&c.starterWeapon!=='reactiveCarapace').map(c=>({...c,id:c.id.replace('g14-first-offer-','g14-identity-control-'),stationaryAware:true,selectableStartersOnly:true}));
const arsenalIdentityTreatment=arsenalIdentityControl.map(c=>({...c,id:c.id.replace('g14-identity-control-','g14-identity-treatment-'),starterIdentityAware:true,comparisonId:c.id}));
assert.equal(arsenalIdentityControl.length,42);
assert.equal(arsenalIdentityTreatment.length,42);
for(let i=0;i<42;i++){
 const {id,comparisonId,starterIdentityAware,...rest}=arsenalIdentityTreatment[i];
 const {id:controlId,...control}=arsenalIdentityControl[i];
 assert.equal(comparisonId,controlId);assert.equal(starterIdentityAware,true);assert.deepEqual(rest,control);
}
assert.equal(arsenalIdleControl.length,48);
assert.equal(arsenalIdlePolicy.length,48);
for(let i=0;i<arsenalIdleControl.length;i++){
 const {id,baselineId,stationaryAware,...rest}=arsenalIdlePolicy[i];
 const {id:controlId,...control}=arsenalIdleControl[i];
 assert.equal(baselineId,controlId);
 assert.equal(stationaryAware,true);
 assert.deepEqual(rest,control);
}
const args=process.argv.slice(2);
const seconds=args[0]===undefined?720:Number(args[0]);
if(!Number.isInteger(seconds)||seconds<1||seconds>1800||args.length>2)throw new Error('Usage: node --experimental-strip-types scripts/balance-probe.mjs [seconds 1..1800] [scenario-id]');
const selected=args[1]==='g14-boss-armor-treatment'?bossArmorTreatment:args[1]==='g14-boss-input-control'?bossInputControl:args[1]==='g14-boss-input-hold'?bossInputTreatment:args[1]==='g14-boss-cadence-treatment'?bossCadenceTreatment:args[1]==='g14-late-hard-control'?lateHardControl:args[1]==='g14-late-hard-treatment'?lateHardTreatment:args[1]==='g14-identity-control'?arsenalIdentityControl:args[1]==='g14-identity-treatment'?arsenalIdentityTreatment:args[1]==='g14-arsenal-diverse-offer'?arsenalDiverseOffer:args[1]==='g14-arsenal-first-offer'?arsenalFirstOffer:args[1]==='g14-arsenal-idle-control'?arsenalIdleControl:args[1]==='g14-arsenal-stationary'?arsenalIdlePolicy:args[1]==='g14-arsenal'?expandedStarterCases:args[1]==='g14-bubble-balance'?bubbleBalanceCases:args[1]==='g14-starters'?starterCases:args[1]==='g14-difficulty'?difficultyCases:args[1]==='g08-live-economy'?liveCases:args[1]==='g08-stationary-policy'?stationaryCases:args[1]==='g08-adaptive'?adaptiveCases:args[1]==='g08-serrated'?serratedCases:args[1]==='g08-mixed-fresh'?mixedFreshCases:args[1]==='g08-mixed-prebuilt'?mixedPrebuiltCases:args[1]==='g08-horn'?hornCases:args[1]==='g08-toxic-glands'?toxicCases:args[1]==='g08-chitin'?chitinCases:args[1]==='g08-parasite'?parasiteCases:args[1]==='g08-acid-trail'?acidTrailCases:args[1]==='g08-homeostasis'?homeostasisCases:args[1]==='g08-fracture'?fractureCases:args[1]==='g08-defense-first'?defenseFirstCases:args[1]==='g08-bastion'?bastionCases:args[1]==='g08-momentum'?momentumCases:args[1]==='g08-branches'?branchCases:args[1]==='g08-relay'?relayCases:args[1]==='g08-capstone'?capstoneCases:args[1]==='g08-focus'?focusCases:args[1]==='g08-fresh'?freshCases:args[1]==='g08-build-aware'?buildAwareCases:args[1]==='g08-wave'?waveCases:args[1]==='g08-boss'?bossCases:args[1]==='g08-survival'?survivalCases:args[1]==='g08-matched'?matchedCases:args[1]==='g08'?g08Cases:args[1]?[...cases,...g08Cases,...matchedCases,...survivalCases,...bossCases,...waveCases,...buildAwareCases,...freshCases,...focusCases,...capstoneCases,...branchCases,...relayCases,...momentumCases,...bastionCases,...defenseFirstCases,...fractureCases,...homeostasisCases,...acidTrailCases,...parasiteCases,...chitinCases,...toxicCases,...hornCases,...mixedFreshCases,...mixedPrebuiltCases,...serratedCases,...adaptiveCases,...stationaryCases,...liveCases,...difficultyCases,...starterCases,...expandedStarterCases,...arsenalIdlePolicy,...arsenalFirstOffer,...arsenalDiverseOffer,...arsenalIdentityControl,...arsenalIdentityTreatment,...lateHardTreatment,...bossCadenceTreatment,...bossInputControl,...bossInputTreatment,...bossArmorTreatment].filter(c=>c.id===args[1]):cases;
if(!selected.length)throw new Error('Unknown scenario: '+args[1]);

function run(c){
  const wallet=new GoldWallet(c.gold),sim=new VisualCombat(true,wallet,!!(c.melee||c.g08),!!c.ecosystem,{...(c.difficulty?{difficulty:c.difficulty,seed:c.seed,lateHardPressure:c.lateHardPressure===true}:{}),...(c.starterWeapon?{starterWeapon:c.starterWeapon,pistonFist:c.pistonFist,returningSpine:c.returningSpine,bubbleBalance:c.bubbleBalance===true,sporeMortar:c.sporeMortar===true,reactiveCarapace:c.reactiveCarapace===true,starterOffer:c.starterOffer===true,starterOfferDiverse:c.starterOfferDiverse===true,selectableStartersOnly:c.selectableStartersOnly===true}:{}),advancedBoss:!!c.advancedBoss,bossCadence:c.bossCadence===true,bossPhaseArmor:c.bossPhaseArmor===true,encounterWaves:!!c.encounterWaves,evolutionCapstones:!!c.capstones,fusionCapstones:!!c.fusionCapstones,mutationSynergies:!!c.mutationSynergies,defensiveSynergies:!!c.defensiveSynergies,acidTrail:!!c.acidTrail,parasiteSeeds:!!c.parasiteSeeds,chitinBlades:!!c.chitinBlades,toxicGlands:!!c.toxicGlands,bioelectricHorn:!!c.bioelectricHorn,serratedTissue:!!c.serratedTissue,adaptiveMembrane:!!c.adaptiveMembrane,...(c.liveEconomy?{pauseOnLevelUp:false,cosmeticOnlyGold:true}:{})},!!c.g08,!!c.evolution,!!c.specialization);
  sim.setPause('start',false);
  // Explicit synthetic fixtures, not achievable-start or production win-rate evidence.
  if(c.melee){Object.assign(sim.progression,{spit:3,slappy:3});assert.ok(sim.openShop());const q=sim.shopOffers.find(q=>q.fusion?.recipe==='slobber-slapper');assert.ok(q&&sim.buyShopUpgrade(q,true));assert.ok(sim.closeShop());}
  if(c.build){Object.assign(sim.progression,c.build);sim.hp=sim.progression.maxHp;}
  if(c.specialization&&!c.fresh){assert.ok(sim.openShop());for(const [id,branch] of [['tendril','forked-tendril'],['bone','dense-spikes'],['membrane','quick-membrane'],['regeneration','fast-recovery']]){const q=sim.shopOffers.find(x=>x.id===id);assert.ok(q?.specializationOptions?.some(x=>x.id===branch));assert.ok(sim.buyShopUpgrade(q,true,branch));}assert.ok(sim.closeShop());}
  if(c.unstable){assert.ok(sim.progression.applyUnstable(c.unstable));sim.hp=sim.progression.maxHp;}
  const policy={...DEFAULT_AUTO_UPGRADE,xp:true,gold:c.autoGold||!!c.liveEconomy,style:c.style,...(c.buildAware?{buildAware:true}:{}),...(c.mutationFocus?{mutationFocus:c.mutationFocus}:{}),...(c.defenseFirst?{defenseFirst:true}:{}),...(c.stationaryAware?{stationaryAware:true}:{}),...(c.starterIdentityAware?{starterIdentityAware:true}:{})};
  const checkpoints=[],earlyCheckpoints=[];
  const earlyMarks=[5,10,15,20,30,45,60,90,120];let earlyIndex=0;
  let observedOffer=null,offerSeenAt=0;const liveOffers={seen:0,waitSteps:0,waitSeconds:0,accepted:0};
  const wavePhases={pressure:0,breather:0,boss:0,cleanup:0};
  // Probe-only counters of observed actors; no simulation state, reward or RNG mutation.
  const waveExposure={normal:0,charger:0,shooter:0,other:0,shooterActorSteps:0,peakShooters:0,chargerActorSteps:0,peakChargers:0};let lastSeenEnemy=0;
  const bossPatterns={slam:0,reactor:0,inspection:0};let lastBossAttack=-1;
  // Read-only observation. No new simulation events, clocks or RNG calls.
  const bossObservation={spawnAt:null,activeAt:null,clearedAt:null,firstAttackAt:null,lastHp:null,
    tierEntryAt:{1:null,2:null,3:null},phaseSteps:{approach:0,windup:0,recovery:0},attackStarts:0,
    observedReleases:0,interruptedWindups:0,activeTicks:0,inputSamples:0,heldInputTicks:0,
    postScheduleHpDamage:0,postScheduleBossHpDamage:0};
  let observedBossId=null,previousBossPhase=null,previousAttackCount=0,heldMovement=null,heldTicks=0;
  const observeBoss=()=>{
    const encounter=sim.bossEncounter,e=sim.enemies.find(e=>e.boss&&e.hp>0),o=bossObservation;
    if(e){
      if(observedBossId===null){observedBossId=e.id;o.spawnAt=sim.elapsed;}
      assert.equal(e.id,observedBossId,'single boss observation');
      o.lastHp=e.hp;
      if(encounter.status==='active'){
        if(o.activeAt===null)o.activeAt=sim.elapsed;
        o.activeTicks++;
        if(o.tierEntryAt[encounter.tier]===null)o.tierEntryAt[encounter.tier]=sim.elapsed;
        const phase=e.elite?.phase;
        if(Object.hasOwn(o.phaseSteps,phase))o.phaseSteps[phase]++;
        const attacks=e.boss.attacks;
        assert.ok(attacks>=previousAttackCount);
        if(attacks>previousAttackCount){
          o.attackStarts+=attacks-previousAttackCount;
          if(o.firstAttackAt===null)o.firstAttackAt=sim.elapsed;
        }
        if(previousBossPhase==='windup'&&phase==='recovery')o.observedReleases++;
        previousBossPhase=phase;previousAttackCount=attacks;
      }
    }else if(encounter.status==='cleared'&&o.clearedAt===null){
      o.clearedAt=sim.elapsed;o.lastHp=0;
      if(previousBossPhase==='windup')o.interruptedWindups++;
      previousBossPhase=null;
    }
  };
  const earlyOfferDecisions=[];
  // Record legal offered scores only in this matched experiment. Do not mutate
  // offers, alter ranking or invoke an additional simulation step.
  const upgrades={},upgradeTimeline=[];const recordUpgrade=(id,choices,manual)=>{if(id){upgrades[id]=(upgrades[id]??0)+1;if((c.buildAware||c.fresh)&&upgradeTimeline.length<128)upgradeTimeline.push({id,at:Math.round(sim.elapsed*1000)/1000,choices:choices??null,...(manual?{manual}: {})});}};
  const capstoneReleases={'wide-lash':0,'spike-ring':0};let relayImpacts=0,momentumReleases=0,bastionPulses=0,fractureBursts=0;
  const arsenalReceipts={mortarLaunches:0,mortarDetonations:0,mortarTargets:0,mortarEmptyBlasts:0,carapaceStrikes:0,carapaceHpDamage:0,carapaceIncomingHp:0};
  const defense={fortressPulses:0,fortressBreaks:0,fortressAbsorbed:0,membraneAbsorbed:0};let firstKillAt=null,firstLevelAt=null;
  let maxEnemies=0,maxThreat=0,damageTaken=0,minHpRatio=1,reason='sample-limit',lastCheckpoint=-1,steps=0;
  const snapshot=()=>{const s=sim.runStats,p=sim.progression;return {elapsed:Math.round(s.elapsed*1000)/1000,phase:sim.runPhase,hp:sim.hp,maxHp:p.maxHp,kills:s.kills,level:s.level,xpCollected:s.xpCollected,...(c.g08?{xpEconomy:sim.xpEconomy}:{}),goldCollected:s.goldCollected,goldSpent:s.goldSpent,goldPending:s.goldPending,wallet:s.walletBalance,autoGoldSpent:s.autoGoldSpent,boss:sim.bossEncounter,build:{spit:p.spit,slappy:p.slappy,bubble:p.bubble,wiring:p.wiring,shock:p.shock,slobber:p.slobber,...(c.g08?{acid:p.acid,handshake:p.handshake,neural:p.neural,kinetic:p.kinetic,fortress:p.fortress,tendril:p.tendril,bone:p.bone,membrane:p.membrane,regeneration:p.regeneration,...(c.acidTrail?{acidTrail:p.acidTrail}:{}),...(c.parasiteSeeds?{parasiteSeeds:p.parasiteSeeds}:{}),...(c.chitinBlades?{chitinBlades:p.chitinBlades}:{}),...(c.toxicGlands?{toxicGlands:p.toxicGlands}:{}),...(c.bioelectricHorn?{bioelectricHorn:p.bioelectricHorn}:{}),...(c.pistonFist?{pistonFist:p.pistonFist}:{}),...(c.returningSpine?{returningSpine:p.returningSpine}:{}),...(c.sporeMortar?{sporeMortar:p.sporeMortar}:{}),...(c.reactiveCarapace?{reactiveCarapace:p.reactiveCarapace}:{}),...(c.serratedTissue?{serratedTissue:p.serratedTissue}:{}),...(c.adaptiveMembrane?{adaptiveMembrane:p.adaptiveMembrane}:{}),...(c.specialization?{specializations:p.specializations}:{})}:{}),attack:p.attack,speed:p.speed,health:p.health,unstable:p.unstableId}};};
  const check=()=>{
    const s=sim.runStats,p=sim.progression;
    assert.equal(wallet.balance,c.gold+s.goldCollected-s.goldSpent,'wallet conservation');
    assert.ok(Number.isSafeInteger(wallet.balance)&&wallet.balance>=0);
    assert.ok(p.activeSlots<=4&&sim.enemies.length<=36);if(c.acidTrail)assert.ok(sim.acidTrailPools.length<=4);if(c.parasiteSeeds){assert.ok(sim.parasiteSeedSnapshots.length<=4);sim.drainParasiteCues();}if(c.chitinBlades){assert.ok(sim.chitinBladeSnapshots.length<=4);sim.drainChitinCues();}if(c.toxicGlands){assert.ok(sim.toxicExposureSnapshots.length<=12);sim.drainToxicCues();}if(c.bioelectricHorn)sim.drainHornCues();if(c.serratedTissue){assert.ok(sim.bleedExposureSnapshots.length<=12);sim.drainBleedCues();}if(c.adaptiveMembrane)sim.drainAdaptiveCues();
    assert.ok(validFusionRanks(p),'registry rank, slot and consumed-source invariants');
    const xp=sim.xpEconomy;assert.ok(Number.isSafeInteger(xp.earned)&&xp.earned===xp.collected+xp.pending,'earned XP conservation');assert.equal(xp.collected,s.xpCollected);assert.equal(xp.pending,s.xpPending);assert.ok(xp.outsideRange<=xp.pending&&xp.mergedValue<=xp.earned&&xp.dropCount<=96);
    assert.ok([p.attack,p.speed,p.health].every(v=>Number.isInteger(v)&&v>=0&&v<=3));
    assert.ok(p.shock===0||(p.bubble===0&&p.wiring===0));
    assert.ok(p.slobber===0||(p.spit===0&&p.slappy===0));
    assert.ok(s.autoGoldSpent<=policy.maxGoldPerRun);
    if(c.liveEconomy){assert.equal(sim.pauseOnLevelUp,false);assert.equal(sim.cosmeticOnlyGold,true);assert.equal(sim.canOpenShop,false);assert.equal(p.shopQuotes().length,0);assert.equal(s.goldSpent,0);assert.equal(s.autoGoldSpent,0);}
    assert.ok(Number.isFinite(sim.hp)&&sim.hp>=0&&sim.hp<=p.maxHp);
  };
  checkpoints.push(snapshot());
  if(c.difficulty){assert.equal(sim.difficulty,c.difficulty);assert.equal(sim.runRules.seed,c.seed);}
  if(c.fresh){assert.equal(sim.progression.level,1);assert.equal(sim.progression[c.starterWeapon??'spit'],1);assert.equal(sim.progression.activeSlots,1);assert.equal(sim.progression.xp,0);assert.equal(wallet.balance,0);assert.equal(sim.progression.fusionHistory.length,0);assert.deepEqual(sim.progression.specializations,{});}
  // A bounded host loop: offer handling may pause simulation, but never advances paused time.
  const maxSteps=seconds*60+1000;
  for(;steps<maxSteps;steps++){
    if(sim.runResult){reason=sim.runResult.outcome;break;}
    if(sim.runPhase==='settlement'){assert.ok(sim.settleVictory(),'in-memory settlement must succeed');reason='victory';break;}
    if(sim.elapsed+1e-8>=seconds)break;
    const offer=sim.progression.offer;
    if(c.liveEconomy&&offer!==observedOffer){observedOffer=offer;offerSeenAt=sim.elapsed;if(offer)liveOffers.seen++;}
    const holdOffer=c.liveEconomy&&offer&&sim.elapsed+1e-8<offerSeenAt+.5;
    const trackDecision=!!(c.starterWeapon&&(c.idle||c.starterOffer)&&offer&&!holdOffer&&earlyOfferDecisions.length<6);
    const decisionEvidence=trackDecision?{
      at:Math.round(sim.elapsed*1000)/1000,hp:sim.hp,maxHp:sim.progression.maxHp,level:sim.progression.level,
      choices:offer.choices.map(q=>{
        const context={progression:sim.progression,hp:sim.hp,nearbyEnemies:sim.enemies.filter(e=>e.hp>0&&(e.emergesAt??0)<=sim.elapsed&&Math.hypot(e.x-sim.position.x,e.y-sim.position.y)<=120).length};
        const score=xpUpgradeScore(q.id,context,policy);
        return {id:q.id,score:Number.isFinite(score)?score:null,specialization:!!q.specializationOptions};
      })
    }:null;
    if(holdOffer){assert.equal(sim.paused,false);liveOffers.waitSteps++;}
    else if(c.fresh&&offer&&(offer.choices.some(q=>q.id==='fusion'||q.specializationOptions))){
      // Explicit deterministic human-choice proxy for the probe only; production automation stays unchanged.
      // Fusion is optional; prefer an offered fusion, then score remaining legal offered choices.
      const context={progression:sim.progression,hp:sim.hp,nearbyEnemies:sim.enemies.filter(e=>e.hp>0&&(e.emergesAt??0)<=sim.elapsed&&Math.hypot(e.x-sim.position.x,e.y-sim.position.y)<=120).length};
      const choice=offer.choices.find(q=>q.id==='fusion')??[...offer.choices].sort((a,b)=>xpUpgradeScore(b.id,context,policy)-xpUpgradeScore(a.id,context,policy))[0];
      const recipe=choice.fusion?.recipe,specialization=(choice.specializationOptions?.find(q=>q.id===c.preferences?.[choice.id])??choice.specializationOptions?.[0])?.id;
      assert.ok(choice&&sim.choose(offer.id,choice.id,!!(recipe||specialization),recipe,specialization),'explicit fresh-start offer decision');
      recordUpgrade(choice.id,offer.choices.map(q=>q.id),recipe??specialization);
    }else if(offer?.choices.some(q=>q.id==='fusion')){
      const choice=c.confirmFusion?offer.choices.find(q=>q.id==='fusion'):offer.choices.find(q=>q.id!=='fusion');
      assert.ok(choice&&sim.choose(offer.id,choice.id,choice.id==='fusion'),'explicit harness fusion policy');
      recordUpgrade(choice.id,offer.choices.map(q=>q.id));
    }else{const decision=sim.autoUpgrade(policy);if(decision.kind==='xp'||decision.kind==='gold')recordUpgrade(decision.id,offer?.choices.map(q=>q.id));}
    if(sim.paused&&!sim.progression.offer){if(sim.runPhase==='settlement')continue;throw new Error('Unexpected pause: '+c.id);}
    if(c.liveEconomy&&offer&&!holdOffer&&sim.progression.offer!==offer)liveOffers.accepted++;
    if(decisionEvidence&&sim.progression.offer!==offer){
      const chosen=upgradeTimeline.at(-1);
      earlyOfferDecisions.push({...decisionEvidence,selected:chosen?.id??null});
    }
    const beforeAdvance=sim.elapsed;
    let movement;
    if(c.idle)movement={x:0,y:0};
    else if(c.bossObservation&&sim.elapsed+1e-8>=BOSS_RULES.appearAt){
      if(heldTicks===0){
        heldMovement=autoPilot(sim);heldTicks=c.bossInputHoldSteps??1;bossObservation.inputSamples++;
      }else bossObservation.heldInputTicks++;
      movement=heldMovement;heldTicks--;
    }else movement=autoPilot(sim);
    sim.advance(STEP,movement);
    if(c.bossObservation)observeBoss();
    if(holdOffer){assert.ok(sim.elapsed>beforeAdvance,'held live XP offer must advance simulation');liveOffers.waitSeconds+=sim.elapsed-beforeAdvance;if(!sim.runResult)assert.equal(sim.progression.offer,offer,'pending live offer retains identity');}
    if(c.g08){for(const cue of sim.drainFusionCues()){if(c.fusionCapstones&&cue.weapon==='neural'&&cue.phase==='impact'&&cue.capstone==='execution-relay')relayImpacts++;if(c.momentumProbe&&cue.weapon==='kinetic'&&cue.phase==='release'&&cue.capstone==='momentum-shockwave')momentumReleases++;if(cue.weapon!=='fortress')continue;if(c.bastionProbe&&cue.phase==='pulse'&&cue.capstone==='bastion-pulse'&&cue.intercepted)bastionPulses++;if(cue.phase==='pulse')defense.fortressPulses++;if(cue.phase==='break')defense.fortressBreaks++;if(cue.phase==='absorb')defense.fortressAbsorbed+=cue.absorbed??0;}for(const cue of sim.drainEvolutionCues()){if(cue.weapon==='membrane'&&cue.phase==='absorb')defense.membraneAbsorbed+=cue.absorbed??0;if(c.capstones&&cue.phase==='release'&&cue.capstone)capstoneReleases[cue.capstone]++;if(c.mutationSynergies&&cue.weapon==='bone'&&cue.phase==='release')fractureBursts+=cue.targets?.filter(t=>t.synergy==='fracture-burst').length??0;}assert.ok(sim.shield>=0&&sim.shield<=sim.maxShield&&sim.membraneShield>=0&&sim.membraneShield<=sim.maxMembraneShield);}
    if(c.encounterWaves){const w=sim.encounterWave;wavePhases[w.phase]++;let newest=lastSeenEnemy,activeShooters=0,activeChargers=0;for(const e of sim.enemies){if(e.hp>0&&e.shooter)activeShooters++;if(e.hp>0&&e.charger)activeChargers++;if(e.id>lastSeenEnemy){const kind=e.shooter?'shooter':e.charger?'charger':e.boss||e.elite||e.variant||e.tactical||e.exploder||e.splitter?'other':'normal';waveExposure[kind]++;newest=Math.max(newest,e.id);}}lastSeenEnemy=newest;waveExposure.shooterActorSteps+=activeShooters;waveExposure.peakShooters=Math.max(waveExposure.peakShooters,activeShooters);waveExposure.chargerActorSteps+=activeChargers;waveExposure.peakChargers=Math.max(waveExposure.peakChargers,activeChargers);}
    if(c.advancedBoss){const a=sim.enemyAttackSnapshots.find(q=>q.kind==='boss');if(a?.pattern&&a.id!==lastBossAttack){lastBossAttack=a.id;bossPatterns[a.pattern]++;}}
    if(c.sporeMortar){
      for(const cue of sim.drainMortarCues()){
        if(cue.phase==='launch')arsenalReceipts.mortarLaunches++;
        else if(cue.phase==='detonate'){
          arsenalReceipts.mortarDetonations++;
          assert.ok(cue.targets.length<=4);
          assert.equal(new Set(cue.targets.map(t=>t.id)).size,cue.targets.length);
          arsenalReceipts.mortarTargets+=cue.targets.length;
          if(!cue.targets.length)arsenalReceipts.mortarEmptyBlasts++;
        }
      }
    }
    if(c.reactiveCarapace){
      for(const cue of sim.drainCarapaceCues()){
        assert.ok(cue.incomingHpDamage>0);
        arsenalReceipts.carapaceStrikes++;
        arsenalReceipts.carapaceHpDamage+=cue.target.hpDamage;
        arsenalReceipts.carapaceIncomingHp+=cue.incomingHpDamage;
      }
    }
    if(c.starterWeapon){
      sim.drainPistonCues();sim.drainSpineCues();
      const f=sim.returningSpineSnapshot;if(f)assert.ok(f.hitCount<=3,'one shared contact budget');
    }
    for(const event of sim.drainImpacts()){
      if(event.target===-1){
        damageTaken+=event.amount;
        if(c.bossObservation&&beforeAdvance+1e-8>=BOSS_RULES.appearAt)bossObservation.postScheduleHpDamage+=event.amount;
      }else if(c.bossObservation&&observedBossId!==null&&event.target===observedBossId)bossObservation.postScheduleBossHpDamage+=event.amount;
    }
    if(firstKillAt===null&&sim.runStats.kills>0)firstKillAt=sim.elapsed;if(firstLevelAt===null&&sim.progression.level>1)firstLevelAt=sim.elapsed;
    maxEnemies=Math.max(maxEnemies,sim.enemies.length);maxThreat=Math.max(maxThreat,sim.threat);minHpRatio=Math.min(minHpRatio,sim.hp/sim.progression.maxHp);
    if(c.starterWeapon&&earlyIndex<earlyMarks.length&&sim.elapsed+1e-8>=earlyMarks[earlyIndex]){
      earlyCheckpoints.push({at:earlyMarks[earlyIndex++],...snapshot(),damageTaken,contributions:sim.combatContributions,liveEnemies:sim.enemies.length,threat:sim.threat,encounterPressure:sim.encounterPressure});
    }
    const minute=Math.floor((sim.elapsed+1e-8)/60);
    if(minute>lastCheckpoint){check();if(minute>0)checkpoints.push(snapshot());lastCheckpoint=minute;}
  }
  if(sim.runResult)reason=sim.runResult.outcome;
  check();
  const damage=sim.damageReport,t=damage.total;
  assert.ok(Math.abs(t.incoming-t.membrane-t.fortress-t.hp-t.overkill-(t.adaptive??0))<1e-6,'incoming damage conservation');
  assert.ok(Math.abs(t.hp-damageTaken)<1e-6,'damage ledger matches player impacts');
  const contributions=sim.combatContributions;
  if(c.starterWeapon){
    const totals=Object.values(contributions.bySource).reduce((a,b)=>({hpDamage:a.hpDamage+b.hpDamage,hits:a.hits+b.hits,kills:a.kills+b.kills}),{hpDamage:0,hits:0,kills:0});
    assert.ok(Math.abs(totals.hpDamage-contributions.total.hpDamage)<1e-6);assert.equal(totals.hits,contributions.total.hits);assert.equal(totals.kills,contributions.total.kills);assert.equal(totals.kills,sim.runStats.kills);
    assert.equal(sim.progression.starterWeapon,c.starterWeapon);
  }
  if(c.sporeMortar){
    const m=sim.sporeMortarStats;
    assert.equal(arsenalReceipts.mortarLaunches,m.launches);
    assert.equal(arsenalReceipts.mortarDetonations,m.detonations);
    assert.ok(m.detonations<=m.launches&&m.launches-m.detonations<=1);
  }
  if(c.reactiveCarapace)assert.equal(arsenalReceipts.carapaceStrikes,sim.reactiveCarapaceStats.strikes);
  if(c.bossObservation){assert.ok(bossObservation.observedReleases+bossObservation.interruptedWindups<=bossObservation.attackStarts);assert.ok(bossObservation.activeTicks>=Object.values(bossObservation.phaseSteps).reduce((a,b)=>a+b,0));}
  return {id:c.id,fixture:c,reason,hostSteps:steps,...(c.bossObservation?{bossObservation:{...bossObservation,activeToClearSeconds:bossObservation.activeAt!==null&&bossObservation.clearedAt!==null?bossObservation.clearedAt-bossObservation.activeAt:null}}:{}),...(c.starterWeapon&&(c.idle||c.starterOffer)?{earlyOfferDecisions}:{}),...(c.sporeMortar&&c.reactiveCarapace?{arsenalReceipts,mortarStats:sim.sporeMortarStats,carapaceStats:sim.reactiveCarapaceStats}:{}),...(c.starterWeapon?{earlyCheckpoints,contributions,pistonStats:sim.pistonFistStats,spineStats:sim.returningSpineStats}:{}),...(c.liveEconomy?{liveOffers}:{}),damageTaken,maxEnemies,maxThreat,minHpRatio,final:snapshot(),checkpoints,...(c.g08?{defense,firstKillAt,firstLevelAt,damage,upgrades,...((c.buildAware||c.fresh)?{upgradeTimeline}:{}),...(c.capstones?{capstoneReleases}:{}),...(c.fusionCapstones?{relayImpacts}:{}),...(c.momentumProbe?{momentumReleases}:{}),...(c.bastionProbe?{bastionPulses,bastionInterceptions:sim.bastionInterceptions}:{}),...(c.mutationSynergies?{fractureBursts}:{}),...(c.defensiveSynergies?{homeostasisRestored:sim.homeostasisRecovery.total}:{}),...(c.acidTrail?{acidTrailStats:sim.acidTrailStats}:{}),...(c.parasiteSeeds?{parasiteStats:sim.parasiteSeedsStats}:{}),...(c.chitinBlades?{chitinStats:sim.chitinBladeStats}:{}),...(c.toxicGlands?{toxicStats:sim.toxicGlandStats}:{}),...(c.bioelectricHorn?{hornStats:sim.bioelectricHornStats}:{}),...(c.serratedTissue?{serratedStats:sim.serratedTissueStats,serratedDiagnostics:sim.serratedTissueDiagnostics}:{}),...(c.adaptiveMembrane?{adaptiveStats:sim.adaptiveMembraneStats}:{}),...(c.fresh?{initial:checkpoints[0],fusionHistory:sim.progression.fusionHistory}:{}),interceptions:sim.projectileInterceptions,...(c.encounterWaves?{wavePhases,waveExposure}:{}),...(c.advancedBoss?{bossPatterns,terminalActors:sim.enemies.map(e=>({id:e.id,hp:e.hp,distance:Math.hypot(e.x-sim.position.x,e.y-sim.position.y),kind:e.boss?'boss':e.shooter?'shooter':e.charger?'charger':e.elite?'elite':e.tactical?.kind??e.variant??'normal',phase:e.elite?.phase??e.shooter?.phase??e.charger?.phase??null})),terminalPhase:sim.runPhase,terminalBoss:sim.bossEncounter}:{})}:{})};
}
console.log(JSON.stringify({schema:1,difficultyTuning:DIFFICULTY_TUNING_ID,simulationSecondsLimit:seconds,scenarios:selected.map(run)},null,2));
