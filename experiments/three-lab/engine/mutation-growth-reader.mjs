// Raw canonical windows preserve all transaction identities; B4 interprets rank changes.
const EMPTY=Object.freeze([]);
const gap=latestId=>Object.freeze({latestId,gap:true,receipts:EMPTY});
const valid=n=>Number.isSafeInteger(n)&&n>=0;
export function createMutationGrowthReader(){
 let owner=null,cursor=null,lastTime=null;
 return Object.freeze({
  reset(){owner=null;cursor=null;lastTime=null;},
  read(sim){
   if(owner!==sim){owner=sim;cursor=null;lastTime=null;}
   if(typeof sim?.mutationReceipts!=='function'){cursor=null;lastTime=null;return undefined;}
   const time=sim.elapsed,before=cursor,previous=lastTime,w=sim.mutationReceipts(before??0);
   if(!valid(w?.latestId)||typeof w.gap!=='boolean'||!Array.isArray(w.receipts)){cursor=null;lastTime=null;return gap(0);}
   cursor=w.latestId;lastTime=Number.isFinite(time)?time:null;
   if(before===null||w.gap||cursor<before||!Number.isFinite(time)||time<0||previous===null||time<previous||
     w.receipts.length>32||w.receipts.length!==cursor-before||w.receipts.some((r,i)=>r?.id!==before+i+1))return gap(cursor);
   return w;
  }
 });
}
