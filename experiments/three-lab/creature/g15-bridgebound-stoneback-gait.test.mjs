import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleBridgeboundStonebackGait as sample} from './animation/bridgebound-stoneback-gait.mjs';
const f=(tick,z,phase='move',extra={})=>({runId:'gait',actorId:1,tick,root:[600,0,z],yaw:0,phase,...extra});
test('straight full-weight stance plants, swing lifts, pause holds and stop settles',()=>{
 let state=null,last=null,planted=0,lifted=0;
 for(let tick=0;tick<120;tick++){
  const input=f(tick,600+.5*tick),r=sample(state,input),low=sample(state,input,{reduced:true});
  assert.deepEqual(r.frame.root,input.root);
  assert.deepEqual(sample(r.state,input),r);
  for(let i=0;i<2;i++){
   const a=r.frame.feet[i],b=last?.frame.feet[i];
   assert.equal(a.side, i?1:-1);assert.ok(a.offset[1]>=0&&a.offset[1]<=2.2&&Math.abs(a.offset[2])<=3);
   assert.equal(low.frame.feet[i].offset[1],a.offset[1]*.35);assert.equal(low.frame.feet[i].offset[2],a.offset[2]);
   if(a.offset[1]>0)lifted++;
   if(a.stance&&b?.stance){assert.ok(Math.abs(input.root[2]+a.offset[2]-(last.frame.root[2]+b.offset[2]))<1e-9);planted++;}
  }
  last=r;state=r.state;
 }
 assert.ok(planted>50&&lifted>50);
 for(let tick=120;tick<=128;tick++){const r=sample(state,f(tick,659.5,'windup'));state=r.state;last=r;}
 assert.equal(last.frame.weight,0);assert.ok(last.frame.feet.every(a=>a.offset.every(n=>n===0)));
 assert.equal(sample(state,f(128,660,'windup')),null);
 const reset=sample(state,f(130,670));assert.equal(reset.frame.weight,0);
 assert.equal(sample(state,f(129,670)).frame.weight,0);
 assert.equal(sample(state,f(129,670,'move',{actorId:2})).frame.weight,0);
});
