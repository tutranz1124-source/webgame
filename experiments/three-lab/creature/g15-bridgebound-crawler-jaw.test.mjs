import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleCrawlerJaw} from './animation/bridgebound-crawler-frame.mjs';
test('explicit jaw channel opens before bite and closes at actual contact',()=>{
 for(const reduced of [false,true])for(let t=0;t<=84;t++){
  const phase=t<24?'windup':t===24?'contact':t<=34?'followThrough':'recovery',progress=t<=24?t/24:t<=34?(t-24)/10:Math.min(1,(t-34)/49);
  const q=sampleCrawlerJaw({phase,progress,reduced});assert.ok(q>=0&&q<=1);
  if(t===17)assert.ok(q>(reduced?.4:.9));if(t===24)assert.ok(Math.abs(q-.16*(reduced?.45:1))<1e-12);if(t>=34)assert.equal(q,0);
 }
 assert.equal(sampleCrawlerJaw({phase:'idle'}),0);assert.equal(sampleCrawlerJaw({phase:'move'}),0);
 assert.ok(sampleCrawlerJaw({phase:'stagger',progress:0})<.25);assert.equal(sampleCrawlerJaw({phase:'stagger',progress:1}),0);
 assert.equal(sampleCrawlerJaw({phase:'unknown'}),0);
});
