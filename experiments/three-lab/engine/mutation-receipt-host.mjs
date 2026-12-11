// G13D4: run-scoped presentation cursor. Never writes gameplay or invents a receipt.
const LIFE=Object.freeze({chitinBlades:.30,bioelectricHorn:.36});
const EMPTY=Object.freeze([]);
const result=(mode,events=EMPTY)=>Object.freeze({mode,events});
const validId=n=>Number.isSafeInteger(n)&&n>=0;
const validRank=n=>Number.isSafeInteger(n)&&n>=0&&n<=5;
export function createMutationReceiptHost(){
 let owner=null,cursor=null,lastTime=null;
 return Object.freeze({
  reset(){owner=null;cursor=null;lastTime=null;},
  sample(sim,{enabled=false,reduced=false,quiet=false}={}){
   if(sim!==owner){owner=sim;cursor=null;lastTime=null;}
   if(typeof sim?.mutationReceipts!=='function')return result(enabled&&!reduced&&!quiet?'legacy':'quiet');
   const time=sim.elapsed;
   const read=sim.mutationReceipts(cursor??0);
   if(!validId(read?.latestId)||!Array.isArray(read?.receipts)||typeof read.gap!=='boolean'){
    cursor=null;lastTime=null;return result('quiet');
   }
   const before=cursor,oldTime=lastTime;
   cursor=read.latestId;lastTime=Number.isFinite(time)?time:null;
   // Drain while disabled, terminal, reduced, or paused by a presentation blocker.
   // First bind, reset, rewind and truncated windows always resync without replay.
   if(before===null||read.gap||cursor<before||!Number.isFinite(time)||time<0||
      oldTime===null||time<oldTime||!enabled||reduced||quiet||sim.runResult||sim.defeated)
    return result('receipt');
   const rows=read.receipts;
   // The canonical journal is contiguous and ordered. Fail closed on contract drift.
   if(rows.length!==cursor-before||rows.some((r,i)=>r?.id!==before+i+1||
      !Number.isFinite(r.at)||r.at<0||r.at>time||!Array.isArray(r.changes)||
      (i>0&&r.at<rows[i-1].at)))return result('receipt');
   const events=[];
   for(const row of rows){
    for(const change of row.changes){
     const id=change?.id;
     if(!Object.hasOwn(LIFE,id)||!validRank(change.from)||!validRank(change.to)||change.to<=change.from)continue;
     const current=sim.progression?.[id];
     if(!validRank(current)||current<change.to||time-row.at>=LIFE[id])continue;
     // Do not resurrect a rank that a later transaction consumed, even if reacquired.
     if(rows.some(later=>later.id>row.id&&later.changes.some(c=>c?.id===id&&c.to<c.from)))continue;
     events.push(Object.freeze({receiptId:row.id,id,from:change.from,to:change.to,at:row.at}));
    }
   }
   return result('receipt',Object.freeze(events));
  }
 });
}
