// G13 presentation-only contract: accepted XP mutations, never offers or attack authority.
import {WEAPON_IDS,type FusionPreview} from './fusion.ts';
import type {Progression,UpgradeId} from './progression.ts';
import type {SpecializationId} from './specialization.ts';

export const MUTATION_RECEIPT_LIMIT=32;
export const MUTATION_RANK_IDS=Object.freeze([...WEAPON_IDS,'membrane','regeneration','serratedTissue','adaptiveMembrane','attack','speed','health'] as const);
export type MutationRankId=typeof MUTATION_RANK_IDS[number];
export type MutationRanks=Readonly<Record<MutationRankId,number>>;
export type MutationRankChange=Readonly<{id:MutationRankId;from:number;to:number}>;
export type MutationReceipt=Readonly<{id:number;at:number;offerId:number;level:number;choice:UpgradeId;changes:readonly MutationRankChange[];recipe?:FusionPreview['recipe'];specialization?:SpecializationId}>;
export type MutationReceiptWindow=Readonly<{latestId:number;gap:boolean;receipts:readonly MutationReceipt[]}>;
export function snapshotMutationRanks(p:Pick<Progression,MutationRankId>):MutationRanks {
 return Object.freeze(Object.fromEntries(MUTATION_RANK_IDS.map(id=>[id,p[id]])) as Record<MutationRankId,number>);
}
/** Run-local sequence; cursor is owned by each reader. No destructive drain.
 * On a gap, resync from authoritative progression and skip old animation receipts. */
export class MutationReceiptJournal {
 private sequence=0;
 private receipts:MutationReceipt[]=[];
 record(at:number,offerId:number,level:number,choice:UpgradeId,before:MutationRanks,after:MutationRanks,recipe?:FusionPreview['recipe'],specialization?:SpecializationId):void {
  if(choice==='recover')return;
  const changes=MUTATION_RANK_IDS.filter(id=>before[id]!==after[id]).map(id=>Object.freeze({id,from:before[id],to:after[id]}));
  if(!changes.some(c=>c.to>c.from))return;
  if(this.receipts.length>=MUTATION_RECEIPT_LIMIT)this.receipts.shift();
  this.receipts.push(Object.freeze({id:++this.sequence,at,offerId,level,choice,changes:Object.freeze(changes),...(recipe?{recipe}:{}),...(specialization?{specialization}:{})}));
 }
 read(afterId=0):MutationReceiptWindow {
  const oldest=this.receipts[0]?.id??this.sequence+1;
  const gap=!Number.isSafeInteger(afterId)||afterId<oldest-1||afterId>this.sequence;
  return Object.freeze({latestId:this.sequence,gap,receipts:Object.freeze(gap?[]:this.receipts.filter(r=>r.id>afterId))});
 }
}
