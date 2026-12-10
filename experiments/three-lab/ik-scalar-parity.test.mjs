import test from 'node:test';
import assert from 'node:assert/strict';
import {solveTwoLink} from './ik.mjs';
// Frozen B11 reference implementation for mathematical parity; not runtime code.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const length=a=>Math.hypot(...a);
const add=(a,b,s=1)=>a.map((v,i)=>v+b[i]*s);
const unit=(a,fallback)=>{const n=length(a);return n>1e-8?a.map(v=>v/n):fallback.slice();};
function reference(hip,target,pole,upper=15,lower=16,maxStretch=1.3){
 const offset=sub(target,hip),distance=length(offset),dir=unit(offset,[0,-1,0]);
 const stretch=clamp(distance/Math.max(1e-6,upper+lower-.01),1,maxStretch);
 const a=upper*stretch,b=lower*stretch,d=clamp(distance,Math.abs(a-b)+.001,a+b-.001);
 const along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along));
 let perpendicular=add(pole,dir,-dot(pole,dir));
 if(length(perpendicular)<1e-8){const axis=Math.abs(dir[0])<.8?[1,0,0]:[0,0,1];perpendicular=add(axis,dir,-dot(axis,dir));}
 const knee=add(add(hip,dir,along),unit(perpendicular,[1,0,0]),height);
 return {knee,foot:add(hip,dir,d),stretch,clamped:Math.abs(d-distance)>1e-5};
}
function check(args){
 const a=solveTwoLink(...args),b=reference(...args);
 assert.equal(a.clamped,b.clamped);assert.equal(a.stretch,b.stretch);
 for(const key of ['knee','foot'])for(let i=0;i<3;i++)assert.ok(Math.abs(a[key][i]-b[key][i])<=1e-9);
 return a;
}
test('scalar IK preserves B11 solution across 12000 deterministic varied pose samples',()=>{
 let seed=417;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<12000;i++){
  const hip=[(rand()-.5)*20,10+rand()*20,(rand()-.5)*30];
  const target=[(rand()-.5)*120,rand()*8,(rand()-.5)*120],pole=[(rand()-.5)*2,(rand()-.5)*2,(rand()-.5)*2];
  check([hip,target,pole,5+rand()*20,5+rand()*20,1+rand()*.3]);
 }
});
test('scalar IK keeps degenerate, collinear, stretched and boundary targets equivalent',()=>{
 const hip=[0,0,0];
 for(const target of [[0,0,0],[0,-1e-10,0],[0,-1e-8,0],[1e-8,0,0],[0,-.999,0],[0,-30.99,0],[0,-40,0],[0,-40.3,0],[0,-100,0],[.8,.6,0],[1,0,0]]){
  for(const pole of [[0,0,0],target,target.map(v=>-v),[1,0,0],[0,-1,0],[0,0,1]])check([hip,target,pole]);
 }
});
test('scalar IK returns independent vectors and never mutates frozen input',()=>{
 const hip=Object.freeze([6,17,5]),target=Object.freeze([16,0,5]),pole=Object.freeze([1,0,.15]);
 const a=check([hip,target,pole]),b=check([hip,target,pole]);a.knee[0]=999;a.foot[0]=999;
 assert.ok(b.knee[0]!==999&&b.foot[0]!==999);assert.deepEqual(b,solveTwoLink(hip,target,pole));
});
