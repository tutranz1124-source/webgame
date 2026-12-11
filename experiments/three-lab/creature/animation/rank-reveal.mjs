// G13B7: decorative rank reveal, not fractional authoritative ranks.
// C may blend local material/detail channels, never blade count/orbit,
// cast geometry, collision, socket topology or the actual progression.
const freeze=Object.freeze;
const rank=v=>Number.isInteger(v)&&v>=0&&v<=5?v:0;
const target=r=>freeze(Array.from({length:5},(_,i)=>i<r?1:0));
const smooth=u=>{const v=Math.max(0,Math.min(1,u));return v*v*(3-2*v);};
const duration=.42;
function sample(track,time){
 const to=target(track.rank);
 if(track.born===null||time-track.born>=duration)return to;
 const k=smooth((time-track.born)/duration);
 return freeze(to.map((v,i)=>track.from[i]+(v-track.from[i])*k));
}
const snap=r=>freeze({rank:r,born:null,from:target(r)});
// The caller owns the validated contiguous receipt batch and run cursor.
// Null events indicate missing/gapped history: snap to accepted current rank.
export function sampleRankReveal(previous,{id,time,current,priorRank,events,neutral=false}){
 current=rank(current);
 let track=previous;
 if(neutral||!current||!track||track.rank!==priorRank||!Array.isArray(events))track=snap(current);
 else{
  for(const receipt of events){
   const c=receipt.changes.find(c=>c.id===id);
   if(!c)continue;
   const to=rank(c.to);
   if(c.from!==track.rank||!to||to<=c.from||(track.born!==null&&receipt.at<track.born)){
    track=snap(to);continue;
   }
   track=freeze({rank:to,born:receipt.at,from:sample(track,receipt.at)});
  }
  if(track.rank!==current)track=snap(current);
 }
 if(track.born!==null&&time-track.born>=duration)track=snap(current);
 const weights=sample(track,time);
 return {track,reveal:freeze({rank:current,weights,active:track.born!==null})};
}
