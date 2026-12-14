// Actual calibrated paired full-swing diagnostic; exact C art overlay only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {WEAPON_SKILL_TRIAL} from '../../../src/core/bridgebound-weapon-skills.ts';
import {g16WeaponSkillRules} from '../../../src/core/bridgebound-g16.ts';
import {sampleArsenalKinematics as sample} from './animation/bridgebound-arsenal-kinematics.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {buildRenaissanceSkillVariants} from './animation/bridgebound-renaissance-contract.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './bridgebound-warrior-model.mjs';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {renderedWeaponProjection} from './bridgebound-contact-geometry.mjs';
import {weaponTorsoSurfaceCrossings} from './bridgebound-surface-crossings.mjs';

const id='warhammer',profile='grandCrossingHammerTrial',anchors=bridgeboundWarriorAnchors();
const ruleFactory=(id,owned,opening,choice)=>g16WeaponSkillRules(id,owned,opening,choice,profile);
const strike=m=>['hammer-striking-head','hammer-striking-face'].includes(m.name);
const stat=()=>({frames:0,hits:0,gaps:0,headGaps:0,sumGap:0,headSum:0,maxGap:0,maxHeadGap:0,contactSurfaceFrames:0,contactSurfacePairs:0,phase:{},maxGrip:0,maxWristDelta:0,heroClamps:0,deadlineCorrections:0});
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
test('calibrated hammer measured side carry: complete motion plus sampled torso surfaces',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),report=[],clips=[];
 try{for(const earned of [false,true]){
  const runId='g16-b-sidecarry-'+earned,run=new BridgeboundRun(runId,0,earned?'breach':'steady',earned?'riposte':'classic',earned?'viabilityTrial':'baseline',earned?'momentumTrial':'baseline','none',id,earned?'skillTrial':'none',earned?'midgameTrial':'baseline',earned?'specializationTrial':'none',profile,'balanced');
  const variants=earned?buildRenaissanceSkillVariants({weaponId:id,catalog:WEAPON_SKILL_TRIAL,ruleFactory,opening:'midgameTrial',specializationProfile:'specializationTrial'}):null;
  const rigs=[false,true].map(()=>createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank})),stats=[stat(),stat()];
  let old=[null,null],rx=null,prior=run.snapshot();const ring=[];
  try{
   for(let i=0;i<18000;i++){
    const skill=earned?prior.weaponSkills?.find(s=>s.available)?.id:null;
    const input={autoEngage:earned||i>=240,...(!earned&&i<240?{movement:{x:Math.cos(Math.floor(i/60)*Math.PI/2),y:Math.sin(Math.floor(i/60)*Math.PI/2)}}:{}),...(skill?{weaponPurchase:{runId,skillId:skill}}:{}),...(earned&&prior.weaponSpecialization?.available?{specialize:{runId,specialization:'resolve'}}:{})};
    const events=run.step(input),s=run.snapshot(),r=reactions(rx,s,events);assert.ok(r&&!r.gap);rx=r.state;
    if(s.status!=='running'){prior=s;break;}
    const args={snapshot:s,roster,rules,joints,anchors,reactionState:rx,renaissanceMotion:true,skillChoreography:earned,g16SkillVariants:variants};
    const pair=[false,true].map((enabled,j)=>sample(old[j],{...args,renaissanceHammerSideCarry:enabled}));
    assert.ok(pair.every(Boolean),JSON.stringify({earned,tick:s.tick,attack:s.player.attack}));
    const hits=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);
    const phase=s.player.attack?.phase??'guard',needSurface=s.tick%6===0||phase==='contact';
    for(let j=0;j<2;j++){
     const f=pair[j].frame,q=stats[j],rig=rigs[j];
     assert.deepEqual(f.root,[s.player.position.x,0,s.player.position.y]);assert.equal(f.attackId,s.player.attack?.id??null);assert.equal(f.windowId,s.player.attack?.windowId??null);
     assert.ok(f.arms.every(a=>!a.clamped&&[...a.root,...a.joint,...a.end].every(Number.isFinite)));
     assert.ok(Math.abs(distance(f.sockets.right.position,f.sockets.left.position)-9)<1e-5);
     if(phase==='contact'){assert.equal(f.heading,Math.atan2(s.player.attack.heading.x,s.player.attack.heading.y));assert.equal(f.reactionEventId,null);}
     q.frames++;q.maxGrip=Math.max(q.maxGrip,f.gripCorrection);q.heroClamps+=f.legs.filter(l=>l.clamped).length;q.deadlineCorrections+=Number(f.locomotion.deadlineCorrection);
     if(old[j])for(const hand of ['right','left'])q.maxWristDelta=Math.max(q.maxWristDelta,distance(f.sockets[hand].position,old[j].frame.sockets[hand].position));
     if(needSurface||hits.length){
      assert.ok(rig.update(f).ok);const c=rig.clearance(),t=weaponTorsoSurfaceCrossings(THREE,rig);
      const p=q.phase[phase]??=( {samples:0,surfaceFrames:0,surfacePairs:0,triangles:0,torsoSAT:0,armSAT:0,maxDepth:0} );
      p.samples++;p.surfaceFrames+=Number(t.crossingMeshPairs>0);p.surfacePairs+=t.crossingMeshPairs;p.triangles+=t.crossingTrianglePairs;p.torsoSAT+=c.torsoSAT;p.armSAT+=c.armSAT;p.maxDepth=Math.max(p.maxDepth,c.maxDepth);
      if(hits.length){q.contactSurfaceFrames+=Number(t.crossingMeshPairs>0);q.contactSurfacePairs+=t.crossingMeshPairs;}
      for(const e of hits){
       const target=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(target?.radius>0);
       const input={source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:target.radius,hand:e.hand},a=renderedWeaponProjection(THREE,rig,input),b=renderedWeaponProjection(THREE,rig,{...input,meshFilter:strike});
       q.hits++;q.gaps+=Number(a.diskGap>1e-5);q.headGaps+=Number(b.diskGap>1e-5);q.sumGap+=a.diskGap;q.headSum+=b.diskGap;q.maxGap=Math.max(q.maxGap,a.diskGap);q.maxHeadGap=Math.max(q.maxHeadGap,b.diskGap);
      }
     }
    }
    ring.push({tick:s.tick,events,frames:pair.map(p=>p.frame)});if(ring.length>9)ring.shift();
    if(hits.length&&clips.filter(c=>c.earned===earned).length<5)clips.push({earned,tick:s.tick,frames:ring.slice()});
    old=pair.map(p=>p.state);prior=s;
   }
   assert.equal(stats[0].hits,stats[1].hits);assert.ok(stats[0].hits>0);
   assert.equal(stats[0].frames,stats[1].frames);assert.equal(stats[0].heroClamps,stats[1].heroClamps);assert.equal(stats[0].deadlineCorrections,stats[1].deadlineCorrections);
   report.push({earned,tick:prior.tick,hp:prior.player.hp,xp:prior.xp,baseline:stats[0],sideCarry:stats[1]});
  }finally{rigs.forEach(r=>r.dispose());}
 }}finally{bank.dispose();}
 fs.mkdirSync('preview',{recursive:true});fs.writeFileSync('preview/g16-b-hammer-sidecarry.json',JSON.stringify({scope:'actual paired calibrated rank-one and earned; surfaces every six ticks and exact contact, not continuous collision',report,clips}));
 console.log('G16_B_HAMMER_SIDECARRY '+JSON.stringify(report));
});
