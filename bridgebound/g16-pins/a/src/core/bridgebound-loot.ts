// G26: deterministic run-local gear and crafting. No storage or UI dependencies.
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
export type LootCommand=Readonly<{equip?:number;salvage?:number;upgrade?:number;craft?:LootSlot;autoEquip?:boolean;autoSalvage?:boolean}>;
export type LootEvent=
 | {kind:'lootDropped';item:LootItem}
 | {kind:'lootEquipped';itemId:number;slot:LootSlot}
 | {kind:'lootSalvaged';itemId:number;materials:number}
 | {kind:'lootUpgraded';itemId:number;rank:number;cost:number}
 | {kind:'lootCrafted';item:LootItem;cost:number};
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
 private readonly expanded:boolean;
 constructor(seed:number,startingMaterials=0,expanded=false){this.expanded=expanded;this.seed=seed;this.materials=Math.min(LOOT_CONFIG.materialCap,Math.max(0,Math.floor(Number.isFinite(startingMaterials)?startingMaterials:0)));}
 grantMaterials(n:number){this.materials=Math.min(LOOT_CONFIG.materialCap,this.materials+Math.max(0,Math.floor(n)));}
 private equippedItem(slot:LootSlot){return this.items.find(i=>i.id===this.equipped[slot]);}
 stat(stat:LootStat){return LOOT_SLOTS.reduce((sum,slot)=>{const i=this.equippedItem(slot);return sum+(i&&stats[slot]===stat?lootValue(i):0)+(i?.affix&&LOOT_AFFIXES[i.affix].stat===stat?LOOT_AFFIXES[i.affix].value:0);},0);}
 private score(i:LootItem){return lootPower(i)+(i.affix?2:0);}
 private equip(id:number,emit:(e:LootEvent)=>void){
  const i=this.items.find(x=>x.id===id);if(!i||this.equipped[i.slot]===id)return false;
  this.equipped[i.slot]=id;emit({kind:'lootEquipped',itemId:id,slot:i.slot});return true;
 }
 private salvage(id:number,emit:(e:LootEvent)=>void){
  const i=this.items.find(x=>x.id===id);if(!i||this.equipped[i.slot]===id)return false;
  this.items=this.items.filter(x=>x.id!==id);const amount=lootSalvageValue(i);
  this.materials=Math.min(LOOT_CONFIG.materialCap,this.materials+amount);emit({kind:'lootSalvaged',itemId:id,materials:amount});return true;
 }
 private makeRoom(emit:(e:LootEvent)=>void){
  if(this.items.length<LOOT_CONFIG.inventoryCap)return true;
  const worst=this.items.filter(i=>this.equipped[i.slot]!==i.id).sort((a,b)=>this.score(a)-this.score(b)||a.id-b.id)[0];
  return !!worst&&this.salvage(worst.id,emit);
 }
 private insert(item:LootItem,emit:(e:LootEvent)=>void){
  this.items.push(item);
  const old=this.equippedItem(item.slot);
  if(this.autoEquip&&(!old||this.score(item)>this.score(old))){
   this.equip(item.id,emit);if(old&&this.autoSalvage)this.salvage(old.id,emit);
  }else if(this.autoSalvage&&old&&this.score(item)<=this.score(old))this.salvage(item.id,emit);
 }
 onKill(actorId:number,stage:number,boss:boolean,emit:(e:LootEvent)=>void){
  const roll=lootRoll(this.seed,actorId,stage,boss);if(!roll||!this.makeRoom(emit))return;
  const item=Object.freeze({...roll,id:this.nextId++,rank:0,...(this.expanded&&roll.rarity>=4?{affix:affixIds[mix(this.seed^actorId)%affixIds.length]!}:{})});this.drops++;
  emit({kind:'lootDropped',item});this.insert(item,emit);
 }
 command(c:LootCommand,stage:number,emit:(e:LootEvent)=>void){
  if(typeof c.autoEquip==='boolean'){
   this.autoEquip=c.autoEquip;
   if(c.autoEquip)for(const slot of LOOT_SLOTS){const best=this.items.filter(i=>i.slot===slot).sort((a,b)=>this.score(b)-this.score(a)||a.id-b.id)[0];if(best)this.equip(best.id,emit);}
  }
  if(typeof c.autoSalvage==='boolean')this.autoSalvage=c.autoSalvage;
  if(c.equip!==undefined)this.equip(c.equip,emit);
  else if(c.salvage!==undefined)this.salvage(c.salvage,emit);
  else if(c.upgrade!==undefined){
   const i=this.items.find(x=>x.id===c.upgrade);if(!i||i.rank>=LOOT_CONFIG.rankCap||this.materials<lootUpgradeCost(i))return;
   const cost=lootUpgradeCost(i),item=Object.freeze({...i,rank:i.rank+1});this.materials-=cost;this.items=this.items.map(x=>x.id===i.id?item:x);
   emit({kind:'lootUpgraded',itemId:i.id,rank:item.rank,cost});
  }else if(c.craft&&LOOT_SLOTS.includes(c.craft)&&this.materials>=LOOT_CONFIG.craftCost&&this.makeRoom(emit)){
   this.materials-=LOOT_CONFIG.craftCost;
   const item=Object.freeze({id:this.nextId++,slot:c.craft,stage,rarity:stage>=20?3:stage>=10?2:1,rank:0});
   emit({kind:'lootCrafted',item,cost:LOOT_CONFIG.craftCost});this.insert(item,emit);
  }
 }
 checkpoint(){return {nextId:this.nextId,materials:this.materials,items:this.items.map(i=>({...i})),equipped:{...this.equipped},autoEquip:this.autoEquip,autoSalvage:this.autoSalvage,drops:this.drops};}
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
  this.nextId=nextId;this.items=items;this.equipped=equipped;this.materials=saveInt(s.materials,0,LOOT_CONFIG.materialCap);this.autoEquip=saveBool(s.autoEquip);this.autoSalvage=saveBool(s.autoSalvage);this.drops=saveInt(s.drops,0,nextId-1);
 }
 snapshot(){
  return {materials:this.materials,autoEquip:this.autoEquip,autoSalvage:this.autoSalvage,drops:this.drops,capacity:LOOT_CONFIG.inventoryCap,craftCost:LOOT_CONFIG.craftCost,
   slots:LOOT_SLOTS.map(slot=>({slot,id:this.equipped[slot]??null})),
   items:this.items.map(i=>({...i,name:LOOT_RARITIES[i.rarity]+' '+names[i.slot],rarityName:LOOT_RARITIES[i.rarity],...(i.affix?{affixInfo:{...LOOT_AFFIXES[i.affix]}}:{}),stat:stats[i.slot],value:lootValue(i),equipped:this.equipped[i.slot]===i.id,upgradeCost:lootUpgradeCost(i),canUpgrade:i.rank<LOOT_CONFIG.rankCap&&this.materials>=lootUpgradeCost(i),salvageValue:lootSalvageValue(i)}))};
 }
}
