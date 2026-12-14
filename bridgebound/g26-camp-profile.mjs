// Local camp ledger. Offline rewards are materials, not simulated combat or boss wins.
import {CAMP_PERKS,CAMP_RANK_CAP,campPerkCost,normalizeCampLoadout} from './g16-pins/a/src/core/bridgebound-camp.ts';
export const CAMP_KEY='bridgebound.camp.v1';
const MAX_OFFLINE=8*3600000,MAX_MATERIALS=240;
const int=(v,max)=>Number.isSafeInteger(v)&&v>=0?Math.min(max,v):0;
const empty=()=>({version:1,bestStage:0,embers:0,ascensions:0,materials:0,attackRank:0,hpRank:0,goldRank:0,lastSeen:0,receipts:[]});
function normalize(v){
 const p=empty();if(v?.version!==1)return p;
 for(const [key,max] of Object.entries({bestStage:200,embers:100000,ascensions:100000,materials:MAX_MATERIALS,attackRank:CAMP_RANK_CAP,hpRank:CAMP_RANK_CAP,goldRank:CAMP_RANK_CAP,lastSeen:Number.MAX_SAFE_INTEGER}))p[key]=int(v[key],max);
 p.receipts=Array.isArray(v.receipts)?[...new Set(v.receipts.filter(x=>typeof x==='string'&&x.length>0&&x.length<=128))].slice(-128):[];
 return p;
}
export function offlineMaterials(p,now){
 if(!p.bestStage||!p.lastSeen||now<p.lastSeen)return 0;
 // 1–6 materials per 10 min, based on cleared stage. 8h cap and 240 bank cap.
 return Math.min(MAX_MATERIALS-p.materials,Math.floor(Math.min(MAX_OFFLINE,now-p.lastSeen)/600000)*Math.min(6,1+Math.floor(p.bestStage/10)));
}
export function createCampProfile(storage,clock=Date.now){
 let state=empty(),persistent=!!storage,error=null,lastOffline=0;
 function refresh(){if(!persistent)return;try{
  const raw=storage.getItem(CAMP_KEY),v=raw?JSON.parse(raw):null;
  if(raw&&v?.version!==1)throw Error('Unsupported camp version');
  state=raw?normalize(v):empty();
 }catch{persistent=false;error='Camp save unreadable; session-only, original retained.';}}
 function save(p){state=normalize(p);if(persistent)try{storage.setItem(CAMP_KEY,JSON.stringify(state));}catch{persistent=false;error='Camp save unavailable; session-only.';}}
 function now(){return int(Math.floor(clock()),Number.MAX_SAFE_INTEGER);}
 refresh();
 function arrive(){refresh();const t=now();lastOffline=offlineMaterials(state,t);save({...state,materials:state.materials+lastOffline,lastSeen:Math.max(state.lastSeen,t)});return lastOffline;}
 function read(){return {...normalize(state),persistent,error,lastOffline};}
 function checkpoint(s){if(!s?.idle?.loot)return;refresh();save({...state,bestStage:Math.max(state.bestStage,int(s.idle.cleared,200)),lastSeen:Math.max(state.lastSeen,now())});}
 function begin(){
  refresh();const loadout=normalizeCampLoadout(state);
  save({...state,materials:0,lastSeen:Math.max(state.lastSeen,now())});return loadout;
 }
 function ascend(s){
  if(!s?.idle?.loot||typeof s.runId!=='string'||!s.runId||s.runId.length>128||s.idle.cleared<10)return {accepted:false,reward:0};
  refresh();if(state.receipts.includes(s.runId))return {accepted:false,reward:0};
  const stage=int(s.idle.cleared,200),reward=Math.floor(stage/5)+5*Math.floor(stage/50);
  save({...state,bestStage:Math.max(state.bestStage,stage),embers:state.embers+reward,ascensions:state.ascensions+1,lastSeen:Math.max(state.lastSeen,now()),receipts:[...state.receipts,s.runId]});
  return {accepted:true,reward};
 }
 function hasAscended(id){refresh();return state.receipts.includes(id);}
 function purchase(id){refresh();if(!Object.hasOwn(CAMP_PERKS,id)||state[id]>=CAMP_RANK_CAP)return false;
  const cost=campPerkCost(state[id]);if(state.embers<cost)return false;
  save({...state,[id]:state[id]+1,embers:state.embers-cost});return true;
 }
 return {arrive,read,checkpoint,begin,ascend,purchase,hasAscended};
}
