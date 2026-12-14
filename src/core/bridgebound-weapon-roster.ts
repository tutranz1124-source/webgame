export type WeaponId='warGauntlets'|'dualBlades'|'claws'|'warhammer'|'chainWhip'|'spear';
export type WeaponAttackId='gauntletStraight'|'bladeCrossCut'|'clawRake'|'hammerCrush'|'chainArcLash'|'spearThrust';
export const BRIDGEBOUND_GAUNTLET_STARTER=Object.freeze({ id: 'warGauntlets', name: 'War Gauntlets', rank: 1,
    attackId: 'gauntletStraight', reach: 38, arcCos: 0.5, damage: 20,
    windup: 18, followThrough: 12, duration: 60 } as const);
export type WeaponSpec=Readonly<{id:WeaponId;name:string;attackId:WeaponAttackId;rank:1;reach:number;arcCos:number;damage:number;windup:number;followThrough:number;duration:number;maxTargets:number;status:'implemented'|'experimental'}>;
const weapon=(w:WeaponSpec):WeaponSpec=>Object.freeze(w);
export const BRIDGEBOUND_WEAPON_ROSTER=Object.freeze({
 warGauntlets:weapon({...BRIDGEBOUND_GAUNTLET_STARTER,maxTargets:1,status:'implemented'}),
 dualBlades:weapon({id:'dualBlades',name:'Dual Blades',attackId:'bladeCrossCut',rank:1,reach:44,arcCos:0,damage:14,windup:14,followThrough:10,duration:52,maxTargets:2,status:'experimental'}),
 claws:weapon({id:'claws',name:'Claws',attackId:'clawRake',rank:1,reach:34,arcCos:0.5,damage:16,windup:12,followThrough:9,duration:44,maxTargets:1,status:'experimental'}),
 warhammer:weapon({id:'warhammer',name:'Warhammer',attackId:'hammerCrush',rank:1,reach:48,arcCos:-0.25,damage:32,windup:32,followThrough:18,duration:100,maxTargets:3,status:'experimental'}),
 chainWhip:weapon({id:'chainWhip',name:'Chain Whip',attackId:'chainArcLash',rank:1,reach:68,arcCos:0.25,damage:12,windup:24,followThrough:15,duration:78,maxTargets:3,status:'experimental'}),
 spear:weapon({id:'spear',name:'Spear',attackId:'spearThrust',rank:1,reach:60,arcCos:0.9,damage:22,windup:20,followThrough:12,duration:70,maxTargets:1,status:'experimental'})
} satisfies Record<WeaponId,WeaponSpec>);
export function weaponSpec(id:unknown):WeaponSpec {
 if(typeof id!=='string'||!Object.hasOwn(BRIDGEBOUND_WEAPON_ROSTER,id))throw new RangeError('Unknown bridgebound weapon');
 return BRIDGEBOUND_WEAPON_ROSTER[id as WeaponId];
}
type Point=Readonly<{x:number;y:number}>;
type Candidate=Readonly<{id:number;position:Point;active:boolean;hp:number}>;
const finite=(p:Point)=>Number.isFinite(p.x)&&Number.isFinite(p.y);
export type WeaponCommitment=Readonly<{weaponId:WeaponId;attackId:string;startTick:number;contactTick:number;followThroughEnd:number;endTick:number;heading:Point;origin:Point}>;
export function previewWeaponCommitment(id:WeaponId,startTick:number,origin:Point,heading:Point):WeaponCommitment {
 const w=weaponSpec(id),length=Math.hypot(heading.x,heading.y);
 if(!Number.isSafeInteger(startTick)||startTick<0||startTick>Number.MAX_SAFE_INTEGER-w.duration||!finite(origin)||!finite(heading)||!Number.isFinite(length)||length===0)throw new RangeError('Invalid commitment');
 return Object.freeze({weaponId:id,attackId:w.attackId,startTick,contactTick:startTick+w.windup,followThroughEnd:startTick+w.windup+w.followThrough,endTick:startTick+w.duration,origin:Object.freeze({...origin}),heading:Object.freeze({x:heading.x/length,y:heading.y/length})});
}
// Shared pure candidate geometry. Core alone owns actor mutation, XP and receipts.
// Current origin is passed separately so committed heading does not imply root lock.
export function previewWeaponTargets(commit:WeaponCommitment,tick:number,origin:Point,candidates:readonly Candidate[],preferredId?:number,geometry?:Readonly<Pick<WeaponSpec,'reach'|'arcCos'|'maxTargets'>>):readonly number[] {
 const w=geometry??weaponSpec(commit.weaponId);
 if(tick!==commit.contactTick||!finite(origin))return Object.freeze([]);
 const ids=new Set<number>(),eligible:{id:number;distance:number}[]=[];
 for(const a of candidates){
  if(!Number.isSafeInteger(a.id)||a.id<=0||ids.has(a.id))throw new RangeError('Invalid or duplicate actor identity');
  ids.add(a.id);
  if(!a.active||!Number.isFinite(a.hp)||a.hp<=0||!finite(a.position))continue;
  const dx=a.position.x-origin.x,dy=a.position.y-origin.y,distance=Math.hypot(dx,dy);
  if(distance<=w.reach&&(distance===0||((dx/distance)*commit.heading.x+(dy/distance)*commit.heading.y)>=w.arcCos))eligible.push({id:a.id,distance});
 }
 eligible.sort((a,b)=>Number(b.id===preferredId)-Number(a.id===preferredId)||a.distance-b.distance||a.id-b.id);
 return Object.freeze(eligible.slice(0,w.maxTargets).map(a=>a.id));
}

