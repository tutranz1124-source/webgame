import type { StageId } from './stages.ts';
export const SPECIES_IDS=['normal','charger','shooter','elite','exploder','splitter-parent','splitter-child','blunder','overseer','tank','support','controller'] as const;
export type SpeciesId=typeof SPECIES_IDS[number];
export type SpeciesKills=Readonly<Partial<Record<SpeciesId,number>>>;
export type SpeciesActor=Readonly<{boss?:unknown;elite?:unknown;charger?:unknown;shooter?:unknown;exploder?:unknown;splitter?:'parent'|'child';tactical?:Readonly<{kind:'tank'|'support'|'controller'}>}>;
export const SPECIES_NAMES:Readonly<Record<SpeciesId,string>>=Object.freeze({normal:'Normal Monster',charger:'Charger',shooter:'Shooter',elite:'Containment Reject',exploder:'Panic Button','splitter-parent':'Gloop Splitter','splitter-child':'Gloop Fragment',blunder:'Professor Blunder',overseer:'Containment Overseer',tank:'Intern Supervisor',support:'Lab Medic',controller:'Sticky Situation'});
export function isSpeciesId(id:unknown):id is SpeciesId{return typeof id==='string'&&(SPECIES_IDS as readonly string[]).includes(id);}
export function speciesOf(e:SpeciesActor,stage:StageId):SpeciesId {
 if(e.boss)return stage==='containment'?'overseer':'blunder';
 if(e.elite)return 'elite';
 if(e.tactical)return e.tactical.kind;
 if(e.exploder)return 'exploder';
 if(e.splitter)return e.splitter==='parent'?'splitter-parent':'splitter-child';
 if(e.charger)return 'charger';
 if(e.shooter)return 'shooter';
 return 'normal';
}
export function validSpeciesKills(value:unknown,total:number):value is SpeciesKills {
 if(!value||typeof value!=='object'||Array.isArray(value)||!Number.isSafeInteger(total)||total<0)return false;
 let sum=0;
 for(const [key,n] of Object.entries(value)){if(!isSpeciesId(key)||typeof n!=='number'||!Number.isSafeInteger(n)||n<=0)return false;sum+=n;if(!Number.isSafeInteger(sum))return false;}
 return sum===total;
}
export function snapshotSpeciesKills(kills:SpeciesKills):SpeciesKills {
 return Object.freeze(Object.fromEntries(SPECIES_IDS.filter(id=>kills[id]!==undefined).map(id=>[id,kills[id]])));
}
export function speciesDiscoveries(kills:SpeciesKills|undefined):readonly SpeciesId[]{return Object.freeze(SPECIES_IDS.filter(id=>(kills?.[id]??0)>0));}
