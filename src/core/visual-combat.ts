import {CARAPACE_RULES,carapaceDamage,isCarapaceContact} from './reactive-carapace.ts';
import {MORTAR_RULES,selectMortarTarget,launchMortar,mortarContacts,type MortarFlight} from './spore-mortar.ts';
import {SPINE_RULES,selectSpineTarget,launchSpine,spineSegment,spineContacts,type SpineFlight,type SpinePhase} from './returning-spine.ts';
import {PISTON_RULES,pistonStats,selectPistonTarget} from './piston-fist.ts';
import type {StarterWeaponId} from './xp-weapon-registry.ts';
import {ADAPTIVE_RULES,adaptDamage,type Adaptation} from './adaptive-membrane.ts';
import {SERRATED_RULES,serratedDamage,newBleedExposure,advanceBleedExposure,type BleedExposure} from './serrated-tissue.ts';
import {HORN_RULES,selectHornDischarge} from './bioelectric-horn.ts';
import {TOXIC_GLAND_RULES,toxicStats,toxicTargets,newPoisonExposure,advancePoisonExposure,type PoisonExposure} from './toxic-glands.ts';
import {CHITIN_RULES,chitinStats,chitinPhase,chitinBlades,chitinContact,type ChitinBlade} from './chitin-blades.ts';
import {PARASITE_RULES,parasiteDamage,selectParasiteTarget,newParasiteInfection,type ParasiteInfection} from './parasite-seeds.ts';
import {ACID_TRAIL_RULES,acidTrailStats,activeAcidPools,depositAcidPool,acidPoolAt,type AcidPool} from './acid-trail.ts';
import {waveSnapshot,waveRole,bridgeOpeningWave} from './encounter-waves.ts';
import {COMBAT_RECEIPT_LIMIT,readCombatReceiptWindow,type CombatReceiptWindow} from './combat-receipt-window.ts';
import {AttackPresentation,worldHeading,type PlayerAttackWeapon,type EnemyAttackSnapshot,type EnemyAttackStart} from './attack-presentation.ts';
import {selectIntercept,type InterceptReceipt,type CounterplayWeapon} from './projectile-counterplay.ts';
import {IncomingDamageLedger,type DamageSource} from './incoming-damage.ts';
import {XP_RULES,xpMagnetRadius,xpAttractionSpeed} from './xp-loot.ts';
import {specializedRegeneration,type SpecializationId} from './specialization.ts';
import {EVOLUTION_CATALOG,evolutionDamage,evolutionFootprint,evolutionTargetDamage,selectEvolutionAttack,membraneCapacity,membraneStep,membraneHit,regenerationStep,homeostasisStep,type EvolutionWeapon,type EvolutionCapstone} from './evolution.ts';
import { Foundation, WORLD, RADIUS, SPEED, STEP, battlefieldRay, clampBattlefield, withinBattlefield, bridgeSpawnAnchor, bridgeSpawnDistance, bridgeMachineSites, type BridgeSize, type BattlefieldId, type Vec } from './feasibility.ts';
import { GoldWallet, GoldLoot, type GoldDrop, type GoldEnemy } from './gold-economy.ts';
import { makeRunReport, type RunReport } from './run-report.ts';
import { CombatContributions,type ContributionId } from './combat-contributions.ts';
import { MutationReceiptJournal,snapshotMutationRanks,type MutationReceiptWindow } from './mutation-receipts.ts';
import { resolveRunRules, spawnAnchor, type RunRules } from './challenges.ts';
import {difficultyRules,difficultyPressureAt,type DifficultyId} from './difficulty.ts';
import { speciesOf, validSpeciesKills, type SpeciesId } from './species.ts';
import {VARIANT_RULES,selectVariant,toxicStep,supportTarget,type EncounterVariant,type VariantState} from './experimental-encounters.mjs';
import {EXPLODER,newExploder,SPLITTER,reservedActorCount,splitPositions,SYNERGY_RULES,wiringHitDamage,FRACTURE_RULES,fractureReady,fractureActive,type ExploderState,type SplitterKind} from './ecosystem.ts';
import {CONTROLLER_RULES,TACTICAL_SPAWN,newTactical,chooseTactical,tacticalHp,tankDamage,supportGrant,absorbShield,lockControlZone,controlSpeedFactor,type TacticalState,type AllyShield,type ControlZone} from './tactical-enemies.ts';
import {kineticStep,kineticAttack,kineticTargetDamage,shieldCapacity,shieldStep,shieldHit,fortressPulse,bastionPulseReady} from './passive-fusions.mjs';
import type { FusionPreview,FusionResult } from './fusion.ts';
import type { ShopQuote } from './evolution-shop.ts';
import { RunLifecycle, canSettleVictory, type RunPhase, type RunResult, type RunOutcome, type RunStats, type SettlementGate } from './run-lifecycle.ts';
import { BOSS_RULES, BOSS_PATTERNS,nextBossPattern,beginAdvancedBossAttack,bossPatternHits,bossPatternWarning,bossTier, newBoss, beginBossAttack, bossStatus, bossSpawnAllowed, canSpawnBossAdd, type BossState } from './boss-director.ts';
import { steerEnemy, CROWD_RULES, type CrowdEnemy } from './enemy-steering.ts';
import { AUTO_GOLD_INTERVAL, chooseAutoXp, chooseAutoGold, validPolicy, type AutoUpgradePolicy, type AutoUpgradeResult, type UpgradeContext } from './auto-upgrade.ts';

import { Progression, BUBBLE_RULES, WIRING_RULES, SHOCK_RULES, SLOBBER_RULES, ACID_RULES, HANDSHAKE_RULES, NEURAL_RULES, neuralRelayPlan, type UpgradeId } from './progression.ts';

import { MACHINE_RULES, isUnstableId, preserveHealthFraction, type UnstableId } from './unstable.ts';

import { CHARGER, SHOOTER, ELITE, newElite, type EliteState, SPAWN_WARNING, encounterBand, newCharger, newShooter, segmentDistance, type ChargerState, type ShooterState } from './encounters.ts';

export type Pickup = Vec & {id:number;value:number};
export type Enemy = Vec & { id: number; hp: number; charger?:ChargerState; shooter?:ShooterState; elite?:EliteState; boss?:BossState; emergesAt?:number; variant?:EncounterVariant; variantState?:VariantState; exploder?:ExploderState; splitter?:SplitterKind; tactical?:TacticalState; shield?:AllyShield; conductiveUntil?:number;fractureUntil?:number };
export type Shot = Vec & { id: number; vx: number; vy: number; life: number; damage:number; neural?:Readonly<{damage:number;targets:number;relay?:true}> };
export type Bubble = Shot & {radius:number;acid?:boolean;charge?:Readonly<{damage:number;targets:number}>};
export type Burst = Vec & {id:number;radius:number;born:number;chain?:Vec[]};
export type Arc = {points:Vec[];born:number};
export type Sweep = Vec & {angle:number;born:number;radius?:number};
export type ImpactKind = 'contact'|'spit'|'slap'|'bubble'|'electric'|'charge'|'blast'|'hostile';
/** Additive presentation links: separate namespaces, exact simulation-time source and rank. */
export type ChitinContactCue=Readonly<Vec & {id:number;bladeId:number;targetId:number;born:number;hpDamage:number;rank:number;bladeX:number;bladeY:number;bladeAngle:number;impactId:number|null}>;
export type CarapaceCue=Readonly<Vec & {id:number;attackId:number;rank:number;born:number;angle:number;incomingImpactId:number|null;incomingHpDamage:number;target:Readonly<Vec&{id:number;hpDamage:number;impactId:number|null}>}>;
export type MortarCue=Readonly<Vec & {id:number;projectileId:number;attackId:number;rank:number;born:number;impactAt:number;origin:Readonly<Vec>;angle:number;radius:number;phase:'launch'|'detonate';targets:readonly Readonly<Vec&{id:number;hpDamage:number;impactId:number|null}>[]}>;
export type SpineCue=Readonly<Vec & {id:number;projectileId:number;attackId:number;rank:number;born:number;phase:'launch'|'turn'|'hit'|'catch'|'expire';leg:SpinePhase;angle:number;target?:Readonly<Vec&{id:number;hpDamage:number;impactId:number|null}>}>;
export type PistonStrikeCue=Readonly<Vec & {id:number;attackId:number;rank:number;born:number;angle:number;range:number;target:Readonly<Vec&{id:number;hpDamage:number;impactId:number|null}>}>;
export type HornDischargeCue=Readonly<Vec & {id:number;attackId:number;rank:number;born:number;angle:number;length:number;halfWidth:number;targets:readonly Readonly<Vec&{id:number;hpDamage:number;impactId:number|null}>[]}>;
export type ImpactEvent = Readonly<Vec & {id:number;born:number;target:number;amount:number;dx:number;dy:number;dead:boolean;kind:ImpactKind;creature:'player'|'enemy'|'biter'|'intern'|'reject'}>;
/** Last completed simulation step; y is renderer world z, never camera-space. */
export type ActorMotionSnapshot=Readonly<Vec & {actorId:number;sampledAt:number;vx:number;vy:number;speed:number}>;
/** Accepted ordinary contact, not an anticipatory windup or a second damage event. */
export type EnemyContactReceipt=Readonly<Vec & {id:number;actorId:number;targetId:-1;born:number;target:Readonly<Vec>;heading:number|null;hpDamage:number;impactId:number|null;fatal:boolean}>;
/** Accepted special-attack contact, distinct from the damage impact and attack namespaces. */
export type EnemyAttackDamageReceipt=Readonly<Vec & {id:number;actorId:number;attackId:number;attackKind:EnemyAttackStart['kind'];projectileId:number|null;targetId:-1;target:Readonly<Vec>;born:number;releasedAt:number;hpDamage:number;impactId:number|null;fatal:boolean}>;
export type EcosystemOptions=Readonly<{difficulty?:DifficultyId;battlefield?:BattlefieldId;bridgeSize?:BridgeSize;bridgeOpeningPacing?:boolean;bridgeSpineOpeningDamage?:boolean;seed?:number;pistonFist?:boolean;returningSpine?:boolean;bubbleBalance?:boolean;sporeMortar?:boolean;reactiveCarapace?:boolean;selectableStartersOnly?:boolean;starterWeapon?:StarterWeaponId;exploders?:boolean;splitters?:boolean;tactics?:boolean;synergies?:boolean;advancedBoss?:boolean;encounterWaves?:boolean;evolutionCapstones?:boolean;fusionCapstones?:boolean;mutationSynergies?:boolean;defensiveSynergies?:boolean;acidTrail?:boolean;parasiteSeeds?:boolean;chitinBlades?:boolean;toxicGlands?:boolean;bioelectricHorn?:boolean;serratedTissue?:boolean;adaptiveMembrane?:boolean;pauseOnLevelUp?:boolean;cosmeticOnlyGold?:boolean;settleDefeatGold?:boolean}>;
// G08 cue IDs are run-local, monotonic, and never affect damage or entity IDs.
export type FusionCombatCue=Readonly<Vec & {id:number;born:number;weapon:'neural'|'kinetic'|'fortress';capstone?:'execution-relay'|'momentum-shockwave'|'bastion-pulse';innerRadius?:number;phase:'release'|'impact'|'absorb'|'break'|'pulse';projectileId?:number;angle?:number;radius?:number;charge?:number;absorbed?:number;intercepted?:InterceptReceipt;points?:readonly Readonly<Vec>[] }>;
export type EvolutionCue=Readonly<Vec & {id:number;born:number;weapon:EvolutionWeapon|'membrane';specialization?:SpecializationId;capstone?:EvolutionCapstone;innerRadius?:number;phase:'release'|'absorb';angle?:number;radius?:number;halfAngle?:number;absorbed?:number;intercepted?:InterceptReceipt;targets?:readonly Readonly<Vec & {id:number;hpDamage:number;synergy?:'fracture-burst'}>[]}>;
export class VisualCombat extends Foundation {
  private readonly attackPresentation=new AttackPresentation();
  private readonly mutationJournal=new MutationReceiptJournal();
  private readonly enemyStepOrigins=new Map<number,Readonly<Vec>>();
  private contactSequence=0;
  private readonly contactEvents:EnemyContactReceipt[]=[];
  private specialContactSequence=0;
  private readonly specialContactEvents:EnemyAttackDamageReceipt[]=[];
  // Projectile identity survives the actor's removal without retaining expired shots.
  private readonly hostileShotAttacks=new WeakMap<Shot,EnemyAttackStart>();
  enemyAttackDamageReceipts(afterId=0):readonly EnemyAttackDamageReceipt[]{
    return Object.freeze(this.specialContactEvents.filter(c=>c.id>afterId));
  }
  enemyAttackDamageReceiptWindow(afterId=0):CombatReceiptWindow<EnemyAttackDamageReceipt>{
    return readCombatReceiptWindow(this.specialContactEvents,this.specialContactSequence,afterId);
  }
  private recordSpecialContact(attack:EnemyAttackStart,source:Readonly<Vec>,hpDamage:number,impactId:number|null):void{
    if(attack.releasedAt===undefined)return;
    if(this.specialContactEvents.length>=COMBAT_RECEIPT_LIMIT)this.specialContactEvents.shift();
    this.specialContactEvents.push(Object.freeze({id:++this.specialContactSequence,actorId:attack.actorId,attackId:attack.id,
      attackKind:attack.kind,projectileId:attack.projectileId??null,targetId:-1,target:Object.freeze({...this.position}),
      x:source.x,y:source.y,born:this.elapsed,releasedAt:attack.releasedAt,hpDamage,impactId,fatal:this.defeated}));
  }
  private motion(actorId:number,p:Readonly<Vec>,origin:Readonly<Vec>):ActorMotionSnapshot{
    const vx=(p.x-origin.x)/STEP,vy=(p.y-origin.y)/STEP;
    return Object.freeze({actorId,x:p.x,y:p.y,sampledAt:this.elapsed,vx,vy,speed:Math.hypot(vx,vy)});
  }
  /** Freeze at the last simulated step while paused; consumers stop their pose clock too. */
  get playerMotionSnapshot():ActorMotionSnapshot{return this.motion(-1,this.position,this.previousStepPosition);}
  get enemyMotionSnapshots():readonly ActorMotionSnapshot[]{
    return Object.freeze(this.enemies.filter(e=>this.activeEnemy(e)).map(e=>this.motion(e.id,e,this.enemyStepOrigins.get(e.id)??e)).sort((a,b)=>a.actorId-b.actorId));
  }
  /** Independent, non-destructive bounded history. IDs are run-local and not impact IDs. */
  enemyContactReceipts(afterId=0):readonly EnemyContactReceipt[]{
    return Object.freeze(this.contactEvents.filter(c=>c.id>afterId));
  }
  enemyContactReceiptWindow(afterId=0):CombatReceiptWindow<EnemyContactReceipt>{
    return readCombatReceiptWindow(this.contactEvents,this.contactSequence,afterId);
  }
  private recordEnemyContact(attacker:Enemy,hpDamage:number,impactId:number|null):void{
    const dx=this.position.x-attacker.x,dy=this.position.y-attacker.y;
    if(this.contactEvents.length>=COMBAT_RECEIPT_LIMIT)this.contactEvents.shift();
    this.contactEvents.push(Object.freeze({id:++this.contactSequence,actorId:attacker.id,targetId:-1,born:this.elapsed,
      x:attacker.x,y:attacker.y,target:Object.freeze({...this.position}),heading:Math.hypot(dx,dy)>1e-8?worldHeading(dx,dy):null,
      hpDamage,impactId,fatal:this.defeated}));
  }
  /** Accepted XP transactions only. Presentation readers maintain independent cursors. */
  mutationReceipts(afterId=0):MutationReceiptWindow{return this.mutationJournal.read(afterId);}
  private playerRelease(weapon:PlayerAttackWeapon,cooldown:number,window:number,angle?:number):number{
    return this.attackPresentation.release(weapon,this.elapsed,cooldown,window,angle===undefined?undefined:worldHeading(Math.cos(angle),Math.sin(angle)));
  }
  /** No synthetic player windup: existing attacks are instantaneous on release. */
  get playerAttackSnapshots(){
    if(this.defeated||this.runResult||this.lifecycle.settlementReady)return Object.freeze([]);
    return this.attackPresentation.players(this.elapsed,this.progression,w=>{
      switch(w){
        case 'spit':case 'neural':return this.fireTimer;
        case 'slappy':case 'slobber':case 'handshake':case 'kinetic':return this.slapTimer;
        case 'bubble':case 'shock':case 'acid':return this.bubbleTimer;
        case 'wiring':return this.wiringTimer;
        case 'fortress':return this.fortressTimer;
        case 'tendril':return this.tendrilTimer;
        case 'bone':return this.boneTimer;
        case 'acidTrail':return Math.max(0,this.acidTrailNextDeposit-this.elapsed);
        case 'parasiteSeeds':return Math.max(0,this.parasiteNextCast-this.elapsed);
        case 'toxicGlands':return Math.max(0,this.toxicNextPulse-this.elapsed);
        case 'bioelectricHorn':return Math.max(0,this.hornNextCast-this.elapsed);
        case 'pistonFist':return Math.max(0,this.pistonNextStrike-this.elapsed);
        case 'returningSpine':return Math.max(0,this.spineNextLaunch-this.elapsed);
        case 'sporeMortar':return Math.max(0,this.mortarNextLaunch-this.elapsed);
        case 'reactiveCarapace':return Math.max(0,this.carapaceNextStrike-this.elapsed);
      }
    });
  }
  get enemyAttackSnapshots():readonly EnemyAttackSnapshot[]{
    if(this.defeated||this.runResult||this.lifecycle.settlementReady)return Object.freeze([]);
    const out:EnemyAttackSnapshot[]=[];
    for(const e of this.enemies){
      if(!this.activeEnemy(e))continue;
      const a=this.attackPresentation.getEnemy(e.id);if(!a)continue;
      let phase:EnemyAttackSnapshot['phase']|undefined,progress=0;
      const state=e.charger??e.shooter??e.elite??e.exploder??(e.variant==='toxic'?e.variantState:undefined);
      if(a.kind==='controller'){
        const zone=this.zones.find(z=>z.sourceId===e.id);
        if(zone&&this.elapsed<zone.endsAt){phase=this.elapsed<zone.startsAt?'anticipation':'active';progress=phase==='anticipation'?1-(zone.startsAt-this.elapsed)/a.windup:(this.elapsed-zone.startsAt)/(zone.endsAt-zone.startsAt);}
      }else if(state?.phase==='windup'){phase='anticipation';progress=1-state.remaining/a.windup;}
      else if(e.charger?.phase==='charge'){phase='active';progress=1-e.charger.distance/(a.length||1);}
      else if(state?.phase==='recovery'){
        phase='recovery';const duration=e.charger?CHARGER.recovery:e.shooter?SHOOTER.recovery:e.elite?(e.boss?.recoveryDuration??ELITE.recovery):VARIANT_RULES.toxic.recovery;
        progress=1-state.remaining/duration;
      }
      if(phase){const snapshot=this.attackPresentation.sampleEnemy(e.id,phase,progress);if(snapshot)out.push(snapshot);}
    }
    return Object.freeze(out.sort((a,b)=>a.id-b.id));
  }
  private evolutionCues:EvolutionCue[]=[];
  private evolutionCueSequence=0;
  drainEvolutionCues():EvolutionCue[]{const cues=this.evolutionCues;this.evolutionCues=[];return cues;}
  private evolutionCue(c:Omit<EvolutionCue,'id'|'born'>):void{if(this.evolutionCues.length>=128)this.evolutionCues.shift();this.evolutionCues.push(Object.freeze({...c,id:++this.evolutionCueSequence,born:this.elapsed}));}
  readonly projectileCounterplayEnabled:boolean;
  private readonly interceptedCounts:Record<CounterplayWeapon,number>={kinetic:0,tendril:0,bone:0};
  get projectileInterceptions(){return Object.freeze({...this.interceptedCounts});}
  private consumeIntercept(radius:number,halfAngle:number,angle:number):InterceptReceipt|undefined{
    if(!this.projectileCounterplayEnabled)return undefined;
    const shot=selectIntercept(this.position,this.hostileShots,radius,halfAngle,angle);
    if(!shot)return undefined;
    // Consume the actual shot, before another cast can choose it. No rewards or damage event.
    const index=this.hostileShots.indexOf(shot);if(index<0)return undefined;
    this.hostileShots.splice(index,1);
    return Object.freeze({projectileId:shot.id,x:shot.x,y:shot.y});
  }
  private interceptProjectile(weapon:CounterplayWeapon,radius:number,halfAngle:number,angle:number):InterceptReceipt|undefined{
    const receipt=this.consumeIntercept(radius,halfAngle,angle);
    if(receipt)this.interceptedCounts[weapon]++;
    return receipt;
  }
  private bastionInterceptedCount=0;
  get bastionInterceptions():number{return this.bastionInterceptedCount;}
  private tendrilTimer=0;
  private boneTimer=0;
  private membraneState={value:0,delay:0};
  private lastAcceptedHitAt=-Infinity;
  private homeostasisRestored=0;
  private homeostasisLastStep=0;
  get homeostasisRecovery(){return Object.freeze({lastStep:this.homeostasisLastStep,total:this.homeostasisRestored});}
  get membraneShield():number{return this.progression.evolutionEnabled?this.membraneState.value:0;}
  get maxMembraneShield():number{return this.progression.evolutionEnabled?membraneCapacity(this.progression.membrane,this.progression.specializationFor('membrane')):0;}
  private acidPools:readonly AcidPool[]=[];
  private acidPoolSequence=0;
  private acidTrailNextDeposit=0;
  private acidTrailNextTick=0;
  private acidTrailHitCount=0;
  /** Immutable presentation snapshot, distinct from Acid Pop projectiles. */
  get acidTrailPools():readonly AcidPool[]{return this.defeated||this.runResult||this.lifecycle.settlementReady?Object.freeze([]):Object.freeze([...this.acidPools]);}
  get acidTrailStats(){return Object.freeze({deposits:this.acidPoolSequence,hits:this.acidTrailHitCount});}
  private parasiteInfections:ParasiteInfection[]=[];
  private parasiteSequence=0;
  private parasiteNextCast=0;
  private parasitePrimaryCount=0;
  private parasiteSpreadCount=0;
  private parasiteDetonationCount=0;
  private parasiteHitCount=0;
  private parasiteCues:Readonly<Vec & {id:number;targetId:number;born:number;generation:0|1;hpDamage:number}>[]=[];
  get parasiteSeedsStats(){return Object.freeze({primary:this.parasitePrimaryCount,spread:this.parasiteSpreadCount,detonations:this.parasiteDetonationCount,hits:this.parasiteHitCount});}
  get parasiteSeedSnapshots(){
    if(this.defeated||this.runResult||this.lifecycle.settlementReady)return Object.freeze([]);
    return Object.freeze(this.parasiteInfections.flatMap(i=>{const e=this.enemies.find(e=>e.id===i.targetId&&this.activeEnemy(e));return e?[Object.freeze({...i,x:e.x,y:e.y})]:[];}));
  }
  drainParasiteCues(){const cues=this.parasiteCues;this.parasiteCues=[];return cues;}
  private chitinAngle=0;
  private chitinContacts=new Map<number,number>();
  private chitinHitCount=0;
  private chitinContactSequence=0;
  private chitinCues:ChitinContactCue[]=[];
  get chitinBladeSnapshots():readonly ChitinBlade[]{
    if(!this.progression.chitinBladesEnabled||this.defeated||this.runResult||this.lifecycle.settlementReady)return Object.freeze([]);
    return chitinBlades(this.position,this.progression.chitinBlades,this.chitinAngle);
  }
  get chitinBladeStats(){return Object.freeze({contacts:this.chitinContactSequence,hits:this.chitinHitCount});}
  drainChitinCues(){const cues=this.chitinCues;this.chitinCues=[];return cues;}
  private updateChitinBlades(dt:number):void{
    const stats=chitinStats(this.progression.chitinBlades);
    if(!this.progression.chitinBladesEnabled||!stats.count||this.defeated){this.chitinContacts.clear();return;}
    this.chitinAngle=chitinPhase(this.chitinAngle,dt,this.progression.attackFactor);
    const blades=this.chitinBladeSnapshots,at=this.elapsed;
    const live=new Set(this.enemies.filter(e=>this.activeEnemy(e)).map(e=>e.id));
    for(const [id,until] of this.chitinContacts)if(!live.has(id)||until<=at)this.chitinContacts.delete(id);
    for(const e of this.enemies){
      if(!this.activeEnemy(e)||(this.chitinContacts.get(e.id)??-Infinity)>at)continue;
      const blade=chitinContact(blades,e);if(!blade)continue;
      this.chitinContacts.set(e.id,at+CHITIN_RULES.contactCooldown);
      const before=e.hp,impactId=this.hit(e,stats.damage,blade,'slap','chitinBlades')??null;const hpDamage=before-Math.max(0,e.hp);
      if(hpDamage>0)this.chitinHitCount++;
      if(this.chitinCues.length>=128)this.chitinCues.shift();
      this.chitinCues.push(Object.freeze({id:++this.chitinContactSequence,bladeId:blade.id,targetId:e.id,born:at,x:e.x,y:e.y,hpDamage,rank:this.progression.chitinBlades,bladeX:blade.x,bladeY:blade.y,bladeAngle:blade.angle,impactId}));
    }
  }
  private toxicExposures:PoisonExposure[]=[];
  private toxicSequence=0;
  private toxicNextPulse=0;
  private toxicPulseCount=0;
  private toxicTickCount=0;
  private toxicHitCount=0;
  private toxicCues:Readonly<Vec & {id:number;born:number;radius:number;targetIds:readonly number[]}>[]=[];
  get toxicGlandStats(){return Object.freeze({pulses:this.toxicPulseCount,exposures:this.toxicSequence,ticks:this.toxicTickCount,hits:this.toxicHitCount});}
  get toxicExposureSnapshots(){
    if(this.defeated||this.runResult||this.lifecycle.settlementReady)return Object.freeze([]);
    return Object.freeze(this.toxicExposures.flatMap(s=>{const e=this.enemies.find(e=>e.id===s.targetId&&this.activeEnemy(e));return e?[Object.freeze({...s,x:e.x,y:e.y})]:[];}));
  }
  drainToxicCues(){const cues=this.toxicCues;this.toxicCues=[];return cues;}
  private bleedExposures:BleedExposure[]=[];
  private bleedSequence=0;
  private bleedTickCount=0;
  private bleedHitCount=0;
  private bleedDamage=0;
  private bleedKills=0;
  private bleedCompleted=0;
  private bleedKilledBeforeTick=0;
  private bleedKilledAfterTick=0;
  private bleedRemoved=0;
  private bleedInterrupted=0;
  private bleedCues:Readonly<Vec&{id:number;exposureId:number;targetId:number;born:number;hpDamage:number}>[]=[];
  get serratedTissueStats(){return Object.freeze({exposures:this.bleedSequence,ticks:this.bleedTickCount,hits:this.bleedHitCount});}
  /** Diagnostic accounting independent of render receipt drains. */
  get serratedTissueDiagnostics(){
    const terminal=this.defeated||!!this.runResult||this.lifecycle.settlementReady;
    return Object.freeze({damage:this.bleedDamage,kills:this.bleedKills,completed:this.bleedCompleted,killedBeforeTick:this.bleedKilledBeforeTick,killedAfterTick:this.bleedKilledAfterTick,removed:this.bleedRemoved,interrupted:this.bleedInterrupted+(terminal?this.bleedExposures.length:0),active:terminal?0:this.bleedExposures.length});
  }
  private retainBleed(s:BleedExposure):boolean{
    const e=this.enemies.find(a=>a.id===s.targetId);
    if(e&&this.activeEnemy(e))return true;
    if(e&&e.hp<=0){if(s.remaining===SERRATED_RULES.ticks)this.bleedKilledBeforeTick++;else this.bleedKilledAfterTick++;}
    else this.bleedRemoved++;
    return false;
  }
  get bleedExposureSnapshots(){
    if(this.defeated||this.runResult||this.lifecycle.settlementReady)return Object.freeze([]);
    return Object.freeze(this.bleedExposures.flatMap(s=>{const e=this.enemies.find(e=>e.id===s.targetId&&this.activeEnemy(e));return e?[Object.freeze({...s,x:e.x,y:e.y})]:[];}));
  }
  drainBleedCues(){const cues=this.bleedCues;this.bleedCues=[];return cues;}
  private applyBleed(e:Enemy):void{
    if(!this.progression.serratedTissueEnabled||!serratedDamage(this.progression.serratedTissue)||!this.activeEnemy(e)||this.defeated)return;
    this.bleedExposures=this.bleedExposures.filter(s=>this.retainBleed(s));
    if(this.bleedExposures.length>=SERRATED_RULES.cap||this.bleedExposures.some(s=>s.targetId===e.id))return;
    this.bleedExposures.push(newBleedExposure(++this.bleedSequence,e.id,this.elapsed,this.progression.serratedTissue));
  }
  private updateBleeds():void{
    if(!this.progression.serratedTissueEnabled||!serratedDamage(this.progression.serratedTissue)||this.defeated){this.bleedInterrupted+=this.bleedExposures.length;this.bleedExposures=[];return;}
    const next:BleedExposure[]=[];
    for(const s of this.bleedExposures){
      if(!this.retainBleed(s))continue;
      const e=this.enemies.find(e=>e.id===s.targetId)!;
      if(this.elapsed+1e-9<s.nextTick){next.push(s);continue;}
      const before=e.hp;this.hit(e,s.damage,e,'contact','serratedTissue');const hpDamage=before-Math.max(0,e.hp);
      const id=++this.bleedTickCount;if(hpDamage>0){this.bleedHitCount++;this.bleedDamage+=hpDamage;if(e.hp<=0)this.bleedKills++;}
      if(this.bleedCues.length>=128)this.bleedCues.shift();
      this.bleedCues.push(Object.freeze({id,exposureId:s.id,targetId:e.id,born:this.elapsed,x:e.x,y:e.y,hpDamage}));
      const remaining=advanceBleedExposure(s);if(!remaining||e.hp<=0)this.bleedCompleted++;else next.push(remaining);
    }
    this.bleedExposures=next;
  }
  private carapaceNextStrike=0;
  private carapaceSequence=0;
  private carapaceHits=0;
  private carapaceCues:CarapaceCue[]=[];
  get reactiveCarapaceStats(){return Object.freeze({strikes:this.carapaceSequence,hits:this.carapaceHits});}
  drainCarapaceCues():CarapaceCue[]{const cues=this.carapaceCues;this.carapaceCues=[];return cues;}
  private retaliateCarapace(attacker:Enemy|undefined,damageSource:DamageSource,incomingHpDamage:number,incomingImpactId:number|null):void{
    if(!this.progression.reactiveCarapaceEnabled||this.paused||this.defeated||this.runResult||this.lifecycle.settlementReady||incomingHpDamage<=0||!isCarapaceContact(damageSource)||!attacker||!this.enemies.includes(attacker)||!this.activeEnemy(attacker)||this.elapsed+1e-9<this.carapaceNextStrike)return;
    const rank=this.progression.reactiveCarapace,damage=carapaceDamage(rank);
    if(!damage)return;
    const at=this.elapsed,origin={...this.position},angle=Math.atan2(attacker.y-origin.y,attacker.x-origin.x),interval=CARAPACE_RULES.interval/this.progression.attackFactor;
    this.carapaceNextStrike=at+interval;
    const attackId=this.playerRelease('reactiveCarapace',interval,CARAPACE_RULES.visualWindow,angle),before=attacker.hp;
    const impactId=this.hit(attacker,damage,origin,'slap','reactiveCarapace')??null,hpDamage=before-Math.max(0,attacker.hp);
    if(hpDamage>0)this.carapaceHits++;
    if(this.carapaceCues.length>=128)this.carapaceCues.shift();
    this.carapaceCues.push(Object.freeze({id:++this.carapaceSequence,attackId,rank,born:at,...origin,angle,incomingImpactId,incomingHpDamage,target:Object.freeze({id:attacker.id,x:attacker.x,y:attacker.y,hpDamage,impactId})}));
  }
  private mortarNextLaunch=0;
  private mortarFlight:MortarFlight|null=null;
  private mortarSequence=0;
  private mortarLaunches=0;
  private mortarDetonations=0;
  private mortarHits=0;
  private mortarCues:MortarCue[]=[];
  get sporeMortarStats(){return Object.freeze({launches:this.mortarLaunches,detonations:this.mortarDetonations,hits:this.mortarHits});}
  get sporeMortarSnapshot(){
    const f=this.mortarFlight;
    return f&&!this.defeated&&!this.runResult&&!this.lifecycle.settlementReady?Object.freeze({...f,progress:Math.max(0,Math.min(1,(this.elapsed-f.born)/(f.impactAt-f.born)))}):null;
  }
  drainMortarCues():MortarCue[]{const cues=this.mortarCues;this.mortarCues=[];return cues;}
  private mortarCue(f:MortarFlight,phase:MortarCue['phase'],targets:MortarCue['targets']=Object.freeze([])):void{
    if(this.mortarCues.length>=128)this.mortarCues.shift();
    this.mortarCues.push(Object.freeze({id:++this.mortarSequence,projectileId:f.id,attackId:f.attackId,rank:f.rank,born:this.elapsed,impactAt:f.impactAt,origin:f.origin,x:f.x,y:f.y,angle:f.angle,radius:f.radius,phase,targets}));
  }
  private updateSporeMortar():void{
    if(!this.progression.sporeMortarEnabled||this.paused||this.defeated||this.runResult||this.lifecycle.settlementReady)return;
    const at=this.elapsed,f=this.mortarFlight;
    if(f){
      if(at+1e-9<f.impactAt)return;
      this.mortarFlight=null;
      const targets=mortarContacts(f,this.enemies,at).map(e=>{
        const before=e.hp,impactId=this.hit(e,f.damage,f,'bubble','sporeMortar')??null,hpDamage=before-Math.max(0,e.hp);
        if(hpDamage>0)this.mortarHits++;
        return Object.freeze({id:e.id,x:e.x,y:e.y,hpDamage,impactId});
      });
      this.mortarDetonations++;
      this.mortarCue(f,'detonate',Object.freeze(targets));
      return;
    }
    if(at+1e-9<this.mortarNextLaunch)return;
    const rank=this.progression.sporeMortar,target=selectMortarTarget(this.position,this.enemies,at,rank);
    if(!target)return;
    const angle=Math.atan2(target.y-this.position.y,target.x-this.position.x),interval=MORTAR_RULES.interval/this.progression.attackFactor;
    this.mortarNextLaunch=at+interval;
    const attackId=this.playerRelease('sporeMortar',interval,MORTAR_RULES.visualWindow,angle);
    this.mortarFlight=launchMortar(++this.mortarLaunches,attackId,rank,at,this.position,target);
    this.mortarCue(this.mortarFlight,'launch');
  }
  private spineNextLaunch=0;
  private spineFlight:SpineFlight|null=null;
  private spineSequence=0;
  private spineLaunches=0;
  private spineHits=0;
  private spineCues:SpineCue[]=[];
  get returningSpineStats(){return Object.freeze({launches:this.spineLaunches,hits:this.spineHits});}
  get returningSpineSnapshot(){
    const f=this.spineFlight;
    return f&&!this.defeated&&!this.runResult&&!this.lifecycle.settlementReady?Object.freeze({id:f.id,attackId:f.attackId,rank:f.rank,born:f.born,x:f.x,y:f.y,angle:f.angle,phase:f.phase,hitCount:f.hitIds.size}):null;
  }
  drainSpineCues():SpineCue[]{const cues=this.spineCues;this.spineCues=[];return cues;}
  private spineCue(f:SpineFlight,phase:SpineCue['phase'],target?:SpineCue['target']):void{
    if(this.spineCues.length>=128)this.spineCues.shift();
    this.spineCues.push(Object.freeze({id:++this.spineSequence,projectileId:f.id,attackId:f.attackId,rank:f.rank,born:this.elapsed,x:f.x,y:f.y,angle:f.angle,leg:f.phase,phase,...(target?{target}:{})}));
  }
  private updateReturningSpine(dt:number):void{
    if(!this.progression.returningSpineEnabled||this.paused||this.defeated||this.runResult||this.lifecycle.settlementReady)return;
    const f=this.spineFlight,at=this.elapsed;
    if(f){
      if(at-f.born+1e-9>=SPINE_RULES.maxLife){this.spineCue(f,'expire');this.spineFlight=null;return;}
      const from={x:f.x,y:f.y},to=spineSegment(f,this.position,dt,this.battleBounds);
      if(f.phase==='returning'&&to.length>0)f.angle=Math.atan2(to.y-f.y,to.x-f.x);
      for(const e of spineContacts(from,to,this.enemies,at,f.hitIds)){
        f.hitIds.add(e.id); // Shield-only contact also consumes this target, never retry on return.
        const before=e.hp,impactId=this.hit(e,f.damage,from,'spit','returningSpine')??null,hpDamage=before-Math.max(0,e.hp);
        if(hpDamage>0)this.spineHits++;
        this.spineCue(f,'hit',Object.freeze({id:e.id,x:e.x,y:e.y,hpDamage,impactId}));
      }
      f.x=to.x;f.y=to.y;
      if(f.phase==='outbound'){
        f.remaining=Math.max(0,f.remaining-to.length);
        if(to.arrived){f.phase='returning';this.spineCue(f,'turn');}
      }else if(to.arrived){this.spineCue(f,'catch');this.spineFlight=null;}
      return;
    }
    if(at+1e-9<this.spineNextLaunch)return;
    const rank=this.progression.returningSpine,target=selectSpineTarget(this.position,this.enemies,at,rank);
    if(!target)return;
    const angle=Math.atan2(target.y-this.position.y,target.x-this.position.x),interval=SPINE_RULES.interval/this.progression.attackFactor;
    this.spineNextLaunch=at+interval;
    const attackId=this.playerRelease('returningSpine',interval,SPINE_RULES.visualWindow,angle);
    this.spineFlight=launchSpine(++this.spineLaunches,attackId,rank,at,this.position,angle,this.battleBounds);
    // Isolated hit-count experiment: rank-one Spine can defeat a standard 20 HP
    // ordinary enemy on one accepted hit. Never change the active flight later.
    if(rank===1&&this.ecosystem.bridgeSpineOpeningDamage===true&&this.battlefield==='bridge'&&this.bridgeSize==='compact'&&this.cosmeticOnlyGold&&this.ecosystem.bridgeOpeningPacing===true&&this.ecosystem.starterWeapon==='returningSpine'&&this.difficulty==='standard')this.spineFlight.damage=20;
    this.spineCue(this.spineFlight,'launch');
  }
  private pistonNextStrike=0;
  private pistonSequence=0;
  private pistonHits=0;
  private pistonCues:PistonStrikeCue[]=[];
  get pistonFistStats(){return Object.freeze({strikes:this.pistonSequence,hits:this.pistonHits});}
  drainPistonCues():PistonStrikeCue[]{const cues=this.pistonCues;this.pistonCues=[];return cues;}
  /** Single-consumer presentation transfer for the four expanded weapons.
   * Call once per host update, after simulation stepping; fan out this same
   * packet to motion, art and VFX. Do not also call the four individual drains.
   * The host owns a fresh runId, heading and visual preference gates. Neither
   * this method nor its consumers grant damage, XP or animation time.
   */
  drainArsenalPresentation(){
    const p=this.progression;
    return Object.freeze({
      time:this.elapsed,paused:this.paused,
      terminal:this.defeated||!!this.runResult||this.lifecycle.settlementReady,
      progression:Object.freeze({pistonFist:p.pistonFist,returningSpine:p.returningSpine,sporeMortar:p.sporeMortar,reactiveCarapace:p.reactiveCarapace}),
      attacks:this.playerAttackSnapshots,
      spine:this.returningSpineSnapshot,mortar:this.sporeMortarSnapshot,
      pistonReceipts:Object.freeze(this.drainPistonCues()),
      spineReceipts:Object.freeze(this.drainSpineCues()),
      mortarReceipts:Object.freeze(this.drainMortarCues()),
      carapaceReceipts:Object.freeze(this.drainCarapaceCues())
    });
  }
  private updatePistonFist():void{
    if(!this.progression.pistonFistEnabled||this.paused||this.defeated||this.runResult||this.lifecycle.settlementReady||this.elapsed+1e-9<this.pistonNextStrike)return;
    const rank=this.progression.pistonFist,e=selectPistonTarget(this.position,this.enemies,this.elapsed,rank);
    if(!e)return;
    const origin={...this.position},at=this.elapsed,stats=pistonStats(rank),angle=Math.atan2(e.y-origin.y,e.x-origin.x);
    const interval=PISTON_RULES.interval/this.progression.attackFactor;
    this.pistonNextStrike=at+interval;
    const attackId=this.playerRelease('pistonFist',interval,PISTON_RULES.visualWindow,angle);
    const before=e.hp,impactId=this.hit(e,stats.damage,origin,'slap','pistonFist')??null,hpDamage=before-Math.max(0,e.hp);
    if(hpDamage>0)this.pistonHits++;
    if(this.pistonCues.length>=128)this.pistonCues.shift();
    this.pistonCues.push(Object.freeze({id:++this.pistonSequence,attackId,rank,born:at,...origin,angle,range:stats.range,target:Object.freeze({id:e.id,x:e.x,y:e.y,hpDamage,impactId})}));
  }
  private hornNextCast=0;
  private hornCastCount=0;
  private hornHitCount=0;
  private hornCues:HornDischargeCue[]=[];
  get bioelectricHornStats(){return Object.freeze({casts:this.hornCastCount,hits:this.hornHitCount});}
  drainHornCues(){const cues=this.hornCues;this.hornCues=[];return cues;}
  private updateBioelectricHorn():void{
    if(!this.progression.bioelectricHornEnabled||this.defeated||this.elapsed+1e-9<this.hornNextCast)return;
    const cast=selectHornDischarge(this.position,this.enemies,this.elapsed,this.progression.bioelectricHorn);
    if(!cast?.targets.length)return;
    const origin={...this.position},at=this.elapsed,interval=HORN_RULES.interval/this.progression.attackFactor;
    this.hornNextCast=at+interval;
    const attackId=this.playerRelease('bioelectricHorn',interval,.24,cast.angle);
    const targets=cast.targets.map(e=>{const before=e.hp,impactId=this.hit(e,cast.damage,origin,'electric','bioelectricHorn')??null;const hpDamage=before-Math.max(0,e.hp);if(hpDamage>0)this.hornHitCount++;return Object.freeze({id:e.id,x:e.x,y:e.y,hpDamage,impactId});});
    if(this.hornCues.length>=128)this.hornCues.shift();
    this.hornCues.push(Object.freeze({id:++this.hornCastCount,attackId,rank:this.progression.bioelectricHorn,born:at,...origin,angle:cast.angle,length:cast.length,halfWidth:cast.halfWidth,targets:Object.freeze(targets)}));
  }
  private updateToxicGlands():void{
    const stats=toxicStats(this.progression.toxicGlands);
    if(!this.progression.toxicGlandsEnabled||!stats.damage||this.defeated){this.toxicExposures=[];return;}
    const at=this.elapsed,r=TOXIC_GLAND_RULES,next:PoisonExposure[]=[];
    for(const s of this.toxicExposures){
      const e=this.enemies.find(e=>e.id===s.targetId&&this.activeEnemy(e));if(!e)continue;
      if(at+1e-9<s.nextTick){next.push(s);continue;}
      const before=e.hp;this.hit(e,s.damage,e,'bubble','toxicGlands');this.toxicTickCount++;
      if(e.hp<before)this.toxicHitCount++;
      const remaining=advancePoisonExposure(s);if(remaining&&this.activeEnemy(e))next.push(remaining);
    }
    this.toxicExposures=next;
    if(at+1e-9<this.toxicNextPulse)return;
    const targets=toxicTargets(this.position,this.enemies,at,stats.radius,new Set(next.map(s=>s.targetId)),r.cap-next.length);
    if(!targets.length)return;
    for(const e of targets)next.push(newPoisonExposure(++this.toxicSequence,e.id,at,stats.damage));
    const interval=r.interval/this.progression.attackFactor;this.toxicNextPulse=at+interval;
    this.playerRelease('toxicGlands',interval,.35);
    if(this.toxicCues.length>=128)this.toxicCues.shift();
    this.toxicCues.push(Object.freeze({id:++this.toxicPulseCount,born:at,...this.position,radius:stats.radius,targetIds:Object.freeze(targets.map(e=>e.id))}));
  }
  private updateParasiteSeeds():void {
    const damage=parasiteDamage(this.progression.parasiteSeeds);
    if(!this.progression.parasiteSeedsEnabled||!damage||this.defeated){this.parasiteInfections=[];return;}
    const at=this.elapsed,r=PARASITE_RULES;
    this.parasiteInfections=this.parasiteInfections.filter(i=>this.enemies.some(e=>e.id===i.targetId&&this.activeEnemy(e)));
    const due=this.parasiteInfections.filter(i=>at+1e-9>=i.detonatesAt);
    for(const i of due){
      this.parasiteInfections=this.parasiteInfections.filter(s=>s.id!==i.id);
      const e=this.enemies.find(e=>e.id===i.targetId&&this.activeEnemy(e));if(!e)continue;
      const before=e.hp;this.hit(e,i.damage,e,'bubble','parasiteSeeds');const hpDamage=before-Math.max(0,e.hp);
      this.parasiteDetonationCount++;if(hpDamage>0)this.parasiteHitCount++;
      if(this.parasiteCues.length>=128)this.parasiteCues.shift();
      this.parasiteCues.push(Object.freeze({id:i.id,targetId:i.targetId,born:at,x:e.x,y:e.y,generation:i.generation,hpDamage}));
      if(i.generation!==0||hpDamage<=0||this.parasiteInfections.length>=r.cap)continue;
      const next=selectParasiteTarget(e,this.enemies,at,new Set(this.parasiteInfections.map(s=>s.targetId)),r.spreadRadius,e.id);
      if(next){this.parasiteInfections.push(newParasiteInfection(++this.parasiteSequence,next.id,at,i.damage*r.spreadFactor,1));this.parasiteSpreadCount++;}
    }
    if(at+1e-9<this.parasiteNextCast||this.parasiteInfections.length>=r.cap)return;
    const target=selectParasiteTarget(this.position,this.enemies,at,new Set(this.parasiteInfections.map(s=>s.targetId)),r.range);
    if(!target)return;
    this.parasiteInfections.push(newParasiteInfection(++this.parasiteSequence,target.id,at,damage,0));this.parasitePrimaryCount++;
    const interval=r.interval/this.progression.attackFactor;this.parasiteNextCast=at+interval;
    this.playerRelease('parasiteSeeds',interval,.3,Math.atan2(target.y-this.position.y,target.x-this.position.x));
  }
  private updateAcidTrail():void {
    if(!this.progression.acidTrailEnabled||!acidTrailStats(this.progression.acidTrail).damage||this.defeated){if(this.acidPools.length)this.acidPools=[];return;}
    const r=ACID_TRAIL_RULES,at=this.elapsed;
    this.acidPools=activeAcidPools(this.acidPools,at);
    if(at+1e-9>=this.acidTrailNextDeposit){
      this.acidPools=depositAcidPool(this.acidPools,++this.acidPoolSequence,this.position,at,this.progression.acidTrail);
      const interval=r.depositInterval/this.progression.attackFactor;
      this.acidTrailNextDeposit=at+interval;this.playerRelease('acidTrail',interval,.3);
    }
    if(at+1e-9<this.acidTrailNextTick)return;
    this.acidTrailNextTick=at+r.tickInterval;
    const seen=new Set<number>();
    for(const e of this.enemies){
      if(!this.activeEnemy(e)||seen.has(e.id))continue;
      const pool=acidPoolAt(this.acidPools,e,at);if(!pool)continue;
      seen.add(e.id);const before=e.hp;this.hit(e,pool.damage,pool,'bubble','acidTrail');
      if(e.hp<before)this.acidTrailHitCount++;
    }
  }
  private updateEvolutionAttacks():void {
    const fracture=fractureReady(this.ecosystem.mutationSynergies===true,this.progression.tendril,this.progression.bone);
    for(const id of ['tendril','bone'] as const){
      const rank=this.progression[id],branch=this.progression.specializationFor(id),damage=evolutionDamage(id,rank,branch);
      if(!damage||(id==='tendril'?this.tendrilTimer:this.boneTimer)>0)continue;
      const footprint=evolutionFootprint(id,rank,branch,this.progression.capstonesEnabled);
      let attack=selectEvolutionAttack(id,this.position,this.enemies,this.elapsed,branch,rank,this.progression.capstonesEnabled);
      if(!attack&&this.projectileCounterplayEnabled){const {radius,halfAngle}=footprint,shot=selectIntercept(this.position,this.hostileShots,radius,halfAngle);if(shot)attack={radius,halfAngle,angle:id==='bone'?0:Math.atan2(shot.y-this.position.y,shot.x-this.position.x),targets:[]};}
      if(!attack)continue;
      if(id==='tendril')this.tendrilTimer=EVOLUTION_CATALOG.tendril.interval;else this.boneTimer=EVOLUTION_CATALOG.bone.interval;
      const targets=attack.targets.map(e=>{
        const before=e.hp,base=evolutionTargetDamage(damage,footprint,Math.hypot(e.x-this.position.x,e.y-this.position.y));
        const burst=fracture&&id==='bone'&&base>0&&fractureActive(e.fractureUntil,this.elapsed);
        if(burst)delete e.fractureUntil;
        this.hit(e,base*(burst?FRACTURE_RULES.damageFactor:1),this.position,id==='tendril'?'slap':'bubble',id);
        const hpDamage=before-Math.max(0,e.hp);
        if(fracture&&id==='tendril'&&e.hp>0&&hpDamage>0)e.fractureUntil=this.elapsed+FRACTURE_RULES.duration;
        return Object.freeze({id:e.id,x:e.x,y:e.y,hpDamage,...(burst?{synergy:'fracture-burst' as const}:{})});
      });
      this.playerRelease(id,EVOLUTION_CATALOG[id].interval,id==='tendril'?.28:.38,attack.angle);
      const intercepted=this.interceptProjectile(id,attack.radius,attack.halfAngle,attack.angle);
      this.evolutionCue({...this.position,weapon:id,phase:'release',angle:attack.angle,radius:attack.radius,halfAngle:attack.halfAngle,...(footprint.capstone?{capstone:footprint.capstone,...(footprint.capstone==='spike-ring'?{innerRadius:footprint.innerRadius}:{})}:{}),...(intercepted?{intercepted}:{}),...(branch?{specialization:branch}:{}),targets:Object.freeze(targets)});
    }
  }
  private fusionCues:FusionCombatCue[]=[];
  private fusionCueSequence=0;
  drainFusionCues():FusionCombatCue[]{const cues=this.fusionCues;this.fusionCues=[];return cues;}
  private cue(c:Omit<FusionCombatCue,'id'|'born'>):void{if(this.fusionCues.length>=128)this.fusionCues.shift();this.fusionCues.push(Object.freeze({...c,id:++this.fusionCueSequence,born:this.elapsed}));}
  private kineticChargeValue=0;
  private shieldState={value:0,delay:0};
  private fortressTimer=0;
  private updateFortressPulse():void {
    if(this.fortressTimer>0||this.defeated)return;
    const pulse=fortressPulse(this.progression.fortress);
    if(!pulse.damage)return;
    const targets=this.enemies.filter(e=>this.activeEnemy(e)&&Math.hypot(e.x-this.position.x,e.y-this.position.y)<=pulse.radius);
    const intercepted=bastionPulseReady(this.progression.fortress,this.shield,this.progression.fusionCapstonesEnabled)?this.consumeIntercept(pulse.radius,Math.PI,0):undefined;
    if(!targets.length&&!intercepted)return;
    if(intercepted)this.bastionInterceptedCount++;
    this.fortressTimer=pulse.interval;
    this.playerRelease('fortress',pulse.interval,.28);
    this.cue({...this.position,weapon:'fortress',phase:'pulse',radius:pulse.radius,...(intercepted?{capstone:'bastion-pulse' as const,intercepted}:{})});
    for(const e of targets)this.hit(e,pulse.damage,this.position,'bubble','fortress');
  }
  get kineticCharge():number{return this.kineticChargeValue;}
  get maxShield():number{return shieldCapacity(this.progression.fortress);}
  get shield():number{return this.shieldState.value;}
  hp = 100;
  readonly progression:Progression;
  private readonly wallet:GoldWallet;
  private readonly goldLoot=new GoldLoot();
  private readonly experimentalEncounters:boolean;
  private readonly ecosystem:EcosystemOptions;
  private pauseForMutation=true;
  get pauseOnLevelUp():boolean{return this.pauseForMutation;}
  /** Only the upgrade pause reason may change here; never release host/manual/terminal pauses. */
  setPauseOnLevelUp(enabled:boolean):void {
    if(this.runResult||this.lifecycle.settlementReady||typeof enabled!=='boolean'||enabled===this.pauseForMutation)return;
    this.pauseForMutation=enabled;this.setPause('upgrade',enabled&&!!this.progression.offer);
  }
  get cosmeticOnlyGold():boolean{return this.progression.cosmeticOnlyGold;}
  private pendingSplits:Vec[]=[];
  private zones:ControlZone[]=[];
  get controlZones():readonly ControlZone[]{return Object.freeze([...this.zones]);}
  private activeEnemy(e:Enemy):boolean{return e.hp>0&&(e.emergesAt??0)<=this.elapsed;}
  constructor(fusionEnabled=true,wallet=new GoldWallet(),experimentalFusion=false,experimentalEncounters=false,ecosystem: EcosystemOptions={},g08Fusion=false,evolutionEnabled=false,specializationEnabled=false){super(ecosystem.battlefield,ecosystem.bridgeSize);this.difficulty=ecosystem.difficulty===undefined?'standard':ecosystem.difficulty;this.difficultyProfile=difficultyRules(this.difficulty);this.seed=resolveRunRules({seed:ecosystem.seed===undefined?0:ecosystem.seed}).seed;this.extendedXpAttraction=(fusionEnabled&&experimentalFusion&&g08Fusion)||evolutionEnabled;this.projectileCounterplayEnabled=(fusionEnabled&&experimentalFusion&&g08Fusion)||evolutionEnabled;this.ecosystem=Object.freeze({...ecosystem});this.pauseForMutation=ecosystem.pauseOnLevelUp!==false;this.progression=new Progression(fusionEnabled,experimentalFusion,g08Fusion,evolutionEnabled,specializationEnabled,ecosystem.evolutionCapstones===true,ecosystem.fusionCapstones===true,ecosystem.acidTrail===true,ecosystem.parasiteSeeds===true,ecosystem.chitinBlades===true,ecosystem.toxicGlands===true,ecosystem.bioelectricHorn===true,ecosystem.serratedTissue===true,ecosystem.adaptiveMembrane===true,ecosystem.cosmeticOnlyGold===true,ecosystem.pistonFist===true,ecosystem.starterWeapon===undefined?'spit':ecosystem.starterWeapon,ecosystem.returningSpine===true,ecosystem.bubbleBalance===true,ecosystem.sporeMortar===true,ecosystem.reactiveCarapace===true,ecosystem.selectableStartersOnly===true);this.wallet=wallet;this.experimentalEncounters=experimentalEncounters;}
  get gold():number{return this.wallet.balance;}
  get goldDrops():readonly GoldDrop[]{return this.goldLoot.drops;}
  /** Immutable run-local difficulty; omitted options retain the legacy standard. */
  readonly difficulty:DifficultyId;
  readonly seed:number;
  private readonly difficultyProfile:ReturnType<typeof difficultyRules>;
  /** Spawn-time multipliers only. Existing actors never have their HP rewritten. */
  get encounterPressure(){return difficultyPressureAt(this.difficulty,this.elapsed);}
  private get bossMaxHp():number{return BOSS_RULES.hp*this.difficultyProfile.bossHp;}
  private bossBaselineHp(hp:number):number{return hp/this.difficultyProfile.bossHp;}
  private readonly lifecycle=new RunLifecycle();
  private terminalReport:RunReport|null=null;
  private readonly contributions=new CombatContributions();
  private readonly shotSources=new WeakMap<Shot,ContributionId>();
  /** Run-local diagnostics; not a persistent archive field or a reward input. */
  get combatContributions(){return this.contributions.snapshot();}
  private readonly reportDamage:Partial<Record<ImpactKind,number>>={};
  private readonly reportKills:Record<GoldEnemy,number>={normal:0,special:0,elite:0,boss:0};
  private readonly reportSpecies:Partial<Record<SpeciesId,number>>={};
  private reportSpeciesComplete=true;
  private reportBossStarts=0;
  /** Classic rules with explicit optional seeded anchors; cosmetic biome is not a gameplay stage. */
  get runRules():RunRules {
    return resolveRunRules({challenge:'classic',seed:this.seed,stage:'laboratory',
      synergies:this.ecosystem.synergies===true,exploders:this.ecosystem.exploders===true,
      splitters:this.ecosystem.splitters===true,tactics:this.ecosystem.tactics===true,bossLanes:false});
  }
  private recordReportKill(e:Enemy):void {
    // Reward tier for ordinary actors; unrewarded splitter children are special actors.
    const tier:GoldEnemy=e.boss?'boss':e.elite?'elite':e.charger||e.shooter||e.exploder||e.tactical||e.splitter?'special':'normal';
    this.reportKills[tier]++;
    // Legacy experimental variants do not have species registry IDs. Never mislabel
    // them as another species or provide an incomplete discovery receipt.
    if(e.variant){this.reportSpeciesComplete=false;return;}
    const species=speciesOf(e,'laboratory');
    this.reportSpecies[species]=(this.reportSpecies[species]??0)+1;
  }
  private runGoldCollected=0;
  private runGoldSpent=0;
  private adaptation:Adaptation|null=null;
  private adaptivePrevented=0;
  private adaptiveHits=0;
  private adaptiveCues:Readonly<Vec&{id:number;born:number;source:DamageSource;prevented:number}>[]=[];
  get adaptiveMembraneStats(){return Object.freeze({hits:this.adaptiveHits,prevented:this.adaptivePrevented});}
  get adaptiveMembraneSnapshot(){
    const s=this.adaptation;
    return this.progression.adaptiveMembraneEnabled&&this.progression.adaptiveMembrane>0&&s&&!this.defeated&&!this.runResult&&!this.lifecycle.settlementReady&&this.elapsed>=s.at&&this.elapsed-s.at<=ADAPTIVE_RULES.window?Object.freeze({...s,expiresAt:s.at+ADAPTIVE_RULES.window}):null;
  }
  drainAdaptiveCues(){const cues=this.adaptiveCues;this.adaptiveCues=[];return cues;}
  private readonly incomingDamage=new IncomingDamageLedger();
  get damageReport(){return this.incomingDamage.snapshot();}
  private runXpCollected=0;
  private runXpEarned=0;
  private xpMergedValue=0;
  private xpMergeCount=0;
  readonly extendedXpAttraction:boolean;
  get xpCollectionRadius():number{return xpMagnetRadius(this.extendedXpAttraction);}
  get xpEconomy(){const radius=this.xpCollectionRadius;let pending=0,outsideRange=0;for(const p of this.pickups){pending+=p.value;if(Math.hypot(p.x-this.position.x,p.y-this.position.y)>radius)outsideRange+=p.value;}return Object.freeze({earned:this.runXpEarned,collected:this.runXpCollected,pending,outsideRange,mergedValue:this.xpMergedValue,mergeCount:this.xpMergeCount,dropCount:this.pickups.length});}
  get runPhase():RunPhase{return this.lifecycle.phase(this.bossCleared);}
  get settlementOutcome(){return this.lifecycle.settlementOutcome;}
  /** Requires a host that supports settleRun() and retry before enabling. */
  get settlesDefeatGold():boolean{return this.cosmeticOnlyGold&&this.ecosystem.settleDefeatGold===true;}
  private settlementBusy=false;
  get runResult():RunResult|null{return this.lifecycle.result;}
  get runReport():RunReport|null{return this.terminalReport;}
  get runStats():RunStats{return this.runResult??this.captureRunStats();}
  private captureRunStats():RunStats {
    return Object.freeze({elapsed:this.elapsed,kills:this.kills,level:this.progression.level,xpCollected:this.runXpCollected,goldCollected:this.runGoldCollected,goldSpent:this.runGoldSpent,autoGoldSpent:this.automaticGoldSpent,goldPending:this.goldLoot.pendingValue,xpPending:this.pickups.reduce((sum,p)=>sum+p.value,0),walletBalance:this.gold,bossCleared:this.bossCleared});
  }
  private settlementGate():SettlementGate {
    return {bossCleared:this.bossCleared,liveEnemies:this.enemies.filter(e=>e.hp>0).length,hostileShots:this.hostileShots.filter(s=>s.life>0).length,pendingOffer:!!this.progression.offer,defeated:this.defeated};
  }
  private prepareSettlement():void {
    if(this.shopOpen||this.machineOpen||this.lifecycle.settlementReady)return;
    if(this.lifecycle.prepare(this.settlementGate()))this.setPause('settlement',true);
  }
  private finishRun(outcome:RunOutcome):boolean {
    if(!this.lifecycle.finish(outcome,this.captureRunStats()))return false;
    const result=this.lifecycle.result!;
    this.terminalReport=makeRunReport(result,this.difficulty,this.advancedBossEnabled,this.progression,
      this.hp,this.reportDamage,this.reportKills,this.reportBossStarts,this.runRules,
      this.reportSpeciesComplete&&validSpeciesKills(this.reportSpecies,result.kills)?this.reportSpecies:undefined);
    this.shopSession=null;
    if(this.machinePhase==='open')this.machinePhase='consumed';
    this.setPause('run-ended',true);return true;
  }
  private finishDefeat():void {
    if(this.runResult||this.lifecycle.settlementReady)return;
    if(this.settlesDefeatGold&&this.goldLoot.pendingValue>0){
      if(this.lifecycle.prepareDefeat(this.defeated))this.setPause('settlement',true);
      return;
    }
    this.finishRun('defeat');
  }
  /** Explicit terminal settlement; retry retains all pending loot on failure.
   * The outcome is latched before the wallet callback; no restart or reentry. */
  settleRun():boolean {
    const outcome=this.lifecycle.settlementOutcome;
    if(this.settlementBusy||!outcome||
       (outcome==='victory'&&!canSettleVictory(this.settlementGate()))||
       (outcome==='defeat'&&(!this.settlesDefeatGold||!this.defeated)))return false;
    this.settlementBusy=true;
    try{
      const gained=this.goldLoot.claimAll(this.wallet);
      if(gained===null)return false;
      this.runGoldCollected+=gained;return this.finishRun(outcome);
    }finally{this.settlementBusy=false;}
  }
  /** Legacy victory-only host contract remains unchanged. */
  settleVictory():boolean {
    return this.lifecycle.settlementOutcome==='victory'&&this.settleRun();
  }
  abandonRun():boolean {
    if(this.runResult||this.settlementBusy||this.lifecycle.settlementOutcome==='defeat')return false;
    if(this.defeated){this.finishDefeat();return false;}
    return this.finishRun('abandoned');
  }
  override advance(delta:number,input:Vec):void {
    if(this.runResult||this.lifecycle.settlementReady)return;
    if(this.defeated){this.finishDefeat();return;}
    super.advance(delta,input);
  }
  private shopSession:readonly ShopQuote[]|null=null;
  get shopOpen():boolean{return this.shopSession!==null;}
  get canOpenShop():boolean{return !this.cosmeticOnlyGold&&!this.runResult&&!this.lifecycle.settlementReady&&!this.shopOpen&&!this.paused&&!this.defeated&&!this.machineOpen&&!this.progression.offer;}
  get shopOffers():readonly ShopQuote[]{return this.shopSession??Object.freeze([]);}
  openShop():boolean {
    if(!this.canOpenShop)return false;
    this.shopSession=this.progression.shopQuotes();
    this.setPause('shop',true);return true;
  }
  closeShop():boolean {
    if(!this.shopOpen)return false;
    this.shopSession=null;this.setPause('shop',false);return true;
  }
  buyShopUpgrade(quote:ShopQuote,confirmed=false,specialization?:SpecializationId):boolean {
    // Session-owned quote identity rejects stale/repeated requests and quotes from other runs.
    if(this.cosmeticOnlyGold||this.runResult||this.lifecycle.settlementReady||!this.shopSession||this.defeated||this.machineOpen||this.progression.offer||!this.shopSession.includes(quote))return false;
    const oldMax=this.progression.maxHp;
    if(!this.progression.purchaseGold(this.wallet,quote,confirmed,specialization))return false;
    this.runGoldSpent+=quote.cost;
    if(quote.id==='fusion')this.resetFusionTimers(quote.fusion?.result.id);
    if(this.progression.maxHp!==oldMax)this.hp=preserveHealthFraction(this.hp,oldMax,this.progression.maxHp);
    this.shopSession=this.progression.shopQuotes();return true;
  }
  private automaticGoldSpent=0;
  private nextAutomaticGoldAt=AUTO_GOLD_INTERVAL;
  get autoGoldSpent():number{return this.automaticGoldSpent;}
  /** Host calls at most once per frame. No direct wallet or mutation writes. */
  autoUpgrade(policy:AutoUpgradePolicy):AutoUpgradeResult {
    if(!validPolicy(policy)||(!policy.xp&&!policy.gold))return {kind:'idle'};
    if(this.runResult||this.lifecycle.settlementReady||this.defeated||this.shopOpen||this.machineOpen)return {kind:'blocked'};
    const offer=this.progression.offer;
    if(offer&&(!policy.xp||!(this.pauseForMutation?this.pausedOnlyFor('upgrade'):!this.paused)))return {kind:'blocked'};
    if(offer?.choices.some(q=>q.id==='fusion'))return {kind:'manual-fusion'};
    if(offer?.choices.every(q=>!!q.specializationOptions))return {kind:'manual-specialization'};
    if(!offer&&(this.cosmeticOnlyGold||!policy.gold||!this.canOpenShop||this.elapsed<this.nextAutomaticGoldAt))return {kind:'idle'};
    const context:UpgradeContext={progression:this.progression,hp:this.hp,nearbyEnemies:this.enemies.filter(e=>e.hp>0&&(e.emergesAt??0)<=this.elapsed&&Math.hypot(e.x-this.position.x,e.y-this.position.y)<=120).length};
    if(offer){
      const id=chooseAutoXp(offer,context,policy);
      return id&&this.choose(offer.id,id)?{kind:'xp',id}:{kind:'blocked'};
    }
    this.nextAutomaticGoldAt=this.elapsed+AUTO_GOLD_INTERVAL;
    if(!chooseAutoGold(this.progression.shopQuotes(),context,policy,this.gold,this.automaticGoldSpent))return {kind:'idle'};
    if(!this.openShop())return {kind:'blocked'};
    try{
      const quote=chooseAutoGold(this.shopOffers,context,policy,this.gold,this.automaticGoldSpent);
      if(!quote)return {kind:'idle'};
      if(!this.buyShopUpgrade(quote))return {kind:'purchase-failed',id:quote.id,cost:quote.cost};
      this.automaticGoldSpent+=quote.cost;
      return {kind:'gold',id:quote.id,cost:quote.cost};
    }finally{this.closeShop();}
  }
  pickups: Pickup[] = [];
  private machinePhase:'waiting'|'available'|'open'|'consumed'='waiting';
  private machineSite:Readonly<Vec>|null=null;
  get machinePosition():Readonly<Vec>|null {return this.machinePhase==='consumed'?null:this.machineSite;}
  get machineOpen():boolean {return this.machinePhase==='open';}
  get machineDistance():number {return this.machineSite?Math.hypot(this.machineSite.x-this.position.x,this.machineSite.y-this.position.y):Infinity;}
  get canOpenMachine():boolean {return !this.runResult&&!this.lifecycle.settlementReady&&this.machinePhase==='available'&&!this.progression.offer&&!this.paused&&!this.defeated&&this.machineDistance<=MACHINE_RULES.interactRange&&this.progression.activeSlots>0;}
  openMachine():boolean {
    if(!this.canOpenMachine)return false;
    this.machinePhase='open';this.setPause('machine',true);return true;
  }
  chooseUnstable(id:UnstableId|'decline'):boolean {
    if(this.runResult||this.lifecycle.settlementReady||!this.machineOpen||this.defeated)return false;
    const oldMax=this.progression.maxHp;
    if(id!=='decline'){
      if(!isUnstableId(id)||!this.progression.applyUnstable(id))return false;
      this.hp=preserveHealthFraction(this.hp,oldMax,this.progression.maxHp);
    }
    this.machinePhase='consumed';this.setPause('machine',false);return true;
  }
  private updateMachine():void {
    if(this.machinePhase!=='waiting'||this.elapsed+1e-8<MACHINE_RULES.appearAt)return;
    // Choose an unoccupied, reachable floor landmark; retry later if none is clear.
    for(const p of this.battlefield==='bridge'?bridgeMachineSites(this.bridgeSize):[{x:1000,y:760},{x:200,y:440},{x:1000,y:440},{x:200,y:760}]){
      if(Math.hypot(p.x-this.position.x,p.y-this.position.y)<MACHINE_RULES.playerClearance)continue;
      if(this.enemies.some(e=>e.hp>0&&Math.hypot(p.x-e.x,p.y-e.y)<MACHINE_RULES.enemyClearance))continue;
      this.machineSite=Object.freeze(p);this.machinePhase='available';return;
    }
  }
  protected override get movementSpeed():number {return SPEED*this.progression.moveFactor*controlSpeedFactor(this.zones,this.position,this.elapsed);}
  choose(offerId:number,choice:UpgradeId,confirmed=false,recipe?:FusionPreview['recipe'],specialization?:SpecializationId):boolean {
    if(this.runResult||this.lifecycle.settlementReady||this.defeated||this.shopOpen||this.machineOpen)return false;
    const oldMax=this.progression.maxHp;
    const before=snapshotMutationRanks(this.progression);
    if(!this.progression.accept(offerId,choice,confirmed,recipe,specialization))return false;
    if(choice==='fusion')this.resetFusionTimers(this.progression.fusionHistory.at(-1)?.result.id);
    if(this.progression.maxHp!==oldMax)this.hp=preserveHealthFraction(this.hp,oldMax,this.progression.maxHp);
    if(choice==='recover')this.hp=Math.min(this.progression.maxHp,this.hp+15);
    else this.mutationJournal.record(this.elapsed,offerId,this.progression.level,choice,before,snapshotMutationRanks(this.progression),choice==='fusion'?this.progression.fusionHistory.at(-1)?.recipe:undefined,specialization);
    if(this.pauseForMutation)this.setPause('upgrade',!!this.progression.offer);this.prepareSettlement();return true;
  }
  private resetFusionTimers(result:FusionResult|undefined):void {
    if(result==='kinetic'){this.slapTimer=0;this.kineticChargeValue=0;}
    if(result==='fortress'){this.shieldState={value:0,delay:0};this.fortressTimer=0;}
    if(result==='neural'){this.fireTimer=0;this.lastSpitAt=-Infinity;}
    if(result==='shock'||result==='acid')this.bubbleTimer=0;
    if(result==='acid')this.lastSpitAt=-Infinity;
    if(result==='handshake')this.slapTimer=0;
    if(result==='slobber'){this.slapTimer=0;this.lastSpitAt=-Infinity;}
  }
  // Bounded presentation journal: independent of entity IDs, damage and RNG.
  private impactEvents: ImpactEvent[] = [];
  private impactSequence = 0;
  private readonly impactHistory:ImpactEvent[]=[];
  /** Non-destructive copy; the existing host drain remains independent. */
  impactReceiptWindow(afterId=0):CombatReceiptWindow<ImpactEvent>{
    return readCombatReceiptWindow(this.impactHistory,this.impactSequence,afterId);
  }
  drainImpacts(): ImpactEvent[] {const out=this.impactEvents;this.impactEvents=[];return out;}
  private recordImpact(target:number,p:Vec,source:Vec,amount:number,dead:boolean,kind:ImpactKind='contact',creature:ImpactEvent['creature']='enemy'):number|undefined {
    if(!(amount>0)||!Number.isFinite(amount))return;
    const dx=p.x-source.x,dy=p.y-source.y,n=Math.hypot(dx,dy);
    if(this.impactEvents.length>=COMBAT_RECEIPT_LIMIT)this.impactEvents.shift();
    const id=++this.impactSequence;
    const event:ImpactEvent={id,born:this.elapsed,target,x:p.x,y:p.y,amount,dx:n>1e-8?dx/n:0,dy:n>1e-8?dy/n:0,dead,kind,creature};
    this.impactEvents.push(event);
    if(this.impactHistory.length>=COMBAT_RECEIPT_LIMIT)this.impactHistory.shift();
    this.impactHistory.push(Object.freeze({...event}));return id;
  }
  kills = 0;
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  hostileShots: Shot[] = [];
  bubbles: Bubble[] = [];
  bursts: Burst[] = [];
  private bubbleTimer = 0;
  private wiringTimer = 0;
  arc: Arc | null = null;
  private nextId = 1;
  private spawnTimer = .5;
  // Read-only diagnostic counts: one outcome per actual spawn() invocation.
  private readonly spawnOutcomes={attempts:0,spawned:0,cleared:0,threatLimited:0,anchorLimited:0,playerRejectedAnchors:0,enemyRejectedAnchors:0};
  get spawnDiagnostics(){return Object.freeze({...this.spawnOutcomes});}
  private lastSpitAt=-Infinity;
  private spitDirection={x:0,y:0};
  private fireTimer = 0;
  private slapTimer = 0;
  sweep: Sweep | null = null;
  private hurtTimer = 0;
  private spawnIndex = 0;
  private spawned = 0;
  private waveCursor=0;
  get encounterWavesEnabled():boolean{return this.ecosystem.encounterWaves===true;}
  get encounterWave(){
    if(!this.encounterWavesEnabled)return null;
    const base=waveSnapshot(this.elapsed,this.bossSpawned,this.bossCleared);
    const wave=this.ecosystem.bridgeOpeningPacing===true&&this.battlefield==='bridge'&&this.cosmeticOnlyGold&&this.difficulty==='standard'?bridgeOpeningWave(base,this.elapsed):base;
    // Keep Standard and authored relief windows byte-compatible.
    if(this.difficulty==='standard'||wave.phase==='breather'||wave.phase==='cleanup')return wave;
    const pressure=this.encounterPressure;
    return Object.freeze({...wave,interval:wave.interval*pressure.spawnInterval,threat:Math.floor(wave.threat*pressure.threat)});
  }
  private eliteSpawned = false;
  private bossSpawned=false;
  private bossCleared=false;
  get advancedBossEnabled():boolean{return this.ecosystem.advancedBoss===true;}
  get bossWarning(){
    if(this.defeated||this.runResult||this.lifecycle.settlementReady)return null;
    const e=this.enemies.find(e=>this.activeEnemy(e)&&e.boss?.pattern&&e.elite?.phase==='windup');
    return e?.boss?.pattern&&e.elite?bossPatternWarning(e.id,e.boss.pattern,e.elite.remaining):null;
  }
  private eliteRange(e:Enemy):number{return e.boss&&this.advancedBossEnabled?BOSS_PATTERNS[nextBossPattern(e.boss,this.bossBaselineHp(e.hp))].range:ELITE.range;}
  get bossEncounter(){
    const boss=this.enemies.find(e=>e.hp>0&&e.boss);
    return Object.freeze({status:bossStatus(this.elapsed,this.bossSpawned,this.bossCleared,!!boss&&(boss.emergesAt??0)>this.elapsed),hp:boss?Math.max(0,boss.hp):null,maxHp:this.bossMaxHp,tier:boss?bossTier(this.bossBaselineHp(boss.hp)):null,attackTier:boss?.boss?.tier??null,attacks:boss?.boss?.attacks??0});
  }
  get threat():number {return this.enemies.reduce((sum,e)=>sum+(e.hp>0?(e.elite?ELITE.threat:e.charger||e.shooter||e.exploder||e.tactical||e.splitter==='parent'?3:e.variant?VARIANT_RULES[e.variant].threat:1):0),0);}
  // Read-only animation snapshot; these cues never delay or trigger attacks.
  get playerExpression(){
    let aimX=0,aimY=0,nearest=240,melee=false;
    for(const e of this.enemies){if(e.hp<=0)continue;const dx=e.x-this.position.x,dy=e.y-this.position.y,d=Math.hypot(dx,dy);if(d<=(this.progression.kinetic>0?kineticAttack(this.progression.kinetic,this.kineticCharge,this.progression.fusionCapstonesEnabled).radius:78))melee=true;if(d<nearest){nearest=d;aimX=d?dx/d:0;aimY=d?dy/d:0;}}
    const release=Math.max(0,1-(this.elapsed-this.lastSpitAt)/.24);
    const ready=this.fireTimer/this.progression.attackFactor,slap=this.slapTimer/this.progression.attackFactor;
    const charge=!this.defeated&&(this.progression.spit>0||this.progression.neural>0)&&nearest<240&&this.shots.length<24&&ready>0&&ready<.18?1-ready/.18:0;
    const meleeCharge=!this.defeated&&(this.progression.slappy>0||this.progression.slobber>0||this.progression.handshake>0||this.progression.kinetic>0)&&melee&&!this.sweep&&slap>0&&slap<.18?1-slap/.18:0;
    return {charge,release,hurt:Math.max(0,(this.hurtTimer-.49)/.26),aimX:release>0?this.spitDirection.x:aimX,aimY:release>0?this.spitDirection.y:aimY,aiming:release>0||nearest<240,meleeCharge};
  }
  get defeated(): boolean { return this.hp <= 0; }
  protected override onStep(dt: number): void {
    if (this.defeated) return;
    if(this.progression.kinetic>0)this.kineticChargeValue=kineticStep(this.kineticChargeValue,Math.hypot(this.position.x-this.previousStepPosition.x,this.position.y-this.previousStepPosition.y),this.previousStepMaxDistance,dt);
    if(this.progression.fortress>0){this.shieldState=shieldStep(this.shieldState,this.progression.fortress,dt);this.fortressTimer=Math.max(0,this.fortressTimer-dt*this.progression.attackFactor);}
    if(this.progression.evolutionEnabled){
      this.tendrilTimer=Math.max(0,this.tendrilTimer-dt*this.progression.attackFactor);
      this.boneTimer=Math.max(0,this.boneTimer-dt*this.progression.attackFactor);
      const membraneBranch=this.progression.specializationFor('membrane'),regenBranch=this.progression.specializationFor('regeneration'),rechargeWasReady=this.membraneState.delay===0;
      this.membraneState=membraneStep(this.membraneState,this.progression.membrane,dt,membraneBranch);
      // No previous hit means the full step is eligible; avoid Infinity in helper.
      const quiet=Number.isFinite(this.lastAcceptedHitAt)?this.elapsed-this.lastAcceptedHitAt:specializedRegeneration(regenBranch).delay+dt;
      // Only unused regeneration from a step beginning at full HP may reinforce the membrane.
      this.homeostasisLastStep=0;
      if(this.ecosystem.defensiveSynergies===true&&rechargeWasReady){
        const recovery=homeostasisStep(this.membraneState,this.progression.membrane,this.progression.regeneration,this.hp,this.progression.maxHp,quiet,dt,membraneBranch,regenBranch,true);
        this.membraneState=recovery.state;this.homeostasisLastStep=recovery.restored;this.homeostasisRestored+=recovery.restored;
      }
      this.hp=regenerationStep(this.hp,this.progression.maxHp,this.progression.regeneration,quiet,dt,regenBranch);
    }
    this.spawnTimer -= dt;
    this.fireTimer = Math.max(0, this.fireTimer - dt*this.progression.attackFactor);
    this.slapTimer = Math.max(0, this.slapTimer - dt*this.progression.attackFactor);
    if(this.sweep && this.elapsed-this.sweep.born>=.18)this.sweep=null;
    this.bubbleTimer = Math.max(0,this.bubbleTimer-dt*this.progression.attackFactor);
    this.wiringTimer=Math.max(0,this.wiringTimer-dt*this.progression.attackFactor);
    if(this.arc&&this.elapsed-this.arc.born>=WIRING_RULES.visualLife)this.arc=null;
    this.bursts=this.bursts.filter(b=>this.elapsed-b.born<.24);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.zones=this.zones.filter(z=>z.endsAt>this.elapsed&&this.enemies.some(e=>e.id===z.sourceId&&e.hp>0));
    if (this.spawnTimer <= 0) {
      // Retain the first spawn and authored breather cadence. No accumulated spawn debt.
      const wave=this.encounterWave;
      this.spawnTimer = this.bossSpawned?BOSS_RULES.addInterval*this.encounterPressure.spawnInterval:(wave?.interval??encounterBand(this.elapsed).interval*this.encounterPressure.spawnInterval);
      if (!this.bossCleared&&bossSpawnAllowed(reservedActorCount(this.enemies))) this.spawn();
    }
    // Snapshot positions before steering so earlier actors do not move later actors' obstacles.
    const crowd=this.enemies.filter(e=>e.hp>0&&(e.emergesAt??0)<=this.elapsed).map(e=>this.crowdEnemy(e));
    this.enemyStepOrigins.clear();
    for(const e of crowd)this.enemyStepOrigins.set(e.id,{x:e.x,y:e.y});
    for (const e of this.enemies) {
      if(e.hp<=0||(e.emergesAt??0)>this.elapsed)continue;
      if(e.shield&&e.shield.expiresAt<=this.elapsed)delete e.shield;
      if(e.tactical){this.updateTactical(e,e.tactical,dt,crowd);if(this.defeated)return;continue;}
      if(e.exploder){this.updateExploder(e,e.exploder,dt,crowd);if(this.defeated)return;continue;}
      if(e.variant){this.updateVariant(e,dt,crowd);if(this.defeated)return;continue;}
      if(e.charger){this.updateCharger(e,e.charger,dt,crowd);if(this.defeated)return;continue;}
      if(e.elite){this.updateElite(e,e.elite,dt,crowd);if(this.defeated)return;continue;}
      if(e.shooter){this.updateShooter(e,e.shooter,dt,crowd);continue;}
      const dx = this.position.x - e.x, dy = this.position.y - e.y, d = Math.hypot(dx, dy);
      this.moveEnemy(e,crowd,55,dt,20,20,true);
      if(d<=23){this.hurtPlayer(8,e,'contact','contact',e);if(this.defeated)return;}
    }
    this.updateHostileShots(dt);
    if(this.defeated)return;
    if ((this.progression.spit>0||this.progression.neural>0) && this.fireTimer === 0 && this.shots.length < 24) {
      let target: Enemy | undefined, distance = 240;
      for (const e of this.enemies) {
        // Neural launch/impact must honor spawn immunity. Keep the shipped legacy projectile behavior unchanged.
        if(this.progression.neural>0&&!this.activeEnemy(e))continue;
        const d = Math.hypot(e.x - this.position.x, e.y - this.position.y);
        if (d < distance) { target = e; distance = d; }
      }
      if (target) {
        this.shots.push({id:this.nextId++, ...this.position, vx:distance > 0 ? (target.x-this.position.x)/distance*300 : 0, vy:distance > 0 ? (target.y-this.position.y)/distance*300 : 0, life:1,damage:this.progression.neural>0?this.progression.neuralDamage:this.progression.damage,...(this.progression.neural>0?{neural:Object.freeze({damage:this.progression.neuralChainDamage,targets:this.progression.neuralTargets,...(this.progression.neuralRelayEnabled?{relay:true as const}:{})})}:{})});
        this.shotSources.set(this.shots.at(-1)!,this.progression.neural>0?'neural':'spit');
        if(this.progression.neural>0)this.cue({...this.position,weapon:'neural',phase:'release',projectileId:this.shots.at(-1)!.id,angle:Math.atan2(target.y-this.position.y,target.x-this.position.x)});
        this.lastSpitAt=this.elapsed;
        this.spitDirection={x:distance>0?(target.x-this.position.x)/distance:0,y:distance>0?(target.y-this.position.y)/distance:0};
        this.fireTimer = this.progression.neural>0?NEURAL_RULES.interval:.55;
        this.playerRelease(this.progression.neural>0?'neural':'spit',this.fireTimer,.24,Math.atan2(target.y-this.position.y,target.x-this.position.x));
      }
    }
    if((this.progression.slappy>0||this.progression.slobber>0||this.progression.handshake>0||this.progression.kinetic>0)&&this.slapTimer===0){
      const kinetic=this.progression.kinetic>0?kineticAttack(this.progression.kinetic,this.kineticCharge,this.progression.fusionCapstonesEnabled):null,range=kinetic?.radius??78;
      let target:Enemy|undefined,nearest=range;
      for(const e of this.enemies){const d=Math.hypot(e.x-this.position.x,e.y-this.position.y);if(e.hp>0&&(e.emergesAt??0)<=this.elapsed&&d<=nearest&&(!target||d<nearest)){target=e;nearest=d;}}
      const defensive=!target&&kinetic&&this.projectileCounterplayEnabled?selectIntercept(this.position,this.hostileShots,range,Math.PI/3):null;
      const aim=target??defensive;
      if(aim){
        const angle=Math.atan2(aim.y-this.position.y,aim.x-this.position.x);
        const direction={x:Math.cos(angle),y:Math.sin(angle)};
        this.sweep={...this.position,angle,born:this.elapsed,...(kinetic?{radius:range}:{})};this.slapTimer=1.2;
        this.playerRelease(kinetic?'kinetic':this.progression.handshake>0?'handshake':this.progression.slobber>0?'slobber':'slappy',this.slapTimer,.18,angle);
        if(kinetic){const intercepted=this.interceptProjectile('kinetic',range,Math.PI/3,angle);this.cue({...this.position,weapon:'kinetic',phase:'release',angle,radius:range,charge:this.kineticCharge,...(kinetic.capstone==='momentum-shockwave'?{capstone:'momentum-shockwave' as const,innerRadius:kinetic.innerRadius}:{}),...(intercepted?{intercepted}:{})});this.kineticChargeValue=0;}
        const handshake=this.progression.handshake>0,visited=new Set<number>(),origin={x:aim.x,y:aim.y};
        for(const e of this.enemies){
          if(e.hp<=0||(e.emergesAt??0)>this.elapsed)continue;
          const dx=e.x-this.position.x,dy=e.y-this.position.y,d=Math.hypot(dx,dy);
          if(d<=range&&(d===0||dx*direction.x+dy*direction.y>=d*.5-1e-9)){if(handshake)visited.add(e.id);this.hit(e,kinetic?kineticTargetDamage(kinetic,d):(handshake?this.progression.handshakeDamage:this.progression.slobber>0?this.progression.slobberDamage:this.progression.slapDamage),this.position,'slap',kinetic?'kinetic':handshake?'handshake':this.progression.slobber>0?'slobber':'slappy');}
        }
        if(handshake){const points=this.chainFrom(origin,HANDSHAKE_RULES.targets,this.progression.handshakeChainDamage,WIRING_RULES.hop,visited,false,'handshake');if(points.length>1)this.arc={points,born:this.elapsed};}
        if(this.progression.slobber>0)this.launchSlobber(angle);
      }
    }
    for (const s of this.shots) {
      const from={x:s.x,y:s.y};
      s.x += s.vx*dt; s.y += s.vy*dt; s.life -= dt;
      if (s.life <= 0) continue;
      const exits=this.battlefield==='bridge'&&!withinBattlefield(s,this.battleBounds);
      if(exits){const speed=Math.hypot(s.vx,s.vy),dx=speed?s.vx/speed:0,dy=speed?s.vy/speed:0,step=battlefieldRay(from,dx,dy,this.battleBounds,speed*dt);const end=clampBattlefield({x:from.x+dx*step,y:from.y+dy*step},this.battleBounds);s.x=end.x;s.y=end.y;}
      for (const e of this.enemies) {
        if (e.hp > 0 && (!s.neural||this.activeEnemy(e)) && Math.hypot(e.x-s.x,e.y-s.y) <= 15) {
          this.hit(e,s.damage,exits?from:{x:s.x-s.vx*dt,y:s.y-s.vy*dt},'spit',this.shotSources.get(s)??'unattributed'); s.life = 0;
          if(s.neural){const execution=s.neural.relay===true&&e.hp<=0,plan=neuralRelayPlan(s.neural.targets,execution),points=this.chainFrom(e,plan.targets,s.neural.damage,plan.firstHop,new Set([e.id]),false,'neural');if(points.length>1)this.arc={points,born:this.elapsed};this.cue({x:e.x,y:e.y,weapon:'neural',phase:'impact',projectileId:s.id,...(execution&&points.length>1?{capstone:'execution-relay' as const}:{}),points:Object.freeze(points.map(p=>Object.freeze({...p})))});}
          break;
        }
      }
      if(exits)s.life=0;
    }
    this.updateBubbles(dt);
    this.updateWiring();
    if(this.progression.fortress>0)this.updateFortressPulse();
    if(this.progression.evolutionEnabled)this.updateEvolutionAttacks();
    if(this.progression.acidTrailEnabled)this.updateAcidTrail();
    if(this.progression.parasiteSeedsEnabled)this.updateParasiteSeeds();
    if(this.progression.chitinBladesEnabled)this.updateChitinBlades(dt);
    if(this.progression.toxicGlandsEnabled)this.updateToxicGlands();
    if(this.progression.bioelectricHornEnabled)this.updateBioelectricHorn();
    if(this.progression.pistonFistEnabled)this.updatePistonFist();
    if(this.progression.returningSpineEnabled)this.updateReturningSpine(dt);
    if(this.progression.sporeMortarEnabled)this.updateSporeMortar();
    if(this.progression.serratedTissueEnabled)this.updateBleeds();
    this.enemies = this.enemies.filter(e => e.hp > 0);
    this.attackPresentation.retainEnemies(new Set(this.enemies.map(e=>e.id)));
    for(const p of this.pendingSplits){if(this.enemies.length>=36)break;this.enemies.push({id:this.nextId++,...p,hp:SPLITTER.childHp*this.encounterPressure.enemyHp,splitter:'child',emergesAt:this.elapsed+SPAWN_WARNING});}
    this.pendingSplits=[];
    this.shots = this.shots.filter(s => s.life > 0 && withinBattlefield(s,this.battleBounds));
    this.runGoldCollected+=this.goldLoot.collect(this.position,dt,this.wallet);
    this.collectXp(dt);
    this.prepareSettlement();
    if(!this.lifecycle.settlementReady)this.updateMachine();
  }
  private launchSlobber(angle:number):void {
    const r=SLOBBER_RULES;
    for(const offset of [0,-r.fanAngle,r.fanAngle]){
      if(this.shots.length>=24)break;
      const a=angle+offset;
      const {x,y}=clampBattlefield({x:this.position.x+Math.cos(angle)*r.tip,y:this.position.y+Math.sin(angle)*r.tip},this.battleBounds);
      this.shots.push({id:this.nextId++,x,y,vx:Math.cos(a)*r.speed,vy:Math.sin(a)*r.speed,life:r.life,damage:this.progression.slobberGooDamage});
      this.shotSources.set(this.shots.at(-1)!,'slobber');
    }
  }
  private hurtPlayer(damage:number,source:Vec=this.position,kind:ImpactKind='contact',damageSource:DamageSource='unknown',attacker?:Enemy,attack?:EnemyAttackStart):void {
    if(this.runResult||this.lifecycle.settlementReady||this.hurtTimer>0||this.defeated||!Number.isFinite(damage)||damage<=0)return;
    const incoming=damage;let membraneAbsorbed=0,adaptivePrevented=0;
    if(this.progression.adaptiveMembraneEnabled&&this.progression.adaptiveMembrane>0){const a=adaptDamage(this.adaptation,damageSource,this.elapsed,damage,this.progression.adaptiveMembrane);this.adaptation=a.state;damage=a.damage;adaptivePrevented=a.prevented;if(a.prevented>0){this.adaptivePrevented+=a.prevented;const id=++this.adaptiveHits;if(this.adaptiveCues.length>=128)this.adaptiveCues.shift();this.adaptiveCues.push(Object.freeze({id,born:this.elapsed,...this.position,source:damageSource,prevented:a.prevented}));}}
    if(this.progression.evolutionEnabled){
      if(damage>0)this.lastAcceptedHitAt=this.elapsed;
      const m=membraneHit(this.membraneState,this.progression.membrane,damage,this.progression.specializationFor('membrane'));this.membraneState=m.state;damage=m.damage;membraneAbsorbed=m.absorbed;
      if(m.absorbed>0)this.evolutionCue({...this.position,weapon:'membrane',phase:'absorb',absorbed:m.absorbed});
    }
    const result=this.progression.fortress>0?shieldHit(this.shieldState,this.progression.fortress,damage):null;
    if(result){this.shieldState=this.progression.evolutionEnabled&&this.lastAcceptedHitAt===this.elapsed?{...result.state,delay:5}:result.state;damage=result.damage;if(result.absorbed>0)this.cue({...this.position,weapon:'fortress',phase:'absorb',absorbed:result.absorbed});}
    const before=this.hp;this.hp=Math.max(0,this.hp-damage);this.hurtTimer=.75;
    const hpDamage=before-this.hp;
    if(hpDamage>0)this.reportDamage[kind]=(this.reportDamage[kind]??0)+hpDamage;
    this.incomingDamage.record(damageSource,this.elapsed,incoming,membraneAbsorbed,result?.absorbed??0,hpDamage,this.defeated,adaptivePrevented);
    const incomingImpactId=this.recordImpact(-1,this.position,source,before-this.hp,this.hp<=0,kind,'player')??null;
    if(attacker&&kind==='contact')this.recordEnemyContact(attacker,hpDamage,incomingImpactId);
    if(attack)this.recordSpecialContact(attack,source,hpDamage,incomingImpactId);
    if(this.defeated){this.setPause('defeat',true);this.finishDefeat();return;}
    if(result?.burst){this.fortressTimer=fortressPulse(this.progression.fortress).interval;this.playerRelease('fortress',this.fortressTimer,.28);const {radius,damage}=result.burst;this.cue({...this.position,weapon:'fortress',phase:'break',radius});for(const e of this.enemies)if(this.activeEnemy(e)&&Math.hypot(e.x-this.position.x,e.y-this.position.y)<=radius)this.hit(e,damage,this.position,'bubble','fortress');}
    this.retaliateCarapace(attacker,damageSource,hpDamage,incomingImpactId);
  }
  private crowdEnemy(e:Enemy):CrowdEnemy {
    return {id:e.id,x:e.x,y:e.y,radius:e.elite?CROWD_RULES.eliteRadius:e.charger||e.shooter||e.exploder||e.tactical?CROWD_RULES.specialRadius:CROWD_RULES.normalRadius};
  }
  private moveEnemy(e:Enemy,crowd:readonly CrowdEnemy[],speed:number,dt:number,minRange:number,maxRange:number,orbitAtRest=false):void {
    const p=steerEnemy(this.crowdEnemy(e),this.position,crowd,{speed,dt,minRange,maxRange,orbitAtRest,bounds:this.battleBounds});
    e.x=p.x;e.y=p.y;
  }
  private updateVariant(e:Enemy,dt:number,crowd:readonly CrowdEnemy[]):void {
    const role=e.variant;
    if(!role)return;
    const rule=VARIANT_RULES[role],distance=Math.hypot(this.position.x-e.x,this.position.y-e.y);
    if(role==='toxic'){
      const state:VariantState=e.variantState??{phase:'approach',remaining:0};
      // Preserve the locked tell; move only while approaching.
      if(state.phase==='approach'&&distance>VARIANT_RULES.toxic.range)this.moveEnemy(e,crowd,rule.speed,dt,VARIANT_RULES.toxic.range,VARIANT_RULES.toxic.range);
      if(state.phase==='approach'&&distance<=VARIANT_RULES.toxic.range&&(this.elitePriority()||this.exploderActive()||this.controllerActive()||this.activeSpecialTells()>=CHARGER.concurrent))return;
      const next=toxicStep(state,dt,distance);
      e.variantState={phase:next.phase,remaining:next.remaining};
      if(state.phase!=='windup'&&next.phase==='windup')this.attackPresentation.begin(e.id,'toxic',this.elapsed,VARIANT_RULES.toxic.windup,{x:e.x,y:e.y,radius:VARIANT_RULES.toxic.radius});
      if(next.pulse)this.attackPresentation.releaseEnemy(e.id,this.elapsed);
      if(next.pulse&&distance<=VARIANT_RULES.toxic.radius)this.hurtPlayer(rule.damage,e,'blast','toxic',undefined,this.attackPresentation.getEnemy(e.id));
      return;
    }
    if(role==='support'){
      const cleanup=this.advancedBossEnabled&&this.bossCleared;
      this.moveEnemy(e,crowd,rule.speed,dt,cleanup?50:120,cleanup?60:170);
      const state:VariantState=e.variantState??{phase:'recovery',remaining:VARIANT_RULES.support.interval};
      state.remaining-=dt;
      if(state.remaining<=0){
        const ally=supportTarget(e,this.enemies,this.elapsed);
        if(ally){const max=ally.variant?VARIANT_RULES[ally.variant].hp:20;ally.hp=Math.min(max,ally.hp+VARIANT_RULES.support.heal);}
        state.remaining=VARIANT_RULES.support.interval;
      }
      e.variantState=state;return;
    }
    this.moveEnemy(e,crowd,rule.speed,dt,20,20,true);
    if(distance<=23)this.hurtPlayer(rule.damage,e,'contact','variant-contact',e);
  }
  get exploderWarnings(){
    return Object.freeze(this.enemies.filter(e=>this.activeEnemy(e)&&e.exploder?.phase==='windup').map(e=>Object.freeze({id:e.id,x:e.x,y:e.y,radius:EXPLODER.radius,progress:Math.max(0,Math.min(1,1-e.exploder!.remaining/EXPLODER.windup))})));
  }
  private controllerActive():boolean{return this.zones.some(z=>z.endsAt>this.elapsed);}
  private updateTactical(e:Enemy,s:TacticalState,dt:number,crowd:readonly CrowdEnemy[]):void {
    const dx=this.position.x-e.x,dy=this.position.y-e.y,d=Math.hypot(dx,dy);
    if(s.kind==='tank'){
      if(this.elapsed>=s.turnAt){s.facing=d>1e-8?{x:dx/d,y:dy/d}:s.facing;s.turnAt=this.elapsed+TACTICAL_SPAWN.tankTurnInterval;}
      this.moveEnemy(e,crowd,TACTICAL_SPAWN.tankSpeed,dt,20,20,true);
      if(d<=23)this.hurtPlayer(8,e,'contact','tank-contact',e);return;
    }
    if(s.kind==='support'){
      const cleanup=this.advancedBossEnabled&&this.bossCleared;
      this.moveEnemy(e,crowd,TACTICAL_SPAWN.supportSpeed,dt,cleanup?50:95,cleanup?60:140);
      const grant=supportGrant(e,s.support,this.enemies,this.elapsed);
      if(grant){const ally=this.enemies.find(a=>a.id===grant.targetId);if(ally){ally.shield=grant.shield;s.support=grant.state;}}return;
    }
    const cleanup=this.advancedBossEnabled&&this.bossCleared;
    this.moveEnemy(e,crowd,TACTICAL_SPAWN.controllerSpeed,dt,cleanup?50:120,cleanup?60:160);
    if(this.elapsed<s.readyAt||this.controllerActive()||this.elitePriority()||this.hostileShots.length||this.exploderActive()||this.enemies.some(a=>this.activeEnemy(a)&&a.variant==='toxic'&&a.variantState?.phase==='windup')||this.enemies.some(a=>this.activeEnemy(a)&&(a.charger?.phase==='windup'||a.charger?.phase==='charge'||a.shooter?.phase==='windup'||a.elite?.phase==='windup')))return;
    const zone=lockControlZone(e,this.position,this.elapsed);
    if(zone){this.zones.push(zone);s.readyAt=zone.endsAt+TACTICAL_SPAWN.controllerCooldown;this.attackPresentation.begin(e.id,'controller',this.elapsed,CONTROLLER_RULES.windup,{x:zone.x,y:zone.y,radius:zone.radius});}
  }
  private updateExploder(e:Enemy,s:ExploderState,dt:number,crowd:readonly CrowdEnemy[]):void {
    if(s.phase==='windup'){
      s.remaining-=dt;if(s.remaining>1e-8)return;
      const hits=Math.hypot(this.position.x-e.x,this.position.y-e.y)<=EXPLODER.radius;
      // Remove and award once before possible terminal player damage.
      this.attackPresentation.releaseEnemy(e.id,this.elapsed);
      this.hit(e,e.hp,e,'blast','environment');if(hits)this.hurtPlayer(EXPLODER.damage,e,'blast','exploder',undefined,this.attackPresentation.getEnemy(e.id));return;
    }
    if(Math.hypot(e.x-this.position.x,e.y-this.position.y)>EXPLODER.triggerRange){this.moveEnemy(e,crowd,EXPLODER.speed,dt,EXPLODER.triggerRange,EXPLODER.triggerRange);return;}
    if(this.elitePriority()||this.controllerActive()||this.hostileShots.length||this.enemies.some(a=>this.activeEnemy(a)&&(a.charger?.phase==='windup'||a.charger?.phase==='charge'||a.shooter?.phase==='windup'||a.elite?.phase==='windup'||a.exploder?.phase==='windup'||(a.variant==='toxic'&&a.variantState?.phase==='windup'))))return;
    s.phase='windup';s.remaining=EXPLODER.windup;
    this.attackPresentation.begin(e.id,'exploder',this.elapsed,EXPLODER.windup,{x:e.x,y:e.y,radius:EXPLODER.radius});
  }
  private exploderActive():boolean{return this.enemies.some(e=>this.activeEnemy(e)&&e.exploder?.phase==='windup');}
  private updateCharger(e:Enemy,c:ChargerState,dt:number,crowd:readonly CrowdEnemy[]):void {
    if(c.phase==='recovery'){c.remaining-=dt;if(c.remaining<=0)c.phase='approach';return;}
    if(c.phase==='windup'){c.remaining-=dt;if(c.remaining<=0){c.phase='charge';this.attackPresentation.releaseEnemy(e.id,this.elapsed);}return;}
    if(c.phase==='charge'){
      const step=Math.min(c.distance,CHARGER.speed*dt),nx=e.x+c.dx*step,ny=e.y+c.dy*step;
      if(!c.hit&&segmentDistance(this.position.x,this.position.y,e.x,e.y,nx,ny)<=CHARGER.hitRadius){c.hit=true;this.hurtPlayer(CHARGER.damage,e,'charge','charger',e,this.attackPresentation.getEnemy(e.id));}
      const bounded=clampBattlefield({x:nx,y:ny},this.battleBounds,RADIUS);e.x=bounded.x;e.y=bounded.y;c.distance-=step;
      if(c.distance<=1e-8){c.phase='recovery';c.remaining=CHARGER.recovery;}return;
    }
    const dx=this.position.x-e.x,dy=this.position.y-e.y,d=Math.hypot(dx,dy);
    if(d>CHARGER.range){this.moveEnemy(e,crowd,CHARGER.approach,dt,CHARGER.range,CHARGER.range);return;}
    const busy=this.activeSpecialTells();
    if(busy>=CHARGER.concurrent||this.elitePriority()||this.exploderActive()||this.controllerActive())return;
    c.dx=d?dx/d:1;c.dy=d?dy/d:0;c.distance=battlefieldRay(e,c.dx,c.dy,this.battleBounds,CHARGER.distance,RADIUS);c.hit=false;
    if(c.distance<1){c.phase='recovery';c.remaining=CHARGER.recovery;return;}
    c.phase='windup';c.remaining=CHARGER.windup;
    this.attackPresentation.begin(e.id,'charger',this.elapsed,CHARGER.windup,{x:e.x,y:e.y,heading:worldHeading(c.dx,c.dy),radius:CHARGER.hitRadius,length:c.distance});
  }
  private activeSpecialTells():number {
    return this.enemies.filter(a=>a.hp>0&&(a.charger?.phase==='windup'||a.charger?.phase==='charge'||a.shooter?.phase==='windup'||(a.variant==='toxic'&&a.variantState?.phase==='windup'))).length;
  }
  private elitePriority():boolean {return this.enemies.some(e=>e.hp>0&&(e.emergesAt??0)<=this.elapsed&&(e.elite?.phase==='windup'||(e.elite?.phase==='approach'&&Math.hypot(e.x-this.position.x,e.y-this.position.y)<=this.eliteRange(e))));}
  private updateElite(e:Enemy,s:EliteState,dt:number,crowd:readonly CrowdEnemy[]):void {
    if(s.phase==='recovery'){
      // Ranged boss patterns must not hold melee-only stationary builds outside reach forever.
      // Recovery is non-damaging: close toward the original melee range, never retarget the old warning.
      if(this.advancedBossEnabled&&e.boss?.pattern&&Math.hypot(e.x-this.position.x,e.y-this.position.y)>ELITE.range)this.moveEnemy(e,crowd,ELITE.speed,dt,ELITE.range,ELITE.range);
      s.remaining-=dt;if(s.remaining<=0)s.phase='approach';return;
    }
    if(s.phase==='windup'){
      s.remaining-=dt;if(s.remaining>1e-8)return;
      const pattern=e.boss?.pattern;
      this.attackPresentation.releaseEnemy(e.id,this.elapsed);
      if(pattern?bossPatternHits(pattern,this.position):Math.hypot(this.position.x-e.x,this.position.y-e.y)<=ELITE.radius)this.hurtPlayer(pattern?.damage??ELITE.damage,pattern??e,'blast',e.boss?'boss':'elite',undefined,this.attackPresentation.getEnemy(e.id));
      s.phase='recovery';s.remaining=e.boss?.recoveryDuration??ELITE.recovery;return;
    }
    const dx=this.position.x-e.x,dy=this.position.y-e.y,d=Math.hypot(dx,dy);
    const range=this.eliteRange(e);
    if(d>range){this.moveEnemy(e,crowd,ELITE.speed,dt,range,range);return;}
    if(this.enemies.some(a=>a.hp>0&&(a.charger?.phase==='windup'||a.charger?.phase==='charge'||a.shooter?.phase==='windup'||a.elite?.phase==='windup'||(a.variant==='toxic'&&a.variantState?.phase==='windup'))))return;
    if(this.hostileShots.length||this.exploderActive()||this.controllerActive())return;
    if(e.boss){e.boss=this.advancedBossEnabled?beginAdvancedBossAttack(e.boss,this.bossBaselineHp(e.hp),e,this.position,this.battleBounds):beginBossAttack(e.boss,this.bossBaselineHp(e.hp));this.reportBossStarts++;}
    const pattern=e.boss?.pattern;
    s.phase='windup';s.remaining=pattern?.windup??ELITE.windup;
    this.attackPresentation.begin(e.id,e.boss?'boss':'elite',this.elapsed,s.remaining,{x:pattern?.x??e.x,y:pattern?.y??e.y,radius:pattern?.radius??ELITE.radius,...(e.boss?{attackTier:e.boss.tier}:{}),...(pattern?{pattern:pattern.kind}:{}),...(pattern?.kind==='inspection'?{endX:pattern.endX!,endY:pattern.endY!,heading:worldHeading(pattern.endX!-pattern.x,pattern.endY!-pattern.y),length:Math.hypot(pattern.endX!-pattern.x,pattern.endY!-pattern.y)}:{})});
  }
  private updateShooter(e:Enemy,s:ShooterState,dt:number,crowd:readonly CrowdEnemy[]):void {
    if(s.phase==='recovery'){s.remaining-=dt;if(s.remaining<=0)s.phase='position';return;}
    if(s.phase==='windup'){
      s.remaining-=dt;if(s.remaining>0)return;
      if(this.hostileShots.length<SHOOTER.cap){this.hostileShots.push({id:this.nextId++,x:e.x,y:e.y,vx:s.dx*SHOOTER.shotSpeed,vy:s.dy*SHOOTER.shotSpeed,life:SHOOTER.shotLife,damage:SHOOTER.damage});const shot=this.hostileShots.at(-1)!;this.attackPresentation.releaseEnemy(e.id,this.elapsed,shot.id);const attack=this.attackPresentation.getEnemy(e.id);if(attack?.projectileId===shot.id)this.hostileShotAttacks.set(shot,attack);}
      s.phase='recovery';s.remaining=SHOOTER.recovery;return;
    }
    const dx=this.position.x-e.x,dy=this.position.y-e.y,d=Math.hypot(dx,dy);
    // After an advanced boss is defeated, surviving ranged adds must converge for cleanup.
    // Existing windup/recovery and accepted projectiles finish normally; no free kill or reward.
    const cleanup=this.advancedBossEnabled&&this.bossCleared,min=cleanup?50:SHOOTER.minRange,max=cleanup?60:SHOOTER.maxRange;
    if(d>max||d<min){
      this.moveEnemy(e,crowd,SHOOTER.speed,dt,min,max);return;
    }
    const busy=this.activeSpecialTells();
    const aiming=this.enemies.filter(a=>a.hp>0&&a.shooter?.phase==='windup').length;
    if(this.elitePriority()||this.exploderActive()||this.controllerActive()||busy>=CHARGER.concurrent||aiming>=SHOOTER.concurrent||this.hostileShots.length>=SHOOTER.cap)return;
    s.dx=dx/d;s.dy=dy/d;s.phase='windup';s.remaining=SHOOTER.windup;
    this.attackPresentation.begin(e.id,'shooter',this.elapsed,SHOOTER.windup,{x:e.x,y:e.y,heading:worldHeading(s.dx,s.dy),radius:SHOOTER.hitRadius,length:battlefieldRay(e,s.dx,s.dy,this.battleBounds,SHOOTER.shotSpeed*SHOOTER.shotLife)});
  }
  private updateHostileShots(dt:number):void {
    this.hostileShots=this.hostileShots.filter(s=>{
      if(this.defeated)return true;
      const speed=Math.hypot(s.vx,s.vy),time=Math.min(s.life,dt);
      if(time<=0||speed===0)return false;
      const dx=s.vx/speed,dy=s.vy/speed,step=battlefieldRay(s,dx,dy,this.battleBounds,speed*time);
      const nx=s.x+dx*step,ny=s.y+dy*step;
      if(segmentDistance(this.position.x,this.position.y,s.x,s.y,nx,ny)<=SHOOTER.hitRadius){this.hurtPlayer(s.damage,s,'hostile','shooter',undefined,this.hostileShotAttacks.get(s));return false;}
      s.x=nx;s.y=ny;s.life-=time;return s.life>1e-8&&step>=speed*time-1e-8;
    });
  }
  private updateBubbles(dt:number):void {
    const rules=BUBBLE_RULES;
    const fused=this.progression.shock>0,acid=this.progression.acid>0;
    if((fused||acid||this.progression.bubble>0)&&this.bubbleTimer===0&&this.bubbles.length<rules.cap){
      let target:Enemy|undefined,nearest:number=rules.range;
      for(const e of this.enemies){const d=Math.hypot(e.x-this.position.x,e.y-this.position.y);if(e.hp>0&&(e.emergesAt??0)<=this.elapsed&&d<=nearest&&(!target||d<nearest)){target=e;nearest=d;}}
      if(target){
        const angle=Math.atan2(target.y-this.position.y,target.x-this.position.x);
        this.bubbles.push({id:this.nextId++,...this.position,vx:Math.cos(angle)*(acid?ACID_RULES.speed:fused?SHOCK_RULES.speed:rules.speed),vy:Math.sin(angle)*(acid?ACID_RULES.speed:fused?SHOCK_RULES.speed:rules.speed),life:acid?ACID_RULES.life:rules.life,damage:acid?this.progression.acidDamage:fused?this.progression.shockDamage:this.progression.bubbleDamage,radius:acid?ACID_RULES.radius:fused?SHOCK_RULES.radius:rules.radius,...(acid?{acid:true}:{}),...(fused?{charge:Object.freeze({damage:this.progression.shockChainDamage,targets:this.progression.shockTargets})}:{})});
        this.bubbleTimer=acid?ACID_RULES.interval:fused?SHOCK_RULES.interval:rules.interval;
        this.playerRelease(acid?'acid':fused?'shock':'bubble',this.bubbleTimer,.24,angle);
      }
    }
    this.bubbles=this.bubbles.filter(b=>{
      const x=b.x+b.vx*dt,y=b.y+b.vy*dt;
      const bounded=clampBattlefield({x,y},this.battleBounds);b.x=bounded.x;b.y=bounded.y;b.life-=dt;
      const contact=this.enemies.some(e=>e.hp>0&&(e.emergesAt??0)<=this.elapsed&&Math.hypot(e.x-b.x,e.y-b.y)<=rules.contact);
      if(b.life>0&&!contact&&x===b.x&&y===b.y)return true;
      const splash=new Set<number>();
      for(const e of this.enemies)if(e.hp>0&&(e.emergesAt??0)<=this.elapsed&&Math.hypot(e.x-b.x,e.y-b.y)<=b.radius){splash.add(e.id);this.hit(e,b.damage,b,'bubble',b.acid?'acid':b.charge?'shock':'bubble');if(this.ecosystem.synergies&&!b.charge&&!b.acid&&e.hp>0&&this.progression.bubble>0&&this.progression.wiring>0)e.conductiveUntil=this.elapsed+SYNERGY_RULES.conductiveDuration;}
      const chain=b.charge?this.chainFrom(b,b.charge.targets,b.charge.damage,WIRING_RULES.hop,splash,false,'shock'):undefined;
      if(this.bursts.length>=24)this.bursts.shift();
      this.bursts.push({id:b.id,x:b.x,y:b.y,radius:b.radius,born:this.elapsed,chain});
      return false;
    });
  }
  private updateWiring():void {
    if(this.progression.wiring===0||this.wiringTimer>0)return;
    const points=this.chainFrom(this.position,this.progression.wiringTargets,this.progression.wiringDamage,WIRING_RULES.range,new Set<number>(),!!this.ecosystem.synergies&&this.progression.bubble>0,'wiring');
    if(points.length>1){this.wiringTimer=WIRING_RULES.interval;this.arc={points,born:this.elapsed};this.playerRelease('wiring',this.wiringTimer,WIRING_RULES.visualLife,Math.atan2(points[1].y-points[0].y,points[1].x-points[0].x));}
  }
  private chainFrom(origin:Vec,limit:number,damage:number,rangeFirst:number,visited:Set<number>,conductive=false,attribution:ContributionId='unattributed'):Vec[] {
    const points:Vec[]=[{x:origin.x,y:origin.y}];
    for(let i=0;i<limit;i++){
      const from=points[points.length-1],range=i===0?rangeFirst:WIRING_RULES.hop;
      let target:Enemy|undefined,best:number=range;
      for(const e of this.enemies){
        if(e.hp<=0||(e.emergesAt??0)>this.elapsed||visited.has(e.id))continue;
        const d=Math.hypot(e.x-from.x,e.y-from.y);
        if(d<=best&&(!target||d<best||e.id<target.id)){target=e;best=d;}
      }
      if(!target)break;
      visited.add(target.id);points.push({x:target.x,y:target.y});this.hit(target,wiringHitDamage(damage,target.conductiveUntil,this.elapsed,conductive),from,'electric',attribution);
    }
    return points;
  }
  private hit(e:Enemy,damage:number,source:Vec=this.position,kind:ImpactKind='contact',attribution:ContributionId='unattributed'):number|undefined {
    if(this.runResult||this.lifecycle.settlementReady||e.hp<=0||!Number.isFinite(damage)||damage<=0)return;
    if(!(kind==='blast'&&source===e)){
      if(e.tactical?.kind==='tank'&&(kind==='spit'||kind==='slap'))damage=tankDamage(damage,e,e.tactical.facing,source,kind);
      const absorbed=absorbShield(e.shield,damage,this.elapsed);damage=absorbed.damage;
      if(absorbed.shield)e.shield=absorbed.shield;else delete e.shield;
      if(damage<=0)return;
    }
    const before=e.hp;e.hp-=damage;this.contributions.record(attribution,before-Math.max(0,e.hp),e.hp<=0);const impactId=this.recordImpact(e.id,e,source,before-Math.max(0,e.hp),e.hp<=0,kind,e.elite?'reject':e.charger?'biter':e.shooter?'intern':'enemy');if(e.hp<=0){this.kills++;this.recordReportKill(e);if(e.tactical?.kind==='controller')this.zones=this.zones.filter(z=>z.sourceId!==e.id);if(e.splitter!=='child'){this.dropXp(e,e.boss?BOSS_RULES.xp:e.elite?ELITE.xp:1);this.goldLoot.drop(e,e.boss?'boss':e.elite?'elite':e.charger||e.shooter||e.exploder||e.tactical||e.splitter==='parent'?'special':'normal');}if(e.splitter==='parent')this.pendingSplits.push(...splitPositions(e.x,e.y,e.id,WORLD,RADIUS).map(p=>clampBattlefield(p,this.battleBounds,RADIUS)));if(e.boss)this.bossCleared=true;}
    else if(kind==='slap'&&this.progression.serratedTissueEnabled)this.applyBleed(e);
    return impactId;
  }
  private dropXp(p:Vec,value=1):void {
    this.runXpEarned+=value;
    if(this.pickups.length<XP_RULES.cap){this.pickups.push({id:this.nextId++,x:p.x,y:p.y,value});return;}
    // At capacity, preserve the XP in the closest existing pickup.
    let nearest=this.pickups[0],distance=Infinity;
    for(const item of this.pickups){const d=Math.hypot(p.x-item.x,p.y-item.y);if(d<distance){nearest=item;distance=d;}}
    nearest.value+=value;this.xpMergedValue+=value;this.xpMergeCount++;
  }
  private collectXp(dt:number):void {
    let gained=0;
    this.pickups=this.pickups.filter(p=>{
      const dx=this.position.x-p.x,dy=this.position.y-p.y,d=Math.hypot(dx,dy);
      if(d<=XP_RULES.collectRadius){gained+=p.value;return false;}
      const speed=xpAttractionSpeed(d,this.extendedXpAttraction);
      if(speed>0){const step=Math.min(d,speed*dt);p.x+=dx/d*step;p.y+=dy/d*step;}
      if(Math.hypot(this.position.x-p.x,this.position.y-p.y)<=XP_RULES.collectRadius){gained+=p.value;return false;}
      return true;
    });
    if(gained){this.runXpCollected+=gained;this.progression.addXp(gained);if(this.pauseForMutation&&this.progression.offer)this.setPause('upgrade',true);}
  }
  private spawn(): void {
    this.spawnOutcomes.attempts++;
    if(this.bossCleared){this.spawnOutcomes.cleared++;return;}
    const originalBand=encounterBand(this.elapsed),wave=this.encounterWave;
    const band={...originalBand,threat:wave?.threat??Math.floor(originalBand.threat*this.encounterPressure.threat)},threat=this.threat;
    const bossDue=!this.bossSpawned&&this.elapsed>=BOSS_RULES.appearAt;
    const eliteDue=!bossDue&&!this.bossSpawned&&!this.eliteSpawned&&this.elapsed>=ELITE.appearAt;
    // Boss uses a separate threat allocation, but never exceeds the global actor cap.
    if(!bossDue){
      if(this.bossSpawned){if(!canSpawnBossAdd((threat-ELITE.threat+1)/this.encounterPressure.threat-1)){this.spawnOutcomes.threatLimited++;return;}}
      else if(threat+(eliteDue?ELITE.threat:1)>band.threat){this.spawnOutcomes.threatLimited++;return;}
    }
    const chargers=this.enemies.filter(e=>e.hp>0&&e.charger).length;
    const shooters=this.enemies.filter(e=>e.hp>0&&e.shooter).length;
    const ordinary=!bossDue&&!this.bossSpawned&&!eliteDue;
    const specialAllowed=!wave||wave.phase!=='breather';
    const selectedRole=wave?waveRole(wave,this.waveCursor,threat,chargers,shooters):null;
    const tactical=ordinary&&specialAllowed&&this.ecosystem.tactics&&threat+TACTICAL_SPAWN.threat<=band.threat?chooseTactical(this.spawned,this.elapsed,this.enemies):null;
    const exploder=ordinary&&specialAllowed&&!tactical&&this.ecosystem.exploders&&this.elapsed>=EXPLODER.appearAt&&this.enemies.filter(e=>e.hp>0&&e.exploder).length<EXPLODER.cap&&threat+3<=band.threat&&this.spawned%7===0;
    const splitter=ordinary&&specialAllowed&&!tactical&&!exploder&&this.ecosystem.splitters&&this.elapsed>=SPLITTER.appearAt&&this.enemies.filter(e=>e.hp>0&&e.splitter==='parent').length<SPLITTER.cap&&reservedActorCount(this.enemies)+SPLITTER.children<=36&&threat+SPLITTER.threat<=band.threat&&this.spawned%11===0;
    const shooter=ordinary&&!tactical&&!exploder&&!splitter&&shooters<band.shooters&&threat+3<=band.threat&&(selectedRole===null?this.spawned%5===0:selectedRole==='shooter');
    const charger=ordinary&&!tactical&&!exploder&&!splitter&&!shooter&&chargers<band.chargers&&threat+3<=band.threat&&(selectedRole===null?this.spawned%band.every===0:selectedRole==='charger');
    const variant=this.experimentalEncounters&&ordinary&&specialAllowed&&!tactical&&!exploder&&!splitter&&!shooter&&!charger?selectVariant(this.elapsed,this.spawned,band.threat-threat,this.enemies):null;
    // Deterministic bounded anchor search; no queued backlog.
    for (let i=0;i<16;i++) {
      const anchor=spawnAnchor(this.spawnIndex++,this.seed),a=anchor*Math.PI/8;
      const {x,y}=this.battlefield==='bridge'?bridgeSpawnAnchor(anchor,this.bridgeSize):clampBattlefield({x:this.position.x+Math.cos(a)*320,y:this.position.y+Math.sin(a)*320},this.battleBounds,RADIUS);
      if (Math.hypot(x-this.position.x,y-this.position.y)<(this.battlefield==='bridge'?bridgeSpawnDistance(this.bridgeSize):230)){this.spawnOutcomes.playerRejectedAnchors++;continue;}
      if(this.enemies.some(e=>e.hp>0&&Math.hypot(e.x-x,e.y-y)<30)){this.spawnOutcomes.enemyRejectedAnchors++;continue;}
      this.enemies.push({id:this.nextId++,x,y,hp:bossDue?this.bossMaxHp:(eliteDue?ELITE.hp:tactical?tacticalHp(tactical):exploder?EXPLODER.hp:splitter?SPLITTER.hp:shooter?SHOOTER.hp:charger?CHARGER.hp:variant?VARIANT_RULES[variant].hp:20)*this.encounterPressure.enemyHp,emergesAt:this.elapsed+SPAWN_WARNING,...(bossDue?{elite:newElite(),boss:newBoss()}:eliteDue?{elite:newElite()}:tactical?{tactical:newTactical(tactical)}:exploder?{exploder:newExploder()}:splitter?{splitter:'parent' as const}:shooter?{shooter:newShooter()}:charger?{charger:newCharger()}:variant?{variant}:{})});
      if(bossDue)this.bossSpawned=true;
      if(eliteDue)this.eliteSpawned=true;
      this.spawned++;this.spawnOutcomes.spawned++;if(wave&&ordinary&&wave.phase==='pressure')this.waveCursor++;
      return;
    }
    this.spawnOutcomes.anchorLimited++;
  }
}
