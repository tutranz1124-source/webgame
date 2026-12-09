import { activeWeaponSlots, MAX_ACTIVE_WEAPONS, resolveFusion, sameFusion, weaponAvailable, validFusionBuild, type FusionPreview, type FusionRecipeId, FUSION_CATALOG } from './fusion.ts';

import { unstableFactors, isUnstableId, type UnstableId } from './unstable.ts';
import { shopPrice, type ShopQuote, type ShopUpgradeId } from './evolution-shop.ts';
import type { GoldWallet } from './gold-economy.ts';

export type UpgradeId = 'spit' | 'slappy' | 'bubble' | 'wiring' | 'fusion' | 'shock' | 'slobber' | 'neural' | 'kinetic' | 'fortress' | 'attack' | 'speed' | 'health' | 'recover';
export type Upgrade = Readonly<{id:UpgradeId;name:string;description:string;fusion?:FusionPreview}>;
export type Offer = Readonly<{id:number;level:number;choices:ReadonlyArray<Upgrade>}>;
export const BUBBLE_RULES = Object.freeze({damage:18,rankDamage:5,interval:1.7,speed:70,life:2.4,contact:18,radius:62,range:300,cap:12});
export const WIRING_RULES = Object.freeze({damage:11,rankDamage:4,interval:1.35,range:200,hop:90,visualLife:.18});
export const SHOCK_RULES = Object.freeze({damage:22,rankDamage:6,chainDamage:10,chainRankDamage:3,interval:1.55,speed:85,radius:66});
export const SLOBBER_RULES=Object.freeze({damage:18,rankDamage:6,gooDamage:5,gooRankDamage:2,interval:1.2,range:78,fanAngle:Math.PI/8,projectiles:3,tip:24,speed:300,life:.45});
export const NEURAL_RULES=Object.freeze({damage:16,rankDamage:5,chainDamage:8,chainRankDamage:3,interval:.65,targets:2,hop:90});
export class Progression {
  level = 1;
  xp = 0;
  spit = 1;
  slappy = 0;
  bubble = 0;
  wiring = 0;
  shock = 0;
  slobber = 0;
  neural = 0;
  kinetic = 0;
  fortress = 0;
  private readonly passiveFusionEnabled:boolean;
  private readonly neuralEnabled:boolean;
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
  constructor(fusionEnabled=false,experimentalFusion=false,neuralEnabled=false,passiveFusionEnabled=false){this.fusionEnabled=fusionEnabled;this.experimentalFusion=experimentalFusion;this.neuralEnabled=neuralEnabled;this.passiveFusionEnabled=passiveFusionEnabled;}
  get fusionHistory():ReadonlyArray<FusionPreview>{return Object.freeze([...this.history]);}
  attack = 0;
  speed = 0;
  health = 0;
  private nextId = 1;
  private current: Offer | null = null;
  get threshold():number {return 4+(this.level-1)*2;}
  get offer():Offer|null {return this.current;}
  get damage():number {return 10+(this.spit-1)*4;}
  get neuralDamage():number{return NEURAL_RULES.damage+Math.max(0,this.neural-1)*NEURAL_RULES.rankDamage;}
  get neuralChainDamage():number{return NEURAL_RULES.chainDamage+Math.max(0,this.neural-1)*NEURAL_RULES.chainRankDamage;}
  get neuralTargets():number{return NEURAL_RULES.targets+Math.floor(Math.max(0,this.neural-1)/2);}
  get activeSlots():number {return activeWeaponSlots(this);}
  get bubbleDamage():number {return BUBBLE_RULES.damage+Math.max(0,this.bubble-1)*BUBBLE_RULES.rankDamage;}
  get wiringDamage():number {return WIRING_RULES.damage+Math.max(0,this.wiring-1)*WIRING_RULES.rankDamage;}
  get wiringTargets():number {return 3+Math.floor(Math.max(0,this.wiring-1)/2);}
  get shockDamage():number {return SHOCK_RULES.damage+Math.max(0,this.shock-1)*SHOCK_RULES.rankDamage;}
  get shockChainDamage():number {return SHOCK_RULES.chainDamage+Math.max(0,this.shock-1)*SHOCK_RULES.chainRankDamage;}
  get shockTargets():number {return 3+Math.floor(Math.max(0,this.shock-1)/2);}
  get attackFactor():number {return (1+this.attack*.15)*unstableFactors(this.unstableId).attack;}
  get slobberDamage():number {return SLOBBER_RULES.damage+Math.max(0,this.slobber-1)*SLOBBER_RULES.rankDamage;}
  get slobberGooDamage():number {return SLOBBER_RULES.gooDamage+Math.max(0,this.slobber-1)*SLOBBER_RULES.gooRankDamage;}
  private fusionPreference:FusionRecipeId|null=null;
  get preferredFusion(){return this.fusionPreference;}
  /** Preference changes future offers only, never an already issued XP or shop quote. */
  setFusionPreference(id:FusionRecipeId|null):boolean {
    if(id!==null&&!FUSION_CATALOG.some(r=>r.recipe===id))return false;
    this.fusionPreference=id;return true;
  }
  private availableFusion():FusionPreview|null {
    if(!this.fusionEnabled)return null;
    const preferred=FUSION_CATALOG.find(r=>r.recipe===this.fusionPreference);
    const recipes=preferred?[preferred,...FUSION_CATALOG.filter(r=>r!==preferred)]:FUSION_CATALOG;
    for(const r of recipes){const f=resolveFusion(this,r.inputs[0],r.inputs[1],this.experimentalFusion,this.neuralEnabled,this.passiveFusionEnabled);if(f)return f;}
    return null;
  }
  private fusionChoice(fusion:FusionPreview):Upgrade {
    const recipe=FUSION_CATALOG.find(r=>r.recipe===fusion.recipe)!;
    const inputs=fusion.inputs.map(i=>i.id+' '+i.rank).join(' + ');
    return {id:'fusion',name:recipe.name,description:`Consume ${inputs}; gain ${recipe.name} ${fusion.result.rank}; ${fusion.slotsAfter<fusion.slotsBefore?'free 1 weapon slot':'weapon slots unchanged; consumed passive bonus retained'}. ${fusion.recipe==='shock-bubbles'?'Charged bubbles burst then chain.':fusion.recipe==='slobber-slapper'?'Sweeping limb ejects a three-shot goo fan.':fusion.recipe==='neural-venom'?'Neural projectile chains on impact.':fusion.recipe==='kinetic-slam'?'Movement charges a stronger sweep.':'Regenerating shield releases a burst when broken.'}`,fusion};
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
    if(weaponAvailable(this,'spit')&&this.spit<5&&(this.spit>0||this.activeSlots<MAX_ACTIVE_WEAPONS))choices.push({id:'spit',name:'Spit Gland',description:`Rank ${this.spit} → ${this.spit+1}: damage ${this.damage} → ${this.damage+4}`});
    if(weaponAvailable(this,'slappy')&&this.slappy<5&&(this.slappy>0||this.activeSlots<MAX_ACTIVE_WEAPONS))choices.push({id:'slappy',name:'Slappy Arm',description:this.slappy===0?'New weapon · 12 damage · 120° sweep · 1.2s base interval':`Rank ${this.slappy} → ${this.slappy+1}: damage ${this.slapDamage} → ${this.slapDamage+6}`});
    if(weaponAvailable(this,'bubble')&&this.bubble<5&&(this.bubble>0||this.activeSlots<MAX_ACTIVE_WEAPONS))choices.push({id:'bubble',name:'Bubble Gut',description:this.bubble===0?'New weapon · 18 damage · area burst on contact or expiry':`Rank ${this.bubble} → ${this.bubble+1}: burst damage ${this.bubbleDamage} → ${this.bubbleDamage+BUBBLE_RULES.rankDamage}`});
    if(weaponAvailable(this,'wiring')&&this.wiring<5&&(this.wiring>0||this.activeSlots<MAX_ACTIVE_WEAPONS))choices.push({id:'wiring',name:'Bad Wiring',description:this.wiring===0?'New weapon · 11 damage · up to 3 linked targets':`Rank ${this.wiring} → ${this.wiring+1}: damage ${this.wiringDamage} → ${this.wiringDamage+WIRING_RULES.rankDamage}; targets ${this.wiringTargets} → ${3+Math.floor(this.wiring/2)}`});
    if(weaponAvailable(this,'speed')&&this.speed<3)choices.push({id:'speed',name:'Spring Legs',description:`Movement ${Math.round(this.moveFactor*100)}% → ${Math.round((1+(this.speed+1)*.1)*unstableFactors(this.unstableId).move*100)}% of base`});
    if(weaponAvailable(this,'health')&&this.health<3)choices.push({id:'health',name:'Thick Skin',description:`Max HP ${this.maxHp} → ${Math.round((120+this.health*20)*unstableFactors(this.unstableId).health)}; preserve health fraction`});
    if(this.attack<3)choices.push({id:'attack',name:'Hyper Nerves',description:`Attack frequency ${Math.round(this.attackFactor*100)}% → ${Math.round((1+(this.attack+1)*.15)*unstableFactors(this.unstableId).attack*100)}% of base`});
    if(this.fusionEnabled&&this.shock>0&&this.shock<5)choices.push({id:'shock',name:'Shock Bubbles',description:`Rank ${this.shock} → ${this.shock+1}: burst ${this.shockDamage} → ${this.shockDamage+6}; chain ${this.shockChainDamage} → ${this.shockChainDamage+3}`});
    if(this.fusionEnabled&&this.experimentalFusion&&this.slobber>0&&this.slobber<5)choices.push({id:'slobber',name:'Slobber Slapper',description:`Rank ${this.slobber} → ${this.slobber+1}: sweep damage ${this.slobberDamage} → ${this.slobberDamage+6}; goo ${this.slobberGooDamage} → ${this.slobberGooDamage+2}`});
    if(this.fusionEnabled&&this.neuralEnabled&&this.neural>0&&this.neural<5)choices.push({id:'neural',name:'Neural Venom',description:`Rank ${this.neural} → ${this.neural+1}: impact ${this.neuralDamage} → ${this.neuralDamage+NEURAL_RULES.rankDamage}; chain ${this.neuralChainDamage} → ${this.neuralChainDamage+NEURAL_RULES.chainRankDamage}`});
    if(this.fusionEnabled&&this.passiveFusionEnabled)for(const id of ['kinetic','fortress'] as const)if(this[id]>0&&this[id]<5)choices.push({id,name:id==='kinetic'?'Kinetic Slam':'Living Fortress',description:`Rank ${this[id]} → ${this[id]+1}: strengthen ${id==='kinetic'?'charged sweep':'shield and break burst'}`});
    return choices;
  }
  private prepare():void {
    if(this.current||this.xp<this.threshold)return;
    const choices=this.eligibleChoices();
    const order:UpgradeId[]=['spit','slappy','speed','health','attack','bubble','wiring'];
    if(this.fusionEnabled&&this.shock>0)order.push('shock');
    if(this.fusionEnabled&&this.experimentalFusion&&this.slobber>0)order.push('slobber');
    if(this.fusionEnabled&&this.neuralEnabled&&this.neural>0)order.push('neural');
    if(this.fusionEnabled&&this.passiveFusionEnabled){if(this.kinetic>0)order.push('kinetic');if(this.fortress>0)order.push('fortress');}
    const start=(this.level-1)*3%order.length;
    const ordered=order.slice(start).concat(order.slice(0,start)).flatMap(id=>choices.filter(c=>c.id===id)).slice(0,3);
    const fusion=this.availableFusion();
    if(fusion){
      ordered.splice(2);
      if(!ordered.length)ordered.push({id:'recover',name:'Take a Breather',description:'Keep both weapons; recover up to 15 HP.'});
      ordered.push(this.fusionChoice(fusion));
    }
    if(!ordered.length)ordered.push({id:'recover',name:'Take a Breather',description:'Recover up to 15 HP (no additional effect at full health).'});
    this.current=Object.freeze({id:this.nextId++,level:this.level+1,choices:Object.freeze(ordered.map(c=>Object.freeze(c)))});
  }
  accept(offerId:number,choice:UpgradeId,confirmed=false):boolean {
    if(!this.current||this.current.id!==offerId||!this.current.choices.some(c=>c.id===choice))return false;
    // Validate the exact offered recipe again before touching XP or ranks.
    const selected=this.current.choices.find(c=>c.id===choice)!;
    let fusion:FusionPreview|null=null;
    if(choice==='fusion'){
      if(!this.fusionEnabled||!confirmed||!selected.fusion)return false;
      fusion=resolveFusion(this,selected.fusion.inputs[0].id,selected.fusion.inputs[1].id,this.experimentalFusion,this.neuralEnabled,this.passiveFusionEnabled);
      if(!fusion||!sameFusion(selected.fusion,fusion))return false;
    }
    if(choice!=='fusion'&&choice!=='recover'&&!this.eligibleChoices().some(c=>c.id===choice))return false;
    if(this.xp<this.threshold)return false;
    this.xp-=this.threshold;this.level++;
    this.applyMutation(choice,fusion);
    this.current=null;this.prepare();return true;
  }
  private applyMutation(choice:UpgradeId,fusion:FusionPreview|null):void {
    if(fusion){for(const input of fusion.inputs)this[input.id]=0;this[fusion.result.id]=fusion.result.rank;this.history.push(fusion);}
    if(choice==='spit')this.spit++;else if(choice==='slappy')this.slappy++;else if(choice==='bubble')this.bubble++;else if(choice==='wiring')this.wiring++;else if(choice==='shock')this.shock++;else if(choice==='slobber')this.slobber++;else if(choice==='neural')this.neural++;else if(choice==='kinetic')this.kinetic++;else if(choice==='fortress')this.fortress++;else if(choice==='attack')this.attack++;else if(choice==='speed')this.speed++;else if(choice==='health')this.health++;
  }
  /** Same eligibility as XP upgrades, without rotating the available catalog. */
  shopQuotes():readonly ShopQuote[] {
    if(this.current||this.xp>=this.threshold)return Object.freeze([]);
    if(!validFusionBuild(this)||![this.attack,this.speed,this.health].every(n=>Number.isInteger(n)&&n>=0&&n<=3))return Object.freeze([]);
    const quotes:ShopQuote[]=this.eligibleChoices().map(choice=>{
      const id=choice.id as Exclude<ShopUpgradeId,'fusion'>,fromRank=this[id],toRank=fromRank+1;
      return Object.freeze({...choice,id,fromRank,toRank,cost:shopPrice(id,toRank)});
    });
    const fusion=this.availableFusion();
    if(fusion)quotes.push(Object.freeze({...this.fusionChoice(fusion),id:'fusion',fusion,fromRank:0,toRank:fusion.result.rank,cost:shopPrice('fusion',fusion.result.rank)}));
    return Object.freeze(quotes);
  }
  /** Synchronous transaction: revalidate the quote before debit; no callbacks between debit and mutation. */
  purchaseGold(wallet:GoldWallet,quote:ShopQuote,confirmed=false):boolean {
    if(!quote)return false;
    const current=this.shopQuotes().find(q=>q.id===quote.id);
    if(!current||current.cost!==quote.cost||current.fromRank!==quote.fromRank||current.toRank!==quote.toRank)return false;
    if(current.fusion&&(!confirmed||!quote.fusion||!sameFusion(current.fusion,quote.fusion)))return false;
    if(!wallet.spend(current.cost))return false;
    this.applyMutation(current.id,current.fusion??null);
    return true;
  }
}
