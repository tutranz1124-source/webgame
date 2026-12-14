// C review driver using the exact accepted P2 A18/B13 adapter, not a host.
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {advanceBridgeboundReactions} from './animation/bridgebound-reactions.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './bridgebound-warrior-model.mjs';
export function replayWarriorArt(seed,element,reduced,visit){
 const run=new BridgeboundRun('art-'+seed+'-'+element,seed),anchors=bridgeboundWarriorAnchors();
 let rx=null,pose=null,prior=null;
 for(let i=0;i<9000;i++){
  const before=run.snapshot(),skill=before.skills.find(k=>k.available),events=run.step({purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined}),s=run.snapshot(),p=s.player.position;
  const dx=prior?p.x-prior.x:0,dz=prior?p.y-prior.y:0,speed=Math.min(5,Math.hypot(dx,dz)),idleHeading=speed>.001?Math.atan2(dx,dz):pose?.frame.heading??0;
  const reactions=advanceBridgeboundReactions(rx,s,events);if(!reactions||reactions.gap)throw Error('Missing actual receipt stream');rx=reactions.state;
  pose=sampleBridgeboundGauntletFrame(pose?.state,{snapshot:s,rules,joints,anchors,reactionState:rx,scale:1,speed,idleHeading,reduced});
  if(!pose){if(s.status==='running')throw Error('Unsupported actual frame');break;}
  if(visit({snapshot:s,events,frame:pose.frame,speed,root:[p.x,0,p.y]})===false)break;
  prior=p;
 }
}
