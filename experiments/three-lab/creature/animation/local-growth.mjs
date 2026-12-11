// G13B3: independent localized rank acknowledgment, not an acquisition or cast event.
// C/D consume local cosmetics only; Chitin's world-space orbit must remain unchanged.
import {validDirectRank} from './direct-mutations.mjs';
import {sampleRankReveal} from './rank-reveal.mjs';
const IDS=Object.freeze(['chitinBlades','bioelectricHorn']);
const PROFILES=Object.freeze({
 chitinBlades:Object.freeze({rise:.075,life:.30}),
 bioelectricHorn:Object.freeze({rise:.10,life:.36})
});
const EMPTY=Object.freeze({});
const rank=v=>validDirectRank(v)?v:0;
const smooth=u=>{const v=Math.max(0,Math.min(1,u));return v*v*(3-2*v);};
const amplitude=r=>r>=5?1:r>=3?.85:.65;
const weight=(row,time,profile,peak=1,key='start')=>{
 if(!row||row.born===null)return 0;
 const age=time-row.born;
 if(age<0||age>=profile.life)return 0;
 return age<profile.rise?row[key]+(peak-row[key])*smooth(age/profile.rise):peak*(1-smooth((age-profile.rise)/(profile.life-profile.rise)));
};
// Undefined alone means legacy API unavailable; a gap or malformed window never
// falls back to rank inference. The host resets the reader on every new run.
function receiptBatch(old,window,time){
 const latest=window?.latestId,cursor=Number.isSafeInteger(latest)&&latest>=0?latest:null;
 if(!old||cursor===null||window.gap!==false||!Array.isArray(window.receipts)||window.receipts.length>32||
    !Number.isSafeInteger(old.cursor)||latest<old.cursor)return {cursor,events:null};
 const events=window.receipts.filter(r=>r?.id>old.cursor);
 if(events.length!==latest-old.cursor)return {cursor,events:null};
 let lastAt=-1;
 for(let i=0;i<events.length;i++){
  const r=events[i];
  if(r.id!==old.cursor+i+1||!Number.isFinite(r.at)||r.at<lastAt||r.at<0||r.at>time||
     !Array.isArray(r.changes)||r.changes.length>64)return {cursor,events:null};
  const seen=new Set();
  for(const c of r.changes){
   if(!c||typeof c.id!=='string'||seen.has(c.id)||!Number.isSafeInteger(c.from)||!Number.isSafeInteger(c.to)||
      c.from<0||c.to<0)return {cursor,events:null};
   seen.add(c.id);
  }
  lastAt=r.at;
 }
 return {cursor,events};
}
export function sampleLocalGrowth(previous,{time,progression,enabled=false,reduced=false,quiet=false,reset=false,mutationReceipts,anatomicalTransition=false}={}){
 const level=progression?.level;
 if(!enabled||!Number.isFinite(time)||time<0||!Number.isSafeInteger(level)||level<0)return {state:null,organs:EMPTY};
 const authoritative=mutationReceipts!==undefined;
 const old=reset||!previous||time<previous.time||time-previous.time>.25||level<previous.level||
  !!previous.authoritative!==authoritative?null:previous;
 const batch=authoritative?receiptBatch(old,mutationReceipts,time):null;
 const revealEnabled=authoritative&&anatomicalTransition===true;
 const channels={},organs={};
 for(const id of IDS){
  const current=rank(progression[id]),prior=old?.channels[id],spec=PROFILES[id];
  let born=null,start=0,startSurface=0;
  if(authoritative){
   // Process each accepted transaction at its actual time, not frame arrival.
   let row=prior;
   if(batch.events&&!reduced&&!quiet&&row){
    for(const receipt of batch.events){
     const change=receipt.changes.find(c=>c.id===id);
     if(!change)continue;
     const to=rank(change.to);
     if(!to||change.from!==row.rank||change.to<=change.from||
        (row.born!==null&&receipt.at<row.born)){
      row={rank:to,born:null,start:0,startSurface:0};continue;
     }
     row={rank:to,born:receipt.at,start:weight(row,receipt.at,spec),
      startSurface:weight(row,receipt.at,spec,amplitude(row.rank),'startSurface')};
    }
    if(current&&row.rank===current&&row.born!==null&&time>=row.born&&time-row.born<spec.life){
     born=row.born;start=row.start;startSurface=row.startSurface;
    }
   }
  }else{
   if(current&&prior&&current===prior.rank&&prior.born!==null&&time>=prior.born&&time-prior.born<spec.life){born=prior.born;start=prior.start;startSurface=prior.startSurface;}
   // A rank-only edit must update the baseline, not later replay as a paid/earned upgrade.
   if(current&&prior&&level>old.level&&current>prior.rank&&!reduced&&!quiet){
    start=weight(prior,time,spec);startSurface=weight(prior,time,spec,amplitude(prior.rank),'startSurface');born=time;
   }else if(current!==prior?.rank){born=null;start=0;startSurface=0;}
  }
  if(reduced||quiet||!current){born=null;start=0;startSurface=0;}
  const reveal=revealEnabled?sampleRankReveal(prior?.revealTrack,{id,time,current,priorRank:prior?.rank,
   events:batch.events,neutral:reduced||quiet}):null;
  const row=Object.freeze({rank:current,born,start,startSurface,...(reveal?{revealTrack:reveal.track}:{})});
  channels[id]=row;
  if(!current)continue;
  const w=weight(row,time,spec);
  // Rank tiers vary accent strength, not gameplay size or number of blades.
  const strength=weight(row,time,spec,amplitude(current),'startSurface');
  // Chitin is strictly surface-only. Horn scale is a volume-preserving local
  // suggestion, to be accepted by C's existing socket/clearance solver.
  const x=id==='bioelectricHorn'?1-.018*strength:1;
  const y=id==='bioelectricHorn'?1+.04*strength:1;
  organs[id]=Object.freeze({rank:current,weight:w,surface:strength,scale:Object.freeze([x,y,1/(x*y)]),...(reveal?{reveal:reveal.reveal}:{})});
 }
 return {state:Object.freeze({time,level,channels:Object.freeze(channels),...(authoritative?{authoritative:true,cursor:batch.cursor}:{})}),organs:Object.freeze(organs)};
}
