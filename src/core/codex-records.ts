import type { Archive, ArchiveEntry, DiscoveryId } from './run-archive.ts';
import { CHALLENGES, type ChallengeId } from './challenges.ts';
import type { DifficultyId } from './difficulty.ts';
import type { StageId } from './stages.ts';
import { SPECIES_IDS, SPECIES_NAMES } from './species.ts';

export type RecentRecord=Readonly<{difficulty:DifficultyId;challenge:ChallengeId;runs:number;wins:number;bestVictorySeconds:number|null;mostKills:number}>;
/** Recent records intentionally describe retained entries, not all-time challenge records. */
export function recentChallengeRecords(archive:Archive,stage:StageId='laboratory'):readonly RecentRecord[]{
 const results:RecentRecord[]=[];
 for(const difficulty of ['standard','chaos'] as const)for(const challenge of Object.keys(CHALLENGES) as ChallengeId[]){
  const entries=archive.entries.filter(e=>e.difficulty===difficulty&&e.challenge===challenge&&(e.stage??'laboratory')===stage);
  const victories=entries.filter(e=>e.outcome==='victory');
  results.push(Object.freeze({difficulty,challenge,runs:entries.length,wins:victories.length,bestVictorySeconds:victories.length?Math.min(...victories.map(e=>e.elapsed)):null,mostKills:entries.reduce((max,e)=>Math.max(max,e.kills),0)}));
 }
 return Object.freeze(results);
}
export const CODEX_CATALOG=Object.freeze([
 {id:'spit',name:'Spit Gland',kind:'mutation'}, {id:'slappy',name:'Slappy Arm',kind:'mutation'},
 {id:'bubble',name:'Bubble Gut',kind:'mutation'}, {id:'wiring',name:'Bad Wiring',kind:'mutation'},
 {id:'shock',name:'Shock Bubbles',kind:'mutation'}, {id:'slobber',name:'Slobber Slapper',kind:'mutation'}, {id:'acid',name:'Acid Pop',kind:'mutation'}, {id:'handshake',name:'Shocking Handshake',kind:'mutation'},
 {id:'absolute_unit',name:'Absolute Unit',kind:'unstable'}, {id:'badly_overcharged',name:'Badly Overcharged',kind:'unstable'},
 {id:'shock-bubbles',name:'Bubble Gut + Bad Wiring',kind:'recipe'}, {id:'slobber-slapper',name:'Spit Gland + Slappy Arm',kind:'recipe'}, {id:'acid-pop',name:'Spit Gland + Bubble Gut',kind:'recipe'}, {id:'shocking-handshake',name:'Slappy Arm + Bad Wiring',kind:'recipe'},
 {id:'normal',name:'Normal Monsters',kind:'enemy-category'}, {id:'special',name:'Special Monsters',kind:'enemy-category'}, {id:'elite',name:'Elite',kind:'enemy-category'}, {id:'boss',name:'Professor Blunder',kind:'enemy-category'}
].map(e=>Object.freeze(e))) as readonly Readonly<{id:DiscoveryId;name:string;kind:'mutation'|'unstable'|'recipe'|'enemy-category'}>[];
export function readCodex(archive:Archive){return Object.freeze(CODEX_CATALOG.map(e=>Object.freeze({...e,discovered:archive.discoveries.includes(e.id)})));}
/** Compact build from an actual retained run; informational only, never equips ranks. */
export function recentBuild(archive:Archive,id:number):ArchiveEntry['build']|null{return archive.entries.find(e=>e.id===id)?.build??null;}

/** Legacy category discoveries never imply a specific species kill. */
export function readSpeciesCodex(archive:Archive){return Object.freeze(SPECIES_IDS.map(id=>Object.freeze({id,name:SPECIES_NAMES[id],discovered:archive.speciesDiscovered?.includes(id)??false,recentKills:archive.entries.reduce((sum,e)=>sum+(e.speciesKills?.[id]??0),0)})));}
