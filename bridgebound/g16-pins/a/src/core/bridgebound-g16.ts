import type {BattlefieldBounds} from './feasibility.ts';
import type {WeaponId} from './bridgebound-weapon-roster.ts';
import {weaponSkillRules,type TrialWeaponId,type WeaponSkillId,type WeaponOpeningProfile,type WeaponSpecialization,type WeaponSkillRules} from './bridgebound-weapon-skills.ts';
export const GRAND_CROSSING_BOUNDS:BattlefieldBounds=Object.freeze({minX:360,maxX:840,minZ:500,maxZ:700});
export const OPEN_CROSSING_BOUNDS:BattlefieldBounds=Object.freeze({minX:330,maxX:870,minZ:460,maxZ:740});
export const G16_COMBAT=Object.freeze({acquireRange:224,approachBudget:160,approachInset:1,landingInset:18,earlyUntil:3600,earlyAttackers:1,laterAttackers:2,ordinaryWindup:36,ordinaryDuration:96,graceTicks:18,graceReduction:0.5,pressureLookback:300});
// G17 candidate: opening starts are spaced by 2s, preserving every committed attack window.
export const G17_OPENING_PACING=Object.freeze({minEnemyStartGap:120});
export const G16_REACH_SCALE=Object.freeze({warGauntlets:1.35,dualBlades:1.3,claws:1.35,warhammer:1.25,chainWhip:1.15,spear:1.2} satisfies Record<WeaponId,number>);
export function g16Reach(id:WeaponId,reach:number){return Math.round(reach*G16_REACH_SCALE[id]);}
export const G16_PROFILES=Object.freeze({
 arenaOnly:Object.freeze({arena:true,spacing:false,pressure:false,blessings:false}),
 spacingOnly:Object.freeze({arena:false,spacing:true,pressure:false,blessings:false}),
 pressureOnly:Object.freeze({arena:false,spacing:false,pressure:true,blessings:false}),
 blessingOnly:Object.freeze({arena:false,spacing:false,pressure:false,blessings:true}),
 grandCrossing:Object.freeze({arena:true,spacing:true,pressure:true,blessings:true}),
 grandCrossingHammerTrial:Object.freeze({arena:true,spacing:true,pressure:true,blessings:true}),
 g17OpenCrossing:Object.freeze({arena:true,spacing:true,pressure:true,blessings:true})
} as const);
export type G16Profile=keyof typeof G16_PROFILES;
// Separate calibration candidate: only opted-in starter/midgame hammer builds.
export const G16_HAMMER_TRIAL=Object.freeze({starterDamageReduction:4});
/** Pure historical variant factory: consumers supply the committed legal skill set, not current ownership. */
export function g16WeaponSkillRules(id:TrialWeaponId,owned:ReadonlySet<WeaponSkillId>,opening:WeaponOpeningProfile='baseline',specialization:WeaponSpecialization|null=null,profile:G16Profile|null=null):WeaponSkillRules{
 if(profile!==null&&!Object.hasOwn(G16_PROFILES,profile))throw new RangeError('Invalid G16 profile');
 const spec=weaponSkillRules(id,owned,opening,specialization);
 return (profile==='grandCrossingHammerTrial'||profile==='g17OpenCrossing')&&id==='warhammer'&&opening!=='baseline'?Object.freeze({...spec,damage:spec.damage-G16_HAMMER_TRIAL.starterDamageReduction}):spec;
}
export type BlessingPolicy='balanced'|'survival'|'aggressive'|'manual';
export type BlessingId='vitality'|'fury'|'fortitude';
export const G16_BLESSINGS=Object.freeze({interval:1500,offerTicks:240,buffTicks:720,heal:25,furyPercent:25,fortitudePercent:30,mitigationCapPercent:60,balancedHealHp:65,criticalHp:25});
export const BLESSING_OPTIONS=Object.freeze(['vitality','fury','fortitude'] as const);
export const validPolicy=(p:unknown):p is BlessingPolicy=>p==='balanced'||p==='survival'||p==='aggressive'||p==='manual';
export const validBlessing=(p:unknown):p is BlessingId=>p==='vitality'||p==='fury'||p==='fortitude';
export type BlessingOffer=Readonly<{sequence:number;offeredTick:number;expiresTick:number;options:typeof BLESSING_OPTIONS}>;
export type BlessingBuff=Readonly<{id:'fury'|'fortitude';startTick:number;endTick:number}>;
export type BlessingCommand=Readonly<{runId:string;sequence:number;choice:BlessingId}>;
export function chooseBlessing(policy:BlessingPolicy,hp:number,underPressure:boolean):BlessingId{
 if(hp<=G16_BLESSINGS.criticalHp)return 'vitality';
 if(policy==='aggressive')return 'fury';
 if(hp<=G16_BLESSINGS.balancedHealHp||(policy==='survival'&&hp<=75))return 'vitality';
 return underPressure||policy==='survival'?'fortitude':'fury';
}
export function g16Mitigation(raw:number,guard:number,earth:number,fortitude:boolean,grace:boolean){
 const remaining=Math.max(1,raw-guard-earth);
 const blessing=fortitude?Math.max(0,Math.min(remaining-1,Math.floor(remaining*G16_BLESSINGS.fortitudePercent/100),Math.floor(raw*G16_BLESSINGS.mitigationCapPercent/100)-guard-earth)):0;
 const graceMitigation=grace?Math.max(0,Math.min(remaining-blessing-1,Math.floor((remaining-blessing)*G16_COMBAT.graceReduction))):0;
 return {blessingMitigation:blessing,graceMitigation};
}
