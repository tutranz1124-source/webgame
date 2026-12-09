// Separate optional local journal. Never reads/writes wallet data or awards currency.
export const JOURNAL_KEY='mutation-mayhem:run-journal:v1';
const LIMIT=30, outcomes=['victory','defeat','abandoned'];
function clean(r){
 if(!r||!outcomes.includes(r.outcome)||!Number.isFinite(r.elapsed)||r.elapsed<0)return null;
 for(const key of ['kills','level','goldCollected','goldSpent'])if(!Number.isSafeInteger(r[key])||r[key]<0)return null;
 return {outcome:r.outcome,elapsed:Math.round(r.elapsed*10)/10,kills:r.kills,level:r.level,goldCollected:r.goldCollected,goldSpent:r.goldSpent};
}
export function createRunJournal({storage=null,owns=()=>false,practice=false}={}){
 let raw=null,rows=[],status=practice?'practice':'session-only';const seen=new WeakSet();
 if(!practice&&storage&&owns()){
  try{
   raw=storage.getItem(JOURNAL_KEY);
   if(raw!==null){
    const data=JSON.parse(raw);
    if(data?.version!==1||!Array.isArray(data.entries)||data.entries.length>LIMIT||data.entries.some(r=>!clean(r)))throw Error('Invalid journal');
    rows=data.entries.map(clean);
   }
   status='local';
  }catch{status='unavailable';}
 }
 return {
  get status(){return status;},
  entries(){return rows.map(r=>({...r}));},
  best(){const finished=rows.filter(r=>r.outcome!=='abandoned');return {victories:rows.filter(r=>r.outcome==='victory').length,bestKills:Math.max(0,...finished.map(r=>r.kills)),bestTime:Math.max(0,...finished.map(r=>r.elapsed))};},
  record(receipt){
   const entry=clean(receipt);if(!entry||seen.has(receipt))return false;
   seen.add(receipt);const next=[entry,...rows].slice(0,LIMIT);
   if(status==='local'){
    try{
     if(!owns()||storage.getItem(JOURNAL_KEY)!==raw){status='conflict';}
     else{const encoded=JSON.stringify({version:1,entries:next});storage.setItem(JOURNAL_KEY,encoded);raw=encoded;}
    }catch{status='unavailable';}
   }
   rows=next;return true;
  }
 };
}
