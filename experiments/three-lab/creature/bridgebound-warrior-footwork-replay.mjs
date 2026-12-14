// C actual rig review only. One authoritative stream drives two approved B solvers.
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {advanceBridgeboundReactions} from './animation/bridgebound-reactions.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './bridgebound-warrior-model.mjs';
export function replayFootwork({seed=0,element,profile='baseline',reduced=false,horizon=18000,compare='footwork'},visit){
 if(!['footwork','attackTurn'].includes(compare))throw new RangeError('Unknown comparison');
 const id='c-footwork-'+seed+'-'+element+'-'+profile,run=new BridgeboundRun(id,seed,profile),anchors=bridgeboundWarriorAnchors();let base=null,bounded=null,rx=null;
 for(let i=0;i<horizon;i++){
  const before=run.snapshot(),skill=before.skills.find(k=>k.available);
  const events=run.step({movement:i<120?{x:0,y:i<60?-1:1}:undefined,purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:id,element}:undefined}),s=run.snapshot(),p=s.player.position;
  const reactions=advanceBridgeboundReactions(rx,s,events);if(!reactions||reactions.gap)throw Error('Incomplete receipts');rx=reactions.state;
  const args={snapshot:s,rules,joints,anchors,reactionState:rx,scale:1,reduced,weightedChoreography:true,observedLocomotion:true};
  base=sample(base?.state,{...args,boundedFootwork:compare==='attackTurn'});
  bounded=sample(bounded?.state,{...args,boundedFootwork:true,smoothAttackTurn:compare==='attackTurn'});
  if(!base||!bounded){if(s.status==='running'||base||bounded)throw Error('Rejected actual frame');break;}
  if(visit({snapshot:s,events,base:base.frame,bounded:bounded.frame,baseFeet:base.state.kinematics.feet,boundedFeet:bounded.state.kinematics.feet,root:[p.x,0,p.y]})===false)break;
 }
}
