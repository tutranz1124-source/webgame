import test from 'node:test';
import assert from 'node:assert/strict';
import {humanoidJointReviewEnabled,createHumanoidJointReview} from './humanoid-joint-review.mjs';
const input={x:0,z:0,heading:0,scale:1,time:0,world:1000,body:{y:0,pitch:0,roll:0,scale:[1,1,1]},bodyOffset:[0,0],legacyHands:[[15,27,4],[-15,27,4]],moving:false,reduced:false,paused:false};
test('live joint review requires practice, profiling, director and Athletic form outside benchmark',()=>{
 const p=new URLSearchParams('practice=1&profile=1&humanoidJointReview=1');
 assert.equal(humanoidJointReviewEnabled(p,true,true,'athletic'),true);assert.equal(humanoidJointReviewEnabled(p,true,true,'classic'),false);assert.equal(humanoidJointReviewEnabled(p,true,false,'athletic'),false);assert.equal(humanoidJointReviewEnabled(new URLSearchParams(p+'&benchmark=1'),true,true,'athletic'),false);
 assert.equal(createHumanoidJointReview(false).sample(null),null);
});
test('actual B/C joint bridge observes neutral anchors, rejects excess legacy reach, preserves pause and resets',()=>{
 const h=createHumanoidJointReview(true),before=JSON.stringify(input),a=h.sample(input);
 assert.equal(JSON.stringify(input),before);assert.equal(a.unreachable,0);assert.equal(a.legs.length,2);assert.equal(a.arms.length,2);assert.equal(a.profile.footHeight,2.4);
 assert.ok(a.legs.every(v=>Math.abs(v.end[1]-2.4)<1e-8));assert.ok(a.arms[0].root[0]>0&&a.arms[1].root[0]<0);
 const b=h.sample({...input,paused:true,legacyHands:[[200,0,0],[-200,0,0]]});assert.deepEqual(b.feet,a.feet);assert.ok(b.legacyReach.every(v=>v.outside));assert.equal(h.snapshot().legacyOutsideFrames,1);
 h.reset();assert.deepEqual(h.snapshot(),{frames:0,movingFrames:0,unreachableFrames:0,legacyOutsideFrames:0,latest:null});
});
