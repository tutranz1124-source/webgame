// G23–25/G49/G50/G53/G55 opt-in incremental expedition. All currencies and choices are run-local.
import {saveRecord,saveInt,saveBool,saveEnum,saveRanks,saveIds,ENDLESS_MAX_STAGE} from './bridgebound-checkpoint.ts';
import {ExpeditionBounties,type BountyChoice,type BountyEvent} from './bridgebound-bounties.ts';
import {IdleLoot,type LootCommand,type LootEvent,type RunewordId} from './bridgebound-loot.ts';
import {normalizeCampLoadout,type CampLoadout} from './bridgebound-camp.ts';
import type {BossStyle} from './bridgebound-g38-boss.ts';
export const RIFT_CONDITIONS=Object.freeze({
 bloodmoon:{id:'bloodmoon',name:'Bloodmoon',short:'+35% Loot',description:'Enemies move/attack +15% faster; Gold & Material drops +35%.'},
 aegis_surge:{id:'aegis_surge',name:'Aegis Surge',short:'+100% Counter',description:'Enemies have +20% effective HP; Timed Counters deal +100% damage and +50% boss poise damage.'},
 gilded_swarm:{id:'gilded_swarm',name:'Gilded Swarm',short:'Gilded /6',description:'Gilded Crawler cadence tightened (every 6th spawn instead of 10th); +1 material on kill.'},
 volatile_core:{id:'volatile_core',name:'Volatile Core',short:'AoE Death',description:'Defeated enemies trigger an AoE blast (18% max HP damage to nearby enemies).'},
 fever_rift:{id:'fever_rift',name:'Fever Rift',short:'+40% Fever',description:'Weapon chain & Fever charge rate +40%; Fever duration +2s.'},
 titan_trial:{id:'titan_trial',name:'Titan Trial',short:'2x Boss Mats',description:'Boss stages grant +2x materials and guarantee at least Epic+ drop/craft floor for the stage block.'}
} as const);
export type RiftConditionId=keyof typeof RIFT_CONDITIONS;
const riftIds=Object.keys(RIFT_CONDITIONS) as RiftConditionId[];
function riftMix(n:number){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;}
export function riftConditionForStage(seed:number,stage:number){
 const block=Math.floor((Math.max(1,stage)-1)/5);
 const id=riftIds[riftMix((seed|0)^Math.imul(block+1,0x9e3779b1)^0x27d4eb2d)%riftIds.length]!;
 const def=RIFT_CONDITIONS[id];
 return {...def,block,stageStart:block*5+1,stageEnd:block*5+5};
}
export const BOSS_TROPHIES=Object.freeze({
 bulwark:{id:'bulwark',name:'Bulwark Crest',effect:'+10% Armor',stat:'armor',pct:10},
 ravager:{id:'ravager',name:'Ravager Fang',effect:'+12% Attack',stat:'attack',pct:12},
 hexlord:{id:'hexlord',name:'Hexlord Grimoire',effect:'+12% Art',stat:'art',pct:12},
 dreadknight:{id:'dreadknight',name:'Dreadknight Pauldron',effect:'+10% Max HP',stat:'hp',pct:10},
 sovereign:{id:'sovereign',name:'Sovereign Sigil',effect:'+15% Art/Ult Charge',stat:'ult',pct:15},
 leviathan:{id:'leviathan',name:'Leviathan Scale',effect:'+15% Regen',stat:'regen',pct:15},
 guardian:{id:'guardian',name:'Guardian Aegis',effect:'+10% All Stats & Ult',stat:'all',pct:10}
} as const);
const bossStyleIds=Object.keys(BOSS_TROPHIES) as BossStyle[];
export const SEAL_UPGRADES=Object.freeze({
 overdrive_4pc:{id:'overdrive_4pc',name:'Compressed Overdrive',cost:1,description:'Lowers 5-piece Set Overdrive threshold to 4 pieces.'},
 contract_double:{id:'contract_double',name:'Bounty Charter',cost:1,description:'Expedition Contracts pay 2x materials/gold and auto-rotate on claim.'},
 gilded_magnet:{id:'gilded_magnet',name:'Gilded Lure',cost:1,description:'Increases Gilded Crawler rewards (+50% gold & +2 materials).'},
 fever_overclock:{id:'fever_overclock',name:'Fever Overclock',cost:1,description:'Fever Rampage grants +25% bonus DPS and fires Wisp bolts twice as fast.'}
} as const);
export type SealUpgradeId=keyof typeof SEAL_UPGRADES;
const sealUpgradeIds=Object.keys(SEAL_UPGRADES) as SealUpgradeId[];
export const IDLE_CONFIG=Object.freeze({maxStage:50,maxLevel:200,healPercent:25,retreatTicks:1200,workshopCap:40,endlessWorkshopCap:80,skillCap:3,autoBuyInterval:60});
export const IDLE_WORKSHOP=Object.freeze({
 attack:{name:'Attack Power',base:20,effect:'Attack +2/rank'},
 vitality:{name:'Vitality',base:15,effect:'Max HP +10/rank'},
 regen:{name:'Regeneration',base:35,effect:'0.2 HP/s per rank'},
 defense:{name:'Defense',base:30,effect:'Armor +1/rank'},
 gold:{name:'Gold Find',base:50,effect:'Gold +5%/rank'},
 art:{name:'Art Mastery',base:45,effect:'Art first contact +2/rank'}
} as const);
export type WorkshopId=keyof typeof IDLE_WORKSHOP;
type Stat='attack'|'hp'|'regen'|'armor'|'gold'|'xp'|'heal'|'brace'|'dash'|'art'|'execute'|'boss';
type Node=Readonly<{name:string;branch:string;level:number;cost:number;stat:Stat;value:number;requires?:string}>;
export const IDLE_SKILLS={
 power:{name:'Power',branch:'Combat',level:1,cost:1,stat:'attack',value:2},
 precision:{name:'Precision',branch:'Combat',level:10,cost:2,stat:'attack',value:4,requires:'power'},
 execution:{name:'Execution',branch:'Combat',level:20,cost:3,stat:'execute',value:5,requires:'precision'},
 devastation:{name:'Devastation',branch:'Combat',level:35,cost:5,stat:'attack',value:8,requires:'execution'},
 vitality:{name:'Vitality',branch:'Survival',level:1,cost:1,stat:'hp',value:10},
 resilience:{name:'Resilience',branch:'Survival',level:10,cost:2,stat:'armor',value:1,requires:'vitality'},
 recovery:{name:'Recovery',branch:'Survival',level:20,cost:3,stat:'regen',value:3,requires:'resilience'},
 rebirth:{name:'Rebirth',branch:'Survival',level:35,cost:5,stat:'heal',value:5,requires:'recovery'},
 guard:{name:'Guard Discipline',branch:'Defense',level:1,cost:1,stat:'brace',value:1},
 bulwark:{name:'Bulwark',branch:'Defense',level:10,cost:2,stat:'armor',value:2,requires:'guard'},
 bastion:{name:'Bastion',branch:'Defense',level:20,cost:3,stat:'brace',value:3,requires:'bulwark'},
 fortress:{name:'Fortress',branch:'Defense',level:35,cost:5,stat:'hp',value:30,requires:'bastion'},
 step:{name:'Quick Step',branch:'Utility',level:1,cost:1,stat:'dash',value:15},
 momentum:{name:'Momentum',branch:'Utility',level:10,cost:2,stat:'dash',value:25,requires:'step'},
 fieldcraft:{name:'Fieldcraft',branch:'Utility',level:20,cost:3,stat:'heal',value:5,requires:'momentum'},
 endurance:{name:'Endurance',branch:'Utility',level:35,cost:5,stat:'regen',value:5,requires:'fieldcraft'},
 prospect:{name:'Prospecting',branch:'Economy',level:1,cost:1,stat:'gold',value:10},
 scholarship:{name:'Scholarship',branch:'Economy',level:10,cost:2,stat:'xp',value:8,requires:'prospect'},
 fortune:{name:'Fortune',branch:'Economy',level:20,cost:3,stat:'gold',value:20,requires:'scholarship'},
 wisdom:{name:'Wisdom',branch:'Economy',level:35,cost:5,stat:'xp',value:15,requires:'fortune'},
 focus:{name:'Art Focus',branch:'Weapon',level:1,cost:1,stat:'art',value:3},
 hunter:{name:'Boss Hunter',branch:'Weapon',level:10,cost:2,stat:'boss',value:5,requires:'focus'},
 mastery:{name:'Art Mastery',branch:'Weapon',level:20,cost:3,stat:'art',value:6,requires:'hunter'},
 slayer:{name:'Guardian Slayer',branch:'Weapon',level:35,cost:5,stat:'boss',value:12,requires:'mastery'},
 sundering:{name:'Sundering Force',branch:'Combat',level:50,cost:8,stat:'execute',value:12,requires:'devastation'},
 annihilation:{name:'Annihilation',branch:'Combat',level:70,cost:10,stat:'attack',value:18,requires:'sundering'},
 renewal:{name:'Renewal',branch:'Survival',level:50,cost:8,stat:'heal',value:8,requires:'rebirth'},
 immortality:{name:'Undying Resolve',branch:'Survival',level:70,cost:10,stat:'regen',value:12,requires:'renewal'},
 aegis:{name:'Aegis',branch:'Defense',level:50,cost:8,stat:'armor',value:4,requires:'fortress'},
 guardian:{name:'Guardian Wall',branch:'Defense',level:70,cost:10,stat:'brace',value:8,requires:'aegis'},
 horizon:{name:'Beyond Horizon',branch:'Utility',level:50,cost:8,stat:'dash',value:30,requires:'endurance'},
 restoration:{name:'Restoration',branch:'Utility',level:70,cost:10,stat:'heal',value:8,requires:'horizon'},
 alchemy:{name:'Gold Alchemy',branch:'Economy',level:50,cost:8,stat:'gold',value:30,requires:'wisdom'},
 enlightenment:{name:'Enlightenment',branch:'Economy',level:70,cost:10,stat:'xp',value:25,requires:'alchemy'},
 weaponLegend:{name:'Weapon Legend',branch:'Weapon',level:50,cost:8,stat:'art',value:14,requires:'slayer'},
 titanHunter:{name:'Titan Hunter',branch:'Weapon',level:70,cost:10,stat:'boss',value:25,requires:'weaponLegend'}
} as const satisfies Record<string,Node>;
export type IdleSkillId=keyof typeof IDLE_SKILLS;
export type IdlePreset='manual'|'balanced'|'attack'|'survival';
export type IdleSkillPolicy='manual'|'combat'|'survival'|'economy';
const skillPolicies=['manual','combat','survival','economy'] as const;
export type IdleInput=Readonly<{runId:string;sealUpgrade?:SealUpgradeId;claimContract?:number;adaptiveFarm?:boolean;bounty?:BountyChoice;farmStage?:number;skillPolicy?:IdleSkillPolicy;buy?:WorkshopId;buyCount?:number;spendAll?:boolean;spendSkills?:boolean;challengeBoss?:boolean;skill?:IdleSkillId;preset?:IdlePreset;push?:boolean;autoCast?:boolean;autoDraft?:boolean;loot?:LootCommand}>;
export type IdleEvent=LootEvent | BountyEvent
 | {kind:'idleAdaptive';state:'farming'|'retrying'|'cancelled';stage:number;until:number}
 | {kind:'idleLevelUp';level:number;maxHp:number;requestedHeal:number;actualHeal:number;skillPoints:number}
 | {kind:'idleGold';amount:number;balance:number;actorId:number}
 | {kind:'idleGilded';actorId:number;gold:number;materials:number}
 | {kind:'idleBossCache';stage:number;materials:number}
 | {kind:'idleSealEarned';total:number;stage:number}
 | {kind:'idleSealUpgrade';id:SealUpgradeId;remaining:number}
 | {kind:'idleTrophy';style:BossStyle;name:string;effect:string}
 | {kind:'idleWorkshop';item:WorkshopId;rank:number;cost:number;balance:number}
 | {kind:'idleSkill';skill:IdleSkillId;rank:number;cost:number}
 | {kind:'idleStage';stage:number;cleared:number;boss:boolean;reward:number}
 | {kind:'idleRetreat';stage:number;retryTick:number;actualHeal:number}
 | {kind:'idleRecovery';actualHeal:number}
 | {kind:'idlePolicy';farmStage:number|null;skillPolicy:IdleSkillPolicy;push:boolean};
export function idleLevel(xp:number){
 // Level 2 at 30 XP, then marginal requirements increase by 12 XP per level.
 let level=1,threshold=30;while(level<IDLE_CONFIG.maxLevel&&xp>=threshold){level++;threshold+=30+12*(level-1);}return {level,nextXp:level===IDLE_CONFIG.maxLevel?null:threshold};
}
const workshopIds=Object.keys(IDLE_WORKSHOP) as WorkshopId[];
const skillIds=Object.keys(IDLE_SKILLS) as IdleSkillId[];
const order:Record<Exclude<IdlePreset,'manual'>,readonly WorkshopId[]>={balanced:['attack','vitality','defense','regen','gold','art'],attack:['attack','art','gold','vitality','defense','regen'],survival:['vitality','defense','regen','attack','gold','art']};
export class IdleProgression{
 private level=1;private xp=0;private gold=0;private stage=1;private cleared=0;private progress=0;private retryTick=0;private retreats=0;
 private adaptiveFarm=false;private adaptiveUntil=0;private adaptiveFailures=0;
 private readonly bounties=new ExpeditionBounties();
 private farmStage:number|null=null;private skillPolicy:IdleSkillPolicy='manual';
 private push=true;private autoCast=true;private autoDraft=true;private preset:IdlePreset='balanced';
 private workshop:Partial<Record<WorkshopId,number>>={};private skills:Partial<Record<IdleSkillId,number>>={};
 private spent=0;private regenCarry=0;
 private sealsEarned=0;private sealsSpent=0;
 private sealUpgrades=new Set<SealUpgradeId>();
 private trophies:BossStyle[]=[];
 private readonly seed:number;
 private readonly loot:IdleLoot|null;
 private readonly camp:CampLoadout;
 private readonly endless:boolean;
 constructor(privateBaseHp:number,seed=0,camp?:CampLoadout,endless=false){this.seed=seed;this.endless=endless;this.baseHp=privateBaseHp;this.camp=normalizeCampLoadout(camp);this.bounties.setSeed(seed);this.loot=camp===undefined?null:new IdleLoot(seed,this.camp.materials,endless);}
 private readonly baseHp:number;
 private workshopCap(){return this.endless?IDLE_CONFIG.endlessWorkshopCap:IDLE_CONFIG.workshopCap;}
 riftCondition(stage=this.currentStage()){return riftConditionForStage(this.seed,stage);}
 gildedCadence(stage=this.currentStage()){return this.endless&&this.riftCondition(stage).id==='gilded_swarm'?6:10;}
 hasSeal(id:SealUpgradeId){return this.sealUpgrades.has(id);}
 hasRuneword(id:RunewordId){return this.loot?.hasRuneword(id)??false;}
 poiseBreakPercent(){return this.loot?.poiseBreakPercent()??0;}
 trophyPercent(stat:'attack'|'art'|'armor'|'hp'|'regen'|'ult'){
  let pct=0;
  for(const id of this.trophies){
   const t=BOSS_TROPHIES[id];
   if(t.stat==='all'||t.stat===stat||(id==='sovereign'&&stat==='art'))pct+=t.pct;
  }
  return pct;
 }
 private awardTrophy(style:BossStyle,emit:(e:IdleEvent)=>void){
  if(!Object.hasOwn(BOSS_TROPHIES,style))return;
  this.trophies=this.trophies.filter(t=>t!==style);
  this.trophies.push(style);
  if(this.trophies.length>3)this.trophies.shift();
  const def=BOSS_TROPHIES[style];
  emit({kind:'idleTrophy',style,name:def.name,effect:def.effect});
 }
 recordCombatContract(kind:'counters'|'chains',emit:(e:IdleEvent)=>void){
  if(this.endless)this.bounties.progressContract(kind,1,this.hasSeal('contract_double'),this.currentStage(),emit,(g,m)=>this.bountyReward(g,m));
 }
 rank(id:WorkshopId){return this.workshop[id]??0;}
 skillRank(id:IdleSkillId){return this.skills[id]??0;}
 stat(stat:Stat){return skillIds.reduce((n,id)=>{const d:Node=IDLE_SKILLS[id];return n+(d.stat===stat?d.value*this.skillRank(id):0);},0);}
 maxHp(){
  const base=this.baseHp+5*(this.level-1)+10*this.rank('vitality')+this.stat('hp')+10*this.camp.hpRank+(this.loot?.stat('hp')??0);
  const pct=this.trophyPercent('hp');
  return pct>0?Math.ceil(base*(100+pct)/100):base;
 }
 earnedPoints(){return Math.floor(this.level/3);}
 spentPoints(){return this.spent;}
 playerLevel(){return this.level;}
 currentStage(){return this.farmStage??this.stage;}
 frontierStage(){return this.stage;}
 maxStage(){return this.endless?ENDLESS_MAX_STAGE:IDLE_CONFIG.maxStage;}
 guardianGate(){return this.farmStage===null&&(this.endless?this.stage%50===0:this.stage===50);}
 isEndless(){return this.endless;}
 enemyBonus(stage:number){return Math.min(this.endless?180:60,Math.floor((stage-1)*1.5));}
 enemyHp(base:number,stage:number,boss:boolean){
  const n=Math.max(0,stage-1),early=this.endless?Math.min(49,n):n,late=this.endless?Math.max(0,n-49):0;
  const hp=Math.ceil(base*(1+early*(boss?.09:.055)+early*early*(boss?.003:.002)+late*(boss?.14:.10)));
  return this.endless&&this.riftCondition(stage).id==='aegis_surge'?Math.ceil(hp*1.20):hp;
 }
 contentTick(){return (this.currentStage()-1)*650;}
 attackBonus(){
  const base=this.level-1+2*this.rank('attack')+this.stat('attack')+2*this.camp.attackRank+(this.loot?.stat('attack')??0);
  const pct=this.trophyPercent('attack');
  return pct>0?Math.ceil(base*(100+pct)/100):base;
 }
 artBonus(){
  const base=2*this.rank('art')+this.stat('art')+(this.loot?.stat('art')??0);
  const pct=this.trophyPercent('art');
  return pct>0?Math.ceil(base*(100+pct)/100):base;
 }
 armor(){
  const base=this.rank('defense')+this.stat('armor')+(this.loot?.stat('armor')??0);
  const pct=this.trophyPercent('armor');
  return pct>0?Math.ceil(base*(100+pct)/100):base;
 }
 dashReduction(){return this.stat('dash')+(this.loot?.stat('dash')??0);}
 braceBonus(){return this.stat('brace');}
 xpReward(base:number,stage:number){return base+Math.floor(base*(Math.min(100,(stage-1)*3)+this.stat('xp'))/100);}
 quota(){return Math.min(12,4+Math.floor((this.stage-1)/3));}
 bossDue(tick:number){return this.farmStage===null&&this.stage%5===0&&this.progress>=this.quota()&&this.push&&tick>=this.retryTick;}
 canPush(tick:number){return this.push&&tick>=this.retryTick;}
 autoAbilities(){return this.autoCast;}
 autoDrafts(){return this.autoDraft;}
 isRecovering(tick:number){return tick<this.retryTick;}
 cost(id:WorkshopId){return Math.ceil(IDLE_WORKSHOP[id].base*Math.pow(1.18,this.rank(id)));}
 skillCost(id:IdleSkillId){return IDLE_SKILLS[id].cost+this.skillRank(id);}
 skillAvailable(id:IdleSkillId,points:number){
  const d:Node=IDLE_SKILLS[id];return this.level>=d.level&&this.skillRank(id)<IDLE_CONFIG.skillCap&&points>=this.skillCost(id)&&(!d.requires||this.skillRank(d.requires as IdleSkillId)>0);
 }
 buy(id:WorkshopId,emit:(e:IdleEvent)=>void){
  if(!Object.hasOwn(IDLE_WORKSHOP,id)||this.rank(id)>=this.workshopCap()||this.gold<this.cost(id))return false;
  const cost=this.cost(id),rank=this.rank(id)+1;this.gold-=cost;this.workshop[id]=rank;
  emit({kind:'idleWorkshop',item:id,rank,cost,balance:this.gold});return true;
 }
 spendAll(emit:(e:IdleEvent)=>void){
  const activePreset=this.preset==='manual'?'balanced':this.preset;
  const list=order[activePreset];
  const weight=(id:WorkshopId)=>activePreset==='attack'?(id==='attack'||id==='art'?2:id==='gold'?1.4:1):activePreset==='survival'?(id==='vitality'||id==='defense'||id==='regen'?2:1):1;
  const cap=this.workshopCap();
  let bought=0;
  while(bought<40){
   const next=list.filter(id=>this.rank(id)<cap&&this.gold>=this.cost(id)).sort((a,b)=>this.rank(a)/weight(a)-this.rank(b)/weight(b)||list.indexOf(a)-list.indexOf(b))[0];
   if(!next||!this.buy(next,emit))break;
   bought++;
  }
  return bought;
 }
 spendSkills(points:number,emit:(e:IdleEvent)=>void){
  const policy=this.skillPolicy==='manual'?'combat':this.skillPolicy;
  const branches=policy==='combat'?['Combat','Weapon','Economy','Survival','Defense','Utility']:policy==='survival'?['Survival','Defense','Combat','Weapon','Utility','Economy']:['Economy','Utility','Combat','Weapon','Survival','Defense'];
  let remaining=points,learned=0;
  while(remaining>0&&learned<20){
   const eligible=skillIds.filter(id=>this.skillAvailable(id,remaining));
   const next=eligible.sort((a,b)=>branches.indexOf(IDLE_SKILLS[a].branch)-branches.indexOf(IDLE_SKILLS[b].branch)||Number(this.skillRank(a)>0)-Number(this.skillRank(b)>0)||IDLE_SKILLS[b].level-IDLE_SKILLS[a].level||this.skillRank(a)-this.skillRank(b))[0];
   if(!next)break;
   const cost=this.skillCost(next);
   if(!this.learn(next,remaining,emit))break;
   remaining-=cost;learned++;
  }
  return learned;
 }
 command(input:IdleInput,points:number,emit:(e:IdleEvent)=>void){
  const prior=this.farmStage,priorPush=this.push,priorPolicy=this.skillPolicy;
  if(this.endless){
   if(typeof input.adaptiveFarm==='boolean'){this.adaptiveFarm=input.adaptiveFarm;if(!input.adaptiveFarm&&this.adaptiveUntil){this.adaptiveUntil=0;this.adaptiveFailures=0;emit({kind:'idleAdaptive',state:'cancelled',stage:this.currentStage(),until:0});}}
   if(input.bounty)this.bounties.choose(input.bounty,emit);
   if(typeof input.push==='boolean'||input.farmStage!==undefined){this.adaptiveUntil=0;this.adaptiveFailures=0;}
  }
  if(typeof input.push==='boolean'){this.push=input.push;if(this.push)this.farmStage=null;}
  if(this.endless&&input.farmStage!==undefined&&Number.isSafeInteger(input.farmStage)&&input.farmStage>=1&&input.farmStage<=this.stage){
   this.push=false;this.farmStage=input.farmStage===this.stage?null:input.farmStage;
  }
  if(this.endless&&input.challengeBoss){
   this.farmStage=null;this.push=true;this.retryTick=0;this.adaptiveUntil=0;this.adaptiveFailures=0;
  }
  if(this.endless&&input.skillPolicy&&skillPolicies.includes(input.skillPolicy))this.skillPolicy=input.skillPolicy;
  if(this.endless&&(prior!==this.farmStage||priorPush!==this.push||priorPolicy!==this.skillPolicy))emit({kind:'idlePolicy',farmStage:this.farmStage,skillPolicy:this.skillPolicy,push:this.push});
  if(typeof input.autoCast==='boolean')this.autoCast=input.autoCast;
  if(typeof input.autoDraft==='boolean')this.autoDraft=input.autoDraft;
  if(input.preset==='manual'||Object.hasOwn(order,input.preset??''))this.preset=input.preset!;
  if(this.endless&&input.sealUpgrade&&Object.hasOwn(SEAL_UPGRADES,input.sealUpgrade)){
   const id=input.sealUpgrade,cost=SEAL_UPGRADES[id].cost;
   if(!this.sealUpgrades.has(id)&&this.sealsEarned-this.sealsSpent>=cost){
    this.sealUpgrades.add(id);this.sealsSpent+=cost;
    this.loot?.setOverdriveThreshold(this.hasSeal('overdrive_4pc')?4:5);
    emit({kind:'idleSealUpgrade',id,remaining:this.sealsEarned-this.sealsSpent});
   }
  }
  if(this.endless&&input.claimContract!==undefined&&Number.isSafeInteger(input.claimContract)){
   this.bounties.claimContract(input.claimContract,this.hasSeal('contract_double'),this.currentStage(),emit,(g,m)=>this.bountyReward(g,m));
  }
  if(input.loot){
   const minRarity=this.endless&&this.riftCondition().id==='titan_trial'?3:0;
   this.loot?.command(input.loot,this.currentStage(),emit,minRarity);
  }
  if(input.buy){
   const count=this.endless&&Number.isSafeInteger(input.buyCount)?Math.max(1,Math.min(10,input.buyCount!)):1;
   for(let i=0;i<count;i++)if(!this.buy(input.buy,emit))break;
  }
  if(this.endless&&input.spendAll)this.spendAll(emit);
  if(input.skill)this.learn(input.skill,points,emit);
  else if(this.endless&&input.spendSkills)this.spendSkills(points,emit);
 }
 private learn(id:IdleSkillId,points:number,emit:(e:IdleEvent)=>void){
  if(!Object.hasOwn(IDLE_SKILLS,id)||!this.skillAvailable(id,points))return false;
  const cost=this.skillCost(id),rank=this.skillRank(id)+1;this.spent+=cost;this.skills[id]=rank;emit({kind:'idleSkill',skill:id,rank,cost});return true;
 }
 autoLearn(tick:number,points:number,emit:(e:IdleEvent)=>void){
  if(!this.endless||this.skillPolicy==='manual'||tick%120!==0||points<=0)return;
  const branches=this.skillPolicy==='combat'?['Combat','Weapon']:this.skillPolicy==='survival'?['Survival','Defense']:['Economy','Utility'];
  // Prefer deeper eligible nodes; save SP toward the chosen node instead of
  // consuming every spare point on cheap unrelated skills.
  const eligible=skillIds.filter(id=>branches.includes(IDLE_SKILLS[id].branch)&&this.skillAvailable(id,Infinity));
  const next=eligible.sort((a,b)=>Number(this.skillRank(a)>0)-Number(this.skillRank(b)>0)||IDLE_SKILLS[b].level-IDLE_SKILLS[a].level||branches.indexOf(IDLE_SKILLS[a].branch)-branches.indexOf(IDLE_SKILLS[b].branch)||this.skillRank(a)-this.skillRank(b))[0];
  if(next)this.learn(next,points,emit);
 }
 onKill(tick:number,actorId:number,actorStage:number,boss:boolean,xp:number,heal:(n:number)=>number,emit:(e:IdleEvent)=>void,heroHpRatio=1,bossStyleKind?:BossStyle){
  const rift=this.endless?this.riftCondition(actorStage):null;
  const gilded=this.endless&&!boss&&actorId%this.gildedCadence(actorStage)===0;
  const base=(boss?24:6)+Math.min(30,actorStage*2);
  let amount=Math.floor(base*(gilded?3:1)*(100+5*this.rank('gold')+this.stat('gold')+5*this.camp.goldRank+(this.loot?.stat('gold')??0))/100);
  if(rift?.id==='bloodmoon')amount=Math.ceil(amount*1.35);
  if(gilded&&this.hasSeal('gilded_magnet'))amount=Math.ceil(amount*1.5);
  if(this.hasRuneword('golden_sentinel')&&heroHpRatio>0.70)amount=Math.ceil(amount*1.25);
  this.gold=Math.min(1e9,this.gold+amount);emit({kind:'idleGold',amount,balance:this.gold,actorId});
  if(gilded){
   let materials=3+(this.hasSeal('gilded_magnet')?2:0)+(this.hasRuneword('molten_greed')?3:0);
   if(rift?.id==='bloodmoon')materials=Math.ceil(materials*1.35);
   this.loot?.grantMaterials(materials);emit({kind:'idleGilded',actorId,gold:amount,materials});
  }
  if(rift?.id==='gilded_swarm')this.loot?.grantMaterials(1);
  if(this.endless&&boss&&this.hasRuneword('molten_greed'))this.loot?.grantMaterials(6);
  this.loot?.onKill(actorId,actorStage,boss,emit,rift?.id==='titan_trial'?3:0);
  if(this.endless&&boss&&bossStyleKind)this.awardTrophy(bossStyleKind,emit);
  if(this.endless){
   const dbl=this.hasSeal('contract_double');
   this.bounties.kill(actorStage,boss,emit,(g,m)=>this.bountyReward(g,m));
   this.bounties.progressContract('kills',1,dbl,actorStage,emit,(g,m)=>this.bountyReward(g,m));
   if(boss)this.bounties.progressContract('bosses',1,dbl,actorStage,emit,(g,m)=>this.bountyReward(g,m));
   if(gilded)this.bounties.progressContract('gilded',1,dbl,actorStage,emit,(g,m)=>this.bountyReward(g,m));
  }
  this.xp=xp;const next=idleLevel(xp).level;
  while(this.level<next){this.level++;const maxHp=this.maxHp(),requestedHeal=Math.floor(maxHp*Math.min(60,IDLE_CONFIG.healPercent+this.stat('heal'))/100);
   const actualHeal=heal(requestedHeal);emit({kind:'idleLevelUp',level:this.level,maxHp,requestedHeal,actualHeal,skillPoints:this.earnedPoints()});}
  if(this.farmStage!==null||actorStage!==this.stage||tick<this.retryTick||(!boss&&!this.push))return;
  if(boss&&(this.stage%5!==0||this.progress<this.quota()))return;
  if(!boss)this.progress=Math.min(this.quota(),this.progress+1);
  if((!boss&&this.progress<this.quota())||this.stage%5===0&&!boss)return;
  const cleared=this.stage,firstClear=cleared>this.cleared;this.cleared=Math.max(this.cleared,cleared);this.adaptiveFailures=0;
  if(this.endless&&firstClear){
   this.bounties.clear(cleared,emit,(g,m)=>this.bountyReward(g,m));
   this.bounties.progressContract('stages',1,this.hasSeal('contract_double'),cleared,emit,(g,m)=>this.bountyReward(g,m));
  }
  const reward=cleared*3+(boss?25:0);
  this.gold=Math.min(1e9,this.gold+reward);if(boss)heal(Math.floor(this.maxHp()*.20));
  if(this.endless&&boss){
   let materials=cleared%10===0?10:5;
   if(rift?.id==='titan_trial')materials*=2;
   if(rift?.id==='bloodmoon')materials=Math.ceil(materials*1.35);
   this.loot?.grantMaterials(materials);
   emit({kind:'idleBossCache',stage:cleared,materials});
   if(firstClear){
    this.sealsEarned++;
    emit({kind:'idleSealEarned',total:this.sealsEarned,stage:cleared});
   }
  }
  if(this.stage<this.maxStage())this.stage++;this.progress=0;
  emit({kind:'idleStage',stage:this.stage,cleared,boss,reward});
 }
 private bountyReward(gold:number,materials:number){this.gold=Math.min(1e9,this.gold+gold);this.loot?.grantMaterials(materials);}
 retreat(tick:number,heal:(n:number)=>number,emit:(e:IdleEvent)=>void){
  this.retreats++;this.retryTick=tick+IDLE_CONFIG.retreatTicks;this.progress=0;
  const actualHeal=heal(Math.ceil(this.maxHp()*.6));emit({kind:'idleRetreat',stage:this.stage,retryTick:this.retryTick,actualHeal});
  if(this.endless&&this.adaptiveFarm&&this.stage>1&&(this.push||this.adaptiveUntil>0)){
   this.adaptiveFailures=Math.min(10,this.adaptiveFailures+1);this.push=false;
   this.farmStage=Math.max(1,this.stage-Math.min(10,this.adaptiveFailures*2));
   this.adaptiveUntil=tick+Math.min(7200,2700+900*(this.adaptiveFailures-1));
   emit({kind:'idleAdaptive',state:'farming',stage:this.farmStage,until:this.adaptiveUntil});
  }
 }
 advance(tick:number,heal:(n:number)=>number,emit:(e:IdleEvent)=>void,hp=this.maxHp()){
  if(this.adaptiveUntil&&tick>=this.adaptiveUntil&&hp>=this.maxHp()*.65){this.adaptiveUntil=0;this.farmStage=null;this.push=true;emit({kind:'idleAdaptive',state:'retrying',stage:this.stage,until:0});}
  // One integer HP at a time; no fractional receipt drift.
  const baseRegen=this.rank('regen')+this.stat('regen')+(this.loot?.stat('regen')??0);
  const regenPct=this.trophyPercent('regen');
  this.regenCarry+=regenPct>0?Math.ceil(baseRegen*(100+regenPct)/100):baseRegen;
  if(this.regenCarry>=300){const n=Math.floor(this.regenCarry/300);this.regenCarry%=300;const actualHeal=heal(n);if(actualHeal)emit({kind:'idleRecovery',actualHeal});}
  if(this.preset==='manual'||tick%IDLE_CONFIG.autoBuyInterval!==0)return;
  const list=order[this.preset];
  const weight=(id:WorkshopId)=>this.preset==='attack'?(id==='attack'||id==='art'?2:id==='gold'?1.4:1):this.preset==='survival'?(id==='vitality'||id==='defense'||id==='regen'?2:1):1;
  // Save for the lowest weighted rank instead of repeatedly buying the cheapest stat.
  const cap=this.workshopCap();
  const next=list.filter(id=>this.rank(id)<cap).sort((a,b)=>this.rank(a)/weight(a)-this.rank(b)/weight(b)||list.indexOf(a)-list.indexOf(b))[0];
  if(next)this.buy(next,emit);
 }
 checkpoint(){return {adaptiveFarm:this.adaptiveFarm,adaptiveUntil:this.adaptiveUntil,adaptiveFailures:this.adaptiveFailures,bounties:this.bounties.checkpoint(),farmStage:this.farmStage,skillPolicy:this.skillPolicy,xp:this.xp,gold:this.gold,stage:this.stage,cleared:this.cleared,progress:this.progress,retryTick:this.retryTick,retreats:this.retreats,push:this.push,autoCast:this.autoCast,autoDraft:this.autoDraft,preset:this.preset,workshop:{...this.workshop},skills:{...this.skills},regenCarry:this.regenCarry,camp:{...this.camp},loot:this.loot?.checkpoint(),seals:{earned:this.sealsEarned,spent:this.sealsSpent,upgrades:[...this.sealUpgrades]},trophies:[...this.trophies]};}
 restore(value:unknown,tick:number){
  if(!this.endless||!this.loot)throw new RangeError('Checkpoint requires expanded idle');
  const s=saveRecord(value,'idle');this.xp=saveInt(s.xp,0,1000000000);this.level=idleLevel(this.xp).level;
  this.gold=saveInt(s.gold,0,1000000000);this.stage=saveInt(s.stage,1,this.maxStage());this.cleared=saveInt(s.cleared,0,this.stage-1);if(this.cleared!==this.stage-1)throw new RangeError('Invalid cleared stage');
  this.progress=saveInt(s.progress,0,this.quota());this.retryTick=saveInt(s.retryTick,0,tick+IDLE_CONFIG.retreatTicks);this.retreats=saveInt(s.retreats,0,100000000);
  this.push=saveBool(s.push);this.farmStage=s.farmStage==null?null:saveInt(s.farmStage,1,this.stage-1,'farm stage');if(this.farmStage!==null&&this.push)throw new RangeError('Invalid checkpoint farm mode');this.skillPolicy=s.skillPolicy===undefined?'manual':saveEnum(s.skillPolicy,skillPolicies);this.autoCast=saveBool(s.autoCast);this.autoDraft=saveBool(s.autoDraft);this.preset=saveEnum(s.preset,['manual','balanced','attack','survival'] as const);
  this.adaptiveFarm=s.adaptiveFarm===undefined?false:saveBool(s.adaptiveFarm);this.adaptiveUntil=s.adaptiveUntil===undefined?0:saveInt(s.adaptiveUntil,0,tick+7200,'adaptive until');this.adaptiveFailures=s.adaptiveFailures===undefined?0:saveInt(s.adaptiveFailures,0,10,'adaptive failures');
  if(this.adaptiveUntil&&(!this.adaptiveFarm||this.farmStage===null||this.push))throw new RangeError('Invalid checkpoint adaptive policy');this.bounties.restore(s.bounties);
  this.workshop=saveRanks(s.workshop,workshopIds,this.workshopCap());this.skills=saveRanks(s.skills,skillIds,IDLE_CONFIG.skillCap);
  this.spent=0;for(const id of skillIds){const rank=this.skillRank(id),d:Node=IDLE_SKILLS[id];if(rank&&(this.level<d.level||d.requires&&!this.skillRank(d.requires as IdleSkillId)))throw new RangeError('Invalid checkpoint skill prerequisite');this.spent+=rank*d.cost+rank*(rank-1)/2;}
  if(this.spent>this.earnedPoints())throw new RangeError('Invalid checkpoint spent skill points');
  if(s.seals===undefined){
   this.sealsEarned=0;this.sealsSpent=0;this.sealUpgrades=new Set();
  }else{
   const sr=saveRecord(s.seals,'seals');
   const earned=saveInt(sr.earned,0,1000,'seals earned');
   const spent=saveInt(sr.spent,0,earned,'seals spent');
   const upgrades=saveIds(sr.upgrades,sealUpgradeIds);
   if(upgrades.length!==spent)throw new RangeError('Invalid checkpoint seal upgrades');
   this.sealsEarned=earned;this.sealsSpent=spent;this.sealUpgrades=new Set(upgrades);
  }
  if(s.trophies===undefined){
   this.trophies=[];
  }else{
   const list=saveIds(s.trophies,bossStyleIds);
   if(list.length>3)throw new RangeError('Invalid checkpoint trophies');
   this.trophies=list;
  }
  this.regenCarry=saveInt(s.regenCarry,0,299);this.loot.restore(s.loot,this.stage);
  this.loot.setOverdriveThreshold(this.hasSeal('overdrive_4pc')?4:5);
 }
 snapshot(tick:number,points:number){
  const cap=this.workshopCap();
  const availSeals=this.sealsEarned-this.sealsSpent;
  return {profile:'idle' as const,...(this.endless?{endless:true,maxStage:this.maxStage(),farmStage:this.farmStage,skillPolicy:this.skillPolicy,adaptiveFarm:this.adaptiveFarm,adaptiveUntil:this.adaptiveUntil,adaptiveFailures:this.adaptiveFailures,bounties:this.bounties.snapshot(this.hasSeal('contract_double')),rift:this.riftCondition(),gildedCadence:this.gildedCadence(),trophies:this.trophies.map(id=>({...BOSS_TROPHIES[id]})),seals:{earned:this.sealsEarned,spent:this.sealsSpent,available:availSeals,upgrades:[...this.sealUpgrades],catalog:sealUpgradeIds.map(id=>({...SEAL_UPGRADES[id],unlocked:this.sealUpgrades.has(id),affordable:!this.sealUpgrades.has(id)&&availSeals>=SEAL_UPGRADES[id].cost}))}}:{}),...(this.loot?{loot:this.loot.snapshot(),camp:{...this.camp}}:{}),stage:this.stage,cleared:this.cleared,progress:this.progress,quota:this.quota(),boss:this.stage%5===0,bossDue:this.bossDue(tick),push:this.push,retryTick:this.retryTick,retreats:this.retreats,gold:this.gold,preset:this.preset,autoCast:this.autoCast,autoDraft:this.autoDraft,level:this.level,nextXp:idleLevel(this.xp).nextXp,earnedPoints:this.earnedPoints(),spentPoints:this.spent,availablePoints:points,
   workshop:workshopIds.map(id=>({id,...IDLE_WORKSHOP[id],rank:this.rank(id),cost:this.cost(id),available:this.rank(id)<cap&&this.gold>=this.cost(id)})),
   skills:skillIds.map(id=>({...IDLE_SKILLS[id],id,rank:this.skillRank(id),nextCost:this.skillCost(id),available:this.skillAvailable(id,points)}))};
 }
}
