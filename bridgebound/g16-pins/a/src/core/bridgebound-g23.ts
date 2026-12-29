// G23/G53 optional route, earned ultimate and expanded legendary draft. Simulation only.
import {saveRecord,saveInt,saveBool,saveEnum} from './bridgebound-checkpoint.ts';
import type {Vec,BattlefieldBounds} from './feasibility.ts';
import type {WeaponId} from './bridgebound-weapon-roster.ts';
export const G23_ROUTES=Object.freeze({
 citadel:{name:'Ashen Citadel',description:'Cross the central ward to recover Brace faster.',zone:'ward'},
 frost:{name:'Frost Causeway',description:'Use the side lanes for faster movement.',zone:'wind'},
 hollow:{name:'Hollow Reliquary',description:'Fight inside the central sanctum to earn bonus ultimate charge.',zone:'focus'}
} as const);
export const G23_LEGENDS=Object.freeze({
 sundering:{name:'Sundering Star',description:'Ultimate gains 10 first-contact damage.'},
 renewal:{name:'Heart of Dawn',description:'Ultimate direct kill restores up to 12 HP once per attack.'},
 echo:{name:'Echo Crown',description:'Ultimate costs 70 charge instead of 100.'},
 tempest:{name:'Tempest Surge',description:'Ultimate gains +14 first-contact damage and +6 follow-up damage.'},
 vanguard:{name:'Aegis Sovereign',description:'Ultimate costs 80 charge, gains +6 damage, and restores 8 HP on direct kill.'}
} as const);
export type G23Route=keyof typeof G23_ROUTES;
export type G23Legend=keyof typeof G23_LEGENDS;
export type G23Choice=Readonly<{runId:string;id:G23Legend}>;
export type G23Ultimate=Readonly<{runId:string}>;
export type G23Commit=Readonly<{ultimate:true;bonus:number;second:number;heal:number}>;
export type G23Event=
 | {kind:'g23UltimatePrimed';charge:number;expiresTick:number}
 | {kind:'g23UltimateCommitted';attackId:number;bonus:number}
 | {kind:'g23LegendOffered';xp:number}
 | {kind:'g23LegendChosen';legend:G23Legend};
const legendXp=360;
const names={warGauntlets:'Earthshatter',dualBlades:'Astral Sever',claws:'Nightfall'} as const;
export class G23Identity{
 private readonly route:G23Route;
 private readonly weapon:WeaponId;
 private charge=0;
 private primedUntil=0;
 private legend:G23Legend|null=null;
 private offered=false;
 private healedAttack=0;
 private lastChargeAttack=0;
 constructor(route:G23Route,weapon:WeaponId){
  if(!Object.hasOwn(G23_ROUTES,route))throw new RangeError('Invalid G23 route');
  this.route=route;this.weapon=weapon;
 }
 zones(b:BattlefieldBounds){
  const x=(b.minX+b.maxX)/2,y=(b.minZ+b.maxZ)/2,w=b.maxX-b.minX,h=b.maxZ-b.minZ;
  return this.route==='frost'?[{x,y:y-h*.32,radius:44},{x,y:y+h*.32,radius:44}]:
   [{x,y,radius:this.route==='citadel'?55:65}];
 }
 inside(p:Vec,b:BattlefieldBounds){return this.zones(b).some(z=>Math.hypot(p.x-z.x,p.y-z.y)<=z.radius);}
 movement(p:Vec,b:BattlefieldBounds){return this.route==='frost'&&this.inside(p,b)?1.18:1;}
 braceReduction(p:Vec,b:BattlefieldBounds){return this.route==='citadel'&&this.inside(p,b)?90:0;}
 contact(attackId:number,p:Vec,b:BattlefieldBounds,ultimate:boolean){
  if(ultimate||attackId===this.lastChargeAttack)return;
  this.lastChargeAttack=attackId;this.charge=Math.min(100,this.charge+(this.route==='hollow'&&this.inside(p,b)?8:5));
 }
 kill(attackId:number,ultimate:boolean,heal:number,restore:(n:number)=>void){
  if(!ultimate)this.charge=Math.min(100,this.charge+7);
  if(ultimate&&heal>0&&attackId!==this.healedAttack){this.healedAttack=attackId;restore(heal);}
 }
 addCharge(amount:number){if(amount>0)this.charge=Math.min(100,this.charge+Math.floor(amount));}
 cost(){return this.legend==='echo'?70:this.legend==='vanguard'?80:100;}
 prime(tick:number,emit:(e:G23Event)=>void){
  if(tick<this.primedUntil||this.charge<this.cost())return false;
  this.charge-=this.cost();this.primedUntil=tick+300;
  emit({kind:'g23UltimatePrimed',charge:this.charge,expiresTick:this.primedUntil});return true;
 }
 commit(tick:number,attackId:number,emit:(e:G23Event)=>void):G23Commit|undefined{
  if(tick>=this.primedUntil)return;
  this.primedUntil=0;
  const legendBonus=this.legend==='sundering'?10:this.legend==='tempest'?14:this.legend==='vanguard'?6:0;
  const bonus=(this.weapon==='warGauntlets'?28:this.weapon==='dualBlades'?18:22)+legendBonus;
  const second=(this.weapon==='dualBlades'?10:0)+(this.legend==='tempest'?6:0);
  const heal=this.legend==='renewal'?12:this.legend==='vanguard'?8:0;
  emit({kind:'g23UltimateCommitted',attackId,bonus});
  return Object.freeze({ultimate:true,bonus,second,heal});
 }
 advance(xp:number,emit:(e:G23Event)=>void){if(!this.offered&&xp>=legendXp){this.offered=true;emit({kind:'g23LegendOffered',xp:legendXp});}}
 choose(id:G23Legend,emit:(e:G23Event)=>void){
  if(!this.offered||this.legend||!Object.hasOwn(G23_LEGENDS,id))return false;
  this.legend=id;emit({kind:'g23LegendChosen',legend:id});return true;
 }
 checkpoint(){return {charge:this.charge,legend:this.legend,offered:this.offered};}
 restore(value:unknown,xp:number){
  const s=saveRecord(value,'ultimate');this.charge=saveInt(s.charge,0,100);this.legend=s.legend===null?null:saveEnum(s.legend,Object.keys(G23_LEGENDS) as G23Legend[]);this.offered=saveBool(s.offered);
  if((this.legend||this.offered)&&xp<legendXp||this.legend&&!this.offered)throw new RangeError('Invalid checkpoint legendary');
 }
 snapshot(tick:number,p:Vec,b:BattlefieldBounds,active:boolean){
  return {profile:'g23' as const,route:{id:this.route,...G23_ROUTES[this.route]},zones:this.zones(b),inside:this.inside(p,b),
   ultimate:{name:names[this.weapon as keyof typeof names]??'Ultimate',charge:this.charge,cost:this.cost(),ready:active&&this.charge>=this.cost()&&tick>=this.primedUntil,primedUntil:this.primedUntil},
   legend:this.legend?{id:this.legend,...G23_LEGENDS[this.legend]}:null,legendOffer:active&&this.offered&&!this.legend?Object.entries(G23_LEGENDS).map(([id,v])=>({id,...v})):null};
 }
}
