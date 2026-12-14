import {weaponSpec,type WeaponId} from './bridgebound-weapon-roster.ts';

export type TrialWeaponId=Exclude<WeaponId,'warGauntlets'>;
export type WeaponSkillId='crossCut'|'flow'|'perfectTempo'|'twinRake'|'predatorStep'|'deepWounds'|'overheadCrush'|'bracedStance'|'crushingMomentum'|'arcLash'|'spacing'|'hookControl'|'doubleThrust'|'footwork'|'brace';
type Node=Readonly<{id:WeaponSkillId;name:string;cost:1;requires:WeaponSkillId|null;description:string}>;
const n=(id:WeaponSkillId,name:string,description:string,requires:WeaponSkillId|null=null):Node=>Object.freeze({id,name,cost:1,requires,description});
export const WEAPON_SKILL_TRIAL=Object.freeze({
 dualBlades:Object.freeze([n('crossCut','Cross Cut','Increase the contact cap from two to three.'),n('flow','Flow','Reduce attack cycle by 6 ticks.'),n('perfectTempo','Perfect Tempo','Reduce attack cycle by another 6 ticks.','flow')]),
 claws:Object.freeze([n('twinRake','Twin Rake','Add a second 10-damage contact.'),n('predatorStep','Predator Step','Increase reach by 4 units.'),n('deepWounds','Deep Wounds','Nonlethal contacts apply a finite bleed: three ticks of 3 damage.','predatorStep')]),
 warhammer:Object.freeze([n('overheadCrush','Overhead Crush','Add 8 base damage.'),n('bracedStance','Braced Stance','Landed attack readies a stationary guard reducing the next hit by up to 4.'),n('crushingMomentum','Crushing Momentum','Increase guard to 6 and reduce attack cycle by 10 ticks.','bracedStance')]),
 chainWhip:Object.freeze([n('arcLash','Arc Lash','Widen the attack arc to 180 degrees.'),n('spacing','Spacing','Increase reach by 8 units.'),n('hookControl','Hook Control','One ordinary crawler windup interruption per enemy lifetime; no pulling.','spacing')]),
 spear:Object.freeze([n('doubleThrust','Double Thrust','Add a second 12-damage contact.'),n('footwork','Footwork','Increase reach by 6 units.'),n('brace','Brace','Landed attack readies a stationary guard reducing the next hit by up to 5.','footwork')])
} satisfies Record<TrialWeaponId,readonly Node[]>);
// Starter viability is an independent, opt-in balance axis. No XP threshold
// changes, timed invulnerability, healing or reduced enemy damage.
export type WeaponOpeningProfile='baseline'|'starterTrial'|'midgameTrial';
export const WEAPON_STARTER_TRIAL=Object.freeze({
 dualBlades:Object.freeze({damage:18,guard:3}),
 claws:Object.freeze({damage:18,guard:3}),
 warhammer:Object.freeze({damage:36,guard:3}),
 chainWhip:Object.freeze({damage:18,guard:3}),
 spear:Object.freeze({damage:24,guard:3})
} satisfies Record<TrialWeaponId,Readonly<{damage:number;guard:number}>>);
export type WeaponSpecialization='assault'|'resolve';
export type WeaponSpecializationProfile='none'|'specializationTrial'|'differentiationTrial';
export const WEAPON_SPECIALIZATIONS=Object.freeze({
 assault:Object.freeze({id:'assault',name:'Assault',cost:1,description:'Weapon-specific offensive specialization; mutually exclusive with Resolve.'}),
 resolve:Object.freeze({id:'resolve',name:'Resolve',cost:1,description:'Weapon-specific defensive specialization; mutually exclusive with Assault.'})
} as const);
const ASSAULT_BONUS=Object.freeze({
 dualBlades:Object.freeze({damage:4,cycle:4,second:0}),
 claws:Object.freeze({damage:2,cycle:0,second:4}),
 warhammer:Object.freeze({damage:8,cycle:0,second:0}),
 chainWhip:Object.freeze({damage:6,cycle:0,second:0}),
 spear:Object.freeze({damage:4,cycle:0,second:4})
} satisfies Record<TrialWeaponId,Readonly<{damage:number;cycle:number;second:number}>>);
export const WEAPON_RESOLVE_GUARD=Object.freeze({dualBlades:6,claws:6,warhammer:7,chainWhip:6,spear:7} satisfies Record<TrialWeaponId,number>);
export type WeaponSkillRules=Readonly<{damage:number;reach:number;arcCos:number;maxTargets:number;duration:number;secondDamage:number;secondContact:number;guard:number;bleed:boolean;interrupt:boolean}>;
export function weaponSkillRules(id:TrialWeaponId,owned:ReadonlySet<WeaponSkillId>,opening:WeaponOpeningProfile='baseline',specialization:WeaponSpecialization|null=null,differentiated=false):WeaponSkillRules{
 const w=weaponSpec(id),nodes=WEAPON_SKILL_TRIAL[id];
 if(!nodes||(opening!=='baseline'&&opening!=='starterTrial'&&opening!=='midgameTrial'))throw new RangeError('Invalid trial weapon or opening profile');
 const starter=opening!=='baseline'?WEAPON_STARTER_TRIAL[id]:{damage:w.damage,guard:0};
 for(const key of owned){const node=nodes.find(s=>s.id===key);if(!node||(node.requires&&!owned.has(node.requires)))throw new RangeError('Invalid trial skill ownership');}
 if(specialization!==null&&((specialization!=='assault'&&specialization!=='resolve')||opening==='baseline'||nodes.some(n=>!owned.has(n.id))))throw new RangeError('Specialization requires complete starter trial build');
 const bonus=specialization==='assault'?ASSAULT_BONUS[id]:{damage:0,cycle:0,second:0};
 const has=(s:WeaponSkillId)=>owned.has(s);
 const mid=opening==='midgameTrial';
 if(differentiated&&!mid)throw new RangeError('Differentiation requires midgame trial');
 // No changes before the first earned purchase. Preserve hammer as a measured
 // reference instead of weakening it before the comparative data is available.
 const earnedGuard=mid&&owned.size>0&&id!=='warhammer'?(id==='spear'?5:6):0;
 const masteryGuard=mid&&owned.size>=2&&id!=='warhammer'?(differentiated?6:7):0;
 const midDamage=mid?(has('crossCut')?2:has('arcLash')?4:0):0;
 const midCycle=mid?((has('twinRake')?18:0)+(has('doubleThrust')?12:0)+(has('arcLash')?10:0)+(has('spacing')?6:0)):0;
 const secondDamage=(has('twinRake')?(mid?18:10):has('doubleThrust')?12:0)+bonus.second;
 const secondContact=secondDamage?w.windup+w.followThrough+8:0;
 return Object.freeze({damage:starter.damage+(has('overheadCrush')?8:0)+bonus.damage+midDamage,reach:w.reach+(has('predatorStep')?4:has('spacing')?8:has('footwork')?6:0),
 arcCos:has('arcLash')?0:w.arcCos,maxTargets:has('crossCut')?3:w.maxTargets,
 duration:w.duration+(secondDamage?24:0)-(has('flow')?6:0)-(has('perfectTempo')?6:0)-(has('crushingMomentum')?10:0)-bonus.cycle-midCycle,
 secondDamage,secondContact,guard:Math.max(starter.guard,has('crushingMomentum')?6:has('bracedStance')?4:has('brace')?5:0,specialization==='resolve'?(differentiated?7:WEAPON_RESOLVE_GUARD[id]):0,earnedGuard,masteryGuard),bleed:has('deepWounds'),interrupt:has('hookControl')});
}
export const WEAPON_BLEED=Object.freeze({damage:3,interval:12,ticks:3,guardTicks:240});

// Snapshot metadata for the opt-in rebalance; actual stats remain derived from weaponSkillRules.
export function midgameSkillDescription(id:TrialWeaponId,node:WeaponSkillId,description:string,differentiated=false):string{
 const extra=node==='crossCut'?' Also add 2 base damage.':node==='twinRake'?'':node==='arcLash'?' Also add 4 damage and reduce cycle by 10 ticks.':node==='spacing'?' Also reduce cycle by 6 ticks.':node==='doubleThrust'?' Also reduce the upgraded cycle by 12 ticks.':'';
 const text=node==='twinRake'?'Add a second 18-damage contact; combo cycle is 50 ticks.':description+extra;
 return id==='warhammer'?text:text+' Earned defense: first owned skill raises contact guard to '+(id==='spear'?5:6)+', second raises it to '+(differentiated?6:7)+' (stationary, one charge).';
}
