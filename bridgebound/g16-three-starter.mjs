// D-only candidate adapter; exact B/C dependencies staged by review workflow.
// No geometry, IK, damage, or timing changes.
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createArsenalCombatRig} from './g16-pins/c/bridgebound-arsenal-combat-rig.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './g16-pins/c/bridgebound-warrior-model.mjs';
import {sampleArsenalKinematics} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-arsenal-kinematics.mjs';
import {buildRenaissanceSkillVariants} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-renaissance-contract.mjs';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from './g16-pins/a/src/core/bridgebound-weapon-roster.ts';
import {WEAPON_SKILL_TRIAL} from './g16-pins/a/src/core/bridgebound-weapon-skills.ts';
import {g16WeaponSkillRules} from './g16-pins/a/src/core/bridgebound-g16.ts';
import {createG16Diagnostic} from './g16-diagnostic.mjs';
import {advanceBridgeboundStonebackPresentation,sampleStonebackHeavyDeath} from './g16-pins/guardian/bridgebound-stoneback-presentation.mjs';
export const REVIEW_STARTERS=Object.freeze(['warGauntlets','dualBlades','claws']);
export function createThreeStarterReview(THREE,scene,{weaponId='warGauntlets',profile='grandCrossingHammerTrial',finale='none',...options}={}){
 if(!REVIEW_STARTERS.includes(weaponId))throw RangeError('Starter held for visual alignment');
 if(!['none','guardianTrial'].includes(finale)||finale!=='none'&&weaponId!=='warGauntlets')throw RangeError('Guardian host candidate is gauntlet-only');
 if(weaponId==='warGauntlets')return createG16Diagnostic(THREE,scene,{...options,weaponId,profile,finale,...(finale==='guardianTrial'?{elitePresentation:{advancePresentation:advanceBridgeboundStonebackPresentation,deathSampler:sampleStonebackHeavyDeath}}:{})});
 const variants=buildRenaissanceSkillVariants({weaponId,catalog:WEAPON_SKILL_TRIAL,ruleFactory:(id,owned,opening,choice)=>g16WeaponSkillRules(id,owned,opening,choice,profile),opening:'midgameTrial',specializationProfile:'specializationTrial'});
 if(!variants?.length)throw Error('Missing legal historical variants');
 const heroFactory=(THREE,scene,rules,{reduced})=>{
  const rig=createArsenalCombatRig(THREE,mergeGeometries,{id:weaponId}),anchors=bridgeboundWarriorAnchors();scene.add(rig.root);
  let prior=null,frame=null,frames=0,contacts=0,second=0,clamps=0,disposed=false;
  const reset=()=>{prior=frame=null;frames=contacts=second=clamps=0;rig.root.visible=false;};
  return {reset,step(s,rx){if(disposed)return;if(s.status!=='running'){rig.root.visible=false;return;}
   if(s.weaponId!==weaponId)throw Error('Weapon identity mismatch');const p=s.player.position,dx=prior?p.x-prior.x:0,dz=prior?p.y-prior.y:0;
   const q=sampleArsenalKinematics(frame?.state,{snapshot:s,roster,rules,joints,anchors,reactionState:rx,reduced,renaissanceMotion:true,skillChoreography:true,g16SkillVariants:variants,idleHeading:Math.hypot(dx,dz)>.001?Math.atan2(dx,dz):frame?.frame.heading??0});
   if(!q||!rig.update(q.frame).ok)throw Error('Rejected arsenal frame '+weaponId+' '+s.tick);prior={...p};frame=q;frames++;clamps+=q.frame.unreachable??0;
   if(q.frame.phase==='contact'){contacts++;second+=Number(q.frame.windowId===1);}
  },dispose(){if(!disposed){disposed=true;rig.dispose();}},// Frozen last accepted actual solved pose, consumed by the existing fatal receipt adapter.
  poseRows:()=>frame?[{actorId:0,frame:frame.frame}]:[],diagnostics:()=>({weaponId,frames,contactFrames:contacts,secondWindows:second,legClamps:clamps,visible:rig.root.visible,heroFatalSupported:true,attackId:frame?.frame.attackId??null})};
 };
 const heroFatalFactory=id=>{if(id!==weaponId)throw Error('Fatal weapon identity mismatch');const rig=createArsenalCombatRig(THREE,mergeGeometries,{id});return {root:rig.root,update:frame=>rig.update(frame).ok,dispose:()=>rig.dispose()};};
 return createG16Diagnostic(THREE,scene,{...options,weaponId,profile,heroFactory,heroFatalFactory});
}
export function earnedStarterIntent(s){
 const g=s.weaponId==='warGauntlets',skill=g?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(k=>s.skills.some(n=>n.id===k&&n.available)):s.weaponSkills?.find(n=>n.available)?.id;
 return {...(skill?(g?{purchase:{runId:s.runId,skillId:skill}}:{weaponPurchase:{runId:s.runId,skillId:skill}}):{}),...(g&&s.attunementAvailable?{attune:{runId:s.runId,element:'fire'}}:{}),...(s.weaponSpecialization?.available?{specialize:{runId:s.runId,specialization:'resolve'}}:{})};
}
