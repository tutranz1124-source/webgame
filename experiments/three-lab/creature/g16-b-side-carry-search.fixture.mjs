// Offline B pose search. Exact C geometry is only overlaid in diagnostic CI.
// A single fixed contact key per weapon, never aim at individual receipts.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {WEAPON_SKILL_TRIAL} from '../../../src/core/bridgebound-weapon-skills.ts';
import {g16WeaponSkillRules} from '../../../src/core/bridgebound-g16.ts';
import {sampleArsenalKinematics,solveArsenalGrips} from './animation/bridgebound-arsenal-kinematics.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {buildRenaissanceSkillVariants} from './animation/bridgebound-renaissance-contract.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './bridgebound-warrior-model.mjs';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {renderedWeaponProjection} from './bridgebound-contact-geometry.mjs';
import {weaponTorsoSurfaceCrossings} from './bridgebound-surface-crossings.mjs';

const profile='grandCrossingHammerTrial',anchors=bridgeboundWarriorAnchors();
const factory=(id,owned,opening,choice)=>g16WeaponSkillRules(id,owned,opening,choice,profile);
const axis=(yaw,elevation)=>[Math.sin(yaw)*Math.cos(elevation),Math.sin(elevation),Math.cos(yaw)*Math.cos(elevation)];
const quaternion=d=>{const q=[d[2],0,-d[0],1+d[1]],n=Math.hypot(...q);return q.map(x=>x/n);};
const strike=(id,m)=>id==='warhammer'?['hammer-striking-head','hammer-striking-face'].includes(m.name):m.geometry.type==='ExtrudeGeometry';
function candidate(id,frame,key){
 if(!key)return frame;
 const [x,y,z,yaw,elevation]=key,d=axis(yaw,elevation),q=quaternion(d),gap=id==='warhammer'?9:14;
 const center=[x,y,z+(id==='spear'&&frame.windowId===1?2:0)];
 const targetSockets={right:{position:center.map((v,i)=>v-d[i]*gap/2),quaternion:q},left:{position:center.map((v,i)=>v+d[i]*gap/2),quaternion:q.slice()}};
 const body=frame.body,posture=sampleHumanoidPosture({joints,anchors,body:{y:body.y-joints.bodyLift,pitch:body.pitch,roll:body.roll,scale:[...body.scale]}});
 const grip=solveArsenalGrips({weaponId:id,targetSockets},posture);
 if(!grip)return null;
 return {...frame,targetSockets,arms:grip.arms,sockets:grip.sockets,gripCorrection:grip.correction,rigidGap:grip.rigidGap};
}
function collect(id,earned){
 const runId='b-side-'+id+'-'+earned,run=new BridgeboundRun(runId,0,earned?'breach':'steady',earned?'riposte':'classic',earned?'viabilityTrial':'baseline',earned?'momentumTrial':'baseline','none',id,earned?'skillTrial':'none',earned?'midgameTrial':'baseline',earned?'specializationTrial':'none',profile,'balanced');
 const variants=earned?buildRenaissanceSkillVariants({weaponId:id,catalog:WEAPON_SKILL_TRIAL,ruleFactory:factory,opening:'midgameTrial',specializationProfile:'specializationTrial'}):null;
 let prev=run.snapshot(),pose=null,rx=null;const rows=[];
 for(let i=0;i<18000;i++){
  const skill=earned?prev.weaponSkills?.find(s=>s.available)?.id:null;
  const input={autoEngage:earned||i>=240,...(!earned&&i<240?{movement:{x:Math.cos(Math.floor(i/60)*Math.PI/2),y:Math.sin(Math.floor(i/60)*Math.PI/2)}}:{}),...(skill?{weaponPurchase:{runId,skillId:skill}}:{}),...(earned&&prev.weaponSpecialization?.available?{specialize:{runId,specialization:'resolve'}}:{})};
  const events=run.step(input),s=run.snapshot(),r=reactions(rx,s,events);assert.ok(r&&!r.gap);rx=r.state;
  if(s.status!=='running')break;
  const p=sampleArsenalKinematics(pose,{snapshot:s,roster,rules,joints,anchors,reactionState:rx,renaissanceMotion:true,skillChoreography:earned,g16SkillVariants:variants});assert.ok(p);pose=p.state;
  for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0)){
   const a=s.creatures.find(a=>a.id===e.targetId)??prev.creatures.find(a=>a.id===e.targetId);assert.ok(a?.radius>0);
   assert.equal(p.frame.attackId,e.attackId);assert.equal(p.frame.windowId,e.windowId);
   const dx=e.targetPosition.x-e.sourcePosition.x,dz=e.targetPosition.y-e.sourcePosition.y,h=p.frame.heading;
   rows.push({earned,tick:s.tick,eventId:e.eventId,frame:p.frame,receipt:e,radius:a.radius,angle:Math.atan2(dx*Math.cos(h)-dz*Math.sin(h),dx*Math.sin(h)+dz*Math.cos(h)),distance:Math.hypot(dx,dz)});
  }
  prev=s;
 }
 return rows;
}
const metric=()=>({hits:0,gaps:0,strikeGaps:0,sumGap:0,strikeSum:0,maxGap:0,maxStrikeGap:0,surfaceFrames:0,surfacePairs:0,surfaceTriangles:0,torsoSAT:0,armSAT:0,maxDepth:0,maxGrip:0,rejected:0});
function evaluate(id,rig,rows,key,{surfaces=true}={}){
 const out=metric();
 for(const row of rows){
  const f=candidate(id,row.frame,key);if(!f){out.rejected++;continue;}
  assert.ok(rig.update(f).ok);
  const e=row.receipt,input={source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:row.radius,hand:e.hand};
  const p=renderedWeaponProjection(THREE,rig,input),h=renderedWeaponProjection(THREE,rig,{...input,meshFilter:m=>strike(id,m)}),c=rig.clearance();
  out.hits++;out.gaps+=Number(p.diskGap>1e-5);out.strikeGaps+=Number(h.diskGap>1e-5);out.sumGap+=p.diskGap;out.strikeSum+=h.diskGap;out.maxGap=Math.max(out.maxGap,p.diskGap);out.maxStrikeGap=Math.max(out.maxStrikeGap,h.diskGap);
  out.torsoSAT+=c.torsoSAT;out.armSAT+=c.armSAT;out.maxDepth=Math.max(out.maxDepth,c.maxDepth);out.maxGrip=Math.max(out.maxGrip,f.gripCorrection);
  if(surfaces){const t=weaponTorsoSurfaceCrossings(THREE,rig);out.surfaceFrames+=Number(t.crossingMeshPairs>0);out.surfacePairs+=t.crossingMeshPairs;out.surfaceTriangles+=t.crossingTrianglePairs;}
 }
 return out;
}
const score=(a,b)=>a.metrics.rejected-b.metrics.rejected||a.metrics.surfaceFrames-b.metrics.surfaceFrames||a.metrics.strikeSum-b.metrics.strikeSum||a.metrics.maxStrikeGap-b.metrics.maxStrikeGap||a.metrics.maxGrip-b.metrics.maxGrip;
function representative(rows){
 const chosen=new Set();
 for(const earned of [false,true])for(const windowId of [0,1]){
  const cohort=rows.filter(r=>r.earned===earned&&r.frame.windowId===windowId);if(!cohort.length)continue;
  chosen.add(cohort[0]);chosen.add(cohort[Math.floor(cohort.length/2)]);
  for(const cmp of [(a,b)=>a.angle-b.angle,(a,b)=>b.angle-a.angle,(a,b)=>b.distance-a.distance]){
   chosen.add(cohort.slice().sort(cmp)[0]);
  }
 }
 return [...chosen];
}
test('calibrated actual fixed contact key search with named C torso surfaces and independent full replay validation',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),report=[];
 try{for(const id of ['warhammer','spear']){
  const rig=createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank});
  try{
   const rows=[...collect(id,false),...collect(id,true)],sample=representative(rows);assert.ok(rows.length>100&&sample.length>4);
   const firsts=[...new Map(sample.map(r=>[r.frame.windowId,r])).values()];
   const grid=[];
   for(const x of [-12,-8,-4,0,4,8,12])for(const y of [34,39,44])for(const z of [20,26,32])for(const yaw of [-.8,-.4,0,.4,.8])for(const elevation of id==='warhammer'?[-.3,-.08]:[.03,.18]){
    const key=[x,y,z,yaw,elevation],metrics=evaluate(id,rig,firsts,key);
    grid.push({key,metrics});
   }
   // Screen without target-specific steering; validate shortlist on a fixed
   // subset then all receipts. Zero crossings is a preference, not proof of
   // clearance (coplanar/enclosed and non-contact frames are not covered).
   grid.sort(score);
   const screened=grid.slice(0,24).map(v=>({key:v.key,metrics:evaluate(id,rig,sample,v.key)})).sort(score);
   const finalist=screened.slice(0,6).map(v=>({key:v.key,metrics:evaluate(id,rig,rows,v.key)})).sort(score);
   const baseline=evaluate(id,rig,rows,null);
   report.push({id,rows:rows.length,sample:sample.length,grid:grid.length,screenedZeroSurface:grid.filter(v=>!v.metrics.rejected&&!v.metrics.surfaceFrames).length,baseline,finalist,scope:'fixed contact keys, actual receipts; no continuous motion or physical collision'});
  }finally{rig.dispose();}
 }}finally{bank.dispose();}
 fs.mkdirSync('preview',{recursive:true});fs.writeFileSync('preview/g16-b-side-carry-search.json',JSON.stringify(report));
 console.log('G16_B_SIDE_CARRY '+JSON.stringify(report));
});
