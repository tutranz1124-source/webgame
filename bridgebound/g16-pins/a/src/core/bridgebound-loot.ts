// G26/G36/G48/G50/G52/G54–G102: deterministic run-local gear, Legendary/Mythic crafting, Gear Awakening, Align Set, Craft Weakest, Batch Awaken, Salvage tiers & dual-stat Overdrive sets.
import {saveRecord,saveInt,saveBool,saveEnum,ENDLESS_MAX_STAGE} from './bridgebound-checkpoint.ts';
export const LOOT_SLOTS=['weapon','head','body','hands','feet','ring','amulet'] as const;
export type LootSlot=typeof LOOT_SLOTS[number];
export const LOOT_RARITIES=['Common','Uncommon','Rare','Epic','Legendary','Mythic'] as const;
export type LootStat='attack'|'hp'|'armor'|'regen'|'gold'|'art'|'dash';
const stats:Record<LootSlot,LootStat>={weapon:'attack',head:'hp',body:'armor',hands:'art',feet:'dash',ring:'gold',amulet:'regen'};
const names:Record<LootSlot,string>={weapon:'Edge',head:'Helm',body:'Plate',hands:'Grips',feet:'Boots',ring:'Ring',amulet:'Amulet'};
const values:Record<LootStat,number>={attack:2,hp:10,armor:1,regen:1,gold:3,art:2,dash:8};
export const LOOT_AFFIXES={fierce:{name:'Fierce',stat:'attack',value:8},stout:{name:'Stout',stat:'hp',value:40},resolute:{name:'Resolute',stat:'armor',value:4},restoring:{name:'Restoring',stat:'regen',value:4},prosperous:{name:'Prosperous',stat:'gold',value:12},arcane:{name:'Arcane',stat:'art',value:8}} as const;
export type LootAffix=keyof typeof LOOT_AFFIXES;
const affixIds=Object.keys(LOOT_AFFIXES) as LootAffix[];
export type LootItem=Readonly<{id:number;slot:LootSlot;rarity:number;stage:number;rank:number;affix?:LootAffix}>;
export type GearPolicy='balanced'|'assault'|'bulwark'|'fortune';
const gearPolicies=['balanced','assault','bulwark','fortune'] as const;
export const LOOT_SETS={
 assault:{name:'Warborn',affixes:['fierce','arcane'],stat:'attack',value:12,overdriveStat:'art',overdriveValue:12},
 bulwark:{name:'Iron Sentinel',affixes:['stout','resolute','restoring'],stat:'armor',value:5,overdriveStat:'regen',overdriveValue:6},
 fortune:{name:'Golden Covenant',affixes:['prosperous'],stat:'gold',value:20,overdriveStat:'dash',overdriveValue:25}
} as const;
const setIds=Object.keys(LOOT_SETS) as (keyof typeof LOOT_SETS)[];
export const REFORGE_COST=35;
export const AWAKEN_COST=50;
export const IMBUE_COST=40;
export const LOOT_RUNES={
 ember:{id:'ember',code:'E',name:'Ember Rune',description:'+12% attack & art scaling'},
 bastion:{id:'bastion',code:'B',name:'Bastion Rune',description:'+15% HP, armor, regen & poise break scaling'},
 avarice:{id:'avarice',code:'A',name:'Avarice Rune',description:'+18% gold & dash scaling'}
} as const;
export type LootRune=keyof typeof LOOT_RUNES;
const runeIds=Object.keys(LOOT_RUNES) as LootRune[];
export const LOOT_RUNEWORDS={
 molten_greed:{id:'molten_greed',name:'Molten Greed',recipe:'2x Ember + 1x Avarice',requires:{ember:2,bastion:0,avarice:1},description:'Gilded Crawlers & Bosses drop bonus materials and explode on death.'},
 iron_tempest:{id:'iron_tempest',name:'Iron Tempest',recipe:'2x Bastion + 1x Ember',requires:{ember:1,bastion:2,avarice:0},description:'Timed Counters trigger an automatic chain lightning arc.'},
 golden_sentinel:{id:'golden_sentinel',name:'Golden Sentinel',recipe:'2x Avarice + 1x Bastion',requires:{ember:0,bastion:1,avarice:2},description:'+25% gold/min while above 70% HP.'}
} as const;
export type RunewordId=keyof typeof LOOT_RUNEWORDS;
const runewordIds=Object.keys(LOOT_RUNEWORDS) as RunewordId[];
export type LootCommand=Readonly<{imbue?:Readonly<{slot:LootSlot;rune:LootRune}>;lock?:number;gearPolicy?:GearPolicy;reforge?:Readonly<{id:number;affix:LootAffix}>;awaken?:number;awakenAll?:boolean;alignSet?:boolean;craftWeakest?:boolean;salvageUnlocked?:boolean;salvageBelowEpic?:boolean;salvageBelowLegendary?:boolean;salvageBelowMythic?:boolean;salvageOffSet?:boolean;salvageUnaffixed?:boolean;salvageDuplicates?:boolean;salvageWeakAffix?:boolean;salvageLowRank?:boolean;salvageLowStage?:boolean;salvageUnfavored?:boolean;salvageUnawakened?:boolean;salvageUnfavoredLegendary?:boolean;salvageUnfavoredEpic?:boolean;salvageUnalignedMythic?:boolean;salvageUnfavoredLowRank?:boolean;salvageUnfavoredLowStage?:boolean;salvageUnfavoredWeakAffix?:boolean;salvageUnfavoredBelowEpic?:boolean;salvageUnfavoredBelowLegendary?:boolean;salvageUnfavoredBelowMythic?:boolean;salvageUnalignedEpicLeg?:boolean;salvageUnfavoredHighRank?:boolean;salvageUnfavoredLowStageRank?:boolean;salvageUnfavoredLowStageWeakAffix?:boolean;salvageUnfavoredHighStage?:boolean;salvageUnfavoredLowRankWeakAffix?:boolean;salvageUnfavoredHighRankWeakAffix?:boolean;salvageUnfavoredLowStageHighRank?:boolean;salvageUnfavoredLowStageStrongAffix?:boolean;salvageUnfavoredHighStageHighRank?:boolean;salvageUnfavoredHighStageWeakAffix?:boolean;salvageUnfavoredHighStageStrongAffix?:boolean;salvageUnfavoredHighStageLowRank?:boolean;salvageUnfavoredHighRankStrongAffix?:boolean;salvageUnfavoredLowRankStrongAffix?:boolean;salvageUnfavoredBelowEpicLowRank?:boolean;salvageUnfavoredBelowEpicHighRank?:boolean;salvageUnfavoredBelowLegendaryLowRank?:boolean;salvageUnfavoredBelowLegendaryHighRank?:boolean;salvageUnfavoredBelowMythicLowRank?:boolean;salvageUnfavoredBelowMythicHighRank?:boolean;salvageUnfavoredBelowEpicUnaffixed?:boolean;salvageUnfavoredBelowLegendaryUnaffixed?:boolean;salvageUnfavoredBelowMythicUnaffixed?:boolean;salvageUnfavoredBelowEpicWeakAffix?:boolean;salvageUnfavoredBelowLegendaryWeakAffix?:boolean;salvageUnfavoredBelowMythicWeakAffix?:boolean;upgradeEquipped?:boolean;craftMissing?:boolean;equip?:number;salvage?:number;upgrade?:number;craft?:LootSlot;autoEquip?:boolean;autoSalvage?:boolean}>;
export type LootEvent=
 | {kind:'lootDropped';item:LootItem}
 | {kind:'lootEquipped';itemId:number;slot:LootSlot}
 | {kind:'lootSalvaged';itemId:number;materials:number}
 | {kind:'lootUpgraded';itemId:number;rank:number;cost:number}
 | {kind:'lootCrafted';item:LootItem;cost:number}
 | {kind:'lootLocked';itemId:number;locked:boolean}
 | {kind:'lootReforged';itemId:number;affix:LootAffix;cost:number}
 | {kind:'lootAwakened';itemId:number;rarity:number;cost:number}
 | {kind:'lootImbued';slot:LootSlot;rune:LootRune;cost:number;runewords:readonly RunewordId[]}
 | {kind:'lootPolicy';policy:GearPolicy}
 | {kind:'lootInventoryFull';actorId:number};
export const LOOT_CONFIG=Object.freeze({inventoryCap:48,rankCap:5,materialCap:100000,craftCost:20});
function mix(n:number){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;}
export function lootPower(i:LootItem){return 1+i.rarity+Math.floor((i.stage-1)/8)+i.rank;}
export function lootValue(i:LootItem){return values[stats[i.slot]]*lootPower(i);}
export function lootUpgradeCost(i:LootItem){return 4+2*i.rarity+3*i.rank;}
export function lootSalvageValue(i:LootItem){return 1+i.rarity+i.rank;}
export function lootRoll(seed:number,actorId:number,stage:number,boss:boolean):Omit<LootItem,'id'|'rank'>|null{
 const h=mix((seed|0)^Math.imul(actorId,0x9e3779b1)^Math.imul(stage,0x85ebca6b));
 if(!boss&&h%100>=30)return null;
 const roll=(h>>>8)%1000,bonus=Math.min(90,stage*2)+(boss?140:0),r=Math.max(0,roll-bonus);
 const rarity=Math.min(stage>=35?5:stage>=20?4:stage>=10?3:stage>=5?2:1,r<8?5:r<35?4:r<100?3:r<240?2:r<520?1:0);
 return {slot:LOOT_SLOTS[(h>>>20)%LOOT_SLOTS.length]!,rarity,stage};
}
export class IdleLoot{
 private readonly seed:number;
 private nextId=1;private materials=0;private items:LootItem[]=[];
 private equipped:Partial<Record<LootSlot,number>>={};
 private autoEquip=true;private autoSalvage=true;private drops=0;
 private locked=new Set<number>();private gearPolicy:GearPolicy='balanced';
 private imbues:Partial<Record<LootSlot,LootRune>>={};
 private overdriveThreshold=5;
 private readonly expanded:boolean;
 constructor(seed:number,startingMaterials=0,expanded=false){this.expanded=expanded;this.seed=seed;this.materials=Math.min(LOOT_CONFIG.materialCap,Math.max(0,Math.floor(Number.isFinite(startingMaterials)?startingMaterials:0)));}
 grantMaterials(n:number){this.materials=Math.min(LOOT_CONFIG.materialCap,this.materials+Math.max(0,Math.floor(n)));}
 setOverdriveThreshold(n:number){this.overdriveThreshold=n===4?4:5;}
 imbueCounts(){
  const counts:Record<LootRune,number>={ember:0,bastion:0,avarice:0};
  for(const slot of LOOT_SLOTS){const rune=this.imbues[slot];if(rune&&this.equippedItem(slot))counts[rune]++;}
  return counts;
 }
 activeRunewords():RunewordId[]{
  const counts=this.imbueCounts();
  return runewordIds.filter(id=>{const req=LOOT_RUNEWORDS[id].requires;return counts.ember>=req.ember&&counts.bastion>=req.bastion&&counts.avarice>=req.avarice;});
 }
 hasRuneword(id:RunewordId):boolean{return this.expanded&&this.activeRunewords().includes(id);}
 poiseBreakPercent():number{return this.expanded?this.imbueCounts().bastion*15:0;}
 private equippedItem(slot:LootSlot){return this.items.find(i=>i.id===this.equipped[slot]);}
 private setStatus(){
  const equipped=LOOT_SLOTS.map(slot=>this.equippedItem(slot));
  const overdriveReq=this.overdriveThreshold;
  return setIds.map(id=>{const def=LOOT_SETS[id],pieces=equipped.filter(i=>i?.affix&&(def.affixes as readonly LootAffix[]).includes(i.affix)).length,active=pieces>=3,overdrive=pieces>=overdriveReq;return {id,name:def.name,pieces,required:3,overdriveRequired:overdriveReq,active,overdrive,stat:def.stat,value:overdrive?def.value*2:def.value,overdriveStat:def.overdriveStat,overdriveValue:def.overdriveValue};});
 }
 stat(stat:LootStat){
  const base=LOOT_SLOTS.reduce((sum,slot)=>{const i=this.equippedItem(slot);return sum+(i&&stats[slot]===stat?lootValue(i):0)+(i?.affix&&LOOT_AFFIXES[i.affix].stat===stat?LOOT_AFFIXES[i.affix].value:0);},0);
  if(!this.expanded)return base;
  const total=base+this.setStatus().reduce((sum,s)=>sum+(s.active&&s.stat===stat?s.value:0)+(s.overdrive&&s.overdriveStat===stat?s.overdriveValue:0),0);
  const counts=this.imbueCounts();
  if((stat==='attack'||stat==='art')&&counts.ember>0)return total+Math.ceil(total*0.12*counts.ember);
  if((stat==='armor'||stat==='hp'||stat==='regen')&&counts.bastion>0)return total+Math.ceil(total*0.15*counts.bastion);
  if((stat==='gold'||stat==='dash')&&counts.avarice>0)return total+Math.ceil(total*0.18*counts.avarice);
  return total;
 }
 private score(i:LootItem){
  const favored=this.gearPolicy!=='balanced'&&i.affix&&(LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[]).includes(i.affix);
  return lootPower(i)+(i.affix?2:0)+(favored?4:0);
 }
 private rollAffix(salt:number):LootAffix{
  const pool=this.gearPolicy!=='balanced'?(LO_SETS[this.gearPolicy].affixes as readonly LootAffix[]):affixIds;
  return pool[mix(this.seed^salt)%pool.length]!;
 }
 private chooseBest(emit:(e:LootEvent)=>void){
  for(const slot of LOOT_SLOTS){const best=this.items.filter(i=>i.slot===slot).sort((a,b)=>this.score(b)-this.score(a)||a.id-b.id)[0];if(best)this.equip(best.id,emit);}
 }
 private equip(id:number,emit:(e:LootEvent)=>void){
  const i=this.items.find(x=>x.id===id);if(!i||this.equipped[i.slot]===id)return false;
  this.equipped[i.slot]=id;emit({kind:'lootEquipped',itemId:id,slot:i.slot});return true;
 }
 private salvage(id:number,emit:(e:LootEvent)=>void){
  const i=this.items.find(x=>x.id===id);if(!i||this.equipped[i.slot]===id||this.locked.has(id))return false;
  this.items=this.items.filter(x=>x.id!==id);const amount=lootSalvageValue(i);
  this.materials=Math.min(LOOT_CONFIG.materialCap,this.materials+amount);emit({kind:'lootSalvaged',itemId:id,materials:amount});return true;
 }
 private upgradeOne(id:number,emit:(e:LootEvent)=>void){
  const i=this.items.find(x=>x.id===id);if(!i||i.rank>=LOOT_CONFIG.rankCap||this.materials<lootUpgradeCost(i))return false;
  const cost=lootUpgradeCost(i),item=Object.freeze({...i,rank:i.rank+1});this.materials-=cost;this.items=this.items.map(x=>x.id===i.id?item:x);
  emit({kind:'lootUpgraded',itemId:i.id,rank:item.rank,cost});return true;
 }
 private awakenOne(id:number,stage:number,emit:(e:LootEvent)=>void){
  const i=this.items.find(x=>x.id===id);
  if(!i||i.rank<LOOT_CONFIG.rankCap||i.rarity<3||i.rarity>=5||this.materials<AWAKEN_COST)return false;
  const nextRarity=i.rarity+1,affix=i.affix??this.rollAffix(Math.imul(i.id,0x85ebca6b)^stage);
  this.materials-=AWAKEN_COST;
  this.items=this.items.map(x=>x.id===i.id?Object.freeze({...x,rarity:nextRarity,affix}):x);
  emit({kind:'lootAwakened',itemId:i.id,rarity:nextRarity,cost:AWAKEN_COST});return true;
 }
 private craftOne(slot:LootSlot,stage:number,emit:(e:LootEvent)=>void,minRarity=0){
  if(!LOOT_SLOTS.includes(slot)||this.materials<LOOT_CONFIG.craftCost||!this.makeRoom(emit))return false;
  this.materials-=LOOT_CONFIG.craftCost;
  const id=this.nextId++;
  const baseRarity=this.expanded&&stage>=75?5:this.expanded&&stage>=40?4:stage>=20?3:stage>=10?2:1;
  const rarity=Math.max(baseRarity,Math.min(5,Math.max(0,minRarity)));
  const affix=rarity>=4?this.rollAffix(Math.imul(id,0x9e3779b1)^stage):undefined;
  const item=Object.freeze({id,slot,stage,rarity,rank:0,...(affix?{affix}:{})});
  emit({kind:'lootCrafted',item,cost:LOOT_CONFIG.craftCost});this.insert(item,emit);return true;
 }
 private makeRoom(emit:(e:LootEvent)=>void){
  if(this.items.length<LOOT_CONFIG.inventoryCap)return true;
  const worst=this.items.filter(i=>this.equipped[i.slot]!==i.id&&!this.locked.has(i.id)).sort((a,b)=>this.score(a)-this.score(b)||a.id-b.id)[0];
  return !!worst&&this.salvage(worst.id,emit);
 }
 private insert(item:LootItem,emit:(e:LootEvent)=>void){
  this.items.push(item);
  const old=this.equippedItem(item.slot);
  if(this.autoEquip&&(!old||this.score(item)>this.score(old))){
   this.equip(item.id,emit);if(old&&this.autoSalvage)this.salvage(old.id,emit);
  }else if(this.autoSalvage&&old&&this.score(item)<=this.score(old))this.salvage(item.id,emit);
 }
 onKill(actorId:number,stage:number,boss:boolean,emit:(e:LootEvent)=>void,minRarity=0){
  const roll=lootRoll(this.seed,actorId,stage,boss);if(!roll)return;if(!this.makeRoom(emit)){if(this.expanded)emit({kind:'lootInventoryFull',actorId});return;}
  const rarity=Math.max(roll.rarity,Math.min(5,Math.max(0,minRarity)));
  const item=Object.freeze({...roll,rarity,id:this.nextId++,rank:0,...(this.expanded&&rarity>=4?{affix:affixIds[mix(this.seed^actorId)%affixIds.length]!}:{})});this.drops++;
  emit({kind:'lootDropped',item});this.insert(item,emit);
 }
 command(c:LootCommand,stage:number,emit:(e:LootEvent)=>void,minRarity=0){
  if(typeof c.autoEquip==='boolean'){
   this.autoEquip=c.autoEquip;
   if(c.autoEquip)this.chooseBest(emit);
  }
  if(typeof c.autoSalvage==='boolean')this.autoSalvage=c.autoSalvage;
  if(this.expanded&&c.gearPolicy&&gearPolicies.includes(c.gearPolicy)&&c.gearPolicy!==this.gearPolicy){this.gearPolicy=c.gearPolicy;emit({kind:'lootPolicy',policy:this.gearPolicy});if(this.autoEquip)this.chooseBest(emit);}
  if(this.expanded&&c.salvageUnlocked){
   for(const item of [...this.items])if(this.equipped[item.slot]!==item.id&&!this.locked.has(item.id))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageBelowEpic){
   for(const item of [...this.items])if(item.rarity<3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageBelowLegendary){
   for(const item of [...this.items])if(item.rarity<4&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageBelowMythic){
   for(const item of [...this.items])if(item.rarity<5&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageOffSet&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&item.rarity>=4&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnaffixed){
   for(const item of [...this.items])if(!item.affix&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageDuplicates){
   for(const slot of LOOT_SLOTS){
    const eq=this.equippedItem(slot);
    if(!eq)continue;
    for(const item of [...this.items])if(item.slot===slot&&item.id!==eq.id&&!this.locked.has(item.id)&&this.score(item)<=this.score(eq))this.salvage(item.id,emit);
   }
   return;
  }
  if(this.expanded&&c.salvageWeakAffix){
   for(const item of [...this.items])if(item.affix&&LOOT_AFFIXES[item.affix].value<=8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&item.rarity<5)this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageLowRank){
   for(const item of [...this.items])if(item.rank<3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&item.rarity<5)this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageLowStage){
   const cutoff=Math.max(1,stage-15);
   for(const item of [...this.items])if(item.stage<cutoff&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&item.rarity<5)this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavored&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&item.rarity<5&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnawakened){
   for(const item of [...this.items])if(item.rarity<4&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!(item.rarity===3&&item.rank>=LOOT_CONFIG.rankCap))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredLegendary&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity===4&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredEpic&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity===3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnalignedMythic&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity===5&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredLowRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&item.rank<3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredLowStage&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   const cutoff=Math.max(1,stage-15);
   for(const item of [...this.items])if(item.rarity<5&&item.stage<cutoff&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredWeakAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&item.affix&&LOOT_AFFIXES[item.affix].value<=8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowEpic&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowLegendary&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<4&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowMythic&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnalignedEpicLeg&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if((item.rarity===3||item.rarity===4)&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredHighRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&item.rank>=3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredLowStageRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   const cutoff=Math.max(1,stage-15);
   for(const item of [...this.items])if(item.rarity<5&&item.stage<cutoff&&item.rank<3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredLowStageWeakAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   const cutoff=Math.max(1,stage-15);
   for(const item of [...this.items])if(item.rarity<5&&item.stage<cutoff&&item.affix&&LOOT_AFFIXES[item.affix].value<=8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredHighStage&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   const cutoff=Math.max(1,stage-15);
   for(const item of [...this.items])if(item.rarity<5&&item.stage>=cutoff&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredLowRankWeakAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&item.rank<3&&item.affix&&LOOT_AFFIXES[item.affix].value<=8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredHighRankWeakAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&item.rank>=3&&item.affix&&LOOT_AFFIXES[item.affix].value<=8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredLowStageHighRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   const cutoff=Math.max(1,stage-15);
   for(const item of [...this.items])if(item.rarity<5&&item.stage<cutoff&&item.rank>=3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredLowStageStrongAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   const cutoff=Math.max(1,stage-15);
   for(const item of [...this.items])if(item.rarity<5&&item.stage<cutoff&&item.affix&&LOOT_AFFIXES[item.affix].value>8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredHighStageHighRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   const cutoff=Math.max(1,stage-15);
   for(const item of [...this.items])if(item.rarity<5&&item.stage>=cutoff&&item.rank>=3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredHighStageWeakAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   const cutoff=Math.max(1,stage-15);
   for(const item of [...this.items])if(item.rarity<5&&item.stage>=cutoff&&item.affix&&LOOT_AFFIXES[item.affix].value<=8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredHighStageStrongAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   const cutoff=Math.max(1,stage-15);
   for(const item of [...this.items])if(item.rarity<5&&item.stage>=cutoff&&item.affix&&LOOT_AFFIXES[item.affix].value>8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredHighStageLowRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   const cutoff=Math.max(1,stage-15);
   for(const item of [...this.items])if(item.rarity<5&&item.stage>=cutoff&&item.rank<3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredHighRankStrongAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&item.rank>=3&&item.affix&&LOOT_AFFIXES[item.affix].value>8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredLowRankStrongAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&item.rank<3&&item.affix&&LOOT_AFFIXES[item.affix].value>8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowEpicLowRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<3&&item.rank<3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowEpicHighRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<3&&item.rank>=3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowLegendaryLowRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<4&&item.rank<3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowLegendaryHighRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<4&&item.rank>=3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowMythicLowRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&item.rank<3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowMythicHighRank&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&item.rank>=3&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowEpicUnaffixed&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<3&&!item.affix&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowLegendaryUnaffixed&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<4&&!item.affix&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowMythicUnaffixed&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&!item.affix&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&(!item.affix||!favored.includes(item.affix)))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowEpicWeakAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<3&&item.affix&&LOOT_AFFIXES[item.affix].value<=8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowLegendaryWeakAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<4&&item.affix&&LOOT_AFFIXES[item.affix].value<=8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.salvageUnfavoredBelowMythicWeakAffix&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   for(const item of [...this.items])if(item.rarity<5&&item.affix&&LOOT_AFFIXES[item.affix].value<=8&&this.equipped[item.slot]!==item.id&&!this.locked.has(item.id)&&!favored.includes(item.affix))this.salvage(item.id,emit);
   return;
  }
  if(this.expanded&&c.upgradeEquipped){
   let done=0;
   while(done<35){
    const next=LOOT_SLOTS.map(slot=>this.equippedItem(slot)).filter((i):i is LootItem=>!!i&&i.rank<LOOT_CONFIG.rankCap&&this.materials>=lootUpgradeCost(i)).sort((a,b)=>a.rank-b.rank||b.rarity-a.rarity||LOOT_SLOTS.indexOf(a.slot)-LOOT_SLOTS.indexOf(b.slot))[0];
    if(!next||!this.upgradeOne(next.id,emit))break;
    done++;
   }
   return;
  }
  if(this.expanded&&c.craftMissing){
   for(const slot of LOOT_SLOTS){
    if(this.equippedItem(slot))continue;
    if(!this.craftOne(slot,stage,emit,minRarity))break;
   }
   return;
  }
  if(this.expanded&&c.craftWeakest){
   const weakest=[...LOOT_SLOTS].sort((a,b)=>{const ia=this.equippedItem(a),ib=this.equippedItem(b);return (ia?this.score(ia):-1)-(ib?this.score(ib):-1)||LOOT_SLOTS.indexOf(a)-LOOT_SLOTS.indexOf(b);})[0];
   if(weakest)this.craftOne(weakest,stage,emit,minRarity);
   return;
  }
  if(this.expanded&&c.awakenAll){
   for(const slot of LOOT_SLOTS){
    const i=this.equippedItem(slot);
    if(i&&!this.awakenOne(i.id,stage,emit)&&this.materials<AWAKEN_COST)break;
   }
   if(this.autoEquip)this.chooseBest(emit);
   return;
  }
  if(this.expanded&&c.awaken!==undefined){
   if(this.awakenOne(c.awaken,stage,emit)&&this.autoEquip)this.chooseBest(emit);
   return;
  }
  if(this.expanded&&c.alignSet&&this.gearPolicy!=='balanced'){
   const favored=LOOT_SETS[this.gearPolicy].affixes as readonly LootAffix[];
   const target=favored[0]!;
   for(const slot of LOOT_SLOTS){
    const i=this.equippedItem(slot);
    if(!i||i.rarity<4||(i.affix&&favored.includes(i.affix))||this.materials<REFORGE_COST)continue;
    this.materials-=REFORGE_COST;
    this.items=this.items.map(x=>x.id===i.id?Object.freeze({...x,affix:target}):x);
    emit({kind:'lootReforged',itemId:i.id,affix:target,cost:REFORGE_COST});
   }
   if(this.autoEquip)this.chooseBest(emit);
   return;
  }
  if(this.expanded&&c.lock!==undefined){
   if(this.items.some(i=>i.id===c.lock)){const id=c.lock,locked=!this.locked.has(id);if(locked)this.locked.add(id);else this.locked.delete(id);emit({kind:'lootLocked',itemId:id,locked});}return;
  }
  if(this.expanded&&c.reforge){
   const {id,affix}=c.reforge,i=this.items.find(x=>x.id===id);
   if(!i||i.rarity<4||!Object.hasOwn(LOOT_AFFIXES,affix)||i.affix===affix||this.materials<REFORGE_COST)return;
   this.materials-=REFORGE_COST;this.items=this.items.map(x=>x.id===id?Object.freeze({...x,affix}):x);
   emit({kind:'lootReforged',itemId:id,affix,cost:REFORGE_COST});if(this.autoEquip)this.chooseBest(emit);return;
  }
  if(this.expanded&&c.imbue){
   const {slot,rune}=c.imbue;
   if(!LOOT_SLOTS.includes(slot)||!Object.hasOwn(LOOT_RUNES,rune)||!this.equippedItem(slot)||this.imbues[slot]===rune||this.materials<IMBUE_COST)return;
   this.materials-=IMBUE_COST;
   this.imbues[slot]=rune;
   emit({kind:'lootImbued',slot,rune,cost:IMBUE_COST,runewords:this.activeRunewords()});
   return;
  }
  if(c.equip!==undefined)this.equip(c.equip,emit);
  else if(c.salvage!==undefined)this.salvage(c.salvage,emit);
  else if(c.upgrade!==undefined)this.upgradeOne(c.upgrade,emit);
  else if(c.craft)this.craftOne(c.craft,stage,emit,minRarity);
 }
 checkpoint(){return {locked:[...this.locked],gearPolicy:this.gearPolicy,imbues:{...this.imbues},nextId:this.nextId,materials:this.materials,items:this.items.map(i=>({...i})),equipped:{...this.equipped},autoEquip:this.autoEquip,autoSalvage:this.autoSalvage,drops:this.drops};}
 restore(value:unknown,maxStage:number){
  if(!this.expanded)throw new RangeError('Checkpoint requires expanded loot');
  const s=saveRecord(value,'loot');if(!Array.isArray(s.items)||s.items.length>LOOT_CONFIG.inventoryCap)throw new RangeError('Invalid checkpoint inventory');
  const items=s.items.map(v=>{const i=saveRecord(v,'item'),rarity=saveInt(i.rarity,0,5,'rarity');
   return Object.freeze({id:saveInt(i.id,1,100000000,'item id'),slot:saveEnum(i.slot,LOOT_SLOTS),rarity,stage:saveInt(i.stage,1,Math.min(maxStage,ENDLESS_MAX_STAGE)),rank:saveInt(i.rank,0,LOOT_CONFIG.rankCap),...(i.affix===undefined?{}:rarity<4?(()=>{throw new RangeError('Invalid checkpoint affix rarity');})():{affix:saveEnum(i.affix,affixIds)})});
  });
  if(new Set(items.map(i=>i.id)).size!==items.length)throw new RangeError('Duplicate item id');
  const nextId=saveInt(s.nextId,Math.max(0,...items.map(i=>i.id))+1,100000001);
  const equipped:Partial<Record<LootSlot,number>>={};
  for(const [key,value] of Object.entries(saveRecord(s.equipped))){const slot=saveEnum(key,LOOT_SLOTS),id=saveInt(value,1,nextId-1);if(!items.some(i=>i.id===id&&i.slot===slot))throw new RangeError('Invalid equipped item');equipped[slot]=id;}
  const locks=s.locked===undefined?[]:s.locked;if(!Array.isArray(locks)||locks.length>LOOT_CONFIG.inventoryCap||new Set(locks).size!==locks.length||locks.some(id=>!items.some(i=>i.id===id)))throw new RangeError('Invalid checkpoint locked item');
  const imbues:Partial<Record<LootSlot,LootRune>>={};
  if(s.imbues!==undefined){
   for(const [key,val] of Object.entries(saveRecord(s.imbues,'imbues'))){
    const slot=saveEnum(key,LOOT_SLOTS,'imbue slot'),rune=saveEnum(val,runeIds,'imbue rune');
    imbues[slot]=rune;
   }
  }
  this.imbues=imbues;
  this.locked=new Set(locks as number[]);this.gearPolicy=s.gearPolicy===undefined?'balanced':saveEnum(s.gearPolicy,gearPolicies);
  this.nextId=nextId;this.items=items;this.equipped=equipped;this.materials=saveInt(s.materials,0,LOOT_CONFIG.materialCap);this.autoEquip=saveBool(s.autoEquip);this.autoSalvage=saveBool(s.autoSalvage);this.drops=saveInt(s.drops,0,nextId-1);
 }
 snapshot(){
  const activeRw=this.expanded?this.activeRunewords():[];
  return {...(this.expanded?{gearPolicy:this.gearPolicy,sets:this.setStatus(),reforgeCost:REFORGE_COST,awakenCost:AWAKEN_COST,imbueCost:IMBUE_COST,imbues:{...this.imbues},runes:runeIds.map(id=>({...LOOT_RUNES[id]})),runewords:runewordIds.map(id=>({...LOOT_RUNEWORDS[id],active:activeRw.includes(id)})),affixes:affixIds.map(id=>({id,...LOOT_AFFIXES[id]}))}:{}),materials:this.materials,autoEquip:this.autoEquip,autoSalvage:this.autoSalvage,drops:this.drops,capacity:LOOT_CONFIG.inventoryCap,craftCost:LOOT_CONFIG.craftCost,
   slots:LOOT_SLOTS.map(slot=>({slot,id:this.equipped[slot]??null,rune:this.imbues[slot]??null})),
   items:this.items.map(i=>({...i,name:LOOT_RARITIES[i.rarity]+' '+names[i.slot],rarityName:LOOT_RARITIES[i.rarity],...(i.affix?{affixInfo:{...LOOT_AFFIXES[i.affix]}}:{}),stat:stats[i.slot],value:lootValue(i),equipped:this.equipped[i.slot]===i.id,...(this.expanded?{locked:this.locked.has(i.id),canReforge:i.rarity>=4&&this.materials>=REFORGE_COST,canAwaken:i.rank>=LOOT_CONFIG.rankCap&&i.rarity>=3&&i.rarity<5&&this.materials>=AWAKEN_COST}:{}),upgradeCost:lootUpgradeCost(i),canUpgrade:i.rank<LOOT_CONFIG.rankCap&&this.materials>=lootUpgradeCost(i),salvageValue:lootSalvageValue(i)}))};
 }
}
