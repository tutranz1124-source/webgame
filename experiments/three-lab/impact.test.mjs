import test from 'node:test';
import assert from 'node:assert/strict';
import {impactPose,activeImpacts,impactParticle,MAX_IMPACTS,combineImpactPoses,weightImpactPose} from './impact.mjs';
const event={id:1,born:1,x:10,y:20,dx:1,dy:0,amount:10,target:3,dead:false};
test('recoil rotates into actor local space',()=>{const a=impactPose(event,1,0),b=impactPose(event,1,Math.PI/2);assert.ok(a.offsetX>0);assert.ok(Math.abs(b.offsetX)<1e-8&&b.offsetZ>0);});
test('envelope decays and reduced motion neutralizes deformation',()=>{const a=impactPose(event,1,0),b=impactPose(event,1.34,0),c=impactPose(event,1,0,true);assert.ok(a.compress<1&&a.spread>1);assert.ok(Math.abs(b.compress-1)<1e-8);assert.equal(c.compress,1);assert.equal(c.offsetX,0);assert.equal(c.tilt,0);});
test('effects bounded and expired by simulation time',()=>{const events=Array.from({length:100},(_,i)=>({...event,id:i}));assert.equal(activeImpacts([],events,1).length,MAX_IMPACTS);assert.equal(activeImpacts(events,[],2).length,0);});
test('particles deterministic and finite',()=>{for(let i=0;i<6;i++)for(let j=0;j<35;j++){const p=impactParticle(event,i,1+j*.01);assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.y>=8&&p.size>0);assert.deepEqual(p,impactParticle(event,i,1+j*.01));}});

test('impact recovery retains contact strength and settles monotonically',()=>{
 const first=impactPose(event,1,0);let previous=first.flash;
 for(let i=1;i<=340;i++){
  const p=impactPose(event,1+i/1000,0);
  assert.ok(p.flash<=previous+1e-12);
  assert.ok(p.offsetX>=0&&p.offsetX<=first.offsetX);
  previous=p.flash;
 }
 const mid=impactPose(event,1+.34*.2,0);
 assert.ok(mid.flash>Math.exp(-7*.2)*first.flash*.8);
 assert.ok(previous<1e-12);
});

test('visual mass attenuates displacement and preserves impact flash and clock',()=>{
 const p=combineImpactPoses([event],1,0);
 const armored=weightImpactPose(p,{kind:'armored'}),boss=weightImpactPose(p,{kind:'boss'});
 assert.ok(p.offsetX>armored.offsetX&&armored.offsetX>boss.offsetX&&boss.offsetX>0);
 assert.equal(boss.flash,p.flash);assert.equal(boss.u,p.u);
 assert.ok(boss.compress>p.compress&&boss.spread<p.spread);
 assert.equal(weightImpactPose(p,{kind:'player'}),p);
 assert.equal(weightImpactPose(p,{kind:'__proto__'}),p);
 assert.equal(weightImpactPose(p,{kind:'boss',reduced:true}),p);
});
test('heavy tell brace remains bounded under overlapping impacts',()=>{
 const events=Array.from({length:8},(_,i)=>({...event,id:i,amount:500,dx:1,dy:1}));
 for(let i=0;i<=340;i++){
  const p=combineImpactPoses(events,1+i/1000,0);
  const normal=weightImpactPose(p,{kind:'boss'}),tell=weightImpactPose(p,{kind:'boss',phase:'windup'});
  assert.ok(Math.hypot(tell.offsetX,tell.offsetZ)<=Math.hypot(normal.offsetX,normal.offsetZ)+1e-12);
  assert.ok(Math.hypot(normal.offsetX,normal.offsetZ)<=1.7+1e-12);
  assert.ok(Math.abs(tell.tilt)<=.22*.35*.65+1e-12);
  assert.equal(tell.flash,p.flash);
 }
 const neutral=combineImpactPoses(events,2,0);
 assert.deepEqual(weightImpactPose(neutral,{kind:'boss'}),neutral);
});
test('visual mass preserves input and ignores malformed pose',()=>{
 const p=Object.freeze(combineImpactPoses([event],1,0));
 const snapshot={...p};weightImpactPose(p,{kind:'reject',phase:'charge'});
 assert.deepEqual(p,snapshot);
 const invalid={...p,offsetX:NaN};
 assert.equal(weightImpactPose(invalid,{kind:'boss'}),invalid);
 assert.equal(weightImpactPose(null,{kind:'boss'}),null);
});
