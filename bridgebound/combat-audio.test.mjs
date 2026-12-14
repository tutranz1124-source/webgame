import test from 'node:test';import assert from 'node:assert/strict';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {createCombatAudio,contactSound,synthCombatSound} from './combat-audio.mjs';
function fakeContext(){
 const live=new Set();let max=0,gain=0,closed=false;
 const ctx={sampleRate:48000,currentTime:0,state:'suspended',destination:{},
  createGain:()=>({gain:{setValueAtTime(v){gain=v;}},connect(){},disconnect(){}}),
  createBuffer:(channels,n)=>{const samples=new Float32Array(n);return {getChannelData:()=>samples};},
  createBufferSource(){return {connect(){},disconnect(){},start(){live.add(this);max=Math.max(max,live.size);},stop(){live.delete(this);this.onended?.();}};},
  async resume(){ctx.state='running';},async close(){closed=true;ctx.state='closed';},
  finish(){for(const s of [...live])s.stop();},stats:()=>({live:live.size,max,gain,closed})
 };return ctx;
}
test('original synthesized samples are deterministic, finite, short and peak bounded',()=>{
 const kinds=['punch','followup','bite','guard','ward','guardWard','infernoFist','seismicFist','defeat'];
 const rows=kinds.map(k=>synthCombatSound(k,48000));
 for(const [i,row] of rows.entries()){
  assert.ok(row.length<=18000&&row.length>0);assert.equal(row[0],0);assert.equal(row.at(-1),0);
  assert.ok(row.every(x=>Number.isFinite(x)&&Math.abs(x)<=.5));assert.ok(row.some(x=>Math.abs(x)>.01));
  assert.deepEqual(row,synthCombatSound(kinds[i],48000));
 }
 assert.equal(new Set(rows.map(r=>Array.from(r.slice(0,256)).join(','))).size,9);
 assert.throws(()=>synthCombatSound('unknown',48000),RangeError);
 assert.throws(()=>synthCombatSound('constructor',48000),RangeError);
 assert.throws(()=>synthCombatSound('punch',48000.5),RangeError);
 assert.throws(()=>synthCombatSound('punch',Infinity),RangeError);
});
for(const element of ['fire','earth'])test('actual earned '+element+' audio routing, control parity, mute and lifecycle',async()=>{
 const ctx=fakeContext(),audio=createCombatAudio({createContext:()=>ctx});
 const seed=element==='fire'?0:1,run=new BridgeboundRun('audio-'+element,seed),control=new BridgeboundRun('audio-'+element,seed);
 const expected={};let rawContacts=0,releaseCount=0;
 try{
  audio.setRun(run.snapshot());assert.equal(audio.diagnostics().contextState,'none');
  assert.equal(await audio.setEnabled(true),true);audio.setVolume(.8);assert.equal(ctx.stats().gain,.8*.35);
  for(let i=0;i<18000;i++){
   const before=run.snapshot(),skill=before.skills.find(k=>k.available);
   const input={purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const releases=events.filter(e=>e.kind==='signatureReleased'),origins=new Set(releases.map(e=>e.originEventId));
   for(const e of events){const k=contactSound(e);if(k){rawContacts++;if(!origins.has(e.eventId))expected[k]=(expected[k]??0)+1;}}
   for(const e of releases){releaseCount++;expected[e.signature]=(expected[e.signature]??0)+1;}
   audio.consume(s,events);const d=audio.diagnostics();audio.consume(s,events);assert.deepEqual(audio.diagnostics(),d);
   assert.ok(d.active<=4);ctx.finish();if(s.status==='defeat')break;
  }
  const d=audio.diagnostics();assert.deepEqual(d.counts,expected);assert.ok(rawContacts>0&&releaseCount>0&&d.counts.followup>0);assert.equal(d.dropped,0);
  assert.equal(d.counts[element==='fire'?'infernoFist':'seismicFist'],releaseCount);
  if(element==='earth')assert.ok((d.counts.ward??0)+(d.counts.guardWard??0)>0);
  console.log('G15_D16_AUDIO',JSON.stringify({element,rawContacts,releaseCount,...d,maxVoices:ctx.stats().max}));
  audio.setVolume(0);assert.equal(ctx.stats().gain,0);assert.equal(await audio.setEnabled(false),false);
  const fresh=new BridgeboundRun('fresh',0);audio.setRun(fresh.snapshot());assert.equal(audio.diagnostics().played,0);
  for(let i=0;i<1000;i++){const e=fresh.step();audio.consume(fresh.snapshot(),e);}
  assert.equal(audio.diagnostics().played,0);assert.ok(audio.diagnostics().muted>0);
 }finally{audio.dispose();}
 assert.equal(ctx.stats().live,0);assert.equal(ctx.stats().closed,true);
});
test('voice cap, pause/reset and unavailable backend fail safely',async()=>{
 const ctx=fakeContext(),audio=createCombatAudio({createContext:()=>ctx});
 const run=new BridgeboundRun('voice-cap',0);
 audio.setRun(run.snapshot());await audio.setEnabled(true);
 for(let i=0;i<1500;i++){const events=run.step();audio.consume(run.snapshot(),events);}
 assert.equal(ctx.stats().max,4);assert.ok(audio.diagnostics().dropped>0);
 run.setPaused(true);audio.setRun(run.snapshot());assert.equal(ctx.stats().live,0);assert.equal(ctx.stats().gain,0);
 run.setPaused(false);audio.setRun(run.snapshot());assert.ok(ctx.stats().gain>0);
 audio.dispose();
 const bad=createCombatAudio({createContext:()=>{throw Error('No audio');}});
 assert.equal(await bad.setEnabled(true),false);assert.equal(bad.diagnostics().unavailable,true);bad.dispose();
});

test('stale failed unlock cannot mute a newer successful user gesture',async()=>{
 const ctx=fakeContext(),pending=[];ctx.resume=()=>new Promise((resolve,reject)=>pending.push({resolve,reject}));
 const audio=createCombatAudio({createContext:()=>ctx});
 try{
  const first=audio.setEnabled(true);assert.equal(pending.length,1);
  assert.equal(await audio.setEnabled(false),false);
  const second=audio.setEnabled(true);assert.equal(pending.length,2);
  ctx.state='running';pending[1].resolve();assert.equal(await second,true);
  pending[0].reject(Error('stale unlock'));assert.equal(await first,false);
  assert.equal(audio.diagnostics().enabled,true);assert.equal(audio.diagnostics().unavailable,false);
 }finally{audio.dispose();}
});
test('optional sample lookup and start errors fall back to one synth per actual cue',async()=>{
 const ctx=fakeContext(),badSample={},original=ctx.createBufferSource.bind(ctx);
 let lookups=0,failedStarts=0,loads=0,disposed=0;
 ctx.createBufferSource=()=>{const source=original(),start=source.start;source.start=function(){if(this.buffer===badSample){failedStarts++;throw Error('bad optional sample');}return start.call(this);};return source;};
 const bank={load(){loads++;},get(){lookups++;if(lookups===1)throw Error('bad optional lookup');return badSample;},dispose(){disposed++;}};
 const audio=createCombatAudio({createContext:()=>ctx,sampleBank:bank}),run=new BridgeboundRun('sample-fallback',0);
 try{
  audio.setRun(run.snapshot());assert.equal(await audio.setEnabled(true),true);
  for(let i=0;i<1800&&lookups<3;i++){const events=run.step();audio.consume(run.snapshot(),events);ctx.finish();}
  assert.ok(lookups>=3);assert.equal(failedStarts,lookups-1);assert.equal(audio.diagnostics().played,lookups);assert.equal(audio.diagnostics().unavailable,false);assert.equal(audio.diagnostics().enabled,true);assert.equal(ctx.stats().live,0);
  await Promise.resolve();assert.equal(loads,1);
 }finally{audio.dispose();}
 assert.equal(disposed,1);
});
