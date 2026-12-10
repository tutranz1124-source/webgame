import test from 'node:test';
import assert from 'node:assert/strict';
import {COMBAT_STYLE_IDS,sampleCombatStyle as sample,applyCombatStyle} from './animation/combat-styles.mjs';
import {sampleAnimationDirector} from './animation/director.mjs';
const a=(weapon,phase='active',progress=1,heading=0)=>({id:1,weapon,phase,progress,heading});
const near=(x,y)=>{if(typeof x==='number')assert.ok(Math.abs(x-y)<1e-9,`${x} != ${y}`);else for(const k of Object.keys(x))near(x[k],y[k]);};
test('twelve authored accepted contact poses have distinct body/organ/arm signatures',()=>{
 const expected=['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn'];
 assert.deepEqual(COMBAT_STYLE_IDS,expected);
 const poses=expected.map(w=>sample([{...a(w),releasedAt:1}]));
 assert.equal(new Set(poses.map(v=>JSON.stringify(v))).size,expected.length);
 for(const pose of poses)assert.notDeepEqual(pose,sample());
 assert.deepEqual(sample([a('acidTrail')]),sample());assert.deepEqual(sample([a('parasiteSeeds')]),sample());assert.deepEqual(sample([a('toxicGlands')]),sample());assert.deepEqual(sample([a('bioelectricHorn')]),sample());
});
test('legacy clip boundaries and actual post-release boundaries are continuous; recovery is neutral',()=>{
 for(const w of COMBAT_STYLE_IDS){
  if(!['acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn'].includes(w)){
   for(const [p,q] of [['anticipation','active'],['active','follow-through'],['follow-through','recovery']])near(sample([a(w,p,1)]),sample([a(w,q,0)]));
   near(sample([a(w,'recovery',1)]),sample());
  }
  const accepted=(phase,progress)=>sample([{...a(w,phase,progress),releasedAt:1}]);
  near(accepted('active',1),accepted('follow-through',0));
  near(accepted('follow-through',1),accepted('recovery',0));near(accepted('recovery',1),sample());
 }
});
test('interrupted, unknown and malformed snapshots contribute no offsets',()=>{for(const x of [a('spit','interrupted'),a('unknown'),a('spit','active',NaN),a('spit','active',2),null])assert.deepEqual(sample([x]),sample());});
test('melee weight shift is asymmetric and world heading rotates local reach',()=>{const front=sample([a('slappy')]),side=sample([a('slappy','active',1,Math.PI/2)]);assert.ok(front.arms[1][2]>0&&front.arms[0][2]<0);near(side.arms[1][0],front.arms[1][2]);near(side.arms[1][2],0);assert.ok(front.stance.brace>0);});
test('mixed attacks are bounded, deterministic and reduced motion is neutral',()=>{const attacks=COMBAT_STYLE_IDS.map(w=>({...a(w),releasedAt:1}));for(let i=0;i<=100;i++){const x=sample(attacks.map(a=>({...a,progress:i/100})));assert.ok(Math.abs(x.body.pitch)<=.17&&Math.abs(x.body.roll)<=.16&&x.stance.brace<=1);for(const arm of x.arms)assert.ok(Math.abs(arm[0])<=6&&Math.abs(arm[2])<=6&&arm[1]>=-3&&arm[1]<=4);assert.ok(x.jaw<=1.28&&x.gut>=.82);assert.ok(Object.isFrozen(x.arms[0]));}assert.deepEqual(sample(attacks,0,true),sample());assert.deepEqual(sample(attacks),sample(attacks));});
test('composition leaves roots and input data unchanged; no new organs are enabled',()=>{const attack={core:[1,1,1],jaw:[1,1,1],gland:{visible:false,scale:[5,5,5]},gut:{visible:false,scale:[7,8,7]}};const body={y:0,pitch:0,roll:0,scale:[1,1,1]},arms=[-1,1].map(s=>({start:[s*9,25,1],middle:[s*23,18,3],end:[s*16,15,4],handRadius:4}));const before=JSON.stringify({attack,body,arms});const out=applyCombatStyle(attack,body,arms,sample([a('slobber')]));assert.equal(JSON.stringify({attack,body,arms}),before);assert.deepEqual(out.arms.map(x=>x.start),arms.map(x=>x.start));assert.equal(out.attack.gland.visible,false);assert.deepEqual(out.body.scale,body.scale);assert.notDeepEqual(out.arms[1].end,arms[1].end);});
test('director snapshots preserve style during pause and clear it on terminal/reset',()=>{const input={time:1,heading:0,progression:{slappy:1},attacks:[a('slappy')]};const first=sampleAnimationDirector(null,input),paused=sampleAnimationDirector(first.state,{...input,paused:true,attacks:[]});assert.deepEqual(sample(paused.pose.attacks),sample(first.pose.attacks));for(const extra of [{reset:true,attacks:[]},{defeated:true},{runPhase:'victory',runOutcome:'victory'}]){const next=sampleAnimationDirector(first.state,{...input,...extra});assert.deepEqual(sample(next.pose.attacks),sample());}});

test('accepted melee supporting arm tucks during recovery without changing dominant reach',()=>{
 for(const weapon of ['slappy','slobber','handshake']){
  const x={...a(weapon,'follow-through',.5),releasedAt:1};
  const p=sample([x]),front=sample([{...x,heading:Math.PI/2}]);
  const reach=Math.hypot(p.arms[1][0],p.arms[1][2]);
  assert.ok(reach>0);
  near(Math.hypot(p.arms[0][0],p.arms[0][2]),reach*.37);
  near(Math.hypot(front.arms[0][0],front.arms[0][2]),reach*.37);
  near(p.arms[0][1],front.arms[0][1]);
  const start=sample([{...x,progress:0}]),end=sample([{...x,progress:1}]);
  near(start,sample([{...x,phase:'active',progress:1}]));
  near(end,sample());
 }
});
