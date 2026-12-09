// Separate optional local journal. Never reads/writes wallet data or awards currency.
export const JOURNAL_KEY='mutation-mayhem:run-journal:v1';
const LIMIT=30, outcomes=['victory','defeat','abandoned'],knownRecipes=['shock-bubbles','slobber-slapper','neural-venom','kinetic-slam','living-fortress'];
function clean(r){
 if(!r||!outcomes.includes(r.outcome)||!Number.isFinite(r.elapsed)||r.elapsed<0)return null;
 for(const key of ['kills','level','goldCollected','goldSpent'])if(!Number.isSafeInteger(r[key])||r[key]<0)return null;
 return {outcome:r.outcome,elapsed:Math.round(r.elapsed*10)/10,kills:r.kills,level:r.level,goldCollected:r.goldCollected,goldSpent:r.goldSpent};
}
function accumulate(stats,row){
 return {totalRuns:Math.min(Number.MAX_SAFE_INTEGER,stats.totalRuns+1),victories:Math.min(Number.MAX_SAFE_INTEGER,stats.victories+(row.outcome==='victory'?1:0)),bestKills:Math.max(stats.bestKills,row.outcome==='abandoned'?0:row.kills),bestTime:Math.max(stats.bestTime,row.outcome==='abandoned'?0:row.elapsed)};
}
const emptyRecords=()=>({totalRuns:0,victories:0,bestKills:0,bestTime:0});
function validRecords(r,minimum){
 return r&&['totalRuns','victories','bestKills'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=minimum[k])&&r.victories<=r.totalRuns&&Number.isFinite(r.bestTime)&&r.bestTime>=minimum.bestTime;
}
export function cosmeticUnlocks(records,discoveries,practice=false,bossOrgans=[]){
 return ['base',...(practice||discoveries.includes('shock-bubbles')?['conductive']:[]),...(practice||records.victories>0?['survivor']:[]),...(practice||records.bestKills>=100?['predator']:[]),...(practice||bossOrgans.includes('professor-core')?['professor']:[])];
}
export function createRunJournal({storage=null,owns=()=>false,practice=false}={}){
 let raw=null,rows=[],discovered=new Set(),bossOrgans=new Set(),records=emptyRecords(),status=practice?'practice':'session-only';const practiceRecords=new Map();const seen=new WeakSet();
 if(!practice&&storage&&owns()){
  try{
   raw=storage.getItem(JOURNAL_KEY);
   if(raw!==null){
    const data=JSON.parse(raw);
    if(data?.version!==1||!Array.isArray(data.entries)||data.entries.length>LIMIT||data.entries.some(r=>!clean(r)))throw Error('Invalid journal');
    if(data.discoveries!==undefined&&(!Array.isArray(data.discoveries)||data.discoveries.some(id=>!knownRecipes.includes(id))))throw Error('Invalid discoveries');
    if(data.bossOrgans!==undefined&&(!Array.isArray(data.bossOrgans)||data.bossOrgans.some(id=>id!=='professor-core')))throw Error('Invalid boss organs');
    bossOrgans=new Set(data.bossOrgans??[]);
    const loaded=data.entries.map(clean),minimum=loaded.reduce(accumulate,emptyRecords());
    if(data.records!==undefined&&!validRecords(data.records,minimum))throw Error('Invalid records');
    rows=loaded;discovered=new Set(data.discoveries??[]);records=data.records?{totalRuns:data.records.totalRuns,victories:data.records.victories,bestKills:data.records.bestKills,bestTime:data.records.bestTime}:minimum;
   }
   status='local';
  }catch{status='unavailable';}
 }
 return {
  get status(){return status;},
  entries(category){return rows.filter(r=>!practice||category===undefined||r.category===category).map(r=>({...r}));},
  best(category){return {...(practice&&category!==undefined?practiceRecords.get(category)??emptyRecords():records)};},
  cosmetics(){return cosmeticUnlocks(records,[...discovered],practice,[...bossOrgans]);},
  discoveries(){return [...discovered].sort();},
  bossOrgans(){return [...bossOrgans].sort();},
  record(receipt,fusions=[],category='practice'){
   const entry=clean(receipt);if(!entry||seen.has(receipt))return false;
   if(practice){entry.category=typeof category==='string'&&/^[a-z0-9+_-]{1,100}$/.test(category)?category:'practice';practiceRecords.set(entry.category,accumulate(practiceRecords.get(entry.category)??emptyRecords(),entry));}
   seen.add(receipt);const next=[entry,...rows].slice(0,LIMIT);
   for(const item of fusions)if(knownRecipes.includes(item?.recipe))discovered.add(item.recipe);
   if(receipt.bossCleared===true)bossOrgans.add('professor-core');
   records=accumulate(records,entry);
   if(status==='local'){
    try{
     if(!owns()||storage.getItem(JOURNAL_KEY)!==raw){status='conflict';}
     else{const encoded=JSON.stringify({version:1,entries:next,discoveries:[...discovered].sort(),bossOrgans:[...bossOrgans].sort(),records});storage.setItem(JOURNAL_KEY,encoded);raw=encoded;}
    }catch{status='unavailable';}
   }
   rows=next;return true;
  }
 };
}
