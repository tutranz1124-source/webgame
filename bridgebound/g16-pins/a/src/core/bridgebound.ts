import {WeaponChain} from './bridgebound-g42-chain.ts';
import {inBlast,G21Encounters,G21_ENCOUNTER_CONFIG,type G21Hazard,type G21HazardEvent} from './bridgebound-g21-encounters.ts';
import {normalizeCampLoadout,type CampLoadout} from './bridgebound-camp.ts';
import {CHECKPOINT_VERSION,saveRecord,saveInt,saveEnum,saveIds} from './bridgebound-checkpoint.ts';
import {G23Identity,type G23Commit,type G23Choice,type G23Ultimate,type G23Event,type G23Legend} from './bridgebound-g23.ts';
import {TimedCounter,timedCounterDamage} from './bridgebound-g41-counter.ts';
import {BossMechanics,type BossEvent} from './bridgebound-g38-boss.ts';
import {IdleProgression,type IdleInput,type IdleEvent} from './bridgebound-idle.ts';
import {G22Expedition,g22ModifierAt,type G22Event,type G22Modifier,type G22Purchase} from './bridgebound-g22.ts';
import type {G21Loadout} from './bridgebound-g21-meta.ts';
import {G21Progression,g21VariantAt,type G21Attack,type G21Choice,type G21Ability,type G21Event,type G21Variant,type G21EvolutionId,type G21EvolutionChoice} from './bridgebound-g21.ts';
import { battlefieldBounds, clampBattlefield, normalize, STEP, type Vec, type BattlefieldBounds } from './feasibility.ts';
import {BRIDGEBOUND_GAUNTLET_STARTER,weaponSpec,previewWeaponTargets,type WeaponId,type WeaponAttackId,type WeaponSpec} from './bridgebound-weapon-roster.ts';
import {WEAPON_SKILL_TRIAL,WEAPON_BLEED,type TrialWeaponId,type WeaponSkillId,type WeaponSkillRules,type WeaponOpeningProfile,WEAPON_SPECIALIZATIONS,type WeaponSpecialization,type WeaponSpecializationProfile,midgameSkillDescription} from './bridgebound-weapon-skills.ts';

import {GRAND_CROSSING_BOUNDS,OPEN_CROSSING_BOUNDS,G16_COMBAT,G17_OPENING_PACING,G16_PROFILES,g16WeaponSkillRules,G16_BLESSINGS,BLESSING_OPTIONS,g16Reach,g16Mitigation,chooseBlessing,validPolicy,validBlessing,type G16Profile,type BlessingPolicy,type BlessingOffer,type BlessingBuff,type BlessingCommand,type BlessingId} from './bridgebound-g16.ts';

// G15 is opt-in and does not construct or mutate a legacy run or profile.
// All timings are integer simulation ticks; these are initial tuning hypotheses.
export const BRIDGEBOUND_V1 = Object.freeze({
  mode: 'bridgebound', version: 1, tickSeconds: STEP,
  bounds: battlefieldBounds('bridge','extended'),
  weapon: BRIDGEBOUND_GAUNTLET_STARTER,
  ingress: Object.freeze({ climb: 60, crest: 18, land: 18, retract: 36,
    maxActors: 8, maxCommitted: 4, maxAttempts: 3, queueTimeout: 360,
    spawnInterval: 150, pressureStart: 3601, pressureInterval: 135 }),
  player: Object.freeze({ radius: 12, hp: 100, speed: 150, autoSpeed: 105,
    acquireRange: 160, approachBudget: 100 }),
  crawler: Object.freeze({ id:'abyssCrawler', radius: 10, hp: 36, speed: 54,
    reach: 32, damage: 8, windup: 24, followThrough: 10, duration: 84, xp: 10, interruptRecovery: 36 }),
  xpPerLevel: 120
} as const);
const R = BRIDGEBOUND_V1;
// Opt-in personal playtest tuning; the frozen G17/G18 control remains the default.
export const G18_PLAYTEST_FEEL=Object.freeze({firstPointXp:110,openingInterruptUntil:1800,openingReadyUntil:900,openingReadyDelay:6,knockbackCooldown:60,knockback:Object.freeze({warGauntlets:4,dualBlades:1.5,claws:2.5})} as const);
// Opt-in encounter profile: preserve the verified steady opening as a control.
// Each 540-tick cycle issues four orders, equal to steady late-game demand.
// G20 is an isolated candidate: no change to G19 defaults or historical profiles.
// Integer active ticks, never wall clock. All values are initial playtest tuning.
export const G20_EVOLUTION=Object.freeze({
  openingUntil:1800,rampUntil:3600,rampGap:72,cycleTicks:3000,assaultTicks:2400,
  respiteGap:72,crossCutEchoDamage:6,crossCutExtraCycle:12
} as const);
// Each mastery is earned through a specific existing skill, not a free stat bonus.
export const G20_MASTERY=Object.freeze({
  momentum:Object.freeze({weaponId:'warGauntlets',skill:'doubleStrike',threshold:3,expiryTicks:300,firstDamageBonus:10}),
  bladeDance:Object.freeze({weaponId:'dualBlades',skill:'flow',threshold:3,expiryTicks:300,arcCos:-0.5,maxTargets:4}),
  predatorFrenzy:Object.freeze({weaponId:'claws',skill:'twinRake',threshold:2,expiryTicks:420,firstDamageBonus:4,cycleReduction:8})
} as const);
export const G20_SPECIALIZATION=Object.freeze({assaultFirstDamage:4,resolveGuardBonus:2,resolveGuardCap:9} as const);
export const G20_ENCOUNTER=Object.freeze({formationStart:3601,eliteStart:10801,assaultSpawnMin:90,assaultSpawnMax:165,respiteSpawnGap:210} as const);
export const G20_CURSES=Object.freeze({
  glassPact:Object.freeze({id:'glassPact',name:'Glass Pact',description:'+25% direct attack damage; +25% raw incoming direct damage.',outgoingPercent:25,incomingPercent:25,healPercent:100}),
  bloodPact:Object.freeze({id:'bloodPact',name:'Blood Pact',description:'+20% direct attack damage; Vitality restores only half its normal amount.',outgoingPercent:20,incomingPercent:0,healPercent:50})
} as const);
export const G20_CURSE_OFFER=Object.freeze({tick:5400,expiresTick:6000} as const);
export const G20_RATING=Object.freeze({max:100,hit:8,kill:12,interrupt:10,incomingPenalty:30,whiffPenalty:10,decayDelay:180,decayInterval:60,decayAmount:5} as const);
export function g20CombatRank(score:number):'D'|'C'|'B'|'A'|'S'{
  return score>=85?'S':score>=65?'A':score>=45?'B':score>=20?'C':'D';
}
export const G20_GUARDIAN=Object.freeze({eligibleTick:32401,lowHpHeavyEvery:3} as const);
export type G20CurseId=keyof typeof G20_CURSES;
export type G20MasteryId=keyof typeof G20_MASTERY;
export type G20MasteryCommitment=Readonly<{id:G20MasteryId;empowered:boolean}>;
export function g20MasteryWeaponRules(base:WeaponSkillRules,w:WeaponSpec,id:G20MasteryId):WeaponSkillRules{
  if(id==='bladeDance'&&w.id==='dualBlades'){
    const config=G20_MASTERY.bladeDance;
    return Object.freeze({...base,arcCos:Math.min(base.arcCos,config.arcCos),maxTargets:Math.min(config.maxTargets,base.maxTargets+1)});
  }
  if(id==='predatorFrenzy'&&w.id==='claws'){
    const lastContact=base.secondDamage?base.secondContact:w.windup;
    return Object.freeze({...base,duration:Math.max(lastContact+w.followThrough+1,base.duration-G20_MASTERY.predatorFrenzy.cycleReduction)});
  }
  return base;
}
export function g20PressureAt(tick:number){
  if(!Number.isSafeInteger(tick)||tick<0)throw new RangeError('Invalid G20 active tick');
  if(tick<=G20_EVOLUTION.openingUntil)return {stage:'opening' as const,gap:G17_OPENING_PACING.minEnemyStartGap,cap:G16_COMBAT.earlyAttackers};
  if(tick<=G20_EVOLUTION.rampUntil)return {stage:'ramp' as const,gap:G20_EVOLUTION.rampGap,cap:G16_COMBAT.laterAttackers};
  const assault=(tick-G20_EVOLUTION.rampUntil-1)%G20_EVOLUTION.cycleTicks<G20_EVOLUTION.assaultTicks;
  return assault?{stage:'assault' as const,gap:BRIDGEBOUND_ATTACK_PRESSURE.minStartGap,cap:G16_COMBAT.laterAttackers}:
    {stage:'respite' as const,gap:G20_EVOLUTION.respiteGap,cap:G16_COMBAT.earlyAttackers};
}
/** Derive from legal, committed skill ownership; never use presentation callbacks. */
export function g20WeaponEvolution(id:TrialWeaponId,owned:ReadonlySet<WeaponSkillId>,base:WeaponSkillRules):WeaponSkillRules{
  if(id==='dualBlades'&&owned.has('crossCut')){
    const w=weaponSpec(id);
    return Object.freeze({...base,secondDamage:G20_EVOLUTION.crossCutEchoDamage,
      secondContact:w.windup+w.followThrough+8,duration:base.duration+G20_EVOLUTION.crossCutExtraCycle});
  }
  if(id==='claws'&&owned.has('predatorStep'))return Object.freeze({...base,interrupt:true});
  return base;
}
function g20SkillDescription(id:TrialWeaponId,skill:WeaponSkillId,description:string):string{
  if(id==='dualBlades'&&skill==='flow')return description+' Unlock Blade Dance: three landed commitments within successive 5-second windows widen the next attack and add one target (max four). A full whiff or incoming damage resets charge.';
  if(id==='claws'&&skill==='twinRake')return description+' Unlock Predator Frenzy: two direct lethal commitments within successive 7-second windows empower the next attack (+4 first-contact damage, shorter recovery).';
  if(id==='dualBlades'&&skill==='crossCut')return description+' Add a separate '+G20_EVOLUTION.crossCutEchoDamage+'-damage follow-up window; cycle increases by '+G20_EVOLUTION.crossCutExtraCycle+' ticks.';
  if(id==='claws'&&skill==='predatorStep')return description+' A nonlethal hit can interrupt one ordinary crawler windup per enemy lifetime.';
  return description;
}
export const BRIDGEBOUND_SIEGE=Object.freeze({
  startTick:7201,cycleTicks:540,
  motifs:Object.freeze({
    pincer:Object.freeze([45,225,45,225] as const),
    pack:Object.freeze([15,30,270,225] as const)
  })
});
export const BRIDGEBOUND_RIPOSTE=Object.freeze({leadTicks:6});
export type BridgeboundCounterStyle='classic'|'riposte';
export type BridgeboundEncounterProfile='steady'|'siege'|'formation'|'coordinated'|'breach';
export const BRIDGEBOUND_ELITE=Object.freeze({
  id:'stoneback',attackId:'stonebackSlam',radius:14,hp:72,speed:36,reach:38,damage:16,
  windup:48,followThrough:18,duration:156,xp:30,interruptRecovery:48,
  startTick:14401,interval:3600,breatherTicks:180,recoveryBonus:4
} as const);
// Experimental finale deliberately reuses the Stoneback attack/rig contract.
export const BRIDGEBOUND_GUARDIAN=Object.freeze({ ...BRIDGEBOUND_ELITE,hp:120,xp:60,eligibleTick:43201,practiceTick:1 });
export const BRIDGEBOUND_GUARDIAN_PATTERNS=Object.freeze({
  heavy:Object.freeze({...BRIDGEBOUND_ELITE,windup:60,followThrough:24,duration:180,damage:20}),
  quick:Object.freeze({...BRIDGEBOUND_ELITE,windup:30,followThrough:12,duration:108,damage:12})
} as const);
export type BridgeboundGuardianPattern=keyof typeof BRIDGEBOUND_GUARDIAN_PATTERNS;
export type BridgeboundFinaleProfile='none'|'guardianTrial'|'guardianPractice'|'guardianPatternTrial'|'guardianPatternPractice';
const practiceFinale=(p:BridgeboundFinaleProfile)=>p==='guardianPractice'||p==='guardianPatternPractice';
const patternFinale=(p:BridgeboundFinaleProfile)=>p==='guardianPatternTrial'||p==='guardianPatternPractice';
export type BridgeboundSpecies='abyssCrawler'|'stoneback';
export const BRIDGEBOUND_ATTACK_PRESSURE=Object.freeze({minStartGap:18,maxWindups:2});
export type BridgeboundCreatureRole='pursuer'|'flanker'|'elite';
export const BRIDGEBOUND_FORMATION=Object.freeze({flankAngle:Math.PI/6,flankMinRange:48,flankMaxRange:100});
type SiegeMotif=keyof typeof BRIDGEBOUND_SIEGE.motifs;
export function bridgeboundSiegeOrder(seed:number,ordinal:number) {
  if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(ordinal)||ordinal<0)throw new RangeError('Invalid siege order');
  const cycle=Math.floor(ordinal/4),slot=ordinal%4;
  const motif:SiegeMotif=cycle%2===0?'pincer':'pack';
  const column=((seed%3+3)%3+cycle%3)%3;
  const side=(slot%2+((seed%2+2)%2))%2;
  return {ordinal,cycle,slot,motif,preferredAnchor:column+side*3,
    interval:BRIDGEBOUND_SIEGE.motifs[motif][slot]};
}
// The catalog is the sole source for skill labels, costs and mechanics.
export const BRIDGEBOUND_SKILLS = Object.freeze({
  doubleStrike:Object.freeze({id:'doubleStrike',name:'Double Strike',branch:'technique',cost:1,
    description:'Add an opposite-hand follow-up: 16 damage at tick 42; the complete combo lasts 84 ticks.',
    secondDamage:16,secondContact:42,duration:84}),
  ironGuard:Object.freeze({id:'ironGuard',name:'Iron Guard',branch:'mastery',cost:1,
    description:'Land a punch to ready one guard charge for 4 seconds. The next stationary melee hit consumes it and reduces damage by 3.',
    mitigation:3,chargeTicks:240}),
  counterPunch:Object.freeze({id:'counterPunch',name:'Counter Punch',branch:'mastery',cost:1,prerequisite:'ironGuard',
    description:'After Iron Guard absorbs a real melee hit, prime your next newly committed punch for up to 8 extra damage. Four-second charge, six-second cooldown.',
    bonusDamage:8,chargeTicks:240,cooldownTicks:360}),
  resonantImpact:Object.freeze({id:'resonantImpact',name:'Resonant Impact',branch:'element',cost:2,
    description:'Unlock your attuned element’s melee signature at level 5.',requiredLevel:5,requiresElement:true})
} as const);
export type BridgeboundSkillId = keyof typeof BRIDGEBOUND_SKILLS;
export const BRIDGEBOUND_ELEMENTS=Object.freeze({
  fire:Object.freeze({id:'fire',name:'Fire',description:'Nonlethal punches ignite a target for up to four 4-damage ticks, one active burn per creature with no refresh.',
    burnDamage:4,burnInterval:12,burnTicks:4}),
  earth:Object.freeze({id:'earth',name:'Earth',description:'Punches extend recovery by 11 ticks but ready a stone ward for 4 seconds, reducing the next stationary melee hit by 3.',
    extraRecovery:11,wardMitigation:3,wardTicks:240})
} as const);
export type BridgeboundElementId=keyof typeof BRIDGEBOUND_ELEMENTS;
export const BRIDGEBOUND_ATTUNEMENT_LEVEL=4;
export const BRIDGEBOUND_SIGNATURES=Object.freeze({
  fire:Object.freeze({id:'infernoFist',name:'Inferno Fist',chargeRequired:3,radius:52,maxTargets:3,damage:10,
    description:'Three separate landed attacks build heat. A later landed attack releases a short-range burst.'}),
  earth:Object.freeze({id:'seismicFist',name:'Seismic Fist',chargeRequired:1,radius:46,maxTargets:3,damage:16,
    description:'An absorbed ward impact primes a later landed attack for a local seismic pulse and eligible windup interruption.'})
} as const);
// Explicit advanced trial, retaining exact A19 default semantics.
export const BRIDGEBOUND_BALANCE_PROFILES=Object.freeze({
  baseline:Object.freeze({guardMitigation:BRIDGEBOUND_SKILLS.ironGuard.mitigation,
    earthSingleRecovery:BRIDGEBOUND_ELEMENTS.earth.extraRecovery,earthComboRecovery:BRIDGEBOUND_ELEMENTS.earth.extraRecovery}),
  masteryTrial:Object.freeze({guardMitigation:6,earthSingleRecovery:0,earthComboRecovery:11}),
  viabilityTrial:Object.freeze({guardMitigation:7,earthSingleRecovery:0,earthComboRecovery:11,secondDamage:20,wardMitigation:4}),
  riposteTrial:Object.freeze({guardMitigation:7,earthSingleRecovery:0,earthComboRecovery:11,secondDamage:20,wardMitigation:4,counterBonus:16,counterCooldown:180})
} as const);
export type BridgeboundBalanceProfile=keyof typeof BRIDGEBOUND_BALANCE_PROFILES;
type BalanceRules=typeof BRIDGEBOUND_BALANCE_PROFILES[BridgeboundBalanceProfile];
// Pacing is independent from combat balance. No healing, bonus XP or time-based victory.
export const BRIDGEBOUND_PACING_PROFILES=Object.freeze({
  baseline:Object.freeze({pressureInterval:R.ingress.pressureInterval,eliteStartTick:BRIDGEBOUND_ELITE.startTick,
    eliteInterval:BRIDGEBOUND_ELITE.interval,waveBreather:0}),
  waveTrial:Object.freeze({pressureInterval:165,eliteStartTick:18001,eliteInterval:5400,waveBreather:720}),
  momentumTrial:Object.freeze({pressureInterval:150,eliteStartTick:16201,eliteInterval:4500,waveBreather:0})
} as const);
export type BridgeboundPacingProfile=keyof typeof BRIDGEBOUND_PACING_PROFILES;
type PacingRules=typeof BRIDGEBOUND_PACING_PROFILES[BridgeboundPacingProfile];
// Three deterministic four-order cadence patterns; retain original anchor/motif semantics.
export const BRIDGEBOUND_MOMENTUM_PATTERNS=Object.freeze([
  Object.freeze([90,150,90,210] as const),
  Object.freeze([60,120,120,240] as const),
  Object.freeze([135,135,135,135] as const)
] as const);
export function bridgeboundPacingInterval(profile:BridgeboundPacingProfile,order:ReturnType<typeof bridgeboundSiegeOrder>):number {
  if(profile==='momentumTrial')return BRIDGEBOUND_MOMENTUM_PATTERNS[order.cycle%3][order.slot]!;
  return order.interval+(order.slot===3?BRIDGEBOUND_PACING_PROFILES[profile].waveBreather:0);
}
type SignatureId=typeof BRIDGEBOUND_SIGNATURES[BridgeboundElementId]['id'];
type Burn=Readonly<{originEventId:number;attackId:number;nextTick:number;remaining:number}>;
type Hand='left'|'right'|null;
type ContactWindow=Readonly<{windowId:0|1;tick:number;hand:Hand;damage:number}>;
const opposite=(hand:Hand):Hand=>hand==='left'?'right':hand==='right'?'left':null;
type Point = Readonly<Vec>;
export type BridgeboundIngress = 'queued'|'climb'|'crest'|'land'|'retract'|'active';
export type BridgeboundPhase = 'windup'|'contact'|'followThrough'|'recovery';
type Attack = { timedCounter?:true; g23?:G23Commit; idleBonus?:Readonly<{attack:number;art:number;execute:number;boss:number}>; g22DamageBonus?:number; g21?:G21Attack; g20Curse?:G20CurseId; g20Specialization?:WeaponSpecialization; g20Mastery?:G20MasteryCommitment; g16Reach?:number; g16Fury?:true; g16Ordinary?:true; weaponSkills?:WeaponSkillRules; guardianPattern?:BridgeboundGuardianPattern; weaponId?:Exclude<WeaponId,'warGauntlets'>; id:number; definitionId:WeaponAttackId|'crawlerBite'|'stonebackSlam'; targetId:number;
  startTick:number; heading:Vec; hand:Hand; doubleStrike:boolean; element:BridgeboundElementId|null; resonant:boolean; counterOriginEventId:number|null; counterLeadTicks:number };
type Actor = { idleMaxHp?:number; idleStage?:number; idleBoss?:true; g22Modifier?:G22Modifier; g21Variant?:G21Variant; bleed?:Burn; guardian?:true; id:number; species:BridgeboundSpecies; hp:number; position:Vec; state:BridgeboundIngress;
  stageTick:number; queuedTick:number; anchor:number|null; attempts:number; attack:Attack|null;
  staggerUntil:number; staggerUsed:boolean; burn:Burn|null; preferredAnchor:number|null; siegeOrderId:number|null; role:BridgeboundCreatureRole; flankSign:-1|1; readySince:number|null };
export type BridgeboundAttackView = Readonly<Attack & { phase:BridgeboundPhase; contactTick:number; endTick:number; windowId:0|1; phaseStartTick:number; windows:readonly ContactWindow[] }>;
export type BridgeboundActorView = Readonly<Omit<Actor,'attack'> & {
  attack:BridgeboundAttackView|null; targetable:boolean; stageDuration:number|null; maxHp:number; radius:number; motion?:Readonly<{delta:Point;velocity:Point}> }>;
export type BridgeboundEvent = Readonly<{
  runId:string; eventId:number; tick:number;
} & (
  G21Event | G21HazardEvent | G22Event | BossEvent | IdleEvent | G23Event |
  { kind:'eliteBreach'; actorId:number; species:'stoneback'; nextEligibleTick:number } |
  { kind:'siegeOrder'; orderId:number; cycle:number; slot:number; motif:SiegeMotif; preferredAnchor:number; nextOrderTick:number; actorId:number|null } |
  { kind:'ingress'; actorId:number; state:BridgeboundIngress|'aborted'; anchor:number|null } |
  { kind:'attackOpportunity'; actorId:number; attackId:number; readySince:number; waitedTicks:number } |
  { kind:'attackStarted'; sourceId:number; attack:BridgeboundAttackView } |
  { kind:'contact'; attackId:number; windowId:0|1; hand:Hand; definitionId:Attack['definitionId'];
    sourceId:number; targetId:number; sourcePosition:Point; targetPosition:Point;
    direction:Point; result:'miss'|'hit'|'fatal'; hpDamage:number; mitigatedDamage:number; guardMitigation:number; earthMitigation:number; recoveryBonus:number; counterBonus:number; counterOriginEventId:number|null; targetHp:number; element:BridgeboundElementId|null; g21DamageBonus?:number; g21ContractBonus?:number; g22DamageBonus?:number; g22ArmorMitigation?:number; idleDamageBonus?:number; idleArmorMitigation?:number; g23Ultimate?:true; g23DamageBonus?:number; bossExposureBonus?:number; bossArmorMitigation?:number; timedCounterBonus?:number;chainBonus?:number; g21BraceMitigation?:number; g21ArmorMitigation?:number; g21Art?:boolean; g21Evolution?:G21EvolutionId; g20Mastery?:G20MasteryCommitment; g20Curse?:G20CurseId; g20CurseDamageBonus?:number; g20Specialization?:WeaponSpecialization; g16?:Readonly<{reach:number;blessingMitigation:number;graceMitigation:number;furyBonus:number}> } |
  { kind:'attackInterrupted'; actorId:number; attackId:number; causedByEventId:number; untilTick:number } |
  { kind:'counterPrimed'; originEventId:number; expiresTick:number; cooldownUntil:number } |
  { kind:'counterConsumed'; originEventId:number; contactEventId:number; attackId:number; hpDamage:number } |
  { kind:'blessingOffered'; offer:BlessingOffer } |
  { kind:'blessingChosen'; sequence:number; choice:BlessingId; source:'auto'|'manual'|'expiry'; hpBefore:number; hpAfter:number; requestedHeal:number; actualHeal:number; buff:BlessingBuff|null } |
  { kind:'weaponSpecialized'; weaponId:TrialWeaponId; specialization:WeaponSpecialization; cost:1; availableSkillPoints:number } |
  { kind:'weaponSkillPurchased'; weaponId:TrialWeaponId; skillId:WeaponSkillId; cost:1; availableSkillPoints:number } |
  { kind:'bleedApplied'; actorId:number; attackId:number; originEventId:number; nextTick:number; remaining:number } |
  { kind:'bleedDamage'; actorId:number; sourceId:0; attackId:number; originEventId:number; hpDamage:number; targetHp:number; result:'hit'|'fatal' } |
  { kind:'skillPurchased'; skillId:BridgeboundSkillId; cost:number; availableSkillPoints:number } |
  { kind:'elementSelected'; element:BridgeboundElementId } |
  { kind:'burnApplied'; actorId:number; attackId:number; originEventId:number; nextTick:number; remaining:number } |
  { kind:'elementDamage'; element:'fire'; actorId:number; sourceId:0; attackId:number; originEventId:number; hpDamage:number; targetHp:number; result:'hit'|'fatal' } |
  { kind:'signatureCharged'; signature:SignatureId; element:BridgeboundElementId; originEventId:number; charge:number; chargeRequired:number } |
  { kind:'signatureReleased'; signature:SignatureId; element:BridgeboundElementId; attackId:number; originEventId:number; center:Point; radius:number; targetIds:readonly number[] } |
  { kind:'signatureDamage'; signature:SignatureId; element:BridgeboundElementId; actorId:number; sourceId:0; attackId:number; originEventId:number; releaseEventId:number; targetPosition:Point; hpDamage:number; targetHp:number; result:'hit'|'fatal' } |
  { kind:'kill'; actorId:number; attackId:number; xp:number; causeEventId:number } |
  { kind:'guardianBreach'; actorId:number; profile:Exclude<BridgeboundFinaleProfile,'none'> } |
  { kind:'riftBlast'; sourceId:number; targetId:number; style:'volatile'|'molten'|'shockwave'; hpDamage:number; targetHp:number; result:'hit'|'fatal' } |
  { kind:'runewordArc'; sourceId:0; targetId:number; hpDamage:number; targetHp:number; result:'hit'|'fatal' } |
  { kind:'victory'; actorId:number; causeEventId:number } |
  { kind:'defeat' }
)>;
type EventBody = BridgeboundEvent extends infer E ? E extends BridgeboundEvent ?
  Omit<E,'runId'|'eventId'|'tick'> : never : never;
export type BridgeboundInput = Readonly<{ ultimate?:G23Ultimate; legend?:G23Choice; idle?:IdleInput; merchant?:G22Purchase; talent?:G21Choice; evolve?:G21EvolutionChoice; ability?:G21Ability; curse?:Readonly<{runId:string;choice:G20CurseId|'decline'}>; movement?:Point; autoEngage?:boolean; blessing?:BlessingCommand; blessingPolicy?:Readonly<{runId:string;policy:BlessingPolicy}>; weaponPurchase?:Readonly<{runId:string;skillId:WeaponSkillId}>; specialize?:Readonly<{runId:string;specialization:WeaponSpecialization}>; purchase?:Readonly<{runId:string;skillId:BridgeboundSkillId}>; attune?:Readonly<{runId:string;element:BridgeboundElementId}> }>;
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const heading=(a:Point,b:Point):Vec=>{const d=gap(a,b);return d>0?{x:(b.x-a.x)/d,y:(b.y-a.y)/d}:{x:1,y:0};};
const copy=(p:Point):Vec=>({...p});
type Obstacle=Readonly<{position:Point;radius:number}>;
const rotated=(h:Point,angle:number):Vec=>({x:h.x*Math.cos(angle)-h.y*Math.sin(angle),y:h.x*Math.sin(angle)+h.y*Math.cos(angle)});
// Bounded, swept circle clearance. Never push a stationary actor, teleport,
// move further into an existing overlap, or invent a collision hit receipt.
export function bridgeboundCrowdStep(from:Point,h:Point,travel:number,radius:number,obstacles:readonly Obstacle[],side=1,bounds:BattlefieldBounds=R.bounds,stopAtBoundary=false,straightOnly=false):Vec {
  if(!Number.isFinite(travel)||travel<=0||!Number.isFinite(h.x)||!Number.isFinite(h.y))return copy(from);
  const unit=normalize(h);
  if(!unit.x&&!unit.y)return copy(from);
  const sign=side<0?-1:1;
  for(const angle of straightOnly?[0]:[0,sign*Math.PI/4,-sign*Math.PI/4,sign*Math.PI/2,-sign*Math.PI/2]){
    const v=rotated(unit,angle);
    const next=clampBattlefield({x:from.x+v.x*travel,y:from.y+v.y*travel},bounds,radius);
    const dx=next.x-from.x,dy=next.y-from.y,len2=dx*dx+dy*dy;
    // A boundary-clamped zero intent is not a crowd obstacle. In G16 do not
    // rotate outward input into an unintended reverse/sideways movement.
    if(len2<=1e-12){if(stopAtBoundary&&angle===0)return copy(from);continue;}
    if(obstacles.every(o=>{
      const px=from.x-o.position.x,py=from.y-o.position.y;
      const start2=px*px+py*py,limit=(radius+o.radius)**2;
      const dot=px*dx+py*dy;
      if(start2<limit-1e-8)return dot>=-1e-8;
      const u=Math.max(0,Math.min(1,-dot/len2));
      return (px+u*dx)**2+(py+u*dy)**2>=limit-1e-8;
    }))return next;
  }
  return copy(from);
}
const G16_CRAWLER=Object.freeze({...R.crawler,windup:G16_COMBAT.ordinaryWindup,duration:G16_COMBAT.ordinaryDuration});
const rules=(a:Attack)=>{const base=a.weaponId?{...weaponSpec(a.weaponId),...a.weaponSkills}:a.guardianPattern?BRIDGEBOUND_GUARDIAN_PATTERNS[a.guardianPattern]:a.definitionId==='gauntletStraight'?R.weapon:a.definitionId==='stonebackSlam'?BRIDGEBOUND_ELITE:a.g16Ordinary?G16_CRAWLER:R.crawler;return a.g16Reach===undefined?base:{...base,reach:a.g16Reach};};
const creatureRules=(a:Actor)=>a.guardian?BRIDGEBOUND_GUARDIAN:a.species==='stoneback'?BRIDGEBOUND_ELITE:R.crawler;
const creatureMaxHp=(a:Actor)=>a.idleMaxHp??creatureRules(a).hp;
function windows(a:Attack,balance:BalanceRules):ContactWindow[] {
  const r=rules(a);
  const masteryBonus=a.g20Mastery?.empowered?(a.g20Mastery.id==='momentum'?G20_MASTERY.momentum.firstDamageBonus:a.g20Mastery.id==='predatorFrenzy'?G20_MASTERY.predatorFrenzy.firstDamageBonus:0):0;
  const specializationBonus=a.g20Mastery?.empowered&&a.g20Specialization==='assault'?G20_SPECIALIZATION.assaultFirstDamage:0;
  const first:ContactWindow={windowId:0,tick:a.startTick+r.windup-a.counterLeadTicks,hand:a.hand,damage:r.damage+masteryBonus+specializationBonus};
  if(a.weaponSkills?.secondDamage)return [first,{windowId:1,tick:a.startTick+a.weaponSkills.secondContact,hand:null,damage:a.weaponSkills.secondDamage}];
  return a.doubleStrike?[first,{windowId:1,tick:a.startTick+BRIDGEBOUND_SKILLS.doubleStrike.secondContact-a.counterLeadTicks,
    hand:opposite(a.hand),damage:'secondDamage' in balance?balance.secondDamage:BRIDGEBOUND_SKILLS.doubleStrike.secondDamage}]:[first];
}
function attackEnd(a:Attack,balance:BalanceRules):number {
  return a.startTick+(a.doubleStrike?BRIDGEBOUND_SKILLS.doubleStrike.duration:rules(a).duration)+
    (a.element==='earth'?(a.doubleStrike?balance.earthComboRecovery:balance.earthSingleRecovery):0)-a.counterLeadTicks;
}
function attackView(a:Attack,tick:number,balance:BalanceRules):BridgeboundAttackView {
  const r=rules(a), all=windows(a,balance);
  // Finish the first follow-through before starting the opposite-hand windup.
  const second=all.length>1&&tick>all[0].tick+r.followThrough;
  const w=all[second?1:0], contactTick=w.tick;
  const phase:BridgeboundPhase=tick<contactTick?'windup':tick===contactTick?'contact':
    tick<=contactTick+r.followThrough?'followThrough':'recovery';
  const phaseStartTick=phase==='windup'?(second?all[0].tick+r.followThrough+1:a.startTick):
    phase==='contact'?contactTick:phase==='followThrough'?contactTick+1:contactTick+r.followThrough+1;
  return {...a,heading:copy(a.heading),hand:w.hand,phase,contactTick,endTick:attackEnd(a,balance),
    phaseStartTick,windowId:w.windowId,windows:all};
}
function anchorPoint(index:number,b:BattlefieldBounds=R.bounds,inset=R.crawler.radius+4):Vec {
  return {x:b.minX+(b.maxX-b.minX)*(1+(index%3))/4,
    y:index<3?b.minZ+inset:b.maxZ-inset};
}
export const BRIDGEBOUND_ANCHORS=Object.freeze(Array.from({length:6},(_,index)=>Object.freeze({
  index, side:index<3?'north':'south', landing:Object.freeze(anchorPoint(index)),
  edgeZ:index<3?R.bounds.minZ:R.bounds.maxZ
})));
function duration(state:BridgeboundIngress):number|null {
  return state==='climb'?R.ingress.climb:state==='crest'?R.ingress.crest:
    state==='land'?R.ingress.land:state==='retract'?R.ingress.retract:null;
}
export class BridgeboundRun {
  readonly runId:string;
  private readonly g16:G16Profile|null;
  private readonly bounds:BattlefieldBounds;
  private blessingPolicy:BlessingPolicy='balanced';
  private blessingOffer:BlessingOffer|null=null;
  private blessingBuff:BlessingBuff|null=null;
  private blessingSequence=0;
  private nextBlessingTick=G16_BLESSINGS.interval as number;
  private lastIncomingTick:number|null=null;
  private movementPrevious=new Map<number,Vec>();
  private readonly weapon:WeaponSpec;
  private readonly balanceProfile:BridgeboundBalanceProfile;
  private readonly balance:BalanceRules;
  private readonly pacingProfile:BridgeboundPacingProfile;
  private readonly pacing:PacingRules;
  private tick=0;
  private paused=false;
  private defeated=false;
  private victorious=false;
  private readonly finaleProfile:BridgeboundFinaleProfile;
  private guardianId:number|null=null;
  private get terminal():boolean {return this.defeated||this.victorious;}
  private hero={position:{x:600,y:600},hp:R.player.hp as number,attack:null as Attack|null};
  private actors:Actor[]=[];
  private nextActor=1;
  private nextAttack=1;
  private nextEvent=1;
  private anchorCursor:number;
  private xp=0;
  private nextSpawnTick=1;
  private siegeIssued=0;
  private siegeDropped=0;
  private nextEliteTick=BRIDGEBOUND_ELITE.startTick as number;
  private eliteIssued=0;
  private lastEnemyStartTick:number|null=null;
  private attackGrant:number|null=null;
  readonly encounterProfile:BridgeboundEncounterProfile;
  private readonly seed:number;
  private skills=new Set<BridgeboundSkillId>();
  private readonly weaponProgression:'none'|'skillTrial';
  private readonly weaponOpening:WeaponOpeningProfile;
  private readonly specializationProfile:WeaponSpecializationProfile;
  private specialization:WeaponSpecialization|null=null;
  private trialSkills=new Set<WeaponSkillId>();
  private trialGuard=0;
  private guarding=false;
  private stationary=true;
  private guardUntil=0;
  private counterOriginEventId:number|null=null;
  private counterUntil=0;
  private counterCooldownUntil=0;
  private counterTempoOrigin:number|null=null;
  readonly counterStyle:BridgeboundCounterStyle;
  private wardUntil=0;
  private element:BridgeboundElementId|null=null;
  private signatureCharge=0;
  private lastSignatureAttack=0;
  private kills=0;
  private aborted=0;
  private events:BridgeboundEvent[]=[];
  private engagement:{id:number;distance:number}|null=null;
  private nextHand:'left'|'right'='left';
  private readonly playtestFeel:boolean;
  private readonly combatEvolution:boolean;
  private readonly content:G21Progression|null;
  private readonly expedition:G22Expedition|null;
  private readonly idle:IdleProgression|null;
  private readonly ultimate:G23Identity|null;
  private readonly bosses:BossMechanics|null;
  private readonly chain:WeaponChain|null;
  private readonly timedCounter:TimedCounter|null;
  private checkpointRestored=false;
  private idleRetreatPending=false;
  private combatBlasts:{id:number;tick:number;x:number;z:number;style:'volatile'|'molten'|'shockwave'}[]=[];
  private combatArcs:{id:number;tick:number;x:number;z:number;tx:number;tz:number;style:'tempest'|'shockwave'}[]=[];
  private lastTrophyChargeAttack=0;
  private readonly encounters:G21Encounters|null;
  private masteryCharge=0;
  private masteryUntil=0;
  private lastMasteryAttack=0;
  private curseChoice:G20CurseId|'decline'|null=null;
  private ratingScore=0;
  private ratingBest=0;
  private ratingChain=0;
  private ratingBestChain=0;
  private ratingLastAttack=0;
  private ratingNextDecay=0;
  private guardianCommitments=0;
  private readonly playtestKnockbackTicks=new WeakMap<Actor,number>();
  constructor(runId:string,seed=0,encounterProfile:BridgeboundEncounterProfile='steady',counterStyle:BridgeboundCounterStyle='classic',balanceProfile:BridgeboundBalanceProfile='baseline',pacingProfile:BridgeboundPacingProfile='baseline',finaleProfile:BridgeboundFinaleProfile='none',weaponId:WeaponId='warGauntlets',weaponProgression:'none'|'skillTrial'='none',weaponOpening:WeaponOpeningProfile='baseline',specializationProfile:WeaponSpecializationProfile='none',g16:G16Profile|null=null,blessingPolicy:BlessingPolicy='balanced',playtestFeel=false,combatEvolution=false,contentProgression=false,loadout?:G21Loadout,expeditionContent=false,idleProgression=false,camp?:CampLoadout,endless=false,checkpoint?:unknown) {
    if(g16!==null&&!Object.hasOwn(G16_PROFILES,g16))throw new RangeError('Invalid G16 profile');
    if(typeof playtestFeel!=='boolean'||playtestFeel&&(g16!=='g17OpenCrossing'||!Object.hasOwn(G18_PLAYTEST_FEEL.knockback,weaponId)))throw new RangeError('Playtest feel tuning requires an Open Crossing starter');
    this.playtestFeel=playtestFeel;
    if(typeof combatEvolution!=='boolean'||combatEvolution&&(!playtestFeel||(weaponId!=='warGauntlets'&&weaponProgression!=='skillTrial')))throw new RangeError('G20 requires the Open Crossing playtest starter with weapon progression');
    this.combatEvolution=combatEvolution;
    if(typeof contentProgression!=='boolean'||contentProgression&&!combatEvolution)throw new RangeError('G21 requires G20 Combat Evolution');
    this.content=contentProgression?new G21Progression(seed,weaponId,loadout):null;
    if(expeditionContent&&!this.content)throw new RangeError('G22 requires G21');
    this.expedition=expeditionContent?new G22Expedition(seed):null;
    if(idleProgression&&!this.expedition)throw new RangeError('Idle progression requires G22');
    if(camp!==undefined&&!idleProgression)throw new RangeError('Camp requires idle progression');
    if(endless&&(!idleProgression||camp===undefined)||checkpoint!==undefined&&!endless)throw new RangeError('Endless requires loot and camp');
    this.idle=idleProgression?new IdleProgression(R.player.hp,seed,camp,endless):null;
    this.ultimate=endless?new G23Identity('citadel',weaponId):null;
    this.bosses=endless?new BossMechanics():null;
    this.chain=endless?new WeaponChain(weaponId):null;
    this.timedCounter=endless?new TimedCounter():null;
    if(camp!==undefined)this.hero.hp=this.maxHeroHp();
    this.encounters=contentProgression?new G21Encounters():null;
    if(!validPolicy(blessingPolicy))throw new RangeError('Invalid blessing policy');
    if(g16!==null&&G16_PROFILES[g16].blessings&&practiceFinale(finaleProfile))throw new RangeError('Blessings unavailable in guardian practice');
    this.g16=g16;this.bounds=g16==='g17OpenCrossing'?OPEN_CROSSING_BOUNDS:g16!==null&&G16_PROFILES[g16].arena?GRAND_CROSSING_BOUNDS:R.bounds;this.blessingPolicy=blessingPolicy;
    this.weapon=weaponSpec(weaponId);
    if((weaponProgression!=='none'&&weaponProgression!=='skillTrial')||(weaponProgression==='skillTrial'&&weaponId==='warGauntlets'))throw new RangeError('Invalid weapon progression profile');
    this.weaponProgression=weaponProgression;
    if((weaponOpening!=='baseline'&&weaponOpening!=='starterTrial'&&weaponOpening!=='midgameTrial')||(weaponOpening!=='baseline'&&weaponProgression!=='skillTrial'))throw new RangeError('Invalid weapon opening profile');
    this.weaponOpening=weaponOpening;
    if((specializationProfile!=='none'&&specializationProfile!=='specializationTrial')||(specializationProfile==='specializationTrial'&&weaponOpening==='baseline'))throw new RangeError('Invalid specialization profile');
    this.specializationProfile=specializationProfile;
    if(typeof runId!=='string'||!runId.trim()||!Number.isSafeInteger(seed))throw new RangeError('Invalid run identity or seed');
    if(encounterProfile!=='steady'&&encounterProfile!=='siege'&&encounterProfile!=='formation'&&encounterProfile!=='coordinated'&&encounterProfile!=='breach')throw new RangeError('Invalid encounter profile');
    if(counterStyle!=='classic'&&counterStyle!=='riposte')throw new RangeError('Invalid counter style');
    if(!Object.hasOwn(BRIDGEBOUND_BALANCE_PROFILES,balanceProfile))throw new RangeError('Invalid balance profile');
    if(!Object.hasOwn(BRIDGEBOUND_PACING_PROFILES,pacingProfile)||(pacingProfile!=='baseline'&&encounterProfile!=='breach'))throw new RangeError('Invalid pacing profile for encounter');
    if((finaleProfile!=='none'&&finaleProfile!=='guardianTrial'&&finaleProfile!=='guardianPractice'&&finaleProfile!=='guardianPatternTrial'&&finaleProfile!=='guardianPatternPractice')||(finaleProfile!=='none'&&encounterProfile!=='breach'))throw new RangeError('Invalid finale profile');
    this.finaleProfile=finaleProfile;
    this.pacingProfile=pacingProfile;this.pacing=BRIDGEBOUND_PACING_PROFILES[pacingProfile];this.nextEliteTick=this.expedition?5400:this.combatEvolution?Math.min(this.pacing.eliteStartTick,G20_ENCOUNTER.eliteStart):this.pacing.eliteStartTick;
    this.balanceProfile=balanceProfile;this.balance=BRIDGEBOUND_BALANCE_PROFILES[balanceProfile];
    this.runId=runId;this.seed=seed;this.encounterProfile=encounterProfile;this.counterStyle=counterStyle;
    this.anchorCursor=((seed%6)+6)%6;
    if(checkpoint!==undefined)this.restoreCheckpoint(checkpoint);
  }
  checkpoint(){
    if(!this.idle?.isEndless()||!this.content||!this.expedition||!this.ultimate||this.terminal)return null;
    const idle=this.idle.checkpoint(),content=this.content.snapshot(this.tick,true,4);
    return {version:CHECKPOINT_VERSION,runId:this.runId,seed:this.seed,weaponId:this.weapon.id,tick:this.tick,xp:this.xp,kills:this.kills,hp:this.hero.hp,nextActor:this.nextActor,nextAttack:this.nextAttack,skills:[...this.skills],trialSkills:[...this.trialSkills],specialization:this.specialization,element:this.element,curse:this.curseChoice,policy:this.blessingPolicy,nextBlessingTick:this.nextBlessingTick,blessingSequence:this.blessingSequence,loadout:{...content.loadout},camp:{...idle.camp},idle,content:this.content.checkpoint(),expedition:this.expedition.checkpoint(),ultimate:this.ultimate.checkpoint(),mastery:this.chain?.checkpoint()??{chains:0}};
  }
  private restoreCheckpoint(value:unknown){
    const s=saveRecord(value),idle=this.idle,content=this.content,expedition=this.expedition,ultimate=this.ultimate;
    if(!idle||!content||!expedition||!ultimate||s.version!==CHECKPOINT_VERSION||s.runId!==this.runId||s.seed!==this.seed||s.weaponId!==this.weapon.id||s.policy!==this.blessingPolicy)throw new RangeError('Checkpoint identity mismatch');
    this.tick=saveInt(s.tick,0,1000000000,'tick');this.xp=saveInt(s.xp,0,1000000000,'xp');this.kills=saveInt(s.kills,0,100000000,'kills');
    this.nextActor=saveInt(s.nextActor,this.kills+1,100000001,'actor sequence');this.nextAttack=saveInt(s.nextAttack,1,100000001,'attack sequence');
    const i=saveRecord(s.idle),camp=normalizeCampLoadout(s.camp),actual=idle.checkpoint().camp,loadout=content.snapshot(0,true).loadout;
    if(i.xp!==this.xp||JSON.stringify(camp)!==JSON.stringify(actual)||JSON.stringify(normalizeCampLoadout(i.camp))!==JSON.stringify(actual)||JSON.stringify(s.loadout)!==JSON.stringify(loadout))throw new RangeError('Checkpoint loadout mismatch');
    idle.restore(i,this.tick);
    this.chain?.restore(s.mastery);
    this.skills=new Set(saveIds(s.skills,Object.keys(BRIDGEBOUND_SKILLS) as BridgeboundSkillId[]));
    this.trialSkills=new Set(saveIds(s.trialSkills,this.trialCatalog().map(n=>n.id)));
    if(this.weapon.id!=='warGauntlets'&&this.skills.size||this.skills.has('counterPunch')&&!this.skills.has('ironGuard')||this.trialCatalog().some(n=>this.trialSkills.has(n.id)&&n.requires&&!this.trialSkills.has(n.requires)))throw new RangeError('Invalid checkpoint weapon skills');
    this.specialization=s.specialization===null?null:saveEnum(s.specialization,['assault','resolve'] as const);
    if(this.specialization&&(this.specializationProfile!=='specializationTrial'||this.trialSkills.size!==3)||this.availablePoints()<0)throw new RangeError('Invalid checkpoint skill budget');
    this.element=s.element===null?null:saveEnum(s.element,Object.keys(BRIDGEBOUND_ELEMENTS) as BridgeboundElementId[]);
    if(this.element&&(this.playerLevel()<BRIDGEBOUND_ATTUNEMENT_LEVEL||this.weapon.id!=='warGauntlets'&&!this.masteryId())||this.skills.has('resonantImpact')&&(!this.element||this.playerLevel()<BRIDGEBOUND_SKILLS.resonantImpact.requiredLevel))throw new RangeError('Invalid checkpoint attunement');
    this.curseChoice=s.curse===null?null:saveEnum(s.curse,['decline',...Object.keys(G20_CURSES) as G20CurseId[]]);
    this.hero.hp=saveInt(s.hp,1,this.maxHeroHp(),'hp');this.nextBlessingTick=saveInt(s.nextBlessingTick,this.tick+1,this.tick+G16_BLESSINGS.interval,'blessing tick');this.blessingSequence=saveInt(s.blessingSequence,0,100000000);
    content.restore(s.content,this.tick,this.xp);expedition.restore(s.expedition,this.tick);ultimate.restore(s.ultimate,this.xp);
    this.nextSpawnTick=this.tick+1;this.checkpointRestored=true;
  }
  setPaused(paused:boolean):void { if(!this.terminal)this.paused=paused; }
  private maxHeroHp():number{return this.idle?.maxHp()??R.player.hp;}
  private playerLevel():number{return this.idle?.playerLevel()??1+this.earnedPoints();}
  private idleHeal(n:number):number{const actual=Math.max(0,Math.min(this.maxHeroHp()-this.hero.hp,n));this.hero.hp+=actual;return actual;}
  private earnedPoints():number {
    if(this.idle)return this.idle.earnedPoints();
    if(!this.playtestFeel)return Math.floor(this.xp/R.xpPerLevel);
    return this.xp<G18_PLAYTEST_FEEL.firstPointXp?0:1+Math.floor((this.xp-G18_PLAYTEST_FEEL.firstPointXp)/R.xpPerLevel);
  }
  private availablePoints():number {
    return this.earnedPoints()-(this.idle?.spentPoints()??0)-this.trialSkills.size-(this.specialization===null?0:1)-[...this.skills].reduce((sum,id)=>sum+BRIDGEBOUND_SKILLS[id].cost,0);
  }
  private trialCatalog(){
    return this.weaponProgression==='skillTrial'?WEAPON_SKILL_TRIAL[this.weapon.id as TrialWeaponId]:[];
  }
  private trialAvailable(id:WeaponSkillId):boolean {
    const node=this.trialCatalog().find(n=>n.id===id);
    return !!node&&!this.paused&&!this.terminal&&!this.trialSkills.has(id)&&this.availablePoints()>=node.cost&&(!node.requires||this.trialSkills.has(node.requires));
  }
  private purchaseTrial(command:BridgeboundInput['weaponPurchase']):void {
    if(!command||command.runId!==this.runId||!this.trialAvailable(command.skillId))return;
    this.trialSkills.add(command.skillId);
    this.emit({kind:'weaponSkillPurchased',weaponId:this.weapon.id as TrialWeaponId,skillId:command.skillId,cost:1,availableSkillPoints:this.availablePoints()});
  }
  private canSpecialize():boolean {
    return this.specializationProfile==='specializationTrial'&&this.specialization===null&&!this.paused&&!this.terminal&&this.trialSkills.size===3&&this.availablePoints()>=1;
  }
  private purchaseSpecialization(command:BridgeboundInput['specialize']):void {
    if(!command||command.runId!==this.runId||!this.canSpecialize()||(command.specialization!=='assault'&&command.specialization!=='resolve'))return;
    this.specialization=command.specialization;
    this.emit({kind:'weaponSpecialized',weaponId:this.weapon.id as TrialWeaponId,specialization:this.specialization,cost:1,availableSkillPoints:this.availablePoints()});
  }
  private trialRules():WeaponSkillRules|undefined {
    if(this.weaponProgression!=='skillTrial')return undefined;
    const id=this.weapon.id as TrialWeaponId;
    const base=g16WeaponSkillRules(id,this.trialSkills,this.weaponOpening,this.specialization,this.g16);
    return this.combatEvolution?g20WeaponEvolution(id,this.trialSkills,base):base;
  }
  private skillAvailable(id:BridgeboundSkillId):boolean {
    return this.weapon.id==='warGauntlets'&&!this.paused&&!this.terminal&&!this.skills.has(id)&&this.availablePoints()>=BRIDGEBOUND_SKILLS[id].cost&&
      (id!=='counterPunch'||this.skills.has('ironGuard'))&&
      (id!=='resonantImpact'||(this.element!==null&&this.playerLevel()>=BRIDGEBOUND_SKILLS.resonantImpact.requiredLevel));
  }
  private purchase(command:BridgeboundInput['purchase']):void {
    if(!command||command.runId!==this.runId||!Object.hasOwn(BRIDGEBOUND_SKILLS,command.skillId))return;
    const id=command.skillId, skill=BRIDGEBOUND_SKILLS[id];
    if(!this.skillAvailable(id))return;
    this.skills.add(id);
    this.emit({kind:'skillPurchased',skillId:id,cost:skill.cost,availableSkillPoints:this.availablePoints()});
  }
  private canAttune():boolean {
    return (this.weapon.id==='warGauntlets'||(this.combatEvolution&&this.masteryId()!==null))&&!this.element&&!this.paused&&!this.terminal&&this.playerLevel()>=BRIDGEBOUND_ATTUNEMENT_LEVEL;
  }
  private attune(command:BridgeboundInput['attune']):void {
    if(!command||command.runId!==this.runId||!this.canAttune()||!Object.hasOwn(BRIDGEBOUND_ELEMENTS,command.element))return;
    this.element=command.element;this.emit({kind:'elementSelected',element:this.element});
  }
  private masteryId():G20MasteryId|null {
    if(!this.combatEvolution)return null;
    if(this.weapon.id==='warGauntlets'&&this.skills.has('doubleStrike'))return 'momentum';
    if(this.weapon.id==='dualBlades'&&this.trialSkills.has('flow'))return 'bladeDance';
    if(this.weapon.id==='claws'&&this.trialSkills.has('twinRake'))return 'predatorFrenzy';
    return null;
  }
  private clearMastery():void {this.masteryCharge=0;this.masteryUntil=0;}
  private masterySnapshot(){
    const id=this.masteryId();
    return id?{id,charge:this.masteryCharge,threshold:G20_MASTERY[id].threshold,
      expiresTick:this.masteryUntil,ready:!this.paused&&!this.terminal&&this.masteryCharge>=G20_MASTERY[id].threshold}:null;
  }
  private commitMastery(a:Attack):void {
    const id=this.masteryId();if(!id)return;
    const empowered=this.masteryCharge>=G20_MASTERY[id].threshold;
    a.g20Mastery=Object.freeze({id,empowered});
    if(!empowered)return;
    this.clearMastery();
    if(a.weaponSkills){
      a.weaponSkills=g20MasteryWeaponRules(a.weaponSkills,this.weapon,id);
      if(a.g20Specialization==='resolve')a.weaponSkills=Object.freeze({...a.weaponSkills,
        guard:Math.min(G20_SPECIALIZATION.resolveGuardCap,a.weaponSkills.guard+G20_SPECIALIZATION.resolveGuardBonus)});
    }
  }
  private chargeMastery(a:Attack,result:'hit'|'fatal'):void {
    const mastery=a.g20Mastery;
    if(!mastery||mastery.empowered||a.id===this.lastMasteryAttack)return;
    if(mastery.id==='predatorFrenzy'&&result!=='fatal')return;
    this.lastMasteryAttack=a.id;
    const config=G20_MASTERY[mastery.id];
    this.masteryCharge=Math.min(config.threshold,this.masteryCharge+1);
    this.masteryUntil=this.tick+config.expiryTicks;
  }
  private ratingSnapshot(){
    return {score:this.ratingScore,rank:g20CombatRank(this.ratingScore),bestScore:this.ratingBest,
      bestRank:g20CombatRank(this.ratingBest),chain:this.ratingChain,bestChain:this.ratingBestChain};
  }
  private adjustRating(delta:number):void {
    this.ratingScore=Math.max(0,Math.min(G20_RATING.max,this.ratingScore+delta));
    this.ratingBest=Math.max(this.ratingBest,this.ratingScore);
    if(delta>0)this.ratingNextDecay=this.tick+G20_RATING.decayDelay;
  }
  private advanceRating():void {
    if(this.ratingScore>0&&this.tick>=this.ratingNextDecay){
      this.adjustRating(-G20_RATING.decayAmount);this.ratingNextDecay=this.tick+G20_RATING.decayInterval;
      if(this.ratingScore===0)this.ratingChain=0;
    }
  }
  private rateEvent(body:EventBody):void {
    if(body.kind==='contact'&&body.result!=='miss'){
      if(body.sourceId===0&&body.attackId!==this.ratingLastAttack){
        this.ratingLastAttack=body.attackId;this.ratingChain++;
        this.ratingBestChain=Math.max(this.ratingBestChain,this.ratingChain);
        this.adjustRating(G20_RATING.hit);
      }else if(body.targetId===0&&body.hpDamage>0){
        this.ratingChain=0;this.adjustRating(-G20_RATING.incomingPenalty);
      }
    }else if(body.kind==='kill')this.adjustRating(G20_RATING.kill);
    else if(body.kind==='attackInterrupted')this.adjustRating(G20_RATING.interrupt);
  }
  private guardianEligibleTick():number {
    return practiceFinale(this.finaleProfile)?BRIDGEBOUND_GUARDIAN.practiceTick:
      this.combatEvolution?G20_GUARDIAN.eligibleTick:BRIDGEBOUND_GUARDIAN.eligibleTick;
  }
  private curseSnapshot(){
    const status=this.curseChoice==='decline'?'declined':this.curseChoice?'chosen':
      this.tick<G20_CURSE_OFFER.tick?'waiting':this.tick<G20_CURSE_OFFER.expiresTick?'offered':'expired';
    return {status,selected:this.curseChoice==='decline'?null:this.curseChoice,
      offeredTick:G20_CURSE_OFFER.tick,expiresTick:G20_CURSE_OFFER.expiresTick,options:Object.values(G20_CURSES),
      available:status==='offered'&&!this.paused&&!this.terminal};
  }
  private selectCurse(command:BridgeboundInput['curse']):void {
    if(!this.combatEvolution||this.curseChoice!==null||!command||command.runId!==this.runId||
       this.tick<=G20_CURSE_OFFER.tick||this.tick>=G20_CURSE_OFFER.expiresTick)return;
    if(command.choice==='decline'||Object.hasOwn(G20_CURSES,command.choice))this.curseChoice=command.choice;
  }
  private activeCurse():G20CurseId|null {return this.curseChoice&&this.curseChoice!=='decline'?this.curseChoice:null;}
  private nextEnemyStartTick():number {
    const last=this.lastEnemyStartTick;if(last===null)return 0;
    // An early commitment earns its full breathing interval, even across tick 3600.
    const gap=this.combatEvolution?g20PressureAt(last).gap:this.g16==='g17OpenCrossing'&&last<=G16_COMBAT.earlyUntil?G17_OPENING_PACING.minEnemyStartGap:BRIDGEBOUND_ATTACK_PRESSURE.minStartGap;
    return last+(this.idle?.isEndless()&&this.idle.riftCondition().id==='bloodmoon'?Math.max(6,Math.floor(gap/1.15)):gap);
  }
  private enabled(key:'arena'|'spacing'|'pressure'|'blessings'):boolean {return this.g16!==null&&G16_PROFILES[this.g16][key];}
  private playerReach():number {const reach=this.trialRules()?.reach??this.weapon.reach;return this.enabled('spacing')?g16Reach(this.weapon.id,reach):reach;}
  private motion(id:number,p:Point){const prev=this.movementPrevious.get(id)??p;return {delta:{x:p.x-prev.x,y:p.y-prev.y},velocity:{x:(p.x-prev.x)/STEP,y:(p.y-prev.y)/STEP}};}
  private clearBlessings():void {this.blessingOffer=null;this.blessingBuff=null;}
  private blessingActive(id:'fury'|'fortitude'):boolean {return this.blessingBuff?.id===id&&this.tick<this.blessingBuff.endTick;}
  private resolveBlessing(choice:BlessingId,source:'auto'|'manual'|'expiry'):void{
    const offer=this.blessingOffer;if(!offer||this.terminal)return;
    const hpBefore=this.hero.hp,curse=this.activeCurse(),requestedHeal=choice==='vitality'?Math.floor(G16_BLESSINGS.heal*(curse?G20_CURSES[curse].healPercent:100)/100):0;
    this.hero.hp=Math.min(this.maxHeroHp(),this.hero.hp+requestedHeal);
    this.blessingBuff=choice==='vitality'?null:Object.freeze({id:choice,startTick:this.tick,endTick:this.tick+G16_BLESSINGS.buffTicks});
    this.blessingOffer=null;
    this.emit({kind:'blessingChosen',sequence:offer.sequence,choice,source,hpBefore,hpAfter:this.hero.hp,requestedHeal,actualHeal:this.hero.hp-hpBefore,buff:this.blessingBuff});
  }
  private advanceBlessings(input:BridgeboundInput):void{
    if(!this.enabled('blessings')||this.terminal)return;
    if(this.blessingBuff&&this.tick>=this.blessingBuff.endTick)this.blessingBuff=null;
    if(input.blessingPolicy?.runId===this.runId&&validPolicy(input.blessingPolicy.policy))this.blessingPolicy=input.blessingPolicy.policy;
    const underPressure=this.lastIncomingTick!==null&&this.tick-this.lastIncomingTick<=G16_COMBAT.pressureLookback;
    if(this.blessingOffer&&this.tick>=this.blessingOffer.expiresTick)this.resolveBlessing(chooseBlessing('balanced',this.idle?100*this.hero.hp/this.maxHeroHp():this.hero.hp,underPressure),'expiry');
    if(this.tick===this.nextBlessingTick){
      this.nextBlessingTick+=G16_BLESSINGS.interval;
      this.blessingOffer=Object.freeze({sequence:++this.blessingSequence,offeredTick:this.tick,expiresTick:this.tick+G16_BLESSINGS.offerTicks,options:BLESSING_OPTIONS});
      this.emit({kind:'blessingOffered',offer:this.blessingOffer});
    }
    if(!this.blessingOffer)return;
    if(this.blessingPolicy!=='manual')this.resolveBlessing(chooseBlessing(this.blessingPolicy,this.idle?100*this.hero.hp/this.maxHeroHp():this.hero.hp,underPressure),'auto');
    else if(input.blessing?.runId===this.runId&&input.blessing.sequence===this.blessingOffer.sequence&&this.blessingOffer.offeredTick<this.tick&&validBlessing(input.blessing.choice))this.resolveBlessing(input.blessing.choice,'manual');
  }
  private contentHeal(amount:number,source:'talent'|'supply'|'hunt'|'art'|'merchant'):void{
    if(!this.content||this.terminal)return;
    const raw=amount+(source==='supply'?0:this.content.recoveryBonus());
    const requestedHeal=this.activeCurse()==='bloodPact'?Math.floor(raw/2):raw;
    const actualHeal=Math.min(this.maxHeroHp()-this.hero.hp,requestedHeal);
    this.hero.hp+=actualHeal;
    this.emit({kind:'g21Recovery',source,requestedHeal,actualHeal,hpAfter:this.hero.hp});
  }
  snapshot() {
    return { mode:R.mode, version:R.version, runId:this.runId, tick:this.tick,
      ...(this.balanceProfile==='baseline'?{}:{balanceProfile:this.balanceProfile}),
      ...(this.pacingProfile==='baseline'?{}:{pacingProfile:this.pacingProfile,pacing:{...this.pacing}}),
      ...(this.combatEvolution?{combatEvolution:{profile:'g20' as const,pressure:g20PressureAt(this.tick),mastery:this.masterySnapshot(),curse:this.curseSnapshot(),rating:this.ratingSnapshot()}}:{}),
      ...(this.content?{contentProgression:{...this.content.snapshot(this.tick,!this.paused&&!this.terminal,this.idle?4:1),hazards:this.encounters?.snapshot()??[]}}:{}),
      ...(this.expedition?{expedition:this.expedition.snapshot(this.tick,this.hero.position,!this.paused&&!this.terminal)}:{}),
      ...(this.idle?{idle:this.idle.snapshot(this.tick,this.availablePoints()),combatEffects:{blasts:this.combatBlasts.filter(b=>this.tick-b.tick<20),arcs:this.combatArcs.filter(a=>this.tick-a.tick<14)}}:{}),
      ...(this.bosses?{bossMechanics:this.bosses.snapshot(this.tick)}:{}),
      ...(this.timedCounter?{weaponChain:this.chain?.snapshot(this.tick),timedCounter:this.timedCounter.snapshot(this.tick)}:{}),
      ...(this.ultimate?{checkpointRestored:this.checkpointRestored,ultimate:this.ultimate.snapshot(this.tick,this.hero.position,this.bounds,!this.paused&&!this.terminal).ultimate,legend:this.ultimate.snapshot(this.tick,this.hero.position,this.bounds,!this.paused&&!this.terminal).legend,legendOffer:this.ultimate.snapshot(this.tick,this.hero.position,this.bounds,!this.paused&&!this.terminal).legendOffer}:{}),
      paused:this.paused, status:this.defeated?'defeat' as const:this.victorious?'victory' as const:'running' as const,
      ...(this.finaleProfile==='none'?{}:{finale:{profile:this.finaleProfile,eligibleTick:this.guardianEligibleTick(),actorId:this.guardianId,state:this.victorious?'cleared' as const:this.defeated?'failed' as const:this.guardianId!==null?'engaged' as const:'waiting' as const}}),
      bounds:this.bounds, weaponId:this.weapon.id, encounterProfile:this.encounterProfile,
      ...(this.g16===null?{}:{g16:{contractVersion:1 as const,profile:this.g16,combat:G16_COMBAT,flags:G16_PROFILES[this.g16],reach:this.playerReach(),acquireRange:this.enabled('spacing')?G16_COMBAT.acquireRange:R.player.acquireRange,anchors:BRIDGEBOUND_ANCHORS.map(a=>({...a,landing:anchorPoint(a.index,this.bounds,this.enabled('arena')?G16_COMBAT.landingInset:R.crawler.radius+4),edgeZ:a.index<3?this.bounds.minZ:this.bounds.maxZ,normal:{x:0,y:a.index<3?1:-1},tangent:{x:1,y:0},floorY:0})),blessings:this.enabled('blessings')?{policy:this.blessingPolicy,config:G16_BLESSINGS,nextTick:this.nextBlessingTick,offer:this.blessingOffer,buff:this.blessingBuff}:null}}),
      ...(this.weapon.id==='warGauntlets'?{}:{weaponTrial:{rank:1,attackId:this.weapon.attackId,maxTargets:this.weapon.maxTargets,progressionEnabled:this.weaponProgression==='skillTrial'}}),
      ...(this.weaponOpening==='baseline'?{}:{weaponOpening:this.weaponOpening}),
      ...(this.specializationProfile==='none'?{}:{weaponSpecialization:{profile:this.specializationProfile,selected:this.specialization,available:this.canSpecialize(),options:Object.values(WEAPON_SPECIALIZATIONS).map(x=>({...x,...(this.combatEvolution?{description:x.description+(x.id==='assault'?' Empowered first contact gains 4 raw damage.':' Empowered attack grants 2 extra guard mitigation (max 9) on contact.')} :{}),available:this.canSpecialize()}))}}),
      ...(this.weaponProgression==='skillTrial'?{weaponSkills:this.trialCatalog().map(n=>({...n,...(this.combatEvolution?{description:g20SkillDescription(this.weapon.id as TrialWeaponId,n.id,this.weaponOpening==='midgameTrial'?midgameSkillDescription(this.weapon.id as TrialWeaponId,n.id,n.description):n.description)}:this.weaponOpening==='midgameTrial'?{description:midgameSkillDescription(this.weapon.id as TrialWeaponId,n.id,n.description)}:{}),owned:this.trialSkills.has(n.id),available:this.trialAvailable(n.id)})),weaponRules:this.trialRules()}:{}),
      elite:{enabled:this.encounterProfile==='breach',nextEligibleTick:this.nextEliteTick,actorId:this.actors.find(a=>a.species==='stoneback')?.id??null},
      attackPressure:{enabled:this.coordinationActive(),lastStartTick:this.lastEnemyStartTick,
        nextStartTick:this.nextEnemyStartTick(),
        waiting:this.actors.filter(a=>a.readySince!==null).length,maxWindups:BRIDGEBOUND_ATTACK_PRESSURE.maxWindups},
      siege:{issued:this.siegeIssued,dropped:this.siegeDropped,accepted:this.siegeIssued-this.siegeDropped,nextOrderTick:this.nextSpawnTick,
        motif:this.siegeIssued?bridgeboundSiegeOrder(this.seed,this.siegeIssued-1).motif:null}, xp:this.xp, kills:this.kills, aborted:this.aborted,
      level:this.playerLevel(), earnedSkillPoints:this.earnedPoints(),
      availableSkillPoints:this.availablePoints(),
      counter:{style:this.counterStyle,tempoAvailable:this.counterStyle==='riposte'&&!this.paused&&!this.terminal&&this.counterOriginEventId!==null&&this.counterOriginEventId!==this.counterTempoOrigin&&this.tick<this.counterUntil,unlocked:this.skills.has('counterPunch'),ready:!this.paused&&!this.terminal&&this.counterOriginEventId!==null&&this.tick<this.counterUntil,
        originEventId:this.counterOriginEventId,expiresTick:this.counterUntil,cooldownUntil:this.counterCooldownUntil},
      signature:this.element&&this.weapon.id==='warGauntlets'?{...BRIDGEBOUND_SIGNATURES[this.element],unlocked:this.skills.has('resonantImpact'),charge:this.signatureCharge}:null,
      element:this.element,attunementAvailable:this.canAttune(),attunementLevel:BRIDGEBOUND_ATTUNEMENT_LEVEL,
      elements:(this.weapon.id==='warGauntlets'||this.combatEvolution?Object.values(BRIDGEBOUND_ELEMENTS):[]).map(e=>({...e,
        ...(e.id==='earth'&&(this.balanceProfile==='viabilityTrial'||this.balanceProfile==='riposteTrial')?{description:'Single punches retain normal recovery; Double Strike adds 11 ticks. Land a punch to ready a 4-second ward absorbing up to 4 damage from the next stationary hit.',singleExtraRecovery:0,wardMitigation:4}:e.id==='earth'&&this.balanceProfile!=='baseline'?{description:'Single punches keep their normal recovery. Double Strike adds 11 ticks. Land a punch to ready a stone ward for 4 seconds; absorbs up to 3 damage from the next stationary hit.',singleExtraRecovery:this.balance.earthSingleRecovery}:{}),...(this.combatEvolution&&this.weapon.id!=='warGauntlets'?{description:e.id==='fire'?'Ember Fusion: nonlethal second-window or empowered contacts ignite for two 4-damage ticks (no refresh).':'Stone Fusion: landed second-window or empowered contacts ready a four-second stationary ward. Standard Earth recovery rules apply.'}:{}),selected:this.element===e.id,available:this.canAttune()})),
      skills:(this.weapon.id==='warGauntlets'?Object.values(BRIDGEBOUND_SKILLS):[]).map(skill=>({...skill,...(skill.id==='doubleStrike'&&(this.balanceProfile==='viabilityTrial'||this.balanceProfile==='riposteTrial')?{secondDamage:20,description:'Add an opposite-hand follow-up: 20 damage at tick 42; the complete combo lasts 84 ticks.'}:skill.id==='ironGuard'&&(this.balanceProfile==='viabilityTrial'||this.balanceProfile==='riposteTrial')?{mitigation:7,description:'Land a punch to ready a 4-second guard charge reducing the next stationary melee hit by up to 7 (at least one HP damage remains).'}:skill.id==='ironGuard'&&this.balanceProfile!=='baseline'?{mitigation:this.balance.guardMitigation,description:'Land a punch to ready one guard charge for 4 seconds. The next stationary melee hit consumes it and reduces damage by up to 6 (at least one HP damage remains).'}:{}),...(skill.id==='counterPunch'&&this.balanceProfile==='riposteTrial'?{bonusDamage:16,cooldownTicks:180,description:'After Iron Guard absorbs a real melee hit, prime your next newly committed punch for up to 16 extra damage. Four-second charge, three-second cooldown.'+(this.counterStyle==='riposte'?' The first new commitment per charge also starts 0.1 seconds faster.':'')}:skill.id==='counterPunch'&&this.counterStyle==='riposte'?{description:skill.description+' The first new commitment per charge also starts 0.1 seconds faster.'}:{}),...(this.combatEvolution&&skill.id==='doubleStrike'?{description:('secondDamage' in this.balance?'Add an opposite-hand follow-up: '+this.balance.secondDamage+' damage at tick 42; the complete combo lasts 84 ticks.':skill.description)+' Unlock Momentum: three landed commitments within successive 5-second windows empower the next first contact (+10 damage).'}:{}),owned:this.skills.has(skill.id),
        available:this.skillAvailable(skill.id)})),
      player:{id:0,...(this.g16===null?{}:{motion:this.motion(0,this.hero.position)}),guarding:!this.paused&&!this.terminal&&this.guarding,guardUntil:this.guardUntil,wardUntil:this.wardUntil,
        warding:!this.paused&&!this.terminal&&this.stationary&&this.tick<this.wardUntil,position:copy(this.hero.position),hp:this.hero.hp,maxHp:this.maxHeroHp(),
        attack:this.hero.attack?attackView(this.hero.attack,this.tick,this.balance):null},
      creatures:this.actors.map((a):BridgeboundActorView=>({...a,...(this.g16===null?{}:{motion:this.motion(a.id,a.position)}),maxHp:creatureMaxHp(a),radius:creatureRules(a).radius,position:copy(a.position),burn:a.burn?{...a.burn}:null,
        ...(a.bleed?{bleed:{...a.bleed}}:{}),attack:a.attack?attackView(a.attack,this.tick,this.balance):null,targetable:a.state==='active',
        stageDuration:duration(a.state)})) };
  }
  /** Exactly one 1/60s simulation tick. Host must not replay returned events. */
  step(input:BridgeboundInput={}):readonly BridgeboundEvent[] {
    this.events=[];
    if(this.paused||this.terminal)return [];
    this.tick++;
    if(this.combatEvolution)this.advanceRating();
    if(this.combatEvolution&&this.masteryCharge>0&&this.tick>=this.masteryUntil)this.clearMastery();
    if(this.g16!==null)this.movementPrevious=new Map([[0,copy(this.hero.position)],...this.actors.filter(a=>a.state==='active').map(a=>[a.id,copy(a.position)] as [number,Vec])]);
    if(this.counterOriginEventId!==null&&this.tick>=this.counterUntil){this.counterOriginEventId=null;this.counterUntil=0;}
    if(this.idle&&input.idle?.runId===this.runId){
      const previousStage=this.idle.currentStage();this.idle.command(input.idle,this.availablePoints(),e=>this.emit(e));this.hero.hp=Math.min(this.hero.hp,this.maxHeroHp());
      // A voluntary farm-stage transition abandons existing boss encounters without kill rewards.
      if(previousStage!==this.idle.currentStage())for(const actor of [...this.actors])if(actor.idleBoss){this.encounters?.removeSource(actor.id,e=>this.emit(e));this.abort(actor);}
    }
    this.purchase(input.purchase);
    this.purchaseTrial(input.weaponPurchase);
    this.purchaseSpecialization(input.specialize);
    this.attune(input.attune);
    this.selectCurse(input.curse);
    if(this.ultimate){if(input.legend?.runId===this.runId)this.ultimate.choose(input.legend.id,e=>this.emit(e));if(input.ultimate?.runId===this.runId)this.ultimate.prime(this.tick,e=>this.emit(e));else if(this.idle?.autoAbilities()&&this.tick%30===0&&this.actors.some(a=>a.state==='active'&&gap(a.position,this.hero.position)<=this.playerReach()+12))this.ultimate.prime(this.tick,e=>this.emit(e));
      if(!input.legend&&this.idle?.autoDrafts()&&this.tick%60===0)this.ultimate.choose('sundering',e=>this.emit(e));}
    const previous=copy(this.hero.position);
    const manual=normalize(input.movement??{x:0,y:0});
    if(this.content){
      this.content.observeDirection(manual);
      if(input.evolve?.runId===this.runId)this.content.chooseEvolution(input.evolve,e=>this.emit(e));
      if(input.talent?.runId===this.runId)this.content.choose(input.talent,e=>this.emit(e),n=>this.contentHeal(n,'talent'));
      if(input.ability?.runId===this.runId)this.content.use(this.tick,input.ability.id,e=>{
        if(e.kind==='g21AbilityUsed'&&e.ability==='brace')this.timedCounter?.manualBrace(this.tick,e.activeUntil,this.chain?.counterWindowBonusTicks()??0);
        this.emit(e);
      },30*(this.expedition?.rank('haste')??0)+(this.idle?.dashReduction()??0));
    }
    if(this.idle&&this.content&&this.idle.autoDrafts()&&this.tick%60===0){
      const draft=this.content.snapshot(this.tick,true,4);
      if(!input.talent&&draft.offer){const opt=draft.offer.options.find(o=>o.id==='keenEdge')??draft.offer.options[0];if(opt)this.content.choose({runId:this.runId,sequence:draft.offer.sequence,id:opt.id},e=>this.emit(e),n=>this.contentHeal(n,'talent'));}
      if(!input.evolve&&draft.evolutionOffer){const opt=draft.evolutionOffer.options[0];if(opt)this.content.chooseEvolution({runId:this.runId,id:opt.id},e=>this.emit(e));}
    }
    if(this.idle&&this.content&&this.idle.autoAbilities()&&!input.ability&&this.tick%30===0){
      const nearby=this.actors.some(a=>a.state==='active'&&gap(a.position,this.hero.position)<=this.playerReach()+18);
      if(nearby){const abilities=this.content.snapshot(this.tick,true,4).abilities;
        const brace=abilities.find(a=>a.id==='brace'&&a.ready),art=abilities.find(a=>a.id==='weaponArt'&&a.ready);
        if(brace&&this.hero.hp*2<=this.maxHeroHp())this.content.use(this.tick,'brace',e=>this.emit(e));
        else if(art)this.content.use(this.tick,'weaponArt',e=>this.emit(e));}
    }
    if(input.merchant?.runId===this.runId)this.expedition?.purchase(this.tick,input.merchant,this.hero.position,e=>this.emit(e),n=>this.contentHeal(n,'merchant'));
    this.advanceSpawn();
    this.advanceIngress();
    this.advanceBurns();
    if(!this.terminal&&this.weaponProgression==='skillTrial')this.advanceBleeds();
    if(this.terminal)return this.events.slice();
    const dash=this.content?.dash(this.tick),motion=dash?.direction??manual;
    if(motion.x||motion.y){
      this.hero.position=this.moveActor(0,this.hero.position,motion,R.player.speed*STEP*(this.content?.speed()??1)*(dash?.speed??1),R.player.radius);
      // Manual movement takes priority, but does not erase committed contact windows.
      this.engagement=null;
    }
    this.advanceHero(input.autoEngage!==false&&!(motion.x||motion.y));
    if(this.terminal)return this.events.slice();
    this.stationary=gap(previous,this.hero.position)===0;
    this.guarding=this.stationary&&this.tick<this.guardUntil;
    this.scheduleAttackOpportunity();
    for(const a of this.actors){
      if(a.state!=='active'||this.terminal)continue;
      this.advanceCrawler(a);
    }
    if(this.encounters&&!this.terminal)this.encounters.advance(this.tick,this.hero.position,R.player.radius,id=>this.actors.some(a=>a.id===id&&a.state==='active'),h=>this.resolveHazard(h),e=>{
      if(e.kind==='g21HazardEnded')this.bosses?.resolveCast(e.sourceId,e.hazardId,e.reason,this.tick);
      this.emit(e);
    });
    if(this.terminal)return this.events.slice();
    this.advanceBlessings(input);
    if(this.content&&!this.terminal)this.content.advance(this.tick,this.xp,this.kills,this.hero.position,this.bounds,e=>this.emit(e),n=>this.contentHeal(n,'supply'),this.idle?4:1);
    if(this.expedition&&!this.terminal)this.expedition.advance(this.tick,this.hero.position,this.bounds,R.player.radius,e=>this.emit(e),v=>this.resolveHazard({id:-v.id,sourceId:-1,kind:'forgeVent',damage:10+Math.floor(10*((this.content?.incomingPercent()??0)+(this.activeCurse()==='glassPact'?25:0))/100)}),this.idle?(this.idle.guardianGate()?32401:Math.min(32400,this.idle.contentTick())):this.tick);
    if(this.idleRetreatPending){this.idleRetreatPending=false;this.combatBlasts=[];this.combatArcs=[];this.timedCounter?.reset();this.chain?.clear();for(const a of [...this.actors])if(a.idleBoss){this.encounters?.removeSource(a.id,e=>this.emit(e));this.abort(a);}}
    if(this.idle&&!this.terminal){if(!input.idle?.skill)this.idle.autoLearn(this.tick,this.availablePoints(),e=>this.emit(e));this.idle.advance(this.tick,n=>this.idleHeal(n),e=>this.emit(e),this.hero.hp);}
    if(this.ultimate&&!this.terminal)this.ultimate.advance(this.xp,e=>this.emit(e));
    return this.events.slice();
  }
  private advanceSpawn():void {
    // Once finale eligibility is reached, drain existing actors without
    // deleting them, then reserve a normal ingress slot for one guardian.
    if(this.finaleProfile!=='none'&&(this.idle?this.guardianId!==null||this.idle.guardianGate()&&this.idle.bossDue(this.tick):this.tick>=this.guardianEligibleTick())){
      if(this.guardianId!==null||this.actors.length!==0)return;
      const actorId=this.nextActor++,preferredAnchor=1+3*((this.seed%2+2)%2);
      this.guardianId=actorId;
      const a:Actor={guardian:true,id:actorId,species:'stoneback',hp:BRIDGEBOUND_GUARDIAN.hp,position:{x:600,y:600},
        state:'queued',stageTick:this.tick,queuedTick:this.tick,anchor:null,attempts:0,attack:null,
        staggerUntil:0,staggerUsed:false,burn:null,preferredAnchor,siegeOrderId:null,role:'elite',flankSign:preferredAnchor>=3?-1:1,readySince:null};
      if(this.idle){a.idleStage=this.idle.currentStage();a.idleBoss=true;a.idleMaxHp=this.idle.enemyHp(a.hp,a.idleStage,true);a.hp=a.idleMaxHp;}
      this.actors.push(a);
      this.emit({kind:'guardianBreach',actorId,profile:this.finaleProfile});
      this.ingress(a,'queued');return;
    }
    if(this.tick<this.nextSpawnTick)return;
    if(this.encounterProfile==='breach'&&(this.idle?this.idle.bossDue(this.tick)&&!this.idle.guardianGate():this.tick>=this.nextEliteTick)&&!this.actors.some(a=>a.species==='stoneback')){
      if(this.actors.length===0||(this.combatEvolution&&this.actors.length===1&&this.actors[0].state==='active'&&this.actors[0].species==='abyssCrawler')){
        const actorId=this.nextActor++;
        // Alternate the preferred center landing by issued elite, starting from seed parity.
        // Actual reservation still obeys clearance and may use a different legal anchor.
        const preferredAnchor=1+3*((((this.seed%2)+2)%2+this.eliteIssued++)%2);
        this.nextEliteTick=this.tick+(this.expedition?Math.min(this.pacing.eliteInterval,7200):this.pacing.eliteInterval);
        this.nextSpawnTick=this.tick+BRIDGEBOUND_ELITE.breatherTicks;
        const a:Actor={id:actorId,species:'stoneback',hp:BRIDGEBOUND_ELITE.hp,position:{x:600,y:600},
          state:'queued',stageTick:this.tick,queuedTick:this.tick,anchor:null,attempts:0,attack:null,
          staggerUntil:0,staggerUsed:false,burn:null,preferredAnchor,siegeOrderId:null,role:'elite',flankSign:preferredAnchor>=3?-1:1,readySince:null};
        if(this.idle){a.idleStage=this.idle.currentStage();a.idleBoss=true;a.idleMaxHp=this.idle.enemyHp(a.hp,a.idleStage,true);a.hp=a.idleMaxHp;}
        if(this.expedition){const m=g22ModifierAt(this.idle?Math.max(5400,this.idle.contentTick()):this.tick,a.id,true);if(m)a.g22Modifier=m;}
        this.actors.push(a);this.emit({kind:'eliteBreach',actorId,species:'stoneback',nextEligibleTick:this.nextEliteTick});this.ingress(a,'queued');
        return;
      }
      // No demand backlog: wait for the existing encounter to clear.
      this.nextSpawnTick=this.tick+1;return;
    }
    if(this.encounterProfile==='breach'&&this.actors.some(a=>a.species==='stoneback')&&this.actors.length>=2){
      this.nextSpawnTick=this.tick+this.pacing.pressureInterval;return;
    }
    const order=(this.combatEvolution?this.tick>=G20_ENCOUNTER.formationStart:this.encounterProfile!=='steady'&&this.tick>=BRIDGEBOUND_SIEGE.startTick)?
      bridgeboundSiegeOrder(this.seed,this.siegeIssued++):null;
    const interval=order?bridgeboundPacingInterval(this.pacingProfile,order):(this.tick>=R.ingress.pressureStart?this.pacing.pressureInterval:R.ingress.spawnInterval);
    this.nextSpawnTick=this.tick+(this.combatEvolution&&order?
      (g20PressureAt(this.tick).stage==='respite'?Math.max(interval,G20_ENCOUNTER.respiteSpawnGap):
      Math.max(G20_ENCOUNTER.assaultSpawnMin,Math.min(G20_ENCOUNTER.assaultSpawnMax,interval))):interval);
    const actorId=this.actors.length<R.ingress.maxActors?this.nextActor++:null;
    if(order){
      if(actorId===null)this.siegeDropped++;
      this.emit({kind:'siegeOrder',orderId:order.ordinal,cycle:order.cycle,slot:order.slot,motif:order.motif,
        preferredAnchor:order.preferredAnchor,nextOrderTick:this.nextSpawnTick,actorId});
    }
    // Full queue drops demand. No arrears, bypass or artificial XP.
    if(actorId===null)return;
    const a:Actor={id:actorId,species:'abyssCrawler',hp:R.crawler.hp,position:{x:600,y:600},
      state:'queued',stageTick:this.tick,queuedTick:this.tick,anchor:null,attempts:0,attack:null,
      staggerUntil:0,staggerUsed:false,burn:null,preferredAnchor:order?.preferredAnchor??null,siegeOrderId:order?.ordinal??null,
      role:(this.combatEvolution||this.encounterProfile==='formation'||this.encounterProfile==='coordinated'||this.encounterProfile==='breach')&&order&&order.slot%2===1?'flanker':'pursuer',
      flankSign:order&&order.preferredAnchor>=3?-1:1,readySince:null};
    if(this.idle){a.idleStage=this.idle.currentStage();a.idleMaxHp=this.idle.enemyHp(a.hp,a.idleStage,false);a.hp=a.idleMaxHp;}
    if(this.content){
      const variant=g21VariantAt(this.idle?.contentTick()??this.tick,a.id);
      if(variant){a.g21Variant=variant;if(variant==='stalker')a.role='flanker';}
    }
    if(this.expedition){const m=g22ModifierAt(this.idle?.contentTick()??this.tick,a.id,false);if(m)a.g22Modifier=m;}
    this.actors.push(a);this.ingress(a,'queued');
  }
  private emit(body:EventBody):void {
    this.events.push({...body,runId:this.runId,eventId:this.nextEvent++,tick:this.tick} as BridgeboundEvent);
    if(this.combatEvolution)this.rateEvent(body);
  }
  private ingress(a:Actor,state:BridgeboundIngress):void {
    a.state=state;a.stageTick=this.tick;this.emit({kind:'ingress',actorId:a.id,state,anchor:a.anchor});
  }
  private abort(a:Actor):void {
    this.bosses?.remove(a.id);
    this.aborted++;this.emit({kind:'ingress',actorId:a.id,state:'aborted',anchor:a.anchor});
    this.actors=this.actors.filter(b=>b!==a);
    // Blocked ingress must not award a victory or permanently deadlock the finale.
    if(a.guardian)this.guardianId=null;
  }
  private clearLanding(p:Point,except:Actor):boolean {
    return gap(p,this.hero.position)>=R.player.radius+creatureRules(except).radius+8&&
      this.actors.every(a=>a===except||a.state!=='active'||gap(a.position,p)>=creatureRules(a).radius+creatureRules(except).radius+4);
  }
  private advanceIngress():void {
    for(const a of [...this.actors]){
      if(a.state==='active')continue;
      if(a.state==='queued'){
        if(this.tick-a.queuedTick>=R.ingress.queueTimeout||a.attempts>=R.ingress.maxAttempts){this.abort(a);continue;}
        if(this.actors.filter(b=>b.state!=='queued').length>=R.ingress.maxCommitted)continue;
        for(let i=0;i<6;i++){
          const index=((a.preferredAnchor??this.anchorCursor)+i)%6,p=anchorPoint(index,this.bounds,this.enabled('arena')?G16_COMBAT.landingInset:R.crawler.radius+4);
          if(this.actors.some(b=>b!==a&&b.state!=='active'&&b.anchor===index)||!this.clearLanding(p,a))continue;
          this.anchorCursor=(index+1)%6;a.anchor=index;a.position=p;a.attempts++;
          // Reservation is atomic with the climb transition; no combat actor yet.
          this.ingress(a,'climb');break;
        }
        continue;
      }
      const d=duration(a.state);
      if(d===null||this.tick-a.stageTick<d)continue;
      if(a.state==='climb')this.ingress(a,'crest');
      else if(a.state==='crest')this.ingress(a,'land');
      else if(a.state==='land'){
        if(this.clearLanding(a.position,a)){this.ingress(a,'active');a.anchor=null;}
        else this.ingress(a,'retract');
      }else if(a.state==='retract'){
        a.anchor=null;this.ingress(a,'queued');
      }
    }
  }
  private startAttack(sourceId:number,targetId:number,from:Point,to:Point):Attack {
    const hand=sourceId===0&&this.weapon.id==='warGauntlets'?this.nextHand:null;
    const doubleStrike=sourceId===0&&this.skills.has('doubleStrike');
    if(hand&&!doubleStrike)this.nextHand=opposite(hand) as 'left'|'right';
    // Two hands in a combo leave the same lead hand for the next full cycle.
    const a:Attack={id:this.nextAttack++,definitionId:sourceId===0?this.weapon.attackId:this.actors.find(b=>b.id===sourceId)?.species==='stoneback'?'stonebackSlam':'crawlerBite',
      targetId,startTick:this.tick,heading:heading(from,to),hand,doubleStrike,element:sourceId===0?this.element:null,resonant:sourceId===0&&this.skills.has('resonantImpact'),
      counterOriginEventId:sourceId===0&&this.tick<this.counterUntil?this.counterOriginEventId:null,counterLeadTicks:0};
    if(sourceId===0&&this.weapon.id!=='warGauntlets'){a.weaponId=this.weapon.id;const spec=this.trialRules();if(spec)a.weaponSkills=spec;}
    if(this.combatEvolution){
      const curse=this.activeCurse();if(curse)a.g20Curse=curse;
      if(sourceId===0&&this.specialization)a.g20Specialization=this.specialization;
    }
    if(sourceId===0){if(this.content)a.g21=this.content.commit(this.tick);if(this.combatEvolution)this.commitMastery(a);if(this.enabled('spacing'))a.g16Reach=this.playerReach();if(this.blessingActive('fury'))a.g16Fury=true;}
    else if(this.enabled('pressure')&&a.definitionId==='crawlerBite')a.g16Ordinary=true;
    // Lock the guardian pattern at commitment; crossing the HP threshold cannot retime an existing attack.
    const source=this.actors.find(b=>b.id===sourceId);
    if(source?.guardian&&(patternFinale(this.finaleProfile)||this.combatEvolution)){
      if(this.combatEvolution){
        this.guardianCommitments++;
        a.guardianPattern=source.hp*2>creatureMaxHp(source)||this.guardianCommitments%G20_GUARDIAN.lowHpHeavyEvery===0?'heavy':'quick';
      }else a.guardianPattern=source.hp*2>creatureMaxHp(source)?'heavy':'quick';
    }
    if(this.expedition){if(sourceId===0&&a.g21){a.g21=Object.freeze({...a.g21,edge:a.g21.edge+2*this.expedition.rank('edge'),firstBonus:a.g21.firstBonus+(a.g21.art?3*this.expedition.rank('art'):0)});}else if(source?.g22Modifier)a.g22DamageBonus=source.g22Modifier==='champion'?4:source.g22Modifier==='frenzied'?3:0;}
    if(sourceId===0&&this.timedCounter?.commit(this.tick))a.timedCounter=true;
    if(this.ultimate&&sourceId===0){const u=this.ultimate.commit(this.tick,a.id,e=>this.emit(e));if(u)a.g23=u;}
    if(this.idle&&sourceId===0)a.idleBonus=Object.freeze({attack:this.idle.attackBonus(),art:this.idle.artBonus(),execute:this.idle.stat('execute'),boss:this.idle.stat('boss')});
    else if(this.idle&&source?.idleStage){
      a.g22DamageBonus=(a.g22DamageBonus??0)+this.idle.enemyBonus(source.idleStage)+(this.bosses?.attackBonus(source.id,this.tick)??0);
      const bloodmoon=this.idle.isEndless()&&this.idle.riftCondition().id==='bloodmoon'?0.15:0;
      const enrageSpd=source.idleBoss?(this.bosses?.enrageSpeedBonus(source.id,this.tick)??0):0;
      const totalSpd=Math.min(0.35,bloodmoon+enrageSpd);
      if(totalSpd>0)a.counterLeadTicks=Math.max(1,Math.floor(rules(a).windup*totalSpd));
    }
    // A surviving guard receipt grants one faster commitment, not repeated speed on misses.
    // Lock both contact windows and the end tick before emitting attackStarted.
    if(this.counterStyle==='riposte'&&a.counterOriginEventId!==null&&a.counterOriginEventId!==this.counterTempoOrigin){
      a.counterLeadTicks=BRIDGEBOUND_RIPOSTE.leadTicks;this.counterTempoOrigin=a.counterOriginEventId;
    }
    this.emit({kind:'attackStarted',sourceId,attack:attackView(a,this.tick,this.balance)});
    return a;
  }
  private formationActive():boolean {
    return this.combatEvolution?this.tick>=(this.content?2701:G20_ENCOUNTER.formationStart):(this.encounterProfile==='formation'||this.encounterProfile==='coordinated'||this.encounterProfile==='breach')&&this.tick>=BRIDGEBOUND_SIEGE.startTick;
  }
  private moveActor(id:number,from:Point,h:Point,travel:number,radius:number,side=1):Vec {
    if(!this.formationActive()&&!this.enabled('spacing'))return clampBattlefield({x:from.x+h.x*travel,y:from.y+h.y*travel},this.bounds,radius);
    const obstacles:Obstacle[]=this.actors.filter(a=>a.state==='active'&&a.id!==id)
      .map(a=>({position:a.position,radius:creatureRules(a).radius}));
    if(id!==0)obstacles.push({position:this.hero.position,radius:R.player.radius});
    return bridgeboundCrowdStep(from,h,travel,radius,obstacles,side,this.bounds,this.enabled('spacing'));
  }
  private applyPlaytestKnockback(victim:Actor,direction:Point,bonus=0):void {
    if(!this.playtestFeel||victim.species!=='abyssCrawler'||victim.guardian||victim.hp<=0)return;
    const distances=G18_PLAYTEST_FEEL.knockback;
    let distance:number=distances[this.weapon.id as keyof typeof distances]+bonus;
    if(!distance||this.tick-(this.playtestKnockbackTicks.get(victim)??-Infinity)<G18_PLAYTEST_FEEL.knockbackCooldown)return;
    // A small impact must not automatically invalidate every pending bite. If
    // an earned interruption already cleared it, the full push remains legal.
    const attack=victim.attack;
    if(attack){
      const committed=rules(attack),currentGap=gap(victim.position,this.hero.position);
      if(this.tick<=attack.startTick+committed.windup&&currentGap<=committed.reach){
        distance=Math.min(distance,Math.max(0,committed.reach-currentGap-.05));
      }
    }
    if(distance<=1e-6)return;
    const obstacles:Obstacle[]=this.actors.filter(a=>a.state==='active'&&a.id!==victim.id).map(a=>({position:a.position,radius:creatureRules(a).radius}));
    obstacles.push({position:this.hero.position,radius:R.player.radius});
    // Use the same swept clearance as locomotion, without sideways collision detours.
    const next=bridgeboundCrowdStep(victim.position,direction,distance,creatureRules(victim).radius,obstacles,1,this.bounds,true,true);
    if(gap(next,victim.position)>1e-6){victim.position=next;this.playtestKnockbackTicks.set(victim,this.tick);}
  }
  private advanceHero(auto:boolean):void {
    const attack=this.hero.attack;
    if(attack){
      for(const w of windows(attack,this.balance))if(this.tick===w.tick){
        if(attack.weaponId)this.resolveWeaponWindow(attack,w);else this.resolve(0,attack,w);
        if(this.terminal)return;
      }
      if(this.tick<attackEnd(attack,this.balance))return;
      if(this.combatEvolution&&this.ratingLastAttack!==attack.id){this.ratingChain=0;this.adjustRating(-G20_RATING.whiffPenalty);}
      if(attack.g20Mastery?.id==='bladeDance'&&!attack.g20Mastery.empowered&&this.lastMasteryAttack!==attack.id)this.clearMastery();
      this.hero.attack=null;
    }
    const p=this.hero.position;
    const target=this.actors.filter(a=>a.state==='active'&&(this.idle&&auto||gap(p,a.position)<=(this.enabled('spacing')?G16_COMBAT.acquireRange:R.player.acquireRange)))
      .sort((a,b)=>gap(p,a.position)-gap(p,b.position)||a.id-b.id)[0];
    if(!target){this.engagement=null;return;}
    const d=gap(p,target.position);
    const reach=this.playerReach();
    if(d<=reach){this.hero.attack=this.startAttack(0,target.id,p,target.position);return;}
    if(!auto)return;
    if(this.engagement?.id!==target.id)this.engagement={id:target.id,distance:0};
    const h=heading(p,target.position);
    const travel=Math.max(0,Math.min(R.player.autoSpeed*STEP*(this.content?.speed()??1),d-reach+(this.enabled('spacing')?G16_COMBAT.approachInset:3),
      this.idle?Infinity:(this.enabled('spacing')?G16_COMBAT.approachBudget:R.player.approachBudget)-this.engagement.distance));
    const next=this.moveActor(0,p,h,travel,R.player.radius);
    this.engagement.distance+=gap(p,next);this.hero.position=next;
  }
  private coordinationActive():boolean {
    return this.enabled('pressure')||((this.encounterProfile==='coordinated'||this.encounterProfile==='breach')&&this.tick>=BRIDGEBOUND_SIEGE.startTick);
  }
  private scheduleAttackOpportunity():void {
    this.attackGrant=null;
    if(!this.coordinationActive())return;
    const candidates=this.actors.filter(a=>{
      const ready=a.g21Variant!=='hexcaster'&&!this.encounters?.warning(a.id)&&a.state==='active'&&a.stageTick<this.tick&&this.tick>=a.staggerUntil&&
        (!a.attack||this.tick>=attackEnd(a.attack,this.balance))&&gap(a.position,this.hero.position)<=creatureRules(a).reach;
      a.readySince=ready?(a.readySince??this.tick):null;
      // A brief opening breath before commitment, never a retime of an attack.
      const openingDelay=this.playtestFeel&&this.tick<=G18_PLAYTEST_FEEL.openingReadyUntil&&a.species==='abyssCrawler'&&!a.guardian;
      return ready&&(!openingDelay||this.tick-(a.readySince??this.tick)>=G18_PLAYTEST_FEEL.openingReadyDelay);
    });
    if(this.tick<this.nextEnemyStartTick())return;
    const windups=this.actors.filter(a=>a.state==='active'&&a.attack&&this.tick<a.attack.startTick+rules(a.attack).windup).length;
    if(windups>=BRIDGEBOUND_ATTACK_PRESSURE.maxWindups)return;
    // Oldest continuously eligible creature wins; deterministic identity tie-break.
    candidates.sort((a,b)=>(a.readySince??this.tick)-(b.readySince??this.tick)||a.id-b.id);
    if(this.enabled('pressure')){
      const committed=this.actors.filter(a=>a.state==='active'&&a.attack&&this.tick<attackEnd(a.attack,this.balance));
      const cap=this.combatEvolution?g20PressureAt(this.tick).cap:this.tick<=G16_COMBAT.earlyUntil?G16_COMBAT.earlyAttackers:G16_COMBAT.laterAttackers;
      this.attackGrant=candidates.find(a=>a.species==='stoneback'?!committed.some(b=>b.species==='stoneback'):committed.filter(b=>b.species!=='stoneback').length<cap)?.id??null;
    }else this.attackGrant=candidates[0]?.id??null;
  }
  private advanceCrawler(a:Actor):void {
    const r=creatureRules(a),attack=a.attack;
    if(this.bosses&&a.idleBoss)this.bosses.enter(a.id,a.idleStage??1,!!a.guardian,a.hp,creatureMaxHp(a),e=>this.emit(e));
    if(attack){
      const committed=rules(attack);
      if(this.tick===attack.startTick+committed.windup-attack.counterLeadTicks)this.resolve(a.id,attack,windows(attack,this.balance)[0]);
      if(this.defeated||this.tick<attack.startTick+committed.duration-attack.counterLeadTicks)return;
      a.attack=null;
    }
    // Landing itself cannot attack: first eligible tick is strictly later.
    if(a.stageTick===this.tick||this.tick<a.staggerUntil||this.encounters?.warning(a.id))return;
    if(this.bosses?.ready(a.id,this.tick,e=>{
      if(e.kind==='bossExposed'&&this.chain?.styleName()==='Hunt'&&this.chain.masteryTier()>=3){
        this.content?.resetBraceCooldown();
        this.counterCooldownUntil=0;
        this.chain.armBurstCrit(this.tick);
      }
      this.emit(e);
    }))return;
    const d=gap(a.position,this.hero.position);
    if(this.encounters&&a.g21Variant==='hexcaster'){
      const c=G21_ENCOUNTER_CONFIG;
      if(d>=c.hexMinRange&&d<=c.hexRange){
        this.encounters.cast(this.tick,a.id,'hexBolt',a.position,this.hero.position,this.bounds,(this.activeCurse()==='glassPact'?25:0)+(this.content?.incomingPercent()??0),e=>this.emit(e));return;
      }
      const h=heading(a.position,this.hero.position),direction=d<c.hexMinRange?{x:-h.x,y:-h.y}:h;
      a.position=this.moveActor(a.id,a.position,direction,r.speed*STEP*.85,r.radius,a.flankSign);return;
    }
    const bossHazard=this.bosses?.hazard(a.id);
    if(this.encounters&&bossHazard&&d<=120){
      const dmgPct=(this.activeCurse()==='glassPact'?25:0)+(this.content?.incomingPercent()??0);
      const bonus=Math.min(36,Math.floor((this.idle?.enemyBonus(a.idleStage??1)??0)*.3));
      const castOk=this.encounters.cast(this.tick,a.id,bossHazard,a.position,this.hero.position,this.bounds,dmgPct,e=>{
        if(e.kind==='g21HazardStarted')this.bosses?.cast(a.id,inBlast(e.hazard,this.hero.position,R.player.radius)?e.hazard.id:null);
        this.emit(e);
      },bonus);
      if(castOk){
        if(this.bosses?.isDualCaster(a.id)){
          const offTarget=clampBattlefield({x:this.hero.position.x+(a.id%2?28:-28),y:this.hero.position.y+(this.tick%2?22:-22)},this.bounds,G21_ENCOUNTER_CONFIG.pulseRadius);
          this.encounters.cast(this.tick,a.id,'guardianPulse',a.position,offTarget,this.bounds,dmgPct,e=>this.emit(e),bonus,true);
        }
        return;
      }
    }
    if(!this.bosses&&this.encounters&&a.guardian&&a.hp*2<=creatureMaxHp(a)&&d<=120&&this.encounters.cast(this.tick,a.id,'guardianPulse',a.position,this.hero.position,this.bounds,(this.activeCurse()==='glassPact'?25:0)+(this.content?.incomingPercent()??0),e=>this.emit(e)))return;
    if(d<=r.reach){
      if(this.coordinationActive()&&this.attackGrant!==a.id)return;
      const readySince=a.readySince??this.tick;
      a.attack=this.startAttack(a.id,0,a.position,this.hero.position);
      this.lastEnemyStartTick=this.tick;a.readySince=null;
      if(this.coordinationActive())this.emit({kind:'attackOpportunity',actorId:a.id,attackId:a.attack.id,
        readySince,waitedTicks:this.tick-readySince});
      return;
    }
    // Keep a successful impact displacement through this tick's snapshot.
    // Committed contact and in-range attack scheduling above are unchanged;
    // only the ordinary approach step resumes on the following tick.
    if(this.playtestFeel&&this.playtestKnockbackTicks.get(a)===this.tick)return;
    let h=heading(a.position,this.hero.position);
    if(this.formationActive()&&a.role==='flanker'&&d>=BRIDGEBOUND_FORMATION.flankMinRange&&d<=BRIDGEBOUND_FORMATION.flankMaxRange)
      h=rotated(h,a.flankSign*BRIDGEBOUND_FORMATION.flankAngle);
    const bloodmoonSpd=this.idle?.isEndless()&&this.idle.riftCondition().id==='bloodmoon'?1.15:1;
    const travel=Math.min(r.speed*STEP*(a.g21Variant==='stalker'?1.4:a.g21Variant==='ironbound'?.75:1)*bloodmoonSpd,d-r.reach+2);
    a.position=this.moveActor(a.id,a.position,h,travel,r.radius,a.flankSign);
  }
  private killCreature(actorId:number,attackId:number,causeEventId:number,contentAttack?:G21Attack,ultimateAttack?:G23Commit,allowBlast=true):void {
    const victim=this.actors.find(b=>b.id===actorId&&b.state==='active');
    if(!victim)return;
    const victimStage=victim.idleStage??this.idle?.currentStage()??1;
    const victimBossStyle=victim.idleBoss?this.bosses?.styleOf(actorId)??undefined:undefined;
    const victimPos=copy(victim.position);
    const victimMaxHp=creatureMaxHp(victim);
    const victimGilded=!!this.idle?.isEndless()&&!victim.idleBoss&&actorId%this.idle.gildedCadence(victimStage)===0;
    const xp=this.idle?this.idle.xpReward(creatureRules(victim).xp,victimStage):creatureRules(victim).xp;
    this.bosses?.remove(actorId);
    this.actors=this.actors.filter(b=>b.id!==actorId);
    this.encounters?.removeSource(actorId,e=>this.emit(e));
    this.kills++;this.xp+=xp;
    this.emit({kind:'kill',actorId,attackId,xp,causeEventId});
    if(this.idle){this.idle.onKill(this.tick,actorId,victimStage,!!victim.idleBoss,this.xp,n=>this.idleHeal(n),e=>this.emit(e),this.hero.hp/Math.max(1,this.maxHeroHp()),victimBossStyle);this.hero.hp=Math.min(this.hero.hp,this.maxHeroHp());}
    this.chain?.onKillInFever(this.tick);
    if(this.expedition&&!victim.guardian)this.expedition.onKill(actorId,victim.species==='stoneback',victim.g22Modifier==='champion',e=>this.emit(e));
    if(this.content&&!victim.guardian)this.content.onKill(this.kills,attackId,contentAttack,(n,source)=>this.contentHeal(n,source));
    this.ultimate?.kill(attackId,!!ultimateAttack,ultimateAttack?.heal??0,n=>this.idleHeal(n));
    if(allowBlast&&this.idle?.isEndless()&&!this.terminal){
      const volatile=this.idle.riftCondition(victimStage).id==='volatile_core';
      const molten=this.idle.hasRuneword('molten_greed')&&(victimGilded||!!victim.idleBoss);
      if(volatile||molten){
        const style:'volatile'|'molten'=molten?'molten':'volatile';
        const pct=molten?0.22:0.18,radius=molten?125:115;
        const blastDmg=Math.max(1,Math.floor(victimMaxHp*pct));
        this.combatBlasts.push({id:this.nextEvent,tick:this.tick,x:victimPos.x,z:victimPos.y,style});
        if(this.combatBlasts.length>8)this.combatBlasts.shift();
        const blastTargets=this.actors.filter(b=>b.state==='active'&&gap(b.position,victimPos)<=radius).sort((b,c)=>gap(b.position,victimPos)-gap(c.position,victimPos)||b.id-c.id).slice(0,4);
        for(const t of blastTargets){
          const hpDamage=Math.min(t.hp,blastDmg);t.hp-=hpDamage;
          const result=t.hp===0?'fatal':'hit';
          this.emit({kind:'riftBlast',sourceId:actorId,targetId:t.id,style,hpDamage,targetHp:t.hp,result});
          if(result==='fatal'){this.killCreature(t.id,attackId,this.nextEvent-1,undefined,undefined,false);if(this.terminal)return;}
        }
      }
    }
    if(victim.guardian&&this.idle?.isEndless()&&this.idle.currentStage()<this.idle.maxStage()){this.guardianId=null;}
    else if(victim.guardian&&this.idle?.isEndless()&&victim.idleStage!==this.idle.maxStage()){this.guardianId=null;}
    else if(victim.guardian){
      this.victorious=true;this.combatBlasts=[];this.combatArcs=[];this.encounters?.clear();this.guarding=false;this.guardUntil=0;this.wardUntil=0;this.signatureCharge=0;this.counterOriginEventId=null;this.counterUntil=0;this.counterCooldownUntil=0;this.counterTempoOrigin=null;this.hero.attack=null;this.engagement=null;
      this.clearMastery();this.clearBlessings();this.emit({kind:'victory',actorId,causeEventId});
    }
  }
  private advanceBleeds():void {
    for(const a of [...this.actors]){
      const b=a.bleed;
      if(a.state!=='active'||!b||this.tick<b.nextTick)continue;
      const hpDamage=Math.min(a.hp,WEAPON_BLEED.damage);a.hp-=hpDamage;
      const result=a.hp===0?'fatal':'hit';
      this.emit({kind:'bleedDamage',actorId:a.id,sourceId:0,attackId:b.attackId,originEventId:b.originEventId,hpDamage,targetHp:a.hp,result});
      if(result==='fatal'){this.killCreature(a.id,b.attackId,this.nextEvent-1);if(this.terminal)return;continue;}
      if(b.remaining>1)a.bleed={...b,remaining:b.remaining-1,nextTick:this.tick+WEAPON_BLEED.interval};else delete a.bleed;
    }
  }
  private advanceBurns():void {
    // One finite, non-refreshing burn per active actor; secondary damage never procs.
    for(const a of [...this.actors]){
      const b=a.burn;
      if(a.state!=='active'||!b||this.tick<b.nextTick)continue;
      const hpDamage=Math.min(a.hp,BRIDGEBOUND_ELEMENTS.fire.burnDamage);
      a.hp-=hpDamage;
      const result=a.hp===0?'fatal':'hit';
      this.emit({kind:'elementDamage',element:'fire',actorId:a.id,sourceId:0,attackId:b.attackId,
        originEventId:b.originEventId,hpDamage,targetHp:a.hp,result});
      if(result==='fatal'){this.killCreature(a.id,b.attackId,this.nextEvent-1);if(this.terminal)return;continue;}
      a.burn=b.remaining>1?{...b,remaining:b.remaining-1,nextTick:this.tick+BRIDGEBOUND_ELEMENTS.fire.burnInterval}:null;
    }
  }
  private chargeSignature(element:BridgeboundElementId,originEventId:number):void {
    const config=BRIDGEBOUND_SIGNATURES[element];
    if(this.signatureCharge>=config.chargeRequired)return;
    this.signatureCharge++;
    this.emit({kind:'signatureCharged',signature:config.id,element,originEventId,
      charge:this.signatureCharge,chargeRequired:config.chargeRequired});
  }
  private releaseSignature(a:Attack,originEventId:number,center:Point):void {
    if(!a.element||!a.resonant||a.id===this.lastSignatureAttack)return;
    this.lastSignatureAttack=a.id;
    const config=BRIDGEBOUND_SIGNATURES[a.element];
    if(this.signatureCharge<config.chargeRequired){
      if(a.element==='fire')this.chargeSignature('fire',originEventId);
      return;
    }
    const targets=this.actors.filter(b=>b.state==='active'&&gap(b.position,center)<=config.radius)
      .sort((b,c)=>Number(c.id===a.targetId)-Number(b.id===a.targetId)||gap(b.position,center)-gap(c.position,center)||b.id-c.id)
      .slice(0,config.maxTargets);
    // A lethal punch into an empty area does not waste stored power.
    if(!targets.length)return;
    this.signatureCharge=0;
    this.emit({kind:'signatureReleased',signature:config.id,element:a.element,attackId:a.id,originEventId,
      center:copy(center),radius:config.radius,targetIds:targets.map(b=>b.id)});
    const releaseEventId=this.nextEvent-1;
    for(const victim of targets){
      const hpDamage=Math.min(victim.hp,config.damage);
      victim.hp-=hpDamage;
      const result=victim.hp===0?'fatal':'hit';
      this.emit({kind:'signatureDamage',signature:config.id,element:a.element,actorId:victim.id,sourceId:0,
        attackId:a.id,originEventId,releaseEventId,targetPosition:copy(victim.position),hpDamage,targetHp:victim.hp,result});
      const causedByEventId=this.nextEvent-1;
      if(result==='fatal'){this.killCreature(victim.id,a.id,causedByEventId);if(this.terminal)return;continue;}
      const interrupted=victim.attack;
      // The same lifetime interruption budget applies to direct and seismic hits.
      if(a.element==='earth'&&interrupted&&!victim.staggerUsed&&this.tick<interrupted.startTick+rules(interrupted).windup){
        victim.attack=null;victim.staggerUsed=true;victim.staggerUntil=this.tick+creatureRules(victim).interruptRecovery;
        this.emit({kind:'attackInterrupted',actorId:victim.id,attackId:interrupted.id,causedByEventId,untilTick:victim.staggerUntil});
      }
    }
  }
  // One authoritative window, bounded and deterministic target set selected at contact.
  // Never rewrite the committed primary target or mutate the public attack view.
  private resolveWeaponWindow(a:Attack,w:ContactWindow):void {
    if(!a.weaponId)return;
    const spec=weaponSpec(a.weaponId);
    const ids=previewWeaponTargets({weaponId:a.weaponId,attackId:a.definitionId,startTick:a.startTick,
      contactTick:w.tick,followThroughEnd:w.tick+spec.followThrough,endTick:attackEnd(a,this.balance),
      heading:a.heading,origin:this.hero.position},this.tick,this.hero.position,
      this.actors.map(b=>({id:b.id,position:b.position,active:b.state==='active',hp:b.hp})),a.targetId,a.g16Reach===undefined?a.weaponSkills:{reach:a.g16Reach,arcCos:a.weaponSkills?.arcCos??spec.arcCos,maxTargets:a.weaponSkills?.maxTargets??spec.maxTargets});
    // A complete whiff retains the original primary target for the diagnostic miss receipt.
    if(ids.length===0){this.resolve(0,a,w);return;}
    for(const targetId of ids){this.resolve(0,{...a,targetId},w);if(this.terminal)return;}
  }
  private defeatHero():void{
    this.defeated=true;this.combatBlasts=[];this.combatArcs=[];this.encounters?.clear();this.guarding=false;this.guardUntil=0;this.wardUntil=0;this.signatureCharge=0;this.counterOriginEventId=null;this.counterUntil=0;this.counterCooldownUntil=0;this.counterTempoOrigin=null;this.hero.attack=null;
    for(const b of this.actors){b.attack=null;b.burn=null;delete b.bleed;b.readySince=null;}
    this.clearMastery();this.clearBlessings();this.emit({kind:'defeat'});
  }
  private resolveHazard(h:Pick<G21Hazard,'id'|'sourceId'|'damage'>&{kind:G21Hazard['kind']|'forgeVent'}):boolean{
    // Ranged hazards are not melee contacts: no automatic melee guard/counter
    // or signature charge. Explicit Brace and Fortitude still protect.
    const brace=this.content?.brace(this.tick,h.damage-1,2*(this.expedition?.rank('ward')??0)+(this.idle?.braceBonus()??0))??0;
    if(brace>0)this.timedCounter?.blocked(this.tick,brace,this.chain?.counterWindowBonusTicks()??0);
    const {blessingMitigation}=g16Mitigation(h.damage,brace,0,this.blessingActive('fortitude'),false);
    const idleArmor=this.idle?Math.min(this.idle.armor(),Math.max(0,h.damage-brace-blessingMitigation-1)):0;
    const mitigation=brace+blessingMitigation+idleArmor,damage=Math.min(this.idle?Math.max(0,this.hero.hp-1):this.hero.hp,h.damage-mitigation);
    this.hero.hp-=damage;this.lastIncomingTick=this.tick;
    this.emit({kind:'g21HazardDamage',hazardId:h.id,sourceId:h.sourceId,targetId:0,hazardKind:h.kind,targetPosition:copy(this.hero.position),hpDamage:damage,mitigatedDamage:mitigation,g21BraceMitigation:brace,targetHp:this.hero.hp,result:this.hero.hp===0?'fatal':'hit'});
    this.ratingChain=0;this.adjustRating(-G20_RATING.incomingPenalty);
    if(this.masteryId()==='bladeDance')this.clearMastery();
    if(this.idle&&this.hero.hp<=1){this.idle.retreat(this.tick,n=>this.idleHeal(n),e=>this.emit(e));this.idleRetreatPending=true;return false;}
    if(this.hero.hp===0){this.defeatHero();return true;}return false;
  }
  private resolve(sourceId:number,a:Attack,w:ContactWindow):void {
    const source=sourceId===0?this.hero:this.actors.find(b=>b.id===sourceId&&b.state==='active');
    const target=a.targetId===0?this.hero:this.actors.find(b=>b.id===a.targetId&&b.state==='active');
    if(!source)return;
    const r=rules(a),p=source.position,q=target?.position??p;
    const h=heading(p,q),d=gap(p,q);
    const hit=!!target&&d<=r.reach&&(d===0||h.x*a.heading.x+h.y*a.heading.y>=(a.weaponSkills?.arcCos??(a.weaponId?weaponSpec(a.weaponId).arcCos:R.weapon.arcCos)));
    const cursePercent=a.g20Curse?(sourceId===0?G20_CURSES[a.g20Curse].outgoingPercent:G20_CURSES[a.g20Curse].incomingPercent):0;
    const curseDamageBonus=hit?Math.floor(w.damage*cursePercent/100):0;
    const g21DamageBonus=hit&&sourceId===0&&a.g21&&target?(w.windowId===0?a.g21.edge+a.g21.firstBonus+('species' in target&&target.hp*2<=creatureMaxHp(target)?a.g21.execute:0):a.g21.secondBonus):0;
    const g21ContractBonus=hit&&sourceId!==0?Math.floor(w.damage*(this.content?.incomingPercent()??0)/100):0;
    const g22DamageBonus=hit?(a.g22DamageBonus??0):0;
    const idleDamageBonus=hit&&sourceId===0&&a.idleBonus&&w.windowId===0?a.idleBonus.attack+(a.g21?.art?a.idleBonus.art:0)+(target&&'species' in target?(target.hp*2<=creatureMaxHp(target)?a.idleBonus.execute:0)+(target.idleBoss?a.idleBonus.boss:0):0):0;
    const g23DamageBonus=hit&&sourceId===0&&a.g23?(w.windowId===0?a.g23.bonus:w.windowId===1?a.g23.second:0):0;
    const rawBase=w.damage+curseDamageBonus+g21DamageBonus+g21ContractBonus+g22DamageBonus+idleDamageBonus+g23DamageBonus;
    const riftId=this.idle?.isEndless()?this.idle.riftCondition().id:null;
    const inFever=!!this.chain?.isFever(this.tick);
    const feverOverclockBonus=hit&&sourceId===0&&inFever&&this.idle?.hasSeal('fever_overclock')?Math.floor(rawBase*0.25):0;
    const huntMarkBonus=hit&&sourceId===0&&this.chain?.isMarkedTarget(a.targetId,this.tick)?Math.floor(rawBase*0.15):0;
    const burstCritBonus=hit&&sourceId===0&&w.windowId===0&&this.chain?.consumeBurstCrit(this.tick)?Math.floor(rawBase*0.50):0;
    const bossExposureBonus=hit&&sourceId===0?(this.bosses?.exposedBonus(a.targetId,this.tick,rawBase)??0):0;
    const timedCounterBonus=hit&&sourceId===0&&a.timedCounter&&w.windowId===0?timedCounterDamage(rawBase,riftId==='aegis_surge'?2:1):0;
    const chainBonus=hit&&sourceId===0&&this.chain&&this.idle?
      this.chain.strike(this.tick,a.id,a.targetId,rawBase,!!a.timedCounter,!!a.g21?.art,
        this.idle.skillRank('step'),this.idle.skillRank('focus'),this.idle.skillRank('guard'),riftId==='fever_rift'):0;
    const rawDamage=rawBase+bossExposureBonus+timedCounterBonus+chainBonus+feverOverclockBonus+huntMarkBonus+burstCritBonus;
    const legacyGuard=hit&&a.targetId===0&&this.guarding?Math.min(rawDamage-1,this.weaponProgression==='skillTrial'?this.trialGuard:this.balance.guardMitigation):0;
    const g21BraceMitigation=hit&&a.targetId===0?(this.content?.brace(this.tick,rawDamage-legacyGuard-1,2*(this.expedition?.rank('ward')??0)+(this.idle?.braceBonus()??0))??0):0;
    if(g21BraceMitigation>0)this.timedCounter?.blocked(this.tick,g21BraceMitigation,this.chain?.counterWindowBonusTicks()??0);
    const guardMitigation=legacyGuard+g21BraceMitigation;
    const earthMitigation=hit&&a.targetId===0&&this.stationary&&this.tick<this.wardUntil?Math.min(rawDamage-guardMitigation-1,'wardMitigation' in this.balance?this.balance.wardMitigation:BRIDGEBOUND_ELEMENTS.earth.wardMitigation):0;
    const {blessingMitigation,graceMitigation}=g16Mitigation(rawDamage,guardMitigation,earthMitigation,hit&&a.targetId===0&&this.blessingActive('fortitude'),hit&&a.targetId===0&&a.definitionId==='crawlerBite'&&this.enabled('pressure')&&this.lastIncomingTick!==null&&this.tick-this.lastIncomingTick<G16_COMBAT.graceTicks);
    const g21ArmorMitigation=hit&&sourceId===0&&target&&'species' in target&&target.g21Variant==='ironbound'&&target.attack&&this.tick<target.attack.startTick+rules(target.attack).windup?Math.min(3,rawDamage-1):0;
    const g22ArmorMitigation=hit&&sourceId===0&&target&&'species' in target&&target.g22Modifier==='armored'?Math.min(2,Math.max(0,rawDamage-g21ArmorMitigation-1)):0;
    const legacyMitigation=guardMitigation+earthMitigation+blessingMitigation+graceMitigation+g21ArmorMitigation+g22ArmorMitigation;
    const idleArmorMitigation=hit&&a.targetId===0?Math.min(this.idle?.armor()??0,Math.max(0,rawDamage-legacyMitigation-1)):0;
    const bossArmorMitigation=hit&&sourceId===0?Math.min(Math.max(0,rawDamage-legacyMitigation-1),this.bosses?.armor(a.targetId,this.tick,rawDamage)??0):0;
    const mitigatedDamage=legacyMitigation+idleArmorMitigation+bossArmorMitigation;
    if(legacyGuard){this.guardUntil=0;this.guarding=false;}
    if(earthMitigation)this.wardUntil=0;
    const recoveryBonus=hit&&sourceId===0&&this.actors.some(b=>b.id===a.targetId&&b.species==='stoneback'&&b.attack&&this.tick<attackEnd(b.attack,this.balance)&&attackView(b.attack,this.tick,this.balance).phase==='recovery')?BRIDGEBOUND_ELITE.recoveryBonus:0;
    const counterEligible=hit&&sourceId===0&&a.counterOriginEventId!==null&&a.counterOriginEventId===this.counterOriginEventId&&this.tick<this.counterUntil;
    const furyBonus=hit&&sourceId===0&&a.g16Fury?Math.floor(w.damage*G16_BLESSINGS.furyPercent/100):0;
    const baseDamage=hit&&target?Math.min(this.idle&&a.targetId===0?Math.max(0,target.hp-1):target.hp,rawDamage-mitigatedDamage+recoveryBonus+furyBonus):0;
    const counterBonus=counterEligible&&target?Math.min(target.hp-baseDamage,'counterBonus' in this.balance?this.balance.counterBonus:BRIDGEBOUND_SKILLS.counterPunch.bonusDamage):0;
    const damage=baseDamage+counterBonus;
    if(target)target.hp-=damage;
    if(a.targetId===0&&damage>0)this.lastIncomingTick=this.tick;
    const result=damage===0?'miss':target?.hp===0?'fatal':'hit';
    this.emit({kind:'contact',attackId:a.id,windowId:w.windowId,hand:w.hand,definitionId:a.definitionId,sourceId,
      targetId:a.targetId,sourcePosition:copy(p),targetPosition:copy(q),direction:h,
      result,hpDamage:damage,mitigatedDamage,guardMitigation,earthMitigation,recoveryBonus,counterBonus,counterOriginEventId:counterEligible?a.counterOriginEventId:null,targetHp:target?.hp??0,element:a.element,...(this.ultimate?{g23DamageBonus,...(a.g23?{g23Ultimate:true as const}:{})}:{}),...(this.bosses?{bossExposureBonus,bossArmorMitigation}:{}),...(timedCounterBonus?{timedCounterBonus}:{}),...(chainBonus?{chainBonus}:{}),...(this.idle?{idleDamageBonus,idleArmorMitigation}:{}),...(this.expedition?{g22DamageBonus,g22ArmorMitigation}:{}),...(this.content?{g21DamageBonus,g21ContractBonus,g21BraceMitigation,g21ArmorMitigation,...(a.g21?.art?{g21Art:true}:{}),...(a.g21?.evolution?{g21Evolution:a.g21.evolution}:{})}:{}),...(a.g20Mastery?{g20Mastery:a.g20Mastery}:{}),...(a.g20Specialization?{g20Specialization:a.g20Specialization}:{}),...(a.g20Curse?{g20Curse:a.g20Curse,g20CurseDamageBonus:curseDamageBonus}:{}),...(this.g16===null?{}:{g16:{reach:r.reach,blessingMitigation,graceMitigation,furyBonus}})});
    const contactEventId=this.nextEvent-1;
    if(sourceId===0&&damage>0&&chainBonus>0){
      this.idle?.recordCombatContract('chains',e=>this.emit(e));
      if(this.chain?.consumeShockwave()){
        const shockDmg=Math.max(2,Math.floor(rawBase*0.35));
        this.combatBlasts.push({id:this.nextEvent,tick:this.tick,x:q.x,z:q.y,style:'shockwave'});
        if(this.combatBlasts.length>8)this.combatBlasts.shift();
        const shockTargets=this.actors.filter(b=>b.state==='active'&&b.id!==a.targetId&&gap(b.position,q)<=115).sort((b,c)=>gap(b.position,q)-gap(c.position,q)||b.id-c.id).slice(0,2);
        for(const t of shockTargets){
          const hpDamage=Math.min(t.hp,shockDmg);t.hp-=hpDamage;
          const sr=t.hp===0?'fatal':'hit';
          this.combatArcs.push({id:this.nextEvent,tick:this.tick,x:q.x,z:q.y,tx:t.position.x,tz:t.position.y,style:'shockwave'});
          if(this.combatArcs.length>6)this.combatArcs.shift();
          this.emit({kind:'riftBlast',sourceId:0,targetId:t.id,style:'shockwave',hpDamage,targetHp:t.hp,result:sr});
          if(sr==='fatal'){this.killCreature(t.id,a.id,this.nextEvent-1,undefined,undefined,false);if(this.terminal)return;}
        }
      }
    }
    if(sourceId===0&&damage>0&&timedCounterBonus>0){
      this.timedCounter?.landed(this.tick);
      this.idle?.recordCombatContract('counters',e=>this.emit(e));
      if(this.chain?.styleName()==='Impact'&&this.chain.masteryTier()>=3)this.ultimate?.addCharge(25);
      if(this.idle?.hasRuneword('iron_tempest')){
        const arcDmg=Math.max(2,Math.floor((timedCounterBonus+rawBase*0.2)*0.45));
        const arcTargets=this.actors.filter(b=>b.state==='active'&&b.id!==a.targetId&&gap(b.position,q)<=125).sort((b,c)=>gap(b.position,q)-gap(c.position,q)||b.id-c.id).slice(0,3);
        for(const t of arcTargets){
          const hpDamage=Math.min(t.hp,arcDmg);t.hp-=hpDamage;
          const ar=t.hp===0?'fatal':'hit';
          this.combatArcs.push({id:this.nextEvent,tick:this.tick,x:q.x,z:q.y,tx:t.position.x,tz:t.position.y,style:'tempest'});
          if(this.combatArcs.length>6)this.combatArcs.shift();
          this.emit({kind:'runewordArc',sourceId:0,targetId:t.id,hpDamage,targetHp:t.hp,result:ar});
          if(ar==='fatal'){this.killCreature(t.id,a.id,this.nextEvent-1,undefined,undefined,false);if(this.terminal)return;}
        }
      }
    }
    if(sourceId===0&&damage>0&&target&&target.hp>0){
      const poiseMult=(timedCounterBonus>0&&riftId==='aegis_surge'?1.5:1)*(1+(this.idle?.poiseBreakPercent()??0)/100);
      const bossResult=this.bosses?.contact(a.targetId,a.id,!!a.g23,this.tick,timedCounterBonus>0,{poiseMult,burstOrFever:inFever||!!a.g23||!!a.g21?.art,huntTier2:chainBonus>0&&this.chain?.styleName()==='Hunt'&&this.chain.masteryTier()>=2});
      if(bossResult?.staggered&&'species' in target){target.attack=null;target.staggerUntil=this.tick+45;}
    }
    if(this.ultimate&&sourceId===0&&damage>0){
      this.ultimate.contact(a.id,this.hero.position,this.bounds,!!a.g23);
      if(a.id!==this.lastTrophyChargeAttack){
        this.lastTrophyChargeAttack=a.id;
        const ultPct=this.idle?.trophyPercent('ult')??0;
        if(ultPct>0)this.ultimate.addCharge(Math.max(1,Math.round(5*ultPct/100)));
      }
    }
    if(this.combatEvolution){
      if(sourceId===0&&result!=='miss')this.chargeMastery(a,result);
      if(a.targetId===0&&damage>0&&this.masteryId()==='bladeDance')this.clearMastery();
    }
    if(counterEligible&&counterBonus>0&&a.counterOriginEventId!==null){
      this.emit({kind:'counterConsumed',originEventId:a.counterOriginEventId,contactEventId,attackId:a.id,hpDamage:counterBonus});
      this.counterOriginEventId=null;this.counterUntil=0;
    }
    if(legacyGuard>0&&damage>0&&target&&target.hp>0&&this.skills.has('counterPunch')&&this.tick>=this.counterCooldownUntil){
      this.counterOriginEventId=contactEventId;this.counterUntil=this.tick+BRIDGEBOUND_SKILLS.counterPunch.chargeTicks;
      this.counterCooldownUntil=this.tick+('counterCooldown' in this.balance?this.balance.counterCooldown:BRIDGEBOUND_SKILLS.counterPunch.cooldownTicks);
      this.emit({kind:'counterPrimed',originEventId:contactEventId,expiresTick:this.counterUntil,cooldownUntil:this.counterCooldownUntil});
    }
    // Preserve fatal mitigation receipts, but never prime a defeated hero.
    if(earthMitigation&&result!=='fatal'&&this.skills.has('resonantImpact'))this.chargeSignature('earth',contactEventId);
    if(sourceId===0&&damage>0){
      if(this.skills.has('ironGuard'))this.guardUntil=this.tick+BRIDGEBOUND_SKILLS.ironGuard.chargeTicks;
      if(a.weaponSkills?.guard){this.trialGuard=a.weaponSkills.guard;this.guardUntil=this.tick+WEAPON_BLEED.guardTicks;}
      if(a.element==='earth'&&(!a.weaponId||w.windowId===1||a.g20Mastery?.empowered))this.wardUntil=this.tick+BRIDGEBOUND_ELEMENTS.earth.wardTicks;
    }
    // A real nonlethal gauntlet contact can interrupt an ordinary crawler's
    // uncommitted windup once in its lifetime. No delayed/retroactive damage,
    // no repeated stun-lock, and no changes to the hero's committed windows.
    if(result==='hit'&&sourceId===0){
      const victim=this.actors.find(b=>b.id===a.targetId&&b.state==='active');
      const interrupted=victim?.attack;
      if(victim&&(!a.weaponId||a.weaponId==='warhammer'||a.weaponSkills?.interrupt||(this.playtestFeel&&this.tick<=G18_PLAYTEST_FEEL.openingInterruptUntil))&&victim.species!=='stoneback'&&interrupted&&!victim.staggerUsed&&this.tick<interrupted.startTick+rules(interrupted).windup){
        const causedByEventId=contactEventId;
        victim.attack=null;victim.staggerUsed=true;victim.staggerUntil=this.tick+creatureRules(victim).interruptRecovery;
        this.emit({kind:'attackInterrupted',actorId:victim.id,attackId:interrupted.id,
          causedByEventId,untilTick:victim.staggerUntil});
      }
      // Contact receipts retain the pre-displacement target anchor. No extra hit or stun.
      if(victim)this.applyPlaytestKnockback(victim,h,a.g21?.knockbackBonus??0);
      if(victim&&(a.weaponSkills?.bleed||a.g21?.venom)&&!victim.bleed){
        victim.bleed={originEventId:contactEventId,attackId:a.id,nextTick:this.tick+WEAPON_BLEED.interval,remaining:WEAPON_BLEED.ticks};
        this.emit({kind:'bleedApplied',actorId:victim.id,...victim.bleed});
      }
      if(victim&&!victim.burn&&(a.g21?.ignite||a.element==='fire'&&(!a.weaponId||w.windowId===1||a.g20Mastery?.empowered))){
        const f=BRIDGEBOUND_ELEMENTS.fire;
        victim.burn={originEventId:contactEventId,attackId:a.id,nextTick:this.tick+f.burnInterval,remaining:a.g21?.ignite?2:a.weaponId?2:f.burnTicks};
        this.emit({kind:'burnApplied',actorId:victim.id,...victim.burn});
      }
    }
    if(this.idle&&a.targetId===0&&this.hero.hp<=1){this.idle.retreat(this.tick,n=>this.idleHeal(n),e=>this.emit(e));this.idleRetreatPending=true;}
    if(result!=='fatal'){
      if(sourceId===0&&damage>0)this.releaseSignature(a,contactEventId,q);
      return;
    }
    if(a.targetId===0){this.defeatHero();return;}
    this.killCreature(a.targetId,a.id,contactEventId,a.g21,a.g23);
    if(sourceId===0&&!this.terminal)this.releaseSignature(a,contactEventId,q);
  }
}
