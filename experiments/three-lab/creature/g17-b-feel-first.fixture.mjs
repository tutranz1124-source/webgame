// G17 B paired native replay and actual tick-order frame evidence for C/D.
// Uses real A runs, no synthetic root movement, hit events or progression.
import test from 'node:test';
import {feelFirstSupport} from './animation/bridgebound-feel-first.mjs';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createWarriorArmorGeometry} from './bridgebound-warrior-art.mjs';
import {WARRIOR_BOOT_PROFILES} from './bridgebound-warrior-model.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {WEAPON_SKILL_TRIAL} from '../../../src/core/bridgebound-weapon-skills.ts';
import {g16WeaponSkillRules} from '../../../src/core/bridgebound-g16.ts';
import {sampleBridgeboundGauntletFrame as gauntlet} from './animation/bridgebound-gauntlet-frame.mjs';
import {sampleArsenalKinematics as arsenal} from './animation/bridgebound-arsenal-kinematics.mjs';
import {sampleBridgeboundIngress as ingress} from './animation/bridgebound-ingress.mjs';
import {grandCrossingLayout} from '../world/bridgebound-grand-crossing.mjs';
import {sampleBridgeboundCrawler as crawler} from './animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {advanceRenaissanceImpacts as impacts} from './animation/bridgebound-renaissance-impacts.mjs';
import {buildRenaissanceSkillVariants} from './animation/bridgebound-renaissance-contract.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './bridgebound-warrior-model.mjs';
const anchors=bridgeboundWarriorAnchors(),ids=['warGauntlets','dualBlades','claws'];
// C mesh-derived conservative local AABB, projected at actual solved yaw.
const boot=createWarriorArmorGeometry(THREE,mergeGeometries,'boot');
const box=boot.boundingBox,bs=WARRIOR_BOOT_PROFILES.classic;
const bootCorners=[box.min.x*bs[0],box.max.x*bs[0]].flatMap(x=>[box.min.z*bs[2]+1.4,box.max.z*bs[2]+1.4].map(z=>[x,z]));
boot.dispose();
function bootOverhang(frame,s){
 const c=Math.cos(frame.heading),v=Math.sin(frame.heading),b=s.bounds,p=s.player.position;
 let excess=0;
 for(const leg of frame.legs)for(const [ox,oz] of bootCorners){
  const lx=leg.end[0]+ox,lz=leg.end[2]+oz,x=p.x+c*lx+v*lz,z=p.y-v*lx+c*lz;
  excess=Math.max(excess,b.minX-x,x-b.maxX,b.minZ-z,z-b.maxZ);
 }
 return excess;
}
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const limbs=f=>[...f.arms,...f.legs];
const finite=f=>limbs(f).every(l=>[...l.root,...l.joint,...l.end].every(Number.isFinite));
const localFrame=(p,s,id)=>({...p.frame,weaponId:id,root:[s.player.position.x,0,s.player.position.y]});
function phaseMetric(m,a,b){
 const phase=b.phase??'guard',r=m[phase]??(m[phase]={frames:0,bodyHeightDelta:0,bodyPitchDelta:0,bodyRollDelta:0,wristDelta:0,maxStep:0});
 r.frames++;r.bodyHeightDelta+=Math.abs(b.body.y-a.body.y);r.bodyPitchDelta+=Math.abs(b.body.pitch-a.body.pitch);r.bodyRollDelta+=Math.abs(b.body.roll-a.body.roll);
 r.wristDelta+=Math.max(...b.arms.map((l,i)=>dist(l.end,a.arms[i].end)));
}
function cameraRow(s,p,c,id){return {tick:s.tick,hero:localFrame(p,s,id),enemies:[...c.values()].map(x=>x.frame)};}
test('G17 support transfer follows actual alternating swing and settles at contact',()=>{
 assert.equal(feelFirstSupport(null),0);
 assert.equal(feelFirstSupport({group:0,feet:[{step:{age:0,duration:6}}]}),0);
 for(const group of [0,1]){
  let previous=0;
  for(let age=0;age<=6;age++){
   const feet=[{},{}];feet[group]={step:{age,duration:6,landed:age===6}};
   const value=feelFirstSupport({group,feet});
   assert.ok(Math.abs(value)<=1);assert.ok(Math.abs(value-previous)<=.56);
   if(age===3)assert.equal(value,group===0?-1:1);
   if(age===6)assert.equal(value,0);
   previous=value;
  }
 }
});
test('G17 actual three-starter feel-first replay preserves contact and emits matched real-time sequences',()=>{
 const rows=[],clips=[];
 for(const profile of ['grandCrossingHammerTrial','g17OpenCrossing'])for(const id of ids){
  const g=id==='warGauntlets',runId='g17-feel-'+profile+'-'+id,run=new BridgeboundRun(runId,0,'breach','riposte','viabilityTrial','momentumTrial','none',id,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial',profile,'balanced');
  const variants=g?null:buildRenaissanceSkillVariants({weaponId:id,catalog:WEAPON_SKILL_TRIAL,ruleFactory:(w,o,p,c)=>g16WeaponSkillRules(w,o,p,c,profile),opening:'midgameTrial',specializationProfile:'specializationTrial'});
  if(!g)assert.ok(variants?.length);
  const row={profile,id,tick:0,hp:100,xp:0,contacts:0,secondContacts:0,blessings:0,damage:0,heal:0,heroClamps:[0,0,0],heroStretch:[0,0,0],crawlerClamps:[0,0],contactParity:0,repeat:0,reactions:0,enemyReactions:0,phases:{},maxWristStep:[0,0],maxWristAt:[null,null],ingressFrames:0,plantedChecks:0,plantedDrift:0,bootOverhang:[0,0,0],bootSamples:0,supportSamples:0,supportPeak:0,supportMaxStep:0,frameCount:0};
  const initial=run.snapshot(),layout=grandCrossingLayout(initial.bounds,initial.g16.anchors,{quality:'high',style:profile==='g17OpenCrossing'?'openCrossing':'grandCrossing'}),entries=new Map(layout.entries.map(e=>[e.index,e])),clip={id,profile,runId,seed:0,tickSeconds:rules.tickSeconds,world:{bounds:initial.bounds,g16:initial.g16},first:[],earned:[]};
  let rx=null,ix=null,states=[null,null,null],lastFrames=[null,null],enemies=[new Map(),new Map()];
  for(let i=0;i<18000;i++){
   const prev=run.snapshot(),angle=i<240?Math.floor(i/60)*Math.PI/2:i>=1200&&i%900<120?(i%120)*Math.PI/60:null;
   const skill=g?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(k=>prev.skills.some(s=>s.id===k&&s.available)):prev.weaponSkills?.find(s=>s.available)?.id;
   const input={autoEngage:angle===null,...(angle!==null?{movement:{x:Math.cos(angle),y:Math.sin(angle)}}:{}),...(skill?(g?{purchase:{runId,skillId:skill}}:{weaponPurchase:{runId,skillId:skill}}):{}),...(g&&prev.attunementAvailable?{attune:{runId,element:'fire'}}:{}),...(prev.weaponSpecialization?.available?{specialize:{runId,specialization:'resolve'}}:{})};
   const events=run.step(input),s=run.snapshot(),r=reactions(rx,s,events),q=impacts(ix,s,events);assert.ok(r&&!r.gap&&q&&!q.gap);rx=r.state;ix=q.state;
   const hits=events.filter(e=>e.kind==='contact'&&e.hpDamage>0),choices=events.filter(e=>e.kind==='blessingChosen');
   assert.deepEqual(q.accepted.map(e=>e.eventId),hits.map(e=>e.eventId));assert.deepEqual(q.blessings.map(e=>e.eventId),choices.map(e=>e.eventId));
   row.tick=s.tick;row.hp=s.player.hp;row.xp=s.xp;row.contacts+=hits.filter(e=>e.sourceId===0).length;row.secondContacts+=hits.filter(e=>e.sourceId===0&&e.windowId===1).length;
   row.blessings+=choices.length;row.damage+=hits.filter(e=>e.targetId===0).reduce((n,e)=>n+e.hpDamage,0);row.heal+=q.blessings.reduce((n,e)=>n+e.actualHeal,0);assert.equal(row.hp,100-row.damage+row.heal);
   if(s.status!=='running')break;
   assert.deepEqual(s.bounds,profile==='g17OpenCrossing'?{minX:330,maxX:870,minZ:460,maxZ:740}:{minX:360,maxX:840,minZ:500,maxZ:700});
   const args={snapshot:s,roster,rules,joints,anchors,reactionState:rx,renaissanceMotion:true};
   const sample=(old,feelFirst,reduced)=>g?gauntlet(old,{...args,feelFirst,reduced,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true,guardedGait:true}):arsenal(old,{...args,feelFirst,reduced,skillChoreography:true,g16SkillVariants:variants});
   const frames=[sample(states[0],false,false),sample(states[1],true,false),sample(states[2],true,true)];
   for(let j=0;j<3;j++){
    const p=frames[j];assert.ok(p&&finite(p.frame),`${id}/${profile}/${s.tick}/${j}`);
    const f=p.frame;row.bootOverhang[j]=Math.max(row.bootOverhang[j],bootOverhang(f,s));row.bootSamples++;assert.equal(f.attackId,s.player.attack?.id??null);assert.equal(f.windowId,s.player.attack?.windowId??null);
    row.heroClamps[j]+=limbs(f).filter(l=>l.clamped).length;row.heroStretch[j]=Math.max(row.heroStretch[j],...limbs(f).map(l=>l.stretch??1));
    if(j===1&&states[j]?.kinematics?.feet){const old=states[j].kinematics.feet,now=p.state.kinematics.feet;if(!old.reduced&&!now.reduced&&!now.resetReason)for(let k=0;k<2;k++){if(!old.feet[k].step&&!now.feet[k].step){row.plantedChecks++;if(Math.hypot(old.feet[k].x-now.feet[k].x,old.feet[k].z-now.feet[k].z)>1e-8)row.plantedDrift++;}}}
    if(j<2&&lastFrames[j]){const old=lastFrames[j],d=Math.max(...f.arms.map((l,k)=>dist(l.end,old.arms[k].end)));if(d>row.maxWristStep[j]){row.maxWristStep[j]=d;row.maxWristAt[j]={tick:s.tick,phase:f.phase,oldPhase:old.phase,attackId:f.attackId,windowId:f.windowId,reaction:f.reactionEventId,oldReaction:old.reactionEventId,delta:d};}}
    if(j===1){const value=f.feelFirst.supportTransfer;assert.ok(Number.isFinite(value)&&Math.abs(value)<=1);row.supportSamples++;row.supportPeak=Math.max(row.supportPeak,Math.abs(value));if(lastFrames[j])row.supportMaxStep=Math.max(row.supportMaxStep,Math.abs(value-lastFrames[j].feelFirst.supportTransfer));}
    if(j===1&&s.tick%41===0){const again=sample(p.state,true,false);assert.ok(again);assert.deepEqual(again.frame,p.frame,`repeat ${id}/${s.tick}`);row.repeat++;}
   }
   const [a,b]=frames.map(p=>p.frame);
   assert.equal(b.heading,a.heading);assert.equal(b.phase,a.phase);
   if(s.player.attack?.phase==='contact'){
    assert.deepEqual(b.arms,a.arms,`contact arms ${id}/${s.tick}`);assert.deepEqual(b.body,a.body);if(!g)assert.deepEqual(b.sockets,a.sockets);row.contactParity++;
   }
   if(b.reactionEventId!==null)row.reactions++;
   phaseMetric(row.phases,a,b);states=frames.map(p=>p.state);lastFrames=[a,b];row.frameCount++;
   const next=[new Map(),new Map()];
   for(const actor of s.creatures.filter(a=>a.species==='abyssCrawler'&&a.state!=='queued')){
    if(actor.state!=='active'){
     const frame=ingress(s,actor.id,entries.get(actor.anchor));assert.ok(frame&&finite(frame));row.ingressFrames++;
     next[0].set(actor.id,{state:null,frame});next[1].set(actor.id,{state:null,frame});continue;
    }
    for(let j=0;j<2;j++){
     const p=crawler(enemies[j].get(actor.id)?.state,{snapshot:s,actorId:actor.id,rules,reactionState:rx,idleHeading:enemies[j].get(actor.id)?.frame.yaw??0,renaissanceMotion:true,renaissanceCrawlerCompactGait:true,renaissanceCrawlerContinuousGait:true,feelFirst:j===1});
     assert.ok(p&&finite(p.frame));assert.deepEqual(p.frame.root,[actor.position.x,0,actor.position.y]);assert.equal(p.frame.attackId,actor.attack?.id??null);
     row.crawlerClamps[j]+=p.frame.unreachable;if(j===1&&p.frame.reactionEventId!==null)row.enemyReactions++;next[j].set(actor.id,p);
    }
    assert.equal(next[0].get(actor.id).frame.yaw,next[1].get(actor.id).frame.yaw);assert.equal(next[0].get(actor.id).frame.phase,next[1].get(actor.id).frame.phase);
   }
   enemies=next;
   if(profile==='g17OpenCrossing'&&(s.tick<=900||s.tick>=6001&&s.tick<=6600)){
    const dst=s.tick<=900?clip.first:clip.earned;
    // Actual 60Hz frames, same root, phase and receipts; no accelerated recording.
    dst.push({tick:s.tick,events:events.filter(e=>['contact','attackInterrupted','weaponSkillPurchased','skillPurchased','blessingChosen'].includes(e.kind)),baseline:cameraRow(s,frames[0],enemies[0],id),candidate:cameraRow(s,frames[1],enemies[1],id)});
   }
  }
  rows.push(row);if(profile==='g17OpenCrossing')clips.push(clip);
 }
 console.log('G17_B_FEEL '+JSON.stringify(rows));
 mkdirSync('preview',{recursive:true});writeFileSync('preview/g17-b-feel-metrics.json',JSON.stringify(rows));writeFileSync('preview/g17-b-feel-frames.json',JSON.stringify(clips));
 assert.equal(rows.length,6);
 // Corrected A trajectory must complete the entire replay; an early death cannot pass on partial poses.
 for(const r of rows){assert.equal(r.tick,18000,`${r.profile}/${r.id} terminal tick`);assert.equal(r.frameCount,18000);assert.ok(r.hp>0);assert.equal(r.blessings,12);assert.deepEqual(r.heroClamps,[0,0,0]);assert.deepEqual(r.heroStretch,[1,1,1]);assert.deepEqual(r.crawlerClamps,[0,0]);assert.equal(r.bootSamples,54000);assert.equal(r.supportSamples,18000);assert.ok(r.supportPeak>0);assert.ok(r.supportMaxStep<=1+1e-8);assert.ok(r.bootOverhang[1]<1e-6&&r.bootOverhang[2]<1e-6,JSON.stringify({profile:r.profile,id:r.id,bootOverhang:r.bootOverhang}));}
 for(const clip of clips){assert.equal(clip.first.length,900);assert.equal(clip.earned.length,600);assert.equal(clip.first[0].tick,1);assert.equal(clip.earned[599].tick,6600);}
 const prior={grandCrossingHammerTrial:{warGauntlets:8.535308133812434,dualBlades:4.899668242712291,claws:7.697402159170327},g17OpenCrossing:{warGauntlets:8.760956518348761,dualBlades:4.899668242712291,claws:7.697402159170327}};
 for(const r of rows){assert.ok(r.maxWristStep[1]<=prior[r.profile][r.id]+1e-8,JSON.stringify({id:r.id,profile:r.profile,old:prior[r.profile][r.id],now:r.maxWristStep[1],at:r.maxWristAt[1]}));assert.equal(r.heroClamps[1],0);assert.equal(r.heroStretch[1],1);}
 for(const r of rows.filter(r=>r.id!=='dualBlades'))assert.ok(r.maxWristStep[1]<prior[r.profile][r.id]-1e-6,JSON.stringify(r.maxWristAt));
 for(const r of rows){assert.ok(r.contacts>0&&r.contactParity>0&&r.repeat>0&&r.frameCount>0);assert.equal(r.plantedDrift,0);assert.ok(r.phases.guard?.wristDelta>0);assert.ok(r.phases.windup?.wristDelta>0);}
});
