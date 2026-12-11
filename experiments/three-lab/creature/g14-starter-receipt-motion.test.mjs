import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleCarapaceLifecycle as life,sampleStarterReceiptMotion as step} from './animation/starter-receipt-motion.mjs';
import {sampleStarterMotion as sample} from './animation/starter-motion.mjs';
const attack={id:7,weapon:'reactiveCarapace',phase:'active',progress:0,releasedAt:1,heading:0};
const cue={id:2,attackId:7,rank:2,born:1,x:600,y:600,angle:Math.PI/2,incomingImpactId:10,incomingHpDamage:8,target:{id:4,x:600,y:615,hpDamage:43,impactId:11}};
const base={runId:'run-a',enabled:true,time:1,heading:0,progression:{reactiveCarapace:2,pistonFist:3,returningSpine:3,sporeMortar:3},attacks:[attack],receipts:[cue]};
const frame=(time,progress,patch={})=>({...base,time,attacks:[{...attack,phase:'follow-through',progress}],receipts:[],...patch});
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const eff=m=>m.arms.map(a=>a.offset.map(v=>v*a.weight));
test('run receipt retains a copied immutable cue through render-only frames; duplicate delivery cannot refresh',()=>{
 const input=structuredClone(base),first=step(null,input);assert.equal(first.motion.carapace.id,7);
 assert.notEqual(first.state.cue,input.receipts[0]);assert.ok(Object.isFrozen(first.state.cue.target));
 input.receipts[0].target.hpDamage=999;assert.equal(first.state.cue.target.hpDamage,43);
 const next=step(first.state,frame(1.1,.4));assert.equal(next.motion.carapace.id,7);assert.ok(next.motion.carapace.weight<1);
 const dup=step(next.state,frame(1.1,.4,{receipts:[{...cue,target:{...cue.target,hpDamage:999}}]}));
 assert.deepEqual(dup,next);assert.equal(dup.state.high,2);
 const end=step(dup.state,frame(1.28,1));assert.equal(end.motion.carapace,undefined);assert.equal(end.state.cue,null);
 const replay=step(end.state,frame(1.3,.5,{receipts:[cue]}));assert.equal(replay.motion.carapace,undefined);
});
test('muted, paused, unmatched and stale deliveries cannot arm a later pose',()=>{
 for(const patch of [{reduced:true},{quiet:true},{neutral:true},{enabled:false},{paused:true},{progression:{}},{attacks:[]}]){
  const x=step(null,{...base,...patch});assert.equal(x.motion.carapace,undefined);assert.equal(x.state.high,2);
  const y=step(x.state,{...base,receipts:[cue]});assert.equal(y.motion.carapace,undefined);
 }
 const x=step(null,base),pause=step(x.state,{...base,paused:true,receipts:[]});assert.deepEqual(pause.motion,x.motion);
 const mute=step(pause.state,frame(1.1,.4,{reduced:true}));assert.equal(mute.state.cue,null);
 assert.equal(step(mute.state,frame(1.1,.4,{receipts:[cue]})).motion.carapace,undefined);
 for(const receipts of [[{...cue,born:2}],[{...cue,incomingHpDamage:0}],Array.from({length:129},()=>cue)]){
  const z=life(null,{...base,receipts});assert.equal(z.cue,null);assert.equal(z.state.high,0);
 }
});
test('run token is explicit; rollback and terminal latch require a new run token',()=>{
 const x=step(null,base);
 for(const bad of [{time:.9},{terminal:true}]){
  const y=step(x.state,{...base,...bad,receipts:[]});assert.equal(y.motion.carapace,undefined);
  assert.equal(step(y.state,base).motion.carapace,undefined);
  const fresh=step(y.state,{...base,runId:'run-b',receipts:[]});assert.equal(fresh.motion.carapace,undefined);assert.equal(fresh.state.high,0);
  assert.equal(step(fresh.state,{...base,runId:'run-b'}).motion.carapace.id,7);
 }
 const invalid=life(x.state,{...base,runId:null});assert.equal(invalid.cue,null);assert.equal(invalid.state,x.state);
});
test('simultaneous recovery remains continuous and legacy pose parity is preserved without receipt',()=>{
 const extra=['pistonFist','returningSpine','sporeMortar'].map((weapon,i)=>({...attack,weapon,id:20+i,heading:(i-1)*Math.PI/2}));
 let state=null,last=null;
 for(let i=0;i<=240;i++){
  const u=i/240,time=1+.279*u;
  const attacks=[attack,...extra].map(a=>({...a,phase:'follow-through',progress:u}));
  const input={...base,time,attacks,receipts:i===0?[cue]:[]};
  const x=step(state,input);state=x.state;const next=eff(x.motion);
  if(last)for(let j=0;j<2;j++)assert.ok(gap(last[j],next[j])<.5);
  last=next;
  assert.deepEqual(step(null,{...input,receipts:[]}).motion,sample({...input,carapaceCue:null}));
 }
 assert.deepEqual(last,[[0,0,0],[0,0,0]]);
});
