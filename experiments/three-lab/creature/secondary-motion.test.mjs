import test from 'node:test';
import assert from 'node:assert/strict';
import {secondaryMotion,applyPlayerSecondary,sampleElasticSecondary,directTissueTarget} from './secondary-motion.mjs';
import {playerAttackPose} from './player-attack-pose.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
test('simulation-time breathing is deterministic and bounded',()=>{for(let i=0;i<300;i++){const input={time:i/60,id:2,cues:{spitRelease:.4,slapReach:.5,bubbleRelease:.6,electricRelease:.7}};const p=secondaryMotion(input);assert.deepEqual(p,secondaryMotion(input));assert.ok([...p.core,...p.gland,...p.gut].every(x=>x>.9&&x<1.1));}});
test('reduced motion, emerging and defeat neutralize secondary pose',()=>{const n=secondaryMotion({});for(const key of ['reduced','defeated','emerging'])assert.deepEqual(secondaryMotion({time:1,[key]:true}),n);});
test('secondary bends midpoints only and preserves shoulder and hand',()=>{const a=playerAttackPose({slappy:3},{slapReach:.5}),s=applyPlayerSecondary(a,a.arms,secondaryMotion({time:1,gait:{moving:true,swing:1}}));for(let i=0;i<2;i++){assert.deepEqual(a.arms[i].start,s.arms[i].start);assert.deepEqual(a.arms[i].end,s.arms[i].end);assert.equal(a.arms[i].handRadius,s.arms[i].handRadius);}assert.notDeepEqual(s.arms[1].middle,a.arms[1].middle);});
test('uninstalled weapon cues do not drive organ secondary motion',()=>{const a=samplePlayerPresentation(null,{time:1,progression:{},cues:{spitRelease:.5,bubbleRelease:.5,electricRelease:.5,slapReach:.5}});assert.deepEqual(a.secondary,secondaryMotion({time:1}));});
test('fused gland and gut keep attachment endpoints',()=>{const p=samplePlayerPresentation(null,{time:1,progression:{slobber:3,shock:2},cues:{slapReach:.4,bubbleRelease:.4}});assert.deepEqual(p.attachment.tethers.gland.points[2],p.glandPosition);assert.deepEqual(p.attachment.tethers.gut.points[2],p.fusion.center);});
test('defeat has no secondary drift',()=>{const p=samplePlayerPresentation(null,{time:1,progression:{slobber:3},defeated:true,reduced:true});assert.deepEqual(p.secondary,secondaryMotion({}));});

const tissueBase=secondaryMotion({});
const direct=['acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn'];
test('each accepted direct release produces distinct volume-preserving secondary tissue strain only',()=>{
 const shapes=[];
 for(const w of direct){
  const progression={[w]:3};
  for(const release of [0,1])assert.equal(directTissueTarget(tissueBase,{progression,cues:{[w+'Release']:release}}),tissueBase);
  const p=directTissueTarget(tissueBase,{progression,cues:{[w+'Release']:.5}});
  shapes.push(p.core);
  assert.ok(Math.abs(p.core.reduce((a,b)=>a*b,1)-1)<1e-9);
  assert.equal(p.gland,tissueBase.gland);assert.equal(p.gut,tissueBase.gut);
  assert.equal(p.armMidY,0);assert.equal(p.armMidZ,0);
 }
 assert.equal(new Set(shapes.map(v=>JSON.stringify(v))).size,4);
});
test('mixed direct strain remains bounded, volume-preserving and rejects rank-only, malformed or neutral pressure',()=>{
 const progression=Object.fromEntries([...direct,'chitinBlades'].map(w=>[w,5]));
 assert.equal(directTissueTarget(tissueBase,{progression}),tissueBase);
 for(let i=0;i<=100;i++){
  const cues=Object.fromEntries(direct.map((w,j)=>[w+'Release',((i+j*17)%101)/100]));
  const p=directTissueTarget(tissueBase,{progression,cues,chitinWeight:i/100});
  assert.ok(p.core.every(v=>v>.92&&v<1.08));
  assert.ok(Math.abs(p.core.reduce((a,b)=>a*b,1)-1)<1e-9);
  assert.equal(directTissueTarget(tissueBase,{progression,cues,chitinWeight:1,neutral:true}),tissueBase);
  assert.equal(directTissueTarget(tissueBase,{progression:{},cues,chitinWeight:1}),tissueBase);
 }
 for(const rank of [0,1.5,6,NaN])assert.equal(directTissueTarget(tissueBase,{progression:{acidTrail:rank},cues:{acidTrailRelease:.5}}),tissueBase);
 assert.equal(directTissueTarget(tissueBase,{progression,cues:{acidTrailRelease:NaN},chitinWeight:Infinity}),tissueBase);
});
test('Chitin actual contact pressure is separate from cast cues and scales with receipt envelope',()=>{
 const progression={chitinBlades:3};
 const a=directTissueTarget(tissueBase,{progression,chitinWeight:1});
 const b=directTissueTarget(tissueBase,{progression,chitinWeight:.5});
 assert.ok(a.core[1]<b.core[1]&&b.core[1]<1);
 assert.equal(directTissueTarget(tissueBase,{progression,cues:{chitinBladesRelease:1}}),tissueBase);
});
test('existing elastic filter supplies tissue inertia with pause, bounded convergence and reset safety',()=>{
 const target=directTissueTarget(tissueBase,{progression:{toxicGlands:3},cues:{toxicGlandsRelease:.5}});
 const a=sampleElasticSecondary(null,{time:1,target:tissueBase,signature:'toxic'});
 const b=sampleElasticSecondary(a.state,{time:1.02,target,signature:'toxic'});
 assert.ok(b.motion.core[1]<1&&b.motion.core[1]>target.core[1]);
 assert.equal(sampleElasticSecondary(b.state,{time:1.02,target:tissueBase,signature:'toxic'}).state,b.state);
 let state=b.state;
 for(let i=2;i<=30;i++)state=sampleElasticSecondary(state,{time:1+i*.02,target,signature:'toxic'}).state;
 assert.ok(Math.abs(state.value[1]-target.core[1])<.0001);
 for(let i=31;i<=65;i++)state=sampleElasticSecondary(state,{time:1+i*.02,target:tissueBase,signature:'toxic'}).state;
 assert.ok(Math.abs(state.value[1]-1)<.0001);
 for(const extra of [{neutral:true},{reset:true},{signature:'retired'},{time:.5},{time:4}]){
  const c=sampleElasticSecondary(b.state,{time:1.04,target:tissueBase,signature:'toxic',...extra});
  assert.deepEqual(c.motion,tissueBase);assert.ok(c.state.velocity.every(v=>v===0));
 }
});
test('actual direct tissue composition retains attack cues, primary arms and unrelated organs',()=>{
 const base={time:2,heading:0,progression:{toxicGlands:1,acidTrail:1,wiring:1},gait:{moving:true,swing:.5},dt:1/60,animation:{attacks:[]}};
 const a=samplePlayerPresentation(null,base);
 const attack={id:1,weapon:'toxicGlands',phase:'follow-through',progress:.5,releasedAt:2};
 const frame={...base,time:2.05,animation:{attacks:[attack]}};
 const b=samplePlayerPresentation(a.state,frame),c=samplePlayerPresentation(a.state,{...frame,animation:{attacks:[]}});
 assert.equal(b.animation.cues.toxicGlandsRelease,.5);assert.equal(b.animation.cues.electricRelease,0);
 assert.ok(b.secondary.core[1]<c.secondary.core[1]);
 assert.deepEqual(b.secondary.gland,c.secondary.gland);assert.deepEqual(b.secondary.gut,c.secondary.gut);
 assert.deepEqual(b.arms.map(x=>x.start),c.arms.map(x=>x.start));
 assert.deepEqual(samplePlayerPresentation(b.state,{...frame,reduced:true}).secondary,tissueBase);
 const paused=samplePlayerPresentation(b.state,{...frame,animation:{attacks:[],paused:true}});
 assert.deepEqual(paused.secondary,b.secondary);
});
