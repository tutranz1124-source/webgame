import {HORN_RULES,hornStats} from './bioelectric-horn.ts';
import {TOXIC_GLAND_RULES,toxicStats} from './toxic-glands.ts';
import {CHITIN_RULES,chitinStats} from './chitin-blades.ts';
import {PARASITE_RULES,parasiteDamage} from './parasite-seeds.ts';
import {ACID_TRAIL_RULES,acidTrailStats} from './acid-trail.ts';
import {specializationOptions,validSpecialization,validSpecializations,specializedMembrane,specializedRegeneration,type SpecializationId,type SpecializableId,type SpecializationSnapshot} from './specialization.ts';
import {EVOLUTION_CATALOG,EVOLUTION_IDS,evolutionDamage,evolutionFootprint,CAPSTONE_RULES,type EvolutionId} from './evolution.ts';
import { activeWeaponSlots, MAX_ACTIVE_WEAPONS, sourceConsumed, validFusionRanks, resolveFusion, sameFusion, type FusionPreview, FUSION_CATALOG } from './fusion.ts';

import { unstableFactors, isUnstableId, type UnstableId } from './unstable.ts';
import { shopPrice, type ShopQuote, type ShopUpgradeId } from './evolution-shop.ts';
import type { GoldWallet } from './gold-economy.ts';

export type UpgradeId = EvolutionId | 'acidTrail' | 'parasiteSeeds' | 'chitinBlades' | 'toxicGlands' | 'bioelectricHorn' | 'spit' | 'slappy' | 'bubble' | 'wiring' | 'fusion' | 'shock' | 'slobber' | 'acid' | 'handshake' | 'neural' | 'kinetic' | 'fortress' | 'attack' | 'speed' | 'health' | 'recover';
export type Upgrade = Readonly<{id:UpgradeId;name:string;description:string;fusion?:FusionPreview;specializationOptions?:readonly Readonly<{id:SpecializationId;name:string;description:string}>[]}>;
export type Offer = Readonly<{id:number;level:number;choices:ReadonlyArray<Upgrade>;fusionOptions?:readonly FusionPreview[]}>;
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
  acidTrail=0;
  readonly acidTrailEnabled:boolean;
  parasiteSeeds=0;
  readonly parasiteSeedsEnabled:boolean;
  chitinBlades=0;
  readonly chitinBladesEnabled:boolean;
  toxicGlands=0;
  readonly toxicGlandsEnabled:boolean;
  bioelectricHorn=0;
  readonly bioelectricHornEnabled:boolean;
  readonly evolutionEnabled:boolean;
  readonly specializationEnabled:boolean;
  readonly capstonesEnabled:boolean;
  readonly fusionCapstonesEnabled:boolean;
  get neuralRelayEnabled():boolean{return this.fusionCapstonesEnabled&&this.neural===5;}
  private branches:Partial<Record<SpecializableId,SpecializationId>>={};
  get specializations():SpecializationSnapshot{return Object.freeze({...this.branches});}
  specializationFor(id:SpecializableId):SpecializationId|undefined{return this.specializationEnabled&&this[id]>=3?this.branches[id]:undefined;}
  private validBuild():boolean{return (this.acidTrailEnabled||this.acidTrail===0)&&(this.parasiteSeedsEnabled||this.parasiteSeeds===0)&&(this.chitinBladesEnabled||this.chitinBlades===0)&&(this.toxicGlandsEnabled||this.toxicGlands===0)&&(this.bioelectricHornEnabled||this.bioelectricHorn===0)&&validFusionRanks(this)&&validSpecializations(this.branches,this)&&(!this.specializationEnabled||this.evolutionEnabled);}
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
  constructor(fusionEnabled=false,experimentalFusion=false,g08Fusion=false,evolutionEnabled=false,specializationEnabled=false,capstonesEnabled=false,fusionCapstonesEnabled=false,acidTrailEnabled=false,parasiteSeedsEnabled=false,chitinBladesEnabled=false,toxicGlandsEnabled=false,bioelectricHornEnabled=false){this.bioelectricHornEnabled=evolutionEnabled&&bioelectricHornEnabled===true;this.toxicGlandsEnabled=evolutionEnabled&&toxicGlandsEnabled===true;this.chitinBladesEnabled=evolutionEnabled&&chitinBladesEnabled===true;this.parasiteSeedsEnabled=evolutionEnabled&&parasiteSeedsEnabled===true;this.acidTrailEnabled=evolutionEnabled&&acidTrailEnabled===true;this.fusionCapstonesEnabled=fusionEnabled&&experimentalFusion&&g08Fusion&&fusionCapstonesEnabled===true;this.evolutionEnabled=evolutionEnabled;this.capstonesEnabled=evolutionEnabled&&capstonesEnabled===true;this.specializationEnabled=evolutionEnabled&&specializationEnabled;this.g08Fusion=g08Fusion;this.fusionEnabled=fusionEnabled;this.experimentalFusion=experimentalFusion;}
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
  get bubbleDamage():number {return BUBBLE_RULES.damage+Math.max(0,this.bubble-1)*BUBBLE_RULES.rankDamage;}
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
    if(!sourceConsumed(this,'bubble')&&this.bubble<5&&(this.bubble>0||this.activeSlots<MAX_ACTIVE_WEAPONS))choices.push({id:'bubble',name:'Bubble Gut',description:this.bubble===0?'New weapon · 18 damage · area burst on contact or expiry':`Rank ${this.bubble} → ${this.bubble+1}: burst damage ${this.bubbleDamage} → ${this.bubbleDamage+BUBBLE_RULES.rankDamage}`});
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
    if(this.acidTrailEnabled&&this.acidTrail<ACID_TRAIL_RULES.maxRank&&(this.acidTrail>0||this.activeSlots<MAX_ACTIVE_WEAPONS)){const next=this.acidTrail+1,s=acidTrailStats(next);choices.push({id:'acidTrail',name:ACID_TRAIL_RULES.name,description:`Rank ${this.acidTrail} → ${next}: persistent pools · ${s.damage} damage every ${ACID_TRAIL_RULES.tickInterval}s · radius ${s.radius} · lasts ${ACID_TRAIL_RULES.lifetime}s · overlapping pools do not stack · XP only.`});}
    if(this.parasiteSeedsEnabled&&this.parasiteSeeds<PARASITE_RULES.maxRank&&(this.parasiteSeeds>0||this.activeSlots<MAX_ACTIVE_WEAPONS)){const next=this.parasiteSeeds+1;choices.push({id:'parasiteSeeds',name:PARASITE_RULES.name,description:`Rank ${this.parasiteSeeds} → ${next}: attach to a nearby enemy · ${parasiteDamage(next)} damage after ${PARASITE_RULES.delay}s · may infect one nearby enemy for 60% damage · no further spread · XP only.`});}
    if(this.chitinBladesEnabled&&this.chitinBlades<CHITIN_RULES.maxRank&&(this.chitinBlades>0||this.activeSlots<MAX_ACTIVE_WEAPONS)){const next=this.chitinBlades+1,s=chitinStats(next);choices.push({id:'chitinBlades',name:CHITIN_RULES.name,description:`Rank ${this.chitinBlades} → ${next}: ${s.count} orbiting blades · ${s.damage} contact damage · orbit radius ${s.radius} · shared ${CHITIN_RULES.contactCooldown}s per-enemy hit cooldown · XP only.`});}
    if(this.toxicGlandsEnabled&&this.toxicGlands<TOXIC_GLAND_RULES.maxRank&&(this.toxicGlands>0||this.activeSlots<MAX_ACTIVE_WEAPONS)){const next=this.toxicGlands+1,s=toxicStats(next);choices.push({id:'toxicGlands',name:TOXIC_GLAND_RULES.name,description:`Rank ${this.toxicGlands} → ${next}: cloud radius ${s.radius} · three poison ticks of ${s.damage} damage every .6s · maximum 12 poisoned enemies · no stacking or refresh while poisoned · XP only.`});}
    if(this.bioelectricHornEnabled&&this.bioelectricHorn<HORN_RULES.maxRank&&(this.bioelectricHorn>0||this.activeSlots<MAX_ACTIVE_WEAPONS)){const next=this.bioelectricHorn+1,s=hornStats(next);choices.push({id:'bioelectricHorn',name:HORN_RULES.name,description:`Rank ${this.bioelectricHorn} → ${next}: directional electrical discharge · ${s.damage} damage per target · length ${s.length} · up to three targets in one line · XP only.`});}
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
    if(this.acidTrailEnabled)order.push('acidTrail');
    if(this.parasiteSeedsEnabled)order.push('parasiteSeeds');
    if(this.chitinBladesEnabled)order.push('chitinBlades');
    if(this.toxicGlandsEnabled)order.push('toxicGlands');
    if(this.bioelectricHornEnabled)order.push('bioelectricHorn');
    if(this.evolutionEnabled)order.push(...EVOLUTION_IDS);
    const start=(this.level-1)*3%order.length;
    const ordered=order.slice(start).concat(order.slice(0,start)).flatMap(id=>choices.filter(c=>c.id===id)).slice(0,3);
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
    if(choice==='bioelectricHorn'){this.bioelectricHorn++;return;}
    if(choice==='toxicGlands'){this.toxicGlands++;return;}
    if(choice==='chitinBlades'){this.chitinBlades++;return;}
    if(choice==='parasiteSeeds'){this.parasiteSeeds++;return;}
    if(choice==='acidTrail'){this.acidTrail++;return;}
    if(choice==='tendril'||choice==='bone'||choice==='membrane'||choice==='regeneration'){this[choice]++;if(specialization)this.branches[choice]=specialization;return;}
    if(choice==='spit')this.spit++;else if(choice==='slappy')this.slappy++;else if(choice==='bubble')this.bubble++;else if(choice==='wiring')this.wiring++;else if(choice==='shock')this.shock++;else if(choice==='slobber')this.slobber++;else if(choice==='acid')this.acid++;else if(choice==='handshake')this.handshake++;else if(choice==='neural')this.neural++;else if(choice==='kinetic')this.kinetic++;else if(choice==='fortress')this.fortress++;else if(choice==='attack')this.attack++;else if(choice==='speed')this.speed++;else if(choice==='health')this.health++;
  }
  /** Same eligibility as XP upgrades, without rotating the available catalog. */
  shopQuotes():readonly ShopQuote[] {
    if(this.current||this.xp>=this.threshold)return Object.freeze([]);
    if(!this.validBuild()||![this.attack,this.speed,this.health].every(n=>Number.isInteger(n)&&n>=0&&n<=3))return Object.freeze([]);
    const quotes:ShopQuote[]=this.eligibleChoices().filter(choice=>choice.id!=='acidTrail'&&choice.id!=='parasiteSeeds'&&choice.id!=='chitinBlades'&&choice.id!=='toxicGlands'&&choice.id!=='bioelectricHorn').map(choice=>{
      const id=choice.id as Exclude<ShopUpgradeId,'fusion'>,fromRank=this[id],toRank=fromRank+1;
      return Object.freeze({...choice,id,fromRank,toRank,cost:shopPrice(id,toRank)});
    });
    for(const fusion of this.availableFusions())quotes.push(Object.freeze({...this.fusionChoice(fusion),id:'fusion',fusion,fromRank:0,toRank:fusion.result.rank,cost:shopPrice('fusion',fusion.result.rank)}));
    return Object.freeze(quotes);
  }
  /** Synchronous transaction: revalidate the quote before debit; no callbacks between debit and mutation. */
  purchaseGold(wallet:GoldWallet,quote:ShopQuote,confirmed=false,specialization?:SpecializationId):boolean {
    if(!quote)return false;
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
