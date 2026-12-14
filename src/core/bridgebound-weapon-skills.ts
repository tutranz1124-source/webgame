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
export type WeaponSkillRules=Readonly<{damage:number;reach:number;arcCos:number;maxTargets:number;duration:number;secondDamage:number;secondContact:number;guard:number;bleed:boolean;interrupt:boolean}>;
export function weaponSkillRules(id:TrialWeaponId,owned:ReadonlySet<WeaponSkillId>):WeaponSkillRules{
 const w=weaponSpec(id),nodes=WEAPON_SKILL_TRIAL[id];
 if(!nodes)throw new RangeError('Invalid trial weapon');
 for(const key of owned){const node=nodes.find(s=>s.id===key);if(!node||(node.requires&&!owned.has(node.requires)))throw new RangeError('Invalid trial skill ownership');}
 const has=(s:WeaponSkillId)=>owned.has(s);
 const secondDamage=has('twinRake')?10:has('doubleThrust')?12:0;
 const secondContact=secondDamage?w.windup+w.followThrough+8:0;
 return Object.freeze({damage:w.damage+(has('overheadCrush')?8:0),reach:w.reach+(has('predatorStep')?4:has('spacing')?8:has('footwork')?6:0),
 arcCos:has('arcLash')?0:w.arcCos,maxTargets:has('crossCut')?3:w.maxTargets,
 duration:w.duration+(secondDamage?24:0)-(has('flow')?6:0)-(has('perfectTempo')?6:0)-(has('crushingMomentum')?10:0),
 secondDamage,secondContact,guard:has('crushingMomentum')?6:has('bracedStance')?4:has('brace')?5:0,bleed:has('deepWounds'),interrupt:has('hookControl')});
}
export const WEAPON_BLEED=Object.freeze({damage:3,interval:12,ticks:3,guardTicks:240});
