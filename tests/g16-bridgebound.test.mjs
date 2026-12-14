import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ANCHORS} from '../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../src/core/bridgebound-weapon-roster.ts';
import {WEAPON_SKILL_TRIAL,weaponSkillRules} from '../src/core/bridgebound-weapon-skills.ts';
import {GRAND_CROSSING_BOUNDS,G16_COMBAT,G16_BLESSINGS,g16Reach,g16Mitigation,chooseBlessing,g16WeaponSkillRules} from '../src/core/bridgebound-g16.ts';
const make=(id='warGauntlets',profile='grandCrossing',policy='balanced')=>new BridgeboundRun('test',0,'breach','riposte','viabilityTrial','momentumTrial','none',id,id==='warGauntlets'?'none':'skillTrial',id==='warGauntlets'?'baseline':'midgameTrial',id==='warGauntlets'?'none':'specializationTrial',profile,policy);
const fixture=(run,x,y,hp=36,id=999)=>{
 const a={id,species:'abyssCrawler',hp,position:{x,y},state:'active',stageTick:0,queuedTick:0,anchor:null,attempts:1,attack:null,staggerUntil:100000,staggerUsed:false,burn:null,preferredAnchor:null,siegeOrderId:null,role:'pursuer',flankSign:1,readySince:null};run.actors.push(a);return a;
};
const quiet=run=>{run.nextSpawnTick=100000;return run;};
test('G16 is explicit, preserves legacy shape, and publishes six authoritative mirrored anchors',()=>{
 const a=new BridgeboundRun('same',0,'breach','riposte','viabilityTrial','momentumTrial'),b=new BridgeboundRun('same',0,'breach','riposte','viabilityTrial','momentumTrial','none','warGauntlets','none','baseline','none',null);
 for(let i=0;i<3600;i++){assert.deepEqual(a.step(),b.step());assert.deepEqual(a.snapshot(),b.snapshot());}
 assert.equal(a.snapshot().g16,undefined);
 const s=make().snapshot();assert.deepEqual(s.bounds,GRAND_CROSSING_BOUNDS);assert.equal(s.g16.contractVersion,1);
 assert.equal((s.bounds.maxX-s.bounds.minX)*(s.bounds.maxZ-s.bounds.minZ),96000);
 assert.equal((BRIDGEBOUND_V1.bounds.maxX-BRIDGEBOUND_V1.bounds.minX)*(BRIDGEBOUND_V1.bounds.maxZ-BRIDGEBOUND_V1.bounds.minZ),64400);
 assert.deepEqual(s.g16.anchors.map(a=>a.index),[0,1,2,3,4,5]);
 for(const a of s.g16.anchors){assert.equal(a.landing.x,480+(a.index%3)*120);assert.equal(a.landing.y,a.index<3?518:682);assert.equal(a.edgeZ,a.index<3?500:700);assert.equal(a.floorY,0);assert.equal(a.normal.y,a.index<3?1:-1);}
 assert.equal(BRIDGEBOUND_ANCHORS[0].landing.y,544);
 assert.throws(()=>make('warGauntlets','constructor'),RangeError);
 assert.throws(()=>make('warGauntlets','grandCrossing','bad'),RangeError);
});
test('all six weapons use committed center-distance reach, moving-target whiffs and rear rejection',()=>{
 for(const id of Object.keys(roster)){
  for(const mode of ['edge','outside','rear']){
   const run=quiet(make(id,'spacingOnly')),s=run.snapshot(),reach=s.g16.reach,p=s.player.position;
   const target=fixture(run,p.x+reach,p.y);
   const start=run.step({autoEngage:false}).find(e=>e.kind==='attackStarted'&&e.sourceId===0);
   assert.ok(start,id);assert.equal(start.attack.g16Reach,reach);assert.equal(reach,g16Reach(id,s.weaponRules?.reach??roster[id].reach));
   if(mode==='outside')target.position.x=p.x+reach+0.25;
   if(mode==='rear')target.position.x=p.x-reach;
   let contact;
   for(let i=0;i<200&&!contact;i++)contact=run.step({autoEngage:false}).find(e=>e.kind==='contact'&&e.sourceId===0);
   assert.ok(contact,id+'/'+mode);assert.equal(contact.tick,start.attack.windows[0].tick);
   assert.equal(contact.g16.reach,reach);assert.equal(contact.result==='miss',mode!=='edge');
   if(mode==='edge')assert.ok(contact.hpDamage>0);
   else assert.equal(contact.hpDamage,0);
  }
 }
});
test('expanded radius clamp and motion are fixed-step, no teleport, pause freezes state',()=>{
 const run=quiet(make()),r=BRIDGEBOUND_V1.player.radius;
 for(const [dx,dy,x,y] of [[1,1,840-r,700-r],[-1,-1,360+r,500+r]]){
  for(let i=0;i<350;i++){
   const p=run.snapshot().player.position;run.step({movement:{x:dx,y:dy},autoEngage:false});
   const q=run.snapshot().player;assert.ok(Math.hypot(q.position.x-p.x,q.position.y-p.y)<=2.5+1e-8);
   assert.ok(Math.abs(q.motion.delta.x-(q.position.x-p.x))<1e-8);assert.ok(Math.abs(q.motion.delta.y-(q.position.y-p.y))<1e-8);
  }
  assert.ok(Math.abs(run.snapshot().player.position.x-x)<1e-8);assert.ok(Math.abs(run.snapshot().player.position.y-y)<1e-8);
  // Holding outward intent at a fully clamped corner must not rotate into a reverse step.
  for(let i=0;i<30;i++){
   run.step({movement:{x:dx,y:dy},autoEngage:false});const q=run.snapshot().player;
   assert.deepEqual(q.position,{x,y});assert.deepEqual(q.motion.delta,{x:0,y:0});
  }
 }
 run.setPaused(true);const p=run.snapshot();for(let i=0;i<100;i++)assert.deepEqual(run.step({movement:{x:1,y:0}}),[]);assert.deepEqual(run.snapshot(),p);
});
test('manual blessing tokens, exact interval, expiry fallback, healing cap and no XP grants',()=>{
 const run=quiet(make('warGauntlets','blessingOnly','manual'));
 for(let i=0;i<1499;i++)assert.ok(!run.step().some(e=>e.kind.startsWith('blessing')));
 const e=run.step({blessing:{runId:'test',sequence:1,choice:'vitality'}});assert.equal(e.filter(e=>e.kind==='blessingOffered').length,1);assert.equal(e.filter(e=>e.kind==='blessingChosen').length,0);
 assert.equal(run.snapshot().g16.blessings.offer.expiresTick,1740);
 run.setPaused(true);const paused=run.snapshot();assert.deepEqual(run.step({blessing:{runId:'test',sequence:1,choice:'vitality'}}),[]);assert.deepEqual(run.snapshot(),paused);run.setPaused(false);
 assert.equal(run.step({blessing:{runId:'wrong',sequence:1,choice:'vitality'}}).length,0);
 assert.equal(run.step({blessing:{runId:'test',sequence:2,choice:'vitality'}}).length,0);
 run.hero.hp=90; // controlled boundary fixture, not a natural balance run
 const heal=run.step({blessing:{runId:'test',sequence:1,choice:'vitality'}}).find(e=>e.kind==='blessingChosen');
 assert.equal(heal.hpBefore,90);assert.equal(heal.hpAfter,100);assert.equal(heal.requestedHeal,25);assert.equal(heal.actualHeal,10);
 assert.ok(!run.step({blessing:{runId:'test',sequence:1,choice:'fury'}}).some(e=>e.kind==='blessingChosen'));
 let second,third,expired;
 while(run.snapshot().tick<4500){
  for(const e of run.step()){
   if(e.kind==='blessingOffered'&&e.offer.sequence===2)second=e;
   if(e.kind==='blessingOffered'&&e.offer.sequence===3)third=e;
   if(e.kind==='blessingChosen'&&e.sequence===2)expired=e;
  }
 }
 assert.equal(second.tick,3000);assert.equal(expired.tick,3240);assert.equal(expired.source,'expiry');assert.equal(third.tick,4500);assert.equal(run.snapshot().xp,0);
});
test('Fury is committed at attack start and persists through expiry only for that attack',()=>{
 const run=quiet(make('warGauntlets','blessingOnly','manual'));
 for(let i=0;i<1500;i++)run.step();
 const chosen=run.step({blessing:{runId:'test',sequence:1,choice:'fury'}}).find(e=>e.kind==='blessingChosen');assert.equal(chosen.buff.endTick,2221);
 while(run.snapshot().tick<2210)run.step();
 const p=run.snapshot().player.position;fixture(run,p.x+30,p.y);
 const a=run.step().find(e=>e.kind==='attackStarted'&&e.sourceId===0);assert.equal(a.attack.g16Fury,true);
 let contact;while(!contact)contact=run.step().find(e=>e.kind==='contact'&&e.sourceId===0);
 assert.ok(contact.tick>=2221);assert.equal(contact.g16.furyBonus,5);assert.equal(contact.hpDamage,25);
 assert.equal(run.snapshot().g16.blessings.buff,null);
});
test('guard and Fortitude cap plus grace retain positive HP damage; terminal beats due heal',()=>{
 for(let raw=1;raw<=32;raw++)for(let guard=0;guard<raw;guard++)for(let earth=0;earth<raw-guard;earth++){
  const x=g16Mitigation(raw,guard,earth,true,true);
  assert.ok(raw-guard-earth-x.blessingMitigation-x.graceMitigation>=1);
  if(x.blessingMitigation>0)assert.ok(guard+earth+x.blessingMitigation<=Math.floor(raw*.6));
 }
 assert.deepEqual(g16Mitigation(8,0,0,true,true),{blessingMitigation:2,graceMitigation:3});
 assert.equal(chooseBlessing('balanced',65,false),'vitality');assert.equal(chooseBlessing('balanced',90,true),'fortitude');assert.equal(chooseBlessing('aggressive',26,true),'fury');assert.equal(chooseBlessing('aggressive',25,false),'vitality');
 const run=quiet(make());run.tick=1499;run.hero.hp=1;
 const p=run.snapshot().player.position,a=fixture(run,p.x+28,p.y);
 a.attack={id:999,definitionId:'crawlerBite',targetId:0,startTick:1464,heading:{x:-1,y:0},hand:null,doubleStrike:false,element:null,resonant:false,counterOriginEventId:null,counterLeadTicks:0,g16Ordinary:true};
 const es=run.step();assert.equal(run.snapshot().status,'defeat');assert.equal(es.at(-1).kind,'defeat');assert.ok(!es.some(e=>e.kind.startsWith('blessing')));assert.equal(run.snapshot().g16.blessings.offer,null);
 const s=run.snapshot();assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),s);
});

test('hammer calibration is opt-in, locks reduced starter damage and preserves earned one-shot',()=>{
 const control=quiet(make('warhammer')),trial=quiet(make('warhammer','grandCrossingHammerTrial'));
 assert.equal(control.snapshot().weaponRules.damage,36);
 assert.equal(trial.snapshot().weaponRules.damage,32);
 assert.deepEqual({...trial.snapshot().weaponRules,damage:36},control.snapshot().weaponRules);
 for(const run of [control,trial]){
  const p=run.snapshot().player.position;
  const target=fixture(run,p.x+35,p.y);
  const a=run.step({autoEngage:false}).find(e=>e.kind==='attackStarted'&&e.sourceId===0);
  assert.equal(a.attack.windows[0].damage,run===control?36:32);
  let e;for(let i=0;i<150&&!e;i++)e=run.step({autoEngage:false}).find(e=>e.kind==='contact'&&e.sourceId===0);
  assert.ok(e);assert.equal(e.hpDamage,run===control?36:32);assert.equal(target.hp,run===control?0:4);
 }
 // Explicit controlled boundary: legal purchase must not retime or mutate a prior attack.
 const run=quiet(make('warhammer','grandCrossingHammerTrial'));
 const p=run.snapshot().player.position;fixture(run,p.x+35,p.y);
 const committed=run.step({autoEngage:false}).find(e=>e.kind==='attackStarted'&&e.sourceId===0);
 run.xp=120;
 const es=run.step({autoEngage:false,weaponPurchase:{runId:'test',skillId:'overheadCrush'}});
 assert.ok(es.some(e=>e.kind==='weaponSkillPurchased'));
 assert.equal(run.snapshot().weaponRules.damage,40);
 assert.deepEqual(run.snapshot().player.attack.windows,committed.attack.windows);
 for(const id of Object.keys(roster).filter(id=>id!=='warhammer')){
  const a=make(id),b=make(id,'grandCrossingHammerTrial');
  for(let i=0;i<1800;i++){assert.deepEqual(a.step(),b.step());const x=a.snapshot(),y=b.snapshot();assert.deepEqual(x,{...y,g16:{...y.g16,profile:'grandCrossing'}});}
 }
});

test('profile-aware historical rule factory preserves legal variants, exact old rules and committed hammer damage',()=>{
 let variants=0;
 for(const [id,nodes] of Object.entries(WEAPON_SKILL_TRIAL)){
  for(let mask=0;mask<(1<<nodes.length);mask++){
   const owned=new Set(nodes.filter((_,i)=>mask&(1<<i)).map(n=>n.id));
   if(nodes.some(n=>owned.has(n.id)&&n.requires&&!owned.has(n.requires)))continue;
   for(const opening of ['baseline','starterTrial','midgameTrial']){
    const specs=opening!=='baseline'&&owned.size===nodes.length?[null,'assault','resolve']:[null];
    for(const specialization of specs){
     const base=weaponSkillRules(id,owned,opening,specialization);
     assert.deepEqual(g16WeaponSkillRules(id,owned,opening,specialization,null),base);
     assert.deepEqual(g16WeaponSkillRules(id,owned,opening,specialization,'grandCrossing'),base);
     const calibrated=g16WeaponSkillRules(id,owned,opening,specialization,'grandCrossingHammerTrial');
     assert.deepEqual(calibrated,{...base,damage:base.damage-(id==='warhammer'&&opening!=='baseline'?4:0)});
     assert.ok(Object.isFrozen(calibrated));variants++;
    }
   }
  }
 }
 assert.ok(variants>100);
 assert.throws(()=>g16WeaponSkillRules('warhammer',new Set(),'midgameTrial',null,'bad'),RangeError);
 assert.throws(()=>g16WeaponSkillRules('warhammer',new Set(['crushingMomentum']),'midgameTrial',null,'grandCrossingHammerTrial'),RangeError);
});
