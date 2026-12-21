// G22/G44/G53 optional expedition layer. Deterministic, bounded, no UI or storage authority.
import {saveRecord,saveInt,saveRanks} from './bridgebound-checkpoint.ts';
import type {Vec,BattlefieldBounds} from './feasibility.ts';
type Point=Readonly<Vec>;
export const G22_REGIONS=Object.freeze([
 {id:'gate',name:'The Fallen Gate',tick:0,description:'Opening skirmishes. First trader arrives at 30s.'},
 {id:'forge',name:'Ember Forge',tick:5400,description:'Orange vents erupt after a visible warning. Champions enter the siege.'},
 {id:'sanctum',name:'Hollow Sanctum',tick:12600,description:'Violet vents and tougher marked enemy commitments.'},
 {id:'breach',name:'The Last Breach',tick:21600,description:'More frequent vents. Prepare for the Guardian.'}
] as const);
export const G22_STOCK=Object.freeze({
 mend:{name:'Field Rations',cost:4,description:'Restore up to 18 HP immediately.'},
 edge:{name:'Honed Blade',cost:6,description:'+2 first-contact damage per rank.'},
 ward:{name:'Warding Plate',cost:6,description:'+2 Brace mitigation per rank.'},
 haste:{name:'Swift Boots',cost:5,description:'Dash cooldown reduced by 30 ticks per rank.'},
 art:{name:'Art Focus',cost:7,description:'+3 Weapon Art first-contact damage per rank.'},
 tonic:{name:'Aegis Tonic',cost:5,description:'Restore up to 28 HP immediately.'},
 oil:{name:'Tempered Oil',cost:8,description:'+2 first-contact and +3 Weapon Art damage per rank.'},
 elixir:{name:'Titan Elixir',cost:9,description:'Restore 24 HP and gain +2 first-contact damage & +2 Brace mitigation per rank.'}
} as const);
export type G22StockId=keyof typeof G22_STOCK;
export type G22Modifier='frenzied'|'armored'|'champion';
export type G22Purchase=Readonly<{runId:string;sequence:number;id:G22StockId}>;
export type G22Event=
 | {kind:'g22RegionEntered';region:string}
 | {kind:'g22CoinsEarned';amount:number;balance:number;actorId:number}
 | {kind:'g22MerchantOpened';sequence:number;position:Point;expiresTick:number}
 | {kind:'g22MerchantClosed';sequence:number}
 | {kind:'g22Purchase';sequence:number;item:G22StockId;cost:number;balance:number;rank:number}
 | {kind:'g22VentWarning';id:number;position:Point;releaseTick:number;radius:number}
 | {kind:'g22VentEnded';id:number;hit:boolean};
type Merchant=Readonly<{sequence:number;position:Point;expiresTick:number;options:readonly G22StockId[]}>;
type Vent=Readonly<{id:number;position:Point;releaseTick:number;radius:number}>;
const merchantTicks=[1800,6600,13200,21000,27600,34800,42000,49200,56400,63600] as const;
const stock=Object.keys(G22_STOCK) as G22StockId[];
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const mod=(n:number,m:number)=>((n%m)+m)%m;
export function g22ModifierAt(tick:number,id:number,elite:boolean):G22Modifier|null{
 if(elite)return tick>=5400?'champion':null;
 if(tick>=12600&&id%8===0)return 'armored';
 if(tick>=5400&&id%6===0)return 'frenzied';
 return null;
}
export class G22Expedition{
 private readonly seed:number;
 private regionIndex=0;
 private coins=0;
 private ranks:Partial<Record<G22StockId,number>>={};
 private merchant:Merchant|null=null;
 private nextMerchant=0;
 private vent:Vent|null=null;
 private ventId=0;
 private nextVent=5700;
 private championKills=0;
 constructor(seed:number){this.seed=seed;}
 private owned(id:G22StockId){return this.ranks[id]??0;}
 rank(id:G22StockId){return this.owned(id)+(id==='edge'||id==='art'?this.owned('oil'):0)+(id==='edge'||id==='ward'?this.owned('elixir'):0);}
 onKill(actorId:number,elite:boolean,champion:boolean,emit:(e:G22Event)=>void){
  const amount=champion?5:elite?3:1;this.coins=Math.min(999,this.coins+amount);
  if(champion)this.championKills++;
  emit({kind:'g22CoinsEarned',amount,balance:this.coins,actorId});
 }
 purchase(tick:number,command:G22Purchase,p:Point,emit:(e:G22Event)=>void,heal:(n:number)=>void){
  const m=this.merchant;if(!m||tick>=m.expiresTick||m.sequence!==command.sequence||dist(p,m.position)>38||!m.options.includes(command.id))return false;
  const item=G22_STOCK[command.id],rank=this.owned(command.id);
  if(this.coins<item.cost||rank>=2)return false;
  this.coins-=item.cost;this.ranks[command.id]=rank+1;
  this.merchant={...m,options:m.options.filter(id=>id!==command.id)};
  emit({kind:'g22Purchase',sequence:m.sequence,item:command.id,cost:item.cost,balance:this.coins,rank:rank+1});
  if(command.id==='mend')heal(18);
  if(command.id==='tonic')heal(28);
  if(command.id==='elixir')heal(24);
  return true;
 }
 advance(tick:number,p:Point,bounds:BattlefieldBounds,playerRadius:number,emit:(e:G22Event)=>void,hit:(v:Vent)=>boolean,progressTick=tick){
  let next=0;for(let i=1;i<G22_REGIONS.length;i++)if(progressTick>=G22_REGIONS[i]!.tick)next=i;
  if(next!==this.regionIndex){this.regionIndex=next;emit({kind:'g22RegionEntered',region:G22_REGIONS[next]!.id});}
  if(this.merchant&&tick>=this.merchant.expiresTick){emit({kind:'g22MerchantClosed',sequence:this.merchant.sequence});this.merchant=null;}
  const due=merchantTicks[this.nextMerchant];
  if(!this.merchant&&due!==undefined&&tick>=due){
   const sequence=++this.nextMerchant;
   const position={x:bounds.minX+(bounds.maxX-bounds.minX)*(p.x<(bounds.minX+bounds.maxX)/2?.72:.28),y:(bounds.minZ+bounds.maxZ)/2};
   const offset=mod(this.seed+sequence-1,stock.length);
   const options=stock.map((_,i)=>stock[(offset+i)%stock.length]!).filter(id=>this.owned(id)<2).slice(0,3);
   this.merchant={sequence,position,expiresTick:tick+1500,options};
   emit({kind:'g22MerchantOpened',sequence,position:{...position},expiresTick:this.merchant.expiresTick});
  }
  if(this.vent&&tick>=this.vent.releaseTick){
   const v=this.vent;this.vent=null;
   const landed=dist(p,v.position)<=v.radius+playerRadius;
   emit({kind:'g22VentEnded',id:v.id,hit:landed});
   if(landed&&hit(v))return;
  }
  if(!this.vent&&tick>=this.nextVent&&progressTick>=5700&&progressTick<32401){
   const radius=24,margin=radius+playerRadius;
   const position={x:Math.max(bounds.minX+margin,Math.min(bounds.maxX-margin,p.x)),y:Math.max(bounds.minZ+margin,Math.min(bounds.maxZ-margin,p.y))};
   this.vent={id:++this.ventId,position,releaseTick:tick+90,radius};
   this.nextVent=tick+(this.regionIndex===3?480:this.regionIndex===2?660:900);
   emit({kind:'g22VentWarning',id:this.vent.id,position:{...position},releaseTick:this.vent.releaseTick,radius});
  }
 }
 checkpoint(){return {regionIndex:this.regionIndex,coins:this.coins,ranks:{...this.ranks},nextMerchant:this.nextMerchant,nextVent:this.nextVent,ventId:this.ventId,championKills:this.championKills};}
 restore(value:unknown,tick:number){
  const s=saveRecord(value,'expedition');this.regionIndex=saveInt(s.regionIndex,0,G22_REGIONS.length-1);this.coins=saveInt(s.coins,0,999);this.ranks=saveRanks(s.ranks,stock,2);
  this.nextMerchant=saveInt(s.nextMerchant,0,merchantTicks.length);this.nextVent=saveInt(s.nextVent,0,Math.max(5700,tick+900));this.ventId=saveInt(s.ventId,0,100000000);this.championKills=saveInt(s.championKills,0,100000000);
 }
 snapshot(tick:number,p:Point,active:boolean){
  return {profile:'g22' as const,region:{...G22_REGIONS[this.regionIndex]!},coins:this.coins,championKills:this.championKills,
   purchases:Object.entries(this.ranks).map(([id,rank])=>({id,rank,name:G22_STOCK[id as G22StockId].name})),
   merchant:active&&this.merchant?{...this.merchant,position:{...this.merchant.position},inRange:dist(p,this.merchant.position)<=38,options:this.merchant.options.map(id=>({id,...G22_STOCK[id],rank:this.owned(id)+1,affordable:this.coins>=G22_STOCK[id].cost}))}:null,
   vent:active&&this.vent?{...this.vent,position:{...this.vent.position}}:null};
 }
}
