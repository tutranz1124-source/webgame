import test from 'node:test';
import assert from 'node:assert/strict';
import {crowdedHeroReviewEnabled,heroScreenshotCrop} from './crowded-hero-review.mjs';
test('crowded review is explicit unsaved nonbenchmark practice only',()=>{
 const p=new URLSearchParams('practice=1&profile=1&crowdedHeroReview=1');
 assert.equal(crowdedHeroReviewEnabled(p,true),true);assert.equal(crowdedHeroReviewEnabled(p,false),false);
 for(const k of ['practice','profile','crowdedHeroReview']){const q=new URLSearchParams(p);q.delete(k);assert.equal(crowdedHeroReviewEnabled(q,true),false);}
 p.set('benchmark','1');assert.equal(crowdedHeroReviewEnabled(p,true),false);
});
test('crop intersects CSS canvas and viewport, preserves actual pixel coordinates',()=>{
 const c={x:100,y:20,width:300,height:400},v={width:390,height:400};
 assert.deepEqual(heroScreenshotCrop({left:120,right:160,top:100,bottom:170},c,v),{x:204,y:104,width:72,height:102});
 assert.deepEqual(heroScreenshotCrop({left:-20,right:400,top:-20,bottom:500},c,v),{x:100,y:20,width:290,height:380});
 assert.equal(heroScreenshotCrop({left:500,right:600,top:100,bottom:200},c,v),null);
 assert.equal(heroScreenshotCrop({left:NaN,right:100,top:0,bottom:100},c,v),null);
});
