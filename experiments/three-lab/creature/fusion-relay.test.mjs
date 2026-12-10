import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleFusionResponse as sample} from './animation/fusion-response.mjs';
const input={time:2,heading:0,progression:{neural:5,kinetic:1,fortress:1}};
const impact={id:2,born:2,x:600,y:600,weapon:'neural',phase:'impact',projectileId:20,capstone:'execution-relay',points:[{x:600,y:600},{x:735,y:600},{x:825,y:600},{x:915,y:600},{x:1005,y:600},{x:1095,y:600}]};
const run=(old,receipts=[],extra={})=>sample(old,{...input,receipts,...extra});
test('relay retains exact immutable core path and never restarts cast',()=>{
 const before=JSON.stringify(impact),r=run(null,[impact]);
 assert.equal(r.pose.neuralImpact,1);assert.equal(r.pose.cues.spitRelease,0);
 assert.deepEqual(r.pose.neuralRelay,{id:2,projectileId:20,points:impact.points});
 assert.ok(Object.isFrozen(r.pose.neuralRelay)&&Object.isFrozen(r.pose.neuralRelay.points)&&r.pose.neuralRelay.points.every(Object.isFrozen));
 assert.ok(r.pose.neuralRelay.points!==impact.points&&r.pose.neuralRelay.points[0]!==impact.points[0]);
 assert.equal(JSON.stringify(impact),before);
 assert.equal(r.pose.cues.slapReach,0);assert.equal(r.pose.cues.fortressRelease,0);
});
test('receipt, not current rank, owns relay eligibility; plain impacts never synthesize it',()=>{
 const p=run(null,[impact],{progression:{neural:1}}).pose;assert.ok(p.neuralRelay);
 assert.equal(run(null,[impact],{progression:{}}).pose.neuralRelay,null);
 const normal={...impact,capstone:undefined};const q=run(null,[normal]).pose;
 assert.equal(q.neuralImpact,1);assert.equal(q.neuralRelay,null);
 assert.equal(run(null,[{...impact,phase:'release',angle:0}]).pose.cues.spitRelease,0);
});
test('malformed capstone metadata cannot enter retained response',()=>{
 for(const e of [{...impact,points:undefined},{...impact,points:[]},{...impact,points:[impact.points[0]]},{...impact,points:[...impact.points,{x:1,y:2}]},{...impact,points:[{x:601,y:600},impact.points[1]]},{...impact,points:[impact.points[0],{x:NaN,y:1}]},{...impact,capstone:'unknown'},{...impact,projectileId:-1},{...impact,weapon:'kinetic',phase:'release',angle:0,radius:78,charge:1}]){
  const p=run(null,[e]).pose;assert.equal(p.neuralRelay,null);assert.equal(p.neuralImpact,0);assert.equal(p.cues.slapReach,0);
 }
});
test('relay lifetime, dedupe, same-time pause, reduced and replacement preserve single impact ownership',()=>{
 const a=run(null,[impact]);assert.deepEqual(run(a.state,[impact]).pose,a.pose);
 const b=run(a.state,[{...impact,born:2.08}],{time:2.08});assert.ok(Math.abs(b.pose.neuralImpact-.5)<1e-9);assert.deepEqual(b.pose.neuralRelay,a.pose.neuralRelay);
 assert.equal(run(b.state,[],{time:2.17}).pose.neuralRelay,null);
 assert.equal(run(a.state,[],{reduced:true}).pose.neuralImpact,0);
 assert.equal(run(a.state,[],{runPhase:'victory'}).pose.neuralRelay,null);
 assert.equal(run(a.state,[],{reset:true}).pose.neuralRelay,null);
 const normal=run(a.state,[{...impact,id:3,born:2.02,capstone:undefined}],{time:2.02});assert.equal(normal.pose.neuralRelay,null);assert.equal(normal.pose.neuralImpact,1);
 assert.equal(run(null,[impact,impact]).pose.neuralRelay,null);
});
