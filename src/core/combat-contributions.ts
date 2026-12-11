// Read-only combat analytics. Attribution is supplied by actual damage callers,
 // never inferred from current ranks or transient rendering cues.
import {WEAPON_IDS} from './fusion.ts';
export const CONTRIBUTION_IDS=Object.freeze([...WEAPON_IDS,'serratedTissue','environment','unattributed'] as const);
export type ContributionId=typeof CONTRIBUTION_IDS[number];
export type Contribution=Readonly<{hpDamage:number;hits:number;kills:number}>;
export type ContributionSnapshot=Readonly<{total:Contribution;bySource:Readonly<Partial<Record<ContributionId,Contribution>>>}>;
type Counter={hpDamage:number;hits:number;kills:number};
const empty=():Counter=>({hpDamage:0,hits:0,kills:0});
const ids=new Set<string>(CONTRIBUTION_IDS);
export class CombatContributions {
 private total=empty();
 private counters=new Map<ContributionId,Counter>();
 record(source:ContributionId,hpDamage:number,killed:boolean):void {
  if(!Number.isFinite(hpDamage)||hpDamage<=0)return;
  const id=ids.has(source)?source:'unattributed';
  let c=this.counters.get(id);
  if(!c){c=empty();this.counters.set(id,c);}
  c.hpDamage+=hpDamage;c.hits++;if(killed)c.kills++;
  this.total.hpDamage+=hpDamage;this.total.hits++;if(killed)this.total.kills++;
 }
 snapshot():ContributionSnapshot {
  const bySource=Object.fromEntries(CONTRIBUTION_IDS.filter(id=>this.counters.has(id)).map(id=>[id,Object.freeze({...this.counters.get(id)!})]));
  return Object.freeze({total:Object.freeze({...this.total}),bySource:Object.freeze(bySource)});
 }
}
