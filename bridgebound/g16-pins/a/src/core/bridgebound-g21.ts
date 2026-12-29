// G21: optional deterministic run-local content. No rendering, wall clock or persistent state.
import {saveRecord,saveInt,saveBool,saveEnum,saveRanks,saveIds} from './bridgebound-checkpoint.ts';
import type {BattlefieldBounds,Vec} from './feasibility.ts';
import {g21Loadout,type G21Loadout,G21_CONTRACTS} from './bridgebound-g21-meta.ts';
import type {WeaponId} from './bridgebound-weapon-roster.ts';

export const G21_TALENTS=Object.freeze({
 keenEdge:{name:'Keen Edge',category:'offense',description:'+2 first-contact damage per rank.'},
 artMastery:{name:'Art Mastery',category:'offense',description:'Weapon Art cooldown reduced by 1 second per rank.'},
 executioner:{name:'Executioner',category:'offense',description:'+3 first-contact damage per rank against targets at or below half HP.'},
 fleetfoot:{name:'Fleetfoot',category:'mobility',description:'+10% movement speed per rank.'},
 quickstep:{name:'Quickstep',category:'mobility',description:'Dash cooldown reduced by 0.5 seconds per rank.'},
 longstride:{name:'Longstride',category:'mobility',description:'Dash gains 2 movement ticks per rank.'},
 fieldMedicine:{name:'Field Medicine',category:'sustain',description:'Restore up to 12 HP immediately.'},
 ironWill:{name:'Iron Will',category:'sustain',description:'Brace absorbs 2 more damage per rank.'},
 hunterRecovery:{name:'Hunter Recovery',category:'sustain',description:'Every third kill restores 2 HP per rank.'}
} as const);
export type G21TalentId=keyof typeof G21_TALENTS;
export const G21_EVOLUTIONS=Object.freeze({
 titanBrawler:{name:'Titan Brawler',weapon:'warGauntlets',artName:'Titan Breaker',description:'Weapon Art gains 8 more first-contact damage. Its surviving targets receive stronger knockback.'},
 flameMonk:{name:'Flame Monk',weapon:'warGauntlets',artName:'Ember Fist',description:'Weapon Art ignites surviving targets for two 4-damage burn ticks, even without Fire attunement.'},
 counterGuardian:{name:'Counter Guardian',weapon:'warGauntlets',artName:'Guardian Fist',description:'Brace absorbs 4 more damage; a successful Brace reduces remaining Weapon Art cooldown by 3s.'},
 bladeDancer:{name:'Blade Dancer',weapon:'dualBlades',artName:'Phantom Dance',description:'Weapon Art cooldown is 3s shorter and its earned follow-up gains 6 extra damage.'},
 stormAssassin:{name:'Storm Assassin',weapon:'dualBlades',artName:'Storm Cut',description:'Dash cooldown is 1.5s shorter. An Art committed within 2s of a dash gains 6 first-contact damage.'},
 bloodSwordsman:{name:'Blood Swordsman',weapon:'dualBlades',artName:'Crimson Cross',description:'An actual direct Weapon Art kill restores 6 HP, once per committed attack.'},
 apexPredator:{name:'Apex Predator',weapon:'claws',artName:'Apex Hunt',description:'First contact gains 5 damage against half-HP targets. Weapon Art gains 5 first-contact damage.'},
 venomReaper:{name:'Venom Reaper',weapon:'claws',artName:'Venom Rake',description:'Weapon Art applies the existing finite bleed to surviving targets, even before Deep Wounds.'},
 shadowBeast:{name:'Shadow Beast',weapon:'claws',artName:'Shadow Hunt',description:'Dash lasts 4 ticks longer and its cooldown is 1s shorter; Art committed within 2s of dash gains 6 damage.'}
} as const);
export type G21EvolutionId=keyof typeof G21_EVOLUTIONS;
export type G21EvolutionChoice=Readonly<{runId:string;id:G21EvolutionId}>;
export const G21_EVOLUTION_XP=180;
export type G21AbilityId='dash'|'brace'|'weaponArt';
export type G21Variant='stalker'|'ironbound'|'hexcaster';
export type G21ObjectiveKind='supply'|'rune'|'hunt'|'pilgrimage'|'lastStand';
type Point=Readonly<Vec>;
export type G21Choice=Readonly<{runId:string;sequence:number;id:G21TalentId}>;
export type G21Ability=Readonly<{runId:string;id:G21AbilityId}>;
type Offer=Readonly<{sequence:number;xp:number;options:readonly G21TalentId[]}>;
type Objective=Readonly<{sequence:number;kind:G21ObjectiveKind;position:Point;radius:number;startTick:number;expiresTick:number;required:number;progress:number;startKills:number}>;
export type G21Attack=Readonly<{edge:number;execute:number;art:boolean;firstBonus:number;secondBonus:number;healOnKill:number;evolution?:G21EvolutionId;ignite?:true;venom?:true;knockbackBonus?:number}>;
export type G21Event=
 | {kind:'g21TalentOffered';sequence:number;xp:number;options:readonly G21TalentId[]}
 | {kind:'g21TalentChosen';sequence:number;talent:G21TalentId;rank:number}
 | {kind:'g21EvolutionOffered';xp:number;options:readonly G21EvolutionId[]}
 | {kind:'g21EvolutionChosen';evolution:G21EvolutionId}
 | {kind:'g21AbilityUsed';ability:G21AbilityId;readyTick:number;activeUntil:number}
 | {kind:'g21ObjectiveStarted';sequence:number;objective:G21ObjectiveKind;position:Point;expiresTick:number}
 | {kind:'g21ObjectiveEnded';sequence:number;objective:G21ObjectiveKind;success:boolean;relicRank:number}
 | {kind:'g21Recovery';source:'talent'|'supply'|'hunt'|'art'|'merchant';requestedHeal:number;actualHeal:number;hpAfter:number};

export const G21_CONFIG=Object.freeze({
 xpThresholds:Object.freeze([20,80,180,320,500,720,1000,1340]),
 objectiveTicks:Object.freeze([720,2700,5400,9000,12600,16200,19800,23400,27000]),
 dashCooldown:240,dashTicks:10,dashSpeed:2.5,braceCooldown:480,braceTicks:18,braceMitigation:6,artCooldown:900,artTicks:240,
 relicCap:2,talentCap:2
} as const);
const groups=[
 ['keenEdge','artMastery','executioner'],['fleetfoot','quickstep','longstride'],['fieldMedicine','ironWill','hunterRecovery']
] as const;
const names={warGauntlets:'Titan Strike',dualBlades:'Crosswind',claws:'Blood Hunt'} as const;
const point=(p:Point)=>({x:p.x,y:p.y});
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const mod=(n:number,m:number)=>((n%m)+m)%m;
const objectiveKinds=['supply','rune','hunt','supply','pilgrimage','lastStand','rune','pilgrimage','lastStand'] as const;
export function g21VariantAt(tick:number,id:number):G21Variant|null{
 if(tick>=7201&&id%5===0)return 'ironbound';
 if(tick>=5401&&id%7===0)return 'hexcaster';
 if(tick>=2701&&id%3===0)return 'stalker';
 return null;
}

export class G21Progression {
 private ranks:Partial<Record<G21TalentId,number>>={};
 private relics:Record<G21ObjectiveKind,number>={supply:0,rune:0,hunt:0,pilgrimage:0,lastStand:0};
 private offer:Offer|null=null;
 private nextOffer=0;
 private nextObjective=0;
 private objectivesCompleted=0;
 private readonly loadout:G21Loadout;
 private objective:Objective|null=null;
 private objectiveLast:Readonly<{sequence:number;kind:G21ObjectiveKind;success:boolean}>|null=null;
 private cooldown:Record<G21AbilityId,number>={dash:0,brace:0,weaponArt:0};
 private dashUntil=0;
 private dashDirection:Point={x:1,y:0};
 private lastDirection:Point={x:1,y:0};
 private braceUntil=0;
 private artUntil=0;
 private lastArtHealAttack=0;
 private evolution:G21EvolutionId|null=null;
 private evolutionOffered=false;
 private lastDashTick=-Infinity;
 private readonly seed:number;
 private readonly weapon:WeaponId;
 constructor(seed:number,weapon:WeaponId,loadout?:G21Loadout){this.seed=seed;this.weapon=weapon;this.loadout=g21Loadout(loadout);}
 incomingPercent(){return G21_CONTRACTS[this.loadout.contract].incomingPercent;}
 private evolutionOptions(){return (Object.keys(G21_EVOLUTIONS) as G21EvolutionId[]).filter(id=>G21_EVOLUTIONS[id].weapon===this.weapon);}
 chooseEvolution(choice:G21EvolutionChoice,emit:(e:G21Event)=>void){
  if(!this.evolutionOffered||this.evolution||!this.evolutionOptions().includes(choice.id))return false;
  this.evolution=choice.id;emit({kind:'g21EvolutionChosen',evolution:choice.id});return true;
 }
 private rank(id:G21TalentId){return this.ranks[id]??0;}
 speed(){return 1+this.rank('fleetfoot')*.1;}
 recoveryBonus(){return 2*this.relics.supply+(this.loadout.charm==='pilgrim'?3:0);}
 observeDirection(p:Point){if(Math.hypot(p.x,p.y)>0)this.lastDirection=point(p);}
 dash(tick:number){return tick<this.dashUntil?{direction:point(this.dashDirection),speed:G21_CONFIG.dashSpeed}:null;}
 use(tick:number,id:G21AbilityId,emit:(e:G21Event)=>void,dashReduction=0){
  if(!Object.hasOwn(this.cooldown,id)||tick<this.cooldown[id])return false;
  if(id==='dash'){this.lastDashTick=tick;this.dashDirection=point(this.lastDirection);this.dashUntil=tick+G21_CONFIG.dashTicks+2*this.rank('longstride')+(this.evolution==='shadowBeast'?4:0);this.cooldown.dash=tick+G21_CONFIG.dashCooldown-30*this.rank('quickstep')-(this.evolution==='stormAssassin'?90:this.evolution==='shadowBeast'?60:0)+(this.loadout.charm==='wayfarer'?-30:this.loadout.charm==='sentinel'?30:this.loadout.charm==='tempo'?-20:0)-15*this.relics.pilgrimage-dashReduction;if(dashReduction>0)this.cooldown.dash=Math.max(tick+60,this.cooldown.dash);}
  if(id==='brace'){this.braceUntil=tick+G21_CONFIG.braceTicks;this.cooldown.brace=tick+G21_CONFIG.braceCooldown+(this.loadout.charm==='vanguard'?90:0);}
  if(id==='weaponArt'){this.artUntil=tick+G21_CONFIG.artTicks;this.cooldown.weaponArt=tick+G21_CONFIG.artCooldown-60*this.rank('artMastery')-(this.evolution==='bladeDancer'?180:0)+(this.loadout.charm==='ember'?120:this.loadout.charm==='tempo'?-90:0);}
  emit({kind:'g21AbilityUsed',ability:id,readyTick:this.cooldown[id],activeUntil:id==='dash'?this.dashUntil:id==='brace'?this.braceUntil:this.artUntil});return true;
 }
 brace(tick:number,availableDamage:number,extra=0){
  if(tick>=this.braceUntil||availableDamage<=0)return 0;
  const amount=Math.min(availableDamage,Math.max(1,G21_CONFIG.braceMitigation+2*this.rank('ironWill')+2*this.relics.rune+(this.evolution==='counterGuardian'?4:0)+(this.loadout.charm==='sentinel'?2:this.loadout.charm==='wayfarer'?-1:this.loadout.charm==='tempo'?-2:0)+this.relics.lastStand+extra));
  this.braceUntil=0;
  if(amount>0&&this.evolution==='counterGuardian')this.cooldown.weaponArt=Math.max(tick,this.cooldown.weaponArt-180);
  return amount;
 }
 resetBraceCooldown(){this.cooldown.brace=0;}
 commit(tick:number):G21Attack{
  const art=tick<this.artUntil;if(art)this.artUntil=0;
  const first=art?(this.weapon==='warGauntlets'?10:this.weapon==='dualBlades'?5:6)+2*this.relics.hunt:0;
  const e=this.evolution,dashCombo=tick-this.lastDashTick<=120;
  return Object.freeze({edge:2*this.rank('keenEdge')+(this.loadout.charm==='vanguard'?2:0),execute:3*this.rank('executioner')+(e==='apexPredator'?5:0),art,
   firstBonus:first+(art?(this.loadout.charm==='ember'?3:this.loadout.charm==='pilgrim'?-2:0):0)+(art?(e==='titanBrawler'?8:e==='apexPredator'?5:dashCombo&&(e==='stormAssassin'||e==='shadowBeast')?6:0):0),
   secondBonus:art&&this.weapon==='dualBlades'?3+(e==='bladeDancer'?6:0):0,
   healOnKill:art?(e==='bloodSwordsman'?6:this.weapon==='claws'?4:0):0,
   ...(e?{evolution:e}:{}),...(art&&e==='flameMonk'?{ignite:true as const}:{}),
   ...(art&&e==='venomReaper'?{venom:true as const}:{}),...(art&&e==='titanBrawler'?{knockbackBonus:4}:{} )});
 }
 onKill(kills:number,attackId:number,attack:G21Attack|undefined,heal:(n:number,source:'hunt'|'art')=>void){
  if(attack?.healOnKill&&attackId!==this.lastArtHealAttack){this.lastArtHealAttack=attackId;heal(attack.healOnKill,'art');}
  if(kills%3===0&&this.rank('hunterRecovery'))heal(2*this.rank('hunterRecovery'),'hunt');
 }
 choose(choice:G21Choice,emit:(e:G21Event)=>void,heal:(n:number)=>void){
  const offer=this.offer;if(!offer||choice.sequence!==offer.sequence||!offer.options.includes(choice.id)||this.rank(choice.id)>=G21_CONFIG.talentCap)return false;
  const rank=this.rank(choice.id)+1;this.ranks[choice.id]=rank;this.offer=null;
  emit({kind:'g21TalentChosen',sequence:offer.sequence,talent:choice.id,rank});
  if(choice.id==='fieldMedicine')heal(12);return true;
 }
 advance(tick:number,xp:number,kills:number,p:Point,bounds:BattlefieldBounds,emit:(e:G21Event)=>void,heal:(n:number)=>void,talentScale=1){
  if(!this.evolutionOffered&&xp>=G21_EVOLUTION_XP){
   const options=this.evolutionOptions();
   if(options.length){this.evolutionOffered=true;emit({kind:'g21EvolutionOffered',xp:G21_EVOLUTION_XP,options});}
  }
  const baseThreshold=G21_CONFIG.xpThresholds[this.nextOffer],threshold=baseThreshold===undefined?undefined:baseThreshold*talentScale;
  if(!this.offer&&threshold!==undefined&&xp>=threshold){
   const sequence=++this.nextOffer;
   const options=groups.flatMap((group,index)=>{
    const offset=sequence===1?0:mod(this.seed+sequence+index,group.length);
    const ordered=group.map((_,i)=>group[(offset+i)%group.length]!);
    const id=ordered.find(id=>this.rank(id)<G21_CONFIG.talentCap);return id?[id]:[];
   });
   if(options.length){this.offer={sequence,xp:threshold,options};emit({kind:'g21TalentOffered',sequence,xp:threshold,options:[...options]});}
  }
  const due=G21_CONFIG.objectiveTicks[this.nextObjective];
  if(!this.objective&&due!==undefined&&tick>=due){
   const sequence=++this.nextObjective,kind=objectiveKinds[(sequence-1)%objectiveKinds.length]!;
   const xFraction=p.x<(bounds.minX+bounds.maxX)/2?.75:.25;
   const zFraction=mod(this.seed+sequence,2)?.3:.7;
   const position={x:bounds.minX+(bounds.maxX-bounds.minX)*xFraction,y:bounds.minZ+(bounds.maxZ-bounds.minZ)*zFraction};
   const radius=kind==='rune'||kind==='lastStand'?42:kind==='supply'||kind==='pilgrimage'?28:0,required=kind==='rune'?180:kind==='hunt'?5:kind==='pilgrimage'?2:kind==='lastStand'?3:1;
   this.objective={sequence,kind,position,radius,startTick:tick,expiresTick:tick+(kind==='hunt'||kind==='pilgrimage'||kind==='lastStand'?1800:1200),required,progress:0,startKills:kills};
   emit({kind:'g21ObjectiveStarted',sequence,objective:kind,position:point(position),expiresTick:this.objective.expiresTick});
  }
  const o=this.objective;if(!o)return;
  const inside=gap(p,o.position)<=o.radius;
  const progress=o.kind==='hunt'?Math.min(o.required,kills-o.startKills):o.kind==='supply'?Number(inside):o.kind==='pilgrimage'?o.progress+Number(inside):o.kind==='lastStand'?Math.min(o.required,o.progress+(inside?Math.max(0,kills-o.startKills):0)):inside?Math.min(o.required,o.progress+1):0;
  if(o.kind==='pilgrimage'&&inside&&progress<o.required&&tick<o.expiresTick){
   const position={x:bounds.minX+bounds.maxX-o.position.x,y:bounds.minZ+bounds.maxZ-o.position.y};
   this.objective={...o,position,progress};return;
  }
  const success=progress>=o.required&&tick<o.expiresTick;
  if(success||tick>=o.expiresTick){
   if(success){this.objectivesCompleted++;this.relics[o.kind]=Math.min(G21_CONFIG.relicCap,this.relics[o.kind]+1);if(o.kind==='supply')heal(12+2*this.relics.supply);}
   this.objectiveLast={sequence:o.sequence,kind:o.kind,success};this.objective=null;
   emit({kind:'g21ObjectiveEnded',sequence:o.sequence,objective:o.kind,success,relicRank:this.relics[o.kind]});
  }else this.objective={...o,progress,...(o.kind==='lastStand'?{startKills:kills}:{})};
 }
 checkpoint(){return {ranks:{...this.ranks},relics:{...this.relics},nextOffer:this.nextOffer,offer:this.offer?{...this.offer,options:[...this.offer.options]}:null,nextObjective:this.nextObjective,objectivesCompleted:this.objectivesCompleted,cooldown:{...this.cooldown},evolution:this.evolution,evolutionOffered:this.evolutionOffered};}
 restore(value:unknown,tick:number,xp:number){
  const s=saveRecord(value,'content'),talents=Object.keys(G21_TALENTS) as G21TalentId[];
  this.ranks=saveRanks(s.ranks,talents,G21_CONFIG.talentCap);
  const relics=saveRecord(s.relics);for(const id of Object.keys(this.relics) as G21ObjectiveKind[])this.relics[id]=saveInt(relics[id],0,G21_CONFIG.relicCap);
  this.nextOffer=saveInt(s.nextOffer,0,G21_CONFIG.xpThresholds.length);
  this.offer=null;if(s.offer!==null){const o=saveRecord(s.offer);const sequence=saveInt(o.sequence,1,this.nextOffer),threshold=G21_CONFIG.xpThresholds[sequence-1]!*4;const options=saveIds(o.options,talents);
   if(sequence!==this.nextOffer||o.xp!==threshold||threshold>xp||!options.length||options.length>3||options.some(id=>this.rank(id)>=G21_CONFIG.talentCap))throw new RangeError('Invalid checkpoint talent offer');
   this.offer={sequence,xp:threshold,options};}
  const rankTotal=Object.values(this.ranks).reduce((a,b)=>a+b,0);if(rankTotal!==this.nextOffer-Number(!!this.offer)||this.nextOffer&&xp<G21_CONFIG.xpThresholds[this.nextOffer-1]!*4)throw new RangeError('Invalid checkpoint talent progression');
  this.nextObjective=saveInt(s.nextObjective,0,G21_CONFIG.objectiveTicks.length);this.objectivesCompleted=saveInt(s.objectivesCompleted,0,this.nextObjective);
  if(Object.values(this.relics).reduce((a,b)=>a+b,0)>this.objectivesCompleted)throw new RangeError('Invalid checkpoint relic progression');
  const cd=saveRecord(s.cooldown);for(const id of ['dash','brace','weaponArt'] as const)this.cooldown[id]=saveInt(cd[id],0,tick+1200);
  this.evolutionOffered=saveBool(s.evolutionOffered);this.evolution=s.evolution===null?null:saveEnum(s.evolution,this.evolutionOptions());
  if((this.evolutionOffered||this.evolution)&&xp<G21_EVOLUTION_XP||this.evolution&&!this.evolutionOffered)throw new RangeError('Invalid checkpoint evolution');
 }
 snapshot(tick:number,active:boolean,talentScale=1){
  const artName=this.evolution?G21_EVOLUTIONS[this.evolution].artName:Object.hasOwn(names,this.weapon)?names[this.weapon as keyof typeof names]:'Weapon Art';
  const abilities=(['dash','brace','weaponArt'] as const).map(id=>({id,name:id==='dash'?'Dash':id==='brace'?'Brace':artName,readyTick:this.cooldown[id],ready:active&&tick>=this.cooldown[id],activeUntil:id==='dash'?this.dashUntil:id==='brace'?this.braceUntil:this.artUntil}));
  return {profile:'g21' as const,loadout:{...this.loadout},objectivesCompleted:this.objectivesCompleted,evolution:this.evolution?{id:this.evolution,...G21_EVOLUTIONS[this.evolution]}:null,
   evolutionOffer:active&&this.evolutionOffered&&!this.evolution?{xp:G21_EVOLUTION_XP,options:this.evolutionOptions().map(id=>({id,...G21_EVOLUTIONS[id]}))}:null,
   evolutionXp:G21_EVOLUTION_XP,nextTalentXp:G21_CONFIG.xpThresholds[this.nextOffer]===undefined?null:G21_CONFIG.xpThresholds[this.nextOffer]!*talentScale,
   offer:this.offer&&active?{sequence:this.offer.sequence,xp:this.offer.xp,options:this.offer.options.map(id=>({id,...G21_TALENTS[id],rank:this.rank(id)+1}))}:null,
   talents:Object.entries(this.ranks).map(([id,rank])=>({id,rank,name:G21_TALENTS[id as G21TalentId].name})),relics:{...this.relics},abilities,
   objective:this.objective&&active?{...this.objective,position:point(this.objective.position)}:null,lastObjective:this.objectiveLast&&{...this.objectiveLast},
   chapter:tick>=32401?'Guardian Finale':tick<2700?'First Blood':tick<5400?'First Assault':tick<10800?'Bridge Under Siege':tick<18000?'Weapon Awakening':tick<27000?'The Breach':'Final Preparation'};
 }
}
