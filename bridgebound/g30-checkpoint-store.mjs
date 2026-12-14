// Local-only checkpoint storage. Detect observed competing writes, never overwrite unreadable saves.
export const CHECKPOINT_KEY='bridgebound.endless.checkpoint.v1';
const MAX_BYTES=65536;
export function parseCheckpoint(raw){
 if(typeof raw!=='string'||raw.length>MAX_BYTES)throw RangeError('Invalid checkpoint size');
 const s=JSON.parse(raw);
 if(!s||s.version!==1||typeof s.runId!=='string'||!s.runId||s.runId.length>128||!['warGauntlets','dualBlades','claws'].includes(s.weaponId)||!Number.isSafeInteger(s.seed)||s.seed<0||s.seed>999999||!Number.isSafeInteger(s.tick)||s.tick<0||!Number.isSafeInteger(s.idle?.stage)||s.idle.stage<1||s.idle.stage>200||!s.camp||!s.loadout)throw RangeError('Invalid checkpoint header');
 return s;
}
export function createCheckpointStore(storage){
 let expected=null,checkpoint=null,error=null,persistent=!!storage,blocked=false;
 if(storage){try{expected=storage.getItem(CHECKPOINT_KEY);if(expected!==null)checkpoint=parseCheckpoint(expected);}catch{blocked=true;error='Checkpoint unreadable. Original retained; discard explicitly to start over.';}}
 else error='Storage unavailable. Session-only.';
 function verify(){
  if(!persistent||blocked)return false;
  try{if(storage.getItem(CHECKPOINT_KEY)!==expected){blocked=true;error='Checkpoint changed in another tab. Reload before saving.';return false;}return true;}
  catch{persistent=false;error='Checkpoint storage unavailable.';return false;}
 }
 function save(value){
  if(!value||!verify())return false;
  try{const raw=JSON.stringify(value);const parsed=parseCheckpoint(raw);storage.setItem(CHECKPOINT_KEY,raw);expected=raw;checkpoint=parsed;error=null;return true;}
  catch{error='Could not write checkpoint. Previous save retained.';return false;}
 }
 function discard(){
  if(!persistent)return false;
  try{if(storage.getItem(CHECKPOINT_KEY)!==expected){blocked=true;error='Checkpoint changed in another tab. Reload before discarding.';return false;}storage.removeItem(CHECKPOINT_KEY);expected=null;checkpoint=null;error=null;blocked=false;return true;}
  catch{error='Could not discard checkpoint.';return false;}
 }
 return {save,discard,read:()=>({checkpoint:checkpoint?JSON.parse(JSON.stringify(checkpoint)):null,persistent,blocked,error,hasRaw:expected!==null})};
}
