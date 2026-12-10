import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleOrganMotion as sample} from './animation/organ-motion.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const ids=['acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn'];
const progression=Object.fromEntries(ids.map(w=>[w,3]));
const cues=Object.fromEntries(ids.map(w=>[w+'Release',.5]));
const frame=(time,extra={})=>({time,progression,cues,...extra});
const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e);
test('organ motion channels have distinct spring responses and bounded volume-preserving scales',()=>{
 const a=sample(null,frame(1)),b=sample(a.state,frame(1.05));
 assert.equal(new Set(ids.map(w=>b.organs[w].strain)).size,4);
 assert.ok(b.organs.bioelectricHorn.strain>b.organs.toxicGlands.strain);
 for(const w of ids){
  assert.equal(a.organs[w].strain,0);assert.ok(b.organs[w].strain>0&&b.organs[w].strain<1);
  near(b.organs[w].scale.reduce((a,b)=>a*b,1),1);
  assert.ok(Object.isFrozen(b.organs[w].scale)&&Object.isFrozen(b.state.channels[w]));
 }
});
test('per-organ spring uses only its own accepted release channel; rank and Chitin contact never imply cast',()=>{
 for(const w of ids){
  const a=sample(null,frame(1,{cues:{}})),b=sample(a.state,frame(1.05,{cues:{[w+'Release']:.5}}));
  for(const other of ids)assert.equal(b.organs[other].strain>0,w===other);
 }
 const a=sample(null,frame(1,{progression:{chitinBlades:5},cues:{chitinBladesRelease:1}}));
 assert.equal(a.state,null);assert.deepEqual(a.organs,{});
 const b=sample(null,frame(1,{progression:{acidTrail:0,toxicGlands:1.5,parasiteSeeds:6,bioelectricHorn:NaN}}));
 assert.equal(b.state,null);
});
test('constant pressure is step-subdivision invariant and release recovery settles without repeated casts',()=>{
 const a=sample(null,frame(1));
 const b=sample(a.state,frame(1.1));
 let s=a.state;for(let i=1;i<=10;i++)s=sample(s,frame(1+i*.01)).state;
 for(const w of ids){near(s.channels[w].value,b.state.channels[w].value);near(s.channels[w].velocity,b.state.channels[w].velocity);}
 for(let i=11;i<=200;i++)s=sample(s,frame(1+i*.01,{cues:{}})).state;
 for(const w of ids){assert.equal(s.channels[w].value,0);assert.equal(s.channels[w].velocity,0);}
});
test('pause and repeated time freeze organ strain, resume has no catchup and rank change affects only its own channel',()=>{
 const a=sample(null,frame(1)),b=sample(a.state,frame(1.05));
 const repeated=sample(b.state,frame(1.05,{cues:{}}));
 assert.deepEqual(repeated.organs,b.organs);
 const paused=sample(b.state,frame(1.10,{paused:true,cues:{}}));
 assert.deepEqual(paused.organs,b.organs);
 const resumed=sample(paused.state,frame(1.15,{cues:{}}));
 assert.deepEqual(resumed.organs,b.organs);
 const changed=sample(resumed.state,frame(1.15,{progression:{...progression,acidTrail:4,parasiteSeeds:0}}));
 assert.equal(changed.organs.acidTrail.strain,0);assert.equal(changed.organs.parasiteSeeds,undefined);
 assert.deepEqual(changed.organs.toxicGlands,b.organs.toxicGlands);
 assert.deepEqual(changed.organs.bioelectricHorn,b.organs.bioelectricHorn);
});
test('reset, rewind, long gaps, reduced and terminal clear strain; invalid cues remain neutral',()=>{
 const a=sample(null,frame(1)),b=sample(a.state,frame(1.05));
 for(const extra of [{reset:true},{time:.5},{time:2},{neutral:true},{time:NaN}]){
  const q=sample(b.state,frame(1.06,extra));
  for(const w of ids){assert.equal(q.organs[w].strain,0);assert.deepEqual(q.organs[w].scale,[1,1,1]);}
 }
 const q=sample(a.state,frame(1.05,{cues:{acidTrailRelease:NaN,toxicGlandsRelease:Infinity,parasiteSeedsRelease:-1,bioelectricHornRelease:2}}));
 for(const w of ids)assert.equal(q.organs[w].strain,0);
});
test('mixed spring channels remain finite and bounded across 240 moving-time samples',()=>{
 let state=null;
 for(let i=0;i<240;i++){
  const q=sample(state,frame(1+i/60,{cues:Object.fromEntries(ids.map((w,j)=>[w+'Release',.5+.5*Math.sin(i*.15+j)]))}));
  for(const w of ids){const m=q.organs[w];assert.ok(m.strain>=0&&m.strain<=1&&m.scale.every(x=>x>=.92&&x<=1.09));near(m.scale.reduce((a,b)=>a*b,1),1);}
  state=q.state;
 }
});
test('actual player composition exposes separate organ strain without changing primary pose or attack cues',()=>{
 const input={time:2,progression:{acidTrail:1,toxicGlands:1},heading:0,dt:1/60,animation:{attacks:[]}};
 const a=samplePlayerPresentation(null,input);
 const frame={...input,time:2.05,animation:{attacks:[{id:1,weapon:'acidTrail',phase:'follow-through',progress:.5,releasedAt:2}]}};
 const b=samplePlayerPresentation(a.state,frame);
 const {organMotion:discard,...withoutSpring}=a.state;
 const q=samplePlayerPresentation(withoutSpring,frame);
 assert.ok(b.organMotion.acidTrail.strain>0);assert.equal(b.organMotion.toxicGlands.strain,0);
 for(const k of ['animation','combatStyle','body','attack','arms','attachment','secondary'])assert.deepEqual(b[k],q[k]);
 assert.equal(b.animation.cues.acidTrailRelease,.5);
 assert.deepEqual(samplePlayerPresentation(b.state,{...frame,animation:{attacks:[],paused:true}}).organMotion,b.organMotion);
 assert.equal(samplePlayerPresentation(b.state,{...frame,reduced:true}).organMotion.acidTrail.strain,0);
 assert.equal(samplePlayerPresentation(null,{...input,animation:undefined}).organMotion,undefined);
});
