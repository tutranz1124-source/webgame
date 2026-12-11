// D35: consume bounded ordinary-contact windows once per frame. Impact pose
// ownership stays with the existing single drain; the journal is not a second hit stream.
export function createContactChoreographyHost(enabled){
 let cursor=0,retained=[];
 const clear=()=>{cursor=0;retained=[];};
 return {reset:clear,read(sim,time){
  if(!enabled||!Number.isFinite(time)||typeof sim?.enemyContactReceiptWindow!=='function'){retained=[];return [];}
  const w=sim.enemyContactReceiptWindow(cursor);
  if(!w||!Number.isSafeInteger(w.latestId)||w.latestId<0||!Array.isArray(w.receipts)){retained=[];return [];}
  if(w.gap||w.latestId<cursor){cursor=w.latestId;retained=[];return [];}
  retained=retained.filter(c=>time>=c.born&&time-c.born<.24);
  for(const c of w.receipts)if(Number.isSafeInteger(c?.id)&&c.id>cursor&&c.id<=w.latestId&&Number.isFinite(c.born)&&time>=c.born&&time-c.born<.24&&!retained.some(x=>x.id===c.id))retained.push(c);
  cursor=w.latestId;retained=retained.slice(-128);return retained.slice();
 }};
}
