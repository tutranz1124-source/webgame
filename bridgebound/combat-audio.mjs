// Original procedural combat SFX. No music, external assets, network or core authority.
import {advanceBridgeboundSignatures} from './owner-pins/three-lab/creature/animation/bridgebound-signatures.mjs';
import {evolvedContactVariant} from './g20-combat-cues.mjs';
const MAX_VOICES=4;
const evolutionSounds={
 bladeEcho:'bladeEcho',clawInterrupt:'clawInterrupt',clawBleed:'clawBleed',
 counter:'counterStrike',gauntletFollowup:'followup',
 ultimate:'ultimateBurst',timedCounter:'timedCounter',bossBreak:'bossBreak',chainFinisher:'chainFinisher'
};
const presets=Object.freeze({
 punch:[.15,115,48,.30,.48],followup:[.19,145,41,.39,.50],bite:[.18,92,38,.55,.40],
 guard:[.16,430,100,.24,.36],ward:[.23,260,56,.44,.42],guardWard:[.25,340,48,.42,.44],
 infernoFist:[.32,170,36,.70,.44],seismicFist:[.36,85,26,.48,.50],defeat:[.32,100,31,.20,.42],
 bladeSlash:[.16,680,155,.68,.33],clawRake:[.12,410,92,.82,.36],clawFollowup:[.14,510,115,.86,.40],heavyThud:[.20,105,34,.36,.53],
 bladeEcho:[.12,825,255,.60,.37],clawInterrupt:[.16,230,54,.66,.47],clawBleed:[.14,470,135,.89,.34],counterStrike:[.22,190,30,.27,.51],
 ultimateBurst:[.34,140,28,.58,.50],timedCounter:[.20,920,310,.18,.44],bossBreak:[.30,640,95,.34,.48],
 chainFinisher:[.18,260,72,.36,.48],lootChime:[.28,880,1320,.08,.36],stageClear:[.32,520,780,.10,.38],
 feverFanfare:[.35,440,880,.12,.42],corpseBurst:[.22,155,34,.62,.46],bossSpawn:[.44,124,78,.24,.46],
 gearAwaken:[.34,660,1480,.06,.40],bossEnrage:[.36,98,162,.32,.45],bossCache:[.30,740,1480,.06,.38]
});
export function contactSound(e,{feelFirst=false}={}){
 if(e?.kind!=='contact'||!['hit','fatal'].includes(e.result)||!Number.isFinite(e.hpDamage)||e.hpDamage<=0)return null;
 if(feelFirst&&e.sourceId===0&&e.targetId>0){if(e.definitionId==='bladeCrossCut'&&e.windowId===0)return 'bladeSlash';if(e.definitionId==='clawRake'&&[0,1].includes(e.windowId))return e.windowId===1?'clawFollowup':'clawRake';if(e.definitionId==='gauntletStraight'&&e.windowId===0&&e.hpDamage>=28)return 'heavyThud';}
 if(e.sourceId===0&&e.targetId>0&&e.definitionId==='gauntletStraight')return e.windowId===1?'followup':e.windowId===0?'punch':null;
 if(e.targetId===0&&e.sourceId>0&&e.definitionId==='crawlerBite'){
   if(e.result==='fatal')return 'defeat';
   const g=e.guardMitigation>0,w=e.earthMitigation>0;
   return g&&w?'guardWard':w?'ward':g?'guard':'bite';
 }
 return null;
}
// Deterministic mono noise/oscillation envelopes, peak-bounded, attack/release ramp.
export function synthCombatSound(kind,sampleRate){
 const p=Object.hasOwn(presets,kind)?presets[kind]:null;
 if(!p||!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>192000)throw RangeError('Invalid audio preset');
 const [duration,start,end,noiseMix,level]=p,count=Math.ceil(duration*sampleRate);
 const metal=kind==='guard'||kind==='guardWard'||kind==='bladeSlash'||kind==='bladeEcho'||kind==='timedCounter'||kind==='bossBreak';
 const chime=kind==='lootChime'||kind==='stageClear'||kind==='feverFanfare'||kind==='gearAwaken'||kind==='bossCache';
 const horn=kind==='bossSpawn'||kind==='bossEnrage';
 const samples=new Float32Array(count);let phase=0,noiseState=0x6d2b79f5,low=0;
 for(let i=0;i<count;i++){
   const t=i/sampleRate,u=t/duration;
   const frequency=chime?(start+(end-start)*Math.min(1,u*1.4)):horn?(start+(end-start)*u*.55):(end+(start-end)*Math.exp(-7*u));
   phase+=2*Math.PI*frequency/sampleRate;
   noiseState^=noiseState<<13;noiseState^=noiseState>>>17;noiseState^=noiseState<<5;
   const noise=(noiseState>>>0)/2147483648-1;
   low+=.14*(noise-low);
   const tone=chime?(.62*Math.sin(phase)+.26*Math.sin(phase*1.5)+.12*Math.sin(phase*2)):horn?(.52*Math.sin(phase)+.32*Math.sin(phase*2)+.16*Math.sin(phase*3)):(.72*Math.sin(phase)+.28*Math.sin(phase*(metal?2.71:1.5)));
   const decay=chime?Math.exp(-3.2*u):horn?Math.exp(-2.1*u):Math.exp(-5*u);
   const envelope=Math.min(1,t/.004)*Math.min(1,(duration-t)/.018)*decay;
   samples[i]=Math.max(-.5,Math.min(.5,level*envelope*((1-noiseMix)*tone+noiseMix*(.55*low+.45*noise))));
 }
 // Canonical positive-zero endpoints avoid signed-zero ambiguity and a final sample discontinuity.
 samples[0]=0;samples[count-1]=0;
 return samples;
}
export function createCombatAudio({feelFirst=false,sampleBank=null,createContext=()=>new (globalThis.AudioContext??globalThis.webkitAudioContext)()}={}){
 let context=null,master=null,enabled=false,volume=.5,disposed=false,unavailable=false,runId=null,signature=null,cursor=0,played=0,dropped=0,muted=0,paused=false,wasFever=false;
 const buffers=new Map(),voices=new Set(),counts={};let bankLoad=null,unlockRequest=0;
 function stop(){for(const v of voices){v.onended=null;try{v.stop();}catch{}try{v.disconnect();}catch{}}voices.clear();}
 function setGain(){if(master&&context)master.gain.setValueAtTime(enabled&&!paused?volume*.35:0,context.currentTime);}
 function reset(id=null){stop();runId=id;signature=null;cursor=played=dropped=muted=0;wasFever=false;for(const k of Object.keys(counts))delete counts[k];}
 function failure(){enabled=false;unavailable=true;stop();try{setGain();}catch{}}
 function setVolume(v){if(!Number.isFinite(v))return;volume=Math.max(0,Math.min(1,v));if(volume===0)stop();try{setGain();}catch{failure();}}
 // Call only from explicit user gesture. No promise rejection escapes into gameplay.
 async function setEnabled(value){
   if(disposed)return false;
   const request=++unlockRequest;
   enabled=!!value;
   if(!enabled){stop();try{setGain();}catch{failure();}return false;}
   try{
     if(!context){
       const nextContext=createContext();
       try{
         const gain=nextContext.createGain();
         gain.connect(nextContext.destination);
         master=gain;
         context=nextContext;
       }catch(error){try{nextContext.close()?.catch(()=>{});}catch{}throw error;}
     }
     setGain();await context.resume();
     if(disposed||request!==unlockRequest||!enabled)return false;
     unavailable=context.state!=='running';
     if(unavailable){enabled=false;setGain();}
     else if(sampleBank&&!bankLoad){
       bankLoad=Promise.resolve().then(()=>{if(!disposed)return sampleBank.load(context);}).catch(()=>{});
     }
     return enabled;
   }catch{if(!disposed&&request===unlockRequest)failure();return false;}
 }
 function setRun(s){
   if(disposed)return;
   if((s?.runId??null)!==runId)reset(s?.runId??null);
   const next=!!s?.paused||!s;
   if(next!==paused){paused=next;if(paused)stop();try{setGain();}catch{failure();}}
 }
 function synthBuffer(kind){
   let buffer=buffers.get(kind);
   if(!buffer){
     const pcm=synthCombatSound(kind,context.sampleRate);
     buffer=context.createBuffer(1,pcm.length,context.sampleRate);
     buffer.getChannelData(0).set(pcm);
     buffers.set(kind,buffer);
   }
   return buffer;
 }
 function startVoice(buffer){
   const v=context.createBufferSource();
   try{
     v.buffer=buffer;v.connect(master);voices.add(v);
     v.onended=()=>{voices.delete(v);try{v.disconnect();}catch{}};
     v.start();
   }catch(error){v.onended=null;voices.delete(v);try{v.disconnect();}catch{}throw error;}
 }
 function play(kind){
   if(!enabled||paused||volume===0||context?.state!=='running'){muted++;return;}
   if(voices.size>=MAX_VOICES){dropped++;return;}
   let sampled=false;
   try{
     const sample=sampleBank?.get(kind);
     if(sample){startVoice(sample);sampled=true;}
   }catch{} // Optional sample failures fall through to the same cue's synth.
   try{
     if(!sampled)startVoice(synthBuffer(kind));
     played++;counts[kind]=(counts[kind]??0)+1;
   }catch{failure();}
 }
 function consume(s,events){
   if(disposed||!s||!Array.isArray(events))return;
   setRun(s);
   const n=advanceBridgeboundSignatures(signature,s,events);
   if(!n||n.gap){signature=n?.state??null;cursor=signature?.cursor??cursor;stop();return;}
   signature=n.state;
   if(events.length===0&&n.released.length===0){cursor=n.state.cursor;return;}
   const fresh=events.filter(e=>e.runId===runId&&e.tick===s.tick&&e.eventId>cursor);
   cursor=n.state.cursor;
   // A signature replaces its originating ordinary hit sound, not a second fake hit.
   const origins=new Set(n.released.map(r=>r.originEventId));
   const cues=[],windows=new Set();
   for(const e of fresh){
     if(origins.has(e.eventId))continue;
     const variant=evolvedContactVariant(s,e,fresh);
     const kind=evolutionSounds[variant]??contactSound(e,{feelFirst:typeof feelFirst==='function'?!!feelFirst():!!feelFirst});
     if(!kind)continue;
     if(variant||['bladeSlash','clawRake','clawFollowup'].includes(kind)){
       const key=e.attackId+':'+e.windowId;
       if(windows.has(key))continue;
       windows.add(key);
     }
     cues.push(kind);
   }
   for(const r of n.released)cues.push(r.signature);
   if(s.idle||s.bossMechanics){
     const feverNow=!!s.weaponChain?.fever;
     if(feverNow&&!wasFever)cues.push('feverFanfare');
     wasFever=feverNow;
     for(const e of fresh){
       if(e.kind==='bossPhase'&&e.phase===1)cues.push('bossSpawn');
       else if(e.kind==='bossPhase'&&e.phase>=2)cues.push('bossEnrage');
       else if(e.kind==='bossExposed')cues.push('bossBreak');
       else if(e.kind==='lootAwakened')cues.push('gearAwaken');
       else if(e.kind==='idleBossCache')cues.push('bossCache');
       else if(e.kind==='idleGilded'||((e.kind==='lootDropped'||e.kind==='lootCrafted')&&e.item?.rarity>=3))cues.push('lootChime');
       else if(e.kind==='idleStage')cues.push('stageClear');
       else if(e.kind==='contact'&&e.sourceId===0&&e.result==='fatal'&&(feverNow||e.chainBonus>0||e.g23Ultimate))cues.push('corpseBurst');
     }
   }
   // Priority for distinct signature/defense cues if a multi-step frame exhausts voices.
   cues.sort((a,b)=>(priority(b)-priority(a)));for(const k of cues)play(k);
 }
 function priority(k){
   if(['bossSpawn','bossEnrage','gearAwaken','feverFanfare','ultimateBurst','bossBreak','infernoFist','seismicFist','defeat'].includes(k))return 3;
   if(['bossCache','corpseBurst','timedCounter','lootChime','stageClear','chainFinisher','ward','guard','guardWard'].includes(k))return 2;
   return 1;
 }
 function dispose(){if(disposed)return;disposed=true;enabled=false;stop();buffers.clear();try{sampleBank?.dispose();}catch{}try{master?.disconnect();}catch{}try{context?.close()?.catch(()=>{});}catch{}}
 function diagnostics(){return {enabled,volume,unavailable,contextState:context?.state??'none',cursor,played,dropped,muted,active:voices.size,counts:{...counts}};}
 return {setEnabled,setVolume,setRun,consume,dispose,diagnostics};
}
