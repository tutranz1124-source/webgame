/** Explicit, authored difficulty; standard preserves the current baseline. */
export const DIFFICULTY_RULES=Object.freeze({
  standard:Object.freeze({enemyHp:1,bossHp:1,spawnInterval:1,threat:1}),
  // Mature Hard multipliers. Opening/ramp policy is defined below.
  hard:Object.freeze({enemyHp:1.25,bossHp:1.4,spawnInterval:.82,threat:1.15}),
  chaos:Object.freeze({enemyHp:1.5,bossHp:2,spawnInterval:.55,threat:1.25})
});
export type DifficultyId=keyof typeof DIFFICULTY_RULES;
export const DIFFICULTY_IDS:readonly DifficultyId[]=Object.freeze(Object.keys(DIFFICULTY_RULES) as DifficultyId[]);
export function isDifficultyId(id:unknown):id is DifficultyId{return typeof id==='string'&&Object.hasOwn(DIFFICULTY_RULES,id);}
export function difficultyRules(id:DifficultyId){
  if(!isDifficultyId(id))throw new RangeError('Unknown difficulty');
  return DIFFICULTY_RULES[id];
}

/** Hard preserves the first minute; pressure ramps before enemy hit-count thresholds change. */
export const HARD_RAMP=Object.freeze({pressureStart:60,pressureFull:180,hpStart:180,hpFull:300});
export const DIFFICULTY_TUNING_ID='g14-hard-ramp-v1' as const;
export type DifficultyPressure=Readonly<{enemyHp:number;spawnInterval:number;threat:number}>;
const openingHard=Object.freeze({enemyHp:1,spawnInterval:1,threat:1});
export function difficultyPressureAt(id:DifficultyId,elapsed:number):DifficultyPressure {
 const target=difficultyRules(id);
 if(id!=='hard')return target;
 const at=Number.isFinite(elapsed)?Math.max(0,elapsed):0;
 if(at<=HARD_RAMP.pressureStart)return openingHard;
 if(at>=HARD_RAMP.hpFull)return target;
 const pressure=Math.max(0,Math.min(1,(at-HARD_RAMP.pressureStart)/(HARD_RAMP.pressureFull-HARD_RAMP.pressureStart)));
 const hp=Math.max(0,Math.min(1,(at-HARD_RAMP.hpStart)/(HARD_RAMP.hpFull-HARD_RAMP.hpStart)));
 return Object.freeze({enemyHp:hp===1?target.enemyHp:1+(target.enemyHp-1)*hp,spawnInterval:pressure===1?target.spawnInterval:1+(target.spawnInterval-1)*pressure,threat:pressure===1?target.threat:1+(target.threat-1)*pressure});
}

// Isolated late Hard experiment. The existing first 300 seconds, boss HP,
// actor caps, telegraphs and damage remain unchanged.
export const LATE_HARD_PRESSURE_ID='g14-hard-late-pressure-v1' as const;
export const LATE_HARD_PRESSURE=Object.freeze({start:300,full:450,enemyHp:1.4,spawnInterval:.72,threat:1.3});
export function encounterPressureAt(id:DifficultyId,elapsed:number,lateHard=false):DifficultyPressure {
 const base=difficultyPressureAt(id,elapsed);
 if(id!=='hard'||lateHard!==true||!Number.isFinite(elapsed)||elapsed<=LATE_HARD_PRESSURE.start)return base;
 const target=LATE_HARD_PRESSURE,t=Math.min(1,(elapsed-target.start)/(target.full-target.start));
 const blend=(from:number,to:number)=>t===1?to:from+(to-from)*t;
 return Object.freeze({enemyHp:blend(base.enemyHp,target.enemyHp),spawnInterval:blend(base.spawnInterval,target.spawnInterval),threat:blend(base.threat,target.threat)});
}
