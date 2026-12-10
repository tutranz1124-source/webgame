import test from 'node:test';
import assert from 'node:assert/strict';
import {stepFeet,footLocal,solveTwoLink} from './ik.mjs';
const input=(t,x=100,extra={})=>({x,z:100,heading:0,scale:1,t,count:4,speed:0,world:1800,...extra});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
test('optional combat stance widens base while keeping the actor root and arena bounds unchanged',()=>{
 const a=stepFeet(null,input(0)),b=stepFeet(null,input(0,100,{stance:{brace:1,weightShift:.5}}));
 assert.equal(a.x,b.x);assert.equal(a.z,b.z);assert.equal(b.feet[0].x-b.feet[1].x,36);assert.equal(a.feet[0].x-a.feet[1].x,32);
 assert.ok(b.feet.every(f=>f.y===0&&!f.step));
 const edge=stepFeet(null,input(0,1,{z:1,stance:{brace:100,weightShift:-100}}));assert.ok(edge.feet.every(f=>f.x>=0&&f.z>=0));
 assert.deepEqual(stepFeet(null,input(0,100,{stance:{brace:NaN,weightShift:Infinity}})),a);
});
test('stationary combat pulses do not drag planted feet or invent steps',()=>{
 let a=stepFeet(null,input(0));const original=a.feet;
 for(let i=1;i<=120;i++){a=stepFeet(a,input(i/60,100,{stance:{brace:Math.sin(i/10)**2,weightShift:.65*Math.sin(i/7)}}));assert.deepEqual(a.feet,original);assert.equal(a.group,null);}
});
test('swing height is locked across speed upgrades and stance changes at frozen simulation time',()=>{
 const a=stepFeet(null,input(0)),b=stepFeet(a,input(.02,108)),c=stepFeet(b,input(.04,109));
 assert.ok(c.feet.some(f=>f.y>0));
 const paused=stepFeet(c,input(.04,109,{speed:3,stance:{brace:1,weightShift:.65}}));
 assert.deepEqual(paused.feet,c.feet);
 const next=stepFeet(paused,input(.05,109,{speed:3,stance:{brace:1,weightShift:.65}}));
 for(let i=0;i<4;i++)if(c.feet[i].step){const s=c.feet[i].step;near(next.feet[i].y,Math.sin(Math.PI*Math.min(1,(.05-s.t)/s.duration))*s.lift);}
});
test('braced steps lower swing height without changing movement or simultaneous support count',()=>{
 const a=stepFeet(null,input(0)),n=stepFeet(a,input(.02,110)),b=stepFeet(a,input(.02,110,{stance:{brace:1,weightShift:0}}));
 assert.equal(n.x,b.x);assert.equal(n.z,b.z);assert.equal(b.feet.filter(f=>f.step).length,2);assert.ok(b.feet.filter(f=>f.step).every(f=>Math.abs(f.step.lift-2.1)<1e-8));
 for(let i=0;i<4;i++)if(!b.feet[i].step)assert.deepEqual(b.feet[i],a.feet[i]);
});
test('mixed stance and turning preserve bounded reachable feet in synthetic hip fixtures',()=>{
 for(const count of [4,6])for(const velocity of [0,38,150,210]){
 let previous=null;const scale=count===6?1.65:1;
 for(let i=0;i<600;i++){
 const t=i/60,heading=Math.sin(t*.8)*1.2,x=900+Math.sin(t*.7)*velocity/.7,z=900+Math.cos(t*.7)*velocity/.7;
 const now=stepFeet(previous,{x,z,heading,scale,t,count,speed:3,world:1800,stance:{brace:Math.sin(t*3)**2,weightShift:.65*Math.sin(t*2)}});
 assert.ok(now.feet.filter(f=>f.y>0).length<=count/2);
 for(let j=0;j<count;j++){const side=j%2?-1:1,row=Math.floor(j/2),target=footLocal(now.feet[j],x,z,heading,scale),r=solveTwoLink([side*6,17,5-row*8],target,[side,0,.15*(1-row)]);
 assert.ok([...r.knee,...r.foot].every(Number.isFinite));assert.equal(r.clamped,false);
 if(previous&&!previous.feet[j].step&&!now.feet[j].step){near(previous.feet[j].x,now.feet[j].x);near(previous.feet[j].z,now.feet[j].z);}
 }previous=now;
 }
 }
});
test('reduced motion and teleport replant grounded contacts despite held brace',()=>{
 const a=stepFeet(null,input(0)),b=stepFeet(a,input(.02,108,{stance:{brace:1}}));
 for(const next of [input(.03,108,{reduced:true,stance:{brace:1}}),input(.03,1700,{stance:{brace:1}})]){const p=stepFeet(b,next);assert.equal(p.group,null);assert.ok(p.feet.every(f=>f.y===0&&!f.step));}
});
