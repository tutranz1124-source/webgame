import {ELITE,rayDistance,segmentDistance} from './encounters.ts';
import {WORLD,type Vec} from './feasibility.ts';
/** Legacy first boss cadence remains available; advanced patterns are explicit opt-in. */
export const BOSS_RULES=Object.freeze({appearAt:480,hp:420,xp:12,gold:48,addThreat:20,addInterval:1.4});
export type BossTier=1|2|3;
export type BossState={tier:BossTier;attacks:number;recoveryDuration:number;pattern?:LockedBossPattern;reactorTarget?:Readonly<Vec>;laneEnd?:Readonly<Vec>};
export function bossTier(hp:number):BossTier {
  return hp<=BOSS_RULES.hp*.35?3:hp<=BOSS_RULES.hp*.7?2:1;
}
export function newBoss():BossState{return {tier:1,attacks:0,recoveryDuration:1.8};}
/** Lock tier and cadence when a new windup begins, never during a tell. */
export function beginBossAttack(state:Readonly<BossState>,hp:number):BossState {
  const tier=bossTier(hp),attacks=state.attacks+1;
  return {tier,attacks,recoveryDuration:tier===1?1.8:tier===2?1.35:attacks%2===1?.9:1.8};
}
export type BossEncounterStatus='scheduled'|'waiting'|'emerging'|'active'|'cleared';
export function bossStatus(elapsed:number,spawned:boolean,cleared:boolean,emerging:boolean):BossEncounterStatus {
  return cleared?'cleared':spawned?(emerging?'emerging':'active'):elapsed>=BOSS_RULES.appearAt?'waiting':'scheduled';
}
export function bossSpawnAllowed(liveCount:number):boolean{return liveCount<36;}
/** Boss has separate allocation; existing enemies are never removed to meet the add cap. */
export function canSpawnBossAdd(addThreat:number):boolean{return addThreat+1<=BOSS_RULES.addThreat;}

// Provisional phase-dependent HP damage factor, never immunity.
export const BOSS_ARMOR_EXPERIMENT='g14-boss-phase-armor-v1' as const;
export const BOSS_PHASE_DAMAGE_FACTORS=Object.freeze({approach:.4,windup:.75,recovery:1});
export function bossPhaseDamageFactor(phase:unknown):number{
 return typeof phase==='string'&&Object.hasOwn(BOSS_PHASE_DAMAGE_FACTORS,phase)?BOSS_PHASE_DAMAGE_FACTORS[phase as keyof typeof BOSS_PHASE_DAMAGE_FACTORS]:1;
}
export const BOSS_CADENCE_EXPERIMENT='g14-boss-cadence-v1' as const;
export const BOSS_RECOVERY_FACTORS=Object.freeze({1:1,2:.8,3:.65});
export type BossPatternKind='slam'|'reactor'|'inspection';
export const BOSS_PATTERNS=Object.freeze({
 slam:Object.freeze({range:ELITE.range,radius:ELITE.radius,windup:ELITE.windup,damage:ELITE.damage,recovery:1.8}),
 reactor:Object.freeze({range:145,radius:62,windup:1.6,damage:20,recovery:1.9}),
 inspection:Object.freeze({range:165,radius:24,length:190,windup:1.45,damage:22,recovery:1.7})
} as const);
export type LockedBossPattern=Readonly<Vec & {kind:BossPatternKind;radius:number;windup:number;damage:number;recovery:number;endX?:number;endY?:number}>;
export function nextBossPattern(state:Readonly<BossState>,hp:number):BossPatternKind{
 const tier=bossTier(hp);
 return tier===1?'slam':tier===2?(['reactor','slam'] as const)[state.attacks%2]: (['inspection','reactor','slam'] as const)[state.attacks%3];
}
/** Lock all collision data at the actual start of a windup. No later retargeting. */
export function beginAdvancedBossAttack(state:Readonly<BossState>,hp:number,origin:Readonly<Vec>,target:Readonly<Vec>,cadenceStudy=false):BossState {
 const kind=nextBossPattern(state,hp),r=BOSS_PATTERNS[kind],next=beginBossAttack(state,hp);
 let geometry:Vec&{endX?:number;endY?:number}=kind==='reactor'?{x:target.x,y:target.y}:{x:origin.x,y:origin.y};
 if(kind==='inspection'){
  const dx=target.x-origin.x,dy=target.y-origin.y,d=Math.hypot(dx,dy),ux=d>1e-8?dx/d:0,uy=d>1e-8?dy/d:1;
  const length=rayDistance(origin.x,origin.y,ux,uy,WORLD,BOSS_PATTERNS.inspection.length);
  geometry={x:origin.x,y:origin.y,endX:origin.x+ux*length,endY:origin.y+uy*length};
 }
 // Only recovery changes, locked together with the accepted attack.
 const recovery=cadenceStudy===true?r.recovery*BOSS_RECOVERY_FACTORS[next.tier]:r.recovery;
 const pattern=Object.freeze({...geometry,kind,radius:r.radius,windup:r.windup,damage:r.damage,recovery});
 return {...next,recoveryDuration:recovery,pattern,...(kind==='reactor'?{reactorTarget:Object.freeze({x:pattern.x,y:pattern.y})}:{}),...(kind==='inspection'?{laneEnd:Object.freeze({x:pattern.endX!,y:pattern.endY!})}:{})};
}
/** Shared collision/steering geometry: circle or finite capsule, including end caps. */
export function bossPatternDistance(p:Readonly<LockedBossPattern>,point:Readonly<Vec>):number {
 return p.kind==='inspection'?segmentDistance(point.x,point.y,p.x,p.y,p.endX!,p.endY!):Math.hypot(point.x-p.x,point.y-p.y);
}
export function bossPatternHits(p:Readonly<LockedBossPattern>,point:Readonly<Vec>):boolean {
 return bossPatternDistance(p,point)<=p.radius;
}
export function bossPatternWarning(id:number,p:Readonly<LockedBossPattern>,remaining:number){
 return Object.freeze({id,kind:p.kind,x:p.x,y:p.y,radius:p.radius,progress:Math.max(0,Math.min(1,1-remaining/p.windup)),...(p.kind==='inspection'?{endX:p.endX!,endY:p.endY!}:{})});
}
