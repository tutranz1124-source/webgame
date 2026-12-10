export type ShieldState=Readonly<{value:number;delay:number}>;
export const KINETIC_RULES:Readonly<{distance:number;range:number;bonusRange:number;damage:number;rankDamage:number;bonusDamage:number}>;
export const FORTRESS_RULES:Readonly<{shield:number;rankShield:number;rechargeDelay:number;rechargeRate:number;radius:number;damage:number;rankDamage:number;pulseRadius:number;pulseDamage:number;pulseRankDamage:number;pulseInterval:number}>;
export function kineticStep(charge:number,distance:number,maximum:number,dt:number):number;
export const MOMENTUM_SHOCKWAVE_RULES:Readonly<{minimumCharge:number;extraRadius:number;outerDamageFactor:number}>;
export type KineticAttack=Readonly<{radius:number;damage:number}&({capstone?:undefined;innerRadius?:undefined}|{capstone:'momentum-shockwave';innerRadius:number})>;
export function kineticAttack(level:number,charge:number,capstones?:boolean):KineticAttack;
export function kineticTargetDamage(attack:KineticAttack,distance:number):number;
export function shieldCapacity(level:number):number;
export function shieldStep(state:ShieldState,level:number,dt:number):ShieldState;
export function shieldHit(state:ShieldState,level:number,damage:number):{state:ShieldState;absorbed:number;damage:number;burst:{radius:number;damage:number}|null};

export function fortressPulse(level:number):{radius:number;damage:number;interval:number};

export const BASTION_PULSE_RULES:Readonly<{minimumShieldFraction:number}>;
export function bastionPulseReady(level:number,shield:number,capstones?:boolean):boolean;
