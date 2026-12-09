import type {BossPattern} from './boss-patterns.mjs';
/** First boss uses the existing elite circle telegraph and hit contract. */
export const BOSS_RULES=Object.freeze({appearAt:480,hp:420,xp:12,gold:48,addThreat:20,addInterval:1.4});
export type BossTier=1|2|3;
export type BossState={tier:BossTier;attacks:number;recoveryDuration:number;pattern?:BossPattern};
export function bossTier(hp:number):BossTier {
  return hp<=BOSS_RULES.hp*.35?3:hp<=BOSS_RULES.hp*.7?2:1;
}
export function newBoss():BossState{return {tier:1,attacks:0,recoveryDuration:1.8};}
/** Lock tier and cadence when a new windup begins, never during a tell. */
export function beginBossAttack(state:Readonly<BossState>,hp:number):BossState {
  const tier=bossTier(hp),attacks=state.attacks+1;
  return {tier,attacks,recoveryDuration:tier===1?1.8:tier===2?1.35:attacks%2===1?.9:1.8};
}
export type BossEncounterStatus='scheduled'|'waiting'|'emerging'|'active'|'cleared';
export function bossStatus(elapsed:number,spawned:boolean,cleared:boolean,emerging:boolean):BossEncounterStatus {
  return cleared?'cleared':spawned?(emerging?'emerging':'active'):elapsed>=BOSS_RULES.appearAt?'waiting':'scheduled';
}
export function bossSpawnAllowed(liveCount:number):boolean{return liveCount<36;}
/** Boss has separate allocation; existing enemies are never removed to meet the add cap. */
export function canSpawnBossAdd(addThreat:number):boolean{return addThreat+1<=BOSS_RULES.addThreat;}
