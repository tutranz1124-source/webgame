import { decodeRunDescriptor, encodeRunDescriptor } from './run-descriptor.ts';
import { validPolicy, type AutoUpgradePolicy, type AutoUpgradeResult } from './auto-upgrade.ts';
export const TRACE_LIMITS=Object.freeze({frames:120000,segments:30000,actionsPerFrame:8});
const upgrades=['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','attack','speed','health','recover','fusion'] as const;
const recipes=['shock-bubbles','slobber-slapper','acid-pop','shocking-handshake'] as const;
type Upgrade=typeof upgrades[number];
type Recipe=typeof recipes[number];
export type TraceAction=Readonly<
 {kind:'xp';offerId:number;id:Upgrade;recipe?:Recipe}|
 {kind:'shop';id:Exclude<Upgrade,'recover'>;cost:number;toRank:number;recipe?:Recipe}|
 {kind:'unstable';id:'absolute_unit'|'badly_overcharged'}|
 {kind:'pause';paused:boolean}|
 {kind:'auto';policy:AutoUpgradePolicy;expected:AutoUpgradeResult}|
 {kind:'start'|'shop-open'|'shop-close'|'machine-open'|'machine-close'|'settle'|'abandon'}>;
export type TraceFrame=Readonly<{delta:number;x:number;y:number;actions:readonly TraceAction[]}>;
export type TraceSegment=Readonly<TraceFrame & {repeat:number}>;
export type CombatTrace=Readonly<{version:1;descriptor:string;initialGold:number;frames:number;truncated:boolean;segments:readonly TraceSegment[]}>;
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const nat=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const num=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
function action(v:unknown):TraceAction|null {
 if(!obj(v))return null;
 const kind=v.kind;
 if(kind==='xp'||kind==='shop'){
  const id=v.id as Upgrade,recipe=v.recipe as Recipe|undefined;
  if(!upgrades.includes(id)||(id==='fusion'?!recipes.includes(recipe as Recipe):recipe!==undefined))return null;
  if(kind==='xp'&&nat(v.offerId)&&v.offerId>0)return Object.freeze({kind,id,offerId:v.offerId,...(recipe?{recipe}:{})});
  if(kind==='shop'&&id!=='recover'&&nat(v.cost)&&v.cost>0&&nat(v.toRank)&&v.toRank>=1&&v.toRank<=5)return Object.freeze({kind,id,cost:v.cost,toRank:v.toRank,...(recipe?{recipe}:{})});
  return null;
 }
 if(kind==='unstable'&&(v.id==='absolute_unit'||v.id==='badly_overcharged'))return Object.freeze({kind,id:v.id});
 if(kind==='auto'&&obj(v.policy)&&obj(v.expected)){
  const p=v.policy as unknown as AutoUpgradePolicy,e=v.expected;
  if(!validPolicy(p))return null;
  const k=e.kind,id=e.id as Upgrade;
  if(k==='xp'){if(!upgrades.includes(id)||id==='fusion'||e.cost!==undefined)return null;}
  else if(k==='gold'||k==='purchase-failed'){if(!upgrades.includes(id)||id==='fusion'||id==='recover'||!nat(e.cost)||e.cost===0)return null;}
  else if(k==='idle'||k==='blocked'||k==='manual-fusion'){if(e.id!==undefined||e.cost!==undefined)return null;}
  else return null;
  return Object.freeze({kind,policy:Object.freeze({xp:p.xp,gold:p.gold,style:p.style,reserveGold:p.reserveGold,maxGoldPerRun:p.maxGoldPerRun}),expected:Object.freeze({kind:k,...(e.id!==undefined?{id}:{}),...(e.cost!==undefined?{cost:e.cost as number}:{})})});
 }
 if(kind==='pause'&&typeof v.paused==='boolean')return Object.freeze({kind,paused:v.paused});
 if(kind==='start'||kind==='shop-open'||kind==='shop-close'||kind==='machine-open'||kind==='machine-close'||kind==='settle'||kind==='abandon')return Object.freeze({kind});
 return null;
}
function frame(v:unknown):TraceFrame|null {
 if(!obj(v)||!num(v.delta)||v.delta<0||v.delta>.1||!num(v.x)||!num(v.y)||Math.hypot(v.x,v.y)>1+1e-9||!Array.isArray(v.actions)||v.actions.length>TRACE_LIMITS.actionsPerFrame)return null;
 const actions:TraceAction[]=[];
 for(const a of v.actions){const next=action(a);if(!next)return null;actions.push(next);}
 return Object.freeze({delta:v.delta,x:v.x,y:v.y,actions:Object.freeze(actions)});
}
/** Diagnostic capture only. Record successful commands before each actual host advance. */
export class CombatTraceRecorder {
 #descriptor:string;
 #initialGold:number;
 #frames=0;
 #truncated=false;
 #segments:TraceSegment[]=[];
 constructor(descriptor:string,initialGold:number){const d=decodeRunDescriptor(descriptor);if(!d||!nat(initialGold))throw new RangeError('Invalid trace header');this.#descriptor=encodeRunDescriptor(d);this.#initialGold=initialGold;}
 append(input:TraceFrame):boolean {
  if(this.#truncated)return false;
  const f=frame(input);if(!f)return false;
  const last=this.#segments.at(-1),merge=!!last&&!last.actions.length&&!f.actions.length&&last.delta===f.delta&&last.x===f.x&&last.y===f.y;
  if(this.#frames>=TRACE_LIMITS.frames||(!merge&&this.#segments.length>=TRACE_LIMITS.segments)){this.#truncated=true;return false;}
  if(merge)this.#segments[this.#segments.length-1]=Object.freeze({...last,repeat:last.repeat+1});
  else this.#segments.push(Object.freeze({...f,repeat:1}));
  this.#frames++;return true;
 }
 snapshot():CombatTrace{return Object.freeze({version:1,descriptor:this.#descriptor,initialGold:this.#initialGold,frames:this.#frames,truncated:this.#truncated,segments:Object.freeze([...this.#segments])});}
}
/** Validate parsed JSON without executing commands or mutating any game state. */
export function readCombatTrace(v:unknown):CombatTrace|null {
 if(!obj(v)||v.version!==1||typeof v.descriptor!=='string'||!decodeRunDescriptor(v.descriptor)||!nat(v.initialGold)||!nat(v.frames)||v.frames>TRACE_LIMITS.frames||typeof v.truncated!=='boolean'||!Array.isArray(v.segments)||v.segments.length>TRACE_LIMITS.segments)return null;
 const segments:TraceSegment[]=[];let count=0;
 for(const s of v.segments){if(!obj(s)||!nat(s.repeat)||s.repeat<1)return null;const f=frame(s);if(!f||(f.actions.length&&s.repeat!==1))return null;count+=s.repeat;if(count>TRACE_LIMITS.frames)return null;segments.push(Object.freeze({...f,repeat:s.repeat}));}
 if(count!==v.frames)return null;
 return Object.freeze({version:1,descriptor:v.descriptor,initialGold:v.initialGold,frames:count,truncated:v.truncated,segments:Object.freeze(segments)});
}
/** Iterate only validated traces; host replay integration is a separate responsibility. */
export function* traceFrames(trace:CombatTrace):Generator<TraceFrame> {
 const checked=readCombatTrace(trace);if(!checked)throw new RangeError('Invalid trace');
 for(const s of checked.segments){const {repeat,...f}=s;const frozen=Object.freeze(f);for(let i=0;i<repeat;i++)yield frozen;}
}
