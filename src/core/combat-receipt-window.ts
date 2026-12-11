// Presentation-only bounded history. Each reader owns a separate run-local cursor.
export const COMBAT_RECEIPT_LIMIT=128;
export type CombatReceiptWindow<T>=Readonly<{oldestId:number|null;latestId:number;gap:boolean;receipts:readonly T[]}>;
/** On a gap, return no stale events. Resync from current state and advance to latestId.
 * The caller must reset cursors on a new run; equal numeric IDs do not identify a run.
 * Internal histories hold contiguous, immutable, monotonically numbered receipts.
 */
export function readCombatReceiptWindow<T extends Readonly<{id:number}>>(history:readonly T[],latestId:number,afterId=0):CombatReceiptWindow<T>{
 const oldestId=history[0]?.id??null;
 const gap=!Number.isSafeInteger(afterId)||afterId<(oldestId??latestId+1)-1||afterId>latestId;
 return Object.freeze({oldestId,latestId,gap,receipts:Object.freeze(gap?[]:history.filter(r=>r.id>afterId))});
}
