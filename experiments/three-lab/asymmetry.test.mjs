import test from 'node:test';
import assert from 'node:assert/strict';
import {sculptPoint} from './anatomy.mjs';
import {socketFrame,SOCKET_NAMES} from './creature/sockets.mjs';
import {createBodySurface} from './creature/asymmetry.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const directions=Array.from({length:256},(_,i)=>{const y=1-2*i/255,a=i*2.399963229728653,r=Math.sqrt(Math.max(0,1-y*y));return [r*Math.cos(a),y,r*Math.sin(a)];});
const sample=(surface,d,kind='player')=>surface.sculpt(...d,kind);

test('zero ranks preserve legacy sculpt and enemy anatomy remains unchanged',()=>{
  const a=createBodySurface({}),b=createBodySurface({spit:5,slappy:5,bubble:5,wiring:5,health:3});
  for(const d of directions){assert.deepEqual(sample(a,d),sculptPoint(...d,'player'));assert.deepEqual(sample(b,d,'reject'),sculptPoint(...d,'reject'));}
});
test('local bulge favors its anatomical side and increases with rank',()=>{
  const a=createBodySurface({slappy:1}),b=createBodySurface({slappy:5});
  const ratio=(s,d)=>Math.hypot(...sample(s,d))/Math.hypot(...sculptPoint(...d,'player'));
  assert.ok(ratio(b,[1,0,0])>ratio(a,[1,0,0]));assert.ok(ratio(b,[1,0,0])>ratio(b,[-1,0,0]));
  assert.notEqual(a.key,b.key);assert.notEqual(createBodySurface({bubble:5}).key,b.key);
});
test('surface and cache key deterministic; rank input changes cannot alter captured surface',()=>{
  const p={slappy:3,spit:2},a=createBodySurface(p),b=createBodySurface({spit:2,slappy:3});p.slappy=5;
  assert.equal(a.key,b.key);for(const d of directions)assert.deepEqual(sample(a,d),sample(b,d));
});
test('maximum representative builds remain finite and within radial bounds',()=>{
  for(const r of [{spit:5,slappy:5,bubble:5,wiring:5,speed:3,health:3,attack:3},{spit:5,slappy:5,shock:5,speed:3,health:3,attack:3},{speed:3,health:3}]){
    const s=createBodySurface(r);for(const d of directions){const v=sample(s,d),f=Math.hypot(...v)/Math.hypot(...sculptPoint(...d,'player'));assert.ok(v.every(Number.isFinite));assert.ok(f>=.92-1e-9&&f<=1.32+1e-9);}
  }
});
test('all sockets use the same sampler under nonuniform scale; default remains compatible',()=>{
  const sculpt=createBodySurface({slappy:5,bubble:4}).sculpt,scale=[18,9,12],center=[0,0,0];
  for(const name of SOCKET_NAMES){
    const a=socketFrame('player',name,scale,{center,inset:0}),b=socketFrame('player',name,scale,{center,inset:0,sculpt});
    const f=Math.hypot(...b.position)/Math.hypot(...a.position);
    for(let i=0;i<3;i++)near(b.position[i],a.position[i]*f);
    near(dot(b.y,b.y),1);near(dot(b.x,b.y),0);assert.ok(dot(b.y,b.position)>0);
    assert.deepEqual(socketFrame('player',name,scale,{center,inset:0,sculpt:sculptPoint}),a);
  }
  const arm=socketFrame('player','armRight',scale,{center,inset:0,sculpt});assert.ok(arm.position[0]>socketFrame('player','armRight',scale,{center,inset:0}).position[0]);
});
test('invalid ranks and invalid surface sampler reject',()=>{
  for(const p of [null,[],{spit:6},{health:4},{speed:-1},{shock:1,bubble:1},{spit:NaN}])assert.throws(()=>createBodySurface(p));
  assert.throws(()=>socketFrame('player','gut',undefined,{sculpt:1}),TypeError);
});
