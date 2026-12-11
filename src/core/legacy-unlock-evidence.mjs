// Read-only migration evidence. Trusted host reads the legacy journal under the
// existing exclusive profile lock; never pass its mutable in-memory statistics.
export const LEGACY_JOURNAL_KEY='mutation-mayhem:run-journal:v1';
const LIMIT=30,MAX_BYTES=64_000;
const recipes=['shock-bubbles','slobber-slapper','acid-pop','shocking-handshake'];
const outcomes=['victory','defeat','abandoned'];
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validEvidence=x=>obj(x)&&x.durable===true&&x.practice===false&&nat(x.victories)&&nat(x.bestKills)&&Array.isArray(x.discoveries)&&x.discoveries.every(id=>typeof id==='string');
const evidence=(victories,bestKills,discoveries)=>Object.freeze({durable:true,practice:false,victories,bestKills,discoveries:Object.freeze([...new Set(discoveries)].sort())});
const denied=status=>Object.freeze({status,evidence:null});
/** Parse actual durable v1 bytes, not an in-memory journal. No writes or grants. */
export function readLegacyJournalEvidence(raw){
 if(raw===null)return denied('missing');
 if(typeof raw!=='string'||raw.length>MAX_BYTES)return denied('invalid');
 let data;try{data=JSON.parse(raw);}catch{return denied('invalid');}
 if(!obj(data)||data.version!==1||!Array.isArray(data.entries)||data.entries.length>LIMIT)return denied('invalid');
 let victories=0,bestKills=0,bestTime=0;
 for(const row of data.entries){
  if(!obj(row)||!outcomes.includes(row.outcome)||!finite(row.elapsed)||!['kills','level','goldCollected','goldSpent'].every(k=>nat(row[k])))return denied('invalid');
  if(row.outcome==='victory')victories++;
  if(row.outcome!=='abandoned'){bestKills=Math.max(bestKills,row.kills);bestTime=Math.max(bestTime,row.elapsed);}
 }
 const discoveries=data.discoveries===undefined?[]:data.discoveries;
 if(!Array.isArray(discoveries)||!discoveries.every(id=>recipes.includes(id)))return denied('invalid');
 if(data.records!==undefined){
  const r=data.records;
  if(!obj(r)||!nat(r.totalRuns)||!nat(r.victories)||!nat(r.bestKills)||!finite(r.bestTime)||
     r.totalRuns<data.entries.length||r.victories<victories||r.victories>r.totalRuns||
     r.bestKills<bestKills||r.bestTime<bestTime||
     r.victories-victories>r.totalRuns-data.entries.length)return denied('invalid');
  // With complete retained history, lifetime values must agree with the rows.
  if(r.totalRuns===data.entries.length&&(r.victories!==victories||r.bestKills!==bestKills||r.bestTime!==bestTime))return denied('invalid');
  victories=r.victories;bestKills=r.bestKills;
 }
 if((data.records?.totalRuns??data.entries.length)===0&&discoveries.length)return denied('invalid');
 return Object.freeze({status:'ok',evidence:evidence(victories,bestKills,discoveries)});
}
/** Combine independently verified durable sources; histories may overlap.
 * null means unavailable/missing; malformed or practice evidence fails closed.
 * Caller must verify ownership and current raw snapshots before calling. */
export function mergeUnlockEvidence(legacy,archive){
 const sources=[legacy,archive].filter(x=>x!==null);
 if(!sources.length||sources.some(x=>!validEvidence(x)))return null;
 return evidence(Math.max(...sources.map(x=>x.victories)),Math.max(...sources.map(x=>x.bestKills)),sources.flatMap(x=>x.discoveries));
}
