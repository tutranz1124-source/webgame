import type { Archive, AchievementId, DiscoveryId } from './run-archive.ts';

export type Goal=Readonly<{id:string;name:string;current:number;target:number;complete:boolean}>;
export type Cosmetic=Readonly<{id:string;name:string;requires:AchievementId;unlocked:boolean}>;
const cosmeticCatalog=Object.freeze([
 Object.freeze({id:'lab-veteran',name:'Lab Veteran',requires:'first-victory' as const}),
 Object.freeze({id:'chaos-survivor',name:'Chaos Survivor',requires:'chaos-victory' as const}),
 Object.freeze({id:'untouchable',name:'Untouchable',requires:'untouched-victory' as const}),
 Object.freeze({id:'gene-splicer',name:'Gene Splicer',requires:'fusion-discovery' as const}),
 Object.freeze({id:'horde-breaker',name:'Horde Breaker',requires:'thousand-kills' as const})
]);
const goal=(id:string,name:string,current:number,target:number):Goal=>Object.freeze({id,name,current:Math.min(current,target),target,complete:current>=target});
/** Read-only cosmetic entitlements derived from the local archive. Never grant stats or Gold. */
export function longTermProgress(a:Archive):Readonly<{goals:readonly Goal[];cosmetics:readonly Cosmetic[];discoveries:readonly DiscoveryId[]}>{
 return Object.freeze({
  goals:Object.freeze([goal('first-win','First victory',a.victories,1),goal('five-wins','Five victories',a.victories,5),goal('hundred-kills','Defeat 100 enemies',a.totalKills,100),goal('thousand-kills','Defeat 1,000 enemies',a.totalKills,1000),goal('first-fusion','Discover a fusion',a.achievements.includes('fusion-discovery')?1:0,1)]),
  cosmetics:Object.freeze(cosmeticCatalog.map(c=>Object.freeze({...c,unlocked:a.achievements.includes(c.requires)}))),
  discoveries:Object.freeze([...a.discoveries])
 });
}
