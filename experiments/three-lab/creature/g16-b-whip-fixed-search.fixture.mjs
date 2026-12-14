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
const strike=(id,m)=>m.geometry.type==='TorusGeometry'||m.geometry.type==='ExtrudeGeometry';
function candidate(id,frame,key){
 if(!key)return frame;
 const [yaw,elevation,bend]=key,q=quaternion(axis(yaw,elevation));
 const targetSockets={...frame.targetSockets,right:{position:frame.targetSockets.right.position.slice(),quaternion:q}};
 const body=frame.body,posture=sampleHumanoidPosture({joints,anchors,body:{y:body.y-joints.bodyLift,pitch:body.pitch,roll:body.roll,scale:[...body.scale]}});
 const grip=solveArsenalGrips({weaponId:id,targetSockets},posture);if(!grip)return null;
 const chainPoints=[[0,5.65,0]];
 for(let i=0;i<12;i++){const a=bend*(i+1)/12,p=chainPoints.at(-1);chainPoints.push([p[0]+3.1*Math.sin(a),p[1]+3.1*Math.cos(a),0]);}
 return {...frame,targetSockets,chainPoints,arms:grip.arms,sockets:grip.sockets,gripCorrection:grip.correction,rigidGap:grip.rigidGap};
}
function collect(id,earned,seed=0,pattern='training'){
 const runId='b-whip-'+id+'-'+earned+'-'+seed,run=new BridgeboundRun(runId,seed,earned?'breach':'steady',earned?'riposte':'classic',earned?'viabilityTrial':'baseline',earned?'momentumTrial':'baseline','none',id,earned?'skillTrial':'none',earned?'midgameTrial':'baseline',earned?'specializationTrial':'none',profile,'balanced');
 const variants=earned?buildRenaissanceSkillVariants({weaponId:id,catalog:WEAPON_SKILL_TRIAL,ruleFactory:factory,opening:'midgameTrial',specializationProfile:'specializationTrial'}):null;
 let prev=run.snapshot(),pose=null,rx=null;const rows=[];
 for(let i=0;i<18000;i++){
  const skill=earned?prev.weaponSkills?.find(s=>s.available)?.id:null;
  const angle=pattern==='orbit'&&i%900<240?(i%240)*Math.PI/120:pattern==='reversal'&&i%480<144?Math.floor(i/12)%2*Math.PI+Math.PI/4:pattern==='diagonal'&&i%720<180?(Math.floor(i/45)%4)*Math.PI/2+Math.PI/4:pattern==='shortOrbit'&&i%480<180?(i%180)*Math.PI/90:!earned&&i<240?Math.floor(i/60)*Math.PI/2:null;
  const input={autoEngage:angle===null,...(angle!==null?{movement:{x:Math.cos(angle),y:Math.sin(angle)}}:{}),...(skill?{weaponPurchase:{runId,skillId:skill}}:{}),...(earned&&prev.weaponSpecialization?.available?{specialize:{runId,specialization:'resolve'}}:{})};
  const events=run.step(input),s=run.snapshot(),r=reactions(rx,s,events);assert.ok(r&&!r.gap);rx=r.state;
  if(s.status!=='running')break;
  const p=sampleArsenalKinematics(pose,{snapshot:s,roster,rules,joints,anchors,reactionState:rx,renaissanceMotion:true,skillChoreography:earned,g16SkillVariants:variants});assert.ok(p);pose=p.state;
  for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0)){
   const a=s.creatures.find(a=>a.id===e.targetId)??prev.creatures.find(a=>a.id===e.targetId);assert.ok(a?.radius>0);
   assert.equal(p.frame.attackId,e.attackId);assert.equal(p.frame.windowId,e.windowId);
   const dx=e.targetPosition.x-e.sourcePosition.x,dz=e.targetPosition.y-e.sourcePosition.y,h=p.frame.heading;
   rows.push({earned,seed,pattern,tick:s.tick,eventId:e.eventId,frame:p.frame,receipt:e,radius:a.radius,angle:Math.atan2(dx*Math.cos(h)-dz*Math.sin(h),dx*Math.sin(h)+dz*Math.cos(h)),distance:Math.hypot(dx,dz)});
  }
  prev=s;
 }
 return rows;
}
const metric=()=>({hits:0,gaps:0,strikeGaps:0,sumGap:0,strikeSum:0,maxGap:0,maxStrikeGap:0,surfaceFrames:0,surfacePairs:0,surfaceTriangles:0,torsoSAT:0,armSAT:0,maxDepth:0,maxGrip:0,rejected:0});
function evaluate(id,rig,rows,key,{surfaces=true,clearance=true}={}){
 const out=metric();
 for(const row of rows){
  const f=candidate(id,row.frame,key);if(!f){out.rejected++;continue;}
  assert.ok(rig.update(f).ok);
  const e=row.receipt,input={source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:row.radius,hand:e.hand};
  const p=renderedWeaponProjection(THREE,rig,input),h=renderedWeaponProjection(THREE,rig,{...input,meshFilter:m=>strike(id,m)});
  const c=clearance?rig.clearance():null;
  out.hits++;out.gaps+=Number(p.diskGap>1e-5);out.strikeGaps+=Number(h.diskGap>1e-5);out.sumGap+=p.diskGap;out.strikeSum+=h.diskGap;out.maxGap=Math.max(out.maxGap,p.diskGap);out.maxStrikeGap=Math.max(out.maxStrikeGap,h.diskGap);
  if(c){out.torsoSAT+=c.torsoSAT;out.armSAT+=c.armSAT;out.maxDepth=Math.max(out.maxDepth,c.maxDepth);}out.maxGrip=Math.max(out.maxGrip,f.gripCorrection);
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
test('G16 chain whip fixed contact key training and untouched held-out trajectory evaluation',()=>{
 const id='chainWhip',bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),rig=createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank});
 try{
  const train=[...collect(id,false),...collect(id,true)],sample=representative(train);
  // Full-population training planar screen (no surface/SAT until shortlist).
  // Baseline itself is eligible; never promote a worse pose to a holdout.
  assert.ok(train.length>100&&sample.length>4);
  const baseline=evaluate(id,rig,train,null);
  const planarScore=(a,b)=>a.metrics.rejected-b.metrics.rejected||a.metrics.strikeGaps-b.metrics.strikeGaps||a.metrics.strikeSum-b.metrics.strikeSum||a.metrics.maxStrikeGap-b.metrics.maxStrikeGap;
  const noninferior=(m,b)=>m.rejected===0&&m.hits===b.hits&&m.gaps<=b.gaps&&m.strikeGaps<=b.strikeGaps&&m.strikeSum<=b.strikeSum+1e-6&&m.maxStrikeGap<=b.maxStrikeGap+1e-6;
  const grid=[];
  for(const yaw of [-.45,-.35,-.25,-.15,-.05,.05,.15])for(const elevation of [-.1,.05,.2])for(const bend of [-.2,-.08,.04,.16,.28]){
   const key=[yaw,elevation,bend],metrics=evaluate(id,rig,train,key,{surfaces:false,clearance:false});grid.push({key,metrics});
  }
  const eligible=grid.filter(v=>noninferior(v.metrics,baseline)).sort(planarScore);
  const finalist=eligible.slice(0,6).map(v=>({key:v.key,metrics:evaluate(id,rig,train,v.key)})).filter(v=>noninferior(v.metrics,baseline)&&v.metrics.surfaceFrames<=baseline.surfaceFrames&&v.metrics.maxDepth<=baseline.maxDepth+1e-6).sort(planarScore);
  // Fresh seed4/6 trajectories were never used in the original search.
  const heldout=[...collect(id,true,4,'diagonal'),...collect(id,true,6,'shortOrbit')];
  assert.ok(heldout.length>200);
  const holdBaseline=evaluate(id,rig,heldout,null);
  const heldoutResults=finalist.slice(0,3).map(v=>({key:v.key,training:v.metrics,heldout:evaluate(id,rig,heldout,v.key)}));
  const report={id,training:train.length,heldout:heldout.length,sample:sample.length,grid:grid.length,planarEligible:eligible.length,fullEligible:finalist.length,baseline,holdBaseline,heldoutResults,scope:'full-population training planar screen; baseline noninferiority; fresh heldout seed4/6; fixed contact frames only, torus links/extruded tip, no full swing'};
  fs.mkdirSync('preview',{recursive:true});fs.writeFileSync('preview/g16-b-whip-population-search.json',JSON.stringify(report));
  console.log('G16_B_WHIP_POPULATION '+JSON.stringify(report));
 }finally{rig.dispose();bank.dispose();}
});
