import type { Archive } from './run-archive.ts';
import type { StageId } from './stages.ts';
import type { ChallengeId } from './challenges.ts';
import type { DifficultyId } from './difficulty.ts';
export type EconomyFilter=Readonly<{stage?:StageId;challenge?:ChallengeId;difficulty?:DifficultyId}>;
export type EconomySummary=Readonly<{runs:number;victories:number;elapsedSeconds:number;goldCollected:number;goldSpent:number;netGold:number;goldPerMinute:number|null;spendShare:number|null;medianNetGold:number|null}>;
/** Retained runs only. No changes to wallet, prices, progression, or rewards. */
export function summarizeEconomy(archive:Archive,filter:EconomyFilter={}):EconomySummary {
 const runs=archive.entries.filter(e=>(filter.stage===undefined||(e.stage??'laboratory')===filter.stage)&&(filter.challenge===undefined||e.challenge===filter.challenge)&&(filter.difficulty===undefined||e.difficulty===filter.difficulty));
 const sum=(f:(e:typeof runs[number])=>number)=>runs.reduce((n,e)=>n+f(e),0);
 const elapsedSeconds=sum(e=>e.elapsed),goldCollected=sum(e=>e.goldCollected),goldSpent=sum(e=>e.goldSpent);
 const nets=runs.map(e=>e.goldCollected-e.goldSpent).sort((a,b)=>a-b),mid=Math.floor(nets.length/2);
 return Object.freeze({runs:runs.length,victories:runs.filter(e=>e.outcome==='victory').length,elapsedSeconds,goldCollected,goldSpent,netGold:goldCollected-goldSpent,goldPerMinute:elapsedSeconds>0?goldCollected*60/elapsedSeconds:null,spendShare:goldCollected>0?goldSpent/goldCollected:null,medianNetGold:nets.length?(nets.length%2?nets[mid]:(nets[mid-1]+nets[mid])/2):null});
}
