// Select at most one live threatening projectile in the actual cast footprint.
// No collision prediction is used to grant a hit; only current projectile position is intercepted.
import {SHOOTER} from './encounters.ts';
type Point=Readonly<{x:number;y:number}>;
type Projectile=Point&Readonly<{id:number;vx:number;vy:number;life:number;damage:number}>;
export type InterceptReceipt=Readonly<Point & {projectileId:number}>;
export type CounterplayWeapon='kinetic'|'tendril'|'bone';
export function selectIntercept<T extends Projectile>(origin:Point,shots:readonly T[],radius:number,halfAngle:number,angle?:number):T|null{
 if(![origin.x,origin.y,radius,halfAngle].every(Number.isFinite)||radius<=0||halfAngle<=0||halfAngle>Math.PI||(angle!==undefined&&!Number.isFinite(angle)))return null;
 let best:T|null=null,firstTime=Infinity;
 for(const s of shots){
  if(![s.id,s.x,s.y,s.vx,s.vy,s.life,s.damage].every(Number.isFinite)||!Number.isSafeInteger(s.id)||s.life<=0||s.damage<=0)continue;
  const dx=s.x-origin.x,dy=s.y-origin.y,d=Math.hypot(dx,dy);
  if(d>radius||d===0)continue;
  if(angle!==undefined&&halfAngle<Math.PI&&dx*Math.cos(angle)+dy*Math.sin(angle)<d*Math.cos(halfAngle)-1e-9)continue;
  const speed2=s.vx*s.vx+s.vy*s.vy,dot=dx*s.vx+dy*s.vy;
  if(!Number.isFinite(speed2)||speed2<=0||dot>=0)continue;
  // Reject outgoing, harmless near-misses and shots that expire before reaching the hit circle.
  const closest=Math.min(s.life,-dot/speed2);
  if(Math.hypot(dx+s.vx*closest,dy+s.vy*closest)>SHOOTER.hitRadius+1e-9)continue;
  const discriminant=Math.max(0,dot*dot-speed2*(d*d-SHOOTER.hitRadius*SHOOTER.hitRadius));
  const contact=Math.max(0,(-dot-Math.sqrt(discriminant))/speed2);
  if(contact<firstTime||(contact===firstTime&&best!==null&&s.id<best.id)){best=s;firstTime=contact;}
 }
 return best;
}
