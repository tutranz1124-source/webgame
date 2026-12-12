import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundIngress as sample} from './animation/bridgebound-ingress.mjs';
function entryFor(a){const outward=a.side==='north'?-1:1,x=a.landing.x;return {...a,x,outward,lip:[x,-2,a.edgeZ],grips:[-11,-24,-37].map(y=>[x,y,a.edgeZ+outward*1.5])};}
test('natural A02 admission and blocked retreat drive ingress pose only',()=>{
 const entries=BRIDGEBOUND_ANCHORS.map(entryFor);
 for(const blocked of [false,true]){
  const run=new BridgeboundRun(blocked?'blocked':'natural',1),seen=new Set();
  let frames=0,admitted=false,requeued=false,last=null;
  for(let i=0;i<160;i++){
   const input=blocked&&i>=1&&i<=22?{autoEngage:false,movement:{x:0,y:-1}}:{autoEngage:false};
   const events=run.step(input),s=run.snapshot(),a=s.creatures.find(c=>c.id===1);
   if(!a)continue;
   const f=sample(s,1,entries.find(e=>e.index===a.anchor));seen.add(a.state);
   if(a.state==='queued'||a.state==='active'){assert.equal(f,null);}
   else{assert.ok(f&&f.unreachable===0);assert.equal(a.targetable,false);assert.equal(a.attack,null);frames++;}
   assert.ok(!events.some(e=>e.kind==='contact'||e.kind==='kill'||e.kind==='attackStarted'));
   if(a.state==='active'){admitted=true;assert.ok(last&&last.state==='land');break;}
   if(a.state==='queued'&&seen.has('retract')){requeued=true;break;}
   if(i===30){run.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(sample(run.snapshot(),1,entries.find(e=>e.index===a.anchor)),f);run.setPaused(false);}
   last=f;
  }
  assert.ok(seen.has('climb')&&seen.has('crest')&&seen.has('land')&&frames>0);
  assert.equal(admitted,!blocked);assert.equal(requeued,blocked);
  if(blocked)assert.ok(seen.has('retract'));
  console.log('G15_B05_NATURAL '+JSON.stringify({blocked,frames,admitted,requeued,states:[...seen]}));
 }
});
