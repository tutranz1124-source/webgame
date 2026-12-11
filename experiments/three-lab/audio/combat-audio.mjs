// Opt-in, synthesized cues; no assets or background audio service.
export function createCombatAudio({enabled, AudioContext}){
 let context=null, disposed=false,last=-Infinity;
 async function unlock(){if(disposed||!enabled()||!AudioContext)return;try{context??=new AudioContext();await context.resume();}catch{}}
 function cue(kind){
  if(disposed||!enabled()||!context||context.state!=='running')return;
  const now=context.currentTime;if(now-last<.055)return;last=now;
  const notes={hit:[105,.07,'triangle'],kill:[180,.10,'triangle'],gold:[620,.10,'sine'],victory:[520,.28,'sine'],defeat:[85,.30,'sine'],upgrade:[420,.13,'sine'],spit:[260,.07,'triangle'],slap:[90,.10,'triangle'],bubble:[370,.12,'sine'],electric:[720,.09,'square'],charge:[125,.13,'triangle'],blast:[72,.18,'triangle'],hostile:[200,.08,'triangle'],hurt:[65,.13,'triangle']};
  const [hz,duration,type]=notes[kind]??notes.hit;
  const oscillator=context.createOscillator(),gain=context.createGain();
  oscillator.type=type;oscillator.frequency.setValueAtTime(hz,now);oscillator.frequency.exponentialRampToValueAtTime(hz*(kind==='gold'||kind==='victory'?1.4:.6),now+duration);
  gain.gain.setValueAtTime(.045,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);
  oscillator.connect(gain).connect(context.destination);oscillator.start(now);oscillator.stop(now+duration);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
 }
 return {unlock,cue,suspend(){if(context?.state==='running')void context.suspend().catch(()=>{});},dispose(){disposed=true;if(context)void context.close().catch(()=>{});context=null;}};
}
