/** Explicit, authored difficulty; standard preserves the current baseline. */
export const DIFFICULTY_RULES=Object.freeze({
  standard:Object.freeze({enemyHp:1,bossHp:1,spawnInterval:1,threat:1}),
  chaos:Object.freeze({enemyHp:1.5,bossHp:2,spawnInterval:.55,threat:1.25})
});
export type DifficultyId=keyof typeof DIFFICULTY_RULES;
export function isDifficultyId(id:unknown):id is DifficultyId{return id==='standard'||id==='chaos';}
export function difficultyRules(id:DifficultyId){
  if(!isDifficultyId(id))throw new RangeError('Unknown difficulty');
  return DIFFICULTY_RULES[id];
}
