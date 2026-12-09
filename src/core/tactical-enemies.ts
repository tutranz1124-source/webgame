/** Experimental tactical enemy primitives. */
import type { Vec } from './feasibility.ts';
export const TANK_RULES=Object.freeze({hp:90,frontCosine:.5,frontMultiplier:.4});
export const SUPPORT_RULES=Object.freeze({hp:38,charges:3,range:120,shieldHp:12,duration:3,cooldown:4});
export const CONTROLLER_RULES=Object.freeze({hp:36,range:160,radius:72,windup:1.1,duration:2.5,speedFactor:.7});
const finite=(p:Readonly<Vec>)=>Number.isFinite(p.x)&&Number.isFinite(p.y);
const distance=(a:Readonly<Vec>,b:Readonly<Vec>)=>Math.hypot(a.x-b.x,a.y-b.y);
export type DirectAttack='spit'|'slap'|'bubble'|'electric';
/** Frontal directional guard affects direct attacks only; no reduction for splash/electric. */
export function tankDamage(base:number,center:Readonly<Vec>,facing:Readonly<Vec>,source:Readonly<Vec>,kind:DirectAttack):number {
 if(!Number.isFinite(base)||base<=0)return 0;
 if(kind!=='spit'&&kind!=='slap'||!finite(center)||!finite(facing)||!finite(source))return base;
 const dx=source.x-center.x,dy=source.y-center.y,d=Math.hypot(dx,dy),f=Math.hypot(facing.x,facing.y);
 if(d<1e-8||f<1e-8)return base;
 return (dx*facing.x+dy*facing.y)/(d*f)>=TANK_RULES.frontCosine?base*TANK_RULES.frontMultiplier:base;
}
export type SupportState=Readonly<{charges:number;readyAt:number}>;
export type AllyShield=Readonly<{sourceId:number;hp:number;expiresAt:number}>;
export type SupportTarget=Readonly<Vec & {id:number;hp:number;emergesAt?:number;shield?:AllyShield;boss?:unknown}>;
export function newSupport():SupportState{return Object.freeze({charges:SUPPORT_RULES.charges,readyAt:0});}
export function supportGrant(self:SupportTarget,state:SupportState,targets:readonly SupportTarget[],elapsed:number):Readonly<{state:SupportState;targetId:number;shield:AllyShield}>|null {
 if(!finite(self)||!Number.isFinite(elapsed)||self.hp<=0||(self.emergesAt??0)>elapsed||!Number.isInteger(state.charges)||state.charges<1||state.charges>SUPPORT_RULES.charges||!Number.isFinite(state.readyAt)||elapsed<state.readyAt)return null;
 let target:SupportTarget|undefined,best:number=SUPPORT_RULES.range;
 for(const e of targets){
  if(e.id===self.id||e.hp<=0||e.boss||(e.emergesAt??0)>elapsed||!finite(e)||(e.shield&&e.shield.hp>0&&e.shield.expiresAt>elapsed))continue;
  const d=distance(self,e);if(d<=best&&(!target||d<best||e.id<target.id)){target=e;best=d;}
 }
 if(!target)return null;
 return Object.freeze({state:Object.freeze({charges:state.charges-1,readyAt:elapsed+SUPPORT_RULES.cooldown}),targetId:target.id,shield:Object.freeze({sourceId:self.id,hp:SUPPORT_RULES.shieldHp,expiresAt:elapsed+SUPPORT_RULES.duration})});
}
/** Shield absorbs only its finite remaining charge, then actual HP damage proceeds. */
export function absorbShield(shield:AllyShield|undefined,damage:number,elapsed:number):Readonly<{damage:number;shield:AllyShield|null;absorbed:number}> {
 if(!Number.isFinite(damage)||damage<=0)return Object.freeze({damage:0,shield:shield??null,absorbed:0});
 if(!shield||shield.expiresAt<=elapsed||!Number.isFinite(shield.hp)||shield.hp<=0)return Object.freeze({damage,shield:null,absorbed:0});
 const absorbed=Math.min(damage,shield.hp),remaining=shield.hp-absorbed;
 return Object.freeze({damage:damage-absorbed,absorbed,shield:remaining>0?Object.freeze({...shield,hp:remaining}):null});
}
export type ControlZone=Readonly<Vec & {sourceId:number;startsAt:number;endsAt:number;radius:number}>;
/** Position is locked at tell creation; caller owns spawn/attack concurrency. */
export function lockControlZone(source:SupportTarget,player:Readonly<Vec>,elapsed:number):ControlZone|null {
 if(!finite(source)||!finite(player)||!Number.isFinite(elapsed)||source.hp<=0||(source.emergesAt??0)>elapsed||distance(source,player)>CONTROLLER_RULES.range)return null;
 return Object.freeze({sourceId:source.id,x:player.x,y:player.y,startsAt:elapsed+CONTROLLER_RULES.windup,endsAt:elapsed+CONTROLLER_RULES.windup+CONTROLLER_RULES.duration,radius:CONTROLLER_RULES.radius});
}
/** Strongest effect only, never multiplied by overlapping zones. */
export function controlSpeedFactor(zones:readonly ControlZone[],p:Readonly<Vec>,elapsed:number):number {
 if(!finite(p)||!Number.isFinite(elapsed))return 1;
 return zones.some(z=>z.startsAt<=elapsed&&elapsed<z.endsAt&&distance(z,p)<=z.radius)?CONTROLLER_RULES.speedFactor:1;
}

export type TacticalKind='tank'|'support'|'controller';
export type TacticalState={kind:'tank';facing:Vec;turnAt:number}|{kind:'support';support:SupportState}|{kind:'controller';readyAt:number};
export const TACTICAL_SPAWN=Object.freeze({appearAt:180,every:9,threat:3,capPerKind:1,tankSpeed:32,tankTurnInterval:1.4,supportSpeed:42,controllerSpeed:38,controllerCooldown:3.5});
export function newTactical(kind:TacticalKind):TacticalState {
 if(kind==='tank')return {kind,facing:{x:1,y:0},turnAt:0};
 if(kind==='support')return {kind,support:newSupport()};
 return {kind,readyAt:0};
}
export function chooseTactical(spawned:number,elapsed:number,actors:readonly Readonly<{hp:number;tactical?:TacticalState}>[]):TacticalKind|null {
 if(elapsed<TACTICAL_SPAWN.appearAt||spawned%TACTICAL_SPAWN.every!==0)return null;
 const kinds=['tank','support','controller'] as const,kind=kinds[Math.floor(spawned/TACTICAL_SPAWN.every)%kinds.length];
 return actors.filter(e=>e.hp>0&&e.tactical?.kind===kind).length<TACTICAL_SPAWN.capPerKind?kind:null;
}
export function tacticalHp(kind:TacticalKind):number{return kind==='tank'?TANK_RULES.hp:kind==='support'?SUPPORT_RULES.hp:CONTROLLER_RULES.hp;}
