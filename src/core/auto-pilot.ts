import {hasXpWeaponKind,type XpWeaponRanks} from './xp-weapon-registry.ts';
import type {BossState} from './boss-director.ts';
import { RADIUS, battlefieldBounds, clampBattlefield, type BattlefieldBounds, type Vec } from './feasibility.ts';
import { CHARGER, SHOOTER, ELITE, segmentDistance, type ChargerState, type ShooterState, type EliteState } from './encounters.ts';

import {GOLD_RULES} from './gold-economy.ts';
import {XP_RULES} from './xp-loot.ts';
import {EXPLODER,type ExploderState} from './ecosystem.ts';
import type {ControlZone} from './tactical-enemies.ts';
import {VARIANT_RULES,type EncounterVariant,type VariantState} from './experimental-encounters.mjs';

export type AutoEnemy = Readonly<Vec & {id:number; hp:number; emergesAt?:number; charger?:Readonly<ChargerState>; shooter?:Readonly<ShooterState>; elite?:Readonly<EliteState>;boss?:Readonly<BossState>;variant?:EncounterVariant;variantState?:Readonly<VariantState>;exploder?:Readonly<ExploderState>;tactical?:unknown;splitter?:unknown}>;
export type AutoState = Readonly<{position:Readonly<Vec>; battlefield?:'arena'|'bridge'; battleBounds?:BattlefieldBounds; xpCollectionRadius?:number; elapsed:number; enemies:readonly AutoEnemy[]; pickups:readonly Readonly<Vec & {id:number}>[]; goldDrops?:readonly Readonly<Vec & {id:number}>[]; hostileShots:readonly Readonly<Vec & {vx:number;vy:number;life:number}>[]; paused:boolean; defeated:boolean;controlZones?:readonly ControlZone[]; progression?:Readonly<{spit:number;slappy:number;bubble:number;wiring:number;shock:number;slobber?:number;acid?:number;handshake?:number;neural?:number;kinetic?:number;fortress?:number;tendril?:number;bone?:number}&XpWeaponRanks>}>;
const LOOK = 48;
const SAFE = 95;
const MELEE_DISTANCE=65;
const MELEE_CLEARANCE=42;
const ZERO = Object.freeze({x:0,y:0});
const directions = [ZERO,...Array.from({length:16},(_,i)=>({x:Math.cos(i*Math.PI/8),y:Math.sin(i*Math.PI/8)}))];
const distance = (a:Readonly<Vec>,b:Readonly<Vec>)=>Math.hypot(a.x-b.x,a.y-b.y);
const finite = (p:Readonly<Vec>)=>Number.isFinite(p.x)&&Number.isFinite(p.y);

// Explicit experiment only. The legacy auto policy and manual input are unchanged.
export type AutoPilotOptions=Readonly<{mode?:'standard'|'anchored'}>;
export const ANCHORED_STEERING=Object.freeze({meleeClearance:54,rangedClearance:105});
/** Pure steering suggestion; the fixed-step core remains the sole movement and damage authority. */
export function autoPilot(s:AutoState,options:AutoPilotOptions={}):Vec {
  if(s.paused||s.defeated||!finite(s.position))return {...ZERO};
  const p=s.position,build=s.progression,bounds=s.battleBounds??battlefieldBounds();
  const meleeOnly=!!build&&(build.slappy>0||(build.slobber??0)>0||(build.handshake??0)>0||(build.kinetic??0)>0||(build.fortress??0)>0||(build.tendril??0)>0||(build.bone??0)>0||hasXpWeaponKind(build,'melee'))&&!(build.spit>0||build.bubble>0||build.wiring>0||build.shock>0||(build.acid??0)>0||(build.neural??0)>0||hasXpWeaponKind(build,'ranged'));
  const preferred=meleeOnly?((build?.tendril??0)>0&&(build?.bone??0)===0?100:MELEE_DISTANCE):170;
  const enemies=s.enemies.filter(e=>e.hp>0&&finite(e)&&(e.emergesAt??0)<=s.elapsed);
  const pickups=[...s.pickups,...(s.goldDrops??[])].filter(q=>finite(q)&&enemies.every(e=>distance(e,q)>=SAFE));
  let target:Readonly<Vec>|undefined;
  for(const q of pickups){if(!target||distance(p,q)<distance(p,target))target=q;}
  let nearest:AutoEnemy|undefined;
  for(const e of enemies){if(!nearest||distance(p,e)<distance(p,nearest))nearest=e;}
  const hazards:{start:Readonly<Vec>;end:Readonly<Vec>;radius:number}[]=[];
  for(const e of enemies){
    const c=e.charger,h=e.shooter;
    const pattern=e.elite?.phase==='windup'?e.boss?.pattern:undefined;
    if(pattern)hazards.push({start:pattern,end:pattern.kind==='inspection'?{x:pattern.endX!,y:pattern.endY!}:pattern,radius:pattern.radius+18});
    if(e.exploder?.phase==='windup')hazards.push({start:e,end:e,radius:EXPLODER.radius+18});
    if(e.variant==='toxic'&&e.variantState?.phase==='windup')hazards.push({start:e,end:e,radius:VARIANT_RULES.toxic.radius+18});
    if(c&&(c.phase==='windup'||c.phase==='charge'))hazards.push({start:e,end:{x:e.x+c.dx*c.distance,y:e.y+c.dy*c.distance},radius:CHARGER.hitRadius+18});
    if(h?.phase==='windup')hazards.push({start:e,end:{x:e.x+h.dx*SHOOTER.shotSpeed*SHOOTER.shotLife,y:e.y+h.dy*SHOOTER.shotSpeed*SHOOTER.shotLife},radius:SHOOTER.hitRadius+18});
  }
  for(const z of s.controlZones??[])if(z.endsAt>s.elapsed&&finite(z)&&Number.isFinite(z.radius))hazards.push({start:z,end:z,radius:z.radius+18});
  for(const shot of s.hostileShots){if(shot.life>0&&finite(shot)&&Number.isFinite(shot.vx)&&Number.isFinite(shot.vy)){const t=Math.min(.55,shot.life);hazards.push({start:shot,end:{x:shot.x+shot.vx*t,y:shot.y+shot.vy*t},radius:SHOOTER.hitRadius+18});}}
  // Anchored mode lets approaching ordinary enemies enter weapon range.
  // Fall back to the exact standard steering for special enemies, warnings,
  // unsafe proximity or distant safe XP. Never alter damage or loot authority.
  if(options.mode==='anchored'&&s.battlefield==='bridge'&&!hazards.length){
    const ordinary=enemies.every(e=>!e.charger&&!e.shooter&&!e.elite&&!e.boss&&!e.variant&&!e.exploder&&!e.tactical&&!e.splitter);
    const clearance=meleeOnly?ANCHORED_STEERING.meleeClearance:ANCHORED_STEERING.rangedClearance;
    const xpRadius=Number.isFinite(s.xpCollectionRadius)&&s.xpCollectionRadius!>=XP_RULES.magnetRadius
      ?Math.min(XP_RULES.extendedRadius,s.xpCollectionRadius!):XP_RULES.magnetRadius;
    const safeLoot=(q:Readonly<Vec>)=>finite(q)&&enemies.every(e=>distance(e,q)>=SAFE);
    const distantXp=s.pickups.some(q=>safeLoot(q)&&distance(p,q)>xpRadius);
    // Cosmetic Gold is never erased or credited here. Defer detours during
    // combat; when the field is quiet, collect distant safe Gold normally.
    const distantGold=!enemies.length&&(s.goldDrops??[]).some(q=>safeLoot(q)&&distance(p,q)>GOLD_RULES.magnetRadius);
    if(ordinary&&(!nearest||distance(p,nearest)>=clearance)&&!distantXp&&!distantGold)return {...ZERO};
  }
  // Bridge idle policy holds position when nothing needs pursuit or avoidance.
  if(s.battlefield==='bridge'&&!target&&!nearest&&!hazards.length)return {...ZERO};
  let best=-Infinity,result:Readonly<Vec>=ZERO;
  for(const dir of directions)for(const scale of meleeOnly&&dir!==ZERO?[1,.5,.25]:[1]){
    const q=clampBattlefield({x:p.x+dir.x*LOOK*scale,y:p.y+dir.y*LOOK*scale},bounds,RADIUS);
    const moved=distance(p,q);
    let score=-.03*moved-2*(LOOK*scale*Math.hypot(dir.x,dir.y)-moved);
    if(target)score+=(distance(p,target)-distance(q,target))*.8;
    else if(nearest)score+=(Math.abs(distance(p,nearest)-preferred)-Math.abs(distance(q,nearest)-preferred))*.45;
    else {const center={x:(bounds.minX+bounds.maxX)/2,y:(bounds.minZ+bounds.maxZ)/2};score+=(distance(p,center)-distance(q,center))*.2;}
    for(const e of enemies){const radius=e.elite?.phase==='windup'&&!e.boss?.pattern?ELITE.radius+30:meleeOnly?(e.elite?MELEE_DISTANCE:MELEE_CLEARANCE):SAFE;const d=distance(q,e);score-=Math.max(0,radius-d)*3;}
    for(const h of hazards){const d=segmentDistance(q.x,q.y,h.start.x,h.start.y,h.end.x,h.end.y);score-=Math.max(0,h.radius-d)*8;}
    if(score>best){best=score;result={x:dir.x*scale,y:dir.y*scale};}
  }
  return {...result};
}
