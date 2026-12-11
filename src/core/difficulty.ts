/** Explicit, authored difficulty; standard preserves the current baseline. */
export const DIFFICULTY_RULES=Object.freeze({
  standard:Object.freeze({enemyHp:1,bossHp:1,spawnInterval:1,threat:1}),
  // Initial G14 balance candidate; not a new default.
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
