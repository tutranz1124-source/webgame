import { readCombatTrace, type CombatTrace, type TraceAction } from './combat-trace.ts';
import { decodeRunDescriptor, type RunDescriptor } from './run-descriptor.ts';
import type { AutoUpgradePolicy, AutoUpgradeResult } from './auto-upgrade.ts';
import type { ShopQuote } from './evolution-shop.ts';
import type { FusionPreview } from './fusion.ts';
import type { UpgradeId } from './progression.ts';
import type { RunResult, RunStats, RunPhase } from './run-lifecycle.ts';
import type { RunReport } from './run-report.ts';
import type { Vec } from './feasibility.ts';

export interface ReplayPort {
 readonly position:Vec;
 readonly runStats:RunStats;
 readonly runResult:RunResult|null;
 readonly runReport:RunReport|null;
 readonly runPhase:RunPhase;
 readonly shopOffers:readonly ShopQuote[];
 setPause(reason:string,active:boolean):void;
 advance(delta:number,input:Vec):void;
 choose(offerId:number,id:UpgradeId,confirmed?:boolean,recipe?:FusionPreview['recipe']):boolean;
 openShop():boolean;
 closeShop():boolean;
 buyShopUpgrade(quote:ShopQuote,confirmed?:boolean):boolean;
 openMachine():boolean;
 chooseUnstable(id:'absolute_unit'|'badly_overcharged'|'decline'):boolean;
 autoUpgrade(policy:AutoUpgradePolicy):AutoUpgradeResult;
 settleVictory():boolean;
 abandonRun():boolean;
}
export type ReplaySnapshot=Readonly<{status:'ready'|'running'|'complete'|'prefix'|'diverged';processed:number;total:number;error:string|null;position:Readonly<Vec>;phase:RunPhase;stats:RunStats;report:RunReport|null}>;
export type ReplaySession=Readonly<{snapshot:ReplaySnapshot;step:(frames?:number)=>ReplaySnapshot}>;
export const MAX_REPLAY_BATCH=600;
const sameAuto=(a:AutoUpgradeResult,b:AutoUpgradeResult)=>a.kind===b.kind&&a.id===b.id&&a.cost===b.cost;
/** Internal driver. Factory must create an isolated simulation; never use the live wallet. */
export function openReplay(input:unknown,factory:(d:RunDescriptor,initialGold:number)=>ReplayPort):ReplaySession|null {
 const checked=readCombatTrace(input);if(!checked)return null;
 const trace:CombatTrace=checked;
 const descriptor=decodeRunDescriptor(trace.descriptor)!;
 const sim=factory(descriptor,trace.initialGold);
 let index=0,repeat=0,processed=0,started=false,manual=false;
 let status:ReplaySnapshot['status']='ready',error:string|null=null;
 const snapshot=():ReplaySnapshot=>Object.freeze({status,processed,total:trace.frames,error,position:Object.freeze({...sim.position}),phase:sim.runPhase,stats:Object.freeze({...sim.runStats}),report:sim.runReport});
 function apply(a:TraceAction):boolean {
  if(sim.runResult)return false;
  if(a.kind==='start'){if(started)return false;started=true;sim.setPause('start',false);return true;}
  if(!started)return false;
  switch(a.kind){
   case 'pause':if(manual===a.paused)return false;manual=a.paused;sim.setPause('manual',manual);return true;
   case 'xp':return sim.choose(a.offerId,a.id,a.id==='fusion',a.recipe);
   case 'shop-open':return sim.openShop();
   case 'shop-close':return sim.closeShop();
   case 'shop':{
    const matches=sim.shopOffers.filter(q=>q.id===a.id&&q.cost===a.cost&&q.toRank===a.toRank&&q.fusion?.recipe===a.recipe);
    return matches.length===1&&sim.buyShopUpgrade(matches[0],a.id==='fusion');
   }
   case 'machine-open':return sim.openMachine();
   case 'machine-close':return sim.chooseUnstable('decline');
   case 'unstable':return sim.chooseUnstable(a.id);
   case 'auto':return sameAuto(sim.autoUpgrade(a.policy),a.expected);
   case 'settle':return sim.settleVictory();
   case 'abandon':return sim.abandonRun();
  }
 }
 function step(frames=120):ReplaySnapshot {
  if(!Number.isSafeInteger(frames)||frames<1||frames>MAX_REPLAY_BATCH)throw new RangeError('Invalid replay batch');
  if(status==='complete'||status==='prefix'||status==='diverged')return snapshot();
  status='running';
  for(let i=0;i<frames&&index<trace.segments.length;i++){
   const s=trace.segments[index];
   try{
    for(const a of s.actions)if(!apply(a))throw new Error('Rejected or divergent '+a.kind);
    sim.advance(s.delta,{x:s.x,y:s.y});
   }catch(e){status='diverged';error='Frame '+processed+': '+(e instanceof Error?e.message:'Replay error');return snapshot();}
   processed++;
   if(++repeat===s.repeat){repeat=0;index++;}
  }
  if(index===trace.segments.length)status=trace.truncated?'prefix':'complete';
  return snapshot();
 }
 return Object.freeze({get snapshot(){return snapshot();},step});
}
