// G14D21: independent practice gate and bounded observation of the single core drain.
const phases=Object.freeze(['launch','hit','turn','catch','expire']);
export function spinePracticeEnabled(params,{g08,art,director,profile,available}={}){
 return g08===true&&art===true&&director===true&&profile===true&&params.get('practice')==='1'&&params.get('benchmark')!=='1'&&params.get('spineReview')==='1'&&Array.isArray(available)&&available.includes('returningSpine');
}
export function spineCoreOptions(enabled,preset){
 return enabled===true&&preset==='returning-spine'?{returningSpine:true,starterWeapon:'returningSpine',selectableStartersOnly:true}:{};
}
export function emptySpineEvidence(){
 return {high:0,count:0,counts:Object.fromEntries(phases.map(k=>[k,0])),last:{}};
}
// Observation only: no fabricated events, pose or projectile state.
export function observeSpineReceipts(previous,receipts){
 const old=previous??emptySpineEvidence(),next={high:old.high,count:old.count,counts:{...old.counts},last:{...old.last}};
 if(!Array.isArray(receipts)||receipts.length>128)return next;
 for(const e of receipts){
  if(!Number.isSafeInteger(e?.id)||e.id<=next.high||!phases.includes(e.phase)||!Number.isSafeInteger(e.projectileId)||e.projectileId<1||!Number.isFinite(e.born))continue;
  next.high=e.id;next.count++;next.counts[e.phase]++;next.last[e.phase]=e;
 }
 return next;
}

// JSON evidence and Playwright may normalize -0 to +0. Rotation equality
// remains exact for all finite nonzero angles; invalid inputs fail closed.
export function exactSpineYaw(yaw,angle){
 return Number.isFinite(yaw)&&Number.isFinite(angle)&&yaw===-angle;
}
