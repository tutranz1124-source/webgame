export type ShieldState=Readonly<{value:number;delay:number}>;
export const KINETIC_RULES:Readonly<{distance:number;range:number;bonusRange:number;damage:number;rankDamage:number;bonusDamage:number}>;
export const FORTRESS_RULES:Readonly<{shield:number;rankShield:number;rechargeDelay:number;rechargeRate:number;radius:number;damage:number;rankDamage:number;pulseRadius:number;pulseDamage:number;pulseRankDamage:number;pulseInterval:number}>;
export function kineticStep(charge:number,distance:number,maximum:number,dt:number):number;
export function kineticAttack(level:number,charge:number):{radius:number;damage:number};
export function shieldCapacity(level:number):number;
export function shieldStep(state:ShieldState,level:number,dt:number):ShieldState;
export function shieldHit(state:ShieldState,level:number,damage:number):{state:ShieldState;absorbed:number;damage:number;burst:{radius:number;damage:number}|null};

export function fortressPulse(level:number):{radius:number;damage:number;interval:number};
