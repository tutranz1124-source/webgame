import { WORLD, RADIUS, type Vec } from './feasibility.ts';
import type { ControlZone } from './tactical-enemies.ts';
import { EXPLODER, type ExploderState } from './ecosystem.ts';
import { REACTOR_RULES, INSPECTION_RULES, type BossState } from './boss-director.ts';
import { CHARGER, SHOOTER, ELITE, segmentDistance, type ChargerState, type ShooterState, type EliteState } from './encounters.ts';

export type AutoEnemy = Readonly<Vec & {id:number; hp:number; emergesAt?:number; charger?:Readonly<ChargerState>; shooter?:Readonly<ShooterState>; elite?:Readonly<EliteState>; boss?:Readonly<BossState>; exploder?:Readonly<ExploderState>}>;
export type AutoState = Readonly<{position:Readonly<Vec>; elapsed:number; enemies:readonly AutoEnemy[]; pickups:readonly Readonly<Vec & {id:number}>[]; goldDrops?:readonly Readonly<Vec & {id:number}>[]; hostileShots:readonly Readonly<Vec & {vx:number;vy:number;life:number}>[]; controlZones?:readonly ControlZone[]; paused:boolean; defeated:boolean; progression?:Readonly<{spit:number;slappy:number;bubble:number;wiring:number;shock:number;slobber?:number;acid?:number;handshake?:number}>}>;
const LOOK = 48;
const SAFE = 95;
const MELEE_DISTANCE=65;
const MELEE_CLEARANCE=42;
const ZERO = Object.freeze({x:0,y:0});
const directions = [ZERO,...Array.from({length:16},(_,i)=>({x:Math.cos(i*Math.PI/8),y:Math.sin(i*Math.PI/8)}))];
const clamp = (n:number)=>Math.max(RADIUS,Math.min(WORLD-RADIUS,n));
const distance = (a:Readonly<Vec>,b:Readonly<Vec>)=>Math.hypot(a.x-b.x,a.y-b.y);
const finite = (p:Readonly<Vec>)=>Number.isFinite(p.x)&&Number.isFinite(p.y);

/** Pure steering suggestion; the fixed-step core remains the sole movement and damage authority. */
export function autoPilot(s:AutoState):Vec {
  if(s.paused||s.defeated||!finite(s.position))return {...ZERO};
  const p=s.position,build=s.progression;
  const meleeOnly=!!build&&(build.slappy>0||(build.slobber??0)>0||(build.handshake??0)>0)&&!(build.spit>0||build.bubble>0||build.wiring>0||build.shock>0||(build.acid??0)>0);
  const preferred=meleeOnly?MELEE_DISTANCE:170;
  const enemies=s.enemies.filter(e=>e.hp>0&&finite(e)&&(e.emergesAt??0)<=s.elapsed);
  const pickups=[...s.pickups,...(s.goldDrops??[])].filter(q=>finite(q)&&enemies.every(e=>distance(e,q)>=SAFE));
  let target:Readonly<Vec>|undefined;
  for(const q of pickups){if(!target||distance(p,q)<distance(p,target))target=q;}
  let nearest:AutoEnemy|undefined;
  for(const e of enemies){if(!nearest||distance(p,e)<distance(p,nearest))nearest=e;}
  const hazards:{start:Readonly<Vec>;end:Readonly<Vec>;radius:number}[]=[];
  for(const e of enemies){
    const c=e.charger,h=e.shooter,reactor=e.elite?.phase==='windup'?e.boss?.reactorTarget:undefined;
    if(e.exploder?.phase==='windup')hazards.push({start:e,end:e,radius:EXPLODER.radius+18});
    if(e.elite?.phase==='windup'&&e.boss?.laneEnd)hazards.push({start:e,end:e.boss.laneEnd,radius:INSPECTION_RULES.radius+18});
    if(reactor)hazards.push({start:reactor,end:reactor,radius:REACTOR_RULES.radius+18});
    if(c&&(c.phase==='windup'||c.phase==='charge'))hazards.push({start:e,end:{x:e.x+c.dx*c.distance,y:e.y+c.dy*c.distance},radius:CHARGER.hitRadius+18});
    if(h?.phase==='windup')hazards.push({start:e,end:{x:e.x+h.dx*SHOOTER.shotSpeed*SHOOTER.shotLife,y:e.y+h.dy*SHOOTER.shotSpeed*SHOOTER.shotLife},radius:SHOOTER.hitRadius+18});
  }
  for(const zone of s.controlZones??[]){if(zone.endsAt>s.elapsed)hazards.push({start:zone,end:zone,radius:zone.radius+18});}
  for(const shot of s.hostileShots){if(shot.life>0&&finite(shot)&&Number.isFinite(shot.vx)&&Number.isFinite(shot.vy)){const t=Math.min(.55,shot.life);hazards.push({start:shot,end:{x:shot.x+shot.vx*t,y:shot.y+shot.vy*t},radius:SHOOTER.hitRadius+18});}}
  let best=-Infinity,result:Readonly<Vec>=ZERO;
  for(const dir of directions)for(const scale of meleeOnly&&dir!==ZERO?[1,.5,.25]:[1]){
    const q={x:clamp(p.x+dir.x*LOOK*scale),y:clamp(p.y+dir.y*LOOK*scale)};
    const moved=distance(p,q);
    let score=-.03*moved-2*(LOOK*scale*Math.hypot(dir.x,dir.y)-moved);
    if(target)score+=(distance(p,target)-distance(q,target))*.8;
    else if(nearest)score+=(Math.abs(distance(p,nearest)-preferred)-Math.abs(distance(q,nearest)-preferred))*.45;
    else score+=(distance(p,{x:WORLD/2,y:WORLD/2})-distance(q,{x:WORLD/2,y:WORLD/2}))*.2;
    for(const e of enemies){const radius=e.elite?.phase==='windup'&&!e.boss?.reactorTarget&&!e.boss?.laneEnd?ELITE.radius+30:meleeOnly?(e.elite?MELEE_DISTANCE:MELEE_CLEARANCE):SAFE;const d=distance(q,e);score-=Math.max(0,radius-d)*3;}
    for(const h of hazards){const d=segmentDistance(q.x,q.y,h.start.x,h.start.y,h.end.x,h.end.y);score-=Math.max(0,h.radius-d)*8;}
    if(score>best){best=score;result={x:dir.x*scale,y:dir.y*scale};}
  }
  return {...result};
}
