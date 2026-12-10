import type { Vec } from './feasibility.ts';
import { BOSS_RULES } from './boss-director.ts';

export type GoldEnemy = 'normal' | 'special' | 'elite' | 'boss';
export const GOLD_RULES = Object.freeze({normal:2,special:4,elite:16,boss:BOSS_RULES.gold,cap:96,collectRadius:32,magnetRadius:100,magnetSpeed:260});
export type GoldDrop = Readonly<Vec & {id:number;value:number}>;
type MutableDrop = Vec & {id:number;value:number};
const validAmount=(value:number)=>Number.isSafeInteger(value)&&value>0;
const finite=(p:Readonly<Vec>)=>Number.isFinite(p.x)&&Number.isFinite(p.y);

/** Wallet with optional synchronous commit gate; share across retries. */
export type GoldCommit = (previous:number,next:number)=>boolean;
export class GoldWallet {
  #balance:number;
  #committing=false;
  private readonly commit?:GoldCommit;
  constructor(initial=0,commit?:GoldCommit){if(!Number.isSafeInteger(initial)||initial<0)throw new RangeError('Invalid gold balance');this.#balance=initial;this.commit=commit;}
  get balance():number{return this.#balance;}
  credit(amount:number):boolean {
    if(!validAmount(amount)||!Number.isSafeInteger(this.#balance+amount))return false;
    return this.change(this.#balance+amount);
  }
  spend(amount:number):boolean {
    if(!validAmount(amount)||amount>this.#balance)return false;
    return this.change(this.#balance-amount);
  }
  private change(next:number):boolean {
    if(this.#committing)return false;
    this.#committing=true;
    try{
      if(this.commit&&this.commit(this.#balance,next)!==true)return false;
      this.#balance=next;return true;
    }catch{return false;}finally{this.#committing=false;}
  }
}

/** Run-local loot. Gold IDs are independent of XP and combat entity IDs. */
export class GoldLoot {
  #drops:MutableDrop[]=[];
  #nextId=1;
  get drops():readonly GoldDrop[]{return Object.freeze(this.#drops.map(d=>Object.freeze({...d})));}
  drop(position:Readonly<Vec>,kind:GoldEnemy):void {
    if(!finite(position)||(kind!=='normal'&&kind!=='special'&&kind!=='elite'&&kind!=='boss'))return;
    const value=GOLD_RULES[kind];
    if(!validAmount(value))return;
    if(this.#drops.length<GOLD_RULES.cap){this.#drops.push({id:this.#nextId++,x:position.x,y:position.y,value});return;}
    // Keep every reward when the visual loot budget is exhausted.
    let closest=this.#drops[0],best=Infinity;
    for(const d of this.#drops){const dist=Math.hypot(d.x-position.x,d.y-position.y);if(dist<best){best=dist;closest=d;}}
    if(!Number.isSafeInteger(closest.value+value))throw new RangeError('Gold drop overflow');
    closest.value+=value;
  }
  get pendingValue():number{return this.#drops.reduce((sum,d)=>sum+d.value,0);}
  /** Credit remaining earned drops in one transaction; failure leaves every drop intact. */
  claimAll(wallet:GoldWallet):number|null {
    const total=this.pendingValue;
    if(total===0)return 0;
    if(!Number.isSafeInteger(total)||!wallet.credit(total))return null;
    this.#drops=[];return total;
  }
  collect(position:Readonly<Vec>,dt:number,wallet:GoldWallet):number {
    if(!finite(position)||!Number.isFinite(dt)||dt<=0)return 0;
    let gained=0;
    const remaining:MutableDrop[]=[];
    for(const d of this.#drops){
      const dx=position.x-d.x,dy=position.y-d.y,dist=Math.hypot(dx,dy);
      if(dist>GOLD_RULES.collectRadius&&dist<=GOLD_RULES.magnetRadius){const step=Math.min(dist,GOLD_RULES.magnetSpeed*dt);d.x+=dx/dist*step;d.y+=dy/dist*step;}
      if(Math.hypot(position.x-d.x,position.y-d.y)>GOLD_RULES.collectRadius)remaining.push(d);
      else gained+=d.value;
    }
    // One durable wallet transaction per fixed step. Failure retains all eligible drops.
    if(gained===0||!Number.isSafeInteger(gained)||!wallet.credit(gained))return 0;
    this.#drops=remaining;return gained;
  }
}
