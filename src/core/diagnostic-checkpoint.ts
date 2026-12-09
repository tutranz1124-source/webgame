import { readCombatTrace, type CombatTrace } from './combat-trace.ts';
import type { ReplaySnapshot } from './replay-driver.ts';
import type { RunStats, RunPhase } from './run-lifecycle.ts';
import type { Vec } from './feasibility.ts';
import type { ProfileStorage } from './profile-save.ts';
export const CHECKPOINT_KEY='mutation-mayhem:diagnostic-checkpoint';
export const CHECKPOINT_MAX_CHARS=4_000_000;
type Fingerprint=Readonly<{position:Readonly<Vec>;phase:RunPhase;stats:RunStats}>;
export type DiagnosticCheckpoint=Readonly<{version:1;buildId:string;trace:CombatTrace;expected:Fingerprint}>;
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const nat=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const isBuild=(v:unknown):v is string=>typeof v==='string'&&/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(v)&&[40,64].includes(v.length);
const phases=['running','aftermath','settlement','victory','defeat','abandoned'] as const;
function fingerprint(v:unknown):Fingerprint|null {
 if(!obj(v)||!obj(v.position)||!finite(v.position.x)||!finite(v.position.y)||!phases.includes(v.phase as RunPhase)||!obj(v.stats))return null;
 const s=v.stats;
 if(!finite(s.elapsed)||s.elapsed<0||!nat(s.kills)||!nat(s.level)||s.level<1||!nat(s.xpCollected)||!nat(s.goldCollected)||!nat(s.goldSpent)||!nat(s.autoGoldSpent)||s.autoGoldSpent>s.goldSpent||!nat(s.goldPending)||!nat(s.xpPending)||!nat(s.walletBalance)||typeof s.bossCleared!=='boolean')return null;
 return Object.freeze({position:Object.freeze({x:v.position.x,y:v.position.y}),phase:v.phase as RunPhase,stats:Object.freeze({elapsed:s.elapsed,kills:s.kills,level:s.level,xpCollected:s.xpCollected,goldCollected:s.goldCollected,goldSpent:s.goldSpent,autoGoldSpent:s.autoGoldSpent,goldPending:s.goldPending,xpPending:s.xpPending,walletBalance:s.walletBalance,bossCleared:s.bossCleared})});
}
export function readDiagnosticCheckpoint(v:unknown):DiagnosticCheckpoint|null {
 if(!obj(v)||v.version!==1||!isBuild(v.buildId))return null;
 const trace=readCombatTrace(v.trace),expected=fingerprint(v.expected);
 if(!trace||trace.truncated||!expected)return null;
 if(trace.initialGold+expected.stats.goldCollected-expected.stats.goldSpent!==expected.stats.walletBalance)return null;
 return Object.freeze({version:1,buildId:v.buildId,trace,expected});
}
/** Only a fully consumed replay prefix (no truncation) can be saved for diagnostic reconstruction. */
export function makeDiagnosticCheckpoint(buildId:string,trace:CombatTrace,snapshot:ReplaySnapshot):DiagnosticCheckpoint|null {
 if(snapshot.status!=='complete'||snapshot.processed!==trace.frames||snapshot.total!==trace.frames)return null;
 return readDiagnosticCheckpoint({version:1,buildId,trace,expected:snapshot});
}
export function verifyDiagnosticCheckpoint(c:DiagnosticCheckpoint,currentBuildId:string,snapshot:ReplaySnapshot):'match'|'build-mismatch'|'incomplete'|'diverged' {
 if(c.buildId!==currentBuildId)return 'build-mismatch';
 if(snapshot.status==='diverged')return 'diverged';
 if(snapshot.status!=='complete'||snapshot.processed!==c.trace.frames||snapshot.total!==c.trace.frames)return 'incomplete';
 const f=fingerprint(snapshot);return f&&JSON.stringify(f)===JSON.stringify(c.expected)?'match':'diverged';
}
export type CheckpointWrite='ok'|'conflict'|'invalid'|'write-failed';
export type CheckpointSession=Readonly<{checkpoint:DiagnosticCheckpoint|null;write:(c:DiagnosticCheckpoint|null)=>CheckpointWrite}>;
/** Separate diagnostic key; no wallet or archive operation. Exclusive writer still required. */
export function openDiagnosticCheckpoint(storage:ProfileStorage,key=CHECKPOINT_KEY):{ok:true;session:CheckpointSession}|{ok:false;reason:'unavailable'|'corrupt'|'unsupported-version';raw:string|null} {
 let expectedRaw:string|null;
 try{expectedRaw=storage.getItem(key);}catch{return {ok:false,reason:'unavailable',raw:null};}
 let current:DiagnosticCheckpoint|null=null;
 if(expectedRaw!==null){
  if(expectedRaw.length>CHECKPOINT_MAX_CHARS)return {ok:false,reason:'corrupt',raw:expectedRaw};
  let parsed:unknown;try{parsed=JSON.parse(expectedRaw);}catch{return {ok:false,reason:'corrupt',raw:expectedRaw};}
  if(parsed!==null){if(obj(parsed)&&nat(parsed.version)&&parsed.version!==1)return {ok:false,reason:'unsupported-version',raw:expectedRaw};current=readDiagnosticCheckpoint(parsed);if(!current)return {ok:false,reason:'corrupt',raw:expectedRaw};}
 }
 let conflict=false,busy=false;
 const session:CheckpointSession=Object.freeze({get checkpoint(){return current;},write(c){
  if(conflict)return 'conflict';if(busy)return 'invalid';
  const next=c===null?null:readDiagnosticCheckpoint(c);if(c!==null&&!next)return 'invalid';
  const raw=JSON.stringify(next);if(raw.length>CHECKPOINT_MAX_CHARS)return 'invalid';busy=true;
  try{if(storage.getItem(key)!==expectedRaw){conflict=true;return 'conflict';}storage.setItem(key,raw);expectedRaw=raw;current=next;return 'ok';}catch{return 'write-failed';}finally{busy=false;}
 }});
 return {ok:true,session};
}
