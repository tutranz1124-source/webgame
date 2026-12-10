import test from 'node:test';
import assert from 'node:assert/strict';
import {impactPose,activeImpacts,impactParticle,MAX_IMPACTS} from './impact.mjs';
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
