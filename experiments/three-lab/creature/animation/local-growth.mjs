// G13B3: independent localized rank acknowledgment, not an acquisition or cast event.
// C/D consume local cosmetics only; Chitin's world-space orbit must remain unchanged.
import {validDirectRank} from './direct-mutations.mjs';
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
export function sampleLocalGrowth(previous,{time,progression,enabled=false,reduced=false,quiet=false,reset=false}={}){
 const level=progression?.level;
 if(!enabled||!Number.isFinite(time)||time<0||!Number.isSafeInteger(level)||level<0)return {state:null,organs:EMPTY};
 const old=reset||!previous||time<previous.time||time-previous.time>.25||level<previous.level?null:previous;
 const channels={},organs={};
 for(const id of IDS){
  const current=rank(progression[id]),prior=old?.channels[id],spec=PROFILES[id];
  let born=null,start=0,startSurface=0;
  if(current&&prior&&current===prior.rank&&prior.born!==null&&time>=prior.born&&time-prior.born<spec.life){born=prior.born;start=prior.start;startSurface=prior.startSurface;}
  // A rank-only edit must update the baseline, not later replay as a paid/earned upgrade.
  if(current&&prior&&level>old.level&&current>prior.rank&&!reduced&&!quiet){
   start=weight(prior,time,spec);startSurface=weight(prior,time,spec,amplitude(prior.rank),'startSurface');born=time;
  }else if(current!==prior?.rank){born=null;start=0;startSurface=0;}
  if(reduced||quiet||!current){born=null;start=0;startSurface=0;}
  const row=Object.freeze({rank:current,born,start,startSurface});
  channels[id]=row;
  if(!current)continue;
  const w=weight(row,time,spec);
  // Rank tiers vary accent strength, not gameplay size or number of blades.
  const strength=weight(row,time,spec,amplitude(current),'startSurface');
  // Chitin is strictly surface-only. Horn scale is a volume-preserving local
  // suggestion, to be accepted by C's existing socket/clearance solver.
  const x=id==='bioelectricHorn'?1-.018*strength:1;
  const y=id==='bioelectricHorn'?1+.04*strength:1;
  organs[id]=Object.freeze({rank:current,weight:w,surface:strength,scale:Object.freeze([x,y,1/(x*y)])});
 }
 return {state:Object.freeze({time,level,channels:Object.freeze(channels)}),organs:Object.freeze(organs)};
}
