export type RunOutcome='victory'|'defeat'|'abandoned';
export type RunPhase='running'|'aftermath'|'settlement'|RunOutcome;
export type RunStats=Readonly<{elapsed:number;kills:number;level:number;xpCollected:number;goldCollected:number;goldSpent:number;autoGoldSpent:number;goldPending:number;xpPending:number;walletBalance:number;bossCleared:boolean}>;
export type RunResult=Readonly<RunStats & {outcome:RunOutcome}>;
export type SettlementGate=Readonly<{bossCleared:boolean;liveEnemies:number;hostileShots:number;pendingOffer:boolean;defeated:boolean}>;
export function canSettleVictory(s:SettlementGate):boolean {
  return s.bossCleared&&!s.defeated&&s.liveEnemies===0&&s.hostileShots===0&&!s.pendingOffer;
}
/** Immutable terminal receipt; recording it never credits a wallet. */
export class RunLifecycle {
  #result:RunResult|null=null;
  #settlement:'victory'|'defeat'|null=null;
  get result():RunResult|null{return this.#result;}
  get settlementOutcome():'victory'|'defeat'|null{return this.#result?null:this.#settlement;}
  get settlementReady():boolean{return this.settlementOutcome!==null;}
  phase(bossCleared:boolean):RunPhase{return this.#result?.outcome??(this.#settlement?'settlement':bossCleared?'aftermath':'running');}
  prepare(s:SettlementGate):boolean {
    if(this.#result||this.#settlement==='defeat'||!canSettleVictory(s))return false;
    this.#settlement='victory';return true;
  }
  /** Opt-in defeat settlement cannot be replaced by abandonment or victory. */
  prepareDefeat(defeated:boolean):boolean {
    if(!defeated||this.#result||this.#settlement!==null)return false;
    this.#settlement='defeat';return true;
  }
  finish(outcome:RunOutcome,stats:RunStats):boolean {
    if(this.#result||(outcome==='victory'&&(this.#settlement!=='victory'||!stats.bossCleared||stats.goldPending!==0))||
      (this.#settlement==='defeat'&&(outcome!=='defeat'||stats.goldPending!==0)))return false;
    this.#result=Object.freeze({...stats,outcome});return true;
  }
}
