import {CARAPACE_RULES,carapaceDamage} from './reactive-carapace.ts';
import {MORTAR_RULES,mortarStats} from './spore-mortar.ts';
import {SPINE_RULES,spineStats} from './returning-spine.ts';
import {PISTON_RULES,pistonStats} from './piston-fist.ts';
import {HORN_RULES,hornStats} from './bioelectric-horn.ts';
import {TOXIC_GLAND_RULES,toxicStats} from './toxic-glands.ts';
import {CHITIN_RULES,chitinStats} from './chitin-blades.ts';
import {PARASITE_RULES,parasiteDamage} from './parasite-seeds.ts';
import {ACID_TRAIL_RULES,acidTrailStats} from './acid-trail.ts';

// Canonical metadata for direct XP weapons, including opt-in G14 starter families. Combat timing remains in each weapon module.
export const XP_WEAPON_IDS=Object.freeze(['acidTrail','parasiteSeeds','chitinBlades','toxicGlands','bioelectricHorn','pistonFist','returningSpine','sporeMortar','reactiveCarapace'] as const);
export type XpWeaponId=typeof XP_WEAPON_IDS[number];
export type XpWeaponRanks=Readonly<Partial<Record<XpWeaponId,number>>>;
export type XpWeaponGates=Readonly<Partial<Record<`${XpWeaponId}Enabled`,boolean>>>;
export const XP_WEAPON_CATALOG=Object.freeze({
 reactiveCarapace:Object.freeze({name:CARAPACE_RULES.name,maxRank:CARAPACE_RULES.maxRank,rangeKind:'melee',baseScore:33,pressureScore:2,description:(rank:number)=>`Rank ${rank} → ${rank+1}: ${carapaceDamage(rank+1)} retaliation damage · accepted melee HP damage only · ${CARAPACE_RULES.interval}s base cooldown · no damage reduction · XP only.`}),
 sporeMortar:Object.freeze({name:MORTAR_RULES.name,maxRank:MORTAR_RULES.maxRank,rangeKind:'ranged',baseScore:39,pressureScore:3,description:(rank:number)=>{const s=mortarStats(rank+1);return `Rank ${rank} → ${rank+1}: ${s.damage} damage · range ${s.range} · radius ${s.radius} · fixed ground blast after .65s · up to four targets · XP only.`;}}),
 returningSpine:Object.freeze({name:SPINE_RULES.name,maxRank:SPINE_RULES.maxRank,rangeKind:'ranged',baseScore:40,pressureScore:2,description:(rank:number)=>{const s=spineStats(rank+1);return `Rank ${rank} → ${rank+1}: ${s.damage} damage · outbound range ${s.range} · returns to player · up to three distinct targets across both legs · XP only.`;}}),
 pistonFist:Object.freeze({name:PISTON_RULES.name,maxRank:PISTON_RULES.maxRank,rangeKind:'melee',baseScore:38,pressureScore:1,description:(rank:number)=>{const s=pistonStats(rank+1);return `Rank ${rank} → ${rank+1}: ${s.damage} damage · range ${s.range} · one target · ${PISTON_RULES.interval}s base interval · XP only.`;}}),
 acidTrail:Object.freeze({name:ACID_TRAIL_RULES.name,maxRank:ACID_TRAIL_RULES.maxRank,rangeKind:'melee',baseScore:34,pressureScore:3,description:(rank:number)=>{const next=rank+1,s=acidTrailStats(next);return `Rank ${rank} → ${next}: persistent pools · ${s.damage} damage every ${ACID_TRAIL_RULES.tickInterval}s · radius ${s.radius} · lasts ${ACID_TRAIL_RULES.lifetime}s · overlapping pools do not stack · XP only.`;}}),
 parasiteSeeds:Object.freeze({name:PARASITE_RULES.name,maxRank:PARASITE_RULES.maxRank,rangeKind:'ranged',baseScore:40,pressureScore:2,description:(rank:number)=>{const next=rank+1;return `Rank ${rank} → ${next}: attach to a nearby enemy · ${parasiteDamage(next)} damage after ${PARASITE_RULES.delay}s · may infect one nearby enemy for 60% damage · no further spread · XP only.`;}}),
 chitinBlades:Object.freeze({name:CHITIN_RULES.name,maxRank:CHITIN_RULES.maxRank,rangeKind:'melee',baseScore:38,pressureScore:3,description:(rank:number)=>{const next=rank+1,s=chitinStats(next);return `Rank ${rank} → ${next}: ${s.count} orbiting blades · ${s.damage} contact damage · orbit radius ${s.radius} · shared ${CHITIN_RULES.contactCooldown}s per-enemy hit cooldown · XP only.`;}}),
 toxicGlands:Object.freeze({name:TOXIC_GLAND_RULES.name,maxRank:TOXIC_GLAND_RULES.maxRank,rangeKind:'melee',baseScore:37,pressureScore:4,description:(rank:number)=>{const next=rank+1,s=toxicStats(next);return `Rank ${rank} → ${next}: cloud radius ${s.radius} · three poison ticks of ${s.damage} damage every .6s · maximum 12 poisoned enemies · no stacking or refresh while poisoned · XP only.`;}}),
 bioelectricHorn:Object.freeze({name:HORN_RULES.name,maxRank:HORN_RULES.maxRank,rangeKind:'ranged',baseScore:40,pressureScore:2,description:(rank:number)=>{const next=rank+1,s=hornStats(next);return `Rank ${rank} → ${next}: directional electrical discharge · ${s.damage} damage per target · length ${s.length} · up to three targets in one line · XP only.`;}})
});
export const isXpWeaponId=(id:unknown):id is XpWeaponId=>typeof id==='string'&&Object.hasOwn(XP_WEAPON_CATALOG,id);
export const xpWeaponEnabled=(state:XpWeaponGates,id:XpWeaponId):boolean=>state[`${id}Enabled`]===true;
export const enabledXpWeaponIds=(state:XpWeaponGates):XpWeaponId[]=>XP_WEAPON_IDS.filter(id=>xpWeaponEnabled(state,id));
export function validXpWeaponRanks(state:Readonly<Record<string,unknown>>):boolean{
 return XP_WEAPON_IDS.every(id=>{const n=state[id];return n===undefined||(typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=XP_WEAPON_CATALOG[id].maxRank);});
}
export function presentXpWeaponRanks(state:XpWeaponRanks):Partial<Record<XpWeaponId,number>>{
 const out:Partial<Record<XpWeaponId,number>>={};
 for(const id of XP_WEAPON_IDS){const rank=state[id];if(rank!==undefined)out[id]=rank;}
 return out;
}
export function enabledXpWeaponRanks(state:XpWeaponRanks&XpWeaponGates):Partial<Record<XpWeaponId,number>>{
 const out:Partial<Record<XpWeaponId,number>>={};
 for(const id of enabledXpWeaponIds(state)){const rank=state[id];if(rank!==undefined)out[id]=rank;}
 return out;
}
export function xpWeaponScore(id:XpWeaponId,rank:number,pressure:number):number{
 const q=XP_WEAPON_CATALOG[id];return q.baseScore+pressure*q.pressureScore-rank*4;
}
export function hasXpWeaponKind(state:XpWeaponRanks,kind:'melee'|'ranged'):boolean{
 return XP_WEAPON_IDS.some(id=>XP_WEAPON_CATALOG[id].rangeKind===kind&&(state[id]??0)>0);
}

// Compatibility catalog includes diagnostic starters. Host must also require
// integrated/approved presentation when exposing the selectable candidate roster.
export const STARTER_WEAPON_IDS=Object.freeze(['spit','slappy','bubble','wiring','pistonFist','returningSpine','sporeMortar','reactiveCarapace'] as const);
export type StarterWeaponId=typeof STARTER_WEAPON_IDS[number];
export function isStarterWeaponId(id:unknown):id is StarterWeaponId{return typeof id==='string'&&(STARTER_WEAPON_IDS as readonly string[]).includes(id);}
export function availableStarterWeapons(gates:XpWeaponGates):readonly StarterWeaponId[]{return Object.freeze(STARTER_WEAPON_IDS.filter(id=>!isXpWeaponId(id)||xpWeaponEnabled(gates,id)));}

// Reactive Carapace remains a legal XP mutation but is not a viable solo
// starter in the current balance evidence. Keep the diagnostic catalog intact
// so historical simulations and receipt fixtures are reproducible.
export function availableSelectableStarterWeapons(gates:XpWeaponGates):readonly StarterWeaponId[]{
 return Object.freeze(availableStarterWeapons(gates).filter(id=>id!=='reactiveCarapace'));
}
