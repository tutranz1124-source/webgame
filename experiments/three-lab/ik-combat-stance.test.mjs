import test from 'node:test';
import assert from 'node:assert/strict';
import {stepFeet,footLocal,solveTwoLink} from './ik.mjs';
import {sampleCombatStyle} from './creature/animation/combat-styles.mjs';
import {sampleEvolutionResponse} from './creature/animation/evolution-response.mjs';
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

const evolve=(time,heading=0,extra={})=>sampleEvolutionResponse(null,{time,heading,progression:{tendril:1,bone:1,membrane:1},shield:6,maxShield:12,...extra}).pose;
const release=(id,weapon)=>({id,weapon,angle:0,born:2,x:100,y:100,phase:'release',radius:100,halfAngle:weapon==='bone'?Math.PI:Math.PI/6,targets:[{id:90,x:110,y:100,hpDamage:2}]});
const stance=(e,heading=0,neutral=false)=>sampleCombatStyle([],heading,neutral,e).stance;
test('accepted evolution releases feed existing stance; held shield is not a release',()=>{
 const t=release(1,'tendril'),b=release(2,'bone'),r=stance(evolve(2,0,{receipts:[t]})),l=stance(evolve(2,Math.PI,{receipts:[t]}),Math.PI);
 assert.equal(r.brace,.85);assert.ok(r.weightShift>0);near(r.weightShift,-l.weightShift);
 assert.equal(stance(evolve(2,0,{receipts:[t,b]})).brace,.95);
 assert.ok(stance(evolve(2.14,0,{receipts:[t]})).weightShift<0);
 const m={...t,id:3,weapon:'membrane',phase:'absorb',absorbed:2};
 assert.equal(stance(evolve(2,0,{receipts:[m]})).brace,.60);
 const zero={brace:0,weightShift:0};
 assert.deepEqual(stance(evolve(2)),zero);assert.deepEqual(stance(evolve(2.5,0,{receipts:[t,b]})),zero);
 assert.deepEqual(stance(evolve(2,0,{receipts:[t,t]})),zero);
 assert.deepEqual(stance(evolve(2,0,{receipts:[t,b],reduced:true})),zero);
 assert.deepEqual(stance(evolve(2,0,{receipts:[t,b],defeated:true})),zero);
 assert.deepEqual(stance(evolve(2,0,{receipts:[t,b]}),0,true),zero);
});
test('mixed receipt and melee stance stays bounded without duplicating attack pose',()=>{
 const a={id:9,weapon:'slappy',phase:'active',progress:0,heading:Math.PI/2,releasedAt:2};
 const original=sampleCombatStyle([a]),combined=sampleCombatStyle([a],0,false,evolve(2,0,{receipts:[release(1,'tendril'),release(2,'bone')]}));
 assert.deepEqual({...combined,stance:original.stance},original);
 assert.ok(combined.stance.brace<=1&&Math.abs(combined.stance.weightShift)<=.65);
});
test('receipt stance keeps planted support through stationary pulses and moving rank changes',()=>{
 let state=stepFeet(null,input(2)),initial=state.feet;
 const t=release(1,'tendril'),b=release(2,'bone');
 for(let i=1;i<=30;i++){const time=2+i/120;state=stepFeet(state,input(time,100,{stance:stance(evolve(time,0,{receipts:[t,b]}))}));assert.deepEqual(state.feet,initial);}
 const moving=stepFeet(state,input(2.26,110,{stance:stance(evolve(2.26,0,{receipts:[t,b]}))}));
 const swing=stepFeet(moving,input(2.28,112,{stance:stance(evolve(2.28,0,{receipts:[t,b]}))}));
 assert.equal(moving.feet.filter(f=>f.step).length,2);
 for(let i=0;i<4;i++)if(!moving.feet[i].step)assert.deepEqual(swing.feet[i],initial[i]);
 const paused=stepFeet(swing,input(2.28,112,{speed:3,stance:{brace:1,weightShift:.65}}));
 assert.deepEqual(paused.feet,swing.feet);
});
