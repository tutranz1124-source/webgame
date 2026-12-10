import test from 'node:test';
import assert from 'node:assert/strict';
import {resolutionConfig,createAdaptiveResolution} from './adaptive-resolution.mjs';
const config=(query='',dpr=2)=>resolutionConfig(new URLSearchParams(query),dpr);
const controller=(query='adaptive=1',dpr=2)=>createAdaptiveResolution(config(query,dpr));
function feed(c,n,ms,active=true) { const changes=[];for(let i=0;i<n;i++){const result=c.sample(ms,active);if(result!==null)changes.push(result);}return changes; }
test('default preserves existing DPR cap and low native ratios',()=>{
  assert.deepEqual(config(),{mode:'fixed',min:.75,max:1.5,initial:1.5,targetFps:60});
  assert.equal(config('',.5).initial,.5);assert.equal(config('',.5).min,.5);assert.equal(config('',NaN).initial,1);
});
test('manual override takes precedence and clamps to native cap',()=>{
  assert.equal(config('adaptive=1&dpr=1').mode,'manual');assert.equal(config('adaptive=1&dpr=1').initial,1);
  assert.equal(config('dpr=9',1.2).initial,1.2);assert.equal(config('dpr=.1').initial,.75);
  for(const q of ['dpr=','dpr=-1','dpr=Infinity','dpr=bad'])assert.equal(config('adaptive=1&'+q).mode,'adaptive');
});
test('fixed and manual never adapt',()=>{
  for(const q of ['', 'adaptive=1&dpr=1']){const c=controller(q),start=c.ratio;assert.deepEqual(feed(c,1000,40),[]);assert.equal(c.ratio,start);}
});
test('two sustained slow windows required; cooldown blocks rapid steps',()=>{
  const c=controller();assert.deepEqual(feed(c,40,25),[]);assert.deepEqual(feed(c,40,25),[1.25]);
  assert.deepEqual(feed(c,80,25),[]);assert.deepEqual(feed(c,80,25),[1]);
});
test('four fast windows restore quality after cooldown',()=>{
  const c=controller();feed(c,80,25);feed(c,80,25);assert.equal(c.ratio,1.25);
  assert.deepEqual(feed(c,3*63,16),[]);assert.deepEqual(feed(c,63,16),[1.5]);
});
test('neutral windows interrupt sustained evidence',()=>{
  const c=controller();feed(c,40,25);feed(c,56,18);assert.deepEqual(feed(c,40,25),[]);assert.deepEqual(feed(c,40,25),[1.25]);
});
test('pause, long gaps and explicit resets discard partial evidence',()=>{
  for(const reset of [c=>c.sample(25,false),c=>c.sample(250),c=>c.sample(NaN),c=>c.resetEvidence()]){const c=controller();feed(c,79,25);reset(c);assert.deepEqual(feed(c,40,25),[]);assert.deepEqual(feed(c,40,25),[1.25]);}
});
test('bounded quality and 30fps target',()=>{
  const c=controller();assert.deepEqual(feed(c,1000,40),[1.25,1,.75]);assert.equal(c.ratio,.75);feed(c,3000,16);assert.equal(c.ratio,1.5);
  const mobile=controller('adaptive=1&targetfps=30');assert.deepEqual(feed(mobile,1000,1000/30),[]);assert.equal(mobile.ratio,1.5);
  const low=controller('adaptive=1',.5);assert.deepEqual(feed(low,1000,50),[]);assert.equal(low.ratio,.5);
});
