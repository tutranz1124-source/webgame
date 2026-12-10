import {DAMAGE_SOURCES,type DamageSource} from './incoming-damage.ts';
// One learned damage source, no accumulating stacks or independent timer.
export const ADAPTIVE_RULES=Object.freeze({name:'Adaptive Membrane',maxRank:3,window:12,perRank:.1});
export type Adaptation=Readonly<{source:DamageSource;at:number}>;
export const validAdaptiveRank=(rank:unknown):rank is number=>typeof rank==='number'&&Number.isSafeInteger(rank)&&rank>=0&&rank<=ADAPTIVE_RULES.maxRank;
export function adaptDamage(state:Adaptation|null,source:DamageSource,at:number,damage:number,rank:number){
 if(!validAdaptiveRank(rank)||rank===0||!Number.isFinite(at)||at<0||!Number.isFinite(damage)||damage<=0||!DAMAGE_SOURCES.includes(source))return {state,damage,prevented:0};
 if(source==='unknown')return {state:null,damage,prevented:0};
 const repeats=state?.source===source&&at>=state.at&&at-state.at<=ADAPTIVE_RULES.window;
 const prevented=repeats?damage*rank*ADAPTIVE_RULES.perRank:0;
 return {state:Object.freeze({source,at}),damage:damage-prevented,prevented};
}
