// B-owned diagnostic only. Execute with exact A core and C art in isolated CI.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {WEAPON_SKILL_TRIAL,weaponSkillRules} from '../../../src/core/bridgebound-weapon-skills.ts';
import {sampleArsenalKinematics as sample} from './animation/bridgebound-arsenal-kinematics.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {buildRenaissanceSkillVariants} from './animation/bridgebound-renaissance-contract.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './bridgebound-warrior-model.mjs';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {renderedWeaponProjection} from './bridgebound-contact-geometry.mjs';

const strike=m=>['hammer-striking-head','hammer-striking-face'].includes(m.name);
const stat=()=>({frames:0,hits:0,gaps:0,sumGap:0,maxGap:0,primaryHits:0,primaryGaps:0,primarySumGap:0,primaryMaxGap:0,headGaps:0,headSumGap:0,maxForward:0,torsoSAT:0,armSAT:0,maxDepth:0,gripCorrection:0,legClamps:0,deadlineCorrections:0,sweepSumGap:0,sweepGaps:0,maxLocalAngle:0});
const ids=['warhammer','spear'];
test('paired exact G16 refined hammer and spear contact choreography, actual C geometry',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),rows=[],clips=[];
 try{
  for(const id of ids)for(const earned of [false,true]){
   const run=new BridgeboundRun('b-alignment-'+id+'-'+earned,0,earned?'breach':'steady',earned?'riposte':'classic',earned?'viabilityTrial':'baseline',earned?'momentumTrial':'baseline','none',id,earned?'skillTrial':'none',earned?'midgameTrial':'baseline',earned?'specializationTrial':'none','grandCrossing','balanced');
   const variants=earned?buildRenaissanceSkillVariants({weaponId:id,catalog:WEAPON_SKILL_TRIAL,ruleFactory:weaponSkillRules,opening:'midgameTrial',specializationProfile:'specializationTrial'}):null;
   if(earned)assert.ok(variants?.length);
   const configs=[false,true],rigs=configs.map(()=>createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank})),stats=configs.map(alignment=>({alignment,...stat()})),history=[],examples=[];
   let previous=[null,null],rx=null,prior=run.snapshot();
   try{
    for(let i=0;i<18000;i++){
     const skill=earned?prior.weaponSkills?.find(s=>s.available)?.id:null;
     const input={autoEngage:earned||i>=240,...(!earned&&i<240?{movement:{x:Math.cos(Math.floor(i/60)*Math.PI/2),y:Math.sin(Math.floor(i/60)*Math.PI/2)}}:{}),...(skill?{weaponPurchase:{runId:prior.runId,skillId:skill}}:{}),...(earned&&prior.weaponSpecialization?.available?{specialize:{runId:prior.runId,specialization:'resolve'}}:{})};
     const events=run.step(input),s=run.snapshot(),r=reactions(rx,s,events);assert.ok(r&&!r.gap);rx=r.state;
     if(s.status!=='running'){prior=s;break;}
     const args={snapshot:s,roster,rules,joints,anchors:bridgeboundWarriorAnchors(),reactionState:rx,renaissanceMotion:true,skillChoreography:earned,g16SkillVariants:variants};
     const pair=configs.map((alignment,j)=>sample(previous[j],{...args,renaissanceContactAlignment:alignment}));
     assert.ok(pair.every(Boolean),JSON.stringify({id,earned,tick:s.tick,attack:s.player.attack}));
     previous=pair.map(p=>p.state);
     for(let j=0;j<2;j++){
      const f=pair[j].frame,st=stats[j],a=s.player.attack;
      assert.equal(f.attackId,a?.id??null);assert.equal(f.windowId,a?.windowId??null);assert.deepEqual(f.root,[s.player.position.x,0,s.player.position.y]);
      assert.ok([...f.arms,...f.legs].every(l=>[...l.root,...l.joint,...l.end].every(Number.isFinite)));
      assert.ok(f.arms.every(l=>!l.clamped));
      if(a?.phase==='contact'){assert.equal(f.heading,Math.atan2(a.heading.x,a.heading.y));assert.equal(f.reactionEventId,null);}
      st.frames++;st.gripCorrection=Math.max(st.gripCorrection,f.gripCorrection);st.legClamps+=f.legs.filter(l=>l.clamped).length;st.deadlineCorrections+=Number(f.locomotion.deadlineCorrection);
     }
     history.push({tick:s.tick,frames:pair.map(p=>p.frame)});if(history.length>7)history.shift();
     for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0)){
      const target=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(target?.radius>0);
      assert.equal(s.player.attack?.id,e.attackId);const primary=s.player.attack.targetId===e.targetId;
      const dx=e.targetPosition.x-e.sourcePosition.x,dz=e.targetPosition.y-e.sourcePosition.y,h=pair[0].frame.heading;
      const angle=Math.atan2(dx*Math.cos(h)-dz*Math.sin(h),dx*Math.sin(h)+dz*Math.cos(h));
      const per=[];
      for(let j=0;j<2;j++){
       const f=pair[j].frame,st=stats[j],rig=rigs[j];assert.ok(rig.update(f).ok);
       const input={source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:target.radius,hand:e.hand};
       const p=renderedWeaponProjection(THREE,rig,input),head=id==='warhammer'?renderedWeaponProjection(THREE,rig,{...input,meshFilter:strike}):null,c=rig.clearance();
       st.hits++;st.gaps+=Number(p.diskGap>1e-5);st.sumGap+=p.diskGap;st.maxGap=Math.max(st.maxGap,p.diskGap);st.maxForward=Math.max(st.maxForward,p.forward);
       st.maxLocalAngle=Math.max(st.maxLocalAngle,Math.abs(angle));st.torsoSAT+=c.torsoSAT;st.armSAT+=c.armSAT;st.maxDepth=Math.max(st.maxDepth,c.maxDepth);
       if(primary){st.primaryHits++;st.primaryGaps+=Number(p.diskGap>1e-5);st.primarySumGap+=p.diskGap;st.primaryMaxGap=Math.max(st.primaryMaxGap,p.diskGap);}
       if(head){st.headGaps+=Number(head.diskGap>1e-5);st.headSumGap+=head.diskGap;}
       // Seven observed poses including the exact contact. Frozen receipt target,
       // not moving target collision, interpolation, or an actual sweep volume.
       let sweep=p.diskGap;
       for(const past of history.slice(0,-1)){
        const q=past.frames[j];if(q.attackId!==e.attackId||q.windowId!==e.windowId)continue;
        assert.ok(rig.update(q).ok);
        const v=renderedWeaponProjection(THREE,rig,{...input,source:{x:q.root[0],y:q.root[2]},heading:q.heading});sweep=Math.min(sweep,v.diskGap);
       }
       st.sweepSumGap+=sweep;st.sweepGaps+=Number(sweep>1e-5);
       per.push({gap:p.diskGap,headGap:head?.diskGap??null,forward:p.forward,sweep});
      }
      if(examples.length<12||per[0].gap>examples[0].per[0].gap){
       const x={id,earned,tick:s.tick,eventId:e.eventId,attackId:e.attackId,targetId:e.targetId,primary,angle,reach:e.g16.reach,per};
       examples.push(x);examples.sort((a,b)=>a.per[0].gap-b.per[0].gap);if(examples.length>12)examples.shift();
      }
      if(clips.length<8||per[0].gap>clips[0].gap){clips.push({id,earned,gap:per[0].gap,receipt:e,history:history.slice()});clips.sort((a,b)=>a.gap-b.gap);if(clips.length>8)clips.shift();}
     }
     prior=s;
    }
    assert.ok(stats[0].hits>0&&stats[0].hits===stats[1].hits);
    assert.equal(stats[0].frames,stats[1].frames);
    assert.equal(stats[0].legClamps,stats[1].legClamps);
    assert.equal(stats[0].deadlineCorrections,stats[1].deadlineCorrections);
    rows.push({id,earned,tick:prior.tick,hp:prior.player.hp,xp:prior.xp,stats,examples:examples.reverse()});
   }finally{rigs.forEach(r=>r.dispose());}
  }
 }finally{bank.dispose();}
 fs.mkdirSync('preview',{recursive:true});fs.writeFileSync('preview/g16-b-contact-alignment.json',JSON.stringify({scope:'actual A/C geometry diagnostic, opt-in B pose; no collision or visual acceptance',rows,clips}));
 console.log('G16_B_CONTACT_ALIGNMENT '+JSON.stringify(rows));
});
