// Local-only expedition profile. Not an account, cloud save, or trusted economy.
import {G21_CHARMS,G21_CONTRACTS} from './g16-pins/a/src/core/bridgebound-g21-meta.ts';
import {G21_EVOLUTIONS} from './g16-pins/a/src/core/bridgebound-g21.ts';
export const PROFILE_KEY='bridgebound.g21.profile.v1';
const cap=1000000,ledgerCap=128;
const weapons=['warGauntlets','dualBlades','claws'];
const integer=(n,max=cap)=>Number.isSafeInteger(n)&&n>=0&&n<=max?n:0;
const ids=(a,allowed)=>Array.isArray(a)?[...new Set(a.filter(x=>typeof x==='string'&&allowed.includes(x)))]:[];
export function emptyProfile(){return {version:1,shards:0,runs:0,wins:0,kills:0,bestTicks:0,bestXp:0,unlocked:['none'],charm:'none',contract:'standard',evolutions:[],bestiary:[],records:[]};}
export function normalizeProfile(v){
 const p=emptyProfile();if(v?.version!==1)return p;
 for(const key of ['shards','runs','wins','kills','bestTicks','bestXp'])p[key]=integer(v[key],key==='bestTicks'?10000000:cap);
 p.wins=Math.min(p.wins,p.runs);
 p.unlocked=['none',...ids(v.unlocked,Object.keys(G21_CHARMS).filter(x=>x!=='none'))];
 p.charm=p.unlocked.includes(v.charm)?v.charm:'none';
 p.contract=Object.hasOwn(G21_CONTRACTS,v.contract)?v.contract:'standard';
 p.evolutions=ids(v.evolutions,Object.keys(G21_EVOLUTIONS));
 p.bestiary=ids(v.bestiary,['abyssCrawler','stoneback','stalker','ironbound','hexcaster','guardian']);
 p.records=Array.isArray(v.records)?v.records.filter(x=>x&&typeof x.id==='string'&&x.id.length<=128&&x.id.length>0&&weapons.includes(x.weapon)&&['victory','defeat'].includes(x.status)).slice(-ledgerCap).map(x=>({id:x.id,weapon:x.weapon,status:x.status,tick:integer(x.tick,10000000),kills:integer(x.kills),xp:integer(x.xp),reward:integer(x.reward,10000)})):[];
 return p;
}
export function runReward(s){
 if(!s?.contentProgression||!['victory','defeat'].includes(s.status)||!weapons.includes(s.weaponId)||typeof s.runId!=='string'||!s.runId||s.runId.length>128)return 0;
 const c=s.contentProgression,base=Math.floor(integer(s.kills)/5)+Math.floor(integer(s.tick,10000000)/3600)+2*integer(c.objectivesCompleted,100)+(s.status==='victory'?20:0);
 const contract=Object.hasOwn(G21_CONTRACTS,c.loadout?.contract)?c.loadout.contract:'standard';
 return Math.min(10000,Math.floor(base*G21_CONTRACTS[contract].rewardPercent/100));
}
export function createG21Profile(storage){
 let state=emptyProfile(),persistent=!!storage,error=null;
 function refresh(){
  if(!persistent)return;
  try{const raw=storage.getItem(PROFILE_KEY);const parsed=raw?JSON.parse(raw):null;if(raw&&parsed?.version!==1)throw Error('Unsupported profile version');state=raw?normalizeProfile(parsed):emptyProfile();}
  catch{persistent=false;error='Save unavailable or invalid; session-only profile. Existing storage was not overwritten.';}
 }
 function save(next){
  state=normalizeProfile(next);
  if(persistent){try{storage.setItem(PROFILE_KEY,JSON.stringify(state));}catch{persistent=false;error='Could not save; progress is session-only.';}}
 }
 refresh();
 function read(){return {...normalizeProfile(state),persistent,error};}
 function claim(s,seen=[]){
  if(!s?.contentProgression||!['victory','defeat'].includes(s.status)||!weapons.includes(s.weaponId)||typeof s.runId!=='string'||!s.runId||s.runId.length>128)return {accepted:false,reward:0};
  refresh();
  const prior=state.records.find(x=>x.id===s.runId);if(prior)return {accepted:false,reward:prior.reward};
  const reward=runReward(s),c=s.contentProgression;
  const record={id:s.runId,weapon:s.weaponId,status:s.status,tick:integer(s.tick,10000000),kills:integer(s.kills),xp:integer(s.xp),reward};
  const n=normalizeProfile(state);
  n.shards=Math.min(cap,n.shards+reward);n.runs=Math.min(cap,n.runs+1);n.wins=Math.min(n.runs,n.wins+Number(s.status==='victory'));n.kills=Math.min(cap,n.kills+record.kills);
  n.bestTicks=Math.max(n.bestTicks,record.tick);n.bestXp=Math.max(n.bestXp,record.xp);
  if(Object.hasOwn(G21_EVOLUTIONS,c.evolution?.id))n.evolutions.push(c.evolution.id);
  n.bestiary.push(...ids(seen,['abyssCrawler','stoneback','stalker','ironbound','hexcaster','guardian']));
  n.records.push(record);save(n);return {accepted:true,reward};
 }
 function unlock(id){
  refresh();if(!Object.hasOwn(G21_CHARMS,id)||state.unlocked.includes(id)||state.shards<G21_CHARMS[id].cost)return false;
  const n=normalizeProfile(state);n.shards-=G21_CHARMS[id].cost;n.unlocked.push(id);save(n);return true;
 }
 function equip(charm,contract){
  refresh();if(!state.unlocked.includes(charm)||!Object.hasOwn(G21_CONTRACTS,contract))return false;
  save({...state,charm,contract});return true;
 }
 return {read,refresh,claim,unlock,equip};
}
