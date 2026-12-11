import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleSpineLifecycle as sample} from './animation/spine-lifecycle.mjs';
import {sampleStarterMotion} from './animation/starter-motion.mjs';
const base={enabled:true,time:1,heading:0,progression:{returningSpine:3,pistonFist:3}};
const cue=(id,phase,leg,born,patch={})=>Object.freeze({id,projectileId:1,attackId:8,rank:3,born,x:600,y:600,angle:0,phase,leg,...patch});
const launch=cue(1,'launch','outbound',1),turn=cue(2,'turn','returning',1.8),caught=cue(3,'catch','returning',2);
test('Spine catch requires matching actual launch and turn; no expiry or replay response',()=>{
 let a=sample(null,{...base,receipts:[launch]});assert.equal(a.pose,null);
 a=sample(a.state,{...base,time:1.8,receipts:[turn]});assert.equal(a.pose,null);
 const b=sample(a.state,{...base,time:2,receipts:[caught]});assert.equal(b.pose.id,3);assert.equal(b.pose.weight,1);
 assert.equal(b.state.flight,null);
 const held=sample(b.state,{...base,time:2,receipts:[caught],paused:true});
 assert.deepEqual(held.pose,b.pose);
 assert.equal(sample(held.state,{...base,time:2.23,receipts:[caught]}).pose,null);
 for(const rows of [[caught],[launch,caught],[launch,turn,{...caught,attackId:9}],[launch,turn,{...caught,phase:'expire'}]]){
  assert.equal(sample(null,{...base,time:2,receipts:rows}).pose,null);
 }
 const expired=sample(a.state,{...base,time:2,receipts:[{...caught,phase:'expire'}]});
 assert.equal(expired.state.flight,null);assert.equal(expired.pose,null);
});
test('Spine catch respects pause, reduced/terminal, rank gates, reset and next launch',()=>{
 for(const patch of [{paused:true},{reduced:true},{quiet:true},{enabled:false},{progression:{}}]){
  const a=sample(null,{...base,time:2,receipts:[launch,turn,caught],...patch});
  assert.equal(a.pose,null);
  assert.equal(sample(a.state,{...base,time:2,receipts:[caught]}).pose,null);
 }
 const a=sample(null,{...base,time:2,receipts:[launch,turn,caught]});
 assert.equal(sample(a.state,{...base,time:2,reset:true}).pose,null);
 const next=cue(4,'launch','outbound',2.01,{projectileId:2,attackId:9});
 assert.equal(sample(a.state,{...base,time:2.01,receipts:[next]}).pose,null);
 assert.equal(sample(null,{...base,time:2,receipts:Array(129).fill(caught)}).pose,null);
});
test('actual catch offset decays on simulation clock and blends into left arm only',()=>{
 const a=sample(null,{...base,time:2,receipts:[launch,turn,caught]});
 const piston={id:10,weapon:'pistonFist',releasedAt:2,phase:'active',progress:0,heading:0};
 const without=sampleStarterMotion({...base,time:2,attacks:[piston]});
 let last=1;
 for(let i=0;i<=22;i++){
  const p=sample(a.state,{...base,time:2+i/100});
  const motion=sampleStarterMotion({...base,time:2+i/100,attacks:[piston],spineCatch:p.pose});
  assert.deepEqual(motion.arms[0],without.arms[0]);
  if(p.pose){assert.ok(p.pose.weight<=last);last=p.pose.weight;assert.deepEqual(motion.arms[1].offset,p.pose.offset);}
 }
 assert.equal(sample(a.state,{...base,time:2.23}).pose,null);
 const launchPose={id:11,weapon:'returningSpine',releasedAt:2,phase:'active',progress:0,heading:Math.PI/2};
 const both=sampleStarterMotion({...base,time:2,attacks:[launchPose],spineCatch:a.pose});
 assert.equal(both.spine.id,11);assert.equal(both.arms[1].offset[0],12);
});
