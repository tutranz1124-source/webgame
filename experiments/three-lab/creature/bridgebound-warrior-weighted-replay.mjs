// C review only: exact A20/B weighted mapper, paired real poses from one run.
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {advanceBridgeboundReactions} from './animation/bridgebound-reactions.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './bridgebound-warrior-model.mjs';
export function replayWeightedArt({seed=0,element,profile='baseline',policy='technique',reduced=false,horizon=18000},visit){
 const id='c-weighted-'+seed+'-'+element+'-'+profile+'-'+policy,run=new BridgeboundRun(id,seed,profile),anchors=bridgeboundWarriorAnchors();
 const order=policy==='mastery'?['ironGuard','resonantImpact']:['doubleStrike','ironGuard','resonantImpact'];
 let prior=null,base=null,weighted=null,rx=null;
 for(let i=0;i<horizon;i++){
  const before=run.snapshot(),skill=order.map(id=>before.skills.find(s=>s.id===id)).find(s=>s?.available);
  const events=run.step({purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:id,element}:undefined}),s=run.snapshot(),p=s.player.position;
  const dx=prior?p.x-prior.x:0,dz=prior?p.y-prior.y:0,speed=Math.min(5,Math.hypot(dx,dz)),idleHeading=speed>.001?Math.atan2(dx,dz):base?.frame.heading??0;
  const reactions=advanceBridgeboundReactions(rx,s,events);if(!reactions||reactions.gap)throw Error('Incomplete receipt stream');rx=reactions.state;
  const args={snapshot:s,rules,joints,anchors,reactionState:rx,scale:1,speed,idleHeading,reduced};
  base=sample(base?.state,args);weighted=sample(weighted?.state,{...args,weightedChoreography:true});
  if(!base||!weighted){if(s.status==='running'||base||weighted)throw Error('Rejected actual frame');break;}
  if(visit({snapshot:s,events,base:base.frame,weighted:weighted.frame,root:[p.x,0,p.y],speed})===false)break;
  prior=p;
 }
}
