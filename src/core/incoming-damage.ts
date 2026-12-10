// Bounded run-local accounting: accepted incoming damage only, no gameplay side effects.
export const DAMAGE_SOURCES=Object.freeze(['unknown','contact','variant-contact','tank-contact','charger','shooter','toxic','exploder','elite','boss'] as const);
export type DamageSource=typeof DAMAGE_SOURCES[number];
export type DamageAmounts=Readonly<{incoming:number;membrane:number;fortress:number;hp:number;overkill:number;adaptive?:number}>;
type Bucket={hits:number;fatal:number;incoming:number;membrane:number;fortress:number;hp:number;overkill:number};
const empty=():Bucket=>({hits:0,fatal:0,incoming:0,membrane:0,fortress:0,hp:0,overkill:0});
export class IncomingDamageLedger{
 private readonly buckets:Record<DamageSource,Bucket>=Object.fromEntries(DAMAGE_SOURCES.map(id=>[id,empty()])) as Record<DamageSource,Bucket>;
 private readonly adaptive:Partial<Record<DamageSource,number>>={};
 private first:number|null=null;
 private last:Readonly<DamageAmounts & {source:DamageSource;at:number;fatal:boolean}>|null=null;
 record(source:DamageSource,at:number,incoming:number,membrane:number,fortress:number,hp:number,fatal:boolean,adaptive=0):void{
  if(!DAMAGE_SOURCES.includes(source)||![at,incoming,membrane,fortress,hp,adaptive].every(v=>Number.isFinite(v)&&v>=0)||incoming<=0||membrane+fortress+hp+adaptive>incoming+1e-7)return;
  const overkill=Math.max(0,incoming-membrane-fortress-hp-adaptive),b=this.buckets[source];
  b.hits++;b.fatal+=Number(fatal);b.incoming+=incoming;b.membrane+=membrane;b.fortress+=fortress;b.hp+=hp;b.overkill+=overkill;
  if(adaptive>0)this.adaptive[source]=(this.adaptive[source]??0)+adaptive;
  this.first??=at;this.last=Object.freeze({source,at,incoming,membrane,fortress,hp,overkill,fatal,...(adaptive>0?{adaptive}:{})});
 }
 snapshot(){
  const total=empty();let adaptive=0;
  const sources=Object.fromEntries(DAMAGE_SOURCES.map(id=>{const b=this.buckets[id];for(const k of Object.keys(total) as (keyof Bucket)[])total[k]+=b[k];const a=this.adaptive[id]??0;adaptive+=a;return [id,Object.freeze({...b,...(a>0?{adaptive:a}:{})})];})) as Record<DamageSource,Readonly<Bucket&{adaptive?:number}>>;
  return Object.freeze({total:Object.freeze({...total,...(adaptive>0?{adaptive}:{})}),sources:Object.freeze(sources),firstHitAt:this.first,lastHit:this.last});
 }
}
