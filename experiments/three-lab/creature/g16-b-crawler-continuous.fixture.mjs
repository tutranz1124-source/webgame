// Cross-owner diagnostic: run only in an isolated checkout of the exact A candidate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {WEAPON_SKILL_TRIAL} from '../../../src/core/bridgebound-weapon-skills.ts';
import {g16WeaponSkillRules} from '../../../src/core/bridgebound-g16.ts';
import {sampleBridgeboundGauntletFrame as gauntlet} from './animation/bridgebound-gauntlet-frame.mjs';
import {sampleArsenalKinematics as arsenal} from './animation/bridgebound-arsenal-kinematics.mjs';
import {sampleBridgeboundCrawler as crawler} from './animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {advanceRenaissanceImpacts as impacts} from './animation/bridgebound-renaissance-impacts.mjs';
import {buildRenaissanceSkillVariants,renaissanceReachEnvelope} from './animation/bridgebound-renaissance-contract.mjs';

const profile='grandCrossingHammerTrial';
const ruleFactory=(id,owned,opening,choice)=>g16WeaponSkillRules(id,owned,opening,choice,profile);
const joints={bodyLift:16,legUpper:15,legLower:16};
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const finiteFrame=f=>[...f.arms,...f.legs].every(l=>[...l.root,...l.joint,...l.end].every(Number.isFinite));

test('G16 calibrated: paired compact vs continuous crawler gait stress',()=>{
 const rows=[],clips=[];
 for(const id of ['warGauntlets','dualBlades','claws','warhammer','chainWhip','spear'])for(const seed of [1,7]){
  const g=id==='warGauntlets',run=new BridgeboundRun('g16-b-stress-'+id+'-'+seed,seed,'breach','riposte','viabilityTrial','momentumTrial','none',id,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial',profile,seed===1?'manual':'survival');
  const variants=g?null:buildRenaissanceSkillVariants({weaponId:id,catalog:WEAPON_SKILL_TRIAL,ruleFactory,opening:'midgameTrial',specializationProfile:'specializationTrial'});
  if(!g)assert.ok(variants?.length);
  let rx=null,ix=null,hero=null,muted=null,enemies=new Map(),compactEnemies=new Map(),ring=[];
  const row={clampFrames:[],maxSteps:{},id,seed,policy:seed===1?'manual':'survival',tick:0,manual:0,expiry:0,movementTicks:0,reducedClamps:0,grace:0,fortitude:0,incoming:0,damage:0,hp:0,xp:0,frames:0,contacts:0,paired:0,blessings:0,healed:0,mitigation:0,fury:0,heroClamps:0,crawlerClamps:0,compactClamps:0,baselineArmClamps:0,baselineLegClamps:0,compactArmClamps:0,compactLegClamps:0,baselineMaxFootDelta:0,compactMaxFootDelta:0,maxReach:0,maxDistance:0,maxGap:0,deadlineCorrections:0,secondContacts:0,failures:0,examples:[]};
  const fail=(kind,tick,detail={})=>{row.failures++;if(row.examples.length<12)row.examples.push({kind,tick,...detail});};
  const captured=new Set();
  for(let i=0;i<18000;i++){
   const prev=run.snapshot();
   const skill=g?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(k=>prev.skills.some(s=>s.id===k&&s.available)):prev.weaponSkills?.find(s=>s.available)?.id;
   const moving=i%600<120,angle=(Math.floor(i/600)%4)*Math.PI/2;
   const input={autoEngage:!moving,...(moving?{movement:{x:Math.cos(angle),y:Math.sin(angle)}}:{}),...(skill?(g?{purchase:{runId:prev.runId,skillId:skill}}:{weaponPurchase:{runId:prev.runId,skillId:skill}}):{}),...(g&&prev.attunementAvailable?{attune:{runId:prev.runId,element:'fire'}}:{}),...(prev.weaponSpecialization?.available?{specialize:{runId:prev.runId,specialization:'resolve'}}:{})};
   const offer=prev.g16.blessings.offer;
   if(seed===1&&offer&&offer.sequence%2===1)input.blessing={runId:prev.runId,sequence:offer.sequence,choice:prev.player.hp<=65?'vitality':'fortitude'};
   row.movementTicks+=Number(moving);
   const events=run.step(input),s=run.snapshot();row.tick=s.tick;row.hp=s.player.hp;row.xp=s.xp;
   assert.deepEqual(s.bounds,{minX:360,maxX:840,minZ:500,maxZ:700});
   const r=reactions(rx,s,events),p=impacts(ix,s,events);
   assert.ok(r&&p);rx=r.state;ix=p.state;
   if(r.gap||p.gap)fail('receipt-gap',s.tick);
   const hits=events.filter(e=>e.kind==='contact'&&e.hpDamage>0),choices=events.filter(e=>e.kind==='blessingChosen');
   if(JSON.stringify(p.accepted.map(e=>e.eventId))!==JSON.stringify(hits.map(e=>e.eventId)))fail('contact-join',s.tick,{actual:hits.map(e=>e.eventId),accepted:p.accepted.map(e=>e.eventId)});
   if(JSON.stringify(p.blessings.map(e=>e.eventId))!==JSON.stringify(choices.map(e=>e.eventId)))fail('blessing-join',s.tick,{actual:choices.map(e=>e.eventId),accepted:p.blessings.map(e=>e.eventId)});
   row.paired+=p.accepted.length;row.blessings+=p.blessings.length;row.healed+=p.blessings.reduce((n,b)=>n+b.actualHeal,0);
   for(const e of hits){
    const v=renaissanceReachEnvelope(s,e);
    if(!v){fail('reach-envelope',s.tick,{eventId:e.eventId});continue;}
    row.mitigation+=v.blessingMitigation+v.graceMitigation;row.grace+=v.graceMitigation;row.fortitude+=v.blessingMitigation;
    if(e.targetId===0){row.incoming++;row.damage+=e.hpDamage;}row.fury+=v.furyBonus;
    if(e.sourceId===0){row.contacts++;row.secondContacts+=Number(e.windowId===1);row.maxReach=Math.max(row.maxReach,v.reach);row.maxDistance=Math.max(row.maxDistance,v.distance);row.maxGap=Math.max(row.maxGap,v.distance-v.reach);}
   }
   for(const e of choices){row.manual+=Number(e.source==='manual');row.expiry+=Number(e.source==='expiry');}
   assert.equal(s.player.hp,100-row.damage+row.healed);
   if(s.status!=='running')break;
   const args={snapshot:s,roster,rules,joints,anchors,reactionState:rx,renaissanceMotion:true};
   const sample=(old,reduced)=>g?gauntlet(old,{...args,reduced,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true,guardedGait:true}):arsenal(old,{...args,reduced,skillChoreography:true,g16SkillVariants:variants});
   const a=sample(hero,false),m=sample(muted,true);let frame=null;
   if(!a||!m){fail('hero-sampler',s.tick,{attack:s.player.attack?.id,phase:s.player.attack?.phase});hero=null;muted=null;}
   else{
    hero=a.state;muted=m.state;frame=a.frame;row.frames++;
    for(const f of [frame,m.frame]){
     if(!finiteFrame(f)||f.attackId!==(s.player.attack?.id??null)||f.windowId!==(s.player.attack?.windowId??null))fail('hero-pose',s.tick);
     if(f.root&&JSON.stringify(f.root)!==JSON.stringify([s.player.position.x,0,s.player.position.y]))fail('hero-root',s.tick);
    }
    if(s.player.attack?.phase==='contact'&&(frame.heading!==Math.atan2(s.player.attack.heading.x,s.player.attack.heading.y)||frame.reactionEventId!==null))fail('contact-heading',s.tick);
    row.reducedClamps+=m.frame.legs.filter(l=>l.clamped).length;row.heroClamps+=frame.legs.filter(l=>l.clamped).length;row.deadlineCorrections+=Number(frame.locomotion?.deadlineCorrection===true);
   }
   const next=new Map(),compactNext=new Map(),enemyFrames=[];
   for(const actor of s.creatures.filter(a=>a.species==='abyssCrawler'&&a.state==='active')){
    const c=crawler(enemies.get(actor.id),{snapshot:s,actorId:actor.id,rules,reactionState:rx,renaissanceMotion:true,renaissanceCrawlerCompactGait:true});
    if(!c){fail('crawler-sampler',s.tick,{actorId:actor.id,phase:actor.attack?.phase});continue;}
    next.set(actor.id,c.state);const f=c.frame;
    if(!finiteFrame(f)||f.attackId!==(actor.attack?.id??null)||JSON.stringify(f.root)!==JSON.stringify([actor.position.x,0,actor.position.y]))fail('crawler-pose',s.tick,{actorId:actor.id});
    if(actor.attack?.phase==='contact'&&f.yaw!==Math.atan2(actor.attack.heading.x,actor.attack.heading.y))fail('crawler-heading',s.tick,{actorId:actor.id});
    row.crawlerClamps+=f.unreachable;row.baselineArmClamps+=f.arms.filter(l=>l.clamped).length;row.baselineLegClamps+=f.legs.filter(l=>l.clamped).length;
    const alt=crawler(compactEnemies.get(actor.id),{snapshot:s,actorId:actor.id,rules,reactionState:rx,renaissanceMotion:true,renaissanceCrawlerCompactGait:true,renaissanceCrawlerContinuousGait:true});
    if(!alt){fail('compact-sampler',s.tick,{actorId:actor.id});continue;}
    compactNext.set(actor.id,alt.state);const af=alt.frame;
    if(!finiteFrame(af)||af.attackId!==f.attackId||af.yaw!==f.yaw||af.phase!==f.phase||JSON.stringify(af.root)!==JSON.stringify(f.root))fail('compact-pose',s.tick,{actorId:actor.id});
    if(af.unreachable&&row.clampFrames.length<12)row.clampFrames.push({tick:s.tick,actorId:actor.id,phase:af.phase,pitch:af.pitch,root:af.root,yaw:af.yaw,previous:compactEnemies.get(actor.id)?.feet,feet:alt.state.feet,legs:af.legs,speed:alt.state.speed,motion:af.locomotion});
    row.compactClamps+=af.unreachable;row.compactArmClamps+=af.arms.filter(l=>l.clamped).length;row.compactLegClamps+=af.legs.filter(l=>l.clamped).length;
    for(const [oldMap,now,key] of [[enemies,c,'baselineMaxFootDelta'],[compactEnemies,alt,'compactMaxFootDelta']]){
     const old=oldMap.get(actor.id)?.feet?.feet;
     if(old)for(let k=0;k<4;k++){
      const delta=Math.hypot(now.state.feet.feet[k].x-old[k].x,now.state.feet.feet[k].z-old[k].z);
      if(delta>row[key]){row[key]=delta;row.maxSteps[key]={tick:s.tick,actorId:actor.id,foot:k,delta,previous:oldMap.get(actor.id).feet,feet:now.state.feet,root:now.frame.root,yaw:now.frame.yaw,pitch:now.frame.pitch,phase:now.frame.phase,motion:now.frame.locomotion};}
     }
    }
    enemyFrames.push({actorId:actor.id,frame:f,compact:af});
   }
   enemies=next;compactEnemies=compactNext;
   ring.push({tick:s.tick,events,hero:frame,enemies:enemyFrames.slice(0,3)});if(ring.length>8)ring.shift();
   for(const [label,match] of [['first-contact',hits.some(e=>e.sourceId===0)],['second-contact',hits.some(e=>e.sourceId===0&&e.windowId===1)],['incoming',hits.some(e=>e.targetId===0)],['blessing',choices.length>0],['specialization',events.some(e=>e.kind==='weaponSpecialized')]])if(match&&!captured.has(label)){captured.add(label);clips.push({id,seed,label,frames:ring.slice()});}
  }
  rows.push(row);
 }
 console.log('G16_B_CONTINUOUS '+JSON.stringify(rows.map(({maxSteps,clampFrames,examples,...row})=>row)));
 mkdirSync('preview',{recursive:true});writeFileSync('preview/g16-b-crawler-continuous.json',JSON.stringify({scope:'held-out seeds 1/7, 120 manual cardinal ticks per 600; compact control vs opt-in continuous candidate; no mesh/host acceptance',rows,clips}));
 assert.equal(rows.length,12);
 for(const row of rows){assert.equal(row.failures,0,JSON.stringify(row));assert.ok(row.frames>0&&row.contacts>0&&row.paired>0,JSON.stringify(row));
  // Exact actual paired replay gate. Keep clamped targets visible in the old control.
  assert.ok(row.movementTicks>0); // Stress quality counters are measured, not assumed zero.
  assert.ok(row.tick<=18000);
 }
});
