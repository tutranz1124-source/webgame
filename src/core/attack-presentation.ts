// Read-only animation contract. This module never advances combat or creates hits.
import type {BossPatternKind} from './boss-director.ts';
import {STEP,type Vec} from './feasibility.ts';
export type PlayerAttackWeapon='spit'|'slappy'|'bubble'|'wiring'|'shock'|'slobber'|'acid'|'handshake'|'neural'|'kinetic'|'fortress'|'tendril'|'bone'|'acidTrail'|'parasiteSeeds'|'toxicGlands'|'bioelectricHorn'|'pistonFist'|'returningSpine'|'sporeMortar'|'reactiveCarapace';
export type AttackPhase='anticipation'|'active'|'follow-through'|'recovery'|'interrupted';
export type PlayerAttackSnapshot=Readonly<{id:number;weapon:PlayerAttackWeapon;phase:AttackPhase;progress:number;heading?:number;releasedAt:number}>;
export type EnemyAttackKind='charger'|'shooter'|'elite'|'boss'|'toxic'|'exploder'|'controller';
export type EnemyAttackStart=Readonly<Vec & {id:number;actorId:number;kind:EnemyAttackKind;startedAt:number;windup:number;heading?:number;radius?:number;length?:number;attackTier?:number;pattern?:BossPatternKind;endX?:number;endY?:number;releasedAt?:number;projectileId?:number}>;
export type EnemyAttackSnapshot=EnemyAttackStart&Readonly<{phase:AttackPhase;progress:number}>;
const unit=(v:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
// World +Z forward (renderer x,z = simulation x,y), not atan2(y,x) combat cue convention.
export const worldHeading=(dx:number,dy:number):number=>Math.atan2(dx,dy);
type Release=Readonly<{id:number;weapon:PlayerAttackWeapon;releasedAt:number;heading?:number;visualWindow:number;cooldown:number}>;
export class AttackPresentation {
 private sequence=0;
 private readonly player=new Map<PlayerAttackWeapon,Release>();
 private readonly enemy=new Map<number,EnemyAttackStart>();
 release(weapon:PlayerAttackWeapon,at:number,cooldown:number,visualWindow:number,heading?:number):number{
  const id=++this.sequence;
  this.player.set(weapon,Object.freeze({id,weapon,releasedAt:at,cooldown,visualWindow,...(Number.isFinite(heading)?{heading}:{})}));
  return id;
 }
 players(at:number,ranks:Readonly<Record<PlayerAttackWeapon,number>>,remaining:(weapon:PlayerAttackWeapon)=>number):readonly PlayerAttackSnapshot[]{
  const out:PlayerAttackSnapshot[]=[];
  for(const a of this.player.values()){
   if(!(ranks[a.weapon]>0)||at<a.releasedAt)continue;
   const age=at-a.releasedAt,left=remaining(a.weapon);
   // Post-release presentation phases only. Active is an accepted release in this simulation step;
   // follow-through is bounded visual recovery, never an additional damaging window.
   const active=age<STEP-1e-8,follow=!active&&age<a.visualWindow;
   if(!active&&!follow&&!(left>0))continue;
   out.push(Object.freeze({id:a.id,weapon:a.weapon,releasedAt:a.releasedAt,phase:active?'active':follow?'follow-through':'recovery',progress:active?unit(age/STEP):follow?unit((age-STEP)/(a.visualWindow-STEP)):unit(1-left/a.cooldown),...(a.heading===undefined?{}:{heading:a.heading})}));
  }
  return Object.freeze(out.sort((a,b)=>a.id-b.id));
 }
 begin(actorId:number,kind:EnemyAttackKind,at:number,windup:number,geometry:Vec&{heading?:number;radius?:number;length?:number;attackTier?:number;pattern?:BossPatternKind;endX?:number;endY?:number}):void{
  this.enemy.set(actorId,Object.freeze({id:++this.sequence,actorId,kind,startedAt:at,windup,...geometry}));
 }
 releaseEnemy(actorId:number,at:number,projectileId?:number):void{
  const a=this.enemy.get(actorId);if(!a||a.releasedAt!==undefined)return;
  this.enemy.set(actorId,Object.freeze({...a,releasedAt:at,...(projectileId===undefined?{}:{projectileId})}));
 }
 sampleEnemy(actorId:number,phase:AttackPhase,progress:number):EnemyAttackSnapshot|null{
  const a=this.enemy.get(actorId);return a?Object.freeze({...a,phase,progress:unit(progress)}):null;
 }
 getEnemy(actorId:number):EnemyAttackStart|undefined{return this.enemy.get(actorId);}
 retainEnemies(ids:ReadonlySet<number>):void{for(const id of this.enemy.keys())if(!ids.has(id))this.enemy.delete(id);}
}
