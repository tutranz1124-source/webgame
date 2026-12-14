// Isolated actual A29 rank-one replay; owner-approved exact B closure.
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {sampleArsenalKinematics as sample} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-arsenal-kinematics.mjs';
import {sampleBridgeboundGauntletFrame as gauntlet} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS as joints} from './bridgebound-warrior-model.mjs';
export function replayArsenalCombat({id,seed=0,reduced=false,horizon=12000},visit){
 const runId='c-arsenal-'+id+'-'+seed,run=new BridgeboundRun(runId,seed,'breach','classic','baseline','baseline','none',id),anchors=bridgeboundWarriorAnchors();
 let previous=null,rx=null;
 for(let i=0;i<horizon;i++){
  const input=i<36?{autoEngage:false,movement:{x:1,y:0}}:i<72?{autoEngage:false,movement:{x:-1,y:0}}:{autoEngage:true};
  const events=run.step(input),snapshot=run.snapshot(),r=reactions(rx,snapshot,events);
  if(!r||r.gap)throw Error('Incomplete actual receipts');rx=r.state;
  if(snapshot.status!=='running')break;
  const args={snapshot,roster,rules,joints,anchors,reactionState:rx,reduced};
  const q=id==='warGauntlets'?gauntlet(previous,{...args,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true,guardedGait:true}):sample(previous,args);
  if(!q)throw Error('Rejected actual running frame '+id+' '+snapshot.tick);previous=q.state;
  const frame=id==='warGauntlets'?{...q.frame,weaponId:id,root:[snapshot.player.position.x,0,snapshot.player.position.y]}:q.frame;
  if(visit({snapshot,events,frame})===false)break;
 }
}
