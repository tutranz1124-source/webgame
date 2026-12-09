/** First boss uses the existing elite circle telegraph and hit contract. */
export const BOSS_RULES=Object.freeze({appearAt:480,hp:420,xp:12,gold:48,addThreat:20,addInterval:1.4});
export const REACTOR_RULES=Object.freeze({range:240,radius:62,damage:24});
export const INSPECTION_RULES=Object.freeze({radius:24,damage:20});
export type ReactorTarget=Readonly<{x:number;y:number}>;
export type BossTier=1|2|3;
export type BossState={tier:BossTier;attacks:number;recoveryDuration:number;reactorTarget?:ReactorTarget;laneEnd?:ReactorTarget};
export function bossTier(hp:number,maxHp:number=BOSS_RULES.hp):BossTier {
  return hp<=maxHp*.35?3:hp<=maxHp*.7?2:1;
}
export function newBoss():BossState{return {tier:1,attacks:0,recoveryDuration:1.8};}
/** Lock tier and cadence when a new windup begins, never during a tell. */
export function beginBossAttack(state:Readonly<BossState>,hp:number,maxHp:number=BOSS_RULES.hp,reactorTarget?:ReactorTarget,laneEnd?:ReactorTarget):BossState {
  const tier=bossTier(hp,maxHp),attacks=state.attacks+1;
  return {tier,attacks,recoveryDuration:tier===1?1.8:tier===2?1.35:attacks%2===1?.9:1.8,...(laneEnd?{laneEnd:Object.freeze({...laneEnd})}:reactorTarget?{reactorTarget:Object.freeze({...reactorTarget})}:{})};
}
export type BossEncounterStatus='scheduled'|'waiting'|'emerging'|'active'|'cleared';
export function bossStatus(elapsed:number,spawned:boolean,cleared:boolean,emerging:boolean,appearAt:number=BOSS_RULES.appearAt):BossEncounterStatus {
  return cleared?'cleared':spawned?(emerging?'emerging':'active'):elapsed>=appearAt?'waiting':'scheduled';
}
export function bossSpawnAllowed(liveCount:number):boolean{return liveCount<36;}
/** Boss has separate allocation; existing enemies are never removed to meet the add cap. */
export function canSpawnBossAdd(addThreat:number):boolean{return addThreat+1<=BOSS_RULES.addThreat;}
