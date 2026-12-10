import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleAnimationDirector as sample} from './animation/director.mjs';
const attack=(id,weapon,phase='active',progress=0,heading=0)=>({id,weapon,phase,progress,heading});
const input=(extra={})=>({time:1,heading:0,progression:{spit:1,slappy:1,bubble:1,wiring:1,shock:1,slobber:1,acid:1,handshake:1},...extra});
test('idle and locomotion are separate, finite, and deterministic',()=>{const a=sample(null,input());assert.equal(a.pose.primary,'idle');assert.deepEqual(a,sample(null,input()));const b=sample(a.state,input({time:1.05,gait:{moving:true},bounce:3,gaitRoll:.1,heading:.2}));assert.equal(b.pose.primary,'locomotion');assert.equal(b.pose.body.y,3);assert.ok(Math.abs(b.pose.body.roll)<=.22);});
test('explicit anticipation, active, follow-through and recovery never infer a release',()=>{let s=null;for(const [phase,progress,charge,release] of [['anticipation',1,1,0],['active',0,0,1],['follow-through',0,0,.75],['recovery',0,0,0],['interrupted',0,0,0]]){const r=sample(s,input({attacks:[attack(4,'spit',phase,progress)]}));assert.equal(r.pose.cues.spitCharge,charge);assert.equal(r.pose.cues.spitRelease,release);s=r.state;}assert.equal(sample(s,input()).pose.cues.spitRelease,0);});
test('all eight styles route only their appropriate pose channels',()=>{for(const [weapon,key] of [['spit','spitRelease'],['slappy','slapReach'],['bubble','bubbleRelease'],['wiring','electricRelease'],['shock','bubbleRelease'],['slobber','slapReach'],['acid','bubbleRelease'],['handshake','slapReach']]){const a=sample(null,input({attacks:[attack(1,weapon)]})).pose;assert.equal(a.cues[key],1,weapon);assert.equal(a.attacks[0].id,1);if(weapon==='shock')assert.equal(a.cues.electricRelease,0);if(weapon==='handshake')assert.equal(a.cues.electricRelease,1);}});
test('mixed attacks preserve identity and use bounded max rather than duplicate addition',()=>{const a=sample(null,input({attacks:[attack(9,'handshake','active',0,.7),attack(2,'acid')]})).pose;assert.deepEqual(a.attacks.map(x=>x.id),[2,9]);assert.equal(a.cues.slapWorldHeading,.7);assert.equal(a.cues.slapReach,1);assert.equal(a.cues.bubbleRelease,1);assert.equal(a.cues.electricRelease,1);assert.ok(Object.isFrozen(a.attacks[0]));});
test('unknown, absent and unowned attacks never create a pose release',()=>{for(const attacks of [[attack(1,'future')],[attack(1,'spit','invalid')],[attack(1,'spit','active',NaN)],[attack(1,'spit'),attack(1,'bubble')],[attack(1,'spit'),attack(2,'spit')]])assert.equal(sample(null,input({attacks})).pose.attacks.length,0);assert.equal(sample(null,input({progression:{},attacks:[attack(1,'spit')]})).pose.cues.spitRelease,0);});
test('pause freezes cosmetic state; resume uses actual phase and reset clears stale state',()=>{const a=sample(null,input({attacks:[attack(1,'spit','anticipation',.5)]}));const b=sample(a.state,input({time:1.05,paused:true,attacks:[attack(1,'spit')]}));assert.equal(b.state,a.state);const c=sample(b.state,input({time:1.06,attacks:[attack(1,'spit')]}));assert.equal(c.pose.cues.spitRelease,1);assert.equal(sample(c.state,input({time:0,reset:true})).pose.cues.spitRelease,0);});
test('hit reacts only to an actual recent player impact and duplicate ID does not restart',()=>{const hit={id:8,target:-1,born:1,amount:12,dx:1,dy:0};const a=sample(null,input({hit}));assert.equal(a.pose.primary,'hit-react');assert.equal(a.pose.hitWeight,1);const b=sample(a.state,input({time:1.11,hit}));assert.ok(b.pose.hitWeight<.51);const c=sample(b.state,input({time:1.23,hit}));assert.equal(c.pose.hitId,null);for(const h of [{...hit,target:5},{...hit,born:2},{...hit,amount:0}])assert.equal(sample(null,input({hit:h})).pose.hitId,null);});
test('defeat and confirmed victory override all attacks even when paused; reduced motion retains phase identity',()=>{const a=sample(null,input({attacks:[attack(1,'spit')]}));for(const terminal of [{defeated:true},{runPhase:'victory',runOutcome:'victory'},{runPhase:'settlement'}]){const r=sample(a.state,input({...terminal,paused:true,attacks:[attack(1,'spit')]}));assert.equal(r.pose.cues.spitRelease,0);assert.equal(r.pose.attacks.length,0);assert.deepEqual(r.pose.body,{y:0,pitch:0,roll:0});}const r=sample(a.state,input({reduced:true,attacks:[attack(1,'spit')]}));assert.equal(r.pose.primary,'active');assert.equal(r.pose.attacks[0].id,1);assert.equal(r.pose.cues.spitRelease,0);});
test('same-time samples preserve turning and never age impact or attack phase',()=>{const a=sample(null,input());const b=sample(a.state,input({time:1.05,heading:Math.PI-.01}));const c=sample(b.state,input({time:1.05,heading:Math.PI-.01}));assert.deepEqual(c,b);const d=sample(b.state,input({time:1.1,heading:-Math.PI+.01}));assert.ok(Math.abs(d.state.turn)<1);});

test('Acid Trail accepts only an installed real deposit; independent of Acid Pop and other release cues',()=>{
 const progression={acidTrail:1,acid:1};
 const a={id:20,weapon:'acidTrail',phase:'active',progress:0,releasedAt:1};
 const frame={progression,attacks:[a]};
 const p=sample(null,input(frame)).pose;
 assert.equal(p.cues.acidTrailRelease,1);assert.equal(p.cues.bubbleRelease,0);assert.equal(p.cues.spitRelease,0);assert.equal(p.attacks[0].heading,null);
 const mixed=sample(null,input({progression,attacks:[a,attack(21,'acid')]})).pose;
 assert.equal(mixed.cues.acidTrailRelease,1);assert.equal(mixed.cues.bubbleRelease,1);
 for(const bad of [{...a,releasedAt:undefined},{...a,releasedAt:2},{...a,phase:'anticipation'},{...a,progress:NaN}]){
  const q=sample(null,input({progression,attacks:[bad]})).pose;assert.equal(q.cues.acidTrailRelease,0);assert.equal(q.attacks.length,0);
 }
 for(const rank of [0,-1,1.5,6,NaN])assert.equal(sample(null,input({progression:{acidTrail:rank},attacks:[a]})).pose.attacks.length,0);
 assert.equal(sample(null,input()).pose.cues.acidTrailRelease,undefined);
});
test('Acid Trail uses actual post-release decay and clears through pause removal, reduced motion and terminal',()=>{
 const progression={acidTrail:3},a={id:1,weapon:'acidTrail',phase:'active',progress:0,releasedAt:1};
 const start=sample(null,input({progression,attacks:[a]}));
 const paused=sample(start.state,input({progression,paused:true,attacks:[]}));assert.equal(paused.state,start.state);
 const later=sample(start.state,input({time:1.15,progression,attacks:[{...a,phase:'follow-through',progress:.5}]}));
 assert.equal(later.pose.cues.acidTrailRelease,.5);
 for(const extra of [{reduced:true},{defeated:true},{runPhase:'victory'},{runPhase:'settlement'}])assert.equal(sample(later.state,input({time:1.15,progression,attacks:[a],...extra})).pose.cues.acidTrailRelease,0);
 const retired=sample(later.state,input({time:1.15,progression:{},paused:true,attacks:[a]}));assert.equal(retired.pose.attacks.length,0);assert.equal(retired.pose.cues.acidTrailRelease,undefined);
 assert.equal(sample(later.state,input({time:1.31,progression,attacks:[{...a,phase:'recovery',progress:.2}]})).pose.cues.acidTrailRelease,0);
 assert.equal(sample(later.state,input({time:0,progression,reset:true,attacks:[]})).pose.cues.acidTrailRelease,0);
});

test('Parasite Seeds accepts only real primary cast with finite heading and installed rank; no inferred infection or detonation',()=>{
 const progression={parasiteSeeds:1,acidTrail:1,spit:1};
 const cast={id:31,weapon:'parasiteSeeds',phase:'active',progress:0,releasedAt:1,heading:Math.PI/2};
 const p=sample(null,input({progression,attacks:[cast]})).pose;
 assert.equal(p.cues.parasiteSeedsRelease,1);assert.equal(p.cues.acidTrailRelease,0);assert.equal(p.cues.spitRelease,0);assert.equal(p.attacks[0].heading,Math.PI/2);
 for(const bad of [{...cast,heading:undefined},{...cast,heading:NaN},{...cast,releasedAt:undefined},{...cast,releasedAt:2},{...cast,phase:'anticipation'}]){
  const q=sample(null,input({progression,attacks:[bad]})).pose;assert.equal(q.cues.parasiteSeedsRelease,0);assert.equal(q.attacks.length,0);
 }
 for(const rank of [0,-1,1.5,6,NaN])assert.equal(sample(null,input({progression:{parasiteSeeds:rank},attacks:[cast]})).pose.attacks.length,0);
 const q=sample(null,input({progression,parasiteSeedSnapshots:[{id:1,generation:1}],parasiteCues:[{id:1,hpDamage:20}]})).pose;
 assert.equal(q.cues.parasiteSeedsRelease,0);assert.equal(sample(null,input()).pose.cues.parasiteSeedsRelease,undefined);
});
test('Parasite Seeds uses accepted release decay and preserves independent simultaneous direct weapons',()=>{
 const progression={parasiteSeeds:3,acidTrail:2},a={id:1,weapon:'parasiteSeeds',phase:'active',progress:0,releasedAt:1,heading:0},b={id:2,weapon:'acidTrail',phase:'active',progress:0,releasedAt:1};
 const start=sample(null,input({progression,attacks:[a,b]}));
 assert.equal(start.pose.cues.parasiteSeedsRelease,1);assert.equal(start.pose.cues.acidTrailRelease,1);
 assert.equal(sample(start.state,input({progression,paused:true,attacks:[]})).state,start.state);
 const next=sample(start.state,input({time:1.15,progression,attacks:[{...a,phase:'follow-through',progress:.5}]}));
 assert.equal(next.pose.cues.parasiteSeedsRelease,.5);assert.equal(next.pose.cues.acidTrailRelease,0);
 for(const extra of [{reduced:true},{defeated:true},{runPhase:'victory'}])assert.equal(sample(next.state,input({time:1.15,progression,attacks:[a],...extra})).pose.cues.parasiteSeedsRelease,0);
 assert.equal(sample(next.state,input({time:1.15,progression:{acidTrail:2},paused:true,attacks:[]})).pose.cues.parasiteSeedsRelease,undefined);
 assert.equal(sample(next.state,input({time:1.31,progression,attacks:[{...a,phase:'recovery',progress:0}]})).pose.cues.parasiteSeedsRelease,0);
});

test('Toxic Glands requires actual accepted radial pulse, not exposure ticks, held rank, or speculative windup',()=>{
 const progression={toxicGlands:1,acidTrail:1,parasiteSeeds:1};
 const cast={id:41,weapon:'toxicGlands',phase:'active',progress:0,releasedAt:1};
 const p=sample(null,input({progression,attacks:[cast]})).pose;
 assert.equal(p.cues.toxicGlandsRelease,1);assert.equal(p.cues.acidTrailRelease,0);assert.equal(p.cues.parasiteSeedsRelease,0);
 assert.equal(p.attacks[0].heading,null);assert.equal(p.cues.bubbleRelease,0);
 for(const bad of [{...cast,releasedAt:undefined},{...cast,releasedAt:2},{...cast,phase:'anticipation'},{...cast,progress:NaN}]){
  const q=sample(null,input({progression,attacks:[bad]})).pose;assert.equal(q.cues.toxicGlandsRelease,0);assert.equal(q.attacks.length,0);
 }
 for(const rank of [0,-1,1.5,6,NaN])assert.equal(sample(null,input({progression:{toxicGlands:rank},attacks:[cast]})).pose.attacks.length,0);
 assert.equal(sample(null,input({progression,toxicExposureSnapshots:[{id:1,ticksLeft:2}],toxicCues:[{id:1,targetIds:[90]}]})).pose.cues.toxicGlandsRelease,0);
 assert.equal(sample(null,input()).pose.cues.toxicGlandsRelease,undefined);
});
test('Toxic Glands follows core release envelope and remains independent in mixed direct weapons',()=>{
 const progression={toxicGlands:3,acidTrail:2,parasiteSeeds:1};
 const a={id:1,weapon:'toxicGlands',phase:'active',progress:0,releasedAt:1};
 const b={...a,id:2,weapon:'acidTrail'},c={...a,id:3,weapon:'parasiteSeeds',heading:0};
 const start=sample(null,input({progression,attacks:[a,b,c]}));
 for(const w of ['toxicGlands','acidTrail','parasiteSeeds'])assert.equal(start.pose.cues[w+'Release'],1);
 assert.equal(sample(start.state,input({progression,paused:true,attacks:[]})).state,start.state);
 const q=sample(start.state,input({time:1.17,progression,attacks:[{...a,phase:'follow-through',progress:.5}]}));
 assert.equal(q.pose.cues.toxicGlandsRelease,.5);assert.equal(q.pose.cues.acidTrailRelease,0);
 for(const extra of [{reduced:true},{defeated:true},{runPhase:'victory'},{runPhase:'settlement'}])assert.equal(sample(q.state,input({time:1.17,progression,attacks:[a],...extra})).pose.cues.toxicGlandsRelease,0);
 assert.equal(sample(q.state,input({time:1.17,progression:{acidTrail:2},paused:true,attacks:[]})).pose.cues.toxicGlandsRelease,undefined);
 assert.equal(sample(q.state,input({time:1.36,progression,attacks:[{...a,phase:'recovery'}]})).pose.cues.toxicGlandsRelease,0);
});

test('Bioelectric Horn requires real aimed discharge and does not activate legacy electric or other direct channels',()=>{
 const progression={bioelectricHorn:1,wiring:1,toxicGlands:1},a={id:51,weapon:'bioelectricHorn',phase:'active',progress:0,releasedAt:1,heading:Math.PI/2};
 const p=sample(null,input({progression,attacks:[a]})).pose;
 assert.equal(p.cues.bioelectricHornRelease,1);assert.equal(p.cues.electricRelease,0);assert.equal(p.cues.toxicGlandsRelease,0);
 for(const bad of [{...a,heading:undefined},{...a,heading:NaN},{...a,releasedAt:undefined},{...a,releasedAt:2},{...a,phase:'anticipation'}]){
  const q=sample(null,input({progression,attacks:[bad]})).pose;assert.equal(q.cues.bioelectricHornRelease,0);assert.equal(q.attacks.length,0);
 }
 assert.equal(sample(null,input({progression,attacks:[{...a,phase:'follow-through',progress:.5}]})).pose.cues.bioelectricHornRelease,.5);
 assert.equal(sample(null,input({progression,attacks:[{...a,phase:'recovery'}]})).pose.cues.bioelectricHornRelease,0);
 assert.equal(sample(null,input({progression,reduced:true,attacks:[a]})).pose.cues.bioelectricHornRelease,0);
 assert.equal(sample(null,input({progression,runPhase:'victory',attacks:[a]})).pose.cues.bioelectricHornRelease,0);
});

test('paused committed direct rank changes refresh optional cue topology without replaying or advancing motion',()=>{
 const progression={spit:1,acidTrail:1};
 const a=sample(null,input({progression,attacks:[attack(1,'spit')]}));
 const p={spit:1,bioelectricHorn:1};
 const b=sample(a.state,input({progression:p,paused:true,time:1.04,attacks:[{id:2,weapon:'bioelectricHorn',phase:'active',progress:0,releasedAt:1,heading:0}]}));
 assert.equal(b.state.time,a.state.time);assert.equal(b.pose.body,a.pose.body);assert.equal(b.pose.attacks,a.pose.attacks);
 assert.equal(b.pose.cues.spitRelease,1);assert.equal(b.pose.cues.acidTrailRelease,undefined);assert.equal(b.pose.cues.bioelectricHornRelease,0);
 assert.equal(a.pose.cues.acidTrailRelease,0);assert.equal(a.pose.cues.bioelectricHornRelease,undefined);
 assert.ok(Object.isFrozen(b.pose.cues));assert.equal(sample(b.state,input({progression:p,paused:true})).state,b.state);
 const c=sample(b.state,input({time:1.05,progression:p,attacks:[{id:2,weapon:'bioelectricHorn',phase:'active',progress:0,releasedAt:1.05,heading:0}]}));
 assert.equal(c.pose.cues.bioelectricHornRelease,1);assert.equal(c.pose.cues.spitRelease,0);
});
test('paused topology refresh preserves reduced motion and does not infer release for newly installed direct weapons',()=>{
 const progression={acidTrail:1};
 const a=sample(null,input({progression,reduced:true,attacks:[]}));
 const p={acidTrail:1,parasiteSeeds:2,toxicGlands:3,bioelectricHorn:4,chitinBlades:1};
 const b=sample(a.state,input({progression:p,reduced:true,paused:true}));
 for(const w of ['acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn'])assert.equal(b.pose.cues[w+'Release'],0);
 assert.equal(b.pose.cues.chitinBladesRelease,undefined);
 assert.deepEqual(b.pose.body,a.pose.body);assert.equal(b.pose.attacks,a.pose.attacks);
 const c=sample(b.state,input({progression:{acidTrail:NaN,toxicGlands:6},reduced:true,paused:true}));
 for(const w of ['acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn'])assert.equal(c.pose.cues[w+'Release'],undefined);
});

test('observed locomotion adds bounded directional lean without changing accepted attack aim, phase or root',()=>{
 const a=sample(null,input({gait:{x:100,y:100,t:1,moving:false}}));
 const frame=input({time:1.05,heading:0,gait:{x:106,y:100,t:1.05,moving:true},attacks:[attack(2,'spit')]});
 const b=sample(a.state,frame),q=sample(a.state,{...frame,gait:{moving:true}});
 assert.ok(b.pose.body.roll<q.pose.body.roll);assert.equal(b.pose.heading,q.pose.heading);
 assert.deepEqual(b.pose.attacks,q.pose.attacks);assert.deepEqual(b.pose.cues,q.pose.cues);assert.equal(b.pose.body.y,q.pose.body.y);
 assert.equal(sample(b.state,{...frame,paused:true}).state,b.state);
 assert.deepEqual(sample(b.state,{...frame,reduced:true}).pose.body,{y:0,pitch:0,roll:0});
});

test('simultaneous melee aim follows actual release rather than another windup',()=>{
 const release=attack(1,'slappy','active',0,.25),wind=attack(2,'handshake','anticipation',1,2);
 const p=sample(null,input({attacks:[release,wind]})).pose;
 assert.equal(p.cues.slapWorldHeading,.25);assert.equal(p.cues.slapReach,1);assert.equal(p.cues.slapCharge,1);
 assert.deepEqual(p,sample(null,input({attacks:[wind,release]})).pose);
});
test('equal melee releases choose newest identity and clear on interruption',()=>{
 const old={...attack(4,'slappy','active',0,.2),releasedAt:1};
 const fresh={...attack(5,'handshake','active',0,1.2),releasedAt:1};
 const a=sample(null,input({attacks:[fresh,old]}));assert.equal(a.pose.cues.slapWorldHeading,1.2);
 const b=sample(a.state,input({attacks:[old,{...fresh,phase:'interrupted'}]}));
 assert.equal(b.pose.cues.slapWorldHeading,.2);
 const c=sample(b.state,input({attacks:[{...old,phase:'interrupted'}]}));
 assert.equal(c.pose.cues.slapWorldHeading,0);assert.equal(c.pose.cues.slapReach,0);
});
