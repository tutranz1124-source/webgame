// Authored pacing, independent of player build and viewport.
export const CHARGER = Object.freeze({hp:48,approach:40,range:125,windup:.9,speed:210,distance:140,recovery:1.05,hitRadius:26,damage:16,concurrent:2});
export type ChargerState={phase:'approach'|'windup'|'charge'|'recovery';remaining:number;dx:number;dy:number;distance:number;hit:boolean};
export function newCharger():ChargerState{return {phase:'approach',remaining:0,dx:0,dy:0,distance:0,hit:false};}
export const SHOOTER=Object.freeze({hp:36,speed:38,minRange:115,maxRange:200,windup:.85,recovery:1.4,shotSpeed:190,shotLife:1.6,hitRadius:18,damage:12,cap:12,concurrent:1});
export type ShooterState={phase:'position'|'windup'|'recovery';remaining:number;dx:number;dy:number};
export function newShooter():ShooterState{return {phase:'position',remaining:0,dx:0,dy:0};}
export const ELITE=Object.freeze({appearAt:330,hp:180,speed:32,range:78,radius:84,windup:1.3,recovery:1.8,damage:24,threat:10,xp:5});
export type EliteState={phase:'approach'|'windup'|'recovery';remaining:number};
export function newElite():EliteState{return {phase:'approach',remaining:0};}
export const SPAWN_WARNING=.45;
export function encounterBand(t:number){return t<90?{threat:18,interval:1.1,chargers:0,shooters:0,every:4}:t<165?{threat:30,interval:.9,chargers:3,shooters:0,every:4}:t<240?{threat:36,interval:.85,chargers:3,shooters:2,every:4}:{threat:42,interval:.72,chargers:4,shooters:3,every:3};}
export function chargeDistance(x:number,y:number,dx:number,dy:number,world:number,radius:number):number {
  return Math.max(0,Math.min(CHARGER.distance,dx>0?(world-radius-x)/dx:dx<0?(radius-x)/dx:Infinity,dy>0?(world-radius-y)/dy:dy<0?(radius-y)/dy:Infinity));
}
export function rayDistance(x:number,y:number,dx:number,dy:number,world:number,limit:number):number {
  return Math.max(0,Math.min(limit,dx>0?(world-x)/dx:dx<0?-x/dx:Infinity,dy>0?(world-y)/dy:dy<0?-y/dy:Infinity));
}
export function segmentDistance(px:number,py:number,x:number,y:number,nx:number,ny:number):number {
  const dx=nx-x,dy=ny-y,len=dx*dx+dy*dy;
  const t=len?Math.max(0,Math.min(1,((px-x)*dx+(py-y)*dy)/len)):0;
  return Math.hypot(px-x-dx*t,py-y-dy*t);
}
