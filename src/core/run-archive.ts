import {validAdaptiveRank} from './adaptive-membrane.ts';
import {validSerratedRank} from './serrated-tissue.ts';
import {XP_WEAPON_IDS,validXpWeaponRanks,presentXpWeaponRanks,type XpWeaponRanks} from './xp-weapon-registry.ts';
import {validSpecializations,type SpecializationSnapshot} from './specialization.ts';
import type { RunReport } from './run-report.ts';
import type { ProfileStorage } from './profile-save.ts';
import { isDifficultyId, type DifficultyId } from './difficulty.ts';
import type { RunOutcome } from './run-lifecycle.ts';
import { CHALLENGES, type ChallengeId } from './challenges.ts';
import { isStageId, type StageId } from './stages.ts';
import { validRecordLedger, freezeLedger, deriveLedger, addRecord, type RecordLedger } from './record-ledger.ts';
import { SPECIES_IDS, validSpeciesKills, snapshotSpeciesKills, speciesDiscoveries, type SpeciesId, type SpeciesKills } from './species.ts';

export const ARCHIVE_KEY='mutation-mayhem:run-archive';
export const ARCHIVE_LIMIT=100;
export const ARCHIVE_MAX_BYTES=256_000;
const RANK_IDS=['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone','membrane','regeneration','attack','speed','health'] as const;
export type ArchiveBuild=Readonly<Record<typeof RANK_IDS[number],number>&XpWeaponRanks&{serratedTissue?:number;adaptiveMembrane?:number}>;
export const DISCOVERY_IDS=['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone','membrane','regeneration',...XP_WEAPON_IDS,'serratedTissue','adaptiveMembrane','speed','health','absolute_unit','badly_overcharged','shock-bubbles','slobber-slapper','acid-pop','shocking-handshake','neural-venom','kinetic-slam','living-fortress','normal','special','elite','boss'] as const;
export type DiscoveryId=typeof DISCOVERY_IDS[number];
export const ACHIEVEMENT_IDS=['first-victory','chaos-victory','untouched-victory','fusion-discovery','hundred-kills','thousand-kills'] as const;
export type AchievementId=typeof ACHIEVEMENT_IDS[number];
export type ArchiveEntry=Readonly<{id:number;outcome:RunOutcome;difficulty:DifficultyId;challenge:ChallengeId;stage?:StageId;seed:number;elapsed:number;kills:number;damageTaken:number;goldCollected:number;goldSpent:number;level:number;build:ArchiveBuild;specializations?:SpecializationSnapshot;speciesKills?:SpeciesKills;discoveries:readonly DiscoveryId[]}>;
export type Archive=Readonly<{version:1;revision:number;nextId:number;activeId:number|null;pending?:ArchiveEntry|null;entries:readonly ArchiveEntry[];speciesDiscovered?:readonly SpeciesId[];recordLedger?:RecordLedger;discoveries:readonly DiscoveryId[];achievements:readonly AchievementId[];totalRuns:number;victories:number;totalKills:number;bestVictorySeconds:number|null;bestNonAbandonedKills?:number}>;
export type ArchiveWrite='ok'|'duplicate-or-stale'|'invalid'|'conflict'|'write-failed'|'exhausted';
const nat=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const outcome=(x:unknown):x is RunOutcome=>x==='victory'||x==='defeat'||x==='abandoned';
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
function ids<T extends string>(x:unknown,allowed:readonly T[]):x is T[]{return Array.isArray(x)&&x.length<=allowed.length&&new Set(x).size===x.length&&x.every(v=>allowed.includes(v));}
function validBuild(x:unknown):x is ArchiveBuild {return obj(x)&&(x.adaptiveMembrane===undefined||validAdaptiveRank(x.adaptiveMembrane))&&(x.serratedTissue===undefined||validSerratedRank(x.serratedTissue))&&validXpWeaponRanks(x)&&RANK_IDS.every(k=>(['handshake','neural','kinetic','fortress','tendril','bone','membrane','regeneration'].includes(k)&&x[k]===undefined)||nat(x[k])&&(x[k] as number)<=(k==='attack'||k==='speed'||k==='health'||k==='membrane'||k==='regeneration'?3:5));}
function entry(x:unknown):x is ArchiveEntry {
 return obj(x)&&nat(x.id)&&x.id>0&&outcome(x.outcome)&&isDifficultyId(x.difficulty)&&typeof x.challenge==='string'&&Object.hasOwn(CHALLENGES,x.challenge)&&(x.stage===undefined||isStageId(x.stage))&&nat(x.seed)&&x.seed<=0xffffffff&&finite(x.elapsed)&&nat(x.kills)&&finite(x.damageTaken)&&nat(x.goldCollected)&&nat(x.goldSpent)&&nat(x.level)&&x.level>0&&validBuild(x.build)&&(x.specializations===undefined||validSpecializations(x.specializations,x.build))&&(x.speciesKills===undefined||validSpeciesKills(x.speciesKills,x.kills))&&ids(x.discoveries,DISCOVERY_IDS);
}
/** Legacy archives may have pruned qualifying runs; retained rows provide a lower bound. */
function retainedBestKills(entries:readonly ArchiveEntry[]):number {
 return entries.reduce((best,e)=>e.outcome==='abandoned'?best:Math.max(best,e.kills),0);
}
function valid(x:unknown):x is Archive {
 if(!obj(x)||x.version!==1||!nat(x.revision)||!nat(x.nextId)||x.nextId<1||!nat(x.totalRuns)||!nat(x.victories)||x.victories>x.totalRuns||!nat(x.totalKills)||!(x.bestVictorySeconds===null||finite(x.bestVictorySeconds))||!(x.activeId===null||(nat(x.activeId)&&x.activeId>0&&x.activeId===x.nextId-1))||!ids(x.discoveries,DISCOVERY_IDS)||!ids(x.achievements,ACHIEVEMENT_IDS)||!Array.isArray(x.entries)||x.entries.length>ARCHIVE_LIMIT||x.entries.length>x.totalRuns)return false;
 if(x.recordLedger!==undefined&&!validRecordLedger(x.recordLedger,x.totalRuns,x.victories))return false;
 if(x.speciesDiscovered!==undefined&&!ids(x.speciesDiscovered,SPECIES_IDS))return false;
 if(x.pending!==undefined&&x.pending!==null&&(!entry(x.pending)||x.pending.id!==x.activeId))return false;
 if(!x.entries.every((e,i,a)=>entry(e)&&e.id<(x.nextId as number)&&e.id!==x.activeId&&(i===0||a[i-1].id<e.id)))return false;
 // Retained history is a lower bound when old runs were pruned. A full retained
 // history is exact. Pending receipts have not yet contributed to lifetime totals.
 const entries=x.entries as ArchiveEntry[];
 const kills=entries.reduce((sum,e)=>sum+e.kills,0),wins=entries.filter(e=>e.outcome==='victory');
 if(!Number.isSafeInteger(kills)||kills>x.totalKills||wins.length>x.victories||
    entries.length-wins.length>x.totalRuns-x.victories||
    x.totalRuns>x.nextId-1-Number(x.activeId!==null))return false;
 if((x.victories===0)!==(x.bestVictorySeconds===null))return false;
 const retainedKills=retainedBestKills(entries);
 if(x.bestNonAbandonedKills!==undefined&&(!nat(x.bestNonAbandonedKills)||
    x.bestNonAbandonedKills<retainedKills||x.bestNonAbandonedKills>x.totalKills||
    (entries.length===x.totalRuns&&x.bestNonAbandonedKills!==retainedKills)))return false;
 const retainedBest=wins.reduce((best,e)=>Math.min(best,e.elapsed),Infinity);
 if(wins.length&&(!finite(x.bestVictorySeconds)||x.bestVictorySeconds>retainedBest))return false;
 if(entries.length===x.totalRuns&&(kills!==x.totalKills||wins.length!==x.victories||
    (wins.length>0&&x.bestVictorySeconds!==retainedBest)))return false;
 return true;
}
const freezeEntry=(e:ArchiveEntry):ArchiveEntry=>Object.freeze({id:e.id,outcome:e.outcome,difficulty:e.difficulty,challenge:e.challenge,stage:e.stage??'laboratory',seed:e.seed,elapsed:e.elapsed,kills:e.kills,damageTaken:e.damageTaken,goldCollected:e.goldCollected,goldSpent:e.goldSpent,level:e.level,build:Object.freeze({...Object.fromEntries(RANK_IDS.map(k=>[k,e.build[k]??0])),...presentXpWeaponRanks(e.build),...(e.build.serratedTissue!==undefined?{serratedTissue:e.build.serratedTissue}:{}),...(e.build.adaptiveMembrane!==undefined?{adaptiveMembrane:e.build.adaptiveMembrane}:{})} as ArchiveBuild),...(e.specializations?{specializations:Object.freeze({...e.specializations})}:{}),...(e.speciesKills?{speciesKills:snapshotSpeciesKills(e.speciesKills)}:{}),discoveries:Object.freeze([...e.discoveries])});
const freeze=(x:Archive):Archive=>Object.freeze({version:1,revision:x.revision,nextId:x.nextId,activeId:x.activeId,pending:x.pending?freezeEntry(x.pending):null,entries:Object.freeze(x.entries.map(freezeEntry)),speciesDiscovered:Object.freeze([...(x.speciesDiscovered??[])]),recordLedger:x.recordLedger?freezeLedger(x.recordLedger):deriveLedger(x.entries,x.totalRuns),discoveries:Object.freeze([...x.discoveries]),achievements:Object.freeze([...x.achievements]),totalRuns:x.totalRuns,victories:x.victories,totalKills:x.totalKills,bestVictorySeconds:x.bestVictorySeconds,bestNonAbandonedKills:x.bestNonAbandonedKills??retainedBestKills(x.entries)});
const fresh=()=>freeze({version:1,revision:0,nextId:1,activeId:null,entries:[],discoveries:[],achievements:[],totalRuns:0,victories:0,totalKills:0,bestVictorySeconds:null});
export function summarizeRun(id:number,r:RunReport):ArchiveEntry|null {
 // Experimental balance runs must not contribute to durable records, unlocks
 // or achievements. The host must route them through non-persistent practice.
 // Reject unknown experiment markers too; never silently strip the identity.
 if(r.experiment!==undefined||r.difficultyExperiment!==undefined||r.bossExperiment!==undefined||r.bossArmorExperiment!==undefined)return null;
 const d=new Set<DiscoveryId>();
 for(const key of ['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone','membrane','regeneration',...XP_WEAPON_IDS,'serratedTissue','adaptiveMembrane'] as const)if((r.build[key]??0)>0)d.add(key);
 for(const f of r.build.fusionHistory){d.add(f.recipe);for(const input of f.inputs)d.add(input.id);}
 if(r.build.unstableId)d.add(r.build.unstableId);
 for(const k of ['normal','special','elite','boss'] as const)if(r.killsByType[k]>0)d.add(k);
 const s=r.result,e={id,outcome:s.outcome,difficulty:r.difficulty,challenge:r.rules?.challenge??'classic',stage:r.rules?.stage??'laboratory',seed:r.rules?.seed??0,elapsed:s.elapsed,kills:s.kills,damageTaken:r.damageTaken,goldCollected:s.goldCollected,goldSpent:s.goldSpent,level:s.level,build:{...Object.fromEntries(RANK_IDS.map(k=>[k,['handshake','neural','kinetic','fortress','tendril','bone','membrane','regeneration'].includes(k)?r.build[k]??0:r.build[k]])),...presentXpWeaponRanks(r.build),...(r.build.serratedTissue!==undefined?{serratedTissue:r.build.serratedTissue}:{}),...(r.build.adaptiveMembrane!==undefined?{adaptiveMembrane:r.build.adaptiveMembrane}:{})} as ArchiveBuild,...(r.build.specializations&&Object.keys(r.build.specializations).length?{specializations:r.build.specializations}:{}),...(r.speciesKills!==undefined?{speciesKills:r.speciesKills}:{}),discoveries:[...d]};
 return entry(e)?e:null;
}
export type ArchiveUnlockEvidence=Readonly<{durable:true;practice:false;victories:number;bestKills:number;discoveries:readonly DiscoveryId[]}>;
export type ArchiveUnlockRead=Readonly<{status:'ok';evidence:ArchiveUnlockEvidence}|{status:Exclude<ArchiveWrite,'ok'>|'practice';evidence:null}>;
export type ArchiveSession=Readonly<{snapshot:Archive;readUnlockEvidence:(practice:boolean)=>ArchiveUnlockRead;beginRun:()=>{status:ArchiveWrite;id?:number};recordRun:(id:number,report:RunReport)=>ArchiveWrite;stageRun:(id:number,report:RunReport)=>ArchiveWrite;commitStaged:()=>ArchiveWrite;discardInterruptedRun:()=>ArchiveWrite}>;
export type ArchiveOpen={ok:true;session:ArchiveSession}|{ok:false;reason:'corrupt'|'unsupported-version'|'unavailable';raw:string|null};
/** Single writer required across both archive and wallet keys. Never touches GoldWallet. */
export function openRunArchive(storage:ProfileStorage,key=ARCHIVE_KEY):ArchiveOpen {
 let expected:string|null;
 try{expected=storage.getItem(key);}catch{return {ok:false,reason:'unavailable',raw:null};}
 let current=fresh();
 if(expected!==null){if(expected.length>ARCHIVE_MAX_BYTES)return {ok:false,reason:'corrupt',raw:expected};let parsed:unknown;try{parsed=JSON.parse(expected);}catch{return {ok:false,reason:'corrupt',raw:expected};}
 if(obj(parsed)&&nat(parsed.version)&&parsed.version!==1)return {ok:false,reason:'unsupported-version',raw:expected};
 if(!valid(parsed))return {ok:false,reason:'corrupt',raw:expected};current=freeze(parsed);}
 let conflict=false,busy=false;
 function blocked():ArchiveWrite|null{return conflict?'conflict':busy?'invalid':null;}
 /** Idempotent acknowledgement must still verify the durable receipt is current. */
 function verifyCurrent():ArchiveWrite {
  const denied=blocked();if(denied)return denied;
  busy=true;
  try{if(storage.getItem(key)!==expected){conflict=true;return 'conflict';}return 'ok';}
  catch{return 'write-failed';}finally{busy=false;}
 }
 function completionCapacity(e:ArchiveEntry,revisionSteps:number):boolean {
  return Number.isSafeInteger(current.revision+revisionSteps)&&
    Number.isSafeInteger(current.totalRuns+1)&&Number.isSafeInteger(current.totalKills+e.kills)&&
    Number.isSafeInteger(current.victories+Number(e.outcome==='victory'));
 }
 function commit(candidate:Archive):ArchiveWrite {
  if(conflict)return 'conflict';if(busy)return 'invalid';
  if(!Number.isSafeInteger(current.revision+1))return 'exhausted';
  const next=freeze({...candidate,revision:current.revision+1});if(!valid(next))return 'invalid';
  const raw=JSON.stringify(next);if(raw.length>ARCHIVE_MAX_BYTES)return 'invalid';busy=true;
  try{if(storage.getItem(key)!==expected){conflict=true;return 'conflict';}storage.setItem(key,raw);expected=raw;current=next;return 'ok';}catch{return 'write-failed';}finally{busy=false;}
 }
 function complete(e:ArchiveEntry):ArchiveWrite {
  if(current.activeId!==e.id)return 'duplicate-or-stale';
  if(!completionCapacity(e,1))return 'exhausted';
  const discoveries=[...new Set([...current.discoveries,...e.discoveries])],achievements=new Set(current.achievements),win=e.outcome==='victory',totalKills=current.totalKills+e.kills;
  if(win){achievements.add('first-victory');if(e.difficulty==='chaos')achievements.add('chaos-victory');if(e.damageTaken===0)achievements.add('untouched-victory');}
  if(discoveries.includes('shock-bubbles')||discoveries.includes('slobber-slapper')||discoveries.includes('acid-pop')||discoveries.includes('shocking-handshake')||discoveries.includes('neural-venom')||discoveries.includes('kinetic-slam')||discoveries.includes('living-fortress'))achievements.add('fusion-discovery');
  if(totalKills>=100)achievements.add('hundred-kills');if(totalKills>=1000)achievements.add('thousand-kills');
  return commit({...current,activeId:null,pending:null,entries:[...current.entries,e].slice(-ARCHIVE_LIMIT),speciesDiscovered:[...new Set([...(current.speciesDiscovered??[]),...speciesDiscoveries(e.speciesKills)])],recordLedger:addRecord(current.recordLedger??deriveLedger(current.entries,current.totalRuns),e),discoveries,achievements:[...achievements],totalRuns:current.totalRuns+1,victories:current.victories+(win?1:0),totalKills,bestNonAbandonedKills:Math.max(current.bestNonAbandonedKills??0,e.outcome==='abandoned'?0:e.kills),bestVictorySeconds:win?Math.min(current.bestVictorySeconds??Infinity,e.elapsed):current.bestVictorySeconds});
 }
 function summary(id:number,report:RunReport):ArchiveEntry|null{try{const e=summarizeRun(id,report);return e?freezeEntry(e):null;}catch{return null;}}
 function matches(a:ArchiveEntry,b:ArchiveEntry):boolean{return JSON.stringify(a)===JSON.stringify(b);}
 const session:ArchiveSession=Object.freeze({get snapshot(){return current;},
 /** Trusted host must use only its ordinary archive under the exclusive profile lock.
  * Pending/failed rows are excluded; verify raw bytes before exposing evidence. */
 readUnlockEvidence(practice){
  if(practice!==false)return Object.freeze({status:'practice',evidence:null});
  const status=verifyCurrent();if(status!=='ok')return Object.freeze({status,evidence:null});
  return Object.freeze({status:'ok',evidence:Object.freeze({durable:true,practice:false,victories:current.victories,bestKills:current.bestNonAbandonedKills??0,discoveries:current.discoveries})});
 },
 beginRun(){const denied=blocked();if(denied)return {status:denied};if(current.activeId!==null)return {status:'duplicate-or-stale' as const};if(!Number.isSafeInteger(current.nextId+1)||!Number.isSafeInteger(current.revision+3))return {status:'exhausted' as const};const id=current.nextId,status=commit({...current,activeId:id,nextId:id+1});return status==='ok'?{status,id}:{status};},
 discardInterruptedRun(){const denied=blocked();return denied??(current.activeId===null||current.pending?'duplicate-or-stale':commit({...current,activeId:null}));},
 stageRun(id,report){const denied=blocked();if(denied)return denied;if(current.activeId!==id)return 'duplicate-or-stale';const e=summary(id,report);if(!e)return 'invalid';if(current.pending)return matches(current.pending,e)?verifyCurrent():'invalid';if(!completionCapacity(e,2))return 'exhausted';return commit({...current,pending:e});},
 commitStaged(){const denied=blocked();return denied??(current.pending?complete(current.pending):'duplicate-or-stale');},
 recordRun(id,report){const denied=blocked();if(denied)return denied;if(current.activeId!==id)return 'duplicate-or-stale';const e=summary(id,report);if(!e)return 'invalid';if(current.pending&&!matches(current.pending,e))return 'invalid';return complete(current.pending??e);}
 });
 return {ok:true,session};
}

// Exact discovery allowlist from the pre-expansion integration archive reader (eecb1bd).
export const LEGACY_DISCOVERY_IDS=Object.freeze(['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone','membrane','regeneration','speed','health','absolute_unit','badly_overcharged','shock-bubbles','slobber-slapper','acid-pop','shocking-handshake','neural-venom','kinetic-slam','living-fortress','normal','special','elite','boss'] as const);
const legacyDiscovery=(id:DiscoveryId):boolean=>(LEGACY_DISCOVERY_IDS as readonly string[]).includes(id);
export type LegacyArchiveRollback=Readonly<
 {ok:true;originalRaw:string;legacyRaw:string;omittedDiscoveries:readonly DiscoveryId[];affectedEntries:number}
 |{ok:false;reason:'unavailable'|'missing'|'corrupt'|'unsupported-version'|'active-run'|'unsupported-difficulty'}
>;
/** Read-only export. The caller must preserve originalRaw, hold exclusive profile ownership
 * and compare the live raw value before any explicit restore. Never writes storage or wallet.
 * This projection is lossy for the legacy reader; restoring originalRaw later would also
 * discard any newer legacy-era runs. No automatic forward merge is implied.
 */
export function prepareLegacyArchiveRollback(storage:ProfileStorage,key=ARCHIVE_KEY):LegacyArchiveRollback {
 let raw:string|null;
 try{raw=storage.getItem(key);}catch{return Object.freeze({ok:false,reason:'unavailable'});}
 if(raw===null)return Object.freeze({ok:false,reason:'missing'});
 if(raw.length>ARCHIVE_MAX_BYTES)return Object.freeze({ok:false,reason:'corrupt'});
 let parsed:unknown;
 try{parsed=JSON.parse(raw);}catch{return Object.freeze({ok:false,reason:'corrupt'});}
 if(obj(parsed)&&nat(parsed.version)&&parsed.version!==1)return Object.freeze({ok:false,reason:'unsupported-version'});
 if(!valid(parsed))return Object.freeze({ok:false,reason:'corrupt'});
 if(parsed.activeId!==null||parsed.pending)return Object.freeze({ok:false,reason:'active-run'});
 // Older readers cannot represent Hard in retained rows or lifetime record buckets.
 // Never relabel a run or silently discard pruned history to make a downgrade fit.
 if(parsed.entries.some(e=>e.difficulty==='hard')||Object.keys(parsed.recordLedger?.buckets??{}).some(key=>key.split(':')[1]==='hard'))return Object.freeze({ok:false,reason:'unsupported-difficulty'});
 const archive=freeze(parsed),omitted=new Set<DiscoveryId>();
 for(const id of archive.discoveries)if(!legacyDiscovery(id))omitted.add(id);
 let affectedEntries=0;
 const entries=archive.entries.map(e=>{
   const discoveries=e.discoveries.filter(id=>{if(legacyDiscovery(id))return true;omitted.add(id);return false;});
   const build=Object.fromEntries(RANK_IDS.map(id=>[id,e.build[id]??0])) as ArchiveBuild;
   if(discoveries.length!==e.discoveries.length||Object.keys(e.build).some(id=>!(RANK_IDS as readonly string[]).includes(id)))affectedEntries++;
   return Object.freeze({...e,build:Object.freeze(build),discoveries:Object.freeze(discoveries)});
 });
 const projected=Object.freeze({...archive,entries:Object.freeze(entries),discoveries:Object.freeze(archive.discoveries.filter(legacyDiscovery))});
 const legacyRaw=JSON.stringify(projected);
 if(!valid(projected)||legacyRaw.length>ARCHIVE_MAX_BYTES)return Object.freeze({ok:false,reason:'corrupt'});
 return Object.freeze({ok:true,originalRaw:raw,legacyRaw,omittedDiscoveries:Object.freeze([...omitted]),affectedEntries});
}
