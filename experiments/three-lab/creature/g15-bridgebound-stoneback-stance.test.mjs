import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleBridgeboundStonebackStance as sample} from './animation/bridgebound-stoneback-stance.mjs';
const neutral=[-1,1].map(side=>({side,target:[side*8,2.4,-7]}));
const gait=(tick,x,z,yaw=0,stance=true)=>({runId:'turn',actorId:1,tick,root:[x,0,z],yaw,feet:[{side:-1,stance,offset:[0,0,1]},{side:1,stance:false,offset:[0,1,-1]}]});
test('bounded world lock survives translation and turn, releases and reanchors only on new stance',()=>{
 let r=sample(null,gait(0,600,600),neutral);const anchor=r.frame.feet[0].world;
 assert.equal(r.frame.feet[0].locked,true);
 for(let tick=1;tick<=5;tick++){
  r=sample(r.state,gait(tick,600+.1*tick,600+.2*tick,.02*tick),neutral);
  assert.equal(r.frame.feet[0].locked,true);
  assert.ok(r.frame.feet[0].world.every((v,i)=>Math.abs(v-anchor[i])<1e-9));
  assert.deepEqual(sample(r.state,gait(tick,600+.1*tick,600+.2*tick,.02*tick),neutral),r);
 }
 r=sample(r.state,gait(6,600.5,601,Math.PI),neutral);
 assert.equal(r.frame.feet[0].released,true);assert.equal(r.frame.feet[0].locked,false);
 r=sample(r.state,gait(7,600.5,601,0),neutral);assert.equal(r.frame.feet[0].locked,false);
 r=sample(r.state,gait(8,600.5,601,0,false),neutral);assert.equal(r.frame.feet[0].released,false);
 r=sample(r.state,gait(9,600.5,601),neutral);assert.equal(r.frame.feet[0].locked,true);
 assert.equal(sample(r.state,gait(9,601,601),neutral),null);
 assert.equal(sample(null,gait(0,0,0),neutral,{maxOffset:2}),null);
 assert.equal(sample(r.state,gait(11,650,650),neutral).frame.feet[0].locked,true);
});
