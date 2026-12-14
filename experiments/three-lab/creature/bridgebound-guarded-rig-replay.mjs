// C rig review: actual A22 snapshot/receipt stream, exact owner-pinned B pose solver.
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {advanceBridgeboundReactions} from './animation/bridgebound-reactions.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './bridgebound-warrior-model.mjs';
export function replayGuardedRig({profile,element,reduced=false,horizon=12000},visit){
 const id='c-gait-'+profile,run=new BridgeboundRun(id,0,'breach','riposte',profile),anchors=bridgeboundWarriorAnchors();
 let base=null,gait=null,rx=null;
 for(let i=0;i<horizon;i++){
  const b=run.snapshot(),skill=b.skills.find(k=>k.available),movement=i<120?{x:0,y:i<60?-1:1}:undefined;
  const events=run.step({movement,autoEngage:true,...(skill?{purchase:{runId:id,skillId:skill.id}}:b.attunementAvailable?{attune:{runId:id,element}}:{})}),s=run.snapshot();
  const r=advanceBridgeboundReactions(rx,s,events);if(!r||r.gap)throw Error('Incomplete actual receipts');rx=r.state;
  const args={snapshot:s,rules,joints,anchors,reactionState:rx,reduced,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true};
  base=sample(base?.state,args);gait=sample(gait?.state,{...args,guardedGait:true});
  if(!base||!gait){if(s.status==='running'||base||gait)throw Error('Rejected running frame');break;}
  if(visit({snapshot:s,events,base:base.frame,gait:gait.frame,root:[s.player.position.x,0,s.player.position.y]})===false)break;
 }
}
