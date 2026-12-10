import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleCombatStyle as style,COMBAT_STYLE_IDS} from './animation/combat-styles.mjs';
import {sampleAnimationDirector} from './animation/director.mjs';
import {samplePlayerPresentation,handFloorClearance} from './creature-presentation.mjs';
const attack=(weapon,phase='active',progress=0,heading=0)=>({id:1,weapon,phase,progress,heading,releasedAt:2});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
test('accepted contact transfer follows actual actor-local heading for all three melee styles',()=>{
 for(const w of ['slappy','slobber','handshake']){
  const right=style([attack(w,'active',0,Math.PI/2)]),left=style([attack(w,'active',0,-Math.PI/2)]),front=style([attack(w)]),turned=style([attack(w,'active',0,Math.PI)],Math.PI/2);
  assert.ok(right.body.roll>0&&left.body.roll<0&&right.stance.weightShift>0&&left.stance.weightShift<0);
  near(right.body.roll,-left.body.roll);near(front.body.roll,0);
  near(turned.body.roll,right.body.roll);near(right.arms[1][0],-left.arms[1][0]);
  assert.ok(right.stance.brace>0);assert.ok(front.body.pitch>right.body.pitch);
 }
});
test('cross-body follow-through has lateral motion without moving accepted contact direction',()=>{
 for(const w of ['slappy','slobber','handshake']){
  const a=style([attack(w)]),b=style([attack(w,'follow-through',0)]),c=style([attack(w,'follow-through',.5)]),d=style([attack(w,'follow-through',1)]);
  assert.deepEqual(a,b);near(a.arms[1][0],0);assert.ok(c.arms[1][0]<-.1);assert.ok(c.arms[0][0]>0);
  assert.ok(c.arms[1][2]>0&&c.arms[1][2]<a.arms[1][2]);assert.deepEqual(d,style());
 }
});
test('Spit, Bubble and Wiring have distinct authored post-contact recovery beats',()=>{
 const spit=style([attack('spit','follow-through',.36)]),bubble=style([attack('bubble','follow-through',.48)]),wiring=style([attack('wiring','follow-through',.28)]);
 assert.ok(spit.body.pitch<0&&spit.gland>1);assert.ok(bubble.body.y<0&&bubble.gut>1);
 assert.ok(wiring.arms[0][1]>0&&wiring.body.pitch<0);
 assert.equal(new Set([spit,bubble,wiring].map(v=>JSON.stringify(v))).size,3);
});
test('all accepted styles remain continuous, bounded and neutral at recovery',()=>{
 for(const w of COMBAT_STYLE_IDS){
  let prev=style([attack(w)]);
  for(let i=0;i<=240;i++){
   const q=style([attack(w,'follow-through',i/240)]);
   for(const k of ['y','pitch','roll'])assert.ok(Math.abs(q.body[k]-prev.body[k])<.05);
   for(let a=0;a<2;a++)for(let j=0;j<3;j++)assert.ok(Math.abs(q.arms[a][j]-prev.arms[a][j])<.2);
   assert.ok(q.stance.brace>=0&&q.stance.brace<=1&&Math.abs(q.stance.weightShift)<=.65);
   prev=q;
  }
  assert.deepEqual(prev,style());assert.deepEqual(style([attack(w,'recovery')]),style());
  assert.deepEqual(style([attack(w,'follow-through',.5)],0,true),style());
 }
});
test('live composition keeps real release cue, roots and clearance with concurrent attack and mutation',()=>{
 let state=null;
 const input={heading:0,progression:{spit:2,slappy:2,level:3},gait:{moving:true},bounce:1,dt:1/60};
 for(let i=0;i<=30;i++){
  const u=i/30,time=2+i/60,phase=i===0?'active':i===30?'recovery':'follow-through';
  const frame={...input,time,progression:i<12?input.progression:{...input.progression,level:4,spit:3},animation:{attacks:[attack('slappy',phase,u),{...attack('spit',phase,u),id:2}]}};
  const p=samplePlayerPresentation(state,frame),d=sampleAnimationDirector(null,{...frame,attacks:frame.animation.attacks}).pose;
  assert.deepEqual(p.animation.cues,d.cues);assert.deepEqual(p.arms.map(a=>a.start),[[-9,25,1],[9,25,1]]);
  for(const a of p.arms)assert.ok(handFloorClearance(a,p.body).bottom>=-1e-8);
  if(i===0)assert.equal(p.animation.cues.slapReach,1);
  if(i===30)assert.equal(p.animation.cues.slapReach,0);
  state=p.state;
 }
});

test('player composition forwards accepted receipt stance without duplicate attack motion',()=>{
 const input={time:2,heading:0,progression:{tendril:1,bone:1,spit:1},animation:{attacks:[]},dt:1/60};
 const receipts=[{id:1,born:2,weapon:'tendril',phase:'release',x:100,y:100,angle:0,radius:128,halfAngle:Math.PI/6,targets:[{id:90,x:110,y:100,hpDamage:2}]}];
 const p=samplePlayerPresentation(null,{...input,evolutionResponse:{receipts}}),q=samplePlayerPresentation(null,input);
 assert.equal(p.combatStyle.stance.brace,.85);assert.ok(p.combatStyle.stance.weightShift>0);
 assert.deepEqual({...p.combatStyle,stance:q.combatStyle.stance},q.combatStyle);
 assert.deepEqual(p.animation.cues,q.animation.cues);
 assert.deepEqual(samplePlayerPresentation(null,{...input,reduced:true,evolutionResponse:{receipts}}).combatStyle.stance,{brace:0,weightShift:0});
 assert.equal(samplePlayerPresentation(null,{...input,animation:undefined,evolutionResponse:{receipts}}).combatStyle,undefined);
});

test('player composition accepts optional Homeostasis telemetry without inventing attacks or stance',()=>{
 const input={time:2,heading:0,progression:{membrane:2,regeneration:2},animation:{attacks:[]},dt:1/60};
 const evolutionResponse={receipts:[],shield:6,maxShield:12,homeostasisRecovery:{total:0,lastStep:0}};
 const a=samplePlayerPresentation(null,{...input,evolutionResponse});
 const next={...input,time:2.02,evolutionResponse:{...evolutionResponse,homeostasisRecovery:{total:.02,lastStep:.02}}};
 const b=samplePlayerPresentation(a.state,next);
 assert.ok(b.evolutionResponse.homeostasisRecovery.weight>0);assert.deepEqual(a.animation.cues,b.animation.cues);
 assert.deepEqual(b.combatStyle.stance,{brace:0,weightShift:0});
 assert.equal(samplePlayerPresentation(a.state,{...next,animation:{attacks:[],paused:true}}).evolutionResponse.homeostasisRecovery,undefined);
});

test('Acid Trail secretion crouch and rebound do not animate Acid Pop organs or invent melee reach',()=>{
 const a=style([attack('acidTrail')]),b=style([attack('acidTrail','follow-through',.46)]);
 assert.ok(a.body.y<0&&a.body.pitch<0&&b.body.y>0&&b.body.pitch>0);
 assert.equal(a.gland,1);assert.equal(a.gut,1);assert.equal(a.jaw,1);
 assert.equal(a.arms[0][0],0);assert.equal(a.arms[1][2],0);
 assert.deepEqual(style([{...attack('acidTrail'),releasedAt:undefined}]),style());
 assert.notDeepEqual(a,style([attack('acid')]));
});
test('actual player presentation routes accepted Acid Trail cue to C without changing Acid Pop or arm roots',()=>{
 const input={time:2,heading:0,progression:{acidTrail:1,acid:1,level:2},animation:{attacks:[attack('acidTrail')]},dt:1/60};
 const p=samplePlayerPresentation(null,input),q=samplePlayerPresentation(null,{...input,animation:{attacks:[]}});
 assert.equal(p.animation.cues.acidTrailRelease,1);assert.equal(p.animation.cues.bubbleRelease,0);
 assert.deepEqual(p.attack.gut,q.attack.gut);
 assert.deepEqual(p.arms.map(a=>a.start),q.arms.map(a=>a.start));
 assert.ok(p.body.y<q.body.y);
 const reduced=samplePlayerPresentation(null,{...input,reduced:true});assert.equal(reduced.animation.cues.acidTrailRelease,0);
});

test('Parasite primary ejection is actor-local, mirrored and distinct from all other weapon channels',()=>{
 const right=style([attack('parasiteSeeds','active',0,Math.PI/2)]),left=style([attack('parasiteSeeds','active',0,-Math.PI/2)]),front=style([attack('parasiteSeeds')]);
 assert.ok(right.body.roll>0&&left.body.roll<0&&front.body.pitch>0);near(right.body.roll,-left.body.roll);
 near(right.body.pitch,0);near(front.body.roll,0);near(style([attack('parasiteSeeds','active',0,Math.PI)],Math.PI/2).body.roll,right.body.roll);
 assert.equal(right.gland,1);assert.equal(right.gut,1);assert.equal(right.jaw,1);assert.equal(right.arms[1][2],0);
 assert.deepEqual(style([{...attack('parasiteSeeds'),releasedAt:undefined}]),style());assert.deepEqual(style([{...attack('parasiteSeeds'),heading:NaN}]),style());
});
test('actual player composition keeps Parasite Seeds independent from other organs and core attack geometry',()=>{
 const input={time:2,heading:0,progression:{parasiteSeeds:1,acidTrail:1,level:2},animation:{attacks:[attack('parasiteSeeds')]},dt:1/60};
 const p=samplePlayerPresentation(null,input),q=samplePlayerPresentation(null,{...input,animation:{attacks:[]}});
 assert.equal(p.animation.cues.parasiteSeedsRelease,1);assert.equal(p.animation.cues.acidTrailRelease,0);
 assert.deepEqual(p.attack.gut,q.attack.gut);assert.deepEqual(p.attack.gland,q.attack.gland);
 assert.deepEqual(p.arms.map(a=>a.start),q.arms.map(a=>a.start));assert.ok(p.body.pitch>q.body.pitch);
 assert.equal(samplePlayerPresentation(null,{...input,reduced:true}).animation.cues.parasiteSeedsRelease,0);
});

test('Toxic Glands radial exhalation is symmetric, independent of aim and existing organs',()=>{
 const a=style([attack('toxicGlands')]),b=style([attack('toxicGlands','follow-through',.48)]);
 assert.ok(a.body.y<0&&b.body.y>0);assert.equal(a.body.roll,0);assert.equal(a.stance.weightShift,0);
 assert.deepEqual(style([attack('toxicGlands','active',0,Math.PI/2)],Math.PI),a);
 assert.equal(a.gland,1);assert.equal(a.gut,1);assert.equal(a.jaw,1);assert.equal(a.arms[0][0],0);assert.equal(a.arms[1][2],0);
 assert.notDeepEqual(a,style([attack('acidTrail')]));
 assert.deepEqual(style([{...attack('toxicGlands'),releasedAt:undefined}]),style());
});
test('actual player composition routes Toxic Glands release without triggering other organ cues',()=>{
 const input={time:2,heading:0,progression:{toxicGlands:1,acidTrail:1,parasiteSeeds:1,level:2},animation:{attacks:[attack('toxicGlands')]},dt:1/60};
 const p=samplePlayerPresentation(null,input),q=samplePlayerPresentation(null,{...input,animation:{attacks:[]}});
 assert.equal(p.animation.cues.toxicGlandsRelease,1);assert.equal(p.animation.cues.acidTrailRelease,0);assert.equal(p.animation.cues.parasiteSeedsRelease,0);
 assert.deepEqual(p.attack.gut,q.attack.gut);assert.deepEqual(p.attack.gland,q.attack.gland);
 assert.deepEqual(p.arms.map(a=>a.start),q.arms.map(a=>a.start));assert.ok(p.body.y<q.body.y);
 assert.equal(samplePlayerPresentation(null,{...input,reduced:true}).animation.cues.toxicGlandsRelease,0);
});

test('Bioelectric Horn sharp recoil mirrors accepted aim and leaves other organ channels untouched',()=>{
 const r=style([attack('bioelectricHorn','active',0,Math.PI/2)]),l=style([attack('bioelectricHorn','active',0,-Math.PI/2)]),front=style([attack('bioelectricHorn')]);
 assert.ok(r.body.roll>0&&l.body.roll<0&&front.body.pitch<0);near(r.body.roll,-l.body.roll);near(front.body.roll,0);
 assert.ok(style([attack('bioelectricHorn','follow-through',.30)]).body.pitch>0);
 assert.equal(r.gland,1);assert.equal(r.gut,1);assert.equal(r.jaw,1);assert.equal(r.arms[1][2],0);
 assert.deepEqual(style([{...attack('bioelectricHorn'),releasedAt:undefined}]),style());
});
test('actual player composition routes Horn independent of Wiring, and preserves contact-only Chitin',()=>{
 const input={time:2,heading:0,progression:{bioelectricHorn:1,wiring:1,chitinBlades:1,level:2},animation:{attacks:[attack('bioelectricHorn')]},dt:1/60};
 const p=samplePlayerPresentation(null,input),q=samplePlayerPresentation(null,{...input,animation:{attacks:[]}});
 assert.equal(p.animation.cues.bioelectricHornRelease,1);assert.equal(p.animation.cues.electricRelease,0);
 assert.deepEqual(p.attack.antenna,q.attack.antenna);assert.deepEqual(p.arms.map(a=>a.start),q.arms.map(a=>a.start));
 assert.ok(p.body.pitch<q.body.pitch);assert.equal(p.chitinResponse,undefined);
});
