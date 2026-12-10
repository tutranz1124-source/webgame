// Fixed-step mechanics for opt-in G08 recipes. Cosmetic consumers never mutate this state.
export const KINETIC_RULES=Object.freeze({distance:240,range:78,bonusRange:24,damage:18,rankDamage:6,bonusDamage:18});
export const MOMENTUM_SHOCKWAVE_RULES=Object.freeze({minimumCharge:.75,extraRadius:24,outerDamageFactor:.5});
export const FORTRESS_RULES=Object.freeze({shield:24,rankShield:6,rechargeDelay:5,rechargeRate:6,radius:72,damage:16,rankDamage:4,pulseRadius:96,pulseDamage:10,pulseRankDamage:3,pulseInterval:2.4});
const rank=n=>Number.isInteger(n)&&n>=1&&n<=5?n:0;
const bound=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(max,n)):0;
export function kineticStep(charge,distance,maximum,dt){
 const current=bound(charge,1);
 if(!Number.isFinite(distance)||!Number.isFinite(maximum)||distance<0||distance>maximum+1e-6||maximum<0)return current;
 return bound(current+(distance>1e-6?distance/KINETIC_RULES.distance:-bound(dt,.1)*.15),1);
}
export function kineticAttack(level,charge,capstones=false){
 const r=rank(level),c=bound(charge,1);
 const radius=KINETIC_RULES.range+KINETIC_RULES.bonusRange*c,damage=r?KINETIC_RULES.damage+(r-1)*KINETIC_RULES.rankDamage+KINETIC_RULES.bonusDamage*c:0;
 if(capstones===true&&r===5&&c>=MOMENTUM_SHOCKWAVE_RULES.minimumCharge)return {radius:radius+MOMENTUM_SHOCKWAVE_RULES.extraRadius,innerRadius:radius,damage,capstone:'momentum-shockwave'};
 return {radius,damage};
}
export function kineticTargetDamage(attack,distance){
 if(!Number.isFinite(distance)||distance<0||distance>attack.radius)return 0;
 return attack.capstone==='momentum-shockwave'&&distance>attack.innerRadius?attack.damage*MOMENTUM_SHOCKWAVE_RULES.outerDamageFactor:attack.damage;
}
export function shieldCapacity(level){const r=rank(level);return r?FORTRESS_RULES.shield+(r-1)*FORTRESS_RULES.rankShield:0;}
export function shieldStep(state,level,dt){
 const cap=shieldCapacity(level),delta=bound(dt,.1),delay=bound(state.delay,FORTRESS_RULES.rechargeDelay);
 return {value:bound(bound(state.value,cap)+Math.max(0,delta-delay)*FORTRESS_RULES.rechargeRate,cap),delay:Math.max(0,delay-delta)};
}
export function shieldHit(state,level,damage){
 const cap=shieldCapacity(level),value=bound(state.value,cap),incoming=Number.isFinite(damage)?Math.max(0,damage):0,absorbed=Math.min(incoming,value),remaining=value-absorbed;
 return {state:{value:remaining,delay:incoming>0&&cap>0?FORTRESS_RULES.rechargeDelay:bound(state.delay,FORTRESS_RULES.rechargeDelay)},absorbed,damage:incoming-absorbed,burst:value>0&&remaining===0&&incoming>0?{radius:FORTRESS_RULES.radius,damage:FORTRESS_RULES.damage+(level-1)*FORTRESS_RULES.rankDamage}:null};
}

export const BASTION_PULSE_RULES=Object.freeze({minimumShieldFraction:.75});
/** Only the existing pulse may intercept, never a shield break or a new timer. */
export function bastionPulseReady(level,shield,capstones=false){
 const capacity=shieldCapacity(level);
 return capstones===true&&level===5&&Number.isFinite(shield)&&shield>=capacity*BASTION_PULSE_RULES.minimumShieldFraction;
}
/** Slow autonomous pulse is independent of shield state, not a synthetic shield break. */
export function fortressPulse(level){
 const r=rank(level);
 return {radius:FORTRESS_RULES.pulseRadius,damage:r?FORTRESS_RULES.pulseDamage+(r-1)*FORTRESS_RULES.pulseRankDamage:0,interval:FORTRESS_RULES.pulseInterval};
}
