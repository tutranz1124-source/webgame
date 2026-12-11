import test from 'node:test';
import assert from 'node:assert/strict';
import {createHumanoidAttachmentReview} from './humanoid-attachment-review.mjs';
import {sampleHumanoidPosture} from '../creature/animation/humanoid-posture.mjs';
import {HUMANOID_JOINTS,humanoidLimbAnchors} from '../creature/hero-humanoid-study.mjs';
const p=sampleHumanoidPosture({joints:HUMANOID_JOINTS,anchors:[1,-1].map(humanoidLimbAnchors),body:{y:0,pitch:0,roll:0,scale:[1,1,1]}});
const offset=(v)=>[v[0]+2,v[1],v[2]-3];
const k={...p,x:500,z:500,heading:0,scale:1,time:1,world:1000,hips:p.hips.map(offset),shoulders:p.shoulders.map(offset),restHands:p.restHands.map(offset)};
const arms=[{end:[-16,15,4],handRadius:4,tension:0},{end:[24,21,18],handRadius:5,tension:1}];
const visual=(progress,fused=true)=>({animation:{},attack:{gland:{visible:true,attachment:fused?'dominant-hand':'body'},arms},arms,attachment:{progress,glandScale:[3,3,3],glandPosition:[11,22,6],tethers:{gland:{points:[[7,23,3],[9,22,4],[11,22,6]],visible:true}}}});
const input=v=>({visual:v,bodyOffset:[2,-3]});
test('settled candidate uses current attachment and preserves actual wrist and source input',()=>{
 const h=createHumanoidAttachmentReview(),v=visual(1),before=JSON.stringify(v),q=h.sample(p,input(v),k,null);
 assert.equal(q.status,'clear');assert.equal(q.source,'settled-zero-weight');assert.deepEqual(q.attachment.glandPosition,q.evidence.handSocket);assert.deepEqual(q.attachment.tethers.gland.points[2],q.attachment.glandPosition);assert.equal(JSON.stringify(v),before);
 assert.equal(h.snapshot().clearFrames,1);
});
test('migration requires observed sockets, uses observed origin at progress zero and resets safely',()=>{
 const h=createHumanoidAttachmentReview();
 assert.deepEqual(h.sample(p,input(visual(.3)),k,null),{status:'blocked',reasons:['missing-source-sockets']});
 assert.equal(h.sample(p,input(visual(0,false)),k,null).status,'not-required');
 const q=h.sample(p,input(visual(0)),k,null);assert.equal(q.status,'clear');assert.deepEqual(q.attachment.glandPosition,[11,22,6]);assert.deepEqual(q.attachment.tethers.gland.points[0],[7,23,3]);
 assert.equal(h.sample(p,{...input(visual(1)),reduced:true},k,null).status,'blocked');
 h.reset();assert.deepEqual(h.snapshot(),{frames:0,clearFrames:0,blockedFrames:0});assert.equal(h.sample(p,input(visual(.3)),k,null).status,'blocked');
});
