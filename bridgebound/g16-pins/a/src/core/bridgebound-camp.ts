// Trusted by the local host only. Copied and bounded at the run boundary.
export type CampLoadout=Readonly<{materials:number;attackRank:number;hpRank:number;goldRank:number}>;
export const CAMP_RANK_CAP=10;
export function normalizeCampLoadout(v:unknown):CampLoadout{
 const x=(v&&typeof v==='object'?v:{}) as Partial<CampLoadout>;
 const int=(n:unknown,max:number)=>typeof n==='number'&&Number.isSafeInteger(n)?Math.max(0,Math.min(max,n)):0;
 return Object.freeze({materials:int(x.materials,240),attackRank:int(x.attackRank,CAMP_RANK_CAP),hpRank:int(x.hpRank,CAMP_RANK_CAP),goldRank:int(x.goldRank,CAMP_RANK_CAP)});
}
export const CAMP_PERKS=Object.freeze({
 attackRank:{name:'War Banner',effect:'+2 starting attack per rank'},
 hpRank:{name:'Sanctuary',effect:'+10 starting max HP per rank'},
 goldRank:{name:'Trade Network',effect:'+5% kill gold per rank'}
} as const);
export type CampPerk=keyof typeof CAMP_PERKS;
export function campPerkCost(rank:number){return 3+2*rank;}
