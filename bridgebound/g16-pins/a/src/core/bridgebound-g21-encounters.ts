// Bounded deterministic ranged encounters. Independent of melee animation contracts.
import type {Vec,BattlefieldBounds} from './feasibility.ts';
type Point=Readonly<Vec>;
export type G21HazardKind='hexBolt'|'guardianPulse'|'guardianRing';
export type G21Hazard=Readonly<{id:number;sourceId:number;kind:G21HazardKind;origin:Point;target:Point;position:Point;startTick:number;releaseTick:number;expiresTick:number;radius:number;innerRadius?:number;damage:number;phase:'warning'|'flight'}>;
export type G21HazardEvent=
 | {kind:'g21HazardStarted'|'g21HazardReleased';hazard:G21Hazard}
 | {kind:'g21HazardEnded';hazardId:number;sourceId:number;hazardKind:G21HazardKind;reason:'hit'|'miss'|'cancelled'}
 | {kind:'g21HazardDamage';hazardId:number;sourceId:number;targetId:0;hazardKind:G21HazardKind|'forgeVent';targetPosition:Point;hpDamage:number;mitigatedDamage:number;g21BraceMitigation:number;targetHp:number;result:'hit'|'fatal'};
export const G21_ENCOUNTER_CONFIG=Object.freeze({hexRange:104,hexMinRange:55,hexWindup:42,hexFlight:32,hexRadius:5,hexDamage:9,hexCooldown:240,pulseWindup:66,pulseRadius:35,pulseDamage:16,pulseCooldown:420,maxHazards:2} as const);
const point=(p:Point):Point=>({x:p.x,y:p.y});
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export function inBlast(h:G21Hazard,player:Point,playerRadius:number){
 const d=distance(player,h.target);
 return d<=h.radius+playerRadius&&(!h.innerRadius||d+playerRadius>=h.innerRadius);
}
export function segmentDistance(p:Point,a:Point,b:Point):number{
 const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
 const t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len)):0;
 return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}
export class G21Encounters{
 private nextId=1;
 private hazards:G21Hazard[]=[];
 private nextCastTick=0;
 private readonly cooldown=new Map<number,number>();
 warning(id:number){return this.hazards.some(h=>h.sourceId===id&&h.phase==='warning');}
 snapshot(){return this.hazards.map(h=>({...h,origin:point(h.origin),target:point(h.target),position:point(h.position)}));}
 clear(){this.hazards=[];this.cooldown.clear();}
 removeSource(id:number,emit:(e:G21HazardEvent)=>void){
  this.cooldown.delete(id);
  for(const h of this.hazards.filter(h=>h.sourceId===id&&h.phase==='warning'))this.end(h,'cancelled',emit);
 }
 private end(h:G21Hazard,reason:'hit'|'miss'|'cancelled',emit:(e:G21HazardEvent)=>void){
  this.hazards=this.hazards.filter(x=>x.id!==h.id);
  emit({kind:'g21HazardEnded',hazardId:h.id,sourceId:h.sourceId,hazardKind:h.kind,reason});
 }
 cast(tick:number,sourceId:number,kind:G21HazardKind,origin:Point,player:Point,bounds:BattlefieldBounds,damagePercent:number,emit:(e:G21HazardEvent)=>void,bonusDamage=0,dual=false):boolean{
  const c=G21_ENCOUNTER_CONFIG;
  if(this.hazards.length>=c.maxHazards||(!dual&&(tick<this.nextCastTick||tick<(this.cooldown.get(sourceId)??0)||this.hazards.some(h=>h.sourceId===sourceId))))return false;
  const d=distance(origin,player);
  if(kind==='hexBolt'&&(d>c.hexRange||d<c.hexMinRange))return false;
  const releaseTick=tick+(kind==='hexBolt'?c.hexWindup:kind==='guardianRing'?84:c.pulseWindup)+(dual?12:0);
  // Fixed ray extends beyond the original aim point; collision is swept each tick.
  let target=point(player);
  if(kind==='hexBolt'){
   const dx=(player.x-origin.x)/d,dy=(player.y-origin.y)/d;
   const limitX=dx>0?(bounds.maxX-origin.x)/dx:dx<0?(bounds.minX-origin.x)/dx:Infinity;
   const limitY=dy>0?(bounds.maxZ-origin.y)/dy:dy<0?(bounds.minZ-origin.y)/dy:Infinity;
   const length=Math.max(0,Math.min(c.hexRange,limitX,limitY));
   target={x:origin.x+dx*length,y:origin.y+dy*length};
  }
  if(kind==='guardianRing')target=point(origin);
  const raw=(kind==='hexBolt'?c.hexDamage:kind==='guardianRing'?22:c.pulseDamage)+bonusDamage;
  const h:G21Hazard={id:this.nextId++,sourceId,kind,origin:point(origin),target,position:point(origin),startTick:tick,releaseTick,expiresTick:releaseTick+(kind==='hexBolt'?c.hexFlight:0),radius:kind==='hexBolt'?c.hexRadius:kind==='guardianRing'?68:c.pulseRadius,...(kind==='guardianRing'?{innerRadius:30}:{}),damage:raw+Math.floor(raw*damagePercent/100),phase:'warning'};
  if(!dual){this.cooldown.set(sourceId,tick+(kind==='hexBolt'?c.hexCooldown:c.pulseCooldown));this.nextCastTick=tick+60;}
  this.hazards.push(h);emit({kind:'g21HazardStarted',hazard:h});return true;
 }
 advance(tick:number,player:Point,playerRadius:number,alive:(id:number)=>boolean,hit:(h:G21Hazard)=>boolean,emit:(e:G21HazardEvent)=>void){
  for(const old of [...this.hazards]){
   if(!this.hazards.some(h=>h.id===old.id))continue;
   let h=old;
   if(h.phase==='warning'){
    if(!alive(h.sourceId)){this.end(h,'cancelled',emit);continue;}
    if(tick<h.releaseTick)continue;
    h={...h,phase:'flight'};this.hazards=this.hazards.map(x=>x.id===h.id?h:x);
    emit({kind:'g21HazardReleased',hazard:h});
    if(h.kind!=='hexBolt'){
     const landed=inBlast(h,player,playerRadius);
     this.end(h,landed?'hit':'miss',emit);if(landed&&hit(h))return;continue;
    }
   }
   const t=Math.min(1,Math.max(0,(tick-h.releaseTick)/(h.expiresTick-h.releaseTick)));
   const next={x:h.origin.x+(h.target.x-h.origin.x)*t,y:h.origin.y+(h.target.y-h.origin.y)*t};
   const landed=segmentDistance(player,h.position,next)<=h.radius+playerRadius;
   if(landed){this.end(h,'hit',emit);if(hit(h))return;continue;}
   if(tick>=h.expiresTick){this.end(h,'miss',emit);continue;}
   this.hazards=this.hazards.map(x=>x.id===h.id?{...h,position:next}:x);
  }
 }
}
