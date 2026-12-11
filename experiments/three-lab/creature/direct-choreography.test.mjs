import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleCombatStyle} from './animation/combat-styles.mjs';
import {DIRECT_CAST_IDS} from './animation/direct-mutations.mjs';
const opt={directChoreography:true};
const cast=(weapon,phase,progress,heading=.7)=>({weapon,phase,progress,heading,releasedAt:1,id:1});
const style=(a,options=opt,neutral=false)=>sampleCombatStyle([a],0,neutral,null,options);
const flat=s=>[...Object.values(s.body),...s.arms.flat(),...Object.values(s.stance),s.jaw,s.core,s.gland,s.gut];
const near=(a,b,eps=1e-9)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<=eps));
test('G13 direct choreography preserves contact and neutral endpoints',()=>{
 for(const w of DIRECT_CAST_IDS){
  const hit=cast(w,'active',0),start=cast(w,'follow-through',0),end=cast(w,'follow-through',1);
  assert.deepEqual(style(hit),style(hit,{}));near(flat(style(hit)),flat(style(start)));
  assert.deepEqual(style(end),sampleCombatStyle([]));
 }
});
test('G13 direct choreography is opt-in, distinctive and continuous',()=>{
 for(const w of DIRECT_CAST_IDS){
  let different=false,prev=flat(style(cast(w,'follow-through',0)));
  for(let i=1;i<=1000;i++){
   const a=cast(w,'follow-through',i/1000),s=style(a),v=flat(s);
   assert.ok(v.every(Number.isFinite));assert.ok(s.stance.brace>=0&&s.stance.brace<=1);
   assert.ok(v.every((x,j)=>Math.abs(x-prev[j])<.03));
   assert.equal(s.jaw,1);assert.equal(s.gland,1);assert.equal(s.gut,1);
   assert.ok(s.arms.every(arm=>arm[0]===0&&arm[2]===0));
   assert.deepEqual(sampleCombatStyle([a]),style(a,{}));
   if(JSON.stringify(s)!==JSON.stringify(style(a,{})))different=true;
   prev=v;
  }
  assert.ok(different,w);
 }
});
test('G13 rejects non-release phases, malformed casts and reduced motion',()=>{
 const neutral=sampleCombatStyle([]);
 for(const w of DIRECT_CAST_IDS){
  for(const phase of ['anticipation','recovery','interrupted'])assert.deepEqual(style(cast(w,phase,.5)),neutral);
  for(const progress of [NaN,-1,2])assert.deepEqual(style(cast(w,'follow-through',progress)),neutral);
  const a=cast(w,'follow-through',.5);delete a.releasedAt;assert.deepEqual(style(a),neutral);
  assert.deepEqual(style(cast(w,'follow-through',.5),opt,true),neutral);
 }
 assert.deepEqual(style(cast('chitinBlades','follow-through',.4)),neutral);
});
test('G13 combined casts remain bounded and legacy attacks unchanged',()=>{
 for(let i=0;i<=100;i++){
  const list=DIRECT_CAST_IDS.map((w,j)=>({...cast(w,'follow-through',i/100,j*Math.PI/2),id:j+1}));
  const s=sampleCombatStyle(list,0,false,null,opt);
  assert.ok(Math.abs(s.body.pitch)<=.17&&Math.abs(s.body.roll)<=.16&&s.body.y>=-2&&s.body.y<=1.5);
  assert.ok(s.core>=.9&&s.core<=1.1);
  assert.ok(flat(s).every(Number.isFinite));
 }
 for(const w of ['spit','slappy','bubble','wiring','shock','slobber','acid','handshake']){
  for(const p of ['anticipation','active','follow-through','recovery','interrupted']){
   const a=cast(w,p,.42);delete a.releasedAt;
   assert.deepEqual(style(a),style(a,{}));
  }
 }
});
