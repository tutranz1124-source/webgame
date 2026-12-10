import type { ArchiveEntry } from './run-archive.ts';
import type { StageId } from './stages.ts';
import type { DifficultyId } from './difficulty.ts';
import type { ChallengeId } from './challenges.ts';
export type RecordKey=`${StageId}:${DifficultyId}:${ChallengeId}`;
export type PersonalRecord=Readonly<{runs:number;wins:number;mostKills:number;bestVictorySeconds:number|null}>;
export type RecordLedger=Readonly<{complete:boolean;buckets:Readonly<Partial<Record<RecordKey,PersonalRecord>>>}>;
export const RECORD_KEYS=Object.freeze((['laboratory','containment'] as const).flatMap(stage=>(['standard','chaos'] as const).flatMap(difficulty=>(['classic','scavenger','stable','pure'] as const).map(challenge=>`${stage}:${difficulty}:${challenge}` as RecordKey))));
export function recordKey(stage:StageId,difficulty:DifficultyId,challenge:ChallengeId):RecordKey{return `${stage}:${difficulty}:${challenge}`;}
const nat=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const obj=(n:unknown):n is Record<string,unknown>=>!!n&&typeof n==='object'&&!Array.isArray(n);
export function validRecordLedger(value:unknown,totalRuns:number,victories:number):value is RecordLedger {
 if(!obj(value)||typeof value.complete!=='boolean'||!obj(value.buckets))return false;
 let runs=0,wins=0;
 for(const [key,r] of Object.entries(value.buckets)){
  if(!RECORD_KEYS.includes(key as RecordKey)||!obj(r)||!nat(r.runs)||r.runs<1||!nat(r.wins)||r.wins>r.runs||!nat(r.mostKills)||!(r.wins===0?r.bestVictorySeconds===null:typeof r.bestVictorySeconds==='number'&&Number.isFinite(r.bestVictorySeconds)&&r.bestVictorySeconds>=0))return false;
  runs+=r.runs;wins+=r.wins;
 }
 return Number.isSafeInteger(runs)&&Number.isSafeInteger(wins)&&runs<=totalRuns&&wins<=victories&&(!value.complete||(runs===totalRuns&&wins===victories));
}
export function freezeLedger(value:RecordLedger):RecordLedger {
 const buckets:Partial<Record<RecordKey,PersonalRecord>>={};
 for(const key of RECORD_KEYS){const r=value.buckets[key];if(r)buckets[key]=Object.freeze({runs:r.runs,wins:r.wins,mostKills:r.mostKills,bestVictorySeconds:r.bestVictorySeconds});}
 return Object.freeze({complete:value.complete,buckets:Object.freeze(buckets)});
}
export function addRecord(value:RecordLedger,e:ArchiveEntry):RecordLedger {
 const key=recordKey(e.stage??'laboratory',e.difficulty,e.challenge),old=value.buckets[key],win=e.outcome==='victory';
 return freezeLedger({complete:value.complete,buckets:{...value.buckets,[key]:{runs:(old?.runs??0)+1,wins:(old?.wins??0)+Number(win),mostKills:Math.max(old?.mostKills??0,e.kills),bestVictorySeconds:win?Math.min(old?.bestVictorySeconds??Infinity,e.elapsed):old?.bestVictorySeconds??null}}});
}
/** Missing pruned history cannot be reconstructed; mark derived counts as lower bounds. */
export function deriveLedger(entries:readonly ArchiveEntry[],totalRuns:number):RecordLedger {
 let ledger=freezeLedger({complete:entries.length===totalRuns,buckets:{}});
 for(const e of entries)ledger=addRecord(ledger,e);
 return ledger;
}
