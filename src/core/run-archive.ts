import type { RunReport } from './run-report.ts';
import type { ProfileStorage } from './profile-save.ts';
import { isDifficultyId, type DifficultyId } from './difficulty.ts';
import type { RunOutcome } from './run-lifecycle.ts';

export const ARCHIVE_KEY='mutation-mayhem:run-archive';
export const ARCHIVE_LIMIT=100;
export const DISCOVERY_IDS=['spit','slappy','bubble','wiring','shock','slobber','absolute_unit','badly_overcharged','shock-bubbles','slobber-slapper','normal','special','elite','boss'] as const;
export type DiscoveryId=typeof DISCOVERY_IDS[number];
export const ACHIEVEMENT_IDS=['first-victory','chaos-victory','untouched-victory','fusion-discovery','hundred-kills','thousand-kills'] as const;
export type AchievementId=typeof ACHIEVEMENT_IDS[number];
export type ArchiveEntry=Readonly<{id:number;outcome:RunOutcome;difficulty:DifficultyId;elapsed:number;kills:number;damageTaken:number;goldCollected:number;goldSpent:number;level:number;discoveries:readonly DiscoveryId[]}>;
export type Archive=Readonly<{version:1;revision:number;nextId:number;activeId:number|null;entries:readonly ArchiveEntry[];discoveries:readonly DiscoveryId[];achievements:readonly AchievementId[];totalRuns:number;victories:number;totalKills:number;bestVictorySeconds:number|null}>;
export type ArchiveWrite='ok'|'duplicate-or-stale'|'invalid'|'conflict'|'write-failed'|'exhausted';
const nat=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const outcome=(x:unknown):x is RunOutcome=>x==='victory'||x==='defeat'||x==='abandoned';
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
function ids<T extends string>(x:unknown,allowed:readonly T[]):x is T[]{return Array.isArray(x)&&x.length<=allowed.length&&new Set(x).size===x.length&&x.every(v=>allowed.includes(v));}
function entry(x:unknown):x is ArchiveEntry {
 return obj(x)&&nat(x.id)&&x.id>0&&outcome(x.outcome)&&isDifficultyId(x.difficulty)&&finite(x.elapsed)&&nat(x.kills)&&finite(x.damageTaken)&&nat(x.goldCollected)&&nat(x.goldSpent)&&nat(x.level)&&x.level>0&&ids(x.discoveries,DISCOVERY_IDS);
}
function valid(x:unknown):x is Archive {
 if(!obj(x)||x.version!==1||!nat(x.revision)||!nat(x.nextId)||x.nextId<1||!nat(x.totalRuns)||!nat(x.victories)||x.victories>x.totalRuns||!nat(x.totalKills)||!(x.bestVictorySeconds===null||finite(x.bestVictorySeconds))||!(x.activeId===null||(nat(x.activeId)&&x.activeId===x.nextId-1))||!ids(x.discoveries,DISCOVERY_IDS)||!ids(x.achievements,ACHIEVEMENT_IDS)||!Array.isArray(x.entries)||x.entries.length>ARCHIVE_LIMIT||x.entries.length>x.totalRuns)return false;
 return x.entries.every((e,i,a)=>entry(e)&&e.id<(x.nextId as number)&&e.id!==x.activeId&&(i===0||a[i-1].id<e.id));
}
const freeze=(x:Archive):Archive=>Object.freeze({...x,entries:Object.freeze(x.entries.map(e=>Object.freeze({...e,discoveries:Object.freeze([...e.discoveries])}))),discoveries:Object.freeze([...x.discoveries]),achievements:Object.freeze([...x.achievements])});
const fresh=()=>freeze({version:1,revision:0,nextId:1,activeId:null,entries:[],discoveries:[],achievements:[],totalRuns:0,victories:0,totalKills:0,bestVictorySeconds:null});
export function summarizeRun(id:number,r:RunReport):ArchiveEntry|null {
 const d=new Set<DiscoveryId>();
 for(const key of ['spit','slappy','bubble','wiring','shock','slobber'] as const)if(r.build[key]>0)d.add(key);
 for(const f of r.build.fusionHistory){d.add(f.recipe);for(const input of f.inputs)d.add(input.id);}
 if(r.build.unstableId)d.add(r.build.unstableId);
 for(const k of ['normal','special','elite','boss'] as const)if(r.killsByType[k]>0)d.add(k);
 const s=r.result,e={id,outcome:s.outcome,difficulty:r.difficulty,elapsed:s.elapsed,kills:s.kills,damageTaken:r.damageTaken,goldCollected:s.goldCollected,goldSpent:s.goldSpent,level:s.level,discoveries:[...d]};
 return entry(e)?e:null;
}
export type ArchiveSession=Readonly<{snapshot:Archive;beginRun:()=>{status:ArchiveWrite;id?:number};recordRun:(id:number,report:RunReport)=>ArchiveWrite;discardInterruptedRun:()=>ArchiveWrite}>;
export type ArchiveOpen={ok:true;session:ArchiveSession}|{ok:false;reason:'corrupt'|'unsupported-version'|'unavailable';raw:string|null};
/** Single writer required across both archive and wallet keys. Never touches GoldWallet. */
export function openRunArchive(storage:ProfileStorage,key=ARCHIVE_KEY):ArchiveOpen {
 let expected:string|null;
 try{expected=storage.getItem(key);}catch{return {ok:false,reason:'unavailable',raw:null};}
 let current=fresh();
 if(expected!==null){let parsed:unknown;try{parsed=JSON.parse(expected);}catch{return {ok:false,reason:'corrupt',raw:expected};}
 if(obj(parsed)&&nat(parsed.version)&&parsed.version!==1)return {ok:false,reason:'unsupported-version',raw:expected};
 if(!valid(parsed))return {ok:false,reason:'corrupt',raw:expected};current=freeze(parsed);}
 let conflict=false,busy=false;
 function commit(candidate:Archive):ArchiveWrite {
  if(conflict)return 'conflict';if(busy)return 'invalid';
  if(!Number.isSafeInteger(current.revision+1))return 'exhausted';
  const next=freeze({...candidate,revision:current.revision+1});if(!valid(next))return 'invalid';
  const raw=JSON.stringify(next);busy=true;
  try{if(storage.getItem(key)!==expected){conflict=true;return 'conflict';}storage.setItem(key,raw);expected=raw;current=next;return 'ok';}catch{return 'write-failed';}finally{busy=false;}
 }
 const session:ArchiveSession=Object.freeze({get snapshot(){return current;},
 beginRun(){if(current.activeId!==null)return {status:'duplicate-or-stale' as const};if(!Number.isSafeInteger(current.nextId+1))return {status:'exhausted' as const};const id=current.nextId,status=commit({...current,activeId:id,nextId:id+1});return status==='ok'?{status,id}:{status};},
 discardInterruptedRun(){return current.activeId===null?'duplicate-or-stale':commit({...current,activeId:null});},
 recordRun(id,report){if(current.activeId!==id)return 'duplicate-or-stale';let e:ArchiveEntry|null;try{e=summarizeRun(id,report);}catch{return 'invalid';}if(!e)return 'invalid';
 const discoveries=[...new Set([...current.discoveries,...e.discoveries])],achievements=new Set(current.achievements),win=e.outcome==='victory',totalKills=current.totalKills+e.kills;
 if(win){achievements.add('first-victory');if(e.difficulty==='chaos')achievements.add('chaos-victory');if(e.damageTaken===0)achievements.add('untouched-victory');}
 if(discoveries.includes('shock-bubbles')||discoveries.includes('slobber-slapper'))achievements.add('fusion-discovery');
 if(totalKills>=100)achievements.add('hundred-kills');if(totalKills>=1000)achievements.add('thousand-kills');
 return commit({...current,activeId:null,entries:[...current.entries,e].slice(-ARCHIVE_LIMIT),discoveries,achievements:[...achievements],totalRuns:current.totalRuns+1,victories:current.victories+(win?1:0),totalKills,bestVictorySeconds:win?Math.min(current.bestVictorySeconds??Infinity,e.elapsed):current.bestVictorySeconds});}
 });
 return {ok:true,session};
}
