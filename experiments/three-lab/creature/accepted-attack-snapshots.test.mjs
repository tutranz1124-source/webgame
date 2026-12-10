import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAYER_ATTACK_IDS,sampleAnimationDirector as sample} from './animation/director.mjs';
import {COMBAT_STYLE_IDS,sampleCombatStyle as style} from './animation/combat-styles.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const attack=(id,weapon,phase='active',progress=0,extra={})=>({id,weapon,phase,progress,heading:Math.PI/2,releasedAt:2,...extra});
const base={time:2,heading:0,progression:Object.fromEntries(PLAYER_ATTACK_IDS.map(k=>[k,1]))};
const run=(attacks,extra={},old=null)=>sample(old,{...base,attacks,...extra});
test('all seventeen accepted IDs retained; twelve authored styles and five receipt-only weapons remain separate',()=>{
 const expected=['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone','acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn'];
 assert.deepEqual(PLAYER_ATTACK_IDS,expected);
 const attacks=expected.map((w,i)=>attack(i+1,w));
 const a=run(attacks).pose,legacy=run(attacks.filter(x=>COMBAT_STYLE_IDS.includes(x.weapon))).pose;
 assert.deepEqual(a.attacks.map(x=>x.weapon),expected);assert.deepEqual(a.cues,legacy.cues);
 assert.equal(a.cues.acidTrailRelease,1);assert.equal(a.cues.parasiteSeedsRelease,1);assert.equal(a.cues.toxicGlandsRelease,1);assert.equal(a.cues.bioelectricHornRelease,1);
 assert.deepEqual(style(a.attacks),style(legacy.attacks));assert.ok(style(a.attacks).stance.brace>0);
 assert.ok(a.attacks.every(x=>x.releasedAt===2&&Object.isFrozen(x)));
 const g08=run(attacks.filter(x=>!COMBAT_STYLE_IDS.includes(x.weapon))).pose;
 assert.deepEqual(g08.attacks.map(x=>x.weapon),['neural','kinetic','fortress','tendril','bone']);
 assert.deepEqual(g08.cues,run([]).pose.cues);assert.deepEqual(style(g08.attacks),style([]));
});
test('accepted active contact immediately reaches peak and skips no contact pose when active frame missed',()=>{
 for(const weapon of COMBAT_STYLE_IDS){
  const a=run([attack(1,weapon)]).pose,b=run([attack(1,weapon,'active',.95)]).pose;
  const c=run([attack(1,weapon,'follow-through',0)],{time:2.02}).pose;
  assert.deepEqual(a.cues,b.cues);assert.deepEqual(a.cues,c.cues);
  assert.deepEqual(style(a.attacks),style(b.attacks));assert.deepEqual(style(a.attacks),style(c.attacks));
  assert.notDeepEqual(style(a.attacks),style([]));
  const end=run([attack(1,weapon,'follow-through',1)],{time:2.25}).pose,rec=run([attack(1,weapon,'recovery',0)],{time:2.25}).pose;
  assert.deepEqual(style(end.attacks),style([]));assert.deepEqual(style(rec.attacks),style([]));
  assert.deepEqual(end.cues,run([]).pose.cues);assert.deepEqual(rec.cues,end.cues);
 }
});
test('actual release snapshots reject future/malformed time, anticipation and duplicate identities',()=>{
 for(const a of [attack(1,'spit','active',0,{releasedAt:3}),attack(1,'spit','active',0,{releasedAt:NaN}),attack(1,'spit','active',0,{releasedAt:-1}),attack(1,'spit','anticipation')])assert.equal(run([a]).pose.attacks.length,0);
 assert.equal(run([attack(1,'spit'),attack(1,'neural')]).pose.attacks.length,0);
 assert.equal(run([attack(1,'bone'),attack(2,'bone')]).pose.attacks.length,0);
});
test('pause, consumed ranks, reduced motion and terminal preserve real snapshot semantics',()=>{
 const a=run([attack(1,'spit'),attack(2,'bone')]);
 const b=run([],{paused:true,time:2,progression:{bone:1}},a.state);
 assert.deepEqual(b.pose.attacks.map(x=>x.weapon),['bone']);assert.equal(b.pose.cues.spitRelease,0);
 const r=run([attack(2,'bone')],{reduced:true});assert.equal(r.pose.attacks.length,1);assert.deepEqual(style(r.pose.attacks,0,true),style([]));
 assert.equal(run([attack(2,'bone')],{runPhase:'victory'},a.state).pose.attacks.length,0);
 assert.equal(run([],{time:0,reset:true},a.state).pose.attacks.length,0);
});
test('composed new weapon snapshots never double receipt response or fabricate a release',()=>{
 const data={time:2,dt:1/60,heading:0,progression:{spit:3,kinetic:3,bone:3},gait:{moving:false},animation:{attacks:[attack(1,'spit')]},fusionResponse:{kineticCharge:0,receipts:[{id:1,born:2,x:600,y:600,weapon:'kinetic',phase:'release',angle:0,radius:102,charge:1}]},evolutionResponse:{receipts:[{id:1,born:2,x:600,y:600,weapon:'bone',phase:'release',angle:0,radius:96,halfAngle:Math.PI,targets:[{id:4,x:630,y:600,hpDamage:8}]}]}};
 const a=samplePlayerPresentation(null,data),b=samplePlayerPresentation(null,{...data,animation:{attacks:[attack(1,'spit'),attack(2,'kinetic'),attack(3,'bone')]}});
 assert.equal(b.animation.attacks.length,3);for(const k of ['attack','body','arms','combatStyle','fusionResponse','evolutionResponse'])assert.deepEqual(a[k],b[k]);
 const quiet=samplePlayerPresentation(null,{...data,animation:{attacks:[attack(2,'kinetic'),attack(3,'bone')]},fusionResponse:{kineticCharge:0,receipts:[]},evolutionResponse:{receipts:[]}});
 assert.equal(quiet.fusionResponse.cues.slapReach,0);assert.equal(quiet.evolutionResponse.cues.boneRelease,0);assert.equal(quiet.combatStyle.stance.brace,0);
});
