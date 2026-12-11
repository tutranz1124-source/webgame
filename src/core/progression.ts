import {ADAPTIVE_RULES,validAdaptiveRank} from './adaptive-membrane.ts';
import {SERRATED_RULES,serratedDamage,validSerratedRank} from './serrated-tissue.ts';
import {XP_WEAPON_IDS,XP_WEAPON_CATALOG,isXpWeaponId,xpWeaponEnabled,enabledXpWeaponIds,availableStarterWeapons,availableSelectableStarterWeapons,type StarterWeaponId,type XpWeaponId} from './xp-weapon-registry.ts';
import {specializationOptions,validSpecialization,validSpecializations,specializedMembrane,specializedRegeneration,type SpecializationId,type SpecializableId,type SpecializationSnapshot} from './specialization.ts';
import {EVOLUTION_CATALOG,EVOLUTION_IDS,evolutionDamage,evolutionFootprint,CAPSTONE_RULES,type EvolutionId} from './evolution.ts';
import { activeWeaponSlots, MAX_ACTIVE_WEAPONS, sourceConsumed, validFusionRanks, resolveFusion, sameFusion, type FusionPreview, FUSION_CATALOG } from './fusion.ts';

import { unstableFactors, isUnstableId, type UnstableId } from './unstable.ts';
import { shopPrice, type ShopQuote, type ShopUpgradeId } from './evolution-shop.ts';
import type { GoldWallet } from './gold-economy.ts';

export type UpgradeId = EvolutionId | XpWeaponId | 'serratedTissue' | 'adaptiveMembrane' | 'spit' | 'slappy' | 'bubble' | 'wiring' | 'fusion' | 'shock' | 'slobber' | 'acid' | 'handshake' | 'neural' | 'kinetic' | 'fortress' | 'attack' | 'speed' | 'health' | 'recover';
export type Upgrade = Readonly<{id:UpgradeId;name:string;description:string;fusion?:FusionPreview;specializationOptions?:readonly Readonly<{id:SpecializationId;name:string;description:string}>[]}>;
export type Offer = Readonly<{id:number;level:number;choices:ReadonlyArray<Upgrade>;fusionOptions?:readonly FusionPreview[]}>;
// First-offer v2 preferences: only eligible choices may be used.
export const STARTER_COMPLEMENTS=Object.freeze({
 spit:'wiring',slappy:'wiring',bubble:'bioelectricHorn',wiring:'spit',
 pistonFist:'returningSpine',returningSpine:'bone',sporeMortar:'wiring',reactiveCarapace:'spit'
} as const satisfies Record<StarterWeaponId,UpgradeId>);
export const BUBBLE_BALANCE=Object.freeze({damage:20});
export const BUBBLE_RULES = Object.freeze({damage:18,rankDamage:5,interval:1.7,speed:70,life:2.4,contact:18,radius:62,range:300,cap:12});
export const WIRING_RULES = Object.freeze({damage:11,rankDamage:4,interval:1.35,range:200,hop:90,visualLife:.18});
export const SHOCK_RULES = Object.freeze({damage:22,rankDamage:6,chainDamage:10,chainRankDamage:3,interval:1.55,speed:85,radius:66});
export const SLOBBER_RULES=Object.freeze({damage:18,rankDamage:6,gooDamage:5,gooRankDamage:2,interval:1.2,range:78,fanAngle:Math.PI/8,projectiles:3,tip:24,speed:300,life:.45});
export const ACID_RULES=Object.freeze({damage:26,rankDamage:7,interval:1.1,speed:150,life:1.2,radius:70});
export const HANDSHAKE_RULES=Object.freeze({damage:20,rankDamage:6,chainDamage:8,chainRankDamage:3,targets:3,interval:1.2});
export const NEURAL_RULES=Object.freeze({damage:16,rankDamage:5,chainDamage:8,chainRankDamage:3,interval:.65,targets:2,hop:90});
export const NEURAL_RELAY_RULES=Object.freeze({firstHop:135,extraTargets:1});
export function neuralRelayPlan(targets:number,execution:boolean){
 return Object.freeze({targets:targets+(execution?NEURAL_RELAY_RULES.extraTargets:0),firstHop:execution?NEURAL_RELAY_RULES.firstHop:NEURAL_RULES.hop});
}
export class Progression {
  level = 1;
  xp = 0;
  spit = 1;
  slappy = 0;
  bubble = 0;
  wiring = 0;
  shock = 0;
  slobber = 0;
  acid = 0;
  handshake = 0;
  neural = 0;
  kinetic = 0;
  fortress = 0;
  tendril=0;
  bone=0;
  membrane=0;
  regeneration=0;
  adaptiveMembrane=0;
  readonly adaptiveMembraneEnabled:boolean;
  serratedTissue=0;
  readonly serratedTissueEnabled:boolean;
  acidTrail=0;
  readonly acidTrailEnabled:boolean;
  parasiteSeeds=0;
  readonly parasiteSeedsEnabled:boolean;
  chitinBlades=0;
  readonly chitinBladesEnabled:boolean;
  toxicGlands=0;
  readonly toxicGlandsEnabled:boolean;
  reactiveCarapace=0;
  readonly reactiveCarapaceEnabled:boolean;
  sporeMortar=0;
  readonly sporeMortarEnabled:boolean;
  returningSpine=0;
  readonly returningSpineEnabled:boolean;
  pistonFist=0;
  readonly pistonFistEnabled:boolean;
  readonly starterWeapon:StarterWeaponId;
  readonly bubbleBalanceEnabled:boolean;
  readonly starterOfferEnabled:boolean;
  readonly starterOfferDiverseEnabled:boolean;
  bioelectricHorn=0;
  readonly bioelectricHornEnabled:boolean;
  readonly evolutionEnabled:boolean;
  readonly cosmeticOnlyGold:boolean;
  readonly specializationEnabled:boolean;
  readonly capstonesEnabled:boolean;
  readonly fusionCapstonesEnabled:boolean;
  get neuralRelayEnabled():boolean{return this.fusionCapstonesEnabled&&this.neural===5;}
  private branches:Partial<Record<SpecializableId,SpecializationId>>={};
  get specializations():SpecializationSnapshot{return Object.freeze({...this.branches});}
  specializationFor(id:SpecializableId):SpecializationId|undefined{return this.specializationEnabled&&this[id]>=3?this.branches[id]:undefined;}
  private validBuild():boolean{return validAdaptiveRank(this.adaptiveMembrane)&&(this.adaptiveMembraneEnabled||this.adaptiveMembrane===0)&&validSerratedRank(this.serratedTissue)&&(this.serratedTissueEnabled||this.serratedTissue===0)&&XP_WEAPON_IDS.every(id=>xpWeaponEnabled(this,id)||this[id]===0)&&validFusionRanks(this)&&validSpecializations(this.branches,this)&&(!this.specializationEnabled||this.evolutionEnabled);}
  private readonly g08Fusion:boolean;
  private readonly experimentalFusion:boolean;
  private readonly fusionEnabled:boolean;
  private unstableChoice:UnstableId|null=null;
  get unstableId():UnstableId|null {return this.unstableChoice;}
  applyUnstable(id:UnstableId):boolean {
    if(this.unstableChoice!==null||!isUnstableId(id)||this.activeSlots===0)return false;
    this.unstableChoice=id;return true;
  }
  private history:FusionPreview[] = [];
  // Until the attack and confirmation UI ship, the normal game never opts in.
  constructor(fusionEnabled=false,experimentalFusion=false,g08Fusion=false,evolutionEnabled=false,specializationEnabled=false,capstonesEnabled=false,fusionCapstonesEnabled=false,acidTrailEnabled=false,parasiteSeedsEnabled=false,chitinBladesEnabled=false,toxicGlandsEnabled=false,bioelectricHornEnabled=false,serratedTissueEnabled=false,adaptiveMembraneEnabled=false,cosmeticOnlyGold=false,pistonFistEnabled=false,starterWeapon:StarterWeaponId='spit',returningSpineEnabled=false,bubbleBalanceEnabled=false,sporeMortarEnabled=false,reactiveCarapaceEnabled=false,starterOfferEnabled=false,starterOfferDiverseEnabled=false,selectableStartersOnly=false){this.starterOfferEnabled=starterOfferEnabled===true;this.starterOfferDiverseEnabled=this.starterOfferEnabled&&starterOfferDiverseEnabled===true;this.reactiveCarapaceEnabled=reactiveCarapaceEnabled===true;this.sporeMortarEnabled=sporeMortarEnabled===true;this.bubbleBalanceEnabled=bubbleBalanceEnabled===true;this.returningSpineEnabled=returningSpineEnabled===true;this.pistonFistEnabled=pistonFistEnabled===true;this.starterWeapon=starterWeapon;if(!(selectableStartersOnly===true?availableSelectableStarterWeapons(this):availableStarterWeapons(this)).includes(starterWeapon))throw new RangeError('Unavailable starter weapon');this.spit=0;this[starterWeapon]=1;this.cosmeticOnlyGold=cosmeticOnlyGold===true;this.adaptiveMembraneEnabled=evolutionEnabled&&adaptiveMembraneEnabled===true;this.serratedTissueEnabled=evolutionEnabled&&serratedTissueEnabled===true;this.bioelectricHornEnabled=evolutionEnabled&&bioelectricHornEnabled===true;this.toxicGlandsEnabled=evolutionEnabled&&toxicGlandsEnabled===true;this.chitinBladesEnabled=evolutionEnabled&&chitinBladesEnabled===true;this.parasiteSeedsEnabled=evolutionEnabled&&parasiteSeedsEnabled===true;this.acidTrailEnabled=evolutionEnabled&&acidTrailEnabled===true;this.fusionCapstonesEnabled=fusionEnabled&&experimentalFusion&&g08Fusion&&fusionCapstonesEnabled===true;this.evolutionEnabled=evolutionEnabled;this.capstonesEnabled=evolutionEnabled&&capstonesEnabled===true;this.specializationEnabled=evolutionEnabled&&specializationEnabled;this.g08Fusion=g08Fusion;this.fusionEnabled=fusionEnabled;this.experimentalFusion=experimentalFusion;}
  get fusionHistory():ReadonlyArray<FusionPreview>{return Object.freeze([...this.history]);}
  attack = 0;
  speed = 0;
  health = 0;
  private nextId = 1;
  private current: Offer | null = null;
  get threshold():number {return 4+(this.level-1)*2;}
  get offer():Offer|null {return this.current;}
  get damage():number {return 10+(this.spit-1)*4;}
  get activeSlots():number {return activeWeaponSlots(this);}
  get bubbleDamage():number {return (this.bubbleBalanceEnabled?BUBBLE_BALANCE.damage:BUBBLE_RULES.damage)+Math.max(0,this.bubble-1)*BUBBLE_RULES.rankDamage;}
  get wiringDamage():number {return WIRING_RULES.damage+Math.max(0,this.wiring-1)*WIRING_RULES.rankDamage;}
  get wiringTargets():number {return 3+Math.floor(Math.max(0,this.wiring-1)/2);}
  get shockDamage():number {return SHOCK_RULES.damage+Math.max(0,this.shock-1)*SHOCK_RULES.rankDamage;}
  get shockChainDamage():number {return SHOCK_RULES.chainDamage+Math.max(0,this.shock-1)*SHOCK_RULES.chainRankDamage;}
  get shockTargets():number {return 3+Math.floor(Math.max(0,this.shock-1)/2);}
  get attackFactor():number {return (1+this.attack*.15)*unstableFactors(this.unstableId).attack;}
  get neuralDamage():number{return NEURAL_RULES.damage+Math.max(0,this.neural-1)*NEURAL_RULES.rankDamage;}
  get neuralChainDamage():number{return NEURAL_RULES.chainDamage+Math.max(0,this.neural-1)*NEURAL_RULES.chainRankDamage;}
  get neuralTargets():number{return NEURAL_RULES.targets+Math.floor(Math.max(0,this.neural-1)/2);}
  get handshakeDamage():number {return HANDSHAKE_RULES.damage+Math.max(0,this.handshake-1)*HANDSHAKE_RULES.rankDamage;}
  get handshakeChainDamage():number {return HANDSHAKE_RULES.chainDamage+Math.max(0,this.handshake-1)*HANDSHAKE_RULES.chainRankDamage;}
  get acidDamage():number {return ACID_RULES.damage+Math.max(0,this.acid-1)*ACID_RULES.rankDamage;}
  get slobberDamage():number {return SLOBBER_RULES.damage+Math.max(0,this.slobber-1)*SLOBBER_RULES.rankDamage;}
  get slobberGooDamage():number {return SLOBBER_RULES.gooDamage+Math.max(0,this.slobber-1)*SLOBBER_RULES.gooRankDamage;}
  private availableFusions():readonly FusionPreview[] {
    if(!this.fusionEnabled)return Object.freeze([]);
    return Object.freeze(FUSION_CATALOG.flatMap(r=>{const f=resolveFusion(this,r.inputs[0],r.inputs[1],this.experimentalFusion,this.g08Fusion);return f?[f]:[];}));
  }
  private fusionChoice(fusion:FusionPreview):Upgrade {
    const recipe=FUSION_CATALOG.find(r=>r.recipe===fusion.recipe)!;
    const inputs=fusion.inputs.map(i=>i.id+' '+i.rank).join(' + ');
    return {id:'fusion',name:recipe.name,description:`Consume ${inputs}; gain ${recipe.name} ${fusion.result.rank}; ${fusion.slotsAfter<fusion.slotsBefore?'free 1 weapon slot':'weapon slots unchanged'}. ${recipe.description}`,fusion};
  }
  get slapDamage():number {return 12+Math.max(0,this.slappy-1)*6;}
  get moveFactor():number {return (1+(this.kinetic>0?3:this.speed)*.1)*unstableFactors(this.unstableId).move;}
  get maxHp():number {return Math.round((100+(this.fortress>0?3:this.health)*20)*unstableFactors(this.unstableId).health);}
  addXp(amount:number):void {
    if (!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(this.xp+amount)) return;
    this.xp+=amount;this.prepare();
  }
  private eligibleChoices():Upgrade[] {
    const choices:Upgrade[]=[];
    if(!sourceConsumed(this,'spit')&&this.spit<5&&(this.spit>0||this.activeSlots<MAX_ACTIVE_WEAPONS))choices.push({id:'spit',name:'Spit Gland',description:`Rank ${this.spit} → ${this.spit+1}: damage ${this.damage} → ${this.damage+4}`});
    if(!sourceConsumed(this,'slappy')&&this.slappy<5&&(this.slappy>0||this.activeSlots<MAX_ACTIVE_WEAPONS))choices.push({id:'slappy',name:'Slappy Arm',description:this.slappy===0?'New weapon · 12 damage · 120° sweep · 1.2s base interval':`Rank ${this.slappy} → ${this.slappy+1}: damage ${this.slapDamage} → ${this.slapDamage+6}`});
    if(!sourceConsumed(this,'bubble')&&this.bubble<5&&(this.bubble>0||this.activeSlots<MAX_ACTIVE_WEAPONS))choices.push({id:'bubble',name:'Bubble Gut',description:this.bubble===0?`New weapon · ${this.bubbleDamage} damage · area burst on contact or expiry`:`Rank ${this.bubble} → ${this.bubble+1}: burst damage ${this.bubbleDamage} → ${this.bubbleDamage+BUBBLE_RULES.rankDamage}`});
    if(!sourceConsumed(this,'wiring')&&this.wiring<5&&(this.wiring>0||this.activeSlots<MAX_ACTIVE_WEAPONS))choices.push({id:'wiring',name:'Bad Wiring',description:this.wiring===0?'New weapon · 11 damage · up to 3 linked targets':`Rank ${this.wiring} → ${this.wiring+1}: damage ${this.wiringDamage} → ${this.wiringDamage+WIRING_RULES.rankDamage}; targets ${this.wiringTargets} → ${3+Math.floor(this.wiring/2)}`});
    if(!sourceConsumed(this,'speed')&&this.speed<3)choices.push({id:'speed',name:'Spring Legs',description:`Movement ${Math.round(this.moveFactor*100)}% → ${Math.round((1+(this.speed+1)*.1)*unstableFactors(this.unstableId).move*100)}% of base`});
    if(!sourceConsumed(this,'health')&&this.health<3)choices.push({id:'health',name:'Thick Skin',description:`Max HP ${this.maxHp} → ${Math.round((120+this.health*20)*unstableFactors(this.unstableId).health)}; preserve health fraction`});
    if(this.attack<3)choices.push({id:'attack',name:'Hyper Nerves',description:`Attack frequency ${Math.round(this.attackFactor*100)}% → ${Math.round((1+(this.attack+1)*.15)*unstableFactors(this.unstableId).attack*100)}% of base`});
    if(this.fusionEnabled&&this.shock>0&&this.shock<5)choices.push({id:'shock',name:'Shock Bubbles',description:`Rank ${this.shock} → ${this.shock+1}: burst ${this.shockDamage} → ${this.shockDamage+6}; chain ${this.shockChainDamage} → ${this.shockChainDamage+3}`});
    if(this.fusionEnabled&&this.experimentalFusion&&this.slobber>0&&this.slobber<5)choices.push({id:'slobber',name:'Slobber Slapper',description:`Rank ${this.slobber} → ${this.slobber+1}: sweep damage ${this.slobberDamage} → ${this.slobberDamage+6}; goo ${this.slobberGooDamage} → ${this.slobberGooDamage+2}`});
    if(this.fusionEnabled&&this.experimentalFusion&&this.acid>0&&this.acid<5)choices.push({id:'acid',name:'Acid Pop',description:`Rank ${this.acid} → ${this.acid+1}: splash damage ${this.acidDamage} → ${this.acidDamage+ACID_RULES.rankDamage}`});
    if(this.fusionEnabled&&this.experimentalFusion&&this.handshake>0&&this.handshake<5)choices.push({id:'handshake',name:'Shocking Handshake',description:`Rank ${this.handshake} → ${this.handshake+1}: sweep ${this.handshakeDamage} → ${this.handshakeDamage+6}; chain ${this.handshakeChainDamage} → ${this.handshakeChainDamage+3}`});
    if(this.fusionEnabled&&this.experimentalFusion&&this.g08Fusion)for(const id of ['neural','kinetic','fortress'] as const)if(this[id]>0&&this[id]<5){const recipe=FUSION_CATALOG.find(q=>q.result===id)!;choices.push({id,name:recipe.name,description:`Rank ${this[id]} → ${this[id]+1}: strengthen ${id==='neural'?'projectile and chain':id==='kinetic'?'charged sweep (may break one incoming projectile)':'shield, autonomous pulse and break burst'}.${id==='neural'&&this.neural===4&&this.fusionCapstonesEnabled?' Execution Relay: direct projectile kills extend first chain hop to 135 and add one chain target.':id==='kinetic'&&this.kinetic===4&&this.fusionCapstonesEnabled?' Momentum Shockwave: at 75% movement charge or higher, extend sweep by 24 radius with half damage beyond the normal edge.':id==='fortress'&&this.fortress===4&&this.fusionCapstonesEnabled?' Bastion Pulse: at 75% shield capacity or higher, a pulse can intercept one incoming projectile even without a nearby enemy.':''}`});}
    if(this.evolutionEnabled)for(const id of EVOLUTION_IDS){const rule=EVOLUTION_CATALOG[id],rank=this[id];if(rank>=rule.maxRank||(rule.kind==='weapon'&&rank===0&&this.activeSlots>=MAX_ACTIVE_WEAPONS))continue;
      const next=rank+1,branch=this.specializationFor(id),weapon=id==='tendril'||id==='bone'?evolutionFootprint(id,next,branch,this.capstonesEnabled):null,shield=specializedMembrane(branch),regen=specializedRegeneration(branch),description=id==='tendril'?`${evolutionDamage(id,next,branch)} damage · ${Math.round(weapon!.halfAngle*360/Math.PI)}° sector · radius ${weapon!.radius} · up to ${weapon!.targets} enemies · may break one incoming projectile`:id==='bone'?`${evolutionDamage(id,next,branch)} damage · 360° burst · radius ${Number(weapon!.radius.toFixed(2))}${weapon!.capstone==='spike-ring'?` · outer ring beyond ${weapon!.innerRadius} deals ${CAPSTONE_RULES.boneOuterDamageFactor*100}% damage`:''} · may break one incoming projectile`:id==='membrane'?`${8+(next-1)*4+shield.capacityBonus} separate shield · recharge ${shield.rechargeRate}/s after 5s without hit`:`${next*.5*regen.rateFactor} HP/s after ${regen.delay}s without hit`;
      const options=this.specializationEnabled&&next===3&&!branch?specializationOptions(id):undefined;
      choices.push({id,name:rule.name,description:`Rank ${rank} → ${next}: ${description}.${options?' Choose one specialization; modifiers are scoped to this mutation.':''}`,...(options?{specializationOptions:options}:{})});}
    for(const id of enabledXpWeaponIds(this)){const q=XP_WEAPON_CATALOG[id],rank=this[id];if(rank<q.maxRank&&(rank>0||this.activeSlots<MAX_ACTIVE_WEAPONS))choices.push({id,name:q.name,description:q.description(rank)});}
    if(this.serratedTissueEnabled&&this.serratedTissue<SERRATED_RULES.maxRank&&(this.serratedTissue>0||this.slappy>0||this.slobber>0||this.handshake>0||this.kinetic>0||this.tendril>0||this.chitinBlades>0))choices.push({id:'serratedTissue',name:SERRATED_RULES.name,description:`Rank ${this.serratedTissue} → ${this.serratedTissue+1}: surviving enemies hit by physical melee attacks bleed for three ticks of ${serratedDamage(this.serratedTissue+1)} damage · first tick after .1s, then every .5s · maximum 12 targets · no stacking or refresh · XP only · no weapon slot.`});
    if(this.adaptiveMembraneEnabled&&this.adaptiveMembrane<ADAPTIVE_RULES.maxRank)choices.push({id:'adaptiveMembrane',name:ADAPTIVE_RULES.name,description:`Rank ${this.adaptiveMembrane} → ${this.adaptiveMembrane+1}: reduce repeated damage from the same known source by ${(this.adaptiveMembrane+1)*10}% within 12s · before shields · switching source resets adaptation · XP only · no weapon slot.`});
    return choices;
  }
  private prepare():void {
    if(this.current||this.xp<this.threshold)return;
    const choices=this.eligibleChoices();
    const order:UpgradeId[]=['spit','slappy','speed','health','attack','bubble','wiring'];
    if(this.fusionEnabled&&this.shock>0)order.push('shock');
    if(this.fusionEnabled&&this.experimentalFusion&&this.slobber>0)order.push('slobber');
    if(this.fusionEnabled&&this.experimentalFusion&&this.acid>0)order.push('acid');
    if(this.fusionEnabled&&this.experimentalFusion&&this.handshake>0)order.push('handshake');
    if(this.fusionEnabled&&this.experimentalFusion&&this.g08Fusion)for(const id of ['neural','kinetic','fortress'] as const)if(this[id]>0)order.push(id);
    order.push(...enabledXpWeaponIds(this));
    if(this.serratedTissueEnabled)order.push('serratedTissue');
    if(this.adaptiveMembraneEnabled)order.push('adaptiveMembrane');
    if(this.evolutionEnabled)order.push(...EVOLUTION_IDS);
    const start=(this.level-1)*3%order.length;
    const ordered=order.slice(start).concat(order.slice(0,start)).flatMap(id=>choices.filter(c=>c.id===id)).slice(0,3);
    // First earned offer only. Select from canonical eligibility; never grant a
    // weapon, rank, slot, recovery, or XP. The existing fusion/specialization
    // confirmation paths below retain precedence.
    if(this.starterOfferEnabled&&this.level===1){
      const baselineComplement=this.starterWeapon==='spit'?'wiring':'spit';
      const diverseComplement=STARTER_COMPLEMENTS[this.starterWeapon];
      const complement=this.starterOfferDiverseEnabled&&choices.some(c=>c.id===diverseComplement)?diverseComplement:baselineComplement;
      const preferred:UpgradeId[]=[this.starterWeapon,complement,'health'];
      const first:Upgrade[]=[];
      for(const id of preferred){
        const q=choices.find(c=>c.id===id);
        if(q&&!first.some(c=>c.id===id))first.push(q);
      }
      for(const q of ordered)if(first.length<3&&!first.some(c=>c.id===q.id))first.push(q);
      ordered.splice(0,ordered.length,...first);
    }
    const fusionOptions=this.availableFusions(),fusion=fusionOptions[0];
    if(fusion){
      ordered.splice(2);
      if(!ordered.length)ordered.push({id:'recover',name:'Take a Breather',description:'Keep both weapons; recover up to 15 HP.'});
      ordered.push(this.fusionChoice(fusion));
    }else if(ordered.length&&ordered.every(q=>!!q.specializationOptions)){
      ordered.splice(2);ordered.push({id:'recover',name:'Take a Breather',description:'Defer specialization; recover up to 15 HP.'});
    }
    if(!ordered.length)ordered.push({id:'recover',name:'Take a Breather',description:'Recover up to 15 HP (no additional effect at full health).'});
    this.current=Object.freeze({id:this.nextId++,level:this.level+1,choices:Object.freeze(ordered.map(c=>Object.freeze(c))),...(fusion?{fusionOptions}:{})});
  }
  accept(offerId:number,choice:UpgradeId,confirmed=false,recipe?:FusionPreview['recipe'],specialization?:SpecializationId):boolean {
    if(!this.current||this.current.id!==offerId||!this.current.choices.some(c=>c.id===choice))return false;
    // Validate the exact offered recipe again before touching XP or ranks.
    const selected=this.current.choices.find(c=>c.id===choice)!;
    if(choice!=='fusion'&&recipe!==undefined)return false;
    const currentChoice=this.eligibleChoices().find(q=>q.id===choice);
    if(selected.specializationOptions){if(!confirmed||!selected.specializationOptions.some(q=>q.id===specialization)||!currentChoice?.specializationOptions?.some(q=>q.id===specialization))return false;}
    else if(specialization!==undefined||currentChoice?.specializationOptions)return false;
    if(choice!=='fusion'&&choice!=='recover'&&!this.eligibleChoices().some(q=>q.id===choice))return false;
    let fusion:FusionPreview|null=null;
    if(choice==='fusion'){
      if(!this.fusionEnabled||confirmed!==true||!selected.fusion)return false;
      const offered=recipe===undefined?selected.fusion:this.current.fusionOptions?.find(f=>f.recipe===recipe);
      if(!offered)return false;
      fusion=resolveFusion(this,offered.inputs[0].id,offered.inputs[1].id,this.experimentalFusion,this.g08Fusion);
      if(!fusion||!sameFusion(offered,fusion))return false;
    }
    if(this.xp<this.threshold||!this.validBuild())return false;
    this.xp-=this.threshold;this.level++;
    this.applyMutation(choice,fusion,specialization);
    this.current=null;this.prepare();return true;
  }
  private applyMutation(choice:UpgradeId,fusion:FusionPreview|null,specialization?:SpecializationId):void {
    if(fusion){for(const input of fusion.inputs)this[input.id]=0;this[fusion.result.id]=fusion.result.rank;this.history.push(fusion);}
    if(choice==='adaptiveMembrane'){this.adaptiveMembrane++;return;}
    if(choice==='serratedTissue'){this.serratedTissue++;return;}
    if(isXpWeaponId(choice)){this[choice]++;return;}
    if(choice==='tendril'||choice==='bone'||choice==='membrane'||choice==='regeneration'){this[choice]++;if(specialization)this.branches[choice]=specialization;return;}
    if(choice==='spit')this.spit++;else if(choice==='slappy')this.slappy++;else if(choice==='bubble')this.bubble++;else if(choice==='wiring')this.wiring++;else if(choice==='shock')this.shock++;else if(choice==='slobber')this.slobber++;else if(choice==='acid')this.acid++;else if(choice==='handshake')this.handshake++;else if(choice==='neural')this.neural++;else if(choice==='kinetic')this.kinetic++;else if(choice==='fortress')this.fortress++;else if(choice==='attack')this.attack++;else if(choice==='speed')this.speed++;else if(choice==='health')this.health++;
  }
  /** Same eligibility as XP upgrades, without rotating the available catalog. */
  shopQuotes():readonly ShopQuote[] {
    if(this.cosmeticOnlyGold||this.current||this.xp>=this.threshold)return Object.freeze([]);
    if(!this.validBuild()||![this.attack,this.speed,this.health].every(n=>Number.isInteger(n)&&n>=0&&n<=3))return Object.freeze([]);
    const quotes:ShopQuote[]=this.eligibleChoices().filter(choice=>choice.id!=='adaptiveMembrane'&&choice.id!=='serratedTissue'&&!isXpWeaponId(choice.id)).map(choice=>{
      const id=choice.id as Exclude<ShopUpgradeId,'fusion'>,fromRank=this[id],toRank=fromRank+1;
      return Object.freeze({...choice,id,fromRank,toRank,cost:shopPrice(id,toRank)});
    });
    for(const fusion of this.availableFusions())quotes.push(Object.freeze({...this.fusionChoice(fusion),id:'fusion',fusion,fromRank:0,toRank:fusion.result.rank,cost:shopPrice('fusion',fusion.result.rank)}));
    return Object.freeze(quotes);
  }
  /** Synchronous transaction: revalidate the quote before debit; no callbacks between debit and mutation. */
  purchaseGold(wallet:GoldWallet,quote:ShopQuote,confirmed=false,specialization?:SpecializationId):boolean {
    if(this.cosmeticOnlyGold||!quote)return false;
    const current=this.shopQuotes().find(q=>q.id===quote.id&&(q.id!=='fusion'||sameFusion(q.fusion!,quote.fusion)));
    if(!current||current.cost!==quote.cost||current.fromRank!==quote.fromRank||current.toRank!==quote.toRank)return false;
    if(current.fusion&&(confirmed!==true||!quote.fusion||!sameFusion(current.fusion,quote.fusion)))return false;
    if(current.specializationOptions){if(!confirmed||!validSpecialization(current.id,specialization)||!quote.specializationOptions?.some(q=>q.id===specialization)||!current.specializationOptions.some(q=>q.id===specialization))return false;}
    else if(specialization!==undefined||quote.specializationOptions)return false;
    if(!wallet.spend(current.cost))return false;
    this.applyMutation(current.id,current.fusion??null,specialization);
    return true;
  }
}
