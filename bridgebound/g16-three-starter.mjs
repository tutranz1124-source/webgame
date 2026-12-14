// D-only candidate adapter; exact B/C dependencies staged by review workflow.
// No geometry, IK, damage, or timing changes.
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createArsenalCombatRig} from './g16-pins/c/bridgebound-arsenal-combat-rig.mjs';
import {createBridgeboundEquipmentBank} from './g16-pins/c/bridgebound-equipment-bank.mjs';
import {createWeaponTipTrails} from './g17-weapon-tip-trails.mjs';
import {createWarriorPresentation} from './warrior-presentation.mjs';
import {createBridgeboundWarrior,bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './g16-pins/c/bridgebound-warrior-model.mjs';
import {sampleArsenalKinematics} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-arsenal-kinematics.mjs';
import {buildRenaissanceSkillVariants} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-renaissance-contract.mjs';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from './g16-pins/a/src/core/bridgebound-weapon-roster.ts';
import {WEAPON_SKILL_TRIAL} from './g16-pins/a/src/core/bridgebound-weapon-skills.ts';
import {g16WeaponSkillRules} from './g16-pins/a/src/core/bridgebound-g16.ts';
import {g20WeaponEvolution,g20MasteryWeaponRules,G20_SPECIALIZATION} from './g16-pins/a/src/core/bridgebound.ts';
import {createG16Diagnostic} from './g16-diagnostic.mjs';
// A private bank per living/fatal rig avoids cross-run lease ownership.
function withFeelForged(T,M,enabled,factory){
 if(!enabled)return factory(null);
 const bank=createBridgeboundEquipmentBank(T,M,{profile:'feelForged'});let rig;
 try{rig=factory(bank);}catch(e){bank.dispose();throw e;}
 let disposed=false;
 return {...rig,palette:'feelForged',dispose(){if(disposed)return;disposed=true;try{rig.dispose();}finally{bank.dispose();}}};
}
export const REVIEW_STARTERS=Object.freeze(['warGauntlets','dualBlades','claws']);
export function createThreeStarterReview(THREE,scene,{weaponId='warGauntlets',profile='grandCrossingHammerTrial',...options}={}){
 if(!REVIEW_STARTERS.includes(weaponId))throw RangeError('Starter held for visual alignment');
 const feelFirst=profile==='g17OpenCrossing';
 if(weaponId==='warGauntlets')return createG16Diagnostic(THREE,scene,{...options,weaponId,profile,...(feelFirst?{heroFactory:(T,S,R,o)=>createWarriorPresentation(T,S,R,{...o,modelFactory:(T,M)=>withFeelForged(T,M,true,equipmentBank=>createBridgeboundWarrior(T,M,{silhouette:'boxer',equipmentBank}))}),heroFatalFactory:id=>{if(id!=='warGauntlets')throw Error('Fatal weapon identity mismatch');const model=withFeelForged(THREE,mergeGeometries,true,equipmentBank=>createBridgeboundWarrior(THREE,mergeGeometries,{silhouette:'boxer',equipmentBank}));return {...model,artProfile:'boxer'};}}:{})});
 const ruleFactory=(id,owned,opening,choice)=>{
  const base=g16WeaponSkillRules(id,owned,opening,choice,profile);
  return options.combatEvolution?g20WeaponEvolution(id,owned,base):base;
 };
 // The procedural shadow pose and asset fallback recognize exactly the same
 // locked rules as the core. The visual validator still rejects unknown rules.
 const baseVariants=buildRenaissanceSkillVariants({weaponId,catalog:WEAPON_SKILL_TRIAL,ruleFactory,opening:'midgameTrial',specializationProfile:'specializationTrial'});
 if(!baseVariants?.length)throw Error('Missing legal historical variants');
 const masteryId=weaponId==='dualBlades'?'bladeDance':'predatorFrenzy';
 const evolvedVariants=options.combatEvolution?buildRenaissanceSkillVariants({weaponId,catalog:WEAPON_SKILL_TRIAL,opening:'midgameTrial',specializationProfile:'specializationTrial',ruleFactory:(id,owned,opening,choice)=>{
  const base=ruleFactory(id,owned,opening,choice);
  if(!owned.has(id==='dualBlades'?'flow':'twinRake'))return base;
  const empowered=g20MasteryWeaponRules(base,roster[id],masteryId);
  return choice==='resolve'?{...empowered,guard:Math.min(G20_SPECIALIZATION.resolveGuardCap,empowered.guard+G20_SPECIALIZATION.resolveGuardBonus)}:empowered;
 }}):[];
 const variants=Object.freeze([...baseVariants,...(evolvedVariants??[])]);
 const heroFactory=(THREE,scene,rules,{reduced})=>{
  const rig=withFeelForged(THREE,mergeGeometries,feelFirst,equipmentBank=>createArsenalCombatRig(THREE,mergeGeometries,{id:weaponId,feelFirstArt:feelFirst,equipmentBank})),anchors=bridgeboundWarriorAnchors();scene.add(rig.root);
  const trails=feelFirst?createWeaponTipTrails(THREE,scene,{weaponId,parts:rig.attachment.parts,reduced}):null;
  let prior=null,frame=null,frames=0,contacts=0,second=0,clamps=0,disposed=false;
  const reset=()=>{prior=frame=null;frames=contacts=second=clamps=0;rig.root.visible=false;trails?.reset();};
  return {root:rig.root,reset,step(s,rx,_events=[],{renderPose=true}={}){if(disposed)return;if(s.status!=='running'){rig.root.visible=false;trails?.reset();return;}
   if(s.weaponId!==weaponId)throw Error('Weapon identity mismatch');const p=s.player.position,dx=prior?p.x-prior.x:0,dz=prior?p.y-prior.y:0;
   const q=sampleArsenalKinematics(frame?.state,{snapshot:s,roster,rules,joints,anchors,reactionState:rx,reduced,renaissanceMotion:true,feelFirst,skillChoreography:true,g16SkillVariants:variants,idleHeading:Math.hypot(dx,dz)>.001?Math.atan2(dx,dz):frame?.frame.heading??0});
   if(!q)throw Error('Rejected arsenal frame '+weaponId+' '+s.tick);if(renderPose){if(!rig.update(q.frame).ok)throw Error('Rejected arsenal art frame '+weaponId+' '+s.tick);trails?.update(s,q.frame);}else{rig.root.position.set(...q.frame.root);rig.root.rotation.y=q.frame.heading;rig.root.visible=true;}prior={...p};frame=q;frames++;clamps+=q.frame.unreachable??0;
   if(q.frame.phase==='contact'){contacts++;second+=Number(q.frame.windowId===1);}
  },dispose(){if(!disposed){disposed=true;trails?.dispose();rig.dispose();}},// Frozen last accepted actual solved pose, consumed by the existing fatal receipt adapter.
  restoreVisualPose(){if(frame&&rig.root.visible&&!rig.update(frame.frame).ok)throw Error('Invalid restored arsenal art');},clearVisualTrails:()=>trails?.reset(),poseRows:()=>frame?[{actorId:0,frame:frame.frame}]:[],diagnostics:()=>({weaponId,frames,contactFrames:contacts,secondWindows:second,legClamps:clamps,visible:rig.root.visible,heroFatalSupported:true,palette:rig.palette??'classic',tipTrails:trails?.diagnostics()??null,phase:frame?.frame.phase??null,windowId:frame?.frame.windowId??null,attackId:frame?.frame.attackId??null})};
 };
 const heroFatalFactory=id=>{if(id!==weaponId)throw Error('Fatal weapon identity mismatch');const rig=withFeelForged(THREE,mergeGeometries,feelFirst,equipmentBank=>createArsenalCombatRig(THREE,mergeGeometries,{id,feelFirstArt:feelFirst,equipmentBank}));return {root:rig.root,palette:rig.palette??'classic',artProfile:feelFirst?(id==='dualBlades'?'bladed':'rake'):'classic',update:frame=>rig.update(frame).ok,dispose:()=>rig.dispose()};};
 return createG16Diagnostic(THREE,scene,{...options,weaponId,profile,heroFactory,heroFatalFactory});
}
export function earnedStarterIntent(s){
 const g=s.weaponId==='warGauntlets',skill=g?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(k=>s.skills.some(n=>n.id===k&&n.available)):s.weaponSkills?.find(n=>n.available)?.id;
 return {...(skill?(g?{purchase:{runId:s.runId,skillId:skill}}:{weaponPurchase:{runId:s.runId,skillId:skill}}):{}),...((g||s.combatEvolution)&&s.attunementAvailable?{attune:{runId:s.runId,element:'fire'}}:{}),...(s.weaponSpecialization?.available?{specialize:{runId:s.runId,specialization:'resolve'}}:{})};
}
